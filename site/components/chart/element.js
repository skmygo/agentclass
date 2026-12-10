// <ac-chart>：資料驅動的 SVG 圖表（bar / line / area / scatter；bar 可 stacked、horizontal）。
// 依容器實際寬度重畫（ResizeObserver），字級固定不縮放；顏色全用 --ac-cat-N，深淺色自動跟著變。
// 互動：圖例按鈕切換系列、滑過或觸控顯示提示、繪圖區有焦點時 ←→（橫條圖另有 ↑↓）逐點查看、Esc 關閉。
import { AcElement, define, h, uid, numAttr, inlineMd, onThemeChange } from '../lib/index.js';
import { checkData, normalize, fmtNum, withUnit, niceScale, tickFormatter, tableHtml, TYPE_NAMES } from './shared.js';
import './style.css';

const NS = 'http://www.w3.org/2000/svg';
const FONT_PX = 12;

function s(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) el.setAttribute(k, String(v));
  for (const c of kids) if (c != null) el.append(c);
  return el;
}
const r1 = (v) => Math.round(v * 10) / 10;
const crisp = (v) => Math.round(v) + 0.5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const catVar = (c) => `--c:var(--ac-cat-${c + 1})`;

let measureCtx = null;
function textWidth(text, font) {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
  measureCtx.font = font;
  return measureCtx.measureText(String(text)).width;
}
function truncate(text, maxW, font) {
  const t0 = String(text);
  if (textWidth(t0, font) <= maxW) return t0;
  let t = t0;
  while (t.length > 1 && textWidth(`${t}…`, font) > maxW) t = t.slice(0, -1);
  return `${t}…`;
}
const CJK_RE = /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\u3000-\u303f]/;
const NO_LINE_START = /[）)，。、：；！？」』%]/;
/** 依寬度斷行（可斷在空白、中日韓字元之間、左括號之前），超過 maxLines 的部分以 … 收尾 */
function wrapText(text, maxW, font, maxLines) {
  const chars = [...String(text)];
  const lines = [];
  let cur = '';
  let brk = -1;
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (cur && textWidth(cur + ch, font) > maxW) {
      const cut = brk > 0 ? brk : cur.length;
      lines.push(cur.slice(0, cut).trimEnd());
      cur = cur.slice(cut).trimStart();
      brk = -1;
    }
    cur += ch;
    const nx = chars[i + 1];
    if (nx && !NO_LINE_START.test(nx) && (ch === ' ' || CJK_RE.test(ch) || nx === '（' || nx === '(' || CJK_RE.test(nx))) brk = cur.length;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const rest = lines.slice(maxLines - 1).join('');
    return [...lines.slice(0, maxLines - 1), truncate(rest, maxW, font)];
  }
  return lines;
}
function svgText(x, y, text, attrs = {}) {
  const el = s('text', { x: r1(x), y: r1(y), ...attrs });
  el.textContent = text;
  return el;
}

/** 長條：只有資料端（side）是 r 圓角，基線端是直角 */
function barPath(x, y, w, hgt, r, side) {
  const rr = Math.max(0, Math.min(r, side === 'top' || side === 'bottom' ? w / 2 : hgt / 2, side === 'top' || side === 'bottom' ? hgt : w));
  const [X, Y, W, H] = [r1(x), r1(y), r1(w), r1(hgt)];
  if (rr < 0.6 || !side) return `M${X},${Y}h${W}v${H}h${-W}Z`;
  const a = (dx, dy) => `a${rr},${rr} 0 0 1 ${dx},${dy}`;
  switch (side) {
    case 'top': return `M${X},${r1(Y + H)}V${r1(Y + rr)}${a(rr, -rr)}H${r1(X + W - rr)}${a(rr, rr)}V${r1(Y + H)}Z`;
    case 'bottom': return `M${X},${Y}H${r1(X + W)}V${r1(Y + H - rr)}${a(-rr, rr)}H${r1(X + rr)}${a(-rr, -rr)}Z`;
    case 'right': return `M${X},${Y}H${r1(X + W - rr)}${a(rr, rr)}V${r1(Y + H - rr)}${a(-rr, rr)}H${X}Z`;
    case 'left': return `M${r1(X + W)},${Y}V${r1(Y + H)}H${r1(X + rr)}${a(-rr, -rr)}V${r1(Y + rr)}${a(rr, -rr)}Z`;
    default: return `M${X},${Y}h${W}v${H}h${-W}Z`;
  }
}

class AcChart extends AcElement {
  async setup() {
    const raw = await this.readJSON();
    const errors = checkData(raw).filter((p) => p.level === 'error');
    if (errors.length) throw new Error(errors.map((e) => e.message).join('；'));
    const d = normalize(raw);
    // title 是全域屬性（滑過會跳出瀏覽器原生提示）：讀進來後改放 data-title
    if (this.hasAttribute('title')) {
      this.setAttribute('data-title', this.getAttribute('title'));
      this.removeAttribute('title');
    }
    if (this.dataset.title) d.title = this.dataset.title;
    this.d = d;
    this.off = new Set();
    this.active = -1;
    this.stops = [];
    this.build();
    this.hideFallback();

    let lastW = -1;
    let raf = 0;
    const ro = new ResizeObserver(() => {
      const w = Math.floor(this.plot.clientWidth);
      if (w === lastW) return;
      lastW = w;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => this.render());
    });
    ro.observe(this.plot);
    this.onDispose(() => { ro.disconnect(); cancelAnimationFrame(raf); });
    this.onDispose(onThemeChange(() => this.render()));
    this.render();
  }

  teardown() {
    this.panel?.remove();
    this.panel = null;
  }

  // ---------- DOM ----------
  build() {
    const d = this.d;
    const id = uid('ac-chart');
    this.panel = h('div', { class: 'ac-panel ac-chart__panel', 'data-type': d.type });
    if (d.title) {
      this.panel.append(h('div', { class: 'ac-panel__head' },
        h('div', { class: 'ac-panel__title ac-chart__title', id: `${id}-t`, html: inlineMd(d.title) })));
    }
    const body = h('div', { class: 'ac-panel__body ac-chart__body' });
    if (d.series.length > 1) {
      const shape = d.type === 'line' ? 'line' : d.type === 'scatter' ? 'dot' : 'box';
      const legend = h('div', { class: 'ac-chart__legend', role: 'group', 'aria-label': '圖例：點按切換系列顯示' });
      this.keys = d.series.map((sr, i) => {
        const b = h('button', { type: 'button', class: 'ac-chart__key', 'aria-pressed': 'true' },
          h('span', { class: `ac-chart__swatch ac-chart__swatch--${shape}`, 'aria-hidden': 'true' }),
          h('span', { class: 'ac-chart__keyname' }, sr.name));
        b.style.setProperty('--c', `var(--ac-cat-${sr.color + 1})`);
        b.addEventListener('click', () => this.toggleSeries(i));
        legend.append(b);
        return b;
      });
      body.append(legend);
    }
    const typeName = d.stacked ? `堆疊${TYPE_NAMES[d.type]}` : d.horizontal ? '橫條圖' : TYPE_NAMES[d.type];
    this.plot = h('div', {
      class: 'ac-chart__plot',
      tabindex: '0',
      role: 'group',
      'aria-roledescription': '圖表',
      'aria-label': `${d.title ? `${d.title.replace(/[*`]/g, '')}，` : ''}${typeName}。${d.horizontal ? '用上下或左右方向鍵' : '用左右方向鍵'}逐一查看數值，完整數據在下方表格。`,
    });
    this.tip = h('div', { class: 'ac-chart__tip', hidden: true, 'aria-hidden': 'true' });
    this.plot.append(this.tip);
    body.append(this.plot);
    if (d.note) body.append(h('p', { class: 'ac-chart__note', html: inlineMd(d.note) }));
    this.live = h('div', { class: 'ac-chart__sr', 'aria-live': 'polite' });
    const table = h('div', { class: 'ac-chart__sr', html: tableHtml(d) });
    body.append(this.live, table);
    this.panel.append(body);
    this.append(this.panel);
    this.bindEvents();
  }

  toggleSeries(i) {
    const on = !this.off.has(i);
    if (on && this.off.size >= this.d.series.length - 1) {
      // 至少留一個系列
      const b = this.keys[i];
      b.classList.remove('is-denied');
      void b.offsetWidth;
      b.classList.add('is-denied');
      return;
    }
    if (on) this.off.add(i); else this.off.delete(i);
    this.keys[i].setAttribute('aria-pressed', on ? 'false' : 'true');
    const wasActive = this.active;
    this.render();
    if (wasActive >= 0 && this.plot.matches(':focus-visible')) this.show(Math.min(wasActive, this.stops.length - 1), { fromKey: true });
  }

  bindEvents() {
    const plot = this.plot;
    const local = (e) => {
      const r = plot.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    this.listen(plot, 'pointermove', (e) => {
      if (!this.hit) return;
      const [px, py] = local(e);
      const k = this.hit(px, py);
      if (k >= 0) this.show(k, { px, py }); else this.hide();
    });
    this.listen(plot, 'pointerdown', (e) => {
      if (e.pointerType !== 'touch' || !this.hit) return;
      const [px, py] = local(e);
      const k = this.hit(px, py);
      if (k >= 0) this.show(k, { px, py }); else this.hide();
    });
    this.listen(plot, 'pointerleave', (e) => { if (e.pointerType !== 'touch') this.hide(); });
    this.listen(document, 'pointerdown', (e) => { if (!this.contains(e.target)) this.hide(); });
    this.listen(plot, 'focus', () => {
      if (plot.matches(':focus-visible') && this.stops.length) this.show(this.active >= 0 ? this.active : 0, { fromKey: true });
    });
    this.listen(plot, 'blur', () => this.hide());
    this.listen(plot, 'keydown', (e) => {
      const n = this.stops.length;
      if (!n) return;
      const vert = this.d.horizontal;
      const cur = this.active;
      let k = null;
      if (e.key === 'ArrowRight' || (vert && e.key === 'ArrowDown')) k = cur < 0 ? 0 : Math.min(n - 1, cur + 1);
      else if (e.key === 'ArrowLeft' || (vert && e.key === 'ArrowUp')) k = cur < 0 ? 0 : Math.max(0, cur - 1);
      else if (e.key === 'Home') k = 0;
      else if (e.key === 'End') k = n - 1;
      else if (e.key === 'Escape' && cur >= 0) { e.preventDefault(); this.hide(); return; }
      if (k == null) return;
      e.preventDefault();
      this.show(k, { fromKey: true });
    });
  }

  // ---------- 提示框與標亮 ----------
  show(k, { px, py, fromKey = false } = {}) {
    const st = this.stops[k];
    if (!st) { this.hide(); return; }
    this.active = k;
    this.hlBack.replaceChildren();
    this.hlFront.replaceChildren();
    st.paint(this.hlBack, this.hlFront);

    const tip = this.tip;
    tip.replaceChildren();
    const head = h('div', { class: 'ac-chart__tiphead' });
    if (st.key != null) {
      const key = h('span', { class: 'ac-chart__tipdot' });
      key.style.setProperty('--c', `var(--ac-cat-${st.key + 1})`);
      head.append(key);
    }
    head.append(document.createTextNode(st.title));
    tip.append(head);
    for (const row of st.rows) {
      const line = h('div', { class: `ac-chart__tiprow${row.total ? ' is-total' : ''}` });
      if (row.c != null) {
        const key = h('span', { class: 'ac-chart__tipkey' });
        key.style.setProperty('--c', `var(--ac-cat-${row.c + 1})`);
        line.append(key);
      } else if (!row.total) line.append(h('span', { class: 'ac-chart__tipkey is-none' }));
      line.append(h('strong', { class: 'ac-chart__tipval' }, row.value), h('span', { class: 'ac-chart__tipname' }, row.name));
      tip.append(line);
    }
    tip.hidden = false;
    const W = this.plot.clientWidth;
    const H = this.plot.clientHeight;
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    const ax = px ?? st.ax;
    const ay = py ?? st.ay;
    // 優先放在指標右側、其次左側；兩側都放不下（窄螢幕）就放在資料點上方或下方，避免蓋住正在看的圖形
    let left;
    let top;
    if (ax + 16 + tw <= W - 4) left = ax + 16;
    else if (ax - 16 - tw >= 4) left = ax - 16 - tw;
    if (left != null) {
      top = clamp(ay - th / 2, 4, Math.max(4, H - th - 4));
    } else {
      left = clamp(ax - tw / 2, 4, Math.max(4, W - tw - 4));
      const above = st.ay - th - 14;
      top = above >= 4 ? above : clamp(st.ay + 14, 4, Math.max(4, H - th - 4));
    }
    tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    if (fromKey) {
      this.live.textContent = `${st.title}：${st.rows.map((r) => `${r.name} ${r.value}`).join('，')}`;
    }
  }

  hide() {
    this.active = -1;
    if (this.tip) this.tip.hidden = true;
    this.hlBack?.replaceChildren();
    this.hlFront?.replaceChildren();
  }

  // ---------- 繪圖 ----------
  render() {
    const w = Math.floor(this.plot.clientWidth);
    if (w < 80) return;
    const family = getComputedStyle(this.plot).fontFamily || 'sans-serif';
    const ctx = {
      w,
      font: `${FONT_PX}px ${family}`,
      vis: this.d.series.map((_, i) => i).filter((i) => !this.off.has(i)),
      narrow: w < 480,
      baseH: Math.max(160, numAttr(this, 'height', 280)),
    };
    const svg = s('svg', { class: 'ac-chart__svg', 'aria-hidden': 'true', focusable: 'false' });
    this.layers = {
      grid: s('g', { class: 'ac-chart__grid' }),
      back: s('g', { class: 'ac-chart__hl' }),
      marks: s('g', { class: 'ac-chart__marks' }),
      text: s('g', { class: 'ac-chart__text' }),
      front: s('g', { class: 'ac-chart__hl' }),
    };
    this.hlBack = this.layers.back;
    this.hlFront = this.layers.front;
    svg.append(this.layers.grid, this.layers.back, this.layers.marks, this.layers.text, this.layers.front);
    let res;
    if (this.d.type === 'scatter') res = this.drawScatter(ctx);
    else if (this.d.horizontal) res = this.drawHBar(ctx);
    else res = this.drawCat(ctx);
    svg.setAttribute('width', w);
    svg.setAttribute('height', res.H);
    svg.setAttribute('viewBox', `0 0 ${w} ${res.H}`);
    this.svg?.remove();
    this.svg = svg;
    this.plot.insertBefore(svg, this.tip);
    this.stops = res.stops;
    this.hit = res.hit;
    const prev = this.active;
    this.hide();
    if (prev >= 0 && this.plot.matches(':focus-visible')) this.show(Math.min(prev, this.stops.length - 1));
  }

  valueText(v) {
    return withUnit(fmtNum(v), this.d.y.unit);
  }

  /** 數值軸的範圍：堆疊時用累加值；bar/area 一定含 0 */
  valueDomain(vis, { includeZero }) {
    const d = this.d;
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < d.labels.length; i++) {
      if (d.stacked) {
        let pos = 0;
        let neg = 0;
        for (const si of vis) {
          const v = d.series[si].values[i];
          if (v > 0) pos += v; else if (v < 0) neg += v;
        }
        hi = Math.max(hi, pos);
        lo = Math.min(lo, neg);
      } else {
        for (const si of vis) {
          const v = d.series[si].values[i];
          if (v == null) continue;
          lo = Math.min(lo, v);
          hi = Math.max(hi, v);
        }
      }
    }
    if (!Number.isFinite(lo)) { lo = 0; hi = 1; }
    if (includeZero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); } else if (lo >= 0 && lo <= hi * 0.25) lo = 0;
    return [lo, hi];
  }

  /** 類別在 x 軸的圖：直條、折線、面積 */
  drawCat({ w, font, vis, narrow, baseH }) {
    const d = this.d;
    const L = this.layers;
    const n = d.labels.length;
    const isBar = d.type === 'bar';
    let H = narrow ? Math.max(200, Math.round(baseH * 0.86)) : baseH;
    const [lo, hi] = this.valueDomain(vis, { includeZero: d.type !== 'line' });
    let top = d.y.label ? 30 : 14;
    const xTitleH = d.x.label ? 24 : 0;
    const estPlotH = H - top - 30 - xTitleH;
    const sc = niceScale(lo, hi, clamp(Math.round(estPlotH / 44) + 1, 3, 7), { fixedMin: d.y.min, fixedMax: d.y.max });
    const tf = tickFormatter(sc);
    const tickText = (v) => withUnit(tf(v), d.y.unit);
    const left = Math.max(28, Math.ceil(Math.max(...sc.ticks.map((t) => textWidth(tickText(t), font)))) + 10);
    const right = 14;
    const plotW = w - left - right;

    let step;
    let xAt;
    if (isBar) {
      step = plotW / n;
      xAt = (i) => left + step * (i + 0.5);
    } else {
      const pad = n > 1 ? Math.min(16, plotW / (n * 2)) : 0;
      step = n > 1 ? (plotW - 2 * pad) / (n - 1) : plotW;
      xAt = (i) => (n > 1 ? left + pad + i * step : left + plotW / 2);
    }

    // 類別標籤：放得下就橫排；折線圖放不下就隔幾個顯示；長條圖放不下就斜排
    const labW = d.labels.map((l) => textWidth(l, font));
    const maxLab = Math.max(0, ...labW);
    let mode = 'flat';
    let every = 1;
    let labBottom = 24;
    let wrapped = null;
    const rotMax = narrow ? 84 : 120;
    if (maxLab + 8 > step) {
      if (isBar && step - 6 >= 40) {
        // 長條夠寬：標籤斷成最多三行
        mode = 'wrap';
        wrapped = d.labels.map((l) => wrapText(l, step - 6, font, 3));
        labBottom = 10 + Math.max(...wrapped.map((ls) => ls.length)) * 15;
      } else if (isBar) {
        mode = 'rot';
        if (step < 13) every = Math.ceil((Math.min(maxLab, rotMax) + 10) / step);
        labBottom = Math.min(maxLab, rotMax) * 0.643 + FONT_PX * 0.766 + 14;
      } else {
        every = Math.ceil((Math.min(maxLab, rotMax) + 10) / step);
      }
    }

    // 直條的值標在頂端：單一系列或堆疊（標合計），且每個都放得下才標
    let valueLabels = null;
    if (isBar && (vis.length === 1 || d.stacked)) {
      const vals = d.labels.map((_, i) => (d.stacked
        ? vis.reduce((a, si) => a + (d.series[si].values[i] ?? 0), 0)
        : d.series[vis[0]].values[i]));
      const txt = vals.map((v) => (v == null ? '' : fmtNum(v)));
      if (txt.every((t) => textWidth(t, font) <= step - 4)) valueLabels = { vals, txt };
    }
    if (valueLabels) top += 16;

    let plotH = H - top - labBottom - xTitleH;
    if (plotH < 90) { plotH = 90; H = top + plotH + labBottom + xTitleH; }
    const span = sc.max - sc.min || 1;
    const yv = (v) => top + plotH * (1 - (clamp(v, sc.min, sc.max) - sc.min) / span);
    const y0 = yv(clamp(0, sc.min, sc.max));

    // 格線與刻度
    for (const t of sc.ticks) {
      const y = crisp(yv(t));
      L.grid.append(s('line', { x1: left, x2: left + plotW, y1: y, y2: y, class: t === 0 ? 'is-zero' : null }));
      L.text.append(svgText(left - 8, yv(t) + 4, tickText(t), { 'text-anchor': 'end', class: 'ac-chart__tick' }));
    }
    if (!sc.ticks.includes(0) || isBar) {
      const y = crisp(isBar ? y0 : yv(sc.min));
      L.grid.append(s('line', { x1: left, x2: left + plotW, y1: y, y2: y, class: 'is-zero' }));
    }
    if (d.y.label) L.text.append(svgText(0, 14, d.y.label, { class: 'ac-chart__axis-title' }));
    if (d.x.label) L.text.append(svgText(left + plotW / 2, H - 5, d.x.label, { 'text-anchor': 'middle', class: 'ac-chart__axis-title' }));

    // 類別標籤
    const labY = top + plotH + 18;
    d.labels.forEach((lab, i) => {
      if (i % every) return;
      const x = xAt(i);
      if (mode === 'wrap') {
        const el = s('text', { x: r1(x), y: r1(labY), 'text-anchor': 'middle', class: 'ac-chart__cat' });
        wrapped[i].forEach((line, j) => {
          const ts = s('tspan', { x: r1(x), dy: j ? 15 : 0 });
          ts.textContent = line;
          el.append(ts);
        });
        L.text.append(el);
      } else if (mode === 'rot') {
        const maxW = Math.max(20, Math.min(rotMax, (x - 2) / 0.766));
        L.text.append(svgText(x + 4, top + plotH + 14, truncate(lab, maxW, font), {
          'text-anchor': 'end', class: 'ac-chart__cat', transform: `rotate(-40 ${r1(x + 4)} ${r1(top + plotH + 14)})`,
        }));
      } else {
        const t = truncate(lab, every > 1 ? step * every - 8 : Math.max(step - 4, 24), font);
        const tw = textWidth(t, font);
        L.text.append(svgText(clamp(x, tw / 2, w - tw / 2), labY, t, { 'text-anchor': 'middle', class: 'ac-chart__cat' }));
      }
    });

    // 圖形
    const groups = new Map();
    const groupOf = (si) => {
      if (!groups.has(si)) {
        const g = s('g', { class: 'ac-chart__s', style: catVar(d.series[si].color) });
        groups.set(si, g);
        L.marks.append(g);
      }
      return groups.get(si);
    };
    if (isBar) {
      if (d.stacked) {
        const bw = Math.max(3, Math.min(24, step * 0.6));
        for (let i = 0; i < n; i++) {
          const lastPos = [...vis].reverse().find((si) => d.series[si].values[i] > 0);
          const lastNeg = [...vis].reverse().find((si) => d.series[si].values[i] < 0);
          let pos = 0;
          let neg = 0;
          for (const si of vis) {
            const v = d.series[si].values[i];
            if (!v) continue;
            const x = xAt(i) - bw / 2;
            if (v > 0) {
              const ya = yv(pos);
              const yb = yv(pos + v);
              const gap = pos === 0 ? 0 : 2;
              pos += v;
              groupOf(si).append(s('path', { class: 'ac-chart__bar', d: barPath(x, yb, bw, Math.max(0.8, ya - yb - gap), 4, si === lastPos ? 'top' : null) }));
            } else {
              const ya = yv(neg);
              const yb = yv(neg + v);
              const gap = neg === 0 ? 0 : 2;
              neg += v;
              groupOf(si).append(s('path', { class: 'ac-chart__bar', d: barPath(x, ya + gap, bw, Math.max(0.8, yb - ya - gap), 4, si === lastNeg ? 'bottom' : null) }));
            }
          }
        }
      } else {
        const k = vis.length;
        const bw = Math.max(2, Math.min(24, (step * 0.72 - (k - 1) * 2) / k));
        const gw = k * bw + (k - 1) * 2;
        for (let i = 0; i < n; i++) {
          vis.forEach((si, j) => {
            const v = d.series[si].values[i];
            if (v == null) return;
            const x = xAt(i) - gw / 2 + j * (bw + 2);
            const yb = yv(v);
            const hgt = Math.max(v === 0 ? 0 : 1, Math.abs(y0 - yb));
            groupOf(si).append(s('path', { class: 'ac-chart__bar', d: barPath(x, Math.min(y0, yb), bw, hgt, 4, v >= 0 ? 'top' : 'bottom') }));
          });
        }
      }
      if (valueLabels) {
        valueLabels.vals.forEach((v, i) => {
          if (v == null) return;
          const yb = yv(v);
          L.text.append(svgText(xAt(i), v >= 0 ? yb - 6 : yb + 15, valueLabels.txt[i], { 'text-anchor': 'middle', class: 'ac-chart__val' }));
        });
      }
    } else {
      // 折線／面積：堆疊面積用累加值
      const acc = new Array(n).fill(0);
      const series = vis.map((si) => {
        const vals = d.series[si].values;
        const lower = acc.slice();
        const upper = vals.map((v, i) => (d.stacked ? acc[i] + (v ?? 0) : v));
        if (d.stacked) upper.forEach((v, i) => { acc[i] = v; });
        return { si, lower, upper };
      });
      const runs = (arr) => {
        const out = [];
        let cur = [];
        arr.forEach((v, i) => {
          if (v == null) { if (cur.length) out.push(cur); cur = []; } else cur.push(i);
        });
        if (cur.length) out.push(cur);
        return out;
      };
      if (d.type === 'area') {
        for (const { si, lower, upper } of series) {
          for (const run of runs(upper)) {
            const topPts = run.map((i) => `${r1(xAt(i))},${r1(yv(upper[i]))}`);
            const botPts = run.slice().reverse().map((i) => `${r1(xAt(i))},${r1(d.stacked ? yv(lower[i]) : y0)}`);
            groupOf(si).append(s('path', { class: `ac-chart__area${d.stacked ? ' is-stacked' : ''}`, d: `M${topPts.join('L')}L${botPts.join('L')}Z` }));
          }
        }
      }
      const markers = n <= 30 && step >= 14;
      for (const { si, upper } of series) {
        for (const run of runs(upper)) {
          const pts = run.map((i) => `${r1(xAt(i))},${r1(yv(upper[i]))}`);
          if (run.length > 1) groupOf(si).append(s('path', { class: 'ac-chart__line', d: `M${pts.join('L')}` }));
          if (markers || run.length === 1) {
            for (const i of run) groupOf(si).append(s('circle', { class: 'ac-chart__dot', cx: r1(xAt(i)), cy: r1(yv(upper[i])), r: 4 }));
          }
        }
      }
      this.catUpper = series;
    }

    // 停駐點（每個類別一個）
    const unit = d.y.unit;
    const stops = d.labels.map((lab, i) => {
      const vals = vis.map((si) => ({ si, v: d.series[si].values[i] }));
      let rows = vals.map(({ si, v }) => ({ c: d.series[si].color, value: withUnit(fmtNum(v), unit), name: d.series[si].name || d.y.label || '數值' }));
      if (d.stacked) {
        rows = rows.reverse();
        if (vis.length > 1) rows.push({ total: true, value: withUnit(fmtNum(vals.reduce((a, x) => a + (x.v ?? 0), 0)), unit), name: '合計' });
      }
      const present = vals.filter((x) => x.v != null);
      const topY = present.length
        ? (d.stacked ? yv(present.reduce((a, x) => a + Math.max(0, x.v), 0)) : Math.min(...present.map((x) => yv(x.v))))
        : top + plotH / 2;
      return {
        title: lab,
        key: null,
        rows,
        ax: xAt(i),
        ay: clamp(topY, top, top + plotH),
        paint: (back, front) => {
          if (isBar) {
            back.append(s('rect', { class: 'ac-chart__band', x: r1(xAt(i) - step / 2 + 1), y: top - 4, width: r1(Math.max(2, step - 2)), height: r1(plotH + 4), rx: 4 }));
          } else {
            back.append(s('line', { class: 'ac-chart__cross', x1: crisp(xAt(i)), x2: crisp(xAt(i)), y1: top, y2: top + plotH }));
            for (const { si, upper } of this.catUpper) {
              if (upper[i] == null) continue;
              front.append(s('circle', { class: 'ac-chart__dot is-active', style: catVar(d.series[si].color), cx: r1(xAt(i)), cy: r1(yv(upper[i])), r: 5 }));
            }
          }
        },
      };
    });
    const hit = (px) => {
      if (px < left - 8 || px > left + plotW + 8) return -1;
      const k = isBar ? Math.floor((px - left) / step) : Math.round((px - xAt(0)) / (step || 1));
      return clamp(k, 0, n - 1);
    };
    return { H, stops, hit };
  }

  /** 橫條圖：類別在 y 軸，數值軸在下方 */
  drawHBar({ w, font, vis, narrow }) {
    const d = this.d;
    const L = this.layers;
    const n = d.labels.length;
    const k = d.stacked ? 1 : vis.length;
    const barT = k === 1 ? 18 : Math.max(8, Math.min(14, 40 / k));
    const bandH = Math.max(32, k * barT + (k - 1) * 2 + 14);
    const top = d.x.label ? 28 : 8;
    const bottom = 26 + (d.y.label ? 22 : 0);
    let H = top + n * bandH + bottom;
    if (this.hasAttribute('height')) H = Math.max(H, numAttr(this, 'height', H));
    const plotH = H - top - bottom;
    const bandHH = plotH / n;

    const [lo, hi] = this.valueDomain(vis, { includeZero: true });
    const labW = d.labels.map((l) => textWidth(l, font));
    const leftCap = Math.round(w * (narrow ? 0.36 : 0.3));
    const left = Math.min(Math.ceil(Math.max(...labW)), leftCap) + 14;

    // 條尾的數值（單一系列、分組都標；堆疊標合計）
    const endVals = d.labels.map((_, i) => (d.stacked
      ? [vis.reduce((a, si) => a + (d.series[si].values[i] ?? 0), 0)]
      : vis.map((si) => d.series[si].values[i])));
    const showVals = d.stacked || barT + 2 >= 13;
    const valW = showVals ? Math.max(0, ...endVals.flat().map((v) => textWidth(fmtNum(v), font))) : 0;
    const right = showVals ? Math.ceil(valW) + 12 : 16;
    const plotW = Math.max(40, w - left - right);

    // 範圍用較密的刻度決定（貼近資料），刻度文字放不下時隔幾個才標
    const sc = niceScale(lo, hi, clamp(Math.floor(plotW / 70) + 1, 3, 6), { fixedMin: d.y.min, fixedMax: d.y.max });
    const tf = tickFormatter(sc);
    const tickText = (v) => withUnit(tf(v), d.y.unit);
    const maxTick = Math.max(...sc.ticks.map((t) => textWidth(tickText(t), font)));
    const labelEvery = Math.max(1, Math.ceil((maxTick + 12) / (plotW / Math.max(1, sc.ticks.length - 1))));
    const span = sc.max - sc.min || 1;
    const xv = (v) => left + plotW * (clamp(v, sc.min, sc.max) - sc.min) / span;
    const x0 = xv(clamp(0, sc.min, sc.max));

    sc.ticks.forEach((t, ti) => {
      const x = crisp(xv(t));
      L.grid.append(s('line', { x1: x, x2: x, y1: top, y2: top + plotH, class: t === 0 ? 'is-zero' : null }));
      if (ti % labelEvery) return;
      const tt = tickText(t);
      const tw = textWidth(tt, font);
      L.text.append(svgText(clamp(xv(t), tw / 2, w - tw / 2), top + plotH + 18, tt, { 'text-anchor': 'middle', class: 'ac-chart__tick' }));
    });
    L.grid.append(s('line', { x1: crisp(x0), x2: crisp(x0), y1: top, y2: top + plotH, class: 'is-zero' }));
    if (d.x.label) L.text.append(svgText(0, 16, d.x.label, { class: 'ac-chart__axis-title' }));
    if (d.y.label) L.text.append(svgText(left + plotW / 2, H - 5, d.y.label, { 'text-anchor': 'middle', class: 'ac-chart__axis-title' }));

    const yc = (i) => top + bandHH * (i + 0.5);
    d.labels.forEach((lab, i) => {
      const lines = wrapText(lab, left - 12, font, bandHH >= 30 ? 2 : 1); // 留 2px 餘裕，避免剛好等寬的標籤被拆行
      const el = s('text', { 'text-anchor': 'end', class: 'ac-chart__cat', y: r1(yc(i) + 4 - (lines.length - 1) * 7.5) });
      lines.forEach((line, j) => {
        const ts = s('tspan', { x: r1(left - 10), dy: j ? 15 : 0 });
        ts.textContent = line;
        el.append(ts);
      });
      L.text.append(el);
    });

    const groups = new Map();
    const groupOf = (si) => {
      if (!groups.has(si)) {
        const g = s('g', { class: 'ac-chart__s', style: catVar(d.series[si].color) });
        groups.set(si, g);
        L.marks.append(g);
      }
      return groups.get(si);
    };
    const gh = k * barT + (k - 1) * 2;
    for (let i = 0; i < n; i++) {
      if (d.stacked) {
        const lastPos = [...vis].reverse().find((si) => d.series[si].values[i] > 0);
        let pos = 0;
        for (const si of vis) {
          const v = d.series[si].values[i];
          if (!v || v < 0) continue;
          const xa = xv(pos);
          const xb = xv(pos + v);
          const gap = pos === 0 ? 0 : 2;
          pos += v;
          groupOf(si).append(s('path', { class: 'ac-chart__bar', d: barPath(xa + gap, yc(i) - barT / 2, Math.max(0.8, xb - xa - gap), barT, 4, si === lastPos ? 'right' : null) }));
        }
        if (showVals) L.text.append(svgText(xv(pos) + 6, yc(i) + 4, fmtNum(pos), { class: 'ac-chart__val' }));
      } else {
        vis.forEach((si, j) => {
          const v = d.series[si].values[i];
          if (v == null) return;
          const y = yc(i) - gh / 2 + j * (barT + 2);
          const xb = xv(v);
          const wdt = Math.max(v === 0 ? 0 : 1, Math.abs(xb - x0));
          groupOf(si).append(s('path', { class: 'ac-chart__bar', d: barPath(Math.min(x0, xb), y, wdt, barT, 4, v >= 0 ? 'right' : 'left') }));
          if (showVals) {
            const t = fmtNum(v);
            L.text.append(svgText(v >= 0 ? xb + 6 : xb - 6, y + barT / 2 + 4, t, { class: 'ac-chart__val', 'text-anchor': v >= 0 ? 'start' : 'end' }));
          }
        });
      }
    }

    const unit = d.y.unit;
    const stops = d.labels.map((lab, i) => {
      let rows = vis.map((si) => ({ c: d.series[si].color, value: withUnit(fmtNum(d.series[si].values[i]), unit), name: d.series[si].name || d.y.label || '數值' }));
      if (d.stacked && vis.length > 1) rows.push({ total: true, value: withUnit(fmtNum(endVals[i][0]), unit), name: '合計' });
      const maxV = Math.max(0, ...endVals[i].filter((v) => v != null));
      return {
        title: lab,
        key: null,
        rows,
        ax: xv(maxV),
        ay: yc(i),
        paint: (back) => {
          back.append(s('rect', { class: 'ac-chart__band', x: 0, y: r1(top + bandHH * i + 1), width: w, height: r1(bandHH - 2), rx: 4 }));
        },
      };
    });
    const hit = (px, py) => {
      if (py < top - 4 || py > top + plotH + 4) return -1;
      return clamp(Math.floor((py - top) / bandHH), 0, n - 1);
    };
    return { H, stops, hit };
  }

  /** 散布圖：兩個數值軸 */
  drawScatter({ w, font, vis, narrow, baseH }) {
    const d = this.d;
    const L = this.layers;
    let H = narrow ? Math.max(220, Math.round(baseH * 0.9)) : baseH;
    const pts = vis.flatMap((si) => d.series[si].points.map((p) => ({ ...p, si })));
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const dom = (arr) => {
      let lo = arr.length ? Math.min(...arr) : 0;
      const hi = arr.length ? Math.max(...arr) : 1;
      if (lo >= 0 && lo <= hi * 0.25) lo = 0;
      return [lo, hi];
    };
    const top = d.y.label ? 30 : 14;
    const bottom = 26 + (d.x.label ? 24 : 0);
    let plotH = H - top - bottom;
    if (plotH < 100) { plotH = 100; H = top + plotH + bottom; }
    const [ylo, yhi] = dom(ys);
    const scY = niceScale(ylo, yhi, clamp(Math.round(plotH / 44) + 1, 3, 7), { fixedMin: d.y.min, fixedMax: d.y.max });
    const tfy = tickFormatter(scY);
    const yText = (v) => withUnit(tfy(v), d.y.unit);
    const left = Math.max(28, Math.ceil(Math.max(...scY.ticks.map((t) => textWidth(yText(t), font)))) + 10);
    const right = 16;
    const plotW = w - left - right;
    const [xlo, xhi] = dom(xs);
    const scX = niceScale(xlo, xhi, clamp(Math.floor(plotW / 70) + 1, 3, 7), { fixedMin: d.x.min, fixedMax: d.x.max });
    const tfx = tickFormatter(scX);
    const xText = (v) => withUnit(tfx(v), d.x.unit);
    const maxXT = Math.max(...scX.ticks.map((t) => textWidth(xText(t), font)));
    const xEvery = Math.max(1, Math.ceil((maxXT + 12) / (plotW / Math.max(1, scX.ticks.length - 1))));
    const xv = (v) => left + plotW * (clamp(v, scX.min, scX.max) - scX.min) / ((scX.max - scX.min) || 1);
    const yv = (v) => top + plotH * (1 - (clamp(v, scY.min, scY.max) - scY.min) / ((scY.max - scY.min) || 1));

    for (const t of scY.ticks) {
      const y = crisp(yv(t));
      L.grid.append(s('line', { x1: left, x2: left + plotW, y1: y, y2: y, class: t === scY.min ? 'is-zero' : null }));
      L.text.append(svgText(left - 8, yv(t) + 4, yText(t), { 'text-anchor': 'end', class: 'ac-chart__tick' }));
    }
    scX.ticks.forEach((t, ti) => {
      const x = crisp(xv(t));
      L.grid.append(s('line', { x1: x, x2: x, y1: top, y2: top + plotH, class: t === scX.min ? 'is-zero' : null }));
      if (ti % xEvery) return;
      const tt = xText(t);
      const tw = textWidth(tt, font);
      L.text.append(svgText(clamp(xv(t), tw / 2, w - tw / 2), top + plotH + 18, tt, { 'text-anchor': 'middle', class: 'ac-chart__tick' }));
    });
    if (d.y.label) L.text.append(svgText(0, 14, d.y.label, { class: 'ac-chart__axis-title' }));
    if (d.x.label) L.text.append(svgText(left + plotW / 2, H - 5, d.x.label, { 'text-anchor': 'middle', class: 'ac-chart__axis-title' }));

    for (const si of vis) {
      const g = s('g', { class: 'ac-chart__s', style: catVar(d.series[si].color) });
      for (const p of d.series[si].points) g.append(s('circle', { class: 'ac-chart__dot is-scatter', cx: r1(xv(p.x)), cy: r1(yv(p.y)), r: 4.5 }));
      L.marks.append(g);
    }

    const sorted = pts.slice().sort((a, b) => a.x - b.x || a.y - b.y);
    const stops = sorted.map((p) => {
      const sr = d.series[p.si];
      const rows = [
        { value: withUnit(fmtNum(p.x), d.x.unit), name: d.x.label || 'x' },
        { value: withUnit(fmtNum(p.y), d.y.unit), name: d.y.label || 'y' },
      ];
      return {
        title: p.label ? `${sr.name ? `${sr.name}・` : ''}${p.label}` : (sr.name || '資料點'),
        key: sr.color,
        rows,
        ax: xv(p.x),
        ay: yv(p.y),
        paint: (back, front) => {
          front.append(s('circle', { class: 'ac-chart__ring', cx: r1(xv(p.x)), cy: r1(yv(p.y)), r: 8.5 }));
        },
      };
    });
    const hit = (px, py) => {
      let best = -1;
      let bd = 28 * 28;
      stops.forEach((st, k) => {
        const dd = (st.ax - px) ** 2 + (st.ay - py) ** 2;
        if (dd < bd) { bd = dd; best = k; }
      });
      return best;
    };
    return { H, stops, hit };
  }
}

define('ac-chart', AcChart);
