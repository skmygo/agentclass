// 05 節的情境判斷：八張情境卡，分三類（該選哪種做法／看到這個現象代表什麼／這份結果能不能收）。
// 每個選項都有說明：選錯先看這個選項為什麼不對，可以再選；選對後攤開全部選項的說明。
// 只用本單元 01–04 節出現過的名詞；數字都是課文裡已經寫過的實測值，不要求讀者計算。

const KINDS = {
  pick: '該選哪種做法',
  sign: '這個現象代表什麼',
  accept: '這份結果能不能收',
};

const CARDS = [
  {
    id: 'swap-model',
    kind: 'pick',
    q: '程式已經透過 gateway 打 `nemotron-3.5-lightning`。你想比較 `nemotron-3-ultra` 回答同一個問題有什麼不同，這次要改哪裡？',
    options: [
      { t: '只把 `model` 那個字串換成 `nemotron-3-ultra`，其他都不動', ok: true,
        why: '02 節說過：同一段程式碼，換的只是那個字串。來源怎麼選、上游的金鑰怎麼用，都是 gateway 的事。' },
      { t: '另外申請一把 ultra 專用的 key',
        why: '01 節用同一把 virtual key 就列出 8 個模型名；上游的八把金鑰只存在 gateway 裡，不用你另外申請。' },
      { t: '把 `base_url` 改成 ultra 那家供應商的網址',
        why: '這樣就繞過 gateway 了，三個來源的備援也跟著沒了。`base_url` 一直指到 gateway。' },
      { t: '換另一套 SDK 把程式重寫一遍',
        why: '官方 `openai` 套件一行都沒改就能接上 gateway，換模型更不需要換 SDK。' },
    ],
  },
  {
    id: 'batch-model',
    kind: 'pick',
    q: '一批 12 個請求要跑完。你希望某一家限流時會自動換家，也不想每一發都等很久。`model` 填哪個最合適？',
    options: [
      { t: '`nemotron-3.5-lightning`', ok: true,
        why: '兩個來源（NIM／OpenRouter）備援，一家撞牆就換另一家；它是輕量推理模型，本系列全程用它。' },
      { t: '`gemini-3.5-flash`',
        why: '這是指名單一供應商：那一家限流時，沒有另一家可以換。等需要特定能力（例如看圖）再指名它。' },
      { t: '`nemotron-3-ultra`',
        why: '它有三個來源，換家這點沒問題；但它是 550B 旗艦、想得慢，01 節把它當對照組。這題還要「不想等很久」，lightning 比較合適。' },
    ],
  },
  {
    id: 'chat-wait',
    kind: 'pick',
    q: '你做一個聊天介面，接 `nemotron-3.5-lightning` 並打開串流。使用者送出後，前面有一段時間畫面上一個字都沒有，以為當掉了。該怎麼處理？',
    options: [
      { t: '在那段空白顯示「思考中…」，文字開始到達再逐字顯示', ok: true,
        why: '03 節說過：推理型模型的思考不會串流出來，想完文字才湧出。那段空白就是該放「思考中…」的地方。' },
      { t: '把 `max_tokens` 調小，讓它少想一點',
        why: '02 節的坑：`max_tokens` 裝不下思考＋答案時，拿回來的會是被切斷的思考過程，而不是答案。' },
      { t: '關掉串流，改成一次拿回整段',
        why: '思考的時間不會因此變短，而且要等整段答案寫完才看得到字，空白只會更長。' },
      { t: '改用 `nemotron-3-ultra`',
        why: '01 節說 ultra 想得更慢，空白不會變短。' },
    ],
  },
  {
    id: 'odd-sentence',
    kind: 'sign',
    q: '先猜再看：你把下面四句話兩兩比相似度。哪一句跟其他三句的相似度會都偏低？',
    options: [
      { t: '「貓咪喜歡曬太陽」',
        why: '這句在講貓在休息，和另外兩句講貓的話意思相近。03 節的原則：意思相近，方向就相近，相似度會偏高。' },
      { t: '「小貓在窗邊打盹」',
        why: '這句也在講貓在休息，和另外兩句講貓的話意思相近，相似度會偏高。' },
      { t: '「家裡的貓整天在睡覺」',
        why: '這句同樣是貓在休息，和另外兩句講貓的話站在同一邊。' },
      { t: '「今天股市大跌」', ok: true,
        why: '只有它不是在講貓。03 節的實測就是這個樣子：「貓咪喜歡曬太陽」對「小貓在窗邊打盹」是 0.54，對「今天股市大跌」只有 0.21。離題的那一句，和其他三句都不像。' },
    ],
  },
  {
    id: 'ultra-spread',
    kind: 'sign',
    q: '把 04 節那 12 發改送 `nemotron-3-ultra`，一樣讀每個回應的 header 畫分佈圖。跟 lightning 那張比，你預期最明顯的差別是什麼？',
    options: [
      { t: '長條會分成三個來源，不是兩個', ok: true,
        why: '01 節的表格：ultra 有三個來源備援，lightning 是兩個。分佈圖是照每個回應 header 記下的來源去數，所以會看到三個來源。01 節也說 ultra 想得慢，可以順便留意每一發的秒數。' },
      { t: '全部落在同一個來源，因為旗艦只有一家有',
        why: '表格寫的是「三個來源備援」。只有指名單一供應商的 `gemini-3.5-flash` 才會只有一個來源。' },
      { t: '一樣只有兩個來源，因為 gateway 固定只用兩家',
        why: '來源是每個模型名各自掛的：lightning 兩個、ultra 三個、`gemini-3.5-flash` 一個。' },
      { t: '讀不到 header，因為換了模型',
        why: '04 節說 LiteLLM 每個回應都帶這個 header，跟打的是哪個模型無關。' },
    ],
  },
  {
    id: 'one-slow',
    kind: 'sign',
    q: '12 發並發跑完：兩個來源都有出現，11 發各花 2 到 5 秒，有 1 發等了 25 秒，沒有失敗。這代表什麼？',
    options: [
      { t: '正常：同一顆模型在不同來源的延遲不一樣，偶爾會有一發特別慢', ok: true,
        why: '04 節的實測就是這樣：多數 2–5 秒，偶爾一發要等 10–30 秒。12 發都回來了，gateway 在做它該做的事。' },
      { t: 'gateway 出問題了，應該改回直接連單一家',
        why: '一家慢了、另一家照跑，正是 gateway 存在的理由。改回單一家，那一家慢或限流時就沒有別家可換。' },
      { t: '那一發被換成別的模型了',
        why: 'gateway 換的是來源，不是模型：同一個模型名底下掛的是同一顆模型。' },
      { t: '應該改成一發一發照順序跑，總時間會比較短',
        why: '並發時總時間大約等於最慢那一發；照順序跑是 12 發的時間加起來。04 節實測照順序跑要 55–90 秒，並發約 15–20 秒。' },
    ],
  },
  {
    id: 'reasoning-field',
    kind: 'accept',
    q: '用 `nemotron-3.5-lightning`、`max_tokens=4096` 問 1+1。回來的 content 是 `1+1=2`，`reasoning_content` 裡有一長段思考。這個結果能收嗎？',
    options: [
      { t: '可以收：答案在 content，思考放在 `reasoning_content`，是推理型模型正常的樣子', ok: true,
        why: '02 節說過：給足 `max_tokens`，答案就在 content，思考放在 `reasoning_content` 這個非標準欄位。' },
      { t: '不能收：多了一段 `reasoning_content`，代表回應壞掉了',
        why: '這是推理型模型想的過程，給足 `max_tokens` 時本來就會放在這裡。要不要顯示給使用者是你的選擇，但它不代表出錯。' },
      { t: '不能收：要把 `max_tokens` 再調大才可靠',
        why: '答案已經完整出現在 content，4096 裝得下思考＋答案。該擔心的是 02 節那種情況：content 是被切斷的思考過程、`finish_reason=\'length\'`。' },
    ],
  },
  {
    id: 'rotation-proof',
    kind: 'accept',
    q: '你交代要確認 gateway 真的在兩個來源之間輪替。交回來的證據是：12 發各自讀出 `x-litellm-model-api-base` header，統計成分佈圖，兩個來源都有出現。能收嗎？',
    options: [
      { t: '可以收：這個 header 每個回應都有，記的就是這一發實際走哪個來源', ok: true,
        why: '04 節的做法就是這樣：把每一發的 header 讀出來統計，「隨機輪替」就從黑盒變成一張分佈圖。' },
      { t: '不能收：要看回應裡的 `model` 欄位才準',
        why: '兩個來源掛在同一個模型名底下，`model` 欄位看不出這一發走的是哪個來源。' },
      { t: '不能收：要多問幾次，比較回答的文字風格',
        why: '兩個來源跑的是同一顆模型，文字風格不是來源的紀錄，拿來當證據靠不住。' },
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
      done === CARDS.length ? h('p', { class: 'lj-done' }, `八題都答對了。三類判斷：選哪個模型名與做法、看懂延遲與分佈、收不收一份結果，前面四節都講過依據。`) : null,
    ].filter(Boolean));
    prev.disabled = st.at === 0;
    next.disabled = st.at === CARDS.length - 1;
    if (focusOpt != null) card.querySelectorAll('.lj-opt')[focusOpt]?.focus();
  }

  render();
}
