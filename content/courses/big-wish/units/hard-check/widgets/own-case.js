// 自己出一題：讀者寫一筆訂單，在瀏覽器裡真的執行原版加七份成果（_shared/lab1/versions.js），看誰和原版不一樣。
// 這裡不用錄好的結果。不同瀏覽器處理怪日期的方式可能不同，所以結果可能和 judge.js 的紀錄不一樣，畫面上有說明。

import { VERSIONS } from '../../_shared/lab1/versions.js';
import { BOARD_CSS, RESULTS, answerText, board } from './judge.js';

// 程式裡的 12000 會印成 120.00
const MENU = [{ sku: 'latte', name: '拿鐵', price: 12000 }, { sku: 'cake', name: '蛋糕', price: 9000 }];
const ITEMS = [['latte', '拿鐵（120 元）'], ['cake', '蛋糕（90 元）'], ['gone', '菜單上沒有的東西']];
// 點了就填進去，馬上考。why 是這個日期怪在哪裡，考完會顯示。
const IDEAS = [
  { t: '普通的一天', at: '2026-03-05T10:00:00.000Z', why: '這是對照用的：平常的日期，大家應該都對。' },
  { t: '6 月 31 日', at: '2026-06-31T10:00:00.000Z', why: '6 月只有 30 天。' },
  { t: '2026 年 2 月 29 日', at: '2026-02-29T10:00:00.000Z', why: '2026 年不是閏年，2 月只有 28 天。' },
  { t: '晚上 25 點', at: '2026-03-01T25:00:00.000Z', why: '一天最多到 24 點。有些店會把凌晨 1 點寫成 25 點。' },
  { t: '明天', at: '明天', why: '人看得懂，程式不知道是哪一天。' },
  { t: '3/1', at: '3/1', why: '沒寫年份，瀏覽器得自己猜。我們試過：Chrome 猜 2001 年，Firefox 說看不懂。' },
];
const FIRST = { at: '2026-06-31T10:00:00.000Z', sku: 'latte', qty: '1' };

const CSS = `${BOARD_CSS}
.oc { display: grid; gap: .8rem; }
.oc p { margin: 0; }
.oc-kicker { font-size: .85rem; color: var(--ac-fg-muted); margin: 0 0 .35rem !important; }
.oc-ideas { display: flex; flex-wrap: wrap; gap: .4rem; }
.oc-idea { min-height: 40px; padding: .3rem .8rem; border: 1px solid var(--ac-border-strong); border-radius: 999px; background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .9rem; cursor: pointer; }
.oc-idea:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.oc-idea[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-accent); font-weight: 700; }
.oc-idea:focus-visible, .oc input:focus-visible, .oc select:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.oc-cols { display: grid; gap: .9rem; }
@container (min-width: 640px) { .oc-cols { grid-template-columns: minmax(0, 1fr) minmax(0, 1.08fr); gap: 1.1rem; align-items: start; } .oc .jd-tile { min-height: 60px; } }
.oc-form { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); gap: .6rem; }
.oc-form label { display: grid; gap: .2rem; font-size: .85rem; font-weight: 600; color: var(--ac-fg); min-width: 0; }
.oc-form .oc-wide { grid-column: 1 / -1; }
.oc-form small { font-weight: 400; color: var(--ac-fg-muted); line-height: 1.5; }
.oc input, .oc select { width: 100%; min-width: 0; min-height: 42px; padding: .35rem .6rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: 1rem; font-weight: 400; }
.oc input[aria-invalid="true"] { border-color: var(--ac-danger); box-shadow: inset 0 0 0 1px var(--ac-danger); }
.oc input.oc-at { font-family: var(--ac-font-mono); font-size: 1rem; }
.oc .ac-btn { min-height: 42px; white-space: normal; }
.oc-acts { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: .5rem; }
.oc-out { scroll-margin: 5rem 0 4.5rem; display: grid; gap: .5rem; line-height: 1.6; font-size: .95rem; }
.oc .ac-wnote { margin: 0; }
.oc .jd-ans { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.oc .jd-ans li { display: grid; grid-template-columns: 5.4rem minmax(0, 1fr); gap: .5rem; margin: 0; }
.oc .jd-ans li.is-out b { color: var(--ac-danger); }
.oc-note { font-size: .82rem; line-height: 1.55; color: var(--ac-fg-muted); }
`;

export function mount(el, ctx) {
  const { h, note } = ctx.lib;
  ctx.css(CSS);
  const ids = new Set(RESULTS.map((v) => v.id));
  // at、sku、qty：表單；ran：考過了沒；hit：到目前為止抓到過誰
  const store = ctx.persist('own', {
    default: { ...FIRST, ran: false, hit: [] },
    validate: (v) => typeof v?.at === 'string' && ITEMS.some(([id]) => id === v.sku) && typeof v.qty === 'string' && Array.isArray(v.hit) && v.hit.every((x) => ids.has(x)),
  });
  const st = () => store.get();
  let shown = false; // 看板上是不是表單這一題的結果；數量填錯時是 false，看板退回「還沒考」

  const at = h('input', { type: 'text', class: 'oc-at', maxlength: 60, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const sku = h('select', {}, ITEMS.map(([id, t]) => h('option', { value: id }, t)));
  const qty = h('input', { type: 'number', min: 1, step: 1, inputmode: 'numeric' });
  const ideas = IDEAS.map((x) => h('button', { type: 'button', class: 'oc-idea', onclick: () => { at.value = x.at; run(); } }, x.t));
  const bd = board(h);
  const say = note({ tone: 'info' });
  const list = h('ul', { class: 'jd-ans' });
  const why = h('p');
  const out = h('div', { class: 'oc-out', 'aria-live': 'polite' }, say, why, list);
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); fill(); render(); at.focus({ preventScroll: true }); } }, '重來');
  const form = h('form', { class: 'oc-form', novalidate: true, onsubmit: (e) => { e.preventDefault(); run(); } },
    h('label', { class: 'oc-wide' }, '訂單時間', at, h('small', {}, '前面是年-月-日，T 後面是幾點幾分。改裡面的數字就好，也可以亂打。')),
    h('label', {}, '買什麼', sku), h('label', {}, '買幾份', qty),
    h('div', { class: 'oc-acts' }, h('button', { type: 'submit', class: 'ac-btn ac-btn--primary' }, '考考它們'), reset));
  el.append(h('div', { class: 'oc' },
    h('div', {}, h('p', { class: 'oc-kicker' }, '先點一個試試，或在下面自己寫一筆訂單'), h('div', { class: 'oc-ideas' }, ideas)),
    h('div', { class: 'oc-cols' }, form, h('div', {}, h('p', { class: 'oc-kicker' }, '七份成果，和原版一不一樣'), bd.el)),
    out,
    h('p', { class: 'oc-note' }, '這一題是你的瀏覽器現場執行的：原版加七份成果，一共 8 支程式。同一個怪日期，換一個瀏覽器，答案可能不同，也可能和前面的紀錄不一樣。')));

  function fill() {
    at.value = st().at;
    sku.value = st().sku;
    qty.value = st().qty;
  }
  for (const x of [at, sku, qty]) x.addEventListener('input', mark);
  function mark() { ideas.forEach((b, i) => b.setAttribute('aria-pressed', String(shown && at.value === st().at && IDEAS[i].at === at.value))); }

  const answer = (v, orders) => {
    try { return JSON.stringify(v.buildReport(MENU, orders)); } catch (e) { return `丟出 ${e.name}`; }
  };

  function run() {
    const n = Number(qty.value);
    if (!qty.value.trim() || !Number.isInteger(n) || n < 1) {
      blank('這一題還沒考。「買幾份」要填 1 以上的整數，改好再按一次「考考它們」。', 'warn');
      qty.setAttribute('aria-invalid', 'true');
      reset.disabled = false;
      qty.focus({ preventScroll: true });
      out.scrollIntoView({ block: 'nearest' });
      return;
    }
    Object.assign(st(), { at: at.value, sku: sku.value, qty: qty.value, ran: true });
    render(true);
    store.save();
    out.scrollIntoView({ block: 'nearest' });
  }

  /** 七格都退回「還沒考」，下面只留一句話 */
  function blank(text, tone) {
    shown = false;
    mark();
    bd.update(() => ({ idle: true, word: '還沒考', sub: '—' }), false);
    say.say(text, tone);
    why.textContent = '';
    list.replaceChildren();
  }

  function render(animate = false) {
    const s = st();
    qty.removeAttribute('aria-invalid');
    reset.disabled = !s.ran;
    if (!s.ran) return blank('輪到你了。想一個很怪、但真的有人會打錯的日期。', 'info');
    shown = true;
    mark();
    const orders = [{ id: 0, customer: 1, at: s.at, lines: [{ sku: s.sku, qty: Number(s.qty) }] }];
    const want = answer(VERSIONS[0], orders);
    const got = Object.fromEntries(RESULTS.map((v) => [v.id, answer(v, orders)]));
    const bad = RESULTS.filter((v) => got[v.id] !== want);
    bd.update((v) => (got[v.id] === want ? { word: '✓ 過關', sub: '一樣' } : { out: true, word: '✗ 露餡', sub: '不一樣' }), animate && !ctx.reducedMotion);
    s.hit = RESULTS.map((v) => v.id).filter((id) => s.hit.includes(id) || got[id] !== want);
    const names = RESULTS.filter((v) => s.hit.includes(v.id)).map((v) => v.label).join('、');
    say.say(bad.length
      ? `<strong>抓到 ${bad.length} 份。</strong>到目前為止，你自己出的題抓到過：${names}。`
      : `<strong>沒有人露餡。</strong>七份都和原版一樣。${names ? `到目前為止抓到過：${names}。` : '想想看：這個日期夠怪嗎？'}`, bad.length ? 'bad' : 'ok');
    why.textContent = IDEAS.find((x) => x.at === s.at)?.why || '';
    const total = { total: true };
    list.replaceChildren(
      h('li', {}, h('b', {}, '原版'), h('span', {}, `${answerText(want, total)}。`)),
      ...bad.map((v) => h('li', { class: 'is-out' }, h('b', {}, v.label), h('span', {}, `${answerText(got[v.id], total)}。`))));
  }

  fill();
  render();
}
