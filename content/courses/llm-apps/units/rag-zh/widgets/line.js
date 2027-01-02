// 05 節：拉一條線，看哪些問題會在送給模型之前被擋下。
// 讀者拉動「分數低於這條線的段落就不送」的線，四題的送出段落、是否被擋、是否誤擋即時更新。
// 分數全部取自本單元前文已經出現的實測值：開頭互動（四題各自取回的三段與分數）、02 節（0.53／0.51／0.51、0.70／0.31）、
// 04 節（牛排「檢索分數全部 < 0.4」）。「低於線就不送、一段都不剩就直接回『手冊裡沒有寫』」是假設的做法，
// 畫面只說明哪些段落會送進去，不模擬模型的回答（沒有實測的組合不編回答）；互動裡有一句話寫明這是簡化的示意。
// 只用本單元前文出現過的說法（段、分數、檢索、提示詞的規矩、評測、手冊裡沒有寫），不放指令、參數、欄位名。
// 兩題小題的選項每次載入都打亂，正解與其他選項字數相近；第一次答錯只標 ✗ 並給提示，答對或第二次答錯才亮出每個選項的解說。
// 結論、猜題回饋、線下那一行都由目前的狀態算出來；猜題的對照要讀者猜完之後真的拉過線、拉到有題目被誤擋才出現。
// 線拉到有題目被誤擋（答案出現在畫面上），或在 ③ 第 1 題作答過（它的提示與解說透露答案），① 的猜測就鎖住；按「重來」才解開。

const QS = [
  { id: 'wifi', q: 'Wi-Fi 密碼是多少？', has: true, answer: 'Wi-Fi',
    segs: [['Wi-Fi', 70], ['會員制度', 31], ['店貓介紹：奶蓋', 26]] },
  { id: 'shy', q: '哪一隻貓最怕生？', has: true, answer: '店貓介紹：煤球',
    segs: [['店貓介紹：煤球', 53], ['店貓介紹：麻糬', 51], ['店貓介紹：奶蓋', 51]] },
  { id: 'adopt', q: '領養一隻貓要多少錢？', has: true, answer: '貓咪領養',
    segs: [['貓咪領養', 72], ['特殊活動', 53], ['店貓介紹：煤球', 47]] },
  { id: 'steak', q: '你們有賣牛排嗎？', has: false, answer: null,
    segs: [['店貓介紹：麻糬', 37], ['店貓介紹：奶蓋', 35], ['入場規定', 32]] },
];
const HAS = QS.filter((x) => x.has);
const MIN = 20;
const MAX = 80;

const QUIZ = [
  {
    id: 'range',
    q: '照剛才四題的結果，線放在哪個範圍，手冊有寫的三題都送得進去，牛排又會被擋下？',
    hint: '看兩個分數：牛排排第一那段是幾分、手冊有寫的三題裡排第一那段最低的是幾分。把線拉到這兩個數字附近，看線正下方那一行怎麼變。',
    options: [
      { k: 'a', t: '0.38 到 0.53 之間', ok: true,
        why: '把上面拉到 0.38，線正下方是「手冊有寫的 3 題：送得進去 3 題、被誤擋 0 題」「手冊沒寫的牛排：擋下了」；拉到 0.53 還是這樣；拉到 0.54 就變成「送得進去 2 題、被誤擋 1 題」，貓那題排第一的 0.53 過不了線。' },
      { k: 'b', t: '0.54 到 0.70 之間',
        why: '把上面拉到這個範圍的任何一格，線正下方都是「送得進去 2 題、被誤擋 1 題」：牛排確實被擋，可是「哪一隻貓最怕生？」也被擋了，三段講貓的分數最高只有 0.53。' },
      { k: 'c', t: '0.20 到 0.37 之間',
        why: '把上面拉到 0.37，線正下方是「手冊沒寫的牛排：沒擋到」：牛排排第一那段正好 0.37，不低於線，照樣送進去。這個範圍一題都擋不到，只能靠提示詞的規矩。' },
    ],
  },
  {
    id: 'next',
    q: '你用這四題試出一個範圍。要正式用這條線之前，還該做什麼？',
    hint: '線會擋錯兩種：手冊有寫的被擋下、手冊沒寫的沒擋到。再想想 04 節說一個例子算不算證據。',
    options: [
      { k: 'a', t: '多加幾題手冊有寫和沒寫的問題，重跑一次', ok: true,
        why: '04 節：一個例子不算證據，動了什麼都要重跑評測。四題太少，要多加幾題再看一次：有寫的題看線會不會誤擋，沒寫的題看線擋不擋得到。' },
      { k: 'd', t: '多加幾題手冊有寫的問題重跑，沒寫的不用',
        why: '只加有寫的題，只看得到線會不會誤擋。手冊沒寫的問題也只試過牛排一題；別的沒寫問題排第一那段的分數可能比 0.37 高、過得了線，要多試幾題才知道。' },
      { k: 'b', t: '直接用，這四題已經把每種情況都試過了',
        why: '四題只是四個例子。04 節說一個例子不算證據；別的問題排第一那段的分數落在哪裡，要多試幾題才知道。' },
      { k: 'c', t: '把線再往上拉一點，擋得越多越保險',
        why: '把上面拉到 0.54，線正下方就變成「送得進去 2 題、被誤擋 1 題」：線一高，手冊有寫的問題也被擋下，回「手冊裡沒有寫」，這也是答錯。' },
    ],
  },
];

const fmt = (n) => (n / 100).toFixed(2);

const CSS = `
.rl { display: grid; gap: .8rem; color: var(--ac-fg); }
.rl p { margin: 0; line-height: 1.7; }
.rl-box { display: grid; gap: .5rem; padding: .75rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius);
  background: var(--ac-bg-elev, var(--ac-surface)); }
.rl-h { font-weight: 700; }
.rl-guess { display: flex; flex-wrap: wrap; gap: .4rem; }
.rl-chip { min-height: 44px; padding: .35rem .8rem; border: 1px solid var(--ac-border); border-radius: 999px;
  background: var(--ac-surface); color: var(--ac-fg); font: inherit; font-size: .92rem; cursor: pointer; }
.rl-chip[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); font-weight: 700; }
.rl-chip[aria-disabled="true"] { cursor: default; opacity: .7; }
.rl-chip[aria-disabled="true"][aria-pressed="true"] { opacity: 1; }
.rl-echo { font-size: .9rem; line-height: 1.6; padding: .4rem .6rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft); }
.rl-echo:empty { display: none; }
.rl-chip:focus-visible, .rl-step:focus-visible, .rl-opt:focus-visible, .rl-range:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.rl-ctl { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: .5rem; }
.rl-step { min-width: 44px; min-height: 44px; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm);
  background: var(--ac-surface); color: var(--ac-fg); font: inherit; font-size: 1.1rem; cursor: pointer; }
.rl-range { width: 100%; min-height: 44px; margin: 0; accent-color: var(--ac-accent); }
.rl-val { font-variant-numeric: tabular-nums; font-weight: 700; color: var(--ac-accent); }
.rl-sum { display: flex; flex-wrap: wrap; gap: .4rem .9rem; font-size: .92rem; font-variant-numeric: tabular-nums; }
.rl-msg { padding: .55rem .7rem; border-radius: var(--ac-radius-sm); border: 1px solid var(--ac-border); line-height: 1.7; }
.rl-msg[data-tone="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.rl-msg[data-tone="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.rl-msg[data-tone="warn"] { border-color: var(--ac-warn); background: var(--ac-warn-soft, var(--ac-surface)); }
.rl-grid { display: grid; gap: .6rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr)); }
.rl-q { display: grid; gap: .45rem; padding: .65rem .7rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm);
  background: var(--ac-surface); min-width: 0; }
.rl-q[data-tone="ok"] { border-left: 4px solid var(--ac-ok); }
.rl-q[data-tone="bad"] { border-left: 4px solid var(--ac-danger); }
.rl-q[data-tone="warn"] { border-left: 4px solid var(--ac-warn); }
.rl-qt { font-weight: 700; }
.rl-tag { font-size: .8rem; font-weight: 400; color: var(--ac-fg-muted); }
.rl-segs { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.rl-seg { display: grid; gap: .15rem; font-size: .85rem; }
.rl-seg-top { display: flex; justify-content: space-between; gap: .5rem; }
.rl-seg-top span:last-child { font-variant-numeric: tabular-nums; }
.rl-seg.is-out .rl-seg-top { color: var(--ac-fg-muted); text-decoration: line-through; }
.rl-track { position: relative; height: 12px; border-radius: 6px; background: var(--ac-border); overflow: visible; }
.rl-fill { position: absolute; inset: 0 auto 0 0; border-radius: 6px; background: var(--ac-accent); }
.rl-seg.is-out .rl-fill { background: var(--ac-fg-muted); opacity: .45; }
.rl-mark { position: absolute; top: -4px; bottom: -4px; width: 2px; margin-left: -1px; background: var(--ac-danger); }
.rl-st { font-size: .9rem; line-height: 1.6; }
.rl-note { font-size: .85rem; color: var(--ac-fg-muted); }
.rl-opts { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.rl-opt { display: grid; grid-template-columns: 1.3rem 1fr; gap: .4rem; width: 100%; min-height: 44px; padding: .5rem .7rem;
  text-align: left; font: inherit; line-height: 1.6; color: var(--ac-fg); border: 1px solid var(--ac-border);
  border-radius: var(--ac-radius-sm); background: var(--ac-surface); cursor: pointer; }
.rl-opt[aria-disabled="true"] { cursor: default; }
.rl-opt.is-right { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.rl-opt.is-wrong { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.rl-why { display: block; margin-top: .2rem; font-size: .9rem; }
.rl-foot { display: flex; justify-content: flex-end; }
.rl-reset { min-height: 44px; }
.rl-delta { font-size: .9rem; line-height: 1.6; color: var(--ac-fg-muted); min-height: 1.6em; }
.rl-step[aria-disabled="true"] { opacity: .45; cursor: default; }
`;

function shuffle(a) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

// 一題在某條線下的結果：送出哪些段、有沒有被擋、對不對
function judge(x, line) {
  const sent = x.segs.filter(([, s]) => s >= line);
  const blocked = sent.length === 0;
  if (x.has) {
    const gotAnswer = sent.some(([n]) => n === x.answer);
    return { sent, blocked, tone: gotAnswer ? 'ok' : 'bad',
      text: gotAnswer
        ? `送 ${sent.length} 段給模型，答案那段在裡面。`
        : '一段都沒過線，直接回「手冊裡沒有寫」。可是手冊有寫，這題被誤擋了。' };
  }
  return { sent, blocked, tone: blocked ? 'ok' : 'warn',
    text: blocked
      ? '一段都沒過線，在送給模型之前就直接回「手冊裡沒有寫」。'
      : `還是送了 ${sent.length} 段不相關的段落進去，只能靠提示詞的規矩讓它說沒寫。` };
}

// 線從 prev 拉到 next：哪幾題的結果變了、送出的段落總數怎麼變
function describeMove(prev, next) {
  const changes = [];
  let before = 0;
  let after = 0;
  QS.forEach((x) => {
    const a = judge(x, prev);
    const b = judge(x, next);
    before += a.sent.length;
    after += b.sent.length;
    if (a.blocked === b.blocked) return;
    if (x.has) changes.push(b.blocked ? `「${x.q}」改成被誤擋` : `「${x.q}」又送得進去`);
    else changes.push(b.blocked ? '牛排改成擋下' : '牛排又沒擋到');
  });
  const segs = before === after ? `送出的段落還是 ${after} 段` : `送出的段落 ${before} 段 → ${after} 段`;
  return `剛才 ${fmt(prev)} → ${fmt(next)}：${changes.length ? changes.join('；') : '四題的結果都沒變'}，${segs}。`;
}

export function mount(el, ctx) {
  const { h } = ctx.lib;
  const store = ctx.persist('line', {
    default: { line: 30, guess: null, seen: false, picks: {} },
    validate: (v) => v && Number.isInteger(v.line) && v.line >= MIN && v.line <= MAX && v.picks && typeof v.picks === 'object'
      && (v.guess === null || HAS.some((x) => x.id === v.guess)) && typeof v.seen === 'boolean',
    version: 2,   // 版本 1 的存檔可能留著答案出現後才改的猜測，作廢
  });
  let st = store.get();
  const save = () => store.set(st);
  const orders = Object.fromEntries(QUIZ.map((qz) => [qz.id, shuffle(qz.options)]));
  let delta = '';          // 線正下方「剛才」那一行：只描述最近一次拉線
  let echo = false;        // 答案出現後拉線時，在控制項正下方放一句對照 ① 的猜測
  // st.seen：線拉到過有題目被誤擋的位置（答案已經出現在畫面上）。猜測在那之前才能改，所以留下的猜測一定是揭曉前猜的。
  const anyWrong = (line) => HAS.some((x) => judge(x, line).blocked);
  if (!st.seen && anyWrong(st.line)) { st.seen = true; save(); }
  const quizSeen = () => Array.isArray(st.picks.range) && st.picks.range.length > 0;
  const locked = () => st.seen || quizSeen();

  el.append(h('style', {}, CSS));

  // 先猜
  const guessBtns = HAS.map((x) => h('button', {
    type: 'button', class: 'rl-chip', 'data-id': x.id,
    onclick: () => {
      if (locked() || st.guess === x.id) return;
      st.guess = x.id; delta = ''; echo = false; save(); render();
    },
  }, x.q));
  const guessMsg = h('p', { class: 'rl-note', 'aria-live': 'polite' });
  const guessBox = h('div', { class: 'rl-box' },
    h('p', { class: 'rl-h' }, '① 先猜：把線從低往高拉，手冊有寫的三題裡，哪一題最先被誤擋？'),
    h('div', { class: 'rl-guess', role: 'group', 'aria-label': '你的猜測' }, guessBtns),
    guessMsg);

  // 拉線
  const range = h('input', {
    type: 'range', class: 'rl-range', min: MIN, max: MAX, step: 1, value: st.line,
    'aria-label': '線的位置（分數低於這條線的段落不送給模型）',
  });
  const val = h('span', { class: 'rl-val' });
  const setLine = (n) => {
    const prev = st.line;
    const next = Math.max(MIN, Math.min(MAX, n));
    if (next === prev) {
      if (n < MIN) delta = `線已經在最低的 ${fmt(MIN)}，不能再往下。`;
      else if (n > MAX) delta = `線已經在最高的 ${fmt(MAX)}，不能再往上。`;
      render();
      return;
    }
    st.line = next;
    range.value = st.line;
    delta = describeMove(prev, next);
    if (anyWrong(next)) st.seen = true;
    echo = st.seen;
    save();
    // ① 的文字會隨揭曉變長，把控制項往下推；重畫後捲回原位置，手機上剛拉的線不會跑掉
    const top0 = ctl.getBoundingClientRect().top;
    render();
    const dy = ctl.getBoundingClientRect().top - top0;
    if (Math.abs(dy) > 1) window.scrollBy(0, dy);
  };
  range.addEventListener('input', () => setLine(Number(range.value)), { signal: ctx.signal });
  const minus = h('button', { type: 'button', class: 'rl-step', 'aria-label': '線往下 0.01', onclick: () => setLine(st.line - 1) }, '−');
  const plus = h('button', { type: 'button', class: 'rl-step', 'aria-label': '線往上 0.01', onclick: () => setLine(st.line + 1) }, '+');
  const sum = h('div', { class: 'rl-sum', 'aria-live': 'polite' });
  const echoEl = h('p', { class: 'rl-echo', 'aria-live': 'polite' });
  const ctl = h('div', { class: 'rl-ctl' }, minus, range, plus);
  const deltaEl = h('p', { class: 'rl-delta' });
  const msg = h('p', { class: 'rl-msg', 'aria-live': 'polite' });
  const grid = h('div', { class: 'rl-grid' });
  const lineBox = h('div', { class: 'rl-box' },
    h('p', { class: 'rl-h' }, '② 拉線：線現在在 ', val),
    ctl,
    sum, echoEl, deltaEl, msg, grid,
    h('p', { class: 'rl-note' }, '這是簡化的示意，不是實測：分數是開頭互動和 02、04 節的實測值；「低於線的段落不送、一段都不剩就直接回『手冊裡沒有寫』」是假設的做法。畫面只顯示哪些段落會送進去，不是模型真的回答。'));

  // 兩題小題
  const quizBox = h('div', { class: 'rl-box' });

  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm rl-reset', onclick: () => {
    store.reset(); st = store.get(); range.value = st.line; delta = ''; echo = false; render();
  } }, '重來');

  el.append(h('div', { class: 'rl' }, guessBox, lineBox, quizBox, h('div', { class: 'rl-foot' }, reset)));

  function renderQuiz() {
    const items = QUIZ.map((qz, qi) => {
      const picks = Array.isArray(st.picks[qz.id]) ? st.picks[qz.id] : [];
      const solved = picks.some((k) => qz.options.find((o) => o.k === k)?.ok);
      const done = solved || picks.length >= 2;   // 答對或第二次答錯：亮出正解與每個選項的解說
      const opts = orders[qz.id].map((o) => {
        const picked = picks.includes(o.k);
        const show = done || picked;
        const cls = show ? (o.ok ? ' is-right' : (picked ? ' is-wrong' : '')) : '';
        const mark = show ? (o.ok ? '✓' : (picked ? '✗' : '・')) : '○';
        return h('li', {}, h('button', {
          type: 'button', class: `rl-opt${cls}`, 'aria-disabled': done || picked ? 'true' : null,
          onclick: () => {
            if (done || picked) return;
            delta = ''; echo = false;
            st.picks[qz.id] = [...picks, o.k];
            save();
            render();
            quizBox.querySelector(`[data-k="${qz.id}-${o.k}"]`)?.focus();
          },
          'data-k': `${qz.id}-${o.k}`,
        },
        h('span', { 'aria-hidden': 'true' }, mark),
        h('span', {},
          show ? h('span', { class: 'ac-sr-only' }, o.ok ? '正確：' : (picked ? '你選過，不對：' : '不是這個：')) : null,
          o.t,
          done ? h('span', { class: 'rl-why' }, o.why) : null)));
      });
      return h('div', { style: { display: 'grid', gap: '.4rem' } },
        h('p', {}, `${qi + 1}. ${qz.q}`),
        h('ul', { class: 'rl-opts' }, opts),
        picks.length && !done ? h('p', { class: 'rl-note', 'aria-live': 'polite' }, `還不是這個。提示：${qz.hint}可以拉線再看一次，再選一個。`) : null,
        done && !solved ? h('p', { class: 'rl-note', 'aria-live': 'polite' }, '兩次都還不是：打勾的那一個才是，每個選項的原因都寫在它下面。') : null);
    });
    quizBox.replaceChildren(h('p', { class: 'rl-h' }, '③ 拉完之後，回答兩個問題'), ...items);
  }

  function render() {
    const line = st.line;
    val.textContent = fmt(line);
    range.setAttribute('aria-valuetext', fmt(line));
    minus.setAttribute('aria-disabled', String(line <= MIN));
    plus.setAttribute('aria-disabled', String(line >= MAX));
    deltaEl.textContent = delta;

    // 猜測
    const isLocked = locked();
    guessBtns.forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.id === st.guess));
      if (isLocked) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
    });
    const lockNote = '答案已經揭曉，猜測鎖住了；想從頭再猜，按最下面的「重來」。';
    const quizLock = '你已經在 ③ 第 1 題作答過，猜測鎖住了；想從頭再猜，按最下面的「重來」。';
    const results = QS.map((x) => ({ x, r: judge(x, line) }));
    const wrong = results.filter(({ x, r }) => x.has && r.tone === 'bad').map(({ x }) => x);
    const first = HAS.reduce((a, b) => (a.segs[0][1] <= b.segs[0][1] ? a : b));
    const g = HAS.find((x) => x.id === st.guess);
    const firstTop = fmt(first.segs[0][1]);
    if (!g && !st.seen) {
      guessMsg.textContent = quizSeen()
        ? '你沒有先猜，就在 ③ 第 1 題作答了，猜測鎖住了；想從頭再猜，按最下面的「重來」。下面照樣可以拉。'
        : '猜一個再往下拉；不猜也可以直接拉。';
    } else if (!st.seen) {
      guessMsg.textContent = (wrong.length
        ? `你猜「${g.q}」。猜完再拉一次線（從低往高拉），看哪一題最先變成誤擋。`
        : `你猜「${g.q}」。現在還沒有題目被誤擋，把線往上拉看看。`) + (quizSeen() ? quizLock : '');
    } else {
      let t = !g
        ? `你沒有先猜，就在下面試出了答案：最先被誤擋的是「${first.q}」。`
        : (g.id === first.id
          ? `猜對了：最先被誤擋的就是「${first.q}」。`
          : `你猜「${g.q}」；最先被誤擋的是「${first.q}」。`);
      if (!wrong.length) t += `現在線在 ${fmt(line)}，又沒有題目被誤擋了；拉過 ${firstTop} 就會再看到。`;
      else if (wrong.length === 1) t += `現在線在 ${fmt(line)}，被誤擋的就是它。`;
      else {
        const others = wrong.filter((x) => x.id !== first.id).map((x) => `「${x.q}」要拉過 ${fmt(x.segs[0][1])}`).join('、');
        t += `現在線在 ${fmt(line)}，已經有 ${wrong.length} 題被誤擋：線一過 ${firstTop} 最先擋掉的是它，${others} 才被擋。`;
      }
      t += `先被擋的是排第一那段分數最低的題（${firstTop}），跟題目看起來難不難無關。`;
      guessMsg.textContent = t + lockNote;
    }
    // 控制項正下方的對照（手機上 ① 在畫面外）
    if (echo && st.seen) {
      echoEl.textContent = !g
        ? `① 的答案：最先被誤擋的是「${first.q}」（排第一那段 ${firstTop}）。猜測已鎖住。`
        : (g.id === first.id
          ? `對照 ① 的猜測：猜對了，最先被誤擋的就是「${first.q}」（排第一那段 ${firstTop}）。`
          : `對照 ① 的猜測：你猜「${g.q}」；最先被誤擋的是「${first.q}」（排第一那段 ${firstTop}）。猜測已鎖住。`);
    } else {
      echoEl.textContent = '';
    }

    // 總結
    const okHas = HAS.length - wrong.length;
    const steak = results.find(({ x }) => !x.has).r;
    sum.replaceChildren(
      h('span', {}, `手冊有寫的 3 題：送得進去 ${okHas} 題、被誤擋 ${wrong.length} 題`),
      h('span', {}, `手冊沒寫的牛排：${steak.blocked ? '擋下了' : '沒擋到'}`));

    const total = QS.reduce((n, x) => n + x.segs.length, 0);
    const sentTotal = results.reduce((n, { r }) => n + r.sent.length, 0);
    if (!steak.blocked) {
      msg.dataset.tone = 'warn';
      msg.textContent = sentTotal === total
        ? `線在 ${fmt(line)}，一段都沒拿掉，跟沒設一樣：四題的 ${total} 段全部送進去，牛排也是，只靠提示詞的規矩。往上拉看看。`
        : `線在 ${fmt(line)}，拿掉了 ${total - sentTotal} 段低分的段落，可是每一題都還有段落送進去：牛排也有 ${steak.sent.length} 段過線，一題都沒擋下，只靠提示詞的規矩。往上拉看看。`;
    } else if (!wrong.length) {
      msg.dataset.tone = 'ok';
      msg.textContent = `線在 ${fmt(line)}：手冊有寫的三題都送得進去，牛排在送給模型之前就被擋下。提示詞的規矩和這條線，兩道保險都在。`;
    } else {
      msg.dataset.tone = 'bad';
      const names = wrong.map((x) => `「${x.q}」`).join('、');
      const extra = wrong.some((x) => x.id === 'shy')
        ? '貓那題手冊有寫，但排第一那段只有 0.53（02 節：三段講貓的分數分不太開），線一過 0.53 就全被擋掉。'
        : '';
      const left = HAS.filter((x) => !wrong.includes(x)).sort((a, b) => a.segs[0][1] - b.segs[0][1]);
      const tail = left.length
        ? `線越高，被誤擋的有寫問題越多：再拉過 ${fmt(left[0].segs[0][1])}，「${left[0].q}」也會被擋。`
        : '有寫的三題全被誤擋，四題都會回「手冊裡沒有寫」；線再往上也是一樣。';
      msg.textContent = `線在 ${fmt(line)}：牛排擋下了，可是${names}也被擋了，會回「手冊裡沒有寫」。${extra}${tail}`;
    }

    grid.replaceChildren(...results.map(({ x, r }) => h('div', { class: 'rl-q', 'data-tone': r.tone },
      h('p', { class: 'rl-qt' }, x.q, ' ', h('span', { class: 'rl-tag' }, x.has ? '（手冊有寫）' : '（手冊沒寫）')),
      h('ul', { class: 'rl-segs', 'aria-label': '檢索取回的三段' }, x.segs.map(([n, s]) => {
        const out = s < line;
        return h('li', { class: `rl-seg${out ? ' is-out' : ''}` },
          h('div', { class: 'rl-seg-top' },
            h('span', {}, n, x.answer === n ? '（答案在這段）' : ''),
            h('span', {}, fmt(s), h('span', { class: 'ac-sr-only' }, out ? '，低於線，不送' : '，過線，送出'))),
          h('div', { class: 'rl-track', 'aria-hidden': 'true' },
            h('div', { class: 'rl-fill', style: { width: `${s}%` } }),
            h('div', { class: 'rl-mark', style: { left: `${line}%` } })));
      })),
      h('p', { class: 'rl-st' }, r.tone === 'ok' ? '✓ ' : (r.tone === 'bad' ? '✗ ' : '△ '), r.text))));

    renderQuiz();
  }

  render();
}
