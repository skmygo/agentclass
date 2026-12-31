// 課程系列（site.yaml 的 series）：首頁系列卡、課程頁第幾門、最後一個單元接下一門
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { build } from '../lib/build.mjs';
import { loadContent } from '../lib/content.mjs';
import { makeSite, course, FILLER } from './helpers.mjs';

const unit = (title) => `---\ntitle: ${title}\nsummary: s\nduration: 10\nobjectives: [x]\n---\n\n內容\n${FILLER}`;
const files = (id, units, opts = {}) => ({
  ...course(id, { units, ...opts }),
  ...Object.fromEntries(units.map((u) => [`content/courses/${id}/units/${u}/unit.md`, unit(`${id} ${u}`)])),
});
const siteYaml = (extra) => `title: 測試站\nurl: https://example.test\ncategories:\n  - {id: linux, name: Linux}\n${extra}`;

/** s1（2 單元）→ s2（草稿）→ s3（3 單元）是一個系列，solo 自己一個系列，other 不在系列裡；清單順序和 id、更新日期都不同 */
const SERIES = 'series:\n  - {id: abc, name: 三部曲, courses: [z-one, m-two, a-three]}\n  - {id: solo, name: 單門, courses: [solo]}\n';
const site = (extra = SERIES) => makeSite({
  ...files('z-one', ['u1', 'u2']), ...files('m-two', ['u1'], { status: 'draft' }), ...files('a-three', ['u1', 'u2', 'u3']),
  ...files('solo', ['u1']), ...files('other', ['u1']), 'content/site.yaml': siteYaml(extra),
});
async function built(root, opts) {
  const r = await build({ root, out: 'dist', ...opts });
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  return (p) => readFile(path.join(root, 'dist', p, 'index.html'), 'utf8');
}
const cards = (html) => [...html.matchAll(/<article class="series-card" data-series="([^"]+)"[\s\S]*?<\/article>/g)].map((m) => ({
  id: m[1],
  courses: [...m[0].matchAll(/class="series-card__course" href="\/c\/([^/]+)\/"/g)].map((x) => x[1]),
  total: /共 (\d+) 門課<\/span><span>(\d+) 個單元/.exec(m[0])?.slice(1).map(Number),
}));
const courseCards = (html) => [...html.matchAll(/class="course-card[^"]*" href="\/c\/([^/]+)\/"/g)].map((m) => m[1]);
const nextCourse = (html) => /<nav class="next-course"[^>]*><a [^>]*href="([^"]+)"/.exec(html)?.[1] ?? null;
const place = (html) => /class="course-hero__series">(.*?)<\/p>/.exec(html)?.[1].replace(/<[^>]+>/g, '') ?? null;

test('預覽建置：含草稿課，照 site.yaml 的順序列出、算門數與單元數，系列裡的課不再有課程卡', async () => {
  const page = await built(await site(), { preview: true });
  const home = await page('');
  assert.deepEqual(cards(home), [
    { id: 'abc', courses: ['z-one', 'm-two', 'a-three'], total: [3, 6] },
    { id: 'solo', courses: ['solo'], total: [1, 1] },
  ]);
  assert.deepEqual(courseCards(home), ['other']);
  assert.equal(place(await page('c/m-two')), '三部曲系列 · 第 2 門，共 3 門');
  assert.equal(place(await page('c/solo')), '單門系列 · 第 1 門，共 1 門');
  assert.equal(place(await page('c/other')), null);
  assert.equal(nextCourse(await page('c/z-one/u2')), '/c/m-two/');
  assert.equal(nextCourse(await page('c/m-two/u1')), '/c/a-three/');
});

test('正式建置：草稿課不算門數、不接下一門，連到的頁面都在', async () => {
  const root = await site();
  const page = await built(root, {});
  assert.deepEqual(cards(await page('')).map((c) => [c.courses, c.total]), [[['z-one', 'a-three'], [2, 5]], [['solo'], [1, 1]]]);
  assert.equal(place(await page('c/a-three')), '三部曲系列 · 第 2 門，共 2 門');
  const next = nextCourse(await page('c/z-one/u2'));
  assert.equal(next, '/c/a-three/');
  assert.ok(existsSync(path.join(root, 'dist', next, 'index.html')));
});

test('下一門只在最後一個單元：前面的單元、系列的最後一門、只有一門的系列、不在系列的課都沒有', async () => {
  const page = await built(await site(), {});
  for (const u of ['c/z-one/u1', 'c/a-three/u3', 'c/solo/u1', 'c/other/u1']) assert.equal(nextCourse(await page(u)), null, u);
});

test('掛在子路徑下：系列卡與下一門的連結都帶 base', async () => {
  const page = await built(await site(), { base: '/preview/x/' });
  assert.match(await page(''), /class="series-card__course" href="\/preview\/x\/c\/z-one\/"/);
  assert.equal(nextCourse(await page('c/z-one/u2')), '/preview/x/c/a-three/');
});

test('精選到系列裡的課：精選放那張系列卡（只放一張、在原本的位置），其他精選照舊', async () => {
  const home = await (await built(await site(`featured: [a-three, other, z-one]\n${SERIES}`), {}))('');
  const featured = home.slice(home.indexOf('id="featured-h"'), home.indexOf('id="series-h"'));
  assert.deepEqual(cards(featured).map((c) => c.id), ['abc']);
  assert.deepEqual(courseCards(featured), ['other']);
  assert.ok(featured.indexOf('series-card') < featured.indexOf('course-card"'));
  assert.deepEqual(cards(home).map((c) => c.id), ['abc', 'solo']);
});

test('沒有 series、或系列裡沒有任何看得到的課：首頁沒有系列區', async () => {
  for (const extra of ['', 'series:\n  - {id: abc, name: 還沒發布, courses: [m-two]}\n']) {
    const home = await (await built(await site(extra), {}))('');
    assert.ok(!home.includes('series-card') && !home.includes('id="series-h"'));
    assert.equal(courseCards(home).length, 4);
  }
});

test('series 的檢查：寫錯是錯誤，列了不存在的課只是警告', async () => {
  const check = async (extra) => (await loadContent(await site(extra))).problems
    .filter((p) => p.file === 'content/site.yaml').map((p) => [p.level, p.message]);
  assert.deepEqual(await check(SERIES), []);
  const [[level, message], ...rest] = await check('series:\n  - {id: abc, name: 甲, courses: [z-one, gone]}\n');
  assert.deepEqual([level, rest.length], ['warning', 0]);
  assert.match(message, /gone 不存在/);
  for (const [extra, want] of [
    ['series: {id: abc}\n', /series 必須是陣列/],
    ['series:\n  - {name: 甲, courses: [solo]}\n', /id 缺少或格式不對/],
    ['series:\n  - {id: abc, courses: [solo]}\n', /缺少 name/],
    ['series:\n  - {id: abc, name: 甲, courses: []}\n', /courses 必須是課程 id 的陣列/],
    ['series:\n  - {id: abc, name: 甲, courses: [solo]}\n  - {id: abc, name: 乙, courses: [other]}\n', /系列 id 重複/],
    ['series:\n  - {id: abc, name: 甲, courses: [solo]}\n  - {id: def, name: 乙, courses: [solo]}\n', /solo 在系列裡出現兩次/],
  ]) {
    const got = await check(extra);
    assert.equal(got.length, 1, extra);
    assert.equal(got[0][0], 'error');
    assert.match(got[0][1], want);
  }
});
