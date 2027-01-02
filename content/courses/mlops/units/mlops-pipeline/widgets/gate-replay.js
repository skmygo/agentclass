// 第 09 節：四次執行重播。讀者拉品質閘的絕對門檻、開關「上線後有沒有補記評估分數」，
// 畫面照第 04、05 節的規則把第 06 節那四次重算一遍：每次過不過、擋在哪一道、線上最後是哪一版。
// 數字只用課文：四次的 AUC 0.9684、0.9508、0.9698、0.8641（第 06 節 notebook 實測），門檻預設 0.95（第 04 節）。
// 規則只用課文的三條：
//   1. AUC 要不低於絕對門檻，而且不低於閘門讀到的現任分數，才通過（第 04 節）；Registry 空的時候讀到 0.0（第 04 節的 except）。
//   2. 上線資產沒補記評估分數時，閘門讀到的現任分數一律是 0.0，相對門檻形同虛設（第 05 節）。
//   3. 沒通過時上線資產不執行、這次執行標成失敗，線上維持原來那版（第 04、06 節）。
// 每次的 AUC 不受門檻影響（訓練與評估都在閘門之前），所以重算只動閘門的判斷；這點畫面上也說明是簡化的示意。
// 舊的 widgets/pipeline-judge.js（三題選擇題）已刪除；它的 ctx.persist('judge') 存檔不再使用。
// 改數字或文字時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const RUNS = [
  { name: 'run 1', setting: 'rf depth 8', auc: 9684 },
  { name: 'run 2', setting: 'logreg', auc: 9508 },
  { name: 'run 3', setting: 'rf depth 16', auc: 9698 },
  { name: 'run 4', setting: 'depth 16 ＋ 資料漂移', auc: 8641 },
];
// 門檻用千分位（拉桿一格 0.001），AUC 用萬分位，比較時都換成萬分位的整數，避免浮點誤差。
const MIN_LO = 850;
const MIN_HI = 990;
const MIN_START = 950;
const BAR_LO = 8500;
const BAR_HI = 9900;

const f4 = (n) => (n / 10000).toFixed(4);
const f3 = (m) => (m / 1000).toFixed(3);
const clamp = (m) => Math.min(MIN_HI, Math.max(MIN_LO, m));

// 照課文的規則把四次跑一遍
function replay(min, logged) {
  const minX = min * 10;
  let champ = null;
  let ver = 0;
  const rows = RUNS.map((r) => {
    const before = champ;
    const read = before && logged ? before.auc : 0;
    const absOk = r.auc >= minX;
    const relOk = r.auc >= read;
    const pass = absOk && relOk;
    if (pass) { ver += 1; champ = { ...r, ver }; }
    return { ...r, before, read, absOk, relOk, pass, after: champ, worse: pass && before && r.auc < before.auc };
  });
  return { rows, final: champ, promoted: ver };
}

const MISSIONS = [
  { id: 'nolog', text: '一個比現任差的模型，把現任換掉了',
    found: '沒補記時，閘門讀到的現任分數一律是 0.0，相對門檻形同虛設。run 2 的 0.9508 過得了 0.95 的絕對門檻，就把 0.9684 的 v1 換掉，而且這次執行是成功的，沒有紅字。要翻回來：把補記打開。' },
  { id: 'relonly', text: '絕對門檻低到擋不住資料漂移，run 4 卻還是被擋下',
    found: '有補記時，閘門拿 run 4 的 0.8641 跟現任的 0.9698 比，相對門檻就把它擋下了。兩道門檻各守一邊：絕對門檻管「夠不夠好」，相對門檻管「有沒有比線上那版差」。' },
  { id: 'drift', text: '資料漂移的 run 4 上線了',
    found: '兩道門檻同時失守：絕對門檻拉到 0.864 以下，又沒補記，相對門檻等於不存在。AUC 0.8641 的模型成了線上那一版，四次執行全部成功。把任何一道補回來，它就被擋下。' },
  { id: 'allblock', text: '四次全部被擋，Registry 一直是空的',
    found: '門檻高過 0.9698，連最好的 run 3 也過不了。閘門照規則做事，每次都標成失敗、該叫的人會被叫；只是一直沒有模型上線。門檻是有後果的決策，調之前先把過去幾次放到新門檻下重看一遍。' },
];

const Q = {
  q: '你請人把上線資產補上「補記評估分數」這一步。交回來時，哪一種做法最能確認它真的有效？',
  answer: 'run2',
  options: [
    { id: 'run2', text: '把 run 2 那組接在 run 1 後面跑，看它有沒有被擋',
      why: '對。剛才試過：沒補記時，run 2 會把比它好的 v1 換掉；有補記時，它輸給現任被擋下。只有這種「過了絕對門檻、但比現任差」的模型，才分得出有沒有補記。' },
    { id: 'run1', text: '跑 run 1 那組，看它有沒有順利上線、沒有紅字',
      why: 'run 1 是第一次上線，Registry 空的，閘門讀到的現任分數本來就是 0.0。有沒有補記，它都會順利上線，看不出差別。' },
    { id: 'run4', text: '跑 run 4 那組（資料漂移），看它有沒有被擋',
      why: '門檻 0.95 時，run 4 的 0.8641 連絕對門檻都過不了，有沒有補記都會被擋。擋下它的是絕對門檻，證明不了相對門檻有在作用。' },
  ],
};

const CSS = `
.gr { display: grid; gap: .85rem; line-height: 1.6; }
.gr p { margin: 0; }
.gr-box { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); min-width: 0; }
.gr-h { font-weight: 700; }
.gr-btns { display: grid; gap: .45rem; }
.gr-btns .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.gr-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.gr-btns .ac-btn:disabled { cursor: default; opacity: 1; }
.gr-tool { display: grid; gap: .85rem; }
.gr-tool[hidden] { display: none; }
.gr-ctl { display: grid; gap: .3rem; }
.gr-ctl-l { font-weight: 600; }
.gr-range label { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .2rem .6rem; font-weight: 600; }
.gr-range output { font-variant-numeric: tabular-nums; font-weight: 700; }
.gr-range input { width: 100%; min-height: 36px; accent-color: var(--ac-accent); }
.gr-nudge { display: flex; flex-wrap: wrap; gap: .4rem; }
.gr-nudge .ac-btn { min-height: 40px; min-width: 60px; }
.gr-sw { display: flex; align-items: center; gap: .6rem; min-height: 44px; padding: .2rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); cursor: pointer; font-weight: 600; }
.gr-sw input { width: 1.3rem; height: 1.3rem; accent-color: var(--ac-accent); flex: none; }
.gr small, .gr-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.gr-list { display: grid; gap: .5rem; margin: 0; padding: 0; list-style: none; }
.gr-run { display: grid; gap: .3rem; padding: .5rem .65rem; border: 1px solid var(--ac-border); border-left: 4px solid var(--ac-ok); border-radius: var(--ac-radius-sm); background: var(--ac-bg); min-width: 0; }
.gr-run.is-block { border-left-color: var(--ac-danger); }
.gr-top { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .6rem; align-items: baseline; }
.gr-name { font-weight: 700; overflow-wrap: anywhere; }
.gr-name small { margin-left: .35rem; font-weight: 400; }
.gr-st { font-weight: 700; }
.gr-st.is-ok { color: var(--ac-ok); }
.gr-st.is-bad { color: var(--ac-danger); }
.gr-bar { position: relative; height: .7rem; border-radius: 999px; background: var(--ac-surface); border: 1px solid var(--ac-border); }
.gr-bar i { position: absolute; inset: 0 auto 0 0; border-radius: 999px; background: var(--ac-ok); }
.gr-run.is-block .gr-bar i { background: var(--ac-danger); }
.gr-bar b { position: absolute; top: -4px; bottom: -4px; width: 3px; margin-left: -1px; background: var(--ac-fg); border-radius: 2px; }
.gr-chk { display: flex; flex-wrap: wrap; gap: .3rem .5rem; margin: 0; padding: 0; list-style: none; font-size: .9rem; }
.gr-chk li { padding: .1rem .5rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); }
.gr-chk li.is-ok { border-color: var(--ac-ok); }
.gr-chk li.is-bad { border-color: var(--ac-danger); color: var(--ac-danger); font-weight: 600; }
.gr-det { font-size: .9rem; color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.gr-det strong { color: var(--ac-danger); }
.gr-sum { padding: .55rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); }
.gr-sum.is-bad { border-left-color: var(--ac-danger); }
.gr-sum.is-ok { border-left-color: var(--ac-ok); }
.gr-flash { display: grid; gap: .45rem; padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); }
.gr-flash[hidden] { display: none; }
.gr-ms { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.gr-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.gr-ms li.is-done { border-color: var(--ac-ok); }
.gr-mk { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.gr-ms li.is-done .gr-mk { color: var(--ac-ok); }
.gr-ms li p { margin-top: .3rem; font-size: .92rem; }
.gr-foot { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem; }
`;

const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const uid = Math.random().toString(36).slice(2, 8);

  const store = ctx.persist('replay', {
    default: { guess: null, q: null, done: {} },
    version: 1,
    validate: (v) => v && typeof v === 'object'
      && (v.guess === null || v.guess === 'swap' || v.guess === 'keep')
      && (v.q === null || Q.options.some((o) => o.id === v.q))
      && v.done && typeof v.done === 'object',
  });
  let st = { ...store.get(), done: { ...store.get().done } };
  const save = () => store.set({ ...st, done: { ...st.done } });

  // 一開始就是先猜題的情況：門檻 0.95、沒補記
  let min = MIN_START;
  let logged = false;

  // ── 先猜 ──
  const guessOpts = shuffle([
    { id: 'keep', label: '被擋下，線上還是 run 1 那版' },
    { id: 'swap', label: '通過，線上換成 run 2 那版' },
  ]);
  const guessBtns = h('div', { class: 'gr-btns' });
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtnEls = guessOpts.map((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, g.label);
    b.addEventListener('click', () => {
      if (st.guess != null) return;
      st.guess = g.id;
      save();
      min = MIN_START; logged = false;
      syncInputs();
      update();
      minInput.focus();
    });
    guessBtns.append(b);
    return [g.id, b];
  });
  const guessBox = h('div', { class: 'gr-box' },
    h('p', {}, h('strong', {}, '先猜一下：'),
      '品質閘照第 04 節寫好，絕對門檻 0.95；但上線資產漏了第 05 節的第 2 步，沒有補記評估分數。'
      + '照第 06 節的順序跑四次，run 1（AUC 0.9684）先上線之後，接著跑的 run 2（logreg，AUC 0.9508）會怎樣？'),
    guessBtns, guessMsg);

  // ── 控制項 ──
  const rangeId = `gr-min-${uid}`;
  const minInput = h('input', {
    type: 'range', id: rangeId, min: String(MIN_LO), max: String(MIN_HI), step: '1', value: String(min),
    'aria-valuetext': f3(min),
  });
  const minOut = h('output', { for: rangeId }, f3(min));
  minInput.addEventListener('input', () => { min = clamp(Number(minInput.value)); update(); });
  const nudge = (d) => {
    const t = (Math.abs(d) / 1000).toFixed(3);
    const b = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `絕對門檻${d > 0 ? '加' : '減'} ${t}` }, `${d > 0 ? '+' : '−'}${t}`);
    b.addEventListener('click', () => { min = clamp(min + d); syncInputs(); update(); });
    return b;
  };
  const logInput = h('input', { type: 'checkbox' });
  logInput.addEventListener('change', () => { logged = logInput.checked; update(); });

  const controls = h('div', { class: 'gr-box' },
    h('p', { class: 'gr-h' }, '你可以改的兩樣'),
    h('div', { class: 'gr-ctl gr-range' },
      h('label', { for: rangeId }, h('span', {}, '① 絕對門檻：AUC 至少要'), minOut),
      minInput,
      h('div', { class: 'gr-nudge' }, nudge(-10), nudge(-1), nudge(1), nudge(10)),
      h('small', {}, `範圍 ${f3(MIN_LO)}–${f3(MIN_HI)}；拉桿有焦點時方向鍵一次調 0.001。第 04 節寫的是 0.950。`)),
    h('div', { class: 'gr-ctl' },
      h('span', { class: 'gr-ctl-l' }, '② 上線資產有沒有做第 05 節的第 2 步'),
      h('label', { class: 'gr-sw' }, logInput, h('span', {}, '上線時補記評估分數'))),
    h('small', {}, '相對門檻（不能輸給現任）一直都在，拿來比的是閘門讀到的現任分數。'));

  // ── 結果 ──
  const runList = h('ol', { class: 'gr-list', 'aria-label': '照順序跑四次，每次閘門的判斷' });
  const sum = h('p', { class: 'gr-sum', role: 'status' });
  const flash = h('div', { class: 'gr-flash', 'aria-live': 'polite', hidden: true });
  const msList = h('ol', { class: 'gr-ms' });

  // ── 最後一小題 ──
  const qOpts = shuffle(Q.options);
  const qBtns = h('div', { class: 'gr-btns' });
  const qMsg = h('p', { 'aria-live': 'polite' });
  const qBtnEls = qOpts.map((o) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, o.text);
    b.addEventListener('click', () => { st.q = o.id; save(); renderAll(); });
    qBtns.append(b);
    return [o.id, b];
  });

  const resetAll = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const foot = h('small', {});

  const tool = h('div', { class: 'gr-tool' },
    controls,
    h('div', { class: 'gr-box' },
      h('p', { class: 'gr-h' }, '照第 06 節的順序跑四次'),
      runList, sum, flash,
      h('p', { class: 'gr-fine' }, '這是簡化的示意，不是實測：四個 AUC 是第 06 節的 notebook 實測，門檻和有沒有補記是你調的，這裡只照課文的規則重算閘門——AUC 要同時不低於絕對門檻、不低於閘門讀到的現任分數才通過；Registry 空的或沒補記時，讀到的現任分數是 0.0。每次的 AUC 在閘門之前就算好了，不會因為門檻改變。長條從 0.850 畫起，直線是絕對門檻。')),
    h('div', { class: 'gr-box' },
      h('p', { class: 'gr-h' }, '試試看，把這四種情況都調出來'), msList),
    h('div', { class: 'gr-box' },
      h('p', {}, h('strong', {}, '最後一小題：'), Q.q), qBtns, qMsg));

  el.append(h('div', { class: 'gr' }, guessBox, tool, h('div', { class: 'gr-foot' }, foot, resetAll)));

  function syncInputs() {
    minInput.value = String(min);
    logInput.checked = logged;
  }

  function checkMissions(res) {
    const [, r2, , r4] = res.rows;
    const hit = [];
    if (res.rows.some((r) => r.worse)) hit.push('nolog');
    if (!r4.pass && r4.absOk) hit.push('relonly');
    if (r4.pass) hit.push('drift');
    if (res.promoted === 0) hit.push('allblock');
    const fresh = hit.filter((id) => !st.done[id]);
    fresh.forEach((id) => { st.done[id] = true; });
    if (fresh.length) {
      save();
      flash.hidden = false;
      flash.replaceChildren(...fresh.map((id) => {
        const m = MISSIONS.find((x) => x.id === id);
        let extra = '';
        if (id === 'nolog' && st.guess && r2.worse) extra = st.guess === 'swap' ? '跟你一開始猜的一樣。' : '跟你一開始猜的不一樣。';
        return h('span', {}, `調出來了：${m.text}。${extra}${m.found}`);
      }));
    }
  }

  function update() {
    flash.hidden = true;
    checkMissions(replay(min, logged));
    renderAll();
  }

  resetAll.addEventListener('click', () => {
    store.reset();
    st = { guess: null, q: null, done: {} };
    min = MIN_START; logged = false;
    syncInputs();
    flash.hidden = true;
    renderAll();
    guessBtnEls[0][1].focus();
  });

  const pct = (v) => `${(((Math.min(Math.max(v, BAR_LO), BAR_HI) - BAR_LO) / (BAR_HI - BAR_LO)) * 100).toFixed(1)}%`;
  const champText = (c) => (c ? `v${c.ver}（${c.name}，${f4(c.auc)}）` : '沒有（Registry 空的）');

  function runEl(r) {
    let status;
    if (r.pass) status = `通過 → ${r.after.ver === 1 ? '成為' : '晉升'} v${r.after.ver}`;
    else if (!r.absOk && !r.relOk) status = '兩道都沒過 → 擋';
    else if (!r.absOk) status = '低於絕對門檻 → 擋';
    else status = '輸給現任 → 擋';

    let readNote;
    if (!r.before) readNote = '0.0（Registry 空的）';
    else if (!logged) readNote = `0.0（現任 ${f4(r.before.auc)}，但沒補記）`;
    else readNote = f4(r.read);

    const det = [h('span', {}, `這次執行：${r.pass ? '成功' : '失敗，上線資產沒有執行'}。之後線上：${champText(r.after)}`)];
    if (r.worse) det.push(h('strong', {}, `　比前一版（${f4(r.before.auc)}）差。`));
    if (r.pass && r.name === 'run 4') det.push(h('strong', {}, '　資料漂移的模型上線了。'));

    return h('li', { class: `gr-run${r.pass ? '' : ' is-block'}` },
      h('div', { class: 'gr-top' },
        h('span', { class: 'gr-name' }, r.name, h('small', {}, r.setting)),
        h('span', { class: `gr-st is-${r.pass ? 'ok' : 'bad'}` }, status)),
      h('div', { class: 'gr-bar', 'aria-hidden': 'true' },
        h('i', { style: `width:${pct(r.auc)}` }), h('b', { style: `left:${pct(min * 10)}` })),
      h('ul', { class: 'gr-chk' },
        h('li', { class: r.absOk ? 'is-ok' : 'is-bad' }, `AUC ${f4(r.auc)} ${r.absOk ? '≥' : '<'} 門檻 ${f3(min)}`),
        h('li', { class: r.relOk ? 'is-ok' : 'is-bad' }, `${r.relOk ? '不輸' : '輸給'}閘門讀到的現任分數 ${readNote}`)),
      h('p', { class: 'gr-det' }, ...det));
  }

  function renderAll() {
    for (const [id, b] of guessBtnEls) {
      b.setAttribute('aria-pressed', String(st.guess === id));
      b.disabled = st.guess != null;
    }
    guessMsg.textContent = st.guess == null
      ? '猜完會打開下面的重播，一開始就是這一題的情況。'
      : '猜好了。下面先照題目的情況跑一次；接著自己拉門檻、開關補記，看線上那一版什麼時候翻過來。';
    tool.hidden = st.guess == null;

    minOut.textContent = f3(min);
    minInput.setAttribute('aria-valuetext', f3(min));
    const res = replay(min, logged);
    runList.replaceChildren(...res.rows.map(runEl));

    const blocked = res.rows.length - res.promoted;
    const head = `四次跑完：上線 ${res.promoted} 次、擋下 ${blocked} 次，線上是 ${champText(res.final)}。`;
    let tone;
    let text;
    if (res.rows[3].pass) {
      tone = 'bad';
      text = `${head}資料漂移的模型成了線上那一版，而且每次執行都是成功的。`;
    } else if (res.rows.some((r) => r.worse)) {
      tone = 'bad';
      text = `${head}中途有一次比現任差的模型換掉了現任，那次執行是成功的，沒有紅字。`;
    } else if (res.promoted === 0) {
      tone = 'bad';
      text = `${head}閘門每次都擋，四次都標成失敗，一直沒有模型上線。`;
    } else {
      tone = 'ok';
      text = `${head}每次上線的都比前一版好，沒有比現任差的模型換上去。`;
    }
    sum.className = `gr-sum is-${tone}`;
    sum.textContent = text;

    msList.replaceChildren(...MISSIONS.map((m) => {
      const done = !!st.done[m.id];
      return h('li', { class: done ? 'is-done' : '' },
        h('span', { class: 'gr-mk' }, done ? '✓ 調出來了' : '還沒調出來'),
        m.text,
        done ? h('p', {}, m.found) : null);
    }));

    for (const [id, b] of qBtnEls) b.setAttribute('aria-pressed', String(st.q === id));
    if (st.q == null) {
      qMsg.textContent = '';
    } else {
      const o = Q.options.find((x) => x.id === st.q);
      qMsg.textContent = st.q === Q.answer ? o.why : `還不對。${o.why}`;
    }

    const n = MISSIONS.filter((m) => st.done[m.id]).length;
    foot.textContent = st.guess == null ? '' : `四種情況已調出 ${n} 種。`;
  }

  syncInputs();
  renderAll();
}
