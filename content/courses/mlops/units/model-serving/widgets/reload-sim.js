// 第 08 節：換版模擬。讀者選服務怎麼換版、開關「健康檢查回模型版本」，逐步走過
// 「服務啟動 → 晉升（champion 移到 v3）→ 晉升收尾 → 下一次輪詢 → 回滾（指回 v2）→ 回滾收尾 → 下一次輪詢」，
// 每一步看 Registry 的 champion、服務手上真正在算的版本、值班的人打 /health 看到什麼。
// 規則只用課文：
//   1. 服務在啟動時載入一次；alias 移了，跑著的服務不會自己換（第 04、06 節，第 06 節實測 /health 照樣回舊版本）。
//   2. 三種換版做法（第 06 節表格）：晉升流程最後一步打 /reload（版本沒變就不動，沒有停機、幾百毫秒延遲尖峰）；
//      背景定時問 Registry、版本變了才重載（沒有停機，晉升流程不用知道有誰在跑）；
//      重啟服務（部署流程重跑，起一次 7–15 秒，第 05 節實測）。回滾走同一條路（第 06 節）。
//   3. 健康檢查回目前模型版本，出事時才答得出線上是哪一版（第 07 節第 ④ 件事）。
// 沒有新的數字；事件順序、v3、回滾、「不通知服務」都是假設的情況，畫面上寫明「簡化的示意，不是實測」。
// 舊的 widgets/serving-judge.js（三題選擇題）已刪除；它的 ctx.persist('judge') 存檔不再使用。
// 改內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const METHODS = [
  { id: 'none', label: '不通知服務，什麼都不做' },
  { id: 'reload', label: '晉升流程最後一步打 /reload' },
  { id: 'poll', label: '服務背景定時問 Registry' },
  { id: 'restart', label: '部署流程重跑，重啟服務' },
];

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
        if (svc !== ev.reg) { svc = ev.reg; act = `流程打 /reload：服務發現版本不一樣，換上 v${svc}。沒有停機，只有幾百毫秒的延遲尖峰。`; }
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
      if (svc !== ev.reg) { svc = ev.reg; act = `背景問 Registry：版本變了，換上 v${svc}。沒有停機。`; }
      else act = '背景問 Registry：版本沒變，服務不動。';
    } else {
      act = '這個做法沒有背景輪詢，服務不動。';
    }
    return { ...ev, svc, before, down, act, off: svc !== ev.reg };
  });
}

const MISSIONS = [
  { id: 'stale', text: '流程跑完了，服務手上還是舊的那一版',
    found: '選「不通知服務」走到第 3 步以後：Registry 已經是 v3，服務還在算 v2（第 06 節實測就是這樣，/health 照樣回舊版本）。再走到最後會看到：服務從頭到尾都是 v2，回滾之前看到的表現，其實根本不是 v3 算的。' },
  { id: 'blind', text: '服務跟 Registry 對不上，值班的人卻看不出來',
    found: '健康檢查只回「活著」時，對得上、對不上看到的都一樣。打開「健康檢查回模型版本」，同一步就看得出服務手上是哪一版（第 07 節第 ④ 件事）。' },
  { id: 'reload', text: '流程一結束，服務就換好了，而且沒有停機',
    found: '最後一步打 /reload：版本不一樣才重載，沒有停機，只有幾百毫秒的延遲尖峰。回滾走同一條路：alias 指回去、再打一次（第 06 節）。' },
  { id: 'poll', text: '流程什麼都沒通知，服務自己跟上了',
    found: '服務背景定時問 Registry，版本變了才重載，晉升流程不用知道有誰在跑。代價是從 alias 移動到下一次輪詢之間，服務還在算舊的那版。' },
  { id: 'restart', text: '新版本換上了，但服務停了一段時間',
    found: '重啟也拿得到新的 alias，但每次換版（回滾也是）都有 7–15 秒沒有回應（第 05 節實測）。mlflow models serve 只能這樣換，所以多台機器要輪流更新。' },
];

const Q = {
  q: '你請人把換版接上 /reload，對方交回來說「晉升流程跑完了」。哪一種做法最能確認換版真的生效？',
  answer: 'health',
  options: [
    { id: 'health', text: '看 /health 回的模型版本是不是變成 v3',
      why: '對。剛才一步步看過：Registry 在晉升那一步就是 v3 了，服務手上要到重載之後才換。回模型版本的健康檢查，看的才是服務手上那一版。' },
    { id: 'registry', text: '看 Registry 的 champion 是不是變成 v3',
      why: 'Registry 在晉升那一步就已經是 v3，服務有沒有重載都一樣。剛才選「不通知服務」時，Registry 是 v3，服務一直是 v2。' },
    { id: 'alive', text: '看 /health 有沒有回應、服務是不是活著',
      why: '服務活著不代表它手上是哪一版。剛才關掉「健康檢查回模型版本」時，對得上、對不上看到的都一樣。' },
  ],
};

const CSS = `
.rs { display: grid; gap: .85rem; line-height: 1.6; }
.rs p { margin: 0; }
.rs-box { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); min-width: 0; }
.rs-h { font-weight: 700; }
.rs-btns { display: grid; gap: .45rem; }
.rs-btns .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.rs-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.rs-btns .ac-btn:disabled { cursor: default; opacity: 1; }
.rs-tool { display: grid; gap: .85rem; }
.rs-tool[hidden] { display: none; }
.rs-ctl { display: grid; gap: .3rem; }
.rs-ctl-l { font-weight: 600; }
.rs-ctl select { width: 100%; min-height: 44px; padding: .3rem .5rem; font: inherit; color: var(--ac-fg); background: var(--ac-bg); border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); }
.rs-sw { display: flex; align-items: center; gap: .6rem; min-height: 44px; padding: .2rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); cursor: pointer; font-weight: 600; }
.rs-sw input { width: 1.3rem; height: 1.3rem; accent-color: var(--ac-accent); flex: none; }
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
.rs-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .8rem; align-items: baseline; padding: .3rem .55rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); }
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
    default: { guess: null, q: null, done: {} },
    version: 1,
    validate: (v) => v && typeof v === 'object'
      && (v.guess === null || v.guess === 'old' || v.guess === 'new')
      && (v.q === null || Q.options.some((o) => o.id === v.q))
      && v.done && typeof v.done === 'object',
  });
  let st = { ...store.get(), done: { ...store.get().done } };
  const save = () => store.set({ ...st, done: { ...st.done } });

  // 一開始就是先猜題的情況：不通知服務、健康檢查回模型版本
  let method = 'none';
  let showVer = true;
  let idx = 0;
  let ready = false;

  // ── 先猜 ──
  const guessOpts = shuffle([
    { id: 'old', label: '還是 v2，要重新載入才會換' },
    { id: 'new', label: '已經是 v3，alias 一移就生效' },
  ]);
  const guessBtns = h('div', { class: 'rs-btns' });
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtnEls = guessOpts.map((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, g.label);
    b.addEventListener('click', () => {
      if (st.guess != null) return;
      st.guess = g.id;
      save();
      method = 'none'; showVer = true;
      syncInputs();
      renderAll();
      player.go(1);
      methodSel.focus();
    });
    guessBtns.append(b);
    return [g.id, b];
  });
  const guessBox = h('div', { class: 'rs-box' },
    h('p', {}, h('strong', {}, '先猜一下：'),
      '服務早上啟動時照 champion 載入了 v2。接著晉升流程把 champion 移到 v3，除此之外什麼都沒做。這時候服務算的是哪一版？'),
    guessBtns, guessMsg);

  // ── 控制項 ──
  const selId = `rs-m-${uid}`;
  const methodSel = h('select', { id: selId },
    ...METHODS.map((m) => h('option', { value: m.id }, m.label)));
  methodSel.addEventListener('change', () => { method = methodSel.value; update(); });
  const verInput = h('input', { type: 'checkbox' });
  verInput.addEventListener('change', () => { showVer = verInput.checked; update(); });

  const controls = h('div', { class: 'rs-box' },
    h('p', { class: 'rs-h' }, '你可以改的兩樣'),
    h('div', { class: 'rs-ctl' },
      h('label', { class: 'rs-ctl-l', for: selId }, '① alias 移了之後，服務怎麼換版'),
      methodSel),
    h('div', { class: 'rs-ctl' },
      h('span', { class: 'rs-ctl-l' }, '② 值班的人打 /health 看到什麼'),
      h('label', { class: 'rs-sw' }, verInput, h('span', {}, '健康檢查回模型版本（關掉＝只回「活著」）'))),
    h('small', {}, '改了之後，下面會從第 1 步重算到你現在這一步。'));

  // ── 結果 ──
  const grid = h('div', { class: 'rs-grid', role: 'img' });
  const nowBox = h('div', { class: 'rs-now', 'aria-live': 'polite' });
  const sum = h('p', { class: 'rs-sum', role: 'status' });
  const flash = h('div', { class: 'rs-flash', 'aria-live': 'polite', hidden: true });
  const msList = h('ol', { class: 'rs-ms' });

  const player = ctx.stepper({
    count: EVENTS.length,
    interval: 1800,
    render: (i) => { idx = i; if (ready) update(); },
  });

  // ── 最後一小題 ──
  const qOpts = shuffle(Q.options);
  const qBtns = h('div', { class: 'rs-btns' });
  const qMsg = h('p', { 'aria-live': 'polite' });
  const qBtnEls = qOpts.map((o) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, o.text);
    b.addEventListener('click', () => { st.q = o.id; save(); renderAll(); });
    qBtns.append(b);
    return [o.id, b];
  });

  const resetAll = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const foot = h('small', {});

  const tool = h('div', { class: 'rs-tool' },
    controls,
    h('div', { class: 'rs-box' },
      h('p', { class: 'rs-h' }, '一步一步走：服務啟動 → 晉升 → 回滾'),
      player.el,
      grid, nowBox, sum, flash,
      h('p', { class: 'rs-fine' }, '這是簡化的示意，不是實測：把換版前後簡化成七個事件，一格一步，間隔不照時間比例；v3、回滾和「不通知服務」都是假設的情況。「alias 移了、服務沒重載就還是舊版」是第 06 節的實測；重啟 7–15 秒、重載幾百毫秒的延遲尖峰照第 05、06 節。紅框＝服務手上跟 Registry 對不上，虛線＝重啟中沒有回應。')),
    h('div', { class: 'rs-box' },
      h('p', { class: 'rs-h' }, '試試看，把這五種情況都走出來'), msList),
    h('div', { class: 'rs-box' },
      h('p', {}, h('strong', {}, '最後一小題：'), Q.q), qBtns, qMsg));

  el.append(h('div', { class: 'rs' }, guessBox, tool, h('div', { class: 'rs-foot' }, foot, resetAll)));

  function syncInputs() {
    methodSel.value = method;
    verInput.checked = showVer;
  }

  const healthText = (s) => {
    if (s.down) return showVer ? `重啟中沒有回應，起來後回 v${s.svc}` : '重啟中沒有回應，起來後回「活著」';
    return showVer ? `模型版本 v${s.svc}` : '狀態 ok（活著）';
  };

  function checkMissions(steps) {
    const cur = steps[idx];
    const hit = [];
    if (method === 'none' && idx >= 2) hit.push('stale');
    if (!showVer && cur.off) hit.push('blind');
    if (method === 'reload' && idx >= 2) hit.push('reload');
    if (method === 'poll' && idx >= 3) hit.push('poll');
    if (method === 'restart' && idx >= 2) hit.push('restart');
    const fresh = hit.filter((id) => !st.done[id]);
    fresh.forEach((id) => { st.done[id] = true; });
    if (fresh.length) {
      save();
      flash.hidden = false;
      flash.replaceChildren(...fresh.map((id) => {
        const m = MISSIONS.find((x) => x.id === id);
        let extra = '';
        if (id === 'stale' && st.guess) extra = st.guess === 'old' ? '跟你一開始猜的一樣。' : '跟你一開始猜的不一樣。';
        return h('span', {}, `走出來了：${m.text}。${extra}${m.found}`);
      }));
    }
  }

  function update() {
    flash.hidden = true;
    if (st.guess != null) checkMissions(simulate(method));
    renderAll();
  }

  resetAll.addEventListener('click', () => {
    store.reset();
    st = { guess: null, q: null, done: {} };
    method = 'none'; showVer = true;
    syncInputs();
    flash.hidden = true;
    player.reset();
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
    for (const [id, b] of guessBtnEls) {
      b.setAttribute('aria-pressed', String(st.guess === id));
      b.disabled = st.guess != null;
    }
    guessMsg.textContent = st.guess == null
      ? '猜完會打開下面的模擬，一開始就是這一題的情況。'
      : '猜好了。下面停在第 2 步（晉升），就是題目的情況；接著自己換做法、開關健康檢查，一步步往下走。';
    tool.hidden = st.guess == null;

    const steps = simulate(method);
    const cur = steps[idx];
    renderGrid(steps);

    const row = (k, v, tone, sub) => h('li', { class: 'rs-row' },
      h('span', { class: 'rs-k' }, k, sub ? h('small', {}, sub) : null),
      h('span', { class: `rs-v${tone ? ` is-${tone}` : ''}` }, v));
    nowBox.replaceChildren(
      h('p', { class: 'rs-now-t' }, `第 ${idx + 1} 步：${cur.title}`),
      h('p', {}, cur.act),
      h('ul', { class: 'rs-rows' },
        row('Registry 的 champion', `v${cur.reg}`),
        row('服務手上真正在算的', `v${cur.svc}`, cur.off ? 'bad' : 'ok', '只有你在這裡看得到'),
        row('值班的人打 /health 看到', healthText(cur), showVer ? (cur.off ? 'bad' : '') : ''),
      ));

    const seen = steps.slice(0, idx + 1);
    const offN = seen.filter((s) => s.off).length;
    const downN = seen.filter((s) => s.down).length;
    const head = `到第 ${idx + 1} 步為止：服務手上跟 Registry 對不上 ${offN} 步，重啟停機 ${downN} 次。`;
    let tone;
    let text;
    if (cur.off && !showVer) {
      tone = 'bad';
      text = `${head}現在就對不上，但健康檢查只回「活著」，值班的人看到的跟對得上時一模一樣。`;
    } else if (cur.off) {
      tone = 'bad';
      text = `${head}現在對不上：Registry 是 v${cur.reg}，服務還在算 v${cur.svc}；健康檢查回版本，值班的人看得出來。`;
    } else if (downN > 0) {
      tone = '';
      text = `${head}現在對得上，但換版靠重啟，每次都有一段時間沒有回應。`;
    } else {
      tone = 'ok';
      text = `${head}現在服務手上跟 Registry 是同一版。`;
    }
    sum.className = `rs-sum${tone ? ` is-${tone}` : ''}`;
    sum.textContent = text;

    msList.replaceChildren(...MISSIONS.map((m) => {
      const done = !!st.done[m.id];
      return h('li', { class: done ? 'is-done' : '' },
        h('span', { class: 'rs-mk' }, done ? '✓ 走出來了' : '還沒走出來'),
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
    foot.textContent = st.guess == null ? '' : `五種情況已走出 ${n} 種。`;
  }

  syncInputs();
  ready = true;
  if (st.guess != null) player.go(1);
  renderAll();
}
