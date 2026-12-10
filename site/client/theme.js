// 主題切換：system → light → dark 循環；偏好存 ac:theme，套用到 <html data-theme>，並發出 ac:themechange。
import { getJSON, setJSON } from '../components/lib/storage.js';

const LABEL = { system: '系統', light: '淺色', dark: '深色' };
const mq = matchMedia('(prefers-color-scheme: dark)');

function apply(pref) {
  const dark = pref === 'dark' || (pref === 'system' && mq.matches);
  const root = document.documentElement;
  const before = root.getAttribute('data-theme');
  root.setAttribute('data-theme', dark ? 'dark' : 'light');
  root.setAttribute('data-theme-pref', pref);
  for (const btn of document.querySelectorAll('[data-theme-toggle]')) {
    btn.setAttribute('aria-label', `切換深淺色（目前：${LABEL[pref]}）`);
    const l = btn.querySelector('.theme-toggle__label');
    if (l) l.textContent = LABEL[pref];
  }
  if (before !== root.getAttribute('data-theme')) {
    document.dispatchEvent(new CustomEvent('ac:themechange', { detail: { theme: dark ? 'dark' : 'light' } }));
  }
}

export function initTheme() {
  let pref = getJSON('theme', 'system');
  if (!LABEL[pref]) pref = 'system';
  apply(pref);
  for (const btn of document.querySelectorAll('[data-theme-toggle]')) {
    btn.addEventListener('click', () => {
      // 每按一次一定切換到相反的外觀；切回與系統相同時改回「跟隨系統」
      const nowDark = document.documentElement.getAttribute('data-theme') === 'dark';
      const want = nowDark ? 'light' : 'dark';
      pref = (want === 'dark') === mq.matches ? 'system' : want;
      setJSON('theme', pref);
      apply(pref);
    });
  }
  mq.addEventListener?.('change', () => { if (pref === 'system') apply(pref); });
}
