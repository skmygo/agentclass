// 07 節：快取要留多久。讀者開關快取、調「伺服器說可以留多久」與「客戶端多久列一次清單」，
// 即時看到伺服器收到幾次、第 1 次列完後伺服器剛加的新工具，之後第幾次才出現在清單上。
// 規則只取自本單元 02 節：伺服器說「這份可以留 300 秒」，開快取的客戶端在時間內直接用手上那份，
// 實測連列三次伺服器只收到 1 次、沒開的收到 3 次。「過期了才再問伺服器」「剛好到時間就算過期」是簡化，
// 互動裡有一句話寫明這是簡化的示意，不是實測。不引入新的名詞、參數名。
// 兩題小題的選項每次載入都打亂，三個選項字數相近。

const CALLS = 6;
const TTLS = [1, 10, 30, 60, 120, 300, 600];
const GAPS = [0, 10, 30, 60, 100, 200, 300, 400];

const GUESS = [
  { id: 'next', t: '下一次列清單就看得到' },
  { id: 'expire', t: '手上那份過期後才看得到' },
  { id: 'reconnect', t: '要重新連線才看得到' },
];

const QUIZ = [
  {
    id: 'ttl',
    q: '你的工具清單一天會改好幾次，改了之後希望客戶端一分鐘內就看到；客戶端大約每 10 秒列一次清單。請 AI 開快取時，要它留多久比較合適？',
    options: [
      { k: 'a', t: '留 60 秒：還是省下大部分請求', ok: true,
        why: '新工具最晚 60 秒就看得到，合你要的一分鐘；每 10 秒列一次，6 次裡只打 1 次伺服器。上面調成「留 60 秒、每 10 秒列一次」就看得到。' },
      { k: 'b', t: '留 600 秒：省下的請求最多',
        why: '省得多，但手上那份要 600 秒才過期，新工具最晚要等 10 分鐘才看得到，超過你要的一分鐘。' },
      { k: 'c', t: '不開快取：開了就看不到新工具',
        why: '開了快取不會永遠看不到：手上那份一過期，客戶端就會再問伺服器。留得越久，只是看到得越晚。' },
    ],
  },
  {
    id: 'accept',
    q: '你請 AI 幫客戶端開快取。要看到什麼，才算證明快取真的有作用？',
    options: [
      { k: 'a', t: '開與沒開各連列三次，伺服器收到一次對三次', ok: true,
        why: '02 節的實測就是這樣對照：開快取的客戶端三次只打伺服器 1 次，沒開的打 3 次。並排比，才看得出省下了請求。' },
      { k: 'b', t: '客戶端連列三次清單，三次拿到的內容都一樣',
        why: '沒開快取也會三次都一樣：清單沒改，伺服器每次回的都相同。這看不出請求有沒有省下來。' },
      { k: 'c', t: '程式裡看得到快取已經打開，執行也沒有出錯',
        why: '打開了不代表有省到：上面試過，間隔比留的時間長，開了也一次都省不到。要看伺服器實際收到幾次。' },
    ],
  },
];

const CSS = `
.cq { display: grid; gap: .8rem; color: var(--ac-fg); }
.cq p { margin: 0; line-height: 1.7; }
.cq-box { display: grid; gap: .6rem; padding: .75rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius);
  background: var(--ac-bg-elev, var(--ac-surface)); min-width: 0; }
.cq-h { font-weight: 700; }
.cq .ac-choice__btn { min-height: 40px; min-width: 44px; }
.cq-guess { display: flex; flex-wrap: wrap; gap: .4rem; }
.cq-chip { min-height: 40px; padding: .35rem .8rem; border: 1px solid var(--ac-border); border-radius: 999px;
  background: var(--ac-surface); color: var(--ac-fg); font: inherit; font-size: .92rem; cursor: pointer; }
.cq-chip[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); font-weight: 700; }
.cq-chip:focus-visible, .cq-opt:focus-visible, .cq-step:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.cq-ctl { display: grid; gap: .7rem; }
.cq-ctl-item { display: grid; gap: .3rem; min-width: 0; }
.cq-lab { font-size: .9rem; color: var(--ac-fg-muted); }
.cq-lab b { color: var(--ac-fg); font-variant-numeric: tabular-nums; }
.cq-slide { display: grid; grid-template-columns: auto 1fr auto; gap: .5rem; align-items: center; }
.cq-slide input[type="range"] { width: 100%; min-height: 36px; accent-color: var(--ac-accent); }
.cq-step { min-width: 40px; min-height: 40px; padding: 0; }
.cq-rows { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.cq-row { display: grid; grid-template-columns: 9rem 1fr auto; gap: .2rem .6rem; align-items: center; padding: .45rem .6rem;
  border: 1px solid var(--ac-border); border-left-width: 4px; border-radius: var(--ac-radius-sm); background: var(--ac-surface);
  font-size: .9rem; line-height: 1.55; min-width: 0; }
.cq-row[data-hit="server"] { border-left-color: var(--ac-accent); }
.cq-row[data-hit="copy"] { border-left-color: var(--ac-border); }
.cq-when { font-variant-numeric: tabular-nums; color: var(--ac-fg-muted); }
.cq-new { white-space: nowrap; font-weight: 700; }
.cq-new[data-ok="true"] { color: var(--ac-ok); }
.cq-new[data-ok="false"] { color: var(--ac-danger); }
@container (max-width: 30rem) { .cq-row { grid-template-columns: 1fr auto; } .cq-when { grid-column: 1 / -1; } }
.cq-bars { display: grid; gap: .35rem; }
.cq-bar { display: grid; grid-template-columns: 6.5rem 1fr 3.2rem; gap: .5rem; align-items: center; font-size: .9rem; }
.cq-track { height: 14px; border-radius: 7px; background: var(--ac-surface); border: 1px solid var(--ac-border); overflow: hidden; }
.cq-fill { height: 100%; background: var(--ac-accent); transition: width .2s; }
.cq-fill.is-base { background: var(--ac-fg-muted); }
.cq-num { text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; }
@media (prefers-reduced-motion: reduce) { .cq-fill { transition: none; } }
.cq-msg { padding: .55rem .7rem; border-radius: var(--ac-radius-sm); border: 1px solid var(--ac-border); line-height: 1.7; }
.cq-msg[data-tone="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.cq-msg[data-tone="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.cq-msg[data-tone="warn"] { border-color: var(--ac-warn); background: var(--ac-warn-soft, var(--ac-surface)); }
.cq-note { font-size: .85rem; color: var(--ac-fg-muted); }
.cq-opts { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.cq-opt { display: grid; grid-template-columns: 1.3rem 1fr; gap: .4rem; width: 100%; min-height: 44px; padding: .5rem .7rem;
  text-align: left; font: inherit; line-height: 1.6; color: var(--ac-fg); border: 1px solid var(--ac-border);
  border-radius: var(--ac-radius-sm); background: var(--ac-surface); cursor: pointer; }
.cq-opt[aria-disabled="true"] { cursor: default; }
.cq-opt.is-right { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.cq-opt.is-wrong { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.cq-why { display: block; margin-top: .2rem; font-size: .9rem; }
.cq-foot { display: flex; justify-content: flex-end; }
`;

function shuffle(a) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

const fmtSec = (s) => (s >= 60 && s % 60 === 0 ? `${s} 秒（${s / 60} 分鐘）` : `${s} 秒`);

// 照目前的設定列 6 次清單。伺服器在第 1 次列完之後加了一個新工具。
export function simulate(cache, ttl, gap) {
  let at = null;       // 手上那份是第幾秒拿的
  let copyNew = false; // 手上那份有沒有新工具
  const rows = [];
  for (let i = 0; i < CALLS; i += 1) {
    const t = i * gap;
    const serverHasNew = i >= 1;
    if (!cache || at === null || t - at >= ttl) {
      at = t;
      copyNew = serverHasNew;
      rows.push({ t, hit: 'server', sees: serverHasNew, left: null });
    } else {
      rows.push({ t, hit: 'copy', sees: copyNew, left: ttl - (t - at) });
    }
  }
  const hits = rows.filter((r) => r.hit === 'server').length;
  const firstSee = rows.findIndex((r, i) => i >= 1 && r.sees);
  const missed = rows.some((r, i) => i >= 1 && !r.sees);
  return { rows, hits, firstSee, missed };
}

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  const store = ctx.persist('cache', {
    default: { guess: null, cache: false, ttl: 5, gap: 3, seenMiss: false, seenLate: false, seenNoSave: false, picks: {} },
    validate: (v) => v && typeof v.cache === 'boolean'
      && Number.isInteger(v.ttl) && v.ttl >= 0 && v.ttl < TTLS.length
      && Number.isInteger(v.gap) && v.gap >= 0 && v.gap < GAPS.length
      && v.picks && typeof v.picks === 'object',
    version: 1,
  });
  let st = store.get();
  const save = () => store.set(st);
  const guessOrder = shuffle(GUESS);
  const orders = Object.fromEntries(QUIZ.map((qz) => [qz.id, shuffle(qz.options)]));

  el.append(h('style', {}, CSS));

  // ① 先猜
  const guessBtns = guessOrder.map((g) => h('button', {
    type: 'button', class: 'cq-chip', 'data-id': g.id,
    onclick: () => { st.guess = g.id; save(); render(); },
  }, g.t));
  const guessMsg = h('p', { class: 'cq-note', 'aria-live': 'polite' });
  const guessBox = h('div', { class: 'cq-box' },
    h('p', { class: 'cq-h' }, '① 先猜：客戶端開了快取，伺服器說清單可以留 300 秒。客戶端第 1 次列完清單後，伺服器加了一個新工具。客戶端之後再列，什麼時候看得到它？'),
    h('div', { class: 'cq-guess', role: 'group', 'aria-label': '你的猜測' }, guessBtns),
    guessMsg);

  // ② 調設定
  const cachePick = choiceGroup([{ id: 'on', label: '開' }, { id: 'off', label: '不開' }], {
    label: '客戶端開不開快取', variant: 'seg', value: st.cache ? 'on' : 'off',
    onChange: (id) => { if (!id) return; st.cache = id === 'on'; save(); render(); },
  });

  function slider(key, list, label) {
    const val = h('b', {});
    const input = h('input', { type: 'range', min: 0, max: list.length - 1, step: 1, value: st[key], 'aria-label': label });
    const set = (i) => { st[key] = Math.max(0, Math.min(list.length - 1, i)); input.value = st[key]; save(); render(); };
    input.addEventListener('input', () => set(Number(input.value)));
    const minus = h('button', { type: 'button', class: 'ac-btn ac-btn--sm cq-step', 'aria-label': `${label}：少一格`, onclick: () => set(st[key] - 1) }, '−');
    const plus = h('button', { type: 'button', class: 'ac-btn ac-btn--sm cq-step', 'aria-label': `${label}：多一格`, onclick: () => set(st[key] + 1) }, '＋');
    const wrap = h('div', { class: 'cq-ctl-item' },
      h('span', { class: 'cq-lab' }, `${label}：`, val),
      h('div', { class: 'cq-slide' }, minus, input, plus));
    return { wrap, input, val };
  }
  const ttlS = slider('ttl', TTLS, '伺服器說清單可以留多久');
  const gapS = slider('gap', GAPS, '客戶端多久列一次清單');

  const rowsEl = h('ol', { class: 'cq-rows', 'aria-label': '6 次列清單的結果' });
  const barsEl = h('div', { class: 'cq-bars', 'aria-label': '伺服器收到幾次' });
  const msg = h('p', { class: 'cq-msg', 'aria-live': 'polite' });
  const workBox = h('div', { class: 'cq-box' },
    h('p', { class: 'cq-h' }, '② 動手調：客戶端一共列 6 次清單，伺服器在第 1 次列完後加了一個新工具'),
    h('div', { class: 'cq-ctl' },
      h('div', { class: 'cq-ctl-item' }, h('span', { class: 'cq-lab' }, '客戶端開不開快取'), cachePick.el),
      ttlS.wrap, gapS.wrap),
    barsEl, msg, rowsEl,
    h('p', { class: 'cq-note' }, '這是簡化的示意，不是實測：只照「手上那份還沒過期就直接用，過期了才再問伺服器」這條規則算，剛好到時間就算過期。實測的數字只有 02 節那一組：開快取連列三次，伺服器收到 1 次；沒開收到 3 次。'));

  // ③ 兩題小題
  const quizBox = h('div', { class: 'cq-box' });

  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    store.reset(); st = store.get();
    cachePick.set(st.cache ? 'on' : 'off');
    ttlS.input.value = st.ttl; gapS.input.value = st.gap;
    render();
  } }, '重來');

  el.append(h('div', { class: 'cq' }, guessBox, workBox, quizBox, h('div', { class: 'cq-foot' }, reset)));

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
          type: 'button', class: `cq-opt${cls}`, 'aria-disabled': solved || picked ? 'true' : null,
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
          show ? h('span', { class: 'cq-why' }, o.why) : null)));
      });
      return h('div', { style: { display: 'grid', gap: '.4rem' } },
        h('p', {}, `${qi + 1}. ${qz.q}`),
        h('ul', { class: 'cq-opts' }, opts),
        picks.length && !solved ? h('p', { class: 'cq-note' }, '還不是這個，原因寫在你選的選項下面。可以回上面調一調，再選一個。') : null);
    });
    quizBox.replaceChildren(h('p', { class: 'cq-h' }, '③ 調完之後，回答兩個問題'), ...items);
  }

  function render() {
    const ttl = TTLS[st.ttl];
    const gap = GAPS[st.gap];
    const sim = simulate(st.cache, ttl, gap);

    ttlS.val.textContent = fmtSec(ttl);
    ttlS.input.setAttribute('aria-valuetext', fmtSec(ttl));
    gapS.val.textContent = gap === 0 ? '一次接一次，中間不停' : `每 ${fmtSec(gap)}`;
    gapS.input.setAttribute('aria-valuetext', gapS.val.textContent);

    // 記下讀者試過的翻轉
    if (st.cache && sim.missed) st.seenMiss = true;
    if (st.cache && sim.missed && sim.firstSee > 1) st.seenLate = true;
    if (st.cache && sim.hits === CALLS) st.seenNoSave = true;
    save();

    // 長條：這個設定 vs 不開快取
    const bar = (label, n, base) => h('div', { class: 'cq-bar' },
      h('span', {}, label),
      h('span', { class: 'cq-track', 'aria-hidden': 'true' },
        h('span', { class: `cq-fill${base ? ' is-base' : ''}`, style: { width: `${(n / CALLS) * 100}%`, display: 'block' } })),
      h('span', { class: 'cq-num' }, `${n} 次`));
    barsEl.replaceChildren(
      h('p', { class: 'cq-lab' }, '伺服器收到幾次清單請求（6 次裡）'),
      bar('這個設定', sim.hits, false),
      bar('不開快取', CALLS, true));

    // 每一次
    rowsEl.replaceChildren(...sim.rows.map((r, i) => {
      const what = r.hit === 'server'
        ? '問伺服器，拿一份新的'
        : `用手上那份（還剩 ${r.left} 秒過期）`;
      const newCell = i === 0
        ? h('span', { class: 'cq-new' }, '新工具還沒加')
        : h('span', { class: 'cq-new', 'data-ok': String(r.sees) }, r.sees ? '✓ 看得到新工具' : '✗ 看不到新工具');
      return h('li', { class: 'cq-row', 'data-hit': r.hit },
        h('span', { class: 'cq-when' }, `第 ${i + 1} 次・第 ${r.t} 秒`),
        h('span', {}, what),
        newCell);
    }));

    // 說明
    const saved = CALLS - sim.hits;
    if (!st.cache) {
      msg.dataset.tone = 'warn';
      msg.textContent = '沒開快取：6 次都問伺服器，伺服器收到 6 次；新工具下一次列清單就看得到。把快取打開看看，同樣的間隔會變成怎樣。';
    } else if (sim.hits === CALLS) {
      msg.dataset.tone = 'bad';
      msg.textContent = `每兩次之間隔 ${gap} 秒，${gap === ttl ? '剛好等於' : '比'}伺服器說的 ${ttl} 秒${gap === ttl ? '' : '還長'}：每次要用時手上那份都已經過期，6 次全都問伺服器，跟沒開一樣，一次都沒省到。要省，得讓留的時間比列清單的間隔長。`;
    } else if (sim.firstSee < 0) {
      msg.dataset.tone = 'ok';
      msg.textContent = `6 次只問了伺服器 ${sim.hits} 次，省下 ${saved} 次。代價是：伺服器第 1 次之後加的新工具，這 6 次一次都沒出現——手上那份直到最後一次都還沒過期。留得越久，省得越多，新東西也越晚看到。把間隔拉長或把留的時間縮短，看新工具從第幾次出現。`;
    } else if (sim.missed) {
      msg.dataset.tone = 'ok';
      msg.textContent = `6 次只問了伺服器 ${sim.hits} 次，省下 ${saved} 次。新工具到第 ${sim.firstSee + 1} 次（第 ${sim.rows[sim.firstSee].t} 秒）才出現：在那之前用的都是手上那份，過期後再問伺服器才拿到新的。`;
    } else {
      msg.dataset.tone = 'ok';
      msg.textContent = `6 次只問了伺服器 ${sim.hits} 次，省下 ${saved} 次；這個間隔下，每次手上那份剛好都是加了新工具之後才拿的，所以每次都看得到。`;
    }

    // 猜測
    guessBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === st.guess)));
    if (!st.guess) {
      guessMsg.textContent = '猜一個再往下調；不猜也可以直接調。';
    } else if (!st.seenLate) {
      const g = GUESS.find((x) => x.id === st.guess);
      guessMsg.textContent = `你猜「${g.t}」。下面把快取打開、留 300 秒、每 60 秒列一次，看新工具第幾次才出現，這裡就會對照你的猜測。`;
    } else {
      const g = GUESS.find((x) => x.id === st.guess);
      guessMsg.textContent = (st.guess === 'expire' ? `猜對了：${g.t}。` : `你猜「${g.t}」；試出來是手上那份過期後才看得到。`)
        + '還沒過期時，客戶端直接用手上那份，不問伺服器，所以看不到新工具；一過期就再問伺服器，新工具跟著出現，不用重新連線。';
    }

    renderQuiz();
  }

  render();
}
