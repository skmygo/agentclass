// EXPLAIN 互動標註：把實跑紀錄（runs/*.json）裡真的 EXPLAIN／EXPLAIN ANALYZE 輸出逐段標出熱點，
// 點了看「這是什麼、怎麼讀、這一次的值代表什麼」。三種模式：導覽（照建議的閱讀順序）、自由點、找找看（點熱點作答）。
// 計畫文字一律從紀錄讀取再用正規式解析；說明裡的數字都是從解析結果算出來的，不寫死。
// 解析與說明是下方匯出的純函式（不碰 DOM），可以在 Node 裡直接測。

const CSS = `
.pa { display: grid; gap: .8rem; padding: .9rem 1rem 1rem; }
.pa p, .pa dl, .pa dd { margin: 0; }
.pa-bar { display: grid; gap: .5rem; }
.pa-group { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem; }
.pa-group__label { min-width: 2.6rem; font-size: .78rem; font-weight: 600; color: var(--ac-fg-muted); }
.pa-chip { min-height: 36px; padding: .3rem .8rem; border: 1px solid var(--ac-border-strong); border-radius: 999px;
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .85rem; line-height: 1.35; cursor: pointer; }
.pa-chip:hover { border-color: var(--ac-accent); }
.pa-chip[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); }
.pa-chip:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.pa-chip[aria-disabled="true"] { opacity: .45; cursor: not-allowed; }
.pa-chip[aria-disabled="true"][aria-pressed="true"] { opacity: 1; }
.pa-desc { font-size: .88rem; line-height: 1.65; color: var(--ac-fg-muted); }
.pa-desc code, .pa-panel code, .pa-quiz code { font-family: var(--ac-font-mono); font-size: .86em; overflow-wrap: anywhere; }
.pa-desc strong { color: var(--ac-fg); }

.pa-term { min-width: 0; border-radius: var(--ac-radius-sm); background: var(--ac-term-bg); color: var(--ac-term-fg); overflow: hidden; }
.pa-thead { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .35rem .75rem;
  padding: .35rem .5rem .35rem .75rem; background: var(--ac-term-bar); font-size: .75rem; color: var(--ac-term-muted); }
.pa-legend { display: flex; flex-wrap: wrap; gap: .2rem .8rem; list-style: none; margin: 0; padding: 0; }
.pa-legend li { display: inline-flex; align-items: center; gap: .3rem; white-space: nowrap; }
.pa-legend i { display: inline-block; width: .65rem; height: .65rem; border-radius: 2px; background: currentColor; }
.pa-legend span { color: var(--ac-term-fg); }
.pa-tbtn { min-height: 36px; padding: .2rem .65rem; border: 1px solid var(--ac-ansi-8); border-radius: var(--ac-radius-sm);
  background: transparent; color: var(--ac-term-fg); font: inherit; font-size: .75rem; cursor: pointer; }
.pa-tbtn[aria-pressed="true"] { border-color: var(--ac-term-prompt); color: var(--ac-term-prompt); }
.pa-tbtn:focus-visible { outline: 2px solid var(--ac-term-prompt); outline-offset: 1px; }
.pa-sql { margin: 0; padding: .55rem .75rem 0; font-family: var(--ac-font-mono); font-size: .8rem; line-height: 1.5;
  color: var(--ac-term-muted); white-space: pre-wrap; overflow-wrap: anywhere; font-variant-ligatures: none; }
.pa-sql b { color: var(--ac-term-prompt); font-weight: 400; }
.pa-code { overflow-x: auto; padding: .45rem 0 .75rem; font-family: var(--ac-font-mono); font-size: 13px; line-height: 1.95; font-variant-ligatures: none;
  scrollbar-color: var(--ac-ansi-8) transparent; }
.pa-code:focus-visible { outline: 2px solid var(--ac-term-prompt); outline-offset: -2px; }
.pa-lines { width: max-content; min-width: 100%; }
.pa-line { padding: 0 .75rem; white-space: pre; }
.pa-ln { display: none; }
.pa-nb { white-space: nowrap; }
.pa-line.is-node { background: color-mix(in srgb, var(--ac-term-fg) 8%, var(--ac-term-bg)); }
.pa.is-wrap .pa-lines { width: auto; }
.pa.is-wrap .pa-line { display: grid; grid-template-columns: 2.4ch minmax(0, 1fr); column-gap: 1ch; padding-left: .5rem; }
.pa.is-wrap .pa-ln { display: block; color: var(--ac-ansi-8); text-align: right; user-select: none; }
.pa.is-wrap .pa-lc { white-space: pre-wrap; overflow-wrap: anywhere; padding-left: calc((var(--hang, 0) + 2) * 1ch); text-indent: calc((var(--hang, 0) + 2) * -1ch); }

.pa-hs { display: inline-block; margin: -.45em 0; padding: .45em 0; border: 0; border-radius: 3px; background: transparent;
  background-clip: content-box; color: inherit; font: inherit; line-height: 1.25; white-space: pre; text-indent: 0; cursor: pointer;
  text-decoration: underline dotted; text-decoration-thickness: 1px; text-underline-offset: 4px; }
.pa-hs--arrow { margin: -.45em -.25em; padding: .45em .25em; }
.pa-hs:hover { background-color: color-mix(in srgb, var(--ac-term-fg) 16%, var(--ac-term-bg)); }
.pa-hs:focus-visible { outline: 2px solid var(--ac-term-prompt); outline-offset: -.25em; }
.pa-hs[aria-pressed="true"] { background-color: color-mix(in srgb, var(--ac-term-prompt) 32%, var(--ac-term-bg)); color: var(--ac-ansi-15);
  text-decoration: underline solid var(--ac-term-prompt); text-decoration-thickness: 2px; }
.pa-c-node { color: var(--ac-ansi-14); font-weight: 700; }
.pa-c-est { color: var(--ac-ansi-11); }
.pa-c-act { color: var(--ac-ansi-10); }
.pa-c-cond { color: var(--ac-ansi-13); }
.pa-c-io { color: var(--ac-ansi-12); }
.pa-c-time { color: var(--ac-ansi-15); font-weight: 700; }
.pa-legend .pa-c-node, .pa-legend .pa-c-time { font-weight: 400; }
.pa.is-quiz .pa-hs { color: inherit; font-weight: inherit; }
.pa.is-quiz .pa-hs.is-wrong { color: var(--ac-ansi-9); text-decoration: line-through; background-color: color-mix(in srgb, var(--ac-ansi-1) 22%, var(--ac-term-bg)); }
.pa.is-quiz .pa-hs.is-right { color: var(--ac-ansi-15); background-color: color-mix(in srgb, var(--ac-ansi-2) 38%, var(--ac-term-bg));
  text-decoration: underline solid var(--ac-ansi-10); text-decoration-thickness: 2px; }
.pa-src { padding: 0 .75rem .55rem; font-size: .72rem; color: var(--ac-term-muted); }

.pa-main { display: grid; gap: .75rem; grid-template-columns: minmax(0, 1fr); align-items: start; }
.pa-panel { display: grid; gap: .55rem; min-width: 0; padding: .7rem .9rem .8rem; border: 1px solid var(--ac-border);
  border-left: 3px solid var(--ac-accent); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-surface); }
.pa-nav { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem; }
.pa-nav .pa-count { flex: 1 1 auto; min-width: 4rem; font-size: .8rem; color: var(--ac-fg-muted); text-align: center; }
.pa-nav .ac-btn { min-height: 36px; }
.pa-lead { font-size: .9rem; font-weight: 600; color: var(--ac-accent); line-height: 1.6; }
.pa-head { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem .5rem; min-width: 0; }
.pa-cat { padding: .05rem .45rem; border-radius: 3px; font-size: .72rem; font-weight: 700; white-space: nowrap; }
.pa-cat--node { background: var(--ac-accent-soft); color: var(--ac-accent); }
.pa-cat--est { background: var(--ac-warn-soft); color: var(--ac-warn); }
.pa-cat--act { background: var(--ac-ok-soft); color: var(--ac-ok); }
.pa-cat--cond { background: color-mix(in srgb, var(--ac-cat-5) 14%, var(--ac-bg)); color: var(--ac-cat-5); }
.pa-cat--io { background: var(--ac-info-soft); color: var(--ac-info); }
.pa-cat--time { background: var(--ac-surface-2); color: var(--ac-fg); }
.pa-tok { min-width: 0; padding: .05rem .35rem; border-radius: 3px; background: var(--ac-bg); font-family: var(--ac-font-mono); font-size: .8rem; overflow-wrap: anywhere; }
.pa-title { font-size: 1rem; font-weight: 700; line-height: 1.5; }
.pa-ctx { font-size: .78rem; color: var(--ac-fg-muted); }
.pa-dl { display: grid; gap: .45rem; }
.pa-dl dt { font-size: .75rem; font-weight: 700; letter-spacing: .04em; color: var(--ac-fg-muted); }
.pa-dl dd { font-size: .92rem; line-height: 1.75; }
.pa-dl dd.pa-now { padding: .35rem .6rem; border-left: 3px solid var(--ac-mark); border-radius: 0 4px 4px 0; background: var(--ac-mark-soft); }
.pa-hint { font-size: .8rem; color: var(--ac-fg-muted); }

.pa-quiz { display: grid; gap: .55rem; }
.pa-qtop { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .3rem .8rem; font-size: .8rem; color: var(--ac-fg-muted); }
.pa-qtop b { color: var(--ac-fg); }
.pa-q { font-size: 1rem; font-weight: 700; line-height: 1.6; }
.pa-fb { padding: .45rem .7rem; border-radius: var(--ac-radius-sm); font-size: .9rem; line-height: 1.7; }
.pa-fb:empty { display: none; }
.pa-fb.is-ok { background: var(--ac-ok-soft); color: var(--ac-fg); box-shadow: inset 3px 0 0 var(--ac-ok); }
.pa-fb.is-bad { background: var(--ac-danger-soft); color: var(--ac-fg); box-shadow: inset 3px 0 0 var(--ac-danger); }
.pa-fb.is-info { background: var(--ac-info-soft); color: var(--ac-fg); box-shadow: inset 3px 0 0 var(--ac-info); }
.pa-qbtns { display: flex; flex-wrap: wrap; gap: .4rem; }
.pa-qbtns .ac-btn { min-height: 36px; }
.pa-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

@container (min-width: 980px) {
  .pa-main { grid-template-columns: minmax(0, 1.6fr) minmax(17rem, 1fr); }
}
@container (max-width: 520px) {
  .pa { padding: .75rem .65rem .85rem; gap: .65rem; }
  .pa-group__label { width: 100%; }
  .pa-chip { flex: 1 1 auto; padding: .3rem .55rem; font-size: .82rem; }
  .pa-code { font-size: 12.5px; }
  .pa-panel { padding: .65rem .7rem .75rem; }
}
@media (prefers-reduced-motion: no-preference) {
  .pa-hs, .pa-line { transition: background-color .15s ease; }
}
`;

// ───────────────────────────── 解析 ─────────────────────────────

/** psql 印出的 QUERY PLAN 表格 → 計畫的每一行（去掉表頭、(N rows)、psql 加在行首的一個空白與行尾空白） */
export function planText(output) {
  // eslint-disable-next-line no-control-regex
  const raw = String(output ?? '').replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/\r\n?/g, '\n').split('\n');
  const dash = raw.findIndex((l) => /^-{5,}\s*$/.test(l));
  const out = [];
  for (let i = dash >= 0 ? dash + 1 : 0; i < raw.length; i++) {
    if (/^\(\d+ rows?\)$/.test(raw[i].trim())) break;
    out.push(raw[i].replace(/^ /, '').replace(/\s+$/, ''));
  }
  while (out.length && out[out.length - 1] === '') out.pop();
  return out;
}

/** 紀錄裡的指令 → 實際送給 PostgreSQL 的 SQL（heredoc 或 -c "…"） */
export function sqlOf(cmd) {
  const s = String(cmd ?? '');
  const here = /<<-?\s*'?(\w+)'?\n([\s\S]*?)\n\1\s*$/.exec(s);
  if (here) return here[2].trim();
  const c = /-c\s+(["'])([\s\S]*?)\1/.exec(s);
  return c ? c[2].trim() : s.trim();
}

const NODE_RE = /^(\s*)(->\s+)?(\S.*?)\s{2}\((cost=[^)]*)\)(?:\s+\(((?:actual|never)[^)]*)\))?\s*$/;
const DETAIL = [
  ['workers-planned', /^Workers Planned: (\d+)$/],
  ['workers-launched', /^Workers Launched: (\d+)$/],
  ['removed', /^Rows Removed by Filter: (\d+)$/],
  ['recheck-removed', /^Rows Removed by Index Recheck: (\d+)$/],
  ['filter', /^Filter: (.+)$/],
  ['buffers', /^Buffers: (.+)$/],
  ['heap-blocks', /^Heap Blocks: (.+)$/],
  ['index-cond', /^Index Cond: (.+)$/],
  ['recheck', /^Recheck Cond: (.+)$/],
  ['index-searches', /^Index Searches: (\d+)$/],
  ['planning-time', /^Planning Time: ([\d.]+) ms$/],
  ['exec-time', /^Execution Time: ([\d.]+) ms$/],
];

/** 熱點的分類（決定顏色與標籤） */
export const CATS = {
  node: '節點', est: '估計', act: '實際', cond: '條件', io: '頁面', time: '總時間',
};
const KIND_CAT = {
  node: 'node', arrow: 'node',
  cost: 'est', 'est-rows': 'est', width: 'est', 'workers-planned': 'est',
  'actual-time': 'act', 'act-rows': 'act', loops: 'act', 'workers-launched': 'act', removed: 'act', 'recheck-removed': 'act',
  filter: 'cond', 'index-cond': 'cond', recheck: 'cond',
  buffers: 'io', 'plan-buffers': 'io', 'heap-blocks': 'io', 'index-searches': 'io',
  'planning-time': 'time', 'exec-time': 'time',
};

function parseKV(s) {
  const o = {};
  for (const m of String(s).matchAll(/(\w+)=(\d+)/g)) o[m[1]] = Number(m[2]);
  return o;
}

function nodeType(name) {
  const parallel = /^Parallel /.test(name);
  const base = name.replace(/^Parallel /, '');
  let m = /^(.*?) using (\S+) on (\S+)/.exec(base);
  if (m) return { parallel, type: m[1], index: m[2], rel: m[3] };
  m = /^(.*?) on (\S+)/.exec(base);
  if (m) {
    const isIndex = /Index/.test(m[1]);
    return { parallel, type: m[1], index: isIndex ? m[2] : '', rel: isIndex ? '' : m[2] };
  }
  return { parallel, type: base, index: '', rel: '' };
}

/**
 * 把計畫文字解析成 { lines, hotspots, nodes, root, planningTime, executionTime, analyzed }。
 * lines[i].segs：字串（一般文字）或數字（hotspots 的索引）；lines[i].hang：換行時的懸掛縮排（字元數）。
 */
export function parsePlan(lines) {
  const hotspots = [];
  const nodes = [];
  const out = [];
  let cur = null; // 目前這一行屬於哪個節點
  let section = ''; // 'planning'：在 Planning: 底下
  const plan = { lines: out, hotspots, nodes, root: null, planningTime: null, executionTime: null, planningBuffers: null, analyzed: false };

  lines.forEach((text, li) => {
    const spans = []; // { start, end, kind, value }
    const add = (start, len, kind, value) => spans.push({ start, end: start + len, kind, value });
    let hang = (/^\s*/.exec(text) || [''])[0].length;
    let node = null;
    const m = NODE_RE.exec(text);
    if (m) {
      const indent = m[1].length;
      const arrow = m[2] || '';
      const name = m[3];
      hang = indent + arrow.length;
      node = { id: nodes.length, name, ...nodeType(name), depth: indent + arrow.length, line: li, lastLine: li,
        est: null, act: null, never: false, d: {}, parent: null, children: [] };
      if (arrow) add(indent, 2, 'arrow');
      add(indent + arrow.length, name.length, 'node', name);
      const estAt = text.indexOf('(' + m[4] + ')', indent + arrow.length + name.length);
      const est = {};
      for (const [re, kind] of [[/cost=([\d.]+)\.\.([\d.]+)/, 'cost'], [/rows=(\d+)/, 'est-rows'], [/width=(\d+)/, 'width']]) {
        const x = re.exec(m[4]);
        if (!x) continue;
        add(estAt + 1 + x.index, x[0].length, kind, x[0]);
        if (kind === 'cost') { est.startup = Number(x[1]); est.total = Number(x[2]); }
        if (kind === 'est-rows') est.rows = Number(x[1]);
        if (kind === 'width') est.width = Number(x[1]);
      }
      node.est = est;
      if (m[5]) {
        const actAt = text.indexOf('(' + m[5] + ')', estAt + m[4].length);
        if (/^never/.test(m[5])) node.never = true;
        else {
          const act = {};
          for (const [re, kind] of [[/actual time=([\d.]+)\.\.([\d.]+)/, 'actual-time'], [/rows=([\d.]+)/, 'act-rows'], [/loops=(\d+)/, 'loops']]) {
            const x = re.exec(m[5]);
            if (!x) continue;
            add(actAt + 1 + x.index, x[0].length, kind, x[0]);
            if (kind === 'actual-time') { act.first = Number(x[1]); act.last = Number(x[2]); act.firstText = x[1]; act.lastText = x[2]; }
            if (kind === 'act-rows') { act.rows = Number(x[1]); act.rowsText = x[1]; }
            if (kind === 'loops') act.loops = Number(x[1]);
          }
          node.act = act;
          plan.analyzed = true;
        }
      }
      // 父節點：往前找縮排比自己淺的最近一個節點
      for (let k = nodes.length - 1; k >= 0; k--) {
        if (nodes[k].depth < node.depth) { node.parent = nodes[k]; nodes[k].children.push(node); break; }
      }
      nodes.push(node);
      cur = node;
      section = '';
    } else {
      const lead = hang;
      const t = text.slice(lead);
      if (lead === 0) { cur = null; section = t === 'Planning:' ? 'planning' : ''; }
      for (const [kind0, re] of DETAIL) {
        const x = re.exec(t);
        if (!x) continue;
        let kind = kind0;
        if (kind === 'buffers' && !cur && section === 'planning') kind = 'plan-buffers';
        add(lead, t.length, kind, x[1]);
        const d = cur ? cur.d : null;
        if (kind === 'workers-planned' && d) d.workersPlanned = Number(x[1]);
        if (kind === 'workers-launched' && d) d.workersLaunched = Number(x[1]);
        if (kind === 'removed' && d) { d.removed = Number(x[1]); d.removedText = x[1]; }
        if (kind === 'recheck-removed' && d) d.recheckRemoved = Number(x[1]);
        if (kind === 'filter' && d) d.filter = x[1];
        if (kind === 'buffers' && d) d.buffers = parseKV(x[1]);
        if (kind === 'heap-blocks' && d) d.heapBlocks = parseKV(x[1]);
        if (kind === 'index-cond' && d) d.indexCond = x[1];
        if (kind === 'recheck' && d) d.recheck = x[1];
        if (kind === 'index-searches' && d) d.indexSearches = Number(x[1]);
        if (kind === 'plan-buffers') plan.planningBuffers = parseKV(x[1]);
        if (kind === 'planning-time') { plan.planningTime = Number(x[1]); plan.planningTimeText = x[1]; }
        if (kind === 'exec-time') { plan.executionTime = Number(x[1]); plan.executionTimeText = x[1]; }
        break;
      }
      node = cur;
      if (cur) cur.lastLine = li;
    }
    // 依位置切成文字與熱點
    spans.sort((a, b) => a.start - b.start);
    const segs = [];
    let pos = 0;
    for (const s of spans) {
      if (s.start < pos) continue;
      if (s.start > pos) segs.push(text.slice(pos, s.start));
      const hs = { i: hotspots.length, kind: s.kind, cat: KIND_CAT[s.kind] || 'act', text: text.slice(s.start, s.end), value: s.value,
        line: li, node: m ? node : (s.kind === 'plan-buffers' || s.kind === 'planning-time' || s.kind === 'exec-time' ? null : cur) };
      hotspots.push(hs);
      segs.push(hs.i);
      pos = s.end;
    }
    if (pos < text.length) segs.push(text.slice(pos));
    out.push({ text, segs, hang, node });
  });
  plan.root = nodes[0] || null;
  return plan;
}

// ───────────────────────────── 說明 ─────────────────────────────

const c = (s) => '`' + String(s).replace(/`/g, "'") + '`';
const num = (n) => (Number.isInteger(n) ? n.toLocaleString('en-US') : String(n));
const fix = (n, d = 2) => Number(n).toFixed(d);
const times = (a, b) => {
  const r = a / b;
  if (!Number.isFinite(r) || r <= 0) return '';
  return r >= 10 ? `約 ${Math.round(r)} 倍` : `約 ${r.toFixed(1)} 倍`;
};
const totalRows = (n) => (n && n.act && n.act.rows != null ? Math.round(n.act.rows * (n.act.loops || 1)) : null);
const leaf = (p) => (p && p.nodes.length ? p.nodes[p.nodes.length - 1] : null);
// 平行節點的估計列數要除以的數（PostgreSQL 的 get_parallel_divisor：leader 每多一個 worker 少出 0.3 份力）
const parallelDivisor = (w) => w + Math.max(0, 1 - 0.3 * w);

/** 熱點一行摘要（找找看答錯時用） */
export const SHORT = {
  node: '這是節點名稱', arrow: '這是指向子節點的箭頭', cost: '這是規劃器估計的成本（相對單位）',
  'est-rows': '這是規劃器估計的筆數', width: '這是估計的每筆寬度（bytes）', 'actual-time': '這是實際花的時間（毫秒）',
  'act-rows': '這是實際交出的筆數（每個 loop 的平均）', loops: '這是節點執行的次數', 'workers-planned': '這是計畫要開的 worker 數',
  'workers-launched': '這是實際啟動的 worker 數', filter: '這是過濾條件本身', removed: '這是每個 loop 平均丟掉的筆數',
  'recheck-removed': '這是重新檢查後丟掉的筆數', buffers: '這是碰到的頁面數（含子節點）', 'plan-buffers': '這是規劃階段讀的頁面數',
  'heap-blocks': '這是讀了幾個資料表頁面', 'index-cond': '這是用索引定位的條件', recheck: '這是讀到頁面後再確認的條件',
  'index-searches': '這是在索引裡往下搜尋的次數', 'planning-time': '這是規劃花的時間', 'exec-time': '這是整個查詢的執行時間',
};

function nodeWhat(n) {
  switch (n.type) {
    case 'Gather': return `**Gather** 把平行 worker 的結果收集起來交給上一層（這裡就是直接回給用戶端）。開 worker 的那個行程叫 leader，它不只等結果，預設也會一起掃描。`;
    case 'Seq Scan': return n.parallel
      ? `**Parallel Seq Scan** 是循序掃描（Seq Scan）的平行版：好幾個行程分工，各自領一批頁面，把資料表本體（heap）從頭讀到尾，每一筆都拿出來檢查。`
      : `**Seq Scan**（循序掃描）把資料表本體（heap）從第一個頁面讀到最後一個，每一筆都拿出來檢查。`;
    case 'Bitmap Index Scan': return `**Bitmap Index Scan** 只查索引：找出符合條件的列在哪些頁面，做成一張點陣圖（bitmap）交給上一層，自己不讀資料表。細節在第 3 單元。`;
    case 'Bitmap Heap Scan': return `**Bitmap Heap Scan** 拿著子節點給的點陣圖，依頁面順序去資料表本體把那些頁面讀出來，取出列交給上一層。`;
    case 'Index Scan': return `**Index Scan**（索引掃描）沿著索引找到符合的項目，再逐筆到資料表本體取出整列。`;
    case 'Index Only Scan': return `**Index Only Scan**（僅索引掃描）只讀索引就拿到需要的欄位，不必回資料表。`;
    case 'Delete': return `**Delete** 把子節點交上來的每一筆刪掉。`;
    default: return `計畫樹裡的一個步驟（${c(n.type)}）。`;
  }
}

/**
 * 一個熱點的說明：{ cat, title, what, how, now, ctx }（inlineMd 字串）。
 * plan：熱點所在的計畫；all：{ explain, before, after } 三份計畫（用來對照另一份的數字），可缺。
 */
export function explainHotspot(hs, plan, all = {}, planId = '') {
  const n = hs.node;
  const a = n && n.act;
  const kids = n ? n.children : [];
  const kid = kids[0] || null;
  const before = all.before;
  const after = all.after;
  const other = planId === 'after' ? before : planId === 'before' ? after : null;
  const otherLabel = planId === 'after' ? '建索引前' : '建索引後';
  const isRoot = n && plan.root === n;
  const ex = plan.executionTime;
  const r = { cat: hs.cat, title: '', what: '', how: '', now: '', ctx: n ? `屬於節點 ${n.name}` : '整個查詢' };
  const notRun = !plan.analyzed;

  switch (hs.kind) {
    case 'node': {
      r.title = `節點：${n.name}`;
      r.ctx = isRoot ? '根節點（最外層）' : `${n.parent ? n.parent.name : ''} 的子節點`;
      r.what = nodeWhat(n);
      r.how = `每個節點一行：名稱、第一組括號是規劃器的**估計**、第二組括號是**實際**量到的。縮排越深越內層；資料從最內層產生，往外交給父節點。${isRoot ? '這是最外層（根）節點，它交出的就是查詢結果。' : ''}`;
      if (notRun) { r.now = `這份只用 ${c('EXPLAIN')}：查詢沒有執行，所以只有第一組括號（估計），沒有 ${c('actual')}。`; break; }
      if (n.never) { r.now = '這個節點根本沒被執行（never executed）。'; break; }
      const tot = totalRows(n);
      if (n.type === 'Gather') {
        const w = n.d.workersLaunched;
        r.now = `啟動了 ${w} 個 worker，加上 leader 共 ${w + 1} 個行程一起掃描；收齊 ${tot} 筆後交出，最後一筆在 ${a.lastText} ms。`;
      } else if (n.type === 'Seq Scan') {
        const pages = n.d.buffers && n.d.buffers.hit != null ? (n.d.buffers.hit || 0) + (n.d.buffers.read || 0) : null;
        r.now = `${a.loops > 1 ? `${a.loops} 個行程合起來` : ''}讀了 ${pages != null ? `${num(pages)} 個頁面（整張表）` : '整張表'}，從中只留下 ${tot} 筆。${a.loops > 1 ? `它是最內層的節點，時間大多花在這裡。` : ''}`;
      } else if (n.type === 'Bitmap Index Scan') {
        r.now = `在索引 ${c(n.index)} 裡找到 ${tot} 筆的位置${n.d.buffers ? `，只碰了 ${n.d.buffers.hit || 0} 個索引頁面` : ''}，${a.lastText} ms 就做完。`;
      } else if (n.type === 'Bitmap Heap Scan') {
        const hb = n.d.heapBlocks || {};
        r.now = `依點陣圖讀了 ${num((hb.exact || 0) + (hb.lossy || 0))} 個資料表頁面，交出 ${tot} 筆；整個節點（含查索引）在 ${a.lastText} ms 做完。`;
      } else {
        r.now = `交出 ${tot} 筆，最後一筆在 ${a.lastText} ms。`;
      }
      break;
    }
    case 'arrow': {
      r.title = `${c('->')}：子節點`;
      r.what = `${c('->')} 開頭的行是上面那個節點的子節點，也就是它的輸入：父節點向子節點要資料，子節點一筆一筆交上去。`;
      r.how = '看縮排：越往右越內層。讀計畫時先找到最內層的節點（資料從那裡開始產生），再一層層往外看。父節點的時間與頁面數都包含子節點的。';
      r.now = n && n.parent ? `${n.name} 把資料交給 ${n.parent.name}。這棵樹只有兩層，所以「由內往外」就是先看下面這行，再看上面那行。` : '';
      break;
    }
    case 'cost': {
      const e = n.est;
      r.title = `${c('cost')}：規劃器估計的成本`;
      r.what = `成本（cost）是規劃器估計的代價，單位是相對的（以「循序讀一個頁面＝1」為基準），**不是毫秒**。規劃器替每個可行的做法算出成本，選總成本最低的那個。`;
      r.how = `${c('a..b')}：${c('a')} 是啟動成本（交出第一筆之前要花的），${c('b')} 是總成本（全部交完）。父節點的成本包含子節點。成本怎麼算出來留到第 3 單元。`;
      const parts = [];
      if (n.type === 'Gather' && kid && kid.est) {
        const rem = e.total - kid.est.total - e.startup;
        const perRow = e.rows ? Math.abs(rem - 0.1 * e.rows) < 0.02 : false;
        parts.push(`啟動成本 ${fix(e.startup)} 是開 worker 的固定成本（設定 ${c('parallel_setup_cost')}，預設 1000）；總成本 ${fix(e.total)} ＝ 子節點的 ${fix(kid.est.total)} ＋ ${fix(e.startup)}${rem >= 0 ? ` ＋ 把估計的 ${e.rows} 筆傳回來的 ${fix(rem)}${perRow ? '（每筆 0.1）' : ''}` : ''}。`);
      } else if (n.type === 'Bitmap Heap Scan' && kid && kid.est) {
        parts.push(`啟動成本 ${fix(e.startup)} 幾乎等於子節點 Bitmap Index Scan 的總成本 ${fix(kid.est.total)}：要先把索引查完、點陣圖建好，才交得出第一筆。`);
      } else if (e.startup === 0) {
        parts.push(`啟動成本 ${fix(e.startup)}：一開始讀就能交出第一筆，不必先準備什麼。總成本 ${fix(e.total)}。`);
      } else {
        parts.push(`啟動成本 ${fix(e.startup)}，總成本 ${fix(e.total)}。`);
      }
      if (isRoot && other && other.root && other.root.est) {
        parts.push(`對照${otherLabel}：根節點總成本 ${fix(other.root.est.total)}。規劃器就是比這種數字決定要不要用索引。`);
      }
      r.now = parts.join('');
      break;
    }
    case 'est-rows': {
      const e = n.est;
      r.title = `${c('rows')}（估計）：規劃器估計交出幾筆`;
      r.what = `第一組括號裡的 ${c('rows')} 是規劃器**估計**這個節點會交出幾筆，根據 ${c('ANALYZE')} 蒐集的統計資訊算出來（第 7 單元）。`;
      r.how = `拿它和第二組括號的實際 ${c('rows')} 比：差不多，表示規劃器心裡有數；差了幾十倍，計畫就可能選錯。平行節點的估計是**每個行程**分到的量。`;
      const parts = [];
      if (n.parallel && n.parent && n.parent.est && n.parent.d.workersPlanned) {
        const w = n.parent.d.workersPlanned;
        parts.push(`平行節點的估計是每個行程的量：總估計 ${n.parent.est.rows} 筆 ÷ ${parallelDivisor(w)}（${w} 個 worker，加上 leader 估計只出 ${fix(parallelDivisor(w) - w, 1)} 份力）≈ ${e.rows}。`);
      }
      if (a && a.rows != null) {
        parts.push(`估計 ${e.rows} 筆、實際 ${a.rowsText} 筆${a.loops > 1 ? '（每個 loop 的平均）' : ''}${Math.max(e.rows, a.rows) <= 2 * Math.max(1, Math.min(e.rows, a.rows)) ? '，估得很準。' : '。'}`);
      } else if (notRun) {
        const real = before && before.root ? totalRows(before.root) : null;
        parts.push(`估計 ${e.rows} 筆。實際幾筆？只用 EXPLAIN 看不到${real != null && isRoot ? `——切到「建索引前」就會看到實際是 ${real} 筆` : ''}。`);
      }
      r.now = parts.join('');
      break;
    }
    case 'width': {
      const e = n.est;
      r.title = `${c('width')}：每筆的平均寬度`;
      r.what = '規劃器估計這個節點交出的每一筆平均有幾個位元組（bytes），也是估計值。';
      r.how = '欄位越多、越長就越寬；寬度乘上筆數就是要搬動的資料量。只交出位置、不交出資料的節點寬度是 0。';
      r.now = e.width === 0
        ? `${c('width=0')}：${n.type} 只交出位置（點陣圖），不交出任何欄位。`
        : `每筆約 ${e.width} bytes（${c('SELECT *')} 的五個欄位）；估計交出 ${e.rows} 筆 × ${e.width} bytes ≈ ${num(e.rows * e.width)} bytes。`;
      break;
    }
    case 'actual-time': {
      r.title = `${c('actual time')}：實際花的時間（毫秒）`;
      r.what = `執行時量到的時間，單位是毫秒。${c('a..b')}：${c('a')} 是交出第一筆的時間，${c('b')} 是交出最後一筆的時間。`;
      r.how = `兩個數字都**包含子節點**；loops 大於 1 時是**每個 loop 的平均**。要知道某個節點自己花了多少，拿它的 ${c('b')} 減掉子節點的 ${c('b')}。`;
      if (n.type === 'Gather' && kid && kid.act) {
        r.now = `Gather 在 ${a.lastText} ms 收到最後一筆。子節點的 ${kid.act.lastText} ms 是 ${kid.act.loops} 個行程各自從開始算起的**平均**；worker 要花時間啟動，Gather 又得等最慢的那個做完，所以比子節點的平均長。`;
      } else if (a.loops > 1) {
        r.now = `平均每個行程在 ${a.firstText} ms 找到第一筆、${a.lastText} ms 掃完自己分到的頁面。三個行程是同時跑的，所以總時間不是 ${a.loops} × ${a.lastText}。`;
      } else if (kid && kid.act) {
        r.now = `${a.lastText} ms 交出最後一筆；其中子節點 ${kid.type} 在 ${kid.act.lastText} ms 就做完了，這個節點自己約花 ${fix(a.last - kid.act.last, 3)} ms。`;
      } else {
        r.now = `第一筆在 ${a.firstText} ms、最後一筆在 ${a.lastText} ms 交出。`;
      }
      break;
    }
    case 'act-rows': {
      r.title = `${c('rows')}（實際）：實際交出幾筆`;
      r.what = `第二組括號裡的 ${c('rows')} 是實際交出的筆數。PostgreSQL 18 起顯示到小數點後兩位（${c(hs.text)}）。`;
      r.how = `它是**每個 loop 的平均**：總筆數 ＝ ${c('rows')} × ${c('loops')}。也拿它和第一組括號的估計比。`;
      r.now = a.loops > 1
        ? `${c(`rows=${a.rowsText}`)} × ${c(`loops=${a.loops}`)} ＝ ${totalRows(n)} 筆。${a.rowsText} 只是平均——${a.loops} 個行程各拿到幾筆並不一樣（下一節用 VERBOSE 看）。估計每個行程 ${n.est.rows} 筆。`
        : `loops=1，所以 ${a.rowsText} 就是總數：${totalRows(n)} 筆。估計 ${n.est.rows} 筆、實際 ${totalRows(n)} 筆。`;
      break;
    }
    case 'loops': {
      r.title = `${c('loops')}：這個節點執行了幾次`;
      r.what = '同一個節點可能被執行好幾次：平行查詢裡每個行程各執行一次；巢狀迴圈 JOIN 的內層，每一筆外層資料就執行一次（第 6 單元）。';
      r.how = `loops 大於 1 時，${c('rows')}、${c('actual time')}、${c('Rows Removed by Filter')} 都是**平均每次**的值，要乘回 loops 才是總量。${c('Buffers')} 例外，它本來就是總數。`;
      if (a.loops > 1) {
        const w = n.parent && n.parent.d.workersLaunched;
        const rm = n.d.removed;
        r.now = `loops=${a.loops}：${w != null ? `leader 與 ${w} 個 worker ` : `${a.loops} 個行程`}各執行一次。交出 ${a.rowsText} × ${a.loops} ＝ ${totalRows(n)} 筆${rm != null ? `；丟掉 ${n.d.removedText} × ${a.loops} ＝ ${num(rm * a.loops)} 筆` : ''}。`;
      } else {
        r.now = 'loops=1：只執行一次，旁邊的數字就是總數，不用換算。';
      }
      break;
    }
    case 'workers-planned': {
      const w = n.d.workersPlanned;
      r.title = `${c('Workers Planned')}：打算開幾個 worker`;
      r.what = `規劃器決定用平行查詢時，打算另外開幾個 worker 行程幫忙。資料表越大計畫的 worker 越多，上限由 ${c('max_parallel_workers_per_gather')}（預設 2）決定。`;
      r.how = '這是計畫的一部分，只用 EXPLAIN 也看得到；實際開了幾個要看 ANALYZE 才有的 Workers Launched。';
      r.now = `計畫用 ${w} 個 worker，加上 leader 自己，共 ${w + 1} 個行程分工掃描。${notRun ? '只用 EXPLAIN，所以沒有 Workers Launched 這一行。' : ''}`;
      break;
    }
    case 'workers-launched': {
      const w = n.d.workersLaunched;
      const p = n.d.workersPlanned;
      const k = kid && kid.act ? kid.act.loops : null;
      r.title = `${c('Workers Launched')}：實際開了幾個 worker`;
      r.what = '實際執行時真的啟動了幾個 worker。系統很忙、worker 名額用完時，可能比計畫少，甚至是 0（那就只剩 leader 自己掃）。';
      r.how = '和 Workers Planned 比：一樣就是照計畫。它決定了下面平行節點的 loops。';
      r.now = `計畫 ${p}、實際 ${w}${p === w ? '，照計畫執行' : ''}。leader ＋ ${w} ＝ ${w + 1} 個行程${k != null ? `，所以下面的 ${kid.name} 是 loops=${k}` : ''}。`;
      break;
    }
    case 'filter': {
      r.title = `${c('Filter')}：讀進來之後再篩`;
      r.what = 'Filter 是逐筆檢查的條件：節點先把列讀出來，不符合的丟掉。';
      r.how = `看到 Filter 搭配很大的 ${c('Rows Removed by Filter')}，表示讀了很多用不到的資料——典型的「缺索引」訊號。對照 ${c('Index Cond')}：那是用索引直接定位，不用先讀再丟。`;
      r.now = `條件 ${c(n.d.filter)}：每一筆都要比對一次${notRun ? '。只用 EXPLAIN 看不到丟掉了幾筆' : `，不符合的丟掉，丟掉的數量在下一行`}。`;
      break;
    }
    case 'removed': {
      const rm = n.d.removed;
      const lp = a ? a.loops : 1;
      const kept = totalRows(n);
      r.title = `${c('Rows Removed by Filter')}：被丟掉的筆數`;
      r.what = '被 Filter 檢查之後丟掉的列數。';
      r.how = `和 ${c('rows')} 一樣是**每個 loop 的平均**：總共丟掉 ＝ 這個數 × loops。拿它和交出的筆數一比，就知道做了多少白工。`;
      r.now = lp > 1
        ? `${n.d.removedText} × ${lp} 個 loop ＝ ${num(rm * lp)}：約 ${Math.round((rm * lp) / 10000)} 萬筆被讀進來又丟掉，只留下 ${kept} 筆。兩者加起來就是整張表的 50 萬筆（平均值四捨五入過，乘回去會差一點點）。`
        : `${num(rm)} 筆被丟掉，留下 ${kept} 筆。`;
      break;
    }
    case 'buffers': {
      const b = n.d.buffers || {};
      const pages = (b.hit || 0) + (b.read || 0);
      r.title = `${c('Buffers')}：碰了幾個頁面`;
      r.what = `這個節點（含子節點）存取了幾個 8 KB 的頁面。${c('shared hit')} 是在 PostgreSQL 的共享緩衝區（記憶體）裡就找到；${c('read')} 是要向作業系統讀（可能來自磁碟）。PostgreSQL 18 起，EXPLAIN ANALYZE 預設就會印。`;
      r.how = '頁面數比毫秒穩定：時間會受機器忙不忙影響，讀幾個頁面不會。注意它是**總數**，不是每個 loop 的平均。';
      if (n.type === 'Gather') {
        r.now = `Gather 自己不讀資料表；這 ${num(pages)} 頁是底下 ${kid && kid.act ? kid.act.loops : ''} 個行程讀的加總（父節點包含子節點）。`;
      } else if (n.type === 'Seq Scan') {
        r.now = `${num(pages)} 個 8 KB 頁面 ≈ ${fix((pages * 8) / 1024, 1)} MB：Seq Scan 一定把整張表讀完，所以這就是 orders 的全部頁面。${b.read ? '' : `全部是 hit，資料早就在記憶體裡，不用讀磁碟——掃完還是花了 ${plan.executionTimeText} ms。`}`;
      } else if (n.type === 'Bitmap Heap Scan') {
        const kb = kid && kid.d.buffers ? (kid.d.buffers.hit || 0) + (kid.d.buffers.read || 0) : null;
        const hb = n.d.heapBlocks ? (n.d.heapBlocks.exact || 0) + (n.d.heapBlocks.lossy || 0) : null;
        const bb = before && leaf(before) && leaf(before).d.buffers ? leaf(before).d.buffers.hit : null;
        r.now = `${num(pages)}${kb != null && hb != null ? ` ＝ 查索引的 ${kb} 頁（子節點）＋ 資料表的 ${hb} 頁` : ''}。${bb != null && planId === 'after' ? `建索引前要讀 ${num(bb)} 頁。` : ''}`;
      } else if (n.type === 'Bitmap Index Scan') {
        r.now = `只讀了 ${num(pages)} 個索引頁面，就找到 ${totalRows(n)} 筆的位置。索引怎麼做到的，是第 2 單元的主題。`;
      } else {
        r.now = `${num(pages)} 個頁面。`;
      }
      break;
    }
    case 'plan-buffers': {
      const b = plan.planningBuffers || {};
      r.title = `${c('Planning: Buffers')}：規劃時讀的頁面`;
      r.what = '規劃器產生計畫時要讀系統目錄（資料表與索引的定義、統計資訊），這是它碰的頁面。';
      r.how = '和執行時的 Buffers 分開算。同一個連線再規劃一次時，這些資訊已經快取在行程裡，通常就不會再出現這一段。';
      r.now = `規劃時讀了 ${num((b.hit || 0) + (b.read || 0))} 個頁面：紀錄裡每一步都是新開的 psql 連線，第一次規劃這個查詢。`;
      break;
    }
    case 'planning-time': {
      r.title = `${c('Planning Time')}：產生計畫花的時間`;
      r.what = '規劃器列出可行的做法、估算成本、選出計畫所花的時間。';
      r.how = '不算在 Execution Time 裡。簡單的查詢通常不到 1 毫秒；JOIN 很多張表時規劃本身也可能變慢。';
      r.now = plan.planningTime > ex
        ? `${plan.planningTimeText} ms，比 Execution Time 的 ${plan.executionTimeText} ms 還長：查詢已經快到規劃比執行還花時間。`
        : `${plan.planningTimeText} ms，和 Execution Time 的 ${plan.executionTimeText} ms 比起來${plan.planningTime < ex / 10 ? '很小' : '不算小'}。`;
      break;
    }
    case 'exec-time': {
      r.title = `${c('Execution Time')}：執行花的時間`;
      r.what = '從開始執行到收尾完成的時間（毫秒），由資料庫伺服器量測。不含規劃時間，也不含把結果送回用戶端（EXPLAIN ANALYZE 執行完就把結果丟掉）。';
      r.how = `先看這一行判斷值不值得往下查，再到計畫樹裡找時間花在哪個節點。EXPLAIN ANALYZE 要替每個節點計時，本身也會讓查詢慢一點，所以課程裡比較快慢用 ${c('bench')}（關掉逐節點計時、跑 9 次取中位數）。`;
      if (other && other.executionTime) {
        r.now = planId === 'after'
          ? `${plan.executionTimeText} ms。建索引前是 ${other.executionTimeText} ms，快了${times(other.executionTime, ex)}。`
          : `${plan.executionTimeText} ms，只為了拿 ${totalRows(plan.root)} 筆。建索引後同一個查詢是 ${other.executionTimeText} ms，${times(ex, other.executionTime)}的差距。`;
      } else {
        r.now = `${plan.executionTimeText} ms。`;
      }
      break;
    }
    case 'heap-blocks': {
      const hb = n.d.heapBlocks || {};
      const tot = totalRows(n);
      const bb = before && leaf(before) && leaf(before).d.buffers ? leaf(before).d.buffers.hit : null;
      r.title = `${c('Heap Blocks')}：讀了幾個資料表頁面`;
      r.what = `Bitmap Heap Scan 依點陣圖讀了幾個資料表頁面。${c('exact')} 表示點陣圖記得每一列的精確位置；記憶體（${c('work_mem')}）不夠時會變成 ${c('lossy')}，只記得頁面（第 3 單元）。`;
      r.how = '和交出的筆數比：筆數多、頁面少，表示要的資料擠在一起；筆數和頁面差不多，表示每個頁面只拿到一兩筆。';
      r.now = `${c(hs.text.replace(/^Heap Blocks: /, ''))}：${tot} 筆分散在 ${hb.exact || 0} 個頁面${tot === hb.exact ? '，每個頁面只拿 1 筆' : ''}。${bb != null ? `建索引前要讀全部 ${num(bb)} 頁。` : ''}`;
      break;
    }
    case 'recheck': {
      r.title = `${c('Recheck Cond')}：讀到頁面後再確認的條件`;
      r.what = 'Bitmap Heap Scan 讀到頁面後，可能要把條件再檢查一次：點陣圖變成 lossy（只記得頁面、不記得是哪幾列）時，就得把整頁的列重新比對。';
      r.how = `這一行一定會印，但只有 lossy 的頁面才真的重查；重查後有丟掉列，會多一行 ${c('Rows Removed by Index Recheck')}。細節在第 3 單元。`;
      r.now = n.d.heapBlocks && !n.d.heapBlocks.lossy && n.d.recheckRemoved == null
        ? `這次 Heap Blocks 全是 exact，也沒有 Rows Removed by Index Recheck：不需要真的重查。`
        : `條件 ${c(n.d.recheck)}。`;
      break;
    }
    case 'index-cond': {
      r.title = `${c('Index Cond')}：用索引定位的條件`;
      r.what = '這個條件直接拿去查索引：在排好序的索引裡跳到符合的位置，只取出符合的項目。';
      r.how = `對照 ${c('Filter')}：Filter 是讀出來再丟，Index Cond 是一開始就只找符合的。慢查詢裡，你希望最能縮小範圍的條件出現在 Index Cond。`;
      r.now = `${c(n.d.indexCond)}：在 ${c(n.index)} 裡直接找到 ${totalRows(n)} 筆。${before && leaf(before) && leaf(before).d.filter ? `建索引前，同一個條件出現在 Filter，要先讀 50 萬筆再丟。` : ''}`;
      break;
    }
    case 'index-searches': {
      r.title = `${c('Index Searches')}：在索引裡搜尋了幾次`;
      r.what = 'PostgreSQL 18 新增的欄位：這個節點從索引的根往下找了幾趟。';
      r.how = `等值查詢通常是 1；${c('IN (…)')} 的清單、第 4 單元的 skip scan 會讓它大於 1。`;
      r.now = `${n.d.indexSearches} 次：從根往下走一趟，就到了符合條件的那一段。`;
      break;
    }
    default:
      r.title = c(hs.text);
      r.what = SHORT[hs.kind] || '';
  }
  return r;
}

// ───────────────────────────── 導覽與找找看 ─────────────────────────────

// 導覽順序：[種類, 'root'|'leaf'|'any', 這一步的引導句]
const TOURS = {
  explain: [
    ['node', 'root', '只用 EXPLAIN：查詢沒有執行，下面的數字全是規劃器的估計。先從最外層的節點開始。'],
    ['workers-planned', 'any', '規劃器打算怎麼分工？'],
    ['arrow', 'any', '往內一層：箭頭帶出子節點。'],
    ['node', 'leaf', '最內層的節點：資料從這裡開始產生。'],
    ['filter', 'any', '它怎麼挑出要的資料？'],
    ['est-rows', 'root', '規劃器估計最後會交出幾筆？'],
    ['est-rows', 'leaf', '內層的估計為什麼比較小？'],
    ['cost', 'root', '規劃器怎麼比較不同的做法？'],
    ['width', 'root', '每一筆有多大？'],
  ],
  before: [
    ['exec-time', 'any', '先看最後一行：整個查詢在資料庫裡跑了多久，值不值得往下查。'],
    ['node', 'root', '從最外層的根節點開始認識這棵樹。'],
    ['arrow', 'any', '箭頭帶出子節點：讀計畫要往內找到最內層。'],
    ['node', 'leaf', '最內層的節點最先開始產生資料，通常也是時間花最多的地方。'],
    ['filter', 'any', '它怎麼挑出顧客 4242 的訂單？'],
    ['removed', 'any', '做了多少白工？'],
    ['loops', 'leaf', '這個節點執行了幾次？讀平行查詢一定要看這個。'],
    ['act-rows', 'leaf', '交出幾筆？記得乘上 loops。'],
    ['workers-launched', 'any', 'loops 的 3 是從哪來的？'],
    ['buffers', 'leaf', '讀了多少資料？'],
    ['actual-time', 'leaf', '時間花在哪？'],
    ['est-rows', 'root', '規劃器估得準不準？'],
    ['cost', 'root', '規劃器為什麼選這個計畫？'],
    ['planning-time', 'any', '最後：規劃本身花了多少時間。'],
  ],
  after: [
    ['exec-time', 'any', '先看最後一行：建了索引之後，同一個查詢要多久？'],
    ['node', 'root', '根節點換了：不再是 Gather。'],
    ['node', 'leaf', '最內層變成查索引。'],
    ['index-cond', 'any', '條件從 Filter 變成了 Index Cond。'],
    ['buffers', 'leaf', '查索引讀了幾頁？'],
    ['heap-blocks', 'any', '再到資料表讀了幾頁？'],
    ['buffers', 'root', '整個查詢一共碰了幾頁？'],
    ['act-rows', 'root', '交出幾筆？這次 loops=1。'],
    ['recheck', 'any', '這一行要不要擔心？'],
    ['cost', 'root', '規劃器為什麼改用索引？'],
    ['planning-time', 'any', '規劃時間和執行時間比一比。'],
  ],
};

/** 依導覽規格找出熱點索引（找不到的步驟略過） */
export function tourOf(plan, spec) {
  const out = [];
  for (const [kind, where, lead] of spec || []) {
    const target = where === 'root' ? plan.root : where === 'leaf' ? leaf(plan) : null;
    const hs = plan.hotspots.find((x) => x.kind === kind && (!target || x.node === target));
    if (hs && !out.some((o) => o.i === hs.i)) out.push({ i: hs.i, lead });
  }
  return out;
}

const QUIZ = [
  { plan: 'before', q: '這個查詢在資料庫裡實際執行了多久？點出那個數字。',
    ok: (h) => h.kind === 'exec-time',
    near: (h) => (h.kind === 'actual-time' ? '很接近：這是某個節點的時間。整個查詢的總時間另外印在最後面。' : h.kind === 'planning-time' ? '這是規劃的時間，不含執行。' : ''),
    hint: '整個查詢的總時間印在計畫最後面。' },
  { plan: 'before', q: 'Parallel Seq Scan 的 `rows=3.00` 只是**每次的平均**。哪個數字告訴你要乘以幾，才是總筆數？',
    ok: (h) => h.kind === 'loops' && h.node && h.node.act && h.node.act.loops > 1,
    near: (h) => (h.kind === 'loops' ? '這個 loops 是 1。要找的是 Parallel Seq Scan 那一行的。' : h.kind === 'workers-launched' ? '很接近：worker 數再加上 leader 才是執行次數。直接寫出次數的是哪一個？' : ''),
    hint: '在 Parallel Seq Scan 那一行的第二組括號裡。' },
  { plan: 'before', q: '為了這 9 筆，有多少筆被讀進來又丟掉？點出拿來換算的那個數字。',
    ok: (h) => h.kind === 'removed',
    near: (h) => (h.kind === 'filter' ? '這是條件本身；被它丟掉幾筆印在下一行。' : ''),
    hint: '在 Filter 的下一行。' },
  { plan: 'before', q: '點一個**規劃器估計**出來的數字（不是執行時量到的）。',
    ok: (h) => ['cost', 'est-rows', 'width'].includes(h.kind),
    near: (h) => (['act-rows', 'actual-time', 'loops'].includes(h.kind) ? '這在第二組括號裡，是實際量到的。估計在哪一組括號？' : ''),
    hint: '節點那一行有兩組括號，第一組是估計。' },
  { plan: 'after', q: '建索引後，哪個數字告訴你這次只讀了幾個**資料表**頁面？',
    ok: (h) => h.kind === 'heap-blocks',
    near: (h) => (h.kind === 'buffers' ? '很接近：Buffers 是總頁數，也算進了索引的頁面。找專指資料表的那一個。' : ''),
    hint: 'Bitmap Heap Scan 底下，名字裡有 Heap 的那一行。' },
];

const PLAN_DEFS = [
  { id: 'explain', label: '只用 EXPLAIN', desc: '只用 `EXPLAIN`：查詢**不執行**，只有規劃器的估計。' },
  { id: 'before', label: '建索引前', desc: '`EXPLAIN ANALYZE`，還沒有索引：三個行程把整張表掃一遍。' },
  { id: 'after', label: '建索引後', desc: '`EXPLAIN ANALYZE`，執行 `CREATE INDEX ON orders (customer_id)` 之後。' },
];
const MODES = [
  { id: 'tour', label: '導覽', desc: '照建議的閱讀順序一個一個看。用「下一個」前進，也可以直接點任何上色的片段。' },
  { id: 'free', label: '自由點', desc: '點任何上色的片段看說明。切換上面的計畫時會停在同一種欄位，方便對照前後。' },
  { id: 'quiz', label: '找找看', desc: '依題目在計畫裡點出答案。顏色會先關掉，免得洩漏答案。' },
];

// ───────────────────────────── 掛載 ─────────────────────────────

export async function mount(el, ctx) {
  const { h, inlineMd } = ctx.lib;
  const style = h('style', {}, CSS);
  const root = h('div', { class: 'pa' });
  el.append(style, root);
  const cleanup = () => { style.remove(); root.remove(); };

  // 讀實跑紀錄：只用 EXPLAIN 的那一步；開場紀錄裡第一個與最後一個有 Execution Time 的步驟
  const [only, opening] = await Promise.all([ctx.runs('explain-only'), ctx.runs('opening')]);
  const okStep = (s) => s && typeof s.output === 'string' && /QUERY PLAN/.test(s.output);
  const src = {};
  const oSteps = (only && only.steps) || [];
  const ei = oSteps.findIndex(okStep);
  if (ei >= 0) src.explain = { step: oSteps[ei], file: 'explain-only.json', no: ei + 1 };
  const steps = (opening && opening.steps) || [];
  const an = steps.map((s, i) => [s, i]).filter(([s]) => okStep(s) && /Execution Time:/.test(s.output));
  if (an.length) src.before = { step: an[0][0], file: 'opening.json', no: an[0][1] + 1 };
  if (an.length > 1) src.after = { step: an[an.length - 1][0], file: 'opening.json', no: an[an.length - 1][1] + 1 };

  const plans = {};
  for (const [id, s] of Object.entries(src)) {
    const p = parsePlan(planText(s.step.output));
    if (!p.hotspots.length) continue;
    plans[id] = Object.assign(p, { sql: sqlOf(s.step.cmd), file: s.file, no: s.no });
  }
  const defs = PLAN_DEFS.filter((d) => plans[d.id]);
  if (!defs.length) {
    root.append(h('p', { class: 'pa-desc' }, '讀不到實跑紀錄裡的查詢計畫（runs/opening.json、runs/explain-only.json）。'));
    return cleanup;
  }
  const tours = Object.fromEntries(defs.map((d) => [d.id, tourOf(plans[d.id], TOURS[d.id])]));
  const quiz = QUIZ.filter((q) => plans[q.plan]);

  // 狀態
  let planId = ctx.state.get('plan', 'before');
  if (!plans[planId]) planId = defs[Math.min(1, defs.length - 1)].id;
  let mode = ctx.state.get('mode', 'tour');
  if (!MODES.some((m) => m.id === mode) || (mode === 'quiz' && !quiz.length)) mode = 'tour';
  // 自動換行：讀者切換過就照他的選擇；否則寬的版面預設換行（整份計畫一眼看完），窄的版面預設不換行（框內橫向捲動）
  const savedWrap = ctx.state.get('wrap', null);
  let wrap = typeof savedWrap === 'boolean' ? savedWrap : (el.clientWidth || 0) >= 560;
  let sel = -1; // 目前選取的熱點索引
  let tourAt = 0;
  const lastPick = { kind: 'exec-time', role: 'any' };
  const qs = { at: 0, score: 0, tries: 0, done: false, solved: false, answered: [] };

  // ── 介面骨架
  const planBtns = defs.map((d) => h('button', { type: 'button', class: 'pa-chip', 'aria-pressed': 'false', 'data-plan': d.id }, d.label));
  const modeBtns = MODES.filter((m) => m.id !== 'quiz' || quiz.length).map((m) => h('button', { type: 'button', class: 'pa-chip', 'aria-pressed': 'false', 'data-mode': m.id }, m.label));
  const planGroup = h('div', { class: 'pa-group', role: 'group', 'aria-label': '選擇計畫' }, h('span', { class: 'pa-group__label', 'aria-hidden': 'true' }, '計畫'), ...planBtns);
  const modeGroup = h('div', { class: 'pa-group', role: 'group', 'aria-label': '選擇模式' }, h('span', { class: 'pa-group__label', 'aria-hidden': 'true' }, '模式'), ...modeBtns);
  const desc = h('p', { class: 'pa-desc' });

  const legend = h('ul', { class: 'pa-legend', 'aria-label': '顏色代表的意思' },
    ...['node', 'est', 'act', 'cond', 'io', 'time'].map((k) => h('li', { class: `pa-c-${k}` }, h('i', { 'aria-hidden': 'true' }), h('span', {}, CATS[k]))));
  const quizNote = h('span', {}, '找找看：顏色已關閉');
  const wrapBtn = h('button', { type: 'button', class: 'pa-tbtn', 'aria-pressed': String(wrap) }, '自動換行');
  const sqlEl = h('p', { class: 'pa-sql' });
  const linesBox = h('div', { class: 'pa-lines' });
  const code = h('div', { class: 'pa-code', role: 'group', 'aria-label': '查詢計畫：Tab 或方向鍵在可點的片段之間移動，Enter 看說明' }, linesBox);
  const srcEl = h('p', { class: 'pa-src' });
  const term = h('div', { class: 'pa-term' }, h('div', { class: 'pa-thead' }, legend, quizNote, wrapBtn), sqlEl, code, srcEl);

  // 說明面板
  const prevBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '← 上一個');
  const nextBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary' }, '下一個 →');
  const countEl = h('span', { class: 'pa-count' });
  const nav = h('div', { class: 'pa-nav' }, prevBtn, countEl, nextBtn);
  const leadEl = h('p', { class: 'pa-lead' });
  const catEl = h('span', { class: 'pa-cat' });
  const tokEl = h('code', { class: 'pa-tok' });
  const titleEl = h('p', { class: 'pa-title' });
  const ctxEl = h('p', { class: 'pa-ctx' });
  const whatEl = h('dd', {});
  const howEl = h('dd', {});
  const nowEl = h('dd', { class: 'pa-now' });
  const explainBox = h('div', { class: 'pa-explain', 'aria-live': 'polite' },
    h('div', { class: 'pa-head' }, catEl, tokEl), titleEl, ctxEl,
    h('dl', { class: 'pa-dl' }, h('dt', {}, '這是什麼'), whatEl, h('dt', {}, '怎麼讀'), howEl, h('dt', {}, '這一次'), nowEl));
  const emptyHint = h('p', { class: 'pa-hint' }, '點計畫裡任何一個上色的片段，這裡會說明它。');

  // 找找看
  const qTop = h('p', { class: 'pa-qtop' });
  const qText = h('p', { class: 'pa-q' });
  const qFb = h('p', { class: 'pa-fb', 'aria-live': 'polite' });
  const showBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '看答案');
  const qNext = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary' }, '下一題 →');
  const qAgain = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '重新開始');
  const quizBox = h('div', { class: 'pa-quiz' }, qTop, qText, qFb, h('div', { class: 'pa-qbtns' }, showBtn, qNext, qAgain));

  const panel = h('div', { class: 'pa-panel' }, nav, leadEl, quizBox, emptyHint, explainBox);
  root.append(h('div', { class: 'pa-bar' }, planGroup, modeGroup), desc, h('div', { class: 'pa-main' }, term, panel));

  let btns = []; // 目前計畫的熱點按鈕
  let lineEls = [];

  // ── 繪製
  function renderPlan() {
    const p = plans[planId];
    btns = [];
    lineEls = p.lines.map((ln, li) => {
      // 行號只在「自動換行」時顯示，讓讀者分得出哪些是被折下來的同一行
      // 括號和緊鄰的熱點包在一起（pa-nb），換行時「(」「)」才不會單獨落在行尾、行首
      const lc = h('span', { class: 'pa-lc' });
      let last = null; // 最後放進去的熱點（或包著它的 pa-nb）
      let open = false; // 下一個熱點前面要補「(」
      ln.segs.forEach((sg, k) => {
        if (typeof sg === 'string') {
          let t = sg;
          if (last && t.startsWith(')')) {
            if (last.tagName === 'BUTTON') { const w = h('span', { class: 'pa-nb' }); last.replaceWith(w); w.append(last); last = w; }
            last.append(')');
            t = t.slice(1);
          }
          if (typeof ln.segs[k + 1] === 'number' && t.endsWith('(')) { t = t.slice(0, -1); open = true; }
          if (t) { lc.append(t); last = null; }
          return;
        }
        const hs = p.hotspots[sg];
        const b = h('button', { type: 'button', class: `pa-hs pa-c-${hs.cat}${hs.kind === 'arrow' ? ' pa-hs--arrow' : ''}`, 'aria-pressed': 'false', 'data-i': hs.i }, hs.text);
        btns[hs.i] = b;
        if (open) { last = h('span', { class: 'pa-nb' }, '(', b); open = false; } else last = b;
        lc.append(last);
      });
      if (!ln.text) lc.append(' ');
      return h('div', { class: 'pa-line', style: { '--hang': ln.hang }, 'data-line': li }, h('span', { class: 'pa-ln', 'aria-hidden': 'true' }, String(li + 1)), lc);
    });
    linesBox.replaceChildren(...lineEls);
    const sql = p.sql.split('\n');
    sqlEl.replaceChildren(h('b', {}, 'shop=# '), sql[0], ...sql.slice(1).map((l) => ['\n', h('b', {}, 'shop-# '), l]).flat());
    srcEl.textContent = `實跑紀錄：runs/${p.file} 第 ${p.no} 步（postgres:18-alpine，PostgreSQL 18.7）・可點的片段 ${p.hotspots.length} 個`;
    code.scrollLeft = 0;
  }

  function markSelected() {
    const p = plans[planId];
    const hs = sel >= 0 ? p.hotspots[sel] : null;
    btns.forEach((b, i) => b && b.setAttribute('aria-pressed', String(i === sel)));
    const n = hs && hs.node;
    lineEls.forEach((d, li) => d.classList.toggle('is-node', !!n && li >= n.line && li <= n.lastLine && mode !== 'quiz'));
  }

  // 熱點在程式碼框裡看不到時，橫向捲過去（不捲動整個頁面）
  function revealH(i) {
    const b = btns[i];
    if (!b) return;
    const box = code.getBoundingClientRect();
    const r = b.getBoundingClientRect();
    if (r.left < box.left + 8) code.scrollLeft -= box.left + 24 - r.left;
    else if (r.right > box.right - 8) code.scrollLeft += r.right - box.right + 24;
  }

  function renderExplain() {
    const p = plans[planId];
    const hs = sel >= 0 ? p.hotspots[sel] : null;
    emptyHint.hidden = !!hs || mode === 'quiz';
    explainBox.hidden = !hs || (mode === 'quiz' && !qs.solved);
    if (!hs) return;
    const ex = explainHotspot(hs, p, plans, planId);
    catEl.className = `pa-cat pa-cat--${ex.cat}`;
    catEl.textContent = CATS[ex.cat] || '';
    tokEl.textContent = hs.text;
    titleEl.innerHTML = inlineMd(ex.title);
    ctxEl.textContent = ex.ctx;
    whatEl.innerHTML = inlineMd(ex.what);
    howEl.innerHTML = inlineMd(ex.how);
    nowEl.innerHTML = inlineMd(ex.now || '—');
  }

  function renderTourNav() {
    const t = tours[planId];
    const on = mode === 'tour' && t.length > 0;
    nav.hidden = !on;
    leadEl.hidden = !on;
    if (!on) return;
    const k = t.findIndex((x) => x.i === sel);
    if (k >= 0) tourAt = k;
    countEl.textContent = k >= 0 ? `導覽 ${k + 1}／${t.length}` : `導覽（${t.length} 步）`;
    leadEl.textContent = k >= 0 ? t[k].lead : '這個片段不在導覽順序裡。按「下一個」回到導覽。';
    prevBtn.disabled = k <= 0;
    nextBtn.disabled = k >= t.length - 1;
    nextBtn.textContent = k >= t.length - 1 ? '導覽結束' : '下一個 →';
  }

  function select(i, opts = {}) {
    const p = plans[planId];
    if (i < 0 || i >= p.hotspots.length) return;
    sel = i;
    const hs = p.hotspots[i];
    lastPick.kind = hs.kind;
    lastPick.role = hs.node && hs.node === p.root ? 'root' : hs.node && hs.node === leaf(p) ? 'leaf' : 'any';
    markSelected();
    renderExplain();
    renderTourNav();
    revealH(i);
    if (opts.focus && btns[i]) btns[i].focus({ preventScroll: true });
    if (opts.showPanel) ensurePanelVisible();
  }

  // 窄螢幕（說明在計畫下方）點了熱點之後，說明面板在畫面外就捲過去
  function ensurePanelVisible() {
    const r = panel.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    if (r.top > vh - 120) panel.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  // ── 找找看
  function quizRender() {
    const q = quiz[qs.at];
    if (qs.done) {
      qTop.replaceChildren(h('span', {}, '找找看完成'), h('span', {}, '第一次就點對 ', h('b', {}, `${qs.score}／${quiz.length}`)));
      qText.textContent = qs.score === quiz.length ? '全部第一次就點對。這些欄位你已經認得了。' : `第一次就點對 ${qs.score} 題。答錯的題目，回到「導覽」再看一次那個欄位的說明。`;
      qFb.textContent = '';
      qFb.className = 'pa-fb';
      showBtn.hidden = true;
      qNext.hidden = true;
      qAgain.hidden = false;
      return;
    }
    qTop.replaceChildren(h('span', {}, `第 ${qs.at + 1}／${quiz.length} 題・${PLAN_DEFS.find((d) => d.id === q.plan).label}的計畫`), h('span', {}, '第一次就點對 ', h('b', {}, String(qs.score))));
    qText.innerHTML = inlineMd(q.q);
    showBtn.hidden = qs.solved || qs.tries === 0;
    qNext.hidden = !qs.solved;
    qNext.textContent = qs.at >= quiz.length - 1 ? '看結果' : '下一題 →';
    qAgain.hidden = true;
  }

  function quizStart(at) {
    qs.at = at;
    qs.tries = 0;
    qs.solved = false;
    if (planId !== quiz[at].plan) { planId = quiz[at].plan; renderPlan(); markPlanBtns(); }
    sel = -1;
    btns.forEach((b) => b && b.classList.remove('is-right', 'is-wrong'));
    markSelected();
    qFb.textContent = '';
    qFb.className = 'pa-fb';
    renderExplain();
    quizRender();
  }

  function quizAnswer(i) {
    const q = quiz[qs.at];
    const p = plans[planId];
    const hs = p.hotspots[i];
    if (qs.solved || qs.done) { select(i, { showPanel: true }); return; }
    if (q.ok(hs)) {
      if (qs.tries === 0) qs.score += 1;
      qs.solved = true;
      btns[i].classList.add('is-right');
      select(i);
      const ex = explainHotspot(hs, p, plans, planId);
      qFb.className = 'pa-fb is-ok';
      qFb.innerHTML = inlineMd(`答對了：${c(hs.text)}。${ex.title.replace(/^.*?：/, '')}——完整說明在下面。`);
      quizRender();
      qNext.focus({ preventScroll: true });
      ensurePanelVisible();
    } else {
      qs.tries += 1;
      btns[i].classList.add('is-wrong');
      const near = q.near(hs);
      qFb.className = 'pa-fb is-bad';
      qFb.innerHTML = inlineMd(`不是這個。你點的是 ${c(hs.text)}：${near || `${SHORT[hs.kind] || ''}。`}${qs.tries >= 2 ? ` 提示：${q.hint}` : ''}`);
      quizRender();
      ensurePanelVisible();
    }
  }

  function quizShow() {
    const q = quiz[qs.at];
    const p = plans[planId];
    const hs = p.hotspots.find((x) => q.ok(x));
    if (!hs) return;
    qs.solved = true;
    qs.tries = Math.max(1, qs.tries);
    btns[hs.i].classList.add('is-right');
    select(hs.i);
    const ex = explainHotspot(hs, p, plans, planId);
    qFb.className = 'pa-fb is-info';
    qFb.innerHTML = inlineMd(`答案是 ${c(hs.text)}：${ex.title.replace(/^.*?：/, '')}。完整說明在下面。`);
    quizRender();
    qNext.focus({ preventScroll: true });
  }

  // ── 模式與計畫切換
  function markPlanBtns() {
    planBtns.forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.plan === planId));
      b.setAttribute('aria-disabled', String(mode === 'quiz'));
    });
  }

  function applyMode() {
    root.classList.toggle('is-quiz', mode === 'quiz');
    root.classList.toggle('is-wrap', wrap);
    modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    const m = MODES.find((x) => x.id === mode);
    const d = PLAN_DEFS.find((x) => x.id === planId);
    desc.innerHTML = inlineMd(`${d.desc}${m.desc}`);
    legend.hidden = mode === 'quiz';
    quizNote.hidden = mode !== 'quiz';
    quizBox.hidden = mode !== 'quiz';
    markPlanBtns();
  }

  function pickSameKind() {
    const p = plans[planId];
    const target = lastPick.role === 'root' ? p.root : lastPick.role === 'leaf' ? leaf(p) : null;
    const hs = p.hotspots.find((x) => x.kind === lastPick.kind && (!target || x.node === target))
      || p.hotspots.find((x) => x.kind === lastPick.kind) || p.hotspots[0];
    return hs.i;
  }

  function setPlan(id) {
    if (mode === 'quiz' || !plans[id] || id === planId) return;
    planId = id;
    ctx.state.set('plan', id);
    renderPlan();
    applyMode();
    if (mode === 'tour') { tourAt = 0; select(tours[planId][0] ? tours[planId][0].i : 0); }
    else select(pickSameKind());
  }

  function setMode(id) {
    if (id === mode) return;
    mode = id;
    ctx.state.set('mode', id);
    btns.forEach((b) => b && b.classList.remove('is-right', 'is-wrong'));
    if (mode === 'quiz') {
      qs.score = 0; qs.done = false;
      applyMode();
      quizStart(0);
      return;
    }
    applyMode();
    if (mode === 'tour') {
      const t = tours[planId];
      const k = t.findIndex((x) => x.i === sel);
      select(k >= 0 ? t[k].i : (t[0] ? t[0].i : 0));
    } else {
      if (sel < 0) select(pickSameKind()); else select(sel);
    }
  }

  // ── 事件
  planBtns.forEach((b) => b.addEventListener('click', () => setPlan(b.dataset.plan), { signal: ctx.signal }));
  modeBtns.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode), { signal: ctx.signal }));
  wrapBtn.addEventListener('click', () => {
    wrap = !wrap;
    ctx.state.set('wrap', wrap);
    wrapBtn.setAttribute('aria-pressed', String(wrap));
    root.classList.toggle('is-wrap', wrap);
    if (sel >= 0) revealH(sel);
  }, { signal: ctx.signal });
  prevBtn.addEventListener('click', () => { const t = tours[planId]; if (tourAt > 0) select(t[tourAt - 1].i); }, { signal: ctx.signal });
  nextBtn.addEventListener('click', () => {
    const t = tours[planId];
    const k = t.findIndex((x) => x.i === sel);
    const to = k < 0 ? 0 : k + 1;
    if (to < t.length) select(t[to].i);
  }, { signal: ctx.signal });
  linesBox.addEventListener('click', (e) => {
    const b = e.target.closest('.pa-hs');
    if (!b) return;
    const i = Number(b.dataset.i);
    if (mode === 'quiz') quizAnswer(i);
    else select(i, { showPanel: true });
  }, { signal: ctx.signal });
  // 方向鍵在熱點之間移動焦點（Tab 也可以），Home／End 到頭尾
  linesBox.addEventListener('keydown', (e) => {
    const b = e.target.closest('.pa-hs');
    if (!b) return;
    const i = Number(b.dataset.i);
    const last = btns.length - 1;
    const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: last }[e.key];
    if (to == null) return;
    e.preventDefault();
    const j = Math.max(0, Math.min(last, to));
    if (btns[j]) { btns[j].focus({ preventScroll: true }); revealH(j); }
  }, { signal: ctx.signal });
  showBtn.addEventListener('click', quizShow, { signal: ctx.signal });
  qNext.addEventListener('click', () => {
    if (qs.at >= quiz.length - 1) { qs.done = true; sel = -1; markSelected(); renderExplain(); quizRender(); qAgain.focus({ preventScroll: true }); }
    else quizStart(qs.at + 1);
  }, { signal: ctx.signal });
  qAgain.addEventListener('click', () => { qs.score = 0; qs.done = false; quizStart(0); }, { signal: ctx.signal });

  // ── 初始
  renderPlan();
  applyMode();
  if (mode === 'quiz') quizStart(0);
  else if (mode === 'tour') select(tours[planId][0] ? tours[planId][0].i : 0);
  else select(pickSameKind());

  return cleanup;
}
