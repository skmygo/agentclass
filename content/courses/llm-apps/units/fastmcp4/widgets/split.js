// 05 節：把伺服器多開幾份（副本），由讀者決定每一發請求落到哪一台，看哪一種協定撐得住。
// 規則與數字只取自本單元前文：02 節表格（舊協定 6 發、新協定 3 發；舊協定握手後伺服器發 session id、之後每發都帶，
// 「只能回到發 session 的那台」；新協定沒有 session id、「任何一台」都能處理）、開頭互動（呼叫一次 add(1, 2)、副本 1–3 台）。
// 「有一發卡住，後面的就不發」是為了看清楚而做的簡化；互動裡有一句話寫明這是簡化的示意，不是實測。
// 請求的說明用白話，括號裡附上 02 節表格裡的名字，讓讀者對得上表格；不放新的名詞、參數。
// 兩題小題的選項每次載入都打亂，同一題選項字數相近；第一次答錯只給提示，第二次答錯或答對才亮出全部解說。
// 畫面上的結論、提示、回饋都從目前的狀態算出來；「試過」與「剛才」只在讀者動了控制項、狀態真的改變時才記。
// 兩種協定都親手調出「3 台、輪流」（答案揭曉），或在 ③ 作答過（對錯就透露答案），① 的猜測就鎖住；按「重來」才解開。
// 揭曉那一下，剛動的控制項正下方多一句對照，手機上不必往上捲回 ①。

const LETTERS = ['A', 'B', 'C'];

const REQS = {
  legacy: [
    { t: '握手，伺服器發 session id', n: 'initialize', issue: true },
    { t: '帶著 session id', n: 'initialized' },
    { t: '帶著 session id', n: 'GET 長連線' },
    { t: '帶著 session id，呼叫 add(1, 2)', n: 'tools/call', call: true },
    { t: '帶著 session id', n: 'tools/list' },
    { t: '帶著 session id，結束', n: 'DELETE' },
  ],
  modern: [
    { t: '不帶 session id，請求自帶一切', n: 'server/discover' },
    { t: '不帶 session id，呼叫 add(1, 2)', n: 'tools/call', call: true },
    { t: '不帶 session id', n: 'tools/list' },
  ],
};

const GUESS = [
  { id: 'legacy', t: '只有舊協定拿得到' },
  { id: 'modern', t: '只有新協定拿得到' },
  { id: 'both', t: '兩種都拿得到' },
  { id: 'none', t: '兩種都拿不到' },
];

const QUIZ = [
  {
    id: 'pick',
    q: '你要開三台副本，而且沒辦法安排同一位客人的每一發都回到同一台。該選哪一種協定？',
    hint: '把上面調成 3 台、按「輪流落到每一台」，舊協定和新協定各看一次結果那一行（add(1, 2)：…）。',
    options: [
      { k: 'a', t: '新協定：每一發都不帶 session id，落到哪台都能處理', ok: true,
        why: '把上面調成新協定、3 台，按「輪流落到每一台」：結果是「add(1, 2)：拿到 3」。請求裡沒有 session id，哪一台都不必「認得」它。' },
      { k: 'b', t: '新協定：但還是要安排每一發都回到同一台才行',
        why: '把上面調成新協定、3 台，按「輪流落到每一台」：3 發落在副本 A、副本 B、副本 C，每一列都是「處理了」。新協定不必回到同一台。' },
      { k: 'c', t: '舊協定：握手那台發了 session id，之後落到哪台都認得',
        why: '把上面調成舊協定、3 台，按「輪流落到每一台」：第 2 發那一列是「✗ 卡住：副本 B 沒發過這把 session id，不認得它。」session id 只有發它的那台認得。' },
      { k: 'd', t: '兩種都行：副本都開著，每一發落到哪台都拿得到 3',
        why: '把上面調成舊協定、3 台，按「輪流落到每一台」：結果是「add(1, 2)：沒拿到結果」。舊協定換了台就卡住。' },
    ],
  },
  {
    id: 'accept',
    q: '你請 AI 把伺服器開成三台副本。要看到什麼，才算證明請求落到哪一台都沒問題？',
    hint: '把上面調成舊協定、3 台，按「全部落在 A」，看結果那一行；再想想這一次有沒有換過台。',
    options: [
      { k: 'a', t: '連續呼叫好幾次，三台都處理過，每次結果都對', ok: true,
        why: '要看到請求真的落到不同台，而且每次都拿到對的結果，才證明換台也接得住。把上面調成新協定、3 台、按「輪流落到每一台」，三台副本都寫著「處理了第…發」，結果也是「add(1, 2)：拿到 3」，這就是要看到的樣子。' },
      { k: 'b', t: '呼叫一次 add 拿到 3，代表三台都能正常處理',
        why: '把上面調成舊協定、3 台，按「全部落在 A」：6 發都在副本 A，結果也是「add(1, 2)：拿到 3」。一次成功，看不出請求有沒有換過台。' },
      { k: 'c', t: '確認三台副本都已經啟動，而且都在等待請求',
        why: '開起來不代表換台也接得住：把上面調成舊協定、3 台、按「輪流落到每一台」，三台都開著，還是卡在第 2 發。' },
    ],
  },
];

const CSS = `
.sp { display: grid; gap: .8rem; color: var(--ac-fg); }
.sp p { margin: 0; line-height: 1.7; }
.sp-box { display: grid; gap: .6rem; padding: .75rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius);
  background: var(--ac-bg-elev, var(--ac-surface)); min-width: 0; }
.sp-h { font-weight: 700; }
.sp .ac-choice__btn { min-height: 44px; min-width: 44px; }
.sp-guess { display: flex; flex-wrap: wrap; gap: .4rem; }
.sp-chip { min-height: 44px; padding: .35rem .8rem; border: 1px solid var(--ac-border); border-radius: 999px;
  background: var(--ac-surface); color: var(--ac-fg); font: inherit; font-size: .92rem; cursor: pointer; }
.sp-chip[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); font-weight: 700; }
.sp-chip:focus-visible, .sp-opt:focus-visible, .sp-quick:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.sp-ctl { display: grid; gap: .6rem; }
.sp-item { display: grid; gap: .3rem; min-width: 0; }
.sp-line { font-size: .88rem; line-height: 1.6; padding-left: .5rem; border-left: 3px solid var(--ac-border); }
.sp-line[data-tone="ok"] { border-left-color: var(--ac-ok); }
.sp-line[data-tone="bad"] { border-left-color: var(--ac-danger); }
.sp-line[data-tone="warn"] { border-left-color: var(--ac-warn); }
.sp-ctl-item { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem; }
.sp-lab { font-size: .9rem; color: var(--ac-fg-muted); }
.sp-quicks { display: flex; flex-wrap: wrap; gap: .4rem; }
.sp-quick, .sp .ac-btn { min-height: 44px; }
.sp-rows { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.sp-row { display: grid; grid-template-columns: 1fr auto; gap: .35rem .6rem; align-items: center; padding: .5rem .6rem;
  border: 1px solid var(--ac-border); border-left-width: 4px; border-radius: var(--ac-radius-sm); background: var(--ac-surface); min-width: 0; }
.sp-row[data-tone="ok"] { border-left-color: var(--ac-ok); }
.sp-row[data-tone="bad"] { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.sp-row[data-tone="skip"] { border-left-color: var(--ac-border); }
.sp-row[data-tone="skip"] .sp-rt { color: var(--ac-fg-muted); }
.sp-rt { min-width: 0; }
.sp-rn { font-size: .8rem; color: var(--ac-fg-muted); white-space: nowrap; }
@container (max-width: 32rem) { .sp-row { grid-template-columns: 1fr; } }
.sp-rs { grid-column: 1 / -1; font-size: .88rem; line-height: 1.6; }
.sp-row[data-tone="skip"] .sp-rs { color: var(--ac-fg-muted); }
.sp-pick { display: flex; align-items: center; gap: .35rem; }
.sp-srv { display: grid; gap: .4rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr)); }
.sp-s { padding: .45rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface);
  font-size: .88rem; line-height: 1.6; }
.sp-s b { display: block; }
.sp-s.has-sid { border-color: var(--ac-accent); }
.sp-res { display: flex; flex-wrap: wrap; gap: .3rem 1rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.sp-msg { padding: .55rem .7rem; border-radius: var(--ac-radius-sm); border: 1px solid var(--ac-border); line-height: 1.7; }
.sp-msg[data-tone="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.sp-msg[data-tone="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.sp-msg[data-tone="warn"] { border-color: var(--ac-warn); background: var(--ac-warn-soft, var(--ac-surface)); }
.sp-note { font-size: .85rem; color: var(--ac-fg-muted); }
.sp-opts { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.sp-opt { display: grid; grid-template-columns: 1.3rem 1fr; gap: .4rem; width: 100%; min-height: 44px; padding: .5rem .7rem;
  text-align: left; font: inherit; line-height: 1.6; color: var(--ac-fg); border: 1px solid var(--ac-border);
  border-radius: var(--ac-radius-sm); background: var(--ac-surface); cursor: pointer; }
.sp-opt[aria-disabled="true"] { cursor: default; }
.sp-opt.is-right { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.sp-opt.is-wrong { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.sp-why { display: block; margin-top: .2rem; font-size: .9rem; }
.sp-foot { display: flex; justify-content: flex-end; }
.sp-cmp { font-weight: 700; border-left-color: var(--ac-accent); }
.sp-cmp[hidden] { display: none; }
.sp-chip[aria-disabled="true"] { cursor: default; opacity: .75; }
.sp-chip[aria-disabled="true"][aria-pressed="true"] { opacity: 1; }
`;

function shuffle(a) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

const okArr = (a, len) => Array.isArray(a) && a.length === len && a.every((x) => Number.isInteger(x) && x >= 0 && x <= 2);

// 照目前的分法跑一次：每一發落到哪台、處理了沒有、卡在哪
function simulate(proto, n, land) {
  const reqs = REQS[proto];
  let owner = null; // 發 session id 的那台
  let stuck = -1;
  const rows = reqs.map((r, i) => {
    const at = Math.min(land[i], n - 1);
    if (stuck >= 0) return { r, at, tone: 'skip', text: '前面卡住了，這一發沒有發出去。' };
    if (proto === 'modern') {
      return { r, at, tone: 'ok', text: `副本 ${LETTERS[at]} 處理了。${r.call ? '拿到 3。' : ''}` };
    }
    if (r.issue) {
      owner = at;
      return { r, at, tone: 'ok', text: `副本 ${LETTERS[at]} 處理了，session id 是副本 ${LETTERS[at]} 發的。` };
    }
    if (at !== owner) {
      stuck = i;
      return { r, at, tone: 'bad',
        text: `卡住：副本 ${LETTERS[at]} 沒發過這把 session id，不認得它。` };
    }
    return { r, at, tone: 'ok', text: `副本 ${LETTERS[at]} 處理了（它認得這把 session id）。${r.call ? '拿到 3。' : ''}` };
  });
  const callIdx = reqs.findIndex((r) => r.call);
  const gotResult = rows[callIdx].tone === 'ok';
  const used = new Set(rows.filter((x) => x.tone !== 'skip').map((x) => x.at));
  return { rows, owner, stuck, gotResult, used };
}

// 整趟的結果，一句話（結論行與「剛才」都用它）
function outcome(proto, sim) {
  const total = sim.rows.length;
  if (sim.stuck < 0) return `${total} 發都通，add 拿到 3`;
  return `卡在第 ${sim.stuck + 1} 發（副本 ${LETTERS[sim.rows[sim.stuck].at]}），add ${sim.gotResult ? '已經拿到 3，但整趟沒走完' : '沒拿到結果'}`;
}
const toneOf = (sim) => (sim.stuck < 0 ? 'ok' : 'bad');
const rrLand = (len, n) => Array.from({ length: len }, (_, i) => i % n);
const isRR3 = (land) => land.every((x, i) => x === i % 3);

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  const store = ctx.persist('split', {
    default: { proto: 'legacy', n: 1, land: { legacy: [0, 0, 0, 0, 0, 0], modern: [0, 0, 0] },
      guess: null, tried: { legacy: false, modern: false }, picks: {} },
    validate: (v) => v && (v.proto === 'legacy' || v.proto === 'modern') && [1, 2, 3].includes(v.n)
      && v.land && okArr(v.land.legacy, 6) && okArr(v.land.modern, 3) && v.picks && typeof v.picks === 'object'
      && v.tried && typeof v.tried === 'object'
      && (v.guess === null || GUESS.some((g) => g.id === v.guess)),
    version: 3, // 舊存檔可能留著揭曉後才改的猜測，作廢一次
  });
  let st = store.get();
  const save = () => store.set(st);
  const orders = Object.fromEntries(QUIZ.map((qz) => [qz.id, shuffle(qz.options)]));

  el.append(h('style', {}, CSS));

  // 讀者每動一次控制項都經過 act()：狀態真的改變了才記「試過」與「剛才」；一載入、按已選著的那一邊都不算。
  let last = null; // { key, same } 或 { key, before, reveal }
  const snap = () => JSON.stringify({ proto: st.proto, n: st.n, land: st.land });
  // 答案揭曉：兩種協定都親手調出過「3 台、輪流」
  const triedBoth = () => !!(st.tried && st.tried.legacy && st.tried.modern);
  // 在 ③ 選過任何一個選項
  const quizSeen = () => Object.values(st.picks || {}).some((a) => Array.isArray(a) && a.length > 0);
  const locked = () => triedBoth() || quizSeen();
  const act = (key, mutate, { rebuild = false } = {}) => {
    const before = snap();
    const prev = outcome(st.proto, simulate(st.proto, st.n, st.land[st.proto]));
    const wasBoth = triedBoth();
    mutate();
    if (snap() === before) { last = { key, same: true }; render(); return; }
    last = { key, before: prev };
    if (st.n === 3 && isRR3(st.land[st.proto])) st.tried[st.proto] = true;
    if (!wasBoth && triedBoth()) last.reveal = true;
    save();
    // 揭曉時 ① 的文字變長，會把剛按的控制項往下推；重畫後捲回原位置，手機上對照句才會出現在手指旁邊
    const anchor = last.reveal && el.contains(document.activeElement) ? document.activeElement : null;
    const top0 = anchor ? anchor.getBoundingClientRect().top : 0;
    if (rebuild) buildRows();
    render();
    if (anchor && anchor.isConnected) {
      const dy = anchor.getBoundingClientRect().top - top0;
      if (Math.abs(dy) > 1) window.scrollBy(0, dy);
    }
  };

  // ① 先猜
  const guessBtns = GUESS.map((g) => h('button', {
    type: 'button', class: 'sp-chip', 'data-id': g.id,
    onclick: () => {
      if (locked()) { render(); return; } // 揭曉後（或在 ③ 作答過）不能改猜
      st.guess = g.id; save(); render();
    },
  }, g.t));
  const guessMsg = h('p', { class: 'sp-note', 'aria-live': 'polite' });
  const guessBox = h('div', { class: 'sp-box' },
    h('p', { class: 'sp-h' }, '① 先猜：開三台副本，每一發輪流落到 A、B、C。呼叫一次 add(1, 2)，哪一種協定拿得到 3？'),
    h('div', { class: 'sp-guess', role: 'group', 'aria-label': '你的猜測' }, guessBtns),
    guessMsg);

  // ② 分請求
  const protoPick = choiceGroup([{ id: 'legacy', label: '舊協定' }, { id: 'modern', label: '新協定' }], {
    label: '協定', variant: 'seg', value: st.proto,
    onChange: (id) => { if (!id) return; act('proto', () => { st.proto = id; }, { rebuild: true }); },
  });
  const nPick = choiceGroup([{ id: '1', label: '1 台' }, { id: '2', label: '2 台' }, { id: '3', label: '3 台' }], {
    label: '副本數', variant: 'seg', value: String(st.n),
    onChange: (id) => {
      if (!id) return;
      act('n', () => {
        st.n = Number(id);
        for (const p of ['legacy', 'modern']) st.land[p] = st.land[p].map((x) => Math.min(x, st.n - 1));
      }, { rebuild: true });
    },
  });
  const setAll = (key, fn) => act(key, () => { st.land[st.proto] = st.land[st.proto].map((_, i) => fn(i)); }, { rebuild: true });

  // 每個控制項正下方一行跟著變的結論
  const lines = {};
  const lineEl = (key) => (lines[key] = h('p', { class: 'sp-line', 'aria-live': 'polite', 'data-line': key }));
  // 揭曉那一下才出現的對照句（沒有內容就藏起來）
  const cmps = {};
  const cmpEl = (key) => (cmps[key] = h('p', { class: 'sp-line sp-cmp', 'aria-live': 'polite', 'data-cmp': key, hidden: true }));
  const quicks = h('div', { class: 'sp-item' },
    h('div', { class: 'sp-quicks' },
      h('button', { type: 'button', class: 'ac-btn ac-btn--sm sp-quick', onclick: () => setAll('quick', () => 0) }, '全部落在 A'),
      h('button', { type: 'button', class: 'ac-btn ac-btn--sm sp-quick', onclick: () => setAll('quick', (i) => i % st.n) }, '輪流落到每一台'),
      h('button', { type: 'button', class: 'ac-btn ac-btn--sm sp-quick', onclick: () => setAll('random', () => Math.floor(Math.random() * st.n)) }, '隨機分一次')),
    lineEl('quick'), cmpEl('quick'));
  const rowsEl = h('ol', { class: 'sp-rows', 'aria-label': '每一發請求落到哪一台' });
  const res = h('div', { class: 'sp-res' });
  const srvEl = h('div', { class: 'sp-srv', 'aria-label': '每台副本處理了哪幾發' });
  const msg = h('p', { class: 'sp-msg', 'aria-live': 'polite' });
  const workBox = h('div', { class: 'sp-box' },
    h('p', { class: 'sp-h' }, '② 動手分：選協定和副本數，再決定每一發落到哪一台'),
    h('div', { class: 'sp-ctl' },
      h('div', { class: 'sp-item' },
        h('div', { class: 'sp-ctl-item' }, h('span', { class: 'sp-lab' }, '協定'), protoPick.el), lineEl('proto'), cmpEl('proto')),
      h('div', { class: 'sp-item' },
        h('div', { class: 'sp-ctl-item' }, h('span', { class: 'sp-lab' }, '副本數'), nPick.el), lineEl('n'), cmpEl('n'))),
    quicks, rowsEl, res, msg, srvEl,
    h('p', { class: 'sp-note' }, '這是簡化的示意，不是實測：請求數，和「舊協定只能回到發 session 的那台、新協定落到哪台都行」，取自 02 節的表格；「有一發卡住，後面的就不發」是為了看清楚而做的簡化。'));

  // ③ 兩題小題
  const quizBox = h('div', { class: 'sp-box' });

  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    store.reset(); st = store.get(); last = null;
    protoPick.set(st.proto); nPick.set(String(st.n));
    buildRows(); render();
  } }, '重來');

  el.append(h('div', { class: 'sp' }, guessBox, workBox, quizBox, h('div', { class: 'sp-foot' }, reset)));

  // 每一發一列，列上有「落到哪一台」的按鈕組；協定、副本數或整批分法變了才重建
  let rowEls = [];
  function buildRows() {
    Object.keys(cmps).filter((k) => k.startsWith('row')).forEach((k) => delete cmps[k]);
    const reqs = REQS[st.proto];
    const items = LETTERS.slice(0, st.n).map((L, i) => ({ id: String(i), label: L }));
    rowEls = reqs.map((r, i) => {
      const pick = choiceGroup(items, {
        label: `第 ${i + 1} 發落到哪一台`, variant: 'seg', value: String(st.land[st.proto][i]),
        onChange: (id) => { if (id == null) return; act(`row${i}`, () => { st.land[st.proto][i] = Number(id); }); },
      });
      const status = h('p', { class: 'sp-rs', 'aria-live': 'polite' });
      const cmp = h('p', { class: 'sp-rs sp-cmp', 'aria-live': 'polite', hidden: true });
      cmps[`row${i}`] = cmp;
      const li = h('li', { class: 'sp-row' },
        h('div', { class: 'sp-rt' },
          h('span', {}, `第 ${i + 1} 發：${r.t}`), ' ',
          h('span', { class: 'sp-rn' }, `（${r.n}）`)),
        h('div', { class: 'sp-pick' }, h('span', { class: 'sp-lab', 'aria-hidden': 'true' }, '落到'), pick.el),
        status, cmp);
      return { li, status };
    });
    rowsEl.replaceChildren(...rowEls.map((x) => x.li));
  }

  function renderQuiz() {
    const items = QUIZ.map((qz, qi) => {
      const picks = Array.isArray(st.picks[qz.id]) ? st.picks[qz.id] : [];
      const solved = picks.some((k) => qz.options.find((o) => o.k === k)?.ok);
      const wrong = picks.filter((k) => !qz.options.find((o) => o.k === k)?.ok).length;
      const revealed = solved || wrong >= 2;
      const opts = orders[qz.id].map((o) => {
        const picked = picks.includes(o.k);
        const cls = revealed ? (o.ok ? ' is-right' : (picked ? ' is-wrong' : '')) : (picked ? ' is-wrong' : '');
        const mark = revealed ? (o.ok ? '✓' : (picked ? '✗' : '・')) : (picked ? '✗' : '○');
        let sr = null;
        if (revealed) sr = o.ok ? '正確：' : (picked ? '你選過，不對：' : '不是這個：');
        else if (picked) sr = '你選過，不對：';
        return h('li', {}, h('button', {
          type: 'button', class: `sp-opt${cls}`, 'aria-disabled': revealed || picked ? 'true' : null,
          'data-k': `${qz.id}-${o.k}`,
          onclick: () => {
            if (revealed || picked) return;
            st.picks[qz.id] = [...picks, o.k];
            save();
            render(); // 在 ③ 作答過，① 的猜測要跟著鎖住
            quizBox.querySelector(`[data-k="${qz.id}-${o.k}"]`)?.focus();
          },
        },
        h('span', { 'aria-hidden': 'true' }, mark),
        h('span', {},
          sr ? h('span', { class: 'ac-sr-only' }, sr) : null,
          o.t,
          revealed ? h('span', { class: 'sp-why' }, o.why) : null)));
      });
      let foot = null;
      if (!revealed && wrong === 1) foot = h('p', { class: 'sp-note', 'aria-live': 'polite' }, `還不對。提示：${qz.hint}再選一個。`);
      else if (revealed && !solved) foot = h('p', { class: 'sp-note', 'aria-live': 'polite' }, '兩次都不對，答案是標 ✓ 的那一個；每個選項下面寫了原因。');
      return h('div', { style: { display: 'grid', gap: '.4rem' } },
        h('p', {}, `${qi + 1}. ${qz.q}`),
        h('ul', { class: 'sp-opts' }, opts),
        foot);
    });
    quizBox.replaceChildren(h('p', { class: 'sp-h' }, '③ 分完之後，回答兩個問題'), ...items);
  }

  function render() {
    const { proto, n } = st;
    const land = st.land[proto];
    const sim = simulate(proto, n, land);
    const total = sim.rows.length;
    const out = outcome(proto, sim);
    const tone = toneOf(sim);

    // 「剛才」：只標在讀者剛動過的那一格下面
    const suffix = (key) => {
      if (!last || last.key !== key) return '';
      if (last.same) return key === 'random' ? '（隨機分到的跟原本一模一樣，可以再按一次）' : '（本來就是這樣，沒有改變）';
      return last.before !== out ? `（剛才：${last.before}）` : '（結果跟剛才一樣）';
    };

    // 每一列
    sim.rows.forEach((x, i) => {
      rowEls[i].li.dataset.tone = x.tone;
      let t = `${x.tone === 'ok' ? '✓ ' : (x.tone === 'bad' ? '✗ ' : '… ')}${x.text}`;
      if (last && last.key === `row${i}`) t += ` 整趟：${out}${suffix(`row${i}`)}`;
      rowEls[i].status.textContent = t;
    });

    // 控制項下面的結論行
    const landTxt = land.map((x) => LETTERS[x]).join('、');
    const lineTxt = {
      proto: proto === 'legacy' ? '舊協定：6 發，握手後每一發都帶 session id' : '新協定：3 發，每一發都不帶 session id',
      n: n === 1 ? '1 台：每一發都只能落在 A' : `${n} 台：每一發可以落到 ${LETTERS.slice(0, n).join('、')}`,
      quick: `現在第 1～${total} 發依序落在 ${landTxt}`,
    };
    Object.entries(lines).forEach(([k, node]) => {
      const key = k === 'quick' && last && last.key === 'random' ? 'random' : k;
      node.textContent = `${lineTxt[k]} → ${out}${suffix(key)}`;
      node.dataset.tone = tone;
    });

    // 結果
    const done = sim.rows.filter((x) => x.tone === 'ok').length;
    res.replaceChildren(
      h('span', {}, `add(1, 2)：${sim.gotResult ? '拿到 3' : '沒拿到結果'}`),
      h('span', {}, `${total} 發裡通過 ${done} 發`));

    // 每台副本
    srvEl.replaceChildren(...LETTERS.slice(0, n).map((L, k) => {
      const handled = sim.rows.map((x, i) => (x.at === k && x.tone === 'ok' ? i + 1 : null)).filter(Boolean);
      const blocked = sim.stuck >= 0 && sim.rows[sim.stuck].at === k;
      const hasSid = proto === 'legacy' && sim.owner === k;
      const parts = [];
      if (handled.length) parts.push(`處理了第 ${handled.join('、')} 發`);
      if (blocked) parts.push(`擋下了第 ${sim.stuck + 1} 發`);
      return h('div', { class: `sp-s${hasSid ? ' has-sid' : ''}` },
        h('b', {}, `副本 ${L}${hasSid ? '（發了 session id）' : ''}`),
        parts.length ? parts.join('，') : '沒有處理任何一發');
    }));

    // 說明
    if (proto === 'legacy' && n === 1) {
      msg.dataset.tone = 'warn';
      msg.textContent = '只有一台：每一發都只能落在 A，session id 也是 A 發的，6 發都通，add 拿到 3。一台的時候看不出兩種協定的差別，把副本數改成 2 台或 3 台。';
    } else if (proto === 'legacy' && sim.stuck < 0) {
      msg.dataset.tone = 'warn';
      msg.textContent = `6 發剛好都落在副本 ${LETTERS[sim.owner]}，所以照樣通、拿到 3。這是因為每一發都回到發 session id 的那台；把其中一發改到別台看看。`;
    } else if (proto === 'legacy') {
      const left = total - sim.stuck - 1;
      msg.dataset.tone = 'bad';
      msg.textContent = `第 ${sim.stuck + 1} 發落到副本 ${LETTERS[sim.rows[sim.stuck].at]}，可是 session id 是副本 ${LETTERS[sim.owner]} 發的。舊協定的請求只能回到發 session 的那台，這一發卡住`
        + (left > 1 ? `，後面 ${left} 發都沒發出去。` : (left === 1 ? '，後面那 1 發沒有發出去。' : '；它是最後一發，整趟停在這裡。'))
        + (sim.gotResult
          ? 'add 在卡住之前已經拿到 3，但整趟沒有走完。'
          : 'add 沒拿到結果。')
        + '新協定會怎樣？切過去，也把請求分到不同台看看。';
    } else if (sim.used.size >= 2) {
      msg.dataset.tone = 'ok';
      const list = [...sim.used].sort().map((k) => `副本 ${LETTERS[k]}`).join('、');
      msg.textContent = `3 發落在${list}${sim.used.size === 3 ? '三台' : '兩台'}，每一發都自帶一切、不帶 session id，哪一台都能處理：add 拿到 3。這就是新協定可以放心多開副本的原因。`;
    } else {
      msg.dataset.tone = 'ok';
      msg.textContent = `3 發都落在副本 ${LETTERS[[...sim.used][0]]}，add 拿到 3。${n > 1 ? '把其中一發改到別台看看，結果會不會變。' : '把副本數改成 2 台或 3 台，再把請求分開看看。'}`;
    }

    // 猜測：對照的是題目那種分法（三台、輪流），讀者兩種協定都親手調出過才亮出來；
    // 揭曉後（或在 ③ 作答過）猜測鎖住，留下的猜測一定是揭曉前猜的
    const isLocked = locked();
    guessBtns.forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.id === st.guess));
      if (isLocked) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
    });
    const g = GUESS.find((x) => x.id === st.guess);
    const lockTail = triedBoth()
      ? '答案已經揭曉，猜測鎖住了；想從頭再猜，按最下面的「重來」。'
      : '你已經在 ③ 作答過，猜測鎖住了；想從頭再猜，按最下面的「重來」。';
    let cmpText = '';
    if (triedBoth()) {
      const L = simulate('legacy', 3, rrLand(6, 3));
      const M = simulate('modern', 3, rrLand(3, 3));
      const ans = L.gotResult ? (M.gotResult ? 'both' : 'legacy') : (M.gotResult ? 'modern' : 'none');
      const ansT = GUESS.find((x) => x.id === ans).t;
      const oldTxt = L.stuck >= 0
        ? `舊協定第 ${L.stuck + 1} 發落到副本 ${LETTERS[L.rows[L.stuck].at]}，它沒發過這把 session id，卡住，add ${L.gotResult ? '已經拿到 3' : '沒拿到結果'}`
        : '舊協定 6 發都通，add 拿到 3';
      const newTxt = `新協定 3 發落在${[...M.used].sort().map((k) => `副本 ${LETTERS[k]}`).join('、')}，都處理了，add 拿到 3`;
      const verdict = !g ? `你沒有先猜，就在下面試出了答案：「${ansT}」。`
        : (st.guess === ans ? `猜對了：${g.t}。` : `你猜「${g.t}」；試出來是「${ansT}」。`);
      const detail = `三台輪流分的時候，${oldTxt}；${newTxt}。`;
      guessMsg.textContent = verdict + detail + lockTail;
      cmpText = (g ? '對照 ① 的猜測：' : '① 的答案：') + verdict + detail;
    } else if (!g) {
      guessMsg.textContent = isLocked
        ? '你沒有先猜，就在 ③ 作答了，猜測鎖住了；想從頭再猜，按最下面的「重來」。下面照樣可以分。'
        : '猜一個再往下動手分；不猜也可以直接分。';
    } else {
      const tried = st.tried || {};
      const todo = ['legacy', 'modern'].filter((p) => !tried[p]).map((p) => (p === 'legacy' ? '舊協定' : '新協定')).join('和');
      guessMsg.textContent = `你猜「${g.t}」。要對照，請在下面調成 3 台、按「輪流落到每一台」（或自己把每一發依序分到 A、B、C），`
        + `還沒這樣看過的是：${todo}。兩種都看過，這裡會對照你的猜測。` + (isLocked ? lockTail : '');
    }

    // 揭曉那一下：剛動的控制項正下方放同一句對照；動下一個控制項就收起來
    const cmpKey = last && last.reveal ? (last.key === 'random' ? 'quick' : last.key) : null;
    Object.entries(cmps).forEach(([k, node]) => {
      const show = cmpText && k === cmpKey;
      node.textContent = show ? cmpText : '';
      node.hidden = !show;
    });

    renderQuiz();
  }

  buildRows();
  render();
}
