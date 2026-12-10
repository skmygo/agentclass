#!/usr/bin/env node
// npm run build -- --out <dir> [--base /prefix/] [--preview] [--json]
// 結束碼：0 成功；1 內容有錯；2 用法或環境錯。
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, UsageError, formatProblem } from '../lib/args.mjs';
import { build } from '../lib/build.mjs';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let opts;
try {
  opts = parseArgs(process.argv.slice(2), {
    out: { default: 'dist' }, base: { default: '/' }, preview: { type: 'boolean', default: false },
    json: { type: 'boolean', default: false }, help: { type: 'boolean' }, root: { default: DEFAULT_ROOT },
  });
} catch (e) {
  console.error(e.message);
  console.error('用法：npm run build -- --out <dir> [--base /prefix/] [--preview] [--json]');
  process.exit(2);
}
if (opts.help) {
  console.log('用法：npm run build -- --out <dir> [--base /prefix/] [--preview] [--json]');
  process.exit(0);
}
try {
  const r = await build({ root: path.resolve(opts.root), out: path.resolve(process.env.INIT_CWD || process.cwd(), opts.out), base: opts.base, preview: opts.preview, log: (m) => console.error(m) });
  for (const p of [...r.errors, ...r.warnings]) console.error(formatProblem(p));
  if (opts.json) {
    console.log(JSON.stringify({ ok: r.ok, courses: r.courses, warnings: r.warnings, errors: r.errors }));
  } else {
    const rel = path.relative(process.cwd(), r.outDir);
    const shown = !rel ? '.' : rel.startsWith('..') ? r.outDir : rel; // 在目前目錄外就顯示絕對路徑
    console.error(r.ok ? `完成 → ${shown}` : `有 ${r.errors.length} 個錯誤`);
  }
  process.exit(r.ok ? 0 : 1);
} catch (e) {
  if (opts.json) console.log(JSON.stringify({ ok: false, courses: [], warnings: [], errors: [{ level: 'error', rule: 'internal', message: e.message }] }));
  console.error(e.usage ? e.message : e.stack || e.message);
  process.exit(e.usage || e instanceof UsageError ? 2 : 2);
}
