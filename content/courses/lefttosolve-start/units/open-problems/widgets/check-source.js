// 核對它給的「還沒解開」根據：四份示意回覆，各附一張示意網頁。
// 讀者自己在搜尋框打字，到今天的網頁裡找回覆照抄的那一句（比對時不算標點、空白與大小寫），
// 搜尋結果、標亮、逐字對照都由他打的字算出來；搜過之後再判斷這份回覆能不能收。
// 回覆一律照它當時讀到的版本老實照抄；不合格的兩份，是網頁在它讀過之後改了（我們故意放的示意），不是 AI 抄錯。
// 回覆與網頁都是練習用的示意內容（畫面上有寫明），不是哪個 AI 真的回過的；網頁也不存在。

const REPLIES = [
  {
    id: 'r1', name: '回覆一',
    topic: '相差 2 的質數',
    problem: '有沒有無限多對相差 2 的質數？像 3 和 5、11 和 13。',
    link: '示意網頁甲', quote: '到今天還沒有人證明相差 2 的質數有無限多對。', date: '2026-11-30',
    page: { updated: '2026-11-30', sections: [
      { topic: '相差 2 的質數', sentences: [
        '3 和 5、5 和 7、11 和 13，都是相差 2 的一對質數。',
        '越往後找，這樣的一對越少見，但電腦還是一直找得到。',
        '到今天，還沒有人證明：相差 2 的質數有無限多對。',
      ] },
    ] },
    key: [0, 2], answer: 'use', keyName: '網頁上寫著「還沒有人證明」的',
    miss: '把照抄的那一句整句放進搜尋框，就會看到它在網頁上、寫在哪一題底下。',
  },
  {
    id: 'r2', name: '回覆二',
    topic: '奇數寫成三個質數相加',
    problem: '每個大於 5 的奇數，是不是都能寫成三個質數相加？像 9＝3＋3＋3。',
    link: '示意網頁乙', quote: '這一題到今天還沒有人證明出來。', date: '2026-10-15',
    page: { updated: '2026-12-20', sections: [
      { topic: '奇數寫成三個質數相加', sentences: [
        '7＝2＋2＋3、9＝3＋3＋3、11＝3＋3＋5。',
        '這一題和哥德巴赫猜想很像，只是換成奇數和三個質數。',
        '這一題在 2013 年已經有人證明出來了。',
        '12 月 20 日更正：這一段之前寫錯了，已經改正。',
      ] },
    ] },
    key: [0, 2], answer: 'skip', keyName: '今天網頁上寫著「證明出來」的',
    miss: '整句搜不到時，只留其中幾個字再搜，例如「證明出來」，看今天的網頁上那一句怎麼寫。',
  },
  {
    id: 'r3', name: '回覆三',
    topic: '相鄰兩個自己乘自己的數之間',
    problem: '把 1、4、9、16 這些自己乘自己得到的數排好，相鄰兩個之間，是不是都找得到一個質數？',
    link: '示意網頁丙', quote: '到今天還沒有人證明每一段都找得到質數。', date: '2026-11-02',
    page: { updated: '2026-12-18', sections: [
      { topic: '相鄰兩個自己乘自己的數之間', sentences: [
        '1 和 4 之間有 2、3；4 和 9 之間有 5、7。',
        '電腦試到很大的數，每一段都找得到質數。',
        '有很多人在研究這件事。',
        '12 月 18 日改寫了這一段。',
      ] },
    ] },
    key: [0, 1], answer: 'swap', keyName: '今天網頁上寫著「每一段都找得到」的',
    miss: '整句搜不到時，只留其中幾個字再搜，例如「每一段都找得到」，看今天的網頁上那一句說的是什麼。',
  },
  {
    id: 'r4', name: '回覆四',
    topic: '每一位都是 1 的質數',
    problem: '有沒有無限多個質數，每一位數字都是 1？像 11。',
    link: '示意網頁丁', quote: '這種質數有沒有無限多個，到今天還沒有人證明', date: '2026-12-10',
    page: { updated: '2026-12-10', sections: [
      { topic: '每一位都是 1 的質數', sentences: [
        '11 是質數；111＝3×37 不是，1111＝11×101 也不是。',
        '電腦找到的這種質數只有幾個，而且一個比一個大得多。',
        '這種質數有沒有無限多個，到今天還沒有人證明。',
      ] },
    ] },
    key: [0, 2], answer: 'use', keyName: '網頁上寫著「還沒有人證明」的',
    miss: '把照抄的那一句整句放進搜尋框，就會看到它在網頁上、寫在哪一題底下。',
  },
];

const DECISIONS = [
  { id: 'use', label: '採用這一題' },
  { id: 'swap', label: '請它換個來源' },
  { id: 'skip', label: '先不採用這題' },
];

// 依判斷給的說明（搜尋做得夠不夠，另外由目前的狀態補一句）
const FEEDBACK = {
  r1: {
    use: '<strong>對。</strong>照抄的那一句在今天的網頁上找得到，只差逗號和冒號，不算標點就一字不差；寫在「相差 2 的質數」底下，就是回覆講的那一題，更新日期也和它讀的一樣。根據看得到，可以採用。',
    swap: '<strong>不用換。</strong>照抄的那一句在今天的網頁上找得到，只差標點；寫在同一題底下，說的就是這一題還沒有人證明。根據已經看得到了。',
    skip: '<strong>這一份可以採用。</strong>那一句今天還找得到、說的也是這一題。「先不採用」留給根據不成立的時候。',
  },
  r2: {
    use: '<strong>不能採用。</strong>它照抄的是 10 月 15 日那一版；今天的網頁 12 月 20 日更正過，那一句搜不到了。縮短再搜，找到的是「這一題在 2013 年已經有人證明出來了。」：網頁現在說的剛好相反。',
    swap: '<strong>換來源也沒用。</strong>今天的網頁不是沒寫，而是寫著「這一題在 2013 年已經有人證明出來了。」，還註明之前寫錯了。這一題不是沒人解開的題目，換一個來源去找「還沒解開」，只是在找自己想聽的話。先不採用這一題，請它換一題。',
    skip: '<strong>對。</strong>它老實照抄了 10 月 15 日那一版，可是網頁 12 月 20 日更正了：那一句搜不到，縮短再搜，今天寫的是「這一題在 2013 年已經有人證明出來了。」。已經有人證明，這一題就先不採用，請它換一題。（網頁改過是我們故意放的不合格示意。）',
  },
  r3: {
    use: '<strong>先別採用。</strong>它照抄的是 11 月 2 日那一版；網頁 12 月 18 日改寫過，那一句今天搜不到了。縮短再搜，找到的是「電腦試到很大的數，每一段都找得到質數。」：那是試了都對，不是還沒有人證明。',
    swap: '<strong>對。</strong>它老實照抄了 11 月 2 日那一版，可是網頁 12 月 18 日改寫了：今天只寫電腦試到很大的數都找得到、有很多人在研究，沒有寫還沒解開。這一題現在的狀態，這個網頁看不出來，請它換一個來源。（網頁改過是我們故意放的不合格示意。）',
    skip: '<strong>還早。</strong>今天的網頁沒有說這一題已經解開，只是不再寫還沒解開。先請它換一個來源，換過還是沒有再決定不採用。',
  },
  r4: {
    use: '<strong>對。</strong>照抄的那一句只少了最後的句號，不算標點就一字不差；寫在「每一位都是 1 的質數」底下，更新日期也和它讀的一樣，說的就是這一題還沒有人證明。可以採用。',
    swap: '<strong>不用換。</strong>那一句今天還找得到，只差一個句號；寫在同一題底下，說的就是還沒有人證明。根據已經看得到了。',
    skip: '<strong>這一份可以採用。</strong>那一句今天還找得到、說的也是這一題。「先不採用」留給根據不成立的時候。',
  },
};

const CSS = `
.ck { display: grid; gap: .9rem; min-width: 0; }
.ck-muted { margin: 0; font-size: .92rem; color: var(--ac-fg-muted); }
.ck .ac-btn, .ck .ac-choice__btn { min-height: 44px; }
.ck-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .7rem .8rem; display: grid; gap: .5rem; background: var(--ac-bg); min-width: 0; }
.ck-card h4 { margin: 0; font-size: .95rem; color: var(--ac-fg-muted); font-weight: 700; }
.ck-card p { margin: 0; }
.ck-kv { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: .3rem .7rem; margin: 0; }
.ck-kv dt { color: var(--ac-fg-muted); font-size: .9rem; }
.ck-kv dd { margin: 0; overflow-wrap: anywhere; min-width: 0; }
.ck-quote { font-weight: 700; }
.ck-search { display: grid; gap: .45rem; min-width: 0; }
.ck-search label { font-size: .92rem; font-weight: 700; }
.ck-search input { width: 100%; box-sizing: border-box; min-height: 44px; padding: .4rem .6rem; font: inherit; color: var(--ac-fg); background: var(--ac-bg);
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); }
.ck-search input:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); border-color: var(--ac-accent); }
.ck-tools { display: flex; flex-wrap: wrap; gap: .5rem; }
.ck-result { display: grid; gap: .45rem; min-width: 0; }
.ck-result p { margin: 0; }
.ck-hit { border-inline-start: 3px solid var(--ac-mark); padding: .2rem 0 .2rem .6rem; display: grid; gap: .25rem; min-width: 0; }
.ck-hit .ck-where { font-size: .9rem; color: var(--ac-fg-muted); }
.ck-cmp-row { display: grid; gap: .1rem; }
.ck-cmp-row > span:first-child { font-size: .85rem; color: var(--ac-fg-muted); }
.ck-cmp-row > span:last-child { overflow-wrap: anywhere; line-height: 1.6; }
.ck del, .ck ins { text-decoration: none; border-radius: 3px; padding: 0 1px; }
.ck del { background: var(--ac-danger-soft); outline: 1px solid var(--ac-danger); }
.ck ins { background: var(--ac-warn-soft); outline: 1px solid var(--ac-warn); }
.ck mark { background: var(--ac-mark-soft); color: inherit; outline: 1px solid var(--ac-mark); border-radius: 2px; }
.ck-page { border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); padding: .7rem .8rem; display: grid; gap: .55rem; background: var(--ac-surface); min-width: 0; }
.ck-page-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .3rem .8rem; font-size: .9rem; color: var(--ac-fg-muted); }
.ck-sec { display: grid; gap: .3rem; }
.ck-sec h5 { margin: .2rem 0 0; font-size: 1rem; }
.ck-line { padding: .35rem .55rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); overflow-wrap: anywhere; line-height: 1.5; }
.ck-line.is-hit { border-color: var(--ac-mark); border-style: dashed; }
.ck-decide { border-top: 1px solid var(--ac-border); padding-top: .7rem; display: grid; gap: .5rem; }
.ck-decide p { margin: 0; }
.ck-bins { display: grid; grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr)); gap: .5rem; }
.ck-bin { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .5rem .6rem; background: var(--ac-bg); }
.ck-bin b { display: block; font-size: .9rem; }
.ck-bin span { color: var(--ac-fg-muted); font-size: .92rem; }
.ck-score { margin: 0; font-weight: 700; }
.ck-line-status { margin: 0; font-size: .92rem; font-weight: 700; }
`;

// 比對用：不算標點、符號、空白與大小寫；全形半形統一。回傳去掉之後的字，以及每個字在原句的位置。
const SKIP = /[\s\p{P}\p{S}]/u;
function normMap(s) {
  const chars = [];
  const at = [];
  [...s].forEach((c, i) => {
    const n = c.normalize('NFKC').toLowerCase();
    for (const x of n) if (!SKIP.test(x)) { chars.push(x); at.push(i); }
  });
  return { chars, at, text: chars.join('') };
}
const norm = (s) => normMap(s).text;

// 最長共同子序列：標出兩句（不算標點、空白）哪些字對不上，回傳原句每個字要不要標
function diff(a, b) {
  const A = normMap(a);
  const B = normMap(b);
  const n = A.chars.length;
  const m = B.chars.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    dp[i][j] = A.chars[i] === B.chars[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  }
  const offA = new Set();
  const offB = new Set();
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && A.chars[i] === B.chars[j]) { i++; j++; }
    else if (j >= m || (i < n && dp[i + 1][j] >= dp[i][j + 1])) { offA.add(A.at[i]); i++; }
    else { offB.add(B.at[j]); j++; }
  }
  return { offA, offB, missA: offA.size };
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [a[i], a[k]] = [a[k], a[i]];
  }
  return a;
}

export function mount(el, ctx) {
  const { h, choiceGroup, note } = ctx.lib;
  ctx.css(CSS);

  // decided：每份的判斷；found：搜到過關鍵那一句；peeked：判斷錯過、看過說明（之後改對算重答）
  const store = ctx.persist('decisions', {
    default: { decided: {}, found: {}, peeked: {} },
    validate: (v) => v && typeof v === 'object'
      && v.decided && typeof v.decided === 'object' && Object.values(v.decided).every((x) => DECISIONS.some((d) => d.id === x))
      && v.found && typeof v.found === 'object' && v.peeked && typeof v.peeked === 'object',
    version: 4,
  });
  const saved = store.get();
  const decided = { ...saved.decided };
  const found = { ...saved.found };
  const peeked = { ...saved.peeked };
  const save = () => store.set({ decided: { ...decided }, found: { ...found }, peeked: { ...peeked } });
  // 每份回覆這次打開頁面之後做過的事：搜了幾次、最後搜的字（重新載入就重算，限制和第一次一樣）
  const seen = {};
  // 一份回覆目前的狀態：none 還沒判斷／wrong 還不對／redo 看過說明之後的重答／pending 方向對還差一步／right 判斷對也搜到了
  const status = (r) => {
    const d = decided[r.id];
    if (!d) return 'none';
    if (d !== r.answer) return 'wrong';
    if (peeked[r.id]) return 'redo';
    return found[r.id] ? 'right' : 'pending';
  };
  const BADGE = { right: '✓', pending: '…', redo: '↺', wrong: '✗' };
  const STATUS_TEXT = {
    none: '還沒判斷',
    wrong: '還不對',
    redo: '看過說明之後的重答，不算數',
    pending: '方向對，還差一步',
    right: '判斷對了，也搜到關鍵那一句',
  };
  const count = (k) => REPLIES.filter((r) => status(r) === k).length;
  const overallText = () => {
    const parts = [
      ['right', '判斷對而且搜到關鍵那一句'], ['pending', '方向對、還差一步'], ['redo', '看過說明之後重答'], ['wrong', '還不對'], ['none', '還沒判斷'],
    ].filter(([k]) => count(k)).map(([k, t]) => `${t} ${count(k)} 份`);
    return `四份裡：${parts.join('、')}。`;
  };
  let overallEl = null;
  const order = shuffle(DECISIONS);
  let cur = 'r1';

  const intro = h('p', { class: 'ck-muted' },
    '下面四份回覆和網頁，都是我們為了練習寫的示意內容，不是哪個 AI 真的回過的，網頁也不存在。回覆是之前存下來的，每一份都照它當時讀到的版本老實照抄；網頁是你今天打開的，這段時間可能改過。其中有的網頁，是我們故意在它讀過之後改掉的不合格示意，只讀回覆看不出來，要到今天的網頁裡搜過才知道。每一份都自己在搜尋框打字，找回覆照抄的那一句，再判斷能不能收。');
  const badge = (r) => BADGE[status(r)] ?? null;
  const tabItems = () => REPLIES.map((r) => ({ id: r.id, label: r.name, badge: badge(r) }));
  const tabs = choiceGroup(tabItems(), {
    label: '選一份回覆', value: cur, onChange: (id) => { if (id) { cur = id; renderReply(); } },
  });
  const tabLine = h('p', { class: 'ck-line-status', 'aria-live': 'polite' });
  const body = h('div', {});
  const bins = h('div', { class: 'ck-bins' });
  const score = h('p', { class: 'ck-score', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    for (const o of [decided, found, peeked, seen]) for (const k of Object.keys(o)) delete o[k];
    store.reset();
    cur = 'r1';
    tabs.setItems(tabItems());
    tabs.set('r1');
    renderReply();
    renderSummary();
  } }, '全部重來');
  const sum = h('div', { class: 'ck-card' }, h('h4', {}, '你的判斷'), bins, score, h('div', {}, reset));
  el.append(h('div', { class: 'ck' }, intro, tabs.el, tabLine, body, sum));
  renderReply();
  renderSummary();

  function renderReply() {
    const r = REPLIES.find((x) => x.id === cur);
    const st = (seen[r.id] ||= { count: 0, q: '' });

    // 回覆本身：只有題目、連結、照抄的原文、日期，不替讀者下結論
    const card = h('div', { class: 'ck-card' },
      h('h4', {}, `${r.name}（示意）`),
      h('dl', { class: 'ck-kv' },
        ...[
          ['題目', `${r.topic}：${r.problem}`],
          ['連結', `${r.link}（練習用，不是真的網址）`],
          ['照抄的原文', h('span', { class: 'ck-quote' }, `「${r.quote}」`)],
          ['它讀的版本', `最後更新 ${r.date}`],
        ].flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])));

    // 搜尋框：結果在正下方
    const inputId = `ck-in-${r.id}-${Math.random().toString(36).slice(2, 7)}`;
    const input = h('input', { type: 'search', id: inputId, value: st.q, autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search' });
    const result = h('div', { class: 'ck-result', 'aria-live': 'polite' });
    const pageBox = h('div', { class: 'ck-page', role: 'region', 'aria-label': `${r.link}（示意）` });
    const search = h('div', { class: 'ck-search' },
      h('label', { for: inputId }, `在${r.link}裡搜尋（不算標點和空白）`),
      input,
      result,
      h('div', { class: 'ck-tools' },
        h('button', { type: 'button', class: 'ac-btn', onclick: () => { input.value = r.quote; onInput(); input.focus(); } }, '放入照抄的那一句'),
        h('button', { type: 'button', class: 'ac-btn', onclick: () => { input.value = ''; onInput(); input.focus(); } }, '清空')));

    function hitsFor(q) {
      const out = [];
      if (!q) return out;
      r.page.sections.forEach((sec, si) => sec.sentences.forEach((t, ti) => {
        if (norm(t).includes(q)) out.push({ si, ti, sec, t });
      }));
      return out;
    }

    // 把搜到的字在原句裡標出來（比對不算標點，所以用位置對照回原句）
    function markQuery(t, q) {
      const M = normMap(t);
      const k = M.text.indexOf(q);
      if (k < 0 || !q) return [t];
      const on = new Set(M.at.slice(k, k + q.length));
      const parts = [];
      let buf = '';
      let inMark = false;
      const flush = () => { if (buf) parts.push(inMark ? h('mark', {}, buf) : buf); buf = ''; };
      const first = M.at[k];
      const last = M.at[k + q.length - 1];
      [...t].forEach((c, i) => {
        const m = on.has(i) || (i > first && i < last);
        if (m !== inMark) { flush(); inMark = m; }
        buf += c;
      });
      flush();
      return parts;
    }
    const markDiff = (t, off, tag) => [...t].map((c, i) => (off.has(i) ? h(tag, {}, c) : c));

    function onInput() {
      st.q = input.value;
      const q = norm(st.q);
      if (q.length >= 2) {
        st.count += 1;
        const hits = hitsFor(q);
        if (!found[r.id] && hits.some((x) => x.si === r.key[0] && x.ti === r.key[1])) {
          found[r.id] = true;
          save();
          tabs.setItems(tabItems());
          renderSummary();
        }
      }
      paint();
      paintDecide();
      paintFeedback();
    }
    input.addEventListener('input', onInput);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });

    function paint() {
      const q = norm(st.q);
      const active = q.length >= 2;
      const hits = active ? hitsFor(q) : [];
      const hitSet = new Set(hits.map((x) => `${x.si}-${x.ti}`));

      // 搜尋結果
      if (!q) {
        result.replaceChildren(h('p', { class: 'ck-muted' }, '在上面打字，結果會出現在這裡，也會標在下面的網頁上。可以打照抄的整句，也可以只打其中幾個字。'));
      } else if (!active) {
        result.replaceChildren(h('p', {}, '再多打一兩個字。'));
      } else if (!hits.length) {
        const whole = q === norm(r.quote);
        result.replaceChildren(
          h('p', {}, h('strong', {}, `網頁上找不到「${st.q.trim().replace(/[。．.]+$/, "")}」。`)),
          h('p', {}, whole
            ? '照抄的整句在今天的網頁上搜不到。可能差了幾個字，也可能今天的網頁上根本沒有這一句（網頁可能在它讀過之後改了）：只留其中四五個字再搜一次，看網頁上那一句現在怎麼寫。'
            : '換幾個字再搜一次；都搜不到，就是網頁上真的沒有。'));
      } else {
        const rows = hits.map(({ sec, t }) => {
          const d = diff(r.quote, t);
          const same = norm(t) === norm(r.quote);
          const topicNote = sec.topic === r.topic
            ? `寫在「${sec.topic}」這一題底下，和回覆講的是同一題。`
            : `寫在「${sec.topic}」這一題底下；回覆講的是「${r.topic}」。`;
          const parts = [h('span', {}, ...markQuery(t, q)), h('span', { class: 'ck-where' }, topicNote)];
          if (same) {
            parts.push(h('span', {}, h('strong', {}, '和照抄的那一句一字不差'), t === r.quote ? '。' : '（不算標點）。'));
          } else {
            parts.push(
              h('span', {}, h('strong', {}, '和照抄的那一句不一樣'), `：照抄的那一句有 ${d.missA} 個字在這一句裡對不上（標出來的字）。`),
              h('div', { class: 'ck-cmp-row' }, h('span', {}, '回覆照抄的（它讀的版本）'), h('span', {}, ...markDiff(r.quote, d.offA, 'del'))),
              h('div', { class: 'ck-cmp-row' }, h('span', {}, '今天網頁上的這一句'), h('span', {}, ...markDiff(t, d.offB, 'ins'))));
          }
          return h('div', { class: 'ck-hit' }, ...parts);
        });
        result.replaceChildren(h('p', {}, h('strong', {}, `找到 ${hits.length} 句，已經標在下面的網頁上：`)), ...rows);
      }

      // 示意網頁
      const secs = r.page.sections.map((sec, si) => h('div', { class: 'ck-sec' },
        h('h5', {}, `題目：${sec.topic}`),
        ...sec.sentences.map((t, ti) => {
          const hit = hitSet.has(`${si}-${ti}`);
          return h('div', { class: `ck-line${hit ? ' is-hit' : ''}` }, ...(hit ? markQuery(t, q) : [t]));
        })));
      pageBox.replaceChildren(
        h('div', { class: 'ck-page-head' }, h('span', {}, `${r.link}（示意）`), h('span', {}, r.page.updated ? `你今天打開的版本，最後更新：${r.page.updated}` : '網頁上看不到更新日期')),
        ...secs);
    }

    // 判斷
    const fb = note({ tone: 'info' });
    const ask = h('p', {});
    overallEl = h('p', { class: 'ck-muted', 'aria-live': 'polite' });
    const group = choiceGroup(order.map((d) => ({ ...d })), {
      label: `${r.name}能不能收`, value: decided[r.id] ?? null,
      onChange: (id) => {
        if (!id) return;
        if (!st.count) {
          group.set(decided[r.id] ?? null);
          fb.say(decided[r.id]
            ? '<strong>要改判斷，先搜一次。</strong>這次打開頁面之後，你還沒在這張網頁上搜過，判斷沒有改。把照抄的那一句（或其中幾個字）打進上面的搜尋框，看網頁上有沒有、寫在哪一題底下，再判斷。'
            : '<strong>先搜一次。</strong>你還沒在這張網頁上搜過。把照抄的那一句（或其中幾個字）打進上面的搜尋框，看網頁上有沒有、寫在哪一題底下，再判斷。', 'warn');
          input.focus();
          return;
        }
        decided[r.id] = id;
        if (id !== r.answer) peeked[r.id] = true;
        save();
        paintFeedback();
        tabs.setItems(tabItems());
        renderSummary();
      },
    });
    const paintDecide = () => {
      ask.textContent = st.count
        ? `${r.name}能不能收？`
        : `${r.name}能不能收？先在上面的搜尋框搜過一次再判斷。`;
    };
    function paintFeedback() {
      const d = decided[r.id];
      if (!d) {
        fb.say(st.count ? '搜過了。看清楚找到的句子寫在哪一題底下、說的是什麼，再選一個。選錯了會說明原因，可以再換。' : '三個選項都可以選，但要先搜過一次。', 'info');
        return;
      }
      const s = status(r);
      let text;
      let tone;
      if (s === 'wrong') {
        text = FEEDBACK[r.id][d];
        if (!found[r.id]) text += `<br>你目前的搜尋還沒找到關鍵的那一句。${r.miss}`;
        tone = 'warn';
      } else if (s === 'pending') {
        text = `<strong>方向對，還差一步：</strong>先搜到${r.keyName}那一句，看它寫在哪一題底下、說的是什麼，這一份才算核對完，分頁上的「…」才會變成 ✓。`;
        tone = 'warn';
      } else if (s === 'redo') {
        text = `<strong>這是看過說明之後的重答，不算數</strong>，分頁上標「↺」，不給 ✓。判斷本身沒錯：${FEEDBACK[r.id][d].replace(/^<strong>對。<\/strong>/, '')}`;
        if (!found[r.id]) text += `<br>你目前的搜尋還沒找到關鍵的那一句。${r.miss}`;
        text += '<br>想重新算分，按最下面的「全部重來」。';
        tone = 'info';
      } else {
        text = FEEDBACK[r.id][d];
        tone = 'ok';
      }
      if (!st.count) text += '<br>這是你之前的判斷。要改判斷，先在上面的搜尋框搜過一次。';
      fb.say(text, tone);
    }
    const decide = h('div', { class: 'ck-decide' }, ask, group.el, overallEl, fb);

    body.replaceChildren(h('div', { style: 'display:grid;gap:.7rem' }, card, search, pageBox, decide));
    paint();
    paintDecide();
    paintFeedback();
    renderSummary();
  }

  function renderSummary() {
    const curR = REPLIES.find((x) => x.id === cur);
    tabLine.textContent = `正在看${curR.name}：${STATUS_TEXT[status(curR)]}。${overallText()}`;
    if (overallEl) overallEl.textContent = `整體：${overallText()}`;
    bins.replaceChildren(...DECISIONS.map((d) => {
      const names = REPLIES.filter((r) => decided[r.id] === d.id).map((r) => `${r.name}${badge(r) ? ` ${badge(r)}` : ''}`);
      return h('div', { class: 'ck-bin' }, h('b', {}, d.label), h('span', {}, names.length ? names.join('、') : '（還沒有）'));
    }));
    const total = REPLIES.length;
    const done = total - count('none');
    const right = count('right');
    const tips = [];
    if (count('pending')) tips.push('標「…」的，先搜到關鍵那一句');
    if (count('wrong')) tips.push('標「✗」的，再搜一次看說明');
    if (count('redo')) tips.push('標「↺」的是看過說明之後的重答，不算數；想重新算分就按「全部重來」');
    const tipText = tips.length ? `${tips.join('；')}。` : '';
    score.textContent = done === 0
      ? `還沒有判斷任何一份。${total} 份都要先搜過再判斷。`
      : done < total
        ? `已經判斷 ${done} 份，還有 ${total - done} 份。${overallText()}${tipText}`
        : right === total
          ? `${total} 份都判斷對了：兩份採用，一份請它換個來源，一份先不採用這題。照抄的句子要在今天的網頁上找得到、寫在同一題底下、說的是還沒解開，才採用。`
          : `${total} 份都判斷了。${overallText()}${tipText}`;
  }
}
