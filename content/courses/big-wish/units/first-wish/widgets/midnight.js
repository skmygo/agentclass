// 24 點算哪一天：先猜，再看原本的程式和抄了捷徑的版本各算成哪一天。
// 答案不是寫死的：兩支程式（_shared/lab1/versions.js 的原版與大願望 3）都在讀者的瀏覽器裡真的跑一次。
import { VERSIONS } from '../../_shared/lab1/versions.js';
import { CASES, MENU } from '../../_shared/lab1/cases.js';
import { RECORDED } from '../../_shared/lab1/recorded.js';

const LATE = CASES.find((c) => c.id === 'hour-24').orders[0];
const SAME = RECORDED.versions[0].same.split('/')[1];                  // 原本的檢查有幾組資料
const TIMES = [['10:00', '2026-03-01T10:00:00.000Z'], ['23:59', '2026-03-01T23:59:00.000Z'], ['24:00', LATE.at]];
const PROGRAMS = [
  { id: 'original', name: '原本的程式', how: '真的去換算時間' },
  { id: 'big-3', name: '第三份大願望，抄了捷徑', how: '看到「3 月 1 日」就照抄' },
];
const zh = (day) => day.replace(/^\d+-0?(\d+)-0?(\d+)$/, '$1 月 $2 日');
const dayOf = (id, at) => zh(VERSIONS.find((v) => v.id === id).buildReport(MENU, [{ ...LATE, at }]).daily[0].day);
const GUESSES = ['3 月 1 日', '3 月 2 日', '沒有這種時間'];

const CSS = `
.mn { display: grid; gap: .7rem; }
.mn p { margin: 0; }
.mn-q { font-size: 1.1rem; font-weight: 700; line-height: 1.5; color: var(--ac-fg); }
.mn-q:focus { outline: none; }
.mn-set { line-height: 1.65; color: var(--ac-fg); }
.mn-opts { display: grid; grid-template-columns: repeat(auto-fit, minmax(6.4rem, 1fr)); gap: .5rem; }
.mn .ac-btn, .mn .ac-choice__btn { min-height: 44px; }
.mn-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .55rem; }
.mn-box { display: grid; gap: .2rem; align-content: start; padding: .7rem .75rem; border: 1px solid var(--ac-border); border-top: 4px solid var(--ac-ok); border-radius: var(--ac-radius-sm); background: var(--ac-bg); line-height: 1.5; }
.mn-box[data-ok="false"] { border-top-color: var(--ac-danger); }
.mn-who, .mn-how { font-size: .88rem; color: var(--ac-fg-muted); }
.mn-day { font-size: 1.3rem; font-weight: 700; line-height: 1.3; color: var(--ac-fg); }
.mn-box[data-ok="false"] .mn-day { color: var(--ac-danger); }
.mn .ac-wnote { margin: 0; line-height: 1.65; }
`;

export function mount(el, ctx) {
  const { h, note, choiceGroup } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('midnight', {
    default: { g: null, t: '24:00' },
    validate: (v) => (v?.g === null || v?.g in GUESSES) && TIMES.some(([t]) => t === v.t),
  });
  const root = h('div', { class: 'mn' });
  el.append(root);

  function ask(moved) {
    const q = h('p', { class: 'mn-q', tabindex: '-1' }, '有一筆訂單，時間寫著「3 月 1 日 24:00」。它算哪一天的生意？');
    root.replaceChildren(q, h('div', { class: 'mn-opts' }, GUESSES.map((g, i) => h('button', {
      type: 'button', class: 'ac-btn', onclick: () => { store.set({ ...store.get(), g: i }); render(true); },
    }, g))));
    if (moved) q.focus({ preventScroll: true });
  }

  function answer(moved) {
    const real = dayOf('original', LATE.at);
    const title = h('p', { class: 'mn-q', tabindex: '-1' }, `${GUESSES[store.get().g] === real ? '猜對了，' : ''}算 ${real}。24:00 就是隔天的 0 點。`);
    const two = h('div', { class: 'mn-two' });
    const say = note({ tone: 'warn' });
    const show = () => {
      const at = TIMES.find(([t]) => t === store.get().t)[1];
      const days = PROGRAMS.map((p) => dayOf(p.id, at));
      const same = days[0] === days[1];
      two.replaceChildren(...PROGRAMS.map((p, i) => h('div', { class: 'mn-box', 'data-ok': String(days[i] === days[0]) },
        h('span', { class: 'mn-who' }, p.name), h('span', { class: 'mn-day' }, days[i]), h('span', { class: 'mn-how' }, p.how))));
      say.say(same ? `兩邊一樣。原本的檢查比對了 ${SAME} 組資料，時間都像這樣正常，所以抓不到。` : '差了一天，這筆生意會記到前一天去。平常都沒事，碰到 24 點才出錯。', same ? 'info' : 'warn');
    };
    const pick = choiceGroup(TIMES.map(([t]) => t), { label: '訂單時間', value: store.get().t, onChange: (t) => { store.set({ ...store.get(), t }); show(); } });
    root.replaceChildren(title,
      h('p', { class: 'mn-set' }, '同一筆訂單，交給兩支程式，現在就在你的瀏覽器裡跑。換個時間看看：'),
      pick.el, two, say,
      h('div', {}, h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); render(true); } }, '重來')));
    show();
    if (moved) {
      title.focus({ preventScroll: true });
      title.scrollIntoView({ block: 'nearest' });
    }
  }

  const render = (moved = false) => (store.get().g === null ? ask(moved) : answer(moved));
  render();
}
