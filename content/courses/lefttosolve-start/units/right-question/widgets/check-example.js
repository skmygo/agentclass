// 驗 AI 給的例子：讀者輸入兩個數（自己的、AI 給的，或按快速填入），先自己判斷三項
// （加起來是不是大於 2 的偶數、兩個是不是都是奇數、兩個是不是都是質數），再揭曉畫面從輸入算出來的結果對照。
// 每一項都寫出怎麼算的；三項都判斷對才給 ✓，只有結論碰巧對不算。所有文字都從目前的輸入與作答算出來。
// 快速填入的四組是我們準備的示意（畫面上有寫明），其中 7 和 13 乍看可以，算了才發現兩個都是質數。
// 看過答案的那一組數（不分先後）記在 seen：之後同一組再判斷、再揭曉都標明是看過答案後的重答，不給 ✓。

const MAX = 999999999;

const PRESETS = [
  { a: '1', b: '7' },
  { a: '9', b: '15' },
  { a: '7', b: '13' },
  { a: '1', b: '1' },
];

const CHECKS = [
  { id: 'sum', q: '兩個數加起來，是大於 2 的偶數嗎？', need: true },
  { id: 'odd', q: '兩個數都是奇數嗎？', need: true },
  { id: 'prime', q: '兩個數都是質數嗎？', need: false },
];

const fmt = (n) => n.toLocaleString('en-US');
const pairKey = (a, b) => (a <= b ? `${a},${b}` : `${b},${a}`); // 7 和 13、13 和 7 算同一組
const word = (v) => (v ? '是' : '不是');

// 讀一個輸入框：回傳 {n} 或 {err}
function parse(raw, which) {
  const s = String(raw ?? '')
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[－−]/g, '-')
    .replace(/[．]/g, '.')
    .trim();
  if (s === '') return { empty: true, err: `${which}還沒填。` };
  if (/^-\s*\d/.test(s)) return { err: `${which}是負數。這個練習只看 0 以上的整數，請換一個。` };
  if (/^\d*\.\d+$|^\d+\.$/.test(s)) return { err: `${which}「${s}」有小數點，不是整數。請輸入像 7、15 這樣的整數。` };
  if (!/^\d+$/.test(s)) return { err: `${which}「${s.length > 12 ? `${s.slice(0, 12)}…` : s}」不是數字。請只打 0 到 9。` };
  const digits = s.replace(/^0+(?=\d)/, '');
  if (digits.length > 9 || Number(digits) > MAX) return { err: `${which}太大了。這個練習只算到 ${fmt(MAX)}，請換小一點的數。` };
  return { n: Number(digits) };
}

const isOdd = (n) => n % 2 === 1;
function smallestSplit(n) {
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return d;
  return null;
}
const isPrime = (n) => n >= 2 && smallestSplit(n) === null;

function truth(a, b) {
  const s = a + b;
  return { sum: s > 2 && s % 2 === 0, odd: isOdd(a) && isOdd(b), prime: isPrime(a) && isPrime(b) };
}
const usable = (t) => t.sum && t.odd && !t.prime;
const passes = (c, v) => v === c.need; // 這一項的答案是不是「符合」

// 每一項怎麼算的
function evenText(n) {
  return n % 2 === 0 ? `${fmt(n)}÷2＝${fmt(n / 2)}，剛好分完，是偶數` : `${fmt(n)}÷2 會餘 1，是奇數`;
}
function primeText(n) {
  if (n < 2) return `${fmt(n)} 不是質數：質數要比 1 大。`;
  if (n < 4) return `${fmt(n)} 只能寫成 1×${fmt(n)}，拆不開，是質數。`;
  const d = smallestSplit(n);
  if (d) return `${fmt(n)}＝${fmt(d)}×${fmt(n / d)}，拆得開，不是質數。`;
  const r = Math.floor(Math.sqrt(n));
  const tried = r === 2 ? '用 2 去除，除不盡' : `用 2 到 ${fmt(r)} 去除，都除不盡`;
  return `${fmt(n)}：${tried}（${fmt(r + 1)}×${fmt(r + 1)} 已經比 ${fmt(n)} 大，不用再試），拆不開，是質數。`;
}
function howText(id, a, b) {
  const s = a + b;
  if (id === 'sum') {
    if (s % 2 === 1) return `${fmt(a)}＋${fmt(b)}＝${fmt(s)}。${evenText(s)}，不是偶數。`;
    if (s <= 2) return `${fmt(a)}＋${fmt(b)}＝${fmt(s)}。${evenText(s)}，可是沒有大於 2。`;
    return `${fmt(a)}＋${fmt(b)}＝${fmt(s)}。${evenText(s)}，而且比 2 大。`;
  }
  if (id === 'odd') {
    const nums = a === b ? [a] : [a, b];
    const parts = nums.map(evenText);
    const lead = a === b ? `兩個數都是 ${fmt(a)}：` : '';
    return `${lead}${parts.join('；')}。`;
  }
  return (a === b ? [a] : [a, b]).map(primeText).join('');
}

const CSS = `
.cx { display: grid; gap: .85rem; }
.cx p { margin: 0; }
.cx-intro { font-size: .92rem; color: var(--ac-fg-muted); }
.cx .ac-btn, .cx .ac-choice__btn { min-height: 44px; }
.cx .ac-choice__btn { min-width: 4.5rem; }
.cx-pair { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .6rem .75rem; background: var(--ac-surface); display: grid; gap: .3rem; }
.cx-pair p { overflow-wrap: anywhere; }
.cx-pair mark { background: var(--ac-mark-soft); color: inherit; border-radius: 3px; padding: 0 2px; }
.cx-need { font-size: .92rem; }
.cx-inputs { display: flex; flex-wrap: wrap; align-items: flex-end; gap: .5rem; }
.cx-field { display: grid; gap: .2rem; font-size: .88rem; color: var(--ac-fg-muted); }
.cx-field input { width: 8.5rem; max-width: 100%; min-height: 44px; box-sizing: border-box; font: inherit; font-size: 1.25rem; font-weight: 700;
  color: var(--ac-fg); background: var(--ac-bg); border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); padding: .3rem .55rem; }
.cx-field input:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.cx-field input[aria-invalid="true"] { border-color: var(--ac-danger); }
.cx-and { padding-bottom: .65rem; font-weight: 600; }
.cx-status { border-left: 3px solid var(--ac-border-strong); padding: .35rem .6rem; background: var(--ac-surface); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; overflow-wrap: anywhere; }
.cx-status[data-tone="ok"] { border-left-color: var(--ac-ok); }
.cx-status[data-tone="warn"] { border-left-color: var(--ac-warn); }
.cx-status[data-tone="bad"] { border-left-color: var(--ac-danger); }
.cx-presets { display: grid; gap: .35rem; }
.cx-presets p { font-size: .88rem; color: var(--ac-fg-muted); }
.cx-presets div { display: flex; flex-wrap: wrap; gap: .4rem; }
.cx-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .7rem .8rem; display: grid; gap: .7rem; background: var(--ac-bg); }
.cx-card h4 { margin: 0; font-size: 1rem; }
.cx-row { display: grid; gap: .4rem; border-top: 1px solid var(--ac-border); padding-top: .6rem; }
.cx-row > p:first-child { font-weight: 600; }
.cx-hint { font-size: .88rem; color: var(--ac-fg-muted); }
.cx-calc { font-size: .95rem; overflow-wrap: anywhere; }
.cx-mine { font-weight: 600; }
.cx-verdict { border-top: 2px solid var(--ac-border-strong); padding-top: .6rem; display: grid; gap: .5rem; }
.cx-actions { display: flex; flex-wrap: wrap; gap: .4rem; }
.cx-paste { display: grid; gap: .35rem; }
.cx-paste p:first-child { font-size: .88rem; color: var(--ac-fg-muted); }
.cx-paste blockquote { margin: 0; padding: .45rem .6rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); overflow-wrap: anywhere; }
.cx-hist { display: grid; gap: .35rem; }
.cx-hist h4 { margin: 0; font-size: 1rem; }
.cx-hist ul { margin: 0; padding-left: 1.2rem; }
`;

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [a[i], a[k]] = [a[k], a[i]];
  }
  return a;
}

export function mount(el, ctx) {
  const { h, choiceGroup, note, copyButton, escapeHtml } = ctx.lib;
  ctx.css(CSS);

  const DEF = { a: '', b: '', key: null, j: {}, revealed: false, hist: [], seen: [] };
  const valid = (v) => v && typeof v === 'object' && typeof v.a === 'string' && typeof v.b === 'string'
    && v.j && typeof v.j === 'object' && Object.values(v.j).every((x) => x === 'yes' || x === 'no')
    && typeof v.revealed === 'boolean' && Array.isArray(v.hist)
    && (v.seen === undefined || (Array.isArray(v.seen) && v.seen.every((x) => typeof x === 'string')));
  const store = ctx.persist('pair', { default: DEF, validate: valid, version: 1 });
  const st = JSON.parse(JSON.stringify(store.get()));
  // 舊存檔沒有 seen：從「你驗過的」補回來（那些都已經揭曉過）
  if (!Array.isArray(st.seen)) {
    st.seen = st.hist.filter((x) => Number.isInteger(x?.a) && Number.isInteger(x?.b)).map((x) => pairKey(x.a, x.b));
  }
  const isSeen = (a, b) => st.seen.includes(pairKey(a, b));
  // 目前這一次揭曉是不是看過答案之後的重答（揭曉時記下，之後畫面都照它寫）
  const retryNote = '這一組你已經看過答案，換一組數再試才算。';
  function unseenPresets() {
    return PRESETS.filter((p) => !isSeen(Number(p.a), Number(p.b))).map((p) => `${p.a} 和 ${p.b}`);
  }
  const save = () => store.set(JSON.parse(JSON.stringify(st)));
  const yesNo = shuffle([{ id: 'yes', label: '是' }, { id: 'no', label: '不是' }]);
  const uid = Math.random().toString(36).slice(2, 8);

  // --- 版面 ---
  const intro = h('p', { class: 'cx-intro' },
    '輸入 AI 給你的兩個數（或你自己想的、或按下面的快速填入），先在三項各自判斷「是」或「不是」，再按「揭曉算出來的結果」對照。三項都判斷對才給 ✓。');
  const pair = h('div', { class: 'cx-pair' },
    h('p', {}, '甲：每個大於 2 的偶數，都能寫成兩個', h('mark', {}, '質數'), '相加。'),
    h('p', {}, '乙：每個大於 2 的偶數，都能寫成兩個', h('mark', {}, '奇數'), '相加。'),
    h('p', { class: 'cx-need' }, '要的例子：兩個數相加，在乙算數（加起來是大於 2 的偶數，兩個都是奇數），在甲不算數（兩個不都是質數）。'));

  const mkInput = (label, key) => {
    const id = `cx-${uid}-${key}`;
    const input = h('input', { id, type: 'text', inputmode: 'numeric', autocomplete: 'off', spellcheck: 'false',
      value: st[key], 'aria-describedby': `cx-${uid}-status` });
    input.addEventListener('input', () => { st[key] = input.value; onNumbers(); });
    return { input, el: h('label', { class: 'cx-field', for: id }, label, input) };
  };
  const inA = mkInput('第一個數', 'a');
  const inB = mkInput('第二個數', 'b');
  const status = h('p', { class: 'cx-status', id: `cx-${uid}-status`, 'aria-live': 'polite' });
  const presets = h('div', { class: 'cx-presets' },
    h('p', {}, '快速填入（我們準備的示意例子，不是哪個 AI 真的給過的；有的是故意放的、不合格的例子）：'),
    h('div', {}, ...PRESETS.map((p) => h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
      st.a = p.a; st.b = p.b; inA.input.value = p.a; inB.input.value = p.b; onNumbers();
    } }, `${p.a} 和 ${p.b}`))));

  const card = h('div', { class: 'cx-card' });
  const histBox = h('div', { class: 'cx-hist' });
  el.append(h('div', { class: 'cx' }, intro, pair,
    h('div', { class: 'cx-inputs' }, inA.el, h('span', { class: 'cx-and', 'aria-hidden': 'true' }, '和'), inB.el),
    status, presets, card, histBox));

  // --- 狀態 ---
  function current() {
    const pa = parse(st.a, '第一個數');
    const pb = parse(st.b, '第二個數');
    if (pa.n == null || pb.n == null) return { errs: [pa, pb].filter((p) => p.err && !(p.empty && pa.empty && pb.empty)).map((p) => p.err), bothEmpty: !!(pa.empty && pb.empty), pa, pb };
    return { a: pa.n, b: pb.n, key: `${pa.n},${pb.n}` };
  }

  function onNumbers() {
    const cur = current();
    const key = cur.key ?? null;
    if (key !== st.key) { st.key = key; st.j = {}; st.revealed = false; st.retry = false; }
    save();
    render();
  }

  function judgedAll() { return CHECKS.every((c) => st.j[c.id]); }
  function readerUsable() { return st.j.sum === 'yes' && st.j.odd === 'yes' && st.j.prime === 'no'; }

  function render() {
    const cur = current();
    inA.input.setAttribute('aria-invalid', String(!!(cur.pa && cur.pa.err && !cur.pa.empty)));
    inB.input.setAttribute('aria-invalid', String(!!(cur.pb && cur.pb.err && !cur.pb.empty)));

    // 輸入框正下方：提示或結果
    if (cur.key == null) {
      status.dataset.tone = cur.bothEmpty ? 'info' : 'warn';
      status.textContent = cur.bothEmpty
        ? '兩格都還沒填。輸入兩個數，或按下面的快速填入。'
        : `${cur.errs.join(' ')}兩個數都填好，才能開始判斷。`;
    } else if (!st.revealed) {
      const n = CHECKS.filter((c) => st.j[c.id]).length;
      status.dataset.tone = 'info';
      const again = isSeen(cur.a, cur.b);
      status.dataset.tone = again ? 'warn' : 'info';
      status.textContent = (n < 3
        ? `要驗的是 ${fmt(cur.a)} 和 ${fmt(cur.b)}。下面三項你判斷了 ${n} 項，判斷完再按「揭曉算出來的結果」。`
        : `要驗的是 ${fmt(cur.a)} 和 ${fmt(cur.b)}。照你的判斷，這個例子${readerUsable() ? '能用' : '不能用'}。按「揭曉算出來的結果」對照。`)
        + (again ? `${retryNote}這次可以再練，但不算數、不給 ✓。` : '');
    } else {
      const t = truth(cur.a, cur.b);
      const ok = usable(t);
      const right = CHECKS.filter((c) => st.j[c.id] && (st.j[c.id] === 'yes') === t[c.id]).length;
      const all = right === 3;
      const bad = CHECKS.map((c, i) => (passes(c, t[c.id]) ? null : i + 1)).filter(Boolean);
      status.dataset.tone = all && !st.retry ? 'ok' : 'warn';
      status.textContent = `算出來：${fmt(cur.a)} 和 ${fmt(cur.b)} ${ok ? '能用，在乙算數、在甲不算數' : `不能用，第 ${bad.join('、')} 項不符合`}。`
        + (st.retry
          ? `這是看過答案之後的重答：${right} 項和算出來的一樣，不算數，不給 ✓。${retryNote}`
          : (all ? '你三項都判斷對了 ✓' : `你三項判斷對了 ${right} 項，這次不給 ✓。`));
    }

    renderCard(cur);
    renderHist();
  }

  function renderCard(cur) {
    const ready = cur.key != null;
    const t = ready ? truth(cur.a, cur.b) : null;
    const rows = CHECKS.map((c, i) => {
      const locked = !ready || st.revealed;
      const group = choiceGroup(yesNo.map((x) => ({ ...x, disabled: locked })), {
        label: `第 ${i + 1} 項：${c.q}`, value: st.j[c.id] ?? null,
        onChange: (id) => {
          if (!id || st.revealed || current().key !== st.key) return;
          st.j[c.id] = id;
          save();
          render();
          card.querySelector(`[data-row="${c.id}"] .ac-choice__btn[aria-pressed="true"]`)?.focus();
        },
      });
      const parts = [
        h('p', {}, `${i + 1}. ${c.q}`),
        h('p', { class: 'cx-hint' }, `要「${word(c.need)}」，這一項才符合。`),
        group.el,
      ];
      if (ready && st.revealed) {
        const v = t[c.id];
        const mine = st.j[c.id];
        const mineRight = mine && (mine === 'yes') === v;
        const box = note({ tone: mineRight ? 'ok' : 'warn', live: false });
        box.say(`<strong>算出來：${word(v)}，${passes(c, v) ? '符合' : '不符合'}。</strong>${escapeHtml(howText(c.id, cur.a, cur.b))}`
          + `<br><span class="cx-mine">${mine
            ? `你判斷「${mine === 'yes' ? '是' : '不是'}」：${st.retry ? `${mineRight ? '和算出來的一樣' : '不對'}（看過答案之後的重答，不算數）` : (mineRight ? '對 ✓' : '不對')}`
            : '你沒有判斷這一項。'}</span>`,
        mineRight && !st.retry ? 'ok' : 'warn');
        parts.push(box);
      }
      return h('div', { class: 'cx-row', 'data-row': c.id }, ...parts);
    });

    const verdict = h('div', { class: 'cx-verdict' });
    const actions = h('div', { class: 'cx-actions' });
    if (!ready) {
      verdict.append(h('p', { class: 'cx-hint' }, '先在上面填好兩個數，才能判斷。'));
    } else if (!st.revealed) {
      const n = CHECKS.filter((c) => st.j[c.id]).length;
      verdict.append(h('p', { 'aria-live': 'polite' }, n < 3
        ? `還有 ${3 - n} 項沒判斷。沒判斷的項目不算對，揭曉後這次就不給 ✓。`
        : `照你的判斷：這個例子${readerUsable() ? '能用，在乙算數、在甲不算數' : `不能用，第 ${CHECKS.map((c, i) => (passes(c, st.j[c.id] === 'yes') ? null : i + 1)).filter(Boolean).join('、')} 項不符合`}。`));
      if (isSeen(cur.a, cur.b)) {
        verdict.append(h('p', { class: 'cx-hint' }, `${retryNote}這次判斷完揭曉，只給你對照，不算數、不給 ✓。`));
      }
      actions.append(h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => {
        st.revealed = true;
        st.retry = isSeen(cur.a, cur.b);
        if (!st.retry) st.seen = [...st.seen, pairKey(cur.a, cur.b)];
        const tt = truth(cur.a, cur.b);
        const right = CHECKS.filter((c) => st.j[c.id] && (st.j[c.id] === 'yes') === tt[c.id]).length;
        st.hist = [{ a: cur.a, b: cur.b, right, n: CHECKS.filter((c) => st.j[c.id]).length, ok: usable(tt), retry: st.retry }, ...st.hist].slice(0, 6);
        save();
        render();
        status.scrollIntoView?.({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
      } }, '揭曉算出來的結果'));
    } else {
      const ok = usable(t);
      const right = CHECKS.filter((c) => st.j[c.id] && (st.j[c.id] === 'yes') === t[c.id]).length;
      const missing = CHECKS.map((c, i) => (st.j[c.id] ? null : i + 1)).filter(Boolean);
      const wrong = CHECKS.map((c, i) => (st.j[c.id] && (st.j[c.id] === 'yes') !== t[c.id] ? i + 1 : null)).filter(Boolean);
      const fb = note({ tone: right === 3 && !st.retry ? 'ok' : 'warn' });
      let msg;
      if (st.retry) {
        const left = unseenPresets();
        msg = `<strong>這一組你已經看過答案，這次不給 ✓。</strong>`
          + `這次的判斷有 ${right} 項和算出來的一樣，可是你先看過了答案，不算數。算出來的結論：這個例子${ok ? '能用' : '不能用'}。`
          + `換一組數再試才算：${left.length ? `自己想兩個數，或按快速填入裡還沒驗過的（${escapeHtml(left.join('、'))}）。` : '自己想兩個數（快速填入的四組你都看過答案了）。'}`;
      } else if (right === 3) {
        msg = `<strong>✓ 三項都判斷對了。</strong>結論也跟著對：這個例子${ok ? '能用' : '不能用'}。`;
      } else {
        const bits = [];
        if (wrong.length) bits.push(`第 ${wrong.join('、')} 項判斷不對`);
        if (missing.length) bits.push(`第 ${missing.join('、')} 項沒有判斷`);
        msg = `<strong>三項判斷對了 ${right} 項，這次不給 ✓。</strong>${bits.join('，')}。`;
        if (!missing.length) {
          const mineOk = readerUsable();
          msg += mineOk === ok
            ? `你的結論（${ok ? '能用' : '不能用'}）和算出來的一樣，但那是碰巧：結論要從三項都判斷對推出來。`
            : `你的結論是「${mineOk ? '能用' : '不能用'}」，算出來是「${ok ? '能用' : '不能用'}」。`;
        }
        msg += '看上面每一項怎麼算的，再換一組試試。';
      }
      fb.say(msg, right === 3 && !st.retry ? 'ok' : 'warn');
      verdict.append(fb);
      if (!ok) {
        const failing = CHECKS.filter((c) => !passes(c, t[c.id]));
        const tail = { sum: '所以在乙不算數。', odd: '所以不是兩個都是奇數，在乙不算數。', prime: '所以兩個都是質數，在甲也算數。' };
        const text = `你給的 ${fmt(cur.a)} 和 ${fmt(cur.b)} 不能用：${failing.map((c) => howText(c.id, cur.a, cur.b) + tail[c.id]).join('')}`
          + '請換一個例子：兩個數相加，在乙算數，在甲不算數。';
        verdict.append(h('div', { class: 'cx-paste' },
          h('p', {}, '如果這是 AI 給你的，可以把算出來的結果貼回去：'),
          h('blockquote', {}, text),
          h('div', {}, copyButton(() => text, { label: '複製這段話', text: true }))));
      }
      actions.append(h('button', { type: 'button', class: 'ac-btn', onclick: () => {
        st.j = {}; st.revealed = false; st.retry = false; save(); render();
      } }, '藏起結果，重新判斷'));
    }

    card.replaceChildren(
      h('h4', {}, ready ? `驗 ${fmt(cur.a)} 和 ${fmt(cur.b)}` : '驗這兩個數'),
      ...rows, verdict, actions);
  }

  function renderHist() {
    if (!st.hist.length) { histBox.replaceChildren(); return; }
    histBox.replaceChildren(
      h('h4', {}, '你驗過的'),
      h('ul', {}, ...st.hist.map((x) => h('li', {},
        `${fmt(x.a)} 和 ${fmt(x.b)}：${x.ok ? '能用' : '不能用'}；${x.retry
          ? `看過答案之後的重答，${x.right}／3 項和算出來的一樣，不算數`
          : (x.n === 0 ? '你沒有先判斷' : `你判斷對了 ${x.right}／3 項${x.right === 3 ? ' ✓' : ''}`)}`))),
      h('div', {}, h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
        const keepSeen = st.seen; // 看過答案的組數不因清掉紀錄而變回沒看過
        store.reset();
        Object.assign(st, JSON.parse(JSON.stringify(DEF)), { seen: keepSeen });
        save();
        inA.input.value = ''; inB.input.value = '';
        render();
      } }, '全部清掉重來')));
  }

  // 載入時：存檔裡的數字若和 key 對不上（例如被改過），以目前輸入為準
  if ((current().key ?? null) !== st.key) { st.key = current().key ?? null; st.j = {}; st.revealed = false; st.retry = false; }
  if (typeof st.retry !== 'boolean') st.retry = false;
  render();
}
