// <ac-run src="./runs/x.json" step="1,3-4" max-lines="20" title="…">：真機實跑紀錄（終端機樣式、靜態）。
import { AcElement, define, h, uid, numAttr, copyButton, icons, inlineMd, inlineText } from '../lib/index.js';
import { setupWideFrame, revealFocus } from '../lib/wide.js';
import { envSummary, envDlHtml, selectSteps, stepHtml, parseFocus } from './shared.js';
import './style.css';

/**
 * 在 frame 內接上：環境徽章展開、指令複製、長輸出展開／收合、寬輸出（溢出提示、換行、全螢幕）、重點捲進可視範圍。
 * opts.host：元件本身（卸載時清掉事件）；opts.label：全螢幕檢視的名稱。回傳 setupWideFrame 的控制物件。
 */
export function wireRunFrame(frame, steps, { host = null, label = '實跑紀錄' } = {}) {
  const envBtn = frame.querySelector('.ac-run__envbtn');
  const envDl = frame.querySelector(':scope > .ac-run__env');
  if (envBtn && envDl) {
    envBtn.addEventListener('click', () => {
      const open = envBtn.getAttribute('aria-expanded') !== 'true';
      envBtn.setAttribute('aria-expanded', String(open));
      envDl.hidden = !open;
    });
  }
  frame.querySelectorAll('.ac-run__step').forEach((li, i) => {
    const cmd = steps[i]?.cmd ?? '';
    li.querySelector('.ac-run__cmdline')?.append(copyButton(() => cmd, { label: '複製指令', className: 'ac-run__copy' }));
    const btn = li.querySelector('.ac-run__expand');
    const pre = li.querySelector('.ac-run__out');
    if (btn && pre) {
      const label = btn.querySelector('span');
      const total = btn.dataset.lines;
      btn.addEventListener('click', () => {
        const open = btn.getAttribute('aria-expanded') !== 'true';
        btn.setAttribute('aria-expanded', String(open));
        pre.classList.toggle('is-clamped', !open);
        label.textContent = open ? '收合輸出' : `展開全部 ${total} 行`;
        if (!open) {
          const r = li.getBoundingClientRect();
          if (r.top < 0) li.scrollIntoView({ block: 'start' });
        }
      });
    }
  });
  const head = frame.querySelector(':scope > .ac-run__head');
  const tools = h('div', { class: 'ac-run__tools' });
  head?.append(tools);
  const wide = setupWideFrame(frame, tools, { pres: () => frame.querySelectorAll('.ac-run__out, .ac-term__out'), host, label });
  // 重點：第一次排版完成（元素可見、有寬度）時把每段輸出的第一個重點橫向捲進來
  const outs = Array.from(frame.querySelectorAll('.ac-run__out.has-focus'));
  if (outs.length) {
    const tryReveal = () => {
      if (frame.isConnected && outs[0].clientWidth) { outs.forEach((pre) => revealFocus(pre)); return true; }
      return false;
    };
    if (!tryReveal()) {
      if ('ResizeObserver' in window) {
        const ro = new ResizeObserver(() => { if (tryReveal()) ro.disconnect(); });
        ro.observe(frame);
      } else requestAnimationFrame(() => tryReveal());
    }
  }
  return wide;
}

/** 標頭（印章＋標題＋環境徽章）與環境明細的 HTML；標題支援行內 Markdown（plain: true 時當純文字） */
export function runHeadHtml(run, title, envId, { plain = false } = {}) {
  const sum = envSummary(run);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return `<div class="ac-run__head"><span class="ac-run__stamp">實跑</span><span class="ac-run__title">${plain ? esc(title) : inlineMd(title)}</span>`
    + (sum.length ? `<button type="button" class="ac-run__envbtn" aria-expanded="false" aria-controls="${envId}" title="實跑環境（點開看完整資訊）"><span class="ac-run__envtext">${sum.map((s, i) => `${i ? '<span class="ac-run__sep" aria-hidden="true">·</span>' : ''}<span class="ac-run__envpart">${esc(s)}</span>`).join('')}</span>${icons.chevronDown}</button>` : '')
    + `</div><dl class="ac-run__env" id="${envId}" hidden>${envDlHtml(run)}</dl>`;
}

class AcRun extends AcElement {
  async setup() {
    const run = await this.readJSON();
    if (!run || !Array.isArray(run.steps)) throw new Error('實跑紀錄格式不對：缺少 steps 陣列');
    const title = this.getAttribute('title') || run.title || '實跑紀錄';
    if (this.hasAttribute('title')) { this.dataset.title = title; this.removeAttribute('title'); }
    const maxLines = Math.max(0, Math.floor(numAttr(this, 'max-lines', 20)));
    const picked = selectSteps(run, this.getAttribute('step'));
    const focus = parseFocus(this.getAttribute('focus')).items;
    const frame = h('div', { class: 'ac-run__frame', role: 'group', 'aria-label': `實跑紀錄：${inlineText(title)}` });
    frame.innerHTML = runHeadHtml(run, title, uid('ac-run-env'))
      + `<ol class="ac-run__steps">${picked.map(({ step, n }) => stepHtml(step, { maxLines, interactive: true, n, focus })).join('')}</ol>`;
    this.hideFallback();
    this.append(frame);
    wireRunFrame(frame, picked.map((p) => p.step), { host: this, label: inlineText(title) });
  }
}
define('ac-run', AcRun);
