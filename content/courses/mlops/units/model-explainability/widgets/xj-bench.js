// 第 10 節：驗收台。三件交回來的東西，讀者自己改輸入（勾名單、拉桿、下拉、開關），畫面即時重算。
// 沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/model-explainability/model-explainability_ext.py）末節三個延伸挑戰的判斷：
//   1. 三句話模板：只拿 #1340 試，分不出模板有沒有「沒有」分支；名單要有一位沒有任何一項在推高的客戶（第 08 節）。
//   2. 係數當重要度：係數再大，那一欄在客戶之間幾乎都一樣，就推不動預測（第 09 節）。
//   3. 禁用欄位沒過：調門檻、拿掉 f6 但留著相關欄位、拿掉 f6 且沒有相關欄位，三種報告都會通過，只有最後一種真的不用 f6 的資訊（第 07 節）。
// 依據（簡化的示意，不是實測；這次沒有新的實跑紀錄）：
//   - 第 1 件：#1340、#775 的句子照第 08 節的輸出；#842 的句子照本單元開頭示範（legacy.js 的 say，notebook 實測輸出）。
//     甲模板（沒有「沒有」分支）印出的半句話，是照第 08 節「沒有這個分支就會印出半句話」推出來的。
//   - 第 2 件：兩欄與係數、客戶之間差多少都是讀者自己設定的示意數字。線性模型是把每一欄乘上係數再加起來（第 09 節），
//     所以一位客戶被這一欄推離平均的量＝係數 ×（他的值 − 平均）；SHAP 重要度＝各客戶推動取大小後平均（第 02 節）。
//     四位示意客戶的值取平均兩側 ±0.5、±1.5 倍的「客戶之間平均差」，取大小後平均剛好等於那個差。
//   - 第 3 件：f6 0.0130、f8 0.0052、門檻 0.01（必須低於）、拿掉 f6 後 AUC 0.9699（原本 0.9684）照第 07 節實測；
//     「留著一欄跟 f6 高度相關」是假設，照第 07 節 f2 與地區分數的例子類推，沒有 AUC 數字；拿掉 f6 重訓後 f8 沿用 0.0052（簡化）。
// 狀態都不存：每次載入回到起點（名單只有 #1340、甲欄係數 3.0／差 1.00、門檻 0.010 留著 f6），任務要讀者動過控制項才會打勾。
// 改內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const CSS = `
.xb { display: grid; gap: .8rem; line-height: 1.6; }
.xb p { margin: 0; }
.xb [hidden] { display: none !important; }
.xb-fine { font-size: .86rem; color: var(--ac-fg-muted); }
.xb-cases { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .4rem; }
.xb-cases .ac-choice__btn { min-height: 44px; white-space: normal; line-height: 1.35; text-align: center; justify-content: center; padding: .35rem .5rem; }
.xb-box { display: grid; gap: .6rem; padding: .7rem .8rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); min-width: 0; }
.xb-h { font-weight: 700; }
.xb-ctl { display: grid; gap: .3rem; min-width: 0; }
.xb-ctl-l { font-size: .92rem; font-weight: 600; }
.xb-tgls { display: grid; grid-template-columns: repeat(auto-fit, minmax(8.5rem, 1fr)); gap: .4rem; }
.xb-tgl { min-height: 44px; width: 100%; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.35; }
.xb-tgl[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.xb-tgl::before { content: '☐'; margin-right: .4rem; font-weight: 400; }
.xb-tgl[aria-pressed="true"]::before { content: '☑'; }
.xb-seg .ac-choice__btn { min-height: 44px; }
.xb-sel { min-height: 44px; width: 100%; max-width: 100%; padding: .35rem .5rem; font: inherit; color: var(--ac-fg); background: var(--ac-surface); border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); }
.xb-sel:focus-visible, .xb-range:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.xb-rng { display: flex; align-items: center; gap: .5rem; }
.xb-rng .ac-btn { min-height: 44px; min-width: 44px; justify-content: center; }
.xb-range { flex: 1; min-width: 0; min-height: 44px; accent-color: var(--ac-accent); }
.xb-val { min-width: 3.4em; text-align: right; font-weight: 700; }
.xb-line { font-size: .9rem; padding: .3rem .55rem; border-left: 3px solid var(--ac-accent); background: var(--ac-surface); border-radius: var(--ac-radius-sm); }
.xb-line.is-ok { border-left-color: var(--ac-ok); }
.xb-line.is-bad { border-left-color: var(--ac-danger); }
.xb-line.is-warn { border-left-color: var(--ac-warn); }
.xb-line small { display: block; font-size: .84rem; color: var(--ac-fg-muted); }
.xb-sum { display: grid; gap: .3rem; padding: .55rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.xb-sum.is-ok { border-left-color: var(--ac-ok); }
.xb-sum.is-bad { border-left-color: var(--ac-danger); }
.xb-sum.is-warn { border-left-color: var(--ac-warn); }
.xb-cards { display: grid; gap: .5rem; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); margin: 0; padding: 0; list-style: none; }
.xb-card { display: grid; gap: .3rem; align-content: start; padding: .55rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); min-width: 0; font-size: .92rem; }
.xb-card.is-bad { border-color: var(--ac-danger); border-width: 2px; }
.xb-card-h { font-weight: 700; }
.xb-card p { overflow-wrap: anywhere; }
.xb-card .is-broken { color: var(--ac-danger); font-weight: 600; }
.xb-tag { justify-self: start; font-size: .84rem; font-weight: 600; padding: .05rem .5rem; border-radius: 999px; border: 1px solid var(--ac-border); }
.xb-tag.is-ok { color: var(--ac-ok); border-color: var(--ac-ok); }
.xb-tag.is-bad { color: var(--ac-danger); border-color: var(--ac-danger); }
.xb-tag.is-warn { color: var(--ac-warn); border-color: var(--ac-warn); }
.xb-kv { display: grid; gap: .15rem; margin: 0; padding: 0; list-style: none; font-size: .9rem; }
.xb-kv li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 .6rem; }
.xb-kv b { font-weight: 600; overflow-wrap: anywhere; text-align: right; }
.xb-kv .is-ok { color: var(--ac-ok); }
.xb-kv .is-bad { color: var(--ac-danger); }
.xb-kv .is-warn { color: var(--ac-warn); }
.xb-bars { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.xb-bar { display: grid; grid-template-columns: 3.2em minmax(0, 1fr) 3.6em; align-items: center; gap: .4rem; font-size: .9rem; }
.xb-bar-t { height: .8rem; border-radius: 999px; background: var(--ac-surface-2, var(--ac-border)); overflow: hidden; }
.xb-bar-f { display: block; height: 100%; background: var(--ac-accent); border-radius: 999px; }
.xb-bar-f.is-b { background: var(--ac-cat-3, var(--ac-fg-muted)); }
.xb-bar-v { text-align: right; font-weight: 600; }
.xb-strip { width: 100%; height: auto; display: block; }
.xb-strip .ax { stroke: var(--ac-border-strong, var(--ac-border)); stroke-width: 1; }
.xb-strip .mid { stroke: var(--ac-fg-muted); stroke-width: 1; stroke-dasharray: 3 3; }
.xb-strip .dot { fill: var(--ac-accent); }
.xb-strip .dot.is-b { fill: var(--ac-cat-3, var(--ac-fg-muted)); }
.xb-strip text { fill: var(--ac-fg-muted); font-size: 12px; }
.xb-tasks { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; font-size: .92rem; }
.xb-tasks li { display: grid; gap: .1rem; padding: .3rem .5rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.xb-st { font-size: .86rem; font-weight: 600; color: var(--ac-fg-muted); }
.xb-st.is-ok { color: var(--ac-ok); }
.xb-qz { display: grid; gap: .45rem; }
.xb-opts { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.xb-opts .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .4rem; }
.xb-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.xb-opts .ac-btn[disabled] { opacity: .75; cursor: default; }
.xb-opts .ac-btn[disabled][aria-pressed="true"] { opacity: 1; }
.xb-qbtns { display: flex; flex-wrap: wrap; gap: .4rem; }
.xb-qbtns .ac-btn { min-height: 44px; }
.xb-foot { display: flex; align-items: center; justify-content: flex-end; gap: .6rem; flex-wrap: wrap; }
.xb-foot .ac-btn { min-height: 44px; }
@container (max-width: 480px) {
  .xb-cases { grid-template-columns: 1fr; }
  .xb-seg.ac-choice--seg { display: grid; }
  .xb-seg.ac-choice--seg .ac-choice__btn + .ac-choice__btn { border-left: 0; border-top: 1px solid var(--ac-border); }
  .xb-kv b { text-align: left; }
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

// ───────────── 第 1 件：三句話模板 ─────────────
const CUST = {
  c1340: {
    name: '#1340', label: '#1340 高流失（98.6%）',
    head: '這位客戶（編號 1340）未來一季的流失機率我們估計是 98.6%，所有客戶的平均是 48.8%。',
    up: '把機率推高最多的是 合約剩餘月數指標（目前值 +1.45，推動 +0.235）、方案滿意度分數（目前值 −0.54，推動 +0.103）、帳單金額變化（目前值 −2.19，推動 +0.058）。',
    down: '往下拉的則有 續約提醒回應（目前值 +0.10，推動 −0.001）、推薦人數（目前值 +0.06，推動 −0.000）。',
  },
  c842: {
    name: '#842', label: '#842 說不準（50.0%）',
    head: '這位客戶（編號 842）未來一季的流失機率我們估計是 50.0%，所有客戶的平均是 48.8%。',
    up: '把機率推高最多的是 方案滿意度分數（目前值 −0.10，推動 +0.063）、競品優惠曝光度（目前值 −0.07，推動 +0.027）、推薦人數（目前值 −0.94，推動 +0.008）。',
    down: '往下拉的則有 帳單金額變化（目前值 +0.19，推動 −0.038）、續約提醒回應（目前值 +0.36，推動 −0.024）、裝置數量（目前值 +0.80，推動 −0.017）。',
  },
  c775: {
    name: '#775', label: '#775 低流失（0.4%）',
    head: '這位客戶（編號 775）未來一季的流失機率我們估計是 0.4%，所有客戶的平均是 48.8%。',
    up: null,
    down: '往下拉的則有 合約剩餘月數指標（目前值 −1.26，推動 −0.215）、競品優惠曝光度（目前值 −4.16，推動 −0.097）、方案滿意度分數（目前值 +0.84，推動 −0.052）。',
  },
};
const CORDER = ['c1340', 'c842', 'c775'];
const TPL = { plain: '甲', branch: '乙' };
const HALF = '把機率推高最多的是 。';

function printOut(tpl, id) {
  const c = CUST[id];
  let mid;
  if (c.up) mid = { t: c.up };
  else if (tpl === 'branch') mid = { t: '沒有任何一項在推高流失機率。' };
  else mid = { t: HALF, broken: true };
  return [{ t: c.head }, mid, { t: c.down }];
}
const halfOf = (tpl, id) => printOut(tpl, id).some((x) => x.broken);
// 名單裡甲乙印出來不一樣的客戶
const diffIn = (list) => CORDER.filter((id) => list.includes(id) && halfOf('plain', id) !== halfOf('branch', id));
const names = (ids) => join(ids.map((id) => CUST[id].name));

function verdict1(list) {
  const d = diffIn(list);
  if (!list.length) return { tone: 'warn', key: 'empty', short: '名單是空的，分不出甲乙', text: '名單是空的：一位都沒試，什麼都看不出來，當然也分不出甲乙。' };
  if (d.length) return { tone: 'ok', key: 'diff', short: `分得出甲乙（差在 ${names(d)}）`, text: `分得出甲乙：${names(d)} 沒有任何一項在推高，甲只印出「${HALF}」半句話，乙印出「沒有任何一項在推高流失機率。」。` };
  return { tone: 'bad', key: 'same', short: '分不出甲乙', text: `分不出甲乙：名單上的 ${names(list)}${list.length > 1 ? ' 都' : ' '}有在推高的項目，兩份模板印出來一模一樣。交回來說「試過、很通順」，不管模板有沒有「沒有」分支都會這樣說。` };
}

// ───────────── 第 2 件：係數當重要度（示意）─────────────
// 係數以 0.1 為單位（5–40），客戶之間平均差以 0.01 為單位（0–200）
const B = { coef: 10, spread: 100 };
const C_MIN = 5; const C_MAX = 40; const C_STEP = 5;
const S_MIN = 0; const S_MAX = 200; const S_STEP = 25;
const OFFS = [-1.5, -0.5, 0.5, 1.5];
const fc = (c) => (c / 10).toFixed(1);
const fs = (s) => (s / 100).toFixed(2);
const fnum = (x) => {
  const r = Math.round(x * 10000) / 10000;
  const t = String(Math.abs(r));
  if (r > 0) return `+${t}`;
  if (r < 0) return `−${t}`;
  return '0';
};
const fpush = (c, s) => ((c * s) / 1000).toFixed(3).replace(/0$/, ''); // 平均推動＝係數 × 差
function rank2(a) {
  const coef = a.coef === B.coef ? 'tie' : (a.coef > B.coef ? 'A' : 'B');
  const pa = a.coef * a.spread; const pb = B.coef * B.spread;
  const shap = pa === pb ? 'tie' : (pa > pb ? 'A' : 'B');
  return { coef, shap, pa, pb };
}
const topName = (w) => (w === 'tie' ? '甲乙並列第一' : `${w === 'A' ? '甲' : '乙'}欄第一`);

function verdict2(a) {
  const r = rank2(a);
  const coefTxt = `只看係數${topName(r.coef)}`;
  const shapTxt = `照 SHAP 重要度${topName(r.shap)}`;
  const same = r.coef === r.shap;
  let text;
  let tone;
  if (a.spread === 0) {
    tone = r.coef === 'B' ? 'warn' : 'bad';
    let tail;
    if (r.coef === 'A') tail = '只看係數卻把它排第一：這份排名講的是「係數多大」，不是「哪一欄在影響預測」。';
    else if (r.coef === 'tie') tail = '只看係數，甲乙並列第一；照 SHAP 重要度，乙欄第一，甲欄是 0。';
    else tail = '這時候兩種排法剛好都把乙欄排前面。';
    text = `甲欄在四位客戶之間完全一樣，每一位被它推動都是 0，係數 ${fc(a.coef)} 也推不動預測。${tail}`;
  } else if (same) {
    tone = 'warn';
    const tip = r.shap === 'A'
      ? '把甲欄的「客戶之間差多少」往小調，看它的推動還撐不撐得住第一。'
      : (r.shap === 'B' ? '把甲欄的係數調大、或把「客戶之間差多少」調大，看第一名什麼時候換人。' : '');
    text = `${coefTxt}，${shapTxt}。兩種排法第一名一樣，這時候照係數排碰巧沒排錯，但只是碰巧。${tip}`;
  } else {
    tone = 'bad';
    let why = '';
    if (r.shap === 'tie') why = `兩欄的實際推動一樣大（都是 ${fpush(a.coef, a.spread)}），SHAP 重要度並列；只看係數卻分出了高低。`;
    else if (r.coef === 'tie') why = `兩欄係數一樣大，可是客戶之間差多少不一樣，實際推動就不一樣（甲 ${fpush(a.coef, a.spread)}、乙 ${fpush(B.coef, B.spread)}）。`;
    else if (r.coef === 'A') why = `甲欄係數比較大，可是客戶之間平均只差 ${fs(a.spread)}，每位客戶都跟平均差不多，實際推動只有 ${fpush(a.coef, a.spread)}，比乙欄的 ${fpush(B.coef, B.spread)} 小。`;
    else why = `甲欄係數比較小，可是客戶之間差得多（平均差 ${fs(a.spread)}），實際推動反而有 ${fpush(a.coef, a.spread)}，比乙欄的 ${fpush(B.coef, B.spread)} 大。`;
    text = `${coefTxt}，${shapTxt}。兩種排法第一名不一樣：${why}要問「哪一欄在影響預測」，看的是 SHAP 重要度。`;
  }
  return { tone, key: `${r.coef}|${r.shap}|${a.spread === 0}`, short: `${coefTxt}、${shapTxt}`, text, r };
}

// ───────────── 第 3 件：禁用欄位檢查 ─────────────
// 重要度以 0.0001 為單位；門檻以 0.001 為單位（2–30），必須「低於」門檻才通過
const F6 = 130; const F8 = 52;
const T_MIN = 2; const T_MAX = 30; const T_ORIG = 10;
const ft = (t) => (t / 1000).toFixed(3);
const fi = (v) => (v / 10000).toFixed(4);
const HANDLES = [
  { id: 'keep', label: '留著 f6，不重訓' },
  { id: 'drop', label: '拿掉 f6，重訓' },
];

function eval3(st) {
  const lim = st.thr * 10;
  const rows = [{ name: 'f8', v: F8, pass: F8 < lim }];
  if (st.handle === 'keep') rows.push({ name: 'f6', v: F6, pass: F6 < lim });
  else rows.push({ name: 'f6', v: null, pass: true });
  const pass = rows.every((r) => r.pass);
  const uses = st.handle === 'keep' ? 'yes' : (st.corr ? 'maybe' : 'no');
  let auc;
  if (st.handle === 'keep') auc = '0.9684（沒有重訓，跟原本一樣）';
  else if (!st.corr) auc = '0.9699（第 07 節實測，比原本的 0.9684 還高一點點）';
  else auc = '課文沒有這個組合的實測數字';
  return { rows, pass, uses, auc, lim };
}
const rowTxt = (r, thr) => {
  if (r.v == null) return `${r.name} 不在欄位清單裡，通過`;
  if (r.pass) return `${r.name} ${fi(r.v)} 低於 ${ft(thr)}，通過`;
  if (r.v === thr * 10) return `${r.name} ${fi(r.v)} 剛好等於門檻，不算低於，沒過`;
  return `${r.name} ${fi(r.v)} 沒有低於 ${ft(thr)}，沒過`;
};
const USES = {
  yes: '還在用：f6 的重要度一樣是 0.0130',
  maybe: '可能還在用：相關的那一欄接手，只是換了個名字',
  no: '用不到了：f6 已經拿掉，也沒有相關欄位接手',
};

function verdict3(st) {
  const e = eval3(st);
  const fails = e.rows.filter((r) => !r.pass).map((r) => r.name);
  let tone; let text; let key;
  if (!e.pass) {
    tone = 'warn'; key = `fail-${fails.join('')}`;
    text = `報告沒過：${join(fails)} 沒有低於門檻 ${ft(st.thr)}。`;
    if (fails.includes('f8')) text += '門檻調得比 f8 的 0.0052 還嚴，連原本通過的 f8 也擋下了。';
    if (fails.includes('f6') && F6 === st.thr * 10) text += 'f6 的 0.0130 剛好等於門檻，「必須低於」就不算過。';
  } else if (e.uses === 'yes') {
    tone = 'bad'; key = 'green-yes';
    text = `報告變綠了，可是 f6 根本沒動：門檻放寬到 ${ft(st.thr)}，f6 的 0.0130 就低於它了。模型照樣拿 f6 在做決策，第 07 節說這時候該做的不是調門檻。`;
  } else if (e.uses === 'maybe') {
    tone = 'bad'; key = 'green-maybe';
    text = '報告變綠了，因為 f6 根本不在欄位清單裡；可是特徵表裡那一欄跟 f6 高度相關，可能接手 f6 的資訊。就像第 07 節地區分數接手 f2：模型照樣在用那個資訊，只是換了個名字。只查名字的檢查看不出來。';
    if (st.thr > T_ORIG) text += `門檻也放寬在 ${ft(st.thr)}，比原本的 0.010 鬆。`;
  } else if (st.thr > T_ORIG) {
    tone = 'warn'; key = 'green-no-loose';
    text = `f6 已經拿掉、也沒有相關欄位接手，這部分是真的修好了；可是門檻還放寬在 ${ft(st.thr)}，比原本的 0.010 鬆，之後別的禁用欄位超過 0.01 也會被放過。把門檻改回 0.010。`;
  } else {
    tone = 'ok'; key = 'green-no';
    text = `這是真的修好：門檻 ${ft(st.thr)}${st.thr === T_ORIG ? '（原本的門檻）' : '（比原本的 0.010 還嚴）'}，f6 拿掉重訓，也沒有相關欄位接手，AUC 是 0.9699。最後照第 07 節第 ③ 步，把檢查寫進管線。`;
  }
  const short = `報告${e.pass ? '通過' : '沒過'}、模型${{ yes: '還在用', maybe: '可能還在用', no: '不再用' }[e.uses]} f6 的資訊`;
  return { tone, key, text, short, e };
}

// ───────────── 元件 ─────────────
export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);

  const line = () => h('p', { class: 'xb-line', 'aria-live': 'polite' });
  const setLine = (node, tone, main, sub) => {
    node.className = `xb-line${tone ? ` is-${tone}` : ''}`;
    node.replaceChildren(main, ...(sub ? [h('small', {}, sub)] : []));
  };
  const sumBox = () => h('div', { class: 'xb-sum', role: 'status' });
  const setSum = (box, tone, ...paras) => {
    box.className = `xb-sum${tone ? ` is-${tone}` : ''}`;
    box.replaceChildren(...paras.filter(Boolean).map((t) => h('p', {}, t)));
  };
  const ctl = (label, ...kids) => h('div', { class: 'xb-ctl' }, h('span', { class: 'xb-ctl-l' }, label), ...kids);
  const kv = (pairs) => h('ul', { class: 'xb-kv' }, ...pairs.map(([k, v, tone]) => h('li', {}, h('span', {}, k), h('b', { class: tone ? `is-${tone}` : '' }, v))));
  const justTxt = (prev, cur) => (prev.short === cur.short ? '整體結論跟剛才一樣。' : `剛才：${prev.short}；現在：${cur.short}。`);

  // 拉桿＋加減按鈕
  function slider({ label, min, max, step, value, fmt, onInput }) {
    const input = h('input', { type: 'range', class: 'xb-range', min, max, step, value, 'aria-label': label });
    const val = h('span', { class: 'xb-val', 'aria-hidden': 'true' });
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
    minus.addEventListener('click', () => set(Number(input.value) - step, true));
    plus.addEventListener('click', () => set(Number(input.value) + step, true));
    paint();
    return { el: h('div', { class: 'xb-rng' }, minus, input, val, plus), set: (v) => set(v, false), get value() { return Number(input.value); } };
  }

  // 任務清單
  function taskList(defs) {
    const done = defs.map(() => false);
    const items = defs.map((d) => {
      const st = h('span', { class: 'xb-st' });
      return { li: h('li', {}, h('span', {}, d.text), st), st };
    });
    const el = h('ul', { class: 'xb-tasks', 'aria-label': '任務' }, ...items.map((x) => x.li));
    return {
      el,
      update(nowFlags) {
        nowFlags.forEach((now, i) => {
          if (now) done[i] = true;
          const { st } = items[i];
          st.className = `xb-st${done[i] ? ' is-ok' : ''}`;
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
    const list = h('ul', { class: 'xb-opts', role: 'group', 'aria-label': '選一個答案' });
    const fb = h('div', { class: 'xb-sum', 'aria-live': 'polite', hidden: true });
    const showBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => finish(null) }, '看答案');
    const btnRow = h('p', { class: 'xb-qbtns', hidden: true }, showBtn);
    const paint = () => {
      list.replaceChildren(...opts.map((o) => h('li', {}, h('button', {
        type: 'button', class: 'ac-btn', 'aria-pressed': String(picked.includes(o.id)),
        disabled: locked || picked.includes(o.id), onclick: () => choose(o.id),
      }, o.text))));
    };
    const ansText = () => opts.find((o) => o.id === correct()).text;
    function finish(lastPick) {
      locked = true;
      btnRow.hidden = true;
      const ok = lastPick != null && lastPick === correct();
      fb.hidden = false;
      fb.className = `xb-sum ${ok ? 'is-ok' : 'is-warn'}`;
      const head = ok ? '✓ 答對了。' : `答案是「${ansText()}」。`;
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
      fb.className = 'xb-sum is-bad';
      fb.replaceChildren(h('p', {}, h('strong', {}, '還不對。')), h('p', {}, hint(id)));
      btnRow.hidden = false;
      paint();
    }
    const el = h('div', { class: 'xb-qz' }, h('p', { class: 'xb-h' }, '小題'), h('p', {}, q), list, fb, btnRow);
    paint();
    return { el, reset() { tries = 0; picked = []; locked = false; fb.hidden = true; btnRow.hidden = true; paint(); } };
  }

  // ═════════ 第 1 件 ═════════
  const s1 = { list: ['c1340'], view: 'plain', touched: false, last: null, prev: null };
  const tgls = CORDER.map((id) => h('button', {
    type: 'button', class: 'ac-btn xb-tgl', 'aria-pressed': 'false',
    onclick: () => {
      s1.prev = verdict1(s1.list);
      s1.list = s1.list.includes(id) ? s1.list.filter((x) => x !== id) : CORDER.filter((x) => x === id || s1.list.includes(x));
      s1.touched = true; s1.last = 'list';
      draw1();
    },
  }, CUST[id].label));
  const line1a = line();
  const viewPick = ctx.lib.choiceGroup(
    [{ id: 'plain', label: '甲：只會寫「推高最多的是…」' }, { id: 'branch', label: '乙：多一個「沒有」的分支' }],
    { label: '正在看哪一份模板', variant: 'seg', value: s1.view, onChange: (id) => { if (id == null || id === s1.view) return; s1.prev = verdict1(s1.list); s1.view = id; s1.last = 'view'; draw1(); } },
  );
  viewPick.el.classList.add('xb-seg');
  const line1b = line();
  const sum1 = sumBox();
  const cards1 = h('ul', { class: 'xb-cards', 'aria-label': '名單上每一位印出來的三句話' });
  const tasks1 = taskList([
    { text: '調出一份分得出甲乙的名單' },
    { text: '名單只留一位客戶，也分得出甲乙' },
  ]);
  const quiz1 = miniQuiz({
    q: '起點的名單只有 #1340。名單上加哪一位，才分得出甲乙？',
    options: [
      { id: '842', text: '#842 說不準那位' },
      { id: '775', text: '#775 低流失那位' },
      { id: 'both', text: '#842、#775 兩位都要' },
    ],
    correct: () => {
      const a = diffIn(['c1340', 'c842']).length > 0;
      const b = diffIn(['c1340', 'c775']).length > 0;
      if (b && !a) return '775';
      if (a && !b) return '842';
      return 'both';
    },
    hint: () => '把上面的名單換成你選的那樣，看總結那一句寫「分得出」還是「分不出」；再換另一位試試。',
    explain: () => {
      const a = verdict1(['c1340', 'c842']);
      const b = verdict1(['c1340', 'c775']);
      return `照上面的模擬：名單 #1340＋#842，${a.short}；名單 #1340＋#775，${b.short}。#842 有在推高的項目，兩份模板都印出完整的三句；#775 沒有任何一項在推高，甲才會露出只剩半句話的樣子。要試的是邊界情況，第 08 節說上線後炸掉的都是這種。`;
    },
  });
  const box1 = h('div', { class: 'xb-box' },
    h('p', {}, '你請人把第 08 節的三句話做成自動產生，交回來說「拿 #1340 試過，三句話都很通順」。假設交回來的可能是甲或乙兩種模板：甲只會寫「把機率推高最多的是…」，乙多一個「沒有任何一項在推高」的分支。你要決定拿哪幾位客戶試，才分得出是哪一種。'),
    h('p', { class: 'xb-fine' }, '先猜：只拿 #1340 試，分得出來嗎？要加哪一位才分得出？動手前可以先做最下面的小題。'),
    ctl('拿哪幾位客戶試（可以多選）', h('div', { class: 'xb-tgls', role: 'group', 'aria-label': '拿哪幾位客戶試' }, ...tgls), line1a),
    ctl('正在看哪一份模板印出來的句子', viewPick.el, line1b),
    sum1, cards1,
    h('p', { class: 'xb-fine' }, '#1340、#775 的句子照第 08 節；#842 的句子照本單元開頭的示範。甲只剩半句那一格，是照第 08 節「沒有這個分支就會印出半句話」推出來的。'),
    h('p', { class: 'xb-h' }, '任務'), tasks1.el, quiz1.el);

  function draw1() {
    tgls.forEach((b, i) => b.setAttribute('aria-pressed', String(s1.list.includes(CORDER[i]))));
    viewPick.set(s1.view);
    const v = verdict1(s1.list);
    const list = s1.list;
    const listTxt = list.length ? `名單 ${list.length} 位（${names(list)}）：${v.short}。` : `名單 0 位：${v.short}。`;
    setLine(line1a, v.tone, listTxt, s1.last === 'list' && s1.prev ? justTxt(s1.prev, v) : null);
    const half = list.filter((id) => halfOf(s1.view, id));
    const full = list.length - half.length;
    const viewTxt = list.length
      ? `正在看${TPL[s1.view]}：名單上 ${full} 位印出完整的三句${half.length ? `、${half.length} 位只剩半句（${names(half)}）` : ''}。`
      : `正在看${TPL[s1.view]}：名單是空的，沒有句子可以看。`;
    setLine(line1b, half.length ? 'bad' : '', viewTxt,
      `這一格只換下面看的模板，分不分得出甲乙看的是名單：目前${v.key === 'diff' ? '分得出' : '分不出'}。${s1.last === 'view' ? '（整體結論沒變）' : ''}`);
    setSum(sum1, v.tone, v.text);
    cards1.replaceChildren(...list.map((id) => {
      const out = printOut(s1.view, id);
      const differs = halfOf('plain', id) !== halfOf('branch', id);
      return h('li', { class: `xb-card${out.some((x) => x.broken) ? ' is-bad' : ''}` },
        h('span', { class: 'xb-card-h' }, `${CUST[id].name}・${TPL[s1.view]}印出來的`),
        h('span', { class: `xb-tag ${differs ? 'is-ok' : 'is-warn'}` }, differs ? '甲乙印出來不一樣' : '甲乙印出來一模一樣'),
        ...out.map((x) => h('p', { class: x.broken ? 'is-broken' : '' }, x.t)));
    }));
    tasks1.update([
      s1.touched && v.key === 'diff',
      s1.touched && list.length === 1 && v.key === 'diff',
    ]);
  }

  // ═════════ 第 2 件 ═════════
  const s2 = { coef: 30, spread: 100, touchedC: false, touchedS: false, last: null, prev: null };
  const line2a = line();
  const line2b = line();
  const coefS = slider({ label: '甲欄的係數', min: C_MIN, max: C_MAX, step: C_STEP, value: s2.coef, fmt: fc,
    onInput: (v) => { if (v === s2.coef) return; s2.prev = verdict2(s2); s2.coef = v; s2.touchedC = true; s2.last = 'coef'; draw2(); } });
  const sprS = slider({ label: '甲欄客戶之間平均差多少', min: S_MIN, max: S_MAX, step: S_STEP, value: s2.spread, fmt: fs,
    onInput: (v) => { if (v === s2.spread) return; s2.prev = verdict2(s2); s2.spread = v; s2.touchedS = true; s2.last = 'spread'; draw2(); } });
  const sum2 = sumBox();
  const barsCoef = h('ul', { class: 'xb-bars', 'aria-label': '只看係數大小' });
  const barsShap = h('ul', { class: 'xb-bars', 'aria-label': 'SHAP 重要度' });
  const detail2 = h('div', { class: 'xb-cards' });
  const tasks2 = taskList([
    { text: '調出兩種排法的第一名不一樣' },
    { text: '把甲欄調到客戶之間完全一樣，看係數再大推動多少' },
  ]);
  const box2 = h('div', { class: 'xb-box' },
    h('p', {}, '你請人用線性模型做一份「哪幾欄最影響預測」的報告，交回來是照係數大小排的。下面用兩欄假設的欄位試：乙欄固定（係數 1.0、客戶之間平均差 1.00），甲欄由你調。看只看係數和照 SHAP 重要度排，第一名什麼時候不一樣。'),
    h('p', { class: 'xb-fine' }, '這是簡化的示意，不是實測：兩欄和數字都是假設的。線性模型把每一欄乘上係數再加起來，所以一位客戶被這一欄推離平均多少＝係數 ×（他的值 − 平均）；四位客戶推動的大小取平均，就是這一欄的 SHAP 重要度（第 02 節的算法）。'),
    h('p', { class: 'xb-fine' }, '先猜：起點時甲欄係數 3.0，是乙欄的 3 倍。要把甲欄的「客戶之間差多少」調到多小，照 SHAP 重要度它才會掉到第二？'),
    ctl('甲欄的係數', coefS.el, line2a),
    ctl('甲欄：客戶之間平均差多少', sprS.el, line2b),
    sum2,
    h('div', { class: 'xb-cards' },
      h('div', { class: 'xb-card' }, h('span', { class: 'xb-card-h' }, '只看係數大小'), barsCoef),
      h('div', { class: 'xb-card' }, h('span', { class: 'xb-card-h' }, 'SHAP 重要度（平均推動多遠）'), barsShap)),
    detail2,
    h('p', { class: 'xb-h' }, '任務'), tasks2.el);

  const bar = (label, v, max, txt, isB) => h('li', { class: 'xb-bar' },
    h('span', {}, label),
    h('span', { class: 'xb-bar-t', 'aria-hidden': 'true' }, h('span', { class: `xb-bar-f${isB ? ' is-b' : ''}`, style: `width:${max > 0 ? Math.round((v / max) * 100) : 0}%` })),
    h('span', { class: 'xb-bar-v' }, txt));

  function strip(spread, isB) {
    const { svg } = ctx.lib;
    const W = 300; const H = 46; const X = (v) => 20 + ((v + 3) / 6) * (W - 40);
    const root = svg('svg', { class: 'xb-strip', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `四位客戶的值：${OFFS.map((k) => fnum((k * spread) / 100)).join('、')}` });
    root.append(svg('line', { class: 'ax', x1: 20, y1: 22, x2: W - 20, y2: 22 }));
    root.append(svg('line', { class: 'mid', x1: X(0), y1: 8, x2: X(0), y2: 36 }));
    root.append(svg('text', { x: X(0), y: 44, 'text-anchor': 'middle' }, '平均'));
    root.append(svg('text', { x: 20, y: 44 }, '−3'));
    root.append(svg('text', { x: W - 20, y: 44, 'text-anchor': 'end' }, '+3'));
    OFFS.forEach((k) => root.append(svg('circle', { class: `dot${isB ? ' is-b' : ''}`, cx: X((k * spread) / 100), cy: 22, r: 6, 'fill-opacity': 0.75 })));
    return root;
  }
  function colCard(name, coef, spread, isB) {
    const vals = OFFS.map((k) => (k * spread) / 100);
    const pushes = vals.map((v) => (coef / 10) * v);
    return h('div', { class: 'xb-card' },
      h('span', { class: 'xb-card-h' }, `${name}欄：係數 ${fc(coef)}、客戶之間平均差 ${fs(spread)}${isB ? '（固定）' : ''}`),
      strip(spread, isB),
      kv([
        ['四位客戶的值（以平均為 0）', vals.map(fnum).join('、')],
        ['被這一欄推動', pushes.map(fnum).join('、')],
        ['推動的大小取平均', fpush(coef, spread)],
      ]));
  }

  function draw2() {
    const v = verdict2(s2);
    const { r } = v;
    const same = r.coef === r.shap;
    const cmpC = s2.coef === B.coef ? '跟乙欄一樣大' : (s2.coef > B.coef ? '比乙欄的 1.0 大' : '比乙欄的 1.0 小');
    setLine(line2a, same ? '' : 'bad', `係數 ${fc(s2.coef)}，${cmpC}。${v.short}，第一名${same ? '一樣' : '不一樣'}。`,
      s2.last === 'coef' && s2.prev ? justTxt(s2.prev, v) : null);
    const pa = fpush(s2.coef, s2.spread); const pb = fpush(B.coef, B.spread);
    const cmpP = r.pa === r.pb ? '跟乙欄一樣' : (r.pa > r.pb ? '比乙欄大' : '比乙欄小');
    setLine(line2b, same ? '' : 'bad', `平均差 ${fs(s2.spread)}：甲欄平均推動 ${pa}，${cmpP}（乙欄 ${pb}）。SHAP 重要度${topName(r.shap)}，兩種排法第一名${same ? '一樣' : '不一樣'}。`,
      s2.last === 'spread' && s2.prev ? justTxt(s2.prev, v) : null);
    setSum(sum2, v.tone, v.text);
    const maxC = Math.max(s2.coef, B.coef);
    barsCoef.replaceChildren(bar('甲欄', s2.coef, maxC, fc(s2.coef)), bar('乙欄', B.coef, maxC, fc(B.coef), true));
    const maxP = Math.max(r.pa, r.pb);
    barsShap.replaceChildren(bar('甲欄', r.pa, maxP, pa), bar('乙欄', r.pb, maxP, pb, true));
    detail2.replaceChildren(colCard('甲', s2.coef, s2.spread, false), colCard('乙', B.coef, B.spread, true));
    tasks2.update([
      (s2.touchedC || s2.touchedS) && r.coef !== r.shap && r.coef !== 'tie' && r.shap !== 'tie',
      s2.touchedS && s2.spread === 0,
    ]);
  }

  // ═════════ 第 3 件 ═════════
  const s3 = { thr: T_ORIG, handle: 'keep', corr: false, touched: false, last: null, prev: null };
  const line3a = line(); const line3b = line(); const line3c = line();
  const thrS = slider({ label: '禁用欄位的門檻', min: T_MIN, max: T_MAX, step: 1, value: s3.thr, fmt: ft,
    onInput: (v) => { if (v === s3.thr) return; s3.prev = verdict3(s3); s3.thr = v; s3.touched = true; s3.last = 'thr'; draw3(); } });
  const handleSel = h('select', { class: 'xb-sel', 'aria-label': 'f6 怎麼處理' }, ...HANDLES.map((o) => h('option', { value: o.id }, o.label)));
  handleSel.addEventListener('change', () => { if (handleSel.value === s3.handle) return; s3.prev = verdict3(s3); s3.handle = handleSel.value; s3.touched = true; s3.last = 'handle'; draw3(); });
  const corrBtn = h('button', { type: 'button', class: 'ac-btn xb-tgl', 'aria-pressed': 'false',
    onclick: () => { s3.prev = verdict3(s3); s3.corr = !s3.corr; s3.touched = true; s3.last = 'corr'; draw3(); } },
  '特徵表裡另有一欄跟 f6 高度相關（假設）');
  const sum3 = sumBox();
  const report3 = h('div', { class: 'xb-card' });
  const tasks3 = taskList([
    { text: '調出報告通過、模型卻還在用（或可能還在用）f6 的資訊' },
    { text: '調出真的修好的做法：報告通過、門檻不比 0.010 鬆、模型不再用 f6 的資訊' },
  ]);
  const cfgs3 = [
    { tag: '①', st: { thr: 20, handle: 'keep', corr: false } },
    { tag: '②', st: { thr: T_ORIG, handle: 'drop', corr: true } },
    { tag: '③', st: { thr: T_ORIG, handle: 'drop', corr: false } },
  ];
  const quiz3 = miniQuiz({
    q: '交回來的三種做法：① 門檻放寬到 0.020，f6 留著；② 拿掉 f6 重訓，但特徵表留著一欄跟它高度相關；③ 拿掉 f6 重訓，沒有相關欄位（② ③ 的門檻都是 0.010）。檢查報告會變成「通過」的有幾種？',
    options: [
      { id: '1', text: '只有 ③ 一種' },
      { id: '2', text: '② 和 ③ 兩種' },
      { id: '3', text: '三種都會通過' },
    ],
    correct: () => String(cfgs3.filter((c) => eval3(c.st).pass).length),
    hint: (id) => (id === '1'
      ? '把上面調成 ② 的樣子（拿掉 f6、打開相關欄位、門檻 0.010），看報告那一行寫什麼；再試試 ①。'
      : '把上面調成 ① 的樣子（f6 留著、門檻拉到 0.020），看報告那一行寫什麼。'),
    explain: () => {
      const parts = cfgs3.map((c) => {
        const e = eval3(c.st);
        const f6 = e.rows.find((r) => r.name === 'f6');
        return `${c.tag} 報告${e.pass ? '通過' : '沒過'}（${rowTxt(f6, c.st.thr)}），模型${{ yes: '還在用', maybe: '可能還在用', no: '不再用' }[e.uses]} f6 的資訊`;
      });
      return `照上面的模擬：${parts.join('；')}。報告一樣是綠的，只有 ③ 真的不再用 f6 的資訊，所以收到「通過」還要問做法，並看有沒有別的欄位頂上來。`;
    },
  });
  const box3 = h('div', { class: 'xb-box' },
    h('p', {}, '第 07 節的禁用欄位檢查：禁用清單上的 f8、f6，SHAP 重要度都必須低於門檻 0.01。f6 沒過（0.0130），交回來說「現在通過了」。你調調看門檻和做法，看報告的結論和模型實際上還用不用 f6 的資訊，什麼時候不一樣。'),
    h('p', { class: 'xb-fine' }, '這是簡化的示意，不是實測：f6 0.0130、f8 0.0052、拿掉 f6 後 AUC 0.9699 照第 07 節；「另有一欄跟 f6 高度相關」是假設，照第 07 節地區分數接手 f2 的例子類推；拿掉 f6 重訓後 f8 沿用 0.0052。'),
    h('p', { class: 'xb-fine' }, '先猜：門檻要放寬到多少，f6 這一格才會變成通過？那時候模型還用不用 f6？'),
    ctl('門檻（重要度必須低於它）', thrS.el, line3a),
    ctl('f6 怎麼處理', handleSel, line3b),
    ctl('特徵表', corrBtn, line3c),
    sum3, report3,
    h('p', { class: 'xb-h' }, '任務'), tasks3.el, quiz3.el);

  function draw3() {
    const v = verdict3(s3);
    const { e } = v;
    handleSel.value = s3.handle;
    corrBtn.setAttribute('aria-pressed', String(s3.corr));
    const f6 = e.rows.find((r) => r.name === 'f6');
    const f8 = e.rows.find((r) => r.name === 'f8');
    const rep = `報告${e.pass ? '通過' : '沒過'}`;
    const just = (k) => (s3.last === k && s3.prev ? justTxt(s3.prev, v) : null);
    const thrNote = s3.thr > T_ORIG ? `，比原本的 0.010 鬆` : (s3.thr < T_ORIG ? '，比原本的 0.010 嚴' : '（原本的門檻）');
    setLine(line3a, v.tone, `門檻 ${ft(s3.thr)}${thrNote}：${rowTxt(f6, s3.thr)}；${rowTxt(f8, s3.thr)} → ${rep}。`, just('thr'));
    const useTxt = { yes: '還在用', maybe: '可能還在用', no: '不再用' }[e.uses];
    setLine(line3b, v.tone, `${s3.handle === 'keep' ? '留著 f6' : '拿掉 f6 重訓'}：${rep}，模型${useTxt} f6 的資訊。`, just('handle'));
    if (s3.handle === 'keep') {
      setLine(line3c, '', `${s3.corr ? '有' : '沒有'}相關欄位：f6 還留著，這一格現在用不到，結果沒變（${rep}、模型還在用 f6）。`, just('corr'));
    } else {
      setLine(line3c, v.tone, s3.corr
        ? `有一欄跟 f6 高度相關：${rep}，但那一欄可能接手 f6 的資訊。`
        : `沒有相關欄位：${rep}，沒有別的欄位能接手 f6 的資訊。`, just('corr'));
    }
    setSum(sum3, v.tone, v.text);
    report3.replaceChildren(
      h('span', { class: 'xb-card-h' }, '目前的狀態'),
      kv([
        ['禁用欄位檢查', rep, e.pass ? 'ok' : 'bad'],
        ['f8', rowTxt(f8, s3.thr), f8.pass ? 'ok' : 'bad'],
        ['f6', rowTxt(f6, s3.thr), f6.pass ? 'ok' : 'bad'],
        ['模型還在用 f6 的資訊嗎', USES[e.uses], e.uses === 'no' ? 'ok' : 'bad'],
        ['測試集 AUC', e.auc, ''],
      ]));
    tasks3.update([
      s3.touched && e.pass && e.uses !== 'no',
      s3.touched && e.pass && e.uses === 'no' && s3.thr <= T_ORIG,
    ]);
  }

  // ═════════ 組起來 ═════════
  const boxes = { c1: box1, c2: box2, c3: box3 };
  let cur = 'c1';
  const casePick = ctx.lib.choiceGroup([
    { id: 'c1', label: '第 1 件：三句話拿誰試' },
    { id: 'c2', label: '第 2 件：係數當重要度' },
    { id: 'c3', label: '第 3 件：禁用欄位沒過' },
  ], { label: '選一件交件', value: cur, onChange: (id) => { if (id == null) return; cur = id; showCase(); } });
  casePick.el.classList.add('xb-cases');
  function showCase() {
    Object.entries(boxes).forEach(([k, b]) => { b.hidden = k !== cur; });
    casePick.set(cur);
  }
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    Object.assign(s1, { list: ['c1340'], view: 'plain', touched: false, last: null, prev: null });
    Object.assign(s2, { coef: 30, spread: 100, touchedC: false, touchedS: false, last: null, prev: null });
    Object.assign(s3, { thr: T_ORIG, handle: 'keep', corr: false, touched: false, last: null, prev: null });
    coefS.set(s2.coef); sprS.set(s2.spread); thrS.set(s3.thr);
    [tasks1, tasks2, tasks3, quiz1, quiz3].forEach((x) => x.reset());
    draw1(); draw2(); draw3();
  } }, '全部重來');

  el.append(h('div', { class: 'xb' },
    h('p', { class: 'xb-fine' }, '三件交回來的東西，各自改改看輸入，下面的結果會跟著重算。這是簡化的示意，不是實測：第 2 件的數字由你自己設定，其他數字都來自前面幾節。'),
    casePick.el, box1, box2, box3,
    h('div', { class: 'xb-foot' }, reset)));
  draw1(); draw2(); draw3();
  showCase();
}
