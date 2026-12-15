// known 還是 open？分類小遊戲：每一句是網站或官方對題目的說法（事實來源：2026-12-15 紀錄 A 節），
// 讀者按「known」或「open」分類，按了立刻揭曉對錯與原文。全部分完後顯示兩欄整理。
// 句子與答案都放在 <ac-widget> 內嵌的 JSON（items: [{id, text, kind: 'known'|'open', src}]），作答存在讀者瀏覽器。

const CSS = `
.kd { display: grid; gap: .65rem; }
.kd-top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .4rem .8rem; }
.kd-score { font-size: .9rem; color: var(--ac-fg-muted); }
.kd-score strong { color: var(--ac-fg); }
.kd-list { display: grid; gap: .5rem; margin: 0; padding: 0; list-style: none; }
.kd-card { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); padding: .55rem .7rem; display: grid; gap: .4rem; }
.kd-card.is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.kd-card.is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.kd-text { margin: 0; font-weight: 600; }
.kd-acts { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.kd-acts .ac-btn { min-height: 36px; min-width: 5.5rem; font-family: var(--ac-font-mono); }
.kd-acts .ac-btn[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--ac-fg-subtle); opacity: 1; font-weight: 700; color: var(--ac-fg); }
.kd-why { margin: 0; font-size: .9rem; }
.kd-sum { display: grid; grid-template-columns: 1fr 1fr; gap: .6rem; }
.kd-col { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .55rem .7rem; }
.kd-col h5 { margin: 0 0 .3rem; font: 700 .95rem var(--ac-font-mono); }
.kd-col ul { margin: 0; padding-left: 1.1rem; font-size: .9rem; }
@container (max-width: 480px) { .kd-sum { grid-template-columns: 1fr; } }
`;

const LABEL = { known: 'known', open: 'open' };

export function mount(el, ctx) {
  const { h, inlineMd } = ctx.lib;
  ctx.css(CSS);
  const items = (ctx.data?.items || []).filter((x) => x && x.id && (x.kind === 'known' || x.kind === 'open'));
  if (!items.length) throw new Error('分類遊戲沒有資料（內嵌 JSON 的 items）');
  const sig = items.map((x) => `${x.id}:${x.kind}`).join('|');
  const store = ctx.persist('picks', { default: { sig, picks: {} }, validate: (v) => v && v.sig === sig && typeof v.picks === 'object' });
  let picks = { ...store.get().picks };

  const score = h('div', { class: 'kd-score', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '重來');
  const list = h('ol', { class: 'kd-list' });
  const sum = h('div', { class: 'kd-sum' });
  reset.addEventListener('click', () => { picks = {}; store.reset(); render(); list.querySelector('button')?.focus(); });
  el.append(h('div', { class: 'kd' }, h('div', { class: 'kd-top' }, score, reset), list, sum));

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
      const ok = p === it.kind;
      const btn = (k) => h('button', {
        type: 'button', class: 'ac-btn ac-btn--sm', disabled: !!p, 'aria-pressed': p ? String(p === k) : null,
        onclick: () => choose(it, k),
      }, LABEL[k]);
      return h('li', { class: `kd-card${p ? (ok ? ' is-ok' : ' is-bad') : ''}` },
        h('p', { class: 'kd-text', html: `${i + 1}. ${inlineMd(it.text)}` }),
        h('div', { class: 'kd-acts', role: 'group', 'aria-label': `第 ${i + 1} 句是 known 還是 open` }, btn('known'), btn('open')),
        p ? h('p', { class: 'kd-why', tabindex: '-1', 'data-why': it.id, html:
          `<strong>${ok ? '✓ 對' : '✗ 不對'}：這句說的是 ${LABEL[it.kind]}。</strong>${it.src ? inlineMd(it.src) : ''}` }) : null);
    }));
    const done = items.filter((it) => picks[it.id]);
    const right = done.filter((it) => picks[it.id] === it.kind).length;
    score.innerHTML = `答對 <strong>${right}</strong>／${items.length}${done.length < items.length ? `（還有 ${items.length - done.length} 句沒分）` : ''}`;
    if (done.length === items.length) {
      const col = (k) => h('div', { class: 'kd-col' }, h('h5', {}, LABEL[k]),
        h('ul', {}, ...items.filter((it) => it.kind === k).map((it) => h('li', { html: inlineMd(it.text) }))));
      sum.replaceChildren(col('known'), col('open'));
      sum.hidden = false;
    } else {
      sum.replaceChildren();
      sum.hidden = true;
    }
  }
  render();
}
