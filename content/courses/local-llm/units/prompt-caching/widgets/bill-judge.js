// Prompt Caching：三題先猜再算，沿用舊實驗場的三個挑戰（1 小時 TTL 還省不省、省的比例對誰敏感、中途換模型多付的錢從哪來）。
// 費率與計費規則照課文第 02 節與 notebook 的 run_chat()：每輪問 1K、答 2K；舊內容走命中、新內容走寫入、輸出照算；
// 前綴被改掉的那一輪，整段歷史重新寫入。改題目或數字時，unit.md 裡 <ac-widget> 的替代說明要一起改。
import { predictSet, slider, bar, SLIDER_CSS } from '../../_shared/predict.js';

const HIT = 1;
const BASE = 10;
const OUT = 50;
const WRITE = { '5m': 12.5, '1h': 20 };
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

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  ctx.css(SLIDER_CSS);

  let ttl = '5m';
  const update = () => { draw(); set.refresh(); };
  const sys = slider(ctx, { label: '系統提示長度', min: 1000, max: 50000, step: 1000, value: 10000, fmt: (v) => `${v / 1000}K token`, onInput: update });
  const rounds = slider(ctx, { label: '聊幾輪', min: 1, max: 20, value: 3, fmt: (v) => `${v} 輪`, onInput: update });
  const breaks = slider(ctx, { label: '中途換幾次模型', min: 0, max: 3, value: 0, fmt: (v) => `${v} 次`, onInput: update });
  const ttlPick = choiceGroup([{ id: '5m', label: '5 分鐘（寫入 $12.50）' }, { id: '1h', label: '1 小時（寫入 $20）' }], {
    label: '快取保留多久（TTL）', variant: 'seg', value: ttl, onChange: (id) => { if (id == null) return; ttl = id; update(); },
  });
  const bPlain = bar(ctx, '完全不用快取', 'pr-a');
  const bCache = bar(ctx, '用快取、乖乖聊完', 'pr-b');
  const bBroken = bar(ctx, '用快取、中途換模型', 'pr-used');
  const sum = h('p', { class: 'pr-sum', role: 'status' });

  const tool = h('div', {},
    h('div', { class: 'pr-ctrls' }, sys.el, rounds.el, breaks.el),
    h('div', {}, h('p', { class: 'pr-fine' }, '快取保留多久（TTL）'), ttlPick.el),
    bPlain.el, bCache.el, bBroken.el, sum,
    h('p', { class: 'pr-fine' }, '每輪固定問 1K、答 2K token；費率照第 02 節的價目表（每百萬 token：一般輸入 $10、命中 $1、輸出 $50）。'));

  function draw() {
    const n = rounds.get();
    const s = sys.get();
    const w = WRITE[ttl];
    const at = breakRounds(n, breaks.get());
    const plain = total(runChat(n, s, { cached: false }));
    const cached = total(runChat(n, s, { write: w }));
    const brokenRows = runChat(n, s, { write: w, breaks: at });
    const broken = total(brokenRows);
    const top = Math.max(plain, cached, broken);
    bPlain.update(usd(plain), plain / top);
    bCache.update(usd(cached), cached / top);
    bBroken.update(at.length ? usd(broken) : '（沒有換）', at.length ? broken / top : 0);
    const save = 1 - cached / plain;
    let t = `聊 ${n} 輪：用快取${save >= 0 ? `省 ${pct(save)}` : `反而貴 ${pct(-save)}`}。`;
    if (at.length) {
      const parts = brokenRows.filter((r) => r.broken).map((r) => `第 ${r.i} 輪前面已有 ${(r.hist / 1000).toFixed(0)}K 的歷史`);
      t += `在第 ${at.join('、')} 輪換模型，多付 ${usd(broken - cached)}：${parts.join('；')}，這些歷史都要用寫入價重新寫一次。`;
    } else if (breaks.get() > 0) {
      t += '輪數太少，換模型只會落在第 1 輪，沒有差別。';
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
      explain: () => `算出來：5 分鐘版省 ${pct(saving(3, 10000, WRITE['5m']))}，1 小時版省 <strong>${pct(saving(3, 10000, WRITE['1h']))}</strong>。聊到 10 輪時是 ${pct(saving(10, 10000, WRITE['5m']))} 對 ${pct(saving(10, 10000, WRITE['1h']))}，差距小很多：寫入只付一次，命中的次數變多了。所以離開超過 5 分鐘還會回來，才值得付 1 小時的保留費。`,
      apply: () => setTo({ s: 10000, n: 3, b: 0, t: '1h' }),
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
      explain: () => {
        const cell = (s, n) => pct(saving(n, s, WRITE['5m']));
        return `算出來：系統提示 2K 時，3 輪省 ${cell(2000, 3)}、20 輪省 ${cell(2000, 20)}；40K 時，3 輪省 ${cell(40000, 3)}、20 輪省 <strong>${cell(40000, 20)}</strong>。最有效的省錢動作不是把系統提示壓短，是<strong>別動不動就開一個新對話</strong>。`;
      },
      apply: () => setTo({ s: 2000, n: 20, b: 0, t: '5m' }),
    },
    {
      title: '中途換模型',
      q: '系統提示 10K、聊 12 輪，中途換了 2 次模型。多付的錢是怎麼來的？',
      options: [
        { text: '每換一次收一筆固定的手續費', why: '沒有手續費；多付多少跟換的當下歷史有多長有關。' },
        { text: '換的那一輪，前面整段歷史失效，要用寫入價重新寫一次：越晚換越貴', why: '快取跟模型綁定，換了就是整段重讀，而歷史只會越來越長。' },
        { text: '不會多付，歷史只增不改，照樣命中', why: '歷史沒改，但模型換了：快取跟模型綁定，換一顆就是換一個快取空間。' },
      ],
      answer: 1,
      explain: () => {
        const at = breakRounds(12, 2);
        const base = runChat(12, 10000);
        const rows = runChat(12, 10000, { breaks: at });
        const each = rows.filter((r) => r.broken).map((r) => `第 ${r.i} 輪（前面 ${(r.hist / 1000).toFixed(0)}K）多付 ${usd((r.hist / M) * (WRITE['5m'] - HIT))}`).join('、');
        return `換在第 ${at.join('、')} 輪：${each}，合計 <strong>${usd(total(rows) - total(base))}</strong>。每筆都是「當下的歷史 ×（寫入價 − 命中價）」。想比較兩顆模型的答案，就開兩個對話各問各的。`;
      },
      apply: () => setTo({ s: 10000, n: 12, b: 2, t: '5m' }),
    },
  ];

  draw();
  const set = predictSet(ctx, { questions, tool, toolTitle: '試算工具：一段對話的帳單' });
}
