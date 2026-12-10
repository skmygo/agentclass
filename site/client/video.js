// YouTube 影片：按下才載入 iframe（之前不對外連線）
export function initVideo() {
  for (const box of document.querySelectorAll('.video-embed[data-yt]')) {
    const btn = box.querySelector('.video-embed__btn');
    btn?.addEventListener('click', () => {
      const id = box.dataset.yt;
      const iframe = document.createElement('iframe');
      iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`;
      iframe.title = btn.getAttribute('aria-label') || 'YouTube 影片';
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      btn.replaceWith(iframe);
      iframe.focus();
    }, { once: true });
  }
}
