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
import { predictSet, slider, bar, SLIDER_CSS } from '../../_shared/predict.js';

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
.sj-rows { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.sj-rows li { display: grid; grid-template-columns: 3.6rem minmax(0, 1fr) 4.2rem; gap: .5rem; align-items: center; font-size: .9rem; }
.sj-rows b { font-variant-numeric: tabular-nums; text-align: right; }
.sj-rows li[data-lose="true"] b { color: var(--ac-danger); }
.sj-track { position: relative; height: 16px; border-radius: 4px; background: var(--ac-surface); border: 1px solid var(--ac-border-strong); overflow: hidden; }
.sj-track i { position: absolute; top: 0; bottom: 0; left: 0; background: var(--ac-ok); }
.sj-rows li[data-lose="true"] .sj-track i { background: var(--ac-danger); }
.sj-track s { position: absolute; top: -2px; bottom: -2px; width: 0; border-left: 2px solid var(--ac-fg); }
`;

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(SLIDER_CSS);
  ctx.css(CSS);

  // ── 工具一：每輪推進幾個字 ──
  const update1 = () => { draw1(); set.refresh(); };
  const a1 = slider(ctx, { label: '接受率 α', min: 0.3, max: 0.95, step: 0.05, value: 0.4, fmt: f2, onInput: update1 });
  const k1 = slider(ctx, { label: '一次猜幾個字 K', min: 1, max: 12, value: 5, fmt: (v) => `${v} 個`, onInput: update1 });
  const bOff = bar(ctx, '不開投機解碼', 'pr-a');
  const bOn = bar(ctx, '開投機解碼（平均）', 'pr-b');
  const sum1 = h('p', { class: 'pr-sum', role: 'status' });
  function draw1() {
    const a = a1.get();
    const k = k1.get();
    const e = expected(a, k);
    bOff.update('1 個字', 1 / 13);
    bOn.update(`${f2(e)} 個字`, e / 13);
    sum1.textContent = `α = ${f2(a)}、一次猜 ${k} 個：大模型每驗一次，平均往前推進 ${f2(e)} 個字（上限是 ${k + 1} 個）。第一個字就被拒的機率是 ${pct(1 - a)}，那一輪只拿到大模型順手給的 1 個字。`;
  }
  const tool1 = h('div', {},
    h('p', { class: 'pr-fine' }, 'α（接受率）：草稿猜的每一個字，被大模型認可留下的機率。K：草稿每一輪先猜幾個字。'),
    h('div', { class: 'pr-ctrls' }, a1.el, k1.el),
    bOff.el, bOn.el, sum1,
    h('p', { class: 'pr-fine' }, '算法：每輪推進 = 1 + α + α² + … + α^K。那個 1 是大模型驗的同時順手給的字，所以最少也有 1 個。'));

  // ── 工具二：最佳 K ──
  const update2 = () => { draw2(); set.refresh(); };
  const a2 = slider(ctx, { label: '接受率 α', min: 0.3, max: 0.95, step: 0.05, value: 0.85, fmt: f2, onInput: update2 });
  const d2 = slider(ctx, { label: '草稿成本', min: 0, max: 0.3, step: 0.01, value: 0.06, fmt: pct, onInput: update2 });
  const k2 = slider(ctx, { label: '一次猜幾個字 K', min: 1, max: 20, value: 20, fmt: (v) => `${v} 個`, onInput: update2 });
  const bars = KS.map(() => h('i', {}));
  const oneLine = h('span', { class: 'sj-one' });
  const chart = h('div', { class: 'sj-chart', 'aria-hidden': 'true' }, ...bars, oneLine);
  const axis = h('div', { class: 'sj-axis', 'aria-hidden': 'true' }, ...KS.map((k) => h('span', {}, [1, 5, 10, 15, 20].includes(k) ? String(k) : '')));
  const sum2 = h('p', { class: 'pr-sum', role: 'status' });
  function draw2() {
    const { ys, best, flat } = scanK(a2.get(), d2.get());
    const top = Math.max(...ys, 1) * 1.08;
    bars.forEach((b, i) => {
      b.style.height = `${(ys[i] / top) * 100}%`;
      b.dataset.best = String(i + 1 === best);
      b.dataset.flat = String(i + 1 === flat && flat !== best);
      b.dataset.cur = String(i + 1 === k2.get());
    });
    oneLine.style.bottom = `${(1 / top) * 100}%`;
    const k = k2.get();
    sum2.textContent = `K = ${k}：比不開快 ${f2(ys[k - 1])} 倍。最高點是 K = ${best}（${f2(ys[best - 1])} 倍）；K = ${flat} 就已經有 ${f2(ys[flat - 1])} 倍，拿到最高點的 95%，曲線從這裡開始變平。`;
  }
  const tool2 = h('div', {},
    h('p', { class: 'pr-fine' }, '草稿成本：草稿模型猜一個字花的時間，是大模型跑一次的幾成。快幾倍 = 每輪推進的字數 ÷（大模型跑 1 次 ＋ 草稿跑 K 次的時間）。'),
    h('div', { class: 'pr-ctrls' }, a2.el, d2.el, k2.el),
    chart, axis,
    h('div', { class: 'sj-key', 'aria-hidden': 'true' },
      h('span', { style: { '--sw': 'var(--ac-cat-2, var(--ac-accent))' } }, '最高點'),
      h('span', { style: { '--sw': 'var(--ac-cat-3, var(--ac-ok))' } }, '開始變平'),
      h('span', { class: 'sj-dash' }, '虛線＝1 倍（跟不開一樣）'),
      h('span', { class: 'sj-cur' }, '框起來的＝你拉的 K')),
    sum2);

  // ── 工具三：人多了還划不划算 ──
  const update3 = () => { draw3(); set.refresh(); };
  const flop = slider(ctx, { label: '每服務一個人、每算一個字的時間', min: 0.01, max: 0.2, step: 0.01, value: 0.04, fmt: f2, onInput: update3 });
  const k3 = slider(ctx, { label: '一次猜幾個字 K', min: 1, max: 12, value: 5, fmt: (v) => `${v} 個`, onInput: update3 });
  const rows = h('ul', { class: 'sj-rows', 'aria-hidden': 'true' });
  const sum3 = h('p', { class: 'pr-sum', role: 'status' });
  const A3 = 0.85;
  function draw3() {
    const f = flop.get();
    const k = k3.get();
    const rs = CONC.map((c) => ratio(c, f, A3, k));
    const top = Math.max(...rs, 1.2) * 1.05;
    rows.replaceChildren(...CONC.map((c, i) => h('li', { 'data-lose': String(rs[i] < 1) },
      h('span', {}, `${c} 人`),
      h('span', { class: 'sj-track' }, h('i', { style: { width: `${(rs[i] / top) * 100}%` } }), h('s', { style: { left: `${(1 / top) * 100}%` } })),
      h('b', {}, `${f2(rs[i])} 倍`))));
    const x = crossAt(f, A3, k);
    const last = rs[rs.length - 1];
    sum3.textContent = x
      ? `計算時間 ${f2(f)}、一次猜 ${k} 個：從 ${x} 人起，開著投機解碼的總產能反而比關掉少（${x} 人時是 ${f2(rs[CONC.indexOf(x)])} 倍）。`
      : `計算時間 ${f2(f)}、一次猜 ${k} 個：一路到 128 人，開著都不虧（128 人時還是關掉的 ${f2(last)} 倍）。`;
  }
  const tool3 = h('div', {},
    h('p', { class: 'pr-fine' }, '第 05 節說的教學用簡化模型：大模型跑一次 = 搬一次權重（算 1）＋ 人數 × 每人每字的計算時間。開投機解碼時，每人每次要驗 K+1 個字，再加上草稿的時間（草稿成本 6%、接受率 0.85）。計算時間越小＝這張卡算力越強。'),
    h('div', { class: 'pr-ctrls' }, flop.el, k3.el),
    h('p', { class: 'pr-fine' }, '每一列：同時服務這麼多人時，開著的總產能是關掉的幾倍（直線＝1 倍，紅色＝開著反而少）。'),
    rows, sum3);

  const s2 = scanK(0.85, 0.06);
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
      explain: () => `算出來（一次猜 5 個）：接受率 0.40、0.60、0.85、0.95 時，每輪平均推進 ${[0.4, 0.6, 0.85, 0.95].map((a) => f2(expected(a, 5))).join('、')} 個字，0.40 到 0.95 翻了 3 倍多；接受率留在 0.40、改猜 12 個只有 <strong>${f2(expected(0.4, 12))}</strong> 個。接受率才是主旋鈕。請 AI 幫你加速時，先要它量出你的工作上草稿的接受率；接受率低，就換猜得更準的草稿，而不是叫它把「一次猜幾個字」調大。`,
      apply: () => { a1.set(0.95); k1.set(5); draw1(); },
      panel: tool1,
      panelTitle: '試算工具：大模型每驗一次，平均推進幾個字',
    },
    {
      title: '一次猜幾個最好',
      q: '接受率 0.85，草稿猜一個字的時間是大模型跑一次的 6%。一次猜的字數從 1 個試到 20 個，「比不開快幾倍」會怎麼變？你會挑哪個？',
      options: [
        { text: '一路變快，猜 20 個最快', why: `草稿每多猜一個字，時間就照付；那個字要有用，前面卻得全中。猜 20 個只快 ${f2(s2.ys[19])} 倍，比猜 ${s2.best} 個的 ${f2(s2.ys[s2.best - 1])} 倍慢。` },
        { text: `先上升、在中間到頂（猜 ${s2.best} 個）再慢慢掉；頂點附近很平，挑開始變平的 ${s2.flat} 個左右`, why: `猜 ${s2.flat} 個已經快 ${f2(s2.ys[s2.flat - 1])} 倍，再多猜 ${s2.best - s2.flat} 個只多快約 ${pct(s2.ys[s2.best - 1] / s2.ys[s2.flat - 1] - 1)}，卻每輪多花 ${s2.best - s2.flat} 次草稿、多吃大模型的算力。` },
        { text: '猜 1 個最好，猜越多、輸出越容易出錯', why: `投機解碼是無損的，猜幾個都不影響輸出正確與否（第 04 節）；猜 1 個只快 ${f2(s2.ys[0])} 倍，白白放掉速度。` },
      ],
      answer: 1,
      explain: () => `算出來：猜 1 個快 ${f2(s2.ys[0])} 倍、${s2.flat} 個快 ${f2(s2.ys[s2.flat - 1])} 倍、${s2.best} 個是最高點 <strong>${f2(s2.ys[s2.best - 1])} 倍</strong>、20 個掉回 ${f2(s2.ys[19])} 倍。每多猜一個字，有用的機率是接受率一路乘下去，越後面越小；草稿的時間卻一個一個加上去。所以最高點附近很平，多花的算力換不到多少速度。跟 AI 講：「把一次猜幾個字從小到大試一遍，挑快慢曲線開始變平的那個，不要挑最高點」。`,
      apply: () => { a2.set(0.85); d2.set(0.06); k2.set(s2.flat); draw2(); },
      panel: tool2,
      panelTitle: '試算工具：一次猜 1 到 20 個字，各快幾倍',
    },
    {
      title: '換一張更強的卡',
      q: `同樣接受率 0.85、一次猜 5 個。在一張卡上，同時服務的人到了 ${crossAt(0.04, 0.85, 5)} 人，開著投機解碼的總產能就比關掉少。換一張**算力強 4 倍**的卡（每服務一個人、每算一個字的時間從 0.04 變 0.01），這個「開始虧」的人數會怎樣？`,
      options: [
        { text: '變少：卡越強，越早該關掉', why: '方向反了。投機解碼花的是閒置的算力；算力越充裕，要更多人才塞得滿，開始虧的人數會往後延。' },
        { text: '變多：要更多人才會開始虧，甚至 128 人內都不虧', why: '划不划算取決於算力還閒不閒（第 05 節）。算力強 4 倍，同樣人數下閒置的算力多很多，多驗的字仍是用閒置的算力在算。' },
        { text: '不變：只看接受率和一次猜幾個字', why: '接受率和猜幾個字決定「賺多少字」，但付出的是算力，算力夠不夠要看這張卡和同時服務幾個人。' },
      ],
      answer: 1,
      explain: () => {
        const r128 = ratio(128, 0.01, 0.85, 5);
        return `算出來：計算時間 0.04 時，從 <strong>${crossAt(0.04, 0.85, 5)} 人</strong>起開著比較虧；換成 0.01，一路到 128 人開著都還是關掉的 ${f2(r128)} 倍，<strong>128 人內都不虧</strong>；反過來拉到 0.12（算力弱的卡），${crossAt(0.12, 0.85, 5)} 人就開始虧。同一個接受率、同樣猜幾個字，換一張卡結論就會反過來，所以別照抄別人「開著比較快」或「人多就關掉」的結論：請 AI 在你自己的卡上、照你預期同時服務的人數，開和關各測一次總產能，用數字決定。`;
      },
      apply: () => { flop.set(0.01); k3.set(5); draw3(); },
      panel: tool3,
      panelTitle: '試算工具：同時服務幾個人時，開著還划不划算',
    },
  ];

  draw1();
  draw2();
  draw3();
  const set = predictSet(ctx, { questions });
}
