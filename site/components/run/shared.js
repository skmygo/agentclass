// 實跑紀錄的顯示邏輯（同構：瀏覽器端 ac-run／ac-terminal／ac-playground 與建置期 fallback 共用）。
// 不碰 document / window。
import { escapeHtml } from '../lib/dom.js';
import { ansiToHtml } from '../lib/ansi.js';
import { inlineMd } from '../lib/inline-md.js';
import { icons } from '../lib/icons.js';
import { parseFocus, markHtml } from '../lib/focus.js';

export { parseFocus };

/** 輸出的 HTML（ANSI 上色＋重點標記）。focus 是 parseFocus() 的 items。回傳 {html, firstLine} */
export function outputHtml(output, focus = null) {
  const html = ansiToHtml(String(output ?? '').replace(/\n$/, ''));
  if (!focus?.length) return { html, firstLine: -1 };
  return markHtml(html, focus);
}

/** "1,3-4" → 0 起算的索引陣列（依出現順序、不重複、超出範圍的略過）；空字串＝全部 */
export function parseStepSpec(spec, count) {
  const all = Array.from({ length: count }, (_, i) => i);
  const s = String(spec ?? '').trim();
  if (!s) return all;
  const out = [];
  for (const part of s.split(/[,\s]+/).filter(Boolean)) {
    const m = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) continue;
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    const step = a <= b ? 1 : -1;
    for (let i = a; step > 0 ? i <= b : i >= b; i += step) {
      if (i >= 1 && i <= count && !out.includes(i - 1)) out.push(i - 1);
    }
  }
  return out.length ? out : all;
}

/** 有問題的步驟編號（超出範圍或格式錯誤），給 validate 用 */
export function badStepSpec(spec, count) {
  const bad = [];
  for (const part of String(spec ?? '').split(/[,\s]+/).filter(Boolean)) {
    const m = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) { bad.push(part); continue; }
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    if (Math.min(a, b) < 1 || Math.max(a, b) > count) bad.push(part);
  }
  return bad;
}

/** 選出要顯示的步驟：[{step, n}]（n 是原本的 1 起算編號） */
export function selectSteps(run, spec) {
  const steps = Array.isArray(run?.steps) ? run.steps : [];
  return parseStepSpec(spec, steps.length).map((i) => ({ step: steps[i], n: i + 1 }));
}

export function formatDuration(ms) {
  const v = Number(ms);
  if (!Number.isFinite(v)) return '';
  if (v < 1000) return `${Math.round(v)} ms`;
  if (v < 60000) return `${(v / 1000).toFixed(v < 10000 ? 2 : 1)} 秒`;
  const m = Math.floor(v / 60000);
  const s = Math.round((v % 60000) / 1000);
  return `${m} 分 ${String(s).padStart(2, '0')} 秒`;
}

/** ISO 字串 → 「2026-12-10」（用紀錄本身的時區日期，不轉換） */
export function formatDate(iso) {
  const m = String(iso ?? '').match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : '';
}

/** ISO 字串 → 「2026-12-10 22:23（UTC+08:00）」 */
export function formatDateTime(iso) {
  const m = String(iso ?? '').match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?/);
  if (!m) return String(iso ?? '');
  const tz = !m[3] ? '' : m[3] === 'Z' ? '（UTC）' : `（UTC${m[3]}）`;
  return `${m[1]} ${m[2]}${tz}`;
}

export function shortDigest(d) {
  const s = String(d ?? '');
  const m = s.match(/^(sha256:)?([0-9a-f]{64})$/i);
  if (!m) return s;
  return `${m[1] || ''}${m[2].slice(0, 12)}…${m[2].slice(-4)}`;
}

/**
 * 公開輸出（網頁顯示、建置輸出的 runs JSON、內嵌 JSON）保留的 env 欄位（白名單）。
 * 實跑主機的 CPU 核數（cpus）、記憶體（memory）、GPU、主機名這類欄位不公開：
 * 來源檔（content/…/runs/*.json，帶簽章）照原樣保存，只在建置輸出與顯示時過濾。
 * 核心版本留著：有些行為和核心版本有關，教學上有用。
 */
export const PUBLIC_ENV_KEYS = ['kind', 'image', 'image_digest', 'os', 'kernel', 'arch', 'tools'];

/** env 只留白名單欄位 */
export function publicEnv(env) {
  if (!env || typeof env !== 'object' || Array.isArray(env)) return env;
  const out = {};
  for (const k of PUBLIC_ENV_KEYS) if (k in env) out[k] = env[k];
  return out;
}

/** 是不是實跑紀錄的形狀（有 steps 陣列與 env 物件） */
const isRunRecord = (x) => !!x && typeof x === 'object' && !Array.isArray(x) && Array.isArray(x.steps)
  && !!x.env && typeof x.env === 'object' && !Array.isArray(x.env);

/**
 * 把資料裡所有實跑紀錄（含巢狀，例如 playground JSON 的 record）的 env 換成公開版本。
 * 回傳 {data, changed}；沒有要拿掉的欄位時 changed 為 false、data 是原物件。
 */
export function publicRunData(data) {
  let changed = false;
  const walk = (x) => {
    if (Array.isArray(x)) {
      const arr = x.map(walk);
      return arr.some((v, i) => v !== x[i]) ? arr : x;
    }
    if (!x || typeof x !== 'object') return x;
    let out = x;
    for (const [k, v] of Object.entries(x)) {
      const nv = walk(v);
      if (nv !== v) { if (out === x) out = { ...x }; out[k] = nv; }
    }
    if (isRunRecord(out)) {
      const env = publicEnv(out.env);
      if (Object.keys(env).length !== Object.keys(out.env).length) {
        if (out === x) out = { ...x };
        out.env = env;
        changed = true;
      }
    }
    return out;
  };
  const res = walk(data);
  return { data: res, changed };
}

/** env.kind 的顯示名稱：docker-sandbox＝拋棄式容器裡執行；docker-host＝在主機上下 docker 指令（沒有 image） */
export const ENV_KIND_LABEL = { 'docker-sandbox': '拋棄式容器', 'docker-host': 'Docker 主機' };
export const envKindLabel = (kind) => (kind ? ENV_KIND_LABEL[kind] || String(kind) : '');

/** 標頭徽章的三段：映像（沒有映像時用執行方式）、OS、日期 */
export function envSummary(run) {
  const env = run?.env || {};
  return [env.image || envKindLabel(env.kind), env.os, formatDate(run?.recorded_at)].filter(Boolean);
}

/** 完整環境資訊：[[標籤, 值, 是否等寬字]] */
export function envRows(run) {
  const env = publicEnv(run?.env) || {};
  const rows = [];
  const add = (k, v, mono = false) => { if (v != null && v !== '') rows.push([k, String(v), mono]); };
  add('映像', env.image, true);
  if (env.image_digest) add('映像摘要', shortDigest(env.image_digest), true);
  add('作業系統', env.os);
  add('核心', env.kernel, true);
  add('架構', env.arch, true);
  const tools = env.tools && typeof env.tools === 'object' ? Object.entries(env.tools) : [];
  if (tools.length) add('工具版本', tools.map(([k, v]) => `${k} ${v ?? ''}`.trim()).join('、'), true);
  add('記錄時間', formatDateTime(run?.recorded_at));
  if (env.kind === 'docker-host') add('執行方式', 'Docker 主機（指令直接對 Docker daemon 執行，不在容器裡）');
  else if (env.kind && env.kind !== 'docker-sandbox') add('執行方式', env.kind);
  return rows;
}

export function lineCount(text) {
  const s = String(text ?? '').replace(/\n$/, '');
  return s ? s.split('\n').length : 0;
}

export function envDlHtml(run) {
  return envRows(run).map(([k, v, mono]) =>
    `<div class="ac-run__envrow"><dt>${escapeHtml(k)}</dt><dd${mono ? ' class="is-mono"' : ''}>${escapeHtml(v)}</dd></div>`).join('');
}

export function exitHtml(code, step = null) {
  if (step?.timed_out) {
    return `<span class="ac-run__exit is-fail is-timeout">${icons.clock}<span>逾時（結束碼 ${escapeHtml(code)}）</span></span>`;
  }
  const ok = code === 0;
  return `<span class="ac-run__exit ${ok ? 'is-ok' : 'is-fail'}">${ok ? icons.check : icons.x}<span>結束碼 ${escapeHtml(code)}</span></span>`;
}

/** 一步的狀態列：結束碼（或逾時）、耗時、截斷 */
export function statusHtml(step) {
  const trunc = step.truncated ? '<span class="ac-run__trunc">輸出已截斷</span>' : '';
  return `${exitHtml(step.exit_code, step)}<span class="ac-run__dur">${icons.clock}${escapeHtml(formatDuration(step.duration_ms))}</span>${trunc}`;
}

/** 這一步算失敗（結束碼非 0 或逾時） */
export const stepFailed = (step) => step.exit_code !== 0 || step.timed_out === true;

/**
 * 一步的 HTML（指令列、輸出、狀態）。interactive=true 時由 element.js 補上複製與摺疊行為。
 * focus：parseFocus() 的 items，符合的輸出文字加上 <mark class="ac-focus">；第一個重點落在摺疊範圍外時摺疊行數自動放寬。
 */
export function stepHtml(step, { maxLines = 20, interactive = false, n = null, focus = null } = {}) {
  const lines = lineCount(step.output);
  const out = String(step.output ?? '');
  const { html: codeHtml, firstLine } = out ? outputHtml(out, focus) : { html: '', firstLine: -1 };
  const keep = firstLine >= 0 ? Math.max(maxLines, firstLine + 4) : maxLines;
  const clamp = interactive && maxLines > 0 && lines > keep + 2;
  const note = step.note ? `<div class="ac-run__note">${inlineMd(step.note)}</div>` : '';
  const cwd = step.cwd ? `<span class="ac-run__cwd">${escapeHtml(step.cwd)}</span>` : '';
  const outHtml = out
    ? `<pre class="ac-run__out${clamp ? ' is-clamped' : ''}${firstLine >= 0 ? ' has-focus' : ''}"${clamp ? ` style="--ac-run-lines:${keep}"` : ''} tabindex="0"><code>${codeHtml}</code></pre>`
    : '<div class="ac-run__empty">（沒有輸出）</div>';
  const more = clamp
    ? `<button type="button" class="ac-run__expand" aria-expanded="false" data-lines="${lines}">${icons.chevronDown}<span>展開全部 ${lines} 行</span></button>`
    : '';
  return `<li class="ac-run__step${step.timed_out ? ' is-timeout' : ''}"${n != null ? ` data-step="${n}"` : ''}>${note}`
    + `<div class="ac-run__cmdline">${cwd}<span class="ac-run__prompt" aria-hidden="true">$</span><code class="ac-run__cmd">${escapeHtml(step.cmd)}</code></div>`
    + `${outHtml}${more}`
    + `<div class="ac-run__status">${statusHtml(step)}</div></li>`;
}

/**
 * 整份實跑紀錄的靜態 HTML（fallback 用；沒有 JS 也完整可讀）。
 * opts: {title, step, maxLines, focus}（focus：focus 屬性的原始字串）
 */
export function transcriptHtml(run, { title, step, maxLines = 20, focus = null } = {}) {
  if (!run || !Array.isArray(run.steps)) return '<p>（找不到實跑紀錄）</p>';
  const t = title || run.title || '實跑紀錄';
  const sum = envSummary(run);
  const steps = selectSteps(run, step);
  const items = parseFocus(focus).items;
  return `<div class="ac-run__frame ac-run--static">`
    + `<div class="ac-run__head"><span class="ac-run__stamp">實跑</span><span class="ac-run__title">${inlineMd(t)}</span>`
    + (sum.length ? `<span class="ac-run__envbtn is-static">${escapeHtml(sum.join(' · '))}</span>` : '')
    + `</div>`
    + `<ol class="ac-run__steps">${steps.map(({ step: s, n }) => stepHtml(s, { maxLines, n, focus: items })).join('')}</ol>`
    + `<details class="ac-run__envmore"><summary>完整實跑環境</summary><dl class="ac-run__env">${envDlHtml(run)}</dl></details>`
    + `</div>`;
}
