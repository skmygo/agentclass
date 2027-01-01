// 「它看得到嗎？」一次一張卡片，讀者猜「看得到／看不到／看情況」，按下當場揭曉理由。
// 看得到的卡片放進「這一次交給它的東西」框，看不到的列在框外。八張都猜完，框亮出「這就是上下文」。
// 卡片內容在 unit.md 的內嵌 JSON：{ question, cards: [{ id, text, ans: 'see'|'not'|'maybe', chip, why }], end }
import { makeTray } from '../../_shared/tray.js';

const CHOICES = [
  { id: 'see', label: '看得到' },
  { id: 'not', label: '看不到' },
  { id: 'maybe', label: '看情況' },
];
const NAME = { see: '看得到', not: '看不到', maybe: '看情況' };

const CSS = `
.cs { display: grid; gap: .9rem; }
.cs p { margin: 0; }
.cs-ask { border-left: 4px solid var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); padding: .55rem .75rem; border-radius: var(--ac-radius-sm); }
.cs-ask strong { display: block; font-size: .8rem; color: var(--ac-fg-muted); font-weight: 600; margin-bottom: .15rem; }
.cs-grid { display: grid; gap: .9rem; }
@container (min-width: 640px) { .cs-grid { grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); align-items: start; } }
.cs-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); padding: .8rem; background: var(--ac-bg); display: grid; gap: .65rem; }
.cs-count { font-size: .82rem; color: var(--ac-fg-muted); }
.cs-text { font-size: 1.02rem; font-weight: 600; color: var(--ac-fg); line-height: 1.55; }
.cs .ac-choice__btn { min-height: 44px; min-width: 5.5em; justify-content: center; }
.cs-acts { display: flex; flex-wrap: wrap; gap: .5rem; }
.cs-acts .ac-btn { min-height: 44px; }
.cs-acts [hidden] { display: none; }
.cs-end { display: grid; gap: .6rem; }
.cs-end[hidden] { display: none; }
.cs-table { width: 100%; border-collapse: collapse; font-size: .88rem; }
.cs-table th, .cs-table td { border-bottom: 1px solid var(--ac-border); padding: .35rem .3rem; text-align: left; vertical-align: top; color: var(--ac-fg); }
.cs-table th { color: var(--ac-fg-muted); font-weight: 600; }
.cs-table td.is-ok { color: var(--ac-ok); font-weight: 600; }
.cs-table td.is-miss { color: var(--ac-danger); font-weight: 600; }
`;

export function mount(el, ctx) {
  const { h, choiceGroup, note, escapeHtml, inlineMd } = ctx.lib;
  const data = ctx.data;
  if (!data || !Array.isArray(data.cards) || !data.cards.length) throw new Error('缺少卡片資料');
  const cards = data.cards;
  ctx.css(CSS);

  const store = ctx.persist('answers', {
    default: {},
    validate: (v) => v && typeof v === 'object' && Object.values(v).every((x) => CHOICES.some((c) => c.id === x)),
    version: 1,
  });
  let answers = { ...store.get() };
  const firstOpen = () => {
    const i = cards.findIndex((c) => !answers[c.id]);
    return i < 0 ? cards.length : i;
  };
  let idx = firstOpen();

  const tray = makeTray(ctx, { title: '這一次交給它的東西', empty: '還是空的。猜完一張，看得到的會放進來。' });

  const count = h('p', { class: 'cs-count', 'aria-live': 'polite' });
  const text = h('p', { class: 'cs-text' });
  const fb = note({ tone: 'info' });
  const pick = choiceGroup(CHOICES, { label: '它看得到嗎', onChange: (id) => answer(id) });
  const nextBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => go(idx + 1, true) }, '下一張');
  const card = h('div', { class: 'cs-card' }, count, text, pick.el, fb, h('div', { class: 'cs-acts' }, nextBtn));

  const endNote = note({ tone: 'ok' });
  const table = h('table', { class: 'cs-table' });
  const resetBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: reset }, '重來');
  const end = h('div', { class: 'cs-end', hidden: true }, endNote, table, h('div', { class: 'cs-acts' }, resetBtn));

  el.append(h('div', { class: 'cs' },
    h('p', { class: 'cs-ask' }, h('strong', {}, '你在聊天 App 裡問'), data.question),
    h('div', { class: 'cs-grid' }, h('div', {}, card, end), tray.el)));

  function why(c) {
    return `<strong>${escapeHtml(NAME[c.ans])}。</strong>${inlineMd(c.why)}`;
  }

  function answer(id) {
    const c = cards[idx];
    if (!c) return;
    answers[c.id] = id;
    store.set({ ...answers });
    pick.setItems(CHOICES.map((x) => ({ ...x, disabled: x.id !== id })));
    const right = id === c.ans;
    fb.say((right ? '猜對了。' : `你選「${escapeHtml(NAME[id])}」，答案是：`) + why(c), right ? 'ok' : 'warn');
    nextBtn.hidden = false;
    nextBtn.textContent = idx === cards.length - 1 ? '看結果' : '下一張';
    paintTray();
  }

  function paintTray() {
    const done = cards.filter((c) => answers[c.id]);
    tray.set(done.filter((c) => c.ans !== 'not').map((c) => ({
      label: c.chip, tone: c.ans === 'maybe' ? 'warn' : 'ok', dashed: c.ans === 'maybe', sub: c.ans === 'maybe' ? '有開記憶功能時才有' : null,
    })));
    tray.setOutside(done.filter((c) => c.ans === 'not').map((c) => ({ label: c.chip })));
    tray.mark(done.length === cards.length);
  }

  function go(i, focus = false) {
    idx = Math.min(i, cards.length);
    if (idx >= cards.length) { showEnd(); if (focus) resetBtn.focus(); return; }
    const c = cards[idx];
    card.hidden = false;
    end.hidden = true;
    count.textContent = `第 ${idx + 1}／${cards.length} 張`;
    text.textContent = c.text;
    pick.setItems(CHOICES);
    if (answers[c.id]) {
      pick.set(answers[c.id]);
      answer(answers[c.id]);
    } else {
      pick.set(null);
      fb.say('先猜，再按。', 'info');
      nextBtn.hidden = true;
      if (focus) pick.el.querySelector('button')?.focus();
    }
    paintTray();
  }

  function showEnd() {
    card.hidden = true;
    end.hidden = false;
    const hit = cards.filter((c) => answers[c.id] === c.ans).length;
    endNote.say(`<strong>八張猜中 ${hit} 張。</strong>${inlineMd(data.end)}`, 'ok');
    table.replaceChildren(
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, '東西'), h('th', { scope: 'col' }, '答案'), h('th', { scope: 'col' }, '你猜'))),
      h('tbody', {}, cards.map((c) => h('tr', {},
        h('td', {}, c.chip), h('td', {}, NAME[c.ans]),
        h('td', { class: answers[c.id] === c.ans ? 'is-ok' : 'is-miss' }, answers[c.id] ? NAME[answers[c.id]] : '—')))));
    paintTray();
  }

  function reset() {
    answers = {};
    store.reset();
    go(0, true);
  }

  go(idx);
}
