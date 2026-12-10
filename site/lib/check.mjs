// 內容檢查：build 與 check 共用。analyze() 讀內容、渲染每個單元、跑所有規則，回傳 problems。
import path from 'node:path';
import os from 'node:os';
import { readFile, readdir, stat } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';
import { loadContent } from './content.mjs';
import { createMarkdown } from './markdown.mjs';
import { loadRegistry, isGlobalAttr, COMPONENTS_DIR } from './registry.mjs';
import { makeDataLoader } from './data.mjs';
import { scanTagEnd, parseAttrs } from './html-attrs.mjs';

export const PAGES_MAX_FILE_BYTES = 25 * 1024 * 1024;
export const PAGES_MAX_FILES = 20000;
const TEXT_EXT = new Set(['.md', '.yaml', '.yml', '.json', '.js', '.mjs', '.css', '.html', '.txt', '.csv', '.svg', '.xml', '.py', '.sh', '.toml', '.ini', '.sql', '.tsv', '.log']);

/**
 * 讀內容、渲染、檢查。
 * opts: {preview, includeDrafts, onlyCourse, onlyUnit: 'course/unit'}
 * 回傳 {site, courses（只含要建置的課；每個 unit 有 rendered）, problems, registry}
 */
export async function analyze(root, { preview = false, includeDrafts = true, onlyCourse = null, onlyUnit = null } = {}) {
  let unitFilter = null;
  if (onlyUnit) {
    const [c, u] = onlyUnit.split('/');
    onlyCourse = c;
    unitFilter = u;
  }
  const loaded = await loadContent(root, { onlyCourse });
  const { site } = loaded;
  let problems = loaded.problems;
  const excluded = loaded.courses.filter((c) => !includeDrafts && c.status !== 'published');
  problems = problems.filter((p) => !excluded.some((c) => p.file?.startsWith(`content/courses/${c.id}/`)));
  const courses = loaded.courses.filter((c) => includeDrafts || c.status === 'published');
  if (onlyCourse && !loaded.courses.some((c) => c.id === onlyCourse)) {
    problems.push({ level: 'error', rule: 'usage', file: 'content/courses', message: `找不到課程 ${onlyCourse}` });
  }

  const registry = await loadRegistry();
  const mdr = await createMarkdown({ registry, preview });
  const runValidator = await loadRunValidator();
  // 連結目標要對照全部課程：只檢查一門課（--course／--unit）時另外載入全站，否則跨課連結會被誤報成 broken。
  // 全站載入時產生的問題不回報（不屬於這次檢查的範圍）。
  const allCourses = onlyCourse ? (await loadContent(root)).courses : loaded.courses;

  for (const course of courses) {
    if (!unitFilter) await checkSharedDir(course, { problems, root });
    for (const unit of course.orderedUnits) {
      if (unitFilter && unit.id !== unitFilter) continue;
      const unitProblems = [];
      const loadData = makeDataLoader({ baseDir: unit.dir, problems: unitProblems, file: unit.file });
      unit.rendered = mdr.render(unit.body, { file: unit.file, fmLines: unit.fmLines, loadData });
      for (const p of unit.rendered.problems) unitProblems.push({ file: unit.file, ...p });
      checkUnitSource(unit, { registry, allCourses, site, problems: unitProblems, root });
      checkPlaceholder(unit, course, unitProblems);
      await checkUnitDir(unit, { problems: unitProblems, root, runValidator });
      problems.push(...dedupe(unitProblems));
    }
  }

  // 禁止字樣：掃整個 content/（含 draft 課；正式建置只看要輸出的課）
  const scanRoots = onlyCourse
    ? [path.join(root, 'content/courses', onlyCourse)]
    : [path.join(root, 'content')];
  for (const dir of scanRoots) {
    for (const f of await walk(dir)) {
      const relf = path.relative(root, f).split(path.sep).join('/');
      if (excluded.some((c) => relf.startsWith(`content/courses/${c.id}/`))) continue;
      const st = await stat(f);
      if (st.size > PAGES_MAX_FILE_BYTES) {
        problems.push({ level: 'error', rule: 'asset-size', file: relf, message: `檔案 ${(st.size / 1048576).toFixed(1)} MB 超過 Cloudflare Pages 單檔 25 MB 上限` });
      }
      if (!TEXT_EXT.has(path.extname(f).toLowerCase()) || st.size > 5 * 1024 * 1024) continue;
      const text = await readFile(f, 'utf8');
      if (/\/runs\/[^/]+\.json$/.test(relf) && scanForbiddenRun(text, relf, problems, root)) continue;
      scanForbidden(text, relf, problems, root);
    }
  }
  return { site, courses, allCourses, problems: sortProblems(problems), registry, mdr };
}

function dedupe(list) {
  const seen = new Set();
  return list.filter((p) => {
    const k = `${p.file}|${p.line}|${p.rule}|${p.message}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function sortProblems(list) {
  return list.sort((a, b) => (a.level === b.level ? 0 : a.level === 'error' ? -1 : 1)
    || String(a.file).localeCompare(String(b.file)) || (a.line ?? 0) - (b.line ?? 0));
}

async function walk(dir) {
  const out = [];
  let entries = [];
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    if (e.name.startsWith('.') || e.name === 'node_modules') continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...await walk(f));
    else if (e.isFile()) out.push(f);
  }
  return out;
}

async function loadRunValidator() {
  const f = path.join(COMPONENTS_DIR, 'run/schema.mjs');
  if (existsSync(f)) {
    const mod = await import(pathToFileURL(f).href);
    if (typeof mod.validateRun === 'function') return mod.validateRun;
  }
  return (obj) => {
    const errs = [];
    if (obj?.schema !== 'agentclass.run/1') errs.push('schema 必須是 "agentclass.run/1"');
    if (!Array.isArray(obj?.steps)) errs.push('steps 必須是陣列');
    return errs;
  };
}

// ---------------------------------------------------------------------------
// 禁止字樣

const TOKEN_PATTERNS = [
  [/\bsk-ant-[A-Za-z0-9_-]{20,}/, 'Anthropic API key'],
  [/\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}/, 'OpenAI 形狀的 API key'],
  // LiteLLM 等閘道的 virtual key 較短（sk- 加 22 字左右）；要求大小寫與數字混合，避免誤判 sk-xxxx… 這類假值
  [/\bsk-(?=[A-Za-z0-9]*\d)(?=[A-Za-z0-9]*[A-Z])(?=[A-Za-z0-9]*[a-z])[A-Za-z0-9]{20,}\b/, '閘道 virtual key 形狀的 API key'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}/, 'GitHub token'],
  [/\bgithub_pat_[A-Za-z0-9_]{40,}/, 'GitHub fine-grained token'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'AWS access key'],
  [/\bxox[abprs]-[A-Za-z0-9-]{20,}/, 'Slack token'],
  [/\bAIza[0-9A-Za-z_-]{35}\b/, 'Google API key'],
  [/\bhf_[A-Za-z0-9]{30,}\b/, 'Hugging Face token'],
  [/-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/, '私鑰'],
  [/\beyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{20,}/, 'JWT'],
  [/\bglpat-[A-Za-z0-9_-]{20,}/, 'GitLab token'],
];
// 只內建通用規則；各環境的內網網段由部署端用 AC_FORBIDDEN_WORDS 或 .forbidden-words（/正規式/）提供，
// 不寫進公開 repo。
const IP_PATTERNS = [
  [/\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b/, 'Tailscale／CGNAT IP（100.64.0.0/10）'],
];

let forbiddenWordsCache = null;
/** 額外禁用字：環境變數 AC_FORBIDDEN_WORDS（逗號分隔）＋ repo 根的 .forbidden-words（不進版控，每行一個；/…/ 為正規式） */
export function forbiddenWords(root) {
  if (forbiddenWordsCache) return forbiddenWordsCache;
  const words = [];
  const add = (w) => {
    w = w.trim();
    if (!w || w.startsWith('#')) return;
    const m = /^\/(.+)\/([a-z]*)$/.exec(w);
    words.push(m ? new RegExp(m[1], m[2].replace('g', '')) : new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'));
  };
  for (const w of (process.env.AC_FORBIDDEN_WORDS || '').split(',')) add(w);
  const f = path.join(root, '.forbidden-words');
  if (existsSync(f)) for (const w of readFileSync(f, 'utf8').split('\n')) add(w);
  const home = os.homedir();
  if (home && home.length > 6 && home !== '/root') words.push(new RegExp(home.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w-])'));
  forbiddenWordsCache = words;
  return words;
}

export function scanForbidden(text, file, problems, root, { maxLine = 20000 } = {}) {
  const lines = text.split('\n');
  const extra = forbiddenWords(root);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.length > maxLine) continue;
    for (const [re, what] of IP_PATTERNS) {
      if (re.test(line)) problems.push({ level: 'error', rule: 'forbidden-ip', file, line: i + 1, message: `出現${what}：公開 repo 不能有內網位址` });
    }
    for (const [re, what] of TOKEN_PATTERNS) {
      if (re.test(line)) problems.push({ level: 'error', rule: 'forbidden-token', file, line: i + 1, message: `出現疑似 ${what} 的字串：請改成明顯的假值（例如 sk-xxxx）` });
    }
    for (const re of extra) {
      if (re.test(line)) problems.push({ level: 'error', rule: 'forbidden-host', file, line: i + 1, message: `出現禁用字（主機名、家目錄或自訂禁用字）：${re.source.slice(0, 40)}` });
    }
  }
}

/**
 * 實跑紀錄（runs/*.json）：把 JSON 解開後逐一掃每個字串值（指令、輸出、chunks、env…），
 * 不受 JSON 跳脫（\n、\u001b）與超長單行（整段輸出擠在一行）影響。行號是該值在檔案裡的位置，訊息帶 JSON 路徑。
 * 回傳 false 表示不是合法 JSON（呼叫端改用逐行掃描）。
 */
export function scanForbiddenRun(text, file, problems, root) {
  let obj;
  try { obj = JSON.parse(text); } catch { return false; }
  const lineOfOffset = (off) => (off < 0 ? undefined : text.slice(0, off).split('\n').length);
  const seen = new Set();
  const visit = (v, at) => {
    if (typeof v === 'string') {
      const found = [];
      scanForbidden(v, file, found, root, { maxLine: Infinity });
      if (!found.length) return;
      const enc = JSON.stringify(v).slice(1, -1);
      const line = lineOfOffset(text.indexOf(enc.slice(0, 200)));
      for (const p of found) {
        const key = `${at}|${p.line}|${p.rule}|${p.message}`;
        if (seen.has(key)) continue;
        seen.add(key);
        problems.push({ ...p, line, message: `實跑紀錄 ${at}${p.line > 1 ? ` 第 ${p.line} 行` : ''}：${p.message}` });
      }
    } else if (Array.isArray(v)) v.forEach((x, i) => visit(x, `${at}[${i}]`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) visit(x, at ? `${at}.${k}` : k);
  };
  visit(obj, '');
  return true;
}

// ---------------------------------------------------------------------------
// 單元原始碼的靜態規則

/** 把 fenced code 與行內 code 換成等長空白，避免誤判（保留換行，行號不變） */
export function maskCode(src) {
  const lines = src.split('\n');
  let fence = null;
  for (let i = 0; i < lines.length; i++) {
    const m = /^\s{0,3}(`{3,}|~{3,})/.exec(lines[i]);
    if (fence) {
      const close = /^\s{0,3}(`{3,}|~{3,})\s*$/.exec(lines[i]);
      if (close && close[1][0] === fence[0] && close[1].length >= fence.length) fence = null;
      lines[i] = ' '.repeat(lines[i].length);
      continue;
    }
    if (m) {
      fence = m[1];
      lines[i] = ' '.repeat(lines[i].length);
      continue;
    }
    lines[i] = lines[i].replace(/(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g, (s) => ' '.repeat(s.length));
  }
  return lines.join('\n');
}

const lineAt = (src, index) => src.slice(0, index).split('\n').length;

function checkUnitSource(unit, { registry, allCourses, site, problems }) {
  const src = unit.src;
  const masked = maskCode(src);
  const file = unit.file;
  const report = (level, rule, index, message) => problems.push({ level, rule, file, line: typeof index === 'number' ? lineAt(src, index) : undefined, message });

  // h1：標題由 frontmatter 產生
  const body = masked.split('\n');
  for (let i = unit.fmLines; i < body.length; i++) {
    if (/^#\s/.test(body[i])) {
      problems.push({ level: 'warning', rule: 'heading-h1', file, line: i + 1, message: '單元內文不要用 # 一級標題（標題來自 frontmatter 的 title），從 ## 開始' });
    }
  }

  // ac-* 標籤：未知元件、未知屬性、父子關係
  const stack = [];
  const re = /<(\/?)(ac-[a-z0-9-]+)(?=[\s>/])/g;
  let m;
  while ((m = re.exec(masked))) {
    const name = m[2];
    if (m[1] === '/') {
      const idx = stack.map((s) => s.name).lastIndexOf(name);
      if (idx >= 0) stack.length = idx;
      continue;
    }
    const end = scanTagEnd(masked, m.index);
    if (end < 0) { report('error', 'component-syntax', m.index, `<${name} 的開始標籤沒有正確結束（少了 >？）`); continue; }
    const tag = masked.slice(m.index, end);
    const meta = registry.get(name);
    if (!meta) {
      report('error', 'component-unknown', m.index, `未知的元件 <${name}>。可用的元件：${[...registry.keys()].join('、')}；要做專屬互動請用 <ac-widget src="./widgets/x.js">`);
    } else {
      const attrs = parseAttrs(tag);
      for (const a of Object.keys(attrs)) {
        if (!isGlobalAttr(a) && !meta.attrs.includes(a)) {
          report('error', 'component-attr', m.index, `<${name}> 沒有屬性「${a}」。可用屬性：${meta.attrs.join('、') || '（無）'}`);
        }
      }
      if (meta.parent) {
        const parents = Array.isArray(meta.parent) ? meta.parent : [meta.parent];
        const top = stack[stack.length - 1]?.name;
        if (!parents.includes(top)) report('error', 'component-parent', m.index, `<${name}> 必須直接放在 <${parents.join('> 或 <')}> 裡面`);
      }
      if (meta.validate && meta.content === 'markdown') {
        // json 模型的 validate 在下面隨資料一起跑；markdown 模型只給屬性
      }
      if (name === 'ac-widget') checkWidgetRef(unit, attrs, m.index, report);
    }
    if (!/\/>$/.test(tag)) stack.push({ name, index: m.index });
  }

  // 元件資料驗證（validate）：用渲染時讀到的資料
  for (const t of unit.rendered.tokens) {
    if ((t.type !== 'ac_raw' && t.type !== 'ac_open') || !t.meta?.name) continue;
    const meta = registry.get(t.meta.name);
    if (!meta?.validate) continue;
    const attrs = parseAttrs(t.meta.openTag);
    let data = null;
    const tmp = [];
    try {
      data = makeDataLoader({ baseDir: unit.dir, problems: tmp, file })({ name: t.meta.name, attrs, inner: t.meta.inner, meta, line: t.map[0] + 1 });
      if (meta.content === 'json' && data == null && tmp.length === 0) {
        problems.push({ level: 'error', rule: 'component-data', file, line: t.map[0] + 1, message: `<${t.meta.name}> 缺少資料：請給 src 或內嵌 <script type="application/json">` });
        continue;
      }
      for (const v of meta.validate({ attrs, data, inner: t.meta.inner }) || []) {
        problems.push({ level: v.level || 'error', rule: 'component-data', file, line: t.map[0] + 1, message: `<${t.meta.name}> ${v.message}` });
      }
    } catch (e) {
      problems.push({ level: 'error', rule: 'component-data', file, line: t.map[0] + 1, message: `<${t.meta.name}> 資料驗證失敗：${e.message}` });
    }
  }

  // 連結與資產
  const unitUrl = `/c/${unit.courseId}/${unit.id}/`;
  const checkUrl = (url, index, { kind }) => {
    url = url.trim();
    if (!url || url.startsWith('#') || /^(mailto|tel):/i.test(url)) return;
    if (/^(https?:)?\/\//i.test(url)) {
      if (kind === 'resource') report('error', 'external-resource', index, `不能從外部載入資源（${url.slice(0, 60)}）：請把檔案放進單元的 assets/`);
      return;
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(url)) {
      if (/^(javascript|data|vbscript):/i.test(url) && kind !== 'resource') report('error', 'link-scheme', index, `不允許的連結：${url.slice(0, 40)}`);
      return;
    }
    if (url.startsWith('/')) {
      report('error', 'link-absolute', index, `請用相對路徑（網站可能掛在子路徑下）：${url}，例如 ../other-unit/ 或 ./assets/x.png`);
      return;
    }
    const clean = url.split(/[?#]/)[0];
    if (!clean) return;
    let target;
    try { target = new URL(clean, `https://x${unitUrl}`).pathname; } catch { report('error', 'link-broken', index, `連結格式錯誤：${url}`); return; }
    target = decodeURI(target);
    const res = resolveTarget(target, { allCourses, site, fromCourse: unit.courseId });
    if (res === 'missing') report('error', 'link-broken', index, `連結目標不存在：${url}（解析成 ${target}）`);
    else if (res === 'draft' ) report('warning', 'link-draft', index, `連結到草稿課程（正式站上不會存在）：${url}`);
    else if (res === 'noslash') report('warning', 'link-slash', index, `頁面連結請以 / 結尾：${url}`);
  };
  // Markdown 連結與圖片
  const mdLink = /(!?)\[(?:[^\]\\]|\\.)*\]\(\s*<?([^)\s>]+)>?(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/g;
  while ((m = mdLink.exec(masked))) checkUrl(m[2], m.index, { kind: m[1] ? 'resource' : 'link' });
  // HTML 屬性
  const htmlAttr = /<([a-zA-Z][\w-]*)\b[^>]*?\s(href|src|poster|srcset|data)\s*=\s*("([^"]*)"|'([^']*)')/g;
  while ((m = htmlAttr.exec(masked))) {
    const tag = m[1].toLowerCase();
    const url = m[4] ?? m[5] ?? '';
    if (tag === 'iframe' || tag === 'script' || tag === 'link' || tag === 'embed' || tag === 'object') {
      if (/^(https?:)?\/\//i.test(url) || tag === 'iframe') {
        report('error', 'external-resource', m.index, `內文不能用 <${tag}> 載入外部內容；影片請用 frontmatter 的 video，互動請用 ac-* 元件或 <ac-widget>`);
        continue;
      }
    }
    if (tag.startsWith('ac-') && m[2] === 'src' && tag !== 'ac-widget') {
      // 元件資料檔由 data loader 檢查
      continue;
    }
    if (tag === 'ac-widget') continue;
    checkUrl(url.split(/\s+/)[0], m.index, { kind: tag === 'a' ? 'link' : 'resource' });
  }
}

/**
 * 站內連結目標：'ok'｜'missing'｜'draft'（連到草稿課，正式站不存在）｜'noslash'。
 * 同一門課內的連結（其他單元、自己或其他單元的 assets/）不算 'draft'：課程發布時它們會一起發布。
 */
export function resolveTarget(target, { allCourses, site, fromCourse = null }) {
  const pubOk = (c) => (c.status === 'published' || c.id === fromCourse ? 'ok' : 'draft');
  if (target === '/' || target === '/search/') return 'ok';
  let m = /^\/category\/([^/]+)\/?$/.exec(target);
  if (m) return site.categories.some((c) => c.id === m[1]) ? (target.endsWith('/') ? 'ok' : 'noslash') : 'missing';
  m = /^\/c\/([^/]+)\/?$/.exec(target);
  if (m) {
    const c = allCourses.find((x) => x.id === m[1]);
    if (!c) return 'missing';
    if (!target.endsWith('/')) return 'noslash';
    return pubOk(c);
  }
  m = /^\/c\/([^/]+)\/([^/]+)(\/(.*))?$/.exec(target);
  if (m) {
    const c = allCourses.find((x) => x.id === m[1]);
    if (!c) return 'missing';
    const u = c.units.get(m[2]);
    if (!u) return 'missing';
    const rest = m[4] || '';
    if (!rest) {
      if (!m[3]) return 'noslash';
      return pubOk(c);
    }
    if (rest === 'index.html') return 'ok';
    if (rest === 'unit.md' || rest.startsWith('.')) return 'missing';
    return existsSync(path.join(u.dir, rest)) ? pubOk(c) : 'missing';
  }
  if (/^\/(favicon\.svg|og-cover\.png|robots\.txt|sitemap\.xml)$/.test(target)) return 'ok';
  return 'missing';
}

/** 單元正文（去掉 frontmatter 與 HTML 註解）少於這個字元數 → 視為佔位單元 */
export const PLACEHOLDER_MIN_CHARS = 400;

/** unit-placeholder：正文太短，多半是還沒寫的佔位單元。published 課是 error、draft 課是 warning */
function checkPlaceholder(unit, course, problems) {
  const text = String(unit.body || '').replace(/<!--[\s\S]*?-->/g, '').trim();
  const n = Array.from(text).length;
  if (n >= PLACEHOLDER_MIN_CHARS) return;
  const published = course.status === 'published';
  problems.push({
    level: published ? 'error' : 'warning', rule: 'unit-placeholder', file: unit.file, line: (unit.fmLines || 0) + 1,
    message: `單元正文只有 ${n} 個字元（少於 ${PLACEHOLDER_MIN_CHARS}），看起來是還沒寫完的佔位單元`
      + (published ? '：已發布的課不能有佔位單元，請寫完或從 chapters 拿掉' : '；還沒有內容的單元可以先不列進 chapters（草稿課允許只有課綱）'),
  });
}

function checkWidgetRef(unit, attrs, index, report) {
  const src = attrs.src;
  if (!src) { report('error', 'widget-missing', index, '<ac-widget> 缺少 src（例如 src="./widgets/demo.js"）'); return; }
  if (/^[a-z]+:|^\/\//i.test(src) || src.startsWith('/')) { report('error', 'widget-src', index, `<ac-widget> 的 src 必須是單元目錄下的相對路徑（./widgets/x.js）：${src}`); return; }
  const f = path.resolve(unit.dir, src);
  if (!f.startsWith(unit.dir + path.sep)) { report('error', 'widget-src', index, `<ac-widget> 的 src 不能指到單元目錄以外：${src}`); return; }
  if (!existsSync(f)) report('error', 'widget-missing', index, `widget 模組不存在：${src}`);
}

/** 課程層級的共用 widget 模組（_shared/*.js）：語法與外部網址 */
async function checkSharedDir(course, { problems, root }) {
  const rel = (f) => path.relative(root, f).split(path.sep).join('/');
  for (const f of (await walk(path.join(course.dir, '_shared'))).filter((x) => /\.m?js$/.test(x))) {
    await checkWidgetModule(f, rel(f), problems, { requireMount: false });
  }
}

async function checkWidgetModule(f, relf, problems, { requireMount }) {
  const code = await readFile(f, 'utf8');
  try {
    await esbuild.transform(code, { loader: 'js', format: 'esm', target: 'es2022', sourcefile: relf });
  } catch (e) {
    const er = e.errors?.[0];
    problems.push({ level: 'error', rule: 'widget-syntax', file: relf, line: er?.location?.line, message: `widget 語法錯誤：${er?.text || e.message}` });
    return;
  }
  if (requireMount && !/export\s+(async\s+)?function\s+mount\b|export\s+(const|let|var)\s+mount\b|export\s*\{[^}]*\bmount\b/.test(code)) {
    // 被其他 widget import 的輔助模組可以沒有 mount，所以只給警告
    problems.push({ level: 'warning', rule: 'widget-export', file: relf, message: 'widget 模組沒有 export function mount(el, ctx)（若是輔助模組可忽略）' });
  }
  const ext = /(?:from\s*|import\s*\(\s*)['"]((?:https?:)?\/\/[^'"]+)['"]/.exec(code);
  if (ext) problems.push({ level: 'error', rule: 'external-resource', file: relf, line: lineAt(code, ext.index), message: `widget 不能 import 外部網址：${ext[1]}` });
  const fetchExt = /fetch\(\s*['"`](https?:\/\/[^'"`]+)/.exec(code);
  if (fetchExt) problems.push({ level: 'warning', rule: 'external-resource', file: relf, line: lineAt(code, fetchExt.index), message: `widget 讀取外部網址（${fetchExt[1].slice(0, 50)}）：正式站可能被 CORS 擋或失效，資料請放進單元目錄` });
}

/** 單元目錄：widgets/*.js 語法與 export、runs/*.json schema */
async function checkUnitDir(unit, { problems, root, runValidator }) {
  const rel = (f) => path.relative(root, f).split(path.sep).join('/');
  const wdir = path.join(unit.dir, 'widgets');
  for (const f of (await walk(wdir)).filter((x) => /\.m?js$/.test(x))) {
    await checkWidgetModule(f, rel(f), problems, { requireMount: /(^|\/)widgets\/[^/]+\.m?js$/.test(rel(f)) });
  }
  const rdir = path.join(unit.dir, 'runs');
  for (const f of (await walk(rdir)).filter((x) => x.endsWith('.json'))) {
    let obj;
    try {
      obj = JSON.parse(await readFile(f, 'utf8'));
    } catch (e) {
      problems.push({ level: 'error', rule: 'run-schema', file: rel(f), message: `不是合法 JSON：${e.message}` });
      continue;
    }
    if (obj && typeof obj === 'object' && 'schema' in obj) {
      for (const msg of runValidator(obj)) problems.push({ level: 'error', rule: 'run-schema', file: rel(f), message: msg });
    }
  }
}
