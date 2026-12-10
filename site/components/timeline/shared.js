// ac-timeline 的資料正規化、驗證與靜態 HTML（建置期 fallback 與瀏覽器共用；不能碰 document）。
import { escapeHtml } from '../lib/dom.js';
import { inlineMd, inlineText } from '../lib/inline-md.js';

/** 接受 {items:[…]} 或直接一個陣列 */
export function normalize(data) {
  const d = Array.isArray(data) ? { items: data } : { ...(data || {}) };
  d.items = Array.isArray(d.items) ? d.items.filter((x) => x && typeof x === 'object') : [];
  return d;
}

export function checkData(data) {
  const out = [];
  const err = (message) => out.push({ level: 'error', message });
  const d = normalize(data);
  if (!Array.isArray(data) && !Array.isArray(data?.items)) { err('資料需要 items 陣列：{"items": [{"time": "2005", "title": "…"}]}'); return out; }
  if (!d.items.length) err('items 至少要有一筆');
  d.items.forEach((it, i) => {
    if (it.time == null || String(it.time).trim() === '') err(`items[${i}] 缺少 time（時間或順序標籤，例如 "2005-04"、"v2.0"、"第 3 步"）`);
    if (typeof it.title !== 'string' || !it.title.trim()) err(`items[${i}] 缺少 title`);
    if (it.text != null && typeof it.text !== 'string') err(`items[${i}].text 必須是字串（可用行內 Markdown）`);
    if (it.color != null && !(Number.isInteger(it.color) && it.color >= 1 && it.color <= 8)) err(`items[${i}].color 必須是 1–8 的整數（分類色）`);
    for (const k of Object.keys(it)) {
      if (!['time', 'title', 'text', 'tag', 'color', 'highlight', 'group', 'id'].includes(k)) out.push({ level: 'warning', message: `items[${i}] 有不認得的欄位「${k}」` });
    }
  });
  if (d.items.length > 40) out.push({ level: 'warning', message: `items 有 ${d.items.length} 筆：超過 40 筆讀者很難看完，考慮拆成幾條時間軸` });
  return out;
}

/** 時間軸的靜態 HTML：沒有 JS 時就是完整內容；JS 只加上捲動按鈕與鍵盤操作 */
export function timelineHtml(data, { title, layout = 'auto' } = {}) {
  const d = normalize(data);
  const t = title || d.title;
  let prevGroup = null;
  const items = d.items.map((it) => {
    const group = it.group && it.group !== prevGroup ? `<p class="ac-tl__group">${escapeHtml(it.group)}</p>` : '';
    prevGroup = it.group || prevGroup;
    const color = Number.isInteger(it.color) ? ` style="--ac-tl-c: var(--ac-cat-${it.color})"` : '';
    return `<li class="ac-tl__item${it.highlight ? ' is-hl' : ''}"${color}${it.id ? ` id="${escapeHtml(it.id)}"` : ''}>`
      + `${group}<span class="ac-tl__dot" aria-hidden="true"></span>`
      + '<div class="ac-tl__card">'
      + `<p class="ac-tl__meta"><span class="ac-tl__time">${escapeHtml(it.time)}</span>${it.tag ? `<span class="ac-tl__tag">${escapeHtml(it.tag)}</span>` : ''}</p>`
      + `<p class="ac-tl__head">${inlineMd(it.title || '')}</p>`
      + (it.text ? `<p class="ac-tl__text">${inlineMd(it.text)}</p>` : '')
      + '</div></li>';
  }).join('');
  return `<div class="ac-tl" data-layout="${layout === 'vertical' ? 'vertical' : 'auto'}">`
    + (t ? `<p class="ac-tl__title">${inlineMd(t)}</p>` : '')
    + `<ol class="ac-tl__list"${t ? ` aria-label="${escapeHtml(inlineText(t))}"` : ''}>${items}</ol>`
    + (d.note ? `<p class="ac-tl__note">${inlineMd(d.note)}</p>` : '')
    + '</div>';
}
