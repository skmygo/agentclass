// <ac-reveal prompt="問題" [label="看答案"]>：先想再看。內容（答案）照 Markdown 渲染。
// 沒有 JS 時問題與答案都直接顯示（答案前有「答案」小標）。
import { escapeHtml } from '../lib/dom.js';
import { icons } from '../lib/icons.js';

export default {
  name: 'ac-reveal',
  attrs: ['prompt', 'label'],
  content: 'markdown',
  validate({ attrs, inner }) {
    const out = [];
    if (!attrs.prompt || !attrs.prompt.trim()) out.push({ level: 'warning', message: '<ac-reveal> 建議加 prompt 屬性：先讓讀者想的問題' });
    if (!String(inner || '').trim()) out.push({ level: 'error', message: '<ac-reveal> 沒有內容（要揭曉的答案）' });
    return out;
  },
  head({ attrs, helpers }) {
    const prompt = attrs.prompt ? `<p class="ac-reveal__prompt">${helpers.inlineMd(attrs.prompt)}</p>` : '';
    return `<div class="ac-reveal__head"><span class="ac-reveal__badge"><span aria-hidden="true">${icons.bulb}</span>先想一想</span>${prompt}</div>\n`
      + `<p class="ac-reveal__answer-label">${escapeHtml('答案')}</p>\n`;
  },
};
