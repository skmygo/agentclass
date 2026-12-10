// <ac-callout type="note|tip|key|warning|danger|pitfall" [title] [collapsed]>：提示框。
// 內容照 Markdown 渲染；圖示與標題在建置期產生（head），沒有 JS 時也完整。
import { icons } from '../lib/icons.js';
import { escapeHtml } from '../lib/dom.js';

export const CALLOUT_TYPES = {
  note: { label: '說明', icon: 'info' },
  tip: { label: '提示', icon: 'bulb' },
  key: { label: '重點', icon: 'star' },
  warning: { label: '注意', icon: 'warn' },
  danger: { label: '危險', icon: 'warn' },
  pitfall: { label: '常見的坑', icon: 'bug' },
};

export default {
  name: 'ac-callout',
  attrs: ['type', 'title', 'collapsed'],
  content: 'markdown',
  validate({ attrs, inner }) {
    const out = [];
    if (attrs.type != null && !CALLOUT_TYPES[attrs.type]) {
      out.push({ level: 'error', message: `<ac-callout> type 只能是 ${Object.keys(CALLOUT_TYPES).join('、')}（目前是 "${attrs.type}"）` });
    }
    if (!String(inner || '').trim()) out.push({ level: 'warning', message: '<ac-callout> 沒有內容' });
    if (attrs.collapsed != null && !attrs.title) out.push({ level: 'warning', message: '<ac-callout collapsed> 建議加 title，收合時讀者才知道裡面是什麼' });
    return out;
  },
  head({ attrs, helpers }) {
    const t = CALLOUT_TYPES[attrs.type] || CALLOUT_TYPES.note;
    const title = attrs.title ? helpers.inlineMd(attrs.title) : escapeHtml(t.label);
    return `<div class="ac-callout__head"><span class="ac-callout__icon" aria-hidden="true">${icons[t.icon]}</span>`
      + `<span class="ac-callout__title">${title}</span></div>\n`;
  },
};
