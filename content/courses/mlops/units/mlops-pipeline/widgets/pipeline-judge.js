// 第 09 節：三個判斷，沿用舊實驗場（tag legacy-2026-12-10 的 content/mlops/mlops-pipeline/mlops-pipeline_ext.py）末節挑戰：
//   1. LEVEL 1 前半：把絕對門檻調到 0.97 → 這是一個有後果的決策；把第 06 節那四次放到新門檻下重看
//   2. LEVEL 1 後半：調好之後怎麼驗 → 拿「舊門檻會過、新門檻該擋」的那組設定（depth 8）跑一次，看閘門擋下它
//   3. LEVEL 2：再加一道 blocking 檢查 → 檢查沒放進跟資產同一個清單就不會跑，執行照樣成功
//   原 LEVEL 3（分割資產）用到的名詞在這個單元前面沒出現過，不考。原 LEVEL 2 的 recall 只出現在第 03 節程式裡、沒解釋，
//   這裡只說「看另一個指標」。
// 沒有新的實測數字：四次執行的 AUC（0.9684、0.9508、0.9698、0.8641）與閘門規則照抄第 04、06 節；
// 交件版本、「模型甲／乙」都是假設的情況，畫面上也這樣寫。
// 改題目或內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const RUNS = [
  { name: 'run 1', setting: 'rf depth 8', auc: 0.9684 },
  { name: 'run 2', setting: 'logreg', auc: 0.9508 },
  { name: 'run 3', setting: 'rf depth 16', auc: 0.9698 },
  { name: 'run 4', setting: 'depth 16 ＋ 資料漂移', auc: 0.8641 },
];

// 第 04 節的閘門：AUC 不低於絕對門檻，而且不輸目前 champion（Registry 空的時候當成 0）
function replay(min) {
  let champ = null;
  let ver = 0;
  return RUNS.map((r) => {
    const champText = champ == null ? '—（Registry 空的）' : champ.auc.toFixed(4);
    let pass = false;
    let why;
    if (r.auc < min) why = '低於絕對門檻 → 擋';
    else if (champ && r.auc < champ.auc) why = '過了絕對門檻，但輸給現任 → 擋';
    else { pass = true; ver += 1; why = `通過 → ${ver === 1 ? '成為' : '晉升'} v${ver}`; champ = r; }
    return { ...r, champText, pass, why };
  });
}

const CSS = `
.pj { display: grid; gap: .85rem; line-height: 1.6; }
.pj p { margin: 0; }
.pj-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.pj-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.pj-opts .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.pj-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.pj-fb p + p { margin-top: .4rem; }
.pj-res { display: grid; gap: .6rem; }
.pj-res[hidden] { display: none; }
.pj-head { font-size: .9rem; color: var(--ac-fg-muted); }
.pj-ctl { display: grid; gap: .25rem; }
.pj-ctl-l { font-size: .9rem; color: var(--ac-fg-muted); }
.pj-desc { font-size: .95rem; }
.pj-rows { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.pj-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .8rem; align-items: baseline; padding: .4rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.pj-k { font-size: .92rem; }
.pj-k small { display: block; font-size: .82rem; color: var(--ac-fg-muted); }
.pj-v { font-weight: 600; font-size: .92rem; margin-left: auto; text-align: right; }
.pj-v.is-bad { color: var(--ac-danger); }
.pj-v.is-ok { color: var(--ac-ok); }
.pj-sum { padding: .5rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.pj-sum.is-bad { border-left-color: var(--ac-danger); }
.pj-sum.is-ok { border-left-color: var(--ac-ok); }
.pj-fine { font-size: .84rem; color: var(--ac-fg-muted); }
.pj-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.pj-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
@container (max-width: 480px) {
  .pj-ctl .ac-choice--seg { display: grid; }
  .pj-ctl .ac-choice--seg .ac-choice__btn { min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; }
  .pj-ctl .ac-choice--seg .ac-choice__btn + .ac-choice__btn { border-left: 0; border-top: 1px solid var(--ac-border); }
}
`;

export function mount(el, ctx) {
  const { h, note, choiceGroup, inlineMd } = ctx.lib;
  ctx.css(CSS);
  const fine = (t) => h('p', { class: 'pj-fine' }, t);
  const sumBox = () => h('p', { class: 'pj-sum', role: 'status' });
  const setSum = (box, tone, html) => { box.className = `pj-sum${tone ? ` is-${tone}` : ''}`; box.innerHTML = html; };
  const row = (k, v, tone, sub) => h('li', { class: 'pj-row' },
    h('span', { class: 'pj-k' }, k, sub ? h('small', {}, sub) : null),
    h('span', { class: `pj-v${tone ? ` is-${tone}` : ''}` }, v));
  const ctl = (label, group) => h('div', { class: 'pj-ctl' }, h('span', { class: 'pj-ctl-l' }, label), group.el);

  // ── 結果一：同樣四次執行，放在 0.95／0.97 兩個門檻下 ──
  let min = 0.95;
  const rows1 = h('ul', { class: 'pj-rows', 'aria-label': '四次執行的結果' });
  const sum1 = sumBox();
  const minPick = choiceGroup([
    { id: '0.95', label: '絕對門檻 0.95（原本）' },
    { id: '0.97', label: '絕對門檻 0.97（提議）' },
  ], { label: '絕對門檻', variant: 'seg', value: '0.95',
    onChange: (id) => { if (id == null) return; min = Number(id); draw1(); } });
  function draw1() {
    const res = replay(min);
    rows1.replaceChildren(...res.map((r) => row(`${r.name} · ${r.setting}`, r.why, r.pass ? 'ok' : 'bad',
      `AUC ${r.auc.toFixed(4)}，當時 champion：${r.champText}`)));
    const live = res.filter((r) => r.pass).length;
    if (min === 0.95) {
      setSum(sum1, '', `原本的門檻：四次裡有 ${live} 次上線，一次因為輸給現任被擋、一次因為資料漂移被擋，跟第 06 節的表一樣。切到 0.97 看看。`);
    } else {
      setSum(sum1, 'bad', '調到 0.97：四次全部被擋，連四次裡最好的 run 3 也過不了，Registry 一直是空的，線上沒有任何一版。這可能正是你要的，也可能不是；看清楚這個後果，才決定要不要接受。');
    }
  }
  const res1 = h('div', { class: 'pj-res' }, ctl('絕對門檻', minPick), rows1, sum1,
    fine('假設從 Registry 空的時候就用這個門檻，照第 06 節的順序跑同樣四次；AUC 是第 06 節的實測數字。'));

  // ── 結果二：兩個假設的交件版本 × 拿哪一組設定來驗 ──
  let ver = 'real';
  let probe = 'depth8';
  const desc2 = h('p', { class: 'pj-desc' });
  const rows2 = h('ul', { class: 'pj-rows' });
  const sum2 = sumBox();
  const verPick = choiceGroup([
    { id: 'real', label: '版本甲' },
    { id: 'stale', label: '版本乙' },
  ], { label: '交回來的版本', variant: 'seg', value: ver,
    onChange: (id) => { if (id == null) return; ver = id; draw2(); } });
  const probePick = choiceGroup([
    { id: 'depth8', label: 'run 1 那組（rf depth 8）' },
    { id: 'drift', label: 'run 4 那組（資料漂移）' },
  ], { label: '拿哪一組設定來驗', variant: 'seg', value: probe,
    onChange: (id) => { if (id == null) return; probe = id; draw2(); } });
  function draw2() {
    const gateMin = ver === 'real' ? 0.97 : 0.95;
    const auc = probe === 'depth8' ? 0.9684 : 0.8641;
    const pass = auc >= gateMin;
    const good = probe === 'depth8' && !pass ? 'ok' : '';
    desc2.textContent = ver === 'real'
      ? '假設交回來的是：閘門判斷時真的用 0.97。'
      : '假設交回來的是：0.97 寫在程式的別處，閘門判斷時還是用 0.95。';
    rows2.replaceChildren(
      row('這次的 AUC', auc.toFixed(4)),
      row('閘門', pass ? '綠勾，通過' : '紅叉，沒過', good),
      row('上線資產', pass ? '跑了，成為新的 champion' : '沒跑，從實體化清單裡消失', good),
      row('整次執行', pass ? '成功' : '失敗'),
      row('閘門中繼資料裡的門檻', gateMin.toFixed(2), '', '輔助參考：判斷和這個數字是兩處分開寫的'));
    if (probe === 'drift') {
      setSum(sum2, '', '兩個版本都擋下它，閘門、上線資產、整次執行三欄一模一樣：這組的 AUC 連舊門檻都過不了，拿它來驗分不出新門檻有沒有生效。切到 run 1 那組再看一次。');
    } else if (ver === 'real') {
      setSum(sum2, 'ok', '舊門檻會放行的這組，現在被擋下：閘門紅叉、上線資產沒跑、整次執行失敗。該擋的真的擋下了，這才是新門檻生效的證據，可以接受。');
    } else {
      setSum(sum2, 'bad', '這組在 0.97 下該被擋，卻通過了、還上了線：該擋的沒擋，這就是新門檻沒生效的證據。整次執行是成功的，沒有任何紅字。不能接受。');
    }
  }
  const res2 = h('div', { class: 'pj-res' }, ctl('交回來的版本', verPick), ctl('拿哪一組設定來驗', probePick), desc2, rows2, sum2,
    fine('兩個交件版本都是假設的情況；兩組設定的 AUC 是第 06 節的實測數字。假設驗收時 Registry 是空的。'));

  // ── 結果三：清單放了哪些檢查 × 這次的模型 ──
  let list = 'both';
  let model = 'a';
  const rows3 = h('ul', { class: 'pj-rows' });
  const sum3 = sumBox();
  const listPick = choiceGroup([
    { id: 'both', label: '放了品質閘和新檢查' },
    { id: 'gate', label: '只放了品質閘' },
  ], { label: '跟資產放在同一個清單的檢查', variant: 'seg', value: list,
    onChange: (id) => { if (id == null) return; list = id; draw3(); } });
  const modelPick = choiceGroup([
    { id: 'a', label: '模型甲：兩項都合格' },
    { id: 'b', label: '模型乙：AUC 合格，另一個指標不合格' },
  ], { label: '這次的模型', variant: 'seg', value: model,
    onChange: (id) => { if (id == null) return; model = id; draw3(); } });
  function draw3() {
    const ran = list === 'both';
    const blocked = ran && model === 'b';
    rows3.replaceChildren(
      row('品質閘的紀錄', '綠勾，通過', ''),
      row('新檢查的紀錄', !ran ? '沒有這一筆' : blocked ? '紅叉，沒過' : '綠勾，通過', !ran ? 'bad' : ''),
      row('上線資產', blocked ? '沒跑' : '跑了，成為新的 champion', blocked ? 'ok' : model === 'b' ? 'bad' : ''),
      row('整次執行', blocked ? '失敗，紀錄說出是新檢查沒過' : '成功'));
    if (ran && model === 'a') {
      setSum(sum3, 'ok', '兩道都跑了、都過了，留下兩筆綠勾。模型上線是對的。');
    } else if (ran) {
      setSum(sum3, 'ok', '新檢查留下一筆紅叉，上線資產沒跑，整次執行失敗，而且紀錄說得出是哪一道擋下的。這是一道真的在工作的閘門。');
    } else if (model === 'a') {
      setSum(sum3, '', '只放了品質閘：看起來跟上一種幾乎一樣，執行成功、模型上線，唯一的差別是少了一筆紀錄。切到模型乙看看少這一筆的代價。');
    } else {
      setSum(sum3, 'bad', '新檢查該擋的模型乙上線了，執行照樣成功，畫面上沒有任何紅字。新檢查根本沒跑，能發現的只有「少了一筆紀錄」。');
    }
  }
  const res3 = h('div', { class: 'pj-res' }, ctl('跟資產放在同一個清單的檢查', listPick), ctl('這次的模型', modelPick), rows3, sum3,
    fine('模型甲、乙都是假設的情況：兩個的 AUC 都過得了品質閘；模型乙在新檢查看的那個指標不合格，所以應該被擋。'));

  const questions = [
    {
      title: '門檻要不要調高',
      q: '有人提議把品質閘的絕對門檻從 0.95 調到 0.97，理由是「門檻越嚴，上線的模型越好」。你會怎麼回應？',
      options: [
        { text: '直接接受：品質閘本來就該嚴，多擋幾個模型總比放錯一個上線好', why: '「寧嚴勿鬆」聽起來合理，但你還沒看調高會擋下誰。把第 06 節那四次放到 0.97 下重看，連四次裡最好的那次也過不了，線上會一直沒有新版；這個代價值不值得，要看過才知道。' },
        { text: '先把第 06 節那四次放到新門檻下重看，看還有哪幾次上得了線，再決定', why: '門檻是一個決策，調了就有後果：有些原本會上線的模型從此上不去。先看清楚後果，才知道這是不是你要的。' },
        { text: '不接受：門檻一調高，線上可能很久都等不到下一個新版', why: '這個擔心可能成立，但你還沒看就下了結論。先把四次放到新門檻下重看，才知道會擋下多少、代價多大；門檻是這條管線自己選的數字（第 04 節），可以調，也可以不調。' },
      ],
      answer: 1,
      explain: '門檻不是常識，是一個要自己承擔後果的決策。下面切換兩個門檻，看同樣四次執行的結果怎麼變。',
      panel: res1,
      panelTitle: '看結果：同樣四次執行，兩個門檻',
    },
    {
      title: '調高了怎麼驗',
      q: '你決定調到 0.97，請人改好交回來。對方說：「改好了，也跑過一次，執行成功。」你要看到什麼才接受？',
      options: [
        { text: '對方的說明寫著改好了，程式裡也找得到 0.97 這個數字', why: '說明是對方的說法；程式裡找得到 0.97，也不代表閘門判斷時用的是它。要看閘門實際怎麼判。' },
        { text: '用新門檻再跑一次，這次執行成功、上線資產有跑、沒有任何紅字', why: '執行成功只證明這次有模型過關，證明不了門檻是多少：閘門還停在 0.95 的話，一樣會是這個樣子。' },
        { text: '拿舊門檻會過、新門檻該擋的那組設定再跑一次，親眼看到閘門擋下它', why: 'run 1 那組在 0.95 下會上線、在 0.97 下該被擋。看到閘門紅叉、上線資產沒跑、整次執行失敗，才知道新門檻真的生效。' },
      ],
      answer: 2,
      explain: '要驗一道閘門，得拿一個它應該擋的例子去試，而且這個例子在舊設定下不會被擋，才分得出新舊。下面切換兩個假設的交件版本和驗收用的設定，看哪一種組合分得出好壞。',
      panel: res2,
      panelTitle: '看結果：交件版本 × 拿哪一組設定來驗',
    },
    {
      title: '第二道檢查跑了沒',
      q: '你請人在品質閘旁邊再加一道 blocking 檢查，也掛在同一個資產上：品質閘看 AUC，新檢查看另一個指標，兩項都合格才准上線。交回來跑了一次：執行成功、上線資產也跑了，但這次的檢查結果只看得到品質閘那一筆。這代表什麼？',
      options: [
        { text: '新檢查沒有跟資產放在同一個清單，它根本沒跑；執行成功說明不了它', why: '第 04 節說過：檢查要跟資產放同一個清單，忘了放它就靜靜地不執行，執行結果照樣顯示成功。有跑的檢查不論過不過，都會留下一筆。' },
        { text: '新檢查通過了：只有沒過的檢查才會留下紀錄，通過的不會顯示出來', why: '通過也會留一筆，是綠勾（第 04 節的表：一筆檢查結果進帳本，紅叉綠勾）。少了一筆，代表它沒跑。' },
        { text: '新檢查沒設成 blocking：沒設的檢查不會擋，所以也不會留下紀錄', why: 'blocking 決定的是沒過時擋不擋下游，不是留不留紀錄。有跑就會有一筆；一筆都沒有，代表它根本沒跑。' },
      ],
      answer: 0,
      explain: '少了一筆紀錄，比一筆紅叉更值得警覺：紅叉至少說明它有跑。下面切換清單與模型，看「只放了品質閘」時，該被擋的模型會怎樣。',
      panel: res3,
      panelTitle: '看結果：清單放了哪些檢查 × 這次的模型',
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
  const opts = h('ul', { class: 'pj-opts', role: 'group', 'aria-label': '選一個答案' });
  const fb = note({ tone: 'info', html: '' });
  fb.classList.add('pj-fb');
  const resHead = h('p', { class: 'pj-head' });
  const resSlot = h('div', {});
  const resBox = h('div', { class: 'pj-res' }, resHead, resSlot);
  const count = h('small', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { saved.reset(); render(); } }, '全部重來');

  el.append(h('div', { class: 'pj' },
    tabs.el,
    h('div', { class: 'pj-q' }, qText, opts, fb),
    resBox,
    h('div', { class: 'pj-foot' }, count, reset)));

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
