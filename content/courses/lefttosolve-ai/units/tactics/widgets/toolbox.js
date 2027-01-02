// 選對工具：7 個目標 × 8 個 tactic，每一格都在沙盒裡真的交給 Lean 4.36.0＋Mathlib 檢查（runs/toolbox.json，56 步）。
// 讀者先勾「猜哪幾個會收下」，再一次揭曉；點 tactic 看 Lean 的原文；下方總表隨揭曉填滿。
// 收不收以紀錄的結束碼為準（依指令裡的敘述與 tactic 找步驟）。
import { KIT_CSS, outBox, codeBlock, heredocCode } from '../../_shared/leankit.js';

const CSS = `
.tb { display: grid; gap: .7rem; }
.tb-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem .8rem; }
.tb-top .ac-choice { flex-wrap: wrap; }
.tb-score { font-size: .9rem; color: var(--ac-fg-muted); }
.tb-score strong { color: var(--ac-fg); }
.tb-goal { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .65rem .75rem; display: grid; gap: .55rem; }
.tb-goal h4 { margin: 0; font-size: 1.02rem; }
.tb-goal > p { margin: 0; }
.tb-q { margin: 0; font-weight: 600; }
.tb-tacs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .4rem; }
@container (max-width: 560px) { .tb-tacs { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.tb-tac { min-height: 44px; padding: .3rem .45rem; border-radius: var(--ac-radius-sm); border: 2px solid var(--ac-border-strong); background: var(--ac-bg);
  color: var(--ac-fg); font: 600 .9rem var(--ac-font-mono); cursor: pointer; display: grid; justify-items: center; gap: .05rem; }
.tb-tac small { font: .74rem var(--ac-font-sans); color: var(--ac-fg-muted); font-weight: 400; }
.tb-tac:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.tb-tac[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.tb-tac.is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.tb-tac.is-bad { border-color: var(--ac-border); background: var(--ac-surface-2); color: var(--ac-fg-muted); }
.tb-tac.is-sel { box-shadow: 0 0 0 3px var(--ac-accent); }
.tb-tac.is-miss small { color: var(--ac-danger); font-weight: 700; }
.tb-go { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
.tb-go p { margin: 0; font-size: .88rem; color: var(--ac-fg-muted); }
.tb-lesson { border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft); padding: .5rem .7rem; border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; margin: 0; font-size: .94rem; }
.tb-detail { display: grid; gap: .4rem; }
.tb-detail > p { margin: 0; font-size: .92rem; }
.tb-grid { overflow-x: auto; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); }
.tb-grid table { border-collapse: collapse; width: 100%; font-size: .85rem; }
.tb-grid th, .tb-grid td { border-bottom: 1px solid var(--ac-border); padding: 0; text-align: center; }
.tb-grid thead th { background: var(--ac-surface-2); font: 600 .78rem var(--ac-font-mono); padding: .35rem .15rem; }
.tb-grid thead th span { writing-mode: vertical-rl; transform: rotate(180deg); display: inline-block; white-space: nowrap; }
.tb-grid tbody th { text-align: left; padding: .2rem .45rem; font-weight: 600; white-space: nowrap; }
.tb-rl-num { display: none; }
@container (max-width: 560px) { .tb-rl-full { display: none; } .tb-rl-num { display: inline; } .tb-grid tbody th { padding: .2rem .35rem; } }
.tb-grid thead th.tb-corner span { writing-mode: horizontal-tb; transform: none; }
.tb-grid tfoot td, .tb-grid tfoot th { font-size: .8rem; color: var(--ac-fg-muted); padding: .3rem .2rem; border-bottom: 0; }
.tb-cell { width: 100%; min-width: 30px; min-height: 44px; border: 0; background: none; color: var(--ac-fg-subtle); font: 700 .95rem var(--ac-font-sans); cursor: pointer; }
.tb-cell:focus-visible { outline: none; box-shadow: inset var(--ac-focus-ring); }
.tb-cell.is-ok { color: var(--ac-ok); background: var(--ac-ok-soft); }
.tb-cell.is-bad { color: var(--ac-danger); }
.tb-cell.is-cur { box-shadow: inset 0 0 0 2px var(--ac-accent); }
.tb-nav { display: flex; flex-wrap: wrap; gap: .5rem; justify-content: space-between; }
/* 手機上可以點的東西至少 44px 高：分頁鈕、上一題／全部重來／下一題、揭曉鈕 */
.tb-top .ac-choice__btn { min-height: 44px; min-width: 44px; }
.tb-nav .ac-btn, .tb-go .ac-btn { min-height: 44px; }
`;

const TACS = [
  { id: 'norm_num', zh: '算數字' },
  { id: 'simp', zh: '用規則化簡' },
  { id: 'ring', zh: '代數恆等式' },
  { id: 'linarith', zh: '一次不等式' },
  { id: 'nlinarith', zh: '含平方的不等式' },
  { id: 'positivity', zh: '證明 > 0' },
  { id: 'omega', zh: '整數算術' },
  { id: 'decide', zh: '直接算真假' },
];

const GOALS = [
  {
    stmt: 'example : (2 : ℝ) ^ 10 = 1024 := by', short: '2¹⁰ = 1024',
    zh: '算數字：2 的 10 次方等於 1024（在實數 ℝ 裡）。',
    lesson: '算數字交給 `norm_num`。`ring`、`linarith`、`nlinarith` 也會順手把數字算掉，所以也過了。`simp` 找不到能用的規則，回報 `made no progress`；`decide` 碰到實數就卡住。',
  },
  {
    stmt: 'example : Nat.Prime 97 := by', short: '97 是質數',
    zh: '97 是質數。',
    lesson: '判斷質數：`norm_num` 或 `decide`。`decide` 只能算**沒有變數**的命題，這題剛好沒有變數，它就真的去算。其他工具都不懂「質數」。',
  },
  {
    stmt: 'example (a b : ℝ) : (a + b) ^ 2 = a ^ 2 + 2 * a * b + b ^ 2 := by', short: '展開平方',
    zh: '(a + b)² = a² + 2ab + b²（a、b 是實數）。',
    lesson: '展開、整理兩邊是 `ring` 的專長。`linarith`、`nlinarith` 也過了，因為它們動手前會先把式子整理過，整理完兩邊一樣。`norm_num` 不做展開，原封不動留下 `unsolved goals`。',
  },
  {
    stmt: 'example (x : ℝ) (h : x < 3) : 2 * x + 1 < 7 := by', short: 'x<3 ⟹ 2x+1<7',
    zh: '已知 x < 3，證明 2x + 1 < 7（x 是實數）。',
    lesson: '從已知的不等式推出新的不等式：`linarith`（把已知乘 2 再加 1）。x 是實數，所以 `omega` 不行；有變數 x，所以 `decide` 不行。',
  },
  {
    stmt: 'example (x : ℝ) : 0 < x ^ 2 + 1 := by', short: 'x²+1 > 0',
    zh: 'x² + 1 一定是正的（x 是實數）。',
    lesson: '「一定是正的」交給 `positivity`。`linarith` 把 x² 當成一個不認識的新東西，推不出來；`nlinarith` 會考慮平方，所以過了。',
  },
  {
    stmt: 'example (A : Set ℕ) : A ∩ A = A := by', short: 'A ∩ A = A',
    zh: '集合 A 和自己取交集，還是 A。',
    lesson: '集合的化簡：`simp` 有「A ∩ A = A」這條規則（`norm_num` 內部也會用 simp，所以也過了）。其他工具都是處理數字的，碰到集合就沒辦法。',
  },
  {
    stmt: 'example (n : ℕ) (h : n % 4 = 3) : n % 2 = 1 := by', short: '餘數',
    zh: '除以 4 餘 3，則除以 2 餘 1（n 是自然數）。',
    lesson: '只有 `omega` 過。Mathlib 的 `linarith` 不懂 `%`（餘數），把它當成不認識的東西。omega 雖然是 Lean 內建的，在 Mathlib 的時代一樣很常用。',
  },
];

export async function mount(el, ctx) {
  const { h, inlineMd, findStep, choiceGroup } = ctx.lib;
  ctx.css(KIT_CSS);
  ctx.css(CSS);
  const run = await ctx.runs('toolbox');
  const cell = GOALS.map((g) => TACS.map((t) => {
    const hit = findStep(run, (s) => String(s.cmd).includes(g.stmt) && String(s.cmd).includes(`\n  ${t.id}\nEOF`));
    if (!hit) throw new Error(`runs/toolbox.json 找不到：${g.short} × ${t.id}`);
    return hit.step;
  }));
  const ok = (gi, ti) => cell[gi][ti].exit_code === 0;

  const sig = `${GOALS.length}x${TACS.length}`;
  const store = ctx.persist('v1', {
    default: { sig, cur: 0, guess: {}, rev: {}, sel: {} },
    validate: (v) => v && v.sig === sig && typeof v.guess === 'object',
  });
  let st = structuredClone(store.get());
  st.retry = st.retry || {};
  const save = () => store.set(st);
  // 看過哪幾題的答案：「全部重來」也不清掉。重來後再揭曉這幾題，標成看過答案之後的重答，不算分。
  const seenStore = ctx.persist('seen', { default: {}, validate: (v) => v && typeof v === 'object' && !Array.isArray(v) });
  const seen = { ...seenStore.get() };
  GOALS.forEach((_, i) => { if (st.rev[i]) seen[i] = true; });
  seenStore.set(seen);

  const score = h('div', { class: 'tb-score', 'aria-live': 'polite' });
  const tabs = choiceGroup(GOALS.map((g, i) => ({ id: String(i), label: `${i + 1}. ${g.short}` })), {
    label: '選一個目標', value: String(st.cur),
    onChange: (id) => { if (id == null) return; st.cur = Number(id); save(); render(); },
  });
  const body = h('div', { class: 'tb-goal' });
  const nav = h('div', { class: 'tb-nav' });
  const grid = h('div', { class: 'tb-grid' });
  el.append(h('div', { class: 'tb' }, h('div', { class: 'tb-top' }, tabs.el, score), body, nav,
    h('p', { class: 'tb-q' }, '總表：揭曉過的目標會填上 ✓（收下）或 ✗（不收）。點揭曉過的格子看那一格的 Lean 輸出；點還沒揭曉的「·」會跳到那一題。'), grid));

  const hits = (gi) => TACS.filter((t, ti) => (st.guess[gi] || []).includes(t.id) === ok(gi, ti)).length;
  // 整體進度（只算第一次作答；看過答案之後的重答不算分）
  const overall = () => {
    const counted = GOALS.map((_, i) => i).filter((i) => st.rev[i] && !st.retry[i]);
    const total = counted.reduce((s, i) => s + hits(i), 0);
    const re = GOALS.filter((_, i) => st.rev[i] && st.retry[i]).length;
    const revCount = GOALS.filter((_, i) => st.rev[i]).length;
    return { revCount, counted: counted.length, total, re };
  };
  const overallText = () => {
    const o = overall();
    if (!o.revCount) return `全部 ${GOALS.length} 題都還沒揭曉。`;
    if (!o.counted) return `全部：揭曉 ${o.revCount}／${GOALS.length} 題，都是看過答案之後的重答，不算分。`;
    return `全部：揭曉 ${o.revCount}／${GOALS.length} 題，共猜中 ${o.total}／${o.counted * 8} 格${o.re ? `（另有 ${o.re} 題是看過答案之後的重答，不算分）` : ''}。`;
  };

  function render() {
    const gi = st.cur;
    const g = GOALS[gi];
    const rev = !!st.rev[gi];
    const guess = new Set(st.guess[gi] || []);
    if (tabs.value !== String(gi)) tabs.set(String(gi));
    [...tabs.el.querySelectorAll('button')].forEach((b, i) => {
      let badge = b.querySelector('.ac-choice__badge');
      if (!st.rev[i]) { badge?.remove(); return; }
      if (!badge) { badge = h('span', { class: 'ac-choice__badge' }); b.append(badge); }
      badge.textContent = st.retry[i] ? '重答' : `${hits(i)}/8`;
    });
    const o = overall();
    score.innerHTML = `揭曉 <strong>${o.revCount}</strong>／${GOALS.length} 題，猜中 <strong>${o.total}</strong>／${o.counted * 8} 格${o.re ? `（另有 ${o.re} 題重答，不算分）` : ''}`;
    const retry = !!st.retry[gi];

    const code = heredocCode(cell[gi][0].cmd).slice(0, -1); // 拿掉最後一行（tactic），換成「?」
    const kids = [
      h('h4', {}, `目標 ${gi + 1}：${g.short}`),
      h('p', { html: inlineMd(g.zh) }),
    ];
    const selT = rev ? (st.sel[gi] || TACS.find((t, ti) => ok(gi, ti))?.id || TACS[0].id) : null;
    const selI = TACS.findIndex((t) => t.id === selT);
    kids.push(codeBlock(ctx, rev ? [...code, `  ${selT}`] : [...code, '  ?   -- 換成哪一個 tactic？'], { ln: 1, hl: [code.length + 1], label: '交給 Lean 的程式碼' }));
    kids.push(h('p', { class: 'tb-q' }, rev
      ? (retry ? '結果（綠色＝Lean 收下）。點一個看 Lean 的原文：' : '結果（綠色＝Lean 收下；「猜錯」表示和你的猜測不同）。點一個看 Lean 的原文：')
      : '你猜哪幾個 tactic 會被 Lean 收下？可以複選，也可以都不選。'));
    const btns = TACS.map((t, ti) => {
      const good = ok(gi, ti);
      const guessed = guess.has(t.id);
      const cls = ['tb-tac'];
      let sub = t.zh;
      if (rev) {
        cls.push(good ? 'is-ok' : 'is-bad');
        if (guessed !== good && !retry) { cls.push('is-miss'); sub = good ? '✓ 收下（猜錯）' : '✗ 不收（猜錯）'; } else sub = good ? '✓ 收下' : '✗ 不收';
        if (t.id === selT) cls.push('is-sel');
      }
      return h('button', {
        type: 'button', class: cls.join(' '),
        'aria-pressed': rev ? String(t.id === selT) : String(guessed),
        'aria-label': rev ? `${t.id}：${good ? '收下' : '不收'}${guessed !== good && !retry ? '，和你的猜測不同' : ''}。顯示輸出` : `${t.id}（${t.zh}）：${guessed ? '猜會收下' : '沒選'}`,
        onclick: () => {
          if (rev) { st.sel[gi] = t.id; } else {
            const s = new Set(st.guess[gi] || []);
            if (s.has(t.id)) s.delete(t.id); else s.add(t.id);
            st.guess[gi] = TACS.map((x) => x.id).filter((x) => s.has(x));
          }
          save(); render();
          body.querySelectorAll('.tb-tac')[ti]?.focus();
        },
      }, t.id, h('small', {}, sub));
    });
    kids.push(h('div', { class: 'tb-tacs', role: 'group', 'aria-label': 'tactic' }, ...btns));
    if (!rev) {
      kids.push(h('div', { class: 'tb-go' },
        h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => {
          if (seen[gi]) st.retry[gi] = true; else delete st.retry[gi];
          seen[gi] = true; seenStore.set(seen);
          st.rev[gi] = true; st.guess[gi] = st.guess[gi] || []; save(); render();
        } }, '交給 Lean 檢查（揭曉 8 格）'),
        h('p', {}, seen[gi]
          ? `已選 ${guess.size} 個。你已經看過這一題的答案：這次揭曉會標成看過答案之後的重答，不算分。`
          : `已選 ${guess.size} 個。${overallText()}`)));
    } else {
      const step = cell[gi][selI];
      const right = TACS.filter((t, ti) => ok(gi, ti)).map((t) => `\`${t.id}\``).join('、');
      const lead = retry ? '**（看過答案之後的重答，不算數。）**' : `**猜中 ${hits(gi)}／8 格。**`;
      kids.push(h('p', { class: 'tb-lesson' }, h('span', { html: inlineMd(`${lead}${overallText()}`) }), h('br'), h('span', { html: inlineMd(`收下的是 ${right}。${g.lesson}`) })));
      kids.push(h('div', { class: 'tb-detail' },
        h('p', { html: inlineMd(`**\`${selT}\` 的實跑輸出**（${TACS[selI].zh}）：`) }),
        outBox(ctx, step.output, { exit: step.exit_code, hl: [/error[^:]*: [^\n]*/, /The `ring` tactic failed to close the goal/], empty: '（沒有任何訊息＝收下）' })));
    }
    body.replaceChildren(...kids);

    nav.replaceChildren(
      h('button', { type: 'button', class: 'ac-btn ac-btn--sm', disabled: gi === 0, onclick: () => { st.cur = gi - 1; save(); render(); } }, '← 上一題'),
      h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { st = { sig, cur: 0, guess: {}, rev: {}, sel: {}, retry: {} }; store.reset(); render(); } }, '全部重來'),
      h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary', disabled: gi === GOALS.length - 1, onclick: () => { st.cur = gi + 1; save(); render(); } }, '下一題 →'),
    );
    renderGrid();
  }

  function renderGrid() {
    const head = h('tr', {}, h('th', { scope: 'col', class: 'tb-corner' }, h('span', {}, '目標')), ...TACS.map((t) => h('th', { scope: 'col' }, h('span', {}, t.id))));
    const rows = GOALS.map((g, gi) => h('tr', {}, h('th', { scope: 'row', title: g.short }, h('span', { class: 'tb-rl-full' }, `${gi + 1}. ${g.short}`), h('span', { class: 'tb-rl-num', 'aria-label': `目標 ${gi + 1}：${g.short}` }, String(gi + 1))), ...TACS.map((t, ti) => {
      const rev = !!st.rev[gi];
      const good = ok(gi, ti);
      const cur = gi === st.cur && rev && (st.sel[gi] || TACS.find((x, k) => ok(gi, k))?.id) === t.id;
      return h('td', {}, h('button', {
        type: 'button', class: `tb-cell${rev ? (good ? ' is-ok' : ' is-bad') : ''}${cur ? ' is-cur' : ''}`,
        'aria-label': `目標 ${gi + 1}（${g.short}）× ${t.id}：${rev ? (good ? '收下' : '不收') : '還沒揭曉'}`,
        onclick: () => { st.cur = gi; if (rev) st.sel[gi] = t.id; save(); render(); body.scrollIntoView?.({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' }); },
      }, rev ? (good ? '✓' : '✗') : '·'));
    })));
    const all = GOALS.every((_, gi) => st.rev[gi]);
    const foot = all ? h('tfoot', {}, h('tr', {}, h('th', { scope: 'row' }, '收下幾題'), ...TACS.map((t, ti) => h('td', {}, String(GOALS.filter((_, gi) => ok(gi, ti)).length))))) : null;
    grid.replaceChildren(h('table', {}, h('caption', { class: 'ac-sr-only' }, '7 個目標 × 8 個 tactic 的結果'), h('thead', {}, head), h('tbody', {}, rows), foot));
  }

  render();
}
