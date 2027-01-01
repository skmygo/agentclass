// 05 節的情境判斷：十張情境卡，分三類（該選哪種做法／看到這個現象代表什麼／這份結果能不能收）。
// 沿用原本三道挑戰想練的事：加一個念整節原文的工具、分數太低就說手冊沒有、「先查手冊」的提醒寫在伺服器還是客戶端。
// 程式骨架沿用 rag-zh 的 judge.js（另外複製一份，這次不能動其他單元）。
// 只用本單元開頭與 01–04 節出現過的說法，而且全部用白話，不放指令、參數、欄位名這類識別字。
// 和 06 情境測驗錯開（測驗考：念整節時說明書怎麼寫、英文搜尋漏掉公休的原因、工具出錯怎麼處理、1+1 偶爾先查手冊的原因、三個副本怎麼做）。
// 情境都是中性的選擇題，不寫成 AI 或系統已經做錯。

const KINDS = {
  pick: '該選哪種做法',
  sign: '這個現象代表什麼',
  accept: '這份結果能不能收',
};

const CARDS = [
  {
    id: 'remind-where',
    kind: 'pick',
    q: '同一台伺服器有兩種用法：接上你自己寫的 agent 迴圈（02 節），或接給 Claude Code（04 節）。你想提醒模型「回答店務問題前先查手冊」，兩種用法都要看得到。這句話寫在哪裡？',
    options: [
      { t: '只寫在你自己 agent 迴圈的 system prompt 裡',
        why: '04 節：接給 Claude Code 不用寫任何 agent 迴圈，客戶端本身就是 agent。你迴圈裡的 system prompt，那條路線根本用不到。' },
      { t: '寫在伺服器這一邊：伺服器說明，加上搜尋工具的說明書', ok: true,
        why: '01 節：說明書是給模型看的使用說明，伺服器說明是整台伺服器的說明，客戶端可以拿去當 system prompt 的一部分。它們跟著伺服器走，接到哪個客戶端都帶得過去。' },
      { t: '哪裡都不用寫，模型看到工具的名字就知道該先查',
        why: '01 節：說明書寫清楚「什麼情況該呼叫」，模型的決策品質差很多。什麼都不寫，就是讓它自己猜。' },
    ],
  },
  {
    id: 'route',
    kind: 'pick',
    q: '你只是想在自己的電腦上，用 Claude Code 問山茶屋的事。選哪個做法？',
    options: [
      { t: '先照 02 節自己寫一個 agent 迴圈，再讓 Claude Code 透過這個迴圈去查',
        why: '04 節：接給 Claude Code 不用寫任何 agent 迴圈，客戶端本身就是 agent。多寫一層迴圈只是多一個要顧的東西。' },
      { t: '把整份手冊貼進對話裡，就不用開伺服器',
        why: '這等於不檢索：每次都塞整份手冊，手冊一改就得重貼。01 節把檢索包成工具，就是讓模型需要時才查、只拿最相關的段落。' },
      { t: '把伺服器開起來接給 Claude Code，不用自己寫 agent 迴圈', ok: true,
        why: '04 節：Claude Code 會看到搜尋手冊和列出章節兩個工具，問它山茶屋的事它會自己查。' },
    ],
  },
  {
    id: 'low-score',
    kind: 'pick',
    q: '顧客問手冊裡完全沒提的事（例如「有賣牛排嗎？」），搜尋工具照樣回最接近的三段，只是相似度分數都很低。你想讓這種問題更穩地得到「手冊裡沒有」。選哪個做法？',
    options: [
      { t: '在搜尋工具裡加一道判斷：最高分太低時，不回那三段，改回一句「手冊裡沒有相關內容」', ok: true,
        why: '01 節：搜尋工具回傳的段落附著相似度分數。分數全都很低，代表沒有一段真的相關；工具直接說沒有，模型就不必從不相關的段落裡自己判斷。「太低」要定在哪，得用手冊有寫和沒寫的問題都試過（見第 9 題）。' },
      { t: '讓工具一次多回幾段，模型看得越多越不會漏',
        why: '手冊裡本來就沒有，多回幾段只是多幾段不相關的內容，模型要從更多雜訊裡判斷。' },
      { t: '把搜尋工具的說明書拿掉，模型就不會為了牛排去查',
        why: '01 節：說明書是模型決定什麼時候查的依據。拿掉它，連停車、營業時間這些該查的問題也沒有人告訴它要查。' },
    ],
  },

  {
    id: 'no-tool',
    kind: 'sign',
    q: '問「1+1 等於多少？」，時間軸上零次工具呼叫，直接答 2。這代表什麼？',
    options: [
      { t: '工具壞了，模型叫不到它',
        why: '03 節：同一台伺服器，問停車、問章節時都有呼叫工具。這題不查，是它判斷不用查，不是叫不到。' },
      { t: 'system prompt 沒有作用，應該把「先查手冊」寫得更硬',
        why: '1+1 跟店務無關，本來就不用翻手冊。03 節：小模型對規矩本來就比較字面，偶爾會為了 1+1 也查一次；規矩寫得更硬，不會讓這題答得更對。' },
      { t: '正常：模型讀了說明書，判斷這題跟店務無關，不用翻手冊', ok: true,
        why: '03 節：要不要查是模型讀了說明書與 system prompt 之後的判斷，不是我們寫的 if-else。1+1 多半就是零次工具呼叫直接答。' },
    ],
  },
  {
    id: 'list-sections',
    kind: 'sign',
    q: '問「手冊有哪些章節？」，時間軸上呼叫的是列出章節的工具，沒有做語意搜尋。這代表什麼？',
    options: [
      { t: '語意搜尋壞了，它只好改用另一個工具',
        why: '時間軸上沒有先試搜尋、失敗再換的紀錄；它一開始就挑了列出章節。' },
      { t: '模型讀了兩個工具的說明書，挑了比較合適的那個', ok: true,
        why: '01 節：列出章節的說明書寫著「想知道手冊涵蓋哪些主題時呼叫」。03 節：這是模型讀了說明書之後的判斷。' },
      { t: '它沒有查手冊，章節名稱是自己編的',
        why: '列出章節也是查手冊：回傳的就是手冊所有章節的標題。時間軸上看得到它呼叫了工具。' },
    ],
  },
  {
    id: 'two-sources',
    kind: 'sign',
    q: '問「我週二中午想去，順便停車」，時間軸上只有一次搜尋，答案卻引了「營業時間」和「交通與停車」兩個來源。這代表什麼？',
    options: [
      { t: '有一個來源是模型自己加的，因為它只查了一次',
        why: '只查一次不代表只拿到一段。要確認，就看那次搜尋回傳的段落裡有沒有這兩個章節（見第 10 題）。' },
      { t: '它應該分兩次查才對，一次只能查到一個章節',
        why: '03 節：一次查就合併了兩個章節。查幾次是模型的判斷，拿到需要的段落就夠了。' },
      { t: '一次搜尋回了好幾段最相關的段落，兩個章節都在裡面，答案把它們合在一起', ok: true,
        why: '01 節：搜尋工具回傳最相關的幾段。03 節：一次查「週二 中午 停車」，答案引了營業時間和交通與停車兩個來源。' },
    ],
  },
  {
    id: 'still-search',
    kind: 'sign',
    q: '假設你把 system prompt 裡「先用工具查手冊」那句刪掉，再問停車的事，時間軸上它照樣先查了手冊。這代表什麼？',
    options: [
      { t: '提醒不只那一句：搜尋工具的說明書、伺服器說明都還寫著要先查手冊', ok: true,
        why: '01 節的程式裡，伺服器說明和搜尋工具的說明書都寫了先查。客戶端的 system prompt 少了一句，模型還讀得到伺服器這一邊的說明。' },
      { t: '刪掉那句沒有生效',
        why: '不一定。提醒不只寫在 system prompt 一處，先看其他地方還有沒有寫。' },
      { t: '模型根本不看說明，只是剛好查了',
        why: '03 節：說明書是有用的，補一句要它用繁體中文搜尋，它的搜尋方式就改了。' },
    ],
  },

  {
    id: 'whole-proof',
    kind: 'accept',
    q: '你請 AI 加了第三個工具：給章節標題、回傳那一節的完整原文。它回報做好了。要看到什麼，你才收？',
    options: [
      { t: '伺服器重新啟動，沒有報錯',
        why: '沒報錯只代表它開得起來。模型會不會在對的時候挑它，要問問題、看時間軸。' },
      { t: '問「把會員制度完整念給我聽」，時間軸上呼叫的是新工具、回答和原文一致；再問一題停車，時間軸上照樣用搜尋', ok: true,
        why: '03 節：選哪個工具是模型讀了說明書之後的判斷；02 節：時間軸是你看得到這個判斷的地方。新工具要在該用時被挑中，也不能搶走搜尋該做的事。' },
      { t: '問「把會員制度完整念給我聽」，回答很長',
        why: '長不長看不出它用了哪個工具，也看不出念的是不是原文。要看時間軸。' },
    ],
  },
  {
    id: 'low-score-proof',
    kind: 'accept',
    q: '延續第 3 題：你請 AI 給搜尋工具加了「最高分太低就回『手冊裡沒有相關內容』」。它交回來說：「問了有賣牛排嗎，回答是沒有。」收不收？',
    options: [
      { t: '收：牛排那題正確說沒有',
        why: '只試了手冊沒有的那一邊。「太低」定得太高的話，連手冊有寫的問題也會被說成沒有。' },
      { t: '收：分數太低就說沒有，道理上一定對',
        why: '道理對，線定在哪裡還是要用真的問題試過才知道。' },
      { t: '先不收：再問幾題手冊有寫的（停車、營業時間、貓咪），確認照樣查得到段落、答得對', ok: true,
        why: '這道判斷可能錯在兩邊：該說沒有的沒擋住，或該回答的被擋掉。兩邊都試過才算數。' },
    ],
  },
  {
    id: 'source-proof',
    kind: 'accept',
    q: '客服回答「週二公休」，並寫來源是「營業時間」。怎麼判斷這句能不能信？',
    options: [
      { t: '打開時間軸，看那次搜尋回傳的「營業時間」段落原文裡，有沒有寫週二公休', ok: true,
        why: '02 節：每一步都記在時間軸上，那是你看得到 agent 做了什麼的唯一眼睛。搜尋工具回傳的是段落原文，回答對得上原文，才算照手冊講。' },
      { t: '回答有寫來源，有寫就可信',
        why: '寫了來源不等於內容出自那裡。要對照那段原文。' },
      { t: '看那段的相似度分數，夠高就可信',
        why: '分數說的是那一段跟問題像不像，不是回答有沒有照那一段講。要對照原文。' },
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
      done === CARDS.length ? h('p', { class: 'lj-done' }, '十題都答對了。這三類判斷：怎麼做（提醒寫在伺服器這一邊、用 Claude Code 不必寫迴圈、分數太低就說沒有）、現象代表什麼（查不查、查哪個、查幾次都是模型讀了說明的判斷）、結果收不收（看時間軸、兩邊都試、對照原文）。依據都在前面四節。') : null,
    ].filter(Boolean));
    prev.disabled = st.at === 0;
    next.disabled = st.at === CARDS.length - 1;
    if (focusOpt != null) card.querySelectorAll('.lj-opt')[focusOpt]?.focus();
  }

  render();
}
