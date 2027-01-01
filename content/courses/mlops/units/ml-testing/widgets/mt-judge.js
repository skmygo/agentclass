// 第 08 節：三個判斷，沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/ml-testing/ml-testing_ext.py）末節延伸挑戰：
//   1. LEVEL 1：加一條「平均預測機率跟實際比率差不超過 0.05」的測試，再對兩個壞模型跑，想一想它分不分得出好壞
//      → 改成「交回來說 champion 跑過是綠的，要不要接受」，面板切換三個模型，對照新的這條與 test_min_auc
//   2. LEVEL 2：切片測試擴成三群（面板把 f3 > 1 排第一，讓甲的「第一群失敗就停」看得到），讓報告一眼看出是哪一群出事
//      → 改成「一條測試裡依序檢查三群 vs 拆成三條、名字帶群名，選哪一種」，面板切換寫法 × 模型
//   3. LEVEL 3 原題要用 hypothesis 寫屬性測試，兩個名詞前文都沒出現；改考同一課第 06 節「exit code 就是閘門」：
//      → 「交回來說換上 shallow 被擋下來了，要不要接受」，面板切換閘門的判準 × 這次跑出來的情況
// 依據（這次沒有新的實跑紀錄）：
//   - 第 1 題：notebook 末節 LEVEL 1 參考解答的實測表（實際比率 0.5280；champion／shallow／shuffled 平均預測機率
//     0.5070／0.4925／0.4914，三個都過）；test_min_auc 的結果照第 05 節那張表（shallow、shuffled 都失敗）。
//   - 第 2 題：notebook 末節 LEVEL 2 參考解答的實測表（champion 三群都過；shallow 只有 f3>1 失敗）與
//     「迴圈版第一個切片失敗，後面的不會被檢查」；第 03 節的三個切片與「平均數會把某一群人的災難藏起來」。
//   - 第 3 題：第 06 節 exit code 表（0／1／2／5）、「5 是最危險的一個」「判準一律寫不等於 0」。
//     交件的寫法都是假設的情況。
// 改題目或內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const CSS = `
.mj { display: grid; gap: .85rem; line-height: 1.6; }
.mj p { margin: 0; }
.mj-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.mj-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.mj-opts .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.mj-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.mj-title { font-weight: 700; }
.mj-fb p + p { margin-top: .4rem; }
.mj-res { display: grid; gap: .6rem; }
.mj-res[hidden] { display: none; }
.mj-head { font-size: .9rem; color: var(--ac-fg-muted); }
.mj-ctl { display: grid; gap: .25rem; }
.mj-ctl-l { font-size: .9rem; color: var(--ac-fg-muted); }
.mj-rows { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.mj-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .8rem; align-items: baseline; padding: .4rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.mj-k { font-size: .92rem; overflow-wrap: anywhere; }
.mj-k small { display: block; font-size: .82rem; color: var(--ac-fg-muted); }
.mj-v { font-weight: 600; font-size: .92rem; margin-left: auto; text-align: right; overflow-wrap: anywhere; }
.mj-v.is-bad { color: var(--ac-danger); }
.mj-v.is-ok { color: var(--ac-ok); }
.mj-v.is-warn { color: var(--ac-warn); }
.mj-sum { padding: .5rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.mj-sum.is-bad { border-left-color: var(--ac-danger); }
.mj-sum.is-ok { border-left-color: var(--ac-ok); }
.mj-sum.is-warn { border-left-color: var(--ac-warn); }
.mj-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.mj-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.mj-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
@container (max-width: 480px) {
  .mj-ctl .ac-choice--seg { display: grid; }
  .mj-ctl .ac-choice--seg .ac-choice__btn { min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; }
  .mj-ctl .ac-choice--seg .ac-choice__btn + .ac-choice__btn { border-left: 0; border-top: 1px solid var(--ac-border); }
  .mj-v { margin-left: 0; text-align: left; }
}
`;

const MODELS = [
  { id: 'champion', label: 'champion' },
  { id: 'shallow', label: 'shallow（深度 1）' },
  { id: 'shuffled', label: 'shuffled（標籤打亂）' },
];

// ── 第 1 題：新的這條 vs test_min_auc，對三個模型 ──
const R1 = {
  champion: {
    rows: [['通過', 'ok'], ['通過', 'ok']],
    sum: ['', '好模型兩條都過。這就是交回來看到的樣子：只證明它不會誤擋好模型，還看不出它擋不擋得住壞的。換成另外兩個模型看看。'],
  },
  shallow: {
    rows: [['通過（壞模型被放行了）', 'bad'], ['失敗（擋下來了）', 'ok']],
    sum: ['bad', 'shallow 是比較笨的模型，test_min_auc 擋下來了，新的這條卻放行：它的平均機率跟實際流失的比率還是差不多。'],
  },
  shuffled: {
    rows: [['通過（壞模型被放行了）', 'bad'], ['失敗（擋下來了）', 'ok']],
    sum: ['bad', 'shuffled 什麼都沒學到，新的這條照樣放行：它給的機率平均起來接近一半，這份資料實際流失的比率也接近一半，兩個數字一比就過了。三個模型它全都放行，所以它單獨分不出好壞，不能拿來取代表現測試。'],
  },
};

// ── 第 2 題：兩種寫法（假設）× 模型 ──
// 三群照第 03 節；shallow 只有 f3 > 1 那群落差太大（notebook 末節 LEVEL 2 參考解答）
const SLICES = ['f3 > 1', 'f1 > 1', 'f0 < -1'];
function result2(way, model) {
  const bad = model === 'shallow' ? new Set(['f3 > 1']) : new Set();
  if (way === 'one') {
    const red = bad.size > 0;
    return {
      rows: [
        ['test_slice_not_much_worse', red ? ['失敗', 'bad'] : ['通過', 'ok'], '三群都在這一條裡，依序檢查'],
        ...(red ? [['f1 > 1、f0 < -1 這兩群', ['沒被檢查', 'warn'], '排在前面的 f3 > 1 已經失敗，這一條就停了']] : []),
      ],
      sum: red
        ? ['warn', '擋是擋下來了，但報告只有一行「失敗」，看不出是哪一群客戶出事，要另外打開訊息去找。而且第一群失敗之後，後面兩群根本沒被檢查，你不知道它們有沒有事、到底幾群有問題。']
        : ['', '三群都沒事時，兩種寫法看起來一樣是綠的。切到 shallow，看紅的時候報告長什麼樣子。'],
    };
  }
  return {
    rows: SLICES.map((s) => [`test_slice_not_much_worse[${s}]`, bad.has(s) ? ['失敗', 'bad'] : ['通過', 'ok'], `只看 ${s} 那群`]),
    sum: bad.size
      ? ['ok', '報告直接說出是 f3 > 1 那群客戶出事，另外兩群也各自看得到是沒事的。要追是哪一群出事時，答案就在測試名字上。']
      : ['', '三群都沒事時，兩種寫法看起來一樣是綠的。切到 shallow，看紅的時候報告長什麼樣子。'],
  };
}

// ── 第 3 題：閘門的判準（假設）× 這次跑出來的情況 ──
const CASES3 = [
  { id: 'c0', label: '全部通過', code: '0', should: false },
  { id: 'c1', label: '有測試失敗（例如換上 shallow）', code: '1', should: true },
  { id: 'c2', label: '收集階段就出錯、直接中斷', code: '2', should: true },
  { id: 'c5', label: '一條測試都沒跑到', code: '5', should: true },
];
function result3(rule, caseId) {
  const c = CASES3.find((x) => x.id === caseId);
  const blocks = rule === 'ne0' ? c.code !== '0' : c.code === '1';
  const right = blocks === c.should;
  const rows = [
    ['exit code', [c.code, ''], ''],
    ['應該怎麼做', [c.should ? '擋下，不註冊' : '放行，可以註冊', ''], c.should ? '這一版沒被完整檢查過，或檢查沒過' : '每一條都檢查過、都過了'],
    ['這道閘門做了什麼', blocks ? ['擋下', right ? 'ok' : 'bad'] : ['放行，模型被註冊了', right ? 'ok' : 'bad'], ''],
  ];
  let sum;
  if (c.id === 'c1') sum = ['', '兩種判準都擋得下來。所以「換上 shallow 被擋下來了」分不出判準寫得對不對，要看其他情況。'];
  else if (c.id === 'c0') sum = ['', '全部通過時兩種判準都放行，這是對的。'];
  else if (right) sum = ['ok', `判準寫「不等於 0 就擋」，exit code ${c.code} 也擋得下來。`];
  else if (c.id === 'c5') sum = ['bad', '一條測試都沒跑到，exit code 是 5，不是 1，閘門就放行了：這一版其實沒被檢查過，卻被註冊。第 06 節說 5 是最危險的一個，就是這個樣子。'];
  else sum = ['bad', '收集階段就出錯，exit code 是 2，不是 1，閘門就放行了：測試根本沒跑完，模型卻被註冊。'];
  return { rows, sum };
}

export function mount(el, ctx) {
  const { h, note, choiceGroup, inlineMd } = ctx.lib;
  ctx.css(CSS);
  const fine = (t) => h('p', { class: 'mj-fine' }, t);
  const sumBox = () => h('p', { class: 'mj-sum', role: 'status' });
  const setSum = (box, tone, text) => { box.className = `mj-sum${tone ? ` is-${tone}` : ''}`; box.textContent = text; };
  const row = (k, v, tone, sub) => h('li', { class: 'mj-row' },
    h('span', { class: 'mj-k' }, k, sub ? h('small', {}, sub) : null),
    h('span', { class: `mj-v${tone ? ` is-${tone}` : ''}` }, v));
  const ctl = (label, node) => h('div', { class: 'mj-ctl' }, h('span', { class: 'mj-ctl-l' }, label), node);
  const seg = (items, label, value, set) => choiceGroup(items, {
    label, variant: 'seg', value, onChange: (id) => { if (id == null) return; set(id); } });

  // ── 結果一 ──
  let model1 = 'champion';
  const rows1 = h('ul', { class: 'mj-rows' });
  const sum1 = sumBox();
  const modelPick1 = seg(MODELS, '要測哪一版', model1, (id) => { model1 = id; draw1(); });
  function draw1() {
    const r = R1[model1];
    rows1.replaceChildren(
      row('新的這條', r.rows[0][0], r.rows[0][1], '平均預測機率跟實際流失的比率差不超過 0.05'),
      row('test_min_auc', r.rows[1][0], r.rows[1][1], '第 03 節：AUC 要達到上線門檻'));
    setSum(sum1, r.sum[0], r.sum[1]);
  }
  const res1 = h('div', { class: 'mj-res' },
    ctl('要測哪一版', modelPick1.el), rows1, sum1,
    fine('新的這條的結果照實驗場 notebook 末節參考解答記的數字（三個模型的平均預測機率都跟實際比率差不到 0.05），可以到下方的實驗場連結自己跑；test_min_auc 照第 05 節那張表。'));

  // ── 結果二 ──
  let way2 = 'one';
  let model2 = 'shallow';
  const rows2 = h('ul', { class: 'mj-rows' });
  const sum2 = sumBox();
  const wayPick = seg([{ id: 'one', label: '甲：一條測試裡依序檢查三群' }, { id: 'three', label: '乙：拆成三條，名字帶群名' }],
    '交回來的寫法（假設）', way2, (id) => { way2 = id; draw2(); });
  const modelPick2 = seg(MODELS.slice(0, 2), '要測哪一版', model2, (id) => { model2 = id; draw2(); });
  function draw2() {
    const r = result2(way2, model2);
    rows2.replaceChildren(...r.rows.map(([k, [v, tone], sub]) => row(k, v, tone, sub)));
    setSum(sum2, r.sum[0], r.sum[1]);
  }
  const res2 = h('div', { class: 'mj-res' },
    ctl('交回來的寫法（假設）', wayPick.el), ctl('要測哪一版', modelPick2.el),
    h('p', { class: 'mj-ctl-l' }, '測試報告：'), rows2, sum2,
    fine('兩種寫法是假設的情況；甲的寫法是依序檢查，遇到第一群太差就停。三群照第 03 節；哪一群通過、哪一群失敗照實驗場 notebook 末節參考解答記的結果，可以到下方的實驗場連結自己跑。'));

  // ── 結果三 ──
  let rule3 = 'eq1';
  let case3 = 'c1';
  const rows3 = h('ul', { class: 'mj-rows' });
  const sum3 = sumBox();
  const rulePick = seg([{ id: 'eq1', label: '回傳 1 才擋' }, { id: 'ne0', label: '不等於 0 就擋' }],
    '閘門的判準（假設）', rule3, (id) => { rule3 = id; draw3(); });
  const casePick = seg(CASES3.map(({ id, label }) => ({ id, label })), '這次跑出來的情況', case3, (id) => { case3 = id; draw3(); });
  function draw3() {
    const r = result3(rule3, case3);
    rows3.replaceChildren(...r.rows.map(([k, [v, tone], sub]) => row(k, v, tone, sub)));
    setSum(sum3, r.sum[0], r.sum[1]);
  }
  const res3 = h('div', { class: 'mj-res' },
    ctl('閘門的判準（假設）', rulePick.el), ctl('這次跑出來的情況', casePick.el), rows3, sum3,
    fine('兩種判準是假設的情況。每種情況的 exit code 照第 06 節那張表。'));

  const questions = [
    {
      title: '新測試只在 champion 上綠過',
      q: '你請人加一條新測試：平均預測機率跟實際流失的比率，差不能超過 0.05。交回來說：「拿 champion 跑過，是綠的。」你怎麼回？',
      options: [
        { text: '可以接受：champion 跑過是綠的，代表這條測試寫對了', why: '第 05 節：一套從來沒紅過的測試，你不知道它會不會紅。champion 綠了，只說明它不會誤擋好模型，看不出它擋不擋得住壞的。' },
        { text: '先不接受：請他把 shallow 和 shuffled 也換上去跑，要看到它會紅', why: '第 05 節：綠燈沒有意義，除非你看過它紅。換上兩個壞模型一跑就知道：這條對三個模型全都放行，單獨分不出好壞，不能拿來取代表現測試。' },
        { text: '可以接受：它同時看機率和實際結果，可以拿來取代 test_min_auc', why: '換上 shuffled 看看：什麼都沒學到的模型，這條照樣放行，test_min_auc 卻擋得下來。第 05 節：沒有任何一種測試能單獨守住模型。' },
      ],
      answer: 1,
      explain: '下面切換三個模型，對照新的這條和 test_min_auc 各放行了誰。',
      panel: res1,
      panelTitle: '看結果：三個模型 × 兩條測試',
    },
    {
      title: '切片測試擴成三群，怎麼寫',
      q: '你請人把切片測試從一群客戶擴成第 03 節的三群（f3 > 1、f1 > 1、f0 < -1）。交回來兩種寫法：甲是一條測試裡依序檢查三群，遇到第一群太差就紅、停下來；乙是拆成三條測試，每條名字帶著群名。你選哪一種？',
      options: [
        { text: '選甲：一條就夠，有一群太差它就會紅，擋下來的效果一樣', why: '擋是擋得下來，但報告只有一行「失敗」，看不出是哪一群出事；而且前面一群失敗，後面的群就不會被檢查，你不知道到底幾群有問題。' },
        { text: '兩種都不用：整體 accuracy 沒退步，就表示每一群都沒事', why: '第 03 節：整體 accuracy 是平均數，平均數會把某一群人的災難藏起來。整體變好的同時，某一群可能正在變差。' },
        { text: '選乙：紅的那條名字直接說出是哪一群，其他群也各自看得到', why: '拆成三條，每一群各自有紅綠。紅的那條名字就說出是哪一群客戶出事，不用再打開訊息去找，另外兩群是不是沒事也一目了然。' },
      ],
      answer: 2,
      explain: '下面切換兩種寫法和兩個模型，看測試報告長什麼樣子。',
      panel: res2,
      panelTitle: '看結果：兩種寫法 × 兩個模型',
    },
    {
      title: '閘門擋下 shallow 就夠了嗎',
      q: '你請人把模型測試接成註冊前的閘門：測試沒過就不准註冊。交回來說：「換上 shallow 跑過，被擋下來了。」你怎麼回？',
      options: [
        { text: '先不接受：問他判準怎麼寫，要寫「不等於 0 就擋」', why: '第 06 節：exit code 除了 0 和 1，還有收集階段就出錯的 2、一條測試都沒跑到的 5。判準寫「回傳 1 才擋」，這兩種都會被當成成功放行。換上 shallow 是 1，兩種判準都擋得下來，分不出好壞。' },
        { text: '可以接受：壞模型擋得住，就代表這道閘門沒問題', why: '換上 shallow 得到的是 exit code 1，不管判準寫「回傳 1 才擋」還是「不等於 0 就擋」都會擋。這一次擋得住，看不出一條測試都沒跑到時它會不會放行。' },
        { text: '可以接受：判準寫「回傳 1 才擋」，正好對上「有測試失敗」', why: '「有測試失敗」只是其中一種該擋的情況。第 06 節：收集階段就出錯是 2、一條測試都沒跑到是 5，「回傳 1 才擋」會把這兩種當成成功放行，沒被檢查過的模型就被註冊了。' },
      ],
      answer: 0,
      explain: '下面切換閘門的判準和這次跑出來的情況，看模型是被擋下還是被註冊。',
      panel: res3,
      panelTitle: '看結果：閘門的判準 × 跑出來的情況',
    },
  ];

  // ── 題組 ──
  const n = questions.length;
  const okState = (s) => s && Array.isArray(s.picks) && s.picks.length === n
    && s.picks.every((p) => p === null || (Number.isInteger(p) && p >= 0 && p < 3))
    && Number.isInteger(s.cur) && s.cur >= 0 && s.cur < n;
  const saved = ctx.persist('judge', { default: { cur: 0, picks: Array(n).fill(null) }, validate: okState, version: 1 });

  const tabs = choiceGroup(questions.map((q, i) => ({ id: String(i), label: `第 ${i + 1} 題` })), {
    label: '選一題', variant: 'pill', value: String(saved.get().cur),
    onChange: (id) => { if (id == null) return; saved.set({ ...saved.get(), cur: Number(id) }); render(); },
  });
  const qTitle = h('p', { class: 'mj-title' });
  const qText = h('p', {});
  const opts = h('ul', { class: 'mj-opts', role: 'group', 'aria-label': '選一個答案' });
  const fb = note({ tone: 'info', html: '' });
  fb.classList.add('mj-fb');
  const resHead = h('p', { class: 'mj-head' });
  const resSlot = h('div', {});
  const resBox = h('div', { class: 'mj-res' }, resHead, resSlot);
  const count = h('small', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { saved.reset(); render(); } }, '全部重來');

  el.append(h('div', { class: 'mj' },
    tabs.el,
    h('div', { class: 'mj-q' }, qTitle, qText, opts, fb),
    resBox,
    h('div', { class: 'mj-foot' }, count, reset)));

  function pick(i) {
    const s = saved.get();
    const picks = s.picks.slice();
    picks[s.cur] = i;
    saved.set({ ...s, picks });
    render();
  }

  function render() {
    const { cur, picks } = saved.get();
    const q = questions[cur];
    tabs.set(String(cur));
    qTitle.textContent = `第 ${cur + 1} 題：${q.title}`;
    qText.innerHTML = inlineMd(q.q);
    const p = picks[cur];
    opts.replaceChildren(...q.options.map((o, i) => h('li', {},
      h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': String(p === i), onclick: () => pick(i), html: inlineMd(o.text) }))));
    if (p == null) {
      fb.say('<p>先選一個答案。選完會告訴你對不對、為什麼，並在下面放一個可以點點看的結果。</p>', 'info');
    } else {
      const ok = p === q.answer;
      const head = ok ? '<strong>答對了。</strong>' : `<strong>不對。</strong>答案是「${inlineMd(q.options[q.answer].text)}」。你選的這個：`;
      fb.say(`<p>${head}${inlineMd(q.options[p].why)}</p>${ok ? '' : `<p>正解為什麼對：${inlineMd(q.options[q.answer].why)}</p>`}<p>${inlineMd(q.explain)}</p>`, ok ? 'ok' : 'bad');
    }
    // 先猜再看：作答之後才亮出結果
    resBox.hidden = p == null;
    if (resSlot.firstChild !== q.panel) resSlot.replaceChildren(q.panel);
    resHead.textContent = q.panelTitle;
    const done = picks.filter((x, i) => x === questions[i].answer).length;
    const tried = picks.filter((x) => x != null).length;
    count.textContent = `答對 ${done}／${n} 題（作答 ${tried} 題）`;
    reset.disabled = tried === 0;
  }

  draw1();
  draw2();
  draw3();
  render();
}
