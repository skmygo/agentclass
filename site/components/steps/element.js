// <ac-steps>：一次顯示一個步驟；共用程式碼亮起該步驟的行，旁邊列出變數（與上一步不同的會標出來）。
// 鍵盤：元件內 ←/→ 上一步／下一步，Home／End 跳到頭尾。
import { AcElement, AcPassive, define, h, icons, parseLineRanges, inlineMd, inlineText } from '../lib/index.js';
import { watchOverflow } from '../lib/wide.js';
import './style.css';

function parseVars(spec) {
  const out = [];
  for (const part of String(spec || '').split(';')) {
    const s = part.trim();
    if (!s) continue;
    const i = s.indexOf('=');
    out.push(i <= 0 ? [s, ''] : [s.slice(0, i).trim(), s.slice(i + 1).trim()]);
  }
  return out;
}

/** 讀出 <ac-step> 的 title 並移到 data-title（避免滑鼠移過步驟內容時跳出含 ` 記號的原生提示） */
function takeTitle(el) {
  const t = el.getAttribute('title');
  if (t != null) { el.dataset.title = t; el.removeAttribute('title'); }
  return t ?? el.dataset.title ?? '';
}

class AcSteps extends AcElement {
  setup() {
    const steps = [...this.querySelectorAll(':scope > ac-step')];
    if (!steps.length) throw new Error('<ac-steps> 裡沒有 <ac-step>');
    const code = this.querySelector(':scope > figure.ac-codeblock');
    const staticTitle = this.querySelector(':scope > .ac-steps__static-title');
    const title = this.getAttribute('title');

    this.lines = code ? [...code.querySelectorAll('.line')] : [];
    this.steps = steps.map((el, i) => ({
      el,
      title: takeTitle(el) || `步驟 ${i + 1}`,
      lines: parseLineRanges(el.getAttribute('lines')),
      vars: parseVars(el.getAttribute('vars')),
    }));

    // 版面
    const count = h('span', { class: 'ac-steps__count', 'aria-live': 'polite' });
    const head = h('div', { class: 'ac-steps__head' },
      h('span', { class: 'ac-steps__badge' }, '逐步'),
      h('span', { class: 'ac-steps__title', html: title ? inlineMd(title) : '逐步圖解' }),
      count);
    const dots = h('ol', { class: 'ac-steps__dots', 'aria-label': '步驟' });
    this.dotBtns = this.steps.map((s, i) => {
      const b = h('button', { type: 'button', class: 'ac-steps__dot', 'aria-label': `第 ${i + 1} 步：${inlineText(s.title)}` }, String(i + 1));
      dots.append(h('li', {}, b));
      return b;
    });
    const stepTitle = h('p', { class: 'ac-steps__step-title' });
    const vars = h('dl', { class: 'ac-steps__vars' });
    const panel = h('div', { class: 'ac-steps__panel' }, stepTitle, vars);
    for (const s of this.steps) { s.el.classList.add('ac-steps__body'); panel.append(s.el); }
    const prev = h('button', { type: 'button', class: 'ac-btn ac-steps__prev', 'aria-label': '上一步' }, h('span', { html: icons.prev }), '上一步');
    const next = h('button', { type: 'button', class: 'ac-btn ac-btn--primary ac-steps__next', 'aria-label': '下一步' }, '下一步', h('span', { html: icons.next }));
    const progress = h('div', { class: 'ac-steps__progress', 'aria-hidden': 'true' }, h('span'));
    const ctrl = h('div', { class: 'ac-steps__ctrl' }, prev, progress, next);
    const side = h('div', { class: 'ac-steps__side' }, dots, panel);
    const grid = h('div', { class: `ac-steps__grid${code ? '' : ' is-no-code'}` });
    if (code) {
      code.setAttribute('data-ac-enhanced', '');
      grid.append(h('div', { class: 'ac-steps__code' }, code));
    }
    grid.append(side);
    const frame = h('div', { class: 'ac-steps__frame', tabindex: '-1' }, head, grid, ctrl);
    staticTitle?.remove();
    this.append(frame);
    // 程式碼區塊的橫向溢出提示：不依賴 enhanceCodeblocks 先執行（上面已標成 data-ac-enhanced）
    const pre = code?.querySelector('pre');
    if (pre) watchOverflow(pre, this);
    Object.assign(this, { count, stepTitle, varsEl: vars, prev, next, progressBar: progress.firstChild, codeEl: code });

    // 事件
    this.dotBtns.forEach((b, i) => this.listen(b, 'click', () => this.go(i)));
    this.listen(prev, 'click', () => this.go(this.index - 1));
    this.listen(next, 'click', () => this.go(this.index + 1));
    this.listen(this, 'keydown', (e) => {
      if (e.target.closest('input, textarea, select, [contenteditable]') || e.altKey || e.ctrlKey || e.metaKey) return;
      let n = null;
      if (e.key === 'ArrowRight') n = this.index + 1;
      else if (e.key === 'ArrowLeft') n = this.index - 1;
      else if (e.key === 'Home') n = 0;
      else if (e.key === 'End') n = this.steps.length - 1;
      if (n == null) return;
      e.preventDefault();
      this.go(n);
    });
    this.go(0, { initial: true });
  }

  go(i, { initial = false } = {}) {
    const n = this.steps.length;
    if (i < 0 || i >= n) return;
    this.index = i;
    const s = this.steps[i];
    const before = i > 0 ? new Map(this.steps[i - 1].vars) : null;

    this.steps.forEach((x, j) => { x.el.hidden = j !== i; });
    this.dotBtns.forEach((b, j) => {
      b.classList.toggle('is-current', j === i);
      b.classList.toggle('is-past', j < i);
      if (j === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    this.count.textContent = `第 ${i + 1}／${n} 步`;
    this.stepTitle.innerHTML = `<span class="ac-steps__num">${i + 1}</span>${inlineMd(s.title)}`;
    this.prev.disabled = i === 0;
    this.next.disabled = i === n - 1;
    this.progressBar.style.width = `${((i + 1) / n) * 100}%`;

    // 變數表
    this.varsEl.innerHTML = '';
    this.varsEl.hidden = !s.vars.length;
    for (const [k, v] of s.vars) {
      const changed = before && before.get(k) !== v;
      const item = h('div', { class: `ac-steps__var${changed ? ' is-changed' : ''}` },
        h('dt', {}, k), h('dd', {}, v || '—'));
      if (changed) item.title = before.has(k) ? `上一步是 ${before.get(k)}` : '這一步新出現';
      this.varsEl.append(item);
    }

    // 程式碼亮行
    if (this.codeEl) {
      const any = s.lines.size > 0;
      this.codeEl.classList.toggle('has-step-lines', any);
      this.lines.forEach((el, j) => el.classList.toggle('is-step-line', s.lines.has(j + 1)));
      const first = this.lines.find((_, j) => s.lines.has(j + 1));
      const pre = this.codeEl.querySelector('pre');
      if (first && pre && pre.scrollHeight > pre.clientHeight) {
        const top = first.offsetTop - pre.clientHeight / 3;
        pre.scrollTo({ top: Math.max(0, top), behavior: initial ? 'auto' : 'smooth' });
      }
    }
  }
}

define('ac-steps', AcSteps);
define('ac-step', AcPassive);
