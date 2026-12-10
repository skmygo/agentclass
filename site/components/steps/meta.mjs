// <ac-steps [title]> + <ac-step title lines vars>：逐步圖解。
// ac-steps 裡第一個（ac-step 以外的）程式碼區塊是所有步驟共用的程式碼；
// 每個 ac-step 標出要亮起的行（lines="3-4"）與當下的變數值（vars="lo=0; hi=6"）。
// 沒有 JS 時：程式碼在上，各步驟依序列出（含行號與變數）。
import { escapeHtml } from '../lib/dom.js';

export function parseVars(spec) {
  const out = [];
  for (const part of String(spec || '').split(';')) {
    const s = part.trim();
    if (!s) continue;
    const i = s.indexOf('=');
    if (i <= 0) out.push([s, '']);
    else out.push([s.slice(0, i).trim(), s.slice(i + 1).trim()]);
  }
  return out;
}

export default [
  {
    name: 'ac-steps',
    attrs: ['title'],
    content: 'markdown',
    validate({ inner }) {
      const out = [];
      const src = String(inner || '');
      const n = (src.match(/^[ \t]*<ac-step[\s>]/gm) || []).length;
      if (n < 2) out.push({ level: 'error', message: `<ac-steps> 至少要有 2 個 <ac-step>（目前 ${n} 個）` });
      const outside = src.replace(/<ac-step[\s>][\s\S]*?<\/ac-step>/g, '');
      const fences = (outside.match(/^[ \t]*(```|~~~)/gm) || []).length / 2;
      if (fences > 1) out.push({ level: 'warning', message: '<ac-steps> 只會用第一個程式碼區塊當共用程式碼，其餘的請放進 <ac-step>' });
      if (/<ac-step[^>]*\slines=/.test(src) && fences < 1) out.push({ level: 'warning', message: '<ac-step> 有 lines 屬性，但 <ac-steps> 沒有共用的程式碼區塊' });
      return out;
    },
    head({ attrs, helpers }) {
      return attrs.title ? `<p class="ac-steps__static-title">${helpers.inlineMd(attrs.title)}</p>\n` : '';
    },
  },
  {
    name: 'ac-step',
    attrs: ['title', 'lines', 'vars'],
    parent: 'ac-steps',
    content: 'markdown',
    validate({ attrs }) {
      const out = [];
      if (!attrs.title) out.push({ level: 'warning', message: '<ac-step> 建議加 title（步驟名稱，顯示在步驟列）' });
      if (attrs.lines != null && !/^\s*\d+(\s*-\s*\d+)?(\s*,\s*\d+(\s*-\s*\d+)?)*\s*$/.test(attrs.lines)) {
        out.push({ level: 'error', message: `<ac-step> lines 格式要像 "3" 或 "2-4,7"（目前是 "${attrs.lines}"）` });
      }
      return out;
    },
    head({ attrs, helpers }) {
      const meta = [];
      if (attrs.lines) meta.push(`<span class="ac-step__lines">第 ${escapeHtml(attrs.lines)} 行</span>`);
      const vars = parseVars(attrs.vars);
      if (vars.length) meta.push(`<code class="ac-step__vars">${vars.map(([k, v]) => escapeHtml(v ? `${k} = ${v}` : k)).join('　')}</code>`);
      return `<p class="ac-step__title">${attrs.title ? helpers.inlineMd(attrs.title) : ''}</p>\n`
        + (meta.length ? `<p class="ac-step__meta">${meta.join(' ')}</p>\n` : '');
    },
  },
];
