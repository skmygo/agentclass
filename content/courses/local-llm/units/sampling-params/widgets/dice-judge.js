// 取樣參數：三題先猜再算，沿用舊實驗場的三個挑戰（temperature 拉到兩端、top_p=0.9 砍掉誰、兩種 penalty 寫長了誰失效）。
// 五個候選字的 logit 與八個評論詞的機率都照課文（notebook 的 LOGITS、GEN_BASE）；penalty 的生成迴圈真的照公式抽樣，
// 200 條序列、寫 80 步、固定亂數種子。改題目或數字時，unit.md 裡 <ac-widget> 的替代說明要一起改。
//
// 題組邏輯原本用 ../../_shared/predict.js 的 predictSet；這個單元改成自己的版本（其他單元仍用共用版）：
// - 第一次答錯只給提示、可以再選一次；答對、第二次答錯或按「看答案」之後就鎖住，這時才把工具設成這題的情況。
// - 看過答案後按「全部重來」再答，不再寫「答對了」，也不計分；重來時工具回到起始狀態，答案不會留在畫面上。
// - 選項每次載入打亂順序；說明、提示不用「第幾個」指選項。
// - 解說裡講到試算工具現況的句子，都從工具目前的狀態算出來。
// - 每個控制項正下方有一行跟著變的結論（含整體結果），手機上不用往下捲。
import { slider, bar, SLIDER_CSS } from '../../_shared/predict.js';

const WORDS = ['好', '不錯', '熱', '冷', '量子'];
const LOGITS = [0.45, 0.25, 0.15, 0.10, 0.005].map(Math.log);
const GEN = [0.42, 0.16, 0.12, 0.10, 0.08, 0.06, 0.04, 0.02].map(Math.log);
const pct = (x) => (x > 0 && x < 0.0005 ? '約 0%' : `${(x * 100).toFixed(x < 0.01 ? 2 : 1)}%`);
const eq = (a, b) => Math.abs(a - b) < 1e-9;

function softmax(logits, t) {
  const z = logits.map((x) => x / Math.max(t, 1e-6));
  const m = Math.max(...z);
  const e = z.map((x) => Math.exp(x - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / s);
}

// top_p：由大到小累加，累積第一次跨過 p 的那個字為止都留，其餘變 0，留下的重新分配、加起來 100%
function nucleus(probs, p) {
  const order = probs.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]);
  const keep = new Set();
  let acc = 0;
  // p = 1 時整排都留：T 很小時前幾名加起來在浮點數上就等於 1，不能因此把最後的字算成砍掉
  for (const [x, i] of order) { keep.add(i); acc += x; if (p < 1 && acc >= p) break; }
  const s = probs.reduce((a, x, i) => a + (keep.has(i) ? x : 0), 0);
  const out = probs.map((x, i) => (keep.has(i) ? x / s : 0));
  out.keep = keep;
  return out;
}

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 照課文的公式一步一步寫：logit' = logit − freq × 出現次數 − pres × 出現過嗎；回傳前 20 步與後 60 步「最常出現字佔比」的平均
function generate(freq, pres, { steps = 80, cut = 20, nSeq = 200, seed = 7 } = {}) {
  const r = rng(seed);
  let early = 0;
  let late = 0;
  for (let s = 0; s < nSeq; s += 1) {
    const c = Array(GEN.length).fill(0);
    const ce = Array(GEN.length).fill(0);
    const cl = Array(GEN.length).fill(0);
    for (let t = 0; t < steps; t += 1) {
      const p = softmax(GEN.map((x, i) => x - freq * c[i] - pres * (c[i] > 0 ? 1 : 0)), 1);
      let u = r();
      let k = 0;
      while (k < p.length - 1 && u >= p[k]) { u -= p[k]; k += 1; }
      c[k] += 1;
      (t < cut ? ce : cl)[k] += 1;
    }
    early += Math.max(...ce) / cut;
    late += Math.max(...cl) / (steps - cut);
  }
  return { early: early / nSeq, late: late / nSeq };
}

const PEN = [
  { id: 'none', label: '都不開', f: 0, p: 0 },
  { id: 'freq', label: 'frequency 0.5', f: 0.5, p: 0 },
  { id: 'pres', label: 'presence 0.5', f: 0, p: 0.5 },
];
const PEN_LABEL = Object.fromEntries(PEN.map((x) => [x.id, x.label]));
const START = { t: 1, tp: 1, pen: 'none' };
const BASE_Q = softmax(LOGITS, 1)[4];

const CSS = `
.pr { display: grid; gap: .85rem; line-height: 1.6; }
.pr p { margin: 0; }
.pr-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.pr-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.pr-opts .ac-btn { width: 100%; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.pr-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.pr-opts .ac-btn:disabled { opacity: 1; cursor: default; }
.pr-opts .ac-btn.dj-ans { border-color: var(--ac-ok); }
.dj-tag { margin-left: .4rem; font-size: .84rem; font-weight: 400; color: var(--ac-fg-muted); white-space: nowrap; }
.ac-wnote p + p { margin-top: .35rem; }
.dj-fbtools { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .45rem; }
.dj-ptr { font-size: .92rem; display: grid; gap: .4rem; justify-items: start; }
.dj-ptr[hidden] { display: none; }
.pr-tool { display: grid; gap: .7rem; padding-top: .2rem; }
.pr-toolhead { font-size: .9rem; color: var(--ac-fg-muted); }
.pr-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.pr-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
.dj .ac-btn, .dj .ac-choice__btn { min-height: 44px; }
.dj .pr-slider input[type="range"] { min-height: 44px; }
.dj-ctrl { display: grid; gap: .25rem; align-content: start; }
.dj-live { margin: 0; padding: .3rem .55rem; border-left: 3px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .88rem; line-height: 1.5; }
.dj-cut .pr-bar > span > span, .dj-cut > span > span { text-decoration: line-through; color: var(--ac-fg-muted); }
`;

export function mount(el, ctx) {
  const { h, choiceGroup, note, inlineMd } = ctx.lib;
  ctx.css(SLIDER_CSS + CSS);

  let onToolChange = () => {};
  // autoSet：工具目前的狀態是不是作答後自動設的（讀者還沒自己動過）
  let autoSet = false;

  // ───── 試算工具一：temperature 與 top_p ─────
  const update = () => { autoSet = false; draw(); onToolChange(); };
  const temp = slider(ctx, { label: 'temperature', min: 0.05, max: 2, step: 0.05, value: START.t, fmt: (v) => v.toFixed(2), onInput: update });
  const topP = slider(ctx, { label: 'top_p', min: 0.5, max: 1, step: 0.01, value: START.tp, fmt: (v) => v.toFixed(2), onInput: update });
  const liveT = h('p', { class: 'dj-live' });
  const liveP = h('p', { class: 'dj-live' });
  const bars = WORDS.map((w) => bar(ctx, w, 'pr-used'));
  const sum = h('p', { class: 'pr-sum', role: 'status' });
  const tool = h('div', {},
    h('div', { class: 'pr-ctrls' },
      h('div', { class: 'dj-ctrl' }, temp.el, liveT),
      h('div', { class: 'dj-ctrl' }, topP.el, liveP)),
    h('p', { class: 'pr-fine' }, '模型讀完「今天天氣真」之後，五個候選字的機率（課文第 01 節那一組）：'),
    bars.map((b) => b.el), sum);

  const tState = () => ({ t: temp.get(), tp: topP.get() });
  const calcP = (c = tState()) => nucleus(softmax(LOGITS, c.t), c.tp);
  const qText = (p) => (p.keep.has(4) ? pct(p[4]) : '0%（被 top_p 砍掉、抽不到了）');

  function draw() {
    const c = tState();
    const raw = softmax(LOGITS, c.t);
    const p = calcP(c);
    bars.forEach((b, i) => {
      const cut = !p.keep.has(i);
      b.update(cut ? '0%（砍掉了）' : pct(p[i]), p[i]);
      b.el.classList.toggle('dj-cut', cut);
    });

    // temperature 下面：這顆拉桿對「量子」做了什麼，再加上 top_p 之後的整體結果
    const q0 = raw[4];
    let cmp;
    if (eq(c.t, 1)) cmp = '和課文第 01 節那一組一樣';
    else if (q0 > BASE_Q) cmp = `是 T=1 時的 ${(q0 / BASE_Q).toFixed(1)} 倍`;
    else cmp = `比 T=1 時的 ${pct(BASE_Q)} 小`;
    const tail = p.keep.has(4)
      ? `加上 top_p=${c.tp.toFixed(2)} 之後，「好」${pct(p[0])}、「量子」${pct(p[4])}。`
      : `可是 top_p=${c.tp.toFixed(2)} 把它砍掉了，現在是 0%；「好」${pct(p[0])}。`;
    liveT.textContent = `T=${c.t.toFixed(2)}：只看 temperature，「量子」是 ${pct(q0)}，${cmp}。${tail}`;

    // top_p 下面：名單留誰、砍誰
    const kept = WORDS.filter((_, i) => p.keep.has(i));
    const gone = WORDS.filter((_, i) => !p.keep.has(i));
    liveP.textContent = `top_p=${c.tp.toFixed(2)}：名單留 ${kept.length} 個字（${kept.join('、')}）`
      + (gone.length ? `，砍掉「${gone.join('、')}」` : '，一個都沒砍')
      + `。「量子」現在是 ${qText(p)}。`;

    sum.textContent = `「量子」現在是 ${qText(p)}。名單上留 ${kept.length} 個字，加起來 100%。`;
  }

  // ───── 試算工具二：兩種 penalty 寫長之後 ─────
  const results = Object.fromEntries(PEN.map((x) => [x.id, generate(x.f, x.p)]));
  const bEarly = bar(ctx, '前 20 步：最常出現字佔比', 'pr-a');
  const bLate = bar(ctx, '後 60 步：最常出現字佔比', 'pr-b');
  const penSum = h('p', { class: 'pr-sum', role: 'status' });
  const livePen = h('p', { class: 'dj-live' });
  let penCur = START.pen;
  const penPick = choiceGroup(PEN, {
    label: 'penalty 設定', variant: 'seg', value: penCur,
    onChange: (id) => { if (id == null) { penPick.set(penCur); return; } penCur = id; autoSet = false; drawPen(); onToolChange(); },
  });
  // 和都不開比，後段差多少；差不到 0.02 就說幾乎沒變。
  // 第 3 題作答（或看答案）之前只列數字，不下「等於沒扣」「低了幾 %」這類結論，免得答案先露出來。
  let penJudged = () => true;
  const lateEffect = (id) => {
    if (!penJudged()) return `前段 ${results[id].early.toFixed(3)}、後段 ${results[id].late.toFixed(3)}；都不開的後段是 ${results.none.late.toFixed(3)}`;
    const d = results.none.late - results[id].late;
    if (Math.abs(d) < 0.02) return `後段 ${results[id].late.toFixed(3)}，和都不開的 ${results.none.late.toFixed(3)} 幾乎一樣，寫長之後等於沒扣`;
    if (d > 0) return `後段壓到 ${results[id].late.toFixed(3)}，比都不開的 ${results.none.late.toFixed(3)} 低了 ${Math.round((d / results.none.late) * 100)}%`;
    return `後段 ${results[id].late.toFixed(3)}，反而比都不開的 ${results.none.late.toFixed(3)} 高`;
  };
  function drawPen() {
    const r = results[penCur];
    bEarly.update(r.early.toFixed(3), r.early / 0.5);
    bLate.update(r.late.toFixed(3), r.late / 0.5);
    const base = results.none;
    if (penCur === 'none') {
      livePen.textContent = `都不開：前段 ${base.early.toFixed(3)}、後段 ${base.late.toFixed(3)}，這是對照組。切到另外兩種，看後段那一條有沒有變短。`;
      penSum.textContent = `沒有 penalty：前段 ${base.early.toFixed(3)}、後段 ${base.late.toFixed(3)}，這是對照組。`;
    } else {
      livePen.textContent = `${PEN_LABEL[penCur]}：${lateEffect(penCur)}。`;
      penSum.textContent = `跟都不開比：前段 ${base.early.toFixed(3)} → ${r.early.toFixed(3)}，後段 ${base.late.toFixed(3)} → ${r.late.toFixed(3)}。`;
    }
  }
  const penTool = h('div', {},
    h('p', { class: 'pr-fine' }, '寫餐廳評論，八個候選詞；每一步照扣分後的機率抽一個詞、次數加一，連寫 80 步，200 條取平均。佔比越低越不跳針。'),
    h('div', { class: 'dj-ctrl' }, penPick.el, livePen), bEarly.el, bLate.el, penSum);

  function setTo(c) {
    if (c.t != null) temp.set(c.t);
    if (c.tp != null) topP.set(c.tp);
    if (c.pen != null) { penCur = c.pen; penPick.set(c.pen); }
    draw(); drawPen();
  }

  // ───── 三題 ─────
  const questions = [
    {
      title: 'temperature 拉到兩端',
      q: '同一組候選字，temperature 從 **0.05** 拉到 **2.0**。最冷門的「量子」會怎樣？',
      options: [
        { text: '一直接近 0：機率那麼小，怎麼調都抽不到', why: 'temperature 只把機率壓小或放大，不會砍掉任何字；T 拉大，冷門字的機率就被放大。' },
        { text: '從幾乎 0 變成 3% 多，比 T=1 時多好幾倍', why: 'T 在分母：T 大，字和字之間的差距被抹平，冷門字中獎的機率就變大。' },
        { text: '一路爬上去，最後變成第一名', why: 'T 再大也只是把差距抹平，原本的順序不會倒過來。' },
      ],
      answer: 1,
      hint: '回想第 02 節：T 在分母。T 變大時，字和字之間的差距是被放大，還是被抹平？',
      explain: () => {
        const lo = softmax(LOGITS, 0.05)[4];
        const hi = softmax(LOGITS, 2)[4];
        return `算出來：T=0.05 時「量子」是 ${pct(lo)}、T=1 是 ${pct(BASE_Q)}、T=2 是 <strong>${pct(hi)}</strong>（約 ${(hi / BASE_Q).toFixed(0)} 倍），而「好」在 T=2 時仍是 ${pct(softmax(LOGITS, 2)[0])}、排第一。「調高比較有創意」就是把爛選項的中獎機率放大。要每次都一樣的工作（抽欄位、分類、寫程式），就請 AI 把 temperature 設低（例如 0）。`;
      },
      tip: () => `想看兩端，top_p 留在 1.00，把 temperature 拉到最左（0.05）：「量子」那一條是 ${pct(softmax(LOGITS, 0.05)[4])}；再拉到最右（2.00）：變成 ${pct(softmax(LOGITS, 2)[4])}。`,
      case: { t: 2, tp: 1 },
      panel: 'p',
    },
    {
      title: 'top_p = 0.9',
      q: 'temperature 放回 1，**top_p 設成 0.9**。「量子」的機率會變成多少？',
      options: [
        { text: '比 0.52% 小一點，偶爾還抽得到', why: '「壓小」是 temperature 的做法；top_p 是改名單，名單外的字直接出局。' },
        { text: '剛好 0，再怎麼抽都抽不到', why: '前四個字累積已經跨過 0.9，「量子」在名單外，其他四個重新分配、加起來 100%。' },
        { text: '還是 0.52%，top_p 只動前幾名', why: 'top_p 砍的正好是排在後面、長尾的那些字。' },
      ],
      answer: 1,
      hint: '回想第 03 節：top_p 改的是每個字機率的大小，還是候選名單？名單外的字會怎樣？',
      explain: () => {
        const p = nucleus(softmax(LOGITS, 1), 0.9);
        return `算出來：「好」${pct(p[0])}、「不錯」${pct(p[1])}、「熱」${pct(p[2])}、「冷」${pct(p[3])}、「量子」<strong>0%</strong>，留下的四個重新分配、加起來 100%。`;
      },
      tip: () => {
        const p88 = nucleus(softmax(LOGITS, 1), 0.88);
        const gone = WORDS.filter((_, i) => !p88.keep.has(i) && i !== 4);
        return `再試試看：temperature 留在 1.00，把 top_p 拉到 0.88，「${gone.join('、')}」那一條也會變成「0%（砍掉了）」，名單只剩 ${p88.keep.size} 個字：門檻只差一點，名單就短一個。`;
      },
      case: { t: 1, tp: 0.9 },
      panel: 'p',
    },
    {
      title: '寫長了誰失效',
      q: '一篇長文一直重複同一個詞。兩種 penalty 各開 0.5、連寫 80 步，比較前 20 步和後 60 步。**哪一種到後段幾乎沒效果**？',
      options: [
        { text: 'frequency_penalty', why: 'frequency 按次數累加扣分，寫越長扣越重，後段反而壓得更低。' },
        { text: 'presence_penalty', why: '寫夠長之後每個詞都出現過，每個都被扣一樣多，等於沒扣。' },
        { text: '兩種都一樣有效', why: '兩種扣法不一樣：一個乘次數，一個只看出現過沒有。' },
      ],
      answer: 1,
      hint: '回想第 04 節的公式：寫到很長、八個詞都出現過以後，兩種扣法各會對每個詞扣多少？每個詞都被扣一樣多，機率還會變嗎？',
      explain: () => {
        const { none, freq, pres } = results;
        return `實際寫出來：都不開時後段 ${none.late.toFixed(3)}；frequency 0.5 後段壓到 ${freq.late.toFixed(3)}；presence 0.5 後段是 <strong>${pres.late.toFixed(3)}</strong>，幾乎回到沒開的樣子。所以長文跳針時，請 AI 開的是 frequency_penalty；presence_penalty 是「換點沒講過的詞」用的。`;
      },
      tip: () => `三種設定可以切換對照，看「後 60 步」那一條：frequency 0.5 是 ${results.freq.late.toFixed(3)}，presence 0.5 是 ${results.pres.late.toFixed(3)}，都不開是 ${results.none.late.toFixed(3)}。`,
      case: { pen: 'pres' },
      panel: 'pen',
    },
  ];
  const PANELS = {
    p: { el: tool, title: '試算工具：拉 temperature 與 top_p，看五個候選字的機率' },
    pen: { el: penTool, title: '試算工具：連寫 80 步，前段和後段各有多跳針' },
  };
  const same = (q) => (q.panel === 'pen' ? penCur === q.case.pen : eq(temp.get(), q.case.t) && eq(topP.get(), q.case.tp));
  const describe = (q) => {
    if (q.panel === 'pen') return `「${PEN_LABEL[penCur]}」：${penCur === 'none' ? `後段 ${results.none.late.toFixed(3)}，這是對照組` : lateEffect(penCur)}`;
    const p = calcP();
    return `temperature ${temp.get().toFixed(2)}、top_p ${topP.get().toFixed(2)}：「量子」${qText(p)}`;
  };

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
  const orders = questions.map((q) => {
    const a = q.options.map((_, i) => i);
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  });
  const last = (s) => s.tries[s.tries.length - 1];
  const isDone = (s, q) => s.revealed || last(s) === q.answer || s.tries.length >= 2;
  const isScored = (s, q) => isDone(s, q) && !s.seen && !s.revealed && s.tries.includes(q.answer);
  const applyCase = (q) => { setTo(q.case); autoSet = true; };
  // 切到還沒答完的題目時，工具若還停在別題自動設的答案上，就放回起始狀態，免得答案先露出來
  const clearAuto = () => { if (autoSet) { setTo(START); autoSet = false; } };

  const tabs = choiceGroup(questions.map((q, i) => ({ id: String(i), label: `第 ${i + 1} 題：${q.title}` })), {
    label: '選一題', variant: 'pill', value: String(store.get().cur),
    onChange: (id) => {
      const st = store.get();
      if (id == null) { tabs.set(String(st.cur)); return; }
      const i = Number(id);
      store.set({ ...st, cur: i });
      if (isDone(st.qs[i], questions[i])) applyCase(questions[i]); else clearAuto();
      render();
    },
  });
  const qEl = h('p', {});
  const opts = h('ul', { class: 'pr-opts', role: 'group', 'aria-label': '選一個答案' });
  const fb = note({ tone: 'info', html: '' });
  const ptr = h('div', { class: 'dj-ptr' });
  const toolHead = h('p', { class: 'pr-toolhead' });
  const toolSlot = h('div', {});
  const count = h('small', {});
  const reset = h('button', {
    type: 'button', class: 'ac-btn ac-btn--sm',
    onclick: () => {
      const st = store.get();
      store.set({ ...st, qs: st.qs.map((s, i) => ({ tries: [], revealed: false, seen: s.seen || isDone(s, questions[i]) })) });
      setTo(START); autoSet = false;
      render();
    },
  }, '全部重來');

  el.append(h('div', { class: 'pr dj' },
    tabs.el,
    h('div', { class: 'pr-q' }, qEl, opts, fb, ptr),
    h('div', { class: 'pr-tool' }, toolHead, toolSlot),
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
    if (isDone(ns, q)) applyCase(q);
    render();
  }
  function revealNow() {
    const { cur, qs } = store.get();
    setQ(cur, { ...qs[cur], revealed: true });
    applyCase(questions[cur]);
    render();
  }

  function drawPointer() {
    const { cur, qs } = store.get();
    const q = questions[cur];
    if (!isDone(qs[cur], q)) { ptr.hidden = true; ptr.replaceChildren(); return; }
    ptr.hidden = false;
    const tip = q.tip();
    if (same(q)) {
      ptr.replaceChildren(h('p', {}, `下面的試算工具現在就是這題的情況（${describe(q)}）。${tip}`));
    } else {
      ptr.replaceChildren(
        h('p', {}, `下面的試算工具現在是 ${describe(q)}，不是這題的情況。`),
        h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { applyCase(q); drawPointer(); } }, '把工具設回這題的情況'),
        h('p', {}, tip));
    }
  }

  function render() {
    const { cur, qs } = store.get();
    const q = questions[cur];
    const s = qs[cur];
    const done = isDone(s, q);
    tabs.set(String(cur));
    qEl.innerHTML = inlineMd(q.q);

    opts.replaceChildren(...orders[cur].map((oi) => {
      const o = q.options[oi];
      const tried = s.tries.includes(oi);
      let tag = '';
      if (done && oi === q.answer) tag = '正解';
      else if (tried) tag = done ? '你選的' : '不對';
      return h('li', {}, h('button', {
        type: 'button', class: `ac-btn${done && oi === q.answer ? ' dj-ans' : ''}`,
        'aria-pressed': String(tried), disabled: done || tried, onclick: () => pick(oi),
      }, h('span', { html: inlineMd(o.text) }), tag ? h('span', { class: 'dj-tag' }, `（${tag}）`) : null));
    }));

    const ansText = `「${inlineMd(q.options[q.answer].text)}」`;
    if (!done && s.tries.length === 0) {
      fb.say(s.seen
        ? '<p>這題你之前看過答案；可以再選一次複習，但不計分。</p>'
        : '<p>先選一個答案。第一次答錯會先給一個提示，讓你再選一次；答對或看過答案之後，下面的試算工具會設成這題的情況。</p>', 'info');
    } else if (!done) {
      const box = h('div', {},
        h('p', { html: `<strong>還不對。</strong>提示：${inlineMd(q.hint)}` }),
        h('div', { class: 'dj-fbtools' }, h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: revealNow }, '看答案')));
      fb.say(box, 'warn');
    } else {
      const lp = last(s);
      let head;
      let tone;
      if (s.seen) { head = lp === q.answer ? '和答案一致。這題你之前看過答案，這次不計分。' : `答案是${ansText}。這題你之前看過答案，這次不計分。`; tone = 'info'; }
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
    drawPen();

    const panel = PANELS[q.panel];
    if (toolSlot.firstChild !== panel.el) toolSlot.replaceChildren(panel.el);
    toolHead.textContent = panel.title;

    const scored = qs.filter((x, i) => isScored(x, questions[i])).length;
    const tried = qs.filter((x) => x.tries.length || x.revealed).length;
    const anySeen = qs.some((x) => x.seen);
    count.textContent = `答對 ${scored}／${N} 題（作答 ${tried} 題）${anySeen ? '；看過答案後重答的題目不計分' : ''}`;
    reset.disabled = tried === 0;
  }

  penJudged = () => { const st = store.get().qs[2]; return isDone(st, questions[2]); };
  onToolChange = drawPointer;
  draw();
  drawPen();
  render();
  // 重新打開頁面時，已作答的那一題把工具設回那個情況
  { const { cur, qs } = store.get(); if (isDone(qs[cur], questions[cur])) { applyCase(questions[cur]); drawPointer(); } }
}
