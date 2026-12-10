// <ac-compare> + <ac-pane label="…" tone="bad|good|neutral">：並排對照（寬時左右、窄時上下）。
// 純 CSS 版面，沒有 JS 時一樣是並排；標籤與記號在建置期產生。
import { escapeHtml } from '../lib/dom.js';
import { icons } from '../lib/icons.js';

const TONES = { bad: { mark: icons.x, text: '不建議' }, good: { mark: icons.check, text: '建議' }, neutral: { mark: '', text: '' } };

export default [
  {
    name: 'ac-compare',
    attrs: [],
    content: 'markdown',
    validate({ inner }) {
      const n = (String(inner || '').match(/^[ \t]*<ac-pane[\s>]/gm) || []).length;
      if (n < 2) return [{ level: 'error', message: `<ac-compare> 要有 2～3 個 <ac-pane>（目前 ${n} 個）` }];
      if (n > 3) return [{ level: 'warning', message: `<ac-compare> 有 ${n} 個 <ac-pane>，並排太擠；超過 3 個改用表格或 ac-tabs` }];
      return [];
    },
  },
  {
    name: 'ac-pane',
    attrs: ['label', 'tone'],
    parent: 'ac-compare',
    content: 'markdown',
    validate({ attrs }) {
      const out = [];
      if (!attrs.label) out.push({ level: 'error', message: '<ac-pane> 缺少 label 屬性' });
      if (attrs.tone != null && !TONES[attrs.tone]) out.push({ level: 'error', message: `<ac-pane> tone 只能是 bad、good、neutral（目前是 "${attrs.tone}"）` });
      return out;
    },
    head({ attrs, helpers }) {
      const t = TONES[attrs.tone] || TONES.neutral;
      const mark = t.mark ? `<span class="ac-pane__mark" role="img" aria-label="${t.text}">${t.mark}</span>` : '';
      return `<div class="ac-pane__head">${mark}<span class="ac-pane__label">${helpers.inlineMd(attrs.label || '')}</span></div>\n`;
    },
  },
];
