// 04 節的情境判斷：九張情境卡，分三類（該選哪種做法／看到這個現象代表什麼／這份結果能不能收）。
// 沿用原本三道挑戰想練的事：加新菜（自己填口味向量）後怎麼確認會被推薦、類別＋價格的條件怎麼和相似度一起用、
// 真 embedding 的 collection 要怎麼放價格、新資料要用哪個模型算向量。
// 程式骨架沿用 fastmcp4 的 judge.js（另外複製一份，這次不能動其他單元）。
// 只用本單元 00–03 節出現過的說法，而且全部用白話，不放指令、參數、欄位名這類識別字。
// 和 05 情境測驗錯開（測驗考：換正式伺服器怎麼改、只看飲料的查法、Euclid 分數、查詢換模型、門檻怎麼定）。
// 情境都是中性的選擇題，不寫成 AI 或系統已經做錯。

const KINDS = {
  pick: '該選哪種做法',
  sign: '這個現象代表什麼',
  accept: '這份結果能不能收',
};

const CARDS = [
  {
    id: 'which-db',
    kind: 'pick',
    q: '你要做兩個功能：一是依訂單編號找出那一筆訂單；二是使用者打一句「想吃暖暖的、有點辣的」，找出最接近的菜。哪一個該交給向量資料庫？',
    options: [
      { t: '兩個都交給向量資料庫',
        why: '訂單編號要的是「等於」：編號一模一樣的那一筆。這是一般資料庫的本行，不用找「最像」。' },
      { t: '只有第一個：訂單編號',
        why: '剛好相反。編號是「等於」的問題；「最接近」的那句話才需要比像不像。' },
      { t: '只有第二個：找最接近那句話的菜', ok: true,
        why: '開頭那段：一般資料庫回答「等於什麼」，向量資料庫回答「最像什麼」。一句描述口味的話沒有哪一筆會「等於」它，只能找最像的。' },
    ],
  },
  {
    id: 'add-id',
    kind: 'pick',
    q: '你要在八道菜之外再加兩道自己喜歡的菜，口味向量自己填好了。每一筆都要有 id，該怎麼給？',
    options: [
      { t: '給兩個還沒用過的 id', ok: true,
        why: '01 節：Upsert 是寫入，同 id 就覆蓋。新的 id 才會變成新的兩筆，原本八道菜都還在。' },
      { t: '沿用已經有的 id 也沒關係，只要菜名不一樣，資料庫會當成新的一筆',
        why: '01 節：同 id 會覆蓋。沿用舊 id，原本那道菜就被換掉了，菜名不同也一樣。' },
      { t: '先把整個 collection 刪掉重建，再把十道菜一起寫入',
        why: '做得到，但不必。Upsert 就是寫入，加兩筆新 id 的菜就好，不用動原本的八道。' },
    ],
  },
  {
    id: 'price-where',
    kind: 'pick',
    q: '用真 embedding 做的菜單搜尋，現在要能回答「100 元以內、跟『提神』最相關的東西」。價格該放在哪裡？',
    options: [
      { t: '把價格寫進菜名，跟名字一起變成向量',
        why: '向量管的是「像不像」，分數不會保證每一筆都在 100 元以內。要一定成立的條件，交給過濾。' },
      { t: '價格放進每一筆的 payload，查詢時用過濾只看 100 元以內的，向量負責「提神」', ok: true,
        why: '02 節：向量負責像不像，payload 過濾負責條件，而且是先篩再排。真 embedding 的 collection 也一樣可以放 payload。' },
      { t: '不用放，查詢那句話寫成「100 元以內的提神飲料」就好',
        why: '03 節：向量來自菜的名字，查的是意思像不像，沒有在比對價格。名字裡沒有價格，這句話裡的「100 元以內」無從核對。' },
    ],
  },
  {
    id: 'same-model',
    kind: 'pick',
    q: '真 embedding 的菜單之後要再加二十道新菜。新菜的向量該用哪個模型算？',
    options: [
      { t: '換一個更新、更大的模型，只給新菜用',
        why: '同一個 collection 裡的向量要能互相比，才談得上誰近誰遠。不同模型算出來的向量放在一起比，沒有意義。' },
      { t: '新菜不用算向量，只存 payload 就好',
        why: '沒有向量，就不會出現在「最像什麼」的查詢結果裡，使用者怎麼問都找不到它們。' },
      { t: '用當初建庫的同一個模型，查詢也一樣用它', ok: true,
        why: '03 節：查詢要先經過同一個模型變成向量。資料和查詢都出自同一個模型，距離才比得出意思。' },
    ],
  },

  {
    id: 'not-keyword',
    kind: 'sign',
    q: '用真 embedding 查「想喝冰冰甜甜的飲料」，第一名是珍珠奶茶。可是「珍珠奶茶」這四個字裡，沒有「冰」「甜」「飲料」任何一個字。這代表什麼？',
    options: [
      { t: '碰巧排到第一，不代表什麼',
        why: '03 節另外兩句查詢（辣的湯、飯後甜點）的第一名也都對得上意思，不是碰巧。' },
      { t: '查詢比的是意思像不像，不是比對字面上有沒有同樣的字', ok: true,
        why: '03 節：沒有任何關鍵字比對。名字和查詢都先變成向量，意思接近的，向量就接近。' },
      { t: '資料庫在背後偷偷查了珍珠奶茶的完整說明',
        why: '03 節：存進去的向量只來自八道菜的名字，沒有別的說明。' },
    ],
  },
  {
    id: 'scale',
    kind: 'sign',
    q: '用口味向量查「酸辣」，第一名分數是 0.995；換成真 embedding 查「辣的湯」，第一名只有 0.78。這代表什麼？',
    options: [
      { t: '兩種向量的分數尺度本來就不一樣，不能直接拿來比', ok: true,
        why: '03 節：真實 embedding 的「相關」大約落在 0.5–0.8，不像口味向量那麼極端。要看的是排序和同一批資料裡的分數。' },
      { t: '真 embedding 查得比較差，應該換回口味向量',
        why: '口味向量是手填的三個數字，只能比甜酸辣；真實應用要聽懂一句話，只能靠 embedding。第一名泰式酸辣湯也找對了。' },
      { t: '查詢那句話太短，寫長一點分數就會接近 1',
        why: '分數低一截是尺度變了，不是句子長短的問題。03 節三句查詢長短不一，第一名都落在 0.59–0.78。' },
    ],
  },
  {
    id: 'low-after-filter',
    kind: 'sign',
    q: '查「酸辣」時加上「只看飲料」的條件，前三名分數變成 0.60、0.50、0.24，比不加條件時（0.995、0.982、0.898）低很多。這代表什麼？',
    options: [
      { t: '加了條件讓結果變差，應該拿掉條件',
        why: '拿掉條件，前三名全是食物，可是你要的是飲料。分數高但不合條件，一樣沒用。' },
      { t: '飲料那幾筆的向量存壞了，要重新寫入',
        why: '存壞的話排序也會亂；這裡只是子集合裡沒有很像的東西。' },
      { t: '正常：飲料裡本來就沒有真的辣的，分數不高，但第一名確實是飲料裡最接近酸辣的', ok: true,
        why: '02 節：先篩再排，在飲料這個子集合裡排名。分數是相對的，要看資料。' },
    ],
  },

  {
    id: 'new-dish-proof',
    kind: 'accept',
    q: '延續第 2 題：你加了一道自己填口味向量的新菜（很酸、不甜、不辣）。哪一種證據，能確認它真的進了資料庫、也會被推薦？',
    options: [
      { t: '寫入的時候沒有報錯',
        why: '沒報錯只代表寫進去了什麼，不代表是這一筆、也不代表查得到。' },
      { t: '用原本八道菜常用的查詢再查一次，結果跟以前一樣',
        why: '這只證明舊的沒被動到，新菜有沒有進去還是不知道。' },
      { t: '用一個口味很接近它的查詢（很酸、不甜、不辣）去查，它出現在前幾名', ok: true,
        why: '向量資料庫回答「最像什麼」。用跟它最像的查詢找得到它，才證明它在裡面、而且會被推薦。' },
    ],
  },
  {
    id: 'filter-proof',
    kind: 'accept',
    q: '你交代：「150 元以內的食物，跟『酸辣』最像的前三名。」下面哪一份交回來的結果，你才能確認條件真的有套上？',
    options: [
      { t: '三道菜的名字和分數，分數由高到低',
        why: '只有名字和分數，看不出每一道是不是食物、是不是 150 元以內。' },
      { t: '每一筆都附上 payload 裡的類別和價格：三筆都是食物、都在 150 元以內，而且分數由高到低', ok: true,
        why: '條件放在 payload 裡（02 節），證據就要看 payload。每一筆都合條件、又照分數排，兩件事才都看得到。' },
      { t: '一句「已經加上類別和價格的條件」',
        why: '一句話不是證據。要看得到每一筆的類別和價格。' },
    ],
  },
  {
    id: 'server-proof',
    kind: 'accept',
    q: '你請 AI 把菜單搜尋從「資料庫在記憶體裡」改成連正式伺服器，它回報做好了。要它示範什麼才能收？',
    options: [
      { t: '同一句查詢在正式伺服器上跑，前幾名和分數跟在記憶體裡跑時一樣', ok: true,
        why: '01 節：換成連正式伺服器，其他一個字不用改。所以同一句查詢應該得到同樣的結果，例如口味向量查「酸辣」，還是酸辣粉 0.995 排第一。' },
      { t: '給你看程式只改了連線那一行',
        why: '這只說明程式怎麼改。正式伺服器裡有沒有資料、查不查得出來，看不出來。' },
      { t: '給你看正式伺服器是開著的',
        why: '開著不代表資料已經寫進去。要看的是查詢真的查得出東西。' },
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
      done === CARDS.length ? h('p', { class: 'lj-done' }, '十題都答對了。三類判斷：什麼時候用向量、什麼時候用條件，看懂分數代表什麼，收不收一份查詢結果，前面三節都講過依據。') : null,
    ].filter(Boolean));
    prev.disabled = st.at === 0;
    next.disabled = st.at === CARDS.length - 1;
    if (focusOpt != null) card.querySelectorAll('.lj-opt')[focusOpt]?.focus();
  }

  render();
}
