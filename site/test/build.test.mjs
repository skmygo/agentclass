import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { build, renderRedirects, normalizeBase, loadRedirects, countRedirectRules, dropRedirectsToUnbuilt, REDIRECT_MAX_DYNAMIC } from '../lib/build.mjs';
import { makeSite, course, FILLER, ROOT } from './helpers.mjs';

const UNIT = [
  '---',                       // 1
  'title: 第一個單元',          // 2
  'summary: 摘要',              // 3
  'duration: 10',               // 4
  'objectives: [會用 ls]',      // 5
  '---',                       // 6
  '',                          // 7
  '開場的一段話，',              // 8
  '跨兩行。',                   // 9
  '',                          // 10
  '## 列出檔案',                // 11
  '',                          // 12
  '- 第一點',                   // 13
  '- 第二點',                   // 14
  '',                          // 15
  '```bash title="list.sh"',   // 16
  'ls -la',                    // 17
  '```',                       // 18
  '',                          // 19
  '<ac-callout type="tip">',   // 20
  '',                          // 21
  '提示內文',                   // 22
  '',                          // 23
  '</ac-callout>',             // 24
  '',                          // 25
  '| a | b |',                 // 26
  '|---|---|',                 // 27
  '| 1 | 2 |',                 // 28
  '',
  '[下一單元](../second/)',      // 30
].join('\n') + FILLER;

async function site() {
  return makeSite({
    ...course('pub', { units: ['first', 'second'] }),
    'content/courses/pub/units/first/unit.md': UNIT,
    'content/courses/pub/units/first/assets/a.txt': 'hello',
    'content/courses/pub/units/second/unit.md': `---\ntitle: 第二個單元\nsummary: s\nobjectives: [x]\n---\n\n## 容器網路\n\n容器之間的網路怎麼通。\n${FILLER}`,
    ...course('drafty', { status: 'draft', category: 'net' }),
    'content/courses/drafty/units/intro/unit.md': `---\ntitle: 草稿單元\nsummary: s\nobjectives: [x]\n---\n\n草稿內容\n${FILLER}`,
    'content/redirects.yaml': '- from: /old-course/\n  to: /c/pub/\n- from: /legacy/*\n  to: /c/pub/first/\n  status: 302\n',
  });
}

test('正式建置：頁面齊全、不含 draft、不帶 data-src', async () => {
  const root = await site();
  const r = await build({ root, out: 'dist' });
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  const d = path.join(root, 'dist');
  for (const f of ['index.html', '404.html', 'search/index.html', 'c/pub/index.html', 'c/pub/first/index.html', 'c/pub/second/index.html',
    'category/linux/index.html', 'sitemap.xml', 'robots.txt', '_redirects', '_ac/ac.js', '_ac/ac.css', '_ac/search.json', 'c/pub/first/assets/a.txt']) {
    assert.ok(existsSync(path.join(d, f)), `缺少 ${f}`);
  }
  assert.ok(!existsSync(path.join(d, 'c/drafty')), 'draft 課不該輸出');
  assert.ok(!existsSync(path.join(d, 'c/pub/first/unit.md')), 'unit.md 不該發布');
  const html = await readFile(path.join(d, 'c/pub/first/index.html'), 'utf8');
  assert.ok(!html.includes('data-src='), '正式建置不帶 data-src');
  assert.ok(!html.includes('data-ac-preview'));
  assert.match(html, /<title>第一個單元｜課程 pub｜測試站<\/title>/);
  assert.match(html, /property="og:title"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/example\.test\/c\/pub\/first\/">/);
  assert.equal(r.courses.length, 1);
  assert.deepEqual(r.courses[0].units.map((u) => u.path), ['/c/pub/first/', '/c/pub/second/']);
  const sm = await readFile(path.join(d, 'sitemap.xml'), 'utf8');
  assert.match(sm, /<loc>https:\/\/example\.test\/c\/pub\/first\/<\/loc>/);
  assert.ok(!sm.includes('drafty'));
  // 中文段落換行不產生空白
  assert.match(html, /開場的一段話，跨兩行。/);
});

test('預覽建置：含 draft 並標示、data-src 行號正確、<html data-ac-preview>', async () => {
  const root = await site();
  const r = await build({ root, out: 'prev', preview: true, base: '/preview/next/' });
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  const d = path.join(root, 'prev');
  assert.ok(existsSync(path.join(d, 'c/drafty/intro/index.html')));
  const draftHtml = await readFile(path.join(d, 'c/drafty/index.html'), 'utf8');
  assert.match(draftHtml, /草稿/);
  const html = await readFile(path.join(d, 'c/pub/first/index.html'), 'utf8');
  assert.match(html, /<html lang="zh-Hant" data-ac-preview>/);
  const F = 'content/courses/pub/units/first/unit.md';
  const expect = [
    [/<p data-src="([^"]+)">開場/, `${F}:8-9`],
    [/<h2 data-src="([^"]+)" id="列出檔案"/, `${F}:11-11`],
    [/<ul data-src="([^"]+)">/, `${F}:13-14`],
    [/<figure class="ac-codeblock"[^>]*data-src="([^"]+)"/, `${F}:16-18`],
    [/<ac-callout data-src="([^"]+)"/, `${F}:20-24`],
    [/<p data-src="([^"]+)">提示內文/, `${F}:22-22`],
    [/<div class="ac-table-wrap" data-src="([^"]+)"/, `${F}:26-28`],
  ];
  for (const [re, want] of expect) {
    const m = re.exec(html);
    assert.ok(m, `找不到 ${re}`);
    assert.equal(m[1], want, `${re} 的 data-src`);
  }
  // frontmatter 來的元素指到 frontmatter 的行
  assert.match(html, new RegExp(`<h1 class="unit-head__title" data-src="${F}:2-2">`));
  assert.match(html, new RegExp(`<div data-src="${F}:5-5"><h2 class="objectives__title">`));
  assert.equal(r.courses.length, 2);
  assert.ok(r.courses.find((c) => c.id === 'drafty'));
});

test('--base：站內連結、資產、轉址都加上前綴', async () => {
  const root = await site();
  await build({ root, out: 'b', base: '/preview/x' });
  const d = path.join(root, 'b');
  const home = await readFile(path.join(d, 'index.html'), 'utf8');
  assert.match(home, /href="\/preview\/x\/c\/pub\/"/);
  assert.match(home, /src="\/preview\/x\/_ac\/ac\.js\?v=[0-9a-f]+"/);
  assert.match(home, /href="\/preview\/x\/_ac\/ac\.css\?v=/);
  assert.match(home, /<meta name="ac-base" content="\/preview\/x\/">/);
  const unit = await readFile(path.join(d, 'c/pub/first/index.html'), 'utf8');
  assert.match(unit, /href="\/preview\/x\/c\/pub\/second\/" rel="next"/);
  // 內文的相對連結原樣保留（在子路徑下照樣解析得到）
  assert.match(unit, /href="\.\.\/second\/"/);
  const all = (await readdir(d, { recursive: true })).filter((f) => f.endsWith('.html'));
  for (const f of all) {
    const s = await readFile(path.join(d, f), 'utf8');
    const bad = s.match(/(?:href|src)="\/(?!preview\/x\/)[^"]*"/);
    assert.equal(bad, null, `${f} 有沒加 base 的絕對路徑：${bad?.[0]}`);
  }
  const red = await readFile(path.join(d, '_redirects'), 'utf8');
  assert.match(red, /^\/preview\/x\/old-course\/ \/preview\/x\/c\/pub\/ 301$/m);
});

test('_redirects 產生規則', () => {
  const s = renderRedirects([
    { from: '/mlflow-tracking/', to: '/c/mlops/tracking/', status: 301 },
    { from: '/old/*', to: '/c/x/:splat', status: 302 },
    { from: '/ext/', to: 'https://example.com/', status: 301 },
  ], '/');
  assert.equal(s, [
    '/mlflow-tracking/ /c/mlops/tracking/ 301',
    '/mlflow-tracking /c/mlops/tracking/ 301',
    '/ext/ https://example.com/ 301',
    '/ext https://example.com/ 301',
    '/old/* /c/x/:splat 302',
    '',
  ].join('\n'));
  assert.equal(normalizeBase('preview/a'), '/preview/a/');
  assert.equal(normalizeBase('/'), '/');
});

test('_redirects：目標是草稿課的轉址只在預覽建置輸出，正式建置不輸出（轉過去會是 404）', async () => {
  const root = await site();
  await writeFile(path.join(root, 'content/redirects.yaml'), [
    '- from: /old-course/', '  to: /c/pub/',
    '- from: /c/pub/moved/', '  to: /c/drafty/intro/',
    '- from: /gone/', '  to: /c/nosuch/',
    '- from: /ext/', '  to: https://example.com/c/drafty/',
  ].join('\n') + '\n');
  const logs = [];
  const r = await build({ root, out: 'dist', log: (m) => logs.push(m) });
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  const prod = await readFile(path.join(root, 'dist/_redirects'), 'utf8');
  assert.match(prod, /^\/old-course\/ \/c\/pub\/ 301$/m);
  assert.doesNotMatch(prod, /drafty\/intro/, '正式建置不該輸出指向草稿課的轉址');
  // 只部署部分課程時，草稿課可能根本不在建置來源裡：不存在的課一樣不輸出；外部網址不在範圍內，照舊輸出
  assert.doesNotMatch(prod, /nosuch/);
  assert.match(prod, /^\/ext\/ https:\/\/example\.com\/c\/drafty\/ 301$/m);
  assert.ok(logs.some((m) => m.includes('/c/pub/moved/')), logs.join('\n'));
  const pv = await build({ root, out: 'pv', preview: true });
  assert.equal(pv.ok, true, JSON.stringify(pv.errors));
  assert.match(await readFile(path.join(root, 'pv/_redirects'), 'utf8'), /^\/c\/pub\/moved\/ \/c\/drafty\/intro\/ 301$/m);
  assert.deepEqual(dropRedirectsToUnbuilt([{ from: '/a/', to: '/c/d/u/', status: 301 }, { from: '/b/', to: '/c/p/', status: 301 }], ['p']).dropped.map((x) => x.from), ['/a/']);
});

test('_redirects：靜態規則全部排在動態規則之前，兩組內維持原順序', () => {
  const s = renderRedirects([
    { from: '/a/', to: '/c/a/', status: 301 },
    { from: '/a/nb/*', to: '/c/a/', status: 301 },
    { from: '/b/', to: '/c/b/', status: 301 },
    { from: '/u/:id/', to: '/c/u/:id/', status: 302 },
    { from: '/c', to: '/c/c/', status: 301 },
    { from: '/z/*', to: '/c/z/:splat', status: 301 },
  ], '/preview/x/');
  assert.deepEqual(s.trimEnd().split('\n'), [
    '/preview/x/a/ /preview/x/c/a/ 301',
    '/preview/x/a /preview/x/c/a/ 301',
    '/preview/x/b/ /preview/x/c/b/ 301',
    '/preview/x/b /preview/x/c/b/ 301',
    '/preview/x/c /preview/x/c/c/ 301',
    '/preview/x/a/nb/* /preview/x/c/a/ 301',
    '/preview/x/u/:id/ /preview/x/c/u/:id/ 302',
    '/preview/x/u/:id /preview/x/c/u/:id/ 302',
    '/preview/x/z/* /preview/x/c/z/:splat 301',
  ]);
  assert.deepEqual(countRedirectRules(s), { static: 5, dynamic: 4, skipped: 0, firstDynamicLine: 6 });
});

test('_redirects：用 content/redirects.yaml 建置，依 Cloudflare 規則計數沒有被跳過的規則', async () => {
  const yamlText = await readFile(path.join(ROOT, 'content/redirects.yaml'), 'utf8');
  // 轉址的目標課都要在建置裡（沒建置的課的轉址不輸出）：每門目標課補一門最小的已發布課
  const targets = [...new Set((await loadRedirects(ROOT, [])).map((x) => /^\/c\/([^/]+)\//.exec(x.to)?.[1]).filter(Boolean))];
  const stubs = Object.assign({}, ...targets.map((id) => ({
    ...course(id, { units: ['intro'] }),
    [`content/courses/${id}/units/intro/unit.md`]: `---\ntitle: 單元\nsummary: s\nobjectives: [x]\n---\n\n正文${FILLER}`,
  })));
  const root = await makeSite({ ...stubs, 'content/redirects.yaml': yamlText });
  const r = await build({ root, out: 'dist' });
  assert.equal(r.courses.length, targets.length, JSON.stringify(r.courses.map((x) => x.id)));
  assert.equal(r.errors.filter((p) => p.file === 'content/redirects.yaml').length, 0, JSON.stringify(r.errors));
  const text = await readFile(path.join(root, 'dist/_redirects'), 'utf8');
  const c = countRedirectRules(text);
  assert.ok(c.dynamic > 0, 'redirects.yaml 應含動態規則');
  assert.equal(c.skipped, 0, JSON.stringify(c));
  assert.ok(c.dynamic <= REDIRECT_MAX_DYNAMIC);
  const lines = text.trimEnd().split('\n');
  assert.equal(c.static + c.dynamic, lines.length);
  // 第一條動態規則之前全是靜態、之後全是動態
  const dyn = (l) => /[*]|:[A-Za-z]/.test(l.split(' ')[0]);
  assert.ok(lines.slice(0, c.firstDynamicLine - 1).every((l) => !dyn(l)));
  assert.ok(lines.slice(c.firstDynamicLine - 1).every(dyn));
  // 舊做法（依 yaml 順序輸出）在 Cloudflare 會丟掉後段規則：確認模擬抓得到
  const list = await loadRedirects(ROOT, []);
  const old = list.flatMap((x) => renderRedirects([x], '/').trimEnd().split('\n')).join('\n');
  assert.ok(countRedirectRules(old).skipped > 0);
});

test('_redirects：動態規則超過 100 條時 check 報 redirect-limit error', async () => {
  const entries = Array.from({ length: REDIRECT_MAX_DYNAMIC + 1 }, (_, i) => `- from: /old${i}/nb/*\n  to: /c/x/`);
  const root = await makeSite({ ...course('a', { units: ['u'] }), 'content/courses/a/units/u/unit.md': `---\ntitle: 單元\nsummary: 摘要\nduration: 10\nobjectives: [一]\n---\n\n正文${FILLER}`, 'content/redirects.yaml': entries.join('\n') });
  const problems = [];
  await loadRedirects(root, problems);
  assert.deepEqual(problems.map((p) => [p.level, p.rule]), [['error', 'redirect-limit']]);
  assert.match(problems[0].message, /101 條動態規則.*100 條上限/);
  const out = spawnSync(process.execPath, [path.join(ROOT, 'site/cli/check.mjs'), '--json', '--root', root], { encoding: 'utf8' });
  assert.equal(out.status, 1);
  const j = JSON.parse(out.stdout.trim().split('\n').pop());
  assert.ok(j.problems.some((p) => p.level === 'error' && p.rule === 'redirect-limit'), out.stdout);
  // 剛好 100 條不報錯
  const ok = [];
  await loadRedirects(await makeSite({ 'content/redirects.yaml': entries.slice(1).join('\n') }), ok);
  assert.deepEqual(ok, []);
});

test('搜尋索引包含課程、單元、小標與內文', async () => {
  const root = await site();
  await build({ root, out: 'dist' });
  const idx = JSON.parse(await readFile(path.join(root, 'dist/_ac/search.json'), 'utf8'));
  const unit = idx.docs.find((d) => d.u === 'c/pub/second/');
  assert.ok(unit);
  assert.equal(unit.k, 'u');
  assert.deepEqual(unit.h, [['容器網路', '容器網路']]);
  assert.match(unit.x, /容器之間的網路怎麼通/);
  assert.ok(idx.docs.find((d) => d.k === 'c' && d.u === 'c/pub/'));
  assert.ok(!idx.docs.some((d) => d.u.includes('drafty')), '正式建置的索引不含 draft');
});

test('只有課綱的草稿課：預覽建置的課程頁顯示「規劃中」、課綱與 PLAN.md；正式建置不輸出', async () => {
  const root = await makeSite({
    ...course('pub', { units: ['first', 'second'] }),
    'content/courses/pub/units/first/unit.md': UNIT,
    'content/courses/pub/units/second/unit.md': UNIT,
    'content/courses/plan/course.yaml': 'title: 規劃中的 SQL 課\nsummary: 還在規劃\ncategory: linux\nstatus: draft\nupdated: 2026-12-11\nchapters:\n  - id: basics\n    title: SELECT 基礎\n    summary: 從單表查詢開始\n',
    'content/courses/plan/PLAN.md': '# 規劃\n\n## 受眾\n\n會用試算表、沒寫過 SQL 的人。\n',
  });
  const r = await build({ root, out: 'prev', preview: true });
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  const html = await readFile(path.join(root, 'prev/c/plan/index.html'), 'utf8');
  assert.match(html, /規劃中/);
  assert.match(html, /SELECT 基礎/);
  assert.match(html, /從單表查詢開始/);
  assert.match(html, /受眾/);
  assert.match(html, /會用試算表、沒寫過 SQL 的人/);
  assert.ok(!html.includes('開始學習'), '沒有單元就沒有「開始學習」');
  const home = await readFile(path.join(root, 'prev/index.html'), 'utf8');
  assert.match(home, /規劃中 · 1 章/);
  const prod = await build({ root, out: 'dist' });
  assert.equal(prod.ok, true, JSON.stringify(prod.errors));
  assert.ok(!existsSync(path.join(root, 'dist/c/plan')));
  assert.deepEqual(prod.courses.map((c) => c.id), ['pub']);
});
