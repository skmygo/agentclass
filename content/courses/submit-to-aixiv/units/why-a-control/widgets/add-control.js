const BIG = 47.9;
const SAME = 42.3;
const LIMIT = 5;
const GUESS = [
  { id: 'yes', label: '放大帶來很多新狀況' },
  { id: 'unsure', label: '還看不出來，要跟別的比' },
];

const CSS = `
.ad { display: grid; gap: .85rem; line-height: 1.65; }
.ad p { margin: 0; }
.ad-bar { display: grid; gap: .25rem; font-size: .95rem; }
.ad-bar[hidden], .ad-more[hidden] { display: none; }
.ad-bar span { display: flex; justify-content: space-between; gap: .6rem; }
.ad-bar b { font-variant-numeric: tabular-nums; white-space: nowrap; }
.ad-track { position: relative; height: 24px; border: 1px solid var(--ac-border-strong); border-radius: 4px; background: var(--ac-bg-elev); overflow: hidden; }
.ad-track i { position: absolute; inset: 0 auto 0 0; background: var(--ac-accent); }
.ad-track[data-kind="same"] i { background: var(--ac-border-strong); }
.ad-track u { position: absolute; top: 0; bottom: 0; width: 3px; background: var(--ac-mark); }
.ad-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .45rem; }
.ad .ac-btn { min-height: 44px; white-space: normal; text-align: center; justify-content: center; }
.ad-two .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.ad-more { display: grid; gap: .85rem; }
.ad-say { padding: .7rem .85rem; border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.ad small { font-size: .85rem; color: var(--ac-fg-muted); }
.ad-foot { display: flex; justify-content: flex-end; }
`;

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('control', { default: { pick: null }, validate: (v) => v && (v.pick === null || GUESS.some((g) => g.id === v.pick)), version: 1 });
  const bar = (name, value, kind) => h('div', { class: 'ad-bar' },
    h('span', {}, name, h('b', {}, `${value}%`)),
    h('div', { class: 'ad-track', 'data-kind': kind, 'aria-hidden': 'true' }, h('i', { style: { width: `${value / 0.6}%` } }), h('u', { style: { left: `${LIMIT / 0.6}%` } })));
  const btns = GUESS.map((g) => ({ g, b: h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.set({ pick: g.id }); render(); } }, g.label) }));
  const lead = h('p', {});
  const more = h('div', { class: 'ad-more', hidden: true },
    lead,
    bar('不放大，只換一批隨機的：沒見過的狀況', SAME, 'same'),
    h('p', { class: 'ad-say', role: 'status' }, '什麼都沒放大，也有 42.3% 沒見過。所以 47.9% 裡的大部分，跟放大無關。真正要看的是兩條相減的差距：5.54（用四捨五入前的數字算），只比門檻的 5 高一點點。'));
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); render(); } }, '重來');

  el.append(h('div', { class: 'ad' },
    h('p', {}, '標準寫的是：放大之後，沒見過的狀況', h('strong', {}, '超過 5% 就要做 Lean'), '。結果是這樣：'),
    bar('放大：機器和意外從各 2 變成各 3', BIG, 'big'),
    h('small', {}, '直線是 5% 的門檻。兩種各跑 2,000 次。'),
    h('p', {}, h('strong', {}, '只看這一條，你會怎麼說？')),
    h('div', { class: 'ad-two', role: 'group', 'aria-label': '只看這一條，你會怎麼說' }, btns.map((x) => x.b)),
    more, h('div', { class: 'ad-foot' }, reset)));

  function render() {
    const { pick } = store.get();
    btns.forEach(({ g, b }) => b.setAttribute('aria-pressed', String(g.id === pick)));
    more.hidden = !pick;
    reset.disabled = !pick;
    lead.replaceChildren(pick === 'unsure'
      ? '對，少了可以比的東西。把「什麼都沒放大」的那一批也放上來：'
      : '看起來很像。但先把「什麼都沒放大」的那一批也放上來：');
  }

  render();
}
