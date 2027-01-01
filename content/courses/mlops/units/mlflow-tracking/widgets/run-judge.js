// 第 05 節：三個判斷，沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/mlflow-tracking/mlflow-tracking_ext.py）末節三個挑戰：
//   1. 想試另一組設定：另開一個 run、兩邊記同一個測試集 AUC 再並排比（不要改舊 run、不要拿訓練集分數比測試集分數）
//   2. 把「model 是 rf、AUC 高於 0.96」的 run 標成候選：貼 tag、用 tags 查回來（不是記成 param）
//   3. 驗收一個包好的 run：從別處查得到、params 與 metrics 都在、artifacts 下載得回來
// 數字全部照抄課文（notebook 的實測紀錄），不在這裡重算：
//   - logreg-baseline 測試集 AUC 0.9508：第 01 節；rf-autolog 訓練集 0.992、測試集 0.966：第 02 節。
//   - max_depth 掃描四個 run 的 AUC：課文開頭查詢表（legacy.js 的 RUNS）與第 03 節表格。
// 改題目或數字時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const BASE = { name: 'logreg-baseline', what: '測試集 AUC', v: 0.9508 };
const RF = {
  train: { name: 'rf-autolog', what: '訓練集分數（autolog 記的）', v: 0.992 },
  test: { name: 'rf-autolog', what: '測試集 AUC（自己補記的）', v: 0.966 },
};
const SWEEP = [
  { name: 'depth=2', auc: 0.9252 },
  { name: 'depth=4', auc: 0.9564 },
  { name: 'depth=8', auc: 0.9674 },
  { name: 'depth=16', auc: 0.9685 },
];
const CHECKS = [
  { id: 'found', text: '從網頁 UI 或另一支程式查得到這個 run', miss: '查不到，其他東西都無從談起：紀錄可能沒有落在大家用的那本紀錄簿裡。' },
  { id: 'params', text: 'params 裡看得到這次的設定', miss: '少了設定，幾週後就不知道這個結果是怎麼跑出來的。' },
  { id: 'metrics', text: 'metrics 裡看得到量出來的指標', miss: '少了指標，就沒辦法跟其他 run 比。' },
  { id: 'art', text: 'artifacts 裡的檔案下載得回來', miss: '只看到檔名不算，要真的拿得回來，之後才用得上。' },
];

const CSS = `
.rn { display: grid; gap: .85rem; line-height: 1.6; }
.rn p { margin: 0; }
.rn-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.rn-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.rn-opts .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.rn-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.rn-fb p + p { margin-top: .4rem; }
.rn-res { display: grid; gap: .6rem; }
.rn-res[hidden] { display: none; }
.rn-head { font-size: .9rem; color: var(--ac-fg-muted); }
.rn-rows { display: grid; gap: .5rem; margin: 0; padding: 0; list-style: none; }
.rn-row { display: grid; gap: .2rem .8rem; grid-template-columns: minmax(0, 1fr) auto; align-items: center; padding: .45rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.rn-row.is-hl { border-color: var(--ac-accent); }
.rn-name { font-weight: 600; overflow-wrap: anywhere; }
.rn-sub { grid-column: 1 / -1; font-size: .9rem; color: var(--ac-fg-muted); }
.rn-val { font-variant-numeric: tabular-nums; white-space: nowrap; }
.rn-tag { display: inline-block; margin-left: .4rem; padding: 0 .45rem; border: 1px solid var(--ac-accent); border-radius: 999px; font-size: .82rem; font-weight: 600; color: var(--ac-fg); background: var(--ac-accent-soft); }
.rn-row .ac-btn { min-height: 36px; }
.rn-checks { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.rn-checks label { display: flex; gap: .55rem; align-items: flex-start; min-height: 36px; padding: .35rem .55rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); cursor: pointer; }
.rn-checks input { width: 1.15rem; height: 1.15rem; margin-top: .2rem; flex: none; accent-color: var(--ac-accent); }
.rn-sum { padding: .5rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.rn-sum.is-bad { border-left-color: var(--ac-danger); }
.rn-sum.is-ok { border-left-color: var(--ac-ok); }
.rn-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.rn-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.rn-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
`;

export function mount(el, ctx) {
  const { h, note, choiceGroup, inlineMd } = ctx.lib;
  ctx.css(CSS);
  const fine = (t) => h('p', { class: 'rn-fine' }, t);
  const valRow = ({ name, what, v }, hl) => h('li', { class: `rn-row${hl ? ' is-hl' : ''}` },
    h('span', { class: 'rn-name' }, name),
    h('span', { class: 'rn-val' }, v.toFixed(3)),
    h('span', { class: 'rn-sub' }, what));

  // ── 結果一：拿哪一個數字跟 baseline 比 ──
  let side = 'train';
  const list1 = h('div', {});
  const sum1 = h('p', { class: 'rn-sum', role: 'status' });
  const sidePick = choiceGroup([
    { id: 'train', label: '拿訓練集分數比' },
    { id: 'test', label: '拿測試集 AUC 比' },
  ], { label: '拿 rf-autolog 的哪一個數字來比', variant: 'seg', value: side,
    onChange: (id) => { if (id == null) return; side = id; draw1(); } });
  function draw1() {
    list1.replaceChildren(h('ul', { class: 'rn-rows' }, valRow(BASE, false), valRow(RF[side], true)));
    if (side === 'train') {
      sum1.className = 'rn-sum is-bad';
      sum1.textContent = '左邊是 baseline 在測試集上的成績，右邊是 rf-autolog 在訓練集上的成績：一邊是沒看過的資料，一邊是練習過的資料，量的不是同一件事。這樣比，右邊看起來贏得比實際多。';
    } else {
      sum1.className = 'rn-sum is-ok';
      sum1.textContent = '兩邊都是用同一份測試集算的 AUC，這樣並排才比得出誰好。rf-autolog 還是比較高，但差距比剛才那樣比小。';
    }
  }
  const res1 = h('div', { class: 'rn-res' }, sidePick.el, list1, sum1,
    fine('用本課實測的兩個 run 示範（第 01、02 節的數字）。同一把尺的道理，換成你的新設定也一樣。'));

  // ── 結果二：貼 tag、查回來、改主意 ──
  const tagged = new Set(SWEEP.filter((r) => r.auc > 0.96).map((r) => r.name));
  const list2 = h('div', {});
  const sum2 = h('p', { class: 'rn-sum', role: 'status' });
  function draw2() {
    list2.replaceChildren(h('ul', { class: 'rn-rows' }, ...SWEEP.map((r) => {
      const on = tagged.has(r.name);
      const eligible = r.auc > 0.96;
      return h('li', { class: `rn-row${on ? ' is-hl' : ''}` },
        h('span', { class: 'rn-name' }, r.name, on ? h('span', { class: 'rn-tag' }, '候選') : null),
        h('span', { class: 'rn-val' }, `AUC ${r.auc.toFixed(3)}`),
        eligible
          ? h('span', { class: 'rn-sub' }, h('button', {
            type: 'button', class: 'ac-btn ac-btn--sm', 'aria-pressed': String(on),
            onclick: () => { if (on) tagged.delete(r.name); else tagged.add(r.name); draw2(); },
          }, on ? `撤下 ${r.name} 的候選 tag` : `把 ${r.name} 貼回候選`))
          : h('span', { class: 'rn-sub' }, '沒過 0.96，不貼'));
    })));
    const got = SWEEP.filter((r) => tagged.has(r.name)).map((r) => r.name);
    sum2.textContent = got.length
      ? `用 tags 查「候選」：查回 ${got.length} 個 run（${got.join('、')}）。按上面的按鈕改主意，查回來的結果馬上跟著變，訓練設定一個字都沒動。`
      : '用 tags 查「候選」：一個都沒有。tag 改了就是改了，查詢結果照實反映；要的時候再貼回去就好。';
  }
  const res2 = h('div', { class: 'rn-res' }, list2, sum2,
    fine('四個 run 是第 03 節 max_depth 掃描的子 run，AUC 是本課實測的數字。'));

  // ── 結果三：驗收清單 ──
  const checked = new Set();
  const sum3 = h('p', { class: 'rn-sum', role: 'status' });
  const checkList = h('ul', { class: 'rn-checks' }, ...CHECKS.map((c) => {
    const box = h('input', { type: 'checkbox' });
    box.addEventListener('change', () => { if (box.checked) checked.add(c.id); else checked.delete(c.id); draw3(); });
    return h('li', {}, h('label', {}, box, h('span', {}, c.text)));
  }));
  function draw3() {
    const miss = CHECKS.filter((c) => !checked.has(c.id));
    if (!miss.length) {
      sum3.className = 'rn-sum is-ok';
      sum3.textContent = '四件都驗到了：這個 run 真的留在紀錄簿裡，別人之後也找得到、比得了、拿得回來。可以收。';
    } else {
      sum3.className = 'rn-sum is-bad';
      sum3.textContent = `還不能收，還差 ${miss.length} 件。例如「${miss[0].text}」：${miss[0].miss}`;
    }
  }
  const res3 = h('div', { class: 'rn-res' },
    h('p', {}, '勾勾看：你實際驗到了哪幾件？'), checkList, sum3);

  const questions = [
    {
      title: '比新設定',
      q: '你想知道換一組設定的 LogisticRegression，會不會比 baseline（測試集 AUC 0.9508）好。你要在三種做法裡選一個：',
      options: [
        { text: '回到 baseline 那個 run，把設定改成新的再記一次，讓一個 run 裡有新舊兩組', why: '第 01 節說過，同一個 run 裡 params 同名只能記一次，改了會報錯；設定本來就不該中途變。新設定就是新的 run。' },
        { text: '另開一個 run 跑新設定，只開 autolog，拿它記的訓練集分數跟 baseline 的 AUC 比', why: '另開 run 是對的，但 autolog 只看得到訓練那一步，記的是訓練集分數；baseline 的 AUC 是測試集算的。兩個數字量的不是同一件事，比不出誰好。' },
        { text: '另開一個 run 跑新設定，兩個 run 都記同一份測試集算的 AUC，再用 search_runs 並排比', why: '一組設定一個 run，兩邊用同一把尺量，查詢出來就是並排的兩列，誰好一眼看得出來。' },
      ],
      answer: 2,
      explain: '比兩個 run 之前先問：兩邊記的是不是同一件事？下面用本課實測的兩個 run 示範，換一個數字比，結論就跟著變。',
      panel: res1,
      panelTitle: '看結果：拿哪一個數字比，結論就不一樣',
    },
    {
      title: '挑出候選',
      q: 'max_depth 掃描跑完，你想把「model 是 rf、而且 AUC 高於 0.96」的幾個 run 標成候選，之後不管誰來都能一查就找回這一批；你也可能過幾天改主意、撤下其中一個。選哪種做法？',
      options: [
        { text: '給這幾個 run 貼一個自己取名的 tag，之後用 tags 查回來；改主意就把 tag 改掉', why: 'tags 就是拿來篩選的標籤，run 結束後還能改；查詢也寫得出來，誰來查都是同一批。' },
        { text: '給這幾個 run 補記一個 param，標明它是候選，之後用 params 查回來', why: 'params 記的是「這次訓練用什麼設定」，候選不候選是你事後的判斷，不是訓練設定；而且 params 同名只能記一次，之後要撤下就卡住。' },
        { text: '把這幾個 run 的名字貼進團隊的聊天群組，之後要用時往上翻', why: '這份名單不在紀錄簿裡，查詢查不到它；換個人、隔幾週就找不到，改主意時還得一個個通知。' },
      ],
      answer: 0,
      explain: '「你設定的」記成 params，「你貼的標籤」記成 tags。候選是標籤，會變，所以用 tag。',
      panel: res2,
      panelTitle: '看結果：貼上候選 tag，再用 tags 查回來',
    },
    {
      title: '驗收一個 run',
      q: '同事說他把自己的訓練腳本包成 run 了：至少記了一個 param、一個 metric、一個 artifact。你要看到什麼才收？',
      options: [
        { text: '打開他的腳本，看到記 param、metric、artifact 的那幾行都有寫，就收', why: '寫了那幾行，不代表紀錄真的留在大家用的紀錄簿裡：紀錄簿放在哪、有沒有跑完，看程式看不出來。要看的是紀錄簿裡有什麼。' },
        { text: '從網頁 UI 或另一支程式找到這個 run，設定、指標都在，artifact 也下載得回來，才收', why: '紀錄是給之後的人、從別的地方查的。從別處查得到、檔案拿得回來，才證明它真的留下來了。' },
        { text: '看他訓練時印在畫面上的指標，數字看起來合理，就收', why: '畫面上印的只在那一刻，視窗一關就沒了；這正是本課開頭「當時參數是什麼沒人記得」的情況。' },
      ],
      answer: 1,
      explain: '收一個 run，看的是紀錄簿裡找得到什麼，不是程式裡寫了什麼。下面勾勾看，少了哪一件就還不能收。',
      panel: res3,
      panelTitle: '看結果：驗收清單',
    },
  ];

  // ── 題組 ──
  const n = questions.length;
  const okState = (s) => s && Array.isArray(s.picks) && s.picks.length === n
    && s.picks.every((p) => p === null || (Number.isInteger(p) && p >= 0 && p < 3))
    && Number.isInteger(s.cur) && s.cur >= 0 && s.cur < n;
  const store = ctx.persist('judge', { default: { cur: 0, picks: Array(n).fill(null) }, validate: okState, version: 1 });

  const tabs = choiceGroup(questions.map((q, i) => ({ id: String(i), label: `第 ${i + 1} 題：${q.title}` })), {
    label: '選一題', variant: 'pill', value: String(store.get().cur),
    onChange: (id) => { if (id == null) return; store.set({ ...store.get(), cur: Number(id) }); render(); },
  });
  const qText = h('p', {});
  const opts = h('ul', { class: 'rn-opts', role: 'group', 'aria-label': '選一個答案' });
  const fb = note({ tone: 'info', html: '' });
  fb.classList.add('rn-fb');
  const resHead = h('p', { class: 'rn-head' });
  const resSlot = h('div', {});
  const resBox = h('div', { class: 'rn-res' }, resHead, resSlot);
  const count = h('small', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { store.reset(); render(); } }, '全部重來');

  el.append(h('div', { class: 'rn' },
    tabs.el,
    h('div', { class: 'rn-q' }, qText, opts, fb),
    resBox,
    h('div', { class: 'rn-foot' }, count, reset)));

  function pick(i) {
    const s = store.get();
    const picks = s.picks.slice();
    picks[s.cur] = i;
    store.set({ ...s, picks });
    render();
  }

  function render() {
    const { cur, picks } = store.get();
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
