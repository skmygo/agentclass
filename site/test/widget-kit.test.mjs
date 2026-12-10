// widget 共用工具（site/components/lib/widget-kit.js）的純函式，以及課程層級 _shared/ 的建置與檢查。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { runStep, findStep, outputLines, fmtDuration, stepBlocks, shellSplit, shellQuote, textWidth, clipText } from '../components/lib/widget-kit.js';
import { build } from '../lib/build.mjs';
import { analyze } from '../lib/check.mjs';
import { makeSite, course, FILLER } from './helpers.mjs';

const RUN = { schema: 'agentclass.run/1', steps: [
  { cmd: 'ip route', exit_code: 0, duration_ms: 12, output: 'default via 172.17.0.1 dev eth0\r\n172.17.0.0/16 dev eth0\n\n' },
  { cmd: 'curl -sS http://nope.invalid', exit_code: 6, duration_ms: 1530, output: '\u001b[31mcurl: (6) Could not resolve host\u001b[0m\n' },
] };

test('runStep／findStep：從 1 開始、找不到回傳 null', () => {
  assert.equal(runStep(RUN, 1).cmd, 'ip route');
  assert.equal(runStep(RUN, 0), null);
  assert.equal(runStep(RUN, 3), null);
  assert.equal(runStep(null, 1), null);
  assert.equal(findStep(RUN, 'curl').n, 2);
  assert.equal(findStep(RUN, /^ip\b/).step.exit_code, 0);
  assert.equal(findStep(RUN, (s) => s.exit_code === 6).n, 2);
  assert.equal(findStep(RUN, 'docker'), null);
});

test('outputLines／fmtDuration／stepBlocks', () => {
  assert.deepEqual(outputLines(RUN.steps[0].output), ['default via 172.17.0.1 dev eth0', '172.17.0.0/16 dev eth0']);
  assert.deepEqual(outputLines(RUN.steps[1].output), ['curl: (6) Could not resolve host']);
  assert.deepEqual(outputLines(''), []);
  assert.equal(fmtDuration(12), '12 ms');
  assert.equal(fmtDuration(1530), '1.53 秒');
  const b = stepBlocks(RUN.steps[1], { prompt: 'client$', showDuration: true });
  assert.deepEqual(b[0], { cmd: 'curl -sS http://nope.invalid', prompt: 'client$' });
  assert.equal(b[1].out, 'curl: (6) Could not resolve host');
  assert.equal(b[2].note, '# 結束碼 6，耗時 1.53 秒');
  const tail = stepBlocks(RUN.steps[0], { tail: 1 });
  assert.match(tail[1].note, /前 1 行省略/);
  assert.equal(tail[2].out, '172.17.0.0/16 dev eth0');
});

test('shellSplit／shellQuote', () => {
  assert.deepEqual(shellSplit(`docker run -e "A=b c" -e 'X=$HOME' --name web\\ 1 nginx`), ['docker', 'run', '-e', 'A=b c', '-e', 'X=$HOME', '--name', 'web 1', 'nginx']);
  assert.deepEqual(shellSplit(`echo "" ''`), ['echo', '', '']);
  assert.equal(shellQuote('nginx:1.31'), 'nginx:1.31');
  assert.equal(shellQuote('A=b c'), "'A=b c'");
  assert.equal(shellQuote("it's"), `'it'\\''s'`);
  assert.deepEqual(shellSplit(['docker', 'run', shellQuote('A=b c')].join(' ')), ['docker', 'run', 'A=b c']);
});

test('textWidth／clipText：中日韓字算全形', () => {
  assert.equal(textWidth('ab', 10), 12);
  assert.equal(textWidth('分支', 10), 20);
  assert.equal(clipText('feature/very-long-branch-name', 60, 10), 'feature/v…');
  assert.equal(clipText('main', 60, 10), 'main');
});

test('課程層級 _shared/：建置時發布到 c/<course>/_shared/，check 檢查語法與外部 import', async () => {
  const root = await makeSite({
    ...course('a', { units: ['u'] }),
    'content/courses/a/units/u/unit.md': `---\ntitle: 單元\nsummary: s\nobjectives: [x]\n---\n\n<ac-widget src="./widgets/sim.js">\n\n說明\n\n</ac-widget>\n${FILLER}`,
    'content/courses/a/units/u/widgets/sim.js': "export { mount } from '../../_shared/sim.js';\n",
    'content/courses/a/_shared/sim.js': 'export function mount(el) { el.textContent = "ok"; }\n',
    'content/courses/a/_shared/bad.js': "import x from 'https://cdn.example.com/x.js';\nexport const y = (;\n",
  });
  const r = await analyze(root, { includeDrafts: true });
  const shared = r.problems.filter((p) => p.file.startsWith('content/courses/a/_shared/'));
  assert.deepEqual(shared.map((p) => p.rule), ['widget-syntax'], JSON.stringify(shared));
  const root2 = await makeSite({
    ...course('a', { units: ['u'] }),
    'content/courses/a/units/u/unit.md': `---\ntitle: 單元\nsummary: s\nobjectives: [x]\n---\n\n<ac-widget src="./widgets/sim.js">\n\n說明\n\n</ac-widget>\n${FILLER}`,
    'content/courses/a/units/u/widgets/sim.js': "export { mount } from '../../_shared/sim.js';\n",
    'content/courses/a/_shared/sim.js': 'export function mount(el) { el.textContent = "ok"; }\n',
  });
  const b = await build({ root: root2, out: 'dist' });
  assert.equal(b.ok, true, JSON.stringify(b.errors));
  assert.ok(existsSync(path.join(root2, 'dist/c/a/_shared/sim.js')));
  assert.ok(existsSync(path.join(root2, 'dist/c/a/u/widgets/sim.js')));
});
