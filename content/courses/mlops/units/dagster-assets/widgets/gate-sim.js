// 第 08 節：品質閘門模擬。讀者切換清資料的門檻（min_amount 0／800）、拉檢查的列數底線、開關 blocking，
// 看三個資產跑了沒、檢查紀錄、客戶特徵表用了幾列資料，試出閘門什麼時候擋得住、什麼時候形同虛設。
// 數字只用課文的 notebook 實測：原始 500 列；min_amount 0 清完 478 列、59 位客戶；800 清完 106 列（第 01–06 節與開頭的 callout）。
// 800 時客戶特徵表的客戶數課文沒給，畫面上就寫「課文沒給」。課文提到的 250 沒有確切列數，不放進選項。
// 規則只用第 06 節的兩條：列數不到底線，檢查就失敗；blocking 的檢查失敗才會擋下游，不 blocking 的失敗只留下一筆紀錄。
// 檢查被擋時 clean_orders 自己照樣實體化（第 06 節實測 ['raw_orders', 'clean_orders']）。
// 嚴重程度固定是 ERROR（第 06 節的寫法），不做成可調：課文沒講 WARN 配 blocking 會怎樣。
// 舊的 widgets/asset-judge.js（三題選擇題）已刪除；它的 ctx.persist('judge') 存檔不再使用。
// 改數字或文字時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const RAW = 500;
const DATA = {
  ok: { label: 'min_amount 0：清完 478 列', rows: 478, customers: '59 位客戶' },
  bad: { label: 'min_amount 800：清完 106 列', rows: 106, customers: null },
};
const FLOOR_MIN = 0;
const FLOOR_MAX = 600;
const FLOOR_STEP = 10;
const FLOOR_START = 400;

const MISSIONS = [
  { id: 'nonblock', text: '資料只剩 106 列、檢查失敗了，客戶特徵表卻照樣算出來',
    found: '檢查確實失敗，紀錄上也寫著 ERROR，但它沒有設 blocking，失敗只留下一筆紀錄，客戶特徵表照樣拿 106 列去算。嚴重程度寫 ERROR 不等於會擋。' },
  { id: 'block', text: '同樣只剩 106 列，讓客戶特徵表被擋下來',
    found: '設成 blocking、底線高於 106，檢查一失敗，客戶特徵表就沒有執行，這就是第 06 節實測的結果。清好的訂單自己照樣存下來，有紀錄可以回頭查。' },
  { id: 'same', text: '資料正常時，開關 blocking 各跑一次，比比看差在哪',
    found: '478 列高過底線，檢查通過，有沒有 blocking 結果一模一樣。所以光用正常資料跑一次，看不出這個檢查擋不擋得住。' },
  { id: 'lowfloor', text: '設了 blocking，只剩 106 列的資料卻還是通過了',
    found: '底線沒高過 106，106 列也算「夠」，檢查通過，blocking 根本沒機會踩煞車。閘門擋不擋得住，也要看底線定在哪裡。' },
];

const Q = {
  q: '你請人幫客戶特徵表的上游加一個會擋下游的檢查。交回來時，哪一種做法最能確認它真的擋得住？',
  answer: 'break',
  options: [
    { id: 'break', text: '故意讓列數低於底線再跑，看下游有沒有執行',
      why: '對。剛才試過：資料正常時，有沒有 blocking、底線定在哪，結果常常一模一樣；要讓資料真的不合格，親眼看到下游沒跑，才知道閘門會關。' },
    { id: 'normal', text: '用正常的資料跑一次，看整條線有沒有跑完',
      why: '正常資料時檢查本來就會通過，有沒有 blocking 看起來都一樣（剛才第三種情況）。跑完只說明它沒把正常資料擋掉。' },
    { id: 'error', text: '確認檢查的結果裡嚴重程度寫的是 ERROR',
      why: '剛才第一種情況：嚴重程度是 ERROR、沒有 blocking，檢查失敗了下游照樣跑。嚴重程度只改紀錄長什麼樣，不會擋。' },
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
.gs-range input { width: 100%; min-height: 36px; accent-color: var(--ac-accent); }
.gs-nudge { display: flex; flex-wrap: wrap; gap: .4rem; }
.gs-nudge .ac-btn { min-height: 40px; min-width: 52px; }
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

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  ctx.css(CSS);
  const uid = Math.random().toString(36).slice(2, 8);

  const store = ctx.persist('gate', {
    default: { guess: null, q: null, done: {} },
    version: 1,
    validate: (v) => v && typeof v === 'object'
      && (v.guess === null || v.guess === 'run' || v.guess === 'stop')
      && (v.q === null || Q.options.some((o) => o.id === v.q))
      && v.done && typeof v.done === 'object',
  });
  let st = { ...store.get(), done: { ...store.get().done } };
  const save = () => store.set({ ...st, done: { ...st.done } });

  // 一開始就是先猜題的情況
  let data = 'bad';
  let floor = FLOOR_START;
  let blocking = false;
  let seenSame = { on: false, off: false };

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
      if (st.guess != null) return;
      st.guess = g.id;
      save();
      data = 'bad'; floor = FLOOR_START; blocking = false;
      syncInputs();
      update();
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

  // ── 控制項 ──
  const dataPick = choiceGroup(Object.entries(DATA).map(([id, d]) => ({ id, label: d.label })), {
    label: '清資料的門檻', value: data,
    onChange: (id) => { if (id == null) return; data = id; update(); },
  });
  const rangeId = `gs-floor-${uid}`;
  const floorInput = h('input', {
    type: 'range', id: rangeId, min: String(FLOOR_MIN), max: String(FLOOR_MAX), step: String(FLOOR_STEP), value: String(floor),
  });
  const floorOut = h('output', { for: rangeId }, `至少 ${floor} 列`);
  floorInput.addEventListener('input', () => { floor = clamp(Number(floorInput.value)); update(); });
  const nudge = (d) => {
    const b = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `底線${d > 0 ? '加' : '減'} ${Math.abs(d)} 列` }, d > 0 ? `+${d}` : `−${-d}`);
    b.addEventListener('click', () => { floor = clamp(floor + d); syncInputs(); update(); });
    return b;
  };
  const blockInput = h('input', { type: 'checkbox' });
  blockInput.addEventListener('change', () => { blocking = blockInput.checked; update(); });

  const controls = h('div', { class: 'gs-box' },
    h('p', { class: 'gs-h' }, '你可以改的三樣'),
    h('div', { class: 'gs-ctl' }, h('span', { class: 'gs-ctl-l' }, '① 清資料的門檻（丟掉金額太小的訂單）'), dataPick.el),
    h('div', { class: 'gs-ctl gs-range' },
      h('label', { for: rangeId }, h('span', {}, '② 檢查的底線：清好的訂單'), floorOut),
      floorInput,
      h('div', { class: 'gs-nudge' }, nudge(-100), nudge(-10), nudge(10), nudge(100)),
      h('small', {}, `範圍 ${FLOOR_MIN}–${FLOOR_MAX} 列；拉桿有焦點時方向鍵一次調 ${FLOOR_STEP} 列。第 06 節寫的是 400。`)),
    h('div', { class: 'gs-ctl' },
      h('span', { class: 'gs-ctl-l' }, '③ 檢查失敗時擋不擋下游'),
      h('label', { class: 'gs-sw' }, blockInput, h('span', {}, '這個檢查設成 blocking'))),
    h('small', {}, '嚴重程度固定是 ERROR，照第 06 節的寫法。'));

  // ── 結果 ──
  const meterT = h('p', { class: 'gs-meter-t' });
  const bar = h('div', { class: 'gs-bar', 'aria-hidden': 'true' });
  const flowList = h('ol', { class: 'gs-flow', 'aria-label': '跑一次整條線，每一步的結果' });
  const sum = h('p', { class: 'gs-sum', role: 'status' });
  const flash = h('div', { class: 'gs-flash', 'aria-live': 'polite', hidden: true });
  const msList = h('ol', { class: 'gs-ms' });

  // ── 最後一小題 ──
  const qOpts = shuffle(Q.options);
  const qBtns = h('div', { class: 'gs-btns' });
  const qMsg = h('p', { 'aria-live': 'polite' });
  const qBtnEls = qOpts.map((o) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, o.text);
    b.addEventListener('click', () => { st.q = o.id; save(); renderAll(); });
    qBtns.append(b);
    return [o.id, b];
  });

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
      h('p', {}, h('strong', {}, '最後一小題：'), Q.q), qBtns, qMsg));

  el.append(h('div', { class: 'gs' }, guessBox, tool, h('div', { class: 'gs-foot' }, foot, resetAll)));

  function syncInputs() {
    dataPick.set(data);
    floorInput.value = String(floor);
    blockInput.checked = blocking;
  }

  function checkMissions(r) {
    const hit = [];
    if (data === 'bad' && !r.pass && !blocking) hit.push('nonblock');
    if (data === 'bad' && r.stopped) hit.push('block');
    if (data === 'bad' && r.pass && blocking) hit.push('lowfloor');
    if (data === 'ok' && r.pass) {
      seenSame[blocking ? 'on' : 'off'] = true;
      if (seenSame.on && seenSame.off) hit.push('same');
    }
    const fresh = hit.filter((id) => !st.done[id]);
    fresh.forEach((id) => { st.done[id] = true; });
    if (fresh.length) {
      save();
      flash.hidden = false;
      flash.replaceChildren(...fresh.map((id) => {
        const m = MISSIONS.find((x) => x.id === id);
        let extra = '';
        if (id === 'nonblock' && st.guess) extra = st.guess === 'run' ? '跟你一開始猜的一樣。' : '跟你一開始猜的不一樣。';
        return h('span', {}, `調出來了：${m.text}。${extra}${m.found}`);
      }));
    }
  }

  function update() {
    flash.hidden = true;
    checkMissions(judge(data, floor, blocking));
    renderAll();
  }

  resetAll.addEventListener('click', () => {
    store.reset();
    st = { guess: null, q: null, done: {} };
    data = 'bad'; floor = FLOOR_START; blocking = false;
    seenSame = { on: false, off: false };
    syncInputs();
    flash.hidden = true;
    renderAll();
    guessBtnEls[0][1].focus();
  });

  const nodeEl = (name, sub, status, tone, det, cls = '') => h('li', { class: `gs-node ${cls}` },
    h('span', { class: 'gs-name' }, name, sub ? h('small', {}, sub) : null),
    h('span', { class: `gs-st is-${tone}` }, status),
    det ? h('span', { class: 'gs-det' }, det) : null);

  function renderAll() {
    for (const [id, b] of guessBtnEls) {
      b.setAttribute('aria-pressed', String(st.guess === id));
      b.disabled = st.guess != null;
    }
    guessMsg.textContent = st.guess == null
      ? '猜完會打開下面的模擬，一開始就是這一題的情況。'
      : '猜好了。下面先照題目的情況跑一次；接著自己換資料、拉底線、開關 blocking，看結果什麼時候翻過來。';
    tool.hidden = st.guess == null;

    const r = judge(data, floor, blocking);
    const d = DATA[data];
    floorOut.textContent = `至少 ${floor} 列`;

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
      text = '閘門關上了：只剩 106 列的資料沒有流進客戶特徵表，這次執行會標成失敗，原因寫在檢查上。';
    } else if (r.stopped) {
      tone = 'bad';
      text = `正常的 478 列也被擋下：底線 ${floor} 比正常資料還高，這個檢查每次都會擋，下游永遠算不出來。`;
    } else if (!r.pass) {
      tone = 'bad';
      text = `檢查失敗了，但沒有設 blocking：客戶特徵表照樣用 ${r.rows} 列算出來，整條線看起來跑完了。`;
    } else if (data === 'bad') {
      tone = 'bad';
      text = `底線 ${floor} 沒高過 106，只剩 106 列的資料也算通過，客戶特徵表照樣用它算。`;
    } else {
      tone = 'ok';
      text = `資料正常，478 列高過底線，檢查通過，客戶特徵表照常算出來。這時有沒有 blocking，結果看起來一樣。`;
    }
    sum.className = `gs-sum is-${tone}`;
    sum.textContent = text;

    msList.replaceChildren(...MISSIONS.map((m) => {
      const done = !!st.done[m.id];
      return h('li', { class: done ? 'is-done' : '' },
        h('span', { class: 'gs-mk' }, done ? '✓ 調出來了' : '還沒調出來'),
        m.text,
        done ? h('p', {}, m.found) : null);
    }));

    for (const [id, b] of qBtnEls) b.setAttribute('aria-pressed', String(st.q === id));
    if (st.q == null) {
      qMsg.textContent = '';
    } else {
      const o = Q.options.find((x) => x.id === st.q);
      qMsg.textContent = st.q === Q.answer ? o.why : `還不對。${o.why}`;
    }

    const n = MISSIONS.filter((m) => st.done[m.id]).length;
    foot.textContent = st.guess == null ? '' : `四種情況已調出 ${n} 種。`;
  }

  syncInputs();
  renderAll();
}
