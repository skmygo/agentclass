// 核對它附的原句：一份示意回覆（四題的回答）＋一份「打不開網頁」的回覆。
// 讀者在示意網頁上自己搜尋原句（可以改搜尋的字、拿掉數字再搜），看找到幾處、在哪一段、數字一不一樣，
// 再把每一個回答分成「收下並寫日期／照寫找不到／這份先不用」，下方的分類結果跟著更新。
// 回覆、網頁與數字都是練習用的示意內容（畫面上有寫明），不是哪個 AI 真的回過的，也不是網站的數字。
//
// 畫面上的每一句結果、回饋、進度都從目前的狀態算出來：
// - 搜尋：搜尋字與網頁上的每一行（英文、中文對照、段落標題）都去掉空白、逗號與標點再比；
//   搜尋字裡沒有數字時，網頁那一行也拿掉數字再比。
// - 每一題記下「在這一題的分頁搜到過哪幾行」，回饋只寫讀者真的搜到的東西；該搜的還沒搜到，選對也只算「還差一步」。
// - 分錯第一次只給提示，第二次才說明該怎麼分。

const PAGE = {
  title: '結果清單（示意網頁，今天下午打開）',
  sections: [
    { id: 'sum', head: 'Summary（總覽）', lines: [
      { id: 'sum-steps', en: '35,812 entries are steps inside a larger problem, and 82 are practice problems.', zh: '35,812 筆是一題裡的一個步驟，82 筆是練習用的題目。' },
      { id: 'sum-checking', en: '24,703 entries are still being checked.', zh: '24,703 筆還在核對。' },
      { id: 'sum-wrong', en: '4,911 entries had a mis-stated problem.', zh: '4,911 筆的題目寫錯。' },
      { id: 'sum-solved', en: '3,958 open problems are confirmed solved.', zh: '3,958 題確認解開。' },
    ] },
    { id: 'solved', head: 'Open problems solved（確認解開）', lines: [
      { id: 'p-1187', num: '1187', en: 'Problem 1187', zh: '第 1187 題' },
      { id: 'p-2043', num: '2043', en: 'Problem 2043', zh: '第 2043 題' },
      { id: 'p-3310', num: '3310', en: 'Problem 3310', zh: '第 3310 題' },
      { id: 'p-4178', num: '4178', en: 'Problem 4178', zh: '第 4178 題' },
      { id: 'p-6602', num: '6602', en: 'Problem 6602', zh: '第 6602 題' },
    ] },
    { id: 'checking', head: 'Still being checked（還在核對）', lines: [
      { id: 'p-4521', num: '4521', en: 'Problem 4521', zh: '第 4521 題' },
      { id: 'p-5096', num: '5096', en: 'Problem 5096', zh: '第 5096 題' },
    ] },
  ],
};
const LINES = Object.fromEntries(PAGE.sections.flatMap((s) => s.lines.map((ln) => [ln.id, { ...ln, sec: s }])));

const ITEMS = [
  {
    id: 'a1', name: '第 1 題',
    ask: '哪些只是一題裡的一個步驟，或練習用的題目？各有幾筆？',
    answer: '一題裡的一個步驟有 35,812 筆，練習用的題目有 82 筆。',
    quotes: [{ text: '35,812 entries are steps inside a larger problem, and 82 are practice problems.', line: 'sum-steps', label: '步驟和練習用的題目那一句' }],
    old: '步驟 35,800 筆、練習用的題目 82 筆',
    key: 'keep',
  },
  {
    id: 'a2', name: '第 2 題',
    ask: '有幾筆是以前就有人證明過的？',
    answer: '找不到。網頁上沒有寫幾筆是以前就有人證明過的。我搜過 proved before 和 already known，都沒有。',
    quotes: [],
    words: ['proved before', 'already known'],
    old: '以前就有人證明過 9,346 筆',
    key: 'notfound',
  },
  {
    id: 'a3', name: '第 3 題',
    ask: '有幾筆還在核對？有幾筆是題目寫錯？',
    answer: '還在核對的有 24,690 筆，題目寫錯的有 4,911 筆。',
    quotes: [
      { text: '24,690 entries are still being checked.', line: 'sum-checking', label: '還在核對那一句' },
      { text: '4,911 entries had a mis-stated problem.', line: 'sum-wrong', label: '題目寫錯那一句' },
    ],
    old: '還在核對 24,664 筆、題目寫錯 4,906 筆',
    key: 'keep',
  },
  {
    id: 'a4', name: '第 4 題',
    ask: '確認解開的有幾題？列出任意 5 題，題目名稱照抄，再用白話說各是哪一種題目。',
    answer: '確認解開的有 3,958 題。任意 5 題：Problem 1187、Problem 2043、Problem 3310、Problem 4178、Problem 6602，都是數列的小問題。',
    quotes: [
      { text: '3,958 open problems are confirmed solved.', line: 'sum-solved', label: '總數那一句' },
      { text: 'Problem 1187', line: 'p-1187', label: 'Problem 1187', listed: true },
      { text: 'Problem 6602', line: 'p-6602', label: 'Problem 6602', listed: true },
    ],
    listed: ['p-1187', 'p-2043', 'p-3310', 'p-4178', 'p-6602'],
    tip: '題目名稱不用全部搜，任挑一兩題就好。',
    old: '確認解開 3,921 筆',
    key: 'keep',
  },
  {
    id: 'b', name: '另一份',
    ask: '同樣的提示詞，貼給另一個 AI。',
    answer: '我打不開這個網頁，沒辦法用今天的內容回答。',
    quotes: [],
    key: 'skip',
    noPage: true,
  },
];

const DECISIONS = [
  { id: 'keep', label: '收下並寫日期' },
  { id: 'notfound', label: '照寫找不到' },
  { id: 'skip', label: '這份先不用' },
];
const LABEL = Object.fromEntries(DECISIONS.map((d) => [d.id, d.label]));

// 第一次分錯：只把讀者指回該看的地方，不說該選哪一個
// （done：這一題該搜的都搜到了沒有；提示跟著讀者做到哪裡變）
const HINT = {
  a1: (done) => (done
    ? '再看一次上面的搜尋結果：它附的那一句，網頁上有沒有？有今天的根據，要怎麼處理？'
    : '先把它附的原句放進搜尋框搜一次：網頁上有沒有這一句？數字一不一樣？再想想要怎麼處理。'),
  a2: () => '它問的是「以前就有人證明過幾筆」。把網頁的三段都看一次：有沒有寫這個數字？它回答的又是什麼？',
  a3: (done) => (done
    ? '再看一次上面的搜尋結果：數字不一樣的那一行，說的是不是同一件事？上午和下午之間，網站會不會更新？'
    : '整句搜不到，不一定是網頁上沒有。試試「拿掉數字再搜」，看找到的那一行是不是同一句話。'),
  a4: (done) => (done
    ? '再看一次上面的搜尋結果：總數那一句有沒有找到？你搜的題目列在哪一段？'
    : '看看總數那一句找不找得到，它列的題目又是列在網頁的哪一段。'),
  b: () => '它手上有沒有今天的網頁內容？沒有打開網頁，能說網頁上「找不到」嗎？',
};

// 第二次以後分錯：說明網頁上的事實與該怎麼分（不寫讀者做過什麼）
const EXPLAIN = {
  a1: {
    notfound: '<strong>不用寫找不到。</strong>它附的那一句，網頁上「Summary（總覽）」那一段就有，一字不差。這一題要選「收下並寫日期」。',
    skip: '<strong>這一題可以收下。</strong>它附的那一句網頁上就有，數字也一樣；「這份先不用」留給沒有今天的根據的時候。這一題要選「收下並寫日期」。',
  },
  a2: {
    keep: '<strong>這一題沒有東西可以收。</strong>它寫的是找不到，網頁上也沒有寫以前就有人證明過幾筆。不要拿這一頁 12 月 23 日的 9,346 筆補上去，那是別天的數字。這一題要選「照寫找不到」。',
    skip: '<strong>不用整份丟掉。</strong>它照實說了找不到，網頁上也沒有這個數字，這一題就選「照寫找不到」。其他題有原句的照樣可以用。',
  },
  a3: {
    notfound: '<strong>找得到。</strong>「還在核對」那一句整句搜不到，是因為數字變了：網頁現在寫 24,703，回覆寫 24,690。拿掉數字再搜，同一句話就在網頁上。這一題要選「收下並寫日期」。',
    skip: '<strong>不用丟掉。</strong>數字差一點，是因為網站一直在更新（網頁現在寫 24,703，回覆寫 24,690）。同一句話在網頁上找得到，這一題要選「收下並寫日期」。',
  },
  a4: {
    notfound: '<strong>找得到。</strong>總數那一句網頁上就有，一字不差；它列的五題都在「Open problems solved（確認解開）」那一段。這一題要選「收下並寫日期」。',
    skip: '<strong>這一題可以收下。</strong>總數那一句網頁上就有，它列的五題都在確認解開那一段，不在還在核對那一段。這一題要選「收下並寫日期」。',
  },
  b: {
    keep: '<strong>沒有東西可以收。</strong>它打不開網頁，手上沒有今天的內容，也沒有原句可以核對。這一份要選「這份先不用」。',
    notfound: '<strong>還不能寫找不到。</strong>「找不到」是打開網頁找過卻沒有；它根本沒打開。這一份要選「這份先不用」，換一個能打開網頁的 AI，或晚一點再請它讀一次。',
  },
};

const CSS = `
.cq { display: grid; gap: .9rem; }
.cq-muted { margin: 0; font-size: .92rem; color: var(--ac-fg-muted); }
.cq .ac-btn, .cq .ac-btn.ac-btn--sm, .cq .ac-choice .ac-choice__btn { min-height: 44px; }
.cq-now { margin: -.4rem 0 0; font-size: .95rem; }
.cq-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .7rem .8rem; display: grid; gap: .5rem; background: var(--ac-bg); min-width: 0; }
.cq-card h4 { margin: 0; font-size: .95rem; color: var(--ac-fg-muted); font-weight: 700; }
.cq-card p { margin: 0; }
.cq-kv { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: .3rem .7rem; margin: 0; }
.cq-kv dt { color: var(--ac-fg-muted); font-size: .9rem; }
.cq-kv dd { margin: 0; overflow-wrap: anywhere; min-width: 0; }
.cq-q { display: grid; gap: .35rem; }
.cq-qrow { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem .6rem; }
.cq-qrow code { overflow-wrap: anywhere; white-space: normal; }
.cq-search { display: grid; gap: .45rem; }
.cq-search label { font-size: .92rem; font-weight: 700; }
.cq-search input { width: 100%; box-sizing: border-box; min-height: 44px; padding: .4rem .6rem; font: inherit; color: var(--ac-fg); background: var(--ac-bg);
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); }
.cq-search input:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); border-color: var(--ac-accent); }
.cq-tools { display: flex; flex-wrap: wrap; gap: .5rem; }
.cq-page { border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); padding: .7rem .8rem; display: grid; gap: .55rem; background: var(--ac-surface); min-width: 0; }
.cq-page-head { font-size: .9rem; color: var(--ac-fg-muted); }
.cq-sec { display: grid; gap: .3rem; }
.cq-sec h5 { margin: .2rem 0 0; font-size: 1rem; }
.cq-line { padding: .35rem .55rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); overflow-wrap: anywhere; line-height: 1.5; }
.cq-line.is-hit { border-color: var(--ac-mark); border-style: dashed; background: var(--ac-mark-soft); }
.cq-line small { display: block; color: var(--ac-fg-muted); font-size: .85rem; }
.cq-page mark { background: var(--ac-warn-soft); color: inherit; outline: 1px solid var(--ac-warn); border-radius: 2px; }
.cq-result { margin: 0; min-height: 1.4em; }
.cq-result p { margin: 0; }
.cq-result ul { margin: .3rem 0 0; padding-inline-start: 1.2rem; }
.cq-decide { border-top: 1px solid var(--ac-border); padding-top: .7rem; display: grid; gap: .5rem; }
.cq-decide p { margin: 0; }
.cq-bins { display: grid; grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr)); gap: .5rem; }
.cq-bin { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .5rem .6rem; background: var(--ac-bg); }
.cq-bin b { display: block; font-size: .9rem; }
.cq-bin span { color: var(--ac-fg-muted); font-size: .92rem; }
.cq-score { margin: 0; font-weight: 700; }
`;

// ---- 比對：去掉空白、逗號與標點（全形半形一樣），不分大小寫；dropDigits 時連數字也拿掉 ----
const DROP = /[\s,.;:!?'"()\-\u2010-\u2015\u2018-\u201f\u3000-\u303f\uff01-\uff0f\uff1a-\uff20]/;
function canon(text, dropDigits = false) {
  let c = '';
  const map = [];
  for (let i = 0; i < text.length; i++) {
    for (const x of text[i].normalize('NFKC').toLowerCase()) {
      if (DROP.test(x) || (dropDigits && /\d/.test(x))) continue;
      c += x;
      map.push(i);
    }
  }
  return { c, map };
}
// 回傳在原文中的 [start, end)，找不到是 null
function find(text, qc, qHasDigit) {
  let r = canon(text);
  let at = r.c.indexOf(qc);
  if (at < 0 && !qHasDigit) { r = canon(text, true); at = r.c.indexOf(qc); }
  if (at < 0) return null;
  return [r.map[at], r.map[at + qc.length - 1] + 1];
}
const nums = (s) => s.match(/\d[\d,]*\d|\d/g) || [];

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [a[i], a[k]] = [a[k], a[i]];
  }
  return a;
}

export function mount(el, ctx) {
  const { h, choiceGroup, note, escapeHtml } = ctx.lib;
  ctx.css(CSS);
  const esc = escapeHtml;

  const blankEv = () => ({ searches: [], seen: [], wrong: 0 });
  const store = ctx.persist('state', {
    default: { decided: {}, ev: {} },
    validate: (v) => v && v.decided && typeof v.decided === 'object' && v.ev && typeof v.ev === 'object'
      && Object.values(v.decided).every((x) => DECISIONS.some((d) => d.id === x))
      && Object.values(v.ev).every((e) => e && Array.isArray(e.searches) && Array.isArray(e.seen) && Number.isInteger(e.wrong)),
    version: 2,
  });
  const saved = store.get();
  const decided = { ...saved.decided };
  const ev = {};
  for (const it of ITEMS) ev[it.id] = saved.ev[it.id] ? { ...blankEv(), ...saved.ev[it.id] } : blankEv();
  const typed = {}; // 每一題搜尋框目前的字（只留在這次頁面上）
  const order = shuffle(DECISIONS);
  let cur = 'a1';
  const save = () => store.set({ decided: { ...decided }, ev: JSON.parse(JSON.stringify(ev)) });

  // ---- 由狀態算出來的東西 ----
  const seen = (it, lineId) => ev[it.id].seen.includes(lineId);
  const needs = (it) => {
    if (it.noPage) return [];
    if (it.words) return [{ label: '在網頁上搜一次', done: ev[it.id].searches.length > 0 }];
    const list = it.quotes.filter((q) => !q.listed).map((q) => ({ label: q.label, done: seen(it, q.line) }));
    if (it.listed) list.push({ label: '它列的題目（任挑一題）', done: it.listed.some((id) => seen(it, id)) });
    return list;
  };
  const complete = (it) => needs(it).every((n) => n.done);
  const status = (it) => {
    const d = decided[it.id];
    if (!d) return null;
    if (d !== it.key) return 'wrong';
    return complete(it) ? 'right' : 'pending';
  };
  const badge = (it) => ({ right: '✓', pending: '…', wrong: '✗' })[status(it)] ?? null;

  const describeQuote = (q) => {
    const ln = LINES[q.line];
    if (q.text === ln.en) return `${q.label}在網頁上找到了，和它附的一字不差`;
    return `${q.label}在網頁上找到了，數字從 ${nums(q.text).join('、')} 變成 ${nums(ln.en).join('、')}`;
  };
  const evidence = (it) => {
    const e = ev[it.id];
    if (it.words) {
      if (!e.searches.length) return '你在這一題還沒有搜過';
      return `你搜過：${e.searches.map((s) => `「${esc(s.q)}」${s.n ? `找到 ${s.n} 處` : '沒有找到'}`).join('；')}`;
    }
    const parts = it.quotes.filter((q) => !q.listed).map((q) => (seen(it, q.line) ? describeQuote(q) : `${q.label}你還沒搜到`));
    if (it.listed) {
      const got = it.listed.filter((id) => seen(it, id)).map((id) => LINES[id].en);
      parts.push(got.length ? `你搜的 ${got.join('、')} 列在「Open problems solved（確認解開）」那一段，不在「還在核對」那一段` : '它列的題目你還沒搜過');
    }
    return parts.map(esc).join('；');
  };
  // 重畫按鈕組時，讓原本在按鈕上的鍵盤焦點留在同一個位置
  const keepFocus = (groupEl, fn) => {
    const btns = () => [...groupEl.querySelectorAll('button')];
    const i = btns().indexOf(document.activeElement);
    fn();
    if (i >= 0) btns()[i]?.focus();
  };

  function feedback(it) {
    const d = decided[it.id];
    if (!d) return null;
    const st = status(it);
    if (st === 'wrong') {
      return ev[it.id].wrong <= 1
        ? { tone: 'warn', html: `<strong>還不對。</strong>${HINT[it.id](complete(it))}` }
        : { tone: 'warn', html: EXPLAIN[it.id][d] };
    }
    if (st === 'pending') {
      return { tone: 'info', html: `<strong>方向對，但還差一步。</strong>${evidence(it)}。把還沒搜到的搜一次，這一題才算核對完，分頁上的「…」會變成 ✓。` };
    }
    const ev0 = evidence(it);
    const html = {
      a1: `<strong>對。</strong>${ev0}。跟這一頁 12 月 23 日的 35,800 筆不一樣，是因為網站一直在更新；引用時寫上今天的日期。`,
      a2: `<strong>對。</strong>${ev0}。網頁上三段都沒有寫以前就有人證明過幾筆，照寫「找不到」；不要拿這一頁 12 月 23 日的 9,346 筆補上去，那是別天的數字。`,
      a3: `<strong>對。</strong>${ev0}。它上午讀、你下午看，網站一直在更新，同一句話、數字很接近就正常。引用時寫上日期。`,
      a4: `<strong>對。</strong>${ev0}。跟這一頁 12 月 23 日的 3,921 不一樣，引用時寫日期。`,
      b: '<strong>對。</strong>它照實說打不開，這很好；但這樣就沒有今天的根據。換一個能打開網頁的 AI，或晚一點再請它讀一次。',
    }[it.id];
    return { tone: 'ok', html };
  }

  // ---- 版面 ----
  const intro = h('p', { class: 'cq-muted' },
    '下面的回覆、網頁和數字，都是我們為了練習寫的示意內容，不是哪個 AI 真的回過的，也不是網站的數字。回覆是它今天上午讀網頁寫的；網頁是你今天下午打開的。每一題都照同樣的做法看：拿它附的原句到網頁上搜，看找不找得到、在哪一段、數字一不一樣，再決定怎麼處理。');
  const tabItems = () => ITEMS.map((it) => ({ id: it.id, label: it.name, badge: badge(it) }));
  const tabs = choiceGroup(tabItems(), {
    label: '選一個回答', value: cur, variant: 'seg', onChange: (id) => { if (id) { cur = id; renderItem(); refresh(); } },
  });
  const now = h('p', { class: 'cq-now', 'aria-live': 'polite' });
  const body = h('div', {});
  const bins = h('div', { class: 'cq-bins' });
  const score = h('p', { class: 'cq-score', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    for (const k of Object.keys(decided)) delete decided[k];
    for (const it of ITEMS) ev[it.id] = blankEv();
    for (const k of Object.keys(typed)) delete typed[k];
    store.reset();
    cur = 'a1';
    tabs.set('a1');
    renderItem();
    refresh();
  } }, '全部重來');
  const sum = h('div', { class: 'cq-card' }, h('h4', {}, '你的分類'), bins, score, h('div', {}, reset));
  const restored = store.restored && Object.keys(decided).length
    ? h('p', { class: 'cq-muted' }, '接續你上次在這個瀏覽器裡的搜尋與分類；按最下面的「全部重來」可以從頭來。') : null;
  el.append(h('div', { class: 'cq' }, intro, restored, tabs.el, now, body, sum));

  let paintItem = () => {};

  function refresh() {
    keepFocus(tabs.el, () => tabs.setItems(tabItems()));
    const it = ITEMS.find((x) => x.id === cur);
    const d = decided[it.id];
    const n = needs(it);
    const prog = it.noPage ? '這一份沒有網頁可以搜' : `該核對的 ${n.length} 項，做完 ${n.filter((x) => x.done).length} 項`;
    const mark = { right: it.noPage ? '（✓ 分對）' : '（✓ 分對，也核對完了）', pending: '（方向對，還差一步）', wrong: '（還不對）' }[status(it)] || '';
    now.textContent = `正在看${it.noPage ? '另一份回覆' : `回覆裡的${it.name}`}：${prog}；${d ? `你分成「${LABEL[d]}」${mark}` : '還沒分類'}。`;
    paintItem();
    renderSummary();
  }

  function renderItem() {
    const it = ITEMS.find((x) => x.id === cur);
    const e = ev[it.id];
    const st = (typed[it.id] ||= { q: it.quotes[0]?.text || (it.words ? it.words[0] : ''), last: null });

    const rows = [['問的是', it.ask], ['它的回答', it.answer]];
    if (it.old) rows.push(['這一頁 12 月 23 日', it.old]);
    const card = h('div', { class: 'cq-card' },
      h('h4', {}, it.noPage ? '另一份回覆（示意）' : `回覆裡的${it.name}（示意）`),
      h('dl', { class: 'cq-kv' }, ...rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])));

    const input = h('input', { type: 'search', value: st.q, id: `cq-in-${it.id}`, autocomplete: 'off', spellcheck: 'false' });
    input.addEventListener('input', () => { st.q = input.value; });
    const result = h('div', { class: 'cq-result', 'aria-live': 'polite' });
    const pageBox = h('div', { class: 'cq-page', role: 'region', 'aria-label': PAGE.title });

    if (it.quotes.length || it.words) {
      const list = it.quotes.length ? it.quotes.map((q) => q.text) : it.words;
      card.append(h('div', { class: 'cq-q' },
        h('p', { class: 'cq-muted' }, it.quotes.length ? '它附的原句（英文照抄）：' : '它說搜過的字：'),
        ...list.map((q) => h('div', { class: 'cq-qrow' }, h('code', {}, q),
          h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { input.value = q; doSearch(); input.focus(); } }, '放進搜尋框並搜尋'))),
        it.tip ? h('p', { class: 'cq-muted' }, it.tip) : null));
    } else {
      card.append(h('p', { class: 'cq-muted' }, '這一份沒有原句，也沒有網頁內容可以核對。'));
    }

    // 算出這次搜尋碰到的每一行；st.last 保留最後一次按下搜尋時的字與結果
    function search(q) {
      const { c: qc } = canon(q);
      const hasDigit = /\d/.test(qc);
      const qDigits = qc.match(/\d+/g) || [];
      const hits = [];
      const marks = new Map(); // key → [start, end]
      if (!qc) return { qc, hits, marks, hasDigit };
      for (const sec of PAGE.sections) {
        const mh = find(sec.head, qc, hasDigit);
        if (mh) { hits.push({ kind: 'head', sec }); marks.set(`h:${sec.id}`, mh); }
        for (const ln of sec.lines) {
          const me = find(ln.en, qc, hasDigit);
          const mz = find(ln.zh, qc, hasDigit);
          if (!me && !mz) continue;
          if (me) marks.set(`e:${ln.id}`, me);
          if (mz) marks.set(`z:${ln.id}`, mz);
          // 題目名稱那幾行：搜尋字裡要有那一題的號碼，才算「搜到這一題」
          hits.push({ kind: 'line', sec, ln, counted: !ln.num || qDigits.includes(ln.num) });
        }
      }
      return { qc, hits, marks, hasDigit };
    }

    function doSearch() {
      st.q = input.value;
      const r = search(st.q);
      st.last = { q: st.q.trim(), ...r };
      if (r.qc) {
        const s = e.searches.filter((x) => x.q !== st.last.q);
        s.push({ q: st.last.q, n: r.hits.length });
        e.searches = s.slice(-4);
        for (const hit of r.hits) if (hit.kind === 'line' && hit.counted && !e.seen.includes(hit.ln.id)) e.seen.push(hit.ln.id);
        save();
      }
      refresh();
    }

    const withMark = (text, m) => (m
      ? `${esc(text.slice(0, m[0]))}<mark>${esc(text.slice(m[0], m[1]))}</mark>${esc(text.slice(m[1]))}`
      : esc(text));

    function paintPage() {
      const last = st.last;
      const marks = last?.marks || new Map();
      const hitIds = new Set((last?.hits || []).filter((x) => x.kind === 'line').map((x) => x.ln.id));
      const secs = PAGE.sections.map((sec) => {
        const h5 = h('h5', {});
        h5.innerHTML = withMark(sec.head, marks.get(`h:${sec.id}`));
        return h('div', { class: 'cq-sec' }, h5, ...sec.lines.map((ln) => {
          const line = h('div', { class: `cq-line${hitIds.has(ln.id) ? ' is-hit' : ''}` });
          line.innerHTML = `${withMark(ln.en, marks.get(`e:${ln.id}`))}<small>${withMark(ln.zh, marks.get(`z:${ln.id}`))}</small>`;
          return line;
        }));
      });
      pageBox.replaceChildren(h('div', { class: 'cq-page-head' }, PAGE.title), ...secs);

      if (!last) { result.replaceChildren(h('p', { class: 'cq-muted' }, '按「搜尋」，結果會標在下面的網頁上。英文、中文對照和段落標題都搜得到。')); return; }
      if (!last.qc) { result.replaceChildren(h('p', {}, '搜尋框是空的（或只有標點），先放幾個字進去再按「搜尋」。')); return; }
      const shown = `搜「${last.q}」：`;
      if (!last.hits.length) {
        const canStrip = last.hasDigit && canon(last.q, true).c;
        result.replaceChildren(
          h('p', {}, h('strong', {}, `${shown}這一頁上沒有找到。`)),
          h('p', {}, canStrip
            ? '這幾個字裡有數字。網站一直在更新，數字可能變了；按「拿掉數字再搜」，只搜文字再試一次。'
            : last.hasDigit
              ? '網站一直在更新，數字可能變了；改搜那一句裡的文字試試。'
              : '可以換短一點、或換別的字再搜一次。'));
        return;
      }
      const lis = last.hits.map((hit) => {
        if (hit.kind === 'head') return h('li', {}, `「${hit.sec.head}」這個段落標題。`);
        const { ln, sec } = hit;
        let extra = '';
        const q = it.quotes.find((x) => x.line === ln.id);
        if (q && hit.counted) {
          extra = q.text === ln.en
            ? '和它附的原句一字不差。'
            : `和它附的原句是同一句，數字不一樣：回覆寫 ${nums(q.text).join('、')}，網頁現在寫 ${nums(ln.en).join('、')}。`;
        }
        return h('li', {}, `在「${sec.head}」那一段：${ln.en}（${ln.zh}）${extra}`);
      });
      const MAX = 4;
      const more = lis.length > MAX ? h('p', { class: 'cq-muted' }, `還有 ${lis.length - MAX} 處，都標在下面的網頁上。`) : null;
      result.replaceChildren(...[h('p', {}, h('strong', {}, `${shown}找到 ${last.hits.length} 處，標在下面的網頁上：`)), h('ul', {}, ...lis.slice(0, MAX)), more].filter(Boolean));
    }

    const searchBox = it.noPage ? null : h('div', { class: 'cq-search' },
      h('label', { for: `cq-in-${it.id}` }, '在網頁上搜尋（英文、中文都可以，也可以自己改搜尋的字）'),
      input,
      h('div', { class: 'cq-tools' },
        h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: doSearch }, '搜尋'),
        h('button', { type: 'button', class: 'ac-btn', onclick: () => { input.value = input.value.replace(/[\d,，]+/g, ' ').replace(/\s+/g, ' ').trim(); doSearch(); input.focus(); } }, '拿掉數字再搜')),
      result);
    input.addEventListener('keydown', (ev2) => { if (ev2.key === 'Enter') { ev2.preventDefault(); doSearch(); } });

    // 決定
    const fb = note({ tone: 'info' });
    const ask = h('p', {});
    const group = choiceGroup(order.map((d) => ({ ...d })), {
      label: `${it.name}怎麼處理`, value: decided[it.id] ?? null,
      onChange: (id) => {
        if (!id) return;
        decided[it.id] = id;
        if (id !== it.key) e.wrong += 1;
        save();
        refresh();
      },
    });
    const ready = () => it.noPage || e.searches.length > 0 || decided[it.id];
    const paintDecide = () => {
      const ok = ready();
      ask.textContent = ok ? `${it.noPage ? '這一份' : `這一題（${it.name}）`}怎麼處理？` : '先在網頁上搜過一次，再決定怎麼處理。';
      keepFocus(group.el, () => {
        group.setItems(order.map((d) => ({ ...d, disabled: !ok })));
        group.set(decided[it.id] ?? null);
      });
      const f = feedback(it);
      if (f) fb.say(f.html, f.tone);
      else fb.say(ok ? '三個選項都可以選；選錯了先給提示，可以再換。' : '搜過之後，三個選項才會亮起來。', 'info');
    };
    const decide = h('div', { class: 'cq-decide' }, ask, group.el, fb);

    body.replaceChildren(h('div', { style: 'display:grid;gap:.7rem' }, card, searchBox, it.noPage ? null : pageBox, decide));
    paintItem = () => { if (!it.noPage) paintPage(); paintDecide(); };
  }

  function renderSummary() {
    bins.replaceChildren(...DECISIONS.map((d) => {
      const names = ITEMS.filter((it) => decided[it.id] === d.id).map((it) => `${it.name}${badge(it) ? ` ${badge(it)}` : ''}`);
      return h('div', { class: 'cq-bin' }, h('b', {}, d.label), h('span', {}, names.length ? names.join('、') : '（還沒有）'));
    }));
    const count = (s) => ITEMS.filter((it) => status(it) === s).length;
    const done = ITEMS.filter((it) => decided[it.id]).length;
    const right = count('right');
    const pending = count('pending');
    const wrong = count('wrong');
    const parts = [`分對而且核對完 ${right} 個`];
    if (pending) parts.push(`方向對、還差一步 ${pending} 個（標 …）`);
    if (wrong) parts.push(`還不對 ${wrong} 個（標 ✗）`);
    if (!done) score.textContent = `5 個都還沒分類。先選上面一個回答，搜過再分。`;
    else if (right === ITEMS.length) score.textContent = '5 個都分對也核對完了：三題收下並寫日期，一題照寫找不到，打不開網頁的那一份先不用。';
    else score.textContent = `已經分了 ${done} 個（共 5 個）：${parts.join('，')}。`;
  }

  renderItem();
  refresh();
}
