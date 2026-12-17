const fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (cents) => fmt.format(cents / 100);

function pad2(n) {
  return n < 10 ? '0' + n : '' + n;
}

const ISO_Z = /^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d:[0-5]\d\.\d{3}Z$/;
const dayCache = new Map();

function formatDay(iso) {
  // Canonical UTC ISO strings: the day is determined by the date prefix.
  if (typeof iso === 'string' && iso.length === 24 && ISO_Z.test(iso)) {
    const key = iso.slice(0, 10);
    let v = dayCache.get(key);
    if (v === undefined) {
      v = slowDay(key + 'T00:00:00.000Z');
      dayCache.set(key, v);
    }
    return v;
  }
  return slowDay(iso);
}

function slowDay(iso) {
  const d = new Date(iso);
  return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
}

export function buildReport(menu, orders) {
  // First menu entry per sku wins (matches the original lookups).
  const items = new Map();
  for (const m of menu) if (!items.has(m.sku)) items.set(m.sku, m);

  const days = new Map();
  const sold = new Map();
  const custs = new Map();

  for (const o of orders) {
    let total = 0;
    for (const line of o.lines) {
      const item = items.get(line.sku);
      if (item === undefined) continue;
      total += item.price * line.qty;
      const row = sold.get(line.sku);
      if (row === undefined) sold.set(line.sku, { sku: line.sku, name: item.name, qty: line.qty });
      else row.qty += line.qty;
    }

    const day = formatDay(o.at);
    const d = days.get(day);
    if (d === undefined) days.set(day, { cents: total, count: 1 });
    else { d.cents += total; d.count++; }

    const c = custs.get(o.customer);
    if (c === undefined) custs.set(o.customer, { cents: total, count: 1, last: o.at });
    else {
      c.cents += total;
      c.count++;
      if (o.at > c.last) c.last = o.at;
    }
  }

  const daily = [...days.keys()].sort().map((day) => {
    const d = days.get(day);
    return { day, orders: d.count, total: money(d.cents) };
  });

  const top = [...sold.values()]
    .sort((a, b) => b.qty - a.qty || (a.sku < b.sku ? -1 : 1))
    .slice(0, 5);

  const customers = [...custs.keys()].sort((a, b) => a - b).map((id) => {
    const c = custs.get(id);
    return { customer: id, orders: c.count, total: money(c.cents), last: formatDay(c.last) };
  });

  return { daily, top, customers };
}
