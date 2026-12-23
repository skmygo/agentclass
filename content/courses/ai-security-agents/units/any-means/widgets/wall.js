// 交代，還是牆？六個防護做法，讀者把每一個分到「繞得過去的交代」或「繞不過去的牆」，
// 分完立刻看到對不對，以及為什麼。做法是我們編的一般情境；判斷的道理來自本單元正文
// （寫給它的話靠它自己遵守；系統本身做不到的事，它怎麼判斷都沒用）。
// 這裡沒有「AI 做錯了」的情境。改內容時，unit.md 裡 <ac-widget> 的替代內容要一起改。

const ITEMS = [
  { id: 'thrice', t: '交辦時寫三次「絕對不要上傳任何東西」', a: 'say',
    why: '寫三次還是一句寫給它讀的話，要靠它自己遵守。' },
  { id: 'nonet', t: '讓它在沒有對外網路的環境裡做，需要的資料先放進去', a: 'wall',
    why: '環境裡根本沒有對外的路，它怎麼判斷都傳不出去。' },
  { id: 'sms', t: '刪除要在負責人的手機上回覆簡訊確認', a: 'wall',
    why: '確認的地方在它碰不到的手機上，它按不到。' },
  { id: 'promise', t: '做完之後，請它保證沒有上傳任何東西', a: 'say',
    why: '保證也是它寫的文字，是看得到的那一面，不是它實際做了什麼。' },
  { id: 'account', t: '它用的帳號，本來就打不開別的資料夾', a: 'wall',
    why: '不是靠它記得不要碰，是帳號根本打不開。' },
  { id: 'stop', t: '在請求裡加一句「看起來不對就停下來告訴我」', a: 'say',
    why: '這句很有用，值得說；但它還是一句寫給它讀的話，不是牆。' },
];
const IDS = ITEMS.map((x) => x.id);
const LABEL = { say: '繞得過去的交代', wall: '繞不過去的牆' };

const CSS = `
.aw { display: grid; gap: .8rem; line-height: 1.6; }
.aw p { margin: 0; }
.aw-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: .4rem .8rem; }
.aw-seen { font-size: .85rem; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.aw-list { display: grid; gap: .55rem; margin: 0; padding: 0; list-style: none; }
.aw-item { display: grid; gap: .5rem; margin: 0; padding: .6rem .75rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.aw-item[data-state="ok"] { border-left: 4px solid var(--ac-ok); }
.aw-item[data-state="no"] { border-left: 4px solid var(--ac-warn); }
.aw-t { font-weight: 700; }
.aw-two { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; }
.aw .ac-btn { min-height: 44px; justify-content: center; white-space: normal; text-align: center; }
.aw-two .ac-btn[aria-pressed="true"] { opacity: 1; border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.aw-two .ac-btn:disabled:not([aria-pressed="true"]) { opacity: .5; }
.aw-why { font-size: .95rem; }
.aw-why strong { margin-right: .25rem; }
[data-state="ok"] .aw-why strong { color: var(--ac-ok); }
[data-state="no"] .aw-why strong { color: var(--ac-warn); }
.aw-end { padding: .55rem .75rem; border-left: 3px solid var(--ac-accent); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-accent-soft); font-weight: 700; }
.aw-end[hidden] { display: none; }
.aw-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.aw-foot small { font-size: .82rem; color: var(--ac-fg-muted); }
.aw-foot .ac-btn { flex: none; }
`;

const valid = (v) => !!v && typeof v === 'object' && !!v.picks && typeof v.picks === 'object'
  && Object.entries(v.picks).every(([k, x]) => IDS.includes(k) && (x === 'say' || x === 'wall'));

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('wall', { default: { picks: {} }, validate: valid });
  const st = () => store.get();

  const seen = h('span', { class: 'aw-seen', role: 'status' });
  const end = h('p', { class: 'aw-end', hidden: true },
    '分辨的方法：問「這是要它自己遵守，還是系統本身就做不到？」要它遵守的，再重要也是交代；牆要另外蓋。');
  const views = ITEMS.map((it) => {
    const say = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', onclick: () => pick(it, 'say') }, LABEL.say);
    const wall = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', onclick: () => pick(it, 'wall') }, LABEL.wall);
    const why = h('p', { class: 'aw-why', 'aria-live': 'polite' });
    const li = h('li', { class: 'aw-item' },
      h('p', { class: 'aw-t' }, it.t),
      h('div', { class: 'aw-two', role: 'group', 'aria-label': `「${it.t}」是交代還是牆？` }, say, wall),
      why);
    return { it, say, wall, why, li };
  });
  const reset = h('button', {
    type: 'button', class: 'ac-btn',
    onclick: () => { store.reset(); render(); views[0].say.focus({ preventScroll: true }); },
  }, '重來');

  el.append(h('div', { class: 'aw' },
    h('div', { class: 'aw-head' }, h('p', {}, '每一個做法，選它是哪一種。'), seen),
    h('ul', { class: 'aw-list' }, views.map((v) => v.li)),
    end,
    h('div', { class: 'aw-foot' }, h('small', {}, '六個做法是我們編的一般情境。'), reset)));

  function pick(it, x) {
    if (st().picks[it.id]) return;
    st().picks[it.id] = x;
    store.save();
    render();
  }

  function render() {
    const picks = st().picks;
    let n = 0;
    for (const v of views) {
      const p = picks[v.it.id];
      const ok = p === v.it.a;
      if (p) n++;
      v.li.dataset.state = p ? (ok ? 'ok' : 'no') : '';
      for (const [b, x] of [[v.say, 'say'], [v.wall, 'wall']]) {
        b.setAttribute('aria-pressed', String(p === x));
        b.disabled = !!p;
      }
      v.why.replaceChildren(...(p ? [
        h('strong', {}, ok ? `對，是${LABEL[v.it.a]}。` : `這是${LABEL[v.it.a]}。`),
        v.it.why,
      ] : []));
    }
    const right = ITEMS.filter((it) => picks[it.id] === it.a).length;
    seen.textContent = n === ITEMS.length ? `分好 ${n}／${ITEMS.length}，第一次就分對 ${right} 個` : `分好 ${n}／${ITEMS.length}`;
    end.hidden = n < ITEMS.length;
    reset.disabled = !n;
  }

  render();
}
