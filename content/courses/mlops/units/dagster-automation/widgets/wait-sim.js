// 第 07 節：一天的時間軸模擬。讀者切換每日那一片怎麼觸發（每天固定時刻的排程／掛 on_cron 每天 3 點）、
// 拉排程的時刻、拉上游這一天幾點更新、開關「這一天上游沒有更新」，看每日那一片幾點跑、用的是這一天新的還是前一天舊的資料、
// 掛 eager 的下游跟著怎樣，試出「排程不等上游、on_cron 會等」在什麼時候讓結果翻轉。
// 規則只用第 05 節：排程時間到就發單子、不看上游；on_cron 是「cron 時刻之後、等上游在這個週期內更新過了才請求」；
// eager 的下游在上游更新後跟著更新。沒有新的實測數字，所有時刻都是假設的情況，畫面上寫明是簡化的示意。
// 情境限定「上游每天 3 點之後才更新」：上游在 cron 時刻之前就更新的情況課文沒講 on_cron 會怎樣，不放進模擬。
// 排程時刻落在整點與半點、上游時刻落在 15 分與 45 分，兩者永遠不會同一刻，不用判「同時」。
// on_cron 實際多久評估一次課文沒給，這裡不寫分鐘數，只寫「上游更新後的下一次評估」。
// 舊的 widgets/auto-judge.js（三題選擇題）已刪除；它的 ctx.persist('judge') 存檔不再使用。
// 結論、任務、回饋都從目前設定算；任務只在讀者動了控制項、畫面從「不是」變成「是」時才算完成（猜題、載入、重來都不算）。
// 什麼都不存：舊版的 ctx.persist('sim') 一載入就清掉。
// 改規則或文字時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const DAY_START = 180; // 03:00（分鐘）
const DAY_END = 480; // 08:00
const S_MIN = 180; const S_MAX = 480; const S_STEP = 30; // 排程：03:00–08:00，整點與半點
const U_MIN = 195; const U_MAX = 465; const U_STEP = 30; // 上游：03:15–07:45，15 分與 45 分
const CRON = 180; // on_cron 每天 3 點
const GUESS_S = 180; const GUESS_U = 255; // 先猜題：排程 03:00、上游 04:15

// 任務完成的說明用「完成當下」的時刻寫（found 收目前的設定）。
const MISSIONS = [
  { id: 'stale', text: '排程準時跑了，用的卻是前一天的資料',
    found: (c) => `排程 ${hhmm(c.s)} 一到就發單子，不看上游；上游 ${hhmm(c.u)} 才更新，每日那一片用前一天的資料算出一份「新的」結果，掛 eager 的下游也跟著，整條線沒有任何錯誤訊息（第 05 節說的：排程不會等上游）。` },
  { id: 'lucky', text: '排程也拿到這一天新的資料',
    found: (c) => `這一天上游 ${hhmm(c.u)} 更新、比排程 ${hhmm(c.s)} 早，只是剛好。把上游往後拉過 ${hhmm(c.s)}，結果就翻回舊資料；把排程一直往後挪，只是每天多等，上游哪天更晚照樣用到舊的。` },
  { id: 'wait', text: '掛 on_cron：3 點過了沒動靜，後來才跑',
    found: (c) => `3 點過了、上游這個週期還沒更新，on_cron 就不請求；上游 ${hhmm(c.u)} 一到，下一次評估才請求每日那一片，下游再跟上，用的是這一天新的資料。把上游拉到別的時刻，只有跑的時刻跟著移動。` },
  { id: 'none', text: '上游整天沒更新：兩種觸發各看一次',
    found: (c, seen) => `on_cron 整天都不請求，沒有拿舊資料去算；排程（你看的時候是 ${hhmm(seen.sched)}）照樣準時跑，用前一天的資料算出一份看起來正常的結果。「沒動靜」在這裡是對的。` },
];

// 最後一小題：三個選項都是「跑一天、看一樣東西」，解說裡寫的設定都照模擬實際會出現的字。
const Q = {
  q: '交回來的是掛 on_cron 的版本。你要怎麼確認它真的會等上游？',
  answer: 'late',
  hint: '想一想：哪一種日子，排程版本和 on_cron 版本交出來的結果會不一樣？上面的模擬兩種日子都可以試。',
  options: [
    { id: 'late', text: '讓上游晚一點才更新，看每日那一片是不是等上游到了才跑',
      why: '上游早到的日子，排程只要排在上游之後也拿到新資料，分不出來；讓上游晚到，才看得到 on_cron 3 點先不動、上游一到才請求。上面選「掛 on_cron 每天 3 點」、把上游拉到 06:15，紀錄會先出現「cron 時刻過了，但上游這個週期還沒更新：評估，沒有請求」，接著才是 06:15 上游更新、下一次評估請求每日那一片。' },
    { id: 'early', text: '挑上游比較早更新的一天，看每日那一片用的是不是新資料',
      why: '上游早到的日子，排程版本只要排在上游之後也拿到新資料：上面選「每天固定時刻的排程」、排程 05:00、上游 04:15，「每日那一片用的資料」一欄是「這一天新的」。這一天分不出它有沒有等。' },
    { id: 'ran', text: '照平常跑一天，看每日那一片有跑出結果、下游也跟著更新',
      why: '排程版本在上游晚到的日子也跑出結果、下游也跟著更新，只是用前一天的資料：上面選「每天固定時刻的排程」、排程 03:00、上游 04:15，「下游（eager）」一欄是「跟著更新，一樣是舊資料」，錯誤訊息一欄還是「沒有」。有跑出結果，說明不了它等過上游。' },
  ],
};

const CSS = `
.ws { display: grid; gap: .85rem; line-height: 1.6; }
.ws p { margin: 0; }
.ws-box { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); min-width: 0; }
.ws-h { font-weight: 700; }
.ws-btns { display: grid; gap: .45rem; }
.ws-btns .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.ws-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.ws-btns .ac-btn:disabled { cursor: default; opacity: 1; }
.ws-tool { display: grid; gap: .85rem; }
.ws-tool[hidden] { display: none; }
.ws-ctl { display: grid; gap: .3rem; }
.ws-ctl[hidden] { display: none; }
.ws-ctl-l { font-weight: 600; }
.ws .ac-choice { display: flex; flex-wrap: wrap; gap: .45rem; }
.ws .ac-choice__btn { min-height: 44px; white-space: normal; text-align: left; }
.ws-range label { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .2rem .6rem; font-weight: 600; }
.ws-range output { font-variant-numeric: tabular-nums; font-weight: 700; }
.ws-range input { width: 100%; min-height: 44px; accent-color: var(--ac-accent); }
.ws-range input:disabled { opacity: .45; }
.ws-sw { display: flex; align-items: center; gap: .6rem; min-height: 44px; padding: .2rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); cursor: pointer; font-weight: 600; }
.ws-sw input { width: 1.3rem; height: 1.3rem; accent-color: var(--ac-accent); flex: none; }
.ws small, .ws-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.ws-track { position: relative; height: 2.6rem; margin: .2rem .6rem 0; }
.ws-track::before { content: ''; position: absolute; left: 0; right: 0; top: 1.2rem; height: .3rem; border-radius: 999px; background: var(--ac-border); }
.ws-mk { position: absolute; top: .55rem; width: 1.6rem; height: 1.6rem; margin-left: -.8rem; border-radius: 50%; display: grid; place-items: center; font-size: .78rem; font-weight: 700; border: 2px solid var(--ac-bg); }
.ws-mk.is-up { background: var(--ac-fg-muted); color: var(--ac-bg); }
.ws-mk.is-run { background: var(--ac-ok); color: var(--ac-bg); top: .55rem; }
.ws-mk.is-run.is-stale { background: var(--ac-danger); }
.ws-mk.is-clock { width: 3px; height: 2rem; top: .25rem; margin-left: -1px; border: 0; border-radius: 2px; background: var(--ac-fg); }
.ws-ticks { display: flex; justify-content: space-between; margin: 0 .6rem; font-size: .8rem; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.ws-legend { display: flex; flex-wrap: wrap; gap: .2rem 1rem; font-size: .84rem; color: var(--ac-fg-muted); }
.ws-legend span::before { content: ''; display: inline-block; width: .7rem; height: .7rem; margin-right: .3rem; border-radius: 50%; vertical-align: -.05rem; }
.ws-legend .l-clock::before { width: 3px; border-radius: 1px; background: var(--ac-fg); }
.ws-legend .l-up::before { background: var(--ac-fg-muted); }
.ws-legend .l-run::before { background: var(--ac-ok); }
.ws-legend .l-stale::before { background: var(--ac-danger); }
.ws-log { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.ws-log li { display: grid; grid-template-columns: 4.4rem minmax(0, 1fr); gap: .1rem .6rem; align-items: baseline; padding: .4rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); font-size: .92rem; }
.ws-log li.is-ev { border-style: dashed; background: transparent; color: var(--ac-fg-muted); }
.ws-log li.is-ok { border-left: 4px solid var(--ac-ok); }
.ws-log li.is-bad { border-left: 4px solid var(--ac-danger); }
.ws-log b { font-variant-numeric: tabular-nums; }
.ws-rows { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.ws-rows li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .8rem; padding: .35rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); font-size: .92rem; }
.ws-v { font-weight: 700; margin-left: auto; text-align: right; }
.ws-v.is-ok { color: var(--ac-ok); }
.ws-v.is-bad { color: var(--ac-danger); }
.ws-sum { padding: .55rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); }
.ws-sum.is-bad { border-left-color: var(--ac-danger); }
.ws-sum.is-ok { border-left-color: var(--ac-ok); }
.ws-flash { display: grid; gap: .45rem; padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); }
.ws-flash[hidden] { display: none; }
.ws-ms { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.ws-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.ws-ms li.is-done { border-color: var(--ac-ok); }
.ws-mk2 { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.ws-ms li.is-done .ws-mk2 { color: var(--ac-ok); }
.ws-ms li p { margin-top: .3rem; font-size: .92rem; }
.ws-live { margin: 0; padding: .35rem .6rem; border-left: 3px solid var(--ac-accent); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); font-size: .92rem; }
.ws-live.is-off { border-left-color: var(--ac-border-strong); }
.ws .ws-44 { min-height: 44px; }
.ws-foot { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem; }
`;

const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const snap = (v, lo, hi, step) => Math.min(hi, Math.max(lo, lo + Math.round((v - lo) / step) * step));
const gap = (m) => (m >= 60 ? `${Math.floor(m / 60)} 小時${m % 60 ? ` ${m % 60} 分` : ''}` : `${m} 分`);

// 照第 05 節的規則推這一天
function simulate({ trig, s, u, noUp }) {
  if (trig === 'sched') {
    const fresh = !noUp && u < s;
    return { ran: true, runAt: s, fresh, waited: fresh ? s - u : 0 };
  }
  if (noUp) return { ran: false, runAt: null, fresh: false, waited: 0 };
  return { ran: true, runAt: null, fresh: true, waited: 0 };
}

// 哪幾種情況「現在就是」：任務只在讀者動了控制項、畫面從「不是」變成「是」的那一刻才算調出來。
function hits(c) {
  const r = simulate(c);
  const out = new Set();
  if (c.trig === 'sched' && !c.noUp && !r.fresh) out.add('stale');
  if (c.trig === 'sched' && r.fresh) out.add('lucky');
  if (c.trig === 'oncron' && !c.noUp) out.add('wait');
  return out;
}

const dataWord = (r) => (r.ran ? (r.fresh ? '新資料' : '舊資料') : '沒有跑');

// 整體結論一句話，從目前設定算
function overall(c) {
  const r = simulate(c);
  if (!r.ran) return '每日那一片這一天沒有跑，沒有拿舊資料去算';
  const when = c.trig === 'sched' ? `${hhmm(c.s)} 跑` : `上游 ${hhmm(c.u)} 更新後的下一次評估跑`;
  return `每日那一片在 ${when}，用${r.fresh ? '這一天新的' : '前一天舊的'}資料`;
}

const GUESS_CFG = { trig: 'sched', s: GUESS_S, u: GUESS_U, noUp: false };
const sameCfg = (a, b) => a.trig === b.trig && a.s === b.s && a.u === b.u && a.noUp === b.noUp;

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  ctx.css(CSS);
  const uid = Math.random().toString(36).slice(2, 8);

  // 舊版把猜題、小題與任務完成存在瀏覽器裡，重新整理就直接顯示完成；現在什麼都不存，順手清掉舊存檔。
  ctx.persist('sim', { default: {}, version: 1 }).reset();

  let cfg = { ...GUESS_CFG };
  let guess = null;
  let done = {}; // id → 完成當下寫好的說明
  let prevHit = hits(cfg);
  let seenNone = { sched: null, oncron: false }; // sched 記看到時的排程時刻
  let moved = null; // { key, before（動之前的設定）, noop }
  let qs = { pick: null, tries: 0, locked: false, revealed: false };

  // ── 先猜 ──
  const guessOpts = shuffle([
    { id: 'new', label: '這一天新的資料' },
    { id: 'old', label: '前一天舊的資料' },
  ]);
  const guessBtns = h('div', { class: 'ws-btns' });
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtnEls = guessOpts.map((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, g.label);
    b.addEventListener('click', () => {
      if (guess != null) return;
      guess = g.id;
      // 猜題只負責打開模擬，不判任務
      cfg = { ...GUESS_CFG };
      prevHit = hits(cfg);
      moved = null;
      syncInputs();
      flash.hidden = true;
      renderAll();
      trigPick.el.querySelector('[aria-pressed="true"]')?.focus();
    });
    guessBtns.append(b);
    return [g.id, b];
  });
  const guessBox = h('div', { class: 'ws-box' },
    h('p', {}, h('strong', {}, '先猜一下：'),
      '每日那一片用「每天 3 點的排程」觸發，它的下游掛 eager。另一個團隊的上游每天 3 點之後才更新，幾點不一定；這一天上游 04:15 才更新。'
      + '3 點那一跑，每日那一片用的是哪一天的資料？'),
    guessBtns, guessMsg);

  // ── 控制項（每一個正下方都有一行跟著變的結論）──
  const live = {};
  const mkLive = (key) => { live[key] = h('p', { class: 'ws-live', 'aria-live': 'polite' }); return live[key]; };

  const trigPick = choiceGroup([
    { id: 'sched', label: '每天固定時刻的排程' },
    { id: 'oncron', label: '掛 on_cron 每天 3 點' },
  ], { label: '每日那一片怎麼觸發', value: cfg.trig,
    onChange: (id) => { if (id == null) return; act('trig', id); } });

  const range = (key, label, min, max, step, help) => {
    const id = `ws-${key}-${uid}`;
    const input = h('input', { type: 'range', id, min: String(min), max: String(max), step: String(step), value: String(cfg[key]) });
    const out = h('output', { for: id });
    input.addEventListener('input', () => act(key, snap(Number(input.value), min, max, step)));
    const wrap = h('div', { class: 'ws-ctl ws-range' },
      h('label', { for: id }, h('span', {}, label), out), input, mkLive(key), h('small', {}, help));
    return { input, out, wrap };
  };
  const sCtl = range('s', '② 排程每天幾點跑', S_MIN, S_MAX, S_STEP, '03:00–08:00，一格 30 分；拉桿有焦點時可以用方向鍵調。');
  const uCtl = range('u', '③ 這一天上游幾點更新', U_MIN, U_MAX, U_STEP, '03:15–07:45，一格 30 分。');
  const noUpInput = h('input', { type: 'checkbox' });
  noUpInput.addEventListener('change', () => act('noUp', noUpInput.checked));

  const controls = h('div', { class: 'ws-box' },
    h('p', { class: 'ws-h' }, '你可以改的四樣'),
    h('div', { class: 'ws-ctl' }, h('span', { class: 'ws-ctl-l' }, '① 每日那一片怎麼觸發'), trigPick.el, mkLive('trig')),
    sCtl.wrap,
    uCtl.wrap,
    h('div', { class: 'ws-ctl' },
      h('span', { class: 'ws-ctl-l' }, '④ 上游這一天有沒有來'),
      h('label', { class: 'ws-sw' }, noUpInput, h('span', {}, '這一天上游沒有更新')),
      mkLive('noUp')));

  // ── 結果 ──
  const track = h('div', { class: 'ws-track', 'aria-hidden': 'true' });
  const ticks = h('div', { class: 'ws-ticks', 'aria-hidden': 'true' },
    ...[180, 240, 300, 360, 420, 480].map((m) => h('span', {}, hhmm(m))));
  const legend = h('div', { class: 'ws-legend', 'aria-hidden': 'true' });
  const log = h('ol', { class: 'ws-log', 'aria-label': '這一天依時間排的結果' });
  const rows = h('ul', { class: 'ws-rows' });
  const sum = h('p', { class: 'ws-sum', role: 'status' });
  const flash = h('div', { class: 'ws-flash', 'aria-live': 'polite', hidden: true });
  const msList = h('ol', { class: 'ws-ms' });

  // ── 最後一小題 ──
  const qOpts = shuffle(Q.options);
  const qBtns = h('div', { class: 'ws-btns' });
  const qMsg = h('p', { 'aria-live': 'polite' });
  const qShow = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ws-44', hidden: true }, '看答案');
  const qBtnEls = qOpts.map((o) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false' }, o.text);
    b.addEventListener('click', () => {
      if (qs.locked) return;
      qs.pick = o.id;
      if (o.id === Q.answer) qs.locked = true;
      else {
        qs.tries += 1;
        if (qs.tries >= 2) { qs.locked = true; qs.revealed = true; }
      }
      renderQ();
    });
    qBtns.append(b);
    return [o.id, b];
  });
  qShow.addEventListener('click', () => { qs.locked = true; qs.revealed = true; renderQ(); });

  const resetAll = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ws-44' }, '全部重來');
  const foot = h('small', {});

  const tool = h('div', { class: 'ws-tool' },
    controls,
    h('div', { class: 'ws-box' },
      h('p', { class: 'ws-h' }, '這一天的結果（03:00–08:00）'),
      sum, flash, track, ticks, legend, log, rows,
      h('p', { class: 'ws-fine' }, '這是簡化的示意，不是實測：時刻都是假設的情況。這裡只照第 05 節的規則推——排程時間到就跑、不看上游；on_cron 在 3 點之後、等上游這個週期更新過了才請求；掛 eager 的下游在上游更新後跟著更新。評估實際多久一次課文沒給，所以只寫「下一次評估」。')),
    h('div', { class: 'ws-box' },
      h('p', { class: 'ws-h' }, '試試看，把這四種情況都調出來'), msList),
    h('div', { class: 'ws-box' },
      h('p', {}, h('strong', {}, '最後一小題：'), Q.q), qBtns, qMsg, qShow));

  el.append(h('div', { class: 'ws' }, guessBox, tool, h('div', { class: 'ws-foot' }, foot, resetAll)));

  function syncInputs() {
    trigPick.set(cfg.trig);
    sCtl.input.value = String(cfg.s);
    uCtl.input.value = String(cfg.u);
    noUpInput.checked = cfg.noUp;
  }

  // 讀者動了一個控制項
  function act(key, value) {
    const before = { ...cfg };
    cfg = { ...cfg, [key]: value };
    flash.hidden = true;
    if (sameCfg(before, cfg)) {
      moved = { key, before, noop: true };
      renderAll();
      return;
    }
    moved = { key, before, noop: false };
    checkMissions();
    renderAll();
  }

  function checkMissions() {
    const now = hits(cfg);
    const fresh = [];
    for (const id of now) if (!prevHit.has(id) && !done[id]) fresh.push(id);
    prevHit = now;
    if (cfg.noUp) {
      if (cfg.trig === 'sched') seenNone.sched = cfg.s;
      else seenNone.oncron = true;
      if (seenNone.sched != null && seenNone.oncron && !done.none) fresh.push('none');
    }
    fresh.forEach((id) => {
      const m = MISSIONS.find((x) => x.id === id);
      done[id] = m.found({ ...cfg }, { ...seenNone });
    });
    if (fresh.length) {
      flash.hidden = false;
      flash.replaceChildren(...fresh.map((id) => {
        const m = MISSIONS.find((x) => x.id === id);
        return h('span', {}, `調出來了：${m.text}。${done[id]}`);
      }));
    }
  }

  resetAll.addEventListener('click', () => {
    guess = null;
    done = {};
    cfg = { ...GUESS_CFG };
    prevHit = hits(cfg);
    seenNone = { sched: null, oncron: false };
    moved = null;
    qs = { pick: null, tries: 0, locked: false, revealed: false };
    syncInputs();
    flash.hidden = true;
    renderAll();
    guessBtnEls[0][1].focus();
  });

  const pos = (m) => `${(((m - DAY_START) / (DAY_END - DAY_START)) * 100).toFixed(1)}%`;
  const logItem = (t, text, cls = '') => h('li', { class: cls }, h('b', {}, t), h('span', {}, text));
  const rowItem = (k, v, tone) => h('li', {}, h('span', {}, k), h('span', { class: `ws-v${tone ? ` is-${tone}` : ''}` }, v));

  // 每個控制項自己的那一句（目前代表什麼）
  function selfLine(key) {
    const { trig, s, u, noUp } = cfg;
    if (key === 'trig') {
      return trig === 'sched'
        ? { text: `現在是排程：每天 ${hhmm(s)} 時間到就跑，不看上游。` }
        : { text: '現在是 on_cron：3 點之後、等上游這個週期更新過了才請求。' };
    }
    if (key === 's') {
      if (trig !== 'sched') return { off: true, text: `on_cron 固定在每天 3 點，排程的時刻（目前 ${hhmm(s)}）這時用不到。` };
      if (noUp) return { text: `排程 ${hhmm(s)}，上游這一天沒有更新。` };
      return { text: u < s ? `排程 ${hhmm(s)}，上游 ${hhmm(u)} 比它早 ${gap(s - u)}。` : `排程 ${hhmm(s)}，上游 ${hhmm(u)} 比它晚 ${gap(u - s)}。` };
    }
    if (key === 'u') {
      if (noUp) return { off: true, text: `勾了「這一天上游沒有更新」，這一格（目前 ${hhmm(u)}）用不到。` };
      if (trig === 'sched') return { text: u < s ? `上游 ${hhmm(u)} 更新，排程 ${hhmm(s)} 之前就到了。` : `上游 ${hhmm(u)} 更新，這時排程 ${hhmm(s)} 已經跑過了。` };
      return { text: `上游 ${hhmm(u)} 更新，on_cron 等它到了才請求。` };
    }
    return { text: noUp ? '上游這一天沒有更新。' : `上游這一天有更新（${hhmm(u)}）。` };
  }

  function movedLine() {
    if (!moved) return '';
    if (moved.noop) return '這一個本來就選著，這次沒有變。';
    const rb = simulate(moved.before);
    const rn = simulate(cfg);
    const ob = overall(moved.before);
    if (ob === overall(cfg)) return '剛才也是這樣，整體結論沒變。';
    if (dataWord(rb) === dataWord(rn)) return `剛才：${ob}。用的資料沒變，只有跑的時刻變了。`;
    return `剛才：${ob}。結果翻過來了：從「${dataWord(rb)}」變成「${dataWord(rn)}」。`;
  }

  function renderLive() {
    const all = overall(cfg);
    for (const key of ['trig', 's', 'u', 'noUp']) {
      const me = selfLine(key);
      const parts = [me.text, ` 整體：${all}。`];
      if (moved && moved.key === key) parts.push(` ${movedLine()}`);
      live[key].className = `ws-live${me.off ? ' is-off' : ''}`;
      live[key].textContent = parts.join('');
    }
  }

  function renderQ() {
    for (const [id, b] of qBtnEls) {
      b.setAttribute('aria-pressed', String(qs.pick === id));
      b.disabled = qs.locked;
    }
    const ans = Q.options.find((x) => x.id === Q.answer);
    const picked = Q.options.find((x) => x.id === qs.pick);
    qShow.hidden = !(qs.pick && !qs.locked && qs.tries >= 1);
    if (qs.pick == null && !qs.revealed) {
      qMsg.textContent = '';
    } else if (qs.pick === Q.answer) {
      qMsg.textContent = `對。${ans.why}`;
    } else if (!qs.revealed) {
      qMsg.textContent = `還不對。提示：${Q.hint} 可以再選一次，或按「看答案」。`;
    } else {
      const mine = picked ? `你選的「${picked.text}」：${picked.why} ` : '';
      qMsg.textContent = `${mine}正解是「${ans.text}」：${ans.why}`;
    }
  }

  function renderAll() {
    for (const [id, b] of guessBtnEls) {
      b.setAttribute('aria-pressed', String(guess === id));
      b.disabled = guess != null;
    }
    if (guess == null) {
      guessMsg.textContent = '猜完會打開下面的模擬，一開始就是這一題的情況。';
    } else {
      const g = simulate(GUESS_CFG);
      const truth = g.fresh ? 'new' : 'old';
      const label = guessOpts.find((x) => x.id === guess).label;
      const tail = sameCfg(cfg, GUESS_CFG)
        ? '下面現在就是這一題的情況；接著自己換觸發方式、拉時刻、開關「上游沒有更新」，看結果什麼時候翻過來。'
        : '下面的設定已經改過了；按最下面的「全部重來」可以回到這一題的情況。';
      guessMsg.textContent = `你猜「${label}」。照題目的情況（排程 ${hhmm(GUESS_S)}、上游 ${hhmm(GUESS_U)}）排出來：${hhmm(GUESS_S)} 那一跑用的是${g.fresh ? '這一天新的' : '前一天舊的'}資料——${guess === truth ? '猜對了' : '跟你猜的不一樣'}。${tail}`;
    }
    tool.hidden = guess == null;

    const { trig, s, u, noUp } = cfg;
    const r = simulate(cfg);
    const clock = trig === 'sched' ? s : CRON;

    sCtl.out.textContent = hhmm(s);
    uCtl.out.textContent = noUp ? '這一天沒有更新' : hhmm(u);
    sCtl.input.disabled = trig !== 'sched';
    uCtl.input.disabled = noUp;
    renderLive();

    // 時間軸：直線是排程／cron 的時刻，灰點是上游更新，綠點或紅點是每日那一片開跑
    const mks = [h('span', { class: 'ws-mk is-clock', style: `left:${pos(clock)}` })];
    if (!noUp) mks.push(h('span', { class: 'ws-mk is-up', style: `left:${pos(u)}` }, '上'));
    if (r.ran) {
      const at = r.runAt != null ? r.runAt : Math.min(u + 8, DAY_END);
      mks.push(h('span', { class: `ws-mk is-run${r.fresh ? '' : ' is-stale'}`, style: `left:${pos(at)}` }, '跑'));
    }
    track.replaceChildren(...mks);
    legend.replaceChildren(
      h('span', { class: 'l-clock' }, trig === 'sched' ? `排程的時刻 ${hhmm(s)}` : 'on_cron 的 3 點'),
      h('span', { class: noUp ? 'l-none' : 'l-up' }, noUp ? '上游這一天沒有更新' : `上：上游 ${hhmm(u)} 更新`),
      h('span', { class: r.ran ? (r.fresh ? 'l-run' : 'l-stale') : 'l-none' }, r.ran ? `跑：每日那一片開跑（${r.fresh ? '新資料' : '舊資料'}）` : '每日那一片這一天沒有跑'));

    // 依時間排的紀錄
    const items = [];
    if (trig === 'sched') {
      const runText = r.fresh
        ? '排程發單子：每日那一片開跑，上游已經更新，用這一天新的資料'
        : '排程發單子：每日那一片開跑，上游還沒更新，用前一天舊的資料';
      const ev = [];
      ev.push({ t: s, node: logItem(hhmm(s), runText, r.fresh ? 'is-ok' : 'is-bad') });
      ev.push({ t: s + 1, node: logItem('接著', `評估：下游被請求（eager 跟著每日那一片，一樣是${r.fresh ? '新' : '舊'}資料）`) });
      if (!noUp) ev.push({ t: u, node: logItem(hhmm(u), u < s ? '上游更新了' : '上游更新了，但排程今天已經發過單子，不會再跑一次', 'is-ev') });
      ev.sort((a, b) => a.t - b.t).forEach((e) => items.push(e.node));
      if (noUp) items.push(logItem('整天', '上游沒有更新', 'is-ev'));
    } else {
      items.push(logItem('03:00', 'cron 時刻過了，但上游這個週期還沒更新：評估，沒有請求'));
      if (noUp) {
        items.push(logItem('之後', '上游整天沒有更新：每一次評估都沒有請求', 'is-ev'));
      } else {
        items.push(logItem(hhmm(u), '上游更新了', 'is-ev'));
        items.push(logItem('下一次', '評估：每日那一片被請求，用這一天新的資料', 'is-ok'));
        items.push(logItem('再下一次', '評估：下游被請求（eager 跟著每日那一片）'));
      }
    }
    log.replaceChildren(...items);

    rows.replaceChildren(
      rowItem('每日那一片用的資料', r.ran ? (r.fresh ? '這一天新的' : '前一天舊的') : '這一天沒有跑', r.ran ? (r.fresh ? 'ok' : 'bad') : ''),
      rowItem('什麼時候跑', r.runAt != null ? hhmm(r.runAt) : r.ran ? `上游 ${hhmm(u)} 更新後的下一次評估` : '沒有跑'),
      rowItem('下游（eager）', r.ran ? `跟著更新，一樣是${r.fresh ? '新' : '舊'}資料` : '沒有東西可以跟，不動'),
      rowItem('有沒有錯誤訊息', '沒有'));

    let tone;
    let text;
    if (trig === 'sched' && noUp) {
      tone = 'bad';
      text = `上游整天沒更新，排程 ${hhmm(s)} 照樣跑，拿前一天的資料算出一份看起來正常的結果，下游也跟著。`;
    } else if (trig === 'sched' && !r.fresh) {
      tone = 'bad';
      text = `排程 ${hhmm(s)} 準時跑，可是上游 ${hhmm(u)} 才更新：每日那一片和下游都用前一天的資料，整條線沒有錯誤訊息。`;
    } else if (trig === 'sched') {
      tone = '';
      text = `這一天上游 ${hhmm(u)} 更新、比排程 ${hhmm(s)} 早，拿到新資料，但上游到了之後又等了 ${gap(r.waited)}。上游哪天晚過 ${hhmm(s)}，就翻回舊資料。`;
    } else if (noUp) {
      tone = 'ok';
      text = '上游整天沒更新，on_cron 整天都不請求：沒有拿舊資料去算。這時的「沒動靜」是對的。';
    } else {
      tone = 'ok';
      text = `3 點過了先不動，等上游 ${hhmm(u)} 更新後才請求，用的是這一天新的資料。把上游拉到別的時刻，只有跑的時刻跟著上游移動。`;
    }
    sum.className = `ws-sum${tone ? ` is-${tone}` : ''}`;
    sum.textContent = text;

    const nowHit = hits(cfg);
    msList.replaceChildren(...MISSIONS.map((m) => {
      const isDone = done[m.id] != null;
      let note = null;
      if (!isDone && nowHit.has(m.id)) {
        note = '畫面現在就是這個情況，可是從起點到現在一直都是，還不算你調出來的。先調到別的情況，再調回來。';
      } else if (!isDone && m.id === 'none' && (seenNone.sched != null) !== seenNone.oncron) {
        note = seenNone.oncron ? '已經看過 on_cron 這一天沒有上游，還差排程那一邊。' : '已經看過排程這一天沒有上游，還差 on_cron 那一邊。';
      }
      return h('li', { class: isDone ? 'is-done' : '' },
        h('span', { class: 'ws-mk2' }, isDone ? '✓ 調出來了' : '還沒調出來'),
        m.text,
        isDone ? h('p', {}, done[m.id]) : note ? h('p', {}, note) : null);
    }));

    renderQ();

    const n = MISSIONS.filter((m) => done[m.id] != null).length;
    foot.textContent = guess == null ? '' : `四種情況已調出 ${n} 種。`;
  }

  syncInputs();
  renderAll();
}
