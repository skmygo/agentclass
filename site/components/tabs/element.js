// <ac-tabs [group]>：把子元素 <ac-tab label> 變成分頁。同一個 group 的分頁（整站）一起切換並記住選擇。
import { AcElement, AcPassive, define, h, uid, setupTablist, getJSON, setJSON, inlineMd, inlineText } from '../lib/index.js';
import './style.css';

const EVENT = 'ac:tabs-group';

class AcTabs extends AcElement {
  setup() {
    const panels = [...this.querySelectorAll(':scope > ac-tab')];
    if (!panels.length) throw new Error('<ac-tabs> 裡沒有 <ac-tab>');
    const labels = panels.map((p, i) => (p.getAttribute('label') || `分頁 ${i + 1}`).trim());
    const list = h('div', { class: 'ac-tabs__list' });
    if (this.getAttribute('label')) list.setAttribute('aria-label', inlineText(this.getAttribute('label')));
    // 分頁名稱支援行內 Markdown（`程式碼`、**粗體**）；同組連動仍用原始字串比對
    const tabs = labels.map((label) => h('button', { type: 'button', class: 'ac-tabs__tab', html: inlineMd(label) }));
    panels.forEach((p) => { if (!p.id) p.id = uid('tab'); p.classList.add('ac-tabs__panel'); });
    list.append(...tabs);
    const bar = h('div', { class: 'ac-tabs__bar' }, list);
    this.prepend(bar);

    const group = (this.getAttribute('group') || '').trim();
    const ctl = setupTablist(list, tabs, panels, (i) => {
      if (group) this.syncGroup(group, labels[i], tabs[i]);
    });

    let start = 0;
    if (group) {
      const saved = getJSON(`tabs-group:${group}`);
      const k = labels.indexOf(saved);
      if (k >= 0) start = k;
      this.listen(document, EVENT, (e) => {
        if (e.detail?.group !== group || e.detail.source === this) return;
        const k2 = labels.indexOf(e.detail.label);
        if (k2 >= 0) ctl.select(k2, { silent: true });
      });
    }
    ctl.select(start, { silent: true });
  }

  /** 同 group 的分頁一起切換；保持被點的分頁在畫面上的位置不跳動 */
  syncGroup(group, label, anchor) {
    setJSON(`tabs-group:${group}`, label);
    const before = anchor.getBoundingClientRect().top;
    document.dispatchEvent(new CustomEvent(EVENT, { detail: { group, label, source: this } }));
    const diff = anchor.getBoundingClientRect().top - before;
    if (Math.abs(diff) > 1) window.scrollBy(0, diff);
  }
}

define('ac-tabs', AcTabs);
define('ac-tab', AcPassive);
