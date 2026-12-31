#!/usr/bin/env node
// 學習進度的實際操作：用瀏覽器從沒有進度開始讀，桌機與手機尺寸各一次（約半分鐘）。
//   npm run smoke:progress                       預覽建置＋本機伺服器（127.0.0.1:3241–3249）
//   npm run smoke:progress -- --base <網址>      對已經部署的網站跑（不建置）
// 每一項用全新的瀏覽器資料；全程檢查沒有頁面錯誤，也沒有把資料送出去的請求。
// 正式網域會由 Cloudflare 自動插入流量統計（不在這個 repo 的程式裡）：只放行它，而且每一筆都要讀得到內容、內容沒有進度。
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build } from '../../lib/build.mjs';
import { createServer, listenFirstFree } from '../../cli/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const i = process.argv.indexOf('--base');
let base = i > 0 ? process.argv[i + 1].replace(/\/$/, '') : null;
let server = null;
if (!base) {
  const OUT = path.join(ROOT, '.tmp/smoke-progress-dist');
  const r = await build({ root: ROOT, out: OUT, preview: true, base: '/' });
  if (!r.ok) { for (const e of r.errors) console.log(`建置錯誤 ${e.file}:${e.line ?? ''} ${e.message}`); process.exit(1); }
  server = createServer(OUT);
  base = `http://127.0.0.1:${await listenFirstFree(server, 3241, 3249)}`;
}

const DEVICES = {
  desktop: { viewport: { width: 1280, height: 900 } },
  mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
};
const browser = await chromium.launch({ channel: 'chrome' });

// ---- 網站上的課：系列的第一門（A）與一門不在系列裡的課（B）
const probe = await browser.newPage();
const unitsOf = async (href) => {
  await probe.goto(base + href);
  return probe.locator('a.unit-row').evaluateAll((as) => as.map((a) => ({ href: a.getAttribute('href'), id: a.dataset.unit, title: a.querySelector('.unit-row__title').textContent })));
};
await probe.goto(`${base}/`);
const hrefA = await probe.locator('.series-card__course').first().getAttribute('href');
const hrefB = await probe.locator('.course-card').first().getAttribute('href');
const courseOf = async (href) => ({ href, id: href.split('/').at(-2), units: await unitsOf(href) });
const A = await courseOf(hrefA);
const B = await courseOf(hrefB);
await probe.close();

// ---- 操作
const complete = '[data-complete]';
const isDone = async (p) => (await p.getAttribute(complete, 'aria-pressed')) === 'true';
const waitDone = (p, v = true) => p.waitForSelector(`${complete}[aria-pressed="${v}"]`, { timeout: 6000 });
const endVisible = (p) => p.evaluate(() => document.querySelector('.unit-foot').getBoundingClientRect().top < innerHeight - 40);
/** 用滾輪往下讀到內容結尾，或往回捲到看不到結尾 */
async function read(p, { until = true } = {}) {
  await p.mouse.move(180, 400);
  for (let n = 0; n < 300 && (await endVisible(p)) !== until; n++) { await p.mouse.wheel(0, until ? 700 : -700); await p.waitForTimeout(40); }
  assert.equal(await endVisible(p), until, until ? '捲不到內容結尾' : '捲不回去');
}
const record = (ids, at, extra = {}) => ({ units: Object.fromEntries(ids.map((u) => [u, { read: 100, done: true, at }])), last: ids.at(-1), ...extra });
/** 直接放進瀏覽器的紀錄，再重新載入首頁 */
async function homeWith(p, entries) {
  await p.goto(`${base}/`);
  await p.evaluate((e) => { localStorage.clear(); for (const [k, v] of Object.entries(e)) localStorage.setItem(`ac:progress:${k}`, typeof v === 'string' ? v : JSON.stringify(v)); }, entries);
  await p.goto(`${base}/`);
}
const count = (p, c) => p.locator(`[data-course-progress="${c.id}"] .course-card__pct`).first().innerText();
const seriesCount = (p) => p.locator('.series-card').first().locator('[data-series-progress] .course-card__pct').innerText();
const nextUp = async (p) => {
  const box = p.locator('[data-next-up]');
  return (await box.isVisible()) ? { href: await box.locator('a').getAttribute('href').then((h) => new URL(h, base).pathname), text: await box.innerText() } : null;
};

const CASES = {
  '讀完一個單元：重新整理後還在，首頁出現「接著學」、數字跟著變': async (p) => {
    await p.addInitScript(() => { window.shift = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.shift += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
    await p.goto(`${base}/`);
    assert.equal(await nextUp(p), null, '沒有進度時不該有「接著學」');
    for (const t of await p.locator('.course-card__pct').allInnerTexts()) assert.match(t, /^已完成 0／\d+$/);
    const total = /／(\d+)/.exec(await seriesCount(p))[1];
    await p.goto(base + A.href);
    assert.equal(await p.locator('[data-clear-progress]').isVisible(), false, '沒有進度時不該有清除按鈕');
    // 只打開、捲到一半：不算完成
    await p.goto(base + A.units[0].href, { waitUntil: 'load' });
    await p.waitForTimeout(2500);
    assert.equal(await isDone(p), false, '只打開長單元就標成完成');
    await p.mouse.move(180, 400); await p.mouse.wheel(0, 1500); await p.waitForTimeout(1200);
    assert.equal(await endVisible(p), false);
    assert.equal(await isDone(p), false, '捲到一半就標成完成');
    await p.goto(`${base}/`);
    assert.equal((await nextUp(p))?.href, A.units[0].href, '上次的單元還沒看完，要回到那個單元');
    assert.equal(await count(p, A), `已完成 0／${A.units.length}`);
    // 看到結尾
    await p.goto(base + A.units[0].href, { waitUntil: 'load' });
    await read(p); await waitDone(p);
    await p.reload({ waitUntil: 'load' });
    assert.equal(await isDone(p), true, '重新整理後不見了');
    await p.goto(`${base}/`);
    assert.equal(await count(p, A), `已完成 1／${A.units.length}`);
    assert.equal(await seriesCount(p), `已完成 1／${total}`);
    const n = await nextUp(p);
    assert.equal(n?.href, A.units[1].href);
    assert.ok(n.text.includes(A.units[1].title) && n.text.includes(`已完成 1／${A.units.length}`), n.text);
    const top = await p.evaluate(() => document.querySelector('[data-next-up]').getBoundingClientRect().bottom <= document.querySelector('.hero').getBoundingClientRect().top + 1);
    assert.ok(top, '「接著學」要在首頁最上面');
    for (let k = 0; k < 3; k++) {
      await p.goto(`${base}/`, { waitUntil: 'load' }); await p.waitForTimeout(300);
      assert.ok((await p.evaluate(() => window.shift)) < 0.02, '「接著學」晚出現，把頁面往下推');
    }
    await p.locator('[data-next-up] a').click();
    await p.waitForURL(base + A.units[1].href);
    assert.equal(await p.locator('h1').innerText(), A.units[1].title);
  },
  '兩門課都有進度：清除其中一門，另一門還在，各處跟著變': async (p, ctx) => {
    for (const u of [A.units[0], A.units[1], B.units[0]]) { await p.goto(base + u.href, { waitUntil: 'load' }); await read(p); await waitDone(p); }
    const other = await ctx.newPage(); await other.goto(`${base}/`);
    await p.goto(`${base}/`);
    const series = await seriesCount(p);
    assert.match(series, /^已完成 2／/);
    assert.equal((await nextUp(p))?.href, B.units[1].href, '上次看的是 B');
    await p.locator(`.course-card[href="${B.href}"]`).click(); await p.waitForURL(base + B.href);
    await p.locator('[data-clear-progress]').click();
    assert.equal(await p.locator('.course-progress__text').innerText(), '尚未開始');
    assert.equal(await p.locator('[data-clear-progress]').isVisible(), false);
    assert.equal(await p.locator('.clear-progress__status').innerText(), '已清除這門課的進度');
    assert.equal(await p.locator('a.unit-row[data-unit-progress]').count(), 0);
    assert.match(await p.locator('[data-continue]').innerText(), /開始學習/);
    assert.equal(await p.locator('[data-continue]').evaluate((a) => new URL(a.href).pathname), B.units[0].href);
    const home = async (q, where) => {
      await q.waitForFunction((id) => document.querySelector(`[data-course-progress="${id}"] .course-card__pct`)?.textContent.startsWith('已完成 0'), B.id, { timeout: 4000 });
      assert.equal(await count(q, A), `已完成 2／${A.units.length}`, where);
      assert.equal(await seriesCount(q), series, where);
      assert.equal((await nextUp(q))?.href, A.units[2].href, where);
    };
    await home(other, '另一個分頁的首頁');
    await p.goBack(); await home(p, '按上一頁回到首頁');
    await p.goto(base + A.href);
    assert.equal(await p.locator('.course-progress__text').innerText(), `已完成 2／${A.units.length}`);
    // 清除之後按上一頁回到單元的結尾：不會馬上又標成完成
    await p.goto(base + A.units[1].href, { waitUntil: 'load' }); await read(p); await waitDone(p);
    await p.goto(base + A.href); await p.locator('[data-clear-progress]').click();
    await p.goBack({ waitUntil: 'load' }); await p.waitForTimeout(2000);
    assert.equal(await isDone(p), false, '清除後按上一頁又標成完成');
  },
  '自己取消完成：不會馬上又被標回去，重新看到結尾才會': async (p) => {
    await p.goto(base + A.units[0].href, { waitUntil: 'load' });
    await read(p); await waitDone(p);
    await p.locator(complete).click();
    assert.equal(await isDone(p), true, '剛自動完成時按下去，不該變成取消');
    await p.waitForTimeout(1700);
    await p.locator(complete).click(); await waitDone(p, false);
    await p.waitForTimeout(800);
    assert.equal(await isDone(p), false);
    await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(2000);
    assert.equal(await isDone(p), false, '取消後重新整理又標成完成');
    await read(p, { until: false }); await read(p); await waitDone(p);
  },
  '內容短到不用捲動的單元：打開就看到結尾，算完成': async (p) => {
    await p.route(base + A.units[0].href, async (route) => {
      const res = await route.fetch();
      const body = (await res.text()).replace(/(<header class="unit-head">[\s\S]*?<\/header>)[\s\S]*?(<footer class="unit-foot">)/, '$1<div class="ac-prose unit-body"><p>很短的內容。</p></div>$2');
      await route.fulfill({ response: res, body });
    });
    await p.goto(base + A.units[0].href, { waitUntil: 'load' });
    await waitDone(p);
    assert.equal(await p.evaluate(() => scrollY), 0);
  },
  '單元增刪或改名、整門看完：數字不超過總數，不連到不存在的單元': async (p) => {
    const a = A.units.map((u) => u.id);
    await homeWith(p, { [A.id]: record([a[0], 'gone-1', 'gone-2'], '2026-12-02T00:00:00.000Z') });
    assert.equal(await count(p, A), `已完成 1／${a.length}`);
    const { href } = await nextUp(p);
    assert.equal(href, A.units[1].href);
    assert.equal((await p.request.get(base + href)).status(), 200);
    await homeWith(p, { [A.id]: record(['gone-1', 'gone-2'], '2026-12-02T00:00:00.000Z'), 'gone-course': record(['x'], '2026-12-03T00:00:00.000Z') });
    assert.equal(await count(p, A), `已完成 0／${a.length}`);
    assert.equal(await nextUp(p), null);
    await homeWith(p, { [A.id]: record([...a, 'gone-1'], '2026-12-02T00:00:00.000Z'), [B.id]: record([B.units[0].id], '2026-12-01T00:00:00.000Z') });
    assert.equal(await count(p, A), `已完成 ${a.length}／${a.length}`);
    assert.equal(await nextUp(p), null, '上次那門課已全部完成');
  },
  '完成與讀到一半看得出來，但元件名稱和沒讀過時一樣（流量統計會送出讀者點到的元件名稱）': async (p) => {
    const { id } = A.units[0];
    for (const [href, mark] of [[A.href, '.unit-row__state'], [A.units[1].href, '.unit-nav__dot']]) {
      const seen = [];
      for (const rec of [{}, { read: 40 }, { read: 100, done: true }]) {
        await homeWith(p, { [A.id]: { units: { [id]: rec }, last: id } });
        await p.goto(base + href);
        seen.push(await p.locator(`a[data-unit="${id}"] ${mark}`).evaluate((el) => {
          // 組法和 Cloudflare 的統計程式相同：有 id 用 id，沒有就用標籤加上全部的 class
          const name = [];
          for (let n = el; n; n = n.parentElement) name.unshift(n.id ? `#${n.id}` : [n.localName, ...[...n.classList].sort()].join('.'));
          const s = getComputedStyle(el);
          return { name: name.join('>'), look: [s.borderColor, s.backgroundColor, s.backgroundImage].join(' ') };
        }));
      }
      assert.deepEqual(seen.map((s) => s.name), Array(3).fill(seen[0].name), '元件名稱帶有進度');
      assert.equal(new Set(seen.map((s) => s.look)).size, 3, `${href}：沒讀過、讀到一半、已完成要看得出差別`);
    }
  },
  '存的資料壞掉：網站照常，之後照樣能記': async (p) => {
    for (const bad of ['{', 'null', '[]', '"x"', '{"units":[null]}', `{"units":{"${A.units[0].id}":null,"${A.units[1].id}":3},"last":{}}`]) {
      await homeWith(p, { [A.id]: bad, [B.id]: bad });
      assert.equal(await count(p, A), `已完成 0／${A.units.length}`, bad);
      assert.equal(await nextUp(p), null, bad);
      await p.goto(base + A.href);
      assert.equal(await p.locator('.course-progress__text').innerText(), '尚未開始', bad);
    }
    await p.goto(base + A.units[0].href, { waitUntil: 'load' }); await read(p); await waitDone(p);
    await p.goto(`${base}/`);
    assert.equal(await count(p, A), `已完成 1／${A.units.length}`);
  },
  '瀏覽器不允許儲存：網站照常': async (p) => {
    await p.addInitScript(() => {
      for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { get() { throw new DOMException('Access is denied', 'SecurityError'); } });
    });
    await p.goto(`${base}/`);
    assert.equal(await nextUp(p), null);
    assert.equal(await count(p, A), `已完成 0／${A.units.length}`);
    await p.goto(base + A.href);
    assert.ok(await p.locator('[data-continue]').isVisible());
    await p.goto(base + A.units[0].href, { waitUntil: 'load' });
    await read(p); await waitDone(p);
    await p.locator('.pager__link--next').click(); await p.waitForURL(base + A.units[1].href);
  },
};

// ---- 執行
let failed = 0;
let requests = 0;
let rum = 0;
const isRumScript = (u, r) => r.method() === 'GET' && u.origin === 'https://static.cloudflareinsights.com' && u.pathname.startsWith('/beacon.min.js');
const isCleanRum = (u, r) => u.origin === base && u.pathname === '/cdn-cgi/rum' && !u.search.slice(1)
  && !!r.postData() && !/ac:progress|"(units|done|read|pos)"/.test(r.postData().replaceAll('\\', '')); // 夾在字串裡的 JSON，引號前面會有反斜線
const jobs = Object.keys(DEVICES).flatMap((d) => Object.entries(CASES).map(([name, fn]) => ({ d, name, fn })));
const total = jobs.length;
async function worker() {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const ctx = await browser.newContext({ ...DEVICES[job.d], colorScheme: 'light' });
    ctx.setDefaultTimeout(15000);
    const problems = [];
    // sendBeacon 送出的內容從外面讀不到；拿掉之後流量統計會改用讀得到的 XHR
    await ctx.addInitScript(() => { navigator.sendBeacon = undefined; });
    ctx.on('request', (r) => {
      requests++;
      const u = new URL(r.url());
      if (isRumScript(u, r) || isCleanRum(u, r)) { rum++; return; }
      if (u.origin !== base || r.method() !== 'GET' || r.postData() || /progress|done/.test(u.search)) problems.push(`送出資料的請求：${r.method()} ${r.url()}`);
    });
    ctx.on('page', (p) => {
      p.on('websocket', (w) => problems.push(`websocket：${w.url()}`));
      p.on('pageerror', (e) => problems.push(`頁面錯誤：${e.message}`));
      p.on('console', (m) => { if (m.type() === 'error' || m.text().startsWith('[agentclass]')) problems.push(`console：${m.text()}`); });
    });
    try {
      await job.fn(await ctx.newPage(), ctx);
      assert.deepEqual(problems, []);
      console.log(`✔ [${job.d}] ${job.name}`);
    } catch (e) {
      failed++;
      console.log(`✖ [${job.d}] ${job.name}\n    ${[e.message, ...problems].join('\n    ')}`);
    }
    await ctx.close();
  }
}
await Promise.all(Array.from({ length: 7 }, worker));
await browser.close();
server?.close();
console.log(`\n${base}：${total - failed}／${total} 項通過；共 ${requests} 個請求，${failed ? '見上方' : `${rum ? `其中 ${rum} 個是 Cloudflare 流量統計（內容沒有進度），其餘` : ''}都是同一個網站的 GET，沒有送出資料`}`);
process.exit(failed ? 1 : 0);
