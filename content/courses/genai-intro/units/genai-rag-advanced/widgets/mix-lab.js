// 題目比例試算：加不加混合搜尋，要看你的題目裡各型有幾題。
// 讀者先猜「型號題是換句話說題的 2 倍時，加混合搜尋會讓第一名就對變多還是變少」，
// 再自己調三型題目的題數，純向量與混合搜尋的第一名就對題數、結論（加／不加）跟著變；
// 調到結論翻轉、兩邊打平時，說明看到了什麼、代表什麼。
// 只用本單元課文的考卷數字（第 01、03 節）：型號題 15 題（純向量對 13、混合對 15）、
// 換句話說題 10 題（純向量對 9、混合對 5）、全部 41 題（純向量 35、混合 33）；
// 步驟題＋單點題 16 題兩邊都對 13（35−13−9＝33−15−5＝13）。
// 「分數沒變好的招式就別留」出自第 05 節，所以打平也算「不加」。畫面上說明這是簡化的示意。

const MAX = 60;
const DEFAULT = { guess: null, m: 20, p: 10, o: 20, done: {} };
const PRESET = { m: 15, p: 10, o: 16 };

// 每一型的答對比例：[純向量, 混合]
const RATE = {
  m: [13 / 15, 15 / 15],
  p: [9 / 10, 5 / 10],
  o: [13 / 16, 13 / 16],
};

const NAMES = { m: '型號／故障碼題', p: '換句話說題', o: '步驟題和單點題' };

const MISSIONS = [
  { id: 'm', text: '其他都不動，只改型號題的題數，讓結論（加或不加）翻轉' },
  { id: 'p', text: '其他都不動，只改換句話說題的題數，讓結論翻轉' },
  { id: 'tie', text: '型號題和換句話說題都不是 0 題，調出兩邊一樣多的組合' },
  { id: 'o', text: '只改步驟題和單點題的題數，看兩邊的差距會不會跟著變' },
];

const CSS = `
.grx { display: grid; gap: .85rem; }
.grx-guess { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.grx-guess p { margin: 0; line-height: 1.65; }
.grx-guess-btns { display: flex; flex-wrap: wrap; gap: .5rem; }
.grx-guess-btns .ac-btn { min-height: 44px; min-width: 8rem; justify-content: center; }
.grx-guess-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); font-weight: 700; }
.grx-guess-btns .ac-btn:disabled { cursor: default; }
.grx-tool { display: grid; gap: .85rem; }
.grx-tool[hidden] { display: none; }
.grx-ctl { display: grid; gap: .8rem; }
.grx-row { display: grid; gap: .3rem; }
.grx-lab { margin: 0; font-size: .9rem; font-weight: 700; color: var(--ac-fg); }
.grx-lab output { font-weight: 400; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.grx-live { margin: 0; font-size: .88rem; line-height: 1.6; color: var(--ac-fg-muted); }
.grx-slide { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: .45rem; align-items: center; }
.grx-slide input { width: 100%; min-height: 44px; accent-color: var(--ac-accent); }
.grx-slide .ac-btn { min-width: 44px; min-height: 44px; justify-content: center; }
.grx-preset { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
.grx-preset .ac-btn { min-height: 44px; }
.grx-res { display: grid; gap: .65rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.grx-h { margin: 0; font-size: .9rem; font-weight: 700; }
.grx-bars { display: grid; gap: .45rem; }
.grx-bar { display: grid; gap: .15rem; }
.grx-bar-top { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .3rem; font-size: .88rem; }
.grx-bar-top span:last-child { font-variant-numeric: tabular-nums; color: var(--ac-fg-muted); }
.grx-track { height: 14px; border-radius: 7px; background: var(--ac-surface-2); border: 1px solid var(--ac-border); overflow: hidden; }
.grx-fill { height: 100%; background: var(--ac-cat-1); }
.grx-bar.is-hyb .grx-fill { background: var(--ac-cat-2); }
.grx-verdict { margin: 0; padding: .55rem .75rem; border-left: 4px solid var(--ac-ok); background: var(--ac-ok-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.65; }
.grx-verdict.is-tie { border-left-color: var(--ac-warn); background: var(--ac-warn-soft); }
.grx-verdict.is-no { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.grx-verdict.is-empty { border-left-color: var(--ac-border-strong); background: var(--ac-surface); }
.grx-verdict strong { display: block; }
.grx-fine { margin: 0; font-size: .82rem; line-height: 1.6; color: var(--ac-fg-muted); }
.grx-flash { margin: 0; padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); line-height: 1.65; }
.grx-flash[hidden] { display: none; }
.grx-tw { overflow-x: auto; }
.grx-tbl { width: 100%; border-collapse: collapse; font-size: .85rem; }
.grx-tbl th, .grx-tbl td { padding: .3rem .4rem; border-bottom: 1px solid var(--ac-border); text-align: right; font-variant-numeric: tabular-nums; }
.grx-tbl th:first-child, .grx-tbl td:first-child { text-align: left; }
.grx-tbl tr:last-child td { font-weight: 700; border-bottom: 0; }
.grx-ms { display: grid; gap: .45rem; }
.grx-ms-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.grx-ms-head p { margin: 0; font-weight: 700; }
.grx-ms-head .ac-btn { min-height: 44px; }
.grx-ms ol { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.grx-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); line-height: 1.6; }
.grx-ms li.is-done { border-color: var(--ac-ok); }
.grx-ms li .grx-st { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.grx-ms li.is-done .grx-st { color: var(--ac-ok); }
.grx-ms li p { margin: .3rem 0 0; font-size: .92rem; }
.grx-ask { display: grid; gap: .4rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.grx-ask:not([open]) { gap: 0; }
.grx-ask summary { min-height: 44px; display: flex; align-items: center; font-weight: 700; cursor: pointer; line-height: 1.5; }
.grx-ask-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.grx-ask-head .ac-copy { min-width: 44px; min-height: 44px; }
.grx-ask-head p { margin: 0; font-size: .85rem; color: var(--ac-fg-muted); }
.grx-ask blockquote { margin: 0; padding: .5rem .7rem; border-left: 3px solid var(--ac-accent); background: var(--ac-bg); line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; }
`;

const near = (x) => Math.abs(x - Math.round(x)) < 1e-9;
const r1 = (x) => (near(x) ? String(Math.round(x)) : (Math.round(x * 10) / 10).toFixed(1));
// 「對 13 題」或「約對 17.3 題」
const got = (x) => (near(x) ? `對 ${r1(x)} 題` : `約對 ${r1(x)} 題`);
// 接在中文後面用，前面自帶空白：「多對 4 題」「多對約 2.7 題」
const amt = (x) => (near(x) ? ` ${r1(x)} 題` : `約 ${r1(x)} 題`);

function calc(st) {
  const total = st.m + st.p + st.o;
  const vec = st.m * RATE.m[0] + st.p * RATE.p[0] + st.o * RATE.o[0];
  const hyb = st.m * RATE.m[1] + st.p * RATE.p[1] + st.o * RATE.o[1];
  const gain = st.m * (RATE.m[1] - RATE.m[0]); // 型號題混合多對的
  const loss = st.p * (RATE.p[0] - RATE.p[1]); // 換句話說題混合少對的
  const sign = Math.sign(st.m - 3 * st.p); // 差距 = (2m − 6p)／15，用整數判斷，避免浮點誤差
  let verdict;
  if (total === 0) verdict = 'empty';
  else if (st.m === 0 && st.p === 0) verdict = 'none';
  else if (sign > 0) verdict = 'better';
  else if (sign < 0) verdict = 'worse';
  else verdict = 'tie';
  return { ...st, total, vec, hyb, gain, loss, diff: hyb - vec, verdict, keep: verdict === 'better' };
}

const VNAME = {
  better: '加（第一名就對變多）',
  worse: '不加（第一名就對變少）',
  tie: '不加（兩邊一樣多，沒有變好）',
  none: '不加（兩邊一樣多，沒有變好）',
  empty: '還沒有題目',
};

function gapText(c) {
  if (near(c.diff) && Math.round(c.diff) === 0) return '兩邊一樣多';
  return `混合${c.diff > 0 ? '多' : '少'}${amt(Math.abs(c.diff))}`;
}

export function mount(el, ctx) {
  const { h, copyButton } = ctx.lib;
  ctx.css(CSS);

  const inRange = (n) => Number.isInteger(n) && n >= 0 && n <= MAX;
  const store = ctx.persist('lab', {
    default: DEFAULT,
    version: 1,
    validate: (v) => v && typeof v === 'object'
      && inRange(v.m) && inRange(v.p) && inRange(v.o)
      && (v.guess === null || v.guess === 'more' || v.guess === 'less')
      && v.done && typeof v.done === 'object',
  });
  let s = { ...DEFAULT, ...store.get(), done: { ...store.get().done } };
  // 看過答案沒有：「全部重來」不清掉，之後再猜就標明是看過答案的重答
  let seen = ctx.state.get('seen', false) === true || s.guess != null;
  // 這一次的猜測是不是在看過答案之後
  let redo = ctx.state.get('redo', false) === true;
  const save = () => store.set({ ...s, done: { ...s.done } });

  // ---- 先猜 ----
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtns = h('div', { class: 'grx-guess-btns' });
  const guessOpts = [{ id: 'more', label: '比純向量多' }, { id: 'less', label: '比純向量少' }];
  if (Math.random() < 0.5) guessOpts.reverse();
  guessOpts.forEach((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', 'data-guess': g.id }, g.label);
    b.addEventListener('click', () => {
      if (s.guess != null) return;
      redo = seen;
      seen = true;
      ctx.state.set('seen', true);
      ctx.state.set('redo', redo);
      s = { ...DEFAULT, done: {}, guess: g.id };
      flash.hidden = true;
      save();
      renderAll();
      tool.querySelector('input')?.focus();
    });
    guessBtns.append(b);
  });
  const guessBox = h('div', { class: 'grx-guess' },
    h('p', {}, h('strong', {}, '先猜一下：'),
      '第 03 節的考卷上，加了混合搜尋，型號題從 13/15 變成 15/15，換句話說題從 9/10 掉到 5/10，步驟題和單點題合起來不變。'
      + '假設你的使用者問的題目裡，型號題是換句話說題的 2 倍（型號題 20 題、換句話說題 10 題），每一型答對的比例都跟考卷一樣。'
      + '加了混合搜尋，第一名就對的題數會？'),
    guessBtns, guessMsg);

  // ---- 控制項 ----
  const flash = h('p', { class: 'grx-flash', hidden: true, 'aria-live': 'polite' });

  const change = (patch, key) => {
    const next = { ...s, ...patch };
    if (next.m === s.m && next.p === s.p && next.o === s.o) return;
    const before = calc(s);
    s = next;
    const after = calc(s);
    react(key, before, after);
    save();
    renderAll();
  };

  const sliders = {};
  const makeSlider = (key) => {
    const out = h('output', {});
    const input = h('input', { type: 'range', min: 0, max: MAX, step: 1, value: s[key], 'aria-label': `${NAMES[key]}的題數` });
    const minus = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `${NAMES[key]}少 1 題` }, '－');
    const plus = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `${NAMES[key]}多 1 題` }, '＋');
    const set = (n) => change({ [key]: Math.max(0, Math.min(MAX, n)) }, key);
    input.addEventListener('input', () => set(Number(input.value)));
    minus.addEventListener('click', () => set(s[key] - 1));
    plus.addEventListener('click', () => set(s[key] + 1));
    const live = h('p', { class: 'grx-live', 'aria-live': 'polite' });
    sliders[key] = { out, input, minus, plus, live };
    return h('div', { class: 'grx-row' },
      h('p', { class: 'grx-lab' }, `你的題目裡，${NAMES[key]}有幾題`, out),
      h('div', { class: 'grx-slide' }, minus, input, plus), live);
  };

  const presetBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '套用本課考卷的題數');
  presetBtn.addEventListener('click', () => change({ ...PRESET }, 'preset'));
  const presetLive = h('p', { class: 'grx-live', 'aria-live': 'polite' });

  const ctl = h('div', { class: 'grx-ctl' },
    makeSlider('m'), makeSlider('p'), makeSlider('o'),
    h('div', { class: 'grx-row' }, h('div', { class: 'grx-preset' }, presetBtn), presetLive));

  // ---- 結果 ----
  const mkBar = (label, cls) => {
    const val = h('span', {});
    const fill = h('div', { class: 'grx-fill' });
    const node = h('div', { class: `grx-bar ${cls}` },
      h('div', { class: 'grx-bar-top' }, h('span', {}, label), val),
      h('div', { class: 'grx-track', 'aria-hidden': 'true' }, fill));
    return { node, val, fill };
  };
  const barVec = mkBar('純向量', 'is-vec');
  const barHyb = mkBar('加混合搜尋', 'is-hyb');
  const verdict = h('p', { class: 'grx-verdict', 'aria-live': 'polite' });
  const tbody = h('tbody', {});
  const res = h('div', { class: 'grx-res' },
    h('p', { class: 'grx-h' }, '第一名就對（排第一的那句就是答案）的題數'),
    h('div', { class: 'grx-bars' }, barVec.node, barHyb.node),
    verdict,
    h('p', { class: 'grx-fine' },
      '這是簡化的示意，不是實測：假設你的每一型題目，答對的比例都跟本課 41 題考卷一樣'
      + '（型號題純向量 13/15、混合 15/15；換句話說題 9/10、5/10；步驟題和單點題合起來兩邊都是 13/16，由 35−13−9 與 33−15−5 算出）。'
      + '真的要知道，請照你自己的題目出一份考卷重考。'));

  const detail = h('div', { class: 'grx-tw' },
    h('table', { class: 'grx-tbl' },
      h('thead', {}, h('tr', {}, h('th', {}, '題型'), h('th', {}, '題數'), h('th', {}, '純向量對'), h('th', {}, '混合對'))),
      tbody));

  // ---- 任務 ----
  const msList = h('ol', {});
  const msCount = h('p', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  reset.addEventListener('click', () => {
    store.reset();
    s = { ...DEFAULT, done: {} };
    flash.hidden = true;
    renderAll();
    guessBtns.querySelector('button')?.focus();
  });
  const ms = h('div', { class: 'grx-ms' }, h('div', { class: 'grx-ms-head' }, msCount, reset), msList);

  // ---- 交代 ----
  const askText = () => [
    '我想知道替手冊問答加上混合搜尋（向量＋BM25）值不值得。',
    `1. 先出一份考卷，照我們使用者真實問題的比例：型號／故障碼題 ${s.m} 題、換句話說題 ${s.p} 題、步驟題和單點題 ${s.o} 題；每題標好答案在手冊的哪幾句。`,
    '2. 純向量、加混合搜尋各考一次，分題型列出「第一名就對」的題數，也列出哪幾題變好、哪幾題變差。',
    '3. 分數沒有變好，就不要加。',
  ].join('\n');
  const askMiss = h('p', {});
  const askQuote = h('blockquote', {});
  const ask = h('details', { class: 'grx-ask' },
    h('summary', {}, '可以直接貼給 AI 的交代（跟著上面的題數改）'),
    h('div', { class: 'grx-ask-head' }, askMiss, copyButton(askText, { label: '複製這段交代' })),
    askQuote);

  const tool = h('div', { class: 'grx-tool' }, ctl, res, flash, detail, ms, ask);
  el.append(h('div', { class: 'grx' }, guessBox, tool));

  // ---- 翻轉與任務 ----
  const RULE = '型號題每 1 題，混合大約多對 0.13 題（15 題多對 2 題）；換句話說題每 1 題，混合大約少對 0.4 題（10 題少對 4 題）。'
    + '所以型號題要超過換句話說題的 3 倍，混合搜尋才划算。你的題目偏哪一型，決定這一招值不值得；只有照你自己的題目出的考卷量得出來。';

  function insight(id, before, after) {
    if (id === 'm' || id === 'p') {
      return `${NAMES[id]}從 ${before[id]} 題調到 ${after[id]} 題，結論從「${VNAME[before.verdict]}」變成「${VNAME[after.verdict]}」。`
        + `（這一步之後：型號題 ${after.m} 題、換句話說題 ${after.p} 題。）${RULE}`;
    }
    if (id === 'tie') {
      return `型號題 ${after.m} 題正好是換句話說題 ${after.p} 題的 3 倍：混合在型號題多對的${amt(after.gain)}，`
        + `剛好等於在換句話說題少對的${amt(after.loss)}，兩邊一樣多。分數沒有變好，照第 05 節「分數沒變好的招式就別留」，先不加。`;
    }
    if (id === 'o') {
      const d = Math.abs(after.o - before.o) * RATE.o[0];
      return `步驟題和單點題從 ${before.o} 題調到 ${after.o} 題，兩邊的第一名就對都跟著${after.o > before.o ? '多' : '少'}了${amt(d)}，`
        + `差距沒變（${gapText(after)}）：混合搜尋不改變這兩型的結果，題數再多也不影響加不加。要看的是它會影響的型號題和換句話說題各有幾題。`;
    }
    return '';
  }

  function record(id, before, after) {
    if (s.done[id]) return null;
    const text = insight(id, before, after);
    s.done = { ...s.done, [id]: text };
    return { id, text };
  }

  function react(key, before, after) {
    const hits = [];
    const real = (c) => c.verdict !== 'empty';
    const flipped = real(before) && real(after) && before.keep !== after.keep;
    if ((key === 'm' || key === 'p') && flipped) {
      const r = record(key, before, after); if (r) hits.push(r);
    }
    if ((key === 'm' || key === 'p') && after.verdict === 'tie') {
      const r = record('tie', before, after); if (r) hits.push(r);
    }
    if (key === 'o') {
      const r = record('o', before, after); if (r) hits.push(r);
    }
    const kids = [];
    if (key === 'preset') {
      kids.push(h('strong', {}, '這是本課 41 題考卷的題數'), h('br'),
        `純向量${got(after.vec)}、混合${got(after.hyb)}，跟第 03 節的實測一樣（35 對 33）。考卷上型號題只有 15 題、換句話說題有 10 題，型號題不到換句話說題的 3 倍，所以混合搜尋總分比較低。`);
    }
    if (flipped) {
      if (kids.length) kids.push(h('br'));
      kids.push(h('strong', {}, `結論翻轉了：${VNAME[before.verdict]} → ${VNAME[after.verdict]}`));
    } else if (hits.length) {
      kids.push(h('strong', {}, '試出來了'));
    }
    hits.forEach((x) => {
      kids.push(h('br'), `（${MISSIONS.find((m) => m.id === x.id).text}）`, h('br'), x.text);
    });
    if (flipped && !hits.length && key !== 'preset') {
      kids.push(h('br'), (key === 'm' || key === 'p')
        ? `${NAMES[key]}從 ${before[key]} 題調到 ${after[key]} 題。${RULE}`
        : RULE);
    }
    if (!kids.length) { flash.hidden = true; return; }
    flash.hidden = false;
    flash.replaceChildren(...kids);
  }

  // ---- 畫面 ----
  // 控制項正下方那行後面接的整體結論（加／不加），手機上不用往下捲就看得到
  function overall(c) {
    if (c.verdict === 'better') return `整體：✓ 加，混合多對${amt(c.diff)}。`;
    if (c.verdict === 'worse') return `整體：✗ 先別加，混合少對${amt(-c.diff)}。`;
    if (c.verdict === 'tie' || c.verdict === 'none') return '整體：＝ 兩邊一樣多，分數沒有變好，先不加。';
    return '整體：還沒有題目，沒有東西可以比。';
  }

  function liveFor(key, c) {
    const n = c[key];
    if (key === 'm') {
      if (!n) return '型號題 0 題：這一型不影響結果。';
      return `型號題 ${n} 題：純向量${got(n * RATE.m[0])}，混合 ${n} 題全對，混合多${amt(c.gain)}。`;
    }
    if (key === 'p') {
      if (!n) return '換句話說題 0 題：這一型不影響結果。';
      return `換句話說題 ${n} 題：純向量${got(n * RATE.p[0])}，混合${got(n * RATE.p[1])}，混合少${amt(c.loss)}。`;
    }
    if (!n) return '步驟題和單點題 0 題。';
    return `步驟題和單點題 ${n} 題：兩邊都${got(n * RATE.o[0])}，沒有差別。`;
  }

  function renderAll() {
    const guessed = s.guess != null;
    tool.hidden = !guessed;
    guessBtns.querySelectorAll('button').forEach((b) => {
      b.disabled = guessed;
      b.setAttribute('aria-pressed', String(b.dataset.guess === s.guess));
    });
    if (guessed) {
      const head = redo
        ? `（看過答案之後的重答，不算數）答案是會比純向量少；你這次選的是「${s.guess === 'less' ? '比純向量少' : '比純向量多'}」。`
        : (s.guess === 'less' ? '猜對了：會比純向量少。' : '其實會比純向量少。');
      guessMsg.replaceChildren(
        h('strong', {}, head),
        ' 型號題 20 題，混合多對約 2.7 題；換句話說題 10 題，混合少對 4 題。一來一往，少了約 1.3 題：型號題是換句話說題的 2 倍還不夠。'
        + '下面的工具一開始就是這個情況（另外加了 20 題步驟題和單點題），換你自己調題數，看結論什麼時候翻轉。',
      );
    } else if (seen) {
      guessMsg.textContent = '你已經看過答案了，這次再選只是重來，不算猜對猜錯；選一個答案，下面會出現試算工具。';
    } else {
      guessMsg.textContent = '選一個答案，下面會出現試算工具。';
    }

    const c = calc(s);
    ['m', 'p', 'o'].forEach((key) => {
      const sl = sliders[key];
      sl.input.value = s[key];
      sl.input.setAttribute('aria-valuetext', `${s[key]} 題`);
      sl.out.textContent = `：${s[key]} 題`;
      sl.minus.disabled = s[key] <= 0;
      sl.plus.disabled = s[key] >= MAX;
      sl.live.replaceChildren(`${liveFor(key, c)} `, h('strong', {}, overall(c)));
    });
    const isPreset = s.m === PRESET.m && s.p === PRESET.p && s.o === PRESET.o;
    presetBtn.disabled = isPreset;
    presetLive.replaceChildren(isPreset
      ? '現在就是本課考卷的題數：型號題 15、換句話說題 10、步驟題和單點題 16，共 41 題。 '
      : '一鍵換成本課考卷的題數（型號題 15、換句話說題 10、步驟題和單點題 16），對一下第 03 節的 35 對 33。 ',
    h('strong', {}, overall(c)));

    const pct = (x) => (c.total ? Math.round((x / c.total) * 100) : 0);
    [[barVec, c.vec], [barHyb, c.hyb]].forEach(([b, v]) => {
      b.val.textContent = c.total ? `${got(v)}／${c.total} 題（${pct(v)}%）` : '—';
      b.fill.style.width = `${c.total ? (v / c.total) * 100 : 0}%`;
    });

    const cls = { better: '', worse: ' is-no', tie: ' is-tie', none: ' is-tie', empty: ' is-empty' }[c.verdict];
    verdict.className = `grx-verdict${cls}`;
    if (c.verdict === 'better') {
      verdict.replaceChildren(h('strong', {}, `✓ 加：混合多對${amt(c.diff)}`),
        `型號題 ${c.m} 題多對的${amt(c.gain)}，`
        + (c.p ? `比換句話說題 ${c.p} 題少對的${amt(c.loss)}多。` : '換句話說題 0 題，沒有少對的。')
        + '留下之前，還是照你自己的題目出考卷重考一次。');
    } else if (c.verdict === 'worse') {
      verdict.replaceChildren(h('strong', {}, `✗ 先別加：混合少對${amt(-c.diff)}`),
        c.m ? `型號題 ${c.m} 題多對的${amt(c.gain)}，抵不過換句話說題 ${c.p} 題少對的${amt(c.loss)}。`
          : `型號題 0 題，沒有多對的；換句話說題 ${c.p} 題少對${amt(c.loss)}。`);
    } else if (c.verdict === 'tie') {
      verdict.replaceChildren(h('strong', {}, '＝ 兩邊一樣多：分數沒有變好，先不加'),
        `型號題多對的${amt(c.gain)}，正好等於換句話說題少對的${amt(c.loss)}。第 05 節：分數沒變好的招式就別留。`);
    } else if (c.verdict === 'none') {
      verdict.replaceChildren(h('strong', {}, '＝ 兩邊一樣多：分數沒有變好，先不加'),
        '型號題和換句話說題都是 0 題：混合搜尋會影響的兩型都不在你的題目裡，兩邊當然一樣。');
    } else {
      verdict.replaceChildren(h('strong', {}, '還沒有題目'), '三型都是 0 題，沒有東西可以比。把任何一型調到 1 題以上。');
    }

    const row = (name, n, a, b) => h('tr', {}, h('td', {}, name), h('td', {}, String(n)), h('td', {}, r1(a)), h('td', {}, r1(b)));
    tbody.replaceChildren(
      row(NAMES.m, c.m, c.m * RATE.m[0], c.m * RATE.m[1]),
      row(NAMES.p, c.p, c.p * RATE.p[0], c.p * RATE.p[1]),
      row(NAMES.o, c.o, c.o * RATE.o[0], c.o * RATE.o[1]),
      row('合計', c.total, c.vec, c.hyb),
    );

    const doneN = MISSIONS.filter((m) => s.done[m.id]).length;
    msCount.textContent = `試出的情況：${doneN}／${MISSIONS.length}`;
    msList.replaceChildren(...MISSIONS.map((m) => {
      const dn = s.done[m.id];
      return h('li', { class: dn ? 'is-done' : '' },
        h('span', { class: 'grx-st' }, dn ? '✓ 做到了' : '○ 還沒'), m.text,
        dn ? h('p', {}, `你做到的那一步：${dn}`) : null);
    }));

    askMiss.textContent = (!s.m && !s.p)
      ? '照目前的題數，考卷裡沒有型號題和換句話說題：混合搜尋影響的是這兩型，這樣考不出差別。'
      : '按右邊的按鈕複製。';
    askQuote.textContent = askText();
  }

  renderAll();
}
