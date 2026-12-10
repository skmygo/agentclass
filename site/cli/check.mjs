#!/usr/bin/env node
// npm run check -- [--json] [--course <id>] [--unit <course>/<unit>]
// 不建置的內容檢查。有 error 時結束碼 1；用法錯 2。
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, formatProblem } from '../lib/args.mjs';
import { analyze } from '../lib/check.mjs';
import { loadRedirects } from '../lib/build.mjs';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let opts;
try {
  opts = parseArgs(process.argv.slice(2), {
    json: { type: 'boolean', default: false }, course: {}, unit: {}, help: { type: 'boolean' }, root: { default: DEFAULT_ROOT },
  });
  if (opts.unit && !/^[^/]+\/[^/]+$/.test(opts.unit)) throw new Error('--unit 格式是 <course>/<unit>');
} catch (e) {
  console.error(e.message);
  console.error('用法：npm run check -- [--json] [--course <id>] [--unit <course>/<unit>]');
  process.exit(2);
}
if (opts.help) {
  console.log('用法：npm run check -- [--json] [--course <id>] [--unit <course>/<unit>]');
  process.exit(0);
}
try {
  const r = await analyze(path.resolve(opts.root), { includeDrafts: true, onlyCourse: opts.course || null, onlyUnit: opts.unit || null });
  if (!opts.course && !opts.unit) await loadRedirects(path.resolve(opts.root), r.problems);
  const problems = r.problems.map(({ level, file, line, rule, message }) => ({ level, file, ...(line ? { line } : {}), rule, message }));
  const ok = !problems.some((p) => p.level === 'error');
  if (opts.json) {
    console.log(JSON.stringify({ ok, problems }));
  } else {
    for (const p of problems) console.log(formatProblem(p));
    const ne = problems.filter((p) => p.level === 'error').length;
    console.log(ok ? `檢查通過（${problems.length} 個警告）` : `${ne} 個錯誤、${problems.length - ne} 個警告`);
  }
  process.exit(ok ? 0 : 1);
} catch (e) {
  if (opts.json) console.log(JSON.stringify({ ok: false, problems: [{ level: 'error', rule: 'internal', message: e.message }] }));
  console.error(e.stack || e.message);
  process.exit(2);
}
