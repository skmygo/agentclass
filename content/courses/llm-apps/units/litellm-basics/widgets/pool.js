// 05 節：一家不通時，同名多來源和指名單一家差在哪。
// 讀者選模型名（兩個來源／三個來源／指名單一家），把每個來源切成「通」或「限流或出錯」，同時送 12 發，
// 即時看到 04 節那張分佈圖（每個來源各回了幾發、失敗幾發）、每一發有沒有換家。
// 規則只取自本單元 01 節：同一顆模型在幾個來源的額度掛在同一個名字下，隨機分流，一家撞牆（429／5xx）就換下一家；
// gemini-3.5-flash 是指名單一供應商。「換同名的下一個來源、全部不通才失敗」是簡化，不算延遲；
// 互動裡有一句話寫明這是簡化的示意，不是實測。ultra 的三個來源課文沒寫是哪三家，所以只標「來源一／二／三」。
// 兩題小題的選項每次載入都打亂，同一題三個選項字數相近。

const N = 12;

const MODELS = [
  { id: 'lightning', name: 'nemotron-3.5-lightning', kind: '兩個來源', sources: ['NIM', 'OpenRouter'] },
  { id: 'ultra', name: 'nemotron-3-ultra', kind: '三個來源', sources: ['來源一', '來源二', '來源三'] },
  { id: 'flash', name: 'gemini-3.5-flash', kind: '指名單一家', sources: ['Google'] },
];

const GUESS = [
  { id: 'none', t: '一發都不會失敗' },
  { id: 'half', t: '大約一半會失敗' },
  { id: 'all', t: '12 發全部失敗' },
];

const QUIZ = [
  {
    id: 'single',
    q: '你要看圖，只能指名 gemini-3.5-flash。照上面的示意規則，送出一批請求時它唯一的來源 Google 剛好限流，這批會怎樣？',
    options: [
      { k: 'a', t: '失敗，沒有同名的別家可換', ok: true,
        why: '它底下只有 Google 一個來源。上面把 Google 切成不通，12 發全是紅色失敗。指名單一家換來的是特定能力，代價是沒有備援。' },
      { k: 'b', t: '自動改送到 lightning 的來源',
        why: 'gateway 只在同一個模型名底下的來源之間換家；不同名字是不同的模型，不會替你換過去。' },
      { k: 'c', t: '照常成功，只是會慢一點',
        why: '上面切成不通時，12 發沒有一發成功。只有一個來源，就沒有別家可以接手。' },
    ],
  },
  {
    id: 'proof',
    q: '你請 AI 把一批請求改用 nemotron-3.5-lightning，要的是「一家限流時會自動換家」。看到哪一種結果，才算證明換家真的有用？',
    options: [
      { k: 'a', t: '一家限流那段時間，12 發全成功、來源全是另一家', ok: true,
        why: '上面試過：一家不通時，成功的 12 發在分佈圖上全擠到另一家，不通的那家是 0。全部成功、又看得到來源轉過去，才證明換過家。' },
      { k: 'b', t: '兩家都正常的時候，12 發全成功、兩家都分到幾發',
        why: '這證明有在輪替，但沒有一家不通，換家根本沒被用到。要在某一家不通的時候看，才知道另一家接不接得住。' },
      { k: 'c', t: 'AI 說換家已經設定好，程式跑起來也沒有報錯',
        why: '說了、沒報錯，都看不出換家有沒有發生。要看每個回應的 header 統計出來的分佈：哪個來源回了幾發。' },
    ],
  },
];

const CSS = `
.pl { display: grid; gap: .8rem; color: var(--ac-fg); }
.pl p { margin: 0; line-height: 1.7; }
.pl-box { display: grid; gap: .6rem; padding: .75rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius);
  background: var(--ac-bg-elev, var(--ac-surface)); min-width: 0; }
.pl-h { font-weight: 700; }
.pl .ac-choice__btn { min-height: 40px; min-width: 44px; }
.pl-guess { display: flex; flex-wrap: wrap; gap: .4rem; }
.pl-chip { min-height: 40px; padding: .35rem .8rem; border: 1px solid var(--ac-border); border-radius: 999px;
  background: var(--ac-surface); color: var(--ac-fg); font: inherit; font-size: .92rem; cursor: pointer; }
.pl-chip[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); font-weight: 700; }
.pl-chip:focus-visible, .pl-opt:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.pl-ctl { display: grid; gap: .7rem; }
.pl-ctl-item { display: grid; gap: .3rem; min-width: 0; }
.pl-lab { font-size: .9rem; color: var(--ac-fg-muted); }
.pl-lab b { color: var(--ac-fg); }
.pl-src { display: grid; gap: .45rem; }
.pl-src-row { display: flex; flex-wrap: wrap; align-items: center; gap: .3rem .7rem; }
.pl-src-name { min-width: 6.5rem; font-weight: 700; }
.pl-actions { display: flex; flex-wrap: wrap; gap: .4rem; }
.pl-actions .ac-btn { min-height: 40px; }
.pl-sum { display: flex; flex-wrap: wrap; gap: .3rem 1rem; font-size: .95rem; }
.pl-sum b { font-variant-numeric: tabular-nums; }
.pl-bars { display: grid; gap: .35rem; }
.pl-bar { display: grid; grid-template-columns: 6.5rem 1fr 2.6rem; gap: .5rem; align-items: center; font-size: .9rem; }
.pl-track { height: 14px; border-radius: 7px; background: var(--ac-surface); border: 1px solid var(--ac-border); overflow: hidden; }
.pl-fill { display: block; height: 100%; background: var(--ac-accent); transition: width .2s; }
.pl-fill.is-fail { background: var(--ac-danger); }
.pl-num { text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; }
@media (prefers-reduced-motion: reduce) { .pl-fill { transition: none; } }
.pl-reqs { display: grid; grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr)); gap: .35rem; margin: 0; padding: 0; list-style: none; }
.pl-req { display: grid; gap: .1rem; padding: .35rem .5rem; border: 1px solid var(--ac-border); border-left-width: 4px;
  border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .85rem; line-height: 1.5; min-width: 0; }
.pl-req[data-r="ok"] { border-left-color: var(--ac-accent); }
.pl-req[data-r="switch"] { border-left-color: var(--ac-warn); }
.pl-req[data-r="fail"] { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.pl-req-n { color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.pl-req-to { font-weight: 700; overflow-wrap: anywhere; }
.pl-msg { padding: .55rem .7rem; border-radius: var(--ac-radius-sm); border: 1px solid var(--ac-border); line-height: 1.7; }
.pl-msg[data-tone="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.pl-msg[data-tone="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.pl-msg[data-tone="warn"] { border-color: var(--ac-warn); background: var(--ac-warn-soft, var(--ac-surface)); }
.pl-note { font-size: .85rem; color: var(--ac-fg-muted); }
.pl-opts { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.pl-opt { display: grid; grid-template-columns: 1.3rem 1fr; gap: .4rem; width: 100%; min-height: 44px; padding: .5rem .7rem;
  text-align: left; font: inherit; line-height: 1.6; color: var(--ac-fg); border: 1px solid var(--ac-border);
  border-radius: var(--ac-radius-sm); background: var(--ac-surface); cursor: pointer; }
.pl-opt[aria-disabled="true"] { cursor: default; }
.pl-opt.is-right { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.pl-opt.is-wrong { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.pl-why { display: block; margin-top: .2rem; font-size: .9rem; }
.pl-foot { display: flex; justify-content: flex-end; }
`;

function shuffle(a) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

const roll = () => Array.from({ length: N }, () => Math.random());

// 照目前的設定送 12 發。rolls[i] 決定第 i 發一開始隨機分到哪個來源；
// 那個來源不通就依序換同名的下一個來源，全部不通才失敗。
export function simulate(sources, down, rolls) {
  const n = sources.length;
  const reqs = rolls.map((r) => {
    const first = Math.min(n - 1, Math.floor(r * n));
    for (let k = 0; k < n; k += 1) {
      const s = (first + k) % n;
      if (!down[s]) return { first, to: s, switched: k > 0 };
    }
    return { first, to: -1, switched: false };
  });
  const per = sources.map((_, s) => reqs.filter((q) => q.to === s).length);
  const fail = reqs.filter((q) => q.to < 0).length;
  const switched = reqs.filter((q) => q.switched).length;
  return { reqs, per, fail, switched };
}

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  const store = ctx.persist('pool', {
    default: { guess: null, model: 'lightning', down: {}, seenOneDown: false, picks: {} },
    validate: (v) => v && MODELS.some((m) => m.id === v.model)
      && v.down && typeof v.down === 'object' && v.picks && typeof v.picks === 'object',
    version: 1,
  });
  let st = store.get();
  const save = () => store.set(st);
  let rolls = roll();
  const guessOrder = shuffle(GUESS);
  const orders = Object.fromEntries(QUIZ.map((qz) => [qz.id, shuffle(qz.options)]));
  const model = () => MODELS.find((m) => m.id === st.model);
  const downList = (m) => m.sources.map((_, i) => !!st.down[`${m.id}:${i}`]);

  el.append(h('style', {}, CSS));

  // ① 先猜
  const guessBtns = guessOrder.map((g) => h('button', {
    type: 'button', class: 'pl-chip', 'data-id': g.id,
    onclick: () => { st.guess = g.id; save(); render(); },
  }, g.t));
  const guessMsg = h('p', { class: 'pl-note', 'aria-live': 'polite' });
  const guessBox = h('div', { class: 'pl-box' },
    h('p', { class: 'pl-h' }, '① 先猜：model 填 nemotron-3.5-lightning，它的兩個來源裡 NIM 正在限流、OpenRouter 正常。同時送 12 發，會有幾發失敗？'),
    h('div', { class: 'pl-guess', role: 'group', 'aria-label': '你的猜測' }, guessBtns),
    guessMsg);

  // ② 動手調
  const modelPick = choiceGroup(MODELS.map((m) => ({ id: m.id, label: m.name, badge: m.kind })), {
    label: 'model 填哪個名字', value: st.model,
    onChange: (id) => { if (!id) return; st.model = id; save(); buildSources(); render(); },
  });
  const srcEl = h('div', { class: 'pl-src' });
  function buildSources() {
    const m = model();
    srcEl.replaceChildren(...m.sources.map((name, i) => {
      const key = `${m.id}:${i}`;
      const g = choiceGroup([{ id: 'up', label: '通' }, { id: 'down', label: '限流或出錯' }], {
        label: `${name} 的狀態`, variant: 'seg', value: st.down[key] ? 'down' : 'up',
        onChange: (id) => { if (!id) return; st.down[key] = id === 'down'; save(); render(); },
      });
      return h('div', { class: 'pl-src-row' }, h('span', { class: 'pl-src-name' }, name), g.el);
    }));
  }
  buildSources();

  const sendBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { rolls = roll(); render(); } }, '再同時送 12 發');
  const sumEl = h('p', { class: 'pl-sum', 'aria-live': 'polite' });
  const barsEl = h('div', { class: 'pl-bars' });
  const msg = h('p', { class: 'pl-msg', 'aria-live': 'polite' });
  const reqsEl = h('ol', { class: 'pl-reqs', 'aria-label': '12 發各自落在哪個來源' });
  const workBox = h('div', { class: 'pl-box' },
    h('p', { class: 'pl-h' }, '② 動手調：選一個模型名，把來源切成通或不通，看同時送出的 12 發落在哪裡'),
    h('div', { class: 'pl-ctl' },
      h('div', { class: 'pl-ctl-item' }, h('span', { class: 'pl-lab' }, 'model 填哪個名字'), modelPick.el),
      h('div', { class: 'pl-ctl-item' }, h('span', { class: 'pl-lab' }, '這個名字底下的來源，現在通不通'), srcEl),
      h('div', { class: 'pl-actions' }, sendBtn)),
    sumEl, barsEl, msg,
    h('p', { class: 'pl-lab' }, '每一發：一開始隨機分到哪個來源、最後由誰回'),
    reqsEl,
    h('p', { class: 'pl-note' }, '這是簡化的示意，不是實測：只照 01 節那條規則算——每一發隨機分到這個名字底下的一個來源，那個來源限流或出錯就換同名的下一個來源，全部不通才算失敗；不算每一發要等多久。nemotron-3-ultra 的三個來源課文沒寫是哪三家，這裡只標來源一、二、三。'));

  // ③ 兩題小題
  const quizBox = h('div', { class: 'pl-box' });

  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    store.reset(); st = store.get();
    rolls = roll();
    modelPick.set(st.model);
    buildSources();
    render();
  } }, '重來');

  el.append(h('div', { class: 'pl' }, guessBox, workBox, quizBox, h('div', { class: 'pl-foot' }, reset)));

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
          type: 'button', class: `pl-opt${cls}`, 'aria-disabled': solved || picked ? 'true' : null,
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
          show ? h('span', { class: 'pl-why' }, o.why) : null)));
      });
      return h('div', { style: { display: 'grid', gap: '.4rem' } },
        h('p', {}, `${qi + 1}. ${qz.q}`),
        h('ul', { class: 'pl-opts' }, opts),
        picks.length && !solved ? h('p', { class: 'pl-note' }, '還不是這個，原因寫在你選的選項下面。可以回上面切切看，再選一個。') : null);
    });
    quizBox.replaceChildren(h('p', { class: 'pl-h' }, '③ 調完之後，回答兩個問題'), ...items);
  }

  function render() {
    const m = model();
    const down = downList(m);
    const nDown = down.filter(Boolean).length;
    const sim = simulate(m.sources, down, rolls);
    const ok = N - sim.fail;

    if (m.id === 'lightning' && down[0] && !down[1]) st.seenOneDown = true;
    save();

    sumEl.replaceChildren(
      h('span', {}, '成功 ', h('b', {}, `${ok}`), ` / ${N} 發`),
      h('span', {}, '中途換家 ', h('b', {}, `${sim.switched}`), ' 發'),
      h('span', {}, '失敗 ', h('b', {}, `${sim.fail}`), ' 發'));

    const bar = (label, n, fail) => h('div', { class: 'pl-bar' },
      h('span', {}, label),
      h('span', { class: 'pl-track', 'aria-hidden': 'true' },
        h('span', { class: `pl-fill${fail ? ' is-fail' : ''}`, style: { width: `${(n / N) * 100}%` } })),
      h('span', { class: 'pl-num' }, `${n} 發`));
    barsEl.replaceChildren(
      h('p', { class: 'pl-lab' }, '分佈圖：照每個回應的 header（記著是哪個來源回的）統計，失敗的也算進去'),
      ...m.sources.map((name, s) => bar(name + (down[s] ? '（不通）' : ''), sim.per[s], false)),
      bar('失敗', sim.fail, true));

    reqsEl.replaceChildren(...sim.reqs.map((q, i) => {
      const first = m.sources[q.first];
      let r = 'ok';
      let line;
      if (q.to < 0) { r = 'fail'; line = m.sources.length > 1 ? '全部不通，失敗' : `${first} 不通，失敗`; }
      else if (q.switched) { r = 'switch'; line = `${first} 不通 → ${m.sources[q.to]}`; }
      else line = `${first} 回`;
      return h('li', { class: 'pl-req', 'data-r': r },
        h('span', { class: 'pl-req-n' }, `第 ${i + 1} 發`),
        h('span', { class: 'pl-req-to' }, line));
    }));

    const many = m.sources.length > 1;
    const downNames = m.sources.filter((_, s) => down[s]).join('、');
    const upNames = m.sources.filter((_, s) => !down[s]).join('、');
    if (nDown === 0 && many) {
      msg.dataset.tone = 'ok';
      msg.textContent = `每個來源都通：12 發隨機分到 ${m.sources.length} 個來源，分佈圖上各有幾發，這就是 04 節用 header 統計出來的輪替。按「再同時送 12 發」，每個來源分到幾發會變，但一發都不會失敗。接著把其中一個來源切成「限流或出錯」看看。`;
    } else if (nDown === 0) {
      msg.dataset.tone = 'warn';
      msg.textContent = `${m.name} 是指名單一家：12 發全部由 ${m.sources[0]} 回，看起來一切正常。差別要在它不通的時候才看得出來——把 ${m.sources[0]} 切成「限流或出錯」。`;
    } else if (nDown === m.sources.length && many) {
      msg.dataset.tone = 'bad';
      msg.textContent = '這個名字底下的來源全部不通，沒有別家可換，12 發都失敗（紅色）。備援只在還有一家通的時候有用。';
    } else if (nDown === m.sources.length) {
      msg.dataset.tone = 'bad';
      msg.textContent = `${m.name} 只有 ${m.sources[0]} 一個來源：它不通時沒有別家可換，12 發全部失敗。換成 nemotron-3.5-lightning，同樣只讓一家不通，比比看。`;
    } else {
      msg.dataset.tone = 'ok';
      msg.textContent = `${downNames} 不通，原本分到它的 ${sim.switched} 發換到同名的另一家，12 發全部成功——你的程式碼一個字不用改。從成功與否看不出發生過什麼；看得出來的是分佈圖：${downNames} 那一欄是 0，全部擠到 ${upNames}。`;
    }

    guessBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === st.guess)));
    const g = GUESS.find((x) => x.id === st.guess);
    if (!g) {
      guessMsg.textContent = '猜一個再往下調；不猜也可以直接調。';
    } else if (!st.seenOneDown) {
      guessMsg.textContent = `你猜「${g.t}」。下面選 nemotron-3.5-lightning，把 NIM 切成「限流或出錯」、OpenRouter 留著「通」，這裡就會對照你的猜測。`;
    } else {
      guessMsg.textContent = (g.id === 'none' ? `猜對了：${g.t}。` : `你猜「${g.t}」；試出來是一發都不會失敗。`)
        + '分到 NIM 的那幾發被換到 OpenRouter，12 發全部由 OpenRouter 回。要兩家都不通才會失敗；只有一個來源的 gemini-3.5-flash，那一家不通就全部失敗。';
    }

    renderQuiz();
  }

  render();
}
