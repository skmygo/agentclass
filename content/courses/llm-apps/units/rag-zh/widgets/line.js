// 05 節：拉一條線，看哪些問題會在送給模型之前被擋下。
// 讀者拉動「分數低於這條線的段落就不送」的線，四題的送出段落、是否被擋、是否誤擋即時更新。
// 分數全部取自本單元前文已經出現的實測值：開頭互動（四題各自取回的三段與分數）、02 節（0.53／0.51／0.51、0.70／0.31）、
// 04 節（牛排「檢索分數全部 < 0.4」）。「低於線就不送、一段都不剩就直接回『手冊裡沒有寫』」是假設的做法，
// 畫面只說明哪些段落會送進去，不模擬模型的回答（沒有實測的組合不編回答）；互動裡有一句話寫明這是簡化的示意。
// 只用本單元前文出現過的說法（段、分數、檢索、提示詞的規矩、評測、手冊裡沒有寫），不放指令、參數、欄位名。
// 兩題小題的選項每次載入都打亂，正解與其他選項字數相近。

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
    options: [
      { k: 'a', t: '0.38 到 0.53 之間', ok: true,
        why: '拉到 0.38，牛排最高的 0.37 就過不了線；拉過 0.53，貓那題排第一的 0.53 也過不了，變成誤擋。' },
      { k: 'b', t: '0.54 到 0.70 之間',
        why: '這個範圍牛排確實被擋，可是「哪一隻貓最怕生？」也被擋了：三段講貓的分數最高只有 0.53。' },
      { k: 'c', t: '0.20 到 0.37 之間',
        why: '這個範圍一題都擋不到：牛排至少有一段過線，照樣送進去，只能靠提示詞的規矩。' },
    ],
  },
  {
    id: 'next',
    q: '你用這四題試出一個範圍。要正式用這條線之前，還該做什麼？',
    options: [
      { k: 'a', t: '多加幾題手冊有寫和沒寫的問題，重跑一次', ok: true,
        why: '04 節：一個例子不算證據，動了什麼都要重跑評測。四題太少，要加更多題再看一次，而且手冊有寫和沒寫的問題都要有。' },
      { k: 'b', t: '直接用，這四題已經把每種情況都試過了',
        why: '四題只是四個例子。04 節說一個例子不算證據；別的問題排第一那段的分數落在哪裡，要多試幾題才知道。' },
      { k: 'c', t: '把線再往上拉一點，擋得越多越保險',
        why: '剛才拉過就看到了：線一高，手冊有寫的問題也被擋下，回「手冊裡沒有寫」，這也是答錯。' },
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
.rl-chip { min-height: 40px; padding: .35rem .8rem; border: 1px solid var(--ac-border); border-radius: 999px;
  background: var(--ac-surface); color: var(--ac-fg); font: inherit; font-size: .92rem; cursor: pointer; }
.rl-chip[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); font-weight: 700; }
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

export function mount(el, ctx) {
  const { h } = ctx.lib;
  const store = ctx.persist('line', {
    default: { line: 30, guess: null, picks: {} },
    validate: (v) => v && Number.isInteger(v.line) && v.line >= MIN && v.line <= MAX && v.picks && typeof v.picks === 'object',
    version: 1,
  });
  let st = store.get();
  const save = () => store.set(st);
  const orders = Object.fromEntries(QUIZ.map((qz) => [qz.id, shuffle(qz.options)]));

  el.append(h('style', {}, CSS));

  // 先猜
  const guessBtns = HAS.map((x) => h('button', {
    type: 'button', class: 'rl-chip', 'data-id': x.id,
    onclick: () => { st.guess = x.id; save(); render(); },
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
    st.line = Math.max(MIN, Math.min(MAX, n));
    range.value = st.line;
    save();
    render();
  };
  range.addEventListener('input', () => setLine(Number(range.value)), { signal: ctx.signal });
  const minus = h('button', { type: 'button', class: 'rl-step', 'aria-label': '線往下 0.01', onclick: () => setLine(st.line - 1) }, '−');
  const plus = h('button', { type: 'button', class: 'rl-step', 'aria-label': '線往上 0.01', onclick: () => setLine(st.line + 1) }, '+');
  const sum = h('div', { class: 'rl-sum' });
  const msg = h('p', { class: 'rl-msg', 'aria-live': 'polite' });
  const grid = h('div', { class: 'rl-grid' });
  const lineBox = h('div', { class: 'rl-box' },
    h('p', { class: 'rl-h' }, '② 拉線：線現在在 ', val),
    h('div', { class: 'rl-ctl' }, minus, range, plus),
    sum, msg, grid,
    h('p', { class: 'rl-note' }, '這是簡化的示意，不是實測：分數是開頭互動和 02、04 節的實測值；「低於線的段落不送、一段都不剩就直接回『手冊裡沒有寫』」是假設的做法。畫面只顯示哪些段落會送進去，不是模型真的回答。'));

  // 兩題小題
  const quizBox = h('div', { class: 'rl-box' });

  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    store.reset(); st = store.get(); range.value = st.line; render();
  } }, '重來');

  el.append(h('div', { class: 'rl' }, guessBox, lineBox, quizBox, h('div', { class: 'rl-foot' }, reset)));

  function renderQuiz() {
    const items = QUIZ.map((qz, qi) => {
      const picks = Array.isArray(st.picks[qz.id]) ? st.picks[qz.id] : [];
      const solved = picks.some((k) => qz.options.find((o) => o.k === k)?.ok);
      const opts = orders[qz.id].map((o) => {
        const picked = picks.includes(o.k);
        const show = picked || solved;
        const cls = show ? (o.ok ? ' is-right' : (picked ? ' is-wrong' : '')) : '';
        const mark = show ? (o.ok ? '✓' : (picked ? '✗' : '・')) : '○';
        return h('li', {}, h('button', {
          type: 'button', class: `rl-opt${cls}`, 'aria-disabled': solved || picked ? 'true' : null,
          onclick: () => {
            if (solved || picked) return;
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
          show ? h('span', { class: 'rl-why' }, o.why) : null)));
      });
      return h('div', { style: { display: 'grid', gap: '.4rem' } },
        h('p', {}, `${qi + 1}. ${qz.q}`),
        h('ul', { class: 'rl-opts' }, opts),
        picks.length && !solved ? h('p', { class: 'rl-note' }, '還不是這個，原因寫在你選的選項下面。可以拉線再看一次，再選一個。') : null);
    });
    quizBox.replaceChildren(h('p', { class: 'rl-h' }, '③ 拉完之後，回答兩個問題'), ...items);
  }

  function render() {
    const line = st.line;
    val.textContent = fmt(line);
    range.setAttribute('aria-valuetext', fmt(line));
    minus.disabled = line <= MIN;
    plus.disabled = line >= MAX;

    // 猜測
    guessBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === st.guess)));
    const results = QS.map((x) => ({ x, r: judge(x, line) }));
    const wrong = results.filter(({ x, r }) => x.has && r.tone === 'bad').map(({ x }) => x);
    const first = HAS.reduce((a, b) => (a.segs[0][1] <= b.segs[0][1] ? a : b));
    if (!st.guess) {
      guessMsg.textContent = '猜一個再往下拉；不猜也可以直接拉。';
    } else if (!wrong.length) {
      const g = HAS.find((x) => x.id === st.guess);
      guessMsg.textContent = `你猜「${g.q}」。現在還沒有題目被誤擋，把線往上拉看看。`;
    } else {
      const g = HAS.find((x) => x.id === st.guess);
      guessMsg.textContent = g.id === first.id
        ? `猜對了：最先被誤擋的就是「${first.q}」。`
        : `你猜「${g.q}」；最先被誤擋的是「${first.q}」。`;
      guessMsg.append(` 先被擋的是排第一那段分數最低的題（${fmt(first.segs[0][1])}），跟題目看起來難不難無關。`);
    }

    // 總結
    const okHas = HAS.length - wrong.length;
    const steak = results.find(({ x }) => !x.has).r;
    sum.replaceChildren(
      h('span', {}, `手冊有寫的 3 題：送得進去 ${okHas} 題、被誤擋 ${wrong.length} 題`),
      h('span', {}, `手冊沒寫的牛排：${steak.blocked ? '擋下了' : '沒擋到'}`));

    if (!steak.blocked) {
      msg.dataset.tone = 'warn';
      msg.textContent = `線在 ${fmt(line)}，一題都擋不到，跟沒設一樣：牛排還是有段落過線、被送進去，只靠提示詞的規矩。往上拉看看。`;
    } else if (!wrong.length) {
      msg.dataset.tone = 'ok';
      msg.textContent = `線在 ${fmt(line)}：手冊有寫的三題都送得進去，牛排在送給模型之前就被擋下。提示詞的規矩和這條線，兩道保險都在。`;
    } else {
      msg.dataset.tone = 'bad';
      const names = wrong.map((x) => `「${x.q}」`).join('、');
      const extra = wrong.some((x) => x.id === 'shy')
        ? '貓那題手冊有寫，但排第一那段只有 0.53（02 節：三段講貓的分數分不太開），線一過 0.53 就全被擋掉。'
        : '';
      msg.textContent = `線在 ${fmt(line)}：牛排擋下了，可是${names}也被擋了，會回「手冊裡沒有寫」。${extra}線越高，被誤擋的有寫問題越多。`;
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
