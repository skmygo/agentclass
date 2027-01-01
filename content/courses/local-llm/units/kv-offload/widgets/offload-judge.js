// KV 卸載：三題先猜再算，沿用舊實驗場（tag legacy-2026-12-10 的 content/local-llm/kv-offload/lesson.py）的三個 LEVEL：
//   1. KV 壓成一半大小（notebook 的 fp8 選項：每個數 2 bytes → 1 byte），128k 上下文該放哪一層
//   2. 純頻寬算出的加速比上限（約 25 倍）與實測（1.2 倍）差很多時怎麼看
//   3. 給一組數字（重算很快、SSD 較慢），從 SSD 撈回還划不划算
// 算法照 notebook：
//   每 token KV = 2 × 層數 × KV head 數 × 128 × 每個數的 bytes；8B 級 = 2 × 32 × 8 × 128 × 2 = 131072 bytes（128 KB）
//   KV 需求（GB）= 上下文 token 數 × 人數 × 每 token bytes ÷ 1024³；比可用 VRAM 小 → VRAM，比 CPU RAM 小 → CPU RAM，否則 SSD
//   重算時間 = 前綴長度 ÷ prefill 吞吐；載回時間 = 前綴長度 × 每 token KV ÷ 該層頻寬（CPU RAM 50、SSD 6 GB/s）
//   加速比上限 = 頻寬 ÷（prefill 吞吐 × 每 token KV）；損益平衡 prefill 吞吐 = 頻寬 ÷ 每 token KV
// 預設門檻照 notebook 與課文：可用 VRAM 10 GB、CPU RAM 64 GB；前綴 10k token（課文開頭與第 04 節）。
// 改題目或數字時，unit.md 裡 <ac-widget> 的替代說明要一起改。
import { predictSet, slider, bar, SLIDER_CSS } from '../../_shared/predict.js';

const GiB = 1024 ** 3;
const KV_FULL = 2 * 32 * 8 * 128 * 2; // 131072 bytes = 128 KB
const BW_CPU = 50; // GB/s
const PREFIX = 10000; // token
const CTX = [
  { id: '8192', label: '8k' },
  { id: '32768', label: '32k' },
  { id: '131072', label: '128k' },
  { id: '1000000', label: '1M' },
];

const needGB = (tokens, people, kvBytes) => (tokens * people * kvBytes) / GiB;
const tierOf = (gb, vram, ram) => (gb < vram ? 'vram' : gb < ram ? 'cpu' : 'ssd');
const TIER = { vram: '顯示卡（VRAM）就放得下', cpu: '要開 CPU RAM 層', ssd: '這才輪到 SSD 層' };
const recompute = (len, tps) => len / tps; // 秒
const loadBack = (len, kvBytes, bw) => (len * kvBytes) / (bw * GiB); // 秒
const ceiling = (bw, tps, kvBytes) => (bw * GiB) / (tps * kvBytes);
const breakeven = (bw, kvBytes) => (bw * GiB) / kvBytes;

const fmt = (x) => Math.round(x).toLocaleString('en-US');
const gbText = (x) => (x < 1 ? x.toFixed(2) : x < 100 ? String(Number(x.toFixed(1))) : x.toFixed(0));
const times = (x) => (x < 10 ? x.toFixed(2) : x.toFixed(1));
const kbText = (b) => `${b / 1024} KB`;

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  ctx.css(SLIDER_CSS);
  ctx.css(`
.ko-tool { display: grid; gap: .6rem; }
.ko-pick { display: grid; gap: .25rem; }
.ko-pick .ac-choice__btn { min-height: 40px; }
.ko-sum[data-tier="vram"], .ko-sum[data-win="true"] { border-left-color: var(--ac-ok); }
.ko-sum[data-tier="cpu"] { border-left-color: var(--ac-warn, var(--ac-accent)); }
.ko-sum[data-tier="ssd"], .ko-sum[data-win="false"] { border-left-color: var(--ac-danger); }
`);

  // ── 工具一：KV 要放哪一層 ──
  let kv1 = KV_FULL;
  let ctxTok = 131072;
  const update1 = () => { draw1(); set.refresh(); };
  const kvPick1 = choiceGroup([{ id: String(KV_FULL), label: '每 token 128 KB（原樣）' }, { id: String(KV_FULL / 2), label: '64 KB（壓成一半）' }], {
    label: 'KV 怎麼存', variant: 'seg', value: String(kv1), onChange: (id) => { if (id == null) return; kv1 = Number(id); update1(); },
  });
  const ctxPick = choiceGroup(CTX, {
    label: '每人的上下文長度', variant: 'seg', value: String(ctxTok), onChange: (id) => { if (id == null) return; ctxTok = Number(id); update1(); },
  });
  const people = slider(ctx, { label: '同時在線的人數', min: 1, max: 32, value: 1, fmt: (v) => `${v} 人`, onInput: update1 });
  const vram = slider(ctx, { label: '顯示卡扣掉模型後，能放 KV 的 VRAM', min: 2, max: 80, value: 10, fmt: (v) => `${v} GB`, onInput: update1 });
  const ram = slider(ctx, { label: '這台機器的 CPU RAM', min: 8, max: 256, step: 8, value: 64, fmt: (v) => `${v} GB`, onInput: update1 });
  const bNeed = bar(ctx, '需要的 KV', 'pr-a');
  const bVram = bar(ctx, '能放 KV 的 VRAM', 'pr-b');
  const bRam = bar(ctx, 'CPU RAM', 'pr-used');
  const sum1 = h('p', { class: 'pr-sum ko-sum', role: 'status' });
  function draw1() {
    const need = needGB(ctxTok, people.get(), kv1);
    const v = vram.get();
    const r = ram.get();
    const top = Math.max(need, v, r);
    bNeed.update(`${gbText(need)} GB`, need / top);
    bVram.update(`${v} GB`, v / top);
    bRam.update(`${r} GB`, r / top);
    const t = tierOf(need, v, r);
    sum1.dataset.tier = t;
    const label = CTX.find((c) => Number(c.id) === ctxTok).label;
    sum1.textContent = `${label} × ${people.get()} 人，每 token ${kbText(kv1)}：共 ${gbText(need)} GB → ${TIER[t]}。`;
  }
  const tool1 = h('div', { class: 'ko-tool' },
    h('p', { class: 'pr-fine' }, '以 8B 級模型為例（第 05 節：每個 token 的 KV 是 128 KB）。「壓成一半」是把 KV 裡每個數字改用一半的空間存，模型本身不變，每 token 就變 64 KB。'),
    h('div', { class: 'ko-pick' }, h('span', { class: 'pr-fine' }, 'KV 怎麼存'), kvPick1.el),
    h('div', { class: 'ko-pick' }, h('span', { class: 'pr-fine' }, '每人的上下文長度'), ctxPick.el),
    h('div', { class: 'pr-ctrls' }, people.el, vram.el, ram.el),
    bNeed.el, bVram.el, bRam.el, sum1,
    h('p', { class: 'pr-fine' }, '判斷順序照第 05 節：先看顯示卡放不放得下，放不下再看 CPU RAM，CPU RAM 也裝不下才輪到 SSD。'));

  // ── 工具二：撈回來比重算快多少 ──
  let kv2 = KV_FULL;
  const update2 = () => { draw2(); set.refresh(); };
  const kvPick2 = choiceGroup([{ id: String(KV_FULL), label: '每 token 128 KB（原樣）' }, { id: String(KV_FULL / 2), label: '64 KB（壓成一半）' }], {
    label: 'KV 怎麼存', variant: 'seg', value: String(kv2), onChange: (id) => { if (id == null) return; kv2 = Number(id); update2(); },
  });
  const tps = slider(ctx, { label: '重算速度（每秒能 prefill 幾個 token）', min: 1000, max: 20000, step: 1000, value: 2000, fmt: (v) => `每秒 ${fmt(v)} token`, onInput: update2 });
  const bw = slider(ctx, { label: 'SSD 每秒實際能讀多少（頻寬）', min: 0.5, max: 7, step: 0.5, value: 6, fmt: (v) => `每秒 ${v} GB`, onInput: update2 });
  const bRe = bar(ctx, '重算（從頭 prefill）', 'pr-a');
  const bSsd = bar(ctx, '從 SSD 撈回', 'pr-b');
  const bCpu = bar(ctx, '從 CPU RAM 撈回（每秒 50 GB）', 'pr-used');
  const sum2 = h('p', { class: 'pr-sum ko-sum', role: 'status' });
  function draw2() {
    const re = recompute(PREFIX, tps.get());
    const ssd = loadBack(PREFIX, kv2, bw.get());
    const cpu = loadBack(PREFIX, kv2, BW_CPU);
    const top = Math.max(re, ssd, cpu);
    bRe.update(`${re.toFixed(2)} 秒`, re / top);
    bSsd.update(`${ssd.toFixed(2)} 秒`, ssd / top);
    bCpu.update(`${cpu.toFixed(3)} 秒`, cpu / top);
    const c = ceiling(bw.get(), tps.get(), kv2);
    const be = breakeven(bw.get(), kv2);
    sum2.dataset.win = String(c > 1);
    sum2.textContent = (c > 1 ? `只算搬資料，從 SSD 撈回最多比重算快 ${times(c)} 倍。` : `只算搬資料，從 SSD 撈回的速度也只有重算的 ${times(c)} 倍。`)
      + `重算要快到每秒 ${fmt(be)} token 才會和 SSD 打平（損益平衡）；`
      + (c > 1 ? '你的重算比這慢，SSD 有機會贏，實際贏多少要實測。' : '你的重算比這還快，連上限都輸：從 SSD 搬回來比重算還慢。');
  }
  const tool2 = h('div', { class: 'ko-tool' },
    h('p', { class: 'pr-fine' }, `一段 ${fmt(PREFIX)} token 的前綴，兩種拿回 KV 的方式各要多久：重算時間 ＝ 前綴長度 ÷ 重算速度；撈回時間 ＝ KV 大小 ÷ 那一層每秒能搬多少（頻寬）。`),
    h('div', { class: 'ko-pick' }, h('span', { class: 'pr-fine' }, 'KV 怎麼存'), kvPick2.el),
    h('div', { class: 'pr-ctrls' }, tps.el, bw.el),
    bRe.el, bSsd.el, bCpu.el, sum2,
    h('p', { class: 'pr-fine' }, '這裡只算「搬資料」和「重算」兩件事，是上限。真正撈回一次還要找到那幾塊、搬進顯示卡、等引擎排進去，實測會比上限低（第 04 節的公開實測是 1.1–2.3 倍）。'));

  const setTool2 = (k, t, b) => { kv2 = k; kvPick2.set(String(k)); tps.set(t); bw.set(b); draw2(); };

  const q1Half = needGB(131072, 1, KV_FULL / 2);
  const q1Full = needGB(131072, 1, KV_FULL);
  const q2Ceil = ceiling(6, 2000, KV_FULL);
  const q3Ceil = ceiling(2, 20000, KV_FULL);

  const questions = [
    {
      title: 'KV 壓成一半',
      q: `8B 級模型、單人 128k 上下文，KV 要 ${gbText(q1Full)} GB；顯示卡扣掉模型後剩 10 GB 能放 KV，機器有 64 GB CPU RAM，所以本來要開 CPU RAM 層。如果把 KV **壓成一半大小**（每 token 從 128 KB 變 64 KB），該放哪一層？`,
      options: [
        { text: '還是要開 CPU RAM 層：128k 這麼長，顯示卡一定放不下', why: `上下文沒變，但每 token 小了一半：${gbText(q1Full)} GB 變 ${gbText(q1Half)} GB，比 10 GB 小。` },
        { text: '顯示卡就放得下，什麼卸載層都不用開', why: `${gbText(q1Half)} GB 比 10 GB 小，vLLM 內建的快取在最快的那一層就處理好了。` },
        { text: '保險起見開 SSD 層', why: '第 05 節：SSD 層要等 CPU RAM 也裝不下才輪到；這裡連 CPU RAM 都用不到。' },
      ],
      answer: 1,
      explain: () => `算出來：128k × 1 人，原樣要 ${gbText(q1Full)} GB（要開 CPU RAM 層），壓成一半要 <strong>${gbText(q1Half)} GB</strong>，顯示卡的 10 GB 就放得下。同樣壓一半，第 05 節表裡「10 個人各 8k」從 ${gbText(needGB(8192, 10, KV_FULL))} GB 變 ${gbText(needGB(8192, 10, KV_FULL / 2))} GB，也回到顯示卡；1M 從 ${gbText(needGB(1e6, 1, KV_FULL))} GB 變 ${gbText(needGB(1e6, 1, KV_FULL / 2))} GB，從 SSD 層回到 CPU RAM 層。所以請 AI 規劃卸載之前，先要它算出 KV 一共多大、能不能先把 KV 變小或把上下文縮短；常常整個問題就消失了。`,
      apply: () => { kv1 = KV_FULL / 2; kvPick1.set(String(kv1)); ctxTok = 131072; ctxPick.set('131072'); people.set(1); vram.set(10); ram.set(64); draw1(); },
      panel: tool1,
      panelTitle: '試算工具：KV 一共多大、該放哪一層',
    },
    {
      title: '上限與實測',
      q: `8B 級模型（每 token 的 KV 128 KB）、每秒能 prefill 2,000 token、SSD 每秒能讀 6 GB。只算搬資料，一段 10k 前綴從 SSD 撈回比重算快約 ${Math.round(q2Ceil)} 倍；實際量冷啟動和從 SSD 撈回的 TTFT，只快 1.2 倍。怎麼看這兩個數字？`,
      options: [
        { text: `實測一定哪裡有問題，應該快到接近 ${Math.round(q2Ceil)} 倍`, why: `${Math.round(q2Ceil)} 倍只算了搬資料；真正撈回一次還要找到那幾塊、搬進顯示卡、等引擎排進去，這些都不在算式裡，實測本來就會低很多。` },
        { text: `${Math.round(q2Ceil)} 倍是上限：它說 SSD 有機會贏，實際贏多少以實測為準`, why: '第 04 節：模型告訴你誰有機會贏，實測告訴你實際贏多少。' },
        { text: '上限這麼高，就該開 SSD 層', why: '該不該開看第 05 節的兩個條件：KV 大到 CPU RAM 裝不下、同一段長前綴會重複用。加速比只回答「撈回來比重算快多少」。' },
      ],
      answer: 1,
      explain: () => {
        const re = recompute(PREFIX, 2000);
        const ssd = loadBack(PREFIX, KV_FULL, 6);
        return `算出來：10k 前綴重算要 ${re.toFixed(2)} 秒，從 SSD 搬回只要 ${ssd.toFixed(2)} 秒，上限 ${times(q2Ceil)} 倍。要打平，重算得快到每秒 ${fmt(breakeven(6, KV_FULL))} token；工具裡把重算速度拉到最右邊（每秒 20,000）都還追不上，所以這個上限幾乎總是大於 1。實測 1.2 倍代表一次撈回其實花了約 ${(re / 1.2).toFixed(2)} 秒，其中只有 ${ssd.toFixed(2)} 秒在搬資料。所以請 AI 驗收卸載效果時，要它拿實測的 TTFT（冷啟動對比從 SSD 撈回）來報，不要把算出來的上限當成果。`;
      },
      apply: () => setTool2(KV_FULL, 2000, 6),
      panel: tool2,
      panelTitle: '試算工具：撈回來比重算快多少',
    },
    {
      title: '這組數字划不划算',
      q: '給你一組數字：同一顆 8B 級模型（每 token 的 KV 128 KB），顯示卡很快、每秒能 prefill 20,000 token，SSD 實際每秒只讀得到 2 GB。為了省重算，值得把 KV 往 SSD 丟嗎？',
      options: [
        { text: '值得：從 SSD 撈回一定比重算快', why: `算給你看：10k 前綴重算要 ${recompute(PREFIX, 20000).toFixed(2)} 秒，從 SSD 搬回要 ${loadBack(PREFIX, KV_FULL, 2).toFixed(2)} 秒。` },
        { text: '不值得：連只算搬資料的上限都不到 1 倍，實際只會更慢', why: `上限只有 ${times(q3Ceil)} 倍，也就是搬回來比重算還慢；實測又只會比上限低。` },
        { text: '先開再說，實測可能比上限好', why: '上限只算了搬資料；真正撈回一次還多了找資料、搬進顯示卡等時間，只會比上限低。' },
      ],
      answer: 1,
      explain: () => `算出來：SSD 每秒 2 GB 時，重算要快到每秒 ${fmt(breakeven(2, KV_FULL))} token 才和 SSD 打平；這台每秒 20,000，比打平點還快，上限只有 <strong>${times(q3Ceil)} 倍</strong>。同一台顯示卡，換成每秒 6 GB 的 SSD 上限是 ${times(ceiling(6, 20000, KV_FULL))} 倍，KV 壓成一半是 ${times(ceiling(2, 20000, KV_FULL / 2))} 倍，改放 CPU RAM 層是 ${times(ceiling(BW_CPU, 20000, KV_FULL))} 倍。這就是第 04 節說的「計算越重越賺」反過來：重算很便宜時，撈回來省不到什麼。所以請 AI 評估要不要往 SSD 丟之前，要它用你這台實際量到的重算速度和 SSD 實際讀取速度（不是包裝上寫的）算出打平點；重算比打平點快，就別往 SSD 丟。`,
      apply: () => setTool2(KV_FULL, 20000, 2),
      panel: tool2,
      panelTitle: '試算工具：撈回來比重算快多少',
    },
  ];

  draw1();
  draw2();
  const set = predictSet(ctx, { questions });
}
