// 自己抽查 oeis-a004642：輸入 n，看 2ⁿ 寫成三進位（0 標亮）；先猜「16 到 2999 有沒有例外」，
// 再在讀者的瀏覽器裡把 n = 0 到 2999 全部算一遍（BigInt），和沙盒 Python 的實跑紀錄 runs/a004642.json 比對。
// 輸入上限、題目寫的範圍、「算了幾個」三處一致：n 只收 0 到 2999（共 3000 個，和紀錄的 range(3000) 相同）。
// 重點是回扣「三層比較」的第 2 層：算再多個都是抽查，不是證明。

const MAXN = 2999; // 最大的 n；0 到 2999 共 3000 個，和實跑紀錄的 range(3000) 一致

const CSS = `
.b3 { display: grid; gap: .7rem; }
.b3-form { display: flex; flex-wrap: wrap; align-items: center; gap: .45rem; }
.b3-form label { font: 700 1rem var(--ac-font-mono); }
.b3-n { width: 6.5rem; min-height: 44px; padding: .3rem .5rem; font: 1rem var(--ac-font-mono); border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); }
.b3-form .ac-btn { min-height: 44px; min-width: 44px; }
.b3-quick { display: flex; flex-wrap: wrap; gap: .35rem; align-items: center; font-size: .9rem; color: var(--ac-fg-muted); }
.b3-quick .ac-btn { min-height: 44px; font-family: var(--ac-font-mono); }
.b3-out { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .55rem .7rem; display: grid; gap: .35rem; }
.b3-out p { margin: 0; }
.b3-k { font-size: .82rem; color: var(--ac-fg-muted); }
.b3-num { font: .92rem/1.6 var(--ac-font-mono); word-break: break-all; overflow-wrap: anywhere; max-height: 9.6em; overflow-y: auto; }
.b3-zero { background: var(--ac-mark-soft); color: var(--ac-mark); outline: 1px solid var(--ac-mark); border-radius: 3px; font-weight: 700; padding: 0 .05em; }
.b3-verdict { font-weight: 700; }
.b3-verdict.is-ok { color: var(--ac-ok); }
.b3-verdict.is-bad { color: var(--ac-danger); }
.b3-ask { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); padding: .6rem .7rem; display: grid; gap: .45rem; background: var(--ac-bg); }
.b3-ask p { margin: 0; }
.b3-opts { display: flex; flex-wrap: wrap; gap: .4rem; }
.b3-opts .ac-btn { min-height: 44px; white-space: normal; height: auto; text-align: left; }
.b3-opts .ac-btn[data-mark="pick"] { box-shadow: 0 0 0 2px var(--ac-accent); opacity: 1; color: var(--ac-fg); }
.b3-list { display: flex; flex-wrap: wrap; gap: .3rem; align-items: center; }
.b3-list .ac-btn { font-family: var(--ac-font-mono); min-height: 44px; min-width: 44px; justify-content: center; }
.b3-again .ac-btn { min-height: 44px; }
`;

export async function mount(el, ctx) {
  const { h, escapeHtml, note, outputLines } = ctx.lib;
  ctx.css(CSS);

  // 沙盒紀錄（讀不到也能用，只是不顯示比對）
  const runs = await ctx.loadRuns(['a004642']);
  const recLine = outputLines(runs.a004642?.steps?.[0]?.output || '').find((l) => /沒有 0 的 n/.test(l)) || '';
  const recList = (recLine.match(/\[([^\]]*)\]/)?.[1] || '').split(',').map((x) => x.trim()).filter(Boolean).map(Number);

  const store = ctx.persist('v1', {
    default: { n: 15, guess: null, ran: false, seen: false },
    validate: (v) => v && Number.isInteger(v.n) && v.n >= 0 && v.n <= MAXN,
  });
  let st = { ...store.get() };
  // seen：看過一次結果之後，再猜就是「看過答案之後的重答」，不算數
  st.seen = !!st.seen || st.guess != null;
  const save = () => store.set(st);

  // ---- 單一個 n
  const input = h('input', { type: 'number', class: 'b3-n', min: 0, max: MAXN, step: 1, value: st.n, inputmode: 'numeric', id: `b3n-${Math.random().toString(36).slice(2, 8)}` });
  const minus = h('button', { type: 'button', class: 'ac-btn', 'aria-label': 'n 減 1' }, '−1');
  const plus = h('button', { type: 'button', class: 'ac-btn', 'aria-label': 'n 加 1' }, '+1');
  const quick = h('div', { class: 'b3-quick' }, '試試：', [4, 15, 16, 100, 2999].map((n) =>
    h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => setN(n) }, `n = ${n}`)));
  const out = h('div', { class: 'b3-out', 'aria-live': 'polite' });
  minus.addEventListener('click', () => setN(clampN(st.n - 1)));
  plus.addEventListener('click', () => setN(clampN(st.n + 1)));
  input.addEventListener('input', () => showN(input.value));

  // ---- 先猜，再一次抽查 0 到 2999
  const ask = h('div', { class: 'b3-ask' });
  el.append(h('div', { class: 'b3' },
    h('div', { class: 'b3-form' }, h('label', { for: input.id }, 'n ='), minus, input, plus),
    quick, out, ask));

  function clampN(n) { return Math.min(MAXN, Math.max(0, n)); }
  function setN(n) { input.value = String(n); showN(String(n)); }

  function showN(raw) {
    const t = String(raw).trim();
    if (!/^\d+$/.test(t) || Number(t) > MAXN) {
      out.replaceChildren(h('p', { class: 'b3-verdict is-bad' }, `請輸入 0 到 ${MAXN} 的整數。`));
      return;
    }
    const n = Number(t);
    st.n = n;
    save();
    const big = 1n << BigInt(n);
    const dec = big.toString();
    const b3 = big.toString(3);
    const zeros = (b3.match(/0/g) || []).length;
    const decShow = dec.length > 64 ? `${dec.slice(0, 24)}…${dec.slice(-24)}（共 ${dec.length} 位）` : dec;
    const b3Html = escapeHtml(b3).replace(/0+/g, (m) => `<mark class="b3-zero">${m}</mark>`);
    let verdict;
    if (zeros) verdict = h('p', { class: 'b3-verdict is-ok' }, `有 ${zeros} 個 0${n <= 15 ? '' : '：這個 n 符合猜想'}`);
    else if (n <= 15) verdict = h('p', { class: 'b3-verdict' }, '沒有 0。不過 n 沒有大於 15，猜想本來就不管這個 n。');
    else verdict = h('p', { class: 'b3-verdict is-bad' }, '沒有 0：這會是猜想的反例！');
    // 結論放第一行：手機上緊接在控制項下方
    out.replaceChildren(
      verdict,
      h('p', { class: 'b3-k' }, `2^${n}（十進位）`), h('p', { class: 'b3-num' }, decShow),
      h('p', { class: 'b3-k' }, `2^${n} 寫成三進位（${b3.length} 位，0 特別框起來）`), h('p', { class: 'b3-num', html: b3Html }));
  }

  function scanAll() {
    const t0 = performance.now();
    const none = [];
    for (let n = 0; n <= MAXN; n++) if (!(1n << BigInt(n)).toString(3).includes('0')) none.push(n);
    return { none, ms: Math.max(1, Math.round(performance.now() - t0)) };
  }

  function renderAsk() {
    const opts = [
      { id: 'yes', t: '有：一定找得到某個 n，三進位裡沒有 0' },
      { id: 'no', t: '沒有：16 到 2999 每一個都有 0' },
    ];
    const btns = h('div', { class: 'b3-opts', role: 'group', 'aria-label': '你的猜測' }, opts.map((o) => {
      const b = h('button', { type: 'button', class: 'ac-btn', disabled: st.guess != null }, o.t);
      if (st.guess === o.id) b.dataset.mark = 'pick';
      b.addEventListener('click', () => { if (st.guess != null) return; st.guess = o.id; st.ran = true; save(); renderAsk(); });
      return b;
    }));
    const kids = [h('p', { html: '<strong>先猜：</strong>n 從 16 到 2999，有沒有哪一個 2ⁿ 寫成三進位之後<strong>沒有 0</strong>？選了之後，你的瀏覽器會把 n = 0 到 2999 全部算一遍。' }), btns];
    if (st.seen && st.guess == null) kids.push(h('p', { class: 'b3-k' }, '你已經看過結果了：這次再選，會標成看過答案之後的重答，不算數。'));
    if (st.guess != null && st.ran) {
      const { none, ms } = scanAll();
      const big = none.filter((n) => n > 15);
      const same = recList.length && recList.length === none.length && recList.every((x, i) => x === none[i]);
      const fb = note({ tone: big.length ? 'warn' : 'ok' });
      const guessOk = (st.guess === 'no') === (big.length === 0);
      const retry = st.seen && st.retry;
      fb.say(`${retry ? '<strong>（看過答案之後的重答，不算數。）</strong>' : (guessOk ? '<strong>和你猜的一樣。</strong>' : '<strong>和你猜的不一樣。</strong>')}`
        + `你的瀏覽器把 n = 0 到 ${MAXN} 全部算了一遍（共 ${MAXN + 1} 個，${ms} ms）。三進位沒有 0 的 n 只有 <code>[${none.join(', ')}]</code>，`
        + `${big.length ? `大於 15 的有 ${big.join('、')}。` : '大於 15 的<strong>一個都沒有</strong>。'}`
        + `${same ? '和沙盒裡 Python 算的結果（下面的實跑紀錄）一模一樣。' : ''}`);
      const list = h('div', { class: 'b3-list' }, h('span', { class: 'b3-k' }, '點一個看看：'), none.map((n) =>
        h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { setN(n); input.focus(); } }, String(n))));
      const punch = note({ tone: 'info', html: '但這是<strong>第 2 層：抽查</strong>。n 算到 2999 都對，再往後呢？要變成第 3 層，需要一個對所有 n 都成立、而且被檢查器收下的證明——目前沒有人寫得出來，所以它還是開放問題。' });
      const again = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { st.guess = null; st.ran = false; st.seen = true; st.retry = true; save(); renderAsk(); } }, '重猜一次（不算數）');
      kids.push(fb, list, punch, h('div', { class: 'b3-again' }, again));
    }
    ask.replaceChildren(...kids);
  }

  showN(String(st.n));
  renderAsk();
}
