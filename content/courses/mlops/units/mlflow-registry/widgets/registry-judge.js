// 第 06 節：三個判斷，沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/mlflow-registry/mlflow-registry_ext.py）末節三個挑戰：
//   1. LEVEL 1：看特徵重要度用 sklearn flavor 載、上線用 pyfunc 載（為什麼兩個都需要）
//   2. LEVEL 2：新版本 evaluate 之後，roc_auc 高於目前 champion 才移 alias，沒過就在那個版本貼 tag 記下
//   3. LEVEL 3：改過的 ChurnWrapper 收不收：signature 要留著、同一批客戶的 prob 要跟原始輸入一致
//      原題還要求「少一欄」也一致；缺的欄補 0 後機率本來就會變，而且和第 02 節「少一欄要擋下」相衝，所以不考。
// 數字全部照抄課文，不在這裡重算：v1 roc_auc 0.951、v2 0.968（第 04 節表格）；門檻 0.5／0.9（第 05 節）。
// v3 只是假設的情況，沒有實測數字，畫面上也只寫「沒高過 v2」。
// 改題目或數字時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const TASKS = [
  {
    id: 'imp',
    text: '看 v2 哪幾欄資料對預測影響最大',
    res: {
      sklearn: { ok: true, msg: '載回原生物件，每一欄有多重要的那份數字就在上面，排個序就看得到。' },
      pyfunc: { ok: false, msg: 'pyfunc 是統一介面，只會推論；每一欄有多重要的那份數字是 sklearn 原生物件才有的東西，它不提供。' },
    },
  },
  {
    id: 'svc',
    text: '交給服務程式上線，以後底層換成別種模型，也不想改服務程式',
    res: {
      sklearn: { ok: false, msg: '這條路只走得通 sklearn 模型；以後底層換成別種模型，服務程式就得跟著改。部署工具也只認 pyfunc。' },
      pyfunc: { ok: true, msg: '不管底層是哪種模型，都是同一行載入、同一行推論，服務程式不用改；部署工具也只認 pyfunc。' },
    },
  },
];

const CASES = {
  up: {
    label: '候選比 champion 好',
    before: 1,
    cand: 2,
    better: true,
    versions: [
      { v: 1, kind: 'LogisticRegression', score: 'roc_auc 0.951' },
      { v: 2, kind: 'RandomForest', score: 'roc_auc 0.968' },
    ],
  },
  down: {
    label: '候選沒比 champion 好',
    before: 2,
    cand: 3,
    better: false,
    versions: [
      { v: 1, kind: 'LogisticRegression', score: 'roc_auc 0.951' },
      { v: 2, kind: 'RandomForest', score: 'roc_auc 0.968' },
      { v: 3, kind: '新訓的模型（假設）', score: 'roc_auc 沒高過 v2' },
    ],
  },
};

const CHECKS = [
  { id: 'noerr', fake: true, text: '三種輸入都跑得出結果，一次都沒報錯', why: '沒報錯只證明它吐得出東西，不證明吐出來的機率跟原本一樣；要拿同一批客戶比過才知道。' },
  { id: 'sig', text: 'signature 還在：把某一欄填成文字，照樣在進模型之前被擋下，並說出是哪一欄', miss: '少了這件，錯的輸入會一路進到模型裡才出事，訊息也難懂得多（第 02 節）。' },
  { id: 'order', text: '同一批客戶，欄位順序換過的輸入算出的機率，跟原始輸入的一模一樣', miss: '沒比過，只知道它沒報錯，不知道算出來的是不是同一個答案。' },
  { id: 'extra', text: '同一批客戶，多一欄的輸入算出的機率，也跟原始輸入的一模一樣', miss: '沒比過，只知道它沒報錯，不知道算出來的是不是同一個答案。' },
  { id: 'note', fake: true, text: '他附了一段很仔細的說明，寫著「三種輸入都測過了」', why: '說明是他的說法，不是你看到的結果；測了什麼、算出多少，要自己看到才算數。' },
  { id: 'thr', text: '門檻還是由呼叫端決定：同一批客戶，門檻 0.5 和 0.9 判出的流失筆數不一樣', miss: '改包裝時不能把原本會的事弄丟；門檻若被寫死，呼叫端就沒辦法自己調，每次想換門檻都得重新包一版。' },
];

const CSS = `
.mj { display: grid; gap: .85rem; line-height: 1.6; }
.mj p { margin: 0; }
.mj-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.mj-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.mj-opts .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.mj-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.mj-fb p + p { margin-top: .4rem; }
.mj-res { display: grid; gap: .6rem; }
.mj-res[hidden] { display: none; }
.mj-head { font-size: .9rem; color: var(--ac-fg-muted); }
.mj-task { display: grid; gap: .45rem; padding: .55rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.mj-task-t { font-weight: 600; }
.mj-ctl { display: grid; gap: .25rem; }
.mj-ctl-l { font-size: .9rem; color: var(--ac-fg-muted); }
.mj-rows { display: grid; gap: .5rem; margin: 0; padding: 0; list-style: none; }
.mj-row { display: grid; gap: .2rem .8rem; grid-template-columns: minmax(0, 1fr) auto; align-items: center; padding: .45rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.mj-row.is-hl { border-color: var(--ac-accent); }
.mj-name { font-weight: 600; overflow-wrap: anywhere; }
.mj-val { font-variant-numeric: tabular-nums; font-size: .92rem; text-align: right; }
.mj-sub { grid-column: 1 / -1; font-size: .9rem; color: var(--ac-fg-muted); }
.mj-chip { display: inline-block; margin-left: .4rem; padding: 0 .45rem; border: 1px solid var(--ac-accent); border-radius: 999px; font-size: .82rem; font-weight: 600; color: var(--ac-fg); background: var(--ac-accent-soft); }
.mj-chip.is-tag { border-color: var(--ac-border); background: var(--ac-bg-elev); }
.mj-svc { padding: .45rem .6rem; border: 1px dashed var(--ac-border); border-radius: var(--ac-radius-sm); font-size: .92rem; overflow-wrap: anywhere; }
.mj-checks { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.mj-checks label { display: flex; gap: .55rem; align-items: flex-start; min-height: 36px; padding: .35rem .55rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); cursor: pointer; }
.mj-checks input { width: 1.15rem; height: 1.15rem; margin-top: .2rem; flex: none; accent-color: var(--ac-accent); }
.mj-sum { padding: .5rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.mj-sum.is-bad { border-left-color: var(--ac-danger); }
.mj-sum.is-ok { border-left-color: var(--ac-ok); }
.mj-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.mj-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.mj-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
`;

export function mount(el, ctx) {
  const { h, note, choiceGroup, inlineMd } = ctx.lib;
  ctx.css(CSS);
  const fine = (t) => h('p', { class: 'mj-fine' }, t);
  const sumBox = () => h('p', { class: 'mj-sum', role: 'status' });
  const setSum = (box, tone, html) => { box.className = `mj-sum${tone ? ` is-${tone}` : ''}`; box.innerHTML = html; };

  // ── 結果一：切換載入方式，兩件事並排看做不做得成 ──
  let way = 'sklearn';
  const list1 = h('div', {});
  const wayPick = choiceGroup([
    { id: 'sklearn', label: '用 sklearn flavor 載' },
    { id: 'pyfunc', label: '用 pyfunc 載' },
  ], { label: '用哪一種方式載 v2', variant: 'seg', value: way,
    onChange: (id) => { if (id == null) return; way = id; draw1(); } });
  function draw1() {
    list1.replaceChildren(...TASKS.map((t) => {
      const r = t.res[way];
      const sum = sumBox();
      setSum(sum, r.ok ? 'ok' : 'bad', `<strong>${r.ok ? '做得成。' : '做不成。'}</strong>${inlineMd(r.msg)}`);
      return h('div', { class: 'mj-task' }, h('p', { class: 'mj-task-t' }, t.text), sum);
    }));
  }
  const res1 = h('div', { class: 'mj-res' }, wayPick.el, list1,
    fine('切換看看：不管選哪一種，都只有一件事做得成。同一個版本兩種方式都拿得到，挑哪一種看這次要做的是哪件事（第 01 節）。'));

  // ── 結果二：晉升規則 × 情況 ──
  let caseId = 'up';
  let rule = 'gate';
  const reg = h('div', {});
  const svc = h('p', { class: 'mj-svc' });
  const sum2 = sumBox();
  const casePick = choiceGroup(Object.entries(CASES).map(([id, c]) => ({ id, label: c.label })), {
    label: '情況', variant: 'seg', value: caseId,
    onChange: (id) => { if (id == null) return; caseId = id; draw2(); } });
  const rulePick = choiceGroup([
    { id: 'gate', label: '高過 champion 才移' },
    { id: 'always', label: '新版本一律移過去' },
  ], { label: '晉升規則', variant: 'seg', value: rule,
    onChange: (id) => { if (id == null) return; rule = id; draw2(); } });
  function draw2() {
    const c = CASES[caseId];
    const moved = rule === 'always' || c.better;
    const champ = moved ? c.cand : c.before;
    const rejected = rule === 'gate' && !c.better ? c.cand : null;
    reg.replaceChildren(h('ul', { class: 'mj-rows' }, ...c.versions.map((x) => h('li', { class: `mj-row${x.v === champ ? ' is-hl' : ''}` },
      h('span', { class: 'mj-name' }, `churn-clf · version ${x.v}`,
        x.v === champ ? h('span', { class: 'mj-chip' }, '@champion') : null,
        x.v === rejected ? h('span', { class: 'mj-chip is-tag' }, 'tag：沒過') : null),
      h('span', { class: 'mj-val' }, x.score),
      h('span', { class: 'mj-sub' }, x.v === c.cand ? `${x.kind}，這次的候選` : x.kind)))));
    svc.innerHTML = `服務端那一行（永遠載 champion 那一版）拿到的是：<strong>version ${champ}</strong>`;
    if (rule === 'gate' && c.better) {
      setSum(sum2, 'ok', `v${c.cand} 的 roc_auc 高過目前的 champion v${c.before}，規則放行：champion 移到 v${c.cand}。服務端那一行一個字沒改，拿到的就換成 v${c.cand}。`);
    } else if (rule === 'gate') {
      setSum(sum2, 'ok', `v${c.cand} 沒高過 v${c.before}，champion 不動，線上照樣是 v${c.before}；v${c.cand} 貼上「沒過」的 tag，之後有人翻到它，一看就知道比過、沒過。`);
    } else if (c.better) {
      setSum(sum2, '', '這次結果跟「高過才移」一樣，因為候選本來就比較好。兩種規則的差別，要到候選沒比較好的時候才看得出來：切到另一個情況看看。');
    } else {
      setSum(sum2, 'bad', `線上換成了一個沒比較好的版本 v${c.cand}，而且 Registry 裡沒有任何紀錄說它比過、沒過。要等有人發現，再一行回滾。`);
    }
  }
  const res2 = h('div', { class: 'mj-res' },
    h('div', { class: 'mj-ctl' }, h('span', { class: 'mj-ctl-l' }, '情況'), casePick.el),
    h('div', { class: 'mj-ctl' }, h('span', { class: 'mj-ctl-l' }, '晉升規則'), rulePick.el),
    reg, svc, sum2,
    fine('v1、v2 的 roc_auc 是第 04 節的實測數字；v3 是假設的情況，沒有實測數字。'));

  // ── 結果三：驗收清單（混了兩格不算證據的） ──
  const checked = new Set();
  const sum3 = sumBox();
  const checkList = h('ul', { class: 'mj-checks' }, ...CHECKS.map((c) => {
    const box = h('input', { type: 'checkbox' });
    box.addEventListener('change', () => {
      if (box.checked) checked.add(c.id); else checked.delete(c.id);
      draw3(box.checked && c.fake ? c : null);
    });
    return h('li', {}, h('label', {}, box, h('span', {}, c.text)));
  }));
  function draw3(justFake) {
    const fakes = CHECKS.filter((c) => c.fake && checked.has(c.id));
    const miss = CHECKS.filter((c) => !c.fake && !checked.has(c.id));
    if (justFake || fakes.length) {
      const f = justFake || fakes[0];
      setSum(sum3, 'bad', `「${f.text}」這一格不算證據：${f.why}把它取消勾選，再看還差哪幾件。`);
    } else if (!miss.length) {
      setSum(sum3, 'ok', '四件真正的證據都看到了：入口照樣把關、算出來的答案沒變、門檻也照樣能調。可以接受。');
    } else if (miss.length === 4) {
      setSum(sum3, '', '六格裡有四格是真正的證據、兩格只是看起來像。只勾你真的親眼看到結果的那幾格。');
    } else {
      setSum(sum3, 'bad', `還不能接受，還差 ${miss.length} 件。例如「${miss[0].text}」：${miss[0].miss}`);
    }
  }
  const res3 = h('div', { class: 'mj-res' },
    h('p', {}, '勾勾看：哪幾格算是你真的驗到的證據？'), checkList, sum3);

  const questions = [
    {
      title: '用哪種方式載',
      q: '你要拿 v2 做兩件事：看哪幾欄資料對預測影響最大；交給服務程式上線，以後底層換成別種模型，也不想改服務程式。你要在三種安排裡選一個：',
      options: [
        { text: '兩件都用 pyfunc 載：統一介面最省事，一種方式走到底', why: '上線用 pyfunc 是對的，但 pyfunc 只會推論，看不到每一欄有多重要的那份數字，第一件事做不成。' },
        { text: '看哪幾欄重要用 sklearn flavor 載，上線用 pyfunc 載', why: '兩件事要的東西不一樣：看哪幾欄重要，要原生物件身上那份「每一欄有多重要」的數字，上線要的是不管底層是什麼都一樣的推論方式。同一個版本兩種都拿得到。' },
        { text: '兩件都用 sklearn flavor 載：原生物件能做的事最多', why: '看哪幾欄重要用 sklearn flavor 是對的，但服務程式綁死在 sklearn 上，底層一換就得改；部署工具也只認 pyfunc。' },
      ],
      answer: 1,
      explain: 'flavor 是「可以用哪些方式載入」。要做的事決定用哪一種，不是挑一種用到底。下面兩件事各選一種方式，看做不做得成。',
      panel: res1,
      panelTitle: '看結果：兩件事各用哪一種方式載',
    },
    {
      title: '要不要晉升',
      q: '新的 v3 註冊好了，也用第 04 節那一行評估在同一份 test 上量過。你要替「champion 要不要移到 v3」訂一條規則，選哪一條？',
      options: [
        { text: 'v3 一律晉升：新訓的通常比較好，真的不行，alias 一行就能回滾', why: '回滾雖然只要一行，但要先有人發現線上變差；這條規則等於讓每個新版本都先上線再說，而且沒留下它比過、沒過的紀錄。' },
        { text: '請同事一起看 v3 的混淆矩陣圖和指標表，大家都覺得不錯就晉升', why: '圖和表可以幫忙看，但「覺得不錯」沒有一條說得清楚的線，每次的結論可能不一樣，也沒辦法交給管線自動做。' },
        { text: 'roc_auc 高過目前 champion 才移過去，沒過就在 v3 貼 tag 記下', why: '有一條說得清楚的線，每次都照同一條判；沒過的版本也留下紀錄。第 04 節說第 5 課會把這條線變成管線裡的自動閘門。' },
      ],
      answer: 2,
      explain: '晉升不憑感覺：拿同一份 test 上的同一個指標，跟目前線上那版比。下面切換情況與規則，看 champion 指到哪一版、服務端拿到什麼。',
      panel: res2,
      panelTitle: '看結果：規則決定 champion 指到哪一版',
    },
    {
      title: '改好的包裝要不要接受',
      q: '同事交回改好的包裝（第 05 節那種把前後處理跟模型包在一起的部署單位），說它現在能吃比較亂的輸入：多一欄、欄位順序換過，都照樣推論。你要看到什麼才接受？',
      options: [
        { text: 'signature 還在、門檻照樣能調；同一批客戶換過順序或多一欄，機率都跟原本一樣', why: '要證明的是：入口的合約還在、原本會的事沒弄丟，而且亂的輸入算出的答案跟原本一樣。都親眼看過結果才接受。' },
        { text: '他把 signature 拿掉，換來什麼都吃；三種輸入都跑得出結果、一次都沒報錯', why: '拿掉 signature 等於拆掉合約：錯的輸入會一路進到模型裡才出事（第 02 節）。而且「沒報錯」不代表算出來的機率跟原本一樣。' },
        { text: '他附了詳細的測試說明，寫著三種輸入都測過、都能跑，門檻也照樣能調', why: '說明寫得再仔細也只是說法；測了什麼、結果是什麼，要看到同一批客戶算出來的機率才算數。' },
      ],
      answer: 0,
      explain: '接受一份改過的包裝，看的是你親眼看到的結果：合約還在、答案沒變、原本會的事也還在。下面六格裡混了兩格看起來像證據、其實不算的，勾勾看。',
      panel: res3,
      panelTitle: '看結果：驗收清單',
    },
  ];

  // ── 題組 ──
  const n = questions.length;
  const okState = (s) => s && Array.isArray(s.picks) && s.picks.length === n
    && s.picks.every((p) => p === null || (Number.isInteger(p) && p >= 0 && p < 3))
    && Number.isInteger(s.cur) && s.cur >= 0 && s.cur < n;
  const store = ctx.persist('judge', { default: { cur: 0, picks: Array(n).fill(null) }, validate: okState, version: 2 });

  const tabs = choiceGroup(questions.map((q, i) => ({ id: String(i), label: `第 ${i + 1} 題：${q.title}` })), {
    label: '選一題', variant: 'pill', value: String(store.get().cur),
    onChange: (id) => { if (id == null) return; store.set({ ...store.get(), cur: Number(id) }); render(); },
  });
  const qText = h('p', {});
  const opts = h('ul', { class: 'mj-opts', role: 'group', 'aria-label': '選一個答案' });
  const fb = note({ tone: 'info', html: '' });
  fb.classList.add('mj-fb');
  const resHead = h('p', { class: 'mj-head' });
  const resSlot = h('div', {});
  const resBox = h('div', { class: 'mj-res' }, resHead, resSlot);
  const count = h('small', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { store.reset(); render(); } }, '全部重來');

  el.append(h('div', { class: 'mj' },
    tabs.el,
    h('div', { class: 'mj-q' }, qText, opts, fb),
    resBox,
    h('div', { class: 'mj-foot' }, count, reset)));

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
