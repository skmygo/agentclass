// 舊課搬遷相關：legacy_lab（實驗場區塊）、legacy_assets、<ac-legacy>、測驗的 code 欄位、
// linkify 不誤判檔名、實跑紀錄的 timed_out 與 docker-host、閘道 virtual key 形狀的禁用字。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { build } from '../lib/build.mjs';
import { analyze, scanForbidden } from '../lib/check.mjs';
import { legacyLabUrl, LEGACY_TAG, loadContent } from '../lib/content.mjs';
import { createMarkdown } from '../lib/markdown.mjs';
import { loadRegistry } from '../lib/registry.mjs';
import { validateQuiz } from '../components/quiz/shared.js';
import quizMeta from '../components/quiz/meta.mjs';
import { validateRun } from '../components/run/schema.mjs';
import { stepHtml, envSummary, envRows } from '../components/run/shared.js';
import { inlineMd } from '../components/lib/inline-md.js';
import { makeSite, course, FILLER, ROOT } from './helpers.mjs';

const legacyCourse = (id, units, { legacy = true } = {}) => ({
  [`content/courses/${id}/course.yaml`]: [
    'title: 舊課', 'summary: 搬遷過來的課', 'category: linux', 'status: published', 'updated: 2026-12-10',
    legacy ? 'legacy: true' : '', 'chapters:', '  - id: main', '    title: 主線', `    units: [${units.join(', ')}]`,
  ].join('\n'),
});

const LEGACY_UNIT = [
  '---',
  'title: 看懂 KV Cache',
  'summary: 舊課',
  'legacy_lab:',
  '  path: content/local-llm/kv-cache/lesson.py',
  '  kind: browser',
  '  note: 需要自己的 `API_KEY`',
  'legacy_assets: [legacy.css, legacy.js]',
  '---',
  '',
  '## 第一節',
  '',
  '<ac-legacy>',
  '<div class="hero-demo" id="kv-demo">',
  '  <p>**不轉成粗體**</p>',
  '',
  '  <button id="kv-go">生成</button>',
  '</div>',
  '</ac-legacy>',
  '',
  '用 lesson.py 試試，官方文件在 https://docs.vllm.ai 。',
].join('\n') + FILLER;

test('legacyLabUrl：舊路徑 → 釘在 tag 的 molab 與 GitHub 原始碼網址', () => {
  const lab = legacyLabUrl({ path: 'content/mlops/x/x_ext.py', note: '需要 GPU' });
  assert.equal(lab.url, `https://molab.marimo.io/github/skmygo/agentclass/blob/${LEGACY_TAG}/content/mlops/x/x_ext.py`);
  assert.equal(lab.source, `https://github.com/skmygo/agentclass/blob/${LEGACY_TAG}/content/mlops/x/x_ext.py`);
  assert.equal(lab.file, 'x_ext.py');
  assert.equal(lab.kind, 'external');
  assert.equal(lab.note, '需要 GPU');
  assert.equal(legacyLabUrl('content/a/b/lesson.py').file, 'lesson.py');
  assert.equal(legacyLabUrl({ url: 'https://example.com/nb' }).source, null);
  assert.equal(legacyLabUrl({}), null);
});

test('舊課單元：實驗場區塊、legacy.css／legacy.js 載入、ac-legacy 原樣輸出', async () => {
  const root = await makeSite({
    ...legacyCourse('old', ['kv']),
    'content/courses/old/units/kv/unit.md': LEGACY_UNIT,
    'content/courses/old/units/kv/legacy.css': '.ac-legacy #kv-demo { color: var(--ink); }\n',
    'content/courses/old/units/kv/legacy.js': 'document.getElementById("kv-go").addEventListener("click", () => {});\n',
  });
  const r = await build({ root, out: 'dist' });
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  const html = await readFile(path.join(root, 'dist/c/old/kv/index.html'), 'utf8');
  // 實驗場：id、molab、原始碼、環境需求、本機執行提示
  assert.match(html, /<aside class="legacy-lab" id="lab"/);
  assert.match(html, /href="https:\/\/molab\.marimo\.io\/github\/skmygo\/agentclass\/blob\/legacy-2026-12-10\/content\/local-llm\/kv-cache\/lesson\.py"/);
  assert.match(html, /看原始碼/);
  assert.match(html, /環境需求：<\/strong>需要自己的 <code>API_KEY<\/code>/);
  assert.match(html, /uvx marimo edit --sandbox lesson\.py/);
  assert.match(html, /舊版放在頁面右側/);
  // 樣式與腳本
  assert.match(html, /<link rel="stylesheet" href="\.\/legacy\.css">/);
  assert.match(html, /<script src="\.\/legacy\.js" defer><\/script>/);
  assert.match(html, /class="ac-prose unit-body ac-legacy"/);
  assert.ok(existsSync(path.join(root, 'dist/c/old/kv/legacy.css')));
  assert.ok(existsSync(path.join(root, 'dist/c/old/kv/legacy.js')));
  // ac-legacy 內容不經 Markdown、空行不切斷
  assert.match(html, /<ac-legacy>\n<div class="hero-demo" id="kv-demo">\n {2}<p>\*\*不轉成粗體\*\*<\/p>\n\n {2}<button id="kv-go">/);
  // 檔名不會被當成網址；有 https:// 的照常連結
  assert.doesNotMatch(html, /href="http:\/\/lesson\.py"/);
  assert.match(html, /<a href="https:\/\/docs\.vllm\.ai"/);
});

test('check：legacy_assets 檔案不存在或不是 css／js、ac-legacy 裡放 script', async () => {
  const unit = (assets, body = '內容') => `---\ntitle: 舊\nsummary: s\nlegacy_assets: ${assets}\n---\n\n${body}\n`;
  const root = await makeSite({
    ...legacyCourse('old', ['a', 'b', 'c']),
    'content/courses/old/units/a/unit.md': unit('[legacy.css]'),
    'content/courses/old/units/b/unit.md': unit('[../x.js, run.sh]'),
    'content/courses/old/units/c/unit.md': unit('[]', '<ac-legacy>\n<div>x</div>\n<script>alert(1)</script>\n</ac-legacy>'),
  });
  const r = await analyze(root, { includeDrafts: true });
  const errs = r.problems.filter((p) => p.level === 'error');
  assert.ok(errs.some((p) => p.file.endsWith('a/unit.md') && /不存在：legacy\.css/.test(p.message)), JSON.stringify(errs));
  assert.equal(errs.filter((p) => p.file.endsWith('b/unit.md') && /只能列單元目錄下/.test(p.message)).length, 2);
  assert.ok(errs.some((p) => p.file.endsWith('c/unit.md') && p.rule === 'component-data' && /不能放 <script>/.test(p.message)));
});

test('舊課不要求 objectives；一般課照樣給建議', async () => {
  const body = '---\ntitle: 單元\nsummary: s\n---\n\n內容\n';
  const root = await makeSite({
    ...legacyCourse('old', ['u']),
    'content/courses/old/units/u/unit.md': body,
    ...legacyCourse('neu', ['u'], { legacy: false }),
    'content/courses/neu/units/u/unit.md': body,
  });
  const r = await analyze(root, { includeDrafts: true });
  const obj = r.problems.filter((p) => /objectives/.test(p.message));
  assert.equal(obj.length, 1, JSON.stringify(obj));
  assert.match(obj[0].file, /neu/);
});

test('Markdown：linkify 只連帶 http(s):// 的網址，不把 app.py、model.onnx 當網域', async () => {
  const { render } = await createMarkdown({ registry: await loadRegistry() });
  const r = render('執行 app.py 匯出 model.onnx，看 www.example.com 與 https://example.org/x');
  assert.doesNotMatch(r.html, /http:\/\/app\.py|http:\/\/model\.onnx/);
  assert.doesNotMatch(r.html, /href="http:\/\/www\.example\.com"/);
  assert.match(r.html, /<a href="https:\/\/example\.org\/x"/);
});

test('ac-quiz：題目的 code 欄位（驗證與沒有 JS 時的後備內容）', () => {
  const ok = { questions: [{ type: 'single', q: '這個錯誤代表什麼？', code: 'HTTP 400\n  max context <16384>', options: ['a', 'b'], answer: 0 }] };
  assert.deepEqual(validateQuiz(ok), []);
  const bad = validateQuiz({ questions: [{ type: 'single', q: 'x', code: 3, options: ['a', 'b'], answer: 0 }] });
  assert.ok(bad.some((p) => /code 必須是字串/.test(p.message)));
  const html = quizMeta.fallback({ attrs: {}, data: ok, helpers: { escapeHtml: (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), inlineMd } });
  assert.match(html, /<pre class="ac-quiz__code" tabindex="0"><code>HTTP 400\n {2}max context &lt;16384&gt;<\/code><\/pre>/);
});

test('實跑紀錄：timed_out 與 env.kind = docker-host（image 為 null）', () => {
  const run = {
    schema: 'agentclass.run/1', id: 'x', title: 't', recorded_at: '2026-12-10T10:00:00+08:00',
    env: { kind: 'docker-host', image: null, image_digest: null, os: 'Ubuntu 24.04', kernel: '6.8', arch: 'x86_64', cpus: 8, memory: '16g', gpu: null, tools: { docker: '27.3.1' } },
    steps: [{ cmd: 'sleep 999', exit_code: 124, duration_ms: 30000, output: '', timed_out: true, note: '逾時被中止' }],
  };
  assert.deepEqual(validateRun(run), []);
  assert.ok(validateRun({ ...run, steps: [{ ...run.steps[0], timed_out: 'yes' }] }).some((m) => /timed_out/.test(m)));
  assert.equal(envSummary(run)[0], 'Docker 主機');
  assert.ok(envRows(run).some(([k, v]) => k === '執行方式' && /Docker 主機/.test(v)));
  assert.ok(!envRows(run).some(([k]) => k === '映像'));
  const html = stepHtml(run.steps[0]);
  assert.match(html, /ac-run__step is-timeout/);
  assert.match(html, /ac-run__exit is-fail is-timeout/);
  assert.match(html, /逾時（結束碼 124）/);
  // 沒逾時的步驟照舊
  assert.match(stepHtml({ ...run.steps[0], timed_out: false, exit_code: 0 }), /結束碼 0/);
});

test('禁用字：閘道 virtual key 形狀（sk- 加 20 字以上、大小寫數字混合）；假值不誤判', () => {
  const scan = (line) => { const p = []; scanForbidden(line, 'x.md', p, '/nonexistent'); return p.filter((x) => x.rule === 'forbidden-token'); };
  // 測試用字串在執行期組出來，避免原始碼本身長得像金鑰
  const fake = 'sk-' + 'Ab3dE' + 'fGh1jKlMn' + 'Op2qRsTu';
  assert.equal(scan(`api_key="${fake}"`).length, 1);
  assert.equal(scan('api_key="sk-xxxx"').length, 0);
  assert.equal(scan('api_key="sk-' + 'x'.repeat(24) + '"').length, 0);
  assert.equal(scan('OPENAI_API_KEY=sk-your-key-here').length, 0);
  assert.equal(scan('sk-' + 'abcdefghij1234567890ab').length, 0); // 沒有大寫：多半是說明用的範例
});

test('check --course／--unit：跨課連結對照全站課程，不誤報 link-broken', async () => {
  const root = await makeSite({
    ...course('a', { units: ['one'] }),
    ...course('b', { units: ['two'] }),
    'content/courses/a/units/one/unit.md': '---\ntitle: 一\nsummary: s\nobjectives: [x]\n---\n\n延伸閱讀：[另一門課](../../b/two/)、[不存在](../../b/nope/)。\n',
    'content/courses/b/units/two/unit.md': '---\ntitle: 二\nsummary: s\nobjectives: [x]\n---\n\n內容。\n',
  });
  for (const opts of [{ onlyCourse: 'a' }, { onlyUnit: 'a/one' }, {}]) {
    const r = await analyze(root, opts);
    const broken = r.problems.filter((p) => p.rule === 'link-broken');
    assert.equal(broken.length, 1, JSON.stringify(opts));
    assert.match(broken[0].message, /b\/nope/);
  }
  // 只檢查 a 時，不回報 b 的問題
  const r = await analyze(root, { onlyCourse: 'a' });
  assert.ok(!r.problems.some((p) => p.file?.startsWith('content/courses/b/')));
});

test('舊課（legacy: true）的每個單元都有頁面上能操作的 <ac-widget>', async () => {
  const { courses } = await loadContent(ROOT);
  const missing = courses.filter((c) => c.data.legacy === true)
    .flatMap((c) => c.orderedUnits.filter((u) => !u.body.includes('<ac-widget')).map((u) => `${c.id}/${u.id}`));
  assert.deepEqual(missing, []);
});
