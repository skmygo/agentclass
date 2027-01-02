// KV 卸載：三題先猜再算，沿用舊實驗場（tag legacy-2026-12-10 的 content/local-llm/kv-offload/lesson.py）的三個 LEVEL：
//   1. KV 壓成一半大小（notebook 的 fp8 選項：每個數 2 bytes → 1 byte），128k 上下文該放哪一層
//   2. 純頻寬算出的加速比上限（約 25 倍）與實測（1.2 倍）差很多時怎麼看
//   3. 給一組數字（重算很快、SSD 較慢），從 SSD 撈回還划不划算
// 算法照 notebook：
//   每 token KV = 2 × 層數 × KV head 數 × 128 × 每個數的 bytes；8B 級 = 2 × 32 × 8 × 128 × 2 = 131072 bytes（128 KB）
//   KV 需求（GB）= 上下文 token 數 × 人數 × 每 token bytes ÷ 1024³；比可用 VRAM 小 → VRAM，比 CPU RAM 小 → CPU RAM，否則 SSD
//   （剛好相等算放不下，和課文第 05 節表裡「10 個人各 8k＝10 GB → CPU RAM」一致）
//   重算時間 = 前綴長度 ÷ prefill 吞吐；載回時間 = 前綴長度 × 每 token KV ÷ 該層頻寬（CPU RAM 50、SSD 6 GB/s）
//   加速比上限 = 頻寬 ÷（prefill 吞吐 × 每 token KV）；損益平衡 prefill 吞吐 = 頻寬 ÷ 每 token KV
// 預設門檻照 notebook 與課文：可用 VRAM 10 GB、CPU RAM 64 GB；前綴 10k token（課文開頭與第 04 節）。
// 改題目或數字時，unit.md 裡 <ac-widget> 的替代說明要一起改。
//
// 題組邏輯原本用 ../../_shared/predict.js 的 predictSet；這個單元改成自己的版本（其他單元仍用共用版）：
// - 第一次答錯只給提示、可以再選一次；答對、第二次答錯或按「看答案」之後就鎖住，這時才把工具設成這題的情況。
// - 看過答案後按「全部重來」再答，不再寫「答對了」，也不計分；重來時兩個工具回到起始狀態，答案不會留在畫面上。
// - 選項每次載入打亂順序；說明、提示不用「第幾個」指選項。
// - 畫面上的結論、解說裡講到試算工具現況的句子，都從工具目前的狀態算出來（剛好相等、幾乎打平都照實說）。
// - 每個控制項正下方有一行跟著變的結論（含整體結果），手機上不用往下捲。
import { slider, bar, SLIDER_CSS } from '../../_shared/predict.js';

const GiB = 1024 ** 3;
const KV_FULL = 2 * 32 * 8 * 128 * 2; // 131072 bytes = 128 KB
const KV_HALF = KV_FULL / 2;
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
const kvName = (b) => (b === KV_FULL ? '每 token 128 KB（原樣）' : '每 token 64 KB（壓成一半）');
const ctxLabel = (tok) => CTX.find((c) => Number(c.id) === tok).label;
const same = (a, b) => Math.abs(a - b) < 1e-9;

// ── 工具一的算式：s = {kv, tok, n, v, r} ──
function calc1(s) {
  const need = needGB(s.tok, s.n, s.kv);
  return { ...s, need, tier: tierOf(need, s.v, s.r) };
}
// 該放哪一層（剛好相等時照實說沒有餘裕）
function verdict(c) {
  if (c.tier === 'vram') return TIER.vram;
  if (c.tier === 'cpu') return same(c.need, c.v) ? `剛好等於能放 KV 的 ${c.v} GB，一點餘裕都沒有，${TIER.cpu}` : TIER.cpu;
  if (same(c.need, c.r)) return `剛好等於 CPU RAM 的 ${c.r} GB，一點餘裕都沒有，${TIER.ssd}`;
  return TIER.ssd;
}
// 和 verdict 一樣，但剛好等於 VRAM 的那句省掉（前面已經說過）
const tierShort = (c) => (c.tier === 'cpu' ? TIER.cpu : verdict(c));
const sum1Text = (c) => `${ctxLabel(c.tok)} × ${c.n} 人，每 token ${kbText(c.kv)}：共 ${gbText(c.need)} GB → ${verdict(c)}。`;
function vramLine(c) {
  const head = `能放 KV 的 VRAM ${c.v} GB，需要 ${gbText(c.need)} GB：`;
  if (c.need < c.v) return `${head}放得下，還剩 ${gbText(c.v - c.need)} GB → ${TIER.vram}。`;
  if (same(c.need, c.v)) return `${head}剛好一樣大，一點餘裕都沒有，算放不下 → ${tierShort(c)}。`;
  return `${head}差 ${gbText(c.need - c.v)} GB，放不下 → ${tierShort(c)}。`;
}
function ramLine(c) {
  const head = `CPU RAM ${c.r} GB：`;
  if (c.tier === 'vram') return `${head}顯示卡就放得下（${gbText(c.need)} GB），用不到 CPU RAM 層，CPU RAM 多大都一樣。`;
  if (c.need < c.r) return `${head}裝得下 ${gbText(c.need)} GB，還剩 ${gbText(c.r - c.need)} GB → ${TIER.cpu}。`;
  if (same(c.need, c.r)) return `${head}和需要的 ${gbText(c.need)} GB 剛好一樣大，一點餘裕都沒有 → ${TIER.ssd}。`;
  return `${head}需要 ${gbText(c.need)} GB，差 ${gbText(c.need - c.r)} GB 裝不下 → ${TIER.ssd}。`;
}
function kvLine1(c) {
  const other = calc1({ ...c, kv: c.kv === KV_FULL ? KV_HALF : KV_FULL });
  const otherName = other.kv === KV_FULL ? '原樣（128 KB）' : '壓成一半（64 KB）';
  const diff = other.tier === c.tier ? '，放的層一樣' : ` → ${verdict(other)}`;
  return `${kvName(c.kv)}：${ctxLabel(c.tok)} × ${c.n} 人共 ${gbText(c.need)} GB → ${verdict(c)}。${otherName}的話是 ${gbText(other.need)} GB${diff}。`;
}
const ctxLine = (c) => `每人 ${ctxLabel(c.tok)}：× ${c.n} 人、每 token ${kbText(c.kv)}，共 ${gbText(c.need)} GB → ${verdict(c)}。`;
const peopleLine = (c) => `${c.n} 人同時在線：每人 ${ctxLabel(c.tok)}、每 token ${kbText(c.kv)}，共 ${gbText(c.need)} GB → ${verdict(c)}。`;

// ── 工具二的算式：s = {kv, tps, bw} ──
function calc2(s) {
  const re = recompute(PREFIX, s.tps);
  const ssd = loadBack(PREFIX, s.kv, s.bw);
  const cpu = loadBack(PREFIX, s.kv, BW_CPU);
  return { ...s, re, ssd, cpu, c: ceiling(s.bw, s.tps, s.kv), be: breakeven(s.bw, s.kv) };
}
const near = (c) => Math.abs(c.c - 1) < 0.05;
function ratioText(c) {
  if (near(c)) return `只算搬資料，SSD 撈回和重算幾乎一樣快（${times(c.c)} 倍）`;
  return c.c > 1 ? `只算搬資料，SSD 撈回最多比重算快 ${times(c.c)} 倍` : `只算搬資料，SSD 撈回也比重算慢（只有重算的 ${times(c.c)} 倍）`;
}
const vsBe = (c) => (Math.abs(c.tps - c.be) < 1 ? '你的剛好一樣快' : c.tps < c.be ? '你的比它慢' : '你的比它快');
const kvLine2 = (c) => `${kvName(c.kv)}：10k 前綴從 SSD 撈回 ${c.ssd.toFixed(2)} 秒、重算 ${c.re.toFixed(2)} 秒 → ${ratioText(c)}。`;
const tpsLine = (c) => `每秒 ${fmt(c.tps)} token：重算 10k 前綴要 ${c.re.toFixed(2)} 秒；打平點是每秒 ${fmt(c.be)} token，${vsBe(c)} → ${ratioText(c)}。`;
const bwLine = (c) => `SSD 每秒 ${c.bw} GB：撈回 10k 前綴要 ${c.ssd.toFixed(2)} 秒（重算 ${c.re.toFixed(2)} 秒）→ ${ratioText(c)}。`;
function sum2Text(c) {
  let tail;
  if (near(c)) tail = `你的重算（每秒 ${fmt(c.tps)}）和打平點差不多，只算搬資料時兩邊幾乎一樣快。`;
  else if (c.c > 1) tail = `你的重算（每秒 ${fmt(c.tps)}）比這慢，所以只算搬資料時，從 SSD 撈回比較快。`;
  else tail = `你的重算（每秒 ${fmt(c.tps)}）比這還快，連只算搬資料都輸：從 SSD 搬回來比重算還慢。`;
  return `${ratioText(c)}。重算要快到每秒 ${fmt(c.be)} token 才會和 SSD 打平（損益平衡）；${tail}`;
}

const CSS = `
.pr { display: grid; gap: .85rem; line-height: 1.6; }
.pr p { margin: 0; }
.pr-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.pr-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.pr-opts .ac-btn { width: 100%; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.pr-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.pr-opts .ac-btn:disabled { opacity: 1; cursor: default; }
.pr-opts .ac-btn.ko-ans { border-color: var(--ac-ok); }
.ko-tag { margin-left: .4rem; font-size: .84rem; font-weight: 400; color: var(--ac-fg-muted); white-space: nowrap; }
.ac-wnote p + p { margin-top: .35rem; }
.ko-fbtools { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .45rem; }
.ko-ptr { font-size: .92rem; display: grid; gap: .4rem; justify-items: start; }
.ko-ptr[hidden] { display: none; }
.pr-tool { display: grid; gap: .7rem; padding-top: .2rem; }
.pr-toolhead { font-size: .9rem; color: var(--ac-fg-muted); }
.pr-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.pr-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
.ko .ac-btn, .ko .ac-choice__btn { min-height: 44px; }
.ko .pr-slider input[type="range"] { min-height: 44px; }
.ko-tool { display: grid; gap: .6rem; }
.ko-ctrl { display: grid; gap: .25rem; align-content: start; }
.ko-live { margin: 0; padding: .3rem .55rem; border-left: 3px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .88rem; line-height: 1.5; }
.ko-sum[data-tier="vram"], .ko-sum[data-win="true"] { border-left-color: var(--ac-ok); }
.ko-sum[data-tier="cpu"], .ko-sum[data-win="even"] { border-left-color: var(--ac-warn, var(--ac-accent)); }
.ko-sum[data-tier="ssd"], .ko-sum[data-win="false"] { border-left-color: var(--ac-danger); }
`;

const START1 = { kv: KV_FULL, tok: 131072, n: 1, v: 10, r: 64 };
const START2 = { kv: KV_FULL, tps: 2000, bw: 6 };

export function mount(el, ctx) {
  const { h, choiceGroup, note, inlineMd } = ctx.lib;
  ctx.css(SLIDER_CSS + CSS);

  let onToolChange = () => {};
  // auto[t]：工具 t 目前的狀態是不是作答後自動設的（讀者還沒自己動過）
  const auto = { 1: false, 2: false };

  // ── 工具一：KV 要放哪一層 ──
  let kv1 = START1.kv;
  let ctxTok = START1.tok;
  const update1 = () => { draw1(); auto[1] = false; onToolChange(); };
  const kvPick1 = choiceGroup([{ id: String(KV_FULL), label: '每 token 128 KB（原樣）' }, { id: String(KV_HALF), label: '64 KB（壓成一半）' }], {
    label: 'KV 怎麼存', variant: 'seg', value: String(kv1), onChange: (id) => { if (id == null) { kvPick1.set(String(kv1)); return; } kv1 = Number(id); update1(); },
  });
  const ctxPick = choiceGroup(CTX, {
    label: '每人的上下文長度', variant: 'seg', value: String(ctxTok), onChange: (id) => { if (id == null) { ctxPick.set(String(ctxTok)); return; } ctxTok = Number(id); update1(); },
  });
  const people = slider(ctx, { label: '同時在線的人數', min: 1, max: 32, value: START1.n, fmt: (v) => `${v} 人`, onInput: update1 });
  const vram = slider(ctx, { label: '顯示卡扣掉模型後，能放 KV 的 VRAM', min: 2, max: 80, value: START1.v, fmt: (v) => `${v} GB`, onInput: update1 });
  const ram = slider(ctx, { label: '這台機器的 CPU RAM', min: 8, max: 256, step: 8, value: START1.r, fmt: (v) => `${v} GB`, onInput: update1 });
  const liveKv1 = h('p', { class: 'ko-live' });
  const liveCtx = h('p', { class: 'ko-live' });
  const livePeople = h('p', { class: 'ko-live' });
  const liveVram = h('p', { class: 'ko-live' });
  const liveRam = h('p', { class: 'ko-live' });
  const bNeed = bar(ctx, '需要的 KV', 'pr-a');
  const bVram = bar(ctx, '能放 KV 的 VRAM', 'pr-b');
  const bRam = bar(ctx, 'CPU RAM', 'pr-used');
  const sum1 = h('p', { class: 'pr-sum ko-sum', role: 'status' });
  const state1 = () => ({ kv: kv1, tok: ctxTok, n: people.get(), v: vram.get(), r: ram.get() });
  function draw1() {
    const c = calc1(state1());
    const top = Math.max(c.need, c.v, c.r);
    bNeed.update(`${gbText(c.need)} GB`, c.need / top);
    bVram.update(`${c.v} GB`, c.v / top);
    bRam.update(`${c.r} GB`, c.r / top);
    liveKv1.textContent = kvLine1(c);
    liveCtx.textContent = ctxLine(c);
    livePeople.textContent = peopleLine(c);
    liveVram.textContent = vramLine(c);
    liveRam.textContent = ramLine(c);
    sum1.dataset.tier = c.tier;
    sum1.textContent = sum1Text(c);
  }
  const setTool1 = (s) => {
    kv1 = s.kv; kvPick1.set(String(s.kv)); ctxTok = s.tok; ctxPick.set(String(s.tok));
    people.set(s.n); vram.set(s.v); ram.set(s.r); draw1();
  };
  const tool1 = h('div', { class: 'ko-tool' },
    h('p', { class: 'pr-fine' }, '以 8B 級模型為例（第 05 節：每個 token 的 KV 是 128 KB）。「壓成一半」是把 KV 裡每個數字改用一半的空間存，模型本身不變，每 token 就變 64 KB。'),
    h('div', { class: 'ko-ctrl' }, h('span', { class: 'pr-fine' }, 'KV 怎麼存'), kvPick1.el, liveKv1),
    h('div', { class: 'ko-ctrl' }, h('span', { class: 'pr-fine' }, '每人的上下文長度'), ctxPick.el, liveCtx),
    h('div', { class: 'pr-ctrls' },
      h('div', { class: 'ko-ctrl' }, people.el, livePeople),
      h('div', { class: 'ko-ctrl' }, vram.el, liveVram),
      h('div', { class: 'ko-ctrl' }, ram.el, liveRam)),
    bNeed.el, bVram.el, bRam.el, sum1,
    h('p', { class: 'pr-fine' }, '判斷順序照第 05 節：先看顯示卡放不放得下，放不下再看 CPU RAM，CPU RAM 也裝不下才輪到 SSD。剛好一樣大也算放不下（沒有一點餘裕）。'));

  // ── 工具二：撈回來比重算快多少 ──
  let kv2 = START2.kv;
  const update2 = () => { draw2(); auto[2] = false; onToolChange(); };
  const kvPick2 = choiceGroup([{ id: String(KV_FULL), label: '每 token 128 KB（原樣）' }, { id: String(KV_HALF), label: '64 KB（壓成一半）' }], {
    label: 'KV 怎麼存', variant: 'seg', value: String(kv2), onChange: (id) => { if (id == null) { kvPick2.set(String(kv2)); return; } kv2 = Number(id); update2(); },
  });
  const tps = slider(ctx, { label: '重算速度（每秒能 prefill 幾個 token）', min: 1000, max: 20000, step: 1000, value: START2.tps, fmt: (v) => `每秒 ${fmt(v)} token`, onInput: update2 });
  const bw = slider(ctx, { label: 'SSD 每秒實際能讀多少（頻寬）', min: 0.5, max: 7, step: 0.5, value: START2.bw, fmt: (v) => `每秒 ${v} GB`, onInput: update2 });
  const liveKv2 = h('p', { class: 'ko-live' });
  const liveTps = h('p', { class: 'ko-live' });
  const liveBw = h('p', { class: 'ko-live' });
  const bRe = bar(ctx, '重算（從頭 prefill）', 'pr-a');
  const bSsd = bar(ctx, '從 SSD 撈回', 'pr-b');
  const bCpu = bar(ctx, '從 CPU RAM 撈回（每秒 50 GB）', 'pr-used');
  const sum2 = h('p', { class: 'pr-sum ko-sum', role: 'status' });
  const state2 = () => ({ kv: kv2, tps: tps.get(), bw: bw.get() });
  function draw2() {
    const c = calc2(state2());
    const top = Math.max(c.re, c.ssd, c.cpu);
    bRe.update(`${c.re.toFixed(2)} 秒`, c.re / top);
    bSsd.update(`${c.ssd.toFixed(2)} 秒`, c.ssd / top);
    bCpu.update(`${c.cpu.toFixed(3)} 秒`, c.cpu / top);
    liveKv2.textContent = kvLine2(c);
    liveTps.textContent = tpsLine(c);
    liveBw.textContent = bwLine(c);
    sum2.dataset.win = near(c) ? 'even' : String(c.c > 1);
    sum2.textContent = sum2Text(c);
  }
  const setTool2 = (s) => { kv2 = s.kv; kvPick2.set(String(s.kv)); tps.set(s.tps); bw.set(s.bw); draw2(); };
  const tool2 = h('div', { class: 'ko-tool' },
    h('p', { class: 'pr-fine' }, `一段 ${fmt(PREFIX)} token 的前綴，兩種拿回 KV 的方式各要多久：重算時間 ＝ 前綴長度 ÷ 重算速度；撈回時間 ＝ KV 大小 ÷ 那一層每秒能搬多少（頻寬）。`),
    h('div', { class: 'ko-ctrl' }, h('span', { class: 'pr-fine' }, 'KV 怎麼存'), kvPick2.el, liveKv2),
    h('div', { class: 'pr-ctrls' },
      h('div', { class: 'ko-ctrl' }, tps.el, liveTps),
      h('div', { class: 'ko-ctrl' }, bw.el, liveBw)),
    bRe.el, bSsd.el, bCpu.el, sum2,
    h('p', { class: 'pr-fine' }, '這裡只算「搬資料」和「重算」兩件事。'));

  const q1Half = needGB(131072, 1, KV_HALF);
  const q1Full = needGB(131072, 1, KV_FULL);
  const q2Ceil = ceiling(6, 2000, KV_FULL);
  const q3Ceil = ceiling(2, 20000, KV_FULL);
  const describe1 = () => { const c = calc1(state1()); return `${ctxLabel(c.tok)} × ${c.n} 人、每 token ${kbText(c.kv)}、能放 KV 的 VRAM ${c.v} GB、CPU RAM ${c.r} GB：共 ${gbText(c.need)} GB → ${verdict(c)}`; };
  const describe2 = () => { const c = calc2(state2()); return `每 token ${kbText(c.kv)}、重算每秒 ${fmt(c.tps)} token、SSD 每秒 ${c.bw} GB：${ratioText(c)}`; };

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
      hint: '回想第 05 節：KV 一共多大，是上下文長度、人數、每 token 多大三個數相乘。每 token 變一半，總量變多少？再跟顯示卡剩的 10 GB 比。',
      explain: () => `算出來：128k × 1 人，原樣要 ${gbText(q1Full)} GB（要開 CPU RAM 層），壓成一半要 <strong>${gbText(q1Half)} GB</strong>，顯示卡的 10 GB 就放得下。同樣壓一半，第 05 節表裡「10 個人各 8k」從 ${gbText(needGB(8192, 10, KV_FULL))} GB 變 ${gbText(needGB(8192, 10, KV_HALF))} GB，也回到顯示卡（原本的 ${gbText(needGB(8192, 10, KV_FULL))} GB 剛好等於能放的 10 GB，一點餘裕都沒有，所以表裡放在 CPU RAM）；1M 從 ${gbText(needGB(1e6, 1, KV_FULL))} GB 變 ${gbText(needGB(1e6, 1, KV_HALF))} GB，從 SSD 層回到 CPU RAM 層。所以請 AI 規劃卸載之前，先要它算出 KV 一共多大、能不能先把 KV 變小或把上下文縮短；常常整個問題就消失了。`,
      tip: () => `想對照的話：其他維持 1 人、VRAM 10 GB、CPU RAM 64 GB，KV 切回「每 token 128 KB（原樣）」，工具下面的結論會寫「${sum1Text(calc1({ ...START1 }))}」；再把上下文切到 8k、人數拉到 10，會寫「${sum1Text(calc1({ ...START1, tok: 8192, n: 10 }))}」`,
      tool: 1,
      case: { kv: KV_HALF, tok: 131072, n: 1, v: 10, r: 64 },
      same: () => kv1 === KV_HALF && ctxTok === 131072 && people.get() === 1 && vram.get() === 10 && ram.get() === 64,
      describe: describe1,
      panelTitle: '試算工具：KV 一共多大、該放哪一層',
    },
    {
      title: '上限與實測',
      q: `8B 級模型（每 token 的 KV 128 KB）、每秒能 prefill 2,000 token、SSD 每秒能讀 6 GB。只算搬資料，一段 10k 前綴從 SSD 撈回比重算快約 ${Math.round(q2Ceil)} 倍；實際量冷啟動和從 SSD 撈回的 TTFT，只快 1.2 倍。怎麼看這兩個數字？`,
      options: [
        { text: `實測一定哪裡有問題，應該快到接近 ${Math.round(q2Ceil)} 倍`, why: `${Math.round(q2Ceil)} 倍只算了搬資料；真正撈回一次還要找到那幾塊、搬進顯示卡、等引擎排進去，這些都不在算式裡，實測本來就會低很多。` },
        { text: `${Math.round(q2Ceil)} 倍是上限，實際贏多少以實測為準`, why: '第 04 節：模型告訴你誰有機會贏，實測告訴你實際贏多少。算式只算了搬資料；真正撈回一次還要找到那幾塊、搬進顯示卡、等引擎排進去，所以實測會比上限低（第 04 節的公開實測是 1.1–2.3 倍）。' },
        { text: '上限這麼高，就該開 SSD 層', why: '該不該開看第 05 節的兩個條件：KV 大到 CPU RAM 裝不下、同一段長前綴會重複用。加速比只回答「撈回來比重算快多少」。' },
      ],
      answer: 1,
      hint: '回想第 04 節最後一段：算出來的上限和實測各告訴你什麼？算式只算了搬資料，撈回一次還會花在哪些地方？',
      explain: () => {
        const re = recompute(PREFIX, 2000);
        const ssd = loadBack(PREFIX, KV_FULL, 6);
        return `算出來：10k 前綴重算要 ${re.toFixed(2)} 秒，從 SSD 搬回只要 ${ssd.toFixed(2)} 秒，上限 ${times(q2Ceil)} 倍。要打平，重算得快到每秒 ${fmt(breakeven(6, KV_FULL))} token；SSD 每秒 6 GB 時，工具裡把重算速度拉到最右邊（每秒 20,000）都還追不上，上限一直大於 1。實測 1.2 倍代表一次撈回其實花了約 ${(re / 1.2).toFixed(2)} 秒，其中只有 ${ssd.toFixed(2)} 秒在搬資料。所以請 AI 驗收卸載效果時，要它拿實測的 TTFT（冷啟動對比從 SSD 撈回）來報，不要把算出來的上限當成果。`;
      },
      tip: () => `想對照的話：KV 原樣、SSD 每秒 6 GB，把重算速度拉到最右邊，重算速度下面會寫「${tpsLine(calc2({ kv: KV_FULL, tps: 20000, bw: 6 }))}」`,
      tool: 2,
      case: { kv: KV_FULL, tps: 2000, bw: 6 },
      same: () => kv2 === KV_FULL && tps.get() === 2000 && bw.get() === 6,
      describe: describe2,
      panelTitle: '試算工具：撈回來比重算快多少',
    },
    {
      title: '這組數字划不划算',
      q: '給你一組數字：同一顆 8B 級模型（每 token 的 KV 128 KB），顯示卡很快、每秒能 prefill 20,000 token，SSD 實際每秒只讀得到 2 GB。為了省重算，值得把 KV 往 SSD 丟嗎？',
      options: [
        { text: '值得：從 SSD 撈回一定比重算快', why: `算給你看：10k 前綴重算要 ${recompute(PREFIX, 20000).toFixed(2)} 秒，從 SSD 搬回要 ${loadBack(PREFIX, KV_FULL, 2).toFixed(2)} 秒。` },
        { text: '不值得：上限不到 1 倍，實際只會更慢', why: `只算搬資料的上限只有 ${times(q3Ceil)} 倍，也就是搬回來比重算還慢；實測又只會比上限低。` },
        { text: '說不準：上限接近 1 倍，要實測才知道', why: `上限是 ${times(q3Ceil)} 倍，已經小於 1；上限只算了搬資料，真正撈回一次還多了找資料、搬進顯示卡等時間，實測只會比上限低，不必測也知道會輸。` },
      ],
      answer: 1,
      hint: '先算打平點：SSD 每秒 2 GB 時，重算要快到每秒多少 token 才和 SSD 打平？這台每秒 20,000 和它比如何？再想想實測和上限誰比較大。',
      explain: () => `算出來：SSD 每秒 2 GB 時，重算要快到每秒 ${fmt(breakeven(2, KV_FULL))} token 才和 SSD 打平；這台每秒 20,000，比打平點還快，上限只有 <strong>${times(q3Ceil)} 倍</strong>。同一台顯示卡，換成每秒 6 GB 的 SSD 上限是 ${times(ceiling(6, 20000, KV_FULL))} 倍，KV 壓成一半是 ${times(ceiling(2, 20000, KV_HALF))} 倍，改放 CPU RAM 層是 ${times(ceiling(BW_CPU, 20000, KV_FULL))} 倍。這就是第 04 節說的「計算越重越賺」反過來：重算很便宜時，撈回來省不到什麼。所以請 AI 評估要不要往 SSD 丟之前，要它用你這台實際量到的重算速度和 SSD 實際讀取速度（不是包裝上寫的）算出打平點；重算比打平點快，就別往 SSD 丟。`,
      tip: () => `想對照的話：重算速度留在每秒 20,000、KV 原樣，把 SSD 拉到每秒 6 GB，SSD 下面會寫「${bwLine(calc2({ kv: KV_FULL, tps: 20000, bw: 6 }))}」；SSD 留在每秒 2 GB、KV 切成 64 KB，KV 怎麼存下面會寫「${kvLine2(calc2({ kv: KV_HALF, tps: 20000, bw: 2 }))}」`,
      tool: 2,
      case: { kv: KV_FULL, tps: 20000, bw: 2 },
      same: () => kv2 === KV_FULL && tps.get() === 20000 && bw.get() === 2,
      describe: describe2,
      panelTitle: '試算工具：撈回來比重算快多少',
    },
  ];
  const TOOLS = { 1: { el: tool1, set: setTool1, start: START1 }, 2: { el: tool2, set: setTool2, start: START2 } };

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
  const clearAuto = () => { for (const t of [1, 2]) if (auto[t]) { TOOLS[t].set(TOOLS[t].start); auto[t] = false; } };
  const resetTools = () => { for (const t of [1, 2]) { TOOLS[t].set(TOOLS[t].start); auto[t] = false; } };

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
  const ptr = h('div', { class: 'ko-ptr' });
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

  el.append(h('div', { class: 'pr ko' },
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
    tabs.set(String(cur));
    qEl.innerHTML = inlineMd(q.q);

    opts.replaceChildren(...orders[cur].map((oi) => {
      const o = q.options[oi];
      const tried = s.tries.includes(oi);
      let tag = '';
      if (done && oi === q.answer) tag = '正解';
      else if (tried) tag = done ? '你選的' : '不對';
      return h('li', {}, h('button', {
        type: 'button', class: `ac-btn${done && oi === q.answer ? ' ko-ans' : ''}`,
        'aria-pressed': String(tried), disabled: done || tried, onclick: () => pick(oi),
      }, h('span', { html: inlineMd(o.text) }), tag ? h('span', { class: 'ko-tag' }, `（${tag}）`) : null));
    }));

    const ansText = `「${inlineMd(q.options[q.answer].text)}」`;
    if (!done && s.tries.length === 0) {
      fb.say(s.seen
        ? '<p>這題你之前看過答案；可以再選一次複習，但不計分。</p>'
        : '<p>先選一個答案。第一次答錯會先給一個提示，讓你再選一次；答對或看過答案之後，下面的試算工具會設成這題的情況。</p>', 'info');
    } else if (!done) {
      const box = h('div', {},
        h('p', { html: `<strong>還不對。</strong>提示：${inlineMd(q.hint)}` }),
        h('div', { class: 'ko-fbtools' }, h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: revealNow }, '看答案')));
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
  render();
  // 重新打開頁面時，已作答的那一題把工具設回那個情況
  { const { cur, qs } = store.get(); if (isDone(qs[cur], questions[cur])) { applyCase(questions[cur]); drawPointer(); } }
}
