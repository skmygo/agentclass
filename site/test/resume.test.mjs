import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LINE, STARTED, capture, resolve, validPos, shouldOffer } from '../client/resume.js';

// 內文：前言、小節一（互動＋一段字）、收起來的區塊、小節二（測驗）
const page = ({ widget = 1000, body = 400 } = {}) => {
  const a = body + 200;
  const b = a + 60;
  const c = b + widget;
  const d = c + 500;
  return [{ id: '', top: body }, { id: null, top: body }, { id: 'one', top: a }, { id: null, top: b }, { id: null, top: c },
    { id: null, top: null }, { id: 'two', top: d }, { id: null, top: d + 60 }];
};

test('capture：記下小節 id、位移與小節裡的第幾個區塊；resolve 在同一個版面上回到同一處', () => {
  const items = page();
  const y = items[4].top + 30;
  assert.deepEqual(capture(items, y), { id: 'one', dy: y - items[2].top, n: 2, e: 30 });
  for (const at of [0, 100, 300, 700, 1500, 1900, 2300, 5000]) {
    assert.equal(resolve(items, capture(items, at)), at, `y=${at}`);
  }
});

test('resolve：上方的互動展開或縮回時，位置跟著小節走', () => {
  const open = page({ widget: 1500, body: 900 });
  const closed = page({ widget: 300, body: 400 });
  const inQuiz = open[7].top + 80;
  assert.equal(resolve(closed, capture(open, inQuiz)), closed[7].top + 80);
  // 同一節裡、上方的互動變矮：仍然停在同一段字
  const inText = open[4].top + 20;
  assert.equal(resolve(closed, capture(open, inText)), closed[4].top + 20);
  // 讀到一半的互動自己變矮：停在它的結尾，不會跑到後面的內容
  const inWidget = open[3].top + 1200;
  assert.equal(resolve(closed, capture(open, inWidget)), closed[4].top - LINE);
});

test('resolve：內容改版後退回小節＋位移；小節不見了或記號不完整時回傳 null', () => {
  const items = page();
  assert.equal(resolve(items, { id: 'one', dy: 200, n: 9, e: 0 }), items[2].top + 200);
  assert.equal(resolve(items, { id: 'one', dy: 99999, n: 9, e: 0 }), items[6].top - LINE);
  assert.equal(resolve(items, { id: 'gone', dy: 0, n: 0, e: 0 }), null);
  for (const bad of [null, undefined, 42, 'x', {}, { id: 'one' }, { id: 'one', dy: NaN, n: 0, e: 0 }, { id: 'one', dy: 0, n: -1, e: 0 }]) {
    assert.equal(validPos(bad), false);
    assert.equal(resolve(items, bad), null);
  }
});

test('shouldOffer：讀到一半才提示；剛開始、已完成、舊紀錄（沒有 pos）都不提示', () => {
  const pos = { id: 'one', dy: 0, n: 0, e: 0 };
  const vh = 600;
  const deep = vh * STARTED + 1;
  assert.equal(shouldOffer({ read: 40, pos }, deep, vh), true);
  assert.equal(shouldOffer({ read: 5, pos }, vh, vh), false);
  assert.equal(shouldOffer({ read: 100, done: true, pos }, deep, vh), false);
  assert.equal(shouldOffer({ read: 42, at: '2026-12-01T00:00:00Z' }, null, vh), false);
  assert.equal(shouldOffer({ read: 42, pos }, null, vh), false);
  assert.equal(shouldOffer({ pos: { ...pos, id: '' } }, deep, vh), false);
  assert.equal(shouldOffer(undefined, null, vh), false);
});
