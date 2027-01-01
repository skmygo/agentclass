// LoRA：三題「先想再看」，沿用舊實驗場（tag legacy-2026-12-10 的 lesson.py）「你的實驗區」三個挑戰想練的觀念，
// 但題目改成交代與驗收的判斷（品質關卡要求），數字只放在揭曉與試算工具裡：
//   1. 卡裝不下全參數微調 → 請 AI 改用 LoRA、回報實際記憶體用量（工具：便利貼比全參數小多少）
//   2. 讀者自己要求把 r 加寬四倍、AI 照做 → 請它把新舊力道比給你看，想更用力調 α（工具：α、r 與力道）
//   3. 調語氣 vs 學整套新知識 → 講清楚是哪一種、請它比較幾個 r（工具：只留前 r 個方向的還原誤差）
// 算法來源：
//   - 參數量照 notebook 1️⃣：全參數微調 d×d，LoRA 2·d·r；記憶體以每個可訓練參數 12 bytes（梯度＋兩份優化器狀態，各 fp32）計，
//     d=4096 時 192 MiB 對 1.5 MiB，和課文第 02 節一致。
//   - 力道照 notebook 2️⃣ 的 ‖(α/r)·B·A‖：B、A 各格是常態亂數（標準差 0.02），期望值 = α·dim·0.02²／√r，
//     所以力道跟著 α／√r 走（課文第 02 節：α 加倍力道加倍、r 從 16 降到 4 力道也加倍）。這裡用期望值，
//     notebook 用一次亂數抽樣，倍數會差 1% 左右（例如 α=32、r=64：這裡 1.00 倍，notebook 與測驗第 2 題寫 0.99 倍）。
//   - 還原誤差照 notebook 3️⃣：64×64、四個方向（同一組 sin/cos 向量）疊起來後正規化，再加 (雜訊/64)×常態亂數；
//     只留前 r 個方向（奇異值）重建的相對誤差。亂數改用固定種子的 mulberry32（notebook 是 numpy，種子 7），
//     所以數字和 notebook 差零點幾個百分點（notebook：4.6%、4.6%、40.7%，純亂數 88.9%），畫面上取整數百分比。
// 改題目或數字時，unit.md 裡 <ac-widget> 的替代說明要一起改。
import { predictSet, slider, SLIDER_CSS } from '../../_shared/predict.js';

const fmt = (x) => Math.round(x).toLocaleString('en-US');

// ── 1. 參數量與記憶體 ──
export const fullParams = (d) => d * d;
export const loraParams = (d, r) => 2 * d * r;
const STATE_BYTES = 12;
export const mib = (n) => (n * STATE_BYTES) / 2 ** 20;
const fmtMib = (x) => (x >= 100 ? fmt(x) : x.toFixed(1));

// ── 2. 力道（對基準 α=16、r=16 的倍數）──
export const strengthRatio = (alpha, r) => (alpha / Math.sqrt(r)) / (16 / Math.sqrt(16));
export const paramRatio = (r) => r / 16;

// ── 3. 低秩還原誤差 ──
const N = 64;
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(r) {
  let u = 0;
  while (u === 0) u = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
}
// 奇異值：對 MᵀM 做 Jacobi 旋轉取特徵值，再開根號（64×64，瀏覽器裡幾毫秒）
function singular(M) {
  const A = Array.from({ length: N }, (_, i) => Float64Array.from({ length: N }, (_, j) => {
    let s = 0;
    for (let k = 0; k < N; k++) s += M[k][i] * M[k][j];
    return s;
  }));
  for (let sweep = 0; sweep < 30; sweep++) {
    let off = 0;
    for (let p = 0; p < N; p++) for (let q = p + 1; q < N; q++) off += A[p][q] ** 2;
    if (off < 1e-22) break;
    for (let p = 0; p < N - 1; p++) {
      for (let q = p + 1; q < N; q++) {
        const apq = A[p][q];
        if (Math.abs(apq) < 1e-300) continue;
        const th = (A[q][q] - A[p][p]) / (2 * apq);
        const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < N; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = c * a - s * b; A[k][q] = s * a + c * b; }
        for (let k = 0; k < N; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = c * a - s * b; A[q][k] = s * a + c * b; }
      }
    }
  }
  return Array.from({ length: N }, (_, i) => Math.sqrt(Math.max(0, A[i][i]))).sort((a, b) => b - a);
}
const T = Array.from({ length: N }, (_, i) => i / (N - 1));
const PI = Math.PI;
const U = [T.map((x) => Math.sin(PI * x)), T.map((x) => Math.cos(2 * PI * x)), T.map((x) => Math.sin(3 * PI * x)), T.map((x) => x - 0.5)];
const V = [T.map((x) => Math.cos(PI * x)), T.map((x) => Math.sin(2 * PI * x)), T.map((x) => x * x - 0.3), T.map((x) => Math.cos(4 * PI * x))];
const SEED = 3;
function taskMatrix(w, noise) {
  const M = Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => w.reduce((s, wk, k) => s + wk * U[k][i] * V[k][j], 0)));
  const norm = Math.sqrt(M.flat().reduce((s, x) => s + x * x, 0));
  const r = rng(SEED);
  return M.map((row) => row.map((x) => x / norm + (noise / N) * gauss(r)));
}
function randomMatrix() {
  const r = rng(SEED + 100);
  return Array.from({ length: N }, () => Array.from({ length: N }, () => gauss(r)));
}
export const SHAPES = [
  { id: 'typical', label: '少數方向為主（第 03 節那個）', w: [1, 0.55, 0.3, 0.15], noise: 0.05 },
  { id: 'even', label: '四個方向一樣重', w: [1, 1, 1, 1], noise: 0.05 },
  { id: 'noisy', label: '少數方向為主＋十倍雜訊', w: [1, 0.55, 0.3, 0.15], noise: 0.5 },
];
const svCache = new Map();
export function sv(id) {
  if (!svCache.has(id)) {
    const s = SHAPES.find((x) => x.id === id);
    svCache.set(id, singular(s ? taskMatrix(s.w, s.noise) : randomMatrix()));
  }
  return svCache.get(id);
}
// 只留前 k 個方向重建的相對誤差（0–1）
export function rankError(id, k) {
  const S = sv(id);
  const all = S.reduce((s, x) => s + x * x, 0);
  return Math.sqrt(S.slice(k).reduce((s, x) => s + x * x, 0) / all);
}
const pct = (e) => (e < 0.005 ? '不到 1%' : `${Math.round(e * 100)}%`);

const CSS = `
.lj-bar { display: grid; gap: .2rem; font-size: .92rem; }
.lj-bar > span { display: flex; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.lj-bar b { font-variant-numeric: tabular-nums; }
.lj-track { position: relative; height: 20px; border-radius: 4px; background: var(--ac-surface); border: 1px solid var(--ac-border-strong); overflow: hidden; }
.lj-track i { position: absolute; top: 0; bottom: 0; left: 0; min-width: 3px; background: var(--ac-border-strong); }
.lj-track i.lj-a { background: var(--ac-cat-1, var(--ac-accent)); }
.lj-track i.lj-b { background: var(--ac-cat-2, var(--ac-accent)); }
.lj-track i.lj-c { background: var(--ac-cat-3, var(--ac-ok)); }
.lj-track s { position: absolute; top: -1px; bottom: -1px; width: 2px; margin-left: -1px; background: var(--ac-fg); text-decoration: none; }
.lj-legend { font-size: .84rem; color: var(--ac-fg-muted); }
`;

// 一條橫條，可以加一條「基準」刻線（tick：0–1）
function ljBar(ctx, label, cls, tick = null) {
  const { h } = ctx.lib;
  const val = h('b', {});
  const fill = h('i', { class: cls });
  const track = h('div', { class: 'lj-track', 'aria-hidden': 'true' }, fill);
  if (tick != null) track.append(h('s', { style: `left:${tick * 100}%` }));
  return {
    el: h('div', { class: 'lj-bar' }, h('span', {}, h('span', {}, label), val), track),
    update(text, frac) { val.textContent = text; fill.style.width = `${Math.max(0, Math.min(1, frac)) * 100}%`; },
  };
}

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  ctx.css(SLIDER_CSS);
  ctx.css(CSS);

  // ── 工具一：便利貼有多小 ──
  const TOP = fullParams(8192);
  const update1 = () => { draw1(); set.refresh(); };
  const dS = slider(ctx, { label: '方陣邊長 d', min: 512, max: 8192, step: 512, value: 4096, fmt: (v) => fmt(v), onInput: update1 });
  const rS = slider(ctx, { label: '便利貼寬度 r', min: 1, max: 64, value: 16, fmt: (v) => String(v), onInput: update1 });
  const bFull = ljBar(ctx, '全參數微調（整個 d×d）', 'lj-a');
  const bLora = ljBar(ctx, 'LoRA 便利貼（B 加 A）', 'lj-b');
  const sum1 = h('p', { class: 'pr-sum', role: 'status' });
  function draw1() {
    const d = dS.get(), r = rS.get();
    const f = fullParams(d), l = loraParams(d, r);
    bFull.update(`${fmt(f)} 個（約 ${fmtMib(mib(f))} MiB）`, f / TOP);
    bLora.update(`${fmt(l)} 個（約 ${fmtMib(mib(l))} MiB）`, l / TOP);
    const x = f / l;
    sum1.textContent = `d = ${fmt(d)}、r = ${r}：便利貼要訓練的參數是全參數微調的 1／${Number.isInteger(x) ? fmt(x) : x.toFixed(1)}，也就是小 ${Number.isInteger(x) ? fmt(x) : x.toFixed(1)} 倍。`;
  }
  const tool1 = h('div', {},
    h('p', { class: 'pr-fine' }, 'd 是模型每一層那個 d×d 方陣的邊長，模型越大 d 越大；r 是便利貼的寬度（B 是 d×r、A 是 r×d）。算的是一層裡的一個矩陣。'),
    h('div', { class: 'pr-ctrls' }, dS.el, rS.el),
    bFull.el, bLora.el, sum1,
    h('p', { class: 'pr-fine' }, '橫條的全長是 d = 8,192 時的全參數微調。括號裡的記憶體是訓練時為這些參數多帶的梯度與優化器狀態，照第 02 節同一個比例換算（16,777,216 個 ↔ 192 MiB）。'));

  // ── 工具二：力道與參數量 ──
  const MAXR = 4;
  const update2 = () => { draw2(); set.refresh(); };
  const aS = slider(ctx, { label: '力道旋鈕 α', min: 1, max: 64, value: 16, fmt: (v) => String(v), onInput: update2 });
  const r2S = slider(ctx, { label: '便利貼寬度 r', min: 1, max: 64, value: 16, fmt: (v) => String(v), onInput: update2 });
  const bStr = ljBar(ctx, '更新力道', 'lj-a', 1 / MAXR);
  const bPar = ljBar(ctx, '可訓練參數', 'lj-b', 1 / MAXR);
  const sum2 = h('p', { class: 'pr-sum', role: 'status' });
  function draw2() {
    const a = aS.get(), r = r2S.get();
    const s = strengthRatio(a, r), p = paramRatio(r);
    bStr.update(`基準的 ${s.toFixed(2)} 倍`, s / MAXR);
    bPar.update(`基準的 ${p.toFixed(2)} 倍`, p / MAXR);
    const same = Math.abs(s - 1) <= 0.05;
    sum2.textContent = `α = ${a}、r = ${r}：係數 α/r = ${(a / r).toFixed(3)}。${same ? '力道跟基準差不多' : s > 1 ? '力道比基準強' : '力道比基準弱'}，參數量是基準的 ${p.toFixed(2)} 倍。`;
  }
  const tool2 = h('div', {},
    h('p', { class: 'pr-fine' }, '加回去的是 W′ = W + (α / r) × B·A。α 是控制力道的旋鈕（係數的分子）；r 是便利貼的寬度，也在係數的分母。基準是 α = 16、r = 16。'),
    h('div', { class: 'pr-ctrls' }, aS.el, r2S.el),
    bStr.el, bPar.el,
    h('p', { class: 'lj-legend' }, '直線是基準（1 倍），橫條全長是 4 倍。'),
    sum2,
    h('p', { class: 'pr-fine' }, '力道照第 02 節的關係算：α 加倍力道加倍；r 從 16 降到 4 力道加倍，反過來 r 變 4 倍力道掉一半。實驗場用一次亂數實際算，倍數會差 1% 左右（例如 α = 32、r = 64 在那裡是 0.99 倍）。'));

  // ── 工具三：只留前 r 個方向 ──
  let shape = 'typical';
  const update3 = () => { draw3(); set.refresh(); };
  const shapePick = choiceGroup(SHAPES.map((s) => ({ id: s.id, label: s.label })), {
    label: '這次更新的結構', variant: 'pill', value: shape, onChange: (id) => { if (id == null) return; shape = id; update3(); },
  });
  const kS = slider(ctx, { label: '只留前幾個方向（r）', min: 1, max: 32, value: 4, fmt: (v) => String(v), onInput: update3 });
  const bTask = ljBar(ctx, '這次的更新：還原誤差', 'lj-b');
  const bRand = ljBar(ctx, '純亂數矩陣：還原誤差', 'lj-a');
  const sum3 = h('p', { class: 'pr-sum', role: 'status' });
  function draw3() {
    const k = kS.get();
    const et = rankError(shape, k), er = rankError('random', k);
    bTask.update(pct(et), et);
    bRand.update(pct(er), er);
    sum3.textContent = `「${SHAPES.find((s) => s.id === shape).label}」只留前 ${k} 個方向：拼不回來的部分約 ${pct(et)}；純亂數矩陣還有 ${pct(er)}。`;
  }
  const tool3 = h('div', {},
    h('p', { class: 'pr-fine' }, '和第 03 節一樣是 64×64 的矩陣：四個方向疊起來，再加一點雜訊（沒有規律、往每個方向都亂動一點）。還原誤差是只用前 r 個方向拼回去，拼不回來的部分佔多少。'),
    shapePick.el, kS.el, bTask.el, bRand.el, sum3,
    h('p', { class: 'pr-fine' }, '這裡用另一組固定的亂數重算，所以和第 03 節、實驗場的數字（4.6%、88.9%）差零點幾個百分點，畫面上取整數。'));

  const questions = [
    {
      title: '卡裝不下',
      q: '你想讓模型學會公司的客服語氣，手上只有一張 24GB 的卡。AI 回報：全參數微調在這張卡上裝不下。你接下來怎麼跟 AI 說？',
      options: [
        { text: '「那就換一張更大的卡，再照原計畫做全參數微調」', why: '做得到，但要花錢買硬體。第 01 節說的是用「換方法」取代「換硬體」：LoRA 只訓練便利貼，記憶體需求小很多。' },
        { text: '「改用 LoRA，把 r 調到這張卡裝得下，並回報訓練時實際用了多少記憶體」', why: '第 01 節：LoRA 只要調 r 就能把需求壓到現有的卡裝得下。要它回報實際用量，你才知道真的裝得下、還留多少餘裕。' },
        { text: '「照樣做全參數微調，裝不下的部分放到 SSD 撐著」', why: '第 01 節：在 24GB 的卡上靠 SSD 卸載撐全參數微調，估計慢 5–10 倍；全參數微調也比較容易把模型練壞。' },
      ],
      answer: 1,
      explain: () => `背後的數字（一層裡的一個矩陣）：d = 4,096、r = 16 時，全參數微調要訓練 ${fmt(fullParams(4096))} 個參數、訓練時多帶約 ${fmtMib(mib(fullParams(4096)))} MiB，便利貼只有 ${fmt(loraParams(4096, 16))} 個、約 ${fmtMib(mib(loraParams(4096, 16)))} MiB，<strong>小 ${fullParams(4096) / loraParams(4096, 16)} 倍</strong>；模型更大（d = 8,192）時差距拉到 ${fullParams(8192) / loraParams(8192, 16)} 倍。收貨時看 AI 回報的記憶體用量有沒有留在卡的容量以內，而不是只聽它說「跑起來了」。`,
      apply: () => { dS.set(4096); rS.set(16); draw1(); },
      panel: tool1,
      panelTitle: '試算工具：便利貼比全參數微調小多少',
    },
    {
      title: '你要它加寬',
      q: '你覺得微調後的客服語氣不夠明顯，又聽說便利貼越寬學得越多，於是請 AI 把 r 從 16 改成 64。AI 回報：「已照你說的改好，可訓練參數變成 4 倍。」要知道模型是不是真的改得更用力，你該請它補什麼？',
      options: [
        { text: '不用補：參數變 4 倍，改得一定更用力', why: '第 02 節：「參數多」不等於「更新猛」。r 在係數的分母，α 不動、r 變大，力道反而變弱。' },
        { text: '請它把新舊兩組設定的更新力道並排比給你看；想更用力，要調的是 α', why: '力道由 α 和 r 一起決定，α 是控制力道的旋鈕（第 02 節）。要它拿數字比，你才看得出是更強還是更弱。' },
        { text: '請它再加寬到 r = 128，參數多 8 倍就保險了', why: '方向錯了：α 不動時，便利貼越寬力道越弱，而且參數一多，記憶體也跟著漲。' },
      ],
      answer: 1,
      explain: () => `背後的數字（跟原本 α = 16、r = 16 比）：r = 64 時，α 不動力道只剩 ${strengthRatio(16, 64).toFixed(2)} 倍；α 改 32 回到 ${strengthRatio(32, 64).toFixed(2)} 倍；α 改 64 是 ${strengthRatio(64, 64).toFixed(2)} 倍。可訓練參數三組都是 ${paramRatio(64).toFixed(0)} 倍。力道和參數量各走各的：AI 照你說的做了，但「加寬」不是「更用力」。下次交代時說目標（「語氣要更明顯」）而不是指定旋鈕，收貨時看它給你的力道比較，不是參數量。`,
      apply: () => { aS.set(16); r2S.set(64); draw2(); },
      panel: tool2,
      panelTitle: '試算工具：α 和 r 各拉一拉，力道與參數量是原本的幾倍',
    },
    {
      title: '兩種任務',
      q: '你要請 AI 做兩件微調：一件是讓模型學會客服語氣，一件是教它一整套新的法規知識。交代時，哪一句不能少？',
      options: [
        { text: '「兩件的 r 都設 8，越小越省」', why: '第 03 節：r 用 8 或 16 對調語氣通常就夠；但要學一整套新東西時，這個假設就吃緊，r 才需要往上加。' },
        { text: '「第一件只是調語氣，第二件要學一整套新知識；請各試幾個 r，把結果比給我看再決定」', why: '先講清楚是哪一種任務，AI 才知道從多大的 r 開始試；要它比較幾個 r 的結果，你收貨時才有證據。' },
        { text: '「兩件的 r 都開到最大，效果一定最好」', why: '第 03 節：r 用 8 或 16 通常就夠，不必給到幾百；越寬越佔記憶體，也不保證更好。' },
      ],
      answer: 1,
      explain: () => `背後的數字（第 03 節那種 64×64 的矩陣，只留 4 個方向拼回去）：更新集中在少數幾個方向時，拼不回來的部分約 ${pct(rankError('typical', 4))}；同一個更新加上十倍雜訊、往每個方向都亂動一點時，變成約 <strong>${pct(rankError('noisy', 4))}</strong>，留到 16 個方向還有 ${pct(rankError('noisy', 16))}。調語氣比較像前者，小的 r 就拼得回來；要學的東西越多越雜，同樣的 r 就越不夠。所以交代時先說是哪一種，再請 AI 拿幾個 r 的結果給你比。`,
      apply: () => { shape = 'noisy'; shapePick.set('noisy'); kS.set(4); draw3(); },
      panel: tool3,
      panelTitle: '試算工具：換一種更新的結構，只留前 r 個方向拼回去',
    },
  ];

  draw1();
  draw2();
  draw3();
  const set = predictSet(ctx, { questions });
}
