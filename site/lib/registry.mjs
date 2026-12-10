// 元件登錄：自動發現 site/components/<name>/meta.mjs。
// 新增元件＝新增一個資料夾（element.js ＋ meta.mjs ＋ style.css），不必改這支。
import { readdir, access } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

export const COMPONENTS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../components');

/** 所有元件都接受的全域屬性 */
export const GLOBAL_ATTRS = new Set(['id', 'class', 'style', 'title', 'hidden', 'lang', 'dir', 'slot', 'role', 'tabindex']);
export const isGlobalAttr = (name) => GLOBAL_ATTRS.has(name) || name.startsWith('data-') || name.startsWith('aria-');

let cache = null;

/**
 * 回傳 Map<tag, meta>。meta 欄位：
 *   name        標籤名（ac-xxx）
 *   attrs       允許的屬性名陣列（全域屬性另外允許）
 *   content     'markdown'（內容照 Markdown 解析）| 'json'（內嵌 JSON 或 src）| 'raw'（原樣）
 *   inline      true＝行內元素（不走區塊規則）
 *   parent      子元素限定的父元素名（例如 ac-tab 的 parent 是 'ac-tabs'）
 *   dataSrc     true＝src 屬性指向 JSON 資料檔（建置期會讀進來給 fallback/validate）
 *   fallback({attrs, data, inner, helpers}) → HTML 字串（沒有 JS 時顯示）
 *   validate({attrs, data, inner}) → [{level, message}]
 */
export async function loadRegistry({ fresh = false } = {}) {
  if (cache && !fresh) return cache;
  const map = new Map();
  const dirs = (await readdir(COMPONENTS_DIR, { withFileTypes: true })).filter((d) => d.isDirectory() && d.name !== 'lib');
  for (const d of dirs.sort((a, b) => a.name.localeCompare(b.name))) {
    const file = path.join(COMPONENTS_DIR, d.name, 'meta.mjs');
    try { await access(file); } catch { continue; }
    const mod = await import(pathToFileURL(file).href + (fresh ? `?t=${Date.now()}` : ''));
    const metas = Array.isArray(mod.default) ? mod.default : [mod.default];
    for (const meta of metas) {
      if (!meta?.name) continue;
      map.set(meta.name, { content: 'markdown', attrs: [], ...meta, dir: d.name });
    }
  }
  cache = map;
  return map;
}

/** 所有元件的 element.js（給 bundle 用） */
export async function elementEntries() {
  // 開發用：AC_BUNDLE_COMPONENTS=none 或 "run,quiz" 只打包部分元件（元件寫到一半時讓站台照樣能建）
  const only = process.env.AC_BUNDLE_COMPONENTS;
  const allow = only ? new Set(only.split(',').map((x) => x.trim())) : null;
  const dirs = (await readdir(COMPONENTS_DIR, { withFileTypes: true })).filter((d) => d.isDirectory() && d.name !== 'lib');
  const out = [];
  for (const d of dirs.sort((a, b) => a.name.localeCompare(b.name))) {
    if (allow && !allow.has(d.name)) continue;
    const file = path.join(COMPONENTS_DIR, d.name, 'element.js');
    try { await access(file); out.push(file); } catch { /* 沒有 element.js 的資料夾略過 */ }
  }
  return out;
}
