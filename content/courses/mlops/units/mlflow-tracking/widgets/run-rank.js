// 第 05 節：換一個數字排，第一名與候選名單就跟著變。
// 讀者先猜，再自己切換 rf-autolog 用哪個數字（autolog 記的訓練集分數／自己補記的測試集 AUC／沒補記）、
// 拉候選門檻，看排名第一與候選名單什麼時候翻轉。
// 數字全部照抄課文，這裡只做排序與比門檻，不重新計算：
//   - 八個 run 的 AUC：課文開頭查詢表（legacy.js 的 RUNS，notebook 實測）；rf-depth-sweep 這個 parent run 自己沒記 AUC，不列。
//   - rf-autolog 的訓練集分數 0.992、測試集 AUC 0.966（開頭表格是 0.9656）：第 02 節。
//   - 「沒補記」是假設的情況：只開 autolog、沒自己補記測試集 AUC（第 02 節「測試集要自己補」）。
// 舊的 widgets/run-judge.js（三題選擇題）已刪除；它的 ctx.persist('judge') 存檔不再使用。
// 改數字或文字時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const RUNS = [
  { name: 'logreg-baseline', auc: 0.9508 },
  { name: 'logreg-with-artifacts', auc: 0.9508 },
  { name: 'gbdt-curve', auc: 0.9641 },
  { name: 'depth=2', auc: 0.9252 },
  { name: 'depth=4', auc: 0.9564 },
  { name: 'depth=8', auc: 0.9674 },
  { name: 'depth=16', auc: 0.9685 },
];
const RF = 'rf-autolog';
const RF_TRAIN = 0.992;
const RF_TEST = 0.9656;
const LO = 0.9; // 長條從 0.90 畫起
const HI = 1.0;
const TH_MIN = 0.9;
const TH_MAX = 0.995;
const TH_STEP = 0.005;
const TH_DEFAULT = 0.96;

const RULERS = [
  { id: 'train', label: 'autolog 記的訓練集分數（0.992）' },
  { id: 'test', label: '自己補記的測試集 AUC（0.9656）' },
  { id: 'none', label: '沒補記測試集 AUC（假設）' },
];

const MISSIONS = [
  { id: 'top-train', text: '讓 rf-autolog 排第一',
    note: '一載入時它就排第一，這不算：要從別的數字切回「autolog 記的訓練集分數」才算。',
    found: 'rf-autolog 拿 autolog 記的訓練集分數 0.992 排，一下子跳到第一。可是其他七列量的都是測試集（模型沒看過的資料），它這一列量的是訓練時看過的資料，不是同一把尺。這個第一名是比法造成的。' },
  { id: 'top-test', text: '從訓練集分數換成測試集 AUC，讓第一名換人',
    found: '換成自己補記的測試集 AUC 0.9656，第一名變成 depth=16（0.9685），depth=8（0.9674）第二，rf-autolog 掉到第三。模型一樣、run 一樣，只換了拿來比的數字，排名就翻了。0.992 和 0.966 的落差，就是第 02 節說的訓練集、測試集差距。' },
  { id: 'none', text: '讓 rf-autolog 排不進來',
    found: '只開 autolog、沒自己補記測試集 AUC，rf-autolog 就沒有能跟別人並排的數字，只能列在外面。autolog 只看得到訓練那一步（第 02 節），要比就得自己補記同一份測試集算的 AUC。' },
  { id: 'only-train', text: '讓候選名單只剩 rf-autolog 一個',
    found: '門檻拉到 0.970–0.990 之間，用測試集 AUC 的 run 全部沒過，只剩 rf-autolog 靠訓練集分數留在名單上。同一個門檻，把它換成測試集 AUC，名單就變成空的：名單長什麼樣，取決於每一列用的是不是同一把尺。' },
];

// 小題：第一次答錯只給 hint（不說出正解），第二次答錯才給正解與 explain。
const Q = {
  q: '門檻訂在 0.970，候選名單上只剩 rf-autolog 一個。要接受這份名單之前，先確認什麼？',
  answer: 'a',
  explain: '把上面切到「autolog 記的訓練集分數」、門檻拉到 0.970，名單只剩 rf-autolog，它那一列標的是「訓練集分數」；門檻不動、換成「自己補記的測試集 AUC」，畫面寫的是「高於 0.970 的候選一個都沒有」。先確認每一列都是同一份測試集算的，門檻拉在哪裡才有意義。',
  options: [
    { id: 'a', text: '每一列的分數是不是都用同一份測試集算的',
      why: '對。名單只剩它一個，正是因為它用的數字跟別人不一樣；換成同一把尺，這份名單就不成立了。' },
    { id: 'b', text: '門檻要不要再往下拉一點，讓名單多留幾個',
      hint: '門檻往下拉，名單會變長，可是每一列的分數一個都沒變。看上面排名裡 rf-autolog 那一列名字旁的小字，跟其他列寫的一樣嗎？' },
    { id: 'c', text: 'rf-autolog 的 0.992 有沒有比第二名高出夠多',
      hint: '高出多少，要先兩個數字能放在一起比才有意義。看上面排名裡 rf-autolog 那一列名字旁的小字，跟其他列寫的一樣嗎？' },
  ],
};

const CSS = `
.rk { display: grid; gap: .85rem; line-height: 1.6; }
.rk p { margin: 0; }
.rk-box { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); min-width: 0; }
.rk-h { font-weight: 700; }
.rk-btns { display: flex; flex-wrap: wrap; gap: .5rem; }
.rk-btns .ac-btn { min-height: 44px; white-space: normal; text-align: left; }
.rk-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.rk-btns .ac-btn:disabled { cursor: default; opacity: 1; }
.rk-col { display: grid; }
.rk-col .ac-btn { width: 100%; justify-content: flex-start; }
.rk-tool { display: grid; gap: .85rem; }
.rk-tool[hidden] { display: none; }
.rk .ac-choice { display: flex; flex-wrap: wrap; gap: .45rem; }
.rk .ac-choice__btn { min-height: 44px; white-space: normal; text-align: left; }
.rk-range { display: grid; gap: .3rem; }
.rk-range label { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .2rem .6rem; font-weight: 600; }
.rk-range output { font-variant-numeric: tabular-nums; font-weight: 700; color: var(--ac-fg); }
.rk-range input { width: 100%; min-height: 44px; accent-color: var(--ac-accent); }
.rk-now { font-size: .92rem; font-weight: 600; color: var(--ac-fg); }
.rk-range small, .rk-fine { font-size: .82rem; color: var(--ac-fg-muted); }
.rk-top { font-size: 1.02rem; }
.rk-top strong { overflow-wrap: anywhere; }
.rk-rows { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.rk-row { display: grid; grid-template-columns: 1.6rem minmax(0, 1fr) auto; gap: .15rem .5rem; align-items: baseline; padding: .4rem .55rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.rk-row.is-cand { border-color: var(--ac-accent); }
.rk-row.is-train { border-style: dashed; border-color: var(--ac-warn); }
.rk-rank { font-weight: 700; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.rk-name { font-weight: 600; overflow-wrap: anywhere; }
.rk-name small { display: inline-block; margin-left: .35rem; font-weight: 400; font-size: .82rem; color: var(--ac-fg-muted); }
.rk-row.is-train .rk-name small { color: var(--ac-fg); font-weight: 700; }
.rk-val { font-variant-numeric: tabular-nums; white-space: nowrap; }
.rk-badge { display: inline-block; margin-left: .35rem; padding: 0 .45rem; border: 1px solid var(--ac-accent); border-radius: 999px; font-size: .8rem; font-weight: 600; color: var(--ac-fg); background: var(--ac-accent-soft); }
.rk-bar { grid-column: 2 / -1; position: relative; height: .6rem; border-radius: 999px; background: var(--ac-surface); border: 1px solid var(--ac-border); overflow: hidden; }
.rk-bar i { position: absolute; inset: 0 auto 0 0; background: var(--ac-border-strong); border-radius: 999px; }
.rk-row.is-cand .rk-bar i { background: var(--ac-accent); }
.rk-row.is-train .rk-bar i { background: var(--ac-warn); }
.rk-bar b { position: absolute; top: -2px; bottom: -2px; width: 2px; background: var(--ac-fg); }
.rk-out { padding: .4rem .55rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); font-size: .92rem; }
.rk-sum { padding: .55rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); }
.rk-sum.is-bad { border-left-color: var(--ac-danger); }
.rk-sum.is-ok { border-left-color: var(--ac-ok); }
.rk-ms { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.rk-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.rk-ms li.is-done { border-color: var(--ac-ok); }
.rk-ms .rk-mk { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.rk-ms li.is-done .rk-mk { color: var(--ac-ok); }
.rk-ms li p { margin-top: .3rem; font-size: .92rem; }
.rk-flash { padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); }
.rk-flash[hidden] { display: none; }
.rk-flash { display: grid; gap: .45rem; }
.rk-foot { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem; }
.rk-foot small { color: var(--ac-fg-muted); font-size: .86rem; }
.rk-foot .ac-btn { min-height: 44px; }
`;

const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const fmt = (v) => (v === RF_TRAIN ? v.toFixed(3) : v.toFixed(4));
const fmtTh = (v) => v.toFixed(3);

// 依目前的尺與門檻排出名單（只排序、比門檻）
function rank(ruler, th) {
  const rows = RUNS.map((r) => ({ ...r, kind: 'test' }));
  let outside = null;
  if (ruler === 'train') rows.push({ name: RF, auc: RF_TRAIN, kind: 'train' });
  else if (ruler === 'test') rows.push({ name: RF, auc: RF_TEST, kind: 'test' });
  else outside = RF;
  rows.sort((a, b) => b.auc - a.auc);
  // 同分同名次
  rows.forEach((r, i) => { r.pos = i > 0 && rows[i - 1].auc === r.auc ? rows[i - 1].pos : i + 1; });
  const cands = rows.filter((r) => r.auc > th + 1e-9);
  return { rows, cands, outside };
}

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  ctx.css(CSS);

  const store = ctx.persist('rank', {
    default: { guess: null, q: null, qWrong: 0, done: {}, replay: false },
    version: 1,
    validate: (v) => v && typeof v === 'object'
      && (v.guess === null || v.guess === 'flip' || v.guess === 'stay')
      && (v.q === null || Q.options.some((o) => o.id === v.q))
      && (v.qWrong === undefined || Number.isInteger(v.qWrong))
      && v.done && typeof v.done === 'object',
  });
  let st = { ...store.get(), done: { ...store.get().done } };
  // 舊存檔沒有 qWrong：已選了錯的選項就當作錯過一次
  if (!Number.isInteger(st.qWrong)) st.qWrong = st.q != null && st.q !== Q.answer ? 1 : 0;
  // replay：按過「全部重來」而且之前已經看過結果，之後的猜測與小題作答都是看過答案之後的重答，不算數
  st.replay = st.replay === true;
  // 小題的答案亮出來了（答對，或答錯兩次）：之後就鎖住，不能再改選
  const qRevealed = () => st.q === Q.answer || st.qWrong >= 2;
  const save = () => store.set({ ...st, done: { ...st.done } });

  let ruler = 'train';
  let th = TH_DEFAULT;
  // 上一次畫面上的第一名：任務「排第一／第一名換人」要排名真的變了才算
  let prevTop = rank(ruler, th).rows[0].name;

  // ── 先猜 ──
  const guessOpts = shuffle([
    { id: 'flip', label: '會換人，它就不是第一名了' },
    { id: 'stay', label: '不會換人，它還是第一名' },
  ]);
  const guessBtns = h('div', { class: 'rk-btns' });
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtnEls = guessOpts.map((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, g.label);
    b.addEventListener('click', () => {
      if (st.guess != null) return;
      st.guess = g.id;
      save();
      renderAll();
      rulerPick.el.querySelector('[aria-pressed="true"]')?.focus();
    });
    guessBtns.append(b);
    return [g.id, b];
  });
  const guessBox = h('div', { class: 'rk-box' },
    h('p', {}, h('strong', {}, '先猜一下：'),
      'rf-autolog 有兩個數字：autolog 記的訓練集分數 0.992，和自己補記的測試集 AUC 0.9656；其他 run 記的都是測試集 AUC。'
      + '（訓練集是模型學習時看過的資料；測試集是刻意留下來、模型沒看過的資料。看過的資料上分數高，不代表遇到新資料也一樣好。）'
      + '拿訓練集分數跟大家排在一起，rf-autolog 是第一名。換成它的測試集 AUC，第一名會不會換人？'),
    guessBtns, guessMsg);

  // ── 控制項 ──
  const rulerPick = choiceGroup(RULERS, {
    label: 'rf-autolog 這一列用哪個數字', value: ruler,
    onChange: (id) => { if (id == null) return; ruler = id; update(); showLine(rulerNow); },
  });
  const rangeId = `rk-th-${Math.random().toString(36).slice(2, 8)}`;
  const thInput = h('input', {
    type: 'range', id: rangeId, min: String(TH_MIN), max: String(TH_MAX), step: String(TH_STEP), value: String(TH_DEFAULT),
  });
  const thOut = h('output', { for: rangeId }, fmtTh(th));
  thInput.addEventListener('input', () => { th = Math.round(Number(thInput.value) * 1000) / 1000; update(); showLine(thNow); });
  // 動了控制項之後，正下方那行結論若在畫面外，捲到剛好看得到（手機上控制項常在畫面底部）
  const showLine = (line) => {
    const r = line.getBoundingClientRect();
    if (r.bottom > window.innerHeight || r.top < 0) line.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  };
  const rulerNow = h('p', { class: 'rk-now', 'aria-live': 'polite' });
  const thNow = h('p', { class: 'rk-now', 'aria-live': 'polite' });
  const rangeBox = h('div', { class: 'rk-range' },
    h('label', { for: rangeId }, h('span', {}, '候選門檻：分數高於'), thOut),
    thInput, thNow,
    h('small', {}, `可以用方向鍵一次調 ${TH_STEP}，範圍 ${fmtTh(TH_MIN)}–${fmtTh(TH_MAX)}。`));

  // ── 結果 ──
  const topLine = h('p', { class: 'rk-top' });
  const rowsList = h('ol', { class: 'rk-rows', 'aria-label': '依分數由高到低排的 run' });
  const outBox = h('p', { class: 'rk-out', hidden: true });
  const sum = h('p', { class: 'rk-sum', role: 'status' });
  const msFlash = h('div', { class: 'rk-flash', 'aria-live': 'polite', hidden: true });
  const msList = h('ol', { class: 'rk-ms' });

  // ── 最後一小題 ──
  const qOpts = shuffle(Q.options);
  const qBtns = h('div', { class: 'rk-btns rk-col' });
  const qMsg = h('p', { 'aria-live': 'polite' });
  const qBtnEls = qOpts.map((o) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, o.text);
    b.addEventListener('click', () => {
      if (qRevealed()) return;
      st.q = o.id;
      if (o.id !== Q.answer) st.qWrong += 1;
      save();
      renderAll();
    });
    qBtns.append(b);
    return [o.id, b];
  });

  const resetAll = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const foot = h('small', {});

  const tool = h('div', { class: 'rk-tool' },
    h('div', { class: 'rk-box' },
      h('p', { class: 'rk-h' }, 'rf-autolog 這一列用哪個數字'), rulerPick.el, rulerNow,
      rangeBox),
    h('div', { class: 'rk-box' },
      h('p', { class: 'rk-h' }, '照分數由高到低排，高於門檻的標成候選'),
      topLine, rowsList, outBox, sum, msFlash,
      h('p', { class: 'rk-fine' }, '這是照課文數字排的簡化示意，不是重新實測：分數是本課開頭表格與第 02 節的 notebook 實測紀錄，這裡只做排序、比門檻；「沒補記」是假設的情況。長條從 0.90 畫起，把差距放大了。')),
    h('div', { class: 'rk-box' },
      h('p', { class: 'rk-h' }, '試試看，把這四種情況都調出來'), msList),
    h('div', { class: 'rk-box' },
      h('p', {}, h('strong', {}, '最後一小題：'), Q.q), qBtns, qMsg));

  el.append(h('div', { class: 'rk' }, guessBox, tool, h('div', { class: 'rk-foot' }, foot, resetAll)));

  function checkMissions(res) {
    const hit = [];
    const top = res.rows[0];
    // 排第一、第一名換人：要這次操作讓第一名真的換了才算（只拉門檻、再點一次同一顆按鈕都不算）
    if (ruler === 'train' && top.name === RF && prevTop !== RF) hit.push('top-train');
    if (ruler === 'test' && top.name !== RF && prevTop === RF) hit.push('top-test');
    if (ruler === 'none') hit.push('none');
    if (ruler === 'train' && res.cands.length === 1 && res.cands[0].name === RF) hit.push('only-train');
    const fresh = hit.filter((id) => !st.done[id]);
    fresh.forEach((id) => { st.done[id] = true; });
    if (fresh.length) {
      save();
      msFlash.hidden = false;
      msFlash.replaceChildren(...fresh.map((id) => {
        const m = MISSIONS.find((x) => x.id === id);
        let extra = '';
        if (id === 'top-test' && st.guess && !st.replay) extra = st.guess === 'flip' ? '跟你一開始猜的一樣。' : '跟你一開始猜的不一樣。';
        return ctx.lib.h('span', { class: 'rk-fl' }, `調出來了：${m.text}。${extra}${m.found}`);
      }));
    }
  }

  function update() {
    msFlash.hidden = true;
    const res = rank(ruler, th);
    checkMissions(res);
    prevTop = res.rows[0].name;
    renderAll();
  }

  resetAll.addEventListener('click', () => {
    const seen = st.replay || st.guess != null || st.q != null || Object.keys(st.done).length > 0;
    store.reset();
    st = { guess: null, q: null, qWrong: 0, done: {}, replay: seen };
    if (seen) save();
    ruler = 'train';
    th = TH_DEFAULT;
    prevTop = rank(ruler, th).rows[0].name;
    rulerPick.set(ruler);
    thInput.value = String(TH_DEFAULT);
    msFlash.hidden = true;
    renderAll();
    guessBtnEls[0][1].focus();
  });

  function renderAll() {
    // 先猜
    for (const [id, b] of guessBtnEls) {
      b.setAttribute('aria-pressed', String(st.guess === id));
      b.disabled = st.guess != null;
    }
    const res = rank(ruler, th);
    const top = res.rows[0];
    if (st.guess == null) {
      guessMsg.textContent = st.replay
        ? '你按過「全部重來」，之前已經看過結果；這次重猜只是重新來一次，不算猜對猜錯。猜完會打開下面的排名。'
        : '猜完會打開下面的排名，自己切換一次就知道。';
    } else if (st.done['top-test']) {
      const testTop = rank('test', th).rows[0].name;
      const mine = st.guess === 'flip' ? '會換人' : '不會換人';
      guessMsg.textContent = st.replay
        ? `你猜的是「${mine}」（這是看過答案之後的重答，不算數）。從訓練集分數換成測試集 AUC，第一名從 ${RF} 換成 ${testTop}。`
        : `你猜的是「${mine}」。從訓練集分數換成測試集 AUC，第一名從 ${RF} 換成 ${testTop}，`
          + (st.guess === 'flip' ? '跟你猜的一樣。' : '跟你猜的不一樣。');
    } else if (ruler === 'train') {
      guessMsg.textContent = `猜好了。現在 ${RF} 用的是訓練集分數、排第一：把它換成測試集 AUC，看第一名是誰。`;
    } else {
      guessMsg.textContent = `題目問的是從訓練集分數換成測試集 AUC。現在 ${RF} ${ruler === 'test' ? '已經用測試集 AUC' : '沒有可比的數字'}，`
        + `第一名是 ${top.name}；先切回訓練集分數，再換成測試集 AUC，看第一名換不換人。`;
    }
    tool.hidden = st.guess == null;

    // 控制項正下方的一行結論：先寫這一項，再接整體結論（手機上不用往下捲就看得到）
    const rfRow = res.rows.find((r) => r.name === RF);
    const cn = res.cands.map((r) => r.name);
    const rfMixed = ruler === 'train' && (top.name === RF || cn.includes(RF));
    const fair = rfMixed
      ? `${RF} 這一列不是同一把尺，不能直接算數。`
      : (ruler === 'none' ? `排進來的都是測試集 AUC，只是 ${RF} 缺了可比的數字。` : '每一列都是同一份測試集算的 AUC，比得公平。');
    const overall = ` 整體：第一名 ${top.name}，候選 ${cn.length} 個；${fair}`;
    let rulerLine;
    if (ruler === 'train') rulerLine = `${RF} 現在用訓練集分數 ${fmt(RF_TRAIN)}，排第 ${rfRow.pos} 名；其他七列都是測試集 AUC。`;
    else if (ruler === 'test') rulerLine = `${RF} 現在用測試集 AUC ${fmt(RF_TEST)}，排第 ${rfRow.pos} 名；第一名是 ${top.name}。`;
    else rulerLine = `${RF} 現在沒有可比的數字，排不進來；第一名是 ${top.name}。`;
    if (ruler === 'train' && top.name === RF && !st.done['top-train']) {
      rulerLine += `（任務「讓 ${RF} 排第一」要從別的數字切回來才算，只拉門檻或再按這顆不算。）`;
    }
    rulerNow.textContent = rulerLine + overall;
    thNow.textContent = (cn.length
      ? `高於 ${fmtTh(th)} 的候選 ${cn.length} 個：${cn.join('、')}${cn.includes(RF) && ruler === 'train' ? `（${RF} 用的是訓練集分數）` : ''}。`
      : `高於 ${fmtTh(th)} 的候選一個都沒有。`) + overall;

    // 排名
    thOut.textContent = fmtTh(th);
    topLine.replaceChildren('第一名：', h('strong', {}, top.name), `（${fmt(top.auc)}，${top.kind === 'train' ? '訓練集分數' : '測試集 AUC'}）`);
    const pct = (v) => `${Math.max(0, Math.min(100, ((v - LO) / (HI - LO)) * 100)).toFixed(1)}%`;
    const candSet = new Set(res.cands.map((r) => r.name));
    rowsList.replaceChildren(...res.rows.map((r) => {
      const cand = candSet.has(r.name);
      const cls = ['rk-row', cand ? 'is-cand' : '', r.kind === 'train' ? 'is-train' : ''].filter(Boolean).join(' ');
      return h('li', { class: cls },
        h('span', { class: 'rk-rank' }, String(r.pos)),
        h('span', { class: 'rk-name' }, r.name,
          h('small', {}, r.kind === 'train' ? '訓練集分數' : '測試集 AUC'),
          cand ? h('span', { class: 'rk-badge' }, '候選') : null),
        h('span', { class: 'rk-val' }, fmt(r.auc)),
        h('span', { class: 'rk-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${pct(r.auc)}` }), h('b', { style: `left:${pct(th)}` })));
    }));
    if (res.outside) {
      outBox.hidden = false;
      outBox.textContent = `${res.outside}：沒有測試集 AUC，排不進來（autolog 只記了訓練集分數）。`;
    } else {
      outBox.hidden = true;
    }

    const names = res.cands.map((r) => r.name);
    const mixed = ruler === 'train' && candSet.has(RF);
    const topMixed = ruler === 'train' && top.name === RF;
    let text = names.length
      ? `高於 ${fmtTh(th)} 的候選有 ${names.length} 個：${names.join('、')}。`
      : `高於 ${fmtTh(th)} 的候選一個都沒有。`;
    if (mixed || topMixed) {
      text += ' 注意虛線那一列：rf-autolog 用的是訓練集分數，跟其他列不是同一把尺，它的名次和候選資格都不能直接算數。';
      sum.className = 'rk-sum is-bad';
    } else if (ruler === 'none') {
      text += ' 排進來的每一列都是測試集 AUC，比得公平；只是 rf-autolog 缺了可比的數字，要補記才能一起比。';
      sum.className = 'rk-sum';
    } else {
      text += ' 每一列都是同一份測試集算的 AUC，這張排名比得公平。';
      sum.className = 'rk-sum is-ok';
    }
    sum.textContent = text;

    // 試出來的
    msList.replaceChildren(...MISSIONS.map((m) => {
      const done = !!st.done[m.id];
      return h('li', { class: done ? 'is-done' : '' },
        h('span', { class: 'rk-mk' }, done ? '✓ 調出來了' : '還沒調出來'),
        m.text,
        !done && m.note ? h('p', { class: 'rk-fine' }, m.note) : null,
        done ? h('p', {}, m.found) : null);
    }));

    // 小題
    const locked = qRevealed();
    for (const [id, b] of qBtnEls) {
      b.setAttribute('aria-pressed', String(st.q === id));
      b.disabled = locked;
    }
    if (st.q == null) {
      qMsg.textContent = st.replay ? '你按過「全部重來」，之前已經看過這一題；這次重答不算數。' : '';
    } else {
      const o = Q.options.find((x) => x.id === st.q);
      const right = Q.options.find((x) => x.id === Q.answer);
      const tag = st.replay ? '（你按過「全部重來」，這是看過答案之後的重答，不算數。）' : '';
      // 提示要讀者看 rf-autolog 那一列的小字：現在不是訓練集分數時，那一列的小字跟別人一樣或根本沒有，先請他切回去
      const look = ruler === 'train' ? '' : '（現在上面選的不是訓練集分數，先切回「autolog 記的訓練集分數」再看。）';
      if (st.q === Q.answer) qMsg.textContent = st.replay ? `答案就是這個。${tag} ${Q.explain}` : `${o.why} ${Q.explain}`;
      else if (st.qWrong < 2) qMsg.textContent = `還不對，再想想。${o.hint}${look}${tag}`;
      else qMsg.textContent = `還不對。${o.hint} 答案是「${right.text}」。${Q.explain}${tag}`;
    }

    const n = MISSIONS.filter((m) => st.done[m.id]).length;
    foot.textContent = st.guess == null ? '' : `四種情況已調出 ${n} 種。`;
  }

  renderAll();
}
