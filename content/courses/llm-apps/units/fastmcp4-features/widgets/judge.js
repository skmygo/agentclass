// 07 節的情境判斷：十張情境卡，分三類（該選哪種做法／看到這個現象代表什麼／這份結果能不能收）。
// 沿用原本三道挑戰想練的事：快取留的時間到了才會再問伺服器、兩個參數同時升成 header、只對說自己支援的客戶端加工的 extension。
// 程式骨架沿用 fastmcp4-state 的 judge.js（另外複製一份，這次不能動其他單元）。
// 只用本單元開頭與 01–06 節出現過的說法，而且全部用白話，不放指令、參數、欄位名這類識別字。
// 和 08 情境測驗錯開（測驗考：長工作怎麼不撞逾時、升 header 的工具被拒的原因、公開與私人快取、合法的 git ref 被路徑安全擋掉）。
// 情境都是中性的選擇題，或「它回報做好了，你要什麼證據」，不寫成 AI 或系統已經做錯。

const KINDS = {
  pick: '該選哪種做法',
  sign: '這個現象代表什麼',
  accept: '這份結果能不能收',
};

const CARDS = [
  {
    id: 'route-city',
    kind: 'pick',
    q: '03 節的天氣伺服器要依城市，把請求分到各城市專屬的後端。前面的負載平衡器只想看 header，不想拆開每個請求的內容。怎麼做？',
    options: [
      { t: '讓負載平衡器拆開每個請求的內容，自己找出城市',
        why: '這正是 03 節想省掉的事。把參數升成 header 之後，負載平衡器只看 header 就能分流，不必拆開請求內容。' },
      { t: '每個城市各開一個天氣工具',
        why: '城市一多，工具就跟著變多，同一段程式要複製好幾份；05 節也提到工具太多本身就是麻煩。03 節的做法是同一個工具，只把城市升成 header。' },
      { t: '把城市這個參數標成要升 header：請求會多帶一個寫著城市的 header，負載平衡器看它分流', ok: true,
        why: '03 節：參數可以升成 header，例如依租戶或城市把請求釘到專屬後端。請求內容裡照樣有城市，伺服器會核對兩邊一致。' },
    ],
  },
  {
    id: 'count-calls',
    kind: 'pick',
    q: '你想統計伺服器上每個工具總共被呼叫了幾次。伺服器上有二十個工具，之後還會再加。怎麼做比較穩？',
    options: [
      { t: '寫一個 extension，每次呼叫工具都會經過它，它加一之後再放行', ok: true,
        why: '04 節的計數器就是這樣做的：它是每次呼叫工具的最後一道關卡，算完再放行。寫在一個地方，二十個工具都不用改，之後新加的也算得到。' },
      { t: '在二十個工具的開頭各加一行計數',
        why: '做得到，但二十個都要改，之後新加工具也要記得加，漏一個就少算。04 節的做法只要寫一處。' },
      { t: '另外開一個「記一筆」的工具，請模型每次呼叫完工具都順便呼叫它',
        why: '這要靠模型每次都記得做，漏掉就少算；每次呼叫也多出一個請求。統計不該交給模型自己記。' },
    ],
  },
  {
    id: 'fifty-tools',
    kind: 'pick',
    q: '你的伺服器有五十個工具，模型每次都要讀完整份清單才挑得出要用哪個。你想讓清單變短，但一個工具都不拿掉。怎麼做？',
    options: [
      { t: '刪掉比較少用的工具',
        why: '這就拿掉工具了，真的要用的時候就沒有了。' },
      { t: '把五十個工具合併成一個大工具，多給一個參數選要做哪件事',
        why: '五十件事的說明全擠進一個工具裡，模型一樣要讀完才知道怎麼選，清單短了、要讀的東西沒有少。' },
      { t: '用 05 節那個「先搜尋再呼叫」的設定：清單只剩搜尋和呼叫兩個，模型先用一句話搜出要的工具再呼叫', ok: true,
        why: '05 節：模型先用自然語言搜，例如搜「刪掉資料庫裡的東西」，要的工具就排第一，再呼叫它。原本的工具只是從清單上隱形，沒有被拿掉。' },
    ],
  },

  {
    id: 'poll-count',
    kind: 'sign',
    q: '01 節的泡茶工具是背景任務。你用新協定的客戶端泡 3 杯、跑了兩次。側錄表上兩次都是：送出呼叫、拿到任務單、一連串輪詢、最後拿到「泡好 3 杯」。可是兩次的輪詢次數不一樣。這代表什麼？',
    options: [
      { t: '其中一次有輪詢被弄丟了，要查',
        why: '兩次最後都拿到完整的結果，沒有東西壞掉。本課開頭的說明就寫了：輪詢次數每次跑都會不一樣。' },
      { t: '正常：輪詢幾次，要看那一次實際跑了多久，每次跑都會有一點差', ok: true,
        why: '本課開頭的說明：側錄紀錄裡輪詢的次數每次跑會飄。要看的是流程對不對（任務單、輪詢、最後的結果），不是輪詢剛好幾次。' },
      { t: '應該把工具改回一發等到底，次數才會固定',
        why: '01 節：長工作不能把請求一直開著等，背景任務就是為了這件事。為了讓次數固定而退回去，就把好處丟掉了。' },
    ],
  },
  {
    id: 'legacy-client',
    kind: 'sign',
    q: '同一個標成背景任務的泡茶工具：新協定的客戶端呼叫時，側錄表上有任務單和輪詢；換成舊協定的客戶端呼叫，側錄表上只有一個請求，等到全部泡完才回來。這代表什麼？',
    options: [
      { t: '伺服器的背景任務設定壞了',
        why: '新協定那邊有任務單、有輪詢，設定是好的。差別出在客戶端用的是哪一種協定。' },
      { t: '舊協定的客戶端拿到的結果不完整',
        why: '01 節：舊協定直接同步跑到底，結果一樣是泡好的那幾杯，只是中間沒有任務單和輪詢。' },
      { t: '正常：背景任務是新協定才談得到的能力，舊協定的客戶端呼叫，伺服器就直接跑到底再回結果', ok: true,
        why: '01 節最後一句：舊協定客戶端呼叫同一個工具會直接同步跑到底，背景任務是新協定才協商得到的能力。' },
    ],
  },
  {
    id: 'cache-stale',
    kind: 'sign',
    q: '伺服器的工具清單附上了「這份可以留 300 秒」，客戶端也開了快取。你剛在伺服器上加了一個新工具，有個客戶端馬上再列一次清單，卻看不到新工具。這代表什麼？',
    options: [
      { t: '新工具沒有加成功',
        why: '客戶端這次根本沒去問伺服器，用的是手上還沒到期的那一份。看不到，不代表沒加上。' },
      { t: '正常：客戶端手上那份還沒過期，照伺服器說的先用留著的；過了那段時間再列，側錄表會多一次向伺服器要清單，新工具就出現了', ok: true,
        why: '02 節：伺服器說可以留多久，開快取的客戶端就照做，期間內不打伺服器。時間一過，它會再問一次。' },
      { t: '快取壞了，要把客戶端的快取關掉',
        why: '留著的期間不去打伺服器，正是快取該做的事。清單常改的話，該調的是伺服器說「可以留多久」，不是把快取關掉。' },
    ],
  },
  {
    id: 'taipei-header',
    kind: 'sign',
    q: '03 節的天氣工具，城市已經升成 header。側錄表上，城市是 taipei 的那次，header 上就寫 taipei；城市是「台北」的那次，header 上變成一串看不懂的字。這代表什麼？',
    options: [
      { t: '正常：不是英文字母的值，客戶端會自動包成一串編碼放進 header；請求內容裡仍然是「台北」', ok: true,
        why: '03 節：像「台北」這樣不是英文字母的值，會被包成一串編碼。這是客戶端自動做的，你不用管。' },
      { t: '「台北」傳錯了，伺服器收到的是亂碼',
        why: '03 節：header 只是路由提示，請求內容才是真相，內容裡仍是「台北」；伺服器也會核對兩邊一致，對不上會直接拒絕。' },
      { t: '要請使用者改用英文輸入城市',
        why: '不用。包起來這件事是客戶端自動做的，中文城市照樣能用。' },
    ],
  },

  {
    id: 'cache-proof',
    kind: 'accept',
    q: '你請 AI 幫天氣伺服器加上「可以留多久」的提示、客戶端也開了快取，它回報做好了。要看到什麼，你才收？',
    options: [
      { t: '客戶端連列三次工具清單，三次拿到的都一樣',
        why: '不開快取也一樣：三次都去問伺服器，照樣拿到一樣的清單。這證明不了快取有作用。' },
      { t: '側錄表上，開快取的客戶端連列三次工具清單，伺服器只收到一次；沒開快取的，伺服器收到三次', ok: true,
        why: '02 節的實測就是這樣對照的。兩種並排，才看得出少掉的那兩次是快取省下來的。' },
      { t: '伺服器程式裡多了快取的設定',
        why: '寫了不等於生效。要看到伺服器實際少收了請求。' },
    ],
  },
  {
    id: 'two-headers-proof',
    kind: 'accept',
    q: '你請 AI 讓天氣工具除了城市之外，把「租戶」也升成 header，它回報做好了。要看到什麼，你才收？',
    options: [
      { t: '照正常流程先列過工具清單再呼叫：側錄表上那次呼叫同時帶著城市和租戶兩個 header，呼叫也成功', ok: true,
        why: '03 節：客戶端要先看過工具清單，才知道哪些參數要升 header。照這個流程走一次，在側錄表上親眼看到兩個 header 都在，才算數。' },
      { t: '程式裡的租戶參數多了一個「升 header」的標記',
        why: '標了不等於客戶端真的送出來。要在側錄表上看到那個 header。' },
      { t: '呼叫一次天氣工具，回來的天氣是對的',
        why: '租戶如果根本沒標成功，呼叫照樣會成功，只是少了那個 header。結果對，證明不了 header 有帶上。' },
    ],
  },
  {
    id: 'extension-proof',
    kind: 'accept',
    q: '你請 AI 寫一個 extension：客戶端連上時說自己支援它，呼叫工具拿到的結果就會加工過；沒說支援的客戶端，結果照舊。它回報做好了。要看到什麼，你才收？',
    options: [
      { t: '客戶端連上時，看得到伺服器列出這個 extension',
        why: '04 節：這只證明它掛上去了，不證明呼叫工具時有照你說的規則加工。' },
      { t: '兩種客戶端各呼叫同一個工具一次：說支援的拿到加工過的；沒說的拿到跟原本一模一樣的結果', ok: true,
        why: '規則有兩半，兩半都要試。尤其「沒說支援的照舊」那一半：壞了的話，原本所有的使用者都會受影響。' },
      { t: '用說支援的客戶端呼叫一次，拿到加工過的結果',
        why: '只試了一半。沒說支援的客戶端是不是照舊，要另外試。' },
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
      done === CARDS.length ? h('p', { class: 'lj-done' }, '十題都答對了。三類判斷的依據都在前面六節：該交給哪個功能做、側錄表上看到的現象正不正常、要在側錄表或兩種客戶端上親眼看到才收。') : null,
    ].filter(Boolean));
    prev.disabled = st.at === 0;
    next.disabled = st.at === CARDS.length - 1;
    if (focusOpt != null) card.querySelectorAll('.lj-opt')[focusOpt]?.focus();
  }

  render();
}
