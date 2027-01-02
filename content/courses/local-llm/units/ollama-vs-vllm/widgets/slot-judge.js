// 包廂制 vs 拼桌制：三題先猜再算，沿用舊實驗場的三個挑戰（請求都很長時、差距掉到 2 倍以下的長度、共用開頭＋人數變多）。
// 試算照課文第 03 節：slot 一格 4096 token、拼桌一塊 16 token；共用開頭在拼桌制只存一份。
// 改題目或數字時，unit.md 裡 <ac-widget> 的替代說明要一起改。
//
// 題組邏輯原本用 ../../_shared/predict.js 的 predictSet；這個單元改成自己的版本（其他單元仍用共用版）：
// - 第一次答錯只給提示、可以再選一次；答對、第二次答錯或按「看答案」之後就鎖住，不能改選。
// - 看過答案後按「全部重來」再答，不再寫「答對了」，也不計分。
// - 選項每次載入打亂順序；說明、提示不用「第幾個」指選項。
// - 解說裡所有講到試算工具現況的句子，都從工具目前的狀態算出來（不寫死「拉桿停在…」）。
// - 每個控制項正下方有一行跟著變的結論（含整體倍數），手機上不用往下捲。
import { slider, bar, SLIDER_CSS } from '../../_shared/predict.js';
import { allocate, lengths, CTX } from '../../_shared/slotcalc.js';

const SPREADS = [{ id: '0', label: '一樣長', v: 0 }, { id: '0.3', label: '有點參差', v: 0.3 }, { id: '0.6', label: '很參差', v: 0.6 }];
const SPREAD_LABEL = { 0: '一樣長', 0.3: '有點參差', 0.6: '很參差' };
const PREFIX = 800;
const fmt = (x) => x.toLocaleString('en-US');

// 兩種發法的比較結論：一樣多時不能說成誰比較差
function verdict(r) {
  if (r.slot === r.paged) return '兩種發法配的一樣多';
  const x = r.ratio.toFixed(2);
  if (x === '1.00') return `包廂制只多配 ${fmt(r.slot - r.paged)} token，幾乎一樣多`;
  return `包廂制要配拼桌制的 ${x} 倍`;
}

const CSS = `
.pr { display: grid; gap: .85rem; line-height: 1.6; }
.pr p { margin: 0; }
.pr-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.pr-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.pr-opts .ac-btn { width: 100%; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.pr-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.pr-opts .ac-btn:disabled { opacity: 1; cursor: default; }
.pr-opts .ac-btn.sj-ans { border-color: var(--ac-ok); }
.sj-tag { margin-left: .4rem; font-size: .84rem; font-weight: 400; color: var(--ac-fg-muted); white-space: nowrap; }
.pr-fb { display: grid; gap: .4rem; }
.ac-wnote p + p { margin-top: .35rem; }
.sj-fbtools { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .45rem; }
.sj-ptr { font-size: .92rem; display: grid; gap: .4rem; justify-items: start; }
.sj-ptr[hidden] { display: none; }
.pr-tool { display: grid; gap: .7rem; padding-top: .2rem; }
.pr-toolhead { font-size: .9rem; color: var(--ac-fg-muted); }
.pr-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.pr-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
.sj .ac-btn, .sj .ac-choice__btn { min-height: 44px; }
.sj .pr-slider input[type="range"] { min-height: 44px; }
.sj-ctrl { display: grid; gap: .25rem; align-content: start; }
.sj-live { margin: 0; padding: .3rem .55rem; border-left: 3px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .88rem; line-height: 1.5; }
`;

export function mount(el, ctx) {
  const { h, choiceGroup, note, inlineMd } = ctx.lib;
  ctx.css(SLIDER_CSS + CSS);

  // ───── 試算工具 ─────
  let spread = 0.6;
  let prefix = 0;
  let onToolChange = () => {};
  const update = () => { draw(); onToolChange(); };
  const nReq = slider(ctx, { label: '同時在跑的請求數', min: 1, max: 24, value: 8, fmt: (v) => `${v} 個`, onInput: update });
  const mean = slider(ctx, { label: '請求平均長度（不含共用開頭）', min: 100, max: 3900, step: 20, value: 400, fmt: (v) => `${fmt(v)} token`, onInput: update });
  const spreadPick = choiceGroup(SPREADS, { label: '請求長度參差程度', variant: 'seg', value: '0.6', onChange: (id) => { if (id == null) { spreadPick.set(String(spread)); return; } spread = Number(id); update(); } });
  const prefixPick = choiceGroup([{ id: '0', label: '沒有' }, { id: String(PREFIX), label: `${fmt(PREFIX)} token` }], { label: '每個請求開頭共用的系統提示', variant: 'seg', value: '0', onChange: (id) => { if (id == null) { prefixPick.set(String(prefix)); return; } prefix = Number(id); update(); } });

  const live = { n: h('p', { class: 'sj-live' }), m: h('p', { class: 'sj-live' }), s: h('p', { class: 'sj-live' }), p: h('p', { class: 'sj-live' }) };
  const bUsed = bar(ctx, '請求實際要用', 'pr-used');
  const bSlot = bar(ctx, '包廂制（Ollama）配出去', 'pr-a');
  const bPaged = bar(ctx, '拼桌制（vLLM）配出去', 'pr-b');
  const sum = h('p', { class: 'pr-sum', role: 'status' });

  const tool = h('div', { class: 'pr-tool-in' },
    h('div', { class: 'pr-ctrls' },
      h('div', { class: 'sj-ctrl' }, nReq.el, live.n),
      h('div', { class: 'sj-ctrl' }, mean.el, live.m),
      h('div', { class: 'sj-ctrl' }, h('p', { class: 'pr-fine' }, '請求長度'), spreadPick.el, live.s),
      h('div', { class: 'sj-ctrl' }, h('p', { class: 'pr-fine' }, '每個請求開頭共用的系統提示'), prefixPick.el, live.p)),
    bUsed.el, bSlot.el, bPaged.el, sum,
    h('p', { class: 'pr-fine' }, `每格包廂 ${fmt(CTX)} token；拼桌一塊 16 token。請求長度照固定規則排開（不抽亂數），所以和實驗場隨機抽的數字會差一點，方向一樣。`));

  const state = () => ({ n: nReq.get(), m: mean.get(), s: spread, p: prefix });
  const describe = (c) => `${c.n} 個請求、平均 ${fmt(c.m)} token、${SPREAD_LABEL[c.s]}、${c.p ? `共用開頭 ${fmt(c.p)} token` : '沒有共用開頭'}`;
  const calc = (c = state()) => allocate({ n: c.n, mean: c.m, spread: c.s, prefix: c.p });

  function draw() {
    const c = state();
    const r = calc(c);
    const v = verdict(r);
    const top = Math.max(r.slot, r.paged, r.used);
    bUsed.update(`${fmt(r.used)} token`, r.used / top);
    bSlot.update(`${fmt(r.slot)} token`, r.slot / top);
    bPaged.update(`${fmt(r.paged)} token`, r.paged / top);

    live.n.textContent = `${c.n} 個請求：包廂制配 ${fmt(r.slot)}、拼桌制配 ${fmt(r.paged)} token。${v}。`;

    const full = r.own.filter((x) => x >= CTX - c.p).length;
    const pct = Math.round((c.m / CTX) * 100);
    let mLine = `平均 ${fmt(c.m)} token，約一格的 ${pct}%`;
    if (c.p) mLine += `（加上共用開頭是 ${fmt(c.m + c.p)}）`;
    mLine += '。';
    if (full) mLine += `其中 ${full} 個請求${c.p ? '連同開頭' : ''}把一格塞滿了，多的部分照一格的上限算。`;
    live.m.textContent = `${mLine}${v}。`;

    if (c.n === 1) {
      live.s.textContent = `只有 1 個請求，長短參差不影響，它的長度就是平均值${r.own[0] !== c.m ? `（塞滿一格，照上限算 ${fmt(r.own[0])}）` : ''}。${v}。`;
    } else {
      const raw = lengths(c.n, c.m, c.s).map((x) => Math.min(x, CTX - c.p));
      const lo = Math.min(...raw);
      const hi = Math.max(...raw);
      const span = lo === hi ? `每個請求都是 ${fmt(lo)} token` : `最短 ${fmt(lo)}、最長 ${fmt(hi)} token`;
      live.s.textContent = `${SPREAD_LABEL[c.s]}：${span}（不含共用開頭）。${v}。`;
    }

    if (!c.p) live.p.textContent = `沒有共用開頭，每個請求只存自己的部分。${v}。`;
    else if (c.n === 1) live.p.textContent = `共用開頭 ${fmt(c.p)} token；只有 1 個請求，存一份或各存一份都一樣。${v}。`;
    else live.p.textContent = `共用開頭 ${fmt(c.p)} token：拼桌制只存一份，比每個請求各存一份少配 ${fmt(c.p * (c.n - 1))} token。${v}。`;

    const shared = c.p && c.n > 1 ? `拼桌制的共用開頭只存一份，比每個請求各存一份少配 ${fmt(c.p * (c.n - 1))} token。` : '';
    sum.textContent = `${v}（包廂制用到 ${((Math.min(r.used, r.slot) / r.slot) * 100).toFixed(1)}%）。${shared}`;
  }
  const setTo = (c) => {
    nReq.set(c.n); mean.set(c.m); spread = c.s; prefix = c.p;
    spreadPick.set(String(c.s)); prefixPick.set(String(c.p)); draw();
  };
  const same = (a, b) => a.n === b.n && a.m === b.m && a.s === b.s && a.p === b.p;

  // ───── 三題 ─────
  const q3range = () => {
    const rs = Array.from({ length: 24 }, (_, i) => allocate({ n: i + 1, mean: 460, spread: 0.6 }).ratio);
    return [Math.min(...rs).toFixed(1), Math.max(...rs).toFixed(1)];
  };
  const questions = [
    {
      title: '請求都很長',
      q: `你的服務每個請求都很長、長度也差不多：平均 3,800 token，包廂一格是 ${fmt(CTX)}。同時 8 個請求時，兩種發法要配的記憶體差多少？`,
      options: [
        { text: '還是差 10 倍左右，包廂制永遠比較浪費', why: '包廂制的浪費是「一格的容量減掉實際用量」。每個請求都快把一格用滿，減出來就所剩無幾。' },
        { text: '幾乎沒差，兩邊都差不多用滿', why: '每個請求都快把包廂用滿，包廂制的浪費就很少了。' },
        { text: '拼桌制反而要配比較多', why: '拼桌制只有最後一塊沒填滿才有零頭，不會比包廂制多。' },
      ],
      answer: 1,
      hint: '回想第 03 節：包廂制浪費的是「一格的容量」減掉「請求實際用掉的」那一塊。3,800 token 用掉一格 4,096 的多少？',
      explain: () => {
        const r = allocate({ n: 8, mean: 3800, spread: 0 });
        return `算出來包廂制配 ${fmt(r.slot)}、拼桌制配 ${fmt(r.paged)}，只差 <strong>${r.ratio.toFixed(2)} 倍</strong>。包廂制賭的是「每個請求都會用滿」：賭對了就不吃虧。所以請求又長又整齊時，記憶體不是選 vLLM 的理由。`;
      },
      tip: '想看差距怎麼拉開，把平均長度往左拉：請求越短，包廂空著的越多，倍數一路變大。',
      case: { n: 8, m: 3800, s: 0, p: 0 },
    },
    {
      title: '差距掉到 2 倍',
      q: '8 個請求、長度很參差。把平均長度從短往長拉，大約到多長時，包廂制要多配的記憶體會掉到 **2 倍以下**？',
      options: [
        { text: '大約 400 token', why: '400 token 時包廂制要配十倍左右，差距還很大。' },
        { text: '大約 2,000 token，差不多是一格的一半', why: '一格 4,096，請求平均用掉一半左右時，包廂制大約多配一倍。' },
        { text: '要到 3,800 token 左右，接近一格的上限', why: '到 3,800 時差距已經只剩 1.3 倍左右，早就跨過 2 倍了。' },
        { text: '永遠不會，包廂制一定多配兩倍以上', why: '請求越長，包廂被用掉的比例越高，差距會一路縮小。' },
      ],
      answer: 1,
      hint: '可以先在下面的試算工具設成 8 個請求、「很參差」、沒有共用開頭，再拉平均長度，看拉桿下面那行的倍數。',
      explain: () => {
        const at = [400, 1000, 2000, 2100, 3800].map((m) => `${fmt(m)}：${allocate({ n: 8, mean: m, spread: 0.6 }).ratio.toFixed(2)} 倍`).join('、');
        let cross = null;
        for (let m = 100; m <= 3900; m += 20) if (allocate({ n: 8, mean: m, spread: 0.6 }).ratio < 2) { cross = m; break; }
        return `照這個工具算：${at}${cross ? `，在 ${fmt(cross)} token 左右跨過 2 倍` : ''}。倍數大約等於「一格的容量 ÷ 平均長度」。這條線就是選型的分水嶺：<strong>短而多的請求（聊天、短問短答）差最多，長而滿的請求差最少。</strong>`;
      },
      tip: '把平均長度往左右拉，看拉桿下面那行的倍數在哪裡跨過 2 倍。',
      case: { n: 8, m: 2200, s: 0.6, p: 0 },
    },
    {
      title: '共用開頭、人變多',
      q: '每個請求開頭都掛著同一段 800 token 的系統提示（system prompt），自己的部分平均 460 token。同時的請求從 5 個變成 20 個，包廂制要多配的倍數會怎樣？',
      options: [
        { text: '變大：人越多，差距越大', why: '拼桌制的共用開頭只存一份，人再多也只多這一份；包廂制每格各存一份。' },
        { text: '不變：每個人的請求一樣長，倍數就一樣', why: '沒有共用開頭時倍數幾乎不動；但有了共用開頭，拼桌制那 800 token 只存一份，人越多省越多。' },
        { text: '變小：人多了，包廂比較容易用滿', why: '包廂制每格的用量跟人數無關，人多不會讓每一格更滿。' },
      ],
      answer: 0,
      hint: '想想那 800 token：拼桌制存幾份？包廂制存幾份？人從 5 個變 20 個，哪一邊多出來的比較多？',
      explain: () => {
        const a = allocate({ n: 5, mean: 460, spread: 0.6, prefix: PREFIX });
        const b = allocate({ n: 20, mean: 460, spread: 0.6, prefix: PREFIX });
        return `5 個請求時包廂制要配拼桌制的 ${a.ratio.toFixed(1)} 倍，20 個時 <strong>${b.ratio.toFixed(1)} 倍</strong>。能共用，是因為記憶體一塊一塊發：這就是表上「長系統提示一直重複用 → vLLM」那一格在講的事。`;
      },
      tip: () => {
        const [lo, hi] = q3range();
        return `對照看看：把「每個請求開頭共用的系統提示」切回「沒有」，再拉人數，倍數只在 ${lo}–${hi} 倍之間小幅晃動（請求長度的排法跟著人數變），不會跟著人數一路變大。`;
      },
      case: { n: 20, m: 460, s: 0.6, p: PREFIX },
    },
  ];

  // ───── 題組 ─────
  const N = questions.length;
  const blank = () => ({ tries: [], revealed: false, seen: false });
  const okQ = (s, q) => s && Array.isArray(s.tries) && s.tries.length <= 2
    && s.tries.every((t) => Number.isInteger(t) && t >= 0 && t < q.options.length)
    && typeof s.revealed === 'boolean' && typeof s.seen === 'boolean';
  const store = ctx.persist('predict', {
    default: { cur: 0, qs: questions.map(blank) },
    validate: (s) => s && Number.isInteger(s.cur) && s.cur >= 0 && s.cur < N && Array.isArray(s.qs) && s.qs.length === N && s.qs.every((x, i) => okQ(x, questions[i])),
    version: 2,
  });
  // 每次載入各題選項打亂順序（存的是原始索引，不受順序影響）
  const orders = questions.map((q) => {
    const a = q.options.map((_, i) => i);
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  });
  const last = (s) => s.tries[s.tries.length - 1];
  const isDone = (s, q) => s.revealed || last(s) === q.answer || s.tries.length >= 2;
  const isScored = (s, q) => isDone(s, q) && !s.seen && !s.revealed && s.tries.includes(q.answer);

  const tabs = choiceGroup(questions.map((q, i) => ({ id: String(i), label: `第 ${i + 1} 題：${q.title}` })), {
    label: '選一題', variant: 'pill', value: String(store.get().cur),
    onChange: (id) => {
      const st = store.get();
      if (id == null) { tabs.set(String(st.cur)); return; }
      const i = Number(id);
      store.set({ ...st, cur: i });
      if (isDone(st.qs[i], questions[i])) setTo(questions[i].case);
      render();
    },
  });
  const qText = h('p', {});
  const opts = h('ul', { class: 'pr-opts', role: 'group', 'aria-label': '選一個答案' });
  const fb = note({ tone: 'info', html: '' });
  const ptr = h('div', { class: 'sj-ptr' });
  const count = h('small', {});
  const reset = h('button', {
    type: 'button', class: 'ac-btn ac-btn--sm',
    onclick: () => {
      const st = store.get();
      store.set({ ...st, qs: st.qs.map((s, i) => ({ tries: [], revealed: false, seen: s.seen || isDone(s, questions[i]) })) });
      render();
    },
  }, '全部重來');

  el.append(h('div', { class: 'pr sj' },
    tabs.el,
    h('div', { class: 'pr-q' }, qText, opts, fb, ptr),
    h('div', { class: 'pr-tool' }, h('p', { class: 'pr-toolhead' }, '試算工具：同一批請求，兩種發法各要配多少記憶體'), tool),
    h('div', { class: 'pr-foot' }, count, reset)));

  function setQ(i, s) {
    const st = store.get();
    const qs = st.qs.slice();
    qs[i] = s;
    store.set({ ...st, qs });
  }
  function pick(oi) {
    const { cur, qs } = store.get();
    const s = qs[cur];
    const q = questions[cur];
    if (isDone(s, q) || s.tries.includes(oi)) return;
    const ns = { ...s, tries: [...s.tries, oi] };
    setQ(cur, ns);
    if (isDone(ns, q)) setTo(q.case);
    render();
  }
  function revealNow() {
    const { cur, qs } = store.get();
    setQ(cur, { ...qs[cur], revealed: true });
    setTo(questions[cur].case);
    render();
  }

  function drawPointer() {
    const { cur, qs } = store.get();
    const q = questions[cur];
    if (!isDone(qs[cur], q)) { ptr.hidden = true; ptr.replaceChildren(); return; }
    ptr.hidden = false;
    const now = state();
    const tip = typeof q.tip === 'function' ? q.tip() : q.tip;
    if (same(now, q.case)) {
      ptr.replaceChildren(h('p', { html: `下面的試算工具現在就是這題的情況（${describe(now)}）：${verdict(calc(now))}。${tip}` }));
    } else {
      ptr.replaceChildren(
        h('p', {}, `下面的試算工具現在是 ${describe(now)}，不是這題的情況：${verdict(calc(now))}。`),
        h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { setTo(q.case); drawPointer(); } }, '把工具設回這題的情況'),
        h('p', {}, tip));
    }
  }

  function render() {
    const { cur, qs } = store.get();
    const q = questions[cur];
    const s = qs[cur];
    const done = isDone(s, q);
    tabs.set(String(cur));
    qText.innerHTML = inlineMd(q.q);

    opts.replaceChildren(...orders[cur].map((oi) => {
      const o = q.options[oi];
      const tried = s.tries.includes(oi);
      let tag = '';
      if (done && oi === q.answer) tag = '正解';
      else if (tried) tag = done ? '你選的' : '不對';
      return h('li', {}, h('button', {
        type: 'button', class: `ac-btn${done && oi === q.answer ? ' sj-ans' : ''}`,
        'aria-pressed': String(tried), disabled: done || tried, onclick: () => pick(oi),
      }, h('span', { html: inlineMd(o.text) }), tag ? h('span', { class: 'sj-tag' }, `（${tag}）`) : null));
    }));

    const ansText = `「${inlineMd(q.options[q.answer].text)}」`;
    if (!done && s.tries.length === 0) {
      fb.say(s.seen
        ? '<p>這題你之前看過答案；可以再選一次複習，但不計分。</p>'
        : '<p>先選一個答案。第一次答錯會先給一個提示，讓你再選一次；答對或看過答案之後，下面的試算工具會設成這題的情況。</p>', 'info');
    } else if (!done) {
      const box = h('div', {},
        h('p', { html: `<strong>還不對。</strong>提示：${inlineMd(q.hint)}` }),
        h('div', { class: 'sj-fbtools' }, h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: revealNow }, '看答案')));
      fb.say(box, 'warn');
    } else {
      const lp = last(s);
      let head;
      let tone;
      if (s.seen) { head = lp === q.answer ? `和答案一致。這題你之前看過答案，這次不計分。` : `答案是${ansText}。這題你之前看過答案，這次不計分。`; tone = 'info'; }
      else if (!s.revealed && lp === q.answer) { head = s.tries.length === 1 ? '<strong>答對了。</strong>' : '<strong>這次對了。</strong>'; tone = 'ok'; }
      else if (s.revealed) { head = `答案是${ansText}。`; tone = 'info'; }
      else { head = `<strong>還是不對。</strong>答案是${ansText}。`; tone = 'bad'; }
      const parts = [`<p>${head}</p>`];
      const wrong = s.tries.filter((t) => t !== q.answer);
      for (const t of wrong) parts.push(`<p>你選的「${inlineMd(q.options[t].text)}」：${inlineMd(q.options[t].why)}</p>`);
      parts.push(`<p>${wrong.length ? '正解的理由：' : ''}${inlineMd(q.options[q.answer].why)}</p>`);
      parts.push(`<p>${q.explain()}</p>`);
      fb.say(parts.join(''), tone);
    }
    drawPointer();

    const scored = qs.filter((x, i) => isScored(x, questions[i])).length;
    const tried = qs.filter((x) => x.tries.length || x.revealed).length;
    const anySeen = qs.some((x) => x.seen);
    count.textContent = `答對 ${scored}／${N} 題（作答 ${tried} 題）${anySeen ? '；看過答案後重答的題目不計分' : ''}`;
    reset.disabled = tried === 0;
  }

  onToolChange = drawPointer;
  draw();
  render();
  // 重新打開頁面時，已作答的那一題把工具設回那個情況
  { const { cur, qs } = store.get(); if (isDone(qs[cur], questions[cur])) { setTo(questions[cur].case); drawPointer(); } }
}
