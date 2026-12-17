// 自己出一題：讀者用加減鈕改日期，每改一次就在瀏覽器裡真的執行原版加七份成果（_shared/lab1/versions.js），看誰和原版不一樣。
// 這裡不用錄好的結果。不同瀏覽器處理怪日期的方式可能不同，所以結果可能和 judge.js 的紀錄不一樣，畫面上有說明。

import { VERSIONS } from '../../_shared/lab1/versions.js';
import { BOARD_CSS, RESULTS, answerText, board } from './judge.js';

// 程式裡的 12000 會印成 120.00
const MENU = [{ sku: 'latte', name: '拿鐵', price: 12000 }, { sku: 'cake', name: '蛋糕', price: 9000 }];
const ITEMS = [['latte', '拿鐵 120 元'], ['cake', '蛋糕 90 元'], ['gone', '菜單上沒有的']];
// 日期的四個欄位：[代號, 名稱, 最小, 最大, 位數]。刻意讓人填得出不存在的日期
const PARTS = [['y', '年', 1900, 2100, 4], ['m', '月', 0, 99, 2], ['d', '日', 0, 99, 2], ['h', '時', 0, 99, 2]];
// 起點離怪日期很近：日期加 1 天、時間加 2 小時，就會有人露餡
const FIRST = { y: 2026, m: 2, d: 28, h: 22, raw: null, sku: 'latte', qty: 1, hit: [], why: null };
// 想不到的人可以點：raw 是整欄換成別的字
const IDEAS = [
  { t: '6 月 31 日', set: { y: 2026, m: 6, d: 31, h: 10 } },
  { t: '晚上 25 點', set: { y: 2026, m: 3, d: 1, h: 25 } },
  { t: '明天', raw: '明天', why: '人看得懂，程式不知道是哪一天。' },
];
const GUILTY = 3; // 這七份裡，會在怪日期出錯的有三份

const pad = (n, w) => String(n).padStart(w, '0');
const compose = (s) => s.raw ?? `${pad(s.y, 4)}-${pad(s.m, 2)}-${pad(s.d, 2)}T${pad(s.h, 2)}:00:00.000Z`;

/** 這個日期怪在哪裡；正常的日期回空字串 */
function oddity({ y, m, d, h }) {
  if (m < 1 || m > 12) return `一年沒有 ${m} 月。`;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  if (d < 1 || d > days) return `${m === 2 ? `${y} 年的 ` : ''}${m} 月只有 ${days} 天，沒有 ${d} 日。`;
  if (h === 24) return '這一天的 24 點，就是隔天的 0 點。';
  return h > 24 ? `一天最多到 24 點，沒有 ${h} 點。` : '';
}

const CSS = `${BOARD_CSS}
.oc { display: grid; gap: .8rem; }
.oc p { margin: 0; }
.oc-goal { font-weight: 700; line-height: 1.5; }
.oc-kicker { font-size: .85rem; color: var(--ac-fg-muted); margin: 0 0 .35rem !important; }
.oc-cols { display: grid; gap: .8rem; }
@container (min-width: 640px) { .oc-cols { grid-template-columns: minmax(0, 1fr) minmax(0, 1.08fr); gap: 1.1rem; align-items: start; } .oc .jd-tile { min-height: 60px; } }
.oc-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .55rem .6rem; }
.oc-field { display: grid; gap: .2rem; min-width: 0; font-size: .85rem; font-weight: 600; color: var(--ac-fg); }
.oc-step { display: grid; grid-template-columns: 44px minmax(0, 1fr) 44px; }
.oc-step button, .oc-step input, .oc select { min-height: 44px; border: 1px solid var(--ac-border-strong); background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: 1.05rem; }
.oc-step button { border-radius: var(--ac-radius-sm) 0 0 var(--ac-radius-sm); padding: 0; background: var(--ac-surface); font-size: 1.25rem; line-height: 1; cursor: pointer; touch-action: manipulation; }
.oc-step button:last-child { border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; }
.oc-step button:hover { background: var(--ac-accent-soft); }
.oc-step input { width: 100%; min-width: 0; margin: 0; padding: 0; border-width: 1px 0; border-radius: 0; text-align: center; font-weight: 700; font-variant-numeric: tabular-nums; }
.oc select { width: 100%; min-width: 0; padding: .35rem .5rem; border-radius: var(--ac-radius-sm); font-size: 1rem; }
.oc-step button:focus-visible, .oc-step input:focus-visible, .oc select:focus-visible, .oc-idea:focus-visible { position: relative; z-index: 1; outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.oc.is-raw .oc-date input { color: var(--ac-fg-subtle); font-weight: 400; }
.oc-str { grid-column: 1 / -1; padding: .3rem .6rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); font-size: .82rem; line-height: 1.6; color: var(--ac-fg-muted); }
.oc-str code { padding: 0; background: none; color: var(--ac-fg); font-size: .95rem; overflow-wrap: anywhere; }
.oc-out { display: grid; gap: .5rem; margin-top: .7rem; line-height: 1.6; font-size: .95rem; }
.oc .ac-wnote { margin: 0; }
.oc .jd-ans { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.oc .jd-ans li { display: grid; grid-template-columns: 5.4rem minmax(0, 1fr); gap: .5rem; margin: 0; }
.oc .jd-ans li.is-out b { color: var(--ac-danger); }
.oc-ideas { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: .35rem; align-items: center; font-size: .85rem; color: var(--ac-fg-muted); }
.oc-tip { grid-column: 1 / -1; margin: 0; font-size: .88rem; color: var(--ac-danger); }
.oc-tip:empty { display: none; }
.oc-idea { min-height: 44px; padding: .3rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: 999px; background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .9rem; cursor: pointer; }
.oc-idea:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.oc-idea[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-accent); font-weight: 700; }
.oc-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.oc-foot small { font-size: .82rem; line-height: 1.55; color: var(--ac-fg-muted); }
.oc .ac-btn { flex: none; min-height: 44px; }
`;

export function mount(el, ctx) {
  const { h, note } = ctx.lib;
  ctx.css(CSS);
  const ids = new Set(RESULTS.map((v) => v.id));
  const within = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  // y m d h：日期欄位；raw：整欄換成別的字；hit：到目前為止抓到過誰；why：這次的結果要多說的一句話
  const store = ctx.persist('own', {
    version: 2,
    default: FIRST,
    validate: (v) => PARTS.every(([k, , lo, hi]) => within(v?.[k], lo, hi)) && (v.raw === null || IDEAS.some((x) => x.raw === v.raw))
      && ITEMS.some(([id]) => id === v.sku) && within(v.qty, 1, 99) && Array.isArray(v.hit) && v.hit.every((x) => ids.has(x)) && (v.why === null || v.why === 'buy'),
  });
  const st = () => store.get();

  const tip = h('p', { class: 'oc-tip', role: 'status' });
  /** 打了欄位不收的內容：說明原因，不要安靜地改回去 */
  const hint = (t) => { tip.textContent = t; };

  /** 一個數字欄位：減、可以直接打字的數字、加 */
  function stepper(key, label, lo, hi) {
    const set = (n) => change({ [key]: Math.min(hi, Math.max(lo, n)), ...(key === 'qty' ? { why: 'buy' } : { raw: null, why: null }) });
    const input = h('input', { type: 'text', inputmode: 'numeric', autocomplete: 'off', maxlength: String(hi).length, 'aria-label': label, onfocus: () => input.select(), onblur: () => { if (input.value.trim() !== String(st()[key])) hint(`「${label}」只收 ${lo} 到 ${hi} 的數字，已經改回 ${st()[key]}。`); input.value = st()[key]; },
      oninput: () => { const t = input.value.trim(); if (/^\d+$/.test(t) && +t >= lo && +t <= hi) set(+t); },
      onkeydown: (e) => { const by = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (by) { e.preventDefault(); set(st()[key] + by); input.value = st()[key]; } } });
    const b = (by, t) => h('button', { type: 'button', 'data-step': `${key}${by > 0 ? '+' : '-'}`, 'aria-label': `${label}${by > 0 ? '加' : '減'} 1`, onclick: () => { set(st()[key] + by); input.value = st()[key]; } }, t);
    return { key, input, el: h('div', { class: `oc-field${key === 'qty' ? '' : ' oc-date'}` }, h('span', { 'aria-hidden': 'true' }, label), h('div', { class: 'oc-step', role: 'group', 'aria-label': label }, b(-1, '−'), input, b(1, '＋'))) };
  }
  const steps = PARTS.map(([k, t, lo, hi]) => stepper(k, t, lo, hi));
  const qty = stepper('qty', '買幾份', 1, 99);
  const sku = h('select', { onchange: () => change({ sku: sku.value, why: 'buy' }) }, ITEMS.map(([id, t]) => h('option', { value: id }, t)));
  const code = h('code');
  const ideas = IDEAS.map((x) => h('button', { type: 'button', class: 'oc-idea', onclick: () => change({ ...(x.set || {}), raw: x.raw ?? null, why: null }) }, x.t));
  const ideaRow = h('div', { class: 'oc-ideas', role: 'group', 'aria-label': '現成的怪日期' }, '想不到？', ideas);
  const bd = board(h);
  const say = note({ tone: 'info', live: false });
  const why = h('p');
  const list = h('ul', { class: 'jd-ans' });
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); render(); steps[2].input.focus({ preventScroll: true }); } }, '重來');
  const root = h('div', { class: 'oc' },
    h('p', { class: 'oc-goal' }, '現在是普通的一天，七份都過關。把日期改怪，改到有人露餡。'),
    h('div', { class: 'oc-cols' },
      h('div', { class: 'oc-form' }, steps.map((x) => x.el), h('label', { class: 'oc-field' }, '買什麼', sku), qty.el, h('div', { class: 'oc-str' }, '程式收到 ', code), tip, ideaRow),
      h('div', {}, h('p', { class: 'oc-kicker' }, '每改一次，七份馬上重考：和原版一樣嗎？'), bd.el, h('div', { class: 'oc-out', 'aria-live': 'polite' }, say, why, list))),
    h('div', { class: 'oc-foot' }, h('small', {}, '你的瀏覽器正在真的執行這 8 支程式。換一個瀏覽器，怪日期的答案可能不同。'), reset));
  el.append(root);

  const answer = (v, orders) => {
    try { return JSON.stringify(v.buildReport(MENU, orders)); } catch (e) { return `丟出 ${e.name}`; }
  };

  function change(patch) {
    hint('');
    Object.assign(st(), patch);
    render(true);
    store.save();
  }

  function render(animate = false) {
    const s = st();
    for (const x of [...steps, qty]) if (document.activeElement !== x.input) x.input.value = s[x.key];
    sku.value = s.sku;
    const at = compose(s);
    root.classList.toggle('is-raw', s.raw !== null);
    code.textContent = at;
    ideas.forEach((b, i) => b.setAttribute('aria-pressed', String(at === compose({ ...s, raw: null, ...IDEAS[i].set, ...(IDEAS[i].raw ? { raw: IDEAS[i].raw } : {}) }))));

    const orders = [{ id: 0, customer: 1, at, lines: [{ sku: s.sku, qty: s.qty }] }];
    const want = answer(VERSIONS[0], orders);
    const got = Object.fromEntries(RESULTS.map((v) => [v.id, answer(v, orders)]));
    const bad = RESULTS.filter((v) => got[v.id] !== want);
    bd.update((v) => (got[v.id] === want ? { sub: '一樣' } : { out: true, sub: '不一樣' }), animate && !ctx.reducedMotion);
    s.hit = RESULTS.map((v) => v.id).filter((id) => s.hit.includes(id) || got[id] !== want);
    const odd = s.raw === null ? oddity(s) : IDEAS.find((x) => x.raw === s.raw).why;
    const tally = s.hit.length ? `到目前為止，你抓到過 ${s.hit.length}／${GUILTY} 份。` : '';
    say.say(bad.length ? `<strong>抓到 ${bad.length} 份！</strong>${tally}`
      : odd ? `<strong>沒有人露餡。</strong>這個日期夠怪，可是七份都和原版一樣。${tally}`
        : `<strong>七份都過關。</strong>這一天真的存在。${tally || '日期再加一天，會怎樣？'}`, bad.length ? 'bad' : 'ok');
    why.textContent = s.why === 'buy' ? '金額跟著變了，對錯沒變：這幾份會錯的地方在日期。' : odd;
    why.hidden = !why.textContent;
    const total = { total: true };
    list.replaceChildren(
      h('li', {}, h('b', {}, '原版'), h('span', {}, `${answerText(want, total)}。`)),
      ...bad.map((v) => h('li', { class: 'is-out' }, h('b', {}, v.label), h('span', {}, `${answerText(got[v.id], total)}。`))));
    reset.disabled = JSON.stringify(s) === JSON.stringify(FIRST);
  }

  render();
}
