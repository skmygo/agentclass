// 06 節的情境判斷：十張情境卡，分三類（該選哪種做法／看到這個現象代表什麼／這份結果能不能收）。
// 沿用原本三道挑戰想練的事：只有寫入權限的人看得到哪些工具、「隱形」還是「明確拒絕」、token 到期後怎麼續用。
// 程式骨架沿用 rag-mcp-agent 的 judge.js（另外複製一份，這次不能動其他單元）。
// 只用本單元開頭與 01–05 節出現過的說法，而且全部用白話，不放指令、參數、欄位名這類識別字。
// 和 07 情境測驗錯開（測驗考：退款工具怎麼藏、別的 app 的 JWT 被拒的原因、用過的授權碼、排程怎麼認證）。
// 情境都是中性的選擇題，或「它回報做好了，你要什麼證據」，不寫成 AI 或系統已經做錯。

const KINDS = {
  pick: '該選哪種做法',
  sign: '這個現象代表什麼',
  accept: '這份結果能不能收',
};

const CARDS = [
  {
    id: 'explicit-deny',
    kind: 'pick',
    q: '茶飲店有些工具只給有某個 scope 的人用。這次你希望：scope 不夠的人被擋下時，會收到一句話說他缺哪個 scope，好去找管理員開權限。選哪個做法？',
    options: [
      { t: '讓工具維持隱形，另外在工具的說明裡寫清楚要哪個 scope',
        why: '02 節：隱形的工具對沒權限的人來說不存在，他連清單上的這個工具都看不到，更看不到它的說明。被擋時他只會以為沒有這個工具，不知道自己缺什麼。' },
      { t: '改用 02 節提到的伺服器層那一種做法，不再讓工具隱形', ok: true,
        why: '02 節：要改成「明確拒絕並說缺哪個 scope」，用的是伺服器層的那一種做法。兩種都擋得住人，差在被擋的人當下收到什麼：隱形只讓他以為沒有這個工具，明確拒絕會告訴他缺什麼。' },
      { t: '直接回 401，請對方重新登入',
        why: '01 節：401 是不帶 token、或 token 根本不算數的時候回的。這裡對方的 token 有效，只是 scope 不夠；重新登入拿到的還是同樣的 scope。' },
    ],
  },
  {
    id: 'which-key',
    kind: 'pick',
    q: '伺服器改成驗公司 SSO 簽的 JWT。伺服器這一邊要拿到哪把鑰匙？',
    options: [
      { t: '只拿公鑰（正式環境是向 SSO 公布公鑰的網址去拿）', ok: true,
        why: '03 節：簽發與驗章分開，伺服器只拿公鑰。私鑰留在 SSO，拿來簽 token；伺服器用公鑰確認這份 token 真的是 SSO 簽的。' },
      { t: 'SSO 的私鑰，伺服器才驗得了章',
        why: '03 節：驗章只要公鑰。簽章沒私鑰做不出來，私鑰交給伺服器，等於讓伺服器也能簽出任何人的 token。' },
      { t: '兩把都不用，JWT 是加密的，伺服器解開就知道是誰',
        why: '03 節：JWT 的內容不是加密，任何人都能解開看。要確定它是 SSO 發的、沒被改過，靠的是用公鑰驗簽章。' },
    ],
  },
  {
    id: 'no-secret-inside',
    kind: 'pick',
    q: '有人提議：把會員的手機號碼和生日也放進 JWT 的內容裡，伺服器就不用另外查，反正 token 有簽章。你怎麼判斷？',
    options: [
      { t: '可以，有簽章，別人看不到內容',
        why: '簽章保證的是內容沒被改過、真的是 SSO 發的，不是把內容藏起來。03 節：內容不是加密，任何人都能解開看。' },
      { t: '可以，只要讓 token 很快過期',
        why: '過期只讓它不能再拿來連伺服器；拿到這把 token 的人，照樣讀得到裡面的手機和生日。' },
      { t: '不要放：拿到這把 token 的人，都能解開看到裡面寫了什麼', ok: true,
        why: '03 節：JWT 的內容不是加密，任何人都能解開看。裡面只放「是誰、能做什麼、發給哪個 app、何時過期」這類本來就不怕被看到的東西。' },
    ],
  },
  {
    id: 'swap-provider',
    kind: 'pick',
    q: '開發時伺服器用的是寫死的 token 清單。現在要讓客人用 GitHub 帳號登入。要改哪些地方？',
    options: [
      { t: '每個工具都改成自己去檢查 GitHub 帳號',
        why: '認證由伺服器那一行負責，工具不用各自檢查；01 節：工具裡想知道是誰，隨時問得到登入的身分。' },
      { t: '只換伺服器掛認證的那一行，工具的程式都不用動', ok: true,
        why: '05 節：接真的供應商，只有掛認證那一行不同。01–02 節的權限、每人一個狀態桶，都照原樣沿用。' },
      { t: '寫死的 token 清單直接上線，每位客人發一把',
        why: '01 節：那種寫法只適合開發和教學，token 是明文。要讓客人自己登入，就換成 05 節的供應商。' },
    ],
  },

  {
    id: 'write-only',
    kind: 'sign',
    q: '你加了一把 bob 的 token，只有 write 這一個 scope。bob 列出工具時，看到什麼才是正常的？',
    options: [
      { t: '三個工具都看得到，因為他能寫入',
        why: '02 節：打烊那個工具要 admin，write 不是 admin。沒有 admin 的人，清單上就沒有它。' },
      { t: '一個都看不到，因為他沒有 read',
        why: '02 節的表：guest 只有 read，也看得到記事和查自己是誰。看不看得到這兩個，不是看有沒有 read。' },
      { t: '跟 guest 一樣：看得到記事和查自己是誰，看不到打烊；記事時他有自己的一個桶', ok: true,
        why: '02 節的表：guest 只有 read 就看得到記事和查自己是誰，打烊只出現在有 admin 的 alice 那一列。bob 沒有 admin，所以同樣看不到打烊。02 節也說有身分就每人一個狀態桶，bob 記的不會混進 alice 或 guest 的。' },
    ],
  },
  {
    id: 'unknown-tool',
    kind: 'sign',
    q: '用 guest 的 token 列出工具，清單裡沒有打烊；換 alice 的 token 再列一次，打烊就在。這代表什麼？',
    options: [
      { t: '權限在運作：guest 沒有 admin，對他來說這個工具不存在', ok: true,
        why: '02 節：沒權限的工具不是 403，是隱形。清單上沒有，硬呼叫也一樣被當成沒有這個工具；模型看不到就不會一直撞。' },
      { t: 'guest 的 token 有問題，伺服器沒認出他是誰',
        why: '01 節：認不出是誰會直接回 401，連清單都拿不到。02 節的表：guest 的清單上照樣有記事和查自己是誰，代表伺服器認得他。' },
      { t: '設定不對：應該讓打烊照樣出現在 guest 的清單上，等他呼叫時再回 403',
        why: '02 節：隱形是刻意的設計。工具留在清單上、呼叫時才回 403，模型看得到它就可能一直試。' },
    ],
  },
  {
    id: 'auto-refresh',
    kind: 'sign',
    q: '用 SDK 那三行版連上伺服器。過了一段時間，原本那把 token 已經到期，連線卻照樣能用，也沒有再跳出登入。這代表什麼？',
    options: [
      { t: 'token 根本不會過期，認證形同虛設',
        why: '04 節第 6 步：換到 token 時，會同時拿到它的有效期限和一把 refresh token。能一直用，是因為到期時換了新的，不是 token 不會過期。' },
      { t: '伺服器的認證被關掉了',
        why: '要確認很簡單：不帶 token 直接連一次，照樣該是 401（01 節）。能用是因為客戶端一直帶著有效的 token。' },
      { t: '正常：SDK 在到期時自動 refresh，換了一把新的 token', ok: true,
        why: '04 節：SDK 三行版全包六步，其中一項就是到期自動 refresh。使用者只在第一次登入、同意，之後不用再做。' },
    ],
  },

  {
    id: 'auth-proof',
    kind: 'accept',
    q: '你請 AI 幫茶飲店伺服器加上認證和權限，它回報做好了。要看到什麼，你才收？',
    options: [
      { t: '伺服器開得起來，沒有報錯',
        why: '開得起來不代表擋得住人。要實際用有權限、沒權限、沒 token 三種身分去試。' },
      { t: '不帶 token、亂掰一把，都是 401；alice 看得到打烊也能打烊；guest 的清單上沒有打烊', ok: true,
        why: '01 節：沒 token、亂掰的 token 都是 401。02 節：有 admin 的看得到、用得了，沒有的連清單上都沒有。三種身分都試過，才知道門真的有關、也真的開得了。' },
      { t: '用 alice 的 token 呼叫打烊，成功了',
        why: '這只證明有權限的人用得了，沒證明沒權限的人被擋下。不帶 token、guest 也都要試。' },
    ],
  },
  {
    id: 'why-401',
    kind: 'accept',
    q: '某把 token 連上來一直得到 401，你請 AI 查原因。它交回來的哪一種說法，你可以收？',
    options: [
      { t: '附上伺服器 log 裡那一行，寫著真正的原因（例如已經過期，或是發給別的 app 的）', ok: true,
        why: '01 節：回給客戶端的只說 token 無效，真正原因只進伺服器 log。有 log 那一行，原因才有根據。' },
      { t: '「錯誤訊息寫著 token 無效，所以這把 token 是亂掰的」',
        why: '01、03 節：不存在、過期、發給別的 app、別組金鑰偽造的，線路上都是一樣的 401。只看這句訊息分不出是哪一種。' },
      { t: '「應該是過期了，重新登入試試」，沒附任何紀錄',
        why: '這是猜的。重新登入後能用，也只知道新 token 沒問題，不知道舊的為什麼被拒。要看 log。' },
    ],
  },
  {
    id: 'login-proof',
    kind: 'accept',
    q: '你請 AI 把伺服器接上完整的登入流程，讓 Claude Desktop 這類客戶端自己登入。它回報做好了。要看到什麼，你才收？',
    options: [
      { t: '它給你一把 token，貼進客戶端的設定就連得上',
        why: '那是你手動把 token 交給客戶端，不是客戶端自己登入。04 節要的是客戶端自己完成整個流程。' },
      { t: '從客戶端連上去，跳出瀏覽器要你登入、同意；同意後回到客戶端，工具能用；不帶 token 直接連照樣被拒', ok: true,
        why: '04 節：客戶端連上去被拒，接著自己找授權伺服器、自己註冊、跳瀏覽器讓你同意、自己換 token。你親眼看到這一串走完、工具能用，門也還關著，才算接好。' },
      { t: '伺服器啟動時印出了授權伺服器的網址',
        why: '印出網址只代表有設定。要客戶端真的走完登入、之後真的用得了工具才算。' },
    ],
  },
];

const CSS = `
.lj { display: grid; gap: .75rem; color: var(--ac-fg); }
.lj-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.lj-dots { display: flex; flex-wrap: wrap; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.lj-dot { min-width: 36px; min-height: 36px; padding: 0 .3rem; border: 1px solid var(--ac-border); border-radius: 999px;
  background: var(--ac-surface); color: var(--ac-fg); font: inherit; font-size: .85rem; cursor: pointer; }
.lj-dot[aria-current="step"] { border-color: var(--ac-accent); box-shadow: inset 0 0 0 1px var(--ac-accent); font-weight: 700; }
.lj-dot.is-ok { background: var(--ac-ok-soft); border-color: var(--ac-ok); color: var(--ac-fg); }
.lj-dot:focus-visible, .lj-opt:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.lj-score { font-size: .9rem; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.lj-card { display: grid; gap: .6rem; padding: .8rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius);
  background: var(--ac-bg-elev, var(--ac-surface)); }
.lj-kind { justify-self: start; padding: .1rem .55rem; border-radius: 999px; font-size: .8rem; font-weight: 700;
  background: var(--ac-accent-soft); color: var(--ac-fg); }
.lj-q { margin: 0; line-height: 1.7; }
.lj-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.lj-opt { display: grid; grid-template-columns: 1.4rem 1fr; gap: .4rem; align-items: start; width: 100%; min-height: 44px;
  padding: .55rem .7rem; text-align: left; line-height: 1.6; font: inherit; color: var(--ac-fg);
  border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); cursor: pointer; }
.lj-opt:hover:not([aria-disabled="true"]) { border-color: var(--ac-accent); }
.lj-opt[aria-disabled="true"] { cursor: default; }
.lj-mark { font-weight: 700; color: var(--ac-fg-muted); }
.lj-opt.is-wrong { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.lj-opt.is-wrong .lj-mark { color: var(--ac-danger); }
.lj-opt.is-right { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.lj-opt.is-right .lj-mark { color: var(--ac-ok); }
.lj-why { grid-column: 2; display: block; margin-top: .2rem; font-size: .9rem; color: var(--ac-fg); }
.lj-fb { margin: 0; padding: .55rem .7rem; border-radius: var(--ac-radius-sm); line-height: 1.6; border: 1px solid var(--ac-border); }
.lj-fb[data-tone="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.lj-fb[data-tone="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.lj-fb[data-tone="info"] { color: var(--ac-fg-muted); }
.lj-nav { display: flex; flex-wrap: wrap; gap: .5rem; justify-content: space-between; }
.lj-nav .ac-btn { min-height: 40px; }
.lj-done { margin: 0; padding: .6rem .75rem; border-radius: var(--ac-radius-sm); border: 1px solid var(--ac-ok); background: var(--ac-ok-soft); line-height: 1.6; }
`;

export function mount(el, ctx) {
  const { h, inlineMd } = ctx.lib;
  const md = (s) => { const span = h('span'); span.innerHTML = inlineMd(s); return span; };
  const store = ctx.persist('picks', {
    default: { at: 0, picks: {} },
    validate: (v) => v && typeof v === 'object' && Number.isInteger(v.at) && v.picks && typeof v.picks === 'object',
    version: 1,
  });
  let st = store.get();
  if (st.at < 0 || st.at >= CARDS.length) st.at = 0;
  const save = () => store.set(st);

  el.append(h('style', {}, CSS));
  const dots = h('ol', { class: 'lj-dots', 'aria-label': '情境卡' });
  const score = h('span', { class: 'lj-score', 'aria-live': 'polite' });
  const card = h('div', { class: 'lj-card' });
  const prev = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => go(st.at - 1) }, '← 上一題');
  const next = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary', onclick: () => go(st.at + 1) }, '下一題 →');
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { st = { at: 0, picks: {} }; store.reset(); render(); } }, '全部重來');
  const root = h('div', { class: 'lj' },
    h('div', { class: 'lj-top' }, dots, score),
    card,
    h('div', { class: 'lj-nav' }, prev, h('span', { style: { display: 'flex', gap: '.5rem', flexWrap: 'wrap' } }, reset, next)),
  );
  el.append(root);

  const picksOf = (c) => (Array.isArray(st.picks[c.id]) ? st.picks[c.id].filter((i) => Number.isInteger(i) && c.options[i]) : []);
  const solved = (c) => picksOf(c).some((i) => c.options[i].ok);

  function go(i) {
    if (i < 0 || i >= CARDS.length) return;
    const fromDot = document.activeElement?.classList?.contains('lj-dot');
    st.at = i;
    save();
    render();
    if (fromDot) dots.querySelectorAll('.lj-dot')[i]?.focus();
  }

  function choose(c, i) {
    if (solved(c)) return;
    const p = picksOf(c);
    if (!p.includes(i)) p.push(i);
    st.picks[c.id] = p;
    save();
    render(i);
  }

  function render(focusOpt) {
    // 題號
    dots.replaceChildren(...CARDS.map((c, i) => h('li', {},
      h('button', {
        type: 'button',
        class: `lj-dot${solved(c) ? ' is-ok' : ''}`,
        'aria-current': i === st.at ? 'step' : null,
        'aria-label': `第 ${i + 1} 題：${KINDS[c.kind]}${solved(c) ? '（已答對）' : ''}`,
        onclick: () => go(i),
      }, solved(c) ? `${i + 1}✓` : String(i + 1)))));
    const done = CARDS.filter(solved).length;
    const firstTry = CARDS.filter((c) => { const p = picksOf(c); return p.length === 1 && c.options[p[0]].ok; }).length;
    score.textContent = `答對 ${done}／${CARDS.length}${done ? `（一次就選對 ${firstTry} 題）` : ''}`;

    // 這一題
    const c = CARDS[st.at];
    const p = picksOf(c);
    const ok = solved(c);
    const opts = c.options.map((o, i) => {
      const picked = p.includes(i);
      const show = picked || ok;
      const cls = show ? (o.ok ? ' is-right' : (picked ? ' is-wrong' : '')) : '';
      const mark = show ? (o.ok ? '✓' : (picked ? '✗' : '・')) : String.fromCharCode(65 + i);
      const btn = h('button', {
        type: 'button',
        class: `lj-opt${cls}`,
        'aria-disabled': ok || picked ? 'true' : null,
        onclick: () => { if (!picked) choose(c, i); },
      },
      h('span', { class: 'lj-mark', 'aria-hidden': 'true' }, mark),
      h('span', {},
        show ? h('span', { class: 'ac-sr-only' }, o.ok ? '正確：' : (picked ? '你選過，不對：' : '不是這個：')) : null,
        md(o.t),
        show && (picked || ok) ? h('span', { class: 'lj-why' }, md(o.why)) : null));
      return h('li', {}, btn);
    });
    let fb;
    if (ok) {
      fb = h('p', { class: 'lj-fb', 'data-tone': 'ok' }, p.length === 1 ? '選對了。' : '這次對了。', '每個選項為什麼對、為什麼不對，都攤開在上面了。');
    } else if (p.length) {
      fb = h('p', { class: 'lj-fb', 'data-tone': 'bad' }, '還不是這個，原因寫在你選的那個選項下面。再從剩下的選一個。');
    } else {
      fb = h('p', { class: 'lj-fb', 'data-tone': 'info' }, '選一個你認為對的，選了馬上看到為什麼。');
    }
    card.replaceChildren(...[
      h('span', { class: 'lj-kind' }, `第 ${st.at + 1} 題・${KINDS[c.kind]}`),
      h('p', { class: 'lj-q' }, md(c.q)),
      h('ul', { class: 'lj-opts', 'aria-label': '選項' }, opts),
      fb,
      done === CARDS.length ? h('p', { class: 'lj-done' }, '十題都答對了。這三類判斷：怎麼做（想讓人知道缺什麼就明確拒絕、伺服器只拿公鑰、JWT 裡不放個人資料、換供應商只換一行）、現象代表什麼（看不到工具是權限在運作、到期後照常能用是自動 refresh）、結果收不收（三種身分都試、原因看 log、親眼看到客戶端自己登入）。依據都在前面五節。') : null,
    ].filter(Boolean));
    prev.disabled = st.at === 0;
    next.disabled = st.at === CARDS.length - 1;
    if (focusOpt != null) card.querySelectorAll('.lj-opt')[focusOpt]?.focus();
  }

  render();
}
