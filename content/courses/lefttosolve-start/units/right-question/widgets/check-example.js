// 驗 AI 給的例子：五組練習用的示意例子。讀者自己做三項檢查（加起來是不是大於 2 的偶數、
// 兩個數是不是都是奇數、兩個數是不是都是質數），畫面照讀者的檢查算出「收下」或「請它換一個」，
// 每一項答完就有說明，下方的分類跟著更新。例子是我們寫的，有幾組故意不合格（畫面上有寫明）。

const EXAMPLES = [
  { id: 'e1', a: 1, b: 7 },
  { id: 'e2', a: 3, b: 5 },
  { id: 'e3', a: 9, b: 15 },
  { id: 'e4', a: 2, b: 7 },
  { id: 'e5', a: 1, b: 1 },
];

const isPrime = (n) => {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
};
const isOdd = (n) => n % 2 === 1;

// 把一個數拆成兩個比它小的數相乘（拆不開就回 null）
function split(n) {
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return [d, n / d];
  return null;
}
function splitText(n) {
  if (n < 2) return `${n}：質數要比 1 大，所以 ${n} 不是質數。`;
  const s = split(n);
  if (s) return `${n}＝${s[0]}×${s[1]}：拆得開，不是質數。`;
  return `${n}：只能寫成 1×${n}，拆不開，是質數。`;
}

const CHECKS = [
  { id: 'sum', q: '兩個數加起來，是大於 2 的偶數嗎？', hint: '乙和甲說的，都是大於 2 的偶數。' },
  { id: 'odd', q: '兩個數都是奇數嗎？', hint: '這一項是，例子才在乙算數。' },
  { id: 'prime', q: '兩個數都是質數嗎？', hint: '這一項是，例子在甲也算數，就不合格。' },
];

function truth(ex) {
  const s = ex.a + ex.b;
  return {
    sum: s > 2 && s % 2 === 0,
    odd: isOdd(ex.a) && isOdd(ex.b),
    prime: isPrime(ex.a) && isPrime(ex.b),
  };
}
const keepOf = (t) => t.sum && t.odd && !t.prime;

// 每一項的說明（不論讀者答對答錯，都附上算出來的根據）
function reason(ex, id) {
  const { a, b } = ex;
  const s = a + b;
  if (id === 'sum') {
    if (s % 2 === 1) return `${a}＋${b}＝${s}，${s} 是奇數，不是偶數。`;
    if (s <= 2) return `${a}＋${b}＝${s}，是偶數，可是沒有大於 2。`;
    return `${a}＋${b}＝${s}，是大於 2 的偶數。`;
  }
  if (id === 'odd') {
    const even = [a, b].filter((n) => !isOdd(n));
    if (even.length) return `${[...new Set(even)].join('、')} 是偶數，所以不是兩個都是奇數。`;
    return a === b ? `${a} 是奇數，用了兩次，兩個都是奇數。` : `${a} 和 ${b} 都是奇數。`;
  }
  const nums = a === b ? [a] : [a, b];
  const bad = nums.filter((n) => !isPrime(n));
  if (bad.length) return `${bad.map(splitText).join('')}所以不是兩個都是質數。`;
  const s2 = a + b;
  return `${nums.map(splitText).join('')}兩個都是質數${s2 > 2 && s2 % 2 === 0 ? `，${a}＋${b} 在甲也算數` : ''}。`;
}

const CSS = `
.cx { display: grid; gap: .9rem; }
.cx p { margin: 0; }
.cx-intro { font-size: .92rem; color: var(--ac-fg-muted); }
.cx .ac-btn, .cx .ac-choice__btn { min-height: 44px; }
.cx .ac-choice__btn { min-width: 4.5rem; }
.cx-pair { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .6rem .75rem; background: var(--ac-surface); display: grid; gap: .3rem; }
.cx-pair p { overflow-wrap: anywhere; }
.cx-pair mark { background: var(--ac-mark-soft); color: inherit; border-radius: 3px; padding: 0 2px; }
.cx-need { font-size: .92rem; }
.cx-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .7rem .8rem; display: grid; gap: .7rem; background: var(--ac-bg); }
.cx-card h4 { margin: 0; font-size: 1rem; }
.cx-nums { font-size: 1.35rem; font-weight: 700; letter-spacing: .04em; }
.cx-row { display: grid; gap: .4rem; border-top: 1px solid var(--ac-border); padding-top: .6rem; }
.cx-row > p:first-child { font-weight: 600; }
.cx-hint { font-size: .88rem; color: var(--ac-fg-muted); }
.cx-tools { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.cx-split { font-size: .92rem; min-height: 1.3em; }
.cx-verdict { border-top: 2px solid var(--ac-border-strong); padding-top: .6rem; display: grid; gap: .4rem; }
.cx-verdict b { font-size: 1rem; }
.cx-sum { display: grid; gap: .45rem; }
.cx-sum h4 { margin: 0; }
.cx-bins { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: .5rem; }
.cx-bin { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .5rem .6rem; background: var(--ac-bg); }
.cx-bin b { display: block; font-size: .9rem; }
.cx-bin span { color: var(--ac-fg-muted); font-size: .92rem; }
.cx-score { font-weight: 700; }
`;

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [a[i], a[k]] = [a[k], a[i]];
  }
  return a;
}

export function mount(el, ctx) {
  const { h, choiceGroup, note } = ctx.lib;
  ctx.css(CSS);

  const valid = (v) => v && typeof v === 'object'
    && Object.values(v).every((r) => r && typeof r === 'object' && Object.values(r).every((x) => x === 'yes' || x === 'no'));
  const store = ctx.persist('checks', { default: {}, validate: valid, version: 1 });
  const answers = JSON.parse(JSON.stringify(store.get()));
  const order = shuffle(EXAMPLES);
  const names = Object.fromEntries(order.map((ex, i) => [ex.id, `例子 ${i + 1}`]));
  const yesNo = shuffle([{ id: 'yes', label: '是' }, { id: 'no', label: '不是' }]);
  let cur = order[0].id;

  const intro = h('p', { class: 'cx-intro' },
    '下面五組數，是我們為了練習寫的示意例子，不是哪個 AI 真的給過的；其中有幾組是我們故意放的、不合格的例子。每一組都照三項檢查，畫面會照你的檢查算出要收下，還是請它換一個。');
  const pair = h('div', { class: 'cx-pair' },
    h('p', {}, '甲：每個大於 2 的偶數，都能寫成兩個', h('mark', {}, '質數'), '相加。'),
    h('p', {}, '乙：每個大於 2 的偶數，都能寫成兩個', h('mark', {}, '奇數'), '相加。'),
    h('p', { class: 'cx-need' }, '要的例子：兩個數相加，在乙算數（加起來是大於 2 的偶數，兩個都是奇數），在甲不算數（兩個不都是質數）。'));

  const doneOf = (id) => CHECKS.every((c) => answers[id]?.[c.id]);
  const keepByReader = (id) => {
    const r = answers[id];
    return r.sum === 'yes' && r.odd === 'yes' && r.prime === 'no';
  };
  const badge = (ex) => (doneOf(ex.id) ? (keepByReader(ex.id) === keepOf(truth(ex)) ? '✓' : '✗') : null);
  const tabItems = () => order.map((ex) => ({ id: ex.id, label: names[ex.id], badge: badge(ex) }));
  const tabs = choiceGroup(tabItems(), {
    label: '選一組例子', value: cur, onChange: (id) => { if (id) { cur = id; renderCard(); } },
  });

  const body = h('div', {});
  const bins = h('div', { class: 'cx-bins' });
  const score = h('p', { class: 'cx-score', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    for (const k of Object.keys(answers)) delete answers[k];
    store.reset();
    cur = order[0].id;
    tabs.setItems(tabItems());
    tabs.set(cur);
    renderCard();
    renderSummary();
  } }, '全部重來');
  const sum = h('div', { class: 'cx-sum' }, h('h4', {}, '照你的檢查'), bins, score, h('div', {}, reset));
  el.append(h('div', { class: 'cx' }, intro, pair, tabs.el, body, sum));
  renderCard();
  renderSummary();

  function renderCard() {
    const ex = EXAMPLES.find((x) => x.id === cur);
    const t = truth(ex);
    const mine = (answers[ex.id] ||= {});

    const verdict = h('div', { class: 'cx-verdict', 'aria-live': 'polite' });
    const paintVerdict = () => {
      if (!doneOf(ex.id)) {
        const left = CHECKS.filter((c) => !mine[c.id]).length;
        verdict.replaceChildren(h('p', { class: 'cx-hint' }, `還有 ${left} 項沒檢查。三項都做完，這裡會照你的檢查算出結論。`));
        return;
      }
      const keep = keepByReader(ex.id);
      const failed = CHECKS.map((c, i) => ({ c, i })).filter(({ c }) => (c.id === 'prime' ? mine[c.id] === 'yes' : mine[c.id] === 'no'));
      const line = keep
        ? '照你的檢查：在乙算數、在甲不算數，這個例子可以收下。'
        : `照你的檢查：第 ${failed.map(({ i }) => i + 1).join('、')} 項不符合，把算出來的結果貼回去，請它換一個例子。`;
      const right = keep === keepOf(t);
      const why = keepOf(t)
        ? `${ex.a} 和 ${ex.b} 加起來是大於 2 的偶數，兩個都是奇數，可是不都是質數：在乙算數，在甲不算數，正是要的例子。`
        : `${CHECKS.filter((c) => (c.id === 'prime' ? t[c.id] : !t[c.id])).map((c) => reason(ex, c.id)).join('')}這個例子說明不了「證明了乙，不代表證明了甲」，要請它換一個。`;
      const fb = note({ tone: right ? 'ok' : 'warn' });
      fb.say(`<strong>${right ? '結論對了。' : '結論不對。'}</strong>${why}`, right ? 'ok' : 'warn');
      verdict.replaceChildren(h('b', {}, line), fb);
    };

    const rows = CHECKS.map((c, i) => {
      const fb = h('div', {});
      const show = () => {
        if (!mine[c.id]) { fb.replaceChildren(); return; }
        const ok = (mine[c.id] === 'yes') === t[c.id];
        const n = note({ tone: ok ? 'ok' : 'warn' });
        n.say(`<strong>${ok ? '對。' : '再看一次。'}</strong>${reason(ex, c.id)}`, ok ? 'ok' : 'warn');
        fb.replaceChildren(n);
      };
      const group = choiceGroup(yesNo, {
        label: `第 ${i + 1} 項：${c.q}`, value: mine[c.id] ?? null,
        onChange: (id) => {
          if (!id) return;
          mine[c.id] = id;
          store.set(JSON.parse(JSON.stringify(answers)));
          show();
          paintVerdict();
          tabs.setItems(tabItems());
          tabs.set(cur);
          renderSummary();
        },
      });
      const extra = [];
      if (c.id === 'prime') {
        const out = h('p', { class: 'cx-split', 'aria-live': 'polite' });
        const nums = ex.a === ex.b ? [ex.a] : [ex.a, ex.b];
        const shown = new Set();
        extra.push(h('div', { class: 'cx-tools' },
          ...nums.map((n) => h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
            shown.add(n);
            out.textContent = nums.filter((x) => shown.has(x)).map(splitText).join(' ');
          } }, `拆拆看 ${n}`))), out);
      }
      show();
      return h('div', { class: 'cx-row' },
        h('p', {}, `${i + 1}. ${c.q}`),
        h('p', { class: 'cx-hint' }, c.hint),
        ...extra,
        group.el, fb);
    });

    body.replaceChildren(h('div', { class: 'cx-card' },
      h('h4', {}, `${names[ex.id]}（示意）`),
      h('p', {}, '它給的兩個數：'),
      h('p', { class: 'cx-nums' }, `${ex.a} 和 ${ex.b}`),
      ...rows, verdict));
    paintVerdict();
  }

  function renderSummary() {
    const keepList = order.filter((ex) => doneOf(ex.id) && keepByReader(ex.id)).map((ex) => names[ex.id]);
    const swapList = order.filter((ex) => doneOf(ex.id) && !keepByReader(ex.id)).map((ex) => names[ex.id]);
    bins.replaceChildren(
      h('div', { class: 'cx-bin' }, h('b', {}, '收下這個例子'), h('span', {}, keepList.length ? keepList.join('、') : '（還沒有）')),
      h('div', { class: 'cx-bin' }, h('b', {}, '請它換一個例子'), h('span', {}, swapList.length ? swapList.join('、') : '（還沒有）')));
    const done = order.filter((ex) => doneOf(ex.id));
    const right = done.filter((ex) => keepByReader(ex.id) === keepOf(truth(ex))).length;
    score.textContent = done.length < order.length
      ? `檢查完 ${done.length} 組，結論對了 ${right} 組。`
      : right === order.length
        ? '五組都判斷對了：兩組可以收下，三組要請它換一個。'
        : `五組都檢查完了，結論對了 ${right} 組。標 ✗ 的那幾組再點開看一次說明。`;
  }
}
