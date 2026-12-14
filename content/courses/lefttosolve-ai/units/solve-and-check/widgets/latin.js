// 拉丁方與正交檢查器：實作紀錄附錄 A 的 L、M 兩個 10×10 方陣（列、行從 0 起算）。
// - 點格子（或方向鍵移動）：兩個方陣的同一格一起標亮，顯示 (L, M) 配對與它在 100 格裡出現幾次。
// - 「疊起來看」：100 格的 (L, M) 配對，加上「每種配對出現幾次」的 10×10 表。
// - 「截線」：選 k，標出 M 裡值為 k 的 10 格；它們剛好是 L 的一條截線（每列、每行各一格，L 的值 0–9 各一次）。
// - 改格子：數字按鈕或直接按數字鍵；三項檢查（L 拉丁、M 拉丁、配對全不同）即時更新並把衝突的格子標紅。
//   改過的方陣存在讀者瀏覽器（ctx.persist），「重設」回到附錄的版本；兩個「故意改壞」對照沙盒實跑的 verify.py。

const N = 10;
const L0 = [
  [5, 1, 7, 8, 4, 9, 3, 2, 6, 0], [8, 5, 3, 1, 2, 6, 9, 0, 7, 4], [2, 4, 8, 6, 9, 7, 0, 1, 5, 3], [4, 3, 0, 5, 1, 8, 6, 7, 2, 9],
  [0, 7, 9, 3, 5, 2, 4, 8, 1, 6], [6, 9, 5, 7, 8, 4, 1, 3, 0, 2], [1, 8, 4, 2, 0, 3, 5, 6, 9, 7], [9, 6, 2, 0, 3, 1, 7, 5, 4, 8],
  [3, 0, 6, 4, 7, 5, 2, 9, 8, 1], [7, 2, 1, 9, 6, 0, 8, 4, 3, 5],
];
const M0 = [
  [1, 6, 4, 9, 3, 8, 7, 0, 2, 5], [5, 8, 2, 0, 9, 3, 6, 4, 1, 7], [7, 4, 8, 5, 2, 9, 3, 1, 6, 0], [2, 3, 0, 4, 8, 6, 9, 7, 5, 1],
  [8, 0, 9, 1, 7, 4, 5, 2, 3, 6], [4, 5, 3, 6, 1, 0, 2, 9, 7, 8], [9, 7, 1, 3, 6, 5, 0, 8, 4, 2], [0, 1, 6, 2, 4, 7, 8, 5, 9, 3],
  [6, 9, 7, 8, 5, 2, 1, 3, 0, 4], [3, 2, 5, 7, 0, 1, 4, 6, 8, 9],
];
const ORIG = { L: L0, M: M0 };
const MAX_LINES = 5;

const CSS = `
.lt { display: grid; gap: .85rem; font-size: .95rem; line-height: 1.6; }
.lt-top { display: flex; flex-wrap: wrap; gap: .5rem .9rem; align-items: center; }
.lt-top .ac-choice__btn { min-height: 38px; }
.lt-hint { color: var(--ac-fg-muted); font-size: .85rem; }
.lt-kbar { display: grid; gap: .35rem; }
.lt-kbar[hidden] { display: none; }
.lt-kbar > span { font-size: .86rem; color: var(--ac-fg-muted); }
.lt-kbar .ac-choice { display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); gap: .3rem; }
.lt-kbar .ac-choice__btn { min-height: 38px; min-width: 0; padding: .2rem; justify-content: center; font-family: var(--ac-font-mono); }
@container (max-width: 420px) { .lt-kbar .ac-choice { grid-template-columns: repeat(5, minmax(0, 1fr)); } }

.lt-views { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
@container (min-width: 600px) { .lt-views { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } }
.lt-sq { container-type: inline-size; min-width: 0; }
.lt-sq[hidden] { display: none; }
.lt-sq-title { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: center; gap: .2rem .5rem; margin: 0 0 .35rem; font-weight: 700; font-size: .92rem; text-align: center; }
.lt-sq-title small { font-weight: 400; color: var(--ac-fg-muted); font-size: .8rem; }
.lt-grid { --cell: clamp(26px, calc((100cqi - 1.3rem) / 10), 38px);
  display: grid; grid-template-columns: 1.3rem repeat(10, var(--cell)); grid-template-rows: 1.25rem repeat(10, var(--cell));
  width: max-content; margin: 0 auto; }
.lt-axis { display: flex; align-items: center; justify-content: center; font: 12px/1 var(--ac-font-mono); color: var(--ac-fg-subtle); user-select: none; }
.lt-axis.is-on { color: var(--ac-accent); font-weight: 700; }
.lt-cell { -webkit-appearance: none; appearance: none; position: relative; box-sizing: border-box; margin: 0; padding: 0; min-width: 0;
  display: flex; align-items: center; justify-content: center; cursor: pointer;
  font: 600 15px/1 var(--ac-font-mono); color: var(--ac-fg); background-color: var(--ac-bg);
  border: 0; border-right: 1px solid var(--ac-border-strong); border-bottom: 1px solid var(--ac-border-strong); border-radius: 0; }
.lt-cell.is-c0 { border-left: 1px solid var(--ac-border-strong); }
.lt-cell.is-r0 { border-top: 1px solid var(--ac-border-strong); }
.lt-cell.is-cross { background-color: var(--ac-surface); }
.lt-cell:hover { background-color: var(--ac-surface-2); }
.lt-cell.is-bad { background-color: var(--ac-danger-soft); color: var(--ac-danger); font-weight: 800; }
.lt-cell.is-pdup { color: var(--ac-danger);
  background-image: repeating-linear-gradient(135deg, color-mix(in srgb, var(--ac-danger) 30%, transparent) 0 2px, transparent 2px 7px); }
.lt-cell.is-same { outline: 2px dashed var(--ac-warn); outline-offset: -5px; }
.lt-cell.is-tr { background-color: var(--ac-accent); color: var(--ac-accent-fg); font-weight: 800; }
.lt-cell.is-tr.is-bad { background-color: var(--ac-danger); color: var(--ac-bg); }
.lt-cell.is-dim { color: var(--ac-fg-subtle); font-weight: 400; }
.lt-cell.is-sel { box-shadow: inset 0 0 0 3px var(--ac-accent); z-index: 1; }
.lt-cell.is-sel:not(.is-tr):not(.is-bad) { background-color: var(--ac-accent-soft); color: var(--ac-accent); }
.lt-cell:focus { outline: none; }
.lt-cell:focus-visible { box-shadow: inset 0 0 0 3px var(--ac-accent), var(--ac-focus-ring); z-index: 2; }
.lt-cell.is-edit::after { content: ""; position: absolute; top: 3px; right: 3px; width: 6px; height: 6px; border-radius: 50%; background: var(--ac-warn); }
.lt-cell.is-pair { font-size: 12px; font-weight: 600; letter-spacing: -.02em; }
.lt-cnt .lt-n { display: flex; align-items: center; justify-content: center; box-sizing: border-box; font: 12px/1 var(--ac-font-mono);
  border-right: 1px solid var(--ac-border); border-bottom: 1px solid var(--ac-border); color: var(--ac-ok); background: var(--ac-ok-soft); }
.lt-cnt .lt-n.is-c0 { border-left: 1px solid var(--ac-border); }
.lt-cnt .lt-n.is-r0 { border-top: 1px solid var(--ac-border); }
.lt-cnt .lt-n.is-zero { background: var(--ac-bg); color: var(--ac-fg-subtle); }
.lt-cnt .lt-n.is-many { background: var(--ac-danger-soft); color: var(--ac-danger); font-weight: 800; font-size: 14px; }
.lt-cnt .lt-n.is-sel { box-shadow: inset 0 0 0 3px var(--ac-accent); }
.lt-cnt-sum { margin: .4rem 0 0; text-align: center; font-size: .85rem; color: var(--ac-fg-muted); }

.lt-legend { display: flex; flex-wrap: wrap; gap: .25rem 1rem; margin: 0; padding: 0; list-style: none; font-size: .82rem; color: var(--ac-fg-muted); }
.lt-legend li { display: inline-flex; align-items: center; gap: .35rem; }
.lt-sw { display: inline-block; width: 16px; height: 16px; border: 1px solid var(--ac-border-strong); background: var(--ac-bg); position: relative; flex: none; }
.lt-sw.is-sel { box-shadow: inset 0 0 0 3px var(--ac-accent); background: var(--ac-accent-soft); }
.lt-sw.is-bad { background: var(--ac-danger-soft); border-color: var(--ac-danger); }
.lt-sw.is-pdup { background-image: repeating-linear-gradient(135deg, color-mix(in srgb, var(--ac-danger) 45%, transparent) 0 2px, transparent 2px 5px); }
.lt-sw.is-edit::after { content: ""; position: absolute; top: 2px; right: 2px; width: 5px; height: 5px; border-radius: 50%; background: var(--ac-warn); }
.lt-sw.is-tr { background: var(--ac-accent); border-color: var(--ac-accent); }

.lt-panel { display: grid; gap: .6rem; padding: .7rem .8rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.lt-info { margin: 0; }
.lt-info strong { font-family: var(--ac-font-mono); }
.lt-info .is-bad { color: var(--ac-danger); font-weight: 700; }
.lt-info .is-ok { color: var(--ac-ok); font-weight: 700; }
.lt-tr-cells { font-family: var(--ac-font-mono); font-size: .88rem; overflow-wrap: anywhere; }
.lt-edit { display: grid; gap: .4rem; }
.lt-edit-head { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem .7rem; }
.lt-edit-head .ac-choice__btn { min-height: 36px; font-family: var(--ac-font-mono); }
.lt-edit-label { font-size: .9rem; }
.lt-digits { display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); gap: .3rem; }
@container (max-width: 420px) { .lt-digits { grid-template-columns: repeat(5, minmax(0, 1fr)); } }
.lt-digit { min-height: 38px; min-width: 0; padding: 0; font: 600 1rem var(--ac-font-mono); }
.lt-digit[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); }

.lt-checks { margin: 0; padding: 0; list-style: none; display: grid; gap: .45rem; }
.lt-check { display: grid; grid-template-columns: 1.9rem minmax(0, 1fr); gap: .5rem; align-items: start; padding: .5rem .6rem;
  border: 1px solid var(--ac-border); border-left-width: 4px; border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.lt-check.is-ok { border-left-color: var(--ac-ok); }
.lt-check.is-bad { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.lt-mark { display: inline-flex; align-items: center; justify-content: center; width: 1.7rem; height: 1.7rem; border-radius: 50%; font-weight: 800; font-size: 1rem; }
.lt-check.is-ok .lt-mark { background: var(--ac-ok-soft); color: var(--ac-ok); border: 1px solid var(--ac-ok); }
.lt-check.is-bad .lt-mark { background: var(--ac-danger); color: var(--ac-bg); }
.lt-check-t { font-weight: 700; }
.lt-check-t small { font-weight: 400; color: var(--ac-fg-muted); }
.lt-why { margin: .25rem 0 0; padding: 0; list-style: none; display: grid; gap: .2rem; }
.lt-why button { -webkit-appearance: none; appearance: none; font: inherit; font-size: .88rem; text-align: left; color: var(--ac-danger);
  background: transparent; border: 0; border-radius: 4px; padding: .3rem .25rem; min-height: 36px; cursor: pointer; text-decoration: underline; text-decoration-style: dotted; text-underline-offset: 3px; }
.lt-why button:hover { background: var(--ac-bg); }
.lt-why button:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.lt-why .lt-more { font-size: .85rem; color: var(--ac-fg-muted); padding-left: .25rem; }
.lt-verdict { margin: 0; font-weight: 700; }
.lt-verdict.is-ok { color: var(--ac-ok); }
.lt-verdict.is-bad { color: var(--ac-danger); }
.lt-lean { margin: 0; font-size: .9rem; color: var(--ac-fg-muted); }
.lt-actions { display: flex; flex-wrap: wrap; gap: .45rem; align-items: center; }
.lt-actions .ac-btn { min-height: 38px; white-space: normal; text-align: left; }
.lt-count { font-size: .85rem; color: var(--ac-fg-muted); }
`;

const clone = (T) => T.map((row) => row.slice());
const isSquare = (T) => Array.isArray(T) && T.length === N
  && T.every((row) => Array.isArray(row) && row.length === N && row.every((v) => Number.isInteger(v) && v >= 0 && v < N));

/** 拉丁方檢查：和 verify.py 一樣先列出所有「列重複」再列出「行重複」 */
function latinCheck(T) {
  const issues = [];
  const bad = new Set();
  for (let r = 0; r < N; r++) {
    for (let v = 0; v < N; v++) {
      const cs = [];
      for (let c = 0; c < N; c++) if (T[r][c] === v) cs.push(c);
      if (cs.length > 1) { issues.push({ kind: 'row', r, v, at: cs }); cs.forEach((c) => bad.add(r * N + c)); }
    }
  }
  for (let c = 0; c < N; c++) {
    for (let v = 0; v < N; v++) {
      const rs = [];
      for (let r = 0; r < N; r++) if (T[r][c] === v) rs.push(r);
      if (rs.length > 1) { issues.push({ kind: 'col', c, v, at: rs }); rs.forEach((r) => bad.add(r * N + c)); }
    }
  }
  return { ok: issues.length === 0, issues, bad };
}

function analyze(L, M) {
  const pairs = new Map();
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const k = L[r][c] * N + M[r][c];
      if (!pairs.has(k)) pairs.set(k, []);
      pairs.get(k).push([r, c]);
    }
  }
  const dups = [...pairs].filter(([, cells]) => cells.length > 1).map(([k, cells]) => ({ a: Math.floor(k / N), b: k % N, cells }));
  const pdup = new Set(dups.flatMap((d) => d.cells.map(([r, c]) => r * N + c)));
  return { L: latinCheck(L), M: latinCheck(M), pairs, distinct: pairs.size, dups, pdup };
}

const pos = (r, c) => `第 ${r} 列第 ${c} 行`;

export function mount(el, ctx) {
  const { h, choiceGroup, note } = ctx.lib;
  ctx.css(CSS);

  const store = ctx.persist('squares', {
    default: { L: L0, M: M0 },
    validate: (v) => isSquare(v?.L) && isSquare(v?.M),
    version: 1,
  });
  const sq = { L: clone(store.get().L), M: clone(store.get().M) };
  const saved = ctx.state.get('view', null);
  let mode = ['side', 'pairs', 'trans'].includes(saved?.mode) ? saved.mode : 'side';
  let k = Number.isInteger(saved?.k) && saved.k >= 0 && saved.k < N ? saved.k : 1;
  let sel = { r: 0, c: 0 };
  let which = 'M';
  let A = analyze(sq.L, sq.M);

  const root = h('div', { class: 'lt' });
  el.append(root);

  // ---- 上方：顯示模式、截線的 k ----
  const modePick = choiceGroup([
    { id: 'side', label: '並排看 L、M' },
    { id: 'pairs', label: '疊起來看' },
    { id: 'trans', label: '截線' },
  ], { label: '顯示方式', value: mode, variant: 'seg', onChange: (id) => { if (id) { mode = id; saveView(); render(); } } });
  const hint = h('span', { class: 'lt-hint' }, '點任一格；鍵盤：方向鍵移動，數字鍵直接改值');
  const kPick = choiceGroup(Array.from({ length: N }, (_, i) => ({ id: String(i), label: `k=${i}` })), {
    label: '截線：選 M 裡的數字 k', value: String(k), onChange: (id) => { if (id != null) { k = Number(id); saveView(); render(); } },
  });
  const kBar = h('div', { class: 'lt-kbar' }, h('span', {}, '選 k：標出 M 裡值為 k 的 10 格'), kPick.el);
  root.append(h('div', { class: 'lt-top' }, modePick.el, hint), kBar);

  // ---- 方陣 ----
  function buildGrid(kind, title, sub) {
    const cells = [];
    const rowAx = [];
    const colAx = [];
    const grid = h('div', { class: `lt-grid${kind === 'N' ? ' lt-cnt' : ''}`, role: kind === 'N' ? 'img' : 'group' });
    grid.append(h('span', { class: 'lt-axis', 'aria-hidden': 'true' }));
    for (let c = 0; c < N; c++) { const a = h('span', { class: 'lt-axis', 'aria-hidden': 'true' }, String(c)); colAx.push(a); grid.append(a); }
    for (let r = 0; r < N; r++) {
      const a = h('span', { class: 'lt-axis', 'aria-hidden': 'true' }, String(r));
      rowAx.push(a);
      grid.append(a);
      cells[r] = [];
      for (let c = 0; c < N; c++) {
        const cls = `${r === 0 ? ' is-r0' : ''}${c === 0 ? ' is-c0' : ''}`;
        const cell = kind === 'N'
          ? h('span', { class: `lt-n${cls}` })
          : h('button', { type: 'button', class: `lt-cell${kind === 'P' ? ' is-pair' : ''}${cls}`, tabindex: '-1', 'data-r': r, 'data-c': c });
        cells[r][c] = cell;
        grid.append(cell);
      }
    }
    const head = h('div', { class: 'lt-sq-title' }, h('span', {}, title), sub ? h('small', {}, sub) : null);
    const wrap = h('div', { class: 'lt-sq' }, head, grid);
    const g = { kind, wrap, grid, cells, rowAx, colAx };
    if (kind !== 'N') {
      grid.addEventListener('click', (e) => {
        const b = e.target.closest('.lt-cell');
        if (!b) return;
        choose(g, Number(b.dataset.r), Number(b.dataset.c), false);
      });
      grid.addEventListener('keydown', (e) => onKey(g, e));
    }
    return g;
  }
  const gL = buildGrid('L', '方陣 L', '左邊數字＝列，上面數字＝行');
  const gM = buildGrid('M', '方陣 M', '列、行從 0 起算');
  const gP = buildGrid('P', '疊起來：每格的 (L, M)', '「5,1」＝L 是 5、M 是 1');
  const gN = buildGrid('N', '每種配對出現幾次', '橫列＝L 的值，直行＝M 的值');
  const cntSum = h('p', { class: 'lt-cnt-sum' });
  gN.wrap.append(cntSum);
  gL.grid.setAttribute('aria-label', '方陣 L（方向鍵移動，數字鍵改值）');
  gM.grid.setAttribute('aria-label', '方陣 M（方向鍵移動，數字鍵改值）');
  gP.grid.setAttribute('aria-label', '疊起來的 (L, M) 配對（方向鍵移動）');
  const views = h('div', { class: 'lt-views' }, gL.wrap, gM.wrap, gP.wrap, gN.wrap);
  root.append(views);

  const legend = h('ul', { class: 'lt-legend', 'aria-label': '圖例' });
  root.append(legend);

  // ---- 選取的格子、改值 ----
  const info = h('div', { class: 'lt-info' });
  const whichPick = choiceGroup([{ id: 'L', label: '改 L' }, { id: 'M', label: '改 M' }], {
    label: '要改哪個方陣', value: which, variant: 'seg', onChange: (id) => { if (id) { which = id; render(); } },
  });
  const editLabel = h('span', { class: 'lt-edit-label' });
  const digits = Array.from({ length: N }, (_, d) => h('button', {
    type: 'button', class: 'ac-btn lt-digit', 'aria-pressed': 'false', 'aria-label': `改成 ${d}`,
    onclick: () => setValue(which, sel.r, sel.c, d),
  }, String(d)));
  const undoCell = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => setValue(which, sel.r, sel.c, ORIG[which][sel.r][sel.c]) }, '還原這一格');
  const edit = h('div', { class: 'lt-edit' },
    h('div', { class: 'lt-edit-head' }, whichPick.el, editLabel, undoCell),
    h('div', { class: 'lt-digits', role: 'group', 'aria-label': '新的值' }, digits));
  root.append(h('div', { class: 'lt-panel' }, info, edit));

  // ---- 三項檢查 ----
  const checks = h('ul', { class: 'lt-checks', 'aria-label': '三項檢查' });
  const verdict = h('p', { class: 'lt-verdict' });
  const lean = h('p', { class: 'lt-lean' }, 'Lean 檢查器做的就是這三項，只是它逐格證明，而不是算一算。');
  const live = h('div', { class: 'ac-sr-only', 'aria-live': 'polite' });
  root.append(checks, verdict, lean, live);

  // ---- 重設、故意改壞 ----
  const count = h('span', { class: 'lt-count' });
  const msg = note({ tone: 'info' });
  root.append(h('div', { class: 'lt-actions' },
    h('button', { type: 'button', class: 'ac-btn', onclick: () => preset('reset') }, '重設'),
    h('button', { type: 'button', class: 'ac-btn', onclick: () => preset('set') }, '故意改壞：M[0][0] 改成 6'),
    h('button', { type: 'button', class: 'ac-btn', onclick: () => preset('swap') }, '故意改壞：對調 M 的第 0、1 列'),
    count), msg);

  function saveView() { ctx.state.set('view', { mode, k }); }
  function persist() { store.set({ L: clone(sq.L), M: clone(sq.M) }); }
  function edited() {
    let n = 0;
    for (const t of ['L', 'M']) for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (sq[t][r][c] !== ORIG[t][r][c]) n++;
    return n;
  }

  function choose(g, r, c, focus) {
    sel = { r, c };
    if (g.kind === 'L' || g.kind === 'M') { which = g.kind; whichPick.set(which); }
    render();
    if (focus) g.cells[r][c].focus();
  }

  function onKey(g, e) {
    const b = e.target.closest?.('.lt-cell');
    if (!b || e.altKey || e.ctrlKey || e.metaKey) return;
    let r = Number(b.dataset.r);
    let c = Number(b.dataset.c);
    const key = e.key;
    if (/^[0-9]$/.test(key)) {
      e.preventDefault();
      if (g.kind === 'L' || g.kind === 'M') which = g.kind;
      sel = { r, c };
      whichPick.set(which);
      setValue(which, r, c, Number(key));
      return;
    }
    if (key === 'ArrowRight') c = Math.min(N - 1, c + 1);
    else if (key === 'ArrowLeft') c = Math.max(0, c - 1);
    else if (key === 'ArrowDown') r = Math.min(N - 1, r + 1);
    else if (key === 'ArrowUp') r = Math.max(0, r - 1);
    else if (key === 'Home') c = 0;
    else if (key === 'End') c = N - 1;
    else if (key === 'PageUp') r = 0;
    else if (key === 'PageDown') r = N - 1;
    else return;
    e.preventDefault();
    choose(g, r, c, true);
  }

  function setValue(t, r, c, v) {
    const before = sq[t][r][c];
    if (before === v) { live.textContent = `${t} ${pos(r, c)}本來就是 ${v}。`; return; }
    sq[t][r][c] = v;
    persist();
    msg.say(null);
    render();
    live.textContent = `${t} ${pos(r, c)}從 ${before} 改成 ${v}。${summary()}`;
  }

  function preset(kind) {
    sq.L = clone(L0);
    sq.M = clone(M0);
    if (kind === 'reset') {
      store.reset();
      sel = { r: 0, c: 0 };
      msg.say('已回到附錄 A 的 L、M：三項檢查都會通過。', 'info');
    } else if (kind === 'set') {
      sq.M[0][0] = 6;
      persist();
      sel = { r: 0, c: 0 };
      which = 'M';
      msg.say('從附錄的 L、M 出發，把 M[0][0] 從 1 改成 6。對照下面沙盒實跑的 <code>verify.py --set M 0 0 6</code>：Python 也指出 M 第 0 列的 6 在第 0、1 行、第 0 行的 6 在第 0、8 列，配對 (5, 6) 在 (0, 0) 與 (2, 8) 重複——就是這裡標紅的格子。', 'warn');
    } else {
      [sq.M[0], sq.M[1]] = [sq.M[1], sq.M[0]];
      persist();
      sel = { r: 0, c: 0 };
      which = 'M';
      msg.say('從附錄的 L、M 出發，對調 M 的第 0、1 列。L、M 都還是拉丁方（整列搬動不會讓列或行出現重複），但疊起來只剩 80 種配對——和沙盒實跑的 <code>verify.py --swap-rows 0 1</code> 一樣。', 'warn');
    }
    whichPick.set(which);
    render();
    live.textContent = summary();
  }

  function summary() {
    const s = [];
    s.push(A.L.ok ? 'L 是拉丁方' : `L 不是拉丁方，${A.L.issues.length} 處重複`);
    s.push(A.M.ok ? 'M 是拉丁方' : `M 不是拉丁方，${A.M.issues.length} 處重複`);
    s.push(A.distinct === N * N ? '100 種配對全不同' : `配對只有 ${A.distinct} 種`);
    const ok = A.L.ok && A.M.ok && A.distinct === N * N;
    return `${s.join('；')}。${ok ? '是一對正交拉丁方。' : '不是一對正交拉丁方。'}`;
  }

  // ---- 畫面 ----
  function paintGrid(g) {
    const T = g.kind === 'P' ? null : sq[g.kind];
    const chk = g.kind === 'L' ? A.L : g.kind === 'M' ? A.M : null;
    const selPair = sq.L[sel.r][sel.c] * N + sq.M[sel.r][sel.c];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const cell = g.cells[r][c];
        const i = r * N + c;
        const a = sq.L[r][c];
        const b = sq.M[r][c];
        const isSel = r === sel.r && c === sel.c;
        const tr = mode === 'trans' && b === k;
        const bad = chk ? chk.bad.has(i) : (A.L.bad.has(i) || A.M.bad.has(i));
        const pd = A.pdup.has(i);
        const same = !isSel && mode !== 'trans' && a * N + b === selPair;
        const ed = g.kind === 'P' ? (a !== L0[r][c] || b !== M0[r][c]) : T[r][c] !== ORIG[g.kind][r][c];
        cell.textContent = g.kind === 'P' ? `${a},${b}` : String(T[r][c]);
        cell.className = `lt-cell${g.kind === 'P' ? ' is-pair' : ''}${r === 0 ? ' is-r0' : ''}${c === 0 ? ' is-c0' : ''}`
          + `${isSel ? ' is-sel' : ''}${!isSel && mode !== 'trans' && (r === sel.r || c === sel.c) ? ' is-cross' : ''}`
          + `${bad ? ' is-bad' : ''}${pd && mode !== 'trans' ? ' is-pdup' : ''}${same ? ' is-same' : ''}${ed ? ' is-edit' : ''}`
          + `${tr ? ' is-tr' : ''}${mode === 'trans' && !tr ? ' is-dim' : ''}`;
        cell.tabIndex = isSel ? 0 : -1;
        const notes = [];
        if (bad) notes.push(chk ? '這一列或這一行有重複的數字' : '列或行有重複的數字');
        if (pd) notes.push(`配對 (${a}, ${b}) 重複`);
        if (ed) notes.push('你改過');
        const name = g.kind === 'P' ? `${pos(r, c)}：L ${a}、M ${b}` : `${g.kind} ${pos(r, c)}：${T[r][c]}`;
        cell.setAttribute('aria-label', `${name}${notes.length ? `，${notes.join('，')}` : ''}`);
      }
    }
    g.rowAx.forEach((ax, r) => ax.classList.toggle('is-on', mode !== 'trans' && r === sel.r));
    g.colAx.forEach((ax, c) => ax.classList.toggle('is-on', mode !== 'trans' && c === sel.c));
  }

  function paintCounts() {
    const selA = sq.L[sel.r][sel.c];
    const selB = sq.M[sel.r][sel.c];
    let zero = 0;
    for (let a = 0; a < N; a++) {
      for (let b = 0; b < N; b++) {
        const n = A.pairs.get(a * N + b)?.length || 0;
        if (!n) zero++;
        const cell = gN.cells[a][b];
        cell.textContent = String(n);
        cell.className = `lt-n${a === 0 ? ' is-r0' : ''}${b === 0 ? ' is-c0' : ''}${n === 0 ? ' is-zero' : ''}${n > 1 ? ' is-many' : ''}${a === selA && b === selB ? ' is-sel' : ''}`;
      }
    }
    gN.rowAx.forEach((ax, a) => ax.classList.toggle('is-on', a === selA));
    gN.colAx.forEach((ax, b) => ax.classList.toggle('is-on', b === selB));
    const text = A.distinct === N * N
      ? '100 種可能的配對，每種剛好出現 1 次：沒有重複，也沒有缺。'
      : `只有 ${A.distinct} 種配對出現；${zero} 種沒出現（0），${A.dups.length} 種重複（2 以上）。`;
    cntSum.textContent = text;
    gN.grid.setAttribute('aria-label', `配對出現次數表：${text}`);
  }

  function paintLegend() {
    const items = [['is-sel', '選取的格子（兩邊同一格）']];
    if (mode === 'trans') items.push(['is-tr', `M 裡值為 ${k} 的格子`]);
    items.push(['is-bad', '列或行有重複'], ['is-pdup', '配對重複'], ['is-edit', '你改過的格子']);
    legend.replaceChildren(...items.map(([cls, t]) => h('li', {}, h('span', { class: `lt-sw ${cls}`, 'aria-hidden': 'true' }), t)));
  }

  function paintInfo() {
    if (mode === 'trans') {
      const cells = [];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (sq.M[r][c] === k) cells.push([r, c]);
      const rows = new Set(cells.map(([r]) => r)).size;
      const cols = new Set(cells.map(([, c]) => c)).size;
      const vals = cells.map(([r, c]) => sq.L[r][c]);
      const distinctVals = new Set(vals).size;
      const ok = cells.length === N && rows === N && cols === N && distinctVals === N;
      const mark = (good) => h('span', { class: good ? 'is-ok' : 'is-bad' }, good ? '✓' : '✗');
      info.replaceChildren(
        h('p', { class: 'lt-info' }, `M 裡的 ${k} 有 ${cells.length} 格：`,
          h('span', { class: 'lt-tr-cells' }, cells.map(([r, c]) => `(${r},${c})`).join(' '))),
        h('p', { class: 'lt-info' }, '這幾格在 L 裡的值：', h('strong', {}, vals.join(' ')), '。'),
        h('p', { class: 'lt-info' },
          mark(rows === N && cells.length === N), ` 每列一格　`, mark(cols === N && cells.length === N), ` 每行一格　`,
          mark(distinctVals === N && cells.length === N), ` L 的值 0–9 各一次`),
        h('p', { class: 'lt-info' }, ok
          ? `所以這 10 格是 L 的一條截線。搜尋程式反過來做：先在 L 裡挑出 10 條互不相交的截線，第 k 條的格子填 k，就得到 M。`
          : `這 ${cells.length} 格不是 L 的一條截線：M 被改過之後，值為 ${k} 的格子不再是每列、每行各一格，或在 L 裡的值有重複。`),
      );
    } else {
      const a = sq.L[sel.r][sel.c];
      const b = sq.M[sel.r][sel.c];
      const where = A.pairs.get(a * N + b) || [];
      const others = where.filter(([r, c]) => r !== sel.r || c !== sel.c);
      info.replaceChildren(
        h('p', { class: 'lt-info' }, `${pos(sel.r, sel.c)}：L = ${a}、M = ${b}　→　`, h('strong', {}, `(L, M) = (${a}, ${b})`)),
        h('p', { class: 'lt-info' }, others.length
          ? h('span', { class: 'is-bad' }, `✗ 這個配對在 100 格裡出現 ${where.length} 次：${where.map(([r, c]) => pos(r, c)).join('、')}（虛線框）`)
          : h('span', { class: 'is-ok' }, '✓ 這個配對在 100 格裡只出現 1 次')),
      );
    }
    const cur = sq[which][sel.r][sel.c];
    const orig = ORIG[which][sel.r][sel.c];
    editLabel.textContent = `把 ${which}[${sel.r}][${sel.c}]（${cur === orig ? `目前 ${cur}` : `原本 ${orig}，現在 ${cur}`}）改成：`;
    digits.forEach((d, i) => d.setAttribute('aria-pressed', String(i === cur)));
    undoCell.hidden = cur === orig;
  }

  function issueLines(t, chk) {
    return chk.issues.map((it) => (it.kind === 'row'
      ? { text: `${t} 第 ${it.r} 列重複：${it.v} 出現在第 ${it.at.join('、')} 行`, t, r: it.r, c: it.at[0] }
      : { text: `${t} 第 ${it.c} 行重複：${it.v} 出現在第 ${it.at.join('、')} 列`, t, r: it.at[0], c: it.c }));
  }

  function whyList(lines, more) {
    if (!lines.length) return null;
    const shown = lines.slice(0, MAX_LINES);
    return h('ul', { class: 'lt-why' },
      shown.map((ln) => h('li', {}, h('button', {
        type: 'button', title: '選取這一格',
        onclick: () => {
          const g = ln.t === 'L' ? gL : ln.t === 'M' ? gM : (mode === 'pairs' ? gP : gM);
          if (mode === 'trans') { mode = 'side'; modePick.set('side'); saveView(); }
          choose(g, ln.r, ln.c, true);
        },
      }, ln.text))),
      lines.length > MAX_LINES ? h('li', { class: 'lt-more' }, `…另外還有 ${lines.length - MAX_LINES} ${more}`) : null);
  }

  function paintChecks() {
    const row = (ok, title, sub, why) => h('li', { class: `lt-check ${ok ? 'is-ok' : 'is-bad'}` },
      h('span', { class: 'lt-mark', 'aria-hidden': 'true' }, ok ? '✓' : '✗'),
      h('div', {},
        h('div', { class: 'lt-check-t' }, h('span', { class: 'ac-sr-only' }, ok ? '通過：' : '沒通過：'), title, ' ', h('small', {}, sub)),
        why));
    const pairLines = A.dups.map((d) => ({
      text: `配對 (${d.a}, ${d.b}) 重複：出現在${d.cells.map(([r, c]) => pos(r, c)).join('、')}`, t: 'P', r: d.cells[0][0], c: d.cells[0][1],
    }));
    checks.replaceChildren(
      row(A.L.ok, A.L.ok ? 'L 是拉丁方' : 'L 不是拉丁方', '每列、每行 0–9 各一次', whyList(issueLines('L', A.L), '處重複')),
      row(A.M.ok, A.M.ok ? 'M 是拉丁方' : 'M 不是拉丁方', '每列、每行 0–9 各一次', whyList(issueLines('M', A.M), '處重複')),
      row(A.distinct === N * N, `(L, M) 配對：100 格裡有 ${A.distinct} 種不同的配對`, '要 100 種才算正交', whyList(pairLines, '種配對重複')),
    );
    const ok = A.L.ok && A.M.ok && A.distinct === N * N;
    verdict.className = `lt-verdict ${ok ? 'is-ok' : 'is-bad'}`;
    verdict.textContent = ok ? '結論：L、M 是一對正交拉丁方 ✓' : '結論：不是一對正交拉丁方 ✗';
    const n = edited();
    count.textContent = n ? `你改了 ${n} 格` : '和附錄 A 的版本相同';
  }

  function render() {
    A = analyze(sq.L, sq.M);
    gL.wrap.hidden = mode === 'pairs';
    gM.wrap.hidden = mode === 'pairs';
    gP.wrap.hidden = mode !== 'pairs';
    gN.wrap.hidden = mode !== 'pairs';
    kBar.hidden = mode !== 'trans';
    hint.textContent = mode === 'trans' ? '亮起來的 10 格：每列一格、每行一格' : '點任一格；鍵盤：方向鍵移動，數字鍵直接改值';
    if (mode === 'pairs') { paintGrid(gP); paintCounts(); } else { paintGrid(gL); paintGrid(gM); }
    paintLegend();
    paintInfo();
    paintChecks();
  }

  render();
  const n = edited();
  if (store.restored && n) msg.say(`接續你上次改過的方陣（改了 ${n} 格）。按「重設」回到附錄 A 的版本。`, 'info');
  else msg.say(null);
}
