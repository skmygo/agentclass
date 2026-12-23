// 先猜：這兩邊的改動，合併時會自己合起來，還是停下來問人？四組，猜完看結果。
// 四組的結果都用同一份菜單在 git 2.49.1 跑過（見課程 NOTES.md）。
import { PAGE_CSS, page } from '../../_shared/page.js';

const L = {
  open: { t: '每天 8:00 到 18:00' }, ame: { t: '美式', p: '60 元' }, latte: { t: '拿鐵', p: '80 元' }, moc: { t: '摩卡', p: '90 元' }, coco: { t: '熱可可', p: '70 元' },
};
const oat = { t: '燕麥拿鐵', p: '95 元', s: 'new', tag: '新加' };
const CASES = [
  { id: 'far', ans: 'ok',
    main: [L.open, { t: '美式', p: '65 元', s: 'new', tag: '改過' }, L.latte, L.moc, L.coco], side: [L.open, L.ame, L.latte, L.moc, L.coco, oat],
    out: [L.open, { t: '美式', p: '65 元', s: 'new', tag: '來自正式版' }, L.latte, L.moc, L.coco, { ...oat, tag: '來自分支' }],
    why: '兩邊改的是不同地方，兩個改動都收進來就好，不必問人。' },
  { id: 'same', ans: 'ask',
    main: [L.open, L.ame, { t: '拿鐵', p: '85 元', s: 'new', tag: '改過' }, L.moc, L.coco], side: [L.open, L.ame, { t: '拿鐵', p: '90 元', s: 'new', tag: '改過' }, L.moc, L.coco],
    out: [L.open, L.ame, { t: '拿鐵', p: '85？90？', s: 'bad', tag: '等你決定' }, L.moc, L.coco],
    why: '同一個價格，兩種寫法。85 還是 90，檔案裡沒有答案，要有人決定。' },
  { id: 'del', ans: 'ask',
    main: [L.open, L.ame, L.latte, { t: '摩卡', p: '90 元', s: 'gone', tag: '刪掉' }, L.coco], side: [L.open, L.ame, L.latte, { t: '摩卡', p: '95 元', s: 'new', tag: '改過' }, L.coco],
    out: [L.open, L.ame, L.latte, { t: '摩卡', p: '留？刪？', s: 'bad', tag: '等你決定' }, L.coco],
    why: '一邊說不賣了，一邊說漲價。都是在動摩卡這一項，還賣不賣要有人決定。' },
  { id: 'talk', ans: 'ok',
    main: [L.open, { t: '12/25 公休一天', s: 'new', tag: '新加' }, L.ame, L.latte, L.moc, L.coco], side: [L.open, L.ame, L.latte, L.moc, L.coco, { t: '12/25 聖誕小聚，歡迎來店', s: 'new', tag: '新加' }],
    out: [L.open, { t: '12/25 公休一天', s: 'bad' }, L.ame, L.latte, L.moc, L.coco, { t: '12/25 聖誕小聚，歡迎來店', s: 'bad' }],
    why: '一個加在上面、一個加在下面，地方不同，所以沒有停。可是讀一遍：12/25 到底有沒有開？<strong>合得起來，不代表內容對。</strong>' },
];
const CHOICES = [{ id: 'ok', label: '自己合得起來' }, { id: 'ask', label: '停下來問人' }];

const CSS = `
.gu-ask { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem; }
.gu-ask .ac-btn { min-height: 48px; white-space: normal; }
.gu-out { display: grid; grid-template-columns: minmax(0, 1fr); gap: .75rem; }
.gu-out .cf-page { max-width: 26rem; }
.gu-q { font-weight: 700; }
`;

export function mount(el, ctx) {
  const { h, choiceGroup, note } = ctx.lib;
  ctx.css(PAGE_CSS);
  ctx.css(CSS);
  const store = ctx.persist('guess', { default: { cur: 'far', a: {} }, validate: (v) => CASES.some((c) => c.id === v?.cur) && typeof v.a === 'object' });
  const S = () => store.get();
  const cas = () => CASES.find((c) => c.id === S().cur);
  const items = () => CASES.map((c, i) => ({ id: c.id, label: `第 ${i + 1} 組`, badge: S().a[c.id] ? '✓' : null }));
  const go = (id) => { S().cur = id; store.save(); render(); };

  const pick = choiceGroup(items(), { label: '選一組改動', value: S().cur, onChange: go });
  const pair = h('div', { class: 'cf-pair' });
  const btns = CHOICES.map((c) => h('button', { type: 'button', class: 'ac-btn', onclick: () => { S().a[S().cur] = c.id; store.save(); render(); next.focus({ preventScroll: true }); out.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' }); } }, c.label));
  const ask = h('div', { class: 'cf-w' }, h('p', { class: 'gu-q' }, '把分支合併進正式版，會怎樣？'), h('div', { class: 'gu-ask' }, btns));
  const fb = note({ tone: 'info' });
  const res = h('div');
  const next = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => {
    const n = CASES.find((c) => !S().a[c.id]);
    if (n) { go(n.id); pick.el.scrollIntoView({ block: 'nearest' }); btns[0].focus({ preventScroll: true }); } else { store.reset(); render(); pick.el.scrollIntoView({ block: 'nearest' }); btns[0].focus({ preventScroll: true }); }
  } });
  const sum = h('p');
  const out = h('div', { class: 'gu-out' }, fb, res, sum, h('div', { class: 'cf-acts' }, next));
  el.append(h('div', { class: 'cf-w' }, pick.el, pair, ask, out));

  function render() {
    const c = cas();
    const a = S().a[c.id];
    pick.setItems(items());
    pick.set(c.id);
    pair.replaceChildren(page(h, { where: '正式版', lines: c.main }), page(h, { where: '分支', lines: c.side }));
    ask.hidden = !!a;
    out.hidden = !a;
    if (!a) return;
    const label = CHOICES.find((x) => x.id === c.ans).label;
    fb.say(`<strong>${a === c.ans ? '猜對了' : '這一組不是這樣'}：${label}。</strong>${c.why}`, a === c.ans ? 'ok' : 'warn');
    res.replaceChildren(page(h, { where: c.ans === 'ok' ? '合併後的正式版' : '停在這裡，等人回答', lines: c.out, tone: c.ans === 'ok' && c.id !== 'talk' ? 'ok' : 'bad' }));
    const left = CASES.filter((x) => !S().a[x.id]).length;
    sum.hidden = left > 0;
    sum.innerHTML = '四組看完了，大致的規則是：<strong>改的地方不同，自己合起來；同一個地方改成不一樣，停下來問人。</strong>';
    next.textContent = left ? '下一組' : '四組重猜';
  }
  render();
}
