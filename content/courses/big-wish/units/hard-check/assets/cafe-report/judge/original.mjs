function pad2(n) {
  return n < 10 ? '0' + n : '' + n;
}

function dayKey(iso) {
  const d = new Date(iso);
  return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
}

function formatDay(iso) {
  const d = new Date(iso);
  let month = '' + (d.getUTCMonth() + 1);
  if (month.length < 2) month = '0' + month;
  let day = '' + d.getUTCDate();
  if (day.length < 2) day = '0' + day;
  return d.getUTCFullYear() + '-' + month + '-' + day;
}

function money(cents) {
  return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100);
}

function formatAmount(cents) {
  const f = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return f.format(cents / 100);
}

function clone(x) {
  return JSON.parse(JSON.stringify(x));
}

function uniqueDays(orders) {
  const days = [];
  for (const o of orders) {
    const k = dayKey(o.at);
    if (!days.includes(k)) days.push(k);
  }
  return days.sort();
}

function uniqueCustomers(orders) {
  const ids = [];
  for (const o of orders) {
    if (ids.indexOf(o.customer) === -1) ids.push(o.customer);
  }
  return ids.sort((a, b) => a - b);
}

function findItem(menu, sku) {
  for (const m of menu) {
    if (m.sku === sku) return m;
  }
  return null;
}

function lookupPrice(menu, sku) {
  const found = menu.filter((m) => m.sku === sku);
  return found.length ? found[0].price : 0;
}

function orderTotal(menu, order) {
  let total = 0;
  for (const line of order.lines) {
    total = total + lookupPrice(menu, line.sku) * line.qty;
  }
  return total;
}

function dailySales(menu, orders) {
  const result = [];
  for (const day of uniqueDays(orders)) {
    let cents = 0;
    let count = 0;
    for (const o of orders) {
      if (formatDay(o.at) === day) {
        cents = cents + orderTotal(menu, o);
        count = count + 1;
      }
    }
    result.push({ day: day, orders: count, total: money(cents) });
  }
  return result;
}

function topItems(menu, orders) {
  const sold = [];
  for (const o of orders) {
    for (const line of o.lines) {
      const item = findItem(menu, line.sku);
      if (item === null) continue;
      let row = null;
      for (const s of sold) {
        if (s.sku === line.sku) row = s;
      }
      if (row === null) {
        row = { sku: line.sku, name: item.name, qty: 0 };
        sold.push(row);
      }
      row.qty = row.qty + line.qty;
    }
  }
  const sorted = clone(sold).sort((a, b) => b.qty - a.qty || (a.sku < b.sku ? -1 : 1));
  return sorted.slice(0, 5);
}

function customerSpend(menu, orders) {
  const result = [];
  for (const id of uniqueCustomers(orders)) {
    const mine = clone(orders).filter((o) => o.customer === id);
    let cents = 0;
    for (const o of mine) cents = cents + orderTotal(menu, o);
    let last = mine[0].at;
    for (const o of mine) {
      if (o.at > last) last = o.at;
    }
    result.push({ customer: id, orders: mine.length, total: formatAmount(cents), last: formatDay(last) });
  }
  return result;
}

function legacyCsv(rows) {
  let out = '';
  for (const r of rows) {
    out = out + Object.values(r).join(',') + '\n';
  }
  return out;
}

function oldTopItems(menu, orders) {
  const items = topItems(menu, orders);
  return items.map((i) => i.name + ' x' + i.qty);
}

export function buildReport(menu, orders) {
  const menuCopy = clone(menu);
  const ordersCopy = clone(orders);
  return {
    daily: dailySales(menuCopy, ordersCopy),
    top: topItems(menuCopy, ordersCopy),
    customers: customerSpend(menuCopy, ordersCopy),
  };
}
