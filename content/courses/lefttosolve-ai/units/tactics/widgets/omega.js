// omega 收不收？六個敘述，先猜收不收，再看沙盒實跑的 Lean 輸出（runs/omega.json，依敘述找步驟）。
// 不收的再猜一次「為什麼」：說法本身錯了，還是超出 omega 的能力？揭曉後顯示「omega 看到的樣子」，
// 並可以把反例代回去自己算一次。
import { KIT_CSS, ask, outBox, codeBlock, heredocCode } from '../../_shared/leankit.js';

const CSS = `
.om { display: grid; gap: .7rem; }
.om-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem .8rem; }
.om-dots { display: flex; flex-wrap: wrap; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.om-dot { min-width: 44px; min-height: 44px; border-radius: 999px; border: 2px solid var(--ac-border-strong); background: var(--ac-bg);
  color: var(--ac-fg-muted); font: 600 .85rem var(--ac-font-sans); cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
.om-dot:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.om-dot[aria-current="step"] { border-color: var(--ac-accent); color: var(--ac-accent); box-shadow: 0 0 0 2px var(--ac-accent-soft); }
.om-dot.is-ok { background: var(--ac-ok-soft); border-color: var(--ac-ok); color: var(--ac-ok); }
.om-dot.is-bad { background: var(--ac-danger-soft); border-color: var(--ac-danger); color: var(--ac-danger); }
.om-score { font-size: .9rem; color: var(--ac-fg-muted); }
.om-score strong { color: var(--ac-fg); }
.om-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .7rem .8rem; display: grid; gap: .6rem; }
.om-card h4 { margin: 0; font-size: 1.02rem; }
.om-card > p { margin: 0; }
.om-zh { font-size: .95rem; }
.om-lens { border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); padding: .5rem .65rem; display: grid; gap: .35rem; background: var(--ac-bg); }
.om-lens h5 { margin: 0; font-size: .9rem; color: var(--ac-fg-muted); font-weight: 600; }
.om-lens-line { font: 1rem/1.9 var(--ac-font-mono); overflow-wrap: anywhere; }
.om-t-ok { color: var(--ac-ok); font-weight: 700; }
.om-t-atom { border: 2px solid var(--ac-warn); background: var(--ac-warn-soft); border-radius: 4px; padding: 0 .25rem; font-weight: 700; }
.om-t-no { color: var(--ac-fg-subtle); text-decoration: line-through; }
.om-lens p { margin: 0; font-size: .93rem; }
.om-try { display: flex; flex-wrap: wrap; align-items: center; gap: .45rem .6rem; border-top: 1px dashed var(--ac-border); padding-top: .45rem; }
.om-try label { font-size: .9rem; font-weight: 600; flex-basis: 100%; }
.om-try input { width: 5.5rem; min-height: 44px; padding: .2rem .45rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: 1rem var(--ac-font-mono); }
.om-try .ac-btn { min-width: 44px; min-height: 44px; justify-content: center; }
.om-try output { font: .95rem var(--ac-font-mono); flex-basis: 100%; }
.om-try output .is-bad { color: var(--ac-danger); font-weight: 700; }
.om-try output .is-ok { color: var(--ac-ok); font-weight: 700; }
.om-nav { display: flex; flex-wrap: wrap; gap: .5rem; justify-content: space-between; }
/* 手機上可以點的東西至少 44px 高 */
.om-nav .ac-btn, .om .lk-opts .ac-btn { min-height: 44px; }
.om-sum { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); overflow-x: auto; }
.om-sum table { width: 100%; border-collapse: collapse; font-size: .9rem; }
.om-sum th, .om-sum td { padding: .35rem .5rem; border-bottom: 1px solid var(--ac-border); text-align: left; vertical-align: top; }
.om-sum tr:last-child td { border-bottom: 0; }
.om-sum thead th { background: var(--ac-surface-2); }
`;

// kind：ok＝收下；false＝說法本身錯了；beyond＝說法對，但超出 omega 的能力
// lens：omega 看到的樣子，[文字, 類別]，類別 ok（看得懂）／atom（當成新字母）／no（看不懂）／''（一般）
const CARDS = [
  {
    stmt: 'example (x y : ℕ) (h : x + y = 10) (hx : 7 ≤ x) : y ≤ 3 := by',
    title: '加起來是 10，x 至少 7，那 y 呢？',
    zh: '已知 x + y = 10、x ≥ 7（x、y 是自然數），證明 y ≤ 3。',
    kind: 'ok',
    lens: [['x + y = 10', 'ok'], ['，', ''], ['7 ≤ x', 'ok'], ['  ⟹  ', ''], ['y ≤ 3', 'ok']],
    lensNote: '全部是加減和比大小，omega 每個符號都看得懂。',
    why: '只有加減與比大小，正是 omega 的本行。沒有任何訊息＝收下。',
  },
  {
    stmt: 'example (x : ℕ) (h : 2 * x + 1 = 10) : False := by',
    title: '2x + 1 = 10 有沒有自然數解？',
    zh: '已知 2x + 1 = 10，證明「這不可能」（`False` 就是「矛盾」）。',
    kind: 'ok',
    lens: [['2 * x + 1 = 10', 'ok'], ['  ⟹  ', ''], ['矛盾', 'ok']],
    lensNote: '`2 * x` 是「乘以固定的數字」，omega 看得懂。它知道 2x + 1 一定是奇數，不會等於 10。',
    why: 'omega 處理的是**整數**：x 不能是 4.5，所以 2x + 1 = 10 無解，矛盾成立。',
  },
  {
    stmt: 'example (n : ℕ) (h : n % 4 = 3) : n % 2 = 1 := by',
    title: '除以 4 餘 3，除以 2 餘多少？',
    zh: '已知 n 除以 4 餘 3，證明 n 除以 2 餘 1（`%` 是取餘數）。',
    kind: 'ok',
    lens: [['n % 4 = 3', 'ok'], ['  ⟹  ', ''], ['n % 2 = 1', 'ok']],
    lensNote: '除以**固定數字**的餘數，omega 看得懂。',
    why: 'n = 4k + 3 = 2(2k + 1) + 1，所以除以 2 餘 1。omega 自己會做這種整理。',
  },
  {
    stmt: 'example (n : ℕ) : n - 5 + 5 = n := by',
    title: '減 5 再加 5，回到原來的數？',
    zh: '證明：任何自然數 n，先減 5 再加 5，等於 n。',
    kind: 'false',
    lens: [['n - 5 + 5 = n', 'ok']],
    lensNote: 'omega 看得懂，也知道自然數的減法**減到 0 為止**：3 - 5 在自然數裡是 0。',
    why: '這句話本身就錯了。反例線索 `0 ≤ a ≤ 4`、`a := ↑n` 是說 n 在 0 到 4 之間時不成立：n = 3，3 - 5 = 0，0 + 5 = 5，不等於 3。下面自己代代看。',
    tryIt: { label: 'n =', min: 0, max: 12, init: 3, calc: (n) => { const v = Math.max(n - 5, 0) + 5; return { text: `${n} - 5 + 5 = ${Math.max(n - 5, 0)} + 5 = ${v}`, bad: v !== n, verdict: v !== n ? `不等於 ${n}：反例` : `等於 ${n}` }; } },
  },
  {
    stmt: 'example (x : ℤ) : 0 ≤ x * x := by',
    title: '整數自己乘自己，會是負的嗎？',
    zh: '證明：任何整數 x，x × x 不是負的。',
    kind: 'beyond',
    lens: [['0 ≤ ', ''], ['x * x', 'atom'], ['  →  omega 眼裡是  ', ''], ['0 ≤ ', ''], ['a', 'atom']],
    lensNote: '兩個未知數相乘（x * x）omega 看不懂，整個當成一個新字母 `a`，而且**不知道 a 和 x 有什麼關係**。',
    why: '這句話是對的，是 omega 的能力不夠。它說的反例 `a ≤ -1`、`a := x * x`，在 omega 眼裡 a 可以是 -1，但真的找不到整數 x 讓 x × x = -1。下面自己試試看。換 Mathlib 的 `positivity` 或 `nlinarith` 就證得出來（下一個互動）。',
    tryIt: { label: 'x =', min: -12, max: 12, init: -3, calc: (x) => { const p = x < 0 ? `(${x})` : String(x); return { text: `x * x = ${p} × ${p} = ${x * x}`, bad: x * x <= -1, verdict: x * x <= -1 ? '≤ -1：反例' : '不是負的，不滿足 a ≤ -1' }; } },
  },
  {
    stmt: 'example (x : ℝ) (h : x < 3) : x + 1 < 4 := by',
    title: '實數：x < 3，那 x + 1 < 4？',
    zh: '已知 x < 3（x 是實數，可以是 2.5），證明 x + 1 < 4。',
    kind: 'beyond',
    lens: [['x < 3', 'no'], ['  ⟹  ', ''], ['x + 1 < 4', 'no'], ['  （ℝ）', '']],
    lensNote: 'omega 只處理整數 ℤ 和自然數 ℕ。實數 ℝ 的式子它一個都用不上。',
    why: '這句話是對的，但 x 是實數，omega 不處理。Lean 的錯誤訊息自己就說明了：omega 只看得懂 `Nat`、`Int` 的線性算術。換 Mathlib 的 `linarith` 就證得出來。',
  },
];

const Q_ACCEPT = { q: 'omega 收不收？', options: [{ t: '收下：證明成立' }, { t: '不收：回報 error' }] };
const Q_WHY = {
  q: '為什麼不收？',
  options: [{ t: '說法本身是錯的' }, { t: '說法是對的，但超出 omega 的能力' }],
};

export async function mount(el, ctx) {
  const { h, inlineMd, escapeHtml, findStep } = ctx.lib;
  ctx.css(KIT_CSS);
  ctx.css(CSS);
  const run = await ctx.runs('omega');
  const steps = CARDS.map((c) => {
    const hit = findStep(run, (s) => String(s.cmd).includes(c.stmt));
    if (!hit) throw new Error(`runs/omega.json 找不到：${c.stmt}`);
    return hit.step;
  });
  // 收不收以實跑的結束碼為準，和卡片的 kind 對不上就丟錯（避免畫面說錯）
  CARDS.forEach((c, i) => { if ((steps[i].exit_code === 0) !== (c.kind === 'ok')) throw new Error(`第 ${i + 1} 張卡的結束碼和設定不一致`); });

  const sig = CARDS.map((c) => c.kind).join('|');
  const store = ctx.persist('v1', {
    default: { sig, cur: 0, a: {}, w: {}, t: {} },
    validate: (v) => v && v.sig === sig && typeof v.a === 'object',
  });
  let st = structuredClone(store.get());
  const save = () => store.set(st);

  const dots = h('ol', { class: 'om-dots', 'aria-label': '六個敘述' });
  const score = h('div', { class: 'om-score', 'aria-live': 'polite' });
  const card = h('div', { class: 'om-card' });
  const nav = h('div', { class: 'om-nav' });
  const sum = h('div', { class: 'om-sum' });
  el.append(h('div', { class: 'om' }, h('div', { class: 'om-top' }, dots, score), card, nav, sum));

  const accOk = (i) => (CARDS[i].kind === 'ok' ? 0 : 1);
  const whyOk = (i) => (CARDS[i].kind === 'false' ? 0 : 1);
  const doneCard = (i) => st.a[i] != null && (CARDS[i].kind === 'ok' || st.w[i] != null);
  const rightCard = (i) => doneCard(i) && st.a[i] === accOk(i) && (CARDS[i].kind === 'ok' || st.w[i] === whyOk(i));

  function lensEl(c) {
    const line = h('div', { class: 'om-lens-line' });
    line.innerHTML = c.lens.map(([t, k]) => (k ? `<span class="om-t-${k}">${escapeHtml(t)}</span>` : escapeHtml(t))).join('');
    const box = h('div', { class: 'om-lens' }, h('h5', {}, 'omega 看到的樣子'), line, h('p', { html: inlineMd(c.lensNote) }));
    if (c.tryIt) box.append(tryEl(c));
    return box;
  }

  function tryEl(c) {
    const i = CARDS.indexOf(c);
    const T = c.tryIt;
    const id = `om-try-${i}-${Math.random().toString(36).slice(2, 7)}`;
    let v = Number.isInteger(st.t[i]) ? st.t[i] : T.init;
    const input = h('input', { id, type: 'number', inputmode: 'numeric', min: T.min, max: T.max, step: 1, value: v });
    const out = h('output', { for: id, 'aria-live': 'polite' });
    const paint = () => {
      const r = T.calc(v);
      out.innerHTML = `${escapeHtml(r.text)}　<span class="${r.bad ? 'is-bad' : 'is-ok'}">${escapeHtml(r.verdict)}</span>`;
      st.t[i] = v; save();
    };
    const setV = (n) => { v = Math.min(T.max, Math.max(T.min, n)); input.value = v; paint(); };
    input.addEventListener('input', () => {
      const n = Number(input.value);
      if (input.value === '' || !Number.isInteger(n)) { out.textContent = `請輸入 ${T.min} 到 ${T.max} 的整數`; return; }
      v = Math.min(T.max, Math.max(T.min, n)); paint();
    });
    input.addEventListener('change', () => setV(Number.isInteger(Number(input.value)) ? Number(input.value) : T.init));
    paint();
    return h('div', { class: 'om-try' },
      h('label', { for: id }, `自己代代看：${T.label}`),
      h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': '減 1', onclick: () => setV(v - 1) }, '−'),
      input,
      h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': '加 1', onclick: () => setV(v + 1) }, '＋'),
      out);
  }

  function render() {
    const i = Math.min(CARDS.length - 1, Math.max(0, st.cur));
    const c = CARDS[i];
    const step = steps[i];
    dots.replaceChildren(...CARDS.map((_, k) => h('li', {}, h('button', {
      type: 'button', class: `om-dot${doneCard(k) ? (rightCard(k) ? ' is-ok' : ' is-bad') : ''}`,
      'aria-current': k === i ? 'step' : null, 'aria-label': `第 ${k + 1} 個${doneCard(k) ? (rightCard(k) ? '（答對）' : '（答錯）') : ''}`,
      onclick: () => { st.cur = k; save(); render(); },
    }, String(k + 1)))));
    const done = CARDS.filter((_, k) => doneCard(k)).length;
    score.innerHTML = `答完 <strong>${done}</strong>／${CARDS.length}，全對 <strong>${CARDS.filter((_, k) => rightCard(k)).length}</strong>`;

    const code = heredocCode(step.cmd);
    const kids = [
      h('h4', {}, `${i + 1}. ${c.title}`),
      h('p', { class: 'om-zh', html: inlineMd(c.zh) }),
      codeBlock(ctx, code, { ln: 1, hl: [code.length], label: '交給 Lean 的程式碼' }),
    ];
    kids.push(ask(ctx, {
      ...Q_ACCEPT, row: true, picked: st.a[i] ?? null,
      options: Q_ACCEPT.options.map((o, k) => ({ ...o, ok: k === accOk(i) })),
      onPick: (k) => { st.a[i] = k; save(); render(); },
      explain: c.kind === 'ok' ? c.why : 'omega 回報 error，結束碼 1。下面是沙盒裡的原文。',
    }));
    if (st.a[i] != null) {
      kids.push(outBox(ctx, step.output, {
        exit: step.exit_code,
        hl: [/a possible counterexample may satisfy the constraints/, /^\s+[^\n]*[≤≥][^\n]*$/m, /^ a := .*$/m, /No usable constraints found/, /linear arithmetic facts about `Nat` and `Int`/],
        empty: '（沒有任何訊息）',
      }));
      if (c.kind === 'ok') kids.push(lensEl(c));
      else {
        kids.push(ask(ctx, {
          ...Q_WHY, row: true, picked: st.w[i] ?? null,
          options: Q_WHY.options.map((o, k) => ({ ...o, ok: k === whyOk(i) })),
          onPick: (k) => { st.w[i] = k; save(); render(); },
          explain: c.why,
        }));
        if (st.w[i] != null) kids.push(lensEl(c));
      }
    }
    card.replaceChildren(...kids);

    nav.replaceChildren(
      h('button', { type: 'button', class: 'ac-btn ac-btn--sm', disabled: i === 0, onclick: () => { st.cur = i - 1; save(); render(); } }, '← 上一個'),
      h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { st = { sig, cur: 0, a: {}, w: {}, t: {} }; store.reset(); render(); } }, '全部重來'),
      h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary', disabled: i === CARDS.length - 1, onclick: () => { st.cur = i + 1; save(); render(); } }, '下一個 →'),
    );

    // 答完六張出現整理表
    if (done === CARDS.length) {
      const lab = { ok: '收下', false: '不收：說法錯了', beyond: '不收：超出 omega 的能力' };
      sum.hidden = false;
      sum.replaceChildren(h('table', {},
        h('caption', { class: 'ac-sr-only' }, '六個敘述的整理'),
        h('thead', {}, h('tr', {}, h('th', {}, '敘述'), h('th', {}, 'omega 的結果'))),
        h('tbody', {}, CARDS.map((x) => h('tr', {}, h('td', { html: inlineMd(x.title) }), h('td', {}, lab[x.kind]))))));
    } else {
      sum.hidden = true;
      sum.replaceChildren();
    }
  }
  render();
}
