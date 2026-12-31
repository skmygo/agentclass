// 我現在最該先做哪一則：讀者選自己現在的處境，畫面指出對應第幾則、為什麼，和一段可以貼上的話。
// 處境與可貼的話是課程編的；則數與單元連結照 unit.md 的「十二則，一張表」。
// 改內容時，unit.md 裡 <ac-widget> 的替代表格要一起改。

const ITEMS = [
  { id: 'trust', label: '它說做好了，我不敢信', no: 4, title: '給它檢查自己的方法', href: '../auto-verify/', why: '你缺的是證據。先讓它真的做一次給你看。', say: '請真的走一次〔你在意的流程〕，把每一步的畫面或結果給我看。' },
  { id: 'stop', label: '它一直停下來問我', no: 3, title: '用自動核准，先講好界線', href: '../auto-verify/', why: '你缺的是一條講清楚的界線。講好了，它才能自己往下做。', say: '這件事你自己往下做。這幾件先不要做，等我說可以：〔更新正式網站、刪資料、寄信〕。' },
  { id: 'off', label: '做出來的不是我要的', no: 7, title: '把工具裡的資料給它看', href: '../tools-principles/', why: '多半是它少知道一件事。先問出是哪一件，再決定要貼給它、接工具，還是寫成原則。', say: '回頭看剛才這件事。你當時還需要知道什麼，才能做得更好？' },
  { id: 'again', label: '每星期都在交代同一件事', no: 5, title: '固定的事交給排程', href: '../schedule-goals/', why: '記得去做，也是一種工作。先做好一次，再交給時間表。', say: '剛才這件事做得很好，請設成每週一早上做一次。先把完整的交代寫給我看，我說可以再設定。' },
  { id: 'lost', label: '我看不懂它做了什麼', no: 11, title: '請它做頁面講到你懂', href: '#', why: '看不懂，就沒辦法決定下一步。先請它講給你聽。', say: '請用一張圖和五句話，說明〔這個東西〕怎麼運作。我沒寫過程式。' },
];

const CSS = `
.fs { display: grid; gap: .9rem; line-height: 1.6; }
.fs p { margin: 0; }
.fs-lab { font-size: .9rem; font-weight: 600; color: var(--ac-fg-muted); }
.fs .ac-choice__btn { min-height: 44px; }
.fs-out { display: grid; gap: .6rem; padding: .85rem 1rem; border: 1px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.fs-out b { font-size: 1.05rem; }
.fs-say { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .6rem; align-items: start; padding: .6rem .8rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.fs-hint { color: var(--ac-fg-muted); }
`;

export function mount(el, ctx) {
  const { h, choiceGroup, copyButton } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('first', { default: { id: null }, validate: (v) => v?.id === null || ITEMS.some((x) => x.id === v?.id), version: 1 });
  const out = h('div', { 'aria-live': 'polite' });
  const pick = choiceGroup(ITEMS.map((x) => ({ id: x.id, label: x.label })), { label: '你現在最常碰到哪一個？', value: store.get().id, onChange: (id) => { store.set({ id }); render(); } });
  el.append(h('div', { class: 'fs' }, h('p', { class: 'fs-lab' }, '你現在最常碰到哪一個？'), pick.el, out));

  function render() {
    const x = ITEMS.find((i) => i.id === store.get().id);
    if (!x) { out.replaceChildren(h('p', { class: 'fs-hint' }, '選一個，看看從哪一則開始。')); return; }
    out.replaceChildren(h('div', { class: 'fs-out' },
      h('p', {}, h('b', {}, `先做第 ${x.no} 則：${x.title}`)),
      h('p', {}, x.why),
      h('div', { class: 'fs-say' }, h('span', {}, x.say), copyButton(() => x.say, { label: '複製這段話', text: true })),
      h('p', {}, x.href === '#' ? '做法就在這個單元的前半。' : h('a', { href: x.href }, '回到那個單元看做法'))));
  }
  render();
}
