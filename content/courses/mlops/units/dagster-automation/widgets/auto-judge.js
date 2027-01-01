// 第 07 節：三個判斷，沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/dagster-automation/dagster-automation_ext.py）末節三個挑戰：
//   1. LEVEL 1：每週一 9 點、帶參數的排程 → 驗收看時區那一欄、接下來的觸發時刻、單子上的參數與 run_key，不是看「載入沒報錯」
//   2. LEVEL 2：感測器限制一次最多送 2 張單子 → 要丟超過上限的檔案、連問幾次 tick 才驗得到「留到下一次」；
//      cursor 若記下「看到的全部」而不是「送出去的」，多的檔案就永遠不會被處理。原題的 mtime 前文沒解釋，不用。
//   3. LEVEL 3：每日那一片掛 on_cron、下游掛 eager → 3 點過了、上游還沒更新時沒有請求是正常的（第 05 節）。
//      原題的 get_requested_partitions 不用；面板只畫「哪個時刻、誰被請求」。
// 這裡沒有新的實測數字：預設 500 筆、UTC 預設、run_key 防重複、on_cron 等上游、eager 跟上游，都照課文第 01–05 節。
// 交件版本、檔案名稱、上游到達的時刻都是假設的情況，畫面上也這樣寫。
// 改題目或內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const VERSIONS = {
  good: { label: '版本甲', desc: '寫了台北時區、帶了 1000 筆的參數、run_key 用當天日期', tz: true, rows: true, key: true },
  notz: { label: '版本乙', desc: '帶了參數與 run_key，但沒寫時區', tz: false, rows: true, key: true },
  norows: { label: '版本丙', desc: '寫了時區與 run_key，但單子沒帶參數', tz: true, rows: false, key: true },
  nokey: { label: '版本丁', desc: '寫了時區、帶了參數，但沒給 run_key', tz: true, rows: true, key: false },
};

const FILES = ['a.csv', 'b.csv', 'c.csv', 'd.csv', 'e.csv'];

const CSS = `
.dz { display: grid; gap: .85rem; line-height: 1.6; }
.dz p { margin: 0; }
.dz-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.dz-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.dz-opts .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.dz-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.dz-fb p + p { margin-top: .4rem; }
.dz-res { display: grid; gap: .6rem; }
.dz-res[hidden] { display: none; }
.dz-head { font-size: .9rem; color: var(--ac-fg-muted); }
.dz-ctl { display: grid; gap: .25rem; }
.dz-ctl-l { font-size: .9rem; color: var(--ac-fg-muted); }
.dz-desc { font-size: .95rem; }
.dz-rows { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.dz-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .8rem; align-items: baseline; padding: .4rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.dz-k { font-size: .92rem; }
.dz-v { font-weight: 600; font-size: .92rem; margin-left: auto; text-align: right; }
.dz-v.is-bad { color: var(--ac-danger); }
.dz-v.is-ok { color: var(--ac-ok); }
.dz-ticks { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.dz-tick { display: grid; grid-template-columns: 5.2rem 1fr; gap: .2rem .6rem; align-items: baseline; padding: .4rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .92rem; }
.dz-tick b { font-weight: 700; }
.dz-tick.is-ev { border-style: dashed; background: transparent; color: var(--ac-fg-muted); }
.dz-tick.is-hit { border-color: var(--ac-accent); border-width: 2px; }
.dz-tick.is-bad { border-color: var(--ac-danger); border-width: 2px; }
.dz-files { display: flex; flex-wrap: wrap; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.dz-file { padding: .2rem .5rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); font-family: var(--ac-font-mono); font-size: .86rem; background: var(--ac-surface); }
.dz-file.is-sent { border-color: var(--ac-ok); }
.dz-file.is-lost { border-color: var(--ac-danger); border-style: dashed; }
.dz-file small { font-family: var(--ac-font-sans, inherit); color: var(--ac-fg-muted); margin-left: .3rem; }
.dz-btns { display: flex; flex-wrap: wrap; gap: .45rem; }
.dz-sum { padding: .5rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.dz-sum.is-bad { border-left-color: var(--ac-danger); }
.dz-sum.is-ok { border-left-color: var(--ac-ok); }
.dz-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.dz-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.dz-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
@container (max-width: 420px) { .dz-tick { grid-template-columns: 1fr; } }
`;

export function mount(el, ctx) {
  const { h, note, choiceGroup, inlineMd } = ctx.lib;
  ctx.css(CSS);
  const fine = (t) => h('p', { class: 'dz-fine' }, t);
  const sumBox = () => h('p', { class: 'dz-sum', role: 'status' });
  const setSum = (box, tone, html) => { box.className = `dz-sum${tone ? ` is-${tone}` : ''}`; box.innerHTML = html; };
  const row = (k, v, tone) => h('li', { class: 'dz-row' }, h('span', { class: 'dz-k' }, k), h('span', { class: `dz-v${tone ? ` is-${tone}` : ''}` }, v));
  const ctl = (label, pick) => h('div', { class: 'dz-ctl' }, h('span', { class: 'dz-ctl-l' }, label), pick.el);

  // ── 結果一：四個假設的交件版本，載入都沒報錯，差在時區、觸發時刻、參數、run_key ──
  let ver = 'good';
  const desc1 = h('p', { class: 'dz-desc' });
  const rows1 = h('ul', { class: 'dz-rows' });
  const sum1 = sumBox();
  const verPick = choiceGroup(Object.entries(VERSIONS).map(([id, v]) => ({ id, label: v.label })), {
    label: '交回來的版本', variant: 'seg', value: ver,
    onChange: (id) => { if (id == null) return; ver = id; draw1(); } });
  function draw1() {
    const v = VERSIONS[ver];
    desc1.textContent = `假設交回來的是：${v.desc}。`;
    rows1.replaceChildren(
      row('載入定義（dagster dev 一開）', '成功，沒有錯誤訊息'),
      row('時區那一欄', v.tz ? '台北' : '沒寫，以 UTC 解讀', v.tz ? 'ok' : 'bad'),
      row('接下來的觸發（台北時間）', v.tz ? '每週一 09:00' : '每週一 17:00', v.tz ? 'ok' : 'bad'),
      row('單子帶的參數', v.rows ? '1000 筆' : '沒帶，用預設的 500 筆', v.rows ? 'ok' : 'bad'),
      row('單子的 run_key', v.key ? '那天的日期' : '沒有', v.key ? 'ok' : 'bad'));
    if (ver === 'good') setSum(sum1, 'ok', '時區、觸發時刻、參數、run_key 四欄都親眼看到了，可以接受。');
    else if (ver === 'notz') setSum(sum1, 'bad', '沒寫時區，同一串 cron 以 UTC 解讀，台北時間每週一下午 5 點才跑，差了整整 8 小時（第 02 節）。不能接受。');
    else if (ver === 'norows') setSum(sum1, 'bad', '時間對了，但單子沒帶參數，這一跑照預設只抓 500 筆。要看單子上的參數，不是看程式裡有沒有寫到 1000。不能接受。');
    else setSum(sum1, 'bad', '沒有 run_key，同一天重評估或服務重啟時可能再開一次 run，同一週一就算了兩次（第 02 節）。不能接受。');
  }
  const res1 = h('div', { class: 'dz-res' }, verPick.el, desc1, rows1, sum1,
    fine('切換四個版本看看：「載入沒報錯」那一欄都一樣，真正分得出好壞的是下面四欄。四個版本都是假設的情況。'));

  // ── 結果二：一次最多送 2 張的感測器，兩種 cursor 記法 × 丟幾個檔案，一次一次問 tick ──
  let cmode = 'sent';
  let nFiles = 5;
  let ticks = 0;
  const filesEl = h('ul', { class: 'dz-files', 'aria-label': '收件資料夾裡的檔案' });
  const log2 = h('ol', { class: 'dz-ticks', 'aria-label': '每一次 tick 的結果' });
  const sum2 = sumBox();
  const tickBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => { ticks += 1; draw2(); } }, '問一次 tick');
  const againBtn = h('button', { type: 'button', class: 'ac-btn', onclick: () => { ticks = 0; draw2(); } }, '從頭再來');
  const cPick = choiceGroup([
    { id: 'sent', label: '版本甲：cursor 只記送出去的' },
    { id: 'seen', label: '版本乙：cursor 記看到的全部' },
  ], { label: '交回來的版本', variant: 'seg', value: cmode,
    onChange: (id) => { if (id == null) return; cmode = id; ticks = 0; draw2(); } });
  const nPick = choiceGroup([
    { id: '2', label: '丟 2 個檔案' },
    { id: '5', label: '丟 5 個檔案' },
  ], { label: '驗收時丟幾個檔案', variant: 'seg', value: String(nFiles),
    onChange: (id) => { if (id == null) return; nFiles = Number(id); ticks = 0; draw2(); } });
  function simulate() {
    const files = FILES.slice(0, nFiles);
    let cursor = [];
    const sent = [];
    const out = [];
    for (let t = 0; t < ticks; t++) {
      const fresh = files.filter((f) => !cursor.includes(f));
      if (!fresh.length) { out.push({ skip: true }); continue; }
      const batch = fresh.slice(0, 2);
      sent.push(...batch);
      cursor = cmode === 'sent' ? cursor.concat(batch) : files.slice();
      out.push({ batch });
    }
    return { files, sent, cursor, out };
  }
  function draw2() {
    const { files, sent, out } = simulate();
    const lost = (f) => cmode === 'seen' && ticks > 0 && !sent.includes(f);
    filesEl.replaceChildren(...files.map((f) => {
      const isSent = sent.includes(f);
      const isLost = !isSent && lost(f);
      return h('li', { class: `dz-file${isSent ? ' is-sent' : isLost ? ' is-lost' : ''}` }, f,
        h('small', {}, isSent ? '送過單子' : isLost ? '被記成看過、沒送' : '還沒送'));
    }));
    log2.replaceChildren(...out.map((o, i) => h('li', { class: `dz-tick${o.skip && sent.length < files.length ? ' is-bad' : ''}` },
      h('b', {}, `第 ${i + 1} 次`),
      h('span', {}, o.skip ? 'skip：沒有新檔案' : `${o.batch.length} 張單子（${o.batch.join('、')}）`))));
    if (!out.length) log2.append(h('li', { class: 'dz-tick is-ev' }, h('b', {}, '還沒問'), h('span', {}, `資料夾裡有 ${files.length} 個新檔案，按「問一次 tick」`)));
    const allSent = sent.length === files.length;
    const lastSkip = out.length && out[out.length - 1].skip;
    if (!lastSkip) {
      setSum(sum2, '', nFiles === 2
        ? '只丟 2 個檔案，一次就送完，兩個版本看起來一模一樣：沒超過上限，就驗不到「多的留到下一次」。'
        : '繼續問，直到出現 skip 為止，再看每個檔案是不是都送過單子。');
    } else if (allSent && nFiles === 2) {
      setSum(sum2, '', '兩個版本在這裡都會通過。換成「丟 5 個檔案」，兩個版本才會分出來。');
    } else if (allSent) {
      setSum(sum2, 'ok', '每次不超過 2 張，5 個檔案每個都剛好送過一張單子，之後再問是 skip。這就是要親眼看到的證據，可以接受。');
    } else {
      setSum(sum2, 'bad', `第一次就把 5 個檔案全記進 cursor，可是只送了 2 張；之後它以為都看過了，一直 skip，剩下 ${files.length - sent.length} 個檔案永遠不會被處理，而且沒有任何錯誤訊息。不能接受。`);
    }
    tickBtn.disabled = !!lastSkip;
  }
  const res2 = h('div', { class: 'dz-res' },
    ctl('交回來的版本', cPick), ctl('驗收時丟幾個檔案', nPick),
    filesEl, h('div', { class: 'dz-btns' }, tickBtn, againBtn), log2, sum2,
    fine('兩個版本、檔名都是假設的情況；兩個版本的規則都是「一次最多送 2 張」。'));

  // ── 結果三：每日那一片怎麼觸發 × 上游那天準不準時 ──
  let trig = 'oncron';
  let late = true;
  const log3 = h('ol', { class: 'dz-ticks', 'aria-label': '這一天依時間排的結果' });
  const rows3 = h('ul', { class: 'dz-rows' });
  const sum3 = sumBox();
  const tPick = choiceGroup([
    { id: 'oncron', label: '掛 on_cron 每天 3 點' },
    { id: 'sched', label: '改成每天 3 點的排程' },
  ], { label: '每日那一片怎麼觸發', variant: 'seg', value: trig,
    onChange: (id) => { if (id == null) return; trig = id; draw3(); } });
  const lPick = choiceGroup([
    { id: 'ontime', label: '上游 02:30 就到' },
    { id: 'late', label: '上游 04:00 才到' },
  ], { label: '這一天上游什麼時候更新', variant: 'seg', value: 'late',
    onChange: (id) => { if (id == null) return; late = id === 'late'; draw3(); } });
  function timeline() {
    const up = late ? '04:00' : '02:30';
    const ev = (t, text) => ({ t, text, ev: true });
    const st = (t, text, cls = '') => ({ t, text, cls });
    if (trig === 'oncron') {
      const a = late ? ['04:05', '04:15', '04:20'] : ['03:05', '03:15', '03:20'];
      const items = [st('02:00', '評估：沒有請求（還沒到 3 點）')];
      if (!late) items.push(ev(up, '上游更新了'));
      items.push(st('03:05', late ? '評估：沒有請求（3 點過了，但上游這個週期還沒更新）' : '評估：每日那一片被請求', 'is-hit'));
      if (late) { items.push(ev(up, '上游更新了')); items.push(st(a[0], '評估：每日那一片被請求', 'is-hit')); }
      items.push(st(a[1], '評估：下游被請求（eager 跟著上游）'));
      items.push(st(a[2], '評估：沒有請求（都更新過了）'));
      return { items, data: '新的', fresh: true };
    }
    const items = [];
    if (!late) items.push(ev(up, '上游更新了'));
    items.push(st('03:00', late ? '排程發單子：每日那一片開跑，這時上游還是前一天的資料' : '排程發單子：每日那一片開跑，上游已經更新', late ? 'is-bad' : ''));
    items.push(st('03:15', '評估：下游被請求（eager 跟著上游）'));
    if (late) items.push(ev(up, '上游更新了，但排程今天已經發過，不會再跑一次'));
    return { items, data: late ? '舊的' : '新的', fresh: !late };
  }
  function draw3() {
    const { items, fresh } = timeline();
    log3.replaceChildren(...items.map((it) => h('li', { class: `dz-tick${it.ev ? ' is-ev' : ''}${it.cls ? ` ${it.cls}` : ''}` },
      h('b', {}, it.t), h('span', {}, it.text))));
    rows3.replaceChildren(
      row('每日那一片用的上游資料', fresh ? '這一天新的' : '前一天舊的', fresh ? 'ok' : 'bad'),
      row('下游有沒有跟上', '有，每日那一片一更新就跟上'));
    if (trig === 'oncron' && late) setSum(sum3, 'ok', '3 點過了卻沒有請求，是因為上游還沒更新：on_cron 在等。上游一到，下一次評估就請求那一片，再下一次輪到下游。這就是正常的樣子。');
    else if (trig === 'oncron') setSum(sum3, 'ok', '上游準時的日子，on_cron 3 點一過就請求那一片，看起來跟排程一樣。兩者的差別只有在上游晚到時才看得出來。');
    else if (late) setSum(sum3, 'bad', '排程 3 點準時開跑，可是上游還沒更新：每日那一片用舊資料算出一份「新的」結果，下游也乖乖跟著，整條線都是綠的（第 05 節說的競態）。');
    else setSum(sum3, '', '上游準時的日子，排程和 on_cron 結果一樣。切到「上游 04:00 才到」再看一次。');
  }
  const res3 = h('div', { class: 'dz-res' },
    ctl('每日那一片怎麼觸發', tPick), ctl('這一天上游什麼時候更新', lPick),
    log3, rows3, sum3,
    fine('時刻都是假設的；虛線框是上游發生的事，不是評估結果。'));

  const questions = [
    {
      title: '新排程要不要接受',
      q: '你請人寫一個排程：每週一早上 9 點（台北時間）跑一次，每次抓 1000 筆，同一天只能跑一次。對方交回來說做好了。你要看到什麼才接受？',
      options: [
        { text: 'dagster dev 一開沒有報錯，cron 也照「分 時 日 月 週」寫成週一 9 點', why: '沒報錯只證明 cron 寫得合法（第 02 節），證明不了時區對、參數帶了、run_key 給了。四個假設版本在這一欄全都一樣。' },
        { text: '時區那一欄寫台北、接下來的觸發落在週一 9 點，問一次 tick，單子帶 1000 筆、run_key 是日期', why: '時區、觸發時刻、單子上的參數與 run_key，四樣都是你親眼看得到的結果，剛好對上三個要求。' },
        { text: '說明寫著已設好台北時區與 1000 筆，也附上 cron 字串，確認過同一天只會跑一次', why: '說明是對方的說法，不是你看到的結果。時區要看那一欄，參數與 run_key 要看排程真的送出的單子。' },
      ],
      answer: 1,
      explain: '排程的產出是一張單子，所以驗收就是看它的單子：幾點發、帶什麼參數、run_key 是什麼。下面切換四個假設的交件版本，看哪一欄分得出好壞。',
      panel: res1,
      panelTitle: '看結果：四個版本的時區、觸發時刻與單子',
    },
    {
      title: '限量的感測器怎麼驗',
      q: '你請人把第 04 節的檔案感測器改成：一次 tick 最多送 2 張單子，多的留到下一次。對方交回來說做好了。你會怎麼驗收？',
      options: [
        { text: '丟 2 個檔案、問一次 tick，看到剛好 2 張單子，再問一次是 skip', why: '2 個檔案沒超過上限，「多的留到下一次」這部分根本沒被用到；兩種寫法在這裡看起來一模一樣。' },
        { text: '看說明寫著已加上限制，再確認感測器載入時沒有任何錯誤訊息', why: '說明是說法，沒報錯也只代表程式能跑，都看不到多的檔案有沒有被留到下一次。' },
        { text: '丟 5 個檔案、連問幾次 tick：每次不超過 2 張，每個檔案都剛好送一張，最後是 skip', why: '超過上限才驗得到「留到下一次」。每個檔案都剛好送過一張，代表沒有漏、也沒有重複；最後 skip，代表它知道都處理完了。' },
      ],
      answer: 2,
      explain: '要驗一條限制，就要給它超過限制的量。下面切換兩個假設的交件版本與檔案數，一次一次問 tick，看哪種驗法分得出好壞。',
      panel: res2,
      panelTitle: '看結果：一次最多 2 張的感測器，一次一次問 tick',
    },
    {
      title: '3 點過了為什麼沒動靜',
      q: '每日那一片的資產掛了 on_cron 每天 3 點，它的下游掛 eager。那天上游的資料還沒到。你在 notebook 把時鐘往前推著評估：3 點已經過了，卻沒有任何東西被請求。這代表什麼？',
      options: [
        { text: '正常：它在等上游在這個週期內更新；上游一到，下一次評估就請求那一片，再下一次輪到下游', why: 'on_cron 不是「3 點跑我」，而是「3 點之後、等上游這個週期更新過了才跑我」（第 05 節）。上游還沒到，它就該不動。' },
        { text: '設定沒生效：on_cron 就是每天 3 點跑，3 點過了還沒請求，該改成每天 3 點的排程', why: '這正是第 05 節說最容易誤會的地方。改成排程，上游晚到的日子它會準時用舊資料跑，而且看起來完全正常。' },
        { text: '被下游擋住了：掛 eager 的下游還沒更新，所以它上面的那一片也不會被請求', why: '方向反了。eager 是下游「跟著上游」更新，不會反過來擋住上游。' },
      ],
      answer: 0,
      explain: '「3 點過了沒動靜」在上游還沒到的日子是好消息：它在等新資料。下面切換觸發方式與上游到的時刻，看每日那一片用的是新資料還是舊資料。',
      panel: res3,
      panelTitle: '看結果：這一天依時間排的評估結果',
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
  const opts = h('ul', { class: 'dz-opts', role: 'group', 'aria-label': '選一個答案' });
  const fb = note({ tone: 'info', html: '' });
  fb.classList.add('dz-fb');
  const resHead = h('p', { class: 'dz-head' });
  const resSlot = h('div', {});
  const resBox = h('div', { class: 'dz-res' }, resHead, resSlot);
  const count = h('small', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { saved.reset(); render(); } }, '全部重來');

  el.append(h('div', { class: 'dz' },
    tabs.el,
    h('div', { class: 'dz-q' }, qText, opts, fb),
    resBox,
    h('div', { class: 'dz-foot' }, count, reset)));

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
