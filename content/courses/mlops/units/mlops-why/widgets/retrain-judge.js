// 第 06 節：三個判斷，沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/mlops-why/lesson.py）「你的實驗區」三個挑戰：
//   1. 世界完全不變：定期重訓與監控觸發選哪個（誰做了白工）
//   2. 有人提議把監控觸發的門檻從 0.85 調到 0.95：要不要接受（兩欄一起看）
//   3. 標籤晚 6 個月：哪幾個定期重訓設定才算「贏過」監控觸發（平均準確率更高、重訓次數更少，兩件同時成立）
// 數字全部照抄，不在這裡重算：
//   - 挑戰一、三的表格：notebook 末節「LEVEL 1 參考解答」「LEVEL 3 提示與驗證」。
//   - 挑戰二的表格：notebook「LEVEL 2 參考解答」（課文第 03 節列了其中五格，少 0.75 那格）。
//   - 標籤晚 6 個月的監控觸發 0.796、14 次：課文第 04 節。
// 注意：notebook 的 run() 裡，定期重訓一律用當月的資料（不受標籤延遲影響），所以挑戰三的定期重訓數字和延遲 0 時相同。
// 改題目或數字時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const STILL = [
  { name: '不重訓', mean: 0.926, n: 0 },
  { name: '定期重訓（每 3 個月）', mean: 0.922, n: 7 },
  { name: '監控觸發（門檻 0.85）', mean: 0.926, n: 0 },
];
const THRESH = [
  { t: '0.70', mean: 0.829, n: 2 },
  { t: '0.75', mean: 0.849, n: 2 },
  { t: '0.80', mean: 0.870, n: 3 },
  { t: '0.85', mean: 0.889, n: 4 },
  { t: '0.90', mean: 0.903, n: 7 },
  { t: '0.95', mean: 0.916, n: 23 },
];
const LATE_MONITOR = { name: '監控觸發（門檻 0.85、標籤晚 6 個月）', mean: 0.796, n: 14 };
const LATE_PERIODIC = [
  { id: '1', name: '每 1 個月定期重訓', mean: 0.916, n: 23 },
  { id: '3', name: '每 3 個月定期重訓', mean: 0.900, n: 7 },
  { id: '6', name: '每 6 個月定期重訓', mean: 0.867, n: 3 },
];
const MAX_N = 23;

const CSS = `
.rj { display: grid; gap: .85rem; line-height: 1.6; }
.rj p { margin: 0; }
.rj-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.rj-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.rj-opts .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.rj-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.rj-fb p + p { margin-top: .4rem; }
.rj-res { display: grid; gap: .6rem; }
.rj-res[hidden] { display: none; }
.rj-head { font-size: .9rem; color: var(--ac-fg-muted); }
.rj-rows { display: grid; gap: .5rem; margin: 0; padding: 0; list-style: none; }
.rj-row { display: grid; gap: .15rem .8rem; grid-template-columns: minmax(0, 1fr) auto; align-items: center; padding: .45rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.rj-row.is-hl { border-color: var(--ac-accent); }
.rj-name { font-weight: 600; }
.rj-acc { font-variant-numeric: tabular-nums; white-space: nowrap; }
.rj-cost { grid-column: 1 / -1; display: flex; align-items: center; gap: .5rem; flex-wrap: wrap; font-size: .9rem; color: var(--ac-fg-muted); }
.rj-dots { display: inline-flex; flex-wrap: wrap; gap: 3px; max-width: 100%; }
.rj-dots i { width: 8px; height: 12px; border-radius: 2px; background: var(--ac-accent); }
.rj-slider { display: grid; gap: .15rem; }
.rj-slider input[type="range"] { width: 100%; min-height: 36px; margin: 0; accent-color: var(--ac-accent); }
.rj-slider output { font-weight: 700; font-variant-numeric: tabular-nums; }
.rj-sum { padding: .5rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.rj-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.rj-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.rj-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
`;

export function mount(el, ctx) {
  const { h, note, choiceGroup, inlineMd } = ctx.lib;
  ctx.css(CSS);

  // 一列結果：名稱、平均準確率、重訓次數（一次一格，格子數就是帳單）
  function row({ name, mean, n }, hl = false) {
    const dots = h('span', { class: 'rj-dots', 'aria-hidden': 'true' }, ...Array.from({ length: n }, () => h('i', {})));
    return h('li', { class: `rj-row${hl ? ' is-hl' : ''}` },
      h('span', { class: 'rj-name' }, name),
      h('span', { class: 'rj-acc' }, `平均 ${mean.toFixed(3)}`),
      h('span', { class: 'rj-cost' }, `重訓 ${n} 次`, n ? dots : null));
  }
  const rows = (list, hlIdx = -1) => h('ul', { class: 'rj-rows' }, ...list.map((x, i) => row(x, i === hlIdx)));
  const fine = (t) => h('p', { class: 'rj-fine' }, t);

  // ── 結果一：世界完全不變 ──
  const res1 = h('div', { class: 'rj-res' },
    rows(STILL),
    h('p', { class: 'rj-sum' }, '世界沒變，監控觸發一次都沒被觸發，成績和不重訓一樣；定期重訓照樣重訓 7 次，平均還低了一點點。'),
    fine('一格是一次重訓。世界完全不變，其餘維持預設。數字出處：實驗場同一份模擬（2026-12-10 版）的參考解答。'));

  // ── 結果二：門檻拉桿 ──
  const sid = `rj-${Math.random().toString(36).slice(2, 9)}`;
  const out2 = h('output', { for: sid });
  const range = h('input', { type: 'range', id: sid, min: 0, max: THRESH.length - 1, step: 1, value: 3 });
  const list2 = h('div', {});
  const sum2 = h('p', { class: 'rj-sum', role: 'status' });
  function draw2() {
    const i = Number(range.value);
    const cur = THRESH[i];
    const base = THRESH[3];
    out2.textContent = cur.t;
    range.setAttribute('aria-valuetext', `門檻 ${cur.t}`);
    list2.replaceChildren(rows([
      { name: '門檻 0.85（現在）', mean: base.mean, n: base.n },
      { name: `門檻 ${cur.t}`, mean: cur.mean, n: cur.n },
    ], 1));
    if (i === 3) sum2.textContent = '拉動拉桿，看換一個門檻時兩欄各變多少。';
    else if (i > 3) sum2.textContent = `門檻 ${cur.t}：平均準確率高一點（${base.mean.toFixed(3)} → ${cur.mean.toFixed(3)}），重訓次數從 ${base.n} 次變成 ${cur.n} 次。${cur.n >= MAX_N ? '模擬總共只有 23 個月，等於每個月都在重訓。' : ''}值不值得，要拿你的成本表來對。`;
    else sum2.textContent = `門檻 ${cur.t}：重訓次數少了（${base.n} → ${cur.n} 次），平均準確率也掉了（${base.mean.toFixed(3)} → ${cur.mean.toFixed(3)}）。門檻太低，就是掉到很慘才救。`;
  }
  range.addEventListener('input', draw2);
  const res2 = h('div', { class: 'rj-res' },
    h('div', { class: 'rj-slider' }, h('label', { for: sid }, '監控觸發門檻：', out2), range),
    list2, sum2,
    fine('一格是一次重訓。世界變化速度 0.12、標籤當月就到，跟第 03 節的表格同一組設定。數字出處：實驗場同一份模擬（2026-12-10 版）的參考解答。'));

  // ── 結果三：標籤晚 6 個月，挑一個定期重訓設定來比 ──
  let cand = '6';
  const list3 = h('div', {});
  const sum3 = h('p', { class: 'rj-sum', role: 'status' });
  const candPick = choiceGroup(LATE_PERIODIC.map((c) => ({ id: c.id, label: `每 ${c.id} 個月` })), {
    label: '拿哪一個定期重訓設定來比', variant: 'seg', value: cand,
    onChange: (id) => { if (id == null) return; cand = id; draw3(); },
  });
  function draw3() {
    const c = LATE_PERIODIC.find((x) => x.id === cand);
    list3.replaceChildren(rows([LATE_MONITOR, c], 1));
    const acc = c.mean > LATE_MONITOR.mean;
    const cheap = c.n < LATE_MONITOR.n;
    const accTxt = `平均準確率${acc ? '更高' : '更低'}（${c.mean.toFixed(3)} 對 ${LATE_MONITOR.mean.toFixed(3)}）`;
    const nTxt = `重訓${cheap ? '更少' : '更多'}（${c.n} 次對 ${LATE_MONITOR.n} 次）`;
    sum3.textContent = acc && cheap
      ? `${c.name}：${accTxt}，${nTxt}。兩欄同時成立，算贏。`
      : `${c.name}：${accTxt}，但${nTxt}。只贏一欄不算贏，那只是換個地方花錢。`;
  }
  const res3 = h('div', { class: 'rj-res' },
    candPick.el, list3, sum3,
    fine('一格是一次重訓。監控觸發的數字是第 04 節表格最後一列；三個定期重訓設定的數字出處：實驗場同一份模擬（2026-12-10 版）的參考解答。'));

  const questions = [
    {
      title: '世界沒變',
      q: '假設你確定這兩年客戶的組成和「什麼樣的人會走」都沒變。你要在兩種做法裡選一個：每 3 個月定期重訓，或準確率掉到 0.85 以下才重訓（監控觸發）。選哪一個？',
      options: [
        { text: '定期重訓：就算世界沒變，固定更新一次也不會有壞處', why: '有壞處。世界沒變時，新資料裡沒有新東西可學，每次重訓都是成本；而且重訓不保證變好，這裡平均還低了一點點（0.922 對 0.926）。' },
        { text: '兩種都不要：世界沒變，模型就不會過期，省下量準確率的力氣', why: '這兩年的成績確實一樣，但第 01 節說過：模型會安靜地爛掉，只有持續量才看得見。不量，你連「世界沒變」都無從確認。' },
        { text: '監控觸發：世界沒變時它不會重訓，世界開始變時它會先看到', why: '它在該省的時候自己安靜下來，一次都沒重訓，成績跟不重訓一樣；同時它一直在量準確率，世界真的變了才動手。' },
      ],
      answer: 2,
      explain: '定期重訓在穩定的世界裡是純成本，這正是監控觸發存在的理由；它的前提是你真的有在量準確率。',
      panel: res1,
      panelTitle: '看結果：世界完全不變時的 24 個月',
    },
    {
      title: '門檻調高',
      q: '監控觸發的門檻現在是 0.85。團隊裡有人提議調到 0.95，理由是「門檻越高，模型越不會掉下去」。這個提議要不要接受？',
      options: [
        { text: '先並排看兩欄：準確率多了多少、重訓多了幾次，再對照成本表決定', why: '門檻越高越常重訓，準確率買到的卻越來越少；划不划算，要看一次重訓花多少、準確率掉一點要賠多少。' },
        { text: '接受：多重訓幾次只是多花一點力氣，準確率高才是正事', why: '平均準確率確實會變高，但只看了一欄。第 03 節說過，重訓次數就是成本：算力、工程師的時間、每一次上線的風險。' },
        { text: '不接受：門檻越高重訓越頻繁，重訓次數越少一定越划算', why: '一樣只看了一欄。照這個想法，門檻越低越好，但重訓少了，平均準確率也跟著掉，等於掉到很慘才救。' },
      ],
      answer: 0,
      explain: '門檻太高等於天天重訓，太低等於掉到很慘才救。拉一下下面的拉桿，看兩欄怎麼一起動。',
      panel: res2,
      panelTitle: '看結果：換一個門檻，兩欄各變多少',
    },
    {
      title: '標籤晚到',
      q: '你的專案標籤要晚 6 個月才到。監控觸發（門檻 0.85）在這種情況下平均 0.796、重訓 14 次。你想改用定期重訓，手上有三個候選：每 1 個月（平均 0.916、重訓 23 次）、每 3 個月（0.900、7 次）、每 6 個月（0.867、3 次）。這裡說的「贏」，是平均準確率更高，而且重訓次數更少，兩件同時成立。哪一個說法對？',
      options: [
        { text: '只有每 1 個月算贏：它的平均準確率最高，比監控觸發高最多', why: '平均準確率最高沒錯，但重訓 23 次，比監控觸發的 14 次還多，只贏了一欄。' },
        { text: '每 3 個月和每 6 個月都算贏：兩個都比監控觸發準，也都重訓得比較少', why: '兩個都是平均準確率更高（0.900、0.867 對 0.796），重訓次數也更少（7 次、3 次對 14 次），兩件同時成立。' },
        { text: '只有每 6 個月算贏：它重訓最少，平均準確率也比監控觸發高', why: '每 6 個月確實算贏，但「重訓最少」不是條件；每 3 個月同樣兩欄都贏過監控觸發。' },
      ],
      answer: 1,
      explain: '標籤晚到時，監控觸發又慢又忙，簡單的定期重訓反而贏它。所以第 04 節說，先問標籤多久會到，再決定要不要做監控觸發。',
      panel: res3,
      panelTitle: '看結果：挑一個定期重訓設定，跟監控觸發比兩欄',
    },
  ];

  // ── 題組 ──
  const n = questions.length;
  const okState = (s) => s && Array.isArray(s.picks) && s.picks.length === n
    && s.picks.every((p) => p === null || (Number.isInteger(p) && p >= 0 && p < 3))
    && Number.isInteger(s.cur) && s.cur >= 0 && s.cur < n;
  const store = ctx.persist('judge', { default: { cur: 0, picks: Array(n).fill(null) }, validate: okState, version: 2 });

  const tabs = choiceGroup(questions.map((q, i) => ({ id: String(i), label: `第 ${i + 1} 題：${q.title}` })), {
    label: '選一題', variant: 'pill', value: String(store.get().cur),
    onChange: (id) => { if (id == null) return; store.set({ ...store.get(), cur: Number(id) }); render(); },
  });
  const qText = h('p', {});
  const opts = h('ul', { class: 'rj-opts', role: 'group', 'aria-label': '選一個答案' });
  const fb = note({ tone: 'info', html: '' });
  fb.classList.add('rj-fb');
  const resHead = h('p', { class: 'rj-head' });
  const resSlot = h('div', {});
  const resBox = h('div', { class: 'rj-res' }, resHead, resSlot);
  const count = h('small', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { store.reset(); render(); } }, '全部重來');

  el.append(h('div', { class: 'rj' },
    tabs.el,
    h('div', { class: 'rj-q' }, qText, opts, fb),
    resBox,
    h('div', { class: 'rj-foot' }, count, reset)));

  function pick(i) {
    const s = store.get();
    const picks = s.picks.slice();
    picks[s.cur] = i;
    store.set({ ...s, picks });
    render();
  }

  function render() {
    const { cur, picks } = store.get();
    const q = questions[cur];
    tabs.set(String(cur));
    qText.innerHTML = inlineMd(q.q);
    const p = picks[cur];
    opts.replaceChildren(...q.options.map((o, i) => h('li', {},
      h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': String(p === i), onclick: () => pick(i), html: inlineMd(o.text) }))));
    if (p == null) {
      fb.say('<p>先選一個答案。選完會告訴你對不對，並把這個情況的模擬結果放在下面。</p>', 'info');
    } else {
      const ok = p === q.answer;
      const head = ok ? '<strong>答對了。</strong>' : `<strong>不對。</strong>答案是「${inlineMd(q.options[q.answer].text)}」。`;
      fb.say(`<p>${head}${inlineMd(q.options[p].why)}</p><p>${inlineMd(q.explain)}</p>`, ok ? 'ok' : 'bad');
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

  draw2();
  draw3();
  render();
}
