#!/usr/bin/env node
// 冒煙測試：預覽建置 → 起本機靜態伺服器（127.0.0.1:3241–3249）→ 逐頁檢查 → 截圖到 shots/。
//   npm run smoke [-- --no-build] [--only <路徑片段>] [--prod] [--all-shots]
//   --all-shots：每頁的 1280／390 × 淺／深色都截圖（預設只截淺色、390 深色與首頁／showcase 的 1280 深色）
// 檢查：沒有 console error、所有 ac-* 都升級完成（data-ac-ready）、390／1280 寬沒有橫向捲動、主要互動點得動、
//       畫面上沒有露出行內 Markdown 的反引號（`程式碼` 沒被渲染，或多出一對空的 ``）。
import path from 'node:path';
import { mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build } from '../../lib/build.mjs';
import { createServer, listenFirstFree } from '../../cli/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const args = process.argv.slice(2);
const flag = (k) => args.includes(k);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const OUT = path.join(ROOT, '.tmp/smoke-dist');
const SHOTS = path.join(ROOT, 'shots');
const WIDTHS = [1280, 390];

const failures = [];
const fail = (page, msg) => { failures.push(`${page}: ${msg}`); console.log(`  ✗ ${msg}`); };
const warnings = [];
const warn = (page, msg) => { warnings.push(`${page}: ${msg}`); console.log(`  ! ${msg}`); };

console.log('建置（預覽模式）…');
const result = await build({ root: ROOT, out: OUT, preview: !flag('--prod'), base: '/' });
if (!result.ok) {
  for (const e of result.errors) console.log(`  建置錯誤 ${e.file}:${e.line ?? ''} ${e.message}`);
  // --allow-build-errors：內容有錯（例如別門課的佔位單元）時仍檢查指定的頁面
  if (!flag('--allow-build-errors')) process.exit(1);
  console.log('  （--allow-build-errors：繼續檢查頁面）');
}
await rm(SHOTS, { recursive: true, force: true });
await mkdir(SHOTS, { recursive: true });

const server = createServer(OUT);
const port = await listenFirstFree(server, 3241, 3249);
const origin = `http://127.0.0.1:${port}`;
console.log(`伺服器 ${origin}（pid ${process.pid}）`);

const pages = ['/', '/search/?q=網路', '/does-not-exist/'];
const cats = new Set();
for (const c of result.courses) {
  pages.push(c.path);
  for (const u of c.units) pages.push(u.path);
}
for (const f of (await import('node:fs')).readdirSync(path.join(OUT, 'category'))) cats.add(`/category/${f}/`);
pages.push(...cats);
// --only 可以給多次；值是網址的一部分（結尾加 $ 表示整個網址完全相同，例如 --only '/$' 只跑首頁）
const onlys = args.flatMap((a, i) => (a === '--only' && args[i + 1] != null ? [args[i + 1]] : []));
const matchOnly = (p) => onlys.some((o) => (o.endsWith('$') ? p === o.slice(0, -1) : p.includes(o)));
const list = onlys.length ? pages.filter(matchOnly) : pages;

const browser = await chromium.launch({ channel: 'chrome', headless: true });

async function waitReady(page) {
  // 等所有 ac-* 升級（最多 10 秒）
  return page.waitForFunction(() => {
    const els = Array.from(document.querySelectorAll('*')).filter((e) => e.tagName.startsWith('AC-'));
    return els.every((e) => e.hasAttribute('data-ac-ready'));
  }, null, { timeout: 10000 }).then(() => true, () => false);
}

async function inspect(page, url) {
  return page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('*')).filter((e) => e.tagName.startsWith('AC-'));
    const undef = els.filter((e) => !customElements.get(e.tagName.toLowerCase())).map((e) => e.tagName.toLowerCase());
    const notReady = els.filter((e) => !e.hasAttribute('data-ac-ready')).map((e) => e.tagName.toLowerCase());
    const errored = els.filter((e) => e.getAttribute('data-ac-ready') === 'error' && !e.closest('[data-expect-error]')).map((e) => `${e.tagName.toLowerCase()}: ${e.querySelector('.ac-error__msg')?.textContent || ''}`);
    const sw = document.documentElement.scrollWidth;
    // 找出撐破版面的元素（除錯用）
    const wide = [];
    if (sw > innerWidth + 1) {
      for (const e of document.querySelectorAll('body *')) {
        const r = e.getBoundingClientRect();
        if (r.right > innerWidth + 1 && r.width > 0 && getComputedStyle(e).position !== 'fixed') {
          wide.push(`${e.tagName.toLowerCase()}.${String(e.className).slice(0, 40)} right=${Math.round(r.right)}`);
          if (wide.length > 4) break;
        }
      }
    }
    // 露出來的反引號：看得到的文字節點（程式碼、輸入框以外）裡有成對的 `…` 或空的 ``。
    // 單元 widget 自己畫的內容與舊課的互動示範不是元件庫產生的，只列為警告。
    const ticks = [];
    const visible = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { if (e.hidden) return false; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return false; } return true; };
    const main = document.querySelector('main') || document.body;
    const tw = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      if (!/`[^`\n]+`|``/.test(n.nodeValue)) continue;
      const p = n.parentElement;
      if (!p || p.closest('pre, code, kbd, samp, textarea, script, style, .ac-sr-only') || !visible(p)) continue;
      const host = p.closest('.ac-widget__root, ac-legacy') ? 'warn' : 'fail';
      const where = p.closest('[class*="ac-"]');
      ticks.push({ host, text: `${where ? `.${String(where.className).split(' ')[0]}` : p.tagName.toLowerCase()}「${n.nodeValue.trim().slice(0, 60)}」` });
      if (ticks.length > 8) break;
    }
    return { count: els.length, tags: [...new Set(els.map((e) => e.tagName.toLowerCase()))], undef, notReady, errored, sw, iw: innerWidth, wide, ticks };
  });
}

// 主要互動：每種元件挑一個實例操作，確認畫面有反應
async function interactions(page, url) {
  const done = [];
  const tryStep = async (name, fn) => {
    try {
      const r = await fn();
      if (r === null) return; // 頁面沒有這個元件
      if (r !== true) fail(url, `互動失敗：${name}${typeof r === 'string' ? `（${r}）` : ''}`);
      else done.push(name);
    } catch (e) {
      fail(url, `互動失敗：${name}（${e.message.split('\n')[0]}）`);
    }
  };

  // 要在其他互動之前：後面的操作會捲動頁面
  await tryStep('只打開不算完成', async () => {
    if (!(await page.locator('[data-complete]').count())) return null;
    await page.waitForTimeout(600); // 元件就緒後還要等高度穩定才判斷（client/progress.js 的 watchEnd）
    const r = await page.evaluate(() => ({ end: document.querySelector('.unit-foot').getBoundingClientRect().top <= innerHeight, done: document.querySelector('[data-complete]').getAttribute('aria-pressed') === 'true' }));
    return r.end || !r.done || '還沒看到內容結尾就標成已完成';
  });

  await tryStep('測驗作答', async () => {
    const q = page.locator('ac-quiz').first();
    if (!(await q.count())) return null;
    const radio = q.locator('input[type="radio"]').first();
    if (!(await radio.count())) return 'ac-quiz 裡沒有單選題';
    await radio.scrollIntoViewIfNeeded();
    const before = await q.innerText();
    await radio.check({ force: true });
    const btn = q.locator('button:has-text("檢查"), button:has-text("送出")').first();
    if (await btn.count() && await btn.isVisible() && await btn.isEnabled().catch(() => false)) await btn.click().catch(() => {});
    await page.waitForTimeout(250);
    if ((await q.innerText()) === before) return 'ac-quiz 作答後畫面沒有變化';
    // 第一次答錯：先不給答案與解說；按「看答案」之後才有
    const item = q.locator('.ac-quiz__q').filter({ has: page.locator('input[type="radio"]') }).first();
    const reveal = item.locator('.ac-quiz__reveal');
    if (await reveal.isVisible()) {
      if (await item.locator('.ac-quiz__answer, .ac-quiz__explain, .is-correct').count()) return '第一次答錯就露出正確答案';
      await reveal.click();
      if (!(await item.locator('.ac-quiz__answer').isVisible())) return '按「看答案」後沒有顯示正確答案';
    }
    return true;
  });

  await tryStep('終端機回放單步', async () => {
    const t = page.locator('ac-terminal').first();
    if (!(await t.count())) return null;
    await t.scrollIntoViewIfNeeded();
    const next = t.locator('button[aria-label*="下一步"], button[title*="下一步"]').first();
    if (!(await next.count())) return '找不到「下一步」按鈕';
    const before = await t.innerText();
    await next.click();
    await page.waitForTimeout(400);
    return (await t.innerText()) !== before || '按下一步後畫面沒有變化';
  });

  await tryStep('分頁切換', async () => {
    const tabs = page.locator('ac-tabs [role="tab"], ac-code [role="tab"]');
    if ((await tabs.count()) < 2) return null;
    const second = tabs.nth(1);
    await second.scrollIntoViewIfNeeded();
    await second.click();
    await page.waitForTimeout(100);
    return (await second.getAttribute('aria-selected')) === 'true' || '第二個分頁沒有被選取';
  });

  await tryStep('playground 改字會更新預覽', async () => {
    const pg = page.locator('ac-playground').filter({ has: page.locator('iframe') }).first();
    if (!(await pg.count())) return null;
    const ta = pg.locator('textarea:visible').first();
    if (!(await ta.count())) return '找不到可編輯區';
    await ta.scrollIntoViewIfNeeded();
    const frame = pg.locator('iframe').first();
    const before = await frame.getAttribute('srcdoc');
    await ta.click();
    await ta.press('End');
    await ta.type('<!-- smoke -->');
    await page.waitForTimeout(900);
    const after = await frame.getAttribute('srcdoc');
    return (after !== before && (after || '').includes('smoke')) || 'iframe 內容沒有更新';
  });

  await tryStep('逐步圖解下一步', async () => {
    const s = page.locator('ac-steps').first();
    if (!(await s.count())) return null;
    await s.scrollIntoViewIfNeeded();
    const next = s.locator('button[aria-label*="下一步"], button:has-text("下一步")').first();
    if (!(await next.count())) return '找不到下一步按鈕';
    const before = await s.innerText();
    await next.click();
    await page.waitForTimeout(250);
    return (await s.innerText()) !== before || '按下一步後畫面沒有變化';
  });

  // 舊課（搬遷）的互動示範：依序操作 <ac-legacy> 裡看得到的按鈕／滑桿／下拉（最多 4 個），
  // 任何一個讓畫面（DOM 或 canvas）有變化就算點得動
  await tryStep('舊課互動示範', async () => {
    const isl = page.locator('ac-legacy').filter({ has: page.locator('button, input[type="range"], select') }).first();
    if (!(await isl.count())) return null;
    const ctrls = isl.locator('button:visible, input[type="range"]:visible, select:visible');
    const n = Math.min(await ctrls.count(), 4);
    if (!n) return '舊互動區塊裡沒有看得到的按鈕或滑桿';
    const snap = () => isl.evaluate((el) => el.innerHTML + Array.from(el.querySelectorAll('canvas')).map((c) => { try { return c.toDataURL(); } catch { return ''; } }).join(''));
    const tried = [];
    for (let k = n - 1; k >= 0; k--) {
      const ctrl = ctrls.nth(k);
      await ctrl.scrollIntoViewIfNeeded();
      await page.waitForTimeout(150);
      const before = await snap();
      const kind = await ctrl.evaluate((el) => (el.tagName === 'INPUT' ? 'range' : el.tagName.toLowerCase()));
      tried.push(kind);
      if (kind === 'range') {
        await ctrl.evaluate((el) => {
          const lo = Number(el.min || 0); const hi = Number(el.max || 100);
          el.value = String(Number(el.value) === hi ? lo : hi);
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        });
      } else if (kind === 'select') {
        const m = await ctrl.locator('option').count();
        const cur = await ctrl.evaluate((el) => el.selectedIndex);
        await ctrl.selectOption({ index: cur === m - 1 ? 0 : m - 1 });
      } else {
        await ctrl.click();
      }
      await page.waitForTimeout(700);
      if ((await snap()) !== before) return true;
    }
    return `操作 ${tried.join('、')} 後畫面都沒有變化`;
  });

  await tryStep('搜尋有結果', async () => {
    if (!url.startsWith('/search/')) return null;
    await page.waitForSelector('.search-hit', { timeout: 4000 });
    return (await page.locator('.search-hit').count()) > 0;
  });

  await tryStep('看到結尾自動完成、完成按鈕', async () => {
    const btn = page.locator('[data-complete]');
    if (!(await btn.count())) return null;
    await btn.scrollIntoViewIfNeeded();
    const pressed = (v) => page.waitForSelector(`[data-complete][aria-pressed="${v}"]`, { timeout: 5000 }).then(() => true, () => false);
    if (!(await pressed('true'))) return '看到內容結尾後沒有標成已完成';
    await page.waitForTimeout(1600); // 剛自動完成時的點擊不算取消（client/progress.js 的 JUST_DONE）
    await btn.click();
    if (!(await pressed('false'))) return '再按一次沒有取消';
    await btn.click();
    return (await pressed('true')) || '完成按鈕沒有切換狀態';
  });
  return done;
}

let shotCount = 0;
for (const url of list) {
  console.log(`\n${url}`);
  for (const width of WIDTHS) {
    for (const theme of width === 390 ? ['light', 'dark'] : ['light', 'dark']) {
      const ctx = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, colorScheme: theme, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
      const resp = await page.goto(origin + url, { waitUntil: 'load' });
      const expect404 = url === '/does-not-exist/';
      if (!expect404 && resp.status() !== 200) fail(url, `HTTP ${resp.status()}`);
      if (expect404 && resp.status() !== 404) fail(url, `應該是 404，得到 ${resp.status()}`);
      const ready = await waitReady(page);
      const info = await inspect(page, url);
      const tag = `[${width}/${theme}]`;
      if (info.undef.length) fail(url, `${tag} 未定義的元件：${[...new Set(info.undef)].join(', ')}`);
      if (!ready) fail(url, `${tag} 未完成升級：${[...new Set(info.notReady)].join(', ')}`);
      if (info.errored.length) fail(url, `${tag} 元件錯誤：${info.errored.join(' | ')}`);
      if (info.sw > info.iw + 1) fail(url, `${tag} 橫向捲動 scrollWidth=${info.sw} > ${info.iw}：${info.wide.join(' ; ')}`);
      if (width === 1280 && theme === 'light') {
        const bad = info.ticks.filter((t) => t.host === 'fail').map((t) => t.text);
        const soft = info.ticks.filter((t) => t.host === 'warn').map((t) => t.text);
        if (bad.length) fail(url, `${tag} 畫面上露出反引號：${bad.join(' ; ')}`);
        if (soft.length) warn(url, `${tag} widget／舊課示範的文字露出反引號（內容自己的問題）：${soft.join(' ; ')}`);
      }
      let done = [];
      if (theme === 'light') done = await interactions(page, url);
      // 404 頁本身的資源載入錯誤（瀏覽器對 404 狀態印的訊息）不算
      const realErrors = errors.filter((e) => !(expect404 && /404/.test(e)));
      if (realErrors.length) fail(url, `${tag} console error：${realErrors.slice(0, 3).join(' | ')}`);
      const name = `${url.replace(/[/?=&]+/g, '_').replace(/^_|_$/g, '') || 'home'}-${width}-${theme}.png`;
      if (flag('--all-shots') || theme === 'light' || width === 390 || /showcase|how-to-use\/$|^\/$/.test(url)) {
        await page.evaluate(() => scrollTo(0, 0));
        await page.screenshot({ path: path.join(SHOTS, name), fullPage: true });
        shotCount++;
      }
      console.log(`  ${tag} 元件 ${info.count}（${info.tags.join(' ') || '無'}）${done.length ? ` 互動：${done.join('、')}` : ''}`);
      await ctx.close();
    }
  }
}

// 沒有 JS：內容仍可讀（主要內容有文字、元件的靜態後備內容可見、沒有橫向捲動）
console.log('\n沒有 JavaScript 的情況');
for (const url of list.filter((u) => /^\/c\/[^/]+\/[^/]+\/$/.test(u))) {
  for (const width of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(origin + url, { waitUntil: 'load' });
    const info = await page.evaluate(() => {
      const main = document.querySelector('.unit-body');
      const fb = Array.from(document.querySelectorAll('.ac-fallback'));
      const hiddenFb = fb.filter((f) => f.offsetParent === null && !f.closest('[hidden]'));
      return { text: (main?.innerText || '').length, fb: fb.length, hiddenFb: hiddenFb.length, sw: document.documentElement.scrollWidth, iw: innerWidth };
    });
    if (info.text < 200) fail(url, `[no-js ${width}] 主要內容文字太少（${info.text} 字）`);
    if (info.hiddenFb) fail(url, `[no-js ${width}] 有 ${info.hiddenFb} 個靜態後備內容沒有顯示`);
    if (info.sw > info.iw + 1) fail(url, `[no-js ${width}] 橫向捲動 scrollWidth=${info.sw}`);
    if (width === 390 && /showcase/.test(url)) {
      await page.screenshot({ path: path.join(SHOTS, `nojs-${url.replace(/[/?=&]+/g, '_').replace(/^_|_$/g, '')}-${width}.png`), fullPage: true });
      shotCount++;
    }
    console.log(`  ${url} [no-js ${width}] 文字 ${info.text} 字、後備內容 ${info.fb} 個`);
    await ctx.close();
  }
}

await browser.close();
server.close();
console.log(`\n頁面 ${list.length}、截圖 ${shotCount} 張 → shots/`);
if (warnings.length) {
  console.log(`\n警告（${warnings.length}，不算失敗）：`);
  for (const w of warnings) console.log(`  - ${w}`);
}
if (failures.length) {
  console.log(`\n冒煙測試失敗（${failures.length}）：`);
  for (const f of failures) console.log(`  - ${f}`);
  process.exit(1);
}
console.log('冒煙測試全部通過');
