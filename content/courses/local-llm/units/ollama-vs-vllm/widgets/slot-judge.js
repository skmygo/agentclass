// 包廂制 vs 拼桌制：三題先猜再算，沿用舊實驗場的三個挑戰（請求都很長時、差距掉到 2 倍以下的長度、共用開頭＋人數變多）。
// 試算照課文第 03 節：slot 一格 4096 token、拼桌一塊 16 token；共用開頭在拼桌制只存一份。
// 改題目或數字時，unit.md 裡 <ac-widget> 的替代說明要一起改。
import { predictSet, slider, bar, SLIDER_CSS } from '../../_shared/predict.js';
import { allocate, CTX } from '../../_shared/slotcalc.js';

const SPREADS = [{ id: '0', label: '一樣長', v: 0 }, { id: '0.3', label: '有點參差', v: 0.3 }, { id: '0.6', label: '很參差', v: 0.6 }];
const fmt = (x) => x.toLocaleString('en-US');

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  ctx.css(SLIDER_CSS);

  let spread = 0.6;
  let prefix = 0;
  const update = () => { draw(); set.refresh(); };
  const nReq = slider(ctx, { label: '同時在跑的請求數', min: 1, max: 24, value: 8, fmt: (v) => `${v} 個`, onInput: update });
  const mean = slider(ctx, { label: '請求平均長度（不含共用開頭）', min: 100, max: 3900, step: 20, value: 400, fmt: (v) => `${fmt(v)} token`, onInput: update });
  const spreadPick = choiceGroup(SPREADS, { label: '請求長度參差程度', variant: 'seg', value: '0.6', onChange: (id) => { if (id == null) return; spread = Number(id); update(); } });
  const prefixPick = choiceGroup([{ id: '0', label: '沒有' }, { id: '800', label: '800 token' }], { label: '每個請求開頭共用的系統提示', variant: 'seg', value: '0', onChange: (id) => { if (id == null) return; prefix = Number(id); update(); } });

  const bUsed = bar(ctx, '請求實際要用', 'pr-used');
  const bSlot = bar(ctx, '包廂制（Ollama）配出去', 'pr-a');
  const bPaged = bar(ctx, '拼桌制（vLLM）配出去', 'pr-b');
  const sum = h('p', { class: 'pr-sum', role: 'status' });

  const tool = h('div', { class: 'pr-tool-in' },
    h('div', { class: 'pr-ctrls' }, nReq.el, mean.el,
      h('div', {}, h('p', { class: 'pr-fine' }, '請求長度'), spreadPick.el),
      h('div', {}, h('p', { class: 'pr-fine' }, '每個請求開頭共用的系統提示'), prefixPick.el)),
    bUsed.el, bSlot.el, bPaged.el, sum,
    h('p', { class: 'pr-fine' }, `每格包廂 ${fmt(CTX)} token；拼桌一塊 16 token。請求長度照固定規則排開（不抽亂數），所以和實驗場隨機抽的數字會差一點，方向一樣。`));

  const calc = (o = {}) => allocate({ n: nReq.get(), mean: mean.get(), spread, prefix, ...o });
  function draw() {
    const r = calc();
    const top = Math.max(r.slot, r.paged, r.used);
    bUsed.update(`${fmt(r.used)} token`, r.used / top);
    bSlot.update(`${fmt(r.slot)} token`, r.slot / top);
    bPaged.update(`${fmt(r.paged)} token`, r.paged / top);
    const shared = prefix && r.own.length > 1 ? `拼桌制的共用開頭只存一份，比每個請求各存一份少配 ${fmt(prefix * (r.own.length - 1))} token。` : '';
    sum.textContent = `包廂制要配 ${(r.ratio).toFixed(2)} 倍的記憶體才裝得下同一批請求（包廂制用到 ${(Math.min(r.used, r.slot) / r.slot * 100).toFixed(1)}%）。${shared}`;
  }
  const setTo = ({ n, m, s, p }) => {
    nReq.set(n); mean.set(m); spread = s; prefix = p;
    spreadPick.set(String(s)); prefixPick.set(String(p)); draw();
  };

  const questions = [
    {
      title: '請求都很長',
      q: `你的服務每個請求都很長、長度也差不多：平均 3,800 token，包廂一格是 ${fmt(CTX)}。同時 8 個請求時，兩種發法要配的記憶體差多少？`,
      options: [
        { text: '還是差 10 倍左右，包廂制永遠比較浪費', why: '包廂制的浪費是「一格的容量減掉實際用量」。每個請求都快把一格用滿，減出來就所剩無幾。' },
        { text: '幾乎沒差，兩邊都差不多用滿', why: '每個請求都快把包廂用滿，包廂制的浪費就很少了。' },
        { text: '拼桌制反而要配比較多', why: '拼桌制只有最後一塊沒填滿才有零頭，不會比包廂制多。' },
      ],
      answer: 1,
      explain: () => {
        const r = allocate({ n: 8, mean: 3800, spread: 0 });
        return `算出來包廂制配 ${fmt(r.slot)}、拼桌制配 ${fmt(r.paged)}，只差 <strong>${r.ratio.toFixed(2)} 倍</strong>。包廂制賭的是「每個請求都會用滿」：賭對了就不吃虧。所以請求又長又整齊時，記憶體不是選 vLLM 的理由。`;
      },
      apply: () => setTo({ n: 8, m: 3800, s: 0, p: 0 }),
    },
    {
      title: '差距掉到 2 倍',
      q: '8 個請求、長度很參差。把平均長度從短往長拉，大約到多長時，包廂制要多配的記憶體會掉到 **2 倍以下**？',
      options: [
        { text: '大約 400 token', why: '400 token 時包廂制要配十倍左右，差距還很大。' },
        { text: '大約 2,000 token，差不多是一格的一半', why: '一格 4,096，請求平均用掉一半左右時，包廂制大約多配一倍。' },
        { text: '要到 3,800 token 左右，接近一格的上限', why: '到 3,800 時差距已經只剩 1.3 倍左右，早就跨過 2 倍了。' },
        { text: '永遠不會，包廂制一定多配兩倍以上', why: '請求越長，包廂被用掉的比例越高，差距會一路縮小。' },
      ],
      answer: 1,
      explain: () => {
        const at = [400, 1000, 2000, 2200, 3800].map((m) => `${fmt(m)}：${allocate({ n: 8, mean: m, spread: 0.6 }).ratio.toFixed(1)} 倍`).join('、');
        return `照這個工具算：${at}。倍數大約等於「一格的容量 ÷ 平均長度」。這條線就是選型的分水嶺：<strong>短而多的請求（聊天、短問短答）差最多，長而滿的請求差最少。</strong>拉桿已經停在 2,200，往左右拉看看。`;
      },
      apply: () => setTo({ n: 8, m: 2200, s: 0.6, p: 0 }),
    },
    {
      title: '共用開頭、人變多',
      q: '每個請求開頭都掛著同一段 800 token 的系統提示（system prompt），自己的部分平均 460 token。同時的請求從 5 個變成 20 個，包廂制要多配的倍數會怎樣？',
      options: [
        { text: '變大：人越多，差距越大', why: '拼桌制的共用開頭只存一份，人再多也只多這一份；包廂制每格各存一份。' },
        { text: '不變：每個人的請求一樣長，倍數就一樣', why: '沒有共用開頭時確實不變；但有了共用開頭，拼桌制那 800 token 只存一份，人越多省越多。' },
        { text: '變小：人多了，包廂比較容易用滿', why: '包廂制每格的用量跟人數無關，人多不會讓每一格更滿。' },
      ],
      answer: 0,
      explain: () => {
        const a = allocate({ n: 5, mean: 460, spread: 0.6, prefix: 800 });
        const b = allocate({ n: 20, mean: 460, spread: 0.6, prefix: 800 });
        return `5 個請求時包廂制多配 ${a.ratio.toFixed(1)} 倍，20 個時 <strong>${b.ratio.toFixed(1)} 倍</strong>。能共用，是因為記憶體一塊一塊發：這就是表上「長系統提示一直重複用 → vLLM」那一格在講的事。把「每個請求開頭共用的系統提示」切回「沒有」，再拉人數，倍數就不動了。`;
      },
      apply: () => setTo({ n: 20, m: 460, s: 0.6, p: 800 }),
    },
  ];

  draw();
  const set = predictSet(ctx, { questions, tool, toolTitle: '試算工具：同一批請求，兩種發法各要配多少記憶體' });
}
