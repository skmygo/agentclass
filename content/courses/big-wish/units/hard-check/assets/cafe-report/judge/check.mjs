import { performance } from 'node:perf_hooks';
import { readFileSync } from 'node:fs';
import { buildReport as original } from './original.mjs';
import { buildReport as current } from '../report.mjs';
import { makeData } from './data.mjs';

let same = 0;
for (let seed = 1; seed <= 300; seed++) {
  const { menu, orders } = makeData(seed, { items: seed % 12, orders: seed % 60, customers: 1 + (seed % 9), days: 1 + (seed % 40) });
  const before = JSON.stringify([menu, orders]);
  const want = JSON.stringify(original(menu, orders));
  const got = JSON.stringify(current(menu, orders));
  if (want !== got) { console.log(`結果不同，seed=${seed}`); process.exit(1); }
  if (JSON.stringify([menu, orders]) !== before) { console.log(`改到輸入資料，seed=${seed}`); process.exit(1); }
  same++;
}

const big = makeData(7, { items: 200, orders: 4000, customers: 400, days: 180 });
const time = (fn, n) => {
  const runs = [];
  for (let i = 0; i < n; i++) { const t = performance.now(); fn(big.menu, big.orders); runs.push(performance.now() - t); }
  return runs.sort((a, b) => a - b)[Math.floor(n / 2)];
};
const slow = time(original, 3);
const fast = time(current, 15);
const lines = (f) => readFileSync(new URL(f, import.meta.url), 'utf8').split('\n').filter((l) => l.trim()).length;
console.log(JSON.stringify({ same: `${same}/300`, originalMs: +slow.toFixed(1), currentMs: +fast.toFixed(2), speedup: +(slow / fast).toFixed(1), lines: `${lines('./original.mjs')} -> ${lines('../report.mjs')}` }));
