// 哪一份回報可以收：三份示範回報（我們寫的，不是真的 AI 輸出），讀者選一份「可以收」，選完每份標出兩個收貨條件有沒有做到。
// 兩個條件和 unit.md「怎麼交代」最後一點一致：貼回 curl 的指令和回應；回應和你要的一樣、沒有 Couldn't connect to server。
// 改內容時，unit.md 裡的替代說明要一起改。

const CHECKS = ['有沒有貼回 curl 的指令和拿回來的內容？', '有沒有看得出伺服器連得上（不是 Couldn\'t connect to server）、回的內容和你要的一樣？'];
const REPORTS = [
  { id: 'A', text: '做好了。app.py 一共 15 行，開在 8800 埠。', has: [false, false] },
  { id: 'B', text: '做好了。hello 資料夾裡有 README.md、app.py、main.py、pyproject.toml，Flask 3.1.3 也裝好了。', has: [false, false] },
  { id: 'C', text: '做好了，開在 8800 埠。我打了 curl 127.0.0.1:8800/，拿到 {"message":"Hello from Flask!"}；又打了 curl "127.0.0.1:8800/hello?name=Amy"，拿到 {"reply":"Hi, Amy! Nice to meet you."}。', has: [true, true] },
];

const CSS = `
.rc { display: grid; gap: .7rem; }
.rc-muted { color: var(--ac-fg-muted); font-size: .9em; margin: 0; }
.rc-cards { display: grid; gap: .6rem; }
.rc-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .65rem .8rem; background: var(--ac-surface); display: grid; gap: .5rem; }
.rc-card.is-picked { border-color: var(--ac-accent); box-shadow: inset 3px 0 0 var(--ac-accent); }
.rc-card p { margin: 0; overflow-wrap: anywhere; }
.rc-card .ac-btn { justify-self: start; min-height: 2.4rem; }
.rc-list { list-style: none; margin: 0; padding: 0; display: grid; gap: .2rem; font-size: .92em; }
.rc-list li[data-ok="true"]::before { content: "✓ "; color: var(--ac-ok); font-weight: 700; }
.rc-list li[data-ok="false"]::before { content: "✗ "; color: var(--ac-danger); font-weight: 700; }
.rc-list li[data-ok="false"] { color: var(--ac-fg-muted); }
.rc-list li strong { margin-inline-start: .3em; }
.rc-verdict { padding: .65rem .8rem; border-radius: var(--ac-radius-sm); }
.rc-verdict p { margin: 0; }
.rc-verdict[data-tone="ok"] { background: var(--ac-ok-soft); }
.rc-verdict[data-tone="bad"] { background: var(--ac-danger-soft); }
.rc-verdict[hidden], .rc-list[hidden] { display: none; }
`;

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('pick', { default: { pick: null }, validate: (v) => v && (v.pick === null || REPORTS.some((r) => r.id === v.pick)), version: 1 });

  const cards = REPORTS.map((r) => {
    const list = h('ul', { class: 'rc-list', hidden: true, 'aria-label': `回報 ${r.id} 的收貨條件` },
      CHECKS.map((c, i) => h('li', { 'data-ok': String(r.has[i]) }, c, h('strong', {}, r.has[i] ? '有' : '沒有'))));
    const btn = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.set({ pick: r.id }); render(); verdict.focus(); } }, `收回報 ${r.id}`);
    const card = h('div', { class: 'rc-card' }, h('p', {}, h('strong', {}, `回報 ${r.id}：`), r.text), list, btn);
    return { r, card, list, btn };
  });
  const verdict = h('div', { class: 'rc-verdict', tabindex: '-1', 'aria-live': 'polite', hidden: true });
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); render(); cards[0].btn.focus(); } }, '重來');

  el.append(h('div', { class: 'rc' },
    h('p', { class: 'rc-muted' }, '示範：三份回報都是我們寫的，不是真的 AI 輸出。假設你把上面那段交代貼給 AI，收到下面三份回報，哪一份可以收？'),
    h('div', { class: 'rc-cards' }, cards.map((c) => c.card)), verdict, h('div', {}, reset)));

  function render() {
    const { pick } = store.get();
    for (const c of cards) {
      c.list.hidden = !pick;
      c.card.classList.toggle('is-picked', c.r.id === pick);
      c.btn.setAttribute('aria-pressed', String(c.r.id === pick));
    }
    reset.disabled = !pick;
    if (!pick) { verdict.hidden = true; return; }
    verdict.hidden = false;
    if (pick === 'C') {
      verdict.dataset.tone = 'ok';
      verdict.replaceChildren(h('p', {}, h('strong', {}, '可以收。'), '回報 C 貼了兩行 curl 和拿回來的內容，兩段都和你交代的一樣，也沒有連不上。你可以自己再敲一次對照。'));
    } else {
      verdict.dataset.tone = 'bad';
      verdict.replaceChildren(h('p', {}, h('strong', {}, '先別收。'),
        pick === 'A' ? '回報 A 只說了行數和埠號。' : '回報 B 只列了檔案和版本。',
        '檔案在、Flask 裝好，都不代表伺服器開得起來、回得對。它沒有貼回 curl 的指令和回應，請它把伺服器開起來、敲這兩個網址，原樣貼給你。'));
    }
  }
  render();
}
