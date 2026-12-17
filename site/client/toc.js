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

// 手機上浮動按鈕底下是這些東西時不出現（觸控要留給它們）
const TOUCHABLE = 'ac-widget, ac-quiz, ac-playground, ac-terminal, ac-flow, ac-diagram, ac-chart, ac-steps, ac-checklist, ac-timeline, '
  + 'ac-reveal, ac-legacy, a, button, input, select, textarea, label, summary, iframe, video, audio, [role="button"], [contenteditable]';

/** 捲動方向：prev 是 {y, up}；幾像素的抖動不算，累積到 slack 才改變方向（純函式） */
export function trackScroll(prev, y, slack = 8) {
  return Math.abs(y - prev.y) < slack ? prev : { y, up: y < prev.y };
}

/**
 * 手機上浮動按鈕現在該不該出現（純函式）：往上捲（頁首附近除外：那裡有「本頁目錄」，按鈕只會蓋住正文）、
 * 或停在頁尾附近，而且底下沒有要按的東西。
 * 目錄開著（open）或鍵盤焦點在按鈕上（focused）時一律出現。covering() 要量版面，需要時才呼叫。
 */
export function fabWanted({ y, max, vh, up, open, focused, covering }) {
  return open || focused || (((up && y >= vh / 2) || max - y < vh / 2) && !covering());
}

// 長單元：右下角的「目錄」（側欄目錄看不到時）與「回到頂端」。
// 桌機：捲過一個多螢幕高後出現。手機：平常收起（class is-tucked：看不到、不攔截觸控，但鍵盤仍然到得了），見 fabWanted。
export function initUnitFab() {
  const fab = document.querySelector('[data-unit-fab]');
  if (!fab) return;
  const panel = fab.querySelector('#fab-toc');
  const tocBtn = fab.querySelector('[data-fab-toc]');
  const topBtn = fab.querySelector('[data-fab-top]');
  const side = document.querySelector('.toc--side:not(.toc--empty)');
  const compact = matchMedia('(max-width: 960px), (pointer: coarse)');
  const setOpen = (open) => {
    if (!panel) return;
    panel.hidden = !open;
    tocBtn.setAttribute('aria-expanded', String(open));
    if (open) panel.querySelector('a.is-active, a')?.focus({ preventScroll: true });
  };
  /** 按鈕的位置（外擴 6px）底下有沒有互動元件或按鈕；收起時也量得到，因為只是透明 */
  const covering = () => {
    const r = fab.getBoundingClientRect();
    const nx = Math.ceil((r.width + 12) / 18);
    for (let i = 0; i <= nx; i++) {
      for (const y of [r.top - 6, r.top + r.height / 3, r.top + (r.height * 2) / 3, r.bottom + 6]) {
        const under = document.elementsFromPoint(r.left - 6 + ((r.width + 12) * i) / nx, Math.min(y, innerHeight - 1)).find((el) => !fab.contains(el));
        if (under?.closest(TOUCHABLE)) return true;
      }
    }
    return false;
  };
  let dir = { y: scrollY, up: false };
  let showTimer = null;
  const tuck = (on) => { clearTimeout(showTimer); showTimer = null; fab.classList.toggle('is-tucked', on); };
  const scrollMax = () => document.documentElement.scrollHeight - innerHeight;
  const wanted = () => fabWanted({
    y: scrollY, max: scrollMax(), vh: innerHeight, up: dir.up, covering,
    open: !!panel && !panel.hidden, focused: !!fab.querySelector(':focus-visible'),
  });
  const updateCompact = () => {
    dir = trackScroll(dir, scrollY);
    // 短單元用不到；「回到頂端」捲過一個多螢幕高才有意義
    fab.hidden = scrollMax() <= innerHeight * 1.5;
    topBtn.hidden = scrollY <= innerHeight * 1.5;
    if (!wanted()) tuck(true);
    else if (fab.contains(document.activeElement)) tuck(false);
    // 稍等再出現，經過連結或按鈕時才不會一閃一閃
    else if (fab.classList.contains('is-tucked') && !showTimer) showTimer = setTimeout(() => tuck(!wanted()), 120);
  };
  let ticking = false;
  const update = () => {
    ticking = false;
    // 桌機側欄目錄看得到時只留「回到頂端」
    if (tocBtn) tocBtn.hidden = !!side && side.offsetParent !== null;
    if (compact.matches) { updateCompact(); return; }
    tuck(false);
    topBtn.hidden = false;
    const show = scrollY > innerHeight * 1.5;
    fab.hidden = !show;
    if (!show) setOpen(false);
  };
  const schedule = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', update, { passive: true });
  compact.addEventListener?.('change', update);
  fab.addEventListener('focusin', update);
  fab.addEventListener('focusout', schedule);
  // 沒有捲動但版面變了（互動展開、作答後多出按鈕）時重新判斷
  if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(document.querySelector('.unit'));
  document.addEventListener('click', schedule);
  tocBtn?.addEventListener('click', () => setOpen(panel.hidden));
  panel?.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  topBtn.addEventListener('click', () => {
    setOpen(false);
    scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    document.getElementById('main')?.focus({ preventScroll: true });
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel && !panel.hidden) { setOpen(false); tocBtn.focus(); } });
  document.addEventListener('click', (e) => { if (panel && !panel.hidden && !fab.contains(e.target)) setOpen(false); });
  if (compact.matches) tuck(true);
  update();
}
