// 讀取 content/：site.yaml、courses/<id>/course.yaml、units/<id>/unit.md。
// 只做「讀與基本結構檢查」；Markdown 渲染在 markdown.mjs，其他規則在 check.mjs。
import path from 'node:path';
import { readFile, readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import yaml from 'js-yaml';

export const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
export const LEVELS = ['入門', '基礎', '進階', '專家'];
export const STATUSES = ['draft', 'published'];

const rel = (root, f) => path.relative(root, f).split(path.sep).join('/');

function yamlError(problems, file, e) {
  problems.push({ level: 'error', rule: 'yaml-parse', file, line: e.mark ? e.mark.line + 1 : undefined,
    message: `YAML 解析失敗：${e.reason || e.message}` });
}

/** 切出 frontmatter：回傳 {data, body, fmLines}。fmLines＝frontmatter（含兩條 ---）佔的行數 */
export function splitFrontmatter(src) {
  const text = src.replace(/^﻿/, '');
  const m = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
  if (!m) return { raw: null, body: text, fmLines: 0 };
  const fmLines = m[0].split('\n').length - (m[0].endsWith('\n') ? 1 : 0);
  return { raw: m[1], body: text.slice(m[0].length), fmLines };
}

const isStr = (v) => typeof v === 'string' && v.trim() !== '';
const isStrArr = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');

/** YouTube 影片 id：接受 11 碼 id 或各種網址 */
export function youtubeId(v) {
  if (!v) return null;
  const s = String(v).trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
  return m ? m[1] : null;
}

/** 舊課實作連結：legacy_lab: {path, kind?, note?, label?} 或 {url, label?, note?} 或字串路徑 */
export const LEGACY_TAG = 'legacy-2026-12-10';
const LEGACY_REPO = 'skmygo/agentclass';
export function legacyLabUrl(v) {
  if (!v) return null;
  const o = typeof v === 'string' ? { path: v } : v;
  if (typeof o !== 'object') return null;
  const note = typeof o.note === 'string' && o.note.trim() ? o.note.trim() : null;
  const kind = o.kind === 'browser' ? 'browser' : 'external';
  if (o.url) return { url: String(o.url), label: o.label || '在 molab 開啟實作', note, kind, source: null, file: null };
  if (o.path) {
    const p = String(o.path).replace(/^\/+/, '');
    return {
      url: `https://molab.marimo.io/github/${LEGACY_REPO}/blob/${LEGACY_TAG}/${p}`,
      label: o.label || '在 molab 開啟實驗場',
      source: `https://github.com/${LEGACY_REPO}/blob/${LEGACY_TAG}/${p}`,
      file: p.split('/').pop(),
      note,
      kind,
    };
  }
  return null;
}

/** 舊課的樣式與腳本：legacy_assets: [legacy.css, legacy.js]（單元目錄下的相對路徑） */
export function legacyAssets(v) {
  if (v == null) return [];
  const list = Array.isArray(v) ? v : [v];
  return list.map((x) => String(x).trim().replace(/^\.\//, ''));
}

/**
 * 讀整個內容樹。回傳 {site, courses, problems}。
 * courses: [{id, dir, file, data, chapters, units: Map<unitId, unit>, orderedUnits: [unit]}]
 * unit: {id, courseId, dir, file, src, fm, body, fmLines, chapterId, index}
 */
export async function loadContent(root, { onlyCourse = null } = {}) {
  const problems = [];
  const contentDir = path.join(root, 'content');
  const siteFile = path.join(contentDir, 'site.yaml');
  let site = { title: 'AI 互動教室', categories: [] };
  if (!existsSync(siteFile)) {
    problems.push({ level: 'error', rule: 'site-schema', file: 'content/site.yaml', message: '找不到 content/site.yaml' });
  } else {
    try {
      site = { ...site, ...(yaml.load(await readFile(siteFile, 'utf8')) || {}) };
    } catch (e) {
      yamlError(problems, 'content/site.yaml', e);
    }
  }
  checkSite(site, problems);

  const coursesDir = path.join(contentDir, 'courses');
  const courses = [];
  let ids = [];
  try {
    ids = (await readdir(coursesDir, { withFileTypes: true })).filter((d) => d.isDirectory() && !d.name.startsWith('.') && !d.name.startsWith('_')).map((d) => d.name).sort();
  } catch { /* 沒有課 */ }
  for (const id of ids) {
    if (onlyCourse && id !== onlyCourse) continue;
    const c = await loadCourse(root, path.join(coursesDir, id), id, site, problems);
    if (c) courses.push(c);
  }
  checkSeries(site, ids, problems);
  return { site, courses, problems };
}

/**
 * 課程系列：site.yaml 的 series（[{id, name, courses: [課程 id…]}]），courses 的順序就是第幾門。
 * 只留 `courses`（這次會輸出的課）裡有的，門數、第幾門與下一門都照這份算；一門都沒有的系列不列。
 */
export function resolveSeries(site, courses) {
  const byId = new Map(courses.map((c) => [c.id, c]));
  return (Array.isArray(site.series) ? site.series : [])
    .map((s) => ({ id: s?.id, name: s?.name, courses: (Array.isArray(s?.courses) ? s.courses : []).map((id) => byId.get(id)).filter(Boolean) }))
    .filter((s) => s.courses.length);
}

function checkSeries(site, courseIds, problems) {
  if (site.series == null) return;
  const add = (message, level = 'error', rule = 'site-schema') => problems.push({ level, rule, file: 'content/site.yaml', message });
  if (!Array.isArray(site.series)) { add('site.yaml 的 series 必須是陣列：[{id, name, courses: [課程 id…]}]'); return; }
  const seen = new Set();
  const owner = new Map();
  for (const [i, s] of site.series.entries()) {
    if (!s || !isStr(s.id) || !ID_RE.test(s.id)) { add(`series[${i}] 的 id 缺少或格式不對（小寫英數與 -）`); continue; }
    if (seen.has(s.id)) add(`系列 id 重複：${s.id}`);
    seen.add(s.id);
    if (!isStr(s.name)) add(`系列 ${s.id} 缺少 name`);
    if (!isStrArr(s.courses) || !s.courses.length) { add(`系列 ${s.id} 的 courses 必須是課程 id 的陣列（依序）`); continue; }
    for (const c of s.courses) {
      if (owner.has(c)) add(`課程 ${c} 在系列裡出現兩次（${owner.get(c)}、${s.id}）：一門課只能屬於一個系列`);
      owner.set(c, s.id);
      if (!courseIds.includes(c)) add(`系列 ${s.id} 的課程 ${c} 不存在，頁面會略過它`, 'warning', 'series-course-missing');
    }
  }
}

function checkSite(site, problems) {
  const file = 'content/site.yaml';
  if (!isStr(site.title)) problems.push({ level: 'error', rule: 'site-schema', file, message: 'site.yaml 缺少 title' });
  if (!Array.isArray(site.categories)) {
    problems.push({ level: 'error', rule: 'site-schema', file, message: 'site.yaml 的 categories 必須是陣列' });
    site.categories = [];
  }
  const seen = new Set();
  for (const [i, cat] of site.categories.entries()) {
    if (!cat || !isStr(cat.id) || !ID_RE.test(cat.id)) {
      problems.push({ level: 'error', rule: 'site-schema', file, message: `categories[${i}] 的 id 缺少或格式不對（小寫英數與 -）` });
      continue;
    }
    if (seen.has(cat.id)) problems.push({ level: 'error', rule: 'site-schema', file, message: `分類 id 重複：${cat.id}` });
    seen.add(cat.id);
    if (!isStr(cat.name)) problems.push({ level: 'error', rule: 'site-schema', file, message: `分類 ${cat.id} 缺少 name` });
  }
  if (site.url && !/^https?:\/\/[^/]+/.test(site.url)) {
    problems.push({ level: 'warning', rule: 'site-schema', file, message: 'site.yaml 的 url 應是完整網址（https://…，不含結尾 /）' });
  }
}

async function loadCourse(root, dir, id, site, problems) {
  const file = rel(root, path.join(dir, 'course.yaml'));
  if (!ID_RE.test(id)) problems.push({ level: 'error', rule: 'id-format', file, message: `課程 id「${id}」只能用小寫英數與 -` });
  let data;
  try {
    data = yaml.load(await readFile(path.join(dir, 'course.yaml'), 'utf8')) || {};
  } catch (e) {
    if (e.code === 'ENOENT') problems.push({ level: 'error', rule: 'course-schema', file, message: '找不到 course.yaml' });
    else yamlError(problems, file, e);
    return null;
  }
  const err = (message, rule = 'course-schema', level = 'error') => problems.push({ level, rule, file, message });
  if (!isStr(data.title)) err('course.yaml 缺少 title');
  if (!isStr(data.summary)) err('course.yaml 缺少 summary（一兩句課程簡介）');
  if (!isStr(data.category)) err('course.yaml 缺少 category');
  else if (!site.categories.some((c) => c.id === data.category)) err(`category「${data.category}」不在 site.yaml 的分類清單`, 'category-unknown');
  if (data.tags != null && !isStrArr(data.tags)) err('tags 必須是字串陣列');
  if (data.level != null && !LEVELS.includes(data.level)) err(`level 必須是 ${LEVELS.join('／')} 之一`, 'course-schema', 'warning');
  if (!STATUSES.includes(data.status)) err(`status 必須是 draft 或 published（目前：${data.status ?? '未設定'}）`);
  if (data.updated != null) {
    const u = data.updated instanceof Date ? data.updated.toISOString().slice(0, 10) : String(data.updated);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(u)) err('updated 必須是 YYYY-MM-DD');
    data.updated = u;
  } else {
    err('建議填 updated（YYYY-MM-DD）', 'course-schema', 'warning');
  }
  // 草稿課可以只有課綱（chapters 為空，或章節還沒有單元）：預覽顯示「規劃中」，正式建置本來就不輸出草稿課
  const isDraft = data.status === 'draft';
  if (data.chapters == null && isDraft) data.chapters = [];
  if (!Array.isArray(data.chapters) || (data.chapters.length === 0 && !isDraft)) {
    err('chapters 必須是非空陣列：[{id, title, units: [unit-id…]}]');
    data.chapters = [];
  }

  // 單元目錄
  const unitsDir = path.join(dir, 'units');
  let unitDirs = [];
  try {
    unitDirs = (await readdir(unitsDir, { withFileTypes: true })).filter((d) => d.isDirectory() && !d.name.startsWith('.')).map((d) => d.name).sort();
  } catch { /* 沒有 units/ */ }

  const units = new Map();
  const referenced = new Set();
  const ordered = [];
  const chapters = [];
  const chapterIds = new Set();
  for (const [ci, ch] of data.chapters.entries()) {
    if (!ch || !isStr(ch.title)) { err(`chapters[${ci}] 缺少 title`); continue; }
    const chId = isStr(ch.id) ? ch.id : `ch${ci + 1}`;
    if (!ID_RE.test(chId)) err(`章節 id「${chId}」只能用小寫英數與 -`, 'id-format');
    if (chapterIds.has(chId)) err(`章節 id 重複：${chId}`);
    chapterIds.add(chId);
    if (ch.units != null && !Array.isArray(ch.units)) err(`章節「${ch.title}」的 units 必須是陣列`);
    else if (!ch.units?.length && !isDraft) err(`章節「${ch.title}」沒有 units`);
    const chapter = { id: chId, title: ch.title, summary: ch.summary || '', units: [], index: ci };
    for (const uid of Array.isArray(ch.units) ? ch.units : []) {
      if (typeof uid !== 'string') { err(`章節「${ch.title}」的 units 必須是單元 id 字串`); continue; }
      if (units.has(uid) || referenced.has(uid)) { err(`單元「${uid}」在 chapters 裡出現兩次`, 'unit-duplicate'); continue; }
      referenced.add(uid);
      if (!unitDirs.includes(uid)) {
        err(`章節「${ch.title}」引用的單元「${uid}」不存在（找不到 units/${uid}/unit.md）`, 'chapter-unit-missing');
        continue;
      }
      const unit = await loadUnit(root, path.join(unitsDir, uid), id, uid, problems, { legacy: data.legacy === true });
      if (!unit) continue;
      unit.chapterId = chId;
      unit.chapterTitle = ch.title;
      unit.chapterIndex = ci;
      unit.index = ordered.length;
      units.set(uid, unit);
      ordered.push(unit);
      chapter.units.push(unit);
    }
    chapters.push(chapter);
  }
  for (const d of unitDirs) {
    if (!referenced.has(d)) {
      problems.push({ level: 'warning', rule: 'unit-orphan', file: rel(root, path.join(unitsDir, d)),
        message: `單元目錄 ${d} 沒有出現在任何章節，不會被建置` });
    }
  }
  // 規劃中：草稿課還沒有任何單元（只有課綱）。課程頁顯示課綱摘要與 PLAN.md（有的話）
  const planned = isDraft && ordered.length === 0;
  const planFile = path.join(dir, 'PLAN.md');
  return {
    id, dir, file, data, chapters, units, orderedUnits: ordered,
    status: data.status, title: data.title || id, category: data.category,
    planned, planMd: planned && existsSync(planFile) ? await readFile(planFile, 'utf8') : null,
  };
}

async function loadUnit(root, dir, courseId, id, problems, { legacy = false } = {}) {
  const fileAbs = path.join(dir, 'unit.md');
  const file = rel(root, fileAbs);
  if (!ID_RE.test(id)) problems.push({ level: 'error', rule: 'id-format', file, message: `單元 id「${id}」只能用小寫英數與 -` });
  let src;
  try {
    src = await readFile(fileAbs, 'utf8');
  } catch {
    problems.push({ level: 'error', rule: 'unit-schema', file, message: '找不到 unit.md' });
    return null;
  }
  const { raw, body, fmLines } = splitFrontmatter(src);
  let fm = {};
  const err = (message, line, level = 'error', rule = 'unit-schema') => problems.push({ level, rule, file, line, message });
  if (raw == null) {
    err('unit.md 開頭要有 frontmatter（--- 包住的 YAML，至少有 title）', 1);
  } else {
    try {
      fm = yaml.load(raw) || {};
    } catch (e) {
      problems.push({ level: 'error', rule: 'yaml-parse', file, line: e.mark ? e.mark.line + 2 : 1, message: `frontmatter YAML 解析失敗：${e.reason || e.message}` });
    }
  }
  const fmLine = (key) => {
    const i = (raw || '').split('\n').findIndex((l) => l.startsWith(`${key}:`));
    return i >= 0 ? i + 2 : 1;
  };
  if (!isStr(fm.title)) err('frontmatter 缺少 title', 1);
  if (fm.summary != null && typeof fm.summary !== 'string') err('summary 必須是字串', fmLine('summary'));
  if (fm.summary == null) err('建議填 summary（一句話說明這個單元）', 1, 'warning');
  if (fm.duration != null && !(Number.isFinite(Number(fm.duration)) && Number(fm.duration) > 0)) err('duration 必須是正數（分鐘）', fmLine('duration'));
  if (fm.objectives != null && !isStrArr(fm.objectives)) err('objectives 必須是字串陣列', fmLine('objectives'));
  if (fm.objectives == null && !legacy) err('建議填 objectives（學習目標，2–4 條）', 1, 'warning');
  if (fm.prereqs != null && !isStrArr(fm.prereqs)) err('prereqs 必須是字串陣列', fmLine('prereqs'));
  if (fm.video != null && !youtubeId(fm.video)) err('video 必須是 YouTube 影片 id 或網址', fmLine('video'), 'error', 'video-format');
  if (fm.legacy_lab != null && !legacyLabUrl(fm.legacy_lab)) err('legacy_lab 格式：{path: <舊路徑>} 或 {url: <網址>}', fmLine('legacy_lab'));
  if (fm.legacy_assets != null) {
    for (const a of legacyAssets(fm.legacy_assets)) {
      if (!/^[\w.-]+(\/[\w.-]+)*\.(css|js)$/.test(a) || a.split('/').includes('..')) err(`legacy_assets 只能列單元目錄下的 .css／.js 檔（相對路徑）：${a}`, fmLine('legacy_assets'));
      else if (!existsSync(path.join(dir, a))) err(`legacy_assets 列的檔案不存在：${a}`, fmLine('legacy_assets'));
    }
  }
  const known = new Set(['title', 'summary', 'duration', 'objectives', 'prereqs', 'video', 'legacy_lab', 'legacy_assets', 'updated', 'tags']);
  for (const k of Object.keys(fm)) {
    if (!known.has(k)) err(`frontmatter 有不認得的欄位「${k}」`, fmLine(k), 'warning', 'unit-schema');
  }
  // frontmatter 每個頂層欄位的行號範圍（預覽建置的 data-src 用）
  const fmRanges = {};
  const rawLines = (raw || '').split('\n');
  let curKey = null;
  rawLines.forEach((l, i) => {
    const m = /^([A-Za-z_][\w-]*):/.exec(l);
    if (m) { curKey = m[1]; fmRanges[curKey] = [i + 2, i + 2]; } else if (curKey && l.trim()) fmRanges[curKey][1] = i + 2;
  });
  const st = await stat(fileAbs);
  return { id, courseId, dir, file, fileAbs, src, fm, body, fmLines, fmRanges, mtime: st.mtime, title: fm.title || id };
}
