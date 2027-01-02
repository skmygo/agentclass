// 上下文窗試算：讀者先猜「8,000 個中文字放不放得進 8K 的窗」，再自己調模型、文件長度、中文／英文、
// 回答長度與對話歷史，長條與結論即時改變；調到結果翻轉時，說明看到了什麼、代表什麼。
// 只用課文給的數字：第 01 節「中文 15 個字 → 17 個 token、同一句英文 → 10 個 token」的比例，
// 第 03 節表格的 8K／128K／200K／1M（K 以一千計），以及「放不下時 API 回錯誤，或最舊的內容被裁掉」。
// 這是簡化的示意，不是實測，畫面上會說明。

const MODELS = [
  { id: '8k', label: '8K', sub: 'Llama 3', limit: 8000 },
  { id: '128k', label: '128K', sub: 'Llama 3.1／GPT-4o', limit: 128000 },
  { id: '200k', label: '200K', sub: 'Claude Haiku 4.5', limit: 200000 },
  { id: '1m', label: '1M', sub: 'Claude Opus 5', limit: 1000000 },
];
const DOC_STEPS = [500, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 10000, 15000, 20000, 30000, 50000, 80000,
  100000, 110000, 120000, 150000, 170000, 200000, 300000, 500000, 700000, 800000, 900000, 1000000];
const ANS_STEPS = [0, 200, 500, 1000, 2000, 3000, 5000, 10000, 20000];
const HIS_STEPS = [0, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];

// 第 01 節的比例：中文 15 字 → 17 token；同樣意思的英文 → 10 token
const zhTok = (chars) => Math.round((chars * 17) / 15);
const enTok = (chars) => Math.round((chars * 10) / 15);

const DEFAULT = { guess: null, retry: false, model: '8k', doc: DOC_STEPS.indexOf(8000), lang: 'zh', ans: 0, his: 0, done: {} };

const MISSIONS = [
  { id: 'doc', text: '只改文件長度，找到「放得下」和「放不下」的分界' },
  { id: 'lang', text: '文件長度不動，只切換中文／英文，讓結果翻轉' },
  { id: 'extra', text: '文件不動，只調回答或對話歷史的長度，讓結果翻轉' },
  { id: 'model', text: '只換模型，把「放不下」變成「放得下」' },
];

const CSS = `
.wf { display: grid; gap: .85rem; }
.wf-guess { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.wf-guess p { margin: 0; line-height: 1.65; }
.wf-guess-btns { display: flex; flex-wrap: wrap; gap: .5rem; }
.wf-guess-btns .ac-btn { min-height: 44px; min-width: 7rem; justify-content: center; }
.wf-tool { display: grid; gap: .85rem; }
.wf-tool[hidden] { display: none; }
.wf-ctl { display: grid; gap: .7rem; }
.wf-row { display: grid; gap: .3rem; }
.wf-lab { margin: 0; font-size: .9rem; font-weight: 700; color: var(--ac-fg); }
.wf-lab output { font-weight: 400; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.wf-row .ac-choice__btn { min-height: 44px; }
.wf-slide { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: .45rem; align-items: center; }
.wf-slide input { width: 100%; min-height: 44px; accent-color: var(--ac-accent); }
.wf-slide .ac-btn { min-width: 44px; min-height: 44px; justify-content: center; }
.wf-res { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.wf-bar-wrap { position: relative; padding-top: 1.35rem; }
.wf-bar { position: relative; display: flex; height: 30px; border-radius: 4px; overflow: hidden; background: var(--ac-surface-2); }
.wf-seg { height: 100%; min-width: 0; }
.wf-seg--his { background: var(--ac-cat-3); }
.wf-seg--doc { background: var(--ac-cat-1); }
.wf-seg--ans { background: var(--ac-cat-2); }
.wf-over { position: absolute; top: 0; bottom: 0; right: 0; background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--ac-danger) 55%, transparent) 0 6px, transparent 6px 12px); border-left: 0; }
.wf-mark { position: absolute; top: 0; bottom: -4px; width: 0; border-left: 3px solid var(--ac-fg); }
.wf-mark span { position: absolute; top: 0; transform: translateX(-50%); white-space: nowrap; font-size: .78rem; font-weight: 700; color: var(--ac-fg); }
.wf-mark.is-end span { transform: translateX(calc(-100% - 6px)); }
.wf-guess-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); font-weight: 700; }
.wf-guess-btns .ac-btn:disabled { cursor: default; }
.wf-legend { display: flex; flex-wrap: wrap; gap: .25rem .9rem; margin: 0; padding: 0; list-style: none; font-size: .85rem; color: var(--ac-fg); }
.wf-legend i { display: inline-block; width: .8rem; height: .8rem; border-radius: 2px; margin-right: .3rem; vertical-align: -.1rem; }
.wf-legend b { font-variant-numeric: tabular-nums; }
.wf-sum { margin: 0; font-size: 1rem; font-variant-numeric: tabular-nums; }
.wf-verdict { margin: 0; padding: .55rem .75rem; border-left: 4px solid var(--ac-ok); background: var(--ac-ok-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.65; }
.wf-verdict.is-over { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.wf-verdict strong { display: block; }
.wf-fine { margin: 0; font-size: .82rem; line-height: 1.6; color: var(--ac-fg-muted); }
.wf-ms { display: grid; gap: .45rem; }
.wf-ms-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.wf-ms-head p { margin: 0; font-weight: 700; }
.wf-ms ol { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.wf-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); line-height: 1.6; }
.wf-ms li.is-done { border-color: var(--ac-ok); }
.wf-ms li .wf-st { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.wf-ms li.is-done .wf-st { color: var(--ac-ok); }
.wf-ms li p { margin: .3rem 0 0; font-size: .92rem; }
.wf-flash { margin: 0; padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); line-height: 1.65; }
.wf-flash[hidden] { display: none; }
.wf-now { margin: 0; font-size: .88rem; line-height: 1.55; color: var(--ac-fg); font-variant-numeric: tabular-nums; }
.wf-now.is-over { color: var(--ac-danger); }
.wf-ms-head .ac-btn { min-height: 44px; }
`;

const fmt = (n) => n.toLocaleString('en-US');

export function mount(el, ctx) {
  const { h, choiceGroup } = ctx.lib;
  ctx.css(CSS);

  const store = ctx.persist('fit', {
    default: DEFAULT,
    version: 2,
    validate: (v) => v && typeof v === 'object'
      && MODELS.some((m) => m.id === v.model) && (v.lang === 'zh' || v.lang === 'en')
      && [['doc', DOC_STEPS], ['ans', ANS_STEPS], ['his', HIS_STEPS]].every(([k, arr]) => Number.isInteger(v[k]) && v[k] >= 0 && v[k] < arr.length)
      && (v.guess === null || v.guess === 'fit' || v.guess === 'over') && v.done && typeof v.done === 'object',
  });
  let s = { ...DEFAULT, ...store.get(), done: { ...store.get().done } };
  const save = () => store.set({ ...s, done: { ...s.done } });
  // 猜過一次答案就揭曉了；「全部重來」不清掉這個紀錄，之後再猜只算重來、不算猜對猜錯
  let seen = ctx.state.get('seen', false) === true || s.guess != null;
  if (seen) ctx.state.set('seen', true);

  function calc(st = s) {
    const chars = DOC_STEPS[st.doc];
    const doc = st.lang === 'zh' ? zhTok(chars) : enTok(chars);
    const ans = zhTok(ANS_STEPS[st.ans]);
    const his = zhTok(HIS_STEPS[st.his]);
    const limit = MODELS.find((m) => m.id === st.model).limit;
    const total = doc + ans + his;
    return { chars, doc, ans, his, limit, total, fits: total <= limit };
  }

  // ---- 先猜 ----
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtns = h('div', { class: 'wf-guess-btns' });
  const guessOpts = [{ id: 'fit', label: '放得下' }, { id: 'over', label: '放不下' }];
  if (Math.random() < 0.5) guessOpts.reverse();
  guessOpts.forEach((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', 'data-guess': g.id }, g.label);
    b.addEventListener('click', () => {
      if (s.guess != null) return;
      s = { ...DEFAULT, done: {}, guess: g.id, retry: seen };
      seen = true;
      ctx.state.set('seen', true);
      save();
      syncControls();
      renderAll();
      tool.querySelector('button, input')?.focus();
    });
    guessBtns.append(b);
  });
  const guessBox = h('div', { class: 'wf-guess' },
    h('p', {}, h('strong', {}, '先猜一下：'), '一份 8,000 個中文字的文件，放進上下文窗 8K 的模型（先不算模型的回答），放得下嗎？'),
    guessBtns, guessMsg);

  // ---- 控制項 ----
  const onChange = (key, val) => {
    const before = calc();
    const prev = s[key];
    s[key] = val;
    const after = calc();
    checkMission(key, prev, val, before, after);
    save();
    renderAll();
  };

  const modelPick = choiceGroup(MODELS.map((m) => ({ id: m.id, label: `${m.label}（${m.sub}）` })), {
    label: '模型的上下文窗', value: s.model, variant: 'pill', onChange: (id) => { if (id) onChange('model', id); },
  });
  const langPick = choiceGroup([{ id: 'zh', label: '中文寫的' }, { id: 'en', label: '同樣內容的英文版' }], {
    label: '文件的語言', value: s.lang, variant: 'seg', onChange: (id) => { if (id) onChange('lang', id); },
  });

  function slider(key, steps, label, unit) {
    const out = h('output', {});
    const input = h('input', { type: 'range', min: 0, max: steps.length - 1, step: 1, value: s[key], 'aria-label': label });
    const minus = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `${label}少一格` }, '－');
    const plus = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `${label}多一格` }, '＋');
    const set = (i) => { const v = Math.max(0, Math.min(steps.length - 1, i)); if (v !== s[key]) onChange(key, v); };
    input.addEventListener('input', () => set(Number(input.value)));
    minus.addEventListener('click', () => set(s[key] - 1));
    plus.addEventListener('click', () => set(s[key] + 1));
    const paint = () => {
      input.value = s[key];
      const txt = `${fmt(steps[s[key]])} ${unit}`;
      out.textContent = `：${txt}`;
      input.setAttribute('aria-valuetext', txt);
      minus.disabled = s[key] === 0;
      plus.disabled = s[key] === steps.length - 1;
    };
    const now = h('p', { class: 'wf-now', 'aria-live': 'polite' });
    const row = h('div', { class: 'wf-row' }, h('p', { class: 'wf-lab' }, label, out), h('div', { class: 'wf-slide' }, minus, input, plus), now);
    return { row, paint, now };
  }
  const docS = slider('doc', DOC_STEPS, '文件長度', '個中文字的內容');
  const ansS = slider('ans', ANS_STEPS, '要它寫的回答', '個中文字');
  const hisS = slider('his', HIS_STEPS, '對話歷史（含 system prompt）', '個中文字');

  const nowModel = h('p', { class: 'wf-now', 'aria-live': 'polite' });
  const nowLang = h('p', { class: 'wf-now', 'aria-live': 'polite' });
  const ctl = h('div', { class: 'wf-ctl' },
    h('div', { class: 'wf-row' }, h('p', { class: 'wf-lab' }, '模型的上下文窗（第 03 節的表）'), modelPick.el, nowModel),
    docS.row,
    h('div', { class: 'wf-row' }, h('p', { class: 'wf-lab' }, '文件的語言'), langPick.el, nowLang),
    ansS.row, hisS.row);

  // ---- 結果 ----
  const segHis = h('span', { class: 'wf-seg wf-seg--his' });
  const segDoc = h('span', { class: 'wf-seg wf-seg--doc' });
  const segAns = h('span', { class: 'wf-seg wf-seg--ans' });
  const over = h('span', { class: 'wf-over' });
  const markLabel = h('span', {});
  const mark = h('span', { class: 'wf-mark', 'aria-hidden': 'true' }, markLabel);
  const bar = h('div', { class: 'wf-bar', role: 'img' }, segHis, segDoc, segAns, over);
  const legend = h('ul', { class: 'wf-legend' });
  const sum = h('p', { class: 'wf-sum' });
  const verdict = h('p', { class: 'wf-verdict', 'aria-live': 'polite' });
  const res = h('div', { class: 'wf-res' },
    h('div', { class: 'wf-bar-wrap' }, bar, mark), legend, sum, verdict,
    h('p', { class: 'wf-fine' },
      '這是簡化的示意，不是實測：token 數照第 01 節那一句的比例換算（中文 15 個字切成 17 個 token，同一句英文是 10 個 token），表上的 K 以一千計。'
      + '每家模型的 tokenizer 刀工不同，真正的數字要請 AI 用那個模型的 tokenizer 實際切一次；估出來離上限很近時，更要這麼做。'));

  // ---- 任務 ----
  const flash = h('p', { class: 'wf-flash', hidden: true, 'aria-live': 'polite' });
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
  const ms = h('div', { class: 'wf-ms' }, h('div', { class: 'wf-ms-head' }, msCount, reset), msList);

  const tool = h('div', { class: 'wf-tool' }, ctl, res, flash, ms);
  el.append(h('div', { class: 'wf' }, guessBox, tool));

  const fitsWord = (f) => (f ? '放得下' : '放不下');
  const modelLabel = (id) => MODELS.find((m) => m.id === id).label;

  function showFlash(head, text) {
    flash.hidden = false;
    flash.replaceChildren(h('strong', {}, head), h('br'), text);
  }

  // 每一句都用這一步前後的實際數字組出來
  function checkMission(key, prev, val, before, after) {
    if (before.fits === after.fits) { flash.hidden = true; return; }
    const sumTxt = key === 'model'
      ? `合計約 ${fmt(after.total)} token 沒變，上限從 ${fmt(before.limit)} 變成 ${fmt(after.limit)}，從${fitsWord(before.fits)}變成${fitsWord(after.fits)}`
      : `合計從約 ${fmt(before.total)} 變成約 ${fmt(after.total)} token（上限 ${fmt(after.limit)}），從${fitsWord(before.fits)}變成${fitsWord(after.fits)}`;
    let id = null;
    let text = '';
    if (key === 'doc') {
      const jump = Math.abs(val - prev);
      if (jump > 1) {
        const lo = Math.min(before.chars, after.chars);
        const hi = Math.max(before.chars, after.chars);
        showFlash('結果翻轉了，但還不算找到分界',
          `文件從 ${fmt(before.chars)} 一次跳到 ${fmt(after.chars)}（跨了 ${jump} 格），${sumTxt}。`
          + `分界在 ${fmt(lo)} 和 ${fmt(hi)} 之間某處；用＋／－一格一格調，調到相鄰兩格一邊放得下、一邊放不下，才算找到分界。`);
        return;
      }
      id = 'doc';
      const fit = before.fits ? before : after;
      const ov = before.fits ? after : before;
      const unit = s.lang === 'zh' ? '個中文字' : '個中文字份量的內容（英文版）';
      text = `${fmt(fit.chars)} ${unit}合計約 ${fmt(fit.total)} token，放得下；${fmt(ov.chars)} ${unit}合計約 ${fmt(ov.total)} token，放不下（這個窗是 ${fmt(ov.limit)} token）。分界就在這兩格之間。`;
      if (s.lang === 'zh' && ov.ans === 0 && ov.his === 0 && ov.chars <= ov.limit) {
        text += `${fmt(ov.chars)} 個字沒超過 ${fmt(ov.limit)}，token 數卻超過了：窗是照 token 數算的，不是照字數。`;
      }
      const room = fit.limit - fit.total;
      const roomPct = (room / fit.limit) * 100;
      text += roomPct < 10
        ? `放得下的那一格只剩約 ${fmt(room)} token（不到上限的一成），離上限這麼近，照比例估的數字不夠準，請 AI 用這個模型的 tokenizer 實際切一次再決定。`
        : `放得下的那一格還剩約 ${fmt(room)} token（上限的 ${Math.floor(roomPct)}%）。`;
    } else if (key === 'lang') {
      id = 'lang';
      text = `同樣 ${fmt(after.chars)} 字份量的內容，中文版約 ${fmt(zhTok(after.chars))} token、英文版約 ${fmt(enTok(after.chars))} token。`
        + `換成${val === 'zh' ? '中文版' : '英文版'}後，${sumTxt}。所以估 token 要先講清楚是什麼語言的文件；看字數不等於看 token 數。`;
    } else if (key === 'ans' || key === 'his') {
      id = 'extra';
      const which = key === 'ans' ? '要它寫的回答' : '對話歷史';
      text = `文件一個字都沒改，只把${which}從約 ${fmt(before[key])} 調成約 ${fmt(after[key])} token，${sumTxt}。`
        + '回答和對話歷史也擠在同一個窗裡：文件放得下，不代表加上它們也放得下；放不下的部分，不是 API 直接回錯誤，就是最舊的內容被默默裁掉，模型根本沒看到。';
    } else if (key === 'model') {
      if (before.fits) {
        showFlash('結果翻轉了，方向和任務相反',
          `從 ${modelLabel(prev)} 換成 ${modelLabel(val)}，${sumTxt}。任務要的是反過來：只換模型，把放不下變成放得下。`);
        return;
      }
      id = 'model';
      text = `從 ${modelLabel(prev)} 換成 ${modelLabel(val)}，合計約 ${fmt(after.total)} token 就放得下了（上限 ${fmt(after.limit)}）。`
        + `但裝得下不等於該全塞：這約 ${fmt(after.total)} 個 token 每送一次都照 token 計費，塞一堆無關內容還會稀釋重點。`;
    }
    if (!id) { flash.hidden = true; return; }
    s.done = { ...s.done, [id]: text };
    const m = MISSIONS.find((x) => x.id === id);
    showFlash(`結果翻轉了（任務：${m.text}）`, text);
  }

  function syncControls() {
    modelPick.set(s.model);
    langPick.set(s.lang);
  }

  function renderAll() {
    // 先猜
    const guessed = s.guess != null;
    tool.hidden = !guessed;
    guessBtns.querySelectorAll('button').forEach((b) => {
      b.disabled = guessed;
      b.setAttribute('aria-pressed', String(b.dataset.guess === s.guess));
    });
    const atStart = s.model === DEFAULT.model && s.doc === DEFAULT.doc && s.lang === DEFAULT.lang && s.ans === 0 && s.his === 0;
    const toolNote = atStart
      ? '下面的工具現在就是題目的狀態，長條越過了「上限」那條線。'
      : '你已經調過下面的工具，畫面上的不是題目的設定了（8K、8,000 個中文字、不算回答和對話歷史）；要對照題目，把控制項調回這個設定。';
    const reason = '第 01 節說中文 15 個字會切成 17 個 token，照這個比例，8,000 個中文字約 9,067 個 token，比 8K（8,000 token）多出約 1,067。';
    if (guessed && s.retry) {
      guessMsg.replaceChildren(
        h('strong', {}, '（看過答案之後的重答，不算數）'),
        ` 答案是放不下；你這次選的是「${fitsWord(s.guess === 'fit')}」。${reason}${toolNote}`,
      );
    } else if (guessed) {
      if (s.guess === 'over') {
        guessMsg.replaceChildren(
          h('strong', {}, '猜對了：放不下。'),
          ' 8,000 個中文字照第 01 節的比例約 9,067 個 token，已經超過 8K。下面的工具一開始就是這個狀態，換你自己調，看結果什麼時候會翻轉。',
        );
      } else {
        guessMsg.replaceChildren(
          h('strong', {}, '其實放不下。'),
          ` ${reason}字數沒超過，token 數卻超過了：窗是照 token 數算的。${toolNote}`,
        );
      }
    } else {
      guessMsg.textContent = seen
        ? '你已經看過答案了，這次再選只是重來，不算猜對猜錯；選一個，下面會出現試算工具。'
        : '選一個答案，下面會出現試算工具。';
    }

    docS.paint(); ansS.paint(); hisS.paint();

    const c = calc();
    const scale = Math.max(c.total, c.limit);
    const pct = (n) => `${(n / scale) * 100}%`;
    segHis.style.width = pct(c.his);
    segDoc.style.width = pct(c.doc);
    segAns.style.width = pct(c.ans);
    const lp = (c.limit / scale) * 100;
    over.style.left = `${lp}%`;
    over.hidden = c.fits;
    mark.style.left = `${lp}%`;
    mark.classList.toggle('is-end', lp > 80);
    const model = MODELS.find((m) => m.id === s.model);
    markLabel.textContent = `上限 ${model.label}`;
    bar.setAttribute('aria-label', `對話歷史 ${fmt(c.his)}、文件 ${fmt(c.doc)}、回答 ${fmt(c.ans)}，合計 ${fmt(c.total)} token；上限 ${fmt(c.limit)} token`);

    legend.replaceChildren(
      h('li', {}, h('i', { style: 'background: var(--ac-cat-3)' }), '對話歷史 ', h('b', {}, `約 ${fmt(c.his)}`)),
      h('li', {}, h('i', { style: 'background: var(--ac-cat-1)' }), `文件（${s.lang === 'zh' ? '中文' : '英文版'}） `, h('b', {}, `約 ${fmt(c.doc)}`)),
      h('li', {}, h('i', { style: 'background: var(--ac-cat-2)' }), '回答 ', h('b', {}, `約 ${fmt(c.ans)}`)),
    );
    const used = (c.total / c.limit) * 100;
    let usedTxt = used < 10 ? used.toFixed(1) : String(Math.round(used));
    // 四捨五入不能把「超過一點點」寫成 100%，也不能把「差一點點」寫成 100%
    if (c.total > c.limit && Number(usedTxt) <= 100) usedTxt = (Math.ceil(used * 10) / 10).toFixed(1);
    if (c.total < c.limit && Number(usedTxt) >= 100) usedTxt = (Math.floor(used * 10) / 10).toFixed(1);
    if (c.total === c.limit) usedTxt = '100';
    const usedPhrase = used < 0.1 ? '不到 0.1%' : `${usedTxt}%`;
    sum.replaceChildren('合計 ', h('strong', {}, `約 ${fmt(c.total)} token`), `／上限 ${fmt(c.limit)} token（用掉上限的 ${usedPhrase}）`);

    // 每個控制項正下方的即時結論
    const status = c.total === c.limit ? '剛好塞滿上限，放得下'
      : c.fits ? `放得下，剩約 ${fmt(c.limit - c.total)}` : `放不下，超過約 ${fmt(c.total - c.limit)}`;
    const tail = `合計約 ${fmt(c.total)}／${fmt(c.limit)} token：${status}`;
    const langName = s.lang === 'zh' ? '中文' : '英文版';
    nowModel.textContent = `→ 上限 ${fmt(c.limit)} token；${tail}`;
    docS.now.textContent = `→ 文件約 ${fmt(c.doc)} token（${langName}）；${tail}`;
    nowLang.textContent = `→ 這份文件中文版約 ${fmt(zhTok(c.chars))}、英文版約 ${fmt(enTok(c.chars))} token，現在算${langName}；${tail}`;
    ansS.now.textContent = `→ 回答約 ${fmt(c.ans)} token；${tail}`;
    hisS.now.textContent = `→ 對話歷史約 ${fmt(c.his)} token；${tail}`;
    [nowModel, docS.now, nowLang, ansS.now, hisS.now].forEach((n) => n.classList.toggle('is-over', !c.fits));

    verdict.classList.toggle('is-over', !c.fits);
    if (c.total === c.limit) {
      verdict.replaceChildren(h('strong', {}, '✓ 照這個估法剛好塞滿上限，放得下'),
        '一個 token 都沒剩，再多 1 個就放不下；離上限這麼近，要請 AI 用這個模型的 tokenizer 實際切一次。裝得下不等於該全塞：送進去的每個 token 都照 token 計費。');
    } else if (c.fits) {
      verdict.replaceChildren(h('strong', {}, `✓ 放得下，還剩約 ${fmt(c.limit - c.total)} token`),
        '裝得下不等於該全塞：送進去的每個 token 都照 token 計費。');
    } else {
      verdict.replaceChildren(h('strong', {}, `✗ 放不下，超過約 ${fmt(c.total - c.limit)} token`),
        '送出去會是兩種下場之一：API 直接回錯誤；或應用程式默默裁掉最舊的內容。超過的部分不是模型記性差，是根本沒送進去。');
    }

    // 任務
    const doneN = MISSIONS.filter((m) => s.done[m.id]).length;
    msCount.textContent = `試出翻轉點：${doneN}／${MISSIONS.length}`;
    msList.replaceChildren(...MISSIONS.map((m) => {
      const d = s.done[m.id];
      return h('li', { class: d ? 'is-done' : '' },
        h('span', { class: 'wf-st' }, d ? '✓ 做到了' : '○ 還沒'), m.text,
        d ? h('p', {}, '你做到的那一步：', d) : null);
    }));
  }

  syncControls();
  renderAll();
}
