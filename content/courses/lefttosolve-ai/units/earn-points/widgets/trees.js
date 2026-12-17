// 「一片關三棵樹」：三個開放問題都被拆成兩片，第二片都已證完，第一片三題的敘述一模一樣。
// 先猜「證完這一片會關閉幾棵樹」，再按按鈕看三棵樹一起關閉、題目頁標的分數加起來。
// 事實來源：擁有者附件 earn-points-facts.md 第四節（2026-12-17～18）。資料放在 <ac-widget> 內嵌 JSON：
// {trees: [{name, score}], status}。狀態存在讀者瀏覽器。

import { KIT_CSS, ask } from '../../_shared/leankit.js';

const CSS = `
.tr { display: grid; gap: .7rem; }
.tr-forest { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .6rem; margin: 0; padding: 0; list-style: none; }
@container (max-width: 600px) { .tr-forest { grid-template-columns: minmax(0, 1fr); } }
.tr-tree { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .55rem .55rem .6rem; display: grid; grid-template-rows: 1fr auto; gap: .5rem; }
.tr-node { border: 2px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); padding: .35rem .45rem; font-size: .88rem; text-align: center;
  transition: background-color .35s, border-color .35s; }
.tr-node strong { display: block; font-size: .95rem; }
.tr-node small { display: block; color: var(--ac-fg-muted); font-size: .78rem; }
.tr-root.is-closed { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.tr-kids { display: grid; grid-template-columns: 1fr 1fr; gap: .4rem; position: relative; padding-top: .7rem; }
.tr-kids::before { content: ''; position: absolute; top: 0; left: 25%; right: 25%; height: .7rem; border: 2px solid var(--ac-border-strong); border-bottom: 0; border-radius: 6px 6px 0 0; }
.tr-a { border-color: var(--ac-cat-5); border-style: dashed; }
.tr-a.is-done { border-style: solid; border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.tr-b.is-done { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.tr-same { display: inline-block; margin-top: .15rem; font-size: .72rem; font-weight: 700; color: var(--ac-cat-5); }
.tr-a.is-done .tr-same { color: var(--ac-ok); }
.tr-bar { display: flex; flex-wrap: wrap; gap: .5rem .9rem; align-items: center; justify-content: space-between; }
.tr-total { font-size: 1rem; }
.tr-total strong { font-size: 1.25rem; }
.tr-status { margin: 0; padding: .45rem .6rem; border-left: 3px solid var(--ac-warn, var(--ac-mark)); background: color-mix(in srgb, var(--ac-mark) 12%, var(--ac-bg)); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; font-size: .92rem; }
.tr-status[hidden] { display: none; }
`;

export function mount(el, ctx) {
  const { h, inlineMd } = ctx.lib;
  ctx.css(KIT_CSS + CSS);
  const trees = (ctx.data?.trees || []).filter((t) => t && t.name && Number.isFinite(t.score));
  if (trees.length < 2) throw new Error('三棵樹的資料不完整（內嵌 JSON 的 trees）');
  const total = trees.reduce((s, t) => s + t.score, 0);

  const store = ctx.persist('trees', { default: { pick: null, done: false }, validate: (v) => v && typeof v.done === 'boolean' });
  let st = structuredClone(store.get());
  const save = () => store.set(st);
  const timers = [];
  ctx.signal.addEventListener('abort', () => timers.forEach(clearTimeout));

  const forest = h('ol', { class: 'tr-forest', 'aria-label': '三棵拆題樹' });
  const totalEl = h('div', { class: 'tr-total', 'aria-live': 'polite' });
  const go = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' }, '證完共用的第一片');
  const again = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '重來');
  const status = h('p', { class: 'tr-status' });

  const box = ask(ctx, {
    q: '三棵樹的第一片，敘述一模一樣。證完這一片，會關閉幾棵樹？',
    options: [
      { t: '1 棵：一份證明只能送一題' },
      { t: '3 棵：同一份證明用在三片上，三棵樹同時關閉', ok: true },
      { t: '0 棵：還要等第二片證完' }],
    picked: st.pick,
    explain: '三棵樹的第二片**都已經證完**，只差第一片；第一片三題的敘述又一模一樣。所以證完這一片，三題同時關閉。按下面的按鈕看看。',
    onPick: (i) => { st.pick = i; save(); paint(); },
  });

  function paint(animate = false) {
    forest.replaceChildren(...trees.map((t, i) => {
      const li = h('li', { class: 'tr-tree' },
        h('div', { class: `tr-node tr-root${st.done ? ' is-closed' : ''}`, 'data-i': i },
          h('strong', {}, t.name), h('small', {}, `題目頁標的分數：${t.score}`),
          h('small', {}, st.done ? '✓ 整棵樹關閉' : '還沒關閉')),
        h('div', { class: 'tr-kids' },
          h('div', { class: `tr-node tr-a${st.done ? ' is-done' : ''}`, 'data-a': i },
            h('strong', {}, '第一片'), h('small', {}, st.done ? '✓ 證完' : '還沒證'), h('span', { class: 'tr-same' }, '三題敘述一樣')),
          h('div', { class: 'tr-node tr-b is-done' }, h('strong', {}, '第二片'), h('small', {}, '✓ 已證完'))));
      return li;
    }));
    go.disabled = st.pick == null || st.done;
    go.hidden = st.done;
    again.hidden = !st.done;
    totalEl.innerHTML = st.done
      ? `題目頁標的分數合計：${trees.map((t) => t.score).join(' + ')} = <strong>${total}</strong>`
      : `已關閉 <strong>0</strong>／${trees.length} 棵　${st.pick == null ? '（先在上面猜一猜）' : ''}`;
    status.hidden = !st.done;
    status.innerHTML = inlineMd(ctx.data?.status || '');
    if (animate && !ctx.reducedMotion) {
      // 逐棵亮起：先把狀態畫回「未完成」，再一棵一棵換成完成
      const roots = forest.querySelectorAll('.tr-root');
      const as = forest.querySelectorAll('.tr-a');
      roots.forEach((r) => r.classList.remove('is-closed'));
      as.forEach((a) => a.classList.remove('is-done'));
      trees.forEach((_, i) => {
        timers.push(setTimeout(() => as[i]?.classList.add('is-done'), 150 + i * 120));
        timers.push(setTimeout(() => roots[i]?.classList.add('is-closed'), 700 + i * 120));
      });
    }
  }

  go.addEventListener('click', () => { st.done = true; save(); paint(true); again.focus(); });
  again.addEventListener('click', () => { st = { pick: null, done: false }; store.reset(); box.reset(); paint(); });

  el.append(h('div', { class: 'tr' }, box, forest, h('div', { class: 'tr-bar' }, totalEl, h('div', {}, go, again)), status));
  paint();
}
