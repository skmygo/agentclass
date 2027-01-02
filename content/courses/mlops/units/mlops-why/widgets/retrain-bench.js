// 第 06 節：比較台。讀者改設定（世界怎麼變、門檻、標籤延遲、定期重訓間隔），畫面即時比較監控觸發與定期重訓的兩欄
// （平均準確率、重訓次數），算出誰贏、各贏一欄或一模一樣。
//
// 數字全部照抄，不在這裡重算模擬：
//   - 世界照常變（速度 0.12）：課文第 03 節表格（不重訓 0.660／0、每 3 個月 0.900／7、門檻 0.85 0.889／4）。
//   - 世界完全不變：實驗場 notebook（tag legacy-2026-12-10 的 content/mlops/mlops-why/lesson.py）「LEVEL 1 參考解答」，
//     單元第 07 節測驗第 3 題也列了同一張表。
//   - 門檻：課文第 03 節的文字區塊（0.70／0.80／0.85／0.90／0.95 五格；notebook 另有 0.75，課文沒有，這裡不用）。
//   - 標籤延遲（門檻 0.85）：課文第 04 節表格（0／3／6 個月）。
//   - 定期重訓每 1／3／6 個月：0.916／23（第 03 節說它和門檻 0.95 一模一樣）、0.900／7（第 03 節）、0.867／3（第 04 節）。
// 前提：notebook 的 run() 裡定期重訓一律用當月的資料，不受標籤延遲影響，所以第三塊的定期重訓數字不隨延遲改變；
// 互動裡有一句話講明這是這個實驗的前提。改數字時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const WORLD = {
  move: {
    label: '照第 03 節的速度變',
    none: { mean: 0.660, n: 0 },
    per: { mean: 0.900, n: 7 },
    mon: { mean: 0.889, n: 4 },
  },
  still: {
    label: '完全不變',
    none: { mean: 0.926, n: 0 },
    per: { mean: 0.922, n: 7 },
    mon: { mean: 0.926, n: 0 },
  },
};
const THR = [
  { t: 0.70, mean: 0.829, n: 2 },
  { t: 0.80, mean: 0.870, n: 3 },
  { t: 0.85, mean: 0.889, n: 4 },
  { t: 0.90, mean: 0.903, n: 7 },
  { t: 0.95, mean: 0.916, n: 23 },
];
const THR_START = 2; // 0.85
const PER = {
  1: { mean: 0.916, n: 23 },
  3: { mean: 0.900, n: 7 },
  6: { mean: 0.867, n: 3 },
};
const KS = ['1', '3', '6'];
const DELAY = [
  { d: 0, mean: 0.889, n: 4 },
  { d: 3, mean: 0.851, n: 11 },
  { d: 6, mean: 0.796, n: 14 },
];
const MONTHS_AFTER_LAUNCH = 23;

const CSS = `
.rb { display: grid; gap: .85rem; line-height: 1.6; }
.rb p { margin: 0; }
.rb .ac-choice__btn { min-height: 44px; }
.rb-fine { font-size: .86rem; color: var(--ac-fg-muted); }
.rb-part { display: grid; gap: .8rem; }
.rb-part[hidden], .rb-play[hidden] { display: none; }
.rb-intro { font-size: .95rem; }
.rb-box { display: grid; gap: .55rem; padding: .7rem .8rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.rb-box h4 { margin: 0; font-size: .95rem; }
.rb-gopts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.rb-gopts .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.rb-gopts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.rb-skip { justify-self: start; min-height: 44px; }
.rb-play { display: grid; gap: .8rem; }
.rb-ctl { display: grid; gap: .35rem; padding: .65rem .75rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); }
.rb-ctl > label, .rb-ctl > .rb-lab { font-weight: 600; }
.rb-ctl output { font-variant-numeric: tabular-nums; color: var(--ac-accent); }
.rb-range { display: grid; grid-template-columns: 44px minmax(0, 1fr) 44px; gap: .5rem; align-items: center; }
.rb-range .ac-btn { min-height: 44px; min-width: 44px; padding: 0; justify-content: center; font-size: 1.15rem; }
.rb-range input[type="range"] { width: 100%; min-height: 44px; margin: 0; accent-color: var(--ac-accent); }
.rb-ticks { display: flex; justify-content: space-between; font-size: .8rem; color: var(--ac-fg-muted); padding-inline: 52px; font-variant-numeric: tabular-nums; }
.rb-line { font-size: .92rem; padding: .35rem .55rem; border-left: 3px solid var(--ac-accent); background: var(--ac-bg-elev); border-radius: var(--ac-radius-sm); }
.rb-line .rb-was { display: block; color: var(--ac-fg-muted); font-size: .86rem; margin-top: .15rem; }
.rb-premise { font-size: .9rem; padding: .45rem .65rem; border: 1px dashed var(--ac-border); border-radius: var(--ac-radius-sm); }
.rb-rows { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.rb-row { display: grid; gap: .1rem .8rem; grid-template-columns: minmax(0, 1fr) auto; align-items: center; padding: .45rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.rb-row.is-win { border-color: var(--ac-ok, var(--ac-accent)); }
.rb-name { font-weight: 600; }
.rb-acc { font-variant-numeric: tabular-nums; white-space: nowrap; }
.rb-cost { grid-column: 1 / -1; display: flex; align-items: center; gap: .5rem; flex-wrap: wrap; font-size: .88rem; color: var(--ac-fg-muted); }
.rb-dots { display: inline-flex; flex-wrap: wrap; gap: 3px; max-width: 100%; }
.rb-dots i { width: 8px; height: 12px; border-radius: 2px; background: var(--ac-accent); }
.rb-tasks { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; font-size: .92rem; }
.rb-tasks li { display: grid; grid-template-columns: 1.4em minmax(0, 1fr); gap: .3rem; }
.rb-tasks .rb-mark { font-weight: 700; color: var(--ac-fg-muted); }
.rb-tasks li.is-done .rb-mark { color: var(--ac-ok, var(--ac-accent)); }
.rb-tasks small { display: block; color: var(--ac-fg-muted); font-size: .84rem; }
`;

const f3 = (x) => x.toFixed(3);
const pts = (x) => (Math.round(x * 1000) / 10).toFixed(1);

// 兩種做法比兩欄：平均準確率高的好、重訓次數少的好。回傳 key（拿來判斷結論有沒有變）、短句與完整句。
function duel(a, b) {
  const acc = Math.sign(Math.round((a.mean - b.mean) * 1000)); // +1：a 較高
  const cnt = Math.sign(b.n - a.n); // +1：a 較少
  if (acc === 0 && cnt === 0) {
    return { key: 'tie', short: '兩種做法一模一樣', text: `兩種做法一模一樣：平均都是 ${f3(a.mean)}、都重訓 ${a.n} 次，沒有誰比較差。` };
  }
  if (acc >= 0 && cnt >= 0) return winText(a, b, acc, cnt);
  if (acc <= 0 && cnt <= 0) return winText(b, a, -acc, -cnt);
  const hi = acc > 0 ? a : b;
  const lo = hi === a ? b : a;
  return {
    key: `split-${hi.id}`,
    short: `各贏一欄（${hi.name}平均較高）`,
    text: `各贏一欄：${hi.name}平均較高（${f3(hi.mean)} 對 ${f3(lo.mean)}），${lo.name}的重訓次數較少（${lo.n} 次對 ${hi.n} 次）。划不划算要拿成本表決定。`,
  };
}
function winText(w, l, acc, cnt) {
  if (acc > 0 && cnt > 0) {
    return { key: `both-${w.id}`, short: `${w.name}兩欄都贏`, text: `${w.name}兩欄都贏：平均較高（${f3(w.mean)} 對 ${f3(l.mean)}），重訓也較少（${w.n} 次對 ${l.n} 次）。` };
  }
  if (acc > 0) {
    return { key: `acc-${w.id}`, short: `${w.name}平均較高、重訓次數打平`, text: `${w.name}平均較高（${f3(w.mean)} 對 ${f3(l.mean)}），重訓次數打平（都是 ${w.n} 次）：它不輸，但也還不算兩欄都贏。` };
  }
  return { key: `cnt-${w.id}`, short: `${w.name}重訓較少、平均打平`, text: `${w.name}的重訓次數較少（${w.n} 次對 ${l.n} 次），平均準確率打平（都是 ${f3(w.mean)}）：它不輸，但也還不算兩欄都贏。` };
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function mount(el, ctx) {
  const { h, choiceGroup, escapeHtml } = ctx.lib;
  ctx.css(CSS);
  const uid = Math.random().toString(36).slice(2, 8);

  // 一列結果：名稱、平均、重訓次數（一格一次）
  function row(x, win) {
    const dots = x.n ? h('span', { class: 'rb-dots', 'aria-hidden': 'true' }, ...Array.from({ length: x.n }, () => h('i', {}))) : null;
    return h('li', { class: `rb-row${win ? ' is-win' : ''}` },
      h('span', { class: 'rb-name' }, x.label),
      h('span', { class: 'rb-acc' }, `平均 ${f3(x.mean)}`),
      h('span', { class: 'rb-cost' }, `重訓 ${x.n} 次`, dots));
  }
  const winnerIds = (d) => (d.key.startsWith('both-') || d.key.startsWith('acc-') || d.key.startsWith('cnt-') ? [d.key.split('-')[1]] : []);

  // 拉桿＋左右 ± 按鈕
  function rangeCtl({ label, values, fmt, value, onInput }) {
    const id = `rb-${uid}-${Math.random().toString(36).slice(2, 6)}`;
    const out = h('output', { for: id });
    const input = h('input', { type: 'range', id, min: 0, max: values.length - 1, step: 1, value });
    const minus = h('button', { type: 'button', class: 'ac-btn', 'aria-label': `${label}往左一格` }, '−');
    const plus = h('button', { type: 'button', class: 'ac-btn', 'aria-label': `${label}往右一格` }, '+');
    const line = h('p', { class: 'rb-line', 'aria-live': 'polite' });
    const sync = () => {
      const i = Number(input.value);
      out.textContent = fmt(values[i]);
      input.setAttribute('aria-valuetext', `${label} ${fmt(values[i])}`);
      minus.disabled = i <= 0;
      plus.disabled = i >= values.length - 1;
    };
    const step = (k) => {
      const i = Math.min(values.length - 1, Math.max(0, Number(input.value) + k));
      if (i === Number(input.value)) return;
      input.value = String(i);
      sync();
      onInput(i);
    };
    input.addEventListener('input', () => { sync(); onInput(Number(input.value)); });
    minus.addEventListener('click', () => step(-1));
    plus.addEventListener('click', () => step(1));
    sync();
    const box = h('div', { class: 'rb-ctl' },
      h('label', { for: id }, `${label}：`, out),
      h('div', { class: 'rb-range' }, minus, input, plus),
      h('div', { class: 'rb-ticks', 'aria-hidden': 'true' }, ...values.map((v) => h('span', {}, fmt(v)))),
      line);
    return { box, line, input, get index() { return Number(input.value); } };
  }
  function choiceCtl({ label, items, value, onChange }) {
    const line = h('p', { class: 'rb-line', 'aria-live': 'polite' });
    const group = choiceGroup(items, { label, variant: 'seg', value, onChange: (id) => { if (id != null) onChange(id); } });
    const box = h('div', { class: 'rb-ctl' }, h('span', { class: 'rb-lab' }, `${label}：`), group.el, line);
    return { box, line, group };
  }
  function taskList() {
    const ul = h('ul', { class: 'rb-tasks', 'aria-label': '任務' });
    return {
      el: h('div', { class: 'rb-box' }, h('h4', {}, '任務'), ul),
      render(items) {
        ul.replaceChildren(...items.map((t) => h('li', { class: t.done ? 'is-done' : '' },
          h('span', { class: 'rb-mark', 'aria-hidden': 'true' }, t.done ? '✓' : '○'),
          h('span', {}, h('span', { class: 'ac-sr-only' }, t.done ? '已完成：' : '未完成：'), t.text, t.sub ? h('small', {}, t.sub) : null))));
      },
    };
  }
  const was = (txt) => (txt ? `<span class="rb-was">${escapeHtml(txt)}</span>` : '');

  // 先猜（可以跳過）：猜或跳過之前，不顯示調整區與結果；猜了就鎖住
  function guessBox({ q, options, onDone }) {
    const order = shuffle(options.map((o, i) => ({ ...o, i })));
    let picked = null;
    let closed = false;
    const fb = h('p', { 'aria-live': 'polite' });
    const btns = order.map((o) => h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', onclick: () => choose(o.i) }, o.text));
    const skip = h('button', { type: 'button', class: 'ac-btn ac-btn--sm rb-skip', onclick: () => choose(null) }, '跳過，直接調');
    function choose(i) {
      if (closed) return;
      closed = true;
      picked = i;
      btns.forEach((b, k) => { b.disabled = true; b.setAttribute('aria-pressed', String(order[k].i === i)); });
      skip.hidden = true;
      onDone();
    }
    const box = h('div', { class: 'rb-box' },
      h('h4', {}, '先猜（可以跳過）'), h('p', {}, q),
      h('ul', { class: 'rb-gopts', role: 'group', 'aria-label': '你的猜測' }, ...btns.map((b) => h('li', {}, b))),
      skip, fb);
    return {
      box,
      get closed() { return closed; },
      get picked() { return picked; },
      say(txt) { fb.textContent = txt; },
    };
  }

  // ───────── 第一塊：世界怎麼變 ─────────
  const p1 = { world: 'move', moved: false, prev: null, done: {} };
  const rows1 = h('ul', { class: 'rb-rows' });
  const sum1 = h('p', { class: 'rb-line' });
  const tasks1 = taskList();
  const worldCtl = choiceCtl({
    label: '這兩年的世界',
    items: [{ id: 'move', label: WORLD.move.label }, { id: 'still', label: WORLD.still.label }],
    value: 'move',
    onChange: (id) => {
      if (id === p1.world) return;
      p1.prev = p1.world;
      p1.world = id;
      p1.moved = true;
      draw1();
    },
  });
  function world1(w) {
    const W = WORLD[w];
    return {
      none: { id: 'none', name: '不重訓', label: '不重訓', ...W.none },
      per: { id: 'per', name: '每 3 個月定期重訓', label: '定期重訓（每 3 個月）', ...W.per },
      mon: { id: 'mon', name: '監控觸發', label: '監控觸發（門檻 0.85）', ...W.mon },
    };
  }
  function describe1(x, none) {
    if (x.n === 0) return `${x.name}一次都沒重訓，平均 ${f3(x.mean)}${Math.round(x.mean * 1000) === Math.round(none.mean * 1000) ? '，跟不重訓一樣' : ''}`;
    if (Math.round(x.mean * 1000) <= Math.round(none.mean * 1000)) return `${x.name}做了 ${x.n} 次重訓，平均 ${f3(x.mean)}，沒有比不重訓高，這 ${x.n} 次是白工`;
    return `${x.name}做了 ${x.n} 次重訓，平均 ${f3(x.mean)}，比不重訓高 ${pts(x.mean - none.mean)} 個百分點`;
  }
  function state1(w) {
    const r = world1(w);
    return { r, d: duel(r.mon, r.per) };
  }
  function draw1() {
    const { r, d } = state1(p1.world);
    const main = `世界${WORLD[p1.world].label}：不重訓平均 ${f3(r.none.mean)}。${describe1(r.mon, r.none)}；${describe1(r.per, r.none)}。整體：監控觸發對定期重訓，${d.short}。`;
    let change = '';
    if (p1.prev) {
      const o = state1(p1.prev);
      change = `剛才（世界${WORLD[p1.prev].label}）：監控觸發重訓 ${o.r.mon.n} 次、定期重訓 ${o.r.per.n} 次；現在：${r.mon.n} 次、${r.per.n} 次。`;
    }
    worldCtl.line.innerHTML = escapeHtml(main) + was(change);
    const wins = winnerIds(d);
    rows1.replaceChildren(row(r.mon, wins.includes('mon')), row(r.per, wins.includes('per')), row(r.none, false));
    const extra = r.none.n === 0 && Math.round(r.none.mean * 1000) >= Math.round(r.mon.mean * 1000)
      ? '不重訓的成績雖然不差，但它不量準確率：世界哪天開始變，它不會知道（第 01 節）。'
      : '';
    sum1.textContent = `監控觸發對定期重訓：${d.text}${extra ? ` ${extra}` : ''}`;
    if (!p1.done.t1 && p1.moved && p1.world === 'still') {
      const waste = [r.mon, r.per].filter((x) => x.n > 0 && Math.round(x.mean * 1000) <= Math.round(r.none.mean * 1000));
      p1.done.t1 = `看到了：${waste.length ? waste.map((x) => describe1(x, r.none)).join('；') : '這個設定下沒有人做白工'}。`;
    }
    tasks1.render([
      { done: !!p1.done.t1, text: '切到世界完全不變，找出哪一種做法做了白工（重訓了，成績卻沒有比不重訓好）。', sub: p1.done.t1 || null },
    ]);
  }
  const part1 = h('div', { class: 'rb-part' },
    h('p', { class: 'rb-intro' }, '你要在「每 3 個月定期重訓」和「準確率掉到 0.85 以下才重訓（監控觸發）」之間選一個。切換世界怎麼變，看兩欄怎麼動。'),
    worldCtl.box,
    rows1,
    sum1,
    tasks1.el);

  // ───────── 第二塊：門檻 × 定期重訓間隔（標籤當月就到、世界照第 03 節的速度變） ─────────
  const p2 = { thr: THR_START, k: '3', moved: false, last: null, prev: null, seen: new Set(), done: {} };
  const rows2 = h('ul', { class: 'rb-rows' });
  const tasks2 = taskList();
  const mon2 = (i) => ({ id: 'mon', name: '監控觸發', label: `監控觸發（門檻 ${THR[i].t.toFixed(2)}）`, mean: THR[i].mean, n: THR[i].n });
  const per2 = (k) => ({ id: 'per', name: `每 ${k} 個月定期重訓`, label: `定期重訓（每 ${k} 個月）`, ...PER[k] });
  const state2 = (s) => ({ mon: mon2(s.thr), per: per2(s.k), d: duel(mon2(s.thr), per2(s.k)) });
  const thrCtl = rangeCtl({
    label: '監控觸發的門檻', values: THR.map((x) => x.t), fmt: (v) => v.toFixed(2), value: THR_START,
    onInput: (i) => { if (i === p2.thr) return; p2.prev = { thr: p2.thr, k: p2.k }; p2.thr = i; p2.last = 'thr'; p2.moved = true; p2.seen.add(`${p2.k}@${i}`); draw2(); },
  });
  const kCtl2 = choiceCtl({
    label: '定期重訓', items: KS.map((k) => ({ id: k, label: `每 ${k} 個月` })), value: '3',
    onChange: (id) => { if (id === p2.k) return; p2.prev = { thr: p2.thr, k: p2.k }; p2.k = id; p2.last = 'k'; p2.moved = true; p2.seen.add(`${id}@${p2.thr}`); draw2(); },
  });
  // 任務二的目標：定期重訓每 3 個月，從 0.85 往上，監控觸發重訓次數第一次比它多的那一格
  const firstOver = THR.findIndex((x, i) => i > THR_START && x.n > PER[3].n);
  const need2 = THR.map((_, i) => i).filter((i) => i > THR_START && (firstOver < 0 || i <= firstOver));
  const guess2 = guessBox({
    q: `定期重訓固定每 3 個月（重訓 ${PER[3].n} 次）。把監控觸發的門檻從 0.85 往上調，它的重訓次數到哪一格會第一次比 ${PER[3].n} 次多？`,
    options: [
      { text: `調到 0.90 就比 ${PER[3].n} 次多`, v: 3 },
      { text: `要調到 0.95 才比 ${PER[3].n} 次多`, v: 4 },
      { text: `調到 0.95 也不會比 ${PER[3].n} 次多`, v: -1 },
    ],
    onDone: () => { play2.hidden = false; draw2(); },
  });
  const play2 = h('div', { class: 'rb-play', hidden: true });
  function draw2() {
    const cur = state2(p2);
    const prev = p2.prev ? state2(p2.prev) : null;
    const same = prev && prev.d.key === cur.d.key;
    const overall = `整體：${cur.d.text}`;
    const sat = cur.mon.n >= MONTHS_AFTER_LAUNCH ? `模擬上線後只有 ${MONTHS_AFTER_LAUNCH} 個月，重訓 ${cur.mon.n} 次等於每個月都重訓。` : '';
    let chThr = '';
    let chK = '';
    if (prev && p2.last === 'thr') {
      chThr = `剛才門檻 ${THR[p2.prev.thr].t.toFixed(2)}（平均 ${f3(prev.mon.mean)}、重訓 ${prev.mon.n} 次）→ 現在 ${THR[p2.thr].t.toFixed(2)}。${same ? '整體結論跟剛才一樣。' : `整體從「${prev.d.short}」變成「${cur.d.short}」。`}`;
    }
    if (prev && p2.last === 'k') {
      chK = `剛才每 ${p2.prev.k} 個月（平均 ${f3(prev.per.mean)}、重訓 ${prev.per.n} 次）→ 現在每 ${p2.k} 個月。${same ? '整體結論跟剛才一樣。' : `整體從「${prev.d.short}」變成「${cur.d.short}」。`}`;
    }
    thrCtl.line.innerHTML = escapeHtml(`門檻 ${THR[p2.thr].t.toFixed(2)}：監控觸發平均 ${f3(cur.mon.mean)}、重訓 ${cur.mon.n} 次。${sat}${overall}`) + was(chThr);
    kCtl2.line.innerHTML = escapeHtml(`每 ${p2.k} 個月定期重訓：平均 ${f3(cur.per.mean)}、重訓 ${cur.per.n} 次。${overall}`) + was(chK);
    const wins = winnerIds(cur.d);
    rows2.replaceChildren(row(cur.mon, wins.includes('mon')), row(cur.per, wins.includes('per')));

    const missing = need2.filter((i) => !p2.seen.has(`3@${i}`));
    if (!p2.done.t2 && p2.moved && missing.length === 0) p2.done.t2 = true;
    if (!p2.done.t3 && p2.moved && cur.d.key === 'tie') {
      p2.done.t3 = `看到了：門檻 ${THR[p2.thr].t.toFixed(2)} 和每 ${p2.k} 個月定期重訓，都是平均 ${f3(cur.mon.mean)}、重訓 ${cur.mon.n} 次。第 03 節說過：門檻拉到極限，監控觸發就退化成定期重訓。`;
    }
    const t2done = !!p2.done.t2;
    const t2sub = t2done
      ? `看到了：${need2.map((i) => `門檻 ${THR[i].t.toFixed(2)} 重訓 ${THR[i].n} 次`).join('、')}；第一次比 ${PER[3].n} 次多的是 ${firstOver >= 0 ? THR[firstOver].t.toFixed(2) : '（沒有）'}。`
      : (p2.moved ? `還沒在「每 3 個月」下看過：${missing.map((i) => `門檻 ${THR[i].t.toFixed(2)}`).join('、')}。` : null);
    tasks2.render([
      { done: t2done, text: `定期重訓維持每 3 個月，把門檻從 0.85 一格一格往上調，找出監控觸發的重訓次數第一次比 ${PER[3].n} 次多的那一格。`, sub: t2sub },
      { done: !!p2.done.t3, text: '調出兩種做法一模一樣（兩欄都打平）的設定。', sub: p2.done.t3 || null },
    ]);
    if (guess2.closed) {
      if (guess2.picked == null) guess2.say('你跳過了猜測，直接調吧。');
      else if (!t2done) guess2.say('你猜好了。完成下面的第一個任務，這裡會告訴你猜得對不對。');
      else {
        const ans = firstOver >= 0 ? firstOver : -1;
        const g = [3, 4, -1][guess2.picked];
        guess2.say(`${g === ans ? '猜對了。' : '跟你猜的不一樣。'}你剛才看到，第一次比 ${PER[3].n} 次多的是${ans >= 0 ? `門檻 ${THR[ans].t.toFixed(2)}（${THR[ans].n} 次）` : '：沒有任何一格'}${need2.length > 1 ? `；門檻 ${THR[need2[0]].t.toFixed(2)} 是 ${THR[need2[0]].n} 次，跟定期重訓一樣多，還不算多` : ''}。`);
      }
    }
  }
  play2.append(thrCtl.box, kCtl2.box, rows2, tasks2.el);
  const part2 = h('div', { class: 'rb-part', hidden: true },
    h('p', { class: 'rb-intro' }, '標籤當月就到、世界照第 03 節的速度變。你要決定監控觸發的門檻，拿它和定期重訓比兩欄。'),
    guess2.box, play2);

  // ───────── 第三塊：標籤延遲 × 定期重訓間隔（門檻 0.85） ─────────
  const p3 = { dl: 0, k: '3', moved: false, last: null, prev: null, seen: new Set(), done: {} };
  const rows3 = h('ul', { class: 'rb-rows' });
  const tasks3 = taskList();
  const dTxt = (d) => (d === 0 ? '當月就到' : `晚 ${d} 個月`);
  const mon3 = (i) => ({ id: 'mon', name: '監控觸發', label: `監控觸發（門檻 0.85、標籤${dTxt(DELAY[i].d)}）`, mean: DELAY[i].mean, n: DELAY[i].n });
  const state3 = (s) => ({ mon: mon3(s.dl), per: per2(s.k), d: duel(mon3(s.dl), per2(s.k)) });
  const dlCtl = rangeCtl({
    label: '標籤', values: DELAY.map((x) => x.d), fmt: dTxt, value: 0,
    onInput: (i) => { if (i === p3.dl) return; p3.prev = { dl: p3.dl, k: p3.k }; p3.dl = i; p3.last = 'dl'; p3.moved = true; p3.seen.add(`${p3.k}@${i}`); draw3(); },
  });
  const kCtl3 = choiceCtl({
    label: '定期重訓', items: KS.map((k) => ({ id: k, label: `每 ${k} 個月` })), value: '3',
    onChange: (id) => { if (id === p3.k) return; p3.prev = { dl: p3.dl, k: p3.k }; p3.k = id; p3.last = 'k'; p3.moved = true; p3.seen.add(`${id}@${p3.dl}`); draw3(); },
  });
  const beats = (i, k) => duel(mon3(i), per2(k)).key === 'both-per';
  const firstWin6 = DELAY.findIndex((_, i) => beats(i, '6'));
  const need3 = DELAY.map((_, i) => i).filter((i) => firstWin6 < 0 || i <= firstWin6);
  const guess3 = guessBox({
    q: `門檻 0.85。標籤晚到多久，每 6 個月定期重訓（平均 ${f3(PER[6].mean)}、重訓 ${PER[6].n} 次）就會兩欄都贏過監控觸發？`,
    options: [
      { text: '當月就到就已經兩欄都贏', v: 0 },
      { text: '晚 3 個月時開始兩欄都贏', v: 1 },
      { text: '要晚到 6 個月才兩欄都贏', v: 2 },
    ],
    onDone: () => { play3.hidden = false; draw3(); },
  });
  const play3 = h('div', { class: 'rb-play', hidden: true });
  const premise = h('p', { class: 'rb-premise' },
    '前提：這個實驗的定期重訓不受標籤延遲影響（它一律用當月的資料訓練），所以不管標籤晚多久，定期重訓的數字都和前面一樣。這不是普遍的結論：真實專案裡，標籤晚到時，定期重訓一樣只能拿已經有標籤的舊資料來訓練（第 04 節），也要付代價。');
  function draw3() {
    const cur = state3(p3);
    const prev = p3.prev ? state3(p3.prev) : null;
    const same = prev && prev.d.key === cur.d.key;
    const overall = `整體：${cur.d.text}`;
    let chD = '';
    let chK = '';
    if (prev && p3.last === 'dl') {
      chD = `剛才標籤${dTxt(DELAY[p3.prev.dl].d)}（監控觸發平均 ${f3(prev.mon.mean)}、重訓 ${prev.mon.n} 次）→ 現在${dTxt(DELAY[p3.dl].d)}；定期重訓的數字沒變（實驗前提）。${same ? '整體結論跟剛才一樣。' : `整體從「${prev.d.short}」變成「${cur.d.short}」。`}`;
    }
    if (prev && p3.last === 'k') {
      chK = `剛才每 ${p3.prev.k} 個月（平均 ${f3(prev.per.mean)}、重訓 ${prev.per.n} 次）→ 現在每 ${p3.k} 個月。${same ? '整體結論跟剛才一樣。' : `整體從「${prev.d.short}」變成「${cur.d.short}」。`}`;
    }
    dlCtl.line.innerHTML = escapeHtml(`標籤${dTxt(DELAY[p3.dl].d)}：監控觸發平均 ${f3(cur.mon.mean)}、重訓 ${cur.mon.n} 次。${overall}`) + was(chD);
    kCtl3.line.innerHTML = escapeHtml(`每 ${p3.k} 個月定期重訓：平均 ${f3(cur.per.mean)}、重訓 ${cur.per.n} 次。${overall}`) + was(chK);
    const wins = winnerIds(cur.d);
    rows3.replaceChildren(row(cur.mon, wins.includes('mon')), row(cur.per, wins.includes('per')));

    const missing = need3.filter((i) => !p3.seen.has(`6@${i}`));
    if (!p3.done.t4 && p3.moved && missing.length === 0) p3.done.t4 = true;
    if (!p3.done.t5 && p3.moved && DELAY[p3.dl].d === 6 && cur.d.key.startsWith('split')) p3.done.t5 = `看到了：標籤晚 6 個月、每 ${p3.k} 個月定期重訓，${cur.d.text}`;
    const t4done = !!p3.done.t4;
    const t4sub = t4done
      ? `看到了：${need3.map((i) => `標籤${dTxt(DELAY[i].d)}時${beats(i, '6') ? '兩欄都贏' : duel(mon3(i), per2('6')).short}`).join('、')}。`
      : (p3.moved ? `還沒在「每 6 個月」下看過：${missing.map((i) => `標籤${dTxt(DELAY[i].d)}`).join('、')}。` : null);
    tasks3.render([
      { done: t4done, text: '定期重訓設成每 6 個月，把標籤延遲從當月就到起一格一格看過，找出它第一次兩欄都贏過監控觸發的延遲。', sub: t4sub },
      { done: !!p3.done.t5, text: '標籤晚 6 個月時，找出一個只贏一欄、不算兩欄都贏的定期重訓設定。', sub: p3.done.t5 || null },
    ]);
    if (guess3.closed) {
      if (guess3.picked == null) guess3.say('你跳過了猜測，直接調吧。');
      else if (!t4done) guess3.say('你猜好了。完成下面的第一個任務，這裡會告訴你猜得對不對。');
      else {
        const g = [0, 1, 2][guess3.picked];
        guess3.say(`${g === firstWin6 ? '猜對了。' : '跟你猜的不一樣。'}你剛才看到，每 6 個月定期重訓第一次兩欄都贏的是${firstWin6 >= 0 ? `標籤${dTxt(DELAY[firstWin6].d)}（監控觸發 ${f3(DELAY[firstWin6].mean)}、${DELAY[firstWin6].n} 次）` : '：沒有任何一格'}；標籤當月就到時是「${duel(mon3(0), per2('6')).short}」。`);
      }
    }
  }
  play3.append(premise, dlCtl.box, kCtl3.box, rows3, tasks3.el);
  const part3 = h('div', { class: 'rb-part', hidden: true },
    h('p', { class: 'rb-intro' }, '門檻固定 0.85、世界照第 03 節的速度變。標籤晚到時，監控觸發要等答案才知道掉了沒，你要決定還要不要用它。'),
    guess3.box, play3);

  // ───────── 組起來 ─────────
  const parts = [part1, part2, part3];
  const tabs = choiceGroup([
    { id: '0', label: '① 世界沒變' },
    { id: '1', label: '② 門檻調高' },
    { id: '2', label: '③ 標籤晚到' },
  ], {
    label: '選一塊比較台', variant: 'pill', value: '0',
    onChange: (id) => { if (id == null) return; parts.forEach((p, i) => { p.hidden = String(i) !== id; }); },
  });

  el.append(h('div', { class: 'rb' },
    h('p', { class: 'rb-fine' }, '這是簡化的示意：數字照抄實驗場同一份模擬（2026-12-10 版）的結果與課文第 03、04 節的表格，不是真實公司的紀錄，畫面只拿這些數字比大小。「贏」是平均準確率更高、而且重訓次數更少；一格是一次重訓。'),
    tabs.el, part1, part2, part3));

  draw1();
  draw2();
  draw3();
}
