// <ac-code [labels="A|B"] [group="lang"] [wrap]>：包住一個或多個 Markdown 程式碼區塊。
// 多個 → 分頁（同 group 的一起切換並記住）；單個 → 標頭列（檔名／語言＋複製）。
// 共同：複製目前分頁、行內註解收成編號圓點（點或 focus 顯示說明泡泡）、長行換行切換。
import { AcElement, define, h, uid, boolAttr, copyButton, setupTablist, getJSON, setJSON, icons, inlineMd, escapeHtml } from '../lib/index.js';
import { codeTextOf } from '../../client/codeblock.js';
import { WRAP_ICON, overflowHint, revealFocus, getWrapPref, setWrapPref, onWrapPref } from '../lib/wide.js';
import './style.css';

export const LANG_NAMES = {
  js: 'JavaScript', javascript: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript', ts: 'TypeScript', typescript: 'TypeScript',
  jsx: 'JSX', tsx: 'TSX', py: 'Python', python: 'Python', sh: 'Bash', bash: 'Bash', shell: 'Shell', zsh: 'Zsh', fish: 'fish',
  console: '終端機', terminal: '終端機', shellsession: '終端機', powershell: 'PowerShell', ps1: 'PowerShell', ps: 'PowerShell',
  bat: 'Batch', html: 'HTML', css: 'CSS', scss: 'SCSS', json: 'JSON', jsonc: 'JSONC', yaml: 'YAML', yml: 'YAML', toml: 'TOML',
  ini: 'INI', conf: '設定檔', go: 'Go', golang: 'Go', rust: 'Rust', rs: 'Rust', java: 'Java', kotlin: 'Kotlin', kt: 'Kotlin',
  c: 'C', cpp: 'C++', 'c++': 'C++', csharp: 'C#', cs: 'C#', 'c#': 'C#', php: 'PHP', ruby: 'Ruby', rb: 'Ruby', swift: 'Swift',
  sql: 'SQL', docker: 'Dockerfile', dockerfile: 'Dockerfile', nginx: 'nginx', make: 'Makefile', makefile: 'Makefile',
  diff: 'diff', patch: 'diff', xml: 'XML', markdown: 'Markdown', md: 'Markdown', lua: 'Lua', r: 'R', dart: 'Dart',
  hcl: 'HCL', terraform: 'Terraform', tf: 'Terraform', dotenv: '.env', env: '.env', vue: 'Vue', svelte: 'Svelte',
  graphql: 'GraphQL', proto: 'Protobuf', text: '純文字', txt: '純文字', plain: '純文字', output: '輸出', log: '紀錄',
};
export const langName = (lang) => LANG_NAMES[String(lang || '').toLowerCase()] || lang || '程式碼';

/** 把 figure 內的 .ac-anno 換成可點的編號圓點，說明顯示在 container 內的泡泡裡 */
export function setupAnnotations(host, container, figs) {
  const annos = figs.flatMap((f) => Array.from(f.querySelectorAll('.ac-anno')));
  if (!annos.length) return;
  container.classList.add('has-anno-js');
  const bubbleId = uid('ac-code-note');
  const bubble = h('div', { class: 'ac-code__bubble', id: bubbleId, role: 'tooltip', hidden: true });
  container.append(bubble);
  let openDot = null;
  const hide = () => {
    if (!openDot) return;
    openDot.setAttribute('aria-expanded', 'false');
    openDot = null;
    bubble.hidden = true;
  };
  const place = (dot) => {
    const cr = container.getBoundingClientRect();
    const r = dot.getBoundingClientRect();
    const pr = dot.closest('pre')?.getBoundingClientRect();
    if (pr && (r.right < pr.left + 4 || r.left > pr.right - 4)) { hide(); return; }
    const bw = bubble.offsetWidth;
    const left = Math.max(8, Math.min(r.left - cr.left - 14, cr.width - bw - 8));
    bubble.style.left = `${left}px`;
    bubble.style.top = `${r.bottom - cr.top + 8}px`;
    bubble.style.setProperty('--ac-arrow-x', `${r.left - cr.left + r.width / 2 - left}px`);
  };
  const show = (dot, text, n) => {
    if (openDot && openDot !== dot) openDot.setAttribute('aria-expanded', 'false');
    openDot = dot;
    dot.setAttribute('aria-expanded', 'true');
    bubble.innerHTML = '';
    bubble.append(h('span', { class: 'ac-code__bubblen' }, n), h('span', {}, text));
    bubble.hidden = false;
    place(dot);
  };
  for (const a of annos) {
    const n = a.dataset.n || '';
    const text = a.querySelector('.ac-anno__text')?.textContent?.trim() || '';
    const dot = h('button', {
      type: 'button', class: 'ac-code__dot', 'aria-label': `註解 ${n}：${text}`, 'aria-expanded': 'false', 'aria-controls': bubbleId,
    }, n);
    dot.addEventListener('click', (e) => { e.stopPropagation(); if (openDot === dot) hide(); else show(dot, text, n); });
    dot.addEventListener('focus', () => { if (dot.matches(':focus-visible')) show(dot, text, n); });
    dot.addEventListener('blur', () => { if (openDot === dot) setTimeout(() => { if (document.activeElement !== dot) hide(); }, 120); });
    dot.addEventListener('keydown', (e) => { if (e.key === 'Escape') { hide(); } });
    a.prepend(dot);
  }
  for (const f of figs) f.querySelector('pre')?.addEventListener('scroll', () => { if (openDot) place(openDot); }, { passive: true });
  host.listen(document, 'pointerdown', (e) => { if (openDot && !e.target.closest?.('.ac-code__dot, .ac-code__bubble')) hide(); });
  host.listen(window, 'resize', hide);
}

class AcCode extends AcElement {
  async setup() {
    const figs = Array.from(this.querySelectorAll(':scope > figure.ac-codeblock'));
    if (!figs.length) throw new Error('<ac-code> 裡沒有程式碼區塊（用 ``` 圍起來的區塊）');
    for (const f of figs) {
      f.setAttribute('data-ac-enhanced', '');
      f.querySelectorAll(':scope > .ac-copy').forEach((b) => b.remove());
    }
    const custom = (this.getAttribute('labels') || '').split('|').map((s) => s.trim());
    const labels = figs.map((f, i) => custom[i] || f.dataset.title || langName(f.dataset.lang));
    // 作者自訂的名稱（labels）支援行內 Markdown；檔名與語言名照原樣
    const labelHtml = (i) => (custom[i] ? inlineMd(custom[i]) : escapeHtml(labels[i]));
    // 同組連動的鍵：自訂名稱或語言（不用檔名，同一種語言在不同區塊的檔名可以不同）
    const keys = figs.map((f, i) => (custom[i] || langName(f.dataset.lang)).toLowerCase());
    const group = (this.getAttribute('group') || '').trim();
    const frame = h('div', { class: 'ac-code__frame' });
    const bar = h('div', { class: 'ac-code__bar' });
    let current = 0;
    let tablist = null;

    if (figs.length > 1) {
      const list = h('div', { class: 'ac-code__tabs', 'aria-label': '程式碼版本' });
      const tabs = labels.map((l, i) => h('button', { type: 'button', class: 'ac-code__tab', html: labelHtml(i) }));
      list.append(...tabs);
      figs.forEach((f) => { if (!f.id) f.id = uid('ac-code-panel'); });
      tablist = setupTablist(list, tabs, figs, (i, { silent } = {}) => {
        current = i;
        requestAnimationFrame(() => this._acHints?.());
        if (group && !silent) this.syncGroup(keys[i], tabs[i]);
      });
      bar.append(list);
    } else {
      const f = figs[0];
      const name = f.dataset.title;
      bar.append(h('div', { class: 'ac-code__label' },
        h('span', { class: 'ac-code__fileicon', html: name ? icons.file : icons.terminal }),
        h('span', { class: 'ac-code__name', html: name ? escapeHtml(name) : labelHtml(0) }),
        name && !custom[0] ? h('span', { class: 'ac-code__lang' }, langName(f.dataset.lang)) : null));
    }

    const wrapBtn = h('button', {
      type: 'button', class: 'ac-btn ac-btn--icon ac-btn--sm ac-code__wrap', 'aria-pressed': 'false',
      'aria-label': '長行自動換行', title: '長行自動換行', html: WRAP_ICON,
    });
    // 溢出提示：每個程式碼區塊的 <pre> 左右緣；換行偏好與一般程式碼區塊共用（ac:wrap:code）
    const hints = figs.map((f) => f.querySelector('pre')).filter(Boolean).map((pre) => overflowHint(pre));
    const updateHints = () => hints.forEach((c) => c.update());
    this._acHints = updateHints;
    const setWrap = (on) => {
      frame.classList.toggle('is-wrap', on);
      wrapBtn.setAttribute('aria-pressed', String(on));
      updateHints();
    };
    wrapBtn.addEventListener('click', () => {
      const on = !frame.classList.contains('is-wrap');
      setWrap(on);
      setWrapPref('code', on, this);
    });
    setWrap(getWrapPref('code') ?? boolAttr(this, 'wrap'));
    this.onDispose(onWrapPref('code', setWrap, this));
    const copy = copyButton(() => codeTextOf(figs[current]), { label: '複製程式碼', className: 'ac-btn--sm', text: true });
    bar.append(h('div', { class: 'ac-code__actions' }, wrapBtn, copy));

    figs[0].before(frame);
    frame.append(bar, ...figs);
    setupAnnotations(this, frame, figs);
    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(() => requestAnimationFrame(updateHints));
      ro.observe(frame);
      this.onDispose(() => ro.disconnect());
    }
    requestAnimationFrame(() => {
      updateHints();
      for (const h of hints) if (h.box.querySelector('.highlighted-word')) revealFocus(h.box.querySelector('pre'), '.highlighted-word');
    });

    if (tablist) {
      let start = 0;
      if (group) {
        const saved = getJSON(`code-group:${group}`);
        const k = saved ? keys.indexOf(String(saved).toLowerCase()) : -1;
        if (k >= 0) start = k;
        this.listen(document, 'ac:code-group', (e) => {
          if (e.detail?.group !== group || e.detail.source === this) return;
          const j = keys.indexOf(e.detail.key);
          if (j >= 0) tablist.select(j, { silent: true });
          if (j >= 0) current = j;
        });
      }
      tablist.select(start, { silent: true });
      current = start;
    }
  }

  /** 同 group 的其他 ac-code 一起切換；保持被點的分頁在畫面上的位置不跳動 */
  syncGroup(key, tabEl) {
    const group = this.getAttribute('group');
    setJSON(`code-group:${group}`, key);
    const before = tabEl.getBoundingClientRect().top;
    document.dispatchEvent(new CustomEvent('ac:code-group', { detail: { group, key, source: this } }));
    const after = tabEl.getBoundingClientRect().top;
    if (Math.abs(after - before) > 1) window.scrollBy(0, after - before);
  }
}
define('ac-code', AcCode);
