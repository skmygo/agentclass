// 願望放大器：留著原本那句話，依序補上三個零件（尺度、界線、驗收），做成一張可以複製的願望。
// 每補一句，旁邊的 AI 回覆就跟著變，看得出少了哪個零件、它會怎麼交差。回覆都是示範，不是真的 AI。
// 情境資料在 unit.md 的內嵌 JSON：
// { "scenarios": [{ "id", "label", "weak": "原本那句話", "ai": "只有這句時的回覆", "gap": "這個回覆少了什麼", "use": "做好之後怎麼用",
//     "parts": [三組選項，順序是尺度、界線、驗收；每個選項 { "t": "補的句子", "ai", "gap", "no": true（說了等於沒說的句子）, "v": { "代號": "值" } }] }] }
// 第一組選項的 v 會代進後面的 {代號}，例如 { "v": { "n": "500" } } 搭配「加起來 {n} 張」。
// 情境的 "own": true 表示由讀者自己打原本那句話；"kinds" 是幾個現成的題目，每一題有自己的 weak、ai、gap、parts，讀者自己打的就用情境那一份。
// 讀者自己打的句子什麼都可能是，那一份的選項寫成帶〔〕的填空句；成品裡有〔〕時，說明改成「把〔〕換成你的數字和內容」。

const PARTS = [
  { name: '尺度', ask: '做到什麼程度才算好？' },
  { name: '界線', ask: '什麼不能動到？' },
  { name: '驗收', ask: '做完要給你看什麼？' },
];

const CSS = `
.am { display: grid; gap: .8rem; }
.am p { margin: 0; }
.am .ac-choice__btn, .am .ac-btn { min-height: 44px; }
.am-cols { display: grid; gap: .9rem; }
@container (min-width: 640px) { .am-cols { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start; gap: 1.1rem; } .am-cols.is-solo { grid-template-columns: minmax(0, 1fr); } }
.am-chat { display: grid; gap: .5rem; align-content: start; scroll-margin: 4.5rem 0 1rem; }
.am-kick { font-size: .84rem; color: var(--ac-fg-muted); }
.am-me, .am-ai { padding: .6rem .8rem; border-radius: 14px; font-size: .97rem; line-height: 1.65; color: var(--ac-fg); overflow-wrap: anywhere; }
.am-me { margin-left: 1.5rem !important; border-bottom-right-radius: 4px; background: var(--ac-accent-soft); }
.am-ai { margin-right: 1.5rem !important; border-bottom-left-radius: 4px; border: 1px solid var(--ac-border-strong); background: var(--ac-bg); }
.am-me span { display: block; }
.am-me .is-new { font-weight: 700; }
.am-right { text-align: right; }
.am .ac-wnote { margin: 0; line-height: 1.6; }
.am-own { display: grid; gap: .5rem; }
.am-own label { font-weight: 600; }
.am textarea { box-sizing: border-box; width: 100%; padding: .6rem .75rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: 1rem; line-height: 1.7; resize: vertical; }
.am textarea:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.am-tries { display: flex; flex-wrap: wrap; gap: .4rem; }
.am-parts { display: grid; gap: .5rem; margin: 0; padding: 0; list-style: none; }
.am-part { margin: 0; padding: .6rem .7rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); }
.am-part.is-open { border-color: var(--ac-accent); }
.am-part.is-wait { border-style: dashed; }
.am-part.is-wait .am-part__h { color: var(--ac-fg-muted); font-weight: 400; }
.am-part__h { display: flex; flex-wrap: wrap; align-items: center; gap: .2rem .5rem; font-weight: 700; line-height: 1.5; color: var(--ac-fg); }
.am-part__h span { font-weight: 400; font-size: .92rem; color: var(--ac-fg-muted); }
.am-no { flex: none; display: grid; place-items: center; width: 1.45rem; height: 1.45rem; border-radius: 50%; background: var(--ac-surface-2); color: var(--ac-fg); font-size: .82rem; font-style: normal; font-weight: 700; }
.is-open .am-no { background: var(--ac-accent); color: var(--ac-accent-fg); }
.is-done .am-no { background: var(--ac-ok-soft); color: var(--ac-ok); }
.am-change { flex: none; min-height: 44px; margin: -.6rem 0 -.6rem auto; padding: 0 .5rem; border: 0; background: none; color: var(--ac-accent); font: inherit; font-size: .9rem; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.am-change:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 1px; border-radius: 3px; }
.am-opts { display: grid; gap: .4rem; margin-top: .5rem; }
.am-opt { min-height: 44px; padding: .45rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .97rem; line-height: 1.5; text-align: left; cursor: pointer; }
@media (hover: hover) { .am-opt:not([aria-disabled]):hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); } }
.am-opt:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.am-opt[aria-disabled="true"] { border-style: dashed; color: var(--ac-fg-muted); text-decoration: line-through; cursor: not-allowed; background: transparent; }
.am-opt[aria-current="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.am-out { display: grid; gap: .5rem; }
.am-out h4 { margin: 0; font-size: 1.1rem; color: var(--ac-fg); }
.am-out h4:focus { outline: none; }
.am-acts { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
.am-said { font-size: .92rem; color: var(--ac-fg-muted); }
.am-foot { display: flex; justify-content: flex-end; }
`;

const end = (t) => (/[。！？!?.]$/.test(t) ? t : `${t}。`);

export function mount(el, ctx) {
  const { h, choiceGroup, note, copyText } = ctx.lib;
  ctx.css(CSS);
  const list = ctx.data?.scenarios || [];
  if (!list.length) throw new Error('願望放大器沒有資料（內嵌 JSON 的 scenarios）');

  // 存檔：每個情境選了哪三句（picks）、自己打的那句（weak）、選了哪個現成題目（kind）、自己改過的成品（text）
  const sigOf = (s) => [s, ...(s.kinds || [])].map((x) => `${x.id}:${x.parts.map((p) => p.length).join('')}`).join('|');
  const sig = list.map(sigOf).join('|');
  const fresh = () => ({ picks: [null, null, null], weak: '', kind: null, text: null });
  const store = ctx.persist('amplify', {
    default: { sig, cur: list[0].id, s: {} },
    validate: (v) => v?.sig === sig && list.some((x) => x.id === v.cur) && typeof v.s === 'object',
  });
  const prog = () => { const st = store.get(); return (st.s[st.cur] ||= fresh()); };
  // 現在這件事；選了現成題目的話，就換成那一題的回覆和選項
  const scen = () => { const s = list.find((x) => x.id === store.get().cur); return { ...s, ...s.kinds?.find((k) => k.id === prog().kind), own: s.own }; };
  const weakOf = (s) => (s.own ? prog().weak : s.weak);
  const picked = (s, i) => (prog().picks[i] == null ? null : s.parts[i][prog().picks[i]]);
  const fill = (s, t) => Object.entries(picked(s, 0)?.v || {}).reduce((x, [k, v]) => x.replaceAll(`{${k}}`, v), t);
  const isDone = (s) => prog().picks.every((x) => x != null) && !!weakOf(s);
  // 願望的每一行：原本那句，加上三個零件（還沒選的是 null）
  const linesOf = (s) => [end(weakOf(s)), ...s.parts.map((_, i) => (picked(s, i) ? fill(s, picked(s, i).t) : null))];
  const compose = (s) => linesOf(s).filter(Boolean).join('\n');

  let change = null;       // 正在改第幾個零件（「換一句」）
  let bad = null;          // 剛按到「說了等於沒說」的句子：{ part, opt }
  let tried = new Set();   // 這個零件已經試過、沒用的句子
  let fresh3 = null;       // 剛補上的是第幾個零件（加粗）
  let kept = '';           // 換一句時，找不到原本那句（讀者改過了）的零件名稱

  const pick = choiceGroup(list.map((s) => ({ id: s.id, label: s.label })), { label: '選一件事', value: store.get().cur, onChange: (id) => { store.get().cur = id; store.save(); settle(); render(); } });
  const chat = h('div', { class: 'am-chat', 'aria-live': 'polite' });
  const parts = h('ol', { class: 'am-parts' });
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.get().s[store.get().cur] = fresh(); store.save(); settle(); render(); focusNext(); } }, '這一張重來');
  const cols = h('div', { class: 'am-cols' }, chat, parts);
  el.append(h('div', { class: 'am' }, pick.el, cols, h('div', { class: 'am-foot' }, reset)));

  function settle() { change = null; bad = null; tried = new Set(); fresh3 = null; kept = ''; }
  const openPart = (s) => (change != null ? change : weakOf(s) ? prog().picks.findIndex((x) => x == null) : -1);

  // 現在這個願望，AI 會怎麼回
  function reply(s) {
    if (bad) return { ...s.parts[bad.part][bad.opt], tone: 'bad' };
    let last = null;
    for (let i = 0; i < 3 && picked(s, i); i++) last = { ...picked(s, i), tone: i === 2 ? 'ok' : 'warn' };
    return last || { ai: s.ai, gap: s.gap, tone: 'warn' };
  }

  function bubbles(s) {
    const r = reply(s);
    return [
      h('p', { class: 'am-kick' }, 'AI 可能會這樣回（示範）'),
      h('p', { class: 'am-ai' }, fill(s, r.ai)),
      note({ tone: r.tone, text: fill(s, r.gap), live: false }),
    ];
  }

  function renderChat(s) {
    if (s.own && !prog().weak) { chat.replaceChildren(ownForm(s)); return; }
    if (isDone(s) && change == null) { chat.replaceChildren(output(s), ...bubbles(s)); grow(); return; }
    const lines = linesOf(s);
    if (bad) lines[bad.part + 1] = fill(s, s.parts[bad.part][bad.opt].t);
    const mark = bad ? bad.part : fresh3;
    chat.replaceChildren(
      h('p', { class: 'am-kick am-right' }, '你對 AI 說'),
      h('p', { class: 'am-me' }, lines.map((t, i) => (t ? h('span', { class: i && i - 1 === mark ? 'is-new' : null }, t) : null))),
      ...bubbles(s));
  }

  function ownForm(s) {
    const box = h('textarea', { rows: '2', maxlength: '150', id: `am-own-${Math.random().toString(36).slice(2, 7)}`, placeholder: '例如：幫我改這封要寄給教授的信' });
    const msg = h('p', { class: 'am-said', role: 'status' });
    const go = (t, kind = null) => {
      const v = t.trim().replace(/\s+/g, ' ');
      if (!v) { msg.textContent = '先打一句你平常會說的話，或點一個現成的。'; box.focus(); return; }
      Object.assign(prog(), { weak: v, kind }); store.save(); settle(); render(); focusNext();
    };
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); go(box.value); } });
    return h('div', { class: 'am-own' },
      h('p', { class: 'am-kick' }, '點一個現成的，選項會跟著換：'),
      h('div', { class: 'am-tries' }, (s.kinds || []).map((k) => h('button', { type: 'button', class: 'ac-btn', onclick: () => go(k.weak, k.id) }, k.label))),
      h('label', { for: box.id }, '或自己打一句，今天想請 AI 做的事：'), box,
      h('div', { class: 'am-acts' }, h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => go(box.value) }, '用這一句'), msg));
  }

  let area = null;
  const grow = () => { if (area?.isConnected) { area.style.height = 'auto'; area.style.height = `${area.scrollHeight + 2}px`; } };
  function output(s) {
    area = h('textarea', { 'aria-label': '做好的願望，可以直接改字', rows: '5', oninput: () => { prog().text = area.value; store.save(); grow(); } });
    area.value = prog().text?.trim() ? prog().text : compose(s);
    const said = h('p', { class: 'am-said', role: 'status' }, kept ? `你改過「${kept}」那一句，我沒有動它。新的一句加在最後一行，兩句留一句就好。` : '');
    const copy = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: async () => {
      if (!area.value.trim()) { said.textContent = '框裡是空的，沒有東西可以複製。按「這一張重來」，或自己打一句。'; return; }
      const ok = await copyText(area.value);
      said.textContent = ok ? '複製好了，去貼給你的 AI。' : '沒辦法自動複製，請選取上面的字再複製。';
    } }, '複製這張願望');
    return h('div', { class: 'am-out' },
      h('h4', { tabindex: '-1' }, '你的願望做好了'), area,
      h('div', { class: 'am-acts' }, copy, said),
      h('p', { class: 'am-said' }, `${area.value.includes('〔') ? '把〔〕換成你的數字和內容，框裡的字都可以直接改。' : '框裡的字可以直接改。'}${s.use}`));
  }

  function renderParts(s) {
    const p = prog();
    const open = openPart(s);
    parts.replaceChildren(...PARTS.map((part, i) => {
      const done = p.picks[i] != null;
      const isOpen = i === open;
      const opts = isOpen ? h('div', { class: 'am-opts' }, s.parts[i].map((o, k) => h('button', {
        type: 'button', class: 'am-opt', 'aria-disabled': tried.has(k) ? 'true' : null, 'aria-current': p.picks[i] === k ? 'true' : null, onclick: () => choose(i, k),
      }, fill(s, o.t)))) : null;
      const again = done && !isOpen ? h('button', { type: 'button', class: 'am-change', 'aria-label': `${part.name}：換一句`, onclick: () => { settle(); change = i; render(); focusNext(); } }, '換一句') : null;
      return h('li', { class: `am-part ${isOpen ? 'is-open' : done ? 'is-done' : 'is-wait'}` },
        h('p', { class: 'am-part__h' }, h('i', { class: 'am-no', 'aria-hidden': 'true' }, done && !isOpen ? '✓' : String(i + 1)), part.name, h('span', {}, isOpen ? `${part.ask}選一句` : done ? '已經補上' : part.ask), again), opts);
    }));
  }

  function choose(i, k) {
    const s = scen();
    const o = s.parts[i][k];
    if (tried.has(k)) return;
    if (o.no) {
      bad = { part: i, opt: k };
      tried.add(k);
      render();
      const left = parts.querySelectorAll('.is-open .am-opt:not([aria-disabled])');
      left[0]?.focus({ preventScroll: true });
      show();
      return;
    }
    const p = prog();
    const before = p.text?.trim() ? linesOf(s) : null;
    p.picks[i] = k;
    let missed = '';
    if (before) {   // 讀者改過字：只換掉變動的那幾句。要換的那一句也被他改過（找不到原句）的話，不刪他的字，把新的一句加在最後
      linesOf(s).forEach((t, n) => {
        if (t === before[n]) return;
        if (p.text.includes(before[n])) p.text = p.text.replace(before[n], () => t);
        else if (n === i + 1 && !p.text.includes(t)) { p.text = `${p.text.trimEnd()}\n${t}`; missed = PARTS[i].name; }
      });
    } else p.text = null;
    store.save();
    settle();
    fresh3 = i;
    kept = missed;
    render();
    focusNext();
  }

  // 按完之後：焦點移到下一個要按的地方，並把 AI 的回覆留在畫面裡
  function focusNext() {
    const s = scen();
    const to = s.own && !prog().weak ? chat.querySelector('textarea')
      : openPart(s) >= 0 ? parts.querySelector('.is-open .am-opt:not([aria-disabled])') : chat.querySelector('h4');
    to?.focus({ preventScroll: true });
    show();
  }
  function show() {
    const top = chat.getBoundingClientRect().top;
    if (top < 60 || top > innerHeight - 200) chat.scrollIntoView({ block: 'start' });
  }

  function render() {
    const s = scen();
    parts.hidden = !!(s.own && !prog().weak);
    cols.classList.toggle('is-solo', parts.hidden);
    renderChat(s);
    renderParts(s);
    reset.disabled = !prog().weak && prog().picks.every((x) => x == null);
  }
  ctx.onResize(grow);
  render();
}
