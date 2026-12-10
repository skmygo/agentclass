// 複合索引的排序視覺化：36 筆真實的索引項目 (customer_id, created_at)，取自 runs/sample.json。
// 讀者切換欄位順序 (customer_id, created_at) ⇄ (created_at, customer_id)、選查詢條件，
// 看索引要讀哪一段（連續的一段、兩段，還是從頭掃到尾）、哪些項目符合、要不要排序；
// 下方附上同一個條件在真機（orders 50 萬筆）上的 EXPLAIN 摘要，取自 runs/widget-plans.json。
// 掃描的模擬（simulate）與計畫的解析（parsePlan）都是下方匯出的純函式。

const CSS = `
.ci { display: grid; gap: .8rem; padding: .9rem 1rem 1rem; }
.ci p, .ci ul, .ci ol, .ci dl, .ci dd { margin: 0; }
.ci-lead { font-size: .88rem; line-height: 1.65; color: var(--ac-fg-muted); }
.ci-lead strong { color: var(--ac-fg); }
.ci-h { font-size: .75rem; font-weight: 700; letter-spacing: .04em; color: var(--ac-fg-muted); }
.ci-ctl { display: grid; gap: .35rem; }
.ci-row { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem; }
.ci-row__label { min-width: 4.6rem; font-size: .8rem; color: var(--ac-fg-muted); }
.ci-opt { min-height: 36px; padding: .3rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: 999px;
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .84rem; line-height: 1.35; cursor: pointer; text-align: left; }
.ci-opt:hover { border-color: var(--ac-accent); }
.ci-opt:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.ci-opt[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); }
.ci-opt code { font-family: var(--ac-font-mono); font-size: .92em; background: none; padding: 0; color: inherit; }
.ci-order .ci-opt { font-family: var(--ac-font-mono); font-size: .82rem; border-radius: var(--ac-radius-sm); }
.ci-sql { padding: .45rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-code-bg); color: var(--ac-code-fg);
  font-family: var(--ac-font-mono); font-size: .8rem; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.ci-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .4rem; }
.ci-stat { display: grid; gap: .1rem; align-content: start; min-width: 0; padding: .4rem .6rem; border: 1px solid var(--ac-border);
  border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.ci-stat dt { font-size: .75rem; color: var(--ac-fg-muted); }
.ci-stat dd { font-size: .95rem; font-weight: 700; color: var(--ac-fg); overflow-wrap: anywhere; }
.ci-stat dd small { font-size: .78rem; font-weight: 400; color: var(--ac-fg-muted); }
.ci-stat.is-good { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.ci-stat.is-bad { border-color: var(--ac-warn); background: var(--ac-warn-soft); }
.ci-pages { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .55rem; counter-reset: ci-page; }
.ci-page { position: relative; min-width: 0; padding: .3rem .35rem .35rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.ci-page__h { display: flex; justify-content: space-between; padding: 0 .2rem .2rem; font-size: .75rem; color: var(--ac-fg-muted); }
.ci-page__h span:last-child { font-family: var(--ac-font-mono); }
.ci-list { list-style: none; padding: 0; display: grid; gap: 3px; }
.ci-e { position: relative; display: flex; align-items: center; gap: .35rem; min-height: 30px; padding: 0 .35rem;
  border: 1px solid transparent; border-radius: 4px; background: var(--ac-bg); font-size: .8rem; line-height: 1.2;
  transition: opacity .2s, background-color .2s, border-color .2s; }
.ci-e > * { flex: none; }
.ci-cust { order: 1; min-width: 2.9rem; padding: .1rem .3rem; border-left: 3px solid var(--ci-c); border-radius: 2px;
  background: color-mix(in srgb, var(--ci-c) 16%, transparent); font-family: var(--ac-font-mono); font-weight: 600; text-align: right; color: var(--ac-fg); }
.ci-time { order: 2; font-family: var(--ac-font-mono); color: var(--ac-fg); white-space: nowrap; }
.ci-time .ci-hm { color: var(--ac-fg-muted); }
.ci-tc .ci-time { order: 1; }
.ci-tc .ci-cust { order: 2; }
.ci-mark { order: 4; margin-left: auto; display: flex; align-items: center; gap: .2rem; font-size: .75rem; }
.ci-ord { min-width: 1.4rem; padding: 0 .2rem; border-radius: 999px; background: var(--ac-accent); color: var(--ac-accent-fg);
  font-family: var(--ac-font-mono); font-size: .72rem; line-height: 1.35; text-align: center; visibility: hidden; }
.ci-ok { width: 1rem; color: var(--ac-ok); font-weight: 700; text-align: center; visibility: hidden; }
.ci-c0 { --ci-c: var(--ac-border-strong); }
.ci-c1 { --ci-c: var(--ac-cat-1); }
.ci-c2 { --ci-c: var(--ac-cat-2); }
.ci-c3 { --ci-c: var(--ac-cat-3); }
.ci-e.is-skip { opacity: .45; }
.ci-e.is-read { background: var(--ac-accent-soft); border-color: color-mix(in srgb, var(--ac-accent) 45%, transparent); }
.ci-e.is-read .ci-ord { visibility: visible; }
.ci-e.is-match .ci-ok { visibility: visible; }
.ci-e.is-match .ci-time { font-weight: 600; }
.ci-e.is-result { box-shadow: inset 0 0 0 2px var(--ac-ok); }
.ci-e.is-cur { box-shadow: 0 0 0 2px var(--ac-accent); z-index: 1; }
.ci-e.is-moving { z-index: 2; }
.ci-legend { display: flex; flex-wrap: wrap; gap: .3rem .9rem; font-size: .78rem; color: var(--ac-fg-muted); }
.ci-legend span { display: inline-flex; align-items: center; gap: .3rem; }
.ci-sw { display: inline-block; width: .9rem; height: .9rem; border-radius: 3px; border: 1px solid var(--ac-border-strong); background: var(--ac-bg); }
.ci-sw.is-read { background: var(--ac-accent-soft); border-color: var(--ac-accent); }
.ci-sw.is-result { box-shadow: inset 0 0 0 2px var(--ac-ok); }
.ci-sw.is-skip { opacity: .45; }
.ci-verdict { display: grid; gap: .3rem; padding: .6rem .8rem; border-left: 3px solid var(--ac-accent);
  border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-accent-soft); }
.ci-verdict__how { font-size: .8rem; font-weight: 700; color: var(--ac-accent); }
.ci-verdict__text { font-size: .93rem; line-height: 1.7; color: var(--ac-fg); }
.ci-verdict code, .ci-real code { font-family: var(--ac-font-mono); font-size: .88em; overflow-wrap: anywhere; }
.ci-play { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
.ci-play__status { font-size: .82rem; color: var(--ac-fg-muted); }
.ci-real { display: grid; gap: .35rem; padding: .6rem .75rem; border: 1px solid var(--ac-border); border-top-width: 3px; border-top-color: var(--ac-info);
  border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.ci-real__line { font-size: .88rem; line-height: 1.65; overflow-wrap: anywhere; }
.ci-real__facts { display: flex; flex-wrap: wrap; gap: .3rem .5rem; font-size: .82rem; }
.ci-real__facts span { padding: .05rem .45rem; border-radius: 999px; background: var(--ac-surface-2); color: var(--ac-fg); }
.ci-real details summary { min-height: 36px; display: flex; align-items: center; cursor: pointer; font-size: .82rem; color: var(--ac-accent); }
.ci-real details summary:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; border-radius: 3px; }
.ci-real pre { margin: .2rem 0 0; max-height: 18rem; overflow: auto; padding: .5rem .6rem; border-radius: var(--ac-radius-sm);
  background: var(--ac-term-bg); color: var(--ac-term-fg); font-family: var(--ac-font-mono); font-size: .75rem; line-height: 1.5; }
@media (prefers-reduced-motion: reduce) { .ci-e { transition: none; } }
.ci-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@container (max-width: 640px) {
  .ci-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ci-pages { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .45rem; }
}
@container (max-width: 460px) {
  .ci { padding: .75rem .65rem .85rem; }
  .ci-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .3rem; }
  .ci-row__label { grid-column: 1 / -1; min-width: 0; }
  .ci-opt { padding: .3rem .5rem; font-size: .78rem; border-radius: var(--ac-radius-sm); }
  .ci-order .ci-opt { font-size: .74rem; }
  .ci-e { gap: .25rem; padding: 0 .25rem; font-size: .78rem; }
  .ci-cust { min-width: 2.6rem; padding: .1rem .2rem; }
  .ci-hm { display: none; }
  .ci-page { padding: .25rem .25rem .3rem; }
}
`;

const MONTH = ['2025-06-01', '2025-07-01'];
const PER_PAGE = 6;

// 查詢條件：where 是 SQL 的 WHERE 之後的部分；cid 是 customer_id 的等值／IN 清單；range 是 created_at 的 [起, 迄)；limit 代表 ORDER BY created_at DESC LIMIT n
export const QUERIES = [
  { id: 'c3', group: 'filter', label: '`customer_id = 3`', where: 'customer_id = 3', cid: [3] },
  { id: 'jun', group: 'filter', label: '`created_at` 在 6 月', where: "created_at >= '2025-06-01' AND created_at < '2025-07-01'", range: MONTH },
  { id: 'c3jun', group: 'filter', label: '`customer_id = 3` 且 6 月', where: "customer_id = 3 AND created_at >= '2025-06-01' AND created_at < '2025-07-01'", cid: [3], range: MONTH },
  { id: 'in', group: 'filter', label: '`customer_id IN (3, 4242)`', where: 'customer_id IN (3, 4242)', cid: [3, 4242] },
  { id: 'c3top', group: 'sort', label: '`customer_id = 3` 最新 5 筆', where: 'customer_id = 3 ORDER BY created_at DESC LIMIT 5', cid: [3], limit: 5 },
  { id: 'c4242top', group: 'sort', label: '`customer_id = 4242` 最新 5 筆', where: 'customer_id = 4242 ORDER BY created_at DESC LIMIT 5', cid: [4242], limit: 5 },
  { id: 'intop', group: 'sort', label: '`IN (3, 4242)` 最新 5 筆', where: 'customer_id IN (3, 4242) ORDER BY created_at DESC LIMIT 5', cid: [3, 4242], limit: 5 },
];
export const ORDERS = {
  ct: { label: '(customer_id, created_at)', create: 'CREATE INDEX ON orders (customer_id, created_at)' },
  tc: { label: '(created_at, customer_id)', create: 'CREATE INDEX ON orders (created_at, customer_id)' },
};
export const querySql = (q) => `SELECT * FROM orders WHERE ${q.where};`;

/** 解析 sample.json 的 psql 表格輸出：[{ c, key, date, hm, id }]，key 是可直接比較大小的時間字串 */
export function parseSample(output) {
  const out = [];
  for (const line of String(output ?? '').split('\n')) {
    const m = /^\s*(\d+)\s*\|\s*(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}):(\d{2})(?:\.(\d+))?\+00\s*\|\s*(\d+)\s*$/.exec(line);
    if (!m) continue;
    const frac = (m[5] || '').padEnd(6, '0');
    out.push({ c: Number(m[1]), date: m[2], hm: m[3], key: `${m[2]} ${m[3]}:${m[4]}.${frac}`, id: Number(m[6]) });
  }
  return out;
}

/** 依索引的欄位順序排序（不改原陣列） */
export function sortFor(entries, order) {
  const byTime = (a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  return [...entries].sort(order === 'ct'
    ? (a, b) => a.c - b.c || byTime(a, b) || a.id - b.id
    : (a, b) => byTime(a, b) || a.c - b.c || a.id - b.id);
}

/**
 * 模擬 B-tree 在排好序的項目上怎麼讀：
 * - 第一欄有等值條件（或 IN 的每個值）→ 每個值各找一次起點，讀一段連續範圍；第二欄的條件再把範圍縮小。
 * - 第一欄只有範圍條件 → 讀那一段連續範圍，第二欄的條件只能在範圍裡逐筆檢查。
 * - 第一欄沒有條件 → 從頭掃到尾。
 * - ORDER BY created_at DESC LIMIT n：讀出來的順序就是時間順序時，從尾端倒著讀、湊滿 n 筆就停；否則全部讀完再排序。
 * 回傳 { read: [位置…依讀取順序], matched, result, segments, full, backward, sort, stoppedEarly }
 */
export function simulate(list, order, q) {
  const inRange = (e) => !q.range || (e.key >= q.range[0] && e.key < q.range[1]);
  const okCid = (e) => !q.cid || q.cid.includes(e.c);
  const isMatch = (e) => inRange(e) && okCid(e);
  const n = list.length;
  let ranges = [];
  let full = false;
  if (order === 'ct' && q.cid) {
    for (const v of [...q.cid].sort((a, b) => a - b)) {
      const idx = [];
      list.forEach((e, i) => { if (e.c === v && inRange(e)) idx.push(i); });
      if (idx.length) ranges.push([idx[0], idx[idx.length - 1]]);
    }
  } else if (order === 'tc' && q.range) {
    const idx = [];
    list.forEach((e, i) => { if (inRange(e)) idx.push(i); });
    if (idx.length) ranges.push([idx[0], idx[idx.length - 1]]);
  } else if (n) {
    full = true;
    ranges = [[0, n - 1]];
  }
  const timeOrdered = order === 'tc' || (Array.isArray(q.cid) && q.cid.length === 1);
  const read = [];
  const matched = [];
  let result = [];
  let sort = false;
  let backward = false;
  let stoppedEarly = false;
  if (q.limit && timeOrdered) {
    backward = true;
    outer: for (const [a, b] of [...ranges].reverse()) {
      for (let i = b; i >= a; i--) {
        read.push(i);
        if (isMatch(list[i])) {
          matched.push(i);
          if (matched.length === q.limit) { stoppedEarly = i > a; break outer; }
        }
      }
    }
    result = matched.slice();
  } else {
    for (const [a, b] of ranges) for (let i = a; i <= b; i++) { read.push(i); if (isMatch(list[i])) matched.push(i); }
    if (q.limit) {
      sort = true;
      result = [...matched].sort((x, y) => (list[y].key > list[x].key ? 1 : -1)).slice(0, q.limit);
    } else result = matched.slice();
  }
  return { read, matched, result, segments: ranges.length, full, backward, sort, stoppedEarly };
}

/** 一句白話結論（inlineMd）：依欄位順序與條件，數字取自 simulate 的結果 */
export function verdict(order, q, s, total) {
  const N = s.read.length;
  const M = s.matched.length;
  const R = s.result.length;
  const T = {
    ct: {
      c3: `customer_id 在前：所有顧客 3 的項目擠在一起，同一位顧客裡再依時間排好。從這一段的第一筆往下讀，**連續的 ${N} 筆**全部符合，讀完就停。`,
      jun: `created_at 是第二欄：6 月的項目分散在每一位顧客底下，沒有一段範圍可以只讀它們，只能**從頭掃到尾**（${N} 筆裡挑出 ${M} 筆）。電話簿只知道名字、不知道姓，就是這種情況。`,
      c3jun: `等值條件 \`customer_id = 3\` 先把範圍縮到顧客 3；同一位顧客裡依時間排好，6 月是其中**連續的一小段**：讀 ${N} 筆、${M} 筆全部符合，一筆都沒有浪費。`,
      in: `IN 的每個值各找一次起點：顧客 3 一段、顧客 4242 一段，**${s.segments} 段連續範圍**共讀 ${N} 筆。真機的 EXPLAIN 會寫 \`Index Searches: ${s.segments}\`。`,
      c3top: `顧客 3 的項目已經依時間排好：跳到這一段的尾端，**倒著讀 ${N} 筆就停**，不用排序。`,
      c4242top: `跳到顧客 4242 那一段的尾端倒著讀；這一段只有 ${N} 筆，讀完就停，回傳 ${R} 筆，不用排序。`,
      intop: `兩段各自依時間排好，但兩段**合起來**不是依時間排的：要把兩段的 ${N} 筆全部取出，**排序**後才知道最新的 ${R} 筆是哪些。`,
    },
    tc: {
      c3: `created_at 在前：項目先依時間排，顧客 3 的項目散在整個索引裡。沒有一段範圍可以只讀它們，只能**從頭掃到尾**（${N} 筆裡挑出 ${M} 筆）。`,
      jun: `created_at 在前：6 月的項目是**連續的一段**，從 6 月 1 日的第一筆讀到 6 月最後一筆，${N} 筆全部符合。`,
      c3jun: `範圍條件的 created_at 在前：只能先讀**整個 6 月**（${N} 筆），再在索引裡逐筆檢查 \`customer_id = 3\`，留下 ${M} 筆。第二欄只能拿來過濾，不能把範圍縮小。`,
      in: `customer_id 是第二欄，兩位顧客的項目都散在各處，只能**從頭掃到尾**（${N} 筆裡挑出 ${M} 筆）。`,
      c3top: `索引依時間排，從尾端倒著讀就是新到舊，也不用排序；但沿路要跳過別的顧客，**讀了 ${N} 筆**才湊滿 ${M} 筆。顧客 3 的訂單多，很快就湊滿。`,
      c4242top: `一樣從尾端倒著讀，但顧客 4242 的訂單很少：**讀完整個索引**（${N} 筆）也只找到 ${M} 筆。LIMIT 能不能提早停，要看符合的項目有多密。`,
      intop: `索引本來就依時間排：倒著讀，遇到顧客 3 或 4242 就收下，讀 ${N} 筆就湊滿 ${R} 筆，**不用排序**。這個條件反而是 created_at 在前比較省。`,
    },
  };
  const how = s.full && !s.backward ? `從頭掃到尾：${total} 筆全讀`
    : s.full && s.backward ? (s.stoppedEarly ? '從尾端倒著讀，湊滿就停' : '從尾端倒著讀到開頭')
      : s.backward ? '跳到這一段的尾端，倒著讀'
        : s.segments >= 1 ? `${s.segments} 段連續範圍${N > M ? '，段內逐筆過濾' : ''}` : '沒有符合的範圍';
  return { how, text: (T[order] && T[order][q.id]) || `讀了 ${N} 筆、符合 ${M} 筆。` };
}

/** 從 EXPLAIN ANALYZE 的輸出抽出摘要：節點鏈、用到的索引、Index Searches、最上層的 Buffers、Sort Method、Execution Time */
export function parsePlan(output) {
  const lines = String(output ?? '').split('\n');
  const nodes = [];
  let index = '';
  let searches = null;
  let buffers = null;
  let sortMethod = '';
  let exec = null;
  let inPlanning = false;
  for (const l of lines) {
    if (/^\s*Planning:/.test(l)) inPlanning = true;
    const node = /^\s*(?:->\s+)?(.+?)\s+\(actual /.exec(l);
    if (node && !inPlanning) {
      const full = node[1];
      const u = / using (\S+)/.exec(full) || /^Bitmap Index Scan on (\S+)/.exec(full);
      if (u && !index) index = u[1];
      nodes.push(full.replace(/ using \S+/, '').replace(/ on \S+$/, ''));
      continue;
    }
    let m;
    if (searches == null && (m = /Index Searches: (\d+)/.exec(l))) searches = Number(m[1]);
    if (buffers == null && !inPlanning && (m = /^\s*Buffers: shared (.*)$/.exec(l))) {
      const hit = /hit=(\d+)/.exec(m[1]);
      const rd = /read=(\d+)/.exec(m[1]);
      buffers = (hit ? Number(hit[1]) : 0) + (rd ? Number(rd[1]) : 0);
    }
    if (!sortMethod && (m = /Sort Method: (.+?)\s{2,}/.exec(l))) sortMethod = m[1];
    if ((m = /Execution Time: ([\d.]+) ms/.exec(l))) exec = m[1];
  }
  return { nodes, index, searches, buffers, sortMethod, exec, usesIndex: nodes.some((n) => /Index/.test(n)) };
}

/** widget-plans.json → { ct: { 查詢 id: step }, tc: {…} }：依 CREATE INDEX 追蹤目前的索引，依 SQL 字串比對查詢 */
export function mapPlans(run) {
  const map = { ct: {}, tc: {} };
  const norm = (s) => String(s ?? '').replace(/\s+/g, ' ');
  let cur = null;
  for (const st of Array.isArray(run?.steps) ? run.steps : []) {
    const cmd = norm(st.cmd);
    for (const [k, o] of Object.entries(ORDERS)) if (cmd.includes(o.create)) cur = k;
    if (!cur || !/EXPLAIN/.test(cmd)) continue;
    const q = QUERIES.find((x) => cmd.includes(querySql(x)));
    if (q && typeof st.output === 'string') map[cur][q.id] = st;
  }
  return map;
}

const CUST_COLOR = { 3: 1, 4: 2, 4242: 3 };

export async function mount(el, ctx) {
  const { h, inlineMd } = ctx.lib;
  const style = h('style', {}, CSS);
  const wrap = h('div', { class: 'ci' });
  el.append(style, wrap);
  const timers = new Set(); // 播放用的計時器
  let flipTimer = 0; // 排序動畫結束後的清理
  const clearTimers = () => { timers.forEach((t) => clearTimeout(t)); timers.clear(); };
  const cleanup = () => { clearTimers(); clearTimeout(flipTimer); wrap.remove(); style.remove(); };
  ctx.signal.addEventListener('abort', () => { clearTimers(); clearTimeout(flipTimer); });

  const sample = await ctx.runs('sample');
  const entries = parseSample(sample?.steps?.[0]?.output);
  if (entries.length < 6) {
    wrap.append(h('p', { class: 'ci-lead' }, '讀不到實跑紀錄裡的索引項目（runs/sample.json），無法顯示這個互動。'));
    return cleanup;
  }
  let plans = { ct: {}, tc: {} };
  try { plans = mapPlans(await ctx.runs('widget-plans')); } catch { /* 沒有真機計畫時只顯示模擬 */ }

  const saved = ctx.state.get('sel', {});
  let order = saved.order === 'tc' ? 'tc' : 'ct';
  let qid = QUERIES.some((x) => x.id === saved.q) ? saved.q : 'c3';
  let playing = false;

  // ── 控制項
  const orderBtns = {};
  const orderRow = h('div', { class: 'ci-row ci-order', role: 'group', 'aria-label': '索引的欄位順序' },
    h('span', { class: 'ci-row__label' }, '欄位順序'),
    ...Object.entries(ORDERS).map(([k, o]) => {
      const b = h('button', { type: 'button', class: 'ci-opt', 'aria-pressed': 'false' }, o.label);
      b.addEventListener('click', () => setOrder(k), { signal: ctx.signal });
      orderBtns[k] = b;
      return b;
    }));
  const qBtns = {};
  const qRow = (group, label) => h('div', { class: 'ci-row', role: 'group', 'aria-label': `查詢條件：${label}` },
    h('span', { class: 'ci-row__label' }, label),
    ...QUERIES.filter((x) => x.group === group).map((x) => {
      const b = h('button', { type: 'button', class: 'ci-opt', 'aria-pressed': 'false', html: inlineMd(x.label) });
      b.addEventListener('click', () => setQuery(x.id), { signal: ctx.signal });
      qBtns[x.id] = b;
      return b;
    }));
  const sqlBox = h('div', { class: 'ci-sql' });

  // ── 統計
  const stat = (label) => {
    const dd = h('dd', {});
    const box = h('div', { class: 'ci-stat' }, h('dt', {}, label), dd);
    return { box, dd };
  };
  const stRead = stat('索引讀了');
  const stMatch = stat('符合條件');
  const stHow = stat('怎麼讀');
  const stSort = stat('排序');
  const stats = h('dl', { class: 'ci-stats' }, stRead.box, stMatch.box, stHow.box, stSort.box);

  // ── 葉頁面與項目（同一批元素在換順序時搬動位置，做排序動畫）
  const items = new Map(entries.map((e) => {
    const time = h('span', { class: 'ci-time' }, e.date.slice(5), h('span', { class: 'ci-hm' }, ` ${e.hm}`));
    const cust = h('span', { class: `ci-cust ci-c${CUST_COLOR[e.c] || 0}` }, String(e.c));
    const ord = h('span', { class: 'ci-ord', 'aria-hidden': 'true' });
    const ok = h('span', { class: 'ci-ok', 'aria-hidden': 'true' }, '✓');
    const sr = h('span', { class: 'ci-sr' });
    const li = h('li', { class: 'ci-e' }, cust, time, h('span', { class: 'ci-mark' }, ord, ok), sr);
    return [e, { li, ord, sr }];
  }));
  const pageCount = Math.ceil(entries.length / PER_PAGE);
  const pages = Array.from({ length: pageCount }, (_, i) => {
    const list = h('ul', { class: 'ci-list' });
    const li = h('li', { class: 'ci-page', 'aria-label': `葉頁面 ${i + 1}` },
      h('div', { class: 'ci-page__h', 'aria-hidden': 'true' }, h('span', {}, `葉頁面 ${i + 1}`), h('span', {}, i < pageCount - 1 ? '→' : '')),
      list);
    return { li, list };
  });
  const pageWrap = h('ol', { class: 'ci-pages', 'aria-label': '索引的葉頁面（依索引順序，由左到右、由上到下）' }, ...pages.map((p) => p.li));
  const legend = h('p', { class: 'ci-legend' },
    h('span', {}, h('i', { class: 'ci-sw is-read' }), '索引讀到的項目（數字是讀取順序）'),
    h('span', {}, h('b', { style: { color: 'var(--ac-ok)' } }, '✓'), '符合條件'),
    h('span', {}, h('i', { class: 'ci-sw is-result' }), 'LIMIT 回傳的項目'),
    h('span', {}, h('i', { class: 'ci-sw is-skip' }), '沒讀到'));

  // ── 結論、播放、真機計畫
  const vHow = h('p', { class: 'ci-verdict__how' });
  const vText = h('p', { class: 'ci-verdict__text' });
  const verdictBox = h('div', { class: 'ci-verdict', 'aria-live': 'polite' }, vHow, vText);
  const playBtn = h('button', { type: 'button', class: 'ac-btn' }, '▶ 逐筆看讀取順序');
  const playStatus = h('span', { class: 'ci-play__status' });
  const playRow = h('div', { class: 'ci-play' }, playBtn, playStatus);
  const real = h('div', { class: 'ci-real' });

  wrap.append(
    h('p', { class: 'ci-lead', html: inlineMd('像電話簿：先依**姓**排，同姓再依**名**排。知道姓，翻到那一段就好；只知道名，得整本翻完。下面是從真實的 orders 抽出的 36 筆索引項目，每格是一個葉頁面（真實的頁面一頁放幾百個項目）。') }),
    h('div', { class: 'ci-ctl' }, orderRow, qRow('filter', '篩選'), qRow('sort', '排序＋LIMIT'), sqlBox),
    stats, pageWrap, legend, verdictBox, playRow, real);

  let list = [];
  let sim = null;

  // 把項目放進對應的頁面；animate 時用 FLIP 讓項目從舊位置滑到新位置
  function layout(animate) {
    const before = animate ? new Map([...items.values()].map((it) => [it.li, it.li.getBoundingClientRect()])) : null;
    list = sortFor(entries, order);
    pageWrap.classList.toggle('ci-tc', order === 'tc');
    pages.forEach((p, i) => p.list.replaceChildren(...list.slice(i * PER_PAGE, (i + 1) * PER_PAGE).map((e) => items.get(e).li)));
    if (!before) return;
    for (const it of items.values()) {
      const a = before.get(it.li);
      const b = it.li.getBoundingClientRect();
      const dx = a.left - b.left;
      const dy = a.top - b.top;
      if (!dx && !dy) continue;
      it.li.classList.add('is-moving');
      it.li.style.transition = 'none';
      it.li.style.transform = `translate(${dx}px, ${dy}px)`;
    }
    void pageWrap.offsetWidth;
    for (const it of items.values()) {
      if (!it.li.classList.contains('is-moving')) continue;
      it.li.style.transition = 'transform .55s var(--ac-ease, ease)';
      it.li.style.transform = '';
    }
    clearTimeout(flipTimer);
    flipTimer = setTimeout(() => {
      for (const it of items.values()) { it.li.classList.remove('is-moving'); it.li.style.transition = ''; it.li.style.transform = ''; }
    }, 650);
  }

  // 依模擬結果標示項目；upto 是播放時讀到第幾筆（預設全部）
  function paint(upto = Infinity) {
    const q = QUERIES.find((x) => x.id === qid);
    const readPos = new Map(sim.read.map((pos, k) => [pos, k]));
    const matched = new Set(sim.matched);
    const result = new Set(sim.result);
    const done = upto >= sim.read.length;
    let nRead = 0;
    let nMatch = 0;
    list.forEach((e, pos) => {
      const it = items.get(e);
      const k = readPos.get(pos);
      const read = k != null && k < upto;
      const match = read && matched.has(pos);
      const res = done && q.limit && result.has(pos);
      if (read) nRead++;
      if (match) nMatch++;
      it.li.classList.toggle('is-read', read);
      it.li.classList.toggle('is-skip', !read && done);
      it.li.classList.toggle('is-match', match);
      it.li.classList.toggle('is-result', Boolean(res));
      it.li.classList.toggle('is-cur', !done && k === upto - 1);
      it.ord.textContent = read ? String(k + 1) : '';
      it.sr.textContent = `（${read ? `第 ${k + 1} 個讀到` : done ? '沒讀到' : '還沒讀'}${match ? '，符合' : ''}${res ? '，回傳' : ''}）`;
    });
    stRead.dd.replaceChildren(String(nRead), h('small', {}, ` / ${entries.length} 筆`));
    stMatch.dd.replaceChildren(String(nMatch), h('small', {}, ' 筆'));
    stRead.box.className = `ci-stat ${done ? (sim.read.length <= sim.matched.length + 2 ? 'is-good' : sim.read.length >= entries.length ? 'is-bad' : '') : ''}`;
  }

  function renderStatic() {
    const q = QUERIES.find((x) => x.id === qid);
    sim = simulate(list, order, q);
    const v = verdict(order, q, sim, entries.length);
    sqlBox.textContent = querySql(q);
    stHow.dd.textContent = v.how;
    const filtered = !sim.full && !sim.backward && sim.read.length > sim.matched.length;
    stHow.box.className = `ci-stat ${sim.full && !sim.stoppedEarly ? 'is-bad' : filtered ? '' : 'is-good'}`;
    stSort.dd.replaceChildren(...(q.limit
      ? [sim.sort ? '要排序' : '不用排序', h('small', {}, sim.sort ? `（全部取出後取前 ${q.limit} 筆）` : '（照索引順序讀）')]
      : ['—', h('small', {}, '（沒有 ORDER BY）')]));
    stSort.box.className = `ci-stat ${q.limit ? (sim.sort ? 'is-bad' : 'is-good') : ''}`;
    vHow.textContent = `${ORDERS[order].label}・${v.how}`;
    vText.innerHTML = inlineMd(v.text);
    renderReal(q);
    paint();
  }

  function renderReal(q) {
    const st = plans[order] && plans[order][q.id];
    if (!st) { real.hidden = true; return; }
    real.hidden = false;
    const p = parsePlan(st.output);
    const facts = [];
    if (p.searches != null) facts.push(`Index Searches: ${p.searches}`);
    if (p.buffers != null) facts.push(`Buffers ${p.buffers.toLocaleString('en-US')} 頁`);
    if (p.sortMethod) facts.push(`Sort Method: ${p.sortMethod}`);
    if (p.exec) facts.push(`${p.exec} ms（單次）`);
    const pre = h('pre', {}, st.output.replace(/\s+$/, ''));
    real.replaceChildren(
      h('p', { class: 'ci-h' }, '真機上的計畫（orders 50 萬筆，只有這一個索引）'),
      h('p', { class: 'ci-real__line', html: inlineMd(`\`${p.nodes.join(' → ')}\`${p.usesIndex ? (p.index ? `，用 \`${p.index}\`` : '') : '：規劃器**沒有用這個索引**，整張表讀一遍'}`) }),
      h('p', { class: 'ci-real__facts' }, ...facts.map((f) => h('span', {}, f))),
      h('details', {}, h('summary', {}, '看完整的 EXPLAIN ANALYZE 輸出'), pre));
  }

  function stop(finish = true) {
    clearTimers();
    playing = false;
    playBtn.textContent = '▶ 逐筆看讀取順序';
    playStatus.textContent = '';
    if (finish && sim) paint();
  }

  function play() {
    if (playing) { stop(); return; }
    playing = true;
    playBtn.textContent = '■ 停止';
    const total = sim.read.length;
    const delay = Math.max(110, Math.min(380, Math.round(4200 / Math.max(total, 1))));
    let k = 0;
    const tick = () => {
      k++;
      paint(k);
      playStatus.textContent = `讀到第 ${k} 筆（共 ${total} 筆）`;
      if (k >= total) {
        const t = setTimeout(() => { timers.delete(t); stop(); playStatus.textContent = sim.sort ? `讀完 ${total} 筆，排序後取前 ${sim.result.length} 筆。` : `讀完 ${total} 筆。`; }, delay);
        timers.add(t);
        return;
      }
      const t = setTimeout(() => { timers.delete(t); tick(); }, delay);
      timers.add(t);
    };
    paint(0);
    tick();
  }
  playBtn.addEventListener('click', play, { signal: ctx.signal });

  function syncButtons() {
    for (const [k, b] of Object.entries(orderBtns)) b.setAttribute('aria-pressed', String(k === order));
    for (const [k, b] of Object.entries(qBtns)) b.setAttribute('aria-pressed', String(k === qid));
  }

  function setOrder(k) {
    if (k === order) return;
    stop(false);
    order = k;
    ctx.state.set('sel', { order, q: qid });
    syncButtons();
    layout(!ctx.reducedMotion);
    renderStatic();
  }
  function setQuery(id) {
    if (id === qid) return;
    stop(false);
    qid = id;
    ctx.state.set('sel', { order, q: qid });
    syncButtons();
    renderStatic();
  }

  syncButtons();
  layout(false);
  renderStatic();
  return cleanup;
}
