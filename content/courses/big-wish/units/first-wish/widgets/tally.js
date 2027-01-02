// 收貨前加一次：讀者貼上 AI 列的各項數字，再填它寫的總數與自己手上的數字。
// 每一句結論都由目前三個輸入算出來；示意數字是故意放的不合格示意（12 個月加起來 499，不是 500）。

const DEMO = {
  items: ['1 月 38 張', '2 月 41 張', '3 月 45 張', '4 月 39 張', '5 月 44 張', '6 月 40 張',
    '7 月 43 張', '8 月 42 張', '9 月 37 張', '10 月 46 張', '11 月 41 張', '12 月 43 張'].join('\n'),
  total: '500',
  own: '500',
};

const CSS = `
.tl { display: grid; gap: .75rem; }
.tl p { margin: 0; }
.tl-field { display: grid; gap: .3rem; }
.tl-label { font-weight: 700; line-height: 1.5; color: var(--ac-fg); }
.tl-hint { font-size: .88rem; line-height: 1.55; color: var(--ac-fg-muted); }
.tl textarea, .tl input { box-sizing: border-box; width: 100%; min-height: 44px; padding: .5rem .65rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: 1rem; line-height: 1.5; }
.tl textarea { min-height: 7.5rem; resize: vertical; }
.tl textarea:focus-visible, .tl input:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 1px; }
.tl-line { line-height: 1.6; color: var(--ac-fg); overflow-wrap: anywhere; }
.tl-line b { font-weight: 700; }
.tl-line[data-tone="bad"] b { color: var(--ac-danger); }
.tl-line[data-tone="ok"] b { color: var(--ac-ok); }
.tl-bar { display: flex; flex-wrap: wrap; gap: .5rem; }
.tl .ac-btn { min-height: 44px; }
.tl .ac-wnote { margin: 0; line-height: 1.65; }
.tl-ask { display: grid; gap: .4rem; padding: .6rem .7rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.tl-ask-text { line-height: 1.65; color: var(--ac-fg); overflow-wrap: anywhere; }
.tl-ask .ac-btn { justify-self: start; }
`;

// 全形數字、標點轉半形
const half = (s) => String(s ?? '').replace(/[０-９．，]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
const round = (n) => Math.round(n * 100) / 100;
const fmt = (n) => String(round(n));
const same = (a, b) => Math.abs(round(a) - round(b)) < 1e-9;

// 一行只有數字與分隔符號 → 全部都算；一行裡有其他字（「1 月 38 張」）→ 取最後一個數字
function parseItems(text) {
  const out = [];
  for (const raw of half(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const nums = line.match(/\d+(?:\.\d+)?/g);
    if (!nums) continue;
    if (/^[\d\s,、.;；]+$/.test(line)) out.push(...nums.map(Number));
    else out.push(Number(nums[nums.length - 1]));
  }
  return out;
}

// 單一數字欄位：空白 → null；看不懂 → NaN
function parseOne(text) {
  const s = half(text).trim().replace(/[張個筆元件]$/, '').trim();
  if (!s) return null;
  return /^\d+(?:\.\d+)?$/.test(s) ? Number(s) : NaN;
}

export function mount(el, ctx) {
  const { h, note, escapeHtml, copyButton } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('tally', {
    default: { items: '', total: '', own: '' },
    validate: (v) => ['items', 'total', 'own'].every((k) => typeof v?.[k] === 'string'),
  });
  const st = store.get();

  const items = h('textarea', { id: `${el.id || 'tl'}-items`, rows: '6', spellcheck: 'false', placeholder: '例如：\n1 月 38 張\n2 月 41 張' });
  const total = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '例如 500' });
  const own = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '例如資料夾顯示的檔案數' });
  items.value = st.items; total.value = st.total; own.value = st.own;

  const lineItems = h('p', { class: 'tl-line', 'aria-live': 'polite' });
  const lineTotal = h('p', { class: 'tl-line', 'aria-live': 'polite' });
  const lineOwn = h('p', { class: 'tl-line', 'aria-live': 'polite' });
  const demoNote = h('p', { class: 'tl-hint' });
  const verdict = note({ tone: 'info' });
  const askText = h('p', { class: 'tl-ask-text' });
  const ask = h('div', { class: 'tl-ask' },
    h('p', { class: 'tl-hint' }, '貼回去問它的話：'), askText,
    copyButton(() => askText.textContent, { label: '複製這句', text: true }));

  const field = (label, hint, input, line) => {
    const id = `${el.id || 'tl'}-${Math.random().toString(36).slice(2, 8)}`;
    input.id = id;
    return h('div', { class: 'tl-field' },
      h('label', { class: 'tl-label', for: id }, label),
      hint ? h('p', { class: 'tl-hint' }, hint) : null,
      input, line);
  };

  const demoBtn = h('button', { type: 'button', class: 'ac-btn' }, '填入示意數字');
  const clearBtn = h('button', { type: 'button', class: 'ac-btn' }, '清空');

  el.append(h('div', { class: 'tl' },
    h('div', { class: 'tl-bar' }, demoBtn, clearBtn),
    demoNote,
    field('① 它列的各項數字', '從它的回覆複製過來，一行一項。像「1 月 38 張」這樣的一行，取最後一個數字。', items, lineItems),
    field('② 它寫的總數', '它的回覆裡有寫總數就填；沒寫就空著。', total, lineTotal),
    field('③ 你手上的數字', '不是它給的數字，例如資料夾顯示的檔案數、你自己數過的張數。', own, lineOwn),
    verdict, ask,
  ));

  const setLine = (node, tone, html) => { node.dataset.tone = tone; node.innerHTML = html; };

  function render() {
    store.set({ items: items.value, total: total.value, own: own.value });
    const nums = parseItems(items.value);
    const n = nums.length;
    const S = round(nums.reduce((a, b) => a + b, 0));
    const T = parseOne(total.value);
    const M = parseOne(own.value);
    const isDemo = items.value === DEMO.items;
    demoNote.textContent = isDemo
      ? '這組收據數字是我們故意放的不合格示意，不是哪個 AI 真的交出來的。看看下面三行怎麼說；也可以改任何一格，結論會跟著變。'
      : '';
    demoNote.hidden = !isDemo;

    // 整體判斷
    const bad = [];
    if (n && Number.isFinite(T) && !same(T, S)) bad.push(`各項加起來 ${fmt(S)}，它寫的總數是 ${fmt(T)}，差 ${fmt(Math.abs(S - T))}`);
    if (n && Number.isFinite(M) && !same(M, S)) bad.push(`各項加起來 ${fmt(S)}，你手上是 ${fmt(M)}，差 ${fmt(Math.abs(S - M))}`);
    const invalid = [Number.isNaN(T) ? '②' : null, Number.isNaN(M) ? '③' : null].filter(Boolean);
    let short; let tone;
    if (!n) { short = '還沒有數字可以加'; tone = 'info'; }
    else if (bad.length) { short = '對不起來，先別收'; tone = 'bad'; }
    else if (M === null || Number.isNaN(M)) { short = '還沒跟你手上的數字比'; tone = 'warn'; }
    else { short = '對得上，可以收'; tone = 'ok'; }
    const tag = ` 整體：<b>${short}</b>。`;

    // ① 底下
    if (!n) setLine(lineItems, 'info', `還沒讀到數字。${tag}`);
    else setLine(lineItems, tone, `讀到 ${n} 個數字：${nums.map(fmt).join('、')}，加起來是 <b>${fmt(S)}</b>。${tag}`);

    // ② 底下
    const cmp = (node, v, who) => {
      if (v === null) setLine(node, 'info', `還沒填。${tag}`);
      else if (Number.isNaN(v)) setLine(node, 'warn', `看不懂這一格，請只填一個數字。${tag}`);
      else if (!n) setLine(node, 'info', `${who} ${fmt(v)}。① 還沒有數字，先貼各項才有得比。${tag}`);
      else if (same(v, S)) setLine(node, tone, `${who} ${fmt(v)}，各項加起來也是 ${fmt(S)}：一樣。${tag}`);
      else setLine(node, tone, `${who} ${fmt(v)}，各項加起來是 ${fmt(S)}：<b>差 ${fmt(Math.abs(S - v))}</b>。${tag}`);
    };
    cmp(lineTotal, T, '它寫');
    cmp(lineOwn, M, '你手上是');

    // 整體結論
    const warnBad = invalid.length ? `（${invalid.join('、')} 看不懂，先改成數字。）` : '';
    if (!n) {
      verdict.say('先把它列的各項數字貼進 ①。它的回覆裡如果根本沒有數字、只說「完成了」，就把願望裡「驗收」那一句再貼一次，請它把數字補上來。', 'info');
    } else if (bad.length) {
      verdict.say(`<strong>對不起來，先別收。</strong>${bad.map(escapeHtml).join('；')}。不要自己猜漏了哪一項，把下面這句貼回去問它。${warnBad}`, 'bad');
    } else if (M === null || Number.isNaN(M)) {
      const withT = Number.isFinite(T) ? `，和它寫的總數 ${fmt(T)} 一樣` : '';
      verdict.say(`各項加起來 ${fmt(S)}${withT}。不過到這裡的數字都是它給的，再在 ③ 填一個你手上的數字比一次，才算對過。${warnBad}`, 'warn');
    } else {
      const withT = Number.isFinite(T) ? `，也和它寫的總數一樣` : '';
      verdict.say(`<strong>對得上，可以收。</strong>各項加起來 ${fmt(S)}，和你手上的 ${fmt(M)} 一樣${withT}。${warnBad}`, 'ok');
    }

    if (n && bad.length) {
      const parts = [`你列的各項加起來是 ${fmt(S)}（一共 ${n} 項）`];
      if (Number.isFinite(T)) parts.push(`你寫的總數是 ${fmt(T)}`);
      if (Number.isFinite(M)) parts.push(`我這邊是 ${fmt(M)}`);
      askText.textContent = `${parts.join('，')}，對不起來。請逐項重新對一次，列出差在哪一項，附上那一項的原始資料。`;
      ask.hidden = false;
    } else {
      ask.hidden = true;
    }
  }

  for (const input of [items, total, own]) ctx.on(input, 'input', render);
  ctx.on(demoBtn, 'click', () => {
    items.value = DEMO.items; total.value = DEMO.total; own.value = DEMO.own;
    render();
  });
  ctx.on(clearBtn, 'click', () => {
    items.value = ''; total.value = ''; own.value = '';
    store.reset();
    render();
    items.focus();
  });
  render();
}
