// 投機解碼：三題先猜再算，沿用舊實驗場的三個挑戰。
//   1. 接受率才是主旋鈕：α 從 0.40 拉到 0.95（K 固定 5），對比接受率不變、K 從 5 拉到 12
//   2. α = 0.85、草稿成本 6% 時，K = 1…20 的最佳點與「開始變平」的點
//   3. 每人每字的計算時間從 0.04 拉到 0.01（算力更強的卡），「開著反而總產能變少」的交叉點往哪移
// 算法照 notebook（tag legacy-2026-12-10 的 content/local-llm/speculative-decoding/lesson.py）：
//   每輪期望產出 expected_tokens = 1 + α + α² + … + α^K
//   快幾倍 speedup = 每輪期望產出 ÷ (1 + K × 草稿成本)
//   「開始變平」的 K = 第一個拿到最高點 95% 的 K（notebook 實驗區的 _flat_k）
//   併發簡化模型（notebook 4️⃣）：T_MEM = 1、草稿成本 D_COST = 0.06；
//     關：一次的時間 = 1 + 人數 × 計算時間；開：= (1 + K × 0.06) + 人數 × (K+1) × 計算時間，每次推進「每輪期望產出」個字；
//     交叉點 = 人數 1, 2, 4, …, 128 裡第一個「開著的總產能 < 關掉」的人數。
// 改題目或數字時，unit.md 裡 <ac-widget> 的替代說明要一起改。
//
// 題組邏輯原本用 ../../_shared/predict.js 的 predictSet；這個單元改成自己的版本（其他單元仍用共用版）：
// - 第一次答錯只給提示、可以再選一次；答對、第二次答錯或按「看答案」之後就鎖住，這時才把工具設成這題的情況。
// - 看過答案後按「全部重來」再答，不再寫「答對了」，也不計分；重來時三個工具回到起始狀態。
// - 選項每次載入打亂順序；說明、提示不用「第幾個」指選項。
// - 工具二的整條曲線（最高點、開始變平）就是第 2 題的答案：第 2 題答完之前不畫曲線，只顯示目前這個 K 的結果。
// - 畫面上的結論、解說裡講到試算工具現況的句子，都從工具目前的狀態算出來
//   （比不開慢、差不多、最高點就是開始變平的那一格、倍數幾乎是 1，都照實說）。
// - 每個控制項正下方有一行跟著變的結論（含整體結果），手機上不用往下捲。
import { slider, bar, SLIDER_CSS } from '../../_shared/predict.js';

const expected = (a, k) => { let s = 1; for (let i = 1; i <= k; i += 1) s += a ** i; return s; };
const speedup = (a, k, d) => expected(a, k) / (1 + k * d);
const KS = Array.from({ length: 20 }, (_, i) => i + 1);
function scanK(a, d) {
  const ys = KS.map((k) => speedup(a, k, d));
  const best = ys.indexOf(Math.max(...ys));
  const flat = ys.findIndex((y) => y >= ys[best] * 0.95);
  return { ys, best: best + 1, flat: flat + 1 };
}

const T_MEM = 1;
const D_COST = 0.06;
const CONC = [1, 2, 4, 8, 16, 32, 64, 128];
// 開著的總產能是關掉的幾倍（同人數下，每個人的速度也是同一個倍數）
function ratio(users, flop, a, k) {
  const off = users / (T_MEM + users * flop);
  const on = (users * expected(a, k)) / (T_MEM * (1 + k * D_COST) + users * (k + 1) * flop);
  return on / off;
}
const crossAt = (flop, a, k) => CONC.find((c) => ratio(c, flop, a, k) < 1) ?? null;

const f2 = (x) => x.toFixed(2);
const pct = (x) => `${Math.round(x * 100)}%`;
const prob = (p) => (p < 0.01 ? '不到 1%' : `是 ${pct(p)}`);
const eq = (a, b) => Math.abs(a - b) < 1e-9;
const nearOne = (y) => Math.abs(y - 1) < 0.005;

// ── 工具一的句子：每輪推進幾個字 ──
function sum1Text(a, k) {
  const e = expected(a, k);
  return `α = ${f2(a)}、一次猜 ${k} 個：大模型每驗一次，平均往前推進 ${f2(e)} 個字（上限是 ${k + 1} 個）。第一個字就被拒的機率是 ${pct(1 - a)}，那一輪只拿到大模型順手給的 1 個字。`;
}
const liveA1 = (a, k) => `α = ${f2(a)}（一次猜 ${k} 個）：每輪平均推進 ${f2(expected(a, k))} 個字，是上限 ${k + 1} 個的 ${pct(expected(a, k) / (k + 1))}。`;
function liveK1(a, k) {
  const head = `一次猜 ${k} 個（α = ${f2(a)}）：每輪平均推進 ${f2(expected(a, k))} 個字；`;
  if (k === 1) return `${head}只猜 1 個，它被留下的機率就是 α，${pct(a)}。`;
  return `${head}第 ${k} 個字要前面全中才用得上，機率${prob(a ** k)}。`;
}

// ── 工具二的句子：快幾倍（open＝第 2 題答完，可以講最高點與開始變平） ──
function spd(y) {
  if (nearOne(y)) return `和不開差不多（${f2(y)} 倍）`;
  return y > 1 ? `比不開快 ${f2(y)} 倍` : `反而比不開慢（只有不開的 ${f2(y)} 倍）`;
}
function calc2(a, d, k) {
  const s = scanK(a, d);
  const max = s.ys[s.best - 1];
  return { a, d, k, ...s, max, cur: s.ys[k - 1], e: expected(a, k), cost: 1 + k * d };
}
function peakText(c) {
  if (c.max < 1 && !nearOne(c.max)) return `不管猜幾個都比不開慢，最好的 K = ${c.best} 也只有 ${f2(c.max)} 倍`;
  if (nearOne(c.max)) return `最好的 K = ${c.best} 也只和不開差不多（${f2(c.max)} 倍）`;
  if (c.best === 1) return `最高點就是 K = 1（${f2(c.max)} 倍），猜越多越慢，沒有變平的一段`;
  if (c.flat === c.best) return `最高點是 K = ${c.best}（${f2(c.max)} 倍）；前一格還不到最高點的 95%，沒有提早變平的一段`;
  return `最高點是 K = ${c.best}（${f2(c.max)} 倍）；K = ${c.flat} 就已經有 ${f2(c.ys[c.flat - 1])} 倍，拿到最高點的 95%，曲線從這裡開始變平`;
}
function peakShort(c) {
  if (c.max < 1 && !nearOne(c.max)) return '怎麼猜都比不開慢';
  if (nearOne(c.max)) return '最好也只和不開差不多';
  if (c.best === 1) return '最高點就是 K = 1，猜越多越慢';
  if (c.flat === c.best) return `最高點是 K = ${c.best}，沒有提早變平的一段`;
  return `最高點是 K = ${c.best}、K = ${c.flat} 開始變平`;
}
function kPos(c) {
  if (c.k === c.best) return '這就是最高點';
  if (c.k > c.best) return `已經過了最高點 K = ${c.best}，只有最高點的 ${pct(c.cur / c.max)}`;
  if (c.k === c.flat) return `這就是開始變平的那一格，最高點是 K = ${c.best}`;
  if (c.k < c.flat) return `還沒到${c.flat === c.best ? '最高點' : '開始變平的'} K = ${c.flat}，是最高點的 ${pct(c.cur / c.max)}`;
  return `在開始變平（K = ${c.flat}）和最高點（K = ${c.best}）之間`;
}
function liveA2(c, open) {
  const base = `α = ${f2(c.a)}：一次猜 ${c.k} 個，每輪推進 ${f2(c.e)} 個字 → ${spd(c.cur)}。`;
  return open ? `${base}這組數字${peakShort(c)}。` : base;
}
function liveD2(c, open) {
  const base = `草稿成本 ${pct(c.d)}：一次猜 ${c.k} 個，每輪要花 1 + ${c.k} × ${pct(c.d)} = ${f2(c.cost)} 次大模型的時間 → ${spd(c.cur)}。`;
  return open ? `${base}這組數字${peakShort(c)}。` : base;
}
function liveK2(c, open) {
  const base = `K = ${c.k}：每輪推進 ${f2(c.e)} 個字 ÷ 花 ${f2(c.cost)} 次大模型的時間 → ${spd(c.cur)}。`;
  return open ? `${base}${kPos(c)}。` : base;
}
function sum2Text(c, open) {
  const base = `α = ${f2(c.a)}、草稿成本 ${pct(c.d)}、一次猜 ${c.k} 個：${spd(c.cur)}。`;
  return open ? `${base}${peakText(c)}。` : base;
}

// ── 工具三的句子：人多了還划不划算 ──
const rText = (r) => (nearOne(r) ? `${r.toFixed(3)} 倍` : `${f2(r)} 倍`);
function calc3(f, k) {
  const rs = CONC.map((c) => ratio(c, f, 0.85, k));
  return { f, k, rs, x: crossAt(f, 0.85, k) };
}
const crossShort = (c) => (c.x ? (c.x === 1 ? '連 1 人時開著都比較虧' : `從 ${c.x} 人起開著比較虧`) : '一路到 128 人開著都不虧');
function sum3Text(c) {
  const head = `計算時間 ${f2(c.f)}、一次猜 ${c.k} 個：`;
  if (c.x) {
    const r = c.rs[CONC.indexOf(c.x)];
    const almost = nearOne(r) ? '，幾乎一樣，人再多就更少' : '';
    const from = c.x === 1 ? '連 1 人時' : `從 ${c.x} 人起`;
    return `${head}${from}，開著投機解碼的總產能反而比關掉少（${c.x} 人時是 ${rText(r)}${almost}）。`;
  }
  const last = c.rs[c.rs.length - 1];
  return `${head}一路到 128 人，開著都不虧（128 人時還是關掉的 ${rText(last)}${nearOne(last) ? '，已經幾乎打平' : ''}）。`;
}
const liveFlop = (c) => `計算時間 ${f2(c.f)}（一次猜 ${c.k} 個）：${crossShort(c)}。`;
const liveK3 = (c) => `一次猜 ${c.k} 個（計算時間 ${f2(c.f)}）：1 人時是關掉的 ${rText(c.rs[0])}，${crossShort(c)}。`;

const CSS = `
.sj-chart { position: relative; display: grid; grid-template-columns: repeat(20, minmax(0, 1fr)); gap: 2px; align-items: end; height: 140px; padding: 0 2px; border-bottom: 1px solid var(--ac-border-strong); }
.sj-chart i { display: block; border-radius: 2px 2px 0 0; background: var(--ac-border-strong); }
.sj-chart i[data-flat="true"] { background: var(--ac-cat-3, var(--ac-ok)); }
.sj-chart i[data-best="true"] { background: var(--ac-cat-2, var(--ac-accent)); }
.sj-chart i[data-cur="true"] { outline: 2px solid var(--ac-fg); outline-offset: 1px; }
.sj-one { position: absolute; left: 0; right: 0; border-top: 1px dashed var(--ac-fg-muted); pointer-events: none; }
.sj-axis { display: grid; grid-template-columns: repeat(20, minmax(0, 1fr)); gap: 2px; padding: 0 2px; font-size: .75rem; color: var(--ac-fg-muted); text-align: center; font-variant-numeric: tabular-nums; }
.sj-key { display: flex; flex-wrap: wrap; gap: .3rem .9rem; font-size: .86rem; color: var(--ac-fg-muted); }
.sj-key span::before { content: ""; display: inline-block; width: .8em; height: .8em; margin-right: .3em; border-radius: 2px; vertical-align: -.05em; background: var(--sw); }
.sj-key span.sj-dash::before { height: 0; background: none; border-top: 1px dashed var(--ac-fg-muted); vertical-align: .25em; }
.sj-key span.sj-cur::before { background: none; outline: 2px solid var(--ac-fg); outline-offset: -2px; }
.sj-curve { display: grid; gap: .45rem; }
.sj-curve[hidden], .sj-wait[hidden] { display: none; }
.sj-wait { padding: .5rem .75rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); font-size: .88rem; color: var(--ac-fg-muted); }
.sj-rows { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.sj-rows li { display: grid; grid-template-columns: 3.6rem minmax(0, 1fr) 4.6rem; gap: .5rem; align-items: center; font-size: .9rem; }
.sj-rows b { font-variant-numeric: tabular-nums; text-align: right; }
.sj-rows li[data-lose="true"] b { color: var(--ac-danger); }
.sj-track { position: relative; height: 16px; border-radius: 4px; background: var(--ac-surface); border: 1px solid var(--ac-border-strong); overflow: hidden; }
.sj-track i { position: absolute; top: 0; bottom: 0; left: 0; background: var(--ac-ok); }
.sj-rows li[data-lose="true"] .sj-track i { background: var(--ac-danger); }
.sj-track s { position: absolute; top: -2px; bottom: -2px; width: 0; border-left: 2px solid var(--ac-fg); }
.pr { display: grid; gap: .85rem; line-height: 1.6; }
.pr p { margin: 0; }
.pr-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.pr-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.pr-opts .ac-btn { width: 100%; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.pr-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.pr-opts .ac-btn:disabled { opacity: 1; cursor: default; }
.pr-opts .ac-btn.sj-ans { border-color: var(--ac-ok); }
.sj-tag { margin-left: .4rem; font-size: .84rem; font-weight: 400; color: var(--ac-fg-muted); white-space: nowrap; }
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
.sj-tool { display: grid; gap: .6rem; }
.sj-ctrl { display: grid; gap: .25rem; align-content: start; }
.sj-live { margin: 0; padding: .3rem .55rem; border-left: 3px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .88rem; line-height: 1.5; }
`;

const START1 = { a: 0.4, k: 5 };
const START2 = { a: 0.85, d: 0.06, k: 20 };
const START3 = { f: 0.04, k: 5 };

export function mount(el, ctx) {
  const { h, choiceGroup, note, inlineMd } = ctx.lib;
  ctx.css(SLIDER_CSS + CSS);

  let onToolChange = () => {};
  // auto[t]：工具 t 目前的狀態是不是作答後自動設的（讀者還沒自己動過）
  const auto = { 1: false, 2: false, 3: false };
  // 第 2 題答完之前，工具二不畫整條曲線（那就是第 2 題的答案）
  let curveOpen = false;

  // ── 工具一：每輪推進幾個字 ──
  const update1 = () => { draw1(); auto[1] = false; onToolChange(); };
  const a1 = slider(ctx, { label: '接受率 α', min: 0.3, max: 0.95, step: 0.05, value: START1.a, fmt: f2, onInput: update1 });
  const k1 = slider(ctx, { label: '一次猜幾個字 K', min: 1, max: 12, value: START1.k, fmt: (v) => `${v} 個`, onInput: update1 });
  const liveA1El = h('p', { class: 'sj-live' });
  const liveK1El = h('p', { class: 'sj-live' });
  const bOff = bar(ctx, '不開投機解碼', 'pr-a');
  const bOn = bar(ctx, '開投機解碼（平均）', 'pr-b');
  const sum1 = h('p', { class: 'pr-sum', role: 'status' });
  function draw1() {
    const a = a1.get();
    const k = k1.get();
    const e = expected(a, k);
    bOff.update('1 個字', 1 / 13);
    bOn.update(`${f2(e)} 個字`, e / 13);
    liveA1El.textContent = liveA1(a, k);
    liveK1El.textContent = liveK1(a, k);
    sum1.textContent = sum1Text(a, k);
  }
  const setTool1 = (s) => { a1.set(s.a); k1.set(s.k); draw1(); };
  const tool1 = h('div', { class: 'sj-tool' },
    h('p', { class: 'pr-fine' }, 'α（接受率）：草稿猜的每一個字，被大模型認可留下的機率。K：草稿每一輪先猜幾個字。'),
    h('div', { class: 'pr-ctrls' },
      h('div', { class: 'sj-ctrl' }, a1.el, liveA1El),
      h('div', { class: 'sj-ctrl' }, k1.el, liveK1El)),
    bOff.el, bOn.el, sum1,
    h('p', { class: 'pr-fine' }, '算法：每輪推進 = 1 + α + α² + … + α^K。那個 1 是大模型驗的同時順手給的字，所以最少也有 1 個。'));

  // ── 工具二：最佳 K ──
  const update2 = () => { draw2(); auto[2] = false; onToolChange(); };
  const a2 = slider(ctx, { label: '接受率 α', min: 0.3, max: 0.95, step: 0.05, value: START2.a, fmt: f2, onInput: update2 });
  const d2 = slider(ctx, { label: '草稿成本', min: 0, max: 0.3, step: 0.01, value: START2.d, fmt: pct, onInput: update2 });
  const k2 = slider(ctx, { label: '一次猜幾個字 K', min: 1, max: 20, value: START2.k, fmt: (v) => `${v} 個`, onInput: update2 });
  const liveA2El = h('p', { class: 'sj-live' });
  const liveD2El = h('p', { class: 'sj-live' });
  const liveK2El = h('p', { class: 'sj-live' });
  const bars = KS.map(() => h('i', {}));
  const oneLine = h('span', { class: 'sj-one' });
  const chart = h('div', { class: 'sj-chart', 'aria-hidden': 'true' }, ...bars, oneLine);
  const axis = h('div', { class: 'sj-axis', 'aria-hidden': 'true' }, ...KS.map((k) => h('span', {}, [1, 5, 10, 15, 20].includes(k) ? String(k) : '')));
  const curve = h('div', { class: 'sj-curve' }, chart, axis,
    h('div', { class: 'sj-key', 'aria-hidden': 'true' },
      h('span', { style: { '--sw': 'var(--ac-cat-2, var(--ac-accent))' } }, '最高點'),
      h('span', { style: { '--sw': 'var(--ac-cat-3, var(--ac-ok))' } }, '開始變平'),
      h('span', { class: 'sj-dash' }, '虛線＝1 倍（跟不開一樣）'),
      h('span', { class: 'sj-cur' }, '框起來的＝你拉的 K')));
  const wait = h('p', { class: 'sj-wait' }, 'K = 1 到 20 各快幾倍的整條曲線，就是這一題要你猜的事，所以答完才畫出來，並標出最高點和開始變平的那一格。作答前可以先拉「一次猜幾個字 K」，一格一格看。');
  const sum2 = h('p', { class: 'pr-sum', role: 'status' });
  const state2 = () => calc2(a2.get(), d2.get(), k2.get());
  function draw2() {
    const c = state2();
    const top = Math.max(...c.ys, 1) * 1.08;
    bars.forEach((b, i) => {
      b.style.height = `${(c.ys[i] / top) * 100}%`;
      b.dataset.best = String(i + 1 === c.best);
      b.dataset.flat = String(i + 1 === c.flat && c.flat !== c.best);
      b.dataset.cur = String(i + 1 === c.k);
    });
    oneLine.style.bottom = `${(1 / top) * 100}%`;
    curve.hidden = !curveOpen;
    wait.hidden = curveOpen;
    liveA2El.textContent = liveA2(c, curveOpen);
    liveD2El.textContent = liveD2(c, curveOpen);
    liveK2El.textContent = liveK2(c, curveOpen);
    sum2.textContent = sum2Text(c, curveOpen);
  }
  const setTool2 = (s) => { a2.set(s.a); d2.set(s.d); k2.set(s.k); draw2(); };
  const tool2 = h('div', { class: 'sj-tool' },
    h('p', { class: 'pr-fine' }, '草稿成本：草稿模型猜一個字花的時間，是大模型跑一次的幾成。快幾倍 = 每輪推進的字數 ÷（大模型跑 1 次 ＋ 草稿跑 K 次的時間）。'),
    h('div', { class: 'pr-ctrls' },
      h('div', { class: 'sj-ctrl' }, a2.el, liveA2El),
      h('div', { class: 'sj-ctrl' }, d2.el, liveD2El),
      h('div', { class: 'sj-ctrl' }, k2.el, liveK2El)),
    curve, wait, sum2);

  // ── 工具三：人多了還划不划算 ──
  const update3 = () => { draw3(); auto[3] = false; onToolChange(); };
  const flop = slider(ctx, { label: '每服務一個人、每算一個字的時間', min: 0.01, max: 0.2, step: 0.01, value: START3.f, fmt: f2, onInput: update3 });
  const k3 = slider(ctx, { label: '一次猜幾個字 K', min: 1, max: 12, value: START3.k, fmt: (v) => `${v} 個`, onInput: update3 });
  const liveFlopEl = h('p', { class: 'sj-live' });
  const liveK3El = h('p', { class: 'sj-live' });
  const rows = h('ul', { class: 'sj-rows', 'aria-hidden': 'true' });
  const sum3 = h('p', { class: 'pr-sum', role: 'status' });
  const state3 = () => calc3(flop.get(), k3.get());
  function draw3() {
    const c = state3();
    const top = Math.max(...c.rs, 1.2) * 1.05;
    rows.replaceChildren(...CONC.map((n, i) => h('li', { 'data-lose': String(c.rs[i] < 1) },
      h('span', {}, `${n} 人`),
      h('span', { class: 'sj-track' }, h('i', { style: { width: `${(c.rs[i] / top) * 100}%` } }), h('s', { style: { left: `${(1 / top) * 100}%` } })),
      h('b', {}, rText(c.rs[i])))));
    liveFlopEl.textContent = liveFlop(c);
    liveK3El.textContent = liveK3(c);
    sum3.textContent = sum3Text(c);
  }
  const setTool3 = (s) => { flop.set(s.f); k3.set(s.k); draw3(); };
  const tool3 = h('div', { class: 'sj-tool' },
    h('p', { class: 'pr-fine' }, '第 05 節說的教學用簡化模型：大模型跑一次 = 搬一次權重（算 1）＋ 人數 × 每人每字的計算時間。開投機解碼時，每人每次要驗 K+1 個字，再加上草稿的時間（草稿成本 6%、接受率 0.85）。計算時間越小＝這張卡算力越強。'),
    h('div', { class: 'pr-ctrls' },
      h('div', { class: 'sj-ctrl' }, flop.el, liveFlopEl),
      h('div', { class: 'sj-ctrl' }, k3.el, liveK3El)),
    sum3,
    h('p', { class: 'pr-fine' }, '每一列：同時服務這麼多人時，開著的總產能是關掉的幾倍（直線＝1 倍，紅色＝開著反而少；很接近 1 倍時顯示到小數第三位）。'),
    rows);

  const s2 = scanK(0.85, 0.06);
  const x04 = crossAt(0.04, 0.85, 5);
  const describe1 = () => `α = ${f2(a1.get())}、一次猜 ${k1.get()} 個：每輪平均推進 ${f2(expected(a1.get(), k1.get()))} 個字`;
  const describe2 = () => { const c = state2(); return `α = ${f2(c.a)}、草稿成本 ${pct(c.d)}：${peakShort(c)}`; };
  const describe3 = () => { const c = state3(); return `計算時間 ${f2(c.f)}、一次猜 ${c.k} 個：${crossShort(c)}`; };

  const questions = [
    {
      title: '哪個旋鈕最有用',
      q: '草稿的接受率是 0.40、一次猜 5 個字。想讓大模型每驗一次推進更多字，有兩條路：**換一個接受率 0.95 的草稿（還是猜 5 個）**，或是**草稿不換、一次改猜 12 個**。哪條賺得多？',
      options: [
        { text: '換接受率 0.95 的草稿', why: `每一輪留下的是「第一個沒中之前的連續命中」，接受率高，才連得下去：從 ${f2(expected(0.4, 5))} 個變成 ${f2(expected(0.95, 5))} 個。` },
        { text: '草稿不換，一次改猜 12 個', why: `接受率 0.40 時，連中 2 個的機率只有 16%，第 6 到第 12 個字幾乎輪不到：只從 ${f2(expected(0.4, 5))} 個變成 ${f2(expected(0.4, 12))} 個。` },
        { text: '差不多，兩條路都讓大模型一次多驗幾個字', why: '驗得多不等於留得多。第一個沒中之後的字全部丟掉，猜得再多，前面斷了就沒用。' },
      ],
      answer: 0,
      hint: '回想第 03 節：一輪留下的是「第一個沒中之前的連續命中」，不是總共猜對幾個。接受率 0.40 時，要連中到第 6 個字還有多少機會？',
      explain: () => `算出來（一次猜 5 個）：接受率 0.40、0.60、0.85、0.95 時，每輪平均推進 ${[0.4, 0.6, 0.85, 0.95].map((a) => f2(expected(a, 5))).join('、')} 個字，0.40 到 0.95 翻了 3 倍多；接受率留在 0.40、改猜 12 個只有 <strong>${f2(expected(0.4, 12))}</strong> 個。接受率才是主旋鈕。請 AI 幫你加速時，先要它量出你的工作上草稿的接受率；接受率低，就換猜得更準的草稿，而不是叫它把「一次猜幾個字」調大。`,
      tip: () => `想對照的話：α 留在 0.95，把 K 拉到 12，K 下面會寫「${liveK1(0.95, 12)}」；再把 α 拉回 0.40，會寫「${liveK1(0.4, 12)}」`,
      tool: 1,
      case: { a: 0.95, k: 5 },
      same: () => eq(a1.get(), 0.95) && k1.get() === 5,
      describe: describe1,
      panelTitle: '試算工具：大模型每驗一次，平均推進幾個字',
    },
    {
      title: '一次猜幾個最好',
      q: '接受率 0.85，草稿猜一個字的時間是大模型跑一次的 6%。一次猜的字數從 1 個試到 20 個，「比不開快幾倍」會怎麼變？你會挑哪個？',
      options: [
        { text: '一路變快，猜 20 個最快，就挑 20', why: `草稿每多猜一個字，時間就照付；那個字要有用，前面卻得全中。猜 20 個只快 ${f2(s2.ys[19])} 倍，比猜 ${s2.best} 個的 ${f2(s2.ys[s2.best - 1])} 倍慢。` },
        { text: '中間到頂後慢慢掉，挑剛變平的那幾個', why: `先上升、在猜 ${s2.best} 個到頂再慢慢掉，頂點附近很平。猜 ${s2.flat} 個已經快 ${f2(s2.ys[s2.flat - 1])} 倍，再多猜 ${s2.best - s2.flat} 個只多快約 ${pct(s2.ys[s2.best - 1] / s2.ys[s2.flat - 1] - 1)}，卻每輪多花 ${s2.best - s2.flat} 次草稿、多吃大模型的算力。` },
        { text: '猜 1 個最好，猜越多、輸出越容易出錯', why: `投機解碼是無損的，猜幾個都不影響輸出正確與否（第 04 節）；猜 1 個只快 ${f2(s2.ys[0])} 倍，白白放掉速度。` },
      ],
      answer: 1,
      hint: '看下面試算工具寫的算式：每多猜一個字，草稿的時間就照付一次；可是那個字要前面全中才用得上（第 03 節）。接受率 0.85 時，越後面的字被用上的機率會怎樣？',
      explain: () => `算出來：猜 1 個快 ${f2(s2.ys[0])} 倍、${s2.flat} 個快 ${f2(s2.ys[s2.flat - 1])} 倍、${s2.best} 個是最高點 <strong>${f2(s2.ys[s2.best - 1])} 倍</strong>、20 個掉回 ${f2(s2.ys[19])} 倍。每多猜一個字，有用的機率是接受率一路乘下去，越後面越小；草稿的時間卻一個一個加上去。所以最高點附近很平，多花的算力換不到多少速度。跟 AI 講：「把一次猜幾個字從小到大試一遍，挑快慢曲線開始變平的那個，不要挑最高點」。`,
      tip: () => `想對照的話：α 0.85、草稿成本 6%，把 K 拉到 20，K 下面會寫「${liveK2(calc2(0.85, 0.06, 20), true)}」；K 留在 20、草稿成本拉到 30%，結論會寫「${sum2Text(calc2(0.85, 0.3, 20), true)}」`,
      tool: 2,
      case: { a: 0.85, d: 0.06, k: s2.flat },
      same: () => eq(a2.get(), 0.85) && eq(d2.get(), 0.06),
      describe: describe2,
      panelTitle: '試算工具：一次猜 1 到 20 個字，各快幾倍',
    },
    {
      title: '換一張更強的卡',
      q: `同樣接受率 0.85、一次猜 5 個。在一張卡上，同時服務的人到了 ${x04} 人，開著投機解碼的總產能就比關掉少。換一張**算力強 4 倍**的卡（每服務一個人、每算一個字的時間從 0.04 變 0.01），這個「開始虧」的人數會怎樣？`,
      options: [
        { text: '變少：卡越強，越早該關掉', why: '方向反了。投機解碼花的是閒置的算力；算力越充裕，要更多人才塞得滿，開始虧的人數會往後延。' },
        { text: '變多：要更多人才會開始虧', why: `划不划算取決於算力還閒不閒（第 05 節）。算力強 4 倍，同樣人數下閒置的算力多很多，多驗的字仍是用閒置的算力在算；照這個模型，一路到 128 人都不虧。` },
        { text: '不變：只看接受率和猜幾個字', why: '接受率和猜幾個字決定「賺多少字」，但付出的是算力，算力夠不夠要看這張卡和同時服務幾個人。' },
      ],
      answer: 1,
      hint: '回想第 05 節：投機解碼多花的是哪一種資源？它划不划算，看的是那種資源還有沒有剩。換一張卡，改變的是什麼？',
      explain: () => {
        const r128 = ratio(128, 0.01, 0.85, 5);
        return `算出來：計算時間 0.04 時，從 <strong>${x04} 人</strong>起開著比較虧；換成 0.01，一路到 128 人開著都還是關掉的 ${f2(r128)} 倍，<strong>128 人內都不虧</strong>；反過來拉到 0.12（算力弱的卡），${crossAt(0.12, 0.85, 5)} 人就開始虧。同一個接受率、同樣猜幾個字，換一張卡結論就會反過來，所以別照抄別人「開著比較快」或「人多就關掉」的結論：請 AI 在你自己的卡上、照你預期同時服務的人數，開和關各測一次總產能，用數字決定。`;
      },
      tip: () => `想對照的話：K 留在 5，把計算時間拉到 0.12，計算時間下面會寫「${liveFlop(calc3(0.12, 5))}」；計算時間留在 0.01、K 拉到 12，K 下面會寫「${liveK3(calc3(0.01, 12))}」`,
      tool: 3,
      case: { f: 0.01, k: 5 },
      same: () => eq(flop.get(), 0.01) && k3.get() === 5,
      describe: describe3,
      panelTitle: '試算工具：同時服務幾個人時，開著還划不划算',
    },
  ];
  const TOOLS = {
    1: { el: tool1, set: setTool1, start: START1 },
    2: { el: tool2, set: setTool2, start: START2 },
    3: { el: tool3, set: setTool3, start: START3 },
  };
  const TOOL_IDS = [1, 2, 3];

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
  // 切到還沒答完的題目時，工具若還停在別題自動設的答案上，就放回起始狀態，免得答案先露出來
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
  const ptr = h('div', { class: 'sj-ptr' });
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

  el.append(h('div', { class: 'pr sj' },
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
    if (isDone(ns, q)) { syncCurve(); applyCase(q); }
    render();
  }
  function revealNow() {
    const { cur, qs } = store.get();
    setQ(cur, { ...qs[cur], revealed: true });
    syncCurve();
    applyCase(questions[cur]);
    render();
  }
  // 工具二的整條曲線跟著第 2 題是否答完
  function syncCurve() {
    const open = isDone(store.get().qs[1], questions[1]);
    if (open !== curveOpen) { curveOpen = open; draw2(); }
  }

  function drawPointer() {
    const { cur, qs } = store.get();
    const q = questions[cur];
    if (!isDone(qs[cur], q)) { ptr.hidden = true; ptr.replaceChildren(); return; }
    ptr.hidden = false;
    const tip = q.tip();
    if (q.same()) {
      ptr.replaceChildren(h('p', {}, `下面的試算工具現在就是這題的情況（${q.describe()}）。${tip}`));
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
    syncCurve();
    tabs.set(String(cur));
    qEl.innerHTML = inlineMd(q.q);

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
