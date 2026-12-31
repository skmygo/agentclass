// 只能說三句，你選哪三句：讀者替「網站壞了，幫我修」補三句話，看四關還剩哪幾關有可能。
// 內容放在 <ac-widget> 內嵌的 JSON（ctx.data）：
// {
//   "ask": "網站壞了，幫我修。",
//   "scenarios": [{ "id", "label", "intro": "情況（行內 Markdown）",
//     "facts": [{ "id", "t": "可以說的一句話", "out": ["door", …]（這句排除的關）, "lead": true（指出該從哪裡看起，選填）, "why": "選了之後的說明" }],
//     "win": "剩一關而且有方向時的總結" }]
// }
// 三句說完：剩一關又有方向（lead）→ 完成；剩一關但沒方向、或還剩好幾關 → 提示換掉哪一種。選擇存在讀者的瀏覽器（鍵 clues）。
import { GATES, gateStrip } from '../../_shared/gates.js';

const MAX = 3;
const CSS = `
.cl { display: grid; gap: .8rem; }
.cl-intro { margin: 0; line-height: 1.7; }
.cl-h { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: .3rem .8rem; margin: 0; font-weight: 700; }
.cl-h span { font-size: .85rem; font-weight: 400; color: var(--ac-fg-muted); }
.cl-list { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.cl-list li { margin: 0; }
.cl-f { display: flex; gap: .6rem; align-items: flex-start; width: 100%; min-height: 44px; padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .95rem; line-height: 1.55; text-align: left; cursor: pointer; }
.cl-f::before { content: ""; flex: none; width: 1.05rem; height: 1.05rem; margin-top: .2rem; border: 2px solid var(--ac-border-strong); border-radius: 4px; background: var(--ac-bg-elev); }
.cl-f[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.cl-f[aria-pressed="true"]::before { border-color: var(--ac-accent); background: var(--ac-accent); box-shadow: inset 0 0 0 2px var(--ac-bg-elev); }
@media (hover: hover) { .cl-f:hover:not([aria-disabled="true"]) { border-color: var(--ac-accent); } }
.cl-f:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); border-color: var(--ac-accent); }
.cl-f[aria-disabled="true"] { opacity: .6; cursor: not-allowed; }
.cl-why { margin: .25rem 0 .2rem 1.75rem; font-size: .88rem; line-height: 1.6; color: var(--ac-fg-muted); }
.cl-why b { color: var(--ac-fg); }
.cl .ac-wnote { margin: 0; }
.cl .ac-btn { min-height: 44px; }
.cl .ac-choice__btn { min-height: 44px; }
`;
const NAMES = Object.fromEntries(GATES.map((g) => [g.id, g.name]));
const join = (ids) => ids.map((id) => NAMES[id]).join('、');

/** 選了這些句子之後，還有可能的關、有沒有方向 */
export function judge(facts, picked) {
  const chosen = facts.filter((f) => picked.includes(f.id));
  const out = new Set(chosen.flatMap((f) => f.out || []));
  return { left: GATES.map((g) => g.id).filter((id) => !out.has(id)), lead: chosen.some((f) => f.lead) };
}

export function mount(el, ctx) {
  const { h, inlineMd, choiceGroup, note } = ctx.lib;
  const data = ctx.data || {};
  const list = data.scenarios || [];
  if (!list.length) throw new Error('線索互動沒有資料（內嵌 JSON 的 scenarios）');
  ctx.css(CSS);

  const store = ctx.persist('clues', {
    default: { cur: list[0].id, picked: {} },
    validate: (v) => list.some((s) => s.id === v?.cur) && typeof v.picked === 'object' && v.picked !== null
      && list.every((s) => !v.picked[s.id] || (Array.isArray(v.picked[s.id]) && v.picked[s.id].length <= MAX
        && v.picked[s.id].every((id) => s.facts.some((f) => f.id === id)))),
  });
  const scen = () => list.find((s) => s.id === store.get().cur);
  const picked = () => store.get().picked[store.get().cur] || [];

  const tabs = choiceGroup(list.map((s) => ({ id: s.id, label: s.label })), {
    label: '選一個情況', value: store.get().cur, onChange: (id) => { store.get().cur = id; store.save(); build(); },
  });
  const intro = h('p', { class: 'cl-intro' });
  const left = h('span', { 'aria-live': 'polite' });
  const strip = gateStrip(ctx, { road: false, label: '四關裡還有可能的' });
  const quota = h('span', { 'aria-live': 'polite' });
  const facts = h('ul', { class: 'cl-list' });
  const fb = note({ tone: 'info' });
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.get().picked[store.get().cur] = []; store.save(); render(); rows[0]?.b.focus({ preventScroll: true }); } }, '這一題重選');
  el.append(h('div', { class: 'cl' }, tabs.el, intro,
    h('p', { class: 'cl-h' }, '卡在哪一關？', left), strip.el,
    h('p', { class: 'cl-h' }, '再補三句話', quota), facts, fb, h('div', {}, reset)));

  let rows = [];
  function build() {
    const s = scen();
    intro.innerHTML = inlineMd(s.intro);
    rows = s.facts.map((f) => {
      const why = h('p', { class: 'cl-why', hidden: true });
      const b = h('button', { type: 'button', class: 'cl-f', 'aria-pressed': 'false', onclick: () => toggle(f.id) }, h('span', { html: inlineMd(f.t) }));
      return { f, b, why, li: h('li', {}, b, why) };
    });
    facts.replaceChildren(...rows.map((r) => r.li));
    render();
  }

  function toggle(id) {
    const s = store.get();
    const cur = picked();
    if (cur.includes(id)) s.picked[s.cur] = cur.filter((x) => x !== id);
    else if (cur.length < MAX) s.picked[s.cur] = [...cur, id];
    else { fb.say('已經說了三句。先取消一句，才能換。', 'warn'); return; }
    store.save();
    render();
  }

  function render() {
    const s = scen();
    const p = picked();
    const r = judge(s.facts, p);
    const full = p.length === MAX;
    strip.set(Object.fromEntries(GATES.map((g) => [g.id, r.left.includes(g.id) ? 'maybe' : 'out'])));
    left.textContent = `還有 ${r.left.length} 關有可能`;
    quota.textContent = `說了 ${p.length}／${MAX} 句`;
    reset.disabled = !p.length;
    for (const { f, b, why } of rows) {
      const on = p.includes(f.id);
      b.setAttribute('aria-pressed', String(on));
      if (full && !on) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
      why.hidden = !on;
      if (on) {
        const tag = f.out?.length ? `排除${join(f.out)}。` : f.lead ? '指出方向。' : '沒有縮小範圍。';
        why.innerHTML = `<b>${tag}</b>${inlineMd(f.why)}`;
      }
    }
    if (!full) fb.say(p.length ? '' : `現在 AI 只知道：「${data.ask || '網站壞了，幫我修。'}」四關都有可能。`, 'info');
    else if (r.left.length === 1 && r.lead) fb.say(`<strong>只剩「${NAMES[r.left[0]]}」，也有方向了。</strong>${inlineMd(s.win)}`, 'ok');
    else if (r.left.length === 1) fb.say(`<strong>只剩「${NAMES[r.left[0]]}」。</strong>還可以更快：有沒有哪一句說得出最近改過什麼？把沒幫上忙的那句換掉。`, 'info');
    else fb.say(`<strong>還剩 ${r.left.length} 關：${join(r.left)}。</strong>AI 還是得一關一關查。把沒幫上忙的那句換掉試試。`, 'warn');
  }
  build();
}
