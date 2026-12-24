// 放大一級：同一件事有三種大小（一次修一個 → 全部修好 → 一直顧著），讀者切換大小看說法怎麼變、
// 做完會看到什麼，再選「放大到這一級，最該先講好哪一句」。每一級都有一題，答完看理由。
// 三個情境對應 Boris 第 12 則的三個例子（修一個測試、修一個錯、做系統的一小塊），內容換成課程編的共讀室。
// 改內容時，unit.md 裡 <ac-widget> 的替代表格要一起改。

const CASES = [
  {
    id: 'mail', label: '讀者來信', levels: [
      { name: '原本', ask: '幫我回這封讀者來信。', get: '一封回信。', q: null },
      { name: '大一點', ask: '把這個月的來信全部看過，每一封都擬好回信。', get: '一整批回信草稿，和一張「大家最常問什麼」的整理。',
        opts: ['先從最舊的一封開始', '沒看過之前，一封都不要寄', '每封回信大約寫幾個字'], a: 1, why: '一次處理一整批，寄出去就收不回來。先講好不能自己寄，其他的看草稿就能調。' },
      { name: '更大', ask: '以後每天看新的來信：能回答的擬好回信；說網站壞掉的，去找原因、修好、確認過，再告訴我。', get: '每天一份回報：哪些擬好了、修了什麼、哪些要你決定。',
        opts: ['哪些事要先問我，哪些可以自己做', '每天早上看信，還是晚上看', '每天的回報大約寫多長'], a: 0, why: '它每天自己做，你不在旁邊。哪些能自己做、哪些要停下來問你，不先講好，它只能自己判斷。' },
    ],
  },
  {
    id: 'page', label: '手機看不清楚的頁面', levels: [
      { name: '原本', ask: '把首頁的字放大。', get: '首頁的字變大。', q: null },
      { name: '大一點', ask: '把每一頁都檢查一次，長輩用手機看不清楚的地方全部改好。', get: '每一頁改之前和改之後的畫面。',
        opts: ['先改首頁，還是先改說明頁', '改一頁給我看一次，還是全部改完再看', '怎樣算「看得清楚」'], a: 2, why: '範圍變大，每一頁都由你看就太慢。先講好標準，例如「手臂伸直也讀得到」，它才能自己檢查。' },
      { name: '更大', ask: '以後每次網站有修改，都檢查長輩用手機看不看得清楚，不行就先修好再給我看。', get: '每一份交給你的修改，都附上手機畫面。',
        opts: ['檢查沒過時，可以自己改到哪裡', '每次要用幾種手機大小檢查', '檢查結果放在回報的前面還是後面'], a: 0, why: '以後都由它先把關。改字的大小可以自己來，要拿掉內容才放得下的，就該問你。' },
    ],
  },
  {
    id: 'book', label: '活動報名', levels: [
      { name: '原本', ask: '在活動頁加一個「報名」按鈕。', get: '一個按鈕。', q: null },
      { name: '大一點', ask: '做好整個報名：讀者填名字和電話，額滿會停止，我看得到名單。', get: '可以真的報名一次的頁面。',
        opts: ['按鈕放在活動頁的哪個位置', '要收哪些個人資料、放多久', '報名成功的畫面要寫什麼'], a: 1, why: '一收個人資料，就有要保護的東西。收什麼、放多久是你的決定，不該讓它自己猜。' },
      { name: '更大', ask: '設計並做好整套活動系統：公告、報名、提醒、結束後的整理。重要的決定先來問我。', get: '一份設計說明，加上分段做好、每段都能試用的成品。',
        opts: ['先做公告，還是先做提醒', '活動結束後要整理成哪些表', '分段給我看，每段都能試用'], a: 2, why: '越大的事，越晚發現方向不對就越難改。分段看，每段都能試用，你才來得及調整。' },
    ],
  },
];

const CSS = `
.bg { display: grid; gap: .9rem; line-height: 1.6; }
.bg p { margin: 0; }
.bg-lab { font-size: .88rem; font-weight: 600; color: var(--ac-fg-muted); }
.bg .ac-choice__btn { min-height: 44px; }
.bg .ac-choice--seg { justify-self: start; }
.bg-ask { padding: .75rem .95rem; border: 1px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); font-weight: 700; }
.bg-get { padding: .6rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.bg-opts { display: grid; gap: .45rem; }
.bg-o { min-height: 44px; padding: .5rem .75rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev);
  color: var(--ac-fg); font: inherit; line-height: 1.45; text-align: left; cursor: pointer; }
.bg-o:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.bg-o:disabled { cursor: default; }
.bg-o[data-s="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.bg-o[data-s="no"] { border-style: dashed; opacity: .7; }
.bg-why { padding: .55rem .8rem; border-left: 4px solid var(--ac-ok); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.bg-why[data-tone="warn"] { border-left-color: var(--ac-warn); }
`;

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('bigger', {
    default: { c: CASES[0].id, l: 1 },
    validate: (v) => CASES.some((x) => x.id === v?.c) && [0, 1, 2].includes(v?.l),
    version: 1,
  });
  let tried = [];     // 這一題選過的選項
  const body = h('div', { class: 'bg' });
  const set = (p) => { store.set({ ...store.get(), ...p }); tried = []; render(); };
  const pickCase = choiceGroup(CASES.map((c) => ({ id: c.id, label: c.label })), { label: '選一件事', value: store.get().c, onChange: (id) => set({ c: id }) });
  const pickLevel = choiceGroup(CASES[0].levels.map((x, i) => ({ id: String(i), label: x.name })), { label: '要求的大小', variant: 'seg', value: String(store.get().l), onChange: (id) => set({ l: Number(id) }) });
  el.append(h('div', { class: 'bg' }, h('p', { class: 'bg-lab' }, '選一件事，再把要求放大'), pickCase.el, pickLevel.el, body));

  function render() {
    const lv = CASES.find((x) => x.id === store.get().c).levels[store.get().l];
    const solved = tried.includes(lv.a);
    const nodes = [
      h('p', { class: 'bg-ask' }, `「${lv.ask}」`),
      h('p', { class: 'bg-get' }, h('b', {}, '做完你會拿到：'), lv.get),
    ];
    if (!lv.opts) nodes.push(h('p', {}, '這是平常的大小：一次一件，下次再遇到，還是要你開口。按上面的「大一點」看看。'));
    else {
      nodes.push(h('p', { class: 'bg-lab' }, '放大到這一級，開始前最該先講好哪一句？'),
        h('div', { class: 'bg-opts', role: 'group', 'aria-label': '最該先講好的一句' }, lv.opts.map((t, i) => h('button', {
          type: 'button', class: 'bg-o', disabled: solved || tried.includes(i), 'data-s': solved && i === lv.a ? 'ok' : tried.includes(i) ? 'no' : '',
          onclick: () => { tried.push(i); render(); body.querySelector('.bg-o:not(:disabled)')?.focus({ preventScroll: true }); },
        }, t))),
        h('div', { 'aria-live': 'polite' }, solved ? h('p', { class: 'bg-why' }, lv.why)
          : tried.length ? h('p', { class: 'bg-why', 'data-tone': 'warn' }, '這一句晚點再講也來得及。哪一句不先講，做完可能要整個重來，或收不回來？') : null));
    }
    body.replaceChildren(...nodes);
  }
  render();
}
