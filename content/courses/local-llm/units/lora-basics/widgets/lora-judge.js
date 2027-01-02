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
//
// 題組邏輯原本用 ../../_shared/predict.js 的 predictSet；這個單元改成自己的版本（其他單元仍用共用版）：
// - 第一次答錯只給提示、可以再選一次；答對、第二次答錯或按「看答案」之後就鎖住，這時才把工具設成這題的情況。
// - 看過答案後按「全部重來」再答，不再寫「答對了」，也不計分；重來時三個工具回到起始狀態。
// - 選項每次載入打亂順序；說明、提示不用「第幾個」指選項。
// - 畫面上的結論、解說裡講到試算工具現況的句子，都從工具目前的狀態算出來
//   （力道剛好等於基準、超出橫條全長、記憶體不到 0.1 MiB，都照實說）。
// - 每個控制項正下方有一行跟著變的結論（含整體結果），手機上不用往下捲；橫條放後面。
import { slider, SLIDER_CSS } from '../../_shared/predict.js';

const fmt = (x) => Math.round(x).toLocaleString('en-US');

// ── 1. 參數量與記憶體 ──
export const fullParams = (d) => d * d;
export const loraParams = (d, r) => 2 * d * r;
const STATE_BYTES = 12;
export const mib = (n) => (n * STATE_BYTES) / 2 ** 20;
const fmtMib = (x) => (x >= 100 ? fmt(x) : x.toFixed(1));
// 記憶體：0.1 MiB 以上寫 MiB，更小的改寫 KiB（d = 512、r = 1 是 12 KiB，不會寫成 0.0 MiB）
export const memText = (n) => { const m = mib(n); return m >= 0.1 ? `約 ${fmtMib(m)} MiB` : `約 ${Number((m * 1024).toFixed(1))} KiB`; };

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
const approx = (e) => (e < 0.005 ? '不到 1%' : `約 ${pct(e)}`);
const ratioNum = (x) => (Number.isInteger(x) ? fmt(x) : x.toFixed(1));
const times = (x) => `${x.toFixed(2)} 倍`;
const near = (a, b) => Math.abs(a - b) < 1e-9;

// ── 工具一的結論句（拉桿下面、橫條下面、作答後的說明都用這幾個函式，字才會一致）──
export function calc1(d, r) { const f = fullParams(d), l = loraParams(d, r); return { d, r, f, l, x: f / l }; }
export const live1d = (c) => `d = ${fmt(c.d)}：全參數微調 ${fmt(c.f)} 個（${memText(c.f)}），便利貼（r = ${c.r}）${fmt(c.l)} 個（${memText(c.l)}），小 ${ratioNum(c.x)} 倍。`;
export const live1r = (c) => `r = ${c.r}：便利貼 ${fmt(c.l)} 個（${memText(c.l)}），是全參數微調（d = ${fmt(c.d)}）的 1／${ratioNum(c.x)}，小 ${ratioNum(c.x)} 倍。`;
const sum1Text = (c) => `d = ${fmt(c.d)}、r = ${c.r}：便利貼要訓練的參數是全參數微調的 1／${ratioNum(c.x)}，也就是小 ${ratioNum(c.x)} 倍。`;
const describe1 = (c) => `d = ${fmt(c.d)}、r = ${c.r}（便利貼小 ${ratioNum(c.x)} 倍）`;

// ── 工具二 ──
const MAXR = 4;
export function calc2(a, r) { return { a, r, s: strengthRatio(a, r), p: paramRatio(r) }; }
function strengthWord(s) {
  if (near(s, 1)) return '跟基準一樣';
  if (Math.abs(s - 1) <= 0.05) return '跟基準差不多';
  return s > 1 ? '比基準強' : '比基準弱';
}
const over = (x) => (x > MAXR + 1e-9 ? '，超過橫條全長' : '');
const paramPhrase = (p) => (near(p, 1) ? '參數量跟基準一樣' : `參數量是基準的 ${times(p)}${over(p)}`);
export const live2a = (c) => `α = ${c.a}（r = ${c.r}）：力道是基準的 ${times(c.s)}${over(c.s)}，${strengthWord(c.s)}；${paramPhrase(c.p)}。`;
export function live2r(c) {
  const w = strengthWord(c.s);
  const but = (c.p > 1 && !near(c.p, 1) && w === '比基準弱') || (c.p < 1 && !near(c.p, 1) && w === '比基準強') ? '卻' : '';
  return `r = ${c.r}（α = ${c.a}）：${paramPhrase(c.p)}，力道${but}是基準的 ${times(c.s)}${over(c.s)}，${w}。`;
}
const sum2Text = (c) => `α = ${c.a}、r = ${c.r}：係數 α/r = ${(c.a / c.r).toFixed(3)}。力道是基準的 ${times(c.s)}，${strengthWord(c.s)}；${paramPhrase(c.p)}。`;
const describe2 = (c) => `α = ${c.a}、r = ${c.r}（力道 ${times(c.s)}、參數量 ${times(c.p)}）`;

// ── 工具三 ──
const SHAPE_SHORT = { typical: '少數方向為主', even: '四個方向一樣重', noisy: '少數方向為主＋十倍雜訊' };
export function calc3(shape, k) { return { shape, k, et: rankError(shape, k), er: rankError('random', k) }; }
export const live3s = (c) => `「${SHAPE_SHORT[c.shape]}」只留 ${c.k} 個方向：拼不回來的部分${approx(c.et)}（純亂數矩陣${approx(c.er)}）。`;
export const live3k = (c) => `留 ${c.k} 個方向：「${SHAPE_SHORT[c.shape]}」拼不回來${approx(c.et)}，純亂數矩陣${approx(c.er)}。`;
const sum3Text = (c) => `「${SHAPES.find((s) => s.id === c.shape).label}」只留前 ${c.k} 個方向：拼不回來的部分${approx(c.et)}；純亂數矩陣拼不回來${approx(c.er)}。`;
const describe3 = (c) => `「${SHAPE_SHORT[c.shape]}」、留 ${c.k} 個方向（拼不回來${approx(c.et)}）`;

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
.lj-tool { display: grid; gap: .65rem; }
.lj-ctrl { display: grid; gap: .3rem; align-content: start; }
.lj-live { margin: 0; padding: .3rem .55rem; border-left: 3px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .88rem; line-height: 1.5; }
.pr { display: grid; gap: .85rem; line-height: 1.6; }
.pr p { margin: 0; }
.pr-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.pr-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.pr-opts .ac-btn { width: 100%; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.pr-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.pr-opts .ac-btn:disabled { opacity: 1; cursor: default; }
.pr-opts .ac-btn.lj-ans { border-color: var(--ac-ok); }
.lj-tag { margin-left: .4rem; font-size: .84rem; font-weight: 400; color: var(--ac-fg-muted); white-space: nowrap; }
.ac-wnote p + p { margin-top: .35rem; }
.lj-fbtools { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .45rem; }
.lj-ptr { font-size: .92rem; display: grid; gap: .4rem; justify-items: start; }
.lj-ptr[hidden] { display: none; }
.pr-tool { display: grid; gap: .7rem; padding-top: .2rem; }
.pr-toolhead { font-size: .9rem; color: var(--ac-fg-muted); }
.pr-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.pr-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
.lj .ac-btn, .lj .ac-choice__btn { min-height: 44px; }
.lj .pr-slider input[type="range"] { min-height: 44px; }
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

const START1 = { d: 4096, r: 16 };
const START2 = { a: 16, r: 16 };
const START3 = { shape: 'typical', k: 4 };

export function mount(el, ctx) {
  const { h, choiceGroup, note, inlineMd } = ctx.lib;
  ctx.css(SLIDER_CSS + CSS);

  let onToolChange = () => {};
  // auto[t]：工具 t 目前的狀態是不是作答後自動設的（讀者還沒自己動過）
  const auto = { A: false, B: false, C: false };
  const ctrl = (...kids) => h('div', { class: 'lj-ctrl' }, ...kids);
  const live = () => h('p', { class: 'lj-live', 'aria-live': 'polite' });

  // ── 工具一：便利貼有多小 ──
  const TOP = fullParams(8192);
  const update1 = () => { draw1(); auto.A = false; onToolChange(); };
  const dS = slider(ctx, { label: '方陣邊長 d', min: 512, max: 8192, step: 512, value: START1.d, fmt: (v) => fmt(v), onInput: update1 });
  const rS = slider(ctx, { label: '便利貼寬度 r', min: 1, max: 64, value: START1.r, fmt: (v) => String(v), onInput: update1 });
  const liveD = live();
  const liveR = live();
  const bFull = ljBar(ctx, '全參數微調（整個 d×d）', 'lj-a');
  const bLora = ljBar(ctx, 'LoRA 便利貼（B 加 A）', 'lj-b');
  const sum1 = h('p', { class: 'pr-sum' });
  const state1 = () => calc1(dS.get(), rS.get());
  function draw1() {
    const c = state1();
    liveD.textContent = live1d(c);
    liveR.textContent = live1r(c);
    bFull.update(`${fmt(c.f)} 個（${memText(c.f)}）`, c.f / TOP);
    bLora.update(`${fmt(c.l)} 個（${memText(c.l)}）`, c.l / TOP);
    sum1.textContent = sum1Text(c);
  }
  function set1(s) { dS.set(s.d); rS.set(s.r); draw1(); }
  const tool1 = h('div', { class: 'lj-tool' },
    h('p', { class: 'pr-fine' }, 'd 是模型每一層那個 d×d 方陣的邊長，模型越大 d 越大；r 是便利貼的寬度（B 是 d×r、A 是 r×d）。算的是一層裡的一個矩陣。'),
    h('div', { class: 'pr-ctrls' }, ctrl(dS.el, liveD), ctrl(rS.el, liveR)),
    bFull.el, bLora.el, sum1,
    h('p', { class: 'pr-fine' }, '橫條的全長是 d = 8,192 時的全參數微調。括號裡的記憶體是訓練時為這些參數多帶的梯度與優化器狀態，照第 02 節同一個比例換算（16,777,216 個 ↔ 192 MiB）。'));

  // ── 工具二：力道與參數量 ──
  const update2 = () => { draw2(); auto.B = false; onToolChange(); };
  const aS = slider(ctx, { label: '力道旋鈕 α', min: 1, max: 64, value: START2.a, fmt: (v) => String(v), onInput: update2 });
  const r2S = slider(ctx, { label: '便利貼寬度 r', min: 1, max: 64, value: START2.r, fmt: (v) => String(v), onInput: update2 });
  const liveA = live();
  const liveR2 = live();
  const bStr = ljBar(ctx, '更新力道', 'lj-a', 1 / MAXR);
  const bPar = ljBar(ctx, '可訓練參數', 'lj-b', 1 / MAXR);
  const sum2 = h('p', { class: 'pr-sum' });
  const state2 = () => calc2(aS.get(), r2S.get());
  function draw2() {
    const c = state2();
    liveA.textContent = live2a(c);
    liveR2.textContent = live2r(c);
    bStr.update(`基準的 ${times(c.s)}${c.s > MAXR + 1e-9 ? '（超過橫條）' : ''}`, c.s / MAXR);
    bPar.update(`基準的 ${times(c.p)}${c.p > MAXR + 1e-9 ? '（超過橫條）' : ''}`, c.p / MAXR);
    sum2.textContent = sum2Text(c);
  }
  function set2(s) { aS.set(s.a); r2S.set(s.r); draw2(); }
  const tool2 = h('div', { class: 'lj-tool' },
    h('p', { class: 'pr-fine' }, '加回去的是 W′ = W + (α / r) × B·A。α 是控制力道的旋鈕（係數的分子）；r 是便利貼的寬度，也在係數的分母。基準是 α = 16、r = 16。'),
    h('div', { class: 'pr-ctrls' }, ctrl(aS.el, liveA), ctrl(r2S.el, liveR2)),
    bStr.el, bPar.el,
    h('p', { class: 'lj-legend' }, '直線是基準（1 倍），橫條全長是 4 倍。'),
    sum2,
    h('p', { class: 'pr-fine' }, '力道照第 02 節的關係算：α 加倍力道加倍；r 從 16 降到 4 力道加倍，反過來 r 變 4 倍力道掉一半。實驗場用一次亂數實際算，倍數會差 1% 左右（例如 α = 32、r = 64 在那裡是 0.99 倍）。'));

  // ── 工具三：只留前 r 個方向 ──
  let shape = START3.shape;
  const update3 = () => { draw3(); auto.C = false; onToolChange(); };
  const shapePick = choiceGroup(SHAPES.map((s) => ({ id: s.id, label: s.label })), {
    label: '這次更新的結構', variant: 'pill', value: shape,
    onChange: (id) => { if (id == null) { shapePick.set(shape); return; } shape = id; update3(); },
  });
  const kS = slider(ctx, { label: '只留前幾個方向（r）', min: 1, max: 32, value: START3.k, fmt: (v) => String(v), onInput: update3 });
  const liveS = live();
  const liveK = live();
  const bTask = ljBar(ctx, '這次的更新：還原誤差', 'lj-b');
  const bRand = ljBar(ctx, '純亂數矩陣：還原誤差', 'lj-a');
  const sum3 = h('p', { class: 'pr-sum' });
  const state3 = () => calc3(shape, kS.get());
  function draw3() {
    const c = state3();
    liveS.textContent = live3s(c);
    liveK.textContent = live3k(c);
    bTask.update(pct(c.et), c.et);
    bRand.update(pct(c.er), c.er);
    sum3.textContent = sum3Text(c);
  }
  function set3(s) { shape = s.shape; shapePick.set(s.shape); kS.set(s.k); draw3(); }
  const tool3 = h('div', { class: 'lj-tool' },
    h('p', { class: 'pr-fine' }, '和第 03 節一樣是 64×64 的矩陣：四個方向疊起來，再加一點雜訊（沒有規律、往每個方向都亂動一點）。還原誤差是只用前 r 個方向拼回去，拼不回來的部分佔多少。'),
    ctrl(shapePick.el, liveS), ctrl(kS.el, liveK), bTask.el, bRand.el, sum3,
    h('p', { class: 'pr-fine' }, '這裡用另一組固定的亂數重算，所以和第 03 節、實驗場的數字（4.6%、88.9%）差零點幾個百分點，畫面上取整數。'));

  const SHAPE_LABEL = (id) => SHAPES.find((s) => s.id === id).label;
  const questions = [
    {
      title: '卡裝不下',
      q: '你想讓模型學會公司的客服語氣，手上只有一張 24GB 的卡。AI 回報：全參數微調在這張卡上裝不下。你接下來怎麼跟 AI 說？',
      options: [
        { text: '「換一張更大的卡，照原計畫做全參數微調」', why: '做得到，但要花錢買硬體。第 01 節說的是用「換方法」取代「換硬體」：LoRA 只訓練便利貼，記憶體需求小很多。' },
        { text: '「改用 LoRA，並回報訓練時實際用了多少記憶體」', why: '第 01 節：LoRA 只要調 r 就能把需求壓到現有的卡裝得下。要它回報實際用量，你才知道真的裝得下、還留多少餘裕。' },
        { text: '「照樣做全參數微調，裝不下的部分放 SSD 撐著」', why: '第 01 節：在 24GB 的卡上靠 SSD 卸載撐全參數微調，估計慢 5–10 倍；全參數微調也比較容易把模型練壞。' },
        { text: '「改用 LoRA，能跑起來就好，細節不用回報」', why: '方法對了，但「跑起來了」只是一句話。第 01 節：LoRA 靠調 r 把記憶體需求壓到卡裝得下；沒有實際用量，你看不出真的裝得下、還留多少餘裕。' },
      ],
      answer: 1,
      hint: '把你的選擇分成兩半檢查：做法合不合第 01 節說的好處？收貨時，你手上有沒有一個自己看得到的證據？',
      explain: () => `背後的數字（一層裡的一個矩陣）：d = 4,096、r = 16 時，全參數微調要訓練 ${fmt(fullParams(4096))} 個參數、訓練時多帶約 ${fmtMib(mib(fullParams(4096)))} MiB，便利貼只有 ${fmt(loraParams(4096, 16))} 個、約 ${fmtMib(mib(loraParams(4096, 16)))} MiB，<strong>小 ${fullParams(4096) / loraParams(4096, 16)} 倍</strong>；模型更大（d = 8,192）時差距拉到 ${fullParams(8192) / loraParams(8192, 16)} 倍。收貨時看 AI 回報的記憶體用量有沒有留在卡的容量以內，而不是只聽它說「跑起來了」。`,
      tip: () => `想對照的話：r 設在 16，把 d 拉到最右邊 8,192，d 拉桿下面會寫「${live1d(calc1(8192, 16))}」`,
      tool: 'A',
      case: { d: 4096, r: 16 },
      same: () => dS.get() === 4096 && rS.get() === 16,
      describe: () => describe1(state1()),
      panelTitle: '試算工具：便利貼比全參數微調小多少',
    },
    {
      title: '你要它加寬',
      q: '你覺得微調後的客服語氣不夠明顯，又聽說便利貼越寬學得越多，於是請 AI 把 r 從 16 改成 64。AI 回報：「已照你說的改好，可訓練參數變成 4 倍。」要知道模型是不是真的改得更用力，你該請它補什麼？',
      options: [
        { text: '不用補：參數變 4 倍，改得一定更用力', why: '第 02 節：「參數多」不等於「更新猛」。r 在係數的分母，α 不動、r 變大，力道反而變弱。' },
        { text: '請它並排比新舊設定的更新力道；要更用力就調 α', why: '力道由 α 和 r 一起決定，α 是控制力道的旋鈕（第 02 節）。要它拿數字比，你才看得出是更強還是更弱。' },
        { text: '請它再加寬到 r = 128，參數多 8 倍更保險', why: '方向錯了：α 不動時，便利貼越寬力道越弱，而且參數一多，記憶體也跟著漲。' },
        { text: '請它回報可訓練參數量，確認真的變成 4 倍', why: '它已經說了 4 倍，再確認一次也只證明參數變多。第 02 節：參數多不等於更新猛，力道要看 α/r 這個係數。' },
      ],
      answer: 1,
      hint: '回想第 02 節的式子 W′ = W + (α / r) × B·A：r 出現在式子的哪裡？「參數量」和「力道」是同一件事嗎？',
      explain: () => `背後的數字（跟原本 α = 16、r = 16 比）：r = 64 時，α 不動力道只剩 ${times(strengthRatio(16, 64))}；α 改 32 回到 ${times(strengthRatio(32, 64))}；α 改 64 是 ${times(strengthRatio(64, 64))}。可訓練參數三組都是 ${paramRatio(64).toFixed(0)} 倍。力道和參數量各走各的：AI 照你說的做了，但「加寬」不是「更用力」。下次交代時說目標（「語氣要更明顯」）而不是指定旋鈕，收貨時看它給你的力道比較，不是參數量。`,
      tip: () => `想對照的話：r 設在 64，把 α 拉到 32，α 拉桿下面會寫「${live2a(calc2(32, 64))}」`,
      tool: 'B',
      case: { a: 16, r: 64 },
      same: () => aS.get() === 16 && r2S.get() === 64,
      describe: () => describe2(state2()),
      panelTitle: '試算工具：α 和 r 各拉一拉，力道與參數量是原本的幾倍',
    },
    {
      title: '兩種任務',
      q: '你要請 AI 做兩件微調：一件是讓模型學會客服語氣，一件是教它一整套新的法規知識。交代時，哪一句不能少？',
      options: [
        { text: '「兩件的 r 都設 8 就好，越小越省記憶體」', why: '第 03 節：r 用 8 或 16 對調語氣通常就夠；但要學一整套新東西時，這個假設就吃緊，r 才需要往上加。' },
        { text: '「說清楚哪件調語氣、哪件學新知識，各試幾個 r 比較」', why: '先講清楚是哪一種任務，AI 才知道從多大的 r 開始試；要它比較幾個 r 的結果，你收貨時才有證據。' },
        { text: '「兩件的 r 都開到最大，效果一定最好」', why: '第 03 節：r 用 8 或 16 通常就夠，不必給到幾百；越寬越佔記憶體，也不保證更好。' },
        { text: '「語氣那件 r 開到 64，法規那件 r 設 8 就夠了」', why: '分開交代是對的，但反了。第 03 節：調語氣這種更新只往少數方向動，小的 r 就夠；要學一整套新東西，這個假設才吃緊，r 才需要往上加。' },
      ],
      answer: 1,
      hint: '回想第 03 節最後一段：「r 用 8 或 16 通常就夠」是在什麼前提下成立？這兩件任務各自符不符合這個前提？你又要怎麼知道哪個 r 夠用？',
      explain: () => `背後的數字（第 03 節那種 64×64 的矩陣，只留 4 個方向拼回去）：更新集中在少數幾個方向時，拼不回來的部分${approx(rankError('typical', 4))}；同一個更新加上十倍雜訊、往每個方向都亂動一點時，變成<strong>${approx(rankError('noisy', 4))}</strong>，留到 16 個方向還有 ${pct(rankError('noisy', 16))}。調語氣比較像前者，小的 r 就拼得回來；要學的東西越多越雜，同樣的 r 就越不夠。所以交代時先說是哪一種，再請 AI 拿幾個 r 的結果給你比。`,
      tip: () => `想對照的話：結構選「${SHAPE_LABEL('noisy')}」，把 r 拉到 16，拉桿下面會寫「${live3k(calc3('noisy', 16))}」；再把結構換成「${SHAPE_LABEL('typical')}」，按鈕下面會寫「${live3s(calc3('typical', 16))}」`,
      tool: 'C',
      case: { shape: 'noisy', k: 4 },
      same: () => shape === 'noisy' && kS.get() === 4,
      describe: () => describe3(state3()),
      panelTitle: '試算工具：換一種更新的結構，只留前 r 個方向拼回去',
    },
  ];
  const TOOLS = {
    A: { el: tool1, set: set1, start: START1 },
    B: { el: tool2, set: set2, start: START2 },
    C: { el: tool3, set: set3, start: START3 },
  };
  const TOOL_IDS = ['A', 'B', 'C'];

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
  const applyCase = (q) => { TOOLS[q.tool].set(q.case); auto[q.tool] = true; };
  // 切到還沒答完的題目時，工具若還停在別題自動設的答案上，就放回起始狀態
  const clearAuto = () => { for (const t of TOOL_IDS) if (auto[t]) { TOOLS[t].set(TOOLS[t].start); auto[t] = false; } };
  const resetTools = () => { for (const t of TOOL_IDS) { TOOLS[t].set(TOOLS[t].start); auto[t] = false; } };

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
  const ptr = h('div', { class: 'lj-ptr' });
  const toolHead = h('p', { class: 'pr-toolhead' });
  const toolSlot = h('div', {});
  const count = h('small', {});
  const reset = h('button', {
    type: 'button', class: 'ac-btn ac-btn--sm',
    onclick: () => {
      const st = store.get();
      store.set({ ...st, qs: st.qs.map((s, i) => ({ tries: [], revealed: false, seen: s.seen || isDone(s, questions[i]) })) });
      resetTools();
      render();
    },
  }, '全部重來');

  el.append(h('div', { class: 'pr lj' },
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
    if (q.same()) {
      ptr.replaceChildren(h('p', {}, `下面的試算工具現在就是這題的情況：${q.describe()}。${tip}`));
    } else {
      ptr.replaceChildren(
        h('p', {}, `下面的試算工具現在的設定：${q.describe()}。這不是這題的情況。`),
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
        type: 'button', class: `ac-btn${done && oi === q.answer ? ' lj-ans' : ''}`,
        'aria-pressed': String(tried), disabled: done || tried, onclick: () => pick(oi),
      }, h('span', { html: inlineMd(o.text) }), tag ? h('span', { class: 'lj-tag' }, `（${tag}）`) : null));
    }));

    const quote = (t) => (t.startsWith('「') ? inlineMd(t) : `「${inlineMd(t)}」`);
    const ansText = quote(q.options[q.answer].text);
    if (!done && s.tries.length === 0) {
      fb.say(s.seen
        ? '<p>這題你之前看過答案；可以再選一次複習，但不計分。</p>'
        : '<p>先選一個答案。第一次答錯會先給一個提示，讓你再選一次；答對或看過答案之後，下面的試算工具會設成這題的情況。</p>', 'info');
    } else if (!done) {
      const box = h('div', {},
        h('p', { html: `<strong>還不對。</strong>提示：${inlineMd(q.hint)}` }),
        h('div', { class: 'lj-fbtools' }, h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: revealNow }, '看答案')));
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
      for (const t of wrong) parts.push(`<p>你選的${quote(q.options[t].text)}：${inlineMd(q.options[t].why)}</p>`);
      parts.push(`<p>${wrong.length ? '正解的理由：' : ''}${inlineMd(q.options[q.answer].why)}</p>`);
      parts.push(`<p>${q.explain()}</p>`);
      fb.say(parts.join(''), tone);
    }
    const panel = TOOLS[q.tool].el;
    if (toolSlot.firstChild !== panel) toolSlot.replaceChildren(panel);
    toolHead.textContent = q.panelTitle;
    drawPointer();

    const scored = qs.filter((x, i) => isScored(x, questions[i])).length;
    const tried = qs.filter((x) => x.tries.length || x.revealed).length;
    const anySeen = qs.some((x) => x.seen);
    count.textContent = `答對 ${scored}／${N} 題（作答 ${tried} 題）${anySeen ? '；看過答案後重答的題目不計分' : ''}`;
    reset.disabled = tried === 0;
  }

  onToolChange = drawPointer;
  draw1();
  draw2();
  draw3();
  render();
  // 重新打開頁面時，已作答的那一題把工具設回那個情況
  { const { cur, qs } = store.get(); if (isDone(qs[cur], questions[cur])) { applyCase(questions[cur]); drawPointer(); } }
}
