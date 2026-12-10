#!/usr/bin/env node
// 搬遷審稿用：建置到自己的目錄、在指定埠起伺服器，逐一檢查並截圖指定課程的單元。
// 可以多個同時跑（各用不同的 --port；建置與截圖目錄依 --tag 分開，不會互相覆蓋）。
//
//   node tools/migrate-legacy/shoot.mjs --course local-llm --port 3243 [--only kv-cache] [--tag local-llm]
//
// 每個單元：1280／390 寬 × 淺色／深色，檢查 console error、橫向捲動、舊互動（ac-legacy 裡的按鈕／滑桿）點得動；
// 截圖到 .tmp/shoot-<tag>/shots/<單元>-<寬>-<主題>.png（全頁）。
import path from 'node:path';
import { mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build } from '../../site/lib/build.mjs';
import { createServer } from '../../site/cli/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const course = opt('--course');
const port = Number(opt('--port', '3242'));
const only = opt('--only');
const tag = opt('--tag', course || 'all');
if (port < 3241 || port > 3249) { console.error('--port 只能用 3241–3249'); process.exit(2); }
const OUT = path.join(ROOT, `.tmp/shoot-${tag}/dist`);
const SHOTS = path.join(ROOT, `.tmp/shoot-${tag}/shots`);

const result = await build({ root: ROOT, out: OUT, preview: true, base: '/' });
if (!result.ok) {
  for (const e of result.errors) console.log(`建置錯誤 ${e.file}:${e.line ?? ''} ${e.message}`);
  process.exit(1);
}
await rm(SHOTS, { recursive: true, force: true });
await mkdir(SHOTS, { recursive: true });
const server = createServer(OUT);
await new Promise((res, rej) => { server.once('error', rej); server.listen(port, '127.0.0.1', res); });
const origin = `http://127.0.0.1:${port}`;

const units = [];
for (const c of result.courses) {
  if (course && c.id !== course) continue;
  if (!only) units.push({ id: `_course-${c.id}`, path: c.path });
  for (const u of c.units) if (!only || only.split(',').includes(u.id)) units.push({ id: u.id, path: u.path });
}

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const problems = [];
for (const u of units) {
  const line = [];
  for (const width of [1280, 390]) {
    for (const theme of ['light', 'dark']) {
      const ctx = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, colorScheme: theme });
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
      await page.goto(origin + u.path, { waitUntil: 'load' });
      await page.waitForTimeout(500);
      const info = await page.evaluate(() => {
        const sw = document.documentElement.scrollWidth;
        const wide = [];
        if (sw > innerWidth + 1) {
          for (const e of document.querySelectorAll('body *')) {
            const r = e.getBoundingClientRect();
            if (r.right > innerWidth + 1 && r.width > 0) { wide.push(`${e.tagName.toLowerCase()}#${e.id}.${String(e.className).slice(0, 30)}`); if (wide.length > 4) break; }
          }
        }
        return { sw, iw: innerWidth, wide };
      });
      const t = `${width}/${theme}`;
      if (info.sw > info.iw + 1) problems.push(`${u.id} [${t}] 橫向捲動 ${info.sw}>${info.iw}：${info.wide.join(' ; ')}`);
      if (theme === 'light' && width === 1280) {
        const isl = page.locator('ac-legacy').filter({ has: page.locator('button, input[type="range"], select') }).first();
        if (await isl.count()) {
          const ctrls = isl.locator('button:visible, input[type="range"]:visible, select:visible');
          const n = Math.min(await ctrls.count(), 4);
          const snap = () => isl.evaluate((el) => el.innerHTML + Array.from(el.querySelectorAll('canvas')).map((c) => c.toDataURL()).join(''));
          let ok = false;
          for (let k = n - 1; k >= 0 && !ok; k--) {
            const c = ctrls.nth(k);
            await c.scrollIntoViewIfNeeded();
            const before = await snap();
            const kind = await c.evaluate((el) => el.tagName);
            if (kind === 'INPUT') {
              await c.evaluate((el) => { el.value = String(Number(el.value) === Number(el.max || 100) ? Number(el.min || 0) : Number(el.max || 100)); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
            } else if (kind === 'SELECT') {
              const m = await c.locator('option').count();
              await c.selectOption({ index: m - 1 });
            } else await c.click();
            await page.waitForTimeout(700);
            ok = (await snap()) !== before;
          }
          line.push(ok ? '互動 OK' : '互動沒反應');
          if (!ok) problems.push(`${u.id} 舊互動點了沒有反應`);
        }
        await page.evaluate(() => scrollTo(0, 0));
      }
      if (errors.length) problems.push(`${u.id} [${t}] console error：${errors.slice(0, 3).join(' | ')}`);
      await page.screenshot({ path: path.join(SHOTS, `${u.id}-${width}-${theme}.png`), fullPage: true });
      await ctx.close();
    }
  }
  console.log(`${u.id} ${line.join(' ')}`);
}
await browser.close();
server.close();
console.log(`截圖：${path.relative(ROOT, SHOTS)}/`);
if (problems.length) {
  console.log(`問題（${problems.length}）：`);
  for (const p of problems) console.log(`  - ${p}`);
  process.exit(1);
}
console.log('沒有發現問題');
