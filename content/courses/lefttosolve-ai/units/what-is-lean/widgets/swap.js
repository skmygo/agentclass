// AI 悄悄改了題目：原題 oeis-a004642 對照 AI 交來的「證明」（敘述多了 ∧ n < 20）。
// 先猜檢查器收不收（收下了，結束碼 0、公理合規），再在 AI 的敘述裡點出被改的那一段，
// 最後看同一份證明用在原題上被擋下。輸出全部來自 runs/swap.json（Lean 4.36.0＋Mathlib v4.36.0）。
import { KIT_CSS, ask, outBox, codeBlock, heredocCode } from '../../_shared/leankit.js';

const CSS = `
.sw { display: grid; gap: .7rem; }
.sw-cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: .6rem; }
@container (max-width: 640px) { .sw-cols { grid-template-columns: minmax(0, 1fr); } }
.sw-col { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .5rem .6rem; display: grid; gap: .35rem; align-content: start; min-width: 0; }
.sw-col h4 { margin: 0; font-size: .95rem; }
.sw-col p { margin: 0; font-size: .88rem; color: var(--ac-fg-muted); }
.sw-find { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); background: var(--ac-bg); padding: .6rem .7rem; display: grid; gap: .5rem; }
.sw-find > p { margin: 0; }
.sw-find > p:first-child { font-weight: 600; }
.sw-segs { display: flex; flex-wrap: wrap; gap: .3rem; align-items: center; font: .95rem var(--ac-font-mono); }
.sw-seg { min-height: 38px; padding: .2rem .5rem; border-radius: var(--ac-radius-sm); border: 1px dashed var(--ac-border-strong); background: var(--ac-code-bg);
  color: var(--ac-code-fg); font: inherit; cursor: pointer; }
.sw-seg:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.sw-seg.is-same { border-style: solid; border-color: var(--ac-border); opacity: .6; }
.sw-seg.is-hit { border: 2px solid var(--ac-danger); background: var(--ac-danger-soft); color: var(--ac-fg); font-weight: 700; }
.sw-msg { margin: 0; font-size: .93rem; }
.sw-key { border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft); padding: .5rem .7rem; border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; margin: 0; font-size: .95rem; }
`;

// AI 版本的敘述拆成可點的片段；diff＝和原題不一樣的那一段
const SEGS = [
  { t: 'theorem main :', why: '名字一樣，都叫 `main`。' },
  { t: '∀ n : ℕ,', why: '一樣：對每一個自然數 n。' },
  { t: '15 < n', why: '一樣：n 大於 15。' },
  { t: '∧ n < 20', diff: true },
  { t: '→ 0 ∈ Nat.digits 3 (2 ^ n)', why: '一樣：結論都是「2ⁿ 的三進位裡有 0」。' },
];

export async function mount(el, ctx) {
  const { h, inlineMd, findStep } = ctx.lib;
  ctx.css(KIT_CSS);
  ctx.css(CSS);
  const run = await ctx.runs('swap');
  const orig = findStep(run, (s) => String(s.cmd).includes('sorry'));
  const ai = findStep(run, (s) => String(s.cmd).includes('∧ n < 20'));
  const reuse = findStep(run, (s) => String(s.cmd).includes('intro n h1'));
  if (!orig || !ai || !reuse) throw new Error('runs/swap.json 的步驟和預期不同');
  if (ai.step.exit_code !== 0 || reuse.step.exit_code === 0) throw new Error('runs/swap.json 的結束碼和預期不同');

  const store = ctx.persist('v1', {
    default: { q: null, clicks: [] },
    validate: (v) => v && Array.isArray(v.clicks),
  });
  let st = structuredClone(store.get());
  const save = () => store.set(st);
  const root = h('div', { class: 'sw' });
  el.append(root);

  function render() {
    const origCode = heredocCode(orig.step.cmd).slice(1);
    const aiCode = heredocCode(ai.step.cmd).slice(1);
    const kids = [h('div', { class: 'sw-cols' },
      h('div', { class: 'sw-col' }, h('h4', {}, '網站上的原題'), codeBlock(ctx, origCode, { label: '原題' }), h('p', {}, '證明的位置還是 sorry，等人來補。')),
      h('div', { class: 'sw-col' }, h('h4', {}, 'AI 交來的「證明」'), codeBlock(ctx, aiCode, { label: 'AI 交來的證明' }), h('p', {}, '沒有 sorry，最後一行請 Lean 列出用到的公理。')))];
    kids.push(ask(ctx, {
      q: 'AI 回報：「證明完成，沒有 sorry。」先猜：Lean 檢查器會收下 AI 這一份嗎？',
      options: [{ t: '收下：沒有 error，公理也都在網站允許的三個裡', ok: true }, { t: '不收：會回報 error' }],
      picked: st.q, row: false,
      onPick: (i) => { st.q = i; save(); render(); },
      explain: '真的收下了：沒有任何 error，`#print axioms` 列出的正好是網站允許的三個標準公理。下面是沙盒的原文。',
    }));
    if (st.q != null) {
      kids.push(outBox(ctx, ai.step.output, { exit: ai.step.exit_code, hl: [/depends on axioms: \[.*\]/] }));
      const found = st.clicks.some((k) => SEGS[k]?.diff);
      const last = st.clicks[st.clicks.length - 1];
      const box = h('div', { class: 'sw-find' },
        h('p', {}, '檢查器收下了。那這題算解了嗎？在 AI 的敘述裡點出和原題不一樣的那一段：'),
        h('div', { class: 'sw-segs', role: 'group', 'aria-label': 'AI 版本的敘述，分成五段' }, ...SEGS.map((s, k) => {
          const clicked = st.clicks.includes(k);
          return h('button', {
            type: 'button', class: `sw-seg${clicked ? (s.diff ? ' is-hit' : ' is-same') : ''}`, disabled: found && !s.diff,
            'aria-pressed': String(clicked),
            onclick: () => { if (!st.clicks.includes(k)) st.clicks.push(k); else st.clicks = [...st.clicks.filter((x) => x !== k), k]; save(); render(); root.querySelectorAll('.sw-seg')[k]?.focus(); },
          }, s.t);
        })));
      if (last != null && !SEGS[last].diff && !found) box.append(h('p', { class: 'sw-msg', 'aria-live': 'polite', html: inlineMd(`這一段和原題${SEGS[last].why} 再找找。`) }));
      kids.push(box);
      if (found) {
        kids.push(h('p', { class: 'sw-msg', 'aria-live': 'polite', html: inlineMd('**就是這一段：`∧ n < 20`（而且 n < 20）。** 原題說的是「所有大於 15 的 n」，有無限多個；AI 版本只要證 n = 16、17、18、19 四個數，所以用 `interval_cases` 一個一個算完就收下了。這是第 2 層的抽查，不是原題。') }));
        kids.push(h('p', { class: 'sw-msg' }, '把同一份證明用在原題上，Lean 立刻擋下：沒有上限，就沒辦法一個一個算。'));
        kids.push(outBox(ctx, reuse.step.output, { exit: reuse.step.exit_code, hl: [/interval_cases failed: could not find upper bound on n/] }));
        kids.push(h('p', { class: 'sw-key', html: inlineMd('**檢查器只保證「檔案裡寫的那一句」被證明了。** 那一句是不是原題，要你自己對：把 AI 交的敘述，一段一段對回原題。') }));
        kids.push(h('div', { style: { display: 'flex', justifyContent: 'flex-end' } }, h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { st = { q: null, clicks: [] }; store.reset(); render(); } }, '重來')));
      }
    }
    root.replaceChildren(...kids);
  }
  render();
}
