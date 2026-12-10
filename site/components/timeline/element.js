// <ac-timeline>：時間軸／版本演進／事件序列。
// 靜態內容（建置期 fallback）就是完整的時間軸；這裡只做增強：
//   橫排（容器夠寬）時加上「上一筆／下一筆」捲動按鈕與位置提示；
//   清單有一個 Tab 停駐點，方向鍵、Home、End 在事件之間移動（roving tabindex）。
// 沒有建置期內容（例如動態插入）時從資料自己產生。
import { AcElement, define, h, icons } from '../lib/index.js';
import { timelineHtml } from './shared.js';
import './style.css';

class AcTimeline extends AcElement {
  async setup() {
    const t = this.getAttribute('title');
    if (t != null) { this.dataset.title = t; this.removeAttribute('title'); }
    let root = this.querySelector(':scope > .ac-fallback > .ac-tl');
    if (!root) {
      const data = await this.readJSON();
      const wrap = h('div', { class: 'ac-fallback', html: timelineHtml(data, { title: t, layout: this.getAttribute('layout') || 'auto' }) });
      this.append(wrap);
      root = wrap.firstElementChild;
    }
    const list = root.querySelector('.ac-tl__list');
    const items = Array.from(list.children);
    if (!items.length) return;

    // roving tabindex：只有目前那一筆可以 Tab 進來
    let cur = Math.max(0, items.findIndex((li) => li.classList.contains('is-hl')));
    items.forEach((li, i) => { li.tabIndex = i === cur ? 0 : -1; });
    const focusAt = (i, { focus = true } = {}) => {
      cur = Math.max(0, Math.min(items.length - 1, i));
      items.forEach((li, k) => { li.tabIndex = k === cur ? 0 : -1; });
      if (focus) items[cur].focus({ preventScroll: true });
      items[cur].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: this.reduced() ? 'auto' : 'smooth' });
      update();
    };
    this.listen(list, 'keydown', (e) => {
      const idx = items.indexOf(e.target.closest('.ac-tl__item'));
      if (idx < 0) return;
      const map = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
      if (e.key in map) { e.preventDefault(); focusAt(idx + map[e.key]); }
      else if (e.key === 'Home') { e.preventDefault(); focusAt(0); }
      else if (e.key === 'End') { e.preventDefault(); focusAt(items.length - 1); }
    });
    this.listen(list, 'focusin', (e) => {
      const idx = items.indexOf(e.target.closest('.ac-tl__item'));
      if (idx >= 0 && idx !== cur) { cur = idx; items.forEach((li, k) => { li.tabIndex = k === cur ? 0 : -1; }); }
    });

    // 橫排時的捲動按鈕（直排或沒有溢出時隱藏）
    const prev = h('button', { type: 'button', class: 'ac-tl__nav ac-tl__nav--prev', 'aria-label': '往前捲動時間軸', html: icons.prev });
    const next = h('button', { type: 'button', class: 'ac-tl__nav ac-tl__nav--next', 'aria-label': '往後捲動時間軸', html: icons.next });
    const pos = h('span', { class: 'ac-tl__pos', 'aria-hidden': 'true' });
    const bar = h('div', { class: 'ac-tl__bar' }, prev, pos, next);
    root.append(bar);
    const step = (dir) => {
      const w = items[0].getBoundingClientRect().width || 240;
      list.scrollBy({ left: dir * (w + 16), behavior: this.reduced() ? 'auto' : 'smooth' });
    };
    prev.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));
    const update = () => {
      const overflow = list.scrollWidth - list.clientWidth > 4;
      bar.hidden = !overflow;
      if (!overflow) return;
      prev.disabled = list.scrollLeft <= 2;
      next.disabled = list.scrollLeft >= list.scrollWidth - list.clientWidth - 2;
      // 目前可見的第一筆與最後一筆
      const box = list.getBoundingClientRect();
      const vis = items.map((li, i) => [li.getBoundingClientRect(), i]).filter(([r]) => r.right > box.left + 8 && r.left < box.right - 8).map(([, i]) => i);
      pos.textContent = vis.length ? `${vis[0] + 1}–${vis[vis.length - 1] + 1} / ${items.length}` : '';
    };
    this.listen(list, 'scroll', () => { cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(update); }, { passive: true });
    const ro = new ResizeObserver(() => update());
    ro.observe(list);
    this.onDispose(() => { ro.disconnect(); cancelAnimationFrame(this.raf); });
    update();
  }

  reduced() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }
}
define('ac-timeline', AcTimeline);
