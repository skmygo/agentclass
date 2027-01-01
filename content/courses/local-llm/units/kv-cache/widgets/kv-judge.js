// KV Cache：三題先猜再算，沿用舊實驗場的三個挑戰。
//   1. 每 token 吃多少記憶體（KV 頭數 8 → 32），決定 10 GB 放得下幾個人
//   2. 提示 2000／生成 100 vs 提示 100／生成 2000，KV Cache 在哪邊省的倍數大
//   3. 兩個請求的內容怎麼排，第二個請求能重用的開頭最長
// 算法照課文：每 token bytes = 層數 × KV 頭數 × 128 × 2 × 2；沒有快取時每生一個字重算前面全部（notebook 的 kv_computed）。
// 改題目或數字時，unit.md 裡 <ac-widget> 的替代說明要一起改。
import { predictSet, slider, bar, SLIDER_CSS } from '../../_shared/predict.js';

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

const CSS = `
.kj-order { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.kj-order li { display: flex; align-items: center; gap: .5rem; padding: .35rem .5rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.kj-order li[data-hit="true"] { border-color: var(--ac-ok); box-shadow: inset 4px 0 0 var(--ac-ok); }
.kj-order li[data-hit="false"] { box-shadow: inset 4px 0 0 var(--ac-danger); }
.kj-order .kj-name { flex: 1; min-width: 0; }
.kj-order small { color: var(--ac-fg-muted); font-size: .84rem; display: block; }
.kj-order .ac-btn { min-width: 40px; min-height: 40px; padding: 0 .5rem; }
`;

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  ctx.css(SLIDER_CSS);
  ctx.css(CSS);

  // ── 工具一：放得下幾個人 ──
  let heads = 8;
  const update1 = () => { draw1(); set.refresh(); };
  const ctxLen = slider(ctx, { label: '每人的上下文長度', min: 2000, max: 32000, step: 2000, value: 8000, fmt: (v) => `${fmt(v)} token`, onInput: update1 });
  const people = slider(ctx, { label: '同時幾個人', min: 1, max: 12, value: 10, fmt: (v) => `${v} 人`, onInput: update1 });
  const headPick = choiceGroup([{ id: '8', label: 'KV 頭數 8（Llama 3 8B）' }, { id: '32', label: 'KV 頭數 32' }], {
    label: '模型規格上的 KV 頭數', variant: 'seg', value: '8', onChange: (id) => { if (id == null) return; heads = Number(id); update1(); },
  });
  const bNeed = bar(ctx, '需要的 KV 快取', 'pr-a');
  const bFree = bar(ctx, '卡上剩下給快取的', 'pr-b');
  const sum1 = h('p', { class: 'pr-sum', role: 'status' });
  const maxPeople = (len, hd) => Math.floor(FREE / gb(perToken(32, hd) * len));
  function draw1() {
    const per = perToken(32, heads);
    const need = gb(per * ctxLen.get() * people.get());
    const top = Math.max(need, FREE);
    bNeed.update(`${need.toFixed(2)} GB`, need / top);
    bFree.update(`${FREE} GB`, FREE / top);
    sum1.textContent = `每個 token 吃約 ${(per / 1e6).toFixed(2)} MB。${need <= FREE ? '放得下' : `放不下，差 ${(need - FREE).toFixed(2)} GB`}；這個上下文長度最多 ${maxPeople(ctxLen.get(), heads)} 人。`;
  }
  const tool1 = h('div', {},
    h('div', { class: 'pr-ctrls' }, ctxLen.el, people.el),
    h('p', { class: 'pr-fine' }, '兩顆都是 32 層；KV 頭數是公式裡、模型規格表上寫著的一個數字。'),
    headPick.el, bNeed.el, bFree.el, sum1,
    h('p', { class: 'pr-fine' }, '照第 06 節的假設：16 GB 的卡、權重吃掉約 6 GB，剩約 10 GB 給快取。'));

  // ── 工具二：哪種工作最吃重算 ──
  const update2 = () => { draw2(); set.refresh(); };
  const pLen = slider(ctx, { label: '提示長度', min: 100, max: 4000, step: 100, value: 200, fmt: (v) => `${fmt(v)} token`, onInput: update2 });
  const gLen = slider(ctx, { label: '要生成幾個字', min: 100, max: 4000, step: 100, value: 300, fmt: (v) => `${fmt(v)} token`, onInput: update2 });
  const bNo = bar(ctx, '沒有快取：要算幾個 token 的 K/V', 'pr-a');
  const bYes = bar(ctx, '有快取', 'pr-b');
  const sum2 = h('p', { class: 'pr-sum', role: 'status' });
  function draw2() {
    const a = work(pLen.get(), gLen.get(), false);
    const b = work(pLen.get(), gLen.get(), true);
    bNo.update(fmt(a), 1);
    bYes.update(fmt(b), b / a);
    sum2.textContent = `提示 ${fmt(pLen.get())}、生成 ${fmt(gLen.get())}：沒有快取要多做 ${Math.round(a / b)} 倍的工。`;
  }
  const tool2 = h('div', {}, h('div', { class: 'pr-ctrls' }, pLen.el, gLen.el), bNo.el, bYes.el, sum2);

  // ── 工具三：內容怎麼排 ──
  let order = ['time', 'rule', 'doc', 'ask'];
  const list = h('ol', { class: 'kj-order', 'aria-label': '請求裡四塊內容的順序（由上到下是由前到後）' });
  const sum3 = h('p', { class: 'pr-sum', role: 'status' });
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= order.length) return;
    order = order.slice();
    [order[i], order[j]] = [order[j], order[i]];
    draw3(j, d);
    set.refresh();
  };
  function draw3(focusIdx, dir) {
    let broken = false;
    list.replaceChildren(...order.map((id, i) => {
      const p = PIECES.find((x) => x.id === id);
      if (!p.same) broken = true;
      const up = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `把「${p.label}」往前移`, disabled: i === 0, onclick: () => move(i, -1) }, '↑');
      const down = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `把「${p.label}」往後移`, disabled: i === order.length - 1, onclick: () => move(i, 1) }, '↓');
      return h('li', { 'data-hit': String(!broken) },
        h('span', { class: 'kj-name' }, `${i + 1}. ${p.label}`, h('small', {}, `${fmt(p.tok)} token，${p.same ? '每次都一樣' : '每次都不同'}`)), up, down);
    }));
    if (focusIdx != null) {
      const btns = list.children[focusIdx]?.querySelectorAll('button');
      const b = btns && (dir < 0 ? btns[0] : btns[1]);
      (b && !b.disabled ? b : btns?.[dir < 0 ? 1 : 0])?.focus();
    }
    const r = reusable(order);
    sum3.textContent = `第二個請求可以直接重用開頭的 ${fmt(r)} / ${fmt(TOTAL)} token（${Math.round((r / TOTAL) * 100)}%）。綠色是能重用的部分，從第一塊「每次都不同」的內容開始，後面全部作廢。`;
  }
  const tool3 = h('div', {},
    h('p', { class: 'pr-fine' }, '同一個服務連續收到兩個請求，都由這四塊組成。用 ↑ ↓ 調整順序（上面是開頭）。'),
    list, sum3);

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
      explain: () => `算出來：KV 頭數 8 時每人 8k 要 ${gb(perToken(32, 8) * 8000).toFixed(2)} GB，最多 ${maxPeople(8000, 8)} 人；KV 頭數 32 時每人要 ${gb(perToken(32, 32) * 8000).toFixed(2)} GB，最多 <strong>${maxPeople(8000, 32)} 人</strong>。問 AI「這張卡撐得住幾個人」時，要它拿這顆模型的規格算「每個 token 吃多少」再乘人數，不要只看模型多大。`,
      apply: () => { heads = 32; headPick.set('32'); ctxLen.set(8000); people.set(3); draw1(); },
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
      explain: () => {
        const ra = work(2000, 100, false) / work(2000, 100, true);
        const rb = work(100, 2000, false) / work(100, 2000, true);
        return `算出來：A 沒有快取要多做 ${Math.round(ra)} 倍的工，B 要多做 <strong>${Math.round(rb)} 倍</strong>。反過來說，A 這種「提示很長、只回幾個字」的工作，痛的不是重算，是那一大段 Prefill 本身；那是第 05 節 Prefix Caching 的主場。`;
      },
      apply: () => { pLen.set(100); gLen.set(2000); draw2(); },
      panel: tool2,
      panelTitle: '試算工具：提示與生成的長度，沒有快取要多做幾倍',
    },
    {
      title: '開頭怎麼排',
      q: '兩個請求都放這四塊：系統規則、參考文件（每次一樣）、現在時間、使用者問題（每次不同）。**怎麼排**，第二個請求能重用的開頭最長？',
      options: [
        { text: '現在時間放最前面，讓模型先知道今天幾號', why: '開頭第一塊就不一樣，後面幾千個 token 即使一字不差也全部作廢。' },
        { text: '每次一樣的規則和文件放前面，時間和問題放最後', why: '只有從第一個 token 開始完全相同的前綴能重用，所以會變的東西要排在後面。' },
        { text: '順序不重要，內容一樣就能重用', why: '同一段話換了位置，K 就不一樣了（第 05 節：往後移 2 格就差 23%）。' },
      ],
      answer: 1,
      explain: () => `照「每次一樣的放前面」排，第二個請求能重用 <strong>${fmt(reusable(['rule', 'doc', 'time', 'ask']))} / ${fmt(TOTAL)} token</strong>；把現在時間放最前面，能重用的是 ${fmt(reusable(['time', 'rule', 'doc', 'ask']))}。請 AI 組 prompt 時直接講：「每次都一樣的規則與文件放最前面，時間、使用者問題這類會變的放最後」。`,
      apply: () => { order = ['rule', 'doc', 'time', 'ask']; draw3(); },
      panel: tool3,
      panelTitle: '試算工具：排排看，第二個請求能重用多少',
    },
  ];

  draw1();
  draw2();
  draw3();
  const set = predictSet(ctx, { questions });
}
