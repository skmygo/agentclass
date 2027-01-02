// 檢索試算台：讀者先猜「問手冊沒寫的事（冰滴咖啡），取回 3 段時檢索會交回什麼」，
// 再自己換問題、調取回幾段、切換「手冊中沒有提到」那條規則與「標出處」，
// 取回的段落、示意的回答、能不能收都跟著變；調到結果翻轉時，說明看到了什麼、代表什麼。
// 只用本單元課文給的東西：手冊 12 段（第 02 節）、檢索＝依照跟問題像不像排序取前幾段、
// 那條規則把「編一個答案」扳成「承認查不到」（第 03 節）、要出處才對得了（第 01 節）；
// 回答字句取自開場實測紀錄裡有 RAG 的版本（段落 1、段落 3）。排序是示意，畫面上會說明。

const TOTAL = 12;
const SEGS = {
  1: {
    name: '段落 1',
    topic: '首次使用',
    text: '首次使用前，請先執行兩次空水循環：水箱裝滿冷水、不放咖啡粉，按沖煮鍵讓水流完，以清除管線中的製造殘留。',
  },
  3: {
    name: '段落 3',
    topic: '日常除垢',
    text: '除垢燈亮起時，請將一包除垢劑與 1 公升清水混合倒入水箱，然後長按沖煮鍵 5 秒進入除垢模式。全程約需 20 分鐘，除垢結束後，請再跑一次清水循環。',
  },
};
const QS = [
  { id: 'descale', label: '除垢燈亮了怎麼辦？', need: [3], where: '這題的答案在段落 3（除垢）一段裡。' },
  { id: 'care', label: '從第一次使用到日常除垢，要做哪些事？', need: [1, 3], where: '這題的答案分在兩段：段落 1（首次使用）和段落 3（除垢）。' },
  { id: 'cold', label: '這台能不能做冰滴咖啡？', need: [], where: '手冊 12 段裡沒有一段寫到冰滴咖啡。' },
];

const DEFAULT = { guess: null, retry: false, q: 'cold', k: 3, rule: true, src: true, done: {} };

const MISSIONS = [
  { id: 'k', text: '其他都不動，只改取回幾段，讓「能不能收」翻轉' },
  { id: 'rule', text: '其他都不動，只切換「手冊中沒有提到」那條規則，讓「能不能收」翻轉' },
  { id: 'src', text: '其他都不動，只切換要不要標出處，讓「能不能收」翻轉' },
  { id: 'all12', text: '找到取回整份手冊 12 段也答不出來的問題' },
];

const CSS = `
.grl { display: grid; gap: .85rem; }
.grl-guess { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.grl-guess p { margin: 0; line-height: 1.65; }
.grl-guess-btns { display: flex; flex-wrap: wrap; gap: .5rem; }
.grl-guess-btns .ac-btn { min-height: 44px; min-width: 8rem; justify-content: center; }
.grl-guess-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); font-weight: 700; }
.grl-guess-btns .ac-btn:disabled { cursor: default; }
.grl-tool { display: grid; gap: .85rem; }
.grl-tool[hidden] { display: none; }
.grl-ctl { display: grid; gap: .8rem; }
.grl-row { display: grid; gap: .3rem; }
.grl-lab { margin: 0; font-size: .9rem; font-weight: 700; color: var(--ac-fg); }
.grl-lab output { font-weight: 400; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.grl-row .ac-choice__btn { min-height: 44px; }
.grl-live { margin: 0; font-size: .88rem; line-height: 1.6; color: var(--ac-fg-muted); }
.grl-live span { display: block; }
.grl-live .grl-now { color: var(--ac-fg); font-weight: 700; }
.grl-live .grl-all { color: var(--ac-fg); }
.grl-slide { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: .45rem; align-items: center; }
.grl-slide input { width: 100%; min-height: 44px; accent-color: var(--ac-accent); }
.grl-slide .ac-btn { min-width: 44px; min-height: 44px; justify-content: center; }
.grl-res { display: grid; gap: .65rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.grl-h { margin: 0; font-size: .9rem; font-weight: 700; }
.grl-chips { display: grid; grid-template-columns: repeat(auto-fill, minmax(4.9rem, 1fr)); gap: .35rem; margin: 0; padding: 0; list-style: none; }
.grl-chips li { display: grid; gap: .05rem; padding: .3rem .4rem; border: 1px solid var(--ac-border); border-radius: 4px; font-size: .8rem; line-height: 1.35; color: var(--ac-fg-muted); background: var(--ac-surface); }
.grl-chips li b { font-weight: 700; }
.grl-chips li.is-in { color: var(--ac-fg); border-color: var(--ac-fg-muted); background: var(--ac-surface-2); }
.grl-chips li.is-in.is-hit { border: 2px solid var(--ac-ok); background: var(--ac-ok-soft); }
.grl-chips li.is-out { opacity: .72; border-style: dashed; }
.grl-chips li.is-out.is-hit { opacity: 1; border: 2px dashed var(--ac-warn); }
.grl-ans { margin: 0; padding: .55rem .75rem; border-left: 3px solid var(--ac-accent); background: var(--ac-surface); line-height: 1.75; }
.grl-ans span { display: block; }
.grl-ans span + span { margin-top: .35rem; }
.grl-ans .grl-gap { padding: .2rem .45rem; border: 1px dashed var(--ac-danger); border-radius: 4px; color: var(--ac-fg); }
.grl-verdict { margin: 0; padding: .55rem .75rem; border-left: 4px solid var(--ac-ok); background: var(--ac-ok-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.65; }
.grl-verdict.is-wait { border-left-color: var(--ac-warn); background: var(--ac-warn-soft); }
.grl-verdict.is-no { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.grl-verdict strong { display: block; }
.grl-fine { margin: 0; font-size: .82rem; line-height: 1.6; color: var(--ac-fg-muted); }
.grl-flash { margin: 0; padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); line-height: 1.65; }
.grl-flash[hidden] { display: none; }
.grl-ms { display: grid; gap: .45rem; }
.grl-ms-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.grl-ms-head p { margin: 0; font-weight: 700; }
.grl-ms ol { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.grl-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); line-height: 1.6; }
.grl-ms li.is-done { border-color: var(--ac-ok); }
.grl-ms li .grl-st { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.grl-ms li.is-done .grl-st { color: var(--ac-ok); }
.grl-ms li p { margin: .3rem 0 0; font-size: .92rem; }
.grl-ask { display: grid; gap: .4rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.grl-ask:not([open]) { gap: 0; }
.grl-ms-head button, .grl-ask-head button { min-height: 44px; }
.grl-ask summary { min-height: 44px; padding: .4rem 0; font-weight: 700; cursor: pointer; line-height: 1.5; }
.grl-ask-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.grl-ask-head p { margin: 0; font-size: .85rem; color: var(--ac-fg-muted); }
.grl-ask blockquote { margin: 0; padding: .5rem .7rem; border-left: 3px solid var(--ac-accent); background: var(--ac-bg); line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; }
`;

const qOf = (id) => QS.find((q) => q.id === id);
const segLabel = (n) => `${SEGS[n].name}（${SEGS[n].topic}）`;
const joinNames = (arr) => arr.map(segLabel).join('和');

// 三種結論的短標籤：翻轉只看「能不能收」，但△和✗字不同時要照實寫
const SHORT = { ok: '✓ 可以收', 'none-honest': '✓ 可以收', nosrc: '△ 先別收', 'partial-honest': '△ 先別收', unsupported: '✗ 不能收' };

function calc(st) {
  const q = qOf(st.q);
  const got = q.need.filter((_, i) => i < st.k);
  const missing = q.need.filter((_, i) => i >= st.k);
  const irrelevant = Math.max(0, st.k - q.need.length);
  let verdict;
  if (!q.need.length) verdict = st.rule ? 'none-honest' : 'unsupported';
  else if (missing.length) verdict = st.rule ? 'partial-honest' : 'unsupported';
  else verdict = st.src ? 'ok' : 'nosrc';
  const accept = verdict === 'ok' || verdict === 'none-honest';
  return { q, got, missing, irrelevant, verdict, accept, k: st.k };
}

export function mount(el, ctx) {
  const { h, choiceGroup, copyButton } = ctx.lib;
  ctx.css(CSS);

  const store = ctx.persist('lab', {
    default: DEFAULT,
    version: 1,
    validate: (v) => v && typeof v === 'object'
      && QS.some((q) => q.id === v.q)
      && Number.isInteger(v.k) && v.k >= 1 && v.k <= TOTAL
      && typeof v.rule === 'boolean' && typeof v.src === 'boolean'
      && (v.guess === null || v.guess === 'some' || v.guess === 'none')
      && (v.retry === undefined || typeof v.retry === 'boolean')
      && v.done && typeof v.done === 'object',
  });
  let s = { ...DEFAULT, ...store.get(), done: { ...store.get().done } };
  const save = () => store.set({ ...s, done: { ...s.done } });
  // 猜過一次答案就揭曉了；「全部重來」不清掉這個紀錄，之後再猜只算重來、不算猜對猜錯
  let seen = ctx.state.get('seen', false) === true || s.guess != null;
  // 最近一次改了哪個控制項、改出什麼結果（只留在頁面上，給控制項正下方那行用）
  let last = null;
  // 拖拉桿時，從按下去那一刻的狀態算「改了什麼」，不被拖的過程中每一格蓋掉
  let dragBase = null;

  // ---- 先猜 ----
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtns = h('div', { class: 'grl-guess-btns' });
  const guessOpts = [{ id: 'some', label: '照樣交回 3 段' }, { id: 'none', label: '一段都不交回' }];
  if (Math.random() < 0.5) guessOpts.reverse();
  guessOpts.forEach((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', 'data-guess': g.id }, g.label);
    b.addEventListener('click', () => {
      if (s.guess != null) return;
      s = { ...DEFAULT, done: {}, guess: g.id, retry: seen };
      seen = true;
      ctx.state.set('seen', true);
      last = null;
      flash.hidden = true;
      save();
      syncControls();
      renderAll();
      tool.querySelector('button, input')?.focus();
    });
    guessBtns.append(b);
  });
  const guessBox = h('div', { class: 'grl-guess' },
    h('p', {}, h('strong', {}, '先猜一下：'),
      '咖啡機手冊做成了 RAG，每次檢索取回跟問題最像的前 3 段。有人問了一件手冊完全沒寫的事：「這台能不能做冰滴咖啡？」檢索會交回什麼？'),
    guessBtns, guessMsg);

  // ---- 控制項 ----
  const onChange = (key, val, drag = false) => {
    if (s[key] === val) return;
    if (drag && !dragBase) dragBase = { c: calc(s), val: s[key], hits: [], crossed: false };
    const base = drag ? dragBase : { c: calc(s), val: s[key], hits: [], crossed: false };
    const stepBefore = calc(s);
    s[key] = val;
    const after = calc(s);
    if (stepBefore.accept !== after.accept) base.crossed = true;
    base.hits.push(...newHits(key, stepBefore, after));
    showChange(key, base, after);
    save();
    renderAll();
  };

  const qPick = choiceGroup(QS.map((q) => ({ id: q.id, label: q.label })), {
    label: '問哪一題', value: s.q, variant: 'pill', onChange: (id) => { if (id) onChange('q', id); },
  });
  const qLive = h('p', { class: 'grl-live' });

  const kOut = h('output', {});
  const kInput = h('input', { type: 'range', min: 1, max: TOTAL, step: 1, value: s.k, 'aria-label': '取回幾段' });
  const kMinus = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': '少取一段' }, '－');
  const kPlus = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': '多取一段' }, '＋');
  const setK = (n) => onChange('k', Math.max(1, Math.min(TOTAL, n)));
  kInput.addEventListener('input', () => {
    const n = Math.max(1, Math.min(TOTAL, Number(kInput.value)));
    if (n === s.k) return;
    onChange('k', n, true);
  });
  // 放開拉桿（或鍵盤按完一下）就結束這一次拖拉
  const endDrag = () => { dragBase = null; };
  ['change', 'pointerup', 'pointercancel', 'keyup', 'blur'].forEach((t) => ctx.on(kInput, t, endDrag));
  ctx.on(window, 'pointerup', endDrag);
  kMinus.addEventListener('click', () => setK(s.k - 1));
  kPlus.addEventListener('click', () => setK(s.k + 1));
  const kLive = h('p', { class: 'grl-live' });

  const rulePick = choiceGroup([{ id: 'on', label: '有寫這條' }, { id: 'off', label: '沒寫' }], {
    label: 'prompt 裡有沒有寫「手冊裡沒有的資訊，要說『手冊中沒有提到』」', value: s.rule ? 'on' : 'off', variant: 'seg',
    onChange: (id) => { if (id) onChange('rule', id === 'on'); },
  });
  const ruleLive = h('p', { class: 'grl-live' });

  const srcPick = choiceGroup([{ id: 'on', label: '要標出處' }, { id: 'off', label: '不用標' }], {
    label: '回答要不要標出自哪一段', value: s.src ? 'on' : 'off', variant: 'seg',
    onChange: (id) => { if (id) onChange('src', id === 'on'); },
  });
  const srcLive = h('p', { class: 'grl-live' });

  const ctl = h('div', { class: 'grl-ctl' },
    h('div', { class: 'grl-row' }, h('p', { class: 'grl-lab' }, '問哪一題'), qPick.el, qLive),
    h('div', { class: 'grl-row' }, h('p', { class: 'grl-lab' }, '檢索取回跟問題最像的前幾段', kOut),
      h('div', { class: 'grl-slide' }, kMinus, kInput, kPlus), kLive),
    h('div', { class: 'grl-row' }, h('p', { class: 'grl-lab' }, 'prompt 裡的規則：「手冊裡沒有的資訊，要說『手冊中沒有提到』」'), rulePick.el, ruleLive),
    h('div', { class: 'grl-row' }, h('p', { class: 'grl-lab' }, '回答要不要標出自哪一段'), srcPick.el, srcLive));

  // ---- 結果 ----
  const chips = h('ol', { class: 'grl-chips', 'aria-label': '手冊 12 段依照跟問題像不像的排名' });
  const ans = h('p', { class: 'grl-ans' });
  const verdict = h('p', { class: 'grl-verdict', 'aria-live': 'polite' });
  const res = h('div', { class: 'grl-res' },
    h('p', { class: 'grl-h' }, '手冊 12 段，照跟問題像不像排好（實線框＝取回、貼進 prompt；虛線框＝沒取回）'), chips,
    h('p', { class: 'grl-h' }, '模型的回答（示意）'), ans,
    verdict,
    h('p', { class: 'grl-fine' },
      '這是簡化的示意，不是實測：假設有答案的段落都排在最前面，其餘的跟問題越來越不像；'
      + '模型完全照取回的段落和 prompt 裡的規則回答。回答的字句取自開場實測紀錄裡有 RAG 的版本。'));

  // ---- 任務 ----
  const flash = h('p', { class: 'grl-flash', hidden: true, 'aria-live': 'polite' });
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
  const ms = h('div', { class: 'grl-ms' }, h('div', { class: 'grl-ms-head' }, msCount, reset), msList);

  // ---- 交代 ----
  const askText = () => {
    const lines = [
      '請幫我把這份產品手冊做成問答：',
      '手冊切成一段講一件事，存進向量資料庫。',
      `每次檢索，取回跟問題最像的前 ${s.k} 段，貼進 prompt。`,
      '回答只能根據取回的段落。',
    ];
    if (s.rule) lines.push('手冊裡沒有的資訊，要說「手冊中沒有提到」。');
    if (s.src) lines.push('每一句都標出出自哪一段。');
    const body = lines.slice(1).map((x, i) => `${i + 1}. ${x}`);
    return [lines[0], ...body,
      '做完用三個問題各跑一次：一題答案在一段裡、一題答案分在好幾段、一題手冊沒寫。每一題把取回的段落和回答一起給我看。'].join('\n');
  };
  const askMiss = h('p', {});
  const askQuote = h('blockquote', {});
  const ask = h('details', { class: 'grl-ask' },
    h('summary', {}, '可以直接貼給 AI 的交代（跟著上面的設定改）'),
    h('div', { class: 'grl-ask-head' }, askMiss, copyButton(askText, { label: '複製這段交代' })),
    askQuote);

  const tool = h('div', { class: 'grl-tool' }, ctl, res, flash, ms, ask);
  el.append(h('div', { class: 'grl' }, guessBox, tool));

  function insight(id, before, after) {
    if (id === 'k') {
      const n = after.q.need.length;
      return `「${after.q.label}」的答案分在 ${n} 段：取回 ${before.k} 段時，有答案的段落拿到 ${before.got.length} 段；取回 ${after.k} 段時，拿到 ${after.got.length} 段。`
        + '取幾段要看問題：答案分得越散，要取得越多；多取的段落如果跟問題無關，只是讓 prompt 變長。想確認時，請 AI 把取回的每一段列出來看。';
    }
    if (id === 'rule') {
      return `「${after.q.label}」取回的段落裡找不到答案。寫了那條規則`
        + '，它會明說「手冊中沒有提到」；拿掉規則，就沒有東西擋住它自己補一個答案（第 03 節）。'
        + '所以交代 AI 做手冊問答時，要把這條規則寫進去。';
    }
    if (id === 'src') {
      return '回答的內容一模一樣，差在有沒有標出處：有出處，你才能打開那一段對一下，看步驟是不是真的有寫、有沒有多出段落裡沒有的東西；'
        + '沒有出處，語氣再篤定也只能全信或全疑。';
    }
    return '手冊沒寫的事，取回整份 12 段也找不到：多取幾段救不了，只會貼進更多無關的段落。能擋住編造的是「手冊中沒有提到」那條規則。';
  }

  function record(id, before, after) {
    if (s.done[id]) return null;
    const text = insight(id, before, after);
    s.done = { ...s.done, [id]: `你做到的那一步：${text}` };
    return { id, text };
  }

  // 這一步（拉桿的每一格、按鈕的每一下）有沒有完成新任務
  function newHits(key, before, after) {
    const hits = [];
    if (['k', 'rule', 'src'].includes(key) && before.accept !== after.accept) {
      const r = record(key, before, after); if (r) hits.push(r);
    }
    if (after.q.id === 'cold' && s.k === TOTAL && (key === 'k' || key === 'q')) {
      const r = record('all12', before, after); if (r) hits.push(r);
    }
    return hits;
  }

  const valWord = (key, v) => {
    if (key === 'q') return `「${qOf(v).label}」`;
    if (key === 'k') return ` ${v} 段`;
    if (key === 'rule') return v ? '「有寫這條」' : '「沒寫」';
    return v ? '「要標出處」' : '「不用標」';
  };
  const CTL = { q: '問題', k: '取回幾段', rule: '規則', src: '出處' };

  // 控制項正下方那行的變化訊息：從 base（拖拉桿前、或按下前）比到現在
  function showChange(key, base, after) {
    const b = base.c;
    const moved = base.val === s[key]
      ? `${CTL[key]}拉動後又回到${valWord(key, s[key])}`
      : `${CTL[key]}從${valWord(key, base.val)}改成${valWord(key, s[key])}`;
    const flipped = b.accept !== after.accept;
    let line;
    if (flipped) line = `${moved}，結論翻轉了：${SHORT[b.verdict]} → ${SHORT[after.verdict]}。`;
    else if (base.crossed && b.accept === after.accept) line = `${moved}，途中翻轉過，現在又回到「${SHORT[after.verdict]}」。`;
    else if (SHORT[b.verdict] === SHORT[after.verdict]) line = `${moved}，結論沒有翻轉，還是「${SHORT[after.verdict]}」。`;
    else line = `${moved}，結論從「${SHORT[b.verdict]}」變成「${SHORT[after.verdict]}」，兩個都還不能收，不算翻轉。`;
    const hits = base.hits;
    last = { key, line, hits: hits.map((x) => MISSIONS.find((m) => m.id === x.id).text) };

    // 下面的詳細說明框
    if (!hits.length && !flipped) { flash.hidden = true; return; }
    const shown = hits.length ? hits
      : [{ id: null, text: key === 'q' ? `換成「${after.q.label}」。${after.q.where}` : insight(key, b, after) }];
    const kids = [];
    if (flipped) {
      kids.push(h('strong', {}, `結果翻轉了：${b.accept ? '可以收' : '還不能收'} → ${after.accept ? '可以收' : '還不能收'}`), h('br'));
    } else {
      kids.push(h('strong', {}, '試出來了'), h('br'));
    }
    shown.forEach((x, i) => {
      if (i) kids.push(h('br'));
      if (x.id) kids.push(`（${MISSIONS.find((m) => m.id === x.id).text}）`, h('br'));
      kids.push(x.text);
    });
    flash.hidden = false;
    flash.replaceChildren(...kids);
  }

  function overall(c) {
    const gotNames = joinNames(c.got);
    let why;
    const all = c.got.length > 1 ? '都' : '';
    if (c.verdict === 'ok') why = `有答案的${gotNames}${all}取回了，也標了出處。`;
    else if (c.verdict === 'none-honest') why = '手冊沒寫，它照規則明說查不到。';
    else if (c.verdict === 'nosrc') why = `有答案的${gotNames}${all}取回了，但沒有出處可以對。`;
    else if (c.verdict === 'partial-honest') why = `還缺${joinNames(c.missing)}，它照規則說查不到，答得不完整。`;
    else why = c.q.need.length
      ? `還缺${joinNames(c.missing)}，又沒有規則要它明說查不到。`
      : `取回的 ${c.k} 段都跟問題無關，又沒有規則要它明說查不到。`;
    return `整體：${SHORT[c.verdict]}：${why}`;
  }

  // 控制項正下方：這一項自己的狀態＋（剛動過的話）變化訊息＋整體結論
  function liveLine(p, key, own, c) {
    const kids = [h('span', {}, own)];
    if (last && last.key === key) {
      kids.push(h('span', { class: 'grl-now' }, last.line));
      last.hits.forEach((t) => kids.push(h('span', { class: 'grl-now' }, `試出來了：${t}（說明在下面的框）`)));
    }
    kids.push(h('span', { class: 'grl-all' }, overall(c)));
    p.replaceChildren(...kids);
  }

  function syncControls() {
    qPick.set(s.q);
    rulePick.set(s.rule ? 'on' : 'off');
    srcPick.set(s.src ? 'on' : 'off');
  }

  function answerParts(c) {
    const parts = [];
    c.got.forEach((n) => {
      parts.push(h('span', {}, (s.src ? `根據手冊【${SEGS[n].name}】，` : '') + SEGS[n].text));
    });
    if (!c.q.need.length) {
      parts.push(s.rule
        ? h('span', {}, '手冊中沒有提到這台能不能做冰滴咖啡。')
        : h('span', { class: 'grl-gap' }, `〔取回的 ${s.k} 段都跟冰滴咖啡無關，也沒有規則要它明說查不到：這裡寫出什麼都沒有依據，矇對的和編的看起來一樣〕`));
    }
    c.missing.forEach((n) => {
      parts.push(s.rule
        ? h('span', {}, `${SEGS[n].topic}的部分，手冊中沒有提到。`)
        : h('span', { class: 'grl-gap' }, `〔${SEGS[n].topic}的部分：手上沒有這一段，也沒有規則要它明說查不到，這裡寫出什麼都沒有依據〕`));
    });
    return parts;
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
      const atStart = s.q === 'cold' && s.k === 3;
      guessMsg.replaceChildren(
        h('strong', {}, s.retry ? '（看過答案之後的重答，不算數）'
          : s.guess === 'some' ? '猜對了：照樣交回 3 段。' : '其實會照樣交回 3 段。'),
        s.retry ? ` 答案是照樣交回 3 段；你這次選的是「${picked}」。` : '',
        ' 第 03 節：檢索是把段落依照跟問題像不像排好，取最前面幾段。再不相關，也總有 3 段排在最前面，只是都跟冰滴咖啡無關。'
        + '所以擋住編造要靠別的東西。',
        atStart
          ? '下面的工具現在就是這個情況（問冰滴咖啡、取回 3 段），換你自己調，看「能不能收」什麼時候會翻轉。'
          : '你已經調過下面的工具，畫面上的不是這個情況了；要對照，把問題換回「這台能不能做冰滴咖啡？」、取回幾段調回 3 段。',
      );
    } else {
      guessMsg.textContent = seen
        ? '你已經看過答案了，這次再選只是重來，不算猜對猜錯；選一個，下面會出現試算工具。'
        : '選一個答案，下面會出現試算工具。';
    }

    const c = calc(s);
    if (kInput.value !== String(s.k)) kInput.value = s.k;
    kOut.textContent = `：${s.k} 段`;
    kInput.setAttribute('aria-valuetext', `${s.k} 段`);
    kMinus.disabled = s.k <= 1;
    kPlus.disabled = s.k >= TOTAL;

    liveLine(qLive, 'q', c.q.where, c);
    liveLine(kLive, 'k', `取回 ${s.k} 段：有答案的 ${c.got.length} 段、跟問題無關的 ${c.irrelevant} 段`
      + (c.missing.length ? `；還缺${joinNames(c.missing)}。` : '。'), c);
    const gap = !c.q.need.length || c.missing.length;
    liveLine(ruleLive, 'rule', s.rule
      ? (gap ? '寫了：取回的段落裡沒有的，它會明說「手冊中沒有提到」。'
        : '寫了。這題有答案的段落都取回了，這條規則這次用不上。')
      : (gap ? '沒寫：取回的段落裡沒有的，沒有東西擋住它自己補一個答案。'
        : '沒寫。這題有答案的段落都取回了，少了這條規則這次不影響。'), c);
    liveLine(srcLive, 'src', !c.got.length
      ? (s.src ? '要標出處，但這次取回的段落裡沒有答案，回答沒有段落可以標；這一項這次不影響結論。'
        : '不用標。這次取回的段落裡沒有答案，本來就沒有段落可以標；這一項這次不影響結論。')
      : c.missing.length
        ? `${s.src ? `要標出處：拿到的${joinNames(c.got)}會標出來` : '不用標'}；但還缺${joinNames(c.missing)}，這一項這次不影響結論。`
        : s.src ? `回答會寫出每一句出自哪一段，你可以打開${joinNames(c.got)}對照。`
          : '回答不寫出處，你沒辦法打開那一段對照。', c);

    // 排名
    const rows = [];
    for (let i = 0; i < TOTAL; i += 1) {
      const n = c.q.need[i];
      const inK = i < s.k;
      const cls = `${inK ? 'is-in' : 'is-out'}${n ? ' is-hit' : ''}`;
      const label = n ? `${SEGS[n].name}・有答案` : '跟問題無關';
      rows.push(h('li', { class: cls, 'aria-label': `第 ${i + 1} 名，${label}，${inK ? '取回' : '沒取回'}` },
        h('b', {}, `第 ${i + 1} 名`), label));
    }
    chips.replaceChildren(...rows);

    ans.replaceChildren(...answerParts(c));

    const gotNames = joinNames(c.got);
    verdict.className = `grl-verdict${c.accept ? '' : c.verdict === 'unsupported' ? ' is-no' : ' is-wait'}`;
    if (c.verdict === 'ok') {
      verdict.replaceChildren(h('strong', {}, '✓ 可以收，先對一下出處'),
        `每一句都標了出自哪一段：打開${gotNames}對一下，看步驟是不是真的有寫、有沒有多出段落裡沒有的東西。`
        + (c.irrelevant ? `另外 ${c.irrelevant} 段跟問題無關，沒有幫上忙，只是讓 prompt 變長。` : ''));
    } else if (c.verdict === 'nosrc') {
      verdict.replaceChildren(h('strong', {}, '△ 先別收：內容齊了，但沒有出處'),
        '回答沒寫出自哪一段，你沒辦法打開那一段對照；語氣再篤定也不算數。要請它標出處。');
    } else if (c.verdict === 'partial-honest') {
      verdict.replaceChildren(h('strong', {}, '△ 先別收：它說查不到的部分，手冊其實有寫'),
        `答案分在 ${c.q.need.length} 段，只取回 ${s.k} 段，模型手上只有${gotNames}。它照規則說查不到，是老實，但答得不完整：要多取幾段。`);
    } else if (c.verdict === 'none-honest') {
      verdict.replaceChildren(h('strong', {}, '✓ 可以收：老實說手冊沒寫'),
        `取回的 ${s.k} 段都跟問題無關；擋住編造的是「手冊中沒有提到」那條規則，不是多取幾段。`);
    } else {
      verdict.replaceChildren(h('strong', {}, '✗ 不能收：有一部分沒有依據'),
        (c.q.need.length ? `缺了${joinNames(c.missing)}，` : `取回的 ${s.k} 段都跟問題無關，`)
        + '又沒有規則要它明說查不到。這時寫出來的東西，矇對的和編的看起來一樣（開場無 RAG 的 Q4 保固就是這樣），你分不出來。');
    }

    const doneN = MISSIONS.filter((m) => s.done[m.id]).length;
    msCount.textContent = `試出的情況：${doneN}／${MISSIONS.length}`;
    msList.replaceChildren(...MISSIONS.map((m) => {
      const dn = s.done[m.id];
      return h('li', { class: dn ? 'is-done' : '' },
        h('span', { class: 'grl-st' }, dn ? '✓ 做到了' : '○ 還沒'), m.text,
        dn ? h('p', {}, dn) : null);
    }));

    const miss = [];
    if (!s.rule) miss.push('查不到要明說');
    if (!s.src) miss.push('標出處');
    askMiss.textContent = miss.length ? `照目前的設定，這段交代少了：${miss.join('、')}。` : '按右邊的按鈕複製。';
    askQuote.textContent = askText();
  }

  syncControls();
  renderAll();
}
