// 保存期限：一張張「有日期的說法」卡片。讀者先猜結局（過期了／說中了／還成立），再揭曉後來發生的事、原文、來源，
// 有隔多久的用長條表示（同一把尺，24 個月滿格）。資料在 <ac-widget> 內嵌的 JSON：asof、labels、cards（kind 是這句話在講什麼，猜完才顯示）、after。作答存在讀者瀏覽器。

const CSS = `
.xp { display: grid; gap: .75rem; }
.xp-top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem .8rem; }
.xp-dots { display: flex; flex-wrap: wrap; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.xp-dot { min-width: 36px; min-height: 36px; border-radius: 999px; border: 2px solid var(--ac-border-strong); background: var(--ac-bg); color: var(--ac-fg-muted); font: 600 .85rem var(--ac-font-sans); cursor: pointer; }
.xp-dot:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.xp-dot[aria-current="step"] { border-color: var(--ac-accent); color: var(--ac-accent); box-shadow: 0 0 0 2px var(--ac-accent-soft); }
.xp-dot.is-ok { background: var(--ac-ok-soft); border-color: var(--ac-ok); color: var(--ac-ok); }
.xp-dot.is-bad { background: var(--ac-danger-soft); border-color: var(--ac-danger); color: var(--ac-danger); }
.xp-score { font-size: .9rem; color: var(--ac-fg-muted); }
.xp-card { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); background: var(--ac-bg); padding: .85rem 1rem; display: grid; gap: .65rem; }
.xp-date { justify-self: start; font-size: .82rem; font-weight: 700; border: 1px dashed var(--ac-border-strong); border-radius: 6px; padding: .15rem .55rem; color: var(--ac-fg-muted); }
.xp-tags { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.xp-kind { font-size: .82rem; font-weight: 700; border-radius: 6px; padding: .2rem .55rem; background: var(--ac-accent-soft); color: var(--ac-fg); }
.xp-say { margin: 0; font-size: 1.08rem; font-weight: 600; }
.xp-who { margin: 0; font-size: .9rem; color: var(--ac-fg-muted); }
.xp-opts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .45rem; }
.xp-opts .ac-btn { min-height: 42px; justify-content: center; }
.xp-opts .ac-btn[data-mark] { opacity: 1; color: var(--ac-fg); }
.xp-opts .ac-btn[data-mark="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); font-weight: 700; }
.xp-opts .ac-btn[data-mark="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.xp-opts .ac-btn[data-mark="dim"] { opacity: .6; }
.xp-later { margin: 0; }
.xp-later:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); border-radius: 3px; }
.xp-gap { display: grid; gap: .25rem; font-size: .86rem; color: var(--ac-fg-muted); }
.xp-bar { height: .7rem; border-radius: 999px; background: var(--ac-surface); border: 1px solid var(--ac-border); overflow: hidden; }
.xp-bar i { display: block; height: 100%; background: var(--ac-accent); }
.xp-quote, .xp-src { margin: 0; font-size: .84rem; color: var(--ac-fg-muted); }
.xp-nav { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .5rem; }
.xp-nav .ac-btn { min-height: 38px; }
.xp-after { margin: 0; border-left: 3px solid var(--ac-ok); background: var(--ac-ok-soft); padding: .6rem .8rem; border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; }
`;
const FULL = 24;

export function mount(el, ctx) {
  const { h, inlineMd } = ctx.lib;
  const { labels, cards, after, asof } = ctx.data || {};
  if (!labels || !cards?.length) throw new Error('保存期限沒有資料（內嵌 JSON）');
  ctx.css(CSS);
  const sig = cards.map((c) => `${c.id}:${c.ans}`).join('|');
  const store = ctx.persist('picks', { default: { sig, picks: {} }, validate: (v) => v && v.sig === sig && typeof v.picks === 'object' });
  let picks = { ...store.get().picks };
  let cur = Math.max(0, cards.findIndex((c) => !picks[c.id]));

  const dots = h('ol', { class: 'xp-dots', 'aria-label': '說法列表' });
  const score = h('div', { class: 'xp-score', 'aria-live': 'polite' });
  const card = h('div', { class: 'xp-card' });
  const prev = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '← 上一句');
  const next = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary' }, '下一句 →');
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '重來');
  const end = h('div', { 'aria-live': 'polite' });
  prev.addEventListener('click', () => go(cur - 1));
  next.addEventListener('click', () => go(cur + 1));
  reset.addEventListener('click', () => { picks = {}; store.reset(); go(0); });
  el.append(h('div', { class: 'xp' }, h('div', { class: 'xp-top' }, dots, score), card,
    h('div', { class: 'xp-nav' }, prev, h('div', { style: { display: 'flex', gap: '.5rem' } }, reset, next)), end));

  function go(i) {
    cur = Math.min(cards.length - 1, Math.max(0, i));
    render();
    (card.querySelector('.xp-opts button:not([disabled])') || card.querySelector('.xp-later'))?.focus({ preventScroll: true });
  }
  function choose(k) {
    const c = cards[cur];
    if (picks[c.id]) return;
    picks[c.id] = k;
    store.set({ sig, picks });
    render();
    card.querySelector('.xp-later')?.focus({ preventScroll: true });
  }

  function render() {
    dots.replaceChildren(...cards.map((c, i) => {
      const p = picks[c.id];
      const ok = p === c.ans;
      return h('li', {}, h('button', { type: 'button', class: `xp-dot${p ? (ok ? ' is-ok' : ' is-bad') : ''}`, 'aria-current': i === cur ? 'step' : null,
        'aria-label': `第 ${i + 1} 句${p ? (ok ? '（猜對）' : '（猜錯）') : '（還沒猜）'}`, onclick: () => go(i) }, p ? (ok ? '✓' : '✗') : String(i + 1)));
    }));
    const done = cards.filter((c) => picks[c.id]);
    score.textContent = `${asof ? `${asof}。` : ''}猜對 ${done.filter((c) => picks[c.id] === c.ans).length}／${cards.length}`;
    const c = cards[cur];
    const p = picks[c.id];
    card.replaceChildren(...[
      h('div', { class: 'xp-tags' }, h('span', { class: 'xp-date' }, `說這句話的時間：${c.date}`), p && c.kind ? h('span', { class: 'xp-kind' }, c.kind) : null),
      h('p', { class: 'xp-say', html: inlineMd(c.say) }),
      h('p', { class: 'xp-who' }, `——${c.who}`),
      h('div', { class: 'xp-opts', role: 'group', 'aria-label': '後來怎麼了？' }, Object.entries(labels).map(([k, text]) => {
        const b = h('button', { type: 'button', class: 'ac-btn', disabled: !!p, onclick: () => choose(k) }, text);
        if (p) b.dataset.mark = k === c.ans ? 'ok' : k === p ? 'bad' : 'dim';
        return b;
      })),
      p ? h('p', { class: 'xp-later', tabindex: '-1', html: `<strong>${p === c.ans ? '✓ 猜對了' : '✗ 沒猜中'}：${labels[c.ans]}。</strong>${inlineMd(c.later)}` }) : null,
      p && c.months ? h('div', { class: 'xp-gap' }, h('span', {}, `${c.date} → ${c.then}，大約 ${c.months} 個月`),
        h('div', { class: 'xp-bar', 'aria-hidden': 'true' }, h('i', { style: { width: `${Math.min(100, (c.months / FULL) * 100)}%` } }))) : null,
      p && c.quote ? h('p', { class: 'xp-quote' }, '原文：', h('span', { lang: 'en' }, `“${c.quote}”`)) : null,
      p ? h('p', { class: 'xp-src', html: inlineMd(`出處：${c.src}`) }) : null,
    ].filter(Boolean));
    prev.disabled = cur === 0;
    next.disabled = cur === cards.length - 1;
    end.replaceChildren(...(done.length === cards.length && after ? [h('p', { class: 'xp-after', html: inlineMd(after) })] : []));
  }
  render();
}
