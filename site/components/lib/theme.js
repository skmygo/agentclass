// 主題：<html data-theme="light|dark">，由頁首 inline script 依偏好或系統決定。
// 切換時在 document 上發出 'ac:themechange'（detail: {theme}）。

export function getTheme() {
  const t = document.documentElement.getAttribute('data-theme');
  if (t === 'dark' || t === 'light') return t;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** 訂閱主題變更，回傳取消訂閱函式 */
export function onThemeChange(cb) {
  const handler = () => cb(getTheme());
  document.addEventListener('ac:themechange', handler);
  const mq = matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener?.('change', handler);
  return () => {
    document.removeEventListener('ac:themechange', handler);
    mq.removeEventListener?.('change', handler);
  };
}

/** 讀取 CSS 變數的計算值，例如 cssVar('--ac-accent') */
export function cssVar(name, el = document.documentElement) {
  return getComputedStyle(el).getPropertyValue(name).trim();
}

const COLOR_NAMES = ['bg', 'bg-elev', 'surface', 'surface-2', 'fg', 'fg-muted', 'fg-subtle', 'border',
  'border-strong', 'accent', 'accent-fg', 'accent-soft', 'mark', 'mark-soft', 'info', 'ok', 'warn', 'danger',
  'info-soft', 'ok-soft', 'warn-soft', 'danger-soft', 'code-bg', 'term-bg', 'term-fg',
  'cat-1', 'cat-2', 'cat-3', 'cat-4', 'cat-5', 'cat-6', 'cat-7', 'cat-8'];

/** 目前主題的主要顏色：{bg, fg, accent, 'cat-1', …, cats: [8 色]} */
export function themeColors(el = document.documentElement) {
  const cs = getComputedStyle(el);
  const out = {};
  for (const n of COLOR_NAMES) out[n] = cs.getPropertyValue(`--ac-${n}`).trim();
  out.cats = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => out[`cat-${i}`]);
  out.fonts = {
    sans: cs.getPropertyValue('--ac-font-sans').trim(),
    mono: cs.getPropertyValue('--ac-font-mono').trim(),
  };
  return out;
}
