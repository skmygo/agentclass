// 「這一次，用得上多少？」一次一張情境卡：並排列出上一次與這一次送出的內容（一段一格）。
// 讀者先猜「大部分用得上／只有最前面一段／幾乎用不上」，按下後當場把這一次的每一段塗成
// 「從快取讀」或「重新算」，並試算這一次大約要付沒有快取時的幾成。
// 判定規則由程式照課文的三條算出：從最前面一段一段比，key 相同才算一樣；第一個不一樣的段落起全部重算；
// 卡片標了 expired（隔太久）就整份重算。
// 資料在 unit.md 的內嵌 JSON：
// { rate, blocks: {key: {label, size}}, cards: [{ id, chip, text, gap?, expired?, prev: [key], now: [key], ans, why }], end }
// blocks 的 label 可以用 {key, label, size} 直接寫在 prev／now 裡覆寫。

const CHOICES = [
  { id: 'most', label: '大部分用得上' },
  { id: 'front', label: '只有最前面一段' },
  { id: 'none', label: '幾乎用不上' },
];
const NAME = Object.fromEntries(CHOICES.map((c) => [c.id, c.label]));

const CSS = `
.rb { display: grid; gap: .85rem; }
.rb p { margin: 0; }
.rb-head { display: grid; gap: .3rem; }
.rb-count { font-size: .82rem; color: var(--ac-fg-muted); }
.rb-text { font-size: 1rem; font-weight: 600; color: var(--ac-fg); line-height: 1.6; }
.rb-cols { display: grid; gap: .75rem; }
@container (min-width: 600px) { .rb-cols { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start; } }
.rb-col { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); padding: .6rem; background: var(--ac-bg); display: grid; gap: .4rem; }
.rb-col h4 { margin: 0; font-size: .85rem; color: var(--ac-fg-muted); font-weight: 600; }
.rb-gap { font-size: .85rem; font-weight: 600; color: var(--ac-warn); background: var(--ac-warn-soft); border-radius: var(--ac-radius-sm); padding: .3rem .5rem; }
.rb-list { list-style: none; margin: 0; padding: 0; display: grid; gap: .35rem; }
.rb-row { border: 1px solid var(--ac-border); border-left-width: 4px; border-radius: var(--ac-radius-sm); padding: .35rem .5rem; display: grid; gap: .25rem; color: var(--ac-fg); background: var(--ac-surface); }
.rb-row__top { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .5rem; font-size: .9rem; line-height: 1.45; }
.rb-row__tag { font-size: .78rem; font-weight: 700; white-space: nowrap; }
.rb-bar { height: 6px; border-radius: 3px; background: var(--ac-fg-muted); opacity: .45; min-width: 4px; }
.rb-row.is-read { border-left-color: var(--ac-ok); background: var(--ac-ok-soft); }
.rb-row.is-read .rb-row__tag { color: var(--ac-ok); }
.rb-row.is-read .rb-bar { background: var(--ac-ok); opacity: .9; }
.rb-row.is-new { border-left-color: var(--ac-warn); background: var(--ac-warn-soft); }
.rb-row.is-new .rb-row__tag { color: var(--ac-warn); }
.rb-row.is-new .rb-bar { background: var(--ac-warn); opacity: .9; }
.rb-row.is-first { outline: 2px dashed var(--ac-warn); outline-offset: 1px; }
.rb .ac-choice__btn { min-height: 44px; }
.rb-sum { font-size: .9rem; color: var(--ac-fg); }
.rb-sum[hidden] { display: none; }
.rb-meter { display: flex; height: 12px; border-radius: 6px; overflow: hidden; border: 1px solid var(--ac-border); margin-top: .35rem; }
.rb-meter span { display: block; height: 100%; }
.rb-meter .m-read { background: var(--ac-ok); }
.rb-meter .m-new { background: var(--ac-warn); }
.rb-acts { display: flex; flex-wrap: wrap; gap: .5rem; }
.rb-acts .ac-btn { min-height: 44px; }
.rb-acts [hidden], .rb [hidden] { display: none; }
.rb-table { width: 100%; border-collapse: collapse; font-size: .88rem; }
.rb-table th, .rb-table td { border-bottom: 1px solid var(--ac-border); padding: .35rem .3rem; text-align: left; vertical-align: top; color: var(--ac-fg); }
.rb-table th { color: var(--ac-fg-muted); font-weight: 600; }
.rb-table td.is-ok { color: var(--ac-ok); font-weight: 600; }
.rb-table td.is-miss { color: var(--ac-danger); font-weight: 600; }
.rb-foot { font-size: .8rem; color: var(--ac-fg-muted); }
`;

export function mount(el, ctx) {
  const { h, choiceGroup, note, escapeHtml, inlineMd } = ctx.lib;
  const data = ctx.data;
  if (!data || !Array.isArray(data.cards) || !data.cards.length || !data.blocks) throw new Error('缺少情境資料');
  const cards = data.cards;
  const rate = Number(data.rate) || 0.1;
  ctx.css(CSS);

  const block = (k) => {
    if (k && typeof k === 'object') return { ...data.blocks[k.key], ...k };
    const b = data.blocks[k];
    if (!b) throw new Error(`找不到段落 ${k}`);
    return { key: k, ...b };
  };
  const keyOf = (k) => (k && typeof k === 'object' ? k.key : k);

  // 照課文的規則算：這一次有幾段能從快取接著用
  function reusedCount(c) {
    if (c.expired) return 0;
    let n = 0;
    while (n < c.now.length && n < c.prev.length && keyOf(c.now[n]) === keyOf(c.prev[n])) n++;
    return n;
  }
  function cost(c) {
    const rows = c.now.map(block);
    const n = reusedCount(c);
    const read = rows.slice(0, n).reduce((s, b) => s + b.size, 0);
    const all = rows.reduce((s, b) => s + b.size, 0);
    return { read, fresh: all - read, all, pct: Math.round(((read * rate + (all - read)) / all) * 100) };
  }

  const store = ctx.persist('answers', {
    default: {},
    validate: (v) => v && typeof v === 'object' && Object.values(v).every((x) => NAME[x]),
    version: 1,
  });
  let answers = { ...store.get() };
  const firstOpen = () => {
    const i = cards.findIndex((c) => !answers[c.id]);
    return i < 0 ? cards.length : i;
  };
  let idx = firstOpen();

  const maxSize = Math.max(...cards.flatMap((c) => [...c.prev, ...c.now].map((k) => block(k).size)));

  const count = h('p', { class: 'rb-count', 'aria-live': 'polite' });
  const text = h('p', { class: 'rb-text' });
  const prevList = h('ol', { class: 'rb-list' });
  const nowList = h('ol', { class: 'rb-list' });
  const gap = h('p', { class: 'rb-gap', hidden: true });
  const cols = h('div', { class: 'rb-cols' },
    h('div', { class: 'rb-col' }, h('h4', {}, '上一次送出的'), prevList),
    h('div', { class: 'rb-col' }, h('h4', {}, '這一次送出的'), gap, nowList));
  const pick = choiceGroup(CHOICES, { label: '這一次能從快取接著用多少', onChange: (id) => answer(id) });
  const fb = note({ tone: 'info' });
  const sum = h('div', { class: 'rb-sum', hidden: true });
  const prevBtn = h('button', { type: 'button', class: 'ac-btn', onclick: () => go(idx - 1, true) }, '上一張');
  const nextBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => go(idx + 1, true) }, '下一張');
  const card = h('div', { class: 'rb' },
    h('div', { class: 'rb-head' }, count, text), cols,
    h('p', { class: 'rb-foot' }, '你猜：這一次能從快取接著用多少？'), pick.el, fb, sum,
    h('div', { class: 'rb-acts' }, prevBtn, nextBtn));

  const endNote = note({ tone: 'ok' });
  const table = h('table', { class: 'rb-table' });
  const resetBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: reset }, '重來');
  const backBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => go(cards.length - 1, true) }, '回到最後一張');
  const end = h('div', { class: 'rb', hidden: true }, endNote, table, h('div', { class: 'rb-acts' }, backBtn, resetBtn));

  el.append(card, end);

  function row(k, state) {
    const b = block(k);
    const tag = state === 'read' ? '從快取讀' : state === 'new' ? '重新算' : '';
    return h('li', { class: `rb-row${state ? ` is-${state}` : ''}` },
      h('div', { class: 'rb-row__top' }, h('span', {}, b.label), tag ? h('span', { class: 'rb-row__tag' }, tag) : null),
      h('div', { class: 'rb-bar', style: `width:${Math.max(3, (b.size / maxSize) * 100)}%`, 'aria-hidden': 'true' }));
  }

  function paint(c, revealed) {
    prevList.replaceChildren(...c.prev.map((k) => row(k, null)));
    const n = reusedCount(c);
    nowList.replaceChildren(...c.now.map((k, i) => {
      const r = row(k, revealed ? (i < n ? 'read' : 'new') : null);
      if (revealed && i === n && !c.expired) r.classList.add('is-first');
      return r;
    }));
    gap.hidden = !c.gap;
    gap.textContent = c.gap || '';
  }

  function answer(id) {
    const c = cards[idx];
    if (!c || !id) return;
    answers[c.id] = id;
    store.set({ ...answers });
    pick.setItems(CHOICES.map((x) => ({ ...x, disabled: x.id !== id })));
    const right = id === c.ans;
    fb.say((right ? '<strong>猜對了。</strong>' : `你選「${escapeHtml(NAME[id])}」，答案是<strong>「${escapeHtml(NAME[c.ans])}」</strong>。`) + inlineMd(c.why), right ? 'ok' : 'warn');
    paint(c, true);
    const k = cost(c);
    const readPct = Math.round((k.read / k.all) * 100);
    sum.hidden = false;
    sum.replaceChildren(
      h('p', { html: `這一次送出的內容裡，<strong>${readPct}%</strong> 從快取讀、${100 - readPct}% 重新算。試算起來，這一次大約要付沒有快取時的 <strong>${k.pct}%</strong>。` }),
      h('div', { class: 'rb-meter', role: 'img', 'aria-label': `從快取讀 ${readPct}%，重新算 ${100 - readPct}%` },
        h('span', { class: 'm-read', style: `width:${readPct}%` }), h('span', { class: 'm-new', style: `width:${100 - readPct}%` })));
    nextBtn.hidden = false;
    nextBtn.textContent = idx === cards.length - 1 ? '看結果' : '下一張';
  }

  function go(i, focus = false) {
    idx = Math.max(0, Math.min(i, cards.length));
    if (idx >= cards.length) { showEnd(); if (focus) resetBtn.focus(); return; }
    const c = cards[idx];
    card.hidden = false;
    end.hidden = true;
    count.textContent = `第 ${idx + 1}／${cards.length} 張：${c.chip}`;
    text.innerHTML = inlineMd(c.text);
    prevBtn.hidden = idx === 0;
    pick.setItems(CHOICES);
    if (answers[c.id]) {
      pick.set(answers[c.id]);
      answer(answers[c.id]);
    } else {
      pick.set(null);
      paint(c, false);
      fb.say('比一比左右兩欄，先猜，再按。', 'info');
      sum.hidden = true;
      nextBtn.hidden = true;
      if (focus) pick.el.querySelector('button')?.focus();
    }
  }

  function showEnd() {
    card.hidden = true;
    end.hidden = false;
    const hit = cards.filter((c) => answers[c.id] === c.ans).length;
    endNote.say(`<strong>${cards.length} 張猜中 ${hit} 張。</strong>${inlineMd(data.end || '')}`, 'ok');
    table.replaceChildren(
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, '情境'), h('th', { scope: 'col' }, '答案'), h('th', { scope: 'col' }, '約付原價的'), h('th', { scope: 'col' }, '你猜'))),
      h('tbody', {}, cards.map((c) => h('tr', {},
        h('td', {}, c.chip), h('td', {}, NAME[c.ans]), h('td', {}, `${cost(c).pct}%`),
        h('td', { class: answers[c.id] === c.ans ? 'is-ok' : 'is-miss' }, answers[c.id] ? NAME[answers[c.id]] : '—')))));
  }

  function reset() {
    answers = {};
    store.reset();
    go(0, true);
  }

  go(idx);
}
