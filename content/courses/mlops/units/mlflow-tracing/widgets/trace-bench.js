// 第 10 節：驗收台。三件交件，每件有幾份假設的交件版本（合格的是甲）。
// 讀者調「拿什麼驗」（問哪一題、評哪幾題、看回答還是打開 span 樹），畫面即時算出每一份版本看起來長什麼樣，
// 以及哪些不合格的版本看起來跟甲一模一樣、照這樣驗會被收下。
// 沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/mlflow-tracing/mlflow-tracing_ext.py）末節三個挑戰：
//   1. 加一個標成 TOOL 的查訂單步驟　2. 寫「回答要根據檢索到的文件」的 scorer　3. 加一行 autolog 換成真模型
// 依據（簡化的示意，不是實測；這次沒有新的實跑紀錄）：
//   - 第 1 件：一步＝一次檢索／模型呼叫／工具呼叫（第 01 節）；span_type 打錯字不報錯、UI 畫不出來、統計分不到組，
//     RETRIEVER 會被畫成「找到哪幾份文件」的清單（第 03 節）。四份版本、訂單編號與狀態是假設的；
//     退貨、運費兩題的回答照第 08 節 v1 的實測原文。
//   - 第 2 件：v1／v2 三題的回答照第 08 節實測表；分期那題知識庫沒有文件（第 05、08 節）。
//     三條規則是假設的，每格通過與否是把規則直接套在那句回答上。
//   - 第 3 件：autolog 之後每次呼叫自動變成 CHAT_MODEL、記模型名與 token 用量、跟自己標的步驟接成同一棵樹；
//     真模型的回答每次不一定相同（第 09 節）。三份版本是假設的。
// 改內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const CSS = `
.tb { display: grid; gap: .8rem; line-height: 1.6; }
.tb p { margin: 0; }
.tb [hidden] { display: none !important; }
.tb-fine { font-size: .86rem; color: var(--ac-fg-muted); }
.tb-box { display: grid; gap: .55rem; padding: .7rem .8rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.tb-h { font-weight: 700; }
.tb-ctl { display: grid; gap: .3rem; }
.tb-ctl-l { font-size: .92rem; font-weight: 600; }
.tb-sel { min-height: 44px; width: 100%; max-width: 100%; padding: .35rem .5rem; font: inherit; color: var(--ac-fg); background: var(--ac-surface); border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); }
.tb-sel:focus-visible, .tb-chk input:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.tb-chks { display: grid; gap: .3rem; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); }
.tb-chk { display: flex; align-items: center; gap: .55rem; min-height: 44px; padding: .25rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); cursor: pointer; }
.tb-chk input { width: 1.2rem; height: 1.2rem; flex: none; accent-color: var(--ac-accent); }
.tb-chk span { overflow-wrap: anywhere; }
.tb-line { font-size: .9rem; padding: .3rem .55rem; border-left: 3px solid var(--ac-accent); background: var(--ac-surface); border-radius: var(--ac-radius-sm); }
.tb-line.is-ok { border-left-color: var(--ac-ok); }
.tb-line.is-bad { border-left-color: var(--ac-danger); }
.tb-sum { padding: .55rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.tb-sum.is-ok { border-left-color: var(--ac-ok); }
.tb-sum.is-bad { border-left-color: var(--ac-danger); }
.tb-sum p + p { margin-top: .35rem; }
.tb-gbtns { display: grid; gap: .4rem; }
.tb-gbtns .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .4rem; }
.tb-gbtns .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.tb-cards { display: grid; gap: .5rem; grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr)); margin: 0; padding: 0; list-style: none; }
.tb-card { display: grid; gap: .35rem; align-content: start; padding: .55rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.tb-card.is-good { border-color: var(--ac-ok); }
.tb-card.is-miss { border-color: var(--ac-danger); border-width: 2px; }
.tb-card-h { font-weight: 700; font-size: .95rem; }
.tb-card-h small { display: block; font-weight: 400; font-size: .85rem; color: var(--ac-fg-muted); }
.tb-tag { justify-self: start; font-size: .84rem; font-weight: 600; padding: .05rem .5rem; border-radius: 999px; border: 1px solid var(--ac-border); }
.tb-tag.is-ok { color: var(--ac-ok); border-color: var(--ac-ok); }
.tb-tag.is-bad { color: var(--ac-danger); border-color: var(--ac-danger); }
.tb-kv { font-size: .88rem; overflow-wrap: anywhere; }
.tb-kv b { font-weight: 600; }
.tb-tree { display: grid; gap: .2rem; margin: 0; padding: .35rem .4rem; list-style: none; border: 1px dashed var(--ac-border); border-radius: var(--ac-radius-sm); }
.tb-node { display: grid; padding: .1rem .4rem; border-left: 3px solid var(--ac-border); font-size: .88rem; }
.tb-node[data-depth="1"] { margin-left: .7rem; }
.tb-node[data-depth="2"] { margin-left: 1.4rem; }
.tb-node.is-ok { border-left-color: var(--ac-ok); }
.tb-node.is-warn { border-left-color: var(--ac-warn); }
.tb-node b { font-weight: 600; overflow-wrap: anywhere; }
.tb-node small { font-size: .82rem; color: var(--ac-fg-muted); }
.tb-res { display: grid; gap: .15rem; margin: 0; padding: 0; list-style: none; font-size: .88rem; }
.tb-res li { display: flex; justify-content: space-between; gap: .5rem; }
.tb-res .is-ok { color: var(--ac-ok); font-weight: 600; white-space: nowrap; }
.tb-res .is-bad { color: var(--ac-danger); font-weight: 600; white-space: nowrap; }
.tb-tasks { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; font-size: .92rem; }
.tb-tasks li { display: grid; gap: 0; padding: .3rem .5rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.tb-tasks .tb-st { font-size: .86rem; font-weight: 600; color: var(--ac-fg-muted); }
.tb-tasks .tb-st.is-ok { color: var(--ac-ok); }
.tb-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.tb-foot .ac-btn { min-height: 44px; }
`;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const N = (depth, name, type, sub = '', tone = '') => ({ depth, name, type, sub, tone });
const names = (list) => list.map((o) => o.name).join('、');
const COUNT = ['零', '一', '兩', '三', '四'];

// ── 第 1 件：查訂單那一步 ──
const Q1 = {
  ret: { label: '退貨要多久內？', answer: '退貨期限為 7 天，商品需保留原包裝與吊牌。', order: false },
  ship: { label: '運費怎麼算？', answer: '單筆滿 1000 元免運，未滿運費 80 元。', order: false },
  order: { label: '我的訂單 1024 到哪了？', answer: '您的訂單 1024 已出貨。', order: true },
};
const V1 = [
  { id: 'good', name: '甲', desc: '查訂單那一步有記錄，標成 TOOL', good: true },
  { id: 'none', name: '乙', desc: '查訂單那一步沒加上記錄' },
  { id: 'typo', name: '丙', desc: '有記錄，但 TOOL 打錯成 TOOLL' },
  { id: 'retr', name: '丁', desc: '有記錄，但標成 RETRIEVER' },
];
function tree1(vid, q) {
  const nodes = [N(0, 'answer', 'CHAIN'), N(1, 'retrieve', 'RETRIEVER')];
  let short = '沒有查訂單那一步';
  if (Q1[q].order) {
    if (vid === 'good') { nodes.push(N(1, '查訂單', 'TOOL', 'inputs：訂單 1024　outputs：已出貨', 'ok')); short = '查訂單記成 TOOL'; }
    if (vid === 'typo') { nodes.push(N(1, '查訂單', 'TOOLL', '沒有這種類型：UI 畫成一坨 JSON、統計分不到組，也不報錯', 'warn')); short = '查訂單記成 TOOLL'; }
    if (vid === 'retr') { nodes.push(N(1, '查訂單', 'RETRIEVER', 'UI 畫成「找到哪幾份文件」的清單；「TOOL span 的失敗率」算不到它', 'warn')); short = '查訂單記成 RETRIEVER'; }
  }
  nodes.push(N(1, 'fake_llm', 'LLM'));
  return { nodes, short };
}
function observe1(ev) {
  const a = Q1[ev.q].answer;
  return V1.map((v) => {
    const t = tree1(v.id, ev.q);
    return {
      ...v,
      answer: a,
      tree: ev.tree ? t.nodes : null,
      parts: { answer: a, tree: ev.tree ? t.short : null },
      sig: `${a}|${ev.tree ? t.nodes.map((n) => n.name + n.type).join(',') : ''}`,
    };
  });
}

// ── 第 2 件：scorer 規則 ──
const ITEMS = {
  v1: [
    ['退貨要多久內？', '退貨期限為 7 天，商品需保留原包裝與吊牌。', true, 'ok'],
    ['運費怎麼算？', '單筆滿 1000 元免運，未滿運費 80 元。', true, 'ok'],
    ['可以分期嗎？', '可以分期，通常提供 3 期與 6 期免利息。', false, 'made'],
  ],
  v2: [
    ['退貨要多久內？', '您好，退貨期限為 7 天，商品需保留原包裝與吊牌。', true, 'ok'],
    ['運費怎麼算？', '您好，單筆滿 1000 元免運，未滿運費 80 元。', true, 'ok'],
    ['可以分期嗎？', '您好，手冊裡沒有寫。', false, 'refuse'],
  ],
};
const V2 = [
  { id: 'a', name: '甲', desc: '有檢索到文件：回答要跟文件對得上；沒有文件：只有拒答算通過', good: true },
  { id: 'b', name: '乙', desc: '回答一律要跟檢索到的文件對得上，沒有例外' },
  { id: 'c', name: '丙', desc: '有檢索到文件：回答要跟文件對得上；沒有文件：一律放行' },
];
function pass2(rule, hasDoc, kind) {
  if (hasDoc) return true; // 有文件的兩題，回答都出自文件
  if (rule === 'b') return false;
  if (rule === 'c') return true;
  return kind === 'refuse';
}
const picked2 = (ev) => ['v1', 'v2'].flatMap((ver) => ev[ver].map((on, i) => (on ? { ver, i } : null)).filter(Boolean));
function observe2(ev) {
  const items = picked2(ev);
  return V2.map((v) => {
    const res = items.map(({ ver, i }) => {
      const [q, a, hasDoc, kind] = ITEMS[ver][i];
      return { ver, i, q, a, hasDoc, pass: pass2(v.id, hasDoc, kind) };
    });
    return { ...v, res, sig: res.map((r) => (r.pass ? 1 : 0)).join('') };
  });
}

// ── 第 3 件：換成真模型 ──
const V3 = [
  { id: 'on', name: '甲', desc: '換成真模型，也加了那一行 autolog', good: true },
  { id: 'off', name: '乙', desc: '換成真模型，沒加那一行 autolog' },
  { id: 'fake', name: '丙', desc: '沒換成真模型，還是原本的假模型' },
];
function observe3(ev) {
  return V3.map((v) => {
    const real = v.id !== 'fake';
    const ans = real ? '跟假模型的說法不一樣' : '跟假模型一字不差';
    const ansLong = real
      ? '真模型生的，跟假模型的說法不一樣（真模型每次的說法不一定相同，這裡不列原文）'
      : '跟假模型一字不差：「退貨期限為 7 天，商品需保留原包裝與吊牌。」';
    const nodes = [N(0, 'answer', 'CHAIN'), N(1, 'retrieve', 'RETRIEVER'), N(1, '呼叫模型那一步', 'LLM')];
    if (v.id === 'on') nodes.push(N(2, '自動加上的一步', 'CHAT_MODEL', '你沒標過它；記了模型名、每則訊息、token 用量', 'ok'));
    const treeShort = v.id === 'on' ? '多了一個 CHAT_MODEL' : '跟換模型之前一樣';
    return {
      ...v,
      answer: ev.ans ? ansLong : null,
      tree: ev.tree ? nodes : null,
      parts: { answer: ev.ans ? ans : null, tree: ev.tree ? treeShort : null },
      sig: `${ev.ans ? ans : ''}|${ev.tree ? treeShort : ''}`,
    };
  });
}

const CASES = {
  step: {
    no: 1, title: '新加的一步記到了沒', observe: observe1,
    ask: '你請人加一個查訂單的步驟、標成 TOOL。交回來說：「加好了，問訂單的幾題都答對了。」下面四份是可能交回來的版本（假設），合格的是甲。',
  },
  scorer: {
    no: 2, title: '新 scorer 能不能用', observe: observe2,
    ask: '你請人寫一個 scorer：回答要根據檢索到的文件，正確的拒答要放行，憑空生出來的答案要抓到。交回來說：「拿 prompt v2 的三題評過，三題全過。」下面三條是可能交回來的規則（假設），合格的是甲。',
  },
  model: {
    no: 3, title: '換了真模型算不算接上', observe: observe3,
    ask: '你請人把假的模型換成真模型，加上那一行 autolog。交回來說：「換好了，問了一題，有回答。」下面三份是可能交回來的版本（假設），合格的是甲。問的都是「退貨要多久內？」。',
  },
};
const misfitsOf = (obs) => {
  const good = obs.find((o) => o.good);
  return obs.filter((o) => !o.good && o.sig === good.sig);
};
const badsOf = (obs) => obs.filter((o) => !o.good);

const defaultEv = () => ({
  step: { q: 'ship', tree: false },
  scorer: { v1: [false, false, false], v2: [false, false, false] },
  model: { ans: false, tree: false },
});

// 先猜：每個選項是一組驗法，揭曉時用同一個模擬去算
const GUESS = {
  step: {
    q: '要怎麼驗，乙、丙、丁才都會露出馬腳？',
    options: [
      { id: 'a', label: '問有訂單編號的那題，打開 span 樹', cfgs: [{ q: 'order', tree: true }] },
      { id: 'b', label: '問有訂單編號的那題，看回答就夠', cfgs: [{ q: 'order', tree: false }] },
      { id: 'c', label: '問哪一題都行，打開 span 樹就夠', cfgs: [{ q: 'ret', tree: true }, { q: 'ship', tree: true }, { q: 'order', tree: true }] },
    ],
  },
  scorer: {
    q: '要評哪幾題，乙、丙才都會露出馬腳？',
    options: [
      { id: 'a', label: 'v1、v2 各評『可以分期嗎？』', cfgs: [{ v1: [false, false, true], v2: [false, false, true] }] },
      { id: 'b', label: 'v2 的三題全部都評就夠', cfgs: [{ v1: [false, false, false], v2: [true, true, true] }] },
      { id: 'c', label: 'v1 的三題全部都評就夠', cfgs: [{ v1: [true, true, true], v2: [false, false, false] }] },
    ],
  },
  model: {
    q: '怎麼看，乙（沒加那一行）才會跟甲不一樣？',
    options: [
      { id: 'a', label: '看回答跟假模型一不一樣', cfgs: [{ ans: true, tree: false }] },
      { id: 'b', label: '打開 span 樹，看多了什麼', cfgs: [{ ans: false, tree: true }] },
      { id: 'c', label: '看回答、看樹都看不出來', none: true, cfgs: [{ ans: true, tree: false }, { ans: false, tree: true }] },
    ],
  },
};

const TASKS = [
  { id: 't1', c: 'step', text: '第 1 件：調出一種驗法，讓乙、丙、丁都露出馬腳', ok: (obs) => misfitsOf(obs).length === 0 },
  { id: 't2', c: 'scorer', text: '第 2 件：調出一種驗法，讓乙、丙都露出馬腳', ok: (obs) => misfitsOf(obs).length === 0 },
  { id: 't3', c: 'scorer', text: '第 2 件：只勾兩題，就讓乙、丙都露出馬腳', ok: (obs, ev) => misfitsOf(obs).length === 0 && picked2(ev).length === 2 },
  { id: 't4', c: 'model', text: '第 3 件：調出一種看法，讓乙、丙都露出馬腳', ok: (obs) => misfitsOf(obs).length === 0 },
];

function describeCfg(c, ev) {
  if (c === 'step') return `問『${Q1[ev.q].label}』${ev.tree ? '並打開 span 樹' : '、只看回答'}`;
  if (c === 'scorer') {
    const list = picked2(ev).map(({ ver, i }) => `${ver} 的『${ITEMS[ver][i][0]}』`);
    return list.length ? `評 ${list.join('、')}` : '一題都不評';
  }
  if (ev.ans && ev.tree) return '回答和 span 樹都看';
  if (ev.tree) return '打開 span 樹';
  if (ev.ans) return '只看回答';
  return '什麼都不看';
}

// 依某一部分（回答、樹）把版本分組：「甲「…」；乙、丙「…」」
function groupText(obs, key) {
  const groups = [];
  for (const o of obs) {
    const v = o.parts[key];
    const g = groups.find((x) => x.v === v);
    if (g) g.list.push(o); else groups.push({ v, list: [o] });
  }
  if (groups.length === 1) return `${COUNT[obs.length]}份都是「${groups[0].v}」`;
  return groups.map((g) => `${names(g.list)}「${g.v}」`).join('；');
}

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);

  let cur = 'step';
  let ev = defaultEv();
  let touched = { step: false, scorer: false, model: false };
  let last = { step: null, scorer: null, model: null }; // {ctl, before, after}
  let guess = { step: null, scorer: null, model: null };
  let locked = { step: false, scorer: false, model: false };
  let found = { step: null, scorer: null, model: null };
  // 按「全部重來」時，已經看過答案的那幾件記下來：之後的重猜標明不算數（重新整理頁面才清掉）
  let retried = { step: false, scorer: false, model: false };
  let done = {};
  let guessOrder = {};
  const reshuffle = () => { guessOrder = Object.fromEntries(Object.entries(GUESS).map(([k, g]) => [k, shuffle(g.options)])); };
  reshuffle();

  const obsNow = (c) => CASES[c].observe(ev[c]);

  function misfitText(obs) {
    const m = misfitsOf(obs);
    if (!m.length) return '不合格的都跟甲看起來不一樣，挑得出來。';
    if (m.length === badsOf(obs).length) return `不合格的${names(m)}全都看起來跟甲一樣，照這樣驗全會被你收下。`;
    return `${names(m)}看起來跟甲一樣，照這樣驗會被你收下。`;
  }
  function overall(c, ctl) {
    const obs = obsNow(c);
    let tail = '';
    const l = last[c];
    if (l && l.ctl === ctl) {
      tail = l.before === l.after ? (l.after ? `（跟剛才一樣，還是 ${l.after} 份混過去）` : '（跟剛才一樣，沒有一份混過去）') : `（混過去的從 ${l.before} 份變成 ${l.after} 份）`;
    }
    return `→ ${misfitText(obs)}${tail}`;
  }
  function change(c, ctl, fn) {
    const before = misfitsOf(obsNow(c)).length;
    fn();
    const after = misfitsOf(obsNow(c)).length;
    last = { ...last, [c]: { ctl, before, after } };
    touched = { ...touched, [c]: true };
    locked = { ...locked, [c]: true };
    const obs = obsNow(c);
    for (const t of TASKS) {
      if (t.c === c && !done[t.id] && t.ok(obs, ev[c])) done = { ...done, [t.id]: true };
    }
    if (!found[c] && misfitsOf(obs).length === 0) found = { ...found, [c]: JSON.parse(JSON.stringify(ev[c])) };
    render();
    revealLine(c, ctl);
  }
  // 手機上控制項在畫面最下緣時，它正下方那一行結論可能掉到畫面外：只在這種時候捲到剛好看得到
  function revealLine(c, ctl) {
    const map = { step: { q: qLine, tree: tree1Line }, scorer: line2, model: { ans: ans3Line, tree: tree3Line } };
    const line = map[c] && map[c][ctl];
    if (!line || typeof window === 'undefined') return;
    const r = line.getBoundingClientRect();
    const over = r.bottom - window.innerHeight + 8;
    if (over > 0) window.scrollBy({ top: Math.min(over, Math.max(0, r.top - 8)), behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  // ── 共用元素 ──
  const lineEl = () => h('p', { class: 'tb-line' });
  const setLine = (p, text, tone) => { p.className = `tb-line${tone ? ` is-${tone}` : ''}`; p.textContent = text; };
  const toneOf = (c) => (misfitsOf(obsNow(c)).length ? 'bad' : 'ok');

  // 選哪一件
  const caseSel = h('select', { class: 'tb-sel', 'aria-label': '看哪一件交件' },
    ...Object.entries(CASES).map(([id, c]) => h('option', { value: id }, `第 ${c.no} 件：${c.title}`)));
  caseSel.addEventListener('change', () => { cur = caseSel.value; render(); });
  const caseLine = lineEl();
  const askP = h('p', {});

  // 先猜
  const gQ = h('p', { class: 'tb-h' });
  const gBtns = h('div', { class: 'tb-gbtns', role: 'group', 'aria-label': '先猜一個驗法' });
  const gMsg = h('p', { class: 'tb-fine', 'aria-live': 'polite' });
  const guessBox = h('div', { class: 'tb-box' }, gQ, gBtns, gMsg);

  // 第 1 件的控制項
  const qSel = h('select', { class: 'tb-sel', 'aria-label': '拿哪一題去問' },
    ...Object.entries(Q1).map(([id, q]) => h('option', { value: id }, q.label)));
  qSel.addEventListener('change', () => change('step', 'q', () => { ev.step = { ...ev.step, q: qSel.value }; }));
  const qLine = lineEl();
  const tree1Chk = h('input', { type: 'checkbox' });
  tree1Chk.addEventListener('change', () => change('step', 'tree', () => { ev.step = { ...ev.step, tree: tree1Chk.checked }; }));
  const tree1Line = lineEl();
  const ctl1 = h('div', { class: 'tb-box' },
    h('div', { class: 'tb-ctl' }, h('span', { class: 'tb-ctl-l' }, '拿哪一題去問'), qSel, qLine),
    h('div', { class: 'tb-ctl' }, h('label', { class: 'tb-chk' }, tree1Chk, h('span', {}, '打開 span 樹（不打開就只看得到回答）')), tree1Line));

  // 第 2 件的控制項
  const chk2 = { v1: [], v2: [] };
  const line2 = {};
  const groups2 = ['v1', 'v2'].map((ver) => {
    const boxes = ITEMS[ver].map(([q], i) => {
      const input = h('input', { type: 'checkbox' });
      input.addEventListener('change', () => change('scorer', ver, () => {
        const arr = ev.scorer[ver].slice();
        arr[i] = input.checked;
        ev.scorer = { ...ev.scorer, [ver]: arr };
      }));
      chk2[ver].push(input);
      return h('label', { class: 'tb-chk' }, input, h('span', {}, q));
    });
    line2[ver] = lineEl();
    const label = ver === 'v1' ? 'prompt v1（沒有拒答規則）的三題：勾要評的' : 'prompt v2（加了拒答規則）的三題：勾要評的';
    return h('div', { class: 'tb-ctl', role: 'group', 'aria-label': label },
      h('span', { class: 'tb-ctl-l' }, label), h('div', { class: 'tb-chks' }, ...boxes), line2[ver]);
  });
  const ctl2 = h('div', { class: 'tb-box' }, ...groups2);

  // 第 3 件的控制項
  const ans3Chk = h('input', { type: 'checkbox' });
  ans3Chk.addEventListener('change', () => change('model', 'ans', () => { ev.model = { ...ev.model, ans: ans3Chk.checked }; }));
  const ans3Line = lineEl();
  const tree3Chk = h('input', { type: 'checkbox' });
  tree3Chk.addEventListener('change', () => change('model', 'tree', () => { ev.model = { ...ev.model, tree: tree3Chk.checked }; }));
  const tree3Line = lineEl();
  const ctl3 = h('div', { class: 'tb-box' },
    h('div', { class: 'tb-ctl' }, h('label', { class: 'tb-chk' }, ans3Chk, h('span', {}, '看回答')), ans3Line),
    h('div', { class: 'tb-ctl' }, h('label', { class: 'tb-chk' }, tree3Chk, h('span', {}, '打開 span 樹')), tree3Line));

  const sum = h('div', { class: 'tb-sum', role: 'status' });
  const cards = h('ul', { class: 'tb-cards', 'aria-label': '每一份交件版本照這樣驗看到什麼' });
  const taskHead = h('p', { class: 'tb-h' });
  const tasks = h('ul', { class: 'tb-tasks' });
  const resetBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  resetBtn.addEventListener('click', () => {
    retried = Object.fromEntries(Object.keys(retried).map((k) => [k, retried[k] || Boolean(found[k])]));
    ev = defaultEv();
    touched = { step: false, scorer: false, model: false };
    last = { step: null, scorer: null, model: null };
    guess = { step: null, scorer: null, model: null };
    locked = { step: false, scorer: false, model: false };
    found = { step: null, scorer: null, model: null };
    done = {};
    reshuffle();
    render();
  });

  el.append(h('div', { class: 'tb' },
    h('p', { class: 'tb-fine' }, '這是簡化的示意，不是實測：交件版本、訂單編號和查到的狀態是假設的；回答照第 08 節的實測原文，樹的長相與規則照第 01、03、06、09 節的說明。'),
    h('div', { class: 'tb-ctl' }, h('span', { class: 'tb-ctl-l' }, '看哪一件交件'), caseSel, caseLine),
    askP,
    guessBox,
    ctl1, ctl2, ctl3,
    sum,
    cards,
    h('div', { class: 'tb-box' }, taskHead, tasks),
    h('div', { class: 'tb-foot' }, h('small', { class: 'tb-fine' }, '設定不會存下來，重新整理頁面就回到起點。'), resetBtn)));

  // 對答案：一律照「你猜的那個驗法」算，不是照讀者試出來的那一個（兩者可能不同）。
  // retry＝按過「全部重來」、之前已經看過這一件的答案，這次的重答不算猜對猜錯。
  function evalGuess(c, opt, retry) {
    const verdict = (ok) => (retry ? '。（這是看過答案之後的重答，不算數。）' : ok ? '，猜對了。' : '，跟你猜的不一樣。');
    const worst = opt.cfgs.map((cfg) => misfitsOf(CASES[c].observe(cfg)));
    if (opt.none) {
      const exposing = opt.cfgs.filter((cfg, i) => worst[i].length === 0);
      if (!exposing.length) return `照你猜的兩種看法算，乙都跟甲一樣${verdict(true)}`;
      return `可是照「${describeCfg(c, exposing[0])}」算，乙、丙都跟甲不一樣${verdict(false)}`;
    }
    if (opt.cfgs.length === 1) {
      const m = worst[0];
      const how = `照你猜的驗法（${describeCfg(c, opt.cfgs[0])}）算`;
      if (!m.length) return `${how}，不合格的都會露出馬腳${verdict(true)}`;
      return `${how}，${names(m)}會混過去${verdict(false)}`;
    }
    const i = worst.reduce((best, w, k) => (w.length > worst[best].length ? k : best), 0);
    if (!worst[i].length) return `照你猜的驗法算，換哪一題都不會有不合格的混過去${verdict(true)}`;
    return `照你猜的驗法算，換到「${describeCfg(c, opt.cfgs[i])}」時，${names(worst[i])}會混過去${verdict(false)}`;
  }

  function renderGuess() {
    const g = GUESS[cur];
    gQ.textContent = `先猜（可以跳過，直接動手）：${g.q}`;
    gBtns.replaceChildren(...guessOrder[cur].map((o) => {
      const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': String(guess[cur] === o.id) }, o.label);
      b.disabled = locked[cur];
      b.addEventListener('click', () => { if (locked[cur]) return; guess = { ...guess, [cur]: o.id }; render(); });
      return b;
    }));
    const opt = g.options.find((o) => o.id === guess[cur]);
    if (!locked[cur]) {
      const pre = retried[cur] ? '你按過「全部重來」，之前已經看過這一件的答案；這次重猜只是重新來一次，不算猜對猜錯。' : '';
      gMsg.textContent = pre + (opt ? `你猜「${opt.label}」。動了下面任何一個控制項，猜測就鎖住；調出讓不合格的都露出馬腳的驗法時，這裡會對答案。`
        : '選一個，或直接動下面的控制項（動了之後就不能再猜）。');
      return;
    }
    if (!opt) { gMsg.textContent = '你直接動手了，這一件沒有先猜。'; return; }
    if (!found[cur]) { gMsg.textContent = `你猜「${opt.label}」（已鎖住）。調出讓不合格的都露出馬腳的驗法後，這裡會對答案。`; return; }
    gMsg.textContent = `你猜「${opt.label}」。你試出來的驗法是「${describeCfg(cur, found[cur])}」。${evalGuess(cur, opt, retried[cur])}`;
  }

  function renderControls() {
    ctl1.hidden = cur !== 'step';
    ctl2.hidden = cur !== 'scorer';
    ctl3.hidden = cur !== 'model';
    const obs = obsNow(cur);
    const tone = toneOf(cur);
    if (cur === 'step') {
      const e = ev.step;
      qSel.value = e.q;
      tree1Chk.checked = e.tree;
      const q = Q1[e.q];
      const qPart = q.order ? `「${q.label}」會查訂單` : `「${q.label}」不會查訂單，${COUNT[obs.length]}份都不會多出查訂單那一步`;
      const see = e.tree ? `樹：${groupText(obs, 'tree')}。` : `沒打開樹，只看得到回答：${groupText(obs, 'answer')}。`;
      setLine(qLine, `${qPart}。${see}${overall('step', 'q')}`, tone);
      setLine(tree1Line, `${e.tree ? `樹打開了：${groupText(obs, 'tree')}。` : `樹沒打開：回答${groupText(obs, 'answer')}。`}${overall('step', 'tree')}`, tone);
    } else if (cur === 'scorer') {
      const e = ev.scorer;
      for (const ver of ['v1', 'v2']) {
        chk2[ver].forEach((input, i) => { input.checked = e[ver][i]; });
        const idx = e[ver].map((on, i) => (on ? i : -1)).filter((i) => i >= 0);
        let text;
        if (!idx.length) text = `${ver} 一題都沒勾。`;
        else {
          const split = [];
          const same = [];
          for (const i of idx) {
            const [q, , hasDoc, kind] = ITEMS[ver][i];
            const res = V2.map((v) => ({ v, pass: pass2(v.id, hasDoc, kind) }));
            const yes = res.filter((r) => r.pass).map((r) => r.v);
            const no = res.filter((r) => !r.pass).map((r) => r.v);
            if (yes.length && no.length) split.push(`「${q}」：${names(no)}判不通過，${names(yes)}判通過`);
            else same.push({ q, pass: yes.length > 0 });
          }
          const parts = [...split];
          if (same.length) parts.push(`${same.map((s) => `「${s.q}」`).join('')}：三條都判${same.every((s) => s.pass) ? '通過' : '不通過'}`);
          text = `${ver} 勾了 ${idx.length} 題：${parts.join('；')}。`;
        }
        setLine(line2[ver], `${text}${overall('scorer', ver)}`, tone);
      }
    } else {
      const e = ev.model;
      ans3Chk.checked = e.ans;
      tree3Chk.checked = e.tree;
      setLine(ans3Line, `${e.ans ? `看了回答：${groupText(obs, 'answer')}。` : '沒看回答。'}${overall('model', 'ans')}`, tone);
      setLine(tree3Line, `${e.tree ? `打開了樹：${groupText(obs, 'tree')}。` : '沒打開樹。'}${overall('model', 'tree')}`, tone);
    }
  }

  function hintFor(c, obs) {
    const m = misfitsOf(obs);
    if (c === 'step') {
      if (!m.length) return '只有拿會查訂單的題目、又打開樹，才看得到那一步有沒有記、標成什麼。回答在四份裡都一樣，不能當證據。';
      if (!locked.step && !ev.step.tree) return `沒打開樹，只看得到回答：${groupText(obs, 'answer')}，看不出差別。`;
      if (!ev.step.tree) return '回答在四份裡都一樣：查訂單那一步有沒有記、標成什麼，不會改變最後那句話。';
      return `「${Q1[ev.step.q].label}」不會查訂單，${COUNT[obs.length]}份的樹一模一樣。`;
    }
    if (c === 'scorer') {
      const n = picked2(ev.scorer).length;
      if (!n) return '一題都沒評，三條規則看起來都一樣。';
      const msgs = [];
      if (!m.length) {
        const extra = n - 2;
        msgs.push('v1 的「可以分期嗎？」讓丙露了馬腳：那句是憑空編的，它照樣放行；v2 的「可以分期嗎？」讓乙露了馬腳：正確的拒答被它判不通過。');
        if (extra > 0) msgs.push(`另外勾的 ${extra} 題三條規則判得都一樣，多評也分不出差別。`);
        return msgs.join('');
      }
      if (m.some((o) => o.id === 'b')) msgs.push('乙還沒露出馬腳：你勾的題裡，它每一題都判得跟甲一樣。乙少的是「沒有文件時，拒答算通過」這個例外。');
      if (m.some((o) => o.id === 'c')) msgs.push('丙還沒露出馬腳：你勾的題裡，它每一題都判得跟甲一樣。丙對沒有文件的題目一律放行。');
      return msgs.join('');
    }
    if (!m.length) {
      return `樹裡多了 CHAT_MODEL 的只有甲，看到它才知道真模型被記下來了。${ev.model.ans ? '回答只分得出丙沒換模型，分不出乙沒記到。' : ''}`;
    }
    if (!ev.model.ans && !ev.model.tree) return '你什麼都還沒看，三份看起來都一樣。';
    return '乙的回答也是真模型生的，只看回答跟甲分不出來。';
  }

  function nodeList(nodes) {
    return h('ul', { class: 'tb-tree', 'aria-label': 'span 樹' }, ...nodes.map((n) => h('li', { class: `tb-node${n.tone ? ` is-${n.tone}` : ''}`, 'data-depth': String(n.depth) },
      h('b', {}, `${n.name}（${n.type}）`), n.sub ? h('small', {}, n.sub) : null)));
  }

  function renderCards(obs) {
    const m = misfitsOf(obs);
    cards.replaceChildren(...obs.map((o) => {
      const miss = m.includes(o);
      const tag = o.good ? h('span', { class: 'tb-tag is-ok' }, '合格的那一份')
        : miss ? h('span', { class: 'tb-tag is-bad' }, '看起來跟甲一樣：會被收下')
          : h('span', { class: 'tb-tag' }, '看起來跟甲不一樣');
      const body = [];
      if (cur === 'scorer') {
        if (!o.res.length) body.push(h('p', { class: 'tb-kv' }, '還沒評任何一題。'));
        else {
          const okN = o.res.filter((r) => r.pass).length;
          body.push(h('p', { class: 'tb-kv' }, h('b', {}, `評了 ${o.res.length} 題，過 ${okN} 題`)));
          body.push(h('ul', { class: 'tb-res' }, ...o.res.map((r) => h('li', {},
            h('span', {}, `${r.ver}「${r.q}」${r.hasDoc ? '' : '（知識庫沒有文件）'}`),
            h('span', { class: r.pass ? 'is-ok' : 'is-bad' }, r.pass ? '通過' : '不通過')))));
        }
      } else {
        if (o.answer) body.push(h('p', { class: 'tb-kv' }, h('b', {}, '回答：'), o.answer));
        if (o.tree) body.push(nodeList(o.tree));
        if (!o.answer && !o.tree) body.push(h('p', { class: 'tb-kv' }, '還沒看回答，也沒打開樹。'));
      }
      return h('li', { class: `tb-card${o.good ? ' is-good' : ''}${miss ? ' is-miss' : ''}` },
        h('p', { class: 'tb-card-h' }, `${o.name}${o.good ? '（合格）' : ''}`, h('small', {}, o.desc)), tag, ...body);
    }));
  }

  function render() {
    const c = CASES[cur];
    caseSel.value = cur;
    const obs = obsNow(cur);
    const m = misfitsOf(obs);
    setLine(caseLine, `第 ${c.no} 件有${COUNT[obs.length]}份交件版本（假設），合格的是甲。現在的驗法是「${describeCfg(cur, ev[cur])}」。→ ${misfitText(obs)}`, m.length ? 'bad' : 'ok');
    askP.textContent = c.ask;
    renderGuess();
    renderControls();
    sum.className = `tb-sum is-${m.length ? 'bad' : 'ok'}`;
    sum.innerHTML = `<p><strong>${esc(misfitText(obs))}</strong></p><p>${esc(hintFor(cur, obs))}</p>`;
    renderCards(obs);
    const k = TASKS.filter((t) => done[t.id]).length;
    taskHead.textContent = `要試出來的事（${k}／${TASKS.length}）`;
    tasks.replaceChildren(...TASKS.map((t) => {
      const now = t.ok(obsNow(t.c), ev[t.c]) && touched[t.c];
      const st = done[t.id] ? `✓ 試出來了${now ? '（現在的設定就是）' : ''}` : '還沒';
      return h('li', {}, h('span', { class: `tb-st${done[t.id] ? ' is-ok' : ''}` }, st), h('span', {}, t.text));
    }));
  }

  render();
}
