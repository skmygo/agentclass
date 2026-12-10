#!/usr/bin/env node
// 驗證舊課「實驗場」連結：每個 legacy_lab 的
//   1. GitHub raw（raw.githubusercontent.com/<repo>/<tag>/<path>）回 200 且是 marimo notebook；
//   2. molab 頁面回 200，且頁面裡真的有這份 notebook 的內容（molab 對不存在的路徑也回 200，所以要比對內容）。
//   node tools/migrate-legacy/verify-labs.mjs [--sample N] [--json out.json]
import path from 'node:path';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { loadContent, legacyLabUrl, LEGACY_TAG } from '../../site/lib/content.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const sample = opt('--sample') ? Number(opt('--sample')) : Infinity;

const { courses } = await loadContent(ROOT);
const labs = [];
for (const c of courses) {
  for (const u of c.orderedUnits) {
    const lab = legacyLabUrl(u.fm.legacy_lab);
    if (lab?.source) labs.push({ course: c.id, unit: u.id, kind: lab.kind, path: lab.source.split(`/blob/${LEGACY_TAG}/`)[1], molab: lab.url });
  }
}

async function get(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { redirect: 'follow', headers: { 'user-agent': 'agentclass-link-check' }, signal: AbortSignal.timeout(45000) });
      return { status: r.status, text: await r.text() };
    } catch (e) {
      if (i === 2) return { status: 0, text: String(e) };
    }
  }
  return { status: 0, text: '' };
}

// notebook 裡一段有辨識度的中文（連續 8 個中日韓字）
function fingerprint(src) {
  const m = src.match(/[一-鿿]{8,}/);
  return m ? m[0].slice(0, 8) : null;
}

let molabChecked = 0;
const out = [];
for (const lab of labs) {
  const raw = await get(`https://raw.githubusercontent.com/skmygo/agentclass/${LEGACY_TAG}/${lab.path}`);
  const rawOk = raw.status === 200 && /import marimo|marimo\.App/.test(raw.text);
  const row = { ...lab, raw: raw.status, rawOk, molab: null, molabOk: null };
  if (molabChecked < sample) {
    molabChecked++;
    const fp = rawOk ? fingerprint(raw.text) : null;
    const page = await get(lab.molab);
    row.molab = page.status;
    row.molabOk = page.status === 200 && !!fp && page.text.includes(fp);
    row.fingerprint = fp;
  }
  out.push(row);
  console.log(`${lab.course}/${lab.unit} [${lab.kind}] raw ${raw.status}${rawOk ? ' ✓' : ' ✗'}${row.molab != null ? `  molab ${row.molab}${row.molabOk ? ' ✓（內容相符）' : ' ✗'}` : ''}`);
}
if (opt('--json')) await writeFile(opt('--json'), JSON.stringify(out, null, 1));
const bad = out.filter((r) => !r.rawOk || r.molabOk === false);
console.log(`\n${out.length} 個實驗場：raw ${out.filter((r) => r.rawOk).length} 通過；molab 檢查 ${molabChecked} 個、${out.filter((r) => r.molabOk).length} 通過`);
process.exit(bad.length ? 1 : 0);
