// 所有 ac-* 元件的基底類別。
//
// 生命週期：
//   connectedCallback → (第一次) setup() → 成功設 data-ac-ready=""；丟錯則顯示錯誤框並設 data-ac-ready="error"
//   disconnectedCallback → teardown() 與 onDispose 註冊的清理函式
//
// 子類別只要實作 setup()（可以是 async）。建置期產生的靜態後備內容放在
// :scope > .ac-fallback；元件升級後通常呼叫 this.hideFallback() 把它藏起來。
import { h, escapeHtml } from './dom.js';
import { elementStore } from './storage.js';

export class AcElement extends HTMLElement {
  connectedCallback() {
    if (this._acStarted) return;
    this._acStarted = true;
    this._acDisposers = [];
    // 等 parser 把子節點都放進來（元素在 bundle 載入前就在 DOM 裡時不需要；動態插入時保險）
    const run = async () => {
      try {
        // 再次掛上（元素被移出文件又放回）時還原 title，讓 setup 讀得到
        if (this._acTitleMoved && !this.hasAttribute('title')) this.setAttribute('title', this.dataset.title);
        await this.setup();
        // title 屬性是元件的標題（setup 已經畫進元件、支援行內 Markdown）；留在元素上的話，
        // 滑鼠移到整個元件上都會跳出原始文字（含 ` 等記號）的瀏覽器提示。保留在 data-title。
        if (this.hasAttribute('title')) {
          if (!this.dataset.title) this.dataset.title = this.getAttribute('title');
          this.removeAttribute('title');
          this._acTitleMoved = true;
        }
        this.setAttribute('data-ac-ready', '');
        this.dispatchEvent(new CustomEvent('ac:ready', { bubbles: true }));
      } catch (err) {
        this.showError(err);
      }
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', run, { once: true });
    } else {
      run();
    }
  }

  disconnectedCallback() {
    // 元素被移到別處時會先 disconnect 再 connect；只在真的離開文件時清理
    queueMicrotask(() => {
      if (this.isConnected) return;
      for (const fn of this._acDisposers || []) { try { fn(); } catch { /* 忽略 */ } }
      this._acDisposers = [];
      try { this.teardown?.(); } catch { /* 忽略 */ }
      this._acStarted = false;
    });
  }

  /** 子類別覆寫 */
  async setup() {}

  /** 註冊卸載時要執行的清理 */
  onDispose(fn) {
    this._acDisposers.push(fn);
  }

  /** 加事件並在卸載時自動移除 */
  listen(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this.onDispose(() => target.removeEventListener(type, fn, opts));
  }

  /** 建置期產生的靜態後備內容（沒有則為 null） */
  get fallbackEl() {
    return this.querySelector(':scope > .ac-fallback');
  }

  hideFallback() {
    const fb = this.fallbackEl;
    if (fb) fb.hidden = true;
  }

  /**
   * 讀資料：有 src 屬性就 fetch（相對於目前頁面網址），否則讀子元素
   * <script type="application/json">。兩者都沒有時回傳 def（沒給 def 就丟錯）。
   */
  async readJSON(def) {
    const src = this.getAttribute('src');
    if (src) {
      const url = new URL(src, document.baseURI).href;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`讀不到資料檔 ${src}（HTTP ${res.status}）`);
      try {
        return await res.json();
      } catch (e) {
        throw new Error(`資料檔 ${src} 不是合法 JSON：${e.message}`);
      }
    }
    const script = this.querySelector(':scope > script[type="application/json"]');
    if (script) {
      try {
        return JSON.parse(script.textContent);
      } catch (e) {
        throw new Error(`內嵌 JSON 解析失敗：${e.message}`);
      }
    }
    if (def !== undefined) return def;
    throw new Error('缺少資料：請給 src 屬性或內嵌 <script type="application/json">');
  }

  /** 這個元件實例的 localStorage 區（見 storage.js elementStore） */
  get store() {
    if (!this._acStore) this._acStore = elementStore(this);
    return this._acStore;
  }

  /** 顯示錯誤框，不影響頁面其他部分 */
  showError(err) {
    const msg = err?.message || String(err);
    console.warn(`[${this.tagName.toLowerCase()}] ${msg}`, err);
    this.setAttribute('data-ac-ready', 'error');
    const box = h('div', { class: 'ac-error', role: 'alert' });
    box.innerHTML = `<strong>這個互動元件載入失敗</strong><span class="ac-error__msg">${escapeHtml(msg)}</span>`;
    // 保留後備內容讓讀者至少看得到靜態版本
    const fb = this.fallbackEl;
    if (fb) fb.hidden = false;
    this.prepend(box);
    if (document.documentElement.hasAttribute('data-ac-preview') && window.parent !== window) {
      try {
        window.parent.postMessage({
          source: 'agentclass', type: 'component-error', tag: this.tagName.toLowerCase(),
          message: msg, src: this.closest('[data-src]')?.getAttribute('data-src') || null, page: location.pathname,
        }, '*');
      } catch { /* 忽略 */ }
    }
  }
}

/** 註冊自訂元素（重複註冊時略過，方便測試頁重複載入） */
export function define(name, cls) {
  if (customElements.get(name)) return;
  // 同一個建構子只能註冊一次：AcPassive 這種多個標籤共用的類別，每個標籤各自衍生一個子類別
  customElements.define(name, cls === AcPassive ? class extends AcPassive {} : cls);
}

/** 只當容器、不需要行為的子元素（例如 ac-tab）：註冊成簡單元素，避免停在 :not(:defined) */
export class AcPassive extends HTMLElement {
  connectedCallback() { this.setAttribute('data-ac-ready', ''); }
}
