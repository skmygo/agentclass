import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFocus, focusRanges, markHtml } from '../components/lib/focus.js';
import { ansiToHtml } from '../components/lib/ansi.js';
import { stepHtml, transcriptHtml } from '../components/run/shared.js';
import runMeta from '../components/run/meta.mjs';
import { INTERACTIVE } from '../lib/pages.mjs';

const step = (output) => ({ cmd: 'x', exit_code: 0, duration_ms: 1, output });
const run = (...outs) => ({ schema: 'agentclass.run/1', recorded_at: '2026-12-11T00:00:00+08:00', env: {}, steps: outs.map(step) });

test('parseFocus：文字、正規式、JSON 陣列與錯誤', () => {
  assert.deepEqual(parseFocus('').items, []);
  assert.equal(parseFocus('Index Cond').items[0].text, 'Index Cond');
  const re = parseFocus('/rows=\\d+/i').items[0].re;
  assert.ok(re instanceof RegExp && re.flags.includes('g') && re.flags.includes('i'));
  const many = parseFocus('["Seq Scan", "/Rows Removed.*/"]');
  assert.equal(many.items.length, 2);
  assert.equal(many.errors.length, 0);
  assert.match(parseFocus('["a", 1]').errors[0], /只能放字串/);
  assert.match(parseFocus('[oops').errors[0], /JSON/);
  assert.match(parseFocus('/(/').errors[0], /正規式/);
});

test('focusRanges 合併重疊、略過空比對', () => {
  const items = parseFocus('["abc", "/bcd/", "/x*/"]').items;
  assert.deepEqual(focusRanges('zabcde abc', items), [[1, 5], [7, 10]]);
});

test('markHtml：跳脫字元與跨 ANSI 標籤的重點維持正確巢狀', () => {
  const html = ansiToHtml('a < \x1b[32mIndex\x1b[0m Cond: (id = 3)\nnext');
  const { html: out, count, firstLine } = markHtml(html, parseFocus('Index Cond: (id = 3)').items);
  assert.equal(count, 1);
  assert.equal(firstLine, 0);
  assert.ok(out.startsWith('a &lt; <span class="ansi-fg-2"><mark class="ac-focus">Index</mark></span><mark class="ac-focus"> Cond: (id = 3)</mark>'), out);
  // 標記拿掉後與原本的 HTML 相同
  assert.equal(out.replace(/<\/?mark[^>]*>/g, ''), html);
  // 跳脫字元本身也可以比對
  assert.match(markHtml(ansiToHtml('x < y'), parseFocus('< y').items).html, /<mark class="ac-focus">&lt; y<\/mark>/);
  assert.equal(markHtml(html, parseFocus('nothing').items).count, 0);
});

test('stepHtml：focus 加上標記；第一個重點在摺疊範圍外時放寬摺疊行數', () => {
  const lines = Array.from({ length: 60 }, (_, i) => `line ${i}`).join('\n');
  const a = stepHtml(step(lines), { interactive: true, maxLines: 20, focus: parseFocus('line 40').items });
  assert.match(a, /has-focus/);
  assert.match(a, /--ac-run-lines:44/);
  assert.match(a, /<mark class="ac-focus">line 40<\/mark>/);
  const b = stepHtml(step(lines), { interactive: true, maxLines: 20 });
  assert.match(b, /--ac-run-lines:20/);
  assert.doesNotMatch(b, /has-focus/);
  // 靜態版（沒有 JS）也有標記
  assert.match(transcriptHtml(run('foo bar'), { focus: 'bar' }), /<mark class="ac-focus">bar<\/mark>/);
});

test('ac-run 的 focus 檢查：格式錯誤是 error、找不到是 warning、只看選到的步驟', () => {
  const data = run('Seq Scan on orders', 'Index Cond: (customer_id = 3)');
  const v = (attrs) => runMeta.validate({ attrs: { src: './runs/x.json', ...attrs }, data });
  assert.deepEqual(v({ focus: 'Index Cond' }), []);
  assert.equal(v({ focus: '[bad' })[0].level, 'error');
  assert.equal(v({ focus: '' })[0].level, 'error');
  const w = v({ focus: 'Index Cond', step: '1' });
  assert.equal(w.length, 1);
  assert.equal(w[0].level, 'warning');
  assert.match(w[0].message, /找不到/);
});

test('靜態並排對照 ac-compare 不算互動元件', () => {
  assert.equal(INTERACTIVE.has('ac-compare'), false);
  assert.equal(INTERACTIVE.has('ac-quiz'), true);
});
