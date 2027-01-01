// 第 08 節：三個判斷，沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/dagster-assets/dagster-assets_ext.py）末節三個挑戰：
//   1. LEVEL 1：新資產接在客戶特徵表下游 → 驗收看「圖上接對了」＋「這次實體化的中繼資料記了 5 列」，不是看執行成功
//   2. LEVEL 2：客戶特徵表加 blocking 檢查、故意弄壞一筆資料 → 只設 severity 不會擋；資料正常時看不出差別，要弄壞一筆才驗得到
//   3. LEVEL 3：換 IO manager 後，只回傳「我做完了」紀錄的報表資產本來就不經過 IO manager → 儲存目錄裡沒有它的檔案是正常的
//      原題的「依型別決定格式」與 pickle 前文沒解釋，不考；只用第 05 節的預設存法與 CSV 版。
// 這裡沒有新的實測數字：5 列是題目本身的要求；檔名、報表的紀錄內容照抄第 04、05 節。
// 三個「交回來的版本」與「弄壞一筆」都是假設的情況，畫面上也這樣寫。
// 改題目或內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const VERSIONS = {
  good: {
    label: '版本甲',
    desc: '新資產把客戶特徵表寫成參數，並把列數記進中繼資料',
    linked: true,
    meta: '列數 5，附前幾列預覽',
    verdict: ['ok', '圖上接在客戶特徵表下游，中繼資料記著 5 列。兩項都親眼看到了，可以接受。'],
  },
  typo: {
    label: '版本乙',
    desc: '新資產用 deps 字串接上游，名字少打一個字',
    linked: false,
    meta: '列數 5，附前幾列預覽',
    verdict: ['bad', '執行照樣成功、中繼資料也有，但圖上它接在一個沒人負責算的外部資產後面，跟客戶特徵表沒有連線；它不會等客戶特徵表算完（第 04 節）。不能接受。'],
  },
  nometa: {
    label: '版本丙',
    desc: '新資產把客戶特徵表寫成參數，但沒有記任何中繼資料',
    linked: true,
    meta: null,
    verdict: ['bad', '圖上接對了，但這次實體化沒有留下列數，你沒辦法不打開資料就確認它真的挑出 5 位。要請對方把列數記進中繼資料再交回來。'],
  },
};

const CHECK_MODES = {
  blocking: { label: '有檢查，設成 blocking' },
  severity: { label: '有檢查，只把嚴重程度設成 ERROR' },
  none: { label: '沒有檢查' },
};

const STORES = {
  default: { label: '預設的存法', files: ['raw_orders', 'clean_orders', 'customer_features'], note: '檔名＝資產名，沒有副檔名（第 05 節）' },
  csv: { label: '換成第 05 節的 CSV 版', files: ['clean_orders.csv', 'customer_features.csv', 'raw_orders.csv'], note: '第 05 節實測的落地檔案' },
};

const CSS = `
.da { display: grid; gap: .85rem; line-height: 1.6; }
.da p { margin: 0; }
.da-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.da-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.da-opts .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.da-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.da-fb p + p { margin-top: .4rem; }
.da-res { display: grid; gap: .6rem; }
.da-res[hidden] { display: none; }
.da-head { font-size: .9rem; color: var(--ac-fg-muted); }
.da-ctl { display: grid; gap: .25rem; }
.da-ctl-l { font-size: .9rem; color: var(--ac-fg-muted); }
.da-desc { font-size: .95rem; }
.da-flow { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.da-flow li { display: flex; align-items: center; gap: .35rem; }
.da-node { display: inline-grid; gap: .05rem; padding: .3rem .55rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .9rem; overflow-wrap: anywhere; }
.da-node small { font-size: .8rem; color: var(--ac-fg-muted); }
.da-node.is-new { border-color: var(--ac-accent); border-width: 2px; }
.da-node.is-ext { border-style: dashed; }
.da-node.is-skip { opacity: .55; border-style: dashed; }
.da-node.is-fail { border-color: var(--ac-danger); border-width: 2px; }
.da-arrow { color: var(--ac-fg-muted); }
.da-gap { font-size: .85rem; color: var(--ac-danger); font-weight: 600; }
.da-rows { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.da-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .8rem; align-items: baseline; padding: .4rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.da-k { font-size: .92rem; }
.da-v { font-weight: 600; font-size: .92rem; margin-left: auto; text-align: right; }
.da-v.is-bad { color: var(--ac-danger); }
.da-v.is-ok { color: var(--ac-ok); }
.da-files { margin: 0; padding: .45rem .65rem; border: 1px dashed var(--ac-border); border-radius: var(--ac-radius-sm); font-family: var(--ac-font-mono); font-size: .88rem; overflow-wrap: anywhere; list-style: none; }
.da-sum { padding: .5rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.da-sum.is-bad { border-left-color: var(--ac-danger); }
.da-sum.is-ok { border-left-color: var(--ac-ok); }
.da-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.da-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.da-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
`;

export function mount(el, ctx) {
  const { h, note, choiceGroup, inlineMd } = ctx.lib;
  ctx.css(CSS);
  const fine = (t) => h('p', { class: 'da-fine' }, t);
  const sumBox = () => h('p', { class: 'da-sum', role: 'status' });
  const setSum = (box, tone, html) => { box.className = `da-sum${tone ? ` is-${tone}` : ''}`; box.innerHTML = html; };
  const node = (name, sub, cls = '') => h('span', { class: `da-node ${cls}` }, name, sub ? h('small', {}, sub) : null);
  const arrow = () => h('span', { class: 'da-arrow', 'aria-hidden': 'true' }, '→');
  const flow = (items, label) => h('ul', { class: 'da-flow', 'aria-label': label },
    ...items.map((it, i) => h('li', {}, i ? arrow() : null, it)));
  const row = (k, v, tone) => h('li', { class: 'da-row' }, h('span', { class: 'da-k' }, k), h('span', { class: `da-v${tone ? ` is-${tone}` : ''}` }, v));

  // ── 結果一：三個假設的交件版本，執行都成功，差在圖與中繼資料 ──
  let ver = 'good';
  const desc1 = h('p', { class: 'da-desc' });
  const graph1 = h('div', {});
  const rows1 = h('ul', { class: 'da-rows' });
  const sum1 = sumBox();
  const verPick = choiceGroup(Object.entries(VERSIONS).map(([id, v]) => ({ id, label: v.label })), {
    label: '交回來的版本', variant: 'seg', value: ver,
    onChange: (id) => { if (id == null) return; ver = id; draw1(); } });
  function draw1() {
    const v = VERSIONS[ver];
    desc1.textContent = `假設交回來的是：${v.desc}。`;
    const newNode = node('新資產', '消費最高的 5 位客戶', 'is-new');
    if (v.linked) {
      graph1.replaceChildren(flow([node('原始訂單'), node('清好的訂單'), node('客戶特徵表'), newNode], 'UI 上的圖'));
    } else {
      graph1.replaceChildren(
        flow([node('原始訂單'), node('清好的訂單'), node('客戶特徵表')], 'UI 上的圖：原本那條線'),
        flow([node('名字打錯的那個', '外部資產，沒人負責算', 'is-ext'), newNode], 'UI 上的圖：新資產接在哪裡'),
        h('p', { class: 'da-gap' }, '新資產和客戶特徵表之間沒有連線'));
    }
    rows1.replaceChildren(
      row('執行結果', '成功，沒有錯誤訊息'),
      row('圖上接在客戶特徵表下游', v.linked ? '是' : '否', v.linked ? 'ok' : 'bad'),
      row('這次實體化的中繼資料', v.meta || '沒有列數', v.meta ? 'ok' : 'bad'));
    setSum(sum1, v.verdict[0], v.verdict[1]);
  }
  const res1 = h('div', { class: 'da-res' }, verPick.el, desc1, graph1, rows1, sum1,
    fine('切換三個版本看看：執行結果一欄都一樣是成功，真正分得出好壞的是另外兩欄。三個版本都是假設的情況。'));

  // ── 結果二：檢查怎麼設 × 資料正不正常 ──
  let mode = 'blocking';
  let broken = false;
  const graph2 = h('div', {});
  const rows2 = h('ul', { class: 'da-rows' });
  const sum2 = sumBox();
  const modePick = choiceGroup(Object.entries(CHECK_MODES).map(([id, m]) => ({ id, label: m.label })), {
    label: '檢查怎麼設', variant: 'seg', value: mode,
    onChange: (id) => { if (id == null) return; mode = id; draw2(); } });
  const dataPick = choiceGroup([
    { id: 'ok', label: '資料正常' },
    { id: 'bad', label: '故意弄壞一筆' },
  ], { label: '這次的資料', variant: 'seg', value: 'ok',
    onChange: (id) => { if (id == null) return; broken = id === 'bad'; draw2(); } });
  function draw2() {
    const hasCheck = mode !== 'none';
    const failed = hasCheck && broken;
    const blocked = failed && mode === 'blocking';
    const checkText = !hasCheck ? '—' : failed ? '失敗' : '通過';
    graph2.replaceChildren(flow([
      node('原始訂單', '已實體化'),
      node('清好的訂單', '已實體化'),
      node('客戶特徵表', hasCheck ? `已實體化・檢查${checkText}` : '已實體化', failed ? 'is-fail' : ''),
      node('下游的報表', blocked ? '沒跑' : '已實體化', blocked ? 'is-skip' : ''),
    ], '這次執行每個資產的結果'));
    rows2.replaceChildren(
      row('檢查結果', checkText, failed ? 'bad' : hasCheck ? 'ok' : ''),
      row('下游的報表', blocked ? '沒跑，被擋下來' : '照樣跑了', blocked ? 'ok' : broken ? 'bad' : ''),
      row('整次執行', blocked ? '失敗，訊息說出是哪個檢查沒過' : '沒有被擋下'));
    if (!broken) {
      setSum(sum2, '', '資料正常時，三種設定看起來一模一樣：檢查通過（或沒有檢查），下游照樣跑。只看到「通過」，證明不了它擋得住。切到「故意弄壞一筆」看看。');
    } else if (mode === 'blocking') {
      setSum(sum2, 'ok', '檢查失敗，下游的報表沒有跑：壞掉的資料沒有往下流。這就是要親眼看到的證據，看到了才算這個檢查真的擋得住。');
    } else if (mode === 'severity') {
      setSum(sum2, 'bad', '檢查失敗了，也標成最嚴重的 ERROR，但下游照樣跑：嚴重程度只決定這筆紀錄長什麼樣，真正踩煞車的是 blocking（第 06 節）。');
    } else {
      setSum(sum2, 'bad', '沒有檢查，壞掉的那一筆一路流到下游，而且沒有任何紀錄說它不對。');
    }
  }
  const res2 = h('div', { class: 'da-res' },
    h('div', { class: 'da-ctl' }, h('span', { class: 'da-ctl-l' }, '檢查怎麼設'), modePick.el),
    h('div', { class: 'da-ctl' }, h('span', { class: 'da-ctl-l' }, '這次的資料'), dataPick.el),
    graph2, rows2, sum2,
    fine('「弄壞一筆」是你請人刻意做的驗收，不是資料真的壞了。'));

  // ── 結果三：換儲存方式，報表從來都不會有檔案 ──
  let store = 'default';
  const files3 = h('ul', { class: 'da-files', 'aria-label': '儲存目錄裡的檔案' });
  const fileNote = fine('');
  const rows3 = h('ul', { class: 'da-rows' });
  const sum3 = sumBox();
  const storePick = choiceGroup(Object.entries(STORES).map(([id, s]) => ({ id, label: s.label })), {
    label: '儲存方式', variant: 'seg', value: store,
    onChange: (id) => { if (id == null) return; store = id; draw3(); } });
  function draw3() {
    const s = STORES[store];
    files3.replaceChildren(...s.files.map((f) => h('li', {}, f)));
    fileNote.textContent = `儲存目錄裡的檔案：${s.note}。`;
    rows3.replaceChildren(
      row('三個資產函式改了幾個字', '一個字都沒改', 'ok'),
      row('儲存目錄裡有報表的檔案嗎', '沒有'),
      row('報表這次實體化的紀錄', '收件人 3 位、狀態「已寄出（模擬）」', 'ok'));
    setSum(sum3, 'ok', store === 'default'
      ? '用預設的存法，儲存目錄裡一樣沒有報表的檔案。報表只回傳「我做完了」的紀錄、不傳資料，本來就沒有東西交給 IO manager 存。切到 CSV 版再看一次。'
      : '換成 CSV 版，三張表都變成 CSV 檔，報表還是沒有檔案：這跟存法無關。要確認報表有跑，看它這次實體化的紀錄；要確認改動範圍，看資產函式一個字都沒動。');
  }
  const res3 = h('div', { class: 'da-res' },
    h('div', { class: 'da-ctl' }, h('span', { class: 'da-ctl-l' }, '儲存方式'), storePick.el),
    fileNote, files3, rows3, sum3);

  const questions = [
    {
      title: '新資產接上了沒',
      q: '你請人在管線裡加一份新資產：從客戶特徵表挑出消費最高的 5 位客戶。對方交回來說做好了。你要看到什麼才接受？',
      options: [
        { text: '實體化整條線，執行結果是成功，沒有任何錯誤訊息', why: '成功只代表沒有東西丟例外。第 04 節那個名字打錯的報表，執行一樣是成功，卻根本沒有等上游。' },
        { text: '圖上它接在客戶特徵表下游，這次實體化的中繼資料也記著 5 列', why: '圖說的是它真的接在對的上游後面；中繼資料說的是這一次真的算出 5 列。兩樣都是你自己看得到的結果。' },
        { text: '交回來的說明寫著已接上客戶特徵表，也確認過回傳 5 位客戶', why: '說明是對方的說法，不是你看到的結果。接在哪裡要看圖，算出幾列要看這次實體化的中繼資料。' },
      ],
      answer: 1,
      explain: '資產的好處是每一次實體化都留下證據：接在哪裡看圖，算出什麼看中繼資料。下面切換三個假設的交件版本，看哪一欄分得出好壞。',
      panel: res1,
      panelTitle: '看結果：三個版本的執行結果、圖與中繼資料',
    },
    {
      title: '檢查擋不擋得住',
      q: '客戶特徵表裡有一欄是比例，合理的值只能在 0 到 1 之間，也不能是空的。你要的是：這欄一出現不合理的值，下游就不要跑。你會怎麼交代？',
      options: [
        { text: '在客戶特徵表掛一個資產檢查，把結果的嚴重程度設成最嚴重的 ERROR', why: '嚴重程度只影響這筆紀錄長什麼樣，不會踩煞車；檢查失敗時下游照樣跑（第 06 節）。' },
        { text: '在清資料那一步用日誌印出這一欄的最小值和最大值，有人看到不對再處理', why: '日誌是給人當下讀的，事後會被沖掉；而且它不會擋任何東西，等有人看到時下游早就用掉了。' },
        { text: '在客戶特徵表掛一個 blocking 的資產檢查，再弄壞一筆資料，確認下游沒跑', why: 'blocking 才會踩煞車。再刻意弄壞一筆資料，親眼看到下游沒跑，才知道它真的擋得住；資料正常時只會看到「通過」。' },
      ],
      answer: 2,
      explain: '兩件事要分開看：怎麼設才會擋（blocking），以及怎麼證明它擋得住（刻意弄壞一筆，看下游有沒有跑）。下面切換設定與資料，看下游跑不跑。',
      panel: res2,
      panelTitle: '看結果：檢查的設定 × 這次的資料',
    },
    {
      title: '報表為什麼沒有檔案',
      q: '你請人把儲存方式換成第 05 節的 CSV 版。交回來後打開儲存目錄：三張表都是 CSV 檔，但第 04 節那個報表資產找不到任何檔案。你會怎麼判斷？',
      options: [
        { text: '正常，可以接受：報表不傳資料，本來就沒東西給 IO manager 存；看它這次實體化的紀錄在不在', why: '報表只回傳「我做完了」的紀錄，不交出資料，IO manager 沒有東西可存。它有沒有跑，看的是這次實體化的紀錄。' },
        { text: '不能接受：每個資產都該有一個檔案，少了報表代表新的 IO manager 漏存了它', why: '不是每個資產都會交出資料讓 IO manager 存。第 04 節的報表不傳值，換回預設存法也一樣沒有檔案。' },
        { text: '不能接受：沒有檔案代表報表根本沒跑，要改成把上游寫成參數才會跑', why: '沒有檔案不等於沒跑；報表有沒有跑要看它這次實體化的紀錄。把它改成參數，反而會把整張上游的表搬進記憶體，這正是第 04 節想避開的。' },
      ],
      answer: 0,
      explain: '有沒有檔案，是「有沒有交出資料」的問題；有沒有跑，看實體化的紀錄。下面切換儲存方式，看報表在哪一種存法下都沒有檔案。',
      panel: res3,
      panelTitle: '看結果：兩種存法的儲存目錄',
    },
  ];

  // ── 題組 ──
  const n = questions.length;
  const okState = (s) => s && Array.isArray(s.picks) && s.picks.length === n
    && s.picks.every((p) => p === null || (Number.isInteger(p) && p >= 0 && p < 3))
    && Number.isInteger(s.cur) && s.cur >= 0 && s.cur < n;
  const saved = ctx.persist('judge', { default: { cur: 0, picks: Array(n).fill(null) }, validate: okState, version: 1 });

  const tabs = choiceGroup(questions.map((q, i) => ({ id: String(i), label: `第 ${i + 1} 題：${q.title}` })), {
    label: '選一題', variant: 'pill', value: String(saved.get().cur),
    onChange: (id) => { if (id == null) return; saved.set({ ...saved.get(), cur: Number(id) }); render(); },
  });
  const qText = h('p', {});
  const opts = h('ul', { class: 'da-opts', role: 'group', 'aria-label': '選一個答案' });
  const fb = note({ tone: 'info', html: '' });
  fb.classList.add('da-fb');
  const resHead = h('p', { class: 'da-head' });
  const resSlot = h('div', {});
  const resBox = h('div', { class: 'da-res' }, resHead, resSlot);
  const count = h('small', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { saved.reset(); render(); } }, '全部重來');

  el.append(h('div', { class: 'da' },
    tabs.el,
    h('div', { class: 'da-q' }, qText, opts, fb),
    resBox,
    h('div', { class: 'da-foot' }, count, reset)));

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
