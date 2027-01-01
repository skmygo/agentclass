// 哪一份回報可以收：三份示範回報（我們寫的，不是真的 AI 輸出），讀者選一份「可以收」，
// 選完每一份都標出三個證據有哪幾個、缺哪幾個。三個證據和 unit.md「收貨時看三個證據」那張表一致。
// 改內容時，unit.md 裡的替代說明要一起改。

const EVIDENCE = ['改的幾行說得通那個錯', '退回之後，測試全過', '其他改動還在（會員價測試也過）'];
const REPORTS = [
  { id: 'A', text: '找到了，是第 6 次「簡化折扣的算式」，已經修好了。', has: [false, false, false] },
  { id: 'B', text: '第一個壞掉的是 14528dc「簡化折扣的算式」。那一次把「乘 85、加 50、再除以 100」改成「乘 85、再除以 100」，四捨五入變成捨去；990 元打 85 折是 841.5，所以從 842 變成 841。我已經只退回這一次。', has: [true, false, false] },
  { id: 'C', text: '第一個壞掉的是 14528dc「簡化折扣的算式」。那一次把「乘 85、加 50、再除以 100」改成「乘 85、再除以 100」，四捨五入變成捨去；990 元打 85 折是 841.5，所以從 842 變成 841。我已經只退回這一次，退回後跑了全部的測試：一共 4 條，全部 OK，其中包括第 9 次補上的會員價測試。', has: [true, true, true] },
];

const CSS = `
.ev { display: grid; gap: .7rem; }
.ev-muted { color: var(--ac-fg-muted); font-size: .9em; margin: 0; }
.ev-cards { display: grid; gap: .6rem; }
.ev-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .65rem .8rem; background: var(--ac-surface); display: grid; gap: .5rem; }
.ev-card.is-picked { border-color: var(--ac-accent); box-shadow: inset 3px 0 0 var(--ac-accent); }
.ev-card p { margin: 0; }
.ev-card .ac-btn { justify-self: start; min-height: 2.3rem; }
.ev-list { list-style: none; margin: 0; padding: 0; display: grid; gap: .2rem; font-size: .92em; }
.ev-list li[data-ok="true"]::before { content: "✓ "; color: var(--ac-ok); font-weight: 700; }
.ev-list li[data-ok="false"]::before { content: "✗ "; color: var(--ac-danger); font-weight: 700; }
.ev-list li[data-ok="false"] { color: var(--ac-fg-muted); }
.ev-verdict { padding: .65rem .8rem; border-radius: var(--ac-radius-sm); }
.ev-verdict p { margin: 0; }
.ev-verdict[data-tone="ok"] { background: var(--ac-ok-soft); }
.ev-verdict[data-tone="bad"] { background: var(--ac-danger-soft); }
.ev-verdict[hidden], .ev-list[hidden] { display: none; }
`;

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('pick', { default: { pick: null }, validate: (v) => v && (v.pick === null || REPORTS.some((r) => r.id === v.pick)) });

  const cards = REPORTS.map((r) => {
    const list = h('ul', { class: 'ev-list', hidden: true, 'aria-label': `回報 ${r.id} 的證據` },
      EVIDENCE.map((e, i) => h('li', { 'data-ok': String(r.has[i]) }, `${e}${r.has[i] ? '' : '：沒有'}`)));
    const btn = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.set({ pick: r.id }); render(); verdict.focus(); } }, `收回報 ${r.id}`);
    const card = h('div', { class: 'ev-card' }, h('p', {}, h('strong', {}, `回報 ${r.id}：`), r.text), list, btn);
    return { r, card, list, btn };
  });
  const verdict = h('div', { class: 'ev-verdict', tabindex: '-1', 'aria-live': 'polite', hidden: true });
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); render(); cards[0].btn.focus(); } }, '重來');

  el.append(h('div', { class: 'ev' },
    h('p', { class: 'ev-muted' }, '示範：三份回報都是我們寫的，不是真的 AI 輸出。假設你交代了上面那件事，收到下面三份回報，哪一份可以收？'),
    h('div', { class: 'ev-cards' }, cards.map((c) => c.card)), verdict, h('div', {}, reset)));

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
      verdict.replaceChildren(h('p', {}, h('strong', {}, '可以收。'), '回報 C 三個證據都有：改的那一行說得通 842 變 841、退回後 4 條測試全過、會員價的測試也還在、也過了。'));
    } else {
      const r = REPORTS.find((x) => x.id === pick);
      const miss = EVIDENCE.filter((_, i) => !r.has[i]);
      verdict.dataset.tone = 'bad';
      verdict.replaceChildren(h('p', {}, h('strong', {}, '先別收。'), `回報 ${pick} 缺了：${miss.map((m) => `「${m}」`).join('、')}。`,
        pick === 'A' ? '它只給了結論，你沒辦法確認找得對不對、修好了沒有。' : '找的部分說得通，可是沒跑測試，你不知道退回之後是不是真的好了、會員價有沒有被動到。',
        '請它補上缺的證據，原樣貼給你。'));
    }
  }
  render();
}
