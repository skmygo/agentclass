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
      { k: 'a', t: '不能，下一發可能落到不認得的那家', ok: true,
        why: '上面把送出的發數調成 1 試過：只要這一發沒落到不認得的來源，結果就和每家都認得一模一樣。照不照 schema 取決於每一發落到哪家，一發合格只代表那一發。' },
      { k: 'b', t: '能，第一發照做就代表參數有生效',
        why: '參數有沒有生效是看這一發落到的那家認不認得。換一發、落到另一家，參數可能就被悄悄拿掉了。' },
      { k: 'c', t: '能，沒報錯就代表每家都認得參數',
        why: '上面每一發呼叫都沒報錯，連回 markdown 表格的那幾發也是。參數被悄悄拿掉時，呼叫照樣不報錯。' },
    ],
  },
  {
    id: 'check',
    q: '一批抽好的資料要交給下一段程式用。哪一種驗收接得住「參數被悄悄拿掉」的那幾發？',
    options: [
      { k: 'a', t: '每一發都逐欄驗證型別，不合格的退回', ok: true,
        why: '上面切到「逐欄驗證輸出型別」時，回 markdown 表格的那幾發全被退回，收下的每一發四欄型別都對。' },
      { k: 'b', t: '每一發呼叫都沒有報錯，就整批收下',
        why: '上面切到「只看呼叫有沒有報錯」時，回 markdown 表格的那幾發也被收下，因為它們的呼叫都沒報錯。' },
      { k: 'c', t: '抽查第一發的欄位合格，就整批收下',
        why: '第一發合格只代表它落到的那家認得參數。其他發可能落到別家，要每一發都驗。' },
    ],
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
.ak .ac-choice__btn { min-height: 40px; min-width: 44px; }
.ak-guess { display: flex; flex-wrap: wrap; gap: .4rem; }
.ak-chip { min-height: 40px; padding: .35rem .8rem; border: 1px solid var(--ac-border); border-radius: 999px;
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
.ak-n input[type="range"] { flex: 1; min-width: 0; min-height: 36px; accent-color: var(--ac-accent); }
.ak-step { min-width: 40px; min-height: 40px; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm);
  background: var(--ac-surface); color: var(--ac-fg); font: inherit; font-size: 1.1rem; cursor: pointer; }
.ak-nval { min-width: 3.2rem; text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; }
.ak-actions { display: flex; flex-wrap: wrap; gap: .4rem; }
.ak-actions .ac-btn { min-height: 40px; }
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
  const store = ctx.persist('accept', {
    default: { guess: null, model: 'ultra', ignore: {}, n: 6, check: 'noerr', seen: false, picks: {} },
    validate: (v) => v && MODELS.some((m) => m.id === v.model) && CHECKS.some((c) => c.id === v.check)
      && Number.isInteger(v.n) && v.n >= 1 && v.n <= MAX
      && v.ignore && typeof v.ignore === 'object' && v.picks && typeof v.picks === 'object',
    version: 1,
  });
  let st = store.get();
  const save = () => store.set(st);
  let rolls = roll();
  const guessOrder = shuffle(GUESS);
  const orders = Object.fromEntries(QUIZ.map((qz) => [qz.id, shuffle(qz.options)]));
  const model = () => MODELS.find((m) => m.id === st.model);
  const ignoreList = (m) => m.sources.map((_, i) => !!st.ignore[`${m.id}:${i}`]);

  el.append(h('style', {}, CSS));

  // ① 先猜
  const guessBtns = guessOrder.map((g) => h('button', {
    type: 'button', class: 'ak-chip', 'data-id': g.id,
    onclick: () => { st.guess = g.id; save(); render(); },
  }, g.t));
  const guessMsg = h('p', { class: 'ak-note', 'aria-live': 'polite' });
  const guessBox = h('div', { class: 'ak-box' },
    h('p', { class: 'ak-h' }, '① 先猜：model 填 nemotron-3-ultra，它的三個來源裡，來源三不認得照 schema 輸出的參數，其他兩家認得。連送 6 發抽人物資料，驗收只看呼叫有沒有報錯。收下的裡面，會有幾發其實不是合格的 JSON？'),
    h('div', { class: 'ak-guess', role: 'group', 'aria-label': '你的猜測' }, guessBtns),
    guessMsg);

  // ② 動手調
  const modelPick = choiceGroup(MODELS.map((m) => ({ id: m.id, label: m.name, badge: m.kind })), {
    label: 'model 填哪個名字', value: st.model,
    onChange: (id) => { if (!id) return; st.model = id; save(); buildSources(); render(); },
  });
  const srcEl = h('div', { class: 'ak-src' });
  function buildSources() {
    const m = model();
    srcEl.replaceChildren(...m.sources.map((name, i) => {
      const key = `${m.id}:${i}`;
      const g = choiceGroup([{ id: 'yes', label: '認得' }, { id: 'no', label: '不認得' }], {
        label: `${name}認不認得照 schema 輸出的參數`, variant: 'seg', value: st.ignore[key] ? 'no' : 'yes',
        onChange: (id) => { if (!id) return; st.ignore[key] = id === 'no'; save(); render(); },
      });
      return h('div', { class: 'ak-src-row' }, h('span', { class: 'ak-src-name' }, name), g.el);
    }));
  }
  buildSources();

  const nVal = h('span', { class: 'ak-nval', 'aria-hidden': 'true' });
  const nInput = h('input', { type: 'range', min: 1, max: MAX, step: 1, value: st.n, 'aria-label': '連送幾發' });
  const setN = (v) => {
    const n = Math.max(1, Math.min(MAX, Math.round(Number(v) || 1)));
    st.n = n; nInput.value = String(n); save(); render();
  };
  nInput.addEventListener('input', () => setN(nInput.value), { signal: ctx.signal });
  const minus = h('button', { type: 'button', class: 'ak-step', 'aria-label': '少送一發', onclick: () => setN(st.n - 1) }, '−');
  const plus = h('button', { type: 'button', class: 'ak-step', 'aria-label': '多送一發', onclick: () => setN(st.n + 1) }, '＋');

  const checkPick = choiceGroup(CHECKS, {
    label: '驗收方式', variant: 'seg', value: st.check,
    onChange: (id) => { if (!id) return; st.check = id; save(); render(); },
  });

  const sendBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { rolls = roll(); render(); } }, '再送一次');
  const sumEl = h('dl', { class: 'ak-sum', 'aria-live': 'polite' });
  const msg = h('p', { class: 'ak-msg', 'aria-live': 'polite' });
  const reqsEl = h('ol', { class: 'ak-reqs', 'aria-label': '每一發落到哪個來源、拿到什麼、收下還是退回' });
  const workBox = h('div', { class: 'ak-box' },
    h('p', { class: 'ak-h' }, '② 動手調：選模型名、設定每個來源認不認得參數、調送出幾發、換驗收方式'),
    h('div', { class: 'ak-ctl' },
      h('div', { class: 'ak-item' }, h('span', { class: 'ak-lab' }, 'model 填哪個名字'), modelPick.el),
      h('div', { class: 'ak-item' }, h('span', { class: 'ak-lab' }, '這個名字底下的來源，認不認得照 schema 輸出的參數'), srcEl),
      h('div', { class: 'ak-item' }, h('span', { class: 'ak-lab' }, '連送幾發抽人物資料'), h('div', { class: 'ak-n' }, minus, nInput, plus, nVal)),
      h('div', { class: 'ak-item' }, h('span', { class: 'ak-lab' }, '驗收方式'), checkPick.el),
      h('div', { class: 'ak-actions' }, sendBtn)),
    sumEl, msg,
    h('p', { class: 'ak-lab' }, '每一發：落到哪個來源、拿到什麼、驗收結果'),
    reqsEl,
    h('p', { class: 'ak-note' }, '這是簡化的示意，不是實測：只照 03 節的規則算——每一發隨機落到這個名字底下的一個來源；那家認得參數，就回一行照 schema 的 JSON；不認得，gateway 會把參數悄悄拿掉，呼叫照樣不報錯，回的是一張欄位名自己取的 markdown 表格。哪家認得由你設定，課文沒寫 nemotron-3-ultra 是哪一家不認得。'));

  // ③ 兩題小題
  const quizBox = h('div', { class: 'ak-box' });

  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    store.reset(); st = store.get();
    rolls = roll();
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
      const opts = orders[qz.id].map((o) => {
        const picked = picks.includes(o.k);
        const show = picked || solved;
        const cls = show ? (o.ok ? ' is-right' : (picked ? ' is-wrong' : '')) : '';
        const mark = show ? (o.ok ? '✓' : (picked ? '✗' : '・')) : '○';
        return h('li', {}, h('button', {
          type: 'button', class: `ak-opt${cls}`, 'aria-disabled': solved || picked ? 'true' : null,
          'data-k': `${qz.id}-${o.k}`,
          onclick: () => {
            if (solved || picked) return;
            st.picks[qz.id] = [...picks, o.k];
            save();
            renderQuiz();
            quizBox.querySelector(`[data-k="${qz.id}-${o.k}"]`)?.focus();
          },
        },
        h('span', { 'aria-hidden': 'true' }, mark),
        h('span', {},
          show ? h('span', { class: 'ac-sr-only' }, o.ok ? '正確：' : (picked ? '你選過，不對：' : '不是這個：')) : null,
          o.t,
          show ? h('span', { class: 'ak-why' }, o.why) : null)));
      });
      return h('div', { style: { display: 'grid', gap: '.4rem' } },
        h('p', {}, `${qi + 1}. ${qz.q}`),
        h('ul', { class: 'ak-opts' }, opts),
        picks.length && !solved ? h('p', { class: 'ak-note' }, '還不是這個，原因寫在你選的選項下面。可以回上面調調看，再選一個。') : null);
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

    // 先猜的對照：ultra、只有來源三不認得、只看報錯，而且這一批確實有落到來源三的
    if (m.id === 'ultra' && !ign[0] && !ign[1] && ign[2] && st.check === 'noerr' && sim.bad > 0) st.seen = true;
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
    if (nIgn === 0) {
      msg.dataset.tone = 'ok';
      msg.textContent = `這個名字底下每家都認得參數：${n} 發都是照 schema 的 JSON，兩種驗收方式的結果一模一樣。差別要在有一家不認得的時候才看得出來——把其中一家切成「不認得」。`;
    } else if (sim.bad === 0) {
      msg.dataset.tone = 'warn';
      msg.textContent = `${ignNames}不認得參數，可是這 ${n} 發${n > 1 ? '剛好都' : '剛好'}沒落到它，全部合格——看起來和每家都認得一模一樣。按「再送一次」，或把發數調多，看會不會落到它。`;
    } else if (st.check === 'noerr') {
      msg.dataset.tone = 'bad';
      msg.textContent = `收下 ${sim.kept} 發，其中 ${sim.missed} 發其實是 markdown 表格，不是 JSON。${sim.missed > 1 ? '它們都' : '它'}落到${ignNames}：參數被悄悄拿掉，呼叫一樣沒報錯，所以「沒報錯」這個驗收擋不住。切到「逐欄驗證輸出型別」比比看。`;
    } else if (sim.kept === 0 && nIgn < m.sources.length) {
      msg.dataset.tone = 'warn';
      msg.textContent = `這 ${n} 發${n > 1 ? '剛好都' : '剛好'}落到${ignNames}，逐欄驗證全部退回。其他來源認得參數，按「再送一次」或把發數調多，就會有照 schema 的被收下。`;
    } else if (sim.kept === 0) {
      msg.dataset.tone = 'warn';
      msg.textContent = many
        ? `逐欄驗證把 ${n} 發全部退回：這個名字底下沒有一家照 schema，換一個模型名。`
        : `${m.name} 只有一個來源，它不認得參數時每一發都不照 schema，逐欄驗證全部退回。要換一個認得參數的模型。`;
    } else {
      msg.dataset.tone = 'ok';
      msg.textContent = `逐欄驗證把落到${ignNames}的 ${sim.caught} 發退回，收下的 ${sim.kept} 發每一欄型別都對。同樣的設定，只看報錯會把這 ${sim.caught} 發一起收下。`;
    }

    guessBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === st.guess)));
    const g = GUESS.find((x) => x.id === st.guess);
    if (!g) {
      guessMsg.textContent = '猜一個再往下調；不猜也可以直接調。';
    } else if (!st.seen) {
      guessMsg.textContent = `你猜「${g.t}」。下面選 nemotron-3-ultra，只把來源三切成「不認得」，驗收選「只看呼叫有沒有報錯」，送到有幾發落在來源三，這裡就會對照你的猜測。`;
    } else {
      guessMsg.textContent = (g.id === 'some' ? `猜對了：${g.t}。` : `你猜「${g.t}」；試出來是落到來源三的那幾發。`)
        + '那幾發回的是 markdown 表格，呼叫卻都沒報錯，所以全被收下；落到另外兩家的照 schema。發數少時也可能剛好一發都沒落到來源三。';
    }

    renderQuiz();
  }

  render();
}
