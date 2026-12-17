// 比較嚴的裁判：一次量完每一份成果，印成一張表。
//
//   node judge/all.mjs               量 results/ 裡的每一份
//   node judge/all.mjs report.mjs    只量你自己那一份
//   node judge/all.mjs --wrong       列出上一次答錯的題目（讀 result.json，不重新量）
//
// 「300 組」和原本的 check.mjs 是同一批隨機資料；「刁鑽題」在 cases.mjs，可以自己加題目。
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CASES, attempt } from './cases.mjs';
import { makeData } from './data.mjs';
import { buildReport as original } from './original.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const RESULT = resolve(ROOT, 'result.json');

/** 和 check.mjs 同樣的 300 組：結果要一字不差，而且不能改到輸入資料。回傳通過幾組 */
function compare300(current) {
  let same = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const { menu, orders } = makeData(seed, { items: seed % 12, orders: seed % 60, customers: 1 + (seed % 9), days: 1 + (seed % 40) });
    const before = JSON.stringify([menu, orders]);
    const want = JSON.stringify(original(menu, orders));
    let got;
    try { got = JSON.stringify(current(menu, orders)); } catch (e) { got = `丟出 ${e.name}`; }
    if (want === got && JSON.stringify([menu, orders]) === before) same++;
  }
  return same;
}

/** 同一份大資料（200 種品項、4000 筆訂單）重複跑 n 次，取中位數（毫秒） */
const big = makeData(7, { items: 200, orders: 4000, customers: 400, days: 180 });
function median(fn, n) {
  const runs = [];
  for (let i = 0; i < n; i++) { const t = performance.now(); fn(big.menu, big.orders); runs.push(performance.now() - t); }
  return runs.sort((a, b) => a - b)[n >> 1];
}

const countLines = (file) => readFileSync(file, 'utf8').split('\n').filter((l) => l.trim()).length;

/** results/ 裡的成果，依小願望、大願望、刪一半的順序 */
function defaultFiles() {
  const rank = (f) => ['small', 'big', 'half'].findIndex((p) => f.startsWith(p));
  return readdirSync(resolve(ROOT, 'results')).filter((f) => f.endsWith('.mjs'))
    .sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1))
    .map((f) => resolve(ROOT, 'results', f));
}

/** 量自己那一份之前，先說要等多久：還沒改快的程式，量 60 次要一分多鐘 */
function sayWait(file, fn) {
  const t = performance.now();
  fn(big.menu, big.orders);
  const once = (performance.now() - t) / 1000;
  if (once > 0.1) console.log(`${basename(file)} 跑一次要 ${once.toFixed(1)} 秒，要量 60 次，大約等 ${Math.ceil((once * 60) / 10) * 10} 秒。沒有當掉，請等一下。`);
}

async function measure(files, { wait = false } = {}) {
  const want = Object.fromEntries(CASES.map((c) => [c.id, attempt(original, c.orders)]));
  const originalMs = median(original, 3);
  const versions = [];
  for (const file of files) {
    const { buildReport } = await import(pathToFileURL(resolve(file)).href);
    if (wait) sayWait(file, buildReport);
    const same = compare300(buildReport);
    const ms = median(buildReport, 60);
    const wrong = {};
    for (const c of CASES) {
      const got = attempt(buildReport, c.orders);
      if (got !== want[c.id]) wrong[c.id] = got;
    }
    versions.push({ id: basename(file, '.mjs'), ms: +ms.toFixed(2), speedup: Math.round(originalMs / ms), same: `${same}/300`, lines: countLines(file), wrong });
  }
  return { originalMs: +originalMs.toFixed(1), originalLines: countLines(resolve(ROOT, 'judge/original.mjs')), want, versions };
}

// 中文字在終端機佔兩格，補空白時要算進去
const width = (s) => [...s].reduce((n, ch) => n + (ch.codePointAt(0) > 0x2e7f ? 2 : 1), 0);
const left = (s, n) => s + ' '.repeat(Math.max(0, n - width(s)));
const right = (s, n) => ' '.repeat(Math.max(0, n - width(s))) + s;
const row = (id, speedup, same, hard, ms, lines) =>
  console.log(left(id, 9) + right(speedup, 8) + right(same, 9) + right(hard, 8) + right(ms, 12) + right(lines, 8));

function printTable(r) {
  row('成果', '快幾倍', '300 組', '刁鑽題', '時間', '行數');
  row('original', '-', '-', '-', `${r.originalMs.toFixed(1)} ms`, `${r.originalLines} 行`);
  for (const v of r.versions) {
    row(v.id, `${v.speedup} 倍`, v.same, `${CASES.length - Object.keys(v.wrong).length}/${CASES.length}`, `${v.ms.toFixed(2)} ms`, `${v.lines} 行`);
  }
}

/** 列出答錯的題目：報表有 daily、top、customers 三個欄位，只印第一個不一樣的那欄 */
function printWrong(r) {
  const parse = (text) => (text.startsWith('{') ? JSON.parse(text) : null); // 「丟出 XxxError」不是報表
  const show = (text, key) => (parse(text) ? `${key} ${JSON.stringify(parse(text)[key])}` : text);
  let any = false;
  for (const v of r.versions) {
    for (const [id, got] of Object.entries(v.wrong)) {
      any = true;
      const want = r.want[id];
      const key = ['daily', 'top', 'customers'].find((k) => JSON.stringify(parse(want)?.[k]) !== JSON.stringify(parse(got)?.[k]));
      console.log(`${v.id}  答錯：${CASES.find((c) => c.id === id)?.label ?? id}`);
      console.log(`  原版  ${show(want, key)}`);
      console.log(`  它    ${show(got, key)}`);
    }
  }
  if (!any) console.log('沒有答錯的題目');
}

const args = process.argv.slice(2);
if (args.includes('--wrong') && !existsSync(RESULT)) {
  console.log('還沒有成績可以看。先跑一次 node judge/all.mjs，再跑這一行。');
  process.exitCode = 1;
} else if (args.includes('--wrong')) {
  printWrong(JSON.parse(readFileSync(RESULT, 'utf8')));
} else {
  if (args.length) console.log('正在量，先量原版，再量你的。');
  const result = await measure(args.length ? args : defaultFiles(), { wait: args.length > 0 });
  writeFileSync(RESULT, `${JSON.stringify(result, null, 2)}\n`);
  printTable(result);
  process.exitCode = result.versions.every((v) => v.same === '300/300' && !Object.keys(v.wrong).length) ? 0 : 1;
}
