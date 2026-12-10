// 寬內容（實跑輸出、程式碼區塊）的共用行為：
//   - 橫向溢出時在左右緣顯示漸層提示（.ac-ox 外框，class is-ox-l／is-ox-r）
//   - 自動換行／不換行切換：讀者的選擇記在 localStorage（ac:wrap:<範圍>），同頁同範圍的區塊一起切換
//   - 重點（mark.ac-focus、.highlighted-word）初次顯示時橫向捲進可視範圍
//   - 實跑框展開成全螢幕檢視（<dialog>，Esc 關閉）
// 沒有 JS 時：<pre> 本身仍可橫向捲動。
import { h } from './dom.js';
import { getJSON, setJSON } from './storage.js';

export const WRAP_ICON = '<svg class="ac-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 6h16M4 12h13a3 3 0 0 1 0 6h-4"/><path d="M15 16l-2 2 2 2M4 18h5"/></svg>';
export const EXPAND_ICON = '<svg class="ac-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M15 4h5v5M9 20H4v-5M20 4l-6 6M4 20l6-6"/></svg>';
export const COLLAPSE_ICON = '<svg class="ac-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 10h6M14 10V4M10 14H4M10 14v6M14 10l6-6M10 14l-6 6"/></svg>';

/** 讀者的換行偏好（null＝沒選過） */
export const getWrapPref = (scope) => {
  const v = getJSON(`wrap:${scope}`);
  return typeof v === 'boolean' ? v : null;
};

/** 記住換行偏好，並通知同頁同範圍的其他區塊 */
export function setWrapPref(scope, on, source = null) {
  setJSON(`wrap:${scope}`, Boolean(on));
  document.dispatchEvent(new CustomEvent('ac:wrap', { detail: { scope, on: Boolean(on), source } }));
}

/** 訂閱換行偏好變更；回傳取消函式 */
export function onWrapPref(scope, fn, source = null) {
  const handler = (e) => { if (e.detail?.scope === scope && e.detail.source !== source) fn(e.detail.on); };
  document.addEventListener('ac:wrap', handler);
  return () => document.removeEventListener('ac:wrap', handler);
}

/** 給捲動元素（通常是 <pre>）包一層 .ac-ox 外框並追蹤左右是否還有內容；重複呼叫回傳同一個控制物件 */
export function overflowHint(scroller) {
  if (scroller._acOx) return scroller._acOx;
  let box = scroller.parentElement;
  if (!box?.classList.contains('ac-ox')) {
    box = h('div', { class: 'ac-ox' });
    scroller.before(box);
    box.append(scroller);
  }
  let raf = 0;
  const update = () => {
    raf = 0;
    const max = scroller.scrollWidth - scroller.clientWidth;
    const over = max > 1;
    box.classList.toggle('is-ox', over);
    box.classList.toggle('is-ox-l', over && scroller.scrollLeft > 1);
    box.classList.toggle('is-ox-r', over && scroller.scrollLeft < max - 1);
  };
  const schedule = () => { if (!raf) raf = requestAnimationFrame(update); };
  scroller.addEventListener('scroll', schedule, { passive: true });
  const ctl = { box, update, schedule };
  scroller._acOx = ctl;
  update();
  return ctl;
}

/**
 * overflowHint ＋ 尺寸變化時自動更新（例如從 hidden 變成顯示、容器變窄）。
 * host：元件（卸載時停止觀察），可省略。重複呼叫同一個 scroller 只觀察一次。
 */
export function watchOverflow(scroller, host = null) {
  const ctl = overflowHint(scroller);
  if (!ctl.watched && 'ResizeObserver' in window) {
    ctl.watched = true;
    const ro = new ResizeObserver(() => ctl.schedule());
    ro.observe(scroller);
    host?.onDispose?.(() => { ro.disconnect(); ctl.watched = false; });
  }
  ctl.schedule();
  return ctl;
}

/** 有沒有橫向溢出（以「不換行」的狀態量；wrapHost 有 is-wrap 時暫時拿掉再量） */
export function isWide(scrollers, wrapHost = null) {
  const wrapped = wrapHost?.classList.contains('is-wrap');
  if (wrapped) wrapHost.classList.remove('is-wrap');
  let wide = false;
  for (const s of scrollers) {
    if (s.offsetParent !== null && s.scrollWidth > s.clientWidth + 1) { wide = true; break; }
  }
  if (wrapped) wrapHost.classList.add('is-wrap');
  return wide;
}

/**
 * 把 scroller 裡的第一個重點橫向捲進可視範圍（只動 scroller 的 scrollLeft，不捲動頁面）。
 * 用最小的捲動量讓整個重點露出來，盡量保留左邊的上下文（例如表格的第一欄）；重點比可視寬度還寬時對齊重點開頭。
 * 回傳是否有找到重點。
 */
export function revealFocus(scroller, selector = 'mark.ac-focus') {
  const m = scroller.querySelector(selector);
  if (!m) return false;
  const sr = scroller.getBoundingClientRect();
  const mr = m.getBoundingClientRect();
  if (!sr.width || !mr.width) return true;
  const left = mr.left - sr.left + scroller.scrollLeft;
  const right = left + mr.width;
  const view = scroller.clientWidth;
  const pad = 32; // 右側留給溢出提示的空間
  let target = scroller.scrollLeft;
  if (mr.width > view - pad - 8) target = left - 8;
  else if (right > target + view - pad) target = right - view + pad;
  else if (left < target + 8) target = left - 8;
  scroller.scrollLeft = Math.max(0, target);
  scroller._acOx?.update();
  return true;
}

/**
 * 實跑框的「換行」與「全螢幕」按鈕。
 *   frame：.ac-run__frame；tools：放按鈕的容器；pres()：目前所有輸出 <pre>
 *   host：元件（用 host.listen 在卸載時清掉事件），可省略
 * 回傳 {refresh(pre?)}：輸出內容變了（例如回放新增輸出）之後呼叫。
 */
export function setupWideFrame(frame, tools, { pres, host = null, label = '實跑紀錄' } = {}) {
  const scope = 'out';
  const listen = (t, type, fn, opts) => (host ? host.listen(t, type, fn, opts) : t.addEventListener(type, fn, opts));
  const wrapBtn = h('button', {
    type: 'button', class: 'ac-run__tool ac-run__wrapbtn', 'aria-pressed': 'false', hidden: true,
    'aria-label': '長行自動換行', title: '長行自動換行（會記住你的選擇）', html: WRAP_ICON,
  });
  const fullBtn = h('button', {
    type: 'button', class: 'ac-run__tool ac-run__fullbtn', 'aria-pressed': 'false', hidden: true,
    'aria-label': '展開成全螢幕檢視', title: '展開成全螢幕檢視（Esc 關閉）', html: EXPAND_ICON,
  });
  tools.append(wrapBtn, fullBtn);

  let wide = false;
  let dialog = null;
  let holder = null;
  const hints = () => Array.from(pres()).map((p) => overflowHint(p));
  const measure = () => {
    const list = Array.from(pres());
    wide = isWide(list, frame);
    const wrapped = frame.classList.contains('is-wrap');
    wrapBtn.hidden = !(wide || wrapped);
    fullBtn.hidden = !(wide || dialog);
    for (const p of list) overflowHint(p).update();
  };
  const setWrap = (on) => {
    frame.classList.toggle('is-wrap', on);
    wrapBtn.setAttribute('aria-pressed', String(on));
    hints().forEach((c) => c.update());
    // 換回不換行時，重點再捲進可視範圍
    if (!on) for (const p of pres()) if (p.clientWidth) revealFocus(p);
  };
  setWrap(getWrapPref(scope) === true);
  wrapBtn.addEventListener('click', () => {
    const on = !frame.classList.contains('is-wrap');
    setWrap(on);
    setWrapPref(scope, on, frame);
    measure();
  });
  // 沒有 host 的框（例如 playground 每次換參數重畫）離開文件後自動取消訂閱
  const off = onWrapPref(scope, (on) => { if (!frame.isConnected) { off(); return; } setWrap(on); measure(); }, frame);
  host?.onDispose?.(off);

  // ---- 全螢幕檢視：把 frame 移進 <dialog>（top layer，不受外層 container／overflow 影響），原位置留同高的佔位 ----
  const close = () => dialog?.close();
  const open = () => {
    if (dialog) return;
    holder = h('div', { class: 'ac-run__holder', style: { height: `${frame.offsetHeight}px` }, 'aria-hidden': 'true' });
    frame.before(holder);
    dialog = h('dialog', { class: 'ac-wide-dialog', 'aria-label': `全螢幕檢視：${label}` });
    document.body.append(dialog);
    dialog.append(frame);
    frame.classList.add('is-full');
    document.documentElement.classList.add('ac-noscroll');
    dialog.addEventListener('click', (e) => { if (e.target === dialog) close(); });
    dialog.addEventListener('close', () => {
      holder.replaceWith(frame);
      dialog.remove();
      dialog = null; holder = null;
      frame.classList.remove('is-full');
      document.documentElement.classList.remove('ac-noscroll');
      fullBtn.innerHTML = EXPAND_ICON;
      fullBtn.setAttribute('aria-pressed', 'false');
      fullBtn.setAttribute('aria-label', '展開成全螢幕檢視');
      fullBtn.title = '展開成全螢幕檢視（Esc 關閉）';
      measure();
      fullBtn.focus({ preventScroll: true });
    });
    dialog.showModal();
    fullBtn.innerHTML = COLLAPSE_ICON;
    fullBtn.setAttribute('aria-pressed', 'true');
    fullBtn.setAttribute('aria-label', '關閉全螢幕檢視');
    fullBtn.title = '關閉全螢幕檢視（Esc）';
    fullBtn.focus({ preventScroll: true });
    measure();
  };
  fullBtn.addEventListener('click', () => (dialog ? close() : open()));
  host?.onDispose?.(() => close());

  let raf = 0;
  const schedule = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; measure(); }); };
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(schedule);
    ro.observe(frame);
    host?.onDispose?.(() => ro.disconnect());
  } else {
    listen(window, 'resize', schedule);
  }
  measure();
  return {
    refresh(pre) {
      if (pre) {
        const c = overflowHint(pre);
        c.update();
        if (!wide && !frame.classList.contains('is-wrap') && pre.scrollWidth > pre.clientWidth + 1) measure();
      } else schedule();
    },
    measure,
  };
}
