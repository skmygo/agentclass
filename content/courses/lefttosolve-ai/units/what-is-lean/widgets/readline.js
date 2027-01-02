// 讀懂一行 Lean：把 Left to Solve 一題開放問題（oeis-a004642）的 Lean 敘述拆成幾段，讀者逐段點開翻成中文；
// 全部讀完後先選整句白話，再揭曉。片段與翻譯放在 <ac-widget> 內嵌的 JSON：
//   { "code": [[片段…], [片段…]],  每一行是字串（原樣顯示）或 {"seg": id, "t": 顯示文字}
//     "segs": [{id, code, zh, sym}]（讀的順序）, "ask": {q, options: [{t, ok}], answer} }

const CSS = `
.rl { display: grid; gap: .7rem; }
.rl { min-width: 0; }
.rl-code { margin: 0; padding: .7rem .75rem; border-radius: var(--ac-radius); background: var(--ac-code-bg); color: var(--ac-code-fg); font: 1.02rem/2.3 var(--ac-font-mono); white-space: normal; overflow-wrap: anywhere; }
.rl-line { display: block; }
.rl-line + .rl-line { padding-left: 2ch; }
.rl-seg { display: inline-block; font: inherit; line-height: 1.5; color: inherit; background: var(--ac-mark-soft); border: 1px dashed var(--ac-border-strong); border-radius: 6px; padding: .05rem .35rem; margin: 0 .05rem; cursor: pointer; white-space: nowrap; min-height: 44px; margin-block: .1rem; }
.rl-seg:hover { border-style: solid; border-color: var(--ac-accent); }
.rl-seg:focus-visible { outline: 2px solid var(--ac-focus-ring); outline-offset: 2px; }
.rl-seg.is-done { background: var(--ac-ok-soft); border: 1px solid var(--ac-ok); }
.rl-seg[aria-pressed="true"] { background: var(--ac-accent-soft); border: 2px solid var(--ac-accent); }
.rl-bar .ac-btn { min-height: 44px; }
.rl-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .4rem .8rem; }
.rl-prog { font-size: .9rem; color: var(--ac-fg-muted); }
.rl-prog strong { color: var(--ac-fg); }
.rl-detail { border: 1px solid var(--ac-border-strong); border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); padding: .55rem .75rem; background: var(--ac-bg); display: grid; gap: .3rem; }
.rl-detail p { margin: 0; }
.rl-detail .rl-zh { font-size: 1.08rem; font-weight: 700; }
.rl-detail .rl-sym { font-size: .92rem; color: var(--ac-fg-muted); }
.rl-trans { margin: 0; padding: 0; list-style: none; display: grid; gap: .3rem; }
.rl-trans li { display: grid; grid-template-columns: minmax(7.5rem, auto) 1fr; gap: .2rem .7rem; align-items: baseline; padding: .3rem .5rem; border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.rl-trans code { white-space: nowrap; }
.rl-trans .rl-q { color: var(--ac-fg-subtle); letter-spacing: .1em; }
@container (max-width: 420px) { .rl-trans li { grid-template-columns: 1fr; } }
.rl-ask { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); padding: .6rem .7rem; display: grid; gap: .45rem; background: var(--ac-surface); }
.rl-ask p { margin: 0; }
.rl-opts { display: grid; gap: .4rem; }
.rl-opts .ac-btn { justify-content: flex-start; text-align: left; white-space: normal; height: auto; min-height: 44px; padding-top: .4rem; padding-bottom: .4rem; }
.rl-opts .ac-btn[data-mark="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); color: var(--ac-fg); opacity: 1; }
.rl-opts .ac-btn[data-mark="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); color: var(--ac-fg); opacity: 1; }
`;

export function mount(el, ctx) {
  const { h, inlineMd, escapeHtml, note } = ctx.lib;
  ctx.css(CSS);
  const data = ctx.data || {};
  const segs = Array.isArray(data.segs) ? data.segs.filter((s) => s && s.id && s.code && s.zh) : [];
  const code = Array.isArray(data.code) ? data.code : [];
  const askData = data.ask;
  if (!segs.length || !code.length || !askData?.options?.length) throw new Error('缺少內嵌 JSON（code、segs、ask）');
  const byId = Object.fromEntries(segs.map((s) => [s.id, s]));
  const sig = segs.map((s) => s.id).join('|');

  const store = ctx.persist('v1', {
    default: { sig, seen: [], cur: null, pick: null },
    validate: (v) => v && v.sig === sig && Array.isArray(v.seen),
  });
  let st = { ...store.get() };
  const save = () => store.set(st);

  // ---- 程式碼：可點的片段
  const segBtns = [];
  const pre = h('div', { class: 'rl-code', role: 'group', 'aria-label': 'oeis-a004642 的 Lean 敘述（片段可以點）' });
  for (const line of code) {
    const row = h('span', { class: 'rl-line' });
    for (const part of line) {
      if (typeof part === 'string') { row.append(part); continue; }
      const s = byId[part.seg];
      if (!s) continue;
      const b = h('button', { type: 'button', class: 'rl-seg', 'data-seg': s.id, 'aria-label': `片段 ${part.t}`, onclick: () => open(s.id, true) }, part.t);
      segBtns.push(b);
      row.append(b);
    }
    pre.append(row);
  }

  const prog = h('div', { class: 'rl-prog', 'aria-live': 'polite' });
  const nextBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary', onclick: () => { const n = segs.find((s) => !st.seen.includes(s.id)); if (n) open(n.id, true); } }, '下一段 →');
  const resetBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { st = { sig, seen: [], cur: null, pick: null }; store.reset(); render(); segBtns[0]?.focus(); } }, '重來');
  const detail = h('div', { class: 'rl-detail', 'aria-live': 'polite' });
  const trans = h('ol', { class: 'rl-trans', 'aria-label': '逐段翻譯' });
  const ask = h('div', { class: 'rl-ask' });
  el.append(h('div', { class: 'rl' },
    pre,
    h('div', { class: 'rl-bar' }, prog, h('div', { style: { display: 'flex', gap: '.4rem' } }, nextBtn, resetBtn)),
    detail, h('p', { style: { margin: 0, fontWeight: 600 } }, '逐段翻譯（照中文的閱讀順序）'), trans, ask));

  function open(id, focusSeg) {
    st.cur = id;
    if (!st.seen.includes(id)) st.seen = [...st.seen, id];
    save();
    render();
    if (focusSeg) el.querySelector(`.rl-seg[data-seg="${id}"]`)?.focus({ preventScroll: true });
  }

  function render() {
    const seen = new Set(st.seen);
    for (const b of segBtns) {
      const id = b.dataset.seg;
      b.classList.toggle('is-done', seen.has(id));
      b.setAttribute('aria-pressed', String(st.cur === id));
    }
    prog.innerHTML = `已讀懂 <strong>${seen.size}</strong>／${segs.length} 段${seen.size < segs.length ? '：點虛線框起來的片段，或按「下一段」' : '：全部讀完了'}`;
    nextBtn.hidden = seen.size >= segs.length;

    const s = st.cur && byId[st.cur];
    if (s) {
      detail.replaceChildren(
        h('p', {}, h('code', {}, s.code)),
        h('p', { class: 'rl-zh' }, s.zh),
        s.sym ? h('p', { class: 'rl-sym', html: inlineMd(s.sym) }) : '',
      );
    } else {
      detail.replaceChildren(h('p', {}, '從第一段 ', h('code', {}, segs[0].code), ' 開始：點它，看它翻成中文是什麼意思。'));
    }

    trans.replaceChildren(...segs.map((x) => h('li', {},
      h('code', {}, x.code),
      seen.has(x.id) ? h('span', {}, x.zh) : h('span', { class: 'rl-q', 'aria-label': '還沒讀' }, '？？？'))));

    // 整句白話：全部讀完才出現
    if (seen.size < segs.length) {
      ask.hidden = true;
      return;
    }
    ask.hidden = false;
    const picked = st.pick;
    const fb = note({ tone: 'info' });
    fb.hidden = true;
    const opts = h('div', { class: 'rl-opts', role: 'group', 'aria-label': '整句的意思' }, askData.options.map((o, i) => {
      const b = h('button', { type: 'button', class: 'ac-btn', disabled: picked != null, html: inlineMd(o.t) });
      if (picked != null && (o.ok || i === picked)) b.dataset.mark = o.ok ? 'ok' : 'bad';
      b.addEventListener('click', () => { if (st.pick != null) return; st.pick = i; save(); render(); });
      return b;
    }));
    if (picked != null) {
      const ok = !!askData.options[picked]?.ok;
      fb.say(`${ok ? '<strong>對。</strong>' : '<strong>不是這個。</strong>'}${inlineMd(askData.answer || '')}`, ok ? 'ok' : 'bad');
    }
    ask.replaceChildren(h('p', { html: `<strong>全部讀完了。</strong>${escapeHtml(askData.q || '整句是什麼意思？')}` }), opts, fb);
  }

  render();
}
