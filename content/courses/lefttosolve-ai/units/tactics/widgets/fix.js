// 修一修：AI 交來的證明用錯了工具，Lean 擋下。讀者從 8 個 tactic 挑一個換上去，
// 看預錄的實跑結果（runs/toolbox.json 的 56 格）。選錯會看到 Lean 原文，並提示這個訊息代表什麼。
import { KIT_CSS, outBox, codeBlock, heredocCode } from '../../_shared/leankit.js';

const CSS = `
.fx { display: grid; gap: .65rem; }
.fx-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem .8rem; }
.fx-dots { display: flex; flex-wrap: wrap; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.fx-dot { min-width: 44px; min-height: 44px; border-radius: 999px; border: 2px solid var(--ac-border-strong); background: var(--ac-bg);
  color: var(--ac-fg-muted); font: 600 .85rem var(--ac-font-sans); cursor: pointer; }
.fx-dot:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.fx-dot[aria-current="step"] { border-color: var(--ac-accent); color: var(--ac-accent); box-shadow: 0 0 0 2px var(--ac-accent-soft); }
.fx-dot.is-ok { background: var(--ac-ok-soft); border-color: var(--ac-ok); color: var(--ac-ok); }
.fx-score { font-size: .9rem; color: var(--ac-fg-muted); }
.fx-score strong { color: var(--ac-fg); }
.fx-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .65rem .75rem; display: grid; gap: .55rem; }
.fx-card h4 { margin: 0; font-size: 1rem; }
.fx-card p { margin: 0; }
.fx-lab { font-size: .85rem; color: var(--ac-fg-muted); }
.fx-tacs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .4rem; }
@container (max-width: 560px) { .fx-tacs { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.fx-tac { min-height: 44px; border-radius: var(--ac-radius-sm); border: 2px solid var(--ac-border-strong); background: var(--ac-bg); color: var(--ac-fg);
  font: 600 .88rem var(--ac-font-mono); cursor: pointer; display: grid; justify-items: center; gap: .05rem; padding: .25rem .3rem; }
.fx-tac small { font: .72rem var(--ac-font-sans); color: var(--ac-fg-muted); font-weight: 400; }
.fx-tac:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.fx-tac[disabled] { cursor: default; }
.fx-tac.is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.fx-tac.is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.fx-tac.is-ai { opacity: .55; border-style: dashed; }
.fx-res { display: grid; gap: .4rem; }
.fx-hint { border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft); padding: .45rem .65rem; border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; font-size: .93rem; }
.fx-nav { display: flex; flex-wrap: wrap; gap: .5rem; justify-content: space-between; }
/* 手機上可以點的東西至少 44px 高：上一題／全部重來／下一題、速查表開關 */
.fx .ac-btn { min-height: 44px; }
.fx-cheat { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); overflow-x: auto; }
.fx-cheat[hidden] { display: none; }
.fx-cheat table { width: 100%; border-collapse: collapse; font-size: .88rem; }
.fx-cheat th, .fx-cheat td { padding: .35rem .55rem; border-bottom: 1px solid var(--ac-border); text-align: left; vertical-align: top; }
.fx-cheat tr:last-child td { border-bottom: 0; }
.fx-cheat thead th { background: var(--ac-surface-2); }
.fx-cheat td:first-child { white-space: nowrap; }
`;

const TACS = [
  ['norm_num', '算數字'], ['simp', '用規則化簡'], ['ring', '代數恆等式'], ['linarith', '一次不等式'],
  ['nlinarith', '含平方的不等式'], ['positivity', '證明 > 0'], ['omega', '整數算術'], ['decide', '直接算真假'],
];
// 每題：目標敘述（在 toolbox.json 裡找）、AI 用錯的工具、這一題在白話裡是什麼
const TASKS = [
  { stmt: 'example (x : ℝ) : 0 < x ^ 2 + 1 := by', ai: 'omega', zh: '證明 x² + 1 一定是正的（x 是實數）。AI 用了 `omega`。' },
  { stmt: 'example (x : ℝ) (h : x < 3) : 2 * x + 1 < 7 := by', ai: 'ring', zh: '已知 x < 3，證明 2x + 1 < 7（x 是實數）。AI 用了 `ring`。' },
  { stmt: 'example (a b : ℝ) : (a + b) ^ 2 = a ^ 2 + 2 * a * b + b ^ 2 := by', ai: 'norm_num', zh: '展開 (a + b)²（a、b 是實數）。AI 用了 `norm_num`。' },
  { stmt: 'example (n : ℕ) (h : n % 4 = 3) : n % 2 = 1 := by', ai: 'linarith', zh: '除以 4 餘 3，則除以 2 餘 1（n 是自然數）。AI 用了 `linarith`。' },
  { stmt: 'example (A : Set ℕ) : A ∩ A = A := by', ai: 'ring', zh: '集合 A 和自己取交集還是 A。AI 用了 `ring`。' },
];
// 失敗訊息速查表（本課實跑原文；替代內容裡有同一張表）
const CHEAT = [
  [['omega'], ['omega could not prove the goal'], '（常附反例線索）'],
  [['norm_num'], ['unsolved goals']],
  [['simp'], ['`simp` made no progress']],
  [['ring'], ['The `ring` tactic failed to close the goal', '`ring_nf` made no progress']],
  [['linarith', 'nlinarith'], ['linarith failed to find a contradiction']],
  [['positivity'], ['not a positivity goal', 'failed to prove positivity']],
  [['decide'], ['Expected type must not contain free variables', 'Tactic `decide` failed to reduce']],
];
// 失敗訊息 → 代表什麼
const HINTS = [
  [/omega could not prove the goal:\nNo usable constraints/, '`omega` 一條都用不上：目標裡沒有整數、自然數的算術（例如實數、集合）。'],
  [/omega could not prove the goal/, '`omega` 看不懂其中一部分（相乘、平方、`%` 以外的東西），或說法本身錯了。'],
  [/made no progress/, '這個工具找不到可以改寫的地方，一步都沒動。'],
  [/The `ring` tactic failed/, '`ring` 只證等式（恆等式），而且兩邊整理完要一模一樣。'],
  [/linarith failed/, '`linarith` 從已知推不出來：它只會把一次的式子加加減減，不懂平方、餘數、集合。'],
  [/not a positivity goal/, '`positivity` 只證「某式子 > 0 或 ≥ 0」這種形狀。'],
  [/must not contain free variables/, '`decide` 只能算沒有變數的具體命題，這題有變數。'],
  [/failed to reduce/, '`decide` 算不下去（例如實數沒辦法直接算）。'],
  [/unsolved goals/, '這個工具做完，目標還在：它幫不上這一類題目。'],
];

export async function mount(el, ctx) {
  const { h, inlineMd, findStep } = ctx.lib;
  ctx.css(KIT_CSS);
  ctx.css(CSS);
  const run = await ctx.runs('toolbox');
  const cell = TASKS.map((t) => Object.fromEntries(TACS.map(([id]) => {
    const hit = findStep(run, (s) => String(s.cmd).includes(t.stmt) && String(s.cmd).includes(`\n  ${id}\nEOF`));
    if (!hit) throw new Error(`runs/toolbox.json 找不到：${t.stmt} × ${id}`);
    return [id, hit.step];
  })));
  TASKS.forEach((t, i) => { if (cell[i][t.ai].exit_code === 0) throw new Error(`第 ${i + 1} 題 AI 的工具其實會過`); });

  const store = ctx.persist('v1', {
    default: { cur: 0, tries: {} },
    validate: (v) => v && typeof v.tries === 'object' && Number.isInteger(v.cur),
  });
  let st = structuredClone(store.get());
  const save = () => store.set(st);
  const solved = (i) => (st.tries[i] || []).some((id) => cell[i][id].exit_code === 0);

  const dots = h('ol', { class: 'fx-dots', 'aria-label': '五個要修的證明' });
  const score = h('div', { class: 'fx-score', 'aria-live': 'polite' });
  const card = h('div', { class: 'fx-card' });
  const nav = h('div', { class: 'fx-nav' });
  const cheat = h('div', { class: 'fx-cheat', hidden: true, id: `fx-cheat-${Math.random().toString(36).slice(2, 8)}` },
    h('table', {}, h('caption', { class: 'ac-sr-only' }, '失敗訊息速查表'),
      h('thead', {}, h('tr', {}, h('th', {}, 'tactic'), h('th', {}, '失敗時 Lean 說（原文開頭）'))),
      h('tbody', {}, CHEAT.map(([ts, ms, extra]) => {
        const join = (arr) => arr.flatMap((x, k) => (k ? ['、', h('code', {}, x)] : [h('code', {}, x)]));
        return h('tr', {}, h('td', {}, ...join(ts)), h('td', {}, ...join(ms), extra || ''));
      }))));
  const cheatBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-expanded': 'false', 'aria-controls': cheat.id,
    onclick: () => { cheat.hidden = !cheat.hidden; cheatBtn.setAttribute('aria-expanded', String(!cheat.hidden)); cheatBtn.textContent = cheat.hidden ? '失敗訊息速查表' : '收起速查表'; } }, '失敗訊息速查表');
  el.append(h('div', { class: 'fx' }, h('div', { class: 'fx-top' }, dots, score), card, nav, h('div', {}, cheatBtn), cheat));

  const hintFor = (out) => (HINTS.find(([re]) => re.test(out)) || [null, ''])[1];

  function render() {
    const i = Math.min(TASKS.length - 1, Math.max(0, st.cur));
    const T = TASKS[i];
    const tries = st.tries[i] || [];
    dots.replaceChildren(...TASKS.map((_, k) => h('li', {}, h('button', {
      type: 'button', class: `fx-dot${solved(k) ? ' is-ok' : ''}`, 'aria-current': k === i ? 'step' : null,
      'aria-label': `第 ${k + 1} 題${solved(k) ? '（修好了）' : ''}`, onclick: () => { st.cur = k; save(); render(); },
    }, String(k + 1)))));
    const first = TASKS.filter((_, k) => { const t = st.tries[k] || []; return t.length && cell[k][t[0]].exit_code === 0; }).length;
    score.innerHTML = `修好 <strong>${TASKS.filter((_, k) => solved(k)).length}</strong>／${TASKS.length}，一次就修好 <strong>${first}</strong>`;

    const code = heredocCode(cell[i][T.ai].cmd);
    const fail = cell[i][T.ai];
    const kids = [
      h('h4', {}, `第 ${i + 1} 題`),
      h('p', { html: inlineMd(T.zh) }),
      h('p', { class: 'fx-lab' }, 'AI 交來的證明，和 Lean 的回應：'),
      codeBlock(ctx, code, { ln: 1, hl: [code.length], label: 'AI 交來的證明' }),
      outBox(ctx, fail.output, { exit: fail.exit_code, hl: [/error[^:]*: [^\n]*/, /The `ring` tactic failed to close the goal/] }),
      h('p', { class: 'fx-hint', html: inlineMd(`**這個訊息代表：**${hintFor(fail.output)}`) }),
      h('p', { style: { fontWeight: 600 } }, solved(i) ? '修好了。也可以再點其他工具，看看還有誰會過：' : '換成哪一個 tactic？點一個交給 Lean（每一格都是預先實跑的結果）：'),
    ];
    const last = tries[tries.length - 1];
    kids.push(h('div', { class: 'fx-tacs', role: 'group', 'aria-label': '換成哪一個 tactic' }, ...TACS.map(([id, zh]) => {
      const tried = tries.includes(id);
      const ok = cell[i][id].exit_code === 0;
      const isAi = id === T.ai;
      const cls = ['fx-tac'];
      if (isAi) cls.push('is-ai'); else if (tried) cls.push(ok ? 'is-ok' : 'is-bad');
      const sub = isAi ? 'AI 用的（不收）' : tried ? (ok ? '✓ 收下' : '✗ 不收') : zh;
      return h('button', {
        type: 'button', class: cls.join(' '), disabled: isAi,
        'aria-label': `${id}（${zh}）${isAi ? '：AI 用的，不收' : tried ? (ok ? '：試過，收下' : '：試過，不收') : ''}`,
        onclick: () => {
          const arr = (st.tries[i] || []).filter((x) => x !== id);
          arr.push(id);
          st.tries[i] = arr; save(); render();
          card.querySelector(`.fx-tac[data-id="${id}"]`)?.focus();
        },
        'data-id': id,
      }, id, h('small', {}, sub));
    })));
    if (last) {
      const s = cell[i][last];
      const ok = s.exit_code === 0;
      const lines = heredocCode(s.cmd);
      kids.push(h('div', { class: 'fx-res', 'aria-live': 'polite' },
        h('p', { class: 'fx-lab' }, `換成 ${last} 之後交給 Lean：`),
        codeBlock(ctx, lines, { ln: 1, hl: [lines.length], label: `換成 ${last} 的證明` }),
        outBox(ctx, s.output, { exit: s.exit_code, empty: '（沒有任何訊息＝收下）', hl: [/error[^:]*: [^\n]*/, /The `ring` tactic failed to close the goal/] }),
        h('p', { class: 'fx-hint', html: inlineMd(ok ? `**收下了。** 用了 ${tries.length} 次。` : `**還是不收。** ${hintFor(s.output)}再換一個試試。`) })));
    }
    card.replaceChildren(...kids);
    nav.replaceChildren(
      h('button', { type: 'button', class: 'ac-btn ac-btn--sm', disabled: i === 0, onclick: () => { st.cur = i - 1; save(); render(); } }, '← 上一題'),
      h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { st = { cur: 0, tries: {} }; store.reset(); render(); } }, '全部重來'),
      h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary', disabled: i === TASKS.length - 1, onclick: () => { st.cur = i + 1; save(); render(); } }, '下一題 →'));
  }
  render();
}
