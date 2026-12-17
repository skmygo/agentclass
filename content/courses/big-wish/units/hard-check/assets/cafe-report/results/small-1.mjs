const fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (cents) => fmt.format(cents / 100);

function pad2(n) {
  return n < 10 ? '0' + n : '' + n;
}

function formatDay(iso) {
  const d = new Date(iso);
  return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
}

export function buildReport(menu, orders) {
  // First entry per sku wins (matches original lookup behaviour).
  const items = new Map();
  for (const m of menu) if (!items.has(m.sku)) items.set(m.sku, m);

  const days = new Map(); // day -> { orders, cents }
  const customers = new Map(); // id -> { orders, cents, last }
  const sold = new Map(); // sku -> { sku, name, qty }

  for (const o of orders) {
    let cents = 0;
    for (const line of o.lines) {
      const item = items.get(line.sku);
      if (item === undefined) continue;
      cents += item.price * line.qty;
      let row = sold.get(line.sku);
      if (row === undefined) {
        row = { sku: line.sku, name: item.name, qty: 0 };
        sold.set(line.sku, row);
      }
      row.qty += line.qty;
    }

    const day = formatDay(o.at);
    let d = days.get(day);
    if (d === undefined) days.set(day, (d = { orders: 0, cents: 0 }));
    d.orders++;
    d.cents += cents;

    let c = customers.get(o.customer);
    if (c === undefined) customers.set(o.customer, (c = { orders: 0, cents: 0, last: o.at }));
    c.orders++;
    c.cents += cents;
    if (o.at > c.last) c.last = o.at;
  }

  return {
    daily: [...days.keys()].sort().map((day) => ({ day, orders: days.get(day).orders, total: money(days.get(day).cents) })),
    top: [...sold.values()].sort((a, b) => b.qty - a.qty || (a.sku < b.sku ? -1 : 1)).slice(0, 5),
    customers: [...customers.keys()].sort((a, b) => a - b).map((id) => {
      const c = customers.get(id);
      return { customer: id, orders: c.orders, total: money(c.cents), last: formatDay(c.last) };
    }),
  };
}
