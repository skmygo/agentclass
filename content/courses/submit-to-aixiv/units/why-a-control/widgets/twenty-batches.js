const SIZES = [
  { n: 500, mean: '2.28', low: '0.18', high: '4.39', over: 5, diff: [-7.58, -1.95, 6.95, 12.81, 5.33, 2.93, 5.28, 7.25, -2.46, 4.97, 0.59, 1.6, -1.14, 3.58, -3.23, 4.27, 4.35, 0.88, -0.36, 1.6] },
  { n: 1000, mean: '2.65', low: '1.17', high: '4.13', over: 5, diff: [4.01, 3.14, 3.41, 5.44, 4.98, 2.63, 5.91, -1.56, -0.87, 6.62, -1.2, 3.95, 0.36, 2.21, 1.86, -1.25, 5.65, -3.84, 3.59, 7.96] },
  { n: 2000, mean: '2.78', low: '1.68', high: '3.87', over: 2, diff: [4.16, 4.59, 2.37, 4.63, 1.82, 2.82, 4.29, 1.35, -1.05, 7.65, -1.44, -1.26, 2.24, 1.41, 3.85, 1.04, 4.0, 3.48, 4.21, 5.44] },
  { n: 4000, mean: '3.01', low: '1.98', high: '4.04', over: 4, diff: [1.78, 5.82, 5.85, 2.68, 0.43, 2.05, 5.7, 1.75, 2.34, 4.57, 0.74, 0.85, -2.48, 5.76, 3.83, 2.78, 3.9, 4.45, 4.96, 2.4] },
  { n: 8000, mean: '2.81', low: '1.67', high: '3.95', over: 4, diff: [-0.48, 6.46, 5.46, 4.1, 3.89, 3.16, 6.06, -1.53, 0.74, 3.04, -1.12, 0.13, 0.31, 4.77, 3.09, 1.72, 4.96, 4.1, 5.02, 2.32] },
];
const FIRST = 5.54;
const LIMIT = 5;
const MIN = -8;
const MAX = 14;
const at = (v) => `${((v - MIN) / (MAX - MIN)) * 100}%`;
const show = (v) => v.toFixed(2).replace('-', '−');

const CSS = `
.tb { display: grid; gap: .85rem; line-height: 1.65; }
.tb p { margin: 0; }
.tb-sizes { display: flex; flex-wrap: wrap; gap: .4rem; }
.tb .ac-btn { min-height: 44px; white-space: normal; justify-content: center; }
.tb-sizes .ac-btn { min-width: 4.4rem; }
.tb-sizes .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.tb-plot { position: relative; padding: 1.7rem 0 1.6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); overflow: hidden; }
.tb-rows { position: relative; display: grid; gap: 0; height: 252px; align-content: start; }
.tb-row { position: relative; height: 12px; }
.tb-row i { position: absolute; top: 1px; width: 10px; height: 10px; margin-left: -5px; border-radius: 50%; background: var(--ac-accent); }
.tb-row i[data-over="true"] { border-radius: 1px; background: var(--ac-warn); transform: rotate(45deg); }
.tb-row i[data-first="true"] { background: transparent; border: 2px solid var(--ac-warn); }
.tb-line { position: absolute; top: 1.5rem; bottom: 1.5rem; width: 2px; margin-left: -1px; background: var(--ac-mark); }
.tb-line[data-kind="zero"] { width: 1px; background: var(--ac-border-strong); }
.tb-tag { position: absolute; font-size: .8rem; line-height: 1.2; white-space: nowrap; transform: translateX(-50%); color: var(--ac-fg-muted); }
.tb-tag[data-top="true"] { top: .3rem; color: var(--ac-fg); font-weight: 700; }
.tb-tag[data-top="false"] { bottom: .3rem; }
.tb-key { display: flex; flex-wrap: wrap; gap: .2rem .9rem; font-size: .85rem; color: var(--ac-fg-muted); }
.tb-acts { display: flex; flex-wrap: wrap; gap: .45rem; }
.tb-say { display: grid; gap: .3rem; padding: .7rem .85rem; border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
`;

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const START = { n: 2000, seen: 0 };
  const store = ctx.persist('batches', { default: START, validate: (v) => v && SIZES.some((s) => s.n === v.n) && Number.isInteger(v.seen) && v.seen >= 0 && v.seen <= 20, version: 1 });
  const set = (patch) => { store.set({ ...store.get(), ...patch }); render(); };

  const sizes = SIZES.map((s) => ({ s, b: h('button', { type: 'button', class: 'ac-btn', onclick: () => set({ n: s.n }) }, s.n.toLocaleString('en-US')) }));
  const rows = h('div', { class: 'tb-rows' });
  const next = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => set({ seen: Math.min(20, store.get().seen + 1) }) }, '再看一批');
  const all = h('button', { type: 'button', class: 'ac-btn', onclick: () => set({ seen: 20 }) }, '20 批全部看');
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); render(); } }, '重來');
  const say = h('div', { class: 'tb-say', role: 'status' });
  const key = h('span', {}, '空心：原本的那一批');

  el.append(h('div', { class: 'tb' },
    h('p', {}, '每一點是一批：放大之後沒見過的比例，減掉沒放大的比例。', h('strong', {}, '一批一批看，什麼時候你敢下結論？')),
    h('div', { class: 'tb-plot', 'aria-hidden': 'true' },
      h('span', { class: 'tb-tag', 'data-top': 'true', style: { left: at(LIMIT) } }, '門檻 5'),
      h('span', { class: 'tb-tag', 'data-top': 'false', style: { left: at(0) } }, '0'),
      h('span', { class: 'tb-tag', 'data-top': 'false', style: { left: at(-5) } }, '−5'),
      h('span', { class: 'tb-tag', 'data-top': 'false', style: { left: at(LIMIT) } }, '5'),
      h('span', { class: 'tb-tag', 'data-top': 'false', style: { left: at(10) } }, '10'),
      h('i', { class: 'tb-line', 'data-kind': 'zero', style: { left: at(0) } }),
      h('i', { class: 'tb-line', style: { left: at(LIMIT) } }), rows),
    h('div', { class: 'tb-key' }, key, h('span', {}, '● 沒超過 5'), h('span', {}, '◆ 超過 5'), h('span', {}, '左右：差了幾個百分點'), h('span', {}, '上下：看的先後')),
    h('div', { class: 'tb-acts' }, next, all, reset), say,
    h('p', {}, '每一段跑幾次？換一個次數，看結論會不會變。'),
    h('div', { class: 'tb-sizes', role: 'group', 'aria-label': '每一段跑幾次' }, sizes.map((x) => x.b))));

  function dot(v, first) {
    return h('div', { class: 'tb-row' }, h('i', { 'data-over': String(v > LIMIT), 'data-first': String(Boolean(first)), style: { left: at(v) } }));
  }

  function render() {
    const { n, seen } = store.get();
    const s = SIZES.find((x) => x.n === n);
    const cur = s.diff.slice(0, seen);
    sizes.forEach((x) => x.b.setAttribute('aria-pressed', String(x.s === s)));
    rows.replaceChildren(...(n === 2000 ? [dot(FIRST, true)] : []), ...cur.map((v) => dot(v)));
    key.hidden = n !== 2000;
    next.disabled = seen === 20;
    all.disabled = seen === 20;
    reset.disabled = seen === 0 && n === START.n;
    if (seen === 0) {
      say.replaceChildren(h('p', {}, n === 2000
        ? '現在只有原本的那一批，差 5.54，剛好超過 5。照這一批說，就是「要做 Lean」。再看一批新的。'
        : '這個次數還沒有開始看。按「再看一批」。'));
      return;
    }
    const v = cur[seen - 1];
    if (seen < 20) {
      const over = cur.filter((x) => x > LIMIT).length;
      say.replaceChildren(
        h('p', {}, h('strong', {}, `第 ${seen} 批差 ${show(v)}，${v > LIMIT ? '超過' : '沒有超過'} 5。`), v > LIMIT ? '單看這一批，會說「要做」。' : '單看這一批，會說「不用做」。'),
        h('p', {}, `看過的 ${seen} 批裡，有 ${over} 批超過 5。`));
      return;
    }
    say.replaceChildren(
      h('p', {}, h('strong', {}, `20 批平均差 ${s.mean}，合理的範圍是 ${s.low} 到 ${s.high}，整段都在 5 以下。`), '照修正後的標準：不成立，不用做 Lean。'),
      h('p', {}, `單看一批的話，有 ${s.over} 批會讓你說出相反的結論。`));
  }

  render();
}
