// 這是為了什麼？一句交代往上問，一按多一層；讀者自己決定停在哪一層。
// 停太早（還是動作）、問過頭（AI 幫不上忙）都會說為什麼。停對了，就看到目標和改寫後的願望。
// layers 由近到遠：stop 是停在這一層時的說明；goal 是真正的目標（每題一層）；最後一層一定是問過頭的 far。
const CASES = [
  {
    id: 'report', label: '寄報告', say: '幫我寫一封信，把期末報告寄給教授。', stop: '寄信是動作。信寄出去了，事情就成了嗎？',
    layers: [
      { t: '教授收到我的信。', stop: '信收到了，附件卻打不開呢？那還不算交成。' },
      { t: '週五期限前，教授打得開我的報告。', goal: true },
      { t: '我順利畢業。', far: '一封信沒辦法讓你畢業，AI 不知道要從哪裡幫起。' },
    ],
    wish: '我的目標是：週五中午以前，教授打得開我的期末報告。\n幫我寫信，再列出寄出前要檢查什麼、寄出後怎麼確認他打得開。',
    diff: '本來信寄出去就結束了。現在附件、期限、對方打不打得開，都要管。',
  },
  {
    id: 'notes', label: '整理講義', say: '把這 20 頁講義整理成摘要。', stop: '整理是動作。摘要做好了，然後呢？',
    layers: [
      { t: '複習的時候，不用重看 20 頁。', stop: '看得比較少，考試就會寫了嗎？不一定。' },
      { t: '週四考這三章，我答得出來。', goal: true },
      { t: '我變成很有學問的人。', far: 'AI 拿到這一句，不知道今天要先做什麼。' },
    ],
    wish: '我的目標是：週四考這三章，我答得出來。\n先用這份講義出 10 題考我。我答錯的地方，再整理成重點給我看。',
    diff: '本來你會拿到一份摘要。現在它會先考你，你才知道自己哪裡不會。',
  },
  {
    id: 'closed', label: '公休公告', say: '幫我寫一張明天公休的公告。', stop: '寫公告是動作。貼出去了，事情就成了嗎？',
    layers: [
      { t: '明天沒有客人白跑一趟。', goal: true },
      { t: '店裡生意越來越好。', far: '一張公告做不到，AI 也不知道要從哪裡幫起。' },
    ],
    wish: '我的目標是：明天公休，沒有客人白跑一趟。\n幫我寫公告，再幫我想：哪些人看不到公告？要怎麼通知他們？',
    diff: '本來只有一張公告。現在會想到已經訂位的人，他們不會先來門口看。',
  },
];

const CSS = `
.wy { display: grid; grid-template-columns: minmax(0, 1fr); gap: .75rem; overflow-anchor: none; }
.wy p { margin: 0; }
.wy .ac-btn, .wy .ac-choice__btn { min-height: 44px; }
.wy-list { display: grid; gap: 0; margin: 0; padding: 0; list-style: none; }
.wy-list li { margin: 0; }
.wy-link { display: flex; align-items: center; gap: .4rem; height: 1.9rem; padding-left: 1.1rem; font-size: .84rem; color: var(--ac-fg-muted); }
.wy-link::before { content: ""; width: 2px; height: 100%; background: var(--ac-border-strong); }
.wy-c { display: flex; align-items: center; gap: .6rem; min-height: 46px; padding: .5rem .8rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); line-height: 1.55; }
.wy-c > span:first-child { flex: 1; min-width: 0; }
.wy-c.is-first { border-style: dashed; }
.wy-c.is-goal { border: 2px solid var(--ac-cat-2); font-weight: 700; }
.wy-c.is-far { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.wy-c.is-in { animation: wy-in .25s var(--ac-ease); }
@keyframes wy-in { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .wy-c { animation: none !important; } }
.wy-tag { flex: none; padding: .15rem .5rem; border: 1px solid currentColor; border-radius: 999px; font-size: .78rem; font-weight: 600; line-height: 1.3; color: var(--ac-cat-3); }
.wy-c.is-goal .wy-tag { color: var(--ac-cat-2); }
.wy-btns, .wy-end { scroll-margin-bottom: 76px; }
.wy-btns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem; }
.wy .wy-btns .ac-btn { min-height: 48px; font-size: 1rem; white-space: normal; }
.wy-btns .is-wide { grid-column: 1 / -1; }
.wy .ac-wnote { margin: 0; }
.wy-end { display: grid; grid-template-columns: minmax(0, 1fr); gap: .55rem; justify-items: start; }
.wy-end h4 { margin: 0; font-size: 1.05rem; color: var(--ac-fg); }
.wy-end h4:focus { outline: none; }
.wy-wish { width: 100%; padding: .65rem .8rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; }
.wy-acts { display: flex; flex-wrap: wrap; gap: .5rem; }
`;

export function mount(el, ctx) {
  const { h, choiceGroup, note } = ctx.lib;
  ctx.css(CSS);
  const goalAt = (c) => c.layers.findIndex((l) => l.goal) + 1;      // 第幾層是目標（第 0 層是原本那句）
  // s[題目] = { n: 打開了幾層, done: 停對了沒 }
  const store = ctx.persist('why', {
    default: { cur: CASES[0].id, s: {} },
    validate: (v) => CASES.some((c) => c.id === v?.cur) && Object.entries(v.s).every(([k, x]) => { const c = CASES.find((y) => y.id === k); return c && x.n >= 0 && x.n <= c.layers.length && (!x.done || x.n === goalAt(c)); }),
  });
  const cas = () => CASES.find((c) => c.id === store.get().cur);
  const prog = (id = store.get().cur) => (store.get().s[id] ??= { n: 0, done: false });

  const items = () => CASES.map((c) => ({ id: c.id, label: c.label, badge: prog(c.id).done ? '完成' : null }));
  const pick = choiceGroup(items(), { label: '選一件事', value: store.get().cur, onChange: (id) => { store.get().cur = id; store.save(); render(); } });
  const list = h('ol', { class: 'wy-list', 'aria-live': 'polite' });
  const fb = note({ tone: 'info' });
  const ask = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => { prog().n += 1; store.save(); render('in'); } }, '這是為了什麼？');
  const stop = h('button', { type: 'button', class: 'ac-btn', onclick: halt }, '停，這就是目標');
  const back = h('button', { type: 'button', class: 'ac-btn ac-btn--primary is-wide', onclick: () => { prog().n -= 1; store.save(); render(); stop.focus({ preventScroll: true }); } }, '退回上一層');
  const btns = h('div', { class: 'wy-btns' }, ask, stop, back);
  const end = h('div', { class: 'wy-end' });
  el.append(h('div', { class: 'wy' }, pick.el, list, fb, btns, end));

  function halt() {
    const c = cas();
    const p = prog();
    if (p.n !== goalAt(c)) {
      fb.say(`<strong>還沒到。</strong>${p.n ? c.layers[p.n - 1].stop : c.stop}再問一次。`, 'warn');
      ask.focus({ preventScroll: true });
      return;
    }
    p.done = true;
    store.save();
    pick.setItems(items());
    render();
    const t = end.querySelector('h4');
    t.focus({ preventScroll: true });
    end.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  function render(why) {
    const c = cas();
    const { n, done } = prog();
    const open = c.layers.slice(0, n);
    const far = n > goalAt(c);
    list.replaceChildren(
      h('li', {}, h('div', { class: 'wy-c is-first' }, h('span', {}, `「${c.say}」`), done ? h('span', { class: 'wy-tag' }, '流程') : null)),
      ...open.map((l, i) => h('li', {}, h('div', { class: 'wy-link' }, '為了'),
        h('div', { class: `wy-c${done && l.goal ? ' is-goal' : ''}${l.far ? ' is-far' : ''}${why === 'in' && i === n - 1 ? ' is-in' : ''}` }, h('span', {}, l.t), done && l.goal ? h('span', { class: 'wy-tag' }, '目標') : null))));
    if (far) fb.say(`<strong>問過頭了。</strong>${c.layers[n - 1].far}`, 'bad');
    else if (done) fb.say(null);
    else fb.say(n ? '做到這一句，你就安心了嗎？安心了就停，還沒有就再問。' : '先在心裡回答：這是為了什麼？再按下去看。', 'info');
    btns.hidden = done;
    ask.hidden = stop.hidden = far;
    back.hidden = !far;
    if (why === 'in') { (far ? back : ask).focus({ preventScroll: true }); btns.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' }); }
    pick.set(c.id);
    end.hidden = !done;
    if (!done) return;
    const next = CASES.find((x) => !prog(x.id).done);
    end.replaceChildren(h('h4', { tabindex: '-1' }, '目標變了，願望就跟著改寫'), h('div', { class: 'wy-wish' }, c.wish), h('p', {}, c.diff),
      h('div', { class: 'wy-acts' },
        next ? h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => { store.get().cur = next.id; store.save(); render(); ask.focus({ preventScroll: true }); pick.el.scrollIntoView({ block: 'nearest' }); } }, `再問一件：${next.label}`) : null,
        h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.get().s[c.id] = { n: 0, done: false }; store.save(); pick.setItems(items()); render(); ask.focus({ preventScroll: true }); pick.el.scrollIntoView({ block: 'nearest' }); } }, '這一件重來')));
  }
  render();
}
