// 05 節：沒報錯就能收嗎——換模型名、換驗收方式，看一批抽資料的請求收下了什麼。
// 讀者選模型名（兩個來源／三個來源／指名單一家），設定每個來源認不認得「照 schema 輸出」的參數，
// 用拉桿調送出幾發（1–12），切換驗收方式（只看呼叫有沒有報錯／逐欄驗證輸出型別），
// 即時看到每一發落到哪個來源、拿到什麼、被收下還是退回，以及收下的裡面有幾發其實不合格。
// 規則只取自本單元 03 節：gateway 會把來源不認得的參數悄悄拿掉，呼叫不報錯；
// 同一個模型名背後有幾個來源時，照不照 schema 取決於這一發落到哪家；驗收要逐欄驗證輸出型別。
// 合格輸出與不合格輸出的樣子照 03 節的描述（一行照 schema 的 JSON／一張欄位名自己取的 markdown 表格）。
// 「每一發隨機落到一個來源、認得就照 schema、不認得就回 markdown 表格」是簡化；互動裡寫明這是簡化的示意，不是實測。
// 每個來源認不認得由讀者自己設定，課文沒寫 nemotron-3-ultra 的哪一家不認得，所以只標「來源一／二／三」。
// 兩題小題的選項每次載入都打亂，同一題三個選項字數相近。
// 畫面上的結論、對照、提示都從目前的狀態算（哪幾個來源不認得、這一批落到哪裡、發數），不照預想的操作順序寫死。
// 先猜：讀者動過控制項、調出「ultra、只有來源三不認得、只看報錯、有發落到來源三」才揭曉；揭曉或在 ③ 作答後猜測鎖住，只有「重來」解開。
// 小題第一次答錯只給提示，答對或錯兩次才亮出每個選項的解說。每個控制項正下方有一行整體結論（390px 不用往下捲）。

const MAX = 12;

const MODELS = [
  { id: 'lightning', name: 'nemotron-3.5-lightning', kind: '兩個來源', sources: ['來源一', '來源二'] },
  { id: 'ultra', name: 'nemotron-3-ultra', kind: '三個來源', sources: ['來源一', '來源二', '來源三'] },
  { id: 'flash', name: 'gemini-3.5-flash', kind: '指名單一家', sources: ['唯一的來源'] },
];

const CHECKS = [
  { id: 'noerr', label: '只看呼叫有沒有報錯' },
  { id: 'field', label: '逐欄驗證輸出型別' },
];

const GUESS = [
  { id: 'none', t: '一發都不會收到' },
  { id: 'some', t: '落到來源三的那幾發' },
  { id: 'all', t: '6 發全部都不合格' },
];

const QUIZ = [
  {
    id: 'once',
    q: '你請 AI 把抽資料改用 nemotron-3-ultra，它送了一發：沒報錯，JSON 的四欄型別也都對。照上面的示意，這能不能證明之後每一發都會照 schema？',
    options: [
      { k: 'a', t: '不能：照不照 schema，要看每一發落到哪家', ok: true,
        why: '把上面的發數調成 1、其中一個來源切成「不認得」，按幾次「再送一次」就看得到：這一發沒落到它時，畫面寫「看起來和每家都認得一模一樣」；落到它時，那一發拿到的是「| 姓名 | 小明 | …」這種表格。一發合格只代表那一發。' },
      { k: 'b', t: '能：第一發照做，代表參數已經生效了',
        why: '參數有沒有生效是看這一發落到的那家認不認得。換一發、落到另一家，參數可能就被悄悄拿掉了。' },
      { k: 'c', t: '不能：要連送幾發都沒報錯才證明得了',
        why: '上面「呼叫報錯」那一格一直是 0 發，連回 markdown 表格的那幾發也沒報錯。沒報錯證明不了什麼，照不照 schema 要看每一發落到哪家。' },
    ],
    hint: '還不對。回上面選 nemotron-3-ultra、把其中一個來源切成「不認得」、發數調成 1，按幾次「再送一次」，看每一次落到哪個來源、拿到什麼，再選一次。',
  },
  {
    id: 'check',
    q: '一批抽好的資料要交給下一段程式用。哪一種驗收接得住「參數被悄悄拿掉」的那幾發？',
    options: [
      { k: 'a', t: '每一發都逐欄驗證型別，不合格的退回', ok: true,
        why: '有一家切成「不認得」、驗收切到「逐欄驗證輸出型別」時，回 markdown 表格的那幾發標「不是 JSON，退回」，收下的每一發都標「四欄型別都對，收下」。' },
      { k: 'b', t: '每一發都檢查有沒有報錯，報錯的退回',
        why: '參數被悄悄拿掉時呼叫不會報錯：上面「呼叫報錯」那一格一直是 0 發，回 markdown 表格的那幾發標的是「沒報錯，收下（其實不合格）」。' },
      { k: 'c', t: '抽查第一發逐欄驗證，合格就整批收下',
        why: '第一發合格只代表它落到的那家認得參數。其他發可能落到不認得的那家，要每一發都驗。' },
    ],
    hint: '還不對。回上面把其中一個來源切成「不認得」，兩種驗收方式各切一次，比一比「收下的裡面不合格」那一格（這一批沒落到它就按「再送一次」），再選一次。',
  },
];

const GOOD = '{"name":"小明","age":12,…}';
const BAD = '| 姓名 | 小明 | …';

const CSS = `
.ak { display: grid; gap: .8rem; color: var(--ac-fg); }
.ak p { margin: 0; line-height: 1.7; }
.ak-box { display: grid; gap: .6rem; padding: .75rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius);
  background: var(--ac-bg-elev, var(--ac-surface)); min-width: 0; }
.ak-h { font-weight: 700; }
.ak .ac-choice__btn { min-height: 44px; min-width: 44px; }
.ak-guess { display: flex; flex-wrap: wrap; gap: .4rem; }
.ak-chip { min-height: 44px; padding: .35rem .8rem; border: 1px solid var(--ac-border); border-radius: 999px;
  background: var(--ac-surface); color: var(--ac-fg); font: inherit; font-size: .92rem; cursor: pointer; }
.ak-chip[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); font-weight: 700; }
.ak-chip:focus-visible, .ak-opt:focus-visible, .ak-step:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.ak-ctl { display: grid; gap: .7rem; }
.ak-item { display: grid; gap: .3rem; min-width: 0; }
.ak-lab { font-size: .9rem; color: var(--ac-fg-muted); }
.ak-lab b { color: var(--ac-fg); }
.ak-src { display: grid; gap: .45rem; }
.ak-src-row { display: flex; flex-wrap: wrap; align-items: center; gap: .3rem .7rem; }
.ak-src-name { min-width: 6.5rem; font-weight: 700; }
.ak-n { display: flex; align-items: center; gap: .5rem; }
.ak-n input[type="range"] { flex: 1; min-width: 0; min-height: 44px; accent-color: var(--ac-accent); }
.ak-step { min-width: 44px; min-height: 44px; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm);
  background: var(--ac-surface); color: var(--ac-fg); font: inherit; font-size: 1.1rem; cursor: pointer; }
.ak-nval { min-width: 3.2rem; text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; }
.ak-actions { display: flex; flex-wrap: wrap; gap: .4rem; }
.ak-actions .ac-btn { min-height: 44px; }
.ak-sum { display: grid; grid-template-columns: repeat(auto-fit, minmax(7.5rem, 1fr)); gap: .4rem; margin: 0; }
.ak-stat { padding: .4rem .55rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.ak-stat dt { font-size: .82rem; color: var(--ac-fg-muted); }
.ak-stat dd { margin: 0; font-size: 1.15rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.ak-stat.is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.ak-reqs { display: grid; grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr)); gap: .35rem; margin: 0; padding: 0; list-style: none; }
.ak-req { display: grid; gap: .1rem; padding: .35rem .5rem; border: 1px solid var(--ac-border); border-left-width: 4px;
  border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .85rem; line-height: 1.5; min-width: 0; }
.ak-req[data-r="ok"] { border-left-color: var(--ac-ok); }
.ak-req[data-r="caught"] { border-left-color: var(--ac-warn); }
.ak-req[data-r="missed"] { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.ak-req-n { color: var(--ac-fg-muted); }
.ak-req-out { font-family: var(--ac-font-mono); font-size: .8rem; overflow-wrap: anywhere; }
.ak-req-v { font-weight: 700; }
.ak-msg { padding: .55rem .7rem; border-radius: var(--ac-radius-sm); border: 1px solid var(--ac-border); line-height: 1.7; }
.ak-msg[data-tone="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.ak-msg[data-tone="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.ak-msg[data-tone="warn"] { border-color: var(--ac-warn); background: var(--ac-warn-soft, var(--ac-surface)); }
.ak-note { font-size: .85rem; color: var(--ac-fg-muted); }
.ak-opts { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.ak-opt { display: grid; grid-template-columns: 1.3rem 1fr; gap: .4rem; width: 100%; min-height: 44px; padding: .5rem .7rem;
  text-align: left; font: inherit; line-height: 1.6; color: var(--ac-fg); border: 1px solid var(--ac-border);
  border-radius: var(--ac-radius-sm); background: var(--ac-surface); cursor: pointer; }
.ak-opt[aria-disabled="true"] { cursor: default; }
.ak-opt.is-right { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.ak-opt.is-wrong { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.ak-why { display: block; margin-top: .2rem; font-size: .9rem; }
.ak-foot { display: flex; justify-content: flex-end; }
.ak-foot .ac-btn { min-height: 44px; }
.ak-chip[aria-disabled="true"] { cursor: default; opacity: .75; }
.ak-live { margin: 0; font-size: .9rem; line-height: 1.6; padding: .3rem .55rem; border-left: 3px solid var(--ac-ok); background: var(--ac-surface); border-radius: var(--ac-radius-sm); }
.ak-live[data-tone="bad"] { border-left-color: var(--ac-danger); }
.ak-live[data-tone="warn"] { border-left-color: var(--ac-warn); }
.ak-cmp { display: block; margin-top: .2rem; font-weight: 700; }
`;

function shuffle(a) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

const roll = () => Array.from({ length: MAX }, () => Math.random());

// 照目前的設定送 n 發。rolls[i] 決定第 i 發落到哪個來源；
// 那個來源認得參數就回照 schema 的 JSON，不認得就回 markdown 表格（呼叫一律不報錯）。
// 驗收「只看報錯」全部收下；「逐欄驗證」只收照 schema 的那幾發。
export function simulate(nSources, ignores, rolls, n, check) {
  const reqs = rolls.slice(0, n).map((r) => {
    const to = Math.min(nSources - 1, Math.floor(r * nSources));
    const good = !ignores[to];
    const kept = check === 'noerr' ? true : good;
    return { to, good, kept };
  });
  const kept = reqs.filter((q) => q.kept).length;
  const missed = reqs.filter((q) => q.kept && !q.good).length;
  const caught = reqs.filter((q) => !q.kept).length;
  const bad = reqs.filter((q) => !q.good).length;
  return { reqs, kept, missed, caught, bad };
}


export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  const validBatch = (b) => b === null || (b && Number.isInteger(b.n) && Number.isInteger(b.bad) && b.bad >= 1 && b.bad <= b.n);
  const store = ctx.persist('accept', {
    default: { guess: null, model: 'ultra', ignore: {}, n: 6, check: 'noerr', seen: false, seenBatch: null, picks: {} },
    validate: (v) => v && MODELS.some((m) => m.id === v.model) && CHECKS.some((c) => c.id === v.check)
      && Number.isInteger(v.n) && v.n >= 1 && v.n <= MAX
      && (v.guess === null || GUESS.some((g) => g.id === v.guess))
      && typeof v.seen === 'boolean' && validBatch(v.seenBatch) && (!v.seen || v.seenBatch)
      && v.ignore && typeof v.ignore === 'object' && v.picks && typeof v.picks === 'object',
    // 版本 2：舊存檔可能留著答案揭曉後才改的猜測，作廢一次。
    version: 2,
  });
  let st = store.get();
  const save = () => store.set(st);
  let rolls = roll();
  // 剛動過哪一個控制項（'model'｜'src'｜'n'｜'check'｜'send'）；答案剛揭曉的那一下，對照句放在它正下方。不存檔。
  let last = null;
  let lastRow = -1; // 剛切的是第幾個來源（結論行放在那一列正下方）
  let justRevealed = false;
  const quizTouched = () => QUIZ.some((qz) => Array.isArray(st.picks[qz.id]) && st.picks[qz.id].length > 0);
  const locked = () => st.seen || quizTouched();
  const guessOrder = shuffle(GUESS);
  const orders = Object.fromEntries(QUIZ.map((qz) => [qz.id, shuffle(qz.options)]));
  const model = () => MODELS.find((m) => m.id === st.model);
  const ignoreList = (m) => m.sources.map((_, i) => !!st.ignore[`${m.id}:${i}`]);

  el.append(h('style', {}, CSS));

  // 動了控制項：重畫，並把剛動的那一項留在畫面上原本的位置（上面的文字變長時不會把它推走）。
  function act(which, anchor) {
    last = which;
    const before = anchor ? anchor.getBoundingClientRect().top : 0;
    render();
    if (!anchor) return;
    const d = anchor.getBoundingClientRect().top - before;
    if (Math.abs(d) > 1) window.scrollBy(0, d);
  }

  // ① 先猜
  const guessBtns = guessOrder.map((g) => h('button', {
    type: 'button', class: 'ak-chip', 'data-id': g.id,
    onclick: () => { if (locked()) return; st.guess = g.id; last = null; save(); render(); },
  }, g.t));
  const guessMsg = h('p', { class: 'ak-note', 'aria-live': 'polite' });
  const guessBox = h('div', { class: 'ak-box' },
    h('p', { class: 'ak-h' }, '① 先猜：model 填 nemotron-3-ultra，它的三個來源裡，來源三不認得照 schema 輸出的參數，其他兩家認得。連送 6 發抽人物資料，驗收只看呼叫有沒有報錯。收下的裡面，會有幾發其實不是合格的 JSON？'),
    h('div', { class: 'ak-guess', role: 'group', 'aria-label': '你的猜測' }, guessBtns),
    guessMsg);

  // ② 動手調
  const modelPick = choiceGroup(MODELS.map((m) => ({ id: m.id, label: m.name, badge: m.kind })), {
    label: 'model 填哪個名字', value: st.model,
    onChange: (id) => { if (!id) return; st.model = id; save(); lastRow = -1; buildSources(); act('model', modelPick.el); },
  });
  const srcEl = h('div', { class: 'ak-src' });
  function buildSources() {
    const m = model();
    srcEl.replaceChildren(...m.sources.map((name, i) => {
      const key = `${m.id}:${i}`;
      const g = choiceGroup([{ id: 'yes', label: '認得' }, { id: 'no', label: '不認得' }], {
        label: `${name}認不認得照 schema 輸出的參數`, variant: 'seg', value: st.ignore[key] ? 'no' : 'yes',
        onChange: (id) => {
          if (!id) return;
          st.ignore[key] = id === 'no'; save(); lastRow = i;
          act('src', srcEl.querySelectorAll('.ak-src-row')[i]);
        },
      });
      return h('div', { class: 'ak-src-row' }, h('span', { class: 'ak-src-name' }, name), g.el);
    }));
  }
  buildSources();

  const nVal = h('span', { class: 'ak-nval', 'aria-hidden': 'true' });
  const nInput = h('input', { type: 'range', min: 1, max: MAX, step: 1, value: st.n, 'aria-label': '連送幾發' });
  const nRow = h('div', { class: 'ak-n' });
  const setN = (v) => {
    const n = Math.max(1, Math.min(MAX, Math.round(Number(v) || 1)));
    st.n = n; nInput.value = String(n); save(); act('n', nRow);
  };
  nInput.addEventListener('input', () => setN(nInput.value), { signal: ctx.signal });
  const minus = h('button', { type: 'button', class: 'ak-step', 'aria-label': '少送一發', onclick: () => setN(st.n - 1) }, '−');
  const plus = h('button', { type: 'button', class: 'ak-step', 'aria-label': '多送一發', onclick: () => setN(st.n + 1) }, '＋');
  nRow.append(minus, nInput, plus, nVal);

  const checkPick = choiceGroup(CHECKS, {
    label: '驗收方式', variant: 'seg', value: st.check,
    onChange: (id) => { if (!id) return; st.check = id; save(); act('check', checkPick.el); },
  });

  const sendBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { rolls = roll(); act('send', sendBtn); } }, '再送一次');

  // 每個控制項正下方的一行整體結論（手機上不用往下捲）
  const live = () => h('p', { class: 'ak-live', 'aria-live': 'polite' });
  const modelLine = live();
  const srcLine = live();
  const nLine = live();
  const checkLine = live();
  const sendLine = live();

  const sumEl = h('dl', { class: 'ak-sum', 'aria-live': 'polite' });
  const msg = h('p', { class: 'ak-msg', 'aria-live': 'polite' });
  const reqsEl = h('ol', { class: 'ak-reqs', 'aria-label': '每一發落到哪個來源、拿到什麼、收下還是退回' });
  const workBox = h('div', { class: 'ak-box' },
    h('p', { class: 'ak-h' }, '② 動手調：選模型名、設定每個來源認不認得參數、調送出幾發、換驗收方式'),
    h('div', { class: 'ak-ctl' },
      h('div', { class: 'ak-item' }, h('span', { class: 'ak-lab' }, 'model 填哪個名字'), modelPick.el, modelLine),
      h('div', { class: 'ak-item' }, h('span', { class: 'ak-lab' }, '這個名字底下的來源，認不認得照 schema 輸出的參數'), srcEl),
      h('div', { class: 'ak-item' }, h('span', { class: 'ak-lab' }, '連送幾發抽人物資料'), nRow, nLine),
      h('div', { class: 'ak-item' }, h('span', { class: 'ak-lab' }, '驗收方式'), checkPick.el, checkLine),
      h('div', { class: 'ak-item' }, h('div', { class: 'ak-actions' }, sendBtn), sendLine)),
    sumEl, msg,
    h('p', { class: 'ak-lab' }, '每一發：落到哪個來源、拿到什麼、驗收結果'),
    reqsEl,
    h('p', { class: 'ak-note' }, '這是簡化的示意，不是實測：只照 03 節的規則算——每一發隨機落到這個名字底下的一個來源；那家認得參數，就回一行照 schema 的 JSON；不認得，gateway 會把參數悄悄拿掉，呼叫照樣不報錯，回的是一張欄位名自己取的 markdown 表格。哪家認得由你設定，課文沒寫 nemotron-3-ultra 是哪一家不認得。'));

  // ③ 兩題小題
  const quizBox = h('div', { class: 'ak-box' });

  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    store.reset(); st = store.get();
    rolls = roll();
    last = null;
    lastRow = -1;
    justRevealed = false;
    modelPick.set(st.model);
    checkPick.set(st.check);
    nInput.value = String(st.n);
    buildSources();
    render();
  } }, '重來');

  el.append(h('div', { class: 'ak' }, guessBox, workBox, quizBox, h('div', { class: 'ak-foot' }, reset)));

  function renderQuiz() {
    const items = QUIZ.map((qz, qi) => {
      const picks = Array.isArray(st.picks[qz.id]) ? st.picks[qz.id] : [];
      const solved = picks.some((k) => qz.options.find((o) => o.k === k)?.ok);
      const wrong = picks.filter((k) => !qz.options.find((o) => o.k === k)?.ok).length;
      // 答對，或錯了兩次（三個選項只剩正解）才把每個選項的解說與正解亮出來；第一次答錯只給提示。
      const open = solved || wrong >= 2;
      const right = qz.options.find((o) => o.ok);
      const opts = orders[qz.id].map((o) => {
        const picked = picks.includes(o.k);
        const cls = open ? (o.ok ? ' is-right' : (picked ? ' is-wrong' : '')) : (picked ? ' is-wrong' : '');
        const mark = open ? (o.ok ? (solved ? '✓' : '→') : (picked ? '✗' : '・')) : (picked ? '✗' : '○');
        const sr = open ? (o.ok ? (solved ? '正確：' : '正解：') : (picked ? '你選過，不對：' : '不是這個：')) : (picked ? '你選過，不對：' : '');
        return h('li', {}, h('button', {
          type: 'button', class: `ak-opt${cls}`, 'aria-disabled': open || picked ? 'true' : null,
          'data-k': `${qz.id}-${o.k}`,
          onclick: () => {
            if (open || picked) return;
            st.picks[qz.id] = [...picks, o.k];
            last = null;
            save();
            render();
            quizBox.querySelector(`[data-k="${qz.id}-${o.k}"]`)?.focus();
          },
        },
        h('span', { 'aria-hidden': 'true' }, mark),
        h('span', {},
          sr ? h('span', { class: 'ac-sr-only' }, sr) : null,
          o.t,
          open ? h('span', { class: 'ak-why' }, o.why) : null)));
      });
      let foot = null;
      if (!open && wrong === 1) foot = qz.hint;
      else if (!solved && wrong >= 2) foot = `兩次都不對，正解標出來了：「${right.t}」。這次是看過答案，不算答對。`;
      return h('div', { style: { display: 'grid', gap: '.4rem' } },
        h('p', {}, `${qi + 1}. ${qz.q}`),
        h('ul', { class: 'ak-opts' }, opts),
        foot ? h('p', { class: 'ak-note', 'aria-live': 'polite' }, foot) : null);
    });
    quizBox.replaceChildren(h('p', { class: 'ak-h' }, '③ 調完之後，回答兩個問題'), ...items);
  }

  function render() {
    const m = model();
    const ign = ignoreList(m);
    const nIgn = ign.filter(Boolean).length;
    const n = st.n;
    const sim = simulate(m.sources.length, ign, rolls, n, st.check);
    const many = m.sources.length > 1;

    nVal.textContent = `${n} 發`;
    nInput.setAttribute('aria-valuetext', `${n} 發`);

    // 先猜的對照：ultra、只有來源三不認得、只看報錯，而且這一批確實有落到來源三的。
    // 一定要讀者這一次動過控制項（last 有值）才算，一載入不算。
    justRevealed = false;
    if (last && !st.seen && m.id === 'ultra' && !ign[0] && !ign[1] && ign[2] && st.check === 'noerr' && sim.bad > 0) {
      st.seen = true;
      st.seenBatch = { n, bad: sim.bad };
      justRevealed = true;
    }
    save();

    const stat = (label, v, bad) => h('div', { class: `ak-stat${bad ? ' is-bad' : ''}` }, h('dt', {}, label), h('dd', {}, v));
    sumEl.replaceChildren(
      stat('送出', `${n} 發`),
      stat('呼叫報錯', '0 發'),
      stat('收下', `${sim.kept} 發`),
      stat('收下的裡面不合格', `${sim.missed} 發`, sim.missed > 0),
      stat('退回', `${sim.caught} 發`));

    reqsEl.replaceChildren(...sim.reqs.map((q, i) => {
      const r = q.good ? 'ok' : (q.kept ? 'missed' : 'caught');
      let verdict;
      if (st.check === 'noerr') verdict = q.good ? '沒報錯，收下' : '沒報錯，收下（其實不合格）';
      else verdict = q.good ? '四欄型別都對，收下' : '不是 JSON，退回';
      return h('li', { class: 'ak-req', 'data-r': r },
        h('span', { class: 'ak-req-n' }, `第 ${i + 1} 發 → ${m.sources[q.to]}`),
        h('span', { class: 'ak-req-out' }, q.good ? GOOD : BAD),
        h('span', { class: 'ak-req-v' }, verdict));
    }));

    const ignNames = m.sources.filter((_, s) => ign[s]).join('、');
    const okNames = m.sources.filter((_, s) => !ign[s]).join('、');
    const them = nIgn > 1 ? '它們' : '它';
    // 這一批不合格的實際落到哪幾個來源（照 simulate 的結果）
    const hitIdx = [...new Set(sim.reqs.filter((q) => !q.good).map((q) => q.to))].sort();
    const hitNames = hitIdx.map((s) => m.sources[s]).join('、');
    const landed = sim.bad > 1 ? (hitIdx.length > 1 ? `它們分別落到${hitNames}` : `它們都落到${hitNames}`) : `它落到${hitNames}`;
    const justN = (k) => (k > 1 ? '剛好都' : '剛好');
    const more = n < MAX;

    // 控制項正下方的一行整體結論
    let overall;
    let checkHead = ''; // 結論開頭的驗收方式（驗收方式那一行不重複寫）
    let tone = 'ok';
    if (nIgn === 0) {
      overall = `${many ? '每家都認得' : '唯一的來源認得'} → ${n} 發都照 schema，兩種驗收都收下 ${n} 發`;
    } else if (sim.bad === 0) {
      tone = 'warn';
      overall = `${ignNames}不認得，但這 ${n} 發${justN(n)}沒落到${them} → 收下 ${n} 發，${n > 1 ? '都合格' : '合格'}`;
    } else if (st.check === 'noerr') {
      tone = 'bad';
      checkHead = '只看報錯 → ';
      overall = sim.missed === sim.kept
        ? `收下 ${sim.kept} 發，${sim.kept > 1 ? '全部' : ''}其實是 markdown 表格（落到${hitNames}）`
        : `收下 ${sim.kept} 發，其中 ${sim.missed} 發其實是 markdown 表格（落到${hitNames}）`;
    } else if (sim.kept === 0) {
      tone = 'warn';
      checkHead = '逐欄驗證 → ';
      overall = `${n > 1 ? `${n} 發全部退回` : '這 1 發被退回'}（落到${hitNames}），收下 0 發`;
    } else {
      checkHead = '逐欄驗證 → ';
      overall = `收下 ${sim.kept} 發${sim.kept > 1 ? '都' : ''}合格，退回 ${sim.caught} 發（落到${hitNames}）`;
    }

    if (nIgn === 0) {
      msg.dataset.tone = 'ok';
      msg.textContent = many
        ? `這個名字底下每家都認得參數：${n} 發都是照 schema 的 JSON，兩種驗收方式的結果一模一樣。差別要在有一家不認得的時候才看得出來——把其中一家切成「不認得」。`
        : `${m.name} 只有一個來源，它認得參數：${n} 發都是照 schema 的 JSON，兩種驗收方式的結果一模一樣。差別要在它不認得的時候才看得出來——把它切成「不認得」。`;
    } else if (sim.bad === 0) {
      msg.dataset.tone = 'warn';
      msg.textContent = `${ignNames}不認得參數，可是這 ${n} 發${justN(n)}沒落到${them}，${n > 1 ? '全部合格' : '合格'}——看起來和每家都認得一模一樣。按「再送一次」${more ? '，或把發數調多' : ''}，看會不會落到${them}。`;
    } else if (st.check === 'noerr') {
      msg.dataset.tone = 'bad';
      msg.textContent = `收下 ${sim.kept} 發，${sim.missed === sim.kept ? (sim.kept > 1 ? '全部' : '') : `其中 ${sim.missed} 發`}其實是 markdown 表格，不是 JSON。${landed}：參數被悄悄拿掉，呼叫一樣沒報錯，所以「沒報錯」這個驗收擋不住。切到「逐欄驗證輸出型別」比比看。`;
    } else if (sim.kept === 0 && nIgn < m.sources.length) {
      msg.dataset.tone = 'warn';
      msg.textContent = `這 ${n} 發${justN(n)}落到${hitNames}，逐欄驗證${n > 1 ? '全部' : ''}退回。${okNames}認得參數，按「再送一次」${more ? '或把發數調多' : ''}，落到${okNames}的就會被收下。`;
    } else if (sim.kept === 0) {
      msg.dataset.tone = 'warn';
      msg.textContent = many
        ? `逐欄驗證把 ${n} 發全部退回：這個名字底下沒有一家照 schema，換一個模型名。`
        : `${m.name} 只有一個來源，它不認得參數時每一發都不照 schema，逐欄驗證全部退回。要換一個認得參數的模型。`;
    } else {
      msg.dataset.tone = 'ok';
      msg.textContent = `逐欄驗證把落到${hitNames}的 ${sim.caught} 發退回，收下的 ${sim.kept} 發每一欄型別都對。同樣的設定，只看報錯會把這 ${sim.caught} 發一起收下。`;
    }

    guessBtns.forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.id === st.guess));
      if (locked()) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
    });
    const g = GUESS.find((x) => x.id === st.guess);
    const lockNote = '猜測鎖住了；想從頭再猜，按最下面的「重來」。';
    // 揭曉那一批的實際數字（存在 seenBatch，之後再調也不會變）
    let reveal = '';
    let allSix = false;
    if (st.seen && st.seenBatch) {
      const { n: bn, bad: bb } = st.seenBatch;
      allSix = bn === 6 && bb === 6;
      reveal = `你調出的那一批送 ${bn} 發，${bb} 發落到來源三：回的是 markdown 表格，呼叫卻都沒報錯，所以全被收下；`
        + (bn - bb > 0 ? `其餘 ${bn - bb} 發落到來源一、二，照 schema。` : '這一批剛好沒有一發落到來源一、二。落到那兩家的會照 schema。')
        + '發數少時也可能剛好一發都沒落到來源三。';
    }
    if (!g && st.seen) {
      guessMsg.textContent = `你沒有先猜，就在下面試出了答案：收下的裡面不合格的，是落到來源三的那幾發。${reveal}${lockNote}`;
    } else if (!g && locked()) {
      guessMsg.textContent = `你沒有先猜，就在 ③ 作答了，${lockNote}下面照樣可以調。`;
    } else if (!g) {
      guessMsg.textContent = '猜一個再往下調；不猜也可以直接調。';
    } else if (!st.seen) {
      guessMsg.textContent = `你猜「${g.t}」。下面選 nemotron-3-ultra，只把來源三切成「不認得」，驗收選「只看呼叫有沒有報錯」，送到有幾發落在來源三，這裡就會對照你的猜測。`
        + (locked() ? `你已經在 ③ 作答過，${lockNote}` : '');
    } else {
      let head;
      if (g.id === 'some') head = `猜對了：${g.t}。`;
      else if (g.id === 'all' && allSix) head = `你猜「${g.t}」；這一批 6 發剛好全落到來源三，所以真的 6 發都不合格。不過那是剛好：不合格的是落到來源三的那幾發。`;
      else head = `你猜「${g.t}」；試出來是落到來源三的那幾發。`;
      guessMsg.textContent = head + reveal + `答案已經揭曉，${lockNote}`;
    }

    // 答案剛揭曉的那一下，對照句放在剛動的控制項正下方（手機上不用往上捲回 ①）
    let cmp = null;
    if (justRevealed) {
      if (!g) cmp = '① 的答案：不合格的是落到來源三的那幾發（你沒有先猜）。';
      else if (g.id === 'some') cmp = '對照 ① 的猜測：猜對了，不合格的是落到來源三的那幾發。';
      else if (g.id === 'all' && allSix) cmp = `對照 ① 的猜測：你猜「${g.t}」；這一批剛好 6 發全落到來源三。不合格的是落到來源三的那幾發。`;
      else cmp = `對照 ① 的猜測：你猜「${g.t}」；試出來是落到來源三的那幾發。`;
    }
    const checkName = CHECKS.find((c) => c.id === st.check).label;
    const checkLineText = checkHead ? `${checkName} → ${overall}` : `${checkName}：${overall}`;
    overall = checkHead + overall;
    const fill = (line, text, which) => {
      line.dataset.tone = tone;
      line.replaceChildren(text, cmp && last === which ? h('span', { class: 'ak-cmp' }, cmp) : '');
    };
    fill(modelLine, `${m.name}（${m.kind}）：${overall}`, 'model');
    fill(srcLine, sim.bad > 0 ? `${ignNames}不認得：${overall}` : overall, 'src');
    fill(nLine, `送 ${n} 發：${overall}`, 'n');
    fill(checkLine, checkLineText, 'check');
    fill(sendLine, `這一批：${overall}`, 'send');
    // 來源的結論行放在剛切的那一列正下方；沒切過就放在所有來源之後
    const rows = [...srcEl.querySelectorAll('.ak-src-row')];
    const after = last === 'src' && rows[lastRow] ? rows[lastRow] : rows[rows.length - 1];
    if (after && after.nextSibling !== srcLine) after.after(srcLine);

    renderQuiz();
  }

  render();
}
