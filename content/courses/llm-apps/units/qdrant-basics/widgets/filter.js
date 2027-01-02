// 04 節：只看飲料時，「先篩再排」和「撈前幾名再丟掉不合的」差在哪。
// 讀者調查詢的甜／酸／辣、開關「只看飲料」、調撈前幾名，兩欄即時列出各拿回哪幾筆與分數。
// 資料與算法只取自本單元：開頭口味圖的同一組八道菜（legacy.js 的 DISHES）、Cosine（只看方向）。
// 查「酸辣」(0.20, 0.70, 0.90) 算出的分數與 01、02 節的實測一致：酸辣粉 0.995、泰式酸辣湯 0.982、麻辣鍋 0.898；
// 只看飲料時檸檬紅茶 0.60、蜂蜜檸檬 0.50、珍珠奶茶 0.24。
// 「撈前幾名再丟」是 02 節拿來對照、Qdrant 不採用的做法（可能一筆都不剩）。互動裡寫明這是簡化的示意，不是實測。
// 不引入新的名詞、參數名；兩題小題的選項每次載入都打亂，三個選項字數相近。

const DISHES = [
  { name: '珍珠奶茶', v: [0.90, 0.10, 0.00], drink: true },
  { name: '檸檬紅茶', v: [0.50, 0.80, 0.00], drink: true },
  { name: '蜂蜜檸檬', v: [0.80, 0.60, 0.00], drink: true },
  { name: '焦糖布丁', v: [0.95, 0.05, 0.00], drink: false },
  { name: '糖醋排骨', v: [0.70, 0.60, 0.10], drink: false },
  { name: '泰式酸辣湯', v: [0.20, 0.80, 0.70], drink: false },
  { name: '酸辣粉', v: [0.10, 0.70, 0.80], drink: false },
  { name: '麻辣鍋', v: [0.10, 0.20, 0.95], drink: false },
];
const DRINKS = DISHES.filter((d) => d.drink).length;
const CANON = { sw: 20, so: 70, sp: 90 };
const TASTES = [
  { key: 'sw', label: '甜' },
  { key: 'so', label: '酸' },
  { key: 'sp', label: '辣' },
];

const GUESS = [
  { id: 'zero', t: '一筆都不剩' },
  { id: 'one', t: '只剩 1 筆' },
  { id: 'all', t: '3 筆都在' },
];

const QUIZ = [
  {
    id: 'score',
    q: '只看飲料、查「酸辣」，先篩再排的第一名是檸檬紅茶，分數約 0.60，比不加條件時第一名的 0.995 低很多。這代表什麼？',
    options: [
      { k: 'a', t: '飲料裡它就是最接近的一筆', ok: true,
        why: '02 節：分數是相對的。上面打開「只看飲料」就看得到：八道菜裡沒有飲料真的辣，所以第一名分數不高，但在飲料裡它確實最接近。' },
      { k: 'b', t: '查詢出錯了，要重新查一次',
        why: '查詢沒有錯：同一句查詢只在飲料裡排，排出來就是這樣。上面調回「酸辣」、打開「只看飲料」，得到的是同一個結果。' },
      { k: 'c', t: '分數太低，應該直接丟掉',
        why: '分數是相對的，門檻要看資料。把它丟掉，使用者要的飲料就一筆都拿不到了。' },
    ],
  },
  {
    id: 'check',
    q: '你請 AI 做「只看飲料、拿回 3 筆」的查詢，再用離飲料很遠的「酸辣」去驗收。看到哪一種結果，才算它是先篩再排？',
    options: [
      { k: 'a', t: '拿回 3 筆，全都是飲料', ok: true,
        why: '上面調回「酸辣」、打開「只看飲料」、撈前 3 名就看得到：先篩再排照樣拿回 3 筆飲料。' },
      { k: 'b', t: '一筆都沒拿回，也沒報錯',
        why: '這是「撈前 3 名再丟」的樣子：最像酸辣的前 3 名全是食物，丟完一筆不剩。先篩再排不會這樣。' },
      { k: 'c', t: '拿回 3 筆，其中有食物',
        why: '只看飲料卻混進食物，代表條件根本沒有套上。兩種做法留下來的都只會是飲料。' },
    ],
  },
];

const CSS = `
.qf { display: grid; gap: .8rem; color: var(--ac-fg); }
.qf p { margin: 0; line-height: 1.7; }
.qf-box { display: grid; gap: .6rem; padding: .75rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius);
  background: var(--ac-bg-elev, var(--ac-surface)); min-width: 0; }
.qf-h { font-weight: 700; }
.qf .ac-choice__btn { min-height: 40px; min-width: 44px; }
.qf-guess { display: flex; flex-wrap: wrap; gap: .4rem; }
.qf-chip { min-height: 40px; padding: .35rem .8rem; border: 1px solid var(--ac-border); border-radius: 999px;
  background: var(--ac-surface); color: var(--ac-fg); font: inherit; font-size: .92rem; cursor: pointer; }
.qf-chip[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); font-weight: 700; }
.qf-chip:focus-visible, .qf-opt:focus-visible, .qf-step:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.qf-ctl { display: grid; gap: .3rem; min-width: 0; }
.qf-lab { font-size: .9rem; color: var(--ac-fg-muted); }
.qf-lab b { color: var(--ac-fg); font-variant-numeric: tabular-nums; }
.qf-live { font-size: .9rem; padding: .15rem 0 .1rem .6rem; border-left: 3px solid var(--ac-accent); }
.qf-slide { display: grid; grid-template-columns: 2.6rem 1fr auto; gap: .5rem; align-items: center; }
.qf-slide.has-step { grid-template-columns: auto 1fr auto; }
.qf-slide input[type="range"] { width: 100%; min-height: 36px; accent-color: var(--ac-accent); }
.qf-slide output { font-variant-numeric: tabular-nums; font-weight: 700; min-width: 2.6rem; text-align: right; }
.qf-step { min-width: 40px; min-height: 40px; padding: 0; }
.qf-reset-q { justify-self: start; }
.qf-cols { display: grid; gap: .6rem; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); }
.qf-col { display: grid; gap: .4rem; align-content: start; padding: .6rem; border: 1px solid var(--ac-border);
  border-radius: var(--ac-radius-sm); background: var(--ac-surface); min-width: 0; }
.qf-col-h { font-weight: 700; font-size: .95rem; }
.qf-count { font-size: .9rem; font-weight: 700; }
.qf-count[data-tone="ok"] { color: var(--ac-ok); }
.qf-count[data-tone="bad"] { color: var(--ac-danger); }
.qf-list { display: grid; gap: .25rem; margin: 0; padding: 0; list-style: none; }
.qf-item { display: grid; grid-template-columns: 1fr auto; gap: .5rem; font-size: .9rem; padding: .25rem .45rem;
  border-radius: var(--ac-radius-sm); border-left: 3px solid var(--ac-accent); background: var(--ac-bg, transparent); }
.qf-item.is-drop { border-left-color: var(--ac-danger); color: var(--ac-fg-muted); }
.qf-item.is-drop .qf-name { text-decoration: line-through; }
.qf-item .qf-sc { font-variant-numeric: tabular-nums; }
.qf-empty { font-size: .9rem; color: var(--ac-danger); font-weight: 700; }
.qf-msg { padding: .55rem .7rem; border-radius: var(--ac-radius-sm); border: 1px solid var(--ac-border); line-height: 1.7; }
.qf-msg[data-tone="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.qf-msg[data-tone="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.qf-msg[data-tone="warn"] { border-color: var(--ac-warn); background: var(--ac-warn-soft, var(--ac-surface)); }
.qf-tasks { display: grid; gap: .2rem; margin: 0; padding: 0; list-style: none; font-size: .9rem; }
.qf-tasks li[data-done="true"] { color: var(--ac-ok); font-weight: 700; }
.qf-note { font-size: .85rem; color: var(--ac-fg-muted); }
.qf-opts { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.qf-opt { display: grid; grid-template-columns: 1.3rem 1fr; gap: .4rem; width: 100%; min-height: 44px; padding: .5rem .7rem;
  text-align: left; font: inherit; line-height: 1.6; color: var(--ac-fg); border: 1px solid var(--ac-border);
  border-radius: var(--ac-radius-sm); background: var(--ac-surface); cursor: pointer; }
.qf-opt[aria-disabled="true"] { cursor: default; }
.qf-opt.is-right { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.qf-opt.is-wrong { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.qf-why { display: block; margin-top: .2rem; font-size: .9rem; }
.qf-foot { display: flex; justify-content: flex-end; }
`;

function shuffle(a) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

const cosine = (a, b) => {
  const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const na = Math.hypot(...a);
  const nb = Math.hypot(...b);
  return na && nb ? d / (na * nb) : 0;
};
const f2 = (x) => (x / 100).toFixed(2);
const f3 = (x) => x.toFixed(3);

// 依目前的查詢與條件，算出兩種做法各拿回什麼。
export function compute(q, drinkOnly, n) {
  const zero = q.every((x) => x === 0);
  const ranked = DISHES.map((d) => ({ ...d, s: cosine(q, d.v) })).sort((a, b) => b.s - a.s);
  const overall = ranked.slice(0, n);
  const first = ranked.filter((d) => !drinkOnly || d.drink).slice(0, n);             // 先篩再排
  const kept = overall.filter((d) => !drinkOnly || d.drink);                         // 撈前 n 名再丟
  const drinkRanks = ranked.map((d, i) => (d.drink ? i + 1 : 0)).filter(Boolean);
  const needAll = drinkRanks[Math.min(n, DRINKS) - 1];                              // 要撈到第幾名，丟完才會和先篩再排一樣多
  return { zero, ranked, overall, first, kept, firstDrinkRank: drinkRanks[0], needAll };
}

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  const store = ctx.persist('filter', {
    default: { guess: null, sw: CANON.sw, so: CANON.so, sp: CANON.sp, drink: false, n: 3,
      seenZero: false, seenSame: false, seenCanon: false, picks: {} },
    validate: (v) => v && typeof v.drink === 'boolean'
      && ['sw', 'so', 'sp'].every((k) => Number.isInteger(v[k]) && v[k] >= 0 && v[k] <= 100)
      && Number.isInteger(v.n) && v.n >= 1 && v.n <= DISHES.length
      && v.picks && typeof v.picks === 'object',
    version: 1,
  });
  let st = store.get();
  const save = () => store.set(st);
  const guessOrder = shuffle(GUESS);
  const orders = Object.fromEntries(QUIZ.map((qz) => [qz.id, shuffle(qz.options)]));

  el.append(h('style', {}, CSS));

  // ① 先猜
  const guessBtns = guessOrder.map((g) => h('button', {
    type: 'button', class: 'qf-chip', 'data-id': g.id,
    onclick: () => { st.guess = g.id; save(); render(false); },
  }, g.t));
  const guessMsg = h('p', { class: 'qf-note', 'aria-live': 'polite' });
  const guessBox = h('div', { class: 'qf-box' },
    h('p', { class: 'qf-h' }, '① 先猜：查「酸辣」（甜 0.20、酸 0.70、辣 0.90），只看飲料。如果先撈最像的前 3 名，再把不是飲料的丟掉，會剩幾筆？'),
    h('div', { class: 'qf-guess', role: 'group', 'aria-label': '你的猜測' }, guessBtns),
    guessMsg);

  // ② 動手調
  const tasteInputs = {};
  const tasteOuts = {};
  const tasteRows = TASTES.map(({ key, label }) => {
    const out = h('output', {});
    const input = h('input', { type: 'range', min: 0, max: 100, step: 5, value: st[key], 'aria-label': `查詢的${label}` });
    input.addEventListener('input', () => { st[key] = Number(input.value); render(true); });
    tasteInputs[key] = input;
    tasteOuts[key] = out;
    return h('div', { class: 'qf-slide' }, h('span', { class: 'qf-lab' }, label), input, out);
  });
  const tasteLive = h('p', { class: 'qf-live', 'aria-live': 'polite' });
  const backBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm qf-reset-q', onclick: () => {
    Object.assign(st, CANON);
    TASTES.forEach(({ key }) => { tasteInputs[key].value = st[key]; });
    render(true);
  } }, '調回「酸辣」');

  const drinkPick = choiceGroup([{ id: 'off', label: '不加條件' }, { id: 'on', label: '只看飲料' }], {
    label: '要不要只看飲料', variant: 'seg', value: st.drink ? 'on' : 'off',
    onChange: (id) => { if (!id) return; st.drink = id === 'on'; render(true); },
  });
  const drinkLive = h('p', { class: 'qf-live', 'aria-live': 'polite' });

  const nOut = h('b', {});
  const nInput = h('input', { type: 'range', min: 1, max: DISHES.length, step: 1, value: st.n, 'aria-label': '撈前幾名' });
  const setN = (v) => { st.n = Math.max(1, Math.min(DISHES.length, v)); nInput.value = st.n; render(true); };
  nInput.addEventListener('input', () => setN(Number(nInput.value)));
  const nMinus = h('button', { type: 'button', class: 'ac-btn ac-btn--sm qf-step', 'aria-label': '撈前幾名：少一名', onclick: () => setN(st.n - 1) }, '−');
  const nPlus = h('button', { type: 'button', class: 'ac-btn ac-btn--sm qf-step', 'aria-label': '撈前幾名：多一名', onclick: () => setN(st.n + 1) }, '＋');
  const nLive = h('p', { class: 'qf-live', 'aria-live': 'polite' });

  const colA = h('div', { class: 'qf-col' });
  const colB = h('div', { class: 'qf-col' });
  const msg = h('p', { class: 'qf-msg', 'aria-live': 'polite' });
  const tasks = h('ul', { class: 'qf-tasks', 'aria-label': '你試出來的' });

  const workBox = h('div', { class: 'qf-box' },
    h('p', { class: 'qf-h' }, '② 動手調：開頭那張口味圖的八道菜，兩種做法並排'),
    h('div', { class: 'qf-ctl' }, h('span', { class: 'qf-lab' }, '查詢的口味（0 到 1）'), ...tasteRows, backBtn, tasteLive),
    h('div', { class: 'qf-ctl' }, h('span', { class: 'qf-lab' }, '條件'), drinkPick.el, drinkLive),
    h('div', { class: 'qf-ctl' },
      h('span', { class: 'qf-lab' }, '撈前幾名：', nOut),
      h('div', { class: 'qf-slide has-step' }, nMinus, nInput, nPlus),
      nLive),
    h('div', { class: 'qf-cols' }, colA, colB),
    msg, tasks,
    h('p', { class: 'qf-note' }, '這是簡化的示意，不是實測：只用開頭那張口味圖的八道菜，照 Cosine（只看方向）算分數；「撈前幾名再丟」是 02 節拿來對照、Qdrant 不採用的做法。查「酸辣」的分數和 01、02 節的實測一樣。'));

  // ③ 兩題小題
  const quizBox = h('div', { class: 'qf-box' });

  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    store.reset(); st = store.get();
    TASTES.forEach(({ key }) => { tasteInputs[key].value = st[key]; });
    drinkPick.set(st.drink ? 'on' : 'off');
    nInput.value = st.n;
    render(false);
  } }, '重來');

  el.append(h('div', { class: 'qf' }, guessBox, workBox, quizBox, h('div', { class: 'qf-foot' }, reset)));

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
          type: 'button', class: `qf-opt${cls}`, 'aria-disabled': solved || picked ? 'true' : null,
          'data-k': `${qz.id}-${o.k}`,
          onclick: () => {
            if (solved || picked) return;
            st.picks[qz.id] = [...picks, o.k];
            save();
            renderQuiz();
            quizBox.querySelector(`[data-k="${qz.id}-${o.k}"]`)?.focus();
          },
        },
        h('span', { 'aria-hidden': 'true' }, mark),
        h('span', {},
          show ? h('span', { class: 'ac-sr-only' }, o.ok ? '正確：' : (picked ? '你選過，不對：' : '不是這個：')) : null,
          o.t,
          show ? h('span', { class: 'qf-why' }, o.why) : null)));
      });
      return h('div', { style: { display: 'grid', gap: '.4rem' } },
        h('p', {}, `${qi + 1}. ${qz.q}`),
        h('ul', { class: 'qf-opts' }, opts),
        picks.length && !solved ? h('p', { class: 'qf-note' }, '還不是這個，原因寫在你選的選項下面。可以回上面調一調，再選一個。') : null);
    });
    quizBox.replaceChildren(h('p', { class: 'qf-h' }, '③ 調完之後，回答兩個問題'), ...items);
  }

  const item = (d, drop) => h('li', { class: `qf-item${drop ? ' is-drop' : ''}` },
    h('span', { class: 'qf-name' }, drop ? `${d.name}（不是飲料，丟掉）` : d.name),
    h('span', { class: 'qf-sc' }, f3(d.s)));

  // moved：這次 render 是不是讀者動了控制項（一載入不算試出來）
  function render(moved) {
    const q = [st.sw / 100, st.so / 100, st.sp / 100];
    const n = st.n;
    const r = compute(q, st.drink, n);
    const canon = st.sw === CANON.sw && st.so === CANON.so && st.sp === CANON.sp;

    TASTES.forEach(({ key, label }) => {
      tasteOuts[key].textContent = f2(st[key]);
      tasteInputs[key].setAttribute('aria-valuetext', `${label} ${f2(st[key])}`);
    });
    nOut.textContent = `前 ${n} 名`;
    nInput.setAttribute('aria-valuetext', `前 ${n} 名`);
    nMinus.disabled = n <= 1;
    nPlus.disabled = n >= DISHES.length;

    // 控制項正下方的一行
    tasteLive.textContent = r.zero
      ? '三個口味都是 0：這個查詢沒有方向，沒辦法比像不像。'
      : `${canon ? '這是課文的「酸辣」查詢。' : ''}八道裡最像的是：${r.ranked[0].name}（${f3(r.ranked[0].s)}）`;
    drinkLive.textContent = st.drink
      ? `只看飲料：八道裡只有 ${DRINKS} 筆是飲料（珍珠奶茶、檸檬紅茶、蜂蜜檸檬）。`
      : '不加條件：八道菜全部一起比。';
    const drinksInTop = r.overall.filter((d) => d.drink).length;
    nLive.textContent = r.zero ? '先把任一個口味拉起來。' : `最像的前 ${n} 名裡，飲料有 ${drinksInTop} 筆。`;

    // 兩欄結果
    if (r.zero) {
      colA.replaceChildren(h('p', { class: 'qf-col-h' }, '先篩再排'), h('p', { class: 'qf-note' }, '沒有方向，排不出來。'));
      colB.replaceChildren(h('p', { class: 'qf-col-h' }, '撈前幾名再丟'), h('p', { class: 'qf-note' }, '沒有方向，排不出來。'));
    } else {
      const M = r.first.length;
      const K = r.kept.length;
      colA.replaceChildren(
        h('p', { class: 'qf-col-h' }, st.drink ? '先篩再排：只在飲料裡找最像的' : '先篩再排（沒有條件，不用篩）'),
        h('p', { class: 'qf-count', 'data-tone': 'ok' }, `拿回 ${M} 筆`),
        h('ol', { class: 'qf-list' }, r.first.map((d) => item(d, false))));
      colB.replaceChildren(
        h('p', { class: 'qf-col-h' }, st.drink ? `撈最像的前 ${n} 名，再丟掉不是飲料的` : `撈最像的前 ${n} 名（沒有條件，不用丟）`),
        h('p', { class: 'qf-count', 'data-tone': K < M ? 'bad' : 'ok' }, `${st.drink ? '丟完剩' : '拿回'} ${K} 筆`),
        h('ol', { class: 'qf-list' }, r.overall.map((d) => item(d, st.drink && !d.drink))),
        ...(K === 0 ? [h('p', { class: 'qf-empty' }, '一筆都不剩')] : []));
    }

    // 記下讀者試過的翻轉（一載入不算）
    if (moved && !r.zero && st.drink) {
      if (r.kept.length === 0) st.seenZero = true;
      if (r.kept.length === r.first.length) st.seenSame = true;
      if (canon && n === 3) st.seenCanon = true;
    }
    save();

    // 說明：全部從目前的狀態算出來
    if (r.zero) {
      msg.dataset.tone = 'warn';
      msg.textContent = '三個口味都是 0，Cosine 只看方向，這個查詢沒有方向可比，兩種做法都排不出東西。把任一個口味拉起來。';
    } else if (!st.drink) {
      msg.dataset.tone = 'warn';
      msg.textContent = `沒加條件：兩種做法拿回的一模一樣，都是最像的前 ${n} 名。把條件切到「只看飲料」，看兩欄差在哪。`;
    } else {
      const M = r.first.length;
      const K = r.kept.length;
      const topAll = r.ranked[0];
      const topDrink = r.first[0];
      if (K === M) {
        msg.dataset.tone = 'ok';
        msg.textContent = n >= DISHES.length
          ? `撈前 ${n} 名就是八道全撈，丟完剩下的正好是全部 ${DRINKS} 筆飲料，所以兩種做法一樣。`
          : `這次兩種做法拿回的一樣：最像的前 ${n} 名裡，已經有飲料裡最像的 ${M} 筆。換一個離飲料遠一點的查詢${st.sp < 80 ? '（例如把辣拉高）' : ''}，同樣撈前 ${n} 名，丟完就可能不夠。`;
      } else if (K === 0) {
        msg.dataset.tone = 'bad';
        const low = topAll.s - topDrink.s > 0.0005
          ? `先篩再排照樣拿回 ${M} 筆飲料；第一名${topDrink.name}只有 ${f3(topDrink.s)}，比不加條件時的第一名${topAll.name}（${f3(topAll.s)}）低：分數是相對的，它仍是飲料裡最接近的。`
          : `先篩再排照樣拿回 ${M} 筆飲料。`;
        msg.textContent = `撈前 ${n} 名再丟：前 ${n} 名全都不是飲料，丟完一筆都不剩。${low}這句查詢要撈到前 ${r.firstDrinkRank} 名，才會出現第一筆飲料。`;
      } else {
        msg.dataset.tone = 'warn';
        const missing = r.first.slice(K).map((d) => d.name).join('、');
        msg.textContent = `撈前 ${n} 名再丟：只剩 ${K} 筆，少了${missing}。先篩再排拿回 ${M} 筆。這句查詢要撈到前 ${r.needAll} 名，丟完才會剩 ${M} 筆：撈幾名才夠，要看查詢離飲料多遠。`;
      }
    }

    tasks.replaceChildren(
      h('li', { 'data-done': String(st.seenZero) }, `${st.seenZero ? '✓' : '○'} 只看飲料時，讓「撈前幾名再丟」一筆都不剩`),
      h('li', { 'data-done': String(st.seenSame) }, `${st.seenSame ? '✓' : '○'} 只看飲料時，調到兩種做法拿回一樣多`));

    // 猜測
    guessBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === st.guess)));
    const g = GUESS.find((x) => x.id === st.guess);
    if (!g) {
      guessMsg.textContent = '猜一個再往下調；不猜也可以直接調。';
    } else if (!st.seenCanon) {
      guessMsg.textContent = `你猜「${g.t}」。下面把條件切到「只看飲料」、口味維持「酸辣」、撈前 3 名，這裡就會對照你的猜測。`;
    } else {
      guessMsg.textContent = (g.id === 'zero' ? `猜對了：${g.t}。` : `你猜「${g.t}」；試出來是一筆都不剩。`)
        + '最像酸辣的前 3 名是酸辣粉、泰式酸辣湯、麻辣鍋，全是食物，丟完就空了。先篩再排先只留飲料再排，照樣拿回 3 筆。';
    }

    renderQuiz();
  }

  render(false);
}
