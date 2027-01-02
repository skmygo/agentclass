// 峰值 VRAM 試算：讀者先猜「Qwen3-4B 從短訊息換成長對話紀錄、可用 6 GiB 時誰還裝得下」，
// 再自己換模型、換資料長度、拉可用的 VRAM，兩條長條（TRL＋PEFT／Unsloth）與結論即時改變；
// 調到結果翻轉時，說明看到了什麼、代表什麼。
// 數字只用第 05 節表格 QLoRA（4-bit）那六列的實測峰值（RTX 4090，2026-09-24），
// 答題結果只引用第 03 節（1.7B 兩個工具都答對 39／40 題、答對的題目完全一樣）。
// 「裝不裝得下」是直接拿實測峰值和讀者設的可用量比較，是簡化的示意，畫面上會說明。

const MODELS = [
  { id: '0.6b', label: 'Qwen3-0.6B' },
  { id: '1.7b', label: 'Qwen3-1.7B' },
  { id: '4b', label: 'Qwen3-4B' },
];
const DATA = [
  { id: 'short', label: '短訊息', sub: '每筆約 100 tokens' },
  { id: 'long', label: '長對話紀錄', sub: '每筆約 1,180 tokens' },
];
// 第 05 節表格（GiB）：[TRL＋PEFT, Unsloth]
const PEAK = {
  '0.6b': { short: [1.31, 1.16], long: [2.22, 1.50] },
  '1.7b': { short: [2.18, 2.00], long: [4.09, 2.49] },
  '4b': { short: [3.60, 3.40], long: [8.16, 4.34] },
};
const BUDGETS = [];
for (let v = 1; v <= 10.001; v += 0.5) BUDGETS.push(Math.round(v * 10) / 10);
const SCALE = 10; // 長條的滿格＝10 GiB

const DEFAULT = { guess: null, retry: false, model: '4b', data: 'long', budget: BUDGETS.indexOf(6), done: {} };
// 猜題的設定：Qwen3-4B、長對話紀錄、可用 6 GiB
const Q_STATE = { model: '4b', data: 'long', budget: BUDGETS.indexOf(6) };

const MISSIONS = [
  { id: 'data', text: '其他都不動，只切換資料長度，讓結果翻轉' },
  { id: 'budget', text: '其他都不動，只拉可用的 VRAM，讓結果翻轉' },
  { id: 'model', text: '其他都不動，只換模型，讓結果翻轉' },
  { id: 'none', text: '找到換工具也救不了的情況' },
];

const VERDICT = {
  both: '兩個都裝得下',
  unsloth: '只有 Unsloth 裝得下',
  none: '兩個都裝不下',
};
const SYM = { both: '✓', unsloth: '△', none: '✗' };
const KEY_NAME = { model: '模型', data: '資料', budget: '可用的 VRAM ' };

const CSS = `
.vf { display: grid; gap: .85rem; }
.vf-guess { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.vf-guess p { margin: 0; line-height: 1.65; }
.vf-guess-btns { display: flex; flex-wrap: wrap; gap: .5rem; }
.vf-guess-btns .ac-btn { min-height: 44px; min-width: 8rem; justify-content: center; }
.vf-guess-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); font-weight: 700; }
.vf-guess-btns .ac-btn:disabled { cursor: default; }
.vf-tool { display: grid; gap: .85rem; }
.vf-tool[hidden] { display: none; }
.vf-ctl { display: grid; gap: .7rem; }
.vf-row { display: grid; gap: .3rem; }
.vf-lab { margin: 0; font-size: .9rem; font-weight: 700; color: var(--ac-fg); }
.vf-lab output { font-weight: 400; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.vf-row .ac-choice__btn { min-height: 44px; }
.vf-slide { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: .45rem; align-items: center; }
.vf-slide input { width: 100%; min-height: 44px; accent-color: var(--ac-accent); }
.vf-slide .ac-btn { min-width: 44px; min-height: 44px; justify-content: center; }
.vf-res { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.vf-lane { display: grid; gap: .25rem; }
.vf-lane-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .2rem .6rem; font-size: .92rem; }
.vf-lane-head b { font-variant-numeric: tabular-nums; }
.vf-ok { color: var(--ac-ok); font-weight: 700; }
.vf-no { color: var(--ac-danger); font-weight: 700; }
.vf-track { position: relative; height: 26px; border-radius: 4px; background: var(--ac-surface-2); overflow: hidden; }
.vf-fill { position: absolute; top: 0; bottom: 0; left: 0; border-radius: 4px 0 0 4px; }
.vf-fill--trl { background: var(--ac-cat-1); }
.vf-fill--uns { background: var(--ac-cat-2); }
.vf-fill.is-over { background-image: repeating-linear-gradient(135deg, color-mix(in srgb, var(--ac-danger) 60%, transparent) 0 6px, transparent 6px 12px); }
.vf-line { position: absolute; top: -2px; bottom: -2px; width: 0; border-left: 3px solid var(--ac-fg); }
.vf-axis { position: relative; height: 1.2rem; margin-top: -.35rem; font-size: .78rem; color: var(--ac-fg); }
.vf-axis span { position: absolute; top: 0; transform: translateX(-50%); white-space: nowrap; font-weight: 700; }
.vf-axis span.is-end { transform: translateX(-100%); }
.vf-axis span.is-start { transform: none; }
.vf-save { margin: 0; font-variant-numeric: tabular-nums; }
.vf-verdict { margin: 0; padding: .55rem .75rem; border-left: 4px solid var(--ac-ok); background: var(--ac-ok-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.65; }
.vf-verdict.is-mid { border-left-color: var(--ac-warn); background: var(--ac-warn-soft); }
.vf-verdict.is-none { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.vf-verdict strong { display: block; }
.vf-fine { margin: 0; font-size: .82rem; line-height: 1.6; color: var(--ac-fg-muted); }
.vf-flash { margin: 0; padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); line-height: 1.65; }
.vf-flash[hidden] { display: none; }
.vf-ms { display: grid; gap: .45rem; }
.vf-ms-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.vf-ms-head p { margin: 0; font-weight: 700; }
.vf-ms-head button, .vf-ask-head button { min-height: 44px; }
.vf-live { margin: 0; padding: .4rem .6rem; border-left: 3px solid var(--ac-border-strong); background: var(--ac-surface); font-size: .88rem; line-height: 1.6; }
.vf-live span { display: block; }
.vf-live .vf-live-chg { font-weight: 700; }
.vf-live .vf-live-all { color: var(--ac-fg); }
.vf-ms ol { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.vf-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); line-height: 1.6; }
.vf-ms li.is-done { border-color: var(--ac-ok); }
.vf-ms li .vf-st { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.vf-ms li.is-done .vf-st { color: var(--ac-ok); }
.vf-ms li p { margin: .3rem 0 0; font-size: .92rem; }
.vf-ask { display: grid; gap: .4rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.vf-ask-head { display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
.vf-ask-head p { margin: 0; font-size: .85rem; color: var(--ac-fg-muted); }
.vf-ask summary { min-height: 44px; padding: .4rem 0; font-weight: 700; cursor: pointer; line-height: 1.5; }
.vf-ask:not([open]) { gap: 0; }
.vf-ask blockquote { margin: 0; padding: .5rem .7rem; border-left: 3px solid var(--ac-accent); background: var(--ac-bg); line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; }
`;

const gib = (n) => `${n.toFixed(2)} GiB`;

export function mount(el, ctx) {
  const { h, choiceGroup, copyButton } = ctx.lib;
  ctx.css(CSS);

  const store = ctx.persist('vram', {
    default: DEFAULT,
    version: 1,
    validate: (v) => v && typeof v === 'object'
      && MODELS.some((m) => m.id === v.model) && DATA.some((d) => d.id === v.data)
      && Number.isInteger(v.budget) && v.budget >= 0 && v.budget < BUDGETS.length
      && (v.guess === null || Object.hasOwn(VERDICT, v.guess)) && v.done && typeof v.done === 'object'
      && (v.retry === undefined || typeof v.retry === 'boolean'),
  });
  let s = { ...DEFAULT, ...store.get(), done: { ...store.get().done } };
  const save = () => store.set({ ...s, done: { ...s.done } });
  // 看過答案了沒：猜過就記，「全部重來」不清
  let seen = ctx.state.get('seen', false) === true || s.guess != null;
  let last = null; // 剛動過的控制項：{ key, from, to, c（動之前）, crossed, hits, fresh }
  let dragBase = null;

  function calc(st = s) {
    const [trl, uns] = PEAK[st.model][st.data];
    const budget = BUDGETS[st.budget];
    const trlFits = trl <= budget;
    const unsFits = uns <= budget;
    const verdict = trlFits ? 'both' : unsFits ? 'unsloth' : 'none';
    return { trl, uns, budget, trlFits, unsFits, verdict, save: Math.round((1 - uns / trl) * 100) };
  }

  // ---- 先猜 ----
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtns = h('div', { class: 'vf-guess-btns' });
  const guessOpts = [
    { id: 'both', label: '兩個都裝得下' },
    { id: 'unsloth', label: '只剩 Unsloth' },
    { id: 'none', label: '兩個都裝不下' },
  ];
  for (let i = guessOpts.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [guessOpts[i], guessOpts[j]] = [guessOpts[j], guessOpts[i]];
  }
  guessOpts.forEach((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', 'data-guess': g.id }, g.label);
    b.addEventListener('click', () => {
      if (s.guess != null) return;
      s = { ...DEFAULT, done: {}, guess: g.id, retry: seen };
      seen = true;
      ctx.state.set('seen', true);
      last = null;
      dragBase = null;
      flash.hidden = true;
      save();
      syncControls();
      renderAll();
      tool.querySelector('button, input')?.focus();
    });
    guessBtns.append(b);
  });
  const guessBox = h('div', { class: 'vf-guess' },
    h('p', {}, h('strong', {}, '先猜一下：'),
      '用 QLoRA 微調 Qwen3-4B，你的顯示卡記憶體（VRAM）還空著 6 GiB。資料是短訊息時，TRL＋PEFT 和 Unsloth 都裝得下。'
      + '其他都不動，只把資料換成長對話紀錄，會怎樣？'),
    guessBtns, guessMsg);

  // ---- 控制項 ----
  // 每次改動都以「這一次操作開始前」為基準：拖拉桿時從按下那一刻算起，中途經過的翻轉不會被下一格蓋掉
  const onChange = (key, val, drag = false) => {
    if (s[key] === val) return;
    const start = () => ({ key, from: s[key], c: calc(), crossed: false, hits: [], fresh: [] });
    if (drag && (!dragBase || dragBase.key !== key)) dragBase = start();
    const base = drag ? dragBase : start();
    const stepBefore = calc();
    s[key] = val;
    const after = calc();
    if (stepBefore.verdict !== after.verdict) base.crossed = true;
    checkMission(key, stepBefore, after, base);
    base.to = val;
    last = base;
    showFlash(base, after);
    save();
    renderAll();
  };

  const modelPick = choiceGroup(MODELS.map((m) => ({ id: m.id, label: m.label })), {
    label: '模型', value: s.model, variant: 'pill', onChange: (id) => { if (id) onChange('model', id); },
  });
  const dataPick = choiceGroup(DATA.map((d) => ({ id: d.id, label: `${d.label}（${d.sub}）` })), {
    label: '資料', value: s.data, variant: 'pill', onChange: (id) => { if (id) onChange('data', id); },
  });

  const bOut = h('output', {});
  const bInput = h('input', { type: 'range', min: 0, max: BUDGETS.length - 1, step: 1, value: s.budget, 'aria-label': '你的卡還能用的 VRAM' });
  const bMinus = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': '可用的 VRAM 少 0.5 GiB' }, '－');
  const bPlus = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': '可用的 VRAM 多 0.5 GiB' }, '＋');
  const setBudget = (i, drag = false) => { const v = Math.max(0, Math.min(BUDGETS.length - 1, i)); if (v !== s.budget) onChange('budget', v, drag); };
  bInput.addEventListener('input', () => setBudget(Number(bInput.value), true));
  // 放開拉桿（或鍵盤按完一下）就結束這一次拖拉
  const endDrag = () => { dragBase = null; };
  ['change', 'pointerup', 'pointercancel', 'keyup', 'blur'].forEach((ev) => ctx.on(bInput, ev, endDrag));
  ctx.on(window, 'pointerup', endDrag);
  bMinus.addEventListener('click', () => setBudget(s.budget - 1));
  bPlus.addEventListener('click', () => setBudget(s.budget + 1));

  const modelLive = h('p', { class: 'vf-live' });
  const dataLive = h('p', { class: 'vf-live' });
  const budgetLive = h('p', { class: 'vf-live' });
  const ctl = h('div', { class: 'vf-ctl' },
    h('div', { class: 'vf-row' }, h('p', { class: 'vf-lab' }, '模型（QLoRA，4-bit）'), modelPick.el, modelLive),
    h('div', { class: 'vf-row' }, h('p', { class: 'vf-lab' }, '資料'), dataPick.el, dataLive),
    h('div', { class: 'vf-row' }, h('p', { class: 'vf-lab' }, '你的卡還能用的 VRAM', bOut),
      h('p', { class: 'vf-fine' }, 'VRAM 是顯示卡自己的記憶體；這裡拉的是它現在還空著多少。峰值是訓練過程中最多用掉的那一刻，超過可用量就跑不起來。'),
      h('div', { class: 'vf-slide' }, bMinus, bInput, bPlus), budgetLive));

  // ---- 結果 ----
  function lane(name, fillCls) {
    const val = h('b', {});
    const st = h('span', {});
    const fill = h('span', { class: `vf-fill ${fillCls}` });
    const line = h('span', { class: 'vf-line', 'aria-hidden': 'true' });
    const track = h('div', { class: 'vf-track', role: 'img' }, fill, line);
    const node = h('div', { class: 'vf-lane' }, h('div', { class: 'vf-lane-head' }, h('span', {}, name, '　峰值 ', val), st), track);
    const paint = (peak, fits, budget) => {
      val.textContent = gib(peak);
      st.className = fits ? 'vf-ok' : 'vf-no';
      st.textContent = fits ? (peak === budget ? '✓ 剛好裝得下' : '✓ 裝得下') : `✗ 差 ${(peak - budget).toFixed(2)} GiB`;
      fill.style.width = `${Math.min(peak / SCALE, 1) * 100}%`;
      fill.classList.toggle('is-over', !fits);
      line.style.left = `${(budget / SCALE) * 100}%`;
      track.setAttribute('aria-label', `${name} 峰值 ${gib(peak)}，可用 ${budget} GiB，${fits ? '裝得下' : '裝不下'}`);
    };
    return { node, paint };
  }
  const laneTrl = lane('TRL＋PEFT', 'vf-fill--trl');
  const laneUns = lane('Unsloth', 'vf-fill--uns');
  const axisLabel = h('span', {});
  const axis = h('div', { class: 'vf-axis', 'aria-hidden': 'true' }, axisLabel);
  const saveLine = h('p', { class: 'vf-save' });
  const verdict = h('p', { class: 'vf-verdict', 'aria-live': 'polite' });
  const res = h('div', { class: 'vf-res' },
    laneTrl.node, laneUns.node, axis, saveLine, verdict,
    h('p', { class: 'vf-fine' },
      '這是簡化的示意，不是在你的卡上實測：長條是第 05 節表上 QLoRA（4-bit）那幾列在 RTX 4090 量到的峰值，'
      + '裝不裝得下是直接拿它和你設的可用量比。你的卡、設定不同，數字就會不同，所以正式開訓前，要先跑幾步量一次峰值。'));

  // ---- 任務 ----
  const flash = h('p', { class: 'vf-flash', hidden: true, 'aria-live': 'polite' });
  const msList = h('ol', {});
  const msCount = h('p', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  reset.addEventListener('click', () => {
    store.reset();
    s = { ...DEFAULT, done: {} };
    last = null;
    dragBase = null;
    flash.hidden = true;
    syncControls();
    renderAll();
    guessBtns.querySelector('button')?.focus();
  });
  const ms = h('div', { class: 'vf-ms' }, h('div', { class: 'vf-ms-head' }, msCount, reset), msList);

  // ---- 交代 ----
  const askText = () => {
    const c = calc();
    const m = MODELS.find((x) => x.id === s.model).label;
    const d = DATA.find((x) => x.id === s.data);
    return `我要用 QLoRA 微調 ${m}，資料是${d.label}（${d.sub}），我的卡目前還能用約 ${c.budget} GiB 的 VRAM。\n`
      + `參考：同樣的組合在 RTX 4090 上量過，峰值 TRL＋PEFT 約 ${gib(c.trl)}、Unsloth 約 ${gib(c.uns)}。\n`
      + '請先在我的卡上跑幾步、量出兩個工具的峰值 VRAM，再決定用哪一個；選 Unsloth 的話，說明版本被釘住會影響什麼。\n'
      + '交回來時附上：實測的峰值 VRAM，以及拿訓練時沒看過的訊息，比較微調前後各答對幾題、列出答錯的題目。';
  };
  const askQuote = h('blockquote', {});
  const ask = h('details', { class: 'vf-ask' },
    h('summary', {}, '可以直接貼給 AI 的交代（跟著上面的設定改）'),
    h('div', { class: 'vf-ask-head' }, h('p', {}, '按右邊的按鈕複製'), copyButton(askText, { label: '複製這段交代' })),
    askQuote);

  const tool = h('div', { class: 'vf-tool' }, ctl, res, flash, ms, ask);
  el.append(h('div', { class: 'vf' }, guessBox, tool));

  const mLabel = (id) => MODELS.find((x) => x.id === id).label;
  const dLabel = (id) => DATA.find((x) => x.id === id).label;
  const valLabel = (key, v) => (key === 'model' ? mLabel(v) : key === 'data' ? dLabel(v) : `${BUDGETS[v]} GiB`);

  // 「A 從 X 改成 Y」；拖拉桿拉了一圈回到原值時，改說「拉了一圈又回到 X」
  const chgText = (key, from, to) => (from === to
    ? `${KEY_NAME[key]}拉了一圈又回到「${valLabel(key, to)}」`
    : `${KEY_NAME[key]}從「${valLabel(key, from)}」改成「${valLabel(key, to)}」`);

  // 翻轉時的說明：一律用改動之後的狀態算，並寫出是哪個模型、哪份資料
  function insight(id, after) {
    const m = mLabel(s.model);
    if (id === 'data') {
      const pct = (d) => Math.round((1 - PEAK[s.model][d][1] / PEAK[s.model][d][0]) * 100);
      return `同一個模型（${m}）、同一張卡：短訊息時 Unsloth 只少 ${pct('short')}%，長對話紀錄時少 ${pct('long')}%。`
        + '資料越長，活化值越大，Unsloth 省下的正是這一塊；資料短時換工具省得少。';
    }
    if (id === 'budget') {
      return `${m}、${dLabel(s.data)}這個組合，TRL＋PEFT 要 ${gib(after.trl)}、Unsloth 要 ${gib(after.uns)}。可用量落在兩者之間時，換工具才有意義；`
        + '比兩者都多，挑工具看別的；比兩者都少，換工具也救不了。同一張卡同時跑別的服務時，能用的會變少，所以要先量再開訓。';
    }
    if (id === 'model') {
      return `模型一換，兩條長條一起變：${m} 在${dLabel(s.data)}上是 ${gib(after.trl)} 對 ${gib(after.uns)}。`
        + '先決定用多大的模型，才談得上選哪個工具。';
    }
    return `${m}、${dLabel(s.data)}、可用 ${after.budget} GiB：兩條長條都超過可用量，換工具也救不了。`
      + '能做的是換小一點的模型、換更大的卡，或在資料能離開公司時改用託管。';
  }

  // 這一步（一格）有沒有完成任務：逐格判定；已完成的任務保留當時的紀錄
  function checkMission(key, before, after, base) {
    const hits = [];
    if (before.verdict !== after.verdict) hits.push(key);
    if (after.verdict === 'none' && before.verdict !== 'none') hits.push('none');
    hits.forEach((id) => {
      if (!base.hits.includes(id)) base.hits.push(id);
      if (s.done[id]) return;
      s.done = { ...s.done, [id]: `你做到的那一步：${insight(id, after)}` };
      if (!base.fresh.includes(id)) base.fresh.push(id);
    });
  }

  // 下面的說明框：這一次操作真的翻轉了才顯示，沒翻轉就收起來
  function showFlash(base, after) {
    const from = base.c.verdict;
    const to = after.verdict;
    const chg = chgText(base.key, base.from, base.to);
    const done = base.fresh.map((id) => MISSIONS.find((x) => x.id === id).text);
    const kids = [];
    if (from !== to) {
      kids.push(h('strong', {}, `結果翻轉了：${VERDICT[from]} → ${VERDICT[to]}`), h('br'), `（${chg}）`, h('br'), insight(base.key, after));
      if (to === 'none') kids.push(h('br'), insight('none', after));
    } else if (base.crossed) {
      kids.push(h('strong', {}, `途中翻轉過，現在又回到「${VERDICT[to]}」`), h('br'), `（${chg}）`);
    }
    if (!kids.length) { flash.hidden = true; return; }
    done.forEach((x) => kids.push(h('br'), `試出來了：${x}`));
    flash.hidden = false;
    flash.replaceChildren(...kids);
  }

  // 剛動過的那一項：這一下改了什麼、結果有沒有翻轉
  function changeNote(key, c) {
    if (!last || last.key !== key) return null;
    const chg = chgText(key, last.from, last.to);
    if (last.c.verdict !== c.verdict) return `${chg}，結果翻轉了：${VERDICT[last.c.verdict]} → ${VERDICT[c.verdict]}。`;
    if (last.crossed) return `${chg}，途中翻轉過，現在又回到「${VERDICT[c.verdict]}」。`;
    const why = c.verdict === 'both' ? '兩個的峰值都還在可用量以內'
      : c.verdict === 'none' ? '兩個的峰值都還超過可用量' : '可用量還是落在兩個峰值之間';
    return `${chg}，結果沒有翻轉，還是「${VERDICT[c.verdict]}」：${why}。`;
  }

  const fitText = (peak, budget) => (peak === budget ? '剛好等於可用量'
    : peak < budget ? `還剩 ${(budget - peak).toFixed(2)} GiB` : `差 ${(peak - budget).toFixed(2)} GiB`);

  function liveLine(node, key, own, c) {
    const kids = [h('span', {}, own)];
    const note = changeNote(key, c);
    if (note) kids.push(h('span', { class: 'vf-live-chg' }, note));
    if (note && last.fresh.length) {
      kids.push(h('span', { class: 'vf-live-chg' },
        `試出來了：${last.fresh.map((id) => MISSIONS.find((x) => x.id === id).text).join('；')}（說明在下面的框）`));
    }
    kids.push(h('span', { class: 'vf-live-all' },
      `整體：${SYM[c.verdict]} ${VERDICT[c.verdict]}（TRL＋PEFT ${gib(c.trl)}、Unsloth ${gib(c.uns)}，可用 ${c.budget} GiB）。`));
    node.replaceChildren(...kids);
  }

  // 猜題回饋的最後一句：照工具目前的狀態寫
  function toolNow() {
    const diff = ['model', 'data', 'budget'].filter((k) => s[k] !== Q_STATE[k]);
    if (!diff.length) {
      return '下面的工具現在就是這個狀態（Qwen3-4B、長對話紀錄、可用 6 GiB），換你自己調，看結果什麼時候會翻轉。';
    }
    const now = `${mLabel(s.model)}、${dLabel(s.data)}、可用 ${BUDGETS[s.budget]} GiB`;
    const back = diff.map((k) => (k === 'budget' ? '可用的 VRAM 調回 6 GiB'
      : k === 'model' ? '模型換回 Qwen3-4B' : '資料換回長對話紀錄')).join('、');
    return `你已經調過下面的工具，現在是「${now}」，不是題目的設定；要對照題目，把${back}。`;
  }

  function syncControls() {
    modelPick.set(s.model);
    dataPick.set(s.data);
  }

  function renderAll() {
    const guessed = s.guess != null;
    tool.hidden = !guessed;
    guessBtns.querySelectorAll('button').forEach((b) => {
      b.disabled = guessed;
      b.setAttribute('aria-pressed', String(b.dataset.guess === s.guess));
    });
    if (guessed) {
      const right = s.guess === 'unsloth';
      const picked = guessOpts.find((g) => g.id === s.guess).label;
      guessMsg.replaceChildren(
        h('strong', {}, s.retry ? '（看過答案之後的重答，不算數）'
          : right ? '猜對了：只剩 Unsloth 裝得下。' : '其實是只剩 Unsloth 裝得下。'),
        s.retry ? ` 答案是只剩 Unsloth 裝得下；你這次選的是「${picked}」。` : '',
        ' 第 02 節量過：長對話紀錄時，TRL＋PEFT 要 8.16 GiB，Unsloth 只要 4.34 GiB。',
        toolNow(),
      );
    } else {
      guessMsg.textContent = seen
        ? '你已經看過答案了，這次再選只是重來，不算猜對猜錯；選一個，下面會出現試算工具。'
        : '選一個答案，下面會出現試算工具。';
    }

    const c = calc();
    if (bInput.value !== String(s.budget)) bInput.value = s.budget;
    bOut.textContent = `：${c.budget} GiB`;
    bInput.setAttribute('aria-valuetext', `${c.budget} GiB`);
    bMinus.disabled = s.budget === 0;
    bPlus.disabled = s.budget === BUDGETS.length - 1;

    laneTrl.paint(c.trl, c.trlFits, c.budget);
    laneUns.paint(c.uns, c.unsFits, c.budget);
    const lp = (c.budget / SCALE) * 100;
    axisLabel.style.left = `${lp}%`;
    axisLabel.className = lp > 80 ? 'is-end' : lp < 15 ? 'is-start' : '';
    axisLabel.textContent = `▲ 可用 ${c.budget} GiB`;

    const d = DATA.find((x) => x.id === s.data);
    liveLine(modelLive, 'model', `${mLabel(s.model)} 在${d.label}上的峰值：TRL＋PEFT ${gib(c.trl)}、Unsloth ${gib(c.uns)}。`, c);
    liveLine(dataLive, 'data', `${d.label}（${d.sub}）：換成 Unsloth，峰值少 ${c.save}%（${mLabel(s.model)}）。`, c);
    liveLine(budgetLive, 'budget', `可用 ${c.budget} GiB：TRL＋PEFT ${fitText(c.trl, c.budget)}；Unsloth ${fitText(c.uns, c.budget)}。`, c);
    saveLine.replaceChildren('換成 Unsloth，峰值少 ', h('strong', {}, `${c.save}%`), `（${d.label}）。`);

    verdict.className = `vf-verdict${c.verdict === 'unsloth' ? ' is-mid' : c.verdict === 'none' ? ' is-none' : ''}`;
    const learned = s.model === '1.7b'
      ? '第 03 節量過 1.7B：兩個工具練出來的模型答對的題目完全一樣。'
      : '第 02、03 節只用 1.7B 量過兩個工具學到的一樣，這個模型沒有另外量；換工具改變的是記憶體這筆代價。';
    if (c.verdict === 'both') {
      verdict.replaceChildren(h('strong', {}, '✓ 兩個都裝得下'),
        `這時換工具省的記憶體你用不到。挑工具看別的：要最新演算法選 TRL＋PEFT；Unsloth 較省、較快，但版本被釘住。${learned}`);
    } else if (c.verdict === 'unsloth') {
      verdict.replaceChildren(h('strong', {}, '△ 只有 Unsloth 裝得下'),
        `同樣的資料、同樣的設定，換工具就從裝不下變成裝得下。${learned}代價是版本鎖。`);
    } else {
      verdict.replaceChildren(h('strong', {}, '✗ 兩個都裝不下'),
        '換工具也救不了：換小一點的模型、換更大的卡；資料能離開公司的話，也可以改用託管。');
    }

    const doneN = MISSIONS.filter((m) => s.done[m.id]).length;
    msCount.textContent = `試出的情況：${doneN}／${MISSIONS.length}`;
    msList.replaceChildren(...MISSIONS.map((m) => {
      const dn = s.done[m.id];
      return h('li', { class: dn ? 'is-done' : '' },
        h('span', { class: 'vf-st' }, dn ? '✓ 做到了' : '○ 還沒'), m.text,
        dn ? h('p', {}, dn) : null);
    }));

    askQuote.textContent = askText();
  }

  syncControls();
  renderAll();
}
