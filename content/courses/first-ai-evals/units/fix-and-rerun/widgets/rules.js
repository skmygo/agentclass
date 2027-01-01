// 交代了哪幾條規則？兩個開關（會計年度 4 月起算／退款不算）決定代理算 q5、q6 時挑哪些訂單，
// 9 筆訂單標出算進去的，六題的輸出用修好的評分程式即時重算（照 run_eval.py 的格式）。
// 兩個都關＝操作紀錄第 4 步的輸出，兩個都開＝第 5 步（用終端機框）；其他兩種組合紀錄裡沒有跑過，改用一般列表並寫明是照 9 筆訂單算的。
// 只開「退款不算」時 q5、q6 也都過（這 9 筆剛好讓日曆年與會計年度扣掉退款後都是 103,500 元、5 筆），
// 所以另外放一題示範用的第 7 題（日出咖啡館：會計年度 63,000 元、日曆年 81,000 元），明寫不在操作紀錄裡。
// 資料與評分邏輯在 ../../_shared/lab.js。改內容時，unit.md 裡的替代說明要一起改。
import { ORDERS, CASES, FISCAL, CALENDAR, pick, answers, money, gradeClean, runEval, statusLabel, ORDER_CSS } from '../../_shared/lab.js';

const Q7 = { question: '上個會計年度（2025-04-01 到 2026-03-31），日出咖啡館的營收是多少？退款的訂單不算。', expected: '63000', customer: '日出咖啡館' };
const RULES = [
  { id: 'fiscal', label: '會計年度從 4 月 1 日起算' },
  { id: 'paidOnly', label: '退款的訂單不算營收' },
];
const fmt = (n) => n.toLocaleString('en-US');

const CSS = `
.fe-rl .fe-switches { display: grid; gap: .5rem; }
.fe-switch { display: flex; align-items: center; gap: .6rem; width: 100%; min-height: 44px; padding: .45rem .75rem;
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); color: var(--ac-fg);
  font: inherit; text-align: left; cursor: pointer; }
.fe-switch:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.fe-switch .fe-knob { flex: none; position: relative; width: 2.6rem; height: 1.45rem; border-radius: 1rem; background: var(--ac-border-strong); transition: background .15s; }
.fe-switch .fe-knob::after { content: ''; position: absolute; top: .18rem; left: .2rem; width: 1.1rem; height: 1.1rem; border-radius: 50%; background: var(--ac-bg); transition: left .15s; }
.fe-switch[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.fe-switch[aria-pressed="true"] .fe-knob { background: var(--ac-accent); }
.fe-switch[aria-pressed="true"] .fe-knob::after { left: 1.3rem; }
.fe-switch .fe-state { margin-left: auto; font-size: .85rem; font-weight: 700; color: var(--ac-fg-muted); white-space: nowrap; }
.fe-switch[aria-pressed="true"] .fe-state { color: var(--ac-accent); }
@media (prefers-reduced-motion: reduce) { .fe-switch .fe-knob, .fe-switch .fe-knob::after { transition: none; } }
.fe-rl .fe-orders li.fe-row { min-height: 0; }
.fe-rl .fe-out pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.fe-rl .fe-out mark { background: color-mix(in srgb, var(--ac-warn) 45%, transparent); color: var(--ac-term-fg); border-radius: 3px; padding: 0 .15em; }
.fe-sim { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.fe-sim li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .2rem .8rem; margin: 0; padding: .35rem .7rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); }
.fe-sim li.is-changed { background: var(--ac-warn-soft); }
.fe-sim li.fe-sim-score { border-style: solid; font-weight: 600; }
.fe-sim[hidden], .fe-out[hidden] { display: none; }
.fe-q7 { display: grid; gap: .35rem; padding: .6rem .8rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); }
.fe-q7 .fe-tagline { font-size: .82rem; font-weight: 700; color: var(--ac-fg-muted); }
.fe-msg { padding: .55rem .8rem; border-radius: var(--ac-radius-sm); background: var(--ac-info-soft); }
.fe-msg[data-tone="warn"] { background: var(--ac-warn-soft); }
.fe-msg[data-tone="ok"] { background: var(--ac-ok-soft); }
`;

export function mount(el, ctx) {
  const { h, term, escapeHtml } = ctx.lib;
  ctx.css(ORDER_CSS + CSS);
  const store = ctx.persist('rules', {
    default: { fiscal: false, paidOnly: false },
    validate: (v) => typeof v?.fiscal === 'boolean' && typeof v?.paidOnly === 'boolean',
  });
  const st = () => store.get();

  const switches = RULES.map((r) => {
    const state = h('span', { class: 'fe-state' });
    const btn = h('button', { type: 'button', class: 'fe-switch', 'aria-pressed': 'false', onclick: () => { st()[r.id] = !st()[r.id]; store.save(); render(); } },
      h('span', { class: 'fe-knob', 'aria-hidden': 'true' }), h('span', {}, r.label), state);
    return { r, btn, state };
  });

  const rows = ORDERS.map((o) => {
    const tag = h('span', { class: 'fe-tag' });
    const why = h('span', { class: 'fe-why' });
    const li = h('li', { class: 'fe-row' },
      h('span', { class: 'fe-main' },
        h('span', { class: 'fe-day' }, o.day),
        h('span', { class: 'fe-cust' }, o.customer),
        h('span', { class: 'fe-amt' }, `${fmt(o.amount)} 元`),
        h('span', { class: `fe-st${o.status === 'paid' ? '' : ' is-refund'}` }, statusLabel(o.status))),
      tag, why);
    return { o, li, tag, why };
  });

  const out = term([], { label: 'run_eval.py 的輸出' });
  out.classList.add('fe-out');
  const outNote = h('p', { class: 'fe-muted' });
  // 紀錄裡沒跑過的組合不用終端機框，改成一般列表，免得看起來像實際跑出來的輸出
  const sim = h('ul', { class: 'fe-sim', 'aria-label': '照規則算出的結果（模擬）' });
  const msg = h('p', { class: 'fe-msg', 'aria-live': 'polite' });
  const q7ans = h('p', { 'aria-live': 'polite' });

  el.append(h('div', { class: 'fe fe-rl' },
    h('p', { class: 'fe-muted' }, '打開或關掉規則，看代理算 q5、q6 時會挑哪幾筆訂單、六題的結果怎麼變。評分用的是修好的評分程式。'),
    h('div', { class: 'fe-switches', role: 'group', 'aria-label': '交代給代理的規則' }, switches.map((s) => s.btn)),
    h('ul', { class: 'fe-orders', 'aria-label': 'q5、q6 會算進去的訂單' }, rows.map((r) => r.li)),
    msg,
    out,
    sim,
    outNote,
    h('div', { class: 'fe-q7' },
      h('span', { class: 'fe-tagline' }, '示範用的第 7 題（不在操作紀錄裡，是照 9 筆訂單算的）'),
      h('p', {}, Q7.question, ' 標準答案：', h('code', {}, Q7.expected)),
      q7ans)));

  function render() {
    const rules = st();
    switches.forEach((s) => {
      const on = rules[s.r.id];
      s.btn.setAttribute('aria-pressed', String(on));
      s.state.textContent = on ? '已交代' : '沒交代';
    });

    const [from, to] = rules.fiscal ? FISCAL : CALENDAR;
    const picked = pick(rules).rows;
    rows.forEach((r, i) => {
      const inside = picked.includes(i);
      r.li.classList.toggle('is-in', inside);
      r.tag.textContent = inside ? '✓ 算進去' : '不算';
      r.why.textContent = inside ? '' : (r.o.day < from || r.o.day > to) ? `不在 ${from} 到 ${to} 之間` : '退款，不算';
      r.why.hidden = inside;
    });

    const ans = answers(rules);
    const now = runEval(gradeClean, ans);
    const base = runEval(gradeClean, answers());
    const both = rules.fiscal && rules.paidOnly;
    const none = !rules.fiscal && !rules.paidOnly;
    const recorded = both || none;
    out.hidden = !recorded;
    sim.hidden = recorded;
    sim.replaceChildren(...now.lines.map((l, i) => h('li', { class: l.got !== base.lines[i].got || l.ok !== base.lines[i].ok ? 'is-changed' : '' },
      h('span', {}, `${l.id}　回答 `, h('code', {}, l.got), '　標準答案 ', h('code', {}, CASES[i].expected)),
      h('strong', { class: l.ok ? 'fe-ok' : 'fe-bad' }, l.ok ? '通過' : '沒過'))),
    ...now.scores.map((x) => h('li', { class: 'fe-sim-score' }, x.text)));
    const pre = out.querySelector('pre');
    pre.innerHTML = [
      `<span class="ac-wterm__line"><span class="ac-wterm__p">$</span> <span class="ac-wterm__cmd">python3 run_eval.py</span></span>`,
      ...now.lines.map((l, i) => (l.got !== base.lines[i].got || l.ok !== base.lines[i].ok ? `<mark>${escapeHtml(l.text)}</mark>` : escapeHtml(l.text))),
      ...now.scores.map((s, i) => (s.passed !== base.scores[i].passed ? `<mark>${escapeHtml(s.text)}</mark>` : escapeHtml(s.text))),
    ].join('\n');

    outNote.textContent = none ? '兩條都沒交代：這就是操作紀錄第 4 步的輸出，一字不差。'
      : both ? '兩條都交代了：這就是操作紀錄第 5 步的輸出，一字不差。標了底色的是和第 4 步不一樣的地方。'
        : '這個組合操作紀錄裡沒有跑過，所以不是程式的輸出：上面是照 9 筆訂單、用修好的評分程式的比法算出來的。標了底色的是和第 4 步不一樣的地方。';

    if (none) { msg.dataset.tone = 'info'; msg.textContent = '代理照日曆算 2025 年、也把退款算進去：q5、q6 都沒過。先打開其中一條試試。'; }
    else if (both) { msg.dataset.tone = 'ok'; msg.textContent = '兩條都交代了，六題全過。再看下面的第 7 題：它也過了。'; }
    else if (rules.paidOnly) { msg.dataset.tone = 'warn'; msg.textContent = '只交代「退款不算」，q5、q6 就都過了——可是代理還在用日曆上的 2025 年。這 9 筆資料剛好讓兩種算法都得到 103,500 元、5 筆，這兩題分不出來。看第 7 題。'; }
    else { msg.dataset.tone = 'info'; msg.textContent = '只交代會計年度：日期對了，可是退款那筆還在裡面，q5、q6 還是沒過。'; }

    const r7 = pick(rules, Q7.customer);
    const got7 = money(r7.sum);
    const ok7 = gradeClean(got7, Q7.expected);
    q7ans.replaceChildren('照目前交代的規則算：', h('code', {}, got7), ' → ', h('strong', { class: ok7 ? 'fe-ok' : 'fe-bad' }, ok7 ? '通過' : '沒過'),
      ok7 ? '' : (rules.fiscal ? '' : '（照日曆算，把 2025-02-10 那筆 18,000 元也算進去了）'));
  }

  render();
}
