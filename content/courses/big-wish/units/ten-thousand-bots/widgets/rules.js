// 19 條規則，哪幾條是假的：AI 替結帳程式列了 19 條沒寫明的規則，這裡挑 6 條讓讀者先判斷「守得住／守不住」。
// 守不住的，反例由瀏覽器當場執行（_shared/lab2/rules19.js 的 run），原本的程式和修好的程式各跑一次。
// 判斷完就把 19 條全部翻開，點任何一條都能看。
import { buggy, fixed } from '../../_shared/lab2/shop.js';
import { RULES19 } from '../../_shared/lab2/rules19.js';

// 題目照這個順序出；機器人弄壞過的 4 條（R6、R9、R13、R14）不再考一次
const PICKS = ['R12', 'R5', 'R15', 'R10', 'R16', 'R18'];
const BY_BOTS = ['R6', 'R9', 'R13', 'R14'];
const RULE = Object.fromEntries(RULES19.map((r) => [r.id, r]));

// 守得住的 10 條，為什麼守得住（對照 shop.js 的 buggy 寫的）
const WHY = {
  R1: '小計只做乘法和加法，價格和數量都是 0 或正整數，加不出負數，也加不出小數。',
  R2: '加法先加哪一個都一樣。',
  R3: '程式只讀折價券上寫的數字，沒有去改它。',
  R4: '兩種折價券都只會往下扣，不會往上加。',
  R5: '打折打出小數的時候，程式會四捨五入成整數。',
  R7: '兩張帳單用同一張券，扣的方式一樣，原本比較貴的不會跑到後面去。',
  R8: '0% 什麼都沒扣，100% 全部扣光，算出來剛剛好。',
  R10: '程式叫每個人付一樣多的整數，份數也對。不過這條沒有說「加起來要對」，所以帳還是會差幾元。一條規則守住了，不代表別條也守得住。',
  R16: '每退一次就記一筆，帳記得很清楚。只是退錯的金額，它也照樣記下去。',
  R17: '沒有券就照小計收；有券只會往下扣。',
};

const CSS = `
.rl { display: grid; gap: .75rem; }
.rl p { margin: 0; }
.rl .ac-btn { min-height: 44px; }
.rl-top { display: flex; align-items: center; justify-content: space-between; gap: .6rem; font-size: .9rem; color: var(--ac-fg-muted); }
.rl-dots { display: flex; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.rl-dots li { display: grid; place-items: center; width: 22px; height: 22px; margin: 0; border: 1px solid var(--ac-border-strong); border-radius: 50%; color: var(--ac-fg-muted); }
.rl-dots li svg { width: 13px; height: 13px; stroke-width: 2.6; }
.rl-dots li.is-cur { border: 2px solid var(--ac-accent); }
.rl-dots li.is-yes { background: var(--ac-ok-soft); border-color: var(--ac-ok); color: var(--ac-ok); }
.rl-dots li.is-no { background: var(--ac-danger-soft); border-color: var(--ac-danger); color: var(--ac-danger); }
.rl-card { padding: .85rem 1rem; border: 1px solid var(--ac-border-strong); border-left: 5px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.rl-card small { display: block; font-size: .84rem; color: var(--ac-fg-muted); }
.rl-card strong { font-size: 1.12rem; line-height: 1.6; }
.rl-q { font-weight: 600; }
.rl-btns { display: grid; grid-template-columns: 1fr 1fr; gap: .6rem; }
.rl-btns .ac-btn { min-height: 52px; font-size: 1.05rem; font-weight: 700; }
.rl-ans { display: grid; gap: .6rem; }
.rl .ac-wnote { margin: 0; }
.rl-ce { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); overflow: hidden; line-height: 1.6; }
.rl-ce > p { padding: .55rem .8rem; background: var(--ac-surface); }
.rl-ce dl { display: grid; gap: 0; margin: 0; }
.rl-ce dl > div { display: grid; grid-template-columns: 7.2em minmax(0, 1fr); gap: .5rem; padding: .5rem .8rem; border-top: 1px solid var(--ac-border); }
.rl-ce dt { display: flex; align-items: center; gap: .3rem; height: 1.6em; font-size: .9rem; color: var(--ac-fg-muted); }
.rl-ce dd { margin: 0; }
.rl-ce dt svg { flex: none; width: 15px; height: 15px; stroke-width: 2.4; }
.rl-ce .is-bad dt svg { color: var(--ac-danger); } .rl-ce .is-ok dt svg { color: var(--ac-ok); }
.rl-ce .is-bad dd { font-weight: 700; }
@container (max-width: 420px) { .rl-ce dl > div { grid-template-columns: minmax(0, 1fr); gap: 0; } }
.rl-end h4 { margin: 0 0 .3rem; font-size: 1.1rem; color: var(--ac-fg); }
.rl-end h4:focus { outline: none; }
.rl-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(40px, 1fr)); gap: .35rem; margin: .7rem 0; padding: 0; list-style: none; }
.rl-grid li { margin: 0; }
.rl-tile { display: grid; place-items: center; width: 100%; min-height: 46px; padding: .15rem; border: 1px solid var(--c); border-radius: var(--ac-radius-sm); background: var(--s); color: var(--c); font: inherit; font-size: .92rem; font-weight: 700; line-height: 1.1; cursor: pointer; }
.rl-tile.is-no { --c: var(--ac-danger); --s: var(--ac-danger-soft); }
.rl-tile.is-yes { --c: var(--ac-ok); --s: var(--ac-ok-soft); }
.rl-tile svg { width: 14px; height: 14px; stroke-width: 2.6; }
.rl-tile[aria-pressed="true"] { outline: 2px solid var(--ac-fg); outline-offset: 1px; }
.rl-tile:focus-visible { outline: 3px solid var(--ac-accent); outline-offset: 1px; }
.rl-view { display: grid; gap: .6rem; }
.rl-foot { display: flex; justify-content: flex-end; }
`;

export function mount(el, ctx) {
  const { h, icons, note } = ctx.lib;
  ctx.css(CSS);
  // ans：{ R12: true } 表示讀者說它守得住；at：正在看第幾題；view：全部翻開後正在看哪一條
  const store = ctx.persist('rules', {
    default: { ans: {}, at: 0, view: 'R11' },
    validate: (v) => v && typeof v.ans === 'object' && v.at >= 0 && v.at <= PICKS.length && v.view in RULE,
  });
  const root = h('div', { class: 'rl' });
  el.append(root);

  const right = (id) => store.get().ans[id] === RULE[id].holds;
  const comma = (t) => t.replace(/\d{4,}/g, (n) => Number(n).toLocaleString('en-US'));
  const mark = (good) => h('span', { html: good ? icons.check : icons.x, 'aria-hidden': 'true' });

  function detail(r, { bots = false } = {}) {
    if (r.holds) return [h('p', {}, `AI 用兩萬筆隨機資料去試，找不到反例。${WHY[r.id]}`)];
    const row = (name, shop) => {
      const { broken, result } = r.counterexample.run(shop);
      return h('div', { class: broken ? 'is-bad' : 'is-ok' }, h('dt', {}, mark(!broken), name), h('dd', {}, `${comma(result)}。`));
    };
    return [h('div', { class: 'rl-ce' }, h('p', {}, h('strong', {}, '反例：'), comma(r.counterexample.text)),
      h('dl', {}, row('原本的程式', buggy), row('修好的程式', fixed))),
    bots ? h('p', {}, '這一條，上面的機器人也弄壞過。') : null];
  }

  function render(focus) {
    const s = store.get();
    if (s.at >= PICKS.length) { renderEnd(focus); return; }
    const id = PICKS[s.at];
    const r = RULE[id];
    const said = id in s.ans;
    const dots = h('ol', { class: 'rl-dots', 'aria-label': `判斷了 ${Object.keys(s.ans).length} 條，一共 ${PICKS.length} 條` }, PICKS.map((p, i) => {
      const seen = p in s.ans;
      return h('li', { class: `${i === s.at ? 'is-cur ' : ''}${seen ? (right(p) ? 'is-yes' : 'is-no') : ''}`, html: seen ? (right(p) ? icons.check : icons.x) : '' });
    }));
    const card = h('div', { class: 'rl-card' }, h('small', {}, 'AI 說，大家都以為一定是這樣：'), h('strong', {}, r.text));
    const say = (v) => { s.ans[id] = v; store.save(); render('next'); };
    const buttons = h('div', { class: 'rl-btns' },
      h('button', { type: 'button', class: 'ac-btn', onclick: () => say(true) }, '守得住'),
      h('button', { type: 'button', class: 'ac-btn', onclick: () => say(false) }, '守不住'));
    const msg = note({ tone: 'info' });
    const next = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => { s.at += 1; store.save(); render('first'); } }, s.at === PICKS.length - 1 ? '把 19 條全部翻開' : '下一條');
    root.replaceChildren(
      h('div', { class: 'rl-top' }, h('span', {}, `第 ${s.at + 1}／${PICKS.length} 條`), dots), card,
      ...(said ? [h('div', { class: 'rl-ans' }, msg, ...detail(r).filter(Boolean), h('div', {}, next))]
        : [h('p', { class: 'rl-q' }, '原本那支結帳程式，守得住這條規則嗎？'), buttons]));
    if (said) msg.say(`<strong>${right(id) ? '你說對了' : '猜錯了'}，這條${r.holds ? '守得住' : '守不住'}。</strong>`, right(id) ? 'ok' : 'bad');
    if (focus === 'next') { next.focus({ preventScroll: true }); reveal(next); }
    if (focus === 'first') { buttons.firstChild.focus({ preventScroll: true }); reveal(buttons); }
  }

  function renderEnd(focus) {
    const s = store.get();
    const ok = PICKS.filter(right).length;
    const title = h('h4', { tabindex: '-1' }, `你判斷對 ${ok}／${PICKS.length} 條`);
    const bad = RULES19.filter((r) => !r.holds);
    const view = h('div', { class: 'rl-view', 'aria-live': 'polite' });
    const tiles = RULES19.map((r, i) => h('button', { type: 'button', class: `rl-tile ${r.holds ? 'is-yes' : 'is-no'}`,
      'aria-label': `第 ${i + 1} 條，${r.holds ? '守得住' : '守不住'}：${r.text}`, onclick: () => { s.view = r.id; store.save(); show(); view.scrollIntoView({ block: 'nearest' }); } }, String(i + 1), mark(r.holds)));
    const show = () => {
      const r = RULE[s.view];
      tiles.forEach((t, i) => t.setAttribute('aria-pressed', String(RULES19[i].id === s.view)));
      view.replaceChildren(h('div', { class: 'rl-card' }, h('small', {}, `第 ${r.id.slice(1)} 條，${r.holds ? '守得住' : '守不住'}`), h('strong', {}, r.text)),
        ...detail(r, { bots: BY_BOTS.includes(r.id) }).filter(Boolean));
    };
    root.replaceChildren(h('div', { class: 'rl-end' }, title,
      h('p', {}, `AI 列的 19 條全部在這裡，其中 ${bad.length} 條守不住。有 ${BY_BOTS.length} 條，上面的機器人也弄壞過；另外 ${bad.length - BY_BOTS.length} 條，機器人根本沒有盯著看。按一個號碼，看看是哪一條。`),
      h('ul', { class: 'rl-grid', 'aria-label': '19 條規則' }, tiles.map((t) => h('li', {}, t))), view),
    h('div', { class: 'rl-foot' }, h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); render('first'); } }, '重新判斷一次')));
    show();
    if (focus) { title.focus({ preventScroll: true }); reveal(title); }
  }

  // 剛換的內容不在畫面裡時，把這個互動的上緣捲到頁首下面
  function reveal(bottom) {
    const top = root.getBoundingClientRect().top;
    if (top < 60 || bottom.getBoundingClientRect().bottom > window.innerHeight) window.scrollBy({ top: top - 76, behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  render();
}
