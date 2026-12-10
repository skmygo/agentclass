// ac-chart 的同構工具：資料正規化、驗證、數字格式、資料表 HTML。
// 建置期（meta.mjs 的 fallback/validate）與瀏覽器端（element.js）共用，所以不能碰 document / window。
import { escapeHtml } from '../lib/dom.js';
import { inlineMd } from '../lib/inline-md.js';

export const TYPES = ['bar', 'line', 'scatter', 'area'];
export const TYPE_NAMES = { bar: '長條圖', line: '折線圖', scatter: '散布圖', area: '面積圖' };

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** 檢查資料，回傳 [{level, message}] */
export function checkData(d) {
  const out = [];
  const err = (message) => out.push({ level: 'error', message });
  const warn = (message) => out.push({ level: 'warning', message });
  if (!d || typeof d !== 'object' || Array.isArray(d)) { err('資料必須是 JSON 物件'); return out; }
  const type = d.type ?? 'bar';
  if (!TYPES.includes(type)) err(`type「${type}」不支援，只能是 ${TYPES.join(' / ')}`);
  if (!Array.isArray(d.series) || !d.series.length) { err('缺少 series（至少一個系列）'); return out; }
  if (d.series.length > 8) warn(`有 ${d.series.length} 個系列：分類色只有 8 種，請把尾端併成「其他」或拆成多張圖`);
  if (type === 'scatter') {
    d.series.forEach((s, i) => {
      const name = s?.name || `第 ${i + 1} 個系列`;
      if (!Array.isArray(s?.points)) { err(`散布圖的「${name}」要用 points: [[x, y], …]`); return; }
      s.points.forEach((p, j) => {
        const xy = Array.isArray(p) ? p : [p?.x, p?.y];
        if (!isNum(xy[0]) || !isNum(xy[1])) err(`「${name}」的第 ${j + 1} 個點不是 [x, y] 數字`);
      });
    });
  } else if (TYPES.includes(type)) {
    if (!Array.isArray(d.labels) || !d.labels.length) err('缺少 labels（類別或時間點的名稱陣列）');
    const n = Array.isArray(d.labels) ? d.labels.length : 0;
    d.series.forEach((s, i) => {
      const name = s?.name || `第 ${i + 1} 個系列`;
      if (!Array.isArray(s?.values)) { err(`「${name}」缺少 values 陣列`); return; }
      if (n && s.values.length !== n) err(`「${name}」有 ${s.values.length} 個值，但 labels 有 ${n} 個`);
      s.values.forEach((v, j) => { if (v !== null && !isNum(v)) err(`「${name}」的第 ${j + 1} 個值不是數字（缺值請用 null）`); });
    });
  }
  if (d.stacked && !['bar', 'area'].includes(type)) warn('stacked 只對 bar、area 有效');
  if (d.horizontal && type !== 'bar') warn('horizontal 只對 bar 有效');
  if (d.series.length > 1 && d.series.some((s) => !s?.name)) warn('多個系列時每個系列都要有 name（圖例與提示要用）');
  return out;
}

/** 正規化：補預設值，scatter 的點統一成 {x, y, label} */
export function normalize(d) {
  const type = TYPES.includes(d.type) ? d.type : 'bar';
  const series = (d.series || []).map((s, i) => ({
    name: s?.name != null ? String(s.name) : (d.series.length > 1 ? `系列 ${i + 1}` : ''),
    values: Array.isArray(s?.values) ? s.values.map((v) => (isNum(v) ? v : null)) : [],
    points: Array.isArray(s?.points)
      ? s.points.map((p) => (Array.isArray(p) ? { x: p[0], y: p[1], label: p[2] } : { x: p?.x, y: p?.y, label: p?.label }))
        .filter((p) => isNum(p.x) && isNum(p.y))
      : [],
    color: i % 8,
  }));
  return {
    type,
    title: d.title ? String(d.title) : '',
    note: d.note ? String(d.note) : '',
    x: { ...(d.x || {}) },
    y: { ...(d.y || {}) },
    labels: Array.isArray(d.labels) ? d.labels.map((l) => String(l)) : [],
    series,
    stacked: !!d.stacked && (type === 'bar' || type === 'area'),
    horizontal: !!d.horizontal && type === 'bar',
  };
}

/** 數字 → 文字（千分位，最多 digits 位小數） */
export function fmtNum(v, digits = 3) {
  if (!isNum(v)) return '—';
  return new Intl.NumberFormat('zh-TW', { maximumFractionDigits: digits }).format(v);
}

/** 附上單位：% ° 緊貼數字，其他單位前面空一格 */
export function withUnit(text, unit) {
  if (!unit || text === '—') return text;
  return /^[%°′″‰]/.test(unit) ? `${text}${unit}` : `${text} ${unit}`;
}

/** 「好看」的刻度：1/2/5 × 10^n。fixedMin/fixedMax 給了就照用（作者指定的範圍） */
export function niceScale(lo, hi, count = 5, { fixedMin, fixedMax } = {}) {
  if (isNum(fixedMin)) lo = fixedMin;
  if (isNum(fixedMax)) hi = fixedMax;
  if (!isNum(lo) || !isNum(hi)) { lo = 0; hi = 1; }
  if (hi < lo) [lo, hi] = [hi, lo];
  if (hi === lo) { if (hi === 0) hi = 1; else if (lo > 0) lo = 0; else hi = 0; }
  const step = niceNum((hi - lo) / Math.max(1, count - 1), true);
  const min = isNum(fixedMin) ? fixedMin : Math.floor(lo / step) * step;
  const max = isNum(fixedMax) ? fixedMax : Math.ceil(hi / step) * step;
  const ticks = [];
  const first = isNum(fixedMin) ? min : Math.ceil((min - 1e-9 * step) / step) * step;
  for (let i = 0, v = first; v <= max + step * 1e-6 && i < 50; i++, v = first + i * step) ticks.push(Number(v.toPrecision(12)));
  return { min, max, step, ticks };
}

function niceNum(range, round) {
  if (range <= 0) return 1;
  const exp = Math.floor(Math.log10(range));
  const f = range / 10 ** exp;
  let nf;
  if (round) nf = f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10;
  else nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nf * 10 ** exp;
}

/** 刻度文字：依刻度間距決定小數位，大於一萬用 K / M 縮寫 */
export function tickFormatter(scale) {
  const maxAbs = Math.max(Math.abs(scale.min), Math.abs(scale.max));
  if (maxAbs >= 1e4) {
    const [div, suf] = maxAbs >= 1e9 ? [1e9, 'B'] : maxAbs >= 1e6 ? [1e6, 'M'] : [1e3, 'K'];
    const digits = Math.max(0, -Math.floor(Math.log10(scale.step / div) + 1e-9));
    return (v) => (v === 0 ? '0' : `${fmtNum(v / div, digits)}${suf}`);
  }
  const digits = Math.max(0, -Math.floor(Math.log10(scale.step) + 1e-9));
  return (v) => fmtNum(v, digits);
}

/** 資料表（沒有 JS 時的後備內容，也是 JS 版給螢幕閱讀器的表格） */
export function tableHtml(d, { caption = true } = {}) {
  const yUnit = d.y.unit || '';
  const xUnit = d.x.unit || '';
  const capText = caption && d.title
    ? `<caption>${inlineMd(d.title)}${yUnit && d.type !== 'scatter' ? `<span class="ac-chart__cap-unit">（單位：${escapeHtml(yUnit)}）</span>` : ''}</caption>`
    : '';
  const head = (s, unit) => `${escapeHtml(s)}${unit ? `（${escapeHtml(unit)}）` : ''}`;
  let thead;
  let rows;
  if (d.type === 'scatter') {
    const hasLabel = d.series.some((s) => s.points.some((p) => p.label));
    thead = `<tr><th scope="col">系列</th><th scope="col">${head(d.x.label || 'x', xUnit)}</th><th scope="col">${head(d.y.label || 'y', yUnit)}</th>${hasLabel ? '<th scope="col">說明</th>' : ''}</tr>`;
    rows = d.series.flatMap((s) => s.points.map((p) =>
      `<tr><th scope="row">${escapeHtml(s.name)}</th><td>${fmtNum(p.x)}</td><td>${fmtNum(p.y)}</td>${hasLabel ? `<td>${escapeHtml(p.label ?? '')}</td>` : ''}</tr>`));
  } else {
    const total = d.stacked && d.series.length > 1;
    thead = `<tr><th scope="col">${escapeHtml(d.x.label || '項目')}</th>${d.series.map((s) => `<th scope="col">${escapeHtml(s.name || d.y.label || '數值')}</th>`).join('')}${total ? '<th scope="col">合計</th>' : ''}</tr>`;
    rows = d.labels.map((l, i) => {
      const vals = d.series.map((s) => s.values[i]);
      const sum = vals.reduce((a, v) => a + (isNum(v) ? v : 0), 0);
      return `<tr><th scope="row">${escapeHtml(l)}</th>${vals.map((v) => `<td>${fmtNum(v)}</td>`).join('')}${total ? `<td>${fmtNum(sum)}</td>` : ''}</tr>`;
    });
  }
  return `<table class="ac-chart__table">${capText}<thead>${thead}</thead><tbody>${rows.join('')}</tbody></table>`;
}
