// <ac-widget src="./widgets/x.js" height="360" title="…" data-*>：載入單元專屬的 ES module 互動元件。
// 模組 export function mount(el, ctx)（可回傳清理函式），可選 export function unmount(el, ctx)。
// 錯誤邊界：載入或 mount 失敗、執行期未捕捉錯誤（stack 指向該模組）→ 只有這一塊顯示錯誤，不影響其他部分。
import * as lib from '../lib/index.js';
import { AcElement, define, h, numAttr, getTheme, themeColors, cssVar, onThemeChange, prefersReducedMotion, inlineMd } from '../lib/index.js';
import './style.css';

const RESERVED = new Set(['src', 'acReady', 'title']);

function propsOf(el) {
  const out = {};
  for (const [k, v] of Object.entries(el.dataset)) if (!RESERVED.has(k)) out[k] = v;
  return out;
}

/**
 * ctx.persist(key, {default, validate, version})：有預設值與形狀驗證的狀態。
 * 讀回來的值驗證失敗或版本不同 → 回到預設值（深拷貝）。restored＝這次是否接續上次的狀態。
 */
function persistFor(state, key, { default: def = null, validate = null, version = 1 } = {}) {
  const clone = (v) => (v == null ? v : structuredClone(v));
  const raw = state.get(`p:${key}`, null);
  let ok = false;
  try { ok = raw != null && raw.v === version && (!validate || validate(raw.d) !== false); } catch { ok = false; }
  let value = ok ? raw.d : clone(def);
  const save = () => state.set(`p:${key}`, { v: version, d: value });
  return {
    restored: ok,
    get: () => value,
    set(v) { value = typeof v === 'function' ? v(value) ?? value : v; save(); return value; },
    save,
    reset() { value = clone(def); state.set(`p:${key}`, undefined); return value; },
  };
}

/** 每個模組的樣式只插一次（document.head），最後一個實例卸載時移除 */
const cssRefs = new Map();
function cssFor(modUrl, text, track) {
  const key = `${modUrl}\u0000${text.length}:${text.slice(0, 64)}`;
  let ref = cssRefs.get(key);
  if (!ref) {
    const el = document.createElement('style');
    el.dataset.acWidget = modUrl.split('?')[0].split('/').slice(-3).join('/');
    el.textContent = text;
    document.head.append(el);
    ref = { el, n: 0 };
    cssRefs.set(key, ref);
  }
  ref.n += 1;
  track(() => { ref.n -= 1; if (ref.n <= 0) { ref.el.remove(); cssRefs.delete(key); } });
  return ref.el;
}

/**
 * ctx.stepper(opts)：逐步播放器（播放／暫停、上一步、下一步、重來、步數）。
 * render(i, {animate, via}) 由 widget 畫出第 i 步（從 0 開始）。回傳 {el, go, next, prev, play, pause, reset, setCount, index, playing}
 */
function makeStepper(ctx, { count, render, start = 0, interval = 1200, loop = false, keys = ctx.el, showReset = true, showPrev = true,
  counter = (i, n) => `第 ${i + 1}／${n} 步`, labels = {} } = {}) {
  const { h, icons } = lib;
  const L = { play: '播放', pause: '暫停', prev: '上一步', next: '下一步', reset: '重來', ...labels };
  let n = Math.max(1, Number(count) || 1);
  let i = Math.min(Math.max(0, start), n - 1);
  let playing = false;
  let timer = null;
  const btn = (cls, icon, text, onclick) => h('button', { type: 'button', class: `ac-btn ac-btn--sm ac-stepper__${cls}`, onclick },
    h('span', { class: 'ac-stepper__icon', html: icon, 'aria-hidden': 'true' }), h('span', { class: 'ac-stepper__label' }, text));
  const bPlay = btn('play', icons.play, L.play, () => (playing ? api.pause() : api.play()));
  const bPrev = showPrev ? btn('prev', icons.prev, L.prev, () => api.prev()) : null;
  const bNext = btn('next', icons.next, L.next, () => api.next());
  const bReset = showReset ? btn('reset', icons.restart, L.reset, () => api.reset()) : null;
  const countEl = h('span', { class: 'ac-stepper__count', 'aria-live': 'polite' });
  const el = h('div', { class: 'ac-stepper', role: 'group', 'aria-label': '逐步播放' }, bPlay, bPrev, bNext, bReset, countEl);
  const sync = () => {
    const focused = el.contains(document.activeElement) ? document.activeElement : null;
    bPlay.querySelector('.ac-stepper__icon').innerHTML = playing ? icons.pause : icons.play;
    bPlay.querySelector('.ac-stepper__label').textContent = playing ? L.pause : L.play;
    bPlay.setAttribute('aria-pressed', String(playing));
    if (bPrev) bPrev.disabled = i <= 0 && !loop;
    bNext.disabled = i >= n - 1 && !loop;
    // 播放中不要每一步都朗讀
    countEl.setAttribute('aria-live', playing ? 'off' : 'polite');
    countEl.textContent = counter(i, n);
    if (focused && focused.disabled) (bNext.disabled ? (bPrev && !bPrev.disabled ? bPrev : bPlay) : bNext).focus();
  };
  const show = (via) => {
    sync();
    try { render?.(i, { animate: !ctx.reducedMotion && via !== 'reset' && via !== 'init', via }); } catch (e) { api.pause(); throw e; }
  };
  const tick = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!playing) return;
      if (i < n - 1 || loop) { i = (i + 1) % n; show('play'); }
      if (i >= n - 1 && !loop) { api.pause(); return; }
      tick();
    }, ctx.reducedMotion ? Math.max(interval, 1800) : interval);
  };
  const api = {
    el,
    get index() { return i; },
    get playing() { return playing; },
    go(k, via = 'go') { i = Math.min(Math.max(0, Number(k) || 0), n - 1); show(via); },
    next() { if (i < n - 1) api.go(i + 1, 'next'); else if (loop) api.go(0, 'next'); },
    prev() { if (i > 0) api.go(i - 1, 'prev'); else if (loop) api.go(n - 1, 'prev'); },
    play() {
      if (i >= n - 1 && !loop) { i = 0; show('play'); }
      playing = true; sync(); tick();
    },
    pause() { playing = false; clearTimeout(timer); sync(); },
    reset() { api.pause(); api.go(Math.min(Math.max(0, start), n - 1), 'reset'); },
    setCount(c, { keep = false } = {}) { n = Math.max(1, Number(c) || 1); api.pause(); api.go(keep ? Math.min(i, n - 1) : 0, 'reset'); },
  };
  if (keys) {
    keys.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      const t = e.target;
      if (t.closest?.('input, textarea, select, [contenteditable], [role="group"]:not(.ac-stepper), [role="tablist"]')) return;
      const act = { ArrowRight: api.next, ArrowLeft: api.prev, Home: () => api.go(0), End: () => api.go(n - 1) }[e.key];
      if (act) { e.preventDefault(); api.pause(); act(); }
    }, { signal: ctx.signal });
  }
  ctx.signal.addEventListener('abort', () => clearTimeout(timer));
  show('init');
  return api;
}

function stateFor(store) {
  const prefix = `ac:${store.key}:w:`;
  return {
    get: (k, def = null) => store.get(`w:${k}`, def),
    set: (k, v) => store.set(`w:${k}`, v),
    clear: () => {
      try {
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith(prefix)) keys.push(k); }
        keys.forEach((k) => localStorage.removeItem(k));
      } catch { /* 無痕模式 */ }
    },
  };
}

class AcWidget extends AcElement {
  async setup() {
    const src = this.getAttribute('src');
    if (!src) throw new Error('<ac-widget> 缺少 src 屬性（例如 src="./widgets/demo.js"）');
    const url = new URL(src, document.baseURI).href;
    this.modUrl = url;
    const title = this.getAttribute('title');
    if (title != null) { this.dataset.title = title; this.removeAttribute('title'); }
    const height = numAttr(this, 'height', 0);

    // 作者寫的說明（沒有 JS 時看到的內容）：掛載成功後藏起來
    const authored = Array.from(this.children).filter((c) => !(c.tagName === 'SCRIPT'));
    const root = h('div', { class: 'ac-widget__root', style: height ? { minHeight: `${height}px` } : null });
    const loading = h('div', { class: 'ac-widget__loading', role: 'status' }, h('span', { class: 'ac-widget__spinner', 'aria-hidden': 'true' }), '載入互動元件…');
    root.append(loading);
    // 標題支援行內 Markdown（`程式碼`、**粗體**…），和其他元件的 title 一致
    const frame = h('div', { class: 'ac-widget__frame' },
      title ? h('div', { class: 'ac-widget__title', html: inlineMd(title) }) : null, root);
    this.append(frame);
    this.frame = frame;

    let data = null;
    const script = this.querySelector(':scope > script[type="application/json"]');
    if (script) {
      try { data = JSON.parse(script.textContent); } catch (e) { throw new Error(`內嵌 JSON 解析失敗：${e.message}`); }
    }

    const ac = new AbortController();
    this.onDispose(() => ac.abort());
    const cleanups = [];
    const track = (fn) => { cleanups.push(fn); return fn; };
    const asset = (p) => new URL(p, document.baseURI).href;
    const fetchJSON = async (p) => {
      const res = await fetch(asset(p), { signal: ac.signal });
      if (!res.ok) throw new Error(`讀不到 ${p}（HTTP ${res.status}）`);
      return res.json();
    };
    const ctx = {
      el: root,
      props: propsOf(this),
      data,
      lib,
      theme: { get: getTheme, colors: () => themeColors(), var: (name) => cssVar(name.startsWith('--') ? name : `--ac-${name}`) },
      onThemeChange: (cb) => track(onThemeChange(cb)),
      asset,
      fetchJSON,
      runs: (name) => fetchJSON(/[/.]/.test(name) ? name : `./runs/${name}.json`),
      onResize: (cb) => {
        const ro = new ResizeObserver((entries) => {
          const r = entries[entries.length - 1].contentRect;
          try { cb({ width: r.width, height: r.height }); } catch (e) { this.widgetError(e); }
        });
        ro.observe(root);
        return track(() => ro.disconnect());
      },
      state: stateFor(this.store),
      signal: ac.signal,
      // ---- 以下是選用的共用工具（見 docs/AUTHORING.md「widget 共用工具」） ----
      /** 一次讀多份實跑紀錄：{name: run | null}（讀不到給 null，不會讓 mount 失敗） */
      loadRuns: async (names) => {
        const out = {};
        await Promise.all([].concat(names).map(async (n) => {
          try { out[n] = await ctx.runs(n); } catch { out[n] = null; }
        }));
        return out;
      },
      persist: (key, opts) => persistFor(ctx.state, key, opts),
      stepper: (opts) => makeStepper(ctx, opts),
      css: (text) => cssFor(url, String(text), track),
      on: (target, type, fn, opts = {}) => target.addEventListener(type, fn, { ...opts, signal: ac.signal }),
      reducedMotion: prefersReducedMotion(),
      preview: document.documentElement.hasAttribute('data-ac-preview'),
    };
    this.ctx = ctx;

    // 執行期錯誤：只認 stack／檔名指向這個模組的
    // 課程層級的共用模組（content/courses/<c>/_shared/ → /c/<c>/_shared/）丟的錯也算這個 widget 的
    const shared = new URL('../_shared/', document.baseURI).href;
    const mine = (err, filename) => (filename && (filename.split('?')[0] === url.split('?')[0] || filename.startsWith(shared)))
      || (err && typeof err.stack === 'string' && (err.stack.includes(url.split('?')[0]) || err.stack.includes(shared)));
    this.listen(window, 'error', (e) => { if (mine(e.error, e.filename)) this.widgetError(e.error || new Error(e.message)); });
    this.listen(window, 'unhandledrejection', (e) => { if (mine(e.reason)) this.widgetError(e.reason); });

    let mod;
    try {
      mod = await import(/* webpackIgnore: true */ url);
    } catch (e) {
      throw this.decorate(e, '載入失敗');
    }
    if (typeof mod.mount !== 'function') throw this.decorate(new Error('模組沒有 export function mount(el, ctx)'), '載入失敗');
    loading.remove();
    let ret;
    try {
      ret = await mod.mount(root, ctx);
    } catch (e) {
      throw this.decorate(e, 'mount 失敗');
    }
    if (typeof ret === 'function') cleanups.push(ret);
    this.applyPad(root);
    this.onDispose(() => {
      try { mod.unmount?.(root, ctx); } catch { /* 忽略 */ }
      for (const fn of cleanups.reverse()) { try { fn(); } catch { /* 忽略 */ } }
    });
    for (const c of authored) c.hidden = true;
    this.hideFallback();
    // height 只是載入前的佔位（避免版面跳動）；掛載完成後高度交給 widget 自己的內容決定，
    // 否則內容比 height 矮時下方會留一片空白。需要固定最小高度的 widget 請在自己的樣式設定。
    if (height) root.style.minHeight = '';
    this.mounted = true;
  }

  decorate(err, phase) {
    const e = err instanceof Error ? err : new Error(String(err));
    e.acPhase = phase;
    this.reportPreview(e);
    return e;
  }

  /** 預覽模式回報給工作室 */
  reportPreview(err) {
    if (!document.documentElement.hasAttribute('data-ac-preview') || window.parent === window) return null;
    try {
      window.parent.postMessage({
        source: 'agentclass', type: 'widget-error', src: this.getAttribute('src'),
        message: `${err.acPhase ? `${err.acPhase}：` : ''}${err.message || String(err)}`,
        stack: String(err.stack || ''), page: location.pathname,
      }, '*');
    } catch { /* 忽略 */ }
    return null;
  }

  showError(err) {
    // 錯誤時拿掉 widget 畫面、恢復作者寫的說明
    this.frame?.remove();
    for (const c of this.children) if (c.tagName !== 'SCRIPT' && !c.classList.contains('ac-error')) c.hidden = false;
    const e = err instanceof Error ? err : new Error(String(err));
    const msg = `${e.acPhase ? `${e.acPhase}：` : ''}${e.name && e.name !== 'Error' ? `${e.name}: ` : ''}${e.message || String(err)}`;
    super.showError(new Error(`${this.getAttribute('src')}　${msg}`));
  }

  /** 執行期未捕捉錯誤：只報一次 */
  widgetError(err) {
    if (this.reported) return;
    this.reported = true;
    const e = err instanceof Error ? err : new Error(String(err));
    e.acPhase = '執行錯誤';
    this.reportPreview(e);
    console.warn('[ac-widget] 執行期錯誤', e);
    this.setAttribute('data-ac-ready', 'error');
    const box = h('div', { class: 'ac-error', role: 'alert' });
    box.innerHTML = `<strong>這個互動元件執行時發生錯誤</strong><span class="ac-error__msg">${lib.escapeHtml(`${this.getAttribute('src')}　${e.name}: ${e.message}`)}</span>`;
    this.prepend(box);
  }
}

// 外框預設內距：widget 自己的頂層元素已有左右內距（舊寫法）時不再加，避免雙重內距。
// 作者可在 <ac-widget pad="0"> 或 CSS 變數 --ac-widget-pad 退出／調整。
AcWidget.prototype.applyPad = function applyPad(root) {
  if (this.getAttribute('pad') === '0') return;
  const kids = [...root.children].filter((c) => !/^(STYLE|SCRIPT|LINK|TEMPLATE)$/.test(c.tagName) && getComputedStyle(c).display !== 'none');
  const own = kids.length > 0 && kids.every((c) => {
    const cs = getComputedStyle(c);
    return parseFloat(cs.paddingLeft) >= 6 && parseFloat(cs.paddingRight) >= 6;
  });
  if (!own) root.classList.add('ac-widget__root--pad');
};
define('ac-widget', AcWidget);
