// <ac-term>：術語提示框（滑過、聚焦或點一下顯示；Esc 關閉）。
// <ac-glossary>：詞彙表；登記詞條讓沒有 def 的 <ac-term> 查得到，並替每個詞條加錨點。
import { AcElement, define, h, uid } from '../lib/index.js';
import './style.css';

/** 詞條名稱的各種寫法：「容器（container）」→ 容器（container）、容器、container */
function variants(name) {
  const s = name.trim();
  const out = new Set([s]);
  const m = s.match(/^(.+?)\s*[（(]\s*(.+?)\s*[)）]$/);
  if (m) { out.add(m[1].trim()); out.add(m[2].trim()); }
  for (const part of s.split(/\s*[／/]\s*/)) if (part) out.add(part);
  return [...out].map((x) => x.toLowerCase());
}

/** 全頁詞彙表：小寫詞 → { html, id } */
const registry = new Map();
const waiting = new Set();

class AcGlossary extends AcElement {
  setup() {
    const items = [...this.querySelectorAll(':scope > ul > li, :scope > ol > li')];
    let n = 0;
    for (const li of items) {
      const strong = li.querySelector(':scope > strong:first-child, :scope > p:first-child > strong:first-child');
      if (!strong) continue;
      const name = strong.textContent.trim();
      li.id = li.id || uid('term');
      li.classList.add('ac-glossary__item');
      // 定義＝去掉詞本身與後面的冒號
      const clone = li.cloneNode(true);
      const cs = clone.querySelector('strong');
      cs?.remove();
      let html = clone.innerHTML.trim().replace(/^(<p>)?\s*[：:—-]\s*/, '$1');
      for (const v of variants(name)) if (!registry.has(v)) registry.set(v, { html, id: li.id, name });
      n += 1;
    }
    if (!n) throw new Error('<ac-glossary> 裡沒有 "- **詞**：定義" 格式的項目');
    for (const t of waiting) t.refresh();
  }
}

let openTerm = null;

class AcTerm extends AcElement {
  setup() {
    this.tabIndex = 0;
    this.setAttribute('role', 'button');
    this.pop = h('div', { class: 'ac-term__pop', role: 'tooltip', id: uid('term-pop'), hidden: true });
    this.setAttribute('aria-describedby', this.pop.id);
    document.body.append(this.pop);
    this.onDispose(() => { this.pop.remove(); waiting.delete(this); });
    this.refresh();

    let hoverTimer = 0;
    const later = (fn, ms) => { clearTimeout(hoverTimer); hoverTimer = setTimeout(fn, ms); };
    this.onDispose(() => clearTimeout(hoverTimer));
    this.listen(this, 'mouseenter', () => later(() => this.show(), 120));
    this.listen(this, 'mouseleave', () => later(() => { if (!this.pinned) this.hide(); }, 160));
    this.listen(this.pop, 'mouseenter', () => clearTimeout(hoverTimer));
    this.listen(this.pop, 'mouseleave', () => later(() => { if (!this.pinned) this.hide(); }, 160));
    this.listen(this, 'focus', () => this.show());
    this.listen(this, 'blur', () => { this.pinned = false; this.hide(); });
    this.listen(this, 'click', (e) => {
      if (e.target.closest('a')) return;
      this.pinned = !(this.pinned && !this.pop.hidden);
      if (this.pinned) this.show(); else this.hide();
    });
    this.listen(this, 'keydown', (e) => {
      if (e.key === 'Escape' && !this.pop.hidden) { e.stopPropagation(); this.pinned = false; this.hide(); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.pinned = true; this.show(); }
    });
    this.listen(document, 'pointerdown', (e) => {
      if (!this.pop.hidden && !this.contains(e.target) && !this.pop.contains(e.target)) { this.pinned = false; this.hide(); }
    });
    this.listen(window, 'scroll', () => { if (!this.pop.hidden) this.place(); }, { passive: true });
    this.listen(window, 'resize', () => { if (!this.pop.hidden) this.place(); });
  }

  /** 找定義：def 屬性 → 詞彙表（ref 屬性或文字） */
  refresh() {
    const def = this.getAttribute('def');
    const key = (this.getAttribute('ref') || this.textContent || '').trim().toLowerCase();
    const entry = def ? null : registry.get(key);
    const name = this.textContent.trim();
    if (def) {
      this.pop.innerHTML = '';
      this.pop.append(h('strong', { class: 'ac-term__name' }, name), h('span', { class: 'ac-term__def' }, def));
    } else if (entry) {
      this.pop.innerHTML = `<strong class="ac-term__name"></strong><span class="ac-term__def">${entry.html}</span>`;
      this.pop.firstChild.textContent = entry.name;
      this.pop.append(h('a', { class: 'ac-term__more', href: `#${entry.id}` }, '在詞彙表中查看'));
    } else {
      this.pop.textContent = '（這個詞還沒有定義）';
      waiting.add(this);
      this.toggleAttribute('data-missing', true);
      return;
    }
    waiting.delete(this);
    this.removeAttribute('data-missing');
    this.setAttribute('aria-label', `${name}（術語，按 Enter 看定義）`);
  }

  show() {
    if (openTerm && openTerm !== this) { openTerm.pinned = false; openTerm.hide(); }
    openTerm = this;
    this.pop.hidden = false;
    this.setAttribute('aria-expanded', 'true');
    this.place();
  }

  hide() {
    this.pop.hidden = true;
    this.setAttribute('aria-expanded', 'false');
    if (openTerm === this) openTerm = null;
  }

  /** 放在詞的下方（空間不夠就上方），左右夾在視窗內，避免撐出橫向捲動 */
  place() {
    const r = this.getClientRects()[0] || this.getBoundingClientRect();
    const pop = this.pop;
    const vw = document.documentElement.clientWidth;
    pop.style.maxWidth = `${Math.min(340, vw - 16)}px`;
    pop.style.left = '0px';
    pop.style.top = '0px';
    const pw = pop.offsetWidth;
    const ph = pop.offsetHeight;
    let left = r.left + r.width / 2 - pw / 2;
    left = Math.max(8, Math.min(left, vw - pw - 8));
    let top = r.bottom + 8;
    if (top + ph > window.innerHeight - 8 && r.top - ph - 8 > 8) top = r.top - ph - 8;
    pop.style.left = `${Math.round(left + window.scrollX)}px`;
    pop.style.top = `${Math.round(top + window.scrollY)}px`;
  }
}

define('ac-glossary', AcGlossary);
define('ac-term', AcTerm);
