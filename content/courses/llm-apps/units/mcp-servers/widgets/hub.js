// 06 節：自己組一台 hub。讀者勾要放進 hub 的來源（自己的工具、time、Context7）、
// 決定 time 要不要釘住舊的握手協定、hub 掛不掛認證、這次連線帶不帶 token，
// 即時看到客戶端列出的工具清單，以及「預期會有、清單上卻沒有」的工具。
// 規則只取自本單元：
// - 04 節實測：三個來源的工具是 hello、time_get_current_time、time_convert_time、c7_resolve-library-id、c7_query-docs；
//   前綴來自 mount 時給的名字，自己的工具不加前綴。
// - 04 節踩到的坑：只會握手協定的 time 沒有釘住時，它的工具整組從清單消失，沒有報錯；Context7 是新協定，不用釘。
// - 05 節：hub 對外前掛上補充課 A 的認證；01 節：沒帶 token 的請求一律被擋下。
// 認證只分「擋下／放行」，是簡化；互動裡有一句寫明這是簡化的示意，不是實測。
// 兩題小題選項每次載入都打亂，同一題三個選項字數相近；第一次答錯只給提示，答對或錯兩次才亮出解說。
// 畫面上每一句結論都從目前的狀態算；答案（time 沒釘住→整組不見、沒報錯）要讀者自己調出來才算揭曉，揭曉後猜測鎖住。

const SOURCES = [
  { id: 'own', label: '自己的工具', does: '你自己寫的工具',
    tools: ['hello'] },
  { id: 'time', label: 'time', does: '查時區、換算時間',
    tools: ['time_get_current_time', 'time_convert_time'] },
  { id: 'c7', label: 'Context7', does: '查套件最新版文件',
    tools: ['c7_resolve-library-id', 'c7_query-docs'] },
];

const GUESS = [
  { id: 'all', t: '五個工具照樣全部都在' },
  { id: 'vanish', t: 'time 兩個不見，也沒報錯' },
  { id: 'error', t: '連線報錯，一個也列不出' },
];

const QUIZ = [
  {
    id: 'pin',
    q: '你請 AI 把 time 這種只會握手協定的老伺服器放進 hub。驗收時要看到什麼才收？',
    options: [
      { k: 'a', t: '連 hub 列一次清單，time 的工具都在', ok: true,
        why: '把上面三個來源都勾進去、time 切成「不釘」，沒被認證擋下時：結果寫「看到 3 個，預期 5 個」「沒有任何報錯」，time 的兩個工具列在「你預期會有、清單上卻沒有的」底下。只有真的列一次清單、看到 time 開頭的工具，才知道它有接上。' },
      { k: 'b', t: 'hub 啟動時沒出現任何報錯訊息',
        why: '把上面 time 勾進去、切成「不釘」，沒被認證擋下時：time 的兩個工具不在清單上，結果那一行照樣寫「沒有任何報錯」。沒報錯證明不了 time 有接上。' },
      { k: 'c', t: '連 hub 列清單，Context7 的工具都在',
        why: '把上面 time 和 Context7 都勾進去、time 切成「不釘」，沒被認證擋下時：c7_resolve-library-id、c7_query-docs 照樣打 ✓，time 的兩個卻不見。Context7 是新協定，不用釘也會出現；它在不代表 time 在。' },
    ],
    hint: '還不對。回上面把 time 勾進 hub、切成「不釘」（別讓認證擋下），看結果那一行寫了什麼、有沒有報錯，Context7 和 time 的工具各在不在，再選一次。',
  },
  {
    id: 'door',
    q: '你請 AI 在 hub 這一層掛上認證，準備開給團隊從外面連。要試哪幾次才收？',
    options: [
      { k: 'a', t: '不帶和帶 token 各連一次，兩次都看', ok: true,
        why: '把上面認證切成「掛上認證」：token「不帶」時結果是「被擋下」，切成「帶 token」才列出工具清單。一次確認門是關的，一次確認帶了 token 進得來、工具都還在，兩次都要。' },
      { k: 'b', t: '帶 token 連兩次，兩次工具都在就收',
        why: '把上面認證切回「不掛」、token 切成「帶 token」：結果和掛了認證、帶 token 時一模一樣，清單照樣列出來。帶 token 連幾次都是這樣，看不出門到底有沒有加上。' },
      { k: 'c', t: '不帶 token 連兩次，都被擋下就收下',
        why: '被擋下只證明門是關的。把上面 token 切成「帶 token」才看得到放不放得進來、工具還在不在；不帶 token 連幾次都看不到這一半。' },
    ],
    hint: '還不對。回上面把認證切成「掛上認證」，token「不帶」「帶 token」各切一次；再把認證切回「不掛」、帶 token 看一次，比一比三次的結果，再選一次。',
  },
];

const CSS = `
.hb { display: grid; gap: .8rem; color: var(--ac-fg); }
.hb p { margin: 0; line-height: 1.7; }
.hb-box { display: grid; gap: .6rem; padding: .75rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius);
  background: var(--ac-bg-elev, var(--ac-surface)); min-width: 0; }
.hb-h { font-weight: 700; }
.hb .ac-choice__btn { min-height: 44px; min-width: 44px; }
.hb-guess { display: flex; flex-wrap: wrap; gap: .4rem; }
.hb-chip { min-height: 44px; padding: .35rem .8rem; border: 1px solid var(--ac-border); border-radius: 999px;
  background: var(--ac-surface); color: var(--ac-fg); font: inherit; font-size: .92rem; cursor: pointer; }
.hb-chip[aria-disabled="true"] { cursor: default; opacity: .75; }
.hb-chip[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); font-weight: 700; }
.hb-chip:focus-visible, .hb-opt:focus-visible, .hb-src input:focus-visible + span { outline: none; box-shadow: var(--ac-focus-ring); }
.hb-ctl { display: grid; gap: .7rem; }
.hb-ctl-item { display: grid; gap: .3rem; min-width: 0; }
.hb-lab { font-size: .9rem; color: var(--ac-fg-muted); }
.hb-srcs { display: flex; flex-wrap: wrap; gap: .4rem; }
.hb-src { display: inline-flex; align-items: center; gap: .45rem; min-height: 44px; padding: .3rem .75rem;
  border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); cursor: pointer; }
.hb-src input { width: 20px; height: 20px; margin: 0; accent-color: var(--ac-accent); }
.hb-src:has(input:checked) { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.hb-src:has(input:focus-visible) { box-shadow: var(--ac-focus-ring); }
.hb-sub { font-size: .85rem; color: var(--ac-fg-muted); }
.hb-sub[data-off="true"] { opacity: .65; }
.hb-out { display: grid; gap: .5rem; }
.hb-state { display: flex; flex-wrap: wrap; align-items: baseline; gap: .3rem .8rem; }
.hb-big { font-size: 1.15rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.hb-big[data-tone="bad"] { color: var(--ac-danger); }
.hb-big[data-tone="ok"] { color: var(--ac-ok); }
.hb-list { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.hb-tool { display: grid; grid-template-columns: 1.3rem minmax(0, 1fr); gap: .1rem .4rem; align-items: start; padding: .4rem .6rem;
  border: 1px solid var(--ac-border); border-left-width: 4px; border-radius: var(--ac-radius-sm); background: var(--ac-surface);
  font-size: .9rem; line-height: 1.55; min-width: 0; }
.hb-tool[data-ok="true"] { border-left-color: var(--ac-ok); }
.hb-tool[data-ok="false"] { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.hb-name { font-family: var(--ac-font-mono); font-size: .85rem; overflow-wrap: anywhere; }
.hb-tool[data-ok="false"] .hb-name { text-decoration: line-through; }
.hb-from { grid-column: 2; font-size: .82rem; color: var(--ac-fg-muted); }
.hb-empty { font-size: .9rem; color: var(--ac-fg-muted); padding: .4rem .6rem; border: 1px dashed var(--ac-border); border-radius: var(--ac-radius-sm); }
.hb-msg { padding: .55rem .7rem; border-radius: var(--ac-radius-sm); border: 1px solid var(--ac-border); line-height: 1.7; }
.hb-msg[data-tone="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.hb-msg[data-tone="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.hb-msg[data-tone="warn"] { border-color: var(--ac-warn); background: var(--ac-warn-soft, var(--ac-surface)); }
.hb-note { font-size: .85rem; color: var(--ac-fg-muted); }
.hb-opts { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.hb-opt { display: grid; grid-template-columns: 1.3rem 1fr; gap: .4rem; width: 100%; min-height: 44px; padding: .5rem .7rem;
  text-align: left; font: inherit; line-height: 1.6; color: var(--ac-fg); border: 1px solid var(--ac-border);
  border-radius: var(--ac-radius-sm); background: var(--ac-surface); cursor: pointer; }
.hb-opt[aria-disabled="true"] { cursor: default; }
.hb-opt.is-right { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.hb-opt.is-wrong { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.hb-why { display: block; margin-top: .2rem; font-size: .9rem; }
.hb-foot { display: flex; justify-content: flex-end; }
.hb-foot .ac-btn { min-height: 44px; }
.hb-live { margin: 0; font-size: .9rem; line-height: 1.6; padding: .3rem .55rem; border-left: 3px solid var(--ac-ok);
  background: var(--ac-surface); border-radius: var(--ac-radius-sm); }
.hb-live[data-tone="bad"] { border-left-color: var(--ac-danger); }
.hb-live[data-tone="warn"] { border-left-color: var(--ac-warn); }
.hb-cmp { display: block; margin-top: .2rem; font-weight: 700; }
`;

function shuffle(a) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

// 照目前的設定算客戶端連 hub 列清單會看到什麼。
export function simulate({ mounted, pin, auth, token }) {
  const chosen = SOURCES.filter((s) => mounted[s.id]);
  const expected = chosen.flatMap((s) => s.tools.map((name) => ({ name, src: s })));
  if (auth && !token) return { blocked: true, expected, shown: [], missing: [] };
  const lost = (t) => t.src.id === 'time' && !pin;
  return {
    blocked: false,
    expected,
    shown: expected.filter((t) => !lost(t)),
    missing: expected.filter(lost),
  };
}

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  const okGuess = (g) => g === null || GUESS.some((x) => x.id === g);
  const store = ctx.persist('hub', {
    default: {
      guess: null, mounted: { own: true, time: false, c7: true }, pin: false, auth: false, token: false,
      seenVanish: false, seenOthers: null, seenBlocked: false, seenDoorOk: false, picks: {},
    },
    validate: (v) => v && v.mounted && typeof v.mounted === 'object'
      && typeof v.pin === 'boolean' && typeof v.auth === 'boolean' && typeof v.token === 'boolean'
      && okGuess(v.guess) && typeof v.seenVanish === 'boolean'
      && typeof v.seenBlocked === 'boolean' && typeof v.seenDoorOk === 'boolean'
      && (!v.seenVanish || (Array.isArray(v.seenOthers) && v.seenOthers.every((x) => typeof x === 'string')))
      && v.picks && typeof v.picks === 'object',
    // 版本 2：舊存檔可能留著答案揭曉後才改的猜測，或一載入就記下的「試過」，作廢一次。
    version: 2,
  });
  let st = store.get();
  const save = () => store.set(st);
  // 剛動過哪一個控制項（'src'｜'pin'｜'auth'｜'token'）；一載入是 null，「試過」只在讀者動過控制項後才記。不存檔。
  let last = null;
  let justRevealed = false;
  const pinTouched = () => Array.isArray(st.picks.pin) && st.picks.pin.length > 0;
  // 猜測鎖住：答案已經調出來過，或在 ③ 第 1 題作答過（它的解說寫著答案）。
  const locked = () => st.seenVanish || pinTouched();
  const guessOrder = shuffle(GUESS);
  const orders = Object.fromEntries(QUIZ.map((qz) => [qz.id, shuffle(qz.options)]));

  el.append(h('style', {}, CSS));

  // 動了控制項：重畫，並把剛動的那一項留在畫面上原本的位置（① 的文字變長時不會把它推走）。
  function act(which, anchor) {
    last = which;
    const before = anchor ? anchor.getBoundingClientRect().top : 0;
    render();
    if (!anchor) return;
    const d = anchor.getBoundingClientRect().top - before;
    if (Math.abs(d) > 1) window.scrollBy(0, d);
  }

  // ① 先猜
  const guessBtns = guessOrder.map((g) => h('button', {
    type: 'button', class: 'hb-chip', 'data-id': g.id,
    onclick: () => { if (locked()) return; st.guess = g.id; last = null; save(); render(); },
  }, g.t));
  const guessMsg = h('p', { class: 'hb-note', 'aria-live': 'polite' });
  const guessBox = h('div', { class: 'hb-box' },
    h('p', { class: 'hb-h' }, '① 先猜：hub 裡已經有自己的工具和 Context7。你把 time 也放進去，但沒有把它釘住舊的握手協定。客戶端連 hub 列工具清單，會看到什麼？'),
    h('div', { class: 'hb-guess', role: 'group', 'aria-label': '你的猜測' }, guessBtns),
    guessMsg);

  // ② 組 hub
  const live = () => h('p', { class: 'hb-live', 'aria-live': 'polite' });
  const srcLine = live();
  const pinLine = live();
  const authLine = live();
  const tokenLine = live();
  const srcsEl = h('div', { class: 'hb-srcs', role: 'group', 'aria-label': '放進 hub 的來源' });
  const srcInputs = {};
  const srcEls = SOURCES.map((s) => {
    const input = h('input', { type: 'checkbox', checked: !!st.mounted[s.id] });
    input.addEventListener('change', () => { st.mounted[s.id] = input.checked; save(); act('src', srcsEl); });
    srcInputs[s.id] = input;
    return h('label', { class: 'hb-src' }, input, h('span', {}, s.label));
  });
  srcsEl.append(...srcEls);

  let pinPick;
  let authPick;
  let tokenPick;
  const seg = (key, items, label) => choiceGroup(items, {
    label, variant: 'seg', value: st[key] ? 'on' : 'off',
    onChange: (id) => {
      if (!id) return;
      st[key] = id === 'on'; save();
      act(key, { pin: pinPick, auth: authPick, token: tokenPick }[key]?.el);
    },
  });
  pinPick = seg('pin', [{ id: 'off', label: '不釘' }, { id: 'on', label: '釘住握手協定' }], 'time 要不要釘住舊的握手協定');
  authPick = seg('auth', [{ id: 'off', label: '不掛' }, { id: 'on', label: '掛上認證' }], 'hub 這一層掛不掛認證');
  tokenPick = seg('token', [{ id: 'off', label: '不帶' }, { id: 'on', label: '帶 token' }], '這次連 hub 帶不帶 token');
  const pinSub = h('p', { class: 'hb-sub' }, 'Context7 本身是新協定，04 節說不用釘，所以這裡只有 time 的開關。');
  const tokenSub = h('p', { class: 'hb-sub' });

  const stateEl = h('div', { class: 'hb-state' });
  const listEl = h('ul', { class: 'hb-list', 'aria-label': '客戶端列出的工具清單' });
  const missEl = h('div', { class: 'hb-out' });
  const msg = h('p', { class: 'hb-msg', 'aria-live': 'polite' });

  const workBox = h('div', { class: 'hb-box' },
    h('p', { class: 'hb-h' }, '② 動手組一台 hub，看客戶端連上來列到什麼'),
    h('div', { class: 'hb-ctl' },
      h('div', { class: 'hb-ctl-item' },
        h('span', { class: 'hb-lab' }, '放進 hub 的來源（可以多選）'),
        srcsEl, srcLine),
      h('div', { class: 'hb-ctl-item' }, h('span', { class: 'hb-lab' }, 'time 要不要釘住舊的握手協定'), pinPick.el, pinLine, pinSub),
      h('div', { class: 'hb-ctl-item' }, h('span', { class: 'hb-lab' }, 'hub 這一層掛不掛認證'), authPick.el, authLine),
      h('div', { class: 'hb-ctl-item' }, h('span', { class: 'hb-lab' }, '這次連 hub 帶不帶 token'), tokenPick.el, tokenLine, tokenSub)),
    h('div', { class: 'hb-out' },
      h('p', { class: 'hb-lab' }, '客戶端連 hub、列一次工具清單的結果'),
      stateEl, listEl, missEl),
    msg,
    h('p', { class: 'hb-note' }, '這是簡化的示意，不是實測：工具名照 04 節實測列出的五個；time 沒釘住時整組消失、沒有報錯，照 04 節踩到的坑；認證只分「擋下」和「放行」兩種。'));

  // ③ 兩題小題
  const quizBox = h('div', { class: 'hb-box' });

  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    store.reset(); st = store.get();
    last = null;
    SOURCES.forEach((s) => { srcInputs[s.id].checked = !!st.mounted[s.id]; });
    pinPick.set(st.pin ? 'on' : 'off');
    authPick.set(st.auth ? 'on' : 'off');
    tokenPick.set(st.token ? 'on' : 'off');
    render();
  } }, '重來');

  el.append(h('div', { class: 'hb' }, guessBox, workBox, quizBox, h('div', { class: 'hb-foot' }, reset)));

  function renderQuiz() {
    const items = QUIZ.map((qz, qi) => {
      const picks = Array.isArray(st.picks[qz.id]) ? st.picks[qz.id] : [];
      const solved = picks.some((k) => qz.options.find((o) => o.k === k)?.ok);
      const wrong = picks.filter((k) => !qz.options.find((o) => o.k === k)?.ok).length;
      // 答對，或錯了兩次（三個選項只剩正解）才把每個選項的解說與正解亮出來；第一次答錯只給提示。
      const open = solved || wrong >= 2;
      const right = qz.options.find((o) => o.ok);
      const opts = orders[qz.id].map((o) => {
        const picked = picks.includes(o.k);
        const cls = open ? (o.ok ? ' is-right' : (picked ? ' is-wrong' : '')) : (picked ? ' is-wrong' : '');
        const mark = open ? (o.ok ? (solved ? '✓' : '→') : (picked ? '✗' : '・')) : (picked ? '✗' : '○');
        const sr = open ? (o.ok ? (solved ? '正確：' : '正解：') : (picked ? '你選過，不對：' : '不是這個：')) : (picked ? '你選過，不對：' : '');
        return h('li', {}, h('button', {
          type: 'button', class: `hb-opt${cls}`, 'aria-disabled': open || picked ? 'true' : null,
          'data-k': `${qz.id}-${o.k}`,
          onclick: () => {
            if (open || picked) return;
            st.picks[qz.id] = [...picks, o.k];
            last = null;
            save();
            render();
            quizBox.querySelector(`[data-k="${qz.id}-${o.k}"]`)?.focus();
          },
        },
        h('span', { 'aria-hidden': 'true' }, mark),
        h('span', {},
          sr ? h('span', { class: 'ac-sr-only' }, sr) : null,
          o.t,
          open ? h('span', { class: 'hb-why' }, o.why) : null)));
      });
      let foot = null;
      if (!open && wrong === 1) foot = qz.hint;
      else if (!solved && wrong >= 2) foot = `兩次都不對，正解標出來了：「${right.t}」。這次是看過答案，不算答對。`;
      return h('div', { style: { display: 'grid', gap: '.4rem' } },
        h('p', {}, `${qi + 1}. ${qz.q}`),
        h('ul', { class: 'hb-opts' }, opts),
        foot ? h('p', { class: 'hb-note', 'aria-live': 'polite' }, foot) : null);
    });
    quizBox.replaceChildren(h('p', { class: 'hb-h' }, '③ 試完之後，回答兩個問題'), ...items);
  }

  const toolRow = (t, ok) => h('li', { class: 'hb-tool', 'data-ok': String(ok) },
    h('span', { 'aria-hidden': 'true' }, ok ? '✓' : '✗'),
    h('span', { class: 'hb-name' }, ok ? null : h('span', { class: 'ac-sr-only' }, '不見了：'), t.name),
    h('span', { class: 'hb-from' }, `來自${t.src.label}・${t.src.does}`));

  const joinLabels = (arr) => arr.join('、');

  function render() {
    const sim = simulate(st);
    const hasTime = !!st.mounted.time;
    const any = sim.expected.length > 0;
    const chosen = SOURCES.filter((s) => st.mounted[s.id]);
    const others = chosen.filter((s) => s.id !== 'time').map((s) => s.label);

    pinSub.dataset.off = String(!hasTime);
    pinSub.textContent = hasTime
      ? 'Context7 本身是新協定，04 節說不用釘，所以這裡只有 time 的開關。'
      : 'time 還沒放進 hub，這個開關現在不影響結果。Context7 本身是新協定，不用釘。';
    tokenSub.dataset.off = String(!st.auth);
    tokenSub.textContent = st.auth ? '掛了認證，帶不帶 token 會決定放不放行。' : 'hub 沒掛認證時，帶不帶 token 結果都一樣。';

    // 記下讀者試過的翻轉（只在讀者動過控制項之後；一載入不算）
    justRevealed = false;
    if (last) {
      if (!sim.blocked && sim.missing.length && !st.seenVanish) {
        st.seenVanish = true;
        st.seenOthers = others;
        justRevealed = true;
      }
      if (sim.blocked && any) st.seenBlocked = true;
      if (st.auth && st.token && any && !sim.missing.length) st.seenDoorOk = true;
      save();
    }

    // 結果
    if (sim.blocked) {
      stateEl.replaceChildren(h('span', { class: 'hb-big', 'data-tone': 'bad' }, '被擋下'),
        h('span', { class: 'hb-lab' }, '沒帶 token，一個工具也看不到'));
      listEl.replaceChildren();
      missEl.replaceChildren();
    } else {
      stateEl.replaceChildren(
        h('span', { class: 'hb-big', 'data-tone': sim.missing.length ? 'bad' : 'ok' },
          `看到 ${sim.shown.length} 個，預期 ${sim.expected.length} 個`),
        h('span', { class: 'hb-lab' }, '沒有任何報錯'));
      listEl.replaceChildren(...(sim.shown.length
        ? sim.shown.map((t) => toolRow(t, true))
        : [h('li', { class: 'hb-empty' }, '清單是空的')]));
      missEl.replaceChildren(...(sim.missing.length
        ? [h('p', { class: 'hb-lab' }, '你預期會有、清單上卻沒有的（客戶端不會告訴你，是你自己對出來的）'),
          h('ul', { class: 'hb-list', 'aria-label': '預期會有卻不在清單上的工具' }, sim.missing.map((t) => toolRow(t, false)))]
        : []));
    }

    // 控制項正下方的整體結論（手機上不用往下捲就看得到）
    let overall;
    let tone;
    if (!any) {
      overall = sim.blocked ? 'hub 裡沒有來源，而且沒帶 token 被擋下，一個工具也看不到' : 'hub 裡沒有來源，清單是空的';
      tone = 'warn';
    } else if (sim.blocked) {
      overall = '被擋下：沒帶 token，一個工具也看不到';
      tone = 'ok';
    } else if (sim.missing.length) {
      overall = `看到 ${sim.shown.length} 個，預期 ${sim.expected.length} 個：time 的 ${sim.missing.length} 個不見，沒有任何報錯`;
      tone = 'bad';
    } else {
      overall = `看到 ${sim.shown.length} 個，預期 ${sim.expected.length} 個，都在`
        + (st.auth ? '' : '；沒掛認證，不帶 token 也連得進來');
      tone = st.auth ? 'ok' : 'warn';
    }
    const srcHead = chosen.length ? `放進 ${joinLabels(chosen.map((s) => s.label))}` : '一個來源都沒放';
    const pinHead = hasTime ? `time ${st.pin ? '釘住了' : '沒釘'}` : 'time 沒放進 hub，釘不釘都一樣';
    const authHead = st.auth ? `掛了認證、這次${st.token ? '帶了' : '沒帶'} token` : '沒掛認證';
    const tokenHead = st.auth ? `${st.token ? '帶了' : '沒帶'} token` : '沒掛認證，帶不帶 token 都一樣';
    [[srcLine, srcHead], [pinLine, pinHead], [authLine, authHead], [tokenLine, tokenHead]].forEach(([line, head]) => {
      line.dataset.tone = tone;
      line.textContent = `${head} → ${overall}。`;
    });

    // 說明
    if (!any) {
      msg.dataset.tone = 'warn';
      msg.textContent = 'hub 裡還沒有放任何來源，清單當然是空的。勾一兩個來源再看。';
    } else if (sim.blocked) {
      msg.dataset.tone = 'ok';
      msg.textContent = 'hub 掛了認證，這次沒帶 token，整台都被擋下——這正是門該做的事。'
        + (st.seenDoorOk
          ? '你也試過帶了 token 放得進來、工具都在——兩邊都試過，這扇門才算加對了。'
          : '只試到這裡還不夠：把「帶 token」打開，確認帶了之後放得進來，而且工具都還在。');
    } else if (sim.missing.length) {
      msg.dataset.tone = 'bad';
      msg.textContent = (others.length
        ? `time 的 ${sim.missing.length} 個工具整組不見，而且沒有任何報錯，${joinLabels(others)}照常。如果只看「有沒有報錯」，你會以為一切正常。`
        : `hub 裡只有 time，它的 ${sim.missing.length} 個工具整組不見，清單是空的，可是連線沒有失敗、也沒有任何報錯。如果只看「有沒有報錯」，你會以為一切正常。`)
        + 'time 只會舊的握手協定，沒釘住就接不上；把它釘住握手協定，看它回不回來。';
    } else if (!st.auth) {
      msg.dataset.tone = 'warn';
      msg.textContent = `預期的 ${sim.expected.length} 個工具都在。不過 hub 沒掛認證：任何人不帶 token 也看得到、用得到這份清單。要開給團隊從外面連，先在 hub 這一層掛上認證，再兩種都試。`;
    } else {
      msg.dataset.tone = 'ok';
      msg.textContent = `帶了 token 放得進來，預期的 ${sim.expected.length} 個工具都在。${st.seenBlocked ? '你也試過不帶 token 會被擋下——兩邊都試過，這扇門才算加對了。' : '再把 token 拿掉試一次，確認不帶的人真的被擋下，兩邊都試過才算數。'}`;
    }

    // 猜測
    guessBtns.forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.id === st.guess));
      if (locked()) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
    });
    const g = GUESS.find((x) => x.id === st.guess);
    const lockNote = '猜測鎖住了；想從頭再猜，按最下面的「重來」。';
    // 揭曉那一次 hub 裡的其他來源（存在 seenOthers，之後再調也不會變）
    let reveal = '';
    if (st.seenVanish) {
      const so = Array.isArray(st.seenOthers) ? st.seenOthers : [];
      reveal = so.length
        ? `你調出的那一次，hub 裡的${joinLabels(so)}照常出現，連線也沒有失敗，所以光看有沒有報錯看不出來；要拿清單對照你預期該有的工具。`
        : '你調出的那一次 hub 裡只有 time，清單是空的，可是連線沒有失敗、也沒有報錯，所以光看有沒有報錯看不出來；要拿清單對照你預期該有的工具。';
    }
    // 還沒揭曉時，提示從目前的狀態算：還差哪幾步才看得到結果
    const todo = [];
    if (!hasTime) todo.push(st.pin ? '把 time 勾進 hub、切成「不釘」' : '把 time 勾進 hub');
    else if (st.pin) todo.push('把 time 切成「不釘」');
    else todo.push('time 保持「不釘」');
    if (st.auth && !st.token) todo.push('認證切成「不掛」或帶上 token');
    const howTo = todo.length
      ? `到下面，${joinLabels(todo)}，看清單變成怎樣，這裡就會對照你的猜測。`
      : '下面的設定已經是這個情況，動一下任一個控制項，這裡就會對照你的猜測。';

    if (!g && st.seenVanish) {
      guessMsg.textContent = `你沒有先猜，就在下面試出了答案：time 的兩個工具不見，也沒報錯。${reveal}${lockNote}`;
    } else if (!g && locked()) {
      guessMsg.textContent = `你沒有先猜，就在 ③ 第 1 題作答了，${lockNote}下面照樣可以調。`;
    } else if (!g) {
      guessMsg.textContent = '猜一個再往下試；不猜也可以直接試。';
    } else if (!st.seenVanish) {
      guessMsg.textContent = `你猜「${g.t}」。${howTo}`
        + (locked() ? `你已經在 ③ 第 1 題作答過，${lockNote}` : '');
    } else {
      guessMsg.textContent = (st.guess === 'vanish' ? `猜對了：${g.t}。` : `你猜「${g.t}」；試出來是 time 的兩個工具不見、也沒報錯。`)
        + reveal + `答案已經揭曉，${lockNote}`;
    }

    // 答案剛揭曉的那一下，對照句接在剛動的控制項正下方那一行（手機上不用往上捲回 ①）
    if (justRevealed) {
      let cmp;
      if (!g) cmp = '① 的答案：time 的兩個工具不見，也沒報錯（你沒有先猜）。';
      else if (g.id === 'vanish') cmp = '對照 ① 的猜測：猜對了，time 的兩個工具不見，也沒報錯。';
      else cmp = `對照 ① 的猜測：你猜「${g.t}」；試出來是 time 的兩個工具不見、也沒報錯。`;
      const line = { src: srcLine, pin: pinLine, auth: authLine, token: tokenLine }[last];
      line?.append(h('span', { class: 'hb-cmp' }, cmp));
    }

    renderQuiz();
  }

  render();
}
