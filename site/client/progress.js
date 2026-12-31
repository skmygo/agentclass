// 單元頁的閱讀進度與完成狀態（看到內容結尾自動完成，也可以自己按）；課程頁的進度、繼續學習與清除；
// 卡片上的「已完成幾／幾」；章節導覽的狀態點。首頁的「接著學」在 next-up.js。
import { getProgress, updateUnit, clearProgress, summary, nextUnit, onProgressChange } from './progress-store.js';
import { partsReady } from './resume.js';

const list = (s) => (s || '').split(' ').filter(Boolean);
const percent = (done, total) => `${total ? Math.round((done / total) * 100) : 0}%`;

function paintBars(course, ids) {
  const { p, done, started, total } = summary(course, ids);
  const pct = percent(done, total);
  for (const el of document.querySelectorAll(`[data-course-progress="${CSS.escape(course)}"]`)) {
    el.style.setProperty('--p', pct);
    for (const i of el.querySelectorAll('i')) i.style.setProperty('--p', pct);
    const t = el.querySelector('.course-progress__text');
    if (t) t.textContent = done ? `已完成 ${done}／${total}` : started ? '已開始' : '尚未開始';
  }
  for (const a of document.querySelectorAll('a[data-unit]')) {
    const st = p.units[a.dataset.unit];
    // 狀態放屬性、不放 class：Cloudflare 流量統計會送出讀者點到的元件名稱（標籤、id、class）
    const state = st?.done ? 'done' : st?.read > 0 ? 'read' : null;
    if (state) a.dataset.unitProgress = state; else delete a.dataset.unitProgress;
    if (st?.read) a.style.setProperty('--read', `${Math.max(15, st.read)}%`);
  }
  return { p, started };
}

/** 首頁與分類頁：課程卡、系列卡裡的每一門課、系列卡整體 */
function paintCards() {
  const paint = (el, done, total) => {
    el.querySelector('i').style.setProperty('--p', percent(done, total));
    el.querySelector('.course-card__pct').textContent = `已完成 ${done}／${total}`;
  };
  const paintCourse = (el) => {
    const s = summary(el.dataset.courseProgress, list(el.dataset.units));
    paint(el, s.done, s.total);
    return s;
  };
  for (const el of document.querySelectorAll('.course-card [data-course-progress]')) paintCourse(el);
  for (const card of document.querySelectorAll('.series-card')) {
    const all = Array.from(card.querySelectorAll('[data-course-progress]'), paintCourse);
    const el = card.querySelector('[data-series-progress]');
    if (el) paint(el, all.reduce((n, s) => n + s.done, 0), all.reduce((n, s) => n + s.total, 0));
  }
}

export function initCourseProgress() {
  const page = document.querySelector('.page-course[data-course]');
  if (page) initCoursePage(page);
  if (document.querySelector('.course-card, .series-card')) {
    paintCards();
    onProgressChange(paintCards);
  }
}

function initCoursePage(page) {
  const { course } = page.dataset;
  const ids = list(page.dataset.units);
  const cont = page.querySelector('[data-continue]');
  const clear = page.querySelector('[data-clear-progress]');
  const status = page.querySelector('.clear-progress__status');
  const paint = () => {
    const { started } = paintBars(course, ids);
    if (clear) clear.hidden = !started;
    if (started && status) status.textContent = '';
    if (!cont) return;
    const next = nextUnit(course, ids);
    cont.href = page.querySelector(`a[data-unit="${CSS.escape(next && started ? next : ids[0])}"]`).href;
    cont.firstChild.textContent = !started ? '開始學習 ' : next ? '繼續學習 ' : '重新複習 ';
  };
  paint();
  onProgressChange(paint);
  clear?.addEventListener('click', () => {
    clearProgress(course);
    paint();
    status.textContent = '已清除這門課的進度';
    cont?.focus({ preventScroll: true }); // 按鈕收起來了，鍵盤從「開始學習」接著走
  });
}

/** 自動完成之後這段時間內的點擊不算「取消」：讀者看到結尾正要按「標記為已完成」時，按鈕可能剛好先變成已完成 */
const JUST_DONE = 1500;
const GIVE_UP = 15000;

/**
 * 內容的結尾進到畫面（或已經捲過）時呼叫 onEnd。
 * 互動與測驗是載入後才展開的，剛打開時長單元也可能只有一個畫面高：等元件都就緒、高度穩定才算數。
 * paused(fits)：頁面穩定下來時結尾已經在畫面上，要不要先不算（fits：內容不用捲動就看得完）。
 * 回傳 pause()：先不要算，直到讀者往回捲、再看到一次結尾。
 */
function watchEnd(layout, paused, onEnd) {
  const foot = layout.querySelector('.unit-foot');
  if (!foot || !('IntersectionObserver' in window)) return () => {};
  const ready = partsReady(layout.querySelector('.unit-body'));
  let settled = false;
  let visible = null; // null：瀏覽器還沒回報（例如分頁在背景）
  let hold = null; // null：還沒判斷過
  const check = () => {
    if (!settled || visible === null) return;
    hold ??= visible && paused(foot.getBoundingClientRect().top + scrollY <= innerHeight);
    if (visible && !hold) onEnd();
  };
  // 上方不設限：一口氣跳到頁尾也算看到結尾；往回捲到結尾離開畫面下緣才會變回看不到
  new IntersectionObserver((entries) => {
    visible = entries.at(-1).isIntersecting;
    if (!visible && settled) hold = false;
    check();
  }, { rootMargin: '1000000px 0px 0px 0px' }).observe(foot);

  const t0 = performance.now();
  let height = -1;
  let calm = 0;
  const settle = () => {
    const now = document.documentElement.scrollHeight;
    calm = now === height && ready() ? calm + 1 : 0;
    height = now;
    settled = calm >= 3 || performance.now() - t0 > GIVE_UP;
    if (settled) check();
    else setTimeout(settle, 100);
  };
  settle();
  return () => { hold = true; };
}

export function initUnitProgress() {
  const layout = document.querySelector('.unit-layout[data-course]');
  if (!layout) return;
  const { course, unit } = layout.dataset;
  const ids = list(layout.dataset.units);
  let { p } = paintBars(course, ids);
  const bar = document.querySelector('.reading-progress');
  const body = document.querySelector('.unit');
  const btn = document.querySelector('[data-complete]');
  const state = document.querySelector('[data-unit-state]');
  let maxRead = Number(p.units[unit]?.read) || 0;
  let saveTimer = null;
  let autoDoneAt = -Infinity;

  const renderState = () => {
    const done = !!p.units[unit]?.done;
    if (btn) {
      btn.setAttribute('aria-pressed', done ? 'true' : 'false');
      btn.querySelector('span').textContent = done ? '已完成（再按一次取消）' : '標記為已完成';
    }
    if (state) {
      state.hidden = !done;
      state.textContent = done ? '✓ 已完成' : '';
    }
  };
  const setDone = (done) => {
    clearTimeout(saveTimer);
    if (done) maxRead = 100;
    p = updateUnit(course, unit, { done, read: maxRead });
    renderState();
    paintBars(course, ids);
  };
  renderState();
  updateUnit(course, unit, { read: maxRead });

  const onScroll = () => {
    if (!body) return;
    const rect = body.getBoundingClientRect();
    const total = rect.height - innerHeight * 0.6;
    const ratio = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 1;
    bar?.style.setProperty('--read', ratio.toFixed(4));
    const pct = Math.round(ratio * 100);
    if (pct > maxRead) {
      maxRead = pct;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => { p = updateUnit(course, unit, { read: maxRead }); paintBars(course, ids); }, 400);
    }
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  onScroll();

  // 重新整理、上一頁回到長單元的結尾，或讀者自己取消過：不要一打開就（又）標成完成
  const nav = performance.getEntriesByType?.('navigation')[0]?.type;
  const returned = nav === 'reload' || nav === 'back_forward';
  const pause = watchEnd(layout, (fits) => returned && !(fits && p.units[unit]?.done !== false), () => {
    if (p.units[unit]?.done) return;
    autoDoneAt = performance.now();
    setDone(true);
  });

  btn?.addEventListener('click', () => {
    const done = !p.units[unit]?.done;
    if (!done && performance.now() - autoDoneAt < JUST_DONE) return;
    setDone(done);
    if (!done) pause();
  });

  // 在別的分頁清除了進度，或按上一頁回到這裡
  onProgressChange(() => {
    p = getProgress(course);
    maxRead = Number(p.units[unit]?.read) || 0;
    renderState();
    paintBars(course, ids);
  });
}
