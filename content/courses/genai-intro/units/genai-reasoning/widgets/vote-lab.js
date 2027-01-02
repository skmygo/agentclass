// 開票模擬台：多數決什麼時候投得出正解？
// 讀者先猜「9 次裡答對 4 次、錯的 5 次全是同一個答案，投得出正解嗎」，
// 再自己調「9 次裡答對幾次」（拉桿＋／－）與「錯的答案怎麼分」（各錯各的／分成兩種／全擠在同一個），
// 票數長條與開票結果（投出正解／平手／投不出正解）跟著變；結果翻轉、調出平手、找到分界時說明看到了什麼。
// 只用本單元課文的規則與數字：第 03 節「抽 9 次」「對的答案只有一種，錯的各錯各的」、
// 實測 6/9（1786 拿 6 票，其他三個錯答案各 1 票）；第 05 節「單次答對率須過半投票才有用」。
// 開票只是數票（最多票的勝出、同票就是平手），畫面上寫明這是簡化的示意，不是實測，也沒有算運氣。

const N = 9;
const DEFAULT = { guess: null, c: 4, d: 'same', done: {} };
const START = { c: 4, d: 'same' };
const REAL = { c: 6, d: 'scatter' };

const DISTS = [
  { id: 'scatter', label: '各錯各的' },
  { id: 'two', label: '分成兩種' },
  { id: 'same', label: '全擠在同一個' },
];
const DNAME = { scatter: '各錯各的', two: '分成兩種答案', same: '全擠在同一個答案' };
const VNAME = { win: '投出正解', tie: '平手', lose: '投不出正解' };

const MISSIONS = [
  { id: 'c', text: '錯答案的分法不動，只拉答對次數，讓開票結果翻轉' },
  { id: 'd', text: '答對次數不動，只換錯答案的分法，讓開票結果翻轉' },
  { id: 'tie', text: '調出平手：正解和某個錯答案票數一樣多' },
  { id: 'safe', text: '錯的全擠在同一個答案時，找出最少要答對幾次才投得出正解' },
];

const CSS = `
.gvt { display: grid; gap: .85rem; }
.gvt-guess { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.gvt-guess p { margin: 0; line-height: 1.65; }
.gvt-guess-btns { display: flex; flex-wrap: wrap; gap: .5rem; }
.gvt-guess-btns .ac-btn { min-height: 44px; min-width: 8rem; justify-content: center; }
.gvt-guess-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); font-weight: 700; }
.gvt-guess-btns .ac-btn:disabled { cursor: default; }
.gvt-tool { display: grid; gap: .85rem; }
.gvt-tool[hidden] { display: none; }
.gvt-ctl { display: grid; gap: .8rem; }
.gvt-row { display: grid; gap: .3rem; }
.gvt-lab { margin: 0; font-size: .9rem; font-weight: 700; color: var(--ac-fg); }
.gvt-lab output { font-weight: 400; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.gvt-live { margin: 0; font-size: .88rem; line-height: 1.6; color: var(--ac-fg-muted); }
.gvt-live strong { color: var(--ac-fg); }
.gvt-slide { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: .45rem; align-items: center; }
.gvt-slide input { width: 100%; min-height: 44px; accent-color: var(--ac-accent); }
.gvt-slide .ac-btn { min-width: 44px; min-height: 44px; justify-content: center; }
.gvt .ac-choice__btn { min-height: 44px; }
.gvt-preset { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
.gvt-preset .ac-btn { min-height: 44px; }
.gvt-res { display: grid; gap: .65rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.gvt-h { margin: 0; font-size: .9rem; font-weight: 700; }
.gvt-bars { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.gvt-bar { display: grid; grid-template-columns: 6.2rem minmax(0, 1fr) 3.2rem; gap: .45rem; align-items: center; font-size: .88rem; }
.gvt-bar span:last-child { text-align: right; font-variant-numeric: tabular-nums; color: var(--ac-fg-muted); }
.gvt-track { height: 14px; border-radius: 7px; background: var(--ac-surface-2); border: 1px solid var(--ac-border); overflow: hidden; }
.gvt-fill { height: 100%; background: var(--ac-cat-5); }
.gvt-bar.is-right .gvt-fill { background: var(--ac-ok); }
.gvt-bar.is-right span:first-child { font-weight: 700; }
.gvt-bar.is-top span:last-child { color: var(--ac-fg); font-weight: 700; }
.gvt-verdict { margin: 0; padding: .55rem .75rem; border-left: 4px solid var(--ac-ok); background: var(--ac-ok-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.65; }
.gvt-verdict.is-tie { border-left-color: var(--ac-warn); background: var(--ac-warn-soft); }
.gvt-verdict.is-lose { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gvt-verdict strong { display: block; }
.gvt-fine { margin: 0; font-size: .82rem; line-height: 1.6; color: var(--ac-fg-muted); }
.gvt-flash { margin: 0; padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); line-height: 1.65; }
.gvt-flash[hidden] { display: none; }
.gvt-ms { display: grid; gap: .45rem; }
.gvt-ms-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.gvt-ms-head p { margin: 0; font-weight: 700; }
.gvt-ms-head .ac-btn { min-height: 44px; }
.gvt-ms ol { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.gvt-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); line-height: 1.6; }
.gvt-ms li.is-done { border-color: var(--ac-ok); }
.gvt-ms li .gvt-st { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.gvt-ms li.is-done .gvt-st { color: var(--ac-ok); }
.gvt-ms li p { margin: .3rem 0 0; font-size: .92rem; }
`;

// 一次開票：正解 c 票，錯的 9−c 票依分法分給幾個錯答案（盡量平均）。
function tally(c, d) {
  const w = N - c;
  let k = 0;
  if (w > 0) k = d === 'scatter' ? w : d === 'two' ? Math.min(2, w) : 1;
  const wrong = [];
  for (let i = 0; i < k; i += 1) wrong.push(Math.floor(w / k) + (i < w % k ? 1 : 0));
  const m = wrong.length ? wrong[0] : 0; // 由大到小，第一個最多
  let outcome;
  if (c > m) outcome = 'win';
  else if (c === m && c > 0) outcome = 'tie';
  else outcome = 'lose';
  const tieN = outcome === 'tie' ? wrong.filter((x) => x === c).length : 0;
  return { c, d, w, k, wrong, m, outcome, tieN };
}

// 某一種分法下，答對幾次會投出正解／平手／投不出正解（由 tally 逐一算出）。
function boundary(d) {
  const all = Array.from({ length: N + 1 }, (_, c) => tally(c, d));
  const winMin = all.find((t) => t.outcome === 'win')?.c;
  const ties = all.filter((t) => t.outcome === 'tie').map((t) => t.c);
  const loses = all.filter((t) => t.outcome === 'lose').map((t) => t.c);
  const parts = [`答對 ${winMin} 次以上投出正解`];
  if (ties.length) parts.push(`${ties.join('、')} 次平手`);
  if (loses.length) {
    const hi = Math.max(...loses);
    parts.push(hi === 0 ? '0 次投不出正解' : `${hi} 次以下投不出正解`);
  }
  return `錯的${DNAME[d]}時，${parts.join('，')}。`;
}

function distLine(t) {
  if (t.w === 0) return '9 次全對，沒有錯答案可以分，這一項不影響結果。';
  if (t.d === 'scatter') return t.w === 1 ? '只答錯 1 次：1 個錯答案，1 票。' : `錯的 ${t.w} 次答案都不一樣：${t.w} 個錯答案，各 1 票。`;
  if (t.d === 'two') {
    if (t.w === 1) return '只答錯 1 次，分不成兩種：1 個錯答案，1 票。';
    return `錯的 ${t.w} 次分成兩種答案：${t.wrong[0]} 票和 ${t.wrong[1]} 票。`;
  }
  return `錯的 ${t.w} 次全是同一個答案：它拿 ${t.w} 票。`;
}

function shortResult(t) {
  if (t.outcome === 'win') return `正解 ${t.c} 票${t.m ? `贏過最多的錯答案 ${t.m} 票` : '，沒有錯答案'}，投出正解。`;
  if (t.outcome === 'tie') return `正解 ${t.c} 票，和最多的錯答案同票，平手。`;
  if (t.c === 0) return '正解 0 票，投不出正解。';
  return `正解 ${t.c} 票，輸給最多的錯答案 ${t.m} 票，投不出正解。`;
}

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);

  const store = ctx.persist('lab', {
    default: DEFAULT,
    version: 1,
    validate: (v) => v && typeof v === 'object'
      && Number.isInteger(v.c) && v.c >= 0 && v.c <= N
      && DISTS.some((x) => x.id === v.d)
      && (v.guess === null || v.guess === 'win' || v.guess === 'lose')
      && v.done && typeof v.done === 'object',
  });
  let s = { ...DEFAULT, ...store.get(), done: { ...store.get().done } };
  const save = () => store.set({ ...s, done: { ...s.done } });

  // ---- 先猜 ----
  const startT = tally(START.c, START.d);
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtns = h('div', { class: 'gvt-guess-btns' });
  const guessOpts = [{ id: 'win', label: '投得出正解' }, { id: 'lose', label: '投不出正解' }];
  if (Math.random() < 0.5) guessOpts.reverse();
  guessOpts.forEach((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', 'data-guess': g.id }, g.label);
    b.addEventListener('click', () => {
      if (s.guess != null) return;
      s = { ...DEFAULT, ...START, done: {}, guess: g.id };
      flash.hidden = true;
      save();
      renderAll();
      slider.focus();
    });
    guessBtns.append(b);
  });
  const guessBox = h('div', { class: 'gvt-guess' },
    h('p', {}, h('strong', {}, '先猜一下：'),
      `同一題抽 ${N} 次，假設 ${N} 次裡答對 ${START.c} 次；錯的 ${N - START.c} 次，答案全都一樣（錯在同一個地方）。把這 ${N} 個答案拿去投票、取最多票的，投得出正解嗎？`),
    guessBtns, guessMsg);

  // ---- 控制項 ----
  const flash = h('p', { class: 'gvt-flash', hidden: true, 'aria-live': 'polite' });

  const change = (patch, key) => {
    const next = { ...s, ...patch };
    if (next.c === s.c && next.d === s.d) return;
    const before = tally(s.c, s.d);
    s = next;
    const after = tally(s.c, s.d);
    react(key, before, after);
    save();
    renderAll();
  };

  const cOut = h('output', {});
  const slider = h('input', { type: 'range', min: 0, max: N, step: 1, value: s.c, 'aria-label': `${N} 次裡答對幾次` });
  const minus = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': '答對少 1 次' }, '－');
  const plus = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': '答對多 1 次' }, '＋');
  const setC = (n) => change({ c: Math.max(0, Math.min(N, n)) }, 'c');
  slider.addEventListener('input', () => setC(Number(slider.value)));
  minus.addEventListener('click', () => setC(s.c - 1));
  plus.addEventListener('click', () => setC(s.c + 1));
  const cLive = h('p', { class: 'gvt-live', 'aria-live': 'polite' });

  const dGroup = ctx.lib.choiceGroup(DISTS, {
    label: '錯的答案怎麼分',
    value: s.d,
    onChange: (id) => { if (id) change({ d: id }, 'd'); },
  });
  const dLive = h('p', { class: 'gvt-live', 'aria-live': 'polite' });

  const realBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '換成第 03 節的實測');
  realBtn.addEventListener('click', () => change({ ...REAL }, 'preset'));
  const realLive = h('p', { class: 'gvt-live' });

  const ctl = h('div', { class: 'gvt-ctl' },
    h('div', { class: 'gvt-row' },
      h('p', { class: 'gvt-lab' }, `${N} 次裡答對幾次`, cOut),
      h('div', { class: 'gvt-slide' }, minus, slider, plus), cLive),
    h('div', { class: 'gvt-row' },
      h('p', { class: 'gvt-lab' }, '錯的答案怎麼分'), dGroup.el, dLive),
    h('div', { class: 'gvt-row' }, h('div', { class: 'gvt-preset' }, realBtn), realLive));

  // ---- 結果 ----
  const bars = h('ul', { class: 'gvt-bars' });
  const verdict = h('p', { class: 'gvt-verdict', 'aria-live': 'polite' });
  const res = h('div', { class: 'gvt-res' },
    h('p', { class: 'gvt-h' }, `開票結果（${N} 票）`),
    bars, verdict,
    h('p', { class: 'gvt-fine' },
      `這是簡化的示意，不是實測：直接指定 ${N} 次裡答對幾次、錯的怎麼分，排出一次開票，沒有算運氣（真的抽 ${N} 次，每一輪答對幾次都可能不同）。`
      + '開票規則只有一條：最多票的勝出，同票就是平手。第 03 節的實測是答對 6 次、錯的三個答案各 1 票。'));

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
  const ms = h('div', { class: 'gvt-ms' }, h('div', { class: 'gvt-ms-head' }, msCount, reset), msList);

  const tool = h('div', { class: 'gvt-tool' }, ctl, flash, res, ms);
  el.append(h('div', { class: 'gvt' }, guessBox, tool));

  // ---- 翻轉與任務 ----
  const half = (c) => (c * 2 > N ? '過半' : '沒過半');

  function insight(id, b, a) {
    if (id === 'c') {
      return `錯答案維持「${DNAME[a.d]}」，答對次數從 ${b.c} 次調到 ${a.c} 次，開票結果從「${VNAME[b.outcome]}」變成「${VNAME[a.outcome]}」。${boundary(a.d)}`
        + '錯的越擠在一起，正解要拿到的票就越多。';
    }
    if (id === 'd') {
      return `答對次數維持 ${a.c} 次（${half(a.c)}），錯答案從「${DNAME[b.d]}」換成「${DNAME[a.d]}」，開票結果從「${VNAME[b.outcome]}」變成「${VNAME[a.outcome]}」。`
        + `答對沒過半時，投不投得出正解要看錯的散不散：最多的錯答案從 ${b.m} 票變成 ${a.m} 票，正解是 ${a.c} 票。`
        + '第 03 節說的「對的答案只有一種，錯的各錯各的」就是這個道理：錯的越散，最多的錯答案票數越少，正解越容易領先。';
    }
    if (id === 'tie') {
      return `答對 ${a.c} 次，錯的 ${a.w} 次${DNAME[a.d]}：正解和 ${a.tieN} 個錯答案都是 ${a.c} 票。`
        + '同票時多數決選不出答案，哪一個都不能直接當成答案收下。';
    }
    if (id === 'safe') {
      const prev = tally(a.c - 1, 'same');
      return `錯的全擠在同一個答案時，答對 ${a.c} 次、錯答案 ${a.w} 票，正解才贏；答對 ${prev.c} 次時，錯答案有 ${prev.w} 票，${VNAME[prev.outcome]}。`
        + `${a.c} 次是 ${N} 次裡最少的過半次數：過半之後，錯的票全部加起來都比正解少，怎麼分都投不贏它。這就是第 05 節「單次答對率須過半投票才有用」。`;
    }
    return '';
  }

  function record(id, b, a) {
    if (s.done[id]) return null;
    const text = insight(id, b, a);
    s.done = { ...s.done, [id]: text };
    return { id, text };
  }

  function react(key, b, a) {
    const flipped = b.outcome !== a.outcome;
    const hits = [];
    if ((key === 'c' || key === 'd') && flipped) { const r = record(key, b, a); if (r) hits.push(r); }
    if (a.outcome === 'tie') { const r = record('tie', b, a); if (r) hits.push(r); }
    const safeMin = boundaryMin('same');
    if (a.d === 'same' && a.c === safeMin) { const r = record('safe', b, a); if (r) hits.push(r); }

    const kids = [];
    if (key === 'preset') {
      kids.push(h('strong', {}, '這是第 03 節的實測'), h('br'),
        `答對 ${a.c} 次、錯的三個答案各 1 票：正解 ${a.c} 票勝出，跟 1786 拿 6 票那次一樣。`);
    }
    if (flipped) {
      if (kids.length) kids.push(h('br'));
      kids.push(h('strong', {}, `開票結果翻轉了：${VNAME[b.outcome]} → ${VNAME[a.outcome]}`));
    } else if (!hits.length && key !== 'preset') {
      kids.push(`開票結果沒有翻轉，還是「${VNAME[a.outcome]}」：${shortResult(a)}`);
    }
    if (hits.length) {
      if (kids.length) kids.push(h('br'));
      kids.push(h('strong', {}, '試出來了'));
      hits.forEach((x) => {
        kids.push(h('br'), `（${MISSIONS.find((m) => m.id === x.id).text}）`, h('br'), x.text);
      });
    } else if (flipped && key === 'c') {
      kids.push(h('br'), boundary(a.d));
    } else if (flipped && key === 'd') {
      kids.push(h('br'), `答對 ${a.c} 次不變，最多的錯答案從 ${b.m} 票變成 ${a.m} 票。`);
    }
    if (!kids.length) { flash.hidden = true; return; }
    flash.hidden = false;
    flash.replaceChildren(...kids);
  }

  function boundaryMin(d) {
    for (let c = 0; c <= N; c += 1) if (tally(c, d).outcome === 'win') return c;
    return N;
  }

  // ---- 畫面 ----
  function verdictNodes(t) {
    if (t.outcome === 'win') {
      const head = t.m ? `✓ 投出正解：正解 ${t.c} 票，最多的錯答案 ${t.m} 票` : `✓ 投出正解：${N} 票全是正解`;
      const why = t.w === 0
        ? `${N} 次全對，沒有錯答案，開票只有正解一個。`
        : t.c * 2 > N
        ? `答對 ${t.c} 次，過半：錯的全部加起來只有 ${t.w} 票，怎麼分都比正解少。`
        : `答對 ${t.c} 次，沒過半：這次贏，靠的是錯的散開（最多的只有 ${t.m} 票）。錯的 ${t.w} 票只要全擠在同一個答案，就會贏過正解。`;
      return [h('strong', {}, head), why];
    }
    if (t.outcome === 'tie') {
      return [h('strong', {}, `＝ 平手：正解和 ${t.tieN} 個錯答案都是 ${t.c} 票`),
        '最多票的不只一個，多數決選不出答案，哪一個都不能直接當成答案收下。'];
    }
    if (t.c === 0) {
      return [h('strong', {}, `✗ 投不出正解：${N} 次都答錯，正解 0 票`),
        '正解一次都沒出現，票怎麼數都數不到它。'];
    }
    return [h('strong', {}, `✗ 投不出正解：最多的錯答案 ${t.m} 票，正解只有 ${t.c} 票`),
      `答對 ${t.c} 次，沒過半；${t.k === 1 ? `錯的 ${t.w} 票全是同一個答案，比正解多` : `錯的 ${t.w} 票只分成 ${t.k} 種，最多的那種比正解多`}。多數決反而把錯答案選出來，而且它看起來票數領先。`];
  }

  function renderAll() {
    const guessed = s.guess != null;
    tool.hidden = !guessed;
    guessBtns.querySelectorAll('button').forEach((b) => {
      b.disabled = guessed;
      b.setAttribute('aria-pressed', String(b.dataset.guess === s.guess));
    });
    if (guessed) {
      const right = s.guess === (startT.outcome === 'win' ? 'win' : 'lose');
      guessMsg.replaceChildren(
        h('strong', {}, right ? `猜對了：${VNAME[startT.outcome]}。` : `其實是「${VNAME[startT.outcome]}」。`),
        ` 錯的 ${startT.w} 次都是同一個答案，它拿 ${startT.m} 票；正解只有 ${startT.c} 票。`
        + '下面的模擬台一開始就是這個情況，換你自己調答對次數和錯答案的分法，看開票結果什麼時候翻轉。',
      );
    } else {
      guessMsg.textContent = '選一個答案，下面會出現開票模擬台。';
    }

    const t = tally(s.c, s.d);
    slider.value = s.c;
    slider.setAttribute('aria-valuetext', `答對 ${s.c} 次`);
    cOut.textContent = `：${s.c} 次`;
    minus.disabled = s.c <= 0;
    plus.disabled = s.c >= N;
    cLive.replaceChildren(`答對 ${t.c} 次、答錯 ${t.w} 次，單次答對率 ${t.c}/${N}，${half(t.c)}。→ `, h('strong', {}, shortResult(t)));
    if (dGroup.value !== s.d) dGroup.set(s.d);
    dLive.replaceChildren(`${distLine(t)} → `, h('strong', {}, shortResult(t)));

    const isReal = s.c === REAL.c && s.d === REAL.d;
    realBtn.disabled = isReal;
    realLive.textContent = isReal
      ? '現在就是第 03 節的實測：答對 6 次，錯的三個答案各 1 票。'
      : '一鍵換成第 03 節的實測：答對 6 次，錯的三個答案各 1 票。';

    const rows = [{ name: '正解', v: t.c, right: true }, ...t.wrong.map((v, i) => ({ name: `錯答案 ${i + 1}`, v }))];
    const top = Math.max(...rows.map((r) => r.v));
    bars.replaceChildren(...rows.map((r) => h('li', { class: `gvt-bar${r.right ? ' is-right' : ''}${r.v === top && top > 0 ? ' is-top' : ''}` },
      h('span', {}, r.name),
      h('div', { class: 'gvt-track', 'aria-hidden': 'true' }, h('div', { class: 'gvt-fill', style: `width:${(r.v / N) * 100}%` })),
      h('span', {}, `${r.v} 票`))));

    verdict.className = `gvt-verdict${t.outcome === 'win' ? '' : t.outcome === 'tie' ? ' is-tie' : ' is-lose'}`;
    verdict.replaceChildren(...verdictNodes(t));

    const doneN = MISSIONS.filter((m) => s.done[m.id]).length;
    msCount.textContent = `試出的情況：${doneN}／${MISSIONS.length}`;
    msList.replaceChildren(...MISSIONS.map((m) => {
      const dn = s.done[m.id];
      return h('li', { class: dn ? 'is-done' : '' },
        h('span', { class: 'gvt-st' }, dn ? '✓ 做到了' : '○ 還沒'), m.text,
        dn ? h('p', {}, `你做到的那一步：${dn}`) : null);
    }));
  }

  renderAll();
}
