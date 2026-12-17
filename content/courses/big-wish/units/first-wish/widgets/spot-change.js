// 它多寫了什麼：同一段學生文字，先從「只說一句」的回覆裡找出 AI 改掉意思的地方，再看補了三句之後的回覆。
// 兩份回覆都是真的（六次的原文在 assets/writing-runs.txt），這裡只切段、不改字。
// 這是全課的第一個互動，讀者還沒看過課文：第一個畫面要看得到題目和第一段可以按的字。
// 所以寬的畫面把學生原文放在左邊，窄的畫面先收起來，按一下才展開。資料在 unit.md 的內嵌 JSON：
// { "source": "學生原文", "small": { "wish": [句], "rows": [{ "t": "回覆的一段", "from": "對應的原文", "hit": "改了什麼（有這一項就是要找的）", "mark": "標出來的字", "br": true（後面換段） }], "notes": [] },
//   "big": { "wish": [句], "text": "回覆", "marks": [標出來的字], "table": [[原句, 改成]], "notes": [] }, "tally": { "head": [], "rows": [[]] }, "end": "結論" }

const CSS = `
.sc { display: grid; gap: .65rem; }
.sc p { margin: 0; }
.sc-kick { font-size: .88rem; color: var(--ac-fg-muted); line-height: 1.6; }
.sc .sc-src { padding: 0 0 0 .7rem; border-left: 3px solid var(--ac-border-strong); color: var(--ac-fg); font-size: .97rem; line-height: 1.6; }
.sc-hunt, .sc-task, .sc-from { display: grid; gap: .65rem; align-content: start; min-width: 0; }
.sc-from:not([data-open]) .sc-orig { display: none; }
.sc-orig { display: grid; gap: .35rem; }
.sc .sc-peek { justify-self: start; scroll-margin: 5rem 0 1rem; }
.sc-q { font-size: 1.1rem; font-weight: 700; line-height: 1.5; color: var(--ac-fg); }
.sc-rows { display: grid; gap: .35rem; }
.sc-row { display: grid; gap: .15rem; width: 100%; min-height: 44px; align-content: center; padding: .45rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .97rem; line-height: 1.55; text-align: left; cursor: pointer; }
@media (hover: hover) { .sc-row:not([data-s]):hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); } }
.sc-row:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.sc-row small { font-size: .88rem; line-height: 1.55; color: var(--ac-fg-muted); }
.sc-row[data-s="no"] { border-style: dashed; }
.sc-row[data-s="hit"] { border-color: var(--ac-warn); background: var(--ac-warn-soft); }
.sc-row[data-s="hit"] small { color: var(--ac-fg); }
.sc-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.sc .ac-btn, .sc .ac-choice__btn { min-height: 44px; }
.sc h4 { margin: 0; font-size: 1.1rem; line-height: 1.5; color: var(--ac-fg); scroll-margin: 5rem 0 1rem; }
.sc h4:focus { outline: none; }
.sc-panes { display: grid; gap: 1rem; }
.sc-pane { display: grid; gap: .5rem; align-content: start; min-width: 0; }
.sc-panes[data-show="small"] > [data-p="big"], .sc-panes[data-show="big"] > [data-p="small"] { display: none; }
.sc-name { display: none; font-weight: 700; color: var(--ac-fg); }
@container (min-width: 640px) {
  .sc-hunt { grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: 1.2rem; }
  .sc .sc-from .sc-orig { display: grid; }
  .sc .sc-peek { display: none; }
  .sc-panes { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sc .sc-panes > .sc-pane { display: grid; }
  .sc .sc-pick { display: none; }
  .sc .sc-name { display: block; }
}
.sc-me, .sc-ai { padding: .6rem .8rem; border-radius: 14px; font-size: .97rem; line-height: 1.7; color: var(--ac-fg); overflow-wrap: anywhere; }
.sc-me { margin-left: 1.5rem !important; border-bottom-right-radius: 4px; background: var(--ac-accent-soft); }
.sc-me span { display: block; }
.sc-ai { display: grid; gap: .4rem; margin-right: 1.5rem; border-bottom-left-radius: 4px; border: 1px solid var(--ac-border-strong); background: var(--ac-bg); }
.sc mark { padding: 0 .15em; border-radius: 3px; background: var(--ac-warn-soft); color: inherit; font-weight: 700; box-shadow: inset 0 -2px 0 var(--ac-warn); }
.sc [data-p="big"] mark { background: var(--ac-ok-soft); box-shadow: inset 0 -2px 0 var(--ac-ok); }
.sc ul.sc-notes { display: grid; gap: .3rem; margin: 0; padding-left: 1.2rem; line-height: 1.65; }
.sc ul.sc-notes li { margin: 0; }
.sc table { width: 100%; margin: 0; border-collapse: collapse; font-size: .9rem; line-height: 1.5; display: table; }
.sc th, .sc td { padding: .35rem .5rem; border: 1px solid var(--ac-border); text-align: left; vertical-align: top; white-space: normal; min-width: 0; }
.sc-tally td + td, .sc-tally th + th { width: 5.2rem; text-align: center; }
.sc caption { caption-side: top; padding: 0 0 .3rem; font-size: .88rem; color: var(--ac-fg-muted); text-align: left; }
`;

const quoted = (t) => '「' + t + '」';
const AGAIN = '補三句，再問一次';

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  const D = ctx.data;
  if (!D?.small?.rows?.length) throw new Error('缺少對照資料（內嵌 JSON）');
  ctx.css(CSS);
  const rows = D.small.rows;
  const hits = rows.flatMap((r, i) => (r.hit ? [i] : []));
  const store = ctx.persist('spot', {
    default: { seen: [], done: false, show: 'big' },
    validate: (v) => Array.isArray(v?.seen) && v.seen.every((i) => i in rows) && typeof v.done === 'boolean' && ['small', 'big'].includes(v.show),
  });
  const root = h('div', { class: 'sc' });
  const live = h('p', { class: 'ac-sr-only', role: 'status' });
  el.append(root, live);

  // 把一段字裡要標的部分包成 <mark>，字本身不動
  const marked = (t, marks) => marks.reduce((list, m) => list.flatMap((x) => {
    if (typeof x !== 'string' || !x.includes(m)) return [x];
    const at = x.indexOf(m);
    return [x.slice(0, at), h('mark', {}, m), x.slice(at + m.length)];
  }), [t]).filter((x) => x !== '');
  const table = (cls, cap, head, body) => h('table', { class: cls }, cap ? h('caption', {}, cap) : null,
    h('thead', {}, h('tr', {}, head.map((t) => h('th', { scope: 'col' }, t)))), h('tbody', {}, body.map((r) => h('tr', {}, r.map((t) => h('td', {}, t))))));

  function hunt() {
    const { seen } = store.get();
    const left = () => hits.filter((i) => !store.get().seen.includes(i)).length;
    const count = h('p', { class: 'sc-kick' });
    const tell = () => { count.textContent = `找到 ${hits.length - left()}／${hits.length} 處`; };
    const finish = () => { store.set({ ...store.get(), done: true }); render(true); };
    const next = h('button', { type: 'button', class: 'ac-btn', onclick: finish }, left() ? '直接看答案' : AGAIN);
    const list = rows.map((r, i) => {
      const b = h('button', { type: 'button', class: 'sc-row', onclick: () => {
        if (store.get().seen.includes(i)) return;
        store.set({ ...store.get(), seen: [...store.get().seen, i] });
        open(b, r);
        tell();
        live.textContent = b.querySelector('small').textContent;
        if (!left()) { next.textContent = AGAIN; next.classList.add('ac-btn--primary'); }
      } }, h('span', {}, r.t));
      if (seen.includes(i)) open(b, r);
      return b;
    });
    if (!left()) next.classList.add('ac-btn--primary');
    tell();
    // 學生原文：窄的畫面用按鈕展開或收起，寬的畫面一直都在（由 CSS 決定）
    const from = h('div', { class: 'sc-from' });
    const peek = h('button', { type: 'button', class: 'ac-btn sc-peek', 'aria-expanded': 'false', onclick: () => {
      const open = from.toggleAttribute('data-open');
      peek.setAttribute('aria-expanded', String(open));
      peek.textContent = open ? '收起學生寫的' : '先看學生寫的';
      if (open) peek.scrollIntoView({ block: 'start', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });   // 捲上去，原文和 AI 的版本才能放在同一個畫面對照
    } }, '先看學生寫的');
    from.append(peek, h('div', { class: 'sc-orig' }, h('p', { class: 'sc-kick' }, '學生寫的（這段是我們編的）'), h('p', { class: 'sc-src' }, D.source)));
    root.replaceChildren(h('div', { class: 'sc-hunt' }, from, h('div', { class: 'sc-task' },
      h('p', { class: 'sc-kick' }, 'AI 交回來的：'),
      h('p', { class: 'sc-q' }, `有 ${hits.length} 處，學生沒這樣說過。找到就按它。`),
      h('p', { class: 'sc-kick' }, '按一句，就會看到學生原本怎麼寫。'),
      h('div', { class: 'sc-rows' }, list),
      h('div', { class: 'sc-foot' }, count, next))));
  }
  function open(b, r) {
    b.dataset.s = r.hit ? 'hit' : 'no';
    b.append(h('small', {}, r.hit ? `找到了。${r.hit}` : `意思沒變。原文：${quoted(r.from)}`));
  }

  function compare(moved) {
    const title = h('h4', { tabindex: '-1' }, '同一段字，補了三句再問一次');
    const panes = h('div', { class: 'sc-panes', 'data-show': store.get().show });
    const pick = choiceGroup([{ id: 'small', label: '只說一句' }, { id: 'big', label: '補了三句' }], {
      label: '看哪一份回覆', variant: 'seg', value: store.get().show, onChange: (show) => { store.set({ ...store.get(), show }); panes.dataset.show = show; },
    });
    const me = (wish) => h('p', { class: 'sc-me' }, wish.map((t) => h('span', {}, t)));
    const notes = (list) => h('ul', { class: 'sc-notes' }, list.map((t) => h('li', {}, t)));
    const paras = rows.reduce((a, r) => { a.at(-1).push(r); if (r.br) a.push([]); return a; }, [[]]);
    panes.append(
      h('div', { class: 'sc-pane', 'data-p': 'small' }, h('p', { class: 'sc-name' }, '只說一句'), me(D.small.wish),
        h('div', { class: 'sc-ai' }, paras.map((p) => h('p', {}, p.flatMap((r) => marked(r.t, r.mark ? [r.mark] : []))))), notes(D.small.notes)),
      h('div', { class: 'sc-pane', 'data-p': 'big' }, h('p', { class: 'sc-name' }, '補了三句'), me(D.big.wish),
        h('div', { class: 'sc-ai' }, h('p', {}, marked(D.big.text, D.big.marks)),
          table('', '它附的對照表（截錄）', ['我的原句', '改成的句子'], [...D.big.table, ['…', '…']])), notes(D.big.notes)));
    root.replaceChildren(title, h('div', { class: 'sc-pick' }, pick.el), panes,
      table('sc-tally', '各跑 3 次，發生幾次', D.tally.head, D.tally.rows), h('p', {}, D.end),
      h('div', {}, h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); render(true); } }, '重來，再找一次')));
    if (moved) { title.focus({ preventScroll: true }); title.scrollIntoView({ block: 'start' }); }
  }

  function render(moved = false) {
    if (store.get().done) { compare(moved); return; }
    hunt();
    if (moved) { root.querySelector('.sc-row').focus({ preventScroll: true }); root.scrollIntoView({ block: 'nearest' }); }
  }
  render();
}
