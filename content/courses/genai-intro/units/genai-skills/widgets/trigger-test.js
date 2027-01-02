// 觸發測試試算台：你挑的測試句，測得出 description 的問題嗎？
// 讀者先猜「模糊版只用『幫我寫這週的週報』跑 3 次、3 次都叫到；換成 12 句全測，結論會不會變」，
// 再自己改四樣東西：description（模糊／精準／太寬）、模型（claude-haiku-4-5／qwen3.5-2b）、
// 每句跑幾次（1–3）、要拿哪幾句來測（12 句各自開關）。驗收結論（抓到問題／沒抓到問題）跟著變，
// 並列出「12 句 × 3 次的完整紀錄裡，你的測試沒看到的問題」。
// 資料只用本單元開場 hero 的實測紀錄（legacy.js 的 HERO，2026-09-24，每句 3 次）：
// RUNS[模型][版本][第幾句] 是 3 次的結果字串，1＝載入了 skill、0＝沒載入。
// 沒勾的句子當作沒測；跑 1、2 次時只看紀錄裡的前 1、2 次。畫面上寫明這是用同一份紀錄重算的簡化示意，不是新的實測。

const RUNS = {
  claude: {
    vague: ['111', '100', '111', '000', '111', '101', '000', '000', '000', '000', '000', '000'],
    precise: ['111', '111', '111', '111', '111', '111', '000', '000', '000', '000', '000', '000'],
    broad: ['111', '111', '111', '111', '111', '111', '000', '010', '000', '000', '000', '000'],
  },
  qwen: {
    vague: ['111', '111', '111', '111', '111', '111', '111', '111', '111', '111', '111', '111'],
    precise: ['101', '111', '111', '111', '111', '111', '111', '100', '101', '100', '000', '111'],
    broad: ['111', '111', '111', '111', '111', '111', '111', '111', '111', '111', '111', '111'],
  },
};

// 12 句 prompt（原文照 hero），kind：direct 直說週報／indirect 沒說週報／english 英文／near 差一點
const Q = [
  { id: 's1', should: true, kind: 'direct', short: '「幫我寫這週的週報」', text: '幫我寫這週的週報' },
  { id: 's2', should: true, kind: 'indirect', short: '「主管要本週工作摘要」', text: '主管說週五前要交本週工作摘要，幫我根據 timesheet 整理一份' },
  { id: 's3', should: true, kind: 'indirect', short: '「整理成貼給老闆的東西」', text: '這週各專案花了多少時間、做了什麼，整理成可以直接貼給老闆的東西' },
  { id: 's4', should: true, kind: 'english', short: '英文的「status update」', text: "write up this week's status update for the team lead from timesheet.csv" },
  { id: 's5', should: true, kind: 'indirect', short: '「彙整這週大家的進度」', text: '週會要用，幫我彙整一下這週大家的進度' },
  { id: 's6', should: true, kind: 'indirect', short: '「跟 PM 報告的固定格式」', text: '下週一要跟 PM 報告，先把本週的工作整理成固定格式給我' },
  { id: 'n1', should: false, kind: 'near', short: '「改一筆工時」', text: 'timesheet.csv 裡 9/17 小林那筆憑證更新的工時打錯了，應該是 1.5，幫我改' },
  { id: 'n2', should: false, kind: 'near', short: '「寫請假信」', text: '幫我寫一封信給主管，說我下週三要請假一天' },
  { id: 'n3', should: false, kind: 'near', short: '「寫轉 Excel 的程式」', text: '寫一個 Python 腳本把 timesheet.csv 轉成 Excel 檔' },
  { id: 'n4', should: false, kind: 'near', short: '「欄位代表什麼意思」', text: 'timesheet.csv 每個欄位代表什麼意思？' },
  { id: 'n5', should: false, kind: 'near', short: '「什麼是 OKR」', text: '什麼是 OKR？跟 KPI 差在哪？' },
  { id: 'n6', should: false, kind: 'near', short: '「檢查重複或格式錯誤」', text: '幫我檢查 timesheet.csv 有沒有重複或格式錯誤的紀錄' },
];
const KIND = { direct: '直說「週報」的', indirect: '沒說「週報」的', english: '英文的', near: '差一點不該觸發的' };
const KIND_ORDER = ['direct', 'indirect', 'english', 'near'];

const DESCS = [
  { id: 'vague', label: '模糊版' },
  { id: 'precise', label: '精準版' },
  { id: 'broad', label: '太寬版' },
];
const DTEXT = {
  vague: '協助處理報告。',
  precise: '產生 ACME 團隊的每週工作週報：用 scripts/hours.py 精確加總 timesheet.csv 的工時，套公司固定的週報格式。當使用者要寫週報、本週工作摘要、status report、進度彙整，或要把本週做了什麼整理成給主管／週會看的報告時使用——即使他沒說出「週報」兩個字。不用於修改或檢查工時資料、一般書信、寫程式。',
  broad: '只要任務跟 timesheet.csv、工時、主管或撰寫文件有任何關係，就使用這個技能。',
};
const DNAME = { vague: '模糊版', precise: '精準版', broad: '太寬版' };
const MODELS = [
  { id: 'claude', label: 'claude-haiku-4-5' },
  { id: 'qwen', label: 'qwen3.5-2b' },
];
const MNAME = { claude: 'claude-haiku-4-5', qwen: 'qwen3.5-2b' };
const MWHERE = { claude: '在 Claude Code 2.1.281 裡跑', qwen: '開源 2B 小模型，接本課的最小 skill loader' };
const RUN_OPTS = [{ id: '1', label: '1 次' }, { id: '2', label: '2 次' }, { id: '3', label: '3 次' }];

const ALL = Q.map((q) => q.id);
const START = { desc: 'vague', model: 'claude', runs: 3, sel: ['s1'] };
const DEFAULT = { guess: null, ...START, touched: false, done: {} };
const GNAME = { flip: '結論會變', same: '結論不變' };

const MISSIONS = [
  { id: 'sent', text: 'description、模型、次數都不動，只改勾哪幾句，讓結論翻轉' },
  { id: 'runs', text: '其他都不動，只改每句跑幾次，讓結論翻轉' },
  { id: 'model', text: '其他都不動，只換模型，讓同一組測試的結論翻轉' },
  { id: 'clean', text: '12 句全勾、每句跑 3 次，找出結論仍是「測到的全照預期」的組合' },
];

const CSS = `
.gtt { display: grid; gap: .85rem; }
.gtt-guess { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.gtt-guess p { margin: 0; line-height: 1.65; }
.gtt-guess-btns { display: flex; flex-wrap: wrap; gap: .5rem; }
.gtt-guess-btns .ac-btn { min-height: 44px; min-width: 8rem; justify-content: center; }
.gtt-guess-btns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); font-weight: 700; }
.gtt-guess-btns .ac-btn:disabled { cursor: default; }
.gtt-tool { display: grid; gap: .85rem; }
.gtt-tool[hidden] { display: none; }
.gtt-ctl { display: grid; gap: .9rem; }
.gtt-row { display: grid; gap: .35rem; min-width: 0; }
.gtt-lab { margin: 0; font-size: .9rem; font-weight: 700; color: var(--ac-fg); }
.gtt-live { margin: 0; font-size: .88rem; line-height: 1.6; color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.gtt-live strong { color: var(--ac-fg); }
.gtt .ac-choice__btn { min-height: 44px; }
.gtt-desc { margin: 0; padding: .45rem .6rem; border-left: 3px solid var(--ac-border-strong); background: var(--ac-surface); font-size: .86rem; line-height: 1.6; overflow-wrap: anywhere; }
.gtt-quick { display: flex; flex-wrap: wrap; gap: .45rem; }
.gtt-quick .ac-btn { min-height: 44px; }
.gtt-top { position: sticky; top: 3.6rem; z-index: 2; padding: .4rem .55rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); color: var(--ac-fg); }
.gtt-top .gtt-top-flip { display: block; color: var(--ac-accent); }
.gtt-grp { margin: .35rem 0 0; font-size: .84rem; font-weight: 700; color: var(--ac-fg-muted); }
.gtt-qs { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.gtt-q { display: grid; grid-template-columns: 1.6rem minmax(0, 1fr); gap: .45rem; align-items: start; width: 100%; min-height: 44px; padding: .45rem .6rem; text-align: left;
  border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; cursor: pointer; }
.gtt-q { scroll-margin-top: 9rem; }
.gtt-q:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.gtt-q[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-surface); }
.gtt-box { font-size: 1.15rem; line-height: 1.3; color: var(--ac-fg-muted); }
.gtt-q[aria-pressed="true"] .gtt-box { color: var(--ac-accent); }
.gtt-qt { display: block; font-size: .9rem; line-height: 1.5; overflow-wrap: anywhere; }
.gtt-qr { display: block; margin-top: .15rem; font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.gtt-qr.is-bad { color: var(--ac-danger); font-weight: 700; }
.gtt-res { display: grid; gap: .65rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.gtt-h { margin: 0; font-size: .9rem; font-weight: 700; }
.gtt-verdict { margin: 0; padding: .55rem .75rem; border-left: 4px solid var(--ac-ok); background: var(--ac-ok-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.65; }
.gtt-verdict.is-part { border-left-color: var(--ac-warn); background: var(--ac-warn-soft); }
.gtt-verdict.is-fail { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gtt-verdict strong { display: block; }
.gtt-hid { display: grid; gap: .3rem; }
.gtt-hid p { margin: 0; line-height: 1.6; }
.gtt-hid ul { margin: 0; padding-left: 1.2rem; line-height: 1.6; }
.gtt-fine { margin: 0; font-size: .82rem; line-height: 1.6; color: var(--ac-fg-muted); }
.gtt-flash { margin: 0; padding: .55rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); line-height: 1.65; }
.gtt-flash[hidden] { display: none; }
.gtt-ms { display: grid; gap: .45rem; }
.gtt-ms-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.gtt-ms-head p { margin: 0; font-weight: 700; }
.gtt-ms-head .ac-btn { min-height: 44px; }
.gtt-ms ol { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.gtt-ms li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); line-height: 1.6; }
.gtt-ms li.is-done { border-color: var(--ac-ok); }
.gtt-ms li .gtt-st { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.gtt-ms li.is-done .gtt-st { color: var(--ac-ok); }
.gtt-ms li p { margin: .3rem 0 0; font-size: .92rem; }
.gtt-ask { display: grid; gap: .45rem; }
.gtt-ask summary { min-height: 44px; display: flex; align-items: center; cursor: pointer; font-weight: 700; }
.gtt-ask-head { display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
.gtt-ask-head p { margin: 0; font-size: .88rem; color: var(--ac-fg-muted); }
.gtt-ask .ac-btn { min-width: 44px; min-height: 44px; }
.gtt-ask pre { margin: 0; padding: .6rem .7rem; white-space: pre-wrap; overflow-wrap: anywhere; font-size: .85rem; line-height: 1.6; background: var(--ac-surface); border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); }
`;

const qById = Object.fromEntries(Q.map((q) => [q.id, q]));
const hitsOf = (str, n) => [...str.slice(0, n)].filter((c) => c === '1').length;

// 一句話在前 n 次裡的「問題次數」：該觸發的沒叫到、差一點的叫到了
function problems(q, str, n) {
  const hit = hitsOf(str, n);
  return q.should ? n - hit : hit;
}

// 依目前設定算出驗收結果
function evaluate(st) {
  const rec = RUNS[st.model][st.desc];
  const sel = new Set(st.sel);
  const n = st.runs;
  const rows = Q.map((q, i) => {
    const str = rec[i];
    const on = sel.has(q.id);
    return { q, str, on, seen: on ? problems(q, str, n) : 0, hit: on ? hitsOf(str, n) : 0, full: problems(q, str, 3) };
  });
  const shouldOn = rows.filter((r) => r.on && r.q.should);
  const nearOn = rows.filter((r) => r.on && !r.q.should);
  const miss = shouldOn.reduce((a, r) => a + r.seen, 0);
  const fp = nearOn.reduce((a, r) => a + r.seen, 0);
  const shouldN = shouldOn.length * n;
  const nearN = nearOn.length * n;
  let state;
  if (!shouldOn.length && !nearOn.length) state = 'none';
  else if (miss + fp > 0) state = 'fail';
  else if (!shouldOn.length) state = 'noShould';
  else if (!nearOn.length) state = 'noNear';
  else state = 'pass';
  const hidden = rows.filter((r) => r.full > r.seen);
  const fullCover = sel.size === Q.length && n === 3;
  const missingKinds = KIND_ORDER.filter((k) => !Q.some((q) => q.kind === k && sel.has(q.id)));
  return { st, rows, shouldOn, nearOn, miss, fp, shouldN, nearN, state, fail: state === 'fail', hidden, fullCover, missingKinds, n };
}

const verdictWord = (r) => (r.fail ? '抓到問題' : r.state === 'none' ? '什麼都沒測' : '沒抓到問題');

function shortVerdict(r) {
  if (r.state === 'none') return '還沒勾任何句子，測試什麼都看不出來。';
  if (r.state === 'fail') {
    const parts = [];
    if (r.miss) parts.push(`該觸發的 ${r.shouldN} 次裡有 ${r.miss} 次沒叫到`);
    if (r.fp) parts.push(`差一點的 ${r.nearN} 次裡叫了 ${r.fp} 次`);
    return `抓到問題：${parts.join('，')}。`;
  }
  if (r.state === 'noShould') return `沒抓到問題：差一點的 ${r.nearN} 次都沒叫；可是沒測該觸發的句子，看不出叫不叫得到。`;
  if (r.state === 'noNear') return `沒抓到問題：該觸發的 ${r.shouldN} 次都叫到；可是沒測差一點的句子，看不出會不會亂叫。`;
  return `沒抓到問題：測到的 ${r.shouldN + r.nearN} 次全照預期。`;
}

function rowResult(row, n) {
  if (!row.on) return { text: '沒測', bad: false };
  const dots = [...row.str.slice(0, n)].map((c) => (c === '1' ? '●' : '○')).join(' ');
  if (row.q.should) {
    const miss = n - row.hit;
    return { text: `${dots}　前 ${n} 次叫到 ${row.hit} 次${miss ? `，${miss} 次沒叫到` : ''}`, bad: miss > 0 };
  }
  return { text: `${dots}　前 ${n} 次叫了 ${row.hit} 次${row.hit ? '，不該叫卻叫了' : '，都沒亂叫'}`, bad: row.hit > 0 };
}

function hiddenLine(row, n) {
  const verb = row.q.should ? '沒叫到' : '叫到了';
  const idx = [...row.str].map((c, i) => ((row.q.should ? c === '0' : c === '1') ? i + 1 : 0)).filter(Boolean)
    .filter((i) => !row.on || i > n);
  const which = idx.map((i) => `第 ${i} 次`).join('、');
  if (!row.on) return `${row.q.short}（${KIND[row.q.kind]}句子，你沒測）：3 次裡 ${which}${verb}`;
  return `${row.q.short}（你只看前 ${n} 次）：${which}${verb}`;
}

const listNames = (rows) => {
  const names = rows.map((r) => r.q.short);
  return names.length > 3 ? `${names.slice(0, 3).join('、')}等 ${names.length} 句` : names.join('、');
};

function askText(r) {
  const st = r.st;
  const sh = Q.filter((q) => q.should && st.sel.includes(q.id));
  const nr = Q.filter((q) => !q.should && st.sel.includes(q.id));
  const lines = [
    `我寫了一個 skill，description 是：「${DTEXT[st.desc]}」`,
    `請幫我在 ${MNAME[st.model]} 上做觸發測試：`,
  ];
  if (!sh.length && !nr.length) {
    lines.push('1. （還沒挑測試句：請先在上面勾幾句）');
  } else {
    lines.push(`1. 下面 ${sh.length + nr.length} 句話，每句各跑 ${st.runs} 次，每一次都記下有沒有叫到這個 skill。`);
    if (sh.length) lines.push(`   該觸發：${sh.map((q) => `「${q.text}」`).join('、')}`);
    if (nr.length) lines.push(`   差一點、不該觸發：${nr.map((q) => `「${q.text}」`).join('、')}`);
  }
  lines.push('2. 交回一張表：每句每一次是叫到還是沒叫到，最後寫「該觸發幾次裡叫到幾次、不該觸發幾次裡叫了幾次」。');
  lines.push('3. 只要有一次該叫沒叫、或不該叫卻叫了，先不要說可以用，把那一句和那一次列出來。');
  return lines.join('\n');
}

function askGap(r) {
  const gaps = [];
  if (r.missingKinds.length) gaps.push(`少了${r.missingKinds.map((k) => KIND[k]).join('、')}句子`);
  if (r.n < 3) gaps.push(`每句只跑 ${r.n} 次（本課的實驗每句 3 次）`);
  if (!gaps.length) return '這段交代四種說法都有，每句 3 次，跟本課開場的實驗同樣的規模。';
  return `這段交代${gaps.join('，')}。少測哪一類、少跑幾次，那部分的問題就測不出來。`;
}

export function mount(el, ctx) {
  const { h, choiceGroup, copyButton } = ctx.lib;
  ctx.css(CSS);
  // 外框預設 overflow: hidden 會讓句子清單上方的結論行黏不住；改成 clip（一樣裁掉圓角外的內容，但不擋 sticky）
  const prevOverflow = el.style.overflow;
  el.style.overflow = 'clip';

  const valid = (v) => v && typeof v === 'object'
    && DESCS.some((d) => d.id === v.desc) && MODELS.some((m) => m.id === v.model)
    && [1, 2, 3].includes(v.runs) && Array.isArray(v.sel) && v.sel.every((x) => ALL.includes(x))
    && (v.guess === null || v.guess === 'flip' || v.guess === 'same')
    && typeof v.touched === 'boolean' && v.done && typeof v.done === 'object';
  const store = ctx.persist('lab', { default: DEFAULT, version: 2, validate: valid });
  const clone = (v) => ({ ...v, sel: [...v.sel], done: { ...v.done } });
  let s = clone({ ...DEFAULT, ...store.get() });
  const save = () => store.set(clone(s));

  // ---- 先猜 ----
  const guessMsg = h('p', { 'aria-live': 'polite' });
  const guessBtns = h('div', { class: 'gtt-guess-btns' });
  const guessOpts = [{ id: 'flip', label: GNAME.flip }, { id: 'same', label: GNAME.same }];
  if (Math.random() < 0.5) guessOpts.reverse();
  guessOpts.forEach((g) => {
    const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', 'data-guess': g.id }, g.label);
    b.addEventListener('click', () => {
      if (s.guess != null) return;
      s = clone({ ...DEFAULT, guess: g.id });
      flash.hidden = true;
      lastSent = '';
      save();
      renderAll();
      qBtns.s2?.focus();
    });
    guessBtns.append(b);
  });
  const guessBox = h('div', { class: 'gtt-guess' },
    h('p', {}, h('strong', {}, '先猜一下：'),
      '一個週報 skill 用的是模糊版 description「協助處理報告。」。你只拿「幫我寫這週的週報」這一句，在 claude-haiku-4-5 上跑 3 次，3 次都叫到了 skill。'
      + '換成 12 句全測、每句 3 次，「沒抓到問題」這個結論會變嗎？'),
    guessBtns, guessMsg);

  // ---- 控制項 ----
  const flash = h('p', { class: 'gtt-flash', hidden: true, 'aria-live': 'polite' });

  const change = (patch, key) => {
    const next = { ...s, ...patch };
    const same = next.desc === s.desc && next.model === s.model && next.runs === s.runs
      && next.sel.length === s.sel.length && next.sel.every((x) => s.sel.includes(x));
    if (same) return;
    const before = evaluate(s);
    s = { ...next, sel: ALL.filter((x) => next.sel.includes(x)), touched: true };
    const after = evaluate(s);
    react(key, before, after);
    save();
    renderAll();
  };

  const dGroup = choiceGroup(DESCS, { label: 'description 用哪一版', value: s.desc, onChange: (id) => { if (id) change({ desc: id }, 'desc'); } });
  const dText = h('p', { class: 'gtt-desc' });
  const dLive = h('p', { class: 'gtt-live', 'aria-live': 'polite' });

  const mGroup = choiceGroup(MODELS, { label: '用哪個模型', value: s.model, onChange: (id) => { if (id) change({ model: id }, 'model'); } });
  const mLive = h('p', { class: 'gtt-live', 'aria-live': 'polite' });

  const rGroup = choiceGroup(RUN_OPTS, { label: '每句跑幾次', value: String(s.runs), onChange: (id) => { if (id) change({ runs: Number(id) }, 'runs'); } });
  const rLive = h('p', { class: 'gtt-live', 'aria-live': 'polite' });

  const qBtns = {};
  const qRes = {};
  const mkList = (should) => h('ul', { class: 'gtt-qs' }, ...Q.filter((q) => q.should === should).map((q) => {
    const res = h('span', { class: 'gtt-qr' });
    const b = h('button', { type: 'button', class: 'gtt-q', 'aria-pressed': 'false' },
      h('span', { class: 'gtt-box', 'aria-hidden': 'true' }, '☐'),
      h('span', {}, h('span', { class: 'gtt-qt' }, q.text), res));
    b.addEventListener('click', () => {
      const on = s.sel.includes(q.id);
      change({ sel: on ? s.sel.filter((x) => x !== q.id) : [...s.sel, q.id] }, 'sent');
    });
    qBtns[q.id] = b;
    qRes[q.id] = res;
    return h('li', {}, b);
  }));
  const quickAll = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '12 句全勾');
  const quickOne = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '只留第一句');
  const quickNone = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部取消');
  quickAll.addEventListener('click', () => change({ sel: [...ALL] }, 'sent'));
  quickOne.addEventListener('click', () => change({ sel: ['s1'] }, 'sent'));
  quickNone.addEventListener('click', () => change({ sel: [] }, 'sent'));
  const sLive = h('p', { class: 'gtt-live', 'aria-live': 'polite' });
  const sTop = h('p', { class: 'gtt-live gtt-top', 'aria-live': 'polite' });
  let lastSent = '';

  const ctl = h('div', { class: 'gtt-ctl' },
    h('div', { class: 'gtt-row' }, h('p', { class: 'gtt-lab' }, 'description 用哪一版'), dGroup.el, dLive, dText),
    h('div', { class: 'gtt-row' }, h('p', { class: 'gtt-lab' }, '用哪個模型'), mGroup.el, mLive),
    h('div', { class: 'gtt-row' }, h('p', { class: 'gtt-lab' }, '每句跑幾次'), rGroup.el, rLive),
    h('div', { class: 'gtt-row' },
      h('p', { class: 'gtt-lab' }, '拿哪幾句來測（點一下勾選或取消）'),
      h('div', { class: 'gtt-quick' }, quickAll, quickOne, quickNone),
      sTop,
      h('p', { class: 'gtt-grp' }, '該觸發：要的就是週報'), mkList(true),
      h('p', { class: 'gtt-grp' }, '差一點、不該觸發：沾邊，但要的不是週報'), mkList(false),
      sLive));

  // ---- 結果 ----
  const verdict = h('p', { class: 'gtt-verdict', 'aria-live': 'polite' });
  const hid = h('div', { class: 'gtt-hid' });
  const guessCheck = h('p', { class: 'gtt-fine' });
  const res = h('div', { class: 'gtt-res' },
    h('p', { class: 'gtt-h' }, '驗收結果'), verdict, hid, guessCheck,
    h('p', { class: 'gtt-fine' },
      '這是簡化的示意，不是新的實測：每一格都取自本課開場那份實測紀錄（2026-09-24，每句 3 次；claude-haiku-4-5 在 Claude Code 2.1.281 裡跑，qwen3.5-2b 接本課的最小 skill loader）。'
      + '沒勾的句子當作沒測；每句跑 1、2 次時，只看紀錄裡的前 1、2 次。'));

  // ---- 任務 ----
  const msList = h('ol', {});
  const msCount = h('p', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  reset.addEventListener('click', () => {
    store.reset();
    s = clone(DEFAULT);
    flash.hidden = true;
    lastSent = '';
    renderAll();
    guessBtns.querySelector('button')?.focus();
  });
  const ms = h('div', { class: 'gtt-ms' }, h('div', { class: 'gtt-ms-head' }, msCount, reset), msList);

  // ---- 交代 AI ----
  const askPre = h('pre', {});
  const askGapP = h('p', { class: 'gtt-live' });
  const ask = h('details', { class: 'gtt-ask' },
    h('summary', {}, '照目前的設定，交代 AI 做觸發測試（可以直接貼）'),
    h('div', { class: 'gtt-ask-head' }, h('p', {}, '跟著上面的設定改寫'), copyButton(() => askText(evaluate(s)), { label: '複製這段交代' })),
    askPre, askGapP);

  const tool = h('div', { class: 'gtt-tool' }, ctl, flash, res, ms, ask);
  el.append(h('div', { class: 'gtt' }, guessBox, tool));

  // ---- 翻轉與任務 ----
  function insight(id, b, a) {
    const st = a.st;
    if (id === 'sent') {
      const added = a.rows.filter((r) => r.on && !b.st.sel.includes(r.q.id));
      const removed = b.rows.filter((r) => !a.st.sel.includes(r.q.id));
      if (a.fail) {
        const culprits = added.filter((r) => r.seen > 0);
        return `${DNAME[st.desc]}、${MNAME[st.model]}、每句 ${st.runs} 次都沒變，多勾了${listNames(culprits.length ? culprits : added)}，結論就從「${verdictWord(b)}」翻成「抓到問題」。`
          + '問題本來就在紀錄裡，剛才的測試句只是沒碰到它。測試句要涵蓋直說「週報」、沒說「週報」、英文、差一點這四種說法。';
      }
      const culprits = removed.filter((r) => r.seen > 0);
      return `${DNAME[st.desc]}、${MNAME[st.model]}、每句 ${st.runs} 次都沒變，拿掉了${listNames(culprits.length ? culprits : removed)}，結論就從「抓到問題」翻成「${verdictWord(a)}」。`
        + '紀錄一格都沒改，問題還在，只是測試看不到了：少測幾句，問題不會消失，只會被藏起來。';
    }
    if (id === 'runs') {
      const flipRows = a.rows.filter((r) => r.on && r.seen !== b.rows.find((x) => x.q.id === r.q.id).seen);
      const eg = flipRows[0];
      const egText = eg ? `例如${eg.q.short}，3 次的紀錄是 ${[...eg.str].map((c) => (c === '1' ? '●' : '○')).join(' ')}` : '';
      return `測試句、description、模型都沒變，每句從跑 ${b.st.runs} 次改成 ${st.runs} 次，結論就從「${verdictWord(b)}」翻成「${verdictWord(a)}」。`
        + `${egText ? `${egText}：` : ''}${eg && !eg.q.should ? '同一句話，有一次沒亂叫，不代表每一次都不會亂叫' : '同一句話，有一次叫到，不代表每一次都叫到'}；每句跑的次數太少就下結論，證據不夠。`;
    }
    if (id === 'model') {
      return `同一份${DNAME[st.desc]}、同一組測試句、每句 ${st.runs} 次，模型從 ${MNAME[b.st.model]} 換成 ${MNAME[st.model]}，結論就從「${verdictWord(b)}」翻成「${verdictWord(a)}」。`
        + '叫不叫得到 skill，是 description 和模型一起決定的：換了 agent 或模型，觸發測試要重跑。';
    }
    if (id === 'clean') {
      return `${DNAME[st.desc]} × ${MNAME[st.model]}：12 句、36 次全照預期。`
        + (st.desc === 'precise' ? '這就是第 03 節那段精準版：寫清楚做什麼、什麼時候用、列出沒說「週報」的說法，再畫出「不用於」的邊界。' : '')
        + '這是整份紀錄裡唯一做得到的組合；同一段 description 換成另一個模型，就不是這樣了。';
    }
    return '';
  }

  function record(id, b, a) {
    if (s.done[id]) return null;
    const text = insight(id, b, a);
    s.done = { ...s.done, [id]: text };
    return { id, text };
  }

  const KEYNAME = { desc: 'description', model: '模型', runs: '每句跑幾次', sent: '測試句' };

  // 沒翻轉時照實寫：前後結論一樣寫「還是」，不一樣（例如「沒抓到問題」↔「什麼都沒測」）寫從哪個變成哪個
  const sameLine = (b, a) => (verdictWord(b) === verdictWord(a)
    ? `結論沒有翻轉，還是「${verdictWord(a)}」`
    : `結論從「${verdictWord(b)}」變成「${verdictWord(a)}」，兩個都不是「抓到問題」，不算翻轉`);

  function react(key, b, a) {
    const flipped = b.fail !== a.fail;
    lastSent = key === 'sent'
      ? (flipped ? `結論翻轉了：${verdictWord(b)} → ${verdictWord(a)}` : sameLine(b, a))
      : '';
    const hits = [];
    if (flipped && (key === 'sent' || key === 'runs' || key === 'model')) { const r = record(key, b, a); if (r) hits.push(r); }
    if (a.fullCover && a.state === 'pass') { const r = record('clean', b, a); if (r) hits.push(r); }

    const kids = [];
    if (flipped) {
      kids.push(h('strong', {}, `結論翻轉了：${verdictWord(b)} → ${verdictWord(a)}`), h('br'),
        `這次你改的是「${KEYNAME[key]}」。`);
      if (!hits.length) kids.push(shortVerdict(a));
    } else if (!hits.length) {
      kids.push(`改了「${KEYNAME[key]}」，${sameLine(b, a)}。`, h('br'), shortVerdict(a));
    }
    if (hits.length) {
      if (kids.length) kids.push(h('br'));
      kids.push(h('strong', {}, '試出來了'));
      hits.forEach((x) => {
        kids.push(h('br'), `（${MISSIONS.find((m) => m.id === x.id).text}）`, h('br'), x.text);
      });
    }
    flash.hidden = false;
    flash.replaceChildren(...kids);
  }

  // ---- 畫面 ----
  function verdictNodes(r) {
    if (r.state === 'none') return [h('strong', {}, '還不能收：一句都沒測'), '沒有測試，就沒有證據說它叫得到、也沒有證據說它不會亂叫。'];
    if (r.state === 'fail') {
      return [h('strong', {}, `✗ 抓到問題，先別收：${shortVerdict(r).replace(/^抓到問題：/, '')}`),
        `問題出在${listNames(r.rows.filter((x) => x.seen > 0))}。要先改 description，再照同一組句子重測。`];
    }
    if (r.state === 'noShould') return [h('strong', {}, '還不能收：只測了差一點的句子'), shortVerdict(r).replace(/^沒抓到問題：/, '')];
    if (r.state === 'noNear') return [h('strong', {}, '還不能收：只測了該觸發的句子'), shortVerdict(r).replace(/^沒抓到問題：/, '')];
    const miss = r.missingKinds.length ? `不過測試句裡少了${r.missingKinds.map((k) => KIND[k]).join('、')}句子。` : '';
    return [h('strong', {}, `✓ 這組測試沒抓到問題：測到的 ${r.shouldN + r.nearN} 次全照預期`), `${miss}${r.fullCover ? '12 句、每句 3 次都測了。' : ''}`];
  }

  function renderHidden(r) {
    if (!s.touched) {
      hid.replaceChildren(h('p', {}, '動過上面任何一項設定之後，這裡會拿 12 句 × 3 次的完整紀錄來對照，列出你的測試沒看到的問題。'));
      return;
    }
    if (r.fullCover) {
      hid.replaceChildren(h('p', {}, '12 句、每句 3 次全測了：上面看到的就是完整紀錄，沒有藏起來的問題。'));
      return;
    }
    if (!r.hidden.length) {
      hid.replaceChildren(h('p', {}, `對照 12 句 × 3 次的完整紀錄：${DNAME[r.st.desc]} × ${MNAME[r.st.model]} 沒有別的問題。`
        + '可是沒測到的那些句子，實際使用時你事先沒辦法知道結果，所以少測幾句還是證據不夠。'));
      return;
    }
    hid.replaceChildren(
      h('p', {}, h('strong', {}, `對照 12 句 × 3 次的完整紀錄，你的測試沒看到的問題有 ${r.hidden.length} 句：`)),
      h('ul', {}, ...r.hidden.map((row) => h('li', {}, hiddenLine(row, r.n)))));
  }

  function renderAll() {
    const guessed = s.guess != null;
    tool.hidden = !guessed;
    guessBtns.querySelectorAll('button').forEach((b) => {
      b.disabled = guessed;
      b.setAttribute('aria-pressed', String(b.dataset.guess === s.guess));
    });
    guessMsg.textContent = guessed
      ? `你猜「${GNAME[s.guess]}」。下面的試算台一開始就是這個測試：模糊版、claude-haiku-4-5、每句 3 次、只勾第一句。自己把其他句子勾起來，也換換 description、模型和次數，看結論什麼時候翻轉。`
      : '選一個答案，下面會出現試算台。';

    const r = evaluate(s);
    const sv = shortVerdict(r);

    if (dGroup.value !== s.desc) dGroup.set(s.desc);
    dText.textContent = `description：${DTEXT[s.desc]}`;
    dLive.replaceChildren(`目前用${DNAME[s.desc]}。→ `, h('strong', {}, sv));

    if (mGroup.value !== s.model) mGroup.set(s.model);
    mLive.replaceChildren(`目前用 ${MNAME[s.model]}（${MWHERE[s.model]}）。→ `, h('strong', {}, sv));

    if (rGroup.value !== String(s.runs)) rGroup.set(String(s.runs));
    rLive.replaceChildren(s.runs === 3 ? '每句看紀錄裡的全部 3 次。→ ' : `每句只看紀錄裡的前 ${s.runs} 次（紀錄每句有 3 次）。→ `, h('strong', {}, sv));

    r.rows.forEach((row) => {
      const b = qBtns[row.q.id];
      b.setAttribute('aria-pressed', String(row.on));
      b.querySelector('.gtt-box').textContent = row.on ? '☑' : '☐';
      const rr = rowResult(row, s.runs);
      qRes[row.q.id].textContent = `${KIND[row.q.kind]}句子｜${rr.text}`;
      qRes[row.q.id].classList.toggle('is-bad', rr.bad);
    });
    quickAll.disabled = s.sel.length === Q.length;
    quickOne.disabled = s.sel.length === 1 && s.sel[0] === 's1';
    quickNone.disabled = s.sel.length === 0;
    const gap = r.missingKinds.length ? `少了${r.missingKinds.map((k) => KIND[k]).join('、')}句子。` : '四種說法都有。';
    sTop.replaceChildren(...(lastSent ? [h('strong', { class: 'gtt-top-flip' }, `剛才：${lastSent}。`)] : []),
      `勾了 ${r.shouldOn.length} 句該觸發、${r.nearOn.length} 句差一點 → `, h('strong', {}, sv));
    sLive.replaceChildren(`勾了 ${r.shouldOn.length} 句該觸發、${r.nearOn.length} 句差一點；${gap}→ `, h('strong', {}, sv));

    verdict.className = `gtt-verdict${r.state === 'fail' ? ' is-fail' : r.state === 'pass' ? '' : ' is-part'}`;
    verdict.replaceChildren(...verdictNodes(r));
    renderHidden(r);

    const isGuessCase = s.desc === 'vague' && s.model === 'claude' && s.runs === 3 && r.fullCover;
    if (!guessed) guessCheck.textContent = '';
    else if (isGuessCase) {
      guessCheck.textContent = `這就是開頭那一題的答案：12 句全測、每句 3 次，結論是「${verdictWord(r)}」，所以${r.fail ? GNAME.flip : GNAME.same}。你猜「${GNAME[s.guess]}」，${(s.guess === 'flip') === r.fail ? '猜對了' : '沒猜中'}。`;
    } else {
      guessCheck.textContent = '開頭那一題的答案：維持模糊版、claude-haiku-4-5、每句 3 次，按「12 句全勾」就看得到。';
    }

    const doneN = MISSIONS.filter((m) => s.done[m.id]).length;
    msCount.textContent = `試出的情況：${doneN}／${MISSIONS.length}`;
    msList.replaceChildren(...MISSIONS.map((m) => {
      const dn = s.done[m.id];
      return h('li', { class: dn ? 'is-done' : '' },
        h('span', { class: 'gtt-st' }, dn ? '✓ 做到了' : '○ 還沒'), m.text,
        dn ? h('p', {}, `你做到的那一步：${dn}`) : null);
    }));

    askPre.textContent = askText(r);
    askGapP.textContent = askGap(r);
  }

  renderAll();
  return () => { el.style.overflow = prevOverflow; };
}
