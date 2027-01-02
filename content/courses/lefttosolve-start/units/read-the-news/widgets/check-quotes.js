// 核對它附的原句：一份示意回覆（四題的回答）＋一份「打不開網頁」的回覆。
// 讀者在示意網頁上自己搜尋原句（可以改搜尋的字、拿掉數字再搜），看找到幾處、在哪一段、數字一不一樣，
// 再把每一個回答分成「收下並寫日期／照寫找不到／這份先不用」，下方的分類結果跟著更新。
// 回覆、網頁與數字都是練習用的示意內容（畫面上有寫明），不是哪個 AI 真的回過的，也不是網站的數字。

const PAGE = {
  title: '結果清單（示意網頁，今天下午打開）',
  sections: [
    { id: 'sum', head: 'Summary（總覽）', lines: [
      { en: '35,812 entries are steps inside a larger problem, and 82 are practice problems.', zh: '35,812 筆是一題裡的一個步驟，82 筆是練習用的題目。' },
      { en: '24,703 entries are still being checked.', zh: '24,703 筆還在核對。' },
      { en: '4,911 entries had a mis-stated problem.', zh: '4,911 筆的題目寫錯。' },
      { en: '3,958 open problems are confirmed solved.', zh: '3,958 題確認解開。' },
    ] },
    { id: 'solved', head: 'Open problems solved（確認解開）', lines: [
      { en: 'Problem 1187', zh: '第 1187 題' },
      { en: 'Problem 2043', zh: '第 2043 題' },
      { en: 'Problem 3310', zh: '第 3310 題' },
      { en: 'Problem 4178', zh: '第 4178 題' },
      { en: 'Problem 6602', zh: '第 6602 題' },
    ] },
    { id: 'checking', head: 'Still being checked（還在核對）', lines: [
      { en: 'Problem 4521', zh: '第 4521 題' },
      { en: 'Problem 5096', zh: '第 5096 題' },
    ] },
  ],
};

const ITEMS = [
  {
    id: 'a1', name: '第 1 題',
    ask: '哪些只是一題裡的一個步驟，或練習用的題目？各有幾筆？',
    answer: '一題裡的一個步驟有 35,812 筆，練習用的題目有 82 筆。',
    quotes: ['35,812 entries are steps inside a larger problem, and 82 are practice problems.'],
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
    quotes: ['24,690 entries are still being checked.', '4,911 entries had a mis-stated problem.'],
    old: '還在核對 24,664 筆、題目寫錯 4,906 筆',
    key: 'keep',
  },
  {
    id: 'a4', name: '第 4 題',
    ask: '確認解開的有幾題？列出任意 5 題，題目名稱照抄，再用白話說各是哪一種題目。',
    answer: '確認解開的有 3,958 題。任意 5 題：Problem 1187、Problem 2043、Problem 3310、Problem 4178、Problem 6602，都是數列的小問題。',
    quotes: ['3,958 open problems are confirmed solved.', 'Problem 1187', 'Problem 6602'],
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

const FEEDBACK = {
  a1: {
    keep: '<strong>對。</strong>那一句在網頁上一字不差，數字也一樣。跟這一頁 12 月 23 日的 35,800 筆不一樣，因為網站一直在更新；引用時寫上今天的日期就好。',
    notfound: '<strong>不用寫找不到。</strong>它附的原句在網頁上搜得到，一字不差。找得到就收下，記得寫上日期。',
    skip: '<strong>這一題可以收下。</strong>原句搜得到、數字也一樣。「先不用」留給沒有今天的根據的時候。',
  },
  a2: {
    keep: '<strong>這一題沒有東西可以收。</strong>它寫的是找不到，你自己搜過也沒有。不要拿這一頁 12 月 23 日的 9,346 筆補上去，那是別天的數字。',
    notfound: '<strong>對。</strong>你自己搜過，網頁上也沒有。照寫「找不到」，不要拿這一頁 12 月 23 日的 9,346 筆補上去，那是別天的數字。',
    skip: '<strong>不用整份丟掉。</strong>它照實說了找不到，你也搜過了，這一題就照寫「找不到」。其他題有原句的照樣可以用。',
  },
  a3: {
    keep: '<strong>對。</strong>兩句都在網頁上，題目寫錯的數字一樣；還在核對的那一句，整句搜不到，拿掉數字就找到了，數字從 24,690 變成 24,703。它上午讀、你下午看，網站一直在更新，數字很接近就正常。引用時寫上日期。',
    notfound: '<strong>找得到。</strong>還在核對的那一句整句搜不到，是因為數字變了。把數字拿掉再搜，同一句話就在網頁上，數字很接近，可以收下並寫上日期。',
    skip: '<strong>不用丟掉。</strong>數字差一點，是因為網站一直在更新。同一句話在網頁上找得到，數字也很接近，收下並寫上日期就好。',
  },
  a4: {
    keep: '<strong>對。</strong>總數那一句一字不差；你挑的題目列在 Open problems solved（確認解開）那一段，不是還在核對那一段。跟這一頁 12 月 23 日的 3,921 不一樣，引用時寫日期。',
    notfound: '<strong>找得到。</strong>總數那一句一字不差，挑去搜的題目也列在確認解開那一段。找得到就收下，記得寫上日期。',
    skip: '<strong>這一題可以收下。</strong>總數那一句搜得到，挑去搜的題目也在確認解開那一段，而不是還在核對那一段。',
  },
  b: {
    keep: '<strong>沒有東西可以收。</strong>它打不開網頁，手上沒有今天的內容，也沒有原句可以核對。',
    notfound: '<strong>還不能寫找不到。</strong>「找不到」是打開網頁找過卻沒有；它根本沒打開。換一個能打開網頁的 AI，或晚一點再請它讀一次。',
    skip: '<strong>對。</strong>它照實說打不開，這很好；但這樣就沒有今天的根據。換一個能打開網頁的 AI，或晚一點再請它讀一次。',
  },
};

const CSS = `
.cq { display: grid; gap: .9rem; }
.cq-muted { margin: 0; font-size: .92rem; color: var(--ac-fg-muted); }
.cq .ac-btn, .cq .ac-choice__btn { min-height: 44px; }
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
.cq-line mark { background: var(--ac-warn-soft); color: inherit; outline: 1px solid var(--ac-warn); border-radius: 2px; }
.cq-result { margin: 0; min-height: 1.4em; }
.cq-result ul { margin: .3rem 0 0; padding-inline-start: 1.2rem; }
.cq-decide { border-top: 1px solid var(--ac-border); padding-top: .7rem; display: grid; gap: .5rem; }
.cq-decide p { margin: 0; }
.cq-bins { display: grid; grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr)); gap: .5rem; }
.cq-bin { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .5rem .6rem; background: var(--ac-bg); }
.cq-bin b { display: block; font-size: .9rem; }
.cq-bin span { color: var(--ac-fg-muted); font-size: .92rem; }
.cq-score { margin: 0; font-weight: 700; }
`;

const norm = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();
const noNum = (s) => norm(s.replace(/[\d,]+/g, ' '));
const nums = (s) => s.match(/\d[\d,]*/g) || [];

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

  const store = ctx.persist('decisions', {
    default: {},
    validate: (v) => v && typeof v === 'object' && Object.values(v).every((x) => DECISIONS.some((d) => d.id === x)),
    version: 1,
  });
  const decided = { ...store.get() };
  const seen = {}; // 每一題：搜過沒有、目前搜尋框的字（只留在這次頁面上）
  const order = shuffle(DECISIONS);
  let cur = 'a1';

  const intro = h('p', { class: 'cq-muted' },
    '下面的回覆、網頁和數字，都是我們為了練習寫的示意內容，不是哪個 AI 真的回過的，也不是網站的數字。回覆是它今天上午讀網頁寫的；網頁是你今天下午打開的。每一題都照同樣的做法看：拿它附的原句到網頁上搜，看找不找得到、在哪一段、數字一不一樣，再決定怎麼處理。');
  const badge = (it) => (decided[it.id] ? (decided[it.id] === it.key ? '✓' : '✗') : null);
  const tabItems = () => ITEMS.map((it) => ({ id: it.id, label: it.name, badge: badge(it) }));
  const tabs = choiceGroup(tabItems(), {
    label: '選一個回答', value: cur, variant: 'seg', onChange: (id) => { if (id) { cur = id; renderItem(); } },
  });
  const body = h('div', {});
  const bins = h('div', { class: 'cq-bins' });
  const score = h('p', { class: 'cq-score', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    for (const k of Object.keys(decided)) delete decided[k];
    for (const k of Object.keys(seen)) delete seen[k];
    store.reset();
    cur = 'a1';
    tabs.setItems(tabItems());
    tabs.set('a1');
    renderItem();
    renderSummary();
  } }, '全部重來');
  const sum = h('div', { class: 'cq-card' }, h('h4', {}, '你的分類'), bins, score, h('div', {}, reset));
  el.append(h('div', { class: 'cq' }, intro, tabs.el, body, sum));
  renderItem();
  renderSummary();

  function renderItem() {
    const it = ITEMS.find((x) => x.id === cur);
    const st = (seen[it.id] ||= { searched: false, q: it.quotes[0] || (it.words ? it.words[0] : '') });

    // 回覆本身
    const rows = [['問的是', it.ask], ['它的回答', it.answer]];
    if (it.old) rows.push(['這一頁 12 月 23 日', it.old]);
    const card = h('div', { class: 'cq-card' },
      h('h4', {}, it.noPage ? '另一份回覆（示意）' : `回覆裡的${it.name}（示意）`),
      h('dl', { class: 'cq-kv' }, ...rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])));

    const input = h('input', { type: 'search', value: st.q, id: `cq-in-${it.id}`, autocomplete: 'off', spellcheck: 'false' });
    const result = h('div', { class: 'cq-result', 'aria-live': 'polite' });
    const pageBox = h('div', { class: 'cq-page', role: 'region', 'aria-label': PAGE.title });

    if (it.quotes.length || it.words) {
      const list = it.quotes.length ? it.quotes : it.words;
      card.append(h('div', { class: 'cq-q' },
        h('p', { class: 'cq-muted' }, it.quotes.length ? '它附的原句（英文照抄）：' : '它說搜過的字：'),
        ...list.map((q) => h('div', { class: 'cq-qrow' }, h('code', {}, q),
          h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { input.value = q; doSearch(); input.focus(); } }, '放進搜尋框'))),
        it.tip ? h('p', { class: 'cq-muted' }, it.tip) : null));
    } else {
      card.append(h('p', { class: 'cq-muted' }, '這一份沒有原句，也沒有網頁內容可以核對。'));
    }

    function doSearch() {
      st.q = input.value;
      st.searched = true;
      paintPage();
      paintDecide();
    }

    function paintPage() {
      const q = norm(st.q);
      const active = st.searched && q.length > 0;
      const hits = [];
      const secs = PAGE.sections.map((sec) => h('div', { class: 'cq-sec' },
        h('h5', {}, sec.head),
        ...sec.lines.map((ln) => {
          const at = active ? norm(ln.en).indexOf(q) : -1;
          const line = h('div', { class: `cq-line${at >= 0 ? ' is-hit' : ''}` });
          if (at >= 0) {
            hits.push({ sec, ln });
            // 頁面上的句子沒有連續空白，norm 後的位置可以直接用在原文（大小寫照原文顯示）
            line.innerHTML = `${escapeHtml(ln.en.slice(0, at))}<mark>${escapeHtml(ln.en.slice(at, at + q.length))}</mark>${escapeHtml(ln.en.slice(at + q.length))}`;
          } else line.textContent = ln.en;
          line.append(h('small', {}, ln.zh));
          return line;
        })));
      pageBox.replaceChildren(h('div', { class: 'cq-page-head' }, PAGE.title), ...secs);

      if (!st.searched) { result.replaceChildren(h('p', { class: 'cq-muted' }, '按「搜尋」，結果會標在下面的網頁上。')); return; }
      if (!q) { result.replaceChildren(h('p', {}, '搜尋框是空的，先放一句進去。')); return; }
      if (!hits.length) {
        const parts = [h('p', {}, h('strong', {}, '網頁上搜不到這幾個字。'))];
        if (nums(st.q).length && noNum(st.q)) parts.push(h('p', {}, '整句搜不到時先別急著下結論：網站一直在更新，數字可能變了。把數字拿掉，只搜後面的字再試一次。'));
        else parts.push(h('p', {}, '換幾個字再搜一次；都搜不到，就是網頁上真的沒有。'));
        result.replaceChildren(...parts);
        return;
      }
      const lis = hits.map(({ sec, ln }) => {
        let extra = '';
        // 只有整句（不是題目名稱）才比數字：同一句話、數字不一樣
        const same = it.quotes.find((qq) => qq !== ln.en && noNum(qq) === noNum(ln.en) && noNum(qq).split(' ').length >= 3);
        if (it.quotes.includes(ln.en)) extra = '和它附的原句一字不差。';
        else if (same) extra = `數字不一樣：回覆寫 ${nums(same).join('、')}，網頁現在寫 ${nums(ln.en).join('、')}。`;
        return h('li', {}, `在「${sec.head}」那一段。${extra}`);
      });
      result.replaceChildren(h('p', {}, h('strong', {}, `找到 ${hits.length} 處，已經標在網頁上：`)), h('ul', {}, ...lis));
    }

    const searchBox = it.noPage ? null : h('div', { class: 'cq-search' },
      h('label', { for: `cq-in-${it.id}` }, '在網頁上搜尋（網頁是英文的，可以自己改搜尋的字）'),
      input,
      h('div', { class: 'cq-tools' },
        h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: doSearch }, '搜尋'),
        h('button', { type: 'button', class: 'ac-btn', onclick: () => { input.value = input.value.replace(/[\d,]+/g, ' ').replace(/\s+/g, ' ').trim(); doSearch(); input.focus(); } }, '拿掉數字再搜')),
      result);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doSearch(); } });

    // 決定
    const fb = note({ tone: 'info' });
    const ask = h('p', {});
    const group = choiceGroup(order.map((d) => ({ ...d })), {
      label: `${it.name}怎麼處理`, value: decided[it.id] ?? null,
      onChange: (id) => {
        if (!id) return;
        decided[it.id] = id;
        store.set({ ...decided });
        showFeedback(id);
        tabs.setItems(tabItems());
        renderSummary();
      },
    });
    const showFeedback = (id) => fb.say(FEEDBACK[it.id][id], id === it.key ? 'ok' : 'warn');
    const ready = () => it.noPage || st.searched || decided[it.id];
    const paintDecide = () => {
      const ok = ready();
      ask.textContent = ok ? `${it.noPage ? '這一份' : `這一題（${it.name}）`}怎麼處理？` : '先在網頁上搜過一次，再決定怎麼處理。';
      group.setItems(order.map((d) => ({ ...d, disabled: !ok })));
      if (decided[it.id]) group.set(decided[it.id]);
    };
    const decide = h('div', { class: 'cq-decide' }, ask, group.el, fb);

    body.replaceChildren(h('div', { style: 'display:grid;gap:.7rem' }, card, searchBox, it.noPage ? null : pageBox, decide));
    if (!it.noPage) paintPage();
    paintDecide();
    if (decided[it.id]) showFeedback(decided[it.id]);
    else fb.say('三個選項都可以選，選錯了會說明原因，可以再換。', 'info');
  }

  function renderSummary() {
    bins.replaceChildren(...DECISIONS.map((d) => {
      const names = ITEMS.filter((it) => decided[it.id] === d.id).map((it) => it.name);
      return h('div', { class: 'cq-bin' }, h('b', {}, d.label), h('span', {}, names.length ? names.join('、') : '（還沒有）'));
    }));
    const done = ITEMS.filter((it) => decided[it.id]).length;
    const right = ITEMS.filter((it) => decided[it.id] === it.key).length;
    score.textContent = done < ITEMS.length
      ? `已經分了 ${done} 個，5 個裡分對 ${right} 個。`
      : right === ITEMS.length
        ? '5 個都分對了：三題收下並寫日期，一題照寫找不到，打不開網頁的那一份先不用。'
        : `5 個都分了，分對 ${right} 個。標 ✗ 的再點開看一次說明。`;
  }
}
