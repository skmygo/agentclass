// DOM 小工具：所有元件共用。這個檔案在建置期（Node）也會被 import（只用到 escapeHtml），
// 所以模組頂層不能碰 document / window。

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** HTML 跳脫（文字節點與屬性值都適用） */
export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
}

/**
 * 建立元素：h('button', {class: 'x', onclick: fn, 'aria-label': '複製'}, '文字', childEl)
 * - attrs 中 on* 是事件、class/className 是 class、style 可給物件、html 直接設 innerHTML
 * - 值為 false / null / undefined 的屬性略過；true 設成空字串屬性
 */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'class' || k === 'className') el.className = v;
    else if (k === 'style' && typeof v === 'object') {
      // CSS 自訂屬性（--x）只能用 setProperty 設定
      for (const [p, val] of Object.entries(v)) {
        if (val == null) continue;
        if (p.startsWith('--')) el.style.setProperty(p, String(val)); else el.style[p] = val;
      }
    }
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

/** 由 HTML 字串建立 DocumentFragment */
export function frag(html) {
  const t = document.createElement('template');
  t.innerHTML = html;
  return t.content;
}

let uidCounter = 0;
/** 產生頁面內唯一的 id（給 aria-controls / aria-labelledby 用） */
export function uid(prefix = 'ac') {
  uidCounter += 1;
  return `${prefix}-${uidCounter.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/** 解析數字屬性 */
export function numAttr(el, name, def) {
  const v = el.getAttribute(name);
  if (v == null || v === '') return def;
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
}

/** 布林屬性：存在且不是 "false" / "0" / "no" 即為真 */
export function boolAttr(el, name) {
  if (!el.hasAttribute(name)) return false;
  const v = (el.getAttribute(name) || '').trim().toLowerCase();
  return !(v === 'false' || v === '0' || v === 'no');
}

/** 解析行號範圍 "1,3-5" → Set{1,3,4,5} */
export function parseLineRanges(spec) {
  const out = new Set();
  for (const part of String(spec || '').split(/[,\s]+/).filter(Boolean)) {
    const m = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) continue;
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) out.add(i);
  }
  return out;
}

/** 使用者是否偏好減少動態效果 */
export function prefersReducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
