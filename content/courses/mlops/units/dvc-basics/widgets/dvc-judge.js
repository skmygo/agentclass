// 第 09 節：三個判斷，沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/dvc-basics/dvc-basics_ext.py）末節挑戰：
//   1. LEVEL 1：加一個全新的參數，想清楚要改幾個地方、少改一個會怎樣
//      → 改成「交回來說加好了；換了值重跑，train 卻被跳過，這代表什麼」，面板切換「程式有沒有讀／dvc.yaml 有沒有宣告」
//   2. LEVEL 2：加第三個 stage 做評估，跑完看 dvc dag 多了什麼
//      → 改成「交回來說新的 stage 跑到了，要看到什麼才接受」，面板切換「它宣告吃了什麼 × 第一次跑／改參數再跑」
//   3. LEVEL 3：從別人的 repo 拿資料時「記住來源版本」（原題要用到前文沒出現的指令，改考同一件事在第 08 節的版本）
//      → 改成「交回來的 MLflow run 記了哪些，半年後才重現得出來」，面板切換 run 上記了哪幾樣
// 依據（這次沒有新的實跑紀錄）：
//   - 第 1 題：第 04 節「沒宣告的參數 DVC 看不見」「對得上就跳過，對不上才跑 cmd」「dvc.lock 記下每一個參數」；
//     第 05 節 is cached 的訊息與條件（這組組合以前算過）。面板各格是依此推出來的，不是實跑結果。
//     交件的寫法是假設的情況。
//   - 第 2 題：第 04 節 deps「任何一個變了才需要重跑」；第 05 節「不用宣告執行順序，DVC 從誰吃誰的產物推出來」、
//     prepare 產出 data/test.csv、只改參數時 prepare 跳過。新的 stage 第一次一定會跑（dvc.lock 裡還沒有它的收據）。
//   - 第 3 題：第 02 節「比對 md5 就知道，不需要相信檔名或修改時間」、改一格後同一個檔名是另一份內容；
//     第 08 節 run 上記 data_md5 與 git_commit、可重現＝程式、資料、參數、產物四樣都能指名道姓。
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
.dj-tgl { display: flex; flex-wrap: wrap; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.dj-tgl .ac-btn { min-height: 40px; white-space: normal; text-align: left; }
.dj-tgl .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.dj-tgl .ac-btn[aria-pressed="true"]::before { content: "✓ "; }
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
  .dj-tgl { display: grid; }
  .dj-v { margin-left: 0; text-align: left; }
}
`;

// ── 第 1 題：新參數寫進了哪裡（假設的交件）× 換值後重跑 ──
// [train 這一步, 模型, dvc.lock 有沒有記到它, 結論]
const M1 = {
  'read-decl': [['重跑', 'ok'], ['換成新的', 'ok'], ['有', 'ok'],
    ['ok', '程式讀了、dvc.yaml 也宣告了：值一換，DVC 比對參數對不上，train 就重跑，dvc.lock 也把新值記進收據（第 04 節）。這才算加好。']],
  'read-none': [['跳過（didn\'t change, skipping）', 'bad'], ['還是上一個', 'bad'], ['沒有', 'bad'],
    ['bad', '這就是題目看到的樣子。params.yaml 寫著新值，模型卻還是舊的，dvc.lock 也沒記到這個參數。把這個狀態 commit 上去，看的人會以為模型用了新值。原因是 dvc.yaml 沒宣告它，DVC 看不見它變了（第 04 節）。']],
  'none-decl': [['重跑', 'ok'], ['跟上一個一樣', 'warn'], ['有', 'ok'],
    ['warn', 'DVC 看得見它變了，所以重跑；可是程式沒讀它，拿到的資料和其他參數都跟上次一樣，訓練出來的模型也就不會因為這個值而不同。重跑了不代表換值有作用。換了幾個值 AUC 都紋風不動，就請他確認程式真的讀了這個參數。']],
  'none-none': [['跳過（didn\'t change, skipping）', 'bad'], ['還是上一個', 'bad'], ['沒有', 'bad'],
    ['bad', '只在 params.yaml 多寫一行，程式沒讀、dvc.yaml 也沒宣告：DVC 看不見，程式也用不到，這個參數等於不存在。']],
};

// ── 第 2 題：新的評估 stage 宣告吃了什麼（假設）× 第一次跑／改參數再跑 ──
const DEPS2 = {
  full: '評估程式、model.pkl、data/test.csv',
  code: '只有評估程式',
};
function result2(deps, act) {
  const dag = deps === 'full'
    ? ['接在 prepare 和 train 下面', 'ok']
    : ['自己一格，沒接到任何 stage', 'bad'];
  if (act === 'first') {
    return {
      rows: [dag, ['跳過', ''], ['跳過', ''], ['跑了，沒報錯', 'ok'], ['現在這個模型的', 'ok']],
      sum: ['', '兩種寫法的 dvc repro 結果一模一樣：prepare 和 train 沒變所以跳過，新的 stage 還沒有收據，第一次一定會跑、沒報錯。光看「跑到了、沒報錯」分不出好壞。dvc dag 那一列已經看得出差別；切到「改 max_depth 再 dvc repro」，看沒接上會造成什麼後果。'],
    };
  }
  if (deps === 'full') {
    return {
      rows: [dag, ['跳過', ''], ['重跑', 'ok'], ['重跑', 'ok'], ['新模型的', 'ok']],
      sum: ['ok', 'train 換出新的 model.pkl，評估這一步吃的東西變了，跟著重跑，評估結果是新模型的。dvc dag 上也看得到它接在 train 下面。看到這兩件事才接受。'],
    };
  }
  return {
    rows: [dag, ['跳過', ''], ['重跑', 'ok'], ['跳過', 'bad'], ['還是上一個模型的', 'bad']],
    sum: ['bad', '模型換了，評估卻被跳過：它只宣告了評估程式，程式沒變，DVC 就判斷不用重跑（第 04 節：deps 任何一個變了才需要重跑）。留下來的評估結果是上一個模型的，整串卻沒有任何錯誤訊息。'],
  };
}

// ── 第 3 題：run 上記了哪幾樣（假設）──
const F3 = [
  { id: 'name', label: '資料檔名 data/raw.csv' },
  { id: 'date', label: '訓練日期' },
  { id: 'md5', label: '資料的 md5' },
  { id: 'commit', label: '當時的 git commit' },
  { id: 'auc', label: 'auc' },
];
function result3(on) {
  const c = on.has('commit');
  const m = on.has('md5');
  const a = on.has('auc');
  const rows = [];
  rows.push(['程式', c ? ['拿得回', 'ok'] : ['拿不回', 'bad'], c ? '切回那個 commit 就有當時的程式' : '不知道是哪一版程式']);
  rows.push(['參數', c ? ['拿得回', 'ok'] : ['拿不回', 'bad'], c ? 'params.yaml 在那個 commit 裡' : 'params.yaml 改過幾次，不知道是哪一次']);
  let data;
  if (m) data = [['指名道姓', 'ok'], '拿 md5 一比就知道是不是同一份（第 02 節）'];
  else if (c) data = [['找得到，沒辦法比對', 'warn'], '拿得回當時 commit 裡的指標檔，但只能相信訓練那天用的資料就是它；run 上沒有 md5 可以當場比對'];
  else if (on.has('name') || on.has('date')) data = [['認不出來', 'bad'], '同一個檔名，改一格就是另一份內容（第 02 節）；日期也不能信'];
  else data = [['拿不回', 'bad'], '沒有任何線索'];
  rows.push(['資料', data[0], data[1]]);
  rows.push(['產物（模型）', c ? ['拿得回', 'ok'] : ['拿不回', 'bad'], c ? '那個 commit 的 dvc.lock 記著模型的 md5' : '不知道該找哪一份 dvc.lock']);
  rows.push(['重跑完怎麼對照', a ? ['有數字可以比', 'ok'] : ['沒有數字可以比', 'bad'], a ? '重跑出來的 auc 要跟它一樣' : '重跑出來也不知道對不對']);
  let sum;
  if (c && m && a) sum = ['ok', '四樣都能指名道姓，還有 auc 可以對照：切回 commit、dvc checkout、dvc repro，拿到的模型要跟當時一模一樣（第 08 節）。這樣才接受。'];
  else if (c && a) sum = ['warn', '差一點。commit 讓你找得到程式、參數和 dvc.lock；補上資料的 md5，才能當場比對用的是不是同一份資料，不必靠「當時工作區應該是對的」。'];
  else if (!c && !m) sum = ['bad', '檔名、日期這類線索不算證據：DVC 自己都不相信檔名和修改時間，只認 md5（第 02 節）。要補上資料的 md5 和 git commit。'];
  else sum = ['bad', '還缺東西。可重現要程式、資料、參數、產物四樣都能指名道姓（第 08 節），再加上 auc 才對照得出重跑對不對。看看上面哪一格還是紅的。'];
  return { rows, sum };
}

export function mount(el, ctx) {
  const { h, note, choiceGroup, inlineMd } = ctx.lib;
  ctx.css(CSS);
  const fine = (t) => h('p', { class: 'dj-fine' }, t);
  const sumBox = () => h('p', { class: 'dj-sum', role: 'status' });
  const setSum = (box, tone, text) => { box.className = `dj-sum${tone ? ` is-${tone}` : ''}`; box.textContent = text; };
  const row = (k, v, tone, sub) => h('li', { class: 'dj-row' },
    h('span', { class: 'dj-k' }, k, sub ? h('small', {}, sub) : null),
    h('span', { class: `dj-v${tone ? ` is-${tone}` : ''}` }, v));
  const ctl = (label, node) => h('div', { class: 'dj-ctl' }, h('span', { class: 'dj-ctl-l' }, label), node);
  const seg = (items, label, value, set) => choiceGroup(items, {
    label, variant: 'seg', value, onChange: (id) => { if (id == null) return; set(id); } });

  // ── 結果一 ──
  let read1 = 'read';
  let decl1 = 'none';
  const rows1 = h('ul', { class: 'dj-rows' });
  const sum1 = sumBox();
  const readPick = seg([{ id: 'read', label: '程式讀了它' }, { id: 'none', label: '程式沒讀它' }],
    '訓練程式有沒有讀這個參數（假設）', read1, (id) => { read1 = id; draw1(); });
  const declPick = seg([{ id: 'decl', label: 'dvc.yaml 宣告了它' }, { id: 'none', label: 'dvc.yaml 沒宣告它' }],
    'dvc.yaml 的 params 有沒有宣告它（假設）', decl1, (id) => { decl1 = id; draw1(); });
  function draw1() {
    const [train, model, lock, [tone, text]] = M1[`${read1}-${decl1}`];
    rows1.replaceChildren(
      row('params.yaml', '寫了，值剛換過', '', '兩種情況都一樣'),
      row('train 這一步', train[0], train[1], '換值之後 dvc repro'),
      row('模型', model[0], model[1]),
      row('dvc.lock 記到這個參數', lock[0], lock[1]));
    setSum(sum1, tone, text);
  }
  const res1 = h('div', { class: 'dj-res' },
    ctl('訓練程式有沒有讀這個參數（假設）', readPick.el), ctl('dvc.yaml 的 params 有沒有宣告它（假設）', declPick.el), rows1, sum1,
    fine('交件的寫法是假設的情況。各格是照第 04 節「沒宣告的參數 DVC 看不見」「對得上就跳過」「dvc.lock 記下每一個參數」推出來的，不是實跑結果。'));

  // ── 結果二 ──
  let deps2 = 'code';
  let act2 = 'first';
  const rows2 = h('ul', { class: 'dj-rows' });
  const sum2 = sumBox();
  const depsPick = seg(Object.entries(DEPS2).map(([id, label]) => ({ id, label })),
    '新的 stage 宣告吃了什麼（假設）', deps2, (id) => { deps2 = id; draw2(); });
  const actPick = seg([{ id: 'first', label: '第一次 dvc repro' }, { id: 'change', label: '改 max_depth 再 dvc repro' }],
    '做什麼', act2, (id) => { act2 = id; draw2(); });
  function draw2() {
    const r = result2(deps2, act2);
    const names = ['dvc dag 裡的新 stage', 'prepare', 'train', '新的評估 stage', '評估結果是哪個模型的'];
    rows2.replaceChildren(...r.rows.map(([v, tone], i) => row(names[i], v, tone)));
    setSum(sum2, r.sum[0], r.sum[1]);
  }
  const res2 = h('div', { class: 'dj-res' },
    ctl('新的 stage 宣告吃了什麼（假設）', depsPick.el), ctl('做什麼', actPick.el), rows2, sum2,
    fine('兩種寫法是假設的情況。各格是照第 04 節「deps 任何一個變了才需要重跑」、第 05 節「DVC 從誰吃誰的產物推出順序」「只改參數時 prepare 跳過」推出來的，不是實跑結果。'));

  // ── 結果三 ──
  const on3 = new Set(['name', 'date', 'auc']);
  const rows3 = h('ul', { class: 'dj-rows' });
  const sum3 = sumBox();
  const tgl3 = h('ul', { class: 'dj-tgl', role: 'group', 'aria-label': 'run 上記了哪幾樣（可複選）' });
  const btns3 = F3.map((f) => {
    const b = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-pressed': String(on3.has(f.id)),
      onclick: () => { if (on3.has(f.id)) on3.delete(f.id); else on3.add(f.id); draw3(); } }, f.label);
    tgl3.append(h('li', {}, b));
    return [f.id, b];
  });
  function draw3() {
    for (const [id, b] of btns3) b.setAttribute('aria-pressed', String(on3.has(id)));
    const r = result3(on3);
    rows3.replaceChildren(...r.rows.map(([k, [v, tone], sub]) => row(k, v, tone, sub)));
    setSum(sum3, r.sum[0], r.sum[1]);
  }
  const res3 = h('div', { class: 'dj-res' },
    ctl('run 上記了哪幾樣（可複選，一開始是交回來的樣子）', tgl3), rows3, sum3,
    fine('記了哪幾樣是假設的情況。「不需要相信檔名或修改時間」照第 02 節；run 上記資料的 md5 與 git commit、可重現要四樣都能指名道姓，照第 08 節。'));

  const questions = [
    {
      title: '新參數有沒有生效',
      q: '你請人在訓練裡加一個新的參數。交回來說：「程式讀了它，params.yaml 也寫了。」你把 params.yaml 裡它的值換掉，再 dvc repro，看到 train 這一步寫著 didn\'t change, skipping。這代表什麼？',
      options: [
        { text: '這個參數對 AUC 沒什麼影響，DVC 判斷不用重跑，屬於正常現象', why: 'DVC 不會判斷參數重不重要，它只比對宣告過的依賴和參數有沒有變（第 04 節）。被跳過的時候根本沒有訓練，哪來的「沒影響」。' },
        { text: 'dvc.yaml 沒宣告這個參數，DVC 看不見它變了；請他補上', why: '第 04 節：沒宣告的參數 DVC 看不見。params.yaml 換了值，可是 DVC 比對的清單裡沒有它，train 就被跳過，模型還是舊的。加一個參數要改的地方不只一處，少了宣告就會這樣。' },
        { text: '這個值以前跑過，DVC 從 cache 撈回當時的結果，屬於正常現象', why: '撈回舊結果的訊息是「is cached」，而且要這組組合以前真的跑過（第 05 節）。這裡寫的是「didn\'t change」：DVC 認為什麼都沒變。' },
      ],
      answer: 1,
      explain: '下面切換「程式有沒有讀」和「dvc.yaml 有沒有宣告」，看換值之後 train、模型和 dvc.lock 各是什麼樣子。',
      panel: res1,
      panelTitle: '看結果：程式讀不讀 × dvc.yaml 宣不宣告',
    },
    {
      title: '新的 stage 接好了沒',
      q: '你請人在 train 後面加第三個 stage，讀 model.pkl 和 data/test.csv 做評估。交回來說：「加好了，dvc repro 有跑到新的 stage，沒報錯。」你要看到什麼才接受？',
      options: [
        { text: '可以接受：有跑到又沒報錯，代表它吃的東西都接上了', why: '新的 stage 還沒有收據，第一次一定會跑；不管它宣告吃了什麼，dvc repro 的結果都一樣。「有跑到、沒報錯」分不出好壞，要看 dvc dag，再改一次參數看後果。' },
        { text: '請他在 dvc.yaml 另外寫明三個 stage 的先後順序，才不會跑錯', why: '第 05 節：不用宣告執行順序，DVC 從「誰吃誰的產物」自己推出來。該補的是這個 stage 吃了哪些東西，寫對了順序自然就對。' },
        { text: '看 dvc dag 它接在 train 下面，再改一次 max_depth，它要跟著重跑', why: 'dvc dag 是照「誰吃誰的產物」畫的，接在 train 下面，代表它宣告了吃 model.pkl（第 05 節）。再改一次參數，看得到接沒接上的後果：模型換了、評估也跟著重跑，留下來的評估結果才是新模型的。' },
      ],
      answer: 2,
      explain: '下面切換新的 stage 宣告吃了什麼，和「第一次跑／改參數再跑」，看每一步各做了什麼。',
      panel: res2,
      panelTitle: '看結果：宣告吃了什麼 × 第一次跑／改參數再跑',
    },
    {
      title: '這個 run 半年後重現得出來嗎',
      q: '你請人把一次訓練記進 MLflow，說好半年後要能重現。交回來的 run 上記了：auc、資料檔名 data/raw.csv、訓練日期。你怎麼回？',
      options: [
        { text: '先不接受：請他補上資料的 md5 和當時的 git commit', why: '第 08 節：commit 讓你找得到程式、參數和 dvc.lock（裡面有模型的 md5）；資料的 md5 讓你當場比對用的是不是同一份資料，不必靠「當時工作區應該是對的」。四樣都能指名道姓，才叫可重現。' },
        { text: '可以接受：檔名加上日期，就找得到當時用的那份檔案', why: '第 02 節：改了一格，檔名還是 data/raw.csv，內容已經是另一份。DVC 自己都不相信檔名和修改時間，只認 md5。' },
        { text: '可以接受：auc 記了，照著重跑出來數字一樣就算重現', why: '數字一樣不代表用的是同一份資料和同一版程式。而且 run 上沒記 commit 和 md5，根本不知道該拿哪一版程式、哪一份資料去重跑。auc 是拿來對照的，不是用來找回東西的。' },
      ],
      answer: 0,
      explain: '下面切換 run 上記了哪幾樣（一開始是交回來的樣子），看半年後程式、參數、資料、產物各拿不拿得回來。',
      panel: res3,
      panelTitle: '看結果：run 上記了哪幾樣',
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
