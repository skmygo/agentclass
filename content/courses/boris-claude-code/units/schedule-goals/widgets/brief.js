// 沒人在旁邊時，它得自己猜什麼？讀者替「每週一早上檢查借書網站」這份交代勾選要寫進去的句子，
// 右邊即時組出整段話，並列出沒寫的部分、Claude 得自己決定的事。
// 另有一句「規定步驟」：勾了會提醒步驟和目標的差別（第 6 則：說要什麼，不規定怎麼做）。
// 情境是課程編的。改句子時，unit.md 裡 <ac-widget> 的替代表格要一起改。

const BASE = '每週一早上，檢查借書網站有沒有壞掉的地方。';
const PARTS = [
  { id: 'goal', name: '要的結果', t: '我要的是：讀者用手機，從找書到預約成功都不會卡住。', gap: '哪些地方算「壞掉」。它可能花很多時間在你不在意的角落。' },
  { id: 'src', name: '去哪裡找', t: '先看這星期的錯誤紀錄和讀者來信。', gap: '從哪裡找起。它不知道你手上有錯誤紀錄和讀者來信。' },
  { id: 'deep', name: '做到什麼程度', t: '找出真正的原因再修，找到幾個就修幾個。', gap: '修到哪裡算完：修一個就停，還是全部修完。' },
  { id: 'keep', name: '不能碰的', t: '讀者資料不要動；要改借書規則，先問我。', gap: '哪些事要先問你。你不在旁邊，它只能照自己的判斷。' },
  { id: 'out', name: '結果放哪裡', t: '修好的放成一份等我看的 PR，附上修好前後的畫面；沒有問題也回報一句。', gap: '做完怎麼告訴你。沒收到消息，你分不出是沒問題，還是根本沒跑。' },
];
const STEP = { id: 'step', name: '規定每一步', t: '先開首頁，再按搜尋，再按第一本書，再按預約，最後截圖。' };
const IDS = [...PARTS.map((p) => p.id), STEP.id];

const CSS = `
.br { display: grid; gap: .9rem; line-height: 1.6; }
.br p { margin: 0; }
.br-set { display: grid; gap: .45rem; min-width: 0; margin: 0; padding: 0; border: 0; }
.br-set legend { padding: 0; margin-bottom: .35rem; font-size: .9rem; font-weight: 600; color: var(--ac-fg-muted); }
.br-item { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: .6rem; align-items: start; min-height: 44px; padding: .5rem .7rem;
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); cursor: pointer; }
.br-item input { width: 1.15rem; height: 1.15rem; margin: .25rem 0 0; accent-color: var(--ac-accent); cursor: pointer; }
.br-item input:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.br-item.is-on { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.br-item small { display: block; font-size: .9rem; color: var(--ac-fg-muted); }
.br-item.is-on small { color: var(--ac-fg); }
.br-box { display: grid; gap: .45rem; padding: .7rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.br-head { display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
.br-text { white-space: pre-wrap; overflow-wrap: anywhere; }
.br-gap { border-left: 4px solid var(--ac-warn); }
.br-gap[data-tone="ok"] { border-left-color: var(--ac-ok); }
.br-gap ul { display: grid; gap: .3rem; margin: 0; padding-left: 1.2rem; }
.br-step { padding: .5rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-warn-soft); }
.br .ac-btn { min-height: 44px; }
`;

export function mount(el, ctx) {
  const { h, copyButton } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('brief', {
    default: { on: [] },
    validate: (v) => Array.isArray(v?.on) && v.on.every((x) => IDS.includes(x)),
    version: 1,
  });
  const has = (id) => store.get().on.includes(id);
  const prompt = () => [BASE, ...PARTS.filter((p) => has(p.id)).map((p) => p.t), has(STEP.id) && STEP.t].filter(Boolean).join('\n');

  const rows = [...PARTS, STEP].map((p) => {
    const box = h('input', { type: 'checkbox', value: p.id });
    box.addEventListener('change', () => {
      const rest = store.get().on.filter((x) => x !== p.id);
      store.set({ on: box.checked ? [...rest, p.id] : rest });
      render();
    });
    return { p, box, lab: h('label', { class: 'br-item' }, box, h('span', {}, h('b', {}, p.name), h('small', {}, p.t))) };
  });
  const text = h('p', { class: 'br-text' });
  const gap = h('div', { class: 'br-box br-gap', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn' }, '重來');
  reset.addEventListener('click', () => { store.reset(); render(); rows[0].box.focus({ preventScroll: true }); });

  el.append(h('div', { class: 'br' },
    h('fieldset', { class: 'br-set' }, h('legend', {}, '原本只有一句：「' + BASE + '」要加上哪幾句？'), rows.map((r) => r.lab)),
    h('div', { class: 'br-box' }, h('div', { class: 'br-head' }, h('b', {}, '現在的交代'), copyButton(prompt, { label: '複製這段話', text: true })), text),
    gap,
    h('div', {}, reset)));

  function render() {
    for (const r of rows) {
      r.box.checked = has(r.p.id);
      r.lab.classList.toggle('is-on', has(r.p.id));
    }
    text.textContent = prompt();
    const miss = PARTS.filter((p) => !has(p.id));
    gap.dataset.tone = miss.length ? 'warn' : 'ok';
    gap.replaceChildren(...[
      h('b', {}, miss.length ? `星期一早上你不在旁邊，這 ${miss.length} 件事它得自己決定：` : '該知道的都有了，它不用猜。'),
      miss.length ? h('ul', {}, miss.map((p) => h('li', {}, p.gap))) : h('p', {}, '五句話，沒有一句在教它怎麼做，都是只有你知道的事。'),
      has(STEP.id) && h('p', { class: 'br-step' }, '「規定每一步」可以拿掉：網站換了樣子，步驟就對不上了；而且它只會走這一條路，別條路壞了不會發現。要的結果寫清楚，怎麼走讓它決定。'),
    ].filter(Boolean));
    reset.disabled = !store.get().on.length;
  }
  render();
}
