// 四關圖：從你的裝置到網站，依序是線路、名字、開門、回話。
// 1) mount：讀一個情況（或 AI 的一句結論），按下卡住的那一關。單元的 widgets/gates.js 用一行轉出。
// 2) gateStrip：只要那張圖。別的 widget（http-curl 的 clues.js）用它顯示「還有可能／已排除」。
//
// mount 的內容放在 <ac-widget> 內嵌的 JSON（ctx.data）：
// {
//   "from": "店長的電腦",                       // 圖左端的文字（選填）
//   "prompt": "你覺得卡在哪一關？",
//   "unsure": "這句看不出來，要再問",            // 選填：四關以外多一個選項，答案寫 "unsure"
//   "cases": [{ "id": "line", "text": "情況（行內 Markdown）", "answer": "line|name|door|reply|unsure",
//               "why": "答對時的理由", "next": "接下來要處理什麼（選填）", "wrong": { "door": "選了這個時的提示，不直接說答案" } }],
//   "done": "全部做完的一句總結"
// }
// 第一次選錯只給提示，第二次選錯就揭曉。作答存在讀者的瀏覽器（鍵 gates）。

export const GATES = [
  { id: 'line', name: '線路', sub: '路通不通', d: 'M4 20 9 4M20 20 15 4M12 5v2.5M12 11v2.5M12 17v2.5' },
  { id: 'name', name: '名字', sub: '查到地址', d: 'M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h11M9 8h5M9 11.5h3' },
  { id: 'door', name: '開門', sub: '有人應門', d: 'M6 21V4h12v17M3.5 21h17M14.5 12v1.5' },
  { id: 'reply', name: '回話', sub: '對方怎麼說', d: 'M4 5h16v11h-9l-4.5 4V16H4zM8 9h8M8 12h5' },
];
const NAMES = Object.fromEntries(GATES.map((g) => [g.id, g.name]));

const CSS = `
.gt { display: grid; gap: .75rem; }
.gt-ends { display: flex; justify-content: space-between; gap: 1rem; font-size: .82rem; color: var(--ac-fg-muted); }
.gt-road { position: relative; height: 14px; margin: .3rem 0 .45rem; }
.gt-road::before { content: ""; position: absolute; left: 7px; right: 7px; top: 6px; border-top: 2px dashed var(--ac-border-strong); }
.gt-done { position: absolute; left: 7px; top: 6px; width: calc(var(--gt-at, 0) * 1% - 7px); max-width: calc(100% - 14px); border-top: 2px solid var(--ac-ok); }
.gt-me { position: absolute; left: calc(var(--gt-at, 0) * 1%); top: 0; width: 14px; height: 14px; margin-left: -7px; border-radius: 50%; background: var(--ac-accent);
  border: 2px solid var(--ac-bg-elev); box-shadow: 0 0 0 1px var(--ac-accent); }
.gt-me.is-start { margin-left: 0; }
.gt-road.is-walking .gt-me, .gt-road.is-walking .gt-done { transition: left var(--gt-ms, 600ms) linear, width var(--gt-ms, 600ms) linear; }
.gt-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .4rem; }
.gt-gate { display: grid; justify-items: center; align-content: start; gap: .1rem; min-width: 0; min-height: 104px; margin: 0; padding: .5rem .15rem .45rem;
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; line-height: 1.35; text-align: center; }
button.gt-gate { cursor: pointer; }
@media (hover: hover) { button.gt-gate:hover:not([aria-disabled="true"]) { border-color: var(--ac-accent); background: var(--ac-accent-soft); } }
button.gt-gate:focus-visible, .gt-unsure:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.gt-gate[aria-disabled="true"] { cursor: default; }
.gt-ic { width: 28px; height: 28px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.gt-name { font-weight: 700; font-size: .95rem; }
.gt-sub { font-size: .76rem; color: var(--ac-fg-muted); }
.gt-st { min-height: 1.3em; font-size: .78rem; font-weight: 700; }
.gt-gate[data-st="pass"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.gt-gate[data-st="pass"] .gt-st, .gt-gate[data-st="maybe"] .gt-st { color: var(--ac-ok); }
.gt-gate[data-st="stuck"] { border: 2px solid var(--ac-danger); background: var(--ac-danger-soft); }
.gt-gate[data-st="stuck"] .gt-st { color: var(--ac-danger); }
.gt-gate[data-st="after"], .gt-gate[data-st="out"] { border-style: dashed; background: transparent; color: var(--ac-fg-muted); }
.gt-gate[data-st="tried"] { border-style: dashed; color: var(--ac-fg-muted); }
.gt-gate[data-st="maybe"] { border-color: var(--ac-ok); }
.gt-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; font-size: .9rem; color: var(--ac-fg-muted); }
.gt-text { min-height: 4.6rem; margin: 0; padding: .7rem .85rem; border-left: 3px solid var(--ac-accent); background: var(--ac-surface); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.7; }
.gt-q { margin: 0; font-weight: 700; }
.gt-unsure { display: block; width: 100%; min-height: 44px; margin-top: .4rem; padding: .4rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .95rem; cursor: pointer; }
@media (hover: hover) { .gt-unsure:hover:not([aria-disabled="true"]) { border-color: var(--ac-accent); background: var(--ac-accent-soft); } }
.gt-unsure[aria-disabled="true"] { cursor: default; }
.gt-unsure[data-st="stuck"] { border: 2px solid var(--ac-warn); background: var(--ac-warn-soft); font-weight: 700; }
.gt-unsure[data-st="tried"] { border-style: dashed; color: var(--ac-fg-muted); }
.gt .ac-wnote { margin: 0; }
.gt .ac-wnote p { margin: .35rem 0 0; }
.gt .ac-btn { min-height: 44px; }
.gt-acts { display: flex; flex-wrap: wrap; gap: .5rem; }
`;

const ST_TEXT = { pass: '通', stuck: '卡在這裡', after: '還沒走到', maybe: '有可能', out: '排除', tried: '不是這關' };
const AT = [12.5, 37.5, 62.5, 87.5];   // 每一關在路上的位置（%）
const STEP_MS = 450;

/**
 * 四關圖。onPick(id) 有給時，每一關是按鈕；沒給時只顯示狀態。
 * 回傳 { el, set(states), walk(id, animate, done), rest(), lock(on) }；states 是 {line: 'pass', …}（ST_TEXT 的鍵）。
 */
export function gateStrip(ctx, { from = '你的裝置', to = '網站', road = true, onPick = null, label = '四關' } = {}) {
  const { h, svg } = ctx.lib;
  ctx.css(CSS);
  const timers = new Set();
  ctx.signal?.addEventListener('abort', () => timers.forEach(clearTimeout));
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const stop = () => { timers.forEach(clearTimeout); timers.clear(); };

  const cells = GATES.map((g, i) => {
    const st = h('span', { class: 'gt-st' });
    const el = h(onPick ? 'button' : 'div', { type: onPick ? 'button' : null, class: 'gt-gate' },
      svg('svg', { viewBox: '0 0 24 24', class: 'gt-ic', 'aria-hidden': 'true' }, svg('path', { d: g.d })),
      h('span', { class: 'gt-name' }, `${i + 1} ${g.name}`), h('span', { class: 'gt-sub' }, g.sub), st);
    if (onPick) el.addEventListener('click', () => { if (el.getAttribute('aria-disabled') !== 'true') onPick(g.id); });
    return { id: g.id, el, st };
  });
  const me = h('span', { class: 'gt-me is-start' });
  const roadEl = h('div', { class: 'gt-road', 'aria-hidden': 'true' }, h('span', { class: 'gt-done' }), me);
  const el = h('div', { class: 'gt-strip', role: 'group', 'aria-label': label },
    road ? h('div', { class: 'gt-ends', 'aria-hidden': 'true' }, h('span', {}, from), h('span', {}, to)) : null,
    road ? roadEl : null, h('div', { class: 'gt-row' }, cells.map((c) => c.el)));

  const paint = (c, s) => { c.el.dataset.st = s || ''; c.st.textContent = ST_TEXT[s] || ''; };
  const at = (pct) => { roadEl.style.setProperty('--gt-at', pct); me.classList.toggle('is-start', pct === 0); };
  const api = {
    el,
    set(states) { stop(); cells.forEach((c) => paint(c, states[c.id])); },
    /** 從起點走到第一個不通的關：走過的標「通」，卡住的標「卡在這裡」，後面標「還沒走到」 */
    walk(id, animate = false, done = null) {
      const k = GATES.findIndex((g) => g.id === id);
      const show = (i) => paint(cells[i], i < k ? 'pass' : 'stuck');
      const finish = () => { cells.forEach((c, i) => paint(c, i < k ? 'pass' : i === k ? 'stuck' : 'after')); done?.(); };
      stop();
      roadEl.classList.remove('is-walking');
      if (!animate || ctx.reducedMotion) { at(AT[k]); finish(); return; }
      at(0);
      cells.forEach((c) => paint(c, ''));
      void roadEl.offsetWidth;                       // 先套用起點，再開始移動
      roadEl.style.setProperty('--gt-ms', `${STEP_MS * (k + 1)}ms`);
      roadEl.classList.add('is-walking');
      at(AT[k]);
      for (let i = 0; i <= k; i += 1) later(() => show(i), STEP_MS * (i + 1));
      later(finish, STEP_MS * (k + 1) + 60);
    },
    rest() { stop(); roadEl.classList.remove('is-walking'); at(0); cells.forEach((c) => paint(c, '')); },
    lock(on) { cells.forEach((c) => { if (on) c.el.setAttribute('aria-disabled', 'true'); else c.el.removeAttribute('aria-disabled'); }); },
  };
  api.rest();
  return api;
}

export function mount(el, ctx) {
  const { h, inlineMd, note } = ctx.lib;
  const data = ctx.data || {};
  const cases = data.cases || [];
  if (!cases.length) throw new Error('四關圖沒有資料（內嵌 JSON 的 cases）');
  const n = cases.length;
  const label = (id) => (id === 'unsure' ? (data.unsure || '看不出來') : NAMES[id]);

  const store = ctx.persist('gates', {
    default: { cur: 0, ans: {} },
    validate: (v) => Number.isInteger(v?.cur) && v.cur >= 0 && v.cur < n && typeof v.ans === 'object' && v.ans !== null,
  });
  const strip = gateStrip(ctx, { from: data.from || '你的裝置', onPick: pick, label: data.prompt || '選一關' });
  const count = h('span', { 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { store.reset(); render(); } }, '全部重來');
  const text = h('p', { class: 'gt-text', 'aria-live': 'polite' });
  const unsure = data.unsure
    ? h('button', { type: 'button', class: 'gt-unsure', onclick: () => { if (unsure.getAttribute('aria-disabled') !== 'true') pick('unsure'); } }, data.unsure) : null;
  const fb = note({ tone: 'info' });
  const prev = h('button', { type: 'button', class: 'ac-btn', onclick: () => go(-1) }, '上一題');
  const next = h('button', { type: 'button', class: 'ac-btn', onclick: () => go(1) }, '下一題');
  const end = note({ tone: 'ok' });
  el.append(h('div', { class: 'gt' }, h('div', { class: 'gt-top' }, count, reset), text,
    h('p', { class: 'gt-q' }, data.prompt || '你覺得卡在哪一關？'), h('div', {}, strip.el, unsure), fb, h('div', { class: 'gt-acts' }, prev, next), end));

  const over = (a) => a?.state === 'ok' || a?.state === 'shown';
  function go(d) { const s = store.get(); s.cur = Math.min(n - 1, Math.max(0, s.cur + d)); store.save(); render(); (d > 0 && next.disabled ? prev : d < 0 && prev.disabled ? next : null)?.focus({ preventScroll: true }); }

  function pick(id) {
    const s = store.get();
    const c = cases[s.cur];
    const a = s.ans[c.id] || { tried: [], state: '' };
    if (over(a) || a.tried.includes(id)) return;
    if (id === c.answer) a.state = 'ok';
    else { a.tried.push(id); a.state = a.tried.length >= 2 ? 'shown' : 'wrong'; }
    s.ans[c.id] = a;
    store.save();
    render(true);
  }

  function render(animate = false) {
    const s = store.get();
    const c = cases[s.cur];
    const a = s.ans[c.id];
    const fin = over(a);
    text.innerHTML = inlineMd(c.text);
    prev.disabled = s.cur === 0;
    next.disabled = s.cur === n - 1;
    next.classList.toggle('ac-btn--primary', fin && s.cur < n - 1);
    strip.lock(fin);
    if (unsure) {
      unsure.dataset.st = fin && c.answer === 'unsure' ? 'stuck' : a?.tried.includes('unsure') ? 'tried' : '';
      if (fin) unsure.setAttribute('aria-disabled', 'true'); else unsure.removeAttribute('aria-disabled');
    }
    if (fin && c.answer !== 'unsure') strip.walk(c.answer, animate);
    else { strip.rest(); strip.set(Object.fromEntries((a?.tried || []).map((t) => [t, 'tried']))); }

    if (!a) fb.say('');
    else if (fin) {
      const head = a.state === 'ok' ? `對，${label(c.answer)}。` : `答案是「${label(c.answer)}」。`;
      fb.say(`<strong>${head}</strong>${inlineMd(c.why || '')}${c.next ? `<p>${inlineMd(c.next)}</p>` : ''}`, a.state === 'ok' ? 'ok' : 'warn');
    } else {
      const last = a.tried[a.tried.length - 1];
      fb.say(`<strong>不是「${label(last)}」。</strong>${inlineMd(c.wrong?.[last] || '再讀一次情況：哪一關已經確定通了？')}再選一次。`, 'bad');
    }
    const all = cases.filter((x) => over(s.ans[x.id])).length;
    const first = cases.filter((x) => s.ans[x.id]?.state === 'ok' && !s.ans[x.id].tried.length).length;
    count.textContent = `第 ${s.cur + 1}／${n} 題`;
    reset.disabled = !Object.keys(s.ans).length;
    end.say(all === n ? `<strong>${n} 題都看完了，一次就答對 ${first} 題。</strong>${inlineMd(data.done || '')}` : '', 'ok');
  }
  render();
}
