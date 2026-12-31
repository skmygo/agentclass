// 搜尋框提示文字裡的範例詞：讀者照著打一定要有結果。用這個 repo 的內容做一次正式建置來驗，課程改名或拿掉單元後也會抓到。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { build } from '../lib/build.mjs';
import { prepare, search } from '../client/search-core.js';
import { ROOT } from './helpers.mjs';

test('首頁與搜尋頁的提示文字：每個範例詞在已發布的課程裡都搜得到', async (t) => {
  const out = await mkdtemp(path.join(os.tmpdir(), 'ac-test-examples-'));
  t.after(() => rm(out, { recursive: true, force: true }));
  await build({ root: ROOT, out });
  const index = prepare(JSON.parse(await readFile(path.join(out, '_ac/search.json'), 'utf8')));
  const missing = [];
  for (const [page, id] of [['index.html', 'hero-q'], ['search/index.html', 'search-q']]) {
    const input = (await readFile(path.join(out, page), 'utf8')).match(new RegExp(`<input id="${id}"[^>]*>`))?.[0] ?? '';
    const examples = input.match(/placeholder="[^"]*例如：([^"]+)"/)?.[1].split('、') ?? [];
    assert.ok(examples.length, `${page} 的搜尋框沒有範例詞：${input}`);
    for (const q of examples) if (!search(index, q).length) missing.push(`${page}：${q}`);
  }
  assert.deepEqual(missing, []);
});
