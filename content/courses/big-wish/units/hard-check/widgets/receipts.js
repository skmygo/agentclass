// 收據驗收：AI 把 12 張收據打成表格，說「12 筆都整理好了，加總無誤」。
// 讀者用三個不寫程式的動作自己驗，各抓得到一種錯：
//   數 → 漏了一張；加 → 總數寫錯；對原件 → 有一個數字是編的（隨便抽三張多半抽不到）。
// 收據、表格和 AI 的話都是編的，錯也是刻意放的，畫面上有說明。數字一律從 RECEIPTS 算，不要手打在文字裡。

// paid：收據上的金額；ai：AI 抄錯時寫的數字；look：stain 弄髒、hand 手寫；missing：AI 漏掉的那張
const RECEIPTS = [
  { id: 'poster', name: '海報輸出', shop: '影印店', line: '海報 4 張 × 90', paid: 360 },
  { id: 'water', name: '礦泉水', shop: '超市', line: '礦泉水 2 箱 × 149', paid: 298 },
  { id: 'drum', name: '鼓組租借', shop: '樂器行', line: '鼓組 1 天', paid: 2400 },
  { id: 'program', name: '節目單影印', shop: '影印店', line: '影印 150 張 × 3', paid: 450 },
  { id: 'battery', name: '麥克風電池', shop: '五金行', line: '電池 2 組 × 120', paid: 240 },
  { id: 'lunch', name: '便當', shop: '便當店', line: '便當 20 個 × 85', paid: 1700, ai: 1500, look: 'stain' },
  { id: 'tape', name: '布膠帶', shop: '五金行', line: '布膠帶 3 捲 × 45', paid: 135 },
  { id: 'taxi', name: '計程車', shop: '計程車行', line: '載器材 1 趟', paid: 285 },
  { id: 'ice', name: '冰塊', shop: '超商', line: '冰塊 4 包 × 30', paid: 120 },
  { id: 'flower', name: '謝幕花束', shop: '花店', line: '花束 1 把', paid: 500, look: 'hand' },
  { id: 'cord', name: '延長線', shop: '五金行', line: '延長線 1 條', paid: 399 },
  { id: 'parking', name: '停車費', shop: '停車場', line: '停車 3 小時 × 30', paid: 90, missing: true },
];
const ROWS = RECEIPTS.filter((r) => !r.missing);
const LOST = RECEIPTS.find((r) => r.missing);
const FAKE = ROWS.find((r) => r.ai);
const written = (r) => r.ai ?? r.paid; // 表格上寫的金額
const add = (xs, f) => xs.reduce((n, x) => n + f(x), 0);
const SUM = add(ROWS, written); // 表格那一欄真的加起來
const CLAIM = 6867; // AI 說的總數
const TRUE = add(RECEIPTS, (r) => r.paid); // 12 張收據真的花了多少
const PICK = 3; // 11 列裡錯 1 列，隨便抽 3 列抽不到它的機會是 8/11，約七成
const ids = new Set(ROWS.map((r) => r.id));
const byId = Object.fromEntries(ROWS.map((r) => [r.id, r]));
const yuan = (n) => n.toLocaleString('en-US');

const TOOLS = [{ id: 'count', t: '數' }, { id: 'add', t: '加' }, { id: 'match', t: '對原件' }];

// 抓完之後帶走的驗收句，貼在自己的要求後面
export const ASK = `做完之後告訴我三個數字：我給你幾張、表格有幾筆、金額一共多少。
看不清楚的不要猜，寫「看不清楚」。
手寫、弄髒、退貨、外幣的，另外列出來。
我會自己數、自己加，再拿那幾張對原件。`;

const CSS = `
.rc { --rc-paper: color-mix(in srgb, #fffdf5 90%, var(--ac-bg)); --rc-ink: #2b2721; display: flex; flex-direction: column; gap: .7rem; }
.rc p { margin: 0; }
.rc-say { display: grid; gap: .35rem; line-height: 1.6; }
.rc-bubble { width: fit-content; max-width: 100%; padding: .5rem .8rem; border: 1px solid var(--ac-border-strong); border-radius: 4px 14px 14px 14px; background: var(--ac-surface); font-weight: 700; }
.rc-bubble b { color: var(--ac-mark); }
.rc-dock { position: sticky; top: 3.5rem; z-index: 5; display: grid; gap: .5rem; margin: 0 -.6rem; padding: .5rem .6rem; background: var(--ac-bg-elev); border-bottom: 1px solid var(--ac-border); }
@media (max-height: 520px) { .rc-dock { position: static; } }
.rc-work { display: flex; flex-direction: column; gap: .5rem; }
.rc-tools { display: grid; grid-template-columns: 1fr 1fr 1.35fr auto; gap: .4rem; align-items: stretch; }
.rc-tool { min-height: 44px; padding: .3rem .4rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .95rem; font-weight: 700; line-height: 1.2; cursor: pointer; }
.rc-tool:hover { border-color: var(--ac-accent); }
.rc-tool[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-accent); box-shadow: inset 0 -3px 0 var(--ac-accent); }
.rc-tool.is-done::after { content: " ✓"; color: var(--ac-ok); }
.rc-found { display: grid; place-content: center; padding: 0 .3rem; font-size: .78rem; line-height: 1.25; text-align: center; color: var(--ac-fg-muted); }
.rc-found b { display: block; font-size: 1rem; color: var(--ac-fg); font-variant-numeric: tabular-nums; }
.rc-found.is-all b { color: var(--ac-accent); }
.rc-panel { display: grid; gap: .45rem; font-size: .95rem; line-height: 1.55; }
.rc-panel[data-tone="bad"] { color: var(--ac-danger); }
.rc-panel[data-tone="got"] { padding: .5rem .7rem; border-left: 3px solid var(--ac-ok); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-ok-soft); }
.rc-acts { display: flex; flex-wrap: wrap; gap: .4rem; }
.rc .ac-btn { min-height: 44px; white-space: normal; }
.rc-acts .ac-btn { min-width: 3.2rem; font-size: .95rem; }
.rc-calc { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem; }
.rc-calc > div { padding: .25rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); color: var(--ac-fg); font-size: .78rem; line-height: 1.35; }
.rc-calc b { display: block; font-size: 1.25rem; font-variant-numeric: tabular-nums; }
.rc-table { margin: 0; padding: 0; list-style: none; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); overflow: hidden; }
.rc-table > li { margin: 0; border-top: 1px solid var(--ac-border); }
.rc-table > li:first-child { border-top: 0; }
.rc-row { display: grid; grid-template-columns: 1.7rem minmax(0, 1fr) auto 3.6rem; gap: .55rem; align-items: center; width: 100%; min-height: 44px; padding: .2rem .5rem; border: 0; background: var(--ac-bg-elev); color: var(--ac-fg); font: inherit; font-size: .95rem; line-height: 1.3; text-align: left; cursor: pointer; }
.rc-row:hover { background: var(--ac-surface); }
.rc-row:focus-visible, .rc-tool:focus-visible { outline: none; box-shadow: inset var(--ac-focus-ring); }
.rc-row.is-on { background: var(--ac-accent-soft); }
.rc-row.is-bad { background: var(--ac-danger-soft); }
.rc-amt { font-variant-numeric: tabular-nums; font-weight: 600; text-align: right; }
.rc-tag { font-size: .78rem; font-weight: 700; text-align: right; color: var(--ac-accent); }
.rc-row.is-bad .rc-tag { color: var(--ac-danger); }
.rc-lost { display: flex; justify-content: space-between; gap: .5rem; padding: .5rem; color: var(--ac-danger); background: var(--ac-danger-soft); font-size: .9rem; font-weight: 700; }
.rc-thumb { position: relative; width: 1.45rem; height: 1.85rem; border-radius: 2px; overflow: hidden; box-shadow: 0 0 0 1px color-mix(in srgb, var(--rc-ink) 35%, transparent);
  background: repeating-linear-gradient(180deg, transparent 0 4px, color-mix(in srgb, var(--rc-ink) 45%, transparent) 4px 5px) 4px 3px / calc(100% - 8px) calc(100% - 7px) no-repeat, var(--rc-paper); }
.rc-thumb[data-look="stain"] { transform: rotate(-5deg); }
.rc-thumb[data-look="stain"]::after { content: ""; position: absolute; right: -3px; bottom: -2px; width: 1.15rem; height: 1rem; border-radius: 48% 52% 62% 38%; background: rgba(112, 66, 20, .82); }
.rc-thumb[data-look="hand"] { background: var(--rc-paper); }
.rc-thumb svg { display: block; width: 100%; height: 100%; }
.rc-open { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr); gap: .7rem; align-items: center; padding: .7rem .6rem .9rem; background: var(--ac-surface); }
.rc-open[hidden] { display: none; }
.rc-paper { position: relative; display: grid; gap: .25rem; padding: .7rem .7rem .9rem; background: var(--rc-paper); color: var(--rc-ink); font-size: .88rem; line-height: 1.45;
  --rc-edge: linear-gradient(#000 0 0) top / 100% calc(100% - 5px) no-repeat, radial-gradient(circle at 5px 0, #000 4.6px, transparent 5px) bottom left / 10px 5px repeat-x; -webkit-mask: var(--rc-edge); mask: var(--rc-edge); }
.rc-paper b, .rc-paper strong { color: inherit; } /* 內文的 strong 會跟著深色模式變淺，紙上的字不能跟 */
.rc-paper b { text-align: center; font-size: .95rem; }
.rc-paper span { padding: .25rem 0; border-top: 1px dashed color-mix(in srgb, var(--rc-ink) 50%, transparent); }
.rc-paper strong { display: flex; justify-content: space-between; padding-top: .3rem; border-top: 1px dashed color-mix(in srgb, var(--rc-ink) 50%, transparent); font-size: 1.02rem; font-variant-numeric: tabular-nums; }
.rc-paper[data-look="hand"], .rc-paper[data-look="stain"] { color: #1f4785; font-family: "Segoe Print", "Bradley Hand", "Kaiti TC", "DFKai-SB", KaiTi, cursive; }
.rc-blot { position: absolute; right: -.35rem; bottom: -.1rem; width: 3.6rem; height: 2.9rem; border-radius: 46% 54% 58% 42% / 55% 48% 52% 45%; background: radial-gradient(ellipse at 45% 45%, #6b3f16 0 48%, #7d4c1e 62%, rgba(125, 76, 30, .55) 74%, transparent 78%); }
.rc-ask { display: grid; gap: .45rem; font-size: .9rem; line-height: 1.45; }
.rc-ask b { display: block; font-size: 1.2rem; font-variant-numeric: tabular-nums; }
.rc-end { display: grid; gap: .6rem; padding-top: .8rem; border-top: 1px solid var(--ac-border); line-height: 1.65; }
.rc-end[hidden] { display: none; }
.rc-end h4 { margin: 0; font-size: 1.05rem; color: var(--ac-fg); }
.rc-end ul { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.rc-end li { display: grid; grid-template-columns: 4rem minmax(0, 1fr); gap: .5rem; margin: 0; }
.rc-end li b { color: var(--ac-accent); }
.rc-copy { margin: 0; padding: .65rem .8rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-code-bg); color: var(--ac-code-fg); font: inherit; font-size: .92rem; line-height: 1.65; white-space: pre-wrap; }
.rc-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.rc-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.rc-foot .ac-btn { flex: none; }
@container (min-width: 600px) {
  .rc-work { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 1.1rem; align-items: start; }
  .rc-dock { order: 2; top: 4.5rem; margin: 0; padding: 0; border: 0; gap: .7rem; }
}
@media (prefers-reduced-motion: no-preference) {
  .rc-row.is-new { animation: rc-in .35s ease-out backwards; }
  @keyframes rc-in { from { background: var(--ac-accent); } }
}
`;

const okMsg = (m) => m === null || m === 'same' || /^n:\d+$/.test(m) || (/^(ok|no|draw):/.test(m) && m.split(':')[1].split(',').every((x) => ids.has(x)));
const fresh = () => ({ mode: 'count', got: [], num: [], sum: [], ok: [], open: null, msg: null });

export function mount(el, ctx) {
  const { h, svg, copyText } = ctx.lib;
  ctx.css(CSS);
  el.style.overflow = 'clip'; // 外框原本是 hidden，裡面的 sticky 會失效；clip 一樣會裁切圓角
  // mode：正在用哪一招；got：抓到了哪些；num：數的時候標過的列；sum：加過的列；ok：對過原件、確定一樣的列；
  // open：正在看哪一張收據；msg：上一個動作的回饋代號
  const all = (v) => Array.isArray(v) && v.every((x) => ids.has(x));
  const store = ctx.persist('receipts', {
    default: fresh(),
    validate: (v) => TOOLS.some((t) => t.id === v?.mode) && Array.isArray(v.got) && v.got.every((g) => TOOLS.some((t) => t.id === g))
      && all(v.num) && all(v.sum) && all(v.ok) && (v.open === null || ids.has(v.open)) && okMsg(v.msg),
  });
  const st = () => store.get();
  const got = (id) => st().got.includes(id);

  /* ---- 固定的骨架：列和工具只建一次，之後只改內容，鍵盤焦點才不會跑掉 ---- */
  const tools = TOOLS.map((t) => h('button', { type: 'button', class: 'rc-tool', 'data-tool': t.id, onclick: () => go(t.id) }, t.t));
  const found = h('div', { class: 'rc-found', role: 'status' });
  const panel = h('div', { class: 'rc-panel', 'aria-live': 'polite' });
  const dock = h('div', { class: 'rc-dock' }, h('div', { class: 'rc-tools', role: 'group', 'aria-label': '驗收的三招' }, tools, found), panel);
  const rows = Object.fromEntries(ROWS.map((r) => {
    const tag = h('span', { class: 'rc-tag' });
    const btn = h('button', { type: 'button', class: 'rc-row', 'data-row': r.id, onclick: () => tap(r.id) },
      h('span', { class: 'rc-thumb', 'data-look': r.look, 'aria-hidden': 'true' }, r.look === 'hand' ? svg('svg', { viewBox: '0 0 23 30' }, svg('path', { d: 'M4 8q2-4 4 0t4 0 4 0 4-1M4 15q3-4 5 0t5-1 4 0M4 23q4-4 6 0t7-2', fill: 'none', stroke: '#24539a', 'stroke-width': 1.4, 'stroke-linecap': 'round' })) : ''), h('span', {}, r.name), h('span', { class: 'rc-amt' }, yuan(written(r))), tag);
    const box = h('div', { class: 'rc-open', hidden: true }, paper(r), h('div', { class: 'rc-ask' },
      h('div', {}, '表格寫的', h('b', {}, `${yuan(written(r))} 元`)),
      h('button', { type: 'button', class: 'ac-btn', 'data-say': 'same', onclick: () => judge(r.id, true) }, '一樣'),
      h('button', { type: 'button', class: 'ac-btn', 'data-say': 'diff', onclick: () => judge(r.id, false) }, '不一樣')));
    return [r.id, { li: h('li', {}, btn, box), btn, box, tag }];
  }));
  const lost = h('li', { class: 'rc-lost', hidden: true }, h('span', {}, `漏掉的：${LOST.name}`), h('span', {}, `${LOST.paid} 元`));
  const table = h('ul', { class: 'rc-table', 'aria-label': 'AI 打好的表格' }, Object.values(rows).map((r) => r.li), lost);
  const end = h('div', { class: 'rc-end', hidden: true, tabindex: '-1' },
    h('h4', {}, '三種動作，各抓到一個錯'),
    h('ul', {},
      h('li', {}, h('b', {}, '數'), h('span', {}, `漏了一張：${LOST.name} ${LOST.paid} 元`)),
      h('li', {}, h('b', {}, '加'), h('span', {}, `總數寫錯：${yuan(SUM)} 寫成 ${yuan(CLAIM)}`)),
      h('li', {}, h('b', {}, '對原件'), h('span', {}, `數字是編的：${FAKE.name} ${yuan(FAKE.paid)} 寫成 ${yuan(FAKE.ai)}`))),
    h('p', {}, `12 張其實花了 ${yuan(TRUE)} 元。照它說的 ${yuan(CLAIM)} 元去報帳，你要自己貼 ${TRUE - CLAIM} 元。`),
    h('p', {}, h('strong', {}, '「加總無誤」只是它寫的一句話。你數過、加過、對過，才算驗收。')),
    h('p', {}, '下次接在你的要求後面（聊天視窗可用）：'),
    h('pre', { class: 'rc-copy' }, ASK),
    copyBtn());
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); render(); tools[0].focus({ preventScroll: true }); reveal(dock); } }, '重來');
  el.append(h('div', { class: 'rc' },
    h('div', { class: 'rc-say' }, h('p', {}, `AI 把 ${RECEIPTS.length} 張收據打成了表格。它說：`), h('p', { class: 'rc-bubble' }, '「', h('b', {}, '12 筆'), '都整理好了，', h('b', {}, '加總無誤'), '，一共 ', h('b', {}, `${yuan(CLAIM)} 元`), '。」')),
    h('div', { class: 'rc-work' }, dock, table),
    end,
    h('div', { class: 'rc-foot' }, h('small', {}, '收據和 AI 的話是我們編的，三個錯也是我們放的。'), reset)));

  /** 畫一張收據；弄髒的那張只看得到總數的前兩碼 */
  function paper(r) {
    const stain = r.look === 'stain';
    return h('div', { class: 'rc-paper', 'data-look': r.look, role: 'group', 'aria-label': `${r.name}的收據` }, h('b', {}, r.shop), h('span', {}, r.line),
      h('strong', {}, h('i', { style: { fontStyle: 'normal' } }, '合計'), h('i', { style: { fontStyle: 'normal', marginRight: stain ? '2.9rem' : null } }, stain ? yuan(r.paid).slice(0, 3) : `${yuan(r.paid)} 元`)),
      stain ? [h('span', { class: 'rc-blot', style: { padding: '0', border: '0' }, 'aria-hidden': 'true' }), h('em', { class: 'ac-sr-only' }, '後面被弄髒了，看不清楚')] : '');
  }

  function copyBtn() {
    const label = '複製這段驗收句';
    let timer = 0;
    const b = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', 'data-copy': '', style: { justifySelf: 'start' }, onclick: async () => {
      const ok = await copyText(ASK);
      b.textContent = ok ? '已複製 ✓' : '複製失敗，請長按上面的字';
      clearTimeout(timer);
      timer = setTimeout(() => { b.textContent = label; }, 2400);
    } }, label);
    ctx.signal.addEventListener('abort', () => clearTimeout(timer));
    return b;
  }

  /** 捲到看得見：上面留給網站標頭和貼住的工具列，下面留給右下角的浮動按鈕 */
  function reveal(x) {
    const stuck = getComputedStyle(dock).position === 'sticky' && x !== dock && !dock.contains(x) && dock.getBoundingClientRect().width > el.clientWidth * 0.8;
    const top = 64 + (stuck ? dock.offsetHeight : 0);
    const r = x.getBoundingClientRect();
    const by = r.top < top ? r.top - top : Math.max(0, Math.min(r.bottom - (innerHeight - 72), r.top - top));
    if (by) scrollBy({ top: by, behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  /* ---- 動作 ---- */
  function change(fn) { const s = st(); fn(s); store.save(); render(); }
  const win = (s, id) => { if (!s.got.includes(id)) s.got.push(id); s.msg = null; s.open = null; };
  const toggle = (xs, x) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);

  function go(mode) { change((s) => { s.mode = mode; s.msg = null; s.open = null; }); }

  function tap(id) {
    const { mode } = st();
    if (mode === 'count') change((s) => { s.num = toggle(s.num, id); });
    else if (mode === 'add') change((s) => { if (!s.got.includes('add')) { s.sum = toggle(s.sum, id); s.msg = null; } });
    else {
      change((s) => { s.open = s.open === id ? null : id; s.msg = null; });
      if (st().open) reveal(rows[id].li);
    }
  }

  function judge(id, same) {
    const right = same === (id !== FAKE.id);
    change((s) => {
      if (!right) { s.msg = `no:${id}`; return; }
      if (id === FAKE.id) { win(s, 'match'); return; }
      if (!s.ok.includes(id)) s.ok.push(id);
      s.open = null; s.msg = `ok:${id}`;
    });
    if (right) { rows[id].btn.focus({ preventScroll: true }); reveal(rows[id].li); }
  }

  function draw() {
    const pool = ROWS.map((r) => r.id);
    const hand = Array.from({ length: PICK }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    change((s) => {
      s.ok = [...new Set([...s.ok, ...hand.filter((x) => x !== FAKE.id)])];
      s.open = hand.includes(FAKE.id) ? FAKE.id : null;
      s.msg = `draw:${hand.join()}`;
    });
    for (const id of hand) { const b = rows[id].btn; b.classList.remove('is-new'); void b.offsetWidth; b.classList.add('is-new'); }
    if (st().open) reveal(rows[FAKE.id].li);
  }

  /* ---- 畫面 ---- */
  function render() {
    const s = st();
    tools.forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.tool === s.mode)); b.classList.toggle('is-done', got(b.dataset.tool)); });
    found.replaceChildren('抓到', h('b', {}, `${s.got.length}／3`));
    found.classList.toggle('is-all', s.got.length === 3);
    for (const r of ROWS) {
      const { btn, box, tag } = rows[r.id];
      const bad = r === FAKE && got('match');
      const n = s.num.indexOf(r.id) + 1;
      const on = s.mode === 'count' ? n > 0 : s.mode === 'add' ? s.sum.includes(r.id) : s.ok.includes(r.id);
      btn.classList.toggle('is-on', on && !(bad && s.mode === 'match'));
      btn.classList.toggle('is-bad', bad && s.mode === 'match');
      tag.textContent = bad && s.mode === 'match' ? `✗ ${yuan(r.paid)}` : !on ? '' : s.mode === 'count' ? `第 ${n} 列` : s.mode === 'add' ? '已加' : '✓ 一樣';
      if (s.mode === 'match') { btn.removeAttribute('aria-pressed'); btn.setAttribute('aria-expanded', String(s.open === r.id)); } else { btn.removeAttribute('aria-expanded'); btn.setAttribute('aria-pressed', String(on)); }
      box.hidden = !(s.mode === 'match' && s.open === r.id);
    }
    lost.hidden = !got('count');
    end.hidden = s.got.length < 3;
    reset.disabled = JSON.stringify(s) === JSON.stringify(fresh());
    renderPanel();
  }

  const btn = (label, onclick, primary = false) => h('button', { type: 'button', class: `ac-btn${primary ? ' ac-btn--primary' : ''}`, onclick }, label);

  function renderPanel() {
    const s = st();
    const had = panel.contains(document.activeElement);
    panel.dataset.tone = got(s.mode) ? 'got' : 'info';
    panel.replaceChildren(...(got(s.mode) ? caught(s) : { count: askCount, add: askAdd, match: askMatch }[s.mode](s)).filter(Boolean));
    if (had && !panel.contains(document.activeElement)) (panel.querySelector('.ac-btn--primary, button') || tools[TOOLS.findIndex((t) => t.id === s.mode)]).focus({ preventScroll: true });
  }

  const warn = (text) => h('p', { style: { color: 'var(--ac-danger)', fontWeight: '600' } }, text);

  function askCount(s) {
    return [
      h('p', {}, h('strong', {}, `收據有 ${RECEIPTS.length} 張。表格有幾列？`), '自己數，點一列會標上號碼。'),
      h('div', { class: 'rc-acts' }, [10, 11, 12, 13].map((n) => btn(String(n), () => change((x) => { if (n === ROWS.length) win(x, 'count'); else x.msg = `n:${n}`; })))),
      s.msg?.startsWith('n:') && warn(s.msg === `n:${RECEIPTS.length}` ? `${RECEIPTS.length} 是它說的。從第一列點起，再數一次。` : '不對，從第一列點起，再數一次。'),
    ];
  }

  function askAdd(s) {
    const mine = add(s.sum, (id) => written(byId[id]));
    const full = s.sum.length === ROWS.length;
    return [
      h('div', { class: 'rc-calc' }, h('div', {}, `你加的（${s.sum.length}／${ROWS.length} 列）`, h('b', {}, yuan(mine))), h('div', {}, '它說的', h('b', {}, yuan(CLAIM)))),
      full ? h('div', { class: 'rc-acts', style: { alignItems: 'center' } }, h('strong', {}, '一樣嗎？'), btn('一樣', () => change((x) => { x.msg = 'same'; })), btn('不一樣', () => change((x) => win(x, 'add'))))
        : h('div', { class: 'rc-acts', style: { alignItems: 'center' } }, h('span', { style: { flex: '1 1 8rem' } }, '點一列，加一筆。'), btn(s.sum.length ? '剩下的一次加完' : '一次加完', () => change((x) => { x.sum = ROWS.map((r) => r.id); }))),
      s.msg === 'same' && warn('長得很像。一個字一個字比，再看一次。'),
    ];
  }

  function askMatch(s) {
    const [k, v = ''] = (s.msg || '').split(':');
    const r = byId[v];
    const hand = k === 'draw' ? v.split(',') : [];
    const hit = hand.includes(FAKE.id);
    return [
      !k && h('p', {}, h('strong', {}, '點一列，看原本的收據。'), '先挑長得最怪的。'),
      k === 'ok' && h('p', {}, h('strong', {}, `${r.name}一樣。`), `對過 ${s.ok.length} 張了，換一張。看看左邊的小圖，哪張最怪？`),
      k === 'no' && warn(r === FAKE ? '再看一次收據上的合計。開頭是多少？' : `再看一次：收據是 ${yuan(r.paid)} 元，表格也是 ${yuan(r.paid)} 元。`),
      k === 'draw' && (hit ? h('p', {}, h('strong', {}, `抽到了${FAKE.name}那張。`), '往下看，一樣嗎？')
        : h('p', {}, h('strong', {}, `抽到${hand.map((x) => byId[x].name).join('、')}，都一樣。`), `可是錯還沒抓到。隨便抽 ${PICK} 張，十次大約有七次抽不到它。改挑長得最怪的。`)),
      !s.open && h('div', { class: 'rc-acts' }, btn(k === 'draw' ? `再抽 ${PICK} 張` : `隨便抽 ${PICK} 張`, draw)),
    ];
  }

  function caught(s) {
    const text = {
      count: ['抓到：漏了一張。', `收據 ${RECEIPTS.length} 張，表格只有 ${ROWS.length} 列，少了${LOST.name}。`],
      add: ['抓到：總數是錯的。', `加起來是 ${yuan(SUM)}，它寫 ${yuan(CLAIM)}，還說「加總無誤」。`],
      match: ['抓到：這個數字是編的。', `合計弄髒了，只看得到 ${yuan(FAKE.paid).slice(0, 3)}。20 個 × 85 元是 ${yuan(FAKE.paid)}，它填了 ${yuan(FAKE.ai)}，也沒說看不清楚。`],
    }[s.mode];
    const next = TOOLS.find((t) => !s.got.includes(t.id));
    return [h('p', {}, h('strong', {}, text[0]), text[1]),
      h('div', { class: 'rc-acts' }, next ? btn(`下一招：${next.t}`, () => go(next.id), true) : btn('三個都抓到了，看總結', () => { end.scrollIntoView({ block: 'start', behavior: ctx.reducedMotion ? 'auto' : 'smooth' }); end.focus({ preventScroll: true }); }, true))];
  }

  render();
}
