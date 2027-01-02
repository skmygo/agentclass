// 第 06 節：驗收台。三件交回來的東西，讀者自己改輸入（分段按鈕、拉桿、開關），畫面即時重算。
// 沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/onnx-export/onnx-export_ext.py）末節三個延伸挑戰的判斷：
//   1. LogisticRegression 只快十幾倍，是不是轉壞了：倍數取決於每次呼叫的固定成本占多少（第 04 節），
//      RandomForest 一次送 500 列時倍數也掉到比 LogisticRegression 單筆還小；倍數說的是能省多少，不是轉得對不對。
//   2. 100 棵樹只有一個節點：節點數、檔案大小、沒有錯誤訊息都說不出答案一樣，只有答案比對說得出（第 02、03 節）；
//      容許值調到比 1.91e-07 還嚴時比對會沒過，但類別一致率照樣 100%，那是 float32 的捨入，不是轉壞（第 03 節）。
//   3. 推論函式選哪一種：test set（很多列、float32、12 欄）分不出甲乙；一次一筆或 float64 才分得出；
//      少一欄時兩種都當場報錯，乙的兩行防呆只管型別與形狀（第 05 節）。
// 依據（這次沒有新的實跑紀錄）：
//   - 第 1 件：毫秒數是開頭互動（legacy.js 的 D）同一組實測，1／10／100／500 列四個點，沒有內插。
//   - 第 2 件：1 個 TreeEnsembleClassifier、548 KB／1215 KB（第 02 節），機率最大差異 1.91e-07、類別一致率 100%（第 03 節）。
//     容許值由讀者設定（1e-03～1e-08），判定照第 03 節 assert_same 的規則：最大差異小於容許值、類別一致率 100% 才算通過。
//   - 第 3 件：簡化的示意，照第 05 節推論函式與三種錯誤原文推出每一批會怎樣。同時違反兩條以上時，
//     第 05 節沒有示範會先顯示哪一條，所以畫面只列出違反了哪幾條，不給錯誤原文。
// 狀態都不存：每次載入回到起點（LogisticRegression 一次 1 列；附了節點數與檔案大小、容許值 1e-05；500 列、float32、12 欄），
// 任務要讀者動過控制項才會打勾。改內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const CSS = `
.ob { display: grid; gap: .8rem; line-height: 1.6; }
.ob p { margin: 0; }
.ob [hidden] { display: none !important; }
.ob-fine { font-size: .86rem; color: var(--ac-fg-muted); }
.ob-cases { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .4rem; }
.ob-cases .ac-choice__btn { min-height: 44px; white-space: normal; line-height: 1.35; text-align: center; justify-content: center; padding: .35rem .5rem; }
.ob-box { display: grid; gap: .6rem; padding: .7rem .8rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); min-width: 0; }
.ob-h { font-weight: 700; }
.ob-ctl { display: grid; gap: .3rem; min-width: 0; }
.ob-ctl-l { font-size: .92rem; font-weight: 600; }
.ob-seg .ac-choice__btn { min-height: 44px; white-space: normal; line-height: 1.35; }
.ob-tgls { display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); gap: .4rem; }
.ob-tgl { min-height: 44px; width: 100%; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.35; }
.ob-tgl[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.ob-tgl::before { content: '☐'; margin-right: .4rem; font-weight: 400; }
.ob-tgl[aria-pressed="true"]::before { content: '☑'; }
.ob-rng { display: flex; align-items: center; gap: .5rem; }
.ob-rng .ac-btn { min-height: 44px; min-width: 44px; justify-content: center; }
.ob-range { flex: 1; min-width: 0; min-height: 44px; accent-color: var(--ac-accent); }
.ob-range:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.ob-val { min-width: 4.2em; text-align: right; font-weight: 700; }
.ob-line { font-size: .9rem; padding: .3rem .55rem; border-left: 3px solid var(--ac-accent); background: var(--ac-surface); border-radius: var(--ac-radius-sm); overflow-wrap: anywhere; }
.ob-line.is-ok { border-left-color: var(--ac-ok); }
.ob-line.is-bad { border-left-color: var(--ac-danger); }
.ob-line.is-warn { border-left-color: var(--ac-warn); }
.ob-line small { display: block; font-size: .84rem; color: var(--ac-fg-muted); }
.ob-sum { display: grid; gap: .3rem; padding: .55rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); overflow-wrap: anywhere; }
.ob-sum.is-ok { border-left-color: var(--ac-ok); }
.ob-sum.is-bad { border-left-color: var(--ac-danger); }
.ob-sum.is-warn { border-left-color: var(--ac-warn); }
.ob-cards { display: grid; gap: .5rem; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); margin: 0; padding: 0; list-style: none; }
.ob-card { display: grid; gap: .3rem; align-content: start; padding: .55rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); min-width: 0; font-size: .92rem; }
.ob-card.is-off { opacity: .7; border-style: dashed; }
.ob-card.is-bad { border-color: var(--ac-danger); border-width: 2px; }
.ob-card-h { font-weight: 700; }
.ob-card p { overflow-wrap: anywhere; }
.ob-card code { font-size: .84rem; white-space: normal; overflow-wrap: anywhere; }
.ob-tag { justify-self: start; font-size: .84rem; font-weight: 600; padding: .05rem .5rem; border-radius: 999px; border: 1px solid var(--ac-border); }
.ob-tag.is-ok { color: var(--ac-ok); border-color: var(--ac-ok); }
.ob-tag.is-bad { color: var(--ac-danger); border-color: var(--ac-danger); }
.ob-tag.is-warn { color: var(--ac-warn); border-color: var(--ac-warn); }
.ob-bars { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.ob-bar { display: grid; grid-template-columns: 7.5em minmax(0, 1fr) 4.6em; align-items: center; gap: .4rem; font-size: .9rem; padding: .1rem .2rem; border-radius: var(--ac-radius-sm); }
.ob-bar.is-cur { outline: 2px solid var(--ac-accent); font-weight: 700; }
.ob-bar-t { height: .8rem; border-radius: 999px; background: var(--ac-surface-2, var(--ac-border)); overflow: hidden; }
.ob-bar-f { display: block; height: 100%; background: var(--ac-accent); border-radius: 999px; }
.ob-bar-f.is-ref { background: var(--ac-cat-3, var(--ac-fg-muted)); }
.ob-bar-v { text-align: right; }
.ob-tasks { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; font-size: .92rem; }
.ob-tasks li { display: grid; gap: .1rem; padding: .3rem .5rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.ob-st { font-size: .86rem; font-weight: 600; color: var(--ac-fg-muted); }
.ob-st.is-ok { color: var(--ac-ok); }
.ob-qz { display: grid; gap: .45rem; }
.ob-opts { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.ob-opts .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .4rem; }
.ob-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.ob-opts .ac-btn[disabled] { opacity: .75; cursor: default; }
.ob-opts .ac-btn[disabled][aria-pressed="true"] { opacity: 1; }
.ob-qbtns { display: flex; flex-wrap: wrap; gap: .4rem; }
.ob-qbtns .ac-btn { min-height: 44px; }
.ob-foot { display: flex; align-items: center; justify-content: flex-end; gap: .6rem; flex-wrap: wrap; }
.ob-foot .ac-btn { min-height: 44px; }
@container (max-width: 480px) {
  .ob-cases { grid-template-columns: 1fr; }
  .ob-seg.ac-choice--seg { display: grid; }
  .ob-seg.ac-choice--seg .ac-choice__btn { justify-content: flex-start; text-align: left; }
  .ob-seg.ac-choice--seg .ac-choice__btn + .ac-choice__btn { border-left: 0; border-top: 1px solid var(--ac-border); }
  .ob-bar { grid-template-columns: 6.2em minmax(0, 1fr) 4.4em; }
}
`;

const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const join = (list) => list.join('、');

// ───────────── 第 1 件：倍數 ─────────────
// 開頭互動（legacy.js）同一組實測：[scikit-learn ms, onnxruntime ms]
const MS = {
  rf: { 1: [6.364, 0.0106], 10: [6.463, 0.0527], 100: [8.667, 0.2532], 500: [9.464, 0.8626] },
  lr: { 1: [0.130, 0.0072], 10: [0.118, 0.0063], 100: [0.105, 0.0072], 500: [0.108, 0.0117] },
};
const KS = [1, 10, 100, 500];
const MNAME = { rf: 'RandomForest（100 棵樹）', lr: 'LogisticRegression' };
const MSHORT = { rf: 'RandomForest', lr: 'LogisticRegression' };
const fmtMs = (ms) => `${ms >= 1 ? ms.toFixed(2) : ms >= 0.1 ? ms.toFixed(3) : ms.toFixed(4)} ms`;
const fmtX = (x) => (x >= 100 ? String(Math.round(x)) : x.toFixed(1));
const mult = (m, k) => MS[m][k][0] / MS[m][k][1];
const REF = mult('lr', 1);
const REF_T = fmtX(REF);
const LR_RANGE = (() => { const xs = KS.map((k) => mult('lr', k)); return `${fmtX(Math.min(...xs))} 到 ${fmtX(Math.max(...xs))}`; })();
const MAX_CELL = (() => {
  let best = null;
  for (const m of ['rf', 'lr']) for (const k of KS) if (!best || mult(m, k) > mult(best.m, best.k)) best = { m, k };
  return best;
})();

function cmpRef(m, k) {
  if (m === 'lr' && k === 1) return { key: 'self', txt: '就是交回來的那一格' };
  const a = fmtX(mult(m, k));
  if (a === REF_T) return { key: 'eq', txt: `跟交回來的 LogisticRegression 單筆一樣，都是約 ${REF_T} 倍` };
  return mult(m, k) < REF
    ? { key: 'lt', txt: `比交回來的 LogisticRegression 單筆（約 ${REF_T} 倍）還小` }
    : { key: 'gt', txt: `比交回來的 LogisticRegression 單筆（約 ${REF_T} 倍）大` };
}

function verdict1(s) {
  const { m } = s;
  const k = KS[s.ki];
  const [sk, ox] = MS[m][k];
  const x = mult(m, k);
  const c = cmpRef(m, k);
  const short = `${MSHORT[m]} 一次 ${k} 列快約 ${fmtX(x)} 倍`;
  const paras = [];
  let tone = '';
  if (c.key === 'self') {
    tone = 'warn';
    paras.push(`這一格就是交回來的：LogisticRegression 一次一筆，scikit-learn ${fmtMs(sk)}、onnxruntime ${fmtMs(ox)}，快約 ${REF_T} 倍。scikit-learn 這邊本來就只要 0.1 毫秒左右（第 04 節：它只是一次矩陣乘法），能省的固定成本本來就少。`);
  } else if (m === 'rf') {
    const [sk1] = MS.rf[1];
    if (k === 1) {
      tone = 'ok';
      paras.push(`RandomForest 一次一筆：scikit-learn 要 ${fmtMs(sk)}，幾乎全是跟資料量無關的固定成本；onnxruntime 把它省掉，只要 ${fmtMs(ox)}，快約 ${fmtX(x)} 倍，${c.txt}。`);
    } else {
      tone = c.key === 'lt' ? 'warn' : '';
      paras.push(`RandomForest 一次 ${k} 列：scikit-learn 從一次 1 列的 ${fmtMs(sk1)} 只變成 ${fmtMs(sk)}，固定成本被 ${k} 列均攤掉，倍數掉到約 ${fmtX(x)} 倍，${c.txt}。`);
      if (c.key === 'lt') paras.push(`同一個 RandomForest、同一個檔，只是一次送的列數不一樣，倍數就比交回來的 LogisticRegression 單筆還小。倍數小，不代表轉壞了。`);
    }
  } else {
    tone = 'warn';
    paras.push(`LogisticRegression 一次 ${k} 列：scikit-learn ${fmtMs(sk)}、onnxruntime ${fmtMs(ox)}，快約 ${fmtX(x)} 倍，${c.txt}。它在 scikit-learn 裡本來就只是一次矩陣乘法，能省的固定成本少，一次 1 到 500 列的倍數都只在 ${LR_RANGE} 倍之間。`);
  }
  paras.push('倍數說的是「能省多少」，不是「轉得對不對」；轉得對不對，另外看第 03 節那種兩邊答案比對（第 2 件）。');
  return { tone, short, paras, x, c, k, sk, ox };
}

// ───────────── 第 2 件：證據 ─────────────
const EV = [
  { id: 'node', label: '節點數', val: '1 個 TreeEnsembleClassifier', says: '說明了：存法', why: '第 02 節：整座森林放在這一個節點裡，一個節點是正常的。它說不出兩邊算出來的答案一不一樣。' },
  { id: 'size', label: '檔案大小', val: '548 KB（pickle 是 1215 KB）', says: '說明了：存法', why: '森林集中放在一個節點裡，所以比 pickle 小一半。它同樣說不出答案一不一樣。' },
  { id: 'quiet', label: '轉換時沒有錯誤訊息', val: '沒有', says: '說明了：轉換跑完了', why: '第 03 節：翻譯出錯時也沒有任何錯誤訊息，答案只是悄悄不一樣。所以「沒報錯」不代表答案一樣。' },
  { id: 'cmp', label: '同一批資料的答案比對', val: '機率最大差異 1.91e-07，類別一致率 100%', says: '說明了：答案一不一樣', why: '同一批 500 列拿去跑 scikit-learn 和 onnxruntime，逐筆對機率和類別（第 03 節）。' },
];
const EV_LABEL = Object.fromEntries(EV.map((e) => [e.id, e.label]));
const EXPS = [3, 4, 5, 6, 7, 8];
const DEF_EXP = 5;
const DIFF = 1.91e-7;
const fmtTol = (e) => `1e-0${e}`;
const tolPass = (e) => DIFF < 10 ** -e;

function verdict2(s) {
  const on = EV.filter((e) => s.ev.includes(e.id)).map((e) => e.id);
  const others = on.filter((id) => id !== 'cmp');
  const hasCmp = on.includes('cmp');
  const tol = fmtTol(s.exp);
  if (!hasCmp) {
    const list = join(others.map((id) => EV_LABEL[id]));
    return {
      key: 'nocmp', tone: 'bad', short: '還說不出答案一樣',
      paras: [
        others.length
          ? `還說不出「兩邊答案一樣」：附上的${list}，說明的都是「怎麼存」或「轉換跑完了」。${others.length >= 3 ? '三樣都附了也一樣。' : ''}`
          : '一樣證據都沒附，當然說不出「兩邊答案一樣」。',
        '第 03 節：翻譯出錯時也沒有錯誤訊息。請他補上同一批資料的答案比對。',
      ],
    };
  }
  if (tolPass(s.exp)) {
    const paras = [`說得出「兩邊答案一樣」：機率最大差異 1.91e-07 小於容許值 ${tol}，類別一致率 100%，比對通過。`];
    if (s.exp < DEF_EXP) paras.push(`這個容許值比第 03 節用的 1e-05 鬆。`);
    else if (s.exp > DEF_EXP) paras.push(`這個容許值比第 03 節用的 1e-05 嚴，還是通過。`);
    if (others.length) paras.push(`另外附的${join(others.map((id) => EV_LABEL[id]))}只是補充，結論靠的是比對。`);
    return { key: 'pass', tone: 'ok', short: '說得出答案一樣（比對通過）', paras };
  }
  return {
    key: 'fail', tone: 'warn', short: '比對沒過，差異只在捨入的量級',
    paras: [
      `比對沒過：機率最大差異 1.91e-07 沒有小於你設的容許值 ${tol}。可是類別一致率還是 100%。`,
      '第 03 節：1e-07 這個量級的差是 float32 的捨入，不是翻譯出錯；真正該警覺的是類別不一致，或誤差跳到 1e-2 等級。容許值要照用途自己定，這時候不能說成「轉壞了」。',
    ],
  };
}

// ───────────── 第 3 件：推論函式 ─────────────
const ERR = {
  shape: 'Invalid rank for input: X Got: 1 Expected: 2',
  type: 'Unexpected input data type. Actual: (tensor(double)) , expected: (tensor(float))',
  cols: 'Got invalid dimensions for input: X … index: 1 Got: 11 Expected: 12',
};
const VIO = { shape: '形狀：單筆沒整理成二維', type: '型別：不是 float32', cols: '欄數：11 欄，不是 12 欄' };
const WAY = { plain: '甲', guard: '乙' };

function run3(way, d) {
  const v = [];
  if (way === 'plain' && d.rows === 'one') v.push('shape');
  if (way === 'plain' && d.dtype === 'f64') v.push('type');
  if (d.cols === 11) v.push('cols');
  return v;
}
const resShort = (v) => (v.length ? '當場報錯' : '回傳機率');
const dataTxt = (d) => `${d.rows === 'one' ? '一次一筆' : '一次 500 列'}、${d.dtype === 'f64' ? 'float64' : 'float32'}、${d.cols} 欄`;

function verdict3(d) {
  const a = run3('plain', d);
  const b = run3('guard', d);
  const short0 = `甲${resShort(a)}、乙${resShort(b)}`;
  if (!a.length && !b.length) {
    const isTest = d.rows === 'many' && d.dtype === 'f32' && d.cols === 12;
    return {
      key: 'same-ok', tone: 'warn', short: `${short0}，分不出甲乙`,
      paras: [`分不出甲乙：這批（${dataTxt(d)}）正好符合合約，兩種寫法都回傳機率。${isTest ? '交回來說「拿 test set 測過都正常」，測的就是這一批。' : ''}`],
    };
  }
  if (a.length && b.length) {
    return {
      key: 'same-bad', tone: 'warn', short: `${short0}，分不出甲乙`,
      paras: [
        `分不出甲乙：兩種寫法都當場報錯。乙的兩行防呆只管型別和形狀，少一欄它也補不回來。${a.length > 1 ? `甲這批同時違反 ${a.length} 條合約。` : ''}`,
        '要分出甲乙，這批資料的欄數得是對的。',
      ],
    };
  }
  const fixed = a.filter((x) => x !== 'cols');
  const fixTxt = fixed.map((x) => (x === 'shape' ? '單筆先整理成二維' : '一律先轉成 float32')).join('、');
  const online = [];
  if (fixed.includes('shape')) online.push('線上 API 是一次來一筆');
  if (fixed.includes('type')) online.push('送進來的型別不一定是 float32');
  return {
    key: 'diff', tone: 'ok', short: `${short0}，分得出甲乙`,
    paras: [
      `分得出甲乙：這批（${dataTxt(d)}），甲當場報錯，乙${fixTxt}，照樣回傳機率。`,
      `${join(online)}，甲上線後每一筆這樣的請求都會失敗；test set 一次 500 列、又是 float32，碰不到這一格。`,
    ],
  };
}

// ───────────── 元件 ─────────────
export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);

  const line = () => h('p', { class: 'ob-line', 'aria-live': 'polite' });
  const setLine = (node, tone, main, sub) => {
    node.className = `ob-line${tone ? ` is-${tone}` : ''}`;
    node.replaceChildren(main, ...(sub ? [h('small', {}, sub)] : []));
  };
  const sumBox = () => h('div', { class: 'ob-sum', role: 'status' });
  const setSum = (box, tone, paras) => {
    box.className = `ob-sum${tone ? ` is-${tone}` : ''}`;
    box.replaceChildren(...paras.filter(Boolean).map((t) => h('p', {}, t)));
  };
  const ctl = (label, ...kids) => h('div', { class: 'ob-ctl' }, h('span', { class: 'ob-ctl-l' }, label), ...kids);
  const justTxt = (prev, cur) => (prev.short === cur.short ? '整體結論跟剛才一樣。' : `剛才：${prev.short}；現在：${cur.short}。`);
  const seg = (items, label, value, onPick) => {
    const g = ctx.lib.choiceGroup(items, { label, variant: 'seg', value, onChange: (id) => { if (id != null) onPick(id); } });
    g.el.classList.add('ob-seg');
    return g;
  };

  function slider({ label, min, max, value, fmt, onInput }) {
    const input = h('input', { type: 'range', class: 'ob-range', min, max, step: 1, value, 'aria-label': label });
    const val = h('span', { class: 'ob-val', 'aria-hidden': 'true' });
    const minus = h('button', { type: 'button', class: 'ac-btn', 'aria-label': `${label}減一格` }, '−');
    const plus = h('button', { type: 'button', class: 'ac-btn', 'aria-label': `${label}加一格` }, '＋');
    const paint = () => {
      const v = Number(input.value);
      val.textContent = fmt(v);
      input.setAttribute('aria-valuetext', fmt(v));
      minus.disabled = v <= min;
      plus.disabled = v >= max;
    };
    const set = (v, fire) => {
      input.value = String(Math.min(max, Math.max(min, v)));
      paint();
      if (fire) onInput(Number(input.value));
    };
    input.addEventListener('input', () => { paint(); onInput(Number(input.value)); });
    minus.addEventListener('click', () => set(Number(input.value) - 1, true));
    plus.addEventListener('click', () => set(Number(input.value) + 1, true));
    paint();
    return { el: h('div', { class: 'ob-rng' }, minus, input, val, plus), set: (v) => set(v, false) };
  }

  function taskList(defs) {
    const done = defs.map(() => false);
    const items = defs.map((d) => {
      const st = h('span', { class: 'ob-st' });
      return { li: h('li', {}, h('span', {}, d), st), st };
    });
    return {
      el: h('ul', { class: 'ob-tasks', 'aria-label': '任務' }, ...items.map((x) => x.li)),
      update(flags) {
        flags.forEach((now, i) => {
          if (now) done[i] = true;
          const { st } = items[i];
          st.className = `ob-st${done[i] ? ' is-ok' : ''}`;
          st.textContent = !done[i] ? '還沒試出來' : (now ? '✓ 現在畫面上就是' : '✓ 剛才試出來過');
        });
      },
      reset() { done.fill(false); },
    };
  }

  // 小題：選項每次打亂；第一次答錯給提示＋看答案；第二次答錯或按看答案才給正解；答案出來後鎖住
  function miniQuiz({ q, options, correct, hint, explain }) {
    const opts = shuffle(options);
    let tries = 0; let picked = []; let locked = false;
    const list = h('ul', { class: 'ob-opts', role: 'group', 'aria-label': '選一個答案' });
    const fb = h('div', { class: 'ob-sum', 'aria-live': 'polite', hidden: true });
    const showBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => finish(null) }, '看答案');
    const btnRow = h('p', { class: 'ob-qbtns', hidden: true }, showBtn);
    const paint = () => {
      list.replaceChildren(...opts.map((o) => h('li', {}, h('button', {
        type: 'button', class: 'ac-btn', 'aria-pressed': String(picked.includes(o.id)),
        disabled: locked || picked.includes(o.id), onclick: () => choose(o.id),
      }, o.text))));
    };
    function finish(lastPick) {
      locked = true;
      btnRow.hidden = true;
      const ok = lastPick != null && lastPick === correct();
      fb.hidden = false;
      fb.className = `ob-sum ${ok ? 'is-ok' : 'is-warn'}`;
      const head = ok ? '✓ 答對了。' : `答案是「${opts.find((o) => o.id === correct()).text}」。`;
      fb.replaceChildren(h('p', {}, h('strong', {}, head)), h('p', {}, explain()));
      paint();
    }
    function choose(id) {
      if (locked) return;
      picked = [...picked, id];
      if (id === correct()) { finish(id); return; }
      tries += 1;
      if (tries >= 2) { finish(id); return; }
      fb.hidden = false;
      fb.className = 'ob-sum is-bad';
      fb.replaceChildren(h('p', {}, h('strong', {}, '還不對。')), h('p', {}, hint(id)));
      btnRow.hidden = false;
      paint();
    }
    const node = h('div', { class: 'ob-qz' }, h('p', { class: 'ob-h' }, '小題'), h('p', {}, q), list, fb, btnRow);
    paint();
    return { el: node, reset() { tries = 0; picked = []; locked = false; fb.hidden = true; btnRow.hidden = true; paint(); } };
  }

  // ═════════ 第 1 件 ═════════
  const S1 = () => ({ m: 'lr', ki: 0, touched: false, last: null, prev: null });
  const s1 = S1();
  const modelPick = seg([{ id: 'lr', label: 'LogisticRegression' }, { id: 'rf', label: 'RandomForest（100 棵樹）' }], '模型', s1.m,
    (id) => { if (id === s1.m) return; s1.prev = verdict1(s1); s1.m = id; s1.touched = true; s1.last = 'm'; draw1(); });
  const line1a = line();
  const rowsS = slider({ label: '一次送幾列', min: 0, max: KS.length - 1, value: s1.ki, fmt: (i) => `${KS[i]} 列`,
    onInput: (i) => { if (i === s1.ki) return; s1.prev = verdict1(s1); s1.ki = i; s1.touched = true; s1.last = 'k'; draw1(); } });
  const line1b = line();
  const sum1 = sumBox();
  const bars1 = h('ul', { class: 'ob-bars', 'aria-label': '各種列數的倍數' });
  const barsHead = h('p', { class: 'ob-card-h' });
  const tasks1 = taskList([
    '調出倍數最大的一格',
    '調出 RandomForest 的倍數比交回來的 LogisticRegression 單筆還小的一格',
  ]);
  const rfBelow = () => KS.filter((k) => k !== 1 && mult('rf', k) < REF);
  const quiz1 = miniQuiz({
    q: `RandomForest 一次送幾列時，倍數會比交回來的 LogisticRegression 單筆（約 ${REF_T} 倍）還小？`,
    options: [
      { id: '10', text: '一次 10 列' },
      { id: '100', text: '一次 100 列' },
      { id: '500', text: '一次 500 列' },
    ],
    correct: () => String(rfBelow()[0]),
    hint: () => '把上面的模型切成 RandomForest，再把列數拉到你選的那一格，看「一次送幾列」下面那一行寫「還小」還是「大」。',
    explain: () => `照上面的實測：RandomForest ${KS.filter((k) => k !== 1).map((k) => `一次 ${k} 列約 ${fmtX(mult('rf', k))} 倍`).join('、')}，只有一次 ${rfBelow()[0]} 列比 LogisticRegression 單筆的約 ${REF_T} 倍還小。同一個檔、同樣轉得對，倍數照樣會變小，因為固定成本被均攤掉了。`,
  });
  const box1 = h('div', { class: 'ob-box' },
    h('p', {}, `你請人把 LogisticRegression 也轉成 ONNX，交回來說：「單筆只快約 ${REF_T} 倍，RandomForest 快了幾百倍，是不是轉壞了？」切換模型、拉拉看一次送幾列，跟交回來的那一格比比看。`),
    h('p', { class: 'ob-fine' }, '毫秒數是開頭那個互動的同一組實測（只有 1、10、100、500 列這四個點），倍數已經算好。'),
    ctl('模型', modelPick.el, line1a),
    ctl('一次送幾列', rowsS.el, line1b),
    sum1,
    h('div', { class: 'ob-card' }, barsHead, bars1, h('p', { class: 'ob-fine' }, '長條是 log 刻度（不用 log，小的那幾根短到看不見）。')),
    h('p', { class: 'ob-h' }, '任務'), tasks1.el, quiz1.el);

  const LOG_MAX = Math.log10(1000);
  const barW = (x) => `${Math.max(2, Math.round((Math.log10(Math.max(1, x)) / LOG_MAX) * 100))}%`;
  function draw1() {
    modelPick.set(s1.m);
    const v = verdict1(s1);
    const just = (k) => (s1.last === k && s1.prev ? justTxt(s1.prev, v) : null);
    setLine(line1a, v.tone, `${MNAME[s1.m]}、一次 ${v.k} 列：快約 ${fmtX(v.x)} 倍，${v.c.txt}。`, just('m'));
    setLine(line1b, v.tone, `一次 ${v.k} 列：scikit-learn ${fmtMs(v.sk)}、onnxruntime ${fmtMs(v.ox)}，快約 ${fmtX(v.x)} 倍，${v.c.txt}。`, just('k'));
    setSum(sum1, v.tone, v.paras);
    barsHead.textContent = `${MNAME[s1.m]}：一次送幾列，快幾倍`;
    bars1.replaceChildren(
      ...KS.map((k) => {
        const x = mult(s1.m, k);
        return h('li', { class: `ob-bar${k === v.k ? ' is-cur' : ''}` },
          h('span', {}, `一次 ${k} 列`),
          h('span', { class: 'ob-bar-t', 'aria-hidden': 'true' }, h('span', { class: 'ob-bar-f', style: `width:${barW(x)}` })),
          h('span', { class: 'ob-bar-v' }, `${fmtX(x)} 倍`));
      }),
      h('li', { class: 'ob-bar' },
        h('span', {}, '交回來的那一格'),
        h('span', { class: 'ob-bar-t', 'aria-hidden': 'true' }, h('span', { class: 'ob-bar-f is-ref', style: `width:${barW(REF)}` })),
        h('span', { class: 'ob-bar-v' }, `${REF_T} 倍`)));
    tasks1.update([
      s1.touched && s1.m === MAX_CELL.m && v.k === MAX_CELL.k,
      s1.touched && s1.m === 'rf' && v.c.key === 'lt',
    ]);
  }

  // ═════════ 第 2 件 ═════════
  const S2 = () => ({ ev: ['node', 'size'], exp: DEF_EXP, touchedEv: false, touchedTol: false, last: null, prev: null });
  const s2 = S2();
  const evBtns = EV.map((e) => h('button', {
    type: 'button', class: 'ac-btn ob-tgl', 'aria-pressed': 'false',
    onclick: () => {
      s2.prev = verdict2(s2);
      s2.ev = s2.ev.includes(e.id) ? s2.ev.filter((x) => x !== e.id) : EV.map((x) => x.id).filter((x) => x === e.id || s2.ev.includes(x));
      s2.touchedEv = true; s2.last = 'ev';
      draw2();
    },
  }, e.label));
  const line2a = line();
  const tolIdx = (e) => EXPS.indexOf(e);
  const tolS = slider({ label: '比對的容許值', min: 0, max: EXPS.length - 1, value: tolIdx(s2.exp), fmt: (i) => fmtTol(EXPS[i]),
    onInput: (i) => { if (EXPS[i] === s2.exp) return; s2.prev = verdict2(s2); s2.exp = EXPS[i]; s2.touchedTol = true; s2.last = 'tol'; draw2(); } });
  const line2b = line();
  const sum2 = sumBox();
  const cards2 = h('ul', { class: 'ob-cards', 'aria-label': '每一樣證據說明了什麼' });
  const tasks2 = taskList([
    '附上節點數、檔案大小、沒有錯誤訊息三樣，但不附答案比對，看結論',
    '調出比對沒過、類別一致率卻還是 100% 的情況',
    '調出說得出「兩邊答案一樣」的證據',
  ]);
  const box2 = h('div', { class: 'ob-box' },
    h('p', {}, '你請人把 100 棵樹的 RandomForest 轉成 ONNX，交回來附上「節點只有 1 個 TreeEnsembleClassifier，檔案 548 KB」。勾勾看交回來附了哪幾樣證據，再調比對的容許值，看什麼時候說得出「兩邊答案一樣」。'),
    h('p', { class: 'ob-fine' }, '四樣都是同一個檔，數字照第 02、03 節的實測；容許值由你設定，照第 03 節的規則判定：機率最大差異小於容許值、類別一致率 100%，才算比對通過。'),
    ctl('交回來附了哪幾樣（可以多選）', h('div', { class: 'ob-tgls', role: 'group', 'aria-label': '交回來附了哪幾樣' }, ...evBtns), line2a),
    ctl('比對的容許值（第 03 節用 1e-05）', tolS.el, line2b),
    sum2, cards2,
    h('p', { class: 'ob-h' }, '任務'), tasks2.el);

  function draw2() {
    evBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(s2.ev.includes(EV[i].id))));
    const v = verdict2(s2);
    const just = (k) => (s2.last === k && s2.prev ? justTxt(s2.prev, v) : null);
    const on = EV.filter((e) => s2.ev.includes(e.id));
    setLine(line2a, v.tone, on.length ? `附了 ${on.length} 樣（${join(on.map((e) => e.label))}）：${v.short}。` : `一樣都沒附：${v.short}。`, just('ev'));
    const tol = fmtTol(s2.exp);
    if (s2.ev.includes('cmp')) {
      const pass = tolPass(s2.exp);
      setLine(line2b, v.tone, `容許值 ${tol}：最大差異 1.91e-07 ${pass ? '小於' : '沒有小於'}它，比對${pass ? '通過' : '沒過'}；類別一致率 100%。${v.short}。`, just('tol'));
    } else {
      setLine(line2b, '', `容許值 ${tol}：沒附答案比對，這一格現在用不到，結論沒變（${v.short}）。`, just('tol'));
    }
    setSum(sum2, v.tone, v.paras);
    cards2.replaceChildren(...EV.map((e) => {
      const has = s2.ev.includes(e.id);
      let tag; let tone;
      if (!has) { tag = '沒附'; tone = ''; } else if (e.id !== 'cmp') { tag = e.says; tone = 'warn'; } else if (tolPass(s2.exp)) { tag = `通過（容許值 ${tol}）`; tone = 'ok'; } else { tag = `沒過（容許值 ${tol}），類別一致率 100%`; tone = 'warn'; }
      return h('li', { class: `ob-card${has ? '' : ' is-off'}` },
        h('span', { class: 'ob-card-h' }, has ? `${e.label}：${e.val}` : `${e.label}（交回來的沒有這一樣）`),
        h('span', { class: `ob-tag${tone ? ` is-${tone}` : ''}` }, tag),
        h('p', {}, e.id === 'cmp' ? `${e.says.replace('說明了：', '這一樣說明的是')}。${e.why}` : e.why));
    }));
    const three = ['node', 'size', 'quiet'].every((id) => s2.ev.includes(id));
    tasks2.update([
      s2.touchedEv && three && !s2.ev.includes('cmp'),
      s2.touchedTol && v.key === 'fail',
      (s2.touchedEv || s2.touchedTol) && v.key === 'pass',
    ]);
  }

  // ═════════ 第 3 件 ═════════
  const S3 = () => ({ rows: 'many', dtype: 'f32', cols: 12, touched: false, last: null, prev: null });
  const s3 = S3();
  const d3 = () => ({ rows: s3.rows, dtype: s3.dtype, cols: s3.cols });
  const change3 = (key, val) => { if (s3[key] === val) return; s3.prev = verdict3(d3()); s3[key] = val; s3.touched = true; s3.last = key; draw3(); };
  const rowsPick = seg([{ id: 'many', label: '一次 500 列' }, { id: 'one', label: '一次一筆（原樣送）' }], '一次送幾列', s3.rows, (id) => change3('rows', id));
  const typePick = seg([{ id: 'f32', label: 'float32' }, { id: 'f64', label: 'float64' }], '型別', s3.dtype, (id) => change3('dtype', id));
  const colsPick = seg([{ id: '12', label: '12 欄' }, { id: '11', label: '11 欄（少一欄）' }], '欄數', String(s3.cols), (id) => change3('cols', Number(id)));
  const line3a = line(); const line3b = line(); const line3c = line();
  const sum3 = sumBox();
  const cards3 = h('ul', { class: 'ob-cards', 'aria-label': '兩種寫法各自回傳什麼' });
  const tasks3 = taskList([
    '調出一批分得出甲乙的資料',
    '調出一批甲乙都當場報錯的資料',
  ]);
  const base3 = { rows: 'many', dtype: 'f32', cols: 12 };
  const quizCases = { one: { ...base3, rows: 'one' }, cols: { ...base3, cols: 11 } };
  const quiz3 = miniQuiz({
    q: '起點那批（一次 500 列、float32、12 欄）分不出甲乙。只改一樣，改成哪一批才分得出？',
    options: [
      { id: 'one', text: '只改成一次一筆' },
      { id: 'cols', text: '只改成少一欄' },
      { id: 'both', text: '兩種改法都分得出' },
    ],
    correct: () => {
      const a = verdict3(quizCases.one).key === 'diff';
      const b = verdict3(quizCases.cols).key === 'diff';
      if (a && b) return 'both';
      return a ? 'one' : 'cols';
    },
    hint: () => '先把上面調回一次 500 列、float32、12 欄，再照你選的只改一樣，看總結寫「分得出」還是「分不出」；另一種改法也試一次。',
    explain: () => {
      const a = verdict3(quizCases.one);
      const b = verdict3(quizCases.cols);
      return `照上面的模擬：改成一次一筆，${a.short}；改成少一欄，${b.short}。乙的兩行防呆管的是型別和形狀，少一欄兩種都補不回來，所以要拿一次一筆（或 float64）的資料去測，才看得出甲會在線上出事。`;
    },
  });
  const box3 = h('div', { class: 'ob-box' },
    h('p', {}, '你請人把 ONNX 模型接進線上 API，交回兩種推論函式（假設）：甲收到什麼就直接送進模型；乙是第 05 節那個先一律轉成 float32、單筆整理成二維的函式。對方說兩種拿 test set 測過都正常。改改看送進去的那批資料，看哪一批才分得出甲乙。'),
    h('p', { class: 'ob-fine' }, '這是簡化的示意，不是實測：照第 05 節的合約（float32、12 欄、二維）推出每一批會怎樣；只違反一條時附上第 05 節的實測錯誤原文，同時違反好幾條時只列出是哪幾條。'),
    ctl('一次送幾列', rowsPick.el, line3a),
    ctl('型別', typePick.el, line3b),
    ctl('欄數', colsPick.el, line3c),
    sum3, cards3,
    h('p', { class: 'ob-h' }, '任務'), tasks3.el, quiz3.el);

  function wayLine(d) {
    const a = run3('plain', d); const b = run3('guard', d);
    return `甲${resShort(a)}、乙${resShort(b)}`;
  }
  function draw3() {
    rowsPick.set(s3.rows); typePick.set(s3.dtype); colsPick.set(String(s3.cols));
    const d = d3();
    const v = verdict3(d);
    const just = (k) => (s3.last === k && s3.prev ? justTxt(s3.prev, v) : null);
    const who = v.key === 'diff' ? '分得出甲乙' : '分不出甲乙';
    setLine(line3a, v.tone, `${s3.rows === 'one' ? '一次一筆，原樣送' : '一次 500 列'}：${wayLine(d)} → ${who}。`, just('rows'));
    setLine(line3b, v.tone, `${s3.dtype === 'f64' ? 'float64' : 'float32'}：${wayLine(d)} → ${who}。`, just('dtype'));
    setLine(line3c, v.tone, `${s3.cols} 欄：${wayLine(d)} → ${who}。`, just('cols'));
    setSum(sum3, v.tone, v.paras);
    cards3.replaceChildren(...['plain', 'guard'].map((way) => {
      const vio = run3(way, d);
      const kids = [
        h('span', { class: 'ob-card-h' }, `${WAY[way]}：${way === 'plain' ? '收到什麼就直接送進模型' : '先轉 float32、單筆整理成二維'}`),
        h('span', { class: `ob-tag ${vio.length ? 'is-bad' : 'is-ok'}` }, resShort(vio)),
      ];
      if (!vio.length) {
        const fixes = [];
        if (way === 'guard' && d.rows === 'one') fixes.push('單筆先整理成二維');
        if (way === 'guard' && d.dtype === 'f64') fixes.push('先轉成 float32');
        kids.push(h('p', {}, fixes.length ? `${join(fixes)}之後才送進去，符合合約。` : '這批本來就符合合約，原樣送進去就能算。'));
      } else if (vio.length === 1) {
        kids.push(h('p', {}, `違反：${VIO[vio[0]]}`), h('p', {}, h('code', {}, ERR[vio[0]])));
      } else {
        kids.push(h('p', {}, `同時違反 ${vio.length} 條：${join(vio.map((x) => VIO[x]))}。`));
      }
      return h('li', { class: `ob-card${vio.length ? ' is-bad' : ''}` }, ...kids);
    }));
    tasks3.update([
      s3.touched && v.key === 'diff',
      s3.touched && v.key === 'same-bad',
    ]);
  }

  // ═════════ 組起來 ═════════
  const boxes = { c1: box1, c2: box2, c3: box3 };
  let cur = 'c1';
  const casePick = ctx.lib.choiceGroup([
    { id: 'c1', label: '第 1 件：倍數小算不算壞' },
    { id: 'c2', label: '第 2 件：一個節點對不對' },
    { id: 'c3', label: '第 3 件：推論函式選哪種' },
  ], { label: '選一件交件', value: cur, onChange: (id) => { if (id == null) return; cur = id; showCase(); } });
  casePick.el.classList.add('ob-cases');
  function showCase() {
    Object.entries(boxes).forEach(([k, b]) => { b.hidden = k !== cur; });
    casePick.set(cur);
  }
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    Object.assign(s1, S1()); Object.assign(s2, S2()); Object.assign(s3, S3());
    rowsS.set(s1.ki); tolS.set(tolIdx(s2.exp));
    [tasks1, tasks2, tasks3, quiz1, quiz3].forEach((x) => x.reset());
    draw1(); draw2(); draw3();
  } }, '全部重來');

  el.append(h('div', { class: 'ob' },
    h('p', { class: 'ob-fine' }, '三件交回來的東西，各自改改看，下面的結果會跟著重算。第 1 件的毫秒數是開頭互動的同一組實測；第 2 件的數字照第 02、03 節；第 3 件是照第 05 節規則推出來的簡化示意，不是實測。'),
    casePick.el, box1, box2, box3,
    h('div', { class: 'ob-foot' }, reset)));
  draw1(); draw2(); draw3();
  showCase();
}
