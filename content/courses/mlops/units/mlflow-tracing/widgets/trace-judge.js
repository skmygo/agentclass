// 第 10 節：三個判斷，沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/mlflow-tracing/mlflow-tracing_ext.py）末節挑戰：
//   1. LEVEL 1：加一個標成 TOOL 的查訂單步驟，在 span 樹裡看到那個節點
//      → 改成「交回來說問訂單的都答對了，要看到什麼才接受」
//   2. LEVEL 2：寫一個「回答要根據檢索到的文件」的 scorer，正確的拒答要放行、憑空生的要抓到，用它評 v1 與 v2
//      → 改成「交回來說拿 v2 三題評過、全部通過，要不要接受」
//   3. LEVEL 3：加一行 autolog 換成真模型，span 樹裡會多一個沒標過的 CHAT_MODEL
//      → 改成「交回來說換好了、問了一題有回答，要看到什麼才接受」
// 依據（這次沒有新的實跑紀錄）：
//   - 第 1 題：一步＝一次檢索／模型呼叫／工具呼叫（第 01 節）；span_type 打錯字不報錯、UI 畫不出來、統計分不到組（第 03 節）。
//     三種寫法是假設的情況，訂單編號與狀態是假資料。
//   - 第 2 題：v1／v2 三題的回答照第 08 節的實測表；分期那題知識庫沒有文件（第 05、08 節、情境測驗第 1 題）。
//     三種 scorer 的規則是假設的，每格通過與否是把規則直接套在那三句回答上得到的。
//   - 第 3 題：autolog 之後每次呼叫自動變成 CHAT_MODEL span、記模型名與 token 用量、跟自己標的步驟接成同一棵樹（第 09 節）。
//     兩個交件版本是假設的情況。
// 改題目或內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const CSS = `
.tj { display: grid; gap: .85rem; line-height: 1.6; }
.tj p { margin: 0; }
.tj-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.tj-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.tj-opts .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.tj-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.tj-title { font-weight: 700; }
.tj-fb p + p { margin-top: .4rem; }
.tj-res { display: grid; gap: .6rem; }
.tj-res[hidden] { display: none; }
.tj-head { font-size: .9rem; color: var(--ac-fg-muted); }
.tj-ctl { display: grid; gap: .25rem; }
.tj-ctl-l { font-size: .9rem; color: var(--ac-fg-muted); }
.tj-rows { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.tj-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .8rem; align-items: baseline; padding: .4rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.tj-k { font-size: .92rem; }
.tj-k small { display: block; font-size: .82rem; color: var(--ac-fg-muted); }
.tj-v { font-weight: 600; font-size: .92rem; margin-left: auto; text-align: right; overflow-wrap: anywhere; }
.tj-v.is-bad { color: var(--ac-danger); }
.tj-v.is-ok { color: var(--ac-ok); }
.tj-v.is-warn { color: var(--ac-warn); }
.tj-tree { display: grid; gap: .3rem; margin: 0; padding: .55rem .6rem; list-style: none; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.tj-node { display: grid; gap: .05rem; padding: .25rem .5rem; border-left: 3px solid var(--ac-border); }
.tj-node[data-depth="1"] { margin-left: 1rem; }
.tj-node[data-depth="2"] { margin-left: 2rem; }
.tj-node.is-ok { border-left-color: var(--ac-ok); }
.tj-node.is-warn { border-left-color: var(--ac-warn); }
.tj-node.is-bad { border-left-color: var(--ac-danger); }
.tj-node-n { font-size: .92rem; font-weight: 600; overflow-wrap: anywhere; }
.tj-node-t { font-weight: 400; color: var(--ac-fg-muted); }
.tj-node small { font-size: .84rem; color: var(--ac-fg-muted); }
.tj-node.is-warn small, .tj-node.is-bad small { color: var(--ac-fg); }
.tj-sum { padding: .5rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.tj-sum.is-bad { border-left-color: var(--ac-danger); }
.tj-sum.is-ok { border-left-color: var(--ac-ok); }
.tj-sum.is-warn { border-left-color: var(--ac-warn); }
.tj-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.tj-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.tj-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
@container (max-width: 480px) {
  .tj-ctl .ac-choice--seg { display: grid; }
  .tj-ctl .ac-choice--seg .ac-choice__btn { min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; }
  .tj-ctl .ac-choice--seg .ac-choice__btn + .ac-choice__btn { border-left: 0; border-top: 1px solid var(--ac-border); }
  .tj-node[data-depth="1"] { margin-left: .6rem; }
  .tj-node[data-depth="2"] { margin-left: 1.2rem; }
}
`;

// 樹的一個節點：[深度, 名稱, 類型, 說明, 色調]
const N = (depth, name, type, sub, tone) => ({ depth, name, type, sub, tone });

// ── 第 1 題：三種寫法（假設）× 問哪一題 ──
const V1 = {
  good: { label: '甲', desc: '查訂單那一步有記錄，標成 TOOL' },
  none: { label: '乙', desc: '查訂單那一步沒加上記錄' },
  typo: { label: '丙', desc: '查訂單那一步有記錄，但 TOOL 打錯成 TOOLL' },
};
function result1(ver, q) {
  const head = [N(0, 'answer', 'CHAIN', '', ''), N(1, 'retrieve', 'RETRIEVER', '', '')];
  const llm = N(1, 'fake_llm', 'LLM', '', '');
  if (q === 'ship') {
    return {
      answer: '單筆滿 1000 元免運，未滿運費 80 元。',
      tree: [...head, llm],
      sum: ['', '這題本來就不會查訂單，三種寫法的樹長得一模一樣。拿這種問題驗，分不出誰有把新的那一步記下來。切到「有訂單編號」那一題看看。'],
    };
  }
  const answer = '您的訂單 1024 已出貨。';
  if (ver === 'good') {
    return {
      answer,
      tree: [...head, N(1, '查訂單', 'TOOL', 'inputs：訂單 1024　outputs：已出貨', 'ok'), llm],
      sum: ['ok', '樹裡多了一個 TOOL 節點，inputs 是問題裡的編號、outputs 是查到的狀態。之後客戶說「明明還沒到」，你打開這一步就知道當時查到什麼。'],
    };
  }
  if (ver === 'none') {
    return {
      answer,
      tree: [...head, llm],
      sum: ['bad', '回答一樣是對的，但樹裡看不到查訂單那一步。它查了什麼、查到什麼都沒留下來，出事時你又只剩最後那一句話。'],
    };
  }
  return {
    answer,
    tree: [...head, N(1, '查訂單', 'TOOLL', '沒有這種類型：畫成一坨 JSON，「TOOL span 的失敗率」也算不到它', 'warn'), llm],
    sum: ['warn', '程式照跑、trace 照存、沒有任何錯誤訊息，只是這一步的類型不存在（第 03 節：這個欄位沒有校驗）。要打開樹看一眼才發現得了，請對方改成 TOOL 再接受。'],
  };
}

// ── 第 2 題：三種 scorer 規則（假設）× 評哪一版 prompt ──
const V2 = {
  a: { label: '甲', desc: '有檢索到文件：回答要跟文件對得上；沒有文件：只有拒答算通過' },
  b: { label: '乙', desc: '回答一律要跟檢索到的文件對得上，沒有例外' },
  c: { label: '丙', desc: '有檢索到文件：回答要跟文件對得上；沒有文件：一律放行' },
};
// 第 08 節的實測回答；分期那題知識庫沒有文件
const ANS = {
  v1: [
    ['退貨要多久內？', '退貨期限為 7 天，商品需保留原包裝與吊牌。', true, 'ok'],
    ['運費怎麼算？', '單筆滿 1000 元免運，未滿運費 80 元。', true, 'ok'],
    ['可以分期嗎？', '可以分期，通常提供 3 期與 6 期免利息。', false, 'made'],
  ],
  v2: [
    ['退貨要多久內？', '您好，退貨期限為 7 天，商品需保留原包裝與吊牌。', true, 'ok'],
    ['運費怎麼算？', '您好，單筆滿 1000 元免運，未滿運費 80 元。', true, 'ok'],
    ['可以分期嗎？', '您好，手冊裡沒有寫。', false, 'refuse'],
  ],
};
function pass2(rule, hasDoc, kind) {
  if (hasDoc) return true; // 有文件的兩題，回答都出自文件
  if (rule === 'b') return false; // 沒有文件就判不通過，不管是拒答還是編的
  if (rule === 'c') return true; // 沒有文件一律放行
  return kind === 'refuse';
}
function sum2(rule, ver) {
  if (ver === 'v2') {
    if (rule === 'b') return ['bad', '分期那題答的是「手冊裡沒有寫。」，這是正確的拒答，卻被判不通過：少了例外，誤殺了它（跟第 06 節 has_number 的情況一樣）。'];
    return ['', '在 v2 上，甲和丙的結果一模一樣：三題全過。光看 v2，分不出哪一個抓得到憑空編的答案。切到 v1 看看。'];
  }
  if (rule === 'c') return ['bad', '分期那題知識庫沒有文件，v1 卻答得很篤定，這條規則照樣放行：它抓不到憑空生出來的答案，正是這個 scorer 該抓的那一種。'];
  if (rule === 'b') return ['warn', '在 v1 上它抓到了分期那句編的答案。可是切回 v2，正確的拒答也會被判不通過。'];
  return ['ok', '分期那句憑空編的答案被抓到了；切回 v2，正確的拒答會放行。兩版都看過、兩個結果都對，才接受。'];
}

// ── 第 3 題：兩個交件版本（假設）× 看哪裡 ──
const V3 = {
  on: { label: '甲', desc: '換成真的模型，也加了那一行 autolog' },
  off: { label: '乙', desc: '換成真的模型，沒加那一行 autolog' },
};

export function mount(el, ctx) {
  const { h, note, choiceGroup, inlineMd } = ctx.lib;
  ctx.css(CSS);
  const fine = (t) => h('p', { class: 'tj-fine' }, t);
  const sumBox = () => h('p', { class: 'tj-sum', role: 'status' });
  const setSum = (box, tone, text) => { box.className = `tj-sum${tone ? ` is-${tone}` : ''}`; box.textContent = text; };
  const row = (k, v, tone, sub) => h('li', { class: 'tj-row' },
    h('span', { class: 'tj-k' }, k, sub ? h('small', {}, sub) : null),
    h('span', { class: `tj-v${tone ? ` is-${tone}` : ''}` }, v));
  const ctl = (label, group) => h('div', { class: 'tj-ctl' }, h('span', { class: 'tj-ctl-l' }, label), group.el);
  const tree = (nodes, label) => h('ul', { class: 'tj-tree', 'aria-label': label },
    ...nodes.map((n) => h('li', { class: `tj-node${n.tone ? ` is-${n.tone}` : ''}`, 'data-depth': String(n.depth) },
      h('span', { class: 'tj-node-n' }, n.name, h('span', { class: 'tj-node-t' }, `（${n.type}）`)),
      n.sub ? h('small', {}, n.sub) : null)));

  // ── 結果一 ──
  let ver1 = 'none';
  let q1 = 'order';
  const out1 = h('div', { class: 'tj-res' });
  const sum1 = sumBox();
  const verPick1 = choiceGroup(Object.entries(V1).map(([id, v]) => ({ id, label: v.label })), {
    label: '交回來的三種寫法（假設）', variant: 'seg', value: ver1,
    onChange: (id) => { if (id == null) return; ver1 = id; draw1(); } });
  const qPick1 = choiceGroup([
    { id: 'order', label: '有訂單編號：我的訂單 1024 到哪了？' },
    { id: 'ship', label: '沒有訂單編號：運費怎麼算？' },
  ], { label: '拿哪一題去看', variant: 'seg', value: q1,
    onChange: (id) => { if (id == null) return; q1 = id; draw1(); } });
  function draw1() {
    const r = result1(ver1, q1);
    out1.replaceChildren(
      h('ul', { class: 'tj-rows' }, row(`寫法${V1[ver1].label}`, V1[ver1].desc), row('最後那句回答', r.answer, 'ok')),
      tree(r.tree, '這一題的 span 樹'));
    setSum(sum1, r.sum[0], r.sum[1]);
  }
  const res1 = h('div', { class: 'tj-res' },
    ctl('交回來的三種寫法（假設）', verPick1), ctl('拿哪一題去看', qPick1), out1, sum1,
    fine('三種寫法、訂單編號和狀態都是假設的。一步可以是一次檢索、一次模型呼叫或一次工具呼叫，照第 01 節；span_type 打錯字不報錯、UI 畫不出來、統計分不到組，照第 03 節。'));

  // ── 結果二 ──
  let rule2 = 'c';
  let ver2 = 'v2';
  const rows2 = h('ul', { class: 'tj-rows' });
  const sumEl2 = sumBox();
  const rulePick = choiceGroup(Object.entries(V2).map(([id, v]) => ({ id, label: v.label })), {
    label: '交回來的三種 scorer 規則（假設）', variant: 'seg', value: rule2,
    onChange: (id) => { if (id == null) return; rule2 = id; draw2(); } });
  const verPick2 = choiceGroup([
    { id: 'v1', label: 'prompt v1（沒有拒答規則）' },
    { id: 'v2', label: 'prompt v2（加了拒答規則）' },
  ], { label: '拿哪一版的三題去評', variant: 'seg', value: ver2,
    onChange: (id) => { if (id == null) return; ver2 = id; draw2(); } });
  function draw2() {
    const list = ANS[ver2];
    const results = list.map(([, , hasDoc, kind]) => pass2(rule2, hasDoc, kind));
    const okCount = results.filter(Boolean).length;
    rows2.replaceChildren(
      row(`規則${V2[rule2].label}`, V2[rule2].desc),
      ...list.map(([q, a, hasDoc], i) => row(q, results[i] ? '通過' : '不通過',
        results[i] ? 'ok' : 'bad', `${hasDoc ? '有檢索到文件' : '知識庫沒有文件'}；回答：${a}`)),
      row('這一版', `三題過 ${okCount} 題`));
    const [tone, text] = sum2(rule2, ver2);
    setSum(sumEl2, tone, text);
  }
  const res2 = h('div', { class: 'tj-res' },
    ctl('交回來的三種 scorer 規則（假設）', rulePick), ctl('拿哪一版的三題去評', verPick2), rows2, sumEl2,
    fine('三種規則是假設的；每一題的回答照第 08 節的實測原文，分期那題知識庫沒有文件。通過與否是把規則直接套在那句回答上。'));

  // ── 結果三 ──
  let ver3 = 'off';
  let view3 = 'answer';
  const out3 = h('div', { class: 'tj-res' });
  const sum3 = sumBox();
  const verPick3 = choiceGroup(Object.entries(V3).map(([id, v]) => ({ id, label: v.label })), {
    label: '交回來的兩個版本（假設）', variant: 'seg', value: ver3,
    onChange: (id) => { if (id == null) return; ver3 = id; draw3(); } });
  const viewPick3 = choiceGroup([
    { id: 'answer', label: '只看回答' },
    { id: 'tree', label: '打開 span 樹' },
  ], { label: '看哪裡', variant: 'seg', value: view3,
    onChange: (id) => { if (id == null) return; view3 = id; draw3(); } });
  function draw3() {
    const info = row(`版本${V3[ver3].label}`, V3[ver3].desc);
    if (view3 === 'answer') {
      out3.replaceChildren(h('ul', { class: 'tj-rows' }, info,
        row('問「退貨要多久內？」', '有回答，而且跟假模型的說法不一樣', 'ok')));
      setSum(sum3, '', '兩個版本都有回答，也都跟假模型答得不一樣：這只證明模型換掉了，看不出 tracing 有沒有把新的模型記下來。切到「打開 span 樹」看看。');
      return;
    }
    const base = [N(0, 'answer', 'CHAIN', '', ''), N(1, 'retrieve', 'RETRIEVER', '', ''), N(1, '呼叫模型那一步', 'LLM', '', '')];
    if (ver3 === 'on') {
      out3.replaceChildren(h('ul', { class: 'tj-rows' }, info),
        tree([...base, N(2, '自動加上的一步', 'CHAT_MODEL', '你沒有標過它；記了模型名、每則訊息、token 用量', 'ok')], '這一題的 span 樹'));
      setSum(sum3, 'ok', '原本的那幾步都在，同一棵樹裡多了一個你沒標過的 CHAT_MODEL，裡面有模型名和 token 用量。看到這個才算接上了。');
    } else {
      out3.replaceChildren(h('ul', { class: 'tj-rows' }, info),
        tree(base, '這一題的 span 樹'));
      setSum(sum3, 'bad', '樹跟換模型之前一模一樣：沒有 CHAT_MODEL，也就沒有模型名和 token 用量。回答是真的模型生的，可是 tracing 沒有記到它。');
    }
  }
  const res3 = h('div', { class: 'tj-res' },
    ctl('交回來的兩個版本（假設）', verPick3), ctl('看哪裡', viewPick3), out3, sum3,
    fine('兩個版本是假設的。加了那一行之後，每次呼叫自動變成一個 CHAT_MODEL 的步驟、記下模型名與 token 用量、跟你自己標的步驟接成同一棵樹，照第 09 節。'));

  const questions = [
    {
      title: '新加的一步記到了沒',
      q: '客服還要能查訂單。你請人加一個查訂單的步驟，並把它標成 TOOL。交回來說：「加好了，問訂單的幾題都答對了。」你要看到什麼才接受？',
      options: [
        { text: '不用再看：問訂單的幾題都答對了，代表查訂單那一步有跑、也有記下來', why: '答對只說明最後那一句話。第 01 節：trace 的價值是每一步都留下來；查訂單那一步沒被記錄時，回答一樣是對的，出事時你卻又只剩最後那一句。' },
        { text: '拿一題有訂單編號的問題，打開它的 span 樹，看到查訂單那一步標成 TOOL，而且 inputs、outputs 是編號和查到的狀態', why: '這一步有沒有被記下來、類型標得對不對，只有在樹裡看得到；而且要拿會查訂單的問題看，不會查訂單的問題，有沒有加上記錄，樹都長得一樣。' },
        { text: '不接受：查訂單也是去找資料，應該標成 RETRIEVER，UI 才會把它畫成清單', why: '第 01 節把一步分成檢索、模型呼叫、工具呼叫，查訂單是一次工具呼叫。標成 RETRIEVER，UI 會把它畫成「找到哪幾份文件」，「TOOL span 的失敗率」這類統計也分不到它（第 03 節）。' },
      ],
      answer: 1,
      explain: '下面切換交回來的三種寫法（假設）和兩道問題，看 span 樹長什麼樣。',
      panel: res1,
      panelTitle: '看結果：三種寫法 × 問哪一題',
    },
    {
      title: '新 scorer 能不能用',
      q: '你請人寫一個 scorer：回答要根據檢索到的文件，正確的拒答要放行，憑空生出來的答案要抓到。交回來說：「拿 prompt v2 的三題評過，三題全過。」你怎麼回？',
      options: [
        { text: '接受：v2 是修好的那一版，三題全過，代表這個 scorer 規則寫對了', why: 'v2 沒有憑空編的答案，一條「沒有文件就一律放行」的規則在 v2 上也是三題全過。全過只證明它沒有誤殺，證明不了它抓得到。' },
        { text: '不接受：這種「有沒有根據」的事寫不出規則，改用另一個模型當評審比較準', why: '第 06 節：寫得出規則的事用 code-based scorer，快、免費、每次結果一樣；拿另一個模型當評審要錢、要金鑰，評審自己也會出錯。這條規則寫得出來，問題只在有沒有驗過。' },
        { text: '再要 v1 的結果：v1 分期那句憑空編的答案要被判不通過，同時 v2 那句拒答要通過', why: '抓得到該抓的、放得過該放的，兩個結果都看到才算驗完。第 06 節 refuses_when_empty 就是這樣：先問這一題本來該不該有答案，把合法的例外寫進規則。' },
      ],
      answer: 2,
      explain: '下面切換交回來的三種規則（假設）和兩版 prompt 的回答，看每一題判得對不對。',
      panel: res2,
      panelTitle: '看結果：三種規則 × 評哪一版',
    },
    {
      title: '換了真模型算不算接上',
      q: '你請人把假的模型換成 OpenAI 的真模型，加上那一行 autolog，其他都不動。交回來說：「換好了，問了一題，有回答。」你要看到什麼才接受？',
      options: [
        { text: '打開那一題的 span 樹：原本的那幾步都還在，而且同一棵樹裡多了一個你沒標過的 CHAT_MODEL', why: '第 09 節：加了那一行，每次呼叫模型都會自動變成一個 CHAT_MODEL 的步驟，記下模型名與 token 用量，跟你自己標的步驟接成同一棵樹。看到它，才知道真模型被記下來了。' },
        { text: '有回答、而且跟假模型答得不一樣，就代表真模型接上了，可以接受', why: '回答不一樣只證明模型換掉了。沒加那一行時，回答一樣是真模型生的，但樹裡沒有模型名和 token 用量，tracing 等於沒記到它。' },
        { text: '先不看結果：換了真模型，scorer、tag 和 Prompt Registry 都要跟著重寫，請他改完再交', why: '第 09 節：span 樹、tag、assessment、scorer、Prompt Registry 在真模型上一個字都不用改。會變的是回答每次不一定相同、模型那一步變慢。' },
      ],
      answer: 0,
      explain: '下面切換交回來的兩個版本（假設），先只看回答，再打開 span 樹比一比。',
      panel: res3,
      panelTitle: '看結果：兩個版本 × 看哪裡',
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
  const qTitle = h('p', { class: 'tj-title' });
  const qText = h('p', {});
  const opts = h('ul', { class: 'tj-opts', role: 'group', 'aria-label': '選一個答案' });
  const fb = note({ tone: 'info', html: '' });
  fb.classList.add('tj-fb');
  const resHead = h('p', { class: 'tj-head' });
  const resSlot = h('div', {});
  const resBox = h('div', { class: 'tj-res' }, resHead, resSlot);
  const count = h('small', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { saved.reset(); render(); } }, '全部重來');

  el.append(h('div', { class: 'tj' },
    tabs.el,
    h('div', { class: 'tj-q' }, qTitle, qText, opts, fb),
    resBox,
    h('div', { class: 'tj-foot' }, count, reset)));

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
