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
