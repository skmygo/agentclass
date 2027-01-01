// 06 節的情境判斷：十張情境卡，分三類（該選哪種做法／看到這個現象代表什麼／這份結果能不能收）。
// 沿用原本三道挑戰想練的事：在設定裡多接一台 git 伺服器、hub 對外前在 hub 這一層加認證。
// 原第 2 題（用設定檔改工具名、藏參數）01–05 節沒教過，不放。
// 程式骨架沿用 fastmcp4-features 的 judge.js（另外複製一份，這次不能動其他單元）。
// 只用本單元開頭與 01–05 節出現過的說法，而且全部用白話，不放指令、參數、欄位名這類識別字。
// 和 07 情境測驗錯開（測驗考：封存的 GitHub 伺服器、老伺服器的警告、Context7 查最新文件、hub 裡 time 消失、怎麼把 hub 接進 Claude Code）。
// 情境都是中性的選擇題，或「它回報做好了，你要什麼證據」，不寫成 AI 或系統已經做錯。

const KINDS = {
  pick: '該選哪種做法',
  sign: '這個現象代表什麼',
  accept: '這份結果能不能收',
};

const CARDS = [
  {
    id: 'add-git',
    kind: 'pick',
    q: '你的設定裡已經接了 time 和 fetch 兩台官方伺服器。現在想讓模型也能讀你的 git repo。怎麼做？',
    options: [
      { t: '自己寫一個讀 git repo 的工具',
        why: '這堂課的重點就是不用自己蓋：01 節的表上，git 已經是官方維護的參考伺服器，別人寫好、很多客戶端在用。' },
      { t: '把 time、fetch 從設定拿掉，換成 git，因為一份設定只能接一台',
        why: '02 節的設定本來就同時接了兩台，多台時工具會自動加上伺服器名當前綴，分得出誰是誰。不用拿掉任何一台。' },
      { t: '在同一份設定裡再加一台 git，告訴它要讀哪個 repo；客戶端會把三台一起拉起來', ok: true,
        why: '02 節：一份設定裡列幾台，客戶端就拉起幾台子行程，用完自己關掉。加第三台跟加第二台一樣。' },
    ],
  },
  {
    id: 'bridge',
    kind: 'pick',
    q: 'time 原本只能被本機的客戶端當子行程拉起來。你希望另一台電腦上的客戶端，連一個網址就能用到 time。怎麼做？',
    options: [
      { t: '把 time 和自己的工具一起 mount 進 hub，hub 對外是一個網址，遠端客戶端連它就好', ok: true,
        why: '04 節：mount 進 hub 同時就是把只能本機拉起來的伺服器，變成任何遠端客戶端都用得到的網址。' },
      { t: '把設定裡拉起 time 的那一段，直接交給遠端的客戶端當網址用',
        why: '那一段是叫客戶端在它自己的機器上拉起子行程，不是一個網址。遠端要連網址，要經過 hub。' },
      { t: '等官方出一個 HTTP 版的 time',
        why: '不用等。04 節的 hub 就能把本機的 time 接成一個網址。' },
    ],
  },
  {
    id: 'hub-door',
    kind: 'pick',
    q: 'hub 裡有你自己的工具、time 和 Context7，現在要開給整個團隊從外面連。Context7 本身不要 token。認證要怎麼處理？',
    options: [
      { t: 'Context7 都不要 token 了，hub 也不用加',
        why: '對外開門的是你的 hub，後面還有你自己的工具。05 節的安全常識：hub 對外前要掛上補充課 A 的認證。' },
      { t: '在 hub 這一層掛上補充課 A 的認證：一道門擋在前面，後面的 time、Context7、自己的工具都不用改', ok: true,
        why: '所有請求都先經過 hub，門加在 hub 上就全部擋得住。Context7 要不要 token 是它自己的事，跟你的 hub 要不要門無關。' },
      { t: '請 Context7 幫你的團隊加上 token',
        why: 'Context7 是別人的伺服器，你管不到；而且你要擋的是連進你 hub 的人。門要加在你自己的 hub 上。' },
    ],
  },
  {
    id: 'fs-scope',
    kind: 'pick',
    q: '你想讓模型讀某一個專案資料夾裡的檔案，打算接官方的 filesystem 伺服器。它可以讀寫哪些地方，怎麼設？',
    options: [
      { t: '開放整顆硬碟，之後要讀別的專案比較方便',
        why: 'filesystem 可以讀也可以寫。開整顆硬碟，模型碰得到的範圍就遠超過你要它做的事。' },
      { t: '改用 fetch 伺服器去讀那些檔案',
        why: '01 節的表：fetch 是抓網頁轉成文字給模型讀，不是讀你電腦裡的檔案。' },
      { t: '只給那一個專案資料夾；要讀別的專案時再另外加', ok: true,
        why: '05 節的安全常識：filesystem 永遠限制目錄。它是在你機器上跑的程式，範圍給到剛好夠用就好。' },
    ],
  },

  {
    id: 'prefix',
    kind: 'sign',
    q: '原本設定裡只有 time 一台時，它的工具名前面沒有別的字。你加了 fetch 之後再列一次清單，time 的工具名前面多了「time」，fetch 的工具名前面也多了「fetch」。這代表什麼？',
    options: [
      { t: '設定寫錯了，工具被改名，要改回來',
        why: '設定沒錯。工具名前面多出伺服器名，是客戶端自己加的。' },
      { t: '正常：接兩台以上時，客戶端會自動在工具名前面加上伺服器名，分得出每個工具來自哪一台', ok: true,
        why: '02 節：多台時工具自動加伺服器名前綴，一台時不加。之後再加 git，它那一串工具前面也會是 git。' },
      { t: '兩台伺服器有同名的工具，撞在一起了',
        why: '不用撞名也會加：只要超過一台就加。前綴正是為了讓不同伺服器的工具不會搞混。' },
    ],
  },
  {
    id: 'first-wait',
    kind: 'sign',
    q: '你在設定裡加了一台在你機器上拉起來的官方伺服器（像 time 這種）。第一次連，等了快半分鐘才連上；關掉再連一次，一下子就好了。這代表什麼？',
    options: [
      { t: '正常：第一次要先下載伺服器的套件，之後有了快取就快', ok: true,
        why: '02 節：第一次拉起來要先下載套件，會多等一陣子；實測連線快慢看有沒有快取。' },
      { t: '伺服器不穩定，應該換一台',
        why: '第二次就很快，而且兩次都連上了。慢在第一次，是因為要先下載。' },
      { t: '要改成 HTTP 的接法才會快',
        why: 'stdio 和 HTTP 是兩種接法，各有用途；這裡慢的是第一次下載，跟接法無關。' },
    ],
  },
  {
    id: 'env-key',
    kind: 'sign',
    q: '你在設定裡加了一台需要 API key 的 stdio 伺服器，設定只寫了怎麼啟動它。API key 已經放在你電腦的環境變數裡。伺服器啟動了，卻說拿不到 API key。這代表什麼？',
    options: [
      { t: '你電腦上的 API key 是錯的',
        why: '它說的是「拿不到」，不是「key 不對」。問題出在 key 有沒有傳進去。' },
      { t: '這台伺服器要改用 HTTP 的接法',
        why: '接法不用換。stdio 伺服器照樣能用 API key，只是要在設定裡交給它。' },
      { t: '子行程只繼承一小份環境變數，你的 API key 不在裡面；要在設定裡明確把 key 傳給它', ok: true,
        why: '02 節：stdio 的子行程只繼承一小份環境變數白名單，API key 要在設定裡明傳。' },
    ],
  },

  {
    id: 'git-proof',
    kind: 'accept',
    q: '你請 AI 在設定裡加上 git 伺服器，指向一個你知道裡面有什麼的 repo。它回報做好了。要看到什麼，你才收？',
    options: [
      { t: '設定裡多了 git 那一段',
        why: '寫了不等於連得上，也不等於指對了 repo。' },
      { t: '連上後清單多了前面是 git 的那一串工具，再呼叫其中一個，讀回來的內容對得上你知道的那個 repo', ok: true,
        why: '兩件事都要看：清單上有，代表 git 這台拉得起來；讀回來的內容對得上，代表它讀的是你要的那個 repo。' },
      { t: '清單上多了前面是 git 的那一串工具',
        why: '這只證明這台伺服器拉得起來。它讀的是不是你要的那個 repo，要真的呼叫一次、對照內容才知道。' },
    ],
  },
  {
    id: 'door-proof',
    kind: 'accept',
    q: '你請 AI 在 hub 這一層掛上補充課 A 的認證，它回報做好了。要看到什麼，你才收？',
    options: [
      { t: '不帶 token 連 hub 被擋下；帶 token 連得上，而且清單上自己的工具、time、Context7 那幾組都在', ok: true,
        why: '門有兩半：擋得住不該進來的，也放得進該進來的。帶 token 之後後面三個來源都要還在，才知道加門沒把後面弄壞。' },
      { t: '帶 token 連得上，工具都能用',
        why: '只試了一半。沒加門的 hub 也是這樣。要再試一次不帶 token，確認真的被擋下。' },
      { t: 'hub 的程式裡多了掛認證的那一行',
        why: '寫了不等於生效。要實際連一次，看不帶 token 會不會被擋。' },
    ],
  },
  {
    id: 'claude-proof',
    kind: 'accept',
    q: '你請 AI 把 hub 接進 Claude Code，它回報接好了。要看到什麼，你才收？',
    options: [
      { t: '它說接的那一步跑完，沒有出現錯誤',
        why: '沒出錯只代表設定寫進去了，不代表 Claude Code 真的連得上 hub、看得到工具。' },
      { t: '在 Claude Code 裡問「東京現在幾點」，它回答了一個時間',
        why: '只看答案不夠：沒看到它呼叫工具，這個時間可能是它自己估的。要看到它真的用了 time 那組工具。' },
      { t: '在 Claude Code 裡問「東京現在幾點」，看到它呼叫了 time 那組工具，回答的時間對得上現在', ok: true,
        why: '05 節：接上之後問東京幾點，它會自己呼叫 time 的工具。看到這次呼叫，才證明 hub 真的接上了。' },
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
      done === CARDS.length ? h('p', { class: 'lj-done' }, '十題都答對了。三類判斷的依據都在前面五節：能接別人蓋好的就接、門加在自己的 hub 上、看到現象先想是不是正常的、要親眼看到真的呼叫成功才收。') : null,
    ].filter(Boolean));
    prev.disabled = st.at === 0;
    next.disabled = st.at === CARDS.length - 1;
    if (focusOpt != null) card.querySelectorAll('.lj-opt')[focusOpt]?.focus();
  }

  render();
}
