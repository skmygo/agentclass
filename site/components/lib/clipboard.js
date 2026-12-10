import { h } from './dom.js';
import { icons } from './icons.js';

/** 複製文字到剪貼簿；不支援 Clipboard API 時退回 execCommand */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = h('textarea', { style: { position: 'fixed', top: '-1000px', opacity: '0' } });
    ta.value = text;
    document.body.append(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

/**
 * 建立「複製」按鈕：getText 在點擊時呼叫。按下後 1.6 秒內顯示「已複製」。
 * label 是給螢幕閱讀器與 tooltip 的文字。
 */
export function copyButton(getText, { label = '複製', className = '' } = {}) {
  const btn = h('button', {
    type: 'button',
    class: `ac-btn ac-btn--icon ac-copy ${className}`.trim(),
    'aria-label': label,
    title: label,
    html: icons.copy,
  });
  let timer;
  btn.addEventListener('click', async (e) => {
    e.stopPropagation();
    const ok = await copyText(getText());
    btn.innerHTML = ok ? icons.check : icons.x;
    btn.classList.toggle('is-done', ok);
    btn.setAttribute('aria-label', ok ? '已複製' : '複製失敗');
    btn.title = ok ? '已複製' : '複製失敗';
    clearTimeout(timer);
    timer = setTimeout(() => {
      btn.innerHTML = icons.copy;
      btn.classList.remove('is-done');
      btn.setAttribute('aria-label', label);
      btn.title = label;
    }, 1600);
  });
  return btn;
}
