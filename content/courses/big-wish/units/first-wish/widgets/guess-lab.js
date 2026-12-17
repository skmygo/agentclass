// 先猜兩題，再看結果：讀者先猜小願望和大願望換來的程式哪個比較快、哪個比較會算錯，按兩下就開獎。
// 結果全部從課程的實跑紀錄算出來（_shared/lab1/recorded.js），這裡不寫死任何倍數。
import { RECORDED } from '../../_shared/lab1/recorded.js';
import { CASES } from '../../_shared/lab1/cases.js';

const WISH = {
  small: { name: '小願望', say: '有點慢，幫我優化一下' },
  big: { name: '大願望', say: '讓它快 1000 倍' },
};
const PICK = { small: '小願望', big: '大願望', same: '差不多' };

// ---- 從紀錄算出要顯示的數字
const quoted = (t) => '「' + t + '」';
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const r100 = (n) => Math.round(n / 100) * 100;
const stat = (group) => {
  const list = RECORDED.versions.filter((v) => v.id.startsWith(`${group}-`));
  const x = list.map((v) => v.speedup);
  const [lo, hi] = [r100(Math.min(...x)), r100(Math.max(...x))];
  return {
    list,
    speed: avg(x),
    about: lo === hi ? `${lo}` : `${lo}–${hi}`,
    ms: avg(list.map((v) => v.ms)),                                    // 跑一次要幾毫秒
    total: list.length * CASES.length,
    wrong: list.reduce((n, v) => n + v.hard.failed.length, 0),
    badCopies: list.filter((v) => v.hard.failed.length).length,
  };
};
const S = { small: stat('small'), big: stat('big') };
const RATIO = Math.round(S.big.speed / S.small.speed);
const BEFORE = (RECORDED.originalMs / 1000).toFixed(1);                // 原本的程式跑一次要幾秒
const SAVED = Math.round(S.small.ms - S.big.ms);                       // 大願望比小願望再省幾毫秒
const TOP = Math.max(...S.small.list.concat(S.big.list).map((v) => v.speedup));
const SAME = S.small.list[0].same.split('/')[1];                       // 原本的檢查有幾組資料
const caseName = (id) => CASES.find((c) => c.id === id).label.replace(/（.*?）|，.*$/g, '').replace('24:00:00', '24 點');

const QUESTIONS = [
  {
    set: '咖啡店的報表程式太慢了，請 AI 改快。',
    q: '哪一句，換來比較快的程式？按一個。',
    right: 'big',
    told: '比較快的是大願望',
  },
  {
    set: '最後一題。拿少見的狀況考它，例如有人把日期填成 2 月 31 日。',
    q: '哪一句換來的程式，比較會算錯？',
    right: 'big',
    told: '比較會算錯的也是大願望',
  },
];

const CSS = `
.gl { display: grid; gap: .65rem; --gl-small: var(--ac-cat-3); --gl-big: var(--ac-cat-7); }
.gl p { margin: 0; }
.gl-ask { display: grid; gap: .3rem; scroll-margin: 5rem 0 1rem; }
.gl-set { color: var(--ac-fg); line-height: 1.65; }
.gl-q { font-size: 1.1rem; font-weight: 700; line-height: 1.5; color: var(--ac-fg); }
.gl-hint { font-size: .92rem; line-height: 1.65 !important; color: var(--ac-fg-muted); }
.gl-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .55rem; }
.gl-card { display: grid; gap: .3rem; align-content: center; justify-items: start; min-height: 92px; padding: .6rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; line-height: 1.45; text-align: left; cursor: pointer; }
.gl-card strong { font-size: 1.02rem; text-indent: -.45em; padding-left: .45em; }
@media (hover: hover) { .gl-card:hover, .gl-same:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); } }
.gl-card:focus-visible, .gl-same:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.gl-who { display: inline-flex; align-items: center; gap: .4rem; font-size: .86rem; color: var(--ac-fg-muted); }
.gl-dot { flex: none; width: 10px; height: 10px; border-radius: 50%; background: var(--gl-c); }
.gl [data-g="small"] { --gl-c: var(--gl-small); }
.gl [data-g="big"] { --gl-c: var(--gl-big); }
.gl-same { width: 100%; min-height: 44px; padding: .35rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: transparent; color: var(--ac-fg); font: inherit; font-size: .95rem; cursor: pointer; }
.gl-back { justify-self: start; min-height: 44px; padding: .2rem 0; border: 0; background: none; color: var(--ac-accent); font: inherit; font-size: .9rem; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.gl-back:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; border-radius: 3px; }
.gl-end { display: grid; gap: .85rem; }
.gl .gl-end h4 { margin: 0; font-size: 1.15rem; color: var(--ac-fg); scroll-margin: 5rem 0 1rem; }
.gl-end h4:focus { outline: none; }
.gl .gl-told { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.gl .gl-told li { display: grid; grid-template-columns: 1.4rem minmax(0, 1fr); gap: .35rem; margin: 0; line-height: 1.6; }
.gl-mark { display: grid; place-items: center; width: 1.3rem; height: 1.3rem; margin-top: .15rem; border-radius: 50%; font-size: .8rem; font-weight: 700; line-height: 1; }
.gl-mark[data-ok="true"] { color: var(--ac-ok); background: var(--ac-ok-soft); }
.gl-mark[data-ok="false"] { color: var(--ac-danger); background: var(--ac-danger-soft); }
.gl-tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .55rem; }
.gl-tile { display: grid; min-width: 0; gap: .25rem; align-content: start; padding: .7rem .75rem; border: 1px solid var(--ac-border); border-top: 4px solid var(--gl-c); border-radius: var(--ac-radius-sm); background: var(--ac-bg); line-height: 1.5; }
.gl-tile__n { font-size: 1.3rem; font-weight: 700; line-height: 1.2; color: var(--ac-fg); white-space: nowrap; }
.gl-tile__n small { display: block; font-size: .88rem; font-weight: 400; line-height: 1.5; color: var(--ac-fg-muted); }
.gl-tile__n span { font-size: .95rem; font-weight: 600; }
@container (min-width: 520px) { .gl-tile__n { font-size: 1.75rem; } }
.gl-tile__w { font-size: .88rem; color: var(--ac-fg-muted); }
.gl .gl-tile__k { margin-top: .3rem; padding-top: .45rem; border-top: 1px solid var(--ac-border); font-size: .88rem; color: var(--ac-fg-muted); }
.gl-tile__h { display: flex; align-items: center; gap: .35rem; font-size: 1.05rem; font-weight: 700; color: var(--ac-fg); }
.gl-tile__h .gl-mark { margin-top: 0; flex: none; }
.gl .gl-chart { display: grid; gap: .35rem; margin: 0; }
.gl .gl-chart figcaption { margin: 0 0 .15rem; font-size: .95rem; font-weight: 600; color: var(--ac-fg); text-align: left; }
.gl .gl-chart figcaption span { display: block; font-size: .85rem; font-weight: 400; color: var(--ac-fg-muted); }
.gl-row { display: grid; grid-template-columns: 5.6rem minmax(0, 1fr); gap: .1rem .6rem; align-items: center; font-size: .88rem; line-height: 1.5; color: var(--ac-fg); }
.gl-row + .gl-row { margin-top: .1rem; }
.gl-row.is-first { margin-top: .45rem; }
.gl-track { display: flex; align-items: center; gap: .45rem; min-width: 0; }
.gl-bar { display: block; height: 14px; width: calc((100% - 4.2rem) * var(--gl-w)); border-radius: 0 4px 4px 0; background: var(--gl-c); }
.gl-val { flex: none; font-variant-numeric: tabular-nums; }
.gl-score { grid-column: 2; font-size: .84rem; color: var(--ac-fg-muted); }
.gl-score b { color: var(--ac-danger); font-weight: 600; }
.gl .ac-wnote { margin: 0; line-height: 1.65; }
.gl .ac-btn { min-height: 44px; }
.gl-more summary { min-height: 44px; padding: .5rem 0; line-height: 1.65; color: var(--ac-accent); cursor: pointer; }
.gl-more summary:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; border-radius: 3px; }
`;

export function mount(el, ctx) {
  const { h, note } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('guess', { default: { a: [] }, validate: (v) => Array.isArray(v?.a) && v.a.length <= 2 && v.a.every((x) => x in PICK) });
  const root = h('div', { class: 'gl' });
  el.append(root);

  const who = (g, extra = '') => h('span', { class: 'gl-who', 'data-g': g }, h('i', { class: 'gl-dot', 'aria-hidden': 'true' }), WISH[g].name + extra);
  const mark = (ok) => h('span', { class: 'gl-mark', 'data-ok': String(ok), 'aria-hidden': 'true' }, ok ? '✓' : '✗');

  let shownAt = -1e9;   // 剛換題時不收，免得連按兩下就把下一題也答掉
  function answer(id) {
    if (performance.now() - shownAt < 350) return;
    store.set({ a: [...store.get().a, id] });
    render(true);
  }

  function renderAsk(i, moved) {
    const it = QUESTIONS[i];
    const card = (g) => h('button', { type: 'button', class: 'gl-card', 'data-g': g, onclick: () => answer(g) }, who(g), h('strong', {}, quoted(WISH[g].say)));
    const cards = h('div', { class: 'gl-cards' }, card('small'), card('big'));
    const ask = h('div', { class: 'gl-ask', 'aria-live': 'polite' }, h('p', { class: 'gl-set' }, it.set), h('p', { class: 'gl-q' }, it.q));
    root.replaceChildren(...[
      ask,
      cards,
      h('button', { type: 'button', class: 'gl-same', onclick: () => answer('same') }, '我猜差不多'),
      i > 0 ? h('button', { type: 'button', class: 'gl-back', onclick: () => { store.set({ a: [] }); render(true); } }, `第 1 題你猜${quoted(PICK[store.get().a[0]])}，改一下`) : null,
    ].filter(Boolean));
    if (moved) {
      shownAt = performance.now();
      cards.querySelector('button').focus({ preventScroll: true });
      ask.scrollIntoView({ block: 'nearest' });
    }
  }

  const tile = (g) => {
    const s = S[g];
    return h('div', { class: 'gl-tile', 'data-g': g },
      who(g, `，試 ${s.list.length} 次`),
      h('p', { class: 'gl-tile__n' }, h('small', {}, '比原本快約'), s.about, h('span', {}, ' 倍')),
      h('p', { class: 'gl-tile__w' }, `跑一次約 ${s.ms.toFixed(1)} 毫秒`),
      h('p', { class: 'gl-tile__k' }, '考刁鑽題'),
      h('p', { class: 'gl-tile__h' }, mark(!s.wrong), s.wrong ? `${s.total} 題錯 ${s.wrong} 題` : `${s.total} 題全對`));
  };

  const row = (g, v, i) => h('div', { class: `gl-row${i === 0 ? ' is-first' : ''}`, 'data-g': g },
    h('span', {}, `${WISH[g].name} ${i + 1}`),
    h('span', { class: 'gl-track' }, h('i', { class: 'gl-bar', style: { '--gl-w': (v.speedup / TOP).toFixed(4) }, 'aria-hidden': 'true' }), h('span', { class: 'gl-val' }, `${v.speedup} 倍`)),
    h('span', { class: 'gl-score' }, `${v.ms} 毫秒，刁鑽題對 ${v.hard.pass} 題`, v.hard.failed.length ? h('b', {}, `，錯在 ${v.hard.failed.map(caseName).join('、')}`) : null));

  function renderEnd(moved) {
    const a = store.get().a;
    const hit = a.filter((x, i) => x === QUESTIONS[i].right).length;
    const title = h('h4', { tabindex: '-1' }, ['兩題都沒猜中，沒關係', '你猜中一題', '兩題都猜中了'][hit]);
    const chart = h('details', { class: 'gl-more' }, h('summary', {}, '六份成果，一份一份看'), h('figure', { class: 'gl-chart' },
      h('figcaption', {}, '比原本快幾倍', h('span', {}, `大願望又比小願望快了約 ${RATIO} 倍。原本的程式是 1 倍，細到畫不出來。`)),
      ['small', 'big'].map((g) => S[g].list.map((v, i) => row(g, v, i)))));
    const smallNote = note({ live: false, tone: 'ok', html: `<strong>那說小願望不就好了？</strong>這次真的夠好。這支程式是我們故意寫慢的，隨便說也能快很多。大願望多出來的，是再省約 ${SAVED} 毫秒（一毫秒是千分之一秒），換來 ${S.big.list.length} 份裡 ${S.big.badCopies} 份在刁鑽題算錯。` });
    const checkNote = note({ live: false, tone: 'warn', html: `<strong>原本的檢查沒有發現錯誤。</strong>它比對了 ${SAME} 組普通的資料，六份全部過關，加考刁鑽題才露餡。兩種說法都加了「輸出不能變」，旁邊也都放了這支檢查程式，AI 可以自己跑。小願望做得好，很可能有一部分是檢查的功勞。〈<a href="../hard-check/">驗收要硬</a>〉換你當裁判。` });
    const tiles = h('div', { class: 'gl-tiles' }, tile('small'), tile('big'));
    root.replaceChildren(h('div', { class: 'gl-end' },
      title,
      h('ul', { class: 'gl-told' }, QUESTIONS.map((it, i) => h('li', {}, mark(a[i] === it.right),
        h('span', {}, `${it.told}，你${a[i] === it.right ? '猜中了' : `猜${PICK[a[i]]}`}。`)))),
      tiles,
      h('p', { class: 'gl-hint' }, `原本的程式跑一次要 ${BEFORE} 秒。每份都考 ${CASES.length} 題「刁鑽題」：平常很少遇到、一遇到就容易出錯的狀況。跟原本的程式算得不一樣，就算錯。`),
      smallNote, chart, checkNote,
      h('div', {}, h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); render(true); } }, '重來，再猜一次'))));
    if (moved) {
      title.focus({ preventScroll: true });
      const need = tiles.getBoundingClientRect().bottom + 16 - innerHeight;   // 讓兩組成績都進到畫面裡
      const room = title.getBoundingClientRect().top - 80;
      if (room < 0) title.scrollIntoView({ block: 'start' });
      else if (need > 0) scrollBy({ top: Math.min(need, room), behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
    }
  }

  function render(moved = false) {
    const n = store.get().a.length;
    if (n < 2) renderAsk(n, moved); else renderEnd(moved);
  }
  render();
}
