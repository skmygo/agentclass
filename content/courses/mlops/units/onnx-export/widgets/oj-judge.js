// 第 06 節：三個判斷，沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/onnx-export/onnx-export_ext.py）末節延伸挑戰：
//   1. LEVEL 1：把 logreg 也轉成 ONNX、跑 assert_same()，想清楚它的加速倍數為何小這麼多
//      → 改成「LogisticRegression 只快十幾倍，是不是轉壞了」；面板：模型 × 一次送 1／500 列，
//        毫秒數用開頭互動（legacy.js）同一組實測，倍數直接算好顯示，不要讀者算
//   2. LEVEL 2：讀一個陌生的 .onnx，列出節點型別與數量，100 棵樹的森林有幾個節點
//      → 改成「100 棵樹只有一個節點，能不能收」；面板：只用第 02、03 節實測的那個檔，逐樣證據切換，
//        看每一樣說明的是「存法」還是「答案一樣」（品質關卡第 1 輪：拿掉沒有實跑依據的「壞檔」對照）
//   3. LEVEL 3：執行緒數設定對延遲的影響。「執行緒」與那個設定名稱前文都沒出現，改考第 05 節推論函式的兩行防呆
//      → 「兩種推論函式選哪個」；面板：寫法 × 送進來的資料，錯誤訊息照第 05 節的實測原文
// 依據（這次沒有新的實跑紀錄）：
//   - 第 1 題：開頭互動與第 04 節的實測毫秒數、第 04 節「LogisticRegression 在 sklearn 裡本來就只是一次矩陣乘法」。
//   - 第 2 題：第 02 節「整座森林在圖裡只有一個節點」、548 KB／1215 KB；第 03 節的比對結果 1.91e-07／100%。
//   - 第 3 題：第 05 節的推論函式與三種錯誤原文。
//   交件的寫法都是假設的情況。
// 改題目或內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const CSS = `
.oj { display: grid; gap: .85rem; line-height: 1.6; }
.oj p { margin: 0; }
.oj-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.oj-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.oj-opts .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.oj-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.oj-opts .ac-btn[disabled] { opacity: .72; cursor: default; }
.oj-opts .ac-btn[disabled][aria-pressed="true"] { opacity: 1; }
.oj-q > p[hidden] { display: none; }
.oj-title { font-weight: 700; }
.oj-fb p + p { margin-top: .4rem; }
.oj-res { display: grid; gap: .6rem; }
.oj-res[hidden] { display: none; }
.oj-head { font-size: .9rem; color: var(--ac-fg-muted); }
.oj-ctl { display: grid; gap: .25rem; }
.oj-ctl-l { font-size: .9rem; color: var(--ac-fg-muted); }
.oj-rows { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.oj-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .8rem; align-items: baseline; padding: .4rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.oj-k { font-size: .92rem; overflow-wrap: anywhere; }
.oj-k small { display: block; font-size: .82rem; color: var(--ac-fg-muted); }
.oj-v { font-weight: 600; font-size: .92rem; margin-left: auto; text-align: right; overflow-wrap: anywhere; }
.oj-v.is-bad { color: var(--ac-danger); }
.oj-v.is-ok { color: var(--ac-ok); }
.oj-v code { font-weight: 400; font-size: .84rem; white-space: normal; overflow-wrap: anywhere; }
.oj-sum { padding: .5rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.oj-sum.is-bad { border-left-color: var(--ac-danger); }
.oj-sum.is-ok { border-left-color: var(--ac-ok); }
.oj-sum.is-warn { border-left-color: var(--ac-warn); }
.oj-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.oj-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.oj-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
@container (max-width: 480px) {
  .oj-ctl .ac-choice--seg { display: grid; }
  .oj-ctl .ac-choice--seg .ac-choice__btn { min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; }
  .oj-ctl .ac-choice--seg .ac-choice__btn + .ac-choice__btn { border-left: 0; border-top: 1px solid var(--ac-border); }
  .oj-v { margin-left: 0; text-align: left; }
}
`;

// ── 第 1 題：模型 × 一次送幾列，毫秒數與開頭互動同一組實測 ──
const MS = {
  rf: { 1: [6.364, 0.0106], 500: [9.464, 0.8626] },
  lr: { 1: [0.130, 0.0072], 500: [0.108, 0.0117] },
};
const fmtMs = (ms) => `${ms >= 1 ? ms.toFixed(2) : ms >= 0.1 ? ms.toFixed(3) : ms.toFixed(4)} ms`;
const SUM1 = {
  rf1: ['ok', 'RandomForest 一次一筆：scikit-learn 這邊要 6 毫秒多，幾乎全花在跟資料量無關的固定成本上；onnxruntime 把它省掉，所以倍數最大。'],
  rf500: ['', 'RandomForest 一次 500 列：固定成本被 500 列均攤掉，倍數掉到十倍上下。'],
  lr1: ['warn', 'LogisticRegression 一次一筆：scikit-learn 這邊本來就只要 0.1 毫秒左右（它只是一次矩陣乘法），能省的固定成本本來就少，倍數自然小。這個倍數說的是「能省多少」，不是「轉得對不對」。'],
  lr500: ['warn', 'LogisticRegression 一次 500 列：兩邊都很快，倍數也不大。要知道它轉得對不對，還是要看第 03 節那種答案比對，倍數看不出來。'],
};

// ── 第 2 題：同一個檔（第 02、03 節實測），每一樣證據說明的是什麼 ──
const R2 = {
  node: {
    row: ['圖裡的節點', '1 個 TreeEnsembleClassifier', '第 02 節：整座森林放在這一個算子裡'],
    says: ['說明了：存法', '森林是怎麼放進檔案裡的。它說不出兩邊算出來的答案一不一樣。'],
    sum: ['warn', '一個節點是正常的，不是少轉了。但這一樣講的是「怎麼存」，不是「答案對不對」。'],
  },
  size: {
    row: ['檔案大小', '548 KB（pickle 是 1215 KB）', '第 02 節：比 pickle 小一半'],
    says: ['說明了：存法', '樹的分支條件與葉值集中放在一個節點裡，所以比較小。它說不出答案一不一樣。'],
    sum: ['warn', '檔案小一半，是因為存法不同。它同樣說不出兩邊算出來的答案一不一樣。'],
  },
  quiet: {
    row: ['轉換時有沒有錯誤訊息', '沒有', ''],
    says: ['說明了：轉換跑完了', '第 03 節：翻譯出錯時也沒有任何錯誤訊息，答案只是悄悄不一樣。所以「沒報錯」不代表答案一樣。'],
    sum: ['warn', '沒有錯誤訊息，只代表轉換跑完了。第 03 節說的那幾種翻譯錯誤，發生時也一樣安靜。'],
  },
  compare: {
    row: ['同一批 500 列，兩邊答案比對', '通過', '機率最大差異 1.91e-07（門檻 1e-05），類別一致率 100%'],
    says: ['說明了：答案一樣', '拿同一批資料跑 scikit-learn 和 onnxruntime，逐筆對機率和類別。四樣裡只有這一樣，直接回答「轉對了沒」。'],
    sum: ['ok', '這才是「轉對了」的證據。交回來的只有前三樣時，就請他補上這一樣。'],
  },
};

// ── 第 3 題：推論函式的寫法 × 送進來的資料，錯誤原文照第 05 節 ──
const ERR_RANK = 'Invalid rank for input: X Got: 1 Expected: 2';
const ERR_TYPE = 'Unexpected input data type. Actual: (tensor(double)) , expected: (tensor(float))';
const R3 = {
  plain: {
    test: [['回傳', '機率', 'ok', ''], 'ok', '拿 test set 測，甲看起來完全沒問題：500 列、float32，正好符合合約。交回來說「測過都正常」，測的就是這一格。'],
    one: [['回傳', ERR_RANK, 'bad', '單筆沒整理成二維，當場報錯'], 'bad', '線上 API 是一次來一筆。甲把一筆資料原樣送進去，每一筆請求都當場報錯。test set 一次就是 500 列，永遠測不到這一格。'],
    f64: [['回傳', ERR_TYPE, 'bad', '型別不是 float32，當場報錯'], 'bad', '送進來的是 float64，甲沒有轉型，每一筆請求都當場報錯。錯誤訊息講得很清楚，可是那時候服務已經在線上失敗了。'],
  },
  guard: {
    test: [['回傳', '機率', 'ok', ''], 'ok', '拿 test set 測，乙跟甲的結果一樣。只看這一格，兩種寫法分不出好壞。'],
    one: [['回傳', '機率', 'ok', '單筆先整理成二維才送進去'], 'ok', '一次一筆：乙先把它整理成二維，照樣回傳機率。'],
    f64: [['回傳', '機率', 'ok', '一律先轉成 float32'], 'ok', 'float64 的資料：乙先一律轉成 float32，照樣回傳機率。'],
  },
};

export function mount(el, ctx) {
  const { h, note, choiceGroup, inlineMd, escapeHtml } = ctx.lib;
  ctx.css(CSS);
  const fine = (t) => h('p', { class: 'oj-fine' }, t);
  const sumBox = () => h('p', { class: 'oj-sum', role: 'status' });
  const setSum = (box, tone, text) => { box.className = `oj-sum${tone ? ` is-${tone}` : ''}`; box.textContent = text; };
  const row = (k, v, tone, sub, code) => h('li', { class: 'oj-row' },
    h('span', { class: 'oj-k' }, k, sub ? h('small', {}, sub) : null),
    h('span', { class: `oj-v${tone ? ` is-${tone}` : ''}` }, code ? h('code', {}, v) : v));
  const ctl = (label, node) => h('div', { class: 'oj-ctl' }, h('span', { class: 'oj-ctl-l' }, label), node);
  const seg = (items, label, value, set) => choiceGroup(items, {
    label, variant: 'seg', value, onChange: (id) => { if (id == null) return; set(id); } });

  // ── 結果一 ──
  let model1 = 'lr';
  let rows1n = '1';
  const rows1 = h('ul', { class: 'oj-rows' });
  const sum1 = sumBox();
  const modelPick = seg([{ id: 'rf', label: 'RandomForest（100 棵樹）' }, { id: 'lr', label: 'LogisticRegression' }],
    '模型', model1, (id) => { model1 = id; draw1(); });
  const nPick = seg([{ id: '1', label: '一次 1 列' }, { id: '500', label: '一次 500 列' }],
    '一次送幾列', rows1n, (id) => { rows1n = id; draw1(); });
  function draw1() {
    const [sk, ox] = MS[model1][rows1n];
    const x = sk / ox;
    rows1.replaceChildren(
      row('scikit-learn', fmtMs(sk)),
      row('onnxruntime', fmtMs(ox)),
      row('onnxruntime 快幾倍', `約 ${x >= 100 ? Math.round(x) : x.toFixed(1)} 倍`, model1 === 'rf' && rows1n === '1' ? 'ok' : ''));
    const s = SUM1[`${model1}${rows1n}`];
    setSum(sum1, s[0], s[1]);
  }
  const res1 = h('div', { class: 'oj-res' },
    ctl('模型', modelPick.el), ctl('一次送幾列', nPick.el), rows1, sum1,
    fine('毫秒數是開頭那個互動的同一組實測（第 04 節的表是多次量測的範圍），倍數已經算好，看大小就好。'));

  // ── 結果二 ──
  let ev2 = 'node';
  const rows2 = h('ul', { class: 'oj-rows' });
  const sum2 = sumBox();
  const evPick = seg([
    { id: 'node', label: '節點數' },
    { id: 'size', label: '檔案大小' },
    { id: 'quiet', label: '沒有錯誤訊息' },
    { id: 'compare', label: '答案比對' },
  ], '看哪一樣證據', ev2, (id) => { ev2 = id; draw2(); });
  function draw2() {
    const r = R2[ev2];
    const tone = ev2 === 'compare' ? 'ok' : '';
    rows2.replaceChildren(row(r.row[0], r.row[1], tone, r.row[2]), row('這一樣說明了什麼', r.says[0].replace('說明了：', ''), tone, r.says[1]));
    setSum(sum2, r.sum[0], r.sum[1]);
  }
  const res2 = h('div', { class: 'oj-res' },
    ctl('看哪一樣證據', evPick.el), rows2, sum2,
    fine('四樣都是同一個 RandomForest 轉出來的檔，數字照第 02、03 節的實測。'));

  // ── 結果三 ──
  let way3 = 'plain';
  let data3 = 'test';
  const rows3 = h('ul', { class: 'oj-rows' });
  const sum3 = sumBox();
  const wayPick = seg([{ id: 'plain', label: '甲：收到什麼就直接送進模型' }, { id: 'guard', label: '乙：先轉 float32、單筆整理成二維' }],
    '推論函式的寫法（假設）', way3, (id) => { way3 = id; draw3(); });
  const dataPick = seg([
    { id: 'test', label: 'test set（500 列、float32）' },
    { id: 'one', label: '線上：一次一筆' },
    { id: 'f64', label: '型別是 float64 的資料' },
  ], '送進來的資料', data3, (id) => { data3 = id; draw3(); });
  function draw3() {
    const [[k, v, tone, sub], sTone, sText] = R3[way3][data3];
    rows3.replaceChildren(row(k, v, tone, sub, v !== '機率'));
    setSum(sum3, sTone, sText);
  }
  const res3 = h('div', { class: 'oj-res' },
    ctl('推論函式的寫法（假設）', wayPick.el), ctl('送進來的資料', dataPick.el), rows3, sum3,
    fine('兩種寫法是假設的情況；乙就是第 05 節那個推論函式，錯誤訊息照第 05 節的實測原文（只留最後一句）。'));

  const questions = [
    {
      title: 'LogisticRegression 只快十幾倍',
      q: '你請人把 LogisticRegression 也轉成 ONNX。交回來說：「轉好了，可是單筆只快十幾倍，RandomForest 快了幾百倍。是不是 LogisticRegression 轉壞了？」你怎麼回？',
      options: [
        { text: '對，倍數差這麼多代表轉換出了問題，請他重轉一次', why: '倍數說的是「能省下多少固定成本」，不是「轉得對不對」。第 04 節：LogisticRegression 在 scikit-learn 裡本來就只是一次矩陣乘法，能省的本來就少。轉得對不對要看第 03 節的答案比對。' },
        { text: '倍數小是正常的：它在 scikit-learn 裡本來就只是一次矩陣乘法，能省的固定成本少；轉得對不對，另外看兩邊答案比對的結果', why: '第 04 節：加速主要來自「每次呼叫的固定成本」，LogisticRegression 這邊的固定成本本來就小。第 03 節：每轉一次就要對一次答案，這件事跟倍數大小無關。' },
        { text: '倍數小是正常的，代表 LogisticRegression 轉 ONNX 沒有意義，這次轉換可以整個丟掉', why: '十幾倍仍然是加速，而且第 01 節 pickle 的另外兩個代價——綁 Python、綁版本——跟模型快不快無關，LogisticRegression 一樣會碰到。倍數小，只代表速度這一項的收益比較小。' },
      ],
      answer: 1,
      explain: '下面切換模型和一次送幾列，看兩邊各花多少時間。',
      panel: res1,
      panelTitle: '看結果：兩種模型 × 一次送幾列',
    },
    {
      title: '100 棵樹只有一個節點',
      q: '你請人把 100 棵樹的 RandomForest 轉成 ONNX。交回來附上圖的內容：「節點只有 1 個 TreeEnsembleClassifier，檔案 548 KB，比 pickle 小一半。」你怎麼回？',
      options: [
        { text: '先不接受：100 棵樹應該有 100 個節點，只有 1 個代表只轉到一部分，請他重轉', why: '第 02 節：整座 100 棵樹的森林在圖裡就是只有一個節點，樹的分支條件與葉值全放在那個 TreeEnsembleClassifier 算子裡。一個節點是正常的，不能拿來判斷少轉了。' },
        { text: '可以接受：只有一個節點、檔案又只有 pickle 的一半，代表轉得很精簡，不用再比對答案', why: '節點數和檔案大小說的是「存法不一樣」，不是「答案一樣」。第 03 節：翻譯出錯沒有任何錯誤訊息，只是答案悄悄不一樣，每轉一次都要對一次答案。' },
        { text: '一個節點是正常的，整座森林就放在那一個節點裡；要確認轉對了沒，請他附上同一批資料兩邊答案比對的結果', why: '第 02 節：森林在圖裡只有一個 TreeEnsembleClassifier 節點，所以檔案才比 pickle 小。第 03 節：轉得對不對，要拿同一批資料跑兩邊、比對機率差異與類別一致率。' },
      ],
      answer: 2,
      explain: '下面是第 02、03 節實測的那個檔，逐樣切換，看每一樣證據說明的是什麼。',
      panel: res2,
      panelTitle: '看結果：四樣證據，各說明了什麼',
    },
    {
      title: '推論函式選哪一種',
      q: '你請人把 ONNX 模型接進線上 API。交回兩種推論函式（假設）：甲是收到什麼就直接送進模型；乙是先一律轉成 float32、單筆也整理成二維再送。對方說：「兩種拿 test set 測過都正常，甲比較短，用甲吧。」你怎麼回？',
      options: [
        { text: '用乙，並請他拿「一筆資料」和「float64 的資料」各再測一次：線上一次來一筆，型別也不一定是 float32', why: '第 05 節：那兩行防呆擋的就是最常見的上線錯誤。test set 一次 500 列、又是 float32，剛好碰不到這兩種情況，所以兩種寫法測起來一樣。' },
        { text: '用甲：test set 都過了，而且 ONNX 型別不對會當場報錯，出事了一定看得到', why: '當場報錯是好消息，是因為錯不會被悄悄算下去；可是在線上，它代表每一筆請求都失敗。第 05 節的兩行防呆，就是讓這些錯在上線前就不會發生。' },
        { text: '用甲，但請他換一批更大的 test set 再測一次', why: '問題不在資料多不多。test set 再大，還是一次很多列、還是 float32，碰不到線上「一次一筆」和「型別是 float64」這兩種情況。' },
      ],
      answer: 0,
      explain: '下面切換兩種寫法和三種送進來的資料，看會回傳什麼。',
      panel: res3,
      panelTitle: '看結果：兩種寫法 × 三種資料',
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
  const qTitle = h('p', { class: 'oj-title' });
  const qText = h('p', {});
  const opts = h('ul', { class: 'oj-opts', role: 'group', 'aria-label': '選一個答案' });
  const fb = note({ tone: 'info', html: '' });
  fb.classList.add('oj-fb');
  const retry = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    const s = saved.get();
    const picks = s.picks.slice();
    picks[s.cur] = null;
    saved.set({ ...s, picks });
    render();
    opts.querySelector('button')?.focus();
  } }, '再想一次這一題');
  const retryRow = h('p', {}, retry);
  const resHead = h('p', { class: 'oj-head' });
  const resSlot = h('div', {});
  const resBox = h('div', { class: 'oj-res' }, resHead, resSlot);
  const count = h('small', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { saved.reset(); render(); } }, '全部重來');

  el.append(h('div', { class: 'oj' },
    tabs.el,
    h('div', { class: 'oj-q' }, qTitle, qText, opts, fb, retryRow),
    resBox,
    h('div', { class: 'oj-foot' }, count, reset)));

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
      h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': String(p === i), disabled: p != null, onclick: () => pick(i), html: inlineMd(o.text) }))));
    // 作答後鎖住選項：要改答案得先按「再想一次這一題」，結果面板也會收起來
    retryRow.hidden = p == null;
    if (p == null) {
      fb.say('<p>先選一個答案。選完會告訴你對不對、為什麼，並在下面放一個可以點點看的結果。</p>', 'info');
    } else {
      const ok = p === q.answer;
      const head = ok ? '<strong>答對了。</strong>' : `<strong>不對。</strong>答案是「${inlineMd(q.options[q.answer].text)}」。你選的這個：`;
      fb.say(`<p>${head}${inlineMd(q.options[p].why)}</p>${ok ? '' : `<p>正解為什麼對：${inlineMd(q.options[q.answer].why)}</p>`}<p>${escapeHtml(q.explain)}</p>`, ok ? 'ok' : 'bad');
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
