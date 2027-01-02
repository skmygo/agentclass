// 第 09 節：兩個判斷自己調（讀者動了，畫面上的結果跟著變）。
//   A. 兩個目標怎麼挑：讀者拉「樹的上限」與「AUC 底線」，四組交回來的結果照兩個條件篩選，挑出限制內 AUC 最高的那組；
//      兩個條件湊不在一起時，說出要放寬哪一邊、放寬到多少。
//   B. 每週重跑要不要接受：讀者選「名字每週同一個／每週換新」「撞名時接著跑／先刪掉再建／什麼都沒加」，再拉「跑了幾週」，
//      逐週看成功還是報錯、study 裡累積幾個 trial、這週的 5 個裡幾個是隨機暖身、第 1 週的 trial 還在不在。
// 數字與規則來源（沒有新的實跑紀錄）：
//   - A 的四組（20／40／60／120 棵，AUC 0.9636／0.9680／0.9690／0.9711）：實驗場末節第二個挑戰參考解答的實測輸出
//     （tag legacy-2026-12-10 的 content/mlops/optuna-hpo/optuna-hpo_ext.py，2026-12-10 版，25 個 trial）。
//     上限 20–200、每格 20 照第 03 節的 n_estimators 範圍；挑法照這一節的文字版：限制內 AUC 最高的那組。
//   - B：同名接著跑、同名撞上報錯、刪掉就沒了照第 08 節；前 10 個 trial 是隨機暖身照第 02 節；每週跑 5 個是假設（第 08 節的例子）。
// 第 1 個判斷（新參數的平均能不能比）沒有逐筆 trial 的數字可以模擬，寫在 unit.md 這一節的正文裡。
// 控制項不存，每次載入都從起點開始；任務清單、猜題、小題的作答存在 ctx.persist('judge2')。
// 猜題（A、B 各自）：還沒猜就真的改了那一塊的控制項（sA／sB），那一塊的猜題就鎖住，寫明這一題沒有先猜：
//   動過控制項就可能已經看到答案（B 換新名字、週數 ≥ 2 時逐週那幾列就寫著答案）。
// 動過控制項（mA／mB）之後按「全部重來」，之後的重猜標明是看過答案的重答（rA／rB），不說一樣不一樣；
//   小題亮過解說之後重來（qrA／qrB）也一樣。這些標記「全部重來」不清掉。
// 畫面上的每一句都由目前的狀態算出；任務只在讀者動過控制項、狀態真的變了之後判定，起點不符合任何一項。
// 改數字或文字時，unit.md 裡 <ac-widget> 的替代說明要一起改。

// ───────── A：兩個目標 ─────────
const GROUPS = [
  { n: 1, trees: 20, auc: 9636 },
  { n: 2, trees: 40, auc: 9680 },
  { n: 3, trees: 60, auc: 9690 },
  { n: 4, trees: 120, auc: 9711 },
]; // auc 以萬分位整數存，避免浮點誤差
const CAP_LO = 20;
const CAP_HI = 200;
const CAP_STEP = 20;
const FL_LO = 960; // 底線以千分位整數存：0.960
const FL_HI = 972; // 0.972，比四組都高
const START_CAP = CAP_HI;
const START_FL = FL_LO;
const TOP = GROUPS[GROUPS.length - 1]; // AUC 最高的第 4 組
const ALL_PASS_FL = Math.floor(Math.min(...GROUPS.map((g) => g.auc)) / 10); // 963：四組都達到的最高底線

const fAuc = (a) => (a / 10000).toFixed(4);
const fFl = (f) => (f / 1000).toFixed(3);
const clampCap = (c) => Math.min(CAP_HI, Math.max(CAP_LO, c));
const clampFl = (f) => Math.min(FL_HI, Math.max(FL_LO, f));
const gName = (g) => `第 ${g.n} 組`;
const gFull = (g) => `第 ${g.n} 組（${g.trees} 棵，AUC ${fAuc(g.auc)}）`;
const joinN = (gs) => gs.map((g) => `第 ${g.n}`).join('、') + ' 組';

function pickA(cap, fl) {
  const underCap = GROUPS.filter((g) => g.trees <= cap);
  const passFl = GROUPS.filter((g) => g.auc >= fl * 10);
  const ok = underCap.filter((g) => g.auc >= fl * 10);
  const best = (gs) => (gs.length ? gs.reduce((a, g) => (g.auc > a.auc ? g : a)) : null);
  return { cap, fl, underCap, passFl, ok, pick: best(ok), capPick: best(underCap) };
}

// 底線不擋人時，上限從大到小，每一段挑到哪一組（猜題與解說用）
function capBands() {
  const bands = [];
  for (let c = CAP_HI; c >= CAP_LO; c -= CAP_STEP) {
    const p = pickA(c, FL_LO).pick;
    const last = bands[bands.length - 1];
    if (last && last.g === p) last.lo = c;
    else bands.push({ g: p, hi: c, lo: c });
  }
  return bands;
}
const BANDS = capBands();
const SWITCHES = BANDS.length - 1; // 3
const bandText = (b) => (b.hi === b.lo ? `${b.lo} 棵` : (b.hi === CAP_HI ? `${b.lo} 棵以上` : `${b.lo}–${b.hi} 棵`));
const BAND_LINE = BANDS.map((b) => `${bandText(b)}挑${gName(b.g)}`).join('、');
const MIN_CAP_FOR_TOP = Math.ceil(TOP.trees / CAP_STEP) * CAP_STEP; // 120

const A_MISSIONS = [
  { id: 'swap', text: '只拉樹的上限，讓挑到的組換成另一組',
    general: '同樣四組，上限一換，挑到的組就換；每往下換一組，樹少一些，AUC 也低一些。' },
  { id: 'edge', text: `找出樹的上限最少要幾棵，才挑得到 AUC 最高的${gName(TOP)}`,
    general: `上限剛好等於 ${TOP.trees} 棵也算不超過；再往上放寬，挑到的都還是${gName(TOP)}，不會更好。` },
  { id: 'none', text: '調出「沒有一組能選」',
    general: '兩個條件湊不在一起時，不是搜尋壞了：要嘛放寬樹的上限，要嘛降低底線，這個取捨要由你決定。' },
];
const aTest = {
  swap: (r, ev) => ev.what === 'cap' && ev.before.pick && r.pick && ev.before.pick !== r.pick,
  edge: (r, ev) => ev.what === 'cap' && r.cap === MIN_CAP_FOR_TOP && r.pick === TOP,
  none: (r) => r.ok.length === 0,
};
const aNowTest = {
  swap: null, // 「換了」只在剛改完那一刻成立，目前狀態不單獨判定
  edge: (r) => r.cap === MIN_CAP_FOR_TOP && r.pick === TOP,
  none: (r) => r.ok.length === 0,
};

const GUESS_A = {
  q: `一開始樹的上限是 ${CAP_HI} 棵。AUC 底線先不動，把上限從 ${CAP_HI} 棵一路往下拉到 ${CAP_LO} 棵，挑到的組會換幾次？`,
  answer: SWITCHES,
  options: [{ id: 0, label: '一次都不換' }, { id: 1, label: '只換 1 次' }, { id: 3, label: '一共換 3 次' }],
};

const QA = { cap: 100, fl: 965 };
const QA_R = pickA(QA.cap, QA.fl);
const Q_A = {
  q: `樹的上限 ${QA.cap} 棵、AUC 底線 ${fFl(QA.fl)}，照上面的挑法，結果是哪一句？`,
  answer: 'g3',
  options: [
    { id: 'g3', text: '挑第 3 組：60 棵樹，AUC 0.9690' },
    { id: 'g2', text: '挑第 2 組：40 棵樹，AUC 0.9680',
      hint: `這裡的挑法是「限制內 AUC 最高的」，不是樹最少的。把上限調到 ${QA.cap}、底線調到 ${fFl(QA.fl)}，看哪一組加了「挑這組」。` },
    { id: 'none', text: '沒有一組同時符合這兩個限制',
      hint: `把上限調到 ${QA.cap}、底線調到 ${fFl(QA.fl)}，數一數四組裡寫著「符合兩個條件」的有幾組。` },
  ],
};

// ───────── B：每週重跑 ─────────
const PER_WEEK = 5;
const WARMUP = 10;
const W_LO = 1;
const W_HI = 8;
const NAMES = [{ id: 'same', label: '每週同一個名字' }, { id: 'new', label: '每週換一個新名字' }];
const COLLIDE = [
  { id: 'resume', label: '同名就接著跑' },
  { id: 'wipe', label: '先把舊的刪掉再建' },
  { id: 'none', label: '什麼都沒加' },
];
const collideLabel = (id) => COLLIDE.find((c) => c.id === id).label;
const nameLabel = (id) => NAMES.find((c) => c.id === id).label;

function simB(name, collide, weeks) {
  const rows = [];
  let count = 0; // 這一週用的那個 study 裡的 trial 數
  let db = 0; // 資料庫裡一共幾個 trial
  let studies = 0;
  for (let w = 1; w <= weeks; w += 1) {
    let kind;
    let prev = 0;
    let ran = PER_WEEK;
    let ok = true;
    let deleted = 0;
    if (w === 1 || name === 'new') {
      kind = w === 1 ? 'first' : 'fresh';
      count = 0;
      studies += 1;
    } else if (collide === 'resume') {
      kind = 'resume';
      prev = count;
    } else if (collide === 'wipe') {
      kind = 'wipe';
      deleted = count;
      db -= count;
      count = 0;
    } else {
      kind = 'error';
      ok = false;
      ran = 0;
    }
    const random = ok ? Math.max(0, Math.min(ran, WARMUP - prev)) : 0;
    count += ran;
    db += ran;
    rows.push({ w, kind, ok, prev, ran, random, tpe: ran - random, count, deleted });
  }
  const last = rows[rows.length - 1];
  const firstTpe = rows.find((r) => r.tpe > 0);
  let week1;
  if (weeks === 1) week1 = 'self';
  else if (name === 'new') week1 = 'other';
  else if (collide === 'wipe') week1 = 'gone';
  else week1 = 'kept';
  return {
    name, collide, weeks, rows, last, db, studies, week1,
    allOk: rows.every((r) => r.ok),
    firstErr: rows.find((r) => !r.ok) || null,
    firstTpe: firstTpe ? firstTpe.w : null,
    want: PER_WEEK * weeks,
    good: rows.every((r) => r.ok) && last.count === PER_WEEK * weeks,
  };
}
const START_B = { name: 'same', collide: 'resume', weeks: 1 };

const B_MISSIONS = [
  { id: 'fake', text: '調出「每週都成功，study 裡卻只有 5 個」',
    general: '「連跑兩次都成功」是真的，但沒有接著累積：每週換新名字，或撞名時先刪掉再建，都是這樣。' },
  { id: 'err', text: '調出「同名撞上，報錯」',
    general: '同一個名字、什麼都沒加，第 2 週起同名撞上就報錯，一個 trial 都沒跑（第 08 節）。這種至少看得出來。' },
  { id: 'tpe', text: '調出「TPE 開始參考前面的結果」',
    general: `前 ${WARMUP} 個 trial 是隨機暖身（第 02 節）；只有同一個 study 一直累積，才會走出暖身，讓 TPE 參考前面的結果。` },
];
const bTest = {
  fake: (r) => r.weeks >= 2 && r.allOk && r.last.count === PER_WEEK,
  err: (r) => !!r.firstErr,
  tpe: (r) => !!r.firstTpe,
};

const GUESS_B = {
  set: { name: 'new', weeks: 8 },
  q: '如果名字每週換一個新的，跑到第 8 週。第 8 週那一輪挑參數時，參考得到前幾週的幾個 trial？',
  options: [{ id: 0, label: '0 個' }, { id: 10, label: '10 個' }, { id: 35, label: '35 個' }],
};

const QB = { name: 'same', collide: 'wipe', weeks: 3 };
const QB_R = simB(QB.name, QB.collide, QB.weeks);
const Q_B = {
  q: `同一個名字、撞名時${collideLabel(QB.collide)}，跑到第 ${QB.weeks} 週。畫面上是哪一句？`,
  answer: 'ok5',
  options: [
    { id: 'ok5', text: `${QB.weeks} 週都成功，study 裡 5 個` },
    { id: 'ok15', text: `${QB.weeks} 週都成功，study 裡 15 個`,
      hint: `名字選每週同一個、撞名時選${collideLabel(QB.collide)}、週數拉到 ${QB.weeks}，看第 2、3 週那兩列開頭做了什麼。` },
    { id: 'err5', text: '第 2 週起報錯，study 裡 5 個',
      hint: `報錯要有同名撞上、又沒有處理。把撞名時換成${collideLabel(QB.collide)}，看每一列寫的是成功還是報錯。` },
  ],
};

const CSS = `
.oj { display: grid; gap: .85rem; line-height: 1.6; }
.oj p { margin: 0; }
.oj-part { display: grid; gap: .7rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); background: var(--ac-bg-elev); min-width: 0; }
.oj-part > h4 { margin: 0; font-size: 1.02rem; }
.oj-box { display: grid; gap: .6rem; padding: .65rem .75rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); min-width: 0; }
.oj-h { font-weight: 700; }
.oj-btns { display: grid; gap: .45rem; }
.oj-btns .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.oj-btns .ac-btn[aria-pressed="true"], .oj-seg .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.oj-btns .ac-btn:disabled { cursor: default; opacity: 1; }
.oj-ctl { display: grid; gap: .3rem; }
.oj-ctl + .oj-ctl { padding-top: .6rem; border-top: 1px solid var(--ac-border); }
.oj-ctl-l { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .2rem .6rem; font-weight: 600; }
.oj-ctl output { font-variant-numeric: tabular-nums; font-weight: 700; }
.oj-ctl input[type="range"] { width: 100%; min-height: 44px; margin: 0; accent-color: var(--ac-accent); }
.oj-ctl select { width: 100%; min-height: 44px; font: inherit; color: var(--ac-fg); background: var(--ac-bg); border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); padding: .3rem .5rem; }
.oj-nudge, .oj-seg { display: flex; flex-wrap: wrap; gap: .4rem; }
.oj-nudge .ac-btn { min-height: 44px; min-width: 64px; justify-content: center; }
.oj-seg .ac-btn { min-height: 44px; flex: 1 1 10em; justify-content: center; white-space: normal; }
.oj-live { padding: .45rem .65rem; border-left: 4px solid var(--ac-border-strong); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); font-size: .94rem; }
.oj-live.is-bad { border-left-color: var(--ac-danger); }
.oj-live.is-warn { border-left-color: var(--ac-warn); }
.oj-live.is-ok { border-left-color: var(--ac-ok); }
.oj small, .oj-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.oj-list { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.oj-row { display: grid; gap: .15rem; padding: .4rem .6rem; border: 1px solid var(--ac-border); border-left: 4px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); min-width: 0; }
.oj-row.is-pick { border-color: var(--ac-ok); border-width: 2px 2px 2px 4px; }
.oj-row.is-out { border-left-color: var(--ac-danger); }
.oj-row.is-out .oj-top { opacity: .7; }
.oj-row.is-bad { border-left-color: var(--ac-danger); }
.oj-row.is-warn { border-left-color: var(--ac-warn); }
.oj-row.is-good { border-left-color: var(--ac-ok); }
.oj-top { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .6rem; align-items: baseline; }
.oj-n { font-weight: 700; }
.oj-tag { font-weight: 700; font-size: .9rem; }
.oj-tag.is-ok { color: var(--ac-ok); }
.oj-tag.is-bad { color: var(--ac-danger); }
.oj-det { font-size: .88rem; color: var(--ac-fg-muted); }
.oj-bar { display: flex; height: .7rem; border-radius: 999px; overflow: hidden; background: var(--ac-surface); border: 1px solid var(--ac-border); }
.oj-bar i { display: block; height: 100%; }
.oj-bar .is-rnd { background: var(--ac-warn); }
.oj-bar .is-tpe { background: var(--ac-accent); }
.oj-ms { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.oj-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.oj-ms li.is-done { border-color: var(--ac-ok); }
.oj-ms li.is-now { border-width: 2px; }
.oj-mk { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.oj-ms li.is-done .oj-mk { color: var(--ac-ok); }
.oj-ms li p { margin-top: .3rem; font-size: .92rem; }
.oj-qmsg:empty { display: none; }
.oj-foot { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem; }
.oj-foot .ac-btn, .oj-show { min-height: 44px; }
`;

const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const uid = Math.random().toString(36).slice(2, 8);

  const FLAGS = ['sA', 'sB', 'mA', 'mB', 'rA', 'rB', 'qrA', 'qrB'];
  const blank = () => ({
    gA: null, gB: null, aSeenAll: false,
    qA: { pick: null, tries: 0, done: false }, qB: { pick: null, tries: 0, done: false },
    done: {},
    ...Object.fromEntries(FLAGS.map((k) => [k, false])),
  });
  const okQ = (q, Q) => q && (q.pick === null || Q.options.some((o) => o.id === q.pick))
    && Number.isInteger(q.tries) && typeof q.done === 'boolean';
  const store = ctx.persist('judge2', {
    default: blank(), version: 1,
    validate: (v) => v && typeof v === 'object'
      && (v.gA === null || GUESS_A.options.some((o) => o.id === v.gA))
      && (v.gB === null || GUESS_B.options.some((o) => o.id === v.gB))
      && typeof v.aSeenAll === 'boolean' && okQ(v.qA, Q_A) && okQ(v.qB, Q_B)
      && v.done && typeof v.done === 'object'
      && FLAGS.every((k) => v[k] === undefined || typeof v[k] === 'boolean'),
  });
  const clone = (s) => JSON.parse(JSON.stringify(s));
  let st = { ...blank(), ...clone(store.get()) }; // 舊存檔沒有這些標記時補 false
  const save = () => store.set(clone(st));

  // 控制項不存：每次載入都從起點開始
  let cap = START_CAP;
  let fl = START_FL;
  let bName = START_B.name;
  let bCol = START_B.collide;
  let weeks = START_B.weeks;
  // 底線不擋人時停過的上限（猜題用）
  let seenCaps = new Set([START_CAP]);
  // 最近一次操作的說明（放在那個控制項的正下方）
  let aNote = { what: '', text: '', before: null };
  let bNote = { what: '', text: '', before: null };

  // ───── 共用小零件 ─────
  const mkRange = (id, min, max, step, val) => h('input', { type: 'range', id, min: String(min), max: String(max), step: String(step), value: String(val) });
  const mkNudge = (label, aria, fn) => {
    const b = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': aria }, label);
    b.addEventListener('click', fn);
    return b;
  };
  const live = () => h('p', { class: 'oj-live', 'aria-live': 'polite' });
  const skipKey = (key) => (key === 'gA' ? 'sA' : 'sB');
  const GUESS_OPEN = '選一個，或直接動下面的控制項（動了之後就不能再猜）。';
  const SKIPPED = '你直接動手了，這一題沒有先猜。';
  const RETRY_PRE = '你按過「全部重來」，之前已經動手看過結果；這次重猜只是重新來一次，不算猜對猜錯。';
  const RETRY_NOTE = '（這是看過答案之後的重答，不算數）';
  // 剛動的控制項正下方那一行在畫面外（手機上常見）時，捲到剛好看得到
  const reveal = (node) => {
    if (typeof window === 'undefined' || !node.getBoundingClientRect) return;
    const rect = node.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    if (rect.bottom > vh) window.scrollBy({ top: rect.bottom - vh + 12, behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  };
  const guessBox = (G, key) => {
    const btns = h('div', { class: 'oj-btns' });
    const msg = h('p', { 'aria-live': 'polite' });
    const els = shuffle(G.options).map((g) => {
      const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, g.label);
      b.addEventListener('click', () => {
        if (st[key] != null || st[skipKey(key)]) return;
        st[key] = g.id;
        save();
        renderAll();
      });
      btns.append(b);
      return [g.id, b];
    });
    const box = h('div', { class: 'oj-box' }, h('p', {}, h('strong', {}, '先猜一下（可以跳過）：'), G.q), btns, msg);
    return { box, msg, els };
  };
  const quizBox = (Q, key) => {
    const btns = h('div', { class: 'oj-btns' });
    const msg = h('p', { class: 'oj-qmsg', 'aria-live': 'polite' });
    const show = h('button', { type: 'button', class: 'ac-btn ac-btn--sm oj-show', hidden: true }, '看答案');
    const els = shuffle(Q.options).map((o) => {
      const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, o.text);
      b.addEventListener('click', () => {
        const q = st[key];
        if (q.done) return;
        q.pick = o.id;
        if (o.id === Q.answer) q.done = true;
        else {
          q.tries += 1;
          if (q.tries >= 2) q.done = true;
        }
        save();
        renderAll();
      });
      btns.append(b);
      return [o.id, b];
    });
    show.addEventListener('click', () => { st[key].done = true; save(); renderAll(); });
    const box = h('div', { class: 'oj-box' }, h('p', {}, h('strong', {}, '小題：'), Q.q), btns, msg, h('div', {}, show));
    return { box, msg, show, els };
  };
  const quizText = (Q, key, explain) => {
    const q = st[key];
    if (q.pick == null && !q.done) return '';
    const retry = st[key === 'qA' ? 'qrA' : 'qrB'];
    const note = retry ? '（你按過「全部重來」，這是看過答案之後的重答，不算數。）' : '';
    const right = `正確的是「${Q.options.find((o) => o.id === Q.answer).text}」。`;
    if (q.pick === Q.answer) return `${retry ? '答案就是這個。' : '對。'}${note}${explain}`;
    if (q.done) return `${q.pick ? '還不對。' : ''}${note}${right}${explain}`;
    return `還不對。${note}${Q.options.find((x) => x.id === q.pick).hint}再選一次。`;
  };
  const renderQuiz = (qb, Q, key, explain) => {
    const q = st[key];
    for (const [id, b] of qb.els) {
      b.setAttribute('aria-pressed', String(q.pick === id));
      b.disabled = q.done;
    }
    qb.msg.textContent = quizText(Q, key, explain);
    qb.show.hidden = q.done || q.pick == null || q.pick === Q.answer;
  };
  const renderGuess = (gb, key) => {
    for (const [id, b] of gb.els) {
      b.setAttribute('aria-pressed', String(st[key] === id));
      b.disabled = st[key] != null || st[skipKey(key)];
    }
  };
  const msItem = (m, done, now, detail) => h('li', { class: `${done ? 'is-done' : ''}${now ? ' is-now' : ''}` },
    h('span', { class: 'oj-mk' }, now ? '✓ 就是現在這組' : (done ? '✓ 調出來過' : '還沒調出來')),
    m.text, detail ? h('p', {}, detail) : null);

  // ═════════ A：兩個目標怎麼挑 ═════════
  const gA = guessBox(GUESS_A, 'gA');
  const capId = `oj-cap-${uid}`;
  const capIn = mkRange(capId, CAP_LO, CAP_HI, CAP_STEP, cap);
  const capOut = h('output', { for: capId });
  capIn.addEventListener('input', () => setA(clampCap(Number(capIn.value)), fl, 'cap', true));
  capIn.addEventListener('change', () => reveal(capLive)); // 拖曳中不捲動，放開才捲
  const capLive = live();
  const capNudge = (d) => mkNudge(`${d > 0 ? '+' : '−'}${Math.abs(d)}`, `樹的上限${d > 0 ? '加' : '減'} ${Math.abs(d)} 棵`, () => {
    const next = clampCap(cap + d);
    if (next === cap) {
      aNote = { what: 'cap', text: d > 0 ? `已經是最高的 ${CAP_HI} 棵，上限沒變。` : `已經是最低的 ${CAP_LO} 棵，上限沒變。`, before: null };
      renderAll();
      reveal(capLive);
      return;
    }
    setA(next, fl, 'cap');
  });
  const flId = `oj-fl-${uid}`;
  const flIn = mkRange(flId, FL_LO, FL_HI, 1, fl);
  const flOut = h('output', { for: flId });
  flIn.addEventListener('input', () => setA(cap, clampFl(Number(flIn.value)), 'fl', true));
  flIn.addEventListener('change', () => reveal(flLive));
  const flLive = live();
  const flNudge = (d) => mkNudge(`${d > 0 ? '+' : '−'}${fFl(Math.abs(d))}`, `AUC 底線${d > 0 ? '加' : '減'} ${fFl(Math.abs(d))}`, () => {
    const next = clampFl(fl + d);
    if (next === fl) {
      aNote = { what: 'fl', text: d > 0 ? `已經是最高的 ${fFl(FL_HI)}，底線沒變。` : `已經是最低的 ${fFl(FL_LO)}，底線沒變。`, before: null };
      renderAll();
      reveal(flLive);
      return;
    }
    setA(cap, next, 'fl');
  });
  const aSum = h('p', { class: 'oj-live', role: 'status' });
  const aRows = h('ol', { class: 'oj-list', 'aria-label': '交回來的四組，照你的兩個條件' });
  const aMs = h('ol', { class: 'oj-ms' });
  const qA = quizBox(Q_A, 'qA');

  const partA = h('section', { class: 'oj-part', 'aria-label': '兩個目標怎麼挑' },
    h('h4', {}, '判斷二：兩個目標怎麼挑'),
    h('p', {}, '搜尋同時追兩件事（AUC 越高越好、樹越少越好），交回來四組，沒有一組兩件事都贏。你給上線的條件，下面照條件挑：兩個條件都符合的組裡，挑 AUC 最高的那一組。'),
    gA.box,
    h('div', { class: 'oj-box' },
      h('p', { class: 'oj-h' }, '你可以改的兩樣（假設的上線條件）'),
      h('div', { class: 'oj-ctl' },
        h('label', { class: 'oj-ctl-l', for: capId }, h('span', {}, '① 樹的上限：上線最多能接受幾棵'), capOut),
        capIn, h('div', { class: 'oj-nudge' }, capNudge(-CAP_STEP), capNudge(CAP_STEP)), capLive),
      h('div', { class: 'oj-ctl' },
        h('label', { class: 'oj-ctl-l', for: flId }, h('span', {}, '② AUC 底線：至少要多少（達到就算過）'), flOut),
        flIn, h('div', { class: 'oj-nudge' }, flNudge(-1), flNudge(1)), flLive),
      aSum,
      h('small', {}, `一開始是上限 ${CAP_HI} 棵、底線 ${fFl(FL_LO)}（四組都過）。上限 ${CAP_LO}–${CAP_HI} 棵、每格 ${CAP_STEP}（第 03 節的範圍）；拉桿有焦點時可以用方向鍵。`)),
    h('div', { class: 'oj-box' }, h('p', { class: 'oj-h' }, '交回來的四組，照你的條件'), aRows,
      h('p', { class: 'oj-fine' }, '這是簡化的示意，不是實測：四組的樹數與 AUC 是實驗場末節第二個挑戰參考解答的實測輸出（2026-12-10 版，25 個 trial）；上限與底線是你假設的上線條件，畫面只照這兩個條件篩選、再挑 AUC 最高的。')),
    h('div', { class: 'oj-box' }, h('p', { class: 'oj-h' }, '試試看，把這三種情況都調出來'), aMs),
    qA.box);

  function setA(c, f, what, drag = false) {
    const before = pickA(cap, fl);
    const changed = c !== cap || f !== fl;
    cap = c;
    fl = f;
    if (!changed) {
      aNote = { what, text: '', before: null };
      renderAll();
      if (!drag) reveal(what === 'cap' ? capLive : flLive);
      return;
    }
    const r = pickA(cap, fl);
    aNote = {
      what,
      text: what === 'cap' ? `上限 ${before.cap} → ${cap} 棵。` : `底線 ${fFl(before.fl)} → ${fFl(fl)}。`,
      before,
    };
    st.mA = true;
    if (st.gA == null) st.sA = true; // 沒猜就動手：猜測鎖住
    if (fl <= ALL_PASS_FL) seenCaps.add(cap);
    if (!st.aSeenAll && BANDS.every((b) => [...seenCaps].some((x) => pickA(x, FL_LO).pick === b.g))) st.aSeenAll = true;
    for (const m of A_MISSIONS) {
      if (!st.done[`a-${m.id}`] && aTest[m.id](r, aNote)) st.done[`a-${m.id}`] = true;
    }
    save();
    renderAll();
    if (!drag) reveal(what === 'cap' ? capLive : flLive);
  }

  function aOverall(r) {
    const b = aNote.before ? aNote.before.pick : undefined;
    if (!r.pick) return b === null ? '整體：還是沒有一組能選（怎麼放寬寫在下面）。' : '整體：沒有一組能選（怎麼放寬寫在下面）。';
    const what = `${gName(r.pick)}（${r.pick.trees} 棵樹，AUC ${fAuc(r.pick.auc)}）`;
    if (b && b !== r.pick) return `整體：挑到的組從${gName(b)}換成${what}。`;
    if (b === r.pick) return `整體：還是挑${what}，沒變。`;
    return `整體：挑${what}。`;
  }
  function capLine(r) {
    const out = GROUPS.filter((g) => g.trees > r.cap);
    const tail = out.length
      ? `超過上限、被擋下的是${joinN(out)}（${out.map((g) => `${g.trees} 棵`).join('、')}）；不超過的是${joinN(r.underCap)}。`
      : '四組都不超過上限。';
    const head = aNote.what === 'cap' ? aNote.text : '';
    return `${head}上限 ${r.cap} 棵：${tail}${aOverall(r)}`;
  }
  function flLine(r) {
    const out = GROUPS.filter((g) => g.auc < r.fl * 10);
    let tail;
    if (!out.length) tail = '四組都達到底線。';
    else if (out.length === GROUPS.length) tail = `四組都沒達到，連最高的${gName(TOP)}（${fAuc(TOP.auc)}）也沒有。`;
    else tail = `沒達到底線的是${joinN(out)}（${out.map((g) => fAuc(g.auc)).join('、')}）；達到的是${joinN(r.passFl)}。`;
    const eq = GROUPS.find((g) => g.auc === r.fl * 10);
    const eqTxt = eq ? `${gName(eq)}的 ${fAuc(eq.auc)} 剛好等於底線，算達到。` : '';
    const head = aNote.what === 'fl' ? aNote.text : '';
    return `${head}底線 ${fFl(r.fl)}：${tail}${eqTxt}${aOverall(r)}`;
  }
  function aSummary(r) {
    let change = '';
    if (aNote.before) {
      const b = aNote.before.pick;
      if (b === r.pick) change = b ? '挑到的組沒變。' : '還是沒有一組能選。';
      else if (b && r.pick) change = `挑到的組從${gName(b)}換成${gName(r.pick)}。`;
      else if (b) change = `剛才挑的是${gName(b)}，現在沒有一組能選。`;
      else change = '剛才沒有一組能選，現在有了。';
    }
    if (!r.pick) {
      let fix;
      if (r.passFl.length === 0) {
        fix = `底線 ${fFl(r.fl)} 比四組裡最高的 ${fAuc(TOP.auc)} 還高，放寬樹的上限也沒用，只能把底線降到 ${fFl(Math.floor(TOP.auc / 10))} 或更低。`;
      } else {
        const needCap = Math.min(...r.passFl.map((g) => g.trees));
        const cp = r.capPick;
        fix = `上限內 AUC 最高的是${gFull(cp)}，也沒達到底線 ${fFl(r.fl)}。要嘛把上限放寬到 ${needCap} 棵以上，要嘛把底線降到 ${fFl(Math.floor(cp.auc / 10))} 或更低：這個取捨要由你決定，搜尋不會替你決定。`;
      }
      return ['bad', `${change}沒有一組能選：${fix}`];
    }
    let tail;
    if (r.pick === TOP) tail = '就是四組裡 AUC 最高的那一組，AUC 沒有讓步；代價是樹最多。';
    else tail = `跟 AUC 最高的${gName(TOP)}比，少 ${TOP.trees - r.pick.trees} 棵樹，AUC 低 ${fAuc(TOP.auc - r.pick.auc)}。`;
    const blockedByFl = r.underCap.filter((g) => !r.ok.includes(g));
    const flNote = blockedByFl.length ? `底線擋掉的是${joinN(blockedByFl)}，AUC 本來就比較低，挑到的組不受影響。` : '';
    return ['ok', `${change}挑${gFull(r.pick)}。${tail}${flNote}`];
  }
  function groupRow(g, r) {
    const inCap = g.trees <= r.cap;
    const inFl = g.auc >= r.fl * 10;
    const isPick = g === r.pick;
    let tag;
    let tone;
    if (isPick) { tag = '挑這組'; tone = 'ok'; } else if (inCap && inFl) { tag = '符合兩個條件'; tone = ''; } else { tag = '不符合'; tone = 'bad'; }
    const why = [];
    why.push(inCap ? `不超過上限 ${r.cap} 棵` : `超過上限 ${r.cap} 棵`);
    why.push(inFl ? `達到底線 ${fFl(r.fl)}` : `沒達到底線 ${fFl(r.fl)}`);
    return h('li', { class: `oj-row${isPick ? ' is-pick' : ''}${inCap && inFl ? '' : ' is-out'}` },
      h('div', { class: 'oj-top' },
        h('span', { class: 'oj-n' }, `${gName(g)}：${g.trees} 棵樹，AUC ${fAuc(g.auc)}`),
        h('span', { class: `oj-tag${tone ? ` is-${tone}` : ''}` }, tag)),
      h('p', { class: 'oj-det' }, `${why.join('；')}${isPick && r.ok.length > 1 ? `；符合的 ${r.ok.length} 組裡 AUC 最高` : ''}`));
  }
  function guessAText(r) {
    const mine = st.gA != null ? GUESS_A.options.find((o) => o.id === st.gA).label : null;
    const note = st.rA ? RETRY_NOTE : '';
    if (st.aSeenAll) {
      const res = `上限從 ${CAP_HI} 拉到 ${CAP_LO}，挑到的組一共換 ${SWITCHES} 次：${BAND_LINE}。`;
      let cmp = SKIPPED;
      if (mine) cmp = st.rA ? `你猜的是「${mine}」${note}。` : `你猜的是「${mine}」，${st.gA === SWITCHES ? '跟畫面一樣' : '跟畫面不一樣'}。`;
      return `${cmp}${res}每換一次，樹少一些、AUC 也低一些：沒有一組兩件事都贏，挑哪一組取決於你給的條件。`;
    }
    const stops = [...seenCaps].length;
    const total = (CAP_HI - CAP_LO) / CAP_STEP + 1;
    const flHint = r.fl > ALL_PASS_FL ? `底線現在是 ${fFl(r.fl)}，會擋掉一些組；先把底線拉回 ${fFl(ALL_PASS_FL)} 以下（四組都過），再拉上限。` : '';
    const prog = `底線不擋人時，上限的 ${total} 格你停過 ${stops} 格；一格一格往下拉（或按 −${CAP_STEP}），看挑到的組什麼時候換。`;
    if (!mine && !st.sA) return `${st.rA ? RETRY_PRE : ''}${GUESS_OPEN}`;
    const head = mine ? `你猜的是「${mine}」${note}。` : SKIPPED;
    return `${head}${flHint}${prog}`;
  }
  function aMissionNow(id, r) {
    if (id === 'edge') return `現在上限 ${r.cap} 棵，挑到${gFull(r.pick)}；拉到 ${r.cap - CAP_STEP} 棵，${gName(TOP)}就超過上限了。`;
    if (id === 'none') return `現在上限 ${r.cap} 棵、底線 ${fFl(r.fl)}，四組沒有一組同時符合。`;
    return '';
  }
  const QA_EXPLAIN = (() => {
    const outCap = GROUPS.filter((g) => g.trees > QA.cap);
    const outFl = QA_R.underCap.filter((g) => g.auc < QA.fl * 10);
    return `把上限調到 ${QA.cap} 棵、底線調到 ${fFl(QA.fl)}：${joinN(outCap)}寫「超過上限 ${QA.cap} 棵」，${joinN(outFl)}寫「沒達到底線 ${fFl(QA.fl)}」，`
      + `符合兩個條件的是${joinN(QA_R.ok)}，其中 AUC 最高的${gName(QA_R.pick)}標著「挑這組」。第 2 組樹比較少，但這裡的挑法是先由你定條件，再在條件內挑 AUC 最高的；想要更少的樹，就把上限再收緊。`;
  })();

  // ═════════ B：每週重跑要不要接受 ═════════
  const gB = guessBox(GUESS_B, 'gB');
  const nameLblId = `oj-nm-${uid}`;
  const nameSeg = h('div', { class: 'oj-seg', role: 'group', 'aria-labelledby': nameLblId });
  const nameBtns = NAMES.map((n) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, n.label);
    b.addEventListener('click', () => setB(n.id, bCol, weeks, 'name'));
    nameSeg.append(b);
    return [n.id, b];
  });
  const nameLive = live();
  const colId = `oj-col-${uid}`;
  const colSel = h('select', { id: colId }, ...COLLIDE.map((c) => h('option', { value: c.id }, c.label)));
  colSel.addEventListener('change', () => setB(bName, colSel.value, weeks, 'col'));
  const colLive = live();
  const wkId = `oj-wk-${uid}`;
  const wkIn = mkRange(wkId, W_LO, W_HI, 1, weeks);
  const wkOut = h('output', { for: wkId });
  wkIn.addEventListener('input', () => setB(bName, bCol, Math.min(W_HI, Math.max(W_LO, Number(wkIn.value))), 'wk', true));
  wkIn.addEventListener('change', () => reveal(wkLive));
  const wkNudge = (d) => mkNudge(d > 0 ? '+1 週' : '−1 週', d > 0 ? '多跑一週' : '少跑一週', () => {
    const next = Math.min(W_HI, Math.max(W_LO, weeks + d));
    if (next === weeks) {
      bNote = { what: 'wk', text: d > 0 ? `已經是最多的 ${W_HI} 週，週數沒變。` : `已經是最少的 ${W_LO} 週，週數沒變。`, before: null };
      renderAll();
      reveal(wkLive);
      return;
    }
    setB(bName, bCol, next, 'wk');
  });
  const wkLive = live();
  const bSum = h('p', { class: 'oj-live', role: 'status' });
  const bEvid = h('ul', { class: 'oj-list', 'aria-label': '你該看的幾格' });
  const bRows = h('ol', { class: 'oj-list', 'aria-label': '逐週發生了什麼' });
  const bMs = h('ol', { class: 'oj-ms' });
  const qB = quizBox(Q_B, 'qB');

  const partB = h('section', { class: 'oj-part', 'aria-label': '每週重跑要不要接受' },
    h('h4', {}, '判斷三：每週重跑要不要接受'),
    h('p', {}, '你希望搜尋每週自動重跑一次、接著上週的結果累積，讓 TPE 參考越來越多的 trial。交件的人都會說「連跑兩次都成功」。自己調出幾種改法，看哪一格分得出好壞。'),
    gB.box,
    h('div', { class: 'oj-box' },
      h('p', { class: 'oj-h' }, '你可以改的三樣（假設的改法）'),
      h('div', { class: 'oj-ctl' },
        h('span', { class: 'oj-ctl-l', id: nameLblId }, '① study 的名字'), nameSeg, nameLive),
      h('div', { class: 'oj-ctl' },
        h('label', { class: 'oj-ctl-l', for: colId }, '② 撞名時（遇到同名的 study）怎麼做'), colSel, colLive),
      h('div', { class: 'oj-ctl' },
        h('label', { class: 'oj-ctl-l', for: wkId }, h('span', {}, '③ 跑了幾週（每週跑 5 個 trial）'), wkOut),
        wkIn, h('div', { class: 'oj-nudge' }, wkNudge(-1), wkNudge(1)), wkLive),
      bSum,
      h('small', {}, `一開始是同一個名字、同名就接著跑、第 1 週。週數 ${W_LO}–${W_HI}。`)),
    h('div', { class: 'oj-box' }, h('p', { class: 'oj-h' }, '你該看的幾格'), bEvid),
    h('div', { class: 'oj-box' }, h('p', { class: 'oj-h' }, '逐週發生了什麼'), bRows,
      h('p', { class: 'oj-fine' }, `這是簡化的示意，不是實測：假設每週跑 ${PER_WEEK} 個、每次都跑得完。「同名接著跑／同名撞上報錯／刪掉就沒了」照第 08 節，「前 ${WARMUP} 個 trial 是隨機暖身」照第 02 節。長條：黃色是隨機暖身的 trial，藍色是 TPE 參考了前面結果挑的。`)),
    h('div', { class: 'oj-box' }, h('p', { class: 'oj-h' }, '試試看，把這三種情況都調出來'), bMs),
    qB.box);

  const bLiveOf = (what) => ({ name: nameLive, col: colLive }[what] || wkLive);
  function setB(n, c, w, what, drag = false) {
    const before = simB(bName, bCol, weeks);
    const changed = n !== bName || c !== bCol || w !== weeks;
    const prev = { name: bName, col: bCol, weeks };
    bName = n; bCol = c; weeks = w;
    if (!changed) {
      bNote = { what, text: what === 'name' ? `本來就是${nameLabel(n)}，設定沒變。` : '', before: null };
      renderAll();
      if (!drag) reveal(bLiveOf(what));
      return;
    }
    let text;
    if (what === 'name') text = `名字：${nameLabel(prev.name)} → ${nameLabel(n)}。`;
    else if (what === 'col') text = `撞名時：${collideLabel(prev.col)} → ${collideLabel(c)}。`;
    else text = `週數 ${prev.weeks} → ${w}。`;
    bNote = { what, text, before };
    st.mB = true;
    if (st.gB == null) st.sB = true; // 沒猜就動手：猜測鎖住
    const r = simB(bName, bCol, weeks);
    for (const m of B_MISSIONS) {
      if (!st.done[`b-${m.id}`] && bTest[m.id](r)) st.done[`b-${m.id}`] = true;
    }
    save();
    renderAll();
    if (!drag) reveal(bLiveOf(what));
  }

  const sameOutcome = (a, b) => a.allOk === b.allOk && a.last.count === b.last.count && a.week1 === b.week1
    && a.rows.length === b.rows.length && a.rows.every((x, i) => x.kind === b.rows[i].kind);

  function bOverall(r) {
    if (r.weeks === 1) return '整體：第 1 週哪一種改法都一樣，還分不出好壞（週數拉到 2 以上）。';
    if (r.good) return `整體：可以接受，study 裡 ${r.last.count} 個，剛好是每週 ${PER_WEEK} 個加起來。`;
    if (!r.allOk) return `整體：不能接受，第 ${r.firstErr.w} 週起報錯（至少看得出來）。`;
    return `整體：不能接受，每週都成功，study 裡卻只有 ${r.last.count} 個（應該要有 ${r.want} 個）。`;
  }
  function nameLine(r) {
    const same = bNote.what === 'name' && bNote.before && sameOutcome(bNote.before, r) ? `第 ${r.weeks} 週的結果沒變。` : '';
    const head = bNote.what === 'name' ? `${bNote.text}${same}` : '';
    if (r.name === 'new') return `${head}每週都開一個新的 study，不會撞名；study 裡只有這一週的 trial。`;
    if (r.weeks === 1) return `${head}每週同一個名字：第 2 週起會遇到上週的同名 study，怎麼處理看下一個設定。現在才第 1 週，還沒撞名。`;
    return `${head}每週同一個名字：第 2 週起每週都會遇到上週的同名 study，現在照「${collideLabel(r.collide)}」處理。`;
  }
  function colLine(r) {
    const head = bNote.what === 'col' ? bNote.text : '';
    const same = bNote.what === 'col' && bNote.before && sameOutcome(bNote.before, r) ? '結果沒變。' : '';
    if (r.name === 'new') return `${head}名字每週都換，不會撞名，這個設定用不到${same ? `；${same}` : '。'}`;
    if (r.weeks === 1) return `${head}第 1 週還沒有同名的 study，這個設定從第 2 週才用得到${same ? `；${same}` : '。'}`;
    if (r.collide === 'resume') return `${head}同名就接著跑：第 2 週起把這週的 ${PER_WEEK} 個加進上週的 study。`;
    if (r.collide === 'wipe') return `${head}先刪掉再建：第 2 週起每週一開頭，就把上週留下的 trial 整個刪掉。`;
    return `${head}什麼都沒加：第 2 週起同名撞上就報錯，一個 trial 都沒跑。`;
  }
  function weekDesc(x) {
    if (x.kind === 'error') return `報錯：同名撞上，沒跑；study 裡還是 ${x.count} 個`;
    const intro = {
      first: '第一次執行，開一個新的 study',
      fresh: '開一個新名字的 study，從零開始',
      resume: `接著 study 裡原有的 ${x.prev} 個再跑 ${x.ran} 個`,
      wipe: `先刪掉 study 裡原有的 ${x.deleted} 個，再重建`,
    }[x.kind];
    let mix;
    if (x.random === x.ran) mix = `這 ${x.ran} 個都是隨機暖身`;
    else if (x.random === 0) mix = `這 ${x.ran} 個都是 TPE 參考了前面 ${x.prev} 個挑的`;
    else mix = `這 ${x.ran} 個裡 ${x.random} 個是隨機暖身、${x.tpe} 個是 TPE 挑的`;
    return `成功：${intro} → study 裡 ${x.count} 個；${mix}`;
  }
  function wkLine(r) {
    const head = bNote.what === 'wk' ? bNote.text : '';
    return `${head}第 ${r.weeks} 週${weekDesc(r.last).replace(/^成功：/, '：成功，').replace(/^報錯：/, '：報錯，')}。`;
  }
  function bSummary(r) {
    if (r.weeks === 1) {
      return ['warn', `第 1 週不管哪一種改法都一樣：成功、study 裡 ${PER_WEEK} 個。光看第一次分不出好壞，把週數拉到 2 以上。`];
    }
    if (r.good) {
      const tpe = r.firstTpe ? `第 ${r.firstTpe} 週起 TPE 參考得到前面的結果。` : `study 裡還不到 ${WARMUP + 1} 個，TPE 還在暖身；再多跑一週就會參考前面的結果。`;
      return ['ok', `可以接受：${r.weeks} 週都成功，study 裡 ${r.last.count} 個，剛好是每週 ${PER_WEEK} 個加起來，第 1 週的都還在。${tpe}`];
    }
    if (!r.allOk) {
      return ['warn', `不能接受，但至少看得出來：第 ${r.firstErr.w} 週起報錯，study 裡停在 ${r.last.count} 個（應該要有 ${r.want} 個）。`];
    }
    const why = r.name === 'new'
      ? `每週都是新的 study，第 1 週的 trial 在另一個 study 裡，這一輪看不到；每週都停在前 ${PER_WEEK} 個，全是隨機暖身，TPE 一次都沒參考到前面的結果`
      : `每週一開頭就把上週的刪光，study 裡只剩這週的 ${PER_WEEK} 個，全是隨機暖身`;
    return ['bad', `不能接受：${r.weeks} 週都成功，可是 study 裡只有 ${r.last.count} 個（應該要有 ${r.want} 個）。${why}。`];
  }
  function evidRow(label, value, tone, sub) {
    return h('li', { class: `oj-row${tone ? ` is-${tone}` : ''}` },
      h('div', { class: 'oj-top' }, h('span', { class: 'oj-n' }, label), h('span', { class: `oj-tag${tone === 'good' ? ' is-ok' : tone === 'bad' ? ' is-bad' : ''}` }, value)),
      sub ? h('p', { class: 'oj-det' }, sub) : null);
  }
  function evidence(r) {
    const okTxt = r.allOk ? `${r.weeks} 週都成功` : `第 ${r.firstErr.w} 週起報錯`;
    const w1 = { self: ['這一週就是第 1 週', ''], kept: ['都還在這個 study 裡', 'good'], other: ['在另一個 study 裡，這一輪看不到', 'bad'], gone: ['被刪掉了', 'bad'] }[r.week1];
    const one = r.weeks === 1;
    const countTone = one ? '' : (r.last.count === r.want ? 'good' : 'bad');
    let tpeTxt;
    let tpeTone;
    if (r.firstTpe) { tpeTxt = `第 ${r.firstTpe} 週起有`; tpeTone = 'good'; } else if (one) { tpeTxt = '還沒（第 1 週一定在暖身）'; tpeTone = ''; } else if (r.good) { tpeTxt = `還沒，study 裡還不到 ${WARMUP + 1} 個`; tpeTone = ''; } else { tpeTxt = '一次都沒有'; tpeTone = 'bad'; }
    return [
      evidRow('每一週都跑成功了嗎', okTxt, one ? '' : (r.allOk ? '' : 'warn'), r.allOk && !one ? '對方說的「都成功」是真的，但這一格分不出有沒有累積。' : null),
      evidRow(`第 ${r.weeks} 週跑完，study 裡有幾個 trial`, `${r.last.count} 個`, countTone, `要接著累積，應該是每週 ${PER_WEEK} 個加起來：${r.want} 個。`),
      evidRow('第 1 週的 trial', w1[0], one ? '' : w1[1]),
      evidRow(`TPE 參考到前面的結果了沒（前 ${WARMUP} 個是隨機暖身）`, tpeTxt, tpeTone),
      evidRow('資料庫檔案', r.name === 'new' && r.studies > 1 ? `在，一共 ${r.db} 個 trial，分在 ${r.studies} 個 study` : `在，一共 ${r.db} 個 trial`, '',
        !one && !r.good && r.allOk && r.name === 'new' ? '檔案在、trial 也都寫進去了，但分散在不同的 study，這一格也分不出好壞。' : null),
    ];
  }
  function weekRow(x) {
    const tone = !x.ok ? 'bad' : (x.kind === 'wipe' ? 'bad' : (x.tpe > 0 ? 'good' : 'warn'));
    const bar = x.ok
      ? h('div', { class: 'oj-bar', 'aria-hidden': 'true' },
        h('i', { class: 'is-rnd', style: `width:${(x.random / PER_WEEK) * 100}%` }),
        h('i', { class: 'is-tpe', style: `width:${(x.tpe / PER_WEEK) * 100}%` }))
      : null;
    return h('li', { class: `oj-row is-${tone}` },
      h('div', { class: 'oj-top' }, h('span', { class: 'oj-n' }, `第 ${x.w} 週`),
        h('span', { class: `oj-tag ${x.ok ? 'is-ok' : 'is-bad'}` }, x.ok ? '成功' : '報錯')),
      bar,
      h('p', { class: 'oj-det' }, weekDesc(x).replace(/^(成功|報錯)：/, '')));
  }
  function guessBText(r) {
    const mine = st.gB != null ? GUESS_B.options.find((o) => o.id === st.gB).label : null;
    const at = r.name === GUESS_B.set.name && r.weeks === GUESS_B.set.weeks;
    if (at) {
      const x = r.rows[GUESS_B.set.weeks - 1];
      const alt = simB('same', 'resume', GUESS_B.set.weeks).rows[GUESS_B.set.weeks - 1];
      let cmp = SKIPPED;
      if (mine) cmp = st.rB ? `你猜的是「${mine}」${RETRY_NOTE}。` : `你猜的是「${mine}」，${Number(st.gB) === x.prev ? '跟畫面一樣' : '跟畫面不一樣'}。`;
      return `${cmp}第 ${x.w} 週那一列寫「開一個新名字的 study，從零開始」：前幾週的 trial 參考得到 ${x.prev} 個，這週的 ${x.ran} 個都是隨機暖身。換成同一個名字、同名就接著跑，第 ${alt.w} 週那一列是「接著 study 裡原有的 ${alt.prev} 個再跑 ${alt.ran} 個」。`;
    }
    const todo = [];
    if (r.name !== GUESS_B.set.name) todo.push(`名字選「${nameLabel(GUESS_B.set.name)}」`);
    if (r.weeks !== GUESS_B.set.weeks) todo.push(`週數拉到 ${GUESS_B.set.weeks}`);
    if (!mine && !st.sB) return `${st.rB ? RETRY_PRE : ''}${GUESS_OPEN}`;
    if (!mine) return `${SKIPPED}想看這一題的答案：${todo.join('、')}。`;
    return `你猜的是「${mine}」${st.rB ? RETRY_NOTE : ''}。${todo.join('、')}，就能對答案。`;
  }
  function bMissionNow(id, r) {
    if (id === 'fake') return `現在是${nameLabel(r.name)}${r.name === 'same' ? `、撞名時${collideLabel(r.collide)}` : ''}、第 ${r.weeks} 週：每週都成功，study 裡 ${r.last.count} 個。`;
    if (id === 'err') return `現在第 ${r.firstErr.w} 週起報錯，study 裡停在 ${r.last.count} 個。`;
    return `現在 study 裡 ${r.last.count} 個，第 ${r.firstTpe} 週起有 TPE 挑的 trial。`;
  }
  const QB_EXPLAIN = `把名字選每週同一個、撞名時選${collideLabel(QB.collide)}、週數拉到 ${QB.weeks}：每一列都寫「成功」，`
    + `第 2、3 週那兩列寫「${weekDesc(QB_R.rows[1]).replace(/^成功：/, '').split(' → ')[0]}」，「第 ${QB.weeks} 週跑完，study 裡有幾個 trial」那一格是 ${QB_R.last.count} 個（應該要有 ${QB_R.want} 個）。`
    + '「連跑兩次都成功」是真的，但沒有接著累積；要接受，看的是 study 裡的 trial 數是不是每週加起來、第 1 週的還在不在。';

  // ═════════ 組起來 ═════════
  const resetAll = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const foot = h('small', {});
  el.append(h('div', { class: 'oj' },
    h('p', { class: 'oj-fine' }, '兩塊都是簡化的示意，不是實測；每一塊的數字從哪裡來，寫在它的結果下面。'),
    partA, partB,
    h('div', { class: 'oj-foot' }, foot, resetAll)));

  resetAll.addEventListener('click', () => {
    // 動過控制項就可能看過答案；小題亮過解說就看過答案。這幾件事重來之後還記著。
    const keep = {
      rA: st.rA || st.mA, rB: st.rB || st.mB,
      qrA: st.qrA || st.qA.done, qrB: st.qrB || st.qB.done,
    };
    store.reset();
    st = { ...blank(), ...keep };
    save();
    cap = START_CAP; fl = START_FL;
    bName = START_B.name; bCol = START_B.collide; weeks = START_B.weeks;
    seenCaps = new Set([START_CAP]);
    aNote = { what: '', text: '', before: null };
    bNote = { what: '', text: '', before: null };
    renderAll();
    gA.els[0][1].focus();
  });

  function renderAll() {
    // A
    const r = pickA(cap, fl);
    renderGuess(gA, 'gA');
    gA.msg.textContent = guessAText(r);
    capIn.value = String(cap);
    capOut.textContent = `${cap} 棵`;
    capIn.setAttribute('aria-valuetext', `${cap} 棵`);
    flIn.value = String(fl);
    flOut.textContent = fFl(fl);
    flIn.setAttribute('aria-valuetext', fFl(fl));
    capLive.textContent = capLine(r);
    flLive.textContent = flLine(r);
    const [toneA, textA] = aSummary(r);
    aSum.className = `oj-live is-${toneA}`;
    aSum.textContent = textA;
    aRows.replaceChildren(...GROUPS.map((g) => groupRow(g, r)));
    aMs.replaceChildren(...A_MISSIONS.map((m) => {
      const done = !!st.done[`a-${m.id}`];
      const now = done && !!aNowTest[m.id] && aNowTest[m.id](r);
      const detail = now ? `${aMissionNow(m.id, r)}${m.general}` : (done ? `${m.general}${aNowTest[m.id] ? '（你調出來過；現在的設定不是這一種。）' : ''}` : null);
      return msItem(m, done, now, detail);
    }));
    renderQuiz(qA, Q_A, 'qA', QA_EXPLAIN);

    // B
    const b = simB(bName, bCol, weeks);
    renderGuess(gB, 'gB');
    gB.msg.textContent = guessBText(b);
    for (const [id, btn] of nameBtns) btn.setAttribute('aria-pressed', String(bName === id));
    colSel.value = bCol;
    wkIn.value = String(weeks);
    wkOut.textContent = `${weeks} 週`;
    wkIn.setAttribute('aria-valuetext', `${weeks} 週`);
    nameLive.textContent = `${nameLine(b)}${bOverall(b)}`;
    colLive.textContent = `${colLine(b)}${bOverall(b)}`;
    wkLive.textContent = `${wkLine(b)}${bOverall(b)}`;
    const [toneB, textB] = bSummary(b);
    bSum.className = `oj-live is-${toneB}`;
    bSum.textContent = textB;
    bEvid.replaceChildren(...evidence(b));
    bRows.replaceChildren(...b.rows.map(weekRow));
    bMs.replaceChildren(...B_MISSIONS.map((m) => {
      const done = !!st.done[`b-${m.id}`];
      const now = done && bTest[m.id](b);
      const detail = now ? `${bMissionNow(m.id, b)}${m.general}` : (done ? `${m.general}（你調出來過；現在的設定不是這一種。）` : null);
      return msItem(m, done, now, detail);
    }));
    renderQuiz(qB, Q_B, 'qB', QB_EXPLAIN);

    const nDone = [...A_MISSIONS.map((m) => `a-${m.id}`), ...B_MISSIONS.map((m) => `b-${m.id}`)].filter((k) => st.done[k]).length;
    foot.textContent = `六種情況已調出 ${nDone} 種。`;
  }

  renderAll();
}
