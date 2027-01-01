// 這條判準能不能收：四條示意的判準，讀者替每一條選「可以收」或不能收的原因（判斷不了／少了對照／寫的時間不對），
// 選完立刻看到對不對與理由。對應課文「交回來的東西，看三個地方」的前兩點，加上「先寫好再檢查」。
// 改內容時，unit.md 裡 <ac-widget> 的替代表格要一起改。

const OPTIONS = [
  { id: 'ok', label: '可以收' },
  { id: 'vague', label: '判斷不了' },
  { id: 'nocontrol', label: '少了對照' },
  { id: 'late', label: '寫的時間不對' },
];
const ITEMS = [
  {
    id: 'a',
    text: '這件事風險很高的時候，就請外部的人來查。',
    when: '檢查開始之前',
    answer: 'vague',
    why: '「風險很高」沒有看得到的數字，兩個人看同一份結果，可能一個說成立、一個說不成立。',
  },
  {
    id: 'b',
    text: '模擬裡的機器從 2 台加到 3 台，沒見過的狀況超過 5%，就請外部的人來查。',
    when: '檢查開始之前',
    answer: 'nocontrol',
    why: '機器不加、只換一批再跑，也可能超過 5%。小C 就是這樣：放大是 47.9%，不放大也有 42.3%。要寫出拿什麼比。',
  },
  {
    id: 'c',
    text: '模擬裡的機器從 2 台加到 3 台，沒見過的狀況比「機器不加、只換一批再跑」再高出 5% 以上，就請外部的人來查。',
    when: '檢查開始之前',
    answer: 'ok',
    why: '看得到的數字、有對照，也在看到結果之前就寫好了。',
  },
  {
    id: 'd',
    text: '模擬裡的機器從 2 台加到 3 台，沒見過的狀況比「機器不加、只換一批再跑」再高出 5% 以上，就請外部的人來查。',
    when: '檢查結果出來的隔天',
    answer: 'late',
    why: '內容和上一條一樣，但結果出來才寫。看過結果再訂標準，什麼理由都找得到。',
  },
];

const CSS = `
.jc { display: grid; gap: .9rem; line-height: 1.6; }
.jc p { margin: 0; }
.jc-list { display: grid; gap: .8rem; margin: 0; padding: 0; list-style: none; }
.jc-item { display: grid; gap: .5rem; margin: 0; padding: .7rem .8rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.jc-when { padding-left: .7rem; border-left: 3px solid var(--ac-border-strong); font-size: .93rem; color: var(--ac-fg-muted); }
.jc-opts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .45rem; }
.jc .ac-btn { min-height: 44px; white-space: normal; justify-content: center; text-align: center; }
.jc .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.jc-res { padding: .5rem .75rem; border-left: 4px solid var(--ac-warn); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .94rem; }
.jc-res[data-state="ok"] { border-left-color: var(--ac-ok); }
.jc-res:empty { display: none; }
.jc-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.jc-foot small { font-size: .88rem; color: var(--ac-fg-muted); }
.jc-foot .ac-btn { flex: none; }
`;

const okState = (s) => s && typeof s === 'object' && s.picks && typeof s.picks === 'object'
  && Object.entries(s.picks).every(([k, v]) => ITEMS.some((x) => x.id === k) && OPTIONS.some((o) => o.id === v));

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('judge', { default: { picks: {} }, validate: okState, version: 1 });
  const nameOf = (id) => OPTIONS.find((o) => o.id === id).label;

  const views = ITEMS.map((it, i) => {
    const btns = OPTIONS.map((o) => h('button', { type: 'button', class: 'ac-btn', onclick: () => { const s = store.get(); store.set({ picks: { ...s.picks, [it.id]: o.id } }); render(); } }, o.label));
    const res = h('div', { class: 'jc-res', 'aria-live': 'polite' });
    return { it, btns, res, li: h('li', { class: 'jc-item' },
      h('p', {}, h('strong', {}, `第 ${i + 1} 條：`), it.text),
      h('p', { class: 'jc-when' }, h('strong', {}, '寫好的時間：'), it.when),
      h('div', { class: 'jc-opts', role: 'group', 'aria-label': `第 ${i + 1} 條能不能收` }, btns), res) };
  });
  const count = h('small', { role: 'status' });
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); render(); } }, '重來');

  el.append(h('div', { class: 'jc' },
    h('p', {}, '情境（示意）：你的付款工具絕對不能把同一筆付兩次。你在決定什麼情況才請外部的人來查，手上有四條寫好的判準。每一條選一個：可以收，或是不能收的原因。'),
    h('ol', { class: 'jc-list' }, views.map((v) => v.li)),
    h('div', { class: 'jc-foot' }, count, reset)));

  function render() {
    const { picks } = store.get();
    let answered = 0;
    let right = 0;
    views.forEach(({ it, btns, res }) => {
      const p = picks[it.id];
      btns.forEach((b, k) => b.setAttribute('aria-pressed', String(OPTIONS[k].id === p)));
      if (!p) { res.removeAttribute('data-state'); res.replaceChildren(); return; }
      answered += 1;
      const ok = p === it.answer;
      if (ok) right += 1;
      res.dataset.state = ok ? 'ok' : 'miss';
      res.replaceChildren(h('strong', {}, ok ? `✓ 對，${nameOf(it.answer)}。` : `再想想，這一條是「${nameOf(it.answer)}」。`), ` ${it.why}`);
    });
    count.textContent = answered === ITEMS.length ? `四條都判斷了，對了 ${right} 條` : `判斷了 ${answered} 條，共 ${ITEMS.length} 條`;
    reset.disabled = answered === 0;
  }

  render();
}
