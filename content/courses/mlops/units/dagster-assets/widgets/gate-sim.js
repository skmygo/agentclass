// 第 08 節：品質閘門模擬。讀者切換清資料的門檻（min_amount 0／800）、拉檢查的列數底線、開關 blocking，
// 看三個資產跑了沒、檢查紀錄、客戶特徵表用了幾列資料，試出閘門什麼時候擋得住、什麼時候形同虛設。
// 數字只用課文的 notebook 實測：原始 500 列；min_amount 0 清完 478 列、59 位客戶；800 清完 106 列（第 01–06 節與開頭的 callout）。
// 800 時客戶特徵表的客戶數課文沒給，畫面上就寫「課文沒給」。課文提到的 250 沒有確切列數，不放進選項。
// 規則只用第 06 節的兩條：列數不到底線，檢查就失敗；blocking 的檢查失敗才會擋下游，不 blocking 的失敗只留下一筆紀錄。
// 檢查被擋時 clean_orders 自己照樣實體化（第 06 節實測 ['raw_orders', 'clean_orders']）。
// 嚴重程度固定是 ERROR（第 06 節的寫法），不做成可調：課文沒講 WARN 配 blocking 會怎樣。
// 畫面上的結論、控制項下面的一行、任務的說明、小題回饋，一律從目前（或完成當下）的狀態算出來，不照預想的操作順序寫死。
// 任務只在「讀者動了控制項，狀態從不符合變成符合」時才算完成；猜題與載入不算。任務與猜題都不存進瀏覽器，重新整理就回到起點。
// 舊版用過 ctx.persist('gate') 存猜題與任務，現在不再讀寫。
// 改數字或文字時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const RAW = 500;
const DATA = {
  ok: { label: 'min_amount 0：清完 478 列', amount: 0, rows: 478, customers: '59 位客戶' },
  bad: { label: 'min_amount 800：清完 106 列', amount: 800, rows: 106, customers: null },
};
const FLOOR_MIN = 0;
const FLOOR_MAX = 600;
const FLOOR_STEP = 10;
const FLOOR_START = 400;

// 任務：match(s) 判斷某個狀態符不符合；found(s) 用完成當下的狀態寫說明
const MISSIONS = [
  { id: 'nonblock', text: '資料只剩 106 列、檢查失敗了，客戶特徵表卻照樣算出來',
    match: (s) => s.data === 'bad' && !s.pass && !s.blocking,
    found: (s) => `清好的訂單只剩 ${s.rows} 列，底線 ${s.floor} 列，檢查失敗，紀錄上寫著 ERROR；但沒有設 blocking，失敗只留下一筆紀錄，客戶特徵表照樣拿 ${s.rows} 列去算。嚴重程度寫 ERROR 不等於會擋。` },
  { id: 'block', text: '同樣只剩 106 列，讓客戶特徵表被擋下來',
    match: (s) => s.data === 'bad' && s.stopped,
    found: (s) => `設成 blocking、底線 ${s.floor} 列高於 ${s.rows} 列，檢查一失敗，客戶特徵表就沒有執行，跟第 06 節實測的結果一樣。清好的訂單自己照樣存下來，有紀錄可以回頭查。` },
  { id: 'same', text: '資料正常時，開關 blocking 各跑一次，比比看差在哪',
    match: null,
    found: (off, on) => `${off.floor === on.floor ? `底線都是 ${on.floor} 列，` : `沒有 blocking 時底線 ${off.floor} 列、有 blocking 時底線 ${on.floor} 列，`}`
      + `兩次都是 ${on.rows} 列高過底線、檢查通過，客戶特徵表兩次都用 ${on.rows} 列算出來，結果一模一樣。所以光用正常資料跑一次，看不出這個檢查擋不擋得住。` },
  { id: 'lowfloor', text: '設了 blocking，只剩 106 列的資料卻還是通過了',
    match: (s) => s.data === 'bad' && s.pass && s.blocking,
    found: (s) => `底線 ${s.floor} 列沒高過 ${s.rows} 列，${s.rows} 列也算「夠」，檢查通過，blocking 根本沒機會踩煞車。閘門擋不擋得住，也要看底線定在哪裡。` },
];

// 最後一小題：三個選項都是「跑一次、看一樣東西」，差在看的是什麼
const Q = {
  q: '你請人幫客戶特徵表的上游加一個會擋下游的檢查。交回來時，哪一種做法最能確認它真的擋得住？',
  answer: 'break',
  why: '只有讓列數真的低於底線（例如 106 列、底線 400 列），再看客戶特徵表是不是寫著「沒有執行」，才知道閘門會關。資料正常、底線 400 列時，開不開 blocking 結果一模一樣；紀錄寫 ERROR，也不代表下游被擋。',
  options: [
    { id: 'break', text: '故意讓列數低於底線再跑，看客戶特徵表有沒有執行' },
    { id: 'error', text: '故意讓列數低於底線再跑，看檢查紀錄有沒有寫 ERROR',
      hint: '回到上面的模擬：選 106 列那份資料、底線 400 列、不勾 blocking，看檢查那一格寫什麼，再看客戶特徵表有沒有執行。',
      why: '嚴重程度寫在紀錄上，跟擋不擋無關：沒有設 blocking 時，檢查失敗、紀錄一樣寫 ERROR，客戶特徵表照樣算出來。' },
    { id: 'normal', text: '用正常的資料開、關 blocking 各跑一次，比對結果',
      hint: '回到上面的模擬：選 478 列那份資料、底線設回 400 列，開關 blocking 各看一次，客戶特徵表那一格有什麼不同？',
      why: '資料正常時 478 列高過第 06 節的底線 400 列，檢查本來就會通過，開不開 blocking 兩次結果一模一樣，比不出差別，也就證明不了它擋得住。' },
  ],
};

const CSS = `
.gs { display: grid; gap: .85rem; line-height: 1.6; }
.gs p { margin: 0; }
.gs-box { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); min-width: 0; }
.gs-h { font-weight: 700; }
.gs-btns { display: grid; gap: .45rem; }
.gs-btns .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.gs-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.gs-btns .ac-btn:disabled { cursor: default; opacity: 1; }
.gs-tool { display: grid; gap: .85rem; }
.gs-tool[hidden] { display: none; }
.gs-ctl { display: grid; gap: .3rem; }
.gs-ctl-l { font-weight: 600; }
.gs .ac-choice { display: flex; flex-wrap: wrap; gap: .45rem; }
.gs .ac-choice__btn { min-height: 44px; white-space: normal; text-align: left; }
.gs-range label { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .2rem .6rem; font-weight: 600; }
.gs-range output { font-variant-numeric: tabular-nums; font-weight: 700; }
.gs-range input { width: 100%; min-height: 44px; accent-color: var(--ac-accent); }
.gs-nudge { display: flex; flex-wrap: wrap; gap: .4rem; }
.gs-nudge .ac-btn { min-height: 44px; min-width: 52px; }
.gs-sw { display: flex; align-items: center; gap: .6rem; min-height: 44px; padding: .2rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); cursor: pointer; font-weight: 600; }
.gs-sw input { width: 1.3rem; height: 1.3rem; accent-color: var(--ac-accent); flex: none; }
.gs small, .gs-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.gs-meter { display: grid; gap: .25rem; }
.gs-meter-t { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .6rem; font-size: .92rem; }
.gs-bar { position: relative; height: .8rem; border-radius: 999px; background: var(--ac-bg); border: 1px solid var(--ac-border); overflow: visible; }
.gs-bar i { position: absolute; inset: 0 auto 0 0; border-radius: 999px; background: var(--ac-ok); }
.gs-bar.is-fail i { background: var(--ac-danger); }
.gs-bar b { position: absolute; top: -4px; bottom: -4px; width: 3px; margin-left: -1px; background: var(--ac-fg); border-radius: 2px; }
.gs-flow { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.gs-node { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .1rem .6rem; align-items: baseline; padding: .4rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.gs-node.is-stop { border-style: dashed; opacity: .75; }
.gs-node.is-gate { margin-left: 1rem; border-left: 4px solid var(--ac-border-strong); }
.gs-node.is-gate.is-fail { border-left-color: var(--ac-danger); }
.gs-node.is-gate.is-pass { border-left-color: var(--ac-ok); }
.gs-name { font-weight: 600; overflow-wrap: anywhere; }
.gs-name small { margin-left: .35rem; font-weight: 400; }
.gs-st { font-weight: 700; white-space: nowrap; }
.gs-st.is-ok { color: var(--ac-ok); }
.gs-st.is-bad { color: var(--ac-danger); }
.gs-st.is-muted { color: var(--ac-fg-muted); }
.gs-det { grid-column: 1 / -1; font-size: .9rem; color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.gs-sum { padding: .55rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); }
.gs-sum.is-bad { border-left-color: var(--ac-danger); }
.gs-sum.is-ok { border-left-color: var(--ac-ok); }
.gs-flash { display: grid; gap: .45rem; padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); }
.gs-flash[hidden] { display: none; }
.gs-ms { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.gs-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.gs-ms li.is-done { border-color: var(--ac-ok); }
.gs-mk { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.gs-ms li.is-done .gs-mk { color: var(--ac-ok); }
.gs-ms li p { margin-top: .3rem; font-size: .92rem; }
.gs-live { margin: 0; padding: .35rem .55rem; border-left: 3px solid var(--ac-accent); background: var(--ac-bg); font-size: .92rem; }
.gs-live.is-bad { border-left-color: var(--ac-danger); }
.gs-live.is-ok { border-left-color: var(--ac-ok); }
.gs-foot .ac-btn, .gs-qtools .ac-btn { min-height: 44px; }
.gs-qtools { display: flex; flex-wrap: wrap; gap: .45rem; }
.gs-qtools[hidden] { display: none; }
.gs-foot { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem; }
`;
const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const clamp = (v) => Math.min(FLOOR_MAX, Math.max(FLOOR_MIN, v));

// 照第 06 節的兩條規則判一次
function judge(data, floor, blocking) {
  const rows = DATA[data].rows;
  const pass = rows >= floor;
  const stopped = !pass && blocking;
  return { rows, pass, stopped };
}
const snapOf = (data, floor, blocking) => ({ data, floor, blocking, ...judge(data, floor, blocking) });
const featText = (s) => (s.stopped ? `沒有執行，${s.rows} 列的資料被擋在外面` : `用 ${s.rows} 列算出來`);
const outcomeText = (s) => `檢查${s.pass ? '通過' : '失敗'}，客戶特徵表${featText(s)}`;
// 整體好壞：壞資料被擋下、正常資料通過才是 ok（跟結果區的總結同一套判法）
const toneOf = (s) => ((s.data === 'bad' ? s.stopped : s.pass) ? 'ok' : 'bad');

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  ctx.css(CSS);
  const uid = Math.random().toString(36).slice(2, 8);

  // 猜題、任務都只留在這一頁；重新整理就回到起點
  let guess = null;
  let done = {};          // id → 完成當下的說明文字
  let seenSame = { off: null, on: null };   // 資料正常且通過時，看過沒有／有 blocking 的狀態
  let last = null;        // { which, before, after }：最近一次動了哪個控制項

  // 一開始就是先猜題的情況
  let data = 'bad';
  let floor = FLOOR_START;
  let blocking = false;
  const cur = () => snapOf(data, floor, blocking);

  // ── 先猜 ──
  const guessOpts = shuffle([
    { id: 'run', label: '會，照樣用 106 列算出來' },
    { id: 'stop', label: '不會，被這個檢查擋下來' },
  ]);
  const guessBtns = h('div', { class: 'gs-btns' });
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtnEls = guessOpts.map((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, g.label);
    b.addEventListener('click', () => {
      if (guess != null) return;
      guess = g.id;
      data = 'bad'; floor = FLOOR_START; blocking = false;
      last = null;
      syncInputs();
      renderAll();       // 猜題不算動了控制項，不判任務
      dataPick.el.querySelector('[aria-pressed="true"]')?.focus();
    });
    guessBtns.append(b);
    return [g.id, b];
  });
  const guessBox = h('div', { class: 'gs-box' },
    h('p', {}, h('strong', {}, '先猜一下：'),
      '清資料的門檻 min_amount 拉到 800，清好的訂單只剩 106 列。清好的訂單上掛著一個資產檢查：「至少 400 列」，嚴重程度是 ERROR，但沒有設 blocking。'
      + '這樣跑一次整條線，客戶特徵表會被算出來嗎？'),
    guessBtns, guessMsg);

  // ── 控制項：每一項正下方有一行跟著變的結論 ──
  function act(which, apply) {
    const before = cur();
    apply();
    const after = cur();
    last = { which, before, after };
    checkMissions(before, after);
    renderAll();
  }

  const dataPick = choiceGroup(Object.entries(DATA).map(([id, d]) => ({ id, label: d.label })), {
    label: '清資料的門檻', value: data,
    onChange: (id) => { if (id == null) return; act('data', () => { data = id; }); },
  });
  const rangeId = `gs-floor-${uid}`;
  const floorInput = h('input', {
    type: 'range', id: rangeId, min: String(FLOOR_MIN), max: String(FLOOR_MAX), step: String(FLOOR_STEP), value: String(floor),
  });
  const floorOut = h('output', { for: rangeId }, `至少 ${floor} 列`);
  floorInput.addEventListener('input', () => act('floor', () => { floor = clamp(Number(floorInput.value)); }));
  const nudge = (d) => {
    const b = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `底線${d > 0 ? '加' : '減'} ${Math.abs(d)} 列` }, d > 0 ? `+${d}` : `−${-d}`);
    b.addEventListener('click', () => act('floor', () => { floor = clamp(floor + d); syncInputs(); }));
    return b;
  };
  const blockInput = h('input', { type: 'checkbox' });
  blockInput.addEventListener('change', () => act('blocking', () => { blocking = blockInput.checked; }));

  const live = {
    data: h('p', { class: 'gs-live' }),
    floor: h('p', { class: 'gs-live' }),
    blocking: h('p', { class: 'gs-live' }),
  };

  const controls = h('div', { class: 'gs-box' },
    h('p', { class: 'gs-h' }, '你可以改的三樣'),
    h('div', { class: 'gs-ctl' }, h('span', { class: 'gs-ctl-l' }, '① 清資料的門檻（丟掉金額太小的訂單）'), dataPick.el, live.data),
    h('div', { class: 'gs-ctl gs-range' },
      h('label', { for: rangeId }, h('span', {}, '② 檢查的底線：清好的訂單'), floorOut),
      floorInput,
      h('div', { class: 'gs-nudge' }, nudge(-100), nudge(-10), nudge(10), nudge(100)),
      live.floor,
      h('small', {}, `範圍 ${FLOOR_MIN}–${FLOOR_MAX} 列；拉桿有焦點時方向鍵一次調 ${FLOOR_STEP} 列。第 06 節寫的是 400。`)),
    h('div', { class: 'gs-ctl' },
      h('span', { class: 'gs-ctl-l' }, '③ 檢查失敗時擋不擋下游'),
      h('label', { class: 'gs-sw' }, blockInput, h('span', {}, '這個檢查設成 blocking')),
      live.blocking),
    h('small', {}, '嚴重程度固定是 ERROR，照第 06 節的寫法。'));

  // ── 結果 ──
  const meterT = h('p', { class: 'gs-meter-t' });
  const bar = h('div', { class: 'gs-bar', 'aria-hidden': 'true' });
  const flowList = h('ol', { class: 'gs-flow', 'aria-label': '跑一次整條線，每一步的結果' });
  const sum = h('p', { class: 'gs-sum', role: 'status' });
  const flash = h('div', { class: 'gs-flash', 'aria-live': 'polite', hidden: true });
  const msList = h('ol', { class: 'gs-ms' });

  // ── 最後一小題：第一次答錯給提示，第二次答錯或按「看答案」才給正解，之後鎖住 ──
  let qPicked = [];       // 依序選過的選項 id
  let qRevealed = false;  // 正解是否已經亮出來
  let qCorrect = false;   // 是在亮出正解之前自己答對的
  const qOpts = shuffle(Q.options);
  const qBtns = h('div', { class: 'gs-btns' });
  const qMsg = h('p', { 'aria-live': 'polite' });
  const qShow = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '看答案');
  const qTools = h('div', { class: 'gs-qtools', hidden: true }, qShow);
  const qBtnEls = qOpts.map((o) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, o.text);
    b.addEventListener('click', () => {
      if (qRevealed || qPicked.includes(o.id)) return;
      qPicked.push(o.id);
      if (o.id === Q.answer) { qCorrect = true; qRevealed = true; } else if (qPicked.length >= 2) qRevealed = true;
      renderAll();
    });
    qBtns.append(b);
    return [o.id, b];
  });
  qShow.addEventListener('click', () => { qRevealed = true; renderAll(); });

  const resetAll = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const foot = h('small', {});

  const tool = h('div', { class: 'gs-tool' },
    controls,
    h('div', { class: 'gs-box' },
      h('p', { class: 'gs-h' }, '跑一次整條線的結果'),
      h('div', { class: 'gs-meter' }, meterT, bar),
      flowList, sum, flash,
      h('p', { class: 'gs-fine' }, '這是簡化的示意，不是實測：500、478、106 列與 59 位客戶是課文前面的 notebook 實測；底線和 blocking 是你調的，這裡只照第 06 節的兩條規則判——列數不到底線，檢查就失敗；blocking 的檢查失敗才擋下游。')),
    h('div', { class: 'gs-box' },
      h('p', { class: 'gs-h' }, '試試看，把這四種情況都調出來'), msList),
    h('div', { class: 'gs-box' },
      h('p', {}, h('strong', {}, '最後一小題：'), Q.q), qBtns, qMsg, qTools));

  el.append(h('div', { class: 'gs' }, guessBox, tool, h('div', { class: 'gs-foot' }, foot, resetAll)));

  function syncInputs() {
    dataPick.set(data);
    floorInput.value = String(floor);
    blockInput.checked = blocking;
  }

  // 只在讀者動了控制項時呼叫：狀態「從不符合變成符合」才算調出來
  function checkMissions(before, after) {
    const fresh = [];
    for (const m of MISSIONS) {
      if (!m.match || done[m.id]) continue;
      if (m.match(after) && !m.match(before)) { done[m.id] = m.found(after); fresh.push(m.id); }
    }
    if (after.data === 'ok' && after.pass) {
      seenSame[after.blocking ? 'on' : 'off'] = after;
      if (!done.same && seenSame.on && seenSame.off) {
        done.same = MISSIONS.find((m) => m.id === 'same').found(seenSame.off, seenSame.on);
        fresh.push('same');
      }
    }
    flash.hidden = !fresh.length;
    flash.replaceChildren(...fresh.map((id) => {
      const m = MISSIONS.find((x) => x.id === id);
      return h('span', {}, `調出來了：${m.text}。${done[id]}`);
    }));
  }

  resetAll.addEventListener('click', () => {
    guess = null; done = {}; seenSame = { off: null, on: null }; last = null;
    qPicked = []; qRevealed = false; qCorrect = false;
    data = 'bad'; floor = FLOOR_START; blocking = false;
    syncInputs();
    flash.hidden = true;
    renderAll();
    guessBtnEls[0][1].focus();
  });

  const nodeEl = (name, sub, status, tone, det, cls = '') => h('li', { class: `gs-node ${cls}` },
    h('span', { class: 'gs-name' }, name, sub ? h('small', {}, sub) : null),
    h('span', { class: `gs-st is-${tone}` }, status),
    det ? h('span', { class: 'gs-det' }, det) : null);

  // 控制項正下方的一行：這一項現在的意思＋整體結果；剛動過的那一項再加「剛才 → 現在」
  function liveLine(which, s) {
    let own;
    if (which === 'data') own = `${DATA[s.data].label.split('：')[0]}，清完 ${s.rows} 列，${s.pass ? '沒有低於' : '低於'}底線 ${s.floor} 列。`;
    else if (which === 'floor') own = `底線 ${s.floor} 列：${s.rows} 列${s.pass ? '沒有低於底線' : '低於底線'}，檢查${s.pass ? '通過' : '失敗'}。`;
    else if (s.blocking) own = s.pass ? '有設 blocking，但這次檢查通過，用不到它。' : '有設 blocking：檢查失敗就擋下游。';
    else own = s.pass ? '沒有設 blocking；這次檢查通過，開不開結果都一樣。' : '沒有設 blocking：檢查失敗只留下一筆紀錄。';
    let text = `${own}整體：${outcomeText(s)}。`;
    if (last && last.which === which) {
      const { before, after } = last;
      const same = before.data === after.data && before.floor === after.floor && before.blocking === after.blocking;
      if (same && which === 'floor' && after.floor === FLOOR_MAX) text += `（底線已經是最高的 ${FLOOR_MAX} 列，這次沒有變。）`;
      else if (same && which === 'floor' && after.floor === FLOOR_MIN) text += `（底線已經是最低的 ${FLOOR_MIN} 列，這次沒有變。）`;
      else if (same) text += '（這次沒有改到設定。）';
      else if (outcomeText(before) === outcomeText(after)) text += '剛才也是這樣，整體結果沒變。';
      else text += `剛才：${outcomeText(before)}。`;
    }
    live[which].className = `gs-live is-${toneOf(s)}`;
    live[which].textContent = text;
  }

  function renderAll() {
    const guessAns = judge('bad', FLOOR_START, false).stopped ? 'stop' : 'run';
    for (const [id, b] of guessBtnEls) {
      b.setAttribute('aria-pressed', String(guess === id));
      b.disabled = guess != null;
    }
    if (guess == null) {
      guessMsg.textContent = '猜完會打開下面的模擬，一開始就是這一題的情況。';
    } else {
      const label = guessOpts.find((g) => g.id === guess).label;
      guessMsg.textContent = `揭曉：題目那個情況（106 列、底線 ${FLOOR_START} 列、沒有 blocking）跑下來，客戶特徵表`
        + `${guessAns === 'run' ? '照樣用 106 列算出來' : '沒有執行'}。你猜「${label}」，${guess === guessAns ? '猜對了' : '跟結果不一樣'}。`
        + '下面的模擬一開始就是這個情況；接著自己換資料、拉底線、開關 blocking，看結果什麼時候翻過來。';
    }
    tool.hidden = guess == null;

    const s = cur();
    const r = s;
    const d = DATA[data];
    floorOut.textContent = `至少 ${floor} 列`;
    liveLine('data', s); liveLine('floor', s); liveLine('blocking', s);

    const pct = (v) => `${((Math.min(v, FLOOR_MAX) / FLOOR_MAX) * 100).toFixed(1)}%`;
    meterT.replaceChildren(
      h('span', {}, `清好的訂單：${r.rows} 列`),
      h('span', {}, `底線：${floor} 列（直線）`));
    bar.className = `gs-bar${r.pass ? '' : ' is-fail'}`;
    bar.replaceChildren(h('i', { style: `width:${pct(r.rows)}` }), h('b', { style: `left:${pct(floor)}` }));

    let featDet;
    if (r.stopped) featDet = '上游的 blocking 檢查沒過，這一步沒有開始。';
    else if (d.customers) featDet = `用 ${r.rows} 列清好的訂單算出 ${d.customers}。`;
    else featDet = `用只剩 ${r.rows} 列的清好的訂單算出來（這時有幾位客戶，課文沒給）。`;

    flowList.replaceChildren(
      nodeEl('原始訂單', 'raw_orders', '已實體化', 'ok', `${RAW} 列`),
      nodeEl('清好的訂單', 'clean_orders', '已實體化', 'ok', `${r.rows} 列，丟掉 ${RAW - r.rows} 列`),
      nodeEl('資產檢查：列數夠不夠', '', r.pass ? '通過' : '失敗', r.pass ? 'ok' : 'bad',
        `列數 ${r.rows}，底線 ${floor}；嚴重程度 ERROR；${blocking ? '有設 blocking' : '沒有設 blocking'}${!r.pass && !blocking ? '，只留下這筆紀錄' : ''}`,
        `is-gate ${r.pass ? 'is-pass' : 'is-fail'}`),
      nodeEl('客戶特徵表', 'customer_features', r.stopped ? '沒有執行' : '已實體化', r.stopped ? 'muted' : (data === 'bad' ? 'bad' : 'ok'),
        featDet, r.stopped ? 'is-stop' : ''));

    let tone;
    let text;
    if (r.stopped && data === 'bad') {
      tone = 'ok';
      text = `閘門關上了：只剩 ${r.rows} 列的資料沒有流進客戶特徵表，這次執行會標成失敗，原因寫在檢查上。`;
    } else if (r.stopped) {
      tone = 'bad';
      text = `正常的 ${r.rows} 列也被擋下：底線 ${floor} 列比正常資料還高，這個檢查每次都會擋，下游永遠算不出來。`;
    } else if (!r.pass && data === 'bad') {
      tone = 'bad';
      text = `檢查失敗了，但沒有設 blocking：客戶特徵表照樣用 ${r.rows} 列算出來，整條線看起來跑完了。`;
    } else if (!r.pass) {
      tone = 'bad';
      text = `底線 ${floor} 列比正常的 ${r.rows} 列還高，檢查失敗；因為沒有設 blocking，客戶特徵表照樣用 ${r.rows} 列算出來。`;
    } else if (data === 'bad') {
      tone = 'bad';
      text = `底線 ${floor} 列沒高過 ${r.rows} 列，只剩 ${r.rows} 列的資料也算通過，客戶特徵表照樣用它算${blocking ? '；有設 blocking 也沒機會擋' : ''}。`;
    } else {
      tone = 'ok';
      text = `資料正常，${r.rows} 列高過底線 ${floor} 列，檢查通過，客戶特徵表照常算出來。這時有沒有 blocking，結果看起來一樣。`;
    }
    sum.className = `gs-sum is-${tone}`;
    sum.textContent = text;

    msList.replaceChildren(...MISSIONS.map((m) => {
      const isDone = !!done[m.id];
      let extra = null;
      if (isDone) {
        extra = done[m.id];
      } else if (m.match && m.match(s)) {
        extra = '畫面現在就是這個情況，但從猜題的起點到現在一直沒離開過，還不算你調出來的：先動一個控制項讓它不再是這個情況，再調回來。';
      } else if (m.id === 'same' && (seenSame.on || seenSame.off)) {
        extra = `已經看過${seenSame.off ? '沒有' : '有'} blocking 的那一次；還差${seenSame.off ? '有' : '沒有'} blocking、檢查也通過的那一次。`;
      }
      return h('li', { class: isDone ? 'is-done' : '' },
        h('span', { class: 'gs-mk' }, isDone ? '✓ 調出來了' : '還沒調出來'),
        m.text,
        extra ? h('p', {}, extra) : null);
    }));

    const ansText = Q.options.find((o) => o.id === Q.answer).text;
    for (const [id, b] of qBtnEls) {
      b.setAttribute('aria-pressed', String(qPicked[qPicked.length - 1] === id));
      b.disabled = qRevealed || qPicked.includes(id);
    }
    const lastPick = Q.options.find((o) => o.id === qPicked[qPicked.length - 1]);
    if (!lastPick && !qRevealed) {
      qMsg.textContent = '';
    } else if (qCorrect) {
      qMsg.textContent = `答對了。${Q.why}`;
    } else if (qRevealed) {
      const wrongWhy = lastPick ? `你選的「${lastPick.text}」：${lastPick.why}` : '';
      qMsg.textContent = `正確的是「${ansText}」。${Q.why}${wrongWhy}`;
    } else {
      qMsg.textContent = `還不對，可以再選一次。提示：${lastPick.hint}`;
    }
    qTools.hidden = qRevealed || !lastPick;

    const n = MISSIONS.filter((m) => done[m.id]).length;
    foot.textContent = guess == null ? '' : `四種情況已調出 ${n} 種。`;
  }

  syncInputs();
  renderAll();
}
