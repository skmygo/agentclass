// 三個單元共用的「這一次交給它的東西」框：框裡放卡片，框外可以另列「它看不到的」。
// 用法：
//   import { makeTray } from '../../_shared/tray.js';
//   const tray = makeTray(ctx, { title: '這一次交給它的東西', empty: '還是空的' });
//   el.append(tray.el);
//   tray.set([{ label: '你的問題', tone: 'ok' | 'bad' | 'warn' | 'dim', sub: '小字說明', dashed: true }]);
//   tray.setOutside([...同上格式]);   // 框外：它看不到的
//   tray.setFoot(node | null);        // 框底的附註（例如份量）
//   tray.mark(true)                   // 框的標題旁亮出「這就是上下文」

const CSS = `
.ce-tray { border: 2px dashed var(--ac-border-strong); border-radius: var(--ac-radius); padding: .65rem .7rem .7rem; background: var(--ac-bg-elev); display: grid; gap: .5rem; }
.ce-tray.is-marked { border-color: var(--ac-accent); border-style: solid; }
.ce-tray__head { display: flex; flex-wrap: wrap; align-items: baseline; gap: .2rem .6rem; }
.ce-tray__title { margin: 0; font-size: .95rem; font-weight: 700; color: var(--ac-fg); }
.ce-tray__badge { font-size: .8rem; font-weight: 700; color: var(--ac-accent-fg); background: var(--ac-accent); border-radius: 999px; padding: .05rem .55rem; }
.ce-tray__badge[hidden] { display: none; }
.ce-tray__list, .ce-out__list { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: .35rem; }
.ce-tray__list li, .ce-out__list li { margin: 0; padding: .3rem .55rem; border-radius: var(--ac-radius-sm); border: 1px solid var(--ac-border); background: var(--ac-surface); color: var(--ac-fg); font-size: .88rem; line-height: 1.45; max-width: 100%; }
.ce-tray__list li small, .ce-out__list li small { display: block; color: var(--ac-fg-muted); font-size: .78rem; }
.ce-tray__list li[data-tone="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.ce-tray__list li[data-tone="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.ce-tray__list li[data-tone="warn"] { border-color: var(--ac-warn); background: var(--ac-warn-soft); }
.ce-tray__list li[data-tone="dim"] { color: var(--ac-fg-muted); }
.ce-tray__list li.is-dashed { border-style: dashed; }
.ce-tray__empty { margin: 0; color: var(--ac-fg-subtle); font-size: .88rem; }
.ce-tray__foot { font-size: .85rem; color: var(--ac-fg-muted); }
.ce-tray__foot[hidden] { display: none; }
.ce-out { display: grid; gap: .35rem; padding: 0 .2rem; }
.ce-out[hidden] { display: none; }
.ce-out__title { margin: 0; font-size: .85rem; color: var(--ac-fg-muted); font-weight: 600; }
.ce-out__list li { background: transparent; color: var(--ac-fg-muted); text-decoration: line-through; text-decoration-color: var(--ac-fg-subtle); }
`;

export function makeTray(ctx, { title = '這一次交給它的東西', empty = '還是空的', outsideTitle = '框外：它看不到' } = {}) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const badge = h('span', { class: 'ce-tray__badge', hidden: true }, '這就是上下文');
  const list = h('ul', { class: 'ce-tray__list' });
  const emptyP = h('p', { class: 'ce-tray__empty' }, empty);
  const foot = h('div', { class: 'ce-tray__foot', hidden: true });
  const box = h('div', { class: 'ce-tray', role: 'group', 'aria-label': title },
    h('div', { class: 'ce-tray__head' }, h('p', { class: 'ce-tray__title' }, title), badge), list, emptyP, foot);
  const outList = h('ul', { class: 'ce-out__list' });
  const out = h('div', { class: 'ce-out', hidden: true }, h('p', { class: 'ce-out__title' }, outsideTitle), outList);
  const el = h('div', { class: 'ce-tray-wrap' }, box, out);

  const chip = (it) => h('li', { 'data-tone': it.tone || null, class: it.dashed ? 'is-dashed' : null },
    it.label, it.sub ? h('small', {}, it.sub) : null);

  return {
    el,
    set(items) {
      list.replaceChildren(...(items || []).map(chip));
      emptyP.hidden = (items || []).length > 0;
    },
    setOutside(items) {
      outList.replaceChildren(...(items || []).map(chip));
      out.hidden = !(items || []).length;
    },
    setFoot(node) {
      if (node == null || node === '') { foot.hidden = true; foot.replaceChildren(); return; }
      foot.hidden = false;
      foot.replaceChildren(node);
    },
    mark(on) {
      badge.hidden = !on;
      box.classList.toggle('is-marked', !!on);
    },
  };
}
