// 防線總圖（全課共用）：外面的人與內容 → 進出的檢查與規矩 → AI（在隔開的房間裡）→ 不會被說服的固定規則 → 看是誰開口 → 公司的資料與系統；
// 旁邊一直都在的：人點頭、留下紀錄、看數字、支出上限。
// 每個單元用 data-unit="1"～"6" 指定自己是第幾單元：自己那一塊點亮，前面單元的標「已補上」，後面的標「第 n 單元」。
// 圖上一律用白話（不寫「沙盒」「過濾器」這類詞）；點一塊看一句說明。
// 各單元的 widgets/layers.js 只寫一行轉出：export { mount } from '../../_shared/layers.js';
// 改這裡的說明時，各單元 <ac-widget> 裡的替代文字（沒有 JS 時顯示）要一起看過。

const MAIN = [
  { id: 'outside', label: '外面的人與內容', sub: '客人、來信、網頁',
    text: 'AI 會讀到的東西，很多不是你寫的：客人打來的字、寄來的信、貼上的網頁。裡面可能有人故意寫給 AI 看的話。' },
  { id: 'check', unit: 2, label: '進出的檢查', sub: '和事先寫好的規矩',
    text: 'AI 讀到東西之前、回答送出之前，各檢查一次；再事先寫好它該守的規矩。擋得掉大部分，但這是跟 AI「說好」，不是上鎖。' },
  { id: 'room', unit: 3, label: 'AI', sub: '在隔開的房間裡做事',
    text: 'AI 在一個隔開的地方做事，弄壞了丟掉重來；真正的鑰匙不放在房間裡，留在門口，由門口的管理員代為開門。' },
  { id: 'rules', unit: 1, label: '固定規則', sub: '不會被說服',
    text: '該不該放行，由 AI 以外的程式照固定規則決定：身分對不對、金額在不在範圍內。AI 說得再好聽，這道門也不會因此打開。' },
  { id: 'perm', unit: 4, label: '看是誰開口', sub: '替誰做事，就看誰的',
    text: 'AI 替誰做事，就只看得到那個人本來能看的，再扣掉它這份工作用不到的。不是靠 AI 自己判斷能不能說。' },
  { id: 'data', label: '公司的資料與系統', sub: '訂單、客人資料、付款',
    text: '真正要保護的東西在這裡。前面每一層，都是為了讓 AI 就算被騙，碰到這裡時也只會是小事。' },
];
const SIDE = [
  { id: 'approve', unit: 5, label: '人點頭', text: '做了就回不來的事（花大錢、刪除、寄給所有客人），先停下來等人點頭。只問這些，人才看得過來。' },
  { id: 'log', unit: 5, label: '留下紀錄', text: '每一步都記下來：誰要求的、哪個 AI 做的、看了什麼、誰點頭的、改了什麼。出事時查得出來。' },
  { id: 'watch', unit: 6, label: '看數字', text: '平常記下正常長什麼樣，數字不對勁時有人看、有人處理。' },
  { id: 'cap', unit: 6, label: '支出上限', text: '花到某個數字就真的停下來，不只是寄信通知。' },
];
const ALL = [...MAIN, ...SIDE];

const CSS = `
.lm { display: grid; gap: .7rem; line-height: 1.5; }
.lm p { margin: 0; }
.lm-lead { font-weight: 600; }
.lm-main { display: grid; gap: 0; margin: 0; padding: 0; list-style: none; }
.lm-main > li { display: grid; }
.lm-arrow { display: block; text-align: center; color: var(--ac-fg-muted); font-size: .8rem; line-height: 1.15; }
.lm-main > li:first-child > .lm-arrow { display: none; }
.lm-box { display: flex; flex-wrap: wrap; align-items: center; gap: .1rem .6rem; width: 100%; min-height: 44px; padding: .35rem .6rem;
  text-align: left; font: inherit; color: var(--ac-fg); border: 1.5px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg-elev); cursor: pointer; }
.lm-box:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.lm-box b { font-size: .95rem; }
.lm-box small { flex: 1 1 8rem; font-size: .82rem; color: var(--ac-fg-muted); }
.lm-tag { margin-left: auto; padding: 0 .45rem; border-radius: 999px; font-size: .75rem; font-weight: 600; line-height: 1.6; white-space: nowrap; }
.lm-box[data-state="lit"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.lm-box[data-state="lit"] .lm-tag { background: var(--ac-accent); color: var(--ac-accent-fg); }
.lm-box[data-state="done"] { border-color: var(--ac-ok); }
.lm-box[data-state="done"] .lm-tag { background: var(--ac-ok-soft); color: var(--ac-fg); }
.lm-box[data-state="later"] { border-style: dashed; }
.lm-box[data-state="later"] b { color: var(--ac-fg-muted); }
.lm-box[data-state="later"] .lm-tag { border: 1px dashed var(--ac-border-strong); color: var(--ac-fg-muted); }
.lm-box[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--ac-fg) inset; }
.lm-side { display: grid; gap: .4rem; padding: .5rem .6rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.lm-side > p { font-size: .85rem; font-weight: 600; color: var(--ac-fg-muted); }
.lm-side ul { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .4rem; margin: 0; padding: 0; list-style: none; }
.lm-side .lm-box { height: 100%; }
.lm-note { padding: .55rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.lm-note b { margin-right: .3rem; }
.lm-legend { display: flex; flex-wrap: wrap; gap: .3rem .9rem; font-size: .8rem; color: var(--ac-fg-muted); }
.lm-legend span::before { content: ''; display: inline-block; width: .8rem; height: .8rem; margin-right: .3rem; vertical-align: -.1rem; border-radius: 3px; border: 1.5px solid var(--ac-border-strong); }
.lm-legend .is-lit::before { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.lm-legend .is-done::before { border-color: var(--ac-ok); }
.lm-legend .is-later::before { border-style: dashed; }
`;

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const unit = Math.max(1, Math.min(6, parseInt(ctx.props.unit, 10) || 1));
  const stateOf = (b) => (!b.unit ? 'none' : b.unit === unit ? 'lit' : b.unit < unit ? 'done' : 'later');
  const tagOf = (b) => ({ lit: '這個單元', done: '已補上', later: `第 ${b.unit} 單元` })[stateOf(b)];
  const mine = ALL.filter((b) => b.unit === unit);

  const note = h('p', { class: 'lm-note', 'aria-live': 'polite' });
  const buttons = new Map();
  let picked = mine[0].id;

  function box(b) {
    const st = stateOf(b);
    const btn = h('button', { type: 'button', class: 'lm-box', 'data-state': st, 'aria-pressed': 'false' },
      h('b', {}, b.label), b.sub ? h('small', {}, b.sub) : null,
      st !== 'none' ? h('span', { class: 'lm-tag' }, tagOf(b)) : null);
    btn.addEventListener('click', () => { picked = b.id; render(); });
    buttons.set(b.id, btn);
    return btn;
  }

  const main = h('ol', { class: 'lm-main', 'aria-label': '從外面到公司的資料，依序經過的幾層' },
    MAIN.map((b) => h('li', {}, h('span', { class: 'lm-arrow', 'aria-hidden': 'true' }, '↓'), box(b))));

  const side = h('div', { class: 'lm-side' },
    h('p', {}, '旁邊一直都在的'),
    h('ul', {}, SIDE.map((b) => h('li', {}, box(b)))));

  const lead = unit === 6
    ? '六層都補上了。點每一塊，看它擋的是什麼。'
    : `這個單元補上的是：${mine.map((b) => `「${b.label}」`).join('和')}。點每一塊，看它擋的是什麼。`;

  el.append(h('div', { class: 'lm' },
    h('p', { class: 'lm-lead' }, lead),
    main, side, note,
    h('p', { class: 'lm-legend', 'aria-hidden': 'true' },
      h('span', { class: 'is-lit' }, '這個單元'),
      unit > 1 ? h('span', { class: 'is-done' }, '已補上') : null,
      unit < 6 ? h('span', { class: 'is-later' }, '後面的單元') : null)));

  function render() {
    for (const [id, btn] of buttons) btn.setAttribute('aria-pressed', id === picked ? 'true' : 'false');
    const b = ALL.find((x) => x.id === picked);
    note.replaceChildren(h('b', {}, `${b.label}：`), b.text);
  }
  render();
}
