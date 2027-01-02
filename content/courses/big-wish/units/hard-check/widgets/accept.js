// 驗收一份摘要：讀者可以自己在原文和摘要裡打字搜尋，再挑查法、在頁面上真的查一次，
// 最後把幾則回覆分成「可以拿去試」和「先當作沒有」；放進「可以拿去試」的，要照它說的試一下才知道收不收。
// 畫面上每一句結論、提示、回饋都由目前的狀態算出來，不照預想的操作順序寫死。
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
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 正規化：拿掉空白與引號、全形英數轉半形、不分大小寫；map 記每個字在原字串的位置 */
function normMap(text) {
  let out = '';
  const map = [];
  for (let i = 0; i < text.length; i++) {
    let c = text[i];
    if (/[\s\u3000「」『』"“”]/.test(c)) continue;
    const code = c.charCodeAt(0);
    if (code >= 0xff01 && code <= 0xff5e) c = String.fromCharCode(code - 0xfee0);
    out += c.toLowerCase();
    map.push(i);
  }
  return { out, map };
}
const norm = (t) => normMap(t).out;

/** text 裡每一處 q（已正規化）在原字串的範圍 [起, 迄) */
function spans(text, q) {
  if (!q) return [];
  const { out, map } = normMap(text);
  const res = [];
  for (let at = out.indexOf(q); at >= 0; at = out.indexOf(q, at + q.length)) res.push([map[at], map[at + q.length - 1] + 1]);
  return res;
}
const overlaps = (ranges, text, word) => {
  const a = text.indexOf(word);
  return a >= 0 && ranges.some(([s, e]) => s < a + word.length && e > a);
};

/** 摘要附的原句和它說的那一段只差在數字時，列出每個不一樣的數字：原文裡的位置、兩邊的數字、後面接的單位 */
function numConflicts() {
  const out = [];
  SUMMARY.forEach((s, i) => {
    const para = ORIGINAL[s.p - 1];
    if (para.includes(s.q) || !/\d/.test(s.q)) return;
    const parts = s.q.split(/\d+/);
    const mine = s.q.match(/\d+/g);
    const m = para.match(new RegExp(parts.map(esc).join('(\\d+)')));
    if (!m) return;
    let at = m.index;
    parts.slice(0, -1).forEach((part, k) => {
      at += part.length;
      const theirs = m[k + 1];
      if (theirs !== mine[k]) {
        out.push({ i, para: s.p - 1, oAt: [at, at + theirs.length], orig: theirs, mine: mine[k], unit: parts[k + 1].trim()[0] || '' });
      }
      at += theirs.length;
    });
  });
  return out;
}
const CONFLICTS = numConflicts();

/** 讀者自己打的字：原文哪幾段有、摘要哪幾點有，以及因此抓到了哪個故意放的地方 */
function searchFor(raw) {
  const q = norm(raw || '');
  if (!q) return null;
  const orig = ORIGINAL.map((p, i) => ({ i, r: spans(p, q) })).filter((x) => x.r.length);
  const sum = SUMMARY.map((s, i) => ({ i, rt: spans(s.t, q), rq: spans(s.q, q) })).filter((x) => x.rt.length || x.rq.length);
  const finds = [];
  let conflict = null;
  if (!orig.length) {
    for (const x of sum) {
      if (x.i === 4) finds.push('n5');
      if (x.i === 2 && (overlaps(x.rt, SUMMARY[2].t, '30') || overlaps(x.rq, SUMMARY[2].q, '30'))) finds.push('n3');
    }
  } else if (!sum.length) {
    if (orig.some((x) => x.i === 3 && overlaps(x.r, ORIGINAL[3], '家長陪同'))) finds.push('miss');
    // 搜到的字落在原文某個數字上，而摘要裡同一件事寫的是別的數字：也算抓到那一處
    conflict = CONFLICTS.find((c) => orig.some((x) => x.i === c.para && x.r.some(([a, b]) => a < c.oAt[1] && b > c.oAt[0]))) || null;
    if (conflict) finds.push(conflict.i === 2 ? 'n3' : 'n5');
  }
  return { q, orig, sum, finds, conflict };
}

/** 附的原句和原文只差在數字時，回傳兩邊的數字 */
function numDiff(q, para) {
  if (!/\d/.test(q)) return null;
  const m = para.match(new RegExp(q.split(/\d+/).map(esc).join('(\\d+)')));
  return m ? { orig: m.slice(1).join('、'), mine: q.match(/\d+/g).join('、') } : null;
}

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
  { id: 'search', label: '把每個重點附的原句，貼回原文搜尋', short: '原句貼回原文搜尋', kind: '搜尋', same: true },
  { id: 'must', label: '先寫下 3 件一定要有的事：時間、集合地點、要不要家長陪同，再看摘要裡有沒有', short: '先寫下 3 件事再找', kind: '搜尋', same: true },
  { id: 'calc', label: '算一算：7 月 6 日到 8 月 24 日，每週一次，是不是 8 次', short: '算是不是 8 次', kind: '算', same: true },
  { id: 'good', label: '問它：「這份摘要整理得好嗎？」', short: '問它整理得好嗎', kind: '問感覺', same: false },
  { id: 'sure', label: '問它：「你確定沒有漏掉什麼嗎？」', short: '問它確定沒漏嗎', kind: '問感覺', same: false },
];
const CLAIMED = Number((SUMMARY[1].t.match(/共 (\d+) 次/) || [])[1]);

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
    return { catches: [], dates, ok: dates.length === CLAIMED };
  }
  return { catches: [] };
}

// 回覆：ans 是正確的分法；try 是「可以拿去試」的那幾則，按下去真的到原文裡查
const REPLIES = [
  { id: 'r-sure', t: '我已經檢查過了，這份摘要沒有問題。', ans: 'none',
    why: '沒有說怎麼試、去哪裡看。你手上還是只有一句話，沒有東西可以對。',
    cant: '它沒說去哪裡看、看到什麼算錯，你手上沒有可以照著做的步驟。' },
  { id: 'r-tested', t: '我已經測試過，一切正常，每個重點都對過原文。', ans: 'none',
    why: '說測過，卻沒有附上跑過的紀錄：跑了什麼、出現什麼結果。沒有附，就先當作沒有，請它把紀錄附上。',
    cant: '它說每個重點都對過原文，可是沒附上對了哪幾句、對出什麼。你看不到它做了什麼，也沒有可以照著做的步驟。' },
  { id: 'r-num', t: '第 3 個重點的人數最可能有問題。打開原文第 3 段，看「每場限」後面的數字，不是 30 就代表寫錯了。', ans: 'try',
    why: '它說了去哪裡看、看到什麼算錯，你自己就對得起來。',
    tryIt() {
      const p = ORIGINAL[2];
      const n = (p.match(/每場限 (\d+) 人/) || [])[1];
      return { ok: n === '30', text: `原文第 3 段：「${p}」這一段裡，「每場限」後面是 ${n}，${n === '30' ? '是 30，對得起來' : '不是 30：對不起來'}。` };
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
.ak-doc mark.ak-hit { background: var(--ac-accent-soft); box-shadow: inset 0 -2px 0 var(--ac-accent); outline: 1px solid var(--ac-accent); }
.ak-find { display: grid; gap: .45rem; }
.ak-find label { font-weight: 700; }
.ak-find input { box-sizing: border-box; width: 100%; min-height: 44px; padding: .45rem .65rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: 1rem; }
.ak-find input:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 1px; }
.ak-live { font-size: .93rem; }
.ak-hits { display: grid; gap: .25rem; margin: 0; padding-left: 1.1rem; font-size: .88rem; color: var(--ac-fg-muted); }
.ak-hits li { margin: 0; }
.ak-hits mark { padding: 0 .1em; border-radius: 3px; background: var(--ac-accent-soft); color: var(--ac-fg); box-shadow: inset 0 -2px 0 var(--ac-accent); }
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
const joinNums = (list) => list.map((n) => n + 1).join('、');

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  // picks：① 挑的查法；ran：② 查過的；q：搜尋框裡的字；found：自己搜到的地方；
  // said：③ 每則回覆目前的分法；tried：③ 放進「可以拿去試」後試過的；miss：③ 每則答錯幾次（第一次只給提示）
  const store = ctx.persist('accept', {
    version: 2,
    default: { picks: [], ran: [], q: '', found: [], said: {}, tried: [], miss: {} },
    validate: (v) => arrOf(v?.picks, ids(CHECKS)) && arrOf(v?.ran, ids(CHECKS)) && arrOf(v?.tried, ids(REPLIES))
      && typeof v.q === 'string' && arrOf(v.found, Object.keys(ISSUES))
      && v.said && typeof v.said === 'object' && Object.entries(v.said).every(([k, x]) => ids(REPLIES).includes(k) && x in BINS)
      && v.miss && typeof v.miss === 'object' && Object.entries(v.miss).every(([k, x]) => ids(REPLIES).includes(k) && Number.isInteger(x)),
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
  const findInput = h('input', { type: 'search', id: `ak-q-${Math.random().toString(36).slice(2, 8)}`, autocomplete: 'off', placeholder: '例如：30、家長、獎狀', value: st().q });
  const findLive = h('p', { class: 'ak-live', 'aria-live': 'polite' });
  const findHits = h('ul', { class: 'ak-hits' });
  const picks = h('div', { class: 'ak-picks', role: 'group', 'aria-label': '挑你要做的查法' });
  const pickMsg = h('p', { class: 'ak-live', 'aria-live': 'polite' });
  const score = h('p', { class: 'ak-score', role: 'status' });
  const runs = h('ul', { class: 'ak-runs' });
  const runMsg = h('p', { class: 'ak-msg', 'aria-live': 'polite' });
  const replies = h('ul', { class: 'ak-replies' });
  const endMsg = h('p', { class: 'ak-msg', hidden: true, 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); last = ''; findInput.value = ''; render(); } }, '重來');

  el.append(h('div', { class: 'ak' },
    h('p', { class: 'ak-note' }, '原文、摘要和回覆都是我們寫的練習題。摘要裡有三個和原文對不起來的地方，是我們故意放的不合格示意，不是哪個 AI 真的做錯。'),
    h('div', { class: 'ak-docs' },
      h('div', { class: 'ak-doc' }, h('h4', {}, '原文：圖書館的活動公告'), origList),
      h('div', { class: 'ak-doc ak-sum' }, h('h4', {}, '交來的摘要：5 個重點，每個附上原句'), sumList, missing)),
    h('div', { class: 'ak-find' },
      h('label', { for: findInput.id }, '自己搜一次：打幾個字，看原文和摘要裡各有沒有'),
      findInput, findLive, findHits),
    h('div', { class: 'ak-part' },
      h('h4', {}, '① 你打算怎麼驗收？'),
      h('p', {}, '挑你要做的查法，可以挑好幾個，也可以先只挑一個。'),
      picks, pickMsg),
    h('div', { class: 'ak-part' },
      h('h4', {}, '② 真的查一次'),
      score, runs, runMsg),
    h('div', { class: 'ak-part' },
      h('h4', {}, '③ 收到的回覆，哪幾則能拿去試？'),
      h('p', {}, '接著貼上前面「請它先出刁鑽題」那段，收到下面四則回覆。每一則，你要拿去試，還是先當作沒有？放進「可以拿去試」的，照它說的試一下，看有沒有清楚的結果。'),
      replies, endMsg),
    h('div', { class: 'ak-foot' }, h('small', {}, '你的操作只記在這個瀏覽器裡。'), reset)));

  // last：讀者剛按的是哪一項（不存檔），整體的結論會在那一項的結果裡再寫一次，手機上不用往下捲
  let last = '';

  /** 重畫之前量一下 anchorSel 在視窗裡的位置，重畫之後捲回同一個位置，剛按的那一項不會因為清單重畫而跳走 */
  function act(fn, focusSel, anchorSel) {
    const a0 = anchorSel ? el.querySelector(anchorSel) : null;
    const top0 = a0 ? a0.getBoundingClientRect().top : null;
    fn();
    store.save();
    render();
    if (top0 !== null) {
      const a1 = el.querySelector(anchorSel);
      const d = a1 ? a1.getBoundingClientRect().top - top0 : 0;
      if (Math.abs(d) > 1) window.scrollBy(0, d);
    }
    if (focusSel) {
      const t = el.querySelector(focusSel);
      if (t) t.focus({ preventScroll: true });
    }
  }

  const btn = (label, onclick, attrs = {}) => h('button', { type: 'button', class: 'ac-btn', onclick, ...attrs }, label);

  /** 把 text 依範圍切開，範圍內用 <mark class=…> 包起來；layers：[[範圍陣列, class]] */
  function paint(text, layers) {
    const tag = Array.from({ length: text.length }, () => new Set());
    for (const [ranges, cls] of layers) for (const [a, b] of ranges) for (let i = a; i < b; i++) tag[i].add(cls);
    const key = (i) => [...tag[i]].sort().join(' ');
    const out = [];
    for (let i = 0; i < text.length;) {
      let j = i;
      while (j < text.length && key(j) === key(i)) j++;
      const seg = text.slice(i, j);
      out.push(key(i) ? h('mark', { class: key(i) }, seg) : seg);
      i = j;
    }
    return out;
  }

  const quoteSpans = (p) => SUMMARY.map((s) => s.q).flatMap((q) => {
    const at = p.indexOf(q);
    return at < 0 ? [] : [[at, at + q.length]];
  });

  /** 原文：搜尋原句查過時，把找到的原句標起來；搜尋框有字時，把讀者搜的字也標起來 */
  function renderOriginal(found) {
    const searched = has('picks', 'search') && has('ran', 'search');
    origList.replaceChildren(...ORIGINAL.map((p, i) => h('li', {},
      h('span', { class: 'ak-pn' }, `第 ${i + 1} 段`),
      ...paint(p, [[searched ? quoteSpans(p) : [], 'ak-q'], [found ? spans(p, found.q) : [], 'ak-hit']]))));
  }

  function renderSummary(found) {
    const searched = has('picks', 'search') && has('ran', 'search');
    sumList.replaceChildren(...SUMMARY.map((s, i) => {
      const at = findPara(s.q);
      const st2 = !searched ? '' : at >= 0 ? 'ok' : 'bad';
      return h('li', { 'data-st': st2 },
        h('span', { class: 'ak-head' }, h('span', {}, `${i + 1}. `, ...paint(s.t, [[found ? spans(s.t, found.q) : [], 'ak-hit']])),
          h('span', { class: 'ak-badge' }, { ok: '✓ 找到', bad: '✗ 找不到' }[st2] || '')),
        h('span', { class: 'ak-quote' }, '附的原句：「', ...paint(s.q, [[found ? spans(s.q, found.q) : [], 'ak-hit']]), `」（第 ${s.p} 段）`));
    }));
    const mustRan = has('picks', 'must') && has('ran', 'must');
    const lack = MUST.filter(([, kw]) => !summaryText.includes(kw)).map(([w]) => w);
    missing.hidden = !mustRan || !lack.length;
    missing.textContent = `✗ 摘要裡沒有提到：${lack.join('、')}`;
  }

  /** 搜尋框正下方的一句結論，和後面的逐段對照，全由讀者打的字算出來 */
  function renderFind(found) {
    const raw = findInput.value.trim().replace(/^[「『"“]+|[」』"”]+$/g, '');
    if (!found) {
      findLive.textContent = raw ? '只打了空白或引號，換幾個字再搜。' : '打幾個字試試，例如摘要裡的一個數字或一個詞。結果會出現在這一行，原文和摘要裡找到的字也會標出來。';
      findHits.replaceChildren();
      return;
    }
    const origAt = found.orig.map((x) => x.i);
    const sumAt = found.sum.map((x) => x.i);
    const named = found.finds.map((k) => ISSUES[k]).join('、');
    let line;
    if (origAt.length && sumAt.length) {
      line = [h('span', { class: 'ak-good' }, '兩邊都有。'), `「${raw}」在原文第 ${joinNums(origAt)} 段、摘要第 ${joinNums(sumAt)} 點都找得到，這幾個字對得起來。`];
    } else if (sumAt.length) {
      line = [h('span', { class: 'ak-bad' }, '對不起來。'), `「${raw}」摘要第 ${joinNums(sumAt)} 點有，原文四段都沒有。`,
        named ? `這是我們故意放的不合格示意之一：${named}。` : '回去看摘要這一點附的原句，對一下它說的那一段。'];
    } else if (origAt.length && found.conflict) {
      const c = found.conflict;
      line = [h('span', { class: 'ak-bad' }, '對不起來。'),
        `「${raw}」原文第 ${joinNums(origAt)} 段有；摘要第 ${c.i + 1} 點說的是同一件事，數字不一樣：摘要寫的是 ${c.mine} ${c.unit}、原文是 ${c.orig} ${c.unit}，對不起來。`,
        `這是我們故意放的不合格示意之一：${named}。`];
    } else if (origAt.length) {
      line = [h('span', { class: 'ak-warn' }, '摘要沒提到。'), `「${raw}」原文第 ${joinNums(origAt)} 段有，摘要五點都沒有。`,
        named ? '要不要家長陪同是一定要有的事，摘要漏掉了：這是我們故意放的不合格示意之一。' : '這件事是不是一定要寫進摘要，你自己判斷。'];
    } else {
      line = [`原文、摘要都找不到「${raw}」。少打幾個字，或換一個詞再搜。`];
    }
    if (found.finds.length) line.push(`算你抓到這一處；② 的計分現在是抓到 ${caughtNow().caught.size}／3。`);
    findLive.replaceChildren(...line);
    const c = found.conflict;
    findHits.replaceChildren(
      ...found.orig.map((x) => h('li', {}, `原文第 ${x.i + 1} 段：`, ...paint(ORIGINAL[x.i], [[x.r, 'ak-m']]))),
      ...found.sum.map((x) => h('li', {}, `摘要第 ${x.i + 1} 點：`, ...paint(SUMMARY[x.i].t, [[x.rt, 'ak-m']]),
        x.rq.length ? ['（附的原句：「', ...paint(SUMMARY[x.i].q, [[x.rq, 'ak-m']]), '」）'] : '')),
      ...(c ? [h('li', {}, `摘要第 ${c.i + 1} 點（同一件事）：`, ...paint(SUMMARY[c.i].t, [[spans(SUMMARY[c.i].t, norm(c.mine + c.unit)), 'ak-m']]))] : []));
  }

  function resultOf(c) {
    const r = runCheck(c.id);
    const head = h('p', {}, r.catches.length
      ? [h('span', { class: 'ak-bad' }, '這一項抓到：'), r.catches.map((k) => ISSUES[k]).join('、'), '。']
      : [h('span', { class: c.same ? 'ak-good' : 'ak-warn' }, '這一項沒有抓到對不起來的地方。')]);
    if (c.id === 'search') {
      const bad = r.rows.filter((x) => x.at < 0);
      return [head,
        h('ul', {}, r.rows.map(({ i, s, at }) => {
          if (at >= 0) return h('li', {}, `第 ${i + 1} 個重點：`, h('span', { class: 'ak-good' }, `在第 ${at + 1} 段找到`));
          const para = ORIGINAL[s.p - 1];
          const d = numDiff(s.q, para);
          return h('li', {}, `第 ${i + 1} 個重點：`, h('span', { class: 'ak-bad' }, '原文找不到這句'),
            `。它說在第 ${s.p} 段，打開對一下原件：「${para}」`,
            d ? `字都一樣，只有數字不同：原文是 ${d.orig}，它寫 ${d.mine}。` : '這一段沒有提到這件事。');
        })),
        h('p', {}, bad.length ? `${bad.length} 句找不到。換誰來搜尋，結果都一樣。` : '每一句都在原文找到了。換誰來搜尋，結果都一樣。'),
      ];
    }
    if (c.id === 'must') {
      const lack = r.rows.filter((x) => !x.ok);
      return [head,
        h('ul', {}, r.rows.map(({ what, kw, ok }) => h('li', {}, `${what}：在摘要裡搜尋「${kw}」，`,
          ok ? h('span', { class: 'ak-good' }, '有') : h('span', { class: 'ak-bad' }, '沒有')))),
        h('p', {}, lack.length
          ? `${lack.map(({ what, kw }) => `原文第 ${findPara(kw) + 1} 段寫了「${kw}」，摘要裡沒有，漏掉的是「${what}」`).join('；')}。這種漏掉的，拿摘要的原句去搜尋找不到，要先寫下一定要有的事才看得出來。`
          : '三件事摘要裡都有。'),
      ];
    }
    if (c.id === 'calc') {
      return [head,
        h('p', {}, `從 7 月 6 日開始，每次加 7 天：${r.dates.join('、')}，一共 `, h('strong', {}, `${r.dates.length} 次`), '。'),
        h('p', {}, h('span', { class: r.ok ? 'ak-good' : 'ak-bad' }, r.ok ? '對得起來。' : '對不起來。'),
          r.ok ? `摘要寫「共 ${CLAIMED} 次」，算出來也是 ${r.dates.length} 次，這一點可以收。查到「沒問題」也是一個清楚的結果。`
            : `摘要寫「共 ${CLAIMED} 次」，算出來是 ${r.dates.length} 次。`),
      ];
    }
    return [head, h('p', {}, h('span', { class: 'ak-warn' }, '沒有東西可以對。'),
      '不管回什麼，都只是一句話。換一個人、換一天問，答案可能不一樣。')];
  }

  function renderPicks() {
    picks.replaceChildren(...checkOrder.map((c) => {
      const on = has('picks', c.id);
      return btn([h('span', { class: 'ak-box', 'aria-hidden': 'true' }, on ? '✓' : ''), h('span', {}, c.label)],
        () => act(() => { toggle('picks', c.id, !on); if (on) toggle('ran', c.id, false); }, `[data-pick="${c.id}"]`, `[data-pick="${c.id}"]`),
        { class: 'ac-btn ak-pick', 'aria-pressed': String(on), 'data-pick': c.id });
    }));
    const chosen = checkOrder.filter((c) => has('picks', c.id));
    const waiting = chosen.filter((c) => !has('ran', c.id));
    if (!chosen.length) pickMsg.textContent = '還沒挑。挑好之後，到 ② 按「查一次」。';
    else pickMsg.textContent = `挑了 ${chosen.length} 種：${chosen.map((c) => c.short).join('、')}。`
      + (waiting.length ? `其中 ${waiting.length} 種還沒查，到 ② 按「查一次」。` : '都查過了，結果在 ②。');
  }

  /** 目前抓到的：查過的查法抓到的，加上搜尋框自己搜到的 */
  function caughtNow() {
    const done = CHECKS.filter((c) => has('picks', c.id) && has('ran', c.id));
    const byCheck = new Set(done.flatMap((c) => runCheck(c.id).catches));
    return { byCheck, caught: new Set([...byCheck, ...st().found]) };
  }

  function renderRuns() {
    const chosen = checkOrder.filter((c) => has('picks', c.id));
    const done = chosen.filter((c) => has('ran', c.id));
    const { byCheck, caught } = caughtNow();
    const order = Object.keys(ISSUES).filter((k) => caught.has(k));
    const src = (k) => (byCheck.has(k) ? '' : '（你自己搜到的）');
    score.replaceChildren(
      h('span', { class: 'ak-dots', 'aria-hidden': 'true' }, Object.keys(ISSUES).map((k) => h('i', { class: caught.has(k) ? 'is-on' : '' }))),
      h('span', {}, `對不起來的地方：抓到 ${caught.size}／3`, order.length ? `：${order.map((k) => ISSUES[k] + src(k)).join('、')}` : ''));
    const feel = done.filter((c) => !c.same);
    const feelNote = feel.length ? `你查了的問感覺（${feel.map((c) => c.short).join('、')}），一個也沒抓到。` : '';
    if (done.length < chosen.length) {
      runMsg.textContent = `還有 ${chosen.length - done.length} 種查法沒按「查一次」。`;
    } else if (caught.size === 3) {
      runMsg.textContent = `三個都抓到了。抓到它們的，都是換別人來查、答案也一樣的做法。${feelNote}`;
    } else if (!chosen.length && !caught.size) {
      runMsg.textContent = '先在 ① 挑至少一種查法，或在上面的搜尋框自己搜。';
    } else {
      const left = Object.keys(ISSUES).filter((k) => !caught.has(k)).map((k) => ISSUES[k]);
      runMsg.textContent = `還有 ${3 - caught.size} 個沒抓到（${left.join('、')}）。${feelNote}回到 ① 再加一種換別人來查、答案也一樣的查法，或在上面的搜尋框自己搜。`;
    }
    runs.replaceChildren(...chosen.map((c) => {
      const ran = has('ran', c.id);
      const out = ran ? h('div', { class: 'ak-out', tabindex: '-1', 'data-out': c.id }, ...resultOf(c)) : null;
      // 剛查的這一項：緊接在它的第一行結果後面，再寫一次整體的結論（結果很長時也不用往下捲）
      if (out && last === `run:${c.id}`) out.firstChild.after(h('p', { class: 'ak-msg' }, `合計抓到 ${caught.size}／3。${runMsg.textContent}`));
      return h('li', { class: 'ak-run', 'data-run': c.id },
        h('div', {}, h('span', {}, h('span', { class: 'ak-kind' }, `${c.kind}｜`), c.label),
          ran ? null : btn('查一次', () => { last = `run:${c.id}`; act(() => toggle('ran', c.id, true), `[data-out="${c.id}"]`, `[data-run="${c.id}"]`); })),
        out);
    }));
  }

  /** 這則回覆現在算不算「分對了」：先當作沒有的要放對邊；可以拿去試的，還要真的試過 */
  const settled = (r) => st().said[r.id] === r.ans && (r.ans !== 'try' || has('tried', r.id));
  /** 答錯兩次就會看到正解；看過正解之後再改對，不算自己分對 */
  const revealed = (r) => (st().miss[r.id] || 0) >= 2;

  function choose(r, b) {
    const s = st();
    if (s.said[r.id] === b) return;
    s.said[r.id] = b;
    toggle('tried', r.id, false);
    if (b === 'none' && r.ans === 'try') s.miss[r.id] = (s.miss[r.id] || 0) + 1;
  }

  function tryOne(r) {
    const s = st();
    toggle('tried', r.id, true);
    if (!r.tryIt) s.miss[r.id] = (s.miss[r.id] || 0) + 1;
  }

  function renderReplies() {
    replies.replaceChildren(...replyOrder.map((r) => {
      const said = st().said[r.id];
      const tried = has('tried', r.id);
      const miss = st().miss[r.id] || 0;
      const kids = [h('p', { class: 'ak-bubble' }, `「${r.t}」`),
        h('div', { class: 'ak-two', role: 'group', 'aria-label': '這則回覆怎麼處理' }, binOrder.map((b) =>
          btn(BINS[b], () => { last = `reply:${r.id}`; act(() => choose(r, b), `[data-fb="${r.id}"]`, `[data-reply="${r.id}"]`); }, { 'aria-pressed': String(said === b) })))];
      let tone = '';
      if (said) {
        const fb = h('div', { class: 'ak-out', tabindex: '-1', 'data-fb': r.id, 'aria-live': 'polite' });
        if (said === 'try' && !tried) {
          fb.append(h('p', {}, '放進「可以拿去試」了。照它說的試一下，看有沒有清楚的結果。'),
            btn('照它說的試一下', () => { last = `reply:${r.id}`; act(() => tryOne(r), `[data-fb="${r.id}"]`, `[data-reply="${r.id}"]`); }));
        } else if (said === 'try' && r.tryIt) {
          const t = r.tryIt();
          const late = revealed(r);
          tone = late ? '' : 'ok';
          fb.append(h('p', {}, h('span', { class: t.ok ? 'ak-good' : 'ak-bad' }, '試了：'), t.text),
            late ? h('p', {}, h('span', { class: 'ak-warn' }, '有清楚的結果。這則是看過正解之後改的，不算你自己分對。'), r.why)
              : h('p', {}, h('span', { class: 'ak-good' }, '有清楚的結果，這則可以拿去試。'), r.why));
        } else if (said === 'try') {
          tone = 'no';
          fb.append(h('p', {}, h('span', { class: 'ak-warn' }, '試不了：'), r.cant),
            miss >= 2 ? h('p', {}, h('span', { class: 'ak-bad' }, `這則應該是「${BINS[r.ans]}」。`), r.why)
              : h('p', {}, '提示：沒有步驟可以照著試的回覆，你手上等於只有一句話。再想一次，這則該放哪一邊？'));
        } else if (r.ans === 'none' && revealed(r)) {
          fb.append(h('p', {}, h('span', { class: 'ak-warn' }, `改成「${BINS.none}」了。這則是看過正解之後改的，不算你自己分對。`), r.why));
        } else if (r.ans === 'none') {
          tone = 'ok';
          fb.append(h('p', {}, h('span', { class: 'ak-good' }, `對，${BINS.none}。`), r.why));
        } else {
          tone = 'no';
          fb.append(miss >= 2
            ? h('p', {}, h('span', { class: 'ak-bad' }, `這則應該是「${BINS[r.ans]}」。`), r.why, '換另一個按鈕，照它說的試一下。')
            : h('p', {}, h('span', { class: 'ak-warn' }, '先別急著當作沒有。'), '提示：這則有沒有寫去哪裡看、看到什麼算錯？有的話，你自己就能動手試。'));
        }
        kids.push(fb);
      }
      return h('li', { class: 'ak-reply', 'data-st': tone, 'data-reply': r.id }, ...kids);
    }));
    const s = st();
    const touched = REPLIES.filter((r) => s.said[r.id]);
    const ok = REPLIES.filter(settled);
    const late = ok.filter(revealed).length;
    const lateNote = late ? `其中 ${late} 則是看過正解之後改的，不算你自己分對。` : '';
    endMsg.hidden = !touched.length;
    if (ok.length === REPLIES.length) {
      const tries = REPLIES.filter((r) => r.ans === 'try').map((r) => r.tryIt().text);
      endMsg.textContent = `四則都分好了。${lateNote}能拿去試的 ${tries.length} 則，你都試過：${tries.join('')}只說「檢查過」「測試過」的，請它附上跑過的紀錄；沒有附，就先當作沒有。`;
    } else {
      const waiting = REPLIES.filter((r) => s.said[r.id] === 'try' && !has('tried', r.id)).length;
      const rethink = touched.filter((r) => !settled(r)).length - waiting;
      endMsg.textContent = `確定的：${ok.length}／${REPLIES.length} 則。${lateNote}`
        + (waiting ? `有 ${waiting} 則放進「可以拿去試」還沒試。` : '')
        + (rethink ? `有 ${rethink} 則要再想一次。` : '')
        + (touched.length < REPLIES.length ? `還有 ${REPLIES.length - touched.length} 則沒分。` : '');
    }
    // 剛按的這一則：在它的回饋底下再寫一次四則的整體進度
    const fbNow = last.startsWith('reply:') ? replies.querySelector(`[data-fb="${last.slice(6)}"]`) : null;
    if (fbNow && !endMsg.hidden) fbNow.append(h('p', { class: 'ak-msg' }, endMsg.textContent));
  }

  function render() {
    const found = searchFor(findInput.value);
    renderOriginal(found);
    renderSummary(found);
    renderFind(found);
    renderPicks();
    renderRuns();
    renderReplies();
    const s = st();
    reset.disabled = !s.picks.length && !Object.keys(s.said).length && !s.q && !s.found.length;
  }

  findInput.addEventListener('input', () => {
    const s = st();
    s.q = findInput.value;
    const found = searchFor(findInput.value);
    if (found) s.found = [...new Set([...s.found, ...found.finds])];
    store.save();
    render();
  }, { signal: ctx.signal });

  render();
}
