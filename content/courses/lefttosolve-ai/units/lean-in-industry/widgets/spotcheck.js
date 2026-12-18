// 範例二「差一錯誤」的抽查機：讀者在自己的瀏覽器裡，照 eng.py 的抽法對 buggy_index 隨機測 10 萬次，
// 看抓不抓得到錯、這一輪裡 i 剛好等於 n 的有幾組；可以把範圍縮小，看抽查什麼時候才抓得到。
// 下方對照沙盒實跑（runs/eng-py.json：eng.py 固定種子 2026 全部通過、boundary.py 數出 i = n 的組數）。
// 瀏覽器用的是 Math.random，每一輪結果都不同；這是讀者自己的實驗，不是紀錄。

import { KIT_CSS, ask } from '../../_shared/leankit.js';

const CSS = `
.sc { display: grid; gap: .7rem; }
.sc-code { margin: 0; padding: .45rem .6rem; border-radius: var(--ac-radius-sm); background: var(--ac-code-bg); color: var(--ac-code-fg);
  font: .86rem/1.6 var(--ac-font-mono); white-space: pre-wrap; overflow-wrap: anywhere; }
.sc-code mark { background: color-mix(in srgb, var(--ac-mark) 30%, transparent); color: inherit; border-radius: 2px; padding: 0 .1em; font-weight: 700; }
.sc-code .sc-cm { color: var(--ac-fg-muted); font-style: italic; }
.sc-lab { margin: 0; font-size: .84rem; font-weight: 600; color: var(--ac-fg-muted); }
.sc-lab span { font-weight: 400; }
.sc-panel { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .6rem .75rem; display: grid; gap: .55rem; }
.sc-panel[hidden] { display: none; }
.sc-ctrl { display: flex; flex-wrap: wrap; gap: .5rem .8rem; align-items: center; }
.sc-ctrl .ac-choice { flex-wrap: wrap; }
.sc-run { min-height: 40px; }
.sc-res { display: grid; gap: .4rem; }
.sc-big { margin: 0; padding: .5rem .65rem; border-radius: var(--ac-radius-sm); border-left: 4px solid var(--ac-ok); background: var(--ac-ok-soft); font-size: .98rem; }
.sc-big.is-caught { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.sc-big small { display: block; font-size: .86rem; color: var(--ac-fg-muted); margin-top: .15rem; }
.sc-tally { width: 100%; border-collapse: collapse; font-size: .88rem; }
.sc-tally th, .sc-tally td { padding: .28rem .4rem; border-bottom: 1px solid var(--ac-border); text-align: right; white-space: nowrap; }
.sc-tally th:first-child, .sc-tally td:first-child { text-align: left; white-space: normal; }
.sc-tally tr.is-cur td { font-weight: 700; }
.sc-scroll { overflow-x: auto; }
.sc-edge { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
.sc-edge output { font: .9rem var(--ac-font-mono); }
.sc-note { margin: 0; font-size: .9rem; }
.sc .ac-wterm-wrap { margin: 0; }
.sc .ac-wterm { font-size: .8rem; }
`;

const RANGES = [
  { id: 'big', label: 'n ≤ 1,000,000（eng.py）', n: 1_000_000 },
  { id: 'mid', label: 'n ≤ 1,000', n: 1_000 },
  { id: 'small', label: 'n ≤ 10', n: 10 },
];
const TRIES = 100_000;
const fmt = (x) => x.toLocaleString('en-US');

// 和 Python 的 random.randint(a, b) 一樣：含頭尾
const randint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const buggyIndex = (i, n) => (i <= n ? i : n - 1);

export async function mount(el, ctx) {
  const { h, escapeHtml, findStep, termFromStep, choiceGroup, inlineMd } = ctx.lib;
  ctx.css(KIT_CSS + CSS);
  const py = await ctx.runs('eng-py');
  const engStep = findStep(py, /^python3 eng\.py$/)?.step;
  const bStep = findStep(py, /^python3 boundary\.py$/)?.step;
  if (!engStep || !bStep) throw new Error('實跑紀錄 eng-py.json 裡找不到 eng.py 或 boundary.py');
  if (!/十萬次隨機測試都通過： True/.test(engStep.output)) throw new Error('eng.py 的實跑輸出和說明不一致');
  const bHits = Number((bStep.output.match(/有： (\d+) 組/) || [])[1]);
  if (!Number.isFinite(bHits)) throw new Error('讀不到 boundary.py 的結果');

  const store = ctx.persist('spot', {
    default: { pick: null, range: 'big', tally: {} },
    validate: (v) => v && RANGES.some((r) => r.id === v.range) && typeof v.tally === 'object',
  });
  let st = structuredClone(store.get());
  const save = () => store.set(st);

  // 兩個函數，只差一個符號（照 eng.py 第 4–8 行）
  const code = h('pre', { class: 'sc-code', 'aria-label': 'eng.py 的兩個函數' });
  code.innerHTML = [
    'def safe_index(i, n):',
    `    return i if i <mark>&lt;</mark> n else n - 1`,
    '',
    `def buggy_index(i, n):          <span class="sc-cm"># 只差一個符號：&lt; 寫成 &lt;=</span>`,
    `    return i if i <mark>&lt;=</mark> n else n - 1`,
  ].join('\n');

  const askBox = ask(ctx, {
    q: '照 eng.py 的抽法：n 在 1 到 1,000,000、i 在 0 到 2,000,000，對 `buggy_index` 隨機測 10 萬次。你猜抓得到錯嗎？',
    options: [
      { t: '一定抓得到：十萬次很多了' },
      { t: '多半抓不到：要剛好抽到 i 等於 n 才會出錯', ok: true },
      { t: '一定抓不到：隨機測試本來就抓不到錯' }],
    picked: st.pick,
    explain: `只有 **i 剛好等於 n** 時，\`buggy_index\` 才會回傳 n（越界）。範圍這麼大，十萬次很少碰到這一組。沙盒裡 eng.py（固定種子 2026）十萬次全部通過；用同一個種子數一數，那十萬組裡 i = n 的有 **${bHits} 組**。不過「多半」不是「一定」：下面自己按幾輪，偶爾也會抽中。`,
    onPick: (i) => { st.pick = i; save(); panel.hidden = false; sandbox.hidden = false; },
  });

  const range = choiceGroup(RANGES.map((r) => ({ id: r.id, label: r.label })), {
    label: '測試範圍', variant: 'seg', value: st.range, onChange: (id) => { if (id) { st.range = id; save(); paintTally(); } },
  });
  const runBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary sc-run' }, `在你的瀏覽器隨機測 ${fmt(TRIES)} 次`);
  const res = h('div', { class: 'sc-res', 'aria-live': 'polite' });
  const tally = h('div', { class: 'sc-scroll' });
  const edgeOut = h('output', {}, '');
  const edgeBtn = h('button', { type: 'button', class: 'ac-btn' }, '直接試邊界：buggy_index(5, 5)');
  edgeBtn.addEventListener('click', () => {
    const v = buggyIndex(5, 5);
    edgeOut.innerHTML = `→ <strong>${v}</strong>，可是長度 5 的陣列最大索引只有 4：越界。${v < 5 ? '' : '一次就抓到。'}`;
  });

  function runOnce() {
    const R = RANGES.find((r) => r.id === st.range);
    let first = null;
    let hits = 0;
    for (let k = 1; k <= TRIES; k++) {
      const n = randint(1, R.n);
      const i = randint(0, 2 * R.n);
      if (!(buggyIndex(i, n) < n)) {
        hits += 1;
        if (!first) first = { k, i, n };
      }
    }
    const t = st.tally[R.id] || { runs: 0, caught: 0 };
    t.runs += 1;
    if (first) t.caught += 1;
    st.tally[R.id] = t;
    save();
    res.replaceChildren(first
      ? h('p', { class: 'sc-big is-caught', html: `<strong>抓到了。</strong>第 ${fmt(first.k)} 次抽到 i = ${fmt(first.i)}、n = ${fmt(first.n)}：回傳 ${fmt(first.i)}，不小於 n。`
          + `<small>這一輪 ${fmt(TRIES)} 組裡，i 剛好等於 n 的有 ${fmt(hits)} 組（只有這種會出錯）。</small>` })
      : h('p', { class: 'sc-big', html: `<strong>全部通過：</strong>${fmt(TRIES)} 次都沒抓到錯。`
          + `<small>這一輪 ${fmt(TRIES)} 組裡，i 剛好等於 n 的有 0 組。bug 還在，只是沒被抽到。</small>` }));
    paintTally();
  }
  runBtn.addEventListener('click', runOnce);

  function paintTally() {
    const rows = RANGES.map((r) => {
      const t = st.tally[r.id] || { runs: 0, caught: 0 };
      return h('tr', { class: r.id === st.range ? 'is-cur' : '' },
        h('td', {}, r.label), h('td', {}, fmt(t.runs)), h('td', {}, fmt(t.caught)), h('td', {}, t.runs ? fmt(t.runs - t.caught) : '—'));
    });
    tally.replaceChildren(h('table', { class: 'sc-tally' },
      h('caption', { class: 'ac-sr-only' }, '你跑過的輪數'),
      h('thead', {}, h('tr', {}, h('th', {}, '範圍'), h('th', {}, '輪數'), h('th', {}, '抓到'), h('th', {}, '沒抓到'))),
      h('tbody', {}, ...rows)));
  }

  const resetBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '清除我的紀錄');
  resetBtn.addEventListener('click', () => { st.tally = {}; save(); res.replaceChildren(); paintTally(); });

  const panel = h('div', { class: 'sc-panel' },
    h('p', { class: 'sc-lab' }, '自己抽查看看 ', h('span', {}, '（瀏覽器的亂數每次都不同；範圍越小，越容易抽中 i = n）')),
    h('div', { class: 'sc-ctrl' }, range.el),
    h('div', { class: 'sc-ctrl' }, runBtn, resetBtn),
    res, tally,
    h('div', { class: 'sc-edge' }, edgeBtn, edgeOut),
    h('p', { class: 'sc-note', html: inlineMd('把範圍縮到 n ≤ 10，幾乎一跑就抓到；放大到 eng.py 的範圍，大多數輪都「全部通過」。**測試能不能抓到，要看有沒有剛好抽到邊界。**') }));
  panel.hidden = st.pick == null;

  const sandbox = h('div', { class: 'sc-panel' },
    h('p', { class: 'sc-lab' }, '沙盒實跑（Python 3.12，固定種子 2026）'),
    termFromStep(engStep, { prompt: '$' }),
    termFromStep(bStep, { prompt: '$' }),
    h('p', { class: 'sc-note', html: `第二段是本課另外加的 <a href="${escapeHtml(ctx.asset('./assets/boundary.py'))}">boundary.py</a>：用同一個種子重抽那十萬組 (i, n)，i 剛好等於 n 的有 ${bHits} 組——所以 eng.py 的十萬次測試一次都沒有碰到會出錯的情況。` }));

  sandbox.hidden = st.pick == null;

  el.append(h('div', { class: 'sc' },
    h('p', { class: 'sc-lab' }, 'eng.py 的兩個函數 ', h('span', {}, '（Lean 的 safeIndex、buggyIndex 也是同樣的寫法）')),
    code, askBox, panel, sandbox));
  paintTally();
}
