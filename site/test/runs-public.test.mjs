// 實跑紀錄的公開輸出：主機規格（CPU 核數、記憶體、GPU、主機名）不出現在網頁與建置輸出；來源檔不動。
// check：實跑紀錄裡的禁用字（含超長單行、JSON 跳脫）一律是 error。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { build } from '../lib/build.mjs';
import { publicRunData, publicEnv, envRows, PUBLIC_ENV_KEYS } from '../components/run/shared.js';
import { makeSite, course, FILLER, ROOT } from './helpers.mjs';

const HOST_ENV = {
  kind: 'docker-host', image: null, image_digest: null, os: 'Ubuntu 24.04.3 LTS', kernel: '7.0.0-34-generic', arch: 'x86_64',
  cpus: 28, memory: '126g', gpu: { name: 'Example GPU 24GB' }, hostname: 'build-box-7', tools: { docker: '28.5.1' },
};
const run = (env, steps = [{ cmd: 'docker ps', cwd: '/work', exit_code: 0, duration_ms: 12, output: 'CONTAINER ID   IMAGE\n' }]) => ({
  schema: 'agentclass.run/1', id: 'x', title: '測試', recorded_at: '2026-12-11T09:00:00+08:00', env, steps,
});

test('publicEnv／publicRunData：只留白名單欄位，巢狀紀錄也處理，沒有要拿掉的就原樣回傳', () => {
  assert.deepEqual(PUBLIC_ENV_KEYS, ['kind', 'image', 'image_digest', 'os', 'kernel', 'arch', 'tools']);
  assert.deepEqual(publicEnv(HOST_ENV), {
    kind: 'docker-host', image: null, image_digest: null, os: 'Ubuntu 24.04.3 LTS', kernel: '7.0.0-34-generic', arch: 'x86_64', tools: { docker: '28.5.1' },
  });
  const src = run(HOST_ENV);
  const { data, changed } = publicRunData(src);
  assert.equal(changed, true);
  assert.equal(data.env.cpus, undefined);
  assert.equal(data.env.memory, undefined);
  assert.equal(data.env.hostname, undefined);
  assert.equal(data.recorded_at, src.recorded_at);
  assert.deepEqual(data.steps, src.steps);
  assert.equal(src.env.cpus, 28, '不改原物件');
  // 巢狀（playground JSON 的 record 之類）
  const nested = publicRunData({ files: [], record: run(HOST_ENV), cases: [{ run: run({ ...HOST_ENV }) }] });
  assert.equal(nested.changed, true);
  assert.equal(JSON.stringify(nested.data).includes('126g'), false);
  // 已經是公開欄位：不變、同一個物件
  const clean = run(publicEnv(HOST_ENV));
  assert.deepEqual(publicRunData(clean), { data: clean, changed: false });
  // 不是實跑紀錄的 JSON 不動
  const other = { env: { cpus: 4 }, items: [] };
  assert.equal(publicRunData(other).data, other);
});

test('環境欄（envRows）不顯示 CPU、記憶體、GPU、主機名', () => {
  const rows = envRows(run(HOST_ENV));
  const text = JSON.stringify(rows);
  for (const bad of ['28 核', '126g', 'Example GPU', 'build-box-7', 'CPU', '記憶體']) assert.ok(!text.includes(bad), `${bad} 不該出現：${text}`);
  assert.ok(rows.some(([k, v]) => k === '核心' && v === '7.0.0-34-generic'));
  assert.ok(rows.some(([k, v]) => k === '工具版本' && v.includes('docker 28.5.1')));
});

test('建置輸出：發布的 runs JSON、內嵌 JSON、靜態後備內容都沒有主機規格；來源檔不動', async () => {
  const srcJson = `${JSON.stringify(run(HOST_ENV), null, 2)}\n`;
  const inline = JSON.stringify(run({ ...HOST_ENV, kind: 'docker-sandbox', image: 'alpine:3.20' }));
  const root = await makeSite({
    ...course('pub', { units: ['u'] }),
    'content/courses/pub/units/u/runs/host.json': srcJson,
    'content/courses/pub/units/u/runs/plain.json': '{"note": "不是實跑紀錄的 JSON 原樣發布", "cpus": 8}\n',
    'content/courses/pub/units/u/unit.md': [
      '---', 'title: 單元', 'summary: s', 'objectives: [x]', '---', '',
      '<ac-run src="./runs/host.json"></ac-run>', '',
      '<ac-terminal src="./runs/host.json"></ac-terminal>', '',
      '<ac-run>', `<script type="application/json">${inline}</script>`, '</ac-run>', '',
    ].join('\n') + FILLER,
  });
  const r = await build({ root, out: 'dist' });
  assert.equal(r.ok, true, JSON.stringify(r.errors));
  const d = path.join(root, 'dist/c/pub/u');
  const pub = JSON.parse(await readFile(path.join(d, 'runs/host.json'), 'utf8'));
  assert.deepEqual(Object.keys(pub.env).sort(), [...PUBLIC_ENV_KEYS].sort());
  assert.equal(await readFile(path.join(d, 'runs/plain.json'), 'utf8'), '{"note": "不是實跑紀錄的 JSON 原樣發布", "cpus": 8}\n');
  assert.equal(await readFile(path.join(root, 'content/courses/pub/units/u/runs/host.json'), 'utf8'), srcJson, '來源檔不能被改');
  const html = await readFile(path.join(d, 'index.html'), 'utf8');
  for (const bad of ['126g', '"cpus"', '28 核', 'build-box-7', 'Example GPU', '記憶體上限']) assert.ok(!html.includes(bad), `HTML 出現 ${bad}`);
  assert.match(html, /7\.0\.0-34-generic/, '核心版本保留');
  // 整個輸出目錄都搜不到主機規格
  const all = [];
  const walk = async (dir) => { for (const e of await readdir(dir, { withFileTypes: true })) { const f = path.join(dir, e.name); if (e.isDirectory()) await walk(f); else if (/\.(html|json)$/.test(e.name)) all.push(f); } };
  await walk(path.join(root, 'dist'));
  for (const f of all) {
    const t = await readFile(f, 'utf8');
    assert.ok(!t.includes('126g') && !t.includes('build-box-7'), `${path.relative(root, f)} 出現主機規格`);
  }
});

test('check：實跑紀錄裡的禁用字是 error（含整段輸出擠在一行超過 2 萬字、JSON 跳脫後才看得出來的字）', async () => {
  const long = `${'x'.repeat(30000)} secret-host-xyz ${'y'.repeat(10)}`;
  const runJson = JSON.stringify(run({ kind: 'docker-sandbox', image: 'alpine:3.20', tools: {} }, [
    { cmd: 'hostname', exit_code: 0, duration_ms: 1, output: 'ok\n' },
    { cmd: 'cat log', exit_code: 0, duration_ms: 1, output: long },
    // 原始檔裡是 secret-host-xyz（JSON 跳脫），解開後才是禁用字
    { cmd: 'echo', exit_code: 0, duration_ms: 1, output: 'PLACEHOLDER' },
  ])).replace('PLACEHOLDER', '\\u0073ecret-host-xyz');
  const root = await makeSite({
    ...course('a', { units: ['u'] }),
    'content/courses/a/units/u/unit.md': `---\ntitle: 單元\nsummary: s\nobjectives: [x]\n---\n\n<ac-run src="./runs/r.json"></ac-run>\n${FILLER}`,
    'content/courses/a/units/u/runs/r.json': runJson,
  });
  const out = spawnSync(process.execPath, [path.join(ROOT, 'site/cli/check.mjs'), '--json', '--root', root], { env: { ...process.env, AC_FORBIDDEN_WORDS: 'secret-host-xyz' }, encoding: 'utf8' });
  const j = JSON.parse(out.stdout.trim().split('\n').pop());
  const hits = j.problems.filter((p) => p.rule === 'forbidden-host' && p.file.endsWith('runs/r.json'));
  assert.equal(out.status, 1);
  assert.equal(hits.length, 2, JSON.stringify(j.problems));
  assert.ok(hits.every((p) => p.level === 'error'));
  assert.ok(hits.some((p) => p.message.includes('steps[1].output')));
  assert.ok(hits.some((p) => p.message.includes('steps[2].output')));
});
