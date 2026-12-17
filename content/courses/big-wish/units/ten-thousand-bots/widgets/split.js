// 分帳計算器：上半部改帳單和人數，看原本的結帳程式怎麼分、加起來差幾元（人數可以按到 0）。
// 下半部先猜「隨便湊 100 組，幾組對不上」，再真的算 100 組。
// 分帳一律呼叫 _shared/lab2/shop.js 的 buggy.splitBill，和機器人用的是同一支程式。
import { buggy } from '../../_shared/lab2/shop.js';

const MAX_BILL = 99999;
const MAX_PEOPLE = 12;
const TOTAL = 100;
const TESTED = { bill: 10000, people: 2 };     // 原本的測試試過的那一組（下載檔的 checkout.test.mjs）
// 猜的選項：對不上的組數落在 [lo, hi] 就算猜中
const GUESS = [
  { id: 'few', label: '不到 10 組', lo: 0, hi: 9 },
  { id: 'some', label: '10 到 29 組', lo: 10, hi: 29 },
  { id: 'half', label: '30 到 49 組', lo: 30, hi: 49 },
  { id: 'most', label: '50 組以上', lo: 50, hi: 100 },
];

const num = (n) => n.toLocaleString('en-US');
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

function split(bill, people) {
  const shares = buggy.splitBill(bill, people);
  return { bill, people, shares, got: sum(shares), diff: sum(shares) - bill };
}
// 100 組只由 seed 決定，存檔只要記 seed，重新整理後看到的是同一批
function hundred(seed) {
  let s = seed >>> 0;
  const r = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  return Array.from({ length: TOTAL }, () => { const bill = int(100, 3000); return split(bill, int(2, 6)); });
}

const CSS = `
.sp { display: grid; grid-template-columns: minmax(0, 1fr); gap: .75rem; }
.sp p { margin: 0; }
.sp .ac-btn, .sp .ac-choice__btn { min-height: 44px; }
.sp-cols { display: grid; grid-template-columns: minmax(0, 1fr); gap: .9rem; }
@container (min-width: 620px) { .sp-cols { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.4rem; align-items: start; } }
.sp-part { display: grid; grid-template-columns: minmax(0, 1fr); gap: .65rem; }
@container (max-width: 619.9px) { .sp-part + .sp-part { padding-top: .9rem; border-top: 1px solid var(--ac-border); } }
.sp-in { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem .9rem; }
.sp-f { display: flex; align-items: center; gap: .35rem; font-size: .95rem; }
.sp-f input { width: 5.6em; min-height: 44px; padding: .2rem .5rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: 1.05rem; text-align: center; }
.sp-f input:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.sp .sp-pm { width: 44px; padding: 0; font-size: 1.25rem; }
.sp-n { min-width: 2.6em; text-align: center; font-weight: 700; font-variant-numeric: tabular-nums; }
.sp-slip { display: grid; gap: .45rem; padding: .7rem .85rem; border: 1px solid var(--ac-border-strong); border-left: 5px solid var(--c); border-radius: var(--ac-radius-sm); background: var(--ac-bg); line-height: 1.55; font-variant-numeric: tabular-nums; --c: var(--ac-ok); }
.sp-slip.is-bad { --c: var(--ac-danger); }
.sp-ppl { display: flex; flex-wrap: wrap; align-content: flex-start; gap: .3rem; min-height: 1.75rem; margin: 0; padding: 0; list-style: none; font-size: .9rem; }
.sp-ppl li { margin: 0; padding: .05rem .5rem; border: 1px solid var(--ac-border-strong); border-radius: 999px; background: var(--ac-bg-elev); }
.sp-ppl li.is-none { border-style: dashed; color: var(--ac-fg-muted); }
.sp-res { display: flex; align-items: center; gap: .4rem; font-size: 1.15rem; font-weight: 700; color: var(--c); }
.sp-res svg { flex: none; width: 1.2rem; height: 1.2rem; stroke-width: 2.6; }
.sp-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.sp-foot .ac-btn { flex: none; }
.sp-hint { font-size: .88rem; color: var(--ac-fg-muted); }
.sp-q { font-weight: 600; line-height: 1.6; }
.sp .ac-choice { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .45rem; }
.sp .ac-choice__btn { justify-content: center; }
.sp .sp-go { width: 100%; font-size: 1rem; font-weight: 700; }
.sp .sp-go.is-again { font-size: .92rem; font-weight: 500; }
.sp-grid { display: grid; grid-template-columns: repeat(20, minmax(0, 1fr)); gap: 3px; }
.sp-grid i { aspect-ratio: 1; border-radius: 3px; background: var(--ac-border); }
.sp-grid i.is-ok { background: var(--ac-ok); opacity: .45; }
.sp-grid i.is-bad { background: var(--ac-danger); }
.sp .ac-wnote { margin: 0; }
.sp .ac-wnote:focus { outline: none; }
.sp .ac-wnote .ac-btn { margin-top: .5rem; white-space: normal; }
`;

export function mount(el, ctx) {
  const { h, icons, choiceGroup, note } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('split', {
    default: { ...TESTED, guess: null, seed: null },
    validate: (v) => Number.isInteger(v?.bill) && v.bill >= 1 && v.bill <= MAX_BILL && Number.isInteger(v.people) && v.people >= 0 && v.people <= MAX_PEOPLE
      && (v.guess === null || GUESS.some((g) => g.id === v.guess)) && (v.seed === null || (Number.isInteger(v.seed) && v.guess !== null)),
  });
  const S = () => store.get();

  // ---- 上半部：一組一組試 ----
  const bill = h('input', { type: 'number', inputmode: 'numeric', min: 1, max: MAX_BILL, step: 1, value: S().bill, 'aria-label': '帳單幾元' });
  const pm = (d, text, label) => h('button', { type: 'button', class: 'ac-btn sp-pm', 'aria-label': label, onclick: () => { S().people = Math.min(MAX_PEOPLE, Math.max(0, S().people + d)); changed(); } }, text);
  const less = pm(-1, '−', '少 1 個人');
  const more = pm(1, '＋', '多 1 個人');
  const people = h('span', { class: 'sp-n', 'aria-live': 'polite' });
  const list = h('ul', { class: 'sp-ppl', 'aria-label': '每個人付多少' });
  const res = h('p', { class: 'sp-res' });
  const total = h('p', {});
  const slip = h('div', { class: 'sp-slip' }, list, h('div', { role: 'status' }, total, res));
  const hint = h('p', { class: 'sp-hint' });
  bill.addEventListener('input', () => {
    const n = Number(bill.value);
    if (bill.value !== '' && Number.isInteger(n) && n >= 1 && n <= MAX_BILL) { S().bill = n; changed(); }
    else { hint.textContent = `帳單請填 1 到 ${num(MAX_BILL)} 的整數。`; hint.setAttribute('role', 'alert'); }
  });
  const shuffle = h('button', { type: 'button', class: 'ac-btn', onclick: () => {
    S().bill = 100 + Math.floor(Math.random() * 2901); S().people = 2 + Math.floor(Math.random() * 5);
    bill.value = S().bill; changed();
  } }, '隨便換一組');

  function changed() { store.save(); renderOne(); }
  function renderOne() {
    const s = S();
    const o = split(s.bill, s.people);
    people.textContent = `${s.people} 人`;
    less.setAttribute('aria-disabled', String(s.people <= 0));
    more.setAttribute('aria-disabled', String(s.people >= MAX_PEOPLE));
    list.replaceChildren(...(o.shares.length ? o.shares.map((x) => h('li', {}, num(x))) : [h('li', { class: 'is-none' }, '沒有人要付')]));
    total.textContent = `加起來 ${num(o.got)} 元，帳單 ${num(o.bill)} 元。`;
    slip.classList.toggle('is-bad', o.diff !== 0);
    res.innerHTML = o.diff === 0 ? icons.check : icons.x;
    res.append(!o.people ? `${num(o.bill)} 元的帳單不見了` : o.diff === 0 ? '剛剛好' : o.diff > 0 ? `多收了 ${num(o.diff)} 元` : `少收了 ${num(-o.diff)} 元`);
    hint.removeAttribute('role');
    hint.textContent = !o.people ? '程式沒有報錯，它覺得這樣算完了。'
      : s.bill === TESTED.bill && s.people === TESTED.people ? '原本的測試只試了這一組。' : '';
  }

  // ---- 下半部：100 組 ----
  const pick = choiceGroup(GUESS.map(({ id, label }) => ({ id, label })), { label: '你猜幾組對不上', value: S().guess, onChange: (id) => { S().guess = id; store.save(); renderHundred(); } });
  const go = h('button', { type: 'button', class: 'ac-btn ac-btn--primary sp-go', onclick: run });
  const cells = Array.from({ length: TOTAL }, () => h('i', {}));
  const grid = h('div', { class: 'sp-grid', role: 'img' }, cells);
  const out = note({ tone: 'info' });
  let timer = null;

  function run() {
    if (timer || !S().guess) return;
    S().seed = 1 + Math.floor(Math.random() * 1e9);
    store.save();
    renderHundred(!ctx.reducedMotion);
  }
  function renderHundred(animate = false) {
    clearInterval(timer); timer = null;
    const s = S();
    const ran = s.seed !== null;
    go.textContent = ran ? '再湊另外 100 組' : s.guess ? `真的算 ${TOTAL} 組` : '先猜一個，再來算';
    go.setAttribute('aria-disabled', String(!s.guess));
    go.classList.toggle('ac-btn--primary', !ran); go.classList.toggle('is-again', ran);
    out.hidden = grid.hidden = !ran;
    if (!ran) return;
    const rows = hundred(s.seed);
    const bad = rows.filter((o) => o.diff !== 0);
    const paint = (i) => { cells[i].className = rows[i].diff ? 'is-bad' : 'is-ok'; };
    const finish = () => {
      const g = GUESS.find((x) => x.id === s.guess);
      const hit = bad.length >= g.lo && bad.length <= g.hi;
      const worst = bad.reduce((a, b) => (Math.abs(b.diff) > Math.abs(a.diff) ? b : a), bad[0]);
      grid.setAttribute('aria-label', `${TOTAL} 組裡有 ${bad.length} 組對不上`);
      out.say(h('p', {}, h('strong', {}, `${bad.length} 組對不上。`), hit ? '你猜中了。' : `你猜的是「${g.label}」。`,
        worst ? `差最多的是 ${num(worst.bill)} 元、${worst.people} 個人，${worst.diff > 0 ? '多' : '少'}收 ${Math.abs(worst.diff)} 元。` : ''), 'bad');
      if (worst) out.append(h('button', { type: 'button', class: 'ac-btn', onclick: () => {
        S().bill = worst.bill; S().people = worst.people; bill.value = worst.bill; changed();
        slip.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
      } }, '放進計算器看'));
      out.hidden = false;
    };
    if (!animate) { rows.forEach((_, i) => paint(i)); finish(); return; }
    cells.forEach((c) => { c.className = ''; });
    out.hidden = true;
    go.textContent = '計算中……';
    let i = 0;
    timer = setInterval(() => {
      for (let k = 0; k < 4 && i < TOTAL; k++) paint(i++);
      if (i < TOTAL) return;
      clearInterval(timer); timer = null;
      go.textContent = '再湊另外 100 組';
      finish();
      out.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 40);
  }

  el.append(h('div', { class: 'sp' }, h('div', { class: 'sp-cols' },
    h('div', { class: 'sp-part' },
      h('div', { class: 'sp-in' }, h('label', { class: 'sp-f' }, '帳單', bill, '元'), h('div', { class: 'sp-f', role: 'group', 'aria-label': '幾個人分' }, less, people, more)),
      slip, h('div', { class: 'sp-foot' }, hint, shuffle)),
    h('div', { class: 'sp-part' },
      h('p', { class: 'sp-q' }, `換電腦隨便湊 ${TOTAL} 組，帳單 100 到 3,000 元、2 到 6 個人。你猜幾組對不上？`),
      pick.el, go, grid, out))));
  renderOne();
  renderHundred();
  return () => clearInterval(timer);
}
