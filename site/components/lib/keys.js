// 鍵盤操作共用：分頁列（roving tabindex，←→ Home End）。

/**
 * 把一組按鈕變成 ARIA tablist。
 * tabs: 按鈕陣列；panels: 對應面板陣列（可為 null，表示無面板、只當切換器）；
 * onSelect(index, {focus}) 在選取改變時呼叫。回傳 select(index) 讓外部切換。
 */
export function setupTablist(listEl, tabs, panels, onSelect, { orientation = 'horizontal' } = {}) {
  listEl.setAttribute('role', 'tablist');
  if (orientation === 'vertical') listEl.setAttribute('aria-orientation', 'vertical');
  let current = -1;
  const select = (i, { focus = false, silent = false } = {}) => {
    if (i < 0 || i >= tabs.length) return;
    tabs.forEach((t, j) => {
      const on = i === j;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      t.classList.toggle('is-active', on);
      if (panels && panels[j]) panels[j].hidden = !on;
    });
    if (focus) tabs[i].focus();
    const changed = current !== i;
    current = i;
    if (changed && !silent) onSelect?.(i, { focus });
  };
  tabs.forEach((t, i) => {
    t.setAttribute('role', 'tab');
    if (panels && panels[i]) {
      if (!t.id) t.id = `${panels[i].id || 'p'}-tab`;
      t.setAttribute('aria-controls', panels[i].id);
      panels[i].setAttribute('role', 'tabpanel');
      panels[i].setAttribute('aria-labelledby', t.id);
      panels[i].tabIndex = 0;
    }
    t.addEventListener('click', () => select(i, { focus: false }));
    t.addEventListener('keydown', (e) => {
      const prevKey = orientation === 'vertical' ? 'ArrowUp' : 'ArrowLeft';
      const nextKey = orientation === 'vertical' ? 'ArrowDown' : 'ArrowRight';
      let n = null;
      if (e.key === nextKey) n = (i + 1) % tabs.length;
      else if (e.key === prevKey) n = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') n = 0;
      else if (e.key === 'End') n = tabs.length - 1;
      if (n != null) { e.preventDefault(); select(n, { focus: true }); }
    });
  });
  return { select, get index() { return current; } };
}
