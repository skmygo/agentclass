// 顯卡記憶體試算：讀者先猜「8B int4 版、24 GB 顯卡、2 個人各貼 128k 長文件塞不塞得下」，
// 再自己切精度、上下文長度、同時人數、顯卡，權重＋KV cache 的堆疊長條與結論即時改變；
// 調到結果翻轉時，說明看到了什麼、代表什麼。
// 數字只用本單元課文給的：8B 權重 fp16 15.0／int8 7.5／int4 3.7 GB（第 02 節），
// KV cache 128 KB/token（第 01 節：8k → 1.0 GB、128k → 16.0 GB，每多一人再乘一份），
// 顯卡 8／12／24 GB（開場小工具）。只算這兩筆帳，是簡化的示意，畫面上會說明。

const PRECS = [
  { id: 'fp16', label: 'fp16', w: 15.0 },
  { id: 'int8', label: 'int8', w: 7.5 },
  { id: 'int4', label: 'int4', w: 3.7 },
];
// 上下文長度（k token）→ 每人 KV cache（GB）＝ k ÷ 8（128 KB/token）
const CTXS = [8, 16, 32, 64, 128];
const GPUS = [8, 12, 24];
const MAX_PEOPLE = 8;

const DEFAULT = { guess: null, prec: 'int4', ctx: 128, people: 2, gpu: 24, done: {} };

const MISSIONS = [
  { id: 'people', text: '其他都不動，只改同時幾個人，讓結果翻轉' },
  { id: 'ctx', text: '其他都不動，只改上下文長度，讓結果翻轉' },
  { id: 'prec', text: '其他都不動，只換精度，讓結果翻轉' },
  { id: 'norescue', text: '找到換成 int4 也救不了的情況' },
];

const CSS = `
.mf { display: grid; gap: .85rem; }
.mf-guess { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.mf-guess p { margin: 0; line-height: 1.65; }
.mf-guess-btns { display: flex; flex-wrap: wrap; gap: .5rem; }
.mf-guess-btns .ac-btn { min-height: 44px; min-width: 8rem; justify-content: center; }
.mf-guess-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); font-weight: 700; }
.mf-guess-btns .ac-btn:disabled { cursor: default; }
.mf-tool { display: grid; gap: .85rem; }
.mf-tool[hidden] { display: none; }
.mf-ctl { display: grid; gap: .7rem; }
.mf-row { display: grid; gap: .3rem; }
.mf-lab { margin: 0; font-size: .9rem; font-weight: 700; color: var(--ac-fg); }
.mf-lab output { font-weight: 400; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.mf-row .ac-choice__btn { min-height: 44px; }
.mf-slide { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: .45rem; align-items: center; }
.mf-slide input { width: 100%; min-height: 44px; accent-color: var(--ac-accent); }
.mf-slide .ac-btn { min-width: 44px; min-height: 44px; justify-content: center; }
.mf-res { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.mf-track { position: relative; height: 30px; border-radius: 4px; background: var(--ac-surface-2); overflow: hidden; }
.mf-seg { position: absolute; top: 0; bottom: 0; }
.mf-seg--w { left: 0; background: var(--ac-cat-1); }
.mf-seg--kv { background: var(--ac-cat-2); }
.mf-over { position: absolute; top: 0; bottom: 0; background-image: repeating-linear-gradient(135deg, color-mix(in srgb, var(--ac-danger) 70%, transparent) 0 6px, transparent 6px 12px); }
.mf-line { position: absolute; top: -2px; bottom: -2px; width: 0; border-left: 3px solid var(--ac-fg); }
.mf-axis { position: relative; height: 1.2rem; margin-top: -.35rem; font-size: .78rem; color: var(--ac-fg); }
.mf-axis span { position: absolute; top: 0; transform: translateX(-50%); white-space: nowrap; font-weight: 700; }
.mf-axis span.is-end { transform: translateX(-100%); }
.mf-axis span.is-start { transform: none; }
.mf-legend { display: flex; flex-wrap: wrap; gap: .3rem 1rem; margin: 0; padding: 0; list-style: none; font-size: .9rem; font-variant-numeric: tabular-nums; }
.mf-legend li { display: flex; align-items: center; gap: .35rem; }
.mf-dot { display: inline-block; width: .8rem; height: .8rem; border-radius: 2px; }
.mf-dot--w { background: var(--ac-cat-1); }
.mf-dot--kv { background: var(--ac-cat-2); }
.mf-sum { margin: 0; font-variant-numeric: tabular-nums; }
.mf-verdict { margin: 0; padding: .55rem .75rem; border-left: 4px solid var(--ac-ok); background: var(--ac-ok-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.65; }
.mf-verdict.is-kv { border-left-color: var(--ac-warn); background: var(--ac-warn-soft); }
.mf-verdict.is-w { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.mf-verdict strong { display: block; }
.mf-fine { margin: 0; font-size: .82rem; line-height: 1.6; color: var(--ac-fg-muted); }
.mf-flash { margin: 0; padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); line-height: 1.65; }
.mf-flash[hidden] { display: none; }
.mf-ms { display: grid; gap: .45rem; }
.mf-ms-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.mf-ms-head p { margin: 0; font-weight: 700; }
.mf-ms ol { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.mf-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); line-height: 1.6; }
.mf-ms li.is-done { border-color: var(--ac-ok); }
.mf-ms li .mf-st { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.mf-ms li.is-done .mf-st { color: var(--ac-ok); }
.mf-ms li p { margin: .3rem 0 0; font-size: .92rem; }
.mf-ask { display: grid; gap: .4rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.mf-ask-head { display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
.mf-ask-head p { margin: 0; font-size: .85rem; color: var(--ac-fg-muted); }
.mf-ask summary { min-height: 36px; padding: .4rem 0; font-weight: 700; cursor: pointer; line-height: 1.5; }
.mf-ask:not([open]) { gap: 0; }
.mf-ask blockquote { margin: 0; padding: .5rem .7rem; border-left: 3px solid var(--ac-accent); background: var(--ac-bg); line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; }
`;

const gb = (n) => `${(Math.round(n * 10) / 10).toFixed(1)} GB`;
const fits = (v) => v === 'fit';

function calc(st) {
  const w = PRECS.find((p) => p.id === st.prec).w;
  const kvEach = st.ctx / 8;
  const kv = kvEach * st.people;
  const total = w + kv;
  const verdict = w > st.gpu ? 'w' : total > st.gpu ? 'kv' : 'fit';
  const int4Total = PRECS.find((p) => p.id === 'int4').w + kv;
  return { w, kvEach, kv, total, gpu: st.gpu, verdict, int4Fails: int4Total > st.gpu, int4Total };
}

export function mount(el, ctx) {
  const { h, choiceGroup, copyButton } = ctx.lib;
  ctx.css(CSS);

  const store = ctx.persist('mem', {
    default: DEFAULT,
    version: 1,
    validate: (v) => v && typeof v === 'object'
      && PRECS.some((p) => p.id === v.prec) && CTXS.includes(v.ctx) && GPUS.includes(v.gpu)
      && Number.isInteger(v.people) && v.people >= 1 && v.people <= MAX_PEOPLE
      && (v.guess === null || v.guess === 'yes' || v.guess === 'no') && v.done && typeof v.done === 'object',
  });
  let s = { ...DEFAULT, ...store.get(), done: { ...store.get().done } };
  const save = () => store.set({ ...s, done: { ...s.done } });

  // ---- 先猜 ----
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtns = h('div', { class: 'mf-guess-btns' });
  const guessOpts = [{ id: 'yes', label: '塞得下' }, { id: 'no', label: '塞不下' }];
  if (Math.random() < 0.5) guessOpts.reverse();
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
  const guessBox = h('div', { class: 'mf-guess' },
    h('p', {}, h('strong', {}, '先猜一下：'),
      '8B 模型用 int4 版，權重只要 3.7 GB，放在 24 GB 的顯卡上。同時有 2 個人，每人都貼一份約 128k token 的長文件。塞得下嗎？'),
    guessBtns, guessMsg);

  // ---- 控制項 ----
  const onChange = (key, val) => {
    if (s[key] === val) return;
    const before = calc(s);
    s[key] = val;
    const after = calc(s);
    checkMission(key, before, after);
    save();
    renderAll();
  };

  const precPick = choiceGroup(PRECS.map((p) => ({ id: p.id, label: `${p.label}（${gb(p.w)}）` })), {
    label: '精度', value: s.prec, variant: 'pill', onChange: (id) => { if (id) onChange('prec', id); },
  });
  const ctxPick = choiceGroup(CTXS.map((k) => ({ id: String(k), label: `${k}k` })), {
    label: '每人貼的文件有多長（上下文長度）', value: String(s.ctx), variant: 'pill',
    onChange: (id) => { if (id) onChange('ctx', Number(id)); },
  });
  const gpuPick = choiceGroup(GPUS.map((g) => ({ id: String(g), label: `${g} GB` })), {
    label: '顯卡記憶體', value: String(s.gpu), variant: 'pill',
    onChange: (id) => { if (id) onChange('gpu', Number(id)); },
  });

  const pOut = h('output', {});
  const pInput = h('input', { type: 'range', min: 1, max: MAX_PEOPLE, step: 1, value: s.people, 'aria-label': '同時幾個人' });
  const pMinus = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': '少一個人' }, '－');
  const pPlus = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': '多一個人' }, '＋');
  const setPeople = (n) => onChange('people', Math.max(1, Math.min(MAX_PEOPLE, n)));
  pInput.addEventListener('input', () => setPeople(Number(pInput.value)));
  pMinus.addEventListener('click', () => setPeople(s.people - 1));
  pPlus.addEventListener('click', () => setPeople(s.people + 1));

  const ctl = h('div', { class: 'mf-ctl' },
    h('div', { class: 'mf-row' }, h('p', { class: 'mf-lab' }, '8B 模型的精度（括號是權重大小）'), precPick.el),
    h('div', { class: 'mf-row' }, h('p', { class: 'mf-lab' }, '每人貼的文件有多長（上下文長度，token）'), ctxPick.el),
    h('div', { class: 'mf-row' }, h('p', { class: 'mf-lab' }, '同時幾個人', pOut),
      h('div', { class: 'mf-slide' }, pMinus, pInput, pPlus)),
    h('div', { class: 'mf-row' }, h('p', { class: 'mf-lab' }, '顯卡記憶體'), gpuPick.el));

  // ---- 結果 ----
  const segW = h('span', { class: 'mf-seg mf-seg--w' });
  const segKv = h('span', { class: 'mf-seg mf-seg--kv' });
  const over = h('span', { class: 'mf-over' });
  const line = h('span', { class: 'mf-line', 'aria-hidden': 'true' });
  const track = h('div', { class: 'mf-track', role: 'img' }, segW, segKv, over, line);
  const axisLabel = h('span', {});
  const axis = h('div', { class: 'mf-axis', 'aria-hidden': 'true' }, axisLabel);
  const legW = h('span', {});
  const legKv = h('span', {});
  const legend = h('ul', { class: 'mf-legend' },
    h('li', {}, h('span', { class: 'mf-dot mf-dot--w', 'aria-hidden': 'true' }), legW),
    h('li', {}, h('span', { class: 'mf-dot mf-dot--kv', 'aria-hidden': 'true' }), legKv));
  const sum = h('p', { class: 'mf-sum' });
  const verdict = h('p', { class: 'mf-verdict', 'aria-live': 'polite' });
  const res = h('div', { class: 'mf-res' },
    track, axis, legend, sum, verdict,
    h('p', { class: 'mf-fine' },
      '這是簡化的示意，不是實測：只算權重和 KV cache 兩筆帳。權重照第 02 節（8B：fp16 15.0、int8 7.5、int4 3.7 GB），'
      + 'KV cache 照第 01 節的 128 KB/token（8k 一人 1.0 GB、128k 一人 16.0 GB），每多一個人再多一份。'
      + '精度只改權重，KV cache 一律照第 01 節的表算。實際跑起來還要再留一點其他空間，所以「剛好塞下」的組合也要當心。'));

  // ---- 任務 ----
  const flash = h('p', { class: 'mf-flash', hidden: true, 'aria-live': 'polite' });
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
  const ms = h('div', { class: 'mf-ms' }, h('div', { class: 'mf-ms-head' }, msCount, reset), msList);

  // ---- 交代 ----
  const askText = () => {
    const p = PRECS.find((x) => x.id === s.prec).label;
    return `我要在一張 ${s.gpu} GB 的顯卡上跑 8B 的模型（${p} 版），同時最多 ${s.people} 個人，每人會貼約 ${s.ctx}k token 的文件。\n`
      + '請分開估權重和 KV cache 各要多少 GB，寫出你用的假設（例如每個 token 的 KV cache 算多大），再告訴我塞不塞得下。\n'
      + '塞不下的話，分別列出換精度、縮短文件長度、減少同時人數各能省多少；\n'
      + `塞得下的話，請實際用最長的文件、${s.people} 個人同時跑一次，把實際用掉多少記憶體給我看。`;
  };
  const askQuote = h('blockquote', {});
  const ask = h('details', { class: 'mf-ask' },
    h('summary', {}, '可以直接貼給 AI 的交代（跟著上面的設定改）'),
    h('div', { class: 'mf-ask-head' }, h('p', {}, '按右邊的按鈕複製'), copyButton(askText, { label: '複製這段交代' })),
    askQuote);

  const tool = h('div', { class: 'mf-tool' }, ctl, res, flash, ms, ask);
  el.append(h('div', { class: 'mf' }, guessBox, tool));

  function insight(id, before, after) {
    if (id === 'people') {
      return `KV cache 是每個人各一份：每人 ${s.ctx}k 是 ${gb(after.kvEach)}，現在 ${s.people} 個人合計 ${gb(after.kv)}；權重不管幾個人都是 ${gb(after.w)}。`
        + '所以請 AI 估記憶體時，要先講清楚同時最多幾個人。';
    }
    if (id === 'ctx') {
      return `文件越長，KV cache 越大：每人 ${s.ctx}k 是 ${gb(after.kvEach)}，${s.people} 個人合計 ${gb(after.kv)}；權重一點都沒變。`
        + '短對話沒事、一貼長文件就塞不下，差的就是這一塊，所以也要講清楚文件最長多長。';
    }
    if (id === 'prec') {
      return `換精度只改權重：這次權重從 ${gb(before.w)} 變成 ${gb(after.w)}，KV cache 還是 ${gb(after.kv)}。`
        + (fits(after.verdict)
          ? '權重佔得多的時候，量化就是救得回來的那一刀。'
          : '權重越大，留給 KV cache 的空間就越少；反過來換成更省的精度，就救得回來。');
    }
    return `就算換成 int4，權重 3.7 GB 加上 KV cache ${gb(after.kv)}，合計 ${gb(after.int4Total)}，還是超過 ${s.gpu} GB。`
      + '這時瓶頸在 KV cache，不在權重：要動的是文件長度或同時人數，或改用更大的卡、多卡或雲端。';
  }

  function record(id, before, after) {
    if (s.done[id]) return null;
    const text = insight(id, before, after);
    s.done = { ...s.done, [id]: text };
    return { id, text };
  }

  function checkMission(key, before, after) {
    const hits = [];
    if (['people', 'ctx', 'prec'].includes(key) && fits(before.verdict) !== fits(after.verdict)) {
      const r = record(key, before, after); if (r) hits.push(r);
    }
    const noRescue = !fits(after.verdict) && after.int4Fails
      && (key === 'prec' || (s.prec === 'int4' && fits(before.verdict)));
    if (noRescue) { const r = record('norescue', before, after); if (r) hits.push(r); }
    const flipped = fits(before.verdict) !== fits(after.verdict);
    if (!hits.length && !flipped) { flash.hidden = true; return; }
    if (!hits.length) {
      const why = key === 'gpu'
        ? `只換了顯卡：從 ${before.gpu} GB 換成 ${after.gpu} GB，權重和 KV cache 都沒變。`
        : insight(key, before, after);
      hits.push({ id: null, text: why });
    }
    flash.hidden = false;
    const kids = [];
    if (flipped) {
      kids.push(h('strong', {}, `結果翻轉了：${fits(before.verdict) ? '塞得下' : '塞不下'} → ${fits(after.verdict) ? '塞得下' : '塞不下'}`), h('br'));
    } else {
      kids.push(h('strong', {}, '試出來了'), h('br'));
    }
    hits.forEach((x, i) => {
      if (i) kids.push(h('br'));
      if (x.id) kids.push(`（${MISSIONS.find((m) => m.id === x.id).text}）`, h('br'));
      kids.push(x.text);
    });
    flash.replaceChildren(...kids);
  }

  function syncControls() {
    precPick.set(s.prec);
    ctxPick.set(String(s.ctx));
    gpuPick.set(String(s.gpu));
  }

  function renderAll() {
    const guessed = s.guess != null;
    tool.hidden = !guessed;
    guessBtns.querySelectorAll('button').forEach((b) => {
      b.disabled = guessed;
      b.setAttribute('aria-pressed', String(b.dataset.guess === s.guess));
    });
    if (guessed) {
      guessMsg.replaceChildren(
        h('strong', {}, s.guess === 'no' ? '猜對了：塞不下。' : '其實塞不下。'),
        ' 第 01 節：128k 的上下文，一個人的 KV cache 就要 16.0 GB；兩個人是 32.0 GB，加上權重 3.7 GB，合計 35.7 GB，超過 24 GB。'
        + '下面的工具就停在這個狀態，換你自己調，看結果什麼時候會翻轉。',
      );
    } else {
      guessMsg.textContent = '選一個答案，下面會出現試算工具。';
    }

    const c = calc(s);
    pInput.value = s.people;
    pOut.textContent = `：${s.people} 人`;
    pInput.setAttribute('aria-valuetext', `${s.people} 人`);
    pMinus.disabled = s.people <= 1;
    pPlus.disabled = s.people >= MAX_PEOPLE;

    const scale = Math.max(c.gpu * 1.5, c.total * 1.05);
    const pc = (n) => `${Math.min(n / scale, 1) * 100}%`;
    segW.style.width = pc(c.w);
    segKv.style.left = pc(c.w);
    segKv.style.width = pc(c.kv);
    over.style.left = pc(c.gpu);
    over.style.width = c.total > c.gpu ? pc(c.total - c.gpu) : '0%';
    line.style.left = pc(c.gpu);
    track.setAttribute('aria-label', `權重 ${gb(c.w)}，KV cache ${gb(c.kv)}，合計 ${gb(c.total)}，顯卡 ${c.gpu} GB，${fits(c.verdict) ? '塞得下' : '塞不下'}`);
    const lp = (c.gpu / scale) * 100;
    axisLabel.style.left = `${lp}%`;
    axisLabel.className = lp > 80 ? 'is-end' : lp < 15 ? 'is-start' : '';
    axisLabel.textContent = `▲ 顯卡 ${c.gpu} GB`;

    legW.textContent = `權重 ${gb(c.w)}`;
    legKv.textContent = `KV cache ${gb(c.kvEach)} × ${s.people} 人 ＝ ${gb(c.kv)}`;
    sum.replaceChildren('合計 ', h('strong', {}, gb(c.total)), `／顯卡 ${c.gpu} GB（用掉 ${Math.round((c.total / c.gpu) * 100)}%）`);

    verdict.className = `mf-verdict${c.verdict === 'kv' ? ' is-kv' : c.verdict === 'w' ? ' is-w' : ''}`;
    if (c.verdict === 'fit') {
      verdict.replaceChildren(h('strong', {}, `✓ 塞得下，還剩 ${gb(c.gpu - c.total)}`),
        '這裡只算兩筆帳；剩得不多時，請 AI 用最長的文件、最多的人數實際跑一次，看真的用掉多少。');
    } else if (c.verdict === 'kv') {
      verdict.replaceChildren(h('strong', {}, `✗ 塞不下：權重塞得下，加上 KV cache 超過 ${gb(c.total - c.gpu)}`),
        `只看權重（${gb(c.w)}）會以為沒問題；跑起來要的是權重加上 KV cache。`
        + (c.kv > c.w ? '這裡 KV cache 比權重還大，先動文件長度或人數最有效。' : '這裡權重佔得比較多，換更省的精度就有機會救回來。'));
    } else {
      verdict.replaceChildren(h('strong', {}, `✗ 塞不下：光權重 ${gb(c.w)} 就超過 ${c.gpu} GB`),
        '還沒算到 KV cache 就已經放不下：先換更省的精度，或改用更大的卡。');
    }

    const doneN = MISSIONS.filter((m) => s.done[m.id]).length;
    msCount.textContent = `試出的情況：${doneN}／${MISSIONS.length}`;
    msList.replaceChildren(...MISSIONS.map((m) => {
      const dn = s.done[m.id];
      return h('li', { class: dn ? 'is-done' : '' },
        h('span', { class: 'mf-st' }, dn ? '✓ 做到了' : '○ 還沒'), m.text,
        dn ? h('p', {}, dn) : null);
    }));

    askQuote.textContent = askText();
  }

  syncControls();
  renderAll();
}
