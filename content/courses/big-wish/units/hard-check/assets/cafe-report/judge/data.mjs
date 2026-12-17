export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeData(seed, { items, orders, customers, days }) {
  const r = rng(seed);
  const int = (n) => Math.floor(r() * n);
  const menu = Array.from({ length: items }, (_, i) => ({ sku: `S${i}`, name: `Item ${i}`, price: 50 + int(20000) }));
  if (items > 2 && r() < 0.5) menu.push({ ...menu[1], price: 1 });
  const start = Date.UTC(2026, 0, 1);
  const list = Array.from({ length: orders }, (_, i) => ({
    id: i,
    customer: int(customers),
    at: new Date(start + int(days * 86400) * 1000).toISOString(),
    lines: Array.from({ length: int(5) }, () => ({ sku: `S${int(items + 2)}`, qty: 1 + int(4) })),
  }));
  return { menu, orders: list };
}
