// 回到這一版，還是只拿掉這一次？讀者選做法和版本，組成一句交代，再看菜單剩下什麼。
// 內容照四個版本的改動算出來；兩種做法的結果都用同一份菜單在 git 2.49.1 跑過（見課程 NOTES.md）。
import { PAGE_CSS, page } from '../../_shared/page.js';

const VERS = [
  { id: 'latte', day: '星期一', name: '拿鐵改成 85 元', kept: '拿鐵 85 元', lost: '拿鐵變回 80 元' },
  { id: 'brown', day: '星期二', name: '黑糖拿鐵上架', kept: '黑糖拿鐵還在', lost: '黑糖拿鐵不見了' },
  { id: 'phone', day: '星期三', name: '換成新電話', kept: '還是新電話', lost: '電話變回舊號碼' },
  { id: 'close', day: '星期四', name: '貼出 12/25 公休', kept: '公休公告還在', lost: '公休公告不見了' },
];
const TASKS = [
  { id: 'brown', label: '黑糖缺貨', say: '黑糖缺貨，黑糖拿鐵先下架。其他三件事都要留著。', want: ['latte', 'phone', 'close'], win: '只有黑糖拿鐵不見了，其他都還在。' },
  { id: 'trial', label: '試做全不要', say: '星期二到星期四都只是試做，老闆說通通不要，回到星期一那時候。', want: ['latte'], win: '星期一以後的改動全部不要，這時候「回到那一版」最省事。' },
  { id: 'phone', label: '電話給錯了', say: '星期三給 AI 的新電話，是你抄錯了，舊號碼才對。其他都要留著。', want: ['latte', 'brown', 'close'], win: '電話變回舊號碼，其他都還在。' },
];
const OPS = [{ id: 'back', label: '回到這一版' }, { id: 'drop', label: '只拿掉這一次' }];

const CSS = `
.rw-cols { display: grid; grid-template-columns: minmax(0, 1fr); gap: .75rem; }
@container (min-width: 600px) { .rw-cols { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1rem; align-items: start; } }
.rw-step { display: grid; grid-template-columns: minmax(0, 1fr); gap: .4rem; }
.rw-step .ac-choice--seg { justify-self: start; }
.rw-vers .ac-choice { flex-direction: column; gap: 0; }
.rw-vers .ac-choice__btn { position: relative; width: 100%; margin: 0 0 .4rem; padding-left: 2rem; border-radius: var(--ac-radius-sm); font-size: .925rem; }
.rw-vers .ac-choice__btn::before { content: ""; position: absolute; left: .75rem; top: calc(50% - .35rem); width: .7rem; height: .7rem; border-radius: 50%; border: 2px solid var(--ac-accent); background: var(--ac-bg); }
.rw-vers .ac-choice__btn[aria-pressed="true"]::before { border-color: var(--ac-accent-fg); background: var(--ac-accent-fg); }
.rw-vers .ac-choice__btn:not(:last-child)::after { content: ""; position: absolute; left: calc(.75rem + .35rem - 1px); top: calc(50% + .45rem); height: calc(100% - .5rem); width: 2px; background: var(--ac-border-strong); z-index: 1; }
.rw-vers .ac-choice__badge { margin-left: auto; font-size: .75rem; }
.rw-line { padding: .55rem .75rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); line-height: 1.6; }
`;

export function mount(el, ctx) {
  const { h, choiceGroup, note } = ctx.lib;
  ctx.css(PAGE_CSS);
  ctx.css(CSS);
  const store = ctx.persist('rewind', {
    default: { task: 'brown', op: 'back', ver: 'latte', ran: false, done: [] },
    validate: (v) => TASKS.some((t) => t.id === v?.task) && OPS.some((o) => o.id === v.op) && VERS.some((x) => x.id === v.ver) && Array.isArray(v.done),
  });
  const S = () => store.get();
  const task = () => TASKS.find((t) => t.id === S().task);
  const at = () => VERS.findIndex((v) => v.id === S().ver);
  // 照目前選的做法，哪些改動會留下來
  const left = () => VERS.filter((v, i) => (S().op === 'back' ? i <= at() : i !== at())).map((v) => v.id);
  const line = () => { const v = VERS[at()]; return S().op === 'back' ? `把菜單改回${v.day}『${v.name}』那一版。` : `只拿掉${v.day}『${v.name}』那一次改動，其他都要留。`; };

  const change = (k) => (id) => { S()[k] = id; S().ran = false; store.save(); render(); };
  const tItems = () => TASKS.map((t) => ({ id: t.id, label: t.label, badge: S().done.includes(t.id) ? '完成' : null }));
  const vItems = (keep) => VERS.map((v) => ({ id: v.id, label: `${v.day}：${v.name}`, badge: keep && !keep.includes(v.id) ? '拿掉了' : null }));
  const pickT = choiceGroup(tItems(), { label: '選一個狀況', value: S().task, onChange: change('task') });
  const pickV = choiceGroup(vItems(), { label: '選一個版本', value: S().ver, onChange: change('ver') });
  const pickO = choiceGroup(OPS, { label: '選一種做法', value: S().op, variant: 'seg', onChange: change('op') });
  const say = h('p');
  const words = h('p', { class: 'rw-line', 'aria-live': 'polite' });
  const run = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => {
    S().ran = true;
    if (ok() && !S().done.includes(S().task)) S().done.push(S().task);
    store.save();
    render();
    fb.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  } }, '照這句話做');
  const view = h('div');
  const fb = note({ tone: 'info' });
  const next = h('button', { type: 'button', class: 'ac-btn' });
  el.append(h('div', { class: 'cf-w' }, pickT.el, say,
    h('div', { class: 'rw-cols' },
      h('div', { class: 'cf-w' },
        h('div', { class: 'rw-step rw-vers' }, h('p', { class: 'cf-k' }, '1. 挑一個存過的版本'), pickV.el),
        h('div', { class: 'rw-step' }, h('p', { class: 'cf-k' }, '2. 要它怎麼做'), pickO.el),
        h('div', { class: 'rw-step' }, h('p', { class: 'cf-k' }, '3. 你對 AI 說的話'), words),
        h('div', { class: 'cf-acts' }, run)),
      h('div', { class: 'cf-w' }, view, fb, h('div', { class: 'cf-acts' }, next)))));

  const ok = () => { const a = left(); const w = task().want; return a.length === w.length && w.every((x) => a.includes(x)); };

  function menu(keep, ran) {
    const has = (id) => keep.includes(id);
    // 本來就要拿掉的，標「拿掉了」；不該動卻動到的，用紅色標
    const row = (id, on, off) => (has(id) ? on : task().want.includes(id) ? off : { ...off, s: id === 'phone' ? 'new' : 'off', tag: id === 'phone' ? '改回來了' : '拿掉了' });
    return page(h, { where: ran ? '照做之後的菜單' : '現在的菜單', tone: ran ? (ok() ? 'ok' : 'bad') : null, lines: [
      { t: '每天 8:00 到 18:00' },
      row('close', { t: '12/25 公休一天' }, { t: '12/25 公休一天', s: 'gone', tag: '不見了' }),
      { t: '美式', p: '60 元' },
      row('latte', { t: '拿鐵', p: '85 元' }, { t: '拿鐵', p: '80 元', s: 'bad', tag: '變回舊價' }),
      row('brown', { t: '黑糖拿鐵', p: '95 元' }, { t: '黑糖拿鐵', p: '95 元', s: 'gone', tag: '不見了' }),
      { t: '摩卡', p: '90 元' },
      { t: '熱可可', p: '70 元' },
      row('phone', { t: '電話（新號碼）' }, { t: '電話（舊號碼）', s: 'bad', tag: '變回舊的' }),
    ] });
  }

  function render() {
    const { ran } = S();
    const t = task();
    const keep = ran ? left() : VERS.map((v) => v.id);
    pickT.setItems(tItems()); pickT.set(t.id);
    const hadFocus = pickV.el.contains(document.activeElement);
    pickV.setItems(vItems(ran ? keep : null)); pickV.set(S().ver);
    if (hadFocus) pickV.el.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    pickO.set(S().op);
    say.replaceChildren(h('strong', {}, '狀況：'), t.say);
    words.textContent = `「${line()}」`;
    view.replaceChildren(menu(keep, ran));
    next.hidden = true;
    if (!ran) { fb.say('先猜：照這句話做，菜單會剩下什麼？猜好了再按。', 'info'); return; }
    if (ok()) {
      fb.say(`<strong>就是這樣。</strong>${t.win}`, 'ok');
      const n = TASKS.find((x) => !S().done.includes(x.id));
      next.hidden = !n;
      if (n) { next.textContent = `下一個狀況：${n.label}`; next.onclick = () => { change('task')(n.id); pickT.el.scrollIntoView({ block: 'nearest' }); }; }
      return;
    }
    const lost = VERS.filter((v) => t.want.includes(v.id) && !keep.includes(v.id)).map((v) => v.lost);
    const stay = VERS.filter((v) => !t.want.includes(v.id) && keep.includes(v.id)).map((v) => v.kept);
    const same = keep.length === VERS.length;
    fb.say(`<strong>不是你要的。</strong>${same ? '回到最新的一版，等於什麼都沒變。' : ''}${lost.length ? `不該動的動到了：${lost.join('、')}。` : ''}${!same && stay.length ? `該拿掉的還在：${stay.join('、')}。` : ''}換個版本或做法再試。`, 'bad');
  }
  render();
}
