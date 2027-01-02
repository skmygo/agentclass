// 06 節：讀者自己調一把 token，看客戶端收到什麼、伺服器 log 寫什麼、工具清單上有沒有打烊。
// 規則與字句只取自本單元前文：
// - 開頭互動（notebook 實測）：不帶 token → 401 ＋ WWW-Authenticate: Bearer；過期的 JWT → 401 ＋ error="invalid_token"，原因只進伺服器 log；
//   guest 清單是 [remember, whoami]、呼叫打烊得到 Unknown tool；alice 清單有 close_shop、呼叫回「已打烊」。
// - 01 節：亂掰的 token 同樣 401、只說 invalid_token，不告訴你原因，真正原因只進伺服器 log。
// - 02 節：close_shop 要 admin，對沒權限的人隱形；多個 scope 是 AND。
// - 03 節：JWT 內容不是加密、任何人都能解開看；伺服器用公鑰驗章；三種壞 token（audience 給別的 app、過期、別組金鑰）線路上一模一樣。
// 伺服器 log 那一欄是白話示意，不是實際的 log 寫法；互動裡有一句話寫明這是簡化的示意，不是實測。
// 兩題小題的選項每次載入都打亂，三個選項字數相近。
// 起始狀態是「不帶 token」：「試過」清單的五項一項都不滿足，要讀者自己調出來才打 ✓（例如按「alice 的 token」就是「scope 夠、打烊叫得動」）。
// 一次只壞一項的壞法試過兩種（對照出現），或在 ③ 第 1 題作答過（它的解說寫著答案），① 的猜測就鎖住；按「重來」才解開。

const FAULT_LOG = {
  sig: '簽章驗不過：不是這家 SSO 的私鑰簽的',
  aud: 'audience 不對：這把 token 是發給別的 app 的',
  exp: 'token 已經過期',
};
const FAULT_NAME = { sig: '別組金鑰簽的', aud: '發給別的 app', exp: '已經過期' };

const GUESS = [
  { id: 'diff', t: '三把各收到一句不同的原因' },
  { id: 'same', t: '三把收到的回應一模一樣' },
  { id: 'sig', t: '只有別組金鑰簽的會被擋' },
];

const QUIZ = [
  {
    id: 'log',
    q: '呼叫一直收到 401 invalid_token，你請 AI 找出原因。它交回什麼，你才收？',
    hint: '上面三個地方，哪一個會跟著壞法不同而改變？一次只調壞一項，換不同的項目比比看。',
    options: [
      { k: 'a', t: '附上伺服器 log 裡寫出真正原因的那一行', ok: true,
        why: '把上面的 token 一次只調壞一項（發給別的 app、已經過期、別組金鑰簽的），客戶端那一欄都是同一句 401 invalid_token，只有伺服器 log 那一欄寫得出是哪一種。' },
      { k: 'b', t: '把客戶端收到的那句回應，逐字再讀一遍',
        why: '把上面的 token 一次只調壞一項，三種壞法在客戶端那一欄都是「← 401」和「← WWW-Authenticate: Bearer error="invalid_token"」，一個字都不變，讀幾遍都分不出來。' },
      { k: 'c', t: '換一把新的 token 重試，成功了就算找到',
        why: '新 token 可能同時改對了好幾項，成功只說明現在這把沒問題，說不出原來那把壞在哪一項。' },
    ],
  },
  {
    id: 'hide',
    q: '你請 AI 把打烊設成只有 admin 能用。要看到什麼，你才收？',
    hint: '只試一種 token 夠嗎？上面按「alice 的 token」和「guest 的 token」各看一次客戶端那一欄。',
    options: [
      { k: 'a', t: '有 admin 的叫得動，沒有的清單上看不到它', ok: true,
        why: '兩邊都要試：上面按「alice 的 token」，清單上有打烊、呼叫回「已打烊」；按「guest 的 token」，清單是「[remember, whoami]   （沒有 close_shop）」。' },
      { k: 'b', t: '沒有 admin 的 token 一呼叫，就收到 401',
        why: '上面按「guest 的 token」看客戶端那一欄：token 本身算數，沒有出現 401，呼叫打烊得到的是「Unknown tool: \'close_shop\'」。' },
      { k: 'c', t: '用 alice 的 token 呼叫一次，回已打烊',
        why: '這只證明有 admin 的人叫得動；沒有 admin 的 token 會怎樣，這樣看不出來。' },
    ],
  },
];

const CSS = `
.tk { display: grid; gap: .8rem; color: var(--ac-fg); }
.tk p { margin: 0; line-height: 1.7; }
.tk-box { display: grid; gap: .6rem; padding: .75rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius);
  background: var(--ac-bg-elev, var(--ac-surface)); min-width: 0; }
.tk-h { font-weight: 700; }
.tk .ac-choice__btn { min-height: 44px; min-width: 44px; }
.tk-guess { display: flex; flex-wrap: wrap; gap: .4rem; }
.tk-chip { min-height: 44px; padding: .35rem .8rem; border: 1px solid var(--ac-border); border-radius: 999px;
  background: var(--ac-surface); color: var(--ac-fg); font: inherit; font-size: .92rem; cursor: pointer; }
.tk-chip[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); font-weight: 700; }
.tk-chip:focus-visible, .tk-opt:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.tk-presets { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.tk .ac-btn { min-height: 44px; }
.tk-ctl { display: grid; gap: .5rem; }
.tk-item { display: grid; gap: .25rem; }
.tk-line { margin: 0; padding-left: .55rem; border-left: 3px solid var(--ac-border); font-size: .88rem; line-height: 1.6; }
.tk-line[data-tone="bad"] { border-left-color: var(--ac-danger); }
.tk-line[data-tone="ok"] { border-left-color: var(--ac-ok); }
.tk-line[data-tone="warn"] { border-left-color: var(--ac-warn); }
.tk-cmp { font-weight: 700; border-left-color: var(--ac-accent); }
.tk-cmp[hidden] { display: none; }
.tk-chip[aria-disabled="true"] { cursor: default; opacity: .7; }
.tk-chip[aria-disabled="true"][aria-pressed="true"] { opacity: 1; }
.tk-row { display: flex; flex-wrap: wrap; gap: .3rem .6rem; align-items: center; }
.tk-lab { font-size: .9rem; color: var(--ac-fg-muted); min-width: 7.5em; }
.tk-scopes { display: flex; flex-wrap: wrap; gap: .4rem; }
.tk-off { opacity: .55; }
.tk-panels { display: grid; gap: .6rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); }
.tk-p { display: grid; gap: .3rem; align-content: start; padding: .55rem .65rem; border: 1px solid var(--ac-border);
  border-radius: var(--ac-radius-sm); background: var(--ac-surface); min-width: 0; }
.tk-pt { font-size: .85rem; font-weight: 700; color: var(--ac-fg-muted); }
.tk-pre { margin: 0; font-family: var(--ac-font-mono); font-size: .85rem; line-height: 1.6; white-space: pre-wrap;
  overflow-wrap: anywhere; }
.tk-p[data-tone="bad"] { border-left: 4px solid var(--ac-danger); }
.tk-p[data-tone="ok"] { border-left: 4px solid var(--ac-ok); }
.tk-p[data-tone="warn"] { border-left: 4px solid var(--ac-warn); }
.tk-small { font-size: .85rem; color: var(--ac-fg-muted); }
.tk-msg { padding: .55rem .7rem; border-radius: var(--ac-radius-sm); border: 1px solid var(--ac-border); line-height: 1.7; }
.tk-msg[data-tone="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.tk-msg[data-tone="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.tk-msg[data-tone="warn"] { border-color: var(--ac-warn); background: var(--ac-warn-soft, var(--ac-surface)); }
.tk-tried { display: flex; flex-wrap: wrap; gap: .3rem .9rem; font-size: .88rem; }
.tk-note { font-size: .85rem; color: var(--ac-fg-muted); }
.tk-opts { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.tk-opt { display: grid; grid-template-columns: 1.3rem 1fr; gap: .4rem; width: 100%; min-height: 44px; padding: .5rem .7rem;
  text-align: left; font: inherit; line-height: 1.6; color: var(--ac-fg); border: 1px solid var(--ac-border);
  border-radius: var(--ac-radius-sm); background: var(--ac-surface); cursor: pointer; }
.tk-opt[aria-disabled="true"] { cursor: default; }
.tk-opt.is-right { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.tk-opt.is-wrong { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.tk-why { display: block; margin-top: .2rem; font-size: .9rem; }
.tk-foot { display: flex; justify-content: flex-end; }
`;

function shuffle(a) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

const DEFAULT = {
  send: false, sig: 'sso', aud: 'tea', exp: 'ok',
  scopes: { read: true, write: true, admin: true }, need: 'admin',
  guess: null, seen: {}, picks: {},
};

// 照目前的設定算一次：客戶端看到什麼、伺服器 log 寫什麼、清單上有什麼
function evaluate(st) {
  if (!st.send) return { kind: 'none', faults: [] };
  const faults = [];
  if (st.sig === 'other') faults.push('sig');
  if (st.aud === 'other') faults.push('aud');
  if (st.exp === 'past') faults.push('exp');
  if (faults.length) return { kind: 'bad', faults };
  const need = st.need === 'both' ? ['admin', 'write'] : ['admin'];
  const missing = need.filter((s) => !st.scopes[s]);
  return { kind: 'ok', faults, need, missing, canClose: missing.length === 0 };
}

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  const store = ctx.persist('token', {
    default: DEFAULT,
    validate: (v) => v && typeof v.send === 'boolean' && ['sso', 'other'].includes(v.sig) && ['tea', 'other'].includes(v.aud)
      && ['ok', 'past'].includes(v.exp) && ['admin', 'both'].includes(v.need) && v.scopes && typeof v.scopes === 'object'
      && v.seen && typeof v.seen === 'object' && v.picks && typeof v.picks === 'object'
      && (v.guess === null || GUESS.some((g) => g.id === v.guess)),
    version: 3,
  });
  let st = store.get();
  const save = () => store.set(st);
  const orders = Object.fromEntries(QUIZ.map((qz) => [qz.id, shuffle(qz.options)]));
  // 一次只壞一項試過的壞法；試過兩種，① 的對照就出現（答案揭曉）
  const badSeen = () => ['aud', 'exp', 'sig'].filter((k) => st.seen[k]);
  const triedTwo = () => badSeen().length >= 2;
  const quizSeen = () => Array.isArray(st.picks.log) && st.picks.log.length > 0;
  const locked = () => triedTwo() || quizSeen();

  el.append(h('style', {}, CSS));

  // ① 先猜
  const guessBtns = GUESS.map((g) => h('button', {
    type: 'button', class: 'tk-chip', 'data-id': g.id,
    onclick: () => { if (locked()) return; st.guess = g.id; save(); render(); },
  }, g.t));
  const guessMsg = h('p', { class: 'tk-note', 'aria-live': 'polite' });
  const guessBox = h('div', { class: 'tk-box' },
    h('p', { class: 'tk-h' }, '① 先猜：三把壞 token，一把發給別的 app、一把已經過期、一把用別組金鑰簽的。客戶端拿它們呼叫打烊，收到的回應會怎樣？'),
    h('div', { class: 'tk-guess', role: 'group', 'aria-label': '你的猜測' }, guessBtns),
    guessMsg);

  // ② 調一把 token
  // 讀者每動一次控制項都經過 act()：狀態真的改變了才記「試過」與「剛才」，一載入或按已選著的那一邊都不算。
  let last = null; // { key, before: { out, log } }
  const snap = () => JSON.stringify({ send: st.send, sig: st.sig, aud: st.aud, exp: st.exp, need: st.need, scopes: st.scopes });
  const act = (key, mutate) => {
    const before = snap();
    const r0 = evaluate(st);
    const prev = { out: outcome(r0), log: logText(r0, st) };
    mutate();
    if (snap() === before) { last = { key, same: true }; render(); return; }
    const n0 = badSeen().length;
    last = { key, before: prev };
    recordSeen();
    // 這一下讓 ① 的對照出現或改變（試過的壞法變成兩種、三種）：剛動的控制項正下方也放一份
    const n1 = badSeen().length;
    last.reveal = n1 >= 2 && n1 > n0;
    save(); render();
  };
  const seg = (items, label, key) => choiceGroup(items, {
    label, variant: 'seg', value: st[key],
    onChange: (id) => { if (!id) return; act(key, () => { st[key] = id; }); },
  });
  const sendPick = choiceGroup([{ id: 'yes', label: '帶 token' }, { id: 'no', label: '不帶' }], {
    label: '帶不帶 token', variant: 'seg', value: st.send ? 'yes' : 'no',
    onChange: (id) => { if (!id) return; act('send', () => { st.send = id === 'yes'; }); },
  });

  const sigPick = seg([{ id: 'sso', label: 'SSO 的私鑰' }, { id: 'other', label: '別組金鑰' }], '誰簽的', 'sig');
  const audPick = seg([{ id: 'tea', label: 'tea-shop（這台）' }, { id: 'other', label: '別的 app' }], '發給哪個 app', 'aud');
  const expPick = seg([{ id: 'ok', label: '還沒過期' }, { id: 'past', label: '已經過期' }], '過期了沒', 'exp');
  const scopeBtns = ['read', 'write', 'admin'].map((s) => h('button', {
    type: 'button', class: 'tk-chip', 'data-s': s,
    onclick: () => act('scopes', () => { st.scopes = { ...st.scopes, [s]: !st.scopes[s] }; }),
  }, s));
  const needPick = seg([{ id: 'admin', label: '只要 admin' }, { id: 'both', label: 'admin 和 write 都要' }], '打烊要求哪些權限標籤', 'need');

  // 每個控制項正下方一行跟著變的結論
  const lines = {};
  const cmps = {};
  const item = (key, ...row) => {
    lines[key] = h('p', { class: 'tk-line', 'aria-live': 'polite', 'data-line': key });
    cmps[key] = h('p', { class: 'tk-line tk-cmp', 'aria-live': 'polite', 'data-cmp': key, hidden: true });
    return h('div', { class: 'tk-item' }, h('div', { class: 'tk-row' }, ...row), lines[key], cmps[key]);
  };

  const tokenRows = h('div', { class: 'tk-ctl' },
    item('sig', h('span', { class: 'tk-lab' }, '誰簽的'), sigPick.el),
    item('aud', h('span', { class: 'tk-lab' }, '發給哪個 app'), audPick.el),
    item('exp', h('span', { class: 'tk-lab' }, '過期了沒'), expPick.el),
    item('scopes', h('span', { class: 'tk-lab' }, '裡面的權限標籤（scope）'),
      h('div', { class: 'tk-scopes', role: 'group', 'aria-label': '裡面的權限標籤（scope，可多選）' }, scopeBtns)));

  const applyPreset = (p) => {
    act('preset', () => { Object.assign(st, p); st.scopes = { ...p.scopes }; });
    syncControls();
  };
  const base = { send: true, sig: 'sso', aud: 'tea', exp: 'ok' };
  const ALICE = { read: true, write: true, admin: true };
  const GUEST = { read: true, write: false, admin: false };
  const presets = item('preset',
    h('span', { class: 'tk-lab' }, '從這裡開始'),
    h('button', { type: 'button', class: 'ac-btn ac-btn--sm',
      onclick: () => applyPreset({ ...base, scopes: ALICE }) }, 'alice 的 token'),
    h('button', { type: 'button', class: 'ac-btn ac-btn--sm',
      onclick: () => applyPreset({ ...base, scopes: GUEST }) }, 'guest 的 token'));

  const payloadP = h('div', { class: 'tk-p' }, h('span', { class: 'tk-pt' }, 'token 裡寫了什麼（任何人都能解開看）'));
  const payloadPre = h('pre', { class: 'tk-pre' });
  const payloadNote = h('p', { class: 'tk-small' });
  payloadP.append(payloadPre, payloadNote);
  const clientP = h('div', { class: 'tk-p' }, h('span', { class: 'tk-pt' }, '客戶端收到的'));
  const clientPre = h('pre', { class: 'tk-pre' });
  clientP.append(clientPre);
  const logP = h('div', { class: 'tk-p' }, h('span', { class: 'tk-pt' }, '伺服器 log（只有伺服器看得到）'));
  const logPre = h('pre', { class: 'tk-pre' });
  logP.append(logPre);

  const msg = h('p', { class: 'tk-msg', 'aria-live': 'polite' });
  const tried = h('div', { class: 'tk-tried', 'aria-label': '試過的情況' });

  const workBox = h('div', { class: 'tk-box' },
    h('p', { class: 'tk-h' }, '② 自己調一把 token，看三個地方怎麼變'),
    presets,
    item('send', h('span', { class: 'tk-lab' }, '帶不帶 token'), sendPick.el),
    tokenRows,
    h('p', { class: 'tk-note' }, '權限標籤（scope）寫在 token 裡，像 read、write、admin；伺服器看這把 token 有哪些標籤，決定它能用哪些工具。'),
    item('need', h('span', { class: 'tk-lab' }, '伺服器這邊：打烊要求哪些權限標籤（scope）'), needPick.el),
    h('div', { class: 'tk-panels' }, payloadP, clientP, logP),
    msg, tried,
    h('p', { class: 'tk-note' }, '這是簡化的示意，不是實測：客戶端收到的那幾行取自本頁開頭的實測紀錄與 02 節的表格，規則取自 01–03 節；伺服器 log 那一欄用白話寫出原因，實際的 log 寫法不同。'));

  const quizBox = h('div', { class: 'tk-box' });

  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    store.reset(); st = store.get(); last = null;
    syncControls(); render();
  } }, '重來');

  el.append(h('div', { class: 'tk' }, guessBox, workBox, quizBox, h('div', { class: 'tk-foot' }, reset)));

  function syncControls() {
    sendPick.set(st.send ? 'yes' : 'no');
    sigPick.set(st.sig); audPick.set(st.aud); expPick.set(st.exp); needPick.set(st.need);
  }

  // 記下讀者試過的翻轉（只在讀者動了控制項、狀態真的改變時呼叫）
  function recordSeen() {
    const r = evaluate(st);
    if (r.kind === 'none') st.seen.none = true;
    if (r.kind === 'bad' && r.faults.length === 1) st.seen[r.faults[0]] = true;
    if (r.kind === 'ok' && r.canClose) st.seen.open = true;
    if (r.kind === 'ok' && !r.canClose) st.seen.hidden = true;
    if (r.kind === 'ok' && !r.canClose && st.need === 'both' && st.scopes.admin) st.seen.and = true;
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
          type: 'button', class: `tk-opt${cls}`, 'aria-disabled': solved || picked ? 'true' : null,
          'data-k': `${qz.id}-${o.k}`,
          onclick: () => {
            if (solved || picked) return;
            st.picks[qz.id] = [...picks, o.k];
            save();
            if (qz.id === 'log') { render(); } else { renderQuiz(); } // 第 1 題的解說寫著 ① 的答案，① 要跟著鎖住
            quizBox.querySelector(`[data-k="${qz.id}-${o.k}"]`)?.focus();
          },
        },
        h('span', { 'aria-hidden': 'true' }, mark),
        h('span', {},
          show ? h('span', { class: 'ac-sr-only' }, o.ok ? '正確：' : (picked ? '你選過，不對：' : '不是這個：')) : null,
          o.t,
          show ? h('span', { class: 'tk-why' }, o.why) : null)));
      });
      return h('div', { style: { display: 'grid', gap: '.4rem' } },
        h('p', {}, `${qi + 1}. ${qz.q}`),
        h('ul', { class: 'tk-opts' }, opts),
        picks.length && !solved ? h('p', { class: 'tk-note' }, `還不是這個，原因寫在你選的選項下面。提示：${qz.hint}`) : null);
    });
    quizBox.replaceChildren(h('p', { class: 'tk-h' }, '③ 調完之後，回答兩個問題'), ...items);
  }

  function render() {
    const r = evaluate(st);
    const scopeList = ['read', 'write', 'admin'].filter((s) => st.scopes[s]);
    const scopeTxt = scopeList.length ? scopeList.join(' ') : '（沒有）';
    const scopeIs = scopeList.length ? ` ${scopeTxt}` : '（沒有）'; // 接在「scope 是」後面
    const out = outcome(r);
    const tone = r.kind === 'ok' ? (r.canClose ? 'ok' : 'warn') : 'bad';

    // 控制項的樣子
    tokenRows.classList.toggle('tk-off', !st.send);
    scopeBtns.forEach((b) => b.setAttribute('aria-pressed', String(!!st.scopes[b.dataset.s])));
    const isLocked = locked();
    guessBtns.forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.id === st.guess));
      if (isLocked) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
    });

    // 每個控制項正下方的結論
    const otherFaults = (k) => r.faults.filter((f) => f !== k).map((f) => `「${FAULT_NAME[f]}」`).join('、');
    const faultLine = (k, okTxt, badTxt) => {
      if (!st.send) return '沒帶 token，這一項現在不起作用';
      if (r.faults.includes(k)) return `${badTxt}（客戶端看不出是這一項，伺服器 log 才寫）`;
      const others = otherFaults(k);
      return others ? `${okTxt}，但還有${others}沒改對` : okTxt;
    };
    const needTxt = st.need === 'both' ? 'admin 和 write' : 'admin';
    const scopeVsNeed = () => (r.kind === 'ok'
      ? (r.missing.length ? `打烊要 ${needTxt}，少了 ${r.missing.join(' 和 ')}` : `打烊要 ${needTxt}，這把${st.need === 'both' ? '都' : ''}有`)
      : (st.send ? 'token 先在門口被擋，scope 還派不上用場' : '沒帶 token，scope 還派不上用場'));
    const isAlice = st.send && st.sig === 'sso' && st.aud === 'tea' && st.exp === 'ok' && scopeList.join(' ') === 'read write admin';
    const isGuest = st.send && st.sig === 'sso' && st.aud === 'tea' && st.exp === 'ok' && scopeList.join(' ') === 'read';
    const lineTxt = {
      preset: !st.send ? '現在沒帶 token（alice、guest 的 token 都要帶上才算）'
        : (isAlice ? '現在這把就是 alice 的 token（read write admin）'
          : (isGuest ? '現在這把就是 guest 的 token（read）' : '現在這把不是 alice 也不是 guest 的 token（下面有幾項跟它們不同）')),
      send: st.send ? '帶了 token' : '沒帶 token',
      sig: faultLine('sig', '簽章驗得過', '簽章驗不過'),
      aud: faultLine('aud', '是發給這台的', '是發給別的 app 的'),
      exp: faultLine('exp', '還在期限內', '已經過期'),
      scopes: `這把的 scope：${scopeTxt}；${scopeVsNeed()}`,
      need: `打烊要 ${needTxt}；${r.kind === 'ok' ? `這把的 scope 是${scopeIs}，${r.missing.length ? `少了 ${r.missing.join(' 和 ')}` : (st.need === 'both' ? '都有' : '有 admin')}` : (st.send ? 'token 先在門口被擋，這一項還派不上用場' : '沒帶 token，這一項還派不上用場')}`,
    };
    const curLog = logText(r, st);
    Object.entries(lines).forEach(([k, node]) => {
      let t = `${lineTxt[k]} → ${out}`;
      if (last && last.key === k) {
        if (last.same) t += '（這一項本來就是這樣，沒有改變）';
        else if (last.before.out !== out) t += `（剛才：${last.before.out}）`;
        else if (r.kind === 'bad' && last.before.log !== curLog) t += '（客戶端收到的跟剛才一模一樣，只有伺服器 log 變了）';
        else t += '（客戶端收到的跟剛才一樣）';
      }
      node.textContent = t;
      node.dataset.tone = tone;
    });

    // token 裡寫了什麼
    if (!st.send) {
      payloadPre.textContent = '（沒帶 token，沒有東西可看）';
      payloadNote.textContent = '';
    } else {
      payloadPre.textContent = [
        `aud: ${st.aud === 'tea' ? 'tea-shop' : '別的 app'}`,
        `exp: ${st.exp === 'ok' ? '還沒到' : '已經過了'}`,
        `scope: ${scopeTxt}`,
      ].join('\n');
      payloadNote.textContent = `簽章：${st.sig === 'sso' ? 'SSO 的私鑰' : '別組金鑰'}簽的。解開內容只看得到上面幾行；簽章是不是真的，要伺服器用公鑰驗過才知道。`;
    }

    // 客戶端與伺服器 log
    logPre.textContent = curLog;
    if (r.kind === 'none') {
      clientP.dataset.tone = 'bad';
      clientPre.textContent = 'POST /mcp  tools/call close_shop  （沒有 Authorization）\n← 401\n← WWW-Authenticate: Bearer';
      logP.dataset.tone = 'warn';
    } else if (r.kind === 'bad') {
      clientP.dataset.tone = 'bad';
      clientPre.textContent = 'POST /mcp  tools/call close_shop  Authorization: Bearer eyJ…\n← 401\n← WWW-Authenticate: Bearer error="invalid_token"';
      logP.dataset.tone = 'warn';
    } else {
      clientP.dataset.tone = r.canClose ? 'ok' : 'warn';
      const list = r.canClose ? '[close_shop, remember, whoami]' : '[remember, whoami]   （沒有 close_shop）';
      const call = r.canClose ? '← "已打烊"' : "← Unknown tool: 'close_shop'";
      clientPre.textContent = `POST /mcp  tools/list  Authorization: Bearer eyJ…\n← ${list}\nPOST /mcp  tools/call close_shop\n${call}`;
      logP.dataset.tone = 'ok';
    }

    // 說明
    const untried = ['aud', 'exp', 'sig'].filter((k) => !st.seen[k] && !r.faults.includes(k));
    const names = (ks) => ks.map((k) => `「${FAULT_NAME[k]}」`).join('、');
    if (r.kind === 'none') {
      msg.dataset.tone = 'bad';
      msg.textContent = '沒帶 token：門口就擋下，回 401，連工具清單都拿不到。改成「帶 token」，再把其中一項調壞看看。';
    } else if (r.kind === 'bad' && r.faults.length === 1) {
      msg.dataset.tone = 'bad';
      msg.textContent = `這把 token 只有一個問題：${FAULT_NAME[r.faults[0]]}。客戶端只收到 401 invalid_token，真正原因只寫在伺服器 log。`
        + (untried.length
          ? `把這一項改回來、換${untried.map((k) => `「${FAULT_NAME[k]}」`).join('或')}調壞，比比看客戶端那兩行有沒有變。`
          : '三種壞法你都一次只壞一項試過了：客戶端那兩行每一次都一樣。');
    } else if (r.kind === 'bad') {
      msg.dataset.tone = 'bad';
      msg.textContent = `這把 token 有 ${r.faults.length} 個問題（${names(r.faults)}），客戶端收到的還是同一句 401 invalid_token。要全部改對才會通過；光看客戶端的回應，看不出還剩哪一項不對，要看伺服器 log。`;
    } else if (r.canClose) {
      msg.dataset.tone = 'ok';
      let next = '';
      if (!st.seen.hidden) next = '把 admin 拿掉看看，打烊會怎樣。';
      else if (!st.seen.and && st.need === 'admin') next = '再把伺服器這邊改成「admin 和 write 都要」，留 admin、拿掉 write 看看。';
      else if (!st.seen.and) next = '留 admin、拿掉 write 看看。';
      msg.textContent = `token 算數，scope 也夠（打烊要 ${needTxt}，這把的 scope 是${scopeIs}）：清單上有打烊，呼叫回「已打烊」。${next}`;
    } else {
      msg.dataset.tone = 'warn';
      let why = `打烊要 ${needTxt}，這把的 scope 是${scopeIs}，少了 ${r.missing.join(' 和 ')}。`;
      if (st.need === 'both' && st.scopes.admin) why += '有 admin 也不夠，兩個都要有。';
      else if (st.scopes.write && !st.scopes.admin) why = `有 write 不等於有 admin。${why}`;
      msg.textContent = `token 本身算數，所以不是 401。${why}打烊直接從清單上消失，硬呼叫得到 Unknown tool：對這把 token 來說，這個工具不存在。`;
    }

    // 試過的情況
    const marks = [
      ['aud', '發給別的 app'], ['exp', '已經過期'], ['sig', '別組金鑰簽的'],
      ['hidden', 'scope 不夠、打烊消失'], ['open', 'scope 夠、打烊叫得動'],
    ];
    tried.replaceChildren(h('span', { class: 'tk-lab' }, '試過（要自己調出來才算）：'),
      ...marks.map(([k, t]) => h('span', {}, `${st.seen[k] ? '✓' : '○'} ${t}`)));

    // 猜測：只拿讀者真的調出來的壞法對照；揭曉後（或在 ③ 第 1 題作答過）猜測鎖住，留下的猜測一定是揭曉前猜的
    const seenBad = badSeen();
    const g = GUESS.find((x) => x.id === st.guess);
    const lockTail = triedTwo()
      ? '答案已經揭曉，猜測鎖住了；想從頭再猜，按最下面的「重來」。'
      : '你已經在 ③ 第 1 題作答過，猜測鎖住了；想從頭再猜，按最下面的「重來」。';
    let cmpText = '';
    if (!triedTwo()) {
      if (!g) {
        guessMsg.textContent = isLocked
          ? '你沒有先猜，就在 ③ 第 1 題作答了，猜測鎖住了；想從頭再猜，按最下面的「重來」。下面照樣可以調。'
          : '猜一個再往下調；不猜也可以直接調。';
      } else {
        guessMsg.textContent = `你猜「${g.t}」。用 alice 的 token 當起點，一次只把一項調壞（發給哪個 app、過期了沒、誰簽的），至少試兩種，這裡會對照你的猜測。`
          + (seenBad.length === 1 ? `你已經試過${names(seenBad)}，再試一種。` : '')
          + (isLocked ? lockTail : '');
      }
    } else {
      const rest = ['aud', 'exp', 'sig'].filter((k) => !st.seen[k]);
      const n = seenBad.length === 3 ? '三' : '兩';
      let head;
      if (!g) {
        head = `你沒有先猜，就在下面試出了答案：你試過的${n}種（${names(seenBad)}），客戶端收到的是同一句 401 invalid_token。`;
      } else if (st.guess === 'same') {
        head = rest.length ? `到目前為止跟你猜的一樣：你試過的${n}種（${names(seenBad)}）收到的回應一模一樣。`
          : '猜對了：三把收到的回應一模一樣。';
      } else if (st.guess === 'diff') {
        head = `你猜「${g.t}」；你試過的${n}種（${names(seenBad)}），客戶端收到的卻是同一句 401 invalid_token。`;
      } else {
        const nonSig = seenBad.filter((k) => k !== 'sig');
        head = `你猜「${g.t}」；你試的${names(nonSig)}也被擋了，收到的跟${st.seen.sig ? '別組金鑰簽的' : '其他壞法'}是同一句 401 invalid_token。`;
      }
      const mid = '客戶端分不出是哪一種壞法；真正原因只寫在伺服器 log。';
      guessMsg.textContent = `${head}${mid}所以查 401，要看伺服器 log。`
        + (rest.length ? `還沒試${names(rest)}，可以再試一次。` : '') + lockTail;
      cmpText = (g ? '對照 ① 的猜測：' : '') + head + mid; // 沒猜時 head 已經以「你沒有先猜」開頭
    }

    // 對照出現或改變的那一下：剛動的控制項正下方放同一句；動下一個控制項就收起來
    const cmpKey = last && last.reveal ? last.key : null;
    Object.entries(cmps).forEach(([k, node]) => {
      const show = !!cmpText && k === cmpKey;
      node.textContent = show ? cmpText : '';
      node.hidden = !show;
    });

    renderQuiz();
  }

  render();
}

function outcome(r) {
  if (r.kind === 'none') return '客戶端收到 401，連工具清單都拿不到';
  if (r.kind === 'bad') return '客戶端收到 401 invalid_token';
  if (r.canClose) return '清單上有打烊，呼叫回「已打烊」';
  return '清單上沒有打烊，硬呼叫得到 Unknown tool';
}

function logText(r, st) {
  if (r.kind === 'none') return '沒有帶 token';
  if (r.kind === 'bad') return r.faults.map((f) => `・${FAULT_LOG[f]}`).join('\n');
  const scopeList = ['read', 'write', 'admin'].filter((s) => st.scopes[s]);
  return `token 驗過：簽章、audience、期限都對\n這把 token 的 scope：${scopeList.length ? scopeList.join(' ') : '（沒有）'}`;
}
