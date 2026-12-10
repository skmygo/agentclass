// <ac-playground>：web 模式（可編輯 HTML／CSS／JS＋即時預覽）與 cases 模式（預錄多組輸入→輸出）。
import { validateRun } from '../run/schema.mjs';
import { transcriptHtml } from '../run/shared.js';

const INLINE_JSON_RE = /<script\s+type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/i;
const WEB_LANGS = /^[ \t]*(```|~~~)\s*(html|htm|css|js|javascript|mjs)\b/im;

function parseConfig(inner) {
  const m = INLINE_JSON_RE.exec(inner || '');
  if (!m) return { cfg: null };
  try { return { cfg: JSON.parse(m[1]) }; } catch (e) { return { cfg: null, err: e.message }; }
}

/** 建置期能拿到的實跑紀錄：src 屬性才會被載入（data）；record 寫在 JSON 裡時拿不到 */
function recordOf(attrs, data) {
  return attrs.src && data && Array.isArray(data.steps) ? data : null;
}

export default {
  name: 'ac-playground',
  attrs: ['mode', 'src', 'height', 'title', 'autorun', 'max-lines'],
  content: 'markdown',
  dataSrc: true,
  validate({ attrs, data, inner }) {
    const out = [];
    const mode = (attrs.mode || 'web').toLowerCase();
    const err = (message) => out.push({ level: 'error', message: `<ac-playground> ${message}` });
    if (!['web', 'cases'].includes(mode)) { err(`mode 只能是 web 或 cases（目前是 "${attrs.mode}"）`); return out; }
    if (attrs.height != null && !/^\d+$/.test(attrs.height)) err(`height 必須是像素整數（目前是 "${attrs.height}"）`);
    if (mode === 'web') {
      if (!WEB_LANGS.test(inner || '')) err('web 模式需要 ```html、```css 或 ```js 程式碼區塊');
      return out;
    }
    const { cfg, err: jsonErr } = parseConfig(inner);
    if (jsonErr) { err(`內嵌 JSON 解析失敗：${jsonErr}`); return out; }
    if (!cfg) { err('cases 模式需要內嵌 <script type="application/json">（params 與 cases）'); return out; }
    if (!attrs.src && !cfg.record) err('cases 模式需要實跑紀錄：src="./runs/x.json" 屬性（建議）或 JSON 的 "record"');
    if (!attrs.src && cfg.record) out.push({ level: 'warning', message: '<ac-playground> 實跑紀錄寫在 JSON 的 "record"：建置期讀不到，沒有 JS 時看不到輸出。建議改用 src 屬性' });
    const run = recordOf(attrs, data);
    if (run) for (const m of validateRun(run)) err(`實跑紀錄 ${attrs.src}：${m}`);
    if (!Array.isArray(cfg.params) || !cfg.params.length) { err('JSON 需要 params 陣列（至少一個參數）'); return out; }
    const values = new Map();
    cfg.params.forEach((p, i) => {
      if (!p || typeof p.name !== 'string' || !p.name) err(`params[${i}] 缺少 name`);
      if (!Array.isArray(p?.values) || !p.values.length) err(`params[${i}] 缺少 values 陣列`);
      else values.set(p.name, new Set(p.values.map((v) => String(typeof v === 'object' && v ? v.value : v))));
    });
    if (!Array.isArray(cfg.cases) || !cfg.cases.length) { err('JSON 需要 cases 陣列'); return out; }
    cfg.cases.forEach((c, i) => {
      if (!c || typeof c.when !== 'object') { err(`cases[${i}] 缺少 when 物件`); return; }
      for (const [k, v] of Object.entries(c.when)) {
        if (!values.has(k)) err(`cases[${i}].when 用了不存在的參數「${k}」`);
        else if (!values.get(k).has(String(v))) err(`cases[${i}].when.${k} = "${v}" 不在該參數的 values 裡`);
      }
      if (!Number.isInteger(c.step) || c.step < 1) err(`cases[${i}].step 必須是 ≥ 1 的整數（實跑紀錄的第幾步，從 1 開始）`);
      else if (run && c.step > run.steps.length) err(`cases[${i}].step = ${c.step} 超出實跑紀錄的步數（共 ${run.steps.length} 步）`);
    });
    return out;
  },
  fallback({ attrs, data, inner, helpers }) {
    if ((attrs.mode || 'web').toLowerCase() !== 'cases') return '';
    const { cfg } = parseConfig(inner);
    const run = recordOf(attrs, data);
    if (!cfg || !Array.isArray(cfg.cases)) return '';
    if (!run) return '<p class="ac-pg__fbnote">（各組參數的實跑結果需要開啟 JavaScript 才能顯示。）</p>';
    const label = (c) => Object.entries(c.when || {}).map(([k, v]) => {
      const p = (cfg.params || []).find((x) => x.name === k);
      return `${p?.label || k} = ${v}`;
    }).join('，');
    const steps = cfg.cases.filter((c) => run.steps[c.step - 1]).map((c) => {
      const s = run.steps[c.step - 1];
      return { ...s, note: `**${c.label || label(c)}**${s.note ? `　${s.note}` : ''}` };
    });
    if (!steps.length) return '';
    return `<p class="ac-pg__fbnote">下面是每一組參數實際執行的結果（程式碼裡的 <code>{{…}}</code> 代入對應的值）：</p>`
      + transcriptHtml({ ...run, steps }, { title: attrs.title || cfg.title || run.title });
  },
};
