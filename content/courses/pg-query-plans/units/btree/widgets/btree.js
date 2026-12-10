// B-tree 查找逐步動畫：一棵每頁最多 4 個鍵的 B+tree（PostgreSQL 的 B-tree 也是資料都在葉頁、葉頁左右相連）。
// 三種模式：查一筆、查範圍、插入（葉頁滿了就分裂，分隔鍵往上推，必要時一路推到根）。
// 每一步是一個「畫面」：樹的快照＋要標亮的東西＋說明；上一步／下一步／播放就是在畫面之間切換。
// 樹的結構改變（分裂）時節點會滑到新位置；讀者偏好減少動態效果時直接切換。
// 真實 orders 的對照數字（Buffers）從 runs/lookup.json 讀，和頁面上的實跑紀錄一致。

const CAP = 4;            // 每頁最多幾個鍵
const KMIN = 1;
const KMAX = 99;
const MAX_KEYS = 50;      // 插入上限，避免樹大到看不清
const PER_HEAP = 3;       // 資料表每頁放幾筆
const CW = 19;            // 一格寬
const NH = 26;            // 節點高
const PAD = 10;

// 初始的樹：[頁號, 鍵, 子頁]；沒有子頁的是葉頁。頁號照 PostgreSQL 由下往上建索引時配置頁面的順序。
const INIT = [
  [9, [42], [3, 8]],
  [3, [11, 21, 29, 38], [1, 2, 4, 5, 6]],
  [8, [53], [7, 10]],
  [1, [2, 5, 8]], [2, [11, 13, 16, 18]], [4, [21, 24, 26, 27]], [5, [29, 31, 34, 36]],
  [6, [38, 40, 41]], [7, [42, 45, 47, 50]], [10, [53, 56, 59]],
];

// 「快轉」：從初始的樹插入這 18 筆後，根頁剛好有 4 個鍵；再插入 FF_LAST 會讓分裂一路推到根，樹長成 4 層
const FF = [1, 28, 37, 9, 4, 30, 35, 33, 20, 17, 3, 12, 25, 7, 22, 6, 15, 14];
const FF_LAST = 32;

const MODES = [
  { id: 'lookup', label: '查一筆' },
  { id: 'range', label: '查範圍' },
  { id: 'insert', label: '插入' },
];
const CHIPS = {
  lookup: [['34', '34'], ['42', '42'], ['44', '44'], ['56', '56']],
  range: [['25–40', '25-40'], ['40–45', '40-45'], ['37–39', '37-39'], ['50–99', '50-99']],
  insert: [['6', '6'], ['48', '48'], ['15', '15'], ['61', '61']],
};

const CSS = `
.bt { display: grid; gap: .7rem; padding: .9rem; font-size: .92rem; }
.bt button:focus-visible, .bt input:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.bt-modes { display: flex; flex-wrap: wrap; gap: .35rem; }
.bt-modes button { min-height: 36px; padding: .3rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: 999px;
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .88rem; cursor: pointer; }
.bt-modes button[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); font-weight: 700; }
.bt-form { display: flex; flex-wrap: wrap; align-items: center; gap: .45rem .5rem; }
.bt-form label { display: inline-flex; align-items: center; gap: .35rem; color: var(--ac-fg-muted); font-size: .86rem; }
.bt-form input { width: 4.2em; min-height: 36px; padding: .2rem .45rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font-family: var(--ac-font-mono); font-size: .95rem; text-align: center; }
.bt-form input[aria-invalid="true"] { border-color: var(--ac-danger); }
.bt-form .ac-btn { min-height: 36px; }
.bt-chips { display: inline-flex; flex-wrap: wrap; align-items: center; gap: .3rem; color: var(--ac-fg-muted); font-size: .82rem; }
.bt-chips .ac-btn { min-height: 36px; min-width: 2.6rem; padding: .2rem .55rem; font-family: var(--ac-font-mono); font-size: .85rem; }
.bt-chips .bt-ff { font-family: var(--ac-font-sans); }
.bt-msg { margin: 0; min-height: 1.4em; font-size: .85rem; color: var(--ac-fg-muted); line-height: 1.6; }
.bt-msg.is-err { color: var(--ac-danger); font-weight: 600; }
.bt-stage { margin: 0 -.9rem; overflow-x: auto; overflow-y: hidden; border-block: 1px solid var(--ac-border); background: var(--ac-bg); }
.bt-stage .bt-svg { display: block; max-width: none; height: auto; margin: 0 auto; font-family: var(--ac-font-sans); }
.bt-svg .n-box { fill: var(--ac-bg-elev); stroke: var(--ac-border-strong); stroke-width: 1.2; }
.bt-svg .n-cell { fill: var(--ac-surface); }
.bt-svg .n-cell.is-empty { fill: transparent; }
.bt-svg .n-sep { stroke: var(--ac-border); stroke-width: 1; }
.bt-svg .n-key { font-family: var(--ac-font-mono); font-size: 13px; fill: var(--ac-fg); text-anchor: middle; dominant-baseline: central; }
.bt-svg .n-lbl { font-size: 12px; fill: var(--ac-fg-muted); }
.bt-svg .is-seen .n-box { stroke: var(--ac-accent); stroke-width: 1.6; }
.bt-svg .is-cur .n-box { stroke: var(--ac-accent); stroke-width: 3; }
.bt-svg .is-cur .n-lbl, .bt-svg .n-lbl.is-cur { fill: var(--ac-accent); font-weight: 700; }
.bt-svg .is-fresh .n-box { stroke: var(--ac-cat-5); stroke-width: 3; }
.bt-svg .is-over .n-box { stroke: var(--ac-danger); stroke-width: 3; }
.bt-svg .c-cmp { fill: var(--ac-info-soft); stroke: var(--ac-info); stroke-width: 1.4; }
.bt-svg .c-hit { fill: var(--ac-ok-soft); stroke: var(--ac-ok); stroke-width: 1.8; }
.bt-svg .c-stop { fill: var(--ac-warn-soft); stroke: var(--ac-warn); stroke-width: 1.8; }
.bt-svg .c-new, .bt-svg .c-up { fill: color-mix(in srgb, var(--ac-cat-5) 20%, transparent); stroke: var(--ac-cat-5); stroke-width: 1.8; }
.bt-svg .c-over { fill: var(--ac-danger-soft); stroke: var(--ac-danger); stroke-width: 1.8; }
.bt-svg .k-strong { font-weight: 700; }
.bt-svg .e { fill: none; stroke: var(--ac-border-strong); stroke-width: 1.3; }
.bt-svg .e.is-on { stroke: var(--ac-accent); stroke-width: 2.8; }
.bt-svg .ptr { fill: var(--ac-accent); }
.bt-svg .ch { fill: none; stroke: var(--ac-fg-subtle); stroke-width: 1.3; }
.bt-svg .ch.is-on { stroke: var(--ac-ok); stroke-width: 2.6; }
.bt-svg .ah { fill: var(--ac-fg-subtle); }
.bt-svg .ah.is-on { fill: var(--ac-ok); }
.bt-svg .meta-box { fill: var(--ac-surface); stroke: var(--ac-border-strong); stroke-dasharray: 4 3; }
.bt-svg .meta.is-on .meta-box { stroke: var(--ac-accent); stroke-width: 2.2; stroke-dasharray: none; fill: var(--ac-accent-soft); }
.bt-svg .meta.is-fresh .meta-box { stroke: var(--ac-cat-5); stroke-width: 2.2; stroke-dasharray: none; }
.bt-svg .meta-t { font-size: 12px; fill: var(--ac-fg-muted); }
.bt-svg .meta-v { font-family: var(--ac-font-mono); font-size: 12px; fill: var(--ac-fg); }
.bt-svg .meta-e { fill: none; stroke: var(--ac-fg-subtle); stroke-width: 1.2; stroke-dasharray: 3 3; }
.bt-svg .tid-l { stroke: var(--ac-ok); stroke-width: 1.4; stroke-dasharray: 3 2; }
.bt-svg .tid-b { fill: var(--ac-ok-soft); stroke: var(--ac-ok); stroke-width: 1.2; }
.bt-svg .tid-t { font-family: var(--ac-font-mono); font-size: 12px; fill: var(--ac-fg); text-anchor: middle; dominant-baseline: central; }
.bt-svg .tid-i { font-family: var(--ac-font-mono); font-size: 12px; fill: var(--ac-ok); font-weight: 700; dominant-baseline: central; }
.bt-svg .probe { fill: var(--ac-accent); stroke: var(--ac-bg); stroke-width: 2; }
.bt-heap { display: grid; gap: .3rem; }
.bt-heap-h { margin: 0; font-size: .8rem; color: var(--ac-fg-muted); }
.bt-heap-pages { display: flex; flex-wrap: wrap; gap: .3rem; }
.bt-hp { display: grid; gap: .15rem; padding: .15rem .25rem .25rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.bt-hp.is-hi { border-color: var(--ac-ok); box-shadow: inset 0 0 0 1px var(--ac-ok); }
.bt-hp-l { font-size: .75rem; color: var(--ac-fg-muted); text-align: center; line-height: 1.2; }
.bt-hp-rows { display: flex; gap: 1px; }
.bt-hp-s { width: 1.15rem; height: 1.3rem; display: inline-flex; align-items: center; justify-content: center; border-radius: 3px;
  background: var(--ac-surface); color: var(--ac-fg); font-family: var(--ac-font-mono); font-size: .75rem; }
.bt-hp-s.is-free { background: transparent; border: 1px dashed var(--ac-border); }
.bt-hp-s.is-hit { background: var(--ac-ok-soft); font-weight: 700; outline: 1.5px solid var(--ac-ok); }
.bt-hp-s.is-new { background: color-mix(in srgb, var(--ac-cat-5) 20%, transparent); font-weight: 700; outline: 1.5px solid var(--ac-cat-5); }
.bt-say { margin: 0; padding: .6rem .8rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft);
  border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.75; min-height: 4.2em; }
.bt-say.is-done { border-left-color: var(--ac-ok); background: var(--ac-ok-soft); }
.bt-say.is-warn { border-left-color: var(--ac-warn); background: var(--ac-warn-soft); }
.bt-say-n { display: block; font-size: .78rem; font-weight: 700; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.bt-say code, .bt-log code, .bt-real code { font-family: var(--ac-font-mono); font-size: .88em; }
.bt-ctrl { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.bt-ctrl .ac-btn { min-height: 36px; }
.bt-ctrl .bt-sp { flex: 1; }
.bt-cmp { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; }
.bt-box { display: grid; gap: .1rem; align-content: start; padding: .5rem .7rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.bt-box-h { font-size: .78rem; color: var(--ac-fg-muted); font-weight: 600; }
.bt-big { font-size: 1.35rem; font-variant-numeric: tabular-nums; line-height: 1.3; }
.bt-box.is-idx .bt-big { color: var(--ac-accent); }
.bt-box-s { font-size: .8rem; color: var(--ac-fg-muted); }
.bt-hint { margin: -.3rem 0 0; font-size: .8rem; color: var(--ac-fg-muted); }
.bt-real, .bt-stat { margin: 0; font-size: .8rem; color: var(--ac-fg-muted); line-height: 1.6; }
.bt-log { margin: 0; padding-left: 1.4rem; font-size: .82rem; line-height: 1.65; color: var(--ac-fg-muted); }
.bt-log li.is-now { color: var(--ac-fg); font-weight: 600; }
@container (max-width: 520px) {
  .bt { padding: .7rem; }
  .bt-stage { margin: 0 -.7rem; }
  .bt-cmp { grid-template-columns: 1fr; }
  .bt-big { font-size: 1.15rem; }
}
`;

// ---------- 樹的資料結構與操作（純函式，不碰 DOM） ----------

function initTree() {
  const nodes = {};
  for (const [page, keys, kids] of INIT) {
    nodes[page] = kids ? { page, keys: [...keys], kids: [...kids] } : { page, keys: [...keys], leaf: true };
  }
  const t = { root: 9, nodes, next: 11, heap: [], tid: {} };
  for (const k of leafOrder(t).flatMap((p) => t.nodes[p].keys)) heapAppend(t, k);
  return t;
}

const clone = (t) => JSON.parse(JSON.stringify(t));

function heapAppend(t, k) {
  let blk = t.heap.length - 1;
  if (blk < 0 || t.heap[blk].length >= PER_HEAP) { t.heap.push([]); blk += 1; }
  t.heap[blk].push(k);
  t.tid[k] = [blk, t.heap[blk].length];
  return t.tid[k];
}

function leafOrder(t) {
  const out = [];
  const walk = (p) => { const n = t.nodes[p]; if (n.leaf) out.push(p); else n.kids.forEach(walk); };
  walk(t.root);
  return out;
}

function height(t) {
  let h = 1;
  let n = t.nodes[t.root];
  while (!n.leaf) { h += 1; n = t.nodes[n.kids[0]]; }
  return h;
}

function levelLists(t) {
  const rows = [];
  const walk = (p, d) => { (rows[d] ||= []).push(p); const n = t.nodes[p]; if (!n.leaf) n.kids.forEach((c) => walk(c, d + 1)); };
  walk(t.root, 0);
  return rows;
}

function parentOf(t, page) {
  for (const n of Object.values(t.nodes)) if (!n.leaf && n.kids.includes(page)) return n.page;
  return null;
}

function rightNeighbor(t, page) {
  for (const row of levelLists(t)) {
    const i = row.indexOf(page);
    if (i >= 0) return row[i + 1] ?? null;
  }
  return null;
}

const keyCount = (t) => Object.keys(t.tid).length;
const upper = (keys, k) => { let i = 0; while (i < keys.length && keys[i] <= k) i += 1; return i; };   // 有幾個鍵 ≤ k
const lower = (keys, k) => { let i = 0; while (i < keys.length && keys[i] < k) i += 1; return i; };    // 第一個 ≥ k 的位置

function addChild(t, parent, left, right, sep) {
  const p = t.nodes[parent];
  const j = p.kids.indexOf(left);
  p.kids.splice(j + 1, 0, right);
  p.keys.splice(j, 0, sep);
}

const tidText = (tid) => `(${tid[0]},${tid[1]})`;
const role = (t, p) => (p === t.root ? '根頁' : t.nodes[p].leaf ? '葉頁' : '內部頁');
const list = (a) => a.join('、');

function cmpText(keys, i, k) {
  if (i === 0) return `${k} < ${keys[0]}`;
  if (i === keys.length) return `${k} ≥ ${keys[i - 1]}`;
  return `${keys[i - 1]} ≤ ${k} < ${keys[i]}`;
}

// ---------- 產生每一步的畫面 ----------

function makeFrames(t0) {
  const F = [];
  const blank = {
    tree: t0, cur: null, seen: [], edges: [], chains: [], ptr: null, cells: {}, marks: {}, over: null, fresh: [], meta: null,
    ctid: null, heapHi: [], heapHit: [], heapNew: null, idxRead: 0, heapRead: 0, idxWrite: [], heapWrite: 0,
    text: '', log: '', move: null, from: null, tone: '',
  };
  const push = (patch) => {
    const prev = F[F.length - 1] || blank;
    const f = {
      ...prev, cells: {}, ptr: null, move: null, from: null, over: null, fresh: [], meta: null, ctid: prev.ctid, tone: '',
      ...patch,
    };
    F.push(f);
    return f;
  };
  return { F, push };
}

function descend(t, k, push, verb) {
  let page = t.root;
  const seen = [];
  const edges = [];
  let idxRead = 0;
  let prev = null;
  while (!t.nodes[page].leaf) {
    const n = t.nodes[page];
    const i = upper(n.keys, k);
    const child = n.kids[i];
    const cells = { [page]: {} };
    if (i > 0) cells[page][i - 1] = 'cmp';
    if (i < n.keys.length) cells[page][i] = 'cmp';
    seen.push(page);
    idxRead += 1;
    const edgesNow = [...edges, [page, child]];
    push({
      cur: page, seen: [...seen], edges: edgesNow, ptr: { page, idx: i }, cells, idxRead,
      move: prev ? { kind: 'edge', from: prev, to: page } : null,
      text: `讀${role(t, page)}（頁 ${page}）：${cmpText(n.keys, i, k)}，所以 ${k} ${verb}第 ${i + 1} 個子頁那一支 → 往下讀頁 ${child}。`,
      log: `${role(t, page)} ${page}：${cmpText(n.keys, i, k)} → 第 ${i + 1} 個子頁（頁 ${child}）`,
    });
    edges.push([page, child]);
    prev = page;
    page = child;
  }
  return { leaf: page, seen, edges, idxRead, prev };
}

function genLookup(t, k) {
  const { F, push } = makeFrames(t);
  const H = height(t);
  push({
    meta: 'on',
    text: `要找訂單 <strong>${k}</strong>。先猜猜看：要讀幾頁才拿得到這筆資料？根頁在哪裡記在 meta 頁（頁 0）：根是頁 ${t.root}。PostgreSQL 會把它快取在記憶體，不算一次讀取。按「下一步」從根頁開始。`,
    log: '',
  });
  const d = descend(t, k, push, '在');
  const leaf = t.nodes[d.leaf];
  const seen = [...d.seen, d.leaf];
  const idxRead = d.idxRead + 1;
  const j = leaf.keys.indexOf(k);
  const move = { kind: 'edge', from: d.prev, to: d.leaf };
  if (j >= 0) {
    const tid = t.tid[k];
    push({
      cur: d.leaf, seen, edges: d.edges, idxRead, move, cells: { [d.leaf]: { [j]: 'hit' } },
      ctid: { page: d.leaf, idx: j, tid },
      text: `讀葉頁（頁 ${d.leaf}）：在這頁的鍵裡找到 ${k}，是第 ${j + 1} 個項目。葉頁的項目除了鍵，還記著這筆資料在資料表的位置 <code>ctid ${tidText(tid)}</code>：第 ${tid[0]} 頁的第 ${tid[1]} 筆。`,
      log: `葉頁 ${d.leaf}：找到 ${k} → ctid ${tidText(tid)}`,
    });
    const total = idxRead + 1;
    const buf = H === 3 ? `——就是 EXPLAIN 裡的 <code>Buffers: shared hit=4</code>。` : `。樹有 ${H} 層，所以索引讀 ${H} 頁。`;
    push({
      cur: null, seen, heapRead: 1, heapHi: [tid[0]], heapHit: [k], tone: 'done',
      text: `讀資料表頁 ${tid[0]}，取出第 ${tid[1]} 筆，查找完成。共讀 ${total} 頁：索引 ${idxRead} 頁＋資料表 1 頁${buf}`,
      log: `資料表頁 ${tid[0]}：取出第 ${tid[1]} 筆（共 ${total} 頁）`,
    });
  } else {
    const i = lower(leaf.keys, k);
    const cells = { [d.leaf]: {} };
    if (i > 0) cells[d.leaf][i - 1] = 'cmp';
    if (i < leaf.keys.length) cells[d.leaf][i] = 'cmp';
    let where;
    if (i === 0) where = `${k} 比這頁最小的 ${leaf.keys[0]} 還小`;
    else if (i === leaf.keys.length) where = `${k} 比這頁最大的 ${leaf.keys[i - 1]} 還大${leafOrder(t).at(-1) === d.leaf ? '，而這已經是最右邊的葉頁' : '，又比右邊葉頁的第一個鍵小'}`;
    else where = `${k} 應該排在 ${leaf.keys[i - 1]} 和 ${leaf.keys[i]} 之間，但那裡沒有它`;
    push({
      cur: d.leaf, seen, edges: d.edges, idxRead, move, cells, tone: 'warn',
      text: `讀葉頁（頁 ${d.leaf}）：${where} → <strong>訂單 ${k} 不存在</strong>。查找到此結束，不必讀資料表：共讀 ${idxRead} 頁，全是索引頁。`,
      log: `葉頁 ${d.leaf}：沒有 ${k}，結束（共 ${idxRead} 頁）`,
    });
  }
  return F;
}

function genRange(t, lo, hi) {
  const { F, push } = makeFrames(t);
  push({
    meta: 'on',
    text: `要找編號 <strong>${lo}～${hi}</strong> 的訂單（<code>WHERE id BETWEEN ${lo} AND ${hi}</code>）。先像查一筆那樣，找到 ${lo} 該在的葉頁；之後沿著葉頁之間的鏈結往右讀。先猜：會讀幾個葉頁？`,
    log: '',
  });
  const d = descend(t, lo, push, '在');
  const order = leafOrder(t);
  let li = order.indexOf(d.leaf);
  const seen = [...d.seen];
  const chains = [];
  const marks = {};
  const hits = [];
  let idxRead = d.idxRead;
  let first = true;
  let move = { kind: 'edge', from: d.prev, to: d.leaf };
  for (;;) {
    const page = order[li];
    const n = t.nodes[page];
    seen.push(page);
    idxRead += 1;
    const start = first ? lower(n.keys, lo) : 0;
    const got = [];
    let stop = -1;
    for (let j = start; j < n.keys.length; j++) {
      if (n.keys[j] > hi) { stop = j; break; }
      got.push(n.keys[j]);
      (marks[page] ||= {})[j] = 'hit';
    }
    hits.push(...got);
    const nextPage = order[li + 1] ?? null;
    const cells = stop >= 0 ? { [page]: { [stop]: 'stop' } } : {};
    const head = first ? `讀葉頁（頁 ${page}）：` : `沿著鏈結讀右邊的葉頁（頁 ${page}），不必回到上一層：`;
    let body = '';
    if (first && start === n.keys.length) body = `這頁沒有 ≥ ${lo} 的鍵。`;
    else if (got.length) body = `${first ? `從第一個 ≥ ${lo} 的鍵開始，` : ''}${list(got)} ${got.length > 1 ? '都' : ''}在範圍內，收下。`;
    else if (first && stop >= 0) body = `第一個 ≥ ${lo} 的鍵是 ${n.keys[stop]}，`;
    let tail;
    if (stop >= 0) tail = `${got.length || !first ? `遇到 ${n.keys[stop]}，` : ''}已經 > ${hi}，後面的鍵只會更大，<strong>停止</strong>。`;
    else if (nextPage == null) tail = '這已經是最右邊的葉頁，<strong>結束</strong>。';
    else tail = `${got.length ? '這頁讀完了，' : ''}下一步沿鏈結到頁 ${nextPage}。`;
    const ended = stop >= 0 || nextPage == null;
    push({
      cur: page, seen: [...seen], edges: d.edges, chains: [...chains], marks: clone(marks), cells, idxRead, move,
      text: head + body + tail,
      log: `${first ? '' : '→ 鏈結到'}葉頁 ${page}：${got.length ? `${list(got)} 符合` : '沒有符合的'}${stop >= 0 ? `；${n.keys[stop]} > ${hi}，停止` : nextPage == null ? '；最後一頁，結束' : ''}`,
    });
    first = false;
    if (ended) break;
    chains.push([page, nextPage]);
    move = { kind: 'chain', from: page, to: nextPage };
    li += 1;
  }
  const blks = [...new Set(hits.map((k) => t.tid[k][0]))];
  const leafN = seen.length - d.seen.length;
  if (hits.length) {
    const total = idxRead + blks.length;
    push({
      cur: null, heapRead: blks.length, heapHi: blks, heapHit: hits, tone: 'done',
      text: `索引讀了 ${idxRead} 頁（往下 ${d.idxRead} 頁＋葉頁 ${leafN} 頁），找到 ${hits.length} 筆；再到資料表讀這些資料所在的頁 ${list(blks)}，共 ${blks.length} 頁。合計 ${total} 頁。`,
      log: `資料表頁 ${list(blks)}：取出 ${hits.length} 筆（合計 ${total} 頁）`,
    });
  } else {
    const last = F[F.length - 1];
    last.tone = 'warn';
    last.text += `沒有符合的訂單：共讀 ${idxRead} 頁，全是索引頁。`;
  }
  return F;
}

function genInsert(t0, k) {
  const { F, push } = makeFrames(t0);
  push({
    text: `要插入訂單 <strong>${k}</strong>。先猜：它該放進哪個葉頁？那一頁滿了沒有？`,
    log: '',
  });
  const t1 = clone(t0);
  const tid = heapAppend(t1, k);
  push({
    tree: t1, heapWrite: 1, heapNew: k, heapHi: [tid[0]],
    text: `先把這筆訂單寫進資料表：放在最後一頁的空位，位置是 <code>ctid ${tidText(tid)}</code>。接著要在索引登記「${k} → ${tidText(tid)}」——和查找一樣，先從根往下找位置。`,
    log: `資料表頁 ${tid[0]}：寫入一筆，ctid ${tidText(tid)}`,
  });
  const d = descend(t1, k, push, '該放在');
  const leaf = t1.nodes[d.leaf];
  const seen = [...d.seen, d.leaf];
  const idxRead = d.idxRead + 1;
  const pos = lower(leaf.keys, k);
  const full = leaf.keys.length >= CAP;
  const between = pos === 0 ? `最前面（比 ${leaf.keys[0]} 小）` : pos === leaf.keys.length ? `最後面（比 ${leaf.keys[pos - 1]} 大）` : ` ${leaf.keys[pos - 1]} 和 ${leaf.keys[pos]} 之間`;
  const cells = { [d.leaf]: {} };
  if (pos > 0) cells[d.leaf][pos - 1] = 'cmp';
  if (pos < leaf.keys.length) cells[d.leaf][pos] = 'cmp';
  push({
    cur: d.leaf, seen, edges: d.edges, idxRead, cells, move: { kind: 'edge', from: d.prev, to: d.leaf },
    text: `讀葉頁（頁 ${d.leaf}）：${k} 該放在${between}。這頁有 ${leaf.keys.length} 個鍵，${full ? '<strong>已經滿了</strong>（每頁最多 4 個）' : `還有空位（${leaf.keys.length}／${CAP}）`}。`,
    log: `葉頁 ${d.leaf}：該放在${between}，${full ? '已經滿了' : '還有空位'}`,
  });
  const written = new Set();
  if (!full) {
    const t2 = clone(t1);
    t2.nodes[d.leaf].keys.splice(pos, 0, k);
    written.add(d.leaf);
    push({
      tree: t2, cur: d.leaf, cells: { [d.leaf]: { [pos]: 'new' } }, idxWrite: [...written], ctid: { page: d.leaf, idx: pos, tid }, tone: 'done',
      text: `把 ${k} 放進去，後面的鍵往後挪一格；項目記著 <code>ctid ${tidText(tid)}</code>。<strong>完成</strong>：這次 INSERT 在索引只改寫了葉頁 ${d.leaf} 這 1 頁，加上資料表 1 頁。`,
      log: `葉頁 ${d.leaf}：放進 ${k}，完成（改寫 1 個索引頁）`,
    });
    return { frames: F, tree: t2 };
  }
  // 葉頁滿了：先畫出「塞進去會變 5 個」，再分裂
  const tOver = clone(t1);
  tOver.nodes[d.leaf].keys.splice(pos, 0, k);
  push({
    tree: tOver, cur: d.leaf, over: d.leaf, cells: { [d.leaf]: { [pos]: 'new', [CAP]: 'over' } },
    text: `放進去會變成 ${CAP + 1} 個鍵，超過每頁上限 ${CAP} → 這一頁要<strong>分裂</strong>成兩頁。`,
    log: `葉頁 ${d.leaf}：放進 ${k} 會變 ${CAP + 1} 個鍵，要分裂`,
  });
  let t = clone(tOver);
  {
    const n = t.nodes[d.leaf];
    const mid = Math.ceil(n.keys.length / 2);
    const np = t.next++;
    const rightKeys = n.keys.slice(mid);
    const leftKeys = n.keys.slice(0, mid);
    const rn = rightNeighbor(t, d.leaf);
    t.nodes[np] = { page: np, keys: rightKeys, leaf: true };
    n.keys = leftKeys;
    const parent = parentOf(t, d.leaf);
    addChild(t, parent, d.leaf, np, rightKeys[0]);
    [d.leaf, np, parent].forEach((p) => written.add(p));
    if (rn != null) written.add(rn);
    const pn = t.nodes[parent];
    const over = pn.keys.length > CAP;
    const kIdxL = leftKeys.indexOf(k);
    const kIdxR = rightKeys.indexOf(k);
    const cellsS = { [d.leaf]: {}, [np]: {}, [parent]: { [pn.keys.indexOf(rightKeys[0])]: 'up' } };
    if (kIdxL >= 0) cellsS[d.leaf][kIdxL] = 'new';
    if (kIdxR >= 0) cellsS[np][kIdxR] = 'new';
    if (over) cellsS[parent][CAP] = 'over';
    const chainTxt = rn != null ? `頁 ${d.leaf} ⇄ 頁 ${np} ⇄ 頁 ${rn}` : `頁 ${d.leaf} ⇄ 頁 ${np}`;
    push({
      tree: t, cur: parent, fresh: [np], from: { [np]: d.leaf }, cells: cellsS, over: over ? parent : null, idxWrite: [...written],
      ctid: { page: kIdxL >= 0 ? d.leaf : np, idx: kIdxL >= 0 ? kIdxL : kIdxR, tid },
      text: `分裂：前 ${leftKeys.length} 個鍵（${list(leftKeys)}）留在頁 ${d.leaf}，後 ${rightKeys.length} 個（${list(rightKeys)}）搬到新配置的頁 ${np}；葉頁鏈結改成 ${chainTxt}。新頁的第一個鍵 <strong>${rightKeys[0]}</strong> 複製到上一層（頁 ${parent}）當分隔鍵。${over ? `頁 ${parent} 因此變成 ${pn.keys.length} 個鍵，<strong>也超過上限</strong>。` : ''}`,
      log: `分裂葉頁 ${d.leaf} → 新頁 ${np}；${rightKeys[0]} 複製到頁 ${parent}`,
    });
  }
  // 內部頁一路往上分裂
  let cur = parentOf(t, d.leaf);
  while (t.nodes[cur].keys.length > CAP) {
    t = clone(t);
    const n = t.nodes[cur];
    const mid = Math.floor(n.keys.length / 2);
    const up = n.keys[mid];
    const np = t.next++;
    const rn = rightNeighbor(t, cur);
    const right = { page: np, keys: n.keys.slice(mid + 1), kids: n.kids.slice(mid + 1) };
    n.keys = n.keys.slice(0, mid);
    n.kids = n.kids.slice(0, mid + 1);
    t.nodes[np] = right;
    written.add(cur); written.add(np);
    if (rn != null) written.add(rn);
    if (cur === t.root) {
      const nr = t.next++;
      t.nodes[nr] = { page: nr, keys: [up], kids: [cur, np] };
      t.root = nr;
      written.add(nr); written.add('meta');
      push({
        tree: t, cur: nr, fresh: [np, nr], meta: 'fresh', from: { [np]: cur, [nr]: cur }, cells: { [nr]: { 0: 'up' } }, idxWrite: [...written],
        text: `根也滿了。根頁 ${cur} 分裂：${list(n.keys)} 留下，${list(right.keys)} 搬到新的頁 ${np}，中間的 <strong>${up}</strong> 往上搬到新配置的根頁 ${nr}，meta 頁也改記新的根。樹從 ${height(t) - 1} 層長成 <strong>${height(t)} 層</strong>：B-tree 只會從根長高，所以每個葉頁到根的距離永遠一樣。`,
        log: `根頁 ${cur} 分裂 → 新頁 ${np}；${up} 搬到新的根頁 ${nr}（樹變 ${height(t)} 層）`,
      });
      break;
    }
    const parent = parentOf(t, cur);
    addChild(t, parent, cur, np, up);
    written.add(parent);
    const pn = t.nodes[parent];
    const over = pn.keys.length > CAP;
    const cellsI = { [parent]: { [pn.keys.indexOf(up)]: 'up' } };
    if (over) cellsI[parent][CAP] = 'over';
    push({
      tree: t, cur: parent, fresh: [np], from: { [np]: cur }, cells: cellsI, over: over ? parent : null, idxWrite: [...written],
      text: `內部頁 ${cur} 分裂：${list(n.keys)} 留下，${list(right.keys)}（和它們的子頁）搬到新的頁 ${np}，中間的 <strong>${up}</strong> 往上<strong>搬</strong>到頁 ${parent}——內部頁的分隔鍵是搬上去，不是複製。${over ? `頁 ${parent} 也變成 ${pn.keys.length} 個鍵，還要再分裂。` : ''}`,
      log: `內部頁 ${cur} 分裂 → 新頁 ${np}；${up} 搬到頁 ${parent}`,
    });
    cur = parent;
  }
  const pages = [...written].filter((p) => p !== 'meta');
  const metaTxt = written.has('meta') ? '、meta 頁' : '';
  const n = pages.length + (written.has('meta') ? 1 : 0);
  push({
    tree: t, cur: null, tone: 'done', idxWrite: [...written],
    text: `<strong>完成</strong>。這次 INSERT 在索引改寫了 ${n} 頁（頁 ${list(pages)}${metaTxt}：原本的頁、新頁、上一層，以及左右鏈結要改的鄰居），資料表 1 頁。沒有這個索引的話，只要寫資料表那 1 頁。`,
    log: `完成：改寫 ${n} 個索引頁＋資料表 1 頁`,
  });
  return { frames: F, tree: t };
}

// ---------- 版面配置 ----------

const nodeW = (n) => Math.max(CAP, n.keys.length) * CW + 2;

// 寬版：由上而下的樹，葉頁排成一列
function layoutTB(t) {
  const H = height(t);
  const ROW = NH + 54;
  const top = PAD + 46;
  const pos = {};
  let x = PAD;
  const leaves = leafOrder(t);
  for (const p of leaves) {
    const w = nodeW(t.nodes[p]);
    pos[p] = { x, y: top + (H - 1) * ROW, w };
    x += w + 12;
  }
  const place = (p, d) => {
    const n = t.nodes[p];
    if (n.leaf) return;
    n.kids.forEach((c) => place(c, d + 1));
    const a = pos[n.kids[0]];
    const b = pos[n.kids[n.kids.length - 1]];
    const cx = (a.x + a.w / 2 + b.x + b.w / 2) / 2;
    const w = nodeW(n);
    pos[p] = { x: cx - w / 2, y: top + d * ROW, w };
  };
  place(t.root, 0);
  let minX = Infinity;
  let maxX = 0;
  for (const p of Object.values(pos)) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x + p.w); }
  const shift = minX < PAD ? PAD - minX : 0;
  if (shift) for (const p of Object.values(pos)) p.x += shift;
  const W = Math.max(maxX + shift + PAD, 300);
  const leafY = top + (H - 1) * ROW;
  return { kind: 'tb', pos, W, H: leafY + NH + 62, leafY, meta: { x: PAD, y: PAD, w: 128, h: 36 } };
}

// 窄版：縮排清單式的樹（根在最上面，越深越往右），葉頁鏈結畫在右側
function layoutIndent(t) {
  const IND = 20;
  const ROW = 34;
  const pos = {};
  let row = 0;
  let maxR = 0;
  const top = PAD + 24;
  const walk = (p, d) => {
    const n = t.nodes[p];
    const w = nodeW(n);
    pos[p] = { x: PAD + d * IND, y: top + row * ROW, w };
    maxR = Math.max(maxR, PAD + d * IND + w);
    row += 1;
    if (!n.leaf) n.kids.forEach((c) => walk(c, d + 1));
  };
  walk(t.root, 0);
  const chainX = maxR + 104;
  return { kind: 'in', pos, W: chainX + PAD + 4, H: top + row * ROW + PAD - 6, chainX, meta: { x: PAD, y: PAD, w: 0, h: 18 } };
}

// ---------- 幾何 ----------

function edgePts(L, P, parent, child, idx) {
  const a = P[parent];
  const b = P[child];
  if (L.kind === 'tb') return [[a.x + 1 + idx * CW, a.y + NH], [b.x + b.w / 2, b.y]];
  const x0 = a.x + 10;
  return [[x0, a.y + NH], [x0, b.y + NH / 2], [b.x, b.y + NH / 2]];
}

function chainPts(L, P, a, b) {
  const A = P[a];
  const B = P[b];
  if (L.kind === 'tb') {
    const sx = A.x + A.w - 12;
    const ex = B.x + 12;
    const y = A.y + NH;
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const s = i / 12;
      const u = 1 - s;
      const px = u * u * u * sx + 3 * u * u * s * sx + 3 * u * s * s * ex + s * s * s * ex;
      const py = u * u * u * y + 3 * u * u * s * (y + 18) + 3 * u * s * s * (y + 18) + s * s * s * y;
      pts.push([px, py]);
    }
    return pts;
  }
  const x = L.chainX;
  return [[x - 10, A.y + NH / 2], [x, A.y + NH / 2], [x, B.y + NH / 2], [x - 10, B.y + NH / 2]];
}

const dOf = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

function headAt(pts, end, cls) {
  const [p, q] = end ? [pts[pts.length - 2], pts[pts.length - 1]] : [pts[1], pts[0]];
  const ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
  const s = 6;
  const l = [q[0] - s * Math.cos(ang - 0.45), q[1] - s * Math.sin(ang - 0.45)];
  const r = [q[0] - s * Math.cos(ang + 0.45), q[1] - s * Math.sin(ang + 0.45)];
  return `<path class="${cls}" d="M${q[0].toFixed(1)},${q[1].toFixed(1)} L${l[0].toFixed(1)},${l[1].toFixed(1)} L${r[0].toFixed(1)},${r[1].toFixed(1)} Z"/>`;
}

function pointAt(pts, e) {
  const seg = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); total += d; }
  let want = total * e;
  for (let i = 0; i < seg.length; i++) {
    if (want <= seg[i] || i === seg.length - 1) {
      const r = seg[i] ? Math.min(1, want / seg[i]) : 1;
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * r, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * r];
    }
    want -= seg[i];
  }
  return pts[pts.length - 1];
}

const textW = (s) => [...s].reduce((a, c) => a + (c.charCodeAt(0) > 0x2e80 ? 12 : 7.4), 0);

// ---------- 畫 SVG ----------

function svgOf(f, L, P, opts = {}) {
  const t = f.tree;
  const { W, H } = opts.size || L;
  const alpha = opts.alpha || {};
  const onEdge = new Set(f.edges.map(([a, b]) => `${a}>${b}`));
  const onChain = new Set(f.chains.map(([a, b]) => `${a}>${b}`));
  const seen = new Set(f.seen);
  const fresh = new Set(f.fresh);
  let s = '';
  // 樹的連線
  const edgesOff = [];
  const edgesOn = [];
  for (const n of Object.values(t.nodes)) {
    if (n.leaf || !P[n.page]) continue;
    n.kids.forEach((c, i) => {
      if (!P[c]) return;
      const d = dOf(edgePts(L, P, n.page, c, i));
      (onEdge.has(`${n.page}>${c}`) ? edgesOn : edgesOff).push(`<path class="e${onEdge.has(`${n.page}>${c}`) ? ' is-on' : ''}" d="${d}"/>`);
    });
  }
  s += edgesOff.join('') + edgesOn.join('');
  // 葉頁鏈結
  const leaves = leafOrder(t);
  for (let i = 0; i + 1 < leaves.length; i++) {
    const on = onChain.has(`${leaves[i]}>${leaves[i + 1]}`);
    const pts = chainPts(L, P, leaves[i], leaves[i + 1]);
    const cls = on ? ' is-on' : '';
    s += `<path class="ch${cls}" d="${dOf(pts)}"/>${headAt(pts, true, `ah${cls}`)}${headAt(pts, false, `ah${cls}`)}`;
  }
  // meta 頁
  const lv = height(t) - 1;
  const metaCls = f.meta === 'on' ? ' is-on' : f.meta === 'fresh' ? ' is-fresh' : '';
  if (L.kind === 'tb') {
    const m = L.meta;
    const r = P[t.root];
    s += `<path class="meta-e" d="M${m.x + m.w},${m.y + m.h / 2} L${r.x - 4},${r.y + NH / 2}"/>`;
    s += `<g class="meta${metaCls}"><rect class="meta-box" x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" rx="4"/>`
      + `<text class="meta-t" x="${m.x + 8}" y="${m.y + 14}">meta 頁（頁 0）</text>`
      + `<text class="meta-v" x="${m.x + 8}" y="${m.y + 29}">root=${t.root} level=${lv}</text></g>`;
  } else {
    s += `<g class="meta${metaCls}"><rect class="meta-box" x="${PAD - 4}" y="${PAD - 4}" width="${textW(`meta 頁 0：root=${t.root}、level=${lv}`) + 16}" height="24" rx="4"/>`
      + `<text class="meta-v" x="${PAD + 4}" y="${PAD + 12}">meta 頁 0：root=${t.root}、level=${lv}</text></g>`;
  }
  // 節點
  for (const n of Object.values(t.nodes)) {
    const p = P[n.page];
    if (!p) continue;
    const cls = [
      f.cur === n.page ? 'is-cur' : seen.has(n.page) ? 'is-seen' : '',
      fresh.has(n.page) ? 'is-fresh' : '',
      f.over === n.page ? 'is-over' : '',
    ].filter(Boolean).join(' ');
    const op = alpha[n.page] != null ? ` opacity="${alpha[n.page].toFixed(2)}"` : '';
    const cells = Math.max(CAP, n.keys.length);
    const w = cells * CW + 2;
    let g = `<g class="bt-n ${cls}" transform="translate(${p.x.toFixed(1)},${p.y.toFixed(1)})"${op}>`;
    g += `<rect class="n-box" x="0" y="0" width="${w}" height="${NH}" rx="4"/>`;
    const marks = { ...(f.marks[n.page] || {}), ...(f.cells[n.page] || {}) };
    for (let i = 0; i < cells; i++) {
      const has = i < n.keys.length;
      g += `<rect class="n-cell${has ? '' : ' is-empty'}" x="${1 + i * CW}" y="1" width="${CW}" height="${NH - 2}"/>`;
    }
    for (let i = 1; i < cells; i++) g += `<line class="n-sep" x1="${1 + i * CW}" y1="3" x2="${1 + i * CW}" y2="${NH - 3}"/>`;
    for (let i = 0; i < n.keys.length; i++) {
      if (marks[i]) g += `<rect class="c-${marks[i]}" x="${2 + i * CW}" y="2.5" width="${CW - 2}" height="${NH - 5}" rx="2"/>`;
    }
    n.keys.forEach((k, i) => {
      const strong = marks[i] === 'hit' || marks[i] === 'new' || marks[i] === 'up' ? ' k-strong' : '';
      g += `<text class="n-key${strong}" x="${1 + i * CW + CW / 2}" y="${NH / 2 + 0.5}">${k}</text>`;
    });
    const label = n.page === t.root ? `根・頁 ${n.page}` : `頁 ${n.page}`;
    if (L.kind === 'tb') g += `<text class="n-lbl" x="${w / 2}" y="-6" text-anchor="middle">${label}</text>`;
    else g += `<text class="n-lbl" x="${w + 6}" y="${NH / 2}" dominant-baseline="central">${label}</text>`;
    g += '</g>';
    s += g;
  }
  // ctid 標示
  if (f.ctid && P[f.ctid.page]) {
    const p = P[f.ctid.page];
    const txt = `ctid ${tidText(f.ctid.tid)}`;
    if (L.kind === 'tb') {
      const cx = p.x + 1 + f.ctid.idx * CW + CW / 2;
      const y0 = p.y + NH;
      const bw = textW(txt) + 14;
      const bx = Math.max(2, Math.min(W - bw - 2, cx - bw / 2));
      s += `<line class="tid-l" x1="${cx}" y1="${y0}" x2="${cx}" y2="${y0 + 26}"/>`
        + `<rect class="tid-b" x="${bx}" y="${y0 + 26}" width="${bw}" height="20" rx="4"/>`
        + `<text class="tid-t" x="${bx + bw / 2}" y="${y0 + 36.5}">${txt}</text>`;
    } else {
      const label = f.ctid.page === t.root ? `根・頁 ${f.ctid.page}` : `頁 ${f.ctid.page}`;
      s += `<text class="tid-i" x="${p.x + p.w + 6 + textW(label) + 6}" y="${p.y + NH / 2}">→ ${tidText(f.ctid.tid)}</text>`;
    }
  }
  // 指標與移動中的探針
  if (f.ptr && P[f.ptr.page]) {
    const p = P[f.ptr.page];
    if (L.kind === 'tb') s += `<circle class="ptr" cx="${p.x + 1 + f.ptr.idx * CW}" cy="${p.y + NH}" r="3.5"/>`;
  }
  if (opts.probe) s += `<circle class="probe" cx="${opts.probe[0].toFixed(1)}" cy="${opts.probe[1].toFixed(1)}" r="6"/>`;
  return `<svg class="bt-svg" width="${Math.ceil(W)}" height="${Math.ceil(H)}" viewBox="0 0 ${Math.ceil(W)} ${Math.ceil(H)}" role="img" aria-label="${describe(t)}">${s}</svg>`;
}

function describe(t) {
  const rows = levelLists(t);
  const parts = rows.map((row, d) => {
    const name = d === 0 ? '根頁' : d === rows.length - 1 ? '葉頁' : '內部頁';
    return row.map((p) => `${name} ${p}：${t.nodes[p].keys.join(' ')}`).join('；');
  });
  return `${rows.length} 層的 B-tree。${parts.join('。')}。`;
}

// ---------- 掛載 ----------

export function mount(el, ctx) {
  const { h } = ctx.lib;
  el.append(h('style', {}, CSS));

  // 狀態
  const st = ctx.state;
  let mode = st.get('mode', ['lookup', 'range', 'insert'].includes(ctx.props.mode) ? ctx.props.mode : 'lookup');
  const inputs = { k: '34', lo: '25', hi: '40', ins: '48', ...st.get('inputs', {}) };
  let inserted = st.get('inserted', []);
  let tree = initTree();
  for (const k of inserted) { if (Number.isInteger(k) && !(k in tree.tid)) tree = genInsert(tree, k).tree; }
  inserted = inserted.filter((k) => k in tree.tid);
  let frames = [];
  let at = 0;
  let playing = null;
  let raf = 0;
  let narrow = false;
  let real = null;

  // 介面
  const modeBtns = MODES.map((m) => h('button', { type: 'button', 'aria-pressed': 'false', 'data-m': m.id }, m.label));
  const form = h('form', { class: 'bt-form', novalidate: true });
  const msg = h('p', { class: 'bt-msg', 'aria-live': 'polite' });
  const stage = h('div', { class: 'bt-stage' });
  const hint = h('p', { class: 'bt-hint', hidden: true }, '樹比畫面寬：可以在框內左右捲動，目前的頁會自動捲到中間。');
  const heapPages = h('div', { class: 'bt-heap-pages', 'aria-hidden': 'true' });
  const say = h('div', { class: 'bt-say' });
  const sayN = h('span', { class: 'bt-say-n' });
  const sayT = h('span', { 'aria-live': 'polite' });
  say.append(sayN, sayT);
  const bPrev = h('button', { type: 'button', class: 'ac-btn' }, '上一步');
  const bNext = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' }, '下一步');
  const bPlay = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, '播放');
  const bRedo = h('button', { type: 'button', class: 'ac-btn' }, '重來');
  const bReset = h('button', { type: 'button', class: 'ac-btn ac-btn--ghost' }, '重設樹');
  const cmp = h('div', { class: 'bt-cmp' });
  const realP = h('p', { class: 'bt-real' });
  const stat = h('p', { class: 'bt-stat' });
  const log = h('ol', { class: 'bt-log', 'aria-label': '這次走過的路徑' });

  el.append(h('div', { class: 'bt' },
    h('div', { class: 'bt-modes', role: 'group', 'aria-label': '模式' }, modeBtns),
    form, msg, stage, hint,
    h('div', { class: 'bt-heap' }, h('p', { class: 'bt-heap-h' }, '資料表（heap）：每頁 3 筆，格子裡是訂單編號'), heapPages),
    say,
    h('div', { class: 'bt-ctrl' }, bPrev, bNext, bPlay, bRedo, h('span', { class: 'bt-sp' }), bReset),
    cmp, realP, stat, log));

  const on = (node, ev, fn) => node.addEventListener(ev, fn, { signal: ctx.signal });

  // 表單（依模式換內容）
  let fields = {};
  function numInput(name, label) {
    const inp = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', value: inputs[name], 'aria-label': label, maxlength: '6' });
    on(inp, 'input', () => { inputs[name] = inp.value; inp.removeAttribute('aria-invalid'); st.set('inputs', inputs); });
    fields[name] = inp;
    return inp;
  }
  function buildForm() {
    fields = {};
    const chips = h('span', { class: 'bt-chips' }, '試試：');
    for (const [label, v] of CHIPS[mode]) {
      const b = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, label);
      on(b, 'click', () => {
        if (mode === 'range') { const [a, z] = v.split('-'); fields.lo.value = inputs.lo = a; fields.hi.value = inputs.hi = z; }
        else { const f = mode === 'lookup' ? 'k' : 'ins'; fields[f].value = inputs[f] = v; }
        st.set('inputs', inputs);
        run();
      });
      chips.append(b);
    }
    if (mode === 'insert') {
      const ff = h('button', { type: 'button', class: 'ac-btn ac-btn--sm bt-ff', title: `從一開始的樹先插入 ${FF.length} 筆，再一步步看第 ${FF.length + 1} 筆讓根分裂` }, `快轉到根分裂`);
      on(ff, 'click', fastForward);
      chips.append(ff);
    }
    const go = h('button', { type: 'submit', class: 'ac-btn ac-btn--primary' }, mode === 'lookup' ? '查找' : mode === 'range' ? '查範圍' : '插入');
    if (mode === 'lookup') form.replaceChildren(h('label', {}, '訂單編號', numInput('k', '要找的訂單編號')), go, chips);
    else if (mode === 'range') form.replaceChildren(h('label', {}, '編號從', numInput('lo', '範圍下限')), h('label', {}, '到', numInput('hi', '範圍上限')), go, chips);
    else form.replaceChildren(h('label', {}, '新訂單編號', numInput('ins', '要插入的訂單編號')), go, chips);
    bReset.hidden = mode !== 'insert';
  }

  function parseKey(raw, label) {
    const s = String(raw ?? '').trim().replace(/[０-９．－＋]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
    if (!s) return { err: `請輸入${label}（${KMIN}–${KMAX} 的整數）。` };
    if (!/^[+-]?\d+(\.\d+)?$/.test(s)) return { err: `${label}要是數字，「${s}」不是。` };
    const n = Number(s);
    if (!Number.isInteger(n)) return { err: `${label}是整數（主鍵是 bigint），${s} 有小數。` };
    if (n < KMIN || n > KMAX) return { err: `這棵練習用的樹只放 ${KMIN}–${KMAX} 的編號，${n} 超出範圍。` };
    return { n };
  }

  function say_(text, isErr) {
    msg.textContent = text;
    msg.classList.toggle('is-err', !!isErr);
  }

  // 依目前模式與輸入產生畫面；成功回傳 true
  function run() {
    stop();
    for (const f of Object.values(fields)) f.removeAttribute('aria-invalid');
    if (mode === 'lookup') {
      const r = parseKey(fields.k.value, '訂單編號');
      if (r.err) return fail(r.err, fields.k);
      frames = genLookup(tree, r.n);
      say_(`在 ${keyCount(tree)} 個鍵裡找 ${r.n}。`);
    } else if (mode === 'range') {
      const a = parseKey(fields.lo.value, '下限');
      if (a.err) return fail(a.err, fields.lo);
      const b = parseKey(fields.hi.value, '上限');
      if (b.err) return fail(b.err, fields.hi);
      if (a.n > b.n) return fail(`下限 ${a.n} 比上限 ${b.n} 大，這個範圍是空的。把兩個數字對調看看。`, fields.lo);
      frames = genRange(tree, a.n, b.n);
      say_(`找 ${a.n}～${b.n}：先往下找到起點，再沿葉頁往右。`);
    } else {
      const r = parseKey(fields.ins.value, '訂單編號');
      if (r.err) return fail(r.err, fields.ins);
      if (r.n in tree.tid && r.n === inserted[inserted.length - 1] && frames.length > 1) {
        say_(`剛剛已經插入 ${r.n} 了。按「下一步」繼續看，或換一個編號。`);
        return true;
      }
      if (r.n in tree.tid) return fail(`${r.n} 已經在樹裡了。主鍵不能重複：PostgreSQL 插入前會用這個索引檢查，重複就回 duplicate key 錯誤。`, fields.ins);
      if (keyCount(tree) >= MAX_KEYS) return fail(`樹裡已經有 ${keyCount(tree)} 個鍵，再插下去畫面放不下了。按「重設樹」回到一開始的樣子。`, fields.ins);
      const res = genInsert(tree, r.n);
      frames = res.frames;
      tree = res.tree;
      inserted = [...inserted, r.n];
      st.set('inserted', inserted);
      say_(`插入 ${r.n}。按「下一步」一步一步看。`);
    }
    at = 0;
    show(0, false);
    return true;
  }

  function fastForward() {
    stop();
    tree = initTree();
    for (const k of FF) tree = genInsert(tree, k).tree;
    inserted = [...FF];
    st.set('inserted', inserted);
    fields.ins.value = inputs.ins = String(FF_LAST);
    st.set('inputs', inputs);
    if (run()) say_(`已從一開始的樹快轉插入 ${FF.length} 筆（${FF.join('、')}），根頁現在有 4 個鍵。接著插入 ${FF_LAST}：分裂會一路推到根，樹長成 4 層。`);
  }

  function fail(text, input) {
    say_(text, true);
    input?.setAttribute('aria-invalid', 'true');
    return false;
  }

  function idle() {
    // 插入模式還沒插入任何東西時：只畫目前的樹
    const { F, push } = makeFrames(tree);
    push({ text: '輸入一個新的訂單編號，按「插入」。提示：葉頁有 4 個鍵就滿了——先在圖上找找它該進哪一頁，猜猜會不會分裂。', log: '' });
    frames = F;
    at = 0;
    show(0, false);
  }

  // 顯示第 i 個畫面
  function layoutOf(t) { return narrow ? layoutIndent(t) : layoutTB(t); }

  function draw(f, L, P, opts) {
    stage.innerHTML = svgOf(f, L, P, opts);
  }

  function show(i, animate) {
    cancelAnimationFrame(raf);
    const prev = frames[at];
    const f = frames[i];
    at = i;
    panels(f);
    const LB = layoutOf(f.tree);
    const structural = prev && prev.tree !== f.tree && animate;
    const move = animate && f.move ? (f.move.kind === 'edge'
      ? (() => { const p = f.tree.nodes[f.move.from]; return p ? edgePts(LB, LB.pos, f.move.from, f.move.to, p.kids.indexOf(f.move.to)) : null; })()
      : chainPts(LB, LB.pos, f.move.from, f.move.to)) : null;
    if (ctx.reducedMotion || (!structural && !move)) { draw(f, LB, LB.pos); follow(f, LB); return; }
    const LA = structural ? layoutOf(prev.tree) : LB;
    const size = { W: Math.max(LA.W, LB.W), H: Math.max(LA.H, LB.H) };
    const D = structural ? 520 : 420;
    const t0 = performance.now();
    const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
    const tick = (now) => {
      const r = Math.min(1, (now - t0) / D);
      const e = ease(r);
      let P = LB.pos;
      let alpha = null;
      if (structural) {
        P = {};
        alpha = {};
        for (const [pg, b] of Object.entries(LB.pos)) {
          const src = LA.pos[pg] || (f.from && LA.pos[f.from[pg]]) || b;
          P[pg] = { x: src.x + (b.x - src.x) * e, y: src.y + (b.y - src.y) * e, w: b.w };
          if (!LA.pos[pg]) alpha[pg] = 0.25 + 0.75 * e;
        }
      }
      draw(f, LB, P, { size: r < 1 ? size : LB, alpha, probe: move && r < 1 ? pointAt(move, e) : null });
      if (r < 1) raf = requestAnimationFrame(tick);
      else follow(f, LB);
    };
    raf = requestAnimationFrame(tick);
  }

  // 寬版樹比框寬時，把目前的節點捲進畫面
  function follow(f, L) {
    hint.hidden = stage.scrollWidth <= stage.clientWidth + 1;
    if (hint.hidden) return;
    const p = f.cur != null ? L.pos[f.cur] : (f.ctid ? L.pos[f.ctid.page] : null);
    if (!p) return;
    const left = Math.max(0, p.x + p.w / 2 - stage.clientWidth / 2);
    stage.scrollTo({ left, behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  function panels(f) {
    const last = frames.length - 1;
    const t = f.tree;
    sayN.textContent = last > 0 ? (at === 0 ? `開始前（共 ${last} 步）` : `第 ${at}／${last} 步`) : '';
    sayT.innerHTML = f.text;
    say.classList.toggle('is-done', f.tone === 'done');
    say.classList.toggle('is-warn', f.tone === 'warn');
    bPrev.disabled = at <= 0;
    bNext.disabled = at >= last;
    bRedo.disabled = last <= 0 || at === 0;
    bPlay.disabled = last <= 0;
    // 資料表
    const hi = new Set(f.heapHi);
    const hit = new Set(f.heapHit);
    heapPages.replaceChildren(...t.heap.map((rows, blk) => h('div', { class: `bt-hp${hi.has(blk) ? ' is-hi' : ''}` },
      h('span', { class: 'bt-hp-l' }, `頁 ${blk}`),
      h('span', { class: 'bt-hp-rows' }, Array.from({ length: PER_HEAP }, (_, i) => {
        const k = rows[i];
        if (k == null) return h('span', { class: 'bt-hp-s is-free' });
        const cls = k === f.heapNew ? ' is-new' : hit.has(k) ? ' is-hit' : '';
        return h('span', { class: `bt-hp-s${cls}` }, String(k));
      })))));
    // 對照
    const nKeys = keyCount(t);
    const nHeap = t.heap.length;
    if (mode === 'insert') {
      const w = f.idxWrite.filter((p) => p !== 'meta').length + (f.idxWrite.includes('meta') ? 1 : 0);
      cmp.replaceChildren(
        h('div', { class: 'bt-box is-idx' }, h('span', { class: 'bt-box-h' }, '這次插入（有這個索引）'),
          h('strong', { class: 'bt-big' }, `改寫 ${w + f.heapWrite} 頁`),
          h('span', { class: 'bt-box-s' }, `索引讀 ${f.idxRead} 頁找位置、改寫 ${w} 頁＋資料表 ${f.heapWrite} 頁`)),
        h('div', { class: 'bt-box' }, h('span', { class: 'bt-box-h' }, '如果沒有這個索引'),
          h('strong', { class: 'bt-big' }, `改寫 ${f.heapWrite} 頁`),
          h('span', { class: 'bt-box-s' }, '只要把資料寫進資料表')));
      realP.textContent = '';
    } else {
      cmp.replaceChildren(
        h('div', { class: 'bt-box is-idx' }, h('span', { class: 'bt-box-h' }, '用索引'),
          h('strong', { class: 'bt-big' }, `讀了 ${f.idxRead + f.heapRead} 頁`),
          h('span', { class: 'bt-box-s' }, `索引 ${f.idxRead} 頁＋資料表 ${f.heapRead} 頁`)),
        h('div', { class: 'bt-box' }, h('span', { class: 'bt-box-h' }, '沒有索引（Seq Scan）'),
          h('strong', { class: 'bt-big' }, `讀 ${nHeap} 頁`),
          h('span', { class: 'bt-box-s' }, `資料表每一頁都讀，${nKeys} 筆全部比對`)));
      realP.innerHTML = real ? `真實的 <code>orders</code>（50 萬筆，索引 3 層）：用主鍵查一筆 <code>Buffers: shared hit=${real.idx}</code>；用沒有索引的欄位找同一筆，Seq Scan <code>shared hit=${real.seq}</code>。` : '';
    }
    const H = height(t);
    const nLeaf = leafOrder(t).length;
    stat.textContent = `這棵樹：${nKeys} 個鍵、${H} 層（根在 level ${H - 1}，葉頁是 level 0）、索引 ${Object.keys(t.nodes).length} 頁（其中葉頁 ${nLeaf} 頁）、資料表 ${nHeap} 頁。這裡每頁最多 4 個鍵；真實的 8 KB 頁面可以放幾百個。`;
    // 路徑紀錄
    log.replaceChildren(...frames.slice(1, at + 1).filter((x) => x.log).map((x, i, arr) => h('li', { class: i === arr.length - 1 ? 'is-now' : '', html: x.log })));
    log.hidden = !log.children.length;
    modeBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === mode)));
    bPlay.textContent = playing ? '暫停' : '播放';
    bPlay.setAttribute('aria-pressed', String(!!playing));
  }

  function next() { if (at < frames.length - 1) show(at + 1, true); else stop(); }
  function prev() { stop(); if (at > 0) show(at - 1, false); }
  function stop() {
    if (playing) { clearInterval(playing); playing = null; bPlay.textContent = '播放'; bPlay.setAttribute('aria-pressed', 'false'); }
  }
  function play() {
    if (playing) { stop(); return; }
    if (at >= frames.length - 1) show(0, false);
    playing = setInterval(() => { next(); if (at >= frames.length - 1) stop(); }, ctx.reducedMotion ? 1600 : 1500);
    bPlay.textContent = '暫停';
    bPlay.setAttribute('aria-pressed', 'true');
    next();
  }

  function setMode(m) {
    if (m === mode) return;
    mode = m;
    st.set('mode', mode);
    say_('');
    buildForm();
    if (mode === 'insert') idle();
    else run();
  }

  modeBtns.forEach((b) => on(b, 'click', () => setMode(b.dataset.m)));
  on(form, 'submit', (e) => {
    e.preventDefault();
    run();
  });
  on(bNext, 'click', () => { stop(); next(); });
  on(bPrev, 'click', prev);
  on(bPlay, 'click', play);
  on(bRedo, 'click', () => { stop(); show(0, false); });
  on(bReset, 'click', () => {
    stop();
    tree = initTree();
    inserted = [];
    st.set('inserted', inserted);
    say_('已經回到一開始的樹（25 個鍵）。');
    idle();
  });
  on(el, 'keydown', (e) => {
    if (e.target.closest('input') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); stop(); next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
  });

  const stopResize = ctx.onResize(({ width }) => {
    const n = width < 600;
    if (n !== narrow) { narrow = n; if (frames.length) show(at, false); }
  });

  // 真實 orders 的對照數字：從實跑紀錄讀（讀不到就不顯示）
  ctx.runs('lookup').then((r) => {
    const hits = (s) => [...String(s || '').matchAll(/Buffers: shared hit=(\d+)/g)].map((m) => Number(m[1]));
    const a = hits(r.steps?.[0]?.output);
    const b = hits(r.steps?.[3]?.output);
    if (a.length && b.length) { real = { idx: a[a.length - 1], seq: b[0] }; if (frames.length) panels(frames[at]); }
  }).catch(() => {});

  narrow = el.getBoundingClientRect().width < 600;
  buildForm();
  if (mode === 'insert') idle();
  else if (!run()) idle();

  return () => { stop(); cancelAnimationFrame(raf); stopResize(); };
}
