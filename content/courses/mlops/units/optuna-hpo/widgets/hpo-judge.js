// 第 09 節：三個判斷，沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/optuna-hpo/optuna-hpo_ext.py）末節挑戰：
//   1. LEVEL 1：把一個兩選項的參數加進搜尋空間，看重要度、比兩個選項的平均
//      → 改成「交回來說選項乙平均比較高、以後一律用乙，要不要接受」
//      （原題的參數名與兩個選項名前文沒出現過，畫面上只說「新參數」「選項甲／乙」）
//   2. LEVEL 2：AUC 越高越好、樹越少越好一起搜，從交回來的幾組裡挑
//      → 改成「交回來四組，怎麼挑」（不用「多目標」這個詞與相關參數名）
//   3. LEVEL 3：把搜尋包成管線裡的一步、「重跑會發生什麼」
//      → 改成「搜尋改成每週自動重跑一次，交回來要看到什麼才接受」（管線工具的名詞前文沒出現，不用）
// 數字來源（這次沒有新的實跑紀錄）：
//   - 第 1、2 題：實驗場末節 LEVEL 1、LEVEL 2 參考解答的實測輸出（Optuna 4.9，2026-12-10 版）。
//   - 第 3 題：課文第 08 節（先跑 5 個、關掉、再跑 5 個，累積成 10 個；同名撞上會失敗；刪掉 study 會把結果刪光）。
//     三個交件版本是假設的情況（都「連跑兩次成功」，只有一個真的接著累積）。
// 改題目或內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const CSS = `
.oj { display: grid; gap: .85rem; line-height: 1.6; }
.oj p { margin: 0; }
.oj-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.oj-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.oj-opts .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.oj-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.oj-title { font-weight: 700; }
.oj-fb p + p { margin-top: .4rem; }
.oj-res { display: grid; gap: .6rem; }
.oj-res[hidden] { display: none; }
.oj-head { font-size: .9rem; color: var(--ac-fg-muted); }
.oj-ctl { display: grid; gap: .25rem; }
.oj-ctl-l { font-size: .9rem; color: var(--ac-fg-muted); }
.oj-rows { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.oj-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .8rem; align-items: baseline; padding: .4rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.oj-row.is-pick { border: 2px solid var(--ac-ok); }
.oj-row.is-out { opacity: .6; }
.oj-k { font-size: .92rem; }
.oj-k small { display: block; font-size: .82rem; color: var(--ac-fg-muted); }
.oj-v { font-weight: 600; font-size: .92rem; margin-left: auto; text-align: right; overflow-wrap: anywhere; }
.oj-v.is-bad { color: var(--ac-danger); }
.oj-v.is-ok { color: var(--ac-ok); }
.oj-bars { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.oj-bar { display: grid; grid-template-columns: 9.5em 1fr 3.4em; gap: .5rem; align-items: center; font-size: .9rem; }
.oj-bar-t { height: .8rem; border-radius: 99px; background: var(--ac-surface); border: 1px solid var(--ac-border); overflow: hidden; }
.oj-bar-f { display: block; height: 100%; background: var(--ac-accent); }
.oj-bar.is-new .oj-bar-n { font-weight: 700; }
.oj-bar.is-new .oj-bar-f { background: var(--ac-warn); }
.oj-bar-v { text-align: right; font-variant-numeric: tabular-nums; }
.oj-sum { padding: .5rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.oj-sum.is-bad { border-left-color: var(--ac-danger); }
.oj-sum.is-ok { border-left-color: var(--ac-ok); }
.oj-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.oj-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.oj-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
@container (max-width: 480px) {
  .oj-ctl .ac-choice--seg { display: grid; }
  .oj-ctl .ac-choice--seg .ac-choice__btn { min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; }
  .oj-ctl .ac-choice--seg .ac-choice__btn + .ac-choice__btn { border-left: 0; border-top: 1px solid var(--ac-border); }
  .oj-bar { grid-template-columns: 7.5em 1fr 3.2em; font-size: .85rem; }
}
`;

// 第 1 題：實驗場末節 LEVEL 1 參考解答（25 個 trial）
const IMPORTANCE = [
  { name: 'max_depth', v: 0.683 },
  { name: 'min_samples_leaf', v: 0.266 },
  { name: 'max_features', v: 0.026 },
  { name: 'n_estimators', v: 0.024 },
  { name: '新參數', v: 0.001, isNew: true },
];
// 第 2 題：實驗場末節 LEVEL 2 參考解答交回來的四組
const GROUPS = [
  { id: 'a', trees: 20, auc: 0.9636 },
  { id: 'b', trees: 40, auc: 0.9680 },
  { id: 'c', trees: 60, auc: 0.9690 },
  { id: 'd', trees: 120, auc: 0.9711 },
];
// 第 3 題：三個假設的交件版本，都照第 08 節的做法「先跑 5 個 → 關掉 → 再跑 5 個」
const VERSIONS = {
  keep: {
    label: '甲：同一個名字，加上「同名就接著跑」',
    first: ['成功', 'ok'], second: ['成功', 'ok'], count: ['10 個', 'ok'], old: ['都在，而且下一次挑參數會參考它們', 'ok'],
    sum: ['ok', '第二次是全新的一次執行，卻看得到第一次的 5 個，累積成 10 個（第 08 節的實測就是這樣）。每週接著累積，就是你要的。'],
  },
  rename: {
    label: '乙：每次換一個新名字',
    first: ['成功', 'ok'], second: ['成功', 'ok'], count: ['5 個', 'bad'], old: ['留在另一個 study 裡，這一輪看不到', 'bad'],
    sum: ['bad', '兩次都成功、資料庫檔案也在，但第二次是一個新的 study，從零開始，前 10 個 trial 又是純隨機暖身（第 02 節）。每週都從頭來，累積不起來。'],
  },
  wipe: {
    label: '丙：撞名時先把舊的刪掉再建',
    first: ['成功', 'ok'], second: ['成功', 'ok'], count: ['5 個', 'bad'], old: ['被刪光了', 'bad'],
    sum: ['bad', '兩次都成功，而且名字沒變，看起來最像對的。但第二次開頭就把上一次的結果整個刪掉（第 08 節：等於把昨天跑了三小時的結果刪光），study 裡只剩這次的 5 個。'],
  },
};

export function mount(el, ctx) {
  const { h, note, choiceGroup, inlineMd } = ctx.lib;
  ctx.css(CSS);
  const fine = (t) => h('p', { class: 'oj-fine' }, t);
  const sumBox = () => h('p', { class: 'oj-sum', role: 'status' });
  const setSum = (box, tone, html) => { box.className = `oj-sum${tone ? ` is-${tone}` : ''}`; box.innerHTML = html; };
  const row = (k, v, tone, sub, extra) => h('li', { class: `oj-row${extra ? ` ${extra}` : ''}` },
    h('span', { class: 'oj-k' }, k, sub ? h('small', {}, sub) : null),
    h('span', { class: `oj-v${tone ? ` is-${tone}` : ''}` }, v));
  const ctl = (label, group) => h('div', { class: 'oj-ctl' }, h('span', { class: 'oj-ctl-l' }, label), group.el);

  // ── 結果一：只看平均／全部攤開 ──
  let view = 'avg';
  const body1 = h('div', { class: 'oj-res' });
  const sum1 = sumBox();
  const viewPick = choiceGroup([
    { id: 'avg', label: '只看交回來的平均' },
    { id: 'all', label: '連次數、最佳、重要度一起看' },
  ], { label: '看哪些數字', variant: 'seg', value: view,
    onChange: (id) => { if (id == null) return; view = id; draw1(); } });
  function draw1() {
    if (view === 'avg') {
      body1.replaceChildren(h('ul', { class: 'oj-rows' },
        row('選項甲', '平均 0.9625'),
        row('選項乙', '平均 0.9684', 'ok')));
      setSum(sum1, '', '只看這兩個數字，乙好像比較好。切到「連次數、最佳、重要度一起看」，看這個比較是怎麼來的。');
    } else {
      const max = IMPORTANCE[0].v;
      body1.replaceChildren(
        h('ul', { class: 'oj-rows' },
          row('選項甲', '9 次，平均 0.9625，最佳 0.9715', '', '25 個 trial 裡 TPE 給了它幾次'),
          row('選項乙', '16 次，平均 0.9684，最佳 0.9723', '', '25 個 trial 裡 TPE 給了它幾次')),
        h('p', { class: 'oj-head' }, '同一輪算出來的重要度'),
        h('ul', { class: 'oj-bars' }, ...IMPORTANCE.map((x) => h('li', { class: `oj-bar${x.isNew ? ' is-new' : ''}` },
          h('span', { class: 'oj-bar-n' }, x.name),
          h('span', { class: 'oj-bar-t', 'aria-hidden': 'true' },
            h('span', { class: 'oj-bar-f', style: `width:${Math.max(1, (x.v / max) * 100)}%` })),
          h('span', { class: 'oj-bar-v' }, x.v.toFixed(3))))));
      setSum(sum1, 'bad', '兩邊被試的次數差了快一倍，很可能是 TPE 往看起來有希望的那邊多丟。所以這兩個平均不是在同樣條件下量的，不能拿來判勝負。新參數的重要度只有 0.001，照第 05 節那張表，固定成其中一個就好。');
    }
  }
  const res1 = h('div', { class: 'oj-res' }, ctl('看哪些數字', viewPick), body1, sum1,
    fine('數字是實驗場末節第一個挑戰參考解答的實測輸出（2026-12-10 版，25 個 trial）。「選項甲／乙」是兩個選項的代稱。多了這個參數，max_depth 的重要度也從第 05 節的 0.88 變成 0.683：重要度是估計，不是常數。'));

  // ── 結果二：上線的限制 × 四組 ──
  let limit = 'none';
  const rows2 = h('ul', { class: 'oj-rows' });
  const sum2 = sumBox();
  const limitPick = choiceGroup([
    { id: '40', label: '樹最多 40 棵' },
    { id: '60', label: '樹最多 60 棵' },
    { id: 'none', label: '樹多少都行' },
  ], { label: '上線能接受的樹的數量（假設）', variant: 'seg', value: limit,
    onChange: (id) => { if (id == null) return; limit = id; draw2(); } });
  function draw2() {
    const cap = limit === 'none' ? Infinity : Number(limit);
    const ok = GROUPS.filter((g) => g.trees <= cap);
    const pickG = ok.reduce((a, g) => (g.auc > a.auc ? g : a), ok[0]);
    rows2.replaceChildren(...GROUPS.map((g, i) => {
      const inCap = g.trees <= cap;
      const isPick = g === pickG;
      return row(`第 ${i + 1} 組：${g.trees} 棵樹`, `AUC ${g.auc.toFixed(4)}`, isPick ? 'ok' : '',
        isPick ? '這個限制下選它' : inCap ? '符合限制' : '超過限制', isPick ? 'is-pick' : inCap ? '' : 'is-out');
    }));
    if (limit === 'none') {
      setSum(sum2, 'ok', `沒有限制時才選第 4 組（${pickG.trees} 棵）：樹多不會造成任何問題，就沒有理由犧牲 AUC。上線那端一旦在乎快慢與費用，答案就會換，切到 40 棵或 60 棵看看。`);
    } else {
      setSum(sum2, 'ok', `限制在 ${limit} 棵以內，選第 ${GROUPS.indexOf(pickG) + 1} 組（AUC ${pickG.auc.toFixed(4)}）。同樣四組，限制一換，答案就換。四組裡沒有哪一組「比其他都好」：每一組要在一邊變好，都得在另一邊讓步。`);
    }
  }
  const res2 = h('div', { class: 'oj-res' }, ctl('上線能接受的樹的數量（假設）', limitPick), rows2, sum2,
    fine('四組數字是實驗場末節第二個挑戰參考解答的實測輸出（2026-12-10 版，25 個 trial，兩個目標一起搜）。上線的限制是假設的情況。'));

  // ── 結果三：四個交件版本 ──
  let ver = 'wipe';
  const rows3 = h('ul', { class: 'oj-rows' });
  const sum3 = sumBox();
  const verPick = choiceGroup(Object.entries(VERSIONS).map(([id, v]) => ({ id, label: v.label })), {
    label: '看哪一種改法（假設）', variant: 'seg', value: ver,
    onChange: (id) => { if (id == null) return; ver = id; draw3(); } });
  function draw3() {
    const v = VERSIONS[ver];
    rows3.replaceChildren(
      row('第一次：跑 5 個', v.first[0], v.first[1]),
      row('關掉，第二次：再跑 5 個', v.second[0], v.second[1]),
      row('第二次跑完，study 裡有幾個 trial', v.count[0], v.count[1], '你要的是 10 個'),
      row('第一次的 5 個 trial', v.old[0], v.old[1]));
    setSum(sum3, v.sum[0], v.sum[1]);
  }
  const res3 = h('div', { class: 'oj-res' }, ctl('看哪一種改法（假設）', verPick), rows3, sum3,
    fine('三種改法是假設的交件，對方都說「連跑兩次都成功」；「跑 5 個、關掉、再跑 5 個，累積成 10 個」和刪掉的後果照第 08 節。'));

  const questions = [
    {
      title: '新參數的平均能不能比',
      q: '你請人把一個新參數加進搜尋空間（只有兩個選項，選項之間沒有大小順序，像第 02 節的 max_features），重跑 25 個 trial。交回來說：「選項乙的平均分數比選項甲高，以後一律用乙。」你怎麼回？',
      options: [
        { text: '接受：兩邊用同一份資料、同一種交叉驗證，條件一樣，平均高的就比較好', why: '資料和評分方式一樣，不代表比較公平。兩邊的 trial 是 TPE 挑的：它不會平均分配，會往看起來有希望的那邊多丟（第 03 節：TPE 不再往爛區丟），兩邊的次數和其他參數的落點都不一樣。' },
        { text: '不接受：兩邊是 TPE 挑的，次數和落點不同；改看重要度，幾乎是 0 就固定一個', why: '平均是在不同條件下量的，不能判勝負；要決定這個參數怎麼處理，看的是重要度。第 05 節那張表：重要度幾乎是 0 的參數，固定成常數，把預算讓給重要的。' },
        { text: '先不決定：25 個 trial 太少，再跑 25 個，看兩邊平均的差距有沒有拉大', why: '多跑的 trial 一樣是 TPE 挑的，比較照樣不公平，差距拉大也說明不了什麼。而且這個參數的重要度幾乎是 0，本來就不值得多花預算在它身上。' },
      ],
      answer: 1,
      explain: '下面先只看交回來的平均，再切到「一起看」，看次數、最佳分數和重要度。',
      panel: res1,
      panelTitle: '看結果：交回來的數字',
    },
    {
      title: '兩個目標怎麼挑',
      q: '有人想在分數和上線速度之間找平衡：樹（n_estimators）越多，分數通常越高，但上線後每一次預測也越慢、越貴。所以你請人讓搜尋同時追兩件事：AUC 越高越好、樹越少越好。交回來四組，從 20 棵樹、AUC 最低，到 120 棵樹、AUC 最高，沒有一組兩件事都贏。你怎麼挑？',
      options: [
        { text: '挑 AUC 最高的那組：調參本來就是在找分數最高的，樹多只是多花一點機器', why: '這樣等於把第二個目標丟掉了。樹多了好幾倍，AUC 只多一點點；上線那端在乎快慢與費用時，這不一定划算。' },
        { text: '挑樹最少的那組：四組的 AUC 都差不多，上線越快越省，對使用者越好', why: '「差不多」要看你的底線。樹最少的那組 AUC 也最低；能不能接受，要先講清楚上線需要多高的分數、能花多少成本。' },
        { text: '先問上線最多能接受幾棵樹，再挑這個限制下 AUC 最高的那組', why: '兩個目標互相拉扯時，沒有一組是「最佳」。四組都是取捨，要挑哪一組取決於上線的限制，這要由你決定，不是搜尋替你決定。' },
      ],
      answer: 2,
      explain: '下面切換上線能接受的樹的數量，看同樣四組在不同限制下會挑到哪一組。',
      panel: res2,
      panelTitle: '看結果：上線的限制 × 交回來的四組',
    },
    {
      title: '每週重跑要不要接受',
      q: '你請人把這一輪搜尋改成每週自動重跑一次，希望每週接著上週的結果累積，讓 TPE 參考越來越多的 trial。交回來三種改法，每一種對方都說「改好了，連跑兩次都成功」。你要看到什麼才接受？',
      options: [
        { text: '第二次跑完，同一個 study 裡有兩次加起來的 trial，第一次的都在', why: '你要的是「接著累積」，就直接看累積了沒有。第 08 節的實測：先跑 5 個、關掉、再跑 5 個，同一個 study 裡累積成 10 個。' },
        { text: '兩次執行都成功、沒有任何報錯，代表同名撞上的問題已經處理好', why: '「每次換新名字」和「撞名先刪掉」兩種改法，兩次也都成功、不報錯，但上一次的結果不是看不到就是被刪光了。' },
        { text: '資料庫檔案還在，而且只有一百多 KB，代表每個 trial 都存下來了', why: '檔案在只說明有東西寫進去，不說明這一次接上了上一次。換新名字的版本，檔案一樣在、一樣小。' },
      ],
      answer: 0,
      explain: '下面切換三種假設的改法：前兩列（執行成不成功）三種都一樣，只有後兩列（trial 累積了沒）分得出好壞。',
      panel: res3,
      panelTitle: '看結果：三種改法',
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
  const qTitle = h('p', { class: 'oj-title' });
  const qText = h('p', {});
  const opts = h('ul', { class: 'oj-opts', role: 'group', 'aria-label': '選一個答案' });
  const fb = note({ tone: 'info', html: '' });
  fb.classList.add('oj-fb');
  const resHead = h('p', { class: 'oj-head' });
  const resSlot = h('div', {});
  const resBox = h('div', { class: 'oj-res' }, resHead, resSlot);
  const count = h('small', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { saved.reset(); render(); } }, '全部重來');

  el.append(h('div', { class: 'oj' },
    tabs.el,
    h('div', { class: 'oj-q' }, qTitle, qText, opts, fb),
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
