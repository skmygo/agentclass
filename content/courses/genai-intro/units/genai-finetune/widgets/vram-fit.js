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

const DEFAULT = { guess: null, model: '4b', data: 'long', budget: BUDGETS.indexOf(6), done: {} };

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
.vf-ms ol { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.vf-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); line-height: 1.6; }
.vf-ms li.is-done { border-color: var(--ac-ok); }
.vf-ms li .vf-st { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.vf-ms li.is-done .vf-st { color: var(--ac-ok); }
.vf-ms li p { margin: .3rem 0 0; font-size: .92rem; }
.vf-ask { display: grid; gap: .4rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.vf-ask-head { display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
.vf-ask-head p { margin: 0; font-size: .85rem; color: var(--ac-fg-muted); }
.vf-ask summary { min-height: 36px; padding: .4rem 0; font-weight: 700; cursor: pointer; line-height: 1.5; }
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
      && (v.guess === null || Object.hasOwn(VERDICT, v.guess)) && v.done && typeof v.done === 'object',
  });
  let s = { ...DEFAULT, ...store.get(), done: { ...store.get().done } };
  const save = () => store.set({ ...s, done: { ...s.done } });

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
      s = { ...DEFAULT, done: {}, guess: g.id };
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
  const onChange = (key, val) => {
    const before = calc();
    s[key] = val;
    const after = calc();
    checkMission(key, before, after);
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
  const setBudget = (i) => { const v = Math.max(0, Math.min(BUDGETS.length - 1, i)); if (v !== s.budget) onChange('budget', v); };
  bInput.addEventListener('input', () => setBudget(Number(bInput.value)));
  bMinus.addEventListener('click', () => setBudget(s.budget - 1));
  bPlus.addEventListener('click', () => setBudget(s.budget + 1));

  const ctl = h('div', { class: 'vf-ctl' },
    h('div', { class: 'vf-row' }, h('p', { class: 'vf-lab' }, '模型（QLoRA，4-bit）'), modelPick.el),
    h('div', { class: 'vf-row' }, h('p', { class: 'vf-lab' }, '資料'), dataPick.el),
    h('div', { class: 'vf-row' }, h('p', { class: 'vf-lab' }, '你的卡還能用的 VRAM', bOut),
      h('p', { class: 'vf-fine' }, 'VRAM 是顯示卡自己的記憶體；這裡拉的是它現在還空著多少。峰值是訓練過程中最多用掉的那一刻，超過可用量就跑不起來。'),
      h('div', { class: 'vf-slide' }, bMinus, bInput, bPlus)));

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
      st.textContent = fits ? '✓ 裝得下' : `✗ 差 ${(peak - budget).toFixed(2)} GiB`;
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

  function insight(id, before, after) {
    if (id === 'data') {
      const pct = (d) => Math.round((1 - PEAK[s.model][d][1] / PEAK[s.model][d][0]) * 100);
      return `同一個模型、同一張卡：短訊息時 Unsloth 只少 ${pct('short')}%，長對話紀錄時少 ${pct('long')}%。`
        + '資料越長，活化值越大，Unsloth 省下的正是這一塊；資料短時換工具幾乎沒差。';
    }
    if (id === 'budget') {
      const c = after;
      return `這個組合 TRL＋PEFT 要 ${gib(c.trl)}、Unsloth 要 ${gib(c.uns)}。可用量落在兩者之間時，換工具才有意義；`
        + '比兩者都多，挑工具看別的；比兩者都少，換工具也救不了。同一張卡同時跑別的服務時，能用的會變少，所以要先量再開訓。';
    }
    if (id === 'model') {
      return `模型一換，兩條長條一起變：${MODELS.find((x) => x.id === s.model).label} 在這份資料上是 ${gib(after.trl)} 對 ${gib(after.uns)}。`
        + '先決定用多大的模型，才談得上選哪個工具。';
    }
    return '兩條長條都超過你的可用量：換工具也救不了。能做的是換小一點的模型、換更大的卡，或在資料能離開公司時改用託管。';
  }

  function checkMission(key, before, after) {
    let id = null;
    if (after.verdict === 'none' && before.verdict !== 'none') id = 'none';
    if (before.verdict !== after.verdict && ['data', 'budget', 'model'].includes(key)) id = key;
    if (!id) return;
    const text = insight(id, before, after);
    s.done = { ...s.done, [id]: text };
    if (after.verdict === 'none' && !s.done.none) s.done.none = insight('none', before, after);
    const m = MISSIONS.find((x) => x.id === id);
    flash.hidden = false;
    flash.replaceChildren(h('strong', {}, `結果翻轉了：${VERDICT[before.verdict]} → ${VERDICT[after.verdict]}`),
      h('br'), `（${m.text}）`, h('br'), text);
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
      guessMsg.replaceChildren(
        h('strong', {}, right ? '猜對了：只剩 Unsloth 裝得下。' : '其實是只剩 Unsloth 裝得下。'),
        ' 第 02 節量過：長對話紀錄時，TRL＋PEFT 要 8.16 GiB，Unsloth 只要 4.34 GiB。下面的工具就停在這個狀態，換你自己調，看結果什麼時候會翻轉。',
      );
    } else {
      guessMsg.textContent = '選一個答案，下面會出現試算工具。';
    }

    const c = calc();
    bInput.value = s.budget;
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
