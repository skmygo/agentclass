// 建置：content/ → 靜態網站。
import path from 'node:path';
import { mkdir, writeFile, readFile, cp, rm, readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import yaml from 'js-yaml';
import { analyze, PAGES_MAX_FILES, PAGES_MAX_FILE_BYTES, sortProblems } from './check.mjs';
import { bundle, inlineScript } from './bundle.mjs';
import { resolveSeries } from './content.mjs';
import { homePage, categoryPage, coursePage, unitPage, searchPage, notFoundPage } from './pages.mjs';
import { buildSearchIndex } from './search-index.mjs';
import { inlineMd } from '../components/lib/inline-md.js';
import { publicRunData } from '../components/run/shared.js';

export function normalizeBase(base) {
  let b = String(base || '/').trim();
  if (!b.startsWith('/')) b = `/${b}`;
  if (!b.endsWith('/')) b = `${b}/`;
  return b.replace(/\/{2,}/g, '/');
}

/** content/redirects.yaml → [{from, to, status}]；接受陣列或 {from: to} 對照表 */
export async function loadRedirects(root, problems) {
  const f = path.join(root, 'content/redirects.yaml');
  if (!existsSync(f)) return [];
  let data;
  try {
    data = yaml.load(await readFile(f, 'utf8'));
  } catch (e) {
    problems.push({ level: 'error', rule: 'yaml-parse', file: 'content/redirects.yaml', line: e.mark ? e.mark.line + 1 : undefined, message: `YAML 解析失敗：${e.reason || e.message}` });
    return [];
  }
  if (data == null) return [];
  let list = [];
  if (Array.isArray(data)) list = data;
  else if (Array.isArray(data.redirects)) list = data.redirects;
  else if (typeof data === 'object') list = Object.entries(data).map(([from, to]) => ({ from, to }));
  const out = [];
  for (const [i, r] of list.entries()) {
    const status = Number(r?.status || 301);
    if (!r || typeof r.from !== 'string' || typeof r.to !== 'string' || !r.from.startsWith('/')) {
      problems.push({ level: 'error', rule: 'redirect-format', file: 'content/redirects.yaml', message: `第 ${i + 1} 筆格式錯誤：需要 from（以 / 開頭）與 to` });
      continue;
    }
    if (![301, 302, 303, 307, 308].includes(status)) {
      problems.push({ level: 'error', rule: 'redirect-format', file: 'content/redirects.yaml', message: `第 ${i + 1} 筆 status 必須是 301/302/303/307/308` });
      continue;
    }
    out.push({ from: r.from, to: r.to, status });
  }
  if (out.length > 2000) problems.push({ level: 'error', rule: 'redirect-limit', file: 'content/redirects.yaml', message: `轉址 ${out.length} 筆，超過 Cloudflare Pages 的 2000 筆上限` });
  // 以實際輸出的 _redirects 依 Cloudflare 規則計數（base 不影響規則數與動靜態分類）
  const c = countRedirectRules(renderRedirects(out, '/'));
  if (c.dynamic > REDIRECT_MAX_DYNAMIC) problems.push({ level: 'error', rule: 'redirect-limit', file: 'content/redirects.yaml', message: `輸出的 _redirects 有 ${c.dynamic} 條動態規則（from 含 * 或 :名稱），超過 Cloudflare Pages 的 ${REDIRECT_MAX_DYNAMIC} 條上限` });
  if (c.static > REDIRECT_MAX_STATIC) problems.push({ level: 'error', rule: 'redirect-limit', file: 'content/redirects.yaml', message: `輸出的 _redirects 有 ${c.static} 條靜態規則，超過 Cloudflare Pages 的 ${REDIRECT_MAX_STATIC} 條上限` });
  return out;
}

/**
 * 拿掉目標是「這次沒有建置的課」的轉址（正式建置裡的草稿課、只部署部分課程時根本不在建置來源裡的課）：
 * 那個網址在這次的輸出裡不存在，轉過去只會是 404。只看站內 `/c/<課程>/…` 的目標；課程發布之後，同一筆轉址自然會再輸出。
 * 回傳 {kept, dropped}。
 */
export function dropRedirectsToUnbuilt(list, builtIds) {
  const built = new Set(builtIds);
  const kept = [];
  const dropped = [];
  for (const r of list) {
    const m = /^\/c\/([^/]+)\//.exec(r.to);
    if (m && !built.has(m[1])) dropped.push(r);
    else kept.push(r);
  }
  return { kept, dropped };
}

/** Cloudflare Pages _redirects 上限（wrangler parseRedirects） */
export const REDIRECT_MAX_STATIC = 2000;
export const REDIRECT_MAX_DYNAMIC = 100;

/** from 含 * 或 :名稱 即為動態規則（與 wrangler 的 SPLAT_REGEX／PLACEHOLDER_REGEX 相同） */
export function isDynamicRedirect(from) {
  return /\*/.test(from) || /:[A-Za-z]\w*/.test(from);
}

/**
 * 依 Cloudflare 的解析方式計數 _redirects：遇到第一條動態規則後，其後所有規則都算動態；
 * 靜態超過上限的逐行跳過，動態超過上限時 Cloudflare 會丟掉其後全部規則。
 * 回傳 {static, dynamic, skipped, firstDynamicLine}：static／dynamic 是依此規則分類的總數（含被跳過的），
 * skipped 是會被 Cloudflare 跳過的規則數，firstDynamicLine 從 1 起算（沒有動態規則時為 0）
 */
export function countRedirectRules(text) {
  const lines = String(text).split('\n');
  let nStatic = 0;
  let nDynamic = 0;
  let skipped = 0;
  let firstDynamicLine = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith('#')) continue;
    if (!firstDynamicLine && !isDynamicRedirect(line.split(/\s+/)[0])) {
      if (++nStatic > REDIRECT_MAX_STATIC) skipped++;
      continue;
    }
    if (!firstDynamicLine) firstDynamicLine = i + 1;
    if (++nDynamic > REDIRECT_MAX_DYNAMIC) skipped++;
  }
  return { static: nStatic, dynamic: nDynamic, skipped, firstDynamicLine };
}

/**
 * _redirects 檔內容（加上 base；to 是站內路徑時也加 base）。from 沒有結尾 / 時兩種都輸出。
 * 靜態規則全部排在動態規則之前（兩組內各自維持原順序）：Cloudflare 遇到第一條動態規則後，
 * 其後所有規則都算動態，而動態規則只有 100 條額度，超過的會被整段丟掉。
 */
export function renderRedirects(list, base) {
  const pre = (p) => (p.startsWith('/') ? base.replace(/\/$/, '') + p : p);
  const statics = [];
  const dynamics = [];
  for (const r of list) {
    const to = /^https?:\/\//.test(r.to) ? r.to : pre(r.to);
    const from = pre(r.from);
    const lines = isDynamicRedirect(from) ? dynamics : statics;
    lines.push(`${from} ${to} ${r.status}`);
    if (from.endsWith('/') && !from.includes('*') && from !== `${base}`) lines.push(`${from.replace(/\/$/, '')} ${to} ${r.status}`);
  }
  const lines = [...statics, ...dynamics];
  return lines.join('\n') + (lines.length ? '\n' : '');
}

async function countFiles(dir) {
  let n = 0;
  const big = [];
  const walk = async (d) => {
    for (const e of await readdir(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) await walk(f);
      else {
        n++;
        const st = await stat(f);
        if (st.size > PAGES_MAX_FILE_BYTES) big.push({ f, size: st.size });
      }
    }
  };
  await walk(dir);
  return { n, big };
}

/** 單元目錄裡要發布的檔案（unit.md、NOTES.md、隱藏檔不發布） */
async function copyUnitAssets(unit, outDir) {
  for (const e of await readdir(unit.dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'unit.md' || e.name === 'NOTES.md') continue;
    await cp(path.join(unit.dir, e.name), path.join(outDir, e.name), { recursive: true });
  }
  await publishRunsIn(outDir);
}

/**
 * 輸出目錄裡的 JSON：實跑紀錄的 env 只留公開欄位（拿掉主機的 CPU 核數、記憶體等，見 PUBLIC_ENV_KEYS）。
 * 來源檔不動（帶簽章）；只改寫有欄位被拿掉的檔案。
 */
export async function publishRunsIn(dir) {
  let entries = [];
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { await publishRunsIn(f); continue; }
    if (!e.isFile() || !/\.json$/i.test(e.name)) continue;
    let obj;
    try { obj = JSON.parse(await readFile(f, 'utf8')); } catch { continue; }
    const { data, changed } = publicRunData(obj);
    if (changed) await writeFile(f, `${JSON.stringify(data, null, 2)}\n`);
  }
}

/**
 * 主要入口。opts: {root, out, base, preview, clean}
 * 回傳 {ok, courses, warnings, errors, outDir, stats}
 */
export async function build({ root, out, base = '/', preview = false, clean = true, log = () => {} }) {
  base = normalizeBase(base);
  const t0 = Date.now();
  const res = await analyze(root, { preview, includeDrafts: preview });
  const problems = res.problems;
  const redirects = await loadRedirects(root, problems);
  const { site, courses } = res;
  const errors = () => problems.filter((p) => p.level === 'error');

  const outDir = path.resolve(root, out);
  if (clean && existsSync(outDir)) {
    // 只清空輸出目錄的內容（不刪目錄本身），並防止誤刪 repo 根或 content/
    if (outDir === path.resolve(root) || outDir === path.resolve(root, 'content') || outDir === '/') {
      throw Object.assign(new Error(`拒絕清空 ${outDir}`), { usage: true });
    }
    for (const e of await readdir(outDir)) await rm(path.join(outDir, e), { recursive: true, force: true });
  }
  await mkdir(outDir, { recursive: true });

  const assetDir = path.join(outDir, '_ac');
  await mkdir(assetDir, { recursive: true });
  const { hash } = await bundle({ outdir: assetDir, minify: true });

  const buildDate = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });
  const sortedCats = [...site.categories].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const ctx = {
    site, base, preview, buildDate,
    url: (p = '') => base + String(p).replace(/^\//, ''),
    asset: (name) => `${base}_ac/${name}?v=${hash}`,
    inline: (s) => inlineMd(s),
    nextUpScript: await inlineScript('next-up.js'),
    series: resolveSeries(site, courses),
    footerCategories: sortedCats.filter((c) => courses.some((x) => x.category === c.id)),
  };

  // 首頁實跑卡：hero_run: {course, unit, run, caption}
  const hr = site.hero_run;
  if (hr?.course && hr?.unit && hr?.run) {
    const c = courses.find((x) => x.id === hr.course);
    const u = c?.units.get(hr.unit);
    const f = u && path.join(u.dir, 'runs', `${hr.run}.json`);
    if (f && existsSync(f)) {
      ctx.heroRun = { run: JSON.parse(await readFile(f, 'utf8')), caption: hr.caption, href: `c/${c.id}/${u.id}/` };
    } else if (!preview || c) {
      problems.push({ level: 'warning', rule: 'site-schema', file: 'content/site.yaml', message: `hero_run 指到的紀錄不存在或課程未發布：${hr.course}/${hr.unit}/runs/${hr.run}.json` });
    }
  }

  // 課程簡介（course.yaml 的 description，Markdown）
  for (const c of courses) {
    c.introHtml = c.data.description ? res.mdr.md.render(String(c.data.description), {}) : '';
    // 只有課綱的草稿課：PLAN.md（有的話）渲染在課程頁
    c.planHtml = c.planMd ? res.mdr.md.render(c.planMd.replace(/^#\s.*\n+/, ''), {}) : '';
  }

  const write = async (rel, html) => {
    const f = path.join(outDir, rel);
    await mkdir(path.dirname(f), { recursive: true });
    await writeFile(f, html);
  };

  // 非舊版課排前面，再依更新日期（分類頁與首頁共用這個順序）
  const ordered = [...courses].sort((a, b) => (a.data.legacy === true) - (b.data.legacy === true)
    || String(b.data.updated || '').localeCompare(String(a.data.updated || '')) || a.id.localeCompare(b.id));
  await write('index.html', homePage(ctx, { courses: ordered }));
  for (const cat of site.categories) {
    await write(`category/${cat.id}/index.html`, categoryPage(ctx, { category: cat, courses: ordered.filter((c) => c.category === cat.id) }));
  }
  const summary = [];
  const sitemapUrls = ['', 'search/', ...site.categories.map((c) => `category/${c.id}/`)];
  for (const course of courses) {
    await write(`c/${course.id}/index.html`, coursePage(ctx, { course }));
    // 課程層級的共用 widget 模組：content/courses/<c>/_shared/ → c/<c>/_shared/（單元的 widget 用 ../../_shared/x.js import）
    const shared = path.join(course.dir, '_shared');
    if (existsSync(shared)) {
      await cp(shared, path.join(outDir, `c/${course.id}/_shared`), { recursive: true, filter: (f) => !path.basename(f).startsWith('.') });
      await publishRunsIn(path.join(outDir, `c/${course.id}/_shared`));
    }
    sitemapUrls.push(`c/${course.id}/`);
    const units = [];
    course.orderedUnits.forEach((unit, i) => { unit.prev = course.orderedUnits[i - 1]; unit.next = course.orderedUnits[i + 1]; });
    for (const unit of course.orderedUnits) {
      const dir = `c/${course.id}/${unit.id}`;
      await write(`${dir}/index.html`, unitPage(ctx, { course, unit, prev: unit.prev, next: unit.next }));
      await copyUnitAssets(unit, path.join(outDir, dir));
      sitemapUrls.push(`${dir}/`);
      units.push({ id: unit.id, title: unit.title, path: ctx.url(`${dir}/`) });
    }
    summary.push({ id: course.id, title: course.data.title, status: course.status, path: ctx.url(`c/${course.id}/`), units });
  }
  await write('search/index.html', searchPage(ctx));
  await write('404.html', notFoundPage(ctx));
  await write('_ac/search.json', JSON.stringify(buildSearchIndex({ courses, site })));

  // 靜態檔（favicon、og 圖…）
  const staticDir = path.join(root, 'content/static');
  if (existsSync(staticDir)) await cp(staticDir, outDir, { recursive: true });

  // SEO
  const origin = site.url ? site.url.replace(/\/$/, '') : '';
  if (!preview && origin) {
    await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls.filter((u) => u !== 'search/').map((u) => `  <url><loc>${origin}${ctx.url(u)}</loc></url>`).join('\n')}\n</urlset>\n`);
  }
  await write('robots.txt', preview
    ? 'User-agent: *\nDisallow: /\n'
    : `User-agent: *\nAllow: /\n${origin ? `Sitemap: ${origin}${ctx.url('sitemap.xml')}\n` : ''}`);
  const { kept: liveRedirects, dropped } = dropRedirectsToUnbuilt(redirects, courses.map((c) => c.id));
  if (dropped.length) log(`轉址：${dropped.length} 筆的目標是這次沒有建置的課（草稿或不存在），不輸出：${dropped.map((r) => r.from).join('、')}`);
  await write('_redirects', renderRedirects(liveRedirects, base));
  // Cloudflare Pages：_headers 讓帶版本號的資產長期快取
  await write('_headers', `${base}_ac/*\n  Cache-Control: public, max-age=31536000, immutable\n${base}_ac/search.json\n  Cache-Control: public, max-age=300\n`);

  // Cloudflare Pages 上限
  const { n, big } = await countFiles(outDir);
  if (n > PAGES_MAX_FILES) problems.push({ level: 'error', rule: 'pages-limit', file: out, message: `輸出 ${n} 個檔案，超過 Cloudflare Pages 的 ${PAGES_MAX_FILES} 檔上限` });
  for (const b of big) problems.push({ level: 'error', rule: 'pages-limit', file: path.relative(root, b.f), message: `輸出檔 ${(b.size / 1048576).toFixed(1)} MB 超過 25 MB 上限` });

  sortProblems(problems);
  const errs = errors();
  const warnings = problems.filter((p) => p.level === 'warning');
  log(`建置完成：${courses.length} 門課、${summary.reduce((s, c) => s + c.units.length, 0)} 個單元、${n} 個檔案、${Date.now() - t0} ms`);
  return { ok: errs.length === 0, courses: summary, warnings, errors: errs, outDir, stats: { files: n, ms: Date.now() - t0 } };
}
