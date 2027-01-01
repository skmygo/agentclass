// 05 節的情境判斷：九張情境卡，分三類（該選哪種做法／看到這個現象代表什麼／這份結果能不能收）。
// 沿用原本三道挑戰想練的事：兩個工具時由誰挑、原文沒有的欄位 schema 怎麼留、工具查不到時怎麼餵回去。
// 每個選項都有說明：選錯先看這個選項為什麼不對，可以再選；選對後攤開全部選項的說明。
// 只用本單元 01–04 節出現過的說法，而且全部用白話，不放指令、參數、欄位名這類識別字（單元的識別字上限）。
// 情境都是中性的選擇題，不寫成 AI 或系統已經做錯。

const KINDS = {
  pick: '該選哪種做法',
  sign: '這個現象代表什麼',
  accept: '這份結果能不能收',
};

const CARDS = [
  {
    id: 'two-tools',
    kind: 'pick',
    q: '你給模型的說明書裡現在有兩個工具：一個查天氣，一個換算貨幣（匯率寫死在程式裡）。使用者問「100 美元換台幣多少？」。該由誰決定這次用哪個工具？',
    options: [
      { t: '程式先看問題裡有沒有「天氣」兩個字，再決定只送哪一份說明書',
        why: '這等於把判斷搬回你的程式，問法一換（「外面會下雨嗎？」）就接不住。說明書寫清楚，判斷交給模型。' },
      { t: '兩份說明書都帶著送出，讓模型依問題挑；程式照它回的工具請求裡寫的工具名去執行', ok: true,
        why: '01 節說過：用不用工具是模型自己判斷的。說明書寫清楚每個工具「做什麼」，挑哪一個也交給它，你的程式只負責照它的請求執行。' },
      { t: '兩個工具每次都先執行一遍，把兩份結果一起餵回去',
        why: '要執行什麼，看的是模型回的工具請求。問「1+1」時它根本不要求工具，先執行一遍只是白做。' },
    ],
  },
  {
    id: 'schema-missing',
    kind: 'pick',
    q: '你要從一段人物介紹抽出資料，想在 schema 多加一個 email 欄位；但很多介紹根本沒寫 email。呼叫時開了「嚴格照 schema 輸出」的設定，這一欄該怎麼設計？',
    options: [
      { t: '規定 email 一定要有，而且一定是一串文字',
        why: '輸出嚴格照 schema，每一份就都得在 email 填一串文字；原文沒寫的時候，這個值就不是從原文來的。而且它型別正確，逐欄驗證也會通過，你看不出來。' },
      { t: '把嚴格的設定拿掉，讓模型自由發揮',
        why: '03 節開頭就是沒有約束的樣子：回一段 markdown、欄位名自己取。少了約束，其他欄位也一起沒保障。' },
      { t: '讓這一欄可以是空的，驗收時把「空的」也當成合法結果', ok: true,
        why: '03 節說過：開了嚴格的設定，輸出就嚴格照 schema。原文沒有的欄位，要留一條「可以是空的」路，輸出才有照實回答「沒寫」的餘地。' },
    ],
  },
  {
    id: 'tool-fails',
    kind: 'pick',
    q: '使用者問了一個不存在的城市，你的查天氣函式查不到。迴圈的這一輪該怎麼處理？',
    options: [
      { t: '讓程式直接丟錯結束',
        why: '使用者什麼答案都拿不到。01 節的迴圈是「執行、餵回、再問」，查不到也是一種執行結果，照樣可以餵回去。' },
      { t: '自己編一個預設天氣（例如晴、25 度）餵回去，讓流程走得完',
        why: '餵回去的就是模型寫答案的依據，它會把這個編出來的天氣當成真的查詢結果，使用者拿到的是假資料。' },
      { t: '把「查不到這個城市」這句錯誤訊息當成這次的執行結果，照樣附上對得上的 id，接在對話後面餵回去再問一次', ok: true,
        why: '對話紀錄照 01 節的順序保持完整，模型看得到「查不到」這個結果，才有機會照實告訴使用者查不到，或換個寫法再要一次工具。' },
      { t: '什麼都不餵，直接再呼叫一次',
        why: '01 節：第二回合要按順序放模型要求工具的那一回合，和你的執行結果（id 要對上）。少了結果，那筆工具請求就沒有對應的回覆，紀錄不完整。' },
    ],
  },
  {
    id: 'rescan',
    kind: 'pick',
    q: '你要做一條依賴 tool calling 的流程，想從 02 節那張表挑模型。上線前該怎麼做？',
    options: [
      { t: '照表挑一個打勾的就好，表上寫了能用',
        why: '表格是某一天的結果，notebook 每次執行都會重跑，結果可能跟那天不同。' },
      { t: '用同一段程式、同一個問題，自己把要用的模型再掃一遍，看當下的結果', ok: true,
        why: '02 節的重點：那張表是 2026-08-20 的實測，供應商行為會變。要依賴某個能力之前，自己掃一遍。' },
      { t: '避開打叉的那家，其他隨便挑',
        why: '打叉的原因是「月額度用完」，下個月可能就好了；打勾的也可能變。兩邊都要以當下重掃的結果為準。' },
    ],
  },
  {
    id: 'no-tool',
    kind: 'sign',
    q: '帶著查天氣工具的說明書送出，問「1+1=?」。回應裡沒有任何工具請求，直接寫「2」。這代表什麼？',
    options: [
      { t: '說明書寫錯了，模型看不懂',
        why: '同一份說明書問天氣時，模型會要求呼叫查天氣工具。這題本來就不需要查天氣。' },
      { t: '迴圈漏了一步，要強迫它每次都先呼叫工具',
        why: '迴圈的條件是「只要模型還在要求工具就執行」。它沒要求，就沒有工具要跑，直接拿答案即可。' },
      { t: '正常：這個問題用不到查天氣，模型自己判斷不用工具，直接回答', ok: true,
        why: '01 節最後一句：問「1+1」它會直接回答，用不用工具是模型自己判斷的。' },
    ],
  },
  {
    id: 'no-error',
    kind: 'sign',
    q: '你在請求裡加上「照這份 schema 輸出」的參數後送出，呼叫沒有報錯。這件事告訴你什麼？',
    options: [
      { t: '只告訴你請求送到了、有回應；約束有沒有生效，要看輸出、逐欄驗證', ok: true,
        why: '03 節的陷阱：gateway 的設定可能讓不認得這個參數的那家把它悄悄拿掉，呼叫照樣不報錯。驗收標準是逐欄驗證輸出型別。' },
      { t: '代表這家一定支援照 schema 輸出',
        why: '參數被悄悄拿掉時也不會報錯，「沒報錯」分不出支援還是被拿掉。' },
      { t: '代表 gateway 已經幫你檢查過輸出符合 schema',
        why: 'gateway 負責把請求翻譯給各家，不替你檢查輸出；逐欄驗證要你自己做。' },
    ],
  },
  {
    id: 'check-pick',
    kind: 'accept',
    q: '延續第 1 題：你交代要確認這次真的是換算貨幣的工具在算。交回來的證據是：第一回合模型回的工具請求，寫的是換算貨幣那個工具，帶的參數解開後是金額 100、美元換台幣。能收嗎？',
    options: [
      { t: '不能收：只要看最終答案裡有沒有出現一個台幣金額就好',
        why: '方向反了。最終答案裡有數字，不代表這個數字是工具算的；要看的正是第一回合的工具請求。' },
      { t: '可以收：第一回合的工具請求記的就是模型要呼叫哪個工具、帶什麼參數，而且都對得上問題', ok: true,
        why: '01 節：第一回合回應裡有一筆工具請求，寫著工具名和參數。名字和參數都對上問題，就是證據。' },
      { t: '不能收：還要確認整個過程沒有報錯才算',
        why: '03 節說過，驗收標準不是「有沒有報錯」，而是看輸出本身。這份證據已經直接看了輸出。' },
    ],
  },
  {
    id: 'json-pass',
    kind: 'accept',
    q: '開了嚴格照 schema 的設定抽人物資料，這一發拿回一行 JSON：名字小明、年齡 12（是整數）、城市台北、興趣是「籃球、圍棋」一串清單，逐欄驗證型別都通過。這一發能收嗎？',
    options: [
      { t: '不能收：同一個模型名下一發可能不照 schema，所以這一發也不能信',
        why: '下一發會不會變，靠的是每一發都逐欄驗證，而不是連通過的這一發都丟掉。' },
      { t: '不能收：要改看 markdown 表格版才好讀',
        why: '要放進程式用的是嚴格的 JSON；解析不了的 markdown 表格，正是 03 節要避免的情況。' },
      { t: '可以收：欄位名照 schema、年齡是整數、興趣是清單，逐欄驗證就是在看這些', ok: true,
        why: '這就是 03 節寫的嚴格輸出。驗收是一發一發做的：這一發通過就收，下一發一樣再驗。' },
    ],
  },
  {
    id: 'image-proof',
    kind: 'accept',
    q: '你交代確認某個模型真的看得到圖。下面三種交回來的證據，哪一種能收？',
    options: [
      { t: '傳一張複雜的風景照，它描述得很流暢、細節很多',
        why: '你事先不知道標準答案，描述再流暢，也分不出是看到了還是編出來的。' },
      { t: '用程式畫一張白底紅色圓形問它「圖裡是什麼」，它答「紅色的圓形」', ok: true,
        why: '04 節的做法：答案事先已知，答對才算。這樣分得出它是看到圖，還是順著問題編一段話。' },
      { t: '不附圖，直接問它「你看得懂圖片嗎？」，它說看得懂',
        why: '它說看得懂不是證據；04 節是真的把圖塞進訊息，用已知答案來驗。' },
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
      done === CARDS.length ? h('p', { class: 'lj-done' }, `九題都答對了。三類判斷：工具與 schema 怎麼安排、看懂回應代表什麼、收不收一份結果，前面四節都講過依據。`) : null,
    ].filter(Boolean));
    prev.disabled = st.at === 0;
    next.disabled = st.at === CARDS.length - 1;
    if (focusOpt != null) card.querySelectorAll('.lj-opt')[focusOpt]?.focus();
  }

  render();
}
