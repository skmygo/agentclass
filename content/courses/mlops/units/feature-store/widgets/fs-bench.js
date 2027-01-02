// 第 08 節：驗收台。三件交件，讀者改「怎麼驗」「ttl 給幾天」「放在哪裡算」，畫面即時重算結果。
// 沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/feature-store/feature-store_ext.py）末節三個挑戰：
//   1. 加一個特徵欄位（四步，第四步是全量 materialize），驗收線上拿得到值而不是 None
//   2. 把 ttl 改成 1 天，數訓練集少了幾筆；ttl 該給多少
//   3. 「這次購物車金額 ÷ 平均客單價」這種查詢當下才知道的特徵，做成現算特徵
// 依據（簡化的示意，不是實測；這次沒有新的實跑紀錄）：
//   - 第 1 件：第 07 節「做完 apply 之後」那張表（離線每次重讀來源；什麼都不做線上沒有；incremental 之後線上是 None；
//     全量之後才有）；第 06 節：查不到不報錯、回 None，被補成 0 會看起來很正常。三份交件版本是假設的。
//   - 第 2 件：第 04 節實測 360 筆進、ttl 3 天 356 筆出、1 天 341 筆出；過期的列整列拿掉、不是填成缺值；
//     起點是更新週期 × 2～3（每天更新 → 3 天）。其他 ttl 沒有實測，只給推得出的範圍：
//     ttl 越長，有效的快照只會一樣或更多，所以 2 天介於 341～356、4 天以上介於 356～360。
//   - 第 3 件：第 07 節現算特徵的判準（算它要多久；存一份會多一個不同步的地方）；第 01 節兩份實作就會不一致；
//     第 06 節線上有 50 毫秒可以回答。三種特徵與放法的組合是假設的情況。
// 改內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const CSS = `
.fb { display: grid; gap: .8rem; line-height: 1.6; }
.fb p { margin: 0; }
.fb [hidden] { display: none !important; }
.fb-fine { font-size: .86rem; color: var(--ac-fg-muted); }
.fb-box { display: grid; gap: .55rem; padding: .7rem .8rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.fb-h { font-weight: 700; }
.fb-ctl { display: grid; gap: .3rem; }
.fb-ctl-l { font-size: .92rem; font-weight: 600; }
.fb-sel { min-height: 44px; width: 100%; max-width: 100%; padding: .35rem .5rem; font: inherit; color: var(--ac-fg); background: var(--ac-surface); border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); }
.fb-sel:focus-visible, .fb-chk input:focus-visible, .fb-range:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.fb-chk { display: flex; align-items: center; gap: .55rem; min-height: 44px; padding: .25rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); cursor: pointer; }
.fb-chk input { width: 1.2rem; height: 1.2rem; flex: none; accent-color: var(--ac-accent); }
.fb-chk span { overflow-wrap: anywhere; }
.fb-rng { display: flex; align-items: center; gap: .5rem; }
.fb-rng .ac-btn { min-height: 44px; min-width: 44px; justify-content: center; }
.fb-range { flex: 1; min-width: 0; min-height: 44px; accent-color: var(--ac-accent); }
.fb-val { min-width: 3.2em; text-align: right; font-weight: 700; }
.fb-line { font-size: .9rem; padding: .3rem .55rem; border-left: 3px solid var(--ac-accent); background: var(--ac-surface); border-radius: var(--ac-radius-sm); }
.fb-line.is-ok { border-left-color: var(--ac-ok); }
.fb-line.is-bad { border-left-color: var(--ac-danger); }
.fb-line.is-warn { border-left-color: var(--ac-warn); }
.fb-sum { display: grid; gap: .35rem; padding: .55rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.fb-sum.is-ok { border-left-color: var(--ac-ok); }
.fb-sum.is-bad { border-left-color: var(--ac-danger); }
.fb-sum.is-warn { border-left-color: var(--ac-warn); }
.fb-gbtns { display: grid; gap: .4rem; }
.fb-gbtns .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .4rem; }
.fb-gbtns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.fb-cards { display: grid; gap: .5rem; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); margin: 0; padding: 0; list-style: none; }
.fb-card { display: grid; gap: .3rem; align-content: start; padding: .55rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.fb-card.is-good { border-color: var(--ac-ok); }
.fb-card.is-miss { border-color: var(--ac-danger); border-width: 2px; }
.fb-card.is-cur { border-color: var(--ac-accent); border-width: 2px; }
.fb-card-h { font-weight: 700; font-size: .95rem; }
.fb-card-h small { display: block; font-weight: 400; font-size: .85rem; color: var(--ac-fg-muted); }
.fb-tag { justify-self: start; font-size: .84rem; font-weight: 600; padding: .05rem .5rem; border-radius: 999px; border: 1px solid var(--ac-border); }
.fb-tag.is-ok { color: var(--ac-ok); border-color: var(--ac-ok); }
.fb-tag.is-bad { color: var(--ac-danger); border-color: var(--ac-danger); }
.fb-tag.is-warn { color: var(--ac-warn); border-color: var(--ac-warn); }
.fb-kv { display: grid; gap: .1rem; margin: 0; padding: 0; list-style: none; font-size: .88rem; }
.fb-kv li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 .6rem; }
.fb-kv b { font-weight: 600; overflow-wrap: anywhere; }
.fb-kv .is-ok { color: var(--ac-ok); }
.fb-kv .is-bad { color: var(--ac-danger); }
.fb-kv .is-warn { color: var(--ac-warn); }
.fb-tasks { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; font-size: .92rem; }
.fb-tasks li { display: grid; padding: .3rem .5rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.fb-st { font-size: .86rem; font-weight: 600; color: var(--ac-fg-muted); }
.fb-st.is-ok { color: var(--ac-ok); }
.fb-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.fb-foot .ac-btn { min-height: 44px; }
`;

const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const names = (list) => list.map((o) => o.name).join('、');

// ── 第 1 件：新欄位上線了沒 ──
const V1 = [
  { id: 'full', name: '甲', desc: 'apply 之後補跑了一次全量 materialize', good: true },
  { id: 'none', name: '乙', desc: 'apply 之後什麼都沒再做' },
  { id: 'incr', name: '丙', desc: 'apply 之後只靠排程照常跑 materialize_incremental' },
];
const C1 = [
  { key: 'log', label: '看線上服務的錯誤紀錄' },
  { key: 'offline', label: '離線查一位客戶的新欄位（訓練那條路）' },
  { key: 'online', label: '線上查一位客戶的新欄位（上線那條路）' },
  { key: 'fill', label: '線上查到之後，先把拿不到的值補成 0 再看' },
];
const C1_LABEL = { log: '錯誤紀錄', offline: '離線的新欄位', online: '線上的新欄位' };
function online1(vid, fill) {
  if (vid === 'full') return { show: '有真的值', sig: 'num', tone: 'ok' };
  if (fill) return { show: '0（拿不到，被補成 0）', sig: 'num', tone: 'warn' };
  return vid === 'none' ? { show: '沒有值', sig: 'none', tone: 'bad' } : { show: 'None', sig: 'None', tone: 'bad' };
}
function observe1(ev) {
  return V1.map((v) => {
    const rows = [];
    if (ev.log) rows.push([C1_LABEL.log, '沒有錯誤', '']);
    if (ev.offline) rows.push([C1_LABEL.offline, '有值', '']);
    let on = null;
    if (ev.online) { on = online1(v.id, ev.fill); rows.push([C1_LABEL.online, on.show, on.tone]); }
    return { ...v, rows, sig: [ev.log ? 'L' : '', ev.offline ? 'O' : '', on ? on.sig : ''].join('|') };
  });
}
const misfits = (obs) => {
  const g = obs.find((o) => o.good);
  return obs.filter((o) => !o.good && o.sig === g.sig);
};

// ── 第 2 件：ttl 改短要不要接受 ──（第 04 節實測：360 進；3 天 356 出、1 天 341 出）
const IN2 = 360;
const OUT2 = { 1: 341, 3: 356 };
const TTL_MIN = 1;
const TTL_MAX = 7;
function out2(ttl) {
  if (OUT2[ttl]) return { exact: OUT2[ttl], lo: OUT2[ttl], hi: OUT2[ttl] };
  if (ttl === 2) return { exact: null, lo: 341, hi: 356 };
  return { exact: null, lo: 356, hi: IN2 };
}
function rule2(ttl) {
  if (ttl < 2) {
    return { tone: 'warn', short: '比起點短', text: `${ttl} 天比第 04 節的起點短（每天更新 × 2～3＝2～3 天）：正常的更新延遲，例如批次晚跑一小時，就會讓大量樣本沒有特徵。` };
  }
  if (ttl <= 3) return { tone: 'ok', short: '在起點範圍內', text: `${ttl} 天在第 04 節的起點範圍內（每天更新 × 2～3＝2～3 天）。` };
  return { tone: 'warn', short: '比起點長', text: `${ttl} 天比第 04 節的起點長（每天更新 × 2～3＝2～3 天）：上游停更 ${ttl} 天以內，模型都還在用舊值硬撐，而且不知道自己在用舊資料。` };
}
function countText(ttl) {
  const o = out2(ttl);
  if (o.exact) {
    const lost = IN2 - o.exact;
    const cmp = ttl === 1
      ? `比 ttl 3 天（${OUT2[3]} 筆）多少了 ${OUT2[3] - OUT2[1]} 筆。`
      : `這 ${lost} 筆是上游那幾天壞掉、快照超過 3 天沒更新的事件（第 04 節）。`;
    return `進去 ${IN2} 筆、出來 ${o.exact} 筆，少了 ${lost} 筆；${cmp}`;
  }
  if (ttl === 2) return `課文只實測過 1 天和 3 天。2 天介於兩者之間：出來 ${o.lo}～${o.hi} 筆，要真的跑一次才知道確切少了幾筆。`;
  return `課文沒有實測 ${ttl} 天。ttl 越長，被拿掉的只會一樣或更少：出來 ${o.lo}～${o.hi} 筆，要真的跑一次才知道確切少了幾筆。`;
}
function isnaText(ttl) {
  if (OUT2[ttl]) return `缺值檢查是 0。過期的列是整列拿掉、不是填成缺值，留下來的 ${OUT2[ttl]} 筆都有值，看不出少了幾筆。`;
  return '過期的列是整列拿掉、不是填成缺值，這一項看不出少了幾筆。';
}
const ERR2 = '沒有報錯。過期不會報錯，ttl 改幾天都一樣，看不出少了幾筆。';
// 目前看的幾項，看不看得出確切少了幾筆
const reveal2 = (ev) => ev.count && Boolean(out2(ev.ttl).exact);
function lossView2(ev) {
  if (!ev.count) return '看不出少了幾筆';
  const o = out2(ev.ttl);
  return o.exact ? `看得出少了 ${IN2 - o.exact} 筆` : `只知道少了 ${IN2 - o.hi}～${IN2 - o.lo} 筆`;
}

// ── 第 3 件：結帳當下才知道的特徵放哪裡算 ──（假設的組合）
const F3 = {
  avg: { label: '平均客單價', sub: '總金額 ÷ 訂單數，兩個已經存好的特徵相除' },
  cart: { label: '這次購物車金額 ÷ 平均客單價', sub: '購物車金額要到結帳那一刻才知道' },
  scan: { label: '要掃三個月訂單表才算得出的特徵', sub: '算一次要很久' },
};
const W3 = {
  store: '每天批次算好存起來',
  now: '定義成現算特徵',
  svc: '線上服務的程式裡自己算',
};
// [訓練那邊, 線上那邊, 兩邊是不是同一份邏輯, [結論色, 結論]]
const M3 = {
  avg: {
    store: [['拿得到', 'ok'], ['拿得到', 'ok'], ['是，但多存了一份', 'warn'],
      ['warn', '用得了，但這一欄是另外兩欄算出來的，存一份等於多一個可能跟另外兩欄不同步的地方（第 07 節）。相除是四則運算，現算就好。']],
    now: [['拿得到', 'ok'], ['拿得到，當場算很快', 'ok'], ['是', 'ok'],
      ['ok', '相除是四則運算，查詢時當場算，離線與線上自動套同一份邏輯，也不會跟另外兩欄不同步。']],
    svc: [['要另寫一份', 'bad'], ['拿得到', 'ok'], ['不是，兩份實作', 'bad'],
      ['bad', '同一個特徵寫了兩份，訓練一份、上線一份，遲早對不上，正是第 01 節的訓練／上線不一致。']],
  },
  cart: {
    store: [['算不出來', 'bad'], ['算不出來', 'bad'], ['兩邊都算不出來', 'bad'],
      ['bad', '批次跑的時候客戶還沒結帳，這次的購物車金額根本不存在，存不進去。']],
    now: [['拿得到，查詢當下算', 'ok'], ['拿得到，查詢當下算', 'ok'], ['是', 'ok'],
      ['ok', '購物車金額要到查詢當下才拿得到，現算特徵正好就是在查詢時當場算；跟存好的平均客單價相除是四則運算，很快。訓練和上線走同一份定義。']],
    svc: [['要另寫一份', 'bad'], ['拿得到', 'ok'], ['不是，兩份實作', 'bad'],
      ['bad', '線上算得出來，可是訓練那邊得另寫一份同樣的除法。兩份實作，就是第 01 節的訓練／上線不一致。']],
  },
  scan: {
    store: [['拿得到', 'ok'], ['拿得到，毫秒內', 'ok'], ['是', 'ok'],
      ['ok', '算一次要很久的特徵，就批次算好存起來（第 07 節）。線上只讀存好的那一筆，來得及在毫秒內回答。']],
    now: [['拿得到，但很慢', 'warn'], ['來不及回答', 'bad'], ['是', 'ok'],
      ['bad', '每次查詢都要掃三個月的訂單表，線上只有 50 毫秒可以回答（第 06 節），等不到它算完。第 07 節的判準是「算它要多久」。']],
    svc: [['要另寫一份', 'bad'], ['來不及回答', 'bad'], ['不是，兩份實作', 'bad'],
      ['bad', '既慢又多一份實作：線上等不到它算完，訓練那邊還得再寫一份。']],
  },
};
const TONE_WORD = { ok: '最合適', warn: '用得了，但有缺點', bad: '不行' };
const slowOnline = (f, w) => Boolean(w) && M3[f][w][1][0] === '來不及回答';

const CASES = [
  { no: 1, title: '新欄位上線了沒' },
  { no: 2, title: 'ttl 改短要不要接受' },
  { no: 3, title: '結帳當下才知道的特徵放哪裡算' },
];

const defaultEv = () => ({
  1: { log: true, offline: true, online: false, fill: false },
  2: { ttl: 1, err: true, isna: true, count: false },
  3: { feat: 'cart', way: null }, // way 一開始沒選：讀者自己選了放法，才標出合不合適
});

// 先猜：只放第 1、2 件。揭曉時用同一個模擬算讀者猜的那一種驗法
const GUESS = {
  1: {
    q: '先猜：要看到哪一個，才分得出乙、丙跟甲不一樣？',
    options: [
      { id: 'on', label: '在線上查一位客戶，新欄位是真的值', ev: { log: false, offline: false, online: true, fill: false } },
      { id: 'off', label: '離線查一位客戶，新欄位查得到值', ev: { log: false, offline: true, online: false, fill: false } },
      { id: 'log', label: '線上服務的錯誤紀錄一筆都沒有', ev: { log: true, offline: false, online: false, fill: false } },
    ],
  },
  2: {
    q: '先猜：ttl 改成 1 天之後，哪一項看得出訓練集少了幾筆？',
    options: [
      { id: 'count', label: '比對進去和出來的筆數', ev: { ttl: 1, err: false, isna: false, count: true } },
      { id: 'isna', label: '看缺值檢查是不是 0', ev: { ttl: 1, err: false, isna: true, count: false } },
      { id: 'err', label: '看查詢時有沒有報錯', ev: { ttl: 1, err: true, isna: false, count: false } },
    ],
  },
};

const TASKS = [
  { id: 't1', c: 1, text: '第 1 件：調出一種驗法，讓乙、丙都露出馬腳', ok: (ev) => misfits(observe1(ev)).length === 0 },
  { id: 't2', c: 1, text: '第 1 件：調出「線上查了，乙、丙卻還是混過去」的驗法', ok: (ev) => ev.online && misfits(observe1(ev)).length > 0 },
  { id: 't3', c: 2, text: '第 2 件：讓畫面看得出 ttl 1 天少了幾筆', ok: (ev) => ev.ttl === 1 && reveal2(ev) },
  { id: 't4', c: 2, text: '第 2 件：把 ttl 調進第 04 節說的起點範圍', ok: (ev, touched) => touched.ttl && ev.ttl >= 2 && ev.ttl <= 3 },
  { id: 't5', c: 3, text: '第 3 件：替「這次購物車金額 ÷ 平均客單價」找到兩邊都拿得到、又是同一份邏輯的放法', ok: (ev) => ev.feat === 'cart' && Boolean(ev.way) && M3.cart[ev.way][3][0] === 'ok' },
  { id: 't6', c: 3, text: '第 3 件：找出一個該每天批次算好存起來的特徵', ok: (ev) => ev.way === 'store' && M3[ev.feat].store[3][0] === 'ok' },
  { id: 't7', c: 3, text: '第 3 件：找出一個線上來不及回答的組合', ok: (ev) => slowOnline(ev.feat, ev.way) },
];

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);

  let cur = 1;
  let ev = defaultEv();
  let touched = { 1: false, 2: false, 3: false, ttl: false };
  let last = { 1: null, 2: null, 3: null }; // {ctl, before, after}
  let guess = { 1: null, 2: null };
  let locked = { 1: false, 2: false };
  let judged = { 1: null, 2: null };
  // 動過控制項＝看過答案；按「全部重來」不清掉，之後重猜標成看過答案之後的重答、不算數
  let seen = { 1: false, 2: false };
  let guessedAfterSeen = { 1: false, 2: false };
  let done = {};
  let order = {};
  const reshuffle = () => { order = { 1: shuffle(GUESS[1].options), 2: shuffle(GUESS[2].options) }; };
  reshuffle();

  // 每一件「剛才跟現在比」的量：第 1 件混過去幾份、第 2 件看得出少了幾筆、第 3 件結論
  const metric = {
    1: () => misfits(observe1(ev[1])).length,
    2: () => lossView2(ev[2]),
    3: () => (ev[3].way ? `${W3[ev[3].way]}：${TONE_WORD[M3[ev[3].feat][ev[3].way][3][0]]}` : '還沒選放法'),
  };
  function deltaText(c, ctl) {
    const l = last[c];
    if (!l || l.ctl !== ctl) return '';
    if (c === 1) {
      if (l.before === l.after) return l.after ? `（跟剛才一樣，還是 ${l.after} 份混過去）` : '（跟剛才一樣，沒有一份混過去）';
      return `（混過去的從 ${l.before} 份變成 ${l.after} 份）`;
    }
    if (l.before === l.after) return `（跟剛才一樣：${l.after}）`;
    return `（剛才：${l.before}）`;
  }
  function change(c, ctl, fn) {
    const before = metric[c]();
    fn();
    last = { ...last, [c]: { ctl, before, after: metric[c]() } };
    touched = { ...touched, [c]: true, ...(ctl === 'ttl' ? { ttl: true } : {}) };
    if (c in locked) {
      locked = { ...locked, [c]: true };
      seen = { ...seen, [c]: true };
    }
    for (const t of TASKS) {
      if (t.c === c && !done[t.id] && t.ok(ev[c], touched)) done = { ...done, [t.id]: true };
    }
    render();
    // 手機上：動過的控制項正下方那行結論在畫面外時，捲到剛好看得到
    const line = c === 1 ? line1[ctl] : c === 2 ? (ctl === 'ttl' ? lineTtl : line2[ctl]) : (ctl === 'feat' ? lineFeat : lineWay);
    if (line && typeof window !== 'undefined') {
      const r = line.getBoundingClientRect();
      if (r.bottom > window.innerHeight) line.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
    }
  }

  // ── 共用元素 ──
  const lineEl = () => h('p', { class: 'fb-line', 'aria-live': 'polite' });
  const setLine = (p, text, tone) => { p.className = `fb-line${tone ? ` is-${tone}` : ''}`; p.textContent = text; };
  const chk = (label, onChange) => {
    const input = h('input', { type: 'checkbox' });
    input.addEventListener('change', () => onChange(input.checked));
    return { input, el: h('label', { class: 'fb-chk' }, input, h('span', {}, label)) };
  };
  const sel = (label, items, onChange) => {
    const s = h('select', { class: 'fb-sel', 'aria-label': label }, ...items.map(([v, t]) => h('option', { value: v }, t)));
    s.addEventListener('change', () => onChange(s.value));
    return s;
  };
  const kvList = (rows) => h('ul', { class: 'fb-kv' }, ...rows.map(([k, v, tone]) => h('li', {}, h('span', {}, k), h('b', { class: tone ? `is-${tone}` : '' }, v))));

  // 選哪一件
  const caseSel = sel('看哪一件交件', CASES.map((c) => [String(c.no), `第 ${c.no} 件：${c.title}`]), (v) => { cur = Number(v); render(); });
  const caseLine = lineEl();

  // 先猜
  function guessBox(c) {
    const q = h('p', { class: 'fb-h' }, GUESS[c].q);
    const btns = h('div', { class: 'fb-gbtns', role: 'group', 'aria-label': '先猜一個' });
    const msg = h('p', { class: 'fb-fine', 'aria-live': 'polite' });
    return { el: h('div', { class: 'fb-box' }, q, btns, msg), btns, msg };
  }

  // ── 第 1 件 ──
  const ask1 = h('p', {}, '你請人幫特徵倉加一個新的特徵欄位。交回來說：「來源加了一欄、schema 加了 Field、也 apply 過了，離線查得到新欄位，每一步都沒報錯。」下面三份是可能交回來的版本（假設），合格的是甲。你來決定看哪幾項。');
  const g1 = guessBox(1);
  const ctl1 = {};
  const line1 = {};
  const ctlEls1 = C1.map((c) => {
    ctl1[c.key] = chk(c.label, (v) => change(1, c.key, () => { ev[1] = { ...ev[1], [c.key]: v }; }));
    line1[c.key] = lineEl();
    return h('div', { class: 'fb-ctl' }, ctl1[c.key].el, line1[c.key]);
  });
  const sum1 = h('div', { class: 'fb-sum', role: 'status' });
  const cards1 = h('ul', { class: 'fb-cards' });
  const tasks1 = h('ul', { class: 'fb-tasks' });
  // 這段小字就是第 1 件的答案：動手之後才顯示
  const foot1 = h('p', { class: 'fb-fine' }, '離線每次重讀來源；apply 之後什麼都不做，線上沒有；只跑 materialize_incremental，線上是 None；補跑全量才有值，照第 07 節那張表。線上查不到是回 None、不報錯，被補成 0 會看起來很正常，照第 06 節。');
  const panel1 = h('div', { class: 'fb' },
    h('div', { class: 'fb-box' }, ask1), g1.el,
    h('div', { class: 'fb-box' }, h('p', { class: 'fb-h' }, '你要看哪幾項'), ...ctlEls1),
    sum1, h('p', { class: 'fb-h' }, '三份版本各看到什麼'), cards1, tasks1, foot1);

  // ── 第 2 件 ──
  const ask2 = h('p', {}, '你請人把 ttl 從 3 天改成 1 天，想讓模型只用比較新的特徵。交回來說：「改好了，查詢沒報錯，缺值檢查是 0。」這份資料每天更新一次，進去的事件是 360 筆。你來決定 ttl 給幾天、看哪幾項。');
  const g2 = guessBox(2);
  const ttlRange = h('input', { type: 'range', class: 'fb-range', min: String(TTL_MIN), max: String(TTL_MAX), step: '1', 'aria-label': 'ttl 給幾天' });
  const ttlVal = h('span', { class: 'fb-val', 'aria-hidden': 'true' });
  const setTtl = (n) => {
    const v = Math.max(TTL_MIN, Math.min(TTL_MAX, n));
    change(2, 'ttl', () => { ev[2] = { ...ev[2], ttl: v }; });
  };
  ttlRange.addEventListener('input', () => setTtl(Number(ttlRange.value)));
  const ttlMinus = h('button', { type: 'button', class: 'ac-btn', 'aria-label': 'ttl 少一天' }, '−');
  const ttlPlus = h('button', { type: 'button', class: 'ac-btn', 'aria-label': 'ttl 多一天' }, '＋');
  ttlMinus.addEventListener('click', () => setTtl(ev[2].ttl - 1));
  ttlPlus.addEventListener('click', () => setTtl(ev[2].ttl + 1));
  const lineTtl = lineEl();
  const C2 = [
    { key: 'err', label: '看查詢時有沒有報錯' },
    { key: 'isna', label: '看缺值檢查' },
    { key: 'count', label: '比對進去和出來的筆數' },
  ];
  const ctl2 = {};
  const line2 = {};
  const ctlEls2 = C2.map((c) => {
    ctl2[c.key] = chk(c.label, (v) => change(2, c.key, () => { ev[2] = { ...ev[2], [c.key]: v }; }));
    line2[c.key] = lineEl();
    return h('div', { class: 'fb-ctl' }, ctl2[c.key].el, line2[c.key]);
  });
  const sum2 = h('div', { class: 'fb-sum', role: 'status' });
  const cards2 = h('ul', { class: 'fb-cards' });
  const cardsH2 = h('p', { class: 'fb-h' });
  const foot2 = h('p', { class: 'fb-fine' });
  const tasks2 = h('ul', { class: 'fb-tasks' });
  const panel2 = h('div', { class: 'fb' },
    h('div', { class: 'fb-box' }, ask2), g2.el,
    h('div', { class: 'fb-box' },
      h('div', { class: 'fb-ctl' }, h('span', { class: 'fb-ctl-l' }, 'ttl 給幾天'), h('div', { class: 'fb-rng' }, ttlMinus, ttlRange, ttlPlus, ttlVal), lineTtl),
      h('p', { class: 'fb-h' }, '你要看哪幾項'), ...ctlEls2),
    sum2, cardsH2, cards2, tasks2, foot2);

  // ── 第 3 件 ──
  const ask3 = h('p', {}, '你想加一個特徵：「這次購物車金額 ÷ 這位客戶的平均客單價」。購物車金額要到查詢當下（客戶結帳那一刻）才拿得到。另外兩個特徵放在一起比：換特徵、換放法，看訓練和線上兩邊各拿不拿得到、是不是同一份邏輯。');
  const featSel = sel('哪一個特徵', Object.entries(F3).map(([id, f]) => [id, f.label]), (v) => change(3, 'feat', () => { ev[3] = { ...ev[3], feat: v }; }));
  const waySel = sel('放在哪裡算', [['', '請選一種放法'], ...Object.entries(W3)], (v) => change(3, 'way', () => { ev[3] = { ...ev[3], way: v || null }; }));
  waySel.options[0].disabled = true;
  const lineFeat = lineEl();
  const lineWay = lineEl();
  const sum3 = h('div', { class: 'fb-sum', role: 'status' });
  const cards3 = h('ul', { class: 'fb-cards' });
  const tasks3 = h('ul', { class: 'fb-tasks' });
  const panel3 = h('div', { class: 'fb' },
    h('div', { class: 'fb-box' }, ask3),
    h('div', { class: 'fb-box' },
      h('div', { class: 'fb-ctl' }, h('span', { class: 'fb-ctl-l' }, '哪一個特徵'), featSel, lineFeat),
      h('div', { class: 'fb-ctl' }, h('span', { class: 'fb-ctl-l' }, '放在哪裡算'), waySel, lineWay)),
    sum3, h('p', { class: 'fb-h' }, '同一個特徵，三種放法比一比'), cards3, tasks3,
    h('p', { class: 'fb-fine' }, '三種特徵和三種放法的組合是假設的情況；判準照第 07 節（算它要多久、存一份會多一個不同步的地方）、第 01 節（同一個特徵兩份實作就會不一致）與第 06 節（線上有 50 毫秒可以回答）。'));

  const panels = { 1: panel1, 2: panel2, 3: panel3 };
  const count = h('span', { class: 'fb-fine' });
  const reset = h('button', { type: 'button', class: 'ac-btn' }, '全部重來');
  reset.addEventListener('click', () => {
    ev = defaultEv();
    touched = { 1: false, 2: false, 3: false, ttl: false };
    last = { 1: null, 2: null, 3: null };
    guess = { 1: null, 2: null };
    locked = { 1: false, 2: false };
    judged = { 1: null, 2: null };
    guessedAfterSeen = { 1: false, 2: false };
    done = {};
    reshuffle();
    render();
  });

  el.append(h('div', { class: 'fb' },
    h('p', { class: 'fb-fine' }, '這是簡化的示意，不是實測：交件的版本和組合是假設的，結果照課文第 01、04、06、07 節的規則與數字算。可以先猜，也可以直接動手。'),
    h('div', { class: 'fb-ctl' }, h('span', { class: 'fb-ctl-l' }, '看哪一件交件'), caseSel, caseLine),
    panel1, panel2, panel3,
    h('div', { class: 'fb-foot' }, count, reset)));

  // ── 猜題 ──
  function judge(c, opt) {
    if (c === 1) {
      const obs = observe1(opt.ev);
      const m = misfits(obs);
      if (m.length) return { ok: false, text: `照這樣驗，三份看到的都是「${obs[0].rows.map((r) => r[1]).join('、')}」，乙、丙會被收下。` };
      return { ok: true, text: `照這樣驗，${obs.map((o) => `${o.name}「${o.rows.map((r) => r[1]).join('、')}」`).join('、')}，乙、丙都露出馬腳。` };
    }
    const e = opt.ev;
    if (reveal2(e)) return { ok: true, text: `ttl 1 天時照這樣驗：${countText(e.ttl)}` };
    return { ok: false, text: `ttl 1 天時照這樣驗：${e.isna ? isnaText(e.ttl) : ERR2}` };
  }
  // 什麼時候揭曉：讀者自己調出「看得出來」的畫面之後
  const canJudge = { 1: () => misfits(observe1(ev[1])).length === 0, 2: () => reveal2(ev[2]) };
  const redoTag = (c) => (guessedAfterSeen[c] ? '（這是看過答案之後的重答，不算數）' : '');
  function renderGuess(c, g) {
    const pick = guess[c];
    g.btns.replaceChildren(...order[c].map((o) => {
      const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': String(pick === o.id) }, o.label);
      b.disabled = locked[c];
      b.addEventListener('click', () => {
        if (locked[c]) return;
        guess = { ...guess, [c]: o.id };
        guessedAfterSeen = { ...guessedAfterSeen, [c]: seen[c] };
        render();
      });
      return b;
    }));
    if (pick && !judged[c] && canJudge[c]()) {
      const opt = GUESS[c].options.find((o) => o.id === pick);
      judged = { ...judged, [c]: { label: opt.label, redo: guessedAfterSeen[c], ...judge(c, opt) } };
    }
    const j = judged[c];
    if (j && j.redo) {
      g.msg.textContent = `你猜「${j.label}」（這是看過答案之後的重答，不算數）。${j.text}`;
    } else if (j) {
      g.msg.textContent = `你猜「${j.label}」。${j.text}${j.ok ? '猜對了。' : '所以猜的這一項不夠；你剛才調出來的畫面才看得出來。'}`;
    } else if (!pick && !locked[c] && seen[c]) {
      g.msg.textContent = '你按過「全部重來」，之前已經動手看過結果；這次重猜只是重新來一次，不算猜對猜錯。';
    } else if (pick && locked[c]) {
      g.msg.textContent = `你猜「${GUESS[c].options.find((o) => o.id === pick).label}」${redoTag(c)}，已經鎖住。等你調出看得出差別的畫面，這裡會用同一個模擬對答案。`;
    } else if (pick) {
      g.msg.textContent = `你猜「${GUESS[c].options.find((o) => o.id === pick).label}」${redoTag(c)}。動手調下面任何一項，猜測就鎖住；調出看得出差別的畫面時，這裡會對答案。`;
    } else if (locked[c]) {
      g.msg.textContent = '你已經動手調了，這一題不猜了。';
    } else {
      g.msg.textContent = '可以先選一個，也可以跳過直接動手。';
    }
  }

  function renderTasks(c, list) {
    list.replaceChildren(...TASKS.filter((t) => t.c === c).map((t) => {
      const now = touched[c] && t.ok(ev[c], touched);
      const st = done[t.id] ? (now ? '✓ 調出來過，目前就是這個狀態' : '✓ 調出來過') : '還沒調出來';
      return h('li', {}, h('span', {}, t.text), h('span', { class: `fb-st${done[t.id] ? ' is-ok' : ''}` }, st));
    }));
  }

  // ── 第 1 件的畫面 ──
  function render1() {
    const e = ev[1];
    for (const c of C1) ctl1[c.key].input.checked = e[c.key];
    const obs = observe1(e);
    const m = misfits(obs);
    const seen = C1.filter((c) => c.key !== 'fill' && e[c.key]).map((c) => C1_LABEL[c.key]);
    const tone = m.length ? 'bad' : 'ok';
    foot1.hidden = !touched[1];
    // 還沒動手（也就是還沒猜或剛猜完）：各項只寫勾了沒，不寫看到什麼、分不分得出來
    if (!touched[1]) {
      const pre = (on, off) => (on ? '勾著。勾選或取消任何一項之後，這裡才寫出這一項看到什麼、分不分得出來。' : off);
      setLine(line1.log, pre(e.log, '沒看錯誤紀錄。'), '');
      setLine(line1.offline, pre(e.offline, '沒查離線。'), '');
      setLine(line1.online, pre(e.online, '沒查線上。'), '');
      setLine(line1.fill, pre(e.fill, '沒補 0。'), '');
      sum1.className = 'fb-sum';
      sum1.replaceChildren(h('p', {}, '還沒動手。可以先猜上面那題，或直接勾選下面幾項；動手之後，這裡才寫出三份各看到什麼、乙、丙會不會被收下。'));
      cards1.replaceChildren(...obs.map((o) => h('li', { class: `fb-card${o.good ? ' is-good' : ''}` },
        h('p', { class: 'fb-card-h' }, o.name, h('small', {}, o.desc)),
        o.good ? h('span', { class: 'fb-tag is-ok' }, '合格') : null,
        h('p', { class: 'fb-fine' }, '動手之後才列出這一份看到什麼。'))));
      renderGuess(1, g1);
      renderTasks(1, tasks1);
      return '還沒動手：可以先猜，也可以直接勾選下面幾項。';
    }
    // 箭頭後面是目前勾的幾項合起來的整體結論，不是這一項單看的結果
    const verdict = `→ ${seen.length ? '目前勾的幾項合起來' : '一項都沒看'}：${m.length ? `${names(m)}看起來跟甲一樣，會被收下。` : '乙、丙都跟甲不一樣，挑得出來。'}`;
    setLine(line1.log, `${e.log ? '單看這一項：三份都是「沒有錯誤」，分不出來。' : '沒看錯誤紀錄。'}${verdict}${deltaText(1, 'log')}`, tone);
    setLine(line1.offline, `${e.offline ? '單看這一項：三份都「有值」，離線每次重讀來源，分不出來。' : '沒查離線。'}${verdict}${deltaText(1, 'offline')}`, tone);
    let onText = '沒查線上。';
    if (e.online) {
      onText = e.fill
        ? '單看這一項：三份都看到一個數字（乙、丙是補出來的 0），分不出來。'
        : `單看這一項：${obs.map((o) => `${o.name}「${o.rows[o.rows.length - 1][1]}」`).join('、')}，乙、丙露出馬腳。`;
    }
    setLine(line1.online, `${onText}${verdict}${deltaText(1, 'online')}`, tone);
    let fillText;
    if (!e.online) fillText = `線上沒查，補不補 0 都看不到差別（現在是${e.fill ? '補' : '不補'}），結果不受這一項影響。`;
    else fillText = e.fill ? '乙、丙拿不到的值被補成 0，看起來跟甲的真的值一樣是個數字。' : '沒有補：乙看到「沒有值」、丙看到 None。';
    setLine(line1.fill, `${fillText}${verdict}${deltaText(1, 'fill')}`, tone);

    const ps = [];
    if (!seen.length) ps.push('你什麼都沒看，三份只剩交件時那句話，乙、丙都會被收下。');
    else if (!m.length) ps.push('線上查了、也沒補 0：只有甲在線上有真的值，乙是「沒有值」、丙是 None。驗收要查上線那條路，看沒補過的原始值。');
    else if (e.online && e.fill) ps.push('線上查了，可是拿不到的值被補成 0，三份看起來都是一個數字，乙、丙照樣混過去。補 0 會讓模型照樣給出看起來正常的分數（第 06 節）。');
    else ps.push(`你看了${seen.join('、')}，三份都一樣，乙、丙都會被收下。整串流程不報錯，離線每次重讀來源，這幾項都證明不了線上有值。`);
    sum1.className = `fb-sum is-${tone}`;
    sum1.replaceChildren(...ps.map((t) => h('p', {}, t)));
    cards1.replaceChildren(...obs.map((o) => {
      const miss = m.includes(o);
      const tag = o.good ? ['合格', 'ok'] : miss ? ['看起來跟甲一樣，會被收下', 'bad'] : ['露出馬腳', 'ok'];
      return h('li', { class: `fb-card${o.good ? ' is-good' : ''}${miss ? ' is-miss' : ''}` },
        h('p', { class: 'fb-card-h' }, o.name, h('small', {}, o.desc)),
        h('span', { class: `fb-tag is-${tag[1]}` }, tag[0]),
        o.rows.length ? kvList(o.rows) : h('p', { class: 'fb-fine' }, '你沒看任何一項。'));
    }));
    renderGuess(1, g1);
    renderTasks(1, tasks1);
    return m.length ? `照目前的看法，${names(m)}會混過去。` : '照目前的看法，乙、丙都露出馬腳。';
  }

  // ── 第 2 件的畫面 ──
  function render2() {
    const e = ev[2];
    ttlRange.value = String(e.ttl);
    ttlVal.textContent = `${e.ttl} 天`;
    ttlMinus.disabled = e.ttl <= TTL_MIN;
    ttlPlus.disabled = e.ttl >= TTL_MAX;
    for (const c of C2) ctl2[c.key].input.checked = e[c.key];
    const r = rule2(e.ttl);
    const view = lossView2(e);
    const vTone = reveal2(e) ? 'ok' : e.count ? 'warn' : 'bad';
    const edge = e.ttl === TTL_MIN ? '（已經是最短的 1 天）' : e.ttl === TTL_MAX ? `（已經是這裡最長的 ${TTL_MAX} 天）` : '';
    const o = out2(e.ttl);
    // 筆數（少了幾筆）只在勾了「比對進去和出來的筆數」之後出現
    cardsH2.textContent = e.count ? 'ttl 1 天和 3 天的實測筆數，跟你現在調的比一比' : 'ttl 1 天和 3 天，跟你現在調的比一比（勾了「比對進去和出來的筆數」才列出筆數）';
    foot2.textContent = `筆數只有 1 天和 3 天是第 04 節的實測${e.count ? '（360 → 341、356）' : ''}；其他天數課文沒有實測，畫面只給推得出的範圍：ttl 越長，被拿掉的只會一樣或更少。起點「更新週期 × 2～3」也照第 04 節。`;
    const card = (title, sub, ttl, cur2) => {
      const oo = out2(ttl);
      const rows = [];
      if (touched[2] && e.err) rows.push(['查詢有沒有報錯', '沒有', '']);
      if (touched[2] && e.isna) rows.push(['缺值檢查', OUT2[ttl] ? '0' : '不會因為過期出現缺值', '']);
      if (touched[2] && e.count) rows.push(['出來的筆數', oo.exact ? `${oo.exact} 筆（少了 ${IN2 - oo.exact} 筆）` : `${oo.lo}～${oo.hi} 筆（沒有實測）`, oo.exact ? (ttl === 1 ? 'warn' : '') : 'warn']);
      rows.push(['跟起點比', rule2(ttl).short, rule2(ttl).tone]);
      return h('li', { class: `fb-card${cur2 ? ' is-cur' : ''}` },
        h('p', { class: 'fb-card-h' }, title, h('small', {}, sub)), kvList(rows));
    };
    const list = [card('ttl 3 天', '原本的設定（第 04 節實測）', 3, e.ttl === 3), card('ttl 1 天', '交回來的設定（第 04 節實測）', 1, e.ttl === 1)];
    if (e.ttl !== 1 && e.ttl !== 3) list.push(card(`ttl ${e.ttl} 天`, '你現在調的（課文沒有實測）', e.ttl, true));
    cards2.replaceChildren(...list);

    // 還沒動手（也就是還沒猜或剛猜完）：各項只寫勾了沒，不寫看不看得出少了幾筆
    if (!touched[2]) {
      const pre = (on, off) => (on ? '勾著。調 ttl、勾選或取消任何一項之後，這裡才寫出這一項看得出什麼。' : off);
      setLine(lineTtl, `ttl ${e.ttl} 天${edge}：${r.short}。動手調任何一項之後，這裡才寫出目前看的幾項看不看得出少了幾筆。`, r.tone);
      setLine(line2.err, pre(e.err, '沒看報錯。'), '');
      setLine(line2.isna, pre(e.isna, '沒看缺值檢查。'), '');
      setLine(line2.count, pre(e.count, '沒比對筆數。'), '');
      sum2.className = 'fb-sum';
      sum2.replaceChildren(h('p', {}, '還沒動手。可以先猜上面那題，或直接拉 ttl、勾選下面幾項；動手之後，這裡才寫出目前看的幾項看不看得出訓練集少了幾筆。'), h('p', {}, r.text));
      renderGuess(2, g2);
      renderTasks(2, tasks2);
      return '還沒動手：可以先猜，也可以直接拉 ttl、勾選下面幾項。';
    }
    const outShort = e.count ? (o.exact ? `，實測出來 ${o.exact} 筆` : `，課文沒有實測，出來 ${o.lo}～${o.hi} 筆`) : '';
    setLine(lineTtl, `ttl ${e.ttl} 天${edge}：${r.short}${outShort}。目前看的幾項：${view}。${deltaText(2, 'ttl')}`, r.tone === 'ok' && reveal2(e) ? 'ok' : r.tone);
    // 箭頭後面是目前勾的幾項合起來的整體結論，不是這一項單看的結果
    const anySeen = e.err || e.isna || e.count;
    const verdict = `→ ${anySeen ? '目前勾的幾項合起來' : '一項都沒看'}：${view}。`;
    setLine(line2.err, `${e.err ? `單看這一項：${ERR2}` : '沒看報錯。'}${verdict}${deltaText(2, 'err')}`, vTone);
    setLine(line2.isna, `${e.isna ? `單看這一項：${isnaText(e.ttl)}` : '沒看缺值檢查。'}${verdict}${deltaText(2, 'isna')}`, vTone);
    setLine(line2.count, `${e.count ? `單看這一項：${countText(e.ttl)}` : '沒比對筆數。'}${verdict}${deltaText(2, 'count')}`, vTone);

    const ps = [];
    if (e.count) {
      ps.push(o.exact
        ? `看得出來：${countText(e.ttl)}`
        : `只看得出範圍，確切幾筆要真的跑：${countText(e.ttl)}`);
      if (o.exact) ps.push('接下來要問的是：少的是哪些客戶、說不說得過去，再決定接不接受。少掉的那些列本身就是訊號（第 04 節）。');
    } else {
      const seen = [e.err ? '報錯' : '', e.isna ? '缺值檢查' : ''].filter(Boolean);
      ps.push(seen.length
        ? `照目前看的${seen.join('、')}，看不出訓練集少了幾筆：這${seen.length === 1 ? '一' : '兩'}項在任何 ttl 都一樣。過期的列是整列拿掉，不會報錯、也不會留下缺值。`
        : '你什麼都沒看，看不出訓練集少了幾筆。');
    }
    ps.push(r.text);
    sum2.className = `fb-sum is-${vTone === 'ok' ? r.tone : vTone === 'warn' ? 'warn' : 'bad'}`;
    sum2.replaceChildren(...ps.map((t) => h('p', {}, t)));
    renderGuess(2, g2);
    renderTasks(2, tasks2);
    return `ttl ${e.ttl} 天，${view}；${r.short}。`;
  }

  // ── 第 3 件的畫面 ──
  function render3() {
    const { feat, way } = ev[3];
    featSel.value = feat;
    waySel.value = way || '';
    // 讀者還沒選放法：不標哪一種合適、也不列兩邊拿不拿得到
    if (!way) {
      setLine(lineFeat, `「${F3[feat].label}」：${F3[feat].sub}。在下面選一種放法之後，這裡才寫出三種放法裡哪一種最合適。${deltaText(3, 'feat')}`, '');
      setLine(lineWay, '還沒選放法。選一種，這裡就寫出訓練那邊、線上那邊拿不拿得到，是不是同一份邏輯。', '');
      sum3.className = 'fb-sum';
      sum3.replaceChildren(h('p', {}, `你還沒選「${F3[feat].label}」要放在哪裡算。先自己想一想，再從「放在哪裡算」選一種。`));
      cards3.replaceChildren(...Object.keys(W3).map((w) => h('li', { class: 'fb-card' },
        h('p', { class: 'fb-card-h' }, W3[w]),
        h('p', { class: 'fb-fine' }, '選了放法之後才列出兩邊拿不拿得到。'))));
      renderTasks(3, tasks3);
      return `「${F3[feat].label}」還沒選放法。`;
    }
    const row = M3[feat][way];
    const [train, online, same, [tone, text]] = row;
    const best = Object.keys(W3).filter((w) => M3[feat][w][3][0] === 'ok').map((w) => W3[w]);
    const okish = Object.keys(W3).filter((w) => M3[feat][w][3][0] === 'warn').map((w) => W3[w]);
    const featText = `「${F3[feat].label}」：${F3[feat].sub}。三種放法裡最合適的是${best.join('、')}${okish.length ? `；${okish.join('、')}用得了但有缺點` : ''}。你選的${W3[way]}：${TONE_WORD[tone]}。`;
    setLine(lineFeat, `${featText}${deltaText(3, 'feat')}`, tone);
    setLine(lineWay, `${W3[way]} → 訓練那邊${train[0]}、線上那邊${online[0]}、同一份邏輯：${same[0]}。${TONE_WORD[tone]}。${deltaText(3, 'way')}`, tone);
    sum3.className = `fb-sum is-${tone}`;
    sum3.replaceChildren(h('p', {}, h('strong', {}, `${F3[feat].label} × ${W3[way]}：${TONE_WORD[tone]}。`), ` ${text}`));
    cards3.replaceChildren(...Object.keys(W3).map((w) => {
      const [tr, on, sm, [tn]] = M3[feat][w];
      return h('li', { class: `fb-card${w === way ? ' is-cur' : ''}` },
        h('p', { class: 'fb-card-h' }, W3[w], h('small', {}, w === way ? '你現在選的' : '')),
        h('span', { class: `fb-tag is-${tn}` }, TONE_WORD[tn]),
        kvList([['訓練那邊', tr[0], tr[1]], ['線上那邊', on[0], on[1]], ['同一份邏輯', sm[0], sm[1]]]));
    }));
    renderTasks(3, tasks3);
    return `${F3[feat].label}放在「${W3[way]}」：${TONE_WORD[tone]}。`;
  }

  function render() {
    caseSel.value = String(cur);
    for (const [k, p] of Object.entries(panels)) p.hidden = Number(k) !== cur;
    const shorts = { 1: render1(), 2: render2(), 3: render3() };
    setLine(caseLine, `第 ${cur} 件／共 3 件：${CASES[cur - 1].title}。${shorts[cur]}`, '');
    const n = Object.keys(done).length;
    count.textContent = `任務完成 ${n}／${TASKS.length}`;
  }

  render();
}
