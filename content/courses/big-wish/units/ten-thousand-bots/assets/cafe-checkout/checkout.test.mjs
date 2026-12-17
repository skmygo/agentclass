import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCoupon, createOrder, refundItem, splitBill, subtotal } from './checkout.mjs';

const items = [{ name: 'latte', price: 12000, qty: 1 }, { name: 'cake', price: 8000, qty: 2 }];

test('subtotal adds price times quantity', () => assert.equal(subtotal(items), 28000));
test('percent coupon', () => assert.equal(applyCoupon(10000, { type: 'percent', value: 10 }), 9000));
test('amount coupon', () => assert.equal(applyCoupon(10000, { type: 'amount', value: 3000 }), 7000));
test('split between two people', () => assert.deepEqual(splitBill(10000, 2), [5000, 5000]));
test('refund one item', () => {
  const order = createOrder(items, { type: 'percent', value: 10 });
  assert.equal(refundItem(order, 0), 10800);
  assert.equal(order.refunded, 10800);
});
