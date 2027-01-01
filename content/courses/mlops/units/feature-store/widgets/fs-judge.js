// 第 08 節：三個判斷，沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/feature-store/feature-store_ext.py）末節挑戰：
//   1. LEVEL 1：加一個特徵欄位，走完四步（改來源 → 加 Field → apply → 全量 materialize），驗收線上拿得到值而不是 None
//      → 改成「交回來說加好了、每一步都沒報錯，要看到什麼才接受」
//   2. LEVEL 2：把 ttl 改成 1 天，數訓練集少了幾筆、是哪些客戶；批次偶爾晚跑時 ttl 該給多少
//      → 改成「交回來說改好了、缺值檢查是 0，要不要接受」
//   3. LEVEL 3：「這次購物車金額 ÷ 平均客單價」這種請求當下才知道的特徵，做成現算特徵
//      → 改成「三種做法選哪一個」，面板再比三種特徵 × 三種放法
// 依據（這次沒有新的實跑紀錄）：
//   - 第 1 題：第 07 節「做完 apply 之後」那張表（離線每次重讀來源；incremental 之後線上是 None；全量之後才有）；
//     第 06 節：查不到的特徵不報錯、回 None。交件的三種做法是假設的情況。
//   - 第 2 題：第 04 節實測 360 筆進、ttl 3 天出 356 筆、改成 1 天出 341 筆、缺值檢查是 0；過期的列整列拿掉、不是填 NaN；
//     ttl 起點是更新週期 × 2～3。第 06 節：補成 0 會讓模型照樣給出看起來正常的分數。
//   - 第 3 題：第 07 節現算特徵的判準（算它要多久；四則運算現算、要掃三個月訂單表的批次存起來；存一份會多一個不同步的地方）；
//     第 01 節：同一個特徵兩份實作就會訓練／上線不一致；第 06 節：線上要在毫秒內回答。三種特徵與放法的組合是假設的情況。
// 改題目或內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const CSS = `
.fj { display: grid; gap: .85rem; line-height: 1.6; }
.fj p { margin: 0; }
.fj-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.fj-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.fj-opts .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.fj-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.fj-title { font-weight: 700; }
.fj-fb p + p { margin-top: .4rem; }
.fj-res { display: grid; gap: .6rem; }
.fj-res[hidden] { display: none; }
.fj-head { font-size: .9rem; color: var(--ac-fg-muted); }
.fj-ctl { display: grid; gap: .25rem; }
.fj-ctl-l { font-size: .9rem; color: var(--ac-fg-muted); }
.fj-rows { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.fj-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .8rem; align-items: baseline; padding: .4rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.fj-k { font-size: .92rem; }
.fj-k small { display: block; font-size: .82rem; color: var(--ac-fg-muted); }
.fj-v { font-weight: 600; font-size: .92rem; margin-left: auto; text-align: right; overflow-wrap: anywhere; }
.fj-v.is-bad { color: var(--ac-danger); }
.fj-v.is-ok { color: var(--ac-ok); }
.fj-v.is-warn { color: var(--ac-warn); }
.fj-sum { padding: .5rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.fj-sum.is-bad { border-left-color: var(--ac-danger); }
.fj-sum.is-ok { border-left-color: var(--ac-ok); }
.fj-sum.is-warn { border-left-color: var(--ac-warn); }
.fj-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.fj-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.fj-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
@container (max-width: 480px) {
  .fj-ctl .ac-choice--seg { display: grid; }
  .fj-ctl .ac-choice--seg .ac-choice__btn { min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; }
  .fj-ctl .ac-choice--seg .ac-choice__btn + .ac-choice__btn { border-left: 0; border-top: 1px solid var(--ac-border); }
  .fj-v { margin-left: 0; text-align: left; }
}
`;

// ── 第 1 題：apply 之後做了什麼（假設的三種交件）× 看哪裡 ──
const DO1 = {
  none: '什麼都沒再做',
  incr: '排程照常跑 materialize_incremental',
  full: '補跑一次全量 materialize',
};
function result1(act, where) {
  if (where === 'offline') {
    return {
      val: ['有值', 'ok'],
      sum: ['', '離線每次查詢都重讀來源，所以三種做法在離線都查得到新欄位（第 07 節）。光看離線，分不出線上有沒有。切到「線上」看看。'],
    };
  }
  if (act === 'full') {
    return {
      val: ['有值', 'ok'],
      sum: ['ok', '線上拿到的是真的值，不是 None。全量 materialize 把完整歷史重推一次，新欄位才進到線上。看到這個才接受。'],
    };
  }
  if (act === 'incr') {
    return {
      val: ['None', 'bad'],
      sum: ['bad', '排程「成功」了，線上照樣是 None：它只從上次水位接著推新資料，水位已經到現在，加欄位又不會多出新的時間區間，所以它認為沒事可做（第 07 節）。'],
    };
  }
  return {
    val: ['None', 'bad'],
    sum: ['bad', 'apply 只是把定義寫進去，沒有把資料推到線上。線上服務拿到的是 None，而且不會報錯（第 06 節）。'],
  };
}

// ── 第 2 題：ttl × 用哪一種檢查 ──（第 04 節實測：360 進；3 天出 356、1 天出 341；缺值檢查都是 0）
const OUT2 = { 3: 356, 1: 341 };
function sum2(ttl, check) {
  if (check === 'isna') {
    return ['', '兩種 ttl 的缺值檢查都是 0，看起來一模一樣。過期的列不是填成缺值，是整列從結果裡拿掉，所以這個檢查看不出少了什麼。切到「比對筆數」看看。'];
  }
  if (ttl === 3) {
    return ['ok', '少掉的 4 筆，是上游在那幾天壞掉、快照超過 3 天沒更新的事件（第 04 節）。知道少了幾筆、少的是誰，才能判斷這個損失說不說得過去。'];
  }
  return ['warn', '改成 1 天，訓練集又少了一截。資料每天更新一次卻只給 1 天，批次晚跑一點就會讓樣本沒有特徵；第 04 節建議的起點是更新週期的 2～3 倍。這不一定不能接受，但要請他列出多掉的是哪些客戶、說明為什麼值得。'];
}

// ── 第 3 題：三種特徵 × 三種放法（假設的組合）──
const F3 = {
  avg: { label: '平均客單價', sub: '總金額 ÷ 訂單數，兩個已經存好的特徵相除' },
  cart: { label: '這次購物車金額 ÷ 平均客單價', sub: '購物車金額要到結帳那一刻才知道' },
  scan: { label: '要掃三個月訂單表才算得出的特徵', sub: '算一次要很久' },
};
const W3 = {
  store: '每天批次算好存起來',
  now: '定義成現算特徵',
  svc: '線上服務的程式裡自己算',
};
// [訓練那邊, 線上那邊, 兩邊是不是同一份邏輯, 結論]
const M3 = {
  avg: {
    store: [['拿得到', 'ok'], ['拿得到', 'ok'], ['是，但多存了一份', 'warn'],
      ['warn', '用得了，但這一欄是另外兩欄算出來的，存一份等於多一個可能跟另外兩欄不同步的地方（第 07 節）。四則運算這麼快，現算就好。']],
    now: [['拿得到', 'ok'], ['拿得到，當場算很快', 'ok'], ['是', 'ok'],
      ['ok', '相除是四則運算，查詢時當場算，離線與線上自動套同一份邏輯，也不會跟另外兩欄不同步。']],
    svc: [['要另寫一份', 'bad'], ['拿得到', 'ok'], ['不是，兩份實作', 'bad'],
      ['bad', '同一個特徵寫了兩份，訓練一份、上線一份，遲早對不上，正是第 01 節的訓練／上線不一致。']],
  },
  cart: {
    store: [['算不出來', 'bad'], ['算不出來', 'bad'], ['—', ''],
      ['bad', '批次跑的時候，客戶還沒結帳，這次的購物車金額根本不存在，存不進去。']],
    now: [['拿得到，查詢當下算', 'ok'], ['拿得到，查詢當下算', 'ok'], ['是', 'ok'],
      ['ok', '購物車金額要到查詢當下才拿得到，現算特徵正好就是在查詢時當場算；和存好的平均客單價相除是四則運算，很快。訓練和上線走同一份定義，不會對不上。']],
    svc: [['要另寫一份', 'bad'], ['拿得到', 'ok'], ['不是，兩份實作', 'bad'],
      ['bad', '線上算得出來，可是訓練那邊得另寫一份同樣的除法。兩份實作，就是第 01 節的訓練／上線不一致。']],
  },
  scan: {
    store: [['拿得到', 'ok'], ['拿得到，毫秒內', 'ok'], ['是', 'ok'],
      ['ok', '算一次要很久的特徵，就批次算好存起來（第 07 節）。線上只讀最新的一筆，來得及在毫秒內回答。']],
    now: [['拿得到，但很慢', 'warn'], ['來不及回答', 'bad'], ['是', 'ok'],
      ['bad', '每次查詢都要掃三個月的訂單表，線上服務只有 50 毫秒可以回答（第 06 節），等不到它算完。第 07 節的判準是「算它要多久」。']],
    svc: [['要另寫一份', 'bad'], ['來不及回答', 'bad'], ['不是，兩份實作', 'bad'],
      ['bad', '既慢又多一份實作：線上等不到它算完，訓練那邊還得再寫一份。']],
  },
};

export function mount(el, ctx) {
  const { h, note, choiceGroup, inlineMd } = ctx.lib;
  ctx.css(CSS);
  const fine = (t) => h('p', { class: 'fj-fine' }, t);
  const sumBox = () => h('p', { class: 'fj-sum', role: 'status' });
  const setSum = (box, tone, text) => { box.className = `fj-sum${tone ? ` is-${tone}` : ''}`; box.textContent = text; };
  const row = (k, v, tone, sub) => h('li', { class: 'fj-row' },
    h('span', { class: 'fj-k' }, k, sub ? h('small', {}, sub) : null),
    h('span', { class: `fj-v${tone ? ` is-${tone}` : ''}` }, v));
  const ctl = (label, group) => h('div', { class: 'fj-ctl' }, h('span', { class: 'fj-ctl-l' }, label), group.el);
  const seg = (items, label, value, set) => choiceGroup(items, {
    label, variant: 'seg', value, onChange: (id) => { if (id == null) return; set(id); } });

  // ── 結果一 ──
  let act1 = 'incr';
  let where1 = 'offline';
  const rows1 = h('ul', { class: 'fj-rows' });
  const sum1 = sumBox();
  const actPick = seg(Object.entries(DO1).map(([id, label]) => ({ id, label })),
    'apply 之後做了什麼（假設）', act1, (id) => { act1 = id; draw1(); });
  const wherePick = seg([{ id: 'offline', label: '離線查詢（訓練那條路）' }, { id: 'online', label: '線上查詢（上線那條路）' }],
    '查哪裡', where1, (id) => { where1 = id; draw1(); });
  function draw1() {
    const r = result1(act1, where1);
    rows1.replaceChildren(
      row('apply 之後', DO1[act1]),
      row('有沒有報錯', '沒有', 'ok', '三種做法、兩條路都一樣'),
      row('客戶 7 的新欄位', r.val[0], r.val[1], where1 === 'offline' ? '離線查詢' : '線上查詢'));
    setSum(sum1, r.sum[0], r.sum[1]);
  }
  const res1 = h('div', { class: 'fj-res' },
    ctl('apply 之後做了什麼（假設）', actPick), ctl('查哪裡', wherePick), rows1, sum1,
    fine('三種交件是假設的情況。離線每次重讀來源、incremental 之後線上是 None、全量之後才有值，照第 07 節那張表；線上查不到是回 None、不報錯，照第 06、07 節。'));

  // ── 結果二 ──
  let ttl2 = 1;
  let check2 = 'isna';
  const rows2 = h('ul', { class: 'fj-rows' });
  const sum2El = sumBox();
  const ttlPick = seg([{ id: '3', label: 'ttl 3 天（原本）' }, { id: '1', label: 'ttl 1 天（改過）' }],
    'ttl 設多少', String(ttl2), (id) => { ttl2 = Number(id); draw2(); });
  const checkPick = seg([{ id: 'isna', label: '只看缺值檢查' }, { id: 'count', label: '比對進去和出來的筆數' }],
    '用哪一種檢查', check2, (id) => { check2 = id; draw2(); });
  function draw2() {
    const list = [row('ttl', `${ttl2} 天`), row('缺值檢查（isna）', '0', 'ok', '兩種 ttl 都一樣')];
    if (check2 === 'count') {
      list.push(row('進去的事件', '360 筆'));
      list.push(row('出來的訓練集', `${OUT2[ttl2]} 筆`, ttl2 === 1 ? 'warn' : 'ok', '兩邊筆數不一樣，有列被整列拿掉了'));
    }
    rows2.replaceChildren(...list);
    const [tone, text] = sum2(ttl2, check2);
    setSum(sum2El, tone, text);
  }
  const res2 = h('div', { class: 'fj-res' },
    ctl('ttl 設多少', ttlPick), ctl('用哪一種檢查', checkPick), rows2, sum2El,
    fine('筆數照第 04 節的實測：360 筆事件，ttl 3 天出來 356 筆，改成 1 天出來 341 筆，缺值檢查都是 0。'));

  // ── 結果三 ──
  let feat3 = 'cart';
  let way3 = 'store';
  const rows3 = h('ul', { class: 'fj-rows' });
  const sum3 = sumBox();
  const featPick = seg(Object.entries(F3).map(([id, f]) => ({ id, label: f.label })),
    '哪一個特徵', feat3, (id) => { feat3 = id; draw3(); });
  const wayPick = seg(Object.entries(W3).map(([id, label]) => ({ id, label })),
    '放在哪裡算', way3, (id) => { way3 = id; draw3(); });
  function draw3() {
    const [train, online, same, [tone, text]] = M3[feat3][way3];
    rows3.replaceChildren(
      row(F3[feat3].label, W3[way3], '', F3[feat3].sub),
      row('訓練那邊', train[0], train[1]),
      row('線上那邊', online[0], online[1]),
      row('兩邊是不是同一份邏輯', same[0], same[1]));
    setSum(sum3, tone, text);
  }
  const res3 = h('div', { class: 'fj-res' },
    ctl('哪一個特徵', featPick), ctl('放在哪裡算', wayPick), rows3, sum3,
    fine('三種特徵和三種放法的組合是假設的情況；判準照第 07 節（算它要多久、存一份會多一個不同步的地方）與第 01 節（同一個特徵兩份實作就會不一致）。'));

  const questions = [
    {
      title: '新欄位上線了沒',
      q: '你請人幫特徵倉加一個新的特徵欄位。交回來說：「來源加了一欄、schema 加了 Field、也 apply 過了，離線查得到值，排程裡的 materialize_incremental 也跑成功了，每一步都沒報錯。」你要看到什麼才接受？',
      options: [
        { text: '不用再看：離線查得到、每一步都沒報錯，線上讀同一份定義，自然也拿得到', why: '同一份定義不等於同一份資料。離線每次重讀來源，所以馬上有新欄位；線上要 materialize 把資料推進去才有，第 07 節那張表的「線上」欄就是在講這件事。' },
        { text: '看線上服務這幾天的錯誤紀錄：一筆錯誤都沒有，就代表線上也拿到新欄位了', why: '第 07 節那張表：跑完 materialize_incremental，線上的新欄位仍是 None，整串流程卻都沒報錯；第 06 節也說過，線上查不到是回 None、不是錯誤。錯誤紀錄一片乾淨，跟線上拿到一排 None，可以同時成立。' },
        { text: '在線上查一位客戶：新欄位要是真的值、不是 None；是 None 就補跑全量 materialize', why: '第 07 節：加欄位的第四步是全量 materialize。materialize_incremental 只從上次水位接著推，水位已經到現在，它認為沒事可做，線上就一直是 None。驗收要查線上那條路。' },
      ],
      answer: 2,
      explain: '下面切換交回來的三種做法（假設）和查哪裡，看新欄位拿到什麼。',
      panel: res1,
      panelTitle: '看結果：三種做法 × 查哪裡',
    },
    {
      title: 'ttl 改短要不要接受',
      q: '你請人把 ttl 從 3 天改成 1 天，想讓模型只用比較新的特徵。交回來說：「改好了，查詢沒報錯，缺值檢查是 0，訓練集可以用了。」你怎麼回？',
      options: [
        { text: '先請他比對進去和出來的筆數：少了幾筆、少的是哪些客戶，說得過去再接受', why: '第 04 節：ttl 到期時不是填成缺值，是整列拿掉。要比對筆數才看得出少了多少，而少掉的那些列本身就是訊號，指向上游資料沒更新的那段時間。' },
        { text: '接受：缺值檢查是 0，代表每一筆事件都拿到了特徵，訓練集是完整的', why: '缺值檢查只看留下來的列。被 ttl 擋掉的列已經整列不見了，檢查不到；第 04 節實測 360 筆進、356 筆出，缺值檢查照樣是 0。' },
        { text: '不接受：ttl 改短後過期的特徵會變成缺值，要先請他把缺值補成 0 再訓練', why: '過期的列不是變成缺值，是整列拿掉（第 04 節）。而且把拿不到的特徵補成 0，模型會把 0 當成真實的數字，照樣給出看起來正常的分數（第 06 節）。' },
      ],
      answer: 0,
      explain: '下面切換兩種 ttl 和兩種檢查，看哪一種檢查分得出差別。',
      panel: res2,
      panelTitle: '看結果：兩種 ttl × 兩種檢查',
    },
    {
      title: '結帳當下才知道的特徵放哪裡算',
      q: '你想加一個特徵：「這次購物車金額 ÷ 這位客戶的平均客單價」。購物車金額要到查詢當下（客戶結帳那一刻）才拿得到，訓練和線上要用同一份邏輯。交回來三種做法，選哪一個？',
      options: [
        { text: '每天批次算好，跟其他特徵一起存進特徵倉，線上查最快', why: '批次跑的時候客戶還沒結帳，這次的購物車金額根本不存在，算不出來，也就存不進去。' },
        { text: '定義成現算特徵：查詢當下才算，訓練和上線套同一份邏輯', why: '第 07 節：現算特徵在離線與線上查詢時當場算，兩邊自動套用同一份轉換邏輯。購物車金額要到查詢當下才拿得到，正好在那時候算；相除是四則運算，當場算很快。' },
        { text: '讓後端工程師在線上服務的程式裡，拿到金額之後自己除', why: '線上算得出來，可是訓練那邊得另寫一份同樣的除法。同一個特徵有兩份實作，就是第 01 節說的訓練／上線不一致。' },
      ],
      answer: 1,
      explain: '下面換不同的特徵和放法，看訓練與線上兩邊各拿不拿得到、是不是同一份邏輯。',
      panel: res3,
      panelTitle: '看結果：三種特徵 × 三種放法',
    },
  ];

  // ── 題組 ──
  const n = questions.length;
  const okState = (s) => s && Array.isArray(s.picks) && s.picks.length === n
    && s.picks.every((p) => p === null || (Number.isInteger(p) && p >= 0 && p < 3))
    && Number.isInteger(s.cur) && s.cur >= 0 && s.cur < n;
  const saved = ctx.persist('judge', { default: { cur: 0, picks: Array(n).fill(null) }, validate: okState, version: 1 });

  const tabs = choiceGroup(questions.map((q, i) => ({ id: String(i), label: `第 ${i + 1} 題` })), {
    label: '選一題', variant: 'pill', value: String(saved.get().cur),
    onChange: (id) => { if (id == null) return; saved.set({ ...saved.get(), cur: Number(id) }); render(); },
  });
  const qTitle = h('p', { class: 'fj-title' });
  const qText = h('p', {});
  const opts = h('ul', { class: 'fj-opts', role: 'group', 'aria-label': '選一個答案' });
  const fb = note({ tone: 'info', html: '' });
  fb.classList.add('fj-fb');
  const resHead = h('p', { class: 'fj-head' });
  const resSlot = h('div', {});
  const resBox = h('div', { class: 'fj-res' }, resHead, resSlot);
  const count = h('small', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { saved.reset(); render(); } }, '全部重來');

  el.append(h('div', { class: 'fj' },
    tabs.el,
    h('div', { class: 'fj-q' }, qTitle, qText, opts, fb),
    resBox,
    h('div', { class: 'fj-foot' }, count, reset)));

  function pick(i) {
    const s = saved.get();
    const picks = s.picks.slice();
    picks[s.cur] = i;
    saved.set({ ...s, picks });
    render();
  }

  function render() {
    const { cur, picks } = saved.get();
    const q = questions[cur];
    tabs.set(String(cur));
    qTitle.textContent = `第 ${cur + 1} 題：${q.title}`;
    qText.innerHTML = inlineMd(q.q);
    const p = picks[cur];
    opts.replaceChildren(...q.options.map((o, i) => h('li', {},
      h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': String(p === i), onclick: () => pick(i), html: inlineMd(o.text) }))));
    if (p == null) {
      fb.say('<p>先選一個答案。選完會告訴你對不對、為什麼，並在下面放一個可以點點看的結果。</p>', 'info');
    } else {
      const ok = p === q.answer;
      const head = ok ? '<strong>答對了。</strong>' : `<strong>不對。</strong>答案是「${inlineMd(q.options[q.answer].text)}」。你選的這個：`;
      fb.say(`<p>${head}${inlineMd(q.options[p].why)}</p>${ok ? '' : `<p>正解為什麼對：${inlineMd(q.options[q.answer].why)}</p>`}<p>${inlineMd(q.explain)}</p>`, ok ? 'ok' : 'bad');
    }
    // 先猜再看：作答之後才亮出結果
    resBox.hidden = p == null;
    if (resSlot.firstChild !== q.panel) resSlot.replaceChildren(q.panel);
    resHead.textContent = q.panelTitle;
    const done = picks.filter((x, i) => x === questions[i].answer).length;
    const tried = picks.filter((x) => x != null).length;
    count.textContent = `答對 ${done}／${n} 題（作答 ${tried} 題）`;
    reset.disabled = tried === 0;
  }

  draw1();
  draw2();
  draw3();
  render();
}
