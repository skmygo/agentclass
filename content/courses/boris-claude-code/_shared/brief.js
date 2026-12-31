// 把一句話補成說得清楚的交代（第 3、5 單元共用）：讀者勾選要寫進去的句子，
// 即時組出整段話，並列出沒寫的部分、Claude 得自己決定的事。另有一句沒有幫助的，勾了會說明為什麼可以拿掉。
// 資料在各單元 unit.md 的內嵌 JSON：
// { "base": "原本那句", "parts": [{ "id", "name", "t": "加上的句子", "gap": "沒寫時它得自己決定的事" }],
//   "extra": { "name", "t", "note": "勾了之後的說明" }, "miss": "還缺時的標題，{n} 換成件數", "done": "都有時的標題", "doneText": "都有時的說明" }
// 改 JSON 時，<ac-widget> 裡的替代表格要一起改。

const CSS = `
.br { display: grid; gap: .9rem; line-height: 1.6; }
.br p { margin: 0; }
.br-set { display: grid; gap: .45rem; min-width: 0; margin: 0; padding: 0; border: 0; }
.br-set legend { padding: 0; margin-bottom: .35rem; font-size: .9rem; font-weight: 600; color: var(--ac-fg-muted); }
.br-item { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: .6rem; align-items: start; min-height: 44px; padding: .5rem .7rem;
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); cursor: pointer; }
.br-item input { width: 1.15rem; height: 1.15rem; margin: .25rem 0 0; accent-color: var(--ac-accent); cursor: pointer; }
.br-item input:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.br-item.is-on { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.br-item small { display: block; font-size: .9rem; color: var(--ac-fg-muted); }
.br-item.is-on small { color: var(--ac-fg); }
.br-box { display: grid; gap: .45rem; padding: .7rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.br-head { display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
.br-text { white-space: pre-wrap; overflow-wrap: anywhere; }
.br-gap { border-left: 4px solid var(--ac-warn); }
.br-gap[data-tone="ok"] { border-left-color: var(--ac-ok); }
.br-gap ul { display: grid; gap: .3rem; margin: 0; padding-left: 1.2rem; }
.br-step { padding: .5rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-warn-soft); }
.br .ac-btn { min-height: 44px; }
`;

export function mount(el, ctx) {
  const { h, copyButton } = ctx.lib;
  const d = ctx.data;
  if (!d?.base || !d?.parts?.length) throw new Error('勾選互動沒有資料（內嵌 JSON 的 base、parts）');
  const PARTS = d.parts;
  const EXTRA = d.extra ? { ...d.extra, id: 'extra' } : null;
  const ALL = EXTRA ? [...PARTS, EXTRA] : PARTS;
  const IDS = ALL.map((p) => p.id);
  ctx.css(CSS);
  const store = ctx.persist('brief', {
    default: { on: [] },
    validate: (v) => Array.isArray(v?.on) && v.on.every((x) => IDS.includes(x)),
    version: 1,
  });
  const has = (id) => store.get().on.includes(id);
  const prompt = () => [d.base, ...ALL.filter((p) => has(p.id)).map((p) => p.t)].join('\n');

  const rows = ALL.map((p) => {
    const box = h('input', { type: 'checkbox', value: p.id });
    box.addEventListener('change', () => {
      const rest = store.get().on.filter((x) => x !== p.id);
      store.set({ on: box.checked ? [...rest, p.id] : rest });
      render();
    });
    return { p, box, lab: h('label', { class: 'br-item' }, box, h('span', {}, h('b', {}, p.name), h('small', {}, p.t))) };
  });
  const text = h('p', { class: 'br-text' });
  const gap = h('div', { class: 'br-box br-gap', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn' }, '重來');
  reset.addEventListener('click', () => { store.reset(); render(); rows[0].box.focus({ preventScroll: true }); });

  el.append(h('div', { class: 'br' },
    h('fieldset', { class: 'br-set' }, h('legend', {}, `原本只有一句：「${d.base}」要加上哪幾句？`), rows.map((r) => r.lab)),
    h('div', { class: 'br-box' }, h('div', { class: 'br-head' }, h('b', {}, '現在的交代'), copyButton(prompt, { label: '複製這段話', text: true })), text),
    gap,
    h('div', {}, reset)));

  function render() {
    for (const r of rows) {
      r.box.checked = has(r.p.id);
      r.lab.classList.toggle('is-on', has(r.p.id));
    }
    text.textContent = prompt();
    const miss = PARTS.filter((p) => !has(p.id));
    gap.dataset.tone = miss.length ? 'warn' : 'ok';
    gap.replaceChildren(...[
      h('b', {}, miss.length ? d.miss.replace('{n}', miss.length) : d.done),
      miss.length ? h('ul', {}, miss.map((p) => h('li', {}, p.gap))) : h('p', {}, d.doneText),
      EXTRA && has(EXTRA.id) && h('p', { class: 'br-step' }, EXTRA.note),
    ].filter(Boolean));
    reset.disabled = !store.get().on.length;
  }
  render();
}
