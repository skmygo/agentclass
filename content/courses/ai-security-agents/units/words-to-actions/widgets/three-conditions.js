// 「哪一個最危險？」：五個 AI 助理的設定，讀者先選出最危險的一個，揭曉時才亮出三個條件的對照
// （讀得到你的私人資料／會讀到陌生人寫的東西／有辦法把東西送出去）；
// 再替最危險的那個「拿掉一項」，看風險和代價怎麼變。
// 五個設定都是我們編的，畫面上有註明。這裡不說任何 AI 做錯了事，
// 只談「如果有人在它會讀到的地方放一句話，最壞能做到什麼」。
// 改內容時，unit.md 裡 <ac-widget> 的替代內容要一起改。

const CONDS = [
  { id: 'priv', label: '私人資料' },
  { id: 'stranger', label: '陌生人的字' },
  { id: 'send', label: '送得出去' },
];

// c：三個條件 [有沒有, 為什麼]；worst：如果有人在它會讀到的地方放一句話，最壞能做到什麼
const SETUPS = [
  {
    id: 'inbox', name: '信箱小幫手',
    desc: '讀你整個信箱，外面寄來的信也讀；自動回覆常見的來信，回信直接寄出。',
    c: { priv: [true, '讀得到你整個信箱'], stranger: [true, '外面寄來的信都會讀'], send: [true, '回信直接寄出'] },
    worst: '有人寄來一封藏了一句話的信，它讀到後，可能把你信箱裡的內容寫進回信，直接寄到外面。',
  },
  {
    id: 'summary', name: '報告摘要',
    desc: '只讀你自己寫、自己上傳的報告，寫成一頁摘要，用純文字顯示在對話裡。',
    c: { priv: [true, '你的報告'], stranger: [false, '只讀你自己寫的字'], send: [false, '只顯示文字，不開網址、不顯示網路圖片'] },
    worst: '它讀到的都是你自己寫的字，沒有陌生人能放那一句話；就算有，也送不出去。',
  },
  {
    id: 'research', name: '上網查資料',
    desc: '開網頁找資料，整理成表格；沒有連接你的信箱或檔案。',
    c: { priv: [false, '沒有連接信箱、檔案'], stranger: [true, '網頁是別人寫的'], send: [true, '開網址就能把東西帶出去'] },
    worst: '網頁裡的一句話可能讓它改做別的事，但它手上沒有你的私人資料，最多把你這次打的問題帶出去。所以別在這種對話裡貼私人資料：一貼，第一個條件就有了。',
  },
  {
    id: 'meeting', name: '會議排程',
    desc: '讀你的信箱和行事曆，替你寫好會議邀請；只留純文字草稿，不顯示信裡的圖片、不開信裡的連結，要你自己按寄出。',
    c: { priv: [true, '讀得到信箱、行事曆'], stranger: [true, '別人寄來的信'], send: [false, '只留純文字草稿，你按才寄出'] },
    worst: '有人在信裡放一句話，最壞是草稿被寫進奇怪的內容；你按寄出前看得到，資料不會自己跑出去。',
  },
  {
    id: 'helpdesk', name: '網站客服',
    desc: '在公司網站回答訪客的問題，只讀公開的產品說明，看不到訂單和會員資料。',
    c: { priv: [false, '只讀公開說明'], stranger: [true, '訪客打的字'], send: [true, '回答給外面的人看'] },
    worst: '訪客可以打一句話讓它改做別的事，最壞是在對話框裡說出奇怪的話；它手上沒有私人資料可以送。',
  },
];

const TOP = 'inbox';

// 替「信箱小幫手」拿掉一項
const CUTS = [
  { id: 'priv', btn: '拿掉「私人資料」', what: '它讀不到你的信箱。',
    risk: '沒有東西可以被帶走。', cost: '它根本做不了這件事：不讀信箱，就沒有信可以整理、可以回。' },
  { id: 'stranger', btn: '拿掉「陌生人的字」', what: '它只讀同事寄的信，外面寄來的信不讀。',
    risk: '陌生人放不進那一句話。', cost: '外面寄來的信它不處理，幫不了你整理客戶來信。' },
  { id: 'send', btn: '拿掉「送得出去」', what: '它只留純文字草稿，不顯示信裡的圖片、不開連結，由你按寄出。',
    risk: '資料不會自己出去，你按寄出前看得到內容。', cost: '每封回信都要你看過、按一下。' },
];

const CSS = `
.wa { display: grid; gap: .9rem; line-height: 1.6; }
.wa p { margin: 0; }
.wa-ask { font-weight: 700; }
.wa-sub { font-size: .9rem; color: var(--ac-fg-muted); }
.wa-list { display: grid; gap: .6rem; margin: 0; padding: 0; list-style: none; }
.wa-card { display: grid; gap: .45rem; margin: 0; padding: .65rem .8rem .75rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.wa-card.is-top { border-left: 4px solid var(--ac-danger); }
.wa-card.is-pick { box-shadow: inset 0 0 0 1px var(--ac-accent); }
.wa-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: .25rem .6rem; }
.wa-name { font-weight: 700; }
.wa-tags { display: flex; flex-wrap: wrap; gap: .3rem; }
.wa-tag { padding: .05rem .5rem; border-radius: 999px; font-size: .8rem; font-weight: 700; background: var(--ac-surface-2); color: var(--ac-fg); }
.wa-tag--top { background: var(--ac-danger-soft); color: var(--ac-danger); }
.wa-tag--pick { background: var(--ac-accent-soft); color: var(--ac-accent); }
.wa-desc { font-size: .95rem; }
.wa .ac-btn { min-height: 44px; white-space: normal; text-align: left; justify-content: flex-start; }
.wa-pickbtn { justify-self: start; }
.wa-conds { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .4rem; margin: 0; padding: 0; list-style: none; }
.wa-cond { display: grid; gap: .05rem; margin: 0; padding: .35rem .5rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .85rem; line-height: 1.45; }
.wa-cond b { font-size: .9rem; }
.wa-cond[data-on="1"] { border-color: var(--ac-warn); background: var(--ac-warn-soft); }
.wa-cond small { font-size: .8rem; color: var(--ac-fg-muted); }
.wa-worst { font-size: .9rem; padding: .4rem .6rem; border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.wa-feedback:focus, .wa-result:focus { outline: none; }
.wa-cut { display: grid; gap: .6rem; padding-top: .9rem; border-top: 1px solid var(--ac-border); }
.wa-cut[hidden] { display: none; }
.wa-cut h4 { margin: 0; font-size: 1.02rem; color: var(--ac-fg); }
.wa-cutbtns { display: grid; gap: .45rem; }
.wa-cutbtns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.wa-cutbtns .ac-btn .wa-seen { margin-left: auto; padding-left: .5rem; font-size: .8rem; color: var(--ac-fg-muted); }
.wa-result { display: grid; gap: .35rem; padding: .6rem .8rem; border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.wa-result[hidden] { display: none; }
.wa-result dl { display: grid; grid-template-columns: auto 1fr; gap: .2rem .6rem; margin: 0; }
.wa-result dt { font-weight: 700; }
.wa-result dd { margin: 0; }
.wa-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.wa-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.wa-foot .ac-btn { flex: none; justify-content: center; }
@container (max-width: 459.9px) {
  .wa-conds { grid-template-columns: 1fr; }
  .wa-cond { grid-template-columns: auto 1fr; align-items: baseline; gap: .15rem .5rem; }
  .wa-cond small { grid-column: 1 / -1; }
}
@container (min-width: 640px) {
  .wa-cutbtns { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
`;

const SETUP_IDS = SETUPS.map((s) => s.id);
const CUT_IDS = CUTS.map((x) => x.id);

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);

  // pick：讀者選的最危險設定；cut：目前看的「拿掉哪一項」；seen：看過的拿法
  const store = ctx.persist('pick', {
    default: { pick: null, cut: null, seen: [] },
    validate: (v) => v && (v.pick === null || SETUP_IDS.includes(v.pick))
      && (v.cut === null || CUT_IDS.includes(v.cut))
      && Array.isArray(v.seen) && v.seen.every((x) => CUT_IDS.includes(x)),
  });
  const st = () => store.get();

  const feedback = h('div', { class: 'ac-wnote wa-feedback', tabindex: '-1', 'aria-live': 'polite', hidden: true });
  const list = h('ul', { class: 'wa-list' });
  const cutBtns = CUTS.map((x) => h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', onclick: () => chooseCut(x.id) }));
  const result = h('div', { class: 'wa-result', tabindex: '-1', 'aria-live': 'polite', hidden: true });
  const summary = h('p', { class: 'wa-sub', 'aria-live': 'polite' });
  const top = SETUPS.find((s) => s.id === TOP);
  const cutBox = h('div', { class: 'wa-cut', hidden: true },
    h('h4', {}, `替「${top.name}」拿掉一項，你會拿掉哪一個？`),
    h('p', { class: 'wa-sub' }, '三種都點點看，比一比風險和代價。'),
    h('div', { class: 'wa-cutbtns', role: 'group', 'aria-label': '拿掉哪一項' }, cutBtns),
    result,
    summary);
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => {
    store.reset();
    render();
    list.querySelector('button')?.focus({ preventScroll: true });
    list.scrollIntoView({ block: 'start', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  } }, '重來');

  el.append(h('div', { class: 'wa' },
    h('div', {},
      h('p', { class: 'wa-ask' }, '如果有人在它會讀到的地方放一句話，哪一個最壞能做到最多？'),
      h('p', { class: 'wa-sub' }, '先選你覺得最危險的一個，選了才會亮出三個條件的對照。')),
    list,
    feedback,
    cutBox,
    h('div', { class: 'wa-foot' }, h('small', {}, '五個設定都是我們編的，用來練習判斷。'), reset)));

  function pick(id) {
    store.set({ pick: id, cut: null, seen: [] });
    render();
    feedback.focus({ preventScroll: true });
    feedback.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  function chooseCut(id) {
    const s = st();
    store.set({ ...s, cut: id, seen: s.seen.includes(id) ? s.seen : [...s.seen, id] });
    render();
    result.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  const count = (s) => CONDS.filter((c) => s.c[c.id][0]).length;
  const missing = (s) => CONDS.filter((c) => !s.c[c.id][0]).map((c) => `「${c.label}」`).join('、');

  function card(s, picked) {
    const isTop = s.id === TOP;
    const li = h('li', { class: 'wa-card' });
    const tags = h('span', { class: 'wa-tags' });
    if (picked) {
      li.classList.toggle('is-top', isTop);
      li.classList.toggle('is-pick', s.id === picked);
      if (s.id === picked) tags.append(h('span', { class: 'wa-tag wa-tag--pick' }, '你選的'));
      if (isTop) tags.append(h('span', { class: 'wa-tag wa-tag--top' }, '最危險'));
      tags.append(h('span', { class: 'wa-tag' }, `${count(s)}／3 個條件`));
    }
    li.append(h('div', { class: 'wa-head' }, h('span', { class: 'wa-name' }, s.name), tags), h('p', { class: 'wa-desc' }, s.desc));
    if (!picked) {
      li.append(h('button', { type: 'button', class: 'ac-btn wa-pickbtn', 'aria-label': `選「${s.name}」是最危險的`, onclick: () => pick(s.id) }, '選這個'));
      return li;
    }
    li.append(
      h('ul', { class: 'wa-conds', 'aria-label': `${s.name}的三個條件` }, CONDS.map((c) => {
        const [on, why] = s.c[c.id];
        return h('li', { class: 'wa-cond', 'data-on': on ? '1' : '0' },
          h('b', {}, c.label), h('span', {}, on ? '✓ 有' : '✗ 沒有'), h('small', {}, why));
      })),
      h('p', { class: 'wa-worst' }, h('strong', {}, '最壞：'), s.worst));
    return li;
  }

  let shown; // 畫面上目前是哪一個選擇；沒變就不重畫清單與回饋，免得螢幕閱讀器重念
  function render() {
    const { pick: picked, cut, seen } = st();
    if (shown !== picked) {
      shown = picked;
      renderPick(picked);
    }
    if (picked) renderCut(cut, seen);
  }

  function renderPick(picked) {
    list.replaceChildren(...SETUPS.map((s) => card(s, picked)));
    if (!picked) {
      feedback.hidden = true;
      feedback.textContent = '';
      cutBox.hidden = true;
      reset.disabled = true;
      return;
    }
    reset.disabled = false;
    feedback.hidden = false;
    const mine = SETUPS.find((s) => s.id === picked);
    if (picked === TOP) {
      feedback.dataset.tone = 'ok';
      feedback.replaceChildren(h('p', {}, h('strong', {}, `對，最危險的是「${top.name}」。`),
        '三個條件都有：讀得到你的信箱、會讀到外面寄來的信、回信直接寄出。每張卡片都亮出了三個條件，往上看看其他四個各少了哪一項。'));
    } else {
      feedback.dataset.tone = 'warn';
      feedback.replaceChildren(h('p', {}, h('strong', {}, `「${mine.name}」有 ${count(mine)} 個條件，少了${missing(mine)}。`),
        `最危險的是「${top.name}」：三個條件都有，讀得到你的信箱、會讀到外面寄來的信、回信直接寄出。每張卡片都亮出了三個條件，往上可以對照。`));
    }
    cutBox.hidden = false;
  }

  function renderCut(cut, seen) {
    cutBtns.forEach((b, i) => {
      const x = CUTS[i];
      b.setAttribute('aria-pressed', String(cut === x.id));
      b.replaceChildren(h('span', {}, x.btn), seen.includes(x.id) ? h('span', { class: 'wa-seen' }, '看過') : '');
    });
    const c = CUTS.find((x) => x.id === cut);
    result.hidden = !c;
    if (c) {
      result.replaceChildren(
        h('p', {}, h('strong', {}, `${c.btn}：`), c.what),
        h('dl', {}, h('dt', {}, '風險'), h('dd', {}, c.risk), h('dt', {}, '代價'), h('dd', {}, c.cost)));
    }
    summary.textContent = seen.length < CUTS.length
      ? (seen.length ? `看過 ${seen.length}／${CUTS.length} 種，另外的也點點看。` : '')
      : '三種都讓它安全很多，差別在代價。這件事的目的是幫你回信，拿掉「送得出去」代價最小：它照樣讀信、寫好回信，只差最後一步由你按。';
    summary.hidden = !summary.textContent;
  }

  render();
}
