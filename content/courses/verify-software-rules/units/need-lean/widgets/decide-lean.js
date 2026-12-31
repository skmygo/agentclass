// 照事先寫好的判準決定要不要做 Lean：讀者逐條判斷成立或不成立，再拉門檻看 47.9%（放大規模）與 42.3%（不放大）差在哪。
// 判準與結果照實驗紀錄：T1、T2 不成立，T3 成立；三條任一條成立就做。百分比：(2,2) 放大到 (3,3) 的新狀況 47.9%，同規模換一批隨機 42.3%，原訂門檻 5%。
// 改內容時，unit.md 裡 <ac-widget> 的替代表格要一起改。

const BIG = 47.9;
const SAME = 42.3;
const SET = 5;
const RULES = [
  { id: 't1', yes: false, q: '有一種「上線兩次」，要超過 2 台機器或超過 2 次意外才看得到。', found: '看到的每一種「上線兩次」，2 台機器、2 次意外以內都會出現。', why: '小規模就看得到，不用靠放大。' },
  { id: 't2', yes: false, q: '有一個「上線兩次」的錯，便宜的檢查都漏掉了，原因是機器不夠多或順序沒排到。', found: '漏掉的舊錯有兩個。一個是那一版太早，沒有程式可以跑；另一個是模擬跑到了，但沒有規則會喊。', why: '真的有漏掉的，但原因不是判準寫的那兩種。' },
  { id: 't3', yes: true, q: '機器和意外從各 2 放大到各 3，同樣跑 2,000 次，沒見過的狀況超過 5%。', found: '47.9% 沒見過。', why: '47.9% 超過 5%。' },
];

const CSS = `
.dl { display: grid; gap: .9rem; line-height: 1.6; }
.dl p { margin: 0; }
.dl-list { display: grid; gap: .8rem; margin: 0; padding: 0; list-style: none; }
.dl-item { display: grid; gap: .5rem; margin: 0; padding: .7rem .8rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.dl-found { padding-left: .7rem; border-left: 3px solid var(--ac-border-strong); font-size: .95rem; }
.dl-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .45rem; }
.dl .ac-btn { min-height: 44px; white-space: normal; justify-content: center; text-align: center; }
.dl .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.dl-res { padding: .5rem .75rem; border-left: 4px solid var(--ac-warn); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .94rem; }
.dl-res[data-state="ok"] { border-left-color: var(--ac-ok); }
.dl-res:empty { display: none; }
.dl-next { display: grid; gap: .7rem; padding: .8rem .85rem; border-radius: var(--ac-radius); background: var(--ac-accent-soft); }
.dl-next[hidden] { display: none; }
.dl-bar { display: grid; gap: .2rem; font-size: .92rem; }
.dl-bar span { display: flex; justify-content: space-between; gap: .6rem; }
.dl-bar b { font-variant-numeric: tabular-nums; white-space: nowrap; }
.dl-track { position: relative; height: 22px; border-radius: 4px; background: var(--ac-bg-elev); border: 1px solid var(--ac-border-strong); overflow: hidden; }
.dl-track i { position: absolute; inset: 0 auto 0 0; background: var(--ac-border-strong); }
.dl-track i[data-over="true"] { background: var(--ac-accent); }
.dl-track u { position: absolute; top: 0; bottom: 0; width: 3px; margin-left: -1px; background: var(--ac-mark); }
.dl-next input[type="range"] { width: 100%; min-height: 44px; margin: 0; accent-color: var(--ac-accent); }
.dl-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.dl-foot small { font-size: .84rem; color: var(--ac-fg-muted); }
.dl-foot .ac-btn { flex: none; }
`;

const okState = (s) => s && typeof s === 'object' && s.picks && typeof s.picks === 'object' && Object.entries(s.picks).every(([k, v]) => RULES.some((r) => r.id === k) && typeof v === 'boolean')
  && Number.isInteger(s.limit) && s.limit >= 1 && s.limit <= 60;

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('criteria', { default: { picks: {}, limit: SET }, validate: okState, version: 1 });

  const views = RULES.map((r, i) => {
    const set = (v) => { const s = store.get(); store.set({ ...s, picks: { ...s.picks, [r.id]: v } }); render(); };
    const yes = h('button', { type: 'button', class: 'ac-btn', onclick: () => set(true) }, '成立');
    const no = h('button', { type: 'button', class: 'ac-btn', onclick: () => set(false) }, '不成立');
    const res = h('div', { class: 'dl-res', 'aria-live': 'polite' });
    return { r, yes, no, res, li: h('li', { class: 'dl-item' },
      h('p', {}, h('strong', {}, `判準 ${i + 1}：`), r.q),
      h('p', { class: 'dl-found' }, h('strong', {}, '查到的結果：'), r.found),
      h('div', { class: 'dl-two', role: 'group', 'aria-label': `判準 ${i + 1} 成立嗎` }, yes, no), res) };
  });
  const bar = (name, value) => {
    const fill = h('i', { style: { width: `${value / 0.6}%` } });
    const mark = h('u');
    return { value, fill, mark, node: h('div', { class: 'dl-bar' }, h('span', {}, name, h('b', {}, `${value}%`)), h('div', { class: 'dl-track', 'aria-hidden': 'true' }, fill, mark)) };
  };
  const bars = [bar('放大：機器和意外從各 2 到各 3', BIG), bar('不放大：只換一批隨機的', SAME)];
  const out = h('output', {});
  const slider = h('input', { type: 'range', min: 1, max: 60, step: 1, id: `dl-${Math.random().toString(36).slice(2, 8)}`, oninput: () => { store.set({ ...store.get(), limit: Number(slider.value) }); render(); } });
  const verdict = h('p', { role: 'status' });
  const next = h('div', { class: 'dl-next', hidden: true },
    h('p', {}, h('strong', {}, '第三條成立，照判準就要做 Lean。'), ' 不過先看一個對照：如果機器和意外都不放大，只是換一批隨機的再跑 2,000 次呢？'),
    bars.map((b) => b.node),
    h('label', { for: slider.id }, '拉動門檻：超過 ', out, ' 就要做'), slider, verdict);
  const count = h('small', {});
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); render(); } }, '重來');

  el.append(h('div', { class: 'dl' },
    h('p', {}, '三條判準都是跑檢查之前寫好的，', h('strong', {}, '任何一條成立就做'), '。看查到的結果，一條一條判斷。'),
    h('ol', { class: 'dl-list' }, views.map((v) => v.li)), next,
    h('div', { class: 'dl-foot' }, count, reset)));

  function render() {
    const { picks, limit } = store.get();
    let answered = 0;
    views.forEach(({ r, yes, no, res }) => {
      const p = picks[r.id];
      yes.setAttribute('aria-pressed', String(p === true));
      no.setAttribute('aria-pressed', String(p === false));
      if (p === undefined) { res.removeAttribute('data-state'); res.replaceChildren(); return; }
      answered += 1;
      const ok = p === r.yes;
      res.dataset.state = ok ? 'ok' : 'miss';
      res.replaceChildren(h('strong', {}, `${ok ? '✓ 對' : '再想想'}，這一條${r.yes ? '成立' : '不成立'}。`), ` ${r.why}`);
    });
    next.hidden = answered < RULES.length;
    count.textContent = `判斷了 ${answered} 條，共 ${RULES.length} 條`;
    slider.value = limit;
    slider.setAttribute('aria-valuetext', `${limit}%`);
    out.textContent = `${limit}%`;
    bars.forEach((b) => { b.fill.dataset.over = String(b.value > limit); b.mark.style.left = `${limit / 0.6}%`; });
    const head = limit === SET ? '這是原本訂的門檻。' : '';
    verdict.textContent = head + (limit < SAME
      ? '兩條都超過門檻。連什麼都沒放大的那一批也會說「要做」，所以這個門檻分不出是不是放大造成的。'
      : limit < BIG
        ? '只有放大的那一條超過門檻。但這是看過兩個數字才挑得出來的位置；比較好的寫法，是一開始就說要跟不放大的比。'
        : '兩條都沒有超過門檻，照這個標準就不會做 Lean。');
    reset.disabled = answered === 0 && limit === SET;
  }

  render();
}
