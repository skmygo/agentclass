// 第 09 節：三個判斷，沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/data-validation/data-validation_ext.py）末節挑戰：
//   1. LEVEL 1：表級規則加「退貨率不可超過 15%」，乾淨資料要通過、退貨欄整欄設成有退貨要擋下
//      → 改成「交回來說乾淨資料驗過、通過了，要不要接受」
//   2. LEVEL 2：8 欄合約開 strict，拿 5 欄的資料去驗，是多欄位還是少欄位的錯
//      → 改成「被擋下，對方說是 strict 太嚴、關掉就好，你怎麼回」
//   3. LEVEL 3：存成 YAML 載回來，分別拿只違反欄位規則、只違反表級規則的資料比
//      → 改成「交回來說兩邊違約數一樣，可以只用 YAML，你要先問什麼」
// 依據（這次沒有新的實跑紀錄）：
//   - 第 1 題：規則只能整批判定、要給錯誤說明（第 04、05 節）；「看通過看不出對不對」（第 03 節）。
//     三種寫法是假設的情況。
//   - 第 2 題：strict 只管多送的欄位、少欄位本來就會被 column_in_dataframe 擋下、把多的砍掉不報錯（第 05 節）；
//     5 欄資料驗 8 欄合約被擋在少欄位，與舊實驗場 LEVEL 2 參考解答一致。
//   - 第 3 題：違約數 4／4、1／0 照第 07 節的實測表；乾淨 500 列全部通過照第 02 節。
// 改題目或內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const CSS = `
.dj { display: grid; gap: .85rem; line-height: 1.6; }
.dj p { margin: 0; }
.dj-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.dj-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.dj-opts .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.dj-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.dj-title { font-weight: 700; }
.dj-fb p + p { margin-top: .4rem; }
.dj-res { display: grid; gap: .6rem; }
.dj-res[hidden] { display: none; }
.dj-head { font-size: .9rem; color: var(--ac-fg-muted); }
.dj-ctl { display: grid; gap: .25rem; }
.dj-ctl-l { font-size: .9rem; color: var(--ac-fg-muted); }
.dj-rows { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.dj-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .8rem; align-items: baseline; padding: .4rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.dj-k { font-size: .92rem; }
.dj-k small { display: block; font-size: .82rem; color: var(--ac-fg-muted); }
.dj-v { font-weight: 600; font-size: .92rem; margin-left: auto; text-align: right; overflow-wrap: anywhere; }
.dj-v.is-bad { color: var(--ac-danger); }
.dj-v.is-ok { color: var(--ac-ok); }
.dj-v.is-warn { color: var(--ac-warn); }
.dj-sum { padding: .5rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.dj-sum.is-bad { border-left-color: var(--ac-danger); }
.dj-sum.is-ok { border-left-color: var(--ac-ok); }
.dj-sum.is-warn { border-left-color: var(--ac-warn); }
.dj-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.dj-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.dj-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
@container (max-width: 480px) {
  .dj-ctl .ac-choice--seg { display: grid; }
  .dj-ctl .ac-choice--seg .ac-choice__btn { min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; }
  .dj-ctl .ac-choice--seg .ac-choice__btn + .ac-choice__btn { border-left: 0; border-top: 1px solid var(--ac-border); }
}
`;

// 第 1 題：同事交回來的三種寫法（假設）× 兩份資料
const V1 = {
  good: { label: '甲', desc: '規則寫進正在用的合約，有寫錯誤說明' },
  unplugged: { label: '乙', desc: '規則寫在另一份合約裡，正在用的那份沒有它' },
  noname: { label: '丙', desc: '規則寫進正在用的合約，沒寫錯誤說明' },
};
function result1(ver, data) {
  if (data === 'clean') {
    return {
      rows: [['結果', '通過', 'ok'], ['訊息', '沒有（通過就原樣回傳）', '']],
      sum: ['', '三種寫法在乾淨資料上一模一樣：都通過。光看這一格，分不出哪一個有把新規則接上。切到「退貨欄整欄都是有退貨」看看。'],
    };
  }
  if (ver === 'good') {
    return {
      rows: [['結果', '被擋下', 'ok'], ['訊息', '指名「退貨率不可超過 15%」那一條', 'ok']],
      sum: ['ok', '乾淨的過得去、壞的擋得下，而且訊息說得出是哪一條。兩個結果都看到，才接受。'],
    };
  }
  if (ver === 'unplugged') {
    return {
      rows: [['結果', '通過（放行了）', 'bad'], ['訊息', '沒有', 'bad']],
      sum: ['bad', '退貨率明明遠超過 15%，還是放行：正在用的那份合約根本沒有這條規則。只看乾淨資料通過，永遠發現不了。'],
    };
  }
  return {
    rows: [['結果', '被擋下', 'ok'], ['訊息', '只有一個沒有名字的檢查，和它在清單裡的編號', 'warn']],
    sum: ['warn', '擋是擋下了，但半夜看到這則訊息的人得回頭翻程式碼，才知道是哪一條。第 04 節：每一條自訂檢查都要給錯誤說明。請對方補上再接受。'],
  };
}

// 第 2 題：資料有幾欄 × strict 怎麼設
const D2 = [
  { id: '5', label: '5 欄：少了 refund、sku、ordered_at' },
  { id: '8', label: '8 欄：跟合約一樣' },
  { id: '9', label: '9 欄：多送一欄 internal_debug_flag' },
];
const S2 = [
  { id: 'off', label: 'strict 沒開' },
  { id: 'on', label: 'strict 開' },
  { id: 'filter', label: 'strict 設成把多的砍掉' },
];
function result2(data, st) {
  if (data === '5') {
    return {
      rows: [['結果', '被擋下', 'bad'], ['擋下它的是', '少了合約要的欄位（column_in_dataframe）', '']],
      sum: ['bad', 'strict 三種設法結果都一樣：被擋下，而且擋的是「少了合約要的欄位」那一條（第 03 節欄位改名撞到的同一條）。關掉 strict 過不了；該問的是這批資料為什麼少了三欄。'],
    };
  }
  if (data === '8') {
    return {
      rows: [['結果', '通過', 'ok'], ['交給下游的欄位', '8 欄，跟合約一樣', '']],
      sum: ['ok', '欄位剛好對上時，strict 怎麼設都一樣通過。strict 只在「資料多送了欄位」時才有差別，切到 9 欄看看。'],
    };
  }
  if (st === 'off') {
    return {
      rows: [['結果', '通過', 'warn'], ['交給下游的欄位', '9 欄，多的那欄跟著進去', 'warn']],
      sum: ['warn', '沒開 strict，多送的欄位照樣放行，一路跟到下游（第 05 節：多半沒事，直到有人把整張表拿去做別的事）。'],
    };
  }
  if (st === 'on') {
    return {
      rows: [['結果', '被擋下', 'bad'], ['擋下它的是', 'internal_debug_flag 不在合約裡', '']],
      sum: ['bad', '這才是 strict 擋的東西：資料多送了合約沒有的欄位。它只管這一個方向。'],
    };
  }
  return {
    rows: [['結果', '通過，不報錯', 'ok'], ['交給下游的欄位', '8 欄：多的那欄被砍掉了', '']],
    sum: ['ok', '把多的砍掉：不報錯，回傳只剩合約裡宣告過的欄位。它處理的也是「多送」，對「少了欄位」一點用都沒有。'],
  };
}

// 第 3 題：第 07 節的實測表（加上第 02 節的乾淨資料）
const D3 = {
  clean: { label: '乾淨的 500 列', orig: 0, yaml: 0,
    sum: ['', '兩邊都是 0 筆，一致。可是這份資料什麼規則都沒碰到，一致也證明不了什麼。'] },
  cols: { label: '四筆欄位違約的 500 列', orig: 4, yaml: 4,
    sum: ['', '兩邊都抓到 4 筆，完全一致。這份資料只違反欄位規則，而欄位規則都存進 YAML 了，所以一致是必然的；它碰不到沒被存進去的那一半。'] },
  short: { label: '乾淨、但只回傳 100 列', orig: 1, yaml: 0,
    sum: ['bad', '原本的合約擋下來（「至少 400 列」那一條），YAML 載回來的 0 筆、直接放行：表級規則沒被存進 YAML。要拿這種只違反表級規則的資料比過，兩邊的差別才看得出來。'] },
};

export function mount(el, ctx) {
  const { h, note, choiceGroup, inlineMd } = ctx.lib;
  ctx.css(CSS);
  const fine = (t) => h('p', { class: 'dj-fine' }, t);
  const sumBox = () => h('p', { class: 'dj-sum', role: 'status' });
  const setSum = (box, tone, text) => { box.className = `dj-sum${tone ? ` is-${tone}` : ''}`; box.textContent = text; };
  const row = (k, v, tone, sub) => h('li', { class: 'dj-row' },
    h('span', { class: 'dj-k' }, k, sub ? h('small', {}, sub) : null),
    h('span', { class: `dj-v${tone ? ` is-${tone}` : ''}` }, v));
  const ctl = (label, group) => h('div', { class: 'dj-ctl' }, h('span', { class: 'dj-ctl-l' }, label), group.el);

  // ── 結果一：三種寫法 × 資料 ──
  let ver1 = 'unplugged';
  let data1 = 'clean';
  const rows1 = h('ul', { class: 'dj-rows' });
  const sum1 = sumBox();
  const verPick = choiceGroup(Object.entries(V1).map(([id, v]) => ({ id, label: v.label })), {
    label: '同事交回來的三種寫法（假設）', variant: 'seg', value: ver1,
    onChange: (id) => { if (id == null) return; ver1 = id; draw1(); } });
  const dataPick1 = choiceGroup([
    { id: 'clean', label: '乾淨資料' },
    { id: 'returned', label: '退貨欄整欄都是「有退貨」' },
  ], { label: '拿哪份資料去驗', variant: 'seg', value: data1,
    onChange: (id) => { if (id == null) return; data1 = id; draw1(); } });
  function draw1() {
    const r = result1(ver1, data1);
    rows1.replaceChildren(row(`寫法${V1[ver1].label}`, V1[ver1].desc), ...r.rows.map(([k, v, t]) => row(k, v, t)));
    setSum(sum1, r.sum[0], r.sum[1]);
  }
  const res1 = h('div', { class: 'dj-res' },
    ctl('同事交回來的三種寫法（假設）', verPick), ctl('拿哪份資料去驗', dataPick1), rows1, sum1,
    fine('三種寫法是假設的情況。「看通過看不出合約寫得對不對」照第 03 節，「沒寫錯誤說明時訊息只剩編號」照第 04 節。'));

  // ── 結果二：資料欄數 × strict ──
  let data2 = '5';
  let st2 = 'on';
  const rows2 = h('ul', { class: 'dj-rows' });
  const sum2 = sumBox();
  const dataPick2 = choiceGroup(D2, { label: '拿幾欄的資料去驗 8 欄的合約', variant: 'seg', value: data2,
    onChange: (id) => { if (id == null) return; data2 = id; draw2(); } });
  const stPick = choiceGroup(S2, { label: 'strict 怎麼設', variant: 'seg', value: st2,
    onChange: (id) => { if (id == null) return; st2 = id; draw2(); } });
  function draw2() {
    const r = result2(data2, st2);
    rows2.replaceChildren(...r.rows.map(([k, v, t]) => row(k, v, t)));
    setSum(sum2, r.sum[0], r.sum[1]);
  }
  const res2 = h('div', { class: 'dj-res' },
    ctl('拿幾欄的資料去驗 8 欄的合約', dataPick2), ctl('strict 怎麼設', stPick), rows2, sum2,
    fine('合約是第 04 節那份 8 欄的：第 02 節那 5 欄，再加 refund、sku、ordered_at 三欄；5 欄的就是第 02 節那份訂單。strict 三種設法的行為照第 05 節；5 欄的被擋在「少了欄位」，和實驗場末節第二個挑戰參考解答的實測一致。'));

  // ── 結果三：拿哪份資料比 ──
  let data3 = 'cols';
  const rows3 = h('ul', { class: 'dj-rows' });
  const sum3 = sumBox();
  const dataPick3 = choiceGroup(Object.entries(D3).map(([id, v]) => ({ id, label: v.label })), {
    label: '拿哪份資料去比', variant: 'seg', value: data3,
    onChange: (id) => { if (id == null) return; data3 = id; draw3(); } });
  function draw3() {
    const d = D3[data3];
    const same = d.orig === d.yaml;
    rows3.replaceChildren(
      row('原本的合約', `${d.orig} 筆違約`),
      row('YAML 載回來的', `${d.yaml} 筆違約`, same ? '' : 'bad'),
      row('兩邊一不一樣', same ? '一樣' : '不一樣：YAML 版放行了', same ? 'ok' : 'bad'));
    setSum(sum3, d.sum[0], d.sum[1]);
  }
  const res3 = h('div', { class: 'dj-res' }, ctl('拿哪份資料去比', dataPick3), rows3, sum3,
    fine('4 筆／4 筆、1 筆／0 筆照第 07 節的實測表；乾淨的 500 列全部通過照第 02 節。'));

  const questions = [
    {
      title: '新規則要不要接受',
      q: '你請人在合約的表級規則裡再加一條「退貨率不可超過 15%」。交回來說：「加好了，拿乾淨資料驗過，順利通過。」你怎麼回？',
      options: [
        { text: '接受：乾淨資料能通過，代表新規則沒寫壞，也不會誤擋正常的批次', why: '通過只證明它不會誤擋。一條沒接上、根本沒在跑的規則，乾淨資料一樣通過。第 03 節：合約寫得對不對，看它通過是看不出來的，要看它擋不擋得住壞資料。' },
        { text: '再要一個結果：拿退貨欄整欄都是「有退貨」的資料驗一次，看它擋不擋得下', why: '乾淨的過得去、壞的擋得下，兩個結果合起來才算驗完。擋下時還要看訊息有沒有指名是哪一條：第 04 節說過，沒寫錯誤說明的檢查，出事時只剩一個編號。' },
        { text: '不接受：退貨率應該改寫成逐列判定，出事時才知道是哪一列壞掉', why: '退貨率是整批的比例，不是哪一列的錯，本來就只能整批判定（第 05 節的「退貨率不可超過 30%」也是這樣寫）。第 04 節說兩種都對，能逐列時才逐列。' },
      ],
      answer: 1,
      explain: '下面切換同事交回來的三種寫法（假設）和兩份資料。拿乾淨資料驗，三種寫法看起來一模一樣。',
      panel: res1,
      panelTitle: '看結果：三種寫法 × 兩份資料',
    },
    {
      title: '被擋下是誰擋的',
      q: '你請人用第 05 節的 class 寫法，重寫第 04 節那份 8 欄的合約（第 02 節那 5 欄，再加 refund、sku、ordered_at），並且開了 strict。試跑時拿第 02 節那份只有 5 欄的訂單去驗，被擋下了。對方說：「是 strict 太嚴，關掉就能過。」你怎麼回？',
      options: [
        { text: '不對：這批少了合約要的三欄，開不開 strict 都會被擋，該查資料為什麼少了', why: 'strict 只管「資料多送了合約沒有的欄位」；少了合約要的欄位，不管開不開 strict 本來就會被擋（第 05 節）。關掉 strict 一樣過不了。' },
        { text: '對：strict 開了就是兩個方向都嚴格檢查，關掉之後欄位數對不上也會放行', why: '這正是第 05 節說很多人搞錯的地方：strict 只管一個方向，也就是多送的欄位。關掉之後，少了欄位照樣被擋。' },
        { text: '折衷：把 strict 改成「把多的欄位砍掉」，不報錯，也不會丟掉任何資料', why: '把多的砍掉，處理的是多送的欄位；這批是少了欄位，照樣被擋。就算能過，少掉的三欄也補不回來。' },
      ],
      answer: 0,
      explain: '下面切換資料有幾欄、strict 怎麼設，看哪些組合會被擋、是哪一條擋的。',
      panel: res2,
      panelTitle: '看結果：資料有幾欄 × strict 怎麼設',
    },
    {
      title: '存成 YAML 算不算驗完',
      q: '你請人把合約存成 YAML 進版控，再載回來驗同一份資料，確認兩邊一樣。交回來說：「比過了，兩邊的違約數一模一樣，可以改成只用 YAML。」你要先問什麼？',
      options: [
        { text: '不用問：違約數一模一樣，代表載回來的合約和原本的完全相同', why: '一不一樣，要看拿什麼資料比。只違反欄位規則的資料，兩邊一定一樣；YAML 少掉的是表級規則，這種資料測不到。' },
        { text: '問他比了幾次：同一份資料要多比幾次，每次都一樣才算穩定', why: '同一份資料比再多次，結果都一樣；它沒碰到的規則，比幾次都測不到。' },
        { text: '問他拿什麼資料比的：還要拿只違反表級規則的資料再比一次', why: '第 07 節：表級規則沒被存進 YAML。要比到那一半，得拿只違反表級規則的資料（例如乾淨、但只回傳 100 列）再比一次。' },
      ],
      answer: 2,
      explain: '下面切換三份資料，看原本的合約和 YAML 載回來的，各抓到幾筆違約。',
      panel: res3,
      panelTitle: '看結果：拿哪份資料比',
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
  const qTitle = h('p', { class: 'dj-title' });
  const qText = h('p', {});
  const opts = h('ul', { class: 'dj-opts', role: 'group', 'aria-label': '選一個答案' });
  const fb = note({ tone: 'info', html: '' });
  fb.classList.add('dj-fb');
  const resHead = h('p', { class: 'dj-head' });
  const resSlot = h('div', {});
  const resBox = h('div', { class: 'dj-res' }, resHead, resSlot);
  const count = h('small', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { saved.reset(); render(); } }, '全部重來');

  el.append(h('div', { class: 'dj' },
    tabs.el,
    h('div', { class: 'dj-q' }, qTitle, qText, opts, fb),
    resBox,
    h('div', { class: 'dj-foot' }, count, reset)));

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
