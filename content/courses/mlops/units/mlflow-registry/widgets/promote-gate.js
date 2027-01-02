// 第 06 節：晉升閘門。champion 目前是 v2，讀者自己拉一個假設的 v3 分數、切換三種晉升規則，
// 看 champion 指到哪一版、服務端那一行拿到哪一版、v3 有沒有留下「沒過」的紀錄。
// 讓讀者試出結果翻轉的地方：規則拿 v3 跟誰比。v3 介於 v1 與 v2 之間時，「高過 v1 就晉升」會讓線上變差。
// 數字只用課文的：v1 roc_auc 0.951、v2 0.968（第 04 節表格，notebook 實測）。
// v3 的分數是讀者拉的假設值，不是實測；規則只做「比大小」，不重新計算任何指標。
// 「高過目前 champion 才移，沒過就貼 tag 記下」是舊版第 06 節與第 04 節（第 5 課的自動閘門）的規則。
// 舊的 widgets/registry-judge.js（三題選擇題）已刪除；它的 ctx.persist('judge') 存檔不再使用。
// 改數字或文字時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const V1 = 0.951;
const V2 = 0.968;
const MIN = 0.94;
const MAX = 0.99;
const STEP = 0.001;
const GUESS_V3 = 0.96;

const RULES = [
  { id: 'champ', label: '高過目前 champion 才移' },
  { id: 'v1', label: '高過 v1 的 0.951 就移' },
  { id: 'always', label: '新版本一律移過去' },
];

const MISSIONS = [
  { id: 'base', text: '用「高過 v1」讓線上換成比 v2 差的版本',
    found: 'v3 比 v1 高、比 v2 低，「高過 v1」這條規則照樣放行，champion 移到 v3，服務端那一行拿到的是比原本差的模型。規則照寫的做了，問題出在拿 v3 跟誰比：線上現在是 v2，要比的是 v2。' },
  { id: 'stay', text: '用「高過目前 champion」讓 v3 被擋下',
    found: 'v3 沒高過 v2，champion 留在 v2，服務端照樣拿 v2；v3 貼上「沒過」的 tag，之後有人翻到它，一看就知道比過、沒過。' },
  { id: 'up', text: '用「高過目前 champion」讓 v3 上線',
    found: 'v3 高過 v2，champion 移到 v3。服務端那一行一個字沒改，拿到的就換成 v3。這時三條規則的結果都一樣：規則好不好，要在 v3 沒比較好的時候才看得出來。' },
  { id: 'always', text: '用「一律移過去」讓沒比較好的 v3 上線',
    found: '不管分數多少都移，沒比較好的 v3 也上線了，而且 Registry 裡沒有任何紀錄說它比過、沒過。回滾雖然只要一行，但要先有人發現線上變差。' },
];

const Q = {
  q: 'v3 的分數落在哪一段時，「高過 v1 就移」和「高過目前 champion 才移」兩條規則會給出不同的結果？',
  answer: 'mid',
  explain: '剛才拉過：v3 比 v1 高、又沒高過 v2 時，一條放行、一條擋下。兩條規則只在這一段分家，而放行的那條讓線上變差了。',
  options: [
    { id: 'mid', text: '比 v1 的分數高、但沒高過 v2',
      why: '對。這一段「高過 v1」放行、「高過目前 champion」擋下；線上是 v2，放行就等於換上比較差的版本。' },
    { id: 'high', text: '比 v2 的分數高，而且高不少',
      why: '這一段兩條規則都放行，v3 也真的比較好，結果一樣。回去把 v3 拉到 0.968 以上、切換兩條規則看看。' },
    { id: 'low', text: '比 v1 的分數低，而且低不少',
      why: '這一段兩條規則都擋下，champion 留在 v2，結果一樣。回去把 v3 拉到 0.951 以下、切換兩條規則看看。' },
  ],
};

const CSS = `
.pg { display: grid; gap: .85rem; line-height: 1.6; }
.pg p { margin: 0; }
.pg-box { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); min-width: 0; }
.pg-h { font-weight: 700; }
.pg-btns { display: flex; flex-wrap: wrap; gap: .5rem; }
.pg-btns .ac-btn { min-height: 44px; white-space: normal; text-align: left; }
.pg-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.pg-btns .ac-btn:disabled { cursor: default; opacity: 1; }
.pg-col { display: grid; }
.pg-col .ac-btn { width: 100%; justify-content: flex-start; }
.pg-tool { display: grid; gap: .85rem; }
.pg-tool[hidden] { display: none; }
.pg .ac-choice { display: flex; flex-wrap: wrap; gap: .45rem; }
.pg .ac-choice__btn { min-height: 44px; white-space: normal; text-align: left; }
.pg-range { display: grid; gap: .3rem; }
.pg-range label { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .2rem .6rem; font-weight: 600; }
.pg-range output { font-variant-numeric: tabular-nums; font-weight: 700; color: var(--ac-fg); }
.pg-range input { width: 100%; min-height: 36px; accent-color: var(--ac-accent); }
.pg-nudge { display: flex; flex-wrap: wrap; gap: .4rem; }
.pg-nudge .ac-btn { min-height: 40px; min-width: 44px; }
.pg-range small, .pg-fine { font-size: .82rem; color: var(--ac-fg-muted); }
.pg-rows { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.pg-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .15rem .5rem; align-items: baseline; padding: .4rem .55rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.pg-row.is-champ { border-color: var(--ac-accent); border-width: 2px; }
.pg-name { font-weight: 600; overflow-wrap: anywhere; }
.pg-name small { display: inline-block; margin-left: .35rem; font-weight: 400; font-size: .82rem; color: var(--ac-fg-muted); }
.pg-val { font-variant-numeric: tabular-nums; white-space: nowrap; }
.pg-chip { display: inline-block; margin-left: .35rem; padding: 0 .45rem; border: 1px solid var(--ac-accent); border-radius: 999px; font-size: .8rem; font-weight: 600; color: var(--ac-fg); background: var(--ac-accent-soft); }
.pg-chip.is-tag { border-color: var(--ac-danger); background: var(--ac-bg-elev); }
.pg-bar { grid-column: 1 / -1; position: relative; height: .6rem; border-radius: 999px; background: var(--ac-surface); border: 1px solid var(--ac-border); overflow: hidden; }
.pg-bar i { position: absolute; inset: 0 auto 0 0; background: var(--ac-border-strong); border-radius: 999px; }
.pg-row.is-champ .pg-bar i { background: var(--ac-accent); }
.pg-bar b { position: absolute; top: -2px; bottom: -2px; width: 2px; background: var(--ac-fg); }
.pg-line { font-size: .9rem; color: var(--ac-fg-muted); }
.pg-svc { padding: .45rem .6rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); font-size: .95rem; overflow-wrap: anywhere; }
.pg-sum { padding: .55rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); }
.pg-sum.is-bad { border-left-color: var(--ac-danger); }
.pg-sum.is-ok { border-left-color: var(--ac-ok); }
.pg-ms { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.pg-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.pg-ms li.is-done { border-color: var(--ac-ok); }
.pg-ms .pg-mk { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.pg-ms li.is-done .pg-mk { color: var(--ac-ok); }
.pg-ms li p { margin-top: .3rem; font-size: .92rem; }
.pg-flash { display: grid; gap: .45rem; padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); }
.pg-flash[hidden] { display: none; }
.pg-foot { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem; }
.pg-foot small { color: var(--ac-fg-muted); font-size: .86rem; }
`;

const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const f3 = (v) => v.toFixed(3);
const round3 = (v) => Math.round(v * 1000) / 1000;

// 照規則判 champion 會不會從 v2 移到 v3（只比大小）
function judge(rule, v3) {
  const line = rule === 'champ' ? V2 : rule === 'v1' ? V1 : null;
  const pass = line == null ? true : v3 > line + 1e-9;
  const better = v3 > V2 + 1e-9;
  return { line, pass, better, champ: pass ? 3 : 2, tagged: line != null && !pass };
}

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  ctx.css(CSS);

  const store = ctx.persist('gate', {
    default: { guess: null, q: null, done: {} },
    version: 1,
    validate: (v) => v && typeof v === 'object'
      && (v.guess === null || v.guess === 'v3' || v.guess === 'v2')
      && (v.q === null || Q.options.some((o) => o.id === v.q))
      && v.done && typeof v.done === 'object',
  });
  let st = { ...store.get(), done: { ...store.get().done } };
  const save = () => store.set({ ...st, done: { ...st.done } });

  let rule = 'v1';
  let v3 = GUESS_V3;

  // ── 先猜 ──
  const guessOpts = shuffle([
    { id: 'v3', label: 'v3：champion 會移到 v3' },
    { id: 'v2', label: 'v2：champion 留在 v2' },
  ]);
  const guessBtns = h('div', { class: 'pg-btns' });
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtnEls = guessOpts.map((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, g.label);
    b.addEventListener('click', () => {
      if (st.guess != null) return;
      st.guess = g.id;
      save();
      rule = 'v1';
      v3 = GUESS_V3;
      syncInputs();
      update();
      rulePick.el.querySelector('[aria-pressed="true"]')?.focus();
    });
    guessBtns.append(b);
    return [g.id, b];
  });
  const guessBox = h('div', { class: 'pg-box' },
    h('p', {}, h('strong', {}, '先猜一下：'),
      `roc_auc 是 0 到 1 的分數，越接近 1，模型越分得開會流失和不會流失的客戶。線上的 champion 現在是 v2（roc_auc ${f3(V2)}）。晉升規則寫成「roc_auc 高過 v1 的 ${f3(V1)} 就把 champion 移過去」。`
      + `新的 v3 在同一份 test 上量到 ${f3(GUESS_V3)}（假設的分數）。照這條規則，服務端那一行之後拿到的是哪一版？`),
    guessBtns, guessMsg);

  // ── 控制項 ──
  const rulePick = choiceGroup(RULES, {
    label: '晉升規則', value: rule,
    onChange: (id) => { if (id == null) return; rule = id; update(); },
  });
  const rangeId = `pg-v3-${Math.random().toString(36).slice(2, 8)}`;
  const v3Input = h('input', {
    type: 'range', id: rangeId, min: String(MIN), max: String(MAX), step: String(STEP), value: String(v3),
  });
  const v3Out = h('output', { for: rangeId }, f3(v3));
  v3Input.addEventListener('input', () => { v3 = round3(Number(v3Input.value)); update(); });
  const nudge = (d, label) => {
    const b = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `v3 的分數${label}` }, d > 0 ? `+${f3(d)}` : `−${f3(-d)}`);
    b.addEventListener('click', () => { v3 = round3(Math.min(MAX, Math.max(MIN, v3 + d))); syncInputs(); update(); });
    return b;
  };
  const rangeBox = h('div', { class: 'pg-range' },
    h('label', { for: rangeId }, h('span', {}, 'v3 在同一份 test 上的 roc_auc（越高越好，假設）'), v3Out),
    v3Input,
    h('div', { class: 'pg-nudge' }, nudge(-0.005, '減 0.005'), nudge(-STEP, '減 0.001'), nudge(STEP, '加 0.001'), nudge(0.005, '加 0.005')),
    h('small', {}, `範圍 ${f3(MIN)}–${f3(MAX)}；拉桿有焦點時方向鍵一次調 ${f3(STEP)}。`));

  // ── 結果 ──
  const rowsList = h('ul', { class: 'pg-rows', 'aria-label': 'churn-clf 的三個版本' });
  const lineText = h('p', { class: 'pg-line' });
  const svc = h('p', { class: 'pg-svc' });
  const sum = h('p', { class: 'pg-sum', role: 'status' });
  const msFlash = h('div', { class: 'pg-flash', 'aria-live': 'polite', hidden: true });
  const msList = h('ol', { class: 'pg-ms' });

  // ── 最後一小題 ──
  const qOpts = shuffle(Q.options);
  const qBtns = h('div', { class: 'pg-btns pg-col' });
  const qMsg = h('p', { 'aria-live': 'polite' });
  const qBtnEls = qOpts.map((o) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, o.text);
    b.addEventListener('click', () => { st.q = o.id; save(); renderAll(); });
    qBtns.append(b);
    return [o.id, b];
  });

  const resetAll = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const foot = h('small', {});

  const tool = h('div', { class: 'pg-tool' },
    h('div', { class: 'pg-box' },
      h('p', { class: 'pg-h' }, '晉升規則'), rulePick.el, rangeBox),
    h('div', { class: 'pg-box' },
      h('p', { class: 'pg-h' }, '照規則判完，churn-clf 的 champion 指到哪一版'),
      rowsList, lineText, svc, sum, msFlash,
      h('p', { class: 'pg-fine' }, `這是簡化的示意，不是實測：v1 ${f3(V1)}、v2 ${f3(V2)} 是第 04 節的實測數字，v3 的分數是你拉的假設值，這裡只照規則比大小。長條從 ${f3(MIN)} 畫起，把差距放大了。`)),
    h('div', { class: 'pg-box' },
      h('p', { class: 'pg-h' }, '試試看，把這四種情況都調出來'), msList),
    h('div', { class: 'pg-box' },
      h('p', {}, h('strong', {}, '最後一小題：'), Q.q), qBtns, qMsg));

  el.append(h('div', { class: 'pg' }, guessBox, tool, h('div', { class: 'pg-foot' }, foot, resetAll)));

  function syncInputs() {
    rulePick.set(rule);
    v3Input.value = String(v3);
  }

  function checkMissions(r) {
    const hit = [];
    if (rule === 'v1' && r.pass && !r.better) hit.push('base');
    if (rule === 'champ' && !r.pass) hit.push('stay');
    if (rule === 'champ' && r.pass) hit.push('up');
    if (rule === 'always' && !r.better) hit.push('always');
    const fresh = hit.filter((id) => !st.done[id]);
    fresh.forEach((id) => { st.done[id] = true; });
    if (fresh.length) {
      save();
      msFlash.hidden = false;
      msFlash.replaceChildren(...fresh.map((id) => {
        const m = MISSIONS.find((x) => x.id === id);
        let extra = '';
        if (id === 'base' && st.guess) extra = st.guess === 'v3' ? '跟你一開始猜的一樣。' : '跟你一開始猜的不一樣。';
        return h('span', {}, `調出來了：${m.text}。${extra}${m.found}`);
      }));
    }
  }

  function update() {
    msFlash.hidden = true;
    checkMissions(judge(rule, v3));
    renderAll();
  }

  resetAll.addEventListener('click', () => {
    store.reset();
    st = { guess: null, q: null, done: {} };
    rule = 'v1';
    v3 = GUESS_V3;
    syncInputs();
    msFlash.hidden = true;
    renderAll();
    guessBtnEls[0][1].focus();
  });

  function renderAll() {
    for (const [id, b] of guessBtnEls) {
      b.setAttribute('aria-pressed', String(st.guess === id));
      b.disabled = st.guess != null;
    }
    guessMsg.textContent = st.guess == null
      ? '猜完會打開下面的模擬，一開始就是這一題的情況。'
      : '猜好了。下面先照題目的情況判一次；接著自己拉 v3 的分數、換規則，看結果什麼時候翻過來。';
    tool.hidden = st.guess == null;

    const r = judge(rule, v3);
    v3Out.textContent = f3(v3);
    const pct = (v) => `${Math.max(0, Math.min(100, ((v - MIN) / (MAX - MIN)) * 100)).toFixed(1)}%`;
    const versions = [
      { v: 1, kind: 'LogisticRegression', score: V1, src: '實測' },
      { v: 2, kind: 'RandomForest', score: V2, src: '實測' },
      { v: 3, kind: '新訓的模型', score: v3, src: '假設' },
    ];
    rowsList.replaceChildren(...versions.map((x) => h('li', { class: `pg-row${x.v === r.champ ? ' is-champ' : ''}` },
      h('span', { class: 'pg-name' }, `version ${x.v}`,
        h('small', {}, `${x.kind}，${x.src}`),
        x.v === r.champ ? h('span', { class: 'pg-chip' }, '@champion') : null,
        x.v === 3 && r.tagged ? h('span', { class: 'pg-chip is-tag' }, 'tag：沒過') : null),
      h('span', { class: 'pg-val' }, `roc_auc ${f3(x.score)}`),
      h('span', { class: 'pg-bar', 'aria-hidden': 'true' },
        h('i', { style: `width:${pct(x.score)}` }),
        r.line != null ? h('b', { style: `left:${pct(r.line)}` }) : null))));

    lineText.textContent = r.line == null
      ? '這條規則不看分數，長條上沒有線：新版本一來就移。'
      : `長條上的直線是規則拿來比的那條線：${f3(r.line)}（${rule === 'champ' ? '目前 champion v2 的分數' : 'v1 的分數'}）。v3 ${r.pass ? '高過' : '沒高過'}這條線，${r.pass ? '放行' : '擋下'}。`;
    svc.replaceChildren('服務端那一行（永遠載 champion 那一版）拿到的是：', h('strong', {}, `version ${r.champ}`));

    let text;
    let tone;
    if (r.pass && r.better) {
      tone = 'ok';
      text = `v3（${f3(v3)}）比原本的 v2 好，champion 移到 v3，線上變好了。服務端那一行一個字沒改。`;
    } else if (r.pass) {
      tone = 'bad';
      text = `v3（${f3(v3)}）沒高過原本的 v2（${f3(V2)}），卻被移上線：線上換成了比較差的版本${rule === 'always' ? '，而且沒留下任何比過、沒過的紀錄' : ''}。`;
    } else {
      tone = 'ok';
      text = `v3（${f3(v3)}）沒高過 v2，champion 留在 v2，線上不變；v3 貼上「沒過」的 tag 留下紀錄。`;
    }
    sum.className = `pg-sum is-${tone}`;
    sum.textContent = text;

    msList.replaceChildren(...MISSIONS.map((m) => {
      const done = !!st.done[m.id];
      return h('li', { class: done ? 'is-done' : '' },
        h('span', { class: 'pg-mk' }, done ? '✓ 調出來了' : '還沒調出來'),
        m.text,
        done ? h('p', {}, m.found) : null);
    }));

    for (const [id, b] of qBtnEls) b.setAttribute('aria-pressed', String(st.q === id));
    if (st.q == null) {
      qMsg.textContent = '';
    } else {
      const o = Q.options.find((x) => x.id === st.q);
      qMsg.textContent = st.q === Q.answer ? `${o.why}` : `還不對。${o.why}`;
    }

    const n = MISSIONS.filter((m) => st.done[m.id]).length;
    foot.textContent = st.guess == null ? '' : `四種情況已調出 ${n} 種。`;
  }

  renderAll();
}
