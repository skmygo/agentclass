import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { analyze, maskCode } from '../lib/check.mjs';
import { makeSite, course, ROOT } from './helpers.mjs';

const fm = (body, extra = '') => `---\ntitle: 單元\nsummary: s\nobjectives: [x]\n${extra}---\n\n${body}\n`;
const rules = (r) => r.problems.filter((p) => p.level === 'error').map((p) => p.rule);
const find = (r, rule) => r.problems.find((p) => p.rule === rule);

async function checkBody(body, extraFiles = {}) {
  const root = await makeSite({
    ...course('a', { units: ['u', 'v'] }),
    'content/courses/a/units/u/unit.md': body,
    'content/courses/a/units/v/unit.md': fm('其他單元'),
    ...extraFiles,
  });
  return analyze(root, { includeDrafts: true });
}

test('乾淨的內容沒有錯誤', async () => {
  const r = await checkBody(fm('## 小節\n\n連到[下一個](../v/)與[課程](../)與[首頁](../../../)。\n\n![圖](./assets/x.png)', 'duration: 5\n'), {
    'content/courses/a/units/u/assets/x.png': 'png',
  });
  assert.deepEqual(rules(r), []);
});

test('未知元件與未知屬性', async () => {
  const r = await checkBody(fm('<ac-nonexistent>\n\nx\n\n</ac-nonexistent>\n\n<ac-callout type="tip" colour="red">\n\nx\n\n</ac-callout>'));
  const unk = find(r, 'component-unknown');
  assert.ok(unk);
  assert.equal(unk.line, 7);
  assert.match(unk.message, /ac-nonexistent/);
  const attr = find(r, 'component-attr');
  assert.ok(attr);
  assert.match(attr.message, /colour/);
  assert.equal(attr.line, 13);
});

test('程式碼區塊裡的 ac-* 與連結不檢查', async () => {
  const r = await checkBody(fm('```html\n<ac-nonexistent href="/abs"></ac-nonexistent>\n```\n\n行內 `<ac-zzz>` 也不算'));
  assert.deepEqual(rules(r), []);
  assert.equal(maskCode('a `<ac-x>` b').includes('ac-x'), false);
});

test('站內連結：壞連結、絕對路徑、外部資源', async () => {
  const r = await checkBody(fm('[壞](../nope/)\n\n[絕對](/c/a/v/)\n\n![外部圖](https://example.com/a.png)\n\n<img src="./assets/missing.png">\n\n[外部連結可以](https://example.com/)'));
  const errs = rules(r);
  assert.equal(errs.filter((x) => x === 'link-broken').length, 2, JSON.stringify(r.problems));
  assert.ok(errs.includes('link-absolute'));
  assert.ok(errs.includes('external-resource'));
  assert.equal(find(r, 'link-broken').line, 7);
});

test('禁止字樣：Tailscale／CGNAT IP、token 形狀', async () => {
  const r = await checkBody(fm('伺服器在 100.101.102.103\n\n另一台 100.64.0.1\n\nkey: sk-ant-abcdefghijklmnopqrstuvwxyz0123\n\n容器 IP 172.17.0.2 與 192.168.1.10 沒問題'));
  const ip = r.problems.filter((p) => p.rule === 'forbidden-ip');
  assert.equal(ip.length, 2);
  assert.deepEqual(ip.map((p) => p.line).sort(), [7, 9]);
  assert.ok(find(r, 'forbidden-token'));
});

test('自訂禁用字（AC_FORBIDDEN_WORDS）：字串與 /正規式/（例如內網網段）', async () => {
  const root = await makeSite({ ...course('a', { units: ['u'] }), 'content/courses/a/units/u/unit.md': fm('連到 secret-host-xyz 主機\n\n位址 203.0.113.7') });
  const { forbiddenWords } = await import('../lib/check.mjs');
  // forbiddenWords 有快取：用子程序跑，確保讀到環境變數
  const out = spawnSync(process.execPath, [path.join(ROOT, 'site/cli/check.mjs'), '--json', '--root', root], { env: { ...process.env, AC_FORBIDDEN_WORDS: 'secret-host-xyz,/\\b203\\.0\\.113\\.\\d+\\b/' }, encoding: 'utf8' });
  const j = JSON.parse(out.stdout.trim().split('\n').pop());
  assert.equal(j.ok, false);
  assert.ok(j.problems.some((p) => p.rule === 'forbidden-host' && p.line === 7));
  assert.ok(j.problems.some((p) => p.rule === 'forbidden-host' && p.line === 9), JSON.stringify(j.problems));
  assert.equal(out.status, 1);
  assert.equal(typeof forbiddenWords, 'function');
});

test('結構：章節引用不存在的單元、category 不存在、frontmatter 缺 title', async () => {
  const root = await makeSite({
    'content/courses/b/course.yaml': 'title: B\nsummary: s\ncategory: nope\nstatus: published\nupdated: 2026-12-10\nchapters:\n  - title: 一\n    units: [ghost, ok]\n',
    'content/courses/b/units/ok/unit.md': '---\nsummary: 沒有標題\n---\n\n內容\n',
  });
  const r = await analyze(root, { includeDrafts: true });
  const errs = rules(r);
  assert.ok(errs.includes('chapter-unit-missing'));
  assert.ok(errs.includes('category-unknown'));
  assert.ok(errs.includes('unit-schema'));
});

test('YAML 語法錯誤回報行號', async () => {
  const root = await makeSite({
    ...course('a', { units: ['u'] }),
    'content/courses/a/units/u/unit.md': '---\ntitle: a\nobjectives: [x\n---\n\n內容\n',
  });
  const r = await analyze(root, { includeDrafts: true });
  const y = find(r, 'yaml-parse');
  assert.ok(y);
  assert.ok(y.line >= 2 && y.line <= 4, `line=${y.line}`);
});

test('元件標籤要獨立一行、結束標籤要成對', async () => {
  const r = await checkBody(fm('<ac-callout type="tip">\n\n內容\n\n沒有結束'));
  assert.ok(rules(r).includes('component-unclosed'));
  const r2 = await checkBody(fm('<ac-callout type="tip">\n內容</ac-callout>'));
  assert.ok(rules(r2).includes('component-tag-line'));
});

test('widget：檔案不存在、語法錯誤、外部 import', async () => {
  const r = await checkBody(fm('<ac-widget src="./widgets/missing.js">\n\n說明\n\n</ac-widget>\n\n<ac-widget src="./widgets/bad.js">\n\n說明\n\n</ac-widget>'), {
    'content/courses/a/units/u/widgets/bad.js': 'export function mount(el, ctx) {\n  const x = ;\n}\n',
    'content/courses/a/units/u/widgets/ext.js': "import x from 'https://cdn.example.com/x.js';\nexport function mount() {}\n",
  });
  const errs = rules(r);
  assert.ok(errs.includes('widget-missing'));
  const syn = find(r, 'widget-syntax');
  assert.ok(syn);
  assert.equal(syn.line, 2);
  assert.ok(errs.includes('external-resource'));
});

test('runs JSON：schema 錯誤與資料檔不存在', async () => {
  const r = await checkBody(fm('<ac-run src="./runs/missing.json"></ac-run>\n\n<ac-run src="./runs/bad.json"></ac-run>'), {
    'content/courses/a/units/u/runs/bad.json': { schema: 'agentclass.run/1', steps: 'nope' },
  });
  const errs = rules(r);
  assert.ok(errs.includes('data-src-missing'), JSON.stringify(r.problems));
  assert.ok(errs.includes('run-schema'));
});

test('CLI：check --json 的格式與結束碼；用法錯誤是 2', async () => {
  const root = await makeSite({ ...course('a', { units: ['u'] }), 'content/courses/a/units/u/unit.md': fm('[壞](../nope/)') });
  const out = spawnSync(process.execPath, [path.join(ROOT, 'site/cli/check.mjs'), '--json', '--root', root], { encoding: 'utf8' });
  assert.equal(out.status, 1);
  const j = JSON.parse(out.stdout.trim().split('\n').pop());
  assert.equal(j.ok, false);
  const p = j.problems.find((x) => x.rule === 'link-broken');
  assert.deepEqual(Object.keys(p).sort(), ['file', 'level', 'line', 'message', 'rule']);
  assert.equal(p.file, 'content/courses/a/units/u/unit.md');
  const bad = spawnSync(process.execPath, [path.join(ROOT, 'site/cli/check.mjs'), '--bogus'], { encoding: 'utf8' });
  assert.equal(bad.status, 2);
  const unitOnly = spawnSync(process.execPath, [path.join(ROOT, 'site/cli/check.mjs'), '--json', '--root', root, '--unit', 'a/u'], { encoding: 'utf8' });
  assert.equal(JSON.parse(unitOnly.stdout.trim().split('\n').pop()).ok, false);
});

test('CLI：build --json 最後一行是摘要', async () => {
  const root = await makeSite({ ...course('a', { units: ['u'] }), 'content/courses/a/units/u/unit.md': fm('內容') });
  const out = spawnSync(process.execPath, [path.join(ROOT, 'site/cli/build.mjs'), '--json', '--root', root, '--out', path.join(root, 'o')], { encoding: 'utf8' });
  assert.equal(out.status, 0, out.stderr);
  const j = JSON.parse(out.stdout.trim().split('\n').pop());
  assert.equal(j.ok, true);
  assert.deepEqual(j.courses[0].units[0], { id: 'u', title: '單元', path: '/c/a/u/' });
  assert.ok(Array.isArray(j.warnings) && Array.isArray(j.errors));
  const bad = spawnSync(process.execPath, [path.join(ROOT, 'site/cli/build.mjs'), '--out'], { encoding: 'utf8' });
  assert.equal(bad.status, 2);
});
