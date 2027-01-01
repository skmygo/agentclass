// 「這一包，它能照規定回答嗎？」同一個問題、五包不同的東西。讀者每包先猜「能／不能／說不準」，
// 按下當場揭曉：這一包屬於哪一種狀況（缺了、錯了、打架、太多、剛好）與理由。理由只從「它手上有什麼」推得出來。
// 資料在 unit.md 的內嵌 JSON：{ question, known: [..], bundles: [{ id, name, items: [{label, sub, tone}], foot, ans, tag, why }], end }
import { makeTray } from '../../_shared/tray.js';

const CHOICES = [
  { id: 'yes', label: '能' },
  { id: 'no', label: '不能' },
  { id: 'unsure', label: '說不準' },
];
const NAME = { yes: '能', no: '不能', unsure: '說不準' };
const TAG_TONE = { 缺了: 'bad', 錯了: 'bad', 打架: 'warn', 太多: 'warn', 剛好: 'ok' };

const CSS = `
.cg { display: grid; gap: .9rem; }
.cg p { margin: 0; }
.cg-ask { border-left: 4px solid var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); padding: .55rem .75rem; border-radius: var(--ac-radius-sm); }
.cg-ask strong { display: block; font-size: .8rem; color: var(--ac-fg-muted); font-weight: 600; margin-bottom: .15rem; }
.cg-known { font-size: .9rem; color: var(--ac-fg); border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .5rem .7rem; background: var(--ac-surface); }
.cg-known ul { margin: .25rem 0 0; padding-left: 1.2rem; }
.cg-known li { margin: .1rem 0; }
.cg-tabs { display: flex; flex-wrap: wrap; gap: .35rem; }
.cg-tabs .ac-btn { min-height: 40px; }
.cg-tabs .ac-btn[aria-current="step"] { border-color: var(--ac-accent); box-shadow: inset 0 -3px 0 var(--ac-accent); font-weight: 700; }
.cg-tabs .ac-btn.is-done::after { content: "✓"; margin-left: .3rem; color: var(--ac-ok); }
.cg-grid { display: grid; gap: .9rem; }
@container (min-width: 640px) { .cg-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); align-items: start; } }
.cg-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); padding: .8rem; background: var(--ac-bg); display: grid; gap: .65rem; }
.cg-q { font-weight: 700; color: var(--ac-fg); }
.cg .ac-choice__btn { min-height: 44px; min-width: 5em; justify-content: center; }
.cg-tag { display: inline-block; font-size: .8rem; font-weight: 700; border-radius: 999px; padding: .05rem .6rem; margin-right: .35rem; border: 1px solid currentColor; }
.cg-tag[data-tone="bad"] { color: var(--ac-danger); }
.cg-tag[data-tone="warn"] { color: var(--ac-warn); }
.cg-tag[data-tone="ok"] { color: var(--ac-ok); }
.cg-acts { display: flex; flex-wrap: wrap; gap: .5rem; }
.cg-acts .ac-btn { min-height: 44px; }
.cg-acts [hidden], .cg-end[hidden] { display: none; }
.cg-end { display: grid; gap: .6rem; }
.cg-table { width: 100%; border-collapse: collapse; font-size: .88rem; }
.cg-table th, .cg-table td { border-bottom: 1px solid var(--ac-border); padding: .35rem .3rem; text-align: left; vertical-align: top; color: var(--ac-fg); }
.cg-table th { color: var(--ac-fg-muted); font-weight: 600; }
.cg-table td.is-ok { color: var(--ac-ok); font-weight: 600; }
.cg-table td.is-miss { color: var(--ac-danger); font-weight: 600; }
`;

export function mount(el, ctx) {
  const { h, choiceGroup, note, escapeHtml, inlineMd } = ctx.lib;
  const data = ctx.data;
  if (!data || !Array.isArray(data.bundles) || !data.bundles.length) throw new Error('缺少資料');
  const bundles = data.bundles;
  ctx.css(CSS);

  const store = ctx.persist('guesses', {
    default: {},
    validate: (v) => v && typeof v === 'object' && Object.values(v).every((x) => x in NAME),
    version: 1,
  });
  let guesses = { ...store.get() };
  let idx = Math.max(0, bundles.findIndex((b) => !guesses[b.id]));
  if (bundles.every((b) => guesses[b.id])) idx = 0;

  const tray = makeTray(ctx, { title: '這一次交給它的東西' });
  const tabs = bundles.map((b, i) => h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => go(i, true) }, b.name));
  const count = h('p', { class: 'cg-q', 'aria-live': 'polite' });
  const fb = note({ tone: 'info' });
  const pick = choiceGroup(CHOICES, { label: '它能照現行規定回答嗎', onChange: (id) => answer(id) });
  const nextBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => next() }, '下一包');
  const card = h('div', { class: 'cg-card' }, count, pick.el, fb, h('div', { class: 'cg-acts' }, nextBtn));

  const endNote = note({ tone: 'ok' });
  const table = h('table', { class: 'cg-table' });
  const resetBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: reset }, '重來');
  const end = h('div', { class: 'cg-end', hidden: true }, endNote, table, h('div', { class: 'cg-acts' }, resetBtn));

  el.append(h('div', { class: 'cg' },
    h('p', { class: 'cg-ask' }, h('strong', {}, '你在聊天 App 裡問'), data.question),
    h('div', { class: 'cg-known' }, h('strong', {}, '你知道、它不一定知道的事'), h('ul', {}, (data.known || []).map((k) => h('li', { html: inlineMd(k) })))),
    h('div', { class: 'cg-tabs', role: 'group', 'aria-label': '五包東西' }, tabs),
    h('div', { class: 'cg-grid' }, tray.el, h('div', {}, card, end))));

  function reveal(b, id) {
    const right = id === b.ans;
    const tone = TAG_TONE[b.tag] || 'info';
    const head = right ? '猜對了。' : `你猜「${escapeHtml(NAME[id])}」，答案是「${escapeHtml(NAME[b.ans])}」。`;
    fb.say(`<p><span class="cg-tag" data-tone="${tone}">${escapeHtml(b.tag)}</span>${head}</p><p>${inlineMd(b.why)}</p>`, right ? 'ok' : 'warn');
  }

  function answer(id) {
    const b = bundles[idx];
    guesses[b.id] = id;
    store.set({ ...guesses });
    pick.setItems(CHOICES.map((x) => ({ ...x, disabled: x.id !== id })));
    reveal(b, id);
    nextBtn.hidden = false;
    const allDone = bundles.every((x) => guesses[x.id]);
    nextBtn.textContent = allDone ? '看結果' : '下一包';
    paintTabs();
  }

  function paintTabs() {
    tabs.forEach((t, i) => {
      t.classList.toggle('is-done', !!guesses[bundles[i].id]);
      if (i === idx && end.hidden) t.setAttribute('aria-current', 'step'); else t.removeAttribute('aria-current');
    });
  }

  function go(i, focus = false) {
    idx = i;
    const b = bundles[idx];
    card.hidden = false;
    end.hidden = true;
    count.textContent = `${b.name}：它能照現行規定回答嗎？`;
    tray.set(b.items);
    tray.setFoot(b.foot ? h('span', { html: inlineMd(b.foot) }) : null);
    pick.setItems(CHOICES);
    if (guesses[b.id]) {
      pick.set(guesses[b.id]);
      answer(guesses[b.id]);
    } else {
      pick.set(null);
      fb.say('先猜，再看答案。', 'info');
      nextBtn.hidden = true;
      if (focus) pick.el.querySelector('button')?.focus();
    }
    paintTabs();
  }

  function next() {
    const open = bundles.findIndex((b, i) => i > idx && !guesses[b.id]);
    const anyOpen = bundles.findIndex((b) => !guesses[b.id]);
    if (open >= 0) go(open, true);
    else if (anyOpen >= 0) go(anyOpen, true);
    else showEnd();
  }

  function showEnd() {
    card.hidden = true;
    end.hidden = false;
    const hit = bundles.filter((b) => guesses[b.id] === b.ans).length;
    endNote.say(`<strong>五包猜中 ${hit} 包。</strong>${inlineMd(data.end)}`, 'ok');
    table.replaceChildren(
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, '這一包'), h('th', { scope: 'col' }, '狀況'), h('th', { scope: 'col' }, '答案'), h('th', { scope: 'col' }, '你猜'))),
      h('tbody', {}, bundles.map((b) => h('tr', {},
        h('td', {}, b.name), h('td', {}, b.tag), h('td', {}, NAME[b.ans]),
        h('td', { class: guesses[b.id] === b.ans ? 'is-ok' : 'is-miss' }, guesses[b.id] ? NAME[guesses[b.id]] : '—')))));
    const good = bundles.find((b) => b.ans === 'yes');
    tray.set(good ? good.items : []);
    tray.setFoot(good ? h('span', {}, `能照現行規定回答的，只有「${good.name}」這一包。`) : null);
    tabs.forEach((t) => t.removeAttribute('aria-current'));
    resetBtn.focus();
  }

  function reset() {
    guesses = {};
    store.reset();
    go(0, true);
  }

  go(idx);
}
