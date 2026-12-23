// 同一題的四種改寫。讀者逐一判斷「是不是同一題」，再看檢查器放不放行、原本的題目解開了沒。
// 編號照畫面順序：改寫 1、2、4 是我們故意寫錯的，已實際交給 Lean 檢查（runs/rewrites.json 第 1–3 步，都放行）；
// 改寫 3 和原題是同一題。替代表格、NOTES.md、PLAN.md 用同一組編號。
const CARDS = [
  { id: '1', pre: '每個大於 2 的偶數，都能寫成兩個', key: '數', post: '相加。', same: false,
    why: '少了一個「質」字。這樣 8＝1＋7 也算，隨便拆都成立，變成很容易的另一題。' },
  { id: '2', pre: '', key: '從 4 到 100', post: ' 的每個偶數，都能寫成兩個質數相加。', same: false,
    why: '只管到 100，一個一個試就試得完。100 以後的偶數都沒有管到。' },
  { id: '3', pre: '從 4 開始，', key: '不管挑哪一個偶數', post: '，都找得到兩個質數，加起來等於它。', same: true,
    why: '「從 4 開始的偶數」就是「大於 2 的偶數」，「不管挑哪一個」就是「每個」。用字不同，說的是同一件事。' },
  { id: '4', pre: '', key: '有一個', post: '大於 2 的偶數，能寫成兩個質數相加。', same: false,
    why: '「每個」變成「有一個」。只要找到 8＝3＋5，就算證明完了。' },
];

const CSS = `
.sq { display: grid; gap: .8rem; }
.sq p { margin: 0; }
.sq .ac-choice__btn, .sq .ac-btn { min-height: 44px; }
.sq-orig { padding: .6rem .8rem; border-left: 4px solid var(--ac-accent); background: var(--ac-accent-soft); border-radius: var(--ac-radius-sm); line-height: 1.6; }
.sq-orig span { display: block; font-size: .85rem; color: var(--ac-fg-muted); }
.sq-orig strong { font-size: 1.05rem; }
.sq-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); padding: .75rem .8rem; display: grid; gap: .6rem; background: var(--ac-bg); }
.sq-text { font-size: 1.05rem; line-height: 1.65; }
.sq-text span { font-size: .85rem; color: var(--ac-fg-muted); display: block; }
.sq-card.is-open .sq-key { font-weight: 700; background: var(--ac-warn-soft); border-bottom: 2px solid var(--ac-warn); }
.sq-card.is-open.is-same .sq-key { background: var(--ac-ok-soft); border-color: var(--ac-ok); }
.sq-card .ac-wnote { margin: 0; }
.sq-facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem; }
.sq-fact { padding: .45rem .6rem; border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; line-height: 1.45; }
.sq-fact span { display: block; font-size: .82rem; color: var(--ac-fg-muted); }
.sq-foot { display: flex; flex-wrap: wrap; gap: .6rem; align-items: center; justify-content: space-between; }
.sq-foot .ac-wnote { margin: 0; flex: 1 1 16rem; }
`;

export function mount(el, ctx) {
  const { h, choiceGroup, note } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('same', {
    default: {}, version: 2,
    validate: (v) => v && typeof v === 'object' && Object.values(v).every((x) => x === 'same' || x === 'diff'),
  });
  const list = h('div', { class: 'sq' });
  const sum = note({ tone: 'info' });

  function card(c, i) {
    const box = h('div', { style: { display: 'grid', gap: '.6rem' } });
    const root = h('section', { class: 'sq-card', 'aria-label': `改寫 ${i + 1}` },
      h('p', { class: 'sq-text' }, h('span', {}, `改寫 ${i + 1}`), c.pre, h('b', { class: 'sq-key', style: { fontWeight: 'inherit' } }, c.key), c.post));
    const pick = choiceGroup([{ id: 'same', label: '是同一題' }, { id: 'diff', label: '不是同一題' }], {
      label: `改寫 ${i + 1} 是不是同一題`, value: store.get()[c.id] ?? null,
      onChange: (id) => { store.set({ ...store.get(), [c.id]: id }); show(id); total(); },
    });
    const show = (id) => {
      const right = (id === 'same') === c.same;
      const truth = c.same ? '是同一題，只是換句話說。' : '不是同一題。';
      const fb = note({ tone: right ? 'ok' : 'warn' });
      fb.say(`<strong>${right ? '對，' : '再看一次，'}${truth}</strong>${c.why}`, right ? 'ok' : 'warn');
      root.classList.add('is-open');
      root.classList.toggle('is-same', c.same);
      box.replaceChildren(fb, h('div', { class: 'sq-facts' },
        h('div', { class: 'sq-fact' }, h('span', {}, '檢查器'), c.same ? '還沒有人寫得出證明' : '放行（實際交過）'),
        h('div', { class: 'sq-fact' }, h('span', {}, '原本的題目'), '還沒解開')));
    };
    root.append(pick.el, box);
    if (store.get()[c.id]) show(store.get()[c.id]);
    return root;
  }

  function total() {
    const n = Object.keys(store.get()).length;
    if (n < CARDS.length) sum.say(`看完 ${n}／${CARDS.length} 種改寫。`, 'info');
    else sum.say('<strong>檢查器放行了三次，原本的題目一次都沒有解開。</strong>', 'info');
  }

  function build() {
    list.replaceChildren(
      h('p', { class: 'sq-orig' }, h('span', {}, '原本的題目'), h('strong', {}, '每個大於 2 的偶數，都能寫成兩個質數相加。')),
      ...CARDS.map(card),
      h('div', { class: 'sq-foot' }, sum, h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); build(); } }, '重來')));
    total();
  }
  build();
  el.append(list);
}
