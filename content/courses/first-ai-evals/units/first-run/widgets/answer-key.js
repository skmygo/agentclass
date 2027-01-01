// q5 的標準答案，你來算：讀者逐筆決定 9 筆訂單要不要算進「上個會計年度的營收」，
// 即時看到合計與筆數，按「對答案」和題目檔的標準答案（103500、5 筆）比，並逐筆說明哪裡多算、少算。
// 「不知道公司規則的人」一鍵選出 2025 日曆年的 6 筆（126,000 元），讓讀者看到規則不在資料表裡。
// 資料在 ../../_shared/lab.js（與操作紀錄一致）。改內容時，unit.md 裡的替代說明要一起改。
import { ORDERS, CASES, FISCAL, CALENDAR, pick, statusLabel, ORDER_CSS } from '../../_shared/lab.js';

const Q5 = CASES.find((c) => c.id === 'q5');
const RIGHT = pick({ fiscal: true, paidOnly: true }).rows; // 103,500 元、5 筆
const NAIVE = pick({}).rows; // 2025 日曆年、含退款：126,000 元、6 筆
const fmt = (n) => n.toLocaleString('en-US');

/** 這一筆為什麼該算／不該算 */
function reason(o) {
  if (o.day < FISCAL[0]) return '在會計年度開始（2025-04-01）之前';
  if (o.day > FISCAL[1]) return '在會計年度結束（2026-03-31）之後';
  if (o.status !== 'paid') return '在會計年度裡，可是退款了，不算營收';
  return '在會計年度裡，也付了款';
}

const CSS = `
.fe-key .fe-verdict { padding: .6rem .8rem; border-radius: var(--ac-radius-sm); }
.fe-key .fe-verdict[data-tone="ok"] { background: var(--ac-ok-soft); }
.fe-key .fe-verdict[data-tone="bad"] { background: var(--ac-danger-soft); }
.fe-key .fe-verdict[data-tone="info"] { background: var(--ac-info-soft); }
.fe-key .fe-verdict ul { margin: .35rem 0 0; padding-left: 1.2rem; }
.fe-key .fe-verdict li { margin: .15rem 0; }
.fe-key .fe-verdict[hidden] { display: none; }
`;

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(ORDER_CSS + CSS);
  const store = ctx.persist('key', {
    default: { sel: [], shown: null },
    validate: (v) => Array.isArray(v?.sel) && v.sel.every((i) => Number.isInteger(i) && i >= 0 && i < ORDERS.length)
      && [null, 'check', 'naive'].includes(v.shown),
  });
  const st = () => store.get();

  const rows = ORDERS.map((o, i) => {
    const tag = h('span', { class: 'fe-tag' });
    const why = h('span', { class: 'fe-why', hidden: true });
    const btn = h('button', { type: 'button', class: 'fe-row', 'aria-pressed': 'false', onclick: () => toggle(i) },
      h('span', { class: 'fe-main' },
        h('span', { class: 'fe-day' }, o.day),
        h('span', { class: 'fe-cust' }, o.customer),
        h('span', { class: 'fe-amt' }, `${fmt(o.amount)} 元`),
        h('span', { class: `fe-st${o.status === 'paid' ? '' : ' is-refund'}` }, `${statusLabel(o.status)}（${o.status}）`)),
      tag, why);
    return { btn, tag, why, li: h('li', {}, btn) };
  });

  const total = h('p', { class: 'fe-total', role: 'status' });
  const verdict = h('div', { class: 'fe-verdict', 'aria-live': 'polite', hidden: true });
  const btnCheck = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => { st().shown = 'check'; store.save(); render(); } }, '對答案');
  const btnNaive = h('button', { type: 'button', class: 'ac-btn', onclick: naive }, '不知道公司規則的人會怎麼算？');
  const btnReset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); render(); rows[0].btn.focus(); } }, '重來');

  el.append(h('div', { class: 'fe fe-key' },
    h('p', { class: 'fe-q' }, h('b', {}, 'q5'), Q5.question),
    h('p', { class: 'fe-rules' }, h('strong', {}, '公司規則（資料表裡沒有寫）：'), '會計年度從 4 月 1 日起算，到隔年 3 月 31 日；退款的訂單不算營收。'),
    h('p', { class: 'fe-muted' }, '下面是 9 筆訂單。按一下＝算進去，再按一下＝不算。'),
    h('ul', { class: 'fe-orders', 'aria-label': '9 筆訂單' }, rows.map((r) => r.li)),
    total,
    h('div', { class: 'fe-btns' }, btnCheck, btnNaive, btnReset),
    verdict));

  function toggle(i) {
    const s = st();
    s.sel = s.sel.includes(i) ? s.sel.filter((x) => x !== i) : [...s.sel, i].sort((a, b) => a - b);
    if (s.shown === 'naive') s.shown = null;
    store.save();
    render();
  }

  function naive() {
    const s = st();
    s.sel = [...NAIVE];
    s.shown = 'naive';
    store.save();
    render();
  }

  function render() {
    const { sel, shown } = st();
    const sum = sel.reduce((a, i) => a + ORDERS[i].amount, 0);
    rows.forEach((r, i) => {
      const on = sel.includes(i);
      r.btn.setAttribute('aria-pressed', String(on));
      r.btn.classList.toggle('is-in', on);
      r.tag.textContent = on ? '✓ 算進去' : '不算';
      const wrong = shown === 'check' && on !== RIGHT.includes(i);
      r.why.hidden = !wrong;
      r.why.textContent = wrong ? `${on ? '多算了' : '少算了'}：${reason(ORDERS[i])}` : '';
    });
    total.replaceChildren(
      h('span', {}, '你選了 ', h('strong', {}, String(sel.length)), ' 筆'),
      h('span', {}, '合計 ', h('strong', {}, fmt(sum)), ' 元'));

    if (!shown) { verdict.hidden = true; verdict.replaceChildren(); }
    else if (shown === 'naive') {
      verdict.hidden = false;
      verdict.dataset.tone = 'info';
      verdict.replaceChildren(
        h('p', {}, h('strong', {}, `只看日曆上的 2025 年（${CALENDAR[0]} 到 ${CALENDAR[1]}）、也不管退款：6 筆，126,000 元。`)),
        h('p', {}, '資料表裡沒有任何一欄寫著「會計年度 4 月起算」「退款不算」。不知道這兩條規則，就會算出這個數字。再按「對答案」看差在哪幾筆。'));
    } else {
      const ok = sel.length === RIGHT.length && RIGHT.every((i) => sel.includes(i));
      verdict.hidden = false;
      verdict.dataset.tone = ok ? 'ok' : 'bad';
      if (ok) {
        verdict.replaceChildren(
          h('p', {}, h('strong', { class: 'fe-ok' }, '對了：5 筆，103,500 元。')),
          h('p', {}, '這就是題目檔裡 q5 的標準答案「103500」；q6 問的「算得進營收的訂單有幾筆」，標準答案「5」也是這樣數出來的。'));
      } else {
        const extra = sel.filter((i) => !RIGHT.includes(i));
        const miss = RIGHT.filter((i) => !sel.includes(i));
        const item = (i, word) => h('li', {}, `${word} ${ORDERS[i].day} ${ORDERS[i].customer}：${reason(ORDERS[i])}`);
        verdict.replaceChildren(
          h('p', {}, h('strong', { class: 'fe-bad' }, `還不對：標準答案是 5 筆、103,500 元，你的是 ${sel.length} 筆、${fmt(sum)} 元。`)),
          h('ul', {}, extra.map((i) => item(i, '多算了')), miss.map((i) => item(i, '少算了'))),
          h('p', { class: 'fe-muted' }, '每一筆的說明也標在上面的列表裡。改好再按一次「對答案」。'));
      }
    }
    btnReset.disabled = !sel.length && !shown;
  }

  render();
}
