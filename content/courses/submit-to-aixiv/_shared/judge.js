const CSS = `
.jd { display: grid; gap: .85rem; line-height: 1.65; }
.jd p { margin: 0; }
.jd-list { display: grid; gap: .8rem; margin: 0; padding: 0; list-style: none; }
.jd-item { display: grid; gap: .55rem; margin: 0; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.jd-item[hidden] { display: none; }
.jd-opts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .45rem; }
.jd .ac-btn { min-height: 44px; white-space: normal; text-align: center; justify-content: center; }
.jd-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.jd-res { display: grid; gap: .3rem; padding: .55rem .75rem; border-left: 4px solid var(--ac-warn); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.jd-res[data-state="ok"] { border-left-color: var(--ac-ok); }
.jd-res:empty { display: none; }
.jd-end { padding: .7rem .85rem; border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.jd-end[hidden] { display: none; }
.jd-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.jd-foot small { font-size: .85rem; color: var(--ac-fg-muted); }
.jd-foot .ac-btn { flex: none; }
@container (max-width: 300px) { .jd-opts { grid-template-columns: 1fr; } }
`;

export function judge(el, ctx, { key, intro, options, items, moreLabel, end }) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const label = (id) => options.find((o) => o.id === id).label;
  const valid = (v) => v && typeof v === 'object' && !Array.isArray(v)
    && Object.entries(v).every(([k, x]) => items.some((it) => it.id === k) && options.some((o) => o.id === x));
  const store = ctx.persist(key, { default: {}, validate: valid, version: 1 });

  const views = items.map((it, i) => {
    const btns = options.map((o) => ({ o, b: h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.set({ ...store.get(), [it.id]: o.id }); render(); } }, o.label) }));
    const res = h('div', { class: 'jd-res', 'aria-live': 'polite' });
    const li = h('li', { class: 'jd-item' },
      h('p', {}, h('strong', {}, `${i + 1}. `), it.text),
      h('div', { class: 'jd-opts', role: 'group', 'aria-label': `第 ${i + 1} 題` }, btns.map((x) => x.b)), res);
    return { it, btns, res, li };
  });
  const last = h('p', { class: 'jd-end', role: 'status', hidden: true });
  const count = h('small', {});
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); render(); } }, '重來');

  el.append(h('div', { class: 'jd' }, h('p', {}, intro), h('ol', { class: 'jd-list' }, views.map((v) => v.li)), last,
    h('div', { class: 'jd-foot' }, count, reset)));

  function render() {
    const picks = store.get();
    let answered = 0;
    let right = 0;
    views.forEach(({ it, btns, res, li }, i) => {
      li.hidden = items.slice(0, i).some((x) => !picks[x.id]);
      const pick = picks[it.id];
      btns.forEach(({ o, b }) => b.setAttribute('aria-pressed', String(o.id === pick)));
      if (!pick) { res.removeAttribute('data-state'); res.replaceChildren(); return; }
      answered += 1;
      const ok = pick === it.answer;
      if (ok) right += 1;
      res.dataset.state = ok ? 'ok' : 'miss';
      res.replaceChildren(
        h('p', {}, h('strong', {}, ok ? `✓ 對：${label(it.answer)}。` : `再想想，比較合適的是「${label(it.answer)}」。`), ` ${it.why}`),
        ...(it.more ? [h('p', {}, h('strong', {}, moreLabel), it.more)] : []));
    });
    count.textContent = `判斷了 ${answered} 題，共 ${items.length} 題`;
    last.hidden = answered < items.length;
    last.textContent = `${items.length} 題裡你判斷對 ${right} 題。${end}`;
    reset.disabled = answered === 0;
  }

  render();
}
