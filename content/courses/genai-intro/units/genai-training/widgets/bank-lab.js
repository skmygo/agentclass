// GRPO 題庫試算台：哪一題教得到東西？
// 讀者先猜「一組 8 個答案全部答錯，這題教得到東西嗎」，再自己拉四題各「8 個答案裡答對幾個」，
// 畫面用第 05 節的公式算每個答案的優勢：優勢＝(分數 − 組平均) ÷ 組標準差（答對 1 分、答錯 0 分，同第 05 節的 reward_correct）。
// 整組同分（全對或全錯）時，每個答案減掉組平均都是 0，優勢全是 0，這題教不到東西。
// 只用課文的規則與數字：一題抽 8 個答案成一組、答對 1 分答錯 0 分、優勢公式、「全對的題什麼都教不了」。
// 標準差直接用這 8 個分數算；畫面上寫明這是簡化的示意，不是實際訓練的結果。

const N = 8;
const Q = 4;
const START = [0, 8, 5, 2];

const MISSIONS = [
  { id: 'flip', text: '只動一題的答對數，讓那一題的結論翻轉（教得到 ↔ 教不到）' },
  { id: 'both', text: '用滑桿或＋／－各調出一次「全錯」和「全對」，比比看兩種的結論' },
  { id: 'allGood', text: '讓 4 題都教得到' },
  { id: 'allBad', text: '讓 4 題都教不到' },
];

const CSS = `
.gtb { display: grid; gap: .85rem; }
.gtb-guess { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.gtb-guess p { margin: 0; line-height: 1.65; }
.gtb-guess-btns { display: flex; flex-wrap: wrap; gap: .5rem; }
.gtb-guess-btns .ac-btn { min-height: 44px; min-width: 9rem; justify-content: center; }
.gtb-guess-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); font-weight: 700; }
.gtb-guess-btns .ac-btn:disabled { cursor: default; }
.gtb-tool { display: grid; gap: .85rem; }
.gtb-tool[hidden] { display: none; }
.gtb-qs { display: grid; gap: .65rem; grid-template-columns: minmax(0, 1fr); }
@container (min-width: 640px) { .gtb-qs { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.gtb-q { display: grid; gap: .3rem; padding: .6rem .7rem; border: 1px solid var(--ac-border); border-left: 4px solid var(--ac-ok); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.gtb-q.is-bad { border-left-color: var(--ac-danger); }
.gtb-q-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: .3rem .6rem; margin: 0; }
.gtb-q-head strong { font-size: .95rem; }
.gtb-q-head output { font-variant-numeric: tabular-nums; color: var(--ac-fg-muted); font-size: .9rem; }
.gtb-tag { font-size: .8rem; font-weight: 700; padding: .05rem .45rem; border-radius: 999px; background: var(--ac-ok-soft); color: var(--ac-fg); }
.gtb-q.is-bad .gtb-tag { background: var(--ac-danger-soft); }
.gtb-slide { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: .45rem; align-items: center; }
.gtb-slide input { width: 100%; min-height: 44px; accent-color: var(--ac-accent); }
.gtb-slide .ac-btn { min-width: 44px; min-height: 44px; justify-content: center; }
.gtb-live { margin: 0; font-size: .88rem; line-height: 1.6; color: var(--ac-fg-muted); }
.gtb-live strong { color: var(--ac-fg); }
.gtb-live .gtb-all { display: block; margin-top: .2rem; color: var(--ac-fg); }
.gtb-live .gtb-now { display: block; margin-top: .2rem; color: var(--ac-fg); }
.gtb-flash { margin: 0; padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); line-height: 1.65; }
.gtb-flash[hidden] { display: none; }
.gtb-res { display: grid; gap: .65rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.gtb-h { margin: 0; font-size: .9rem; font-weight: 700; }
.gtb-verdict { margin: 0; padding: .55rem .75rem; border-left: 4px solid var(--ac-ok); background: var(--ac-ok-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.65; }
.gtb-verdict.is-mid { border-left-color: var(--ac-warn); background: var(--ac-warn-soft); }
.gtb-verdict.is-bad { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gtb-verdict strong { display: block; }
.gtb .ac-choice__btn { min-height: 44px; }
.gtb-bars { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.gtb-bar { display: grid; grid-template-columns: 5.6rem minmax(0, 1fr) 3.4rem; gap: .45rem; align-items: center; font-size: .86rem; }
.gtb-bar > span:last-child { text-align: right; font-variant-numeric: tabular-nums; }
.gtb-track { position: relative; height: 16px; border-radius: 4px; background: var(--ac-surface-2); border: 1px solid var(--ac-border); overflow: hidden; }
.gtb-track::after { content: ""; position: absolute; left: 50%; top: 0; bottom: 0; width: 1px; background: var(--ac-fg-muted); }
.gtb-fill { position: absolute; top: 0; bottom: 0; }
.gtb-fill.is-up { left: 50%; background: var(--ac-ok); }
.gtb-fill.is-down { right: 50%; background: var(--ac-danger); }
.gtb-fine { margin: 0; font-size: .82rem; line-height: 1.6; color: var(--ac-fg-muted); }
.gtb-ask { display: grid; gap: .45rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.gtb-ask-head { display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
.gtb-ask-head p { margin: 0; font-weight: 700; }
.gtb-ask-head .ac-btn { min-width: 44px; min-height: 44px; }
.gtb-ask blockquote { margin: 0; padding: .5rem .7rem; border-left: 3px solid var(--ac-accent); background: var(--ac-bg); line-height: 1.7; }
.gtb-ask p.gtb-live { margin: 0; }
.gtb-ms { display: grid; gap: .45rem; }
.gtb-ms-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.gtb-ms-head p { margin: 0; font-weight: 700; }
.gtb-ms-head .ac-btn { min-height: 44px; }
.gtb-ms ol { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.gtb-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); line-height: 1.6; }
.gtb-ms li.is-done { border-color: var(--ac-ok); }
.gtb-ms li .gtb-st { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.gtb-ms li.is-done .gtb-st { color: var(--ac-ok); }
.gtb-ms li p { margin: .3rem 0 0; font-size: .92rem; }
`;

// 一題的帳：答對 k 個（1 分）、答錯 N−k 個（0 分）。
function calc(k) {
  const mean = k / N;
  const teach = k > 0 && k < N;
  const sd = Math.sqrt(mean * (1 - mean));
  const up = teach ? (1 - mean) / sd : 0;
  const down = teach ? (0 - mean) / sd : 0;
  return { k, w: N - k, mean, teach, up, down };
}

const fmt = (x) => (Math.abs(x) < 0.005 ? '0' : `${x > 0 ? '+' : '−'}${Math.abs(x).toFixed(2)}`);
const kind = (k) => (k === 0 ? '全錯' : k === N ? '全對' : '有對有錯');
const verdictWord = (t) => (t ? '教得到' : '教不到');
const list = (idx) => idx.map((i) => `第 ${i + 1} 題`).join('、');

export function mount(el, ctx) {
  const { h, choiceGroup, copyButton } = ctx.lib;
  ctx.css(CSS);

  function line(c) {
    if (!c.teach) {
      const score = c.k === 0 ? 0 : 1;
      return [`${N} 個答案${kind(c.k)}，分數都是 ${score}、組平均也是 ${score}；每個答案減掉組平均都是 0，優勢全是 0。→ `,
        h('strong', {}, '教不到，沒有哪個答案比較好可以推。')];
    }
    return [`答對的優勢 ${fmt(c.up)}、答錯的 ${fmt(c.down)}。→ `,
      h('strong', {}, '教得到：答對的被往上推、答錯的被往下壓。')];
  }

  let s = fresh();
  function fresh() {
    return { guess: null, retry: false, ks: [...START], focus: 0, done: {}, seen0: false, seen8: false, last: null };
  }
  // 猜過一次答案就揭曉了；「全部重來」不清掉這個紀錄，之後再猜只算重來、不算猜對猜錯
  let seen = ctx.state.get('seen', false) === true;

  // ---- 先猜 ----
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtns = h('div', { class: 'gtb-guess-btns' });
  const guessOpts = [{ id: 'yes', label: '教得到：錯的會被壓下去' }, { id: 'no', label: '教不到：整組分數一樣' }];
  if (Math.random() < 0.5) guessOpts.reverse();
  guessOpts.forEach((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', 'data-guess': g.id }, g.label);
    b.addEventListener('click', () => {
      if (s.guess != null) return;
      s = { ...fresh(), guess: g.id, retry: seen };
      seen = true;
      ctx.state.set('seen', true);
      flash.hidden = true;
      renderAll();
      cards[0].slider.focus();
    });
    guessBtns.append(b);
  });
  const guessBox = h('div', { class: 'gtb-guess' },
    h('p', {}, h('strong', {}, '先猜一下：'),
      `用 GRPO 訓練時，一題抽 ${N} 個答案成一組，答對 1 分、答錯 0 分。假設某一題的 ${N} 個答案全部答錯，這一題能教模型東西嗎？`),
    guessBtns, guessMsg);

  // ---- 四題的控制項 ----
  const flash = h('p', { class: 'gtb-flash', hidden: true, 'aria-live': 'polite' });

  const change = (i, n) => {
    const v = Math.max(0, Math.min(N, n));
    if (v === s.ks[i]) return;
    const before = s.ks[i];
    s.ks = s.ks.map((x, j) => (j === i ? v : x));
    s.focus = i;
    react(i, before, v);
    renderAll();
  };

  const cards = Array.from({ length: Q }, (_, i) => {
    const out = h('output', {});
    const tag = h('span', { class: 'gtb-tag' });
    const slider = h('input', { type: 'range', min: 0, max: N, step: 1, value: s.ks[i], 'aria-label': `第 ${i + 1} 題：${N} 個答案裡答對幾個` });
    const minus = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `第 ${i + 1} 題答對少 1 個` }, '－');
    const plus = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `第 ${i + 1} 題答對多 1 個` }, '＋');
    slider.addEventListener('input', () => change(i, Number(slider.value)));
    minus.addEventListener('click', () => change(i, s.ks[i] - 1));
    plus.addEventListener('click', () => change(i, s.ks[i] + 1));
    const live = h('p', { class: 'gtb-live' });
    const box = h('div', { class: 'gtb-q' },
      h('p', { class: 'gtb-q-head' }, h('strong', {}, `第 ${i + 1} 題`), out, tag),
      h('div', { class: 'gtb-slide' }, minus, slider, plus),
      live);
    return { out, tag, slider, minus, plus, live, box };
  });
  const qs = h('div', { class: 'gtb-qs' }, ...cards.map((c) => c.box));

  // ---- 結果 ----
  const verdict = h('p', { class: 'gtb-verdict', 'aria-live': 'polite' });
  const focusPick = choiceGroup(
    Array.from({ length: Q }, (_, i) => ({ id: String(i), label: `第 ${i + 1} 題` })),
    { label: '要看哪一題的 8 個答案', value: '0', variant: 'seg', onChange: (id) => { if (id != null) { s.focus = Number(id); renderAll(); } } },
  );
  const focusLive = h('p', { class: 'gtb-live' });
  const bars = h('ul', { class: 'gtb-bars' });
  const res = h('div', { class: 'gtb-res' },
    h('p', { class: 'gtb-h' }, '這份題庫的結論'), verdict,
    h('p', { class: 'gtb-h' }, '一題的 8 個答案：每個答案的優勢（往右＝往上推，往左＝往下壓）'),
    focusPick.el, focusLive, bars,
    h('p', { class: 'gtb-fine' },
      '這是簡化的示意，不是實際訓練的結果：直接指定每題答對幾個，照第 05 節的公式算優勢＝（分數 − 組平均）÷ 組標準差，標準差用這 8 個分數直接算。'
      + '它只看得出每個答案被往哪邊推、推多少，看不出模型練完會變多好。'));

  // ---- 交代 AI ----
  const askText = () => `我要用 GRPO 訓練模型。準備題庫時請先這樣篩：每一題讓目前的模型抽 ${N} 個答案、對答案，記下答對幾個；`
    + `${N} 個全對或全錯的題先拿掉，只留有對有錯的題。做完交給我一張表：每一題答對幾個、留下還是拿掉；最後寫原本幾題、留下幾題。`;
  const askQuote = h('blockquote', {}, askText());
  const askLive = h('p', { class: 'gtb-live', 'aria-live': 'polite' });
  const ask = h('div', { class: 'gtb-ask' },
    h('div', { class: 'gtb-ask-head' }, h('p', {}, '可以直接貼給 AI 的交代'), copyButton(askText, { label: '複製這段交代' })),
    askQuote, askLive);

  // ---- 任務 ----
  const msList = h('ol', {});
  const msCount = h('p', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  reset.addEventListener('click', () => {
    s = fresh();
    flash.hidden = true;
    renderAll();
    guessBtns.querySelector('button')?.focus();
  });
  const ms = h('div', { class: 'gtb-ms' }, h('div', { class: 'gtb-ms-head' }, msCount, reset), msList);

  const tool = h('div', { class: 'gtb-tool' }, qs, flash, res, ask, ms);
  el.append(h('div', { class: 'gtb' }, guessBox, tool));

  // ---- 翻轉與任務 ----
  function summary() {
    const good = [];
    const bad = [];
    s.ks.forEach((k, i) => (calc(k).teach ? good : bad).push(i));
    return { good, bad };
  }

  function record(id, text) {
    if (s.done[id]) return null;
    s.done = { ...s.done, [id]: text };
    return { id, text };
  }

  function react(i, b, a) {
    const cb = calc(b);
    const ca = calc(a);
    const flipped = cb.teach !== ca.teach;
    const hits = [];
    const name = `第 ${i + 1} 題`;

    const why = ca.teach
        ? `答對 ${a} 個、答錯 ${ca.w} 個，組裡有高有低，答對的優勢 ${fmt(ca.up)}、答錯的 ${fmt(ca.down)}，比得出誰比較好。`
        : `${N} 個答案${kind(a)}，分數全一樣，每個答案的優勢都是 0，比不出誰比較好。`;
    if (flipped) {
      const r = record('flip', `${name}從答對 ${b} 個調到 ${a} 個，結論從「${verdictWord(cb.teach)}」變成「${verdictWord(ca.teach)}」。${why}`
        + '翻轉只發生在全錯、全對和有對有錯之間：只要組裡有對有錯，就教得到。');
      if (r) hits.push(r);
    }
    if (a === 0) s.seen0 = true;
    if (a === N) s.seen8 = true;
    if (s.seen0 && s.seen8) {
      const r = record('both', `全錯（0／${N}）和全對（${N}／${N}）你都調出來了：一個分數全是 0、一個全是 1，`
        + '但兩種都是整組同分，每個答案的優勢都是 0，結論一樣是「教不到」。錯的並不會因為全錯就被壓下去，因為沒有答對的可以比。'
        + '第 05 節說「全對的題什麼都教不了」，全錯的題也一樣。');
      if (r) hits.push(r);
    }
    const sum = summary();
    if (sum.good.length === Q) {
      const r = record('allGood', `4 題的答對數是 ${s.ks.join('、')}，每一題都有對有錯，4 題都教得到。`
        + `不管答對幾個，只要模型抽 ${N} 個答案時有時答對、有時答錯，這一題就教得到。`);
      if (r) hits.push(r);
    }
    if (sum.bad.length === Q) {
      const zeros = s.ks.filter((k) => k === 0).length;
      const r = record('allBad', `4 題的答對數是 ${s.ks.join('、')}：${zeros ? `${zeros} 題全錯` : ''}${zeros && zeros < Q ? '、' : ''}${zeros < Q ? `${Q - zeros} 題全對` : ''}，`
        + '4 題都教不到。整份題庫照樣跑完一輪訓練，卻沒有一題推得動模型，白花時間和算力。所以準備題庫時要先請 AI 篩掉這種題。');
      if (r) hits.push(r);
    }

    const kids = [];
    if (flipped) {
      kids.push(h('strong', {}, `${name}的結論翻轉了：${verdictWord(cb.teach)} → ${verdictWord(ca.teach)}`));
      if (!hits.some((x) => x.id === 'flip')) kids.push(h('br'), `答對 ${b} 個 → ${a} 個。${why}`);
    } else if (ca.teach) {
      kids.push(`${name}從答對 ${b} 個調到 ${a} 個，結論沒有翻轉，還是「教得到」：答對的優勢從 ${fmt(cb.up)} 變成 ${fmt(ca.up)}，答錯的從 ${fmt(cb.down)} 變成 ${fmt(ca.down)}。`
        + (ca.k < cb.k ? '答對的越少，每個答對的被推得越用力。' : '答對的越多，每個答錯的被壓得越用力。'));
    } else {
      kids.push(`${name}從${kind(b)}直接跳到${kind(a)}，兩頭都是整組同分，結論還是「教不到」。`);
    }
    if (hits.length) {
      kids.push(h('br'), h('strong', {}, '試出來了'));
      hits.forEach((x) => {
        kids.push(h('br'), `（${MISSIONS.find((m) => m.id === x.id).text}）`, h('br'), x.text);
      });
    }
    flash.hidden = false;
    flash.replaceChildren(...kids);

    // 控制項正下方那行用的短訊息：翻轉與否、這一步試出了哪些任務
    const short = flipped
      ? `${name}的結論翻轉了：${verdictWord(cb.teach)} → ${verdictWord(ca.teach)}。`
      : ca.teach
        ? `${name}從答對 ${b} 個調到 ${a} 個，結論沒有翻轉，還是「教得到」。`
        : `${name}從${kind(b)}跳到${kind(a)}，結論沒有翻轉，還是「教不到」。`;
    s.last = { i, short, hits: hits.map((x) => MISSIONS.find((m) => m.id === x.id).text) };
  }

  function overallShort(sum) {
    const g = sum.good.length;
    if (g === Q) return `整體：4 題都教得到（答對數 ${s.ks.join('、')}）。`;
    const badWhy = sum.bad.map((i) => `第 ${i + 1} 題${kind(s.ks[i])}`).join('、');
    if (g === 0) return `整體：4 題都教不到（${badWhy}）。`;
    return `整體：4 題裡 ${g} 題教得到、${Q - g} 題教不到（教不到：${badWhy}）。`;
  }

  // ---- 畫面 ----
  function renderAll() {
    const guessed = s.guess != null;
    tool.hidden = !guessed;
    guessBtns.querySelectorAll('button').forEach((b) => {
      b.disabled = guessed;
      b.setAttribute('aria-pressed', String(b.dataset.guess === s.guess));
    });
    if (guessed) {
      const right = s.guess === 'no';
      const picked = guessOpts.find((g) => g.id === s.guess).label;
      guessMsg.replaceChildren(
        s.retry ? h('strong', {}, '（看過答案之後的重答，不算數）') : h('strong', {}, right ? '猜對了：教不到。' : '其實教不到。'),
        s.retry ? ` 答案是教不到；你這次選的是「${picked}」。` : '',
        ` ${N} 個答案都答錯，分數全是 0，組平均也是 0；每個答案減掉組平均都是 0，優勢全是 0，沒有哪個答案比較好可以推，錯的也不會被壓下去。`
        + '下面的試算台一開始，第 1 題就是這個情況（答對 0 個）。換你自己拉每一題答對幾個，看結論什麼時候翻轉。',
      );
    } else {
      guessMsg.textContent = seen
        ? '你已經看過答案了，這次再選只是重來，不算猜對猜錯；選一個，下面會出現題庫試算台。'
        : '選一個答案，下面會出現題庫試算台。';
    }

    const sumNow = summary();
    const allLine = overallShort(sumNow);
    cards.forEach((c, i) => {
      const k = s.ks[i];
      const r = calc(k);
      c.slider.value = k;
      c.slider.setAttribute('aria-valuetext', `答對 ${k} 個`);
      c.out.textContent = `答對 ${k}／${N}（${kind(k)}）`;
      c.tag.textContent = verdictWord(r.teach);
      c.box.classList.toggle('is-bad', !r.teach);
      c.minus.disabled = k <= 0;
      c.plus.disabled = k >= N;
      const kids = [...line(r)];
      if (s.last && s.last.i === i) {
        kids.push(h('strong', { class: 'gtb-now' }, s.last.short));
        if (s.last.hits.length) kids.push(h('strong', { class: 'gtb-now' }, `試出來了：${s.last.hits.join('；')}（說明在下面的框）`));
      }
      kids.push(h('strong', { class: 'gtb-all' }, allLine));
      c.live.replaceChildren(...kids);
    });

    const sum = summary();
    const g = sum.good.length;
    verdict.className = `gtb-verdict${g === Q ? '' : g === 0 ? ' is-bad' : ' is-mid'}`;
    const badWhy = sum.bad.map((i) => `第 ${i + 1} 題${kind(s.ks[i])}`).join('、');
    if (g === Q) {
      verdict.replaceChildren(h('strong', {}, `4 題都教得到（答對數 ${s.ks.join('、')}）`),
        '每一題都有對有錯，組裡比得出誰比較好，每一題都推得動模型。');
    } else if (g === 0) {
      verdict.replaceChildren(h('strong', {}, '4 題都教不到'),
        `${badWhy}：每一題都整組同分，沒有一題推得動模型。`);
    } else {
      verdict.replaceChildren(h('strong', {}, `4 題裡 ${g} 題教得到、${Q - g} 題教不到`),
        `教得到：${list(sum.good)}。教不到：${badWhy}，整組同分，優勢全是 0，該從題庫拿掉。`);
    }

    if (focusPick.value !== String(s.focus)) focusPick.set(String(s.focus));
    const f = calc(s.ks[s.focus]);
    focusLive.replaceChildren(`第 ${s.focus + 1} 題：答對 ${f.k} 個、答錯 ${f.w} 個，組平均 ${f.mean.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')}。→ `,
      h('strong', {}, f.teach ? `答對的每個 ${fmt(f.up)}，答錯的每個 ${fmt(f.down)}。` : '8 條長條都是 0，沒有一個被推動。'));
    const scale = 3;
    bars.replaceChildren(...Array.from({ length: N }, (_, j) => {
      const ok = j < f.k;
      const adv = ok ? f.up : f.down;
      const pct = Math.min(50, (Math.abs(adv) / scale) * 50);
      return h('li', { class: 'gtb-bar' },
        h('span', {}, `答案 ${j + 1} ${ok ? '✓ 1 分' : '✗ 0 分'}`),
        h('div', { class: 'gtb-track', 'aria-hidden': 'true' },
          pct > 0 ? h('div', { class: `gtb-fill ${adv > 0 ? 'is-up' : 'is-down'}`, style: `width:${pct}%` }) : null),
        h('span', {}, fmt(adv)));
    }));

    askLive.replaceChildren(
      '照這個規則，你上面這份題庫會',
      h('strong', {}, sum.good.length ? `留下${list(sum.good)}` : '一題都留不下'),
      sum.bad.length ? (sum.good.length ? `，拿掉${list(sum.bad)}。` : `，${Q} 題都拿掉。`) : '，一題都不用拿掉。',
      ' 收到 AI 的表時，看「留下」的題裡有沒有寫著答對 0 個或 8 個的；有的話就是沒照規則篩，請它重篩。',
    );

    const seenBits = [s.seen0 ? '全錯 ✓' : '全錯 ○', s.seen8 ? '全對 ✓' : '全對 ○'].join('、');
    const doneN = MISSIONS.filter((m) => s.done[m.id]).length;
    msCount.textContent = `試出的情況：${doneN}／${MISSIONS.length}`;
    msList.replaceChildren(...MISSIONS.map((m) => {
      const dn = s.done[m.id];
      return h('li', { class: dn ? 'is-done' : '' },
        h('span', { class: 'gtb-st' }, dn ? '✓ 做到了' : '○ 還沒'), m.text,
        m.id === 'both' && !dn ? h('p', {}, `你調出過的：${seenBits}`) : null,
        dn ? h('p', {}, `你做到的那一步：${dn}`) : null);
    }));
  }

  renderAll();
}
