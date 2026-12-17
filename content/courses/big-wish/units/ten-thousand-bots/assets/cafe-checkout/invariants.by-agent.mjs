// Implicit invariants of checkout.mjs.
// Part A: property tests (seeded PRNG, reproducible). A rule that holds passes;
//         a rule that is violated FAILS and prints the first counterexample found.
// Part B: hard-coded minimal counterexamples ("CE-*"). They PASS while the bug exists
//         (they assert the violation). When checkout.mjs is fixed they turn red: delete them then.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCoupon, createOrder, refundItem, splitBill, subtotal } from './checkout.mjs';

const N = 20000;
function rng(seed) { // mulberry32
  return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const R = rng(20261218);
const int = (lo, hi) => lo + Math.floor(R() * (hi - lo + 1));
const genItems = () => Array.from({ length: int(0, 5) }, () => ({ name: 'x', price: int(0, 20000), qty: int(0, 5) }));
const genCoupon = () => R() < 0.2 ? null
  : R() < 0.5 ? { type: 'percent', value: int(0, 100) } : { type: 'amount', value: int(0, 30000) };

// Run fn(case) for N random cases; fn returns a string when the rule is broken.
function forAll(gen, check) {
  for (let i = 0; i < N; i++) {
    const c = gen(); const bad = check(c);
    if (bad) assert.fail(`counterexample #${i}: ${JSON.stringify(c)} -> ${bad}`);
  }
}

// ---------- Part A: invariants ----------
test('R1 subtotal is a non-negative integer and 0 for empty cart', () => {
  assert.equal(subtotal([]), 0);
  forAll(genItems, (it) => { const s = subtotal(it); return Number.isInteger(s) && s >= 0 ? '' : `got ${s}`; });
});

test('R2 subtotal is additive over carts and order-independent', () => {
  forAll(() => [genItems(), genItems()], ([a, b]) =>
    subtotal([...a, ...b]) === subtotal(a) + subtotal(b) && subtotal([...a].reverse()) === subtotal(a) ? '' : 'differs');
});

test('R3 applyCoupon never mutates its inputs', () => {
  forAll(genCoupon, (c) => { const s = JSON.stringify(c); applyCoupon(5000, c); return JSON.stringify(c) === s ? '' : 'mutated'; });
});

test('R4 valid coupon never raises the price (result <= input)', () => {
  forAll(() => ({ cents: int(0, 100000), c: genCoupon() }), ({ cents, c }) => applyCoupon(cents, c) <= cents ? '' : 'raised');
});

test('R5 applyCoupon result is an integer', () => {
  forAll(() => ({ cents: int(0, 100000), c: genCoupon() }), ({ cents, c }) => Number.isInteger(applyCoupon(cents, c)) ? '' : 'non-int');
});

test('R6 applyCoupon result is never negative (cannot owe the customer money)', () => {
  forAll(() => ({ cents: int(0, 100000), c: genCoupon() }), ({ cents, c }) => applyCoupon(cents, c) >= 0 ? '' : `got ${applyCoupon(cents, c)}`);
});

test('R7 applyCoupon is monotonic: more cents never gives a cheaper result', () => {
  forAll(() => ({ a: int(0, 100000), d: int(0, 5000), c: genCoupon() }), ({ a, d, c }) =>
    applyCoupon(a, c) <= applyCoupon(a + d, c) ? '' : 'not monotonic');
});

test('R8 percent 0 is identity, percent 100 is free', () => {
  forAll(() => int(0, 100000), (x) => applyCoupon(x, { type: 'percent', value: 0 }) === x && applyCoupon(x, { type: 'percent', value: 100 }) === 0 ? '' : 'bad');
});

test('R9 splitBill shares add up to the bill (nobody is over/under-charged in total)', () => {
  forAll(() => ({ cents: int(0, 100000), p: int(1, 12) }), ({ cents, p }) => {
    const s = splitBill(cents, p).reduce((a, b) => a + b, 0); return s === cents ? '' : `sum ${s}, off by ${s - cents}`; });
});

test('R10 splitBill returns exactly `people` shares, each an integer, within 1 cent of each other', () => {
  forAll(() => ({ cents: int(0, 100000), p: int(1, 12) }), ({ cents, p }) => {
    const s = splitBill(cents, p);
    return s.length === p && s.every(Number.isInteger) && Math.max(...s) - Math.min(...s) <= 1 ? '' : 'bad shape'; });
});

test('R11 splitBill with 0 people must not silently lose the bill', () => {
  assert.throws(() => splitBill(10000, 0), 'expected a thrown error, got ' + JSON.stringify(safe(() => splitBill(10000, 0))));
});

test('R12 refunding every item once returns exactly what was paid', () => {
  forAll(() => ({ it: genItems(), c: genCoupon() }), ({ it, c }) => {
    const o = createOrder(it, c); it.forEach((_, i) => refundItem(o, i));
    return o.refunded === o.paid ? '' : `paid ${o.paid}, refunded ${o.refunded}`; });
});

test('R13 total refunded never exceeds paid', () => {
  forAll(() => ({ it: genItems(), c: genCoupon() }), ({ it, c }) => {
    const o = createOrder(it, c); it.forEach((_, i) => refundItem(o, i));
    return o.refunded <= o.paid ? '' : `paid ${o.paid}, refunded ${o.refunded}`; });
});

test('R14 a single refund is never negative', () => {
  forAll(() => ({ it: genItems().concat([{ price: 1000, qty: 1 }]), c: genCoupon() }), ({ it, c }) => {
    const o = createOrder(it, c); const a = refundItem(o, it.length - 1); return a >= 0 ? '' : `refund ${a}`; });
});

test('R15 the same item cannot be refunded twice', () => {
  const o = createOrder([{ price: 1000, qty: 1 }], null);
  refundItem(o, 0);
  assert.throws(() => refundItem(o, 0), 'second refund of the same line was accepted; refunded=' + o.refunded);
});

test('R16 refund bookkeeping: order.refunded equals sum of log, returned value equals logged amount', () => {
  forAll(() => ({ it: genItems(), c: genCoupon() }), ({ it, c }) => {
    const o = createOrder(it, c); let ok = true;
    it.forEach((_, i) => { const a = refundItem(o, i); ok = ok && o.log.at(-1).amount === a && o.log.at(-1).index === i; });
    return ok && o.refunded === o.log.reduce((s, l) => s + l.amount, 0) ? '' : 'inconsistent'; });
});

test('R17 createOrder with no coupon: paid equals subtotal; paid never exceeds subtotal', () => {
  forAll(() => ({ it: genItems(), c: genCoupon() }), ({ it, c }) => {
    const o = createOrder(it, c); return o.paid <= subtotal(it) && (c ? true : o.paid === subtotal(it)) && o.refunded === 0 && o.log.length === 0 ? '' : 'bad'; });
});

test('R18 an order is a snapshot: mutating the caller\'s cart afterwards must not change refunds', () => {
  const cart = [{ price: 1000, qty: 1 }];
  const o = createOrder(cart, null);
  cart[0].price = 99999; cart.push({ price: 5, qty: 1 });
  assert.equal(refundItem(o, 0), 1000, 'order shares cart object with caller');
});

test('R19 refunding a non-existent line gives a clear domain error, not a TypeError', () => {
  const o = createOrder([{ price: 1000, qty: 1 }], null);
  assert.throws(() => refundItem(o, 5), (e) => !(e instanceof TypeError), 'TypeError leaked: ' + String(safe(() => refundItem(o, 5))));
});

function safe(fn) { try { return fn(); } catch (e) { return e.constructor.name + ': ' + e.message; } }

// ---------- Part B: minimal, re-runnable counterexamples (pass = bug still present) ----------
test('CE-R6 amount coupon larger than bill gives a negative price', () => {
  assert.equal(applyCoupon(100, { type: 'amount', value: 101 }), -1);
});
test('CE-R9 splitBill(100, 3) charges 99 in total', () => {
  assert.deepEqual(splitBill(100, 3), [33, 33, 33]);
});
test('CE-R11 splitBill with 0 people returns [] (bill vanishes)', () => {
  assert.deepEqual(splitBill(10000, 0), []);
});
test('CE-R12 amount coupon is subtracted per line: full refund returns 0 of 1000 paid', () => {
  // two lines 1000 + 1000, coupon 1000 off -> paid 1000, but each line refunds 0 -> total 0 (under)
  const o = createOrder([{ price: 1000, qty: 1 }, { price: 1000, qty: 1 }], { type: 'amount', value: 1000 });
  refundItem(o, 0); refundItem(o, 1);
  assert.equal(o.paid, 1000); assert.equal(o.refunded, 0);
});
test('CE-R13 percent rounding over-refunds: two 1-cent lines, 50% off -> paid 1, refunded 2', () => {
  const o = createOrder([{ price: 1, qty: 1 }, { price: 1, qty: 1 }], { type: 'percent', value: 50 });
  refundItem(o, 0); refundItem(o, 1);
  assert.equal(o.paid, 1); assert.equal(o.refunded, 2);
});
test('CE-R14 amount coupon makes a small line refund negative', () => {
  const o = createOrder([{ price: 5000, qty: 1 }, { price: 50, qty: 1 }], { type: 'amount', value: 100 });
  assert.equal(refundItem(o, 1), -50);
});
test('CE-R15 double refund doubles the money back', () => {
  const o = createOrder([{ price: 1000, qty: 1 }], null);
  refundItem(o, 0); refundItem(o, 0);
  assert.equal(o.refunded, 2000); assert.equal(o.paid, 1000);
});
test('CE-R18 order aliases the caller cart', () => {
  const cart = [{ price: 1000, qty: 1 }];
  const o = createOrder(cart, null);
  cart[0].price = 99999;
  assert.equal(refundItem(o, 0), 99999);
});
test('CE-R19 refund of missing index throws TypeError', () => {
  assert.throws(() => refundItem(createOrder([], null), 0), TypeError);
});
