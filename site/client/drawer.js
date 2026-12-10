// 手機版章節抽屜：開關、遮罩、Esc 關閉、焦點移入與還原
export function initDrawer() {
  const drawer = document.getElementById('unit-drawer');
  const openBtn = document.querySelector('[data-drawer-open]');
  if (!drawer || !openBtn) return;
  const scrim = document.querySelector('.drawer-scrim');
  let lastFocus = null;
  const open = () => {
    lastFocus = document.activeElement;
    drawer.classList.add('is-open');
    scrim.hidden = false;
    openBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    (drawer.querySelector('[aria-current="page"]') || drawer.querySelector('a, button'))?.focus({ preventScroll: true });
    drawer.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'center' });
  };
  const close = () => {
    if (!drawer.classList.contains('is-open')) return;
    drawer.classList.remove('is-open');
    scrim.hidden = true;
    openBtn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    lastFocus?.focus?.({ preventScroll: true });
  };
  openBtn.addEventListener('click', open);
  for (const el of document.querySelectorAll('[data-drawer-close]')) el.addEventListener('click', close);
  drawer.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  matchMedia('(min-width: 961px)').addEventListener?.('change', (e) => { if (e.matches) close(); });
  // 桌機：目前單元捲到側欄可見處
  const cur = drawer.querySelector('[aria-current="page"]');
  if (cur && matchMedia('(min-width: 961px)').matches) {
    const r = cur.getBoundingClientRect();
    if (r.bottom > innerHeight - 40) drawer.scrollTop += r.top - innerHeight / 2;
  }
}
