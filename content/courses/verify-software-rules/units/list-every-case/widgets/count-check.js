// 交回來的列舉表，總數對不對：讀者填欄位與每個欄位的值，即時看到乘出來的總數、哪些欄位沒有算進「沒填／填錯」，
// 再填入表上寫的總數比對。預設是示意的借設備規則（4 × 4 × 2 = 32），讀者可以換成自己的規則。
// 改內容時，unit.md 裡 <ac-widget> 的替代說明要一起改。

const MAX_ROWS = 5;
const DEFAULT = {
  rows: [
    { name: '設備種類', values: '筆電、投影機、相機、沒填' },
    { name: '借用天數', values: '當天還、一週內、超過一週、沒填' },
    { name: '有沒有登記', values: '登記了、沒登記' },
  ],
  claimed: '',
};
const ODD = /沒填|填錯|空白|不認得|沒寫/;

const CSS = `
.cc { display: grid; gap: .85rem; line-height: 1.6; }
.cc p { margin: 0; }
.cc-rows { display: grid; gap: .6rem; margin: 0; padding: 0; list-style: none; }
.cc-row { display: grid; grid-template-columns: minmax(0, 9rem) minmax(0, 1fr) auto; gap: .45rem .55rem; align-items: end; padding: .6rem .7rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.cc-row[data-narrow="true"] { grid-template-columns: minmax(0, 1fr) auto; }
.cc-row[data-narrow="true"] .cc-f-name { grid-column: 1 / -1; }
.cc-f { display: grid; gap: .15rem; font-size: .84rem; color: var(--ac-fg-muted); }
.cc input[type="text"], .cc input[type="number"] { width: 100%; min-height: 40px; padding: .3rem .5rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: 1rem; box-sizing: border-box; }
.cc-n { min-width: 3.6rem; padding-bottom: .45rem; text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
.cc-row .cc-del { grid-column: 1 / -1; justify-self: start; }
.cc .ac-btn { min-height: 40px; }
.cc-total { padding: .6rem .8rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: 1.05rem; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.cc-total b { font-size: 1.35rem; }
.cc-msg { display: grid; gap: .3rem; padding: .6rem .8rem; border-left: 4px solid var(--ac-warn); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .95rem; }
.cc-msg[data-state="ok"] { border-left-color: var(--ac-ok); }
.cc-msg[data-state="idle"] { border-left-color: var(--ac-border-strong); }
.cc-msg:empty { display: none; }
.cc-claim { display: grid; grid-template-columns: minmax(0, 1fr) 8rem; gap: .55rem; align-items: center; }
.cc-foot { display: flex; flex-wrap: wrap; gap: .5rem; justify-content: space-between; }
`;

const okState = (s) => s && typeof s === 'object' && Array.isArray(s.rows) && s.rows.length >= 1 && s.rows.length <= MAX_ROWS
  && s.rows.every((r) => r && typeof r.name === 'string' && typeof r.values === 'string') && typeof s.claimed === 'string';

const split = (text) => [...new Set(text.split(/[、,，;；\s]+/).map((x) => x.trim()).filter(Boolean))];

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('count', { default: DEFAULT, validate: okState, version: 1 });
  const uid = Math.random().toString(36).slice(2, 8);
  let narrow = false;

  const list = h('ol', { class: 'cc-rows', 'aria-label': '判斷時會看的欄位' });
  const total = h('p', { class: 'cc-total', role: 'status', 'aria-live': 'polite' });
  const gaps = h('div', { class: 'cc-msg', 'aria-live': 'polite' });
  const claimIn = h('input', { type: 'number', min: 0, step: 1, inputmode: 'numeric', id: `cc-claim-${uid}`, oninput: () => save({ claimed: claimIn.value.trim() }) });
  const compare = h('div', { class: 'cc-msg', 'aria-live': 'polite' });
  const add = h('button', { type: 'button', class: 'ac-btn', onclick: () => { const s = store.get(); save({ rows: [...s.rows, { name: '', values: '' }] }, true); } }, '＋ 加一個欄位');
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); build(); } }, '回到示意的例子');

  el.append(h('div', { class: 'cc' },
    h('p', {}, '每一列是一個欄位，值用頓號隔開。預設是一條示意的規則：借設備，看設備種類、借幾天、有沒有登記。換成你自己的也可以。'),
    list,
    h('div', { class: 'cc-foot' }, add, reset),
    total, gaps,
    h('div', { class: 'cc-claim' }, h('label', { for: claimIn.id }, '交回來的表，寫著總共幾種？'), claimIn),
    compare));

  function save(patch, rebuild = false) {
    store.set({ ...store.get(), ...patch });
    if (rebuild) build(); else render();
  }

  let rowViews = [];
  function build() {
    const s = store.get();
    rowViews = s.rows.map((r, i) => {
      const name = h('input', { type: 'text', value: r.name, id: `cc-name-${uid}-${i}`, placeholder: '例如：假別', oninput: () => edit(i, { name: name.value }) });
      const values = h('input', { type: 'text', value: r.values, id: `cc-val-${uid}-${i}`, placeholder: '例如：病假、事假、沒填', oninput: () => edit(i, { values: values.value }) });
      const n = h('span', { class: 'cc-n' });
      const del = h('button', { type: 'button', class: 'ac-btn ac-btn--sm cc-del', disabled: s.rows.length <= 1, onclick: () => { const cur = store.get(); save({ rows: cur.rows.filter((_, j) => j !== i) }, true); } }, '拿掉這個欄位');
      const li = h('li', { class: 'cc-row', 'data-narrow': String(narrow) },
        h('label', { class: 'cc-f cc-f-name', for: name.id }, `欄位 ${i + 1}`, name),
        h('label', { class: 'cc-f', for: values.id }, '可能的值', values),
        n, del);
      return { li, n };
    });
    list.replaceChildren(...rowViews.map((v) => v.li));
    claimIn.value = s.claimed;
    render();
  }

  function edit(i, patch) {
    const s = store.get();
    save({ rows: s.rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  }

  function render() {
    const s = store.get();
    const counts = s.rows.map((r) => split(r.values).length);
    rowViews.forEach((v, i) => { v.n.textContent = `${counts[i]} 種`; });
    add.disabled = s.rows.length >= MAX_ROWS;
    const product = counts.reduce((a, b) => a * b, 1);
    const label = (r, i) => (r.name.trim() ? `「${r.name.trim()}」` : `欄位 ${i + 1}`);

    if (counts.some((c) => c === 0)) {
      total.replaceChildren('還有欄位沒有填值，先把每個欄位可能的值都寫上。');
    } else {
      total.replaceChildren(`${counts.join(' × ')} = `, h('b', {}, product.toLocaleString('zh-TW')), ' 種');
    }

    const noOdd = s.rows.map((r, i) => ({ r, i })).filter(({ r }) => split(r.values).length && !split(r.values).some((v) => ODD.test(v)));
    if (noOdd.length) {
      gaps.dataset.state = 'warn';
      gaps.replaceChildren(
        h('strong', {}, `${noOdd.map(({ r, i }) => label(r, i)).join('、')}：沒有「沒填」或「填錯」。`),
        h('span', {}, '真的不會發生嗎？會的話就加進去，總數也會跟著變。'));
    } else {
      gaps.dataset.state = 'ok';
      gaps.replaceChildren(h('span', {}, '每個欄位都算進了「沒填」或「填錯」。'));
    }

    const claimed = s.claimed === '' ? NaN : Number(s.claimed);
    if (!Number.isFinite(claimed) || counts.some((c) => c === 0)) {
      compare.dataset.state = 'idle';
      compare.replaceChildren(h('span', {}, '填進表上寫的總數，就能比對。'));
    } else if (claimed === product) {
      compare.dataset.state = 'ok';
      compare.replaceChildren(h('strong', {}, '對得上。'), h('span', {}, '接著看表裡有沒有「沒填」「填錯」，再看它有沒有真的拿去問過程式。'));
    } else if (claimed < product) {
      compare.dataset.state = 'warn';
      compare.replaceChildren(h('strong', {}, `少了 ${(product - claimed).toLocaleString('zh-TW')} 種。`), h('span', {}, '有些組合沒有排進去，也就沒有人決定它該放還是該擋。請它補齊，再交一次。'));
    } else {
      compare.dataset.state = 'warn';
      compare.replaceChildren(h('strong', {}, `多了 ${(claimed - product).toLocaleString('zh-TW')} 種。`), h('span', {}, '可能有重複的列，或它看的值比你寫的多。請它列出每個欄位的值，說明總數怎麼算的。'));
    }
  }

  ctx.onResize(({ width }) => {
    const next = width < 460;
    if (next === narrow) return;
    narrow = next;
    list.querySelectorAll('.cc-row').forEach((li) => { li.dataset.narrow = String(narrow); });
  });
  build();
}
