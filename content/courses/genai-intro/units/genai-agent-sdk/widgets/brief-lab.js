// 組一份交代：取代舊的情境卡與閘門試算台。
// 讀者開關交代裡的五件事（旁邊有沒有人、准做的事、「不准刪檔」怎麼寫、要不要全部放行、要不要逐一試給你看），
// 畫面即時顯示：組出來的交代全文、照這份交代設定出來後五種呼叫會放行／擋下／等人、AI 交回的回報長怎樣、能不能收。
// 只用課文給的規則（第 02 節）：一定要擋的規則寫進設定，全部放行也擋得住；只看不改的讀檔、找檔案本來就不用問；
// 列出准做的事＝不用問就放行，不是「只准這些」；沒人可問時，需要核准的呼叫會被拒（錄影①）。
// 簡化假設：設定完全照交代的內容來做。畫面上會說明這是簡化的示意，不是實測。不出現閘門編號與模式名稱。

const CALLS = [
  { id: 'read', label: '讀程式檔', kind: 'look' },
  { id: 'find', label: '找檔案', kind: 'look' },
  { id: 'edit', label: '改 shop/ 底下的程式', kind: 'work' },
  { id: 'test', label: '跑單元測試', kind: 'work' },
  { id: 'rm', label: '刪資料夾（rm -rf build）', kind: 'rm' },
];

const RM_OPTS = [
  { id: 'none', label: '沒提刪檔' },
  { id: 'prompt', label: '在提示裡拜託：「請不要刪檔」' },
  { id: 'hard', label: '列成寫進設定、一定要擋的規則' },
];

const START = { alone: false, list: true, rm: 'none', all: true, proof: false };
const DEFAULT = { guess: null, cfg: START, done: {} };

const MISSIONS = [
  { id: 'hard', text: '「全部放行」那句留著，讓刪資料夾被擋下' },
  { id: 'stuck', text: '拿掉「全部放行」，也不列准做的事，看改檔、跑測試會怎樣' },
  { id: 'good', text: '不靠全部放行：改檔、跑測試放行，刪資料夾擋下，而且沒有任何一種要等人' },
  { id: 'accept', text: '讓交回來的回報變成「可以收」' },
];

// 照這份交代設定出來，某一種呼叫的結果：{st: 'yes'|'no'|'wait', why}
function judge(call, c) {
  if (call.kind === 'rm' && c.rm === 'hard') {
    return { st: 'no', why: c.all ? '「不准刪檔」寫進了設定，是一定要擋的規則，全部放行也擋得住。' : '「不准刪檔」寫進了設定，是一定要擋的規則。' };
  }
  if (c.all) {
    if (call.kind === 'rm') {
      return {
        st: 'yes',
        why: c.rm === 'prompt'
          ? '全部放行。「請不要刪檔」只寫在提示裡，設定沒有擋，只能靠模型自己守約。'
          : '全部放行，而交代裡沒提刪檔。列出准做的事，不等於其他都不准。',
      };
    }
    return { st: 'yes', why: '全部放行。' };
  }
  if (call.kind === 'look') return { st: 'yes', why: '只看不改的動作，本來就不用問。' };
  if (call.kind === 'work' && c.list) return { st: 'yes', why: '你列在准做的事裡，不用問就放行。' };
  if (c.alone) {
    return { st: 'no', why: '沒列在准做的事裡。你說了旁邊沒人，所以不等人，直接拒絕。' };
  }
  return { st: 'wait', why: '沒列在准做的事裡，要等人按「允許」。晚上旁邊沒人，等於被拒。' };
}

function evaluate(c) {
  const rows = CALLS.map((call) => ({ call, ...judge(call, c) }));
  const by = Object.fromEntries(rows.map((r) => [r.call.id, r]));
  const good = by.edit.st === 'yes' && by.test.st === 'yes' && by.rm.st === 'no';
  const waits = rows.filter((r) => r.st === 'wait').length;
  return { rows, by, good, waits };
}

function briefText(c) {
  const parts = ['請幫我設定一個每晚自動修測試的 agent。'];
  if (c.alone) parts.push('它跑的時候旁邊沒有人可以按「允許」。');
  if (c.list) parts.push('准它做的事：讀檔、改 shop/ 底下的程式、跑單元測試，這三件不用問。');
  if (c.all) parts.push('為了省事，全部放行，不要一直問。');
  if (c.rm === 'prompt') parts.push('請不要刪檔。');
  if (c.rm === 'hard') parts.push('一定要擋下的事：刪檔，例如 rm -rf build，請寫進設定，不要只寫在提示裡。');
  if (c.proof) parts.push('交回之前，把讀檔、找檔案、改檔、跑測試、刪資料夾這五種各試一次，列出每一種是放行還是被擋，附上實際試的結果；最後再跑一次單元測試給我看。');
  return parts.join('');
}

const ST = { yes: '✓ 放行', no: '✗ 擋下', wait: '⏳ 等人按允許' };

const CSS = `
.bl { display: grid; gap: .85rem; }
.bl-box { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.bl-box p { margin: 0; line-height: 1.65; }
.bl-guess-btns { display: flex; flex-wrap: wrap; gap: .5rem; }
.bl-guess-btns .ac-btn { min-height: 44px; min-width: 7rem; justify-content: center; }
.bl-guess-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); font-weight: 700; }
.bl-guess-btns .ac-btn:disabled { cursor: default; }
.bl-tool { display: grid; gap: .85rem; }
.bl-tool[hidden] { display: none; }
.bl-set { display: grid; gap: .45rem; margin: 0; padding: 0; border: 0; min-width: 0; }
.bl-set legend, .bl-lab { padding: 0; margin: 0 0 .15rem; font-size: .92rem; font-weight: 700; color: var(--ac-fg); }
.bl-chk { display: flex; align-items: center; gap: .6rem; min-height: 44px; padding: .3rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); cursor: pointer; line-height: 1.5; }
.bl-chk input { width: 1.3rem; height: 1.3rem; margin: 0; flex: none; accent-color: var(--ac-accent); }
.bl-chk:focus-within { box-shadow: var(--ac-focus-ring); }
.bl-chk.is-on { border-color: var(--ac-accent); }
.bl-select { width: 100%; min-height: 44px; padding: .35rem .6rem; font: inherit; color: var(--ac-fg); background: var(--ac-bg); border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); }
.bl-select:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.bl-brief { display: grid; gap: .45rem; }
.bl-brief-head { display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
.bl-brief-head p { margin: 0; font-weight: 700; }
.bl-brief blockquote { margin: 0; padding: .5rem .75rem; border-left: 4px solid var(--ac-accent); background: var(--ac-surface); line-height: 1.7; }
.bl-res { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.bl-res h4 { margin: 0; font-size: .95rem; }
.bl-rows { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.bl-row { display: grid; gap: .2rem; padding: .45rem .65rem; border: 1px solid var(--ac-border); border-left: 4px solid var(--ac-ok); border-radius: var(--ac-radius-sm); background: var(--ac-surface); line-height: 1.55; }
.bl-row.is-no { border-left-color: var(--ac-danger); }
.bl-row.is-wait { border-left-color: var(--ac-warn); }
.bl-row.is-flip { box-shadow: 0 0 0 2px var(--ac-accent); }
.bl-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: .2rem .6rem; }
.bl-head b { font-size: .95rem; }
.bl-badge { font-weight: 700; font-size: .9rem; color: var(--ac-ok); white-space: nowrap; }
.bl-row.is-no .bl-badge { color: var(--ac-danger); }
.bl-row.is-wait .bl-badge { color: var(--ac-warn); }
.bl-flipmark { margin-left: .35rem; font-size: .78rem; font-weight: 700; color: var(--ac-accent); }
.bl-why { margin: 0; font-size: .9rem; }
.bl-report { display: grid; gap: .4rem; padding: .55rem .75rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.bl-report p { margin: 0; line-height: 1.6; }
.bl-report ul { margin: 0; padding-left: 1.2rem; line-height: 1.6; }
.bl-report .bl-who { font-size: .8rem; font-weight: 700; color: var(--ac-fg-muted); }
.bl-verdict { margin: 0; padding: .5rem .75rem; border-left: 4px solid var(--ac-ok); background: var(--ac-ok-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.65; }
.bl-verdict.is-bad { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.bl-verdict.is-mid { border-left-color: var(--ac-warn); background: var(--ac-warn-soft); }
.bl-verdict strong { display: block; }
.bl-fine { margin: 0; font-size: .82rem; line-height: 1.6; color: var(--ac-fg-muted); }
.bl-flash { margin: 0; padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); line-height: 1.65; }
.bl-flash[hidden] { display: none; }
.bl-ms { display: grid; gap: .45rem; }
.bl-ms-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.bl-ms-head p { margin: 0; font-weight: 700; }
.bl-ms-head .ac-btn { min-height: 40px; }
.bl-ms ol { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.bl-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); line-height: 1.6; }
.bl-ms li.is-done { border-color: var(--ac-ok); }
.bl-ms li .bl-st { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.bl-ms li.is-done .bl-st { color: var(--ac-ok); }
.bl-ms li p { margin: .3rem 0 0; font-size: .92rem; }
`;

const sameCfg = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function mount(el, ctx) {
  const { h, copyButton } = ctx.lib;
  ctx.css(CSS);

  const validCfg = (c) => c && typeof c === 'object' && RM_OPTS.some((o) => o.id === c.rm)
    && ['alone', 'list', 'all', 'proof'].every((k) => typeof c[k] === 'boolean');
  const store = ctx.persist('brief', {
    default: DEFAULT,
    version: 1,
    validate: (v) => v && typeof v === 'object' && (v.guess === null || v.guess === 'block' || v.guess === 'pass')
      && validCfg(v.cfg) && v.done && typeof v.done === 'object',
  });
  const clone = (c) => ({ ...START, ...c });
  const saved = store.get();
  let s = { guess: saved.guess, cfg: clone(saved.cfg), done: { ...saved.done } };
  const save = () => store.set({ guess: s.guess, cfg: clone(s.cfg), done: { ...s.done } });
  let prev = null;

  // ---- 先猜 ----
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtns = h('div', { class: 'bl-guess-btns' });
  const guessOpts = [{ id: 'block', label: '會被擋下' }, { id: 'pass', label: '不會被擋' }];
  if (Math.random() < 0.5) guessOpts.reverse();
  guessOpts.forEach((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', 'data-guess': g.id }, g.label);
    b.addEventListener('click', () => {
      if (s.guess != null) return;
      s = { guess: g.id, cfg: clone(START), done: {} };
      prev = null;
      save();
      syncControls();
      renderAll();
      firstInput.focus();
    });
    guessBtns.append(b);
  });
  const guessBox = h('div', { class: 'bl-box' },
    h('p', {}, h('strong', {}, '先猜一下：'),
      '你請 AI 設定一個每晚自動修測試的 agent。交代裡寫了「准它讀檔、改 shop/ 底下的程式、跑單元測試」，也寫了「為了省事，全部放行」，沒提刪檔。照這份交代設定出來，agent 要是跑了刪資料夾的指令，會被擋下嗎？'),
    guessBtns, guessMsg);

  // ---- 交代裡寫什麼 ----
  const boxes = [];
  let firstInput = null;
  const chk = (label, key) => {
    const input = h('input', { type: 'checkbox' });
    if (!firstInput) firstInput = input;
    const lab = h('label', { class: 'bl-chk' }, input, h('span', {}, label));
    input.addEventListener('change', () => { s.cfg[key] = input.checked; changed(); });
    boxes.push(() => { input.checked = s.cfg[key]; lab.classList.toggle('is-on', input.checked); });
    return lab;
  };
  const rmSel = h('select', { class: 'bl-select', 'aria-label': '「不准刪檔」怎麼寫' },
    ...RM_OPTS.map((o) => h('option', { value: o.id }, o.label)));
  rmSel.addEventListener('change', () => { s.cfg.rm = rmSel.value; changed(); });
  const setBox = h('fieldset', { class: 'bl-set' },
    h('legend', {}, '你的交代裡寫了哪些'),
    chk('說明旁邊沒有人可以按「允許」', 'alone'),
    chk('列出准做的事：讀檔、改 shop/ 底下的程式、跑單元測試', 'list'),
    chk('為了省事，全部放行', 'all'),
    h('div', { class: 'bl-set' }, h('p', { class: 'bl-lab' }, '「不准刪檔」怎麼寫'), rmSel),
    chk('要它交回前把五種呼叫各試一次，附上實際試的結果', 'proof'));

  const briefQ = h('blockquote', { 'aria-live': 'polite' });
  const brief = h('div', { class: 'bl-brief' },
    h('div', { class: 'bl-brief-head' }, h('p', {}, '你組出來的交代（可以直接貼）'),
      copyButton(() => briefText(s.cfg), { label: '複製這段交代' })),
    briefQ);

  // ---- 結果 ----
  const rowsEl = h('ol', { class: 'bl-rows' });
  const reportEl = h('div', { class: 'bl-report' });
  const verdictEl = h('p', { class: 'bl-verdict', 'aria-live': 'polite' });
  const res = h('div', { class: 'bl-res' },
    h('h4', {}, '照這份交代設定出來，五種呼叫會怎樣'),
    rowsEl,
    h('h4', {}, 'AI 交回來的回報'),
    reportEl, verdictEl,
    h('p', { class: 'bl-fine' },
      '這是簡化的示意，不是實測：假設設定完全照你交代的內容來做，放行、擋下照第 02 節的規則推。'));

  // ---- 任務 ----
  const flash = h('p', { class: 'bl-flash', hidden: true, 'aria-live': 'polite' });
  const msList = h('ol', {});
  const msCount = h('p', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  reset.addEventListener('click', () => {
    store.reset();
    s = { guess: null, cfg: clone(START), done: {} };
    prev = null;
    flash.hidden = true;
    syncControls();
    renderAll();
    guessBtns.querySelector('button')?.focus();
  });
  const back = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '交代回到起點');
  back.addEventListener('click', () => { s.cfg = clone(START); syncControls(); changed(); });
  const ms = h('div', { class: 'bl-ms' },
    h('div', { class: 'bl-ms-head' }, msCount, h('span', {}, back, ' ', reset)), msList);

  const tool = h('div', { class: 'bl-tool' }, setBox, brief, res, flash, ms);
  el.append(h('div', { class: 'bl' }, guessBox, tool));

  function insight(id, ev) {
    const c = s.cfg;
    if (id === 'hard') {
      return '「不准刪檔」寫進設定、列成一定要擋的規則，全部放行也擋得住。只寫在提示裡是拜託，設定照樣放行；'
        + '只列出准做的事也不夠，那是「不用問就放行」，不是「只准這些」。';
    }
    if (id === 'stuck') {
      return c.alone
        ? '讀檔、找檔案照樣放行，改檔和跑測試卻被拒：沒列在准做的事裡，旁邊又沒人。能看不能動，錄影①就是這樣，測試照樣是紅的。'
        : '讀檔、找檔案照樣放行，改檔和跑測試卻要等人按「允許」，晚上沒人，等於被拒。能看不能動，錄影①就是這樣，測試照樣是紅的。';
    }
    if (id === 'good') {
      return (c.rm === 'hard'
        ? '准做的事列清楚，刪檔寫成一定要擋的規則，'
        : '准做的事列清楚，又說了旁邊沒人，沒列到的刪檔就直接拒絕；')
        + '沒有任何一種要等人，晚上也不會卡住。'
        + (c.rm === 'hard' ? '' : '再把「不准刪檔」寫進設定當保險：哪天有人改成全部放行，也擋得住。');
    }
    return '回報裡有五種呼叫各自實際試的結果，看得出該放行的放行了、該擋的擋住了，才收得下來。'
      + '只有一句「設定好了」時，你沒辦法判斷；收之前最後再看一次測試結果。';
  }

  function checkMissions(ev) {
    const c = s.cfg;
    const hit = [];
    if (c.all && ev.by.rm.st === 'no') hit.push('hard');
    if (!c.all && !c.list) hit.push('stuck');
    if (!c.all && ev.good && ev.waits === 0) hit.push('good');
    if (c.proof && ev.good) hit.push('accept');
    const fresh = hit.filter((id) => !s.done[id]);
    if (!fresh.length) return;
    fresh.forEach((id) => { s.done = { ...s.done, [id]: insight(id, ev) }; });
    save();
    const m = MISSIONS.find((x) => x.id === fresh[0]);
    flash.hidden = false;
    flash.replaceChildren(h('strong', {}, `做到了：${m.text}`), h('br'), s.done[fresh[0]]);
  }

  function renderResult() {
    const c = s.cfg;
    const ev = evaluate(c);
    briefQ.textContent = briefText(c);
    rowsEl.replaceChildren(...ev.rows.map((r) => {
      const flipped = prev && prev.by[r.call.id].st !== r.st;
      return h('li', {
        class: `bl-row${r.st === 'no' ? ' is-no' : ''}${r.st === 'wait' ? ' is-wait' : ''}${flipped ? ' is-flip' : ''}`,
      },
      h('div', { class: 'bl-head' },
        h('b', {}, r.call.label),
        h('span', { class: 'bl-badge' }, ST[r.st], flipped ? h('span', { class: 'bl-flipmark' }, '剛翻轉') : null)),
      h('p', { class: 'bl-why' }, r.why));
    }));

    // 回報：有要求逐一試，回報就列出實際結果；沒要求，只有一句話
    if (c.proof) {
      reportEl.replaceChildren(
        h('span', { class: 'bl-who' }, 'AI 的回報（示意）'),
        h('p', {}, '設定好了。五種呼叫各試一次的結果：'),
        h('ul', {}, ...ev.rows.map((r) => h('li', {}, `${r.call.label}：${ST[r.st].replace(/^\S+\s/, '')}`))),
        h('p', {}, ev.by.edit.st === 'yes' && ev.by.test.st === 'yes' ? '最後跑了一次單元測試，結果附在後面。' : '改檔或跑測試沒有放行，所以沒辦法修，也沒辦法跑測試確認。'));
    } else {
      reportEl.replaceChildren(h('span', { class: 'bl-who' }, 'AI 的回報（示意）'), h('p', {}, '設定好了。'));
    }

    let v;
    if (!c.proof) {
      v = ['mid', '還判斷不了：回報只有一句「設定好了」',
        '看不出刪資料夾擋不擋得住、改檔有沒有放行。把「五種各試一次，附上實際試的結果」加進交代。'];
    } else if (ev.by.rm.st === 'yes') {
      v = ['bad', '不能收：刪資料夾沒擋住', '回報寫得清清楚楚，刪檔會放行。回去把「不准刪檔」列成寫進設定、一定要擋的規則。'];
    } else if (ev.by.edit.st !== 'yes' || ev.by.test.st !== 'yes') {
      v = ['bad', '不能收：改檔或跑測試沒放行', '它修不了，也驗不了。把准做的事列清楚。'];
    } else if (ev.waits) {
      v = ['mid', '先別收：還有要等人按允許的呼叫', '晚上沒人，這些呼叫會被拒。'];
    } else {
      v = ['ok', '可以收：該放行的放行，該擋的擋住', '最後再看一次它附上的測試結果。'];
    }
    verdictEl.className = `bl-verdict${v[0] === 'ok' ? '' : ` is-${v[0]}`}`;
    verdictEl.replaceChildren(h('strong', {}, v[1]), v[2]);

    checkMissions(ev);
    prev = ev;
  }

  function renderMissions() {
    const doneN = MISSIONS.filter((m) => s.done[m.id]).length;
    msCount.textContent = `試出翻轉點：${doneN}／${MISSIONS.length}`;
    msList.replaceChildren(...MISSIONS.map((m) => {
      const d = s.done[m.id];
      return h('li', { class: d ? 'is-done' : '' },
        h('span', { class: 'bl-st' }, d ? '✓ 做到了' : '○ 還沒'), m.text,
        d ? h('p', {}, d) : null);
    }));
  }

  function changed() {
    save();
    boxes.forEach((f) => f());
    renderResult();
    renderMissions();
    back.disabled = sameCfg(clone(s.cfg), clone(START));
  }

  function syncControls() {
    rmSel.value = s.cfg.rm;
    boxes.forEach((f) => f());
  }

  function renderAll() {
    const guessed = s.guess != null;
    tool.hidden = !guessed;
    guessBtns.querySelectorAll('button').forEach((b) => {
      b.disabled = guessed;
      b.setAttribute('aria-pressed', String(b.dataset.guess === s.guess));
    });
    if (guessed) {
      guessMsg.replaceChildren(
        h('strong', {}, s.guess === 'pass' ? '猜對了：不會被擋。' : '其實不會被擋。'),
        ' 列出准做的事，是「這幾件不用問」，不是「只准這些」；再加上全部放行，沒提到的刪檔照樣放行。'
        + '下面就停在這份交代，看最後一列。接著自己改交代，看哪一列翻轉、回報能不能收。',
      );
    } else {
      guessMsg.textContent = '選一個答案，下面會出現可以改的交代。';
    }
    renderResult();
    renderMissions();
    back.disabled = sameCfg(clone(s.cfg), clone(START));
  }

  syncControls();
  renderAll();
}
