const fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (cents) => fmt.format(cents / 100);

function pad2(n) {
  return n < 10 ? '0' + n : '' + n;
}

const ISO_Z = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/;
const dayCache = new Map();

function formatDay(iso) {
  // Plain UTC ISO strings: the date part is the UTC day (validated once per day prefix).
  if (typeof iso === 'string' && ISO_Z.test(iso)) {
    const p = iso.slice(0, 10);
    let r = dayCache.get(p);
    if (r === undefined) {
      r = slowDay(p + 'T00:00:00Z');
      dayCache.set(p, r);
    }
    return r;
  }
  return slowDay(iso);
}

function slowDay(iso) {
  const d = new Date(iso);
  return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
}

export function buildReport(menu, orders) {
  // First menu entry wins for duplicate skus.
  const items = new Map();
  for (const m of menu) if (!items.has(m.sku)) items.set(m.sku, m);

  const days = new Map();
  const custs = new Map();
  const sold = new Map();

  for (const o of orders) {
    let total = 0;
    for (const line of o.lines) {
      const item = items.get(line.sku);
      if (item === undefined) continue;
      total += item.price * line.qty;
      let row = sold.get(line.sku);
      if (row === undefined) {
        row = { sku: line.sku, name: item.name, qty: 0 };
        sold.set(line.sku, row);
      }
      row.qty += line.qty;
    }

    const day = formatDay(o.at);
    let d = days.get(day);
    if (d === undefined) days.set(day, (d = { cents: 0, count: 0 }));
    d.cents += total;
    d.count++;

    let c = custs.get(o.customer);
    if (c === undefined) custs.set(o.customer, (c = { cents: 0, count: 0, last: o.at }));
    c.cents += total;
    c.count++;
    if (o.at > c.last) c.last = o.at;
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
