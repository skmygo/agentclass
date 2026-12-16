// Mathlib 書架：先猜「大約幾個定理」「哪一櫃最多」，再看沙盒實際數出來的長條；點書櫃看放在那裡的名定理。
// 所有數字、#check 原文、檔案路徑都從 runs/shelf.json 解析（依指令找步驟），畫面和紀錄必然一致。
import { KIT_CSS, ask, outBox } from '../../_shared/leankit.js';

const CSS = `
.sh { display: grid; gap: .75rem; }
.sh-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .5rem; }
@container (max-width: 520px) { .sh-stats { grid-template-columns: minmax(0, 1fr); } }
.sh-stat { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); padding: .45rem .6rem; }
.sh-stat b { display: block; font-size: 1.25rem; font-variant-numeric: tabular-nums; }
.sh-stat span { font-size: .85rem; color: var(--ac-fg-muted); }
.sh-scale { margin: 0; font-size: .93rem; }
.sh-bars { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.sh-bar { width: 100%; display: grid; grid-template-columns: 11.5rem minmax(0, 1fr) 4.2rem; align-items: center; gap: .5rem;
  min-height: 36px; padding: .2rem .4rem; border: 1px solid transparent; border-radius: var(--ac-radius-sm); background: none;
  color: var(--ac-fg); font: inherit; text-align: left; cursor: pointer; }
.sh-bar:hover { border-color: var(--ac-border-strong); }
.sh-bar:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.sh-bar[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.sh-lab { font-size: .9rem; line-height: 1.25; }
.sh-lab small { display: block; color: var(--ac-fg-muted); font: .75rem var(--ac-font-mono); }
.sh-track { height: 14px; border-radius: 3px; background: var(--ac-surface-2); overflow: hidden; }
.sh-fill { height: 100%; background: var(--ac-cat-1); border-radius: 3px; }
.sh-bar.is-nt .sh-fill { background: var(--ac-cat-2); }
.sh-bar.is-top .sh-fill { background: var(--ac-cat-4); }
.sh-num { font: .85rem var(--ac-font-mono); text-align: right; font-variant-numeric: tabular-nums; }
.sh-star { color: var(--ac-mark); font-weight: 700; }
@container (max-width: 520px) {
  .sh-bar { grid-template-columns: minmax(0, 1fr) 4rem; grid-template-areas: "lab num" "track track"; row-gap: .15rem; }
  .sh-lab { grid-area: lab; } .sh-num { grid-area: num; } .sh-track { grid-area: track; }
}
.sh-more { justify-self: start; }
.sh-famous { display: flex; flex-wrap: wrap; gap: .35rem; align-items: center; }
.sh-famous > span { font-size: .88rem; color: var(--ac-fg-muted); margin-right: .2rem; }
.sh-chip { min-height: 36px; padding: .25rem .6rem; border-radius: 999px; border: 1px solid var(--ac-border-strong); background: var(--ac-bg);
  color: var(--ac-fg); font: .88rem var(--ac-font-sans); cursor: pointer; }
.sh-chip:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.sh-chip[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.sh-detail { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); padding: .65rem .75rem; display: grid; gap: .55rem; background: var(--ac-bg); }
.sh-detail h4 { margin: 0; font-size: 1.02rem; }
.sh-detail p { margin: 0; }
.sh-thm { border-top: 1px dashed var(--ac-border); padding-top: .5rem; display: grid; gap: .3rem; }
.sh-thm:first-of-type { border-top: 0; padding-top: 0; }
.sh-thm strong { font-size: .97rem; }
.sh-path { margin: 0; font: .8rem var(--ac-font-mono); color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.sh-tools { display: flex; justify-content: flex-end; }
`;

// 書櫃（Mathlib 第一層資料夾）的中文名稱與一句話說明；沒列的只顯示英文名
const SHELF = {
  Algebra: ['代數', '加減乘除的規則、多項式、求和。'],
  Analysis: ['分析', '極限、微積分、實數與複數。'],
  Topology: ['拓樸', '「連續」「靠近」這類概念的一般理論。'],
  Data: ['基本資料', '自然數、整數、清單、有限集合這些最基本的東西。'],
  RingTheory: ['環論', '可以加、減、乘的代數結構。'],
  CategoryTheory: ['範疇論', '描述「不同數學結構之間怎麼對應」的語言。'],
  Order: ['順序', '≤、最大最小、上界與下界。'],
  LinearAlgebra: ['線性代數', '向量與矩陣。'],
  MeasureTheory: ['測度論', '長度、面積、積分的嚴格基礎。'],
  Combinatorics: ['組合數學', '數數、排列組合、圖。'],
  NumberTheory: ['數論', '質數、整除、方程式的整數解。'],
  Geometry: ['幾何', '歐氏幾何、流形。'],
  GroupTheory: ['群論', '對稱與變換。'],
  Probability: ['機率', '隨機變數、期望值、獨立。'],
  AlgebraicGeometry: ['代數幾何', '多項式方程式的解所形成的圖形。'],
  SetTheory: ['集合論', '集合，以及「無限有多大」。'],
  FieldTheory: ['體論', '可以除的代數結構、方程式的根。'],
  AlgebraicTopology: ['代數拓樸', '用代數研究形狀。'],
  Logic: ['邏輯', ''],
  Computability: ['可計算性', '哪些問題電腦算得出來。'],
  ModelTheory: ['模型論', ''],
  RepresentationTheory: ['表示論', ''],
  Dynamics: ['動力系統', ''],
  InformationTheory: ['資訊理論', ''],
  Condensed: ['凝聚數學', 'Liquid Tensor Experiment 研究的主題（見下面的歷史）。'],
  Tactic: ['tactic 的實作', '證明工具本身的程式，裡面的定理多半是輔助用的。'],
};

// 名定理：check＝#check 輸出那一行的開頭；file＝在 grep 輸出裡挑哪幾行（路徑片段＋定理短名）
const FAMOUS = [
  { id: 'two_mul', zh: '2 × n = n + n', note: '〈Lean 是什麼〉自己定義的 double，Mathlib 早就有一般的版本，對所有可以加乘的數都成立。', shelf: 'Algebra', check: 'two_mul', file: ['Algebra/Ring/Defs', 'two_mul'] },
  { id: 'gauss', zh: '高斯求和', note: '(0 + 1 + … + (n − 1)) × 2 = n × (n − 1)。`∑` 是連加。', shelf: 'Algebra', check: 'Finset.sum_range_id_mul_two', file: ['BigOperators', 'sum_range_id_mul_two'] },
  { id: 'pi', zh: 'π > 3', note: '圓周率大於 3。', shelf: 'Analysis', check: 'Real.pi_gt_three', file: ['Pi/Bounds', 'pi_gt_three'] },
  { id: 'fta', zh: '代數基本定理', note: '次數大於 0 的複係數多項式，一定有根（`∃ z` 是「存在一個 z」）。', shelf: 'Analysis', check: 'Complex.exists_root', file: ['Analysis/Complex', 'exists_root'] },
  { id: 'primes', zh: '質數有無限多個', note: '不管 n 多大，都找得到一個 ≥ n 的質數。', shelf: 'Data', check: 'Nat.exists_infinite_primes', file: ['Prime/Infinite', 'exists_infinite_primes'] },
  { id: 'sqrt2', zh: '√2 是無理數', note: '√2 不能寫成兩個整數相除。', shelf: 'NumberTheory', check: 'irrational_sqrt_two', file: ['Irrational', 'irrational_sqrt_two'] },
  { id: 'twosq', zh: '費馬平方和定理', note: '質數 p 除以 4 不餘 3，就能寫成兩個平方數的和（例如 13 = 2² + 3²）。', shelf: 'NumberTheory', check: 'Nat.Prime.sq_add_sq', file: ['SumTwoSquares', 'sq_add_sq'] },
  { id: 'flt', zh: '費馬小定理', note: 'p 是質數、a 在 mod p 下不是 0，則 a 的 (p − 1) 次方 mod p 等於 1。', shelf: 'FieldTheory', check: 'ZMod.pow_card_sub_one_eq_one', file: ['FieldTheory/Finite', 'pow_card_sub_one_eq_one'] },
  { id: 'cantor', zh: '康托爾定理', note: '任何集合的「子集合的個數」都比它本身多：`a < 2 ^ a`，所以無限也分大小。', shelf: 'SetTheory', check: 'Cardinal.cantor', file: ['SetTheory', 'cantor'] },
];

const Q_TOTAL = {
  q: 'Mathlib 裡大約有幾個定理？',
  options: [{ t: '約 2 千個' }, { t: '約 2 萬個' }, { t: '約 20 萬個', ok: true }, { t: '約 200 萬個' }],
};
const Q_TOP = {
  q: '把定理照第一層資料夾（書櫃）分開數，哪一櫃最多？',
  options: [{ t: '數論 NumberTheory' }, { t: '代數 Algebra', ok: true }, { t: '幾何 Geometry' }, { t: '組合數學 Combinatorics' }],
};
const TOP_N = 12;

export async function mount(el, ctx) {
  const { h, inlineMd, escapeHtml, findStep, outputLines } = ctx.lib;
  ctx.css(KIT_CSS);
  ctx.css(CSS);
  const run = await ctx.runs('shelf');
  const out = (re) => {
    const hit = findStep(run, re);
    if (!hit) throw new Error(`runs/shelf.json 找不到步驟：${re}`);
    return hit.step.output;
  };
  const num = (re) => Number(outputLines(out(re))[0].trim());
  const files = num(/-name '\*\.lean' \| wc -l$/);
  const lines = num(/xargs -0 cat \| wc -l$/);
  const total = num(/^grep -rhE .* Mathlib \| wc -l$/);
  const shelves = outputLines(out(/^for d in Mathlib/)).map((l) => l.trim().match(/^(\d+)\s+(\S+)$/))
    .filter(Boolean).map((m) => ({ n: Number(m[1]), id: m[2] })).filter((s) => s.n > 0);
  const where = outputLines(out(/^grep -rnoE/));
  const checks = outputLines(out(/#check two_mul/));
  const digitsAt = outputLines(out(/def digits :/))[0] || '';
  if (!files || !lines || !total || shelves.length < 12) throw new Error('runs/shelf.json 的輸出格式和預期不同');
  const max = shelves[0].n;
  const fmt = (n) => n.toLocaleString('en-US');

  const store = ctx.persist('v1', {
    default: { q1: null, q2: null, sel: null, all: false },
    validate: (v) => v && typeof v === 'object' && 'q1' in v,
  });
  let st = { ...store.get() };
  const save = () => store.set(st);

  const root = h('div', { class: 'sh' });
  el.append(root);

  function render() {
    const kids = [];
    kids.push(ask(ctx, {
      ...Q_TOTAL, picked: st.q1,
      onPick: (i) => { st.q1 = i; save(); render(); },
      explain: `用 grep 數以 \`theorem\`／\`lemma\` 開頭的行，得到 **${fmt(total)}** 個（粗略數字，實跑紀錄見下方）。`,
    }));
    if (st.q1 != null) {
      kids.push(h('div', { class: 'sh-stats' },
        h('div', { class: 'sh-stat' }, h('b', {}, fmt(files)), h('span', {}, '個 .lean 檔')),
        h('div', { class: 'sh-stat' }, h('b', {}, fmt(lines)), h('span', {}, '行')),
        h('div', { class: 'sh-stat' }, h('b', {}, fmt(total)), h('span', {}, '個定理（粗略）'))));
      const years = (total / 100 / 365).toFixed(1);
      kids.push(h('p', { class: 'sh-scale', html: inlineMd(`一天讀 100 個定理，全部讀完要 **${years} 年**。所以沒有人背得起來：AI 和人都是「用到再查」（本單元後面的 \`exact?\`）。`) }));
      const nt = shelves.find((s) => s.id === 'NumberTheory');
      const ntRank = shelves.indexOf(nt) + 1;
      kids.push(ask(ctx, {
        ...Q_TOP, picked: st.q2,
        onPick: (i) => { st.q2 = i; save(); render(); },
        explain: `最多的是代數（${fmt(shelves[0].n)} 個）。數論只有 ${fmt(nt.n)} 個，排第 ${ntRank}，約佔 ${Math.round((nt.n / total) * 1000) / 10}%。Left to Solve 很多題是數論題，但用到的工具常常放在別櫃：〈Lean 是什麼〉真題裡的 \`Nat.digits\` 就定義在 Data 櫃（\`${digitsAt.split(':').slice(0, 2).join(':')}\`）。`,
      }));
    }
    if (st.q2 != null) kids.push(...shelfView());
    root.replaceChildren(...kids);
  }

  function shelfView() {
    const famousShelves = new Set(FAMOUS.map((f) => f.shelf));
    const list = st.all ? shelves : shelves.filter((s, i) => i < TOP_N || famousShelves.has(s.id));
    const bars = h('ul', { class: 'sh-bars', 'aria-label': '每一櫃的定理數（點一下看名定理）' }, list.map((s, i) => {
      const [zh] = SHELF[s.id] || [''];
      const star = famousShelves.has(s.id);
      const b = h('button', {
        type: 'button', class: `sh-bar${s.id === 'NumberTheory' ? ' is-nt' : ''}${s === shelves[0] ? ' is-top' : ''}`,
        'aria-pressed': String(st.sel === s.id),
        'aria-label': `${zh || s.id}（${s.id}）${fmt(s.n)} 個定理${star ? '，有名定理' : ''}`,
        onclick: () => { st.sel = st.sel === s.id ? null : s.id; save(); render(); },
      },
      h('span', { class: 'sh-lab' }, zh || s.id, star ? h('span', { class: 'sh-star', 'aria-hidden': 'true' }, ' ★') : null, h('small', {}, s.id)),
      h('span', { class: 'sh-track', 'aria-hidden': 'true' }, h('span', { class: 'sh-fill', style: { width: `${Math.max(0.6, (s.n / max) * 100)}%`, display: 'block' } })),
      h('span', { class: 'sh-num' }, fmt(s.n)));
      return h('li', {}, b);
    }));
    const more = h('button', { type: 'button', class: 'ac-btn ac-btn--sm sh-more', 'aria-expanded': String(st.all),
      onclick: () => { st.all = !st.all; save(); render(); } }, st.all ? '只看前 12 櫃' : `顯示全部 ${shelves.length} 櫃`);
    const chips = h('div', { class: 'sh-famous', role: 'group', 'aria-label': '名定理' }, h('span', {}, '★ 名定理在哪一櫃：'),
      ...FAMOUS.map((f) => h('button', { type: 'button', class: 'sh-chip', 'aria-pressed': String(st.sel === f.shelf),
        onclick: () => { st.sel = f.shelf; save(); render(); root.querySelector('.sh-detail')?.scrollIntoView?.({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' }); } }, f.zh)));
    const detailEl = detail();
    const reset = h('div', { class: 'sh-tools' }, h('button', { type: 'button', class: 'ac-btn ac-btn--sm',
      onclick: () => { st = { q1: null, q2: null, sel: null, all: false }; store.reset(); render(); } }, '重來'));
    return [bars, more, chips, detailEl, reset];
  }

  function detail() {
    const s = shelves.find((x) => x.id === st.sel);
    if (!s) return h('p', { class: 'sh-path' }, '點任一櫃（或上面的名定理）看放在那裡的定理。');
    const [zh, desc] = SHELF[s.id] || ['', ''];
    const box = h('div', { class: 'sh-detail', 'aria-live': 'polite' });
    box.append(h('h4', {}, `${zh ? `${zh} ` : ''}${s.id}：${fmt(s.n)} 個定理`));
    if (desc) box.append(h('p', {}, desc));
    const here = FAMOUS.filter((f) => f.shelf === s.id);
    if (!here.length) box.append(h('p', { class: 'sh-path' }, '本課沒有挑這一櫃的名定理當例子。'));
    for (const f of here) {
      const line = checks.find((l) => l.startsWith(`${f.check} `) || l.startsWith(`${f.check}.{`));
      const paths = where.filter((l) => l.includes(f.file[0]) && new RegExp(`\\b${f.file[1]}$`).test(l));
      box.append(h('div', { class: 'sh-thm' },
        h('strong', {}, f.zh),
        h('p', { html: inlineMd(f.note) }),
        outBox(ctx, line || `（紀錄裡找不到 ${f.check}）`, { hl: [/: [^:]*$/], label: `#check ${f.check} 的輸出` }),
        h('p', { class: 'sh-path' }, paths.length ? paths.join('\n') : '')));
    }
    if (here.length) box.append(h('p', { class: 'sh-path', html: `標亮的是最後一個冒號後面的部分，也就是定理說的事。灰字是 <code>grep</code> 找到的檔案與行號。` }));
    return box;
  }

  render();
}
