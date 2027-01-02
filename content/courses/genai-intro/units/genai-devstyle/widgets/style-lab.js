// 專案條件調整台：讀者先猜「算錯一眼看不出來時，還適合 vibe coding 嗎」，再用五個開關改變發票加總小工具的處境，
// 畫面即時顯示建議的做法（vibe coding／agentic engineering／spec-driven）、推它換站的條件、
// 要交給 AI 的東西、在哪裡驗收，以及一段可以直接貼給 AI 的交代。只改一個開關就換站時，說明看到了什麼、代表什麼。
// 規則只用課文：第 01 節 vibe 的安全邊界（自用、可重來、對錯一眼可辨；碰錢、碰資料、別人要接手維護就要往後走），
// 第 02 節（CLAUDE.md 寫硬性規則、把「做完」定義成測試通過這類可驗證的條件），
// 第 04 節（多人維護、合規要求越重越該先寫規格；規格在前、實作在後、驗收對規格）。
// 這是簡化的示意，不是實測，畫面上會說明。

const CONDS = [
  { id: 'self', label: '只有我自己用，改壞了重來就好', start: true },
  { id: 'eye', label: '算錯一眼看得出來', start: true },
  { id: 'money', label: '會碰到錢或別人的資料', start: false },
  { id: 'handoff', label: '之後有別人要接手、一起改', start: false },
  { id: 'rules', label: '有合規要求：每個行為都要對得上書面需求', start: false },
];
const START = Object.fromEntries(CONDS.map((c) => [c.id, c.start]));

const STATIONS = [
  {
    id: 'vibe', name: 'Vibe Coding', where: '第 01 節',
    give: '一段白話需求就夠了。',
    check: '每一輪自己跑一次，對一下結果（例如總額對不對）。',
  },
  {
    id: 'agentic', name: 'Agentic Engineering', where: '第 02 節',
    give: '需求，加上寫進 CLAUDE.md 的硬性規則，再講好「怎樣才算做完」（例如測試全部通過）。',
    check: '要它附上測試結果、確認全部通過，再自己試一兩次你要的行為。',
  },
  {
    id: 'spec', name: 'Spec-Driven', where: '第 04 節',
    give: '先寫成規格：每一條要求都附上可以驗證的情境，你看過再動工。需求改了，先改規格。',
    check: '對照規格一條一條看有沒有做到。',
  },
];

// 把五個開關排成一站：多人維護或合規要求 → spec-driven；離開 vibe 的安全邊界 → agentic engineering；否則 vibe coding。
function stationOf(on) {
  if (on.rules || on.handoff) return 'spec';
  if (!on.self || !on.eye || on.money) return 'agentic';
  return 'vibe';
}

// 每個「離開起點」的條件，為什麼會讓做法換站（只引課文的說法）
const WHY = {
  self: '不只你自己用：改壞了受影響的是別人，不再是「自用、可重來」（第 01 節）。',
  eye: '算錯一眼看不出來：vibe 靠的是每一輪看一眼就知道對不對；看不出來，就要先講好怎樣才算做完，用測試來驗（第 01、02 節）。',
  money: '碰到錢或別人的資料：改壞的代價變大，「能動」和「能上線」中間還差一段（第 01 節）。',
  handoff: '別人要接手、一起改：大家要對照同一份規格，改之前先改規格（第 04 節：多人維護越重，越該往這一站走）。',
  rules: '合規要求：每個行為都要對得上書面需求，正是「規格是唯一真相源」在做的事（第 04 節）。',
};
const isOff = (id, on) => on[id] !== START[id];

// 每個開關正下方那一行：這一項現在的值對建議有什麼影響（只照 stationOf 的規則寫）
const OWN = {
  self: { true: '只有你自己用：這一項在 vibe 的安全邊界裡。', false: '不只你自己用：光這一項就離開 vibe 的安全邊界，至少到 Agentic Engineering。' },
  eye: { true: '算錯一眼看得出來：這一項在 vibe 的安全邊界裡。', false: '算錯看不出來：光這一項就離開 vibe 的安全邊界，至少到 Agentic Engineering。' },
  money: { false: '不碰錢和別人的資料：這一項在 vibe 的安全邊界裡。', true: '碰到錢或別人的資料：光這一項就離開 vibe 的安全邊界，至少到 Agentic Engineering。' },
  handoff: { false: '沒有人接手：這一項不要求先寫規格。', true: '有人要接手：光這一項就到 Spec-Driven。' },
  rules: { false: '沒有合規要求：這一項不要求先寫規格。', true: '有合規要求：光這一項就到 Spec-Driven。' },
};
const yn = (v) => (v ? '是' : '否');
// 決定目前這一站的開關（spec：接手、合規裡是「是」的；agentic：離開 vibe 安全邊界的；vibe：沒有）
function decisive(on) {
  const st = stationOf(on);
  if (st === 'spec') return CONDS.filter((c) => (c.id === 'handoff' || c.id === 'rules') && on[c.id]);
  if (st === 'agentic') return CONDS.filter((c) => (c.id === 'self' || c.id === 'eye' || c.id === 'money') && isOff(c.id, on));
  return [];
}
// 題目的處境：起點，只把「算錯一眼看得出來」切到「否」
const QUESTION = { ...START, eye: false };

// 放進交代裡的處境說明
const PHRASE = {
  self: '這個工具不只我自己用',
  eye: '算錯不容易一眼看出來',
  money: '會碰到錢和別人的資料',
  handoff: '之後會有別人接手一起改',
  rules: '有合規要求，每個行為都要對得上書面需求',
};
const NEED = '做一個網頁小工具：貼上發票金額清單，算總額和平均，超過 2000 的標紅色。';

function askText(on) {
  const st = stationOf(on);
  const why = CONDS.filter((c) => isOff(c.id, on)).map((c) => PHRASE[c.id]);
  const lead = why.length ? `${why.join('、')}。` : '';
  if (st === 'vibe') {
    return `${NEED}只有我自己用，做好我會自己跑跑看、對一下總額，有問題再跟你說。`;
  }
  if (st === 'agentic') {
    return `${NEED}${lead}請把每次都要遵守的規則寫進 CLAUDE.md；先把「怎樣才算做完」寫成測試`
      + `${on.eye ? '' : '，算錯不容易看出來的那幾種情況都要有'}。測試全部通過才算完成，交回時附上測試結果給我看。`;
  }
  return `${NEED}${lead}請先把行為寫成規格，每一條要求都附上可以驗證的情境；規格給我看過再動工。`
    + '之後需求有變，先改規格、再依規格改程式。交回時對照規格，一條一條列出有沒有做到。';
}

const MISSIONS = [
  { id: 'leave', text: '從 vibe coding 出發，只改一個開關，讓建議的做法換站' },
  { id: 'agentic', text: '走到 agentic engineering' },
  { id: 'spec', text: '走到 spec-driven' },
  { id: 'back', text: '從別的站回到 vibe coding' },
];
const INSIGHT = {
  leave: 'vibe 的安全邊界很窄：只有自己用、改壞可以重來、算錯一眼看得出、不碰錢和資料、沒有人接手，這幾樣都成立，它才是最快的路。其中一樣不成立，做法就要換站。',
  agentic: '這一站還不用先寫規格，但要把規則寫進 CLAUDE.md、把「做完」定義成測試通過這類可以驗證的條件，讓 AI 對著條件修正，你收貨時看測試結果。',
  spec: '多人維護或合規要求，只要有一樣，就該先寫規格：大家對照同一份規格，需求改了先改規格，驗收時對照規格看。',
  back: '要回到 vibe coding，每一個開關都得回到起點。只要還有一樣沒回來，建議就停在別站：每一項本身就足以改變你該交給 AI 的東西。',
};

const CSS = `
.gs { display: grid; gap: .85rem; }
.gs-guess { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.gs-guess p { margin: 0; line-height: 1.65; }
.gs-guess-btns { display: flex; flex-wrap: wrap; gap: .5rem; }
.gs-guess-btns .ac-btn { min-height: 44px; min-width: 7rem; justify-content: center; }
.gs-guess-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); font-weight: 700; }
.gs-guess-btns .ac-btn:disabled { cursor: default; }
.gs-tool { display: grid; gap: .85rem; }
.gs-tool[hidden] { display: none; }
.gs-ctl { display: grid; gap: .45rem; margin: 0; padding: 0; border: 0; }
.gs-ctl legend { padding: 0; margin-bottom: .35rem; font-weight: 700; }
.gs-sw { display: flex; align-items: center; justify-content: space-between; gap: .75rem; width: 100%; min-height: 44px; padding: .45rem .7rem;
  border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); color: var(--ac-fg);
  font: inherit; text-align: left; line-height: 1.5; cursor: pointer; }
.gs-sw:hover { border-color: var(--ac-border-strong); }
.gs-sw:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.gs-sw-txt { flex: 1 1 auto; min-width: 0; }
.gs-sw-st { flex: 0 0 auto; display: inline-flex; align-items: center; gap: .35rem; font-size: .88rem; font-weight: 700; color: var(--ac-fg-muted); }
.gs-knob { position: relative; width: 2.4rem; height: 1.35rem; border-radius: 999px; background: var(--ac-surface-2); border: 1px solid var(--ac-border-strong); }
.gs-knob::after { content: ""; position: absolute; top: 2px; left: 2px; width: calc(1.35rem - 6px); height: calc(1.35rem - 6px); border-radius: 50%; background: var(--ac-fg-muted); transition: left .15s; }
.gs-sw[aria-checked="true"] .gs-knob { background: var(--ac-accent); border-color: var(--ac-accent); }
.gs-sw[aria-checked="true"] .gs-knob::after { left: calc(100% - 1.35rem + 4px); background: var(--ac-bg); }
.gs-sw[aria-checked="true"] .gs-sw-st { color: var(--ac-fg); }
.gs-sw.is-moved { border-color: var(--ac-accent); }
@media (prefers-reduced-motion: reduce) { .gs-knob::after { transition: none; } }
.gs-res { display: grid; gap: .65rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.gs-res h4 { margin: 0; font-size: .9rem; color: var(--ac-fg-muted); }
.gs-line { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .35rem; margin: 0; padding: 0; list-style: none; }
.gs-line li { position: relative; display: grid; gap: .1rem; align-content: center; min-height: 3.4rem; padding: .4rem .45rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm);
  background: var(--ac-surface); text-align: center; font-size: .88rem; line-height: 1.35; color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.gs-line li small { font-size: .78rem; }
.gs-line li.is-on { border: 2px solid var(--ac-accent); background: var(--ac-accent-soft, var(--ac-surface-2)); color: var(--ac-fg); font-weight: 700; }
.gs-axis { margin: -.2rem 0 0; font-size: .8rem; color: var(--ac-fg-muted); }
.gs-why { margin: 0; padding-left: 1.2rem; display: grid; gap: .3rem; line-height: 1.6; }
.gs-why.is-empty { list-style: none; padding-left: 0; }
.gs-kv { display: grid; gap: .45rem; margin: 0; }
.gs-kv div { display: grid; gap: .1rem; }
.gs-kv dt { font-weight: 700; font-size: .9rem; }
.gs-kv dd { margin: 0; line-height: 1.6; }
.gs-ask { display: grid; gap: .35rem; }
.gs-ask-head { display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
.gs-ask-head h4 { margin: 0; }
.gs-ask p.gs-ask-txt { margin: 0; padding: .55rem .7rem; border-left: 4px solid var(--ac-accent); background: var(--ac-surface); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.7; }
.gs-fine { margin: 0; font-size: .82rem; line-height: 1.6; color: var(--ac-fg-muted); }
.gs-flash { margin: 0; padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); line-height: 1.65; }
.gs-flash[hidden] { display: none; }
.gs-ms { display: grid; gap: .45rem; }
.gs-ms-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.gs-ms-head p { margin: 0; font-weight: 700; }
.gs-ms-head .ac-btn { min-height: 44px; }
.gs-ask-head .ac-btn { min-height: 44px; min-width: 44px; }
.gs-sw-item { display: grid; gap: .25rem; }
.gs-sw-note { margin: 0 0 .2rem; padding: 0 .2rem; font-size: .88rem; line-height: 1.55; color: var(--ac-fg-muted); }
.gs-sw-note span { display: block; }
.gs-sw-note .gs-sw-chg { color: var(--ac-fg); font-weight: 700; }
.gs-sw-note .gs-sw-all { color: var(--ac-fg); }
.gs-ms ol { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.gs-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); line-height: 1.6; }
.gs-ms li.is-done { border-color: var(--ac-ok); }
.gs-ms li .gs-st { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.gs-ms li.is-done .gs-st { color: var(--ac-ok); }
.gs-ms li p { margin: .3rem 0 0; font-size: .92rem; }
`;

const DEFAULT = { guess: null, on: { ...START }, done: {} };

export function mount(el, ctx) {
  const { h, copyButton } = ctx.lib;
  ctx.css(CSS);

  const store = ctx.persist('lab', {
    default: DEFAULT,
    version: 1,
    validate: (v) => v && typeof v === 'object'
      && (v.guess === null || v.guess === 'yes' || v.guess === 'no')
      && v.on && CONDS.every((c) => typeof v.on[c.id] === 'boolean')
      && v.done && typeof v.done === 'object',
  });
  const fresh = () => ({ guess: null, on: { ...START }, done: {} });
  const loaded = store.get();
  // redo：這次的猜測是看過答案之後的重答（舊存檔沒有這個欄位，當成第一次猜）
  let s = { guess: loaded.guess, on: { ...loaded.on }, done: { ...loaded.done }, redo: loaded.redo === true };
  const save = () => store.set({ guess: s.guess, on: { ...s.on }, done: { ...s.done }, redo: s.redo });
  // seen：看過答案了（「全部重來」也不清掉）；舊存檔沒有 seen：猜過就算看過答案
  let seen = ctx.state.get('seen', false) === true || s.guess != null;
  if (seen) ctx.state.set('seen', true);
  // 剛動過的那一個開關：{ id, before, after }（只留在這次瀏覽，不存）
  let last = null;
  const stName = (id) => STATIONS.find((x) => x.id === id).name;

  // ---- 先猜 ----
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtns = h('div', { class: 'gs-guess-btns' });
  const guessOpts = [{ id: 'yes', label: '還適合' }, { id: 'no', label: '不適合了' }];
  if (Math.random() < 0.5) guessOpts.reverse();
  guessOpts.forEach((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', 'data-guess': g.id }, g.label);
    b.addEventListener('click', () => {
      if (s.guess != null) return;
      s = { ...fresh(), guess: g.id, redo: seen };
      seen = true;
      ctx.state.set('seen', true);
      last = null;
      flash.hidden = true;
      save();
      renderAll();
      tool.querySelector('.gs-sw')?.focus();
    });
    guessBtns.append(b);
  });
  const guessBox = h('div', { class: 'gs-guess' },
    h('p', {}, h('strong', {}, '先猜一下：'),
      '第 01 節那個發票加總小工具，只有你自己用、算錯一眼看得出來，用 vibe coding 正好。'
      + '如果其他都不變，只是算法變複雜、算錯不容易一眼看出來，還適合用 vibe coding 嗎？'),
    guessBtns, guessMsg);

  // ---- 開關 ----
  const sws = {};
  const notes = {};
  const ctl = h('fieldset', { class: 'gs-ctl' }, h('legend', {}, '這個小工具的處境（按一下切換）'));
  CONDS.forEach((c) => {
    const st = h('span', { class: 'gs-sw-st' }, h('span', { class: 'gs-sw-word' }), h('span', { class: 'gs-knob', 'aria-hidden': 'true' }));
    const noteId = `gs-n-${Math.random().toString(36).slice(2, 9)}`;
    const b = h('button', { type: 'button', role: 'switch', class: 'gs-sw', 'aria-checked': 'false', 'aria-describedby': noteId },
      h('span', { class: 'gs-sw-txt' }, c.label), st);
    b.addEventListener('click', () => toggle(c.id));
    sws[c.id] = b;
    notes[c.id] = h('p', { class: 'gs-sw-note', id: noteId });
    ctl.append(h('div', { class: 'gs-sw-item' }, b, notes[c.id]));
  });

  // ---- 結果 ----
  const line = h('ol', { class: 'gs-line', 'aria-label': '三種做法，越往右，動工前先寫下來的東西越多' });
  const lineItems = {};
  STATIONS.forEach((x) => {
    const li = h('li', {}, h('span', {}, x.name), h('small', {}, x.where));
    lineItems[x.id] = li;
    line.append(li);
  });
  const verdict = h('p', { class: 'ac-sr-only', 'aria-live': 'polite' });
  const why = h('ul', { class: 'gs-why' });
  const give = h('dd', {});
  const check = h('dd', {});
  const askTxt = h('p', { class: 'gs-ask-txt' });
  const res = h('div', { class: 'gs-res' },
    h('h4', {}, '建議站在光譜的哪一格'), line,
    h('p', { class: 'gs-axis' }, '越往右，動工前先寫下來的東西越多。'),
    verdict,
    h('h4', {}, '為什麼在這一格'), why,
    h('dl', { class: 'gs-kv' },
      h('div', {}, h('dt', {}, '要交給 AI 的東西'), give),
      h('div', {}, h('dt', {}, '在哪裡驗收'), check)),
    h('div', { class: 'gs-ask' },
      h('div', { class: 'gs-ask-head' }, h('h4', {}, '可以直接貼給 AI 的交代'), copyButton(() => askText(s.on), { label: '複製這段交代' })),
      askTxt),
    h('p', { class: 'gs-fine' },
      '這是簡化的示意，不是實測：只照第 01、02、04 節的說法排出來（vibe 的安全邊界；多人維護、合規要求越重越該先寫規格）。'
      + '真實專案還會看其他條件，這裡只讓你看出哪些條件會讓做法換站、交代跟著怎麼變。'));

  // ---- 任務 ----
  const flash = h('p', { class: 'gs-flash', hidden: true, 'aria-live': 'polite' });
  const msList = h('ol', {});
  const msCount = h('p', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  reset.addEventListener('click', () => {
    store.reset();
    s = fresh();
    last = null;
    flash.hidden = true;
    renderAll();
    guessBtns.querySelector('button')?.focus();
  });
  const ms = h('div', { class: 'gs-ms' }, h('div', { class: 'gs-ms-head' }, msCount, reset), msList);

  const tool = h('div', { class: 'gs-tool' }, ctl, flash, res, ms);
  el.append(h('div', { class: 'gs' }, guessBox, tool));

  function toggle(id) {
    const before = stationOf(s.on);
    s.on = { ...s.on, [id]: !s.on[id] };
    const after = stationOf(s.on);
    last = { id, before, after, got: [] };
    flash.hidden = true;
    if (before !== after) {
      const cond = CONDS.find((c) => c.id === id);
      const hit = [];
      if (before === 'vibe') hit.push('leave');
      if (after === 'agentic') hit.push('agentic');
      if (after === 'spec') hit.push('spec');
      if (after === 'vibe') hit.push('back');
      hit.forEach((m) => { if (!s.done[m]) { s.done = { ...s.done, [m]: INSIGHT[m] }; last.got.push(m); } });
      const state = s.on[id] ? '打開' : '關掉';
      const reason = isOff(id, s.on) ? WHY[id] : '這一項回到了起點。';
      flash.hidden = false;
      flash.replaceChildren(
        h('strong', {}, `換站了：只${state}「${cond.label}」，建議從 ${stName(before)} 換到 ${stName(after)}。`),
        h('br'), reason, h('br'), INSIGHT[hit[hit.length - 1]],
      );
    }
    save();
    renderAll();
  }

  function renderAll() {
    const guessed = s.guess != null;
    tool.hidden = !guessed;
    guessBtns.querySelectorAll('button').forEach((b) => {
      b.disabled = guessed;
      b.setAttribute('aria-pressed', String(b.dataset.guess === s.guess));
    });
    if (guessed) {
      const picked = guessOpts.find((g) => g.id === s.guess).label;
      const head = s.redo
        ? `（看過答案之後的重答，不算數）答案是不適合了；你這次選的是「${picked}」。`
        : (s.guess === 'no' ? '猜對了：不適合了。' : '其實不適合了。');
      guessMsg.replaceChildren(h('strong', {}, head), ` vibe 的安全邊界是「對錯一眼可辨」。${toolNow()}`);
    } else {
      guessMsg.textContent = seen
        ? '你已經看過答案了，這次再選只是重來，不算猜對猜錯；選一個，下面會出現可以調的開關。'
        : '選一個答案，下面會出現可以調的開關。';
    }

    CONDS.forEach((c) => {
      const b = sws[c.id];
      const on = s.on[c.id];
      b.setAttribute('aria-checked', String(on));
      b.classList.toggle('is-moved', isOff(c.id, s.on));
      b.querySelector('.gs-sw-word').textContent = on ? '是' : '否';
    });

    const st = stationOf(s.on);
    const info = STATIONS.find((x) => x.id === st);
    CONDS.forEach((c) => {
      const parts = [h('span', {}, OWN[c.id][String(s.on[c.id])])];
      if (last && last.id === c.id) {
        parts.push(h('span', { class: 'gs-sw-chg' }, changeNote(c)));
        if (last.got.length) {
          const names = last.got.map((m) => `「${MISSIONS.find((x) => x.id === m).text}」`).join('、');
          parts.push(h('span', {}, `試出來了：${names}（說明在下面的框）。`));
        }
      }
      parts.push(h('span', { class: 'gs-sw-all' }, `整體：建議 ${info.name}${whyShort()}。`));
      notes[c.id].replaceChildren(...parts);
    });
    STATIONS.forEach((x) => {
      lineItems[x.id].classList.toggle('is-on', x.id === st);
      if (x.id === st) lineItems[x.id].setAttribute('aria-current', 'true');
      else lineItems[x.id].removeAttribute('aria-current');
    });
    verdict.textContent = `建議的做法：${info.name}`;
    const dec = decisive(s.on).map((c) => c.id);
    const extra = CONDS.filter((c) => isOff(c.id, s.on) && !dec.includes(c.id));
    const reasons = CONDS.filter((c) => dec.includes(c.id)).map((c) => WHY[c.id]);
    extra.forEach((c) => reasons.push(`${WHY[c.id]}（光這一項只會到 Agentic Engineering；這一格是上面那${dec.length > 1 ? '幾' : '一'}項決定的。）`));
    why.classList.toggle('is-empty', reasons.length === 0);
    why.replaceChildren(...(reasons.length
      ? reasons.map((r) => h('li', {}, r))
      : [h('li', {}, '每一項都在 vibe 的安全邊界裡：自己用、改壞可以重來、算錯一眼看得出、不碰錢和資料、沒有人接手。')]));
    give.textContent = info.give;
    check.textContent = info.check;
    askTxt.textContent = askText(s.on);

    const doneN = MISSIONS.filter((m) => s.done[m.id]).length;
    msCount.textContent = `試出換站的時機：${doneN}／${MISSIONS.length}`;
    msList.replaceChildren(...MISSIONS.map((m) => {
      const d = s.done[m.id];
      return h('li', { class: d ? 'is-done' : '' },
        h('span', { class: 'gs-st' }, d ? '✓ 做到了' : '○ 還沒'), m.text,
        d ? h('p', {}, d) : null);
    }));
  }

  // 猜題回饋的最後一句：照開關目前的狀態寫
  function toolNow() {
    const same = (ref) => CONDS.every((c) => s.on[c.id] === ref[c.id]);
    if (same(START)) return '下面的開關現在停在起點（建議 Vibe Coding）。請關掉「算錯一眼看得出來」，看建議怎麼換，再自己試其他組合。';
    if (same(QUESTION)) return `下面現在就是題目的處境：只有「算錯一眼看得出來」是「否」，建議是 ${stName(stationOf(s.on))}。再自己試其他組合。`;
    const diff = CONDS.filter((c) => s.on[c.id] !== QUESTION[c.id]).map((c) => `「${c.label}」切到「${yn(QUESTION[c.id])}」`);
    return `你已經調過下面的開關，現在建議的是 ${stName(stationOf(s.on))}，不是題目的處境；要對照題目，把${diff.join('、')}。`;
  }

  // 整體結論後面的括號：是哪幾個開關決定了這一站
  function whyShort() {
    const d = decisive(s.on);
    if (!d.length) return '（每一項都在 vibe 的安全邊界裡）';
    return `（因為${d.map((c) => `「${c.label}」是「${yn(s.on[c.id])}」`).join('、')}）`;
  }

  // 剛動過的那一個開關下方：這一下換站了沒有
  function changeNote(c) {
    const moved = `剛把這一項從「${yn(!s.on[c.id])}」切到「${yn(s.on[c.id])}」`;
    if (last.before !== last.after) return `${moved}，換站了：${stName(last.before)} → ${stName(last.after)}。`;
    const d = decisive(s.on);
    const self = d.some((x) => x.id === c.id);
    const others = d.filter((x) => x.id !== c.id).map((x) => `「${x.label}」是「${yn(s.on[x.id])}」`);
    if (!self && others.length) return `${moved}，沒有換站，還是 ${stName(last.after)}：${others.join('、')}，這一項不影響結果。`;
    return `${moved}，沒有換站，還是 ${stName(last.after)}：${others.length ? `${others.join('、')}，` : ''}這一項也把它留在這一站。`;
  }

  renderAll();
}
