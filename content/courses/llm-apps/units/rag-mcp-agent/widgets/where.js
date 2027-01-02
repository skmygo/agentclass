// 05 節：「回答店務問題前先查手冊」這句提醒寫在哪裡，兩條路線的模型讀不讀得到。
// 讀者用三個開關決定寫進哪裡（搜尋工具的說明書、伺服器說明、自己迴圈的 system prompt），
// 畫面即時列出「接自己寫的 agent 迴圈」與「接給 Claude Code」兩條路線的模型各讀得到哪幾句。
// 規則只取自本單元前文：
//   01 節：說明書（docstring）是給模型看的使用說明，跟著工具走；伺服器說明是整台伺服器的說明，客戶端「可以」拿去當 system prompt 的一部分。
//   02 節：自己寫的迴圈把 MCP 工具的說明轉成模型看得到的工具說明；system prompt 是迴圈自己放的。
//   04 節：接給 Claude Code 會看到兩個工具，不用寫任何 agent 迴圈，客戶端本身就是 agent。
// 伺服器說明要不要用由客戶端決定，課文沒有寫哪個客戶端一定會用，所以標成「不一定」。
// 只算「讀不讀得到」，不模擬模型會不會真的去查；互動裡有一句話寫明這是簡化的示意，不是實測。
// 兩題小題的選項每次載入都打亂，三個選項字數相近；答錯先給提示，選對才顯示全部解說。
// 「你試出來的」三項只在讀者動過開關後檢查（change()），一載入或只猜不會打勾。
// ① 的答案一揭曉（試出「只寫迴圈時 Claude Code 一處都讀不到」，或在 ③ 選過選項看了解說），猜題按鈕就鎖住，
// 事後改猜不會變成「猜對了」；要重猜只能按「全部重來」。揭曉的那一下，對照句也放在剛按的開關正下方（手機上看得到）。

const PLACES = [
  { id: 'doc', label: '搜尋工具的說明書' },
  { id: 'inst', label: '伺服器說明' },
  { id: 'sys', label: '自己迴圈的 system prompt' },
];

const ROUTES = [
  { id: 'loop', label: '接自己寫的 agent 迴圈（02 節）' },
  { id: 'cc', label: '接給 Claude Code（04 節）' },
];

// 某個地方寫了提醒時，某條路線的模型讀不讀得到：sure（一定）／maybe（不一定）／none（讀不到）
function reach(place, route) {
  if (place === 'doc') return 'sure';
  if (place === 'inst') return 'maybe';
  return route === 'loop' ? 'sure' : 'none';
}

const WHY = {
  doc: { sure: '說明書跟著搜尋工具走，接到哪裡，模型看到工具時就一起看到。' },
  inst: { maybe: '客戶端可以拿去當 system prompt 的一部分，要不要拿由客戶端決定。' },
  sys: {
    sure: '這是你的迴圈自己放進去的，模型每次都讀得到。',
    none: '這條路線沒有你寫的迴圈，你迴圈裡的 system prompt 根本沒被用到。',
  },
};

const GUESS = [
  { id: 'yes', t: '讀得到，提醒照樣在' },
  { id: 'no', t: '讀不到，一句都沒有' },
  { id: 'half', t: '讀得到，但不一定' },
];

const QUIZ = [
  {
    id: 'where',
    q: '「回答店務問題前先查手冊」這句，要讓兩條路線的模型都一定讀得到。照上面的試算，至少要寫進哪裡？',
    hint: '想一想：上面三個地方，哪一個打開後兩欄都標「一定讀得到」？可以回上面只開一個試試。',
    options: [
      { k: 'a', t: '搜尋工具的說明書', ok: true,
        why: '把上面只有「搜尋工具的說明書」選「寫進去」，總結那一行是「結果：兩條路線都一定讀得到這句提醒」。01 節：說明書是給模型看的使用說明，跟著工具走。' },
      { k: 'b', t: '只寫進伺服器說明',
        why: '把上面只有「伺服器說明」選「寫進去」，總結那一行是「結果：兩條路線都不一定讀得到」。01 節只說客戶端「可以」拿去用，沒說一定會用。' },
      { k: 'c', t: '迴圈的 system prompt',
        why: '把上面只有「自己迴圈的 system prompt」選「寫進去」，接給 Claude Code 那一欄寫「一處都讀不到」。04 節：那條路線不用寫你的迴圈。' },
    ],
  },
  {
    id: 'accept',
    q: '提醒原本只寫在迴圈的 system prompt。你請 AI 在伺服器這一邊也寫一份，迴圈那句先留著；它說改好了。要看到什麼，才算 Claude Code 那條路線也帶得到？',
    hint: '想一想：你要證明的是哪一條路線帶得到？在另一條路線上看到的結果，分得出是哪一句的功勞嗎？',
    options: [
      { k: 'a', t: '在 Claude Code 問一題店務，它先查了', ok: true,
        why: 'Claude Code 這條路線沒有你寫的迴圈；在那裡實際問一次，看到它先呼叫搜尋工具，才證明提醒是跟著伺服器走的。' },
      { k: 'b', t: '在自己的迴圈問一題店務，它先查了',
        why: '把上面「自己迴圈的 system prompt」選「寫進去」，不管另外兩個怎麼選，自己迴圈那一欄標題下面那一行都以「一定讀得到」開頭。在這條路線問，分不出是哪一句的功勞。' },
      { k: 'c', t: '打開伺服器程式，確認那一句寫進去了',
        why: '寫進哪一處差很多：把上面只有「伺服器說明」選「寫進去」，接給 Claude Code 那一欄只標「不一定」。光看有沒有寫，看不出那條路線的模型讀不讀得到。' },
    ],
  },
];

// 「你試出來的」三項：只在讀者動了開關之後檢查，一載入不會打勾
const TASKS = [
  { id: 'ccNone', t: '讓自己的迴圈讀得到、接給 Claude Code 那一欄卻一處都讀不到' },
  { id: 'bothMaybe', t: '讓兩欄都沒有「一定讀得到」、只剩「不一定」' },
  { id: 'flip', t: '只動一個開關，讓接給 Claude Code 那一欄從沒有「一定讀得到」翻成有' },
];

const CSS = `
.wh { display: grid; gap: .8rem; color: var(--ac-fg); }
.wh p { margin: 0; line-height: 1.7; }
.wh-box { display: grid; gap: .6rem; padding: .75rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius);
  background: var(--ac-bg-elev, var(--ac-surface)); min-width: 0; }
.wh-h { font-weight: 700; }
.wh .ac-choice { flex-wrap: wrap; }
.wh .ac-choice--seg .ac-choice__btn, .wh .ac-choice__btn { min-height: 44px; min-width: 4.5rem; }
.wh-guess { display: flex; flex-wrap: wrap; gap: .4rem; }
.wh-chip { min-height: 44px; padding: .35rem .8rem; border: 1px solid var(--ac-border); border-radius: 999px;
  background: var(--ac-surface); color: var(--ac-fg); font: inherit; font-size: .92rem; cursor: pointer; text-align: left;
  overflow-wrap: anywhere; }
.wh-chip[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); font-weight: 700; }
.wh-chip:focus-visible, .wh-opt:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.wh-ctl { display: grid; gap: .7rem; }
.wh-item { display: grid; gap: .3rem; min-width: 0; }
.wh-row { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem .6rem; }
.wh-lab { flex: 0 0 12rem; font-size: .92rem; }
@container (max-width: 30rem) { .wh-lab { flex-basis: 100%; } }
.wh-line { font-size: .88rem; color: var(--ac-fg-muted); line-height: 1.6; overflow-wrap: anywhere; }
.wh-cols { display: grid; grid-template-columns: 1fr 1fr; gap: .6rem; }
@container (max-width: 34rem) { .wh-cols { grid-template-columns: 1fr; } }
.wh-col { display: grid; gap: .4rem; align-content: start; padding: .6rem; border: 1px solid var(--ac-border);
  border-top-width: 4px; border-radius: var(--ac-radius-sm); background: var(--ac-surface); min-width: 0; }
.wh-col[data-tone="ok"] { border-top-color: var(--ac-ok); }
.wh-col[data-tone="warn"] { border-top-color: var(--ac-warn); }
.wh-col[data-tone="bad"] { border-top-color: var(--ac-danger); }
.wh-col-h { font-weight: 700; font-size: .95rem; }
.wh-col-sum { font-weight: 700; }
.wh-list { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.wh-li { display: grid; grid-template-columns: 1.3rem 1fr; gap: .3rem; font-size: .88rem; line-height: 1.6; }
.wh-li[data-s="none"], .wh-li[data-s="off"] { color: var(--ac-fg-muted); }
.wh-li[data-s="none"] .wh-name { text-decoration: line-through; }
.wh-li .wh-name { font-weight: 700; }
.wh-res { font-weight: 700; padding: .45rem .6rem; border-radius: var(--ac-radius-sm); border: 1px solid var(--ac-border); }
.wh-res[data-tone="ok"] { border-color: var(--ac-ok); }
.wh-res[data-tone="warn"] { border-color: var(--ac-warn); }
.wh-res[data-tone="bad"] { border-color: var(--ac-danger); }
.wh-msg { padding: .55rem .7rem; border-radius: var(--ac-radius-sm); border: 1px solid var(--ac-border); line-height: 1.7; }
.wh-msg[data-tone="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.wh-msg[data-tone="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.wh-msg[data-tone="warn"] { border-color: var(--ac-warn); background: var(--ac-warn-soft, var(--ac-surface)); }
.wh-note { font-size: .85rem; color: var(--ac-fg-muted); }
.wh-opts { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.wh-opt { display: grid; grid-template-columns: 1.3rem 1fr; gap: .4rem; width: 100%; min-height: 44px; padding: .5rem .7rem;
  text-align: left; font: inherit; line-height: 1.6; color: var(--ac-fg); border: 1px solid var(--ac-border);
  border-radius: var(--ac-radius-sm); background: var(--ac-surface); cursor: pointer; }
.wh-opt[aria-disabled="true"] { cursor: default; }
.wh-opt.is-right { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.wh-opt.is-wrong { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.wh-why { display: block; margin-top: .2rem; font-size: .9rem; }
.wh-foot { display: flex; justify-content: flex-end; }
.wh-foot .ac-btn { min-height: 44px; }
.wh-tasks { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.wh-task { display: grid; grid-template-columns: 1.3rem 1fr; gap: .3rem; font-size: .9rem; line-height: 1.6; }
.wh-task[data-done="false"] { color: var(--ac-fg-muted); }
.wh-task b { font-weight: 700; }
.wh-reveal { color: var(--ac-fg); font-weight: 700; }
.wh-chip[aria-disabled="true"] { cursor: default; opacity: .75; }
.wh-hint { margin: 0; font-size: .9rem; line-height: 1.7; padding: .4rem .6rem; border-left: 3px solid var(--ac-warn); background: var(--ac-surface); }
`;

function shuffle(a) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

// 照目前寫了哪些地方，算兩條路線各讀得到什麼
export function evaluate(on) {
  return ROUTES.map((r) => {
    const items = PLACES.map((p) => {
      if (!on[p.id]) return { place: p, s: 'off' };
      const s = reach(p.id, r.id);
      return { place: p, s, why: WHY[p.id][s] };
    });
    const sure = items.filter((x) => x.s === 'sure').length;
    const maybe = items.filter((x) => x.s === 'maybe').length;
    const tone = sure ? 'ok' : (maybe ? 'warn' : 'bad');
    return { route: r, items, sure, maybe, tone };
  });
}

const STATUS = { sure: '一定讀得到', maybe: '不一定', none: '讀不到', off: '沒寫' };

// 兩欄的整體結論（總結那一行用；開關下面那一行用去掉「結果：」的版本）
function summary(cols) {
  const [loop, cc] = cols;
  if (loop.sure > 0 && cc.sure > 0) return { tone: 'ok', text: '結果：兩條路線都一定讀得到這句提醒' };
  if (loop.sure > 0) {
    return cc.maybe
      ? { tone: 'warn', text: '結果：只有自己的迴圈一定讀得到；接給 Claude Code 時不一定' }
      : { tone: 'bad', text: '結果：只有自己的迴圈讀得到；接給 Claude Code 時一句都讀不到' };
  }
  if (loop.maybe) return { tone: 'warn', text: '結果：兩條路線都不一定讀得到' };
  return { tone: 'bad', text: '結果：兩條路線都讀不到這句提醒' };
}

const OFF_LINE = {
  doc: '沒寫：模型看到搜尋工具時，說明書裡沒有這句。',
  inst: '沒寫：伺服器說明裡沒有這句。',
  sys: '沒寫：你的迴圈沒有放這句。',
};

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  const emptyDone = () => ({ ccNone: false, bothMaybe: false, flip: null });
  const store = ctx.persist('where', {
    default: { on: { doc: false, inst: false, sys: false }, guess: null, done: emptyDone(), picks: {} },
    validate: (v) => v && v.on && PLACES.every((p) => typeof v.on[p.id] === 'boolean')
      && v.done && typeof v.done === 'object' && v.picks && typeof v.picks === 'object',
    version: 3,
  });
  let st = store.get();
  const save = () => store.set(st);
  const guessOrder = shuffle(GUESS);
  const orders = Object.fromEntries(QUIZ.map((qz) => [qz.id, shuffle(qz.options)]));

  el.append(h('style', {}, CSS));

  // ① 先猜
  const guessBtns = guessOrder.map((g) => h('button', {
    type: 'button', class: 'wh-chip', 'data-id': g.id,
    onclick: () => {
      if (guessLocked()) return;                      // 答案揭曉後猜測鎖住
      st.guess = g.id; lastReveal = null; save(); render();
    },
  }, g.t));
  const guessMsg = h('p', { class: 'wh-note', 'aria-live': 'polite' });
  const guessBox = h('div', { class: 'wh-box' },
    h('p', { class: 'wh-h' }, '① 先猜：「回答店務問題前先查手冊」這句，只寫在你自己迴圈的 system prompt 裡。同一台伺服器改接給 Claude Code 時，模型讀得到這句提醒嗎？'),
    h('div', { class: 'wh-guess', role: 'group', 'aria-label': '你的猜測' }, guessBtns),
    guessMsg);

  // ② 動手調：三組開關，每組正下方一行跟著變的結論
  const yesNo = [{ id: 'no', label: '沒寫' }, { id: 'yes', label: '寫進去' }];
  const picks = {};
  const lines = {};
  const revealLines = {};
  let lastReveal = null;                             // 剛才哪一個開關讓答案揭曉（只在那一下顯示對照句）

  // 答案看過了沒有：下面試出了答案，或在 ③ 選過選項（解說裡寫著答案）
  const quizSeen = () => QUIZ.some((qz) => Array.isArray(st.picks[qz.id]) && st.picks[qz.id].length > 0);
  const guessLocked = () => !!st.done.ccNone || quizSeen();

  function change(placeId, id) {
    if (!id) return;
    const v = id === 'yes';
    if (st.on[placeId] === v) return;                 // 按了已經選著的那一邊：狀態沒變，不算
    const before = evaluate(st.on);
    const wasRevealed = !!st.done.ccNone;
    st.on = { ...st.on, [placeId]: v };
    const after = evaluate(st.on);
    const [loop, cc] = after;
    if (loop.sure > 0 && cc.sure === 0 && cc.maybe === 0) st.done.ccNone = true;
    if (loop.sure === 0 && cc.sure === 0 && loop.maybe > 0 && cc.maybe > 0) st.done.bothMaybe = true;
    if (before[1].sure === 0 && cc.sure > 0) st.done.flip = placeId;
    lastReveal = !wasRevealed && st.done.ccNone ? placeId : null;
    save();
    render();
  }

  const ctlItems = PLACES.map((p) => {
    picks[p.id] = choiceGroup(yesNo, {
      label: `提醒寫不寫進${p.label}`, variant: 'seg', value: st.on[p.id] ? 'yes' : 'no',
      onChange: (id) => change(p.id, id),
    });
    lines[p.id] = h('p', { class: 'wh-line', 'aria-live': 'polite' });
    revealLines[p.id] = h('p', { class: 'wh-line wh-reveal', 'aria-live': 'polite', hidden: true });
    return h('div', { class: 'wh-item' },
      h('div', { class: 'wh-row' }, h('span', { class: 'wh-lab' }, p.label), picks[p.id].el),
      lines[p.id], revealLines[p.id]);
  });

  const res = h('p', { class: 'wh-res', 'aria-live': 'polite' });
  const colEls = ROUTES.map((r) => {
    const sum = h('p', { class: 'wh-col-sum' });
    const list = h('ul', { class: 'wh-list' });
    const col = h('div', { class: 'wh-col' }, h('p', { class: 'wh-col-h' }, r.label), sum, list);
    return { col, sum, list };
  });
  const msg = h('p', { class: 'wh-msg' });
  const taskHead = h('p', { class: 'wh-h' });
  const taskList = h('ul', { class: 'wh-tasks' });
  const taskMsg = h('p', { class: 'wh-note', 'aria-live': 'polite' });
  const workBox = h('div', { class: 'wh-box' },
    h('p', { class: 'wh-h' }, '② 動手調：這句提醒寫進哪幾個地方，看兩條路線的模型各讀得到什麼'),
    h('div', { class: 'wh-ctl' }, ctlItems),
    res,
    h('div', { class: 'wh-cols' }, colEls.map((c) => c.col)),
    msg,
    taskHead, taskList, taskMsg,
    h('p', { class: 'wh-note' }, '這是簡化的示意，不是實測：只照 01、02、04 節的說法算模型「讀不讀得到」這句提醒——說明書跟著工具走；伺服器說明是客戶端可以拿去用、不一定會用；system prompt 只在你自己的迴圈裡。它不模擬模型讀到之後會不會真的去查。'));

  // ③ 兩題小題
  const quizBox = h('div', { class: 'wh-box' });

  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    store.reset(); st = store.get(); lastReveal = null;
    PLACES.forEach((p) => picks[p.id].set(st.on[p.id] ? 'yes' : 'no'));
    render();
  } }, '全部重來');

  el.append(h('div', { class: 'wh' }, guessBox, workBox, quizBox, h('div', { class: 'wh-foot' }, reset)));

  function renderQuiz() {
    const items = QUIZ.map((qz, qi) => {
      const chosen = Array.isArray(st.picks[qz.id]) ? st.picks[qz.id] : [];
      const solved = chosen.some((k) => qz.options.find((o) => o.k === k)?.ok);
      const opts = orders[qz.id].map((o) => {
        const picked = chosen.includes(o.k);
        const show = picked || solved;
        const cls = show ? (o.ok ? ' is-right' : (picked ? ' is-wrong' : '')) : '';
        const mark = show ? (o.ok ? '✓' : (picked ? '✗' : '・')) : '○';
        return h('li', {}, h('button', {
          type: 'button', class: `wh-opt${cls}`, 'aria-disabled': solved || picked ? 'true' : null,
          'data-k': `${qz.id}-${o.k}`,
          onclick: () => {
            if (solved || picked) return;
            st.picks = { ...st.picks, [qz.id]: [...chosen, o.k] };
            save();
            render();
            quizBox.querySelector(`[data-k="${qz.id}-${o.k}"]`)?.focus();
          },
        },
        h('span', { 'aria-hidden': 'true' }, mark),
        h('span', {},
          show ? h('span', { class: 'ac-sr-only' }, o.ok ? '正確：' : (picked ? '你選過，不對：' : '不是這個：')) : null,
          o.t,
          show ? h('span', { class: 'wh-why' }, o.why) : null)));
      });
      const wrong = chosen.length > 0 && !solved;
      return h('div', { style: { display: 'grid', gap: '.4rem' } },
        h('p', {}, `${qi + 1}. ${qz.q}`),
        h('ul', { class: 'wh-opts' }, opts),
        wrong ? h('p', { class: 'wh-hint', 'aria-live': 'polite' },
          `還不是這個，原因寫在你選的選項下面。提示：${qz.hint}`) : null);
    });
    quizBox.replaceChildren(h('p', { class: 'wh-h' }, '③ 調完之後，回答兩個問題'), ...items);
  }

  function render() {
    const { on } = st;
    const cols = evaluate(on);
    const sm = summary(cols);
    const overall = sm.text.replace(/^結果：/, '');

    // 每組開關下面的一行：這一處在兩條路線各是什麼，加上目前的整體結果
    PLACES.forEach((p) => {
      lines[p.id].textContent = on[p.id]
        ? `寫進去了：這一處在自己的迴圈「${STATUS[reach(p.id, 'loop')]}」、在 Claude Code「${STATUS[reach(p.id, 'cc')]}」。整體：${overall}。`
        : `${OFF_LINE[p.id]}整體：${overall}。`;
    });

    // 兩欄
    cols.forEach((c, i) => {
      const e = colEls[i];
      e.col.dataset.tone = c.tone;
      e.sum.textContent = c.sure
        ? `一定讀得到：${c.sure} 處${c.maybe ? `；不一定：${c.maybe} 處` : ''}`
        : (c.maybe ? `沒有一處一定讀得到；不一定：${c.maybe} 處` : '一處都讀不到');
      e.list.replaceChildren(...c.items.map((x) => {
        const mark = { sure: '✓', maybe: '？', none: '✗', off: '・' }[x.s];
        return h('li', { class: 'wh-li', 'data-s': x.s },
          h('span', { 'aria-hidden': 'true' }, mark),
          h('span', {}, h('span', { class: 'wh-name' }, x.place.label), `：${STATUS[x.s]}${x.why ? `。${x.why}` : ''}`));
      }));
    });

    res.dataset.tone = sm.tone;
    res.textContent = sm.text;

    // 說明
    const onlySys = on.sys && !on.doc && !on.inst;
    if (!on.doc && !on.inst && !on.sys) {
      msg.dataset.tone = 'bad';
      msg.textContent = '哪裡都沒寫：兩條路線的模型都沒讀到「先查手冊」，要不要查只能自己猜。01 節：說明書寫清楚什麼情況該呼叫，模型的決策品質差很多。先把其中一個開關打開看看。';
    } else if (onlySys) {
      msg.dataset.tone = 'bad';
      msg.textContent = '只寫在你迴圈的 system prompt：自己迴圈那一欄讀得到，Claude Code 那一欄一句都沒有。04 節：接給 Claude Code 不用寫任何 agent 迴圈，你的 system prompt 在那條路線根本沒被用到。試試改開說明書。';
    } else if (on.doc) {
      msg.dataset.tone = 'ok';
      msg.textContent = on.sys
        ? '說明書寫了，兩條路線都一定讀得到。迴圈裡那句只對自己的迴圈有用；把它改回「沒寫」，兩欄照樣有「一定讀得到」——決定兩條路線都帶得到的，是說明書那一句。'
        : '說明書寫了，兩條路線都一定讀得到：這句跟著搜尋工具走，接到哪裡都帶得過去。'
          + (on.inst ? '伺服器說明那句是多一層，客戶端有拿去用時會多讀到一次。' : '要多一層，可以再寫進伺服器說明。');
    } else if (on.inst && !on.sys) {
      msg.dataset.tone = 'warn';
      msg.textContent = '只寫在伺服器說明：兩欄都是「不一定」。01 節說客戶端可以拿去當 system prompt 的一部分，沒說每個客戶端都會拿。要兩條路線都確定讀得到，再把說明書打開。';
    } else {
      msg.dataset.tone = 'warn';
      msg.textContent = '伺服器說明加上迴圈的 system prompt：自己迴圈那一欄一定讀得到，Claude Code 那一欄只剩「不一定」。要兩條路線都確定讀得到，把說明書打開。';
    }

    // 你試出來的（只看讀者動過開關之後記下的結果）
    const d = st.done;
    const flipPlace = PLACES.find((p) => p.id === d.flip);
    const doneOf = { ccNone: d.ccNone, bothMaybe: d.bothMaybe, flip: !!flipPlace };
    const n = TASKS.filter((t) => doneOf[t.id]).length;
    taskHead.textContent = `你試出來的：${n}／${TASKS.length} 項`;
    taskList.replaceChildren(...TASKS.map((t) => {
      let status = '還沒試出';
      if (doneOf[t.id]) {
        status = t.id === 'flip'
          ? `試出來了：你把「${flipPlace.label}」改成「寫進去」，那一欄就有了「一定讀得到」`
          : '試出來了';
      }
      return h('li', { class: 'wh-task', 'data-done': String(doneOf[t.id]) },
        h('span', { 'aria-hidden': 'true' }, doneOf[t.id] ? '✓' : '○'),
        h('span', {}, h('b', {}, t.t), `——${status}`));
    }));
    taskMsg.textContent = n === TASKS.length
      ? '三項都試出來了：三個地方裡，能讓接給 Claude Code 那一欄有「一定讀得到」的，只有說明書那一處。'
      : (n === 0 ? '動一動上面的開關，試出來的會在這裡打勾。' : `還差 ${TASKS.length - n} 項，繼續調上面的開關。`);

    // 猜測（答案揭曉後鎖住）
    const locked = guessLocked();
    guessBtns.forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.id === st.guess));
      if (locked) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
    });
    const g = GUESS.find((x) => x.id === st.guess);
    const tail = '那條路線沒有你寫的迴圈，迴圈裡的 system prompt 用不到；寫進跟著工具走的說明書，兩條路線才都帶得到。';
    const lockNote = '答案已經揭曉，猜測鎖住了；想從頭再猜，按最下面的「全部重來」。';
    let cmp = '';
    if (!g && !d.ccNone) {
      guessMsg.textContent = locked
        ? `你沒有先猜，就在 ③ 看過解說了，猜測鎖住了；想從頭再猜，按最下面的「全部重來」。`
        : '猜一個再往下調；不猜也可以直接調。';
    } else if (!g) {
      cmp = `你沒有先猜，就在下面試出了答案：只寫在迴圈的 system prompt 時，接給 Claude Code 那一欄一處都讀不到。${tail}`;
      guessMsg.textContent = `${cmp}${lockNote}`;
    } else if (!d.ccNone) {
      guessMsg.textContent = `你猜「${g.t}」。在下面只把「自己迴圈的 system prompt」選「寫進去」、其他兩個都「沒寫」，這裡就會對照你的猜測。`
        + (locked ? '你已經在 ③ 看過解說，猜測鎖住了。' : '');
    } else {
      cmp = (st.guess === 'no' ? `猜對了：${g.t}。` : `你猜「${g.t}」；試出來是接給 Claude Code 那一欄一處都讀不到。`) + tail;
      guessMsg.textContent = `${cmp}${lockNote}`;
    }

    // 揭曉的那一下，對照句也放在剛按的開關正下方
    PLACES.forEach((p) => {
      const show = lastReveal === p.id && !!cmp;
      revealLines[p.id].hidden = !show;
      revealLines[p.id].textContent = show ? `${g ? "對照 ① 的猜測" : "① 的答案"}：${cmp}` : "";
    });

    renderQuiz();
  }

  render();
}
