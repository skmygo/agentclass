export function subtotal(items) {
  return items.reduce((sum, i) => sum + i.price * i.qty, 0);
}

export function applyCoupon(cents, coupon) {
  if (!coupon) return cents;
  if (coupon.type === 'percent') return Math.round(cents * (1 - coupon.value / 100));
  if (coupon.type === 'amount') return cents - coupon.value;
  return cents;
}

export function splitBill(cents, people) {
  const share = Math.round(cents / people);
  return Array.from({ length: people }, () => share);
}

export function createOrder(items, coupon) {
  return { items, coupon, paid: applyCoupon(subtotal(items), coupon), refunded: 0, log: [] };
}

export function refundItem(order, index) {
  const item = order.items[index];
  const amount = applyCoupon(item.price * item.qty, order.coupon);
  order.refunded += amount;
  order.log.push({ index, amount });
  return amount;
}
