// 搬家之後，他會走到哪裡：讀者看「手機記著的」和「通訊錄上寫的」，先猜這個人會走到哪一台伺服器，再看理由。
// 內容放在 <ac-widget> 內嵌的 JSON（ctx.data）：
// {
//   "old": "203.0.113.10", "new": "203.0.113.25",
//   "places": { "old": { "name": "舊伺服器", "sub": "…" }, "new": {…}, "none": {…} },
//   "cases": [{ "id", "who": "誰、在什麼情況下打開網址（行內 Markdown）", "memo": "old|new|null（手機記著的）", "book": "old|new|null（通訊錄上寫的）",
//               "why": "理由", "next": "接下來要做什麼", "wrong": { "new": "選錯時的提示" } }],
//   "done": "全部做完的一句總結"
// }
// 答案由程式算：手機記著就照手機記的走，沒記過才查通訊錄；都沒有就到不了。第二次選錯就揭曉。作答存在讀者的瀏覽器（鍵 move）。

const CSS = `
.mv { display: grid; gap: .75rem; }
.mv-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; font-size: .9rem; color: var(--ac-fg-muted); }
.mv-who { min-height: 3.4rem; margin: 0; padding: .7rem .85rem; border-left: 3px solid var(--ac-accent); background: var(--ac-surface); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.7; }
.mv-src { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem; }
.mv-card { min-width: 0; padding: .55rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); line-height: 1.5; }
.mv-card b { display: block; font-size: .85rem; color: var(--ac-fg-muted); }
.mv-val { display: block; font-size: 1rem; font-weight: 700; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.mv-val small { display: block; font-size: .8rem; font-weight: 400; color: var(--ac-fg-muted); }
.mv-used { display: block; min-height: 1.4em; font-size: .8rem; font-weight: 700; color: var(--ac-fg-muted); }
.mv-card[data-used="yes"] { border: 2px solid var(--ac-accent); background: var(--ac-accent-soft); }
.mv-card[data-used="yes"] .mv-used { color: var(--ac-accent); }
.mv-card[data-used="no"] { border-style: dashed; opacity: .75; }
.mv-q { margin: 0; font-weight: 700; }
.mv-to { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .5rem; }
.mv-b { display: grid; align-content: start; gap: .1rem; min-width: 0; min-height: 88px; padding: .55rem .4rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; line-height: 1.4; text-align: center; cursor: pointer; }
.mv-b strong { font-size: .95rem; }
.mv-b span { font-size: .78rem; color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.mv-b i { min-height: 1.4em; font-style: normal; font-size: .8rem; font-weight: 700; }
@media (hover: hover) { .mv-b:hover:not([aria-disabled="true"]) { border-color: var(--ac-accent); background: var(--ac-accent-soft); } }
.mv-b:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.mv-b[aria-disabled="true"] { cursor: default; }
.mv-b[data-st="here"] { border: 2px solid var(--ac-accent); background: var(--ac-accent-soft); }
.mv-b[data-st="here"] i { color: var(--ac-accent); }
.mv-b[data-st="tried"] { border-style: dashed; color: var(--ac-fg-muted); }
.mv .ac-wnote { margin: 0; }
.mv .ac-wnote p { margin: .35rem 0 0; }
.mv .ac-btn { min-height: 44px; }
.mv-acts { display: flex; flex-wrap: wrap; gap: .5rem; }
`;

/** 走到哪裡：手機記著就用手機的，沒記過才查通訊錄 */
export const destination = (c) => c.memo || c.book || 'none';

export function mount(el, ctx) {
  const { h, inlineMd, note } = ctx.lib;
  const data = ctx.data || {};
  const cases = data.cases || [];
  if (!cases.length) throw new Error('搬家互動沒有資料（內嵌 JSON 的 cases）');
  const n = cases.length;
  const place = (id) => data.places[id];
  ctx.css(CSS);

  const store = ctx.persist('move', {
    default: { cur: 0, ans: {} },
    validate: (v) => Number.isInteger(v?.cur) && v.cur >= 0 && v.cur < n && typeof v.ans === 'object' && v.ans !== null,
  });
  const over = (a) => a?.state === 'ok' || a?.state === 'shown';

  const count = h('span', { 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { store.reset(); render(); } }, '全部重來');
  const who = h('p', { class: 'mv-who', 'aria-live': 'polite' });
  const card = (title) => {
    const val = h('span', { class: 'mv-val' });
    const used = h('span', { class: 'mv-used' });
    return { el: h('div', { class: 'mv-card' }, h('b', {}, title), val, used), val, used };
  };
  const memo = card('這支手機記著的位址');
  const book = card('通訊錄上寫的位址');
  const btns = ['old', 'new', 'none'].map((id) => {
    const tag = h('i');
    const b = h('button', { type: 'button', class: 'mv-b' }, h('strong', {}, place(id).name), h('span', {}, place(id).sub), tag);
    b.addEventListener('click', () => { if (b.getAttribute('aria-disabled') !== 'true') pick(id); });
    return { id, b, tag };
  });
  const fb = note({ tone: 'info' });
  const prev = h('button', { type: 'button', class: 'ac-btn', onclick: () => go(-1) }, '上一題');
  const next = h('button', { type: 'button', class: 'ac-btn', onclick: () => go(1) }, '下一題');
  const end = note({ tone: 'ok' });
  el.append(h('div', { class: 'mv' }, h('div', { class: 'mv-top' }, count, reset), who,
    h('div', { class: 'mv-src' }, memo.el, book.el), h('p', { class: 'mv-q' }, '他會走到哪裡？'),
    h('div', { class: 'mv-to', role: 'group', 'aria-label': '他會走到哪裡？' }, btns.map((x) => x.b)),
    fb, h('div', { class: 'mv-acts' }, prev, next), end));

  function go(d) { const s = store.get(); s.cur = Math.min(n - 1, Math.max(0, s.cur + d)); store.save(); render(); (d > 0 && next.disabled ? prev : d < 0 && prev.disabled ? next : null)?.focus({ preventScroll: true }); }

  function pick(id) {
    const s = store.get();
    const c = cases[s.cur];
    const a = s.ans[c.id] || { tried: [], state: '' };
    if (over(a) || a.tried.includes(id)) return;
    if (id === destination(c)) a.state = 'ok';
    else { a.tried.push(id); a.state = a.tried.length >= 2 ? 'shown' : 'wrong'; }
    s.ans[c.id] = a;
    store.save();
    render();
  }

  const showAddr = (box, id, empty) => box.val.replaceChildren(...(id
    ? [data[id], h('small', {}, `${place(id).name}的位址`)]
    : [empty, h('small', {}, '沒有位址')]));

  function render() {
    const s = store.get();
    const c = cases[s.cur];
    const a = s.ans[c.id];
    const fin = over(a);
    const dest = destination(c);
    who.innerHTML = inlineMd(c.who);
    showAddr(memo, c.memo, '沒記過');
    showAddr(book, c.book, '沒有這個名字');
    memo.el.dataset.used = fin ? (c.memo ? 'yes' : 'no') : '';
    book.el.dataset.used = fin ? (c.memo ? 'no' : 'yes') : '';
    memo.used.textContent = fin ? (c.memo ? '照這個走' : '沒記過，要查') : '';
    book.used.textContent = fin ? (c.memo ? '這次沒有查' : c.book ? '照這個走' : '查不到') : '';
    for (const x of btns) {
      x.b.dataset.st = fin && x.id === dest ? 'here' : a?.tried.includes(x.id) ? 'tried' : '';
      x.tag.textContent = fin && x.id === dest ? '走到這裡' : a?.tried.includes(x.id) ? '不是這裡' : '';
      if (fin) x.b.setAttribute('aria-disabled', 'true'); else x.b.removeAttribute('aria-disabled');
    }
    prev.disabled = s.cur === 0;
    next.disabled = s.cur === n - 1;
    next.classList.toggle('ac-btn--primary', fin && s.cur < n - 1);
    if (!a) fb.say('');
    else if (fin) {
      fb.say(`<strong>${a.state === 'ok' ? '對，' : '答案是：'}${place(dest).name}。</strong>${inlineMd(c.why)}<p>${inlineMd(c.next)}</p>`, a.state === 'ok' ? 'ok' : 'warn');
    } else {
      fb.say(`<strong>還不對。</strong>${inlineMd(c.wrong?.[a.tried[a.tried.length - 1]] || '先看手機有沒有記過，再看通訊錄。')}再選一次。`, 'bad');
    }
    const all = cases.filter((x) => over(s.ans[x.id])).length;
    count.textContent = `第 ${s.cur + 1}／${n} 題`;
    reset.disabled = !Object.keys(s.ans).length;
    end.say(all === n ? inlineMd(data.done || '') : '', 'ok');
  }
  render();
}
