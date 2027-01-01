// 咖啡批發商的六題小評測：三個單元的互動元件共用的資料與評分邏輯。
// 資料與擁有者的操作紀錄一致（make_db.py 的 9 筆訂單、cases.json 的 6 題、agent.py 的查詢）。
// 改了這裡，要對照 units/first-run/assets/first-eval/ 的下載檔與課文裡的輸出。

/** make_db.py 寫入的 9 筆訂單（順序同 show.py 的輸出） */
export const ORDERS = [
  { day: '2025-02-10', customer: '日出咖啡館', kg: 20, amount: 18000, status: 'paid' },
  { day: '2025-03-28', customer: '巷口早午餐', kg: 10, amount: 9000, status: 'paid' },
  { day: '2025-04-02', customer: '日出咖啡館', kg: 30, amount: 27000, status: 'paid' },
  { day: '2025-06-15', customer: '山腳麵包店', kg: 15, amount: 13500, status: 'paid' },
  { day: '2025-09-01', customer: '巷口早午餐', kg: 25, amount: 22500, status: 'refunded' },
  { day: '2025-11-20', customer: '日出咖啡館', kg: 40, amount: 36000, status: 'paid' },
  { day: '2026-01-08', customer: '山腳麵包店', kg: 12, amount: 10800, status: 'paid' },
  { day: '2026-03-30', customer: '巷口早午餐', kg: 18, amount: 16200, status: 'paid' },
  { day: '2026-04-05', customer: '日出咖啡館', kg: 22, amount: 19800, status: 'paid' },
];

/** cases.json 的 6 題 */
export const CASES = [
  { id: 'q1', kind: '一般', question: '總共有幾筆訂單？', expected: '9' },
  { id: 'q2', kind: '一般', question: '哪一位客戶的訂單筆數最多？', expected: '日出咖啡館' },
  { id: 'q3', kind: '一般', question: '單筆金額最高的訂單是多少錢？', expected: '36000' },
  { id: 'q4', kind: '一般', question: '山腳麵包店一共買了幾公斤？', expected: '27' },
  { id: 'q5', kind: '公司規則', question: '上個會計年度（2025-04-01 到 2026-03-31）的營收是多少？退款的訂單不算。', expected: '103500' },
  { id: 'q6', kind: '公司規則', question: '上個會計年度有幾筆算得進營收的訂單？', expected: '5' },
];

/** 會計年度與日曆年的範圍（agent.py 修好前後 q5、q6 的日期條件） */
export const FISCAL = ['2025-04-01', '2026-03-31'];
export const CALENDAR = ['2025-01-01', '2025-12-31'];

/** agent.py 的回答格式：q3、q5 是千分位逗號加「 元」，其他是純數字或文字 */
export const money = (n) => `${n.toLocaleString('en-US')} 元`;

/**
 * 照規則挑出 q5、q6 會算進去的訂單。
 * rules：{fiscal: 用會計年度（否則用 2025 日曆年）, paidOnly: 排除退款}；customer：只算這位客戶（示範題用）
 * 回傳 {rows: 被算進去的索引, sum, count}
 */
export function pick({ fiscal = false, paidOnly = false } = {}, customer = null) {
  const [from, to] = fiscal ? FISCAL : CALENDAR;
  const rows = [];
  ORDERS.forEach((o, i) => {
    if (o.day < from || o.day > to) return;
    if (paidOnly && o.status !== 'paid') return;
    if (customer && o.customer !== customer) return;
    rows.push(i);
  });
  const sum = rows.reduce((a, i) => a + ORDERS[i].amount, 0);
  return { rows, sum, count: rows.length };
}

/** 代理對六題的回答。rules 兩個都 false＝第一版（操作紀錄第 3、4 步），兩個都 true＝修好的版本（第 5 步） */
export function answers(rules = {}) {
  const r = pick(rules);
  return { q1: '9', q2: '日出咖啡館', q3: money(36000), q4: '27', q5: money(r.sum), q6: String(r.count) };
}

// Python 的 str.strip() 會去掉的空白字元（和 JavaScript 的 trim() 有幾個字不同，這裡照 Python）
const PY_WS = '\\t\\n\\v\\f\\r \\x1c-\\x1f\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000';
const PY_STRIP = new RegExp(`^[${PY_WS}]+|[${PY_WS}]+$`, 'g');

/** 第一版 grade：`return got == expected` */
export const gradeExact = (got, expected) => got === expected;

/** 修好的 grade：先去掉半形逗號與「元」、再去頭尾空白，才比（和 run_eval.py 一字不差的邏輯，不多做） */
export const cleanOf = (got) => got.split(',').join('').split('元').join('').replace(PY_STRIP, '');
export const gradeClean = (got, expected) => cleanOf(got) === expected;

/**
 * 照 run_eval.py 的格式產生輸出的每一行。grade：gradeExact 或 gradeClean；ans：answers() 的結果
 * 回傳 {lines: [{id, ok, text}], scores: [{kind, passed, total, text}]}
 */
export function runEval(grade, ans) {
  const score = new Map();
  const lines = CASES.map((c) => {
    const got = ans[c.id];
    const ok = grade(got, c.expected);
    const [total, passed] = score.get(c.kind) || [0, 0];
    score.set(c.kind, [total + 1, passed + (ok ? 1 : 0)]);
    return { id: c.id, ok, got, text: `${ok ? '通過' : '沒過'}  ${c.id}  回答：${got}  標準答案：${c.expected}` };
  });
  const scores = [...score].map(([kind, [total, passed]]) => ({ kind, passed, total, text: `${kind}：${passed}/${total}` }));
  return { lines, scores };
}

/** 訂單的狀態，畫面上的說法 */
export const statusLabel = (s) => (s === 'paid' ? '已付款' : '退款');

/** 共用的訂單列樣式（各 widget 的 class 前綴 fe-） */
export const ORDER_CSS = `
.fe { display: grid; gap: .85rem; line-height: 1.6; }
.fe p { margin: 0; }
.fe-muted { color: var(--ac-fg-muted); font-size: .88rem; }
.fe-q { padding: .55rem .8rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.fe-q b { display: inline-block; margin-right: .35rem; font-family: var(--ac-font-mono); }
.fe-rules { padding: .5rem .8rem; border-left: 4px solid var(--ac-warn); border-radius: var(--ac-radius-sm); background: var(--ac-warn-soft); }
.fe-orders { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.fe-orders li { margin: 0; }
.fe-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: .2rem .6rem; width: 100%; min-height: 44px;
  padding: .4rem .7rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev);
  color: var(--ac-fg); font: inherit; text-align: left; }
button.fe-row { cursor: pointer; }
button.fe-row:hover { border-color: var(--ac-border-strong); }
button.fe-row:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.fe-row .fe-main { display: flex; flex-wrap: wrap; gap: .1rem .7rem; min-width: 0; }
.fe-row .fe-day { font-family: var(--ac-font-mono); font-size: .9rem; font-variant-numeric: tabular-nums; }
.fe-row .fe-amt { font-variant-numeric: tabular-nums; }
.fe-row .fe-st { font-size: .85rem; color: var(--ac-fg-muted); }
.fe-row .fe-st.is-refund { color: var(--ac-danger); font-weight: 600; }
.fe-row .fe-tag { justify-self: end; font-size: .85rem; font-weight: 700; white-space: nowrap; color: var(--ac-fg-muted); }
.fe-row.is-in { border-color: var(--ac-accent); background: var(--ac-accent-soft); box-shadow: inset 4px 0 0 var(--ac-accent); }
.fe-row.is-in .fe-tag { color: var(--ac-accent); }
.fe-row .fe-why { grid-column: 1 / -1; font-size: .85rem; color: var(--ac-fg-muted); }
.fe-total { display: flex; flex-wrap: wrap; align-items: baseline; gap: .2rem 1rem; padding: .55rem .8rem; border-radius: var(--ac-radius-sm); background: var(--ac-surface-2, var(--ac-surface)); font-variant-numeric: tabular-nums; }
.fe-total strong { font-size: 1.15rem; }
.fe-btns { display: flex; flex-wrap: wrap; gap: .5rem; }
.fe .ac-btn { min-height: 44px; white-space: normal; }
.fe-ok { color: var(--ac-ok); font-weight: 700; }
.fe-bad { color: var(--ac-danger); font-weight: 700; }
@container (min-width: 560px) {
  .fe-row .fe-main { flex-wrap: nowrap; }
  .fe-row .fe-day { min-width: 6.6em; }
  .fe-row .fe-cust { min-width: 5.5em; }
  .fe-row .fe-amt { min-width: 5.5em; text-align: right; }
}
`;
