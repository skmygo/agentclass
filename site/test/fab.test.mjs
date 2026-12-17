import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fabWanted, trackScroll } from '../client/toc.js';

const base = { y: 5000, max: 12000, vh: 660, up: false, open: false, focused: false, covering: () => false };

test('fabWanted：往下捲收起，往上捲或在頁尾附近才出現；頁首附近不出現', () => {
  assert.equal(fabWanted(base), false);
  assert.equal(fabWanted({ ...base, up: true }), true);
  assert.equal(fabWanted({ ...base, y: 0 }), false);
  assert.equal(fabWanted({ ...base, y: 0, up: true }), false);
  assert.equal(fabWanted({ ...base, y: 11900 }), true);
});

test('fabWanted：底下是互動元件或按鈕時不出現；目錄開著或鍵盤焦點在上面時例外', () => {
  const covering = () => true;
  assert.equal(fabWanted({ ...base, up: true, covering }), false);
  assert.equal(fabWanted({ ...base, y: 0, covering }), false);
  assert.equal(fabWanted({ ...base, covering, open: true }), true);
  assert.equal(fabWanted({ ...base, covering, focused: true }), true);
  // 用不到時不量版面
  assert.equal(fabWanted({ ...base, covering: () => { throw new Error('不該量'); } }), false);
});

test('trackScroll：幾像素的抖動不改變方向，慢慢累積到門檻才算', () => {
  let d = { y: 1000, up: false };
  d = trackScroll(d, 996);
  assert.deepEqual(d, { y: 1000, up: false });
  d = trackScroll(d, 992);
  assert.deepEqual(d, { y: 992, up: true });
  d = trackScroll(d, 1010);
  assert.deepEqual(d, { y: 1010, up: false });
});
