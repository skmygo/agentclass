// <ac-tabs [group]> + <ac-tab label="…">：一般內容分頁（程式碼分頁請用 ac-code）。
// 沒有 JS 時每個分頁依序顯示，前面有建置期產生的分頁名稱。
import { inlineMd } from '../lib/inline-md.js';

export default [
  {
    name: 'ac-tabs',
    attrs: ['group', 'label'],
    content: 'markdown',
    validate({ attrs, inner }) {
      const out = [];
      const src = String(inner || '');
      const n = (src.match(/^[ \t]*<ac-tab[\s>]/gm) || []).length;
      if (!n) out.push({ level: 'error', message: '<ac-tabs> 裡至少要有一個 <ac-tab label="…">' });
      else if (n === 1) out.push({ level: 'warning', message: '<ac-tabs> 只有一個分頁；不需要分頁時直接寫內容' });
      // 分頁以外的內容在升級後看不到
      const stripped = src.replace(/<ac-tab[\s>][\s\S]*?<\/ac-tab>/g, '').trim();
      if (stripped) out.push({ level: 'warning', message: '<ac-tabs> 裡、<ac-tab> 以外的內容在分頁模式下不會顯示' });
      if (attrs.group != null && !/^[\w-]+$/.test(attrs.group)) {
        out.push({ level: 'error', message: `<ac-tabs> group 只能用英數字、- 和 _（目前是 "${attrs.group}"）` });
      }
      return out;
    },
  },
  {
    name: 'ac-tab',
    attrs: ['label'],
    parent: 'ac-tabs',
    content: 'markdown',
    validate({ attrs }) {
      if (!attrs.label || !attrs.label.trim()) return [{ level: 'error', message: '<ac-tab> 缺少 label 屬性（分頁名稱）' }];
      if (attrs.label.length > 24) return [{ level: 'warning', message: `<ac-tab> label 太長（${attrs.label.length} 字），手機上會擠；建議 12 字以內` }];
      return [];
    },
    head({ attrs }) {
      return `<p class="ac-tab__label">${inlineMd(attrs.label || '')}</p>\n`;
    },
  },
];
