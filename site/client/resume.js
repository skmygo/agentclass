// 閱讀位置：重新整理後回到原位；再次打開讀到一半的單元時，頂端提供「上次讀到〈節名〉」。
//
// 互動與測驗是載入後才展開的，整頁的 scrollY 重新整理後對不上，所以記「小節 id＋離該節頂端的位移」，
// 再加上「小節裡的第幾個區塊＋離區塊頂端的位移」：同一節裡有沒記住展開狀態的元件（摺疊、分頁…）時仍然準。
//   分頁裡的確切位置：sessionStorage 的 ac:pos:<路徑>（重新整理、上一頁用）
//   上次讀到哪裡：progress-store 的 units[單元].pos（再次打開時用；舊紀錄沒有這個欄位就不提示）
import { getProgress, updateUnit } from './progress-store.js';
import { h } from '../components/lib/dom.js';
import { icons } from '../components/lib/icons.js';
import { pageKey } from '../components/lib/storage.js';

/** 判斷「正在讀哪一節」的基準線：離視窗頂端的距離（點目錄跳過去時標題停在約 150px） */
export const LINE = 160;
/** 捲過這麼多個螢幕高才算「讀到一半」（和右下角浮動按鈕的門檻相同） */
export const STARTED = 1.5;

// ---- 純函式（site/test/resume.test.mjs） ----
// items：內文由上到下的區塊 [{top, id?}]，第一項是內文容器（id ''），小節標題帶 id；沒有顯示的區塊 top 是 null。

/** 把捲動位置換成可以存的記號 {id, dy, n, e} */
export function capture(items, y) {
  let i = 0;
  items.forEach((it, k) => { if (it.top != null && it.top <= y + LINE) i = k; });
  let s = i;
  while (s > 0 && items[s].id == null) s -= 1;
  const px = (top) => Math.round(y - top);
  return { id: items[s].id, dy: px(items[s].top), n: i - s, e: px(items[i].top) };
}

/** 記號在目前版面上的捲動位置；小節已經不存在或記號不完整時回傳 null */
export function resolve(items, pos) {
  if (!validPos(pos)) return null;
  const s = items.findIndex((it) => it.id === pos.id);
  if (s < 0 || items[s].top == null) return null;
  // 不超過區塊（或小節）的底：內容變短時停在它的結尾，不要跑到後面的內容去
  const below = (k, isEnd) => items.slice(k + 1).find((it) => it.top != null && isEnd(it))?.top ?? Infinity;
  const end = items.findIndex((it, k) => k > s && it.id != null);
  const k = s + pos.n;
  const block = k < (end < 0 ? items.length : end) && items[k]?.top != null;
  const y = block
    ? Math.min(items[k].top + pos.e, below(k, () => true) - LINE)
    : Math.min(items[s].top + pos.dy, below(s, (it) => it.id != null) - LINE);
  return Math.max(0, Math.round(y));
}

export function validPos(pos) {
  return !!pos && typeof pos === 'object' && typeof pos.id === 'string'
    && Number.isFinite(pos.dy) && Number.isInteger(pos.n) && pos.n >= 0 && Number.isFinite(pos.e);
}

/** 要不要出現「上次讀到」：st 是 progress-store 裡這個單元的紀錄，y 是記號現在的捲動位置 */
export function shouldOffer(st, y, vh) {
  return !!st && !st.done && !!st.pos?.id && y != null && y > vh * STARTED;
}

// ---- 以下碰 DOM ----

const posKey = () => `ac:pos:${pageKey()}`;
function readTabPos() {
  try { return JSON.parse(sessionStorage.getItem(posKey())); } catch { return null; }
}
function writeTabPos(pos) {
  try { sessionStorage.setItem(posKey(), JSON.stringify(pos)); } catch { /* 無痕模式或容量滿：忽略 */ }
}

/** 讀者自己動手捲動或操作的事件（不用 scroll：瀏覽器還原位置、版面變動也會觸發它） */
const INTENT = ['wheel', 'touchmove', 'mousedown', 'keydown'];
const GIVE_UP = 15000;

/** 回傳一個函式：頁面與內文裡的元件是不是都載入完成了（progress.js 也用） */
export function partsReady(body) {
  const parts = Array.from(body.querySelectorAll('*')).filter((el) => el.localName.startsWith('ac-'));
  return () => document.readyState === 'complete' && parts.every((el) => !el.isConnected || el.hasAttribute('data-ac-ready'));
}

/** 元件陸續展開時把畫面固定在 apply() 指定的位置，直到元件都就緒且高度穩定；讀者一動手就放手 */
function hold(body, apply, onEnd) {
  const ready = partsReady(body);
  const t0 = performance.now();
  let timer;
  let height = -1;
  let calm = 0;
  const ro = 'ResizeObserver' in window ? new ResizeObserver(() => apply()) : null;
  const end = () => {
    clearTimeout(timer);
    ro?.disconnect();
    for (const t of INTENT) removeEventListener(t, end, true);
    history.scrollRestoration = 'auto';
    onEnd();
  };
  const tick = () => {
    apply();
    const now = document.documentElement.scrollHeight;
    calm = now === height && ready() ? calm + 1 : 0;
    height = now;
    if (calm >= 4 || performance.now() - t0 > GIVE_UP) end();
    else timer = setTimeout(tick, 100);
  };
  history.scrollRestoration = 'manual'; // 這段期間不要讓瀏覽器再套用舊的 scrollY
  for (const t of INTENT) addEventListener(t, end, { capture: true, passive: true });
  ro?.observe(body.parentElement); // 整篇（含頂端的提示條）
  tick();
}

/** 網址 #錨點 指到的內文元素 */
function hashTarget(body) {
  try {
    const el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    return el && body.contains(el) ? el : null;
  } catch { return null; }
}

export function initResume() {
  const layout = document.querySelector('.unit-layout[data-course]');
  const body = layout?.querySelector('.unit-body');
  if (!body) return;
  const { course, unit } = layout.dataset;
  const els = [body, ...body.children];
  const items = () => els.map((el, i) => ({
    id: i === 0 ? '' : (/^H[23]$/.test(el.tagName) && el.id) || null,
    top: el.isConnected && el.getClientRects().length ? el.getBoundingClientRect().top + scrollY : null,
  }));
  const goTo = (pos) => { const y = resolve(items(), pos); if (y != null && Math.abs(scrollY - y) > 1) scrollTo(0, y); };

  let holding = false;
  let moved = false;
  let timer;
  let bar = null;
  let mark = null;

  const save = () => {
    clearTimeout(timer);
    if (holding || !moved) return;
    const now = items();
    const pos = capture(now, scrollY);
    writeTabPos(pos);
    // 回到頁首不算「讀到這裡」；提示還掛著時，隨手捲幾下也不要蓋掉還沒回去的位置
    const keep = scrollY <= innerHeight * STARTED || (bar?.isConnected && scrollY < resolve(now, mark));
    if (!keep) updateUnit(course, unit, { pos });
  };
  const holdAt = (apply) => {
    if (window.acMoved && !bar) return; // ac.js 載入之前讀者已經自己捲動過（lib/pages.mjs 的行內腳本）
    holding = true;
    hold(body, apply, () => { holding = false; moved = true; save(); });
  };
  addEventListener('scroll', () => { moved = true; clearTimeout(timer); timer = setTimeout(save, 300); }, { passive: true });
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });

  const nav = performance.getEntriesByType?.('navigation')[0]?.type;
  const tabPos = nav === 'reload' || nav === 'back_forward' ? readTabPos() : null;
  const back = resolve(items(), tabPos);
  if (back != null) holdAt(() => goTo(tabPos));
  else if (location.hash) {
    const el = hashTarget(body);
    if (el) holdAt(() => el.scrollIntoView());
    return;
  }

  const st = getProgress(course).units[unit];
  // 工作室的預覽框每次重建都會重新載入並自己還原位置，不需要提示
  const framed = document.documentElement.hasAttribute('data-ac-preview') && window.parent !== window;
  if (framed || back > innerHeight || !shouldOffer(st, resolve(items(), st?.pos), innerHeight)) return;
  mark = st.pos;
  const head = document.getElementById(mark.id).cloneNode(true);
  head.querySelectorAll('.ac-anchor').forEach((a) => a.remove());
  const jump = () => {
    bar.remove();
    holdAt(() => goTo(mark));
    // 鍵盤與螢幕閱讀器也從這裡接著讀
    const el = els[els.findIndex((x) => x.id === mark.id) + mark.n] || document.getElementById(mark.id);
    el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
    el.addEventListener('blur', () => el.removeAttribute('tabindex'), { once: true });
  };
  // 關掉＝不需要這個位置了：之後再打開也不提示，直到又讀到一半
  const close = () => { bar.remove(); updateUnit(course, unit, { pos: undefined }); };
  bar = h('aside', { class: 'resume-bar', 'aria-label': '上次讀到的位置' },
    h('p', { class: 'resume-bar__text' }, '上次讀到〈', h('strong', {}, head.textContent.trim()), '〉'),
    h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: jump }, '跳過去'),
    h('button', { type: 'button', class: 'icon-btn', 'aria-label': '關閉這個提示', html: icons.x, onclick: close }));
  document.querySelector('.unit').prepend(bar);
}
