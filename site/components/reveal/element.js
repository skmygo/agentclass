// <ac-reveal>：答案先收起來，讀者按下按鈕才顯示；可以先在輸入框寫下自己的想法（不儲存、不上傳）。
import { AcElement, define, h, uid, icons, inlineMd } from '../lib/index.js';
import './style.css';

class AcReveal extends AcElement {
  setup() {
    const head = this.querySelector(':scope > .ac-reveal__head');
    const label = this.querySelector(':scope > .ac-reveal__answer-label');
    const body = h('div', { class: 'ac-reveal__body', id: uid('reveal') });
    for (const n of [...this.childNodes]) {
      if (n === head || n === label || (n.nodeType === 1 && n.classList.contains('ac-fallback'))) continue;
      body.append(n);
    }
    label?.remove();
    const btnText = this.getAttribute('label') || '看答案';
    const btn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary ac-reveal__btn', 'aria-expanded': 'false', 'aria-controls': body.id },
      h('span', { class: 'ac-reveal__btn-icon', html: icons.eye }), h('span', { class: 'ac-reveal__btn-text', html: inlineMd(btnText) }));
    const guess = h('textarea', {
      class: 'ac-reveal__guess', rows: '2', placeholder: '先寫下你的想法（只留在這個頁面，不會儲存）',
      'aria-label': '你的想法',
    });
    const actions = h('div', { class: 'ac-reveal__actions' }, guess, btn);
    this.append(actions, body);

    const set = (open, { focus = false } = {}) => {
      body.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      btn.querySelector('.ac-reveal__btn-text').innerHTML = open ? '收起答案' : inlineMd(btnText);
      btn.classList.toggle('ac-btn--primary', !open);
      this.toggleAttribute('data-open', open);
      if (open && focus) body.focus({ preventScroll: true });
    };
    body.tabIndex = -1;
    set(false);
    this.listen(btn, 'click', () => set(body.hidden, { focus: true }));
  }
}
define('ac-reveal', AcReveal);
