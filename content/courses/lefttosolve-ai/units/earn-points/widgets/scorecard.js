// 「這樣做有沒有分？」：每張卡是一種做法，讀者按「有分」或「0 分」，立刻揭曉對錯、理由與依據
// （網站規則原文整理，或我們 2026-12-17～18 的親身經驗）。全部答完後出現兩欄整理與一句共同點。
// 資料放在 <ac-widget> 內嵌的 JSON：{items: [{id, text, ans: 'yes'|'zero', why, src, quote?}], takeaway}。作答存在讀者瀏覽器。

const CSS = `
.sp { display: grid; gap: .65rem; }
.sp-top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .4rem .8rem; }
.sp-score { font-size: .9rem; color: var(--ac-fg-muted); }
.sp-score strong { color: var(--ac-fg); }
.sp-dots { display: flex; gap: .25rem; flex-wrap: wrap; margin: 0; padding: 0; list-style: none; }
.sp-dot { width: 14px; height: 14px; border-radius: 999px; border: 2px solid var(--ac-border-strong); background: var(--ac-bg); }
.sp-dot.is-ok { background: var(--ac-ok); border-color: var(--ac-ok); }
.sp-dot.is-bad { background: var(--ac-danger); border-color: var(--ac-danger); }
.sp-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .55rem; margin: 0; padding: 0; list-style: none; }
@container (max-width: 640px) { .sp-list { grid-template-columns: minmax(0, 1fr); } }
.sp-card { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); background: var(--ac-bg); padding: .6rem .7rem; display: grid; gap: .45rem; align-content: start; }
.sp-card.is-ok { border-color: var(--ac-ok); }
.sp-card.is-bad { border-color: var(--ac-danger); }
.sp-text { margin: 0; font-weight: 600; }
.sp-num { display: inline-block; min-width: 1.6em; color: var(--ac-fg-muted); font-weight: 700; }
.sp-acts { display: flex; gap: .4rem; }
.sp-acts .ac-btn { flex: 1; min-height: 40px; justify-content: center; font-weight: 700; }
.sp-acts .ac-btn[data-mark="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); color: var(--ac-fg); opacity: 1; }
.sp-acts .ac-btn[data-mark="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); color: var(--ac-fg); opacity: 1; }
.sp-acts .ac-btn[data-mark="dim"] { opacity: .6; }
.sp-why { margin: 0; font-size: .92rem; }
.sp-why:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); border-radius: 3px; }
.sp-ans { font-weight: 700; }
.sp-ans.is-yes { color: var(--ac-ok); }
.sp-ans.is-zero { color: var(--ac-danger); }
.sp-src { display: block; margin-top: .2rem; font-size: .8rem; color: var(--ac-fg-muted); }
.sp-quote { display: block; margin-top: .25rem; font-size: .84rem; font-style: italic; color: var(--ac-fg-muted); }
.sp-sum { display: grid; gap: .55rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .6rem .75rem; }
.sp-sum[hidden] { display: none; }
.sp-cols { display: grid; grid-template-columns: 1fr 1fr; gap: .6rem; }
@container (max-width: 520px) { .sp-cols { grid-template-columns: 1fr; } }
.sp-col { border-radius: var(--ac-radius-sm); background: var(--ac-bg); padding: .45rem .6rem; border-top: 3px solid var(--ac-ok); }
.sp-col.is-zero { border-top-color: var(--ac-danger); }
.sp-col h5 { margin: 0 0 .25rem; font-size: .95rem; }
.sp-col ul { margin: 0; padding-left: 1.1rem; font-size: .9rem; }
.sp-take { margin: 0; font-weight: 600; }
`;

const LABEL = { yes: '有分', zero: '0 分' };

export function mount(el, ctx) {
  const { h, inlineMd, escapeHtml } = ctx.lib;
  ctx.css(CSS);
  const items = (ctx.data?.items || []).filter((x) => x && x.id && (x.ans === 'yes' || x.ans === 'zero'));
  if (!items.length) throw new Error('「有沒有分」沒有資料（內嵌 JSON 的 items）');
  const sig = items.map((x) => `${x.id}:${x.ans}`).join('|');
  const store = ctx.persist('picks', { default: { sig, picks: {} }, validate: (v) => v && v.sig === sig && typeof v.picks === 'object' });
  let picks = { ...store.get().picks };

  const score = h('div', { class: 'sp-score', 'aria-live': 'polite' });
  const dots = h('ol', { class: 'sp-dots', 'aria-hidden': 'true' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '重來');
  const list = h('ol', { class: 'sp-list' });
  const sum = h('div', { class: 'sp-sum' });
  reset.addEventListener('click', () => { picks = {}; store.reset(); render(); list.querySelector('button')?.focus(); });
  el.append(h('div', { class: 'sp' }, h('div', { class: 'sp-top' }, h('div', {}, score, dots), reset), list, sum));

  function choose(it, k) {
    if (picks[it.id]) return;
    picks[it.id] = k;
    store.set({ sig, picks });
    render();
    list.querySelector(`[data-why="${it.id}"]`)?.focus({ preventScroll: true });
  }

  function render() {
    list.replaceChildren(...items.map((it, i) => {
      const p = picks[it.id];
      const ok = p === it.ans;
      const btn = (k) => {
        const b = h('button', { type: 'button', class: 'ac-btn', onclick: () => choose(it, k) }, LABEL[k]);
        if (p) {
          b.disabled = true;
          b.dataset.mark = k === it.ans ? 'ok' : k === p ? 'bad' : 'dim';
          if (k === p) b.append(h('span', { class: 'ac-sr-only' }, '（你選的）'));
        }
        return b;
      };
      return h('li', { class: `sp-card${p ? (ok ? ' is-ok' : ' is-bad') : ''}` },
        h('p', { class: 'sp-text' }, h('span', { class: 'sp-num' }, `${i + 1}.`), h('span', { html: inlineMd(it.text) })),
        h('div', { class: 'sp-acts', role: 'group', 'aria-label': `第 ${i + 1} 種做法有沒有分` }, btn('yes'), btn('zero')),
        p ? h('p', { class: 'sp-why', tabindex: '-1', 'data-why': it.id, html:
          `<span class="sp-ans is-${it.ans}">${ok ? '✓ 對' : '✗ 不對'}：${LABEL[it.ans]}。</span>${inlineMd(it.why || '')}`
          + (it.quote ? `<span class="sp-quote" lang="en">原文：“${escapeHtml(it.quote)}”</span>` : '')
          + (it.src ? `<span class="sp-src">依據：${inlineMd(it.src)}</span>` : '') }) : null);
    }));
    const done = items.filter((it) => picks[it.id]);
    const right = done.filter((it) => picks[it.id] === it.ans).length;
    score.innerHTML = `答對 <strong>${right}</strong>／${items.length}${done.length < items.length ? `（還有 ${items.length - done.length} 種沒猜）` : ''}`;
    dots.replaceChildren(...items.map((it) => h('li', { class: `sp-dot${picks[it.id] ? (picks[it.id] === it.ans ? ' is-ok' : ' is-bad') : ''}` })));
    if (done.length === items.length) {
      const col = (k) => h('div', { class: `sp-col is-${k}` }, h('h5', {}, `${LABEL[k]}（${items.filter((it) => it.ans === k).length} 種）`),
        h('ul', {}, ...items.filter((it) => it.ans === k).map((it) => h('li', { html: inlineMd(it.short || it.text) }))));
      sum.replaceChildren(h('div', { class: 'sp-cols' }, col('yes'), col('zero')),
        ctx.data?.takeaway ? h('p', { class: 'sp-take', html: inlineMd(ctx.data.takeaway) }) : null);
      sum.hidden = false;
    } else {
      sum.replaceChildren();
      sum.hidden = true;
    }
  }
  render();
}
