// 第 08 節：換版模擬。讀者自己改三樣東西——服務怎麼換版（下拉選單）、健康檢查回不回模型版本（開關）、
// 走到第幾步（拉桿＋上一步／下一步）——畫面上的格子、這一步的三個值、四種做法並排比較、結論都跟著重算。
// 七步：服務啟動 → 晉升（champion 移到 v3）→ 晉升收尾 → 下一次輪詢 → 回滾（指回 v2）→ 回滾收尾 → 下一次輪詢。
// 規則只用課文：
//   1. 服務在啟動時載入一次；alias 移了，跑著的服務不會自己換（第 04、06 節，第 06 節實測 /health 照樣回舊版本）。
//   2. 三種換版做法（第 06 節表格）：晉升流程最後一步打 /reload（版本沒變就不動，沒有停機、幾百毫秒延遲尖峰）；
//      背景定時問 Registry、版本變了才重載（沒有停機，晉升流程不用知道有誰在跑）；
//      重啟服務（部署流程重跑，起一次 7–15 秒，第 05 節實測）。回滾走同一條路（第 06 節）。
//   3. 健康檢查回目前模型版本，出事時才答得出線上是哪一版（第 07 節第 ④ 件事）。
// 沒有新的數字；事件順序、v3、回滾、「不通知服務」都是假設的情況，畫面上寫明「簡化的示意，不是實測」。
// 畫面上每一句結論都從目前的狀態（做法、開關、第幾步）算出來；任務要讀者動過控制項、而且畫面上真的是那個情況才算完成。
// 猜題不擋模擬：一載入就能操作。存檔只留猜測與小題（ctx.persist('sim') version 2），走出來的情況每次載入重算。
// 猜之前不露答案：猜完、動過 ①②③、或小題亮出解說之前，① 下面那行、五種情況清單、頁尾「第 06 節的實測」那句都先不寫。
// 答案露出來過（seen）之後才猜的、或按過「全部重來」後重答小題的，畫面標明「看過答案之後…不算數」，不寫對不對。
// 改內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const METHODS = [
  { id: 'none', label: '不通知服務，什麼都不做', short: '不通知服務' },
  { id: 'reload', label: '晉升流程最後一步打 /reload', short: '打 /reload' },
  { id: 'poll', label: '服務背景定時問 Registry', short: '背景輪詢' },
  { id: 'restart', label: '部署流程重跑，重啟服務', short: '重啟服務' },
];
const methodOf = (id) => METHODS.find((m) => m.id === id);

// 七個事件：kind 決定這一步誰有機會動
const EVENTS = [
  { kind: 'start', short: '啟動', title: '服務啟動', reg: 2 },
  { kind: 'move', short: '晉升', title: '晉升：champion 從 v2 移到 v3', reg: 3 },
  { kind: 'end', short: '收尾', title: '晉升流程的最後一步', reg: 3 },
  { kind: 'poll', short: '輪詢', title: '過了一陣子：背景輪詢的下一次', reg: 3 },
  { kind: 'move', short: '回滾', title: '回滾：champion 指回 v2', reg: 2 },
  { kind: 'end', short: '收尾', title: '回滾流程的最後一步', reg: 2 },
  { kind: 'poll', short: '輪詢', title: '過了一陣子：背景輪詢的下一次', reg: 2 },
];

// 照規則把七步跑一遍
function simulate(method) {
  let svc = null;
  return EVENTS.map((ev) => {
    let act;
    let down = false;
    const before = svc;
    if (ev.kind === 'start') {
      svc = ev.reg;
      act = `照 champion 載入 v${svc}，之後每個請求都用這個已經載好的模型。`;
    } else if (ev.kind === 'move') {
      act = '只改了 Registry 裡的 alias。跑著的服務手上是一個已經載好的模型，不會因為 alias 改了就自己換。';
    } else if (ev.kind === 'end') {
      if (method === 'reload') {
        if (svc !== ev.reg) { svc = ev.reg; act = `流程打 /reload：服務發現版本不一樣，從 v${before} 換上 v${svc}。沒有停機，只有幾百毫秒的延遲尖峰。`; }
        else act = '流程打 /reload：版本沒變，服務不動。';
      } else if (method === 'restart') {
        down = true; svc = ev.reg;
        act = `部署流程重跑：服務重啟，這段時間沒有回應（起一次 7–15 秒），起來後照 champion 載入 v${svc}。`;
      } else if (method === 'poll') {
        act = '流程結束了，沒有通知任何服務。背景輪詢還沒到下一次，服務不動。';
      } else {
        act = '流程結束了，沒有通知服務，服務不動。';
      }
    } else if (method === 'poll') {
      if (svc !== ev.reg) { svc = ev.reg; act = `背景問 Registry：版本變了，從 v${before} 換上 v${svc}。沒有停機。`; }
      else act = '背景問 Registry：版本沒變，服務不動。';
    } else {
      act = '這個做法沒有背景輪詢，服務不動。';
    }
    return { ...ev, svc, before, down, act, off: svc !== ev.reg };
  });
}

// 五種要走出來的情況。hit(s) 看的是目前畫面；found(s) 描述目前畫面；general 是走出來之後留在清單上的通則。
const MISSIONS = [
  { id: 'stale', text: '晉升流程跑完了，服務手上還是舊的那一版',
    hit: (s) => s.method === 'none' && s.idx >= 2 && s.cur.off,
    found: (s) => `第 ${s.idx + 1} 步：晉升流程已經跑完，Registry 是 v${s.cur.reg}，服務手上還是 v${s.cur.svc}。`,
    general: 'alias 移了、沒人通知，服務不會自己換；第 06 節的實測也是 /health 照樣回舊版本。' },
  { id: 'blind', text: '服務跟 Registry 對不上，值班的人卻看不出來',
    hit: (s) => !s.showVer && s.cur.off,
    found: (s) => `第 ${s.idx + 1} 步：Registry 是 v${s.cur.reg}、服務手上是 v${s.cur.svc}，/health 卻只回「活著」，看起來跟對得上時一模一樣。`,
    general: '健康檢查只回「活著」時，對得上、對不上看起來一樣；回模型版本，才看得出服務手上是哪一版（第 07 節第 ④ 件事）。' },
  { id: 'reload', text: '流程一結束，服務就換好了，而且沒有停機',
    hit: (s) => s.method === 'reload' && s.cur.kind === 'end' && s.cur.before !== s.cur.svc,
    found: (s) => `第 ${s.idx + 1} 步：流程最後一步打 /reload，服務從 v${s.cur.before} 換上 v${s.cur.svc}，沒有停機。`,
    general: '版本不一樣才重載，沒有停機，只有幾百毫秒的延遲尖峰；回滾走同一條路：alias 指回去、再打一次。' },
  { id: 'poll', text: '流程什麼都沒通知，服務自己跟上了',
    hit: (s) => s.method === 'poll' && s.cur.kind === 'poll' && s.cur.before !== s.cur.svc,
    found: (s) => {
      let k = 0;
      for (let i = s.idx - 1; i >= 0 && s.steps[i].off; i -= 1) k += 1;
      return `第 ${s.idx + 1} 步：背景問 Registry 發現版本變了，服務從 v${s.cur.before} 換上 v${s.cur.svc}；在這之前有 ${k} 步，服務還在算舊的那版。`;
    },
    general: '晉升流程不用知道有誰在跑；代價是 alias 移動到下一次輪詢之間，服務還在算舊的那版。' },
  { id: 'restart', text: '服務換成 champion 那一版了，但有一段時間沒有回應',
    hit: (s) => s.method === 'restart' && s.cur.down,
    found: (s) => `第 ${s.idx + 1} 步：部署流程重跑，服務重啟後換上 v${s.cur.svc}；重啟這段時間沒有回應（起一次 7–15 秒）。`,
    general: '重啟也拿得到新的 alias，但每次換版（回滾也是）都有 7–15 秒沒有回應；mlflow models serve 只能這樣換。' },
];

// 小題：第一次答錯只給提示，第二次答錯才給答案與解說。提示寫的畫面都照模擬實際顯示的字。
const Q = {
  q: '你請人把換版接上 /reload，對方說「晉升流程跑完了」。要確認換版真的生效，看哪一樣最可靠？',
  answer: 'health',
  options: [
    { id: 'health', text: '/health 回的模型版本是不是變成 v3' },
    { id: 'registry', text: 'Registry 的 champion 是不是變成 v3',
      hint: '把 ③ 拉到第 2 步（晉升）：Registry 那一列已經是 v3，再看同一欄「服務手上」是哪一版。' },
    { id: 'alive', text: '/health 有沒有回應、服務是不是活著',
      hint: '把 ② 關掉、③ 拉到第 2 步：服務手上跟 Registry 對不上，/health 那一格寫的是什麼？對得上的第 1 步呢？' },
  ],
  explain: 'Registry 在晉升那一步就是 v3，服務手上要到重載之後才換；只回「活著」的健康檢查，對得上、對不上看起來都是 ok。回模型版本的 /health，看的才是服務手上那一版。',
};

const GUESS = [
  { id: 'old', label: '還是 v2，要重新載入才會換', ver: 2 },
  { id: 'new', label: '已經是 v3，alias 一移就生效', ver: 3 },
];

const CSS = `
.rs { display: grid; gap: .85rem; line-height: 1.6; }
.rs p { margin: 0; }
.rs-box { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); min-width: 0; }
.rs-h { font-weight: 700; }
.rs-btns { display: grid; gap: .45rem; }
.rs .ac-btn { min-height: 44px; }
.rs-btns .ac-btn { width: 100%; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.rs-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.rs-btns .ac-btn:disabled { cursor: default; opacity: 1; }
.rs-ctl { display: grid; gap: .35rem; padding-bottom: .6rem; border-bottom: 1px dashed var(--ac-border); }
.rs-ctl:last-of-type { border-bottom: 0; padding-bottom: 0; }
.rs-ctl-l { font-weight: 600; }
.rs-ctl select { width: 100%; min-height: 44px; padding: .3rem .5rem; font: inherit; color: var(--ac-fg); background: var(--ac-bg); border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); }
.rs-sw { display: flex; align-items: center; gap: .6rem; min-height: 44px; padding: .2rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); cursor: pointer; font-weight: 600; }
.rs-sw input { width: 1.3rem; height: 1.3rem; accent-color: var(--ac-accent); flex: none; }
.rs-range { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: .5rem; align-items: center; }
.rs-range input[type=range] { width: 100%; min-height: 44px; accent-color: var(--ac-accent); margin: 0; }
.rs-live { padding: .35rem .6rem; border-left: 3px solid var(--ac-accent); background: var(--ac-bg); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; font-size: .93rem; }
.rs-live.is-bad { border-left-color: var(--ac-danger); }
.rs-live.is-ok { border-left-color: var(--ac-ok); }
.rs small, .rs-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.rs-grid { display: grid; grid-template-columns: minmax(4.2em, auto) repeat(7, minmax(0, 1fr)); gap: 3px; font-size: .86rem; text-align: center; }
.rs-grid > span { display: flex; align-items: center; justify-content: center; min-height: 2rem; padding: .1rem; border-radius: 4px; overflow-wrap: anywhere; line-height: 1.25; }
.rs-grid .rs-rl { justify-content: flex-start; text-align: left; color: var(--ac-fg-muted); font-size: .8rem; }
.rs-grid .rs-hd { color: var(--ac-fg-muted); font-size: .78rem; flex-direction: column; }
.rs-grid .rs-hd.is-cur { color: var(--ac-fg); font-weight: 700; }
.rs-grid .rs-c { background: var(--ac-bg); border: 1px solid var(--ac-border); font-weight: 600; }
.rs-grid .rs-c.is-cur { outline: 2px solid var(--ac-accent); outline-offset: -1px; }
.rs-grid .rs-c.is-off { border-color: var(--ac-danger); color: var(--ac-danger); background: var(--ac-danger-soft, var(--ac-bg)); }
.rs-grid .rs-c.is-down { border-style: dashed; border-color: var(--ac-warn); color: var(--ac-warn); }
.rs-grid .rs-c.is-fut { background: transparent; border-style: dotted; color: var(--ac-fg-muted); font-weight: 400; }
.rs-now { display: grid; gap: .4rem; padding: .55rem .7rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.rs-now-t { font-weight: 700; }
.rs-rows { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.rs-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .8rem; align-items: baseline; padding: .3rem .55rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.rs-row.is-cur { border-color: var(--ac-accent); }
.rs-k { font-size: .92rem; }
.rs-k small { display: block; }
.rs-v { font-weight: 700; margin-left: auto; text-align: right; overflow-wrap: anywhere; }
.rs-v.is-bad { color: var(--ac-danger); }
.rs-v.is-ok { color: var(--ac-ok); }
.rs-sum { padding: .55rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); }
.rs-sum.is-bad { border-left-color: var(--ac-danger); }
.rs-sum.is-ok { border-left-color: var(--ac-ok); }
.rs-flash { display: grid; gap: .45rem; padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); }
.rs-flash[hidden] { display: none; }
.rs-ms { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.rs-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.rs-ms li.is-done { border-color: var(--ac-ok); }
.rs-mk { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.rs-ms li.is-done .rs-mk { color: var(--ac-ok); }
.rs-ms li p { margin-top: .3rem; font-size: .92rem; }
.rs-foot { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem; }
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

  const store = ctx.persist('sim', {
    default: { guess: null, q: null, qWrong: 0, seen: false, late: false, qPre: false },
    version: 2,
    validate: (v) => v && typeof v === 'object'
      && (v.guess === null || GUESS.some((g) => g.id === v.guess))
      && (v.q === null || Q.options.some((o) => o.id === v.q))
      && Number.isInteger(v.qWrong) && v.qWrong >= 0,
  });
  // 舊存檔沒有 seen／late／qPre：已經猜過就當作答案看過了
  const raw = store.get();
  let st = { ...raw, seen: raw.seen === true || raw.guess != null, late: raw.late === true, qPre: raw.qPre === true };
  const save = () => store.set({ ...st });

  // 每次載入回到起點：不通知服務、健康檢查回模型版本、第 1 步
  let method = 'none';
  let showVer = true;
  let idx = 0;
  let done = {};
  let touched = false; // 這次載入有沒有動過 ①②③

  // ── 先猜（可以跳過，不擋模擬）──
  const guessBtns = h('div', { class: 'rs-btns' });
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtnEls = shuffle(GUESS).map((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, g.label);
    b.addEventListener('click', () => {
      if (st.guess != null) return;
      st.late = st.seen; // 答案已經在畫面上出現過，這一猜不算數
      st.guess = g.id;
      save();
      renderAll();
    });
    guessBtns.append(b);
    return [g.id, b];
  });
  const guessBox = h('div', { class: 'rs-box' },
    h('p', {}, h('strong', {}, '先猜一下（可以跳過）：'),
      '服務早上啟動時照 champion 載入了 v2。接著晉升流程把 champion 移到 v3，除此之外什麼都沒做。這時候服務算的是哪一版？'),
    guessBtns, guessMsg);

  // ── 控制項：每一個正下方都有一行跟著變的結論 ──
  const selId = `rs-m-${uid}`;
  const methodSel = h('select', { id: selId },
    ...METHODS.map((m) => h('option', { value: m.id }, m.label)));
  const methodLive = h('p', { class: 'rs-live', 'aria-live': 'polite' });
  methodSel.addEventListener('change', () => { method = methodSel.value; touched = true; update(); });

  const verInput = h('input', { type: 'checkbox' });
  const verLive = h('p', { class: 'rs-live', 'aria-live': 'polite' });
  verInput.addEventListener('change', () => { showVer = verInput.checked; touched = true; update(); });

  const rangeId = `rs-r-${uid}`;
  const range = h('input', { id: rangeId, type: 'range', min: '1', max: String(EVENTS.length), step: '1', value: '1' });
  const prevBtn = h('button', { type: 'button', class: 'ac-btn' }, '‹ 上一步');
  const nextBtn = h('button', { type: 'button', class: 'ac-btn' }, '下一步 ›');
  const stepLive = h('p', { class: 'rs-live', 'aria-live': 'polite' });
  const goStep = (i) => { idx = Math.max(0, Math.min(EVENTS.length - 1, i)); touched = true; update(); };
  range.addEventListener('input', () => goStep(Number(range.value) - 1));
  prevBtn.addEventListener('click', () => goStep(idx - 1));
  nextBtn.addEventListener('click', () => goStep(idx + 1));

  const controls = h('div', { class: 'rs-box' },
    h('p', { class: 'rs-h' }, '你可以改的三樣'),
    h('div', { class: 'rs-ctl' },
      h('label', { class: 'rs-ctl-l', for: selId }, '① alias 移了之後，服務怎麼換版'),
      methodSel, methodLive),
    h('div', { class: 'rs-ctl' },
      h('span', { class: 'rs-ctl-l' }, '② 值班的人打 /health 看到什麼'),
      h('label', { class: 'rs-sw' }, verInput, h('span', {}, '健康檢查回模型版本（關掉＝只回「活著」）')),
      verLive),
    h('div', { class: 'rs-ctl' },
      h('label', { class: 'rs-ctl-l', for: rangeId }, '③ 走到第幾步（啟動 → 晉升 → 回滾）'),
      h('div', { class: 'rs-range' }, prevBtn, range, nextBtn),
      stepLive));

  // ── 結果 ──
  const grid = h('div', { class: 'rs-grid', role: 'img' });
  const nowBox = h('div', { class: 'rs-now' });
  const sum = h('p', { class: 'rs-sum', role: 'status' });
  const flash = h('div', { class: 'rs-flash', 'aria-live': 'polite', hidden: true });
  const cmpList = h('ul', { class: 'rs-rows' });
  const cmpLine = h('p', {});
  const msList = h('ol', { class: 'rs-ms' });
  const msWait = h('p', {}, '先猜上面那題、或動一下 ①②③ 任何一項，這裡就會列出五種要走出來的情況。');

  // ── 最後一小題 ──
  const qBtns = h('div', { class: 'rs-btns' });
  const qMsg = h('p', { 'aria-live': 'polite' });
  const qBtnEls = shuffle(Q.options).map((o) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, o.text);
    b.addEventListener('click', () => {
      if (qLocked()) return;
      if (o.id !== Q.answer && st.q !== o.id) st.qWrong += 1;
      st.q = o.id;
      save();
      renderAll();
    });
    qBtns.append(b);
    return [o.id, b];
  });
  const qLocked = () => st.q === Q.answer || st.qWrong >= 2;

  const resetAll = h('button', { type: 'button', class: 'ac-btn' }, '全部重來');
  const foot = h('small', {});
  const fine = h('p', { class: 'rs-fine' });
  const FINE_A = 'v3、回滾和「不通知服務」都是假設的情況。';
  const FINE_SEEN = '「alias 移了、服務沒重載就還是舊版」是第 06 節的實測；';
  const FINE_B = '重啟 7–15 秒、重載幾百毫秒的延遲尖峰照第 05、06 節。紅框＝服務手上跟 Registry 對不上，虛線＝重啟中、有一段時間沒有回應。';

  el.append(h('div', { class: 'rs' },
    h('p', { class: 'rs-fine' }, '這是簡化的示意，不是實測：把換版前後簡化成七步，一格一步，時間不照比例。'),
    guessBox,
    controls,
    h('div', { class: 'rs-box' },
      h('p', { class: 'rs-h' }, '結果：Registry、服務手上、值班看到的'),
      grid, sum, flash, nowBox),
    h('div', { class: 'rs-box' },
      h('p', { class: 'rs-h' }, '同一步，四種做法比一比'), cmpLine, cmpList),
    h('div', { class: 'rs-box' },
      h('p', { class: 'rs-h' }, '試試看，把這五種情況都走出來'), msWait, msList),
    h('div', { class: 'rs-box' },
      h('p', {}, h('strong', {}, '最後一小題：'), Q.q), qBtns, qMsg),
    fine,
    h('div', { class: 'rs-foot' }, foot, resetAll)));

  const healthText = (s) => {
    if (s.down) return showVer ? `重啟中沒有回應，起來後回 v${s.svc}` : '重啟中沒有回應，起來後回「活著」';
    return showVer ? `模型版本 v${s.svc}` : '狀態 ok（活著）';
  };

  // 任務：動過控制項之後才檢查（一載入不檢查），而且要畫面上真的是那個情況
  function update() {
    const steps = simulate(method);
    const s = { method, showVer, idx, steps, cur: steps[idx] };
    const fresh = MISSIONS.filter((m) => !done[m.id] && m.hit(s));
    fresh.forEach((m) => { done[m.id] = true; });
    if (fresh.length) {
      flash.hidden = false;
      flash.replaceChildren(...fresh.map((m) => h('span', {}, `走出來了：${m.text}。${m.found(s)}`)));
    } else {
      flash.hidden = true;
    }
    renderAll();
  }

  resetAll.addEventListener('click', () => {
    const seenBefore = st.seen || st.guess != null;
    const qPreBefore = st.qPre || qLocked();
    store.reset();
    st = { guess: null, q: null, qWrong: 0, seen: seenBefore, late: false, qPre: qPreBefore };
    save();
    method = 'none'; showVer = true; idx = 0; done = {}; touched = false;
    flash.hidden = true;
    renderAll();
    guessBtnEls[0][1].focus();
  });

  function renderGrid(steps) {
    const cells = [h('span', { class: 'rs-rl' }, '第幾步')];
    steps.forEach((s, i) => cells.push(h('span', { class: `rs-hd${i === idx ? ' is-cur' : ''}` }, String(i + 1), h('span', {}, s.short))));
    const row = (label, fn) => {
      cells.push(h('span', { class: 'rs-rl' }, label));
      steps.forEach((s, i) => {
        if (i > idx) { cells.push(h('span', { class: 'rs-c is-fut' }, '…')); return; }
        const [text, cls] = fn(s);
        cells.push(h('span', { class: `rs-c${cls ? ` ${cls}` : ''}${i === idx ? ' is-cur' : ''}` }, text));
      });
    };
    row('Registry', (s) => [`v${s.reg}`, '']);
    row('服務手上', (s) => [`v${s.svc}`, s.off ? 'is-off' : (s.down ? 'is-down' : '')]);
    row('/health', (s) => [s.down ? '停' : (showVer ? `v${s.svc}` : 'ok'), s.down ? 'is-down' : (showVer && s.off ? 'is-off' : '')]);
    grid.replaceChildren(...cells);
    const seen = steps.slice(0, idx + 1);
    grid.setAttribute('aria-label', `第 1 到第 ${idx + 1} 步：`
      + seen.map((s, i) => `第 ${i + 1} 步 Registry v${s.reg}、服務手上 v${s.svc}${s.off ? '（對不上）' : ''}`).join('；'));
  }

  function renderAll() {
    methodSel.value = method;
    verInput.checked = showVer;
    range.value = String(idx + 1);
    range.setAttribute('aria-valuetext', `第 ${idx + 1} 步：${EVENTS[idx].title}`);
    prevBtn.disabled = idx === 0;
    nextBtn.disabled = idx === EVENTS.length - 1;

    const steps = simulate(method);
    const cur = steps[idx];
    const n = idx + 1;
    const mLabel = methodOf(method).short;

    // 答案能不能露出來：猜完、動過 ①②③、或小題已經亮出解說
    const revealed = st.guess != null || touched || qLocked();
    if (revealed && !st.seen) { st.seen = true; save(); }

    // 先猜
    for (const [id, b] of guessBtnEls) {
      b.setAttribute('aria-pressed', String(st.guess === id));
      b.disabled = st.guess != null;
    }
    if (st.guess == null) {
      guessMsg.textContent = st.seen
        ? '猜不猜都可以，下面的模擬一直開著。答案已經在畫面上出現過了，現在再猜是看過答案之後才猜的，不算數。'
        : '猜不猜都可以，下面的模擬一直開著。';
    } else if (st.late) {
      const g = GUESS.find((x) => x.id === st.guess);
      guessMsg.textContent = idx === 1
        ? `現在畫面就是題目的情況（第 2 步，alias 剛移、什麼都還沒做）：服務手上是 v${cur.svc}。你猜「${g.label}」（這是看過答案之後才猜的，不算數）。`
        : `你猜「${g.label}」（這是看過答案之後才猜的，不算數）。把 ③ 拉到第 2 步（晉升）就是題目的情況，看「服務手上」那一格。`;
    } else {
      const g = GUESS.find((x) => x.id === st.guess);
      if (idx === 1) {
        guessMsg.textContent = `現在畫面就是題目的情況（第 2 步，alias 剛移、什麼都還沒做）：服務手上是 v${cur.svc}。你猜「${g.label}」，${g.ver === cur.svc ? '跟畫面一樣' : '跟畫面不一樣'}。`;
      } else {
        guessMsg.textContent = `你猜「${g.label}」。把 ③ 拉到第 2 步（晉升）就是題目的情況，看「服務手上」那一格對答案。`;
      }
    }

    // ① 換版方式：走完七步的整體結果
    const changes = steps.filter((s) => s.kind !== 'start' && s.before !== s.svc);
    const offAll = steps.filter((s) => s.off).length;
    const downAll = steps.filter((s) => s.down).length;
    const changeText = changes.length
      ? `服務在第 ${changes.map((s) => steps.indexOf(s) + 1).join('、')} 步換版`
      : `服務從頭到尾都是 v${steps[0].svc}，沒有換過`;
    methodLive.textContent = revealed
      ? `「${mLabel}」七步全部走完的話：${changeText}；跟 Registry 對不上 ${offAll} 步，重啟停機 ${downAll} 次。`
      : `目前選的是「${mLabel}」。先猜上面那題、或動一下 ①②③ 任何一項，這裡就會寫出七步全部走完的結果。`;
    methodLive.className = 'rs-live';

    // ② 健康檢查
    if (cur.down) {
      verLive.textContent = `第 ${n} 步服務正在重啟，這段時間 /health 沒有回應；起來後回${showVer ? `模型版本 v${cur.svc}` : '「活著」'}。`;
      verLive.className = 'rs-live';
    } else if (showVer) {
      verLive.textContent = `開著：第 ${n} 步 /health 回「v${cur.svc}」，就是服務手上那一版${cur.off ? `，值班的人看得出它跟 Registry 的 v${cur.reg} 對不上` : ''}。`;
      verLive.className = `rs-live ${cur.off ? 'is-bad' : 'is-ok'}`;
    } else {
      verLive.textContent = `關著：第 ${n} 步 /health 只回「活著」。${cur.off ? '現在其實對不上，看起來卻跟對得上時一樣。' : '現在對得上；可是對不上時，看起來也是這樣。'}`;
      verLive.className = `rs-live${cur.off ? ' is-bad' : ''}`;
    }

    // ③ 第幾步
    stepLive.textContent = `第 ${n} 步・${cur.title}：Registry v${cur.reg}、服務手上 v${cur.svc}，${cur.off ? '對不上' : '對得上'}${cur.down ? '（這一步重啟，有一段時間沒有回應）' : ''}。`;
    stepLive.className = `rs-live ${cur.off ? 'is-bad' : 'is-ok'}`;

    renderGrid(steps);

    // 總結
    const seen = steps.slice(0, idx + 1);
    const offN = seen.filter((s) => s.off).length;
    const downN = seen.filter((s) => s.down).length;
    const head = `「${mLabel}」到第 ${n} 步為止：對不上 ${offN} 步，重啟停機 ${downN} 次。`;
    let tone;
    let text;
    if (cur.off && !showVer) {
      tone = 'bad';
      text = `${head}現在就對不上，但健康檢查只回「活著」，值班的人看到的跟對得上時一模一樣。`;
    } else if (cur.off) {
      tone = 'bad';
      text = `${head}現在對不上：Registry 是 v${cur.reg}，服務還在算 v${cur.svc}；健康檢查回版本，值班的人看得出來。`;
    } else if (cur.down) {
      tone = '';
      text = `${head}這一步重啟，起來後跟 Registry 一樣是 v${cur.svc}，但重啟這段時間沒有回應。`;
    } else {
      tone = 'ok';
      text = `${head}現在服務手上跟 Registry 一樣是 v${cur.svc}。`;
    }
    sum.className = `rs-sum${tone ? ` is-${tone}` : ''}`;
    sum.textContent = text;

    const row = (k, v, tone2, sub, extra) => h('li', { class: `rs-row${extra ? ` ${extra}` : ''}` },
      h('span', { class: 'rs-k' }, k, sub ? h('small', {}, sub) : null),
      h('span', { class: `rs-v${tone2 ? ` is-${tone2}` : ''}` }, v));
    nowBox.replaceChildren(
      h('p', { class: 'rs-now-t' }, `第 ${n} 步：${cur.title}`),
      h('p', {}, cur.act),
      h('ul', { class: 'rs-rows' },
        row('Registry 的 champion', `v${cur.reg}`),
        row('服務手上真正在算的', `v${cur.svc}`, cur.off ? 'bad' : 'ok', '只有你在這裡看得到'),
        row('值班的人打 /health 看到', healthText(cur), showVer ? (cur.off ? 'bad' : '') : ''),
      ));

    // 四種做法在同一步
    const all = METHODS.map((m) => ({ m, s: simulate(m.id)[idx] }));
    cmpList.replaceChildren(...all.map(({ m, s }) => row(
      m.short + (m.id === method ? '（你選的）' : ''),
      `${s.down ? '重啟後 ' : ''}v${s.svc}・${s.off ? '對不上' : '對得上'}`,
      s.off ? 'bad' : 'ok', null, m.id === method ? 'is-cur' : '')));
    const okM = all.filter((x) => !x.s.off);
    const badM = all.filter((x) => x.s.off);
    if (!badM.length) {
      let t = `第 ${n} 步，四種做法的服務手上都跟 Registry 一樣是 v${cur.reg}。`;
      if (idx >= 4) t += '「不通知服務」也對得上，只是因為 champion 指回了它手上一直沒換的 v2。';
      cmpLine.textContent = t;
    } else if (!okM.length) {
      cmpLine.textContent = `第 ${n} 步，四種做法都對不上 Registry 的 v${cur.reg}：alias 剛移，還沒有任何做法讓服務重新載入。`;
    } else {
      let t = `第 ${n} 步，對得上的：${okM.map((x) => x.m.short).join('、')}；對不上的：${badM.map((x) => x.m.short).join('、')}。`;
      if (idx >= 4 && okM.some((x) => x.m.id === 'none')) t += '「不通知服務」對得上，只是因為 champion 指回了它手上一直沒換的 v2。';
      cmpLine.textContent = t;
    }

    fine.textContent = FINE_A + (revealed ? FINE_SEEN : '') + FINE_B;

    // 任務清單：猜之前不列（第一種情況的文字就是答案）
    msWait.hidden = revealed;
    msList.hidden = !revealed;
    msList.replaceChildren(...MISSIONS.map((m) => {
      const d = !!done[m.id];
      return h('li', { class: d ? 'is-done' : '' },
        h('span', { class: 'rs-mk' }, d ? '✓ 走出來了' : '還沒走出來'),
        m.text,
        d ? h('p', {}, m.general) : null);
    }));

    // 小題
    const locked = qLocked();
    for (const [id, b] of qBtnEls) {
      b.setAttribute('aria-pressed', String(st.q === id));
      b.disabled = locked;
    }
    const right = Q.options.find((o) => o.id === Q.answer);
    if (st.q == null) {
      qMsg.textContent = '';
    } else if (st.q === Q.answer) {
      qMsg.textContent = st.qPre
        ? `答案就是這個。（你按過「全部重來」，這是看過答案之後的重答，不算數。）${Q.explain}`
        : `對。${Q.explain}`;
    } else {
      const o = Q.options.find((x) => x.id === st.q);
      qMsg.textContent = st.qWrong < 2
        ? `還不對，再想想。${st.qPre ? '（你按過「全部重來」，這是看過答案之後的重答，不算數。）' : ''}${o.hint}`
        : `還不對。答案是「${right.text}」。${Q.explain}`;
    }

    const k = MISSIONS.filter((m) => done[m.id]).length;
    foot.textContent = `五種情況已走出 ${k} 種。`;
  }

  renderAll();
}
