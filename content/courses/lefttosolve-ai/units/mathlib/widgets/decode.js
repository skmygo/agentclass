// 換你拆：沒有選項了。挑一個沒見過的名字，widget 照「.」和「_」拆成零件並查字典，
// 讀者先用自己的話寫下它說什麼，再看 #check 的真實輸出（runs/decode.json）與白話，最後自己對答案。
import { KIT_CSS, outBox } from '../../_shared/leankit.js';

const CSS = `
.dc2 { display: grid; gap: .65rem; }
.dc2-top { display: flex; flex-wrap: wrap; gap: .5rem .8rem; align-items: center; justify-content: space-between; }
.dc2-top .ac-choice { flex-wrap: wrap; }
.dc2-top .ac-choice__btn { font-family: var(--ac-font-mono); font-size: .84rem; }
.dc2-tally { font-size: .9rem; color: var(--ac-fg-muted); }
.dc2-tally strong { color: var(--ac-fg); }
.dc2-name { display: flex; flex-wrap: wrap; gap: .15rem; align-items: stretch; padding: .5rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); }
.dc2-part { display: grid; justify-items: center; gap: .1rem; padding: .15rem .35rem; border-bottom: 3px solid var(--ac-cat-1); border-radius: var(--ac-radius-sm); }
.dc2-part.is-new { border-bottom-color: var(--ac-warn); }
.dc2-part code { font: 700 1.02rem var(--ac-font-mono); background: none; padding: 0; color: var(--ac-fg); }
.dc2-part span { font-size: .78rem; color: var(--ac-fg-muted); text-align: center; max-width: 9rem; }
.dc2-sep { font: 700 1rem var(--ac-font-mono); color: var(--ac-fg-subtle); padding-top: .15rem; }
.dc2 label { font-weight: 600; font-size: .95rem; }
.dc2 textarea { width: 100%; min-height: 4.2rem; padding: .45rem .55rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: .95rem/1.5 var(--ac-font-sans); resize: vertical; box-sizing: border-box; }
.dc2 textarea:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.dc2-btns { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
.dc2-hint { margin: 0; font-size: .85rem; color: var(--ac-fg-muted); }
.dc2-ans { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); padding: .6rem .7rem; display: grid; gap: .45rem; background: var(--ac-bg); }
.dc2-ans p { margin: 0; }
.dc2-mine { font-size: .92rem; border-left: 3px solid var(--ac-border-strong); padding-left: .55rem; color: var(--ac-fg-muted); white-space: pre-wrap; overflow-wrap: anywhere; }
.dc2-self { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.dc2-self > span { font-size: .9rem; font-weight: 600; }
`;

const WORDS = {
  Nat: '自然數的', Prime: '質數', add: '加', mul: '乘', sub: '減', sq: '平方', pow: '次方', self: '自己',
  comm: '交換', pos: '正的（> 0）', nonneg: '不是負的（≥ 0）', lt: '<', le: '≤', of: '由……推得', one: '1', two: '2',
};
// 白話依 #check 的實跑輸出寫成
const NAMES = [
  { name: 'mul_comm', plain: '乘法交換：`a * b = b * a`。' },
  { name: 'sub_nonneg', plain: '`0 ≤ a - b ↔ b ≤ a`：a − b 不是負的，等於說 b ≤ a。`↔` 讀作「若且唯若」，兩邊可以互換。' },
  { name: 'lt_of_le_of_lt', plain: '由 ≤ 和 < 推出 <：`a ≤ b` 而且 `b < c`，就有 `a < c`。和上面的 `Nat.lt_of_lt_of_le` 是一對，條件的順序相反。' },
  { name: 'mul_self_nonneg', plain: '自己乘自己不是負的：`0 ≤ a * a`。' },
  { name: 'pow_pos', plain: '正數的任何次方還是正數：條件 `0 < a`，結論 `0 < a ^ n`。' },
  { name: 'add_sq', plain: '和的平方展開：`(a + b) ^ 2 = a ^ 2 + 2 * a * b + b ^ 2`。' },
  { name: 'Nat.Prime.one_lt', plain: '質數都大於 1：`Nat.Prime p → 1 < p`。' },
  { name: 'add_pos', plain: '這一個多半會猜錯：敘述是「`b < c`，而且 a 是正的，就有 `b < c + a`」，比「正數加正數是正數」多了 b、c。**名字只是線索，一定要用 `#check` 確認**——AI 也一樣。', surprise: true },
];
const SELF = [{ id: 'same', label: '和我寫的一樣' }, { id: 'close', label: '差一點' }, { id: 'diff', label: '不一樣' }];

export async function mount(el, ctx) {
  const { h, inlineMd, findStep, choiceGroup } = ctx.lib;
  ctx.css(KIT_CSS);
  ctx.css(CSS);
  const run = await ctx.runs('decode');
  const out = {};
  for (const n of NAMES) {
    const hit = findStep(run, `#check ${n.name}\nEOF`);
    if (!hit) throw new Error(`runs/decode.json 找不到 #check ${n.name}`);
    out[n.name] = hit.step;
  }
  const store = ctx.persist('v1', {
    default: { cur: NAMES[0].name, mine: {}, shown: {}, self: {} },
    validate: (v) => v && typeof v.mine === 'object' && NAMES.some((n) => n.name === v.cur),
  });
  let st = structuredClone(store.get());
  const save = () => store.set(st);

  const tally = h('div', { class: 'dc2-tally', 'aria-live': 'polite' });
  const pick = choiceGroup(NAMES.map((n) => ({ id: n.name, label: n.name })), {
    label: '挑一個名字', value: st.cur, onChange: (id) => { if (!id) return; st.cur = id; save(); render(); },
  });
  const body = h('div', { class: 'dc2' });
  el.append(h('div', { class: 'dc2' }, h('div', { class: 'dc2-top' }, pick.el, tally), body,
    h('div', { style: { display: 'flex', justifyContent: 'flex-end' } }, h('button', { type: 'button', class: 'ac-btn ac-btn--sm',
      onclick: () => { st = { cur: NAMES[0].name, mine: {}, shown: {}, self: {} }; store.reset(); pick.set(st.cur); render(); } }, '全部重來'))));

  function paintTally() {
    const c = { same: 0, close: 0, diff: 0 };
    Object.values(st.self).forEach((v) => { if (v in c) c[v] += 1; });
    tally.innerHTML = `看過 <strong>${Object.keys(st.shown).length}</strong>／${NAMES.length}：一樣 <strong>${c.same}</strong>、差一點 <strong>${c.close}</strong>、不一樣 <strong>${c.diff}</strong>`;
    [...pick.el.querySelectorAll('button')].forEach((b, i) => {
      const s = st.self[NAMES[i].name];
      let badge = b.querySelector('.ac-choice__badge');
      if (!s) { badge?.remove(); return; }
      if (!badge) { badge = h('span', { class: 'ac-choice__badge' }); b.append(badge); }
      badge.textContent = s === 'same' ? '✓' : s === 'close' ? '≈' : '✗';
    });
  }

  function render() {
    const N = NAMES.find((n) => n.name === st.cur) || NAMES[0];
    paintTally();

    // 依「.」「_」拆零件
    const tokens = N.name.split(/([._])/);
    const nameBox = h('div', { class: 'dc2-name', role: 'group', 'aria-label': `${N.name} 拆成零件` });
    for (const t of tokens) {
      if (t === '.' || t === '_') { nameBox.append(h('span', { class: 'dc2-sep', 'aria-hidden': 'true' }, t)); continue; }
      const m = WORDS[t];
      nameBox.append(h('span', { class: `dc2-part${m ? '' : ' is-new'}` }, h('code', {}, t), h('span', {}, m || '（字典裡沒有）')));
    }
    const id = `dc2-${Math.random().toString(36).slice(2, 8)}`;
    const ta = h('textarea', { id, placeholder: '照零件的順序念出來，再寫成一句話', maxlength: 200 });
    ta.value = st.mine[N.name] || '';
    ta.addEventListener('input', () => { st.mine[N.name] = ta.value; save(); go.disabled = !ta.value.trim(); });
    const shown = !!st.shown[N.name];
    const go = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', disabled: !ta.value.trim() || shown,
      onclick: () => { st.shown[N.name] = true; save(); render(); } }, '看 #check 的答案');
    const skip = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', disabled: shown,
      onclick: () => { st.shown[N.name] = true; save(); render(); } }, '想不出來，直接看');
    const kids = [
      nameBox,
      h('label', { for: id }, '先用自己的話寫：這個名字在說什麼？'),
      ta,
      h('div', { class: 'dc2-btns' }, go, skip),
      h('p', { class: 'dc2-hint' }, '寫的內容只存在你的瀏覽器，不會上傳。'),
    ];
    if (shown) {
      const self = choiceGroup(SELF, { label: '自己對答案', value: st.self[N.name] ?? null,
        onChange: (v) => { if (v) st.self[N.name] = v; else delete st.self[N.name]; save(); paintTally(); } });
      kids.push(h('div', { class: 'dc2-ans', 'aria-live': 'polite' },
        h('p', { class: 'dc2-hint' }, `沙盒實跑：#check ${N.name}（Lean 4.36.0＋Mathlib v4.36.0）。標亮的是最後一個冒號後面：`),
        outBox(ctx, out[N.name].output, { hl: [/:\s+[^:]*$/], label: `#check ${N.name} 的輸出` }),
        h('p', { html: inlineMd(`**白話：**${N.plain}`) }),
        st.mine[N.name]?.trim() ? h('p', { class: 'dc2-mine' }, `你寫的：${st.mine[N.name]}`) : null,
        h('div', { class: 'dc2-self' }, h('span', {}, '和你寫的比：'), self.el)));
    }
    body.replaceChildren(...kids.filter(Boolean));
  }
  render();
}
