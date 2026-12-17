// 放一萬個機器人：讀者先猜哪幾條規則會被弄壞，再把機器人放進結帳程式，然後重播任何一個，看它做了什麼。
// 全部在讀者的瀏覽器裡真的執行（_shared/lab2）。機器人的動作只由編號決定，所以數字和 runs/lab2.json 一樣，
// 存檔也只要記編號，不用記結果。
// 三個部分：規則牌（rules）、一格一個機器人的方格圖（canvas）、收據重播（replay）。
// 重播區可以指定編號；同一號叫第二次時，拿兩次算出來的步驟比對。課文裡的 #bot-編號 連結會直接打開重播區。
import { buggy, fixed } from '../../_shared/lab2/shop.js';
import { RULES, play, sweepInBatches } from '../../_shared/lab2/bots.js';

const SHOPS = { buggy, fixed };
const VER_NAME = { buggy: '原本的程式', fixed: '修好的程式' };
const COUNTS = [100, 1000, 10000];
const RATIO = 0.64;                           // 方格圖大約的高／寬
const MAX_SEED = 10000;
const SEEDS = [1, 6, 15, 62];                  // 現成的編號：四條規則各一個，和 runs/lab2.json 重播的是同四個
const GOODS = ['拿鐵', '蛋糕', '貝果', '紅茶'];  // 機器人買的東西只有價格和數量，品名是顯示用的

// 順序照 RULES；cat 是分類色的編號（--ac-cat-N）
const INFO = {
  付的錢不能是負的: { sub: '店裡不能倒貼客人', cat: 2 },
  分帳加起來要等於總額: { sub: '每個人付的加起來，一元都不能差', cat: 3 },
  退款不能是負的: { sub: '來退東西，不能反而要再掏錢', cat: 5 },
  退的錢不能比付的多: { sub: '付多少，最多就拿回多少', cat: 4 },
};
const INFO_CATS = RULES.map((r) => INFO[r].cat - 1);
const SHOWN = ['分帳加起來要等於總額', '付的錢不能是負的', '退的錢不能比付的多', '退款不能是負的'].map((r) => RULES.indexOf(r));

// 店裡原本的 5 個測試（和下載檔的 checkout.test.mjs 用同一組數字），在這裡也真的跑一次
const LATTE_CAKE = [{ price: 12000, qty: 1 }, { price: 8000, qty: 2 }];
const TESTS = [
  ['小計', (s) => s.subtotal(LATTE_CAKE) === 28000],
  ['打 9 折', (s) => s.applyCoupon(10000, { type: 'percent', value: 10 }) === 9000],
  ['折價券', (s) => s.applyCoupon(10000, { type: 'amount', value: 3000 }) === 7000],
  ['兩人平分', (s) => s.splitBill(10000, 2).join() === '5000,5000'],
  ['退一樣', (s) => { const o = s.createOrder(LATTE_CAKE, { type: 'percent', value: 10 }); return s.refundItem(o, 0) === 10800 && o.refunded === 10800; }],
];

const num = (n) => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('en-US');
const yuan = (n) => `${num(n)} 元`;
const frame = () => new Promise((r) => requestAnimationFrame(r));

const CSS = `
.bt { display: grid; grid-template-columns: minmax(0, 1fr); gap: .8rem; }
.bt p { margin: 0; }
.bt .ac-btn { min-height: 44px; }
.bt-till { display: flex; flex-wrap: wrap; align-items: center; gap: .3rem .55rem; padding: .5rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-ok-soft); font-size: .9rem; line-height: 1.5; }
.bt-till strong { color: var(--ac-fg); }
@container (max-width: 420px) { .bt-till { gap: .2rem .45rem; } .bt-till strong { flex-basis: 100%; } .bt-t { font-size: .84rem; } }
.bt-t { display: inline-flex; align-items: center; gap: .2rem; color: var(--ac-fg); white-space: nowrap; }
.bt-t svg { width: 14px; height: 14px; color: var(--ac-ok); }
.bt-t.is-bad svg { color: var(--ac-danger); }
.bt-head { display: grid; align-content: end; line-height: 1.6; }
.bt-ask { font-weight: 600; }
.bt-verdict { --c: var(--ac-danger); display: flex; gap: .35rem; }
.bt-verdict.is-ok { --c: var(--ac-ok); }
.bt-verdict strong { color: var(--c); }
.bt-verdict svg { display: block; width: 1.15rem; height: 1.6em; color: var(--c); stroke-width: 2.6; }
@container (max-width: 480px) { .bt-head { min-height: 3.2em; } }
.bt-cols { display: grid; grid-template-columns: minmax(0, 1fr); gap: .8rem; }
@container (min-width: 600px) { .bt-cols { grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); grid-template-rows: auto 1fr; align-items: start; gap: .8rem 1.1rem; } .bt-side { grid-area: 1 / 2 / 3 / 3; } }

.bt-rules { display: grid; gap: .5rem; margin: 0; padding: 0; list-style: none; }
.bt-rule { --c: var(--ac-fg-muted); position: relative; display: flex; align-items: center; gap: .6rem; min-height: 66px; margin: 0; padding: .45rem .55rem .45rem .85rem;
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); overflow: hidden; }
.bt-rule::before { content: ""; position: absolute; inset: 0 auto 0 0; width: 6px; background: var(--c); }
.bt-rule__t { position: relative; flex: 1; min-width: 0; line-height: 1.45; }
.bt-rule__t strong { display: block; font-size: 1rem; }
.bt-rule__t span { font-size: .86rem; color: var(--ac-fg-muted); }
@container (max-width: 290px) { .bt-rule__t span { display: block; min-height: 2.9em; } }
.bt-rule__t b { color: var(--c); font-variant-numeric: tabular-nums; }
.bt-rule .ac-btn { position: relative; flex: none; }
.bt-crack { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; opacity: 0; }
.bt-crack path { fill: none; stroke: var(--c); stroke-width: 1.4; vector-effect: non-scaling-stroke; stroke-linejoin: bevel; }
.bt-rule.is-broken { border-color: var(--c); }
.bt-rule.is-broken .bt-crack { opacity: .38; }
.bt-rule.is-hit { animation: bt-shake .38s var(--ac-ease); }
.bt-rule.is-hit .bt-crack path { stroke-dasharray: 260; animation: bt-crack .45s ease-out; }
.bt-rule.is-safe { border-color: var(--ac-ok); }
.bt-rule.is-safe::before { background: var(--ac-ok); }
.bt-rule.is-safe b { color: var(--ac-ok); }
.bt-guess { border-style: dashed; }
.bt-guess[aria-pressed="true"] { border-style: solid; border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-accent); font-weight: 700; }
@keyframes bt-shake { 0%, 100% { transform: none; } 20% { transform: translateX(-5px) rotate(-.5deg); } 45% { transform: translateX(5px) rotate(.5deg); } 70% { transform: translateX(-3px); } }
@keyframes bt-crack { from { stroke-dashoffset: 260; } to { stroke-dashoffset: 0; } }

.bt-ctl { display: grid; gap: .5rem; }
.bt-ctl__row { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem .6rem; }
.bt-ctl__row > span { font-size: .88rem; color: var(--ac-fg-muted); }
.bt .ac-choice__btn { min-height: 44px; }
.bt .bt-go { width: 100%; min-height: 48px; font-size: 1.02rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.bt .bt-go.is-again { font-size: .92rem; font-weight: 500; }
.bt-yard { position: relative; margin-top: .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); overflow: hidden; line-height: 0; }
.bt-yard canvas { display: block; touch-action: manipulation; }
.bt-yard.is-ready canvas { cursor: pointer; }
.bt-ring { position: absolute; border: 2px solid var(--ac-fg); border-radius: 4px; box-shadow: 0 0 0 2px var(--ac-bg); pointer-events: none; }
.bt-cap { min-height: 2.9em; margin-top: .4rem !important; font-size: .88rem; line-height: 1.45; color: var(--ac-fg-muted); }
.bt-pick { padding-top: .7rem; border-top: 1px dashed var(--ac-border-strong); display: flex; flex-wrap: wrap; align-items: center; gap: .4rem; font-size: .92rem; }
.bt-pick input { width: 5.4em; min-height: 44px; padding: .2rem .5rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: 1rem; text-align: center; }
.bt-pick input:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.bt-pick .ac-btn { min-width: 44px; }
.bt-pick__own { display: inline-flex; align-items: center; gap: .4rem; }
.bt-seed[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-accent); font-weight: 700; }
.bt-same { margin-top: .6rem !important; padding: .4rem .7rem; border-left: 3px solid var(--ac-ok); background: var(--ac-ok-soft); line-height: 1.6; }
.bt-same.is-off { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.bt-err { flex-basis: 100%; color: var(--ac-danger); }
.bt-sum .ac-wnote { margin: 0; }
.bt-next { display: flex; flex-wrap: wrap; gap: .5rem; }
.bt-sum .bt-next { margin-top: .6rem; }

.bt-rep { display: grid; grid-template-columns: minmax(0, 1fr); gap: .6rem; padding-top: .9rem; border-top: 1px solid var(--ac-border); }
.bt-rep h4 { display: flex; flex-wrap: wrap; align-items: center; gap: .1rem .5rem; margin: 0; font-size: 1.1rem; color: var(--ac-fg); }
.bt-rep h4:focus { outline: none; }
.bt-rep h4 small { font-size: .84rem; font-weight: 400; color: var(--ac-fg-muted); }
.bt-rep__cols { display: grid; grid-template-columns: minmax(0, 1fr); gap: .8rem; }
@container (min-width: 600px) { .bt-rep__cols { grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); grid-template-rows: auto 1fr; align-items: start; gap: .4rem 1.1rem; } .bt-rep__slip { grid-area: 1 / 2 / 3 / 3; } }
.bt-rep .ac-stepper { margin: 0; }
.bt-rep .ac-stepper .ac-btn { min-width: 44px; min-height: 44px; }
.bt-say { display: grid; grid-template-columns: 46px minmax(0, 1fr); gap: .6rem; align-items: start; margin-top: .6rem; min-height: 5.6rem; }
.bt-bot { width: 46px; height: 46px; color: var(--ac-accent); }
.bt-bot.is-bad { color: var(--ac-danger); }
.bt-say .ac-wnote { margin: 0; font-size: .97rem; }
.bt-why { margin-top: .6rem !important; line-height: 1.65; }
.bt-slip { position: relative; padding: .75rem .9rem 1.1rem; background: var(--ac-bg); border: 1px solid var(--ac-border-strong); border-bottom: 3px dotted var(--ac-border-strong); border-radius: 4px 4px 0 0; font-variant-numeric: tabular-nums; line-height: 1.5; }
.bt-slip__h { display: flex; justify-content: space-between; gap: .5rem; padding-bottom: .35rem; font-size: .84rem; color: var(--ac-fg-muted); }
.bt-g { padding: .4rem 0; border-top: 1px dashed var(--ac-border-strong); }
.bt-g.is-later { visibility: hidden; }
.bt-g.is-in { animation: bt-in .3s var(--ac-ease); }
.bt-g.is-now { margin: 0 -.45rem; padding-left: .45rem; padding-right: .45rem; background: var(--ac-accent-soft); }
.bt-g.is-bad { background: var(--ac-danger-soft); }
.bt-l { display: flex; align-items: baseline; gap: .6rem; }
.bt-l > span:first-child { flex: 1; min-width: 0; }
.bt-l small { color: var(--ac-fg-muted); font-size: .86em; }
.bt-l > span:last-child { white-space: nowrap; }
.bt-l.is-sub { font-size: .88rem; color: var(--ac-fg-muted); }
.bt-l.is-total { font-weight: 700; }
.bt-g.is-bad .is-key { color: var(--ac-danger); font-weight: 700; }
.bt-ppl { display: flex; flex-wrap: wrap; gap: .3rem; margin: .25rem 0; padding: 0; list-style: none; }
.bt-ppl li { display: inline-flex; align-items: center; gap: .2rem; margin: 0; padding: .05rem .45rem .05rem .3rem; border: 1px solid var(--ac-border-strong); border-radius: 999px; background: var(--ac-bg-elev); font-size: .86rem; }
.bt-ppl svg { width: 13px; height: 13px; color: var(--ac-fg-muted); }
.bt-stamp { position: absolute; left: 1rem; bottom: .55rem; padding: .1rem .55rem; border: 3px double var(--ac-danger); border-radius: 6px; background: var(--ac-bg-elev); color: var(--ac-danger); font-weight: 800; letter-spacing: .12em; transform: rotate(-7deg); }
.bt-stamp.is-in { animation: bt-stamp .32s cubic-bezier(.2, 1.4, .4, 1); }
.bt-slip__end { display: flex; align-items: center; justify-content: flex-end; height: 1.9rem; padding-left: 7.5rem; color: var(--ac-danger); font-size: .88rem; font-weight: 600; white-space: nowrap; }
.bt-small { font-size: .84rem; color: var(--ac-fg-muted); line-height: 1.55; }
.bt-foot { display: flex; justify-content: flex-end; }
@keyframes bt-in { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
@keyframes bt-stamp { from { opacity: 0; transform: rotate(-7deg) scale(2); } to { opacity: 1; transform: rotate(-7deg) scale(1); } }
@media (prefers-reduced-motion: reduce) { .bt-rule, .bt-crack path, .bt-g, .bt-stamp { animation: none !important; } }
`;

const CRACKS = [
  'M100 0 L86 22 L90 34 L72 52 L76 66 L58 100 M86 22 L70 14 L62 0 M72 52 L54 44 L44 52',
  'M62 0 L66 20 L58 38 L70 56 L64 74 L74 100 M58 38 L42 48 L34 70 M70 56 L86 60 L100 50',
  'M100 70 L84 62 L80 44 L64 40 L58 20 L46 0 M84 62 L78 82 L84 100 M64 40 L50 56 L52 78',
  'M48 100 L58 78 L54 62 L70 46 L68 28 L82 0 M54 62 L38 56 L30 36 M70 46 L88 52 L100 40',
];
const PERSON = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="8" cy="4.6" r="3"/><path d="M2 15c0-3.6 2.6-5.8 6-5.8s6 2.2 6 5.8z"/></svg>';
const BOT = `<svg viewBox="0 0 46 46" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M23 10V5"/><circle cx="23" cy="4" r="1.6" fill="currentColor"/><rect x="8" y="10" width="30" height="23" rx="6"/><path d="M4 19v6M42 19v6M15 41v-8M31 41v-8"/>
  <path class="ok" d="M17 19v3M29 19v3M17 27.5c3.5 2 8.500 2 12 0"/></svg>`;

const ruleOf = (r) => (r ? RULES.indexOf(r) + 1 : 0);   // 方格圖用的代號：0 是沒弄壞，1 到 4 是弄壞了 RULES 的第幾條

export function mount(el, ctx) {
  const { h, icons, choiceGroup, note } = ctx.lib;
  const calm = ctx.reducedMotion;
  ctx.css(CSS);

  // guess：猜會壞的規則（RULES 的索引）；ran：放過的組合（"版本:數量"）；rep：正在重播的 { ver, seed, step }
  const store = ctx.persist('bots', {
    default: { guess: [], n: 10000, ver: 'buggy', ran: [], rep: null },
    validate: (v) => Array.isArray(v?.guess) && Array.isArray(v.ran) && COUNTS.includes(v.n) && v.ver in SHOPS
      && (v.rep === null || (v.rep.ver in SHOPS && v.rep.seed >= 1 && v.rep.seed <= MAX_SEED)),
  });
  const S = () => store.get();
  const key = () => `${S().ver}:${S().n}`;
  const hasRun = () => S().ran.includes(key());

  let grid = new Uint8Array(0);   // 每個機器人的結果（ruleOf 的代號）
  let done = 0;                   // 已經結帳的有幾個
  let broken = [];                // sweepInBatches 交出來的 [{ rule, count, seed }]
  let running = false;
  let job = 0;                    // 換了組合就加 1，舊的那一輪自己停下來

  // ---- 畫面 ----
  const till = h('div', { class: 'bt-till' });
  // 問題和結果輪流放在規則牌上面的同一個位置：手機上規則牌和方格圖就占滿一個畫面，結果寫在下面要再捲才看得到。
  // 窄的時候固定留兩行高，放完換成結果時版面不會跳。
  const ask = h('p', { class: 'bt-ask' });
  const verdict = h('p', { class: 'bt-verdict', role: 'status' });
  const head = h('div', { class: 'bt-head' }, ask, verdict);
  const cards = SHOWN.map((i, k) => {
    const name = RULES[i];
    const sub = h('span', {});
    const guess = h('button', { type: 'button', class: 'ac-btn bt-guess', 'aria-label': `我猜「${name}」會壞`, onclick: () => toggleGuess(i) }, '我猜會壞');
    const go = h('button', { type: 'button', class: 'ac-btn', 'aria-label': `看它怎麼壞的：${name}`, onclick: () => openReplay({ ver: S().ver, seed: found(i).seed }) }, '看它怎麼壞的');
    const li = h('li', { class: 'bt-rule' }, h('div', { class: 'bt-rule__t' }, h('strong', {}, name), sub), guess, go);
    li.insertAdjacentHTML('afterbegin', `<svg class="bt-crack" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${CRACKS[k]}"/></svg>`);
    return { i, li, sub, guess, go };
  });
  const verPick = choiceGroup([{ id: 'buggy', label: '原本的' }, { id: 'fixed', label: '修好的' }], { label: '結帳程式', value: S().ver, onChange: (v) => { S().ver = v; changed(); } });
  const verRow = h('div', { class: 'bt-ctl__row' }, h('span', {}, '結帳程式'), verPick.el);
  const nPick = choiceGroup(COUNTS.map((n) => ({ id: String(n), label: num(n) })), { label: '放幾個機器人', value: String(S().n), onChange: (v) => { S().n = Number(v); changed(); } });
  const goBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary bt-go', onclick: () => { if (!running) release(); } });
  const canvas = h('canvas', { role: 'img' });
  const ring = h('div', { class: 'bt-ring', hidden: true });
  const yard = h('div', { class: 'bt-yard' }, canvas, ring);
  const cap = h('p', { class: 'bt-cap' });
  const seedIn = h('input', { type: 'number', inputmode: 'numeric', min: 1, max: MAX_SEED, step: 1, 'aria-label': '機器人的編號，1 到 10,000' });
  const seedErr = h('span', { class: 'bt-err', role: 'alert', hidden: true }, '請輸入 1 到 10,000 的整數。');
  const seedBtns = SEEDS.map((n) => h('button', { type: 'button', class: 'ac-btn bt-seed', 'aria-label': `第 ${n} 號`, onclick: () => callBot(n) }, String(n)));
  const pick = h('form', { class: 'bt-pick', novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const n = Number(seedIn.value);
    seedErr.hidden = Number.isInteger(n) && n >= 1 && n <= MAX_SEED;
    if (seedErr.hidden) callBot(n);
  } }, h('span', {}, '叫哪一號來：'), seedBtns, h('span', { class: 'bt-pick__own' }, '第', seedIn, '號', h('button', { type: 'submit', class: 'ac-btn' }, '重播')), seedErr);
  const sum = note({ tone: 'info' });
  const sumNext = h('div', { class: 'bt-next' });
  const sumBox = h('div', { class: 'bt-sum' }, sum, sumNext);
  const rep = h('section', { class: 'bt-rep', hidden: true, 'aria-label': '重播一個機器人' });
  const resetBtn = h('button', { type: 'button', class: 'ac-btn', onclick: () => { job++; running = false; store.reset(); closeReplay(); changed(); goBtn.focus({ preventScroll: true }); } }, '全部重來');
  const rulesEl = h('ul', { class: 'bt-rules', 'aria-label': '四條規則' }, cards.map((c) => c.li));
  el.append(h('div', { class: 'bt' }, till, head,
    h('div', { class: 'bt-cols' }, rulesEl,
      h('div', { class: 'bt-side' }, h('div', { class: 'bt-ctl' }, verRow, h('div', { class: 'bt-ctl__row' }, h('span', {}, '放幾個'), nPick.el), goBtn), yard, cap),
      sumBox), rep, h('div', { class: 'bt-foot' }, resetBtn)));

  const found = (i) => broken.find((b) => b.rule === RULES[i]);

  function toggleGuess(i) {
    const g = S().guess;
    if (g.includes(i)) g.splice(g.indexOf(i), 1); else g.push(i);
    store.save();
    renderCards();
  }

  // 換了程式或數量：放過的組合直接算出結果，沒放過的就回到「在門口等」
  function changed() {
    store.save();
    job++;
    running = false;
    broken = []; done = 0; grid = new Uint8Array(S().n);
    if (hasRun()) run(false); else render();
  }

  function release() {
    if (!S().ran.includes(key())) S().ran.push(key());
    store.save();
    closeReplay();
    goBtn.focus({ preventScroll: true });
    run(!calm);
    keepInView(head, yard);
  }

  // ---- 放機器人 ----
  // 每一格畫面最多算 12 毫秒就交還給瀏覽器，慢的手機也不會卡住。paced 是有動畫的那一種：
  // 一開始一個一個放，後面越放越快，看得出是誰先弄壞的；不要動畫時就能算多快算多快。
  async function run(paced) {
    const my = ++job;
    const { n, ver } = S();
    const shop = SHOPS[ver];
    const length = n === 100 ? 2200 : 3000;
    const batches = sweepInBatches(shop, n, paced ? Math.max(1, n / 1000) : 250);
    running = true; done = 0; broken = []; grid = new Uint8Array(n);
    let work = 0;
    render();
    const t0 = performance.now();
    while (done < n) {
      await frame();
      if (my !== job || ctx.signal.aborted) return;
      const start = performance.now();
      const target = paced ? Math.ceil(n * Math.min(1, (start - t0) / length) ** 2.4) : n;
      const from = done;
      while (done < target && performance.now() - start < 12) {
        const { value } = batches.next();
        for (let seed = done + 1; seed <= value.done; seed++) grid[seed - 1] = ruleOf(play(shop, seed).rule);
        ({ done, broken } = value);
      }
      work += performance.now() - start;
      paint(from, done);
      renderCards(paced);
      goBtn.textContent = `結帳中…… ${num(done)} 個`;
    }
    running = false;
    render(false);                           // 每一格剛剛都畫好了，不用整張重畫
    say(paced ? work : 0);
  }

  // ---- 方格圖：一格一個機器人，從左上角的 1 號開始排 ----
  // 格子用整數個像素，每一格才會一樣大。三種數量的格子大小不同，圖的高度取最高的那一個，換數量時版面不會跳。
  let geo = { cell: 1, cols: 1, ox: 0, oy: 0, dpr: 1 };
  function fit() {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.floor(yard.clientWidth * dpr);
    if (!w) return;
    const plan = (n) => {
      const cell = Math.ceil(Math.sqrt((w * w * RATIO) / n));
      const cols = Math.floor(w / cell);
      return { cell, cols, high: Math.ceil(n / cols) * cell };
    };
    const high = Math.max(...COUNTS.map((n) => plan(n).high));
    const { cell, cols, high: mine } = plan(S().n);
    geo = { cell, cols, dpr, ox: Math.floor((w - cols * cell) / 2), oy: Math.floor((high - mine) / 2) };
    canvas.width = w; canvas.height = high;
    Object.assign(canvas.style, { width: `${w / dpr}px`, height: `${high / dpr}px` });
    paint(0, S().n);
    placeRing();
  }
  function paint(from, to) {
    const g = canvas.getContext('2d');
    const { cell, cols, ox, oy } = geo;
    const c = ctx.theme.colors();
    const gap = Math.max(1, Math.round(cell * 0.16));
    const w = cell - gap;
    const colors = INFO_CATS.map((i) => c.cats[i]);
    let last = '';
    if (from === 0 && to === S().n) g.clearRect(0, 0, canvas.width, canvas.height);
    for (let k = from; k < to; k++) {
      const x = ox + (k % cols) * cell;
      const y = oy + Math.floor(k / cols) * cell;
      const bad = k < done && grid[k];
      const kind = k >= done ? 'wait' : bad ? `bad${bad}` : 'fine';
      if (kind !== last || cell >= 16) {     // 換顏色比畫一格慢得多，一樣的就不重設
        last = kind;
        g.globalAlpha = kind === 'fine' ? 0.42 : 1;
        g.fillStyle = kind === 'wait' ? c['border-strong'] : bad ? colors[bad - 1] : c.accent;
      }
      if (k < done) g.clearRect(x, y, cell, cell);
      if (cell < 16) g.fillRect(x, y, w, w); else face(g, x + gap / 2, y + gap / 2, w, bad, c.bg);
    }
    g.globalAlpha = 1;
  }
  // 只有 100 個的時候格子夠大，畫成機器人的臉
  function face(g, x, y, w, bad, hole) {
    const u = w / 10;
    g.fillRect(x + 4.4 * u, y, 1.2 * u, 2.4 * u);
    g.beginPath(); g.roundRect ? g.roundRect(x + u, y + 2 * u, 8 * u, 7 * u, 1.6 * u) : g.rect(x + u, y + 2 * u, 8 * u, 7 * u); g.fill();
    g.globalAlpha = 1; g.fillStyle = hole;
    g.fillRect(x + 2.8 * u, y + 4 * u, 1.3 * u, 1.6 * u);
    g.fillRect(x + 5.9 * u, y + 4 * u, 1.3 * u, 1.6 * u);
    if (bad) g.fillRect(x + 3 * u, y + 7 * u, 4 * u, 0.9 * u);
  }
  // 取最近的一格：手指按在格線上、邊緣，或最後一排後面的空白，也算按到旁邊那一個
  function seedAt(e) {
    const r = canvas.getBoundingClientRect();
    const near = (px, o, max) => Math.min(max, Math.max(0, Math.floor((px * geo.dpr - o) / geo.cell)));
    const n = S().n;
    const col = near(e.clientX - r.left, geo.ox, geo.cols - 1);
    const k = near(e.clientY - r.top, geo.oy, Math.ceil(n / geo.cols) - 1) * geo.cols + col;
    return (k < n ? k : k - geo.cols) + 1;
  }
  // 一格只有幾個像素：用滑鼠時以「滑過時說的那一號」為準，按下去才會是同一個
  let hover = null;
  canvas.addEventListener('click', (e) => {
    const seed = !running && hasRun() ? hover ?? seedAt(e) : null;
    if (seed) openReplay({ ver: S().ver, seed });
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || running || !hasRun()) return;
    const seed = hover = seedAt(e);
    const hit = seed && RULES[grid[seed - 1] - 1];
    cap.textContent = seed ? `第 ${num(seed)} 號：${hit ? `弄壞了「${hit}」` : '沒有弄壞規則'}。按下去重播。` : capText();
  });
  canvas.addEventListener('pointerleave', () => { hover = null; cap.textContent = capText(); });
  function placeRing() {
    const r = S().rep;
    const on = r && hasRun() && r.seed <= S().n;
    ring.hidden = !on;
    if (!on) return;
    const { cell, cols, ox, oy, dpr } = geo;
    const d = Math.max(14, cell / dpr);
    const at = (i, o) => `${Math.max(0, (o + (i + 0.5) * cell) / dpr - d / 2)}px`;
    Object.assign(ring.style, { width: `${d}px`, height: `${d}px`, left: at((r.seed - 1) % cols, ox), top: at(Math.floor((r.seed - 1) / cols), oy) });
  }

  // ---- 規則牌、按鈕、說明 ----
  const capText = () => {
    const n = num(S().n);
    if (running) return '每一格是一個機器人。';
    if (!hasRun()) return `一格是一個機器人，${n} 個都在門口等。`;
    return `一格是一個機器人。${broken.length ? '顏色鮮豔的弄壞了規則（只記第一條），淡色的沒有。' : '這次全部都是淡色。'}隨便按一格，看它做了什麼。`;
  };
  function renderCards(shake = false) {
    const ran = hasRun();
    for (const c of cards) {
      const b = found(c.i);
      const wasBroken = c.li.classList.contains('is-broken');
      c.li.style.setProperty('--c', ran && !b ? 'var(--ac-border-strong)' : `var(--ac-cat-${INFO[RULES[c.i]].cat})`);
      c.li.classList.toggle('is-broken', !!b);
      c.li.classList.toggle('is-safe', ran && !running && !b);
      if (shake && b && !wasBroken) c.li.classList.add('is-hit');
      if (!b) c.li.classList.remove('is-hit');
      c.guess.hidden = ran;
      c.go.hidden = !ran || !b;
      c.go.style.visibility = running ? 'hidden' : '';
      const g = S().guess.includes(c.i);
      c.guess.setAttribute('aria-pressed', String(g));
      if (!ran) c.sub.textContent = INFO[RULES[c.i]].sub;
      else if (b) c.sub.replaceChildren(h('b', {}, num(b.count)), ' 個機器人弄壞它');
      else c.sub.replaceChildren(running ? '還沒有人弄壞' : h('b', {}, '沒有人弄壞'));
    }
  }
  function render(redraw = true) {
    const s = S();
    const ran = hasRun();
    const shop = SHOPS[s.ver];
    const results = TESTS.map(([t, f]) => [t, f(shop)]);
    const pass = results.filter((x) => x[1]).length;
    till.replaceChildren(h('strong', {}, `${VER_NAME[s.ver]}，5 個測試${pass === 5 ? '全部通過' : `通過 ${pass} 個`}：`),
      ...results.map(([t, good]) => h('span', { class: `bt-t${good ? '' : ' is-bad'}`, html: good ? icons.check : icons.x }, t)));
    ask.hidden = ran && !running;
    if (!ask.hidden) verdict.replaceChildren();
    ask.textContent = ran || s.ran.length ? '四條沒寫在程式裡的規則：' : '這四條規則，程式裡一條都沒寫。你猜哪幾條會被機器人弄壞？';
    renderCards();
    verRow.hidden = !s.ran.length;
    verPick.set(s.ver); nPick.set(String(s.n));
    goBtn.classList.toggle('ac-btn--primary', running || !ran);
    goBtn.classList.toggle('is-again', ran && !running);
    if (running) goBtn.setAttribute('aria-disabled', 'true'); else goBtn.removeAttribute('aria-disabled');
    goBtn.textContent = running ? '結帳中……' : ran ? '再放一次' : `放出 ${num(s.n)} 個機器人`;
    yard.classList.toggle('is-ready', ran && !running);
    canvas.setAttribute('aria-label', !ran ? `${num(s.n)} 個機器人在等著結帳` : running ? '機器人結帳中'
      : `${num(s.n)} 個機器人的結果：${broken.length ? broken.map((b) => `${num(b.count)} 個弄壞「${b.rule}」`).join('，') : '沒有人弄壞規則'}`);
    cap.textContent = capText();
    sumBox.hidden = !ran || running;
    resetBtn.disabled = !s.ran.length && !s.guess.length && !s.rep;
    if (redraw) fit(); else placeRing();
  }

  // 放完之後：結果寫在規則牌上面，補充的話和下一步寫在下面
  const btn = (text, fn, main) => h('button', { type: 'button', class: `ac-btn${main ? ' ac-btn--primary' : ''}`, onclick: fn }, text);
  function conclude(good, strong, rest = '') {
    verdict.classList.toggle('is-ok', good);
    verdict.replaceChildren(h('span', { html: good ? icons.check : icons.x, 'aria-hidden': 'true' }), h('span', {}, h('strong', {}, strong), rest));
  }
  function say(work) {
    const s = S();
    if (s.ver === 'buggy') {
      const hit = s.guess.filter((i) => found(i)).length;
      const g = !s.guess.length ? '' : hit === broken.length ? '你全部猜中。' : `你猜了 ${s.guess.length} 條，另外 ${broken.length - hit} 條也壞了。`;
      conclude(false, '四條規則都被弄壞了。', g);
      sum.say(`原本的 5 個測試一條都沒抓到。${work ? `電腦真正在算的時間${work < 10 ? '不到 0.01 秒' : `大約 ${(work / 1000).toFixed(2)} 秒`}，其他時間是放慢給你看的。` : ''}`);
    } else {
      conclude(true, `同一批 ${num(s.n)} 個機器人，這次沒有人弄壞規則。`);
      sum.say('這只說明這四條規則、這種機器人沒出事。還有哪些沒試到，課文後面會講。');
    }
    sayNext();
  }
  function sayNext() {
    if (S().ver === 'buggy') {
      sumNext.replaceChildren(
        btn('看看分帳怎麼壞的', () => openReplay({ ver: 'buggy', seed: found(RULES.indexOf('分帳加起來要等於總額')).seed }), !S().rep),
        btn('換上修好的程式，再放同一批', () => { S().ver = 'fixed'; store.save(); release(); }, !!S().rep));
    } else {
      sumNext.replaceChildren(btn('換回原本的程式', () => { S().ver = 'buggy'; changed(); }));
    }
  }

  // 上緣或下緣跑到畫面外時，把上緣捲到頁首下面
  function keepInView(top, bottom) {
    const a = top.getBoundingClientRect().top;
    const b = bottom.getBoundingClientRect().bottom;
    if (a < 64 || b > window.innerHeight - 8) window.scrollBy({ top: a - 72, behavior: calm ? 'auto' : 'smooth' });
  }

  // ---- 重播 ----
  let cur = null;       // 正在重播的 { ver, seed, rule, events }
  let player = null;
  let parts = null;     // 重播區裡要更新的元素
  let from = null;      // 從課文的連結過來時，記得是哪個連結
  const calls = new Map();   // 叫過誰："版本:編號" → { times, log }，log 是上一次每一步的資料
  const good = (k) => GOODS[k] ?? `第 ${k + 1} 樣`;

  /** 照目前重播用的那一版，叫指定編號的機器人來 */
  const callBot = (seed) => openReplay({ ver: cur.ver, seed });

  function openReplay({ ver, seed, step = 0 }, { quiet = false } = {}) {
    cur = { ver, seed, ...play(SHOPS[ver], seed) };
    // 每次都重新算一遍，再和上一次比
    const prev = calls.get(`${ver}:${seed}`);
    const log = JSON.stringify([cur.events, cur.rule]);
    cur.times = (prev?.times ?? 0) + 1;
    cur.same = prev?.log === log;
    calls.set(`${ver}:${seed}`, { times: cur.times, log });
    S().rep = { ver, seed, step };
    store.save();
    if (!parts) buildReplay();
    rep.hidden = false;
    parts.title.replaceChildren(`第 ${num(seed)} 號機器人`, h('small', {}, VER_NAME[ver]));
    player.setCount(cur.events.length);
    if (step) player.go(step, 'reset');
    placeRing();
    seedIn.value = seed;
    seedErr.hidden = true;
    seedBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(SEEDS[i] === seed)));
    parts.back.hidden = !from;
    resetBtn.disabled = false;
    if (quiet) return;
    if (hasRun() && !running) sayNext();
    parts.title.focus({ preventScroll: true });
    rep.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
    if (!calm) player.play();
  }
  function closeReplay() {
    player?.pause();
    rep.hidden = true;
    from = null;
    calls.clear();
    S().rep = null;
    store.save();
    ring.hidden = true;
  }
  function buildReplay() {
    const title = h('h4', { tabindex: '-1' });
    const bot = h('span', { class: 'bt-bot', html: BOT });
    const text = note({ tone: 'info' });
    const why = h('p', { class: 'bt-why' });
    const same = h('p', { class: 'bt-same', role: 'status' });
    const back = h('button', { type: 'button', class: 'ac-btn', hidden: true, style: { justifySelf: 'start' }, onclick: () => { player.pause(); from.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); from.focus({ preventScroll: true }); } }, '回到剛才讀的地方 ↓');
    const next = h('div', { class: 'bt-next' });
    const slip = h('div', { class: 'bt-slip', role: 'group', 'aria-label': '這個機器人的收據' });
    parts = { title, bot, text, why, same, next, slip, back };
    const stage = h('div', {});
    rep.append(title, h('div', { class: 'bt-rep__cols' }, stage,
      h('div', { class: 'bt-rep__slip' }, slip, h('p', { class: 'bt-small', style: { marginTop: '.5rem' } }, '價格、數量、折價券都是隨機決定的，所以會有 1 元的拿鐵。品名是我們幫它取的。')), next), pick, back);
    player = ctx.stepper({ count: 1, render: renderStep, interval: 3000, keys: rep, showReset: false });
    // 自己按上一步、下一步的時候，停止自動播放
    player.el.addEventListener('click', (e) => { if (e.target.closest('.ac-stepper__next, .ac-stepper__prev')) player.pause(); }, { capture: true, signal: ctx.signal });
    stage.append(player.el, h('div', { class: 'bt-say' }, bot, h('div', {}, text, why, same)));
  }

  function renderStep(i, { animate, via }) {
    if (!cur || !parts) return;
    const { events, rule, ver, seed } = cur;
    const last = i === events.length - 1;
    const bad = last && !!rule;
    if (via !== 'init') { S().rep = { ver, seed, step: i }; store.save(); }
    parts.text.say(ctx.lib.escapeHtml(tell(i)), bad ? 'bad' : last ? 'ok' : 'info');
    parts.bot.classList.toggle('is-bad', bad);
    parts.why.hidden = !last;
    if (bad) parts.why.replaceChildren(h('strong', {}, '為什麼？'), reason());
    else parts.why.textContent = last ? `${events.length} 步都走完了，沒有弄壞任何規則。${fixedOf()}` : '';
    const { times, same } = cur;
    parts.same.hidden = !last || times < 2;
    parts.same.classList.toggle('is-off', !same);
    parts.same.textContent = parts.same.hidden ? '' : same ? `這是第 ${times} 次叫第 ${num(seed)} 號來。和上一次比，${events.length} 步的每個數字都一樣。` : `這是第 ${times} 次叫第 ${num(seed)} 號來，和上一次不一樣。`;
    parts.slip.replaceChildren(
      h('div', { class: 'bt-slip__h' }, h('span', {}, '小咖啡店'), h('span', {}, `第 ${num(seed)} 號`)),
      ...events.map((e, k) => h('div', { class: `bt-g${k > i ? ' is-later' : ''}${k === i ? ' is-now' : ''}${k === i && bad ? ' is-bad' : ''}${k === i && animate ? ' is-in' : ''}` }, lines(e, k))),
      ...(rule ? [h('div', { class: 'bt-slip__end' }, bad ? rule : '')] : []),
      ...(bad ? [h('div', { class: `bt-stamp${animate ? ' is-in' : ''}` }, '規則破了')] : []));
    parts.next.hidden = !last;
    parts.next.replaceChildren(...(!last ? [] : ver === 'buggy' && rule
      ? [btn('用修好的程式，重播同一號', () => openReplay({ ver: 'fixed', seed }), true), btn('同一號再來一次', () => callBot(seed)), btn('再看一個弄壞這條的', () => openReplay({ ver, seed: another(ver, seed, rule) }))]
      : [btn(ver === 'fixed' ? '用原本的程式，重播同一號' : '看下一個機器人', () => openReplay(ver === 'fixed' ? { ver: 'buggy', seed } : { ver, seed: seed % MAX_SEED + 1 }))]));
  }
  /** 修好的程式沒出事時，補一句同一號在原本的程式弄壞過什麼 */
  function fixedOf() {
    const was = cur.ver === 'fixed' && play(buggy, cur.seed).rule;
    return was ? `同一號在原本的程式，弄壞過「${was}」。` : '';
  }
  function another(ver, seed, rule) {
    for (let k = 1; k <= MAX_SEED; k++) {
      const s = (seed + k - 1) % MAX_SEED + 1;
      if (play(SHOPS[ver], s).rule === rule) return s;
    }
    return seed;
  }

  // 收據上的一段。key 是出事時要標紅的那一行
  function lines(e, k) {
    const line = (a, b, cls = '') => h('div', { class: `bt-l ${cls}` }, h('span', {}, a), h('span', {}, b));
    if (e.type === 'buy') {
      return [...e.items.map((x, j) => line([good(j), ' ', h('small', {}, `${num(x.price)} 元 × ${x.qty}`)], num(x.price * x.qty))),
        line('小計', yuan(e.subtotal), 'is-sub'),
        line(e.coupon ? '折價券' : '沒有折價券', !e.coupon ? '' : e.coupon.type === 'percent' ? `少付 ${e.coupon.value}%` : `折 ${yuan(e.coupon.value)}`, 'is-sub')];
    }
    if (e.type === 'pay') return line('付的錢', yuan(e.paid), 'is-total is-key');
    if (e.type === 'split') {
      return [line(e.people === 1 ? '1 個人付' : `${e.people} 個人平分`, ''),
        h('ul', { class: 'bt-ppl' }, e.shares.map((x) => h('li', { html: PERSON }, num(x)))),
        line('加起來', yuan(e.collected), 'is-total is-key')];
    }
    const times = cur.events.slice(0, k + 1).filter((x) => x.type === 'refund' && x.index === e.index).length;
    return [line([`退掉${good(e.index)}`, times > 1 ? h('small', {}, `（第 ${times} 次）`) : null], yuan(e.amount), e.amount < 0 ? 'is-total is-key' : 'is-total'),
      line(`付了 ${yuan(e.paid)}，到現在退了`, yuan(e.refunded), e.amount < 0 ? 'is-sub' : 'is-sub is-key')];
  }

  // 這一步用白話怎麼說
  function tell(i) {
    const { events, rule } = cur;
    const e = events[i];
    const bad = !!rule && i === events.length - 1;
    if (e.type === 'buy') {
      const c = e.coupon;
      return `買了 ${e.items.length} 樣東西，小計 ${yuan(e.subtotal)}。${!c ? '沒有折價券。' : `拿出一張折價券，${c.type === 'percent' ? (c.value === 100 ? '整張帳單免費' : `可以少付 ${c.value}%`) : `可以折 ${yuan(c.value)}`}。`}`;
    }
    if (e.type === 'pay') {
      if (bad) return `折價券比帳單還大，程式照樣減下去，算出 ${yuan(e.paid)}。店裡要倒貼客人 ${yuan(-e.paid)}。`;
      return e.paid === 0 ? '折完是 0 元，不用付錢。' : `付了 ${yuan(e.paid)}。到這裡都正常。`;
    }
    if (e.type === 'split') {
      if (bad) {
        const d = e.collected - e.paid;
        return `${e.people} 個人各付 ${yuan(e.shares[0])}，加起來是 ${yuan(e.collected)}。可是帳單是 ${yuan(e.paid)}，${d > 0 ? `多收了 ${yuan(d)}` : `少收了 ${yuan(-d)}`}。`;
      }
      return e.people === 1 ? `一個人付，${yuan(e.paid)}。` : `${e.people} 個人平分，加起來是 ${yuan(e.collected)}，跟帳單一樣。`;
    }
    const before = events.slice(0, i).some((x) => x.type === 'refund' && x.index === e.index);
    if (bad && e.amount < 0) return `客人來退${good(e.index)}，程式算出退款 ${yuan(e.amount)}。客人東西退了，還要再掏 ${yuan(-e.amount)}。`;
    if (bad) return `${before ? '又' : ''}退了${before ? '一次' : ''}${good(e.index)}，拿走 ${yuan(e.amount)}。客人只付了 ${yuan(e.paid)}，卻一共拿回 ${yuan(e.refunded)}。`;
    if (before && e.amount === 0 && cur.ver === 'fixed') return `又來退一次${good(e.index)}。已經退過了，程式只退 0 元。`;
    return `${before ? '又' : ''}退了${before ? '一次' : ''}${good(e.index)}，拿回 ${yuan(e.amount)}。`;
  }

  // 出事的原因：從這個機器人做過的事推出來
  function reason() {
    const { events, rule } = cur;
    const e = events[events.length - 1];
    const buy = events[0];
    if (rule === '付的錢不能是負的') return '程式只做了一個減法，沒有人告訴它「最低就是 0 元」。';
    if (rule === '分帳加起來要等於總額') return `${num(e.paid)} 元除以 ${e.people} 個人，除不盡。程式把每個人的錢四捨五入，就湊不回原來的數字。`;
    if (rule === '退款不能是負的') return `這張折價券整張帳單只能折一次 ${yuan(buy.coupon.value)}。程式卻在退每一樣東西時，都再扣一次。`;
    const seen = new Set();
    let once = 0;
    for (const x of events) if (x.type === 'refund' && !seen.has(x.index)) { seen.add(x.index); once += x.amount; }
    return once > e.paid
      ? '每樣東西分開打折、分開四捨五入，每一樣多出一點點，加起來就超過了。'
      : '同一樣東西退了兩次，程式沒有檢查它退過了沒。';
  }

  // 課文裡的「叫第 15 號來」：連到這裡，直接開始重播。沒有 JavaScript 時，同一個連結會跳到替代內容的表格
  ctx.on(document, 'click', (e) => {
    const a = e.target.closest?.('a[href^="#bot-"]');
    const seed = Number(a?.hash.slice(5));
    if (running || !(Number.isInteger(seed) && seed >= 1 && seed <= MAX_SEED)) return;
    e.preventDefault();
    from = a;
    openReplay({ ver: 'buggy', seed });
  });

  // ---- 開始 ----
  const offTheme = ctx.onThemeChange(() => paint(0, S().n));
  let lastW = 0;
  ctx.onResize(({ width }) => { if (Math.abs(width - lastW) > 0.5) { lastW = width; fit(); } });
  grid = new Uint8Array(S().n);
  render();
  if (hasRun()) run(false);
  if (S().rep) openReplay(S().rep, { quiet: true });
  return () => { job++; offTheme(); };
}
