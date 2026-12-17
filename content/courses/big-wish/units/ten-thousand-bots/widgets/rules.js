// 哪些規則算數，由讀者決定：AI 找到的規則和反例（_shared/lab2/rules19.js）擺在面前，讀者當老闆，
// 一條一條選「一定要守住」或「我們店不用」，馬上看到對客人、對店裡的後果，最後組成一段可以交給 AI 的話。
// 後果裡的數字當場算：守住用修好的程式（fixed），不用就是原本的樣子（buggy）。
import { buggy, fixed } from '../../_shared/lab2/shop.js';
import { RULES19 } from '../../_shared/lab2/rules19.js';

const RULE = Object.fromEntries(RULES19.map((r) => [r.id, r]));
const num = (n) => n.toLocaleString('en-US');
const comma = (t) => t.replace(/\d{4,}/g, (n) => num(Number(n)));
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
// 和 rules19.js 裡同一個反例的訂單：買了之後，依序退第幾項
function order(shop, prices, coupon, refunds) {
  const o = shop.createOrder(prices.map((price) => ({ price, qty: 1 })), coupon);
  const back = refunds.map((i) => shop.refundItem(o, i));
  return { paid: o.paid, back, got: sum(back) };
}

// keep／drop 回傳 [客人, 店裡]；open 表示兩種選擇都說得通；instead 是選「不用」時，要一起交代的事
const PICKS = [
  {
    id: 'R15',
    keep: () => { const o = order(fixed, [1000], null, [0, 0]); return [`第二次按退款，拿到 ${num(o.back[1])} 元。`, `收了 ${num(o.paid)} 元，退了 ${num(o.got)} 元，沒有虧。`]; },
    drop: () => { const o = order(buggy, [1000], null, [0, 0]); return [`付 ${num(o.paid)} 元，拿回 ${num(o.got)} 元。`, `倒貼 ${num(o.got - o.paid)} 元。再按一次，就再貼 ${num(o.back[1])} 元。`]; },
    after: { drop: ['bad', '你確定嗎？每一筆訂單都可以這樣按。'] },
  },
  {
    id: 'R9', open: true,
    keep: () => { const s = fixed.splitBill(100, 3); return [`分別付 ${s.join('、')} 元，有一個人多付 1 元。`, `收到 ${sum(s)} 元，帳對得起來。`]; },
    drop: () => { const s = buggy.splitBill(100, 3); const t = sum(buggy.splitBill(200, 3)); return [`每個人都付 ${s[0]} 元，一樣多。`, `收到 ${sum(s)} 元，少收 ${100 - sum(s)} 元。換成 200 元的帳單，會多收 ${t - 200} 元。`]; },
    after: { keep: ['info', '兩種都說得通。你選的是帳要剛好。'], drop: ['info', '兩種都說得通。你選的是大家付一樣多，差幾元沒關係。'] },
    instead: '每個人付一樣多就好，差幾元沒關係。',
  },
  {
    id: 'R12', open: true,
    keep: () => { const o = order(fixed, [1000, 1000], { type: 'amount', value: 1000 }, [0, 1]); return [`付了 ${num(o.paid)} 元，兩樣都退，拿回 ${num(o.got)} 元。`, '東西回來了，錢也退光了。']; },
    drop: () => { const o = order(buggy, [1000, 1000], { type: 'amount', value: 1000 }, [0, 1]); return [`付了 ${num(o.paid)} 元，兩樣都退，拿回 ${num(o.got)} 元。`, `東西回來了，${num(o.paid - o.got)} 元也留著。客人可能會來理論。`]; },
    after: { keep: ['info', '兩種都說得通。你選的是付多少、退多少。'], drop: ['warn', '兩種都說得通，有的店本來就講好，用了折價券就不退錢。可是要先寫清楚，不能等客人來問。'] },
    instead: '改成用了折價券就不退錢，這句要寫在折價券上。',
  },
];

const CSS = `
.rl { display: grid; grid-template-columns: minmax(0, 1fr); gap: .8rem; }
.rl p, .rl dl, .rl dd { margin: 0; }
.rl .ac-btn { min-height: 44px; }
.rl-card { display: grid; grid-template-columns: minmax(0, 1fr); gap: .5rem; padding: .75rem .85rem .85rem; border: 1px solid var(--ac-border-strong); border-left: 5px solid var(--c, var(--ac-border-strong)); border-radius: var(--ac-radius-sm); background: var(--ac-bg); line-height: 1.6; }
.rl-card.is-keep { --c: var(--ac-accent); }
.rl-card.is-drop { --c: var(--ac-fg-muted); }
.rl-card small { font-size: .84rem; color: var(--ac-fg-muted); }
.rl-card strong.rl-t { display: block; font-size: 1.08rem; }
.rl-btns { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; }
.rl .rl-btns .ac-btn { min-height: 48px; font-size: 1rem; font-weight: 600; }
.rl-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent); color: var(--ac-accent-fg); }
.rl-who { display: grid; gap: .15rem; }
.rl-who > div { display: grid; grid-template-columns: 2.6em minmax(0, 1fr); gap: .5rem; }
.rl-who dt { color: var(--ac-fg-muted); }
.rl-who dd { font-weight: 600; }
.rl .ac-wnote { margin: 0; }
.rl-out { display: grid; grid-template-columns: minmax(0, 1fr); gap: .6rem; justify-items: start; }
.rl-out h4 { margin: 0; font-size: 1.05rem; color: var(--ac-fg); }
.rl-msg { width: 100%; padding: .65rem .8rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); font-size: .95rem; line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; }
.rl-left { line-height: 1.6; }
.rl-acts { display: flex; flex-wrap: wrap; gap: .5rem; }
`;

export function mount(el, ctx) {
  const { h, note, copyText } = ctx.lib;
  ctx.css(CSS);
  // { R15: 'keep' | 'drop' }：還沒決定的就沒有那一條
  const store = ctx.persist('decide', {
    default: {},
    validate: (v) => v && typeof v === 'object' && Object.entries(v).every(([k, x]) => PICKS.some((p) => p.id === k) && (x === 'keep' || x === 'drop')),
  });
  const S = () => store.get();

  const cards = PICKS.map((p, i) => {
    const r = RULE[p.id];
    const what = h('div', { 'aria-live': 'polite', style: { display: 'grid', gap: '.5rem', scrollMargin: '4.5rem 0 1.5rem' } });
    const btn = (v, text) => h('button', { type: 'button', class: 'ac-btn', 'aria-label': `${text}：${r.text}`, onclick: () => { S()[p.id] = v; store.save(); draw(i); drawOut(); what.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' }); } }, text);
    const btns = { keep: btn('keep', '一定要守住'), drop: btn('drop', '我們店不用') };
    const box = h('section', { class: 'rl-card', 'aria-label': `第 ${i + 1} 條規則` },
      h('div', {}, h('small', {}, `AI 找到的規則 ${i + 1}／${PICKS.length}`), h('strong', { class: 'rl-t' }, r.text)),
      h('p', {}, h('b', {}, '反例：'), comma(r.counterexample.text)),
      h('div', { class: 'rl-btns', role: 'group', 'aria-label': '你的決定' }, btns.keep, btns.drop), what);
    return { p, box, what, btns };
  });
  const out = h('div', { class: 'rl-out' });

  function draw(i) {
    const { p, box, what, btns } = cards[i];
    const v = S()[p.id];
    for (const k of ['keep', 'drop']) { btns[k].setAttribute('aria-pressed', String(v === k)); box.classList.toggle(`is-${k}`, v === k); }
    what.hidden = !v;
    if (!v) return;
    const [guest, shop] = p[v]();
    const tip = p.after[v];
    const n = tip ? note({ tone: tip[0], text: tip[1], live: false }) : null;
    what.replaceChildren(...[h('dl', { class: 'rl-who' }, h('div', {}, h('dt', {}, '客人'), h('dd', {}, guest)), h('div', {}, h('dt', {}, '店裡'), h('dd', {}, shop))), n].filter(Boolean));
  }

  function message() {
    const of = (v) => PICKS.filter((p) => S()[p.id] === v);
    const list = (ps, text) => ps.map((p) => `・${text(p)}`).join('\n');
    const keep = of('keep');
    const drop = of('drop');
    return [
      '你找到的規則，我決定好了。',
      keep.length ? `一定要守住：\n${list(keep, (p) => RULE[p.id].text)}` : '',
      drop.length ? `我們店不用：\n${list(drop, (p) => RULE[p.id].text + (p.instead ? `（${p.instead.replace(/。$/, '')}）` : ''))}` : '',
      keep.length ? '改好以後，把剛才的反例再跑一次，給我看結果。' : '先不要改程式。',
    ].filter(Boolean).join('\n');
  }
  function drawOut() {
    const left = PICKS.filter((p) => !S()[p.id]).length;
    if (left) { out.replaceChildren(h('p', { class: 'rl-left' }, h('small', {}, `還有 ${left} 條等你決定。都決定好，就有一段話可以交給 AI。`))); return; }
    const copy = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: async () => {
      const ok = await copyText(message());
      copy.textContent = ok ? '已複製 ✓' : '複製失敗，請手動選取';
      setTimeout(() => { copy.textContent = '複製這段話'; }, 1600);
    } }, '複製這段話');
    out.replaceChildren(h('h4', {}, '把你的決定交給 AI'), h('div', { class: 'rl-msg', 'aria-live': 'polite' }, message()),
      h('div', { class: 'rl-acts' }, copy, h('button', { type: 'button', class: 'ac-btn', onclick: () => {
        store.reset(); cards.forEach((_, i) => draw(i)); drawOut(); cards[0].btns.keep.focus({ preventScroll: true }); cards[0].box.scrollIntoView({ block: 'nearest' });
      } }, '重新決定')));
  }

  el.append(h('div', { class: 'rl' }, cards.map((c) => c.box), out));
  cards.forEach((_, i) => draw(i));
  drawOut();
}
