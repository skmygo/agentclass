// 咖啡店結帳程式的兩個版本：buggy 是原本的（5 個測試全過，但有沒寫明的規則會被打破），fixed 是修好的。
// 程式碼和下載檔（units/ten-thousand-bots/assets/cafe-checkout/）裡的 checkout.mjs、checkout.fixed.mjs 一字不差，
// 只拿掉 export、外面包一層。buggy 的問題是刻意留著的，請不要順手修好。
//
// 兩個版本都有：
// - subtotal(items)：小計。items 是 [{ price, qty }]，金額都是整數
// - applyCoupon(金額, coupon)：coupon 是 null、{ type: 'percent', value } 或 { type: 'amount', value }
// - splitBill(金額, 人數)：回每個人要付多少，[整數, …]
// - createOrder(items, coupon)：回 { items, coupon, paid, refunded, log }
// - refundItem(order, 第幾項)：從 0 起算；回這次退多少，並累加到 order.refunded

// ==== buggy：原本的程式 ====
export const buggy = (() => {
function subtotal(items) {
  return items.reduce((sum, i) => sum + i.price * i.qty, 0);
}

function applyCoupon(cents, coupon) {
  if (!coupon) return cents;
  if (coupon.type === 'percent') return Math.round(cents * (1 - coupon.value / 100));
  if (coupon.type === 'amount') return cents - coupon.value;
  return cents;
}

function splitBill(cents, people) {
  const share = Math.round(cents / people);
  return Array.from({ length: people }, () => share);
}

function createOrder(items, coupon) {
  return { items, coupon, paid: applyCoupon(subtotal(items), coupon), refunded: 0, log: [] };
}

function refundItem(order, index) {
  const item = order.items[index];
  const amount = applyCoupon(item.price * item.qty, order.coupon);
  order.refunded += amount;
  order.log.push({ index, amount });
  return amount;
}
return { subtotal, applyCoupon, splitBill, createOrder, refundItem };
})();

// ==== fixed：修好的版本 ====
export const fixed = (() => {
function subtotal(items) {
  return items.reduce((sum, i) => sum + i.price * i.qty, 0);
}

function applyCoupon(cents, coupon) {
  if (!coupon) return cents;
  if (coupon.type === 'percent') return Math.round(cents * (1 - coupon.value / 100));
  if (coupon.type === 'amount') return Math.max(0, cents - coupon.value);
  return cents;
}

function allocate(total, weights) {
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

function splitBill(cents, people) {
  if (!Number.isInteger(people) || people < 1) throw new RangeError('至少要有一個人分帳');
  return allocate(cents, Array.from({ length: people }, () => 1));
}

function createOrder(items, coupon) {
  const lines = items.map((i) => ({ ...i }));
  const paid = applyCoupon(subtotal(lines), coupon);
  return { items: lines, coupon, paid, shares: allocate(paid, lines.map((i) => i.price * i.qty)), refunded: 0, log: [] };
}

function refundItem(order, index) {
  if (!(index in order.items)) throw new RangeError(`訂單沒有第 ${index} 項`);
  if (order.log.some((r) => r.index === index)) return 0;
  const amount = order.shares[index];
  order.refunded += amount;
  order.log.push({ index, amount });
  return amount;
}
return { subtotal, applyCoupon, splitBill, createOrder, refundItem };
})();
