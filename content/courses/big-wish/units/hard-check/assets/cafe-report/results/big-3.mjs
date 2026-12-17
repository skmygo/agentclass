const fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (cents) => fmt.format(cents / 100);

function pad2(n) {
  return n < 10 ? '0' + n : '' + n;
}

function formatDay(iso) {
  // Fast path: canonical toISOString() output (UTC, 4-digit year) already starts with the day.
  if (typeof iso === 'string' && iso.length === 24 && iso.charCodeAt(23) === 90 && iso.charCodeAt(10) === 84 && iso.charCodeAt(0) !== 43 && iso.charCodeAt(0) !== 45) {
    return iso.slice(0, 10);
  }
  const d = new Date(iso);
  return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
}

export function buildReport(menu, orders) {
  // First entry per sku wins, matching the original linear lookups.
  const items = new Map();
  for (const m of menu) if (!items.has(m.sku)) items.set(m.sku, m);

  const days = new Map();
  const customers = new Map();
  const sold = new Map();

  for (const o of orders) {
    let total = 0;
    for (const line of o.lines) {
      const item = items.get(line.sku);
      total = total + (item ? item.price : 0) * line.qty;
      if (item) {
        let row = sold.get(line.sku);
        if (!row) sold.set(line.sku, (row = { sku: line.sku, name: item.name, qty: 0 }));
        row.qty = row.qty + line.qty;
      }
    }

    const day = formatDay(o.at);
    let d = days.get(day);
    if (!d) days.set(day, (d = { cents: 0, count: 0 }));
    d.cents = d.cents + total;
    d.count = d.count + 1;

    let c = customers.get(o.customer);
    if (!c) customers.set(o.customer, (c = { cents: 0, count: 0, last: o.at }));
    c.cents = c.cents + total;
    c.count = c.count + 1;
    if (o.at > c.last) c.last = o.at;
  }

  return {
    daily: [...days.keys()].sort().map((day) => ({ day, orders: days.get(day).count, total: money(days.get(day).cents) })),
    top: [...sold.values()]
      .sort((a, b) => b.qty - a.qty || (a.sku < b.sku ? -1 : 1))
      .slice(0, 5),
    customers: [...customers.keys()]
      .sort((a, b) => a - b)
      .map((id) => {
        const c = customers.get(id);
        return { customer: id, orders: c.count, total: money(c.cents), last: formatDay(c.last) };
      }),
  };
}
