// 第 08 節：重訓規則模擬。讀者拉 alarm 門檻、選「連續幾次」，畫面照第 05 節的 decide() 把那 8 週重算一遍：
// 每週是 ok／watch／retrain、連續超標幾次、第幾週開出第一張重訓工單，以及推它的那幾週最吵的是哪一欄。
// 數字只用課文第 05 節的表：8 週的最大 PSI 與最吵的欄（第 4、5 週表上併成一列，這裡拆開）。
// 規則只用課文第 05 節：
//   - 最大 PSI ≥ alarm 算超標；連續超標的週數一週沒超標就歸零（表上的「連續超標」欄）。
//   - 超標而且連續次數 ≥ 要求的次數 → retrain；否則 ≥ watch（0.10，固定）→ watch；否則 ok。
//   - f4 是那段模擬從頭到尾沒碰過的欄，它最吵的那一週是抽樣雜訊（課文第 05 節表下那段）。
// alarm 的下限是 0.10（watch 那一級），上限 0.60；比較時都換成千分位整數，避免浮點誤差。
// 一載入就能操作，起點是第 05 節的設定（0.25、連續 3 次）。猜題可以跳過；讀者把設定調到題目那一組（0.10、連續 3 次）才對答案。
// 還沒猜就真的改了設定（skipped），猜測就鎖住：動過控制項就可能已經看到答案。
// 改過設定之後按「全部重來」（retry），之後的重猜只標明是看過答案的重答，不說一樣不一樣；小題看過答案後重來（qRetry）也一樣。
// 這兩個標記存在瀏覽器裡，「全部重來」不清掉。
// 任務只在「設定真的變了」之後判定（重點同一顆按鈕、到頂再按加減都不算）；起點不符合任何一項任務。
// 畫面上的每一句都由目前的設定算出；任務清單只記「調出來過」，帶數字的說明只在目前設定符合時顯示。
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
const F4_MAX = Math.max(...WEEKS.filter((x) => x.col === 'f4').map((x) => x.psi)); // 156
const A_LO = 10; // 百分位：0.10
const A_HI = 60; // 0.60
const START_A = 25; // 第 05 節的設定
const START_N = 3;
const GUESS_A = 10; // 猜題的設定
const GUESS_N = 3;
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
  return { rows, fire, pushers, noisy, maxStreak, alarm, alarmPct, need };
}

const TEXT = simulate(START_A, START_N); // 第 05 節的設定：第 8 週
const TEXT_FIRE = TEXT.fire;

const weekList = (ws) => `第 ${ws.join('、')} 週`;
const all = (ws) => (ws.length > 1 ? '都' : '');
const span = (n) => (n === 1 ? '那一週' : `那 ${n} 週`);
const vsText = (fire) => {
  const d = TEXT_FIRE - fire;
  if (d > 0) return `比第 05 節的設定早 ${d} 週`;
  if (d === 0) return '跟第 05 節的設定同一週';
  return `比第 05 節的設定晚 ${-d} 週`;
};

const MISSIONS = [
  { id: 'noise', text: '讓重訓工單完全由沒動過的 f4 推出來',
    general: '門檻低到碰得到雜訊、連續次數又少時，工單會被從頭到尾沒動過的 f4 推出來。',
    test: (r) => !!r.fire && r.noisy === r.need },
  { id: 'reset', text: '讓第 3 週把連續次數歸零，工單因此晚開',
    general: '一週沒超標，連續次數就歸零；偶爾冒頭的雜訊很難好幾週連著冒，工單就跟著晚開。',
    test: (r) => r.rows[1].streak >= 2 && !r.rows[2].over && r.need >= 3 && !!r.fire },
  { id: 'clean', text: '比第 8 週早開工單，推它的那幾週又沒有 f4',
    general: '有設定能比第 8 週早開工單、推它的又都是 f3；但那只是這一份 8 週紀錄，門檻仍要用自己的對照組校準（第 02 節）。',
    test: (r) => !!r.fire && r.fire < TEXT_FIRE && r.noisy === 0 },
  { id: 'never', text: '讓 8 週一張重訓工單都沒開',
    general: '門檻太高或連續次數要得太多，8 週都不開工單，最大 PSI 一路升到 0.526 也沒人被叫來看。',
    test: (r) => !r.fire },
];

// 目前設定符合這項任務時，帶數字的說明（全部從 r 算）
function missionNow(id, r) {
  const who = r.pushers.map((x) => x.w);
  if (id === 'noise') {
    return `現在是門檻 ${f2(r.alarmPct)}、連續 ${r.need} 次：第 ${r.fire} 週就開工單，推它的${span(r.need)}（${weekList(who)}）最吵的${all(who)}是沒動過的 f4。這是抽樣雜訊，不是漂移。`;
  }
  if (id === 'reset') {
    return `現在是門檻 ${f2(r.alarmPct)}、連續 ${r.need} 次：第 1、2 週已連續超標 2 次，第 3 週的 0.086 沒到門檻，次數歸零，要到第 ${r.fire} 週才重新湊滿 ${r.need} 次。`;
  }
  if (id === 'clean') {
    const why = r.alarm > F4_MAX
      ? `門檻 ${f2(r.alarmPct)} 高過這 8 週裡 f4 最高的 ${f3(F4_MAX)}，f4 一週都沒超標。`
      : `f4 有超標的週，但湊不進推工單的那 ${r.need} 週。`;
    return `現在是門檻 ${f2(r.alarmPct)}、連續 ${r.need} 次：第 ${r.fire} 週開工單，${vsText(r.fire)}，推它的${weekList(who)}最吵的${all(who)}是 f3。${why}`;
  }
  if (r.alarm > WEEKS[7].psi) {
    return `現在門檻 ${f2(r.alarmPct)} 高過第 8 週的 0.526，8 週一週都沒超標。`;
  }
  return `現在是門檻 ${f2(r.alarmPct)}、連續 ${r.need} 次：這 8 週最多只連續超標 ${r.maxStreak} 次，湊不滿 ${r.need} 次。`;
}

const GUESS = {
  q: `第 05 節的設定是 alarm 0.25、連續 3 次，第 ${TEXT_FIRE} 週才開出重訓工單。只把 alarm 降到 0.10、連續 3 次不變，第一張工單會在第幾週？`,
  options: [
    { id: 3, label: '第 3 週' },
    { id: 6, label: '第 6 週' },
    { id: 8, label: '第 8 週' },
  ],
};

const Q_A = 10; // 小題的設定
const Q_N = 2;
const Q = {
  q: '有人提議把規則改成 alarm 0.10、連續 2 次，理由是「越早動手越好」。把這組設定放到上面套一遍，哪一句符合畫面上的結果？',
  answer: 'noise',
  options: [
    { id: 'noise', text: '第 2 週就開工單，推它的兩週最吵的都是 f4' },
    { id: 'f3', text: '第 2 週就開工單，推它的兩週最吵的都是 f3',
      hint: '把上面調成 0.10、連續 2 次，看開工單的是第幾週，再看推它的那幾週每一列寫的「最吵」是哪一欄。' },
    { id: 'w6', text: '第 6 週才開工單，比第 05 節的設定早兩週',
      hint: '把門檻拉到 0.10、連續次數選 2，看加了粗框、寫著「retrain：開工單」的是第幾週。' },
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
.rs-ctl { display: grid; gap: .3rem; }
.rs-ctl + .rs-ctl { padding-top: .6rem; border-top: 1px solid var(--ac-border); }
.rs-ctl-l { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .2rem .6rem; font-weight: 600; }
.rs-ctl output { font-variant-numeric: tabular-nums; font-weight: 700; }
.rs-ctl input[type="range"] { width: 100%; min-height: 44px; margin: 0; accent-color: var(--ac-accent); }
.rs-nudge, .rs-seg { display: flex; flex-wrap: wrap; gap: .4rem; }
.rs-nudge .ac-btn { min-height: 44px; min-width: 60px; justify-content: center; }
.rs-seg .ac-btn { min-height: 44px; min-width: 44px; justify-content: center; }
.rs-live { padding: .45rem .65rem; border-left: 4px solid var(--ac-border-strong); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); font-size: .94rem; }
.rs-live.is-bad { border-left-color: var(--ac-danger); }
.rs-live.is-warn { border-left-color: var(--ac-warn); }
.rs-live.is-ok { border-left-color: var(--ac-ok); }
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
.rs-ms { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.rs-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.rs-ms li.is-done { border-color: var(--ac-ok); }
.rs-ms li.is-now { border-width: 2px; }
.rs-mk { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.rs-ms li.is-done .rs-mk { color: var(--ac-ok); }
.rs-ms li p { margin-top: .3rem; font-size: .92rem; }
.rs-qmsg:empty { display: none; }
.rs-foot { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem; }
.rs-foot .ac-btn { min-height: 44px; }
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
    default: { guess: null, q: null, qTries: 0, qDone: false, done: {}, skipped: false, moved: false, retry: false, qRetry: false },
    version: 3,
    validate: (v) => v && typeof v === 'object'
      && (v.guess === null || GUESS.options.some((o) => o.id === v.guess))
      && (v.q === null || Q.options.some((o) => o.id === v.q))
      && Number.isInteger(v.qTries) && typeof v.qDone === 'boolean'
      && v.done && typeof v.done === 'object'
      && ['skipped', 'moved', 'retry', 'qRetry'].every((k) => typeof v[k] === 'boolean'),
  });
  const fresh = () => {
    const s = store.get();
    return { ...s, done: { ...s.done } };
  };
  let st = fresh();
  const save = () => store.set({ ...st, done: { ...st.done } });

  // 設定不存：每次載入都從第 05 節的設定開始
  let alarmPct = START_A;
  let need = START_N;
  let edgeNote = ''; // 到頂／到底再按加減時的說明，下一次真的改動就清掉
  let lastChange = ''; // 剛才改了什麼（控制項正下方那一行的開頭）

  // ── 先猜（可以跳過） ──
  const guessBtns = h('div', { class: 'rs-btns' });
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtnEls = shuffle(GUESS.options).map((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, g.label);
    b.addEventListener('click', () => {
      if (st.guess != null || st.skipped) return;
      st.guess = g.id;
      save();
      renderAll();
    });
    guessBtns.append(b);
    return [g.id, b];
  });
  const guessBox = h('div', { class: 'rs-box' },
    h('p', {}, h('strong', {}, '先猜一下（可以跳過）：'), GUESS.q),
    guessBtns, guessMsg);

  // ── 控制項 ──
  const rangeId = `rs-a-${uid}`;
  const aInput = h('input', {
    type: 'range', id: rangeId, min: String(A_LO), max: String(A_HI), step: '1', value: String(alarmPct),
    'aria-valuetext': f2(alarmPct),
  });
  const aOut = h('output', { for: rangeId }, f2(alarmPct));
  aInput.addEventListener('input', () => setState(clampA(Number(aInput.value)), need, 'alarm'));
  const nudge = (d) => {
    const t = (Math.abs(d) / 100).toFixed(2);
    const b = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `alarm 門檻${d > 0 ? '加' : '減'} ${t}` }, `${d > 0 ? '+' : '−'}${t}`);
    b.addEventListener('click', () => {
      const next = clampA(alarmPct + d);
      if (next === alarmPct) {
        edgeNote = d > 0 ? `已經是最高的 ${f2(A_HI)}，門檻沒變。` : `已經是最低的 ${f2(A_LO)}，門檻沒變。`;
        renderAll();
        return;
      }
      setState(next, need, 'alarm');
    });
    return b;
  };
  const aLive = h('p', { class: 'rs-live', 'aria-live': 'polite' });

  const nLabelId = `rs-n-${uid}`;
  const nSeg = h('div', { class: 'rs-seg', role: 'group', 'aria-labelledby': nLabelId });
  const nBtns = [1, 2, 3, 4, 5].map((n) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', 'aria-label': `連續 ${n} 次` }, String(n));
    b.addEventListener('click', () => setState(alarmPct, n, 'need'));
    nSeg.append(b);
    return [n, b];
  });
  const sum = h('p', { class: 'rs-live', role: 'status' });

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
    h('small', {}, `一開始是第 05 節的設定：0.25、連續 3 次。alarm 範圍 ${f2(A_LO)}–${f2(A_HI)}，拉桿有焦點時方向鍵一次調 0.01；watch 那一級固定在 0.10。`));

  // ── 結果 ──
  const weekList8 = h('ol', { class: 'rs-weeks', 'aria-label': '8 週逐週的判斷' });
  const msList = h('ol', { class: 'rs-ms' });

  // ── 最後一小題 ──
  const qBtns = h('div', { class: 'rs-btns' });
  const qMsg = h('p', { class: 'rs-qmsg', 'aria-live': 'polite' });
  const qShow = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', hidden: true }, '看答案');
  const qBtnEls = shuffle(Q.options).map((o) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, o.text);
    b.addEventListener('click', () => {
      if (st.qDone) return;
      st.q = o.id;
      if (o.id === Q.answer) st.qDone = true;
      else {
        st.qTries += 1;
        if (st.qTries >= 2) st.qDone = true;
      }
      save();
      renderAll();
    });
    qBtns.append(b);
    return [o.id, b];
  });
  qShow.addEventListener('click', () => { st.qDone = true; save(); renderAll(); });

  const resetAll = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const foot = h('small', {});

  el.append(h('div', { class: 'rs' },
    guessBox,
    controls,
    h('div', { class: 'rs-box' },
      h('p', { class: 'rs-h' }, '第 05 節那 8 週，照你的規則重算'),
      weekList8,
      h('p', { class: 'rs-fine' }, '這是簡化的示意，不是實測：每週的最大 PSI 和最吵的欄照抄第 05 節的表，這裡只照第 05 節的規則重算決策——最大 PSI 達到 alarm 就算超標，一週沒超標連續次數就歸零；超標而且連續次數夠了是 retrain（開工單、等人確認），否則達到 0.10 是 watch，其餘是 ok。f4 是那段模擬從頭到尾沒碰過的欄。長條畫到 0.600，直線是 alarm 門檻。')),
    h('div', { class: 'rs-box' },
      h('p', { class: 'rs-h' }, '試試看，把這四種情況都調出來'), msList),
    h('div', { class: 'rs-box' },
      h('p', {}, h('strong', {}, '最後一小題：'), Q.q), qBtns, qMsg, h('div', {}, qShow)),
    h('div', { class: 'rs-foot' }, foot, resetAll)));

  // 只有設定真的變了才重算任務；重點同一顆按鈕不算改動
  function setState(a, n, what) {
    const changed = a !== alarmPct || n !== need;
    const prevA = alarmPct;
    const prevN = need;
    alarmPct = a;
    need = n;
    edgeNote = '';
    if (!changed) {
      lastChange = what === 'need' ? `本來就是連續 ${n} 次，設定沒變。` : '';
      renderAll();
      return;
    }
    if (what === 'alarm') lastChange = `門檻 ${f2(prevA)} → ${f2(a)}。`;
    else lastChange = `連續次數 ${prevN} → ${n}。`;
    st.moved = true;
    if (st.guess == null) st.skipped = true; // 沒猜就動手：猜測鎖住
    const res = simulate(alarmPct, need);
    let news = false;
    for (const m of MISSIONS) {
      if (!st.done[m.id] && m.test(res)) { st.done[m.id] = true; news = true; }
    }
    save();
    renderAll();
  }

  resetAll.addEventListener('click', () => {
    // 改過設定就可能看過答案；小題亮過解說就看過答案。這兩件事重來之後還記著。
    const retry = st.retry || st.moved;
    const qRetry = st.qRetry || st.qDone;
    store.reset();
    st = { ...fresh(), retry, qRetry };
    save();
    alarmPct = START_A; need = START_N;
    edgeNote = ''; lastChange = '';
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
        `${r.over ? `≥ ${f2(res.alarmPct)}，超標` : `< ${f2(res.alarmPct)}，沒超標`}；連續超標 ${r.streak} 次${r.col === 'f4' ? '；最吵的是沒動過的 f4（雜訊）' : ''}`));
  }

  function summary(res) {
    if (!res.fire) {
      if (res.alarm > WEEKS[7].psi) return ['bad', `8 週都沒開重訓工單：門檻 ${f2(res.alarmPct)} 高過最嚴重的第 8 週（0.526），一週都沒超標。`];
      return ['bad', `8 週都沒開重訓工單：最多只連續超標 ${res.maxStreak} 次，湊不滿 ${res.need} 次。`];
    }
    const who = res.pushers.map((r) => r.w);
    let tail;
    let tone;
    if (res.noisy === res.need) {
      tone = 'bad';
      tail = `推它的${weekList(who)}最吵的${all(who)}是沒動過的 f4：這張工單是雜訊開的。`;
    } else if (res.noisy > 0) {
      tone = 'warn';
      tail = `推它的${weekList(who)}裡，有 ${res.noisy} 週最吵的是沒動過的 f4，雜訊混在裡面。`;
    } else {
      tone = 'ok';
      tail = `推它的${weekList(who)}最吵的${all(who)}是 f3，沒有 f4。`;
    }
    return [tone, `第 ${res.fire} 週開出第一張重訓工單（${vsText(res.fire)}）。${tail}`];
  }

  // 拉桿正下方那一行的整體結論（手機上不用捲到 ② 下面就看得到）；跟 summary() 同一套判斷
  function overallShort(res) {
    if (!res.fire) return '8 週都沒開重訓工單。';
    const when = `第 ${res.fire} 週開工單（${vsText(res.fire)}）`;
    if (res.noisy === res.need) return `${when}，是沒動過的 f4 雜訊推出來的。`;
    if (res.noisy > 0) return `${when}，推它的週裡混了 f4 雜訊。`;
    return `${when}，推它的都是 f3。`;
  }

  function guessText(res) {
    const atGuess = alarmPct === GUESS_A && need === GUESS_N;
    const todo = [];
    if (alarmPct !== GUESS_A) todo.push(`把 alarm 拉到 ${f2(GUESS_A)}`);
    if (need !== GUESS_N) todo.push(`連續次數選 ${GUESS_N}`);
    const how = `${todo.join('、')}，就能對答案。`;
    const fireText = res.fire ? `第 ${res.fire} 週開出第一張工單` : '8 週都沒開工單';
    if (st.guess == null) {
      if (st.skipped) {
        if (atGuess) return `你直接動手了，這一題沒有先猜。現在就是這一題的設定：${fireText}。看第 3 週那一列：0.086 沒到門檻，連續次數歸零。`;
        return `你直接動手了，這一題沒有先猜。想看這一題的答案：${todo.join('、')}。`;
      }
      const pre = st.retry ? '你按過「全部重來」，之前已經動手看過結果；這次重猜只是重新來一次，不算猜對猜錯。' : '';
      return `${pre}選一個，或直接動下面的控制項（動了之後就不能再猜）。`;
    }
    const mine = GUESS.options.find((o) => o.id === st.guess).label;
    const note = st.retry ? '（這是看過答案之後的重答，不算數）' : '';
    if (!atGuess) return `你猜的是「${mine}」${note}。現在是 ${f2(alarmPct)}、連續 ${need} 次，還不是題目的設定；${how}`;
    const verdict = st.retry ? '' : `，跟你猜的${res.fire === st.guess ? '一樣' : '不一樣'}`;
    return `你猜的是「${mine}」${note}。現在是 ${f2(GUESS_A)}、連續 ${GUESS_N} 次：${fireText}${verdict}。看第 3 週那一列：0.086 沒到門檻，連續次數歸零，要重新湊。接著自己拉門檻、換連續次數，看工單什麼時候翻到別週。`;
  }

  function qText() {
    if (st.q == null && !st.qDone) return '';
    const qr = simulate(Q_A, Q_N);
    const who = qr.pushers.map((r) => r.w);
    const right = `正確的是「${Q.options.find((o) => o.id === Q.answer).text}」。`;
    const explain = `把門檻拉到 ${f2(Q_A)}、連續次數選 ${Q_N}，第 ${qr.fire} 週那一列寫「retrain：開工單」，${weekList(who)}最吵的都是沒動過的 f4，總結寫「這張工單是雜訊開的」。早，不一定是對的早：改規則之前，先拿這份紀錄套一遍，看工單開在哪週、是誰推的。`;
    const note = st.qRetry ? '（你按過「全部重來」，這是看過答案之後的重答，不算數。）' : '';
    if (st.q === Q.answer) return `${st.qRetry ? '答案就是這個。' : '對。'}${note}${explain}`;
    if (st.qDone) return `${st.q ? '還不對。' : ''}${note}${right}${explain}`;
    const o = Q.options.find((x) => x.id === st.q);
    return `還不對。${note}${o.hint}再選一次。`;
  }

  function renderAll() {
    const res = simulate(alarmPct, need);

    for (const [id, b] of guessBtnEls) {
      b.setAttribute('aria-pressed', String(st.guess === id));
      b.disabled = st.guess != null || st.skipped;
    }
    guessMsg.textContent = guessText(res);

    aInput.value = String(alarmPct);
    aOut.textContent = f2(alarmPct);
    aInput.setAttribute('aria-valuetext', f2(alarmPct));
    for (const [n, b] of nBtns) b.setAttribute('aria-pressed', String(need === n));

    const overWeeks = res.rows.filter((r) => r.over).map((r) => r.w);
    const overText = overWeeks.length
      ? `8 週裡有 ${overWeeks.length} 週超標（${weekList(overWeeks)}）。`
      : '8 週裡沒有一週超標。';
    aLive.textContent = `${edgeNote || (lastChange.startsWith('門檻') ? lastChange : '')}門檻 ${f2(alarmPct)}：${overText}整體：${overallShort(res)}`;
    const [tone, text] = summary(res);
    sum.className = `rs-live is-${tone}`;
    sum.textContent = `${lastChange.startsWith('門檻') ? '' : lastChange}${text}`;

    weekList8.replaceChildren(...res.rows.map((r) => weekEl(r, res)));

    msList.replaceChildren(...MISSIONS.map((m) => {
      const done = !!st.done[m.id];
      const now = done && m.test(res);
      let detail = null;
      if (now) detail = h('p', {}, `${missionNow(m.id, res)}${m.general}`);
      else if (done) detail = h('p', {}, `${m.general}（你調出來過；現在的設定不是這一種。）`);
      return h('li', { class: `${done ? 'is-done' : ''}${now ? ' is-now' : ''}` },
        h('span', { class: 'rs-mk' }, now ? '✓ 就是現在這組' : (done ? '✓ 調出來過' : '還沒調出來')),
        m.text,
        detail);
    }));

    for (const [id, b] of qBtnEls) {
      b.setAttribute('aria-pressed', String(st.q === id));
      b.disabled = st.qDone;
    }
    qMsg.textContent = qText();
    qShow.hidden = st.qDone || st.q == null || st.q === Q.answer;

    const n = MISSIONS.filter((m) => st.done[m.id]).length;
    foot.textContent = `四種情況已調出 ${n} 種。`;
  }

  renderAll();
}
