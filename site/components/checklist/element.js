// <ac-checklist>：啟用任務清單的核取方塊，記住勾選、顯示進度、可以全部重來。
import { AcElement, define, h, icons, uid } from '../lib/index.js';
import './style.css';

class AcChecklist extends AcElement {
  setup() {
    const boxes = [...this.querySelectorAll('input.ac-task[type="checkbox"]')];
    if (!boxes.length) throw new Error('<ac-checklist> 裡沒有任務清單（- [ ] …）');
    const head = this.querySelector(':scope > .ac-checklist__head') || this.insertBefore(h('div', { class: 'ac-checklist__head' }), this.firstChild);
    const count = h('span', { class: 'ac-checklist__count', 'aria-live': 'polite' });
    const bar = h('span', { class: 'ac-checklist__bar', 'aria-hidden': 'true' }, h('span', { class: 'ac-checklist__fill' }));
    const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--ghost ac-btn--sm ac-checklist__reset', 'aria-label': '清除所有勾選' },
      h('span', { html: icons.reset }), '重來');
    head.append(count, reset);
    head.after(bar);

    const saved = this.store.get('checked', null);
    boxes.forEach((b, i) => {
      b.disabled = false;
      b.removeAttribute('disabled');
      if (Array.isArray(saved)) b.checked = saved.includes(i);
      const li = b.closest('li');
      li?.classList.add('ac-checklist__item');
      // 讓整行文字都能點（label 包住核取方塊以外的內容）
      if (li && !li.querySelector(':scope > label')) {
        const label = h('label', { class: 'ac-checklist__label' });
        const nodes = [...li.childNodes].filter((n) => n !== b && !(n.nodeType === 1 && /^(UL|OL)$/.test(n.tagName)));
        label.append(...nodes);
        b.after(label);
        b.id = uid('ck');
        label.htmlFor = b.id;
      }
      this.listen(b, 'change', () => this.save(boxes));
    });
    this.listen(reset, 'click', () => {
      boxes.forEach((b) => { b.checked = false; });
      this.save(boxes);
      boxes[0].focus();
    });
    this.update(boxes);
  }

  save(boxes) {
    const on = boxes.map((b, i) => (b.checked ? i : -1)).filter((i) => i >= 0);
    this.store.set('checked', on.length ? on : undefined);
    this.update(boxes);
  }

  update(boxes) {
    const done = boxes.filter((b) => b.checked).length;
    boxes.forEach((b) => b.closest('li')?.classList.toggle('is-done', b.checked));
    this.querySelector('.ac-checklist__count').textContent = done === boxes.length ? `全部完成（${done}／${boxes.length}）` : `${done}／${boxes.length}`;
    this.querySelector('.ac-checklist__fill').style.width = `${(done / boxes.length) * 100}%`;
    this.querySelector('.ac-checklist__reset').hidden = done === 0;
    this.toggleAttribute('data-complete', done === boxes.length);
  }
}
define('ac-checklist', AcChecklist);
