// 你的流程，斷在哪裡會做兩次：讀者寫下流程的每一步、標出「做兩次會出事」的步驟，
// 即時看到每一步「做之前」與「做完、還沒記下來」兩個時間點，哪幾個重開之後會做兩次；
// 再挑最怕的一點，產生一句可以貼給 AI 的驗收要求。預設是示意的報帳流程。
// 前提（畫面上有寫）：重開之後，從還沒記下來的那一步接著做。
// 改內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const MIN = 2;
const MAX = 6;
const DEFAULT = {
  steps: [
    { name: '主管簽名', twice: false },
    { name: '付款', twice: true },
    { name: '開收據', twice: false },
    { name: '寄通知', twice: false },
  ],
  pick: null,
};

const CSS = `
.mp { display: grid; gap: .85rem; line-height: 1.6; }
.mp p { margin: 0; }
.mp-steps { display: grid; gap: .5rem; margin: 0; padding: 0; list-style: none; }
.mp-step { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .45rem; align-items: end; padding: .55rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.mp-f { display: grid; gap: .15rem; font-size: .84rem; color: var(--ac-fg-muted); }
.mp input[type="text"] { width: 100%; min-height: 40px; padding: .3rem .5rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: 1rem; box-sizing: border-box; }
.mp-acts { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: .4rem; }
.mp .ac-btn { min-height: 40px; white-space: normal; text-align: left; }
.mp .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.mp-twice[aria-pressed="true"] { border-color: var(--ac-danger) !important; background: var(--ac-danger-soft) !important; }
.mp-foot { display: flex; flex-wrap: wrap; gap: .5rem; justify-content: space-between; }
.mp-sum { padding: .55rem .8rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .97rem; }
.mp-pts { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.mp-pt { width: 100%; display: grid !important; grid-template-columns: 1.6rem minmax(0, 1fr); gap: .1rem .5rem; justify-content: stretch !important; align-items: start; }
.mp-pt i { grid-row: span 2; font-style: normal; font-weight: 700; text-align: center; }
.mp-pt small { color: var(--ac-fg-muted); font-size: .86rem; font-weight: 400; }
.mp-pt[data-bad="true"] { border-left: 4px solid var(--ac-danger); }
.mp-pt[data-bad="true"] i { color: var(--ac-danger); }
.mp-pt[data-bad="false"] i { color: var(--ac-ok); }
.mp-say { display: grid; gap: .45rem; padding: .7rem .8rem; border-radius: var(--ac-radius); background: var(--ac-accent-soft); }
.mp-say blockquote { margin: 0; padding: .45rem .65rem; border-left: 3px solid var(--ac-accent); background: var(--ac-bg-elev); border-radius: var(--ac-radius-sm); }
.mp-say .mp-copy { justify-self: start; }
`;

const okState = (s) => s && typeof s === 'object' && Array.isArray(s.steps) && s.steps.length >= MIN && s.steps.length <= MAX
  && s.steps.every((x) => x && typeof x.name === 'string' && typeof x.twice === 'boolean')
  && (s.pick === null || (Number.isInteger(s.pick) && s.pick >= 0));

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('points', { default: DEFAULT, validate: okState, version: 1 });
  const uid = Math.random().toString(36).slice(2, 8);

  const stepList = h('ol', { class: 'mp-steps', 'aria-label': '流程的每一步' });
  const add = h('button', { type: 'button', class: 'ac-btn', onclick: () => { const s = store.get(); save({ steps: [...s.steps, { name: '', twice: false }] }, true); } }, '＋ 加一步');
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); build(); } }, '回到示意的例子');
  const sum = h('p', { class: 'mp-sum', role: 'status', 'aria-live': 'polite' });
  const pts = h('ol', { class: 'mp-pts', 'aria-label': '時間點：按一下選你最怕的那一點' });
  const quote = h('blockquote', {});
  const copy = ctx.lib.copyButton(() => quote.textContent, { label: '複製這句話', text: true, className: 'mp-copy' });
  const sayBox = h('div', { class: 'mp-say', 'aria-live': 'polite' });

  el.append(h('div', { class: 'mp' },
    h('p', {}, '寫下流程的每一步，再把「做兩次會出事」的步驟標起來：付兩次錢、寄兩封信、改兩次別人看得到的資料。開兩張收據、簽兩次名算不算出事，由你決定。'),
    h('p', {}, h('strong', {}, '前提：'), '斷線重開之後，會從還沒記下來的那一步接著做。'),
    stepList,
    h('div', { class: 'mp-foot' }, add, reset),
    sum,
    pts,
    sayBox));

  function save(patch, rebuild = false) {
    store.set({ ...store.get(), ...patch });
    if (rebuild) build(); else render();
  }

  function build() {
    const s = store.get();
    const views = s.steps.map((st, i) => {
      const name = h('input', { type: 'text', value: st.name, id: `mp-${uid}-${i}`, placeholder: '例如：寄收據', oninput: () => edit(i, { name: name.value }) });
      const twice = h('button', { type: 'button', class: 'ac-btn ac-btn--sm mp-twice', 'aria-pressed': String(st.twice), onclick: () => { const cur = store.get(); edit(i, { twice: !cur.steps[i].twice }); twice.setAttribute('aria-pressed', String(store.get().steps[i].twice)); } }, '做兩次會出事');
      const del = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', disabled: s.steps.length <= MIN, onclick: () => { const cur = store.get(); save({ steps: cur.steps.filter((_, j) => j !== i), pick: null }, true); } }, '拿掉這一步');
      return h('li', { class: 'mp-step' },
        h('label', { class: 'mp-f', for: name.id }, `第 ${i + 1} 步`, name),
        h('div', { class: 'mp-acts' }, twice, del));
    });
    stepList.replaceChildren(...views);
    render();
  }

  function edit(i, patch) {
    const s = store.get();
    save({ steps: s.steps.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  }

  function render() {
    const s = store.get();
    add.disabled = s.steps.length >= MAX;
    const nm = (st, i) => (st.name.trim() || `第 ${i + 1} 步`);
    const points = s.steps.flatMap((st, i) => [
      { at: `「${nm(st, i)}」做之前`, bad: false, what: `重開之後從「${nm(st, i)}」開始，前面做過的都記下來了，不會重做。`, step: nm(st, i), kind: 'before' },
      { at: `「${nm(st, i)}」做完、還沒記下來`, bad: st.twice, what: st.twice ? `重開之後「${nm(st, i)}」會再做一次：做兩次，出事。` : `重開之後「${nm(st, i)}」會再做一次；你沒有把它標成做兩次會出事。`, step: nm(st, i), kind: 'after' },
    ]);
    const pick = s.pick !== null && s.pick < points.length ? s.pick : null;
    const bad = points.filter((p) => p.bad).length;
    sum.replaceChildren(
      `你的流程至少有 `, h('strong', {}, `${points.length} 個時間點`), `，其中 `, h('strong', {}, `${bad} 個`), ` 重開之後會做兩次。`,
      'AI 交回來的報告，「總共幾個點」比這個少，就還不能收；真的程式每一步裡面，通常還有更多點。');

    pts.replaceChildren(...points.map((p, k) => {
      const b = h('button', { type: 'button', class: 'ac-btn mp-pt', 'data-bad': String(p.bad), 'aria-pressed': String(pick === k), onclick: () => save({ pick: pick === k ? null : k }) },
        h('i', { 'aria-hidden': 'true' }, p.bad ? '✗' : '✓'),
        h('span', {}, `${k + 1}. ${p.at}`),
        h('small', {}, p.what));
      return h('li', {}, b);
    }));

    if (pick === null) {
      sayBox.replaceChildren(h('p', {}, h('strong', {}, '按一下你最怕的那一點'), '，這裡會出現一句可以直接拿去驗收的話。'));
      return;
    }
    const p = points[pick];
    quote.textContent = p.kind === 'after'
      ? `請在假的環境裡，讓流程在${p.at}這一刻斷線一次。重開之後，從外面看「${p.step}」總共做了幾次，應該是 1 次。也告訴我這個流程總共有幾個時間點、你試了幾個。`
      : `請在假的環境裡，讓流程在${p.at}這一刻斷線一次。重開之後，從外面看每一步各做了幾次，應該都是 1 次。也告訴我這個流程總共有幾個時間點、你試了幾個。`;
    sayBox.replaceChildren(h('p', {}, h('strong', {}, `你挑了第 ${pick + 1} 點。`), '驗收的時候，可以這樣交代：'), quote, copy);
  }

  build();
}
