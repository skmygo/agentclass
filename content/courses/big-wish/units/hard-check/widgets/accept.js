// 驗收一份摘要：讀者先挑查法，再在頁面上真的查一次，最後把幾則回覆分成「可以拿去試」和「先當作沒有」。
// 原文、摘要、回覆都是我們寫的練習題，畫面上有註明；摘要裡故意放了三個和原文對不起來的地方：
//   第 3 個重點的人數（原文 20，摘要 30）、第 5 個重點的原句原文沒有、摘要漏了「家長陪同」。
// 「查一次」都是真的在瀏覽器裡做：原句用字串搜尋、必備的三件事用關鍵字搜尋、次數用日期一週一週加。
// 只用單元前文出現過的說法：數、算、搜尋、對原件、刁鑽題、證據、驗收。改內容時，unit.md 的替代內容要一起改。

const ORIGINAL = [
  '市立圖書館今年暑假開設「兒童說故事」活動，對象是 6 到 10 歲的小朋友。',
  '活動時間是 7 月 6 日到 8 月 24 日，每週六上午 10 點到 11 點，共 8 次。',
  '報名從 6 月 20 日開始，每場限 20 人，額滿為止。',
  '活動免費，但需要家長陪同。請在 6 樓兒童室門口集合。',
];

// t：摘要裡的重點；q：附的原句；p：寫說在原文第幾段
const SUMMARY = [
  { t: '對象是 6 到 10 歲的小朋友。', q: '對象是 6 到 10 歲的小朋友', p: 1 },
  { t: '7 月 6 日到 8 月 24 日，每週六上午，共 8 次。', q: '活動時間是 7 月 6 日到 8 月 24 日', p: 2 },
  { t: '報名每場限 30 人，額滿為止。', q: '每場限 30 人，額滿為止', p: 3 },
  { t: '活動免費，在 6 樓兒童室門口集合。', q: '請在 6 樓兒童室門口集合', p: 4 },
  { t: '全勤的小朋友可以拿到獎狀。', q: '全勤的小朋友可以拿到獎狀', p: 4 },
];

// 三件事：時間、集合地點、要不要家長陪同；拿關鍵字到摘要裡找
const MUST = [['時間', '7 月 6 日'], ['集合地點', '兒童室'], ['要不要家長陪同', '家長']];

const findPara = (q) => ORIGINAL.findIndex((p) => p.includes(q));
const summaryText = SUMMARY.map((s) => s.t).join('');

/** 7 月 6 日起每 7 天一次，到 8 月 24 日為止，一共幾次（7 月有 31 天） */
function weekly() {
  const out = [];
  for (let m = 7, d = 6; m < 8 || (m === 8 && d <= 24); d += 7) {
    if (m === 7 && d > 31) { d -= 31; m = 8; }
    if (m === 8 && d > 24) break;
    out.push(`${m}/${d}`);
  }
  return out;
}

// 每一種查法：catches 是它抓得到的問題（n3：人數、n5：獎狀、miss：漏了家長陪同）
const CHECKS = [
  { id: 'search', label: '把每個重點附的原句，貼回原文搜尋', kind: '搜尋', same: true },
  { id: 'must', label: '先寫下 3 件一定要有的事：時間、集合地點、要不要家長陪同，再看摘要裡有沒有', kind: '搜尋', same: true },
  { id: 'calc', label: '算一算：7 月 6 日到 8 月 24 日，每週一次，是不是 8 次', kind: '算', same: true },
  { id: 'good', label: '問它：「這份摘要整理得好嗎？」', kind: '問感覺', same: false },
  { id: 'sure', label: '問它：「你確定沒有漏掉什麼嗎？」', kind: '問感覺', same: false },
];

function runCheck(id) {
  if (id === 'search') {
    const rows = SUMMARY.map((s, i) => ({ i, s, at: findPara(s.q) }));
    return { catches: rows.filter((r) => r.at < 0).map((r) => (r.i === 2 ? 'n3' : 'n5')), rows };
  }
  if (id === 'must') {
    const rows = MUST.map(([what, kw]) => ({ what, kw, ok: summaryText.includes(kw) }));
    return { catches: rows.some((r) => !r.ok) ? ['miss'] : [], rows };
  }
  if (id === 'calc') {
    const dates = weekly();
    return { catches: [], dates, ok: dates.length === 8 };
  }
  return { catches: [] };
}

// 回覆：ans 是正確的分法；try 是「可以拿去試」的那幾則，按下去真的到原文裡查
const REPLIES = [
  { id: 'r-sure', t: '我已經檢查過了，這份摘要沒有問題。', ans: 'none',
    why: '沒有說怎麼試、去哪裡看。你手上還是只有一句話，沒有東西可以對。' },
  { id: 'r-tested', t: '我已經測試過，一切正常，每個重點都對過原文。', ans: 'none',
    why: '說測過，卻沒有附上跑過的紀錄：跑了什麼、出現什麼結果。沒有附，就先當作沒有，請它把紀錄附上。' },
  { id: 'r-num', t: '第 3 個重點的人數最可能有問題。打開原文第 3 段，看「每場限」後面的數字，不是 30 就代表寫錯了。', ans: 'try',
    why: '它說了去哪裡看、看到什麼算錯，你自己就對得起來。',
    tryIt() {
      const p = ORIGINAL[2];
      const n = (p.match(/每場限 (\d+) 人/) || [])[1];
      return { ok: n === '30', text: `原文第 3 段：「${p}」這一段裡，「每場限」後面是 ${n}，${n === '30' ? '對得起來' : '不是 30：對不起來'}。` };
    } },
  { id: 'r-prize', t: '第 5 個重點附的原句最可能有問題。把它貼回原文搜尋，找不到，就代表這一點在原文裡沒有根據。', ans: 'try',
    why: '它說了怎麼試、看到什麼算錯，你自己就對得起來。',
    tryIt() {
      const q = SUMMARY[4].q;
      const at = findPara(q);
      return { ok: at >= 0, text: at >= 0 ? `在原文第 ${at + 1} 段找到了：對得起來。` : `原文四段都找不到「${q}」：對不起來，這一點先不收。` };
    } },
];
const BINS = { try: '可以拿去試', none: '先當作沒有' };

const ISSUES = { n3: '第 3 個重點的人數', n5: '第 5 個重點附的原句', miss: '摘要漏掉的事' };

const CSS = `
.ak { display: grid; gap: 1rem; line-height: 1.6; }
.ak p { margin: 0; }
.ak-note { font-size: .88rem; color: var(--ac-fg-muted); }
.ak-docs { display: grid; gap: .8rem; }
.ak-doc { display: grid; gap: .4rem; align-content: start; padding: .6rem .75rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.ak-doc h4, .ak-part h4 { margin: 0; font-size: 1rem; color: var(--ac-fg); }
.ak-doc ol { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.ak-doc li { margin: 0; font-size: .93rem; }
.ak-pn { display: block; font-size: .78rem; font-weight: 600; color: var(--ac-fg-muted); }
.ak-doc mark { padding: 0 .1em; border-radius: 3px; background: var(--ac-ok-soft, var(--ac-accent-soft)); color: inherit; box-shadow: inset 0 -2px 0 var(--ac-ok); }
.ak-sum li { display: grid; gap: .1rem; padding: .35rem .5rem; border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.ak-sum li[data-st="ok"] { box-shadow: inset 3px 0 0 var(--ac-ok); }
.ak-sum li[data-st="bad"] { box-shadow: inset 3px 0 0 var(--ac-danger); }
.ak-head { display: flex; justify-content: space-between; gap: .5rem; font-weight: 700; }
.ak-badge { flex: none; font-size: .8rem; font-weight: 700; }
[data-st="ok"] .ak-badge { color: var(--ac-ok); }
[data-st="bad"] .ak-badge { color: var(--ac-danger); }
.ak-quote { font-size: .85rem; color: var(--ac-fg-muted); }
.ak-missing { font-size: .9rem; font-weight: 700; color: var(--ac-danger); }
.ak-part { display: grid; gap: .6rem; padding-top: .9rem; border-top: 1px solid var(--ac-border); }
.ak-picks { display: grid; gap: .45rem; }
.ak .ac-btn { min-height: 44px; white-space: normal; text-align: left; justify-content: flex-start; }
.ak-pick[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.ak-pick .ak-box { flex: none; display: inline-grid; place-items: center; width: 1.3em; height: 1.3em; margin-right: .5rem; border: 2px solid var(--ac-border-strong); border-radius: 4px; font-size: .85em; font-weight: 700; }
.ak-pick[aria-pressed="true"] .ak-box { border-color: var(--ac-accent); color: var(--ac-accent); }
.ak-score { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; font-weight: 700; }
.ak-dots { display: inline-flex; gap: .3rem; }
.ak-dots i { width: 1.1rem; height: 1.1rem; border: 2px solid var(--ac-border-strong); border-radius: 50%; }
.ak-dots i.is-on { border-color: var(--ac-danger); background: var(--ac-danger); }
.ak-runs { display: grid; gap: .55rem; margin: 0; padding: 0; list-style: none; }
.ak-run { display: grid; gap: .45rem; margin: 0; padding: .55rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.ak-run > div:first-child { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.ak-run .ac-btn { flex: none; justify-content: center; }
.ak-kind { font-size: .8rem; font-weight: 700; color: var(--ac-fg-muted); }
.ak-out { display: grid; gap: .3rem; padding: .5rem .65rem; border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .93rem; }
.ak-out ul { display: grid; gap: .2rem; margin: 0; padding-left: 1.1rem; }
.ak-out li { margin: 0; }
.ak-good { color: var(--ac-ok); font-weight: 700; }
.ak-bad { color: var(--ac-danger); font-weight: 700; }
.ak-warn { color: var(--ac-warn); font-weight: 700; }
.ak-msg { padding: .5rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.ak-replies { display: grid; gap: .55rem; margin: 0; padding: 0; list-style: none; }
.ak-reply { display: grid; gap: .45rem; margin: 0; padding: .55rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.ak-reply[data-st="ok"] { border-left: 4px solid var(--ac-ok); }
.ak-reply[data-st="no"] { border-left: 4px solid var(--ac-warn); }
.ak-bubble { padding: .45rem .7rem; border: 1px solid var(--ac-border); border-radius: 4px 12px 12px 12px; background: var(--ac-surface); }
.ak-two { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; }
.ak-two .ac-btn { justify-content: center; text-align: center; }
.ak-two .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.ak-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.ak-foot small { font-size: .82rem; color: var(--ac-fg-muted); }
.ak-foot .ac-btn { flex: none; justify-content: center; }
@container (min-width: 640px) { .ak-docs { grid-template-columns: 1fr 1fr; } }
@container (max-width: 280px) { .ak-two { grid-template-columns: 1fr; } }
`;

function shuffle(a) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

const ids = (list) => list.map((x) => x.id);
const arrOf = (v, allowed) => Array.isArray(v) && v.every((x) => allowed.includes(x));

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  // picks：① 挑的查法；ran：② 查過的；said：③ 每則回覆目前的分法；tried：③ 試過的
  const store = ctx.persist('accept', {
    version: 1,
    default: { picks: [], ran: [], said: {}, tried: [] },
    validate: (v) => arrOf(v?.picks, ids(CHECKS)) && arrOf(v?.ran, ids(CHECKS)) && arrOf(v?.tried, ids(REPLIES))
      && v.said && typeof v.said === 'object' && Object.entries(v.said).every(([k, x]) => ids(REPLIES).includes(k) && x in BINS),
  });
  const st = () => store.get();
  const has = (list, id) => st()[list].includes(id);
  const toggle = (list, id, on) => {
    const s = st();
    s[list] = on ? [...new Set([...s[list], id])] : s[list].filter((x) => x !== id);
  };

  // 選項順序每次載入都打亂；兩個分類按鈕的順序也打亂，但同一次載入裡每一則都一樣
  const checkOrder = shuffle(CHECKS);
  const replyOrder = shuffle(REPLIES);
  const binOrder = shuffle(Object.keys(BINS));

  const origList = h('ol', {});
  const sumList = h('ol', {});
  const missing = h('p', { class: 'ak-missing', hidden: true });
  const picks = h('div', { class: 'ak-picks', role: 'group', 'aria-label': '挑你要做的查法' });
  const score = h('p', { class: 'ak-score', role: 'status' });
  const runs = h('ul', { class: 'ak-runs' });
  const runMsg = h('p', { class: 'ak-msg', 'aria-live': 'polite' });
  const replies = h('ul', { class: 'ak-replies' });
  const endMsg = h('p', { class: 'ak-msg', hidden: true });
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); render(); } }, '重來');

  el.append(h('div', { class: 'ak' },
    h('p', { class: 'ak-note' }, '原文、摘要和回覆都是我們寫的練習題。摘要裡故意放了三個和原文對不起來的地方，不是哪個 AI 真的做錯。'),
    h('div', { class: 'ak-docs' },
      h('div', { class: 'ak-doc' }, h('h4', {}, '原文：圖書館的活動公告'), origList),
      h('div', { class: 'ak-doc ak-sum' }, h('h4', {}, '交來的摘要：5 個重點，每個附上原句'), sumList, missing)),
    h('div', { class: 'ak-part' },
      h('h4', {}, '① 你打算怎麼驗收？'),
      h('p', {}, '挑你要做的查法，可以挑好幾個，也可以先只挑一個。'),
      picks),
    h('div', { class: 'ak-part' },
      h('h4', {}, '② 真的查一次'),
      score, runs, runMsg),
    h('div', { class: 'ak-part' },
      h('h4', {}, '③ 收到的回覆，哪幾則能拿去試？'),
      h('p', {}, '接著貼上前面「請它先出刁鑽題」那段，收到下面四則回覆。每一則，你要拿去試，還是先當作沒有？'),
      replies, endMsg),
    h('div', { class: 'ak-foot' }, h('small', {}, '你的操作只記在這個瀏覽器裡。'), reset)));

  function act(fn, focusSel) {
    fn();
    store.save();
    render();
    if (focusSel) {
      const t = el.querySelector(focusSel);
      if (t) t.focus({ preventScroll: true });
    }
  }

  const btn = (label, onclick, attrs = {}) => h('button', { type: 'button', class: 'ac-btn', onclick, ...attrs }, label);

  /** 原文：搜尋查過時，把找到的原句標起來 */
  function renderOriginal() {
    const searched = has('picks', 'search') && has('ran', 'search');
    origList.replaceChildren(...ORIGINAL.map((p, i) => {
      const li = h('li', {}, h('span', { class: 'ak-pn' }, `第 ${i + 1} 段`));
      const hits = searched ? SUMMARY.map((s) => s.q).filter((q) => p.includes(q)) : [];
      let rest = p;
      const parts = [];
      for (const q of hits.sort((a, b) => rest.indexOf(a) - rest.indexOf(b))) {
        const at = rest.indexOf(q);
        if (at < 0) continue;
        parts.push(rest.slice(0, at), h('mark', {}, q));
        rest = rest.slice(at + q.length);
      }
      parts.push(rest);
      li.append(...parts);
      return li;
    }));
  }

  function renderSummary() {
    const searched = has('picks', 'search') && has('ran', 'search');
    sumList.replaceChildren(...SUMMARY.map((s, i) => {
      const at = findPara(s.q);
      const st2 = !searched ? '' : at >= 0 ? 'ok' : 'bad';
      return h('li', { 'data-st': st2 },
        h('span', { class: 'ak-head' }, h('span', {}, `${i + 1}. ${s.t}`), h('span', { class: 'ak-badge' }, { ok: '✓ 找到', bad: '✗ 找不到' }[st2] || '')),
        h('span', { class: 'ak-quote' }, `附的原句：「${s.q}」（第 ${s.p} 段）`));
    }));
    const mustRan = has('picks', 'must') && has('ran', 'must');
    const lack = MUST.filter(([, kw]) => !summaryText.includes(kw)).map(([w]) => w);
    missing.hidden = !mustRan || !lack.length;
    missing.textContent = `✗ 摘要裡沒有提到：${lack.join('、')}`;
  }

  function resultOf(c) {
    const r = runCheck(c.id);
    if (c.id === 'search') {
      return [
        h('ul', {}, r.rows.map(({ i, s, at }) => h('li', {}, `第 ${i + 1} 個重點：`,
          at >= 0 ? h('span', { class: 'ak-good' }, `在第 ${at + 1} 段找到`) : h('span', { class: 'ak-bad' }, '原文找不到這句'),
          at < 0 ? `。它說在第 ${s.p} 段，打開對一下原件：「${ORIGINAL[s.p - 1]}」` : ''))),
        h('p', {}, '找不到的兩句，回去看它說的那一段，一句是人數不一樣，一句是原文根本沒提到。換誰來搜尋，結果都一樣。'),
      ];
    }
    if (c.id === 'must') {
      return [
        h('ul', {}, r.rows.map(({ what, kw, ok }) => h('li', {}, `${what}：在摘要裡搜尋「${kw}」，`,
          ok ? h('span', { class: 'ak-good' }, '有') : h('span', { class: 'ak-bad' }, '沒有')))),
        h('p', {}, '原文第 4 段寫了要家長陪同，摘要漏掉了。這種漏掉的，搜尋原句找不到，要先寫下一定要有的事才看得出來。'),
      ];
    }
    if (c.id === 'calc') {
      return [
        h('p', {}, `從 7 月 6 日開始，每次加 7 天：${r.dates.join('、')}，一共 `, h('strong', {}, `${r.dates.length} 次`), '。'),
        h('p', {}, h('span', { class: r.ok ? 'ak-good' : 'ak-bad' }, r.ok ? '對得起來。' : '對不起來。'),
          '「共 8 次」這一點可以收。查到「沒問題」也是一個清楚的結果。'),
      ];
    }
    return [h('p', {}, h('span', { class: 'ak-warn' }, '沒有東西可以對。'),
      '不管回什麼，都只是一句話。換一個人、換一天問，答案可能不一樣。這一項抓不到任何地方。')];
  }

  function renderPicks() {
    picks.replaceChildren(...checkOrder.map((c) => {
      const on = has('picks', c.id);
      return btn([h('span', { class: 'ak-box', 'aria-hidden': 'true' }, on ? '✓' : ''), h('span', {}, c.label)],
        () => act(() => { toggle('picks', c.id, !on); if (on) toggle('ran', c.id, false); }, `[data-pick="${c.id}"]`),
        { class: 'ac-btn ak-pick', 'aria-pressed': String(on), 'data-pick': c.id });
    }));
  }

  function renderRuns() {
    const chosen = checkOrder.filter((c) => has('picks', c.id));
    const done = chosen.filter((c) => has('ran', c.id));
    const caught = new Set(done.flatMap((c) => runCheck(c.id).catches));
    score.replaceChildren(
      h('span', { class: 'ak-dots', 'aria-hidden': 'true' }, Object.keys(ISSUES).map((k) => h('i', { class: caught.has(k) ? 'is-on' : '' }))),
      h('span', {}, `對不起來的地方：抓到 ${caught.size}／3`));
    if (!chosen.length) {
      runs.replaceChildren();
      runMsg.textContent = '先在 ① 挑至少一種查法。';
      return;
    }
    runs.replaceChildren(...chosen.map((c) => {
      const ran = has('ran', c.id);
      return h('li', { class: 'ak-run' },
        h('div', {}, h('span', {}, h('span', { class: 'ak-kind' }, `${c.kind}｜`), c.label),
          ran ? null : btn('查一次', () => act(() => toggle('ran', c.id, true), `[data-out="${c.id}"]`))),
        ran ? h('div', { class: 'ak-out', tabindex: '-1', 'data-out': c.id }, ...resultOf(c)) : null);
    }));
    if (done.length < chosen.length) {
      runMsg.textContent = `還有 ${chosen.length - done.length} 種查法沒按「查一次」。`;
    } else if (caught.size === 3) {
      runMsg.textContent = '三個都抓到了。抓到它們的，都是換別人來查、答案也一樣的查法；問感覺的，一個也抓不到。';
    } else {
      const left = Object.keys(ISSUES).filter((k) => !caught.has(k)).map((k) => ISSUES[k]);
      runMsg.textContent = `還有 ${3 - caught.size} 個沒抓到（${left.join('、')}）。回到 ① 再加一種換別人來查、答案也一樣的查法，再查一次。`;
    }
  }

  function renderReplies() {
    replies.replaceChildren(...replyOrder.map((r) => {
      const said = st().said[r.id];
      const right = said === r.ans;
      const tried = has('tried', r.id);
      const kids = [h('p', { class: 'ak-bubble' }, `「${r.t}」`),
        h('div', { class: 'ak-two', role: 'group', 'aria-label': '這則回覆怎麼處理' }, binOrder.map((b) =>
          btn(BINS[b], () => act(() => { st().said[r.id] = b; }, `[data-fb="${r.id}"]`), { 'aria-pressed': String(said === b) })))];
      if (said) {
        const fb = h('div', { class: 'ak-out', tabindex: '-1', 'data-fb': r.id, 'aria-live': 'polite' });
        if (right) {
          fb.append(h('p', {}, h('span', { class: 'ak-good' }, `對，${BINS[r.ans]}。`), r.why));
          if (r.tryIt) {
            if (tried) {
              const t = r.tryIt();
              fb.append(h('p', {}, h('span', { class: t.ok ? 'ak-good' : 'ak-bad' }, '試了：'), t.text));
            } else {
              fb.append(btn('照它說的試一下', () => act(() => toggle('tried', r.id, true), `[data-fb="${r.id}"]`)));
            }
          }
        } else {
          fb.append(h('p', {}, h('span', { class: 'ak-bad' }, `這則應該是「${BINS[r.ans]}」。`),
            r.ans === 'try' ? '它寫了去哪裡看、看到什麼算錯，你自己就能動手對。' : r.why, '換另一個按鈕試試。'));
        }
        kids.push(fb);
      }
      return h('li', { class: 'ak-reply', 'data-st': !said ? '' : right ? 'ok' : 'no' }, ...kids);
    }));
    const allRight = REPLIES.every((r) => st().said[r.id] === r.ans);
    endMsg.hidden = !allRight;
    endMsg.textContent = '能拿去試的，都寫了去哪裡看、看到什麼算錯。只說「檢查過」「測試過」的，請它附上跑過的紀錄；沒有附，就先當作沒有。';
  }

  function render() {
    renderOriginal();
    renderSummary();
    renderPicks();
    renderRuns();
    renderReplies();
    const s = st();
    reset.disabled = !s.picks.length && !Object.keys(s.said).length;
  }

  render();
}
