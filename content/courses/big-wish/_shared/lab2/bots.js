// 隨機機器人：每個機器人去咖啡店買東西、用優惠、分帳、退款，看會不會打破規則。
// 亂數產生器與取數順序和下載檔裡的 bots.mjs 完全相同，所以同一個種子編號在網頁和終端機會做同樣的事。

export const RULES = ['付的錢不能是負的', '分帳加起來要等於總額', '退款不能是負的', '退的錢不能比付的多'];

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 放出一個機器人。回傳 { rule, steps, events }：
 * - rule：它打破的規則（RULES 其中一條）；沒有打破任何規則時是 null
 * - steps：它做過的事，一步一句，和 bots.mjs --seed 印出來的字相同；打破規則時，最後一句就是出事的那一步
 * - events：同樣的步驟，但是是資料（長度和 steps 相同），要自己排版時用
 */
export function play(shop, seed) {
  const r = rng(seed);
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const steps = [];
  const events = [];
  const items = Array.from({ length: int(1, 4) }, () => ({ price: int(1, 300), qty: int(1, 3) }));
  const kind = int(0, 2);
  const coupon = kind === 0 ? null : kind === 1 ? { type: 'percent', value: int(1, 100) } : { type: 'amount', value: int(1, 400) };
  steps.push(`買 ${items.map((i) => `${i.price}x${i.qty}`).join(' + ')}，優惠 ${coupon ? `${coupon.type} ${coupon.value}` : '無'}`);
  events.push({ type: 'buy', items, coupon, subtotal: shop.subtotal(items) });
  const order = shop.createOrder(items, coupon);
  steps.push(`付了 ${order.paid}`);
  events.push({ type: 'pay', paid: order.paid });
  if (order.paid < 0) return { rule: '付的錢不能是負的', steps, events };
  const people = int(1, 6);
  const shares = shop.splitBill(order.paid, people);
  const collected = shares.reduce((a, b) => a + b, 0);
  steps.push(`${people} 人分帳，收到 ${collected}`);
  events.push({ type: 'split', people, shares, collected, paid: order.paid });
  if (collected !== order.paid) return { rule: '分帳加起來要等於總額', steps, events };
  for (let i = int(0, 6); i > 0; i--) {
    const index = int(0, items.length - 1);
    const amount = shop.refundItem(order, index);
    steps.push(`退第 ${index + 1} 項，退了 ${amount}，累計 ${order.refunded}`);
    events.push({ type: 'refund', index, amount, refunded: order.refunded, paid: order.paid });
    if (amount < 0) return { rule: '退款不能是負的', steps, events };
    if (order.refunded > order.paid) return { rule: '退的錢不能比付的多', steps, events };
  }
  return { rule: null, steps, events };
}

/**
 * 分批放出 total 個機器人（種子編號 1 到 total），每一批結束時交出 { done, broken }，畫面才不會卡住：
 *   for (const { done, broken } of sweepInBatches(shop, 10000)) { 更新畫面; await new Promise(requestAnimationFrame); }
 * broken 的格式和 sweep() 的回傳值相同；最後一批的 done 等於 total。
 */
export function* sweepInBatches(shop, total, size = 500) {
  const found = new Map();
  for (let seed = 1; seed <= total; seed++) {
    const { rule, steps } = play(shop, seed);
    if (rule) {
      const b = found.get(rule) ?? { count: 0, seed, length: Infinity };
      b.count++;
      if (steps.length < b.length) { b.seed = seed; b.length = steps.length; }
      found.set(rule, b);
    }
    if (seed % size === 0 || seed === total) {
      yield { done: seed, broken: [...found].map(([name, b]) => ({ rule: name, count: b.count, seed: b.seed })) };
    }
  }
}

/**
 * 一次放完 total 個機器人。回傳被打破的規則：[{ rule, count, seed }]
 * count 是幾個機器人打破了它；seed 是步驟最短的那個機器人，拿去給 play() 就能重播。沒有規則被打破時是空陣列。
 */
export function sweep(shop, total) {
  let broken = [];
  for (const batch of sweepInBatches(shop, total, total)) broken = batch.broken;
  return broken;
}
