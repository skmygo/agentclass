// 兩張考卷：29 個以前真的出過的錯、140 個故意改鬆的版本。讀者開關兩組檢查，看各抓到幾個，再判斷「0 個」代表什麼。
// 數字照實驗紀錄：29 個＝列舉 2、模擬 8、都沒抓到 19（自動測試 0）；
// 140 個＝兩組都擋 30、只有自動測試 42、只有列舉加模擬 3、都沒擋 65。
// 改內容時，unit.md 裡 <ac-widget> 的替代表格要一起改。

const TESTS = 'tests';
const CHEAP = 'cheap';
const GROUPS = [{ id: TESTS, label: '小C 的自動測試' }, { id: CHEAP, label: '列舉加模擬' }];
const EXAMS = [
  { id: 'past', name: '第一張：以前真的出過的錯', total: 29, verb: '抓到', parts: [{ n: 10, by: [CHEAP] }, { n: 19, by: [] }] },
  { id: 'loose', name: '第二張：故意改鬆的版本', total: 140, verb: '擋下', parts: [{ n: 30, by: [TESTS, CHEAP] }, { n: 42, by: [TESTS] }, { n: 3, by: [CHEAP] }, { n: 65, by: [] }] },
];
const ANSWERS = [
  { id: 'useless', t: '自動測試沒有用，可以拿掉', ok: false, why: '看第二張考卷：140 個裡它擋下 72 個，是兩組裡最多的。' },
  { id: 'chosen', t: '這張考卷的題目，本來就是自動測試沒抓到才留下來的', ok: true, why: '當時的自動測試會喊的錯，早就被擋下，不會出現在這份名單上。' },
  { id: 'broken', t: '自動測試當時壞掉了', ok: false, why: '它沒有壞。只是沒有人想到要寫這些情況；後來跟著修正補上的測試，拿到舊的版本上都會失敗。' },
];

const CSS = `
.te { display: grid; gap: .9rem; line-height: 1.6; }
.te p { margin: 0; }
.te-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: .45rem; }
.te .ac-btn { min-height: 44px; white-space: normal; text-align: left; justify-content: flex-start; }
.te .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.te-box { flex: none; display: inline-grid; place-items: center; width: 1.3em; height: 1.3em; border: 2px solid currentColor; border-radius: 4px; font-size: .85em; line-height: 1; }
.te-exam { display: grid; gap: .45rem; padding: .7rem .8rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.te-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: .2rem .8rem; }
.te-head b { font-size: .98rem; }
.te-score { font-weight: 700; font-variant-numeric: tabular-nums; }
.te-dots { display: grid; grid-template-columns: repeat(auto-fill, minmax(13px, 1fr)); gap: 3px; }
.te-dots i { display: block; aspect-ratio: 1; border-radius: 3px; border: 1px solid var(--ac-border-strong); background: transparent; }
.te-dots i[data-on="true"] { background: var(--ac-accent); border-color: var(--ac-accent); }
.te-ask { display: grid; gap: .5rem; padding-top: .8rem; border-top: 1px solid var(--ac-border); }
.te-res { padding: .6rem .8rem; border-left: 4px solid var(--ac-warn); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.te-res[data-state="ok"] { border-left-color: var(--ac-ok); }
.te-res:empty { display: none; }
.te small { font-size: .84rem; color: var(--ac-fg-muted); }
`;

const okState = (s) => s && typeof s === 'object' && Array.isArray(s.on) && s.on.every((x) => GROUPS.some((g) => g.id === x)) && (s.pick === null || ANSWERS.some((a) => a.id === s.pick));

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('exams', { default: { on: [], pick: null }, validate: okState, version: 1 });

  const groups = GROUPS.map((g) => {
    const box = h('span', { class: 'te-box', 'aria-hidden': 'true' });
    const b = h('button', { type: 'button', class: 'ac-btn', onclick: () => { const s = store.get(); store.set({ ...s, on: s.on.includes(g.id) ? s.on.filter((x) => x !== g.id) : [...s.on, g.id] }); render(); } }, box, h('span', {}, g.label));
    return { g, b, box };
  });
  const exams = EXAMS.map((x) => {
    const dots = x.parts.flatMap((p) => Array.from({ length: p.n }, () => ({ by: p.by, i: h('i', {}) })));
    const grid = h('div', { class: 'te-dots', role: 'img' }, dots.map((d) => d.i));
    const score = h('span', { class: 'te-score' });
    return { x, dots, grid, score, box: h('div', { class: 'te-exam' }, h('div', { class: 'te-head' }, h('b', {}, x.name), score), grid) };
  });
  const status = h('p', { class: 'ac-sr-only', role: 'status' });
  const picks = ANSWERS.map((a) => ({ a, b: h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.set({ ...store.get(), pick: a.id }); render(); } }, a.t) }));
  const res = h('div', { class: 'te-res', 'aria-live': 'polite' });

  el.append(h('div', { class: 'te' },
    h('p', {}, h('strong', {}, '打開一組檢查，看兩張考卷各得幾分。'), ' 可以只開一組，也可以兩組都開。'),
    h('div', { class: 'te-row', role: 'group', 'aria-label': '打開哪一組檢查' }, groups.map((x) => x.b)),
    exams.map((x) => x.box),
    h('small', {}, '一格是一個錯，填滿的是有喊出來的。數字照實驗紀錄。'),
    h('div', { class: 'te-ask' },
      h('p', {}, h('strong', {}, '第一張考卷上，自動測試是 0 個。你覺得是為什麼？')),
      picks.map((x) => x.b), res),
    status));

  function render() {
    const { on, pick } = store.get();
    groups.forEach(({ g, b, box }) => { const p = on.includes(g.id); b.setAttribute('aria-pressed', String(p)); box.textContent = p ? '✓' : ''; });
    const said = exams.map(({ x, dots, grid, score }) => {
      let n = 0;
      dots.forEach((d) => { const hit = d.by.some((k) => on.includes(k)); if (hit) n += 1; d.i.dataset.on = String(hit); });
      score.textContent = on.length ? `${x.verb} ${n} 個，共 ${x.total} 個` : `共 ${x.total} 個`;
      grid.setAttribute('aria-label', `${x.name}：${x.total} 個裡${x.verb} ${n} 個`);
      return `${x.name}，${x.verb} ${n} 個，共 ${x.total} 個`;
    });
    status.textContent = on.length ? said.join('；') : '還沒有打開檢查';
    picks.forEach(({ a, b }) => b.setAttribute('aria-pressed', String(a.id === pick)));
    const a = ANSWERS.find((x) => x.id === pick);
    if (!a) { res.removeAttribute('data-state'); res.replaceChildren(); return; }
    res.dataset.state = a.ok ? 'ok' : 'miss';
    res.replaceChildren(h('strong', {}, a.ok ? '✓ 對。' : '再想想。'), ` ${a.why}`);
  }

  render();
}
