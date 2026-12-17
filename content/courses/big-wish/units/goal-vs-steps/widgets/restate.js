// 它問你，再說一遍給你聽：事先寫好的示範對話，分兩段。
// 一、AI 一次問一題（共三題），讀者選答案，願望卡跟著一格一格填滿。
// 二、AI 把願望說一遍，前三次各偏一句（把流程當成目標、完成的樣子變鬆、自己加了沒說的事），讀者點出那一句；第四次全對。
// 讀者選的答案會接著用在第二段與最後可以複製的願望裡。
// 窄的畫面上，第二段的願望卡會縮小，並且停在頁首下面：對照的時候，兩邊要同時看得到。

// 第一題的答案決定後面的內容：
// goal 願望卡寫的目標；goalOk AI 換句話說；goalBad AI 把流程當成目標；goalWhy 照錯的做會怎樣；
// done 完成的樣子的選項：t 願望卡、ok 換句話說、bad 變鬆的版本、why 鬆在哪裡
const CASES = [
  {
    id: 'clash', pick: '上週五晚上，兩組客人訂到同一張桌子。',
    ack: '所以你要的是：訂了位的客人，到店都有桌子。我記下來了。',
    goal: '訂了位的客人，到店都有自己的桌子。',
    goalOk: '有訂位的客人來了，就一定有位子坐。',
    goalBad: '每天打開訂位表，檢查一遍。',
    goalWhy: '就算每天都檢查，兩組客人還是可能訂到同一張桌子。',
    done: [
      { t: '同一個時間、同一張桌子，訂位表上只有一組客人。', ok: '訂位表上，同一桌、同一個時段，不會出現兩組人。', bad: '訂位表從頭到尾看過一遍，就算完成。', why: '看過一遍，不代表沒有兩組人訂到同一桌。' },
      { t: '接下來四個週五，沒有客人因為桌子被別人訂走，站著等。', ok: '連續四個週五，都沒有客人到了店裡卻沒有桌子。', bad: '這個週五沒有出事，就算完成。', why: '你說的是四個週五，它只看一個。' },
    ],
  },
  {
    id: 'late', pick: '客人寄信來訂位，我隔天才看到。',
    ack: '所以你要的是：客人當天就知道有沒有位子。我記下來了。',
    goal: '客人寄信來訂位，當天就知道有沒有位子。',
    goalOk: '客人不用等到隔天，當天就會收到答覆。',
    goalBad: '每個小時打開信箱看一次。',
    goalWhy: '就算每個小時都看，客人還是可能等不到答覆。',
    done: [
      { t: '每一封訂位信，當天打烊前都回了。', ok: '當天收到的訂位信，打烊前每一封都有答覆。', bad: '大部分的訂位信有回，就算完成。', why: '你說的是每一封，它說的是大部分。' },
      { t: '信箱裡的每一筆訂位，訂位表上都找得到。', ok: '信箱和訂位表對得起來，一筆都沒有漏。', bad: '信箱整理乾淨，就算完成。', why: '信箱乾淨了，訂位還是可能漏掉。' },
    ],
  },
  {
    id: 'noshow', pick: '客人訂了位卻沒來，桌子空了一整晚。',
    ack: '所以你要的是：客人不能來，你會提早知道。我記下來了。',
    goal: '客人不能來的時候，我會提早知道，桌子可以給別人。',
    goalOk: '有人不能來，你會早點知道，位子不會白白空著。',
    goalBad: '前一天寄提醒信給每一位客人。',
    goalWhy: '就算每一封都寄了，客人來不來，你還是不知道。',
    done: [
      { t: '明天的每一筆訂位，今天都標好「會來」或「不來」。', ok: '前一天，每一筆訂位旁邊都會有「會來」或「不來」。', bad: '提醒信都寄出去，就算完成。', why: '信寄出去，不代表你知道誰會來。' },
      { t: '有人取消，我至少提早半天知道。', ok: '有人取消的話，你最晚在半天前就會知道。', bad: '有人取消時記到表上，就算完成。', why: '記到表上的時候，桌子可能已經空了。' },
    ],
  },
];
const LIMITS = [
  { t: '更改或取消客人的訂位，先問我。', ok: '客人的訂位要改、要取消，我會先問你。' },
  { t: '要傳給客人的訊息，先給我看過。', ok: '要傳給客人的話，我會先給你看，再傳出去。' },
  { t: '要花錢的事，先問我。', ok: '需要花錢的事，我不會自己決定。' },
];
const EXTRA = '我會請每一位客人先付 200 元訂金。';

const CSS = `
.rs { display: grid; gap: .75rem; overflow-anchor: none; }
.rs-top { display: flex; flex-wrap: wrap; gap: .1rem 0; margin: 0; padding: 0; list-style: none; font-size: .85rem; color: var(--ac-fg-muted); }
.rs-top li { margin: 0; padding: 0; }
.rs-top li + li::before { content: "›"; margin: 0 .5rem; color: var(--ac-fg-muted); font-weight: 400; }
.rs-top li[aria-current="step"] { color: var(--ac-accent); font-weight: 700; }
.rs-cols { display: flex; flex-direction: column; gap: .8rem; }
@container (min-width: 640px) { .rs-cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr); align-items: start; } }
.rs-card { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .65rem .8rem .75rem; }
.rs-card h4 { margin: 0 0 .3rem; font-size: 1rem; color: var(--ac-fg); }
.rs-card dl { margin: 0; display: grid; gap: .4rem; }
.rs-card dt { font-size: .8rem; font-weight: 600; color: var(--ac-fg-muted); }
.rs-card dd { margin: .1rem 0 0; padding: .2rem .5rem; border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); border: 1px solid var(--ac-border); line-height: 1.55; font-size: .95rem; }
.rs-card dd.is-empty { background: transparent; border-style: dashed; color: var(--ac-fg-muted); }
.rs-card dd.is-new { border-color: var(--ac-accent); box-shadow: inset 3px 0 0 var(--ac-accent); }
@container (max-width: 639.9px) {
  .rs-card.is-compact { padding: .45rem .7rem .5rem; }
  .rs-card.is-stuck { position: sticky; top: 62px; z-index: 2; box-shadow: var(--ac-shadow-1); }
  .is-stuck + .rs-talk .rs-opt { scroll-margin-top: 17rem; }
  .rs-card.is-compact h4 { margin: 0 0 .1rem; font-size: .84rem; }
  .rs-card.is-compact dl { gap: .1rem; }
  .rs-card.is-compact dl > div { display: grid; grid-template-columns: 4.2rem minmax(0, 1fr); gap: .4rem; align-items: baseline; }
  .is-compact + .rs-talk > .rs-ai { padding: .4rem .7rem; }
  .is-compact + .rs-talk .rs-who { display: inline; margin-right: .5rem; }
  .is-compact + .rs-talk .rs-ai p { display: inline; }
  .is-compact + .rs-talk .rs-tip { margin: .45rem 0 .35rem; }
  .rs-card.is-compact dd { margin: 0; padding: 0; border: 0; background: none; box-shadow: none; font-size: .92rem; line-height: 1.45; }
}
.rs-who { display: block; margin: 0 0 .15rem; font-size: .8rem; font-weight: 600; color: var(--ac-fg-muted); }
.rs-ai { border: 1px solid var(--ac-border); border-radius: 4px var(--ac-radius) var(--ac-radius) var(--ac-radius); background: var(--ac-surface); padding: .6rem .8rem; line-height: 1.65; }
.rs-ai p { margin: 0; }
.rs-ai p + p { margin-top: .3rem; }
.rs-ai p.rs-ask { font-weight: 700; }
.rs-ai:focus, .rs .ac-wnote:focus { outline: none; }
.rs [data-focus] { scroll-margin: 5rem 0 1rem; }
.rs-me { margin-left: 1.5rem; border: 1px solid var(--ac-accent); border-radius: var(--ac-radius) 4px var(--ac-radius) var(--ac-radius); background: var(--ac-accent-soft); padding: .6rem .8rem; line-height: 1.65; }
.rs-me p { margin: 0; }
.rs-tip { margin: .65rem 0 .4rem; font-size: .9rem; color: var(--ac-fg-muted); }
.rs-opts { display: grid; gap: .45rem; }
.rs-opt { display: block; width: 100%; min-height: 44px; padding: .5rem .75rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; line-height: 1.55; text-align: left; cursor: pointer; }
@media (hover: hover) { .rs-opt:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); } }
.rs-opt:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.rs-opt b { display: block; font-size: .8rem; font-weight: 600; color: var(--ac-fg-muted); }
.rs-opt.is-off { border-color: var(--ac-danger); background: var(--ac-danger-soft); cursor: default; }
.rs-opt.is-fine { border-style: dashed; }
.rs-opt[disabled] { color: var(--ac-fg); cursor: default; }
.rs-allok { margin-top: .6rem; }
.rs .ac-btn { min-height: 44px; white-space: normal; text-align: left; }
.rs .ac-wnote { margin: .6rem 0; }
.rs-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.rs-foot small { font-size: .82rem; color: var(--ac-fg-muted); flex: 1 1 12rem; }
.rs-acts { display: flex; flex-wrap: wrap; gap: .5rem; }
.rs-wish { margin: .5rem 0 .6rem; padding: .65rem .8rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; }
.rs-three { margin: .2rem 0 .7rem; padding-left: 1.3rem; }
.rs-three li { margin: .15rem 0; }
`;

const LAST = 3; // 第 0–2 次各偏一句，第 3 次全對

export function mount(el, ctx) {
  const { h, note, copyText } = ctx.lib;
  ctx.css(CSS);
  const idx = (n, max) => n === null || (Number.isInteger(n) && n >= 0 && n < max);
  // a、b、c 是三題選的答案；round 是它第幾次說；caught 是這一次抓到了沒；ok 是最後確認可以開始了沒
  const store = ctx.persist('talk', {
    default: { a: null, b: null, c: null, round: 0, caught: false, ok: false },
    validate: (v) => idx(v.a, CASES.length) && idx(v.b, 2) && idx(v.c, LIMITS.length) && Number.isInteger(v.round) && v.round >= 0 && v.round <= LAST,
  });
  const st = () => store.get();
  // 外框預設是 overflow: hidden，裡面的 sticky 會失效；clip 一樣會裁切，但不會變成捲動容器
  el.closest('.ac-widget__root')?.style.setProperty('overflow', 'clip');
  let fresh = null; // 剛填上的那一格，加上記號
  let said = null;  // 點錯時的說明
  let tried = new Set();

  const steps = ['1. 它問你三題', '2. 你來抓錯', '3. 可以動手'].map((t) => h('li', {}, t));
  const card = h('div', { class: 'rs-card' });
  const talk = h('div', { class: 'rs-talk' });
  const cols = h('div', { class: 'rs-cols' }, card, talk);
  const back = h('button', { type: 'button', class: 'ac-btn', onclick: () => {
    const s = st();
    if (s.b !== null) s.b = null; else s.a = null;
    fresh = null; store.save(); render(true);
  } }, '改上一題');
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); fresh = null; said = null; tried = new Set(); render(true); } }, '重來');
  el.append(h('div', { class: 'rs' },
    h('ol', { class: 'rs-top', 'aria-label': '三個階段' }, steps),
    cols,
    h('div', { class: 'rs-foot' }, h('small', {}, '這是寫好的示範，不是真的 AI 在回答。'), h('div', { class: 'rs-acts' }, back, reset))));

  const wish = () => {
    const s = st();
    const c = CASES[s.a];
    return { c, goal: c?.goal, done: s.b === null ? null : c.done[s.b], limit: s.c === null ? null : LIMITS[s.c] };
  };

  function render(focus = false) {
    const s = st();
    const stage = s.ok ? 2 : s.c !== null ? 1 : 0;
    steps.forEach((li, i) => { if (i === stage) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
    back.hidden = stage !== 0 || s.a === null;
    reset.disabled = s.a === null;
    renderCard(stage);
    const main = stage === 0 ? askView() : stage === 1 ? checkView() : endView();
    talk.replaceChildren(...main.filter(Boolean));
    if (focus) {
      const t = talk.querySelector('[data-focus]');
      t?.focus({ preventScroll: true });
      if (stage === 1 && !s.caught) fit(); else t?.scrollIntoView({ block: 'nearest' });
    }
  }

  // 開始對照時，把願望卡和它說的話一起捲進畫面
  function fit() {
    const { top } = cols.getBoundingClientRect();
    if (top < 60 || talk.getBoundingClientRect().bottom > window.innerHeight) window.scrollBy({ top: top - 66 });
  }

  function renderCard(stage) {
    const w = wish();
    card.classList.toggle('is-compact', stage === 1);
    card.classList.toggle('is-stuck', stage === 1 && !st().caught);    // 抓到以後對照就結束了，不要擋住後面的回覆
    const slot = (key, name, text) => h('div', {}, h('dt', {}, name), h('dd', { class: text ? (fresh === key ? 'is-new' : '') : 'is-empty' }, text || '還沒說清楚'));
    card.replaceChildren(h('h4', {}, '你的願望'), h('dl', {},
      slot('a', '目標', w.goal), slot('b', '完成的樣子', w.done?.t), slot('c', '先問過我', w.limit?.t)));
  }

  const ai = (...kids) => h('div', { class: 'rs-ai', tabindex: '-1', 'data-focus': '' }, h('span', { class: 'rs-who' }, 'AI 說'), kids);
  const me = (text) => h('div', { class: 'rs-me' }, h('span', { class: 'rs-who' }, '你可以這樣回'), h('p', {}, text));

  function askView() {
    const s = st();
    const w = wish();
    const [key, lead, question, options] = s.a === null
      ? ['a', '好，我一次問一題。', '第 1 題：最近一次出問題，發生了什麼事？', CASES.map((c) => c.pick)]
      : s.b === null
        ? ['b', w.c.ack, '第 2 題：弄好以後，你要看到什麼，才相信真的好了？', w.c.done.map((d) => d.t)]
        : ['c', '好，我會拿這個來檢查。', '最後一題：哪一種事，我一定要先問過你？', LIMITS.map((l) => l.t)];
    return [
      ai(h('p', {}, lead), h('p', { class: 'rs-ask' }, question)),
      h('p', { class: 'rs-tip' }, '選一個你的回答：'),
      h('div', { class: 'rs-opts' }, options.map((t, i) => h('button', { type: 'button', class: 'rs-opt', onclick: () => {
        st()[key] = i; fresh = key; said = null; tried = new Set(); store.save(); render(true);
      } }, t))),
    ];
  }

  // 這一次它說的每一句；off 是偏掉的那一句
  function lines() {
    const { round } = st();
    const w = wish();
    const out = [
      { k: '目標', t: round === 0 ? w.c.goalBad : w.c.goalOk, off: round === 0 },
      { k: '完成的樣子', t: round === 1 ? w.done.bad : w.done.ok, off: round === 1 },
      { k: '先問過你', t: w.limit.ok, off: false },
    ];
    if (round === 2) out.push({ k: '另外', t: EXTRA, off: true });
    return out;
  }

  function caughtInfo() {
    const { round } = st();
    const w = wish();
    return [
      { name: '它把流程當成目標了。', why: w.c.goalWhy, reply: `那是做法，不是我要的結果。我要的是：${w.goal}` },
      { name: '它把完成的樣子變鬆了。', why: w.done.why, reply: `這樣還不算完成。我要看到的是：${w.done.t}` },
      { name: '它自己加了你沒說的事。', why: '聽起來像好意，可是你沒有說要收訂金。', reply: '我沒有要收訂金，這一條拿掉。其他的都對。' },
    ][round];
  }

  function checkView() {
    const s = st();
    const list = lines();
    const lead = ['我用自己的話說一遍，你看對不對：', '抱歉，我改一下，再說一遍：', '懂了。我再說一遍：', '好，拿掉了。最後確認一次：'][s.round];
    const tip = s.caught ? null : h('p', { class: 'rs-tip' }, '哪一句不對就點它；都對，按下面的按鈕。');
    const opts = h('div', { class: 'rs-opts' }, list.map((l, i) => h('button', {
      type: 'button', disabled: s.caught, class: `rs-opt${s.caught && l.off ? ' is-off' : tried.has(i) ? ' is-fine' : ''}`, onclick: () => hit(l, i),
    }, h('b', {}, `${l.k}${s.caught && l.off ? '（這句偏了）' : tried.has(i) ? '（這句沒問題）' : ''}`), l.t)));
    if (s.caught) {
      const c = caughtInfo();
      const n = note({ tone: 'ok' });
      n.say(h('p', {}, h('strong', {}, `抓到了：${c.name}`), c.why));
      n.tabIndex = -1;
      n.dataset.focus = '';
      const box = ai(h('p', {}, lead));
      box.removeAttribute('data-focus');
      return [box, h('div', { style: { marginTop: '.5rem' } }, opts), n, me(c.reply),
        h('div', { class: 'rs-allok' }, h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => {
          s.round += 1; s.caught = false; said = null; tried = new Set(); store.save(); render(true);
        } }, '送出，請它再說一遍'))];
    }
    const fb = note({ tone: 'warn', text: said || '' });
    fb.hidden = !said;
    return [ai(h('p', {}, lead)), tip, opts, fb,
      h('div', { class: 'rs-allok' }, h('button', { type: 'button', class: 'ac-btn ac-btn--primary', 'data-allok': '', onclick: allOk }, '都對，可以開始了'))];
  }

  function hit(line, i) {
    const s = st();
    if (line.off) { s.caught = true; said = null; store.save(); render(true); return; }
    tried.add(i);
    said = s.round === LAST
      ? '這句跟你的願望一樣，只是換了說法。每一句都看過了嗎？都對，就可以讓它開始。'
      : '這句跟你的願望一樣，只是換了說法。再看看別句。';
    render();
    talk.querySelectorAll('.rs-opt')[i]?.focus({ preventScroll: true });
  }

  function allOk() {
    const s = st();
    if (s.round === LAST) { s.ok = true; said = null; store.save(); render(true); return; }
    said = '先等一下。有一句跟你的願望對不起來，再比一次。';
    render();
    talk.querySelector('[data-allok]')?.focus({ preventScroll: true });
  }

  function wishText() {
    const w = wish();
    return `請幫我處理店裡的訂位。\n目標：${w.goal}\n完成的樣子：${w.done.t}\n還有：${w.limit.t}\n動手之前，先用你自己的話說一遍給我聽。`;
  }

  function endView() {
    const copy = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: async () => {
      const ok = await copyText(wishText());
      copy.textContent = ok ? '已複製' : '複製失敗，請手動選取';
      setTimeout(() => { copy.textContent = '複製這段話'; }, 1600);
    } }, '複製這段話');
    return [
      ai(h('p', { class: 'rs-ask' }, '好，我開始了。')),
      h('p', { class: 'rs-tip' }, '你回答了三題，又抓到三種聽錯：'),
      h('ol', { class: 'rs-three' }, h('li', {}, '把流程當成目標'), h('li', {}, '把完成的樣子變鬆'), h('li', {}, '自己加了你沒說的事')),
      h('p', { class: 'rs-tip' }, '一開始只有「訂位老是出問題」一句話，現在變成這樣：'),
      h('div', { class: 'rs-wish' }, wishText()),
      copy,
    ];
  }

  render();
}
