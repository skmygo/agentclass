// 第 09 節：四次執行重播。讀者拉品質閘的絕對門檻、開關「上線後有沒有補記評估分數」，
// 畫面照第 04、05 節的規則把第 06 節那四次重算一遍：每次過不過、擋在哪一道、線上最後是哪一版。
// 數字只用課文：四次的 AUC 0.9684、0.9508、0.9698、0.8641（第 06 節 notebook 實測），門檻預設 0.95（第 04 節）。
// 規則只用課文的三條：
//   1. AUC 要不低於絕對門檻，而且不低於閘門讀到的現任分數，才通過（第 04 節）；Registry 空的時候讀到 0.0（第 04 節的 except）。
//   2. 上線資產沒補記評估分數時，閘門讀到的現任分數一律是 0.0，相對門檻形同虛設（第 05 節）。
//   3. 沒通過時上線資產不執行、這次執行標成失敗，線上維持原來那版（第 04、06 節）。
// 每次的 AUC 不受門檻影響（訓練與評估都在閘門之前），所以重算只動閘門的判斷；這點畫面上也說明是簡化的示意。
// 舊的 widgets/pipeline-judge.js（三題選擇題）已刪除；它的 ctx.persist('judge') 存檔不再使用。
// 結論、任務說明、回饋一律從目前狀態算；任務只在讀者動了控制項、畫面「從不是變成是」時打勾；狀態不存檔。
// 改數字或文字時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const RUNS = [
  { name: 'run 1', setting: 'rf depth 8', auc: 9684 },
  { name: 'run 2', setting: 'logreg', auc: 9508 },
  { name: 'run 3', setting: 'rf depth 16', auc: 9698 },
  { name: 'run 4', setting: 'depth 16 ＋ 資料漂移', auc: 8641 },
];
// 門檻用千分位（拉桿一格 0.001），AUC 用萬分位，比較時都換成萬分位的整數，避免浮點誤差。
const MIN_LO = 850;
const MIN_HI = 990;
const MIN_START = 950;
const BAR_LO = 8500;
const BAR_HI = 9900;

const f4 = (n) => (n / 10000).toFixed(4);
const f3 = (m) => (m / 1000).toFixed(3);
const clamp = (m) => Math.min(MIN_HI, Math.max(MIN_LO, m));

// 照課文的規則把四次跑一遍
function replay(min, logged) {
  const minX = min * 10;
  let champ = null;
  let ver = 0;
  const rows = RUNS.map((r) => {
    const before = champ;
    const read = before && logged ? before.auc : 0;
    const absOk = r.auc >= minX;
    const relOk = r.auc >= read;
    const pass = absOk && relOk;
    if (pass) { ver += 1; champ = { ...r, ver }; }
    return { ...r, before, read, absOk, relOk, pass, after: champ, worse: pass && before && r.auc < before.auc };
  });
  return { rows, final: champ, promoted: ver };
}

// 任務的說明一律用「完成當下」的狀態算，不照預設的 0.95 寫死。
const runWord = (rows) => rows.map((r) => r.name).join('、');
const MISSIONS = [
  { id: 'nolog', text: '一個比現任差的模型，把現任換掉了',
    hit: (res) => res.rows.some((r) => r.worse),
    found: (res, min) => {
      const worse = res.rows.filter((r) => r.worse);
      const each = worse.map((r) => `${r.name} 的 ${f4(r.auc)} 過得了 ${f3(min)} 的絕對門檻，就把 ${f4(r.before.auc)} 的 v${r.before.ver} 換掉`).join('；');
      return `沒補記時，閘門讀到的現任分數一律是 0.0，相對門檻形同虛設。${each}，${worse.length > 1 ? '這幾次' : '這次'}執行是成功的，沒有紅字。要翻回來：把補記打開。`;
    } },
  { id: 'relonly', text: '絕對門檻低到擋不住資料漂移，run 4 卻還是被擋下',
    hit: (res) => !res.rows[3].pass && res.rows[3].absOk,
    found: (res, min) => {
      const r4 = res.rows[3];
      return `絕對門檻 ${f3(min)} 擋不住 run 4 的 ${f4(r4.auc)}；但有補記，閘門拿它跟現任 v${r4.before.ver}（${r4.before.name}）的 ${f4(r4.read)} 比，相對門檻就把它擋下了。兩道門檻各守一邊：絕對門檻管「夠不夠好」，相對門檻管「有沒有比線上那版差」。`;
    } },
  { id: 'drift', text: '資料漂移的 run 4 上線了',
    hit: (res) => res.rows[3].pass,
    found: (res, min) => {
      const ok = res.rows.filter((r) => r.pass);
      const all = ok.length === res.rows.length ? '四次執行全部成功' : `成功的是 ${runWord(ok)}`;
      return `兩道門檻同時失守：絕對門檻 ${f3(min)} 比 run 4 的 ${f4(res.rows[3].auc)} 低，又沒補記，相對門檻等於不存在。AUC ${f4(res.rows[3].auc)} 的模型成了線上那一版，${all}。把任何一道補回來，它就被擋下。`;
    } },
  { id: 'allblock', text: '四次全部被擋，Registry 一直是空的',
    hit: (res) => res.promoted === 0,
    found: (res, min) => `門檻 ${f3(min)} 高過最好的 run 3（${f4(RUNS[2].auc)}），四次都過不了。閘門照規則做事，每次都標成失敗、該叫的人會被叫；只是一直沒有模型上線。門檻是有後果的決策，調之前先把過去幾次放到新門檻下重看一遍。` },
];

// 最後一小題。解說照「門檻 0.950 時把補記開關切一下」畫面上實際出現的字寫。
const Q = {
  q: '你請人把上線資產補上「補記評估分數」這一步。交回來時，哪一種做法最能確認它真的有效？',
  answer: 'run2',
  hint: '還不對。想一想：這一組不管有沒有補記，結果會不會不一樣？把門檻放在 0.950，再把上面的補記開關切一下，看那一次是通過還是擋下有沒有跟著變。',
  options: [
    { id: 'run2', text: '把 run 2 那組接在 run 1 後面跑，看它有沒有被擋',
      why: '門檻 0.950 時把補記開關切一下就看得到：沒補記，run 2 寫「通過 → 晉升 v2」、旁邊標「比前一版（0.9684）差」；有補記，它寫「輸給現任 → 擋」。只有這種「過了絕對門檻、但比現任差」的模型，才分得出有沒有補記。' },
    { id: 'run1', text: '跑 run 1 那組，看它有沒有順利上線、沒有紅字',
      why: 'run 1 是第一次上線，Registry 空的，閘門讀到的現任分數本來就是 0.0。只要過得了絕對門檻，有沒有補記它都寫「通過 → 成為 v1」，看不出差別。' },
    { id: 'run4', text: '跑 run 4 那組（資料漂移），看它有沒有被擋',
      why: '門檻 0.950 時，run 4 的 0.8641 連絕對門檻都過不了：沒補記寫「低於絕對門檻 → 擋」，有補記寫「兩道都沒過 → 擋」。兩種都被擋，分不出補記有沒有作用。' },
  ],
};

const CSS = `
.gr { display: grid; gap: .85rem; line-height: 1.6; }
.gr p { margin: 0; }
.gr-box { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); min-width: 0; }
.gr-h { font-weight: 700; }
.gr-btns { display: grid; gap: .45rem; }
.gr-btns .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.gr-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.gr-btns .ac-btn:disabled { cursor: default; opacity: 1; }
.gr-tool { display: grid; gap: .85rem; }
.gr-tool[hidden] { display: none; }
.gr-ctl { display: grid; gap: .3rem; }
.gr-ctl-l { font-weight: 600; }
.gr-range label { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .2rem .6rem; font-weight: 600; }
.gr-range output { font-variant-numeric: tabular-nums; font-weight: 700; }
.gr-range input { width: 100%; min-height: 44px; accent-color: var(--ac-accent); }
.gr-nudge { display: flex; flex-wrap: wrap; gap: .4rem; }
.gr-nudge .ac-btn { min-height: 44px; min-width: 60px; }
.gr-live { margin: 0; padding: .4rem .6rem; border-left: 3px solid var(--ac-accent); background: var(--ac-bg); font-size: .92rem; overflow-wrap: anywhere; }
.gr .ac-btn--sm { min-height: 44px; }
.gr [hidden] { display: none !important; }
.gr-sw { display: flex; align-items: center; gap: .6rem; min-height: 44px; padding: .2rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); cursor: pointer; font-weight: 600; }
.gr-sw input { width: 1.3rem; height: 1.3rem; accent-color: var(--ac-accent); flex: none; }
.gr small, .gr-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.gr-list { display: grid; gap: .5rem; margin: 0; padding: 0; list-style: none; }
.gr-run { display: grid; gap: .3rem; padding: .5rem .65rem; border: 1px solid var(--ac-border); border-left: 4px solid var(--ac-ok); border-radius: var(--ac-radius-sm); background: var(--ac-bg); min-width: 0; }
.gr-run.is-block { border-left-color: var(--ac-danger); }
.gr-top { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .6rem; align-items: baseline; }
.gr-name { font-weight: 700; overflow-wrap: anywhere; }
.gr-name small { margin-left: .35rem; font-weight: 400; }
.gr-st { font-weight: 700; }
.gr-st.is-ok { color: var(--ac-ok); }
.gr-st.is-bad { color: var(--ac-danger); }
.gr-bar { position: relative; height: .7rem; border-radius: 999px; background: var(--ac-surface); border: 1px solid var(--ac-border); }
.gr-bar i { position: absolute; inset: 0 auto 0 0; border-radius: 999px; background: var(--ac-ok); }
.gr-run.is-block .gr-bar i { background: var(--ac-danger); }
.gr-bar b { position: absolute; top: -4px; bottom: -4px; width: 3px; margin-left: -1px; background: var(--ac-fg); border-radius: 2px; }
.gr-chk { display: flex; flex-wrap: wrap; gap: .3rem .5rem; margin: 0; padding: 0; list-style: none; font-size: .9rem; }
.gr-chk li { padding: .1rem .5rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); }
.gr-chk li.is-ok { border-color: var(--ac-ok); }
.gr-chk li.is-bad { border-color: var(--ac-danger); color: var(--ac-danger); font-weight: 600; }
.gr-det { font-size: .9rem; color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.gr-det strong { color: var(--ac-danger); }
.gr-sum { padding: .55rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); }
.gr-sum.is-bad { border-left-color: var(--ac-danger); }
.gr-sum.is-ok { border-left-color: var(--ac-ok); }
.gr-flash { display: grid; gap: .45rem; padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); }
.gr-flash[hidden] { display: none; }
.gr-ms { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.gr-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.gr-ms li.is-done { border-color: var(--ac-ok); }
.gr-mk { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.gr-ms li.is-done .gr-mk { color: var(--ac-ok); }
.gr-ms li p { margin-top: .3rem; font-size: .92rem; }
.gr-foot { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem; }
`;

const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const champText = (c) => (c ? `v${c.ver}（${c.name}，${f4(c.auc)}）` : '沒有（Registry 空的）');
const onlineText = (c) => (c ? `線上是 ${champText(c)}` : '線上沒有模型（Registry 空的）');
const sameChamp = (a, b) => (a && b ? a.name === b.name && a.ver === b.ver : a === b);

// 整體結論：長句給結果區，短句接在每個控制項下面。全部從 replay() 的結果算。
function verdict(res) {
  const worse = res.rows.filter((r) => r.worse);
  const ok = res.rows.filter((r) => r.pass);
  const blocked = res.rows.length - ok.length;
  const head = `四次跑完：上線 ${ok.length} 次、擋下 ${blocked} 次，${onlineText(res.final)}。`;
  const worseText = worse.map((r) => `${r.name}（${f4(r.auc)}）換掉了比它好的 v${r.before.ver}（${f4(r.before.auc)}）`).join('、');
  const okWord = ok.length === res.rows.length ? '四次執行都是成功的' : `${runWord(ok)} 那幾次執行都是成功的`;
  if (res.rows[3].pass) {
    return { tone: 'bad', tag: '資料漂移的 run 4 上線了',
      long: `${head}資料漂移的模型成了線上那一版；途中 ${worseText}，${okWord}。` };
  }
  if (worse.length) {
    return { tone: 'bad', tag: '中途有比現任差的模型換上去',
      long: `${head}${worseText}，${worse.length > 1 ? '那幾次' : '那次'}執行是成功的，沒有紅字。` };
  }
  if (ok.length === 0) {
    return { tone: 'bad', tag: '一直沒有模型上線',
      long: `${head}閘門每次都擋，四次都標成失敗，一直沒有模型上線。` };
  }
  if (ok.length === 1) {
    return { tone: 'ok', tag: '沒有比現任差的換上去',
      long: `${head}只有 ${ok[0].name} 上線過一次，其他 ${blocked} 次都被擋下，沒有比現任差的模型換上去。` };
  }
  return { tone: 'ok', tag: '沒有比現任差的換上去',
    long: `${head}每次上線的都比前一版好，沒有比現任差的模型換上去。` };
}
const overall = (res) => `整體：上線 ${res.promoted} 次，${onlineText(res.final)}；${verdict(res).tag}。`;

// 跟上一個狀態比，哪幾次從通過變擋下（或反過來）、線上那版有沒有換。
function deltaText(prev, res) {
  const changed = res.rows.filter((r, i) => r.pass !== prev.rows[i].pass);
  if (!changed.length) return `四次的通過／擋下跟剛才一模一樣，${res.final ? `線上還是 ${champText(res.final)}` : '線上還是沒有模型'}。`;
  const list = changed.map((r) => `${r.name} ${r.pass ? '擋下→通過' : '通過→擋下'}`).join('、');
  let fin;
  if (sameChamp(prev.final, res.final)) fin = `線上還是 ${champText(res.final)}`;
  else if (prev.final && res.final && prev.final.name === res.final.name) {
    fin = `線上還是 ${res.final.name}（${f4(res.final.auc)}），只是前面上線的次數不同，版本號從 v${prev.final.ver} 變成 v${res.final.ver}`;
  } else if (!res.final) fin = `線上從 ${champText(prev.final)}變成沒有模型（Registry 空的）`;
  else fin = prev.final ? `線上從 ${champText(prev.final)}變成 ${champText(res.final)}` : `線上從沒有模型變成 ${champText(res.final)}`;
  return `${list}；${fin}。`;
}

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const uid = Math.random().toString(36).slice(2, 8);

  // 狀態一律不存：重新整理就回到起點，不會一載入就是完成的樣子。
  // 舊版存在 ctx.persist('replay') 的猜題與任務不再讀取。
  const fresh = () => ({ guess: null, q: null, qTries: 0, qDone: false, done: {}, doneText: {} });
  let st = fresh();

  // 一開始就是先猜題的情況：門檻 0.95、沒補記
  let min = MIN_START;
  let logged = false;
  let last = null; // { ctl: 'min' | 'log', prevMin, prevLogged, prevRes }

  // ── 先猜 ──
  const guessOpts = shuffle([
    { id: 'keep', label: '被擋下，線上還是 run 1 那版' },
    { id: 'swap', label: '通過，線上換成 run 2 那版' },
  ]);
  const guessBtns = h('div', { class: 'gr-btns' });
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtnEls = guessOpts.map((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, g.label);
    b.addEventListener('click', () => {
      if (st.guess != null) return;
      st.guess = g.id;
      min = MIN_START; logged = false; last = null;
      syncInputs();
      // 猜題只打開重播，不跑任務判定：起點剛好是「比現任差的換上去」，那不算讀者調出來的。
      flash.hidden = true;
      renderAll();
      minInput.focus();
    });
    guessBtns.append(b);
    return [g.id, b];
  });
  const guessBox = h('div', { class: 'gr-box' },
    h('p', {}, h('strong', {}, '先猜一下：'),
      '品質閘照第 04 節寫好，絕對門檻 0.95；但上線資產漏了第 05 節的第 2 步，沒有補記評估分數。'
      + '照第 06 節的順序跑四次，run 1（AUC 0.9684）先上線之後，接著跑的 run 2（logreg，AUC 0.9508）會怎樣？'),
    guessBtns, guessMsg);

  // ── 控制項 ──
  const rangeId = `gr-min-${uid}`;
  const minInput = h('input', {
    type: 'range', id: rangeId, min: String(MIN_LO), max: String(MIN_HI), step: '1', value: String(min),
    'aria-valuetext': f3(min),
  });
  const minOut = h('output', { for: rangeId }, f3(min));
  const minLive = h('p', { class: 'gr-live' });
  const logLive = h('p', { class: 'gr-live' });
  minInput.addEventListener('input', () => change('min', clamp(Number(minInput.value)), logged));
  const nudge = (d) => {
    const t = (Math.abs(d) / 1000).toFixed(3);
    const b = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `絕對門檻${d > 0 ? '加' : '減'} ${t}` }, `${d > 0 ? '+' : '−'}${t}`);
    b.addEventListener('click', () => change('min', clamp(min + d), logged));
    return b;
  };
  const logInput = h('input', { type: 'checkbox' });
  logInput.addEventListener('change', () => change('log', min, logInput.checked));

  const controls = h('div', { class: 'gr-box' },
    h('p', { class: 'gr-h' }, '你可以改的兩樣'),
    h('div', { class: 'gr-ctl gr-range' },
      h('label', { for: rangeId }, h('span', {}, '① 絕對門檻：AUC 至少要'), minOut),
      minInput,
      h('div', { class: 'gr-nudge' }, nudge(-10), nudge(-1), nudge(1), nudge(10)),
      minLive,
      h('small', {}, `範圍 ${f3(MIN_LO)}–${f3(MIN_HI)}；拉桿有焦點時方向鍵一次調 0.001。第 04 節寫的是 0.950。`)),
    h('div', { class: 'gr-ctl' },
      h('span', { class: 'gr-ctl-l' }, '② 上線資產有沒有做第 05 節的第 2 步'),
      h('label', { class: 'gr-sw' }, logInput, h('span', {}, '上線時補記評估分數')),
      logLive),
    h('small', {}, '相對門檻（不能輸給現任）一直都在，拿來比的是閘門讀到的現任分數。'));

  // ── 結果 ──
  const runList = h('ol', { class: 'gr-list', 'aria-label': '照順序跑四次，每次閘門的判斷' });
  const sum = h('p', { class: 'gr-sum', role: 'status' });
  const flash = h('div', { class: 'gr-flash', 'aria-live': 'polite', hidden: true });
  const msList = h('ol', { class: 'gr-ms' });

  // ── 最後一小題 ──
  const qOpts = shuffle(Q.options);
  const qBtns = h('div', { class: 'gr-btns' });
  const qMsg = h('p', { 'aria-live': 'polite' });
  const qShow = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', hidden: true }, '看答案');
  const qBtnEls = qOpts.map((o) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, o.text);
    b.addEventListener('click', () => {
      if (st.qDone) return;
      st.q = o.id;
      if (o.id === Q.answer) st.qDone = true;
      else { st.qTries += 1; if (st.qTries >= 2) st.qDone = true; }
      renderAll();
    });
    qBtns.append(b);
    return [o.id, b];
  });
  qShow.addEventListener('click', () => { st.qDone = true; renderAll(); });

  const resetAll = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const foot = h('small', {});

  const tool = h('div', { class: 'gr-tool' },
    controls,
    h('div', { class: 'gr-box' },
      h('p', { class: 'gr-h' }, '照第 06 節的順序跑四次'),
      sum, flash, runList,
      h('p', { class: 'gr-fine' }, '這是簡化的示意，不是實測：四個 AUC 是第 06 節的 notebook 實測，門檻和有沒有補記是你調的，這裡只照課文的規則重算閘門——AUC 要同時不低於絕對門檻、不低於閘門讀到的現任分數才通過；Registry 空的或沒補記時，讀到的現任分數是 0.0。每次的 AUC 在閘門之前就算好了，不會因為門檻改變。長條從 0.850 畫起，直線是絕對門檻。')),
    h('div', { class: 'gr-box' },
      h('p', { class: 'gr-h' }, '試試看，把這四種情況都調出來'),
      h('small', {}, '要你動了上面的設定、畫面從別的情況變成這個情況，才算調出來。'),
      msList),
    h('div', { class: 'gr-box' },
      h('p', {}, h('strong', {}, '最後一小題：'), Q.q), qBtns, qMsg, h('div', {}, qShow)));

  el.append(h('div', { class: 'gr' }, guessBox, tool, h('div', { class: 'gr-foot' }, foot, resetAll)));

  function syncInputs() {
    minInput.value = String(min);
    logInput.checked = logged;
  }

  // 讀者動了控制項：先記下舊狀態，再算新狀態；任務只在「剛才不是、現在是」時打勾。
  function change(ctl, nextMin, nextLogged) {
    const prevRes = replay(min, logged);
    last = { ctl, prevMin: min, prevLogged: logged, prevRes };
    min = nextMin; logged = nextLogged;
    syncInputs();
    const res = replay(min, logged);
    const newly = MISSIONS.filter((m) => !st.done[m.id] && m.hit(res) && !m.hit(prevRes));
    newly.forEach((m) => { st.done[m.id] = true; st.doneText[m.id] = m.found(res, min); });
    flash.hidden = !newly.length;
    if (newly.length) {
      flash.replaceChildren(...newly.map((m) => h('span', {}, `調出來了：${m.text}。${st.doneText[m.id]}`)));
    }
    renderAll();
  }

  resetAll.addEventListener('click', () => {
    st = fresh();
    min = MIN_START; logged = false; last = null;
    syncInputs();
    flash.hidden = true;
    renderAll();
    guessBtnEls[0][1].focus();
  });

  const pct = (v) => `${(((Math.min(Math.max(v, BAR_LO), BAR_HI) - BAR_LO) / (BAR_HI - BAR_LO)) * 100).toFixed(1)}%`;

  function runEl(r) {
    let status;
    if (r.pass) status = `通過 → ${r.after.ver === 1 ? '成為' : '晉升'} v${r.after.ver}`;
    else if (!r.absOk && !r.relOk) status = '兩道都沒過 → 擋';
    else if (!r.absOk) status = '低於絕對門檻 → 擋';
    else status = '輸給現任 → 擋';

    let readNote;
    if (!r.before) readNote = '0.0（Registry 空的）';
    else if (!logged) readNote = `0.0（現任 ${f4(r.before.auc)}，但沒補記）`;
    else readNote = f4(r.read);

    const det = [h('span', {}, `這次執行：${r.pass ? '成功' : '失敗，上線資產沒有執行'}。之後線上：${champText(r.after)}`)];
    if (r.worse) det.push(h('strong', {}, `　比前一版（${f4(r.before.auc)}）差。`));
    if (r.pass && r.name === 'run 4') det.push(h('strong', {}, '　資料漂移的模型上線了。'));

    return h('li', { class: `gr-run${r.pass ? '' : ' is-block'}` },
      h('div', { class: 'gr-top' },
        h('span', { class: 'gr-name' }, r.name, h('small', {}, r.setting)),
        h('span', { class: `gr-st is-${r.pass ? 'ok' : 'bad'}` }, status)),
      h('div', { class: 'gr-bar', 'aria-hidden': 'true' },
        h('i', { style: `width:${pct(r.auc)}` }), h('b', { style: `left:${pct(min * 10)}` })),
      h('ul', { class: 'gr-chk' },
        h('li', { class: r.absOk ? 'is-ok' : 'is-bad' }, `AUC ${f4(r.auc)} ${r.absOk ? '≥' : '<'} 門檻 ${f3(min)}`),
        h('li', { class: r.relOk ? 'is-ok' : 'is-bad' }, `${r.relOk ? '不輸' : '輸給'}閘門讀到的現任分數 ${readNote}`)),
      h('p', { class: 'gr-det' }, ...det));
  }

  function guessText() {
    if (st.guess == null) return '猜完會打開下面的重播，一開始就是這一題的情況。';
    const g = guessOpts.find((x) => x.id === st.guess);
    const r2 = replay(MIN_START, false).rows[1];
    const actual = r2.pass ? 'swap' : 'keep';
    const what = r2.pass
      ? `run 2 通過，線上換成 ${champText(r2.after)}`
      : `run 2 被擋下，線上還是 ${champText(r2.after)}`;
    const here = min === MIN_START && !logged
      ? '下面現在就是這個情況；接著自己拉門檻、開關補記，看線上那一版什麼時候翻過來。'
      : `下面已照你現在的設定（門檻 ${f3(min)}、${logged ? '有' : '沒'}補記）重算。`;
    return `你猜「${g.label}」。照題目的情況（門檻 ${f3(MIN_START)}、沒補記）跑出來：${what}——${st.guess === actual ? '猜對了' : '跟你猜的不一樣'}。${here}`;
  }

  function renderAll() {
    for (const [id, b] of guessBtnEls) {
      b.setAttribute('aria-pressed', String(st.guess === id));
      b.disabled = st.guess != null;
    }
    guessMsg.textContent = guessText();
    tool.hidden = st.guess == null;

    minOut.textContent = f3(min);
    minInput.setAttribute('aria-valuetext', f3(min));
    const res = replay(min, logged);
    runList.replaceChildren(...res.rows.map(runEl));

    const v = verdict(res);
    sum.className = `gr-sum is-${v.tone}`;
    sum.textContent = v.long;

    // 每個控制項正下方：這一項現在代表什麼＋整體；剛動過的那一項多一句「剛才…」。
    const absOk = res.rows.filter((r) => r.absOk);
    let minText = absOk.length === res.rows.length
      ? `門檻 ${f3(min)}：四次都過得了絕對門檻。`
      : absOk.length
        ? `門檻 ${f3(min)}：過得了絕對門檻的是 ${runWord(absOk)}。`
        : `門檻 ${f3(min)}：四次都過不了絕對門檻。`;
    let logText = logged
      ? '有補記：閘門拿現任當初的評估分數來比，比現任差的過不了相對門檻。'
      : '沒補記：閘門讀到的現任分數一律是 0.0，相對門檻擋不住任何一次。';
    if (last && last.ctl === 'min') {
      const pre = last.prevMin === min
        ? `${min === MIN_LO || min === MIN_HI ? `已經是${min === MIN_LO ? '最小' : '最大'}的 ${f3(min)}，` : ''}這次沒有變。`
        : `剛才 ${f3(last.prevMin)} → 現在 ${f3(min)}：${deltaText(last.prevRes, res)}`;
      minText = `${pre}${last.prevMin === min ? '' : minText}`;
    }
    if (last && last.ctl === 'log') {
      logText = `剛才${last.prevLogged ? '有' : '沒'}補記 → 現在${logged ? '有' : '沒'}補記：${deltaText(last.prevRes, res)}${logText}`;
    }
    minLive.textContent = `${minText}${overall(res)}`;
    logLive.textContent = `${logText}${overall(res)}`;

    msList.replaceChildren(...MISSIONS.map((m) => {
      const done = !!st.done[m.id];
      let note = null;
      if (done) note = h('p', {}, st.doneText[m.id]);
      else if (m.hit(res)) note = h('p', {}, '畫面現在就是這個情況，可是從起點到現在一直都是，還不算你調出來的。先調到別的情況，再調回來。');
      return h('li', { class: done ? 'is-done' : '' },
        h('span', { class: 'gr-mk' }, done ? '✓ 調出來了' : '還沒調出來'),
        m.text, note);
    }));

    for (const [id, b] of qBtnEls) {
      b.setAttribute('aria-pressed', String(st.q === id));
      b.disabled = st.qDone;
    }
    qShow.hidden = !(st.q != null && !st.qDone);
    if (st.q == null && !st.qDone) {
      qMsg.textContent = '';
    } else if (!st.qDone) {
      qMsg.textContent = Q.hint;
    } else {
      const right = Q.options.find((x) => x.id === Q.answer);
      const mine = Q.options.find((x) => x.id === st.q);
      if (st.q === Q.answer) qMsg.textContent = `答對了。${right.why}`;
      else {
        const lead = mine ? `你選的「${mine.text}」：${mine.why}` : '';
        qMsg.textContent = `正解是「${right.text}」。${right.why}${lead ? ` ${lead}` : ''}`;
      }
    }

    const n = MISSIONS.filter((m) => st.done[m.id]).length;
    foot.textContent = st.guess == null ? '' : `四種情況已調出 ${n} 種。`;
  }

  syncInputs();
  renderAll();
}
