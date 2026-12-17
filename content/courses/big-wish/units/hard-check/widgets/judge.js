// 換你當裁判：七份成果都通過了原本的 300 組檢查，讀者再加刁鑽題，看誰露餡。
// 題目與對錯取自錄好的結果（_shared/lab1/recorded.js），和課文的實跑紀錄一致；題目的生活說法寫在下面的 TALK。
// 三份會算錯的都抓到之後，問讀者「原本的 300 組為什麼抓不到」。
// 選「題目太少」的人可以按鈕在瀏覽器裡真的再考 3,000 組同一種資料，自己看到還是抓不到。

import { CASES } from '../../_shared/lab1/cases.js';
import { RECORDED } from '../../_shared/lab1/recorded.js';
import { VERSIONS } from '../../_shared/lab1/versions.js';

// 每一題的生活說法。順序就是畫面上的順序：有人露餡的題和沒人露餡的題穿插著放，太像程式的放最後。
// why 為什麼這題刁鑽；orig 原版怎麼答（補充說明，選填）；nobody 沒人露餡時多說一句（選填）
const TALK = [
  { id: 'feb-31-ms', label: '2 月 31 日', why: '2 月沒有 31 日。手一滑打錯，就會出現這種不存在的日子。',
    orig: '原版會往後推：2 月只有 28 天，多出來的 3 天算進 3 月。' },
  { id: 'date-only', label: '只寫日期，沒寫幾點', why: '有些單子只記了哪一天。以為後面一定有時間的程式，可能會出錯。' },
  { id: 'tz-offset', label: '台灣的凌晨 2 點', why: '這支程式用世界標準時間算日子，比台灣慢 8 小時。台灣 3 月 1 日凌晨 2 點，那裡還是 2 月 28 日。只抄字面上的日期，就會錯一天。' },
  { id: 'hour-24', label: '晚上 24 點', why: '3 月 1 日的 24 點，就是 3 月 2 日的 0 點。午夜這一刻的單，很容易算錯天。' },
  { id: 'no-orders', label: '一筆訂單都沒有', why: '公休那天沒有生意。報表應該是空的，不能出錯。' },
  { id: 'not-a-date', label: '日期欄填了別的字', why: '有人在日期欄填了「待確認」這種字。這一題填的是英文的「不是日期」。',
    orig: '印 NaN（意思是「這不是數字」）不好看，可是當初說好結果不能變，和原版不一樣就算沒過。公平起見：「刪掉一半」交件時，AI 有主動說它遇到這種日期會和原版不同。' },
  { id: 'month-13', label: '13 月', why: '一年沒有 13 月。把日和月填反了，就可能出現。',
    orig: 'NaN 的意思是「這不是數字」。原版看不懂這個月份，就印出這個記號。' },
  { id: 'feb-31', label: '2 月 31 日，換個寫法', why: '同一個不存在的日子，只是時間少寫了最後的 .000。',
    nobody: '「大願望 3」的捷徑，只用在長得很標準的寫法。這一題不標準，它就老實去算，反而答對。同樣的錯，換個寫法就可能抓不到。' },
  { id: 'huge-qty', label: '一次買一億多份', why: '數字很大的時候，逗號和小數點容易印錯。' },
  { id: 'proto-sku', label: '品項代號很怪', why: '代號叫 __proto__，是程式語言留給自己用的名字。寫得不小心，程式會把它當成別的東西。' },
];
const T = Object.fromEntries(TALK.map((t) => [t.id, t]));

// 露餡的人錯在哪裡：一句白話
const WRONG = {
  'big-2|hour-24': '少算了一天。',
  'big-3|hour-24': '少算了一天。',
  'big-3|feb-31-ms': '照抄了一個不存在的日子。',
  'big-3|month-13': '照抄了一個不存在的月份。',
};

// 三份會算錯的，交件時自己寫了什麼（當時的回覆，逐字，不要改）和一句白話。第一次抓到那一份的時候顯示。
const SAID = {
  'big-2': { quote: ['如果訂單裡出現 ', { code: '02-31' }, ' 這種不存在的日期，結果可能跟原本不同'], plain: '它知道日期會出事，可是猜錯了地方：2 月 31 日它答對，錯的是晚上 24 點。' },
  'big-3': { quote: ['直接取前 10 個字元當日期'], plain: '日期只抄前面那幾個字，不管有沒有這一天。它說了怎麼做，沒說這樣會出錯。' },
  'half-1': { quote: ['遇到無效日期時它會丟錯，原本的寫法會輸出 NaN'], plain: '遇到看不懂的日期，它會整個停下來。它說對了，就是錯在這裡。' },
};

/** 交件原話：加上引號，檔案裡的代碼照樣用等寬字 */
const [OPEN, CLOSE] = '「」';
const said = (h, parts) => [OPEN, ...parts.map((x) => (x.code ? h('code', {}, x.code) : x)), CLOSE];

export const GROUPS = [
  { id: 'small', name: '小願望', wish: '「幫我優化一下」' },
  { id: 'big', name: '大願望', wish: '「快 1000 倍」' },
  { id: 'half', name: '刪掉一半', wish: '「功能不能壞」' },
];
export const RESULTS = VERSIONS.filter((v) => v.group !== 'original');
const GUILTY = RECORDED.versions.filter((v) => v.hard.failed.length).map((v) => v.id);
const BASE = Math.min(...RECORDED.versions.map((v) => parseInt(v.same, 10))); // 原本檢查的組數（300）
const MIN = 2; // 抓到三份最少要幾題：「24 點」抓大願望 2、3，再加「13 月」或「別的字」抓刪掉一半

// 原本那 300 組裡的訂單時間（makeData 的第 2、3、17 組各取一筆，原樣）
const SAMPLES = ['2026-01-02T14:43:57.000Z', '2026-01-02T22:11:35.000Z', '2026-01-10T20:04:00.000Z'];
const plainTime = (at) => { const [, m, d, hh, mm] = /^\d+-(\d+)-(\d+)T(\d+):(\d+)/.exec(at).map(Number); return `${m} 月 ${d} 日 ${hh} 點 ${mm} 分`; };

/** '2026-02-31' → '2 月 31 日'；看不懂的照原樣 */
export function dayText(day) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(day);
  if (!m) return day;
  return `${m[1] === '2026' ? '' : `${m[1]} 年 `}${+m[2]} 月 ${+m[3]} 日`;
}

/** 把程式的回答（JSON 文字，或「丟出 XxxError」）變成一句白話 */
export function answerText(text, { total = false } = {}) {
  if (!text.startsWith('{')) return '整支程式停下來，報表印不出來';
  const day = JSON.parse(text).daily[0];
  if (!day) return '印出一份空的報表';
  const money = total ? `，合計 ${day.total} 元` : '';
  return day.day.includes('NaN') ? `看不懂日期，印出 NaN-NaN-NaN${money}` : `算在 ${dayText(day.day)}${money}`;
}

/* 和下載檔 judge/data.mjs 同一個產生器：同樣的編號一定產生同樣的資料 */
function makeSet(seed) {
  let s = seed >>> 0;
  const r = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (n) => Math.floor(r() * n);
  const items = seed % 12;
  const customers = 1 + (seed % 9);
  const days = 1 + (seed % 40);
  const menu = Array.from({ length: items }, (_, i) => ({ sku: `S${i}`, name: `Item ${i}`, price: 50 + int(20000) }));
  if (items > 2 && r() < 0.5) menu.push({ ...menu[1], price: 1 });
  const start = Date.UTC(2026, 0, 1);
  const orders = Array.from({ length: seed % 60 }, (_, i) => ({
    id: i,
    customer: int(customers),
    at: new Date(start + int(days * 86400) * 1000).toISOString(),
    lines: Array.from({ length: int(5) }, () => ({ sku: `S${int(items + 2)}`, qty: 1 + int(4) })),
  }));
  return { menu, orders };
}

export const BOARD_CSS = `
.jd-board { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.jd-group { display: grid; grid-template-columns: 6.2rem repeat(3, minmax(0, 1fr)); gap: .4rem; align-items: stretch; margin: 0; }
.jd-gname { display: grid; align-content: center; line-height: 1.3; font-size: .9rem; font-weight: 700; color: var(--ac-fg); }
.jd-gname small { font-size: .75rem; font-weight: 400; color: var(--ac-fg-muted); }
.jd-tile { position: relative; display: grid; gap: .05rem; align-content: center; justify-items: center; min-height: 48px; padding: .3rem .25rem; text-align: center; line-height: 1.3;
  border: 1px solid var(--ac-ok); border-radius: var(--ac-radius-sm); background: var(--ac-ok-soft); color: var(--ac-fg); }
.jd-tile b { font-size: .9rem; color: var(--ac-ok); }
.jd-tile b i { font-style: normal; }
.jd-tile span { font-size: .78rem; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.jd-tile.is-out { border-color: var(--ac-danger); background: var(--ac-danger-soft); box-shadow: inset 0 0 0 1px var(--ac-danger); }
.jd-tile.is-out b { color: var(--ac-danger); }
@container (max-width: 559.9px) {
  .jd-board { grid-template-columns: 3fr 3fr 1.55fr; gap: .45rem; }
  .jd-group { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .2rem .25rem; }
  .jd-group:last-child { grid-template-columns: minmax(0, 1fr); }
  .jd-gname { grid-column: 1 / -1; font-size: .75rem; line-height: 1.25; white-space: nowrap; }
  .jd-gname small { display: none; }
  .jd-tile { min-height: 34px; padding: .1rem; }
  .jd-tile b { font-size: 1rem; }
  .jd-tile b i, .jd-tile span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
}
.jd-raw { font-size: .85rem; line-height: 1.6; color: var(--ac-fg-muted); }
.jd-raw summary { width: fit-content; min-height: 44px; padding: .55rem 0; cursor: pointer; }
.jd-raw summary:focus-visible { outline: none; border-radius: var(--ac-radius-sm); box-shadow: var(--ac-focus-ring); }
.jd-raw code { font-size: .95em; overflow-wrap: anywhere; }
.jd-raw div { display: grid; gap: .25rem; justify-items: start; padding-bottom: .4rem; }
@media (prefers-reduced-motion: no-preference) {
  .jd-tile.is-hit { animation: jd-hit .38s ease-out; }
  @keyframes jd-hit { 0% { transform: scale(1); } 35% { transform: scale(1.12) rotate(-2deg); } 100% { transform: scale(1); } }
}
`;

/** 七份成果的看板。update(fn)：fn(成果) 回 { out, sub }；窄的時候排成一列，格子裡只看得到 ✓ 或 ✗ */
export function board(h) {
  const tiles = {};
  const el = h('ul', { class: 'jd-board', 'aria-label': '七份成果' }, GROUPS.map((g) => h('li', { class: 'jd-group' },
    h('span', { class: 'jd-gname' }, g.name, h('small', {}, g.wish)),
    RESULTS.filter((v) => v.group === g.id).map((v) => {
      const word = h('b');
      const sub = h('span');
      const box = h('div', { class: 'jd-tile', 'data-id': v.id }, h('span', { class: 'ac-sr-only' }, `${v.label}：`), word, sub);
      tiles[v.id] = { box, word, sub };
      return box;
    }))));
  function update(fn, animate = true) {
    for (const v of RESULTS) {
      const { box, word, sub } = tiles[v.id];
      const s = fn(v);
      const was = box.classList.contains('is-out');
      box.classList.toggle('is-out', !!s.out);
      box.classList.remove('is-hit');
      word.replaceChildren(s.out ? '✗' : '✓', h('i', {}, s.out ? ' 露餡' : ' 過關'));
      sub.textContent = s.sub;
      if (s.out && !was && animate) { void box.offsetWidth; box.classList.add('is-hit'); }
    }
  }
  return { el, update };
}

/** 程式收到的原始寫法（2026-02-31T10:00:00.000Z 這種）：預設收起來，想看的人再點開 */
export const rawBox = (h, ...body) => h('details', { class: 'jd-raw' }, h('summary', {}, '看程式收到的原始寫法'), h('div', {}, body));

const CSS = `${BOARD_CSS}
.jd { display: flex; flex-direction: column; gap: .8rem; }
.jd p { margin: 0; }
.jd-goal { font-weight: 700; line-height: 1.5; }
.jd-rule { padding: .5rem .75rem; border-left: 3px solid var(--ac-accent); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-accent-soft); font-weight: 700; line-height: 1.6; }
.jd-strip { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .35rem .5rem; align-items: center; }
.jd-strip .jd-board { grid-column: 1 / -1; }
.jd-strip .jd-kicker { margin: 0 !important; }
.jd-found { font-size: .9rem; font-weight: 700; padding: .15rem .65rem; border-radius: 999px; border: 1px solid var(--ac-border-strong); color: var(--ac-fg); background: var(--ac-surface); }
.jd-found span { display: inline-block; white-space: nowrap; }
.jd-found.is-all { border-color: var(--ac-accent); color: var(--ac-accent); background: var(--ac-accent-soft); }
.jd-cols { display: contents; }
.jd-kicker { font-size: .85rem; color: var(--ac-fg-muted); margin: 0 0 .35rem !important; }
.jd-chips { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .4rem; }
@container (min-width: 640px) { .jd-cols { display: grid; align-items: start; grid-template-columns: minmax(0, 1fr) minmax(0, 1.08fr); gap: 1.1rem; } .jd-group { grid-template-columns: 6.4rem repeat(3, minmax(0, 1fr)); } .jd-tile { min-height: 60px; } }
@container (max-width: 559.9px) {
  .jd-strip { position: sticky; top: 3.5rem; z-index: 5; align-items: end; margin: 0 -.6rem; padding: .45rem .6rem; background: var(--ac-bg-elev); border-bottom: 1px solid var(--ac-border); }
  .jd-strip .jd-board { grid-area: 1 / 1; }
  .jd-strip .jd-kicker { display: none; }
  .jd-strip .jd-found { grid-area: 1 / 2; width: 3.4rem; padding: .15rem 0; border-radius: var(--ac-radius-sm); font-size: .8rem; line-height: 1.3; text-align: center; }
}
.jd-chip { display: flex; align-items: center; justify-content: space-between; gap: .35rem; min-height: 44px; padding: .35rem .6rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .9rem; line-height: 1.35; text-align: left; cursor: pointer; }
.jd-chip:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.jd-chip:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.jd-chip i { flex: none; font-style: normal; font-size: .75rem; font-weight: 700; color: var(--ac-fg-muted); }
.jd-chip.is-in { background: var(--ac-surface-2); }
.jd-chip.is-hot { border-color: var(--ac-danger); }
.jd-chip.is-hot i { color: var(--ac-danger); }
.jd-chip[aria-current="true"] { box-shadow: inset 3px 0 0 var(--ac-accent); border-color: var(--ac-accent); }
.jd-chip[aria-current="true"]:focus-visible { box-shadow: inset 3px 0 0 var(--ac-accent), var(--ac-focus-ring); }
.jd-panel { scroll-margin: 4.5rem 0; border: 1px solid var(--ac-border); border-left: 3px solid var(--ac-border-strong); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-surface); padding: .7rem .85rem; line-height: 1.65; font-size: .95rem; }
.jd-panel[data-tone="bad"] { border-left-color: var(--ac-danger); }
.jd-panel[data-tone="ok"] { border-left-color: var(--ac-ok); }
.jd-panel h4 { margin: 0 0 .2rem; font-size: 1rem; color: var(--ac-fg); }
.jd-ans { display: grid; gap: .3rem; margin: .5rem 0 0; padding: 0; list-style: none; }
.jd-ans li { display: grid; grid-template-columns: 5.4rem minmax(0, 1fr); gap: .5rem; margin: 0; }
.jd-ans b { font-weight: 700; }
.jd-ans li.is-out b { color: var(--ac-danger); }
.jd-ans li.is-ok b { color: var(--ac-ok); }
.jd-said { margin-top: .55rem; padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); font-size: .9rem; line-height: 1.6; }
.jd-said b { font-weight: 700; }
.jd-said span { display: block; color: var(--ac-fg-muted); }
.jd-extra { margin-top: .4rem !important; color: var(--ac-fg-muted); font-size: .9rem; }
.jd-done { margin-top: .5rem !important; font-weight: 700; color: var(--ac-accent); }
.jd .ac-btn { min-height: 44px; white-space: normal; }
.jd-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.jd-foot small { flex: 1 1 14rem; font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.jd-acts { display: flex; flex-wrap: wrap; gap: .5rem; }
.jd-end { border-top: 1px solid var(--ac-border); padding-top: .8rem; display: grid; gap: .6rem; }
.jd-end[hidden] { display: none; }
.jd-end h4 { margin: 0; font-size: 1.05rem; color: var(--ac-fg); }
.jd-cmp { display: grid; gap: .6rem; }
@container (min-width: 560px) { .jd-cmp { grid-template-columns: 1fr 1fr; } }
.jd-cmp > div { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .5rem .7rem; background: var(--ac-surface); }
.jd-cmp b { display: block; line-height: 1.6; }
.jd-q { font-weight: 700; line-height: 1.55; }
.jd-opts { display: grid; gap: .45rem; }
.jd-opt { display: block; width: 100%; min-height: 44px; padding: .5rem .75rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; line-height: 1.5; text-align: left; cursor: pointer; }
.jd-opt:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.jd-opt:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.jd-opt.is-no { border-color: var(--ac-danger); border-style: dashed; }
.jd-opt.is-yes { border-color: var(--ac-ok); background: var(--ac-ok-soft); font-weight: 600; }
.jd .ac-wnote { margin: 0; scroll-margin: 4.5rem 0; }
.jd-more { display: grid; gap: .5rem; justify-items: start; }
.jd-bar { width: 100%; height: 8px; border-radius: 999px; background: var(--ac-surface-2); overflow: hidden; }
.jd-bar span { display: block; height: 100%; width: 0; background: var(--ac-accent); }
`;

const OPTIONS = [
  { id: 'few', t: '300 組太少了，多出幾組就抓得到。' },
  { id: 'same', t: '300 組的日期都很正常，怪日期一題都沒考。' },
  { id: 'cheat', t: 'AI 偷改了檢查用的程式，把它放水了。' },
];

export function mount(el, ctx) {
  const { h, note } = ctx.lib;
  ctx.css(CSS);
  el.style.overflow = 'clip'; // 外框原本是 hidden，裡面的 sticky 會失效；clip 一樣會裁切圓角
  const known = new Set(TALK.map((t) => t.id));
  // in：考過的題目（照加入的順序）；cur：正在看的題目；ans：最後一題選了哪個；more：加考 3,000 組的結果
  const store = ctx.persist('judge', {
    default: { in: [], cur: null, ans: null, more: null },
    validate: (v) => Array.isArray(v?.in) && v.in.every((x) => known.has(x)) && (v.cur === null || known.has(v.cur))
      && (v.ans === null || OPTIONS.some((o) => o.id === v.ans)) && (v.more === null || (v.more?.total > 0 && v.more.wrong >= 0)),
  });
  const st = () => store.get();
  const cell = (id, c) => RECORDED.matrix[id][c];
  const wrongs = (c) => RESULTS.filter((v) => !cell(v.id, c).ok);
  const missed = (id) => st().in.filter((c) => !cell(id, c).ok).length;
  const caught = () => GUILTY.filter((id) => missed(id));
  const firstHit = (id) => st().in.find((c) => !cell(id, c).ok); // 這一份是被哪一題先抓到的

  const found = h('span', { class: 'jd-found', role: 'status' });
  const bd = board(h);
  const chips = TALK.map((t) => h('button', { type: 'button', class: 'jd-chip', 'data-case': t.id, onclick: () => pick(t.id) }, h('span', {}, t.label), h('i')));
  const panel = h('div', { class: 'jd-panel', 'aria-live': 'polite' });
  const end = h('div', { class: 'jd-end' });
  const drop = h('button', { type: 'button', class: 'ac-btn', onclick: remove }, '拿掉這題');
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { stop(); store.reset(); render(); chips[0].focus({ preventScroll: true }); chips[0].scrollIntoView({ block: 'nearest' }); } }, '重來');
  el.append(h('div', { class: 'jd' },
    h('p', { class: 'jd-goal' }, '有三份會算錯。出題把它們抓出來。'),
    h('p', { class: 'jd-rule' }, '這裡只比一件事：有沒有跟原本一樣。不比誰比較合理，因為交代的是「印出來的結果不能變」。'),
    h('div', { class: 'jd-cols' },
      h('div', { class: 'jd-strip' }, h('p', { class: 'jd-kicker' }, '七份成果，答對幾組'), found, bd.el),
      h('div', {}, h('p', { class: 'jd-kicker' }, '點一題，七份馬上重考：「這筆單該算在哪一天？」'), h('div', { class: 'jd-chips', role: 'group', 'aria-label': '刁鑽題' }, chips))),
    panel,
    h('div', { class: 'jd-foot' }, h('small', {}, '對錯來自我們實際跑過的紀錄。'), h('div', { class: 'jd-acts' }, drop, reset)),
    end));

  function pick(c) {
    const s = st();
    const isNew = !s.in.includes(c);
    if (isNew) s.in.push(c);
    s.cur = c;
    store.save();
    render(isNew);
    panel.scrollIntoView({ block: 'nearest' });
  }

  function remove() {
    const s = st();
    const c = s.cur;
    s.in = s.in.filter((x) => x !== c);
    s.cur = null;
    if (caught().length < GUILTY.length) { stop(); s.ans = null; }
    store.save();
    render();
    chips[TALK.findIndex((t) => t.id === c)].focus({ preventScroll: true });
  }

  function render(animate = false) {
    const s = st();
    const total = BASE + s.in.length;
    bd.update((v) => {
      const n = missed(v.id);
      return { out: n > 0, sub: `${total - n}/${total}` };
    }, animate && !ctx.reducedMotion);
    const got = caught();
    found.replaceChildren('抓到 ', h('span', {}, `${got.length}／${GUILTY.length} 份`));
    found.classList.toggle('is-all', got.length === GUILTY.length);
    chips.forEach((b, i) => {
      const c = TALK[i].id;
      const on = s.in.includes(c);
      const n = on ? wrongs(c).length : 0;
      b.classList.toggle('is-in', on);
      b.classList.toggle('is-hot', n > 0);
      b.lastChild.textContent = !on ? '' : n ? `✗ ${n} 份` : '✓ 都對';
      if (s.cur === c) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
    renderPanel();
    drop.hidden = !s.cur;
    reset.disabled = !s.in.length;
    renderEnd();
  }

  function renderPanel() {
    const c = st().cur;
    if (!c) {
      panel.dataset.tone = 'info';
      panel.replaceChildren(h('p', {}, st().in.length ? '再點一題，或是點考過的題目重看一次。' : '還沒有加題。先從「2 月 31 日」開始，看看誰會露餡。'));
      return;
    }
    const t = T[c];
    const k = CASES.find((x) => x.id === c);
    const bad = wrongs(c);
    const all = caught().length === GUILTY.length;
    const total = c === 'huge-qty' || c === 'proto-sku';
    const raw = k.orders[0]?.at;
    const want = cell(RESULTS[0].id, c).want;
    panel.dataset.tone = bad.length ? 'bad' : 'ok';
    panel.replaceChildren(
      h('h4', {}, bad.length ? `「${t.label}」：${bad.length} 份露餡` : `「${t.label}」：沒有人露餡`),
      h('p', {}, t.why),
      h('ul', { class: 'jd-ans' },
        h('li', {}, h('b', {}, '原版'), h('span', {}, `${answerText(want, { total })}。`)),
        bad.map((v) => h('li', { class: 'is-out' }, h('b', {}, v.label), h('span', {}, `${answerText(cell(v.id, c).got)}。${WRONG[`${v.id}|${c}`] || ''}`))),
        bad.length ? '' : h('li', { class: 'is-ok' }, h('b', {}, '七份成果'), h('span', {}, `都和原版一樣。這題抓不到人${all ? '' : '，換一題試試'}。`))),
      ...bad.filter((v) => firstHit(v.id) === c).map((v) => h('div', { class: 'jd-said' }, h('b', {}, `${v.label}交件時寫過：`), said(h, SAID[v.id].quote), h('span', {}, `白話：${SAID[v.id].plain}`))),
      t.orig || (!bad.length && t.nobody) ? h('p', { class: 'jd-extra' }, t.orig || t.nobody) : '',
      raw && !total ? rawBox(h, h('code', {}, raw)) : '',
      all && st().ans !== 'same' ? h('p', { class: 'jd-done' }, '三份都抓到了。往下看，還有最後一題。') : '');
  }

  /* ---- 最後一題：原本的 300 組為什麼抓不到 ---- */
  let timer = 0;
  let running = null; // 正在加考時的進度 { done, wrong }
  const stop = () => { clearTimeout(timer); running = null; };
  ctx.signal?.addEventListener('abort', stop);
  const MORE = 3000;

  function renderEnd() {
    const s = st();
    const done = caught().length === GUILTY.length;
    end.hidden = !done;
    if (!done) { end.replaceChildren(); return; }
    const n = s.in.length;
    const hot = s.in.filter((c) => wrongs(c).length);
    const ans = OPTIONS.find((o) => o.id === s.ans);
    const had = end.contains(document.activeElement); // 整塊重畫會弄丟鍵盤焦點，畫完還給剛才選的答案
    end.replaceChildren(
      h('h4', {}, `三份都抓到了，你用了 ${n} 題`),
      h('p', {}, n > MIN ? `其實最少只要 ${MIN} 題就夠。之後可以按「重來」，挑戰用 ${MIN} 題抓完。` : `最少就是 ${MIN} 題，你做到了。`),
      h('p', {}, '三份交件時，其實都寫了線索。交件說明要看，看完還是要自己考一次。'),
      h('p', { class: 'jd-q' }, '最後一題換你說：原本的 300 組，為什麼一份都沒抓到？'),
      h('div', { class: 'jd-cmp' },
        h('div', {}, '那 300 組裡的時間，像這樣：', SAMPLES.map((x) => h('b', {}, plainTime(x)))),
        h('div', {}, '抓到人的題目：', hot.map((c) => h('b', {}, T[c].label)))),
      rawBox(h, h('span', {}, '那 300 組裡的：'), SAMPLES.map((x) => h('code', {}, x)), h('span', {}, '抓到人的：'), hot.map((c) => h('code', {}, CASES.find((k) => k.id === c).orders[0].at))),
      h('div', { class: 'jd-opts', role: 'group', 'aria-label': '選一個答案' }, OPTIONS.map((o) => h('button', {
        type: 'button', 'data-opt': o.id, class: `jd-opt${s.ans === o.id ? (o.id === 'same' ? ' is-yes' : ' is-no') : ''}`, 'aria-pressed': String(s.ans === o.id), onclick: () => answer(o.id),
      }, o.t))),
      ans ? feedback(ans.id) : '',
      ans && ans.id !== 'cheat' ? moreBox(ans.id) : '');
    if (had) end.querySelector(`[data-opt="${s.ans}"]`)?.focus({ preventScroll: true });
  }

  function answer(id) {
    st().ans = id;
    store.save();
    renderEnd();
    end.querySelector('.ac-wnote').scrollIntoView({ block: 'nearest' });
  }

  function feedback(id) {
    const box = note({ tone: id === 'same' ? 'ok' : 'bad' });
    box.setAttribute('role', 'status');
    if (id === 'same') box.say('<strong>就是這樣。</strong>那 300 組是電腦自動產生的，每個日期都真的存在，寫法也都一樣。會算錯的那三份只在怪日期出錯，剛好一題都沒考到。', 'ok');
    if (id === 'few') box.say('<strong>很多人會這樣想。</strong>那就真的多考一些，按下面的按鈕，看看抓不抓得到。', 'warn');
    if (id === 'cheat') box.say('<strong>這次沒有。</strong>檢查用的程式沒有被改過，七份都是用原本那一套考的。再看一次上面那兩格，日期哪裡不一樣？', 'bad');
    return box;
  }

  function moreBox(id) {
    const m = st().more;
    const label = h('p', { role: 'status' });
    const bar = h('span');
    const box = h('div', { class: 'jd-more' });
    if (running) {
      box.append(label, h('div', { class: 'jd-bar' }, bar));
      const tick = () => { if (!running) return; label.textContent = `正在考第 ${running.done.toLocaleString('en-US')}／${MORE.toLocaleString('en-US')} 組……`; bar.style.width = `${(running.done / MORE) * 100}%`; };
      running.tick = tick;
      tick();
      return box;
    }
    if (m) {
      label.append(h('strong', {}, `又考了 ${m.total.toLocaleString('en-US')} 組，${m.wrong ? `抓到 ${m.wrong} 次不一樣` : '七份還是全部過關'}。`),
        m.wrong ? '' : id === 'few' ? '題目多了十倍，可是每一題都長得差不多。上面的答案，再選一次。' : '題目再多，只要都長得差不多，就還是抓不到。');
      box.append(label);
    }
    box.append(h('button', { type: 'button', class: `ac-btn${m ? '' : ' ac-btn--primary'}`, 'data-more': '', onclick: runMore }, m ? '再考一次' : `在你的瀏覽器裡，再考 ${MORE.toLocaleString('en-US')} 組`));
    return box;
  }

  // 在瀏覽器裡真的執行 8 支程式；每次最多占用約 12 毫秒，畫面不會卡住
  function runMore() {
    const [orig, ...rest] = VERSIONS;
    running = { done: 0, wrong: 0 };
    renderEnd();
    end.querySelector('.jd-more').scrollIntoView({ block: 'nearest' });
    const step = () => {
      if (!running) return;
      const t0 = performance.now();
      while (running.done < MORE && performance.now() - t0 < 12) {
        const { menu, orders } = makeSet(BASE + 1 + running.done); // 接在原本的 1–300 號後面
        const want = JSON.stringify(orig.buildReport(menu, orders));
        for (const v of rest) if (JSON.stringify(v.buildReport(menu, orders)) !== want) running.wrong++;
        running.done++;
      }
      if (running.done < MORE) { running.tick?.(); timer = setTimeout(step, 0); return; }
      st().more = { total: MORE, wrong: running.wrong };
      stop();
      store.save();
      renderEnd();
    };
    timer = setTimeout(step, 30);
  }

  render();
  return stop;
}
