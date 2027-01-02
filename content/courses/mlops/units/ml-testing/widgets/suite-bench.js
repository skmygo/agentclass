// 第 08 節：測試組合台。讀者自己組一套測試、調不變性門檻，再把這套測試接成註冊前的閘門，畫面即時重算。
// 沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/ml-testing/ml-testing_ext.py）末節延伸挑戰與本課的判斷：
//   - 沒有一種測試能單獨守住模型；沒看過它紅的測試不算數（第 05 節）
//   - 閘門只有「全部跑完且全過」才放行（第 06 節）
// 依據（簡化的示意，不是實測；這次沒有新的實跑紀錄）：
//   - 每條測試在三個模型上紅或綠：第 05 節那張表（champion 10 條全綠）。
//   - 不變性：第 04 節 champion 0.9980、第 05 節 shallow 1.0000、shuffled 0.9740；達到門檻就算過（第 04 節「98% 要不變」）。
//   - 新加的那條（平均預測機率跟實際流失的比率差不超過 0.05）：實驗場 notebook 末節 LEVEL 1 參考解答，三個模型都通過；
//     unit.md 第 08 節正文寫明這件事。
//   - 閘門：第 06 節的四種結果（全過／有失敗／跑到一半就中斷／一條都沒跑到），兩種規則的差別。
// 狀態都不存：每次載入回到起點（8 種裡開 7 種、門檻 0.980、交 shallow、有失敗才擋），任務要讀者動過控制項才會打勾。
// 改內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const CSS = `
.sb { display: grid; gap: .8rem; line-height: 1.6; }
.sb p { margin: 0; }
.sb [hidden] { display: none !important; }
.sb-fine { font-size: .86rem; color: var(--ac-fg-muted); }
.sb-box { display: grid; gap: .55rem; padding: .7rem .8rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); min-width: 0; }
.sb-h { font-weight: 700; }
.sb-ctl { display: grid; gap: .3rem; min-width: 0; }
.sb-ctl-l { font-size: .92rem; font-weight: 600; }
.sb-sel { min-height: 44px; width: 100%; max-width: 100%; padding: .35rem .5rem; font: inherit; color: var(--ac-fg); background: var(--ac-surface); border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); }
.sb-sel:focus-visible, .sb-chk input:focus-visible, .sb-range:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.sb-rows { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.sb-rows > li { display: grid; gap: .25rem; min-width: 0; }
.sb-chk { display: flex; align-items: center; gap: .55rem; min-height: 44px; padding: .25rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); cursor: pointer; }
.sb-chk input { width: 1.2rem; height: 1.2rem; flex: none; accent-color: var(--ac-accent); }
.sb-chk-t { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.sb-chk-t small { display: block; font-size: .82rem; color: var(--ac-fg-muted); }
.sb-chk-st { flex: none; max-width: 42%; text-align: right; font-size: .84rem; font-weight: 600; overflow-wrap: anywhere; }
.sb-chk-st.is-bad { color: var(--ac-danger); }
.sb-chk-st.is-ok { color: var(--ac-ok); }
.sb-chk-st.is-off { color: var(--ac-fg-muted); font-weight: 400; }
.sb-rng { display: flex; align-items: center; gap: .5rem; }
.sb-rng .ac-btn { min-height: 44px; min-width: 44px; justify-content: center; }
.sb-range { flex: 1; min-width: 0; min-height: 44px; accent-color: var(--ac-accent); }
.sb-val { min-width: 3.2em; text-align: right; font-weight: 700; }
.sb-line { font-size: .9rem; padding: .3rem .55rem; border-left: 3px solid var(--ac-accent); background: var(--ac-surface); border-radius: var(--ac-radius-sm); }
.sb-line.is-ok { border-left-color: var(--ac-ok); }
.sb-line.is-bad { border-left-color: var(--ac-danger); }
.sb-line.is-warn { border-left-color: var(--ac-warn); }
.sb-just { font-size: .86rem; padding: .2rem .55rem; border-left: 3px dashed var(--ac-accent); }
.sb-gbtns { display: grid; gap: .4rem; }
.sb-gbtns .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .4rem; }
.sb-gbtns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.sb-cards { display: grid; gap: .5rem; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); margin: 0; padding: 0; list-style: none; }
.sb-card { display: grid; gap: .3rem; align-content: start; padding: .55rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); min-width: 0; }
.sb-card.is-bad { border-color: var(--ac-danger); border-width: 2px; }
.sb-card-h { font-weight: 700; font-size: .95rem; }
.sb-card-h small { display: block; font-weight: 400; font-size: .85rem; color: var(--ac-fg-muted); }
.sb-tag { justify-self: start; font-size: .84rem; font-weight: 600; padding: .05rem .5rem; border-radius: 999px; border: 1px solid var(--ac-border); }
.sb-tag.is-ok { color: var(--ac-ok); border-color: var(--ac-ok); }
.sb-tag.is-bad { color: var(--ac-danger); border-color: var(--ac-danger); }
.sb-tag.is-warn { color: var(--ac-warn); border-color: var(--ac-warn); }
.sb-kv { display: grid; gap: .1rem; margin: 0; padding: 0; list-style: none; font-size: .88rem; }
.sb-kv li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 .6rem; }
.sb-kv b { font-weight: 600; overflow-wrap: anywhere; }
.sb-kv .is-ok { color: var(--ac-ok); }
.sb-kv .is-bad { color: var(--ac-danger); }
.sb-kv .is-warn { color: var(--ac-warn); }
.sb-sum { display: grid; gap: .35rem; padding: .55rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.sb-sum.is-ok { border-left-color: var(--ac-ok); }
.sb-sum.is-bad { border-left-color: var(--ac-danger); }
.sb-sum.is-warn { border-left-color: var(--ac-warn); }
.sb-tasks { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; font-size: .92rem; }
.sb-tasks li { display: grid; gap: .1rem; padding: .3rem .5rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.sb-st { font-size: .86rem; font-weight: 600; color: var(--ac-fg-muted); }
.sb-st.is-ok { color: var(--ac-ok); }
.sb-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.sb-foot .ac-btn { min-height: 44px; }
@container (max-width: 480px) {
  .sb-chk { flex-wrap: wrap; }
  .sb-chk-st { max-width: none; width: 100%; text-align: left; padding-left: 1.75rem; }
}
`;

const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const join = (list) => list.join('、');

const MODELS = ['champion', 'shallow', 'shuffled'];
const MDESC = {
  champion: '正式版',
  shallow: '故意做得太簡單',
  shuffled: '用打亂的答案訓練',
};

// 每條測試在三個模型上紅不紅：第 05 節那張表；不變性依門檻算
const TESTS = [
  { id: 'contract', name: '合約測試', n: 3, sub: '三條：機率範圍、每次一樣、少一欄要報錯', red: {} },
  { id: 'auc', name: 'AUC 門檻', n: 1, sub: 'AUC 至少 0.95', red: { shallow: 1, shuffled: 1 } },
  { id: 'reg', name: '不比上一版退步', n: 1, sub: '答對率不比上一版低超過 2 個百分點', red: { shallow: 1, shuffled: 1 } },
  { id: 'slice', name: '切片', n: 1, sub: '每一群不比整體低超過 5 個百分點', red: { shallow: 1 } },
  { id: 'inv', name: '不變性（加雜訊）', n: 1, inv: true },
  { id: 'dir', name: '方向性', n: 2, sub: '兩條：f2 調高要上升、f3 調高要下降，總共至少動 0.20', red: { shallow: 1, shuffled: 1 } },
  { id: 'gold', name: '黃金樣本', n: 1, sub: '14 位典型流失客戶，機率不得低於 0.70', red: { shallow: 1, shuffled: 1 } },
  { id: 'new', name: '新加的那條', n: 1, sub: '平均預測機率跟實際流失的比率差不超過 0.05', red: {} },
];
const TNAME = Object.fromEntries(TESTS.map((t) => [t.id, t.name]));
const INV = { champion: 998, shallow: 1000, shuffled: 974 }; // 不變的比例 × 1000
const THR_MIN = 960;
const THR_MAX = 1000;
const THR_STEP = 2;
const fmt = (v) => (v / 1000).toFixed(3);
const fmt4 = (v) => (v / 1000).toFixed(4);

const isRed = (t, m, thr) => (t.inv ? INV[m] < thr : !!t.red[m]);
const subOf = (t, thr) => (t.inv ? `不變的比例至少 ${fmt(thr)}（第 04 節寫的是 98%）` : t.sub);

function evalA(suite, thr) {
  const on = TESTS.filter((t) => suite.has(t.id));
  const total = on.reduce((s, t) => s + t.n, 0);
  const per = {};
  for (const m of MODELS) {
    const reds = on.filter((t) => isRed(t, m, thr));
    per[m] = { reds, redN: reds.reduce((s, t) => s + t.n, 0), blocked: reds.length > 0 };
  }
  return { on, total, per };
}

// ── 閘門（第 06 節）──
const OUT = { pass: '全部跑完且全過', fail: '有測試失敗', crash: '跑到一半就中斷', none: '一條測試都沒跑到' };
const RULES = [
  { id: 'fail', label: '有失敗才擋' },
  { id: 'strict', label: '只有全部跑完且全過才放行' },
];
const RLABEL = Object.fromEntries(RULES.map((r) => [r.id, r.label]));
const registers = (rule, out) => (rule === 'strict' ? out === 'pass' : out !== 'fail');

function outcome(st, A) {
  if (st.noFind || A.on.length === 0) return 'none';
  if (st.crash) return 'crash';
  return A.per[st.model].blocked ? 'fail' : 'pass';
}

// ── 猜題：門檻拉到 1.000，不變性擋下誰 ──
const GUESS = [
  { id: 'g1', set: ['champion', 'shuffled'], label: '擋下 champion 和 shuffled，shallow 照樣過' },
  { id: 'g2', set: ['champion', 'shallow', 'shuffled'], label: '三個都擋下，沒有模型能完全不變' },
  { id: 'g3', set: ['shallow', 'shuffled'], label: '擋下 shallow 和 shuffled，champion 照樣過' },
];
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);

  const DEFAULT_SUITE = ['contract', 'auc', 'reg', 'slice', 'inv', 'dir', 'gold'];
  let st;
  let touched;
  let done;
  let guess;
  let guessLocked;
  let reveal; // 拉到 1.000 時看到的結果
  let last; // { ctl, text }
  const order = shuffle(GUESS);
  function init() {
    st = { suite: new Set(DEFAULT_SUITE), thr: 980, model: 'shallow', rule: 'fail', noFind: false, crash: false };
    touched = { suite: false, thr: false, b: false, rule: false };
    done = new Set();
    guess = null;
    guessLocked = false;
    reveal = null;
    last = null;
  }
  init();

  const setLine = (node, text, tone) => { node.className = `sb-line${tone ? ` is-${tone}` : ''}`; node.textContent = text; };
  const kvList = (rows) => h('ul', { class: 'sb-kv' }, ...rows.map(([k, v, tone]) => h('li', {}, h('span', {}, k), h('b', { class: tone ? `is-${tone}` : '' }, v))));
  const blockedList = (A, want) => MODELS.filter((m) => A.per[m].blocked === want);

  // ── 猜題區 ──
  const gBtns = h('div', { class: 'sb-gbtns' });
  const gMsg = h('p', { class: 'sb-fine', role: 'status' });
  const guessBox = h('div', { class: 'sb-box' },
    h('p', { class: 'sb-h' }, '先猜一題（可以跳過）'),
    h('p', {}, '下面有一條「不變性」測試，一開始要求不變的比例至少 0.980。如果把門檻一路拉高到 1.000（加了雜訊，預測一個都不能變），這條會擋下誰？'),
    gBtns, gMsg);

  // ── 一、組一套測試 ──
  const rowEls = {};
  const rows = h('ul', { class: 'sb-rows' }, ...TESTS.map((t) => {
    const input = h('input', { type: 'checkbox' });
    const sub = h('small', {});
    const stEl = h('span', { class: 'sb-chk-st' });
    const just = h('p', { class: 'sb-just', role: 'status' });
    input.addEventListener('change', () => {
      const before = evalA(st.suite, st.thr);
      if (input.checked) st.suite.add(t.id); else st.suite.delete(t.id);
      touched.suite = true;
      const after = evalA(st.suite, st.thr);
      last = { ctl: `t:${t.id}`, text: deltaSuite(before, after, `${input.checked ? '打開' : '關掉'}「${t.name}」`) };
      render();
    });
    rowEls[t.id] = { input, sub, stEl, just };
    return h('li', {},
      h('label', { class: 'sb-chk' }, input, h('span', { class: 'sb-chk-t' }, t.name, sub), stEl),
      just);
  }));
  const lineSuite = h('p', { class: 'sb-line', role: 'status' });

  const thrRange = h('input', { type: 'range', class: 'sb-range', min: THR_MIN, max: THR_MAX, step: THR_STEP, 'aria-label': '不變性門檻：不變的比例至少多少' });
  const thrVal = h('span', { class: 'sb-val' });
  const thrMinus = h('button', { type: 'button', class: 'ac-btn', 'aria-label': '門檻降低 0.002' }, '−');
  const thrPlus = h('button', { type: 'button', class: 'ac-btn', 'aria-label': '門檻提高 0.002' }, '+');
  const lineThr = h('p', { class: 'sb-line', role: 'status' });
  function setThr(v) {
    const nv = Math.max(THR_MIN, Math.min(THR_MAX, Math.round(v / THR_STEP) * THR_STEP));
    const prev = st.thr;
    const before = evalA(st.suite, prev);
    st.thr = nv;
    touched.thr = true;
    guessLocked = true;
    const after = evalA(st.suite, nv);
    last = { ctl: 'thr', text: deltaThr(prev, nv, before, after) };
    render();
  }
  thrRange.addEventListener('input', () => setThr(Number(thrRange.value)));
  thrMinus.addEventListener('click', () => setThr(st.thr - THR_STEP));
  thrPlus.addEventListener('click', () => setThr(st.thr + THR_STEP));

  const sumA = h('div', { class: 'sb-sum', role: 'status' });
  const cardsA = h('ul', { class: 'sb-cards' });

  const boxA = h('div', { class: 'sb-box' },
    h('p', { class: 'sb-h' }, '一、組一套測試，看三個模型各被哪幾條擋下'),
    h('div', { class: 'sb-ctl' }, h('span', { class: 'sb-ctl-l' }, '這套測試要放哪幾種（勾了就會跑）'), rows, lineSuite),
    h('div', { class: 'sb-ctl' }, h('span', { class: 'sb-ctl-l' }, '不變性的門檻'),
      h('div', { class: 'sb-rng' }, thrMinus, thrRange, thrPlus, thrVal), lineThr),
    sumA, cardsA);

  // ── 二、接成閘門 ──
  const modelSel = h('select', { class: 'sb-sel', 'aria-label': '交件的是哪一個模型' },
    ...MODELS.map((m) => h('option', { value: m }, `${m}（${MDESC[m]}）`)));
  const ruleSel = h('select', { class: 'sb-sel', 'aria-label': '閘門的規則' },
    ...RULES.map((r) => h('option', { value: r.id }, r.label)));
  const noFindIn = h('input', { type: 'checkbox' });
  const crashIn = h('input', { type: 'checkbox' });
  const lineModel = h('p', { class: 'sb-line', role: 'status' });
  const lineRule = h('p', { class: 'sb-line', role: 'status' });
  const lineNoFind = h('p', { class: 'sb-line', role: 'status' });
  const lineCrash = h('p', { class: 'sb-line', role: 'status' });
  const sumB = h('div', { class: 'sb-sum', role: 'status' });
  const kvB = h('div', {});

  function changeB(ctl, what, mutate) {
    const A = evalA(st.suite, st.thr);
    const before = { out: outcome(st, A), reg: registers(st.rule, outcome(st, A)), model: st.model };
    mutate();
    if (ctl === 'rule') touched.rule = true;
    touched.b = true;
    const out = outcome(st, A);
    const reg = registers(st.rule, out);
    last = { ctl, text: deltaB(before, { out, reg, model: st.model }, what) };
    render();
  }
  modelSel.addEventListener('change', () => changeB('model', `換成交 ${modelSel.value}`, () => { st.model = modelSel.value; }));
  ruleSel.addEventListener('change', () => changeB('rule', `規則換成「${RLABEL[ruleSel.value]}」`, () => { st.rule = ruleSel.value; }));
  noFindIn.addEventListener('change', () => changeB('noFind', `${noFindIn.checked ? '打開' : '關掉'}「找不到測試」`, () => { st.noFind = noFindIn.checked; }));
  crashIn.addEventListener('change', () => changeB('crash', `${crashIn.checked ? '打開' : '關掉'}「跑到一半就中斷」`, () => { st.crash = crashIn.checked; }));

  const boxB = h('div', { class: 'sb-box' },
    h('p', { class: 'sb-h' }, '二、把上面這套測試接成註冊前的閘門'),
    h('div', { class: 'sb-ctl' }, h('span', { class: 'sb-ctl-l' }, '這次交來註冊的模型'), modelSel, lineModel),
    h('div', { class: 'sb-ctl' }, h('span', { class: 'sb-ctl-l' }, '閘門的規則'), ruleSel, lineRule),
    h('div', { class: 'sb-ctl' }, h('label', { class: 'sb-chk' }, noFindIn,
      h('span', { class: 'sb-chk-t' }, '測試的檔名沒照規矩取', h('small', {}, '工具找不到任何測試'))), lineNoFind),
    h('div', { class: 'sb-ctl' }, h('label', { class: 'sb-chk' }, crashIn,
      h('span', { class: 'sb-chk-t' }, '測試程式本身寫壞了', h('small', {}, '跑到一半就中斷'))), lineCrash),
    sumB, kvB);

  // ── 任務 ──
  const TASKS = [
    { id: 'shallowThrough', text: '關掉幾種測試，讓 shallow 混過去（開著的每一條在它身上都是綠的）',
      ok: (A) => touched.suite && A.on.length > 0 && !A.per.shallow.blocked,
      how: '擋 shallow 的是 AUC 門檻、不比上一版退步、切片、方向性、黃金樣本；只剩合約、不變性、新加的那條時，它就混過去。' },
    { id: 'shuffledThrough', text: '讓 shuffled 混過去',
      ok: (A) => (touched.suite || touched.thr) && A.on.length > 0 && !A.per.shuffled.blocked,
      how: '擋 shuffled 的是 AUC 門檻、不比上一版退步、不變性（門檻高過 0.974 時）、方向性、黃金樣本；切片放過它，因為它對每一群都一樣爛。' },
    { id: 'newOnly', text: '只留「新加的那條」，看它紅不紅',
      ok: (A) => touched.suite && A.on.length === 1 && A.on[0].id === 'new',
      how: '三個模型全部放行，連什麼都沒學到的 shuffled 也過：沒看過它紅，就不知道它擋不擋得住東西。' },
    { id: 'champBlocked', text: '把不變性門檻調到連 champion 都被擋下',
      ok: (A) => touched.thr && st.suite.has('inv') && A.per.champion.blocked,
      how: '門檻高過 champion 的 0.9980 時，champion 被擋，shallow（1.0000）照樣過：門檻越嚴，越不隨輸入變的模型越佔便宜。' },
    { id: 'unchecked', text: '在閘門那裡，讓一個沒被檢查過的模型被註冊',
      ok: (A) => (touched.b || touched.suite) && ['none', 'crash'].includes(outcome(st, A)) && registers(st.rule, outcome(st, A)),
      how: '規則是「有失敗才擋」時，一條都沒跑到、跑到一半就中斷，都沒有任何一條顯示失敗，閘門就放行了。' },
    { id: 'strictBlocks', text: '換一種閘門規則，讓同樣沒被檢查過的情況被擋下',
      ok: (A) => touched.rule && st.rule === 'strict' && ['none', 'crash'].includes(outcome(st, A)),
      how: '「只有全部跑完且全過才放行」：沒跑完、沒跑到，都不是全過，一律擋下。' },
  ];
  const taskList = h('ul', { class: 'sb-tasks' });
  const count = h('span', { class: 'sb-fine', role: 'status' });
  const resetBtn = h('button', { type: 'button', class: 'ac-btn' }, '全部重來');
  resetBtn.addEventListener('click', () => { init(); render(); });

  el.append(h('div', { class: 'sb' },
    h('p', { class: 'sb-fine' }, '這是簡化的示意，不是實測：每條測試在三個模型上是紅是綠，照第 05 節那張實測表；不變的比例用第 04、05 節的數字；新加的那條照上面正文說的參考解答（三個都通過）；閘門的四種結果照第 06 節。'),
    guessBox, boxA, boxB,
    h('div', { class: 'sb-box' }, h('p', { class: 'sb-h' }, '試試看能不能調出這幾種情況'), taskList,
      h('div', { class: 'sb-foot' }, count, resetBtn))));

  // ── 文字 ──
  function deltaSuite(before, after, what) {
    const parts = [];
    for (const m of MODELS) {
      const b = before.per[m];
      const a = after.per[m];
      if (b.blocked !== a.blocked) parts.push(`${m} 從${b.blocked ? '擋下' : '放行'}變成${a.blocked ? '擋下' : '放行'}`);
      else if (b.redN !== a.redN) parts.push(`${m} 照樣${a.blocked ? '擋下' : '放行'}，紅的從 ${b.redN} 條變 ${a.redN} 條`);
    }
    if (!parts.length) return `剛才${what}：三個模型的結果都沒變，這種測試在三個模型身上現在都是綠的。`;
    return `剛才${what}：${parts.join('；')}。`;
  }
  function deltaThr(prev, nv, before, after) {
    if (prev === nv) return `剛才：門檻已經是${nv === THR_MAX ? '最高' : nv === THR_MIN ? '最低' : ''}的 ${fmt(nv)}，沒有變。`;
    const parts = [];
    for (const m of MODELS) {
      const bOk = INV[m] >= prev;
      const aOk = INV[m] >= nv;
      if (bOk !== aOk) parts.push(`${m} 從${bOk ? '達到' : '沒達到'}變成${aOk ? '達到' : '沒達到'}`);
    }
    let s = `剛才 ${fmt(prev)} → ${fmt(nv)}：${parts.length ? parts.join('；') : '三個模型達不達到都沒變'}。`;
    if (!st.suite.has('inv')) s += '不變性現在沒勾，擋不擋都不受影響。';
    else if (parts.length) {
      const flips = MODELS.filter((m) => before.per[m].blocked !== after.per[m].blocked);
      if (flips.length) s += `整套的結果：${flips.map((m) => `${m} ${after.per[m].blocked ? '變成擋下' : '變成放行'}`).join('、')}。`;
      else s += '整套的結果沒變（還有別的測試在擋）。';
    }
    return s;
  }
  function deltaB(b, a, what) {
    const who = (x) => (x.reg ? `${x.model} 被註冊` : `${x.model} 被擋下`);
    if (b.reg === a.reg && b.model === a.model) return `剛才${what}：閘門的結果沒變，仍是 ${who(a)}。`;
    if (b.reg === a.reg) return `剛才${what}：閘門照樣${a.reg ? '放行' : '擋下'}，現在是 ${who(a)}。`;
    return `剛才${what}：從 ${who(b)}，變成 ${who(a)}。`;
  }
  function invStatus(thr) {
    const ok = MODELS.filter((m) => INV[m] >= thr);
    const no = MODELS.filter((m) => INV[m] < thr);
    if (!no.length) return `${join(ok)} 都達到`;
    if (!ok.length) return `${join(no)} 都沒達到`;
    return `${join(ok)} 達到，${join(no)} 沒達到`;
  }

  function renderGuess() {
    gBtns.replaceChildren(...order.map((o) => {
      const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': String(guess === o.id) }, o.label);
      b.disabled = guessLocked;
      b.addEventListener('click', () => { if (guessLocked) return; guess = o.id; render(); });
      return b;
    }));
    if (touched.thr && st.thr === THR_MAX && !reveal) {
      reveal = { set: MODELS.filter((m) => INV[m] < THR_MAX) };
    }
    const g = GUESS.find((o) => o.id === guess);
    if (reveal) {
      const pass = MODELS.filter((m) => !reveal.set.includes(m));
      const seen = `你拉到 ${fmt(THR_MAX)} 時，這條擋下 ${join(reveal.set)}${pass.length ? `，${join(pass)} 照樣過` : ''}（不變的比例：${MODELS.map((m) => `${m} ${fmt4(INV[m])}`).join('、')}）。`;
      if (g) gMsg.textContent = `${seen}你猜「${g.label}」：${sameSet(g.set, reveal.set) ? '猜對了。' : '不是這樣。'}什麼都不學的模型本來就最「穩定」（第 05 節）。`;
      else gMsg.textContent = `${seen}你沒有先猜。什麼都不學的模型本來就最「穩定」（第 05 節）。`;
    } else if (g && guessLocked) {
      gMsg.textContent = `你猜「${g.label}」，已經鎖住。把下面的不變性門檻拉到 ${fmt(THR_MAX)}，這裡會用同一個模擬對答案。`;
    } else if (g) {
      gMsg.textContent = `你猜「${g.label}」。一動下面的門檻，猜測就鎖住；拉到 ${fmt(THR_MAX)} 時這裡會對答案。`;
    } else if (guessLocked) {
      gMsg.textContent = `你已經動過門檻，這題就不猜了；拉到 ${fmt(THR_MAX)} 一樣看得到。`;
    } else {
      gMsg.textContent = '可以先選一個，也可以跳過直接動手。';
    }
  }

  function render() {
    const A = evalA(st.suite, st.thr);

    // 測試清單
    for (const t of TESTS) {
      const r = rowEls[t.id];
      const on = st.suite.has(t.id);
      r.input.checked = on;
      r.sub.textContent = subOf(t, st.thr);
      const reds = MODELS.filter((m) => isRed(t, m, st.thr));
      const txt = reds.length ? `紅：${join(reds)}` : '三個都綠';
      r.stEl.textContent = on ? txt : `沒勾（${reds.length ? `勾了會紅：${join(reds)}` : '勾了三個都綠'}）`;
      r.stEl.className = `sb-chk-st ${on ? (reds.length ? 'is-bad' : 'is-ok') : 'is-off'}`;
      const isLast = last && last.ctl === `t:${t.id}`;
      r.just.hidden = !isLast;
      r.just.textContent = isLast ? last.text : '';
    }
    const blk = blockedList(A, true);
    const pas = blockedList(A, false);
    let suiteText;
    let suiteTone;
    if (!A.on.length) {
      suiteText = '一條測試都沒勾：三個模型都沒有東西擋。接到下面的閘門，就是「一條測試都沒跑到」。';
      suiteTone = 'bad';
    } else {
      suiteText = `勾了 ${A.on.length} 種、共 ${A.total} 條：${blk.length ? `擋下 ${join(blk)}` : '一個都沒擋'}${pas.length ? `；放行 ${join(pas)}` : ''}。`;
      const goodSuite = A.per.shallow.blocked && A.per.shuffled.blocked && !A.per.champion.blocked;
      suiteTone = goodSuite ? 'ok' : 'bad';
    }
    setLine(lineSuite, suiteText, suiteTone);

    // 門檻
    thrRange.value = String(st.thr);
    thrVal.textContent = fmt(st.thr);
    thrMinus.disabled = st.thr <= THR_MIN;
    thrPlus.disabled = st.thr >= THR_MAX;
    const edge = st.thr === THR_MAX ? '（最高）' : st.thr === THR_MIN ? '（這裡最低）' : '';
    let thrText = `門檻 ${fmt(st.thr)}${edge}：${invStatus(st.thr)}。`;
    if (touched.thr) thrText += `（不變的比例：${MODELS.map((m) => `${m} ${fmt4(INV[m])}`).join('、')}）`;
    thrText += st.suite.has('inv') ? `整套：${blk.length ? `擋下 ${join(blk)}` : '一個都沒擋'}${pas.length ? `，放行 ${join(pas)}` : ''}。` : '不變性現在沒勾，這個門檻不影響結果。';
    if (last && last.ctl === 'thr') thrText += ` ${last.text}`;
    setLine(lineThr, thrText, st.suite.has('inv') && A.per.champion.blocked ? 'warn' : '');

    // 一的總結
    const ps = [];
    let tone = 'ok';
    if (!A.on.length) {
      ps.push('一條都沒勾，三個模型都會被當成通過。');
      tone = 'bad';
    } else {
      if (A.per.champion.blocked) {
        ps.push(`champion 被「${join(A.per.champion.reds.map((t) => t.name))}」擋下：不變性門檻 ${fmt(st.thr)} 比 champion 的 ${fmt4(INV.champion)} 還嚴，好模型也過不了。`);
        tone = 'warn';
      }
      for (const m of ['shallow', 'shuffled']) {
        if (!A.per[m].blocked) {
          ps.push(`${m} 混過去了：勾著的「${join(A.on.map((t) => t.name))}」在它身上全是綠的。`);
          tone = 'bad';
        }
      }
      const redNever = A.on.filter((t) => MODELS.every((m) => !isRed(t, m, st.thr)));
      if (redNever.length === A.on.length) {
        ps.push('勾著的每一條，在三個模型身上都是綠的：沒看過它紅，就不知道它擋不擋得住東西（第 05 節）。');
      }
      if (A.per.shallow.blocked && A.per.shuffled.blocked) {
        const s1 = A.per.shallow.reds.map((t) => t.name);
        const s2 = A.per.shuffled.reds.map((t) => t.name);
        const same = sameSet(s1, s2);
        ps.push(`兩個壞模型都擋下了。擋 shallow 的是「${join(s1)}」；擋 shuffled 的是「${join(s2)}」${same ? '，這次是同一批。' : '，不是同一組。'}`);
        const miss = ['reg', 'slice'].filter((id) => !st.suite.has(id)).map((id) => TNAME[id]);
        const MISS_TXT = { reg: '「比上一版差一點、還在門檻之上」', slice: '「平均數把某一群人的災難藏起來」' };
        const missTxt = ['reg', 'slice'].filter((id) => !st.suite.has(id)).map((id) => MISS_TXT[id]);
        if (miss.length) ps.push(`但這套沒勾「${join(miss)}」。這裡只有兩個壞模型；第 03 節說的${missTxt.join('和')}，這套看不到。`);
        else if (!A.per.champion.blocked) ps.push('champion 也過了：這套擋得住兩種不同的壞法，也不會誤擋好模型。');
        if (tone === 'ok' && miss.length) tone = 'warn';
      }
    }
    sumA.className = `sb-sum is-${tone}`;
    sumA.replaceChildren(...ps.map((t) => h('p', {}, t)));
    cardsA.replaceChildren(...MODELS.map((m) => {
      const p = A.per[m];
      const shouldBlock = m !== 'champion';
      const wrong = A.on.length > 0 && p.blocked !== shouldBlock;
      const tag = !A.on.length ? ['沒有測試，看不出來', 'warn'] : p.blocked ? [`擋下（紅 ${p.redN} 條）`, shouldBlock ? 'ok' : 'bad'] : [`放行（${A.total} 條全綠）`, shouldBlock ? 'bad' : 'ok'];
      const kv = A.on.map((t) => {
        const r = isRed(t, m, st.thr);
        return [`${t.name}${t.n > 1 ? `（${t.n} 條）` : ''}`, r ? '紅' : '綠', r ? 'bad' : 'ok'];
      });
      return h('li', { class: `sb-card${wrong || !A.on.length ? ' is-bad' : ''}` },
        h('p', { class: 'sb-card-h' }, m, h('small', {}, MDESC[m])),
        h('span', { class: `sb-tag is-${tag[1]}` }, tag[0]),
        kv.length ? kvList(kv) : h('p', { class: 'sb-fine' }, '一條測試都沒勾。'));
    }));

    // 二、閘門
    modelSel.value = st.model;
    ruleSel.value = st.rule;
    noFindIn.checked = st.noFind;
    crashIn.checked = st.crash;
    const out = outcome(st, A);
    const reg = registers(st.rule, out);
    const m = st.model;
    const act = reg ? `閘門放行，${m} 被註冊了` : '閘門擋下，沒有註冊';
    const lastB = (ctl) => (last && last.ctl === ctl ? ` ${last.text}` : '');
    const gateTone = (() => {
      if (out === 'none' || out === 'crash') return reg ? 'bad' : 'ok';
      if (out === 'pass') return m === 'champion' ? 'ok' : 'bad';
      return m === 'champion' ? 'warn' : 'ok';
    })();

    let mText;
    if (out === 'none') mText = `交 ${m}：這次一條測試都沒跑到，它好不好，測試沒告訴你。${act}。`;
    else if (out === 'crash') mText = `交 ${m}：這次測試跑到一半就中斷，沒有任何一條顯示失敗，它好不好也沒檢查完。${act}。`;
    else mText = `交 ${m}：勾著的 ${A.total} 條裡紅 ${A.per[m].redN} 條 →「${OUT[out]}」。${act}。`;
    setLine(lineModel, mText + lastB('model'), gateTone);

    const rS = registers('strict', out);
    const rF = registers('fail', out);
    let rText;
    if (rS === rF) rText = `這次的結果是「${OUT[out]}」：兩種規則都${rS ? '放行' : '擋下'}，這種情況分不出哪一種寫得對。現在是：${act}。`;
    else rText = `這次的結果是「${OUT[out]}」：「有失敗才擋」會放行，「只有全部跑完且全過才放行」會擋下。你選「${RLABEL[st.rule]}」：${act}。`;
    setLine(lineRule, rText + lastB('rule'), gateTone);

    let nText;
    if (st.noFind) nText = '開著：工具找不到任何測試，結果是「一條測試都沒跑到」。';
    else if (!A.on.length) nText = '關著：測試照常會被找到，可是上面一條都沒勾，照樣是「一條測試都沒跑到」。';
    else nText = '關著：測試照常會被找到。';
    setLine(lineNoFind, `${nText}${act}。${lastB('noFind')}`, gateTone);

    let cText;
    if (!st.crash) cText = out === 'none' ? '關著。（這次本來就一條都沒跑到。）' : '關著：測試會跑完。';
    else if (st.noFind) cText = '開著，但用不到：上面的開關讓工具一條測試都沒找到，結果仍是「一條測試都沒跑到」。';
    else if (!A.on.length) cText = '開著，但用不到：上面一條測試都沒勾，結果仍是「一條測試都沒跑到」。';
    else cText = '開著：測試跑到一半就中斷，沒有任何一條顯示失敗。';
    setLine(lineCrash, `${cText}${act}。${lastB('crash')}`, gateTone);

    const bs = [];
    if (out === 'pass' && m === 'champion') bs.push('放行 champion，這次是對的：勾著的每一條都跑了、都過了。');
    else if (out === 'pass') bs.push(`${m} 被註冊了。閘門照它的規則做，換哪一種規則都一樣；問題在上面那套測試：勾著的每一條在 ${m} 身上都是綠的。`);
    else if (out === 'fail' && m !== 'champion') bs.push(`擋下 ${m}，對。不過這種情況兩種規則都會擋，光看這次分不出閘門的規則寫得對不對。`);
    else if (out === 'fail') bs.push(`champion 被擋下：上面「${join(A.per.champion.reds.map((t) => t.name))}」對它太嚴。閘門照規則做，要改的是那條測試的門檻。`);
    else if (reg) {
      bs.push(`${m} 被註冊了，可是${out === 'none' ? '沒有任何一條測試跑到' : '測試沒跑完'}：這一版沒被檢查過。只寫「有失敗才擋」的閘門，會把這種情況當成通過（第 06 節）。`);
      if (m === 'champion') bs.push('就算這次交的剛好是 champion，也沒有測試證明這件事。');
    } else bs.push(`擋下，對：${out === 'none' ? '一條測試都沒跑到' : '測試跑到一半就中斷'}，這一版沒被完整檢查過，不能註冊。`);
    sumB.className = `sb-sum is-${gateTone}`;
    sumB.replaceChildren(...bs.map((t) => h('p', {}, t)));
    kvB.replaceChildren(kvList([
      ['交件', `${m}（${MDESC[m]}）`, ''],
      ['這次跑出來的結果', OUT[out], out === 'pass' ? 'ok' : out === 'fail' ? 'bad' : 'warn'],
      ['閘門的規則', RLABEL[st.rule], ''],
      ['有沒有註冊', reg ? '註冊了' : '沒有', gateTone === 'ok' ? 'ok' : gateTone === 'bad' ? 'bad' : 'warn'],
    ]));

    // 任務
    for (const t of TASKS) if (t.ok(A)) done.add(t.id);
    taskList.replaceChildren(...TASKS.map((t) => {
      const now = t.ok(A);
      const has = done.has(t.id);
      const stTxt = has ? (now ? '✓ 試出來過，目前就是這個狀態' : '✓ 試出來過') : '還沒試出來';
      return h('li', {}, h('span', {}, t.text), h('span', { class: `sb-st${has ? ' is-ok' : ''}` }, stTxt),
        has ? h('span', { class: 'sb-fine' }, t.how) : null);
    }));
    count.textContent = `試出來 ${done.size}／${TASKS.length} 項`;

    renderGuess();
  }

  render();
}
