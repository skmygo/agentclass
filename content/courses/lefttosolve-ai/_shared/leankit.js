// 第 2 章（Mathlib 與證明工具）各 widget 共用的小工具：
// - heredocCode(cmd)：從實跑紀錄的指令（lake env lean --stdin <<'EOF' … EOF）取出 Lean 程式碼
// - codeBlock(ctx, lines, opts)：顯示 Lean 程式碼（關鍵字上色、可標亮某幾行、可加行號）
// - outBox(ctx, text, opts)：終端機樣式的輸出框，符合的文字加上底色；最後一行顯示結束碼
// - ask(ctx, opts)：「先猜再看」的選擇題（選了就鎖定，標出對錯，顯示解說）
// 不是 widget（沒有 mount），由各單元的 widget 相對 import：'../../_shared/leankit.js'。

export const KIT_CSS = `
.lk-code { margin: 0; padding: .45rem .6rem; border-radius: var(--ac-radius-sm); background: var(--ac-code-bg); color: var(--ac-code-fg);
  font: .86rem/1.6 var(--ac-font-mono); overflow-x: auto; }
.lk-row { display: block; white-space: pre-wrap; overflow-wrap: anywhere; padding: 0 .2rem; border-radius: 3px; }
.lk-row.has-ln { display: grid; grid-template-columns: 2ch minmax(0, 1fr); column-gap: .9ch; }
.lk-ln { text-align: right; color: var(--ac-fg-subtle); user-select: none; }
.lk-row.is-hl { background: color-mix(in srgb, var(--ac-accent) 20%, transparent); box-shadow: inset 3px 0 0 var(--ac-accent); }
.lk-row.is-dim { opacity: .4; }
.lk-kw { color: var(--ac-accent); font-weight: 600; }
.lk-tac { color: var(--ac-cat-3); font-weight: 700; }
.lk-cm { color: var(--ac-fg-muted); font-style: italic; }
.lk-out { margin: 0; padding: .5rem .65rem; border-radius: var(--ac-radius-sm); background: var(--ac-term-bg); color: var(--ac-term-fg);
  font: .8rem/1.55 var(--ac-font-mono); white-space: pre-wrap; overflow-wrap: anywhere; max-height: 22rem; overflow-y: auto; }
.lk-out:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.lk-out .lk-muted { color: var(--ac-term-muted, var(--ac-fg-subtle)); }
.lk-out .lk-exit-0 { color: var(--ac-ansi-2); font-weight: 700; }
.lk-out .lk-exit-1 { color: var(--ac-ansi-1); font-weight: 700; }
mark.lk-hl { background: color-mix(in srgb, var(--ac-ansi-3) 28%, transparent); color: var(--ac-ansi-15); font-weight: 600;
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--ac-ansi-3) 80%, transparent); border-radius: 2px; }
.lk-ask { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); padding: .6rem .75rem; display: grid; gap: .5rem; background: var(--ac-bg); }
.lk-ask > p { margin: 0; }
.lk-ask > p:first-child { font-weight: 600; }
.lk-opts { display: grid; gap: .4rem; }
.lk-opts.is-row { grid-template-columns: repeat(auto-fit, minmax(7.5rem, 1fr)); }
.lk-opts .ac-btn { justify-content: flex-start; text-align: left; min-height: 40px; white-space: normal; height: auto; padding-top: .4rem; padding-bottom: .4rem; }
.lk-opts .ac-btn[data-mark="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); color: var(--ac-fg); opacity: 1; }
.lk-opts .ac-btn[data-mark="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); color: var(--ac-fg); opacity: 1; }
.lk-opts .ac-btn[data-mark="dim"] { opacity: .7; }
.lk-explain { margin: 0; font-size: .94rem; }
.lk-explain[hidden] { display: none; }
`;

/** 指令裡 heredoc 的內容（不含頭尾）；不是 heredoc 時回傳 [] */
export function heredocCode(cmd) {
  const lines = String(cmd || '').split('\n');
  const end = lines.lastIndexOf('EOF');
  if (lines.length < 3 || end < 1 || !/<<'EOF'/.test(lines[0])) return [];
  return lines.slice(1, end);
}

const KW = /\b(import|example|theorem|lemma|def|by|have|fun|show|calc)\b|(#check|#eval|#print)/g;
const TAC = /\b(omega|norm_num|simp|ring|linarith|nlinarith|positivity|decide|exact\?|exact|rw|unfold|sorry)(?![\w.])/g;

/** 一行 Lean 轉成上色的 HTML（關鍵字、tactic、註解） */
export function leanLine(line, escapeHtml) {
  const ci = line.indexOf('--');
  const code = ci >= 0 ? line.slice(0, ci) : line;
  const cmt = ci >= 0 ? line.slice(ci) : '';
  // 先切出 tactic 與關鍵字的位置，再逐段 escape，避免在 HTML 實體裡比對
  const marks = [];
  for (const re of [KW, TAC]) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(code))) marks.push({ s: m.index, e: m.index + m[0].length, cls: re === KW ? 'lk-kw' : 'lk-tac' });
  }
  marks.sort((a, b) => a.s - b.s);
  let html = '';
  let pos = 0;
  for (const mk of marks) {
    if (mk.s < pos) continue;
    html += escapeHtml(code.slice(pos, mk.s)) + `<span class="${mk.cls}">${escapeHtml(code.slice(mk.s, mk.e))}</span>`;
    pos = mk.e;
  }
  html += escapeHtml(code.slice(pos));
  return html + (cmt ? `<span class="lk-cm">${escapeHtml(cmt)}</span>` : '');
}

/**
 * Lean 程式碼框。lines：字串陣列。opts：{ln: 起始行號（不給就不顯示）, hl: Set/陣列（要標亮的行號，1 起算的「第幾行」）,
 * dim: 大於這個行號的變淡, label}
 */
export function codeBlock(ctx, lines, { ln, hl = [], dim, label = 'Lean 程式碼' } = {}) {
  const { h, escapeHtml } = ctx.lib;
  const hls = new Set(hl);
  const pre = h('pre', { class: 'lk-code', 'aria-label': label });
  pre.innerHTML = lines.map((t, i) => {
    const n = (ln || 1) + i;
    const cls = ['lk-row'];
    if (ln) cls.push('has-ln');
    if (hls.has(n)) cls.push('is-hl');
    if (dim != null && n > dim) cls.push('is-dim');
    const num = ln ? `<span class="lk-ln">${n}</span>` : '';
    return `<span class="${cls.join(' ')}">${num}<span>${leanLine(t, escapeHtml) || ' '}</span></span>`;
  }).join('');
  return pre;
}

/**
 * 終端機樣式的輸出框。text：輸出原文；opts：{hl: [RegExp|字串]（加底色）, exit: 結束碼（給了就在最後一行顯示）,
 * empty: 沒有輸出時顯示的灰字, label}
 */
export function outBox(ctx, text, { hl = [], exit, empty = '（沒有任何訊息）', label = 'Lean 的輸出' } = {}) {
  const { h, escapeHtml } = ctx.lib;
  const body = String(text ?? '').replace(/\r\n?/g, '\n').replace(/\x1b\[[0-9;]*m/g, '').replace(/\n+$/, '');
  const pre = h('pre', { class: 'lk-out', tabindex: '0', 'aria-label': label });
  // 找出所有要標亮的區段（不重疊），逐段 escape
  const spans = [];
  for (const p of hl) {
    const re = p instanceof RegExp ? new RegExp(p.source, p.flags.includes('g') ? p.flags : `${p.flags}g`) : null;
    if (re) {
      let m;
      while ((m = re.exec(body))) { if (m[0]) spans.push([m.index, m.index + m[0].length]); else re.lastIndex++; }
    } else if (p) {
      let i = body.indexOf(p);
      while (i >= 0) { spans.push([i, i + p.length]); i = body.indexOf(p, i + p.length); }
    }
  }
  spans.sort((a, b) => a[0] - b[0]);
  let html = '';
  let pos = 0;
  for (const [s, e] of spans) {
    if (s < pos) continue;
    html += escapeHtml(body.slice(pos, s)) + `<mark class="lk-hl">${escapeHtml(body.slice(s, e))}</mark>`;
    pos = e;
  }
  html += escapeHtml(body.slice(pos));
  if (!body) html = `<span class="lk-muted">${escapeHtml(empty)}</span>`;
  if (exit != null) html += `\n<span class="lk-exit-${exit === 0 ? 0 : 1}">結束碼：${exit}</span>`;
  pre.innerHTML = html;
  return pre;
}

/**
 * 先猜再看。opts：{q（行內 Markdown）, options: [{t（行內 Markdown）, ok}], picked（已選的索引或 null）, onPick(i),
 * explain（揭曉後顯示，行內 Markdown；也可以是函式 (i) => 字串）, row（選項橫排）,
 * retry（選填，預設 false：true＝讀者之前已經看過這題的答案，這次作答標成「看過答案之後的重答，不算數」，不寫猜對、不打 ✓）}
 */
export function ask(ctx, { q, options, picked = null, onPick, explain, row = false, retry = false }) {
  const { h, inlineMd } = ctx.lib;
  const box = h('div', { class: 'lk-ask', role: 'group', 'aria-label': '先猜再看' });
  const qEl = h('p', { html: inlineMd(q) });
  const opts = h('div', { class: `lk-opts${row ? ' is-row' : ''}` });
  const exp = h('p', { class: 'lk-explain', 'aria-live': 'polite' });
  box.append(qEl, opts, exp);
  const paint = (p) => {
    opts.replaceChildren(...options.map((o, i) => {
      const b = h('button', { type: 'button', class: 'ac-btn', html: inlineMd(o.t) });
      if (p != null) {
        b.disabled = true;
        b.dataset.mark = o.ok ? 'ok' : i === p ? 'bad' : 'dim';
        const tag = retry ? (o.ok ? '正解：' : '') : o.ok ? '✓ ' : i === p ? '✗ ' : '';
        if (tag) b.prepend(h('span', { 'aria-hidden': 'true' }, tag));
        if (i === p) b.append(h('span', { class: 'ac-sr-only' }, '（你選的）'));
      } else {
        b.addEventListener('click', () => { paint(i); onPick?.(i); });
      }
      return b;
    }));
    exp.hidden = p == null;
    if (p != null) {
      const okI = options.findIndex((o) => o.ok);
      const lead = retry ? '<strong>（看過答案之後的重答，不算數。）</strong>'
        : p === okI ? '<strong>猜對了。</strong>' : '<strong>不對。</strong>';
      const txt = typeof explain === 'function' ? explain(p) : explain;
      exp.innerHTML = `${lead}${txt ? inlineMd(txt) : ''}`;
    }
  };
  paint(picked);
  box.reset = () => paint(null);
  return box;
}
