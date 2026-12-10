// ac-flow：時序／流程圖（TCP 三向交握、HTTP 請求生命週期、DNS 解析…）。
// 每個角色一條生命線，每則訊息一列；可逐步播放（封包點沿線移動）、點訊息跳到那一步。
import {
  AcElement, define, h, icons, inlineMd, numAttr, boolAttr, prefersReducedMotion, onThemeChange, cssVar,
} from '../lib/index.js';
import { layoutFlow, plainText, KIND_LABELS } from './layout.js';
import './style.css';

const SVGNS = 'http://www.w3.org/2000/svg';
const MIN_SCALE = 0.9;

function s(tag, attrs = {}, ...children) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'text') el.textContent = v;
    else el.setAttribute(k, String(v));
  }
  for (const c of children.flat()) if (c) el.append(c);
  return el;
}

let measureCtx = null;
function makeMeasure(fontFamily) {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
  return (text, size, weight = 400) => {
    measureCtx.font = `${weight} ${size}px ${fontFamily || 'sans-serif'}`;
    return measureCtx.measureText(String(text)).width;
  };
}

const r1 = (n) => Math.round(n * 10) / 10;

class AcFlow extends AcElement {
  async setup() {
    const data = await this.readJSON();
    if (!data || !Array.isArray(data.actors) || !data.actors.length) throw new Error('流程資料缺少 actors');
    if (!Array.isArray(data.messages) || !data.messages.length) throw new Error('流程資料缺少 messages');
    const known = new Set(data.actors.map((a) => a.id));
    for (const m of data.messages) {
      if (!known.has(m.from)) throw new Error(`訊息的 from「${m.from}」不是已定義的角色`);
      if (m.to != null && !known.has(m.to)) throw new Error(`訊息的 to「${m.to}」不是已定義的角色`);
    }
    this.data = data;
    this.actorName = new Map(data.actors.map((a) => [a.id, a.label || a.id]));
    this.step = -1;
    this.playing = false;
    this.interval = Math.max(800, numAttr(this, 'interval', 2600));
    // title 屬性改存 data-title，避免滑過整個元件時跳出瀏覽器原生提示
    if (this.hasAttribute('title')) {
      this.dataset.title = this.getAttribute('title');
      this.removeAttribute('title');
    }
    const title = this.dataset.title || data.title || '';
    const n = data.messages.length;

    this.canvas = h('div', {
      class: 'ac-flow__canvas', tabindex: '0', role: 'group',
      'aria-label': `時序圖${title ? `：${title}` : ''}（←／→ 切換步驟，空白鍵播放）`,
    });
    this.note = h('div', { class: 'ac-flow__note', 'aria-live': 'polite' });
    this.btnPrev = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--icon', 'aria-label': '上一步', title: '上一步', html: icons.prev, onclick: () => { this.stop(); this.go(this.step - 1); } });
    this.btnPlay = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-flow__play', onclick: () => this.togglePlay() });
    this.btnNext = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--icon', 'aria-label': '下一步', title: '下一步', html: icons.next, onclick: () => { this.stop(); this.go(this.step + 1); } });
    this.btnRestart = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--icon', 'aria-label': '重來', title: '重來', html: icons.restart, onclick: () => { this.stop(); this.go(-1); } });
    this.counter = h('span', { class: 'ac-flow__count', 'aria-live': 'polite' });

    const panel = h('div', { class: 'ac-panel ac-flow' });
    if (title) panel.append(h('div', { class: 'ac-panel__head' }, h('span', { class: 'ac-panel__title', html: inlineMd(title) }), h('span', { class: 'ac-flow__meta' }, `${data.actors.length} 個角色・${n} 則訊息`)));
    this.scrollHint = h('div', { class: 'ac-flow__scrollhint', hidden: true }, '圖比畫面寬，可左右捲動看完整內容');
    panel.append(this.canvas, this.scrollHint, this.note, h('div', { class: 'ac-flow__bar' }, this.btnPrev, this.btnPlay, this.btnNext, this.btnRestart, this.counter));

    this.hideFallback();
    this.append(panel);
    this.measure = makeMeasure(cssVar('--ac-font-sans', this));
    this.lay = layoutFlow(data, this.measure);
    this.draw();
    this.fit();
    this.update();

    let raf = 0;
    const ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => this.fit()); });
    ro.observe(this.canvas);
    this.onDispose(() => { ro.disconnect(); cancelAnimationFrame(raf); });
    this.onDispose(onThemeChange(() => { this.draw(); this.fit(); this.update(); }));
    this.listen(this, 'keydown', (e) => this.onKey(e));

    if (boolAttr(this, 'autoplay') && !prefersReducedMotion() && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((en) => en.isIntersecting)) { io.disconnect(); if (this.step < 0) this.play(); }
      }, { threshold: 0.5 });
      io.observe(this);
      this.onDispose(() => io.disconnect());
    }
  }

  teardown() {
    clearTimeout(this.timer);
    this.playing = false;
    this.anim?.cancel();
  }

  /** 縮放：最多縮到 90%，再窄就在元件內部橫向捲動 */
  fit() {
    const cw = Math.max(0, this.canvas.clientWidth - 24);
    const { width: W, height: H } = this.lay;
    const scale = !cw || W <= cw ? 1 : Math.max(cw / W, MIN_SCALE);
    this.scale = scale;
    this.svg.setAttribute('width', r1(W * scale));
    this.svg.setAttribute('height', r1(H * scale));
    this.scrollHint.hidden = !(W * scale > cw + 1);
  }

  draw() {
    const L = this.lay;
    const svg = s('svg', { class: 'ac-flow__svg', viewBox: `0 0 ${r1(L.width)} ${r1(L.height)}`, role: 'img', 'aria-label': this.ariaSummary() });
    const gLife = s('g', { class: 'ac-flow__lifelines' });
    const gActors = s('g', { class: 'ac-flow__actors' });
    for (const a of L.actors) {
      gLife.append(s('line', { class: 'ac-flow__lifeline', x1: r1(a.x), y1: r1(L.actorH), x2: r1(a.x), y2: r1(L.height - 2) }));
      const g = s('g', { class: 'ac-flow__actor', transform: `translate(${r1(a.x - a.w / 2)},0)` });
      g.append(s('rect', { width: r1(a.w), height: L.actorH, rx: 7 }));
      g.append(s('text', { x: r1(a.w / 2), y: r1(L.actorH / 2 + 0.5), 'text-anchor': 'middle', 'dominant-baseline': 'middle', text: a.label }));
      gActors.append(g);
    }
    const gMsgs = s('g', { class: 'ac-flow__msgs' });
    this.rows = [];
    L.messages.forEach((m, i) => {
      const g = s('g', { class: `ac-flow__msg is-${m.kind}`, 'data-i': i });
      g.append(s('rect', { class: 'ac-flow__hit', x: 0, y: r1(m.top), width: r1(L.width), height: r1(m.bottom - m.top) }));
      g.append(s('rect', { class: 'ac-flow__band', x: 2, y: r1(m.top + 2), width: r1(L.width - 4), height: r1(m.bottom - m.top - 4), rx: 6 }));
      // 步驟編號
      g.append(s('circle', { class: 'ac-flow__num-bg', cx: 15, cy: r1(m.cy), r: 10 }));
      g.append(s('text', { class: 'ac-flow__num', x: 15, y: r1(m.cy + 0.5), 'text-anchor': 'middle', 'dominant-baseline': 'middle', text: String(i + 1) }));
      if (m.kind === 'note') {
        g.append(s('rect', { class: 'ac-flow__notebox', x: r1(m.bx), y: r1(m.by), width: r1(m.bw), height: r1(m.bh), rx: 5 }));
        g.append(s('text', { class: 'ac-flow__label', x: r1(m.bx + m.bw / 2), y: r1(m.by + m.bh / 2 + 0.5), 'text-anchor': 'middle', 'dominant-baseline': 'middle', text: m.label }));
      } else {
        g.append(s('path', { class: 'ac-flow__line', d: m.d }));
        g.append(s('path', { class: 'ac-flow__arrow', d: m.arrow }));
        if (m.label) {
          const lg = s('g', { class: 'ac-flow__lbl' });
          const rx = m.anchor === 'start' ? m.lx - 3 : m.anchor === 'end' ? m.lx - m.lw + 3 : m.lx - m.lw / 2;
          const tx = m.anchor === 'start' ? m.lx + 4 : m.anchor === 'end' ? m.lx - 4 : m.lx;
          lg.append(s('rect', { x: r1(rx), y: r1(m.ly - 9.5), width: r1(m.lw), height: 19, rx: 3 }));
          lg.append(s('text', { class: 'ac-flow__label', x: r1(tx), y: r1(m.ly + 0.5), 'text-anchor': m.anchor, 'dominant-baseline': 'middle', text: m.label }));
          g.append(lg);
        }
      }
      g.addEventListener('click', () => { this.stop(); this.go(i); });
      gMsgs.append(g);
      this.rows.push(g);
    });
    this.packet = s('circle', { class: 'ac-flow__packet', r: 5.5, cx: 0, cy: 0, opacity: 0 });
    svg.append(gLife, gMsgs, gActors, this.packet);
    if (this.svg) this.svg.replaceWith(svg); else this.canvas.append(svg);
    this.svg = svg;
  }

  ariaSummary() {
    return this.lay.messages.map((m, i) => `${i + 1}. ${this.routeText(this.data.messages[i])}：${m.label}`).join('；');
  }

  routeText(m) {
    const a = plainText(this.actorName.get(m.from));
    const to = m.to ?? m.from;
    if (m.kind === 'note') return to === m.from ? `說明（${a}）` : `說明（${a}–${plainText(this.actorName.get(to))}）`;
    if (to === m.from) return `${a}（內部處理）`;
    return `${a} → ${plainText(this.actorName.get(to))}`;
  }

  go(i, { animate = true } = {}) {
    const n = this.data.messages.length;
    const next = Math.max(-1, Math.min(n - 1, i));
    const forward = next > this.step;
    this.step = next;
    this.update();
    if (next >= 0 && animate && forward) this.animatePacket(next);
    else this.hidePacket();
    if (next >= 0) this.revealRow(next);
  }

  update() {
    const n = this.data.messages.length;
    this.svg.classList.toggle('has-step', this.step >= 0);
    this.rows.forEach((g, i) => {
      g.classList.toggle('is-current', i === this.step);
      g.classList.toggle('is-future', this.step >= 0 && i > this.step);
    });
    const m = this.data.messages[this.step];
    if (m) {
      const kind = this.lay.messages[this.step].kind;
      const badge = m.kind && KIND_LABELS[kind] ? `<span class="ac-badge ${kind === 'err' ? 'ac-badge--danger' : kind === 'res' ? 'ac-badge--ok' : kind === 'note' ? 'ac-badge--warn' : 'ac-badge--accent'}">${KIND_LABELS[kind]}</span>` : '';
      this.note.innerHTML = `<div class="ac-flow__note-head"><span class="ac-flow__note-num">${this.step + 1}</span><span class="ac-flow__note-route">${inlineMd(this.routeText(m))}</span>${badge}</div>`
        + `<div class="ac-flow__note-label${kind === 'err' ? ' is-err' : ''}">${inlineMd(m.label ?? '')}</div>`
        + (m.note ? `<div class="ac-flow__note-body">${inlineMd(m.note)}</div>` : '');
      this.counter.textContent = `第 ${this.step + 1}／${n} 步`;
    } else {
      this.note.innerHTML = `<div class="ac-flow__note-intro">共 ${n} 則訊息。按「下一步」或「播放」逐步看，也可以直接點圖中任一則訊息；聚焦圖後可用 ← → 切換。</div>`;
      this.counter.textContent = `共 ${n} 步`;
    }
    this.btnPrev.disabled = this.step < 0;
    this.btnNext.disabled = this.step >= n - 1;
    this.btnPlay.innerHTML = `${this.playing ? icons.pause : icons.play}<span>${this.playing ? '暫停' : '播放'}</span>`;
    this.btnPlay.setAttribute('aria-pressed', this.playing ? 'true' : 'false');
  }

  animatePacket(i) {
    this.anim?.cancel();
    const m = this.lay.messages[i];
    if (prefersReducedMotion() || !m.points || typeof this.packet.animate !== 'function') { this.hidePacket(); return; }
    this.packet.setAttribute('class', `ac-flow__packet is-${m.kind}`);
    this.packet.setAttribute('opacity', '1');
    const pts = m.points;
    // 依線段長度分配時間
    const seg = pts.slice(1).map((p, k) => Math.hypot(p[0] - pts[k][0], p[1] - pts[k][1]));
    const total = seg.reduce((a, b) => a + b, 0) || 1;
    let acc = 0;
    const frames = pts.map((p, k) => {
      if (k > 0) acc += seg[k - 1];
      return { transform: `translate(${r1(p[0])}px, ${r1(p[1])}px)`, opacity: 1, offset: (acc / total) * 0.82 };
    });
    const last = pts[pts.length - 1];
    frames.push({ transform: `translate(${r1(last[0])}px, ${r1(last[1])}px)`, opacity: 0, offset: 1 });
    const dur = Math.min(1100, Math.max(520, total * 2.4));
    this.anim = this.packet.animate(frames, { duration: dur, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' });
  }

  hidePacket() {
    this.anim?.cancel();
    this.anim = null;
    this.packet?.setAttribute('opacity', '0');
  }

  /** 窄螢幕內部橫向捲動時，把目前訊息捲進可見範圍 */
  revealRow(i) {
    const c = this.canvas;
    if (c.scrollWidth <= c.clientWidth + 1) return;
    const m = this.lay.messages[i];
    const sc = this.scale || 1;
    const x0 = m.minX * sc + 12, x1 = m.maxX * sc + 12;
    const view0 = c.scrollLeft, view1 = c.scrollLeft + c.clientWidth;
    if (x0 >= view0 + 8 && x1 <= view1 - 8) return;
    const target = x1 - x0 > c.clientWidth - 24 ? x0 - 12 : (x0 + x1) / 2 - c.clientWidth / 2;
    c.scrollTo({ left: Math.max(0, target), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }

  play() {
    const n = this.data.messages.length;
    if (this.step >= n - 1) this.step = -1;
    this.playing = true;
    this.go(this.step + 1);
    this.schedule();
  }

  schedule() {
    clearTimeout(this.timer);
    if (!this.playing) return;
    this.timer = setTimeout(() => {
      if (!this.isConnected || !this.playing) return;
      if (this.step >= this.data.messages.length - 1) { this.stop(); return; }
      this.go(this.step + 1);
      this.schedule();
    }, this.interval);
  }

  stop() {
    clearTimeout(this.timer);
    if (!this.playing) return;
    this.playing = false;
    this.update();
  }

  togglePlay() {
    if (this.playing) this.stop(); else this.play();
  }

  onKey(e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); this.stop(); this.go(this.step + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); this.stop(); this.go(this.step - 1); }
    else if (e.key === 'Home') { e.preventDefault(); this.stop(); this.go(-1); }
    else if (e.key === 'End') { e.preventDefault(); this.stop(); this.go(this.data.messages.length - 1, { animate: false }); }
    else if (e.key === ' ' && tag !== 'BUTTON' && tag !== 'A') { e.preventDefault(); this.togglePlay(); }
  }
}

define('ac-flow', AcFlow);
