// widget 共用工具（ctx.lib 的一部分；也可在元件裡 import）。
// 從各課自製 widget 重複實作的東西歸納而來：SVG 元素、實跑紀錄的步驟與輸出、終端機樣式輸出框、
// 情境切換按鈕組、說明／回饋框、鍵值列表、shell 斷詞、文字寬度估算。
// 全部是選用的；樣式在 site/styles/components-common.css（.ac-wterm、.ac-choice、.ac-wnote、.ac-dl）。
import { h, escapeHtml } from './dom.js';
import { ansiToHtml, stripAnsi } from './ansi.js';
import { copyButton } from './clipboard.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * 建立 SVG 元素：svg('circle', {cx: 10, cy: 10, r: 4, class: 'dot'})、svg('text', {x, y}, '標籤')
 * - 值為 null／undefined／false／'' 的屬性略過；true 設成空字串屬性
 * - on* 是事件、style 可給物件（含 --自訂屬性）、children 可以是字串、節點或陣列
 */
export function svg(tag, attrs = {}, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false || v === '') continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') {
      for (const [p, val] of Object.entries(v)) if (val != null) el.style.setProperty(p.startsWith('--') ? p : p.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), String(val));
    } else el.setAttribute(k === 'className' ? 'class' : k, v === true ? '' : String(v));
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

/** 在 <svg> 裡加一個箭頭 marker，回傳給 marker-end 用的 'url(#id)'。顏色預設跟著線（context-stroke）。 */
export function svgArrow(svgEl, { size = 8, color = 'context-stroke', id } = {}) {
  const mid = id || `ac-arrow-${Math.random().toString(36).slice(2, 8)}`;
  let defs = svgEl.querySelector(':scope > defs');
  if (!defs) { defs = svg('defs'); svgEl.prepend(defs); }
  defs.append(svg('marker', { id: mid, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: size, markerHeight: size, orient: 'auto-start-reverse', markerUnits: 'userSpaceOnUse' },
    svg('path', { d: 'M0 0L10 5L0 10z', fill: color })));
  return `url(#${mid})`;
}

const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/;
/** 估計文字寬度（px）：中日韓全形字算 1em、其他 0.6em（等寬字型 0.6、比例字型也夠用） */
export function textWidth(str, fontSize = 14, { mono = 0.6 } = {}) {
  let w = 0;
  for (const ch of String(str ?? '')) w += WIDE.test(ch) ? 1 : mono;
  return w * fontSize;
}
/** 截斷到 maxWidth 以內（超過加 …） */
export function clipText(str, maxWidth, fontSize = 14) {
  const s = String(str ?? '');
  if (textWidth(s, fontSize) <= maxWidth) return s;
  let out = '';
  for (const ch of s) {
    if (textWidth(`${out + ch}…`, fontSize) > maxWidth) break;
    out += ch;
  }
  return `${out}…`;
}

// ---------------------------------------------------------------------------
// 實跑紀錄（agentclass.run/1）

/** 第 n 步（從 1 開始，和 unit.md、NOTES 裡「第 n 步」的寫法一致）；超出範圍或 run 是 null 回傳 null */
export function runStep(run, n) {
  const steps = run?.steps;
  if (!Array.isArray(steps)) return null;
  const i = Number(n);
  return Number.isInteger(i) && i >= 1 && i <= steps.length ? steps[i - 1] : null;
}

/**
 * 依指令找步驟（不寫死步驟編號，重錄時比較不會錯位）。
 * match：字串（cmd 包含它）、RegExp（比對 cmd）或函式 (step, i) => boolean。回傳 {step, n}（n 從 1 開始）或 null。
 */
export function findStep(run, match, { from = 1 } = {}) {
  const steps = run?.steps || [];
  const test = typeof match === 'function' ? match
    : match instanceof RegExp ? (s) => match.test(s.cmd || '')
      : (s) => String(s.cmd || '').includes(String(match));
  for (let i = Math.max(0, from - 1); i < steps.length; i++) if (test(steps[i], i)) return { step: steps[i], n: i + 1 };
  return null;
}

/** 輸出拆成行：去掉 ANSI（strip: false 保留）、\r\n → \n、去掉結尾空行 */
export function outputLines(text, { strip = true } = {}) {
  let s = String(text ?? '').replace(/\r\n?/g, '\n');
  if (strip) s = stripAnsi(s);
  s = s.replace(/\n+$/, '');
  return s ? s.split('\n') : [];
}

/** 耗時：< 1 秒顯示「230 ms」，其餘「1.24 秒」（digits 可調） */
export function fmtDuration(ms, { digits = 2 } = {}) {
  const n = Number(ms);
  if (!Number.isFinite(n)) return '';
  return n < 1000 ? `${Math.round(n)} ms` : `${(n / 1000).toFixed(digits)} 秒`;
}

// ---------------------------------------------------------------------------
// 終端機樣式的輸出框

/**
 * 終端機樣式的輸出框（<pre class="ac-wterm">）。blocks 依序是：
 *   {cmd, prompt?}          指令列（prompt 預設 '$'）
 *   {out, ansi?}            輸出（ansi: true 保留顏色，否則去掉色碼當純文字）
 *   {note}                  灰色說明行（例如 '# 結束碼 7'）
 *   字串                     當成 {out}
 * opts：{copy: true（複製第一個指令）| 'all' | false, label（aria-label）, maxHeight（px，超過可捲動）}
 * 回傳 <figure class="ac-wterm-wrap">；需要更新內容時用 .update(blocks)。
 */
export function term(blocks = [], { copy = false, label = '終端機輸出', maxHeight } = {}) {
  const pre = h('pre', { class: 'ac-wterm', tabindex: '0', 'aria-label': label, style: maxHeight ? { maxHeight: `${maxHeight}px` } : null });
  const wrap = h('figure', { class: 'ac-wterm-wrap' }, pre);
  let cmds = [];
  wrap.update = (list) => {
    cmds = [];
    pre.innerHTML = (list || []).map((b) => {
      if (b == null || b === false) return '';
      if (typeof b === 'string') b = { out: b };
      if (b.cmd != null) {
        cmds.push(String(b.cmd));
        return `<span class="ac-wterm__line"><span class="ac-wterm__p">${escapeHtml(b.prompt ?? '$')}</span> <span class="ac-wterm__cmd">${escapeHtml(b.cmd)}</span></span>\n`;
      }
      if (b.note != null) return `<span class="ac-wterm__muted">${escapeHtml(b.note)}</span>\n`;
      const text = String(b.out ?? '').replace(/\r\n?/g, '\n').replace(/\n+$/, '');
      if (!text) return '';
      return `${b.ansi ? ansiToHtml(text) : escapeHtml(stripAnsi(text))}\n`;
    }).join('').replace(/\n$/, '');
  };
  wrap.update(blocks);
  if (copy) wrap.append(copyButton(() => (copy === 'all' ? cmds.join('\n') : cmds[0] || ''), { label: '複製指令' }));
  return wrap;
}

/**
 * 實跑紀錄的一步 → term() 的 blocks：指令、輸出、（非 0 時）結束碼與耗時。
 * opts：{prompt, tail（只留最後幾行）, showExit = true, showDuration = false, ansi = false}
 */
export function stepBlocks(step, { prompt = '$', tail = 0, showExit = true, showDuration = false, ansi = false } = {}) {
  if (!step) return [];
  let lines = outputLines(step.output, { strip: !ansi });
  let cut = '';
  if (tail && lines.length > tail) { cut = `…（前 ${lines.length - tail} 行省略）`; lines = lines.slice(-tail); }
  const meta = [];
  if (showExit && step.exit_code) meta.push(`結束碼 ${step.exit_code}`);
  if (step.timed_out) meta.push('逾時');
  if (showDuration && step.duration_ms != null) meta.push(`耗時 ${fmtDuration(step.duration_ms)}`);
  return [
    { cmd: step.cmd, prompt },
    cut ? { note: cut } : null,
    lines.length ? { out: lines.join('\n'), ansi } : null,
    step.truncated ? { note: '…（輸出過長，紀錄已截斷）' } : null,
    meta.length ? { note: `# ${meta.join('，')}` } : null,
  ].filter(Boolean);
}

/** 便利寫法：termFromStep(step, opts) ＝ term(stepBlocks(step, opts), opts) */
export function termFromStep(step, opts = {}) {
  return term(stepBlocks(step, opts), opts);
}

// ---------------------------------------------------------------------------
// 情境切換按鈕組

/**
 * 一排互斥的選項按鈕（aria-pressed）。←→／↑↓／Home／End 在選項間移動並選取（roving tabindex）。
 * items：[{id, label, disabled?, badge?}]（也可以直接給字串陣列，id＝label）
 * opts：{value, onChange(id, item), label（群組的 aria-label，必填）, variant: 'pill'（預設）| 'seg', toggle（再按一次取消選取）}
 * 回傳 {el, get value, set(id, {silent}), setItems(items)}
 */
export function choiceGroup(items, { value, onChange, label = '選項', variant = 'pill', toggle = false } = {}) {
  const el = h('div', { class: `ac-choice ac-choice--${variant}`, role: 'group', 'aria-label': label });
  let list = [];
  let btns = [];
  let cur = value ?? null;
  const norm = (arr) => (arr || []).map((x) => (typeof x === 'object' && x ? { ...x, id: String(x.id ?? x.label) } : { id: String(x), label: String(x) }));
  const paint = () => {
    const idx = Math.max(0, list.findIndex((x) => x.id === cur));
    btns.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(list[i].id === cur));
      b.tabIndex = i === idx ? 0 : -1;
    });
  };
  const choose = (id, { silent = false, focus = false } = {}) => {
    const next = toggle && id === cur ? null : id;
    cur = next;
    paint();
    if (focus) btns[list.findIndex((x) => x.id === id)]?.focus();
    if (!silent) onChange?.(cur, list.find((x) => x.id === cur) || null);
  };
  const render = () => {
    btns = list.map((it) => h('button', {
      type: 'button', class: 'ac-choice__btn', disabled: !!it.disabled,
      onclick: () => choose(it.id),
    }, it.label, it.badge != null ? h('span', { class: 'ac-choice__badge' }, it.badge) : null));
    el.replaceChildren(...btns);
    paint();
  };
  el.addEventListener('keydown', (e) => {
    const i = btns.indexOf(e.target);
    if (i < 0 || e.altKey || e.ctrlKey || e.metaKey) return;
    const enabled = list.map((x, k) => (x.disabled ? -1 : k)).filter((k) => k >= 0);
    const pos = enabled.indexOf(i);
    let to = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = enabled[(pos + 1) % enabled.length];
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = enabled[(pos - 1 + enabled.length) % enabled.length];
    else if (e.key === 'Home') to = enabled[0];
    else if (e.key === 'End') to = enabled[enabled.length - 1];
    if (to == null) return;
    e.preventDefault();
    choose(list[to].id, { focus: true });
  });
  list = norm(items);
  if (cur != null) cur = String(cur);
  render();
  return {
    el,
    get value() { return cur; },
    set: (id, opts) => choose(id == null ? null : String(id), { silent: true, ...opts }),
    setItems(next) { list = norm(next); if (!list.some((x) => x.id === cur)) cur = null; render(); },
  };
}

// ---------------------------------------------------------------------------
// 說明／回饋框、鍵值列表、shell 斷詞

/**
 * 說明或回饋框：note({tone: 'info'|'ok'|'warn'|'bad', html | text})。
 * 回傳的元素有 .say(內容, tone) 可以更新；內容是字串時當 HTML（自己用 escapeHtml／inlineMd 處理），也可以是節點。
 * live: true（預設）會加 aria-live="polite"，讀者操作後的回饋會被螢幕閱讀器念出。
 */
export function note({ tone = 'info', html, text, live = true } = {}) {
  const el = h('div', { class: 'ac-wnote', 'data-tone': tone, 'aria-live': live ? 'polite' : null });
  el.say = (content, t) => {
    if (t) el.dataset.tone = t;
    if (content instanceof Node) el.replaceChildren(content);
    else el.innerHTML = content == null ? '' : String(content);
    el.hidden = content == null || content === '';
  };
  el.say(html ?? (text != null ? escapeHtml(text) : ''), tone);
  return el;
}

/** 鍵值列表：dl([['網路位址', '192.168.10.0/26'], ['廣播', node]])；值可以是字串（純文字）、節點或 {html} */
export function dl(rows, { class: cls = '' } = {}) {
  return h('dl', { class: `ac-dl ${cls}`.trim() }, rows.filter(Boolean).map(([k, v]) => h('div', {},
    h('dt', {}, k),
    v && typeof v === 'object' && !(v instanceof Node) && 'html' in v ? h('dd', { html: v.html }) : h('dd', {}, v))));
}

/** shell 斷詞（單引號、雙引號、反斜線跳脫）：shellSplit('docker run -e "A=b c" nginx') → ['docker','run','-e','A=b c','nginx'] */
export function shellSplit(str) {
  const out = [];
  let cur = '';
  let has = false;
  let q = null;
  const s = String(str ?? '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q === "'") { if (c === "'") q = null; else cur += c; continue; }
    if (q === '"') {
      if (c === '"') q = null;
      else if (c === '\\' && /["\\$`]/.test(s[i + 1] || '')) cur += s[++i];
      else cur += c;
      continue;
    }
    if (c === "'" || c === '"') { q = c; has = true; continue; }
    if (c === '\\' && i + 1 < s.length) { cur += s[++i]; has = true; continue; }
    if (/\s/.test(c)) { if (has || cur) { out.push(cur); cur = ''; has = false; } continue; }
    cur += c;
  }
  if (has || cur) out.push(cur);
  return out;
}

/** 需要時加上單引號：shellQuote('A=b c') → "'A=b c'" */
export function shellQuote(tok) {
  const s = String(tok ?? '');
  if (s && /^[\w@%+=:,./-]+$/.test(s)) return s;
  return `'${s.replace(/'/g, "'\\''")}'`;
}
