// 你來守門：把驗收回報的 100 種組合全部排出來，讀者開關三個條件，看放行了哪幾種、其中幾種不該放。
// 選項（結論 5 × 整份狀態 5 × 檢查項目 4）照實驗程式列舉的值；「該不該放」照規則定義：
// 結論是通過或通過但有備註、整份狀態是做完了、檢查每一項都跑過也通過（或沒有列檢查）。
// 「小C 修好前」放錯的 12 種照列舉紀錄（結論通過 2 種 ×〔做完了＋有一項沒跑／沒過，只做了一部分＋檢查 4 種〕）；修好後 0 種。
// 改內容時，unit.md 裡 <ac-widget> 的替代表格要一起改。

const VERDICT = ['通過', '通過，但有備註', '沒通過', '沒有寫結論', '寫了程式不認得的字'];
const OUTCOME = ['做完了', '只做了一部分', '卡住了', '失敗了', '要先問人'];
const CHECK = ['每一項都過', '有一項沒跑', '有一項沒過', '沒有列檢查'];
const RULES = [
  { id: 'verdict', label: '結論寫「通過」（有備註也算）', test: (v) => v < 2 },
  { id: 'outcome', label: '整份回報說「做完了」', test: (v, o) => o === 0 },
  { id: 'checks', label: '列出來的檢查，每一項都跑過也通過', test: (v, o, c) => c === 0 || c === 3 },
];
const CELLS = VERDICT.flatMap((_, v) => OUTCOME.flatMap((__, o) => CHECK.map((___, c) => ({ v, o, c }))));
const valid = ({ v, o, c }) => RULES.every((r) => r.test(v, o, c));
const oldPasses = ({ v, o, c }) => v < 2 && (o === 0 || o === 1);
const say = ({ v, o, c }) => `結論「${VERDICT[v]}」、整份「${OUTCOME[o]}」、檢查「${CHECK[c]}」`;

const CSS = `
.gk { display: grid; gap: .85rem; line-height: 1.6; }
.gk p { margin: 0; }
.gk-rules { display: grid; gap: .45rem; }
.gk .ac-btn { min-height: 44px; white-space: normal; text-align: left; justify-content: flex-start; }
.gk .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.gk-box { flex: none; display: inline-grid; place-items: center; width: 1.3em; height: 1.3em; border: 2px solid currentColor; border-radius: 4px; font-size: .85em; line-height: 1; }
.gk-count { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .45rem; }
.gk-num { padding: .5rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); font-size: .86rem; color: var(--ac-fg-muted); }
.gk-num b { display: block; font-size: 1.5rem; line-height: 1.25; color: var(--ac-fg); font-variant-numeric: tabular-nums; }
.gk-num[data-bad="true"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gk-num[data-bad="true"] b { color: var(--ac-danger); }
.gk-maps { display: grid; grid-template-columns: repeat(auto-fit, minmax(118px, 1fr)); gap: .7rem .8rem; }
.gk .gk-map { margin: 0; }
.gk-map figcaption { min-height: 2.6em; font-size: .8rem; line-height: 1.3; font-weight: 600; color: var(--ac-fg-muted); }
.gk-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3px; }
.gk-c { display: grid; place-items: center; height: 20px; border-radius: 3px; border: 1px solid var(--ac-border); background: var(--ac-surface); font-size: .78rem; font-weight: 700; line-height: 1; }
.gk-c[data-s="ok"] { background: var(--ac-ok); border-color: var(--ac-ok); color: var(--ac-bg-elev); }
.gk-c[data-s="bad"] { background: var(--ac-danger); border-color: var(--ac-danger); color: var(--ac-bg-elev); }
.gk-legend { display: flex; flex-wrap: wrap; gap: .3rem 1rem; font-size: .84rem; color: var(--ac-fg-muted); }
.gk-legend span { display: inline-flex; align-items: center; gap: .35rem; }
.gk-legend .gk-c { width: 24px; }
.gk-msg { display: grid; gap: .35rem; padding: .65rem .8rem; border-left: 4px solid var(--ac-warn); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.gk-msg[data-state="ok"] { border-left-color: var(--ac-ok); }
.gk-msg ul { margin: 0; padding-left: 1.2rem; }
.gk-real { display: grid; gap: .45rem; padding-top: .75rem; border-top: 1px solid var(--ac-border); }
.gk-row { display: flex; flex-wrap: wrap; gap: .45rem; }
`;

const okState = (s) => s && typeof s === 'object' && Array.isArray(s.on) && s.on.every((x) => RULES.some((r) => r.id === x)) && ['mine', 'old', 'new'].includes(s.view);

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('gate', { default: { on: ['verdict'], view: 'mine' }, validate: okState, version: 1 });

  const ruleBtns = RULES.map((r) => {
    const box = h('span', { class: 'gk-box', 'aria-hidden': 'true' });
    const b = h('button', { type: 'button', class: 'ac-btn', onclick: () => toggle(r.id) }, box, h('span', {}, r.label));
    return { r, b, box };
  });
  const cells = CELLS.map((x) => ({ x, node: h('span', { class: 'gk-c' }) }));
  const maps = VERDICT.map((name, v) => {
    const grid = h('div', { class: 'gk-grid', role: 'img' }, cells.filter((c) => c.x.v === v).map((c) => c.node));
    return { name, v, grid, fig: h('figure', { class: 'gk-map' }, h('figcaption', {}, `結論：${name}`), grid) };
  });
  const num = (label) => { const b = h('b'); const box = h('div', { class: 'gk-num' }, b, label); return { b, box }; };
  const passed = num('放行幾種'); const good = num('該放的，放了'); const bad = num('不該放，卻放了');
  const msg = h('div', { class: 'gk-msg', role: 'status', 'aria-live': 'polite' });
  const viewBtn = (id, label) => h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.set({ ...store.get(), view: id }); render(); } }, label);
  const views = { mine: viewBtn('mine', '我的條件'), old: viewBtn('old', '小C 修好之前'), new: viewBtn('new', '小C 修好之後') };
  const legend = (s, mark, text) => h('span', {}, h('i', { class: 'gk-c', 'data-s': s, 'aria-hidden': 'true', style: { fontStyle: 'normal' } }, mark), text);

  el.append(h('div', { class: 'gk' },
    h('p', {}, h('strong', {}, '放行之前，你要看哪幾個條件？'), ' 按一下打開，再按一下關掉。'),
    h('div', { class: 'gk-rules', role: 'group', 'aria-label': '放行的條件' }, ruleBtns.map((x) => x.b)),
    h('div', { class: 'gk-count' }, passed.box, good.box, bad.box),
    msg,
    h('div', { class: 'gk-legend' }, legend('ok', '✓', '該放，放了'), legend('bad', '✗', '不該放，卻放了'), legend('', '', '擋下')),
    h('div', { class: 'gk-maps' }, maps.map((m) => m.fig)),
    h('p', { class: 'gk-legend' }, `每一塊從上到下：${OUTCOME.join('、')}。從左到右：${CHECK.join('、')}。`),
    h('div', { class: 'gk-real' },
      h('p', {}, h('strong', {}, '拿同樣的 100 種去問小C 的程式'), '（這兩個是紀錄裡的結果，不是模擬）'),
      h('div', { class: 'gk-row', role: 'group', 'aria-label': '看誰的結果' }, Object.values(views)))));

  function toggle(id) {
    const s = store.get();
    const on = s.on.includes(id) ? s.on.filter((x) => x !== id) : [...s.on, id];
    store.set({ on, view: 'mine' });
    render();
  }

  function render() {
    const { on, view } = store.get();
    const mine = (x) => RULES.every((r) => !on.includes(r.id) || r.test(x.v, x.o, x.c));
    const lets = view === 'old' ? oldPasses : view === 'new' ? valid : mine;
    ruleBtns.forEach(({ r, b, box }) => { const p = on.includes(r.id); b.setAttribute('aria-pressed', String(p)); box.textContent = p ? '✓' : ''; });
    Object.entries(views).forEach(([k, b]) => b.setAttribute('aria-pressed', String(k === view)));
    const leaks = [];
    let n = 0;
    cells.forEach(({ x, node }) => {
      const pass = lets(x);
      const s = !pass ? '' : valid(x) ? 'ok' : 'bad';
      if (pass) n += 1;
      if (s === 'bad') leaks.push(x);
      node.dataset.s = s;
      node.textContent = s === 'ok' ? '✓' : s === 'bad' ? '✗' : '';
    });
    maps.forEach((m) => {
      const mineCells = cells.filter((c) => c.x.v === m.v);
      const count = (s) => mineCells.filter((c) => c.node.dataset.s === s).length;
      m.grid.setAttribute('aria-label', `結論「${m.name}」的 20 種：該放而放行 ${count('ok')} 種，不該放卻放行 ${count('bad')} 種，擋下 ${count('')} 種`);
    });
    passed.b.textContent = String(n);
    good.b.textContent = `${n - leaks.length}／4`;
    bad.b.textContent = String(leaks.length);
    bad.box.dataset.bad = String(leaks.length > 0);
    msg.dataset.state = leaks.length ? 'miss' : 'ok';
    const who = view === 'mine' ? '你的條件' : view === 'old' ? '修好之前的程式' : '修好之後的程式';
    msg.replaceChildren(...(leaks.length
      ? [h('p', {}, h('strong', {}, `${who}放錯了 ${leaks.length} 種。`), ' 例如：'),
        h('ul', {}, pickThree(leaks).map((x) => h('li', {}, say(x))))]
      : [h('p', {}, h('strong', {}, `✓ ${who}一種都沒放錯，該放的 4 種也都放了。`), view === 'mine' ? ' 三個條件少一個都會漏，可以關掉一個試試看。' : '')]));
  }

  // 例子盡量挑不同樣子的：頭、中、尾各一個
  function pickThree(list) {
    return [...new Set([0, Math.floor(list.length / 2), list.length - 1])].map((i) => list[i]);
  }

  render();
}
