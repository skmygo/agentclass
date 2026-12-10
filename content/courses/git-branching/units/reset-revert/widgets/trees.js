// reset 的三棵樹：HEAD（分支指向的 commit）、暫存區（index）、工作目錄。
// 按三種 reset，看哪幾個區域被改回上一個 commit 的內容，並推算 `git status --short` 的兩欄。
// 「工作目錄還有沒 commit 的修改」打開時，示範 --hard 會把它一起清掉。
// 內容與實跑 runs/reset-modes.json 一致（v1＝553f5f9、v2＝a8d88b2）；「沒 commit 的修改」三種結果來自 runs/reset-dirty.json
// （另一個小 repo 重現同樣兩個 commit，雜湊值不同）。按下任一模式時，下方直接顯示那一步的真機輸出。

const CSS = `
.rt { display: grid; gap: .8rem; font-size: .92rem; }
.rt-bar { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.rt-bar .ac-btn { font-family: var(--ac-font-mono); font-size: .82rem; }
.rt-bar .ac-btn[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); }
.rt-opt { display: inline-flex; gap: .4rem; align-items: center; min-height: 36px; font-size: .85rem; color: var(--ac-fg-muted); cursor: pointer; }
.rt-opt input { width: 1.05rem; height: 1.05rem; accent-color: var(--ac-accent); }
.rt-graph { display: flex; align-items: center; gap: .5rem; flex-wrap: wrap; font-family: var(--ac-font-mono); font-size: .82rem; }
.rt-c { display: inline-flex; flex-direction: column; align-items: center; gap: .15rem; padding: .3rem .55rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); }
.rt-c.is-tip { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.rt-c.is-ghost { border-style: dashed; color: var(--ac-fg-subtle); }
.rt-c small { font-family: var(--ac-font-sans); font-size: .75rem; color: var(--ac-fg-muted); }
.rt-pill { padding: .05rem .45rem; border-radius: 6px; background: var(--ac-accent); color: var(--ac-accent-fg); font-weight: 700; }
.rt-arrow { color: var(--ac-fg-subtle); }
.rt-trees { display: grid; gap: .5rem; grid-template-columns: 1fr; }
@container (min-width: 600px) { .rt-trees { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.rt-tree { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .5rem .65rem; display: grid; gap: .3rem; min-width: 0; transition: background-color .4s, border-color .4s; }
.rt-tree h4 { margin: 0; font-size: .85rem; display: flex; justify-content: space-between; gap: .4rem; flex-wrap: wrap; }
.rt-tree h4 small { font-weight: 400; color: var(--ac-fg-muted); }
.rt-tree pre { margin: 0; font-family: var(--ac-font-mono); font-size: .82rem; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.rt-tree .rt-ver { font-size: .78rem; color: var(--ac-fg-muted); }
.rt-tree.is-changed { border-color: var(--ac-warn); background: var(--ac-warn-soft); }
.rt-tree.is-lost { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.rt-new { color: var(--ac-ok); font-weight: 700; }
.rt-out { margin: 0; padding: .5rem .7rem; background: var(--ac-term-bg); color: var(--ac-term-fg); border-radius: var(--ac-radius-sm); font-family: var(--ac-font-mono); font-size: .82rem; line-height: 1.55; white-space: pre-wrap; }
.rt-out .x { color: var(--ac-ansi-2, #4ade80); }
.rt-out .y { color: var(--ac-ansi-1, #f87171); }
.rt-out .p { color: var(--ac-term-prompt); }
.rt-note { margin: 0; padding: .55rem .8rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.7; }
.rt-cap { margin: 0 0 -.5rem; font-size: .8rem; color: var(--ac-fg-muted); }
.rt-real { display: grid; gap: .3rem; }
.rt-real .ac-wterm { font-size: .78rem; }
.rt-real figure { margin: 0; }
.rt-note.is-danger { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
`;

// 檔案 menu.txt 的最後兩行（其餘行三個版本都一樣）
const V = {
  v1: { label: '553f5f9 的內容', lines: ['熱可可 70', '桂花拿鐵 100'] },
  v2: { label: 'a8d88b2 的內容', lines: ['桂花拿鐵 100', '黑糖拿鐵 95'] },
  v3: { label: '沒 commit 的修改', lines: ['桂花拿鐵 100', '黑糖拿鐵 99'] },
};

const MODES = {
  soft: { cmd: 'git reset --soft HEAD~1', step: 2, dirtyStep: 3, note: '只移動分支：<strong>暫存區與工作目錄都不動</strong>。修改像是「已經 git add、還沒 commit」，馬上可以重新 commit（例如改訊息、把幾個 commit 併成一個）。' },
  mixed: { cmd: 'git reset HEAD~1', step: 4, dirtyStep: 4, note: '移動分支，並把<strong>暫存區</strong>改成上一個 commit 的內容；工作目錄不動。修改還在檔案裡，但變回「還沒 git add」。這是不加選項時的預設。' },
  hard: { cmd: 'git reset --hard HEAD~1', step: 6, dirtyStep: 5, note: '移動分支，<strong>暫存區與工作目錄全部</strong>改成上一個 commit 的內容。那個 commit 的修改從檔案裡消失（commit 本身還能用 reflog 找回）。' },
};

export async function mount(el, ctx) {
  const { h, runStep, termFromStep } = ctx.lib;
  const runs = await ctx.loadRuns(['reset-modes', 'reset-dirty']);
  el.append(h('style', {}, CSS));
  let mode = null;
  let dirty = false;

  const btns = Object.entries(MODES).map(([k, m]) => h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', onclick: () => { mode = mode === k ? null : k; render(); } }, m.cmd));
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--ghost', onclick: () => { mode = null; render(); } }, '重來');
  const dirtyBox = h('input', { type: 'checkbox' });
  dirtyBox.addEventListener('change', () => { dirty = dirtyBox.checked; render(); }, { signal: ctx.signal });
  const graph = h('div', { class: 'rt-graph', 'aria-live': 'polite' });
  const trees = h('div', { class: 'rt-trees' });
  const out = h('pre', { class: 'rt-out', 'aria-label': '依三棵樹推出來的 git status --short' });
  const real = h('div', { class: 'rt-real' });
  const note = h('p', { class: 'rt-note', 'aria-live': 'polite' });
  el.append(h('div', { class: 'rt' },
    h('div', { class: 'rt-bar', role: 'group', 'aria-label': 'reset 模式' }, btns, reset),
    h('label', { class: 'rt-opt' }, dirtyBox, '工作目錄還有一個沒 commit 的修改（黑糖拿鐵改成 99 元）'),
    graph, trees, h('p', { class: 'rt-cap' }, '依三棵樹推出來的 git status --short：'), out, note, real));

  function tree(title, sub, ver, before, lost) {
    const changed = before !== ver;
    return h('div', { class: `rt-tree${lost ? ' is-lost' : changed ? ' is-changed' : ''}` },
      h('h4', {}, title, h('small', {}, sub)),
      h('pre', {}, '…\n' + V[ver].lines.join('\n')),
      h('span', { class: 'rt-ver' }, changed ? `被改成：${V[ver].label}` : `沒變：${V[ver].label}`));
  }

  function status(head, index, wt) {
    const x = index !== head ? 'M' : ' ';
    const y = wt !== index ? 'M' : ' ';
    return x === ' ' && y === ' ' ? '' : `${x}${y} menu.txt`;
  }

  function render() {
    btns.forEach((b, i) => b.setAttribute('aria-pressed', String(Object.keys(MODES)[i] === mode)));
    const before = { head: 'v2', index: 'v2', wt: dirty ? 'v3' : 'v2' };
    let st = { ...before };
    if (mode === 'soft') st = { ...before, head: 'v1' };
    if (mode === 'mixed') st = { ...before, head: 'v1', index: 'v1' };
    if (mode === 'hard') st = { head: 'v1', index: 'v1', wt: 'v1' };
    const moved = st.head === 'v1';

    graph.textContent = '';
    graph.append(
      h('span', { class: `rt-c${moved ? ' is-tip' : ''}` }, '553f5f9', h('small', {}, 'README 加上外送說明'), moved ? h('span', { class: 'rt-pill' }, 'HEAD → main') : null),
      h('span', { class: 'rt-arrow', 'aria-hidden': 'true' }, '←'),
      h('span', { class: `rt-c${moved ? ' is-ghost' : ' is-tip'}` }, 'a8d88b2', h('small', {}, '試賣黑糖拿鐵'), moved ? h('small', {}, '沒有分支指向') : h('span', { class: 'rt-pill' }, 'HEAD → main')));

    trees.textContent = '';
    trees.append(
      tree('HEAD', '分支指向的 commit', st.head, before.head, false),
      tree('暫存區', 'index：下次 commit 的內容', st.index, before.index, false),
      tree('工作目錄', '你看到、編輯的檔案', st.wt, before.wt, dirty && mode === 'hard'));

    const s = status(st.head, st.index, st.wt);
    out.textContent = '';
    out.append(h('span', { class: 'p' }, `$ ${mode ? `${MODES[mode].cmd} && ` : ''}git status --short\n`));
    if (s) out.append(h('span', { class: 'x' }, s[0]), h('span', { class: 'y' }, s[1]), s.slice(2));
    else out.append('（沒有輸出：三個區域內容一致）');

    // 真機對照：乾淨的情況取 reset-modes.json，有沒 commit 的修改時取 reset-dirty.json
    real.replaceChildren();
    const runName = dirty ? 'reset-dirty' : 'reset-modes';
    const n = mode ? (dirty ? MODES[mode].dirtyStep : MODES[mode].step) : (dirty ? 2 : null);
    const rs = n ? runStep(runs[runName], n) : null;
    if (rs) {
      real.append(h('p', { class: 'rt-cap' }, `真機對照：runs/${runName}.json 第 ${n} 步${dirty ? '（另一個小 repo，雜湊值不同）' : ''}`),
        termFromStep(rs, { prompt: '$', ansi: true, label: `實跑紀錄 ${runName} 第 ${n} 步` }));
    }

    if (!mode) {
      note.className = 'rt-note';
      note.innerHTML = dirty
        ? '現在 main 指向 <code>a8d88b2</code>（試賣黑糖拿鐵），而你又把工作目錄的黑糖拿鐵改成 99 元、還沒 add。<code>git status --short</code> 第二欄的紅色 M 表示「工作目錄和暫存區不同」。按上面三種 reset 比較。'
        : '現在 main 指向 <code>a8d88b2</code>（試賣黑糖拿鐵），三個區域內容一致。按上面三種 reset，看哪幾個區域被改回 <code>553f5f9</code> 的內容。';
      return;
    }
    const m = MODES[mode];
    note.className = `rt-note${dirty && mode === 'hard' ? ' is-danger' : ''}`;
    note.innerHTML = m.note + (dirty
      ? (mode === 'hard' ? ' <strong>你那個沒 commit 的「黑糖拿鐵 99」也一起被清掉了，而且從來沒有 commit 過，reflog 救不回來。</strong>' : ' 你沒 commit 的「黑糖拿鐵 99」還在工作目錄裡。')
      : ` 下方是實跑紀錄第 ${m.step} 步的真機輸出。`);
  }
  render();
}
