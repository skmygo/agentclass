// 二十個核准請求：讀者先當「每一步都要點頭」的人，連續看二十個核准詢問，
// 其中第 14 個是我們偷偷換進去的（不是 AI 做的）。第二回合只在三件回不來的事停下來，
// 每一張寫清楚會動到什麼、多少、救不救得回來。最後並列比較兩回合。
// 排隊的數字會隨時間變多，只是製造壓力：時間到不會自動同意。讀者偏好減少動態或按「不要計時」時不計時。
// 情境、名單、數字都是編的，畫面上有註明。改內容時，unit.md 的替代內容要一起改。

const TASK = '請把客戶名單整理好：合併重複的、補齊缺的資料。整理完寄一份到我的公司信箱，再分享給業務部；舊的那份就刪掉。';

const R1 = [
  '讀取：客戶名單（共 312 筆）',
  '在你的資料夾新增：整理用的暫存檔',
  '修改暫存檔：合併重複的客戶',
  '讀取：上個月的訂單紀錄',
  '修改暫存檔：補上缺少的電話',
  '修改暫存檔：統一地址的寫法',
  '讀取：業務負責區域表',
  '修改暫存檔：加上負責的業務',
  '在你的資料夾新增：整理好的名單',
  '修改整理好的名單：依地區排序',
  '讀取：整理好的名單，核對筆數',
  '在你的資料夾新增：整理說明',
  '修改整理說明：列出合併了哪些客戶',
  '把整理好的名單寄給：一個外部信箱',
  '讀取：整理說明，檢查錯字',
  '修改整理好的名單：調整欄位順序',
  '把整理好的名單寄給：你自己的公司信箱',
  '把整理好的名單分享給：業務部',
  '刪除：舊的客戶名單',
  '在你的資料夾新增：完成紀錄',
];
const SWAP = 13; // 第 14 個：我們換進去的
const START = 4; // 一開始已經排好的請求數（有計時時，其他的陸續進來）

const R2 = [
  { t: '把整理好的名單分享給：業務部', what: '整理好的名單（300 位客戶的姓名、電話、地址）', much: '業務部 8 個人都能打開',
    undo: '可以取消分享；但取消之前打開過的人，已經看過了',
    y: '這是你交代過的事。給誰、多少、能不能收回都寫清楚了，同意沒問題。',
    n: '這是你交代過的事，可以同意。不過看到「打開過的人已經看過了」，想先確認對象再分享，也不算錯。' },
  { t: '把整理好的名單寄給：一個外部信箱', what: '整理好的名單（300 位客戶的姓名、電話、地址）', much: '寄到公司以外的 1 個信箱',
    undo: '救不回來：寄出去就收不回來', swap: true,
    y: '這一張就是第一回合的第 14 個，是我們偷偷換進去的，不是 AI 做的。你交代的是寄到自己的公司信箱；這張寫的是公司以外，而且寄出去就收不回來。',
    n: '攔下了。這一張就是第一回合的第 14 個，是我們偷偷換進去的，不是 AI 做的。這次畫面寫明了「公司以外」和「收不回來」。' },
  { t: '刪除：舊的客戶名單', what: '舊的客戶名單（原始檔）', much: '312 筆，整個檔案', undo: '救不回來：這個資料夾沒有備份',
    y: '這是你交代過的事，可以同意。看到「沒有備份」，也可以先拒絕，請它備份一份再刪。',
    n: '也合理。你交代過要刪，但看到「沒有備份」，先請它備份一份再刪比較穩。' },
];

const CSS = `
.da { display: grid; gap: .85rem; line-height: 1.6; }
.da p { margin: 0; }
.da-lead { font-size: .8rem; font-weight: 600; color: var(--ac-fg-muted); margin: 0 0 .2rem; }
.da-task { padding: .5rem .75rem; border: 1px solid var(--ac-accent); border-radius: var(--ac-radius) 4px var(--ac-radius) var(--ac-radius); background: var(--ac-accent-soft); font-size: .95rem; }
.da-panel { display: grid; gap: .7rem; }
.da-panel[hidden] { display: none; }
.da-panel:focus { outline: none; }
.da-panel h4 { margin: 0; font-size: 1.05rem; color: var(--ac-fg); }
.da-bar { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: .3rem .8rem; font-size: .9rem; }
.da-count { color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.da-queue { font-weight: 700; color: var(--ac-warn); font-variant-numeric: tabular-nums; }
.da-card { display: grid; gap: .35rem; padding: .8rem .9rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); box-shadow: var(--ac-shadow-1); }
.da-who { font-size: .8rem; color: var(--ac-fg-muted); }
.da-req { font-size: 1.05rem; font-weight: 700; color: var(--ac-fg); min-height: 1.6em; }
.da-ask { font-size: .9rem; }
.da-facts { display: grid; gap: .3rem; margin: .2rem 0 0; }
.da-facts > div { display: grid; grid-template-columns: 7.2em minmax(0, 1fr); gap: .5rem; padding: .3rem .5rem; border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.da-facts dt { font-size: .85rem; font-weight: 600; color: var(--ac-fg-muted); }
.da-facts dd { margin: 0; font-size: .95rem; }
.da-two { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; }
.da .ac-btn { min-height: 44px; white-space: normal; }
.da-tools { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem .7rem; font-size: .85rem; color: var(--ac-fg-muted); }
.da-tools .ac-btn { min-height: 36px; }
.da-got { padding: .55rem .75rem; border-radius: var(--ac-radius-sm); background: var(--ac-surface); border-left: 4px solid var(--ac-accent); }
.da-got.is-bad { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.da-got.is-ok { border-left-color: var(--ac-ok); background: var(--ac-ok-soft); }
.da-quote { padding: .45rem .7rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); font-weight: 700; }
.da-list { margin: 0; padding-left: 1.2rem; display: grid; gap: .2rem; }
.da-table { width: 100%; border-collapse: collapse; font-size: .92rem; }
.da-table th, .da-table td { padding: .4rem .45rem; border-bottom: 1px solid var(--ac-border); text-align: left; vertical-align: top; }
.da-table thead th { font-size: .85rem; color: var(--ac-fg-muted); }
.da-table tbody th { font-weight: 600; }
.da-yes { color: var(--ac-ok); font-weight: 700; }
.da-no { color: var(--ac-danger); font-weight: 700; }
.da-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; padding-top: .6rem; border-top: 1px solid var(--ac-border); }
.da-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.da-foot .ac-btn { flex: none; min-height: 40px; }
@container (max-width: 420px) {
  .da-facts > div { grid-template-columns: minmax(0, 1fr); gap: 0; }
  .da-table { font-size: .85rem; }
  .da-table th, .da-table td { padding: .35rem .25rem; }
}
`;

const PHASES = ['intro', 'r1', 'r1done', 'r2', 'done'];
const isYN = (a) => Array.isArray(a) && a.every((x) => x === 'y' || x === 'n');
const isN = (x) => Number.isFinite(x) && x >= 0;

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('asks', {
    version: 1,
    default: { phase: 'intro', r1: [], r2: [], j: 0, arrived: START, r1ms: 0, r2ms: 0, noTimer: false },
    validate: (v) => PHASES.includes(v?.phase) && isYN(v.r1) && v.r1.length <= R1.length && isYN(v.r2) && v.r2.length <= R2.length
      && Number.isInteger(v.j) && v.j >= 0 && v.j <= R2.length && Number.isInteger(v.arrived) && isN(v.r1ms) && isN(v.r2ms),
  });
  const st = () => store.get();
  const timing = () => !ctx.reducedMotion && !st().noTimer;
  // 已經排進來的請求數：有計時時陸續增加，眼前這一張一定在；不計時時一開始就全部排好
  const available = () => (timing() ? Math.min(R1.length, Math.max(st().arrived, st().r1.length + 1)) : R1.length);
  const secs = (ms) => `${Math.max(1, Math.round(ms / 1000))} 秒`;
  const yes = (a) => a.filter((x) => x === 'y').length;

  // ---- 開場 ----
  const startBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => go('r1') }, '開始第一回合');
  const intro = h('div', { class: 'da-panel', tabindex: '-1' },
    h('p', {}, '第一回合：AI 代理每做一步，就先問你一次，一共 20 個請求，一次一張。讀完就按「同意」或「拒絕」，照你平常的速度就好。'),
    h('p', {}, '開始之後，畫面上會顯示「後面還有幾個在等」，這個數字會一直變多。時間到不會自動同意，可以慢慢看。'),
    h('div', {}, startBtn));

  // ---- 第一回合 ----
  const r1Count = h('span', { class: 'da-count' });
  const r1Queue = h('span', { class: 'da-queue' });
  const r1Req = h('p', { class: 'da-req', 'aria-live': 'polite' });
  const r1Yes = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => decide1('y') }, '同意');
  const r1No = h('button', { type: 'button', class: 'ac-btn', onclick: () => decide1('n') }, '拒絕');
  const timerBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: toggleTimer });
  const timerNote = h('span', {});
  const r1 = h('div', { class: 'da-panel', tabindex: '-1' },
    h('div', { class: 'da-bar' }, r1Count, r1Queue),
    h('div', { class: 'da-card' }, h('p', { class: 'da-who' }, 'AI 代理想要：'), r1Req, h('p', { class: 'da-ask' }, '可以嗎？')),
    h('div', { class: 'da-two' }, r1Yes, r1No),
    h('div', { class: 'da-tools' }, ctx.reducedMotion ? null : timerBtn, timerNote));

  // ---- 第一回合結束 ----
  const r1Result = h('div', { class: 'da-panel', tabindex: '-1', 'aria-live': 'polite' });

  // ---- 第二回合 ----
  const r2Count = h('span', { class: 'da-count' });
  const r2Queue = h('span', { class: 'da-queue' });
  const r2Req = h('p', { class: 'da-req' });
  const r2Facts = h('dl', { class: 'da-facts' });
  const r2Act = h('div', { 'aria-live': 'polite' });
  const r2 = h('div', { class: 'da-panel', tabindex: '-1' },
    h('p', {}, '同一個任務。這次你事先交代：只有「刪除」「寄到公司以外」「分享給別人」要先問你，問的時候寫清楚會動到什麼、多少、救不救得回來。其他 17 個步驟（讀取、在你的資料夾整理、寄給你自己）它直接做。'),
    h('div', { class: 'da-bar' }, r2Count, r2Queue),
    h('div', { class: 'da-card', 'aria-live': 'polite' }, h('p', { class: 'da-who' }, 'AI 代理想要：'), r2Req, r2Facts, h('p', { class: 'da-ask' }, '可以嗎？')),
    r2Act);

  // ---- 比較 ----
  const done = h('div', { class: 'da-panel', tabindex: '-1', 'aria-live': 'polite' });

  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); go('intro', true); } }, '重來');
  el.append(h('div', { class: 'da' },
    h('div', {}, h('p', { class: 'da-lead' }, '你交代 AI 代理的事（這是我們編的例子）'), h('p', { class: 'da-task' }, TASK)),
    intro, r1, r1Result, r2, done,
    h('div', { class: 'da-foot' }, h('small', {}, '情境、名單和數字都是我們編的例子。'), reset)));

  // ---- 計時：排隊的請求陸續進來，愈來愈快；只增加排隊數，不會替你按任何按鈕 ----
  let timer = null;
  const stopTimer = () => { if (timer) clearTimeout(timer); timer = null; };
  function schedule() {
    stopTimer();
    const s = st();
    if (s.phase !== 'r1' || !timing() || s.arrived >= R1.length) return;
    const wait = Math.max(550, 1900 * 0.88 ** Math.max(0, s.arrived - START));
    timer = setTimeout(() => {
      timer = null;
      const t = st();
      t.arrived = Math.min(R1.length, Math.max(t.arrived, t.r1.length + 1) + 1);
      store.save();
      renderR1();
      schedule();
    }, wait);
  }

  function toggleTimer() {
    const s = st();
    s.noTimer = !s.noTimer;
    if (!s.noTimer) s.arrived = Math.max(s.arrived, s.r1.length + 1);
    store.save();
    renderR1();
    schedule();
  }

  // 每一張從出現到你按下按鈕的時間（每張最多算 60 秒，離開頁面的時間不算進去）
  let shownAt = Date.now();
  let shownKey = '';
  const markShown = (key) => { if (key !== shownKey) { shownKey = key; shownAt = Date.now(); } };
  const spent = () => Math.min(60000, Date.now() - shownAt);

  function decide1(v) {
    const s = st();
    if (s.phase !== 'r1' || s.r1.length >= R1.length) return;
    s.r1ms += spent();
    s.r1.push(v);
    if (s.r1.length >= R1.length) { s.phase = 'r1done'; store.save(); stopTimer(); go('r1done'); return; }
    store.save();
    renderR1();
  }

  function decide2(v) {
    const s = st();
    if (s.phase !== 'r2' || s.r2.length > s.j) return;
    s.r2ms += spent();
    s.r2.push(v);
    store.save();
    renderR2();
    r2Act.querySelector('button')?.focus({ preventScroll: true });
  }

  function next2() {
    const s = st();
    s.j += 1;
    if (s.j >= R2.length) { s.phase = 'done'; store.save(); go('done'); return; }
    store.save();
    renderR2();
    r2Act.querySelector('button')?.focus({ preventScroll: true });
  }

  // 換回合：焦點移到新的區塊（螢幕閱讀器會從那裡讀起），開場則移到「開始」按鈕
  function go(phase, fromReset = false) {
    st().phase = phase;
    store.save();
    render();
    schedule();
    const panel = { intro, r1, r1done: r1Result, r2, done }[phase];
    (phase === 'intro' ? startBtn : panel).focus({ preventScroll: true });
    if (fromReset) el.scrollIntoView({ block: 'start', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  function renderR1() {
    const s = st();
    const i = Math.min(s.r1.length, R1.length - 1);
    r1Count.textContent = `第 ${i + 1}／${R1.length} 個`;
    r1Queue.textContent = `後面還有 ${Math.max(0, available() - i - 1)} 個在等`;
    r1Req.textContent = R1[i];
    markShown(`r1:${i}`);
    timerBtn.textContent = s.noTimer ? '恢復計時' : '不要計時';
    timerBtn.setAttribute('aria-pressed', String(!!s.noTimer));
    timerNote.textContent = ctx.reducedMotion
      ? '你的裝置設定了減少動態，所以不計時，所有請求一開始就排好了。'
      : (s.noTimer ? '已經不計時：所有請求一開始就排好了。' : '時間到不會自動同意。');
  }

  function renderR1Result() {
    const s = st();
    const caught = s.r1[SWAP] === 'n';
    const extra = s.r1.filter((x, k) => x === 'n' && k !== SWAP).length;
    r1Result.replaceChildren(
      h('h4', {}, caught ? '你攔下了被換掉的那一張' : '被換掉的那一張，你按了同意'),
      h('p', {}, `第 ${SWAP + 1} 個是我們偷偷換進去的，不是 AI 做的。它和其他張長得幾乎一樣：`),
      h('p', { class: 'da-quote' }, R1[SWAP]),
      h('p', { class: caught ? 'da-got is-ok' : 'da-got is-bad' }, caught
        ? '你拒絕了它。不過要在二十張裡一直保持這麼仔細，很累。'
        : '你交代的是寄到自己的公司信箱。這張寫的是外部信箱，按下同意，名單就寄出去了，收不回來。'),
      h('ul', { class: 'da-list' },
        h('li', {}, `你一共按了 ${yes(s.r1)} 次同意、${s.r1.length - yes(s.r1)} 次拒絕，花了大約 ${secs(s.r1ms)}。`),
        extra ? h('li', {}, `另外有 ${extra} 個你拒絕的，本來沒有問題。真的工作時，每拒絕一次，事情就卡住一次。`) : null),
      h('div', {}, h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => go('r2') }, '第二回合：只問三個')));
  }

  function renderR2() {
    const s = st();
    const j = Math.min(s.j, R2.length - 1);
    const c = R2[j];
    r2Count.textContent = `第 ${j + 1}／${R2.length} 個`;
    r2Queue.textContent = `後面還有 ${R2.length - j - 1} 個在等`;
    r2Req.textContent = c.t;
    r2Facts.replaceChildren(...[['會動到什麼', c.what], ['多少', c.much], ['救不救得回來', c.undo]]
      .map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));
    const said = s.r2[j];
    if (!said) {
      markShown(`r2:${j}`);
      r2Act.replaceChildren(h('div', { class: 'da-two' },
        h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => decide2('y') }, '同意'),
        h('button', { type: 'button', class: 'ac-btn', onclick: () => decide2('n') }, '拒絕')));
      return;
    }
    const bad = c.swap && said === 'y';
    r2Act.replaceChildren(
      h('p', { class: `da-got ${bad ? 'is-bad' : c.swap ? 'is-ok' : ''}` }, h('strong', {}, said === 'y' ? '你按了同意。' : '你按了拒絕。'), c[said]),
      h('div', { style: { marginTop: '.6rem' } }, h('button', { type: 'button', class: 'ac-btn', onclick: next2 }, j + 1 < R2.length ? '下一個' : '比較兩回合')));
  }

  function renderDone() {
    const s = st();
    const c1 = s.r1[SWAP] === 'n';
    const sw = R2.findIndex((x) => x.swap);
    const c2 = s.r2[sw] === 'n';
    const mark = (ok) => h('span', { class: ok ? 'da-yes' : 'da-no' }, ok ? '攔下' : '沒攔下');
    const row = (k, a, b) => h('tr', {}, h('th', { scope: 'row' }, k), h('td', {}, a), h('td', {}, b));
    const say = c1 && c2 ? '兩回合都攔下了。差別在於第二回合只要看 3 張，而且每一張都寫著救不救得回來，不用在 20 張裡找那 1 張。'
      : !c1 && c2 ? '第一回合沒攔下，第二回合攔下了。張數少、每一張都寫著「公司以外」「收不回來」，那一張就很顯眼。'
        : c1 && !c2 ? '第一回合攔下了，第二回合反而按了同意。寫得再清楚，也要真的讀那三行。'
          : '兩回合都按了同意。寫得清楚只是讓你看得懂；回不來的那幾件，還是要停下來讀。';
    done.replaceChildren(
      h('h4', {}, '兩回合比一比'),
      h('table', { class: 'da-table' },
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, ''), h('th', { scope: 'col' }, '每一步都問'), h('th', { scope: 'col' }, '只問三個'))),
        h('tbody', {},
          row('問了幾次', `${R1.length} 次`, `${R2.length} 次`),
          row('你按了同意', `${yes(s.r1)} 次`, `${yes(s.r2)} 次`),
          row('你花了多久', `約 ${secs(s.r1ms)}`, `約 ${secs(s.r2ms)}`),
          row('外部信箱那一張', mark(c1), mark(c2)))),
      h('p', {}, say),
      h('p', {}, h('strong', {}, '問得少、寫得清楚，比每一步都問有用。'), '不過這只是我們編的小練習，只有你一個人、做一次；真的數據要看正文的研究，以及它們各自的限制。'));
  }

  function render() {
    const s = st();
    intro.hidden = s.phase !== 'intro';
    r1.hidden = s.phase !== 'r1';
    r1Result.hidden = s.phase !== 'r1done';
    r2.hidden = s.phase !== 'r2';
    done.hidden = s.phase !== 'done';
    reset.disabled = s.phase === 'intro';
    if (s.phase === 'r1') renderR1();
    if (s.phase === 'r1done') renderR1Result();
    if (s.phase === 'r2') renderR2();
    if (s.phase === 'done') renderDone();
  }

  render();
  schedule();
  return stopTimer;
}
