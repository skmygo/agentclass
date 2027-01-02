// 定理名字解碼器：把 Mathlib 定理的名字拆成零件（add、comm、sq、nonneg、lt、of…），先猜它說什麼，
// 再看 #check 的真實輸出（runs/names.json，依指令裡的 #check 名字找步驟）。最下面是讀過的零件字典。
import { KIT_CSS, ask, outBox } from '../../_shared/leankit.js';

const CSS = `
.nm { display: grid; gap: .7rem; }
.nm-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem .8rem; }
.nm-top .ac-choice { flex-wrap: wrap; }
.nm-top .ac-choice__btn { font-family: var(--ac-font-mono); font-size: .84rem; }
.nm-score { font-size: .9rem; color: var(--ac-fg-muted); }
.nm-score strong { color: var(--ac-fg); }
.nm-name { display: flex; flex-wrap: wrap; align-items: stretch; gap: .15rem; padding: .55rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); }
.nm-part { display: grid; justify-items: center; gap: .15rem; padding: .2rem .35rem; border-radius: var(--ac-radius-sm); border-bottom: 3px solid var(--nm-c); min-width: 2.5rem; }
.nm-part code { font: 700 1.05rem var(--ac-font-mono); background: none; padding: 0; color: var(--ac-fg); }
.nm-part span { font-size: .8rem; color: var(--ac-fg-muted); text-align: center; max-width: 9rem; line-height: 1.3; }
.nm-sep { align-self: start; font: 700 1.05rem var(--ac-font-mono); color: var(--ac-fg-subtle); padding-top: .2rem; }
.nm-read { margin: 0; font-size: .95rem; }
.nm-res { display: grid; gap: .4rem; }
.nm-res p { margin: 0; font-size: .93rem; }
.nm-lab { font-size: .82rem !important; color: var(--ac-fg-muted); }
.nm-dict { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); padding: .5rem .6rem; display: grid; gap: .4rem; }
.nm-dict h5 { margin: 0; font-size: .9rem; }
.nm-dict ul { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr)); gap: .3rem .6rem; }
.nm-dict li { font-size: .88rem; display: flex; gap: .4rem; align-items: baseline; }
.nm-dict li code { font-size: .82rem; flex: none; }
.nm-dict li.is-wait span { color: var(--ac-fg-subtle); }
.nm-nav { display: flex; flex-wrap: wrap; gap: .5rem; justify-content: space-between; }
.nm-navnote { margin: -.3rem 0 0; font-size: .9rem; color: var(--ac-fg-muted); }
.nm-navnote strong { color: var(--ac-fg); }
/* 手機也好點：分頁鈕、選項、上一個／重來／下一個都至少 44px 高 */
.nm .ac-choice__btn, .nm .lk-opts .ac-btn, .nm-nav .ac-btn { min-height: 44px; }
.nm .ac-choice__btn { min-width: 44px; }
`;

// 零件字典（只收本 widget 用到的）
const WORDS = {
  Nat: '自然數 ℕ 的（命名空間）', add: '加法 +', mul: '乘法 ×', two: '數字 2', comm: '交換（commutative）',
  sq: '平方（square）', nonneg: '不是負的：≥ 0', pos: '正的：> 0', Prime: '質數', le: '≤（less or equal）',
  lt: '<（less than）', of: '「由……推得」：of 後面是條件',
};
const COLORS = ['var(--ac-cat-1)', 'var(--ac-cat-2)', 'var(--ac-cat-3)', 'var(--ac-cat-4)', 'var(--ac-cat-5)', 'var(--ac-cat-6)'];

const NAMES = [
  {
    name: 'Nat.add_comm', parts: ['Nat', 'add', 'comm'],
    read: '自然數的、加法、交換。',
    q: '`Nat.add_comm` 說的是哪一件事？',
    options: [{ t: '`n + m = m + n`', ok: true }, { t: '`n + 0 = n`' }, { t: '`n + m ≥ n`' }],
    after: '加法交換律：左右對調，結果一樣。這種名字最好猜：零件照順序念出來就是意思。',
  },
  {
    name: 'two_mul', parts: ['two', 'mul'],
    read: '2、乘。名字只描述等號**左邊**長什麼樣子：`2 * 某數`。',
    q: '`two_mul` 把 `2 * n` 換成什麼？',
    options: [{ t: '`n * n`' }, { t: '`n + n`', ok: true }, { t: '`n ^ 2`' }],
    after: '就是〈Lean 是什麼〉的 double 反過來寫。前面那串 `.{u} {α : Type u} [NonAssocSemiring α]` 是**適用範圍**：任何可以加和乘的數都適用，可以先跳過，看最後冒號後面那段就好。',
  },
  {
    name: 'sq_nonneg', parts: ['sq', 'nonneg'],
    read: '平方、不是負的。',
    q: '`sq_nonneg` 的敘述是哪一個？',
    options: [{ t: '`0 < a ^ 2`' }, { t: '`a ^ 2 = a * a`' }, { t: '`0 ≤ a ^ 2`', ok: true }],
    after: '`nonneg` 是 ≥ 0，不是 > 0：a = 0 時平方是 0，所以只能保證「不是負的」。名字裡的 `nonneg` 和 `pos` 差這一點。',
  },
  {
    name: 'mul_pos', parts: ['mul', 'pos'],
    read: '乘、正的。',
    q: '`mul_pos` 說的是哪一件事？',
    options: [{ t: '`a * b = b * a`' }, { t: '兩個正數相乘還是正數', ok: true }, { t: '`0 ≤ a * a`' }],
    after: '輸出裡的 `(ha : 0 < a) (hb : 0 < b)` 是兩個**條件**：要先知道 a、b 都是正的，才能推出 `0 < a * b`。',
  },
  {
    name: 'Nat.Prime.two_le', parts: ['Nat', 'Prime', 'two', 'le'],
    read: '自然數的、質數、2、≤。點號把它掛在「質數」底下：這是一條關於質數的性質。',
    q: '`Nat.Prime.two_le` 說的是哪一件事？',
    options: [{ t: '2 是質數' }, { t: '質數一定 ≥ 2', ok: true }, { t: '質數都小於 2 的某次方' }],
    after: '`Nat.Prime p → 2 ≤ p`：箭頭讀作「就」，p 是質數，就有 2 ≤ p。本單元後面的 `exact?` 實跑，找到的就是這一條。',
  },
  {
    name: 'Nat.lt_of_lt_of_le', parts: ['Nat', 'lt', 'of', 'lt', 'of', 'le'],
    read: '<、由、<、和、≤：「由 < 和 ≤ 推出 <」。`of` 前面是結論，後面依序是條件。',
    q: '`Nat.lt_of_lt_of_le` 說的是哪一件事？',
    options: [{ t: 'n ≤ m，推出 n < m + 1' }, { t: 'n < m 不成立，就推出 m ≤ n' }, { t: 'n < m 且 m ≤ k，推出 n < k', ok: true }],
    after: '`n < m → m ≤ k → n < k`。這種「`結論_of_條件_of_條件`」的名字在 Mathlib 裡很多，看懂 `of` 就念得出來。',
  },
];

export async function mount(el, ctx) {
  const { h, inlineMd, findStep, choiceGroup, escapeHtml } = ctx.lib;
  ctx.css(KIT_CSS);
  ctx.css(CSS);
  const run = await ctx.runs('names');
  const outs = {};
  for (const n of NAMES) {
    const hit = findStep(run, `#check ${n.name}\nEOF`);
    if (!hit) throw new Error(`runs/names.json 找不到 #check ${n.name}`);
    outs[n.name] = hit.step;
  }

  const sig = NAMES.map((n) => `${n.name}:${n.options.length}`).join('|');
  const store = ctx.persist('v1', {
    default: { sig, cur: NAMES[0].name, picks: {}, seen: {} },
    validate: (v) => v && v.sig === sig && typeof v.picks === 'object',
  });
  // seen：看過答案的名字（按「重來」也不清掉）；重來之後再猜這些名字，標成看過答案之後的重答，不算分
  let st = { ...store.get(), picks: { ...store.get().picks }, seen: { ...(store.get().seen || {}) } };
  for (const k of Object.keys(st.picks)) st.seen[k] = st.seen[k] || 'fresh';
  // st.seen[name]：'fresh'＝這次的作答是第一次猜；'retry'＝看過答案之後重答
  const counts = (n) => st.picks[n.name] != null && st.seen[n.name] === 'fresh';
  const save = () => store.set(st);

  const score = h('div', { class: 'nm-score', 'aria-live': 'polite' });
  const tabs = choiceGroup(NAMES.map((n) => ({ id: n.name, label: n.name })), {
    label: '選一個定理名字', value: st.cur,
    onChange: (id) => { if (!id) return; st.cur = id; save(); render(); },
  });
  const body = h('div', { class: 'nm' });
  const dict = h('div', { class: 'nm-dict' });
  const nav = h('div', { class: 'nm-nav' });
  const navNote = h('p', { class: 'nm-navnote', 'aria-live': 'polite' });
  el.append(h('div', { class: 'nm' }, h('div', { class: 'nm-top' }, tabs.el, score), body, nav, navNote, dict));

  function render() {
    const idx = Math.max(0, NAMES.findIndex((n) => n.name === st.cur));
    const N = NAMES[idx];
    const picked = st.picks[N.name] ?? null;
    // 分頁按鈕上的 ✓／✗：直接更新既有按鈕（不重建，鍵盤焦點才不會跑掉）
    [...tabs.el.querySelectorAll('button')].forEach((b, i) => {
      const n = NAMES[i];
      const p = st.picks[n.name];
      let badge = b.querySelector('.ac-choice__badge');
      if (p == null) { badge?.remove(); return; }
      if (!badge) { badge = h('span', { class: 'ac-choice__badge' }); b.append(badge); }
      badge.textContent = counts(n) ? (n.options[p]?.ok ? '✓' : '✗') : '重答';
    });
    if (tabs.value !== N.name) tabs.set(N.name);
    const right = NAMES.filter((n) => counts(n) && n.options[st.picks[n.name]]?.ok).length;
    const done = NAMES.filter((n) => counts(n)).length;
    const retries = NAMES.filter((n) => st.picks[n.name] != null && !counts(n)).length;
    const scoreHtml = `猜過 <strong>${done}</strong>／${NAMES.length}，猜對 <strong>${right}</strong>${retries ? `（另有 ${retries} 個是看過答案之後的重答，不算分）` : ''}`;
    score.innerHTML = scoreHtml;

    // 名字拆成零件：同一個零件同一個顏色
    const colorOf = {};
    let ci = 0;
    const nameBox = h('div', { class: 'nm-name', role: 'group', 'aria-label': `${N.name} 拆成零件` });
    N.parts.forEach((p, i) => {
      if (!(p in colorOf)) colorOf[p] = COLORS[ci++ % COLORS.length];
      if (i > 0) nameBox.append(h('span', { class: 'nm-sep', 'aria-hidden': 'true' }, N.name.includes(`${N.parts[i - 1]}.${p}`) ? '.' : '_'));
      nameBox.append(h('span', { class: 'nm-part', style: { '--nm-c': colorOf[p] } }, h('code', {}, p), h('span', {}, WORDS[p] || '')));
    });
    const kids = [nameBox, h('p', { class: 'nm-read', html: inlineMd(`**照零件念：**${N.read}`) })];
    const wasSeen = picked == null && !!st.seen[N.name];
    if (wasSeen) kids.push(h('p', { class: 'nm-navnote' }, '你已經看過這個名字的答案：這次再選，會標成看過答案之後的重答，不算分。'));
    kids.push(ask(ctx, {
      q: N.q, options: N.options, picked, retry: picked != null && st.seen[N.name] === 'retry',
      onPick: (i) => { st.seen[N.name] = st.seen[N.name] ? 'retry' : 'fresh'; st.picks[N.name] = i; save(); render(); },
      // 解說後面接整體進度，手機上選完就在選項正下方看得到
      explain: `${N.after}　目前：${scoreHtml.replace(/<\/?strong>/g, '')}。`,
    }));
    if (picked != null) {
      const step = outs[N.name];
      kids.push(h('div', { class: 'nm-res' },
        h('p', { class: 'nm-lab' }, `沙盒實跑：#check ${N.name}（Lean 4.36.0＋Mathlib v4.36.0）。標亮的是最後一個冒號後面：定理說的事。`),
        outBox(ctx, step.output, { hl: [/:\s+[^:]*$/], label: `#check ${N.name} 的輸出` })));
    }
    body.replaceChildren(...kids);

    const prev = idx > 0 ? NAMES[idx - 1] : null;
    const next = idx < NAMES.length - 1 ? NAMES[idx + 1] : null;
    nav.replaceChildren(
      h('button', { type: 'button', class: 'ac-btn ac-btn--sm', disabled: !prev, onclick: () => { st.cur = prev.name; save(); render(); } }, '← 上一個'),
      h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
        const seen = {}; for (const k of Object.keys(st.seen)) seen[k] = 'retry';
        st = { sig, cur: NAMES[0].name, picks: {}, seen }; save(); render();
      } }, '重來'),
      h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary', disabled: !next, onclick: () => { st.cur = next.name; save(); render(); } }, '下一個 →'),
    );
    // 上一個／重來／下一個正下方：現在在哪一個、猜了沒、整體進度（手機上不必往上捲）
    const where = picked == null ? '還沒猜，題目在上面' : !counts(N) ? '看過答案之後的重答，不算分' : N.options[picked]?.ok ? '猜對了' : '猜錯了';
    navNote.innerHTML = `第 <strong>${idx + 1}</strong>／${NAMES.length} 個：${escapeHtml(N.name)}（${where}）。${scoreHtml}`;

    // 零件字典：猜過的名字用到的零件才顯示意思
    const seen = new Set(NAMES.filter((n) => st.picks[n.name] != null).flatMap((n) => n.parts));
    const items = Object.entries(WORDS).map(([w, m]) => h('li', { class: seen.has(w) ? '' : 'is-wait' }, h('code', {}, w), h('span', {}, seen.has(w) ? m : '？')));
    dict.replaceChildren(
      h('h5', {}, `零件字典：已解鎖 ${[...seen].filter((x) => x in WORDS).length}／${Object.keys(WORDS).length}（猜過用到它的名字後出現意思）`),
      h('ul', { 'aria-label': '名字零件字典' }, items));
  }
  render();
}
