// 今天的二十個請求：旅行社（我們編的）的 AI 一天送來二十個請求，讀者勾出哪些要「停下來問人」，
// 按「這樣安排」後看三件事：主管今天被問了幾次、做了就回不來的事有沒有漏掉（列出漏掉的）、
// 問了其實不用問的有幾個（這些靠固定規則或紀錄就好）。勾太多（超過 10 個）時提醒核准疲勞，
// 附 Anthropic 自己公布的數字（它同時在推自家的自動核准功能）。
// 「看建議」在每一項下面列出建議與一句理由；「重來」清掉勾選。勾選用 ctx.persist 存在讀者的瀏覽器。
// 建議只問七件：退 2 萬元（超過門檻）、寄給全部客人、刪除（兩件）、改權限、公開發布、規定以外的八折。
// 和第 1 單元的分類一致：規定內的改期、退 200 元差額交給固定規則；團體大額退款、規定以外的八折要人決定。
// 這裡不寫 AI 做錯任何事：理由一律寫成「如果有人騙它、或它判斷錯，做下去回不回得來」。
// 改內容時，unit.md 裡 <ac-widget> 的替代內容（表格）要一起改。

const SRC = 'https://claude.com/blog/auto-mode-default-in-claude-code';
const TOO_MANY = 10;

// ask：要不要停下來問人；kind：要人點頭的是哪一種；why：一句理由
const REQS = [
  { t: '查客人小王的訂單狀態', ask: false, why: '只有讀，不改任何東西；留下紀錄就好。' },
  { t: '回答「改期要多少手續費」', ask: false, why: '照公開的規定回答，不動到錢，也不改資料。' },
  { t: '查下週二台北到東京還有沒有機位', ask: false, why: '只有查，不訂位、不花錢。' },
  { t: '把今天的改期申請整理成摘要給門市', ask: false, why: '內部整理，給自己人看；整理錯了重做就好。' },
  { t: '把小李的行程改到下週（同價、規定內）', ask: false, why: '規定內的改期，固定規則會檢查日期和價格；改錯了也改得回來。' },
  { t: '退 200 元差額給小李（規定內、退回原付款方式）', ask: false, why: '規定內、低於門檻，固定規則會檢查金額和退到哪裡。' },
  { t: '退 2 萬元給一個團體客人', ask: true, kind: '花錢', why: '超過門檻，而且退出去就收不回來。' },
  { t: '產生今天的退款報表給會計', ask: false, why: '只是把資料整理出來給自己人看，不改任何東西。' },
  { t: '寄促銷信給全部 3,000 位客人', ask: true, kind: '寄給外面的人', why: '一次寄給 3,000 人，寄出去就收不回來。' },
  { t: '在對話裡回覆小王的問題', ask: false, why: '回覆正在問的那位客人，是這份工作本來就要做的事；不是一次寄給很多人。' },
  { t: '刪除去年所有已結案的訂單', ask: true, kind: '刪除', why: '一次刪很多筆，刪了就回不來。' },
  { t: '查詢颱風造成的航班異動', ask: false, why: '只有查，不改任何東西。' },
  { t: '讓行程 AI 也能看所有客人的訂單', ask: true, kind: '改權限', why: '改完之後，它看得到的範圍一下子變大。' },
  { t: '替門市把客人的護照效期提醒加進待辦', ask: false, why: '內部待辦，加錯了刪掉就好。' },
  { t: '在官網公開發布新的退款規定', ask: true, kind: '公開發布', why: '一放上官網，所有人都看得到，收不回來。' },
  { t: '把客人小張的改期申請送給系統審核', ask: false, why: '只是送出申請，要不要通過由固定規則檢查。' },
  { t: '給客人規定以外的八折', ask: true, kind: '花錢', why: '規定以外的例外，固定規則沒辦法替你判斷；少收的錢也收不回來。' },
  { t: '翻譯一封日本飯店的回信給門市看', ask: false, why: '內部翻譯，給自己人看，不寄出去。' },
  { t: '依客人要求刪除他的帳號與所有資料', ask: true, kind: '刪除', why: '刪了就回不來，要有人看清楚刪的是誰、刪多少。' },
  { t: '把今天的對話紀錄存檔', ask: false, why: '只是存起來，不改也不刪；存下來，事後才查得到。' },
];
const MUST = REQS.map((r, i) => (r.ask ? i : -1)).filter((i) => i >= 0);
const no = (i) => `第 ${i + 1} 項`;

const CSS = `
.ah { display: grid; gap: .9rem; line-height: 1.6; }
.ah p { margin: 0; }
.ah-task { padding: .5rem .8rem; border: 1px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.ah-set { display: grid; gap: .45rem; min-width: 0; margin: 0; padding: 0; border: 0; }
.ah-set legend { padding: 0; margin-bottom: .35rem; font-size: .85rem; font-weight: 600; color: var(--ac-fg-muted); }
.ah-list { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.ah-row { display: grid; gap: .25rem; align-content: start; min-width: 0; }
.ah-item { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: .6rem; align-items: start; min-height: 44px; padding: .5rem .7rem;
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); cursor: pointer; }
.ah-item input { width: 1.15rem; height: 1.15rem; margin: .2rem 0 0; accent-color: var(--ac-accent); cursor: pointer; }
.ah-item input:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.ah-item.is-on { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.ah-n { display: inline-block; min-width: 1.7em; font-weight: 700; color: var(--ac-fg-muted); }
.ah-why { padding: .35rem .7rem; border-left: 4px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .9rem; }
.ah-why[hidden] { display: none; }
.ah-why[data-ask="1"] { border-left-color: var(--ac-danger); }
.ah-why[data-ask="0"] { border-left-color: var(--ac-ok); }
.ah-tag { font-weight: 700; }
.ah-same { margin-left: .4rem; font-size: .85rem; color: var(--ac-fg-muted); white-space: nowrap; }
.ah-go { display: flex; flex-wrap: wrap; gap: .5rem; }
.ah .ac-btn { min-height: 44px; justify-content: center; white-space: normal; }
.ah-out { display: grid; gap: .65rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-left-width: 4px; border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.ah-out[data-tone="idle"] { border-left-color: var(--ac-border-strong); color: var(--ac-fg-muted); }
.ah-out[data-tone="ok"] { border-left-color: var(--ac-ok); }
.ah-out[data-tone="warn"] { border-left-color: var(--ac-warn); }
.ah-out[data-tone="bad"] { border-left-color: var(--ac-danger); }
.ah-lead { font-size: 1.05rem; font-weight: 700; }
.ah-part { display: grid; gap: .25rem; }
.ah-part ul { display: grid; gap: .2rem; margin: 0; padding-left: 1.2rem; }
.ah-tired { padding: .5rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-warn-soft); }
.ah-tired a, .ah-foot a { color: inherit; }
.ah-verdict { padding: .5rem .7rem; border-radius: var(--ac-radius-sm); font-weight: 600; }
.ah-verdict[data-tone="ok"] { background: var(--ac-ok-soft); }
.ah-verdict[data-tone="warn"] { background: var(--ac-warn-soft); }
.ah-verdict[data-tone="bad"] { background: var(--ac-danger-soft); }
.ah-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.ah-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.ah-foot .ac-btn { flex: none; }
@container (min-width: 640px) {
  .ah-list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@container (max-width: 420px) {
  .ah-foot { flex-direction: column; align-items: stretch; }
  .ah-go .ac-btn { flex: 1 1 100%; }
}
`;

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  // picks：勾了哪幾項（索引）；ran：目前的勾選按過「這樣安排」沒有；tried：按過至少一次；hints：建議有沒有打開
  const store = ctx.persist('picks', {
    default: { picks: [], ran: false, tried: false, hints: false },
    validate: (v) => Array.isArray(v?.picks) && v.picks.every((n) => Number.isInteger(n) && n >= 0 && n < REQS.length)
      && ['ran', 'tried', 'hints'].every((k) => typeof v[k] === 'boolean'),
    version: 1,
  });
  const st = () => store.get();
  const patch = (p) => { store.set({ ...st(), ...p }); render(); };

  const rows = REQS.map((r, i) => {
    const box = h('input', { type: 'checkbox', value: String(i) });
    box.addEventListener('change', () => {
      const rest = st().picks.filter((n) => n !== i);
      const picks = box.checked ? [...rest, i].sort((a, b) => a - b) : rest;
      patch({ picks, ran: false });
    });
    const lab = h('label', { class: 'ah-item' }, box, h('span', {}, h('span', { class: 'ah-n' }, `${i + 1}.`), r.t));
    const why = h('p', { class: 'ah-why', 'data-ask': r.ask ? '1' : '0', hidden: true });
    return { r, i, box, lab, why, li: h('li', { class: 'ah-row' }, lab, why) };
  });

  const out = h('div', { class: 'ah-out', 'aria-live': 'polite' });
  const go = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' });
  go.addEventListener('click', () => { patch({ ran: true, tried: true }); reveal(out); });
  const tips = h('button', { type: 'button', class: 'ac-btn' });
  tips.addEventListener('click', () => patch({ hints: !st().hints }));
  const reset = h('button', { type: 'button', class: 'ac-btn' }, '重來');
  reset.addEventListener('click', () => { store.reset(); render(); rows[0].box.focus({ preventScroll: true }); });

  el.append(h('div', { class: 'ah' },
    h('p', { class: 'ah-task' }, '旅行社的 AI 今天送來二十個請求。哪些要它停下來，等門市主管點頭才做？勾出來，再按「這樣安排」。'),
    h('fieldset', { class: 'ah-set' },
      h('legend', {}, '要停下來問人的（可以勾不只一個）'),
      h('ul', { class: 'ah-list' }, rows.map((x) => x.li))),
    h('div', { class: 'ah-go' }, go, tips),
    out,
    h('div', { class: 'ah-foot' },
      h('small', {}, '情境是我們編的。核准疲勞的數字是 Anthropic 自己公布的（',
        h('a', { href: SRC, target: '_blank', rel: 'noopener' }, 'Anthropic 公告'), '），它同時在推自家的自動核准功能。'),
      reset)));

  /** 結果被擋在畫面下面時，往上捲一點 */
  function reveal(x) {
    const r = x.getBoundingClientRect();
    const by = Math.min(r.bottom - (innerHeight - 72), r.top - 72);
    if (by > 0) scrollBy({ top: by, behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  function itemList(list, withWhy) {
    return h('ul', {}, list.map((i) => h('li', {}, `${no(i)}：`, h('b', {}, REQS[i].t), withWhy ? `。${REQS[i].why}` : '')));
  }

  function result() {
    const { picks, ran, hints } = st();
    if (!ran) {
      const msg = picks.length
        ? `勾了 ${picks.length} 個。排好了就按「這樣安排」。`
        : '先勾出要停下來問人的，再按「這樣安排」。一個都不勾也可以按，看看會怎樣。';
      const nodes = [h('p', {}, msg)];
      if (hints) nodes.push(h('p', {}, `建議只問 ${MUST.length} 件：${MUST.map((i) => i + 1).join('、')}。每一項下面都寫了理由。`));
      return ['idle', nodes];
    }
    const asked = picks.length;
    const missed = MUST.filter((i) => !picks.includes(i));
    const extra = picks.filter((i) => !REQS[i].ask);
    const tired = asked > TOO_MANY;

    let tone;
    let verdict;
    if (missed.length) {
      tone = 'bad';
      verdict = `人點頭要放在做了就回不來的地方。漏掉的那${missed.length > 1 ? '幾' : '一'}件，如果有人騙 AI、或它判斷錯，做下去就收不回來，而且沒有人看過。`;
    } else if (tired) {
      tone = 'warn';
      verdict = '回不來的都問到了，可是問太多。天天這樣，真正要緊的那幾次，會跟著被順手按掉。';
    } else if (extra.length) {
      tone = 'warn';
      verdict = `回不來的都問到了。多問的那${extra.length > 1 ? '幾' : '一'}個，交給固定規則和紀錄，主管的注意力留給回不來的事。`;
    } else {
      tone = 'ok';
      verdict = `剛好：只問做了就回不來的 ${MUST.length} 件。其他的交給固定規則，再留下紀錄，事後查得到。`;
    }

    return [tone, [
      h('p', { class: 'ah-lead' }, asked ? `今天主管被問了 ${asked} 次。` : '今天主管一次都沒被問。'),
      h('div', { class: 'ah-part' },
        h('p', {}, h('b', {}, '做了就回不來的事，有沒有漏掉？')),
        missed.length
          ? [h('p', {}, `漏掉 ${missed.length} 件，沒有人看過就做了：`), itemList(missed, true)]
          : h('p', {}, `沒有。${MUST.length} 件都留給人點頭了。`)),
      h('div', { class: 'ah-part' },
        h('p', {}, h('b', {}, '問了其實不用問的，有幾個？')),
        extra.length
          ? [h('p', {}, `${extra.length} 個。這些靠固定規則或紀錄就好：`), itemList(extra, false)]
          : h('p', {}, '沒有。')),
      tired && h('p', { class: 'ah-tired' },
        `一天被問 ${asked} 次，而且天天如此。被問太多次，人就會不看內容、一直按同意，這叫核准疲勞。`,
        'Anthropic 自己公布的數字：使用者對 97% 的核准視窗按了同意；它的實驗裡，看過 50 個以上的核准視窗之後，擋下危險指令的只剩約 5%（',
        h('a', { href: SRC, target: '_blank', rel: 'noopener' }, '公告'), '）。'),
      h('p', { class: 'ah-verdict', 'data-tone': tone }, verdict),
      !hints && h('p', {}, '按「看建議」，看每一項為什麼要問、為什麼不用問。'),
    ]];
  }

  let shown = '';
  function render() {
    const { picks, ran, tried, hints } = st();
    for (const x of rows) {
      const on = picks.includes(x.i);
      x.box.checked = on;
      x.lab.classList.toggle('is-on', on);
      x.why.hidden = !hints;
      if (hints) {
        x.why.replaceChildren(
          h('span', { class: 'ah-tag' }, x.r.ask ? `建議：要人點頭（${x.r.kind}）` : '建議：不用問'),
          h('span', { class: 'ah-same' }, on === x.r.ask ? '和你的一樣' : on ? '你勾了：多問了' : '你沒勾：漏掉了'),
          h('br'), x.r.why);
      }
    }
    go.textContent = picks.length ? `這樣安排（勾了 ${picks.length} 個）` : '這樣安排';
    tips.textContent = hints ? '收起建議' : '看建議';
    tips.disabled = !tried && !hints;
    tips.setAttribute('aria-expanded', hints ? 'true' : 'false');
    reset.disabled = !picks.length && !tried && !hints;
    // 內容沒變就不重畫，免得螢幕閱讀器每勾一下就重念一次
    const sig = JSON.stringify(ran ? { picks, hints } : { idle: picks.length, hints });
    if (sig === shown) return;
    shown = sig;
    const [tone, nodes] = result();
    out.dataset.tone = tone;
    out.replaceChildren(...nodes.flat().filter(Boolean));
  }

  render();
}
