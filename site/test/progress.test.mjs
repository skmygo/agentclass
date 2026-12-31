// 學習進度：紀錄的讀寫（site/client/progress-store.js）與頁面上給它用的單元清單
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { getProgress, updateUnit, clearProgress, summary, nextUnit, lastCourse } from '../client/progress-store.js';
import { build } from '../lib/build.mjs';
import { makeSite, course, FILLER } from './helpers.mjs';

function fakeStorage() {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}
const put = (id, value) => localStorage.setItem(`ac:progress:${id}`, typeof value === 'string' ? value : JSON.stringify(value));
const done = (...ids) => Object.fromEntries(ids.map((u, i) => [u, { read: 100, done: true, at: `2026-12-0${i + 1}T00:00:00.000Z` }]));
beforeEach(() => { globalThis.localStorage = fakeStorage(); });

test('接著學：上次的單元還沒完成就回到它，完成了就是後面第一個還沒完成的', () => {
  const ids = ['a', 'b', 'c', 'd'];
  put('x', { units: { ...done('a'), b: { read: 30 } }, last: 'b' });
  assert.equal(nextUnit('x', ids), 'b');
  put('x', { units: done('b', 'c'), last: 'b' });
  assert.equal(nextUnit('x', ids), 'd', '跳過已完成的 c，也不先回頭找 a');
  put('x', { units: done('b', 'c', 'd'), last: 'd' });
  assert.equal(nextUnit('x', ids), 'a', '後面都完成了，前面還有沒看的');
  put('x', { units: done(...ids), last: 'd' });
  assert.equal(nextUnit('x', ids), null, '全部完成');
});

test('單元增刪或改名：不存在的單元不計入，也不會被當成接著學的單元', () => {
  put('x', { units: done('old', 'gone', 'a'), last: 'old' });
  assert.deepEqual((({ done: d, total }) => [d, total])(summary('x', ['a', 'b'])), [1, 2]);
  assert.equal(nextUnit('x', ['a', 'b']), 'b');
  put('y', { units: done('old', 'gone'), last: 'old' });
  assert.equal(summary('y', ['a']).started, 0);
  assert.equal(lastCourse([{ id: 'y', units: ['a'] }]), null, '紀錄裡的單元都不在了，等於沒有進度');
});

test('上次那門課：看最近一次的時間，和清單順序無關；沒有紀錄是 null', () => {
  const courses = [{ id: 'x', units: ['a'] }, { id: 'y', units: ['a', 'b'] }, { id: 'z', units: ['a'] }];
  assert.equal(lastCourse(courses), null);
  put('x', { units: { a: { at: '2026-12-01T00:00:00.000Z' } }, last: 'a' });
  put('y', { units: { a: { at: '2026-11-01T00:00:00.000Z' }, b: { at: '2026-12-02T00:00:00.000Z' } }, last: 'b' });
  assert.equal(lastCourse(courses).id, 'y');
  updateUnit('x', 'a', { read: 10 });
  assert.equal(lastCourse(courses).id, 'x');
});

test('清除只動這一門課', () => {
  updateUnit('x', 'a', { done: true });
  updateUnit('y', 'a', { done: true });
  clearProgress('x');
  assert.equal(summary('x', ['a']).started, 0);
  assert.equal(summary('y', ['a']).done, 1);
});

test('存的資料壞掉時當作沒有進度，之後照常寫入', () => {
  for (const bad of ['{', 'null', '3', '"x"', '[]', '{"units":null}', '{"units":[1]}', '{"units":"abc"}', '{"units":{"a":null,"b":7,"c":"x"},"last":{}}']) {
    put('x', bad);
    assert.equal(summary('x', ['a', 'b', 'c']).started, 0, bad);
    assert.equal(nextUnit('x', ['a', 'b', 'c']), 'a', bad);
    assert.equal(lastCourse([{ id: 'x', units: ['a', 'b', 'c'] }]), null, bad);
    updateUnit('x', 'a', { done: true });
    assert.equal(getProgress('x').units.a.done, true, bad);
  }
});

test('瀏覽器不允許儲存時不丟錯', () => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
  try {
    assert.equal(updateUnit('x', 'a', { done: true }).units.a.done, true);
    clearProgress('x');
    assert.equal(summary('x', ['a']).started, 0);
    assert.equal(lastCourse([{ id: 'x', units: ['a'] }]), null);
  } finally {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: fakeStorage() });
  }
});

const unit = (title) => `---\ntitle: ${title}\nsummary: s\nduration: 10\nobjectives: [x]\n---\n\n內容\n${FILLER}`;
const files = (id, units, opts) => ({
  ...course(id, { units, ...opts }),
  ...Object.fromEntries(units.map((u) => [`content/courses/${id}/units/${u}/unit.md`, unit(`${id} ${u}`)])),
});

test('頁面給的單元清單：課程卡、系列卡、課程頁與首頁「接著學」都和實際輸出的單元一致', async () => {
  const root = await makeSite({
    ...files('one', ['u1', 'u2'], { title: '甲 </script><b>課' }), ...files('two', ['u1', 'u2', 'u3']), ...files('solo', ['u1']), ...files('hidden', ['u1'], { status: 'draft' }),
    'content/site.yaml': 'title: 測試站\nurl: https://example.test\ncategories:\n  - {id: linux, name: Linux}\nseries:\n  - {id: s, name: 系列, courses: [one, hidden, two]}\n',
  });
  const r = await build({ root, out: 'dist', base: '/sub/' });
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  const html = (p) => readFile(path.join(root, 'dist', p, 'index.html'), 'utf8');
  const home = await html('');

  // 首頁「接著學」：在所有區塊之前、預設不顯示；資料涵蓋每一門有輸出的課，網址都打得開
  assert.ok(home.indexOf('data-next-up') > 0 && home.indexOf('data-next-up') < home.indexOf('class="hero"'));
  assert.match(home, /<section class="next-up" data-next-up hidden/);
  const list = JSON.parse(/<script type="application\/json" data-next-up-courses>([\s\S]*?)<\/script>/.exec(home)[1]);
  assert.deepEqual(list.map((c) => c.id).sort(), ['one', 'solo', 'two']);
  assert.equal(list.find((c) => c.id === 'one').title, '甲 </script><b>課');
  for (const c of list) {
    for (const [id, title] of c.units) {
      assert.ok(c.url.startsWith('/sub/c/'));
      assert.match(await html(`${c.url.slice('/sub/'.length)}${id}`), new RegExp(`<h1[^>]*>${title}</h1>`));
    }
  }

  // 卡片：沒有任何進度時就寫著 0／總數；系列卡另外有整個系列的
  const rows = [...home.matchAll(/data-course-progress="([^"]+)" data-units="([^"]+)">[\s\S]*?course-card__pct">([^<]+)</g)].map((m) => m.slice(1));
  assert.deepEqual(rows.sort(), [['one', 'u1 u2', '已完成 0／2'], ['solo', 'u1', '已完成 0／1'], ['two', 'u1 u2 u3', '已完成 0／3']]);
  assert.match(home, /data-series-progress>[\s\S]*?已完成 0／5</);
  assert.match(await html('c/one'), /<button[^>]*data-clear-progress hidden>清除這門課的進度<\/button>/);
});
