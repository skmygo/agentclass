// omega 看得懂嗎？八句都是「對的」敘述，只用 omega 證。所以收不收只看它看不看得懂。
// 讀者把每一句分到「看得懂／看不懂」，立刻揭曉沙盒實跑（runs/sees.json）的輸出與理由；分完出現兩欄整理。
import { KIT_CSS, outBox, codeBlock, heredocCode } from '../../_shared/leankit.js';

const CSS = `
.se { display: grid; gap: .65rem; }
.se-top { display: flex; flex-wrap: wrap; gap: .4rem .8rem; align-items: center; justify-content: space-between; }
.se-score { font-size: .9rem; color: var(--ac-fg-muted); }
.se-score strong { color: var(--ac-fg); }
.se-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .55rem; margin: 0; padding: 0; list-style: none; }
@container (max-width: 640px) { .se-cards { grid-template-columns: minmax(0, 1fr); } }
.se-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .55rem .6rem; display: grid; gap: .45rem; align-content: start; min-width: 0; }
.se-card.is-ok { border-color: var(--ac-ok); }
.se-card.is-bad { border-color: var(--ac-danger); }
.se-card h4 { margin: 0; font-size: .95rem; }
.se-card .lk-code { font-size: .8rem; }
.se-btns { display: grid; grid-template-columns: 1fr 1fr; gap: .4rem; }
.se-btns .ac-btn { min-height: 44px; justify-content: center; }
.se-btns .ac-btn[data-mark="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); color: var(--ac-fg); opacity: 1; }
.se-btns .ac-btn[data-mark="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); color: var(--ac-fg); opacity: 1; }
.se-why { margin: 0; font-size: .9rem; }
.se-card .lk-out { font-size: .76rem; max-height: 12rem; }
.se-sum { display: grid; grid-template-columns: 1fr 1fr; gap: .55rem; }
@container (max-width: 520px) { .se-sum { grid-template-columns: minmax(0, 1fr); } }
.se-sum > div { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .5rem .65rem; }
.se-sum > div.is-yes { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.se-sum h5 { margin: 0 0 .25rem; font-size: .95rem; }
.se-top .ac-btn { min-height: 44px; }
.se-sum ul { margin: 0; padding-left: 1.1rem; font-size: .9rem; }
`;

// stmt：在實跑指令裡找步驟用；see：omega 看不看得懂（必須和實跑的結束碼一致）
const CARDS = [
  { stmt: '(h : x + y ≤ 10) : x ≤ 10', zh: 'x + y ≤ 10，推出 x ≤ 10', see: true, part: '加減、比大小', why: '只有加減和比大小，omega 的本行。' },
  { stmt: '(h : 3 * x = 12) : x = 4', zh: '3x = 12，推出 x = 4', see: true, part: '乘以固定的數字', why: '`3 * x` 是乘以**固定的數字**，看得懂。' },
  { stmt: ': n / 2 * 2 ≤ n', zh: 'n 除以 2（捨去餘數）再乘 2，不會超過 n', see: true, part: '除以固定的數字', why: '除以**固定的數字**、取餘數，omega 都看得懂。' },
  { stmt: '(h : x < y) : ¬ (y < x)', zh: 'x < y，推出「y < x 不成立」', see: true, part: '且、或、不是、推得', why: '`¬`（不是）這類邏輯符號也在 omega 的範圍內。' },
  { stmt: '(h : x * y = 6) (hx : x = 2) : y = 3', zh: 'x × y = 6、x = 2，推出 y = 3', see: false, part: '兩個未知數相乘', why: '`x * y` 是兩個未知數相乘，omega 用不上這一條，所以以為 y 可以是 0 到 2（反例線索 `0 ≤ a ≤ 2`、`a := ↑y`）。' },
  { stmt: ': 0 ≤ x ^ 2', zh: '整數的平方不是負的', see: false, part: '平方', why: '`x ^ 2` 被當成一個新字母 `a`，omega 以為 `a` 可以是 −1。' },
  { stmt: '(x : ℚ) (h : x < 3) : x < 4', zh: '分數 x < 3，推出 x < 4', see: false, part: '分數 ℚ、實數 ℝ', why: 'x 是分數 ℚ，omega 只處理整數 ℤ 和自然數 ℕ：一條都用不上（`No usable constraints found`）。' },
  { stmt: '(h : 2 ^ n = 8) : n = 3', zh: '2ⁿ = 8，推出 n = 3', see: false, part: '未知數在指數上', why: '`2 ^ n` 的指數是未知數，omega 看不懂，連「2ⁿ = 8」這條都用不上。' },
];

export async function mount(el, ctx) {
  const { h, inlineMd, findStep } = ctx.lib;
  ctx.css(KIT_CSS);
  ctx.css(CSS);
  const run = await ctx.runs('sees');
  const steps = CARDS.map((c) => {
    const hit = findStep(run, (s) => String(s.cmd).includes(c.stmt));
    if (!hit) throw new Error(`runs/sees.json 找不到：${c.stmt}`);
    if ((hit.step.exit_code === 0) !== c.see) throw new Error(`「${c.zh}」的結束碼和設定不一致`);
    return hit.step;
  });
  const store = ctx.persist('v1', {
    default: { picks: {} },
    validate: (v) => v && typeof v.picks === 'object',
  });
  let st = structuredClone(store.get());
  const save = () => store.set(st);

  const score = h('div', { class: 'se-score', 'aria-live': 'polite' });
  const list = h('ul', { class: 'se-cards' });
  const sum = h('div', { class: 'se-sum' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { st = { picks: {} }; store.reset(); render(); } }, '重來');
  el.append(h('div', { class: 'se' }, h('div', { class: 'se-top' }, score, reset), list, sum));

  function card(c, i) {
    const p = st.picks[i];
    const done = p != null;
    const right = done && p === c.see;
    const li = h('li', { class: `se-card${done ? (right ? ' is-ok' : ' is-bad') : ''}` });
    const code = heredocCode(steps[i].cmd);
    li.append(h('h4', {}, `${i + 1}. ${c.zh}`), codeBlock(ctx, code.slice(1), { label: '交給 Lean 的程式碼（第一行 import Mathlib 省略）' }));
    const btns = h('div', { class: 'se-btns', role: 'group', 'aria-label': `第 ${i + 1} 句：omega 看得懂嗎？` });
    [[true, '看得懂'], [false, '看不懂']].forEach(([v, t]) => {
      const b = h('button', { type: 'button', class: 'ac-btn', disabled: done, onclick: () => { st.picks[i] = v; save(); render(); list.children[i]?.querySelector('.se-why')?.focus?.(); } }, t);
      if (done) {
        b.dataset.mark = v === c.see ? 'ok' : (v === p ? 'bad' : '');
        if (v === c.see) b.prepend('✓ ');
        if (v === p) b.append(h('span', { class: 'ac-sr-only' }, '（你選的）'));
      }
      btns.append(b);
    });
    li.append(btns);
    if (done) {
      li.append(h('p', { class: 'se-why', tabindex: '-1', html: inlineMd(`${right ? '**對。**' : '**不對。**'}${c.see ? '收下（結束碼 0）：' : '不收：'}${c.why}`) }));
      li.append(outBox(ctx, steps[i].output, { exit: steps[i].exit_code, empty: '（沒有任何訊息＝收下）',
        hl: [/^\s+[^\n]*[≤≥][^\n]*$/m, /^ a := .*$/m, /No usable constraints found/] }));
    }
    return li;
  }

  function render() {
    list.replaceChildren(...CARDS.map(card));
    const done = CARDS.filter((_, i) => st.picks[i] != null).length;
    const right = CARDS.filter((c, i) => st.picks[i] === c.see).length;
    score.innerHTML = `八句都是<strong>對的</strong>，所以收不收只看 omega 看不看得懂。分好 <strong>${done}</strong>／8，分對 <strong>${right}</strong>`;
    if (done === CARDS.length) {
      sum.hidden = false;
      sum.replaceChildren(
        h('div', { class: 'is-yes' }, h('h5', {}, 'omega 看得懂'), h('ul', {}, CARDS.filter((c) => c.see).map((c) => h('li', {}, c.part)))),
        h('div', {}, h('h5', {}, 'omega 看不懂'), h('ul', {}, CARDS.filter((c) => !c.see).map((c) => h('li', {}, c.part)), h('li', {}, '不認識的函數（例如 `double n`，要先 `unfold`）'))));
      sum.querySelectorAll('li').forEach((li) => { li.innerHTML = inlineMd(li.textContent); });
    } else {
      sum.hidden = true;
      sum.replaceChildren();
    }
  }
  render();
}
