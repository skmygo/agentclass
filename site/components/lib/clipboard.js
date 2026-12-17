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

/** 頁面共用的朗讀區（aria-live）：改它的文字，螢幕閱讀器就會念出來 */
let live = null;
function liveRegion() {
  if (!live?.isConnected) {
    live = h('div', { class: 'ac-sr-only', role: 'status', 'aria-live': 'polite' });
    document.body.append(live);
  }
  return live;
}

/**
 * 建立「複製」按鈕：getText 在點擊時呼叫。預設只有圖示，按下後 1.6 秒內顯示打勾。
 * label 是給螢幕閱讀器與 tooltip 的文字。
 * text: true → 有字的按鈕「複製」，按了變「已複製 ✓」2 秒並朗讀；複製不了時顯示「複製失敗」4 秒並說明怎麼辦。
 */
export function copyButton(getText, { label = '複製', className = '', text = false } = {}) {
  const btn = h('button', {
    type: 'button',
    class: `ac-btn ${text ? 'ac-copy--text' : 'ac-btn--icon'} ac-copy ${className}`.trim(),
    'aria-label': label,
    title: label,
  });
  if (text) liveRegion(); // 先放進頁面，之後改字才會朗讀
  const show = (state) => {
    if (text) btn.textContent = { ok: '已複製 ✓', fail: '複製失敗' }[state] || '複製';
    else btn.innerHTML = { ok: icons.check, fail: icons.x }[state] || icons.copy;
    const say = { ok: '已複製', fail: '複製失敗' }[state] || label;
    btn.classList.toggle('is-done', state === 'ok');
    btn.classList.toggle('is-failed', state === 'fail');
    btn.setAttribute('aria-label', say);
    btn.title = say;
    if (text) liveRegion().textContent = { ok: '已複製', fail: '複製失敗，請長按或選取文字自行複製' }[state] || '';
  };
  show();
  let timer;
  btn.addEventListener('click', async (e) => {
    e.stopPropagation();
    const ok = await copyText(getText());
    show(ok ? 'ok' : 'fail');
    clearTimeout(timer);
    timer = setTimeout(show, text ? (ok ? 2000 : 4000) : 1600);
  });
  return btn;
}
