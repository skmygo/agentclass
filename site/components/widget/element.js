// <ac-widget src="./widgets/x.js" height="360" title="…" data-*>：載入單元專屬的 ES module 互動元件。
// 模組 export function mount(el, ctx)（可回傳清理函式），可選 export function unmount(el, ctx)。
// 錯誤邊界：載入或 mount 失敗、執行期未捕捉錯誤（stack 指向該模組）→ 只有這一塊顯示錯誤，不影響其他部分。
import * as lib from '../lib/index.js';
import { AcElement, define, h, numAttr, getTheme, themeColors, cssVar, onThemeChange, prefersReducedMotion } from '../lib/index.js';
import './style.css';

const RESERVED = new Set(['src', 'acReady', 'title']);

function propsOf(el) {
  const out = {};
  for (const [k, v] of Object.entries(el.dataset)) if (!RESERVED.has(k)) out[k] = v;
  return out;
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
    const frame = h('div', { class: 'ac-widget__frame' },
      title ? h('div', { class: 'ac-widget__title' }, title) : null, root);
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
      reducedMotion: prefersReducedMotion(),
      preview: document.documentElement.hasAttribute('data-ac-preview'),
    };
    this.ctx = ctx;

    // 執行期錯誤：只認 stack／檔名指向這個模組的
    const mine = (err, filename) => (filename && filename.split('?')[0] === url.split('?')[0])
      || (err && typeof err.stack === 'string' && err.stack.includes(url.split('?')[0]));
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
    this.onDispose(() => {
      try { mod.unmount?.(root, ctx); } catch { /* 忽略 */ }
      for (const fn of cleanups.reverse()) { try { fn(); } catch { /* 忽略 */ } }
    });
    for (const c of authored) c.hidden = true;
    this.hideFallback();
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
define('ac-widget', AcWidget);
