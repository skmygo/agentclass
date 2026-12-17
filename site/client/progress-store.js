// 學習進度：ac:progress:<course> = {units: {<unit>: {read: 0–100, done: bool, at: ISO, pos?}}}
// pos：上次讀到的位置（見 resume.js 的 capture），較舊的紀錄沒有這個欄位
import { getJSON, setJSON } from '../components/lib/storage.js';

export function getProgress(course) {
  const p = getJSON(`progress:${course}`, null);
  return p && typeof p === 'object' && p.units ? p : { units: {} };
}
export function updateUnit(course, unit, patch) {
  const p = getProgress(course);
  p.units[unit] = { ...(p.units[unit] || {}), ...patch, at: new Date().toISOString() };
  setJSON(`progress:${course}`, p);
  p.last = unit;
  setJSON(`progress:${course}`, p);
  return p;
}
export function summary(course, unitIds) {
  const p = getProgress(course);
  const done = unitIds.filter((u) => p.units[u]?.done).length;
  const started = unitIds.filter((u) => p.units[u]?.read > 0 || p.units[u]?.done).length;
  return { p, done, started, total: unitIds.length };
}
