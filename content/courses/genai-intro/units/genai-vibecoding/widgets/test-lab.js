// 測試案例試算台：你挑的測試，分得出兩種寫法嗎？
// 讀者先猜「測試只放 1.2、2.5、3.7，分得出兩種寫法嗎」，再自己開關預設案例、輸入任意數字加進測試，
// 畫面即時算出兩種寫法各過幾個、測試分不分得出來、交回寫法甲時迴圈會不會在假綠燈停手，
// 並把目前的案例寫成一段可以貼給 AI 的交代。
// 只用本單元課文的規則：round_half_up 把 x 四捨五入成整數、負數要遠離 0 進位（第 02 節）；
// 寫法甲是第 02、03 節的那一行 int(x + 0.5)（int 往 0 截斷），寫法乙照規則進位。
// 輸入只收到小數第一位，用「十分之一」的整數運算，和 Python 對一位小數的結果一致。
// 畫面上寫明這是簡化的示意，不是實測。

const PRESETS = [12, 25, 37, 5, 40, -3, -16, -25]; // 以十分之一為單位
const START = [12, 25, 37];
const MAXT = 99; // 9.9
const MAX_CANDIDATES = 16;
const DEFAULT = { guess: null, cands: PRESETS.slice(), on: [], done: {} };
const SNAME = { none: '還沒有案例', same: '分不出來', diff: '分得出來' };

const MISSIONS = [
  { id: 'flip', text: '只加進或拿掉一個案例，讓結論在「分不出來」和「分得出來」之間翻轉' },
  { id: 'many', text: '測試放 5 個以上案例，兩種寫法卻還是都全過' },
  { id: 'one', text: '測試只放 1 個案例，就分得出兩種寫法' },
  { id: 'neg', text: '測試裡有負數，兩種寫法卻還是都全過' },
];

const CSS = `
.gtl { display: grid; gap: .85rem; }
.gtl-guess { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.gtl-guess p { margin: 0; line-height: 1.65; }
.gtl-guess-btns { display: flex; flex-wrap: wrap; gap: .5rem; }
.gtl-guess-btns .ac-btn { min-height: 44px; min-width: 8rem; justify-content: center; }
.gtl-guess-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); font-weight: 700; }
.gtl-guess-btns .ac-btn:disabled { cursor: default; }
.gtl-tool { display: grid; gap: .85rem; }
.gtl-tool[hidden] { display: none; }
.gtl-row { display: grid; gap: .35rem; }
.gtl-lab { margin: 0; font-size: .9rem; font-weight: 700; color: var(--ac-fg); }
.gtl-live { margin: 0; font-size: .88rem; line-height: 1.6; color: var(--ac-fg-muted); }
.gtl-live strong { color: var(--ac-fg); }
.gtl-chips { display: flex; flex-wrap: wrap; gap: .45rem; }
.gtl-chip { min-height: 44px; min-width: 4.4rem; justify-content: center; font-variant-numeric: tabular-nums; }
.gtl-chip[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft, var(--ac-surface-2)); font-weight: 700; }
.gtl-chip[aria-pressed="false"] { color: var(--ac-fg-muted); }
.gtl-bulk { display: flex; flex-wrap: wrap; gap: .45rem; }
.gtl-bulk .ac-btn { min-height: 44px; }
.gtl-add { display: flex; flex-wrap: wrap; gap: .45rem; align-items: center; margin: 0; }
.gtl-add input { min-height: 44px; width: 8rem; max-width: 100%; padding: 0 .6rem; font: inherit; font-size: 1rem; color: var(--ac-fg); background: var(--ac-bg); border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); }
.gtl-add .ac-btn { min-height: 44px; }
.gtl-flash { margin: 0; padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); line-height: 1.65; }
.gtl-flash[hidden] { display: none; }
.gtl-res { display: grid; gap: .65rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.gtl-h { margin: 0; font-size: .9rem; font-weight: 700; }
.gtl-bars { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.gtl-bar { display: grid; grid-template-columns: 4.2rem minmax(0, 1fr) 4.6rem; gap: .45rem; align-items: center; font-size: .88rem; }
.gtl-bar span:last-child { text-align: right; font-variant-numeric: tabular-nums; }
.gtl-track { height: 14px; border-radius: 7px; background: var(--ac-surface-2); border: 1px solid var(--ac-border); overflow: hidden; }
.gtl-fill { height: 100%; background: var(--ac-ok); }
.gtl-bar.is-fail .gtl-fill { background: var(--ac-danger); }
.gtl-verdict { margin: 0; padding: .55rem .75rem; border-left: 4px solid var(--ac-ok); background: var(--ac-ok-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.65; }
.gtl-verdict.is-same { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gtl-verdict.is-none { border-left-color: var(--ac-warn); background: var(--ac-warn-soft); }
.gtl-verdict strong { display: block; }
.gtl-tw { overflow-x: auto; }
.gtl-table { width: 100%; border-collapse: collapse; font-size: .88rem; font-variant-numeric: tabular-nums; }
.gtl-table th, .gtl-table td { padding: .3rem .4rem; border-bottom: 1px solid var(--ac-border); text-align: center; }
.gtl-table th { font-weight: 700; color: var(--ac-fg-muted); }
.gtl-table td.is-bad { color: var(--ac-danger); font-weight: 700; }
.gtl-fine { margin: 0; font-size: .82rem; line-height: 1.6; color: var(--ac-fg-muted); }
.gtl-ask { display: grid; gap: .45rem; }
.gtl-ask-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.gtl-ask-head p { margin: 0; font-weight: 700; }
.gtl-ask-head .ac-btn, .gtl-ask-head button { min-height: 44px; }
.gtl-ask pre { margin: 0; padding: .6rem .75rem; white-space: pre-wrap; word-break: break-word; font-size: .88rem; line-height: 1.6; background: var(--ac-surface); border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); }
.gtl-ms { display: grid; gap: .45rem; }
.gtl-ms-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.gtl-ms-head p { margin: 0; font-weight: 700; }
.gtl-ms-head .ac-btn { min-height: 44px; }
.gtl-ms ol { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.gtl-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); line-height: 1.6; }
.gtl-ms li.is-done { border-color: var(--ac-ok); }
.gtl-ms li .gtl-st { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.gtl-ms li.is-done .gtl-st { color: var(--ac-ok); }
.gtl-ms li p { margin: .3rem 0 0; font-size: .92rem; }
`;

// ---- 計算（一律用十分之一的整數） ----
const want = (t) => { const v = Math.sign(t) * Math.floor((Math.abs(t) + 5) / 10); return v === 0 ? 0 : v; }; // 負數遠離 0 進位
const verA = (t) => { const v = Math.trunc((t + 5) / 10); return v === 0 ? 0 : v; }; // int(x + 0.5)：往 0 截斷
const verB = want;
const fx = (t) => (t / 10).toFixed(1);
const fv = (v) => String(v);
const catches = (t) => verA(t) !== want(t);

function parseInput(str) {
  const raw = String(str).trim().replace(/[－−]/g, '-').replace(/．/g, '.');
  if (raw === '') return { empty: true };
  if (!/^-?\d+(\.\d*)?$|^-?\.\d+$/.test(raw)) return { error: '請輸入數字，例如 -2.5' };
  const n = Number(raw);
  if (!Number.isFinite(n)) return { error: '請輸入數字，例如 -2.5' };
  const t = Math.round(n * 10);
  if (Math.abs(n * 10 - t) > 1e-6) return { error: '只收到小數第一位，例如 -2.5、1.2' };
  if (Math.abs(t) > MAXT) return { error: '請輸入 -9.9 到 9.9 之間的數字' };
  return { t: t === 0 ? 0 : t };
}

function evaluate(on) {
  const n = on.length;
  const bad = on.filter(catches);
  const aPass = n - bad.length;
  const status = n === 0 ? 'none' : bad.length ? 'diff' : 'same';
  const pos = on.filter((t) => t > 0).length;
  const neg = on.filter((t) => t < 0).length;
  const zero = on.filter((t) => t === 0).length;
  return { n, bad, aPass, bPass: n, status, pos, neg, zero, negs: on.filter((t) => t < 0) };
}

const caseText = (t) => `${fx(t)} 要 ${fv(want(t))}，寫法甲得到 ${fv(verA(t))}`;
const listBad = (bad) => {
  const shown = bad.slice(0, 3).map(caseText).join('；');
  return bad.length > 3 ? `${shown}；另外還有 ${bad.length - 3} 個` : shown;
};

export function mount(el, ctx) {
  const { h, copyButton } = ctx.lib;
  ctx.css(CSS);

  const okNum = (t) => Number.isInteger(t) && Math.abs(t) <= MAXT;
  const store = ctx.persist('lab', {
    default: DEFAULT,
    version: 1,
    validate: (v) => v && typeof v === 'object'
      && (v.guess === null || v.guess === 'diff' || v.guess === 'same')
      && Array.isArray(v.cands) && v.cands.length <= MAX_CANDIDATES && v.cands.every(okNum)
      && Array.isArray(v.on) && v.on.every((t) => v.cands.includes(t))
      && v.done && typeof v.done === 'object',
  });
  const load = () => { const g = store.get(); return { ...DEFAULT, ...g, cands: g.cands.slice(), on: g.on.slice(), done: { ...g.done } }; };
  let s = load();
  const save = () => store.set({ ...s, cands: s.cands.slice(), on: s.on.slice(), done: { ...s.done } });
  const sortOn = (arr) => s.cands.filter((t) => arr.includes(t));

  // ---- 先猜 ----
  const startE = evaluate(START);
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtns = h('div', { class: 'gtl-guess-btns' });
  const guessOpts = [{ id: 'diff', label: '分得出來' }, { id: 'same', label: '分不出來' }];
  if (Math.random() < 0.5) guessOpts.reverse();
  guessOpts.forEach((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', 'data-guess': g.id }, g.label);
    b.addEventListener('click', () => {
      if (s.guess != null) return;
      s = { ...DEFAULT, cands: PRESETS.slice(), on: START.slice(), done: {}, guess: g.id };
      flash.hidden = true;
      save();
      renderAll();
      chips.querySelector('button')?.focus();
    });
    guessBtns.append(b);
  });
  const guessBox = h('div', { class: 'gtl-guess' },
    h('p', {}, h('strong', {}, '先猜一下：'),
      `測試只放三個案例：${START.map(fx).join('、')}。寫法甲（int(x + 0.5)）和寫法乙（負數遠離 0 進位）各跑一次這組測試，測試分得出哪一種寫法會算錯嗎？`),
    guessBtns, guessMsg);

  // ---- 改變測試內容 ----
  const flash = h('p', { class: 'gtl-flash', hidden: true, 'aria-live': 'polite' });

  function change(nextOn, nextCands, how) {
    const cands = nextCands || s.cands;
    const on = cands.filter((t) => nextOn.includes(t));
    const same = on.length === s.on.length && on.every((t) => s.on.includes(t));
    if (same && cands.length === s.cands.length) { say(how.nochange || '測試內容沒有變。'); return; }
    const before = evaluate(s.on);
    s = { ...s, cands: cands.slice(), on };
    const after = evaluate(s.on);
    react(how, before, after);
    save();
    renderAll();
  }

  function say(text) { flash.hidden = false; flash.replaceChildren(text); }

  // 預設案例的開關
  const chips = h('div', { class: 'gtl-chips', role: 'group', 'aria-label': '測試案例的開關' });
  const chipsLive = h('p', { class: 'gtl-live', 'aria-live': 'polite' });
  const allBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部放進測試');
  const noneBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部拿掉');
  allBtn.addEventListener('click', () => change(s.cands.slice(), null, { kind: 'bulk', label: '全部放進測試', nochange: '全部案例本來就都在測試裡。' }));
  noneBtn.addEventListener('click', () => change([], null, { kind: 'bulk', label: '全部拿掉', nochange: '測試裡本來就沒有案例。' }));

  // 自己輸入一個數字
  const input = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '例如 -2.5', 'aria-label': '要加進測試的數字（-9.9 到 9.9，最多一位小數）' });
  const addBtn = h('button', { type: 'submit', class: 'ac-btn ac-btn--sm' }, '加進測試');
  const addForm = h('form', { class: 'gtl-add' }, input, addBtn);
  const inputLive = h('p', { class: 'gtl-live', 'aria-live': 'polite' });
  input.addEventListener('input', () => renderInputLive());
  addForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const p = parseInput(input.value);
    if (p.empty) { say('先在框裡輸入一個數字，再按「加進測試」。'); return; }
    if (p.error) { say(p.error); return; }
    const t = p.t;
    if (s.on.includes(t)) { say(`${fx(t)} 已經在測試裡了，測試內容沒有變。`); return; }
    let cands = s.cands;
    if (!cands.includes(t)) {
      if (cands.length >= MAX_CANDIDATES) { say(`案例按鈕最多 ${MAX_CANDIDATES} 個，先按「全部重來」再加。`); return; }
      cands = [...cands, t];
    }
    change([...s.on, t], cands, { kind: 'one', t, add: true });
    input.value = '';
    renderInputLive();
  });

  const ctl = h('div', { class: 'gtl-row' },
    h('p', { class: 'gtl-lab' }, '測試裡放哪些案例（點一下放進或拿掉）'),
    chips, chipsLive,
    h('div', { class: 'gtl-bulk' }, allBtn, noneBtn));
  const ctl2 = h('div', { class: 'gtl-row' },
    h('p', { class: 'gtl-lab' }, '自己加一個案例'),
    addForm, inputLive);

  // ---- 結果 ----
  const bars = h('ul', { class: 'gtl-bars' });
  const verdict = h('p', { class: 'gtl-verdict', 'aria-live': 'polite' });
  const tbody = h('tbody', {});
  const table = h('div', { class: 'gtl-tw' }, h('table', { class: 'gtl-table' },
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, '輸入 x'), h('th', { scope: 'col' }, '你要的答案'), h('th', { scope: 'col' }, '寫法甲'), h('th', { scope: 'col' }, '寫法乙'))),
    tbody));
  const res = h('div', { class: 'gtl-res' },
    h('p', { class: 'gtl-h' }, '兩種寫法跑你的測試'),
    bars, verdict, table,
    h('p', { class: 'gtl-fine' },
      '這是簡化的示意，不是實測：只比兩種寫法，輸入只收到小數第一位，每個答案都是照第 02 節的規則（四捨五入成整數、負數遠離 0 進位）直接算出來的，不是跑程式的紀錄。'
      + '寫法甲是第 02、03 節那一行 int(x + 0.5)，int 會往 0 的方向去掉小數；寫法乙先看正負號，負數往遠離 0 的方向進位。'));

  // ---- 交代 AI ----
  const askPre = h('pre', {});
  const askNote = h('p', { class: 'gtl-live', 'aria-live': 'polite' });
  let askText = '';
  const ask = h('div', { class: 'gtl-ask' },
    h('div', { class: 'gtl-ask-head' }, h('p', {}, '把這組案例交代給 AI（跟著上面的測試改寫）'), copyButton(() => askText, { label: '複製這段交代', text: true })),
    askPre, askNote);

  // ---- 任務 ----
  const msList = h('ol', {});
  const msCount = h('p', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  reset.addEventListener('click', () => {
    store.reset();
    s = load();
    s.guess = null;
    flash.hidden = true;
    input.value = '';
    renderAll();
    guessBtns.querySelector('button')?.focus();
  });
  const ms = h('div', { class: 'gtl-ms' }, h('div', { class: 'gtl-ms-head' }, msCount, reset), msList);

  const tool = h('div', { class: 'gtl-tool' }, ctl, ctl2, flash, res, ask, ms);
  el.append(h('div', { class: 'gtl' }, guessBox, tool));

  // ---- 翻轉與任務 ----
  function insight(id, how, b, a) {
    if (id === 'flip') {
      const verb = how.add ? `把 ${fx(how.t)} 加進測試` : `把 ${fx(how.t)} 從測試拿掉`;
      if (a.status === 'diff') {
        return `${verb}，結論從「分不出來」變成「分得出來」：${caseText(how.t)}。`
          + '同一份寫法甲，測試裡有沒有這一個案例，決定迴圈會不會看到它錯。';
      }
      return `${verb}，結論從「分得出來」變成「分不出來」：剩下的 ${a.n} 個案例兩種寫法都全過。`
        + '拿掉唯一抓得到錯的案例，寫法甲就跟著變成全綠，錯還在，只是測試看不到了。';
    }
    if (id === 'many') {
      return `測試有 ${a.n} 個案例，兩種寫法都是 ${a.n}／${a.n} 全過。案例多不代表看得到：`
        + '裡面沒有一個會讓寫法甲算錯的負數，交回寫法甲，迴圈照樣停手回報全過。';
    }
    if (id === 'one') {
      const t = s.on[0];
      return `測試只有 ${fx(t)} 一個案例，就分得出兩種寫法：${caseText(t)}。一個挑對的案例，比一堆都落在同一邊的案例有用。`;
    }
    if (id === 'neg') {
      return `測試裡有負數 ${a.negs.map(fx).join('、')}，兩種寫法卻都得到一樣的答案，還是分不出來。`
        + '「有放負數」不等於「測到負數怎麼進位」：要放會讓兩種算法得到不同答案的負數，例如 -2.5、-1.6。';
    }
    return '';
  }

  function record(id, how, b, a) {
    if (s.done[id]) return null;
    const text = insight(id, how, b, a);
    s.done = { ...s.done, [id]: text };
    return { id, text };
  }

  function react(how, b, a) {
    const flipped = b.status !== a.status && b.status !== 'none' && a.status !== 'none';
    const hits = [];
    if (flipped && how.kind === 'one') { const r = record('flip', how, b, a); if (r) hits.push(r); }
    if (a.status === 'same' && a.n >= 5) { const r = record('many', how, b, a); if (r) hits.push(r); }
    if (a.status === 'diff' && a.n === 1) { const r = record('one', how, b, a); if (r) hits.push(r); }
    if (a.status === 'same' && a.neg > 0) { const r = record('neg', how, b, a); if (r) hits.push(r); }

    const what = how.kind === 'one' ? (how.add ? `把 ${fx(how.t)} 加進測試` : `把 ${fx(how.t)} 從測試拿掉`) : `按了「${how.label}」`;
    const kids = [];
    if (b.status !== a.status) {
      kids.push(h('strong', {}, `${what}：結論從「${SNAME[b.status]}」變成「${SNAME[a.status]}」`));
      if (flipped && how.kind !== 'one') kids.push(h('br'), '（這次一口氣動了好幾個案例；「只動一個案例讓結論翻轉」那一項要一個一個試。）');
    } else {
      kids.push(`${what}：結論沒有變，還是「${SNAME[a.status]}」。`);
      if (how.kind === 'one' && a.status !== 'none') {
        kids.push(h('br'), catches(how.t)
          ? `${caseText(how.t)}，這個案例抓得到錯，但${how.add ? '測試裡本來就有別的案例抓得到' : '測試裡還有別的案例抓得到'}。`
          : `${fx(how.t)} 兩種寫法都得到 ${fv(want(how.t))}，這個案例抓不到錯。`);
      }
    }
    if (hits.length) {
      kids.push(h('br'), h('strong', {}, '試出來了'));
      hits.forEach((x) => kids.push(h('br'), `（${MISSIONS.find((m) => m.id === x.id).text}）`, h('br'), x.text));
    }
    flash.hidden = false;
    flash.replaceChildren(...kids);
  }

  // ---- 畫面 ----
  function verdictNodes(e) {
    if (e.status === 'none') {
      return [h('strong', {}, '還沒有任何案例'), '兩種寫法都沒有被檢查，談不上過或沒過。交回哪一種，迴圈都沒有東西可以擋。'];
    }
    if (e.status === 'same') {
      const extra = e.neg ? `你放的負數（${e.negs.map(fx).join('、')}）兩種寫法答案一樣，抓不到。` : '';
      return [h('strong', {}, `✗ 分不出來：兩種寫法都是 ${e.n}／${e.n} 全過，同分`),
        `寫法甲在你沒放進測試的地方會算錯，例如 ${caseText(-25)}。${extra}`
        + '交回寫法甲，迴圈會在這裡停手、回報測試全過——這就是假綠燈。'];
    }
    return [h('strong', {}, `✓ 分得出來：寫法乙 ${e.n}／${e.n} 全過，寫法甲 ${e.aPass}／${e.n}`),
      `抓到寫法甲的案例：${listBad(e.bad)}。交回寫法甲，迴圈會看到失敗、回去改，不會停在這裡。`];
  }

  function chipsLine(e) {
    if (e.n === 0) return [h('strong', {}, '測試裡一個案例都沒有'), '：點上面的數字放進去。'];
    const parts = [];
    if (e.pos) parts.push(`正數 ${e.pos} 個`);
    if (e.neg) parts.push(`負數 ${e.neg} 個`);
    if (e.zero) parts.push(`0 有 ${e.zero} 個`);
    return [`測試裡有 ${e.n} 個案例（${parts.join('、')}），其中 ${e.bad.length} 個會讓兩種寫法答案不同 → `,
      h('strong', {}, SNAME[e.status])];
  }

  function renderInputLive() {
    const p = parseInput(input.value);
    if (p.empty) { inputLive.textContent = '輸入 -9.9 到 9.9 之間的數字（最多一位小數），這裡會先算給你看，再決定要不要加進測試。'; return; }
    if (p.error) { inputLive.textContent = p.error; return; }
    const t = p.t;
    const tail = s.on.includes(t) ? '（已經在測試裡）' : '（按「加進測試」放進去）';
    inputLive.replaceChildren(`x = ${fx(t)}：你要的答案 ${fv(want(t))}；寫法甲得到 ${fv(verA(t))}、寫法乙得到 ${fv(verB(t))} → `,
      h('strong', {}, catches(t) ? '這個案例分得出兩種寫法' : '這個案例分不出兩種寫法'), tail);
  }

  function askOf(e) {
    const head = '請寫 round_half_up(x)：把 x 四捨五入成整數，負數要遠離 0 進位。';
    const tail = '每改一次就跑測試，跑到全過；同一個錯修兩次還沒過，就停下來跟我說卡在哪。交回時附上測試結果，列出每個案例過了沒有。';
    if (e.n === 0) return `${head}\n開始寫之前，先列出你打算放進測試的案例和每個案例的答案，給我看過再寫。\n${tail}`;
    const lines = s.on.map((t) => `- x = ${fx(t)} → ${fv(want(t))}`).join('\n');
    return `${head}\n開始寫之前，先把下面這些案例寫成測試給我看過：\n${lines}\n${tail}`;
  }

  function renderAll() {
    const guessed = s.guess != null;
    tool.hidden = !guessed;
    guessBtns.querySelectorAll('button').forEach((b) => {
      b.disabled = guessed;
      b.setAttribute('aria-pressed', String(b.dataset.guess === s.guess));
    });
    if (guessed) {
      const right = s.guess === startE.status;
      guessMsg.replaceChildren(
        h('strong', {}, right ? `猜對了：${SNAME[startE.status]}。` : `其實是「${SNAME[startE.status]}」。`),
        ` 三個案例都是正數，兩種寫法在正數上答案一樣，都是 ${startE.n}／${startE.n} 全過。`
        + '下面的試算台一開始就是這組測試，換你自己放進、拿掉或加案例，看結論什麼時候翻轉。',
      );
    } else {
      guessMsg.textContent = '選一個答案，下面會出現試算台。';
    }

    const e = evaluate(s.on);

    chips.replaceChildren(...s.cands.map((t) => {
      const on = s.on.includes(t);
      const b = h('button', { type: 'button', class: 'ac-btn ac-btn--sm gtl-chip', 'aria-pressed': String(on),
        'aria-label': `${fx(t)}，${on ? '在測試裡，按一下拿掉' : '不在測試裡，按一下放進'}` }, `${on ? '✓ ' : ''}${fx(t)}`);
      b.addEventListener('click', () => {
        const focusT = t;
        change(on ? s.on.filter((x) => x !== t) : [...s.on, t], null, { kind: 'one', t, add: !on });
        chips.querySelector(`[data-t="${focusT}"]`)?.focus();
      });
      b.dataset.t = String(t);
      return b;
    }));
    chipsLive.replaceChildren(...chipsLine(e));
    allBtn.disabled = e.n === s.cands.length;
    noneBtn.disabled = e.n === 0;
    renderInputLive();

    const rows = [
      { name: '寫法甲', pass: e.aPass },
      { name: '寫法乙', pass: e.bPass },
    ];
    bars.replaceChildren(...rows.map((r) => h('li', { class: `gtl-bar${r.pass < e.n ? ' is-fail' : ''}` },
      h('span', {}, r.name),
      h('div', { class: 'gtl-track', 'aria-hidden': 'true' }, h('div', { class: 'gtl-fill', style: `width:${e.n ? (r.pass / e.n) * 100 : 0}%` })),
      h('span', {}, e.n ? `過 ${r.pass}／${e.n}` : '沒有案例'))));

    verdict.className = `gtl-verdict${e.status === 'diff' ? '' : e.status === 'same' ? ' is-same' : ' is-none'}`;
    verdict.replaceChildren(...verdictNodes(e));

    table.hidden = e.n === 0;
    tbody.replaceChildren(...s.on.map((t) => {
      const a = verA(t);
      const bad = a !== want(t);
      return h('tr', {},
        h('td', {}, fx(t)), h('td', {}, fv(want(t))),
        h('td', { class: bad ? 'is-bad' : '' }, bad ? `${fv(a)} ✗` : `${fv(a)} ✓`),
        h('td', {}, `${fv(verB(t))} ✓`));
    }));

    askText = askOf(e);
    askPre.textContent = askText;
    askNote.textContent = e.status === 'diff'
      ? `這段交代裡有 ${e.bad.length} 個案例會讓寫法甲算錯，交回寫法甲時測試擋得住。`
      : e.status === 'same'
      ? '提醒：這組案例裡沒有會讓寫法甲算錯的負數。照這樣交代，測試全過也不代表負數算對。'
      : '提醒：還沒挑案例，這段交代只能請 AI 先列案例給你看。';

    const doneN = MISSIONS.filter((m) => s.done[m.id]).length;
    msCount.textContent = `試出的情況：${doneN}／${MISSIONS.length}`;
    msList.replaceChildren(...MISSIONS.map((m) => {
      const dn = s.done[m.id];
      return h('li', { class: dn ? 'is-done' : '' },
        h('span', { class: 'gtl-st' }, dn ? '✓ 做到了' : '○ 還沒'), m.text,
        dn ? h('p', {}, `你做到的那一步：${dn}`) : null);
    }));
  }

  renderAll();
}
