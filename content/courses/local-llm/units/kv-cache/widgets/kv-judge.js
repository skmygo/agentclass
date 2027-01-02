// KV Cache：三題先猜再算，沿用舊實驗場的三個挑戰。
//   1. 每 token 吃多少記憶體（KV 頭數 8 → 32），決定 10 GB 放得下幾個人
//   2. 提示 2000／生成 100 vs 提示 100／生成 2000，KV Cache 在哪邊省的倍數大
//   3. 兩個請求的內容怎麼排，第二個請求能重用的開頭最長
// 算法照課文：每 token bytes = 層數 × KV 頭數 × 128 × 2 × 2；沒有快取時每生一個字重算前面全部（notebook 的 kv_computed）。
// 改題目或數字時，unit.md 裡 <ac-widget> 的替代說明要一起改。
//
// 題組邏輯原本用 ../../_shared/predict.js 的 predictSet；這個單元改成自己的版本（其他單元仍用共用版）：
// - 第一次答錯只給提示、可以再選一次；答對、第二次答錯或按「看答案」之後就鎖住，這時才把工具設成這題的情況。
// - 看過答案後按「全部重來」再答，不再寫「答對了」，也不計分；重來時工具回到起始狀態，答案不會留在畫面上。
// - 選項每次載入打亂順序；說明、提示不用「第幾個」指選項。
// - 解說裡講到試算工具現況的句子，都從工具目前的狀態算出來。
// - 每個控制項正下方有一行跟著變的結論（含整體結果），手機上不用往下捲。
import { slider, bar, SLIDER_CSS } from '../../_shared/predict.js';

const fmt = (x) => x.toLocaleString('en-US');
const perToken = (layers, heads) => layers * heads * 128 * 2 * 2; // bytes
const gb = (bytes) => bytes / 1e9;
const FREE = 10; // GB，課文第 06 節：16 GB 的卡、權重吃掉約 6 GB

function work(prompt, gen, cached) {
  if (cached) return prompt + gen;
  // 沒有快取：先算提示，之後每生一個字，前面全部（提示＋已生成）重算一次
  return prompt + gen * prompt + (gen * (gen + 1)) / 2;
}

const PIECES = [
  { id: 'rule', label: '系統規則', tok: 2000, same: true },
  { id: 'doc', label: '參考文件', tok: 3000, same: true },
  { id: 'time', label: '現在時間', tok: 20, same: false },
  { id: 'ask', label: '使用者問題', tok: 50, same: false },
];
const TOTAL = PIECES.reduce((s, p) => s + p.tok, 0);
const reusable = (order) => {
  let n = 0;
  for (const id of order) { const p = PIECES.find((x) => x.id === id); if (!p.same) break; n += p.tok; }
  return n;
};

const MAX_REUSE = PIECES.filter((p) => p.same).reduce((s, p) => s + p.tok, 0);
const START = { heads: 8, len: 8000, people: 10, p: 200, g: 300, order: ['time', 'rule', 'doc', 'ask'] };
const label = (id) => PIECES.find((x) => x.id === id).label;

const CSS = `
.pr { display: grid; gap: .85rem; line-height: 1.6; }
.pr p { margin: 0; }
.pr-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.pr-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.pr-opts .ac-btn { width: 100%; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.pr-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.pr-opts .ac-btn:disabled { opacity: 1; cursor: default; }
.pr-opts .ac-btn.kj-ans { border-color: var(--ac-ok); }
.kj-tag { margin-left: .4rem; font-size: .84rem; font-weight: 400; color: var(--ac-fg-muted); white-space: nowrap; }
.ac-wnote p + p { margin-top: .35rem; }
.kj-fbtools { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .45rem; }
.kj-ptr { font-size: .92rem; display: grid; gap: .4rem; justify-items: start; }
.kj-ptr[hidden] { display: none; }
.pr-tool { display: grid; gap: .7rem; padding-top: .2rem; }
.pr-toolhead { font-size: .9rem; color: var(--ac-fg-muted); }
.pr-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.pr-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
.kj .ac-btn, .kj .ac-choice__btn { min-height: 44px; }
.kj .pr-slider input[type="range"] { min-height: 44px; }
.kj-ctrl { display: grid; gap: .25rem; align-content: start; }
.kj-live { margin: 0; padding: .3rem .55rem; border-left: 3px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .88rem; line-height: 1.5; }
.kj-order { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.kj-order li { display: flex; align-items: center; gap: .5rem; padding: .35rem .5rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.kj-order li[data-hit="true"] { border-color: var(--ac-ok); box-shadow: inset 4px 0 0 var(--ac-ok); }
.kj-order li[data-hit="false"] { box-shadow: inset 4px 0 0 var(--ac-danger); }
.kj-order .kj-name { flex: 1; min-width: 0; }
.kj-order small { color: var(--ac-fg-muted); font-size: .84rem; display: block; }
.kj-order .ac-btn { min-width: 44px; min-height: 44px; padding: 0 .5rem; }
`;

export function mount(el, ctx) {
  const { h, choiceGroup, note, inlineMd } = ctx.lib;
  ctx.css(SLIDER_CSS + CSS);

  let onToolChange = () => {};
  // autoSet：工具目前的狀態是不是作答後自動設的（讀者還沒自己動過）
  let autoSet = false;
  const touched = () => { autoSet = false; onToolChange(); };

  // ── 工具一：放得下幾個人 ──
  let heads = START.heads;
  const update1 = () => { draw1(); touched(); };
  const ctxLen = slider(ctx, { label: '每人的上下文長度', min: 2000, max: 32000, step: 2000, value: START.len, fmt: (v) => `${fmt(v)} token`, onInput: update1 });
  const people = slider(ctx, { label: '同時幾個人', min: 1, max: 12, value: START.people, fmt: (v) => `${v} 人`, onInput: update1 });
  const headPick = choiceGroup([{ id: '8', label: 'KV 頭數 8（Llama 3 8B）' }, { id: '32', label: 'KV 頭數 32' }], {
    label: '模型規格上的 KV 頭數', variant: 'seg', value: String(START.heads),
    onChange: (id) => { if (id == null) { headPick.set(String(heads)); return; } heads = Number(id); update1(); },
  });
  const liveLen = h('p', { class: 'kj-live' });
  const livePeople = h('p', { class: 'kj-live' });
  const liveHeads = h('p', { class: 'kj-live' });
  const bNeed = bar(ctx, '需要的 KV 快取', 'pr-a');
  const bFree = bar(ctx, '卡上剩下給快取的', 'pr-b');
  const sum1 = h('p', { class: 'pr-sum', role: 'status' });
  const perPerson = (len, hd) => gb(perToken(32, hd) * len);
  const maxPeople = (len, hd) => Math.floor(FREE / perPerson(len, hd));
  // 「最多幾人」：一個人都放不下時不寫「最多 0 人」
  const maxText = (len, hd) => {
    const m = maxPeople(len, hd);
    return m === 0 ? `一個人都放不下（一個人就要 ${perPerson(len, hd).toFixed(2)} GB）` : `最多 ${m} 人`;
  };
  function s1() {
    const len = ctxLen.get();
    const n = people.get();
    const one = perPerson(len, heads);
    const need = one * n;
    const fits = n <= maxPeople(len, heads);
    const fit = fits ? `放得下，還剩 ${(FREE - need).toFixed(2)} GB` : `放不下，差 ${(need - FREE).toFixed(2)} GB`;
    return { len, n, one, need, fits, fit };
  }
  function draw1() {
    const per = perToken(32, heads);
    const { len, n, one, need, fits, fit } = s1();
    const top = Math.max(need, FREE);
    bNeed.update(`${need.toFixed(2)} GB`, need / top);
    bFree.update(`${FREE} GB`, FREE / top);
    liveLen.textContent = `每人 ${fmt(len)} token：一個人要 ${one.toFixed(2)} GB，${n} 人共 ${need.toFixed(2)} GB，${fit}。這個長度${maxText(len, heads)}。`;
    livePeople.textContent = `${n} 人：共要 ${need.toFixed(2)} GB，${fit}。每人 ${fmt(len)} token 時${maxText(len, heads)}。`;
    liveHeads.textContent = `KV 頭數 ${heads}：每個 token 約 ${(per / 1e6).toFixed(2)} MB，每人 ${fmt(len)} token 要 ${one.toFixed(2)} GB；${maxText(len, heads)}，現在 ${n} 人${fits ? '放得下' : '放不下'}。`;
    sum1.textContent = `每個 token 吃約 ${(per / 1e6).toFixed(2)} MB。${fit}；這個上下文長度${maxText(len, heads)}。`;
  }
  const tool1 = h('div', {},
    h('div', { class: 'pr-ctrls' },
      h('div', { class: 'kj-ctrl' }, ctxLen.el, liveLen),
      h('div', { class: 'kj-ctrl' }, people.el, livePeople)),
    h('p', { class: 'pr-fine' }, '兩顆都是 32 層；KV 頭數是公式裡、模型規格表上寫著的一個數字。'),
    h('div', { class: 'kj-ctrl' }, headPick.el, liveHeads), bNeed.el, bFree.el, sum1,
    h('p', { class: 'pr-fine' }, '照第 06 節的假設：16 GB 的卡、權重吃掉約 6 GB，剩約 10 GB 給快取。'));

  // ── 工具二：哪種工作最吃重算 ──
  const update2 = () => { draw2(); touched(); };
  const pLen = slider(ctx, { label: '提示長度', min: 100, max: 4000, step: 100, value: START.p, fmt: (v) => `${fmt(v)} token`, onInput: update2 });
  const gLen = slider(ctx, { label: '要生成幾個字', min: 100, max: 4000, step: 100, value: START.g, fmt: (v) => `${fmt(v)} token`, onInput: update2 });
  const liveP = h('p', { class: 'kj-live' });
  const liveG = h('p', { class: 'kj-live' });
  const bNo = bar(ctx, '沒有快取：要算幾個 token 的 K/V', 'pr-a');
  const bYes = bar(ctx, '有快取', 'pr-b');
  const sum2 = h('p', { class: 'pr-sum', role: 'status' });
  const ratio2 = (p, g) => fmt(Math.round(work(p, g, false) / work(p, g, true)));
  function draw2() {
    const p = pLen.get();
    const g = gLen.get();
    const a = work(p, g, false);
    const b = work(p, g, true);
    const r = ratio2(p, g);
    bNo.update(fmt(a), 1);
    bYes.update(fmt(b), b / a);
    const counts = `沒有快取要算 ${fmt(a)} 個 token 的 K/V，有快取 ${fmt(b)} 個，沒有快取要多做 ${r} 倍的工。`;
    liveP.textContent = `提示 ${fmt(p)}（生成 ${fmt(g)}）：${counts}`;
    liveG.textContent = `生成 ${fmt(g)}（提示 ${fmt(p)}）：${counts}`;
    sum2.textContent = `提示 ${fmt(p)}、生成 ${fmt(g)}：沒有快取要多做 ${r} 倍的工。`;
  }
  const tool2 = h('div', {},
    h('div', { class: 'pr-ctrls' },
      h('div', { class: 'kj-ctrl' }, pLen.el, liveP),
      h('div', { class: 'kj-ctrl' }, gLen.el, liveG)),
    bNo.el, bYes.el, sum2);

  // ── 工具三：內容怎麼排 ──
  let order = START.order.slice();
  const list = h('ol', { class: 'kj-order', 'aria-label': '請求裡四塊內容的順序（由上到下是由前到後）' });
  const sum3 = h('p', { class: 'kj-live', role: 'status' });
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= order.length) return;
    order = order.slice();
    [order[i], order[j]] = [order[j], order[i]];
    draw3(j, d);
    touched();
  };
  // 只描述現在的順序算出來的結果（哪幾塊能重用、哪幾塊要重算），不先講規則
  function reuseText() {
    const r = reusable(order);
    const k = order.findIndex((id) => !PIECES.find((x) => x.id === id).same);
    const green = order.slice(0, k).map(label);
    const red = order.slice(k).map(label);
    const g = green.length ? `能重用的是${green.map((x) => `「${x}」`).join('')}` : '沒有一塊能重用';
    return `第二個請求可以直接重用開頭的 ${fmt(r)} / ${fmt(TOTAL)} token（${Math.round((r / TOTAL) * 100)}%）：${g}，${red.map((x) => `「${x}」`).join('')}要重算。`;
  }
  function draw3(focusIdx, dir) {
    let broken = false;
    list.replaceChildren(...order.map((id, i) => {
      const p = PIECES.find((x) => x.id === id);
      if (!p.same) broken = true;
      const up = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `把「${p.label}」往前移`, disabled: i === 0, onclick: () => move(i, -1) }, '↑');
      const down = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `把「${p.label}」往後移`, disabled: i === order.length - 1, onclick: () => move(i, 1) }, '↓');
      return h('li', { 'data-hit': String(!broken) },
        h('span', { class: 'kj-name' }, `${i + 1}. ${p.label}`, h('small', {}, `${fmt(p.tok)} token，${p.same ? '每次都一樣' : '每次都不同'}，${!broken ? '綠色：能重用' : '紅色：要重算'}`)), up, down);
    }));
    if (focusIdx != null) {
      const btns = list.children[focusIdx]?.querySelectorAll('button');
      const b = btns && (dir < 0 ? btns[0] : btns[1]);
      (b && !b.disabled ? b : btns?.[dir < 0 ? 1 : 0])?.focus();
    }
    sum3.textContent = reuseText();
  }
  const tool3 = h('div', {},
    h('p', { class: 'pr-fine' }, '同一個服務連續收到兩個請求，都由這四塊組成。用 ↑ ↓ 調整順序（上面是開頭）。'),
    list, sum3);

  function setTo(c) {
    if (c.heads != null) { heads = c.heads; headPick.set(String(c.heads)); }
    if (c.len != null) ctxLen.set(c.len);
    if (c.people != null) people.set(c.people);
    if (c.p != null) pLen.set(c.p);
    if (c.g != null) gLen.set(c.g);
    if (c.order) order = c.order.slice();
    draw1(); draw2(); draw3();
  }

  const questions = [
    {
      title: '放得下幾個人',
      q: '兩顆一樣是 32 層的模型，規格上的 KV 頭數一顆 8、一顆 32。卡上剩 10 GB 給快取，每人 8k 上下文。**KV 頭數 32 那顆**最多能同時服務幾人？',
      options: [
        { text: '跟另一顆一樣，9 人左右：層數一樣，快取就一樣大', why: '公式裡 KV 頭數是乘上去的，32 是 8 的 4 倍，每個 token 就吃 4 倍記憶體。' },
        { text: '只剩 2 人左右', why: '每 token 從約 0.13 MB 變成約 0.52 MB，一個人 8k 就要 4 GB 多。' },
        { text: '36 人左右，頭多可以分給更多人', why: '頭數越多，每個 token 要存的 K、V 越多，能服務的人只會變少。' },
      ],
      answer: 1,
      hint: '回想第 06 節的公式：KV 頭數在公式裡是怎麼算進去的？先想每個 token 吃的記憶體會變成幾倍，再看 10 GB 能分給幾個人。',
      explain: () => `算出來：KV 頭數 8 時每人 8k 要 ${perPerson(8000, 8).toFixed(2)} GB，最多 ${maxPeople(8000, 8)} 人；KV 頭數 32 時每人要 ${perPerson(8000, 32).toFixed(2)} GB，最多 <strong>${maxPeople(8000, 32)} 人</strong>。問 AI「這張卡撐得住幾個人」時，要它拿這顆模型的規格算「每個 token 吃多少」再乘人數，不要只看模型多大。`,
      tip: () => `想對照的話：上下文留在 8,000 token，KV 頭數切到 8，會寫「${maxText(8000, 8)}」；切回 KV 頭數 32、把上下文拉到最右（32,000 token），會寫「${maxText(32000, 32)}」。`,
      case: { heads: 32, len: 8000, people: 3 },
      same: () => heads === 32 && ctxLen.get() === 8000,
      describe: () => `KV 頭數 ${heads}、每人 ${fmt(ctxLen.get())} token：${maxText(ctxLen.get(), heads)}`,
      panel: tool1,
      panelTitle: '試算工具：快取要多少記憶體、放不放得下',
    },
    {
      title: '哪種工作最省',
      q: '兩個工作的 token 總數差不多：A 是**提示 2,000、生成 100**（讀長文、回短答）；B 是**提示 100、生成 2,000**（短題目、寫長文）。KV Cache 在哪一個省下的倍數比較大？',
      options: [
        { text: 'A：提示越長，要重算的越多', why: '提示長只是被重算的基數；真正讓計算量炸開的是「生成幾個字」，每多生一個字就多一整輪重算。' },
        { text: 'B：生成越長，越划算', why: '沒有快取時，每生一個字就把前面全部重算一遍，生成的步數越多，重算的輪數越多。' },
        { text: '差不多，因為 token 總數差不多', why: '總數一樣，重算的次數卻差很多：次數跟著生成步數走。' },
      ],
      answer: 1,
      hint: '回想第 03 節：沒有快取時，一整輪重算是在什麼時候發生的？把兩個工作各要重算幾輪數一數。',
      explain: () => `算出來：A 沒有快取要多做 ${ratio2(2000, 100)} 倍的工，B 要多做 <strong>${ratio2(100, 2000)} 倍</strong>。反過來說，A 這種「提示很長、只回幾個字」的工作，痛的不是重算，是那一大段 Prefill 本身；那是第 05 節 Prefix Caching 的主場。`,
      tip: () => `想看 A：把提示拉到 2,000、生成拉到 100，會寫「沒有快取要多做 ${ratio2(2000, 100)} 倍的工」。`,
      case: { p: 100, g: 2000 },
      same: () => pLen.get() === 100 && gLen.get() === 2000,
      describe: () => `提示 ${fmt(pLen.get())}、生成 ${fmt(gLen.get())}：沒有快取要多做 ${ratio2(pLen.get(), gLen.get())} 倍的工`,
      panel: tool2,
      panelTitle: '試算工具：提示與生成的長度，沒有快取要多做幾倍',
    },
    {
      title: '開頭怎麼排',
      q: '兩個請求都放這四塊：系統規則、參考文件（每次一樣）、現在時間、使用者問題（每次不同）。**怎麼排**，第二個請求能重用的開頭最長？',
      options: [
        { text: '現在時間放最前面，讓模型先知道今天幾號', why: '開頭第一塊就不一樣，後面幾千個 token 即使一字不差也全部作廢。' },
        { text: '規則和文件放前面，時間和問題放最後', why: '只有從第一個 token 開始完全相同的前綴能重用，所以會變的東西要排在後面。' },
        { text: '順序不重要，內容一樣就能重用', why: '同一段話換了位置，K 就不一樣了（第 05 節：往後移 2 格就差 23%）。' },
      ],
      answer: 1,
      hint: '回想第 05 節：Prefix Caching 能重用的是哪一段？那一段要符合什麼條件？',
      explain: () => `照「每次一樣的放前面」排，第二個請求能重用 <strong>${fmt(reusable(['rule', 'doc', 'time', 'ask']))} / ${fmt(TOTAL)} token</strong>；把現在時間放最前面，能重用的是 ${fmt(reusable(['time', 'rule', 'doc', 'ask']))}。請 AI 組 prompt 時直接講：「每次都一樣的規則與文件放最前面，時間、使用者問題這類會變的放最後」。`,
      tip: () => `再試試看：用 ↑ ↓ 排成「系統規則 → 現在時間 → 參考文件 → 使用者問題」，能重用的只剩 ${fmt(reusable(['rule', 'time', 'doc', 'ask']))} token：參考文件每次一樣，排在現在時間後面還是要重算。`,
      case: { order: ['rule', 'doc', 'time', 'ask'] },
      same: () => reusable(order) === MAX_REUSE,
      describe: () => `順序是「${order.map(label).join(' → ')}」，能重用 ${fmt(reusable(order))} / ${fmt(TOTAL)} token`,
      panel: tool3,
      panelTitle: '試算工具：排排看，第二個請求能重用多少',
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
  const ptr = h('div', { class: 'kj-ptr' });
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

  el.append(h('div', { class: 'pr kj' },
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
        type: 'button', class: `ac-btn${done && oi === q.answer ? ' kj-ans' : ''}`,
        'aria-pressed': String(tried), disabled: done || tried, onclick: () => pick(oi),
      }, h('span', { html: inlineMd(o.text) }), tag ? h('span', { class: 'kj-tag' }, `（${tag}）`) : null));
    }));

    const ansText = `「${inlineMd(q.options[q.answer].text)}」`;
    if (!done && s.tries.length === 0) {
      fb.say(s.seen
        ? '<p>這題你之前看過答案；可以再選一次複習，但不計分。</p>'
        : '<p>先選一個答案。第一次答錯會先給一個提示，讓你再選一次；答對或看過答案之後，下面的試算工具會設成這題的情況。</p>', 'info');
    } else if (!done) {
      const box = h('div', {},
        h('p', { html: `<strong>還不對。</strong>提示：${inlineMd(q.hint)}` }),
        h('div', { class: 'kj-fbtools' }, h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: revealNow }, '看答案')));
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

    if (toolSlot.firstChild !== q.panel) toolSlot.replaceChildren(q.panel);
    toolHead.textContent = q.panelTitle;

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
