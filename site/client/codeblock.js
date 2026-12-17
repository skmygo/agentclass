// 所有 .ac-codeblock（Markdown 程式碼區塊）加上複製按鈕、寬內容的溢出提示與換行切換；行內註解標記可點開。
import { copyButton } from '../components/lib/clipboard.js';
import { h } from '../components/lib/dom.js';
import { WRAP_ICON, overflowHint, isWide, revealFocus, getWrapPref, setWrapPref, onWrapPref } from '../components/lib/wide.js';

/** 取出程式碼區塊的原始文字（略過註解標記與 diff 刪除行） */
export function codeTextOf(figure) {
  const lines = figure.querySelectorAll('pre code > .line');
  if (!lines.length) return figure.querySelector('pre')?.textContent || '';
  return Array.from(lines)
    .filter((l) => !l.classList.contains('remove'))
    .map((l) => {
      const c = l.cloneNode(true);
      c.querySelectorAll('.ac-anno').forEach((a) => a.remove());
      return c.textContent.replace(/\s+$/, '');
    })
    .join('\n');
}

/** 程式碼區塊的寬內容處理：溢出提示、換行按鈕（ac-code 有自己的按鈕時不加）、重點字捲進可視範圍 */
function setupWideCode(fig, { button }) {
  const pre = fig.querySelector('pre');
  if (!pre) return;
  const hint = overflowHint(pre);
  let btn = null;
  const measure = () => {
    if (btn) btn.hidden = !(fig.classList.contains('is-wrap') || isWide([pre], fig));
    hint.update();
  };
  if (button) {
    btn = h('button', {
      type: 'button', class: 'ac-btn ac-btn--icon ac-btn--sm ac-codeblock__wrap', 'aria-pressed': 'false', hidden: true,
      'aria-label': '長行自動換行', title: '長行自動換行（會記住你的選擇）', html: WRAP_ICON,
    });
    const setWrap = (on) => {
      fig.classList.toggle('is-wrap', on);
      btn.setAttribute('aria-pressed', String(on));
      if (!on) revealFocus(pre, '.highlighted-word');
      measure();
    };
    setWrap(getWrapPref('code') === true);
    btn.addEventListener('click', () => {
      const on = !fig.classList.contains('is-wrap');
      setWrap(on);
      setWrapPref('code', on, fig);
    });
    onWrapPref('code', setWrap, fig);
    fig.append(btn);
  }
  if ('ResizeObserver' in window) new ResizeObserver(() => requestAnimationFrame(measure)).observe(fig);
  measure();
  if (pre.querySelector('.highlighted-word')) requestAnimationFrame(() => revealFocus(pre, '.highlighted-word'));
}

export function enhanceCodeblocks(root = document) {
  for (const fig of root.querySelectorAll('.ac-codeblock:not([data-ac-enhanced])')) {
    fig.setAttribute('data-ac-enhanced', '');
    // ac-code、ac-playground 自己處理複製與換行；其他元件裡的程式碼區塊照常加按鈕
    const own = fig.closest('[data-no-copy], ac-code, ac-playground');
    const nocopy = own || (fig.dataset.flags || '').split(' ').includes('nocopy');
    try { setupWideCode(fig, { button: !fig.closest('ac-code, ac-playground') }); } catch (err) { console.warn('[agentclass]', err); }
    if (nocopy) { fig.classList.add('is-nocopy'); continue; }
    fig.append(copyButton(() => codeTextOf(fig), { label: '複製程式碼', text: true }));
  }
}
