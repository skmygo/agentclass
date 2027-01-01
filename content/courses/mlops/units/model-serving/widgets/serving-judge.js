// 第 08 節：三個判斷，沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/model-serving/model-serving_ext.py）末節挑戰：
//   1. LEVEL 1：/health 加上「模型什麼時候載進來的」→ 改成「健康檢查要回什麼，換版後才分得出重載了沒」
//   2. LEVEL 2：用 dataframe_records 信封、故意少一欄 → 改成「對方說回 400 擋下了，要看到什麼才接受」
//   3. LEVEL 3：手寫 build-docker 的 Dockerfile（前文沒出現過的名詞）→ 改成第 05 節講過的取捨：
//      正式上線用目前這個 Python 環境，還是照模型資料夾裡的 requirements.txt 建乾淨的環境（環境跟著模型走）
//   原 LEVEL 1 的「已經服務幾筆請求」、LEVEL 2 的 error_class 都不考（前者前文沒提，後者只出現在輸出原文裡、沒解釋）。
// 沒有新的實測數字：狀態碼、錯誤訊息原文、機率、/version 的 3.15.2、啟動 7–15 秒都照抄第 05 節（notebook 實測，MLflow 3.15.2）；
// 健康檢查的三種設計、載入時刻、「這台機器裝了別的版本」都是假設的情況，畫面上也這樣寫。
// 改題目或內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const CSS = `
.sj { display: grid; gap: .85rem; line-height: 1.6; }
.sj p { margin: 0; }
.sj-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.sj-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.sj-opts .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.sj-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.sj-fb p + p { margin-top: .4rem; }
.sj-res { display: grid; gap: .6rem; }
.sj-res[hidden] { display: none; }
.sj-head { font-size: .9rem; color: var(--ac-fg-muted); }
.sj-ctl { display: grid; gap: .25rem; }
.sj-ctl-l { font-size: .9rem; color: var(--ac-fg-muted); }
.sj-desc { font-size: .95rem; }
.sj-rows { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.sj-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .8rem; align-items: baseline; padding: .4rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.sj-k { font-size: .92rem; }
.sj-k small { display: block; font-size: .82rem; color: var(--ac-fg-muted); }
.sj-v { font-weight: 600; font-size: .92rem; margin-left: auto; text-align: right; overflow-wrap: anywhere; }
.sj-v.is-bad { color: var(--ac-danger); }
.sj-v.is-ok { color: var(--ac-ok); }
.sj-sum { padding: .5rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.sj-sum.is-bad { border-left-color: var(--ac-danger); }
.sj-sum.is-ok { border-left-color: var(--ac-ok); }
.sj-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.sj-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.sj-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
@container (max-width: 480px) {
  .sj-ctl .ac-choice--seg { display: grid; }
  .sj-ctl .ac-choice--seg .ac-choice__btn { min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; }
  .sj-ctl .ac-choice--seg .ac-choice__btn + .ac-choice__btn { border-left: 0; border-top: 1px solid var(--ac-border); }
}
`;

export function mount(el, ctx) {
  const { h, note, choiceGroup, inlineMd } = ctx.lib;
  ctx.css(CSS);
  const fine = (t) => h('p', { class: 'sj-fine' }, t);
  const sumBox = () => h('p', { class: 'sj-sum', role: 'status' });
  const setSum = (box, tone, html) => { box.className = `sj-sum${tone ? ` is-${tone}` : ''}`; box.innerHTML = html; };
  const row = (k, v, tone, sub) => h('li', { class: 'sj-row' },
    h('span', { class: 'sj-k' }, k, sub ? h('small', {}, sub) : null),
    h('span', { class: `sj-v${tone ? ` is-${tone}` : ''}` }, v));
  const ctl = (label, group) => h('div', { class: 'sj-ctl' }, h('span', { class: 'sj-ctl-l' }, label), group.el);

  // ── 結果一：三種健康檢查的設計 × 換版之後重載了沒 ──
  let design = 'both';
  let reloaded = 'no';
  const desc1 = h('p', { class: 'sj-desc' });
  const rows1 = h('ul', { class: 'sj-rows' });
  const sum1 = sumBox();
  const designPick = choiceGroup([
    { id: 'ok', label: '甲：只回「活著」' },
    { id: 'version', label: '乙：改看 /version' },
    { id: 'both', label: '丙：回模型版本與載入時刻' },
  ], { label: '交回來的健康檢查', variant: 'seg', value: design,
    onChange: (id) => { if (id == null) return; design = id; draw1(); } });
  const reloadPick = choiceGroup([
    { id: 'no', label: 'alias 移到 v3，服務還沒重載' },
    { id: 'yes', label: 'alias 移到 v3，也打過 /reload' },
  ], { label: '現在的情況', variant: 'seg', value: reloaded,
    onChange: (id) => { if (id == null) return; reloaded = id; draw1(); } });
  function draw1() {
    const serving = reloaded === 'yes' ? 3 : 2;
    const loadedAt = reloaded === 'yes' ? '14:32（剛才重載）' : '09:00（早上服務啟動時）';
    const show = design === 'ok'
      ? '狀態 ok'
      : design === 'version'
        ? '3.15.2'
        : `模型版本 ${serving}，載入於 ${loadedAt}`;
    desc1.textContent = design === 'ok'
      ? '甲：健康檢查只回「服務活著」。'
      : design === 'version'
        ? '乙：不改健康檢查，要看版本時去打 /version。'
        : '丙：健康檢查回目前在服務的模型版本，以及它是什麼時候載進來的。';
    const tells = design === 'both';
    rows1.replaceChildren(
      row('Registry 裡的 champion', 'v3'),
      row('服務手上真正在算的模型', `v${serving}`, '', '這一欄只有你在這裡看得到；值班的人只看得到下一欄'),
      row('值班的人看到的', show, tells ? 'ok' : 'bad'),
      row('答得出「線上現在是哪一版、什麼時候換的」嗎', tells ? '答得出' : '答不出', tells ? 'ok' : 'bad'));
    if (design === 'ok') {
      setSum(sum1, 'bad', '切換上面「現在的情況」：兩種情況看到的一模一樣，都只是「活著」。服務活著不代表它手上是新的那一版，換版到底生效了沒，從這裡看不出來。');
    } else if (design === 'version') {
      setSum(sum1, 'bad', '兩種情況都是 3.15.2：那是 MLflow 自己的版本，不是模型版本（第 05 節）。換版前後完全一樣，拿它來確認換版，永遠會以為沒問題。');
    } else if (reloaded === 'no') {
      setSum(sum1, 'ok', '一眼看得出還沒換：Registry 已經是 v3，服務回的還是 v2、載入時刻還是早上。這正是第 06 節說的情況，下一步是打 /reload，再回來看這裡有沒有變。');
    } else {
      setSum(sum1, 'ok', '版本變成 3、載入時刻變成剛才：換版真的生效，而且之後查指標異常時，第一個要對的「哪一刻換的」也有了（第 06 節）。');
    }
  }
  const res1 = h('div', { class: 'sj-res' }, ctl('交回來的健康檢查', designPick), ctl('現在的情況', reloadPick), desc1, rows1, sum1,
    fine('三種設計與載入時刻都是假設的情況；/version 回 3.15.2 是第 05 節的實測輸出。'));

  // ── 結果二：信封 × 資料完不完整 ──
  let env = 'records';
  let data = 'missing';
  const rows2 = h('ul', { class: 'sj-rows' });
  const sum2 = sumBox();
  const envPick = choiceGroup([
    { id: 'records', label: '有信封（dataframe_records）' },
    { id: 'raw', label: '沒有信封，直接送一串' },
  ], { label: '請求怎麼包', variant: 'seg', value: env,
    onChange: (id) => { if (id == null) return; env = id; draw2(); } });
  const dataPick = choiceGroup([
    { id: 'full', label: '欄位齊全' },
    { id: 'missing', label: '少送一欄 f11' },
  ], { label: '送的資料', variant: 'seg', value: data,
    onChange: (id) => { if (id == null) return; data = id; draw2(); } });
  function draw2() {
    let code; let msg; let model; let tone;
    if (env === 'raw') {
      code = '400'; msg = '「…Received a list.」只說信封不對，沒提到任何一欄'; model = '沒有，連 signature 都還沒檢查到'; tone = 'bad';
    } else if (data === 'missing') {
      code = '400'; msg = '「…Model is missing inputs [\'f11\'].」指名缺 f11'; model = '沒有，signature 在入口擋下'; tone = 'ok';
    } else {
      code = '200'; msg = '沒有錯誤，回每一列的兩個機率'; model = '有，正常推論'; tone = '';
    }
    rows2.replaceChildren(
      row('狀態碼', code),
      row('錯誤訊息說了什麼', msg, tone),
      row('請求有沒有進到模型', model));
    if (env === 'raw' && data === 'missing') {
      setSum(sum2, 'bad', '一樣是 400，但擋下它的是「信封不對」，不是「少一欄」。光看狀態碼，這次跟真的擋下少一欄分不出來；少一欄的檢查到底有沒有在工作，這次根本沒測到。');
    } else if (env === 'raw') {
      setSum(sum2, 'bad', '欄位齊全也是 400：沒有信封，什麼資料都進不去。所以「回 400」本身說明不了是哪一層擋下的。');
    } else if (data === 'missing') {
      setSum(sum2, 'ok', '400，而且訊息指名缺 f11：這才證明是 signature 在入口擋下了少一欄的請求，模型根本沒被呼叫。可以接受。');
    } else {
      setSum(sum2, '', '欄位齊全、信封正確就回 200。這只說明請求包對了；少一欄會不會被擋，要切到「少送一欄」看。');
    }
  }
  const res2 = h('div', { class: 'sj-res' }, ctl('請求怎麼包', envPick), ctl('送的資料', dataPick), rows2, sum2,
    fine('狀態碼與錯誤訊息都是第 05 節的實測輸出（MLflow 3.15.2），這裡只節錄最後一句。'));

  // ── 結果三：用哪個環境起服務 × 這台機器 ──
  let how = 'clean';
  let machine = 'diff';
  const rows3 = h('ul', { class: 'sj-rows' });
  const sum3 = sumBox();
  const howPick = choiceGroup([
    { id: 'local', label: '直接用這台機器目前的環境' },
    { id: 'clean', label: '照模型資料夾裡的 requirements.txt 建乾淨的環境' },
  ], { label: '起服務的方式', variant: 'seg', value: how,
    onChange: (id) => { if (id == null) return; how = id; draw3(); } });
  const machinePick = choiceGroup([
    { id: 'same', label: '這台機器裝的版本跟訓練時一樣' },
    { id: 'diff', label: '這台機器裝了別的版本' },
  ], { label: '這台機器', variant: 'seg', value: machine,
    onChange: (id) => { if (id == null) return; machine = id; draw3(); } });
  function draw3() {
    const local = how === 'local';
    const drift = local && machine === 'diff';
    rows3.replaceChildren(
      row('起來要多久', local ? '實測 7–15 秒' : '再多好幾分鐘（要先建環境）'),
      row('模型用的是哪一套環境', local ? '這台機器剛好裝的那一套' : '模型資料夾記下的那一套', drift ? 'bad' : local ? '' : 'ok'),
      row('算出的機率跟訓練時一樣嗎', drift ? '不保證' : local ? '這次一樣，但那是碰巧' : '環境一樣，不受這台機器影響', drift ? 'bad' : local ? '' : 'ok'));
    if (drift) {
      setSum(sum3, 'bad', '服務起得快、也回得出機率，但模型跑在一套跟訓練時不同的環境裡，算出來的不保證一樣。模型不會因此拋例外（第 07 節），只有對答案那一步才可能抓到。');
    } else if (local) {
      setSum(sum3, '', '這次沒差，而且起得快，所以在 notebook 裡試的時候用它很合理。但「跟訓練時一樣」是這台機器碰巧，換一台機器就不一定。切到「裝了別的版本」看看。');
    } else if (machine === 'diff') {
      setSum(sum3, 'ok', '這台機器裝了什麼都不影響：環境跟著模型走，照模型記下的清單建。代價是啟動多花好幾分鐘，所以換模型不要靠重啟（第 05 節）。');
    } else {
      setSum(sum3, 'ok', '結果跟直接用目前環境一樣，只是起得比較慢。差別在換到別台機器時：這種起法的結果不會跟著變。');
    }
  }
  const res3 = h('div', { class: 'sj-res' }, ctl('起服務的方式', howPick), ctl('這台機器', machinePick), rows3, sum3,
    fine('「這台機器裝了別的版本」是假設的情況；啟動 7–15 秒與「多好幾分鐘」照第 05 節。'));

  const questions = [
    {
      title: '健康檢查該回什麼',
      q: '你請人擴充服務的健康檢查，讓值班的人排查時用得上。交回來三種設計，你接受哪一種？',
      options: [
        { text: '只回「服務活著」：健康檢查本來就是看服務有沒有在跑', why: '服務活著不代表它手上是哪一版。alias 移了之後，重載前後它回的都一樣，值班的人分不出換版生效了沒。' },
        { text: '健康檢查不用改，要看版本時去打 /version 就好', why: '/version 回的是 MLflow 的版本（第 05 節的 3.15.2），不是模型版本；換版前後都一樣。' },
        { text: '回目前在服務的模型版本，以及它是什麼時候載進來的', why: '第 07 節第 ④ 件事：出事時要答得出「當時線上是哪一版」；第 06 節也說換版要記下哪一刻換的。這兩樣都從這裡看得到。' },
      ],
      answer: 2,
      explain: '健康檢查要回答的不只是「活著嗎」，還有「手上是哪一版、什麼時候換上的」。下面切換三種設計和換版前後，看哪一種分得出服務有沒有重載。',
      panel: res1,
      panelTitle: '看結果：三種設計 × 換版之後重載了沒',
    },
    {
      title: '400 算不算擋對了',
      q: '你請人改用 dataframe_records 信封重打一次，故意少送一欄，確認服務會在入口擋下。對方回報：「回了 400，擋下來了。」你要看到什麼才接受？',
      options: [
        { text: '錯誤訊息裡指名缺了哪一欄', why: '第 05 節：signature 擋下少一欄時，訊息會直接說缺哪一欄。看到它，才知道是「少一欄」這一層擋下的，不是別的原因。' },
        { text: '狀態碼是 400 就夠了：少一欄本來就該回 400', why: '信封放錯也是 400（第 05 節那兩段原文都是 400）。只看狀態碼，分不出是少一欄被擋，還是請求根本沒包對。' },
        { text: '再把欄位齊全的同一份送一次，回 200 就證明擋對了', why: '回 200 只證明這份請求包對了；少一欄那次的 400 是不是因為少一欄，還是要看那次的錯誤訊息。' },
      ],
      answer: 0,
      explain: '「被擋下」要看是被誰、因為什麼擋下的。下面切換信封和資料，看四種組合的狀態碼和訊息。',
      panel: res2,
      panelTitle: '看結果：請求怎麼包 × 送的資料',
    },
    {
      title: '正式上線用哪個環境',
      q: '模型要正式上線，用 MLflow 內建的伺服器起服務。有兩種起法：直接用這台機器目前的 Python 環境，或照模型資料夾裡的 requirements.txt 先建一個乾淨的環境再跑。你選哪一種？',
      options: [
        { text: '直接用目前環境：起得快，這台機器裝的應該跟訓練時差不多', why: '「應該差不多」是碰運氣。第 05 節：不照模型帶的清單建環境，可能因為這台機器裝了別的版本而算錯。在 notebook 裡試的時候用它才合理。' },
        { text: '照模型帶的清單建乾淨的環境：啟動多花好幾分鐘，但環境跟著模型走', why: '這正是第 05 節說「正式部署該做的」：環境照模型記下的建，換一台機器結果也不變。啟動慢的代價，靠「不要靠重啟換模型」來避開。' },
        { text: '先用目前環境上線，哪天發現算錯了再換', why: '算錯不會自己跳出來：模型不會拋例外，只會安靜地答錯（第 07 節）。等「發現」時，可能已經錯了很久。' },
      ],
      answer: 1,
      explain: '兩種起法的差別不只是快慢，而是「模型跑在哪一套環境裡」。下面切換起法和這台機器的狀況，看什麼時候兩者會分出差別。',
      panel: res3,
      panelTitle: '看結果：起服務的方式 × 這台機器',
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
  const opts = h('ul', { class: 'sj-opts', role: 'group', 'aria-label': '選一個答案' });
  const fb = note({ tone: 'info', html: '' });
  fb.classList.add('sj-fb');
  const resHead = h('p', { class: 'sj-head' });
  const resSlot = h('div', {});
  const resBox = h('div', { class: 'sj-res' }, resHead, resSlot);
  const count = h('small', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { saved.reset(); render(); } }, '全部重來');

  el.append(h('div', { class: 'sj' },
    tabs.el,
    h('div', { class: 'sj-q' }, qText, opts, fb),
    resBox,
    h('div', { class: 'sj-foot' }, count, reset)));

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
