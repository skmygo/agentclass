// 第 08 節：重訓規則模擬。讀者拉 alarm 門檻、選「連續幾次」，畫面照第 05 節的 decide() 把那 8 週重算一遍：
// 每週是 ok／watch／retrain、連續超標幾次、第幾週開出第一張重訓工單，以及推它的那幾週最吵的是哪一欄。
// 數字只用課文第 05 節的表：8 週的最大 PSI 與最吵的欄（第 4、5 週表上併成一列，這裡拆開）。
// 規則只用課文第 05 節：
//   - 最大 PSI ≥ alarm 算超標；連續超標的週數一週沒超標就歸零（表上的「連續超標」欄）。
//   - 超標而且連續次數 ≥ 要求的次數 → retrain；否則 ≥ watch（0.10，固定）→ watch；否則 ok。
//   - f4 是那段模擬從頭到尾沒碰過的欄，它最吵的那一週是抽樣雜訊（課文第 05 節表下那段）。
// alarm 的下限是 0.10（watch 那一級），上限 0.60；比較時都換成千分位整數，避免浮點誤差。
// 舊的 widgets/monitor-judge.js（三題選擇題）已刪除；它的 ctx.persist('judge') 存檔不再使用。
// 改數字或文字時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const WEEKS = [
  { w: 1, psi: 108, col: 'f4' },
  { w: 2, psi: 130, col: 'f4' },
  { w: 3, psi: 86, col: 'f4' },
  { w: 4, psi: 156, col: 'f4' },
  { w: 5, psi: 150, col: 'f3' },
  { w: 6, psi: 352, col: 'f3' },
  { w: 7, psi: 431, col: 'f3' },
  { w: 8, psi: 526, col: 'f3' },
];
const WATCH = 100;
const A_LO = 10; // 百分位：0.10
const A_HI = 60; // 0.60
const TEXT_FIRE = 8; // 課文的設定（0.25、連續 3 次）在第 8 週觸發
const BAR_MAX = 600;

const f3 = (m) => (m / 1000).toFixed(3);
const f2 = (a) => (a / 100).toFixed(2);
const clampA = (a) => Math.min(A_HI, Math.max(A_LO, a));

// 照 decide() 把 8 週跑一遍
function simulate(alarmPct, need) {
  const alarm = alarmPct * 10;
  let streak = 0;
  const rows = WEEKS.map((x) => {
    const over = x.psi >= alarm;
    streak = over ? streak + 1 : 0;
    let dec = 'ok';
    if (over && streak >= need) dec = 'retrain';
    else if (x.psi >= WATCH) dec = 'watch';
    return { ...x, over, streak, dec };
  });
  const fireRow = rows.find((r) => r.dec === 'retrain') || null;
  const fire = fireRow ? fireRow.w : null;
  const pushers = fire ? rows.slice(fire - need, fire) : [];
  const noisy = pushers.filter((r) => r.col === 'f4').length;
  const maxStreak = Math.max(...rows.map((r) => r.streak));
  return { rows, fire, pushers, noisy, maxStreak, alarm, need };
}

const weekList = (ws) => `第 ${ws.join('、')} 週`;
const all = (ws) => (ws.length > 1 ? '都' : '');

const MISSIONS = [
  { id: 'noise', text: '重訓工單完全是沒動過的 f4 推出來的' },
  { id: 'reset', text: '第 3 週把連續次數歸零，工單因此晚開' },
  { id: 'clean', text: '比課文的第 8 週早開工單，推它的那幾週又沒有 f4' },
  { id: 'never', text: '8 週一張重訓工單都沒開' },
];

function missionText(id, res) {
  if (id === 'noise') {
    return `門檻 ${f2(res.alarm / 10)}、連續 ${res.need} 次時，第 ${res.fire} 週就開了工單，而推它的${res.need === 1 ? '那一週' : `那 ${res.need} 週`}最吵的${res.need > 1 ? '都' : ''}是從頭到尾沒碰過的 f4：這是抽樣雜訊，不是漂移。門檻低到碰得到雜訊時，連續次數太少就擋不住。`;
  }
  if (id === 'reset') {
    return `第 1、2 週已經連續超標 2 次，第 3 週的 0.086 掉回門檻下，次數歸零，要到第 ${res.fire ?? '—'} 週才重新湊滿 ${res.need} 次。連續 N 次就是這樣擋雜訊的：偶爾冒頭的雜訊，很難好幾週連著冒。`;
  }
  if (id === 'clean') {
    return `第 ${res.fire} 週就開了工單，比課文的設定早 ${TEXT_FIRE - res.fire} 週，推它的${weekList(res.pushers.map((r) => r.w))}最吵的${all(res.pushers)}是 f3。門檻高過這 8 週裡 f4 最高的 0.156，單一週超標就比較可信，連續次數可以少一點。但這只是一份 8 週的紀錄，真正的門檻要拿自己的對照組校準（第 02 節）。`;
  }
  // never
  if (res.alarm > 526) {
    return `門檻 ${f2(res.alarm / 10)} 高過第 8 週的 0.526，8 週一週都沒超標。太遲鈍的規則跟沒有監控差不多：最大 PSI 一路升到 0.526，也沒有人被叫來看。`;
  }
  return `這 8 週最多只連續超標 ${res.maxStreak} 週，湊不滿 ${res.need} 次，到第 8 週還是 watch。連續次數要得越多，工單開得越晚；要到多晚還能接受，是要先講好的取捨。`;
}

const GUESS = {
  q: '課文的設定是 alarm 0.25、連續 3 次，第 8 週才開出重訓工單。只把 alarm 降到 0.10、連續 3 次不變，第一張工單會在第幾週？',
  answer: 'w6',
  options: [
    { id: 'w3', label: '第 3 週' },
    { id: 'w6', label: '第 6 週' },
    { id: 'w8', label: '第 8 週' },
  ],
};

const Q = {
  q: '有人提議把規則改成 alarm 0.10、連續 2 次，理由是「越早動手越好」。決定之前，最該先做什麼？',
  answer: 'replay',
  options: [
    { id: 'replay', text: '先拿這 8 週紀錄套一遍，看工單開在哪週、誰推的',
      why: '對。放到上面試一次就看得到：0.10、連續 2 次會在第 2 週開工單，推它的兩週最吵的都是沒動過的 f4，是雜訊。早，不一定是對的早。' },
    { id: 'early', text: '直接接受，工單開得越早，模型變差的時間就越短',
      why: '這只看了靈敏度。把這組設定放到上面試一次：第 2 週就開工單，但那兩週最吵的都是沒動過的 f4，白開一張。' },
    { id: 'habit', text: '直接接受，0.10 是業界慣例的門檻，不必再套一次',
      why: '第 02 節說過，0.1／0.25 是起點，不是定理，要用自己的資料校準。把這組設定放到上面試一次，第 2 週就被雜訊推出工單。' },
  ],
};

const CSS = `
.rs { display: grid; gap: .85rem; line-height: 1.6; }
.rs p { margin: 0; }
.rs-box { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); min-width: 0; }
.rs-h { font-weight: 700; }
.rs-btns { display: grid; gap: .45rem; }
.rs-btns .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.rs-btns .ac-btn[aria-pressed="true"], .rs-seg .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.rs-btns .ac-btn:disabled { cursor: default; opacity: 1; }
.rs-tool { display: grid; gap: .85rem; }
.rs-tool[hidden] { display: none; }
.rs-ctl { display: grid; gap: .3rem; }
.rs-ctl + .rs-ctl { padding-top: .6rem; border-top: 1px solid var(--ac-border); }
.rs-ctl-l { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .2rem .6rem; font-weight: 600; }
.rs-ctl output { font-variant-numeric: tabular-nums; font-weight: 700; }
.rs-ctl input[type="range"] { width: 100%; min-height: 36px; accent-color: var(--ac-accent); }
.rs-nudge, .rs-seg { display: flex; flex-wrap: wrap; gap: .4rem; }
.rs-nudge .ac-btn { min-height: 40px; min-width: 60px; }
.rs-seg .ac-btn { min-height: 44px; min-width: 44px; justify-content: center; }
.rs-live { font-size: .92rem; color: var(--ac-fg-muted); }
.rs-sum { padding: .55rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); }
.rs-sum.is-bad { border-left-color: var(--ac-danger); }
.rs-sum.is-warn { border-left-color: var(--ac-warn); }
.rs-sum.is-ok { border-left-color: var(--ac-ok); }
.rs small, .rs-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.rs-weeks { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.rs-wk { display: grid; gap: .25rem; padding: .4rem .6rem; border: 1px solid var(--ac-border); border-left: 4px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); min-width: 0; }
.rs-wk.is-watch { border-left-color: var(--ac-warn); }
.rs-wk.is-retrain { border-left-color: var(--ac-danger); }
.rs-wk.is-first { border-color: var(--ac-danger); border-width: 2px 2px 2px 4px; }
.rs-top { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .6rem; align-items: baseline; }
.rs-n { font-weight: 700; }
.rs-n small { margin-left: .4rem; font-weight: 400; }
.rs-dec { font-weight: 700; }
.rs-dec.is-ok { color: var(--ac-ok); }
.rs-dec.is-watch { color: var(--ac-warn); }
.rs-dec.is-retrain { color: var(--ac-danger); }
.rs-bar { position: relative; height: .7rem; border-radius: 999px; background: var(--ac-surface); border: 1px solid var(--ac-border); }
.rs-bar i { position: absolute; inset: 0 auto 0 0; border-radius: 999px; background: var(--ac-fg-muted); }
.rs-wk.is-over .rs-bar i { background: var(--ac-danger); }
.rs-bar b { position: absolute; top: -4px; bottom: -4px; width: 3px; margin-left: -1px; background: var(--ac-fg); border-radius: 2px; }
.rs-det { font-size: .88rem; color: var(--ac-fg-muted); }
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

  const store = ctx.persist('rule', {
    default: { guess: null, q: null, done: {}, found: {} },
    version: 1,
    validate: (v) => v && typeof v === 'object'
      && (v.guess === null || GUESS.options.some((o) => o.id === v.guess))
      && (v.q === null || Q.options.some((o) => o.id === v.q))
      && v.done && typeof v.done === 'object'
      && v.found && typeof v.found === 'object',
  });
  const fresh = () => {
    const s = store.get();
    return { ...s, done: { ...s.done }, found: { ...s.found } };
  };
  let st = fresh();
  const save = () => store.set({ ...st, done: { ...st.done }, found: { ...st.found } });

  // 猜完後一開始就是先猜題的情況：alarm 0.10、連續 3 次
  const START_A = 10;
  const START_N = 3;
  let alarmPct = START_A;
  let need = START_N;

  // ── 先猜 ──
  const guessBtns = h('div', { class: 'rs-btns' });
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtnEls = shuffle(GUESS.options).map((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, g.label);
    b.addEventListener('click', () => {
      if (st.guess != null) return;
      st.guess = g.id;
      save();
      alarmPct = START_A; need = START_N;
      syncInputs();
      renderAll();
      aInput.focus();
    });
    guessBtns.append(b);
    return [g.id, b];
  });
  const guessBox = h('div', { class: 'rs-box' },
    h('p', {}, h('strong', {}, '先猜一下：'), GUESS.q),
    guessBtns, guessMsg);

  // ── 控制項 ──
  const rangeId = `rs-a-${uid}`;
  const aInput = h('input', {
    type: 'range', id: rangeId, min: String(A_LO), max: String(A_HI), step: '1', value: String(alarmPct),
    'aria-valuetext': f2(alarmPct),
  });
  const aOut = h('output', { for: rangeId }, f2(alarmPct));
  aInput.addEventListener('input', () => { alarmPct = clampA(Number(aInput.value)); update(); });
  const nudge = (d) => {
    const t = (Math.abs(d) / 100).toFixed(2);
    const b = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `alarm 門檻${d > 0 ? '加' : '減'} ${t}` }, `${d > 0 ? '+' : '−'}${t}`);
    b.addEventListener('click', () => { alarmPct = clampA(alarmPct + d); syncInputs(); update(); });
    return b;
  };
  const aLive = h('p', { class: 'rs-live', 'aria-live': 'polite' });

  const nLabelId = `rs-n-${uid}`;
  const nSeg = h('div', { class: 'rs-seg', role: 'group', 'aria-labelledby': nLabelId });
  const nBtns = [1, 2, 3, 4, 5].map((n) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', 'aria-label': `連續 ${n} 次` }, String(n));
    b.addEventListener('click', () => { need = n; update(); });
    nSeg.append(b);
    return [n, b];
  });
  const sum = h('p', { class: 'rs-sum', role: 'status' });

  const controls = h('div', { class: 'rs-box' },
    h('p', { class: 'rs-h' }, '你可以改的兩樣'),
    h('div', { class: 'rs-ctl' },
      h('label', { class: 'rs-ctl-l', for: rangeId }, h('span', {}, '① alarm 門檻：最大 PSI 到多少算超標'), aOut),
      aInput,
      h('div', { class: 'rs-nudge' }, nudge(-5), nudge(-1), nudge(1), nudge(5)),
      aLive),
    h('div', { class: 'rs-ctl' },
      h('span', { class: 'rs-ctl-l', id: nLabelId }, '② 要連續超標幾次，才開重訓工單'),
      nSeg,
      sum),
    h('small', {}, `alarm 範圍 ${f2(A_LO)}–${f2(A_HI)}，拉桿有焦點時方向鍵一次調 0.01。第 05 節的設定是 0.25、連續 3 次；watch 那一級固定在 0.10。`));

  // ── 結果 ──
  const weekList8 = h('ol', { class: 'rs-weeks', 'aria-label': '8 週逐週的判斷' });
  const flash = h('div', { class: 'rs-flash', 'aria-live': 'polite', hidden: true });
  const msList = h('ol', { class: 'rs-ms' });

  // ── 最後一小題 ──
  const qBtns = h('div', { class: 'rs-btns' });
  const qMsg = h('p', { 'aria-live': 'polite' });
  const qBtnEls = shuffle(Q.options).map((o) => {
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
      h('p', { class: 'rs-h' }, '第 05 節那 8 週，照你的規則重算'),
      weekList8, flash,
      h('p', { class: 'rs-fine' }, '這是簡化的示意，不是實測：每週的最大 PSI 和最吵的欄照抄第 05 節的表，這裡只照第 05 節的規則重算決策——超過 alarm 算超標，一週沒超標連續次數就歸零；超標而且連續次數夠了是 retrain（開工單、等人確認），否則超過 0.10 是 watch，其餘是 ok。f4 是那段模擬從頭到尾沒碰過的欄。長條畫到 0.600，直線是 alarm 門檻。')),
    h('div', { class: 'rs-box' },
      h('p', { class: 'rs-h' }, '試試看，把這四種情況都調出來'), msList),
    h('div', { class: 'rs-box' },
      h('p', {}, h('strong', {}, '最後一小題：'), Q.q), qBtns, qMsg));

  el.append(h('div', { class: 'rs' }, guessBox, tool, h('div', { class: 'rs-foot' }, foot, resetAll)));

  function syncInputs() {
    aInput.value = String(alarmPct);
  }

  function checkMissions(res) {
    const hit = [];
    if (res.fire && res.noisy === res.need) hit.push('noise');
    if (res.rows[1].streak >= 2 && res.need >= 3) hit.push('reset');
    if (res.fire && res.fire < TEXT_FIRE && res.noisy === 0) hit.push('clean');
    if (!res.fire) hit.push('never');
    const news = hit.filter((id) => !st.done[id]);
    news.forEach((id) => {
      st.done[id] = true;
      st.found[id] = missionText(id, res);
    });
    if (news.length) {
      save();
      flash.hidden = false;
      flash.replaceChildren(...news.map((id) => {
        const m = MISSIONS.find((x) => x.id === id);
        return h('span', {}, `調出來了：${m.text}。${st.found[id]}`);
      }));
    }
  }

  function update() {
    flash.hidden = true;
    checkMissions(simulate(alarmPct, need));
    renderAll();
  }

  resetAll.addEventListener('click', () => {
    store.reset();
    st = fresh();
    alarmPct = START_A; need = START_N;
    syncInputs();
    flash.hidden = true;
    renderAll();
    guessBtnEls[0][1].focus();
  });

  const pct = (v) => `${((Math.min(v, BAR_MAX) / BAR_MAX) * 100).toFixed(1)}%`;

  function weekEl(r, res) {
    const first = r.w === res.fire;
    const decText = { ok: 'ok', watch: 'watch', retrain: first ? 'retrain：開工單' : 'retrain' }[r.dec];
    return h('li', { class: `rs-wk is-${r.dec}${r.over ? ' is-over' : ''}${first ? ' is-first' : ''}` },
      h('div', { class: 'rs-top' },
        h('span', { class: 'rs-n' }, `第 ${r.w} 週`, h('small', {}, `最大 PSI ${f3(r.psi)}，最吵 ${r.col}`)),
        h('span', { class: `rs-dec is-${r.dec}` }, decText)),
      h('div', { class: 'rs-bar', 'aria-hidden': 'true' },
        h('i', { style: `width:${pct(r.psi)}` }), h('b', { style: `left:${pct(res.alarm)}` })),
      h('p', { class: 'rs-det' },
        `${r.over ? `≥ ${f2(alarmPct)}，超標` : `< ${f2(alarmPct)}，沒超標`}；連續超標 ${r.streak} 次${r.col === 'f4' ? '；最吵的是沒動過的 f4（雜訊）' : ''}`));
  }

  function summary(res) {
    if (!res.fire) {
      if (res.alarm > 526) return ['bad', `8 週都沒開重訓工單：門檻 ${f2(alarmPct)} 高過最嚴重的第 8 週（0.526），一週都沒超標。`];
      return ['bad', `8 週都沒開重訓工單：最多只連續超標 ${res.maxStreak} 次，湊不滿 ${need} 次。`];
    }
    const diff = TEXT_FIRE - res.fire;
    const vs = diff > 0 ? `比課文的設定早 ${diff} 週` : (diff === 0 ? '跟課文的設定同一週' : `比課文的設定晚 ${-diff} 週`);
    const who = res.pushers.map((r) => r.w);
    let tail;
    let tone;
    if (res.noisy === need) {
      tone = 'bad';
      tail = `推它的${weekList(who)}最吵的${all(who)}是沒動過的 f4：這張工單是雜訊開的。`;
    } else if (res.noisy > 0) {
      tone = 'warn';
      tail = `推它的${weekList(who)}裡，有 ${res.noisy} 週最吵的是沒動過的 f4，雜訊混在裡面。`;
    } else {
      tone = 'ok';
      tail = `推它的${weekList(who)}最吵的${all(who)}是 f3，沒有 f4。`;
    }
    return [tone, `第 ${res.fire} 週開出第一張重訓工單（${vs}）。${tail}`];
  }

  function renderAll() {
    for (const [id, b] of guessBtnEls) {
      b.setAttribute('aria-pressed', String(st.guess === id));
      b.disabled = st.guess != null;
    }
    if (st.guess == null) {
      guessMsg.textContent = '猜完會打開下面的模擬，一開始就是這一題的設定。';
    } else {
      const right = st.guess === GUESS.answer;
      guessMsg.textContent = `${right ? '猜對了' : '跟結果不一樣'}：下面一開始就是這個設定，答案是第 6 週。看第 3 週那一列：0.086 掉回門檻下，連續次數歸零。接著自己拉門檻、換連續次數，看工單什麼時候翻到別週。`;
    }
    tool.hidden = st.guess == null;

    aOut.textContent = f2(alarmPct);
    aInput.setAttribute('aria-valuetext', f2(alarmPct));
    for (const [n, b] of nBtns) b.setAttribute('aria-pressed', String(need === n));

    const res = simulate(alarmPct, need);
    const overWeeks = res.rows.filter((r) => r.over).map((r) => r.w);
    aLive.textContent = overWeeks.length
      ? `門檻 ${f2(alarmPct)}：8 週裡有 ${overWeeks.length} 週超標（${weekList(overWeeks)}）。`
      : `門檻 ${f2(alarmPct)}：8 週裡沒有一週超標。`;
    const [tone, text] = summary(res);
    sum.className = `rs-sum is-${tone}`;
    sum.textContent = text;

    weekList8.replaceChildren(...res.rows.map((r) => weekEl(r, res)));

    msList.replaceChildren(...MISSIONS.map((m) => {
      const done = !!st.done[m.id];
      return h('li', { class: done ? 'is-done' : '' },
        h('span', { class: 'rs-mk' }, done ? '✓ 調出來了' : '還沒調出來'),
        m.text,
        done && st.found[m.id] ? h('p', {}, st.found[m.id]) : null);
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
