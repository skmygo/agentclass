// 05 節：把伺服器多開幾份（副本），由讀者決定每一發請求落到哪一台，看哪一種協定撐得住。
// 規則與數字只取自本單元前文：02 節表格（舊協定 6 發、新協定 3 發；舊協定握手後伺服器發 session id、之後每發都帶，
// 「只能回到發 session 的那台」；新協定沒有 session id、「任何一台」都能處理）、開頭互動（呼叫一次 add(1, 2)、副本 1–3 台）。
// 「有一發卡住，後面的就不發」是為了看清楚而做的簡化；互動裡有一句話寫明這是簡化的示意，不是實測。
// 請求的說明用白話，括號裡附上 02 節表格裡的名字，讓讀者對得上表格；不放新的名詞、參數。
// 兩題小題的選項每次載入都打亂，三個選項字數相近。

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
    options: [
      { k: 'a', t: '新協定：每一發自帶一切，落到哪台都能處理', ok: true,
        why: '剛才試過：新協定不管怎麼分，add 都拿得到 3。請求裡沒有 session id，哪一台都不必「認得」它。' },
      { k: 'b', t: '舊協定：副本開越多台，接得住的請求就越多',
        why: '剛才試過：舊協定只要有一發落到不是發 session id 的那台，就卡住。台數越多，每一發越容易落到別台。' },
      { k: 'c', t: '舊協定：先握手拿到 session id，之後換台不怕',
        why: 'session id 只有發它的那一台認得。02 節的表格：舊協定的請求只能回到發 session 的那台。' },
    ],
  },
  {
    id: 'accept',
    q: '你請 AI 把伺服器開成三台副本。要看到什麼，才算證明請求落到哪一台都沒問題？',
    options: [
      { k: 'a', t: '連續呼叫好幾次，三台都處理過，每次結果都對', ok: true,
        why: '要親眼看到請求真的落到每一台，而且每次都拿到對的結果，才證明換台也接得住。' },
      { k: 'b', t: '呼叫一次 add 拿到 3，代表三台都能正常處理',
        why: '剛才試過：舊協定只要每一發剛好落在同一台，也拿得到 3。一次成功，看不出請求有沒有換過台。' },
      { k: 'c', t: '確認三台副本都已經啟動，而且都在等待請求',
        why: '開起來不代表請求換台時還接得住。要看到請求真的落到每一台、而且結果都對。' },
    ],
  },
];

const CSS = `
.sp { display: grid; gap: .8rem; color: var(--ac-fg); }
.sp p { margin: 0; line-height: 1.7; }
.sp-box { display: grid; gap: .6rem; padding: .75rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius);
  background: var(--ac-bg-elev, var(--ac-surface)); min-width: 0; }
.sp-h { font-weight: 700; }
.sp .ac-choice__btn { min-height: 40px; min-width: 44px; }
.sp-guess { display: flex; flex-wrap: wrap; gap: .4rem; }
.sp-chip { min-height: 40px; padding: .35rem .8rem; border: 1px solid var(--ac-border); border-radius: 999px;
  background: var(--ac-surface); color: var(--ac-fg); font: inherit; font-size: .92rem; cursor: pointer; }
.sp-chip[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); font-weight: 700; }
.sp-chip:focus-visible, .sp-opt:focus-visible, .sp-quick:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.sp-ctl { display: flex; flex-wrap: wrap; gap: .6rem 1.2rem; align-items: center; }
.sp-ctl-item { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem; }
.sp-lab { font-size: .9rem; color: var(--ac-fg-muted); }
.sp-quicks { display: flex; flex-wrap: wrap; gap: .4rem; }
.sp-quick { min-height: 40px; }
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

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  const store = ctx.persist('split', {
    default: { proto: 'legacy', n: 1, land: { legacy: [0, 0, 0, 0, 0, 0], modern: [0, 0, 0] },
      guess: null, seenOldFail: false, seenNewSpread: false, picks: {} },
    validate: (v) => v && (v.proto === 'legacy' || v.proto === 'modern') && [1, 2, 3].includes(v.n)
      && v.land && okArr(v.land.legacy, 6) && okArr(v.land.modern, 3) && v.picks && typeof v.picks === 'object',
    version: 1,
  });
  let st = store.get();
  const save = () => store.set(st);
  const orders = Object.fromEntries(QUIZ.map((qz) => [qz.id, shuffle(qz.options)]));

  el.append(h('style', {}, CSS));

  // ① 先猜
  const guessBtns = GUESS.map((g) => h('button', {
    type: 'button', class: 'sp-chip', 'data-id': g.id,
    onclick: () => { st.guess = g.id; save(); render(); },
  }, g.t));
  const guessMsg = h('p', { class: 'sp-note', 'aria-live': 'polite' });
  const guessBox = h('div', { class: 'sp-box' },
    h('p', { class: 'sp-h' }, '① 先猜：開三台副本，每一發輪流落到 A、B、C。呼叫一次 add(1, 2)，哪一種協定拿得到 3？'),
    h('div', { class: 'sp-guess', role: 'group', 'aria-label': '你的猜測' }, guessBtns),
    guessMsg);

  // ② 分請求
  const protoPick = choiceGroup([{ id: 'legacy', label: '舊協定' }, { id: 'modern', label: '新協定' }], {
    label: '協定', variant: 'seg', value: st.proto,
    onChange: (id) => { if (!id) return; st.proto = id; save(); buildRows(); render(); },
  });
  const nPick = choiceGroup([{ id: '1', label: '1 台' }, { id: '2', label: '2 台' }, { id: '3', label: '3 台' }], {
    label: '副本數', variant: 'seg', value: String(st.n),
    onChange: (id) => {
      if (!id) return;
      st.n = Number(id);
      for (const p of ['legacy', 'modern']) st.land[p] = st.land[p].map((x) => Math.min(x, st.n - 1));
      save(); buildRows(); render();
    },
  });
  const setAll = (fn) => {
    st.land[st.proto] = st.land[st.proto].map((_, i) => fn(i));
    save(); buildRows(); render();
  };
  const quicks = h('div', { class: 'sp-quicks' },
    h('button', { type: 'button', class: 'ac-btn ac-btn--sm sp-quick', onclick: () => setAll(() => 0) }, '全部落在 A'),
    h('button', { type: 'button', class: 'ac-btn ac-btn--sm sp-quick', onclick: () => setAll((i) => i % st.n) }, '輪流落到每一台'),
    h('button', { type: 'button', class: 'ac-btn ac-btn--sm sp-quick', onclick: () => setAll(() => Math.floor(Math.random() * st.n)) }, '隨機分一次'));
  const rowsEl = h('ol', { class: 'sp-rows', 'aria-label': '每一發請求落到哪一台' });
  const res = h('div', { class: 'sp-res' });
  const srvEl = h('div', { class: 'sp-srv', 'aria-label': '每台副本處理了哪幾發' });
  const msg = h('p', { class: 'sp-msg', 'aria-live': 'polite' });
  const workBox = h('div', { class: 'sp-box' },
    h('p', { class: 'sp-h' }, '② 動手分：選協定和副本數，再決定每一發落到哪一台'),
    h('div', { class: 'sp-ctl' },
      h('div', { class: 'sp-ctl-item' }, h('span', { class: 'sp-lab' }, '協定'), protoPick.el),
      h('div', { class: 'sp-ctl-item' }, h('span', { class: 'sp-lab' }, '副本數'), nPick.el)),
    quicks, rowsEl, res, msg, srvEl,
    h('p', { class: 'sp-note' }, '這是簡化的示意，不是實測：請求數，和「舊協定只能回到發 session 的那台、新協定落到哪台都行」，取自 02 節的表格；「有一發卡住，後面的就不發」是為了看清楚而做的簡化。'));

  // ③ 兩題小題
  const quizBox = h('div', { class: 'sp-box' });

  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    store.reset(); st = store.get();
    protoPick.set(st.proto); nPick.set(String(st.n));
    buildRows(); render();
  } }, '重來');

  el.append(h('div', { class: 'sp' }, guessBox, workBox, quizBox, h('div', { class: 'sp-foot' }, reset)));

  // 每一發一列，列上有「落到哪一台」的按鈕組；協定或副本數變了才重建
  let rowEls = [];
  function buildRows() {
    const reqs = REQS[st.proto];
    const items = LETTERS.slice(0, st.n).map((L, i) => ({ id: String(i), label: L }));
    rowEls = reqs.map((r, i) => {
      const pick = choiceGroup(items, {
        label: `第 ${i + 1} 發落到哪一台`, variant: 'seg', value: String(st.land[st.proto][i]),
        onChange: (id) => { if (id == null) return; st.land[st.proto][i] = Number(id); save(); render(); },
      });
      const status = h('p', { class: 'sp-rs' });
      const li = h('li', { class: 'sp-row' },
        h('div', { class: 'sp-rt' },
          h('span', {}, `第 ${i + 1} 發：${r.t}`), ' ',
          h('span', { class: 'sp-rn' }, `（${r.n}）`)),
        h('div', { class: 'sp-pick' }, h('span', { class: 'sp-lab', 'aria-hidden': 'true' }, '落到'), pick.el),
        status);
      return { li, status };
    });
    rowsEl.replaceChildren(...rowEls.map((x) => x.li));
  }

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
          type: 'button', class: `sp-opt${cls}`, 'aria-disabled': solved || picked ? 'true' : null,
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
          show ? h('span', { class: 'sp-why' }, o.why) : null)));
      });
      return h('div', { style: { display: 'grid', gap: '.4rem' } },
        h('p', {}, `${qi + 1}. ${qz.q}`),
        h('ul', { class: 'sp-opts' }, opts),
        picks.length && !solved ? h('p', { class: 'sp-note' }, '還不是這個，原因寫在你選的選項下面。可以回上面再分一次，再選一個。') : null);
    });
    quizBox.replaceChildren(h('p', { class: 'sp-h' }, '③ 分完之後，回答兩個問題'), ...items);
  }

  function render() {
    const { proto, n } = st;
    const land = st.land[proto];
    const sim = simulate(proto, n, land);

    // 記下讀者試過的翻轉
    if (proto === 'legacy' && sim.stuck >= 0) st.seenOldFail = true;
    if (proto === 'modern' && sim.used.size >= 2) st.seenNewSpread = true;
    save();

    // 每一列
    sim.rows.forEach((x, i) => {
      rowEls[i].li.dataset.tone = x.tone;
      rowEls[i].status.textContent = `${x.tone === 'ok' ? '✓ ' : (x.tone === 'bad' ? '✗ ' : '… ')}${x.text}`;
    });

    // 結果
    const total = sim.rows.length;
    const done = sim.rows.filter((x) => x.tone === 'ok').length;
    res.replaceChildren(
      h('span', {}, `add(1, 2)：${sim.gotResult ? '拿到 3' : '沒拿到結果'}`),
      h('span', {}, `${total} 發裡通過 ${done} 發`));

    // 每台副本
    srvEl.replaceChildren(...LETTERS.slice(0, n).map((L, k) => {
      const handled = sim.rows.map((x, i) => (x.at === k && x.tone === 'ok' ? i + 1 : null)).filter(Boolean);
      const hasSid = proto === 'legacy' && sim.owner === k;
      return h('div', { class: `sp-s${hasSid ? ' has-sid' : ''}` },
        h('b', {}, `副本 ${L}${hasSid ? '（發了 session id）' : ''}`),
        handled.length ? `處理了第 ${handled.join('、')} 發` : '沒有處理任何一發');
    }));

    // 說明
    if (proto === 'legacy' && n === 1) {
      msg.dataset.tone = 'warn';
      msg.textContent = '只有一台：每一發都只能落在 A，session id 也是 A 發的，6 發都通，add 拿到 3。一台的時候看不出兩種協定的差別，把副本數改成 2 台或 3 台。';
    } else if (proto === 'legacy' && sim.stuck < 0) {
      msg.dataset.tone = 'warn';
      msg.textContent = `6 發剛好都落在副本 ${LETTERS[sim.owner]}，所以照樣通、拿到 3。這是因為每一發都回到發 session id 的那台；把其中一發改到別台看看。`;
    } else if (proto === 'legacy') {
      msg.dataset.tone = 'bad';
      msg.textContent = `第 ${sim.stuck + 1} 發落到副本 ${LETTERS[sim.rows[sim.stuck].at]}，可是 session id 是副本 ${LETTERS[sim.owner]} 發的。舊協定的請求只能回到發 session 的那台，這一發卡住，後面的都沒發出去。`
        + (sim.gotResult
          ? '這次 add 在卡住之前已經拿到 3，但整趟沒有走完。'
          : 'add 沒拿到結果。')
        + '切到新協定，用同樣的分法再試一次。';
    } else if (sim.used.size >= 2) {
      msg.dataset.tone = 'ok';
      msg.textContent = `3 發分別落在${[...sim.used].sort().map((k) => `副本 ${LETTERS[k]}`).join('、')}，每一發都自帶一切、不帶 session id，哪一台都能處理：add 拿到 3。這就是新協定可以放心多開副本的原因。`;
    } else {
      msg.dataset.tone = 'ok';
      msg.textContent = `3 發都落在副本 ${LETTERS[[...sim.used][0]]}，add 拿到 3。${n > 1 ? '把其中一發改到別台看看，結果會不會變。' : '把副本數改成 2 台或 3 台，再把請求分開看看。'}`;
    }

    // 猜測
    guessBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === st.guess)));
    if (!st.guess) {
      guessMsg.textContent = '猜一個再往下動手分；不猜也可以直接分。';
    } else if (!(st.seenOldFail && st.seenNewSpread)) {
      const g = GUESS.find((x) => x.id === st.guess);
      const todo = [
        st.seenOldFail ? null : '舊協定、把請求分到不同台',
        st.seenNewSpread ? null : '新協定、把請求分到不同台',
      ].filter(Boolean).join('，以及');
      guessMsg.textContent = `你猜「${g.t}」。還沒試過：${todo}。兩種都試過，這裡會對照你的猜測。`;
    } else {
      const g = GUESS.find((x) => x.id === st.guess);
      guessMsg.textContent = (st.guess === 'modern'
        ? `猜對了：${g.t}。`
        : `你猜「${g.t}」；試出來是只有新協定拿得到。`)
        + '舊協定輪流分到 A、B、C，第 2 發就落到不認得 session id 的副本 B，卡在握手之後；新協定每一發自帶一切，落到哪台都能處理。';
    }

    renderQuiz();
  }

  buildRows();
  render();
}
