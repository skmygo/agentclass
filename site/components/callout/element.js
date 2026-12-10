// <ac-callout>：靜態內容已在建置期完成；這裡只補無障礙標記與 collapsed 的收合行為。
import { AcElement, define, h, icons, uid } from '../lib/index.js';
import './style.css';

const LABEL = { note: '說明', tip: '提示', key: '重點', warning: '注意', danger: '危險', pitfall: '常見的坑' };

class AcCallout extends AcElement {
  setup() {
    const type = LABEL[this.getAttribute('type')] ? this.getAttribute('type') : 'note';
    this.setAttribute('role', 'note');
    const head = this.querySelector(':scope > .ac-callout__head');
    if (!this.hasAttribute('aria-label')) {
      const title = head?.querySelector('.ac-callout__title')?.textContent?.trim();
      this.setAttribute('aria-label', title && title !== LABEL[type] ? `${LABEL[type]}：${title}` : LABEL[type]);
    }
    if (!this.hasAttribute('collapsed') || !head) return;

    // 收合：標頭變成按鈕，其餘內容包進 body
    const body = h('div', { class: 'ac-callout__body', id: uid('callout') });
    for (const n of [...this.childNodes]) if (n !== head) body.append(n);
    this.append(body);
    const btn = h('button', { type: 'button', class: 'ac-callout__toggle', 'aria-expanded': 'false', 'aria-controls': body.id });
    btn.append(...head.childNodes, h('span', { class: 'ac-callout__chev', html: icons.chevronDown }));
    head.append(btn);
    const set = (open) => {
      btn.setAttribute('aria-expanded', String(open));
      body.hidden = !open;
      this.toggleAttribute('data-open', open);
    };
    set(false);
    this.listen(btn, 'click', () => set(body.hidden));
  }
}
define('ac-callout', AcCallout);
