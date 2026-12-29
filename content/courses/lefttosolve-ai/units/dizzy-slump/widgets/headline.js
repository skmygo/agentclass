// 標題拆解：真實的新聞標題裡，每個可疑的詞都可以點。讀者先猜它在原話裡是什麼情況
// （原話有／說重了／別段話搬來的／原話沒有），選了才揭曉原文與理由；全部猜完後顯示去掉加料的版本。
// 資料在 <ac-widget> 內嵌的 JSON：labels（四種情況）、headlines（parts 裡的 {id} 是可以點的詞）、items、after。作答存在讀者瀏覽器。

const CSS = `
.hl { display: grid; gap: .8rem; }
.hl-paper { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .8rem .95rem; display: grid; gap: .3rem; }
.hl-title { margin: 0; font-size: 1.18rem; font-weight: 700; line-height: 2; }
.hl-src { font-size: .8rem; color: var(--ac-fg-muted); }
.hl-word { font: inherit; color: inherit; cursor: pointer; border: 0; border-bottom: 3px dashed var(--ac-accent); border-radius: 4px 4px 0 0;
  background: var(--ac-accent-soft); padding: .22em .3em; margin: 0 .1em; min-height: 36px; }
.hl-word:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.hl-word[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--ac-accent); }
.hl-word.is-real { border-bottom: 3px solid var(--ac-ok); background: var(--ac-ok-soft); }
.hl-word.is-heavy, .hl-word.is-moved { border-bottom: 3px solid var(--ac-warn); background: var(--ac-warn-soft); }
.hl-word.is-none { border-bottom: 3px solid var(--ac-danger); background: var(--ac-danger-soft); }
.hl-panel { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); background: var(--ac-bg); padding: .8rem .95rem; display: grid; gap: .6rem; }
.hl-q { margin: 0; font-weight: 600; }
.hl-opts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .45rem; }
@container (max-width: 560px) { .hl-opts { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.hl-opts .ac-btn { min-height: 42px; justify-content: center; }
.hl-opts .ac-btn[data-mark] { opacity: 1; color: var(--ac-fg); }
.hl-opts .ac-btn[data-mark="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); font-weight: 700; }
.hl-opts .ac-btn[data-mark="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.hl-opts .ac-btn[data-mark="dim"] { opacity: .6; }
.hl-why { margin: 0; }
.hl-why:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); border-radius: 3px; }
.hl-quote { margin: 0; font-size: .88rem; color: var(--ac-fg-muted); }
.hl-foot { display: flex; flex-wrap: wrap; gap: .5rem .8rem; align-items: center; justify-content: space-between; }
.hl-score { font-size: .9rem; color: var(--ac-fg-muted); }
.hl-after { margin: 0; border-left: 3px solid var(--ac-ok); background: var(--ac-ok-soft); padding: .6rem .8rem; border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; }
`;

export function mount(el, ctx) {
  const { h, inlineMd } = ctx.lib;
  const { labels, headlines, items, after } = ctx.data || {};
  if (!labels || !headlines || !items) throw new Error('標題拆解沒有資料（內嵌 JSON）');
  ctx.css(CSS);
  const ids = headlines.flatMap((x) => x.parts.filter((p) => p.id).map((p) => p.id));
  const sig = ids.map((id) => `${id}:${items[id].ans}`).join('|');
  const store = ctx.persist('picks', { default: { sig, picks: {} }, validate: (v) => v && v.sig === sig && typeof v.picks === 'object' });
  let picks = { ...store.get().picks };
  let cur = ids.find((id) => !picks[id]) || ids[0];

  const papers = h('div', { class: 'hl' });
  const panel = h('div', { class: 'hl-panel' });
  const score = h('div', { class: 'hl-score', 'aria-live': 'polite' });
  const next = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary' }, '下一個詞 →');
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '重來');
  const end = h('div', { 'aria-live': 'polite' });
  next.addEventListener('click', () => { cur = ids.find((id) => !picks[id]) || ids[(ids.indexOf(cur) + 1) % ids.length]; render(); panel.querySelector('button:not([disabled])')?.focus({ preventScroll: true }); });
  reset.addEventListener('click', () => { picks = {}; store.reset(); [cur] = ids; render(); panel.querySelector('button')?.focus({ preventScroll: true }); });
  el.append(h('div', { class: 'hl' }, papers, panel, h('div', { class: 'hl-foot' }, score, h('div', { style: { display: 'flex', gap: '.5rem' } }, reset, next)), end));

  function choose(k) {
    if (picks[cur]) return;
    picks[cur] = k;
    store.set({ sig, picks });
    render();
    panel.querySelector('.hl-why')?.focus({ preventScroll: true });
  }

  function render() {
    papers.replaceChildren(...headlines.map((x) => h('div', { class: 'hl-paper' },
      h('p', { class: 'hl-title' }, x.parts.map((p) => {
        if (!p.id) return p;
        const done = picks[p.id];
        return h('button', {
          type: 'button', class: `hl-word${done ? ` is-${items[p.id].ans}` : ''}`, 'aria-pressed': String(p.id === cur),
          'aria-label': `${items[p.id].text}${done ? `（${labels[items[p.id].ans]}）` : '（還沒猜）'}`,
          onclick: () => { cur = p.id; render(); papers.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true }); },
        }, items[p.id].text);
      })),
      h('span', { class: 'hl-src', html: inlineMd(`標題出處：${x.source}`) }))));

    const it = items[cur];
    const p = picks[cur];
    panel.replaceChildren(...[
      h('p', { class: 'hl-q' }, `「${it.text}」在原話裡是什麼情況？`),
      h('div', { class: 'hl-opts', role: 'group', 'aria-label': `「${it.text}」的情況` }, Object.entries(labels).map(([k, text]) => {
        const b = h('button', { type: 'button', class: 'ac-btn', disabled: !!p, onclick: () => choose(k) }, text);
        if (p) b.dataset.mark = k === it.ans ? 'ok' : k === p ? 'bad' : 'dim';
        return b;
      })),
      p ? h('p', { class: 'hl-why', tabindex: '-1', html: `<strong>${p === it.ans ? '✓ 猜對了' : '✗ 差一點'}：${labels[it.ans]}。</strong>${inlineMd(it.why)}` }) : null,
      p && it.quote ? h('p', { class: 'hl-quote' }, '原文：', h('span', { lang: 'en' }, `“${it.quote}”`)) : null,
    ].filter(Boolean));

    const done = ids.filter((id) => picks[id]);
    const right = done.filter((id) => picks[id] === items[id].ans).length;
    score.textContent = done.length ? `猜對 ${right}／${ids.length}${done.length < ids.length ? `，還有 ${ids.length - done.length} 個詞` : ''}` : `共 ${ids.length} 個詞，先從「${it.text}」開始`;
    next.disabled = done.length === ids.length || !p;
    end.replaceChildren(...(done.length === ids.length && after ? [h('p', { class: 'hl-after', html: inlineMd(after) })] : []));
  }
  render();
}
