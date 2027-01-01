// 你來找壞掉的那一次：讀者自己挑下一版要試哪一個、看那一版的測試結果、自己標好或壞，
// 範圍縮小、不可能的版本變灰，計步數。找到後和「一版一版往新試」與操作紀錄裡 git 試的 3 版比較；
// 讀者標錯時指出錯在哪一步。
// 兩種情況：練習專案（9 次提交，照操作紀錄的 git log）／100 版（模擬，壞掉的位置隨機）。
// 練習專案的測試結果：第 5、6、7 次是操作紀錄裡 git 真的試過的；其他是照 make_repo.py 推得的（第 1～5 次折扣算式是四捨五入，
// 第 6 次起改成無條件捨去）。改內容時，unit.md 裡的替代說明要一起改。

const COMMITS = [
  ['b133086', '第一版：算訂單總金額'],
  ['fb9494a', '加上折扣碼 SAVE15（四捨五入到元）'],
  ['5c6bda5', '補 README'],
  ['3f67fc5', '整理：把單項金額搬進 line_total'],
  ['03b3d90', '加運費：滿 1000 免運'],
  ['14528dc', '簡化折扣的算式'],
  ['5a0c201', '加會員價'],
  ['eadee11', 'README 補上會員價的說明'],
  ['cf06aff', '補會員價的測試'],
];
const REAL_FIRST_BAD = 5; // 14528dc（從 0 算）
const GIT_TRIED = [4, 6, 5]; // 操作紀錄裡 git 依序試的：03b3d90、5a0c201、14528dc
const SIM_N = 100;

const CSS = `
.bh { display: grid; gap: .75rem; }
.bh-muted { color: var(--ac-fg-muted); font-size: .9em; margin: 0; }
.bh-status { margin: 0; font-weight: 600; }
.bh-list { list-style: none; margin: 0; padding: 0; display: grid; gap: .35rem; }
.bh-row { display: grid; grid-template-columns: 4.2em 1fr auto; gap: .2rem .6rem; align-items: center; width: 100%;
  min-height: 2.6rem; padding: .45rem .65rem; text-align: left; font: inherit; color: var(--ac-fg);
  background: var(--ac-surface); border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); cursor: pointer; }
.bh-row:hover:not(:disabled) { border-color: var(--ac-accent); }
.bh-row:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.bh-row:disabled { cursor: default; opacity: .55; }
.bh-row.is-picked { border-color: var(--ac-accent); box-shadow: inset 3px 0 0 var(--ac-accent); }
.bh-row[data-st="good"] { background: var(--ac-ok-soft); opacity: 1; }
.bh-row[data-st="bad"] { background: var(--ac-danger-soft); opacity: 1; }
.bh-num { font-size: .85em; color: var(--ac-fg-muted); white-space: nowrap; }
.bh-msg { min-width: 0; overflow-wrap: anywhere; }
.bh-msg code { font-size: .85em; margin-right: .4em; }
.bh-tag { font-size: .82em; white-space: nowrap; color: var(--ac-fg-muted); }
.bh-row[data-st="good"] .bh-tag, .bh-row[data-st="bad"] .bh-tag { color: var(--ac-fg); font-weight: 600; }
.bh-panel { margin: .35rem 0 .2rem; padding: .65rem .8rem; border-radius: var(--ac-radius-sm);
  border: 1px dashed var(--ac-border); background: var(--ac-bg); display: grid; gap: .5rem; }
.bh-panel p { margin: 0; }
.bh-btns { display: flex; flex-wrap: wrap; gap: .5rem; }
.bh-btns .ac-btn { min-height: 2.3rem; }
.bh-verdict { padding: .65rem .8rem; border-radius: var(--ac-radius-sm); display: grid; gap: .4rem; }
.bh-verdict p { margin: 0; }
.bh-verdict[data-tone="ok"] { background: var(--ac-ok-soft); }
.bh-verdict[data-tone="bad"] { background: var(--ac-danger-soft); }
.bh-verdict[data-tone="info"] { background: var(--ac-info-soft); }
.bh-verdict[hidden], .bh-part[hidden] { display: none; }
.bh-bar { display: flex; height: 1.1rem; border: 1px solid var(--ac-border); border-radius: 4px; overflow: hidden; }
.bh-bar span { flex: 1 1 0; min-width: 0; background: var(--ac-surface); }
.bh-bar span.is-good { background: var(--ac-ok); opacity: .45; }
.bh-bar span.is-bad { background: var(--ac-danger); opacity: .45; }
.bh-bar span.is-pick { background: var(--ac-accent); opacity: 1; }
.bh-form { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
.bh-form input { width: 5.5em; min-height: 2.3rem; padding: .3rem .5rem; font: inherit; color: var(--ac-fg);
  background: var(--ac-bg); border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); }
.bh-log { margin: 0; padding-left: 1.3rem; font-size: .92em; }
.bh-log li { margin: .1rem 0; }
@container (max-width: 460px) {
  .bh-row { grid-template-columns: 1fr auto; }
  .bh-num { grid-column: 1 / -1; }
}
`;

const validMarks = (m, n) => Array.isArray(m) && m.every((x) => Array.isArray(x) && Number.isInteger(x[0]) && x[0] > 0 && x[0] < n - 1 && ['good', 'bad'].includes(x[1]));

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);

  const store = ctx.persist('hunt', {
    version: 1,
    default: { mode: 'real', real: { marks: [], pick: null }, sim: { marks: [], pick: null, bad: null } },
    validate: (v) => ['real', 'sim'].includes(v?.mode) && validMarks(v.real?.marks, COMMITS.length) && validMarks(v.sim?.marks, SIM_N)
      && (v.sim.bad === null || (Number.isInteger(v.sim.bad) && v.sim.bad >= 1 && v.sim.bad < SIM_N)),
  });
  const S = () => store.get();
  const randomBad = () => 1 + Math.floor(Math.random() * (SIM_N - 1)); // 第 2～100 版
  if (S().sim.bad === null) { S().sim.bad = randomBad(); store.save(); }

  // 模式的共用計算：n 版、第一個壞的在哪、讀者的標記
  const game = (mode) => {
    const s = S()[mode];
    const n = mode === 'real' ? COMMITS.length : SIM_N;
    const firstBad = mode === 'real' ? REAL_FIRST_BAD : s.bad;
    let lo = 0; let hi = n - 1; // lo＝最後一個標好的、hi＝第一個標壞的
    for (const [i, m] of s.marks) { if (m === 'good' && i > lo) lo = i; if (m === 'bad' && i < hi) hi = i; }
    return { s, n, firstBad, lo, hi, left: hi - lo - 1, done: hi - lo <= 1, pass: (i) => i < firstBad };
  };

  const modePick = ctx.lib.choiceGroup(
    [{ id: 'real', label: '練習專案（9 次提交）' }, { id: 'sim', label: '100 版（模擬）' }],
    { label: '選擇情況', value: S().mode, onChange: (id) => { if (!id) return; S().mode = id; store.save(); render(); } });

  const status = h('p', { class: 'bh-status', role: 'status', 'aria-live': 'polite' });
  const verdict = h('div', { class: 'bh-verdict', hidden: true });
  const btnReset = h('button', { type: 'button', class: 'ac-btn', onclick: reset }, '重來');

  // 練習專案：9 列
  const rows = COMMITS.map(([hash, msg], i) => {
    const tag = h('span', { class: 'bh-tag' });
    const btn = h('button', { type: 'button', class: 'bh-row', onclick: () => choose('real', i) },
      h('span', { class: 'bh-num' }, `第 ${i + 1} 次`),
      h('span', { class: 'bh-msg' }, h('code', {}, hash), msg),
      tag);
    const li = h('li', {}, btn);
    return { btn, tag, li };
  });
  const realPart = h('div', { class: 'bh-part' },
    h('p', { class: 'bh-muted' }, '由舊到新排。第 1 次已知是好的，第 9 次已知是壞的。按一版來試，看完測試結果再標好或壞。'),
    h('ol', { class: 'bh-list', 'aria-label': '9 次提交，由舊到新' }, rows.map((r) => r.li)));

  // 100 版（模擬）
  const bar = h('div', { class: 'bh-bar', 'aria-hidden': 'true' }, Array.from({ length: SIM_N }, () => h('span')));
  const simInput = h('input', { type: 'number', inputmode: 'numeric', min: 2, max: 99, 'aria-label': '要試第幾版' });
  const simTry = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => { if (!simInput.value.trim()) { simRange.textContent = '先在輸入框填要試第幾版。'; simInput.focus(); return; } choose('sim', Number(simInput.value) - 1); } }, '試這一版');
  simInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') simTry.click(); });
  const simRange = h('p', { class: 'bh-muted' });
  const simPanel = h('div');
  const simLog = h('ol', { class: 'bh-log' });
  const simPart = h('div', { class: 'bh-part' },
    h('p', { class: 'bh-muted' }, '模擬：這 100 版沒有真的程式，第 1 版已知是好的，第 100 版已知是壞的，第一個壞掉的版本隨機藏在中間。綠色是標成好的、紅色是標成壞的、中間還沒顏色的是還可能的範圍。'),
    bar, simRange,
    h('div', { class: 'bh-form' }, h('label', {}, '要試第 ', simInput, ' 版'), simTry),
    simPanel, simLog);

  el.append(h('div', { class: 'bh' }, modePick.el, status, realPart, simPart, verdict, h('div', { class: 'bh-btns' }, btnReset)));

  function choose(mode, i) {
    const g = game(mode);
    if (g.done) return;
    if (!(i > g.lo && i < g.hi)) {
      if (mode === 'sim') { simRange.textContent = `第 ${i + 1} 版不在還可能的範圍裡（第 ${g.lo + 2} 到第 ${g.hi} 版）。`; }
      return;
    }
    g.s.pick = i; store.save(); render();
    if (mode === 'real') rows[i].li.querySelector('.bh-panel button')?.focus();
    else simPanel.querySelector('button')?.focus();
  }

  function mark(mode, m) {
    const g = game(mode);
    if (g.s.pick == null) return;
    const before = g.left;
    const i = g.s.pick;
    g.s.marks.push([i, m]);
    g.s.pick = null;
    store.save();
    const after = game(mode);
    render(`你把第 ${i + 1} ${mode === 'real' ? '次' : '版'}標成${m === 'good' ? '好' : '壞'}：還沒試的從 ${before} 版剩 ${after.left} 版。`);
    if (mode === 'real') {
      const next = rows.find((r) => !r.btn.disabled);
      (next ? next.btn : btnReset).focus();
    } else if (!after.done) simInput.focus(); else btnReset.focus();
  }

  function reset() {
    const mode = S().mode;
    S()[mode] = mode === 'real' ? { marks: [], pick: null } : { marks: [], pick: null, bad: randomBad() };
    store.save();
    render();
  }

  // 這一版的測試結果（練習專案）
  function realResult(i) {
    const pass = i < REAL_FIRST_BAD;
    const src = GIT_TRIED.includes(i)
      ? '操作紀錄裡，git 自動試過這一版，結果相同。'
      : '這一版的結果是照練習專案的程式推得的，不是操作紀錄裡的輸出。';
    // 只給算出的數字，不直接說過或沒過：讓讀者自己對照測試要的 842 再標
    return h('p', { class: 'bh-res' },
      '折扣那條測試要的是 842 元。這一版，990 元用 SAVE15 算出：', h('strong', {}, `${pass ? 842 : 841} 元`), '。',
      h('br'), h('span', { class: 'bh-muted' }, src));
  }

  function markButtons(mode) {
    return h('div', { class: 'bh-btns' },
      h('button', { type: 'button', class: 'ac-btn', onclick: () => mark(mode, 'good') }, '標成好'),
      h('button', { type: 'button', class: 'ac-btn', onclick: () => mark(mode, 'bad') }, '標成壞'));
  }

  function wrongMarks(g) {
    return g.s.marks.map(([i, m], k) => ({ i, m, k })).filter(({ i, m }) => (m === 'good') !== g.pass(i));
  }

  function renderVerdict(mode, g) {
    if (!g.done) { verdict.hidden = true; verdict.replaceChildren(); return; }
    verdict.hidden = false;
    const unit = mode === 'real' ? '次' : '版';
    const name = (i) => (mode === 'real' ? `第 ${i + 1} 次（${COMMITS[i][0]} ${COMMITS[i][1]}）` : `第 ${i + 1} 版`);
    const steps = g.s.marks.length;
    const wrong = wrongMarks(g);
    const right = g.hi === g.firstBad;
    const parts = [];
    if (right && !wrong.length) {
      verdict.dataset.tone = 'ok';
      parts.push(h('p', {}, h('strong', {}, `找到了：${name(g.hi)} 是第一個壞掉的。你試了 ${steps} 版。`)));
    } else if (right) {
      verdict.dataset.tone = 'info';
      parts.push(h('p', {}, h('strong', {}, `答案碰巧對了：${name(g.hi)}。不過你有標錯的地方，下一次不一定這麼幸運。`)));
    } else {
      verdict.dataset.tone = 'bad';
      parts.push(h('p', {}, h('strong', {}, `找錯了：範圍收到 ${name(g.hi)}，但真正第一個壞掉的是 ${name(g.firstBad)}。`)));
    }
    for (const w of wrong) {
      parts.push(h('p', {}, `第 ${w.k + 1} 步：${name(w.i)} 的測試${g.pass(w.i) ? '過了' : '沒過'}，你卻標成${w.m === 'good' ? '好' : '壞'}。標錯一次，丟掉的就是錯的那一半，後面每一步都跟著偏。`));
    }
    if (mode === 'real') {
      parts.push(h('p', {}, `比一比：從第 2 次開始一版一版往新試，要試到第 6 次才碰到第一個沒過的，共 5 版。操作紀錄裡 git 從中間試，只試了 3 版（第 5、7、6 次）。`));
    } else {
      parts.push(h('p', {}, `比一比：從第 2 版一版一版往新試，這次要試 ${Math.min(g.firstBad, SIM_N - 2)} 版；每次都挑正中間，100 版最多 7 步。`));
    }
    parts.push(h('p', { class: 'bh-muted' }, mode === 'real' ? '按「重來」再玩一次，或切到「100 版（模擬）」。' : '按「重來」會把壞掉的版本換個位置藏。'));
    verdict.replaceChildren(...parts);
  }

  function render(msg) {
    const mode = S().mode;
    realPart.hidden = mode !== 'real';
    simPart.hidden = mode !== 'sim';
    const g = game(mode);
    const unit = mode === 'real' ? '次' : '版';
    if (msg) status.textContent = msg;
    else if (g.done) status.textContent = `範圍收到一版了，共試了 ${g.s.marks.length} 版。`;
    else status.textContent = `還沒試的有 ${g.left} 版（第 ${g.lo + 2} 到第 ${g.hi} ${unit}），已經試了 ${g.s.marks.length} 版。`;

    if (mode === 'real') {
      const marks = new Map(g.s.marks.map(([i, m]) => [i, m]));
      rows.forEach((r, i) => {
        r.li.querySelector('.bh-panel')?.remove();
        let st = ''; let tag = '';
        if (i === 0) { st = 'good'; tag = '已知好'; }
        else if (i === COMMITS.length - 1) { st = 'bad'; tag = '已知壞'; }
        else if (marks.has(i)) { st = marks.get(i); tag = `你標：${st === 'good' ? '好' : '壞'}`; }
        else if (i < g.lo) { tag = '不用試了'; }
        else if (i > g.hi) { tag = '不用試了'; }
        else if (g.done) { tag = ''; }
        else { tag = '還可能'; }
        if (g.done && i === g.hi) tag += '（第一個壞的）';
        r.btn.dataset.st = st;
        r.tag.textContent = tag;
        const can = !g.done && i > g.lo && i < g.hi;
        r.btn.disabled = !can;
        r.btn.classList.toggle('is-picked', g.s.pick === i);
        r.btn.setAttribute('aria-expanded', String(g.s.pick === i));
        if (g.s.pick === i) {
          r.li.append(h('div', { class: 'bh-panel' }, h('p', {}, `試第 ${i + 1} 次：跑一次測試。`), realResult(i), markButtons('real')));
        }
      });
    } else {
      [...bar.children].forEach((c, i) => {
        c.className = i <= g.lo ? 'is-good' : i >= g.hi ? 'is-bad' : '';
        if (g.s.pick === i) c.className = 'is-pick';
      });
      const a = g.lo + 2; const b = g.hi; // 還沒試的：第 a～b 版（1 起算）
      simInput.min = String(a); simInput.max = String(b);
      if (g.s.pick == null) simInput.value = '';
      simInput.placeholder = g.done ? '' : `例如 ${Math.floor((a + b) / 2)}`;
      simInput.disabled = g.done; simTry.disabled = g.done;
      simRange.textContent = g.done ? '' : `還可能的範圍：第 ${a} 到第 ${b} 版。下一版要試第幾版？自己填。`;
      if (g.s.pick != null) {
        const i = g.s.pick; const pass = g.pass(i);
        simPanel.replaceChildren(h('div', { class: 'bh-panel' },
          h('p', { class: 'bh-res' }, `第 ${i + 1} 版（模擬）：測試要的是 842 元，這一版算出 `, h('strong', {}, `${pass ? 842 : 841} 元`), '。'),
          markButtons('sim')));
      } else simPanel.replaceChildren();
      simLog.replaceChildren(...g.s.marks.map(([i, m]) => h('li', {}, `第 ${i + 1} 版：標成${m === 'good' ? '好' : '壞'}`)));
    }
    renderVerdict(mode, g);
    btnReset.disabled = !g.s.marks.length && g.s.pick == null;
  }

  render();
}
