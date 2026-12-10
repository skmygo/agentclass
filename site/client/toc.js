// 本頁目錄：捲動時標示目前小節（桌機側欄與手機摺疊目錄都同步）；點連結後關閉手機目錄
export function initToc() {
  const links = Array.from(document.querySelectorAll('.toc__list a[href^="#"]'));
  if (!links.length) return;
  const ids = [...new Set(links.map((a) => decodeURIComponent(a.hash.slice(1))))];
  const heads = ids.map((id) => document.getElementById(id)).filter(Boolean);
  const setActive = (id) => {
    for (const a of links) a.classList.toggle('is-active', decodeURIComponent(a.hash.slice(1)) === id);
  };
  let ticking = false;
  const update = () => {
    ticking = false;
    let current = heads[0]?.id;
    for (const h of heads) {
      if (h.getBoundingClientRect().top < 120) current = h.id;
      else break;
    }
    setActive(current);
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();
  const inline = document.querySelector('.toc--inline');
  inline?.addEventListener('click', (e) => { if (e.target.closest('a')) inline.open = false; });
}

// 長單元：捲過一個多螢幕高後，右下角出現「目錄」（側欄目錄看不到時）與「回到頂端」
export function initUnitFab() {
  const fab = document.querySelector('[data-unit-fab]');
  if (!fab) return;
  const panel = fab.querySelector('#fab-toc');
  const tocBtn = fab.querySelector('[data-fab-toc]');
  const topBtn = fab.querySelector('[data-fab-top]');
  const side = document.querySelector('.toc--side:not(.toc--empty)');
  const setOpen = (open) => {
    if (!panel) return;
    panel.hidden = !open;
    tocBtn.setAttribute('aria-expanded', String(open));
    if (open) panel.querySelector('a.is-active, a')?.focus({ preventScroll: true });
  };
  let ticking = false;
  const update = () => {
    ticking = false;
    const show = scrollY > innerHeight * 1.5;
    fab.hidden = !show;
    // 桌機側欄目錄看得到時只留「回到頂端」
    if (tocBtn) tocBtn.hidden = !!side && side.offsetParent !== null;
    if (!show) setOpen(false);
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update, { passive: true });
  tocBtn?.addEventListener('click', () => setOpen(panel.hidden));
  panel?.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  topBtn.addEventListener('click', () => {
    setOpen(false);
    scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    document.getElementById('main')?.focus({ preventScroll: true });
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel && !panel.hidden) { setOpen(false); tocBtn.focus(); } });
  document.addEventListener('click', (e) => { if (panel && !panel.hidden && !fab.contains(e.target)) setOpen(false); });
  update();
}
