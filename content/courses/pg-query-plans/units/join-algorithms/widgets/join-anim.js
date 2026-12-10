// JOIN 演算法動畫：同一份小資料（shop 裡的 5 位顧客與 8 筆訂單，取自 runs/sample.json），
// 分別用 Nested Loop、Hash Join、Merge Join 逐步執行。每一步都是事先算好的「畫面快照」（frame），
// 上一步／下一步／播放／拖曳進度都只是切換快照；計數、結果表與說明都從快照來。
// 演算法本身寫在下方匯出的純函式（buildNested／buildHash／buildMerge），不依賴 DOM。

const CSS = `
.ja { display: grid; gap: .8rem; padding: .85rem 1rem 1rem; font-size: .9rem; }
.ja p, .ja h4, .ja table, .ja ul { margin: 0; }
.ja-tabs { display: flex; gap: .15rem; border-bottom: 1px solid var(--ac-border); overflow-x: auto; scrollbar-width: thin; }
.ja-tab { flex: none; min-height: 40px; padding: .35rem .85rem; border: 0; border-bottom: 3px solid transparent; margin-bottom: -1px;
  background: none; color: var(--ac-fg-muted); font: inherit; font-weight: 600; cursor: pointer; white-space: nowrap; }
.ja-tab:hover { color: var(--ac-fg); }
.ja-tab[aria-selected="true"] { color: var(--ac-fg); border-bottom-color: var(--ac-accent); }
.ja-tab:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: -2px; border-radius: 4px 4px 0 0; }
.ja-tick { margin-left: .3rem; color: var(--ac-ok); font-weight: 700; }
.ja-panel { display: grid; gap: .75rem; min-width: 0; }
.ja-panel:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 4px; border-radius: 4px; }
.ja-top { display: grid; gap: .35rem; }
.ja-opt { display: inline-flex; align-items: center; gap: .5rem; min-height: 36px; width: fit-content; cursor: pointer; line-height: 1.4; }
.ja-opt input { flex: none; width: 1.15rem; height: 1.15rem; margin: 0; accent-color: var(--ac-accent); cursor: pointer; }
.ja-opt input:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.ja-plan { font-size: .8rem; line-height: 1.55; color: var(--ac-fg-muted); }
.ja-plan code { font-family: var(--ac-font-mono); font-size: .92em; color: var(--ac-fg); overflow-wrap: anywhere; }
.ja-stage { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-areas: "c o" "h h"; gap: .6rem .9rem; align-items: start; }
.ja-stage > .ja-box--c { grid-area: c; }
.ja-stage > .ja-box--o { grid-area: o; }
.ja-hash { grid-area: h; display: grid; gap: .45rem; }
.ja-box { min-width: 0; }
.ja-h { display: flex; flex-wrap: wrap; align-items: baseline; gap: .1rem .45rem; margin-bottom: .25rem; font-size: .8rem; font-weight: 700; color: var(--ac-fg); }
.ja-h small { font-weight: 400; font-size: .75rem; color: var(--ac-fg-muted); }
.ja-t { width: 100%; border-collapse: separate; border-spacing: 0 2px; font-family: var(--ac-font-mono); font-size: .8rem; line-height: 1.35; }
.ja-t th { padding: 0 .4rem .1rem; font-family: var(--ac-font-sans); font-size: .72rem; font-weight: 600; color: var(--ac-fg-muted); text-align: left; white-space: nowrap; }
.ja-t td { padding: .3rem .4rem; background: var(--ac-surface); color: var(--ac-fg); white-space: nowrap;
  border-top: 1px solid transparent; border-bottom: 1px solid transparent;
  transition: background-color .25s var(--ac-ease), color .25s var(--ac-ease), border-color .25s var(--ac-ease); }
.ja-t td:first-child { border-left: 3px solid transparent; border-radius: 4px 0 0 4px; }
.ja-t td:last-child { border-radius: 0 4px 4px 0; }
.ja-t .num { text-align: right; font-variant-numeric: tabular-nums; }
.ja-t .ja-mkc { width: 2.9rem; padding-right: 0; }
.ja-mk { display: inline-block; min-width: 2.4rem; font-family: var(--ac-font-sans); font-size: .72rem; font-weight: 700; color: var(--ac-accent); }
.ja-t tr.is-outer td, .ja-t tr.is-build td, .ja-t tr.is-probe td { background: var(--ac-accent-soft); border-color: var(--ac-accent); }
.ja-t tr.is-outer td:first-child, .ja-t tr.is-build td:first-child, .ja-t tr.is-probe td:first-child { border-left-color: var(--ac-accent); }
.ja-t tr.is-match td { background: var(--ac-ok-soft); border-color: var(--ac-ok); }
.ja-t tr.is-match td:first-child { border-left-color: var(--ac-ok); }
.ja-t tr.is-match .ja-mk { color: var(--ac-ok); }
.ja-t tr.is-miss td { background: var(--ac-danger-soft); border-color: var(--ac-danger); }
.ja-t tr.is-miss td:first-child { border-left-color: var(--ac-danger); }
.ja-t tr.is-miss .ja-mk { color: var(--ac-danger); }
.ja-t tr.is-hit td { background: var(--ac-info-soft); border-color: var(--ac-info); }
.ja-t tr.is-hit td:first-child { border-left-color: var(--ac-info); }
.ja-t tr.is-hit .ja-mk { color: var(--ac-info); }
.ja-t tr.is-got td:first-child { border-left-color: var(--ac-ok); }
.ja-t tr.is-seen td, .ja-t tr.is-done td { color: var(--ac-fg-muted); }
.ja-t tr.is-in td:first-child { border-left-color: var(--ac-border-strong); }
.ja-t tr.is-temp td { background: var(--ac-warn-soft); color: var(--ac-fg-muted); border-top-style: dashed; border-bottom-style: dashed; border-color: var(--ac-warn); }
.ja-t tr.is-temp td:first-child { border-left-color: var(--ac-warn); }
.ja-t tr.is-temp .ja-mk { color: var(--ac-warn); }
.ja-buckets { display: grid; grid-template-columns: repeat(var(--ja-nb, 4), minmax(0, 1fr)); gap: .4rem; }
.ja-bk { min-width: 0; min-height: 3.7rem; padding: .3rem .45rem .4rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); transition: border-color .25s var(--ac-ease), box-shadow .25s var(--ac-ease); }
.ja-bk.is-on { border-color: var(--ac-accent); box-shadow: inset 0 0 0 1px var(--ac-accent); }
.ja-bk__h { font-size: .72rem; font-weight: 600; color: var(--ac-fg-muted); white-space: nowrap; }
.ja-chips { display: flex; flex-wrap: wrap; gap: .25rem; margin-top: .25rem; }
.ja-chip { padding: .08rem .45rem; border: 1px solid var(--ac-border-strong); border-radius: 999px; background: var(--ac-surface);
  font-family: var(--ac-font-mono); font-size: .78rem; line-height: 1.5; color: var(--ac-fg); }
.ja-chip.is-new { border-color: var(--ac-accent); background: var(--ac-accent-soft); animation: ja-pop .35s var(--ac-ease); }
.ja-chip.is-match { border-color: var(--ac-ok); background: var(--ac-ok-soft); font-weight: 700; }
.ja-chip.is-miss { border-color: var(--ac-danger); background: var(--ac-danger-soft); text-decoration: line-through; }
.ja-tmp { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: .4rem; }
.ja-tf { min-width: 0; min-height: 2.9rem; padding: .3rem .45rem .4rem; border: 1px dashed var(--ac-warn); border-radius: var(--ac-radius-sm); background: var(--ac-warn-soft); }
.ja-tf .ja-bk__h { color: var(--ac-fg); }
.ja-mem { font-size: .78rem; color: var(--ac-fg-muted); }
.ja-say { display: flex; gap: .55rem; align-items: baseline; min-height: 3.6em; padding: .55rem .75rem; border-left: 3px solid var(--ac-accent);
  border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-accent-soft); line-height: 1.7; }
.ja-say.is-done { border-left-color: var(--ac-ok); background: var(--ac-ok-soft); }
.ja-phase { flex: none; padding: 0 .45rem; border: 1px solid var(--ac-accent); border-radius: 999px; background: var(--ac-bg);
  color: var(--ac-accent); font-size: .72rem; font-weight: 700; line-height: 1.6; white-space: nowrap; }
.ja-say.is-done .ja-phase { border-color: var(--ac-ok); color: var(--ac-ok); }
.ja-say code, .ja-sum code, .ja-plan code { font-family: var(--ac-font-mono); font-size: .9em; }
.ja-ctrl { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem; }
.ja-ctrl .ac-btn { min-height: 36px; }
.ja-play { min-width: 5.6rem; }
.ja-speed { min-height: 36px; padding: 0 .4rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .85rem; }
.ja-speed:focus-visible, .ja-scrub:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.ja-seek { display: flex; align-items: center; gap: .5rem; flex: 1 1 12rem; min-width: 0; }
.ja-scrub { flex: 1 1 auto; min-width: 0; height: 36px; margin: 0; accent-color: var(--ac-accent); }
.ja-pos { flex: none; font-size: .8rem; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
.ja-count { display: flex; flex-wrap: wrap; gap: .35rem; }
.ja-cnt { display: inline-flex; align-items: baseline; gap: .35rem; padding: .15rem .65rem; border: 1px solid var(--ac-border); border-radius: 999px;
  background: var(--ac-surface); font-size: .8rem; color: var(--ac-fg-muted); }
.ja-cnt b { font-family: var(--ac-font-mono); font-size: .95rem; color: var(--ac-fg); font-variant-numeric: tabular-nums; }
.ja-cnt.is-key { border-color: var(--ac-accent); }
.ja-cnt.is-bump b { animation: ja-bump .3s var(--ac-ease); }
.ja-res { display: grid; gap: .25rem; }
.ja-res .ja-t td { background: var(--ac-ok-soft); }
.ja-res .ja-t tr.is-fresh td { animation: ja-in .45s var(--ac-ease); }
.ja-res .ja-t tr.is-fresh td:first-child { border-left-color: var(--ac-ok); }
.ja-empty { padding: .3rem 0; font-size: .82rem; color: var(--ac-fg-muted); }
.ja-check { font-size: .82rem; font-weight: 600; color: var(--ac-ok); }
.ja-sum { display: grid; gap: .5rem; padding-top: .8rem; border-top: 1px solid var(--ac-border); }
.ja-sum h4 { font-size: .85rem; }
.ja-sumt { width: 100%; border-collapse: collapse; font-size: .84rem; line-height: 1.45; }
.ja-sumt th, .ja-sumt td { padding: .35rem .45rem; border-bottom: 1px solid var(--ac-border); text-align: left; vertical-align: top; }
.ja-sumt th { font-size: .75rem; font-weight: 600; color: var(--ac-fg-muted); }
.ja-sumt .num { text-align: right; font-family: var(--ac-font-mono); font-variant-numeric: tabular-nums; white-space: nowrap; }
.ja-sumt tr.is-cur td { background: var(--ac-accent-soft); }
.ja-sumt .ja-algo { font-weight: 600; white-space: nowrap; }
.ja-wait { color: var(--ac-fg-muted); font-style: italic; }
.ja-note { font-size: .84rem; line-height: 1.7; color: var(--ac-fg-muted); }
.ja-note.is-ok { color: var(--ac-fg); }
.ja-scale { font-size: .84rem; line-height: 1.7; }
.ja-scale summary { display: flex; align-items: center; min-height: 36px; cursor: pointer; color: var(--ac-accent); font-weight: 600; }
.ja-scale summary:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; border-radius: 4px; }
.ja-scale ul { padding-left: 1.2rem; display: grid; gap: .2rem; }
@keyframes ja-pop { from { transform: scale(.6); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes ja-bump { 0% { color: var(--ac-accent); } 100% { color: var(--ac-fg); } }
@keyframes ja-in { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
.ja.is-still *, .ja.is-still *::before, .ja.is-still *::after { transition: none !important; animation: none !important; }
@container (max-width: 560px) {
  .ja { padding: .75rem .7rem .85rem; }
  .ja-tab { flex: 1 1 auto; padding: .35rem .4rem; font-size: .84rem; }
  .ja-tick { margin-left: .15rem; }
  .ja-ctrl .ac-btn { padding-left: .5rem; padding-right: .5rem; }
  .ja-play { min-width: 4.8rem; }
  .ja-stage { grid-template-columns: minmax(0, 1fr); grid-template-areas: "c" "h" "o"; }
  .ja-buckets { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ja-say { flex-direction: column; gap: .25rem; }
  .ja-seek { flex-basis: 100%; }
}
@container (max-width: 360px) {
  .ja-tmp { grid-template-columns: minmax(0, 1fr); }
  .ja-t { font-size: .76rem; }
  .ja-t td, .ja-t th { padding-left: .3rem; padding-right: .3rem; }
}
`;

// runs/sample.json 讀不到時的備用資料（與紀錄內容相同）
const FALLBACK = {
  customers: [
    { id: 3, name: 'customer_3', city: '桃園市' },
    { id: 7, name: 'customer_7', city: '基隆市' },
    { id: 12, name: 'customer_12', city: '新北市' },
    { id: 2417, name: 'customer_2417', city: '基隆市' },
    { id: 4242, name: 'customer_4242', city: '台北市' },
  ],
  orders: [
    { id: 129947, cid: 12, amount: 1539 },
    { id: 291442, cid: 3, amount: 4040 },
    { id: 291621, cid: 3, amount: 441 },
    { id: 291650, cid: 3, amount: 3606 },
    { id: 336323, cid: 4242, amount: 1863 },
    { id: 376475, cid: 12, amount: 3102 },
    { id: 389685, cid: 7, amount: 2447 },
    { id: 464838, cid: 4242, amount: 2395 },
  ],
  expected: [129947, 291442, 291621, 291650, 336323, 376475, 389685, 464838],
};

const NB = 4; // 示意用的桶子數：雜湊值 = id % 4
const TABS = [
  { key: 'nl', label: 'Nested Loop' },
  { key: 'hash', label: 'Hash Join' },
  { key: 'merge', label: 'Merge Join' },
];
const SPEEDS = [['0.5', '0.5×'], ['1', '1×'], ['2', '2×'], ['4', '4×']];
const BASE_MS = 950;

/* ---------- 解析 psql 的表格輸出 ---------- */

/** 把 psql 對齊格式的輸出拆成表格：[{ cols: [...], rows: [[...], ...] }] */
export function parseTables(output) {
  const lines = String(output ?? '').replace(/\r/g, '').split('\n');
  const tables = [];
  for (let i = 0; i + 1 < lines.length; i++) {
    if (!lines[i].trim() || !/^[-+]+$/.test(lines[i + 1].trim())) continue;
    const cols = lines[i].split('|').map((s) => s.trim());
    const rows = [];
    let j = i + 2;
    for (; j < lines.length; j++) {
      const l = lines[j];
      if (!l.trim() || /^\(\d+ rows?\)$/.test(l.trim())) break;
      rows.push(l.split('|').map((s) => s.trim()));
    }
    tables.push({ cols, rows });
    i = j;
  }
  return tables;
}

/** 從 runs/sample.json 的輸出取出示意資料；格式不對時回傳 null */
export function dataFromRun(run) {
  const out = run && Array.isArray(run.steps) && run.steps[0] && run.steps[0].output;
  if (typeof out !== 'string') return null;
  const t = parseTables(out);
  if (t.length < 3) return null;
  const int = (s) => (/^-?\d+$/.test(s) ? Number(s) : NaN);
  const customers = t[0].rows.map((r) => ({ id: int(r[0]), name: r[1], city: r[2] }));
  const orders = t[1].rows.map((r) => ({ id: int(r[0]), cid: int(r[1]), amount: int(r[2]) }));
  const expected = t[2].rows.map((r) => int(r[0]));
  const bad = (x) => !Number.isFinite(x);
  if (!customers.length || !orders.length || customers.length > 8 || orders.length > 12) return null;
  if (customers.some((c) => bad(c.id) || !c.name) || orders.some((o) => bad(o.id) || bad(o.cid) || bad(o.amount))) return null;
  if (expected.some(bad)) return null;
  return { customers, orders, expected };
}

/* ---------- 三種演算法：產生畫面快照 ---------- */

function counters() { return { cmp: 0, hash: 0, idx: 0, loops: 0, tw: 0, tr: 0, sort: 0 }; }

// 記錄器：st 是可變的目前狀態，snap() 把它複製成一個快照
function recorder(D) {
  const frames = [];
  const st = {
    phase: '', cs: {}, os: {}, cm: {}, om: {}, n: counters(), out: [],
    order: D.orders.map((o) => o.id), buckets: null, bhi: -1, batch: null, chip: {}, temp: null,
  };
  const snap = (say, extra = {}) => {
    frames.push({
      phase: st.phase, say, cs: { ...st.cs }, os: { ...st.os }, cm: { ...st.cm }, om: { ...st.om }, n: { ...st.n },
      out: [...st.out], order: [...st.order], buckets: st.buckets ? st.buckets.map((b) => [...b]) : null,
      bhi: st.bhi, batch: st.batch, chip: { ...st.chip }, temp: st.temp ? { c: [...st.temp.c], o: [...st.temp.o] } : null,
      fresh: null, done: false, ...extra,
    });
  };
  return { st, snap, frames };
}

// 把上一步的「瞬間」狀態收掉：符合 → 已輸出、不符 → 看過
function settle(map) {
  for (const k of Object.keys(map)) {
    if (map[k] === 'match') map[k] = 'got';
    else if (map[k] === 'miss') map[k] = 'seen';
  }
}

const custOf = (D, id) => D.customers.find((c) => c.id === id);
const fmt = (n) => Number(n).toLocaleString('en-US');

/** Nested Loop：外層 customers、內層 orders；index=true 時內層改用 customer_id 索引 */
export function buildNested(D, { index = false } = {}) {
  const { st, snap, frames } = recorder(D);
  const C = D.customers;
  const O = D.orders;
  st.phase = '開始';
  snap(index
    ? `外層是 customers（${C.length} 筆），內層是 orders，而 orders 有 \`customer_id\` 索引：外層每拿一筆，就到索引裡查「customer_id = ?」，直接跳到符合的訂單。按「下一步」或「播放」開始。`
    : `外層是 customers（${C.length} 筆），內層是 orders（${O.length} 筆）。外層每拿一筆，內層就從第一筆比到最後一筆。按「下一步」或「播放」開始。`);
  C.forEach((c, i) => {
    if (i > 0) st.cs[C[i - 1].id] = 'done';
    st.cs[c.id] = 'outer';
    st.cm = { [c.id]: '外層' };
    st.om = {};
    st.os = {};
    st.n.loops += 1;
    st.phase = `外層第 ${i + 1} 筆`;
    if (!index) {
      snap(`外層取第 ${i + 1} 筆：顧客 ${c.id}。內層 orders 要再從頭掃一次——這是內層第 ${i + 1} 次執行（計畫裡的 \`loops\` 就是在數這個）。`);
      let found = 0;
      O.forEach((o, j) => {
        settle(st.os);
        st.n.cmp += 1;
        const hit = o.cid === c.id;
        st.os[o.id] = hit ? 'match' : 'miss';
        st.om = { [o.id]: '內層' };
        let say = hit
          ? `比對：訂單 ${o.id} 的 customer_id = ${o.cid}，等於 ${c.id} → 符合，結果多一列。`
          : `比對：訂單 ${o.id} 的 customer_id = ${o.cid} ≠ ${c.id}，略過。`;
        if (hit) { st.out.push(o.id); found += 1; }
        if (j === O.length - 1) {
          say += found
            ? ` 內層掃完一輪：比了 ${O.length} 次，找到 ${found} 筆。`
            : ` 內層掃完一輪，一筆都沒對上：顧客 ${c.id} 不會出現在結果裡（inner join 只留兩邊對得上的列）。`;
        }
        snap(say, { fresh: hit ? o.id : null });
      });
    } else {
      snap(`外層取第 ${i + 1} 筆：顧客 ${c.id}。`);
      const hits = O.filter((o) => o.cid === c.id);
      st.n.idx += 1;
      hits.forEach((o) => { st.os[o.id] = 'hit'; st.om[o.id] = '索引'; });
      st.phase = '查索引';
      snap(hits.length
        ? `查索引 \`orders_customer_id_idx\`：customer_id = ${c.id}。B-tree 從根走到葉（讀幾個頁面），直接指出 ${hits.length} 筆訂單，其他訂單完全不用看。`
        : `查索引 \`orders_customer_id_idx\`：customer_id = ${c.id}，索引裡沒有這個值 → 0 筆。顧客 ${c.id} 不會出現在結果裡（inner join 只留兩邊對得上的列）。`);
      hits.forEach((o) => {
        settle(st.os);
        st.n.cmp += 1;
        st.os[o.id] = 'match';
        st.om = { [o.id]: '取出' };
        st.out.push(o.id);
        snap(`取出訂單 ${o.id}（customer_id = ${o.cid}），結果多一列。`, { fresh: o.id });
      });
    }
  });
  settle(st.os);
  st.cs[C[C.length - 1].id] = 'done';
  st.cm = {};
  st.om = {};
  st.phase = '完成';
  snap(index
    ? `完成：查了 ${st.n.idx} 次索引，只讀到 ${st.n.cmp} 筆真正符合的訂單，輸出 ${st.out.length} 列。內層有索引時，成本約是「外層筆數 × 一次索引查找」，跟內層整張表多大幾乎無關。`
    : `完成：外層 ${C.length} 筆 × 內層 ${O.length} 筆 = ${st.n.cmp} 次比對，輸出 ${st.out.length} 列。內層被完整掃了 ${st.n.loops} 次（loops = ${st.n.loops}）；兩邊都變大時，次數是兩者相乘。`,
  { done: true });
  return frames;
}

/** Hash Join：customers 建雜湊表（Build）、orders 逐筆探測（Probe）；batches=true 時示意分成 2 個 batch */
export function buildHash(D, { batches = false } = {}) {
  const { st, snap, frames } = recorder(D);
  const bucketOf = (id) => Math.abs(id) % NB;
  // 和 PostgreSQL 一樣：雜湊值的低位決定桶子，再往上的位元決定 batch（示意：⌊id ÷ 4⌋ 的奇偶）
  const batchOf = (id) => (batches ? Math.floor(Math.abs(id) / NB) % 2 : 0);
  const why = (id) => `⌊${id} ÷ ${NB}⌋ = ${Math.floor(Math.abs(id) / NB)}`;
  const lonely = D.customers.filter((c) => !D.orders.some((o) => o.cid === c.id)).map((c) => c.id);
  st.buckets = Array.from({ length: NB }, () => []);
  st.temp = batches ? { c: [], o: [] } : null;
  st.batch = batches ? 0 : null;
  st.phase = 'Build';
  snap(batches
    ? `work_mem 太小，雜湊表放不下全部顧客，於是分成 2 個 batch。示意：雜湊值 id % ${NB} 決定桶子，再往上一位（⌊id ÷ ${NB}⌋ 是偶數或奇數）決定 batch。第 1 輪只把 batch 0 放進記憶體，batch 1 先寫進暫存檔；同一個 id 的顧客和訂單一定落在同一個 batch，分開處理不會漏配。`
    : `Build 階段：把 customers 逐筆放進雜湊表。示意用「雜湊值 = id % ${NB}」、${NB} 個桶子；真正的雜湊函數會把值打散得更均勻。`);
  const toIn = (map) => { for (const id of Object.keys(map)) if (map[id] === 'build') map[id] = 'in'; };
  // Build
  D.customers.forEach((c) => {
    toIn(st.cs);
    st.chip = {};
    st.n.hash += 1;
    const b = bucketOf(c.id);
    if (batchOf(c.id) === 0) {
      st.buckets[b].push(c.id);
      st.bhi = b;
      st.chip = { [c.id]: 'new' };
      st.cs[c.id] = 'build';
      st.cm = { [c.id]: '建表' };
      snap(`Build：顧客 ${c.id} → 雜湊 ${c.id} % ${NB} = ${b} → 放進桶 ${b}。${batches ? `（${why(c.id)} 是偶數 → batch 0）` : ''}`);
    } else {
      st.temp.c.push(c.id);
      st.n.tw += 1;
      st.bhi = -1;
      st.cs[c.id] = 'temp';
      st.cm = { [c.id]: '暫存' };
      snap(`Build：顧客 ${c.id} → ${why(c.id)} 是奇數 → batch 1，這一輪不放進記憶體 → 寫進暫存檔。`);
    }
  });
  toIn(st.cs);
  st.cm = {};
  st.chip = {};
  st.bhi = -1;
  st.phase = 'Probe';
  const inTable = st.buckets.reduce((a, b) => a + b.length, 0);
  snap(`Build 完成：雜湊表裡有 ${inTable} 位顧客${batches ? `，另外 ${st.temp.c.length} 位在暫存檔` : ''}。Probe 階段：orders 逐筆算雜湊，只到對應的那個桶子裡比對。`);

  const probe = (o, b) => {
    const bucket = st.buckets[b];
    if (!bucket.length) {
      snap(`桶 ${b} 是空的：沒有任何顧客的雜湊值是 ${b}，訂單 ${o.id} 找不到對應的顧客。`);
      return;
    }
    bucket.forEach((cid, k) => {
      settle(st.cs);
      st.chip = {};
      st.n.cmp += 1;
      const hit = cid === o.cid;
      st.chip[cid] = hit ? 'match' : 'miss';
      if (hit) { st.cs[cid] = 'match'; st.os[o.id] = 'match'; st.out.push(o.id); }
      const tail = k === bucket.length - 1 ? '' : '桶裡還有別人，繼續比（可能不只一筆符合）。';
      snap(hit
        ? `桶 ${b} 裡的顧客 ${cid} = ${o.cid} → 符合，結果多一列。${tail}`
        : `桶 ${b} 裡的顧客 ${cid} ≠ ${o.cid}：不同的 id 落進同一個桶（雜湊碰撞），比過才知道不是它。${tail}`,
      { fresh: hit ? o.id : null });
    });
    for (const id of Object.keys(st.cs)) if (st.cs[id] === 'match' || st.cs[id] === 'got') st.cs[id] = 'in';
  };
  const nextOrder = () => {
    settle(st.os);
    for (const id of Object.keys(st.os)) if (st.os[id] === 'probe') st.os[id] = 'seen';
    st.chip = {};
  };

  const later = [];
  D.orders.forEach((o) => {
    nextOrder();
    st.n.hash += 1;
    const b = bucketOf(o.cid);
    if (batchOf(o.cid) === 1) {
      st.temp.o.push(o.id);
      st.n.tw += 1;
      st.os[o.id] = 'temp';
      st.om = { [o.id]: '暫存' };
      st.bhi = -1;
      later.push(o);
      snap(`Probe：訂單 ${o.id} 的 customer_id = ${o.cid} → ${why(o.cid)} 是奇數 → batch 1，對應的顧客不在記憶體裡 → 先寫進暫存檔，第 2 輪再比。`);
      return;
    }
    st.os[o.id] = 'probe';
    st.om = { [o.id]: '探測' };
    st.bhi = b;
    snap(`Probe：訂單 ${o.id} 的 customer_id = ${o.cid} → 雜湊 ${o.cid} % ${NB} = ${b} → 只看桶 ${b}（${st.buckets[b].length} 位顧客），不必掃整張 customers。`);
    probe(o, b);
  });

  if (batches) {
    nextOrder();
    st.om = {};
    st.buckets = Array.from({ length: NB }, () => []);
    st.batch = 1;
    st.bhi = -1;
    for (const id of Object.keys(st.cs)) if (st.cs[id] === 'in') st.cs[id] = 'done';
    st.phase = 'Batch 1';
    snap(`batch 0 做完了。清空雜湊表，換 batch 1：從暫存檔讀回 ${st.temp.c.length} 位顧客重建雜湊表，再讀回 ${st.temp.o.length} 筆訂單探測。`);
    [...st.temp.c].forEach((cid) => {
      toIn(st.cs);
      st.n.tr += 1;
      const b = bucketOf(cid);
      st.temp.c = st.temp.c.filter((x) => x !== cid);
      st.buckets[b].push(cid);
      st.bhi = b;
      st.chip = { [cid]: 'new' };
      st.cs[cid] = 'build';
      st.cm = { [cid]: '讀回' };
      snap(`從暫存檔讀回顧客 ${cid} → 放進桶 ${b}（雜湊值跟資料一起存在暫存檔裡，不用重算）。`);
    });
    toIn(st.cs);
    st.cm = {};
    later.forEach((o) => {
      nextOrder();
      st.n.tr += 1;
      st.temp.o = st.temp.o.filter((x) => x !== o.id);
      const b = bucketOf(o.cid);
      st.os[o.id] = 'probe';
      st.om = { [o.id]: '探測' };
      st.bhi = b;
      snap(`從暫存檔讀回訂單 ${o.id}（customer_id = ${o.cid}）→ 桶 ${b}。`);
      probe(o, b);
    });
  }
  nextOrder();
  settle(st.cs);
  st.om = {};
  st.bhi = -1;
  st.batch = null;
  st.phase = '完成';
  snap(`完成：雜湊計算 ${st.n.hash} 次（Build ${D.customers.length} 次＋Probe ${D.orders.length} 次）、比對 ${st.n.cmp} 次，輸出 ${st.out.length} 列。${batches
    ? `另外寫了 ${st.n.tw} 筆、讀回 ${st.n.tr} 筆暫存檔：答案一樣，多出來的是磁碟讀寫——EXPLAIN 裡 \`Batches\` 大於 1、\`Buffers\` 出現 \`temp read/written\` 就是這個。（比對次數比一個 batch 時少，只是因為每一輪的雜湊表比較小、碰撞少了。）`
    : `每筆訂單只跟同一個桶的顧客比。${lonely.length ? `顧客 ${lonely.join('、')} 一直待在雜湊表裡，沒有訂單來找它。` : ''}`}`,
  { done: true });
  return frames;
}

/** 合併排序，回傳 { sorted, comparisons }（穩定排序，key 相同時保持原順序） */
export function mergeSortCount(arr, key = (x) => x) {
  let comparisons = 0;
  const sort = (a) => {
    if (a.length <= 1) return a;
    const mid = a.length >> 1;
    const l = sort(a.slice(0, mid));
    const r = sort(a.slice(mid));
    const out = [];
    let i = 0;
    let j = 0;
    while (i < l.length && j < r.length) {
      comparisons += 1;
      if (key(l[i]) <= key(r[j])) out.push(l[i++]); else out.push(r[j++]);
    }
    return out.concat(l.slice(i), r.slice(j));
  };
  const sorted = sort([...arr]);
  return { sorted, comparisons };
}

/** Merge Join：兩邊依 JOIN 鍵排好序，兩個指標輪流前進；presorted=false 時先排序 orders */
export function buildMerge(D, { presorted = false } = {}) {
  const { st, snap, frames } = recorder(D);
  const C = [...D.customers].sort((a, b) => a.id - b.id);
  const { sorted: SO, comparisons } = mergeSortCount(D.orders, (o) => o.cid);
  if (presorted) {
    st.order = SO.map((o) => o.id);
    st.phase = '開始';
    snap('兩邊都已經依 JOIN 鍵排好序：customers 照主鍵 id 讀出，orders 透過 `customer_id` 索引依 customer_id 順序讀出（實際計畫裡兩邊都是 Index Scan，沒有 Sort 節點）。');
  } else {
    st.phase = 'Sort';
    snap('Merge Join 要兩邊都依 JOIN 鍵排好序。customers 照主鍵 id 讀出，本來就有序；orders 照訂單編號存放，customer_id 是亂的——得先排序（計畫裡會多一個 Sort 節點）。');
    st.n.sort = comparisons;
    st.order = SO.map((o) => o.id);
    snap(`排序完成：orders 依 customer_id 由小到大（示意用合併排序，比較了 ${comparisons} 次）。資料一多，排序本身就是一筆不小的成本。`, { sorted: true });
  }
  st.phase = 'Merge';
  let ci = 0;
  let oi = 0;
  st.cm = { [C[0].id]: 'c' };
  st.om = { [SO[0].id]: 'o' };
  snap('兩個指標：c 指向 customers 第一筆、o 指向 orders 第一筆。每一步只比 c 和 o 指的兩個值，小的那邊往下走。');
  const got = new Set();
  while (ci < C.length && oi < SO.length) {
    settle(st.cs);
    settle(st.os);
    const c = C[ci];
    const o = SO[oi];
    st.cm = { [c.id]: 'c' };
    st.om = { [o.id]: 'o' };
    st.n.cmp += 1;
    if (c.id === o.cid) {
      st.cs[c.id] = 'match';
      st.os[o.id] = 'match';
      st.out.push(o.id);
      got.add(c.id);
      snap(`c = ${c.id}、o 的 customer_id = ${o.cid} → 相等，結果多一列；o 往下一格（下一筆訂單可能也是顧客 ${c.id}）。`, { fresh: o.id });
      oi += 1;
    } else if (c.id < o.cid) {
      st.cs[c.id] = 'miss';
      snap(got.has(c.id)
        ? `c = ${c.id} < ${o.cid} → c 往下一格。後面的訂單 customer_id 只會更大，顧客 ${c.id} 的訂單已經全部配完。`
        : `c = ${c.id} < ${o.cid} → c 往下一格。顧客 ${c.id} 一筆訂單都沒配到，不會出現在結果裡。`);
      ci += 1;
    } else {
      st.os[o.id] = 'miss';
      snap(`c = ${c.id} > ${o.cid} → o 往下一格：這筆訂單找不到對應的顧客。`);
      oi += 1;
    }
    if (st.cs[c.id] === 'miss') st.cs[c.id] = 'done';
  }
  settle(st.cs);
  settle(st.os);
  st.cm = {};
  st.om = {};
  st.phase = '完成';
  const ended = oi >= SO.length ? 'orders 走到底' : 'customers 走到底';
  snap(`完成：${ended}就結束，比對 ${st.n.cmp} 次${presorted ? '' : `（另加排序 ${comparisons} 次比較）`}，輸出 ${st.out.length} 列。每一筆只被指標經過一次；結果剛好依 customer_id 排好，所以 \`ORDER BY\` JOIN 鍵時規劃器常選它。`,
  { done: true });
  return frames;
}

/* ---------- 畫面 ---------- */

export async function mount(el, ctx) {
  const { h, inlineMd, setupTablist, uid } = ctx.lib;
  let D = FALLBACK;
  let fromRun = false;
  try {
    const parsed = dataFromRun(await ctx.runs('sample'));
    if (parsed) { D = parsed; fromRun = true; }
  } catch { /* 讀不到紀錄就用備用資料 */ }

  const style = h('style', {}, CSS);
  const root = h('div', { class: `ja${ctx.reducedMotion ? ' is-still' : ''}` });
  el.append(style, root);

  const saved = ctx.state.get('v1', null) || {};
  const opts = { nl: !!saved.nl, hash: !!saved.hash, merge: !!saved.merge };
  const done = { nl: false, hash: false, merge: false, ...(saved.done || {}) };
  let tab = TABS.some((t) => t.key === saved.tab) ? saved.tab : 'nl';
  const pos = { nl: 0, hash: 0, merge: 0 };
  let frames = [];
  let i = 0;
  let timer = null;
  let speed = 1;
  const persist = () => ctx.state.set('v1', { tab, nl: opts.nl, hash: opts.hash, merge: opts.merge, done });

  const build = (key, o = opts[key]) => (key === 'nl' ? buildNested(D, { index: o })
    : key === 'hash' ? buildHash(D, { batches: o }) : buildMerge(D, { presorted: o }));

  /* --- 分頁 --- */
  const panelId = uid('ja-panel');
  const tabList = h('div', { class: 'ja-tabs', 'aria-label': 'JOIN 演算法' });
  const tabBtns = TABS.map((t) => {
    const b = h('button', { type: 'button', class: 'ja-tab', id: uid('ja-tab'), 'aria-controls': panelId }, t.label,
      h('span', { class: 'ja-tick', 'aria-hidden': 'true' }));
    tabList.append(b);
    return b;
  });
  const panel = h('div', { class: 'ja-panel', id: panelId, role: 'tabpanel', tabindex: '0' });
  root.append(tabList, panel);

  /* --- 選項與計畫形狀 --- */
  const optInput = h('input', { type: 'checkbox' });
  const optText = h('span');
  const optLabel = h('label', { class: 'ja-opt' }, optInput, optText);
  const planLine = h('p', { class: 'ja-plan' });
  const top = h('div', { class: 'ja-top' }, optLabel, planLine);

  /* --- 舞台：兩張表＋雜湊桶 --- */
  const custHead = h('p', { class: 'ja-h' });
  const ordHead = h('p', { class: 'ja-h' });
  const custBody = h('tbody');
  const ordBody = h('tbody');
  const th = (...cols) => h('thead', {}, h('tr', {}, ...cols.map(([t, cls]) => h('th', { class: cls || null, scope: 'col' }, t))));
  const custBox = h('div', { class: 'ja-box ja-box--c' }, custHead,
    h('table', { class: 'ja-t' }, th(['', 'ja-mkc'], ['id', 'num'], ['name'], ['city']), custBody));
  const ordBox = h('div', { class: 'ja-box ja-box--o' }, ordHead,
    h('table', { class: 'ja-t' }, th(['', 'ja-mkc'], ['id', 'num'], ['customer_id', 'num'], ['amount', 'num']), ordBody));
  const bucketsEl = h('div', { class: 'ja-buckets', style: { '--ja-nb': NB } });
  const tmpEl = h('div', { class: 'ja-tmp' });
  const memNote = h('p', { class: 'ja-mem' });
  const hashBox = h('div', { class: 'ja-hash' }, h('p', { class: 'ja-h' }, '雜湊表', h('small', {}, `（示意：雜湊值 = id % ${NB}）`)), bucketsEl, memNote, tmpEl);
  const stage = h('div', { class: 'ja-stage' });

  const custRows = new Map();
  const ordRows = new Map();
  D.customers.forEach((c) => {
    const mk = h('span', { class: 'ja-mk' });
    const tr = h('tr', {}, h('td', { class: 'ja-mkc' }, mk), h('td', { class: 'num' }, String(c.id)), h('td', {}, c.name), h('td', {}, c.city));
    custRows.set(c.id, { tr, mk });
    custBody.append(tr);
  });
  D.orders.forEach((o) => {
    const mk = h('span', { class: 'ja-mk' });
    const tr = h('tr', {}, h('td', { class: 'ja-mkc' }, mk), h('td', { class: 'num' }, String(o.id)), h('td', { class: 'num' }, String(o.cid)), h('td', { class: 'num' }, fmt(o.amount)));
    ordRows.set(o.id, { tr, mk });
    ordBody.append(tr);
  });

  /* --- 說明、控制、計數、結果 --- */
  const phaseEl = h('span', { class: 'ja-phase' });
  const sayText = h('span');
  const say = h('p', { class: 'ja-say', 'aria-live': 'polite' }, phaseEl, sayText);
  const btnReset = h('button', { type: 'button', class: 'ac-btn' }, '重來');
  const btnPrev = h('button', { type: 'button', class: 'ac-btn', 'aria-label': '上一步' }, '◀ 上一步');
  const btnPlay = h('button', { type: 'button', class: 'ac-btn ac-btn--primary ja-play' }, '▶ 播放');
  const btnNext = h('button', { type: 'button', class: 'ac-btn', 'aria-label': '下一步' }, '下一步 ▶');
  const speedSel = h('select', { class: 'ja-speed', 'aria-label': '播放速度' },
    ...SPEEDS.map(([v, t]) => h('option', { value: v, selected: v === '1' }, t)));
  const scrub = h('input', { type: 'range', class: 'ja-scrub', min: '0', max: '1', value: '0', 'aria-label': '跳到第幾步' });
  const posEl = h('span', { class: 'ja-pos' });
  const ctrl = h('div', { class: 'ja-ctrl' }, btnReset, btnPrev, btnPlay, btnNext, speedSel, h('div', { class: 'ja-seek' }, scrub, posEl));
  const countEl = h('div', { class: 'ja-count', 'aria-label': '計數' });
  const resHead = h('p', { class: 'ja-h' });
  const resBody = h('tbody');
  const resEmpty = h('p', { class: 'ja-empty' }, '還沒有任何一列。');
  const resCheck = h('p', { class: 'ja-check' });
  const resTable = h('table', { class: 'ja-t' }, th(['訂單 id', 'num'], ['顧客'], ['城市'], ['amount', 'num']), resBody);
  const res = h('div', { class: 'ja-res' }, resHead, resTable, resEmpty, resCheck);
  panel.append(top, stage, say, ctrl, countEl, res);

  /* --- 三種做法對照 --- */
  const sumBody = h('tbody');
  const sumNote = h('p', { class: 'ja-note' });
  const scale = h('details', { class: 'ja-scale' },
    h('summary', {}, '放大到 shop 的規模會怎樣？'),
    h('ul', {},
      h('li', { html: inlineMd('customers 5 萬筆、orders 50 萬筆，Nested Loop 而內層**沒有索引**：5 萬 × 50 萬 ＝ **250 億**次比對。') }),
      h('li', { html: inlineMd('Nested Loop、內層**有索引**：5 萬次索引查找（每次讀 3、4 個索引頁），不必碰其他訂單。') }),
      h('li', { html: inlineMd('Hash Join：建表 5 萬次＋探測 50 萬次 ＝ 55 萬次雜湊，每筆訂單只跟一個桶裡的幾筆比。') }),
      h('li', { html: inlineMd('Merge Join：兩邊已排序時約 55 萬次比對；要排序 50 萬筆，另加約 50 萬 × log₂(50 萬) ≈ 950 萬次比較。') })),
    h('p', { class: 'ja-note' }, '這是量級估算，不是實測；下面的實測會看到真實的時間差。'));
  const sum = h('div', { class: 'ja-sum' },
    h('h4', {}, '三種做法對照（同一份資料）'),
    h('table', { class: 'ja-sumt' },
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, '演算法'), h('th', { scope: 'col', class: 'num' }, '比對'), h('th', { scope: 'col' }, '其他工作'), h('th', { scope: 'col', class: 'num' }, '結果'))),
      sumBody),
    sumNote, scale);
  root.append(sum);

  /* --- 繪製 --- */
  const OPT_TEXT = {
    nl: '內層 orders 有 customer_id 索引',
    hash: 'work_mem 不夠：分成 2 個 batch',
    merge: 'orders 已依 customer_id 排好序（有索引）',
  };
  const PLAN = {
    nl: (o) => (o
      ? '對應的計畫：`Nested Loop` → 外層 `Seq Scan on customers`，內層 `Index Scan using orders_customer_id_idx`（`loops=5`）'
      : '對應的計畫：`Nested Loop` → 外層 `Seq Scan on customers`，內層 `Seq Scan on orders`（`loops=5`）'),
    hash: (o) => `對應的計畫：\`Hash Join\`（\`Hash Cond: (o.customer_id = c.id)\`）→ \`Seq Scan on orders\`＋\`Hash\` ← \`Seq Scan on customers\`（\`Buckets: ${NB}  Batches: ${o ? 2 : 1}\`）`,
    merge: (o) => (o
      ? '對應的計畫：`Merge Join`（`Merge Cond: (c.id = o.customer_id)`）→ `Index Scan using customers_pkey`＋`Index Scan using orders_customer_id_idx`'
      : '對應的計畫：`Merge Join`（`Merge Cond: (c.id = o.customer_id)`）→ `Index Scan using customers_pkey`＋`Sort` ← `Seq Scan on orders`'),
  };
  const HEADS = {
    nl: ['customers', '外層', 'orders', '內層'],
    hash: ['customers', 'Build：建雜湊表', 'orders', 'Probe：逐筆探測'],
    merge: ['customers', '依 id 排序', 'orders', '依 customer_id 排序'],
  };

  function setupTab() {
    optInput.checked = opts[tab];
    optText.textContent = OPT_TEXT[tab];
    const [cn, cs, on, os] = HEADS[tab];
    custHead.replaceChildren(cn, h('small', {}, `${cs}，${D.customers.length} 筆`));
    ordHead.replaceChildren(on, h('small', {}, `${os}，${D.orders.length} 筆`));
    stage.replaceChildren(custBox, ...(tab === 'hash' ? [hashBox] : []), ordBox);
    frames = build(tab);
    i = Math.min(pos[tab], frames.length - 1);
    scrub.max = String(frames.length - 1);
    planLine.innerHTML = inlineMd(PLAN[tab](opts[tab]));
    lastOrder = null;
    render(false);
  }

  let lastOrder = null;
  let lastN = null;
  function placeOrders(order, animate) {
    const key = order.join(',');
    if (key === lastOrder) return;
    const first = new Map();
    if (animate) ordRows.forEach((r, id) => first.set(id, r.tr.getBoundingClientRect().top));
    order.forEach((id) => { const r = ordRows.get(id); if (r) ordBody.append(r.tr); });
    lastOrder = key;
    if (!animate) return;
    ordRows.forEach((r, id) => {
      const dy = first.get(id) - r.tr.getBoundingClientRect().top;
      if (!dy || typeof r.tr.animate !== 'function') return;
      r.tr.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.7,.2,1)' });
    });
  }

  const CNT = {
    nl: (f) => [['比對次數', f.n.cmp, true], ['內層執行（loops）', f.n.loops], ...(opts.nl ? [['索引查找', f.n.idx]] : [])],
    hash: (f) => [['雜湊計算', f.n.hash, true], ['比對次數', f.n.cmp, true], ...(opts.hash ? [['暫存檔寫入', f.n.tw], ['暫存檔讀回', f.n.tr]] : [])],
    merge: (f) => [['比對次數', f.n.cmp, true], ...(opts.merge ? [] : [['排序比較', f.n.sort]])],
  };

  function render(forward) {
    const f = frames[i];
    const still = ctx.reducedMotion;
    // 列的狀態與標記
    custRows.forEach(({ tr, mk }, id) => {
      tr.className = f.cs[id] ? `is-${f.cs[id]}` : '';
      mk.textContent = f.cm[id] || '';
    });
    ordRows.forEach(({ tr, mk }, id) => {
      tr.className = f.os[id] ? `is-${f.os[id]}` : '';
      mk.textContent = f.om[id] || '';
    });
    placeOrders(f.order, forward && f.sorted && !still);
    // 雜湊桶與暫存檔
    if (tab === 'hash' && f.buckets) {
      bucketsEl.replaceChildren(...f.buckets.map((b, k) => h('div', { class: `ja-bk${k === f.bhi ? ' is-on' : ''}` },
        h('div', { class: 'ja-bk__h' }, `桶 ${k}`),
        h('div', { class: 'ja-chips' }, ...b.map((cid) => {
          const s = f.chip[cid];
          const cls = s === 'new' && !forward ? '' : s ? ` is-${s}` : '';
          return h('span', { class: `ja-chip${cls}` }, String(cid));
        })))));
      memNote.textContent = f.batch != null ? `記憶體裡：batch ${f.batch}（另一個 batch 在暫存檔裡等）` : '';
      memNote.hidden = !memNote.textContent;
      tmpEl.hidden = !f.temp;
      if (f.temp) {
        tmpEl.replaceChildren(
          h('div', { class: 'ja-tf' }, h('div', { class: 'ja-bk__h' }, '暫存檔：customers（batch 1）'),
            h('div', { class: 'ja-chips' }, ...(f.temp.c.length ? f.temp.c.map((x) => h('span', { class: 'ja-chip' }, String(x))) : [h('span', { class: 'ja-mem' }, '（空）')]))),
          h('div', { class: 'ja-tf' }, h('div', { class: 'ja-bk__h' }, '暫存檔：orders（batch 1）'),
            h('div', { class: 'ja-chips' }, ...(f.temp.o.length ? f.temp.o.map((x) => h('span', { class: 'ja-chip' }, String(x))) : [h('span', { class: 'ja-mem' }, '（空）')]))));
      }
    }
    // 說明
    phaseEl.textContent = f.phase;
    sayText.innerHTML = inlineMd(f.say);
    say.classList.toggle('is-done', f.done);
    // 控制
    btnPrev.disabled = i === 0;
    btnNext.disabled = i === frames.length - 1;
    btnReset.disabled = i === 0;
    scrub.value = String(i);
    posEl.textContent = `第 ${i + 1}／${frames.length} 步`;
    // 計數
    const items = CNT[tab](f);
    countEl.replaceChildren(...items.map(([label, v, key], k) => {
      const prev = lastN && lastN[k];
      return h('span', { class: `ja-cnt${key ? ' is-key' : ''}${forward && prev != null && prev !== v ? ' is-bump' : ''}` }, label, h('b', {}, String(v)));
    }), h('span', { class: 'ja-cnt' }, '已輸出', h('b', {}, `${f.out.length} 列`)));
    lastN = items.map((x) => x[1]);
    // 結果表
    resHead.replaceChildren('結果', h('small', {}, `${f.out.length} 列，照產生的順序`));
    resBody.replaceChildren(...f.out.map((oid) => {
      const o = D.orders.find((x) => x.id === oid);
      const c = custOf(D, o.cid);
      return h('tr', { class: forward && f.fresh === oid ? 'is-fresh' : '' },
        h('td', { class: 'num' }, String(o.id)), h('td', {}, c ? c.name : '?'), h('td', {}, c ? c.city : '?'), h('td', { class: 'num' }, fmt(o.amount)));
    }));
    resEmpty.hidden = f.out.length > 0;
    resTable.hidden = f.out.length === 0;
    if (f.done) {
      const same = f.out.length === D.expected.length && [...f.out].sort((a, b) => a - b).join() === [...D.expected].sort((a, b) => a - b).join();
      resCheck.textContent = same
        ? `✓ 和 PostgreSQL 實跑同一個 JOIN 的結果相同（${D.expected.length} 列${fromRun ? '，見 runs/sample.json' : ''}）；列的順序因演算法而異。`
        : '結果和實跑紀錄不一致（請回報這個問題）。';
      resCheck.hidden = false;
      if (!done[tab]) { done[tab] = true; persist(); }
    } else resCheck.hidden = true;
    tabBtns.forEach((b, k) => { b.lastChild.textContent = done[TABS[k].key] ? '✓' : ''; });
    renderSummary();
  }

  function finalOf(key) { const fs = key === tab ? frames : build(key); return fs[fs.length - 1]; }

  function renderSummary() {
    const rows = TABS.map((t) => {
      if (!done[t.key]) {
        return h('tr', { class: t.key === tab ? 'is-cur' : '' }, h('td', { class: 'ja-algo' }, t.label),
          h('td', { colspan: '3', class: 'ja-wait' }, '把這個分頁播到最後就會填上'));
      }
      const f = finalOf(t.key);
      const o = opts[t.key];
      const other = t.key === 'nl' ? (o ? `索引查找 ${f.n.idx} 次` : `內層掃了 ${f.n.loops} 輪`)
        : t.key === 'hash' ? `雜湊 ${f.n.hash} 次${o ? `、暫存檔寫 ${f.n.tw}／讀 ${f.n.tr} 筆` : ''}`
          : (o ? '兩邊已排序，不用排' : `排序比較 ${f.n.sort} 次`);
      return h('tr', { class: t.key === tab ? 'is-cur' : '' }, h('td', { class: 'ja-algo' }, t.label),
        h('td', { class: 'num' }, String(f.n.cmp)), h('td', {}, other), h('td', { class: 'num' }, `${f.out.length} 列`));
    });
    sumBody.replaceChildren(...rows);
    const all = TABS.every((t) => done[t.key]);
    sumNote.className = `ja-note${all ? ' is-ok' : ''}`;
    sumNote.innerHTML = inlineMd(all
      ? '三種做法輸出的是**同樣的 8 列**（只有順序不同）：演算法不同、答案一樣，差別在做了多少工。切換上面的選項（索引、work_mem、排序）再播一次，看哪一格變了。'
      : '先猜猜看：哪一種的比對次數最多？把三個分頁都播到最後，這張表就會填滿。');
  }

  /* --- 播放 --- */
  function stop() {
    if (timer) { clearTimeout(timer); timer = null; }
    btnPlay.textContent = '▶ 播放';
    btnPlay.setAttribute('aria-pressed', 'false');
    say.setAttribute('aria-live', 'polite');
  }
  function tick() {
    if (i >= frames.length - 1) { stop(); return; }
    go(i + 1, true);
    timer = i >= frames.length - 1 ? null : setTimeout(tick, BASE_MS / speed);
    if (!timer) stop();
  }
  function play() {
    if (i >= frames.length - 1) go(0, false);
    btnPlay.textContent = '❚❚ 暫停';
    btnPlay.setAttribute('aria-pressed', 'true');
    say.setAttribute('aria-live', 'off'); // 播放中不逐句朗讀，暫停後再恢復
    timer = setTimeout(tick, Math.min(400, BASE_MS / speed));
  }
  function go(n, forward) {
    i = Math.max(0, Math.min(frames.length - 1, n));
    pos[tab] = i;
    render(forward);
  }

  btnPlay.addEventListener('click', () => (timer ? stop() : play()), { signal: ctx.signal });
  btnNext.addEventListener('click', () => { stop(); go(i + 1, true); }, { signal: ctx.signal });
  btnPrev.addEventListener('click', () => { stop(); go(i - 1, false); }, { signal: ctx.signal });
  btnReset.addEventListener('click', () => { stop(); go(0, false); }, { signal: ctx.signal });
  speedSel.addEventListener('change', () => { speed = Number(speedSel.value) || 1; }, { signal: ctx.signal });
  scrub.addEventListener('input', () => { stop(); const n = Number(scrub.value); go(n, n === i + 1); }, { signal: ctx.signal });
  optInput.addEventListener('change', () => {
    stop();
    opts[tab] = optInput.checked;
    pos[tab] = 0;
    persist();
    setupTab();
  }, { signal: ctx.signal });

  const tl = setupTablist(tabList, tabBtns, null, (k) => {
    stop();
    tab = TABS[k].key;
    tabBtns.forEach((b) => b.setAttribute('aria-controls', panelId));
    panel.setAttribute('aria-labelledby', tabBtns[k].id);
    persist();
    setupTab();
  });
  tl.select(TABS.findIndex((t) => t.key === tab));

  return () => { stop(); root.remove(); style.remove(); };
}
