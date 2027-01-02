// Prompt Caching：三題先猜再算，沿用舊實驗場的三個挑戰（1 小時 TTL 還省不省、省的比例對誰敏感、中途換模型多付的錢從哪來）。
// 費率與計費規則照課文第 02 節與 notebook 的 run_chat()：每輪問 1K、答 2K；舊內容走命中、新內容走寫入、輸出照算；
// 前綴被改掉的那一輪，整段歷史重新寫入。改題目或數字時，unit.md 裡 <ac-widget> 的替代說明要一起改。
//
// 題組邏輯原本用 ../../_shared/predict.js 的 predictSet；這個單元改成自己的版本（其他單元仍用共用版）：
// - 第一次答錯只給提示、可以再選一次；答對、第二次答錯或按「看答案」之後就鎖住，這時才把工具設成這題的情況。
// - 看過答案後按「全部重來」再答，不再寫「答對了」，也不計分；重來時工具回到起始狀態，答案不會留在畫面上。
// - 選項每次載入打亂順序；說明、提示不用「第幾個」指選項。
// - 畫面上的結論、解說裡講到試算工具現況的句子，都從工具目前的狀態算出來（兩邊差不到 1% 時說「差不多」，
//   設了幾次換模型卻排不進去時照實說）。
// - 每個控制項正下方有一行跟著變的結論（含整體結果），手機上不用往下捲。
import { slider, bar, SLIDER_CSS } from '../../_shared/predict.js';

const HIT = 1;
const BASE = 10;
const OUT = 50;
const WRITE = { '5m': 12.5, '1h': 20 };
const TTL_NAME = { '5m': '5 分鐘', '1h': '1 小時' };
const Q = 1000;
const A = 2000;
const M = 1e6;

// 回傳每一輪的明細；breaks 是前綴被改掉（換模型）的輪次
function runChat(rounds, sys, { cached = true, write = WRITE['5m'], breaks = [] } = {}) {
  const rows = [];
  let hist = 0;
  for (let i = 1; i <= rounds; i += 1) {
    const add = i === 1 ? sys + Q : Q;
    let cost;
    let hitTok = 0;
    let writeTok = 0;
    if (!cached) {
      cost = ((hist + add) / M) * BASE + (A / M) * OUT;
    } else {
      const broken = i > 1 && breaks.includes(i);
      writeTok = broken ? hist + add : add;
      hitTok = broken ? 0 : hist;
      cost = (writeTok / M) * write + (hitTok / M) * HIT + (A / M) * OUT;
    }
    rows.push({ i, hist, hitTok, writeTok, cost, broken: breaks.includes(i) && i > 1 });
    hist += add + A;
  }
  return rows;
}
const total = (rows) => rows.reduce((s, r) => s + r.cost, 0);
// 換模型的輪次平均分在對話中間（第 1 輪本來就整段寫入，換了也沒差）
const breakRounds = (n, b) => [...new Set(Array.from({ length: b }, (_, i) => Math.round((n * (i + 1)) / (b + 1))).filter((r) => r >= 2))].sort((x, y) => x - y);
const usd = (x) => `$${x.toFixed(4)}`;
const pct = (x) => `${Math.round(x * 100)}%`;
const saving = (rounds, sys, write) => 1 - total(runChat(rounds, sys, { write })) / total(runChat(rounds, sys, { cached: false }));
const kTok = (v) => `${Math.round(v / 1000)}K`;

// 一組設定 {s, n, b, t} 算出來的所有數字
function calc({ s, n, b, t }) {
  const w = WRITE[t];
  const at = breakRounds(n, b);
  const plain = total(runChat(n, s, { cached: false }));
  const cached = total(runChat(n, s, { write: w }));
  const brokenRows = runChat(n, s, { write: w, breaks: at });
  const broken = total(brokenRows);
  return { s, n, b, t, at, plain, cached, broken, brokenRows, save: 1 - cached / plain };
}
// 用快取省多少：差不到 1% 時不說「省 0%」
const saveText = (save) => {
  if (Math.abs(save) < 0.005) return '用快取和不用幾乎一樣（差不到 1%）';
  return save > 0 ? `用快取省 ${pct(save)}` : `用快取反而貴 ${pct(-save)}`;
};
const roundsLine = (c) => `聊 ${c.n} 輪：${saveText(c.save)}`;
// 換模型之後的總額跟「完全不用快取」比
const vsPlain = (c) => {
  const r = c.broken / c.plain - 1;
  if (Math.abs(r) < 0.005) return `總共 ${usd(c.broken)}，和完全不用快取（${usd(c.plain)}）差不多`;
  return r > 0 ? `總共 ${usd(c.broken)}，比完全不用快取（${usd(c.plain)}）還貴 ${pct(r)}` : `總共 ${usd(c.broken)}，還是比完全不用快取（${usd(c.plain)}）便宜`;
};
// 設了 b 次卻排不進那麼多次時的說明
const shortNote = (c) => (c.at.length < c.b
  ? `你設了 ${c.b} 次，但聊 ${c.n} 輪只排得進 ${c.at.length} 次：換模型平均排在對話中間，落在第 1 輪或同一輪的不另外算。`
  : '');
const breaksLine = (c) => {
  if (c.b === 0) return `不換模型：用快取 ${usd(c.cached)}，${saveText(c.save)}。`;
  if (!c.at.length) return `設了 ${c.b} 次，但聊 ${c.n} 輪時${c.b === 1 ? '' : '都'}落在第 1 輪；第 1 輪本來就整段寫入，換了也沒差，帳單不變（${saveText(c.save)}）。`;
  return `換 ${c.at.length} 次（第 ${c.at.join('、')} 輪）：多付 ${usd(c.broken - c.cached)}，${vsPlain(c)}。${shortNote(c)}`;
};

const CSS = `
.pr { display: grid; gap: .85rem; line-height: 1.6; }
.pr p { margin: 0; }
.pr-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.pr-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.pr-opts .ac-btn { width: 100%; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.pr-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.pr-opts .ac-btn:disabled { opacity: 1; cursor: default; }
.pr-opts .ac-btn.bj-ans { border-color: var(--ac-ok); }
.bj-tag { margin-left: .4rem; font-size: .84rem; font-weight: 400; color: var(--ac-fg-muted); white-space: nowrap; }
.ac-wnote p + p { margin-top: .35rem; }
.bj-fbtools { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .45rem; }
.bj-ptr { font-size: .92rem; display: grid; gap: .4rem; justify-items: start; }
.bj-ptr[hidden] { display: none; }
.pr-tool { display: grid; gap: .7rem; padding-top: .2rem; }
.pr-toolhead { font-size: .9rem; color: var(--ac-fg-muted); }
.pr-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.pr-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
.bj .ac-btn, .bj .ac-choice__btn { min-height: 44px; }
.bj .pr-slider input[type="range"] { min-height: 44px; }
.bj-tool { display: grid; gap: .7rem; }
.bj-ctrl { display: grid; gap: .25rem; align-content: start; }
.bj-live { margin: 0; padding: .3rem .55rem; border-left: 3px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .88rem; line-height: 1.5; }
`;

const START = { s: 10000, n: 3, b: 0, t: '5m' };

export function mount(el, ctx) {
  const { h, choiceGroup, note, inlineMd } = ctx.lib;
  ctx.css(SLIDER_CSS + CSS);

  let onToolChange = () => {};
  // autoSet：工具目前的狀態是不是作答後自動設的（讀者還沒自己動過）
  let autoSet = false;

  let ttl = START.t;
  const update = () => { draw(); autoSet = false; onToolChange(); };
  const sys = slider(ctx, { label: '系統提示長度', min: 1000, max: 50000, step: 1000, value: START.s, fmt: (v) => `${v / 1000}K token`, onInput: update });
  const rounds = slider(ctx, { label: '聊幾輪', min: 1, max: 20, value: START.n, fmt: (v) => `${v} 輪`, onInput: update });
  const breaks = slider(ctx, { label: '中途換幾次模型', min: 0, max: 3, value: START.b, fmt: (v) => `${v} 次`, onInput: update });
  const ttlPick = choiceGroup([{ id: '5m', label: '5 分鐘（寫入 $12.50）' }, { id: '1h', label: '1 小時（寫入 $20）' }], {
    label: '快取保留多久（TTL）', variant: 'seg', value: ttl,
    onChange: (id) => { if (id == null) { ttlPick.set(ttl); return; } ttl = id; update(); },
  });
  const liveSys = h('p', { class: 'bj-live' });
  const liveRounds = h('p', { class: 'bj-live' });
  const liveBreaks = h('p', { class: 'bj-live' });
  const liveTtl = h('p', { class: 'bj-live' });
  const bPlain = bar(ctx, '完全不用快取', 'pr-a');
  const bCache = bar(ctx, '用快取、乖乖聊完', 'pr-b');
  const bBroken = bar(ctx, '用快取、中途換模型', 'pr-used');
  const sum = h('p', { class: 'pr-sum', role: 'status' });

  const tool = h('div', { class: 'bj-tool' },
    h('div', { class: 'pr-ctrls' },
      h('div', { class: 'bj-ctrl' }, sys.el, liveSys),
      h('div', { class: 'bj-ctrl' }, rounds.el, liveRounds),
      h('div', { class: 'bj-ctrl' }, breaks.el, liveBreaks)),
    h('div', { class: 'bj-ctrl' }, h('p', { class: 'pr-fine' }, '快取保留多久（TTL）'), ttlPick.el, liveTtl),
    bPlain.el, bCache.el, bBroken.el, sum,
    h('p', { class: 'pr-fine' }, '每輪固定問 1K、答 2K token；費率照第 02 節的價目表（每百萬 token：一般輸入 $10、命中 $1、輸出 $50）。'));

  const state = () => ({ s: sys.get(), n: rounds.get(), b: breaks.get(), t: ttl });

  function draw() {
    const c = calc(state());
    const top = Math.max(c.plain, c.cached, c.broken);
    bPlain.update(usd(c.plain), c.plain / top);
    bCache.update(usd(c.cached), c.cached / top);
    bBroken.update(c.at.length ? usd(c.broken) : '（沒有換）', c.at.length ? c.broken / top : 0);

    liveSys.textContent = `系統提示 ${kTok(c.s)}：聊 ${c.n} 輪不用快取 ${usd(c.plain)}、用快取 ${usd(c.cached)}，${saveText(c.save)}。`;
    liveRounds.textContent = `${roundsLine(c)}。不用快取 ${usd(c.plain)}、用快取 ${usd(c.cached)}。${c.n === 1 ? '只聊 1 輪，一次命中都沒有，寫入比一般輸入貴的那部分賺不回來。' : ''}`;
    liveBreaks.textContent = breaksLine(c);
    liveTtl.textContent = `${c.t === '5m' ? '5 分鐘：寫入 $12.50，比一般輸入貴 25%' : '1 小時：寫入 $20，是一般輸入的 2 倍'}。聊 ${c.n} 輪，${saveText(c.save)}。`;

    let t = `聊 ${c.n} 輪（系統提示 ${kTok(c.s)}、TTL ${TTL_NAME[c.t]}）：${saveText(c.save)}。`;
    if (c.at.length) {
      const parts = c.brokenRows.filter((r) => r.broken).map((r) => `第 ${r.i} 輪前面已有 ${kTok(r.hist)} 的歷史`);
      t += `在第 ${c.at.join('、')} 輪換模型，多付 ${usd(c.broken - c.cached)}：${parts.join('；')}，這些歷史都要用寫入價重新寫一次；${vsPlain(c)}。${shortNote(c)}`;
    } else if (c.b > 0) {
      t += `設了換 ${c.b} 次模型，但聊 ${c.n} 輪時${c.b === 1 ? '' : '都'}落在第 1 輪，沒有差別。`;
    }
    sum.textContent = t;
  }
  const setTo = ({ s, n, b, t }) => {
    sys.set(s); rounds.set(n); breaks.set(b); ttl = t; ttlPick.set(t); draw();
  };

  const questions = [
    {
      title: '1 小時 TTL',
      q: '系統提示 10K、聊 3 輪。把快取改成保留 **1 小時**（寫入價從 $12.50 變 $20），跟 5 分鐘比會怎樣？',
      options: [
        { text: '一樣省 32%，長 TTL 是免費升級', why: '寫入價變貴了，寫入的那幾筆都多付，不會一樣。' },
        { text: '還是省，但省得少很多', why: '寫入價變成一般輸入的 2 倍，等於預付一筆保留費；命中的部分照樣便宜。' },
        { text: '比完全不用快取還貴', why: '3 輪裡有兩輪吃到命中，命中只要一般輸入的 1/10，還賺得回來。' },
      ],
      answer: 1,
      hint: '回想第 02 節的價目表：1 小時的寫入價是一般輸入的幾倍？命中的價錢有沒有跟著變？3 輪裡有幾輪吃得到命中？',
      explain: () => `算出來：5 分鐘版省 ${pct(saving(3, 10000, WRITE['5m']))}，1 小時版省 <strong>${pct(saving(3, 10000, WRITE['1h']))}</strong>。聊到 10 輪時是 ${pct(saving(10, 10000, WRITE['5m']))} 對 ${pct(saving(10, 10000, WRITE['1h']))}，差距小很多：寫入只付一次，命中的次數變多了。所以離開超過 5 分鐘還會回來，才值得付 1 小時的保留費。`,
      tip: () => `想對照的話：系統提示 10K、聊 3 輪，TTL 切回 5 分鐘，輪數下面會寫「${roundsLine(calc({ s: 10000, n: 3, b: 0, t: '5m' }))}」；留在 1 小時、把輪數拉到 10，會寫「${roundsLine(calc({ s: 10000, n: 10, b: 0, t: '1h' }))}」。`,
      case: { s: 10000, n: 3, b: 0, t: '1h' },
      same: () => sys.get() === 10000 && rounds.get() === 3 && ttl === '1h',
      describe: () => { const c = calc(state()); return `系統提示 ${kTok(c.s)}、聊 ${c.n} 輪、TTL ${TTL_NAME[c.t]}：${saveText(c.save)}`; },
    },
    {
      title: '輪數還是系統提示',
      q: '「用快取省下的比例」對哪一個比較敏感：**系統提示長度**（2K 拉到 40K），還是**聊幾輪**（3 輪拉到 20 輪）？',
      options: [
        { text: '系統提示長度：越長越省', why: '越長確實越省一點，但它只是一段固定的前綴，影響比輪數小得多。' },
        { text: '聊幾輪：聊越久越省', why: '對話歷史每輪都在長大，聊越久，被重複計價、又被快取吃掉的東西越多。' },
        { text: '兩個差不多', why: '拉一下就看得到：輪數從 3 拉到 20，省的比例差了好幾十個百分點。' },
      ],
      answer: 1,
      hint: '想一想：系統提示和對話歷史，哪一個每聊一輪就多一段？第 02 節說，每一輪用命中價重複讀的是哪一段？',
      explain: () => {
        const cell = (s, n) => pct(saving(n, s, WRITE['5m']));
        return `算出來：系統提示 2K 時，3 輪省 ${cell(2000, 3)}、20 輪省 ${cell(2000, 20)}；40K 時，3 輪省 ${cell(40000, 3)}、20 輪省 <strong>${cell(40000, 20)}</strong>。最有效的省錢動作不是把系統提示壓短，是<strong>別動不動就開一個新對話</strong>。`;
      },
      tip: () => `想對照的話：TTL 5 分鐘、聊 20 輪，把系統提示拉到 40K，輪數下面會寫「${roundsLine(calc({ s: 40000, n: 20, b: 0, t: '5m' }))}」；系統提示留在 40K、輪數拉回 3，會寫「${roundsLine(calc({ s: 40000, n: 3, b: 0, t: '5m' }))}」。`,
      case: { s: 2000, n: 20, b: 0, t: '5m' },
      same: () => sys.get() === 2000 && rounds.get() === 20 && ttl === '5m',
      describe: () => { const c = calc(state()); return `系統提示 ${kTok(c.s)}、聊 ${c.n} 輪、TTL ${TTL_NAME[c.t]}：${saveText(c.save)}`; },
    },
    {
      title: '中途換模型',
      q: '系統提示 10K、聊 12 輪，中途換了 2 次模型。多付的錢是怎麼來的？',
      options: [
        { text: '每換一次，收一筆固定的切換手續費', why: '沒有手續費；多付多少跟換的當下歷史有多長有關。' },
        { text: '換的那輪整段歷史重寫，越晚換越貴', why: '快取跟模型綁定，換了就要把前面整段歷史用寫入價重新寫一次，而歷史只會越來越長。' },
        { text: '不會多付，歷史只增不改，照樣命中', why: '歷史沒改，但模型換了：快取跟模型綁定，換一顆就是換一個快取空間。' },
      ],
      answer: 1,
      hint: '回想第 04 節：快取跟什麼綁在一起？換的那一輪，前面的歷史還吃得到命中嗎？要用哪一種價重新付？',
      explain: () => {
        const at = breakRounds(12, 2);
        const base = runChat(12, 10000);
        const rows = runChat(12, 10000, { breaks: at });
        const each = rows.filter((r) => r.broken).map((r) => `第 ${r.i} 輪（前面 ${kTok(r.hist)}）多付 ${usd((r.hist / M) * (WRITE['5m'] - HIT))}`).join('、');
        return `換在第 ${at.join('、')} 輪：${each}，合計 <strong>${usd(total(rows) - total(base))}</strong>。每筆都是「當下的歷史 ×（寫入價 − 命中價）」。想比較兩顆模型的答案，就開兩個對話各問各的。`;
      },
      tip: () => `想看「越晚換越貴」：系統提示 10K、TTL 5 分鐘，把換模型拉到 1 次。聊 6 輪時換在中間，下面會寫「${breaksLine(calc({ s: 10000, n: 6, b: 1, t: '5m' })).split('，')[0]}」；輪數拉到 20，會寫「${breaksLine(calc({ s: 10000, n: 20, b: 1, t: '5m' })).split('，')[0]}」。同樣只換一次，換得越晚，前面的歷史越長，多付得越多。`,
      case: { s: 10000, n: 12, b: 2, t: '5m' },
      same: () => sys.get() === 10000 && rounds.get() === 12 && breaks.get() === 2 && ttl === '5m',
      describe: () => {
        const c = calc(state());
        const sw = c.at.length ? `換 ${c.at.length} 次模型（第 ${c.at.join('、')} 輪）多付 ${usd(c.broken - c.cached)}` : (c.b ? `設了換 ${c.b} 次模型但${c.b === 1 ? '' : '都'}落在第 1 輪，沒有多付` : '沒有換模型');
        return `系統提示 ${kTok(c.s)}、聊 ${c.n} 輪、TTL ${TTL_NAME[c.t]}，${sw}`;
      },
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
  const ptr = h('div', { class: 'bj-ptr' });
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

  el.append(h('div', { class: 'pr bj' },
    tabs.el,
    h('div', { class: 'pr-q' }, qEl, opts, fb, ptr),
    h('div', { class: 'pr-tool' }, h('p', { class: 'pr-toolhead' }, '試算工具：一段對話的帳單'), tool),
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
        type: 'button', class: `ac-btn${done && oi === q.answer ? ' bj-ans' : ''}`,
        'aria-pressed': String(tried), disabled: done || tried, onclick: () => pick(oi),
      }, h('span', { html: inlineMd(o.text) }), tag ? h('span', { class: 'bj-tag' }, `（${tag}）`) : null));
    }));

    const ansText = `「${inlineMd(q.options[q.answer].text)}」`;
    if (!done && s.tries.length === 0) {
      fb.say(s.seen
        ? '<p>這題你之前看過答案；可以再選一次複習，但不計分。</p>'
        : '<p>先選一個答案。第一次答錯會先給一個提示，讓你再選一次；答對或看過答案之後，下面的試算工具會設成這題的情況。</p>', 'info');
    } else if (!done) {
      const box = h('div', {},
        h('p', { html: `<strong>還不對。</strong>提示：${inlineMd(q.hint)}` }),
        h('div', { class: 'bj-fbtools' }, h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: revealNow }, '看答案')));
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

    const scored = qs.filter((x, i) => isScored(x, questions[i])).length;
    const tried = qs.filter((x) => x.tries.length || x.revealed).length;
    const anySeen = qs.some((x) => x.seen);
    count.textContent = `答對 ${scored}／${N} 題（作答 ${tried} 題）${anySeen ? '；看過答案後重答的題目不計分' : ''}`;
    reset.disabled = tried === 0;
  }

  onToolChange = drawPointer;
  draw();
  render();
  // 重新打開頁面時，已作答的那一題把工具設回那個情況
  { const { cur, qs } = store.get(); if (isDone(qs[cur], questions[cur])) { applyCase(questions[cur]); drawPointer(); } }
}
