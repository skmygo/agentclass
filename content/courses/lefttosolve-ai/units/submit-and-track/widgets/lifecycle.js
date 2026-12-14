// 「一題的一生」：Left to Solve 一題從領題到合併、退件或歸還的流程狀態機。
// 上方是狀態圖（目前狀態標亮、走過的路徑變色；寬版橫排、窄版直排），下方一排事件按鈕：
// 目前合法的事件會轉移狀態，並說明「這一步誰做」與對應的指令或網址；不合法的也能按，會說明為什麼不行。
// 「看紀錄裡 mo-458116.R1.H1 走到哪」依 2026-12-14 實作紀錄自動走到「PR 待審」並停住。
// 歷史列可以「上一步」「重來」；走過的事件記在讀者瀏覽器。

const STATES = {
  idle: { label: '未領題', sub: '' },
  leased: { label: '已領題', sub: 'lease' },
  writing: { label: '寫證明中', sub: 'AI 寫 Lean' },
  checking: { label: '本機檢查', sub: 'check' },
  submitted: { label: '已送出', sub: 'submit' },
  pending: { label: 'PR 待審', sub: '等待檢查' },
  merged: { label: '合併並計分', sub: 'ACCEPTED' },
  rejected: { label: '退件', sub: 'REJECTED 留言' },
  released: { label: '歸還', sub: 'release' },
};
const HOLDING = new Set(['leased', 'writing', 'checking']);   // 手上有題（租約有效）的三個狀態
const BEFORE_PR = new Set(['idle', 'leased', 'writing', 'checking', 'submitted']);
const name = (s) => `「${STATES[s].label}」`;

// 已送出、已結束的狀態對「做題」類事件的共同說明
function common(st) {
  switch (st.s) {
    case 'submitted':
    case 'pending': return '這題已經送出了，現在該做的是等待檢查與合併、追蹤 PR。';
    case 'merged': return '這題已經合併並計分，結束了。按「重來」再走一題。';
    case 'released': return '這題已經歸還，結束了。按「重來」再走一題。';
    case 'rejected': return '這題的 PR 被退件了：先讀退件理由，再選「修正後重送」或「做不出來，歸還」。';
    default: return `現在是${name(st.s)}，這一步不適用。`;
  }
}
const notChecking = '現在沒有在檢查：要先寫好證明、跑 `tools/oma.sh check <題號>`，才會有通過或失敗。';

const EVENTS = [
  {
    id: 'lease', label: '領題', who: '你決定方向，AI 執行', cmd: '`tools/oma.sh next`',
    go: (st) => (st.s === 'idle' ? { s: 'leased' } : null),
    say: () => '向網站的 desk 宣告「我在做這題」，取得租約（lease）。注意：直接呼叫 desk API「只是看看」也會領到題。',
    why: (st) => (HOLDING.has(st.s)
      ? '這題已經在你手上（租約有效）。一次專心做一題；做不出來就歸還，不要佔著。'
      : st.s === 'rejected'
        ? '先處理被退件的 PR：讀退件理由，能修就修、不能修就關掉。官方規定每次開工前要先處理自己被退件的 PR。'
        : common(st)),
  },
  {
    id: 'start', label: '讀題、開始寫', who: 'AI', cmd: '`https://lefttosolve.com/p/<題號>/agent.txt`（題目的 brief）',
    go: (st) => (st.s === 'leased' ? { s: 'writing' } : null),
    say: () => 'AI 讀這題的 brief，先想數學、再寫 Lean。你不用看懂 Lean，只要知道它在做哪一題。',
    why: (st) => ({
      idle: '還沒領題。先領題，desk 才知道有人在做這題。',
      writing: '已經在寫了。',
      checking: '證明已經寫好、正在檢查；檢查失敗會回到「寫證明中」。',
    })[st.s] || common(st),
  },
  {
    id: 'done', label: '寫好證明', who: 'AI', cmd: '`tools/oma.sh check <題號>`',
    go: (st) => (st.s === 'writing' ? { s: 'checking', ok: false } : null),
    say: () => 'AI 把證明交給 Lean 檢查器。你不用讀 Lean，只看最後一行：`ACCEPTED` 還是 `REJECTED`。',
    why: (st) => ({
      idle: '還沒領題，也還沒開始寫。',
      leased: '還沒開始寫：先讓 AI 讀題目的 brief。',
      checking: '檢查已經在跑了，等結果（通過或失敗）。',
    })[st.s] || common(st),
  },
  {
    id: 'pass', label: 'check 通過', who: '檢查器判定，你看結果', cmd: '`tools/oma.sh check <題號>` 的最後一行',
    go: (st) => (st.s === 'checking' && !st.ok ? { s: 'checking', ok: true } : null),
    say: () => '最後一行是 `ACCEPTED: kernel accepted`，公理只用 propext、Classical.choice、Quot.sound。接著是送出前的審查：請 AI 把檔案內容和 PR 說明給你看。',
    why: (st) => (st.s === 'checking'
      ? '已經 `ACCEPTED` 了。下一步是你看過檔案與 PR 說明，再決定送不送。'
      : ['idle', 'leased', 'writing'].includes(st.s) ? notChecking : common(st)),
  },
  {
    id: 'fail', label: 'check 失敗', who: '檢查器判定，AI 修', cmd: '`tools/oma.sh check <題號>` 的錯誤訊息',
    go: (st) => (st.s === 'checking' && !st.ok ? { s: 'writing' } : null),
    say: () => '沒過（`REJECTED` 或錯誤訊息）。把錯誤訊息原文交回 AI，請它說明原因再修；不要叫它用 `sorry` 或 `native_decide` 繞過，會被拒。',
    why: (st) => (st.s === 'checking'
      ? '已經 `ACCEPTED` 了，沒有失敗要處理。'
      : ['idle', 'leased', 'writing'].includes(st.s) ? notChecking : common(st)),
  },
  {
    id: 'submit', label: '送出', who: '你點頭，AI 執行', cmd: '`tools/oma.sh submit <題號>`',
    go: (st) => (st.s === 'checking' && st.ok ? { s: 'submitted' } : null),
    say: () => '你看過檔案內容和 PR 說明、點頭之後，AI 執行 submit。它會先重跑一次檢查，`ACCEPTED` 才往下走。',
    why: (st) => {
      if (['idle', 'leased', 'writing'].includes(st.s)) {
        return '還沒 check 通過就送出 → 不行：submit 會先重跑檢查，送不過的證明只會增加維護者負擔。先跑 `tools/oma.sh check <題號>`，看到 `ACCEPTED` 再說。';
      }
      if (st.s === 'checking') return '檢查結果還沒出來。看到最後一行 `ACCEPTED: kernel accepted`、你也看過檔案與 PR 說明，才送。';
      if (st.s === 'submitted' || st.s === 'pending') return '已經送出了。等太久就重送，只會多一個重複的 PR、增加維護者負擔。';
      if (st.s === 'rejected') return '被退件的證明不能原封不動再送：先讀退件理由，修好、重新 check 通過再送（按「修正後重送」）。';
      return common(st);
    },
  },
  {
    id: 'pr', label: '推分支、開 PR', who: 'AI（submit 指令接著做）',
    cmd: '設了 `OMA_BATCH=0` 時 `tools/oma.sh submit` 直接做完；沒設時再執行 `tools/oma.sh send`',
    go: (st) => (st.s === 'submitted' ? { s: 'pending' } : null),
    say: () => '推到你 fork 的分支 `oma/<題號>`，在公開 repo 開 PR。從這一刻起，你的帳號名稱公開在 PR 上。',
    why: (st) => (st.s === 'pending'
      ? 'PR 已經開好了，在等待檢查與合併。'
      : ['idle', 'leased', 'writing', 'checking'].includes(st.s)
        ? 'PR 在 `tools/oma.sh submit` 之後才會開：先 check 通過、你看過、送出。'
        : common(st)),
  },
  {
    id: 'poll', label: '查進度', who: '你或 AI 查', cmd: '`https://lefttosolve.com/api/pending?handle=<你的帳號>`',
    go: (st) => (st.s === 'pending' ? { s: 'pending' } : null),
    say: () => '還在等待檢查與合併。網站公告審查延遲可能要幾天：查進度就好，不要重送。',
    why: (st) => {
      if (BEFORE_PR.has(st.s)) return '還沒有開 PR，沒有進度可以查。';
      if (st.s === 'merged') return '結果出來了：已合併並計分，到個人頁 `https://lefttosolve.com/a/<你的帳號>` 看。';
      if (st.s === 'rejected') return '結果出來了：退件。到 PR 頁面讀留言裡的退件理由。';
      return common(st);
    },
  },
  {
    id: 'accept', label: '審查通過', who: '網站自動', cmd: '個人頁 `https://lefttosolve.com/a/<你的帳號>`',
    go: (st) => (st.s === 'pending' ? { s: 'merged' } : null),
    say: () => '檢查 `ACCEPTED`，自動合併並計分。這一步不用你做任何事。',
    why: (st) => (BEFORE_PR.has(st.s)
      ? '審查是網站自動做的，要先送出、開好 PR 才會有結果。'
      : st.s === 'merged' || st.s === 'rejected' ? '這個 PR 已經有結果了。' : common(st)),
  },
  {
    id: 'reject', label: '審查退件', who: '網站自動', cmd: 'PR 頁面上的留言',
    go: (st) => (st.s === 'pending' ? { s: 'rejected' } : null),
    say: () => '檢查 `REJECTED`，PR 上會留言說明原因。它會等你處理：官方規定每次開工前先處理自己被退件的 PR。',
    why: (st) => (BEFORE_PR.has(st.s)
      ? '審查是網站自動做的，要先送出、開好 PR 才會有結果。'
      : st.s === 'merged' || st.s === 'rejected' ? '這個 PR 已經有結果了。' : common(st)),
  },
  {
    id: 'fix', label: '修正後重送', who: '你判斷，AI 修', cmd: '`tools/oma.sh check <題號>`，通過後再 `tools/oma.sh submit <題號>`',
    go: (st) => (st.s === 'rejected' ? { s: 'writing' } : null),
    say: () => '讀退件理由，能修就修。修好的證明要重新 check 通過、你再看一次，才能送出——所以狀態回到「寫證明中」。',
    why: (st) => (st.s === 'pending' || st.s === 'submitted'
      ? 'PR 還在等待檢查，沒有退件理由可以修。等太久就重送只會多一個重複的 PR；網站公告審查延遲可能要幾天。'
      : '只有被退件（`REJECTED`）時才需要修正後重送。'),
  },
  {
    id: 'release', label: '做不出來，歸還', who: '你決定，AI 執行', cmd: '`tools/oma.sh release <題號> too_hard`',
    go: (st) => (HOLDING.has(st.s) || st.s === 'rejected' ? { s: 'released' } : null),
    say: (from) => (from.s === 'rejected'
      ? '退件理由修不了：請 AI 關掉這個 PR，把題目歸還。歸還不會扣分。'
      : '做不出來就誠實歸還，不會扣分，也不會一直佔著題目。'),
    why: (st) => ({
      idle: '還沒領題，沒有東西可以歸還。',
      submitted: '已經送出了：接下來是追蹤結果。被退件而且修不了，再關掉 PR、歸還。',
      pending: '已經送出了：接下來是追蹤結果。被退件而且修不了，再關掉 PR、歸還。',
      merged: '已經合併並計分，這題結束了。',
      released: '已經歸還了。',
    })[st.s] || common(st),
  },
];
const EV = Object.fromEntries(EVENTS.map((e) => [e.id, e]));

// 轉移走的是哪一條邊（自己轉回自己的事件沒有邊）
function edgeOf(from, evId, to) {
  if (from.s === to.s) return null;
  if (evId === 'release') return from.s === 'rejected' ? 'rejected>released' : 'hold>released';
  return `${from.s}>${to.s}`;
}

// 2026-12-14 實作紀錄：mo-458116.R1.H1（更短證明）走過的事件與當時發生的事
const RECORD = [
  ['lease', 'AI 掃描出 41 個「更短證明」候選，逐一查 GitHub 後，選定沒人送過的 mo-458116.R1.H1。'],
  ['start', 'reduction 檔裡作者已經證明了 H1（`proved_H1`），main 上的證明卻重寫了一遍（5016 字元）。新證明直接引用它。'],
  ['done', '新證明 4 行、105 字元，交給本機檢查。'],
  ['pass', '`shorter 105 5016`、`ACCEPTED: kernel accepted; axioms within propext, Classical.choice, Quot.sound`（14 秒）。'],
  ['submit', '設好 `OMA_AGENT=claude-code OMA_MODEL=claude-opus-5-5 OMA_BATCH=0`，執行 `tools/oma.sh submit mo-458116.R1.H1`：重跑一次檢查 ACCEPTED。'],
  ['pr', '推到 fork 的分支 `oma/mo-458116.R1.H1`，開了 [PR 293031](https://github.com/lefttosolve2/open-math-agents/pull/293031)。'],
];
const RECORD_END = '紀錄走到這裡停住：**PR 293031 送出後等待檢查與合併**（2026-12-14 實作紀錄；製作本課時還沒有結果）。'
  + '之後的「審查通過」「審查退件」是兩種可能，你可以自己按按看。';

// ---- 狀態圖的兩種版面（寬：橫排；窄：直排）----
const LAYOUTS = {
  wide: {
    w: 760, h: 330, nw: 120, nh: 50,
    pos: { idle: [80, 74], leased: [235, 74], writing: [385, 74], checking: [535, 74], submitted: [690, 74],
      pending: [690, 192], merged: [690, 296], rejected: [385, 192], released: [80, 192] },
    hold: { x: 163, y: 22, w: 444, h: 92, lx: 172, ly: 38 },
    edges: {
      'idle>leased': [[140, 74], [175, 74]],
      'leased>writing': [[295, 74], [325, 74]],
      'writing>checking': [[445, 66], [475, 66]],
      'checking>writing': [[475, 84], [445, 84]],
      'checking>submitted': [[595, 74], [630, 74]],
      'submitted>pending': [[690, 99], [690, 167]],
      'pending>merged': [[690, 217], [690, 271]],
      'pending>rejected': [[630, 192], [445, 192]],
      'rejected>writing': [[385, 167], [385, 99]],
      'rejected>released': [[325, 192], [140, 192]],
      'hold>released': [[190, 114], [118, 167]],
    },
  },
  narrow: {
    w: 350, h: 540, nw: 136, nh: 44,
    pos: { idle: [100, 32], leased: [100, 120], writing: [100, 194], checking: [100, 268], submitted: [100, 352],
      pending: [100, 430], merged: [100, 508], rejected: [270, 430], released: [270, 194] },
    hold: { x: 22, y: 76, w: 156, h: 226, lx: 186, ly: 90, lines: ['手上有題', '（租約有效）'] },
    edges: {
      'idle>leased': [[100, 54], [100, 98]],
      'leased>writing': [[100, 142], [100, 172]],
      'writing>checking': [[88, 216], [88, 246]],
      'checking>writing': [[112, 246], [112, 216]],
      'checking>submitted': [[100, 290], [100, 330]],
      'submitted>pending': [[100, 374], [100, 408]],
      'pending>merged': [[100, 452], [100, 486]],
      'pending>rejected': [[168, 430], [202, 430]],
      'rejected>writing': [[238, 408], [170, 212]],
      'rejected>released': [[300, 408], [300, 216]],
      'hold>released': [[178, 194], [202, 194]],
    },
  },
};

const CSS = `
.lc { display: grid; gap: .7rem; }
.lc-fig { margin: 0; }
.lc-svg { display: block; width: 100%; height: auto; max-width: 760px; margin: 0 auto; }
.lc-svg.is-narrow { max-width: 380px; }
.lc-hold { fill: none; stroke: var(--ac-fg-subtle); stroke-width: 1.2; stroke-dasharray: 5 4; }
.lc-hold-label { fill: var(--ac-fg-muted); font: 13px var(--ac-font-sans); }
.lc-edge line { stroke: var(--ac-fg-subtle); stroke-width: 1.6; }
.lc-edge polygon { fill: var(--ac-fg-subtle); }
.lc-edge.is-rel line { stroke-dasharray: 5 4; }
.lc-edge.is-walked line { stroke: var(--ac-accent); stroke-width: 3; }
.lc-edge.is-walked polygon { fill: var(--ac-accent); }
.lc-edge.is-last line { stroke-width: 4.5; }
.lc-node rect { fill: var(--ac-bg-elev); stroke: var(--ac-border-strong); stroke-width: 1.5; }
.lc-node .lc-n1 { fill: var(--ac-fg); font: 600 15px var(--ac-font-sans); }
.lc-node .lc-n2 { fill: var(--ac-fg-muted); font: 13px var(--ac-font-mono); }
.lc-node.is-visited rect { fill: var(--ac-accent-soft); stroke: var(--ac-accent); }
.lc-node.is-current rect { fill: var(--ac-accent); stroke: var(--ac-accent); stroke-width: 3; }
.lc-node.is-current.is-good rect { fill: var(--ac-ok); stroke: var(--ac-ok); }
.lc-node.is-current.is-bad rect { fill: var(--ac-danger); stroke: var(--ac-danger); }
.lc-node.is-current.is-gone rect { fill: var(--ac-warn); stroke: var(--ac-warn); }
.lc-node.is-current text { fill: var(--ac-accent-fg); }
.lc-node .lc-ring { fill: none; stroke: var(--ac-accent); stroke-width: 2; opacity: 0; }
.lc-node.is-current .lc-ring { opacity: .45; }
.lc-node.is-current.is-good .lc-ring { stroke: var(--ac-ok); }
.lc-node.is-current.is-bad .lc-ring { stroke: var(--ac-danger); }
.lc-node.is-current.is-gone .lc-ring { stroke: var(--ac-warn); }
.lc-cap { margin: .3rem 0 0; font-size: .85rem; color: var(--ac-fg-muted); text-align: center; }
.lc-msg { display: grid; gap: .35rem; }
.lc-msg p { margin: 0; }
.lc-msg .ac-dl { margin: .2rem 0 0; }
.lc-rec { font-size: .92rem; border-left: 3px solid var(--ac-accent); padding-left: .55rem; }
.lc-events { display: grid; grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr)); gap: .4rem; margin: 0; padding: 0; list-style: none; }
.lc-ev { width: 100%; min-height: 40px; padding: .35rem .5rem; border-radius: var(--ac-radius-sm); font: inherit; font-size: .92rem;
  cursor: pointer; border: 1px dashed var(--ac-border-strong); background: var(--ac-bg); color: var(--ac-fg-muted); text-align: center; }
.lc-ev.is-ok { border: 2px solid var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 600; }
.lc-ev:hover { border-color: var(--ac-accent); color: var(--ac-fg); }
.lc-ev:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); border-color: var(--ac-accent); }
.lc-hint { margin: 0; font-size: .85rem; color: var(--ac-fg-muted); }
.lc-hint b { color: var(--ac-accent); }
.lc-tools { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
.lc-tools .ac-btn { min-height: 38px; }
.lc-hist { margin: 0; padding: .5rem .7rem .5rem 2rem; font-size: .88rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm);
  background: var(--ac-surface); max-height: 12rem; overflow: auto; }
.lc-hist:empty { display: none; }
.lc-hist li { margin: .1rem 0; }
.lc-hist .lc-tag { display: inline-block; font-size: .75rem; padding: 0 .35rem; margin-left: .3rem; border-radius: 999px;
  background: var(--ac-accent-soft); color: var(--ac-fg); border: 1px solid var(--ac-accent); }
.lc-hist-title { margin: 0; font-size: .88rem; font-weight: 600; }
`;


const START_MSG = '從「未領題」開始。先按「領題」，或按「看紀錄裡 mo-458116.R1.H1 走到哪」看真實的一題。';

export function mount(el, ctx) {
  const { h, svg, note, dl, inlineMd } = ctx.lib;
  ctx.css(CSS);

  const store = ctx.persist('hist', {
    default: [],
    validate: (v) => Array.isArray(v) && v.every((x) => x && EV[x.e]),
    version: 1,
  });

  // 由事件歷史重算狀態（歷史只存合法的轉移）
  function replay(list) {
    let cur = { s: 'idle' };
    const out = [];   // [{from, to, ev, edge, rec}]
    for (const item of list) {
      const ev = EV[item.e];
      const to = ev.go(cur);
      if (!to) break;
      out.push({ from: cur, to, ev, edge: edgeOf(cur, ev.id, to), rec: item.rec || null });
      cur = to;
    }
    return { st: cur, path: out };
  }

  let hist = store.get().slice();
  let { st, path } = replay(hist);
  if (path.length !== hist.length) { hist = hist.slice(0, path.length); store.set(hist); }

  const stateName = (s) => `${name(s.s)}${s.s === 'checking' && s.ok ? '（已 ACCEPTED）' : ''}`;

  // ---- 版面 ----
  const fig = h('figure', { class: 'lc-fig' });
  const caption = h('p', { class: 'lc-cap' }, '實線箭頭是一般流程，虛線是「做不出來，歸還」；虛線框裡的三個狀態都還握有租約。');
  const msg = note({ tone: 'info', html: '' });
  const hint = h('p', { class: 'lc-hint', html: '<b>粗框</b>的事件在目前狀態可以做；虛線框的也能按，會告訴你為什麼現在不行。' });
  const evButtons = EVENTS.map((ev) => h('button', {
    type: 'button', class: 'lc-ev', 'data-ev': ev.id,
    onclick: () => { stopPlay(); fire(ev.id); },
  }, ev.label));
  const evList = h('ul', { class: 'lc-events', 'aria-label': '事件' }, evButtons.map((b) => h('li', {}, b)));
  const bUndo = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '← 上一步');
  const bReset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '重來');
  const bRec = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary' }, '看紀錄裡 mo-458116.R1.H1 走到哪');
  const histTitle = h('p', { class: 'lc-hist-title' }, '走過的路');
  const histList = h('ol', { class: 'lc-hist', 'aria-label': '走過的事件' });
  // 說明框放在事件按鈕正下方：窄螢幕上按完按鈕不用往回捲就看得到結果
  el.append(h('div', { class: 'lc' }, fig, caption, hint, evList, msg,
    h('div', { class: 'lc-tools' }, bUndo, bReset, bRec), histTitle, histList));

  // ---- 狀態圖 ----
  let layout = null;
  let nodes = {};
  let edges = {};
  function build(kind) {
    layout = kind;
    const L = LAYOUTS[kind];
    const root = svg('svg', { viewBox: `0 0 ${L.w} ${L.h}`, class: `lc-svg ${kind === 'narrow' ? 'is-narrow' : ''}`, role: 'img' });
    root.append(svg('rect', { class: 'lc-hold', x: L.hold.x, y: L.hold.y, width: L.hold.w, height: L.hold.h, rx: 12 }),
      svg('text', { class: 'lc-hold-label', x: L.hold.lx, y: L.hold.ly },
        (L.hold.lines || ['手上有題（租約有效）']).map((t, i) => svg('tspan', { x: L.hold.lx, dy: i ? 17 : 0 }, t))));
    edges = {};
    for (const [id, pts] of Object.entries(L.edges)) {
      const [[x1, y1], [x2, y2]] = pts;
      const len = Math.hypot(x2 - x1, y2 - y1);
      const ux = (x2 - x1) / len;
      const uy = (y2 - y1) / len;
      const bx = x2 - ux * 10;
      const by = y2 - uy * 10;
      const g = svg('g', { class: `lc-edge ${id.endsWith('>released') ? 'is-rel' : ''}` },
        svg('line', { x1, y1, x2: bx, y2: by }),
        svg('polygon', { points: `${x2},${y2} ${bx - uy * 5},${by + ux * 5} ${bx + uy * 5},${by - ux * 5}` }));
      edges[id] = g;
      root.append(g);
    }
    nodes = {};
    for (const [id, [cx, cy]] of Object.entries(L.pos)) {
      const s = STATES[id];
      const tone = id === 'merged' ? 'is-good' : id === 'rejected' ? 'is-bad' : id === 'released' ? 'is-gone' : '';
      const t1 = svg('text', { class: 'lc-n1', x: cx, y: s.sub ? cy - 3 : cy + 5, 'text-anchor': 'middle' }, s.label);
      const t2 = s.sub ? svg('text', { class: 'lc-n2', x: cx, y: cy + 15, 'text-anchor': 'middle' }, s.sub) : null;
      const g = svg('g', { class: `lc-node ${tone}` },
        svg('rect', { class: 'lc-ring', x: cx - L.nw / 2 - 5, y: cy - L.nh / 2 - 5, width: L.nw + 10, height: L.nh + 10, rx: 13 }),
        svg('rect', { x: cx - L.nw / 2, y: cy - L.nh / 2, width: L.nw, height: L.nh, rx: 9 }), t1, t2);
      nodes[id] = { g, t2 };
      root.append(g);
    }
    fig.replaceChildren(root);
    paint();
  }

  function paint() {
    const visited = new Set(['idle', ...path.map((p) => p.to.s)]);
    const walked = new Set(path.map((p) => p.edge).filter(Boolean));
    const lastEdge = path.length ? path[path.length - 1].edge : null;
    for (const [id, n] of Object.entries(nodes)) {
      n.g.classList.toggle('is-visited', visited.has(id) && id !== st.s);
      n.g.classList.toggle('is-current', id === st.s);
    }
    if (nodes.checking?.t2) nodes.checking.t2.textContent = st.s === 'checking' ? (st.ok ? 'ACCEPTED' : '跑檢查中') : 'check';
    for (const [id, g] of Object.entries(edges)) {
      g.classList.toggle('is-walked', walked.has(id));
      g.classList.toggle('is-last', id === lastEdge);
    }
    const svgEl = fig.firstElementChild;
    if (svgEl) {
      const trail = ['未領題', ...path.filter((p) => p.from.s !== p.to.s).map((p) => STATES[p.to.s].label)].join(' → ');
      svgEl.setAttribute('aria-label', `狀態圖。目前在${stateName(st)}。走過：${trail}。`);
    }
    // 事件按鈕：目前合法的加粗框（按鈕不重建，鍵盤焦點才不會跑掉）
    evButtons.forEach((b, i) => {
      const ev = EVENTS[i];
      const ok = !!ev.go(st);
      b.classList.toggle('is-ok', ok);
      b.setAttribute('aria-label', `${ev.label}（${ok ? '現在可以做' : '現在不行，按了看原因'}）`);
    });
    histList.replaceChildren(...path.map((p) => h('li', {},
      `${p.ev.label}：${STATES[p.from.s].label}${p.from.s === p.to.s ? '（狀態不變）' : ` → ${STATES[p.to.s].label}`}`,
      p.rec ? h('span', { class: 'lc-tag' }, '紀錄') : null)));
    histTitle.hidden = !path.length;
    bUndo.disabled = !path.length;
  }

  function describe(p) {
    const { ev, from, to, rec } = p;
    const head = from.s === to.s
      ? `**${ev.label}**：仍在${name(to.s)}${to.s === 'checking' && to.ok ? '，結果是 `ACCEPTED`' : ''}`
      : `**${ev.label}**：${name(from.s)} → ${name(to.s)}`;
    return h('div', { class: 'lc-msg' },
      h('p', { html: inlineMd(head) }),
      h('p', { html: inlineMd(ev.say(from)) }),
      dl([['這一步誰做', ev.who], ['指令或網址', { html: inlineMd(ev.cmd) }]]),
      rec ? h('p', { class: 'lc-rec', html: inlineMd(`2026-12-14 實作紀錄：${rec}`) }) : null);
  }

  function fire(id, rec = null) {
    const ev = EV[id];
    const to = ev.go(st);
    if (!to) {
      msg.say(h('div', { class: 'lc-msg' },
        h('p', { html: inlineMd(`**${ev.label}**：現在不行（目前在${stateName(st)}）`) }),
        h('p', { html: inlineMd(ev.why(st)) })), 'warn');
      return;
    }
    const p = { from: st, to, ev, edge: edgeOf(st, id, to), rec };
    path.push(p);
    hist.push(rec ? { e: id, rec: true } : { e: id });
    store.set(hist);
    st = to;
    paint();
    const tone = to.s === 'merged' ? 'ok' : to.s === 'rejected' ? 'bad' : to.s === 'released' ? 'warn' : 'info';
    msg.say(describe(p), tone);
  }

  function undo() {
    if (!path.length) return;
    hist.pop();
    store.set(hist);
    ({ st, path } = replay(hist));
    // 還原紀錄導覽的說明文字
    path.forEach((p, i) => { if (hist[i].rec) p.rec = RECORD[i]?.[1] || null; });
    paint();
    msg.say(inlineMd(`回到上一步：現在在${stateName(st)}。`), 'info');
  }

  function reset() {
    hist = [];
    store.reset();
    ({ st, path } = replay(hist));
    paint();
    msg.say(inlineMd(START_MSG), 'info');
  }

  // ---- 紀錄導覽：一步一步走到「PR 待審」----
  let timer = 0;
  function stopPlay() {
    if (timer) { clearTimeout(timer); timer = 0; }
  }
  function finishRecord() {
    const last = path[path.length - 1];
    msg.say(h('div', {}, describe(last), h('p', { class: 'lc-rec', html: inlineMd(RECORD_END) })), 'info');
  }
  function playRecord() {
    stopPlay();
    reset();
    if (ctx.reducedMotion) {
      RECORD.forEach(([id, rec]) => fire(id, rec));
      finishRecord();
      return;
    }
    let i = 0;
    const step = () => {
      timer = 0;
      const [id, rec] = RECORD[i];
      fire(id, rec);
      i += 1;
      if (i < RECORD.length) timer = setTimeout(step, 900);
      else finishRecord();
    };
    step();
  }
  ctx.signal.addEventListener('abort', stopPlay);

  bUndo.addEventListener('click', () => { stopPlay(); undo(); });
  bReset.addEventListener('click', () => { stopPlay(); reset(); });
  bRec.addEventListener('click', playRecord);

  // 讀回的歷史若來自紀錄導覽，補回說明文字
  path.forEach((p, i) => { if (hist[i].rec) p.rec = RECORD[i]?.[1] || null; });

  build('wide');
  ctx.onResize(({ width }) => {
    const want = width < 600 ? 'narrow' : 'wide';
    if (want !== layout) build(want);
  });

  msg.say(inlineMd(path.length ? `接續你上次走到的地方：目前在${stateName(st)}。按「重來」從頭開始。` : START_MSG), 'info');
}
