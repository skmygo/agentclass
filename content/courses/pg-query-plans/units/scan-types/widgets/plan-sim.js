// 查詢計畫模擬器：勾選 orders 上有哪些索引、選一個查詢，先猜規劃器會用哪種掃描，再看真機實跑的計畫。
// 計畫、列數、Buffers、執行時間全部從 runs/plansim.json 的 EXPLAIN ANALYZE 輸出解析；
// 內嵌 JSON（ctx.data）只放「查詢 × 相關索引組合 → 紀錄第幾步」的對照表與每個組合的白話解說。
const CSS = `
.ps { display: grid; grid-template-columns: minmax(0, 1fr); gap: .85rem; padding: .9rem 1rem 1rem; font-size: .9rem; line-height: 1.6; }
.ps p, .ps ul, .ps ol, .ps fieldset, .ps pre, .ps dl, .ps dd { margin: 0; }
.ps code, .ps pre { font-family: var(--ac-font-mono); }
.ps :focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.ps-h { font-size: .78rem; font-weight: 600; color: var(--ac-fg-muted); letter-spacing: .02em; }
.ps-ctrl { display: grid; grid-template-columns: minmax(0, 1fr); gap: .75rem; align-items: start; }
.ps-idx { border: 0; padding: 0; min-width: 0; display: grid; gap: .35rem; }
.ps-idx legend { padding: 0; margin-bottom: .55rem; }
.ps-chks { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .4rem; }
.ps-chk { position: relative; display: flex; align-items: center; gap: .45rem; min-height: 40px; padding: .3rem .55rem;
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm, 6px); background: var(--ac-bg); cursor: pointer; min-width: 0; }
.ps-chk:hover { border-color: var(--ac-accent); }
.ps-chk input { width: 1.05rem; height: 1.05rem; margin: 0; flex: none; accent-color: var(--ac-accent); cursor: pointer; }
.ps-chk span { font-family: var(--ac-font-mono); font-size: .8rem; overflow-wrap: anywhere; line-height: 1.35; }
.ps-chk.is-on { background: var(--ac-accent-soft); border-color: var(--ac-accent); }
.ps-chk.is-rel { box-shadow: inset 0 0 0 1px var(--ac-accent); }
.ps-chk.is-rel::after { content: "相關"; position: absolute; top: -.6rem; right: .45rem; padding: 0 .35rem; border-radius: 999px;
  font-size: .68rem; line-height: 1.45; color: var(--ac-accent); border: 1px solid var(--ac-accent); background: var(--ac-bg); }
.ps-q { display: grid; gap: .4rem; min-width: 0; }
.ps-sel { width: 100%; min-height: 40px; padding: .3rem .5rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm, 6px);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .88rem; }
.ps-sql { padding: .45rem .6rem; border-radius: var(--ac-radius-sm, 6px); background: var(--ac-surface); border: 1px solid var(--ac-border);
  font-size: .8rem; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; color: var(--ac-fg); }
.ps-rel { font-size: .82rem; color: var(--ac-fg-muted); }
.ps-rel code { font-size: .92em; }
.ps-stage { display: grid; grid-template-columns: minmax(0, 1fr); gap: .75rem; min-width: 0; padding-top: .75rem; border-top: 1px solid var(--ac-border); }
.ps-guess { display: grid; gap: .6rem; }
.ps-guess__q { font-weight: 600; }
.ps-opts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .45rem; }
.ps-opt { display: grid; gap: .1rem; justify-items: start; text-align: left; min-height: 44px; padding: .45rem .6rem;
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm, 6px); background: var(--ac-bg); color: var(--ac-fg);
  font: inherit; cursor: pointer; }
.ps-opt:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.ps-opt b { font-size: .88rem; }
.ps-opt small { font-size: .75rem; color: var(--ac-fg-muted); line-height: 1.4; }
.ps-skip { justify-self: start; }
.ps-verdict:focus { outline: none; }
.ps-verdict:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.ps-verdict { display: flex; flex-wrap: wrap; align-items: baseline; gap: .3rem .6rem; }
.ps-verdict__plan { font-size: 1.02rem; font-weight: 700; }
.ps-fb { padding: .05rem .5rem; border-radius: 999px; font-size: .8rem; font-weight: 600; }
.ps-fb.is-ok { color: var(--ac-ok); background: var(--ac-ok-soft); }
.ps-fb.is-bad { color: var(--ac-danger); background: var(--ac-danger-soft); }
.ps-fb.is-skip { color: var(--ac-fg-muted); background: var(--ac-surface-2); }
.ps-same { font-size: .82rem; color: var(--ac-fg-muted); }
.ps-body { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: .85rem; align-items: start; }
.ps-treewrap { display: grid; gap: .35rem; min-width: 0; }
.ps-hint { font-size: .75rem; color: var(--ac-fg-muted); }
.ps-t { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: .5rem; min-width: 0; }
.ps-n { display: flex; flex-direction: row-reverse; align-items: center; gap: .3rem; min-width: 0; }
.ps-n > .ps-t { flex: 1 1 0; }
.ps-arrow { flex: none; color: var(--ac-fg-muted); font-size: .95rem; line-height: 1; }
.ps-arrow::before { content: "→"; }
.ps-box { flex: 1 1 0; min-width: 0; max-width: 20rem; display: grid; gap: .15rem; padding: .45rem .6rem;
  border: 1px solid var(--ac-border-strong); border-left: 4px solid var(--c, var(--ac-border-strong)); border-radius: var(--ac-radius-sm, 6px);
  background: var(--ac-bg); }
.is-vert .ps-n { flex-direction: column; align-items: stretch; gap: .25rem; }
.is-vert .ps-n > .ps-t { padding-left: .9rem; border-left: 2px solid var(--ac-border); margin-left: .5rem; }
.is-vert .ps-arrow { padding-left: .9rem; }
.is-vert .ps-arrow::before { content: "↑ 結果交給上一層"; font-size: .72rem; }
.is-vert .ps-box { max-width: none; }
.ps-box.k-seq { --c: var(--ac-cat-4); }
.ps-box.k-index { --c: var(--ac-cat-1); }
.ps-box.k-bitmap { --c: var(--ac-cat-2); }
.ps-box.k-ios { --c: var(--ac-cat-3); }
.ps-box.k-other { --c: var(--ac-fg-muted); }
.ps-box__name { font-weight: 700; font-size: .86rem; line-height: 1.35; overflow-wrap: anywhere; }
.ps-box__sub { font-size: .75rem; color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.ps-box__sub code { color: var(--ac-fg); }
.ps-box__rows { font-size: .78rem; }
.ps-box__rows b { font-variant-numeric: tabular-nums; }
.ps-box__meta { font-size: .75rem; color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.ps-box__cond { font-family: var(--ac-font-mono); font-size: .72rem; color: var(--ac-fg-muted); overflow-wrap: anywhere; line-height: 1.45; }
.ps-box__cond b { color: var(--ac-fg); font-weight: 600; }
.ps-side { display: grid; gap: .6rem; min-width: 0; }
.ps-bars { display: grid; gap: .35rem; }
.ps-bar { display: grid; grid-template-columns: 6.2rem minmax(0, 1fr) 5.6rem; gap: .5rem; align-items: center; font-size: .8rem; }
.ps-bar__track { height: 14px; border-radius: 4px; background: var(--ac-surface-2); overflow: hidden; }
.ps-bar__fill { height: 100%; min-width: 3px; border-radius: 4px; background: var(--ac-accent); }
.ps-bar.is-base .ps-bar__fill { background: var(--ac-fg-muted); }
.ps-bar__val { text-align: right; font-variant-numeric: tabular-nums; font-family: var(--ac-font-mono); font-size: .78rem; }
.ps-ratio { font-size: .86rem; font-weight: 600; }
.ps-ratio.is-fast { color: var(--ac-ok); }
.ps-ratio.is-slow { color: var(--ac-danger); }
.ps-why { padding: .55rem .7rem; border-radius: var(--ac-radius-sm, 6px); background: var(--ac-surface); border: 1px solid var(--ac-border); font-size: .86rem; }
.ps-why code, .ps-rel code, .ps-try code { font-size: .9em; overflow-wrap: anywhere; }
.ps-try { font-size: .82rem; color: var(--ac-fg-muted); }
.ps-raw summary { cursor: pointer; font-size: .82rem; color: var(--ac-fg-muted); min-height: 36px; display: flex; align-items: center; gap: .35rem; list-style: none; }
.ps-raw summary::-webkit-details-marker { display: none; }
.ps-raw summary::before { content: "▸"; display: inline-block; transition: transform .15s; }
.ps-raw[open] summary::before { transform: rotate(90deg); }
.ps.is-rm .ps-raw summary::before { transition: none; }
@media (prefers-reduced-motion: reduce) { .ps-raw summary::before { transition: none; } }
.ps-raw summary:hover { color: var(--ac-fg); }
.ps-raw { min-width: 0; }
.ps-raw pre { max-width: 100%; margin-top: .35rem; padding: .6rem .7rem; max-height: 22rem; overflow: auto; border-radius: var(--ac-radius-sm, 6px);
  background: var(--ac-surface); border: 1px solid var(--ac-border); font-size: .74rem; line-height: 1.45; white-space: pre; color: var(--ac-fg); }
.ps-raw .ps-cmd { color: var(--ac-fg-muted); }
.ps-foot { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem 1rem; padding-top: .6rem; border-top: 1px solid var(--ac-border); font-size: .82rem; }
.ps-score { font-weight: 600; font-variant-numeric: tabular-nums; }
.ps-mode { display: inline-flex; align-items: center; gap: .4rem; min-height: 36px; cursor: pointer; color: var(--ac-fg-muted); }
.ps-mode input { width: 1rem; height: 1rem; margin: 0; accent-color: var(--ac-accent); }
.ps-foot .ac-btn { margin-left: auto; }
.ps-err { color: var(--ac-danger); }
@container (max-width: 760px) {
  .ps-body { grid-template-columns: minmax(0, 1fr); }
}
@container (max-width: 620px) {
  .ps { padding: .75rem .7rem .85rem; }
  .ps-chks { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .ps-opts { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
  .ps-bar { grid-template-columns: minmax(0, 1fr) 5.4rem; }
  .ps-bar__label { grid-column: 1 / -1; }
}
@container (max-width: 300px) {
  .ps-chks { grid-template-columns: minmax(0, 1fr); }
}
`;

// 四種掃描（讀者猜的選項）
export const KINDS = {
  seq: { name: 'Seq Scan', desc: '從頭到尾讀整張表' },
  index: { name: 'Index Scan', desc: '照索引順序逐筆回表' },
  bitmap: { name: 'Bitmap Scan', desc: '先收集位置、依頁面順序讀' },
  ios: { name: 'Index Only Scan', desc: '只讀索引，不回表' },
};
const KIND_ORDER = ['seq', 'index', 'bitmap', 'ios'];

const fmtNum = (n, d = 0) => (Number.isFinite(n) ? n.toLocaleString('zh-TW', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—');
const fmtMs = (n) => `${n.toFixed(3)} ms`;

/** 節點名稱屬於哪一種掃描（不是掃描的節點回傳 other） */
export function nodeKind(name) {
  if (/Index Only Scan/.test(name)) return 'ios';
  if (/Bitmap (Heap|Index) Scan|BitmapAnd|BitmapOr/.test(name)) return 'bitmap';
  if (/Index Scan/.test(name)) return 'index';
  if (/Seq Scan/.test(name)) return 'seq';
  return 'other';
}

const NODE_RE = /^(.*?)\s+\(cost=([\d.]+)\.\.([\d.]+) rows=(\d+) width=(\d+)\)(?: \(actual time=([\d.]+)\.\.([\d.]+) rows=([\d.]+) loops=(\d+)\))?\s*$/;

/** 解析一份 EXPLAIN ANALYZE 的 psql 輸出：{ root, nodes, kind, execMs, planMs, rows } */
export function parsePlan(output) {
  // eslint-disable-next-line no-control-regex
  const lines = String(output ?? '').replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/\r/g, '').split('\n');
  const head = lines.findIndex((l) => /^\s*QUERY PLAN\s*$/.test(l));
  if (head < 0) return null;
  const body = [];
  for (let i = head + 2; i < lines.length; i++) {
    if (/^\(\d+ rows?\)$/.test(lines[i].trim())) break;
    body.push(lines[i].replace(/\s+$/, ''));
  }
  const nodes = [];
  const stack = [];
  let root = null;
  let summary = false;
  let execMs = NaN;
  let planMs = NaN;
  for (const raw of body) {
    if (!raw.trim()) continue;
    const indent = raw.search(/\S/);
    const arrow = raw.indexOf('->  ');
    const isChild = arrow >= 0 && raw.slice(0, arrow).trim() === '';
    const text = isChild ? raw.slice(arrow + 4) : raw.trim();
    const m = NODE_RE.exec(text);
    if (!summary && m && (isChild || !root)) {
      const label = m[1];
      const nm = /^(.*?)(?: using (\S+))?(?: on (\S+)(?: (\S+))?)?$/.exec(label);
      const name = nm[1];
      let index = nm[2] || '';
      let rel = nm[3] || '';
      if (/^Bitmap Index Scan$/.test(name)) { index = rel; rel = ''; }
      const node = {
        name, index, rel, label, depth: isChild ? arrow : indent,
        cost: [Number(m[2]), Number(m[3])], estRows: Number(m[4]),
        actRows: m[8] != null ? Number(m[8]) : NaN, loops: m[9] != null ? Number(m[9]) : 1,
        time: m[7] != null ? Number(m[7]) : NaN, props: [], children: [],
      };
      while (stack.length && stack[stack.length - 1].depth >= node.depth) stack.pop();
      if (stack.length) stack[stack.length - 1].children.push(node);
      else root = node;
      stack.push(node);
      nodes.push(node);
      continue;
    }
    if (root && indent <= root.depth) summary = true;
    const kv = /^\s*([A-Za-z][A-Za-z ]*?):\s*(.*)$/.exec(raw);
    if (summary) {
      if (kv && kv[1] === 'Execution Time') execMs = parseFloat(kv[2]);
      if (kv && kv[1] === 'Planning Time') planMs = parseFloat(kv[2]);
      continue;
    }
    // 細節行：掛到縮排比它小的最深節點
    let owner = null;
    for (let k = stack.length - 1; k >= 0; k--) if (stack[k].depth < indent) { owner = stack[k]; break; }
    if (owner && kv) owner.props.push([kv[1], kv[2]]);
  }
  if (!root) return null;
  const kinds = nodes.map((n) => nodeKind(n.name));
  const kind = ['ios', 'bitmap', 'index', 'seq'].find((k) => kinds.includes(k)) || 'other';
  return { root, nodes, kind, execMs, planMs, rows: root.actRows };
}

/** 計畫形狀（比較兩份計畫是否相同用）：節點名稱＋索引，依樹狀順序 */
export function planShape(p) {
  const walk = (n) => `${n.name}${n.index ? `[${n.index}]` : ''}${n.children.length ? `(${n.children.map(walk).join(',')})` : ''}`;
  return p ? walk(p.root) : '';
}

/** 條件式顯示用：拿掉型別轉換與零時分秒，原文在「原始輸出」裡 */
export function tidyCond(s) {
  return String(s)
    .replace(/ 00:00:00\+00'::timestamp with time zone/g, "'")
    .replace(/::timestamp with time zone/g, '')
    .replace(/::text/g, '');
}

const prop = (n, key) => (n.props.find(([k]) => k === key) || [])[1];

/** 實際列數的白話 */
function rowsText(n) {
  if (!Number.isFinite(n.actRows)) return `估計 ${fmtNum(n.estRows)} 筆`;
  if (/^Bitmap(And|Or)$/.test(n.name)) return '點陣圖合併節點不回報列數';
  const act = n.actRows % 1 === 0 ? fmtNum(n.actRows) : fmtNum(n.actRows, 2);
  const what = /Bitmap Index Scan/.test(n.name) ? '個位置' : '筆';
  if (n.loops > 1) return `估計每個程序 ${fmtNum(n.estRows)} 筆／實際 ${act} 筆 × ${n.loops} 個程序`;
  return `估計 ${fmtNum(n.estRows)} ${what}／實際 ${act} ${what}`;
}

export function mount(el, ctx) {
  const { h, inlineMd } = ctx.lib;
  const data = ctx.data || {};
  const conds = Array.isArray(data.conds) ? data.conds : [];
  const indexes = Array.isArray(data.indexes) ? data.indexes : [];
  const style = h('style', {}, CSS);
  const wrap = h('div', { class: ctx.reducedMotion ? 'ps is-rm' : 'ps' });
  el.append(style, wrap);
  let width = 0;
  let treeWrap = null;
  let treeDepth = 1;
  // 計畫樹：寬度夠時橫向（資料由左往右交），窄或層數多時改成縱向
  const layoutTree = () => { if (treeWrap) treeWrap.classList.toggle('is-vert', width < 620 || (treeDepth >= 3 && width < 1100)); };
  const stopResize = ctx.onResize((r) => { width = r.width; layoutTree(); });
  const cleanup = () => { stopResize(); wrap.remove(); style.remove(); };
  if (!conds.length || !indexes.length) {
    wrap.append(h('p', { class: 'ps-err' }, '模擬器缺少資料（內嵌 JSON 的 conds／indexes）。'));
    return cleanup;
  }

  // ---- 狀態 ----
  const st = {
    cond: ctx.state.get('cond', data.start?.cond || conds[0].id),
    on: new Set(ctx.state.get('idx', data.start?.idx || indexes.map((x) => x.col))),
    guessMode: ctx.state.get('guessMode', true) !== false,
    seen: new Set(ctx.state.get('seen', [])),
    score: ctx.state.get('score', { ok: 0, n: 0 }),
    lastGuess: null, // { caseId, kind }
  };
  if (!conds.some((c) => c.id === st.cond)) st.cond = conds[0].id;
  if (!st.score || typeof st.score.ok !== 'number') st.score = { ok: 0, n: 0 };
  const save = () => {
    ctx.state.set('cond', st.cond);
    ctx.state.set('idx', [...st.on]);
    ctx.state.set('guessMode', st.guessMode);
    ctx.state.set('seen', [...st.seen]);
    ctx.state.set('score', st.score);
  };

  // ---- 控制項 ----
  const chkLabels = new Map();
  const chks = indexes.map((ix) => {
    const input = h('input', { type: 'checkbox', value: ix.col, 'aria-describedby': null });
    input.checked = st.on.has(ix.col);
    input.addEventListener('change', () => {
      if (input.checked) st.on.add(ix.col); else st.on.delete(ix.col);
      st.lastGuess = null;
      update();
    }, { signal: ctx.signal });
    const lab = h('label', { class: 'ps-chk', title: ix.name }, input, h('span', {}, `(${ix.col})`));
    chkLabels.set(ix.col, lab);
    return lab;
  });
  const idxBox = h('fieldset', { class: 'ps-idx' },
    h('legend', { class: 'ps-h' }, '① orders 上有哪些索引（主鍵 id 的索引一直都在）'),
    h('div', { class: 'ps-chks' }, chks));

  const sel = h('select', { class: 'ps-sel', 'aria-label': '選擇查詢' });
  const groups = new Map();
  for (const c of conds) {
    const g = c.group || '查詢';
    if (!groups.has(g)) { groups.set(g, h('optgroup', { label: g })); sel.append(groups.get(g)); }
    groups.get(g).append(h('option', { value: c.id }, c.label));
  }
  sel.value = st.cond;
  sel.addEventListener('change', () => { st.cond = sel.value; st.lastGuess = null; update(); }, { signal: ctx.signal });
  const sqlBox = h('pre', { class: 'ps-sql', 'aria-label': '查詢的 SQL' });
  const relNote = h('p', { class: 'ps-rel' });
  const qBox = h('div', { class: 'ps-q' }, h('label', { class: 'ps-h' }, '② 查詢'), sel, sqlBox, relNote);
  sel.id = `ps-sel-${Math.random().toString(36).slice(2, 8)}`;
  qBox.firstChild.setAttribute('for', sel.id);

  const stage = h('div', { class: 'ps-stage' });
  const live = h('p', { class: 'ps-hint', 'aria-live': 'polite', style: { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' } });
  const scoreEl = h('span', { class: 'ps-score' });
  const modeInput = h('input', { type: 'checkbox' });
  modeInput.checked = st.guessMode;
  modeInput.addEventListener('change', () => { st.guessMode = modeInput.checked; update(); }, { signal: ctx.signal });
  const resetBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '重新計分');
  resetBtn.addEventListener('click', () => {
    st.seen.clear(); st.score = { ok: 0, n: 0 }; st.lastGuess = null; update();
    live.textContent = '已重新計分，所有組合都要重新猜。';
  }, { signal: ctx.signal });
  const foot = h('div', { class: 'ps-foot' }, scoreEl, h('label', { class: 'ps-mode' }, modeInput, '先猜再看'), resetBtn);

  wrap.append(h('div', { class: 'ps-ctrl' }, idxBox, qBox), stage, foot, live);

  // ---- 紀錄 ----
  let steps = [];
  const parsed = new Map();
  const getPlan = (step) => {
    if (!parsed.has(step)) parsed.set(step, parsePlan(steps[step - 1]?.output));
    return parsed.get(step);
  };

  const condOf = (id) => conds.find((c) => c.id === id) || conds[0];
  const caseKey = (c) => (c.uses || []).filter((col) => st.on.has(col)).join('+');

  function renderTree(node) {
    const kind = nodeKind(node.name);
    const subs = [];
    if (node.index) subs.push(h('span', { html: `索引 <code>${node.index}</code>` }));
    if (node.rel) subs.push(h('span', { html: `資料表 <code>${node.rel}</code>` }));
    const meta = [];
    const buf = prop(node, 'Buffers');
    if (buf) {
      const hit = /hit=(\d+)/.exec(buf);
      const read = /read=(\d+)/.exec(buf);
      const total = (hit ? Number(hit[1]) : 0) + (read ? Number(read[1]) : 0);
      meta.push(`Buffers ${fmtNum(total)} 頁${read ? `（hit ${fmtNum(Number(hit?.[1] || 0))}＋read ${fmtNum(Number(read[1]))}）` : ''}`);
    }
    const hb = prop(node, 'Heap Blocks');
    if (hb) meta.push(`Heap Blocks ${hb}`);
    const hf = prop(node, 'Heap Fetches');
    if (hf != null) meta.push(`Heap Fetches ${hf}`);
    const wp = prop(node, 'Workers Launched') || prop(node, 'Workers Planned');
    if (wp) meta.push(`worker ${wp} 個`);
    const conds2 = [];
    for (const key of ['Index Cond', 'Recheck Cond', 'Filter']) {
      const v = prop(node, key);
      if (v) conds2.push(h('div', { class: 'ps-box__cond' }, h('b', {}, `${key}: `), tidyCond(v)));
    }
    const rr = prop(node, 'Rows Removed by Filter');
    if (rr) conds2.push(h('div', { class: 'ps-box__cond' }, h('b', {}, 'Rows Removed by Filter: '), rr));
    const box = h('div', { class: `ps-box k-${kind}` },
      h('div', { class: 'ps-box__name' }, node.name),
      subs.length ? h('div', { class: 'ps-box__sub' }, ...subs.flatMap((s, i) => (i ? ['　', s] : [s]))) : null,
      h('div', { class: 'ps-box__rows' }, rowsText(node)),
      meta.length ? h('div', { class: 'ps-box__meta' }, meta.join('　')) : null,
      ...conds2);
    const li = h('li', { class: 'ps-n' }, box);
    if (node.children.length) {
      li.append(h('span', { class: 'ps-arrow', 'aria-hidden': 'true' }), h('ul', { class: 'ps-t' }, node.children.map(renderTree)));
    }
    return li;
  }

  function renderGuess(c, caseId) {
    const opts = KIND_ORDER.map((k) => {
      const b = h('button', { type: 'button', class: 'ps-opt' }, h('b', {}, KINDS[k].name), h('small', {}, KINDS[k].desc));
      b.addEventListener('click', () => reveal(caseId, k), { signal: ctx.signal });
      return b;
    });
    const skip = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost ps-skip' }, '略過，直接看結果');
    skip.addEventListener('click', () => reveal(caseId, null), { signal: ctx.signal });
    stage.replaceChildren(h('div', { class: 'ps-guess' },
      h('p', { class: 'ps-guess__q' }, '③ 先猜：規劃器會用哪一種方式讀 orders？'),
      h('div', { class: 'ps-opts', role: 'group', 'aria-label': '猜掃描方式' }, opts), skip));
    live.textContent = `目前的組合還沒看過：${c.label}。請先猜規劃器會用哪一種掃描。`;
  }

  function reveal(caseId, kind) {
    const c = condOf(st.cond);
    const cs = c.cases?.[caseKey(c)];
    const plan = cs ? getPlan(cs.step) : null;
    st.seen.add(caseId);
    if (kind && plan) {
      st.score = { ok: st.score.ok + (kind === plan.kind ? 1 : 0), n: st.score.n + 1 };
      st.lastGuess = { caseId, kind };
    } else {
      st.lastGuess = { caseId, kind: null };
    }
    update(true);
    // 猜題按鈕被換掉了：把焦點移到結果，鍵盤使用者不會掉到頁首
    stage.querySelector('.ps-verdict')?.focus({ preventScroll: true });
  }

  function renderResult(c, key, caseId, announce) {
    const cs = c.cases?.[key];
    const plan = cs ? getPlan(cs.step) : null;
    if (!cs || !plan) {
      stage.replaceChildren(h('p', { class: 'ps-err' }, `找不到這個組合的實跑紀錄（${c.id}／${key || '沒有索引'}）。`));
      return;
    }
    const baseCase = c.cases[''];
    const base = baseCase ? getPlan(baseCase.step) : null;
    const isBase = key === '';
    const sameAsBase = !isBase && base && planShape(base) === planShape(plan);

    // 判定與猜測回饋
    const g = st.lastGuess && st.lastGuess.caseId === caseId ? st.lastGuess : null;
    let fb = null;
    if (g && g.kind) {
      fb = g.kind === plan.kind
        ? h('span', { class: 'ps-fb is-ok' }, `猜對了（你猜 ${KINDS[g.kind].name}）`)
        : h('span', { class: 'ps-fb is-bad' }, `你猜 ${KINDS[g.kind].name}，不對`);
    } else if (g) {
      fb = h('span', { class: 'ps-fb is-skip' }, '略過，不計分');
    }
    const kindName = KINDS[plan.kind]?.name || plan.root.name;
    const verdict = h('div', { class: 'ps-verdict', tabindex: '-1' },
      h('span', { class: 'ps-verdict__plan' }, `規劃器選了 ${kindName}`), fb,
      sameAsBase ? h('span', { class: 'ps-same' }, '（和沒有索引時是同一個計畫）') : null);

    // 時間長條
    const t = plan.execMs;
    const tb = base ? base.execMs : NaN;
    const max = Math.max(t, Number.isFinite(tb) ? tb : 0) || 1;
    const bar = (label, v, cls) => h('div', { class: `ps-bar ${cls}` },
      h('span', { class: 'ps-bar__label' }, label),
      h('span', { class: 'ps-bar__track' }, h('span', { class: 'ps-bar__fill', style: { display: 'block', width: `${Math.max(0.5, (v / max) * 100)}%` } })),
      h('span', { class: 'ps-bar__val' }, fmtMs(v)));
    const bars = [bar(isBase ? '沒有任何索引' : '這個組合', t, isBase ? 'is-base' : '')];
    let ratio = null;
    if (!isBase && Number.isFinite(tb)) {
      bars.push(bar('沒有任何索引', tb, 'is-base'));
      const r = tb / t;
      if (r >= 1.15) ratio = h('p', { class: 'ps-ratio is-fast' }, `比沒有索引快 ${r >= 10 ? fmtNum(r, 0) : fmtNum(r, 1)} 倍`);
      else if (r <= 1 / 1.15) ratio = h('p', { class: 'ps-ratio is-slow' }, `比沒有索引慢 ${fmtNum(1 / r, 1)} 倍`);
      else ratio = h('p', { class: 'ps-ratio' }, '和沒有索引差不多（單次量測有 ±20–30% 的浮動）');
    } else if (isBase) {
      ratio = h('p', { class: 'ps-try' }, '這就是沒有可用索引的情況，用來當其他組合的對照。');
    }

    // 下一步建議
    const missing = (c.uses || []).filter((col) => !st.on.has(col));
    const tryText = missing.length
      ? `試試勾選 ${missing.map((col) => `\`orders(${col})\``).join('、')}，看規劃器會不會改變做法。`
      : `試試取消勾選 ${(c.uses || []).map((col) => `\`orders(${col})\``).join(' 或 ')}，或換一個查詢。`;

    const step = steps[cs.step - 1] || {};
    const raw = h('details', { class: 'ps-raw' },
      h('summary', {}, `原始 EXPLAIN ANALYZE 輸出（runs/plansim.json 第 ${cs.step} 步）`),
      h('pre', { tabindex: '0', 'aria-label': '原始輸出' }, h('span', { class: 'ps-cmd' }, `$ ${step.cmd || ''}\n`), String(step.output || '').replace(/\s+$/, '')));

    const depthOf = (n) => 1 + Math.max(0, ...n.children.map(depthOf));
    treeDepth = depthOf(plan.root);
    treeWrap = h('div', { class: 'ps-treewrap' },
      h('p', { class: 'ps-h' }, '計畫樹（資料從最裡面的節點往外交）'),
      h('ul', { class: 'ps-t', 'aria-label': '查詢計畫的節點' }, renderTree(plan.root)),
      h('p', { class: 'ps-hint' }, '條件式省略了型別轉換（::text 等），原文見下方原始輸出。'));
    if (!width) width = el.getBoundingClientRect().width;
    layoutTree();
    stage.replaceChildren(verdict,
      h('div', { class: 'ps-body' },
        treeWrap,
        h('div', { class: 'ps-side' },
          h('p', { class: 'ps-h' }, '執行時間（Execution Time，單次 EXPLAIN ANALYZE）'),
          h('div', { class: 'ps-bars' }, bars), ratio,
          cs.why ? h('p', { class: 'ps-why', html: inlineMd(cs.why) }) : null,
          h('p', { class: 'ps-try', html: inlineMd(tryText) }))),
      raw);

    if (announce) {
      const fbText = g && g.kind ? (g.kind === plan.kind ? '你猜對了。' : `你猜 ${KINDS[g.kind].name}，不對。`) : '';
      const cmp = !isBase && Number.isFinite(tb) ? `，沒有索引時 ${fmtMs(tb)}` : '';
      live.textContent = `${fbText}規劃器選了 ${kindName}，最外層節點 ${plan.root.name}，執行 ${fmtMs(t)}${cmp}。`;
    }
  }

  function update(announce = false) {
    const c = condOf(st.cond);
    const key = caseKey(c);
    const caseId = `${c.id}|${key}`;
    sel.value = c.id;
    sqlBox.textContent = c.sql || '';
    for (const ix of indexes) {
      const lab = chkLabels.get(ix.col);
      lab.classList.toggle('is-on', st.on.has(ix.col));
      lab.classList.toggle('is-rel', (c.uses || []).includes(ix.col));
    }
    const uses = (c.uses || []).map((col) => `\`${col}\``).join('、');
    const extra = indexes.map((x) => x.col).filter((col) => st.on.has(col) && !(c.uses || []).includes(col));
    relNote.innerHTML = inlineMd(`這個查詢只可能用到 ${uses} 的索引（標「相關」的那${(c.uses || []).length > 1 ? '兩' : '一'}個）。`
      + (extra.length ? `${extra.map((col) => `\`${col}\``).join('、')} 索引勾不勾都一樣，顯示的是同一筆紀錄。` : ''));
    scoreEl.textContent = `猜對 ${st.score.ok}／${st.score.n}`;
    if (st.guessMode && !st.seen.has(caseId)) renderGuess(c, caseId);
    else renderResult(c, key, caseId, announce);
    save();
  }

  // 讀紀錄後第一次繪製
  stage.replaceChildren(h('p', { class: 'ps-hint' }, '讀取實跑紀錄…'));
  return (async () => {
    try {
      const run = await ctx.runs(data.run || 'plansim');
      steps = Array.isArray(run?.steps) ? run.steps : [];
    } catch (e) {
      stage.replaceChildren(h('p', { class: 'ps-err' }, `讀不到實跑紀錄：${e.message}`));
      return cleanup;
    }
    update();
    return cleanup;
  })();
}
