// 第 10 節：三個判斷，沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/model-explainability/model-explainability_ext.py）末節延伸挑戰：
//   1. LEVEL 1：找「SHAP 貢獻總和最負」的客戶、產出三句說明，並想他跟機率最低的那位是不是同一人
//      → 改成「三句話模板只拿 #1340 試過，要不要接受」（審稿後拿掉「總和最負的不一定是機率最低的」這個偏冷門的選項）
//      面板：模板有沒有「沒有」分支（假設）× #1340／#775，句子照第 08 節的實測輸出
//   2. LEVEL 2：LinearExplainer 下 mean|SHAP|、|coef|、|coef|×標準差 三種排名對照
//      → 改成「照係數大小排的重要度報告要不要接受」，面板用三欄假設的欄位示意兩種排法（只看係數／mean|SHAP|）；
//        「|係數| × 標準差」只留在面板小字（審稿意見：這層關係偏內部細節，不放進選項）
//   3. LEVEL 3：禁用欄位檢查的失敗案例，修法不是調門檻，修好後損失多少 AUC
//      → 改成「f6 沒過，交回來把門檻調成 0.02 變 PASS，要不要接受」；面板三種處理方式（假設）全都 PASS，
//        只有「拿掉重訓，並確認沒有相關欄位接手」是真的修好（「留著相關欄位」那格照第 07 節 region_score 的例子類推）
// 依據（這次沒有新的實跑紀錄）：
//   - 第 1 題：第 08 節的三句話輸出與設計表（「沒有」也要有分支、沒有就印出半句話）、第 04 節 #775 十二項全部為負。
//   - 第 2 題：第 09 節「一個係數再大，如果那一欄在資料裡幾乎不變動，它對實際預測就沒有影響力」；三欄是示意。
//   - 第 3 題：第 07 節 f6 0.0130／門檻 0.01、拿掉 f6 後 AUC 0.9699（原本 0.9684）、代理特徵 region_score（相關 0.97、AUC 0.9655、接手第一名）。
//     交件的寫法都是假設的情況。
// 改題目或內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const CSS = `
.xj { display: grid; gap: .85rem; line-height: 1.6; }
.xj p { margin: 0; }
.xj-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.xj-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.xj-opts .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.xj-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.xj-opts .ac-btn[disabled] { opacity: .72; cursor: default; }
.xj-opts .ac-btn[disabled][aria-pressed="true"] { opacity: 1; }
.xj-q > p[hidden] { display: none; }
.xj-title { font-weight: 700; }
.xj-fb p + p { margin-top: .4rem; }
.xj-res { display: grid; gap: .6rem; }
.xj-res[hidden] { display: none; }
.xj-head { font-size: .9rem; color: var(--ac-fg-muted); }
.xj-ctl { display: grid; gap: .25rem; }
.xj-ctl-l { font-size: .9rem; color: var(--ac-fg-muted); }
.xj-rows { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.xj-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .8rem; align-items: baseline; padding: .4rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.xj-k { font-size: .92rem; overflow-wrap: anywhere; }
.xj-k small { display: block; font-size: .82rem; color: var(--ac-fg-muted); }
.xj-v { font-weight: 600; font-size: .92rem; margin-left: auto; text-align: right; overflow-wrap: anywhere; }
.xj-v.is-bad { color: var(--ac-danger); }
.xj-v.is-ok { color: var(--ac-ok); }
.xj-v.is-warn { color: var(--ac-warn); }
.xj-out { display: grid; gap: .3rem; padding: .6rem .75rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .93rem; }
.xj-out p { overflow-wrap: anywhere; }
.xj-out .is-broken { color: var(--ac-danger); font-weight: 600; }
.xj-out .is-broken small { display: block; font-weight: 400; font-size: .82rem; }
.xj-sum { padding: .5rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.xj-sum.is-bad { border-left-color: var(--ac-danger); }
.xj-sum.is-ok { border-left-color: var(--ac-ok); }
.xj-sum.is-warn { border-left-color: var(--ac-warn); }
.xj-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.xj-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.xj-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
@container (max-width: 480px) {
  .xj-ctl .ac-choice--seg { display: grid; }
  .xj-ctl .ac-choice--seg .ac-choice__btn { min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; }
  .xj-ctl .ac-choice--seg .ac-choice__btn + .ac-choice__btn { border-left: 0; border-top: 1px solid var(--ac-border); }
  .xj-v { margin-left: 0; text-align: left; }
}
`;

// ── 第 1 題：模板（假設）× 客戶，句子照第 08 節的輸出 ──
const CUST = {
  c1340: {
    head: '這位客戶（編號 1340）未來一季的流失機率我們估計是 98.6%，所有客戶的平均是 48.8%。',
    up: '把機率推高最多的是 合約剩餘月數指標（目前值 +1.45，推動 +0.235）、方案滿意度分數（目前值 −0.54，推動 +0.103）、帳單金額變化（目前值 −2.19，推動 +0.058）。',
    down: '往下拉的則有 續約提醒回應（目前值 +0.10，推動 −0.001）、推薦人數（目前值 +0.06，推動 −0.000）。',
  },
  c775: {
    head: '這位客戶（編號 775）未來一季的流失機率我們估計是 0.4%，所有客戶的平均是 48.8%。',
    up: null,
    down: '往下拉的則有 合約剩餘月數指標（目前值 −1.26，推動 −0.215）、競品優惠曝光度（目前值 −4.16，推動 −0.097）、方案滿意度分數（目前值 +0.84，推動 −0.052）。',
  },
};
function result1(tpl, cust) {
  const c = CUST[cust];
  const lines = [[c.head]];
  if (c.up) lines.push([c.up]);
  else if (tpl === 'branch') lines.push(['沒有任何一項在推高流失機率。']);
  else lines.push(['把機率推高最多的是 。', '這一句只剩半句：這位客戶沒有任何一項在推高，模板卻只會寫「推高最多的是…」']);
  lines.push([c.down]);
  let sum;
  if (cust === 'c1340') sum = ['', '#1340 有好幾項在推高，兩種模板印出來一模一樣。這就是交回來看到的樣子：只拿他試過，分不出模板有沒有處理「一項都沒有」的情況。換成 #775 看看。'];
  else if (tpl === 'branch') sum = ['ok', '#775 十二項全是負的，有「沒有」分支的模板照樣印出完整的三句話。'];
  else sum = ['bad', '#775 十二項全是負的，少了「沒有」分支的模板就印出半句話。第 08 節說上線後炸掉的都是這種邊界情況；只拿 #1340 試，永遠看不到這一句。'];
  return { lines, sum };
}

// ── 第 2 題：三種排法 × 三欄假設的欄位（示意）──
const COLS2 = {
  X: { coef: '大', spread: '幾乎都一樣' },
  Y: { coef: '中', spread: '差很多' },
  Z: { coef: '小', spread: '差得中等' },
};
const ORDER2 = {
  coef: ['X', 'Y', 'Z'],
  shap: ['Y', 'Z', 'X'],
};
function result2(method) {
  const order = ORDER2[method];
  const rows = order.map((id, i) => {
    const c = COLS2[id];
    const tone = method === 'coef' && id === 'X' ? 'bad' : '';
    return [`第 ${i + 1} 名：${id} 欄`, `係數${c.coef}，客戶之間${c.spread}`, tone];
  });
  let sum;
  if (method === 'coef') sum = ['bad', '只看係數，X 欄排第一。可是 X 欄在客戶之間幾乎都一樣，每一位客戶都跟平均差不多，它對實際預測幾乎推不動。這份排名講的是「係數多大」，不是「哪一欄在影響預測」。'];
  else sum = ['ok', '照 mean|SHAP| 排，X 欄掉到最後：它在客戶之間幾乎都一樣，每一位都跟平均差不多，係數再大也推不動預測。這份排名回答的才是「哪幾欄在影響預測」。'];
  return { rows, sum };
}

// ── 第 3 題：處理方式（假設），三種都 PASS ──
const R3 = {
  thr: {
    rows: [
      ['禁用欄位檢查', 'PASS', 'warn', '0.0130 低於新門檻 0.02'],
      ['模型還在用 f6 的資訊嗎', '還在用', 'bad', 'mean|SHAP| 一樣是 0.0130，只是門檻變鬆了'],
      ['測試集 AUC', '0.9684（沒動）', '', '模型根本沒重訓'],
    ],
    sum: ['bad', '報告變綠了，f6 卻照樣在影響決策。第 07 節：這時候該做的不是把門檻調到 0.02。'],
  },
  proxy: {
    rows: [
      ['禁用欄位檢查', 'PASS', 'warn', 'f6 根本不在欄位清單裡'],
      ['模型還在用 f6 的資訊嗎', '可能還在用，換成相關的那一欄', 'bad', '第 07 節：相關 0.97 的 region_score 直接接手重要度第一名'],
      ['測試集 AUC', '幾乎沒掉', '', '相關的那一欄把資訊補回來了（第 07 節的例子：0.9684 → 0.9655）'],
    ],
    sum: ['bad', '檢查 PASS、AUC 也沒掉，看起來最漂亮，可是模型照樣在用那個資訊，只是換了個名字。第 07 節：只查名字的合規檢查，是會被繞過去的；要看重要度裡有沒有一欄突然衝上前面。'],
  },
  drop: {
    rows: [
      ['禁用欄位檢查', 'PASS', 'ok', 'f6 已經不在訓練資料裡'],
      ['模型還在用 f6 的資訊嗎', '用不到了', 'ok', '重要度裡沒有相關的欄位衝上來'],
      ['測試集 AUC', '0.9699（原本 0.9684）', 'ok', '沒有損失，還高一點點'],
    ],
    sum: ['ok', '這是真的修好：門檻沒動，f6 從訓練資料拿掉重訓，代價量出來了，也確認沒有別的欄位頂上來。最後照第 07 節第 ③ 步，把檢查寫進管線。'],
  },
};

export function mount(el, ctx) {
  const { h, note, choiceGroup, inlineMd } = ctx.lib;
  ctx.css(CSS);
  const fine = (t) => h('p', { class: 'xj-fine' }, t);
  const sumBox = () => h('p', { class: 'xj-sum', role: 'status' });
  const setSum = (box, tone, text) => { box.className = `xj-sum${tone ? ` is-${tone}` : ''}`; box.textContent = text; };
  const row = (k, v, tone, sub) => h('li', { class: 'xj-row' },
    h('span', { class: 'xj-k' }, k, sub ? h('small', {}, sub) : null),
    h('span', { class: `xj-v${tone ? ` is-${tone}` : ''}` }, v));
  const ctl = (label, node) => h('div', { class: 'xj-ctl' }, h('span', { class: 'xj-ctl-l' }, label), node);
  const seg = (items, label, value, set) => choiceGroup(items, {
    label, variant: 'seg', value, onChange: (id) => { if (id == null) return; set(id); } });

  // ── 結果一 ──
  let tpl1 = 'plain';
  let cust1 = 'c1340';
  const out1 = h('div', { class: 'xj-out', 'aria-label': '模板印出來的三句話' });
  const sum1 = sumBox();
  const tplPick = seg([{ id: 'plain', label: '甲：只會寫「推高最多的是…」' }, { id: 'branch', label: '乙：多一個「沒有」的分支' }],
    '交回來的模板（假設）', tpl1, (id) => { tpl1 = id; draw1(); });
  const custPick = seg([{ id: 'c1340', label: '#1340 高流失' }, { id: 'c775', label: '#775 低流失（十二項全是負的）' }],
    '拿哪一位客戶試', cust1, (id) => { cust1 = id; draw1(); });
  function draw1() {
    const r = result1(tpl1, cust1);
    out1.replaceChildren(...r.lines.map(([t, broken]) => (broken
      ? h('p', { class: 'is-broken' }, t, h('small', {}, broken))
      : h('p', {}, t))));
    setSum(sum1, r.sum[0], r.sum[1]);
  }
  const res1 = h('div', { class: 'xj-res' },
    ctl('交回來的模板（假設）', tplPick.el), ctl('拿哪一位客戶試', custPick.el),
    h('p', { class: 'xj-ctl-l' }, '印出來的三句話：'), out1, sum1,
    fine('兩種模板是假設的情況。完整的句子照第 08 節的輸出；甲那一格的半句話，是照第 08 節「沒有這個分支就會印出半句話」推出來的。'));

  // ── 結果二 ──
  let method2 = 'coef';
  const rows2 = h('ul', { class: 'xj-rows' });
  const sum2 = sumBox();
  const methodPick = seg([
    { id: 'coef', label: '只看係數大小' },
    { id: 'shap', label: 'mean|SHAP|' },
  ], '怎麼排', method2, (id) => { method2 = id; draw2(); });
  function draw2() {
    const r = result2(method2);
    rows2.replaceChildren(...r.rows.map(([k, v, tone]) => row(k, v, tone)));
    setSum(sum2, r.sum[0], r.sum[1]);
  }
  const res2 = h('div', { class: 'xj-res' },
    ctl('怎麼排', methodPick.el), rows2, sum2,
    fine('X、Y、Z 三欄是為了說明而假設的欄位（示意，不是實測），照第 09 節「係數再大，那一欄幾乎不變動就沒有影響力」。第 09 節也提到，照「|係數| × 標準差」排會跟 mean|SHAP| 一致。'));

  // ── 結果三 ──
  let way3 = 'thr';
  const rows3 = h('ul', { class: 'xj-rows' });
  const sum3 = sumBox();
  const wayPick = seg([
    { id: 'thr', label: '甲：門檻改成 0.02' },
    { id: 'proxy', label: '乙：拿掉 f6，留著相關欄位' },
    { id: 'drop', label: '丙：拿掉 f6，查過相關欄位' },
  ], '交回來的處理方式（假設）', way3, (id) => { way3 = id; draw3(); });
  function draw3() {
    const r = R3[way3];
    rows3.replaceChildren(...r.rows.map(([k, v, tone, sub]) => row(k, v, tone, sub)));
    setSum(sum3, r.sum[0], r.sum[1]);
  }
  const res3 = h('div', { class: 'xj-res' },
    ctl('交回來的處理方式（假設）', wayPick.el), rows3, sum3,
    fine('三種處理方式是假設的情況。f6 的 0.0130、門檻 0.01、拿掉 f6 後的 AUC 0.9699 照第 07 節的實測；乙那一格是照第 07 節 f2 與 region_score 的例子類推，不是 f6 的實跑結果。'));

  const questions = [
    {
      title: '三句話只拿高風險客戶試過',
      q: '你請人把第 08 節的三句話做成自動產生。交回來說：「拿 #1340 試過，三句話都很通順。」你怎麼回？',
      options: [
        { text: '可以接受：#1340 三句話都正常，模板就寫對了', why: '#1340 有好幾項在推高，不管模板有沒有處理「一項都沒有」的情況，印出來都一樣。第 08 節：低風險那位十二項全是負的，沒有「沒有」分支就會印出半句話。' },
        { text: '先不接受：請他再拿十二項全是負的 #775 跑一次，要看到「沒有任何一項在推高」那句', why: '第 08 節：「沒有」也要有分支，上線後炸掉的都是這種邊界情況。拿一位沒有任何一項在推高的客戶試，才看得出模板有沒有處理這個情況。' },
        { text: '先不接受：請他把三句話改得更口語一點，客服打電話時比較好念', why: '句子口不口語是風格問題，不是這份交件能不能用的問題。#1340 有好幾項在推高，只拿他試，看不出模板遇到「一項都沒有在推高」的客戶會怎樣；第 08 節：沒有「沒有」分支就會印出半句話。' },
      ],
      answer: 1,
      explain: '下面切換兩種模板和兩位客戶，看印出來的三句話。',
      panel: res1,
      panelTitle: '看結果：兩種模板 × 兩位客戶',
    },
    {
      title: '照係數大小排的重要度報告',
      q: '你請人用 logistic regression 做一份「哪幾欄最影響預測」的報告。交回來的排名是照每一欄係數的大小排的，說：「線性模型的係數就是重要度。」你怎麼回？',
      options: [
        { text: '可以接受：係數越大，那一欄對預測的影響就越大，照係數排就是重要度', why: '第 09 節：一個係數再大，如果那一欄在資料裡幾乎不變動，它對實際預測就沒有影響力。照係數排，只說得出係數多大，說不出哪一欄真的在推動預測。' },
        { text: '可以接受：前三名看起來合理就好，後面的名次本來就不太重要', why: '看起來合理不是證據。照係數排的報告，前三名也可能有「係數大、客戶之間幾乎都一樣」的欄位，它實際上推不動預測，卻排在最前面。' },
        { text: '先不接受：請他改照 mean|SHAP| 排；係數大，不代表這一欄真的推得動預測', why: '第 09 節：一個係數再大，如果那一欄在資料裡幾乎不變動，它對實際預測就沒有影響力。mean|SHAP| 看的是每一位客戶身上這一欄實際推了多少，回答的才是「哪幾欄最影響預測」。' },
      ],
      answer: 2,
      explain: '下面切換兩種排法，看三欄假設的欄位排出來的順序。',
      panel: res2,
      panelTitle: '看結果：兩種排法（示意）',
    },
    {
      title: '禁用欄位檢查沒過，門檻改一改',
      q: '你請人把第 07 節的禁用欄位檢查接進管線，f6 沒過（mean|SHAP| 0.0130，門檻 0.01）。交回來說：「門檻改成 0.02，現在 PASS 了。」你怎麼回？',
      options: [
        { text: '先不接受：門檻改回 0.01，請他拿掉 f6 重訓、回報 AUC 差多少，並看有沒有別的欄位頂上來', why: '第 07 節：f6 沒過，該做的不是調門檻，而是拿掉它重訓看代價，再確認沒有代理特徵頂上來。實測拿掉 f6 之後 AUC 是 0.9699，比原本的 0.9684 還高一點點。' },
        { text: '可以接受：報告是綠的，檢查也已經接進管線了', why: '門檻調到 0.02，報告會變綠，可是 f6 的 mean|SHAP| 還是 0.0130，模型照樣拿它在做決策。第 07 節：這時候該做的不是把門檻調到 0.02。' },
        { text: '先不接受：門檻改回 0.01，請他拿掉 f6 重訓，檢查 PASS 就可以送審', why: '第 07 節：第 ② 步比第 ① 步重要。特徵表裡只要有一欄跟 f6 高度相關，它就會接手，檢查照樣 PASS——模型照樣在用那個資訊，只是換了個名字。' },
      ],
      answer: 0,
      explain: '下面切換三種處理方式：三種檢查都 PASS，看哪一種是真的修好。',
      panel: res3,
      panelTitle: '看結果：三種處理方式',
    },
  ];

  // ── 題組 ──
  const n = questions.length;
  const okState = (s) => s && Array.isArray(s.picks) && s.picks.length === n
    && s.picks.every((p) => p === null || (Number.isInteger(p) && p >= 0 && p < 3))
    && Number.isInteger(s.cur) && s.cur >= 0 && s.cur < n;
  const saved = ctx.persist('judge', { default: { cur: 0, picks: Array(n).fill(null) }, validate: okState, version: 2 });

  const tabs = choiceGroup(questions.map((q, i) => ({ id: String(i), label: `第 ${i + 1} 題` })), {
    label: '選一題', variant: 'pill', value: String(saved.get().cur),
    onChange: (id) => { if (id == null) return; saved.set({ ...saved.get(), cur: Number(id) }); render(); },
  });
  const qTitle = h('p', { class: 'xj-title' });
  const qText = h('p', {});
  const opts = h('ul', { class: 'xj-opts', role: 'group', 'aria-label': '選一個答案' });
  const fb = note({ tone: 'info', html: '' });
  fb.classList.add('xj-fb');
  const retry = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    const s = saved.get();
    const picks = s.picks.slice();
    picks[s.cur] = null;
    saved.set({ ...s, picks });
    render();
    opts.querySelector('button')?.focus();
  } }, '再想一次這一題');
  const retryRow = h('p', {}, retry);
  const resHead = h('p', { class: 'xj-head' });
  const resSlot = h('div', {});
  const resBox = h('div', { class: 'xj-res' }, resHead, resSlot);
  const count = h('small', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { saved.reset(); render(); } }, '全部重來');

  el.append(h('div', { class: 'xj' },
    tabs.el,
    h('div', { class: 'xj-q' }, qTitle, qText, opts, fb, retryRow),
    resBox,
    h('div', { class: 'xj-foot' }, count, reset)));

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
