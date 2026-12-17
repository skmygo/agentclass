const fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const money = (cents) => fmt.format(cents / 100);
const formatDay = (iso) => new Date(iso).toISOString().slice(0, 10);

// First entry wins for duplicate skus, matching a linear search.
function indexMenu(menu) {
  const bySku = new Map();
  for (const m of menu) if (!bySku.has(m.sku)) bySku.set(m.sku, m);
  return bySku;
}

function orderTotal(bySku, order) {
  let total = 0;
  for (const line of order.lines) {
    const item = bySku.get(line.sku);
    total += (item ? item.price : 0) * line.qty;
  }
  return total;
}

function dailySales(bySku, orders) {
  const days = new Map();
  for (const o of orders) {
    const key = formatDay(o.at);
    const row = days.get(key) || { day: key, orders: 0, cents: 0 };
    row.orders++;
    row.cents += orderTotal(bySku, o);
    days.set(key, row);
  }
  return [...days.keys()].sort().map((k) => ({ day: k, orders: days.get(k).orders, total: money(days.get(k).cents) }));
}

function topItems(bySku, orders) {
  const sold = new Map();
  for (const line of orders.flatMap((o) => o.lines)) {
    const item = bySku.get(line.sku);
    if (!item) continue;
    const row = sold.get(line.sku) || { sku: line.sku, name: item.name, qty: 0 };
    row.qty += line.qty;
    sold.set(line.sku, row);
  }
  return [...sold.values()].sort((a, b) => b.qty - a.qty || (a.sku < b.sku ? -1 : 1)).slice(0, 5);
}

function customerSpend(bySku, orders) {
  const custs = new Map();
  for (const o of orders) {
    const c = custs.get(o.customer) || { customer: o.customer, orders: 0, cents: 0, last: o.at };
    c.orders++;
    c.cents += orderTotal(bySku, o);
    if (o.at > c.last) c.last = o.at;
    custs.set(o.customer, c);
  }
  return [...custs.keys()].sort((a, b) => a - b).map((id) => {
    const c = custs.get(id);
    return { customer: id, orders: c.orders, total: money(c.cents), last: formatDay(c.last) };
  });
}

export function buildReport(menu, orders) {
  const bySku = indexMenu(menu);
  return {
    daily: dailySales(bySku, orders),
    top: topItems(bySku, orders),
    customers: customerSpend(bySku, orders),
  };
}
