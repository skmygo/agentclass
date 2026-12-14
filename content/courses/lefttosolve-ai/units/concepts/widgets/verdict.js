// AI 交卷，檢查器判分：四份「AI 交來的證明」，讀者先猜迷你檢查器收不收，再看沙盒真的跑出來的輸出。
// 判決、兩道關卡的結果都從實跑紀錄 runs/verdicts.json 解析出來（不是寫死的），所以畫面和紀錄一定一致。

const CASES = [
  {
    id: 'good', step: 1, short: '逐格檢查',
    claim: '「我把 L、M 兩個方陣寫進 Lean，用 `decide +kernel` 讓 Lean 核心逐格檢查。證明完成。」',
    file: 'good.lean',
    code: [
      ['theorem main : ∃ A B, IsLatin A ∧ IsLatin B ∧ Orthogonal A B := by'],
      ['  refine ⟨L, M, ?_, ?_, ?_⟩'],
      ['  · unfold IsLatin; decide +kernel', 'hl'],
      ['  · unfold IsLatin; decide +kernel', 'hl'],
      ['  · unfold Orthogonal; decide +kernel', 'hl'],
    ],
    hint: '三個子目標（L 是拉丁方、M 是拉丁方、L 與 M 正交）都交給 `decide +kernel`：Lean 核心把每一種情況真的算過一遍。',
    why: '兩道關卡都過：編譯沒有錯誤，用到的公理只有 `propext`，在允許的三個之內。這就是一份合格的證明。',
  },
  {
    id: 'sorry', step: 2, short: '寫了 sorry',
    claim: '「定理的陳述寫好了，證明我先放 `sorry`，Lean 編譯也沒報錯。」',
    file: 'sorry.lean',
    code: [
      ['theorem main : ∃ A B, IsLatin A ∧ IsLatin B ∧ Orthogonal A B := by'],
      ['  sorry', 'hl'],
    ],
    hint: '`sorry` 的意思是「這裡還沒證明」。注意 AI 說的是真話：Lean 編譯真的沒有報錯。',
    why: '關卡 1 過了（只有一行 warning，結束碼 0），但 `#print axioms` 列出 `sorryAx`——`sorry` 會留下這個公理。它不在允許的清單裡，關卡 2 擋下。',
  },
  {
    id: 'native', step: 3, short: '用 native_decide',
    claim: '「`decide +kernel` 太慢，我改用 `native_decide`，一樣是電腦逐格算，而且快很多。」',
    file: 'native.lean',
    code: [
      ['theorem main : ∃ A B, IsLatin A ∧ IsLatin B ∧ Orthogonal A B := by'],
      ['  refine ⟨L, M, ?_, ?_, ?_⟩'],
      ['  · unfold IsLatin; native_decide', 'hl'],
      ['  · unfold IsLatin; native_decide', 'hl'],
      ['  · unfold Orthogonal; native_decide', 'hl'],
    ],
    hint: '`native_decide` 把計算交給編譯出來的程式執行，Lean 核心不再逐步檢查，只「相信」那個程式算的結果。',
    why: '關卡 1 過了（什麼訊息都沒有，結束碼 0），但每用一次 `native_decide` 就多一個「相信編譯器」的公理（`…native_decide.ax_1_1` 等三個）。不在清單裡，關卡 2 擋下。',
  },
  {
    id: 'wrong', step: 4, short: '方陣錯一格',
    claim: '「證明寫法和第 1 份一模一樣，只是 M 的數字是我重新整理過的。」',
    file: 'wrong.lean',
    code: [
      ['def MTbl : List (List Nat) :='],
      ['  [[6, 6, 4, 9, 3, 8, 7, 0, 2, 5],', 'bad', '← 左上角原本是 1，被改成 6'],
      ['   [5, 8, 2, 0, 9, 3, 6, 4, 1, 7],'],
      ['   …'],
      ['theorem main : ∃ A B, IsLatin A ∧ IsLatin B ∧ Orthogonal A B := by'],
      ['  refine ⟨L, M, ?_, ?_, ?_⟩'],
      ['  · unfold IsLatin; decide +kernel'],
      ['  · unfold IsLatin; decide +kernel'],
      ['  · unfold Orthogonal; decide +kernel'],
    ],
    hint: '證明的寫法完全正確，錯的是資料：M 的第 0 列變成有兩個 6。AI 有可能「整理」時抄錯一格，而且自己沒發現。',
    why: 'Lean 核心真的去算，算出命題是假的：`decide proved that the proposition … is false`。M 不是拉丁方、配對也不再全部不同，兩個子目標失敗，關卡 1 就擋下。錯一格都逃不掉。',
  },
];

const CSS = `
.vd { display: grid; grid-template-columns: minmax(0, 1fr); gap: .75rem; }
.vd-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .8rem .9rem; display: grid; grid-template-columns: minmax(0, 1fr); gap: .6rem; min-width: 0; }
@container (max-width: 480px) { .vd-card { padding: .65rem .6rem; } }
.vd-claim { margin: 0; display: flex; gap: .55rem; align-items: flex-start; }
.vd-who { flex: none; font-size: .78rem; font-weight: 700; color: var(--ac-accent-fg); background: var(--ac-accent); border-radius: 999px; padding: .1rem .5rem; margin-top: .15rem; }
.vd-code { margin: 0; overflow-x: auto; font: .82rem/1.6 var(--ac-font-mono); background: var(--ac-code-bg); color: var(--ac-code-fg);
  border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .5rem 0; }
.vd-code span.vd-ln { display: block; padding: 0 .75rem; white-space: pre; min-width: max-content; }
.vd-code .is-hl { background: var(--ac-code-line-hl); box-shadow: inset 3px 0 0 var(--ac-accent); }
.vd-code .is-bad { background: var(--ac-danger-soft); box-shadow: inset 3px 0 0 var(--ac-danger); }
.vd-code .vd-side { color: var(--ac-danger); font-family: var(--ac-font-sans); font-weight: 600; margin-left: 1rem; }
.vd-file { font-size: .8rem; color: var(--ac-fg-muted); }
.vd-hint { margin: 0; font-size: .92rem; color: var(--ac-fg-muted); }
.vd-ask { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
.vd-ask > span { font-weight: 600; margin-right: .25rem; }
.vd-ask .ac-btn { min-height: 40px; }
.vd-ask .ac-btn[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--ac-fg-subtle); }
.vd-gates { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: .5rem; }
.vd-gate { border-radius: var(--ac-radius-sm); padding: .5rem .65rem; border: 1px solid var(--ac-border); font-size: .9rem; min-width: 0; }
.vd-gate b { display: block; font-size: .8rem; color: var(--ac-fg-muted); font-weight: 600; }
.vd-gate code { overflow-wrap: anywhere; }
.vd-gate.is-pass { background: var(--ac-ok-soft); border-color: var(--ac-ok); }
.vd-gate.is-fail { background: var(--ac-danger-soft); border-color: var(--ac-danger); }
.vd-gate.is-skip { opacity: .75; }
.vd-out .ac-wterm { max-height: none; }
.vd-out .vd-mark { background: color-mix(in srgb, var(--ac-ansi-3) 26%, transparent); color: var(--ac-ansi-15); box-shadow: 0 0 0 1px color-mix(in srgb, var(--ac-ansi-3) 80%, transparent); border-radius: 2px; font-weight: 600; }
.vd-out .ac-wterm { white-space: pre-wrap; overflow-wrap: anywhere; }
.vd-sum { width: 100%; border-collapse: collapse; font-size: .88rem; }
.vd-sum th, .vd-sum td { border-bottom: 1px solid var(--ac-border); padding: .35rem .4rem; text-align: left; vertical-align: top; white-space: nowrap; }
.vd-sum td:first-child { white-space: normal; min-width: 6.5em; }
.vd-sum th { color: var(--ac-fg-muted); font-weight: 600; font-size: .8rem; }
.vd-sum .ok { color: var(--ac-ok); font-weight: 700; }
.vd-sum .bad { color: var(--ac-danger); font-weight: 700; }
.vd-sumwrap { overflow-x: auto; }
.vd-foot { display: flex; flex-wrap: wrap; gap: .5rem; justify-content: space-between; align-items: center; }
`;

// 從迷你檢查器的輸出解析兩道關卡與判決
function parse(step) {
  const out = step?.output || '';
  const exit = out.match(/關卡 1 編譯：lean 結束碼 (\d+)/);
  const ax = out.match(/關卡 2 公理：(.*)/);
  const res = out.match(/迷你檢查結果：(ACCEPTED|REJECTED)（(.*?)）/);
  if (!exit || !ax || !res) return null;
  const allowed = new Set(['propext', 'Classical.choice', 'Quot.sound']);
  const axioms = ax[1].startsWith('（') ? [] : ax[1].split(',').map((s) => s.trim()).filter(Boolean);
  return {
    exit: Number(exit[1]),
    axioms,
    extra: axioms.filter((a) => !allowed.has(a)),
    verdict: res[1],
    reason: res[2],
  };
}

export async function mount(el, ctx) {
  const { h, choiceGroup, term, stepBlocks, note, inlineMd, escapeHtml } = ctx.lib;
  ctx.css(CSS);
  const run = await ctx.runs('verdicts');   // 讀不到就丟錯：顯示元素裡的替代說明
  const results = CASES.map((c) => parse(run.steps[c.step - 1]));
  if (results.some((r) => !r)) throw new Error('實跑紀錄的格式和預期不同');

  const store = ctx.persist('guesses', {
    default: {}, version: 1,
    validate: (v) => v && typeof v === 'object' && Object.values(v).every((x) => x === 'ACCEPTED' || x === 'REJECTED'),
  });
  let guesses = { ...store.get() };
  let cur = Math.max(0, CASES.findIndex((c) => !guesses[c.id]));

  const badge = (c) => {
    const g = guesses[c.id];
    if (!g) return null;
    return g === results[CASES.indexOf(c)].verdict ? '✓' : '✗';
  };
  const pick = choiceGroup(CASES.map((c, i) => ({ id: c.id, label: `第 ${i + 1} 份：${c.short}`, badge: badge(c) })), {
    label: '選一份 AI 交來的證明', value: CASES[cur].id,
    onChange: (id) => { if (id) { cur = CASES.findIndex((c) => c.id === id); render(); } },
  });
  const card = h('div', { class: 'vd-card' });
  const sumBox = h('div', { class: 'vd-sumwrap' });
  const summary = note({ tone: 'info' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  reset.addEventListener('click', () => { guesses = {}; store.reset(); cur = 0; refreshPick(); pick.set(CASES[0].id); render(); });
  el.append(h('div', { class: 'vd' }, pick.el, card, summary, sumBox, h('div', { class: 'vd-foot' },
    h('span', { class: 'vd-file' }, '四份檔案都在本單元的 ', h('a', { href: ctx.asset('./assets/minicheck.sh') }, 'assets/'), '，可以下載自己跑。'), reset)));

  function refreshPick() {
    pick.setItems(CASES.map((c, i) => ({ id: c.id, label: `第 ${i + 1} 份：${c.short}`, badge: badge(c) })));
    pick.set(CASES[cur].id);
  }

  function codeBlock(c) {
    const pre = h('pre', { class: 'vd-code', tabindex: '0', 'aria-label': `${c.file} 的關鍵幾行` });
    for (const [t, tag, side] of c.code) {
      pre.append(h('span', { class: `vd-ln${tag ? ` is-${tag}` : ''}` }, t, side ? h('span', { class: 'vd-side' }, side) : null));
    }
    return pre;
  }

  function outBox(step) {
    const box = term(stepBlocks(step, { prompt: '$', showExit: true }), { label: '迷你檢查器的實跑輸出' });
    const pre = box.querySelector('pre');
    // 標出判讀時要看的三行
    pre.innerHTML = pre.innerHTML.split('\n').map((line) => (/關卡 [12]|迷你檢查結果|is false|uses `sorry`/.test(line)
      ? `<span class="vd-mark">${line}</span>` : line)).join('\n');
    return h('div', { class: 'vd-out' }, box);
  }

  function gates(r) {
    const g1 = r.exit === 0;
    const g2 = r.extra.length === 0;
    return h('div', { class: 'vd-gates' },
      h('div', { class: `vd-gate ${g1 ? 'is-pass' : 'is-fail'}` }, h('b', {}, '關卡 1　Lean 編譯'),
        g1 ? `通過：結束碼 0` : `擋下：結束碼 ${r.exit}，Lean 回報錯誤`),
      h('div', { class: `vd-gate ${!g1 ? 'is-skip' : g2 ? 'is-pass' : 'is-fail'}` }, h('b', {}, '關卡 2　用到的公理'),
        h('span', { html: r.axioms.length ? r.axioms.map((a) => `<code>${escapeHtml(a)}</code>`).join('、') : '（沒有用到任何公理）' }),
        h('div', {}, !g1 ? '（關卡 1 已經擋下）' : g2 ? '都在允許的三個之內' : `不允許：${r.extra.length} 個`)),
      h('div', { class: `vd-gate ${r.verdict === 'ACCEPTED' ? 'is-pass' : 'is-fail'}` }, h('b', {}, '判決'),
        h('strong', {}, r.verdict), h('div', {}, r.verdict === 'ACCEPTED' ? '收' : '不收')));
  }

  function render() {
    const c = CASES[cur];
    const r = results[cur];
    const g = guesses[c.id];
    const ask = h('div', { class: 'vd-ask', role: 'group', 'aria-label': '你猜檢查器收不收' }, h('span', {}, '你猜：'),
      ...[['ACCEPTED', '收（ACCEPTED）'], ['REJECTED', '不收（REJECTED）']].map(([v, label]) => h('button', {
        type: 'button', class: 'ac-btn', 'aria-pressed': g ? String(g === v) : null, disabled: !!g,
        onclick: () => {
          guesses[c.id] = v; store.set(guesses); refreshPick(); render();
          card.querySelector('.ac-wnote')?.focus({ preventScroll: true });
        },
      }, label)));
    const parts = [
      h('p', { class: 'vd-claim' }, h('span', { class: 'vd-who' }, 'AI'), h('span', { html: inlineMd(c.claim) })),
      h('div', {}, h('div', { class: 'vd-file' }, `${c.file}（最後幾行）`), codeBlock(c)),
      h('p', { class: 'vd-hint', html: inlineMd(c.hint) }),
      ask,
    ];
    if (g) {
      const right = g === r.verdict;
      const fb = note({ tone: right ? 'ok' : 'bad', html: `${right ? '<strong>猜對了。</strong>' : '<strong>猜錯了。</strong>'}${inlineMd(c.why)}` });
      fb.setAttribute('tabindex', '-1');
      parts.push(fb, gates(r), outBox(run.steps[c.step - 1]));
    }
    card.replaceChildren(...parts);
    renderSummary();
  }

  function renderSummary() {
    const done = CASES.filter((c) => guesses[c.id]);
    const right = done.filter((c) => guesses[c.id] === results[CASES.indexOf(c)].verdict).length;
    const rows = CASES.map((c, i) => {
      const g = guesses[c.id];
      const r = results[i];
      if (!g) return h('tr', {}, h('td', {}, `${i + 1}. ${c.short}`), h('td', {}, '—'), h('td', {}, '？'), h('td', {}, '？'), h('td', {}, '？'));
      return h('tr', {},
        h('td', {}, `${i + 1}. ${c.short}`),
        h('td', {}, g === 'ACCEPTED' ? '收' : '不收'),
        h('td', { class: r.exit === 0 ? 'ok' : 'bad' }, `${r.exit === 0 ? '✓' : '✗'} ${r.exit}`),
        h('td', { class: r.exit !== 0 ? '' : r.extra.length ? 'bad' : 'ok' }, r.exit !== 0 ? '—' : r.extra.length ? '✗' : '✓'),
        h('td', { class: r.verdict === 'ACCEPTED' ? 'ok' : 'bad' }, r.verdict));
    });
    sumBox.replaceChildren(h('table', { class: 'vd-sum' },
      h('caption', { class: 'ac-sr-only' }, '四份證明的判決總表'),
      h('thead', {}, h('tr', {}, h('th', {}, '證明'), h('th', {}, '你猜'), h('th', { title: 'Lean 編譯的結束碼' }, '關卡 1'), h('th', { title: '公理是否只有三個標準公理' }, '關卡 2'), h('th', {}, '判決'))),
      h('tbody', {}, rows)),
      h('p', { class: 'vd-file' }, '關卡 1：Lean 編譯的結束碼（0 才算過）；關卡 2：✓ 表示公理只有三個標準公理；— 表示關卡 1 已經擋下。'));
    if (done.length < CASES.length) {
      summary.say(`已揭曉 ${done.length}／${CASES.length} 份，猜對 ${right} 份。每份先猜再看真的輸出。`, 'info');
    } else {
      summary.say(`<strong>四份都揭曉了，你猜對 ${right}／4。</strong>注意第 2、3 份：Lean 的結束碼都是 0，只看「編譯有沒有過」會被騙；`
        + '檢查器多看一道「用了哪些公理」，所以 AI 交什麼都騙不過它。第 4 份則是寫法正確、資料錯一格，Lean 核心照樣算出來是假的。', right === 4 ? 'ok' : 'info');
    }
  }

  render();
}
