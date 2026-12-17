// 三家公司的卡片：正面先猜一題（選了就翻面），背面是「做了什麼／Lean 證明了什麼／為什麼重要」＋原文短引＋出處。
// 內容全部放在 <ac-widget> 內嵌的 JSON（cards: [{id, org, name, tag, color, ask:{q, options:[{t, ok}], explain}, did, proved, why, quote, extra, sources:[{t, u}]}]），
// 事實來源是擁有者附件 lean-industry-facts.md（2026-12-18 查證）。翻面狀態與猜測存在讀者瀏覽器。

const CSS = `
.lc { display: grid; gap: .7rem; }
.lc-top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .4rem .8rem; }
.lc-prog { font-size: .9rem; color: var(--ac-fg-muted); }
.lc-prog strong { color: var(--ac-fg); }
.lc-list { display: grid; gap: .7rem; margin: 0; padding: 0; list-style: none; perspective: 1200px; }
.lc-card { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); background: var(--ac-bg); overflow: hidden;
  border-top: 4px solid var(--lc-c, var(--ac-accent)); transform-origin: 50% 50%; }
.lc-card.is-turn { transition: transform .16s ease-in; transform: rotateY(90deg); }
.lc-card.is-back { background: var(--ac-surface); }
.lc-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: .2rem .7rem; padding: .6rem .8rem .2rem; }
.lc-org { margin: 0; font-size: 1.08rem; font-weight: 700; }
.lc-name { font-weight: 600; color: var(--lc-c, var(--ac-accent)); }
.lc-tag { font-size: .82rem; color: var(--ac-fg-muted); border: 1px solid var(--ac-border); border-radius: 999px; padding: .05rem .55rem; background: var(--ac-bg); }
.lc-body { padding: .3rem .8rem .75rem; display: grid; gap: .55rem; }
.lc-body p { margin: 0; }
.lc-q { font-weight: 600; }
.lc-opts { display: grid; gap: .4rem; }
.lc-opts .ac-btn { justify-content: flex-start; text-align: left; min-height: 40px; white-space: normal; height: auto; padding-top: .4rem; padding-bottom: .4rem; }
.lc-opts .ac-btn[data-mark="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); color: var(--ac-fg); opacity: 1; }
.lc-opts .ac-btn[data-mark="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); color: var(--ac-fg); opacity: 1; }
.lc-opts .ac-btn[data-mark="dim"] { opacity: .7; }
.lc-skip { justify-self: start; margin: 0; }
.lc-rows { display: grid; gap: .45rem; margin: 0; }
.lc-row { display: grid; grid-template-columns: 7.2em minmax(0, 1fr); gap: .6rem; align-items: start; }
.lc-row dt { font-weight: 700; font-size: .9rem; color: var(--lc-c, var(--ac-accent)); padding-top: .05rem; }
.lc-row dd { margin: 0; }
@container (max-width: 520px) { .lc-row { grid-template-columns: minmax(0, 1fr); gap: .1rem; } }
.lc-guess { font-size: .9rem; padding: .4rem .6rem; border-radius: var(--ac-radius-sm); border-left: 3px solid var(--ac-ok); background: var(--ac-ok-soft); }
.lc-guess.is-bad { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.lc-quote { margin: 0; padding: .4rem .7rem; border-left: 3px solid var(--ac-border-strong); color: var(--ac-fg-muted); font-size: .9rem; }
.lc-quote q { font-style: italic; color: var(--ac-fg); }
.lc-extra { font-size: .92rem; }
.lc-src { font-size: .84rem; color: var(--ac-fg-muted); display: flex; flex-wrap: wrap; gap: .2rem .8rem; }
.lc-src a { overflow-wrap: anywhere; }
.lc-foot { display: flex; justify-content: flex-end; }
.lc-sum { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .6rem .8rem; display: grid; gap: .45rem; }
.lc-sum[hidden] { display: none; }
.lc-sum h4 { margin: 0; font-size: 1rem; }
.lc-sum p { margin: 0; }
.lc-sum-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .5rem; }
@container (max-width: 560px) { .lc-sum-row { grid-template-columns: minmax(0, 1fr); } }
.lc-sum-cell { border: 1px solid var(--ac-border); border-top: 3px solid var(--lc-c, var(--ac-accent)); border-radius: var(--ac-radius-sm); background: var(--ac-bg); padding: .4rem .55rem; font-size: .9rem; }
.lc-sum-cell strong { display: block; }
`;

export function mount(el, ctx) {
  const { h, inlineMd } = ctx.lib;
  ctx.css(CSS);
  const cards = (ctx.data?.cards || []).filter((c) => c && c.id && c.ask && Array.isArray(c.ask.options));
  if (!cards.length) throw new Error('公司卡片沒有資料（內嵌 JSON 的 cards）');
  for (const c of cards) if (c.ask.options.filter((o) => o.ok).length !== 1) throw new Error(`卡片 ${c.id} 的猜題要剛好一個正確選項`);

  const sig = cards.map((c) => `${c.id}:${c.ask.options.length}`).join('|');
  const store = ctx.persist('cards', { default: { sig, pick: {}, back: {} }, validate: (v) => v && v.sig === sig && v.pick && v.back });
  let st = structuredClone(store.get());
  const save = () => store.set(st);

  const prog = h('div', { class: 'lc-prog', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部翻回正面');
  const list = h('ol', { class: 'lc-list' });
  const sum = h('div', { class: 'lc-sum' });
  reset.addEventListener('click', () => { st = { sig, pick: {}, back: {} }; store.reset(); render(); list.querySelector('button')?.focus(); });
  el.append(h('div', { class: 'lc' }, h('div', { class: 'lc-top' }, prog, reset), list, sum));

  const color = (c) => `var(--ac-cat-${c.color || 1})`;

  function flip(c, toBack, focusSel) {
    const li = list.querySelector(`[data-card="${c.id}"]`);
    const done = () => {
      st.back[c.id] = toBack;
      save();
      render();
      const again = list.querySelector(`[data-card="${c.id}"]`);
      again?.querySelector(focusSel)?.focus({ preventScroll: true });
    };
    if (ctx.reducedMotion || !li) { done(); return; }
    li.classList.add('is-turn');
    setTimeout(() => {
      done();
      const again = list.querySelector(`[data-card="${c.id}"]`);
      if (!again) return;
      again.style.transform = 'rotateY(90deg)';
      requestAnimationFrame(() => requestAnimationFrame(() => {
        again.style.transition = 'transform .16s ease-out';
        again.style.transform = '';
        setTimeout(() => { again.style.transition = ''; }, 200);
      }));
    }, 170);
  }

  function front(c) {
    const picked = st.pick[c.id];
    const opts = h('div', { class: 'lc-opts', role: 'group', 'aria-label': `${c.org}：先猜` },
      ...c.ask.options.map((o, i) => {
        const b = h('button', {
          type: 'button', class: 'ac-btn', html: inlineMd(o.t),
          onclick: () => { st.pick[c.id] = i; flip(c, true, '.lc-back-focus'); },
        });
        if (picked != null) {
          b.disabled = true;
          b.dataset.mark = o.ok ? 'ok' : i === picked ? 'bad' : 'dim';
          if (o.ok || i === picked) b.prepend(h('span', { 'aria-hidden': 'true' }, o.ok ? '✓ ' : '✗ '));
        }
        return b;
      }));
    return h('div', { class: 'lc-body' },
      h('p', { class: 'lc-q', html: inlineMd(`先猜：${c.ask.q}`) }),
      opts,
      picked == null
        ? h('button', { type: 'button', class: 'ac-btn ac-btn--sm lc-skip', onclick: () => flip(c, true, '.lc-back-focus') }, '不猜了，直接翻面')
        : h('p', { class: 'lc-skip' }, h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => flip(c, true, '.lc-back-focus') }, '看背面')));
  }

  function back(c) {
    const p = st.pick[c.id];
    const okI = c.ask.options.findIndex((o) => o.ok);
    const kids = [];
    if (p != null) {
      kids.push(h('p', { class: `lc-guess${p === okI ? '' : ' is-bad'}`, tabindex: '-1',
        html: `<strong>${p === okI ? '✓ 猜對了' : '✗ 不對'}：</strong>${inlineMd(`答案是「${c.ask.options[okI].t}」。${c.ask.explain || ''}`)}` }));
    } else {
      kids.push(h('p', { class: 'lc-guess', tabindex: '-1', html: inlineMd(`**正面的問題**：${c.ask.q} 答案是「${c.ask.options[okI].t}」。${c.ask.explain || ''}`) }));
    }
    kids[0].classList.add('lc-back-focus');
    kids.push(h('dl', { class: 'lc-rows' },
      ...[['做了什麼', c.did], ['Lean 證明了什麼', c.proved], ['為什麼重要', c.why]].filter(([, v]) => v)
        .map(([k, v]) => h('div', { class: 'lc-row' }, h('dt', {}, k), h('dd', { html: inlineMd(v) })))));
    if (c.quote) kids.push(h('blockquote', { class: 'lc-quote', html: `原文：<q lang="en">${ctx.lib.escapeHtml(c.quote)}</q>` }));
    if (c.extra) kids.push(h('p', { class: 'lc-extra', html: inlineMd(c.extra) }));
    if (c.sources?.length) {
      kids.push(h('p', { class: 'lc-src' }, '出處：', ...c.sources.map((s) => h('a', { href: s.u, target: '_blank', rel: 'noopener' }, s.t))));
    }
    kids.push(h('div', { class: 'lc-foot' }, h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => flip(c, false, '.lc-opts button') }, '翻回正面')));
    return h('div', { class: 'lc-body' }, ...kids);
  }

  function render() {
    list.replaceChildren(...cards.map((c) => {
      const isBack = !!st.back[c.id];
      return h('li', { class: `lc-card${isBack ? ' is-back' : ''}`, 'data-card': c.id, style: { '--lc-c': color(c) } },
        h('div', { class: 'lc-head' },
          h('p', { class: 'lc-org' }, c.org, '　', h('span', { class: 'lc-name' }, c.name)),
          h('span', { class: 'lc-tag' }, isBack ? '背面' : c.tag)),
        isBack ? back(c) : front(c));
    }));
    const flipped = cards.filter((c) => st.back[c.id] || st.pick[c.id] != null).length;
    const right = cards.filter((c) => st.pick[c.id] != null && c.ask.options[st.pick[c.id]]?.ok).length;
    const guessed = cards.filter((c) => st.pick[c.id] != null).length;
    prog.innerHTML = `翻開 <strong>${flipped}</strong>／${cards.length} 張${guessed ? `　猜對 <strong>${right}</strong>／${guessed}` : ''}`;
    if (flipped === cards.length && ctx.data?.summary) {
      const s = ctx.data.summary;
      sum.replaceChildren(
        h('h4', {}, s.title || '三張卡片的共同點'),
        h('div', { class: 'lc-sum-row' }, ...cards.map((c) => h('div', { class: 'lc-sum-cell', style: { '--lc-c': color(c) } },
          h('strong', {}, `${c.org}：${c.name}`), h('span', { html: inlineMd(c.short || c.tag) })))),
        h('p', { html: inlineMd(s.text || '') }));
      sum.hidden = false;
    } else {
      sum.replaceChildren();
      sum.hidden = true;
    }
  }
  render();
}
