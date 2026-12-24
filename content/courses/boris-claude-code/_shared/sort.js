// 一件一件分（第 1、2、5 單元共用）：畫面一次出一件事，讀者選它該放哪一籃，選完看理由。
// 第一次選錯先給提示、可以再選；只有兩籃時直接說明，前面先放該想的問題。全部分完列出每一件的歸類與理由。
// 資料在各單元 unit.md 的內嵌 JSON：
// { "key": "同一單元有兩個時分開存（選填）", "ask": "問句", "buckets": [{ "id", "name", "sub" }],
//   "cards": [{ "t": "事情", "a": "正解籃子 id", "why": "理由", "no": { "籃子 id": "選錯時的提示（選填）" } }], "end": "結語" }
// 改 JSON 時，<ac-widget> 裡的替代表格要一起改。

const CSS = `
.bs { display: grid; gap: .8rem; line-height: 1.6; }
.bs p { margin: 0; }
.bs-top { display: flex; justify-content: space-between; gap: .6rem; font-size: .88rem; color: var(--ac-fg-muted); }
.bs-card { padding: .85rem 1rem; border: 1px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); font-size: 1.05rem; font-weight: 700; }
.bs-card:focus { outline: none; }
.bs-btns { display: grid; gap: .5rem; }
.bs-b { display: grid; gap: .1rem; align-content: center; min-height: 56px; padding: .5rem .75rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg-elev); color: var(--ac-fg); font: inherit; line-height: 1.4; text-align: left; cursor: pointer; }
.bs-b span { font-size: .85rem; color: var(--ac-fg-muted); }
@media (hover: hover) { .bs-b:not(:disabled):hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); } }
.bs-b:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.bs-b:disabled { cursor: default; }
.bs-b[data-s="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.bs-b[data-s="no"] { border-style: dashed; opacity: .7; }
.bs-fb { padding: .6rem .8rem; border-left: 4px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.bs-fb[data-tone="ok"] { border-left-color: var(--ac-ok); }
.bs-fb[data-tone="warn"] { border-left-color: var(--ac-warn); }
.bs-end { display: grid; gap: .7rem; }
.bs-end:focus { outline: none; }
.bs-end h4 { margin: 0; font-size: 1.05rem; }
.bs-group { display: grid; gap: .3rem; padding: .65rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.bs-group ul { display: grid; gap: .35rem; margin: 0; padding-left: 1.2rem; }
.bs-group small { display: block; color: var(--ac-fg-muted); font-size: .88rem; }
.bs-foot { display: flex; flex-wrap: wrap; gap: .5rem; }
.bs .ac-btn { min-height: 44px; }
@container (min-width: 560px) { .bs-btns { grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); grid-auto-flow: column; } }
`;

export function mount(el, ctx) {
  const { h } = ctx.lib;
  const d = ctx.data;
  if (!d?.cards?.length || !d?.buckets?.length) throw new Error('分類互動沒有資料（內嵌 JSON 的 buckets、cards）');
  ctx.css(CSS);
  const n = d.cards.length;
  const nameOf = Object.fromEntries(d.buckets.map((b) => [b.id, b.name]));

  // log：依序記每一件是不是第一次就放對（true／false）；長度＝已經分完幾件
  const sig = d.cards.map((c) => `${c.a}:${c.t.length}`).join('|');
  const store = ctx.persist(d.key || 'sort', {
    default: { sig, log: [] },
    validate: (v) => v?.sig === sig && Array.isArray(v.log) && v.log.length <= n && v.log.every((x) => typeof x === 'boolean'),
    version: 1,
  });
  let at = store.get().log.length;    // 現在看的是第幾件；等於 n 時顯示結果
  let wrong = [];                     // 這一件已經選錯的籃子
  const root = h('div', { class: 'bs' });
  el.append(root);

  function choose(id) {
    const c = d.cards[at];
    const right = id === c.a;
    if (!right) wrong.push(id);
    if (right || d.buckets.length - wrong.length < 2) {
      const s = store.get();
      store.set({ ...s, log: [...s.log, wrong.length === 0] });
    }
    draw('answer');
  }

  function draw(focus) {
    root.replaceChildren(...(at >= n ? result() : question()));
    const t = focus === 'card' ? root.querySelector('.bs-card, .bs-end') : focus === 'answer' ? root.querySelector('.bs-next, .bs-b:not(:disabled)') : null;
    t?.focus({ preventScroll: true });
  }

  function question() {
    const c = d.cards[at];
    const solved = store.get().log.length > at;
    const btns = d.buckets.map((b) => h('button', {
      type: 'button', class: 'bs-b', disabled: solved || wrong.includes(b.id),
      'data-s': solved && b.id === c.a ? 'ok' : wrong.includes(b.id) ? 'no' : '', onclick: () => choose(b.id),
    }, h('strong', {}, b.name), b.sub && h('span', {}, b.sub)));
    const last = wrong.at(-1);
    let fb = null;
    if (solved) fb = h('div', { class: 'bs-fb', 'data-tone': 'ok' }, h('p', {}, h('b', {}, wrong.length ? `建議放「${nameOf[c.a]}」。` : '對。'), d.buckets.length === 2 && last ? c.no?.[last] : '', c.why));
    else if (last) fb = h('div', { class: 'bs-fb', 'data-tone': 'warn' }, h('p', {}, h('b', {}, '再想一下。'), c.no?.[last] || '看看另外幾個，哪一個更合？'));
    const next = solved && h('button', { type: 'button', class: 'ac-btn ac-btn--primary bs-next', onclick: () => { at += 1; wrong = []; draw('card'); } }, at + 1 < n ? '下一件' : '看整理');
    return [
      h('div', { class: 'bs-top' }, h('span', {}, d.ask), h('span', {}, `第 ${at + 1}／${n} 件`)),
      h('p', { class: 'bs-card', tabindex: '-1' }, c.t),
      h('div', { class: 'bs-btns', role: 'group', 'aria-label': d.ask }, btns),
      h('div', { 'aria-live': 'polite' }, fb),
      next && h('div', { class: 'bs-foot' }, next),
    ].filter(Boolean);
  }

  function result() {
    const first = store.get().log.filter(Boolean).length;
    return [h('div', { class: 'bs-end', tabindex: '-1' },
      h('h4', {}, `${n} 件都分完了，${first} 件第一次就放對。`),
      d.buckets.map((b) => {
        const mine = d.cards.filter((c) => c.a === b.id);
        return mine.length ? h('div', { class: 'bs-group' }, h('b', {}, b.name), h('ul', {}, mine.map((c) => h('li', {}, c.t, h('small', {}, c.why))))) : null;
      }).filter(Boolean),
      d.end && h('p', {}, d.end),
      h('div', { class: 'bs-foot' }, h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); at = 0; wrong = []; draw('card'); } }, '重來')))];
  }

  draw();
}
