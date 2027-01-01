// 第 08 節：三個判斷，沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/model-monitoring/model-monitoring_ext.py）末節挑戰：
//   1. LEVEL 1：把 f7 壓扁、看它會不會被指出來、準確率掉多少 → 改成「兩批都有欄位漂移，先查哪一批」
//      （PSI 最大的那一欄不等於最該擔心的那一欄；要看模型輸出變了沒有）
//   2. LEVEL 2：「連續 3 次」換成「最近 4 個視窗有 3 次超標」，兩種門檻下比觸發週 → 改成「有人提議換規則，要不要接受」
//   3. LEVEL 3：換掉 Evidently 預設、門檻用對照組校準 → 改成「換了方法的報告，交回來要看到什麼才接受」
//      原 LEVEL 3 的另一條路（加分類品質報告）用到前文沒出現過的名詞，不考。
// 數字來源（這次沒有新的實跑紀錄）：
//   - 甲批（f0 平移、f3 放大）：最大 PSI 0.558、預測 PSI 0.166、判正率 0.520 → 0.444、準確率 0.916 → 0.864，照課文第 02、03 節。
//   - 乙批（f7 乘 0.4）：f7 PSI 2.083、準確率 0.914，照實驗場末節 LEVEL 1 參考解答的實測數字（2026-12-10 版）。
//   - 8 週的最大 PSI 與最吵的欄照課文第 05 節的表；兩種規則的觸發週由這張表直接套出來，
//     與實驗場末節 LEVEL 2 參考解答的實測輸出一致（0.25：第 8／8 週；0.1：第 6／4 週）。
//   - 自己算的 PSI 0.558 與 Evidently 的 PSI 0.973（同一份漂移資料的 f3）照課文第 04 節。
// 改題目或內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const CSS = `
.mj2 { display: grid; gap: .85rem; line-height: 1.6; }
.mj2 p { margin: 0; }
.mj2-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.mj2-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.mj2-opts .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.mj2-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.mj2-fb p + p { margin-top: .4rem; }
.mj2-res { display: grid; gap: .6rem; }
.mj2-res[hidden] { display: none; }
.mj2-head { font-size: .9rem; color: var(--ac-fg-muted); }
.mj2-ctl { display: grid; gap: .25rem; }
.mj2-ctl-l { font-size: .9rem; color: var(--ac-fg-muted); }
.mj2-rows { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.mj2-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .8rem; align-items: baseline; padding: .4rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.mj2-k { font-size: .92rem; }
.mj2-k small { display: block; font-size: .82rem; color: var(--ac-fg-muted); }
.mj2-v { font-weight: 600; font-size: .92rem; margin-left: auto; text-align: right; overflow-wrap: anywhere; }
.mj2-v.is-bad { color: var(--ac-danger); }
.mj2-v.is-ok { color: var(--ac-ok); }
.mj2-weeks { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.mj2-wk { display: grid; grid-template-columns: 4.2em 1fr auto; gap: .2rem .6rem; align-items: center; padding: .3rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .92rem; }
.mj2-wk.is-over { border-color: var(--ac-warn); }
.mj2-wk.is-fire { border: 2px solid var(--ac-danger); }
.mj2-wk-n { font-weight: 600; }
.mj2-wk-s { color: var(--ac-fg-muted); }
.mj2-wk-t { font-weight: 600; text-align: right; }
.mj2-wk-t.is-over { color: var(--ac-warn); }
.mj2-wk-t.is-fire { color: var(--ac-danger); }
.mj2-checks { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.mj2-checks label { display: flex; gap: .55rem; align-items: flex-start; min-height: 36px; padding: .35rem .55rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); cursor: pointer; }
.mj2-checks input { width: 1.15rem; height: 1.15rem; margin-top: .2rem; flex: none; accent-color: var(--ac-accent); }
.mj2-sum { padding: .5rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.mj2-sum.is-bad { border-left-color: var(--ac-danger); }
.mj2-sum.is-ok { border-left-color: var(--ac-ok); }
.mj2-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.mj2-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.mj2-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
@container (max-width: 480px) {
  .mj2-ctl .ac-choice--seg { display: grid; }
  .mj2-ctl .ac-choice--seg .ac-choice__btn { min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; }
  .mj2-ctl .ac-choice--seg .ac-choice__btn + .ac-choice__btn { border-left: 0; border-top: 1px solid var(--ac-border); }
  .mj2-wk { grid-template-columns: 3.6em 1fr; }
  .mj2-wk-t { grid-column: 1 / -1; text-align: left; }
}
`;

// 第 05 節那張表：每週的最大 PSI 與最吵的欄
const WEEKS = [
  { w: 1, psi: 0.108, col: 'f4' },
  { w: 2, psi: 0.130, col: 'f4' },
  { w: 3, psi: 0.086, col: 'f4' },
  { w: 4, psi: 0.156, col: 'f4' },
  { w: 5, psi: 0.150, col: 'f3' },
  { w: 6, psi: 0.352, col: 'f3' },
  { w: 7, psi: 0.431, col: 'f3' },
  { w: 8, psi: 0.526, col: 'f3' },
];

// 兩種規則第一次觸發在第幾週（沒觸發回 null）
function fireWeek(rule, thr) {
  let streak = 0;
  for (let i = 0; i < WEEKS.length; i += 1) {
    const over = WEEKS[i].psi >= thr;
    streak = over ? streak + 1 : 0;
    if (rule === 'streak' && streak >= 3) return WEEKS[i].w;
    if (rule === 'recent') {
      const recent = WEEKS.slice(Math.max(0, i - 3), i + 1).filter((x) => x.psi >= thr).length;
      if (recent >= 3) return WEEKS[i].w;
    }
  }
  return null;
}

const CHECKS = [
  { id: 'ctrl', text: '附了用同一份設定跑對照組（訓練集對沒動過的測試集）的分數',
    miss: '沒有對照組，就不知道這套方法在什麼都沒發生時會給多高的分數（第 04 節：對照組不是可選的）。' },
  { id: 'above', text: '門檻訂在對照組的分數之上，而且對照組一欄都沒被判漂移',
    miss: '門檻要落在雜訊底線之上，不然什麼都沒發生也會叫（第 02 節）。' },
  { id: 'catch', text: '漂移資料那一份，被判漂移的正好是動過的 f0 與 f3',
    miss: '還要確認它抓得到真的漂移，而且抓對欄：第 01 節那批只動了 f0 與 f3。' },
  { id: 'borrow', fake: true, text: '門檻用 0.25：業界慣例，也跟第 02 節自己算 PSI 時用的一樣',
    why: '門檻綁在某一個實作上：同一份漂移資料的 f3，自己算是 0.558，Evidently 的 PSI 是 0.973（第 04 節）。數字搬過來不等於校準過；慣例也只是起點（第 02 節）。' },
  { id: 'html', fake: true, text: '報告順利產出，HTML 打得開，圖表都在',
    why: '報告產得出來只說明程式能跑，不說明門檻對不對。第 04 節用預設設定也產得出完整的報告，對照組照樣被判 3 欄漂移。' },
];

export function mount(el, ctx) {
  const { h, note, choiceGroup, inlineMd } = ctx.lib;
  ctx.css(CSS);
  const fine = (t) => h('p', { class: 'mj2-fine' }, t);
  const sumBox = () => h('p', { class: 'mj2-sum', role: 'status' });
  const setSum = (box, tone, html) => { box.className = `mj2-sum${tone ? ` is-${tone}` : ''}`; box.innerHTML = html; };
  const row = (k, v, tone, sub) => h('li', { class: 'mj2-row' },
    h('span', { class: 'mj2-k' }, k, sub ? h('small', {}, sub) : null),
    h('span', { class: `mj2-v${tone ? ` is-${tone}` : ''}` }, v));
  const ctl = (label, group) => h('div', { class: 'mj2-ctl' }, h('span', { class: 'mj2-ctl-l' }, label), group.el);

  // ── 結果一：甲批、乙批 ──
  let batch = 'b';
  const rows1 = h('ul', { class: 'mj2-rows' });
  const sum1 = sumBox();
  const batchPick = choiceGroup([
    { id: 'a', label: '甲批：f0 平移、f3 放大' },
    { id: 'b', label: '乙批：只有 f7 被壓扁' },
  ], { label: '看哪一批', variant: 'seg', value: batch,
    onChange: (id) => { if (id == null) return; batch = id; draw1(); } });
  function draw1() {
    const a = batch === 'a';
    rows1.replaceChildren(
      row('動了哪幾欄', a ? 'f0 整欄平移、f3 整欄放大' : '只有 f7 被壓扁，其他 11 欄沒動'),
      row('最大 PSI', a ? '0.558（f3）' : '2.083（f7）', 'bad', '立刻看得到'),
      row('標籤回來之後的準確率', a ? '0.916 → 0.864' : '0.916 → 0.914', a ? 'bad' : 'ok', '要等標籤，可能好幾週'));
    if (a) {
      setSum(sum1, 'bad', 'PSI 比乙批小，卻是真的傷到模型的那一批：準確率掉了一截。不用等標籤也看得出來，第 03 節它的預測漂移是 0.166，判正率從 0.520 掉到 0.444，模型的輸出已經跟著變了。');
    } else {
      setSum(sum1, 'ok', 'PSI 是甲批的好幾倍，準確率卻幾乎沒動。f7 是模型算機率時幾乎用不到的一欄，漂得再遠，模型的答案也幾乎不受影響。PSI 量的是這一欄變了多少，不是模型受到多少影響。切到甲批比比看。');
    }
  }
  const res1 = h('div', { class: 'mj2-res' }, ctl('看哪一批', batchPick), rows1, sum1,
    fine('甲批的數字照第 02、03 節；乙批的 2.083、0.914 是實驗場末節參考解答的實測數字（2026-12-10 版）。兩批都是刻意造出來的練習資料。'));

  // ── 結果二：兩種規則 × 兩個門檻，套在第 05 節那 8 週 ──
  let rule = 'recent';
  let thr = '0.1';
  const weeks = h('ul', { class: 'mj2-weeks' });
  const sum2 = sumBox();
  const rulePick = choiceGroup([
    { id: 'streak', label: '連續 3 週超標' },
    { id: 'recent', label: '最近 4 週有 3 週超標' },
  ], { label: '重訓規則', variant: 'seg', value: rule,
    onChange: (id) => { if (id == null) return; rule = id; draw2(); } });
  const thrPick = choiceGroup([
    { id: '0.25', label: '門檻 0.25' },
    { id: '0.1', label: '門檻 0.1' },
  ], { label: '超標的門檻', variant: 'seg', value: thr,
    onChange: (id) => { if (id == null) return; thr = id; draw2(); } });
  function draw2() {
    const t = Number(thr);
    const fire = fireWeek(rule, t);
    weeks.replaceChildren(...WEEKS.map((x) => {
      const over = x.psi >= t;
      const isFire = x.w === fire;
      const after = fire != null && x.w > fire;
      const tag = isFire ? '超標，這週觸發' : over ? (after ? '超標（已觸發過）' : '超標') : '沒超標';
      return h('li', { class: `mj2-wk${isFire ? ' is-fire' : over ? ' is-over' : ''}` },
        h('span', { class: 'mj2-wk-n' }, `第 ${x.w} 週`),
        h('span', { class: 'mj2-wk-s' }, `最大 PSI ${x.psi.toFixed(3)}，最吵的是 ${x.col}`),
        h('span', { class: `mj2-wk-t${isFire ? ' is-fire' : over ? ' is-over' : ''}` }, tag));
    }));
    if (t === 0.25) {
      setSum(sum2, '', `兩種規則都在第 ${fire} 週觸發：第 6、7、8 週本來就是連在一起的三週。在這個門檻下比，看不出兩種規則有什麼不同。換到門檻 0.1 看看。`);
    } else if (rule === 'streak') {
      setSum(sum2, '', `第 3 週掉回門檻下，計數歸零；到第 ${fire} 週才觸發，那週最吵的是動過的 f3。比較保守，代價是比較晚動手。`);
    } else {
      setSum(sum2, 'bad', `第 ${fire} 週就觸發了，比「連續 3 週」早兩週。但那週最吵的是從頭到尾沒碰過的 f4：這次觸發是抽樣雜訊推出來的。它不會因為中間一週回落就歸零，真的漂移來時早一點動手，雜訊多時也更容易誤報。`);
    }
  }
  const res2 = h('div', { class: 'mj2-res' }, ctl('重訓規則', rulePick), ctl('超標的門檻', thrPick), weeks, sum2,
    fine('每週的最大 PSI 與最吵的欄照第 05 節的表；觸發在第幾週，跟實驗場末節參考解答的實測結果一致。'));

  // ── 結果三：驗收清單（混了兩格不算證據的） ──
  const checked = new Set();
  const sum3 = sumBox();
  const real = CHECKS.filter((c) => !c.fake);
  const checkList = h('ul', { class: 'mj2-checks' }, ...CHECKS.map((c) => {
    const box = h('input', { type: 'checkbox' });
    box.addEventListener('change', () => {
      if (box.checked) checked.add(c.id); else checked.delete(c.id);
      draw3(box.checked && c.fake ? c : null);
    });
    return h('li', {}, h('label', {}, box, h('span', {}, c.text)));
  }));
  function draw3(justFake) {
    const fakes = CHECKS.filter((c) => c.fake && checked.has(c.id));
    const miss = real.filter((c) => !checked.has(c.id));
    if (justFake || fakes.length) {
      const f = justFake || fakes[0];
      setSum(sum3, 'bad', `「${f.text}」這一格不算證據：${f.why}把它取消勾選，再看還差哪幾件。`);
    } else if (!miss.length) {
      setSum(sum3, 'ok', '三件真正的證據都看到了：門檻是在這套方法自己的對照組上校準的、什麼都沒發生時不會叫、真的漂移時抓得到而且抓對欄。可以接受。');
    } else if (miss.length === real.length) {
      setSum(sum3, '', '五格裡有三格是真正的證據、兩格只是看起來像。只勾你真的親眼看到結果的那幾格。');
    } else {
      setSum(sum3, 'bad', `還不能接受，還差 ${miss.length} 件。例如「${miss[0].text}」：${miss[0].miss}`);
    }
  }
  const res3 = h('div', { class: 'mj2-res' },
    h('p', {}, '勾勾看：交回來的東西裡，哪幾格算是你真的驗到的證據？'), checkList, sum3,
    fine('0.558 與 0.973 是第 04 節的實測數字；交件內容是假設的情況。'));

  const questions = [
    {
      title: '哪一批先查',
      q: '兩批練習用的生產資料都有欄位漂移。甲批是第 01 節那批（f0 平移、f3 放大），最大 PSI 0.558；乙批只有 f7 一欄被壓扁，最大 PSI 2.083。標籤還要好幾週才回來，人手只夠先查一批。你怎麼排？',
      options: [
        { text: '先查乙批：它的 PSI 是甲批的好幾倍，漂得越兇的越危險', why: 'PSI 量的是那一欄變了多少，不是模型受到多少影響。模型幾乎用不到的欄，漂得再遠，答案也不會跟著變多少。' },
        { text: '先比兩批的預測漂移，模型輸出變得多的那批先查，標籤回來再用準確率確認', why: '第 03 節：預測漂移直接看模型的輸出，不用等標籤，而且直接對應業務影響。輸出變了，才代表模型的答案跟著變了。' },
        { text: '兩批的 PSI 都超過 0.25，都直接排重訓，不用分先後', why: '第 05 節：重訓要連續超標、要有人確認，而且有些漂移的正確處理根本不是重訓。超過門檻只說明輸入變了，不說明模型的答案變了。' },
      ],
      answer: 1,
      explain: '「PSI 最大的那一欄」不等於「最該擔心的那一欄」。下面切換兩批，看最大 PSI 和標籤回來之後的準確率。',
      panel: res1,
      panelTitle: '看結果：甲批、乙批',
    },
    {
      title: '重訓規則要不要換',
      q: '有人提議把重訓規則從「連續 3 週超標」改成「最近 4 週有 3 週超標」，理由是：中間只要有一週剛好掉回門檻下，連續的計數就歸零，容易晚動手。門檻之後還會依對照組重新校準。你怎麼決定要不要接受？',
      options: [
        { text: '拿第 05 節那 8 週的紀錄，在打算用的門檻下兩種規則各套一遍，看各在第幾週觸發、觸發那週是不是雜訊', why: '規則好不好，要放在一段看過的歷史上比：它多早抓到真的漂移，又會不會被雜訊觸發。這就是第 05 節說的，把取捨寫成明確的參數，而不是憑直覺。' },
        { text: '直接接受：中間回落一週就歸零確實吃虧，越早觸發就能越早動手', why: '越早觸發，也越容易被雜訊觸發。第 05 節：靈敏度和誤報率沒有免費的午餐，沒比過就換，等於只看了一邊。' },
        { text: '維持原規則：對方在 0.25 門檻下比過，兩種都在第 8 週觸發，換不換都一樣', why: '在一個門檻下一樣，不代表換了門檻還一樣。門檻之後要重新校準，到時候兩種規則可能差上好幾週。' },
      ],
      answer: 0,
      explain: '下面切換兩種規則和兩個門檻，看第 05 節那 8 週各在哪一週觸發、觸發那週最吵的是哪一欄。',
      panel: res2,
      panelTitle: '看結果：重訓規則 × 超標的門檻',
    },
    {
      title: '換了方法的報告要不要接受',
      q: '你請人把 Evidently 報告的方法從預設換成 PSI，門檻自己訂。交回來的時候，你要看到什麼才接受？',
      options: [
        { text: '門檻用 0.25 就好：那是業界慣例，也跟第 02 節自己算 PSI 時一樣', why: '門檻綁在某一個實作上：同一份漂移資料的 f3，自己算是 0.558，Evidently 的 PSI 是 0.973（第 04 節）。換工具就要重新校準。' },
        { text: '漂移資料那份報告把 f0、f3 判成漂移，就證明這套設定抓得到', why: '只證明抓得到，沒證明什麼都沒發生時不會叫。第 04 節的預設設定也抓得到真的漂移，問題出在對照組照樣被判 3 欄漂移。' },
        { text: '同一份設定也跑了對照組：門檻訂在它的分數之上，對照組沒被判漂移', why: '第 04 節：任何工具的門檻都要用自己的「已知正常」資料校準過，對照組不是可選的。再加上漂移資料只判到動過的 f0 與 f3，就可以接受。' },
      ],
      answer: 2,
      explain: '接受一份換了方法的報告，看的是門檻有沒有在這套方法自己的對照組上校準過。下面五格裡混了兩格看起來像證據、其實不算的，勾勾看。',
      panel: res3,
      panelTitle: '看結果：哪幾格算證據',
    },
  ];

  // ── 題組 ──
  const n = questions.length;
  const okState = (s) => s && Array.isArray(s.picks) && s.picks.length === n
    && s.picks.every((p) => p === null || (Number.isInteger(p) && p >= 0 && p < 3))
    && Number.isInteger(s.cur) && s.cur >= 0 && s.cur < n;
  const saved = ctx.persist('judge', { default: { cur: 0, picks: Array(n).fill(null) }, validate: okState, version: 1 });

  const tabs = choiceGroup(questions.map((q, i) => ({ id: String(i), label: `第 ${i + 1} 題：${q.title}` })), {
    label: '選一題', variant: 'pill', value: String(saved.get().cur),
    onChange: (id) => { if (id == null) return; saved.set({ ...saved.get(), cur: Number(id) }); render(); },
  });
  const qText = h('p', {});
  const opts = h('ul', { class: 'mj2-opts', role: 'group', 'aria-label': '選一個答案' });
  const fb = note({ tone: 'info', html: '' });
  fb.classList.add('mj2-fb');
  const resHead = h('p', { class: 'mj2-head' });
  const resSlot = h('div', {});
  const resBox = h('div', { class: 'mj2-res' }, resHead, resSlot);
  const count = h('small', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { saved.reset(); render(); } }, '全部重來');

  el.append(h('div', { class: 'mj2' },
    tabs.el,
    h('div', { class: 'mj2-q' }, qText, opts, fb),
    resBox,
    h('div', { class: 'mj2-foot' }, count, reset)));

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
