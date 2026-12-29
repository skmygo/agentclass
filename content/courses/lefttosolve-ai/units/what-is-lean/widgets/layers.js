// 三層比較：同一個 double(n) = n + n，Python 與 Lean 各做到哪一層（算一個 → 抽查很多個 → 證明全部）。
// 第 3 層的證明是 calc 等式串（2026-12-29 起不用 omega）：答完後看「一串等式、每個等號附理由」，再換掉一個理由看檢查器怎麼回。
// 每層先預測再揭曉。程式碼從 ./assets/intro.py、./assets/Intro.lean 依行號切出（行號與原檔一致）；
// 輸出來自本單元的沙盒實跑紀錄 runs/python.json、runs/lean.json（依指令找步驟，重錄後不怕編號錯位）。

const CSS = `
.ly { display: grid; gap: .75rem; }
.ly-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem .8rem; }
.ly-top .ac-choice { flex-wrap: wrap; }
.ly-score { font-size: .9rem; color: var(--ac-fg-muted); }
.ly-score strong { color: var(--ac-fg); }
.ly-cover { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .5rem .7rem .55rem; }
.ly-cover svg { display: block; width: 100%; max-width: 460px; height: auto; margin: 0 auto; }
.ly-cover p { margin: .25rem 0 0; font-size: .92rem; text-align: center; }
.ly-axis { stroke: var(--ac-fg-subtle); stroke-width: 2; }
.ly-tick { stroke: var(--ac-fg-subtle); stroke-width: 1.5; }
.ly-tl { fill: var(--ac-fg-muted); font: 13px var(--ac-font-sans); }
.ly-dot { fill: var(--ac-cat-1); stroke: var(--ac-bg); stroke-width: 2; }
.ly-bar { fill: var(--ac-cat-1); opacity: .85; }
.ly-bar.is-all { fill: var(--ac-ok); }
.ly-q-c { fill: var(--ac-bg); stroke: var(--ac-danger); stroke-width: 1.5; stroke-dasharray: 3 2; }
.ly-q-t { fill: var(--ac-danger); font: 700 12px var(--ac-font-sans); }
.ly-ask { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); padding: .6rem .75rem; display: grid; gap: .5rem; background: var(--ac-bg); }
.ly-ask h4 { margin: 0; font-size: 1rem; }
.ly-ask p { margin: 0; }
.ly-opts { display: grid; gap: .4rem; }
.ly-opts .ac-btn { justify-content: flex-start; text-align: left; min-height: 40px; white-space: normal; height: auto; padding-top: .4rem; padding-bottom: .4rem; }
.ly-opts .ac-btn[data-mark="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); color: var(--ac-fg); opacity: 1; }
.ly-opts .ac-btn[data-mark="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); color: var(--ac-fg); opacity: 1; }
.ly-panes { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: .65rem; }
.ly-panes.is-lean-wide { grid-template-columns: minmax(0, 1fr) minmax(0, 2.2fr); }
@container (max-width: 600px) { .ly-panes, .ly-panes.is-lean-wide { grid-template-columns: minmax(0, 1fr); } }
.ly-pane { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .55rem .6rem; display: grid; gap: .45rem; align-content: start; min-width: 0; }
.ly-pane-h { display: flex; align-items: baseline; justify-content: space-between; gap: .5rem; flex-wrap: wrap; }
.ly-pane-h strong { font-size: 1rem; }
.ly-ver { font: .78rem var(--ac-font-mono); color: var(--ac-fg-muted); }
.ly-code { margin: 0; padding: .45rem .55rem; border-radius: var(--ac-radius-sm); background: var(--ac-code-bg); color: var(--ac-code-fg); font: .84rem/1.55 var(--ac-font-mono); }
.ly-row { display: grid; grid-template-columns: 2.4ch minmax(0, 1fr); column-gap: .8ch; white-space: pre-wrap; overflow-wrap: anywhere; }
.ly-ln { text-align: right; color: var(--ac-fg-subtle); user-select: none; }
/* 一行太長折行時，接續的部分往右縮，看得出是同一行 */
.ly-row > .ly-ln + span { padding-left: 5ch; text-indent: -5ch; }
.ly-kw { color: var(--ac-accent); font-weight: 600; }
.ly-cm { color: var(--ac-fg-muted); font-style: italic; }
.ly-skip { color: var(--ac-fg-subtle); }
.ly-lab { margin: 0; font-size: .82rem; color: var(--ac-fg-muted); }
.ly-wait { margin: 0; padding: .55rem .6rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); color: var(--ac-fg-muted); font-size: .9rem; }
.ly-none { margin: 0; padding: .6rem .65rem; border: 1px dashed var(--ac-danger); border-radius: var(--ac-radius-sm); background: var(--ac-danger-soft); font-size: .93rem; }
.ly-pane .ac-wterm-wrap { margin: 0; }
.ly-pane .ac-wterm { font-size: .8rem; }
.ly-pane-note { margin: 0; font-size: .9rem; }
.ly-take { margin: 0; font-weight: 600; }
.ly-nav { display: flex; flex-wrap: wrap; gap: .5rem; justify-content: flex-end; }
.ly-sum { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); overflow-x: auto; }
.ly-sum table { width: 100%; border-collapse: collapse; font-size: .92rem; }
.ly-sum th, .ly-sum td { padding: .4rem .55rem; border-bottom: 1px solid var(--ac-border); text-align: left; vertical-align: top; }
.ly-sum tr:last-child td { border-bottom: 0; }
.ly-sum thead th { background: var(--ac-surface-2); }
.ly-sum tbody th { white-space: nowrap; }
@container (max-width: 480px) {
  .ly-top .ac-choice__btn { padding-left: .45rem; padding-right: .45rem; font-size: .86rem; }
  .ly-sum th, .ly-sum td { padding: .35rem .4rem; }
}
.ly-y { color: var(--ac-ok); font-weight: 700; }
.ly-n { color: var(--ac-danger); font-weight: 700; }
.ly-src { margin: 0; font-size: .8rem; color: var(--ac-fg-muted); }
/* 第 3 層：為什麼這三行就是證明 */
.ly-why { display: grid; gap: .65rem; border-top: 2px solid var(--ac-border); padding-top: .85rem; }
.ly-why[hidden] { display: none; }
.ly-why > h4, .ly-cut > h4 { margin: 0; font-size: 1.08rem; }
.ly-why > p, .ly-cut > p { margin: 0; }
.ly-wcard { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); background: var(--ac-bg); padding: .65rem .75rem; display: grid; gap: .6rem; }
.ly-wcard > h5 { margin: 0; font-size: 1rem; }
.ly-wcard > h5 span { color: var(--ac-accent); }
.ly-wcard p { margin: 0; }
.ly-wcols { display: grid; grid-template-columns: minmax(0, 1fr); gap: .6rem; }
.ly-wcol { display: grid; gap: .3rem; align-content: start; min-width: 0; }
.ly-wcol > h6 { margin: 0; font-size: .82rem; font-weight: 600; color: var(--ac-fg-muted); }
.ly-row.is-cur { background: color-mix(in srgb, var(--ac-accent) 22%, transparent); border-radius: 3px; box-shadow: inset 3px 0 0 var(--ac-accent); }
.ly-row.is-later { opacity: .38; }
.ly-row.is-swap { background: color-mix(in srgb, var(--ac-mark) 16%, transparent); border-radius: 3px; box-shadow: inset 3px 0 0 var(--ac-mark); }
.ly-dropnote { color: var(--ac-mark); font-family: var(--ac-font-sans); font-weight: 600; white-space: nowrap; }
.ly-alg { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); padding: .45rem .6rem; display: grid; gap: .15rem; font-size: .95rem; }
.ly-alg-row { padding: .05rem .3rem; border-radius: 3px; }
.ly-alg-row.is-cur { background: color-mix(in srgb, var(--ac-accent) 18%, transparent); font-weight: 600; }
.ly-alg-row.is-qed { color: var(--ac-ok); font-weight: 700; }
.ly-goal { display: grid; gap: .3rem; }
.ly-goal .ac-wterm-wrap, .ly-cut .ac-wterm-wrap { margin: 0; }
.ly-goal .ac-wterm, .ly-cut .ac-wterm { font-size: .8rem; }
.ly-wread { font-size: .93rem; }
mark.ly-hl { background: color-mix(in srgb, var(--ac-ansi-3) 28%, transparent); color: var(--ac-ansi-15); box-shadow: 0 0 0 1px color-mix(in srgb, var(--ac-ansi-3) 80%, transparent); border-radius: 2px; font-weight: 600; }
.ly-vs { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: .55rem; }
@container (max-width: 520px) { .ly-vs { grid-template-columns: minmax(0, 1fr); } }
.ly-vs > div { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .5rem .6rem; display: grid; gap: .25rem; align-content: start; }
.ly-vs > div.is-proof { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.ly-vs strong { font-size: .95rem; }
.ly-vs ul { margin: 0; padding-left: 1.1rem; font-size: .92rem; }
.ly-cut { display: grid; gap: .55rem; border-top: 1px dashed var(--ac-border-strong); padding-top: .8rem; }
.ly-cut .ac-choice { flex-wrap: wrap; }
.ly-cutq { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
.ly-cutq p { margin: 0; font-weight: 600; }
.ly-cutq .ac-btn { min-height: 40px; min-width: 4.5rem; justify-content: center; }
.ly-cutq .ac-btn[data-mark="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); color: var(--ac-fg); opacity: 1; }
.ly-cutq .ac-btn[data-mark="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); color: var(--ac-fg); opacity: 1; }
`;

// 第 3 層答完之後：「為什麼這一串等式就是證明？」逐步對照（Lean 第 11–15 行 ↔ 國中代數 ↔ Lean 回報的「還要證什麼」）。
// 只講概念：一串等式、每個等號附理由（照定義／引用已經證好的規則）、檢查器逐一核對。rfl、rw 的細節放在單元正文的選讀。
// 「還要證什麼」來自 runs/proof-steps.json：把 Intro.lean 只取到第 11／15 行就交給 Lean 的真實輸出。
// line 可以是一個行號或陣列（第 2 步標亮整串等式，第 12–15 行）。
const WHY = [
  {
    title: '寫下主張', line: 11,
    plain: '`theorem` 後面寫的是主張：不管 `n` 是哪一個自然數，`double n` 都等於 `2 * n`。`(n : Nat)` 的意思是「n 是某個自然數，但不說是幾」。所以 n 是一個**字母**，不是 3，也不是 100。',
    alg: ['設 n 是任何一個自然數。', '要證：double(n) = 2 × n'],
    run: /head -n 11 Intro\.lean/, hl: /^⊢ .*$/m,
    runLab: '只寫到第 11 行就交給 Lean，它回報：',
    read: '`unsolved goals` 是「還有目標沒證」。`n : Nat` 那行是已知：n 是某個自然數；`⊢` 後面是還要證的：`double n = 2 * n`。（最前面的 6、200 是第 4、5 行算出來的。）',
  },
  {
    title: '一串等式，每個等號都附理由', line: [12, 13, 14, 15],
    plain: '第 12–15 行和國中代數一樣，是一串等式：從 `double n` 一路換到 `2 * n`，每一行一個等號，右邊寫這個等號的**理由**。理由只有兩種：第 13 行是「**照定義本來就一樣**」（第 2 行說 double n 就是 n + n）；第 14、15 行是「**引用一條已經證好的規則**」（1 × n = n，以及 (1 + 1) × n = 1 × n + n）。',
    alg: ['double(n) = n + n　（由定義）', '　　　 = 1 × n + n　（因為 1 × n = n）', '　　　 = 2 × n　（因為 (1 + 1) × n = 1 × n + n）'],
    ask: {
      q: '先猜：檢查器怎麼確認這三個等號對每個 n 都成立？',
      options: [
        { t: '把 n 代入 0、1、2……很多個數字，都對就算成立' },
        { t: '一個等號一個等號核對理由；這些理由本身就對任何數成立，不必代入數字', ok: true },
      ],
      why: '檢查器不代入數字，代入再多也只是第 2 層的抽查。它核對的是理由：double n = n + n 照定義就成立；1 × n = n 和 (1 + 1) × n = 1 × n + n 是早就證好、對任何數都成立的規則。每個等號的理由都成立，整串等式就對每個 n 成立。',
    },
    run: /head -n 15 Intro\.lean/,
    runLab: '寫到第 15 行再交給 Lean：',
    read: '除了第 4、5 行算出的 6、200，什麼都沒有，也沒有任何 error（錯誤）。沒有剩下要證的：三個等號都成立，頭尾接起來就是 `double n = 2 * n`，檢查器收下。',
  },
  {
    title: '為什麼這樣就對「所有 n」成立', line: null,
    plain: '回頭看三個等號的理由：照定義、1 × n = n、(1 + 1) × n = 1 × n + n。**每一個理由都對任何數成立，沒有一個用到「n 是幾」。**所以 n 換成 0、3、一百萬、一百萬零一……這串等式都一樣成立，一個都不漏。',
    alg: ['證畢。'],
    after: '人寫代數證明，可能跳步或把理由寫錯，要靠老師批改。Lean 的每一個等號都由檢查器核對：哪一個理由不成立，它就不收。下面換掉一個理由試試。',
  },
];

// 換掉一個理由試試：每一種都在沙盒真的交給 Lean（runs/proof-steps.json）。
// 被換掉的那一行從實跑輸出的第一行取出（指令先用 sed -n 印出改過的那一行），畫面和紀錄必然一致。
const CUTS = [
  {
    id: 'full', label: '三個理由都在', line: null, run: /head -n 15 Intro\.lean/, accept: true, hl: null,
    why: '收下。除了第 4、5 行算出的 6、200，沒有任何訊息，也沒有 error。',
  },
  {
    id: 'rfl', label: '第 14 行理由改成「照定義」', line: 14, run: /sed '14s/, accept: false, hl: /error|is not definitionally equal to|^⊢ .*$/gm,
    why: '不收。第 14 行的等式 n + n = 1 × n + n 本身沒錯，但 1 × n = n 不是定義，是一條要另外證明的規則；理由改成「照定義本來就一樣」（Lean 寫成 `rfl`），就不成立。Lean 的原文說左右兩邊照定義並不相等（`is not definitionally equal to`），還列出這一步要證的 `n + n = 1 * n + n`。換回引用規則就收下。**被擋下不一定是說法錯，也可能只是理由不對**：這時請 AI 換一個理由再交給 Lean。',
  },
];

const LAYERS = [
  {
    id: 'one', tab: '1 算一個', title: '第 1 層：算一個',
    q: '兩邊都定義了 `double`，再算 `double 3` 和 `double 100`。Lean 算得出來嗎？',
    options: [
      { t: '算得出來：兩邊都印出 `6` 和 `200`', ok: true },
      { t: '算不出來：Lean 只會證明，不會計算' },
      { t: '算得出來，但 Lean 會印出「double 3 = 6 為真」這種句子' },
    ],
    why: 'Lean 也是程式語言。`#eval` 就像 Python 的 `print`：兩邊都只印出 `6` 和 `200`。',
    py: { lines: [1, 5], match: /head -n 5 intro\.py/ },
    lean: { lines: [1, 5], match: /head -n 5 Intro\.lean/ },
    take: '到這裡兩邊一樣：給一個 n，算出一個答案。',
    cover: '算了 2 個：n = 3、n = 100',
  },
  {
    id: 'many', tab: '2 抽查很多個', title: '第 2 層：抽查很多個',
    q: 'Python 把 n = 0 到 999,999 全部算一遍，`double(n) == 2 * n` 都成立。這樣算不算「證明了所有 n 都成立」？',
    options: [
      { t: '算：一百萬個已經夠多了' },
      { t: '不算：這是抽查，第一百萬零一個沒有檢查', ok: true },
      { t: '算：Python 沒有報錯，就代表全部都對' },
    ],
    why: '一百萬個都對，但第一百萬零一個沒有檢查。再多也是有限個，這叫**抽查**，不叫證明。',
    py: { lines: [7, 11], match: /head -n 11 intro\.py/, duration: true },
    lean: { lines: [7, 8], match: /head -n 8 Intro\.lean/ },
    leanNote: '注意兩邊不對稱：Lean 這邊的 `example … := by decide` **一次只驗一個**具體命題（`double 3 = 6`），和 Python 的 `assert` 一樣；要驗一百萬個得自己另外寫，這裡不示範。輸出沒有多任何一行，就是通過。但不管檢查幾個，都還是例子。',
    take: '檢查再多個，都是有限個。抽查不是證明。',
    cover: 'Python 抽查了 100 萬個；第 1,000,001 個沒有檢查',
  },
  {
    id: 'all', tab: '3 證明全部', title: '第 3 層：證明全部',
    q: '加上這個對所有 n 的 `theorem` 之後，Lean 的輸出還是只有 `6` 和 `200`，一行都沒多。這代表什麼？',
    options: [
      { t: 'Lean 只檢查了前幾個 n' },
      { t: 'Lean 跳過了這一段，沒有檢查' },
      { t: '檢查器接受了這個證明：對所有自然數 n 都成立', ok: true },
    ],
    why: '在 Lean 裡，**沒有錯誤就是通過**。這個 `theorem` 說的是「對所有 n」，檢查器收下了，就是對無限多個 n 一次說完。為什麼這一串等式就算證明？往下看逐步拆解。',
    py: null,
    pyNote: 'Python 沒有對應的寫法。`range` 可以改成十億，還是有限個；「對所有 n」不是一個跑得完的迴圈。',
    lean: { lines: [10, 15], match: /head -n 15 Intro\.lean/ },
    take: '這一段對無限多個 n 一次說完，而且被檢查器確認了。這是 Python 做不到的。',
    cover: 'theorem：所有 n（無限多個），被檢查器確認',
  },
];

const PY_KW = /\b(def|return|print|assert|all|for|in|range)\b/g;
const LEAN_KW = /(#eval|#print|\b(?:def|theorem|example|by|calc|rfl|rw|unfold|omega|decide|sorry)\b)/g;

export async function mount(el, ctx) {
  const { h, svg, inlineMd, escapeHtml, findStep, termFromStep, choiceGroup, note, outputLines } = ctx.lib;
  ctx.css(CSS);

  const [runs, pyText, leanText] = await Promise.all([
    ctx.loadRuns(['python', 'lean', 'proof-steps']),
    fetchText(ctx, './assets/intro.py'),
    fetchText(ctx, './assets/Intro.lean'),
  ]);
  if (!runs.python || !runs.lean || !runs['proof-steps']) throw new Error('讀不到實跑紀錄 runs/python.json、runs/lean.json、runs/proof-steps.json');
  const src = { py: pyText.replace(/\r\n?/g, '\n').split('\n'), lean: leanText.replace(/\r\n?/g, '\n').split('\n') };
  const step = (run, re) => {
    const hit = findStep(run, re);
    if (!hit) throw new Error(`實跑紀錄裡找不到指令 ${re}`);
    return hit.step;
  };
  const steps = {};
  for (const L of LAYERS) {
    steps[L.id] = { py: L.py ? step(runs.python, L.py.match) : null, lean: step(runs.lean, L.lean.match) };
  }
  const proofStep = (re) => step(runs['proof-steps'], re);
  for (const S of WHY) if (S.run) S.step = proofStep(S.run);
  for (const C of CUTS) {
    C.step = proofStep(C.run);
    if (C.line) {
      C.text = outputLines(C.step.output)[0] ?? '';
      if (!C.text.trim() || C.text === src.lean[C.line - 1]) throw new Error(`實跑紀錄裡「${C.label}」的第一行不是改過的程式碼`);
    }
  }
  const pyVer = runs.python.env?.tools?.python || '3.12';
  const leanVer = runs.lean.env?.tools?.lean || '4.33.1';

  const ids = LAYERS.map((L) => L.id);
  const store = ctx.persist('v1', {
    default: { cur: 'one', picks: {} },
    validate: (v) => v && ids.includes(v.cur) && v.picks && typeof v.picks === 'object',
    version: 1,
  });
  let { cur, picks } = store.get();
  picks = { ...picks };
  const save = () => store.set({ cur, picks });

  // ---- 版面
  const score = h('div', { class: 'ly-score', 'aria-live': 'polite' });
  const tabs = choiceGroup(LAYERS.map((L) => ({ id: L.id, label: L.tab })), {
    label: '選擇第幾層', value: cur, variant: 'seg',
    onChange: (id) => { if (id) { cur = id; save(); render(); } },
  });
  const coverSvg = svg('svg', { viewBox: '0 0 360 64', role: 'img' });
  const coverCap = h('p', {});
  const cover = h('figure', { class: 'ly-cover', style: { margin: 0 } }, coverSvg, coverCap);
  const ask = h('div', { class: 'ly-ask' });
  const panes = h('div', { class: 'ly-panes' });
  const take = h('p', { class: 'ly-take' });
  const nav = h('div', { class: 'ly-nav' });
  const sum = h('div', {});
  const srcNote = h('p', { class: 'ly-src' },
    `輸出來自本課沙盒實跑：Python ${pyVer}（python:3.12-slim）、Lean ${leanVer}（ubuntu:24.04，只有 Lean 核心，沒有 Mathlib）。`);
  const why = h('section', { class: 'ly-why', 'aria-label': '為什麼這一串等式就是證明', hidden: true });
  el.append(h('div', { class: 'ly' }, h('div', { class: 'ly-top' }, tabs.el, score), cover, ask, panes, take, why, nav, sum, srcNote));

  // ---- 程式碼區塊（行號與原檔一致）
  // opts：cur（標亮的行，一個行號或陣列；之後的行變淡）、swap（{line, text}：換掉的那一行）、skip（是否顯示「前面的層」那一行）
  function codeBlock(lang, [a, b], { cur = null, swap = null, skip = true } = {}) {
    const lines = src[lang];
    const box = h('div', { class: 'ly-code', role: 'group', 'aria-label': `${lang === 'py' ? 'intro.py' : 'Intro.lean'} 第 ${a}–${b} 行` });
    const out = [];
    if (a > 1 && skip) out.push(`<div class="ly-row"><span class="ly-ln"></span><span class="ly-skip">${lang === 'py' ? '#' : '--'} 第 1–${a - 1} 行就是前面的層</span></div>`);
    const curs = cur == null ? null : [].concat(cur);
    for (let i = a; i <= b; i++) {
      const cls = ['ly-row'];
      const isCur = !!curs && curs.includes(i);
      const isSwap = !!swap && swap.line === i;
      if (isCur) cls.push('is-cur');
      if (curs && i > Math.max(...curs)) cls.push('is-later');
      if (isSwap) cls.push('is-swap');
      const tail = isSwap ? '<span class="ly-dropnote">　← 改成這樣</span>' : '';
      const sr = isCur ? '<span class="ac-sr-only">（目前這一步）</span>' : (isSwap ? '<span class="ac-sr-only">（這一行被改過）</span>' : '');
      const text = isSwap ? swap.text : (lines[i - 1] ?? '');
      out.push(`<div class="${cls.join(' ')}"><span class="ly-ln">${i}</span><span>${sr}<span class="ly-codetxt">${hl(text, lang) || ' '}</span>${tail}</span></div>`);
    }
    box.innerHTML = out.join('');
    return box;
  }
  function hl(line, lang) {
    const ci = lang === 'py' ? pyCommentAt(line) : line.indexOf('--');
    const code = ci >= 0 ? line.slice(0, ci) : line;
    const cmt = ci >= 0 ? line.slice(ci) : '';
    const kw = lang === 'py' ? PY_KW : LEAN_KW;
    const body = escapeHtml(code).replace(kw, '<span class="ly-kw">$1</span>');
    return body + (cmt ? `<span class="ly-cm">${escapeHtml(cmt)}</span>` : '');
  }

  // ---- 檢查涵蓋範圍（示意，不按比例）
  const X0 = 24; const X3 = 52; const X100 = 84; const XM = 250; const XEND = 338;
  function drawCover(L) {
    const kids = [
      svg('line', { x1: X0, y1: 30, x2: XEND, y2: 30, class: 'ly-axis' }),
      svg('path', { d: `M${XEND - 1} 24 L${XEND + 9} 30 L${XEND - 1} 36 Z`, fill: 'var(--ac-fg-subtle)' }),
    ];
    for (const [x, t] of [[X0, '0'], [X3, '3'], [X100, '100'], [XM, '100 萬']]) {
      kids.push(svg('line', { x1: x, y1: 25, x2: x, y2: 35, class: 'ly-tick' }));
      kids.push(svg('text', { x, y: 54, 'text-anchor': 'middle', class: 'ly-tl' }, t));
    }
    kids.push(svg('text', { x: XEND + 2, y: 54, 'text-anchor': 'middle', class: 'ly-tl' }, '…∞'));
    if (L.id === 'one') {
      kids.push(svg('circle', { cx: X3, cy: 30, r: 6, class: 'ly-dot' }), svg('circle', { cx: X100, cy: 30, r: 6, class: 'ly-dot' }));
    } else if (L.id === 'many') {
      kids.push(svg('rect', { x: X0, y: 24, width: XM - X0, height: 12, rx: 3, class: 'ly-bar' }));
      kids.push(svg('circle', { cx: XM + 16, cy: 14, r: 9, class: 'ly-q-c' }), svg('text', { x: XM + 16, y: 18.5, 'text-anchor': 'middle', class: 'ly-q-t' }, '?'));
    } else {
      kids.push(svg('rect', { x: X0, y: 24, width: XEND - X0, height: 12, rx: 3, class: 'ly-bar is-all' }));
    }
    coverSvg.replaceChildren(...kids);
    coverSvg.setAttribute('aria-label', `檢查涵蓋的範圍：${L.cover}`);
    coverCap.textContent = `檢查涵蓋的範圍：${L.cover}（示意，不按比例）`;
  }

  // ---- 一層
  function render() {
    const L = LAYERS.find((x) => x.id === cur) || LAYERS[0];
    const idx = LAYERS.indexOf(L);
    const pick = picks[L.id];
    const answered = pick != null;
    tabs.set(L.id);
    tabs.setItems(LAYERS.map((x) => ({ id: x.id, label: x.tab, badge: picks[x.id] != null ? (x.options[picks[x.id]]?.ok ? '✓' : '✗') : null })));
    tabs.set(L.id);
    const done = LAYERS.filter((x) => picks[x.id] != null);
    const right = done.filter((x) => x.options[picks[x.id]]?.ok).length;
    score.innerHTML = `猜對 <strong>${right}</strong>／${LAYERS.length} 層`;
    drawCover(L);

    // 問題
    const fb = note({ tone: 'info' });
    fb.hidden = true;
    const opts = h('div', { class: 'ly-opts', role: 'group', 'aria-label': '你的預測' }, L.options.map((o, i) => {
      const b = h('button', { type: 'button', class: 'ac-btn', disabled: answered }, h('span', { html: inlineMd(o.t) }));
      if (answered && (o.ok || i === pick)) b.dataset.mark = o.ok ? 'ok' : 'bad';
      b.addEventListener('click', () => {
        if (picks[L.id] != null) return;
        picks[L.id] = i;
        save();
        render();
        ask.querySelector('.ac-wnote')?.focus?.();
      });
      return b;
    }));
    if (answered) {
      const ok = !!L.options[pick]?.ok;
      fb.say(`${ok ? '<strong>猜對了。</strong>' : '<strong>不對。</strong>'}${inlineMd(L.why)}`, ok ? 'ok' : 'bad');
      fb.tabIndex = -1;
    }
    ask.replaceChildren(h('h4', {}, L.title), h('p', { html: `先猜：${inlineMd(L.q)}` }), opts, fb);

    // 左右並排
    const wait = () => h('p', { class: 'ly-wait' }, '先回答上面的問題，再看真實輸出。');
    const pyPane = h('section', { class: 'ly-pane', 'aria-label': 'Python' },
      h('div', { class: 'ly-pane-h' }, h('strong', {}, 'Python'), h('span', { class: 'ly-ver' }, `intro.py · Python ${pyVer}`)));
    if (L.py) {
      pyPane.append(codeBlock('py', L.py.lines), h('p', { class: 'ly-lab' }, '實跑輸出'));
      pyPane.append(answered ? termFromStep(steps[L.id].py, { prompt: '$', showDuration: !!L.py.duration }) : wait());
    } else {
      pyPane.append(h('p', { class: 'ly-none', html: answered ? `<strong>寫不出來。</strong>${inlineMd(L.pyNote)}` : '（這一層 Python 寫得出來嗎？回答上面的問題後揭曉。）' }));
    }
    const leanPane = h('section', { class: 'ly-pane', 'aria-label': 'Lean' },
      h('div', { class: 'ly-pane-h' }, h('strong', {}, 'Lean'), h('span', { class: 'ly-ver' }, `Intro.lean · Lean ${leanVer}`)),
      codeBlock('lean', L.lean.lines), h('p', { class: 'ly-lab' }, '實跑輸出'));
    leanPane.append(answered ? termFromStep(steps[L.id].lean, { prompt: '$' }) : wait());
    if (answered && L.leanNote) leanPane.append(h('p', { class: 'ly-pane-note', html: inlineMd(L.leanNote) }));
    panes.classList.toggle('is-lean-wide', L.id === 'all');
    panes.replaceChildren(pyPane, leanPane);

    take.textContent = answered ? L.take : '';
    take.hidden = !answered;
    const showWhy = L.id === 'all' && answered;
    if (!showWhy) player.pause();
    why.hidden = !showWhy;

    const next = LAYERS[idx + 1];
    const btns = [];
    if (answered && next) {
      btns.push(h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => { cur = next.id; save(); render(); el.querySelector('.ly-ask h4')?.scrollIntoView?.({ block: 'nearest' }); } }, `下一層：${next.tab.slice(2)} →`));
    }
    if (done.length) {
      btns.push(h('button', { type: 'button', class: 'ac-btn', onclick: () => { picks = {}; cur = 'one'; store.reset(); whyStore.reset(); wst = whyStore.get(); player.reset(); cutPick.set(wst.cut, { silent: true }); drawCut(); render(); } }, '重來'));
    }
    nav.replaceChildren(...btns);

    sum.replaceChildren(done.length === LAYERS.length ? summary() : '');
  }

  function summary() {
    const y = (t) => `<span class="ly-y">✓</span> ${escapeHtml(t)}`;
    const n = (t) => `<span class="ly-n">✗</span> ${escapeHtml(t)}`;
    const rows = [
      ['算一個', y('印出 6、200'), y('#eval 印出 6、200')],
      ['抽查很多個', y('一百萬個都對（還是抽查）'), y('example 只驗一個例子（和 assert 一樣）')],
      ['證明全部', n('寫不出來，只能抽查'), y('theorem 對所有 n 成立，檢查器接受')],
    ];
    return h('div', { class: 'ly-sum' }, h('table', {},
      h('caption', { class: 'ac-sr-only' }, '三層比較總表'),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, '這一層'), h('th', { scope: 'col' }, 'Python'), h('th', { scope: 'col' }, 'Lean'))),
      h('tbody', {}, rows.map(([a, b, c]) => h('tr', {}, h('th', { scope: 'row' }, a), h('td', { html: b }), h('td', { html: c }))))));
  }

  // ---- 第 3 層：為什麼這三行就是證明？
  const whyStore = ctx.persist('why', {
    default: { guess: null, cut: 'full', cutPicks: {} },
    validate: (v) => v && CUTS.some((c) => c.id === v.cut) && v.cutPicks && typeof v.cutPicks === 'object',
    version: 3,
  });
  let wst = whyStore.get();
  const wsave = () => whyStore.set(wst);

  // 終端機輸出：把要讀的那幾段標亮
  function termHl(stepObj, re) {
    const t = termFromStep(stepObj, { prompt: '$' });
    const pre = t.querySelector('pre');
    if (pre && re) pre.innerHTML = pre.innerHTML.replace(re, (m) => `<mark class="ly-hl">${m}</mark>`);
    return t;
  }

  const card = h('div', { class: 'ly-wcard' });
  why.append(
    h('h4', {}, '為什麼這一串等式就是證明？'),
    h('p', { html: inlineMd('關鍵在 `n`：它是一個**字母**，代表「隨便哪一個自然數」。證明寫成一串等式，從 `double n` 一路換到 `2 * n`；每一個等號都附上理由，而且每個理由都對任何數成立。這和國中代數寫證明是同一件事，差別是 Lean 每一個等號都由檢查器核對。按「下一步」一步一步看。') }),
  );
  const player = ctx.stepper({ count: WHY.length, render: (i) => drawWhy(i), keys: why, interval: 7000 });
  why.append(player.el, card);

  function drawWhy(i) {
    const S = WHY[i];
    const kids = [h('h5', {}, h('span', {}, i < WHY.length - 1 ? `第 ${i + 1} 步　` : '結論　'), S.title)];
    const leanCol = h('div', { class: 'ly-wcol' }, h('h6', {}, 'Lean 寫的（Intro.lean 第 11–15 行）'), codeBlock('lean', [11, 15], { cur: S.line, skip: false }));
    const alg = [];
    WHY.slice(0, i + 1).forEach((x, k) => {
        x.alg.forEach((t) => alg.push({ t, cur: k === i }));
    });
    const algCol = h('div', { class: 'ly-wcol' }, h('h6', {}, '國中代數會這樣寫'),
      h('div', { class: 'ly-alg' }, alg.map((a) => h('div', { class: `ly-alg-row${a.t === '證畢。' ? ' is-qed' : (a.cur ? ' is-cur' : '')}` }, a.t))));
    kids.push(h('div', { class: 'ly-wcols' }, leanCol, algCol), h('p', { html: inlineMd(S.plain) }));
    if (S.ask) kids.push(askBox(S.ask));
    if (S.step) {
      kids.push(h('div', { class: 'ly-goal' },
        h('p', { class: 'ly-lab' }, S.runLab), termHl(S.step, S.hl), h('p', { class: 'ly-wread', html: inlineMd(S.read) })));
    }
    if (!S.line) {
      kids.push(h('div', { class: 'ly-vs' },
        h('div', {}, h('strong', {}, '抽查（第 2 層）'), h('ul', {},
          h('li', {}, '代入 3：對'), h('li', {}, '代入 100：對'), h('li', {}, '……一百萬個都對'), h('li', {}, '永遠還有下一個 n 沒有代'))),
        h('div', { class: 'is-proof' }, h('strong', {}, '證明（第 3 層）'), h('ul', {},
          h('li', {}, '對字母 n 推理一次'), h('li', {}, '每一步的根據都不挑數字'), h('li', {}, '所以每一個 n 都對，一個都不漏')))));
      kids.push(h('p', { html: inlineMd(S.after) }));
    }
    card.replaceChildren(...kids);
  }

  function askBox(A) {
    const box = h('div', { class: 'ly-ask' });
    const fb = note({ tone: 'info' });
    fb.hidden = true;
    const answered = wst.guess != null;
    const opts = h('div', { class: 'ly-opts', role: 'group', 'aria-label': '你的預測' }, A.options.map((o, k) => {
      const b = h('button', { type: 'button', class: 'ac-btn', disabled: answered }, h('span', { html: inlineMd(o.t) }));
      if (answered && (o.ok || k === wst.guess)) b.dataset.mark = o.ok ? 'ok' : 'bad';
      b.addEventListener('click', () => { if (wst.guess != null) return; wst.guess = k; wsave(); drawWhy(player.index); card.querySelector('.ly-ask .ac-wnote')?.focus?.(); });
      return b;
    }));
    if (answered) {
      const ok = !!A.options[wst.guess]?.ok;
      fb.say(`${ok ? '<strong>猜對了。</strong>' : '<strong>不是這樣。</strong>'}${inlineMd(A.why)}`, ok ? 'ok' : 'bad');
      fb.tabIndex = -1;
    }
    box.append(h('p', { html: inlineMd(A.q) }), opts, fb);
    return box;
  }

  // ---- 拿掉一行試試
  const cutBody = h('div', { class: 'ly-wcard' });
  const cutPick = choiceGroup(CUTS.map((c) => ({ id: c.id, label: c.label })), {
    label: '選擇要交給 Lean 的版本', value: wst.cut,
    onChange: (id) => { if (id) { wst.cut = id; wsave(); drawCut(); } },
  });
  why.append(h('div', { class: 'ly-cut' },
    h('h4', {}, '換掉一個理由試試：檢查器每一個等號都在看'),
    h('p', {}, '選一個版本，先猜 Lean 收不收，再看沙盒裡真的交給 Lean 的結果。'),
    cutPick.el, cutBody));

  function drawCut() {
    const C = CUTS.find((c) => c.id === wst.cut) || CUTS[0];
    const pick = wst.cutPicks[C.id];
    const answered = pick != null;
    cutPick.setItems(CUTS.map((c) => ({ id: c.id, label: c.label, badge: wst.cutPicks[c.id] != null ? ((wst.cutPicks[c.id] === 'yes') === c.accept ? '✓' : '✗') : null })));
    cutPick.set(C.id, { silent: true });
    const q = h('div', { class: 'ly-cutq', role: 'group', 'aria-label': '你的預測' }, h('p', {}, '這樣交給 Lean，檢查器收不收？'),
      [['yes', '收'], ['no', '不收']].map(([v, t]) => {
        const b = h('button', { type: 'button', class: 'ac-btn', disabled: answered }, t);
        if (answered && (v === pick || (v === 'yes') === C.accept)) b.dataset.mark = (v === 'yes') === C.accept ? 'ok' : 'bad';
        b.addEventListener('click', () => { if (wst.cutPicks[C.id] != null) return; wst.cutPicks = { ...wst.cutPicks, [C.id]: v }; wsave(); drawCut(); cutBody.querySelector('.ac-wnote')?.focus?.(); });
        return b;
      }));
    const kids = [codeBlock('lean', [11, 15], { swap: C.line ? { line: C.line, text: C.text } : null, skip: false }), q];
    if (answered) {
      const ok = (pick === 'yes') === C.accept;
      const fb = note({ tone: ok ? 'ok' : 'bad' });
      fb.say(`${ok ? '<strong>猜對了。</strong>' : '<strong>猜錯了。</strong>'}${inlineMd(C.why)}`, ok ? 'ok' : 'bad');
      fb.tabIndex = -1;
      kids.push(fb, h('p', { class: 'ly-lab' }, '沙盒實跑輸出'), termHl(C.step, C.hl));
    } else {
      kids.push(h('p', { class: 'ly-wait' }, '先猜收不收，再看真實輸出。'));
    }
    cutBody.replaceChildren(...kids);
  }
  drawCut();

  render();
}

async function fetchText(ctx, path) {
  const res = await fetch(ctx.asset(path), { signal: ctx.signal });
  if (!res.ok) throw new Error(`讀不到 ${path}（HTTP ${res.status}）`);
  return res.text();
}

/** Python 一行裡 # 註解開始的位置（略過字串裡的 #）；沒有回傳 -1 */
function pyCommentAt(line) {
  let q = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; }
    else if (c === '"' || c === "'") q = c;
    else if (c === '#') return i;
  }
  return -1;
}
