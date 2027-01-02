// 06 節：自己組一台 hub。讀者勾要放進 hub 的來源（自己的工具、time、Context7）、
// 決定 time 要不要釘住舊的握手協定、hub 掛不掛認證、這次連線帶不帶 token，
// 即時看到客戶端列出的工具清單，以及「預期會有、清單上卻沒有」的工具。
// 規則只取自本單元：
// - 04 節實測：三個來源的工具是 hello、time_get_current_time、time_convert_time、c7_resolve-library-id、c7_query-docs；
//   前綴來自 mount 時給的名字，自己的工具不加前綴。
// - 04 節踩到的坑：只會握手協定的 time 沒有釘住時，它的工具整組從清單消失，沒有報錯；Context7 是新協定，不用釘。
// - 05 節：hub 對外前掛上補充課 A 的認證；01 節：沒帶 token 的請求一律被擋下。
// 認證只分「擋下／放行」，是簡化；互動裡有一句寫明這是簡化的示意，不是實測。
// 兩題小題選項每次載入都打亂，同一題三個選項字數相近。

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
        why: '上面試過：time 沒釘住時，它的工具整組不見，其他照常。只有真的列一次清單、看到 time 開頭的工具，才知道它有接上。' },
      { k: 'b', t: 'hub 啟動時沒出現任何報錯訊息',
        why: '上面試過：time 沒釘住、工具整組不見的時候，也沒有任何報錯。沒報錯證明不了 time 有接上。' },
      { k: 'c', t: '連 hub 列清單，Context7 的工具都在',
        why: 'Context7 是新協定，不用釘也會出現。它在不代表 time 在，要看的是 time 自己的工具。' },
    ],
  },
  {
    id: 'door',
    q: '你請 AI 在 hub 這一層掛上認證，準備開給團隊從外面連。要試哪幾次才收？',
    options: [
      { k: 'a', t: '不帶和帶 token 各連一次，兩次都看', ok: true,
        why: '門有兩半：不帶 token 要被擋下，帶了 token 要放行，而且三個來源的工具都還在。兩次都試過，才知道門加對了、後面也沒弄壞。' },
      { k: 'b', t: '帶 token 連一次，工具都在就收下',
        why: '上面把認證關掉時，帶 token 也是全部都在。只試這一次，看不出門到底有沒有加上。' },
      { k: 'c', t: '不帶 token 連一次，被擋下就收下',
        why: '被擋下只證明門是關的。帶了 token 之後放不放得進來、三個來源的工具還在不在，要再試一次才知道。' },
    ],
  },
];

const CSS = `
.hb { display: grid; gap: .8rem; color: var(--ac-fg); }
.hb p { margin: 0; line-height: 1.7; }
.hb-box { display: grid; gap: .6rem; padding: .75rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius);
  background: var(--ac-bg-elev, var(--ac-surface)); min-width: 0; }
.hb-h { font-weight: 700; }
.hb .ac-choice__btn { min-height: 40px; min-width: 44px; }
.hb-guess { display: flex; flex-wrap: wrap; gap: .4rem; }
.hb-chip { min-height: 40px; padding: .35rem .8rem; border: 1px solid var(--ac-border); border-radius: 999px;
  background: var(--ac-surface); color: var(--ac-fg); font: inherit; font-size: .92rem; cursor: pointer; }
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
  const store = ctx.persist('hub', {
    default: {
      guess: null, mounted: { own: true, time: false, c7: true }, pin: false, auth: false, token: false,
      seenVanish: false, seenBlocked: false, seenDoorOk: false, picks: {},
    },
    validate: (v) => v && v.mounted && typeof v.mounted === 'object'
      && typeof v.pin === 'boolean' && typeof v.auth === 'boolean' && typeof v.token === 'boolean'
      && v.picks && typeof v.picks === 'object',
    version: 1,
  });
  let st = store.get();
  const save = () => store.set(st);
  const guessOrder = shuffle(GUESS);
  const orders = Object.fromEntries(QUIZ.map((qz) => [qz.id, shuffle(qz.options)]));

  el.append(h('style', {}, CSS));

  // ① 先猜
  const guessBtns = guessOrder.map((g) => h('button', {
    type: 'button', class: 'hb-chip', 'data-id': g.id,
    onclick: () => { st.guess = g.id; save(); render(); },
  }, g.t));
  const guessMsg = h('p', { class: 'hb-note', 'aria-live': 'polite' });
  const guessBox = h('div', { class: 'hb-box' },
    h('p', { class: 'hb-h' }, '① 先猜：hub 裡已經有自己的工具和 Context7。你把 time 也放進去，但沒有把它釘住舊的握手協定。客戶端連 hub 列工具清單，會看到什麼？'),
    h('div', { class: 'hb-guess', role: 'group', 'aria-label': '你的猜測' }, guessBtns),
    guessMsg);

  // ② 組 hub
  const srcInputs = {};
  const srcEls = SOURCES.map((s) => {
    const input = h('input', { type: 'checkbox', checked: !!st.mounted[s.id] });
    input.addEventListener('change', () => { st.mounted[s.id] = input.checked; save(); render(); });
    srcInputs[s.id] = input;
    return h('label', { class: 'hb-src' }, input, h('span', {}, s.label));
  });

  const seg = (key, items, label) => choiceGroup(items, {
    label, variant: 'seg', value: st[key] ? 'on' : 'off',
    onChange: (id) => { if (!id) return; st[key] = id === 'on'; save(); render(); },
  });
  const pinPick = seg('pin', [{ id: 'off', label: '不釘' }, { id: 'on', label: '釘住握手協定' }], 'time 要不要釘住舊的握手協定');
  const authPick = seg('auth', [{ id: 'off', label: '不掛' }, { id: 'on', label: '掛上認證' }], 'hub 這一層掛不掛認證');
  const tokenPick = seg('token', [{ id: 'off', label: '不帶' }, { id: 'on', label: '帶 token' }], '這次連 hub 帶不帶 token');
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
        h('div', { class: 'hb-srcs', role: 'group', 'aria-label': '放進 hub 的來源' }, srcEls)),
      h('div', { class: 'hb-ctl-item' }, h('span', { class: 'hb-lab' }, 'time 要不要釘住舊的握手協定'), pinPick.el, pinSub),
      h('div', { class: 'hb-ctl-item' }, h('span', { class: 'hb-lab' }, 'hub 這一層掛不掛認證'), authPick.el),
      h('div', { class: 'hb-ctl-item' }, h('span', { class: 'hb-lab' }, '這次連 hub 帶不帶 token'), tokenPick.el, tokenSub)),
    h('div', { class: 'hb-out' },
      h('p', { class: 'hb-lab' }, '客戶端連 hub、列一次工具清單的結果'),
      stateEl, listEl, missEl),
    msg,
    h('p', { class: 'hb-note' }, '這是簡化的示意，不是實測：工具名照 04 節實測列出的五個；time 沒釘住時整組消失、沒有報錯，照 04 節踩到的坑；認證只分「擋下」和「放行」兩種。'));

  // ③ 兩題小題
  const quizBox = h('div', { class: 'hb-box' });

  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    store.reset(); st = store.get();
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
      const opts = orders[qz.id].map((o) => {
        const picked = picks.includes(o.k);
        const show = picked || solved;
        const cls = show ? (o.ok ? ' is-right' : (picked ? ' is-wrong' : '')) : '';
        const mark = show ? (o.ok ? '✓' : (picked ? '✗' : '・')) : '○';
        return h('li', {}, h('button', {
          type: 'button', class: `hb-opt${cls}`, 'aria-disabled': solved || picked ? 'true' : null,
          'data-k': `${qz.id}-${o.k}`,
          onclick: () => {
            if (solved || picked) return;
            st.picks[qz.id] = [...picks, o.k];
            save();
            renderQuiz();
            quizBox.querySelector(`[data-k="${qz.id}-${o.k}"]`)?.focus();
          },
        },
        h('span', { 'aria-hidden': 'true' }, mark),
        h('span', {},
          show ? h('span', { class: 'ac-sr-only' }, o.ok ? '正確：' : (picked ? '你選過，不對：' : '不是這個：')) : null,
          o.t,
          show ? h('span', { class: 'hb-why' }, o.why) : null)));
      });
      return h('div', { style: { display: 'grid', gap: '.4rem' } },
        h('p', {}, `${qi + 1}. ${qz.q}`),
        h('ul', { class: 'hb-opts' }, opts),
        picks.length && !solved ? h('p', { class: 'hb-note' }, '還不是這個，原因寫在你選的選項下面。可以回上面試一試，再選一個。') : null);
    });
    quizBox.replaceChildren(h('p', { class: 'hb-h' }, '③ 試完之後，回答兩個問題'), ...items);
  }

  const toolRow = (t, ok) => h('li', { class: 'hb-tool', 'data-ok': String(ok) },
    h('span', { 'aria-hidden': 'true' }, ok ? '✓' : '✗'),
    h('span', { class: 'hb-name' }, ok ? null : h('span', { class: 'ac-sr-only' }, '不見了：'), t.name),
    h('span', { class: 'hb-from' }, `來自${t.src.label}・${t.src.does}`));

  function render() {
    const sim = simulate(st);
    const hasTime = !!st.mounted.time;
    const any = sim.expected.length > 0;

    pinSub.dataset.off = String(!hasTime);
    pinSub.textContent = hasTime
      ? 'Context7 本身是新協定，04 節說不用釘，所以這裡只有 time 的開關。'
      : 'time 還沒放進 hub，這個開關現在不影響結果。Context7 本身是新協定，不用釘。';
    tokenSub.dataset.off = String(!st.auth);
    tokenSub.textContent = st.auth ? '掛了認證，帶不帶 token 會決定放不放行。' : 'hub 沒掛認證時，帶不帶 token 結果都一樣。';

    // 記下讀者試過的翻轉
    if (!sim.blocked && sim.missing.length) st.seenVanish = true;
    if (sim.blocked && any) st.seenBlocked = true;
    if (st.auth && st.token && any && !sim.missing.length) st.seenDoorOk = true;
    save();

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

    // 說明
    if (!any) {
      msg.dataset.tone = 'warn';
      msg.textContent = 'hub 裡還沒有放任何來源，清單當然是空的。勾一兩個來源再看。';
    } else if (sim.blocked) {
      msg.dataset.tone = 'ok';
      msg.textContent = 'hub 掛了認證，這次沒帶 token，整台都被擋下——這正是門該做的事。只試到這裡還不夠：把「帶 token」打開，確認帶了之後放得進來，而且工具都還在。';
    } else if (sim.missing.length) {
      msg.dataset.tone = 'bad';
      msg.textContent = `time 的 ${sim.missing.length} 個工具整組不見，而且沒有任何報錯，其他來源照常。如果只看「有沒有報錯」，你會以為一切正常。time 只會舊的握手協定，沒釘住就接不上；把它釘住握手協定，看它回不回來。`;
    } else if (!st.auth) {
      msg.dataset.tone = 'warn';
      msg.textContent = `預期的 ${sim.expected.length} 個工具都在。不過 hub 沒掛認證：任何人不帶 token 也看得到、用得到這份清單。要開給團隊從外面連，先在 hub 這一層掛上認證，再兩種都試。`;
    } else {
      msg.dataset.tone = 'ok';
      msg.textContent = `帶了 token 放得進來，預期的 ${sim.expected.length} 個工具都在。${st.seenBlocked ? '你也試過不帶 token 會被擋下——兩邊都試過，這扇門才算加對了。' : '再把 token 拿掉試一次，確認不帶的人真的被擋下，兩邊都試過才算數。'}`;
    }

    // 猜測
    guessBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === st.guess)));
    if (!st.guess) {
      guessMsg.textContent = '猜一個再往下試；不猜也可以直接試。';
    } else if (!st.seenVanish) {
      const g = GUESS.find((x) => x.id === st.guess);
      guessMsg.textContent = `你猜「${g.t}」。下面把 time 勾進 hub、保持「不釘」，看清單變成怎樣，這裡就會對照你的猜測。`;
    } else {
      const g = GUESS.find((x) => x.id === st.guess);
      guessMsg.textContent = (st.guess === 'vanish' ? `猜對了：${g.t}。` : `你猜「${g.t}」；試出來是 time 的兩個工具不見、也沒報錯。`)
        + '其他來源照常出現，連線也沒有失敗，所以光看有沒有報錯看不出來；要拿清單對照你預期該有的工具。';
    }

    renderQuiz();
  }

  render();
}
