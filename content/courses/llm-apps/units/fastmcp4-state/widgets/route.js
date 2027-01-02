// 06 節：訂位跨副本。讀者決定 02 節訂位工具的「人數」記在哪一種記憶、開幾台副本、副本之間共不共用 store 與金鑰，
// 再決定三個回合各落到哪一台，即時看到第 3 回合拿不拿得到人數、卡在哪一句。
// 規則只取自本單元前文：
//   01 節：請求內狀態一個請求就沒了、跨副本不需要；session 狀態的資料在伺服器端的 store、跨副本要共用 store，
//          不共用 store 的副本回 `Invalid or unknown session`；請求狀態真的經過客戶端、跨副本要共用金鑰。
//   02 節：三回合訂位（問人數 → 問日期 → 已訂位：4 位，8/30），每一回合是客戶端重新呼叫一次工具。
//   05 節：預設金鑰每個 process 啟動時隨機產生，第 2 回合落到另一台就拿到 `Invalid or expired requestState`；共用金鑰就照樣完成。
// 不考慮過期與重啟；互動裡有一句話寫明這是簡化的示意，不是實測。不引入新的名詞、參數名。
// 兩題小題的選項每次載入都打亂，三個選項字數相近。

const LETTERS = ['A', 'B', 'C'];

const MEMS = [
  { id: 'req', label: '請求內狀態' },
  { id: 'session', label: 'session 狀態' },
  { id: 'rstate', label: '請求狀態' },
];

const ROUNDS = [
  '第 1 回合：工具問「幾位？」',
  '第 2 回合：客戶端帶回「4 位」；工具記下人數，再問「哪一天？」',
  '第 3 回合：客戶端帶回「8/30」；工具拿出人數，完成訂位',
];

const GUESS = [
  { id: 'ok', t: '照樣訂好' },
  { id: 'rstate', t: '收到 Invalid or expired requestState' },
  { id: 'session', t: '收到 Invalid or unknown session' },
];

const QUIZ = [
  {
    id: 'deploy',
    q: '訂位工具照 02 節把人數放在請求狀態，要開三台副本，沒辦法保證同一段訂位的每一回合都落在同一台。請 AI 部署時，哪一件一定要交代？',
    hint: '想一想：人數放在請求狀態時，第 3 回合靠什麼拿回人數？上面選請求狀態、2 台、第 3 回合換到別台，store 和金鑰輪流只開一個試試。',
    options: [
      { k: 'a', t: '三台副本用同一把金鑰', ok: true,
        why: '把上面調成請求狀態、2 台、第 2 回合 A、第 3 回合 B，只把金鑰切成共用：結果那一行是「結果：已訂位：4 位，8/30」。05 節：所有副本同一把金鑰。' },
      { k: 'b', t: '三台副本接同一個 store',
        why: '把上面調成請求狀態、2 台、第 2 回合 A、第 3 回合 B，只把 store 切成共用：結果那一行還是「結果：沒訂成，卡在第 3 回合（Invalid or expired requestState）」。store 放的是 session 狀態的資料。' },
      { k: 'c', t: '改把人數記在請求內狀態',
        why: '把上面調成請求內狀態、1 台：結果那一行是「結果：沒訂成，卡在第 3 回合（拿不到人數）」。它只活一個請求，每一回合都是新的請求。' },
    ],
  },
  {
    id: 'accept',
    q: '你請 AI 把三台副本改成共用金鑰，它說改好了。要看到什麼，才算證明換台也接得住？',
    hint: '想一想：要挑一個「金鑰沒共用就一定會卡住」的驗法。上面選請求狀態、3 台、金鑰不共用，三種落法各試一次，看哪一種會卡住。',
    options: [
      { k: 'a', t: '第 2、3 回合落在不同台，照樣訂好', ok: true,
        why: '把上面調成請求狀態、3 台、金鑰不共用，按「輪流落到每一台」：第 2 回合在 B、第 3 回合在 C，結果是「結果：沒訂成，卡在第 3 回合（Invalid or expired requestState）」；只把金鑰切成共用，同一種落法就是「結果：已訂位：4 位，8/30」。這種驗法分得出有沒有共用。' },
      { k: 'b', t: '三個回合都落在同一台，照樣訂好',
        why: '把上面調成請求狀態、3 台、金鑰不共用，按「三回合都落在 A」：結果還是「結果：已訂位：4 位，8/30」。金鑰沒共用也訂得好，分不出來。' },
      { k: 'c', t: '只有第 1 回合換到別台，照樣訂好',
        why: '把上面調成請求狀態、3 台、金鑰不共用，第 1 回合 B、第 2 和第 3 回合都 A：結果還是「結果：已訂位：4 位，8/30」。第 1 回合還沒有人數要記，換不換台都沒差。' },
    ],
  },
];

const CSS = `
.rt { display: grid; gap: .8rem; color: var(--ac-fg); }
.rt p { margin: 0; line-height: 1.7; }
.rt-box { display: grid; gap: .6rem; padding: .75rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius);
  background: var(--ac-bg-elev, var(--ac-surface)); min-width: 0; }
.rt-h { font-weight: 700; }
.rt .ac-choice__btn { min-height: 44px; min-width: 44px; }
.rt .ac-btn { min-height: 44px; }
.rt-guess { display: flex; flex-wrap: wrap; gap: .4rem; }
.rt-chip { min-height: 44px; padding: .35rem .8rem; border: 1px solid var(--ac-border); border-radius: 999px;
  background: var(--ac-surface); color: var(--ac-fg); font: inherit; font-size: .92rem; cursor: pointer; text-align: left;
  overflow-wrap: anywhere; }
.rt-chip[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); font-weight: 700; }
.rt-chip[aria-disabled="true"] { cursor: default; }
.rt-chip[aria-disabled="true"]:not([aria-pressed="true"]) { color: var(--ac-fg-muted); }
.rt-row > .rt-live { grid-column: 1 / -1; }
.rt-chip:focus-visible, .rt-opt:focus-visible, .rt-quick:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.rt-ctl { display: grid; gap: .55rem; }
.rt-ctl-item { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem .6rem; min-width: 0; }
.rt-lab { font-size: .9rem; color: var(--ac-fg-muted); }
.rt-ctl-item > .rt-lab { flex: 0 0 9.5rem; }
@container (max-width: 30rem) { .rt-ctl-item > .rt-lab { flex-basis: 100%; } }
.rt .ac-choice { flex-wrap: wrap; }
.rt-quicks { display: flex; flex-wrap: wrap; gap: .4rem; }
.rt-quick { min-height: 44px; }
.rt-live { flex-basis: 100%; margin: 0; font-size: .88rem; line-height: 1.6; padding: .3rem .5rem; border-left: 3px solid var(--ac-border); overflow-wrap: anywhere; }
.rt-live[data-tone="ok"] { border-left-color: var(--ac-ok); }
.rt-live[data-tone="bad"] { border-left-color: var(--ac-danger); }
.rt-rows { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.rt-row { display: grid; grid-template-columns: 1fr auto; gap: .35rem .6rem; align-items: center; padding: .5rem .6rem;
  border: 1px solid var(--ac-border); border-left-width: 4px; border-radius: var(--ac-radius-sm); background: var(--ac-surface); min-width: 0; }
.rt-row[data-tone="ok"] { border-left-color: var(--ac-ok); }
.rt-row[data-tone="bad"] { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.rt-rt { min-width: 0; }
@container (max-width: 32rem) { .rt-row { grid-template-columns: 1fr; } }
.rt-rs { grid-column: 1 / -1; font-size: .88rem; line-height: 1.6; overflow-wrap: anywhere; }
.rt-pick { display: flex; align-items: center; gap: .35rem; }
.rt-res { font-weight: 700; padding: .45rem .6rem; border-radius: var(--ac-radius-sm); border: 1px solid var(--ac-border); }
.rt-res[data-tone="ok"] { border-color: var(--ac-ok); }
.rt-res[data-tone="bad"] { border-color: var(--ac-danger); }
.rt-msg { padding: .55rem .7rem; border-radius: var(--ac-radius-sm); border: 1px solid var(--ac-border); line-height: 1.7; }
.rt-msg[data-tone="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.rt-msg[data-tone="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.rt-msg[data-tone="warn"] { border-color: var(--ac-warn); background: var(--ac-warn-soft, var(--ac-surface)); }
.rt-note { font-size: .85rem; color: var(--ac-fg-muted); }
.rt-opts { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.rt-opt { display: grid; grid-template-columns: 1.3rem 1fr; gap: .4rem; width: 100%; min-height: 44px; padding: .5rem .7rem;
  text-align: left; font: inherit; line-height: 1.6; color: var(--ac-fg); border: 1px solid var(--ac-border);
  border-radius: var(--ac-radius-sm); background: var(--ac-surface); cursor: pointer; }
.rt-opt[aria-disabled="true"] { cursor: default; }
.rt-opt.is-right { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.rt-opt.is-wrong { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.rt-why { display: block; margin-top: .2rem; font-size: .9rem; }
.rt-foot { display: flex; justify-content: flex-end; }
`;

const tidy = (t) => t
  .replace(/([\u4e00-\u9fff])([A-Za-z])/g, '$1 $2')
  .replace(/([A-Za-z])([\u4e00-\u9fff])/g, '$1 $2')
  .replace(/ +([，。；、：」）])/g, '$1')
  .replace(/([，。；、：「（]) +/g, '$1')
  .replace(/ {2,}/g, ' ');

function shuffle(a) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

const okLand = (a) => Array.isArray(a) && a.length === 3 && a.every((x) => Number.isInteger(x) && x >= 0 && x <= 2);

// 照目前的設定跑一段三回合的訂位
export function simulate({ mem, n, store, key, land }) {
  const at = land.map((x) => Math.min(x, n - 1));
  const [, r2, r3] = at;
  const rows = [];
  rows.push({ tone: 'ok', text: `副本 ${LETTERS[at[0]]} 處理了：問「幾位？」。這一回合還沒有人數要記。` });

  let kept;
  if (mem === 'req') kept = `副本 ${LETTERS[r2]} 把 4 位記在這一次請求裡，再問「哪一天？」。這一回合結束，這筆就沒了。`;
  else if (mem === 'session') {
    kept = `副本 ${LETTERS[r2]} 把 4 位寫進${store ? '大家共用的 store' : `副本 ${LETTERS[r2]} 自己的 store`}，客戶端只拿鑰匙，再問「哪一天？」。`;
  } else {
    kept = `副本 ${LETTERS[r2]} 用${key ? '大家共用的那把金鑰' : `副本 ${LETTERS[r2]} 自己的金鑰（啟動時隨機產生）`}把 4 位封成密文，跟著回應交給客戶端，再問「哪一天？」。`;
  }
  rows.push({ tone: 'ok', text: kept });

  let ok;
  let why;
  let err = null;
  const same = r2 === r3;
  if (mem === 'req') {
    ok = false;
    why = `副本 ${LETTERS[r3]} 接到的是一個新的請求，第 2 回合記的已經沒了，拿不到人數。`;
  } else if (mem === 'session') {
    ok = same || store;
    if (ok) why = `副本 ${LETTERS[r3]} 從${store ? '共用' : '自己'}的 store 讀到 4 位，訂位完成。`;
    else {
      err = 'Invalid or unknown session';
      why = `副本 ${LETTERS[r3]} 自己的 store 裡沒有這筆，回「${err}」。`;
    }
  } else {
    ok = same || key;
    if (ok) why = `副本 ${LETTERS[r3]} 用${same ? '同一把' : '共用的'}金鑰解開客戶端帶回來的密文，拿回 4 位，訂位完成。`;
    else {
      err = 'Invalid or expired requestState';
      why = `客戶端帶回來的密文是副本 ${LETTERS[r2]} 的金鑰封的，副本 ${LETTERS[r3]} 解不開，回「${err}」。`;
    }
  }
  rows.push({ tone: ok ? 'ok' : 'bad', text: why });
  return { rows, ok, err, same, at };
}

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  const store = ctx.persist('route', {
    default: { mem: 'rstate', n: 1, store: false, key: false, land: [0, 0, 0], guess: null, seenAt: null, picks: {} },
    validate: (v) => v && MEMS.some((m) => m.id === v.mem) && [1, 2, 3].includes(v.n)
      && typeof v.store === 'boolean' && typeof v.key === 'boolean' && okLand(v.land)
      && v.picks && typeof v.picks === 'object'
      && (v.seenAt === null || (Array.isArray(v.seenAt) && v.seenAt.length === 2)),
    version: 3,
  });
  let st = store.get();
  const save = () => store.set(st);
  // 讀者剛才動的是哪個控制項、動之前的結果（只留在頁面上，給控制項下面那一行寫「結果變了沒」）
  let last = null;
  // 讀者動了控制項：先記下動之前的結果，改完再看是不是調出了「先猜」的那個狀態
  const act = (ctl, fn) => {
    const before = simulate(st);
    const prev = JSON.stringify([st.mem, st.n, st.store, st.key, st.land]);
    fn();
    if (JSON.stringify([st.mem, st.n, st.store, st.key, st.land]) === prev) return;
    last = { ctl, ok: before.ok, err: before.err };
    const now = simulate(st);
    if (st.mem === 'rstate' && st.n >= 2 && !now.same && !st.key) st.seenAt = [now.at[1], now.at[2]];
    save();
  };
  // 調出過答案（seenAt），或在 ③ 選過選項、看過解說，猜測就鎖住；按「重來」才解開
  const guessLocked = () => st.seenAt !== null
    || Object.values(st.picks).some((a) => Array.isArray(a) && a.length > 0);
  const guessOrder = shuffle(GUESS);
  const orders = Object.fromEntries(QUIZ.map((qz) => [qz.id, shuffle(qz.options)]));

  el.append(h('style', {}, CSS));

  // ① 先猜
  const guessBtns = guessOrder.map((g) => h('button', {
    type: 'button', class: 'rt-chip', 'data-id': g.id,
    // 答案揭曉（或看過 ③ 的解說）之後猜測就鎖住，不能事後改猜
    onclick: () => { if (guessLocked()) return; st.guess = g.id; save(); render(); },
  }, g.t));
  const guessMsg = h('p', { class: 'rt-note', 'aria-live': 'polite' });
  const guessBox = h('div', { class: 'rt-box' },
    h('p', { class: 'rt-h' }, '① 先猜：人數照 02 節放在請求狀態。開兩台副本，副本之間不共用 store、也不共用金鑰。第 2 回合落在 A、第 3 回合落在 B，會怎樣？'),
    h('div', { class: 'rt-guess', role: 'group', 'aria-label': '你的猜測' }, guessBtns),
    guessMsg);

  // ② 動手調
  const memPick = choiceGroup(MEMS, {
    label: '人數記在哪一種記憶', variant: 'seg', value: st.mem,
    onChange: (id) => { if (!id) return; act('mem', () => { st.mem = id; }); render(); },
  });
  const nPick = choiceGroup([{ id: '1', label: '1 台' }, { id: '2', label: '2 台' }, { id: '3', label: '3 台' }], {
    label: '副本數', variant: 'seg', value: String(st.n),
    onChange: (id) => {
      if (!id) return;
      act('n', () => { st.n = Number(id); st.land = st.land.map((x) => Math.min(x, st.n - 1)); });
      buildRows(); render();
    },
  });
  const yesNo = [{ id: 'no', label: '不共用' }, { id: 'yes', label: '共用' }];
  const storePick = choiceGroup(yesNo, {
    label: '副本之間共不共用 store', variant: 'seg', value: st.store ? 'yes' : 'no',
    onChange: (id) => { if (!id) return; act('store', () => { st.store = id === 'yes'; }); render(); },
  });
  const keyPick = choiceGroup(yesNo, {
    label: '副本之間共不共用金鑰', variant: 'seg', value: st.key ? 'yes' : 'no',
    onChange: (id) => { if (!id) return; act('key', () => { st.key = id === 'yes'; }); render(); },
  });
  // 每個控制項正下方一行跟著變的結論
  const live = { mem: null, n: null, store: null, key: null, land: null };
  Object.keys(live).forEach((k) => { live[k] = h('p', { class: 'rt-live', 'aria-live': 'polite' }); });
  // 對照猜測的那句，另外放一份在剛動過的控制項正下方（手機上不必捲回 ① 才看得到）
  const near = h('p', { class: 'rt-live', 'aria-live': 'polite' });
  const ctlItem = (label, node, k) => h('div', { class: 'rt-ctl-item' }, h('span', { class: 'rt-lab' }, label), node, live[k]);

  const setAll = (fn) => { act('land', () => { st.land = st.land.map((_, i) => fn(i)); }); buildRows(); render(); };
  const quicks = h('div', { class: 'rt-quicks' },
    h('button', { type: 'button', class: 'ac-btn ac-btn--sm rt-quick', onclick: () => setAll(() => 0) }, '三回合都落在 A'),
    h('button', { type: 'button', class: 'ac-btn ac-btn--sm rt-quick', onclick: () => setAll((i) => i % st.n) }, '輪流落到每一台'),
    h('button', { type: 'button', class: 'ac-btn ac-btn--sm rt-quick', onclick: () => setAll(() => Math.floor(Math.random() * st.n)) }, '隨機分一次'));
  const rowsEl = h('ol', { class: 'rt-rows', 'aria-label': '三個回合各落到哪一台' });
  const res = h('p', { class: 'rt-res', 'aria-live': 'polite' });
  const msg = h('p', { class: 'rt-msg' });
  const workBox = h('div', { class: 'rt-box' },
    h('p', { class: 'rt-h' }, '② 動手調：人數記在哪、開幾台、共用什麼，再決定每一回合落到哪一台'),
    h('div', { class: 'rt-ctl' },
      ctlItem('人數記在哪一種記憶', memPick.el, 'mem'),
      ctlItem('副本數', nPick.el, 'n'),
      ctlItem('副本之間的 store', storePick.el, 'store'),
      ctlItem('副本之間的金鑰', keyPick.el, 'key')),
    quicks, live.land, rowsEl, res, msg,
    h('p', { class: 'rt-note' }, '這是簡化的示意，不是實測：只照 01、05 節的規則算——請求內狀態只活一個請求；session 狀態的資料在副本接的 store，別台要接同一個 store 才讀得到；請求狀態用發它那台的金鑰封，別台要有同一把金鑰才解得開。不考慮過期與重啟。兩句錯誤訊息照抄前文；真的跑過的只有 01 節的副本 B、C 和 05 節的副本 C、D。'));

  // ③ 兩題小題
  const quizBox = h('div', { class: 'rt-box' });

  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    store.reset(); st = store.get(); last = null;
    memPick.set(st.mem); nPick.set(String(st.n));
    storePick.set(st.store ? 'yes' : 'no'); keyPick.set(st.key ? 'yes' : 'no');
    buildRows(); render();
  } }, '重來');

  el.append(h('div', { class: 'rt' }, guessBox, workBox, quizBox, h('div', { class: 'rt-foot' }, reset)));

  // 每一回合一列，列上有「落到哪一台」的按鈕組；副本數變了才重建
  let rowEls = [];
  function buildRows() {
    const items = LETTERS.slice(0, st.n).map((L, i) => ({ id: String(i), label: L }));
    rowEls = ROUNDS.map((t, i) => {
      const pick = choiceGroup(items, {
        label: `第 ${i + 1} 回合落到哪一台`, variant: 'seg', value: String(st.land[i]),
        onChange: (id) => { if (id == null) return; act(`land${i}`, () => { st.land[i] = Number(id); }); render(); },
      });
      const status = h('p', { class: 'rt-rs' });
      const li = h('li', { class: 'rt-row' },
        h('div', { class: 'rt-rt' }, t),
        h('div', { class: 'rt-pick' }, h('span', { class: 'rt-lab', 'aria-hidden': 'true' }, '落到'), pick.el),
        status);
      return { li, status };
    });
    rowsEl.replaceChildren(...rowEls.map((x) => x.li));
  }

  function renderQuiz() {
    const items = QUIZ.map((qz, qi) => {
      const picks = Array.isArray(st.picks[qz.id]) ? st.picks[qz.id] : [];
      const solved = picks.some((k) => qz.options.find((o) => o.k === k)?.ok);
      const opts = orders[qz.id].map((o) => {
        const picked = picks.includes(o.k);
        const show = picked || solved;
        const cls = show ? (o.ok ? ' is-right' : (picked ? ' is-wrong' : '')) : '';
        const mark = show ? (o.ok ? '✓' : (picked ? '✗' : '・')) : '○';
        return h('li', {}, h('button', {
          type: 'button', class: `rt-opt${cls}`, 'aria-disabled': solved || picked ? 'true' : null,
          'data-k': `${qz.id}-${o.k}`,
          onclick: () => {
            if (solved || picked) return;
            st.picks[qz.id] = [...picks, o.k];
            save();
            render(); // 選過 ③ 的選項、看過解說，① 的猜測要跟著鎖住
            quizBox.querySelector(`[data-k="${qz.id}-${o.k}"]`)?.focus();
          },
        },
        h('span', { 'aria-hidden': 'true' }, mark),
        h('span', {},
          show ? h('span', { class: 'ac-sr-only' }, o.ok ? '正確：' : (picked ? '你選過，不對：' : '不是這個：')) : null,
          o.t,
          show ? h('span', { class: 'rt-why' }, o.why) : null)));
      });
      return h('div', { style: { display: 'grid', gap: '.4rem' } },
        h('p', {}, `${qi + 1}. ${qz.q}`),
        h('ul', { class: 'rt-opts' }, opts),
        picks.length && !solved ? h('p', { class: 'rt-note' }, `還不是這個，原因寫在你選的選項下面。提示：${qz.hint}`) : null);
    });
    quizBox.replaceChildren(h('p', { class: 'rt-h' }, '③ 調完之後，回答兩個問題'), ...items);
  }

  function render() {
    const sim = simulate(st);
    const { mem, n } = st;
    const [, r2, r3] = sim.at;

    const short = (ok, err) => (ok ? '已訂位：4 位，8/30' : `卡在第 3 回合（${err || '拿不到人數'}）`);
    const now = short(sim.ok, sim.err);
    // 剛動的是這個控制項時，補一句結果變了沒
    const delta = (ctl) => {
      if (!last || last.ctl !== ctl) return '';
      const before = short(last.ok, last.err);
      return before === now ? '（剛才改了這裡：結果沒變）' : `（剛才改了這裡：結果從「${before}」變成「${now}」）`;
    };
    const setLive = (k, text, ctl = k) => {
      live[k].dataset.tone = sim.ok ? 'ok' : 'bad';
      live[k].textContent = tidy(`${text} → ${now}${delta(ctl)}`);
    };
    const Ls = sim.at.map((x) => LETTERS[x]);
    const memLine = {
      req: '請求內狀態只活一個請求，每一回合都是新的請求',
      session: 'session 狀態的資料在 store，第 3 回合換台要共用 store',
      rstate: '請求狀態用金鑰封好交給客戶端，第 3 回合換台要共用金鑰',
    }[mem];
    setLive('mem', memLine);
    setLive('n', n === 1 ? '1 台：每一回合都落在 A，不會換台'
      : `${n} 台：第 2 回合在 ${Ls[1]}、第 3 回合在 ${Ls[2]}，${sim.same ? '沒有換台' : '第 3 回合換台'}`);
    const memLabel = MEMS.find((m) => m.id === mem).label;
    const shareLine = (what, on, matters, okWord, badWord) => {
      const head = `${on ? '共用' : '不共用'}${what}：`;
      if (!matters) return `${head}人數記在${memLabel}，${what}對它沒有作用`;
      if (sim.same) return `${head}這次第 2、3 回合在同一台，共不共用結果都一樣`;
      return `${head}第 3 回合換到 ${Ls[2]}，${on ? okWord : badWord}`;
    };
    setLive('store', shareLine(' store ', st.store, mem === 'session', '讀得到人數', '讀不到人數'));
    setLive('key', shareLine('金鑰', st.key, mem === 'rstate', '解得開密文', '解不開密文'));
    live.land.dataset.tone = sim.ok ? 'ok' : 'bad';
    live.land.textContent = `現在：第 1 回合 ${Ls[0]}、第 2 回合 ${Ls[1]}、第 3 回合 ${Ls[2]}（${sim.same ? '第 2、3 回合同一台' : '第 3 回合換台'}） → ${now}${delta('land')}`;

    sim.rows.forEach((x, i) => {
      rowEls[i].li.dataset.tone = x.tone;
      rowEls[i].status.textContent = `${x.tone === 'ok' ? '✓ ' : '✗ '}${x.text}${i < 2 && last && last.ctl === `land${i}` ? `　整段結果 → ${now}${delta(`land${i}`)}` : ''}${i === 2 ? delta('land2') : ''}`;
    });

    res.dataset.tone = sim.ok ? 'ok' : 'bad';
    res.textContent = sim.ok ? '結果：已訂位：4 位，8/30' : `結果：沒訂成，卡在第 3 回合${sim.err ? `（${sim.err}）` : '（拿不到人數）'}`;

    // 說明
    const other = mem === 'session' ? '金鑰' : ' store ';
    const need = mem === 'session' ? ' store ' : '金鑰';
    const otherOn = mem === 'session' ? st.key : st.store;
    if (mem === 'req') {
      msg.dataset.tone = 'bad';
      msg.textContent = '請求內狀態只活一個請求。02 節：每一回合都是客戶端重新呼叫一次工具，是新的請求，所以連只開一台都帶不到第 3 回合；共不共用 store、金鑰，對它都沒差。換成另外兩種記憶試試。';
    } else if (n === 1) {
      msg.dataset.tone = 'warn';
      msg.textContent = `只有一台：每一回合都落在 A，人數在 A 記、也在 A 拿，照樣訂好。只開一台時，共不共用都看不出差別；把副本數改成 2 台或 3 台。`;
    } else if (sim.same) {
      msg.dataset.tone = 'warn';
      msg.textContent = `第 2、3 回合都落在副本 ${LETTERS[r2]}，人數在同一台記、同一台拿，所以照樣訂好。這一次沒有換台，看不出副本之間共不共用${need}有沒有差。把第 3 回合改到別台看看。第 1 回合落在哪台都沒差，那時還沒有人數要記。`;
    } else if (sim.ok) {
      msg.dataset.tone = 'ok';
      msg.textContent = `第 2 回合在副本 ${LETTERS[r2]}、第 3 回合換到副本 ${LETTERS[r3]}，照樣訂好，因為副本之間共用${need}。${otherOn ? `另外打開的共用${other}，對這種記憶沒有作用，關掉也一樣。` : `試試把共用${need}關掉、改開共用${other}，看結果會不會變。`}`;
    } else {
      msg.dataset.tone = 'bad';
      msg.textContent = `第 2 回合在副本 ${LETTERS[r2]}、第 3 回合換到副本 ${LETTERS[r3]}，卡住了。人數放在${mem === 'session' ? 'session 狀態，資料在 store 裡' : '請求狀態，是用金鑰封的密文'}，要換台也拿得到，副本之間得共用${need}。${otherOn ? `你打開的是共用${other}，對這種記憶沒有作用。` : ''}把共用${need}打開再看一次。`;
    }

    msg.textContent = tidy(msg.textContent);

    // 猜測
    const locked = guessLocked();
    guessBtns.forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.id === st.guess));
      if (locked) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
    });
    const g = GUESS.find((x) => x.id === st.guess);
    const lockNote = st.seenAt
      ? '答案已經揭曉，猜測鎖住了；想從頭再猜，按最下面的「重來」。'
      : '你已經在 ③ 看過解說，猜測鎖住了；想從頭再猜，按最下面的「重來」。';
    let compare = '';
    if (st.seenAt) {
      const cur = mem === 'rstate' && n >= 2 && !sim.same && !st.key;
      const [sA, sB] = (cur ? [r2, r3] : st.seenAt).map((x) => LETTERS[x]);
      const head = !g ? '你沒有先猜就調出了答案：收到 Invalid or expired requestState。'
        : (st.guess === 'rstate' ? `猜對了：${g.t}。` : `你猜「${g.t}」；試出來是收到 Invalid or expired requestState。`);
      compare = head
        + `${cur ? '現在' : '你調出的那一次，'}第 2 回合在副本 ${sA}、第 3 回合在副本 ${sB}：人數是副本 ${sA} 用自己的金鑰封的，副本 ${sB} 的金鑰不一樣，解不開；store 共不共用都跟它無關。`
        + (mem === 'rstate' && n >= 2 && !sim.same && st.key
          ? `你現在把金鑰改成共用，第 2 回合在副本 ${LETTERS[r2]}、第 3 回合換到副本 ${LETTERS[r3]}，照樣訂好。`
          : '把金鑰改成共用，換台也會照樣訂好。');
    }
    if (compare) {
      guessMsg.textContent = `${compare}${lockNote}`;
    } else if (!g) {
      guessMsg.textContent = locked ? `${lockNote}下面照樣可以調。` : '猜一個再往下調；不猜也可以直接調。';
    } else {
      guessMsg.textContent = `你猜「${g.t}」。在下面選請求狀態、開 2 台以上、不共用金鑰，讓第 2、3 回合落在不同台，這裡就會對照你的猜測。${locked ? lockNote : ''}`;
    }

    // 對照猜測的那句也放在剛動過的控制項正下方
    const nearHost = !compare || !last ? null
      : (/^land\d$/.test(last.ctl) ? rowEls[Number(last.ctl.slice(4))]?.li : live[last.ctl]);
    if (nearHost) {
      near.dataset.tone = st.guess === 'rstate' ? 'ok' : (g ? 'bad' : '');
      near.textContent = tidy(`對照 ① 的猜測：${compare}`);
      if (nearHost.tagName === 'LI') nearHost.append(near); else nearHost.after(near);
    } else {
      near.remove();
    }

    renderQuiz();
  }

  buildRows();
  render();
}
