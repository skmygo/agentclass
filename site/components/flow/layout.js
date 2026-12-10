// ac-flow 的版面計算（純函式，不碰 DOM；建置期 meta.mjs 也會 import 這支的工具函式）。

export const KINDS = ['req', 'res', 'err', 'note'];
export const KIND_LABELS = { req: '請求', res: '回應', err: '錯誤', note: '說明' };

const F_ACTOR = 13.5;
const F_MSG = 12.5;
const GUTTER = 30;     // 左側步驟編號欄
const PAD = 10;
const ACTOR_H = 34;
const TOP = ACTOR_H + 12;
const ROW = 50;
const SLANT = 12;      // 跨角色訊息往下斜一點，表示傳送需要時間

/** 行內 Markdown → 純文字（SVG 內的標籤用） */
export function plainText(s) {
  return String(s ?? '')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*\s][^*]*)\*/g, '$1')
    .replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1');
}

const round = (n) => Math.round(n * 10) / 10;

function arrowPath(tip, dir) {
  const [ux, uy] = dir;
  const bx = tip[0] - ux * 9, by = tip[1] - uy * 9;
  const px = -uy * 4.6, py = ux * 4.6;
  return `M${round(tip[0])} ${round(tip[1])} L${round(bx + px)} ${round(by + py)} L${round(bx - px)} ${round(by - py)} Z`;
}

/**
 * measure(text, sizePx, weight) → 寬度（px）。
 * 回傳 {width, height, actorH, actors:[{id,label,x,w}], messages:[{kind,label,lw,d,arrow,lx,ly,anchor,top,bottom,cy,points,minX,maxX,...}]}
 */
export function layoutFlow(data, measure) {
  const actors = data.actors.map((a) => {
    const label = plainText(a.label || a.id);
    return { id: a.id, label, w: Math.ceil(Math.max(76, measure(label, F_ACTOR, 600) + 28)) };
  });
  const idx = new Map(actors.map((a, i) => [a.id, i]));
  const n = actors.length;
  const msgs = data.messages.map((m) => {
    const to = m.to ?? m.from;
    const kind = KINDS.includes(m.kind) ? m.kind : 'req';
    const label = plainText(m.label ?? '');
    const lw = label ? Math.ceil(measure(label, F_MSG, 600) + 12) : 0;
    return { a: idx.get(m.from), b: idx.get(to), kind, label, lw };
  });

  // 角色間距：容得下最長的訊息標籤
  let gap = Math.max(124, ...actors.map((a) => a.w + 28));
  for (const m of msgs) {
    if (m.a == null || m.b == null) continue;
    const span = Math.abs(m.a - m.b);
    if (m.kind === 'note') { if (span) gap = Math.max(gap, (m.lw - 36) / span); }
    else if (span === 0) { if (n > 1) gap = Math.max(gap, 44 + m.lw + 10); }
    else gap = Math.max(gap, (m.lw + 40) / span);
  }
  gap = Math.ceil(gap);
  const xs = actors.map((a, i) => i * gap);

  const out = msgs.map((m, i) => {
    const top = TOP + i * ROW;
    const xa = xs[m.a ?? 0], xb = xs[m.b ?? m.a ?? 0];
    const r = { kind: m.kind, label: m.label, lw: m.lw, top, bottom: top + ROW };
    if (m.kind === 'note') {
      const lo = Math.min(xa, xb), hi = Math.max(xa, xb);
      let bx = lo - 34, bw = hi - lo + 68;
      const need = Math.max(m.lw + 20, 96);
      if (bw < need) { bx -= (need - bw) / 2; bw = need; }
      Object.assign(r, { bx, by: top + 11, bw, bh: 28, cy: top + 25, minX: bx, maxX: bx + bw, points: null });
    } else if (m.a === m.b) {
      // 內部處理：小迴圈畫在生命線右側；最右邊的角色改畫在左側，免得把圖撐寬
      const sd = n > 1 && m.a === n - 1 ? -1 : 1;
      const y1 = top + 16, y2 = y1 + 20;
      Object.assign(r, {
        d: `M${round(xa)} ${round(y1)} H${round(xa + 28 * sd)} V${round(y2)} H${round(xa + 10 * sd)}`,
        arrow: arrowPath([xa + 2 * sd, y2], [-sd, 0]),
        lx: xa + 38 * sd, ly: y1 + 10, anchor: sd > 0 ? 'start' : 'end', cy: y1 + 10,
        points: [[xa, y1], [xa + 28 * sd, y1], [xa + 28 * sd, y2], [xa + 3 * sd, y2]],
        minX: sd > 0 ? xa - 4 : xa - 42 - m.lw, maxX: sd > 0 ? xa + 42 + m.lw : xa + 4,
      });
    } else {
      const y1 = top + 26, y2 = y1 + SLANT;
      const len = Math.hypot(xb - xa, y2 - y1);
      const ux = (xb - xa) / len, uy = (y2 - y1) / len;
      const end = [xb - ux * 7, y2 - uy * 7];
      const midY = (y1 + y2) / 2;
      const span = Math.abs(xb - xa);
      const ly = midY - (SLANT * (m.lw / 2)) / span - 11.5;
      Object.assign(r, {
        d: `M${round(xa)} ${round(y1)} L${round(end[0])} ${round(end[1])}`,
        arrow: arrowPath([xb, y2], [ux, uy]),
        lx: (xa + xb) / 2, ly, anchor: 'middle', cy: midY,
        points: [[xa, y1], [xb - ux * 4, y2 - uy * 4]],
        minX: Math.min(xa, xb, (xa + xb) / 2 - m.lw / 2), maxX: Math.max(xa, xb, (xa + xb) / 2 + m.lw / 2),
      });
    }
    return r;
  });

  // 外框：把所有東西平移到 GUTTER 右邊
  let minX = Math.min(...actors.map((a, i) => xs[i] - a.w / 2), ...out.map((m) => m.minX));
  let maxX = Math.max(...actors.map((a, i) => xs[i] + a.w / 2), ...out.map((m) => m.maxX));
  const dx = GUTTER + PAD - minX;
  const width = maxX - minX + GUTTER + PAD * 2;
  const height = TOP + msgs.length * ROW + 10;
  const shiftPath = (d) => d.replace(/([MLHV])\s*(-?[\d.]+)(?:\s+(-?[\d.]+))?/g, (all, c, a, b) => {
    if (c === 'H') return `H${round(Number(a) + dx)}`;
    if (c === 'V') return `V${a}`;
    return `${c}${round(Number(a) + dx)} ${b}`;
  });
  for (const m of out) {
    m.minX += dx; m.maxX += dx;
    if (m.kind === 'note') { m.bx += dx; continue; }
    m.d = shiftPath(m.d);
    m.arrow = shiftPath(m.arrow);
    m.lx += dx;
    m.points = m.points.map(([x, y]) => [x + dx, y]);
  }
  return {
    width, height, actorH: ACTOR_H,
    actors: actors.map((a, i) => ({ ...a, x: xs[i] + dx })),
    messages: out,
  };
}
