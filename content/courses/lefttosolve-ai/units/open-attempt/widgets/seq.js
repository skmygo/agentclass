// A261307 數列步進器：a(1)=1，a(n+1) = |a(n) − gcd(a(n), 7n+6)|。
// 讀者一步一步算（或直接跳到下一個 a(n)=0），每碰到一個零點就檢查 7n+6 是不是質數，列進「零點清單」。
// 只算到 n=100000（和沙盒實跑的範圍相同）。掛載時用同一套算法重算前 25 步與 n ≤ 100000 的零點，
// 和 runs/a261307.json 裡 Python 真的跑出來的輸出逐行比對，結果顯示在最下面：讀者猜過之後才出現，
// 而且只比對到讀者目前算到的 n（不提前露出後面的零點）；算到 n=100000 才顯示完整的一句。
// 「先猜」：跳到零點之前先選「n>2 的零點，7n+6 會是質數嗎？」；碰到 n>2 的零點後揭曉「目前看到的結果」
// （這是開放問題，沒有標準答案，所以只說數值和猜測一不一致）。揭曉後猜測鎖住；看過零點之後才猜、
// 或按「重來」後再猜，都標成「看過答案之後的重答，不算數」，不說一致與否。
// 最下面的比例條（對數）對照：你算到的 n、沙盒的 10⁵、偵察員的約 5·10¹³（2026-12-15 紀錄），以及猜想要的「所有 n」。

const N_MAX = 100000;
const SCOUT = 5e13;            // 2026-12-15 紀錄：偵察員用加速算法驗到約 5·10¹³
const LOG_MAX = 14;            // 比例條的右端：10¹⁴
const GUESSES = [
  { id: 'always', label: '每次都是質數' },
  { id: 'sometimes', label: '有時候不是質數' },
  { id: 'none', label: 'n>2 之後不會再有 0' },
];
const RUN = 'a261307';

const CSS = `
.sq { display: grid; gap: .7rem; }
.sq-formula { margin: 0; font: .95rem/1.6 var(--ac-font-mono); background: var(--ac-surface); border: 1px solid var(--ac-border);
  border-radius: var(--ac-radius-sm); padding: .45rem .65rem; overflow-x: auto; }
.sq-now { border: 2px solid var(--ac-accent); border-radius: var(--ac-radius); padding: .6rem .75rem; display: grid; gap: .3rem; background: var(--ac-bg); }
.sq-now p { margin: 0; }
.sq-calc { font: 1rem/1.7 var(--ac-font-mono); overflow-wrap: anywhere; }
.sq-calc mark { background: var(--ac-mark); color: inherit; border-radius: 3px; padding: 0 .15rem; }
.sq-say { font-size: .92rem; }
.sq-bar { display: flex; flex-wrap: wrap; gap: .45rem; }
.sq-bar .ac-btn { min-height: 44px; }
.sq-hist { width: auto; min-width: min(100%, 22rem); border-collapse: collapse; font: .84rem var(--ac-font-mono); }
.sq-hist th, .sq-hist td { text-align: right; padding: .2rem .35rem; border-bottom: 1px solid var(--ac-border); white-space: nowrap; }
.sq-hist th { color: var(--ac-fg-muted); font-weight: 600; font-family: var(--ac-font-sans); }
.sq-hist tr.is-big td { background: var(--ac-accent-soft); }
.sq-hist tr.is-zero td { background: var(--ac-ok-soft); font-weight: 700; }
.sq-histwrap { overflow-x: auto; }
.sq-zeros h5 { margin: 0 0 .35rem; font-size: .95rem; }
.sq-zlist { display: flex; flex-wrap: wrap; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.sq-z { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); padding: .3rem .55rem; font: .84rem/1.4 var(--ac-font-mono); background: var(--ac-surface); }
.sq-z.is-prime { border-color: var(--ac-ok); }
.sq-z.is-skip { border-style: dashed; color: var(--ac-fg-muted); }
.sq-z b { font-family: var(--ac-font-sans); }
.sq-empty { color: var(--ac-fg-muted); font-size: .9rem; margin: 0; }
.sq-guess { border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); padding: .55rem .65rem; display: grid; gap: .45rem; background: var(--ac-surface); }
.sq-guess p { margin: 0; }
.sq-guess-q { font-weight: 700; }
.sq-gopts { display: flex; flex-wrap: wrap; gap: .4rem; }
.sq-gopts .ac-btn { min-height: 44px; }
.sq-gstat { font-size: .88rem; color: var(--ac-fg-muted); }
.sq-gopts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); box-shadow: 0 0 0 2px var(--ac-accent-soft); font-weight: 700; }
.sq-reveal { border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft); padding: .45rem .65rem; border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; font-size: .93rem; }
.sq-far { display: grid; gap: .4rem; }
.sq-far h5 { margin: 0; font-size: .95rem; }
.sq-frow { display: grid; grid-template-columns: minmax(10rem, 15rem) 1fr; gap: .2rem .6rem; align-items: center; font-size: .86rem; }
.sq-frow > span:first-child { color: var(--ac-fg-muted); }
.sq-frow strong { color: var(--ac-fg); font-family: var(--ac-font-mono); font-weight: 600; }
.sq-ftrack { position: relative; height: 18px; }
.sq-fbar { position: absolute; left: 0; top: 2px; bottom: 2px; border-radius: 3px; background: var(--ac-cat-1); min-width: 3px; }
.sq-fbar.is-you { background: var(--ac-cat-3); }
.sq-fbar.is-scout { background: var(--ac-cat-2); }
.sq-fbar.is-all { right: 0; background: linear-gradient(90deg, var(--ac-fg-subtle) 80%, transparent); }
.sq-fnote { margin: 0; font-size: .84rem; color: var(--ac-fg-muted); }
@container (max-width: 460px) { .sq-frow { grid-template-columns: 1fr; } }
.sq-check { font-size: .86rem; color: var(--ac-fg-muted); margin: 0; }
.sq-check.is-ok { color: var(--ac-ok); }
.sq-check.is-bad { color: var(--ac-danger); }
`;

function gcd(x, y) { while (y) { [x, y] = [y, x % y]; } return x; }
function isPrime(m) {
  if (m < 2) return false;
  for (let d = 2; d * d <= m; d++) if (m % d === 0) return false;
  return true;
}
const fmt = (n) => String(n);   // 不加千分位：和實跑紀錄的寫法一致，方便對照

// 和 a261307.py 同一套算法：回傳 {terms: 前 k 步的列, zeros: [{n, p}]}
function compute(k, upto) {
  let a = 1;
  const terms = [];
  const zeros = [];
  for (let n = 1; n <= upto; n++) {
    const p = 7 * n + 6;
    const g = gcd(a, p);
    if (n <= k) terms.push({ n, a, p, g, next: Math.abs(a - g) });
    if (a === 0) zeros.push({ n, p });
    a = Math.abs(a - g);
  }
  return { terms, zeros };
}

export async function mount(el, ctx) {
  const { h, findStep, outputLines } = ctx.lib;
  ctx.css(CSS);

  const saved = ctx.persist('seq', {
    default: { n: 1, a: 1, guess: null, late: false, seen: false },
    validate: (v) => v && Number.isInteger(v.n) && Number.isInteger(v.a) && v.n >= 1 && v.n <= N_MAX && v.a >= 0,
    version: 3,
  });
  // late：這次的猜測是在看過 n>2 的零點之後才選的（不算數）；seen：曾經看過揭曉（按「重來」也不清掉）
  let { n, a, guess, late, seen } = saved.get();
  if (!GUESSES.some((g) => g.id === guess)) guess = null;
  late = !!late && !!guess;
  seen = !!seen;
  const save = () => saved.set({ n, a, guess, late, seen });
  let cmp = null;       // 和沙盒實跑比對的結果（讀到紀錄後才有）
  let hist = [];
  let say = '';

  // 零點清單：從頭重算到目前的 n（很快），保證和目前狀態一致
  const zerosUpTo = (m) => compute(0, m).zeros;

  const now = h('div', { class: 'sq-now', 'aria-live': 'polite' });
  const step1 = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary' }, '算下一項');
  const step10 = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '連算 10 項');
  const jump = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '跳到下一個 a(n)=0');
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '重來');
  const tbody = h('tbody');
  const table = h('table', { class: 'sq-hist' },
    h('caption', { class: 'ac-sr-only' }, '最近算過的幾步'),
    h('thead', {}, h('tr', {}, ...['n', 'a(n)', '7n+6', 'gcd', 'a(n+1)'].map((t) => h('th', { scope: 'col' }, t)))),
    tbody);
  const zl = h('ul', { class: 'sq-zlist', 'aria-label': '找到的零點' });
  const check = h('p', { class: 'sq-check' });
  const bigSeen = () => zerosUpTo(n).some((z) => z.n > 2);
  const gbtns = GUESSES.map((g) => h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'data-g': g.id,
    onclick: () => {
      if (guess && bigSeen()) return;             // 揭曉後鎖住
      guess = g.id;
      late = seen || bigSeen();                   // 看過零點／看過揭曉之後才猜：不算數
      save(); render();
    } }, g.label));
  const gstat = h('p', { class: 'sq-gstat' });
  const reveal = h('p', { class: 'sq-reveal', 'aria-live': 'polite' });
  const guessBox = h('div', { class: 'sq-guess' },
    h('p', { class: 'sq-guess-q' }, '先猜：n>2 時碰到 a(n)=0，7n+6 會是質數嗎？'),
    h('div', { class: 'sq-gopts', role: 'group', 'aria-label': '你的猜測' }, ...gbtns),
    gstat);
  const farRows = h('div', { class: 'sq-far-rows' });
  const far = h('div', { class: 'sq-far' },
    h('h5', {}, '驗到哪裡了？（長條用對數比例）'), farRows,
    h('p', { class: 'sq-fnote' }, '算得再遠，都只是有限的一段；猜想說的是「所有 n>2」，沒有盡頭。'));

  el.append(h('div', { class: 'sq' },
    h('p', { class: 'sq-formula' }, 'a(1) = 1，a(n+1) = |a(n) − gcd(a(n), 7n+6)|'),
    guessBox,
    now,
    h('div', { class: 'sq-bar' }, step1, step10, jump, reset),
    reveal,
    h('div', { class: 'sq-histwrap' }, table),
    h('div', { class: 'sq-zeros' }, h('h5', {}, `零點清單（n ≤ ${fmt(N_MAX)}）`), zl),
    far,
    check));

  // 前進一步：回傳這一步的列
  function advance() {
    const p = 7 * n + 6;
    const g = gcd(a, p);
    const row = { n, a, p, g, next: Math.abs(a - g) };
    hist.push(row);
    if (hist.length > 6) hist.shift();
    n += 1;
    a = row.next;
    return row;
  }

  function go(kind) {
    if (n >= N_MAX) { say = `已經算到 n = ${fmt(N_MAX)}（這個互動只算到這裡，和沙盒實跑的範圍相同）。按「重來」從頭開始。`; render(); return; }
    if (kind === 'one' || kind === 'ten') {
      const times = kind === 'one' ? 1 : 10;
      let last;
      for (let i = 0; i < times && n < N_MAX; i++) last = advance();
      say = last.a === 0
        ? `a(${fmt(last.n)}) 是 0：gcd(0, ${fmt(last.p)}) 就是 ${fmt(last.p)} 本身，所以下一項跳成 ${fmt(last.next)}，再從那裡往下減。`
        : last.g > 1
          ? `n = ${fmt(last.n)} 這一步 gcd = ${fmt(last.g)}，比 1 大：a(n) 一次減了 ${fmt(last.g)}。`
          : '大部分時候 gcd = 1，a(n) 就是一步一步往下減 1。';
    } else if (kind === 'jump') {
      const from = n;
      let steps = 0;
      // 先走一步離開目前的 0，再走到下一個 0
      do { advance(); steps++; } while (a !== 0 && n < N_MAX);
      say = a === 0
        ? `從 n = ${fmt(from)} 走了 ${fmt(steps)} 步，碰到下一個 0。`
        : `走到 n = ${fmt(N_MAX)} 都沒有再碰到 0。這個互動只算到這裡；再往後要更大的計算。`;
    }
    save();
    render();
  }

  function render() {
    const p = 7 * n + 6;
    const g = gcd(a, p);
    const zero = a === 0;
    let verdict = '';
    if (zero) {
      verdict = n <= 2
        ? `a(${n}) = 0，7n+6 = ${p}，${isPrime(p) ? '是質數' : '不是質數'}。猜想只管 n>2，所以這個不算反例。`
        : `a(${fmt(n)}) = 0，7n+6 = ${fmt(p)}，${isPrime(p) ? '是質數：猜想在這裡成立。' : '不是質數：這是反例！'}`;
    }
    now.replaceChildren(...[
      h('p', { class: 'sq-calc', html:
        `n = ${fmt(n)}　a(n) = ${zero ? '<mark>0</mark>' : fmt(a)}　7n+6 = ${fmt(p)}<br>`
        + `gcd(${fmt(a)}, ${fmt(p)}) = ${g > 1 ? `<mark>${fmt(g)}</mark>` : fmt(g)}　→　a(n+1) = ${fmt(Math.abs(a - g))}` }),
      verdict ? h('p', { class: 'sq-say' }, h('strong', {}, verdict)) : null,
      say ? h('p', { class: 'sq-say' }, say) : (n === 1 ? h('p', { class: 'sq-say' }, '按「算下一項」從 a(1) 開始。') : null),
    ].filter(Boolean));
    tbody.replaceChildren(...(hist.length ? hist : []).map((r) => h('tr', { class: r.a === 0 ? 'is-zero' : r.g > 1 ? 'is-big' : '' },
      h('td', {}, fmt(r.n)), h('td', {}, fmt(r.a)), h('td', {}, fmt(r.p)), h('td', {}, fmt(r.g)), h('td', {}, fmt(r.next)))));
    if (!hist.length) tbody.append(h('tr', {}, h('td', { colspan: 5, style: { textAlign: 'left' } }, '還沒算。')));
    const zs = zerosUpTo(n);
    zl.replaceChildren(...(zs.length ? zs.map(({ n: zn, p: zp }) => {
      const prime = isPrime(zp);
      const skip = zn <= 2;
      return h('li', { class: `sq-z${skip ? ' is-skip' : prime ? ' is-prime' : ''}` },
        `n=${fmt(zn)}　7n+6=${fmt(zp)}　`, h('b', {}, skip ? `${prime ? '質數' : '不是質數'}（n≤2，不算）` : prime ? '質數 ✓' : '不是質數 ✗'));
    }) : [h('li', { class: 'sq-empty' }, '還沒碰到 a(n)=0。')]));
    step1.disabled = step10.disabled = n >= N_MAX;
    jump.disabled = n >= N_MAX || !guess;
    jump.title = guess ? '' : '先在上面選一個猜測';
    jump.textContent = guess ? '跳到下一個 a(n)=0' : '先猜，才能跳到下一個 0';

    // 猜測揭曉：這是開放問題，沒有標準答案，只說「目前看到的數值」和猜測一不一致
    const big = zs.filter((z) => z.n > 2);
    const locked = !!guess && big.length > 0;
    if (locked && !seen) { seen = true; save(); }
    gbtns.forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.g === guess));
      b.disabled = locked;
    });
    const allPrime = big.every((z) => isPrime(z.p));
    const label = GUESSES.find((g) => g.id === guess)?.label;
    const redo = '（看過答案之後的重答，不算數）';
    let msg = '';
    if (!guess) {
      msg = big.length
        ? '畫面上已經出現 n>2 的零點了。現在選的猜測會標成看過答案之後的重答，不算數；想公平地猜，先按「重來」。'
        : '選一個猜測，再按「跳到下一個 a(n)=0」看看。';
    } else if (!big.length) {
      msg = `你猜「${label}」${late ? redo : ''}。繼續跳，碰到第一個 n>2 的零點就揭曉。`;
    } else {
      const seenTxt = `到 n = ${fmt(n)} 為止，n>2 的零點有 ${big.length} 個，7n+6 ${allPrime ? '全都是質數' : '不全是質數'}。`;
      const match = (guess === 'always' && allPrime) || (guess === 'sometimes' && !allPrime);
      msg = late
        ? `${seenTxt}你猜「${label}」${redo}。`
        : `${seenTxt}你猜「${label}」：${match ? '和目前的數值一致。' : '和目前的數值不一樣。'}`;
      if (n >= N_MAX) msg += '數值上一直都對——但猜想說的是所有 n>2。這是開放問題：還沒有人證明它，所以這裡沒有「標準答案」。';
    }
    reveal.textContent = msg;
    gstat.textContent = !guess
      ? '還沒選。選了才能跳到下一個 0。'
      : locked
        ? `已鎖住：你猜「${label}」${late ? redo : ''}，答案揭曉了。按「重來」可以從頭算，但之後再猜都是看過答案之後的重答，不算數。`
        : `你猜「${label}」${late ? redo : ''}。碰到第一個 n>2 的零點之前還可以改。`;

    // 和沙盒實跑比對：猜過之後才顯示，而且只比對到目前算到的 n
    check.className = 'sq-check';
    if (!cmp) check.textContent = '';
    else if (!cmp.ok) { check.className = 'sq-check is-bad'; check.textContent = cmp.msg; }
    else if (!guess) check.textContent = '先猜、往下算之後，這裡會拿你算到的數和沙盒裡 Python 實跑的輸出逐項比對。';
    else if (n === 1) check.textContent = '往下算之後，這裡會拿你算到的數和沙盒裡 Python 實跑的輸出逐項比對。';
    else {
      check.className = 'sq-check is-ok';
      if (n >= cmp.upto) {
        check.textContent = `✓ 和沙盒裡 Python 實跑的結果一致：前 ${cmp.k} 步逐項相同；n ≤ ${fmt(cmp.upto)} 的零點同樣是 ${cmp.zeroNs.map(fmt).join('、')}。`;
      } else {
        const c = Math.min(n - 1, cmp.k);
        const zn = cmp.zeroNs.filter((x) => x <= n);
        check.textContent = `✓ 到目前為止和沙盒裡 Python 實跑的結果一致：前 ${c} 步逐項相同`
          + (zn.length ? `；n ≤ ${fmt(n)} 的零點同樣是 ${zn.map(fmt).join('、')}。` : '。');
      }
    }
    check.hidden = !check.textContent;

    // 比例條
    const pos = (x) => `${Math.max(1, (Math.log10(Math.max(1, x)) / LOG_MAX) * 90)}%`;
    const row = (name, cls, x, val) => h('div', { class: 'sq-frow' }, h('span', {}, `${name}：`, h('strong', {}, val)),
      h('span', { class: 'sq-ftrack', 'aria-hidden': 'true' }, h('span', { class: `sq-fbar ${cls}`, style: x == null ? null : { width: pos(x) } })));
    farRows.replaceChildren(
      row('你在這裡算到', 'is-you', n, `n = ${fmt(n)}`),
      row('沙盒實跑', '', N_MAX, 'n = 100000'),
      row('偵察員（加速算法）', 'is-scout', SCOUT, '約 5·10¹³'),
      row('猜想要的', 'is-all', null, '所有 n>2，沒有盡頭'),
    );
  }

  reset.addEventListener('click', () => {
    n = 1; a = 1; guess = null; late = false; hist = []; say = '';
    saved.reset(); save();                        // seen 保留：重來後再猜算「看過答案之後的重答」
    render(); gbtns[0].focus();
  });
  step1.addEventListener('click', () => go('one'));
  step10.addEventListener('click', () => go('ten'));
  jump.addEventListener('click', () => go('jump'));
  if (n > 1) say = `接續你上次算到的 n = ${fmt(n)}。`;
  render();

  // 和沙盒實跑比對：前 25 步與 n ≤ 100000 的零點
  const runs = await ctx.loadRuns([RUN]);
  const run = runs[RUN];
  if (!run) { cmp = { ok: false, msg: '（讀不到沙盒實跑紀錄，略過比對。）' }; render(); return; }
  const t = findStep(run, /terms\s+(\d+)/);
  const z = findStep(run, /zeros\s+(\d+)/);
  if (!t || !z) { cmp = { ok: false, msg: '（實跑紀錄的步驟和預期不同，略過比對。）' }; render(); return; }
  const k = Number(/terms\s+(\d+)/.exec(t.step.cmd)[1]);
  const upto = Number(/zeros\s+(\d+)/.exec(z.step.cmd)[1]);
  const mine = compute(k, upto);
  const TERM = /^n=(\d+)\s+a\(n\)=(\d+)\s+7n\+6=(\d+)\s+gcd=(\d+)\s+→ a\(n\+1\)=(\d+)/;
  const termRows = outputLines(t.step.output).map((l) => TERM.exec(l)).filter(Boolean).map((m) => m.slice(1).map(Number));
  const termsOk = termRows.length === mine.terms.length && mine.terms.every((r, i) => {
    const [rn, ra, rp, rg, rnext] = termRows[i];
    return rn === r.n && ra === r.a && rp === r.p && rg === r.g && rnext === r.next;
  });
  const zeroLines = outputLines(z.step.output).filter((l) => /^n=\d+/.test(l));
  const zeroNs = zeroLines.map((l) => Number(/^n=(\d+)/.exec(l)[1]));
  const zerosOk = zeroNs.length === mine.zeros.length && mine.zeros.every((zz, i) => zz.n === zeroNs[i]);
  const ok = termsOk && zerosOk;
  cmp = ok ? { ok, k, upto, zeroNs } : { ok, msg: '✗ 和沙盒實跑的結果不一致，請以下方的實跑紀錄為準。' };
  render();
}
