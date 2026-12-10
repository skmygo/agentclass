// 讓 gitsim.js 的 engine.drawGraph 畫出來的 commit 圓點「真的可以點」：滑鼠點、Tab 移過去按 Enter 或空白鍵，行為一致。
// 給只拿 engine 畫圖的 widget 用（ffmatrix、shared、revertm）；gitsim 本體、reflog 的 shift.js 有自己的寫法。
//   import { pickable, markSel, facts, PICK_CSS } from '../../_shared/commitpick.js';
//   ctx.css(engine.CSS + PICK_CSS + …);
//   pickable(svg, { onPick: (id) => …, hint: '按下看它的 parent' });  // 每次 drawGraph 之後呼叫
//   markSel(container, id);   // 標出選取的 commit：同一個容器裡的幾張圖一起標，不重畫，鍵盤焦點留在原地
//   facts(S, id)              // { id, msg, parents, at, tips, ghost, head }；S 裡沒有這個 commit 時是 null
import { engine } from './gitsim.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

// 圓點半徑只有 11px：加一個透明的圓（直徑 36px）當點擊範圍，手機上比較好點
export const PICK_CSS = `
.gs-node .cp-hit { fill: transparent; }
`;

export function pickable(svgEl, { onPick, hint = '按下看這個 commit 的 parent 與所在分支' }) {
  svgEl.removeAttribute('aria-hidden');
  svgEl.querySelectorAll('.gs-node').forEach((node) => {
    const id = node.dataset.id;
    const dot = node.querySelector('circle.gs-dot');
    const ring = node.querySelector('circle.gs-ring');
    if (dot && ring && !node.querySelector('.cp-hit')) {
      const hit = document.createElementNS(SVG_NS, 'circle');
      hit.setAttribute('class', 'cp-hit');
      hit.setAttribute('cx', dot.getAttribute('cx'));
      hit.setAttribute('cy', dot.getAttribute('cy'));
      hit.setAttribute('r', '18');
      ring.before(hit);
    }
    node.setAttribute('tabindex', '0');
    node.setAttribute('role', 'button');
    node.setAttribute('aria-pressed', 'false');
    node.setAttribute('aria-label', `${node.getAttribute('aria-label') || `commit ${engine.short(id)}`}。${hint}`);
    node.addEventListener('click', () => onPick(id, node));
    node.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(id, node); }
    });
  });
}

export function markSel(root, id) {
  root.querySelectorAll('.gs-node').forEach((n) => {
    const on = id != null && n.dataset.id === id;
    n.classList.toggle('is-sel', on);
    if (n.getAttribute('role') === 'button') n.setAttribute('aria-pressed', String(on));
  });
}

const byName = (a, b) => a.length - b.length || a.localeCompare(b);

export function facts(S, id) {
  const c = S?.commits?.[id];
  if (!c) return null;
  const names = Object.keys(S.branches).sort(byName);
  return {
    id,
    msg: c.msg,
    parents: c.parents.slice(),
    at: names.filter((b) => S.branches[b] === id),
    tips: names.filter((b) => engine.isAncestor(S, id, S.branches[b])),
    ghost: !engine.reachable(S).has(id),
    head: engine.headId(S) === id,
  };
}
