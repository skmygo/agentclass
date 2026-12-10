// <ac-terminal src="./runs/x.json" speed="1" autoplay step="1-3" rows="16" title="…">：實跑紀錄的終端機回放。
// 逐字打出指令，再依 chunks 的節奏（過長停頓壓縮到 1.2 秒）出現輸出；每一步的 note 顯示在終端機下方。
import { AcElement, define, h, uid, numAttr, boolAttr, ansiToHtml, inlineMd, inlineText, prefersReducedMotion, icons, escapeHtml } from '../lib/index.js';
import { selectSteps, statusHtml, stepFailed, parseFocus, outputHtml } from '../run/shared.js';
import { revealFocus } from '../lib/wide.js';
import { runHeadHtml, wireRunFrame } from '../run/element.js';
import './style.css';

const SPEEDS = [0.5, 1, 2, 4];
const CHAR_MS = 35;          // 打字速度（1× 時每字毫秒）
const MAX_TYPE_MS = 2800;    // 很長的指令整行最多打這麼久
const MAX_GAP_MS = 1200;     // 輸出之間的停頓上限
const BETWEEN_STEPS_MS = 750;
const LIST_ICON = '<svg class="ac-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/></svg>';

/** 一步的回放事件：{d: 距上一事件毫秒(1×), t: 'char'|'enter'|'out'|'end', s} */
function buildEvents(step) {
  const ev = [];
  const cmd = String(step.cmd ?? '');
  const per = Math.min(CHAR_MS, MAX_TYPE_MS / Math.max(1, cmd.length));
  ev.push({ d: 320, t: 'char', s: cmd[0] ?? '' });
  for (const ch of Array.from(cmd).slice(1)) ev.push({ d: per * (0.6 + Math.random() * 0.8), t: 'char', s: ch });
  ev.push({ d: 280, t: 'enter' });
  const out = String(step.output ?? '');
  const chunks = Array.isArray(step.chunks) && step.chunks.length ? step.chunks : null;
  if (chunks) {
    let prev = 0;
    // 片段太多時合併，避免上千個計時器
    const stride = Math.ceil(chunks.length / 400);
    for (let i = 0; i < chunks.length; i += stride) {
      const group = chunks.slice(i, i + stride);
      const t = Number(group[0][0]) || 0;
      ev.push({ d: Math.min(MAX_GAP_MS, Math.max(0, t - prev)), t: 'out', s: group.map((c) => c[1]).join('') });
      prev = Number(group[group.length - 1][0]) || t;
    }
  } else if (out) {
    const lines = out.match(/[^\n]*\n|[^\n]+$/g) || [];
    const per = Math.max(12, Math.min(90, (Number(step.duration_ms) || 300) / Math.max(1, lines.length)));
    const stride = Math.ceil(lines.length / 300);
    for (let i = 0; i < lines.length; i += stride) ev.push({ d: i === 0 ? Math.min(MAX_GAP_MS, 120) : per, t: 'out', s: lines.slice(i, i + stride).join('') });
  }
  ev.push({ d: 160, t: 'end' });
  return ev;
}

class AcTerminal extends AcElement {
  async setup() {
    const run = await this.readJSON();
    if (!run || !Array.isArray(run.steps)) throw new Error('實跑紀錄格式不對：缺少 steps 陣列');
    const title = this.getAttribute('title') || run.title || '終端機回放';
    if (this.hasAttribute('title')) { this.dataset.title = title; this.removeAttribute('title'); }
    const picked = selectSteps(run, this.getAttribute('step'));
    this.focus = parseFocus(this.getAttribute('focus')).items;
    this.steps = picked.map((p) => p.step);
    this.events = this.steps.map(buildEvents);
    this.n = this.steps.length;
    const sp = numAttr(this, 'speed', 1);
    this.speed = SPEEDS.reduce((a, b) => (Math.abs(b - sp) < Math.abs(a - sp) ? b : a), 1);
    this.reduced = prefersReducedMotion();
    this.cur = 0;
    this.pos = 0;
    this.started = false;
    this.playing = false;
    this.stick = true;
    this.blocks = [];
    const rows = Math.max(4, Math.min(60, Math.round(numAttr(this, 'rows', 16))));
    const hasNotes = this.steps.some((s) => s.note);

    // ---- 介面 ----
    const frame = h('div', { class: 'ac-run__frame ac-term', role: 'group', 'aria-label': `終端機回放：${inlineText(title)}` });
    frame.innerHTML = runHeadHtml(run, title, uid('ac-term-env'));
    this.log = h('div', { class: 'ac-term__log' });
    this.startBtn = h('button', { type: 'button', class: 'ac-term__start', onclick: () => this.play() },
      h('span', { class: 'ac-term__starticon', html: icons.play }),
      h('span', { class: 'ac-term__starttext' }, '開始回放', h('small', {}, `${this.n} 個步驟 · 空白鍵播放／暫停`)));
    this.screen = h('div', {
      class: 'ac-term__screen', tabindex: '0', role: 'log', 'aria-live': 'off',
      'aria-label': '終端機畫面（空白鍵播放／暫停，← → 切換步驟）', style: { '--ac-term-rows': rows },
    }, this.log, this.startBtn);
    this.listen(this.screen, 'scroll', () => {
      const s = this.screen;
      this.stick = s.scrollHeight - s.scrollTop - s.clientHeight < 28;
    });
    this.noteText = h('div', { class: 'ac-term__notetext' });
    this.noteStatus = h('div', { class: 'ac-term__status' });
    this.noteBar = h('div', { class: `ac-term__note${hasNotes ? '' : ' is-compact'}`, 'aria-live': 'polite' },
      h('span', { class: 'ac-term__stepno' }), this.noteText, this.noteStatus);

    const btn = (icon, label, fn, cls = '') => h('button', {
      type: 'button', class: `ac-term__btn ${cls}`.trim(), 'aria-label': label, title: label, html: icon, onclick: fn,
    });
    this.playBtn = btn(icons.play, '播放', () => this.toggle(), 'ac-term__btn--play');
    this.prevBtn = btn(icons.stepBack, '上一步', () => this.prev());
    this.nextBtn = btn(icons.stepForward, '下一步（直接完成這一步）', () => this.next());
    this.restartBtn = btn(icons.restart, '重來', () => this.restart());
    this.progressText = h('span', { class: 'ac-term__progress' });
    this.segs = this.steps.map(() => h('span', { class: 'ac-term__seg' }, h('span', { class: 'ac-term__segfill' })));
    const bar = h('div', { class: 'ac-term__bar', 'aria-hidden': 'true' }, this.segs);
    this.speedBtns = SPEEDS.map((v) => h('button', {
      type: 'button', 'aria-pressed': String(v === this.speed), 'aria-label': `速度 ${v} 倍`,
      onclick: () => this.setSpeed(v),
    }, `${v}×`));
    const speedSeg = h('div', { class: 'ac-seg ac-term__speed', role: 'group', 'aria-label': '播放速度' }, this.speedBtns);
    const listId = uid('ac-term-list');
    this.listBtn = h('button', {
      type: 'button', class: 'ac-term__btn ac-term__listbtn', 'aria-expanded': 'false', 'aria-controls': listId,
      onclick: () => this.toggleList(),
    }, h('span', { html: LIST_ICON }), h('span', {}, '步驟'));
    this.listItems = this.steps.map((s, i) => h('li', {},
      h('button', { type: 'button', class: 'ac-term__item', onclick: () => { this.jumpTo(i); this.toggleList(false); this.screen.focus(); } },
        h('span', { class: 'ac-term__itemno' }, String(i + 1)),
        h('code', { class: 'ac-term__itemcmd' }, s.cmd),
        h('span', { class: 'ac-term__itemstate', 'aria-hidden': 'true' }))));
    this.list = h('ol', { class: 'ac-term__list', id: listId, hidden: true, 'aria-label': '步驟清單' }, this.listItems);
    const controls = h('div', { class: 'ac-term__controls' },
      h('div', { class: 'ac-term__transport' }, this.playBtn, this.prevBtn, this.nextBtn, this.restartBtn, this.progressText),
      h('div', { class: 'ac-term__options' }, speedSeg, this.listBtn));
    frame.append(this.screen, this.noteBar, bar, controls, this.list);
    this.frame = frame;

    // 鍵盤：元件內有焦點時 空白鍵＝播放/暫停、←/→＝上一步/下一步
    // （掛在 frame 上：全螢幕檢視時 frame 會移進 <dialog>）
    this.listen(frame, 'keydown', (e) => {
      const t = e.target;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (t.closest('input, select, textarea, [contenteditable]')) return;
      if (e.key === ' ' || e.key === 'Spacebar') {
        if (t.tagName === 'BUTTON' && t !== this.playBtn) return; // 讓按鈕自己處理空白鍵
        if (t === this.playBtn) return;
        e.preventDefault(); this.toggle();
      } else if (e.key === 'ArrowRight') { e.preventDefault(); this.next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); this.prev(); }
      else if (e.key === 'Escape' && !this.list.hidden) { e.preventDefault(); this.toggleList(false); this.listBtn.focus(); }
    });

    this.hideFallback();
    this.append(frame);
    this.wide = wireRunFrame(frame, [], { host: this, label: inlineText(title) });
    this.reset();

    if (boolAttr(this, 'autoplay') && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((en) => en.isIntersecting)) { io.disconnect(); if (!this.started) this.play(); }
      }, { threshold: 0.35 });
      io.observe(this.screen);
      this.onDispose(() => io.disconnect());
    }
  }

  teardown() { clearTimeout(this.timer); this.playing = false; }

  // ---- 畫面 ----
  blockFor(i) {
    if (this.blocks[i]) return this.blocks[i];
    const s = this.steps[i];
    const typed = h('span', { class: 'ac-term__typed' });
    const cursor = h('span', { class: 'ac-term__cursor', 'aria-hidden': 'true' });
    const line = h('div', { class: 'ac-term__cmdline' },
      s.cwd ? h('span', { class: 'ac-run__cwd' }, s.cwd) : null,
      h('span', { class: 'ac-run__prompt', 'aria-hidden': 'true' }, '$'),
      h('span', { class: 'ac-term__cmd' }, typed, cursor));
    const out = h('pre', { class: 'ac-term__out', hidden: true }, h('code'));
    const el = h('div', { class: 'ac-term__block' }, line, out);
    this.log.append(el);
    const b = { el, typed, cursor, out, code: out.firstChild, acc: '' };
    this.blocks[i] = b;
    return b;
  }

  apply(i, ev) {
    const b = this.blockFor(i);
    if (ev.t === 'char') b.typed.textContent += ev.s;
    else if (ev.t === 'enter') { b.cursor.remove(); if (this.steps[i].output) b.out.hidden = false; }
    else if (ev.t === 'out') { b.acc += ev.s; this.paint(b); }
    else if (ev.t === 'end') {
      b.el.classList.add('is-done');
      if (stepFailed(this.steps[i])) b.el.classList.add('is-fail');
      this.revealBlock(b);
    }
  }

  /** 把累積的輸出畫進區塊（ANSI 上色＋重點標記），並更新寬輸出提示 */
  paint(b) {
    if (this.focus.length) {
      const { html, firstLine } = outputHtml(b.acc, this.focus);
      b.code.innerHTML = html;
      b.out.classList.toggle('has-focus', firstLine >= 0);
    } else {
      b.code.innerHTML = ansiToHtml(b.acc.replace(/\n$/, ''));
    }
    if (!b.out.hidden) this.wide?.refresh(b.out);
  }

  /** 一步完成時：第一個重點橫向捲進可視範圍 */
  revealBlock(b) {
    if (!b.out.hidden && b.out.classList.contains('has-focus')) revealFocus(b.out);
    this.wide?.refresh(b.out);
  }

  /** 把第 i 步直接畫成完成狀態 */
  complete(i) {
    const evs = this.events[i];
    const start = i === this.cur ? this.pos : 0;
    const b = this.blockFor(i);
    if (start === 0) b.typed.textContent = '';
    for (let k = start; k < evs.length; k++) {
      if (evs[k].t === 'out') { b.acc += evs[k].s; continue; }
      this.apply(i, evs[k]);
    }
    this.paint(b);
    this.revealBlock(b);
    if (i === this.cur) this.pos = evs.length;
  }

  scrollDown() { if (this.stick) this.screen.scrollTop = this.screen.scrollHeight; }

  isDone(i = this.cur) { return i === this.cur ? this.pos >= this.events[i].length : i < this.cur; }

  update() {
    const i = this.cur;
    const s = this.steps[i];
    const done = this.isDone();
    const atEnd = i === this.n - 1 && done;
    this.playBtn.innerHTML = this.playing ? icons.pause : (atEnd ? icons.restart : icons.play);
    const pl = this.playing ? '暫停' : atEnd ? '從頭重播' : '播放';
    this.playBtn.setAttribute('aria-label', pl);
    this.playBtn.title = pl;
    this.playBtn.classList.toggle('is-playing', this.playing);
    this.prevBtn.disabled = i === 0 && this.pos === 0;
    this.nextBtn.disabled = atEnd;
    if ((this.prevBtn.disabled && document.activeElement === this.prevBtn)
      || (this.nextBtn.disabled && document.activeElement === this.nextBtn)) this.screen.focus({ preventScroll: true });
    this.progressText.textContent = `第 ${i + 1}／${this.n} 步`;
    this.startBtn.hidden = this.started;
    this.screen.classList.toggle('is-idle', !this.started);
    this.noteBar.querySelector('.ac-term__stepno').textContent = `${i + 1}`;
    this.noteText.innerHTML = s.note ? inlineMd(s.note) : `<code>${escapeHtml(s.cmd)}</code>`;
    this.noteStatus.innerHTML = done
      ? statusHtml(s)
      : (this.playing && this.pos > 0 ? '<span class="ac-term__running">執行中…</span>' : '');
    this.segs.forEach((seg, k) => {
      const f = k < i ? 1 : k > i ? 0 : this.pos / this.events[i].length;
      seg.firstChild.style.transform = `scaleX(${f})`;
    });
    this.listItems.forEach((li, k) => {
      const b = li.firstChild;
      if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      b.classList.toggle('is-done', this.isDone(k) && (k < i || done));
      b.lastChild.innerHTML = (k < i || (k === i && done)) ? icons.check : '';
    });
  }

  // ---- 播放引擎 ----
  tick() {
    clearTimeout(this.timer);
    if (!this.playing) return;
    const evs = this.events[this.cur];
    if (this.pos >= evs.length) {
      if (this.cur >= this.n - 1) { this.playing = false; this.update(); return; }
      this.timer = setTimeout(() => {
        this.cur += 1; this.pos = 0; this.blockFor(this.cur); this.scrollDown(); this.update(); this.tick();
      }, (this.reduced ? 1600 : BETWEEN_STEPS_MS) / this.speed);
      return;
    }
    if (this.reduced) { this.complete(this.cur); this.scrollDown(); this.update(); this.tick(); return; }
    this.timer = setTimeout(() => {
      // 同一刻（< 4ms）的事件一起套用
      let k = this.pos;
      do { this.apply(this.cur, evs[k]); k += 1; } while (k < evs.length && evs[k].d / this.speed < 4);
      this.pos = k;
      this.scrollDown();
      this.update();
      this.tick();
    }, evs[this.pos].d / this.speed);
  }

  play() {
    if (this.cur === this.n - 1 && this.isDone()) this.reset();
    this.started = true;
    this.playing = true;
    this.blockFor(this.cur);
    this.update();
    this.tick();
  }

  pause() { this.playing = false; clearTimeout(this.timer); this.update(); }
  toggle() { if (this.playing) this.pause(); else this.play(); }

  reset() {
    clearTimeout(this.timer);
    this.playing = false;
    this.log.textContent = '';
    this.blocks = [];
    this.cur = 0; this.pos = 0;
    this.stick = true;
    this.update();
  }

  /** 前 k 步完成、停在第 k 步（currentDone＝第 k 步也完成） */
  renderAt(k, currentDone) {
    const wasPlaying = this.playing;
    this.reset();
    this.started = true;
    for (let i = 0; i < k; i++) { this.cur = i; this.pos = 0; this.complete(i); }
    this.cur = k; this.pos = 0;
    this.blockFor(k);
    if (currentDone) this.complete(k);
    this.stick = true;
    this.scrollDown();
    return wasPlaying;
  }

  next() {
    this.pause();
    this.started = true;
    if (!this.isDone()) this.complete(this.cur);
    else if (this.cur < this.n - 1) { this.cur += 1; this.pos = 0; this.complete(this.cur); }
    this.stick = true;
    this.scrollDown();
    this.update();
  }

  prev() {
    this.pause();
    if (this.cur === 0) { this.reset(); this.started = true; this.blockFor(0); this.update(); return; }
    this.renderAt(this.cur - 1, true);
    this.update();
  }

  jumpTo(i) {
    const wasPlaying = this.renderAt(i, false);
    if (wasPlaying) this.play(); else this.update();
  }

  restart() { this.reset(); this.play(); }

  setSpeed(v) {
    this.speed = v;
    this.speedBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(SPEEDS[i] === v)));
    if (this.playing) this.tick();
  }

  toggleList(force) {
    const open = force ?? this.list.hidden;
    this.list.hidden = !open;
    this.listBtn.setAttribute('aria-expanded', String(open));
    if (open) this.list.querySelector('[aria-current]')?.focus();
  }
}
define('ac-terminal', AcTerminal);
