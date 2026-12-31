// 這句話，會合出幾種菜單？同一個衝突有三種回法，選一句，看照這句話做可能得到哪幾種結果。
// 講清楚＝只剩一種結果，而且是你要的那一種。
import { PAGE_CSS, page } from '../../_shared/page.js';

const ame = { t: '美式', p: '60 元' };
const coco = { t: '熱可可', p: '70 元' };
const moc = { t: '摩卡', p: '90 元' };
const lat = (p, s = 'new') => ({ t: '拿鐵', p: `${p} 元`, s });
const oat = { t: '燕麥拿鐵', p: '95 元', s: 'new' };
const oatGone = { t: '燕麥拿鐵', p: '95 元', s: 'gone', tag: '不見了' };

const CASES = [
  { id: 'latte', label: '拿鐵多少錢',
    main: [ame, lat(85), moc, coco], side: [ame, lat(90), moc, coco, oat],
    ask: '拿鐵這一行，正式版寫 85 元，分支寫 90 元。要留哪一個？',
    know: '老闆說 85 才對。燕麥拿鐵可以賣了，也要一起上。',
    replies: [
      { t: '用正式版的就好。', outs: [{ where: '只有拿鐵用正式版的', lines: [ame, lat(85), moc, coco, oat] }, { where: '整頁都用正式版的', lines: [ame, lat(85), moc, coco, oatGone], bad: true }],
        say: '兩種解釋都說得通：你說的是那一行，還是整頁？如果是整頁，燕麥拿鐵就沒了。' },
      { t: '你覺得哪個對，就用哪個。', outs: [{ where: '留 85 元', lines: [ame, lat(85), moc, coco, oat] }, { where: '留 90 元', lines: [ame, lat(90, 'bad'), moc, coco, oat], bad: true }],
        say: '老闆說 85 這件事，只有你知道。沒告訴它，兩個數字都有可能。' },
      { t: '拿鐵留正式版的 85 元。分支上其他改動都要留。', good: true, outs: [{ where: '只有這一種', lines: [ame, lat(85), moc, coco, oat] }],
        say: '哪一處、留哪一邊、其他怎麼辦，都說到了。' },
    ] },
  { id: 'mocha', label: '摩卡還賣嗎',
    main: [ame, { t: '摩卡', p: '90 元', s: 'gone', tag: '刪掉' }, coco], side: [ame, { t: '摩卡', p: '95 元', s: 'new' }, coco],
    ask: '摩卡這一項，正式版刪掉了，分支改成 95 元。要留哪一個？',
    know: '老闆說摩卡下個月才停賣，這個月照賣，95 元。',
    replies: [
      { t: '照最新的。', outs: [{ where: '「刪掉」比較新', lines: [ame, { t: '摩卡', p: '90 元', s: 'gone', tag: '不見了' }, coco], bad: true }, { where: '「95 元」比較新', lines: [ame, { t: '摩卡', p: '95 元', s: 'new' }, coco] }],
        say: '「最新」是哪一個？你沒看時間，就不知道自己選了什麼。而且比較晚改的，不一定是對的。' },
      { t: '摩卡要留著，95 元。其他照兩邊改的。', good: true, outs: [{ where: '只有這一種', lines: [ame, { t: '摩卡', p: '95 元', s: 'new' }, coco] }],
        say: '直接說出你要看到的樣子，就不用猜了。' },
      { t: '不要有衝突就好。', outs: [{ where: '刪掉摩卡', lines: [ame, { t: '摩卡', p: '90 元', s: 'gone', tag: '不見了' }, coco], bad: true }, { where: '留下摩卡', lines: [ame, { t: '摩卡', p: '95 元', s: 'new' }, coco] }],
        say: '兩種做法都能讓衝突消失。你說了不要什麼，沒說要什麼。' },
    ] },
  { id: 'xmas', label: '聖誕節開不開',
    main: [{ t: '12/25 公休一天', s: 'new' }, ame, coco], side: [{ t: '12/25 只開到 15:00', s: 'new' }, ame, coco],
    ask: '12/25 這一行，正式版寫『公休一天』，分支寫『只開到 15:00』。要留哪一個？',
    know: '你也不知道。老闆在飛機上，晚上才能回你。',
    replies: [
      { t: '兩行都留著。', outs: [{ where: '只有這一種', lines: [{ t: '12/25 公休一天', s: 'bad' }, { t: '12/25 只開到 15:00', s: 'bad' }, ame, coco], bad: true }],
        say: '結果只有一種，但不是你要的：客人看完，還是不知道那天有沒有開。' },
      { t: '挑一個比較合理的。', outs: [{ where: '公休', lines: [{ t: '12/25 公休一天', s: 'new' }, ame, coco] }, { where: '開到 15:00', lines: [{ t: '12/25 只開到 15:00', s: 'new' }, ame, coco] }],
        say: '兩個都很合理。這是老闆才知道的事，AI 和你都不該猜。' },
      { t: '先取消這次合併，兩邊都不要動。我問到了再跟你說。', good: true, outs: [{ where: '正式版跟合併前一樣', lines: [{ t: '12/25 公休一天' }, ame, coco] }],
        say: '不知道的時候，先不合併也是一個答案。分支上的改動都還在，晚上再合就好。' },
    ] },
];

const CSS = `
.rp-ai { padding: .55rem .75rem; border-left: 3px solid var(--ac-border-strong); background: var(--ac-surface); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; }
.rp-list { display: grid; gap: .5rem; }
.rp-b { display: block; width: 100%; min-height: 48px; padding: .5rem .75rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .95rem; line-height: 1.5; text-align: left; cursor: pointer; }
.rp-b[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); font-weight: 600; }
.rp-b:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
@media (hover: hover) { .rp-b:hover { border-color: var(--ac-accent); } }
.rp-out { display: grid; grid-template-columns: minmax(0, 1fr); gap: .75rem; }
.rp-n { font-weight: 700; }
.rp-one .cf-page { max-width: 26rem; }
`;

export function mount(el, ctx) {
  const { h, choiceGroup, note } = ctx.lib;
  ctx.css(PAGE_CSS);
  ctx.css(CSS);
  const store = ctx.persist('reply', { default: { cur: 'latte', a: {}, done: [] }, validate: (v) => CASES.some((c) => c.id === v?.cur) && typeof v.a === 'object' && Array.isArray(v.done) && Object.values(v.a).every((n) => n >= 0 && n < 3) });
  const S = () => store.get();
  const cas = () => CASES.find((c) => c.id === S().cur);
  const items = () => CASES.map((c) => ({ id: c.id, label: c.label, badge: S().done.includes(c.id) ? '✓' : null }));
  const go = (id) => { S().cur = id; store.save(); render(); };

  const pick = choiceGroup(items(), { label: '選一個衝突', value: S().cur, onChange: go });
  const pair = h('div', { class: 'cf-pair' });
  const ai = h('p', { class: 'rp-ai' });
  const know = h('p');
  const list = h('div', { class: 'rp-list', role: 'group', 'aria-label': '你要怎麼回它' });
  const count = h('p', { class: 'rp-n' });
  const outs = h('div');
  const fb = note({ tone: 'info' });
  const next = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' });
  const out = h('div', { class: 'rp-out' }, count, outs, fb, h('div', { class: 'cf-acts' }, next));
  el.append(h('div', { class: 'cf-w' }, pick.el, pair, ai, know, h('p', { class: 'cf-k' }, '你要怎麼回它？選一句，三句都可以試。'), list, out));

  function choose(i) {
    const c = cas();
    S().a[c.id] = i;
    if (c.replies[i].good && !S().done.includes(c.id)) S().done.push(c.id);
    store.save();
    render();
    list.children[i].focus({ preventScroll: true });
    out.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  function render() {
    const c = cas();
    const a = S().a[c.id];
    pick.setItems(items());
    pick.set(c.id);
    pair.replaceChildren(page(h, { where: '正式版', lines: c.main }), page(h, { where: '分支', lines: c.side }));
    ai.textContent = `AI 停下來問：「${c.ask}」`;
    know.replaceChildren(h('strong', {}, '你知道的事：'), c.know);
    list.replaceChildren(...c.replies.map((r, i) => h('button', { type: 'button', class: 'rp-b', 'aria-pressed': String(i === a), onclick: () => choose(i) }, `「${r.t}」`)));
    out.hidden = a == null;
    if (a == null) return;
    const r = c.replies[a];
    count.textContent = `照這句話做，可能合出 ${r.outs.length} 種菜單`;
    outs.className = r.outs.length > 1 ? 'cf-pair' : 'rp-one';
    outs.replaceChildren(...r.outs.map((o) => page(h, { where: o.where, lines: o.lines, tone: o.bad ? 'bad' : r.good ? 'ok' : null })));
    fb.say(`<strong>${r.good ? '講清楚了。' : r.outs.length > 1 ? '還不夠清楚。' : '清楚，但不對。'}</strong>${r.say}`, r.good ? 'ok' : 'warn');
    const n = r.good ? CASES.find((x) => !S().done.includes(x.id)) : null;
    next.hidden = !n;
    if (n) { next.textContent = `下一個：${n.label}`; next.onclick = () => { go(n.id); pick.el.scrollIntoView({ block: 'nearest' }); list.firstChild.focus({ preventScroll: true }); }; }
  }
  render();
}
