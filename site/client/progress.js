// 單元頁的閱讀進度、完成按鈕；課程頁與卡片的進度條；章節導覽的狀態點。
import { getProgress, updateUnit } from './progress-store.js';

function paintBars(course, ids) {
  const p = getProgress(course);
  const done = ids.filter((u) => p.units[u]?.done).length;
  const pct = ids.length ? Math.round((done / ids.length) * 100) : 0;
  for (const el of document.querySelectorAll(`[data-course-progress="${CSS.escape(course)}"]`)) {
    el.hidden = false;
    el.style.setProperty('--p', `${pct}%`);
    for (const i of el.querySelectorAll('i')) i.style.setProperty('--p', `${pct}%`);
    const t = el.querySelector('.course-progress__text, .course-card__pct');
    const started = ids.some((u) => p.units[u]?.read > 0 || p.units[u]?.done);
    if (t) t.textContent = done ? `已完成 ${done}／${ids.length}` : started ? '已開始' : '尚未開始';
    if (el.classList.contains('course-card__progress') && !started) el.hidden = true;
  }
  for (const a of document.querySelectorAll('a[data-unit]')) {
    const st = p.units[a.dataset.unit];
    a.classList.toggle('is-done', !!st?.done);
    a.classList.toggle('is-read', !st?.done && st?.read > 0);
    if (st?.read) a.style.setProperty('--read', `${Math.max(15, st.read)}%`);
  }
  return p;
}

export function initCourseProgress() {
  // 課程頁
  const page = document.querySelector('.page-course[data-course]');
  if (page) {
    const ids = page.dataset.units.split(' ').filter(Boolean);
    const p = paintBars(page.dataset.course, ids);
    const cont = page.querySelector('[data-continue]');
    const next = ids.find((u) => !p.units[u]?.done);
    const anyStarted = ids.some((u) => p.units[u]?.read > 0 || p.units[u]?.done);
    if (cont && anyStarted) {
      const target = (p.last && !p.units[p.last]?.done) ? p.last : next;
      if (target) {
        const link = page.querySelector(`a[data-unit="${CSS.escape(target)}"]`);
        if (link) {
          cont.href = link.href;
          cont.firstChild.textContent = '繼續學習 ';
        }
      } else {
        cont.firstChild.textContent = '重新複習 ';
      }
    }
  }
  // 首頁與分類頁的課程卡、系列卡裡的每一門課
  for (const card of document.querySelectorAll('.course-card[data-course], .series-card__course[data-course]')) {
    const prog = card.querySelector('[data-course-progress]');
    const p = getProgress(card.dataset.course);
    const total = Number(prog?.dataset.total || 0);
    const done = Object.values(p.units).filter((u) => u.done).length;
    const started = Object.keys(p.units).length;
    if (prog && started) {
      prog.hidden = false;
      const pct = total ? Math.round((Math.min(done, total) / total) * 100) : 0;
      prog.querySelector('i').style.setProperty('--p', `${pct}%`);
      prog.querySelector('.course-card__pct').textContent = done ? `${Math.min(done, total)}／${total}` : '已開始';
    }
  }
}

export function initUnitProgress() {
  const layout = document.querySelector('.unit-layout[data-course]');
  if (!layout) return;
  const { course, unit } = layout.dataset;
  const ids = layout.dataset.units.split(' ').filter(Boolean);
  let p = paintBars(course, ids);
  const bar = document.querySelector('.reading-progress');
  const body = document.querySelector('.unit');
  const btn = document.querySelector('[data-complete]');
  const state = document.querySelector('[data-unit-state]');
  let maxRead = p.units[unit]?.read || 0;
  let saveTimer = null;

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

  btn?.addEventListener('click', () => {
    const done = !p.units[unit]?.done;
    p = updateUnit(course, unit, { done, read: Math.max(maxRead, done ? 100 : maxRead) });
    renderState();
    paintBars(course, ids);
  });
}
