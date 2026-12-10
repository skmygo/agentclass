// ac-diagram 的版面計算（純函式，不碰 DOM；建置期 meta.mjs 也會 import 這支的工具函式）。
//
// lr／tb：依拓撲分層（最長路徑分層、DFS 斷環），層內用重心法排序減少交叉，
// 再讓每個節點盡量對齊上一層的父節點（直鏈會排成一直線）。manual：x/y 是格座標。

export const F_LABEL = 13.5;
export const F_SUB = 12;
export const F_EDGE = 12;

/** 節點種類 → 圖示（24×24、stroke=currentColor） */
export const KIND_ICONS = {
  client: '<rect x="3" y="4" width="18" height="12.5" rx="2"/><path d="M8.5 20.5h7M12 16.5v4"/>',
  server: '<rect x="4" y="3.5" width="16" height="7.5" rx="1.8"/><rect x="4" y="13" width="16" height="7.5" rx="1.8"/><path d="M8 7.25h.01M8 16.75h.01" stroke-width="2.6"/>',
  db: '<ellipse cx="12" cy="5.8" rx="7.5" ry="2.8"/><path d="M4.5 5.8v12.4c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8V5.8"/><path d="M4.5 12c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8"/>',
  cache: '<path d="M13.5 2.5L5 13.5h6.2L10.5 21.5 19 10.5h-6.2z"/>',
  queue: '<rect x="2.5" y="8" width="5" height="8" rx="1"/><rect x="9.5" y="8" width="5" height="8" rx="1"/><rect x="16.5" y="8" width="5" height="8" rx="1"/>',
  user: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5"/>',
  net: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z"/>',
};

/** 節點種類 → 分類色變數 */
export const KIND_COLORS = {
  client: '--ac-cat-3', server: '--ac-cat-1', db: '--ac-cat-5', cache: '--ac-cat-4',
  queue: '--ac-cat-7', user: '--ac-cat-2', net: '--ac-cat-8', box: '--ac-fg-muted',
};

export const KINDS = ['client', 'server', 'db', 'cache', 'queue', 'user', 'net', 'box'];

/** 行內 Markdown → 純文字（SVG 內的標籤用） */
export function plainText(s) {
  return String(s ?? '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*\s][^*]*)\*/g, '$1')
    .replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1');
}

export const edgeKey = (e) => `${e.from}->${e.to}`;

/** 解析步驟裡的連線參照 "a->b"（也接受 "a<->b"、"a→b"）→ {from, to} */
export function parseEdgeRef(ref) {
  const m = String(ref ?? '').match(/^\s*(.+?)\s*(?:<->|<-|->|→|↔)\s*(.+?)\s*$/);
  if (!m) return null;
  const rev = /<-(?!>)/.test(ref) && !/<->/.test(ref);
  return rev ? { from: m[2], to: m[1] } : { from: m[1], to: m[2] };
}

/** 連線 e 是否符合參照 ref（雙向連線兩個方向都算） */
export function edgeMatches(e, ref) {
  const r = parseEdgeRef(ref);
  if (!r) return false;
  if (r.from === e.from && r.to === e.to) return true;
  if ((e.both || /<->|↔/.test(ref)) && r.from === e.to && r.to === e.from) return true;
  return false;
}

/**
 * 計算版面。measure(text, sizePx, weight) → 寬度（px）。
 * 回傳 {width, height, nodes:[{id,x,y,w,h,cx,cy}], edges:[{key,d,arrowEnd,arrowStart,label,lx,ly,lw,dashed}]}
 */
export function layoutDiagram(data, dir, measure) {
  const nodes = data.nodes;
  const ids = nodes.map((n) => n.id);
  const known = new Set(ids);
  const edges = (data.edges || []).filter((e) => known.has(e.from) && known.has(e.to) && e.from !== e.to);
  const hasSub = nodes.some((n) => n.sub);
  const H = hasSub ? 50 : 38;
  const size = new Map();
  for (const n of nodes) {
    const icon = Boolean(KIND_ICONS[n.kind]);
    const tw = Math.max(measure(plainText(n.label), F_LABEL, 600), n.sub ? measure(plainText(n.sub), F_SUB) : 0);
    size.set(n.id, { w: Math.ceil(Math.max(icon ? 84 : 64, (icon ? 36 : 14) + tw + 18)), h: H });
  }
  const lw = (e) => (e.label ? Math.ceil(measure(plainText(e.label), F_EDGE) + 14) : 0);

  const center = dir === 'manual' ? manualCenters(nodes, edges, size, H, lw) : layeredCenters(ids, edges, size, H, lw, dir);

  // 平行連線（同一對節點）錯開
  const groups = new Map();
  for (const e of edges) {
    const k = [e.from, e.to].sort().join('\u0000');
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
  }
  const geo = [];
  for (const list of groups.values()) {
    const anyLabel = list.some((e) => e.label);
    const step = anyLabel ? 22 : 10;
    list.forEach((e, i) => {
      const off = (i - (list.length - 1) / 2) * step;
      const a = { ...center.get(e.from), ...size.get(e.from) };
      const b = { ...center.get(e.to), ...size.get(e.to) };
      const g = { ...edgeGeometry(a, b, off, list.length > 1), key: edgeKey(e), label: e.label ? plainText(e.label) : '', lw: lw(e), dashed: Boolean(e.dashed), both: Boolean(e.both) };
      // 垂直的平行連線：標籤放到線的外側，免得左右疊在一起
      if (g.parallelVertical && off && g.label) g.lx += Math.sign(off) * (g.lw / 2 + 6);
      geo.push(g);
    });
  }

  // 外框
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const grow = (x0, y0, x1, y1) => { minX = Math.min(minX, x0); minY = Math.min(minY, y0); maxX = Math.max(maxX, x1); maxY = Math.max(maxY, y1); };
  for (const id of ids) {
    const c = center.get(id), sz = size.get(id);
    grow(c.cx - sz.w / 2 - 4, c.cy - sz.h / 2 - 4, c.cx + sz.w / 2 + 4, c.cy + sz.h / 2 + 4);
  }
  for (const g of geo) if (g.label) grow(g.lx - g.lw / 2 - 2, g.ly - 12, g.lx + g.lw / 2 + 2, g.ly + 12);
  const pad = 4;
  const dx = pad - minX, dy = pad - minY;
  const outNodes = ids.map((id) => {
    const c = center.get(id), sz = size.get(id);
    return { id, w: sz.w, h: sz.h, cx: c.cx + dx, cy: c.cy + dy, x: c.cx + dx - sz.w / 2, y: c.cy + dy - sz.h / 2 };
  });
  const T = (x, y) => `${round(x + dx)} ${round(y + dy)}`;
  const outEdges = geo.map((g) => ({
    key: g.key, label: g.label, lw: g.lw, dashed: g.dashed, lx: g.lx + dx, ly: g.ly + dy,
    d: `M${T(g.s[0], g.s[1])} C${T(g.c1[0], g.c1[1])} ${T(g.c2[0], g.c2[1])} ${T(g.e[0], g.e[1])}`,
    arrowEnd: arrowPath(g.tipEnd, g.dirEnd, dx, dy),
    arrowStart: g.both ? arrowPath(g.tipStart, g.dirStart, dx, dy) : null,
  }));
  return { width: maxX - minX + pad * 2, height: maxY - minY + pad * 2, nodes: outNodes, edges: outEdges, dir };
}

const round = (n) => Math.round(n * 10) / 10;

function arrowPath(tip, dir, dx, dy) {
  const [tx, ty] = [tip[0] + dx, tip[1] + dy];
  const [ux, uy] = dir;
  const bx = tx - ux * 8.5, by = ty - uy * 8.5;
  const px = -uy * 4.6, py = ux * 4.6;
  return `M${round(tx)} ${round(ty)} L${round(bx + px)} ${round(by + py)} L${round(bx - px)} ${round(by - py)} Z`;
}

/** 兩個節點間的連線幾何（三次貝茲，端點在框邊、切線沿主軸） */
function edgeGeometry(a, b, off, parallel) {
  const gapX = Math.abs(b.cx - a.cx) - (a.w + b.w) / 2;
  const gapY = Math.abs(b.cy - a.cy) - (a.h + b.h) / 2;
  const horiz = gapX >= gapY;
  let sx, sy, ex, ey, ux, uy;
  if (horiz) {
    const sg = Math.sign(b.cx - a.cx) || 1;
    const o = clamp(off, -(Math.min(a.h, b.h) / 2 - 7), Math.min(a.h, b.h) / 2 - 7);
    sx = a.cx + (sg * a.w) / 2; ex = b.cx - (sg * b.w) / 2;
    sy = a.cy + o; ey = b.cy + o;
    ux = sg; uy = 0;
  } else {
    const sg = Math.sign(b.cy - a.cy) || 1;
    const o = clamp(off, -(Math.min(a.w, b.w) / 2 - 10), Math.min(a.w, b.w) / 2 - 10);
    sy = a.cy + (sg * a.h) / 2; ey = b.cy - (sg * b.h) / 2;
    sx = a.cx + o; ex = b.cx + o;
    ux = 0; uy = sg;
  }
  // 端點各退一點讓箭頭尖端剛好碰到框（雙向時起點也退）
  const s = [sx + ux * 6, sy + uy * 6];
  const e = [ex - ux * 6, ey - uy * 6];
  let c1, c2;
  if (horiz) { const mx = (s[0] + e[0]) / 2; c1 = [mx, s[1]]; c2 = [mx, e[1]]; }
  else { const my = (s[1] + e[1]) / 2; c1 = [s[0], my]; c2 = [e[0], my]; }
  let lx = (s[0] + 3 * c1[0] + 3 * c2[0] + e[0]) / 8;
  let ly = (s[1] + 3 * c1[1] + 3 * c2[1] + e[1]) / 8;
  return {
    s, e, c1, c2, lx, ly, horiz, off,
    tipEnd: [ex, ey], dirEnd: [ux, uy],
    tipStart: [sx, sy], dirStart: [-ux, -uy],
    parallelVertical: parallel && !horiz,
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function manualCenters(nodes, edges, size, H, lw) {
  const maxW = Math.max(...nodes.map((n) => size.get(n.id).w));
  const maxL = Math.max(0, ...edges.map(lw));
  const cellW = maxW + Math.max(56, maxL + 28);
  const cellH = H + (edges.some((e) => e.label) ? 58 : 44);
  const out = new Map();
  nodes.forEach((n, i) => {
    const x = Number.isFinite(Number(n.x)) ? Number(n.x) : i;
    const y = Number.isFinite(Number(n.y)) ? Number(n.y) : 0;
    out.set(n.id, { cx: x * cellW + maxW / 2, cy: y * cellH + H / 2 });
  });
  return out;
}

function layeredCenters(ids, edges, size, H, lw, dir) {
  const out = new Map(ids.map((id) => [id, []]));
  for (const e of edges) out.get(e.from).push(e);
  // DFS 斷環
  const state = new Map();
  const back = new Set();
  const dfs = (u) => {
    state.set(u, 1);
    for (const e of out.get(u)) {
      const st = state.get(e.to);
      if (st === 1) back.add(e);
      else if (!st) dfs(e.to);
    }
    state.set(u, 2);
  };
  for (const id of ids) if (!state.get(id)) dfs(id);
  const dag = edges.filter((e) => !back.has(e));
  const preds = new Map(ids.map((id) => [id, []]));
  const succs = new Map(ids.map((id) => [id, []]));
  for (const e of dag) { preds.get(e.to).push(e.from); succs.get(e.from).push(e.to); }

  // 最長路徑分層（Kahn）
  const indeg = new Map(ids.map((id) => [id, preds.get(id).length]));
  const rank = new Map(ids.map((id) => [id, 0]));
  const queue = ids.filter((id) => indeg.get(id) === 0);
  const topo = [];
  while (queue.length) {
    const u = queue.shift();
    topo.push(u);
    for (const v of succs.get(u)) {
      rank.set(v, Math.max(rank.get(v), rank.get(u) + 1));
      indeg.set(v, indeg.get(v) - 1);
      if (indeg.get(v) === 0) queue.push(v);
    }
  }
  // 來源節點往下游靠（避免很長的連線）
  for (const id of [...topo].reverse()) {
    if (preds.get(id).length || !succs.get(id).length) continue;
    rank.set(id, Math.max(0, Math.min(...succs.get(id).map((v) => rank.get(v))) - 1));
  }

  const nL = Math.max(0, ...ids.map((id) => rank.get(id))) + 1;
  const layers = Array.from({ length: nL }, () => []);
  for (const id of ids) layers[rank.get(id)].push(id);

  // 重心法排序（上下來回 4 次）
  const ord = new Map();
  const refresh = (L) => L.forEach((id, i) => ord.set(id, i));
  layers.forEach(refresh);
  const bary = (list, id) => (list.length ? list.reduce((a, v) => a + ord.get(v), 0) / list.length : ord.get(id));
  const sortLayer = (L, nb) => {
    const keyed = L.map((id, i) => ({ id, k: bary(nb.get(id), id), i }));
    keyed.sort((p, q) => p.k - q.k || p.i - q.i);
    L.splice(0, L.length, ...keyed.map((x) => x.id));
    refresh(L);
  };
  for (let it = 0; it < 4; it++) {
    for (let l = 1; l < nL; l++) sortLayer(layers[l], preds);
    for (let l = nL - 2; l >= 0; l--) sortLayer(layers[l], succs);
  }

  const lr = dir !== 'tb';
  const csize = (id) => (lr ? size.get(id).h : size.get(id).w);
  const CGAP = lr ? 18 : 26;
  const pos = new Map();
  const pack = (L, desired) => {
    const xs = [];
    L.forEach((id, k) => {
      let x = Number.isFinite(desired[k]) ? desired[k] : (k === 0 ? 0 : -Infinity);
      if (k > 0) x = Math.max(x, xs[k - 1] + (csize(L[k - 1]) + csize(id)) / 2 + CGAP);
      xs.push(x);
    });
    const def = L.map((_, k) => k).filter((k) => Number.isFinite(desired[k]));
    const shift = def.length ? def.reduce((a, k) => a + xs[k] - desired[k], 0) / def.length : (xs[0] + xs[xs.length - 1]) / 2;
    L.forEach((id, k) => pos.set(id, xs[k] - shift));
  };
  const mean = (list) => (list.length ? list.reduce((a, v) => a + pos.get(v), 0) / list.length : NaN);
  // 往下：對齊父節點
  for (let l = 0; l < nL; l++) pack(layers[l], layers[l].map((id) => mean(preds.get(id).filter((p) => pos.has(p)))));
  // 往上：沒有父節點的節點對齊子節點
  for (let l = nL - 2; l >= 0; l--) {
    const L = layers[l];
    if (!L.some((id) => !preds.get(id).length && succs.get(id).length)) continue;
    pack(L, L.map((id) => (!preds.get(id).length && succs.get(id).length ? mean(succs.get(id)) : pos.get(id))));
  }

  // 主軸
  const main = [];
  if (lr) {
    const colW = layers.map((L) => Math.max(0, ...L.map((id) => size.get(id).w)));
    const gap = layers.map((_, l) => {
      const labels = edges.filter((e) => Math.min(rank.get(e.from), rank.get(e.to)) === l).map(lw);
      return Math.max(48, ...labels.map((w) => w + 34));
    });
    let x = colW[0] / 2;
    for (let l = 0; l < nL; l++) {
      main.push(x);
      if (l < nL - 1) x += colW[l] / 2 + gap[l] + colW[l + 1] / 2;
    }
  } else {
    let y = H / 2;
    for (let l = 0; l < nL; l++) {
      main.push(y);
      const labeled = edges.some((e) => e.label && Math.min(rank.get(e.from), rank.get(e.to)) === l);
      y += H + (labeled ? 56 : 42);
    }
  }
  const outPos = new Map();
  for (const id of ids) {
    const m = main[rank.get(id)];
    const c = pos.get(id);
    outPos.set(id, lr ? { cx: m, cy: c } : { cx: c, cy: m });
  }
  return outPos;
}
