// 06 節的情境判斷：九張情境卡，分三類（該選哪種做法／看到這個現象代表什麼／這份結果能不能收）。
// 沿用原本三道挑戰想練的事：狀態過期、多回合工具多一回合時資料放哪、副本有沒有接同一個 store、換金鑰的順序。
// 程式骨架沿用 fastmcp4-auth 的 judge.js（另外複製一份，這次不能動其他單元）。
// 只用本單元開頭與 01–05 節出現過的說法，而且全部用白話，不放指令、參數、欄位名這類識別字。
// 和 07 情境測驗錯開（測驗考：十個副本的購物車放哪、計數器為什麼不累加、多副本訂到一半出錯的原因、怎麼查錯誤的真正原因）。
// 情境都是中性的選擇題，或「它回報做好了，你要什麼證據」，不寫成 AI 或系統已經做錯。

const KINDS = {
  pick: '該選哪種做法',
  sign: '這個現象代表什麼',
  accept: '這份結果能不能收',
};

const CARDS = [
  {
    id: 'third-round',
    kind: 'pick',
    q: '02 節的訂位工具要多問一回合「要不要靠窗？」。第一回合問到的人數、第二回合問到的日期，都要留到最後一回合才用得到。這兩樣東西要放在哪？',
    options: [
      { t: '請求內狀態：工具裡記一下，下一回合再讀',
        why: '01 節：請求內狀態只活一個請求。02 節：每一回合都是客戶端重新呼叫一次工具，是新的請求，上一回合記的已經沒了。' },
      { t: '請求狀態：跟著這一回合的回應發給客戶端，下一回合再帶回來', ok: true,
        why: '02 節：第一回合問到的人數，就是這樣帶到第三回合的。多一回合也一樣，人數和日期一起放進去、一起帶回來。03–04 節：它是密文，客戶端讀不到也改不了。' },
      { t: '讓處理這一回合的那台伺服器，自己記在記憶體裡',
        why: '02 節：下一回合是客戶端重新呼叫一次，不一定落到同一台副本；05 節也提到伺服器會重啟。換了一台或重啟過，那台的記憶體裡就沒有這筆。' },
    ],
  },
  {
    id: 'rotate-order',
    kind: 'pick',
    q: '三台副本共用的金鑰要換新，而且不能讓正在訂到一半的客人中斷。05 節說過：每台可以同時認得好幾把金鑰，排第一的那把拿來加密，每一把都能拿來解。換的順序要怎麼排？',
    options: [
      { t: '所有副本同一時間直接改成只認新的那一把',
        why: '換的當下還在訂位的客人，手上是舊金鑰封的請求狀態。改完之後沒有一台認得舊的，下一回合就解不開，客人拿到無效或過期的錯誤。' },
      { t: '先挑一台改成用新的加密，確認沒問題再一台一台換',
        why: '那一台用新金鑰封出去的，下一回合可能落到還沒換的副本，那幾台不認得新的，一樣解不開。' },
      { t: '先讓每台都多認得新的、仍用舊的加密；全部都認得了，才改成用新的加密；等舊的封出去的都過期了，才拿掉舊的', ok: true,
        why: '05 節的三個階段。每一步都確保：不管用哪一把封的，落到哪一台都解得開。跳過任何一步，就會有一段時間某台不認得另一台封的。' },
    ],
  },
  {
    id: 'many-shops',
    kind: 'pick',
    q: '同一台購物車服務要給好幾家店一起用，每家店只能看到自己客人的購物車。光靠 session id 分開夠不夠？',
    options: [
      { t: '夠：session id 猜不到，別家店拿不到',
        why: '01 節：沒有認證時，session id 是一張不記名票。猜不到，不等於隔離；拿到這張票的人就能用，伺服器不知道是誰拿著它。' },
      { t: '不夠，要再加上認證，靠認證分出是誰、只給看自己的', ok: true,
        why: '01 節：要把不同的人分開，要靠認證（補充課 A）。session id 管的是「這是哪一台購物車」，認證管的是「你是誰」。' },
      { t: '不要用 session，改把購物車放進請求狀態帶來帶去',
        why: '01 節：請求狀態會經過客戶端，預設 10 分鐘就過期，是給多回合工具中間帶一小段資料用的，不是放要一直存在的購物車。' },
    ],
  },

  {
    id: 'expired',
    kind: 'sign',
    q: '為了測試，你把請求狀態的有效期限設得很短，等了一下才回答，收到「Invalid or expired requestState」。你只把有效期限調長、其他都不動，再做一次就成功了。這代表什麼？',
    options: [
      { t: '請求狀態被客戶端改過了',
        why: '你只改了有效期限。04 節：被改過的請求狀態一定被拒，跟期限長短無關；調長之後照樣該失敗。' },
      { t: '以後看到這句錯，都先把有效期限調長就好',
        why: '04 節：竄改、換伺服器、換參數、換伺服器名、過期，五種原因都是同一句。調長只對過期有用。' },
      { t: '上一次失敗的原因就是過期', ok: true,
        why: '04 節：五種原因回的都是同一句，光看這句分不出來。但這次只改了有效期限一件事，就從失敗變成功，原因就是過期。' },
    ],
  },
  {
    id: 'different-each-time',
    kind: 'sign',
    q: '同一位客人連續訂了兩次位，兩次都是 4 位、兩次都順利訂好。你把兩次第一回合後截下來的請求狀態並排，發現完全不一樣。這代表什麼？',
    options: [
      { t: '正常：每次封裝都重新抽一段，同樣的內容封出來也不同', ok: true,
        why: '03 節的表：每次加密都重抽，同樣明文密文也不同。不一樣是刻意的，別人沒辦法從「長得一樣」猜出兩次放了同樣的東西。' },
      { t: '伺服器有問題：內容一樣，封出來應該一樣',
        why: '03 節：每次加密都重抽一段，本來就不會一樣。兩次也都順利訂好，沒有東西壞掉。' },
      { t: '中途有人改過其中一份',
        why: '04 節：被改過的送回去會被拒。兩次都順利訂好，代表兩份都是伺服器發的原樣。' },
    ],
  },
  {
    id: 'unknown-session',
    kind: 'sign',
    q: '兩台副本 B 和 C。客人在 B 建了購物車，在 B 讀得到；同一把 session id 換到 C 去讀，回「Invalid or unknown session」。這代表什麼？',
    options: [
      { t: 'C 沒有和 B 共用金鑰',
        why: '05 節：金鑰是請求狀態那一條路要共用的。購物車走的是 session 這條路，要共用的是 store。' },
      { t: 'C 沒有接上和 B 同一個 store', ok: true,
        why: '01 節：購物車的資料在伺服器端的 store，客戶端只拿鑰匙。C 沒接同一個 store，手上的鑰匙在 C 那裡對不到東西；notebook 裡不共用 store 的副本 C 回的就是這一句。' },
      { t: '客人的 session id 被改掉了',
        why: '同一把 session id 在 B 讀得到，代表它沒問題；問題在 C 那一邊找不到資料。' },
    ],
  },

  {
    id: 'third-round-proof',
    kind: 'accept',
    q: '你請 AI 幫訂位工具加上第三回合「要不要靠窗？」，它回報做好了。要看到什麼，你才收？',
    options: [
      { t: '程式裡多了一段問靠窗的話',
        why: '寫了不等於跑得通。要實際從頭走一次，看最後結果裡前面幾回合的答案有沒有帶到。' },
      { t: '呼叫一次，看到它先問幾位',
        why: '這只證明第一回合照舊。人數和日期要一路帶到最後，得整串走完才看得出來。' },
      { t: '從頭訂一次：依序被問幾位、哪一天、要不要靠窗，最後的結果裡人數、日期、靠窗三樣都和你答的一樣', ok: true,
        why: '02 節：前面問到的東西靠請求狀態帶到最後一回合。最後結果三樣都對，才證明每一回合都帶到了。' },
    ],
  },
  {
    id: 'shared-key-proof',
    kind: 'accept',
    q: '你請 AI 把訂位服務改成三台副本、所有副本共用同一把金鑰，它回報做好了。要看到什麼，你才收？',
    options: [
      { t: '一段訂位中間換到另一台副本繼續，最後照樣訂好', ok: true,
        why: '05 節：notebook 就是這樣證明的，副本 C 發出的請求狀態，到副本 D 照樣完成訂位。只有回合真的跨了副本，才測得到金鑰有沒有共用。' },
      { t: '三台都啟動了，沒有報錯',
        why: '05 節：每台各自產生金鑰時，三台也都開得起來。問題要等多回合工具的下一回合落到別台才會出現。' },
      { t: '在其中一台上，從頭到尾訂一次成功',
        why: '全程都在同一台，金鑰有沒有共用都會成功。要讓回合跨到另一台才算數。' },
    ],
  },
  {
    id: 'rotate-proof',
    kind: 'accept',
    q: '你請 AI 照 05 節的三個階段換金鑰，它回報換完了。要看到什麼，你才收？',
    options: [
      { t: '它說三個階段都改好了，伺服器也重啟成功',
        why: '改好設定、重啟成功，都不代表換的途中沒有人中斷。換金鑰要守住的，正是換的途中還在訂位的客人。' },
      { t: '一段在換之前開始的訂位，在換的途中接著答完，照樣訂好；換完之後，新的訂位也照常能完成', ok: true,
        why: '05 節：換金鑰要不停機。舊金鑰封的在換的途中照樣收得到、換完之後新的也能用，兩邊都看到才算數。' },
      { t: '換完之後，用新的金鑰從頭訂一次成功',
        why: '這只證明新的能用。換的當下還在訂位的客人有沒有被中斷，要讓一段訂位跨過換的過程才看得出來。' },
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
      done === CARDS.length ? h('p', { class: 'lj-done' }, '九題都答對了。三類判斷的依據都在前面五節：狀態該放哪、看到錯誤怎麼分辨原因、要看到回合真的跨過副本或換金鑰的途中才收。') : null,
    ].filter(Boolean));
    prev.disabled = st.at === 0;
    next.disabled = st.at === CARDS.length - 1;
    if (focusOpt != null) card.querySelectorAll('.lj-opt')[focusOpt]?.focus();
  }

  render();
}
