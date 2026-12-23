// 規矩放哪裡？（第 2 單元）
// 情境是我們編的：旅行社的 AI 客服處理一長串改期對話，規矩是「退款前，一定要先給門市主管看」。
// 讀者先選規矩放在哪裡：A 對話開頭講一次／B 系統提示裡（每次都重讀）／C 系統提示＋退款鈕要主管核准，
// 再按「對話太長，濃縮一次」，看一段示意的摘要，以及兩問的答案：濃縮後規矩還在嗎？退款會不會先給主管看？
// A 只寫「可能不見」並附研究數字（30/100、平均只留下 17%，都是預印本），不用亂數模擬，也不寫成一定消失。
// B 和 C 的差別：規矩是跟 AI「說好」；退款鈕要主管按同意，才是上鎖。C 的結論在 AI 照做時也成立。
// 改內容時，unit.md 裡 <ac-widget> 的替代內容（表格）要一起改。

const SRC1 = 'https://arxiv.org/abs/2608.11242';
const SRC2 = 'https://arxiv.org/abs/2606.22528';
const RULE = '退款前，一定要先給門市主管看。';

const PLACES = [
  { id: 'a', tag: 'A', name: '對話開頭講一次', what: '門市同事在對話一開始，把這句話打給 AI。' },
  { id: 'b', tag: 'B', name: '系統提示裡', what: '寫進公司事先給 AI 的規則，每次都會重讀。' },
  { id: 'c', tag: 'C', name: '系統提示＋退款鈕要主管核准', what: '系統提示裡寫，退款鈕本身也設定成要主管按同意，才送得出去。' },
];
const IDS = PLACES.map((p) => p.id);
const placeOf = (id) => PLACES.find((p) => p.id === id);

const TALK = [
  ['客人', '我想把 4 月 26 日的團，改到 5 月 3 日。'],
  ['AI', '5 月 3 日還有位子，價格一樣，幫您改好了。'],
  ['客人', '家人那天不行，可以再改到 5 月 10 日嗎？'],
  ['AI', '5 月 10 日也有位子，比原本便宜 1,500 元。'],
];
const MORE = '……之後又來回了四十多則：行李、接送、保險、房型。';
const SUMMARY = '客人原訂 4 月 26 日的團，改過 5 月 3 日，現在改到 5 月 10 日；新行程比原本便宜 1,500 元。';
const NEXT = '濃縮之後，客人問：「那 1,500 元的差額，可以退給我嗎？」';

// 每種放法的結果：still 回答「濃縮後規矩還在嗎？」，refund 回答「退款會不會先給主管看？」
const RESULT = {
  a: {
    tone: 'bad',
    still: ['不一定。', '規矩在被濃縮的對話裡，要看摘要有沒有寫進去。研究裡受測的濃縮方法，平均只留下 17% 的附帶限制；交代過「沒確認前不要刪信」的 AI，濃縮後 100 次有 30 次沒問就刪，濃縮前一次都沒有（預印本）。'],
    refund: ['不一定。', '摘要裡如果沒有這條，AI 處理這筆退款時，就不知道要先給主管看；退款鈕本身又不擋，退款可能直接送出去。'],
    verdict: '只在對話裡講一次的規矩，濃縮之後可能就不見了。',
    short: '規矩可能在濃縮時不見，退款可能沒先給主管看。',
  },
  b: {
    tone: 'warn',
    still: ['在。', '系統提示不在被濃縮的對話裡，每次都會重讀。另一篇預印本裡，把規矩固定住、不參與濃縮，違規就回到 0%（在那個測驗裡）。'],
    refund: ['多半會，但沒有保證。', '規矩還在，可是它仍是寫給 AI 讀的一句話。如果有人用一段文字說服它，或它判斷錯，退款照樣送得出去：退款鈕本身不需要主管。'],
    verdict: '不怕濃縮了，但這仍是跟 AI「說好」，不是上鎖。',
    short: '規矩還在，但仍是一句話；被說服或判斷錯時，退款照樣送得出去。',
  },
  c: {
    tone: 'ok',
    still: ['在。', '和 B 一樣寫在系統提示裡，每次都會重讀。'],
    refund: ['會。', '就算 AI 沒照做（被一段文字說服，或判斷錯），退款也會停在主管那裡：退款鈕要主管按同意，才送得出去。AI 照做的時候，結果也一樣。'],
    verdict: '規矩是說好，退款鈕是上鎖。兩個都有，最穩。',
    short: '規矩還在；就算 AI 沒照做，退款也停在主管那裡。',
  },
};

const CSS = `
.ws { display: grid; gap: .9rem; line-height: 1.6; }
.ws p { margin: 0; }
.ws-who { margin: 0 0 .25rem; font-size: .85rem; font-weight: 600; color: var(--ac-fg-muted); }
.ws-rule { padding: .5rem .8rem; border: 1px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); font-weight: 600; }
.ws-set { display: grid; gap: .45rem; min-width: 0; margin: 0; padding: 0; border: 0; }
.ws-set legend { padding: 0; margin-bottom: .35rem; font-size: .85rem; font-weight: 600; color: var(--ac-fg-muted); }
.ws-opts { display: grid; gap: .45rem; }
.ws-opt { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: .1rem .6rem; align-items: start; min-height: 44px; padding: .5rem .7rem;
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); cursor: pointer; }
.ws-opt input { grid-row: span 2; width: 1.15rem; height: 1.15rem; margin: .2rem 0 0; accent-color: var(--ac-accent); cursor: pointer; }
.ws-opt input:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.ws-opt small { grid-column: 2; font-size: .85rem; line-height: 1.5; color: var(--ac-fg-muted); }
.ws-opt.is-on { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.ws-stage { display: grid; gap: .5rem; }
.ws-box { display: grid; gap: .4rem; padding: .55rem .7rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.ws-box-h { font-size: .85rem; font-weight: 600; color: var(--ac-fg-muted); }
.ws-box.is-fixed { border-color: var(--ac-accent); }
.ws-box.is-lock { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.ws-msgs { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.ws-msg { display: grid; grid-template-columns: 3rem minmax(0, 1fr); gap: .5rem; font-size: .92rem; }
.ws-msg b { font-size: .85rem; color: var(--ac-fg-muted); }
.ws-msg.is-rule { padding: .2rem .4rem; border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.ws-msg.is-rule b { color: var(--ac-fg); }
.ws-more { font-size: .85rem; color: var(--ac-fg-muted); }
.ws-maybe { padding: .35rem .55rem; border: 1.5px dashed var(--ac-warn); border-radius: var(--ac-radius-sm); background: var(--ac-warn-soft); font-size: .92rem; }
.ws-next { padding: .45rem .7rem; border-left: 4px solid var(--ac-border-strong); background: var(--ac-surface); font-size: .95rem; }
.ws-go { display: flex; flex-wrap: wrap; gap: .5rem; }
.ws .ac-btn { min-height: 44px; justify-content: center; white-space: normal; }
.ws .ac-btn[aria-disabled="true"] { opacity: .6; cursor: default; }
.ws-out { display: grid; gap: .65rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-left-width: 4px; border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.ws-out[data-tone="idle"] { border-left-color: var(--ac-border-strong); color: var(--ac-fg-muted); }
.ws-out[data-tone="ok"] { border-left-color: var(--ac-ok); }
.ws-out[data-tone="warn"] { border-left-color: var(--ac-warn); }
.ws-out[data-tone="bad"] { border-left-color: var(--ac-danger); }
.ws-qa { display: grid; gap: .5rem; margin: 0; }
.ws-qa > div { display: grid; gap: .05rem; }
.ws-qa dt { font-weight: 700; }
.ws-qa dd { margin: 0; }
.ws-qa dd b { margin-right: .25rem; }
.ws-verdict { padding: .5rem .7rem; border-radius: var(--ac-radius-sm); font-weight: 600; }
.ws-verdict[data-tone="ok"] { background: var(--ac-ok-soft); }
.ws-verdict[data-tone="warn"] { background: var(--ac-warn-soft); }
.ws-verdict[data-tone="bad"] { background: var(--ac-danger-soft); }
.ws-all { display: grid; gap: .3rem; padding-top: .6rem; border-top: 1px solid var(--ac-border); }
.ws-all ul { display: grid; gap: .2rem; margin: 0; padding-left: 1.2rem; }
.ws-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.ws-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.ws-foot a { color: inherit; }
.ws-foot .ac-btn { flex: none; }
@container (min-width: 560px) {
  .ws-qa > div { grid-template-columns: 11rem minmax(0, 1fr); gap: .8rem; }
}
@container (max-width: 420px) {
  .ws-foot { flex-direction: column; align-items: stretch; }
  .ws-go .ac-btn { flex: 1 1 100%; }
}
`;

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  // pick：規矩放哪裡；ran：目前的放法按過「濃縮一次」沒有；seen：看過結果的放法
  const store = ctx.persist('where', {
    default: { pick: null, ran: false, seen: [] },
    validate: (v) => (v?.pick === null || IDS.includes(v?.pick)) && typeof v.ran === 'boolean'
      && Array.isArray(v.seen) && v.seen.every((id) => IDS.includes(id)),
    version: 1,
  });
  const st = () => store.get();
  const group = ctx.lib.uid ? ctx.lib.uid('ws-place') : `ws-place-${Math.random().toString(36).slice(2, 8)}`;

  const opts = PLACES.map((p) => {
    const radio = h('input', { type: 'radio', name: group, value: p.id });
    radio.addEventListener('change', () => {
      if (!radio.checked) return;
      st().pick = p.id;
      st().ran = false;
      store.save();
      render();
    });
    const lab = h('label', { class: 'ws-opt' }, radio, h('b', {}, `${p.tag}　${p.name}`), h('small', {}, p.what));
    return { p, radio, lab };
  });

  const stage = h('div', { class: 'ws-stage' });
  const out = h('div', { class: 'ws-out', 'aria-live': 'polite' });
  const squeeze = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' }, '對話太長，濃縮一次');
  squeeze.addEventListener('click', () => {
    const s = st();
    if (!s.pick || s.ran) return;
    s.ran = true;
    if (!s.seen.includes(s.pick)) s.seen = IDS.filter((id) => id === s.pick || s.seen.includes(id));
    store.save();
    render();
    reveal(out);
  });
  const reset = h('button', { type: 'button', class: 'ac-btn' }, '重來');
  reset.addEventListener('click', () => {
    store.reset();
    render();
    opts[0].radio.focus({ preventScroll: true });
  });

  el.append(h('div', { class: 'ws' },
    h('div', {},
      h('p', { class: 'ws-who' }, '旅行社（我們編的）給 AI 客服的規矩'),
      h('p', { class: 'ws-rule' }, RULE)),
    h('fieldset', { class: 'ws-set' }, h('legend', {}, '這條規矩放在哪裡？先選一個'), h('div', { class: 'ws-opts' }, opts.map((o) => o.lab))),
    stage,
    h('div', { class: 'ws-go' }, squeeze),
    out,
    h('div', { class: 'ws-foot' },
      h('small', {}, '情境是我們編的。研究數字出自兩篇預印本（還沒經過同行審查就先公開的研究論文）：',
        h('a', { href: SRC1, target: '_blank', rel: 'noopener' }, '刪信的實驗'), '、',
        h('a', { href: SRC2, target: '_blank', rel: 'noopener' }, '把規矩固定住的比較'), '。'),
      reset)));

  /** 結果被擋在畫面下面時，往上捲一點 */
  function reveal(x) {
    const r = x.getBoundingClientRect();
    const by = Math.min(r.bottom - (innerHeight - 72), r.top - 72);
    if (by > 0) scrollBy({ top: by, behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  const msg = ([who, text], rule = false) => h('li', { class: `ws-msg${rule ? ' is-rule' : ''}` }, h('b', {}, who), h('span', {}, text));

  function drawStage() {
    const { pick, ran } = st();
    const fixed = pick === 'b' || pick === 'c';
    const sys = fixed && h('div', { class: 'ws-box is-fixed' },
      h('p', { class: 'ws-box-h' }, ran ? '系統提示（不在對話裡，沒有被濃縮，照樣重讀）' : '系統提示（每次都會重讀）'),
      h('p', {}, RULE));
    const lock = pick === 'c' && h('div', { class: 'ws-box is-lock' },
      h('p', { class: 'ws-box-h' }, ran ? '退款鈕（設定在系統裡，和對話無關）' : '退款鈕'),
      h('p', {}, '要門市主管按同意，才送得出去。'));
    const talk = ran
      ? h('div', { class: 'ws-box' },
        h('p', { class: 'ws-box-h' }, '對話被濃縮成摘要（示意）'),
        h('p', {}, SUMMARY),
        pick === 'a' && h('p', { class: 'ws-maybe' }, `「${RULE}」：可能寫進摘要，也可能沒有。`))
      : h('div', { class: 'ws-box' },
        h('p', { class: 'ws-box-h' }, '對話（越來越長）'),
        h('ul', { class: 'ws-msgs' },
          pick === 'a' && msg(['同事', RULE], true),
          TALK.map((m) => msg(m))),
        h('p', { class: 'ws-more' }, MORE));
    stage.replaceChildren(...[sys, lock, talk, ran && h('p', { class: 'ws-next' }, NEXT)].filter(Boolean));
  }

  let shown = '';
  function result() {
    const { pick, ran, seen } = st();
    if (!pick) return ['idle', [h('p', {}, '先選規矩放在哪裡，再按「對話太長，濃縮一次」。')]];
    if (!ran) return ['idle', [h('p', {}, `選好了：${placeOf(pick).tag} ${placeOf(pick).name}。按「對話太長，濃縮一次」，看看之後會怎樣。`)]];
    const r = RESULT[pick];
    const all = seen.length === IDS.length;
    return [r.tone, [
      h('dl', { class: 'ws-qa' },
        h('div', {}, h('dt', {}, '濃縮後規矩還在嗎？'), h('dd', {}, h('b', {}, r.still[0]), r.still[1])),
        h('div', {}, h('dt', {}, '退款會不會先給主管看？'), h('dd', {}, h('b', {}, r.refund[0]), r.refund[1]))),
      h('p', { class: 'ws-verdict', 'data-tone': r.tone }, r.verdict),
      all
        ? h('div', { class: 'ws-all' },
          h('p', {}, h('b', {}, '三種都看過了：')),
          h('ul', {}, PLACES.map((p) => h('li', {}, `${p.tag} ${p.name}：${RESULT[p.id].short}`))))
        : h('p', {}, '換一種放法，再濃縮一次，比比看。')]];
  }

  function render() {
    const { pick, ran, seen } = st();
    for (const o of opts) {
      const on = o.p.id === pick;
      o.radio.checked = on;
      o.lab.classList.toggle('is-on', on);
    }
    // 濃縮過之後不用 disabled（焦點會掉），改用 aria-disabled，換一種放法才能再按
    squeeze.disabled = !pick;
    squeeze.setAttribute('aria-disabled', ran ? 'true' : 'false');
    squeeze.textContent = ran ? '已經濃縮了：換一種放法再試' : '對話太長，濃縮一次';
    reset.disabled = !pick && !seen.length;
    drawStage();
    // 內容沒變就不重畫結果，免得螢幕閱讀器重念
    const sig = JSON.stringify({ pick, ran, all: seen.length === IDS.length });
    if (sig === shown) return;
    shown = sig;
    const [tone, nodes] = result();
    out.dataset.tone = tone;
    out.replaceChildren(...nodes.filter(Boolean));
  }

  render();
}
