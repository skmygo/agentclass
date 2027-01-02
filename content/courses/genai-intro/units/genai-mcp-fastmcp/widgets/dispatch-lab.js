// 分派模擬台：讀者先猜「黏著分派下副本 A 重啟，舊客戶端接下來那一發會怎樣」，
// 再自己調副本數、分派方式、客戶端、要不要中途重啟 A，畫面即時列出每一發落在哪一台、哪一發卡住，
// 以及每台副本收到了什麼、記不記得 session。調到結果翻轉時，說明看到了什麼、代表什麼。
// 規則只用本單元第 03 節：session 只活在發它的那台記憶體裡，走錯台就是 Session not found；
// 黏著分派讓帶 session 的請求回到發它的那台；副本重啟，上面的 session 全滅；新協定每一發自帶一切。
// 2 台副本的落點與結果對得上第 03 節的實測（新：A、B、A 全部成功；舊輪流：第 2 發到 B 卡住；舊黏著：6 發全送 A）。
// 1 台、3 台與重啟是照同一條規則推的，畫面上會說明是簡化的示意。

const REPLICAS = ['A', 'B', 'C'];
const NEW_REQS = ['自我介紹（server/discover）', '列工具', '呼叫 add'];
const OLD_REQS = ['握手，拿到 session', '通知握手完成', '開一條長連線', '列工具', '呼叫 add', '結束 session'];
const RESTART_BEFORE = 3; // 第 3 發送出前，副本 A 重啟一次

const CLIENTS = [
  { id: 'new', label: '只有新協定' },
  { id: 'old', label: '只有舊協定' },
  { id: 'both', label: '新舊都有' },
];
const DISPATCH = [
  { id: 'rr', label: '輪流分派' },
  { id: 'sticky', label: '黏著分派' },
];

// 猜完之後的起始狀態＝題目的情況
const START = { n: 2, dispatch: 'sticky', client: 'old', restart: true };
const DEFAULT = { guess: null, ...START, done: {}, seen: false, reguess: false };

const MISSIONS = [
  { id: 'wrong', text: '只改分派方式，讓舊客戶端改成卡在「走錯台」' },
  { id: 'sticky', text: '副本 2 台以上，讓舊客戶端 6 發全部走完' },
  { id: 'onebox', text: '用輪流分派，讓舊客戶端也走完' },
  { id: 'free', text: '保留 A 重啟、2 台以上、輪流分派，讓每個客戶端都走完' },
];

const CSS = `
.gmd { display: grid; gap: .85rem; }
.gmd-guess { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.gmd-guess p { margin: 0; line-height: 1.65; }
.gmd-guess-btns { display: flex; flex-wrap: wrap; gap: .5rem; }
.gmd-guess-btns .ac-btn { min-height: 44px; min-width: 8rem; justify-content: center; }
.gmd-guess-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); font-weight: 700; }
.gmd-guess-btns .ac-btn:disabled { cursor: default; }
.gmd-tool { display: grid; gap: .85rem; }
.gmd-tool[hidden] { display: none; }
.gmd-ctl { display: grid; gap: .7rem; }
.gmd-row { display: grid; gap: .3rem; }
.gmd-lab { margin: 0; font-size: .9rem; font-weight: 700; color: var(--ac-fg); }
.gmd-row .ac-choice__btn { min-height: 44px; }
.gmd-sw { display: flex; align-items: center; justify-content: space-between; gap: .75rem; width: 100%; min-height: 44px; padding: .45rem .7rem;
  border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); color: var(--ac-fg);
  font: inherit; text-align: left; line-height: 1.5; cursor: pointer; }
.gmd-sw:hover { border-color: var(--ac-border-strong); }
.gmd-sw:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.gmd-sw-txt { flex: 1 1 auto; min-width: 0; }
.gmd-sw-st { flex: 0 0 auto; display: inline-flex; align-items: center; gap: .35rem; font-size: .88rem; font-weight: 700; color: var(--ac-fg-muted); }
.gmd-knob { position: relative; width: 2.4rem; height: 1.35rem; border-radius: 999px; background: var(--ac-surface-2); border: 1px solid var(--ac-border-strong); }
.gmd-knob::after { content: ""; position: absolute; top: 2px; left: 2px; width: calc(1.35rem - 6px); height: calc(1.35rem - 6px); border-radius: 50%; background: var(--ac-fg-muted); transition: left .15s; }
.gmd-sw[aria-checked="true"] .gmd-knob { background: var(--ac-accent); border-color: var(--ac-accent); }
.gmd-sw[aria-checked="true"] .gmd-knob::after { left: calc(100% - 1.35rem + 4px); background: var(--ac-bg); }
.gmd-sw[aria-checked="true"] .gmd-sw-st { color: var(--ac-fg); }
@media (prefers-reduced-motion: reduce) { .gmd-knob::after { transition: none; } }
.gmd-res { display: grid; gap: .75rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.gmd-lanes { display: grid; gap: .75rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr)); }
.gmd-lane { display: grid; gap: .4rem; align-content: start; min-width: 0; }
.gmd-lane h4 { margin: 0; font-size: .95rem; }
.gmd-reqs { display: grid; gap: .25rem; margin: 0; padding: 0; list-style: none; }
.gmd-req { display: grid; grid-template-columns: 1.6rem minmax(0, 1fr) auto; gap: .2rem .5rem; align-items: center;
  padding: .35rem .5rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .9rem; line-height: 1.45; }
.gmd-req .gmd-no { color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.gmd-req .gmd-name { min-width: 0; overflow-wrap: anywhere; }
.gmd-req .gmd-st { font-weight: 700; white-space: nowrap; text-align: right; }
.gmd-req .gmd-at { grid-column: 2 / 4; font-size: .82rem; color: var(--ac-fg-muted); }
.gmd-req.is-ok .gmd-st { color: var(--ac-ok); }
.gmd-req.is-fail { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gmd-req.is-fail .gmd-st { color: var(--ac-danger); }
.gmd-req.is-skip { opacity: .55; }
.gmd-pill { display: inline-block; min-width: 1.5rem; padding: 0 .35rem; margin-right: .25rem; border-radius: 4px; text-align: center; font-weight: 700; color: var(--ac-bg); }
.gmd-pill--A { background: var(--ac-cat-1); }
.gmd-pill--B { background: var(--ac-cat-2); }
.gmd-pill--C { background: var(--ac-cat-3); }
.gmd-verdict { margin: 0; padding: .5rem .7rem; border-left: 4px solid var(--ac-ok); background: var(--ac-ok-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.65; font-size: .92rem; }
.gmd-verdict.is-fail { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gmd-verdict strong { display: block; }
.gmd-boxes-h { margin: 0; font-size: .95rem; font-weight: 700; }
.gmd-boxes { display: grid; gap: .5rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 9.5rem), 1fr)); margin: 0; padding: 0; list-style: none; }
.gmd-box { display: grid; gap: .2rem; padding: .45rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .88rem; line-height: 1.5; }
.gmd-box b { font-size: .95rem; }
.gmd-box .gmd-mem { color: var(--ac-fg-muted); }
.gmd-box .gmd-rs { color: var(--ac-warn); font-weight: 700; }
.gmd-now { margin: .1rem 0 0; font-size: .88rem; line-height: 1.6; color: var(--ac-fg); }
.gmd-now span { display: block; }
.gmd-now .gmd-now-chg { font-weight: 700; }
.gmd-now .gmd-now-all { color: var(--ac-fg-muted); }
.gmd-fine { margin: 0; font-size: .82rem; line-height: 1.6; color: var(--ac-fg-muted); }
.gmd-flash { margin: 0; padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); line-height: 1.65; }
.gmd-flash[hidden] { display: none; }
.gmd-ms { display: grid; gap: .45rem; }
.gmd-ms-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.gmd-ms-head p { margin: 0; font-weight: 700; }
.gmd-ms-head .ac-btn, .gmd-ask-head button { min-height: 44px; }
.gmd-ms ol { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.gmd-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); line-height: 1.6; }
.gmd-ms li.is-done { border-color: var(--ac-ok); }
.gmd-ms li .gmd-mst { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.gmd-ms li.is-done .gmd-mst { color: var(--ac-ok); }
.gmd-ms li p { margin: .3rem 0 0; font-size: .92rem; }
.gmd-ask { display: grid; gap: .4rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.gmd-ask-head { display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
.gmd-ask-head p { margin: 0; font-size: .85rem; color: var(--ac-fg-muted); }
.gmd-ask summary { min-height: 44px; padding: .4rem 0; font-weight: 700; cursor: pointer; line-height: 1.5; }
.gmd-ask:not([open]) { gap: 0; }
.gmd-ask blockquote { margin: 0; padding: .5rem .7rem; border-left: 3px solid var(--ac-accent); background: var(--ac-bg); line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; }
`;

// 跑一個客戶端：回傳每一發的落點與結果，以及每台副本收到了什麼、最後記不記得 session。
function runLane(kind, st) {
  const reps = REPLICAS.slice(0, st.n);
  const reqs = kind === 'new' ? NEW_REQS : OLD_REQS;
  const mem = Object.fromEntries(reps.map((r) => [r, false])); // 這台記不記得舊客戶端的 session
  const got = Object.fromEntries(reps.map((r) => [r, []]));
  let turn = 0;
  let holder = null;
  let stopped = false;
  let fail = null;
  const rows = reqs.map((label, i) => {
    const no = i + 1;
    if (stopped) return { no, label, status: 'skip' };
    const restartedNow = st.restart && no === RESTART_BEFORE;
    if (restartedNow) mem.A = false;
    const carries = kind === 'old' && i > 0;
    let at;
    if (st.dispatch === 'sticky' && carries && holder) at = holder;
    else { at = reps[turn % reps.length]; turn += 1; }
    got[at].push(no);
    const afterRestart = st.restart && no >= RESTART_BEFORE && at === 'A';
    if (kind === 'old' && i === 0) {
      holder = at; mem[at] = true;
      return { no, label, at, status: 'ok', afterRestart };
    }
    if (carries && !mem[at]) {
      stopped = true;
      fail = { no, at, reason: at === holder ? 'restart' : 'wrong', holder };
      return { no, label, at, status: 'fail', afterRestart };
    }
    return { no, label, at, status: 'ok', afterRestart };
  });
  return { kind, rows, fail, ok: !fail, got, mem, holder, total: reqs.length };
}

function simulate(st) {
  const lanes = [];
  if (st.client !== 'old') lanes.push(runLane('new', st));
  if (st.client !== 'new') lanes.push(runLane('old', st));
  return { st: { ...st }, lanes, allOk: lanes.every((l) => l.ok), old: lanes.find((l) => l.kind === 'old') || null };
}

const laneName = (k) => (k === 'new' ? '新協定的客戶端' : '舊協定的客戶端');

export function mount(el, ctx) {
  const { h, choiceGroup, copyButton } = ctx.lib;
  ctx.css(CSS);

  const store = ctx.persist('lab', {
    default: DEFAULT,
    version: 1,
    validate: (v) => v && typeof v === 'object'
      && [1, 2, 3].includes(v.n) && DISPATCH.some((d) => d.id === v.dispatch) && CLIENTS.some((c) => c.id === v.client)
      && typeof v.restart === 'boolean'
      && (v.guess === null || v.guess === 'ok' || v.guess === 'stuck') && v.done && typeof v.done === 'object'
      && (v.seen === undefined || typeof v.seen === 'boolean')
      && (v.reguess === undefined || typeof v.reguess === 'boolean'),
  });
  let s = { ...DEFAULT, ...store.get(), done: { ...store.get().done } };
  // 看過答案（猜過一次）就記住，「全部重來」也不清掉；舊存檔沒有 seen 欄位時，猜過就算看過。
  s.seen = !!s.seen || s.guess != null;
  // 目前這一次操作：動了哪個控制項、動之前與之後的模擬結果、新完成了哪些任務（控制項下方的結論行用）。
  let action = null;
  const save = () => store.set({ ...s, done: { ...s.done } });

  // ---- 先猜 ----
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtns = h('div', { class: 'gmd-guess-btns' });
  const guessOpts = [{ id: 'ok', label: '照樣成功' }, { id: 'stuck', label: '會卡住' }];
  if (Math.random() < 0.5) guessOpts.reverse();
  guessOpts.forEach((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', 'data-guess': g.id }, g.label);
    b.addEventListener('click', () => {
      if (s.guess != null) return;
      s = { ...DEFAULT, done: {}, guess: g.id, seen: true, reguess: s.seen };
      action = null;
      save();
      syncControls();
      renderAll();
      tool.querySelector('button')?.focus();
    });
    guessBtns.append(b);
  });
  const guessBox = h('div', { class: 'gmd-guess' },
    h('p', {}, h('strong', {}, '先猜一下：'),
      '兩台副本，負載平衡器用黏著分派，還沒升級的舊客戶端一直都能正常使用。'
      + '某次它才送到一半，副本 A 重啟了一次。它接下來送到 A 的那一發，會怎樣？'),
    guessBtns, guessMsg);

  // ---- 控制項 ----
  const onChange = (key, val) => {
    if (s[key] === val) return;
    const before = simulate(s);
    s[key] = val;
    const after = simulate(s);
    action = { key, before, after, hits: react(key, before, after) };
    save();
    renderAll();
  };

  const nPick = choiceGroup([1, 2, 3].map((n) => ({ id: String(n), label: `${n} 台` })), {
    label: '副本數', value: String(s.n), variant: 'seg', onChange: (id) => { if (id) onChange('n', Number(id)); },
  });
  const dPick = choiceGroup(DISPATCH, {
    label: '負載平衡器怎麼分派', value: s.dispatch, variant: 'seg', onChange: (id) => { if (id) onChange('dispatch', id); },
  });
  const cPick = choiceGroup(CLIENTS, {
    label: '有哪些客戶端', value: s.client, variant: 'pill', onChange: (id) => { if (id) onChange('client', id); },
  });
  const rsWord = h('span', {});
  const rsBtn = h('button', { type: 'button', role: 'switch', class: 'gmd-sw', 'aria-checked': 'false' },
    h('span', { class: 'gmd-sw-txt' }, `送到一半（第 ${RESTART_BEFORE} 發送出前），副本 A 重啟一次`),
    h('span', { class: 'gmd-sw-st' }, rsWord, h('span', { class: 'gmd-knob', 'aria-hidden': 'true' })));
  rsBtn.addEventListener('click', () => onChange('restart', !s.restart));

  const nowLine = {
    n: h('p', { class: 'gmd-now', 'aria-live': 'polite' }), dispatch: h('p', { class: 'gmd-now', 'aria-live': 'polite' }),
    client: h('p', { class: 'gmd-now', 'aria-live': 'polite' }), restart: h('p', { class: 'gmd-now', 'aria-live': 'polite' }),
  };
  const ctl = h('div', { class: 'gmd-ctl' },
    h('div', { class: 'gmd-row' }, h('p', { class: 'gmd-lab' }, '副本幾台'), nPick.el, nowLine.n),
    h('div', { class: 'gmd-row' }, h('p', { class: 'gmd-lab' }, '負載平衡器怎麼分派'), dPick.el, nowLine.dispatch),
    h('div', { class: 'gmd-row' }, h('p', { class: 'gmd-lab' }, '有哪些客戶端（各做一次「列工具＋呼叫 add」）'), cPick.el, nowLine.client),
    h('div', { class: 'gmd-row' }, rsBtn, nowLine.restart));

  // ---- 結果 ----
  const lanesEl = h('div', { class: 'gmd-lanes' });
  const boxes = h('ul', { class: 'gmd-boxes' });
  const live = h('p', { class: 'ac-sr-only', 'aria-live': 'polite' });
  const res = h('div', { class: 'gmd-res' },
    lanesEl,
    h('p', { class: 'gmd-boxes-h' }, '每台副本收到了哪幾發、舊客戶端的 session 在不在它那裡'),
    boxes, live,
    h('p', { class: 'gmd-fine' },
      '這是簡化的示意，不是實測。2 台副本下，輪流和黏著分派的落點與結果對得上第 03 節的實測；'
      + '1 台、3 台和重啟，是照同一條規則推出來的：session 只活在發它的那台記憶體裡，請求走錯台、或那台重啟過，就是 Session not found。'
      + '另外假設：輪流分派從 A 開始；兩種客戶端分開各跑一次；重啟的那台馬上回來接請求；卡住之後就不再送。'));

  // ---- 任務 ----
  const flash = h('p', { class: 'gmd-flash', hidden: true, 'aria-live': 'polite' });
  const msList = h('ol', {});
  const msCount = h('p', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  reset.addEventListener('click', () => {
    const seen = s.seen || s.guess != null;
    store.reset();
    s = { ...DEFAULT, done: {}, seen };
    action = null;
    save();
    flash.hidden = true;
    syncControls();
    renderAll();
    guessBtns.querySelector('button')?.focus();
  });
  const ms = h('div', { class: 'gmd-ms' }, h('div', { class: 'gmd-ms-head' }, msCount, reset), msList);

  // ---- 交代 ----
  const askText = () => {
    const d = s.dispatch === 'rr' ? '輪流分派' : '黏著分派';
    const who = { new: '客戶端都已經用新協定', old: '客戶端都還是舊協定、還沒升級', both: '有用新協定的客戶端，也有還沒升級的舊客戶端' }[s.client];
    const run = s.client === 'both' ? '新、舊客戶端各做一次' : '用這種客戶端做一次';
    let t = '我要把 MCP 伺服器升級成 FastMCP 4，請先在正式環境的樣子下測過再交給我。\n'
      + `正式環境：${s.n} 台副本，前面的負載平衡器用${d}；${who}。\n`
      + `請照這個樣子起伺服器，${run}「列工具＋呼叫 add」`
      + (s.restart ? '，而且在中途把其中一台重啟一次' : '') + '。\n'
      + '交回時，列出每一發落在哪一台、回了什麼；有卡住的，寫出卡在第幾發、你認為的原因。';
    if (s.n === 1) t += '\n另外請用兩台副本、輪流分派再測一次：只用一台，測不出請求走錯台的問題。';
    return t;
  };
  const askQuote = h('blockquote', {});
  const ask = h('details', { class: 'gmd-ask' },
    h('summary', {}, '可以直接貼給 AI 的交代（跟著上面的設定改）'),
    h('div', { class: 'gmd-ask-head' }, h('p', {}, '按右邊的按鈕複製'), copyButton(askText, { label: '複製這段交代' })),
    askQuote);

  const tool = h('div', { class: 'gmd-tool' }, ctl, res, flash, ms, ask);
  el.append(h('div', { class: 'gmd' }, guessBox, tool));

  // ---- 說明文字 ----
  // 一個客戶端的結果，一律從模擬結果算出來。
  function result(lane) {
    if (lane.ok) return `${lane.total} 發全部走完`;
    const f = lane.fail;
    return `卡在第 ${f.no} 發（${f.reason === 'wrong' ? `走錯台，落在 ${f.at}` : `${f.at} 重啟過`}）`;
  }
  const mark = (lane) => (lane.ok ? '✓ ' : '✗ ');
  const valueText = (key, st) => {
    if (key === 'n') return `${st.n} 台`;
    if (key === 'dispatch') return DISPATCH.find((d) => d.id === st.dispatch).label;
    if (key === 'client') return CLIENTS.find((c) => c.id === st.client).label;
    return st.restart ? '會重啟' : '不重啟';
  };
  const CTL_NAME = { n: '副本數', dispatch: '分派方式', client: '客戶端', restart: 'A 重啟' };
  const descState = (st) => `${st.n} 台、${valueText('dispatch', st)}、${valueText('client', st)}、A ${valueText('restart', st)}`;

  function why(lane) {
    if (lane.ok) {
      if (lane.kind === 'new') {
        return '每一發都自帶版本與能力，落在哪一台都接得住'
          + (s.restart ? '；A 重啟過也不影響。' : '。');
      }
      if (s.n === 1) return '只有一台，每一發都落在發 session 的那台，所以走得完；但也就沒了多副本的好處。';
      return `黏著分派讓帶著 session 的請求都回到發它的 ${lane.holder}，所以走得完。`;
    }
    const f = lane.fail;
    if (f.reason === 'wrong') {
      return `session 是 ${f.holder} 發的，這一發卻被分到 ${f.at}；${f.at} 的記憶體裡沒有這把 session。`;
    }
    return `這一發回到發 session 的 ${f.at}，可是 ${f.at} 剛重啟過，記憶體裡的 session 跟著沒了。`;
  }

  function insight(id) {
    if (id === 'wrong') {
      return '分派方式換成輪流，舊客戶端握手落在 A，下一發被輪到 B，B 不認得這把 session，這就是第 03 節實測到的 Session not found。'
        + 'session 只有發它的那台認得。';
    }
    if (id === 'sticky') {
      return '副本不只一台時，舊客戶端要走完，靠的是黏著分派：帶著 session 的請求都回到發它的那台（第 03 節實測：6 發全送 A）。'
        + '但只要那台重啟，session 照樣全滅。';
    }
    if (id === 'onebox') {
      return '只有一台時不會走錯台，輪流分派也走得完。但這樣就放棄了多副本；反過來說，只用一台測，也測不出走錯台的問題。'
        + '所以請 AI 測的時候，要照正式環境起兩台以上。';
    }
    return '只剩新協定時，每一發自帶一切，任何一台都接得住任何一發，A 重啟也不影響。客戶端全部升級之後，一般的輪流分派就夠了；'
      + '只要還有舊客戶端，就得替它們留黏著分派。';
  }

  function missionsMet(st, sim) {
    const o = sim.old;
    return {
      wrong: !!(o && o.fail && o.fail.reason === 'wrong'),
      sticky: !!(o && o.ok && st.n >= 2),
      onebox: !!(o && o.ok && st.dispatch === 'rr'),
      free: st.n >= 2 && st.dispatch === 'rr' && st.restart && sim.allOk,
    };
  }

  function react(key, before, after) {
    const met = missionsMet(s, after);
    const hits = [];
    MISSIONS.forEach((m) => {
      if (!met[m.id] || s.done[m.id]) return;
      if (m.id === 'wrong' && key !== 'dispatch') return; // 這一項要「只改分派方式」
      const text = insight(m.id);
      s.done = { ...s.done, [m.id]: text };
      hits.push({ id: m.id, text });
    });
    // 哪個客戶端的結果翻轉了：只算「走完」和「卡住」互換；卡在第幾發變了、兩邊都還卡住，不算翻轉。
    const flips = after.lanes.map((l) => {
      const b = before.lanes.find((x) => x.kind === l.kind);
      if (!b || b.ok === l.ok) return null;
      return { l, text: `${laneName(l.kind)}：${result(b)} → ${result(l)}` };
    }).filter(Boolean);
    if (!hits.length && !flips.length) { flash.hidden = true; return []; }
    const kids = [h('strong', {}, flips.length ? '結果翻轉了' : '試出來了'), h('br')];
    flips.forEach((f) => { kids.push(f.text, '。', why(f.l), h('br')); });
    hits.forEach((x) => {
      kids.push(`（做到了：${MISSIONS.find((m) => m.id === x.id).text}）`, h('br'), x.text, h('br'));
    });
    kids.pop();
    flash.hidden = false;
    flash.replaceChildren(...kids);
    return hits.map((x) => x.id);
  }

  // ---- 控制項正下方的結論行：這一項自己的狀態＋剛動過時這一下改了什麼＋新完成的任務＋整體結論 ----
  function ownLine(key, sim) {
    const reps = REPLICAS.slice(0, s.n);
    const o = sim.old;
    if (key === 'n') {
      if (s.n === 1) return '1 台：每一發都只能落在 A，不會走錯台；但也就沒有多副本。';
      if (!o) return `${s.n} 台（${reps.join('、')}）：新協定的請求照樣一台一台輪流分過去。`;
      const f = o.fail;
      if (f && f.reason === 'wrong') return `${s.n} 台（${reps.join('、')}）：舊客戶端的 session 在 ${f.holder}，第 ${f.no} 發卻被分到 ${f.at}。`;
      if (s.dispatch === 'sticky') return `${s.n} 台（${reps.join('、')}）：黏著分派把舊客戶端帶 session 的請求都送回 ${o.holder}，其他台收不到它的請求。`;
      return `${s.n} 台（${reps.join('、')}）。`;
    }
    if (key === 'dispatch') {
      if (s.dispatch === 'rr') {
        if (s.n === 1) return '輪流分派：只有 1 台，輪來輪去都是 A。';
        return `輪流分派：每一發依序換下一台（從 A 開始）${o ? '，舊客戶端帶 session 的請求也照樣換台' : ''}。`;
      }
      if (!o) return '黏著分派：新協定的請求不帶 session，沒有東西可以黏，分得跟輪流一樣。';
      if (s.n === 1) return '黏著分派：只有 1 台，帶不帶 session 都落在 A。';
      return `黏著分派：舊客戶端帶 session 的請求都回到發它的 ${o.holder}${sim.lanes.length > 1 ? '；新協定的請求照樣輪流' : ''}。`;
    }
    if (key === 'client') {
      if (s.client === 'new') return '只有新協定：3 發各自帶著版本與能力，不靠 session。';
      if (s.client === 'old') return '只有舊協定：6 發，第 1 發握手拿到 session，之後每一發都要落在認得它的那台。';
      return '新舊都有：兩種客戶端分開各跑一次，兩條結果都在下面。';
    }
    if (!s.restart) return '不重啟：A 一直開著，記憶體裡的東西都在。';
    const parts = sim.lanes.map((l) => {
      const name = l.kind === 'new' ? '新客戶端' : '舊客戶端';
      if (l.rows[RESTART_BEFORE - 1].status === 'skip') {
        return `${name}在第 ${l.fail.no} 發就卡住，還沒送到第 ${RESTART_BEFORE} 發，這次重啟對它沒有影響`;
      }
      if (l.kind === 'new') return `${name}照樣走完，它的請求不靠任何一台的記憶體`;
      if (l.fail && l.fail.reason === 'restart') return `${name}的 session 在 A，A 一重啟就沒了，第 ${l.fail.no} 發落在 ${l.fail.at} 就卡住`;
      return `${name}${result(l)}`;
    });
    return `會重啟（A 在第 ${RESTART_BEFORE} 發送出前重啟一次）：${parts.join('；')}。`;
  }

  function changeLine(key) {
    if (!action || action.key !== key) return null;
    const { before, after } = action;
    const head = `${CTL_NAME[key]}從「${valueText(key, before.st)}」改成「${valueText(key, after.st)}」`;
    const kinds = ['new', 'old'].filter((k) => before.lanes.some((l) => l.kind === k) || after.lanes.some((l) => l.kind === k));
    const flips = [];
    const moved = [];
    const same = [];
    kinds.forEach((k) => {
      const b = before.lanes.find((l) => l.kind === k);
      const a = after.lanes.find((l) => l.kind === k);
      const name = laneName(k);
      if (!b) { moved.push(`加進${name}：${mark(a)}${result(a)}`); return; }
      if (!a) { moved.push(`拿掉${name}，它原本是「${mark(b)}${result(b)}」`); return; }
      if (b.ok !== a.ok) { flips.push(`${name} ${mark(b)}${result(b)} → ${mark(a)}${result(a)}`); return; }
      if (result(b) !== result(a)) {
        moved.push(`${name}從「${result(b)}」變成「${result(a)}」，兩個都卡住，不算翻轉`);
        return;
      }
      same.push(a);
    });
    const bits = [];
    if (flips.length) bits.push(`結果翻轉了：${flips.join('；')}`);
    bits.push(...moved);
    if (!flips.length && !moved.length) {
      bits.push(`結果沒變：${same.map((l) => `${laneName(l.kind)}還是「${result(l)}」，${why(l).replace(/。$/, '')}`).join('；')}`);
    } else if (same.length) {
      bits.push(...same.map((l) => `${laneName(l.kind)}沒變，還是「${result(l)}」`));
    }
    return `${head}，${bits.join('；')}。`;
  }

  function renderNow(sim) {
    const all = `整體：${sim.lanes.map((l) => `${laneName(l.kind)} ${mark(l)}${result(l)}`).join('；')}。`;
    Object.keys(nowLine).forEach((key) => {
      const kids = [h('span', {}, ownLine(key, sim))];
      const chg = changeLine(key);
      if (chg) kids.push(h('span', { class: 'gmd-now-chg' }, chg));
      if (action && action.key === key) {
        action.hits.forEach((id) => kids.push(h('span', { class: 'gmd-now-chg' },
          `試出來了：「${MISSIONS.find((m) => m.id === id).text}」（說明在下面的框）。`)));
      }
      kids.push(h('span', { class: 'gmd-now-all' }, all));
      nowLine[key].replaceChildren(...kids);
    });
  }

  function syncControls() {
    nPick.set(String(s.n));
    dPick.set(s.dispatch);
    cPick.set(s.client);
  }

  function renderLane(lane) {
    const items = lane.rows.map((r) => {
      const cls = `gmd-req is-${r.status}`;
      const st = r.status === 'ok' ? '成功' : r.status === 'fail' ? '404 Session not found' : '沒送出';
      const at = r.at
        ? h('span', { class: 'gmd-at' }, '落在 ', h('span', { class: `gmd-pill gmd-pill--${r.at}` }, r.at),
          r.afterRestart ? '（A 重啟過）' : '')
        : null;
      return h('li', { class: cls },
        h('span', { class: 'gmd-no' }, `${r.no}`), h('span', { class: 'gmd-name' }, r.label), h('span', { class: 'gmd-st' }, st), at);
    });
    const v = h('p', { class: `gmd-verdict${lane.ok ? '' : ' is-fail'}` },
      h('strong', {}, lane.ok ? `✓ ${lane.total} 發全部走完` : `✗ 卡在第 ${lane.fail.no} 發`), why(lane));
    return h('section', { class: 'gmd-lane', 'aria-label': laneName(lane.kind) },
      h('h4', {}, `${laneName(lane.kind)}（${lane.total} 發）`),
      h('ol', { class: 'gmd-reqs' }, ...items), v);
  }

  function renderAll() {
    const guessed = s.guess != null;
    tool.hidden = !guessed;
    guessBtns.querySelectorAll('button').forEach((b) => {
      b.disabled = guessed;
      b.setAttribute('aria-pressed', String(b.dataset.guess === s.guess));
    });
    if (guessed) {
      const picked = guessOpts.find((g) => g.id === s.guess).label;
      const diffs = [];
      if (s.n !== START.n) diffs.push(`副本從 ${s.n} 台調回 ${START.n} 台`);
      if (s.dispatch !== START.dispatch) diffs.push('分派方式換回黏著分派');
      if (s.client !== START.client) diffs.push('客戶端換回「只有舊協定」');
      if (s.restart !== START.restart) diffs.push('重啟開關切回「會重啟」');
      const tail = diffs.length
        ? `你已經調過下面的模擬台，現在是「${descState(s)}」，不是題目的情況；要對照題目，把${diffs.join('、')}。`
        : `下面的模擬台現在就是題目的情況（${descState(s)}），換你自己調，看結果什麼時候會翻轉。`;
      guessMsg.replaceChildren(
        h('strong', {}, s.reguess
          ? `（看過答案之後的重答，不算數）答案是會卡住；你這次選的是「${picked}」。`
          : s.guess === 'stuck' ? '猜對了：會卡住。' : '其實會卡住。'),
        ' 第 03 節：黏著分派救得了路由，救不了「那台不見了」。session 活在 A 的記憶體裡，A 一重啟，session 就跟著沒了。'
        + tail,
      );
    } else {
      guessMsg.textContent = s.seen
        ? '你已經看過答案了，這次再選只是重來，不算猜對猜錯；選一個，下面會出現模擬台。'
        : '選一個答案，下面會出現模擬台。';
    }

    rsBtn.setAttribute('aria-checked', String(s.restart));
    rsWord.textContent = s.restart ? '會重啟' : '不重啟';

    const sim = simulate(s);
    lanesEl.replaceChildren(...sim.lanes.map(renderLane));

    const reps = REPLICAS.slice(0, s.n);
    // 兩種客戶端分開各跑一次：哪一輪真的送到第 3 發，那一輪的 A 才重啟過（卡在第 2 發的那一輪還沒輪到）。
    const rsLanes = s.restart ? sim.lanes.filter((l) => l.rows[RESTART_BEFORE - 1].status !== 'skip') : [];
    const rsText = !rsLanes.length ? null
      : sim.lanes.length === 1 ? `第 ${RESTART_BEFORE} 發前重啟過`
        : `重啟過：${rsLanes.map((l) => `${l.kind === 'new' ? '新' : '舊'}客戶端那一輪的第 ${RESTART_BEFORE} 發前`).join('、')}`
          + (rsLanes.length < sim.lanes.length ? '（另一輪沒送到第 3 發）' : '');
    boxes.replaceChildren(...reps.map((r) => {
      const parts = sim.lanes.map((l) => (l.got[r].length
        ? `${l.kind === 'new' ? '新' : '舊'} 第 ${l.got[r].join('、')} 發` : null)).filter(Boolean);
      const o = sim.old;
      let memTxt = '（沒有舊客戶端）';
      if (o) {
        if (r !== o.holder) memTxt = '沒有這把 session';
        else if (o.ok) memTxt = `session 是它發的，第 ${o.total} 發結束 session 後就收掉了`;
        else if (o.fail.reason === 'restart') memTxt = 'session 是它發的，重啟後就沒了';
        else memTxt = `session 是它發的，卡住時還記得（第 ${o.fail.no} 發卻送到了 ${o.fail.at}）`;
      }
      return h('li', { class: 'gmd-box' },
        h('b', {}, h('span', { class: `gmd-pill gmd-pill--${r}` }, r), '副本'),
        rsText && r === 'A' ? h('span', { class: 'gmd-rs' }, rsText) : null,
        h('span', {}, parts.length ? `收到：${parts.join('；')}` : '一發都沒收到'),
        h('span', { class: 'gmd-mem' }, memTxt));
    }));

    live.textContent = sim.lanes.map((l) => `${laneName(l.kind)}${l.ok ? '全部走完' : `卡在第 ${l.fail.no} 發`}`).join('；');

    const doneN = MISSIONS.filter((m) => s.done[m.id]).length;
    msCount.textContent = `試出的情況：${doneN}／${MISSIONS.length}`;
    msList.replaceChildren(...MISSIONS.map((m) => {
      const dn = s.done[m.id];
      return h('li', { class: dn ? 'is-done' : '' },
        h('span', { class: 'gmd-mst' }, dn ? '✓ 做到了' : '○ 還沒'), m.text,
        dn ? h('p', {}, dn) : null);
    }));

    askQuote.textContent = askText();
    renderNow(sim);
  }

  syncControls();
  renderAll();
}
