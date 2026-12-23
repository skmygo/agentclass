// 訂社服：AI 照登記表做好訂單，附上五句說明。讀者一句一句決定「收下」還是「先不收」，
// 先不收的再選一個做法，看哪一種問法真的拿得到答案。
// AI 沒有做錯：五句都和登記表、和讀者的交代對得起來。不能收的三句，各是一種原因：
//   資料互相矛盾（小安填了兩次）、AI 看不到（勾不等於錢）、人沒講清楚（越快越好沒有日期）。
// 登記表、對話、戶頭都是編的，畫面上有註明。改內容時，unit.md 的替代內容要一起改。

const ASKED = '幫我把這張登記表整理成給廠商的訂單。一人一件，重複填的只算一件。一件 350 元，越快越好。順便看看大家付錢了沒。';

// [名字, 尺寸]；每一筆都有打勾
const FORM = [['小美', 'S'], ['阿德', 'M'], ['小安', 'M'], ['阿凱', 'L'], ['小芸', 'S'], ['大熊', 'L'], ['林老師', 'M'], ['小安', 'L'], ['小傑', 'M']];

// t：AI 的說明；why：可不可以收的理由；mark：看過之後，登記表上要標出誰
// how（先不收的才有）：q 是下一步的問題；做法照畫面順序排，good 拿得到答案，另一個拿回來的還是同一句話
// result：最後的總結 [項目, 它原本說的, 弄清楚之後, 原因]
const ITEMS = [
  { id: 'count', t: '一共 8 件。', mark: '小安',
    why: '登記表有 9 筆，小安占了 2 筆，所以是 8 個人。你說好一人一件，自己數一遍就對得起來。' },
  { id: 'size', t: '小安填了兩次，我先照後面那次，算 L。', mark: '小安',
    why: 'M 和 L 只有一個對。它先挑了後面那個，可是後面填的不一定是小安要的。',
    how: [
      { t: '請 AI 再檢查一次', ai: '表上第 3 筆是 M，第 8 筆是 L，兩筆都是小安。', why: '它手上只有這張表，再看幾次都一樣。' },
      { t: '傳訊息問小安', good: true, why: '小安回你：「我要 M。L 是幫我弟問的，他不買了。」訂單改成 M。' },
    ],
    result: ['小安的尺寸', '算 L', '改成 M', '資料互相矛盾'] },
  { id: 'price', t: '一件 350 元，總價 2,800 元。',
    why: '350 元是你說的，乘上 8 件就是 2,800 元。拿計算機按一次就知道。' },
  { id: 'paid', t: '付款：表上 8 個人都打了勾。', mark: '大熊',
    why: '它說的是勾，不是錢。勾是大家自己打的，錢有沒有進來，它看不到。',
    how: [
      { t: '打開戶頭，數進來幾筆', good: true, why: '戶頭只進來 7 筆 350 元，少了大熊的。大熊說：「我以為轉成功了。」先請大熊補上。' },
      { t: '問 AI：「你確定大家都付了嗎？」', ai: '我只看得到表上的勾，看不到你實際收到多少錢。', why: '它很老實，可是錢到了沒，你還是不知道。' },
    ],
    result: ['付款', '8 個勾', '收到 7 筆', 'AI 看不到你的戶頭'] },
  { id: 'date', t: '交貨時間寫「越快越好」。',
    why: '這是你的原話，它照著寫。你 5 月 20 日就要穿，可是這一天，你沒有告訴它。',
    how: [
      { t: '跟 AI 說：「真的很急，拜託」', ai: '好，我改成「非常急，請盡快」。', why: '廠商看了，還是不知道是哪一天。' },
      { t: '跟 AI 說：「5 月 18 日前要拿到」', good: true, why: '訂單改成「5 月 18 日前交貨」。廠商回你：「可以，這星期五前要下單。」' },
    ],
    result: ['交貨時間', '越快越好', '5 月 18 日前', '你沒講清楚'] },
];

const CSS = `
.od { display: flex; flex-direction: column; gap: .85rem; line-height: 1.6; }
.od p { margin: 0; }
.od-who { margin: 0 0 .2rem; font-size: .8rem; font-weight: 600; color: var(--ac-fg-muted); }
.od-side { display: grid; gap: .7rem; align-content: start; }
.od-me { padding: .5rem .75rem; border: 1px solid var(--ac-accent); border-radius: var(--ac-radius) 4px var(--ac-radius) var(--ac-radius); background: var(--ac-accent-soft); font-size: .95rem; }
.od-form { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1px; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-border); overflow: hidden; }
.od-form li { display: grid; grid-template-columns: .8rem minmax(0, 1fr) auto auto; gap: .25rem; align-items: center; margin: 0; padding: .35rem .4rem; background: var(--ac-bg-elev); font-size: .9rem; line-height: 1.3; }
.od-form li > i { font-style: normal; font-size: .75rem; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.od-form li > b { min-width: 1em; text-align: center; }
.od-form li > span:last-child { color: var(--ac-ok); }
.od-form li.is-mark { background: var(--ac-warn-soft); box-shadow: inset 3px 0 0 var(--ac-warn); }
.od-head { display: flex; align-items: flex-end; justify-content: space-between; gap: .6rem; margin-bottom: .5rem; }
.od-bubble { width: fit-content; padding: .45rem .8rem; border: 1px solid var(--ac-border-strong); border-radius: 4px 14px 14px 14px; background: var(--ac-surface); font-weight: 700; }
.od-seen { flex: none; font-size: .85rem; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.od-list { display: grid; gap: .55rem; margin: 0; padding: 0; list-style: none; }
.od-item { margin: 0; padding: .6rem .75rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.od-item[data-state="ok"] { border-left: 4px solid var(--ac-ok); }
.od-item[data-state="hold"] { border-left: 4px solid var(--ac-warn); }
.od-item[data-state="fixed"] { border-left: 4px solid var(--ac-accent); }
.od-line { display: flex; align-items: baseline; justify-content: space-between; gap: .6rem; font-weight: 700; }
.od-tag { flex: none; font-size: .8rem; font-weight: 700; }
[data-state="ok"] .od-tag { color: var(--ac-ok); }
[data-state="hold"] .od-tag { color: var(--ac-warn); }
[data-state="fixed"] .od-tag { color: var(--ac-accent); }
.od-body { display: grid; gap: .5rem; margin-top: .5rem; font-size: .95rem; }
.od-body:focus { outline: none; }
.od-two { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; }
.od-how { display: grid; gap: .45rem; }
.od .ac-btn { min-height: 44px; justify-content: center; white-space: normal; }
.od-how .ac-btn { justify-content: flex-start; text-align: left; }
.od-how .ac-btn[disabled] { opacity: 1; color: var(--ac-fg-muted); border-style: dashed; cursor: default; }
.od-ai { padding: .45rem .7rem; border: 1px solid var(--ac-border); border-radius: 4px 12px 12px 12px; background: var(--ac-surface); }
.od-got { padding: .5rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.od-end { display: grid; gap: .6rem; padding-top: .9rem; border-top: 1px solid var(--ac-border); }
.od-end[hidden] { display: none; }
.od-end h4 { margin: 0; font-size: 1.05rem; color: var(--ac-fg); }
.od-end ul { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.od-end li { display: grid; gap: .05rem; margin: 0; padding: .45rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.od-end li small { font-size: .85rem; color: var(--ac-fg-muted); }
.od-was { color: var(--ac-fg-muted); }
.od-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.od-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.od-foot .ac-btn { flex: none; }
@container (max-width: 300px) { .od-form { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@container (min-width: 640px) {
  .od-work { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr); gap: 1.2rem; align-items: start; }
  .od-side { position: sticky; top: 4.5rem; }
  .od-form { grid-template-columns: 1fr; }
  .od-form li { grid-template-columns: 1.2rem minmax(0, 1fr) 1.4rem auto; gap: .5rem; padding: .28rem .7rem; }
  .od-end ul { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@container (max-width: 639.9px) { .od-work { display: grid; gap: .85rem; } }
`;

const isIds = (o, vals) => o && typeof o === 'object' && Object.entries(o).every(([k, v]) => ITEMS.some((x) => x.id === k) && vals.includes(v));

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  el.style.overflow = 'clip'; // 外框原本是 hidden，裡面的 sticky 會失效；clip 一樣會裁切圓角
  // said：讀者對每一句的判斷（keep 收下、hold 先不收）；did：先不收之後選的做法（good、bad）
  const store = ctx.persist('order', {
    default: { said: {}, did: {} },
    validate: (v) => isIds(v?.said, ['keep', 'hold']) && isIds(v?.did, ['good', 'bad']),
  });
  const st = () => store.get();
  const done = (it) => (it.how ? st().did[it.id] === 'good' : !!st().said[it.id]);

  const cells = FORM.map(([name, size], i) => h('li', { 'data-name': name }, h('i', { 'aria-hidden': 'true' }, String(i + 1)), h('span', {}, name), h('b', {}, size), h('span', { role: 'img', 'aria-label': '已打勾' }, '✓')));
  const seen = h('span', { class: 'od-seen', role: 'status' });
  const views = ITEMS.map((it) => {
    const tag = h('span', { class: 'od-tag' });
    const body = h('div', { class: 'od-body', tabindex: '-1', 'aria-live': 'polite' });
    return { it, tag, body, li: h('li', { class: 'od-item' }, h('div', { class: 'od-line' }, h('span', {}, it.t), tag), body) };
  });
  const end = h('div', { class: 'od-end', hidden: true },
    h('h4', {}, '五句都沒說錯，還是有三件事要你處理'),
    h('ul', {}, ITEMS.filter((x) => x.result).map(({ result: [what, was, now, why] }) => h('li', {}, h('b', {}, what), h('span', {}, h('span', { class: 'od-was' }, was), ' → ', h('strong', {}, now)), h('small', {}, `原因：${why}`)))),
    h('p', {}, '照原本那張傳出去，小安會拿到大一號的衣服，大熊的 350 元要你先墊，衣服哪天到也沒有人知道。'));
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); render(); views[0].body.querySelector('button').focus({ preventScroll: true }); views[0].li.scrollIntoView({ block: 'center', behavior: ctx.reducedMotion ? 'auto' : 'smooth' }); } }, '重來');

  el.append(h('div', { class: 'od' },
    h('div', { class: 'od-work' },
      h('div', { class: 'od-side' },
        h('div', {}, h('p', { class: 'od-who' }, '你交代 AI 的話'), h('p', { class: 'od-me' }, ASKED)),
        h('div', {}, h('p', { class: 'od-who' }, '你貼給它的登記表（付了錢，自己打勾）'), h('ol', { class: 'od-form' }, cells))),
      h('div', {},
        h('div', { class: 'od-head' }, h('div', {}, h('p', { class: 'od-who' }, 'AI 交回訂單，附上五句說明'), h('p', { class: 'od-bubble' }, '「訂單做好了！」')), seen),
        h('ol', { class: 'od-list' }, views.map((v) => v.li)))),
    end,
    h('div', { class: 'od-foot' }, h('small', {}, '登記表、對話和戶頭都是我們編的，給你練習用。'), reset)));

  /** 新出現的字被擋在畫面下面時，往上捲一點；下面留給右下角的浮動按鈕 */
  function reveal(x) {
    const r = x.getBoundingClientRect();
    const by = Math.min(r.bottom - (innerHeight - 72), r.top - 72);
    if (by > 0) scrollBy({ top: by, behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  function act(v, fn) {
    fn(st());
    store.save();
    render();
    (v.body.querySelector('button:not([disabled])') || v.body).focus({ preventScroll: true });
    reveal(v.li);
  }

  const btn = (label, onclick, attrs = {}) => h('button', { type: 'button', class: 'ac-btn', onclick, ...attrs }, label);

  function bodyOf(v) {
    const { it } = v;
    const said = st().said[it.id];
    if (!said) {
      const say = (x) => () => act(v, (s) => { s.said[it.id] = x; });
      return [h('div', { class: 'od-two' }, btn('收下', say('keep')), btn('先不收', say('hold')))];
    }
    if (!it.how) return [h('p', {}, h('strong', {}, said === 'keep' ? '對，可以收。' : '小心一點沒錯，不過這句可以收。'), it.why)];
    const did = st().did[it.id];
    const bad = it.how.find((x) => !x.good);
    const good = it.how.find((x) => x.good);
    const why = h('p', {}, h('strong', {}, said === 'hold' ? '對，先不收。' : '這句先不要收。'), it.why);
    if (did === 'good') return [why, h('p', { class: 'od-got' }, h('strong', {}, `${good.t}。`), good.why)];
    return [why,
      h('p', {}, h('strong', {}, '接下來怎麼做？')),
      h('div', { class: 'od-how' }, it.how.map((x) => btn(x.t, () => act(v, (s) => { s.did[it.id] = x.good ? 'good' : 'bad'; }), { disabled: did === 'bad' && !x.good }))),
      did === 'bad' && h('p', { class: 'od-ai' }, `AI 回你：「${bad.ai}」`),
      did === 'bad' && h('p', {}, h('strong', {}, '答案還是沒有出現。'), bad.why, '換另一個做法。')];
  }

  function render() {
    const n = ITEMS.filter(done).length;
    seen.textContent = `看完 ${n}／${ITEMS.length}`;
    for (const v of views) {
      const said = st().said[v.it.id];
      const state = !said ? '' : !v.it.how ? 'ok' : done(v.it) ? 'fixed' : 'hold';
      v.li.dataset.state = state;
      v.tag.textContent = { ok: '✓ 收下', hold: '先不收', fixed: '✓ 弄清楚了' }[state] || '';
      v.body.replaceChildren(...bodyOf(v).filter(Boolean));
    }
    const marks = new Set(ITEMS.filter((it) => it.mark && done(it)).map((it) => it.mark));
    cells.forEach((c) => c.classList.toggle('is-mark', marks.has(c.dataset.name)));
    end.hidden = n < ITEMS.length;
    reset.disabled = !Object.keys(st().said).length;
  }

  render();
}
