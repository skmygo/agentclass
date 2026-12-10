// 搜尋頁：讀 _ac/search.json、即時搜尋、鍵盤上下選擇；全站：按 / 聚焦搜尋框
import { prepare, search, tokenize, highlight, bigrams, normalize } from './search-core.js';
import { escapeHtml } from '../components/lib/dom.js';

const base = () => document.querySelector('meta[name="ac-base"]')?.content || '/';

let prepared = null;
async function loadIndex() {
  if (prepared) return prepared;
  const res = await fetch(`${base()}_ac/search.json`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  prepared = prepare(await res.json());
  return prepared;
}

export function initSearchShortcut() {
  addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"], ac-playground, ac-regex')) return;
    const input = document.querySelector('#search-q') || document.querySelector('#header-q');
    if (input && input.offsetParent !== null) { e.preventDefault(); input.focus(); input.select(); }
    else { e.preventDefault(); location.href = `${base()}search/`; }
  });
}

export function initSearchPage() {
  const form = document.querySelector('[data-search-form]');
  if (!form) return;
  const input = form.querySelector('input');
  const list = document.querySelector('[data-search-results]');
  const status = document.querySelector('[data-search-status]');
  const params = new URLSearchParams(location.search);
  input.value = params.get('q') || '';
  let active = -1;
  let timer;

  const render = async () => {
    const q = input.value.trim();
    const url = new URL(location.href);
    if (q) url.searchParams.set('q', q); else url.searchParams.delete('q');
    history.replaceState(null, '', url);
    if (!q) { list.innerHTML = ''; status.textContent = '輸入關鍵字開始搜尋。中文可以只打部分詞，例如「網路」。'; return; }
    let idx;
    try { idx = await loadIndex(); } catch (err) { status.textContent = `搜尋索引載入失敗（${err.message}）`; return; }
    const terms = tokenize(q);
    const hits = search(idx, q);
    active = -1;
    status.textContent = hits.length ? `找到 ${hits.length} 筆與「${q}」相關的結果` : `找不到「${q}」。試試較短的詞，或換個說法。`;
    list.innerHTML = hits.map((h) => {
      const d = h.doc;
      // 部分符合（bigram）時改標記相鄰兩字
      const hay = normalize(`${d.t} ${h.snippet || ''} ${h.heading?.text || ''}`);
      const marks = terms.flatMap((t) => (hay.includes(t) ? [t] : [...bigrams(t)]));
      const href = `${base()}${d.u}${h.heading ? `#${encodeURIComponent(h.heading.id)}` : ''}`;
      return `<li><a class="search-hit" href="${escapeHtml(href)}">
        <span class="search-hit__top"><span class="ac-badge${d.k === 'c' ? ' ac-badge--accent' : ''}">${d.k === 'c' ? '課程' : '單元'}</span>${escapeHtml(d.p || '')}</span>
        <span class="search-hit__title">${highlight(escapeHtml(d.t), marks)}</span>
        ${h.heading ? `<span class="search-hit__section">§ ${highlight(escapeHtml(h.heading.text), marks)}</span>` : ''}
        <span class="search-hit__snippet">${highlight(escapeHtml(h.snippet || d.s || ''), marks)}</span>
      </a></li>`;
    }).join('');
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(render, 120); });
  form.addEventListener('submit', (e) => { e.preventDefault(); render(); });
  input.addEventListener('keydown', (e) => {
    const links = Array.from(list.querySelectorAll('.search-hit'));
    if (!links.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
      links.forEach((l, i) => l.classList.toggle('is-active', i === active));
      links[active].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      links[active].click();
    }
  });
  render();
}
