// 06 節：讀者自己調一把 token，看客戶端收到什麼、伺服器 log 寫什麼、工具清單上有沒有打烊。
// 規則與字句只取自本單元前文：
// - 開頭互動（notebook 實測）：不帶 token → 401 ＋ WWW-Authenticate: Bearer；過期的 JWT → 401 ＋ error="invalid_token"，原因只進伺服器 log；
//   guest 清單是 [remember, whoami]、呼叫打烊得到 Unknown tool；alice 清單有 close_shop、呼叫回「已打烊」。
// - 01 節：亂掰的 token 同樣 401、只說 invalid_token，不告訴你原因，真正原因只進伺服器 log。
// - 02 節：close_shop 要 admin，對沒權限的人隱形；多個 scope 是 AND。
// - 03 節：JWT 內容不是加密、任何人都能解開看；伺服器用公鑰驗章；三種壞 token（audience 給別的 app、過期、別組金鑰）線路上一模一樣。
// 伺服器 log 那一欄是白話示意，不是實際的 log 寫法；互動裡有一句話寫明這是簡化的示意，不是實測。
// 兩題小題的選項每次載入都打亂，三個選項字數相近。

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
    options: [
      { k: 'a', t: '附上伺服器 log 裡寫出真正原因的那一行', ok: true,
        why: '剛才試過：三種壞法在客戶端收到的是同一句，只有伺服器 log 寫得出是哪一種。' },
      { k: 'b', t: '把客戶端收到的那句回應，逐字再讀一遍',
        why: '剛才試過：不管是過期、發給別的 app 還是別組金鑰簽的，客戶端那兩行一個字都不變，讀幾遍都分不出來。' },
      { k: 'c', t: '換一把新的 token 重試，成功了就算找到',
        why: '新 token 可能同時改對了好幾項，成功只說明現在這把沒問題，說不出原來那把壞在哪一項。' },
    ],
  },
  {
    id: 'hide',
    q: '你請 AI 把打烊設成只有 admin 能用。要看到什麼，你才收？',
    options: [
      { k: 'a', t: '有 admin 的叫得動，沒有的清單上看不到它', ok: true,
        why: '兩邊都要試：有 admin 的 token 清單上有打烊、呼叫回「已打烊」；沒有 admin 的 token 清單上根本沒有它。' },
      { k: 'b', t: '沒有 admin 的 token 一呼叫，就收到 401',
        why: '剛才試過：token 本身算數時不會是 401。scope 不夠的人看到的是清單上沒有打烊，硬呼叫得到 Unknown tool。' },
      { k: 'c', t: '用 alice 的 token 呼叫一次，回已打烊',
        why: '這只證明有 admin 的人叫得動，沒證明沒有 admin 的人被擋下。兩種 token 都要試過。' },
    ],
  },
];

const CSS = `
.tk { display: grid; gap: .8rem; color: var(--ac-fg); }
.tk p { margin: 0; line-height: 1.7; }
.tk-box { display: grid; gap: .6rem; padding: .75rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius);
  background: var(--ac-bg-elev, var(--ac-surface)); min-width: 0; }
.tk-h { font-weight: 700; }
.tk .ac-choice__btn { min-height: 40px; min-width: 44px; }
.tk-guess { display: flex; flex-wrap: wrap; gap: .4rem; }
.tk-chip { min-height: 40px; padding: .35rem .8rem; border: 1px solid var(--ac-border); border-radius: 999px;
  background: var(--ac-surface); color: var(--ac-fg); font: inherit; font-size: .92rem; cursor: pointer; }
.tk-chip[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); font-weight: 700; }
.tk-chip:focus-visible, .tk-opt:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.tk-presets { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.tk-presets .ac-btn { min-height: 40px; }
.tk-ctl { display: grid; gap: .5rem; }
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
  send: true, sig: 'sso', aud: 'tea', exp: 'ok',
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
      && v.seen && typeof v.seen === 'object' && v.picks && typeof v.picks === 'object',
    version: 1,
  });
  let st = store.get();
  const save = () => store.set(st);
  const orders = Object.fromEntries(QUIZ.map((qz) => [qz.id, shuffle(qz.options)]));

  el.append(h('style', {}, CSS));

  // ① 先猜
  const guessBtns = GUESS.map((g) => h('button', {
    type: 'button', class: 'tk-chip', 'data-id': g.id,
    onclick: () => { st.guess = g.id; save(); render(); },
  }, g.t));
  const guessMsg = h('p', { class: 'tk-note', 'aria-live': 'polite' });
  const guessBox = h('div', { class: 'tk-box' },
    h('p', { class: 'tk-h' }, '① 先猜：三把壞 token，一把發給別的 app、一把已經過期、一把用別組金鑰簽的。客戶端拿它們呼叫打烊，收到的回應會怎樣？'),
    h('div', { class: 'tk-guess', role: 'group', 'aria-label': '你的猜測' }, guessBtns),
    guessMsg);

  // ② 調一把 token
  const seg = (items, label, key) => choiceGroup(items, {
    label, variant: 'seg', value: st[key],
    onChange: (id) => { if (!id) return; st[key] = id; save(); render(); },
  });
  const sendPick = choiceGroup([{ id: 'yes', label: '帶 token' }, { id: 'no', label: '不帶' }], {
    label: '帶不帶 token', variant: 'seg', value: st.send ? 'yes' : 'no',
    onChange: (id) => { if (!id) return; st.send = id === 'yes'; save(); render(); },
  });

  const sigPick = seg([{ id: 'sso', label: 'SSO 的私鑰' }, { id: 'other', label: '別組金鑰' }], '誰簽的', 'sig');
  const audPick = seg([{ id: 'tea', label: 'tea-shop（這台）' }, { id: 'other', label: '別的 app' }], '發給哪個 app', 'aud');
  const expPick = seg([{ id: 'ok', label: '還沒過期' }, { id: 'past', label: '已經過期' }], '過期了沒', 'exp');
  const scopeBtns = ['read', 'write', 'admin'].map((s) => h('button', {
    type: 'button', class: 'tk-chip', 'data-s': s,
    onclick: () => { st.scopes[s] = !st.scopes[s]; save(); render(); },
  }, s));
  const needPick = seg([{ id: 'admin', label: '只要 admin' }, { id: 'both', label: 'admin 和 write 都要' }], '打烊要求哪些權限標籤', 'need');

  const tokenRows = h('div', { class: 'tk-ctl' },
    h('div', { class: 'tk-row' }, h('span', { class: 'tk-lab' }, '誰簽的'), sigPick.el),
    h('div', { class: 'tk-row' }, h('span', { class: 'tk-lab' }, '發給哪個 app'), audPick.el),
    h('div', { class: 'tk-row' }, h('span', { class: 'tk-lab' }, '過期了沒'), expPick.el),
    h('div', { class: 'tk-row' }, h('span', { class: 'tk-lab' }, '裡面的權限標籤（scope）'),
      h('div', { class: 'tk-scopes', role: 'group', 'aria-label': '裡面的權限標籤（scope，可多選）' }, scopeBtns)));

  const applyPreset = (p) => {
    Object.assign(st, p);
    st.scopes = { ...p.scopes };
    save(); syncControls(); render();
  };
  const base = { send: true, sig: 'sso', aud: 'tea', exp: 'ok' };
  const presets = h('div', { class: 'tk-presets' },
    h('span', { class: 'tk-lab' }, '從這裡開始'),
    h('button', { type: 'button', class: 'ac-btn ac-btn--sm',
      onclick: () => applyPreset({ ...base, scopes: { read: true, write: true, admin: true } }) }, 'alice 的 token'),
    h('button', { type: 'button', class: 'ac-btn ac-btn--sm',
      onclick: () => applyPreset({ ...base, scopes: { read: true, write: false, admin: false } }) }, 'guest 的 token'));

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
    h('div', { class: 'tk-row' }, h('span', { class: 'tk-lab' }, '帶不帶 token'), sendPick.el),
    tokenRows,
    h('p', { class: 'tk-note' }, '權限標籤（scope）寫在 token 裡，像 read、write、admin；伺服器看這把 token 有哪些標籤，決定它能用哪些工具。'),
    h('div', { class: 'tk-row' }, h('span', { class: 'tk-lab' }, '伺服器這邊：打烊要求哪些權限標籤（scope）'), needPick.el),
    h('div', { class: 'tk-panels' }, payloadP, clientP, logP),
    msg, tried,
    h('p', { class: 'tk-note' }, '這是簡化的示意，不是實測：客戶端收到的那幾行取自本頁開頭的實測紀錄與 02 節的表格，規則取自 01–03 節；伺服器 log 那一欄用白話寫出原因，實際的 log 寫法不同。'));

  const quizBox = h('div', { class: 'tk-box' });

  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    store.reset(); st = store.get();
    syncControls(); render();
  } }, '重來');

  el.append(h('div', { class: 'tk' }, guessBox, workBox, quizBox, h('div', { class: 'tk-foot' }, reset)));

  function syncControls() {
    sendPick.set(st.send ? 'yes' : 'no');
    sigPick.set(st.sig); audPick.set(st.aud); expPick.set(st.exp); needPick.set(st.need);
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
            renderQuiz();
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
        picks.length && !solved ? h('p', { class: 'tk-note' }, '還不是這個，原因寫在你選的選項下面。可以回上面再調一次，再選一個。') : null);
    });
    quizBox.replaceChildren(h('p', { class: 'tk-h' }, '③ 調完之後，回答兩個問題'), ...items);
  }

  function render() {
    const r = evaluate(st);
    const scopeList = ['read', 'write', 'admin'].filter((s) => st.scopes[s]);

    // 記下讀者試過的翻轉
    if (r.kind === 'none') st.seen.none = true;
    if (r.kind === 'bad' && r.faults.length === 1) st.seen[r.faults[0]] = true;
    if (r.kind === 'ok' && r.canClose) st.seen.open = true;
    if (r.kind === 'ok' && !r.canClose) st.seen.hidden = true;
    if (r.kind === 'ok' && !r.canClose && st.need === 'both' && st.scopes.admin) st.seen.and = true;
    save();

    // 控制項的樣子
    tokenRows.classList.toggle('tk-off', !st.send);
    scopeBtns.forEach((b) => b.setAttribute('aria-pressed', String(!!st.scopes[b.dataset.s])));
    guessBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === st.guess)));

    // token 裡寫了什麼
    if (!st.send) {
      payloadPre.textContent = '（沒帶 token，沒有東西可看）';
      payloadNote.textContent = '';
    } else {
      payloadPre.textContent = [
        `aud: ${st.aud === 'tea' ? 'tea-shop' : '別的 app'}`,
        `exp: ${st.exp === 'ok' ? '還沒到' : '已經過了'}`,
        `scope: ${scopeList.length ? scopeList.join(' ') : '（沒有）'}`,
      ].join('\n');
      payloadNote.textContent = `簽章：${st.sig === 'sso' ? 'SSO 的私鑰' : '別組金鑰'}簽的。解開內容只看得到上面幾行；簽章是不是真的，要伺服器用公鑰驗過才知道。`;
    }

    // 客戶端與伺服器 log
    if (r.kind === 'none') {
      clientP.dataset.tone = 'bad';
      clientPre.textContent = 'POST /mcp  tools/call close_shop  （沒有 Authorization）\n← 401\n← WWW-Authenticate: Bearer';
      logP.dataset.tone = 'warn';
      logPre.textContent = '沒有帶 token';
    } else if (r.kind === 'bad') {
      clientP.dataset.tone = 'bad';
      clientPre.textContent = 'POST /mcp  tools/call close_shop  Authorization: Bearer eyJ…\n← 401\n← WWW-Authenticate: Bearer error="invalid_token"';
      logP.dataset.tone = 'warn';
      logPre.textContent = r.faults.map((f) => `・${FAULT_LOG[f]}`).join('\n');
    } else {
      clientP.dataset.tone = r.canClose ? 'ok' : 'warn';
      const list = r.canClose ? '[close_shop, remember, whoami]' : '[remember, whoami]   （沒有 close_shop）';
      const call = r.canClose ? '← "已打烊"' : "← Unknown tool: 'close_shop'";
      clientPre.textContent = `POST /mcp  tools/list  Authorization: Bearer eyJ…\n← ${list}\nPOST /mcp  tools/call close_shop\n${call}`;
      logP.dataset.tone = 'ok';
      logPre.textContent = `token 驗過：簽章、audience、期限都對\n這把 token 的 scope：${scopeList.length ? scopeList.join(' ') : '（沒有）'}`;
    }

    // 說明
    if (r.kind === 'none') {
      msg.dataset.tone = 'bad';
      msg.textContent = '沒帶 token：門口就擋下，回 401，連工具清單都拿不到。改成「帶 token」，再把其中一項調壞看看。';
    } else if (r.kind === 'bad' && r.faults.length === 1) {
      msg.dataset.tone = 'bad';
      msg.textContent = `這把 token 只有一個問題：${FAULT_NAME[r.faults[0]]}。客戶端只收到 401 invalid_token，真正原因只寫在伺服器 log。把這一項改回來、換另一項調壞，比比看客戶端那兩行有沒有變。`;
    } else if (r.kind === 'bad') {
      msg.dataset.tone = 'bad';
      msg.textContent = `這把 token 有 ${r.faults.length} 個問題，客戶端收到的還是同一句 401 invalid_token。要全部改對才會通過；光看客戶端的回應，看不出還剩哪一項不對，要看伺服器 log。`;
    } else if (r.canClose) {
      msg.dataset.tone = 'ok';
      msg.textContent = `token 算數，scope 也夠（打烊要${st.need === 'both' ? ' admin 和 write' : ' admin'}，這把都有）：清單上有打烊，呼叫回「已打烊」。把 admin 拿掉看看，打烊會怎樣。`;
    } else {
      msg.dataset.tone = 'warn';
      let why = `打烊要 ${r.need.join(' 和 ')}，這把少了 ${r.missing.join('、')}。`;
      if (st.need === 'both' && st.scopes.admin) why = '打烊要 admin 和 write 兩個都有；這把只有 admin，還不夠。';
      else if (st.scopes.write && !st.scopes.admin) why = `有 write 不等於有 admin。${why}`;
      msg.textContent = `token 本身算數，所以不是 401。${why}打烊直接從清單上消失，硬呼叫得到 Unknown tool：對這把 token 來說，這個工具不存在。`;
    }

    // 試過的情況
    const marks = [
      ['aud', '發給別的 app'], ['exp', '已經過期'], ['sig', '別組金鑰簽的'],
      ['hidden', 'scope 不夠、打烊消失'], ['open', 'scope 夠、打烊叫得動'],
    ];
    tried.replaceChildren(h('span', { class: 'tk-lab' }, '試過：'),
      ...marks.map(([k, t]) => h('span', {}, `${st.seen[k] ? '✓' : '○'} ${t}`)));

    // 猜測
    const badSeen = ['aud', 'exp', 'sig'].filter((k) => st.seen[k]);
    if (!st.guess) {
      guessMsg.textContent = '猜一個再往下調；不猜也可以直接調。';
    } else if (badSeen.length < 2) {
      const g = GUESS.find((x) => x.id === st.guess);
      guessMsg.textContent = `你猜「${g.t}」。用 alice 的 token 當起點，一次只把一項調壞（發給哪個 app、過期了沒、誰簽的），至少試兩種，這裡會對照你的猜測。`;
    } else {
      const g = GUESS.find((x) => x.id === st.guess);
      guessMsg.textContent = (st.guess === 'same' ? `猜對了：${g.t}。` : `你猜「${g.t}」；試出來是三把收到的回應一模一樣。`)
        + '客戶端只看到 401 invalid_token，分不出是哪一種壞法；真正原因只寫在伺服器 log。所以查 401，要看伺服器 log。';
    }

    renderQuiz();
  }

  render();
}
