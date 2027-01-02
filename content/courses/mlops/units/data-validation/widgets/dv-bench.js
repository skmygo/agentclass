// 第 09 節：合約對照台。讀者選兩份合約（A、B），再自己組一批試驗資料（列數、弄壞哪幾格、退貨欄、欄位），
// 畫面即時算出兩份合約各自通過或擋下、幾筆違約、是哪幾條，以及「這批資料分不分得出 A 和 B」。
// 沿用原本三個判斷（舊實驗場末節 LEVEL 1–3）：新規則有沒有接上、被擋下是不是 strict、存成 YAML 少了哪一半。
// 規則與數字只用課文：
//   - 合約：第 02 節的 order_schema（5 欄＋表級「至少 400 列」）。
//   - 四格壞資料與 check 名稱：第 03 節（第 0 列金額 −50、第 1 列國家 XX、第 2 列客戶 99、第 3 列金額 NaN）；每格 1 筆違約。
//   - 少了 amount 欄 → column_in_dataframe，開不開 strict 都擋（第 03、05 節）；多送 internal_debug_flag：
//     strict 沒開放行、開了擋下、設成把多的砍掉不報錯且只留合約裡的欄位（第 05 節）。
//   - 列數少於 400 → 「at least 400 rows」1 筆；YAML 載回來的沒有表級規則（第 07 節的 4／4、1／0）。
//   - 退貨率規則用第 05 節那條「退貨率不可超過 30%」；第 05 節實測加了這條後，同一份資料的違約和字典版一樣，
//     所以照原樣的退貨欄不會被它擋。沒寫錯誤說明時訊息只剩沒有名字的檢查和編號（第 04 節）。
//   - 全部用 lazy=True：一次列出全部違約。幾種變化同時出現時把各自的違約加起來——這是簡化的示意，不是實測。
// 一載入就能操作，起點是乾淨的 500 列、A＝原本的、B＝YAML 載回來的（兩份都通過）。
// 控制項、猜題、任務、小題都不存檔：每次載入從起點開始，不會一載入就顯示完成。
// 猜題只在還沒動過控制項時開著（動了就鎖住）；按「全部重來」前動過控制項／小題看過答案，重猜、重答都標明「看過答案之後的重答，不算數」。
// 畫面上的每一句都由目前的狀態算出；任務清單只記「這次調出來過」，帶數字的說明只在目前狀態符合時顯示。
// 改規則或文字時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const C = {
  orig: { label: '原本的合約（第 02 節，程式碼裡的）', short: '原本的', table: true, strict: 'off', ret: 'none',
    has: '欄位規則＋表級「至少 400 列」；strict 沒開' },
  yaml: { label: '原本的合約存成 YAML 再載回來', short: 'YAML 載回來的', table: false, strict: 'off', ret: 'none',
    has: '只有欄位規則（表級規則沒存進 YAML）；strict 沒開' },
  strict: { label: '原本的合約，開 strict', short: '開 strict 的', table: true, strict: 'on', ret: 'none',
    has: '欄位規則＋表級「至少 400 列」；strict 開' },
  filter: { label: '原本的合約，strict 設成把多的砍掉', short: '把多的砍掉的', table: true, strict: 'filter', ret: 'none',
    has: '欄位規則＋表級「至少 400 列」；strict 設成把多的砍掉' },
  ret: { label: '加退貨率規則：接上、有寫錯誤說明', short: '接上、有說明的', table: true, strict: 'off', ret: 'named',
    has: '欄位規則＋表級「至少 400 列」「退貨率不可超過 30%」；strict 沒開' },
  retnn: { label: '加退貨率規則：接上、沒寫錯誤說明', short: '接上、沒說明的', table: true, strict: 'off', ret: 'noname',
    has: '欄位規則＋表級「至少 400 列」＋退貨率規則（沒寫錯誤說明）；strict 沒開' },
  retoff: { label: '加退貨率規則：寫在另一份沒在用的合約', short: '沒接上的', table: true, strict: 'off', ret: 'none',
    has: '欄位規則＋表級「至少 400 列」；strict 沒開。退貨率規則寫在另一份沒在用的合約裡' },
};
const IDS = Object.keys(C);

// 第 03 節的四格壞資料（順序照第 03 節 failure_cases 的順序）
const CELLS = [
  { id: 'c99', row: '第 2 列', label: '第 2 列客戶 99', col: 'customer', check: 'in_range(1, 59)', val: '99' },
  { id: 'nan', row: '第 3 列', label: '第 3 列金額 NaN', col: 'amount', check: 'not_nullable', val: 'NaN' },
  { id: 'neg', row: '第 0 列', label: '第 0 列金額 −50', col: 'amount', check: 'greater_than(0)', val: '−50.0' },
  { id: 'xx', row: '第 1 列', label: '第 1 列國家 XX', col: 'country', check: "isin(['TW', 'JP', 'US'])", val: 'XX' },
];
const COLS = [
  { id: 'exact', label: '剛好 5 欄，跟合約一樣' },
  { id: 'missing', label: '少了 amount 欄（上游沒送）' },
  { id: 'extra', label: '多送一欄 internal_debug_flag' },
];
const R_MIN = 100;
const R_MAX = 500;
const R_STEP = 100;
const MIN_ROWS = 400;

const START = () => ({ a: 'orig', b: 'yaml', rows: R_MAX, cells: {}, ret: false, cols: 'exact' });

// 一份合約驗一批資料
function evaluate(id, s) {
  const c = C[id];
  const fails = [];
  if (s.cols === 'missing') fails.push({ key: 'missing', check: 'column_in_dataframe', detail: '少了合約要的 amount 欄' });
  for (const x of CELLS) {
    if (!s.cells[x.id]) continue;
    if (x.col === 'amount' && s.cols === 'missing') continue;
    fails.push({ key: x.id, check: x.check, detail: `${x.row} ${x.col}：${x.val}` });
  }
  if (s.cols === 'extra' && c.strict === 'on') fails.push({ key: 'extra', check: 'internal_debug_flag 不在合約裡', detail: '資料多送的一欄' });
  if (c.table && s.rows < MIN_ROWS) fails.push({ key: 'rows', check: 'at least 400 rows', detail: `這批只有 ${s.rows} 列` });
  if (s.ret && c.ret !== 'none') {
    fails.push({ key: 'ret', check: c.ret === 'named' ? '退貨率不可超過 30%' : '沒有名字的檢查＋它的編號', detail: c.ret === 'named' ? '整欄都有退貨' : '看不出是哪一條' });
  }
  const blocked = fails.length > 0;
  let cols = 5;
  let colNote = '跟合約一樣';
  if (!blocked && s.cols === 'extra') {
    if (c.strict === 'filter') colNote = '多的那欄被砍掉了';
    else { cols = 6; colNote = 'internal_debug_flag 跟著進去'; }
  }
  return { id, blocked, fails, cols, colNote };
}

const side = (tag, id) => `${tag}（${C[id].short}）`;
const verdict = (ev, s) => (ev.blocked
  ? `被擋下，${ev.fails.length} 筆違約`
  : `通過，交給下游 ${s.rows} 列、${ev.cols} 欄`);

// 這批資料分不分得出 A 和 B
function compare(s) {
  const ea = evaluate(s.a, s);
  const eb = evaluate(s.b, s);
  if (s.a === s.b) return { kind: 'self', ea, eb, tone: '', text: 'A 和 B 選的是同一份合約，結果一定一樣。把其中一份換掉才有得比。',
    short: '分不出來：A、B 是同一份合約。' };
  const pair = [s.a, s.b].sort().join('+');
  const A = side('A', s.a);
  const B = side('B', s.b);
  if (ea.blocked !== eb.blocked) {
    const [bl, ok, evb] = ea.blocked ? [A, B, ea] : [B, A, eb];
    return { kind: 'block', ea, eb, tone: 'bad',
      text: `分得出來：${bl}擋下（${evb.fails.length} 筆：${evb.fails.map((f) => `「${f.check}」`).join('')}），${ok}放行。`,
      short: `分得出來：${bl}擋下、${ok}放行。` };
  }
  if (ea.blocked) {
    const ka = ea.fails.map((f) => f.key);
    const kb = eb.fails.map((f) => f.key);
    const onlyA = ea.fails.filter((f) => !kb.includes(f.key));
    const onlyB = eb.fails.filter((f) => !ka.includes(f.key));
    if (onlyA.length || onlyB.length) {
      const parts = [];
      if (onlyA.length) parts.push(`${A}多抓到${onlyA.map((f) => `「${f.check}」`).join('')}`);
      if (onlyB.length) parts.push(`${B}多抓到${onlyB.map((f) => `「${f.check}」`).join('')}`);
      return { kind: 'rules', ea, eb, tone: 'bad',
        text: `分得出來：兩份都擋下（${A}${ea.fails.length} 筆、${B}${eb.fails.length} 筆），${parts.join('，')}。`,
        short: `分得出來：兩份都擋下，${parts.join('，')}。` };
    }
    const ra = ea.fails.find((f) => f.key === 'ret');
    const rb = eb.fails.find((f) => f.key === 'ret');
    if (ra && rb && ra.check !== rb.check) {
      const [nm, nn] = C[s.a].ret === 'named' ? [A, B] : [B, A];
      return { kind: 'msg', ea, eb, tone: 'warn',
        text: `只差在訊息：兩份都擋下 ${ea.fails.length} 筆、同樣幾條，可是${nm}的訊息指名「退貨率不可超過 30%」，${nn}的只有一個沒有名字的檢查和編號。`,
        short: `分得出來，只差在訊息：${nm}指名「退貨率不可超過 30%」，${nn}只有編號。` };
    }
    const always = pair === 'orig+retoff' ? '這兩份不管拿哪一批都分不出來：退貨率規則寫在沒在用的合約裡，等於沒加。' : '';
    return { kind: 'same', ea, eb, tone: '',
      text: `分不出來：兩份都擋下 ${ea.fails.length} 筆，而且是同樣幾條。${always}`,
      short: `分不出來：兩份都擋下 ${ea.fails.length} 筆，同樣幾條。` };
  }
  if (ea.cols !== eb.cols) {
    return { kind: 'down', ea, eb, tone: 'warn',
      text: `分得出來：兩份都通過，可是交給下游的不一樣：${A} ${ea.cols} 欄（${ea.colNote}），${B} ${eb.cols} 欄（${eb.colNote}）。`,
      short: `分得出來：兩份都通過，交給下游的${A} ${ea.cols} 欄、${B} ${eb.cols} 欄。` };
  }
  const always = pair === 'orig+retoff' ? '這兩份不管拿哪一批都分不出來：退貨率規則寫在沒在用的合約裡，等於沒加。' : '這批資料沒碰到兩份合約不一樣的地方。';
  return { kind: 'same', ea, eb, tone: '', text: `分不出來：兩份都通過，交給下游的也一樣。${always}`,
    short: '分不出來：兩份都通過，交給下游的也一樣。' };
}
const splits = (cmp) => ['block', 'rules', 'msg', 'down'].includes(cmp.kind);

// 每個控制項正下方那一行
function lineRows(s) {
  if (s.rows >= MIN_ROWS) {
    return { tone: 'ok', text: `${s.rows} 列${s.rows === MIN_ROWS ? '，剛好 400' : ''}，沒有少於 400：「至少 400 列」這條不會擋。` };
  }
  const ha = C[s.a].table;
  const hb = C[s.b].table;
  let who;
  if (s.a === s.b || ha === hb) {
    const both = s.a === s.b ? 'A、B（同一份）' : 'A、B';
    who = ha ? `${both}都有這條，都多 1 筆違約。` : `${both}都是 YAML 載回來的，沒有這條，不會因為列數擋。`;
  } else {
    const [y, n] = ha ? [side('A', s.a), side('B', s.b)] : [side('B', s.b), side('A', s.a)];
    who = `${y}有這條，多 1 筆違約；${n}沒有這條（表級規則沒存進 YAML），不會因為列數擋。`;
  }
  return { tone: 'bad', text: `${s.rows} 列，少於 400：${who}` };
}
function lineCells(s) {
  const on = CELLS.filter((x) => s.cells[x.id]);
  const skipped = on.filter((x) => x.col === 'amount' && s.cols === 'missing');
  const used = on.length - skipped.length;
  const skipTxt = skipped.length ? `amount 欄不在，amount 那 ${skipped.length} 格不算。` : '';
  if (!on.length) return { tone: 'ok', text: '一格都沒弄壞：欄位規則不會擋。' };
  if (!used) return { tone: '', text: `弄壞了 ${on.length} 格，可是 ${skipTxt}` };
  return { tone: 'bad', text: `壞了 ${used} 格：欄位規則每一份合約都有（YAML 也存下來了），A、B 各多 ${used} 筆違約。${skipTxt}` };
}
function lineRet(s) {
  if (!s.ret) return { tone: 'ok', text: '退貨欄照原樣：沒超過 30%，接不接上退貨率規則都不會擋。' };
  const say = (id) => {
    const r = C[id].ret;
    if (r === 'named') return '擋下，訊息指名「退貨率不可超過 30%」';
    if (r === 'noname') return '擋下，可是訊息只有一個沒有名字的檢查和編號';
    return id === 'retoff' ? '退貨率規則沒接上，放行這一項' : '沒有退貨率規則，放行這一項';
  };
  const sa = say(s.a);
  const sb = say(s.b);
  const text = sa === sb ? `整欄都有退貨：A、B 都${sa}。` : `整欄都有退貨：${side('A', s.a)}${sa}；${side('B', s.b)}${sb}。`;
  const tone = sa.startsWith('擋下') || sb.startsWith('擋下') ? 'bad' : 'warn';
  return { tone, text };
}
function lineCols(s) {
  if (s.cols === 'exact') return { tone: 'ok', text: '剛好 5 欄：strict 怎麼設，這一項都一樣通過。' };
  if (s.cols === 'missing') return { tone: 'bad', text: 'A、B 都被「少了合約要的欄位」（column_in_dataframe）擋下，跟 strict 怎麼設無關。' };
  const say = (id) => {
    const st = C[id].strict;
    if (st === 'on') return '開了 strict，擋下';
    if (st === 'filter') return '不報錯，把多的那欄砍掉';
    return '沒開 strict，放行，多的那欄跟著進下游';
  };
  const sa = say(s.a);
  const sb = say(s.b);
  const text = sa === sb ? `多送一欄：A、B 都${sa}。` : `多送一欄：${side('A', s.a)}${sa}；${side('B', s.b)}${sb}。`;
  const tone = sa.startsWith('開了') || sb.startsWith('開了') ? 'bad' : 'warn';
  return { tone, text };
}

// 三項任務
const TASKS = [
  { id: 'yaml', pair: 'orig+yaml', text: '把「原本的」和「YAML 載回來的」放成 A、B，組出一批分得出它們的資料',
    general: '列數不夠（碰到表級規則）時才分得出來：原本的多抓到「at least 400 rows」，YAML 載回來的沒有這條；只壞格子時兩邊一樣。' },
  { id: 'ret', pairs: ['ret+retoff', 'retnn+retoff'], text: '把退貨率規則「接上的」（有沒有寫說明都行）和「沒接上的」放成 A、B，組出一批分得出它們的資料',
    general: '退貨欄整欄都有退貨時才分得出來：接上的擋下這一條，沒接上的不會因為退貨率擋；乾淨資料上兩份一模一樣。' },
  { id: 'strict', pair: 'orig+strict', text: '把「原本的」和「開 strict 的」放成 A、B，組出一批分得出它們的資料',
    general: '多送一欄時才分得出來：開 strict 的擋下多的那欄，沒開的放它過去；少了欄位時，兩份都被同一條擋下。' },
];
const pairOf = (s) => [s.a, s.b].sort().join('+');
const taskHit = (t, s, cmp) => (t.pair ? pairOf(s) === t.pair : t.pairs.includes(pairOf(s))) && splits(cmp);

// 猜題
const GUESS = {
  q: '先猜（可以跳過）：拿「原本的合約」和「YAML 載回來的」比，下面哪一批資料分得出兩邊？',
  options: [
    { id: 'cells', label: '格子壞掉、列數夠的那批' },
    { id: 'rows', label: '格子正常、列數不夠的那批' },
    { id: 'none', label: '兩批都分不出來' },
    { id: 'both', label: '兩批都分得出來' },
  ],
  answer: 'rows',
};

// 小題
const Q = {
  q: '有人說：「退貨率規則加好了，拿乾淨資料驗過，通過。」照你在上面試的，要分辨他有沒有真的接上，下一步該拿哪一批再驗一次？',
  answer: 'ret',
  options: [
    { id: 'ret', text: '退貨欄整欄都有退貨、其他照原樣的一批' },
    { id: 'again', text: '同一批乾淨資料，再多驗幾次看穩不穩',
      hint: '在上面把 A 設成接上的、B 設成沒接上的，資料保持乾淨，看「這批分不分得出 A 和 B」那一行；資料不動，驗幾次都是同一句。' },
    { id: 'rows', text: '只剩 100 列、其他照原樣的一批',
      hint: '在上面把 A 設成接上的、B 設成沒接上的，再把列數拉到 100，看列數下面那一行：兩份合約是不是都有「至少 400 列」？' },
  ],
};
const Q_STATE = { ...START(), a: 'ret', b: 'retoff', ret: true };

const CSS = `
.dv9 { display: grid; gap: .85rem; line-height: 1.6; }
.dv9 p { margin: 0; }
.dv9-box { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); min-width: 0; }
.dv9-h { font-weight: 700; }
.dv9-fine, .dv9 small { font-size: .84rem; color: var(--ac-fg-muted); }
.dv9-btns { display: grid; gap: .45rem; }
.dv9-btns .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.dv9 .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.dv9-btns .ac-btn:disabled { cursor: default; opacity: 1; }
.dv9-ctl { display: grid; gap: .3rem; min-width: 0; }
.dv9-ctl + .dv9-ctl { padding-top: .6rem; border-top: 1px solid var(--ac-border); }
.dv9-ctl-l { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .2rem .6rem; font-weight: 600; }
.dv9-ctl output { font-variant-numeric: tabular-nums; font-weight: 700; }
.dv9-sub { font-weight: 700; margin-top: .3rem; }
.dv9 select { width: 100%; min-height: 44px; padding: .35rem .5rem; font: inherit; color: var(--ac-fg); background: var(--ac-bg); border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); }
.dv9 input[type="range"] { width: 100%; min-height: 44px; margin: 0; accent-color: var(--ac-accent); }
.dv9-row { display: flex; gap: .4rem; align-items: center; }
.dv9-row input[type="range"] { flex: 1; min-width: 0; }
.dv9-row .ac-btn { min-height: 44px; min-width: 64px; justify-content: center; }
.dv9-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .4rem; }
.dv9-grid .ac-btn, .dv9-tog { min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.4; }
.dv9-tog { width: 100%; }
.dv9-live { padding: .45rem .65rem; border-left: 4px solid var(--ac-border-strong); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); font-size: .94rem; }
.dv9-live.is-bad { border-left-color: var(--ac-danger); }
.dv9-live.is-warn { border-left-color: var(--ac-warn); }
.dv9-live.is-ok { border-left-color: var(--ac-ok); }
.dv9-cmp { padding: .6rem .8rem; border: 1px solid var(--ac-border-strong); border-left: 5px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.dv9-cmp.is-bad { border-left-color: var(--ac-danger); }
.dv9-cmp.is-warn { border-left-color: var(--ac-warn); }
.dv9-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .6rem; }
.dv9-card { display: grid; gap: .35rem; align-content: start; padding: .6rem .7rem; border: 1px solid var(--ac-border); border-top: 4px solid var(--ac-ok); border-radius: var(--ac-radius-sm); background: var(--ac-bg); min-width: 0; }
.dv9-card.is-bad { border-top-color: var(--ac-danger); }
.dv9-card-h { font-weight: 700; overflow-wrap: anywhere; }
.dv9-v { font-weight: 700; color: var(--ac-ok); }
.dv9-card.is-bad .dv9-v { color: var(--ac-danger); }
.dv9-fails { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.dv9-fails li { padding: .3rem .5rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); font-size: .9rem; overflow-wrap: anywhere; }
.dv9-fails code { font-size: .85rem; }
.dv9-ts { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.dv9-ts li { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.dv9-ts li.is-done { border-color: var(--ac-ok); }
.dv9-ts li.is-now { border-width: 2px; }
.dv9-mk { font-weight: 700; margin-right: .3rem; color: var(--ac-fg-muted); }
.dv9-ts li.is-done .dv9-mk { color: var(--ac-ok); }
.dv9-ts li p { margin-top: .3rem; font-size: .92rem; }
.dv9-msg:empty { display: none; }
.dv9-foot { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem; }
.dv9-foot .ac-btn { min-height: 44px; }
.dv9-box > .ac-btn--sm { min-height: 44px; justify-self: start; }
@container (max-width: 520px) {
  .dv9-cards, .dv9-grid { grid-template-columns: minmax(0, 1fr); }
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

export function mount(el, ctx) {
  const { h, escapeHtml } = ctx.lib;
  ctx.css(CSS);
  const uid = Math.random().toString(36).slice(2, 8);
  const esc = (t) => escapeHtml(String(t));

  let s = START();
  let moved = false;
  let done = {};
  let seen = { cells: null, rows: null }; // 猜題用：在「原本的＋YAML」下試過的兩種資料
  let guess = null;
  let qPick = null;
  let qWrong = 0;
  let qShow = false;
  // 看過答案之後的重答：按「全部重來」前已經動過控制項（動了之後卡片上的合約內容、比較結果都看得到答案）→ retry；
  // 小題已經答對或亮過答案 → qRetry。這兩個標記「全部重來」不清（重新載入才清，跟其他狀態一樣不存檔）。
  let retry = false;
  let qRetry = false;
  const guessOrder = shuffle(GUESS.options);
  const qOrder = shuffle(Q.options);

  const live = () => h('p', { class: 'dv9-live', 'aria-live': 'polite' });
  const setLive = (node, r) => { node.className = `dv9-live${r.tone ? ` is-${r.tone}` : ''}`; node.textContent = r.text; };
  // 剛動的控制項正下方那一行在畫面外（手機上常見）時，捲到剛好看得到
  const reveal = (node) => {
    if (!node || typeof window === 'undefined' || !node.getBoundingClientRect) return;
    const rect = node.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    if (rect.bottom > vh) window.scrollBy({ top: rect.bottom - vh + 12, behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  };
  const change = (fn, line) => { fn(); moved = true; render(); reveal(line); };

  // ── 猜題 ──
  const gBtns = guessOrder.map((o) => h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false',
    onclick: () => { if (moved) return; guess = o.id; render(); } }, o.label));
  const gMsg = h('p', { class: 'dv9-msg', 'aria-live': 'polite' });
  const guessBox = h('div', { class: 'dv9-box' },
    h('p', { class: 'dv9-h' }, GUESS.q),
    h('div', { class: 'dv9-btns', role: 'group', 'aria-label': '你的猜測' }, ...gBtns), gMsg);

  // ── 控制項 ──
  const lineA = live();
  const lineB = live();
  const mkSelect = (tag, key, line) => {
    const sel = h('select', { id: `dv9-${tag}-${uid}` }, ...IDS.map((id) => h('option', { value: id }, C[id].label)));
    sel.value = s[key];
    sel.addEventListener('change', () => change(() => { s[key] = sel.value; }, line));
    return sel;
  };
  const selA = mkSelect('a', 'a', lineA);
  const selB = mkSelect('b', 'b', lineB);

  const lineR = live();
  const rowsOut = h('output', {});
  const rowsIn = h('input', { type: 'range', min: R_MIN, max: R_MAX, step: R_STEP, value: s.rows, id: `dv9-r-${uid}` });
  rowsIn.addEventListener('input', () => { s.rows = Number(rowsIn.value); moved = true; render(); });
  rowsIn.addEventListener('change', () => reveal(lineR));
  const rDown = h('button', { type: 'button', class: 'ac-btn', 'aria-label': '列數少 100',
    onclick: () => change(() => { s.rows = Math.max(R_MIN, s.rows - R_STEP); }, lineR) }, '−100');
  const rUp = h('button', { type: 'button', class: 'ac-btn', 'aria-label': '列數多 100',
    onclick: () => change(() => { s.rows = Math.min(R_MAX, s.rows + R_STEP); }, lineR) }, '+100');

  const lineC = live();
  const cellBtns = CELLS.map((x) => h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false',
    onclick: () => change(() => { s.cells = { ...s.cells, [x.id]: !s.cells[x.id] }; }, lineC) }, x.label));

  const lineT = live();
  const retBtn = h('button', { type: 'button', class: 'ac-btn dv9-tog', 'aria-pressed': 'false',
    onclick: () => change(() => { s.ret = !s.ret; }, lineT) });

  const lineK = live();
  const selCols = h('select', { id: `dv9-c-${uid}` }, ...COLS.map((x) => h('option', { value: x.id }, x.label)));
  selCols.addEventListener('change', () => change(() => { s.cols = selCols.value; }, lineK));

  const ctl = (label, forId, ...kids) => h('div', { class: 'dv9-ctl' },
    h('label', { class: 'dv9-ctl-l', for: forId }, ...(Array.isArray(label) ? label : [label])), ...kids);
  const ctlG = (label, ...kids) => h('div', { class: 'dv9-ctl', role: 'group', 'aria-label': label },
    h('span', { class: 'dv9-ctl-l' }, label), ...kids);

  const ctlBox = h('div', { class: 'dv9-box' },
    h('p', { class: 'dv9-h' }, '① 選兩份合約'),
    ctl('合約 A', selA.id, selA, lineA),
    ctl('合約 B', selB.id, selB, lineB),
    h('p', { class: 'dv9-h dv9-sub' }, '② 組一批試驗資料'),
    ctl(['列數', rowsOut], rowsIn.id, h('div', { class: 'dv9-row' }, rDown, rowsIn, rUp), lineR),
    ctlG('弄壞哪幾格（第 03 節那四格）', h('div', { class: 'dv9-grid' }, ...cellBtns), lineC),
    ctlG('退貨欄', retBtn, lineT),
    ctl('欄位', selCols.id, selCols, lineK));

  // ── 結果 ──
  const cmpBox = h('div', { class: 'dv9-cmp', role: 'status' });
  const cards = h('div', { class: 'dv9-cards' });
  const tList = h('ul', { class: 'dv9-ts' });
  const tHead = h('p', { class: 'dv9-h' });

  // ── 小題 ──
  const qBtns = qOrder.map((o) => h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false',
    onclick: () => {
      if (qPick === Q.answer || qShow) return;
      qPick = o.id;
      if (o.id !== Q.answer) { qWrong += 1; if (qWrong >= 2) qShow = true; }
      render();
    } }, o.text));
  const qMsg = h('div', { class: 'dv9-msg', 'aria-live': 'polite' });
  const qLook = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { qShow = true; render(); } }, '看答案');
  const qBox = h('div', { class: 'dv9-box' },
    h('p', { class: 'dv9-h' }, '小題'), h('p', {}, Q.q),
    h('div', { class: 'dv9-btns', role: 'group', 'aria-label': '小題的選項' }, ...qBtns), qMsg, qLook);

  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => {
    if (moved) retry = true;
    if (qPick === Q.answer || qShow) qRetry = true;
    s = START(); moved = false; done = {}; seen = { cells: null, rows: null };
    guess = null; qPick = null; qWrong = 0; qShow = false;
    render();
  } }, '全部重來');

  el.append(h('div', { class: 'dv9' },
    h('p', { class: 'dv9-fine' }, '這是簡化的示意，不是實測：每一條擋不擋、幾筆違約，照第 02–07 節的規則與實測表推出來；全部用 lazy=True 一次列出全部違約，幾種變化同時出現時就把各自的違約加起來。'),
    guessBox, ctlBox,
    h('div', { class: 'dv9-box' }, h('p', { class: 'dv9-h' }, '③ 這批分不分得出 A 和 B'), cmpBox, cards),
    h('div', { class: 'dv9-box' }, tHead, tList),
    qBox,
    h('div', { class: 'dv9-foot' }, h('small', {}, '控制項、猜題與小題都不存檔，重新載入就回到起點。'), reset)));

  function card(tag, ev) {
    const c = C[ev.id];
    const list = ev.fails.length
      ? h('ul', { class: 'dv9-fails' }, ...ev.fails.map((f) => h('li', { html: `<code>${esc(f.check)}</code>　${esc(f.detail)}` })))
      : h('p', { class: 'dv9-fine' }, `交給下游的欄位：${ev.cols} 欄，${ev.colNote}。`);
    return h('div', { class: `dv9-card${ev.blocked ? ' is-bad' : ''}` },
      h('p', { class: 'dv9-card-h' }, `${tag}：${c.label}`),
      (moved || retry) ? h('p', { class: 'dv9-fine' }, c.has) : null,
      h('p', { class: 'dv9-v' }, verdict(ev, s)), list);
  }

  function taskNow(t, cmp) {
    return `現在這批：${cmp.text}`;
  }

  function renderGuess() {
    // 猜題只在還沒動過控制項時開著：一動手，卡片與比較結果就可能露出答案，之後不能再改猜。
    const answered = !!(seen.cells && seen.rows);
    const locked = moved || answered;
    gBtns.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(guess === guessOrder[i].id));
      b.disabled = locked;
    });
    const gLabel = guess ? GUESS.options.find((o) => o.id === guess).label : '';
    const why = 'YAML 少的是表級規則，只有碰到表級規則的資料才比得出差別。';
    if (answered) {
      const c1 = seen.cells;
      const c2 = seen.rows;
      const saw = `你剛剛試了兩批：壞了 ${c1.n} 格、${c1.rows} 列的那批，兩邊都擋下 ${c1.n} 筆，分不出來；格子都正常、${c2.rows} 列的那批，原本的擋下 1 筆、YAML 載回來的放行，分得出來。`;
      let judge;
      if (!guess) judge = '你直接動手了，這一題沒有先猜。';
      else if (retry) judge = `你猜的是「${esc(gLabel)}」（這是看過答案之後的重答，不算數）。`;
      else {
        const right = guess === GUESS.answer;
        judge = `你猜的是「${esc(gLabel)}」，${right ? '跟畫面一樣' : `畫面上分得出來的是「${esc(GUESS.options.find((o) => o.id === GUESS.answer).label)}」`}。`;
      }
      gMsg.innerHTML = `${esc(saw)}${judge}${esc(why)}`;
      return;
    }
    const need = [];
    if (!seen.cells) need.push('格子壞掉、列數 400 以上');
    if (!seen.rows) need.push('格子都沒壞、列數少於 400');
    const setup = [];
    if (pairOf(s) !== 'orig+yaml') setup.push('把 A、B 放成「原本的」和「YAML 載回來的」');
    if (s.cols !== 'exact') setup.push('欄位調回剛好 5 欄');
    let pre;
    if (locked) {
      if (!guess) pre = '你直接動手了，這一題沒有先猜。';
      else pre = `你猜「${esc(gLabel)}」，動手之後就鎖住了${retry ? '（這是看過答案之後的重答，不算數）' : ''}。`;
    } else {
      const rpre = retry ? '你按過「全部重來」，之前已經動手看過結果；這次重猜只是重新來一次，不算猜對猜錯。' : '';
      pre = guess
        ? `${rpre}你猜「${esc(gLabel)}」。動下面任何一個控制項之前都還能改，動了就鎖住。`
        : `${rpre}選一個，或直接動下面的控制項（動了之後就不能再猜）。`;
    }
    gMsg.innerHTML = `${pre}到下面試試看${setup.length ? `（先${setup.join('、')}）` : ''}：還沒在這兩份合約上試過的是「${need.join('」和「')}」的那批。兩批都試過，這裡才對答案。`;
  }

  function renderQ() {
    const ok = qPick === Q.answer;
    qBtns.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(qPick === qOrder[i].id));
      b.disabled = ok || qShow;
    });
    qLook.hidden = !(qWrong >= 1 && !ok && !qShow);
    const cmp = compare(Q_STATE);
    const why = `把 A 設成「${C[Q_STATE.a].label}」、B 設成「${C[Q_STATE.b].label}」，資料只打開「退貨欄整欄都有退貨」，比較那一行寫「${cmp.text}」。資料保持乾淨，或只把列數拉到 100，兩份的結果都一樣，那一行開頭寫的是「分不出來」。`;
    const rnote = qRetry ? '（你按過「全部重來」，這是看過答案之後的重答，不算數。）' : '';
    if (ok) {
      qMsg.innerHTML = qRetry
        ? `<p>答案就是這個。${rnote}${esc(why)}</p>`
        : `<p><strong>對。</strong>${esc(why)}</p>`;
    } else if (qShow) {
      const ans = Q.options.find((o) => o.id === Q.answer).text;
      qMsg.innerHTML = `<p>答案是「${esc(ans)}」。${esc(why)}</p>`;
    } else if (qPick) {
      const o = Q.options.find((x) => x.id === qPick);
      qMsg.innerHTML = `<p><strong>還不對。</strong>${rnote}${esc(o.hint)}</p>`;
    } else {
      qMsg.innerHTML = '';
    }
  }

  function render() {
    selA.value = s.a;
    selB.value = s.b;
    rowsIn.value = String(s.rows);
    rowsOut.textContent = `${s.rows} 列`;
    rDown.disabled = s.rows <= R_MIN;
    rUp.disabled = s.rows >= R_MAX;
    cellBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(!!s.cells[CELLS[i].id])));
    retBtn.setAttribute('aria-pressed', String(s.ret));
    retBtn.textContent = s.ret ? '整欄都改成「有退貨」：開（再按一次改回照原樣）' : '整欄都改成「有退貨」：關（現在照原樣）';
    selCols.value = s.cols;

    const cmp = compare(s);
    // 手機上 ③ 在控制項下面很遠：每一行後面接「整體：分得出來／分不出來」，動了哪一項都在它正下方看得到
    const all = (r) => ({ ...r, text: `${r.text}整體：${cmp.short}` });
    setLive(lineA, all({ tone: cmp.ea.blocked ? 'bad' : 'ok', text: `A＝${C[s.a].short}：這批${verdict(cmp.ea, s)}。` }));
    setLive(lineB, all({ tone: cmp.eb.blocked ? 'bad' : 'ok', text: `B＝${C[s.b].short}：這批${verdict(cmp.eb, s)}。${s.a === s.b ? '（跟 A 同一份）' : ''}` }));
    setLive(lineR, all(lineRows(s)));
    setLive(lineC, all(lineCells(s)));
    setLive(lineT, all(lineRet(s)));
    setLive(lineK, all(lineCols(s)));

    cmpBox.className = `dv9-cmp${cmp.tone ? ` is-${cmp.tone}` : ''}`;
    cmpBox.textContent = cmp.text;
    cards.replaceChildren(card('A', cmp.ea), card('B', cmp.eb));

    // 猜題的觀察：只在讀者動過之後記
    if (moved && pairOf(s) === 'orig+yaml' && s.cols === 'exact') {
      const n = CELLS.filter((x) => s.cells[x.id]).length;
      if (n >= 1 && s.rows >= MIN_ROWS && !seen.cells) seen.cells = { n, rows: s.rows };
      if (n === 0 && s.rows < MIN_ROWS && !seen.rows) seen.rows = { rows: s.rows };
    }
    renderGuess();

    // 任務
    if (moved) TASKS.forEach((t) => { if (taskHit(t, s, cmp)) done[t.id] = true; });
    const nDone = TASKS.filter((t) => done[t.id]).length;
    tHead.textContent = `④ 試出來：什麼時候兩份合約會分出高下（${nDone}／${TASKS.length}）`;
    tList.replaceChildren(...TASKS.map((t) => {
      const now = moved && taskHit(t, s, cmp);
      const li = h('li', { class: `${done[t.id] ? 'is-done' : ''}${now ? ' is-now' : ''}` },
        h('span', { class: 'dv9-mk', 'aria-hidden': 'true' }, done[t.id] ? '✓' : '○'),
        h('span', { class: 'ac-sr-only' }, done[t.id] ? '已試出來：' : '還沒試出來：'),
        t.text);
      if (now) li.append(h('p', {}, taskNow(t, cmp)));
      else if (done[t.id]) li.append(h('p', {}, `試出來過。${t.general}`));
      return li;
    }));

    renderQ();
  }

  render();
}
