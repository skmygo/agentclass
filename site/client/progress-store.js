// 學習進度：ac:progress:<course> = {units: {<unit>: {read: 0–100, done: bool, at: ISO, pos?}}, last: <unit>}
// pos：上次讀到的位置（見 resume.js 的 capture），較舊的紀錄沒有這個欄位
// 只存在讀者的瀏覽器。單元會增刪、改名，所以計數與「接著學」都以頁面給的單元清單為準，紀錄裡多出來的單元不算。
import { getJSON, setJSON, remove } from '../components/lib/storage.js';

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** 存的資料可能是壞的：只留下看得懂的單元紀錄，其餘當作沒有 */
export function getProgress(course) {
  const p = getJSON(`progress:${course}`, null);
  if (!isObject(p)) return { units: {} };
  return { ...p, units: Object.fromEntries(Object.entries(isObject(p.units) ? p.units : {}).filter(([, u]) => isObject(u))) };
}
export function updateUnit(course, unit, patch) {
  const p = getProgress(course);
  p.units[unit] = { ...(p.units[unit] || {}), ...patch, at: new Date().toISOString() };
  setJSON(`progress:${course}`, p);
  p.last = unit;
  setJSON(`progress:${course}`, p);
  return p;
}
export function clearProgress(course) {
  remove(`progress:${course}`);
}
/** started：開過的單元數（含已完成的） */
export function summary(course, unitIds) {
  const p = getProgress(course);
  const done = unitIds.filter((u) => p.units[u]?.done).length;
  const started = unitIds.filter((u) => p.units[u]).length;
  return { p, done, started, total: unitIds.length };
}

/** 接著學哪個單元：上次看的還沒完成就是它，否則是它後面第一個還沒完成的（後面都完成了就從頭找）；全部完成是 null */
export function nextUnit(course, unitIds) {
  const { units, last } = getProgress(course);
  const from = Math.max(0, unitIds.indexOf(last));
  return [...unitIds.slice(from), ...unitIds.slice(0, from)].find((u) => !units[u]?.done) ?? null;
}

/** 上次看的是哪門課（courses：[{id, units: [單元 id…]}]）；都沒有紀錄是 null */
export function lastCourse(courses) {
  let found = null;
  let latest = '';
  for (const c of courses) {
    const { units } = getProgress(c.id);
    for (const u of c.units) {
      if (!units[u]) continue;
      const at = String(units[u].at || '');
      if (!found || at > latest) { found = c; latest = at; }
    }
  }
  return found;
}

/** 進度在這個頁面以外變動時（按上一頁回到保留的頁面、別的分頁）呼叫 fn */
export function onProgressChange(fn) {
  addEventListener('pageshow', (e) => { if (e.persisted) fn(); });
  addEventListener('storage', (e) => { if (e.key === null || e.key.startsWith('ac:progress:')) fn(); });
}
