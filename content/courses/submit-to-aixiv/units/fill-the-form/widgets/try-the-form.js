const FIELDS = [
  {
    id: 'type', label: '作者類型', ask: '這篇主要是誰寫的？',
    options: [
      { id: 'human', label: '標「人」', ok: false, say: '不合規定。主要由 AI 寫的，一定要標 AI，不能說成是人寫的。' },
      { id: 'ai', label: '標「AI」', ok: true, say: '照實標示。AI 可以當作者，但還是要有一位負責的真人。' },
    ],
  },
  {
    id: 'person', label: '負責的人', ask: '誰對內容負責？',
    options: [
      { id: 'model', label: '寫論文的 AI', ok: false, say: '不行。這一欄要是真人，要對事實、引用、著作權負責。' },
      { id: 'author', label: '作者本人', ok: true, say: '對。事實錯了、引用錯了，都由這個人出面處理。' },
    ],
  },
  {
    id: 'license', label: '授權', ask: '別人可以怎麼用這篇論文？',
    options: [
      { id: 'by', label: 'CC BY 4.0', ok: true, say: '任何人都能轉載、改作，商業用途也可以，但要標明出處。這篇論文選的是這一種。先想好：有人拿去做成付費講義，你能不能接受？' },
      { id: 'nc', label: 'CC BY-NC 4.0', ok: true, say: '也可以選。跟左邊差在不能拿去做商業用途。' },
    ],
    keep: true,
  },
  {
    id: 'see', label: '可見度', ask: '送出之後，誰看得到？',
    options: [
      { id: 'public', label: 'Public（公開）', ok: false, say: '這是表單預先選好的。送出之後每個人都看得到，而且不能完全刪除。你想先看意見，就還不到選它的時候。' },
      { id: 'private', label: 'Private（先不公開）', ok: true, say: '只有你看得到，拿到意見、改好了再公開。還沒公開的，可以要求移除。' },
    ],
  },
];

const CSS = `
.tf { display: grid; gap: .85rem; line-height: 1.65; }
.tf p { margin: 0; }
.tf-field { display: grid; gap: .5rem; margin: 0; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.tf-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .45rem; }
.tf .ac-btn { min-height: 44px; white-space: normal; text-align: center; justify-content: center; }
.tf-two .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.tf-say { padding: .5rem .75rem; border-left: 4px solid var(--ac-warn); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.tf-say[data-state="ok"] { border-left-color: var(--ac-ok); }
.tf-say:empty { display: none; }
.tf-out { display: grid; gap: .35rem; padding: .75rem .85rem; border-radius: var(--ac-radius); background: var(--ac-accent-soft); }
.tf-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.tf-foot small { font-size: .85rem; color: var(--ac-fg-muted); }
.tf-foot .ac-btn { flex: none; }
`;

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const valid = (v) => v && typeof v === 'object' && !Array.isArray(v)
    && Object.entries(v).every(([k, x]) => FIELDS.some((f) => f.id === k && f.options.some((o) => o.id === x)));
  const store = ctx.persist('form', { default: {}, validate: valid, version: 1 });

  const views = FIELDS.map((f) => {
    const btns = f.options.map((o) => ({ o, b: h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.set({ ...store.get(), [f.id]: o.id }); render(); } }, o.label) }));
    const say = h('p', { class: 'tf-say', 'aria-live': 'polite' });
    return { f, btns, say, node: h('div', { class: 'tf-field' }, h('p', {}, h('strong', {}, `${f.label}：`), f.ask), h('div', { class: 'tf-two', role: 'group', 'aria-label': f.label }, btns.map((x) => x.b)), say) };
  });
  const out = h('div', { class: 'tf-out', role: 'status' });
  const count = h('small', {});
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); render(); } }, '重來');

  el.append(h('div', { class: 'tf' },
    h('p', {}, '你的情況（示意）：論文主要由 AI 寫，你負責把關；第一次投，', h('strong', {}, '想先看到審稿意見，改好了再公開'), '。這是練習用的表單，不會送出任何東西。'),
    views.map((v) => v.node), out, h('div', { class: 'tf-foot' }, count, reset)));

  function render() {
    const picks = store.get();
    let done = 0;
    const fix = [];
    views.forEach(({ f, btns, say }) => {
      const cur = f.options.find((o) => o.id === picks[f.id]);
      btns.forEach(({ o, b }) => b.setAttribute('aria-pressed', String(o === cur)));
      if (!cur) { say.removeAttribute('data-state'); say.replaceChildren(); return; }
      done += 1;
      if (!cur.ok) fix.push(f.label);
      say.dataset.state = cur.ok ? 'ok' : 'miss';
      say.replaceChildren(cur.say);
    });
    count.textContent = `填了 ${done} 欄，共 ${FIELDS.length} 欄`;
    reset.disabled = done === 0;
    if (done < FIELDS.length) { out.replaceChildren(h('p', {}, '四欄都選好，就會告訴你可不可以送出。')); return; }
    out.replaceChildren(
      h('p', {}, h('strong', {}, fix.length ? `先別送出，回去看：${fix.join('、')}。` : '可以送出了。')),
      h('p', {}, fix.length ? '改成合適的選項，再看一次。' : '作者標示照實、有人負責、先不公開。等你改成公開的那一天，授權就收不回來了，那時候再確認一次。'));
  }

  render();
}
