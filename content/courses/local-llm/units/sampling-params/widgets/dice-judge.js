// 取樣參數：三題先猜再算，沿用舊實驗場的三個挑戰（temperature 拉到兩端、top_p=0.9 砍掉誰、兩種 penalty 寫長了誰失效）。
// 五個候選字的 logit 與八個評論詞的機率都照課文（notebook 的 LOGITS、GEN_BASE）；penalty 的生成迴圈真的照公式抽樣，
// 200 條序列、寫 80 步、固定亂數種子。改題目或數字時，unit.md 裡 <ac-widget> 的替代說明要一起改。
import { predictSet, slider, bar, SLIDER_CSS } from '../../_shared/predict.js';

const WORDS = ['好', '不錯', '熱', '冷', '量子'];
const LOGITS = [0.45, 0.25, 0.15, 0.10, 0.005].map(Math.log);
const GEN = [0.42, 0.16, 0.12, 0.10, 0.08, 0.06, 0.04, 0.02].map(Math.log);
const pct = (x) => (x > 0 && x < 0.0005 ? '約 0%' : `${(x * 100).toFixed(x < 0.01 ? 2 : 1)}%`);

function softmax(logits, t) {
  const z = logits.map((x) => x / Math.max(t, 1e-6));
  const m = Math.max(...z);
  const e = z.map((x) => Math.exp(x - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / s);
}

// top_p：由大到小累加，累積第一次跨過 p 的那個字為止都留，其餘變 0，留下的重新歸一化
function nucleus(probs, p) {
  const order = probs.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]);
  const keep = new Set();
  let acc = 0;
  for (const [x, i] of order) { keep.add(i); acc += x; if (acc >= p) break; }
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

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  ctx.css(SLIDER_CSS);
  ctx.css('.dj-cut .pr-bar > span > span { text-decoration: line-through; color: var(--ac-fg-muted); }');

  // 試算工具一：temperature 與 top_p
  const update = () => { draw(); set.refresh(); };
  const temp = slider(ctx, { label: 'temperature', min: 0.05, max: 2, step: 0.05, value: 1, fmt: (v) => v.toFixed(2), onInput: update });
  const topP = slider(ctx, { label: 'top_p', min: 0.5, max: 1, step: 0.01, value: 1, fmt: (v) => v.toFixed(2), onInput: update });
  const bars = WORDS.map((w) => bar(ctx, w, 'pr-used'));
  const sum = h('p', { class: 'pr-sum', role: 'status' });
  const tool = h('div', {},
    h('div', { class: 'pr-ctrls' }, temp.el, topP.el),
    h('p', { class: 'pr-fine' }, '模型讀完「今天天氣真」之後，五個候選字的機率（課文第 01 節那一組）：'),
    bars.map((b) => b.el), sum);
  const probs = () => nucleus(softmax(LOGITS, temp.get()), topP.get());
  function draw() {
    const p = probs();
    bars.forEach((b, i) => {
      const cut = !p.keep.has(i);
      b.update(cut ? '0%（砍掉了）' : pct(p[i]), p[i]);
      b.el.classList.toggle('dj-cut', cut);
    });
    const kept = p.keep.size;
    const q = p.keep.has(4) ? pct(p[4]) : '0%，被 top_p 砍掉、抽不到了';
    sum.textContent = `「量子」現在是 ${q}。名單上留 ${kept} 個字，加起來 100%。`;
  }
  const setTo = (t, tp) => { temp.set(t); topP.set(tp); draw(); };

  // 試算工具二：兩種 penalty 寫長之後
  const results = Object.fromEntries(PEN.map((x) => [x.id, generate(x.f, x.p)]));
  const bEarly = bar(ctx, '前 20 步：最常出現字佔比', 'pr-a');
  const bLate = bar(ctx, '後 60 步：最常出現字佔比', 'pr-b');
  const penSum = h('p', { class: 'pr-sum', role: 'status' });
  let penCur = 'none';
  const penPick = choiceGroup(PEN, { label: 'penalty 設定', variant: 'seg', value: penCur, onChange: (id) => { if (id == null) return; penCur = id; drawPen(); } });
  function drawPen() {
    const r = results[penCur];
    bEarly.update(r.early.toFixed(3), r.early / 0.5);
    bLate.update(r.late.toFixed(3), r.late / 0.5);
    const base = results.none;
    penSum.textContent = penCur === 'none'
      ? `沒有 penalty：前段 ${base.early.toFixed(3)}、後段 ${base.late.toFixed(3)}，這是對照組。`
      : `跟都不開比：前段 ${base.early.toFixed(3)} → ${r.early.toFixed(3)}，後段 ${base.late.toFixed(3)} → ${r.late.toFixed(3)}。`;
  }
  const penTool = h('div', {},
    h('p', { class: 'pr-fine' }, '寫餐廳評論，八個候選詞；每一步照扣分後的機率抽一個詞、次數加一，連寫 80 步，200 條取平均。佔比越低越不跳針。'),
    penPick.el, bEarly.el, bLate.el, penSum);

  const questions = [
    {
      title: 'temperature 拉到兩端',
      q: '同一組候選字，temperature 從 **0.05** 拉到 **2.0**。最冷門的「量子」會怎樣？',
      options: [
        { text: '一直接近 0：機率那麼小，怎麼調都抽不到', why: 'temperature 只把機率壓小或放大，不會砍掉任何字；T 拉大，冷門字的機率就被放大。' },
        { text: '從幾乎 0 變成 3% 多，比 T=1 時多好幾倍', why: 'T 在分母：T 大，字和字之間的差距被抹平，冷門字中獎的機率就變大。' },
        { text: '變成第一名', why: 'T 再大也只是把差距抹平，原本的順序不會倒過來。' },
      ],
      answer: 1,
      explain: () => {
        const lo = softmax(LOGITS, 0.05)[4];
        const mid = softmax(LOGITS, 1)[4];
        const hi = softmax(LOGITS, 2)[4];
        return `算出來：T=0.05 時「量子」是 ${pct(lo)}、T=1 是 ${pct(mid)}、T=2 是 <strong>${pct(hi)}</strong>。「調高比較有創意」就是把爛選項的中獎機率放大。要每次都一樣的工作（抽欄位、分類、寫程式），就請 AI 把 temperature 設低（例如 0）。`;
      },
      apply: () => setTo(2, 1),
    },
    {
      title: 'top_p = 0.9',
      q: 'temperature 放回 1，**top_p 設成 0.9**。「量子」的機率會變成多少？',
      options: [
        { text: '比 0.52% 再小一點', why: '「壓小」是 temperature 的做法；top_p 是改名單，名單外的字直接出局。' },
        { text: '剛好 0，其他四個重新分配、加起來 100%', why: '前四個字累積已經跨過 0.9，「量子」在名單外，抽不到了。' },
        { text: '不變，top_p 只影響前幾名', why: 'top_p 砍的正好是排在後面、長尾的那些字。' },
      ],
      answer: 1,
      explain: () => {
        const p = nucleus(softmax(LOGITS, 1), 0.9);
        const p88 = nucleus(softmax(LOGITS, 1), 0.88);
        const gone = WORDS.filter((_, i) => !p88.keep.has(i) && i !== 4).join('、');
        return `算出來：「好」${pct(p[0])}、「不錯」${pct(p[1])}、「熱」${pct(p[2])}、「冷」${pct(p[3])}、「量子」<strong>0%</strong>，每個都比原本大一點。再把 top_p 拉到 0.88，被砍掉的會是「${gone}」：門檻只差一點，名單就短一個。這就是為什麼 temperature 和 top_p 只調一個。`;
      },
      apply: () => setTo(1, 0.9),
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
      explain: () => {
        const { none, freq, pres } = results;
        return `實際寫出來：都不開時後段 ${none.late.toFixed(3)}；frequency 0.5 後段壓到 ${freq.late.toFixed(3)}；presence 0.5 後段是 <strong>${pres.late.toFixed(3)}</strong>，幾乎回到沒開的樣子。所以長文跳針時，請 AI 開的是 frequency_penalty；presence_penalty 是「換點沒講過的詞」用的。下面可以切換三種設定對照。`;
      },
      apply: () => { penCur = 'pres'; penPick.set('pres'); drawPen(); },
      panel: penTool,
      panelTitle: '試算工具：連寫 80 步，前段和後段各有多跳針',
    },
  ];

  draw();
  drawPen();
  const set = predictSet(ctx, { questions, tool, toolTitle: '試算工具：拉 temperature 與 top_p，看五個候選字的機率' });
}
