import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const shop = await import(pathToFileURL(resolve(opt('--file', 'checkout.mjs'))).href);
const total = Number(opt('--bots', 10000));
const replay = opt('--seed', null);

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function play(seed) {
  const r = rng(seed);
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const steps = [];
  const items = Array.from({ length: int(1, 4) }, () => ({ price: int(1, 300), qty: int(1, 3) }));
  const kind = int(0, 2);
  const coupon = kind === 0 ? null : kind === 1 ? { type: 'percent', value: int(1, 100) } : { type: 'amount', value: int(1, 400) };
  steps.push(`買 ${items.map((i) => `${i.price}x${i.qty}`).join(' + ')}，優惠 ${coupon ? `${coupon.type} ${coupon.value}` : '無'}`);
  const order = shop.createOrder(items, coupon);
  steps.push(`付了 ${order.paid}`);
  if (order.paid < 0) return { rule: '付的錢不能是負的', steps };
  const people = int(1, 6);
  const shares = shop.splitBill(order.paid, people);
  steps.push(`${people} 人分帳，收到 ${shares.reduce((a, b) => a + b, 0)}`);
  if (shares.reduce((a, b) => a + b, 0) !== order.paid) return { rule: '分帳加起來要等於總額', steps };
  for (let i = int(0, 6); i > 0; i--) {
    const index = int(0, items.length - 1);
    const amount = shop.refundItem(order, index);
    steps.push(`退第 ${index + 1} 項，退了 ${amount}，累計 ${order.refunded}`);
    if (amount < 0) return { rule: '退款不能是負的', steps };
    if (order.refunded > order.paid) return { rule: '退的錢不能比付的多', steps };
  }
  return { rule: null, steps };
}

if (replay !== null) {
  const { rule, steps } = play(Number(replay));
  console.log(steps.join('\n'));
  console.log(rule ? `破壞規則：${rule}` : '沒有破壞任何規則');
  process.exit(rule ? 1 : 0);
}

const broken = new Map();
const start = Date.now();
for (let seed = 1; seed <= total; seed++) {
  const { rule, steps } = play(seed);
  if (!rule) continue;
  const b = broken.get(rule) ?? { count: 0, seed, length: Infinity };
  b.count++;
  if (steps.length < b.length) { b.seed = seed; b.length = steps.length; }
  broken.set(rule, b);
}
console.log(`${total} 個機器人，${Date.now() - start} ms`);
for (const [rule, b] of broken) console.log(`✗ ${rule}：${b.count} 個機器人弄壞，重播 --seed ${b.seed}`);
if (!broken.size) console.log('✓ 沒有人弄壞任何規則');
process.exitCode = broken.size ? 1 : 0;
