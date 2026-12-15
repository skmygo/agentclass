// 三層比較：同一個 double(n) = n + n，Python 與 Lean 各做到哪一層（算一個 → 抽查很多個 → 證明全部）。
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
@container (max-width: 600px) { .ly-panes { grid-template-columns: minmax(0, 1fr); } }
.ly-pane { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .55rem .6rem; display: grid; gap: .45rem; align-content: start; min-width: 0; }
.ly-pane-h { display: flex; align-items: baseline; justify-content: space-between; gap: .5rem; flex-wrap: wrap; }
.ly-pane-h strong { font-size: 1rem; }
.ly-ver { font: .78rem var(--ac-font-mono); color: var(--ac-fg-muted); }
.ly-code { margin: 0; padding: .45rem .55rem; border-radius: var(--ac-radius-sm); background: var(--ac-code-bg); color: var(--ac-code-fg); font: .84rem/1.55 var(--ac-font-mono); }
.ly-row { display: grid; grid-template-columns: 2.4ch minmax(0, 1fr); column-gap: .8ch; white-space: pre-wrap; overflow-wrap: anywhere; }
.ly-ln { text-align: right; color: var(--ac-fg-subtle); user-select: none; }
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
`;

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
    leanNote: 'Lean 這邊的 `example … := by decide` 也是檢查一個具體的例子，和 Python 的 `assert` 一樣。輸出沒有多任何一行，就是通過。但不管檢查幾個，都還是例子。',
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
    why: '在 Lean 裡，**沒有錯誤就是通過**。這個 `theorem` 說的是「對所有 n」，檢查器收下了，就是對無限多個 n 一次說完。',
    py: null,
    pyNote: 'Python 沒有對應的寫法。`range` 可以改成十億，還是有限個；「對所有 n」不是一個跑得完的迴圈。',
    lean: { lines: [10, 13], match: /head -n 13 Intro\.lean/ },
    take: '這一段對無限多個 n 一次說完，而且被檢查器確認了。這是 Python 做不到的。',
    cover: 'theorem：所有 n（無限多個），被檢查器確認',
  },
];

const PY_KW = /\b(def|return|print|assert|all|for|in|range)\b/g;
const LEAN_KW = /(#eval|#print|\b(?:def|theorem|example|by|unfold|omega|decide|sorry)\b)/g;

export async function mount(el, ctx) {
  const { h, svg, inlineMd, escapeHtml, findStep, termFromStep, choiceGroup, note } = ctx.lib;
  ctx.css(CSS);

  const [runs, pyText, leanText] = await Promise.all([
    ctx.loadRuns(['python', 'lean']),
    fetchText(ctx, './assets/intro.py'),
    fetchText(ctx, './assets/Intro.lean'),
  ]);
  if (!runs.python || !runs.lean) throw new Error('讀不到實跑紀錄 runs/python.json、runs/lean.json');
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
  el.append(h('div', { class: 'ly' }, h('div', { class: 'ly-top' }, tabs.el, score), cover, ask, panes, take, nav, sum, srcNote));

  // ---- 程式碼區塊（行號與原檔一致）
  function codeBlock(lang, [a, b]) {
    const lines = src[lang];
    const box = h('div', { class: 'ly-code', role: 'group', 'aria-label': `${lang === 'py' ? 'intro.py' : 'Intro.lean'} 第 ${a}–${b} 行` });
    const out = [];
    if (a > 1) out.push(`<div class="ly-row"><span class="ly-ln"></span><span class="ly-skip">${lang === 'py' ? '#' : '--'} 第 1–${a - 1} 行就是前面的層</span></div>`);
    for (let i = a; i <= b; i++) {
      out.push(`<div class="ly-row"><span class="ly-ln">${i}</span><span>${hl(lines[i - 1] ?? '', lang) || ' '}</span></div>`);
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
      const b = h('button', { type: 'button', class: 'ac-btn', html: inlineMd(o.t), disabled: answered });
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
    panes.replaceChildren(pyPane, leanPane);

    take.textContent = answered ? L.take : '';
    take.hidden = !answered;

    const next = LAYERS[idx + 1];
    const btns = [];
    if (answered && next) {
      btns.push(h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => { cur = next.id; save(); render(); el.querySelector('.ly-ask h4')?.scrollIntoView?.({ block: 'nearest' }); } }, `下一層：${next.tab.slice(2)} →`));
    }
    if (done.length) {
      btns.push(h('button', { type: 'button', class: 'ac-btn', onclick: () => { picks = {}; cur = 'one'; store.reset(); render(); } }, '重來'));
    }
    nav.replaceChildren(...btns);

    sum.replaceChildren(done.length === LAYERS.length ? summary() : '');
  }

  function summary() {
    const y = (t) => `<span class="ly-y">✓</span> ${escapeHtml(t)}`;
    const n = (t) => `<span class="ly-n">✗</span> ${escapeHtml(t)}`;
    const rows = [
      ['算一個', y('印出 6、200'), y('#eval 印出 6、200')],
      ['抽查很多個', y('一百萬個都對（還是抽查）'), y('example 檢查具體例子（還是例子）')],
      ['證明全部', n('寫不出來，只能抽查'), y('theorem 對所有 n 成立，檢查器接受')],
    ];
    return h('div', { class: 'ly-sum' }, h('table', {},
      h('caption', { class: 'ac-sr-only' }, '三層比較總表'),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, '這一層'), h('th', { scope: 'col' }, 'Python'), h('th', { scope: 'col' }, 'Lean'))),
      h('tbody', {}, rows.map(([a, b, c]) => h('tr', {}, h('th', { scope: 'row' }, a), h('td', { html: b }), h('td', { html: c }))))));
  }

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
