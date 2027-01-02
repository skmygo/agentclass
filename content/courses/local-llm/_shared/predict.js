// 「先猜再算」題組：讀者選一題、挑一個答案，馬上看到對不對、為什麼，並由單元的試算工具把那個情況算出來。
// 各單元的 widget 呼叫 predictSet(ctx, {questions, tool})，tool 是單元自己的試算工具（DOM 節點）。
//
// questions[i]：
//   title    題目按鈕上的短名（例：「請求都很長」）
//   q        題目（行內 Markdown）
//   options  [{text, why}]：text 是選項（行內 Markdown），why 是讀者選了它時看到的說明
//   answer   正解索引（從 0 開始）
//   explain  () => HTML 字串：選完（不論對錯）都顯示的共同說明，可以帶工具算出來的數字
//   apply    () => void：讀者作答後，把工具設成這題的情況（選填）
//   panel    這一題專用的工具（DOM 節點，選填；有它時取代共用的 tool）

const CSS = `
.pr { display: grid; gap: .85rem; line-height: 1.6; }
.pr p { margin: 0; }
.pr-q { display: grid; gap: .6rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.pr-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.pr-opts .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; text-align: left; white-space: normal; line-height: 1.45; padding-block: .45rem; }
.pr-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.pr-fb { display: grid; gap: .4rem; }
.pr-fb p + p { margin-top: .35rem; }
.pr-tool { display: grid; gap: .7rem; padding-top: .2rem; }
.pr-tool[hidden] { display: none; }
.pr-toolhead { font-size: .9rem; color: var(--ac-fg-muted); }
.pr-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; flex-wrap: wrap; }
.pr-foot small { font-size: .86rem; color: var(--ac-fg-muted); }
`;

export function predictSet(ctx, { questions, tool = null, toolTitle = '試算工具：拉拉看', intro = null }) {
  const { h, note, choiceGroup, inlineMd } = ctx.lib;
  ctx.css(CSS);
  const n = questions.length;
  const okState = (s) => s && Array.isArray(s.picks) && s.picks.length === n
    && s.picks.every((p) => p === null || (Number.isInteger(p) && p >= 0))
    && Number.isInteger(s.cur) && s.cur >= 0 && s.cur < n;
  const store = ctx.persist('predict', { default: { cur: 0, picks: Array(n).fill(null) }, validate: okState, version: 1 });

  const tabs = choiceGroup(questions.map((q, i) => ({ id: String(i), label: `第 ${i + 1} 題：${q.title}` })), {
    label: '選一題', variant: 'pill', value: String(store.get().cur),
    onChange: (id) => { if (id == null) return; const s = store.get(); store.set({ ...s, cur: Number(id) }); if (s.picks[Number(id)] != null) questions[Number(id)].apply?.(); render(); },
  });
  const qText = h('p', {});
  const opts = h('ul', { class: 'pr-opts', role: 'group', 'aria-label': '選一個答案' });
  const fb = note({ tone: 'info', html: '' });
  const toolHead = h('p', { class: 'pr-toolhead' });
  const toolSlot = h('div', {});
  const toolBox = h('div', { class: 'pr-tool' }, toolHead, toolSlot);
  const count = h('small', {});
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { store.reset(); render(); } }, '全部重來');

  el().append(h('div', { class: 'pr' },
    intro ? h('p', { html: inlineMd(intro) }) : null,
    tabs.el,
    h('div', { class: 'pr-q' }, qText, opts, fb),
    toolBox,
    h('div', { class: 'pr-foot' }, count, reset)));

  function el() { return ctx.el; }

  function pick(i) {
    const s = store.get();
    const picks = s.picks.slice();
    picks[s.cur] = i;
    store.set({ ...s, picks });
    questions[s.cur].apply?.();
    render();
  }

  function render() {
    const { cur, picks } = store.get();
    const q = questions[cur];
    tabs.set(String(cur));
    qText.innerHTML = inlineMd(q.q);
    const p = picks[cur];
    opts.replaceChildren(...q.options.map((o, i) => h('li', {},
      h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': String(p === i), onclick: () => pick(i), html: inlineMd(o.text) }))));
    if (p == null) {
      fb.say('<p>先選一個答案。選完會告訴你對不對，並在下面把這個情況算給你看。</p>', 'info');
    } else {
      const ok = p === q.answer;
      const head = ok ? '<strong>答對了。</strong>' : `<strong>不對。</strong>答案是「${inlineMd(q.options[q.answer].text)}」。`;
      fb.say(`<p>${head}${inlineMd(q.options[p].why)}</p><p>${q.explain()}</p>`, ok ? 'ok' : 'bad');
    }
    const panel = q.panel || tool;
    toolBox.hidden = !panel;
    if (panel && toolSlot.firstChild !== panel) toolSlot.replaceChildren(panel);
    toolHead.textContent = q.panel ? (q.panelTitle || toolTitle) : toolTitle;
    const done = picks.filter((x, i) => x === questions[i].answer).length;
    const tried = picks.filter((x) => x != null).length;
    count.textContent = `答對 ${done}／${n} 題（作答 ${tried} 題）`;
    reset.disabled = tried === 0;
  }

  render();
  // 重新打開頁面時，已作答的那一題把工具設回那個情況
  { const { cur, picks } = store.get(); if (picks[cur] != null) questions[cur].apply?.(); }
  return { render, refresh: () => { const { cur, picks } = store.get(); if (picks[cur] != null) render(); } };
}

// 一根有標籤與數值顯示的拉桿。回傳 {el, input, get(), set(v)}；onInput(v) 在讀者拉動時呼叫。
export function slider(ctx, { label, min, max, step = 1, value, fmt = (v) => String(v), onInput }) {
  const { h } = ctx.lib;
  const id = `pr-${Math.random().toString(36).slice(2, 9)}`;
  const out = h('output', { for: id });
  const input = h('input', { type: 'range', id, min, max, step, value });
  const sync = () => { const v = Number(input.value); out.textContent = fmt(v); input.setAttribute('aria-valuetext', fmt(v)); return v; };
  input.addEventListener('input', () => onInput?.(sync()));
  sync();
  return {
    el: h('div', { class: 'pr-slider' }, h('label', { for: id }, label, '：', out), input),
    input,
    get: () => Number(input.value),
    set: (v) => { input.value = v; sync(); },
  };
}

export const SLIDER_CSS = `
.pr-slider { display: grid; gap: .15rem; }
.pr-slider label { font-size: .94rem; }
.pr-slider output { font-weight: 700; font-variant-numeric: tabular-nums; }
.pr-slider input[type="range"] { width: 100%; min-height: 36px; margin: 0; accent-color: var(--ac-accent); }
.pr-ctrls { display: grid; gap: .55rem 1rem; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); }
.pr-bar { display: grid; gap: .2rem; font-size: .92rem; }
.pr-bar > span { display: flex; justify-content: space-between; gap: .6rem; }
.pr-bar b { font-variant-numeric: tabular-nums; white-space: nowrap; }
.pr-track { position: relative; height: 20px; border-radius: 4px; background: var(--ac-surface); border: 1px solid var(--ac-border-strong); overflow: hidden; }
.pr-track i { position: absolute; top: 0; bottom: 0; left: 0; background: var(--ac-border-strong); }
.pr-track i.pr-a { background: var(--ac-cat-2, var(--ac-accent)); }
.pr-track i.pr-b { background: var(--ac-cat-3, var(--ac-ok)); }
.pr-track i.pr-used { background: var(--ac-accent); opacity: .85; }
.pr-sum { padding: .5rem .75rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.pr-fine { font-size: .84rem; color: var(--ac-fg-muted); }
`;

// 一條橫條：label、右邊的數字、填滿比例 frac（0–1）。回傳 {el, update(valueText, frac)}
export function bar(ctx, label, cls = '') {
  const { h } = ctx.lib;
  const val = h('b', {});
  const fill = h('i', { class: cls });
  return {
    el: h('div', { class: 'pr-bar' }, h('span', {}, h('span', {}, label), val), h('div', { class: 'pr-track', 'aria-hidden': 'true' }, fill)),
    update(text, frac) { val.textContent = text; fill.style.width = `${Math.max(0, Math.min(1, frac)) * 100}%`; },
  };
}
