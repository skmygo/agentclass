// 05 節的情境判斷：十張情境卡，分三類（該選哪種做法／看到這個現象代表什麼／這份結果能不能收）。
// 沿用原本三道挑戰想練的事：一次取回幾段、手冊加新小節不改程式就能用、拿掉「沒有就說沒寫」與擋掉低分問題的那條線怎麼定。
// 程式骨架沿用 qdrant-basics 的 judge.js（另外複製一份，這次不能動其他單元）。
// 只用本單元開頭與 01–04 節出現過的說法，而且全部用白話，不放指令、參數、欄位名這類識別字。
// 和 06 情境測驗錯開（測驗考：怎麼切段、範圍外檢索仍回段落的意思、回答混入手冊沒有的內容的原因、改切段後怎麼比較）。
// 情境都是中性的選擇題，不寫成 AI 或系統已經做錯。

const KINDS = {
  pick: '該選哪種做法',
  sign: '這個現象代表什麼',
  accept: '這份結果能不能收',
};

const CARDS = [
  {
    id: 'new-section',
    kind: 'pick',
    q: '手冊要新增一節「外送服務」，你希望客服馬上答得出外送的問題。選哪個做法？',
    options: [
      { t: '新的這一節照原本的方式切成一段、用同一個 embedding 模型變成向量、存進 Qdrant；提示詞和其他程式都不動', ok: true,
        why: '開頭那段：RAG 是回答前先從你的資料找出最相關的幾段。資料多了一段，找得到它就答得出來，不用改其他地方。' },
      { t: '新的這一段改用另一個 embedding 模型算向量，其他九段不動',
        why: '02 節：問題也要經過同一個 embedding 模型變成向量，才比得出誰近誰遠。新段落換了模型，就跟問題比不起來。' },
      { t: '等換一個更新的模型，它自然就會知道外送的事',
        why: '開頭那段：LLM 什麼都懂一點，唯獨不懂你的資料。外送是你店裡的事，換哪個模型都不會自己知道。' },
    ],
  },
  {
    id: 'how-many',
    kind: 'pick',
    q: '02 節問「哪一隻貓最怕生？」時，三段講貓的分數是 0.53、0.51、0.51，幾乎分不開。這種問題一次該取回幾段給模型？',
    options: [
      { t: '只取 1 段：排第一的那段就是答案',
        why: '02 節：三段都在講貓，檢索分不太開。只給排第一的一段，分數稍有變動就可能拿錯那隻貓，模型也沒有別的段落可以比對。' },
      { t: '十段全部給，保證不漏',
        why: '01 節：切太大會帶進無關內容。十段全給等於沒有檢索，打烊時間、Wi-Fi 這些無關的內容也一起塞進提示詞。' },
      { t: '三段都取回，讓三隻貓的段落都進來，由模型讀內文判斷', ok: true,
        why: '02 節：分數分不開的時候，是靠模型讀內文判斷。三隻貓的段落都給它，它才讀得到哪一隻最怕生。' },
    ],
  },
  {
    id: 'keep-rule',
    kind: 'pick',
    q: '有人覺得客服常回「手冊裡沒有寫」太生硬，提議把提示詞裡「沒有就說沒寫」那條規矩拿掉。你選哪個做法？',
    options: [
      { t: '拿掉這一條，另外兩條還在就夠了',
        why: '03 節：三條規矩少一條都不行。拿掉這條，手冊沒寫的問題就沒有人告訴模型該怎麼辦。' },
      { t: '保留這條規矩；嫌生硬可以換個說法（例如請顧客洽詢店員），但手冊沒寫就不回答、不編造的意思要在', ok: true,
        why: '03 節：少了規矩，模型會把參考資料和自己的想像混著講。語氣可以調，規矩的意思不能拿掉。04 節也說，會說不知道才是好 RAG。' },
      { t: '三條都拿掉，改用更大的模型',
        why: '03 節的規矩管的是「只根據參考資料」。沒有這些規矩，模型一樣可能把參考資料和自己的想像混著講，跟大小無關。' },
    ],
  },
  {
    id: 'floor',
    kind: 'pick',
    q: '04 節說，手冊沒寫的問題，檢索分數會全部偏低。假設你想利用這一點，除了提示詞的規矩再加一道保險：設一條線，排第一那段的分數低於這條線，就不送給模型，直接回「手冊裡沒有寫」。這條線要定在哪裡，怎麼決定？',
    options: [
      { t: '線定得越高越安全',
        why: '太高會把手冊裡有寫的問題也擋掉：02 節問貓的那題，排第一的分數也只有 0.53。' },
      { t: '挑一個看起來合理的數字，先上線再說',
        why: '04 節：一個例子不算證據，動了什麼都該重跑評測。沒試過就不知道會不會擋掉該回答的問題。' },
      { t: '用評測那組問題，再加幾題手冊沒寫的，試幾條不同的線：挑出手冊有寫的題照樣全對、沒寫的題被擋下的那一條', ok: true,
        why: '04 節：每次動了什麼都該重跑評測。這道保險擋得對不對，同樣用有標準答案的問題來量，兩種問題都要有。' },
    ],
  },

  {
    id: 'one-enough',
    kind: 'sign',
    q: '你把一次取回的段數縮到只取 1 段，Wi-Fi 密碼那題照樣答對。這代表什麼？',
    options: [
      { t: '取 1 段最好，每一題都改成只取 1 段',
        why: '只看一題不算證據。02 節問貓的那題三段分數分不開，只取 1 段可能就不夠。' },
      { t: '檢索根本沒在作用，取幾段都一樣',
        why: '剛好相反：正因為檢索把對的那段排在第一，只取 1 段也拿得到它。' },
      { t: 'Wi-Fi 那段的分數遠高於其他段，只取 1 段也拿得到它；其他題夠不夠，要看整組評測', ok: true,
        why: '02 節：Wi-Fi 是 0.70 對 0.31，一段獨大。一段獨大的題，1 段就夠；分數分不開的題不一定。要知道整體有沒有變差，就重跑評測。' },
    ],
  },
  {
    id: 'said-no',
    kind: 'sign',
    q: '評測之外，你多問了一題手冊完全沒提過的事（例如「有沒有停車位」），客服回答「手冊裡沒有寫」。這代表什麼？',
    options: [
      { t: '規矩發揮作用了：取回的段落都不相關，模型照規矩老實說沒寫', ok: true,
        why: '04 節：檢索永遠會回最近的幾段，哪怕都不相關；提示詞的規矩讓模型說沒寫，而不是拿不相關的段落硬湊。這是好結果。' },
      { t: '檢索壞了，沒有撈到任何段落',
        why: '04 節：檢索永遠會回最近的幾段。它有撈到，只是撈到的都跟停車位無關。' },
      { t: '模型不夠聰明，換大一點的就答得出來',
        why: '手冊沒寫的事，答得出來就是它自己編的。03 節的規矩正是要擋這個。' },
    ],
  },
  {
    id: 'both-right',
    kind: 'sign',
    q: '同一題「可以帶狗嗎？」，不用 RAG 和用 RAG 兩種模式都回答「禁止」。這代表什麼？',
    options: [
      { t: '這一題不需要 RAG，模型本來就知道',
        why: '04 節：不用 RAG 時只能矇對少數幾題，這題就是偶爾猜中的例子。它不認得你的店，只是這次猜對了。' },
      { t: '只看這一題分不出來：不用 RAG 的那個答對，可能是知道，也可能是猜中；要看整組評測', ok: true,
        why: '04 節：一個例子不算證據。整組 7 題看下來，不用 RAG 只矇對 0–2 題，用 RAG 7 題全對，差別才看得出來。' },
      { t: '兩種模式一樣好，可以不用 RAG',
        why: '04 節：整組評測看的是全部題目。不用 RAG 只矇對 0–2 題，一題剛好一樣不代表整體一樣。' },
    ],
  },

  {
    id: 'new-section-proof',
    kind: 'accept',
    q: '延續第 1 題：你請 AI 把「外送服務」這一節加進去，它回報做好了。要它交什麼，你才收？',
    options: [
      { t: '手冊檔案裡看得到新的那一節',
        why: '寫進手冊不等於已經切段、變成向量、存進 Qdrant。要檢索找得到，才用得上。' },
      { t: '一句「已加入並重新存好」',
        why: '一句話不是證據。要看到問得出來、而且答案出自那一段。' },
      { t: '問一題只有外送那一節答得出來的問題：取回的段落裡有「外送服務」那段，回答對得上原文；再重跑原本那組評測，其他題照樣對', ok: true,
        why: '新的找得到、回答照著它講，舊的沒有被動到，三件事都看到才算數。04 節：動了什麼都該重跑評測。' },
    ],
  },
  {
    id: 'prompt-proof',
    kind: 'accept',
    q: '你請 AI 把提示詞改寫得更簡短，它交回來說：「改好了，Wi-Fi 那題試過，答對。」收不收？',
    options: [
      { t: '收：最常被問的那題答對了',
        why: '04 節：一個例子不算證據。別題可能默默變了，尤其是手冊沒寫的問題。' },
      { t: '先不收：請它重跑整組評測，而且裡面要有手冊沒寫的問題（例如牛排），有寫的答對、沒寫的說沒寫，才收', ok: true,
        why: '04 節：動了提示詞就該重跑評測。提示詞管的正是三條規矩，所以手冊沒寫的問題一定要在裡面，看它還會不會說沒寫。' },
      { t: '收：提示詞變短，內容更好懂',
        why: '短不短不是重點，要看改完之後回答還對不對。這要用評測量。' },
    ],
  },
  {
    id: 'answer-proof',
    kind: 'accept',
    q: '顧客問「領養一隻貓要多少錢？」，客服回答「1500 元」，並列出它參考的段落。怎麼判斷這個回答能不能信？',
    options: [
      { t: '看參考段落的原文裡，有沒有寫 1500 元', ok: true,
        why: '03 節：提示詞規定只能根據參考資料回答；02 節：貼進提示詞的是段落的原文。回答的數字在原文裡找得到，才算照資料講。' },
      { t: '回答講得很肯定，應該沒問題',
        why: '語氣不是證據。要看的是內容出自哪裡。' },
      { t: '看檢索分數，夠高就信',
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
      done === CARDS.length ? h('p', { class: 'lj-done' }, '十題都答對了。這三類判斷：怎麼做（資料怎麼放、取幾段、規矩留不留）、現象代表什麼（分數與答對的意思）、結果收不收（要看整組評測與原文）。依據都在前面四節。') : null,
    ].filter(Boolean));
    prev.disabled = st.at === 0;
    next.disabled = st.at === CARDS.length - 1;
    if (focusOpt != null) card.querySelectorAll('.lj-opt')[focusOpt]?.focus();
  }

  render();
}
