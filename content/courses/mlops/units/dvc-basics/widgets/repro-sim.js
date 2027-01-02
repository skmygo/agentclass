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
// 2027-01-02 修正：結論、任務說明都從目前狀態算；任務要這次 repro 真的改到對應的控制項才算；小題第一次答錯先給提示；存檔 version 2。
// 2027-01-02 再修正：「試出來了」清單改成不帶數值的通則（當時的數值只在這次 repro 的說明裡出現，工作區一改就收起來）；
//   先猜的對照只認題目的方向（新參數從舊值換成新值、模型還是舊值做的），從新值換回舊值時另外說明。
// 2027-01-02 第三次修正：小題提示補上「先按一次 repro 讓評估跑過」；按過「全部重來」後的重猜、重答標明是看過答案之後的重答，不算數（存檔 again）；
//   每個控制項正下方那一行加上「整體：…」，手機上不用往下捲就看得到模型、評估跟上了沒有。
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
.rs-sel select { min-height: 44px; min-width: 5rem; font: inherit; color: var(--ac-fg); background: var(--ac-surface); border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); padding: 0 .4rem; }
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
.rs .ac-btn { min-height: 44px; }
.rs-now { margin: -.3rem 0 0; padding: 0 .2rem; font-size: .88rem; color: var(--ac-fg); }
.rs-flash p { margin: 0; }
.rs-flash p + p { margin-top: .4rem; }
`;

// 任務只寫「要試出什麼」；試出來時的說明由 missionHits() 依這次 repro 的實際狀態組出來（哪個值換成哪個值、哪個模型）。
// general 是清單裡「試出來了」之後顯示的通則，不寫任何一次的具體數值，之後怎麼操作都不會跟畫面對不上。
const MISSIONS = [
  { id: 'np', text: '讓新參數換了值，train 卻被跳過',
    general: 'train 沒宣告新參數時，換了新參數的值，train 照樣寫著 didn\'t change, skipping，模型沒跟上工作區，也沒有錯誤訊息。打開「train 宣告了新參數」再換一次，train 就會重跑。' },
  { id: 'eval', text: '讓模型換了，評估卻被跳過',
    general: '評估沒宣告吃 model.pkl 時，模型換了，評估照樣沒重跑，留下的評估結果是之前那個模型的。打開「評估宣告吃 model.pkl」，它會跟著 train 重跑。' },
  { id: 'cached', text: '讓 train 出現 is cached',
    general: 'train 要比對的組合以前跑過時，是 is cached：DVC 直接把當時的模型撈回來，不用再訓練一次。' },
  { id: 'data', text: '讓 prepare 也重跑',
    general: 'raw.csv 改了一格標籤，prepare 和 train 都重跑；只改參數時 prepare 會跳過。' },
];

const Q2 = {
  q: '你請人在 train 後面加一個評估 stage，交回來說：「dvc repro 有跑到它，沒報錯。」照剛才試出來的，怎麼確認它接好了？',
  answer: 'a',
  hint: '評估有沒有宣告吃 model.pkl，是唯一的差別。上面兩種寫法各試一次：切好宣告後，先什麼都不改按一次 repro，讓評估跑過（它第一次一定重跑），再改一樣東西按 repro。哪一種改法，會讓兩種寫法的評估出現不一樣的結果？',
  explain: '評估這一步第一次一定會跑，有沒有宣告吃 model.pkl 都一樣，所以「有跑到、沒報錯」分不出好壞。什麼都不改再按一次，兩種寫法的評估都寫著「跳過」；從原版資料改一格 raw.csv，評估吃的 data/test.csv 也跟著變，兩種寫法都寫著「重跑」，也分不出來。評估跑過一次之後，把 max_depth 改成還沒跑過的值，模型換了、切好的資料沒變：宣告了 model.pkl 的評估寫著「重跑」，沒宣告的寫著「跳過」。',
  options: [
    { id: 'a', text: '改一次 max_depth 再 dvc repro，評估要跟著重跑' },
    { id: 'b', text: '什麼都不改再 dvc repro 一次，評估要再跑一遍' },
    { id: 'c', text: '改一格 raw.csv 再 dvc repro，評估要跟著重跑' },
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
const npVal = (v) => (v === 'old' ? '舊值' : '新值');
const npLabel = (v) => `新參數${npVal(v)}`;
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
    prev: null,        // 這次 repro 之前（上一次 repro 時）的工作區
    prevModel: null,   // 這次 repro 之前的模型
  };
  sim.train.lock = trainKey(sim, 'v1');
  sim.cache.train.set(sim.train.lock, model);
  return sim;
}

function trainKey(sim, prepOut) {
  return `${prepOut}|${sim.ws.depth}|${sim.decl.np ? sim.ws.np : '-'}`;
}

function repro(sim) {
  sim.prev = { ...sim.last };
  sim.prevModel = sim.train.model;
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

const STAGE_NAMES = [['prep', 'prepare（切分資料）'], ['train', 'train（訓練）'], ['evalr', '評估']];
const STATUS_SHORT = { none: '還沒按', skip: '跳過', run: '重跑', cached: '從 cache 撈回' };

// 這次 repro 之前 → 之後，train 宣告過的東西改了哪些（用在 is cached 的說明）。
function declaredChanges(sim) {
  const a = sim.prev;
  const b = sim.ws;
  const out = [];
  if (a.data !== b.data) out.push(b.data === 'v2' ? 'raw.csv 改了一格標籤' : 'raw.csv 改回原版');
  if (a.depth !== b.depth) out.push(`max_depth 從 ${a.depth} 改成 ${b.depth}`);
  if (sim.decl.np && a.np !== b.np) out.push(`新參數從${npVal(a.np)}改成${npVal(b.np)}`);
  return out;
}

// 依這次 repro 的實際狀態判斷試出了哪幾種情況，說明裡的值全部取自目前狀態。
function missionHits(sim) {
  const s = sim.status;
  const { prev, ws } = sim;
  const model = sim.train.model;
  const hits = [];
  if (!sim.decl.np && s.train === 'skip' && prev.np !== ws.np && model.np !== ws.np) {
    hits.push({ id: 'np', fwd: prev.np === 'old' && ws.np === 'new', text: `新參數從${npVal(prev.np)}換成${npVal(ws.np)}，train 卻寫著 didn't change, skipping，模型還是用${npVal(model.np)}做的，而且沒有任何錯誤訊息。dvc.yaml 沒宣告的參數，DVC 看不見它變了（第 04 節）。把「train 宣告了新參數」打開，再換一次值，train 就會重跑：結果翻轉，只差在宣告。` });
  }
  if (s.evalr !== 'run' && sim.evalr.of && sim.prevModel
    && modelId(sim.prevModel) !== modelId(model) && modelId(sim.evalr.of) !== modelId(model)) {
    const how = s.evalr === 'skip' ? '寫著 didn\'t change, skipping' : '從 cache 撈回以前的結果';
    hits.push({ id: 'eval', text: `模型從「${modelLabel(sim.prevModel)}」換成「${modelLabel(model)}」，評估卻${how}，留下的評估結果是「${modelLabel(sim.evalr.of)}」那個模型的。它沒宣告吃 model.pkl，模型怎麼換它都看不見（第 04 節：宣告過的東西任何一個變了才需要重跑）。把「評估宣告吃 model.pkl」打開再試，它會跟著 train 重跑。` });
  }
  if (s.train === 'cached') {
    const ch = declaredChanges(sim);
    const combo = `${dataLabel(ws.data)}、max_depth ${ws.depth}${sim.decl.np ? `、${npLabel(ws.np)}` : ''}`;
    let text = `${ch.length ? `你把${/^[\x21-\x7e]/.test(ch[0]) ? ' ' : ''}${ch.join('、')}，` : ''}train 要比對的組合（${combo}）以前跑過，所以是 is cached：DVC 直接把當時的模型撈回來，不用再訓練一次（第 05 節）。來回切換比較時，第二次之後都不用等。`;
    if (model.np !== ws.np) text += `不過新參數沒宣告，撈回來的模型用的是${npVal(model.np)}，工作區是${npVal(ws.np)}。`;
    hits.push({ id: 'cached', text });
  }
  if (s.prep === 'run' && s.train === 'run') {
    hits.push({ id: 'data', text: 'raw.csv 改了一格標籤，prepare 和 train 都重跑；只改參數時 prepare 會跳過（第 05 節）。前面的步驟越重，「只改參數就不動它」省下的越多。' });
  }
  return hits;
}

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);

  const store = ctx.persist('sim', {
    default: { guess: null, q2: null, q2tries: 0, done: {}, npFwd: false, again: false },
    version: 2,
    validate: (v) => v && typeof v === 'object'
      && (v.guess === null || v.guess === 'run' || v.guess === 'skip')
      && (v.q2 === null || Q2.options.some((o) => o.id === v.q2))
      && Number.isInteger(v.q2tries) && v.q2tries >= 0
      && v.done && typeof v.done === 'object'
      && Object.values(v.done).every((t) => typeof t === 'string')
      && (v.npFwd === undefined || typeof v.npFwd === 'boolean')
      && (v.again === undefined || typeof v.again === 'boolean'),
  });
  let st = { npFwd: false, again: false, ...store.get(), done: { ...store.get().done } };
  const save = () => store.set({ ...st, done: { ...st.done } });

  let sim = freshSim({ np: false, model: false });
  let touched = null;   // 剛動過的控制項：'np'／'model'（宣告）、'ws'、'repro'、'restart'
  let justHit = [];     // 這次 repro 新試出來的任務

  // ── 先猜 ──
  const GUESS_LABEL = { run: '重跑，模型換成新值做的', skip: '跳過，模型還是舊值做的' };
  const guessOpts = shuffle([{ id: 'run' }, { id: 'skip' }]);
  const guessBtns = h('div', { class: 'rs-btns' });
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtnEls = guessOpts.map((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, GUESS_LABEL[g.id]);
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

  // ── 控制項（每個控制項正下方一行跟著變的結論） ──
  const now = () => h('p', { class: 'rs-now', 'aria-live': 'polite' });
  const sw = (labelText, sub, onToggle) => {
    const input = h('input', { type: 'checkbox' });
    input.addEventListener('change', () => onToggle(input.checked));
    const lab = h('label', { class: 'rs-sw' }, input, h('span', {}, labelText, sub ? h('small', {}, sub) : null));
    return { input, lab, line: now() };
  };
  const flash = h('p', { class: 'rs-flash', role: 'status', hidden: true });
  const msFlash = h('div', { class: 'rs-flash', 'aria-live': 'polite', hidden: true });

  const onDecl = (key, val) => {
    const decl = { ...sim.decl, [key]: val };
    sim = freshSim(decl);
    touched = key;
    justHit = [];
    flash.hidden = false;
    flash.textContent = '改了 dvc.yaml 的宣告：示意管線回到起點（資料原版、max_depth 4、新參數舊值，評估還沒跑過）。';
    msFlash.hidden = true;
    renderAll();
  };
  const swDeclNp = sw('train 宣告了新參數', '關掉＝只宣告 max_depth', (v) => onDecl('np', v));
  const swDeclModel = sw('評估宣告吃 model.pkl', '關掉＝只宣告評估程式和 data/test.csv', (v) => onDecl('model', v));

  const onWs = (key, val) => {
    sim.ws[key] = val;
    touched = 'ws';
    justHit = [];
    flash.hidden = true;
    msFlash.hidden = true;   // 那段說明寫的是上一次 repro 的數值，工作區一改就收起來
    renderAll();
  };
  const swData = sw('raw.csv 改了一格標籤', '關掉＝資料原版', (v) => onWs('data', v ? 'v2' : 'v1'));
  const swNp = sw('新參數換成新值', '關掉＝舊值', (v) => onWs('np', v ? 'new' : 'old'));
  const swNpVal = swNp.input;
  const depthSel = h('select', { 'aria-label': 'max_depth' }, ...DEPTHS.map((d) => h('option', { value: String(d) }, String(d))));
  depthSel.addEventListener('change', () => onWs('depth', Number(depthSel.value)));
  const depthRow = h('label', { class: 'rs-sel' }, h('span', {}, 'max_depth'), depthSel);
  const depthLine = now();

  const diffList = h('ul', { class: 'rs-diff' });
  const reproBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' }, '按 dvc repro');
  const restartBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '管線回到起點');
  const runCount = h('small', {});
  const reproLine = now();

  // ── 結果 ──
  const stages = h('ul', { class: 'rs-stages', 'aria-label': '這次 dvc repro 每一步做了什麼' });
  const match = h('ul', { class: 'rs-match' });
  const sum = h('p', { class: 'rs-sum', role: 'status' });

  // ── 試出來的 ──
  const msList = h('ol', { class: 'rs-ms' });

  // ── 最後一小題 ──
  const q2Opts = shuffle(Q2.options);
  const q2Btns = h('div', { class: 'rs-btns rs-col' });
  const q2Msg = h('p', { 'aria-live': 'polite' });
  const q2Settled = () => st.q2 === Q2.answer || st.q2tries >= 2;
  const q2BtnEls = q2Opts.map((o) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, o.text);
    b.addEventListener('click', () => {
      if (q2Settled()) return;
      st.q2 = o.id;
      if (o.id !== Q2.answer) st.q2tries += 1;
      save();
      renderAll();
    });
    q2Btns.append(b);
    return [o.id, b];
  });

  const resetAll = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const foot = h('small', {});

  const tool = h('div', { class: 'rs-tool' },
    h('div', { class: 'rs-grid' },
      h('div', { class: 'rs-box' }, h('p', { class: 'rs-h' }, 'dvc.yaml 宣告了什麼'),
        swDeclNp.lab, swDeclNp.line, swDeclModel.lab, swDeclModel.line),
      h('div', { class: 'rs-box' }, h('p', { class: 'rs-h' }, '工作區：你改了什麼'),
        swData.lab, swData.line, depthRow, depthLine, swNp.lab, swNp.line)),
    flash,
    h('div', { class: 'rs-box' },
      h('div', { class: 'rs-act' }, reproBtn, restartBtn, runCount), reproLine,
      h('p', { class: 'rs-h' }, '跟上次 dvc repro 比，工作區改了'), diffList),
    h('div', { class: 'rs-box', 'aria-live': 'polite' },
      h('p', { class: 'rs-h' }, '這次 dvc repro：prepare → train → 評估'), stages, match, sum, msFlash,
      h('p', { class: 'rs-fine' }, '這是簡化的示意，不是實測：每一步只比對自己宣告過的東西，對得上就跳過、對不上才跑、以前跑過的組合從 cache 撈回，規則照第 04、05 節；訊息字句取自課文。prepare 的產物當成一整份，評估 stage 是假設你請人加上的；課文沒有的數字（各組合的分數、耗時）不顯示。')),
    h('div', { class: 'rs-box' },
      h('p', { class: 'rs-h' }, '試試看，把這四種情況都按出來'), msList),
    h('div', { class: 'rs-box' },
      h('p', {}, h('strong', {}, '最後一小題：'), Q2.q), q2Btns, q2Msg));

  el.append(h('div', { class: 'rs' }, guessBox, tool, h('div', { class: 'rs-foot' }, foot, resetAll)));

  function checkMissions() {
    // 新試出來的任務，或第一次照題目的方向（舊值換成新值）試出 np，都顯示這次 repro 的說明
    const fresh = missionHits(sim).filter((x) => !st.done[x.id] || (x.id === 'np' && x.fwd && !st.npFwd));
    justHit = fresh.map((x) => MISSIONS.find((y) => y.id === x.id).text);
    fresh.forEach((x) => {
      st.done[x.id] = x.text;
      if (x.id === 'np' && x.fwd) st.npFwd = true;
    });
    if (!fresh.length) { msFlash.hidden = true; return; }
    save();
    msFlash.replaceChildren(...fresh.map((x) => {
      const m = MISSIONS.find((y) => y.id === x.id);
      let extra = '';
      if (x.id === 'np' && st.guess) {
        if (!x.fwd) extra = '（題目問的是從舊值換成新值；這次是從新值換回舊值，train 一樣被跳過。）';
        else if (st.again) extra = `你這次重猜的是「${GUESS_LABEL[st.guess]}」，不過你按過「全部重來」，這是看過答案之後的重答，不算數。這次 train 是跳過，模型還是舊值做的。`;
        else extra = st.guess === 'skip'
          ? '你一開始猜的是「跳過，模型還是舊值做的」，這次 train 確實跳過，模型也確實是舊值做的。'
          : '你一開始猜的是「重跑」，這次 train 其實是跳過，模型還是舊值做的。';
      }
      return h('p', {}, h('strong', {}, `試出來了：${m.text}。`), extra, x.text);
    }));
    msFlash.hidden = false;
  }

  reproBtn.addEventListener('click', () => {
    repro(sim);
    touched = 'repro';
    flash.hidden = true;
    checkMissions();
    renderAll();
  });
  restartBtn.addEventListener('click', () => {
    sim = freshSim(sim.decl);
    touched = 'restart';
    justHit = [];
    flash.hidden = false;
    flash.textContent = '示意管線回到起點（資料原版、max_depth 4、新參數舊值，評估還沒跑過）。dvc.yaml 的宣告照你現在的設定。';
    msFlash.hidden = true;
    renderAll();
  });
  resetAll.addEventListener('click', () => {
    const seen = st.again || st.guess != null;   // 猜過就已經打開過模擬，看得到答案
    store.reset();
    st = { guess: null, q2: null, q2tries: 0, done: {}, npFwd: false, again: seen };
    if (seen) save();
    sim = freshSim({ np: false, model: false });
    touched = null;
    justHit = [];
    flash.hidden = true;
    msFlash.hidden = true;
    renderAll();
    guessBtnEls[0][1].focus();
  });

  function renderAll() {
    // 先猜
    const okWord = st.again ? '猜好了（你按過「全部重來」，這是看過答案之後的重答，不算數）。' : '猜好了。';
    for (const [id, b] of guessBtnEls) {
      b.setAttribute('aria-pressed', String(st.guess === id));
      b.disabled = st.guess != null;
    }
    if (st.guess == null) {
      guessMsg.textContent = st.again
        ? '你按過「全部重來」，之前已經看過這一題的答案；這次重猜只是重新打開下面的示意管線，不算猜對猜錯。'
        : '猜完會打開下面的示意管線，自己試一次就知道。';
    } else if (st.npFwd && st.again) {
      guessMsg.textContent = `你這次重猜的是「${GUESS_LABEL[st.guess]}」（這是看過答案之後的重答，不算數）。下面試出來的是：train 沒宣告新參數時，新參數從舊值換成新值，train 被跳過，模型還是舊值做的。`;
    } else if (st.npFwd) {
      guessMsg.textContent = st.guess === 'skip'
        ? '你猜的是「跳過」，下面已經試出來：train 沒宣告新參數時，新參數從舊值換成新值，train 確實被跳過，模型還是舊值做的。'
        : '你猜的是「重跑」，下面試出來的是：train 沒宣告新參數時，新參數從舊值換成新值，train 被跳過，模型還是舊值做的。';
    } else if (sim.decl.np) {
      guessMsg.textContent = `${okWord}現在「train 宣告了新參數」是打開的，跟題目不一樣；要看題目的情況，先把它關掉（管線會回到起點），再把新參數換成新值，按 repro。${st.done.np ? '你已經試過從新值換回舊值，train 一樣被跳過。' : ''}`;
    } else if (sim.train.model.np === 'new') {
      guessMsg.textContent = `${okWord}${st.done.np ? '你試出來的是從新值換回舊值，train 一樣被跳過；' : ''}題目問的是從舊值換成新值，可是現在的模型已經是新值做的，跟題目的起點不一樣：按「管線回到起點」，再把新參數換成新值，按 repro。`;
    } else {
      // 模型是舊值做的；照題目的方向要「上次 repro 是舊值、這次是新值」
      const pre = `${okWord}${st.done.np ? '你試出來的是從新值換回舊值，train 一樣被跳過。' : ''}`;
      const other = [];
      if (sim.ws.data !== sim.last.data) other.push('raw.csv');
      if (sim.ws.depth !== sim.last.depth) other.push('max_depth');
      if (sim.last.np === 'new') {
        guessMsg.textContent = `${pre}現在的模型是舊值做的，可是上次 repro 時新參數已經是新值，不是從舊值換起：按「管線回到起點」，再把新參數換成新值，按 repro。`;
      } else if (other.length) {
        guessMsg.textContent = `${pre}題目只換新參數，可是你也改了 ${other.join(' 和 ')}，train 要比對的東西也變了，跟題目不一樣：把 ${other.join(' 和 ')} 改回上次 repro 的樣子${sim.ws.np === 'new' ? '' : '、把新參數換成新值'}，再按 repro。`;
      } else if (sim.ws.np === 'new') {
        guessMsg.textContent = `${pre}train 沒宣告新參數、模型是舊值做的，新參數也已經換成新值，跟題目一樣：按 repro 看看。`;
      } else {
        guessMsg.textContent = `${pre}下面的 train 沒宣告新參數、模型是舊值做的，跟題目一樣：把新參數換成新值，按 repro 看看。`;
      }
    }
    tool.hidden = st.guess == null;

    // 控制項
    swDeclNp.input.checked = sim.decl.np;
    swDeclModel.input.checked = sim.decl.model;
    swData.input.checked = sim.ws.data === 'v2';
    swNp.input.checked = sim.ws.np === 'new';
    depthSel.value = String(sim.ws.depth);

    const base = sim.runs ? '跟上次 dvc repro 比' : '跟起點比';
    const last = sim.last;
    swDeclNp.line.textContent = sim.decl.np
      ? 'train 現在比對：切好的資料、max_depth、新參數。'
      : 'train 現在比對：切好的資料、max_depth（新參數不在裡面）。';
    swDeclModel.line.textContent = sim.decl.model
      ? '評估現在比對：評估程式、data/test.csv、model.pkl。'
      : '評估現在比對：評估程式、data/test.csv（model.pkl 不在裡面）。';
    swData.line.textContent = `${base}：${sim.ws.data === last.data
      ? `沒變（${dataLabel(sim.ws.data).slice(2)}）`
      : `${dataLabel(last.data).slice(2)} → ${dataLabel(sim.ws.data).slice(2)}`}。prepare 宣告了 raw.csv。`;
    depthLine.textContent = `${base}：${sim.ws.depth === last.depth
      ? `沒變（${sim.ws.depth}）`
      : `${last.depth} → ${sim.ws.depth}`}。train 宣告了 max_depth。`;
    swNp.line.textContent = `${base}：${sim.ws.np === last.np
      ? `沒變（${npVal(sim.ws.np)}）`
      : `${npVal(last.np)} → ${npVal(sim.ws.np)}`}。train ${sim.decl.np ? '宣告了' : '沒宣告'}新參數。`;

    const diffs = [];
    if (sim.ws.data !== last.data) diffs.push(`資料：${dataLabel(last.data).slice(2)} → ${dataLabel(sim.ws.data).slice(2)}`);
    if (sim.ws.depth !== last.depth) diffs.push(`max_depth：${last.depth} → ${sim.ws.depth}`);
    if (sim.ws.np !== last.np) diffs.push(`新參數：${npVal(last.np)} → ${npVal(sim.ws.np)}`);
    diffList.replaceChildren(...(diffs.length ? diffs : ['什麼都沒改']).map((t) => h('li', {}, t)));
    runCount.textContent = sim.runs ? `已按 ${sim.runs} 次` : '';
    const shortRun = STAGE_NAMES.map(([k]) => STATUS_SHORT[sim.status[k]]);
    reproLine.textContent = !sim.runs
      ? `還沒按。工作區跟起點比：${diffs.length ? diffs.join('；') : '什麼都沒改'}。`
      : `上次 dvc repro：prepare ${shortRun[0]}、train ${shortRun[1]}、評估 ${shortRun[2]}。${diffs.length ? `之後工作區又改了 ${diffs.length} 處，還沒按。` : ''}`;

    // 每一步
    stages.replaceChildren(...STAGE_NAMES.map(([k, n]) => {
      const [txt, cls] = STATUS[sim.status[k]];
      return h('li', { class: `rs-st ${cls}` }, h('b', {}, n), h('span', {}, txt));
    }));

    // 對得上嗎
    const model = sim.train.model;
    const mOk = modelId(model) === modelId(sim.ws);
    const items = [
      h('li', { class: mOk ? 'is-ok' : 'is-bad' },
        h('strong', {}, mOk ? '模型跟上工作區了' : '模型沒跟上工作區'),
        `模型是照「${modelLabel(model)}」做的；工作區現在是「${modelLabel(sim.ws)}」。`),
    ];
    let eOk = null;
    if (!sim.evalr.of) {
      items.push(h('li', {}, h('strong', {}, '評估還沒跑過'), '評估 stage 剛加上，還沒有收據。'));
    } else {
      eOk = modelId(sim.evalr.of) === modelId(model);
      items.push(h('li', { class: eOk ? 'is-ok' : 'is-bad' },
        h('strong', {}, eOk ? '評估結果是現在這個模型的' : '評估結果不是現在這個模型的'),
        `評估的是「${modelLabel(sim.evalr.of)}」那個模型。`));
    }
    match.replaceChildren(...items);

    let tone = '';
    let text;
    const s = sim.status;
    if (!sim.runs) text = '改好工作區後按 dvc repro，這裡會說明每一步為什麼重跑或跳過。';
    else if (diffs.length) text = '工作區又改了，還沒按 dvc repro：上面是上一次的結果。';
    else if (!mOk) {
      // 只有沒宣告的新參數會讓模型跟工作區不一樣（資料與 max_depth 都有宣告）
      tone = 'is-bad';
      const how = s.train === 'cached' ? '從 cache 撈回以前的模型' : '被跳過';
      text = `train ${how}，模型用的是${npLabel(model.np)}，工作區是${npLabel(sim.ws.np)}，整串卻沒有任何錯誤訊息：dvc.yaml 沒宣告的參數，DVC 看不見它不一樣。`;
    } else if (eOk === false) {
      tone = 'is-bad';
      text = `評估結果是「${modelLabel(sim.evalr.of)}」那個模型的，現在的模型是「${modelLabel(model)}」，也沒有任何錯誤訊息：評估沒宣告吃 model.pkl，看不見模型換過。`;
    } else if (s.prep === 'skip' && s.train === 'skip' && s.evalr === 'skip') { tone = 'is-ok'; text = '宣告過的東西都沒變，三步都跳過，什麼都沒跑。'; }
    else if (s.train === 'cached') { tone = 'is-ok'; text = 'train 是 is cached：這組組合以前算過，DVC 直接把當時的模型撈回來，不用再訓練一次。模型和評估結果都跟上工作區。'; }
    else { tone = 'is-ok'; text = '該跑的跑了、沒變的跳過：模型和評估結果都跟上工作區。'; }
    sum.className = `rs-sum ${tone}`;
    sum.textContent = text;

    // 每個控制項正下方那一行補上整體結論（手機上結果區在一個畫面以外）
    let whole;
    if (!sim.runs) whole = `整體：還沒按 repro，工作區跟起點比${diffs.length ? `改了 ${diffs.length} 處` : '什麼都沒改'}。`;
    else if (diffs.length) whole = `整體：工作區改了 ${diffs.length} 處、還沒按 repro，下面的結果還是上一次的。`;
    else if (!mOk) whole = `整體：模型沒跟上工作區（模型用${npVal(model.np)}，工作區是${npVal(sim.ws.np)}），沒有任何錯誤訊息。`;
    else if (eOk === false) whole = '整體：模型跟上了，評估結果卻不是現在這個模型的，沒有任何錯誤訊息。';
    else if (eOk === null) whole = '整體：模型跟上工作區，評估還沒跑過。';
    else whole = '整體：模型和評估結果都跟上工作區。';
    const reset = sim.runs === 0 && (touched === 'np' || touched === 'model' || touched === 'restart')
      ? '管線剛回到起點（資料原版、max_depth 4、新參數舊值，評估還沒跑過）。' : '';
    const hit = touched === 'repro' && justHit.length ? `試出來了：${justHit.join('；')}（說明在下面）。` : '';
    const add = (line, own, noWhole = false) => { line.textContent = `${line.textContent}${own ? reset : ''}${noWhole ? '' : whole}${own ? hit : ''}`; };
    add(swDeclNp.line, touched === 'np');
    add(swDeclModel.line, touched === 'model');
    add(swData.line, false);
    add(depthLine, false);
    add(swNp.line, false);
    add(reproLine, touched === 'repro' || touched === 'restart', !sim.runs || diffs.length > 0);   // 這兩種情況前半句已經說了還沒按

    // 試出來的
    msList.replaceChildren(...MISSIONS.map((m) => {
      const done = st.done[m.id];
      return h('li', { class: done ? 'is-done' : '' },
        h('span', { class: 'rs-mk' }, done ? '✓ 試出來了' : '○ 還沒'), m.text,
        done ? h('p', {}, m.general) : null);
    }));

    // 最後一小題：第一次答錯只給提示，第二次答錯才給答案
    const settled = q2Settled();
    for (const [id, b] of q2BtnEls) {
      b.setAttribute('aria-pressed', String(st.q2 === id));
      b.disabled = settled;
    }
    if (st.q2 == null) q2Msg.textContent = '';
    else if (st.q2 === Q2.answer) {
      q2Msg.innerHTML = st.again
        ? `<strong>答案就是這個。</strong>（你按過「全部重來」，這是看過答案之後的重答，不算數。）${Q2.explain}`
        : `<strong>對。</strong>${Q2.explain}`;
    }
    else if (st.q2tries < 2) q2Msg.innerHTML = `<strong>還不對。</strong>${Q2.hint}想好了再選一次。`;
    else q2Msg.innerHTML = `<strong>還是不對。</strong>答案是「${Q2.options.find((o) => o.id === Q2.answer).text}」。${Q2.explain}`;

    const n = MISSIONS.filter((m) => st.done[m.id]).length;
    foot.textContent = `試出來 ${n}／${MISSIONS.length} 種情況`;
    resetAll.disabled = st.guess == null;
  }

  renderAll();
}
