// 第 09 節：示意管線 prepare → train → 評估。讀者先猜一題，再自己開關 dvc.yaml 的兩個宣告、
// 改工作區（資料改一格、max_depth、新參數），按 dvc repro，看每一步是重跑、跳過還是從 cache 撈回，
// 以及模型、評估結果有沒有跟上工作區。試到四種翻轉情況時，說明看到了什麼、代表什麼。
//
// 規則只用課文的說法（簡化的示意，不是實測，畫面上會說明）：
//   - 第 04 節：repro 比對每個 stage 宣告過的 deps 與 params，對得上就跳過（didn't change, skipping），
//     對不上才跑；沒宣告的參數 DVC 看不見。
//   - 第 05 節：prepare 把原始資料切成訓練／測試集，train 讀它們；只改參數時 prepare 跳過，改到資料兩個 stage 都跑；
//     改回以前跑過的組合時是 is cached，直接把當時的產物撈回來。
//   - 評估 stage 是舊第 09 節用過的假設情況（讀 model.pkl 和 data/test.csv 做評估）；它還沒有收據，第一次一定會跑。
//   - 簡化：把 prepare 的產物當成一份「切好的資料」，資料改一格就整份不同；改 dvc.yaml 的宣告時整條管線回到起點。
//   - 課文沒有的數字（各組合的 AUC、評估 stage 的耗時）一律不顯示。
// 舊的 widgets/dvc-judge.js（三題選擇題）已刪除；它的 ctx.persist('judge') 存檔不再使用。
// 改內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const DEPTHS = [4, 6, 8, 12, 20];

const CSS = `
.rs { display: grid; gap: .85rem; line-height: 1.6; }
.rs p { margin: 0; }
.rs-box { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.rs-h { font-weight: 700; }
.rs-btns { display: flex; flex-wrap: wrap; gap: .5rem; }
.rs-btns .ac-btn { min-height: 44px; white-space: normal; text-align: left; }
.rs-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.rs-btns .ac-btn:disabled { cursor: default; opacity: 1; }
.rs-col { display: grid; }
.rs-col .ac-btn { width: 100%; justify-content: flex-start; }
.rs-tool { display: grid; gap: .85rem; }
.rs-tool[hidden] { display: none; }
.rs-grid { display: grid; gap: .85rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); }
.rs-sw { display: flex; align-items: center; gap: .55rem; min-height: 44px; padding: .3rem .55rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); cursor: pointer; }
.rs-sw input { width: 1.25rem; height: 1.25rem; flex: none; accent-color: var(--ac-accent); }
.rs-sw small { display: block; font-size: .82rem; color: var(--ac-fg-muted); }
.rs-sel { display: flex; align-items: center; flex-wrap: wrap; gap: .3rem .6rem; min-height: 44px; padding: .3rem .55rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.rs-sel select { min-height: 36px; min-width: 5rem; font: inherit; color: var(--ac-fg); background: var(--ac-surface); border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); padding: 0 .4rem; }
.rs-diff { margin: 0; padding-left: 1.2rem; font-size: .92rem; }
.rs-act { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
.rs-act .ac-btn { min-height: 44px; }
.rs-act small { color: var(--ac-fg-muted); font-size: .86rem; }
.rs-stages { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.rs-st { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: .1rem .8rem; padding: .45rem .6rem; border: 1px solid var(--ac-border); border-left-width: 4px; border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.rs-st.is-run { border-left-color: var(--ac-accent); }
.rs-st.is-cached { border-left-color: var(--ac-ok); }
.rs-st.is-skip { border-left-color: var(--ac-border-strong); }
.rs-st b { font-size: .95rem; }
.rs-st span { font-size: .92rem; font-weight: 600; text-align: right; margin-left: auto; overflow-wrap: anywhere; }
.rs-match { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.rs-match li { padding: .45rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); font-size: .92rem; }
.rs-match li strong { display: block; }
.rs-match li.is-ok strong { color: var(--ac-ok); }
.rs-match li.is-bad strong { color: var(--ac-danger); }
.rs-sum { padding: .55rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); }
.rs-sum.is-ok { border-left-color: var(--ac-ok); }
.rs-sum.is-bad { border-left-color: var(--ac-danger); }
.rs-fine { font-size: .82rem; color: var(--ac-fg-muted); }
.rs-ms { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.rs-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.rs-ms li.is-done { border-color: var(--ac-ok); }
.rs-ms .rs-mk { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.rs-ms li.is-done .rs-mk { color: var(--ac-ok); }
.rs-ms li p { margin-top: .3rem; font-size: .92rem; }
.rs-flash { padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); }
.rs-flash[hidden] { display: none; }
.rs-foot { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem; }
.rs-foot small { color: var(--ac-fg-muted); font-size: .86rem; }
`;

const MISSIONS = [
  { id: 'np', text: '讓新參數換了值，train 卻被跳過',
    found: '新參數換了值，train 寫著 didn\'t change, skipping，模型還是舊值做的，而且沒有任何錯誤訊息。dvc.yaml 沒宣告的參數，DVC 看不見它變了（第 04 節）。把「train 宣告了新參數」打開，再換一次值，train 就會重跑：結果翻轉，只差在宣告。' },
  { id: 'eval', text: '讓模型換了，評估卻被跳過',
    found: '模型換了，評估這一步卻被跳過，留下的評估結果還是上一個模型的。它沒宣告吃 model.pkl，模型怎麼換它都看不見（第 04 節：deps 任何一個變了才需要重跑）。把「評估宣告吃 model.pkl」打開再試，它會跟著 train 重跑。' },
  { id: 'cached', text: '讓 train 出現 is cached',
    found: 'max_depth 改回以前跑過的值，train 是 is cached：這組組合以前算過，DVC 直接把當時的模型撈回來，不用再訓練一次（第 05 節）。來回比兩組參數時，第二次之後都不用等。' },
  { id: 'data', text: '讓 prepare 也重跑',
    found: '改到資料，prepare 和 train 都重跑；只改參數時 prepare 會跳過（第 05 節）。前面的步驟越重，「只改參數就不動它」省下的越多。' },
];

const Q2 = {
  q: '你請人在 train 後面加一個評估 stage，交回來說：「dvc repro 有跑到它，沒報錯。」照剛才試出來的，怎麼確認它接好了？',
  answer: 'a',
  explain: '評估這一步第一次一定會跑，有沒有宣告吃 model.pkl 都一樣，所以「有跑到、沒報錯」分不出好壞；什麼都不改再跑一次，兩種寫法也都會被跳過。要改一次會讓模型換掉的東西，例如 max_depth，再看評估有沒有跟著重跑。',
  options: [
    { id: 'a', text: '改一次 max_depth 再 dvc repro，評估要跟著重跑' },
    { id: 'b', text: '什麼都不改再 dvc repro 一次，評估要再跑一遍' },
    { id: 'c', text: '第一次就有跑到也沒報錯，代表要吃的都接上了' },
  ],
};

const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const dataLabel = (d) => (d === 'v1' ? '資料原版' : '資料改了一格');
const npLabel = (v) => (v === 'old' ? '新參數舊值' : '新參數新值');
const modelLabel = (m) => `${dataLabel(m.data)}、max_depth ${m.depth}、${npLabel(m.np)}`;
const modelId = (m) => `${m.data}|${m.depth}|${m.np}`;

const STATUS = {
  none: ['還沒按', ''],
  skip: ['跳過（didn\'t change, skipping）', 'is-skip'],
  run: ['重跑（Running stage）', 'is-run'],
  cached: ['從 cache 撈回（is cached）', 'is-cached'],
};

function freshSim(decl) {
  // 起點：prepare、train 已經用「資料原版、max_depth 4、新參數舊值」跑過一次；評估 stage 剛加上，還沒有收據。
  const ws = { data: 'v1', depth: 4, np: 'old' };
  const model = { ...ws };
  const sim = {
    decl: { ...decl },
    ws: { ...ws },
    last: { ...ws },
    prep: { lock: 'v1', out: 'v1' },
    train: { lock: null, model },
    evalr: { lock: null, of: null },
    cache: { prep: new Map([['v1', 'v1']]), train: new Map(), evalr: new Map() },
    status: { prep: 'none', train: 'none', evalr: 'none' },
    runs: 0,
  };
  sim.train.lock = trainKey(sim, 'v1');
  sim.cache.train.set(sim.train.lock, model);
  return sim;
}

function trainKey(sim, prepOut) {
  return `${prepOut}|${sim.ws.depth}|${sim.decl.np ? sim.ws.np : '-'}`;
}

function repro(sim) {
  // prepare：只吃原始資料
  const pk = sim.ws.data;
  if (pk === sim.prep.lock) sim.status.prep = 'skip';
  else if (sim.cache.prep.has(pk)) { sim.status.prep = 'cached'; sim.prep.out = sim.cache.prep.get(pk); }
  else { sim.status.prep = 'run'; sim.prep.out = pk; sim.cache.prep.set(pk, pk); }
  sim.prep.lock = pk;

  // train：吃切好的資料、max_depth，以及（有宣告時）新參數；實際訓練時程式一定讀新參數
  const tk = trainKey(sim, sim.prep.out);
  if (tk === sim.train.lock) sim.status.train = 'skip';
  else if (sim.cache.train.has(tk)) { sim.status.train = 'cached'; sim.train.model = sim.cache.train.get(tk); }
  else {
    sim.status.train = 'run';
    sim.train.model = { data: sim.prep.out, depth: sim.ws.depth, np: sim.ws.np };
    sim.cache.train.set(tk, sim.train.model);
  }
  sim.train.lock = tk;

  // 評估：吃評估程式、data/test.csv，以及（有宣告時）model.pkl；真的跑時評估的是當下那個模型
  const ek = `${sim.prep.out}|${sim.decl.model ? modelId(sim.train.model) : '-'}`;
  if (ek === sim.evalr.lock) sim.status.evalr = 'skip';
  else if (sim.cache.evalr.has(ek)) { sim.status.evalr = 'cached'; sim.evalr.of = sim.cache.evalr.get(ek); }
  else { sim.status.evalr = 'run'; sim.evalr.of = sim.train.model; sim.cache.evalr.set(ek, sim.evalr.of); }
  sim.evalr.lock = ek;

  sim.last = { ...sim.ws };
  sim.runs += 1;
}

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);

  const store = ctx.persist('sim', {
    default: { guess: null, q2: null, done: {} },
    version: 1,
    validate: (v) => v && typeof v === 'object'
      && (v.guess === null || v.guess === 'run' || v.guess === 'skip')
      && (v.q2 === null || Q2.options.some((o) => o.id === v.q2))
      && v.done && typeof v.done === 'object',
  });
  let st = { ...store.get(), done: { ...store.get().done } };
  const save = () => store.set({ ...st, done: { ...st.done } });

  let sim = freshSim({ np: false, model: false });

  // ── 先猜 ──
  const guessOpts = shuffle([
    { id: 'run', label: '重跑，模型換成新值做的' },
    { id: 'skip', label: '跳過，模型還是舊值做的' },
  ]);
  const guessBtns = h('div', { class: 'rs-btns' });
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtnEls = guessOpts.map((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, g.label);
    b.addEventListener('click', () => {
      if (st.guess != null) return;
      st.guess = g.id;
      save();
      renderAll();
      swNpVal.focus();
    });
    guessBtns.append(b);
    return [g.id, b];
  });
  const guessBox = h('div', { class: 'rs-box' },
    h('p', {}, h('strong', {}, '先猜一下：'),
      '你請人在訓練裡加了一個新參數，訓練程式有讀它，可是 dvc.yaml 的 train 沒有宣告它。你把它換成新值，按 dvc repro，train 這一步會怎樣？'),
    guessBtns, guessMsg);

  // ── 控制項 ──
  const sw = (labelText, sub, onToggle) => {
    const input = h('input', { type: 'checkbox' });
    input.addEventListener('change', () => onToggle(input.checked));
    const lab = h('label', { class: 'rs-sw' }, input, h('span', {}, labelText, sub ? h('small', {}, sub) : null));
    return { input, lab };
  };
  const flash = h('p', { class: 'rs-flash', role: 'status', hidden: true });

  const onDecl = (key, val) => {
    const decl = { ...sim.decl, [key]: val };
    sim = freshSim(decl);
    flash.hidden = false;
    flash.textContent = '改了 dvc.yaml 的宣告：示意管線回到起點（資料原版、max_depth 4、新參數舊值，評估還沒跑過）。';
    renderAll();
  };
  const swDeclNp = sw('train 宣告了新參數', '關掉＝只宣告 max_depth', (v) => onDecl('np', v));
  const swDeclModel = sw('評估宣告吃 model.pkl', '關掉＝只宣告評估程式和 data/test.csv', (v) => onDecl('model', v));

  const onWs = (key, val) => {
    sim.ws[key] = val;
    flash.hidden = true;
    renderAll();
  };
  const swData = sw('raw.csv 改了一格標籤', '關掉＝資料原版', (v) => onWs('data', v ? 'v2' : 'v1'));
  const swNp = sw('新參數換成新值', '關掉＝舊值', (v) => onWs('np', v ? 'new' : 'old'));
  const swNpVal = swNp.input;
  const depthSel = h('select', { 'aria-label': 'max_depth' }, ...DEPTHS.map((d) => h('option', { value: String(d) }, String(d))));
  depthSel.addEventListener('change', () => onWs('depth', Number(depthSel.value)));
  const depthRow = h('label', { class: 'rs-sel' }, h('span', {}, 'max_depth'), depthSel);

  const diffList = h('ul', { class: 'rs-diff' });
  const reproBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' }, '按 dvc repro');
  const restartBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '管線回到起點');
  const runCount = h('small', {});

  // ── 結果 ──
  const stages = h('ul', { class: 'rs-stages', 'aria-label': '這次 dvc repro 每一步做了什麼' });
  const match = h('ul', { class: 'rs-match' });
  const sum = h('p', { class: 'rs-sum', role: 'status' });

  // ── 試出來的 ──
  const msList = h('ol', { class: 'rs-ms' });
  const msFlash = h('p', { class: 'rs-flash', 'aria-live': 'polite', hidden: true });

  // ── 最後一小題 ──
  const q2Opts = shuffle(Q2.options);
  const q2Btns = h('div', { class: 'rs-btns rs-col' });
  const q2Msg = h('p', { 'aria-live': 'polite' });
  const q2BtnEls = q2Opts.map((o) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, o.text);
    b.addEventListener('click', () => { st.q2 = o.id; save(); renderAll(); });
    q2Btns.append(b);
    return [o.id, b];
  });

  const resetAll = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const foot = h('small', {});

  const tool = h('div', { class: 'rs-tool' },
    h('div', { class: 'rs-grid' },
      h('div', { class: 'rs-box' }, h('p', { class: 'rs-h' }, 'dvc.yaml 宣告了什麼'), swDeclNp.lab, swDeclModel.lab),
      h('div', { class: 'rs-box' }, h('p', { class: 'rs-h' }, '工作區：你改了什麼'), swData.lab, depthRow, swNp.lab)),
    flash,
    h('div', { class: 'rs-box' },
      h('p', { class: 'rs-h' }, '跟上次 dvc repro 比，工作區改了'), diffList,
      h('div', { class: 'rs-act' }, reproBtn, restartBtn, runCount)),
    h('div', { class: 'rs-box', 'aria-live': 'polite' },
      h('p', { class: 'rs-h' }, '這次 dvc repro：prepare → train → 評估'), stages, match, sum, msFlash,
      h('p', { class: 'rs-fine' }, '這是簡化的示意，不是實測：每一步只比對自己宣告過的東西，對得上就跳過、對不上才跑、以前跑過的組合從 cache 撈回，規則照第 04、05 節；訊息字句取自課文。prepare 的產物當成一整份，評估 stage 是假設你請人加上的；課文沒有的數字（各組合的分數、耗時）不顯示。')),
    h('div', { class: 'rs-box' },
      h('p', { class: 'rs-h' }, '試試看，把這四種情況都按出來'), msList),
    h('div', { class: 'rs-box' },
      h('p', {}, h('strong', {}, '最後一小題：'), Q2.q), q2Btns, q2Msg));

  el.append(h('div', { class: 'rs' }, guessBox, tool, h('div', { class: 'rs-foot' }, foot, resetAll)));

  function checkMissions() {
    const s = sim.status;
    const hit = [];
    if (s.train === 'skip' && sim.train.model.np !== sim.ws.np) hit.push('np');
    if (s.evalr !== 'run' && sim.evalr.of && modelId(sim.evalr.of) !== modelId(sim.train.model)) hit.push('eval');
    if (s.train === 'cached') hit.push('cached');
    if (s.prep === 'run' && s.train === 'run') hit.push('data');
    const fresh = hit.filter((id) => !st.done[id]);
    fresh.forEach((id) => { st.done[id] = true; });
    if (fresh.length) {
      save();
      const m = MISSIONS.find((x) => x.id === fresh[0]);
      let extra = '';
      if (fresh[0] === 'np' && st.guess) extra = st.guess === 'skip' ? '跟你一開始猜的一樣。' : '跟你一開始猜的不一樣。';
      msFlash.hidden = false;
      msFlash.textContent = `試出來了：${m.text}。${extra}${m.found}`;
    } else {
      msFlash.hidden = true;
    }
  }

  reproBtn.addEventListener('click', () => {
    repro(sim);
    flash.hidden = true;
    checkMissions();
    renderAll();
  });
  restartBtn.addEventListener('click', () => {
    sim = freshSim(sim.decl);
    flash.hidden = false;
    flash.textContent = '示意管線回到起點（資料原版、max_depth 4、新參數舊值，評估還沒跑過）。dvc.yaml 的宣告照你現在的設定。';
    msFlash.hidden = true;
    renderAll();
  });
  resetAll.addEventListener('click', () => {
    store.reset();
    st = { guess: null, q2: null, done: {} };
    sim = freshSim({ np: false, model: false });
    flash.hidden = true;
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
    guessMsg.textContent = st.guess == null
      ? '猜完會打開下面的示意管線，自己試一次就知道。'
      : '猜好了。下面的示意管線一開始就是題目的設定：打開「新參數換成新值」，按 dvc repro 看看。';
    tool.hidden = st.guess == null;

    // 控制項
    swDeclNp.input.checked = sim.decl.np;
    swDeclModel.input.checked = sim.decl.model;
    swData.input.checked = sim.ws.data === 'v2';
    swNp.input.checked = sim.ws.np === 'new';
    depthSel.value = String(sim.ws.depth);

    const diffs = [];
    if (sim.ws.data !== sim.last.data) diffs.push(`資料：${dataLabel(sim.last.data).slice(2)} → ${dataLabel(sim.ws.data).slice(2)}`);
    if (sim.ws.depth !== sim.last.depth) diffs.push(`max_depth：${sim.last.depth} → ${sim.ws.depth}`);
    if (sim.ws.np !== sim.last.np) diffs.push(`新參數：${sim.last.np === 'old' ? '舊值' : '新值'} → ${sim.ws.np === 'old' ? '舊值' : '新值'}`);
    diffList.replaceChildren(...(diffs.length ? diffs : ['什麼都沒改']).map((t) => h('li', {}, t)));
    runCount.textContent = sim.runs ? `已按 ${sim.runs} 次` : '';

    // 每一步
    const names = [['prep', 'prepare（切分資料）'], ['train', 'train（訓練）'], ['evalr', '評估']];
    stages.replaceChildren(...names.map(([k, n]) => {
      const [txt, cls] = STATUS[sim.status[k]];
      return h('li', { class: `rs-st ${cls}` }, h('b', {}, n), h('span', {}, txt));
    }));

    // 對得上嗎
    const wsId = modelId(sim.ws);
    const mOk = modelId(sim.train.model) === wsId;
    const items = [
      h('li', { class: mOk ? 'is-ok' : 'is-bad' },
        h('strong', {}, mOk ? '模型跟上工作區了' : '模型沒跟上工作區'),
        `模型是照「${modelLabel(sim.train.model)}」做的；工作區現在是「${modelLabel(sim.ws)}」。`),
    ];
    let eOk = null;
    if (!sim.evalr.of) {
      items.push(h('li', {}, h('strong', {}, '評估還沒跑過'), '評估 stage 剛加上，還沒有收據。'));
    } else {
      eOk = modelId(sim.evalr.of) === modelId(sim.train.model);
      items.push(h('li', { class: eOk ? 'is-ok' : 'is-bad' },
        h('strong', {}, eOk ? '評估結果是現在這個模型的' : '評估結果是上一個模型的'),
        `評估的是「${modelLabel(sim.evalr.of)}」那個模型。`));
    }
    match.replaceChildren(...items);

    let tone = '';
    let text;
    if (!sim.runs) text = '改好工作區後按 dvc repro，這裡會說明每一步為什麼重跑或跳過。';
    else if (diffs.length) text = '工作區又改了，還沒按 dvc repro：上面是上一次的結果。';
    else if (!mOk) { tone = 'is-bad'; text = 'train 沒有照新參數重新訓練，模型用的新參數跟工作區不一樣，整串卻沒有任何錯誤訊息：dvc.yaml 沒宣告的參數，DVC 看不見它變了。'; }
    else if (eOk === false) { tone = 'is-bad'; text = '模型換了，評估沒跟著重跑：它沒宣告吃 model.pkl，看不見模型變了。留下來的評估結果是上一個模型的，也沒有任何錯誤訊息。'; }
    else if (sim.status.prep === 'skip' && sim.status.train === 'skip' && sim.status.evalr === 'skip') { tone = 'is-ok'; text = '宣告過的東西都沒變，三步都跳過，什麼都沒跑。'; }
    else if (sim.status.train === 'cached') { tone = 'is-ok'; text = 'train 是 is cached：這組組合以前算過，DVC 直接把當時的模型撈回來，不用再訓練一次。模型和評估結果都跟上工作區。'; }
    else { tone = 'is-ok'; text = '該跑的跑了、沒變的跳過：模型和評估結果都跟上工作區。'; }
    sum.className = `rs-sum ${tone}`;
    sum.textContent = text;

    // 試出來的
    msList.replaceChildren(...MISSIONS.map((m) => {
      const done = !!st.done[m.id];
      return h('li', { class: done ? 'is-done' : '' },
        h('span', { class: 'rs-mk' }, done ? '✓ 試出來了' : '○ 還沒'), m.text,
        done ? h('p', {}, m.found) : null);
    }));

    // 最後一小題
    for (const [id, b] of q2BtnEls) b.setAttribute('aria-pressed', String(st.q2 === id));
    if (st.q2 == null) q2Msg.textContent = '';
    else if (st.q2 === Q2.answer) q2Msg.innerHTML = `<strong>對。</strong>${Q2.explain}`;
    else q2Msg.innerHTML = `<strong>不對。</strong>答案是「${Q2.options.find((o) => o.id === Q2.answer).text}」。${Q2.explain}`;

    const n = Object.keys(st.done).filter((k) => MISSIONS.some((m) => m.id === k)).length;
    foot.textContent = `試出來 ${n}／${MISSIONS.length} 種情況`;
    resetAll.disabled = st.guess == null;
  }

  renderAll();
}
