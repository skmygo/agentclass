// <ac-run>：顯示真機實跑紀錄（agentclass.run/1）。
import { validateRun } from './schema.mjs';
import { transcriptHtml, badStepSpec } from './shared.js';

export { validateRun };
export { transcriptHtml, parseStepSpec, selectSteps, envSummary, envRows, formatDuration } from './shared.js';

/** ac-run／ac-terminal 共用的資料檢查 */
export function validateRunAttrs({ attrs, data }, tag = 'ac-run') {
  const out = [];
  if (!attrs.src && data == null) {
    out.push({ level: 'error', message: `<${tag}> 缺少資料：請給 src="./runs/x.json" 或內嵌 <script type="application/json">` });
    return out;
  }
  if (data == null) return out; // 讀檔錯誤已由資料載入器回報
  for (const m of validateRun(data)) out.push({ level: 'error', message: `<${tag}> 實跑紀錄${attrs.src ? ` ${attrs.src}` : ''}：${m}` });
  if (attrs.step && Array.isArray(data.steps)) {
    const bad = badStepSpec(attrs.step, data.steps.length);
    if (bad.length) out.push({ level: 'error', message: `<${tag}> step="${attrs.step}" 有不存在的步驟：${bad.join(', ')}（紀錄共 ${data.steps.length} 步，編號從 1 開始）` });
  }
  return out;
}

export default {
  name: 'ac-run',
  attrs: ['src', 'step', 'max-lines', 'title'],
  content: 'json',
  dataSrc: true,
  validate({ attrs, data }) {
    const out = validateRunAttrs({ attrs, data }, 'ac-run');
    if (attrs['max-lines'] != null && !/^\d+$/.test(attrs['max-lines'])) {
      out.push({ level: 'error', message: `<ac-run> max-lines 必須是 ≥ 0 的整數（目前是 "${attrs['max-lines']}"）` });
    }
    return out;
  },
  fallback({ attrs, data }) {
    if (!data) return '';
    return transcriptHtml(data, { title: attrs.title, step: attrs.step });
  },
};
