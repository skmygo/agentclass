export function subtotal(items) {
  return items.reduce((sum, i) => sum + i.price * i.qty, 0);
}

export function applyCoupon(cents, coupon) {
  if (!coupon) return cents;
  if (coupon.type === 'percent') return Math.round(cents * (1 - coupon.value / 100));
  if (coupon.type === 'amount') return Math.max(0, cents - coupon.value);
  return cents;
}

export function allocate(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  let seen = 0;
  let given = 0;
  return weights.map((w) => {
    seen += w;
    const upTo = sum === 0 ? 0 : Math.round((total * seen) / sum);
    const share = upTo - given;
    given = upTo;
    return share;
  });
}

export function splitBill(cents, people) {
  if (!Number.isInteger(people) || people < 1) throw new RangeError('至少要有一個人分帳');
  return allocate(cents, Array.from({ length: people }, () => 1));
}

export function createOrder(items, coupon) {
  const lines = items.map((i) => ({ ...i }));
  const paid = applyCoupon(subtotal(lines), coupon);
  return { items: lines, coupon, paid, shares: allocate(paid, lines.map((i) => i.price * i.qty)), refunded: 0, log: [] };
}

export function refundItem(order, index) {
  if (!(index in order.items)) throw new RangeError(`訂單沒有第 ${index} 項`);
  if (order.log.some((r) => r.index === index)) return 0;
  const amount = order.shares[index];
  order.refunded += amount;
  order.log.push({ index, amount });
  return amount;
}
