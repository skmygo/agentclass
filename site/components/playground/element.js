// <ac-playground>：
//   mode="web"（預設）：```html／```css／```js 變成可編輯的編輯器＋即時預覽（sandbox iframe）＋console。
//   mode="cases"：其他語言用預錄的多組輸入→輸出（agentclass.run/1）切換顯示。
import { AcElement, define, h, uid, numAttr, boolAttr, copyButton, setupTablist, icons, escapeHtml, inlineMd } from '../lib/index.js';
import { codeTextOf } from '../../client/codeblock.js';
import { stepHtml } from '../run/shared.js';
import { runHeadHtml, wireRunFrame } from '../run/element.js';
import './style.css';

const KIND_OF = { html: 'html', htm: 'html', xml: 'html', css: 'css', js: 'js', javascript: 'js', mjs: 'js' };
const DEFAULT_NAME = { html: 'index.html', css: 'style.css', js: 'script.js' };

function hashStr(s) {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); }
  return (x >>> 0).toString(36);
}

// iframe 內的 console 轉送（單行，行數固定，方便換算使用者程式碼的行號）
const BRIDGE = `(function(){var T=__TOKEN__,OFF=__OFF__;function ser(v,d){if(typeof v==='string')return v;if(v===undefined)return 'undefined';if(v===null)return 'null';if(typeof v==='function')return 'ƒ '+(v.name||'anonymous')+'()';if(typeof v==='bigint')return v+'n';if(typeof v!=='object')return String(v);if(v instanceof Error)return v.name+': '+v.message;if(typeof Element!=='undefined'&&v instanceof Element)return '<'+v.tagName.toLowerCase()+(v.id?'#'+v.id:'')+(typeof v.className==='string'&&v.className.trim()?'.'+v.className.trim().split(/\\s+/).join('.'):'')+'>';if(d>2)return Array.isArray(v)?'[…]':'{…}';try{if(Array.isArray(v))return '['+v.slice(0,50).map(function(x){return typeof x==='string'?JSON.stringify(x):ser(x,d+1)}).join(', ')+(v.length>50?', …':'')+']';var ks=Object.keys(v);return (v.constructor&&v.constructor!==Object&&v.constructor.name?v.constructor.name+' ':'')+'{'+ks.slice(0,30).map(function(k){var x=v[k];return k+': '+(typeof x==='string'?JSON.stringify(x):ser(x,d+1))}).join(', ')+(ks.length>30?', …':'')+'}'}catch(e){return String(v)}}function send(l,a){try{parent.postMessage({__acpg:T,level:l,args:Array.prototype.map.call(a,function(x){return ser(x,0)})},'*')}catch(e){}}['log','info','warn','error','debug'].forEach(function(k){var o=console[k];console[k]=function(){send(k,arguments);if(o)return o.apply(console,arguments)}});var oc=console.clear;console.clear=function(){send('clear',[]);if(oc)oc.call(console)};addEventListener('error',function(e){var ln=e.lineno&&e.lineno>OFF?'（script 第 '+(e.lineno-OFF)+' 行）':'';send('error',[(e.error&&e.error.name?e.error.name+': ':'')+String(e.message).replace(/^Uncaught (\\w+: )?/,'')+ln])});addEventListener('unhandledrejection',function(e){send('error',['未處理的 Promise 拒絕：'+ser(e.reason,0)])})})();`;

export function buildDoc({ html = '', css = '', js = '' }, token) {
  const safeCss = css.replace(/<\/style/gi, '<\\/style');
  const safeJs = js.replace(/<\/script/gi, '<\\/script');
  const head = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<style>html{color-scheme:light}body{margin:16px;font:16px/1.55 system-ui,-apple-system,"Segoe UI","Noto Sans TC","Microsoft JhengHei",sans-serif;color:#1b1e22;background:#fff}</style>'
    + `<script>${BRIDGE}<\/script>`
    + `<style>\n${safeCss}\n</style></head><body>\n${html}\n<script>\n`;
  const off = (head.match(/\n/g) || []).length;
  return head.replace('__TOKEN__', JSON.stringify(token)).replace('__OFF__', String(off)) + `${safeJs}\n<\/script></body></html>`;
}

/** 在 textarea 游標處插入文字（盡量保留復原紀錄） */
function insertText(ta, text) {
  ta.focus();
  let ok = false;
  try { ok = document.execCommand('insertText', false, text); } catch { ok = false; }
  if (!ok) {
    ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

function editorKeys(ta, { onEscape, onRun }) {
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); onEscape(); return; }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); onRun(); return; }
    const v = ta.value;
    const s = ta.selectionStart;
    const en = ta.selectionEnd;
    if (e.key === 'Tab' && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      const ls = v.lastIndexOf('\n', s - 1) + 1;
      if (!e.shiftKey && s === en) { insertText(ta, '  '); return; }
      // 多行：整段縮排／反縮排
      const le = v.indexOf('\n', en - (en > s && v[en - 1] === '\n' ? 1 : 0));
      const end = le < 0 ? v.length : le;
      const block = v.slice(ls, end);
      const next = e.shiftKey ? block.replace(/^ {1,2}/gm, '') : block.replace(/^/gm, '  ');
      ta.setSelectionRange(ls, end);
      insertText(ta, next);
      ta.setSelectionRange(ls, ls + next.length);
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      const ls = v.lastIndexOf('\n', s - 1) + 1;
      const indent = (v.slice(ls, s).match(/^[ \t]*/) || [''])[0];
      const extra = /[{[(]\s*$/.test(v.slice(ls, s)) || /<[a-z][^>/]*>\s*$/i.test(v.slice(ls, s)) ? '  ' : '';
      if (indent || extra) { e.preventDefault(); insertText(ta, `\n${indent}${extra}`); }
    }
  });
}

/**
 * 編輯器的語法上色：沿用建置期 shiki 的輸出（figure 裡的每一行），以「行的文字」為鍵對照。
 * 讀者改過的行在 shiki 輸出裡找不到 → 那一行以純文字顯示；沒改的行（包括搬動位置的行）維持上色。
 * 畫面是 textarea（文字透明、保留游標與選取）疊在上色的 <pre> 上，捲動同步。
 */
function lineHighlighter(fig) {
  const map = new Map();
  for (const line of fig.querySelectorAll('pre .line')) {
    if (line.querySelector('.ac-anno')) continue;
    const text = line.textContent;
    if (!map.has(text)) map.set(text, line.innerHTML);
  }
  const pre = fig.querySelector('pre');
  return {
    size: map.size,
    preStyle: pre?.getAttribute('style') || '',
    html: (value) => value.split('\n').map((l) => `<span class="line">${map.get(l) ?? escapeHtml(l)}</span>`).join('\n'),
  };
}

/** 把 figure 裡的 {{name}} 換成 <mark>（處理被語法上色拆成多個 span 的情形）；回傳 Map<name, mark[]> */
function markPlaceholders(fig, names) {
  const map = new Map(names.map((n) => [n, []]));
  const re = /\{\{\s*([\w-]+)\s*\}\}/g;
  for (const line of fig.querySelectorAll('.line')) {
    const nodes = [];
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    let full = '';
    while (walker.nextNode()) { nodes.push({ node: walker.currentNode, start: full.length }); full += walker.currentNode.nodeValue; }
    const found = [...full.matchAll(re)].filter((m) => map.has(m[1]));
    for (const m of found.reverse()) {
      const locate = (pos) => {
        for (let i = nodes.length - 1; i >= 0; i--) if (nodes[i].start <= pos) return [nodes[i].node, pos - nodes[i].start];
        return [nodes[0].node, 0];
      };
      const range = document.createRange();
      range.setStart(...locate(m.index));
      range.setEnd(...locate(m.index + m[0].length));
      range.deleteContents();
      const mark = h('mark', { class: 'ac-pg__ph', 'data-name': m[1] });
      range.insertNode(mark);
      map.get(m[1]).push(mark);
    }
  }
  return map;
}

class AcPlayground extends AcElement {
  async setup() {
    const t = this.getAttribute('title');
    if (t != null) { this.dataset.title = t; this.removeAttribute('title'); }
    this.titleText = t;
    const mode = (this.getAttribute('mode') || 'web').toLowerCase();
    if (mode === 'cases') await this.setupCases();
    else this.setupWeb();
  }

  teardown() { clearTimeout(this.debounce); }

  // ================= web =================
  setupWeb() {
    const figs = Array.from(this.querySelectorAll(':scope > figure.ac-codeblock'));
    const files = [];
    for (const f of figs) {
      const kind = KIND_OF[(f.dataset.lang || '').toLowerCase()];
      if (!kind || files.some((x) => x.kind === kind)) continue;
      files.push({ kind, name: f.dataset.title || DEFAULT_NAME[kind], original: codeTextOf(f), fig: f });
    }
    if (!files.length) throw new Error('<ac-playground> 需要 ```html、```css 或 ```js 程式碼區塊');
    const order = { html: 0, css: 1, js: 2 };
    files.sort((a, b) => order[a.kind] - order[b.kind]);
    const sig = hashStr(files.map((f) => f.kind + f.original).join('\u0000'));
    const saved = this.store.get('code');
    if (saved?.sig === sig && saved.files) for (const f of files) if (typeof saved.files[f.kind] === 'string') f.value = saved.files[f.kind];
    for (const f of files) if (f.value == null) f.value = f.original;
    this.files = files;
    this.sig = sig;
    this.autorun = !this.hasAttribute('autorun') || boolAttr(this, 'autorun');
    const height = Math.max(120, Math.min(1200, numAttr(this, 'height', 300)));
    this.runCount = 0;
    this.baseToken = uid('acpg');

    const frame = h('div', { class: 'ac-pg ac-pg--web', style: { '--ac-pg-h': `${height}px` } });
    const resetBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost', onclick: () => this.resetCode() },
      h('span', { html: icons.reset }), '重設');
    const runBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary', onclick: () => this.run(), title: 'Ctrl＋Enter' },
      h('span', { html: icons.play }), '執行');
    const head = h('div', { class: 'ac-pg__head' },
      h('span', { class: 'ac-pg__badge' }, '可編輯'),
      h('span', { class: 'ac-pg__title', html: inlineMd(this.titleText || '動手改改看') }),
      h('span', { class: 'ac-pg__headactions' }, resetBtn, this.autorun ? null : runBtn));

    // 編輯器
    const tabList = h('div', { class: 'ac-pg__tabs', 'aria-label': '檔案' });
    const tabs = [];
    const panes = [];
    for (const f of files) {
      const id = uid('ac-pg-pane');
      const ta = h('textarea', {
        class: 'ac-pg__ta', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off',
        wrap: 'off', 'aria-label': `編輯 ${f.name}`, 'data-kind': f.kind,
      });
      ta.value = f.value;
      // 語法上色層（建置期 shiki 的逐行結果）
      const hl = lineHighlighter(f.fig);
      let hlPre = null;
      const paint = () => {
        if (!hlPre) return;
        hlPre.firstChild.innerHTML = hl.html(ta.value);
        hlPre.scrollTop = ta.scrollTop;
        hlPre.scrollLeft = ta.scrollLeft;
      };
      if (hl.size) {
        hlPre = h('pre', { class: 'ac-pg__hl shiki', 'aria-hidden': 'true', style: hl.preStyle }, h('code'));
        ta.classList.add('has-hl');
        ta.addEventListener('scroll', () => { hlPre.scrollTop = ta.scrollTop; hlPre.scrollLeft = ta.scrollLeft; }, { passive: true });
      }
      ta.addEventListener('input', () => { f.value = ta.value; paint(); this.changed(); });
      editorKeys(ta, { onEscape: () => tabs[files.indexOf(f)].focus(), onRun: () => this.run() });
      f.ta = ta;
      f.paint = paint;
      const pane = h('div', { class: 'ac-pg__pane', id }, hlPre, ta);
      paint();
      panes.push(pane);
      tabs.push(h('button', { type: 'button', class: 'ac-pg__tab' }, h('span', { class: `ac-pg__dot ac-pg__dot--${f.kind}`, 'aria-hidden': 'true' }), f.name));
    }
    tabList.append(...tabs);
    const tabsCtl = setupTablist(tabList, tabs, panes, null);
    tabsCtl.select(0, { silent: true });
    panes.forEach((p) => { p.tabIndex = -1; });
    const hint = h('div', { class: 'ac-pg__hint' },
      h('kbd', {}, 'Tab'), ' 縮排　', h('kbd', {}, 'Esc'), ' 離開編輯器', this.autorun ? '' : ['　', h('kbd', {}, 'Ctrl'), '＋', h('kbd', {}, 'Enter'), ' 執行']);
    const editor = h('div', { class: 'ac-pg__editor' }, h('div', { class: 'ac-pg__tabbar' }, tabList), h('div', { class: 'ac-pg__panes' }, ...panes), hint);

    // 預覽與 console
    this.iframe = h('iframe', {
      class: 'ac-pg__frame', sandbox: 'allow-scripts', title: '預覽結果', referrerpolicy: 'no-referrer',
    });
    this.status = h('span', { class: 'ac-pg__status', 'aria-live': 'polite' });
    this.consoleList = h('ol', { class: 'ac-pg__log', 'aria-label': 'console 輸出' });
    this.consoleCount = h('span', { class: 'ac-pg__count' });
    const clearBtn = h('button', { type: 'button', class: 'ac-pg__clear', onclick: () => this.clearConsole() }, '清除');
    const consoleEl = h('div', { class: 'ac-pg__console' },
      h('div', { class: 'ac-pg__consolehead' }, h('span', { class: 'ac-pg__consoletitle' }, 'Console'), this.consoleCount, clearBtn),
      this.consoleList);
    const preview = h('div', { class: 'ac-pg__preview' },
      h('div', { class: 'ac-pg__previewhead' }, h('span', { html: icons.eye }), '預覽', this.status),
      h('div', { class: 'ac-pg__iframewrap' }, this.iframe), consoleEl);

    frame.append(head, h('div', { class: 'ac-pg__body' }, editor, preview));
    for (const f of files) f.fig.hidden = true;
    this.hideFallback();
    this.append(frame);

    this.listen(window, 'message', (e) => {
      if (e.source !== this.iframe.contentWindow) return;
      const d = e.data;
      if (!d || d.__acpg !== this.token) return;
      if (d.level === 'clear') { this.clearConsole(); return; }
      this.log(d.level, (d.args || []).join(' '));
    });
    this.clearConsole();
    this.run();
  }

  changed() {
    this.store.set('code', { sig: this.sig, files: Object.fromEntries(this.files.map((f) => [f.kind, f.value])) });
    if (!this.autorun) { this.status.textContent = '已修改，按「執行」更新'; return; }
    clearTimeout(this.debounce);
    this.debounce = setTimeout(() => this.run(), 300);
  }

  run() {
    clearTimeout(this.debounce);
    this.runCount += 1;
    this.token = `${this.baseToken}-${this.runCount}`;
    const code = Object.fromEntries(this.files.map((f) => [f.kind, f.value]));
    this.clearConsole();
    this.iframe.srcdoc = buildDoc(code, this.token);
    this.status.textContent = this.runCount > 1 ? '已更新' : '';
    clearTimeout(this.statusTimer);
    this.statusTimer = setTimeout(() => { this.status.textContent = ''; }, 1400);
  }

  resetCode() {
    for (const f of this.files) { f.value = f.original; f.ta.value = f.original; f.paint?.(); }
    this.store.set('code', undefined);
    this.run();
  }

  clearConsole() {
    this.consoleList.textContent = '';
    this.consoleList.append(h('li', { class: 'ac-pg__empty' }, '（還沒有輸出；在 JavaScript 裡用 console.log() 印東西）'));
    this.logCount = 0;
    this.consoleCount.textContent = '';
  }

  log(level, text) {
    if (this.logCount === 0) this.consoleList.textContent = '';
    this.logCount += 1;
    if (this.logCount > 300) { this.consoleList.firstChild?.remove(); }
    const lv = level === 'warn' || level === 'error' ? level : 'log';
    this.consoleList.append(h('li', { class: `ac-pg__line ac-pg__line--${lv}` },
      lv !== 'log' ? h('span', { class: 'ac-pg__lv' }, lv === 'warn' ? '警告' : '錯誤') : null, text));
    this.consoleCount.textContent = String(this.logCount);
    this.consoleList.scrollTop = this.consoleList.scrollHeight;
  }

  // ================= cases =================
  async setupCases() {
    const script = this.querySelector(':scope > script[type="application/json"]');
    let cfg = {};
    if (script) {
      try { cfg = JSON.parse(script.textContent); } catch (e) { throw new Error(`內嵌 JSON 解析失敗：${e.message}`); }
    }
    const src = this.getAttribute('src') || cfg.record;
    if (!src) throw new Error('cases 模式需要實跑紀錄：src 屬性或內嵌 JSON 的 "record"');
    const res = await fetch(new URL(src, document.baseURI).href);
    if (!res.ok) throw new Error(`讀不到實跑紀錄 ${src}（HTTP ${res.status}）`);
    const run = await res.json();
    if (!Array.isArray(run?.steps)) throw new Error(`實跑紀錄 ${src} 缺少 steps`);
    const params = (cfg.params || []).map((p) => ({
      name: p.name, label: p.label || p.name,
      values: (p.values || []).map((v) => (typeof v === 'object' && v ? { value: String(v.value), label: v.label ?? String(v.value) } : { value: String(v), label: String(v) })),
    }));
    if (!params.length) throw new Error('cases 模式需要 params（至少一個參數）');
    const cases = cfg.cases || [];
    this.record = run;
    this.params = params;
    this.cases = cases;
    this.maxLines = numAttr(this, 'max-lines', 20);
    const savedSel = this.store.get('sel') || {};
    this.sel = {};
    for (const p of params) {
      const def = cfg.defaults?.[p.name] ?? (cases[0]?.when?.[p.name]) ?? p.values[0]?.value;
      this.sel[p.name] = p.values.some((v) => v.value === savedSel[p.name]) ? savedSel[p.name] : String(def ?? '');
    }

    const fig = this.querySelector(':scope > figure.ac-codeblock');
    const frame = h('div', { class: 'ac-pg ac-pg--cases' });
    const paramBar = h('div', { class: 'ac-pg__params' });
    this.controls = [];
    for (const p of params) {
      const labelId = uid('ac-pg-param');
      const short = p.values.length <= 6 && p.values.every((v) => v.label.length <= 14);
      let ctl;
      if (short) {
        const btns = p.values.map((v) => h('button', {
          type: 'button', 'aria-pressed': String(this.sel[p.name] === v.value),
          onclick: () => this.choose(p.name, v.value),
        }, v.label));
        ctl = h('div', { class: 'ac-seg ac-pg__seg', role: 'group', 'aria-labelledby': labelId }, btns);
        this.controls.push({ name: p.name, update: () => btns.forEach((b, i) => b.setAttribute('aria-pressed', String(p.values[i].value === this.sel[p.name]))) });
      } else {
        const select = h('select', { class: 'ac-pg__select', 'aria-labelledby': labelId, onchange: (e) => this.choose(p.name, e.target.value) },
          p.values.map((v) => h('option', { value: v.value }, v.label)));
        select.value = this.sel[p.name];
        ctl = select;
        this.controls.push({ name: p.name, update: () => { select.value = this.sel[p.name]; } });
      }
      paramBar.append(h('div', { class: 'ac-pg__param' }, h('span', { class: 'ac-pg__plabel', id: labelId }, h('code', {}, p.label)), ctl));
    }
    const head = h('div', { class: 'ac-pg__head' },
      h('span', { class: 'ac-pg__badge' }, '換參數'),
      h('span', { class: 'ac-pg__title', html: inlineMd(this.titleText || cfg.title || '換個輸入看看') }));
    frame.append(head, paramBar);
    if (fig) {
      fig.setAttribute('data-ac-enhanced', '');
      fig.querySelectorAll(':scope > .ac-copy').forEach((b) => b.remove());
      this.marks = markPlaceholders(fig, params.map((p) => p.name));
      fig.append(copyButton(() => codeTextOf(fig), { label: '複製程式碼', text: true }));
      frame.append(fig);
    }
    this.result = h('div', { class: 'ac-pg__result', 'aria-live': 'polite' });
    frame.append(this.result);
    this.hideFallback();
    this.append(frame);
    this.renderCase();
  }

  choose(name, value) {
    this.sel[name] = value;
    this.store.set('sel', this.sel);
    this.renderCase();
  }

  renderCase() {
    for (const c of this.controls) c.update();
    for (const [name, marks] of this.marks || []) for (const m of marks) m.textContent = this.sel[name];
    const c = this.cases.find((k) => Object.entries(k.when || {}).every(([n, v]) => String(v) === this.sel[n]));
    const step = c ? this.record.steps[(Number(c.step) || 1) - 1] : null;
    this.result.textContent = '';
    if (!step) {
      this.result.append(h('div', { class: 'ac-pg__nocase' }, '這組參數沒有預錄的實跑結果。'));
      return;
    }
    const frame = h('div', { class: 'ac-run__frame' });
    const desc = this.params.map((p) => `${p.label} = ${this.labelOf(p)}`).join('，');
    // 自動組出的參數說明（desc）可能含 * 之類的字元，當純文字；作者寫的 label 才當行內 Markdown
    frame.innerHTML = runHeadHtml(this.record, c.label || desc, uid('ac-pg-env'), { plain: !c.label })
      + `<ol class="ac-run__steps">${stepHtml(step, { maxLines: this.maxLines, interactive: true })}</ol>`;
    wireRunFrame(frame, [step]);
    this.result.append(frame);
  }

  labelOf(p) {
    return p.values.find((v) => v.value === this.sel[p.name])?.label ?? this.sel[p.name];
  }
}
define('ac-playground', AcPlayground);
