// agent 迴圈逐步執行器：取代舊的六張三選一情境卡。
// 讀者先猜「工具結果沒塞回對話，第 2 次呼叫時模型手上有沒有天氣資料」，再自己換問題、切換「工具結果塞回對話」開關，
// 按「下一步」一步一步看：對話裡有什麼（模型看得到的全部）、你的程式手上有什麼（模型看不到）、每次呼叫模型送出幾則。
// 只用課文給的東西：第 01 節的迴圈骨架（結果塞回對話再呼叫模型）、第 02 節「API 無狀態，每一輪重送全部歷史」、
// 開場播放器的實測紀錄（台北 24 度、小雨、降雨機率 80% 是教學模擬資料；兩段模型回答是實測輸出）。
// 花蓮、三個城市沒有實測紀錄：照迴圈骨架推演，不寫模型會回什麼字，也不編天氣數字。畫面上會說明這是簡化的示意。

const QS = [
  { id: 'taipei', label: '台北天氣（要查一次）', q: '台北現在天氣怎麼樣？出門要帶傘嗎？', cities: ['台北'] },
  { id: 'hualien', label: '花蓮天氣（資料裡沒有）', q: '花蓮現在天氣怎麼樣？出門要帶傘嗎？', cities: ['花蓮'] },
  { id: 'photo', label: '光合作用（不用查）', q: '什麼是光合作用？用一句話說明。', cities: [] },
  { id: 'three', label: '三個城市（要查三次）', q: '台北、台中、高雄現在各是什麼天氣？', cities: ['台北', '台中', '高雄'] },
];

// 開場播放器的實測紀錄（qwen3.5-2b、temperature=0、2026-08）
const ANSWER = {
  taipei: '根據工具回傳的結果，台北目前氣溫為 24 度，天氣狀況為小雨，降雨機率為 80%。因此，您出門時建議攜帶雨傘。',
  photo: '光合作用是植物利用陽光將二氧化碳和水轉化為葡萄糖並釋放氧氣的過程。',
};
const RESULT = {
  台北: '台北：24 度、小雨、降雨機率 80%',
  花蓮: '查不到花蓮的資料',
  台中: '台中的天氣（氣溫、天氣狀況、降雨機率）',
  高雄: '高雄的天氣（氣溫、天氣狀況、降雨機率）',
};
const json = (city) => `{"tool": "get_weather", "args": {"city": "${city}"}}`;

const MISSIONS = [
  { id: 'feed', text: '問台北：開關關著跑到底，再打開跑到底，比比第 2 次呼叫模型時它手上有什麼' },
  { id: 'hualien', text: '換成花蓮（資料裡沒有），開關打開跑到底：查不到時，模型看得到什麼' },
  { id: 'photo', text: '換成光合作用跑到底：沒有呼叫工具，算不算走完' },
  { id: 'three', text: '換成三個城市，開關打開跑到底：看每一次呼叫模型送出幾則' },
];

// seen：看過答案了（「全部重來」也不清掉）；replay：這次的猜測是看過答案之後的重答。
// stuckTaipei／endTaipei：問台北時，開關關著、打開各自跑到底過沒有（順序不限）。
const DEFAULT = { guess: null, replay: false, seen: false, q: 'taipei', feed: false, stuckTaipei: false, endTaipei: false, done: {} };

// 每種跑到底的結果，一句短標籤（控制項下方、翻轉訊息用）
const LABEL = {
  stuck: '✗ 卡住',
  taipei: '✓ 照查到的結果回答',
  hualien: '✓ 模型知道查不到',
  photo: '✓ 一輪就結束',
  three: '✓ 三個結果都在對話裡',
};
const Q_SHORT = { taipei: '台北', hualien: '花蓮', photo: '光合作用', three: '三個城市' };
const Q_DESC = {
  taipei: '問台北：要查 1 次天氣。',
  hualien: '問花蓮：資料裡沒有，工具會回「查不到」。',
  photo: '問光合作用：不用查天氣。',
  three: '問三個城市：要查 3 次天氣。',
};

// 這個設定跑到底的結論（從 build 的最後一步算出來）
function outcome(qid, feed) {
  const st = build(qid, feed).at(-1);
  const n = st.calls.length;
  const last = st.calls[n - 1];
  let text;
  if (st.end === 'stuck') text = `跑到底：模型被呼叫 ${n} 次，第 ${n} 次只送出 ${last} 則，卡住（手上沒有${st.city}的天氣）。`;
  else if (st.end === 'photo') text = `跑到底：模型只被呼叫 ${n} 次、送出 ${last} 則，沒有呼叫工具就回答。`;
  else if (st.end === 'three') text = `跑到底：模型被呼叫 ${n} 次（送出 ${st.calls.join('、')} 則，累計 ${st.calls.reduce((a, b) => a + b, 0)} 則），三個結果都在對話裡。`;
  else if (st.end === 'hualien') text = `跑到底：模型被呼叫 ${n} 次，第 ${n} 次送出 ${last} 則，看得到「查不到花蓮的資料」。`;
  else text = `跑到底：模型被呼叫 ${n} 次，第 ${n} 次送出 ${last} 則，看得到台北的天氣，照著回答。`;
  return { end: st.end, city: st.city, label: LABEL[st.end], text };
}

// 依問題與開關，照第 01 節的迴圈骨架產生每一步的畫面
function build(qid, feed) {
  const Q = QS.find((x) => x.id === qid);
  const steps = [];
  let conv = [];
  let prog = [];
  const calls = [];
  let uid = 0;
  const msg = (role, text, extra = {}) => ({ id: ++uid, role, text, ...extra });
  const snap = (o) => steps.push({ conv: conv.slice(), prog: prog.slice(), calls: calls.slice(), ...o });
  const callModel = () => {
    calls.push(conv.length);
    return calls.length;
  };

  const u = msg('user', Q.q);
  conv.push(u);
  snap({ title: '使用者提問', text: '使用者的問題放進對話。對話裡現在只有這一則。', fresh: [u.id] });

  let k = callModel();
  snap({
    title: `第 ${k} 次呼叫模型`,
    text: `把對話裡的 ${conv.length} 則全部送出去。API 無狀態，模型只看得到這次送去的內容。`,
    call: true,
  });

  if (!Q.cities.length) {
    const a = msg('answer', ANSWER.photo, { real: true });
    conv.push(a);
    snap({
      title: '模型直接回答',
      text: '模型回的是一段文字，不是 JSON：它判斷這題不用查工具。迴圈在這裡結束。',
      fresh: [a.id], end: 'photo',
    });
    return steps;
  }

  for (let c = 0; c < Q.cities.length; c++) {
    const city = Q.cities[c];
    const j = msg('call', json(city), { mono: true, real: city === '台北' && qid === 'taipei' });
    prog.push(j);
    snap({
      title: '模型回了一段 JSON',
      text: `模型只吐出一段 JSON 文字，說它想查${city}的天氣；它自己沒有執行任何東西。這段文字先到了你的程式手上。`,
      fresh: [j.id],
    });

    const r = msg('tool', RESULT[city], { miss: city === '花蓮' });
    prog.push(r);
    snap({
      title: '你的程式執行工具',
      text: city === '花蓮'
        ? '動手的是你的程式。資料裡沒有花蓮，工具回「查不到」。查不到也是一種結果。'
        : `動手的是你的程式：查到了${city}的天氣。現在這個結果只在你的程式手上。`,
      fresh: [r.id],
    });

    if (feed) {
      conv.push(j, r);
      prog = [];
      snap({ title: '塞回對話', text: '模型的 JSON 和工具結果都塞回對話。', fresh: [j.id, r.id] });
    } else {
      conv.push(j);
      prog = [r];
      snap({
        title: '只塞回了模型的 JSON',
        text: '程式把模型的 JSON 塞回對話，工具結果卻留在程式裡，沒有進對話。',
        fresh: [j.id], dropped: true,
      });
    }

    k = callModel();
    const last = c === Q.cities.length - 1;
    if (!feed) {
      snap({
        title: `第 ${k} 次呼叫模型`,
        text: `送出對話裡的 ${conv.length} 則。對話停在「我要查${city}」，模型手上沒有${city}的天氣資料。`,
        call: true, end: 'stuck', city,
      });
      return steps;
    }
    if (!last) {
      snap({
        title: `第 ${k} 次呼叫模型`,
        text: `送出對話裡的全部 ${conv.length} 則，比上一次多了剛塞回去的 2 則。模型看得到${city}的結果，接著要查下一個城市。`,
        call: true,
      });
      continue;
    }
    if (qid === 'taipei') {
      snap({
        title: `第 ${k} 次呼叫模型`,
        text: `送出對話裡的全部 ${conv.length} 則，裡面有台北的天氣結果。`,
        call: true,
      });
      const a = msg('answer', ANSWER.taipei, { real: true });
      conv.push(a);
      snap({
        title: '模型整合出回答',
        text: '這次模型回的是一段文字，不是 JSON，迴圈結束。回答裡的數字和塞回對話的結果一致。',
        fresh: [a.id], end: 'taipei',
      });
    } else if (qid === 'hualien') {
      snap({
        title: `第 ${k} 次呼叫模型`,
        text: `送出對話裡的全部 ${conv.length} 則，裡面有「查不到花蓮的資料」。`,
        call: true, end: 'hualien',
      });
    } else {
      snap({
        title: `第 ${k} 次呼叫模型`,
        text: `送出對話裡的全部 ${conv.length} 則，三個城市的結果都在裡面。`,
        call: true, end: 'three',
      });
    }
  }
  return steps;
}

const CSS = `
.lr { display: grid; gap: .85rem; }
.lr-box { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.lr-box p { margin: 0; line-height: 1.65; }
.lr-guess-btns { display: flex; flex-wrap: wrap; gap: .5rem; }
.lr-guess-btns .ac-btn { min-height: 44px; min-width: 6rem; justify-content: center; }
.lr-guess-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); font-weight: 700; }
.lr-guess-btns .ac-btn:disabled { cursor: default; }
.lr-tool { display: grid; gap: .85rem; }
.lr-tool[hidden] { display: none; }
.lr-lab { margin: 0; font-size: .9rem; font-weight: 700; color: var(--ac-fg); }
.lr-row { display: grid; gap: .35rem; }
.lr-row .ac-choice__btn { min-height: 44px; }
.lr-switch { display: flex; align-items: center; gap: .6rem; min-height: 44px; padding: .35rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); cursor: pointer; line-height: 1.5; }
.lr-switch input { width: 1.35rem; height: 1.35rem; margin: 0; flex: none; accent-color: var(--ac-accent); }
.lr-switch b { font-variant-numeric: tabular-nums; }
.lr-switch:focus-within { box-shadow: var(--ac-focus-ring); }
.lr-res { display: grid; gap: .7rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.lr-cap { margin: 0; padding: .5rem .7rem; border-left: 4px solid var(--ac-accent); background: var(--ac-surface); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.65; }
.lr-cap strong { display: block; }
.lr-cols { display: grid; gap: .7rem; }
@container (min-width: 560px) { .lr-cols { grid-template-columns: 3fr 2fr; } }
.lr-col { display: grid; align-content: start; gap: .4rem; min-width: 0; }
.lr-col h4 { margin: 0; font-size: .9rem; }
.lr-col h4 small { font-weight: 400; color: var(--ac-fg-muted); }
.lr-list { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.lr-msg { padding: .4rem .6rem; border: 1px solid var(--ac-border); border-left-width: 4px; border-radius: var(--ac-radius-sm); background: var(--ac-surface); line-height: 1.55; overflow-wrap: anywhere; }
.lr-msg .lr-who { display: block; font-size: .78rem; font-weight: 700; color: var(--ac-fg-muted); }
.lr-msg code { font-size: .85rem; white-space: normal; overflow-wrap: anywhere; }
.lr-msg--user { border-left-color: var(--ac-cat-1); }
.lr-msg--call { border-left-color: var(--ac-cat-2); }
.lr-msg--answer { border-left-color: var(--ac-cat-2); }
.lr-msg--tool { border-left-color: var(--ac-cat-3); }
.lr-msg.is-fresh { border-color: var(--ac-accent); border-left-color: var(--ac-accent); box-shadow: 0 0 0 1px var(--ac-accent); }
.lr-empty { padding: .4rem .6rem; border: 1px dashed var(--ac-border); border-radius: var(--ac-radius-sm); color: var(--ac-fg-muted); font-size: .88rem; }
.lr-calls { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.lr-call { display: grid; grid-template-columns: 6.2em minmax(0, 1fr) 3em; gap: .5rem; align-items: center; font-size: .88rem; font-variant-numeric: tabular-nums; }
.lr-call .lr-track { height: 14px; border-radius: 3px; background: var(--ac-surface-2); overflow: hidden; }
.lr-call .lr-fill { display: block; height: 100%; background: var(--ac-cat-1); }
.lr-call.is-now .lr-fill { background: var(--ac-accent); }
.lr-call b { text-align: right; }
.lr-sum { margin: 0; font-size: .92rem; }
.lr-verdict { margin: 0; padding: .55rem .75rem; border-left: 4px solid var(--ac-ok); background: var(--ac-ok-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.65; }
.lr-verdict.is-bad { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.lr-verdict[hidden] { display: none; }
.lr-verdict strong { display: block; }
.lr-fine { margin: 0; font-size: .82rem; line-height: 1.6; color: var(--ac-fg-muted); }
.lr-flash { margin: 0; padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); line-height: 1.65; }
.lr-flash[hidden] { display: none; }
.lr-ms { display: grid; gap: .45rem; }
.lr-ms-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.lr-ms-head p { margin: 0; font-weight: 700; }
.lr-ms ol { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.lr-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); line-height: 1.6; }
.lr-ms li.is-done { border-color: var(--ac-ok); }
.lr-ms li .lr-st { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.lr-ms li.is-done .lr-st { color: var(--ac-ok); }
.lr-ms li p { margin: .3rem 0 0; font-size: .92rem; }
.lr-ask { display: grid; gap: .45rem; }
.lr-ask blockquote { margin: 0; padding: .5rem .75rem; border-left: 4px solid var(--ac-border-strong); background: var(--ac-surface); line-height: 1.65; }
.lr-ask-head { display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
.lr-ask-head p { margin: 0; font-weight: 700; }
.lr-line { margin: 0; font-size: .9rem; line-height: 1.6; }
.lr-line strong { font-weight: 700; }
.lr-cap .lr-cap-sum { display: block; margin-top: .3rem; font-weight: 700; }
.lr .ac-stepper .ac-btn, .lr-ms-head .ac-btn, .lr-ask-head .ac-btn, .lr-ask-head button { min-height: 44px; }
`;

const ASK = '請幫我的 agent 加一個查天氣的工具。工具跑完的結果，包括查不到，都要塞回對話再呼叫模型。'
  + '做完用一題要查天氣、一題不用查的問題各跑一次，把每次呼叫模型時送出的對話列給我看。';

export function mount(el, ctx) {
  const { h, choiceGroup, copyButton } = ctx.lib;
  ctx.css(CSS);

  const store = ctx.persist('loop', {
    default: DEFAULT,
    version: 1,
    validate: (v) => v && typeof v === 'object' && QS.some((x) => x.id === v.q) && typeof v.feed === 'boolean'
      && (v.guess === null || v.guess === 'yes' || v.guess === 'no') && v.done && typeof v.done === 'object',
  });
  let s = { ...DEFAULT, ...store.get(), done: { ...store.get().done } };
  if (s.guess != null) s.seen = true;   // 舊存檔沒有 seen：猜過就算看過答案
  let lastChange = null;                 // 剛動過的控制項：{ kind: 'q'|'feed', from, to, before, after }
  const save = () => store.set({ ...s, done: { ...s.done } });
  let steps = build(s.q, s.feed);

  // ---- 先猜 ----
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtns = h('div', { class: 'lr-guess-btns' });
  const guessOpts = [{ id: 'yes', label: '有' }, { id: 'no', label: '沒有' }];
  if (Math.random() < 0.5) guessOpts.reverse();
  guessOpts.forEach((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', 'data-guess': g.id }, g.label);
    b.addEventListener('click', () => {
      if (s.guess != null) return;
      s = { ...DEFAULT, done: {}, guess: g.id, replay: s.seen, seen: true };
      lastChange = null;
      save();
      syncControls();
      rebuild();
      renderAll();
      player.el.querySelector('.ac-stepper__next')?.focus();
    });
    guessBtns.append(b);
  });
  const guessBox = h('div', { class: 'lr-box' },
    h('p', {}, h('strong', {}, '先猜一下：'),
      '使用者問台北的天氣，工具也查到了，可是你的程式沒把這個結果塞回對話，就再呼叫一次模型。第 2 次被呼叫時，模型手上有台北的天氣資料嗎？'),
    guessBtns, guessMsg);

  // ---- 控制項 ----
  const qPick = choiceGroup(QS.map((x) => ({ id: x.id, label: x.label })), {
    label: '使用者問的問題', value: s.q, variant: 'pill',
    onChange: (id) => { if (id && id !== s.q) { change('q', id); } },
  });
  const feedBox = h('input', { type: 'checkbox', role: 'switch' });
  const feedState = h('b', {});
  feedBox.addEventListener('change', () => { if (feedBox.checked !== s.feed) change('feed', feedBox.checked); });
  const feedLabel = h('label', { class: 'lr-switch' }, feedBox,
    h('span', {}, '工具跑完，把結果塞回對話：', feedState));
  // 每個控制項正下方一行：這一項的狀態＋（剛動過時）這一步的變化＋整體結論
  const qLine = h('p', { class: 'lr-line', 'aria-live': 'polite' });
  const feedLine = h('p', { class: 'lr-line', 'aria-live': 'polite' });
  const ctl = h('div', { class: 'lr-row' },
    h('div', { class: 'lr-row' }, h('p', { class: 'lr-lab' }, '使用者問的問題'), qPick.el, qLine),
    h('div', { class: 'lr-row' }, h('p', { class: 'lr-lab' }, '你的程式怎麼寫'), feedLabel, feedLine));

  function change(kind, to) {
    const before = outcome(s.q, s.feed);
    const from = kind === 'q' ? s.q : s.feed;
    if (kind === 'q') s.q = to; else s.feed = to;
    lastChange = { kind, from, to, before, after: outcome(s.q, s.feed) };
    save(); rebuild(); renderAll();
  }

  // ---- 結果 ----
  const cap = h('p', { class: 'lr-cap', 'aria-live': 'polite' });
  const convList = h('ol', { class: 'lr-list' });
  const progList = h('ul', { class: 'lr-list' });
  const callList = h('ol', { class: 'lr-calls' });
  const callSum = h('p', { class: 'lr-sum' });
  const verdict = h('p', { class: 'lr-verdict', hidden: true });
  const player = ctx.stepper({
    count: steps.length,
    interval: 1800,
    render: (i) => renderStep(i),
  });
  const res = h('div', { class: 'lr-res' },
    player.el, cap,
    h('div', { class: 'lr-cols' },
      h('div', { class: 'lr-col' }, h('h4', {}, '對話 ', h('small', {}, '（模型被呼叫時看得到的全部）')), convList),
      h('div', { class: 'lr-col' }, h('h4', {}, '你的程式手上 ', h('small', {}, '（模型看不到）')), progList)),
    h('div', { class: 'lr-col' }, h('h4', {}, '每次呼叫模型，送出幾則對話'), callList, callSum),
    verdict,
    h('p', { class: 'lr-fine' },
      '這是簡化的示意，不是實測：照第 01 節的迴圈骨架一步一步推，只數對話的則數，不算 system prompt。'
      + '台北的天氣是開場播放器用的教學模擬資料，兩段模型回答出自開場播放器的實測紀錄；'
      + '花蓮和三個城市沒有實測，這裡假設模型一次查一個城市，也不替模型寫它會回什麼。'));

  // ---- 任務 ----
  const flash = h('p', { class: 'lr-flash', hidden: true, 'aria-live': 'polite' });
  const msList = h('ol', {});
  const msCount = h('p', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  reset.addEventListener('click', () => {
    const seen = s.seen;
    store.reset();
    s = { ...DEFAULT, done: {}, seen };
    if (seen) save();
    lastChange = null;
    flash.hidden = true;
    syncControls();
    rebuild();
    renderAll();
    guessBtns.querySelector('button')?.focus();
  });
  const ms = h('div', { class: 'lr-ms' }, h('div', { class: 'lr-ms-head' }, msCount, reset), msList);

  const ask = h('div', { class: 'lr-ask' },
    h('div', { class: 'lr-ask-head' }, h('p', {}, '把試出來的事交代給 AI（可以直接貼）'), copyButton(() => ASK, { label: '複製這段交代' })),
    h('blockquote', {}, ASK));

  const tool = h('div', { class: 'lr-tool' }, ctl, res, flash, ms, ask);
  el.append(h('div', { class: 'lr' }, guessBox, tool));

  function insight(id, st) {
    const sends = st.calls.join('、');
    const total = st.calls.reduce((a, b) => a + b, 0);
    if (id === 'feed') {
      return '同一題，只差工具結果有沒有塞回對話。打開時，第 2 次呼叫送出 3 則，模型看得到 24 度、小雨、降雨機率 80%，照著回答；'
        + '關掉時只送出 2 則，對話停在「我要查台北」。工具在你的程式裡跑得再成功，沒寫進對話，對模型來說就等於沒發生。';
    }
    if (id === 'hualien') {
      return '查不到也是一種結果。把「查不到花蓮的資料」塞回對話，模型才知道發生了什麼，可以修正或收尾；'
        + '開關關著再跑一次花蓮，模型手上什麼都沒有，跟台北卡住的情況一樣。';
    }
    if (id === 'photo') {
      return '模型只被呼叫 1 次，回的是一段文字而不是 JSON，迴圈就結束了。判斷這題不用查工具，也是決策的一部分。'
        + '所以要確認天氣工具有沒有接好，得拿真的需要查天氣的問題去試。';
    }
    return `每一次呼叫送出的則數都比上一次多（${sends} 則，累計 ${total} 則）。API 無狀態，每一輪都要重送全部歷史，上下文帳就是這樣滾大的。`
      + '前面的對話不能刪：裡面有之前查到的結果。';
  }

  // 跑到底時檢查任務；這一步剛完成的任務回傳它的 id
  function checkMission(st) {
    if (!st.end) return null;
    if (s.q === 'taipei' && st.end === 'stuck' && !s.stuckTaipei) { s.stuckTaipei = true; save(); }
    if (st.end === 'taipei' && !s.endTaipei) { s.endTaipei = true; save(); }
    let id = null;
    if (s.q === 'taipei' && s.stuckTaipei && s.endTaipei) id = 'feed';
    else if (st.end === 'hualien' || st.end === 'photo' || st.end === 'three') id = st.end;
    if (!id || s.done[id]) return null;
    const text = insight(id, st);
    s.done = { ...s.done, [id]: text };
    save();
    const m = MISSIONS.find((x) => x.id === id);
    flash.hidden = false;
    flash.replaceChildren(h('strong', {}, `做到了（${m.text}）`), h('br'), text);
    renderMissions();
    return id;
  }

  function msgNode(m, fresh) {
    const who = {
      user: '使用者',
      call: m.real ? '模型（實測輸出）' : '模型',
      tool: '工具結果',
      answer: m.real ? '模型的回答（實測輸出）' : '模型的回答',
    }[m.role];
    return h('li', { class: `lr-msg lr-msg--${m.role}${fresh ? ' is-fresh' : ''}` },
      h('span', { class: 'lr-who' }, who, fresh ? '・剛加進來' : ''),
      m.mono ? h('code', {}, m.text) : m.text);
  }

  function renderStep(i) {
    const st = steps[i];
    if (!st) return;
    const fresh = new Set(st.fresh || []);
    const newly = checkMission(st);
    // 播放器正下方：這一步＋整體結論（跑到底了沒、結果是什麼）＋剛完成的任務
    const o = outcome(s.q, s.feed);
    const tail = [h('span', { class: 'lr-cap-sum' }, st.end
      ? `跑到底了：${o.label}。`
      : `第 ${i + 1}／${steps.length} 步，還沒跑到底；這個設定${o.text.replace('跑到底：', '跑到底會是：')}`)];
    if (newly) tail.push(h('span', { class: 'lr-cap-sum' }, `試出來了：${MISSIONS.find((x) => x.id === newly).text}（說明在下面的框）`));
    cap.replaceChildren(h('strong', {}, st.title), st.text, ...tail);
    convList.replaceChildren(...st.conv.map((m) => msgNode(m, fresh.has(m.id))));
    progList.replaceChildren(...(st.prog.length
      ? st.prog.map((m) => msgNode(m, fresh.has(m.id)))
      : [h('li', { class: 'lr-empty' }, '（沒有）')]));
    if (st.dropped) progList.append(h('li', { class: 'lr-empty' }, '↑ 這個結果沒有進對話'));

    const MAX = 7;
    callList.replaceChildren(...(st.calls.length ? st.calls.map((n, k) => h('li', {
      class: `lr-call${st.call && k === st.calls.length - 1 ? ' is-now' : ''}`,
      'aria-label': `第 ${k + 1} 次呼叫，送出 ${n} 則`,
    },
    h('span', {}, `第 ${k + 1} 次呼叫`),
    h('span', { class: 'lr-track', 'aria-hidden': 'true' }, h('span', { class: 'lr-fill', style: `width:${(n / MAX) * 100}%` })),
    h('b', {}, `${n} 則`))) : [h('li', { class: 'lr-empty' }, '（還沒呼叫模型）')]));
    const total = st.calls.reduce((a, b) => a + b, 0);
    callSum.textContent = st.calls.length ? `模型被呼叫 ${st.calls.length} 次，累計送出 ${total} 則對話。` : '';

    verdict.hidden = !st.end;
    verdict.classList.toggle('is-bad', st.end === 'stuck');
    if (st.end === 'stuck') {
      verdict.replaceChildren(h('strong', {}, `✗ 卡住了：模型手上沒有${st.city}的天氣資料`),
        `天氣資料在你的程式手上，對話裡沒有，模型看不到。它只能再要一次，或不靠資料回答；不管哪一種，都不是照查到的結果回答。把上面的開關打開再跑一次看看。`);
    } else if (st.end === 'taipei') {
      verdict.replaceChildren(h('strong', {}, '✓ 迴圈走完：模型照查到的結果回答'),
        '工具結果塞回了對話，第 2 次呼叫時模型看得到 24 度、小雨、降雨機率 80%。');
    } else if (st.end === 'hualien') {
      verdict.replaceChildren(h('strong', {}, '✓ 模型知道「查不到」'),
        '查不到也塞回對話了。模型看得到發生了什麼，可以修正或收尾，例如告訴使用者目前查不到花蓮。');
    } else if (st.end === 'photo') {
      verdict.replaceChildren(h('strong', {}, '✓ 一輪就結束：沒有呼叫工具'),
        '判斷這題不用查，也是 agent 決策的一部分。');
    } else if (st.end === 'three') {
      verdict.replaceChildren(h('strong', {}, `✓ 三個結果都在對話裡，每次送出：${st.calls.join('、')} 則`),
        '輪數越多，每次要重送的歷史越長，上下文帳越大。');
    }
  }

  function rebuild() {
    steps = build(s.q, s.feed);
    player.setCount(steps.length);
  }

  function syncControls() {
    qPick.set(s.q);
    feedBox.checked = s.feed;
  }

  function renderMissions() {
    const doneN = MISSIONS.filter((m) => s.done[m.id]).length;
    msCount.textContent = `試出翻轉點：${doneN}／${MISSIONS.length}`;
    msList.replaceChildren(...MISSIONS.map((m) => {
      const d = s.done[m.id];
      return h('li', { class: d ? 'is-done' : '' },
        h('span', { class: 'lr-st' }, d ? '✓ 做到了' : '○ 還沒'), m.text,
        d ? h('p', {}, d) : null);
    }));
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
      const head = s.replay
        ? `（看過答案之後的重答，不算數）答案是沒有；你這次選的是「${picked}」。`
        : (s.guess === 'no' ? '猜對了：沒有。' : '其實沒有。');
      const where = s.q === 'taipei' && !s.feed
        ? '下面的執行器現在就是這個設定：問台北、結果不塞回對話。按「下一步」一步一步看，再自己換問題、切開關，看結果什麼時候翻轉。'
        : `你已經改過下面的執行器，現在是「問${Q_SHORT[s.q]}、結果${s.feed ? '塞回' : '不塞回'}對話」，不是題目的設定；要對照題目，把問題換回台北、開關切到「關」。`;
      guessMsg.replaceChildren(h('strong', {}, head),
        ' 模型只看得到對話裡有什麼：工具查到的天氣留在你的程式手上，沒進對話，模型就看不到。', where);
    } else {
      guessMsg.textContent = s.seen
        ? '你已經看過答案了，這次再選只是重來，不算猜對猜錯；選一個，下面會出現執行器。'
        : '選一個答案，下面會出現執行器。';
    }
    feedState.textContent = s.feed ? '開' : '關';
    renderLines();
    renderMissions();
  }

  function changeNote() {
    const c = lastChange;
    const what = c.kind === 'q'
      ? `剛把問題從「${Q_SHORT[c.from]}」換成「${Q_SHORT[c.to]}」`
      : `剛把開關從「${c.from ? '開' : '關'}」切到「${c.to ? '開' : '關'}」`;
    const bad = (x) => x.end === 'stuck';
    let res;
    if (bad(c.before) !== bad(c.after)) res = `結論翻轉了：${c.before.label} → ${c.after.label}。`;
    else if (c.before.label !== c.after.label) res = `結論從「${c.before.label}」變成「${c.after.label}」，兩個都走完了，不算翻轉。`;
    else if (c.kind === 'feed' && s.q === 'photo') res = `結論沒變，還是「${c.after.label}」：這題不用查工具，開關不影響。`;
    else if (c.after.end === 'stuck') res = `結論沒變，還是「${c.after.label}」。${c.before.city === c.after.city ? '' : `這次卡在沒有${c.after.city}的天氣。`}`;
    else res = `結論沒變，還是「${c.after.label}」。`;
    return `${what}，${res}執行器回到第 1 步。`;
  }

  function renderLines() {
    const o = outcome(s.q, s.feed);
    const overall = h('strong', {}, `整體：${o.label}。${o.text}`);
    const line = (el, kind, own) => {
      const note = lastChange && lastChange.kind === kind ? [' ', changeNote()] : [];
      el.replaceChildren(own, ...note, ' ', overall.cloneNode(true));
    };
    line(qLine, 'q', Q_DESC[s.q]);
    line(feedLine, 'feed', s.feed
      ? (s.q === 'photo' ? '開：工具結果會塞回對話（這題不用查工具，用不到）。' : '開：工具結果會塞回對話。')
      : (s.q === 'photo' ? '關：工具結果不會進對話（這題不用查工具，用不到）。' : '關：工具結果留在你的程式手上，不進對話。'));
  }

  syncControls();
  renderAll();
  player.reset();
}
