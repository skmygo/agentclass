// <ac-checklist [title]>：動手清單。內容是 Markdown 任務清單（- [ ] …）；勾選狀態存在讀者的瀏覽器。
// 沒有 JS 時是一般的（停用的）任務清單。
import { icons } from '../lib/icons.js';

export default {
  name: 'ac-checklist',
  attrs: ['title'],
  content: 'markdown',
  validate({ attrs, inner }) {
    const out = [];
    const n = (String(inner || '').match(/^[ \t]*[-*+] \[[ xX]\] /gm) || []).length;
    if (!n) out.push({ level: 'error', message: '<ac-checklist> 裡要有任務清單：每一項寫成 "- [ ] 要做的事"' });
    if (!attrs.id) out.push({ level: 'warning', message: '<ac-checklist> 建議加 id 屬性（勾選狀態用它當鍵；沒有 id 時同頁清單增減會讓狀態錯位）' });
    return out;
  },
  head({ attrs, helpers }) {
    const title = attrs.title ? helpers.inlineMd(attrs.title) : '動手清單';
    return `<div class="ac-checklist__head"><span class="ac-checklist__icon" aria-hidden="true">${icons.check}</span>`
      + `<span class="ac-checklist__title">${title}</span></div>\n`;
  },
};
