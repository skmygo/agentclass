// ac-diagram：節點與連線的圖解（資料驅動、SVG 繪製）。
// 版面：lr／tb 依拓撲分層自動排版，manual 用節點的 x/y 格座標。
// 互動：節點可點（或 Tab 聚焦＋Enter）開說明；有 steps 時可逐步點亮。
import {
  AcElement, define, h, uid, icons, inlineMd, numAttr, boolAttr, prefersReducedMotion, onThemeChange, cssVar,
} from '../lib/index.js';
import { layoutDiagram, edgeKey, edgeMatches, plainText, KIND_ICONS, KIND_COLORS } from './layout.js';
import './style.css';

const SVGNS = 'http://www.w3.org/2000/svg';
const MIN_SCALE = 0.9;      // 最多縮到 90%（13.5px 標籤 ≈ 12px），再窄就在元件內部橫向捲動
const NARROW = 520;         // 容器比這窄時，lr 自動改成 tb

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

class AcDiagram extends AcElement {
  async setup() {
    const data = await this.readJSON();
    if (!data || !Array.isArray(data.nodes) || !data.nodes.length) throw new Error('圖解資料缺少 nodes');
    data.edges = Array.isArray(data.edges) ? data.edges : [];
    data.steps = Array.isArray(data.steps) ? data.steps : [];
    this.data = data;
    this.layout = (this.getAttribute('layout') || data.layout || 'lr').toLowerCase();
    if (!['lr', 'tb', 'manual'].includes(this.layout)) this.layout = 'lr';
    this.step = -1;
    this.selected = null;
    this.playing = false;
    this.interval = Math.max(800, numAttr(this, 'interval', 3200));
    this.byId = new Map(data.nodes.map((n) => [n.id, n]));

    // title 屬性改存 data-title，避免滑過整個元件時跳出瀏覽器原生提示
    if (this.hasAttribute('title')) {
      this.dataset.title = this.getAttribute('title');
      this.removeAttribute('title');
    }
    const title = this.dataset.title || data.title || '';
    const hasDetail = data.nodes.some((n) => n.detail);
    this.detailId = uid('ac-dg-detail');

    this.svgHost = h('div', {
      class: 'ac-diagram__canvas', tabindex: '0', role: 'group',
      'aria-label': `圖解${title ? `：${title}` : ''}${data.steps.length ? '（←／→ 切換步驟，空白鍵播放）' : ''}`,
    });
    this.detail = h('div', { class: 'ac-diagram__detail', id: this.detailId, hidden: true, role: 'region', 'aria-label': '節點說明' });

    const panel = h('div', { class: 'ac-panel ac-diagram' });
    if (title || hasDetail) {
      panel.append(h('div', { class: 'ac-panel__head' },
        title ? h('span', { class: 'ac-panel__title', html: inlineMd(title) }) : null,
        hasDetail ? h('span', { class: 'ac-diagram__hint' }, h('span', { class: 'ac-diagram__hint-dot', 'aria-hidden': 'true' }), '點節點看說明') : null));
    }
    this.scrollHint = h('div', { class: 'ac-diagram__scrollhint', hidden: true }, '圖比畫面寬，可左右捲動看完整內容');
    panel.append(this.svgHost, this.scrollHint, this.detail);

    if (data.steps.length) {
      this.caption = h('div', { class: 'ac-diagram__caption', 'aria-live': 'polite' });
      this.btnPrev = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--icon', 'aria-label': '上一步', title: '上一步', html: icons.prev, onclick: () => { this.stop(); this.go(this.step - 1); } });
      this.btnPlay = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-diagram__play', onclick: () => this.togglePlay() });
      this.btnNext = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--icon', 'aria-label': '下一步', title: '下一步', html: icons.next, onclick: () => { this.stop(); this.go(this.step + 1); } });
      this.btnRestart = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--icon', 'aria-label': '重來', title: '重來', html: icons.restart, onclick: () => { this.stop(); this.go(-1); } });
      this.counter = h('span', { class: 'ac-diagram__count', 'aria-live': 'polite' });
      panel.append(this.caption, h('div', { class: 'ac-diagram__bar' }, this.btnPrev, this.btnPlay, this.btnNext, this.btnRestart, this.counter));
    }

    this.hideFallback();
    this.append(panel);

    this.measure = makeMeasure(cssVar('--ac-font-sans', this));
    this.render();
    this.updateStep();

    // 寬度改變：重新決定版面（lr↔tb）與縮放
    let raf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => this.render());
    });
    ro.observe(this.svgHost);
    this.onDispose(() => { ro.disconnect(); cancelAnimationFrame(raf); });
    this.onDispose(onThemeChange(() => this.render(true)));

    this.listen(this, 'keydown', (e) => this.onKey(e));

    if (data.steps.length && boolAttr(this, 'autoplay') && !prefersReducedMotion() && 'IntersectionObserver' in window) {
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
  }

  /** 依目前寬度選版面並畫出 SVG（版面沒變時只調整縮放） */
  render(force = false) {
    const cw = Math.max(0, this.svgHost.clientWidth - 24);
    if (!cw && !force && this.svg) return;
    let dir = this.layout;
    let lay = layoutDiagram(this.data, dir, this.measure);
    if (dir === 'lr' && cw && (cw < NARROW || lay.width * MIN_SCALE > cw)) {
      const tb = layoutDiagram(this.data, 'tb', this.measure);
      if (cw < NARROW || tb.width * MIN_SCALE <= cw || tb.width < lay.width) { lay = tb; dir = 'tb'; }
    }
    const sig = `${dir}`;
    if (force || !this.svg || sig !== this.sig) {
      this.sig = sig;
      this.lay = lay;
      this.draw(lay);
      this.applyStepClasses();
    }
    const { width: W, height: H } = this.lay;
    const scale = !cw || W <= cw ? 1 : Math.max(cw / W, MIN_SCALE);
    this.svg.setAttribute('width', r1(W * scale));
    this.svg.setAttribute('height', r1(H * scale));
    const scroll = W * scale > cw + 1;
    this.svgHost.classList.toggle('is-scroll', scroll);
    this.scrollHint.hidden = !scroll;
    this.dataset.layout = dir;
  }

  draw(lay) {
    const hadFocus = this.svg?.contains(document.activeElement) ? document.activeElement.getAttribute('data-id') : null;
    const svg = s('svg', {
      class: 'ac-diagram__svg', viewBox: `0 0 ${r1(lay.width)} ${r1(lay.height)}`,
      role: 'img', 'aria-label': this.ariaSummary(),
    });
    const gEdges = s('g', { class: 'ac-diagram__edges' });
    const gLabels = s('g', { class: 'ac-diagram__elabels' });
    const gNodes = s('g', { class: 'ac-diagram__nodes' });

    for (const e of lay.edges) {
      const g = s('g', { class: `ac-diagram__edge${e.dashed ? ' is-dashed' : ''}`, 'data-key': e.key });
      g.append(s('path', { class: 'ac-diagram__line', d: e.d }));
      g.append(s('path', { class: 'ac-diagram__flowline', d: e.d }));
      g.append(s('path', { class: 'ac-diagram__arrow', d: e.arrowEnd }));
      if (e.arrowStart) g.append(s('path', { class: 'ac-diagram__arrow', d: e.arrowStart }));
      gEdges.append(g);
      if (e.label) {
        const lg = s('g', { class: 'ac-diagram__elabel', 'data-key': e.key, transform: `translate(${r1(e.lx)},${r1(e.ly)})` });
        lg.append(s('rect', { x: r1(-e.lw / 2), y: -10, width: r1(e.lw), height: 20, rx: 4 }));
        lg.append(s('text', { x: 0, y: 0.5, 'text-anchor': 'middle', 'dominant-baseline': 'middle', text: e.label }));
        gLabels.append(lg);
      }
    }

    for (const n of lay.nodes) {
      const src = this.byId.get(n.id);
      const clickable = Boolean(src.detail);
      const kind = KIND_ICONS[src.kind] ? src.kind : 'box';
      const g = s('g', {
        class: `ac-diagram__node${clickable ? ' is-clickable' : ''}`,
        'data-id': n.id, 'data-kind': kind,
        transform: `translate(${r1(n.x)},${r1(n.y)})`,
        style: `--k: var(${KIND_COLORS[kind] || '--ac-fg-muted'})`,
      });
      if (clickable) {
        g.setAttribute('tabindex', '0');
        g.setAttribute('role', 'button');
        g.setAttribute('aria-label', `${plainText(src.label)}${src.sub ? `（${plainText(src.sub)}）` : ''}：看說明`);
        g.setAttribute('aria-controls', this.detailId);
        g.setAttribute('aria-expanded', this.selected === n.id ? 'true' : 'false');
      }
      g.append(s('rect', { class: 'ac-diagram__ring', x: -3, y: -3, width: r1(n.w + 6), height: r1(n.h + 6), rx: 11 }));
      g.append(s('rect', { class: 'ac-diagram__box', width: r1(n.w), height: r1(n.h), rx: 8 }));
      let tx = 12;
      if (KIND_ICONS[kind]) {
        g.append(s('svg', { class: 'ac-diagram__icon', x: 11, y: r1(n.h / 2 - 9), width: 18, height: 18, viewBox: '0 0 24 24' }));
        g.lastChild.innerHTML = KIND_ICONS[kind];
        tx = 36;
      }
      if (src.sub) {
        g.append(s('text', { class: 'ac-diagram__label', x: tx, y: r1(n.h / 2 - 8), 'dominant-baseline': 'middle', text: plainText(src.label) }));
        g.append(s('text', { class: 'ac-diagram__sub', x: tx, y: r1(n.h / 2 + 10), 'dominant-baseline': 'middle', text: plainText(src.sub) }));
      } else {
        g.append(s('text', { class: 'ac-diagram__label', x: tx, y: r1(n.h / 2 + 0.5), 'dominant-baseline': 'middle', text: plainText(src.label) }));
      }
      if (clickable) g.append(s('circle', { class: 'ac-diagram__more', cx: r1(n.w - 8), cy: 8, r: 2.6 }));
      if (this.selected === n.id) g.classList.add('is-selected');
      if (clickable) {
        g.addEventListener('click', () => this.toggleDetail(n.id));
        g.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); this.toggleDetail(n.id); }
        });
      }
      gNodes.append(g);
    }
    svg.append(gEdges, gLabels, gNodes);
    if (this.svg) this.svg.replaceWith(svg); else this.svgHost.append(svg);
    this.svg = svg;
    if (hadFocus) svg.querySelector(`[data-id="${CSS.escape(hadFocus)}"]`)?.focus();
  }

  ariaSummary() {
    const name = (id) => plainText(this.byId.get(id)?.label ?? id);
    const parts = this.data.edges.map((e) => `${name(e.from)}${e.both ? '↔' : '→'}${name(e.to)}${e.label ? `（${plainText(e.label)}）` : ''}`);
    return `節點：${this.data.nodes.map((n) => plainText(n.label)).join('、')}。連線：${parts.join('；') || '無'}`;
  }

  // ---- 節點說明 ----
  toggleDetail(id) {
    if (this.selected === id) { this.closeDetail(true); return; }
    this.selected = id;
    const n = this.byId.get(id);
    this.detail.replaceChildren(
      h('div', { class: 'ac-diagram__detail-head' },
        h('strong', { class: 'ac-diagram__detail-title', html: inlineMd(n.label) }),
        n.sub ? h('span', { class: 'ac-diagram__detail-sub', html: inlineMd(n.sub) }) : null,
        h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--icon ac-btn--ghost ac-diagram__close', 'aria-label': '關閉說明', title: '關閉說明', html: icons.x, onclick: () => this.closeDetail(true) })),
      h('div', { class: 'ac-diagram__detail-body', html: inlineMd(n.detail) }),
    );
    this.detail.hidden = false;
    this.syncSelected();
  }

  closeDetail(refocus = false) {
    const id = this.selected;
    this.selected = null;
    this.detail.hidden = true;
    this.syncSelected();
    if (refocus && id) this.svg.querySelector(`[data-id="${CSS.escape(id)}"]`)?.focus();
  }

  syncSelected() {
    for (const g of this.svg.querySelectorAll('.ac-diagram__node')) {
      const on = g.getAttribute('data-id') === this.selected;
      g.classList.toggle('is-selected', on);
      if (g.hasAttribute('aria-expanded')) g.setAttribute('aria-expanded', on ? 'true' : 'false');
    }
  }

  // ---- 逐步 ----
  litSets() {
    const st = this.data.steps[this.step];
    if (!st) return null;
    const edges = this.data.edges;
    const litEdges = new Set();
    const refs = Array.isArray(st.edges) ? st.edges : null;
    if (refs) {
      for (const e of edges) if (refs.some((r) => edgeMatches(e, r))) litEdges.add(edgeKey(e));
    }
    let nodes = Array.isArray(st.nodes) ? new Set(st.nodes) : null;
    if (!nodes) {
      nodes = new Set();
      for (const e of edges) if (litEdges.has(edgeKey(e))) { nodes.add(e.from); nodes.add(e.to); }
    }
    if (!refs) {
      for (const e of edges) if (nodes.has(e.from) && nodes.has(e.to)) litEdges.add(edgeKey(e));
    }
    return { nodes, edges: litEdges };
  }

  applyStepClasses() {
    if (!this.svg) return;
    const lit = this.litSets();
    this.svg.classList.toggle('has-step', Boolean(lit));
    for (const g of this.svg.querySelectorAll('.ac-diagram__node')) g.classList.toggle('is-lit', Boolean(lit?.nodes.has(g.getAttribute('data-id'))));
    for (const g of this.svg.querySelectorAll('.ac-diagram__edge, .ac-diagram__elabel')) g.classList.toggle('is-lit', Boolean(lit?.edges.has(g.getAttribute('data-key'))));
  }

  go(i) {
    const n = this.data.steps.length;
    if (!n) return;
    const next = Math.max(-1, Math.min(n - 1, i));
    if (i > n - 1) this.stop();
    this.step = next;
    this.updateStep();
  }

  updateStep() {
    if (!this.data.steps.length) return;
    const n = this.data.steps.length;
    this.applyStepClasses();
    const st = this.data.steps[this.step];
    if (st) {
      this.caption.innerHTML = `<span class="ac-diagram__cap-num">${this.step + 1}</span><span class="ac-diagram__cap-body">${st.title ? `<strong>${inlineMd(st.title)}</strong>` : ''}${st.title && st.text ? '<span class="ac-diagram__cap-sep">　</span>' : ''}${st.text ? inlineMd(st.text) : ''}</span>`;
      this.counter.textContent = `第 ${this.step + 1}／${n} 步`;
    } else {
      this.caption.innerHTML = `<span class="ac-diagram__cap-body ac-diagram__cap-intro">共 ${n} 步。按「下一步」或「播放」逐步點亮，也可以聚焦圖後用 ← → 切換。</span>`;
      this.counter.textContent = `共 ${n} 步`;
    }
    this.btnPrev.disabled = this.step < 0;
    this.btnNext.disabled = this.step >= n - 1;
    this.btnPlay.innerHTML = `${this.playing ? icons.pause : icons.play}<span>${this.playing ? '暫停' : '播放'}</span>`;
    this.btnPlay.setAttribute('aria-pressed', this.playing ? 'true' : 'false');
  }

  play() {
    const n = this.data.steps.length;
    if (!n) return;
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
      if (this.step >= this.data.steps.length - 1) { this.stop(); return; }
      this.go(this.step + 1);
      this.schedule();
    }, this.interval);
  }

  stop() {
    clearTimeout(this.timer);
    this.playing = false;
    this.updateStep();
  }

  togglePlay() {
    if (this.playing) this.stop(); else this.play();
  }

  onKey(e) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable) return;
    if (e.key === 'Escape' && this.selected) { e.preventDefault(); this.closeDetail(true); return; }
    if (!this.data.steps.length) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); this.stop(); this.go(this.step + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); this.stop(); this.go(this.step - 1); }
    else if (e.key === ' ' && tag !== 'BUTTON' && tag !== 'A') { e.preventDefault(); this.togglePlay(); }
  }
}

define('ac-diagram', AcDiagram);
