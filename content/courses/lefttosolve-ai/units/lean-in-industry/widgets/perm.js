// 範例一「權限規則」：上線版／改版 V2／自己改刪除權限，三種模式。
// - 上線版、改版 V2：程式碼從 ./assets/Eng.lean 依行號切出（和附件一字不差），Lean 的回覆來自 runs/eng-lean.json
//   （head -n 24 → v1.lean、head -n 33 → v2.lean，依指令找步驟）。
// - 自己改：只改「刪除」那一欄（管理員／會員／訪客，8 種組合），每一種都在沙盒真的交給 Lean（runs/del.json，
//   `grep -n 'delete =>' del-XYZ.lean && lean del-XYZ.lean`）。掛載時檢查：輸出裡的 case 和組合推得的結果必須一致。
// 每次看 Lean 的回覆之前先猜；猜測與目前的組合存在讀者瀏覽器。

import { KIT_CSS, codeBlock, outBox, ask } from '../../_shared/leankit.js';

const CSS = `
.pm { display: grid; gap: .7rem; }
.pm-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem .8rem; }
.pm-top .ac-choice { flex-wrap: wrap; }
.pm-score { font-size: .9rem; color: var(--ac-fg-muted); }
.pm-score strong { color: var(--ac-fg); }
.pm-lead { margin: 0; }
.pm-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); gap: .7rem; align-items: start; }
@container (max-width: 640px) { .pm-grid { grid-template-columns: minmax(0, 1fr); } }
.pm-col { display: grid; gap: .5rem; min-width: 0; align-content: start; }
.pm-h { margin: 0; font-size: .84rem; font-weight: 600; color: var(--ac-fg-muted); }
.pm-table { width: 100%; border-collapse: separate; border-spacing: 4px; font-size: .95rem; }
.pm-table th { font-weight: 600; text-align: center; padding: .2rem; font-size: .88rem; }
.pm-table th[scope="row"] { text-align: left; white-space: nowrap; }
.pm-table th small { display: block; font: .74rem var(--ac-font-mono); color: var(--ac-fg-muted); font-weight: 400; }
.pm-cell { text-align: center; border-radius: var(--ac-radius-sm); border: 1px solid var(--ac-border); background: var(--ac-bg); padding: .3rem .2rem; font-weight: 700; min-width: 3.2rem; }
.pm-cell.is-y { color: var(--ac-ok); }
.pm-cell.is-n { color: var(--ac-fg-subtle); }
.pm-cell.is-changed { border: 2px solid var(--ac-mark); background: color-mix(in srgb, var(--ac-mark) 14%, var(--ac-bg)); }
.pm-cell .ac-btn { width: 100%; min-height: 44px; justify-content: center; font-weight: 700; }
.pm-cell .ac-btn[aria-pressed="true"] { color: var(--ac-ok); border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.pm-cell .ac-btn[aria-pressed="false"] { color: var(--ac-fg-muted); }
.pm-now { margin: 0; font-size: .92rem; padding: .35rem .55rem; border-left: 3px solid var(--ac-accent); background: var(--ac-surface); border-radius: var(--ac-radius-sm); }
.pm-legend { margin: 0; font-size: .82rem; color: var(--ac-fg-muted); }
.pm-rule { margin: 0; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); padding: .45rem .6rem; font-size: .93rem; }
.pm-rule strong { color: var(--ac-accent); }
.pm-tries { display: flex; flex-wrap: wrap; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.pm-try { font: .78rem var(--ac-font-mono); border: 1px dashed var(--ac-border-strong); border-radius: 999px; padding: .1rem .45rem; color: var(--ac-fg-subtle); }
.pm-try.is-pass { border-style: solid; border-color: var(--ac-ok); color: var(--ac-ok); }
.pm-try.is-fail { border-style: solid; border-color: var(--ac-danger); color: var(--ac-danger); }
.pm-try.is-cur { box-shadow: 0 0 0 2px var(--ac-fg-subtle); }
.pm-hints { display: flex; flex-wrap: wrap; gap: .35rem; align-items: center; font-size: .86rem; color: var(--ac-fg-muted); }
.pm-guess { display: flex; flex-wrap: wrap; gap: .45rem; align-items: center; }
.pm-guess p { margin: 0; font-weight: 600; flex-basis: 100%; }
.pm-guess .ac-btn { min-height: 44px; }
.pm-hints .ac-btn, .pm-top .ac-btn, .pm-top .ac-choice__btn, .pm .lk-opts .ac-btn { min-height: 44px; }
.pm-guess .ac-btn[data-mark="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); color: var(--ac-fg); opacity: 1; font-weight: 700; }
.pm-guess .ac-btn[data-mark="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); color: var(--ac-fg); opacity: 1; font-weight: 700; }
.pm-gres { font-weight: 700; }
.pm-gres.is-ok { color: var(--ac-ok); }
.pm-gres.is-bad { color: var(--ac-danger); }
.pm-res { display: grid; gap: .45rem; }
.pm-res[hidden] { display: none; }
.pm-verdict { margin: 0; padding: .45rem .6rem; border-radius: var(--ac-radius-sm); font-size: .94rem; border-left: 3px solid var(--ac-ok); background: var(--ac-ok-soft); }
.pm-verdict.is-fail { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.pm-tr { width: 100%; border-collapse: collapse; font-size: .88rem; }
.pm-tr th, .pm-tr td { border-bottom: 1px solid var(--ac-border); padding: .3rem .4rem; text-align: left; vertical-align: top; }
.pm-tr td:first-child { font-family: var(--ac-font-mono); white-space: nowrap; }
.pm-src { margin: 0; font-size: .8rem; color: var(--ac-fg-muted); }
.pm-det > summary { cursor: pointer; font-size: .9rem; color: var(--ac-fg-muted); min-height: 44px; padding: .65rem 0; box-sizing: border-box; }
`;

const ROLES = [
  { id: 'admin', zh: '管理員' },
  { id: 'member', zh: '會員' },
  { id: 'guest', zh: '訪客' },
];
const ACTS = [
  { id: 'read', zh: '讀' },
  { id: 'write', zh: '寫' },
  { id: 'delete', zh: '刪除' },
];
// 上線版（allowed）與改版（allowedV2）的權限表；和 Eng.lean 第 11–16、26–30 行一致
const TABLE = {
  v1: { admin: [1, 1, 1], member: [1, 1, 0], guest: [1, 0, 0] },
  v2: { admin: [1, 1, 1], member: [1, 1, 1], guest: [1, 0, 0] },
};
const MODES = [
  { id: 'v1', label: '上線版' },
  { id: 'v2', label: '改版 V2' },
  { id: 'mine', label: '自己改刪除權限' },
];
const PLAIN = {
  'error: unsolved goals': '有一部分證不完',
  'case member': '在「會員」這種情況',
  'case guest': '在「訪客」這種情況',
  'h : True': '規則說他可以刪除（條件成立）',
  '⊢ Role.member = Role.admin': '安全規則要求「會員就是管理員」，做不到',
  '⊢ Role.guest = Role.admin': '安全規則要求「訪客就是管理員」，做不到',
};

export async function mount(el, ctx) {
  const { h, inlineMd, escapeHtml, findStep, choiceGroup } = ctx.lib;
  ctx.css(KIT_CSS + CSS);

  const [srcRes, runs] = await Promise.all([
    fetch(ctx.asset('./assets/Eng.lean'), { signal: ctx.signal }).then((r) => { if (!r.ok) throw new Error('讀不到 Eng.lean'); return r.text(); }),
    Promise.all([ctx.runs('eng-lean'), ctx.runs('del')]),
  ]);
  const src = srcRes.replace(/\r\n?/g, '\n').split('\n');
  const [engRun, delRun] = runs;
  const lines = (a, b) => src.slice(a - 1, b);
  const stepOf = (run, re, what) => {
    const hit = findStep(run, re);
    if (!hit) throw new Error(`實跑紀錄裡找不到：${what}`);
    return hit.step;
  };
  const v1Step = stepOf(engRun, /^head -n 24 Eng\.lean/, '上線版（head -n 24）');
  const v2Step = stepOf(engRun, /^head -n 33 Eng\.lean/, '改版（head -n 33）');
  const tmplStep = stepOf(delRun, /^cat -n del-YNN\.lean$/, '樣板（cat -n del-YNN.lean）');
  const tmpl = tmplStep.output.replace(/\n$/, '').split('\n').map((l) => l.replace(/^\s*\d+\t/, ''));

  // 8 種組合：key 是 'YNN' 這樣的字串（管理員、會員、訪客能不能刪除）
  const VARS = {};
  for (const a of 'YN') for (const m of 'YN') for (const g of 'YN') {
    const key = a + m + g;
    const s = stepOf(delRun, new RegExp(`^grep -n 'delete =>' del-${key}\\.lean && lean del-${key}\\.lean$`), `組合 ${key}`);
    const out = s.output.replace(/\n$/, '').split('\n');
    const grep = out.filter((l) => /^\d+:/.test(l));
    const lean = out.filter((l) => !/^\d+:/.test(l)).join('\n');
    const fails = [m === 'Y' && 'member', g === 'Y' && 'guest'].filter(Boolean);
    const seen = ['member', 'guest'].filter((r) => lean.includes(`case ${r}`));
    if (seen.join() !== fails.join() || (s.exit_code === 0) !== (fails.length === 0)) {
      throw new Error(`組合 ${key} 的實跑結果和規則推得的不一致`);
    }
    VARS[key] = { key, step: s, grep, lean, fails };
  }

  const store = ctx.persist('perm', {
    default: { mode: 'v1', del: 'YNN', ask: {}, guesses: {}, seen: {}, redo: {} },
    validate: (v) => v && MODES.some((m) => m.id === v.mode) && /^[YN]{3}$/.test(v.del) && v.ask && v.guesses,
    version: 1,
  });
  let st = structuredClone(store.get());
  // seen：看過 Lean 回覆的題（按「重來」也保留）；redo：看過回覆之後才重答的題，不算分、不顯示「猜對了」
  st.seen ??= {};
  st.redo ??= {};
  const markSeen = (key) => { if (st.seen[key]) st.redo[key] = true; else delete st.redo[key]; st.seen[key] = true; };
  const save = () => store.set(st);

  const score = h('div', { class: 'pm-score', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '重來');
  const modes = choiceGroup(MODES, { label: '選擇版本', variant: 'seg', value: st.mode, onChange: (id) => { if (id) { st.mode = id; save(); render(); } } });
  const lead = h('p', { class: 'pm-lead' });
  const left = h('div', { class: 'pm-col' });
  const right = h('div', { class: 'pm-col', 'aria-live': 'polite' });
  reset.addEventListener('click', () => {
    const seen = st.seen;
    st = structuredClone(store.reset() ?? store.get());
    st.seen = seen;
    st.redo = {};
    save();
    modes.set(st.mode);
    render();
  });
  el.append(h('div', { class: 'pm' }, h('div', { class: 'pm-top' }, modes.el, h('div', { class: 'pm-top' }, score, reset)),
    lead, h('div', { class: 'pm-grid' }, left, right)));

  const yn = (v) => (v ? '✓' : '✗');
  const delOf = (key) => ({ admin: key[0] === 'Y', member: key[1] === 'Y', guest: key[2] === 'Y' });

  function table(mode) {
    const base = TABLE.v1;
    const cur = mode === 'mine' ? null : TABLE[mode];
    const del = delOf(st.del);
    const head = h('tr', {}, h('th', {}, ''), ...ACTS.map((a) => h('th', { scope: 'col' }, a.zh, h('small', {}, `.${a.id}`))));
    const rows = ROLES.map((r) => h('tr', {}, h('th', { scope: 'row' }, r.zh, h('small', {}, `.${r.id}`)), ...ACTS.map((a, j) => {
      if (mode === 'mine' && a.id === 'delete') {
        const on = del[r.id];
        const b = h('button', {
          type: 'button', class: 'ac-btn ac-btn--sm', 'aria-pressed': String(on), 'aria-label': `${r.zh}能不能刪除：${on ? '可以' : '不行'}`,
          onclick: () => {
            const k = st.del.split('');
            k[ROLES.indexOf(r)] = on ? 'N' : 'Y';
            st.del = k.join('');
            save();
            render();
            left.querySelector(`[data-role="${r.id}"] button`)?.focus();
          },
        }, yn(on));
        return h('td', { class: 'pm-cell', 'data-role': r.id }, b);
      }
      const v = mode === 'mine' ? base[r.id][j] : cur[r.id][j];
      const changed = mode === 'v2' && v !== base[r.id][j];
      return h('td', { class: `pm-cell ${v ? 'is-y' : 'is-n'}${changed ? ' is-changed' : ''}`, title: changed ? '改版改到這一格' : null },
        yn(v), changed ? h('span', { class: 'ac-sr-only' }, '（改版改到這一格）') : null);
    })));
    return h('table', { class: 'pm-table' }, h('thead', {}, head), h('tbody', {}, ...rows));
  }

  function plainTable(text) {
    const rows = Object.entries(PLAIN).filter(([k]) => text.includes(k));
    if (!rows.length) return null;
    return h('table', { class: 'pm-tr' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Lean 的原文'), h('th', {}, '白話'))),
      h('tbody', {}, ...rows.map(([k, v]) => h('tr', {}, h('td', {}, k), h('td', {}, v)))));
  }

  const HL = ['case member', 'case guest', 'error: unsolved goals', '⊢ Role.member = Role.admin', '⊢ Role.guest = Role.admin'];

  function fixedMode(mode) {
    const isV1 = mode === 'v1';
    const step = isV1 ? v1Step : v2Step;
    const q = isV1
      ? { q: '把上線版交給 Lean，證「只有管理員能刪除」。Lean 會怎樣？', options: [
          { t: '收下：沒有任何 error', ok: true },
          { t: '擋下：會員可以寫，太危險' },
          { t: '擋下：要先跑過測試才能證明' }],
        explain: '只印出兩個 `#eval` 的 `true`、`false`，沒有 error。Lean 把三種角色一一檢查過：只有管理員能刪除。安全規則只管「刪除」，會員能不能寫和它無關。' }
      : { q: '改版把會員那三行合成一行 `| .member, _ => true`。同一條安全規則再證一次，Lean 會怎樣？', options: [
          { t: '收下：會員只是多了幾個功能' },
          { t: '擋下，但只說「有錯」，要自己找哪裡錯' },
          { t: '擋下，而且直接指出是「會員」這種情況出錯', ok: true }],
        explain: 'Lean 回報 `case member`：在會員這種情況，規則說他能刪除，安全規則卻要求他是管理員，做不到。改版不小心把刪除也放行了。' };
    const picked = st.ask[mode] ?? null;
    const code = isV1
      ? h('div', {}, codeBlock(ctx, lines(10, 16), { ln: 10, label: 'Eng.lean 第 10–16 行：上線版的規則' }),
        codeBlock(ctx, lines(21, 23), { ln: 21, label: 'Eng.lean 第 21–23 行：安全規則' }))
      : codeBlock(ctx, lines(25, 33), { ln: 25, hl: [28], label: 'Eng.lean 第 25–33 行：改版與同一條安全規則' });
    left.replaceChildren(
      h('p', { class: 'pm-h' }, isV1 ? '上線版的規則表（allowed）' : '改版的規則表（allowedV2）：框起來的是改到的格子'),
      table(mode),
      h('p', { class: 'pm-rule', html: '<strong>安全規則</strong>：只要某個角色被允許刪除，他一定是管理員。' }),
      h('details', { class: 'pm-det' }, h('summary', {}, `看 Lean 程式碼（Eng.lean 第 ${isV1 ? '10–23' : '25–33'} 行）`), code));
    const res = h('div', { class: 'pm-res' });
    const box = ask(ctx, {
      ...q, picked,
      onPick: (i) => { markSeen(mode); st.ask[mode] = i; save(); markRedo(); showRes(); updateScore(); },
    });
    // 看過回覆後的重答：不說「猜對了」、選到的正解不打 ✓，改標明不算分
    function markRedo() {
      if (!st.redo[mode] || st.ask[mode] == null) return;
      const lead = box.querySelector('.lk-explain strong');
      if (lead) lead.textContent = '看過 Lean 的回覆之後重答，不算分。';
      box.querySelectorAll('.lk-opts .ac-btn > span[aria-hidden="true"]').forEach((sp) => { if (sp.textContent.startsWith('✓')) sp.textContent = '正解：'; });
      box.querySelectorAll('.lk-opts .ac-btn[data-mark="ok"]').forEach((b) => { b.dataset.mark = 'dim'; });
    }
    function showRes() {
      const p = st.ask[mode];
      res.hidden = p == null;
      if (p == null) return;
      res.replaceChildren(...[
        h('p', { class: 'pm-h' }, `Lean 的回覆（沙盒實跑，Lean v4.33.1）：$ ${step.cmd}`),
        outBox(ctx, step.output, { hl: HL, exit: step.exit_code, label: 'Lean 的輸出' }),
        isV1 ? h('p', { class: `pm-verdict`, html: inlineMd('**收下。**`true`、`false` 是兩個 `#eval` 算出來的（訪客能讀、不能刪除），之後沒有任何訊息＝安全規則證明通過。') })
          : h('p', { class: 'pm-verdict is-fail', html: inlineMd('**擋下。**錯誤的位置是 `v2.lean:32:90`，也就是改版那條安全規則（第 32 行）。') }),
        isV1 ? null : plainTable(step.output)].filter(Boolean));
    }
    right.replaceChildren(box, res);
    markRedo();
    showRes();
  }

  function mineMode() {
    const v = VARS[st.del];
    const guess = st.guesses[st.del];
    const redo = Boolean(guess && st.redo[st.del]);
    const del = delOf(st.del);
    const who = ROLES.filter((r) => del[r.id]).map((r) => r.zh);
    const codeLines = tmpl.slice(9, 21).map((t, i) => {
      const n = 10 + i;
      const g = v.grep.find((l) => l.startsWith(`${n}:`));
      return g ? g.slice(String(n).length + 1) : t;
    });
    const tries = h('ul', { class: 'pm-tries', 'aria-label': '8 種組合，你猜過的' }, ...Object.keys(VARS).map((k) => {
      const done = st.guesses[k] != null;
      const pass = VARS[k].fails.length === 0;
      return h('li', { class: `pm-try${done ? (pass ? ' is-pass' : ' is-fail') : ''}${k === st.del ? ' is-cur' : ''}`,
        title: done ? (pass ? '收下' : '擋下') : '還沒猜' }, k, done ? (pass ? ' 收下' : ' 擋下') : '');
    }));
    const hint = (label, key) => h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { st.del = key; save(); render(); } }, label);
    const whoTxt = who.length ? who.join('、') : '沒有人';
    let now;
    if (!guess) now = `目前能刪除的：**${whoTxt}**。還沒猜：先按「我猜：收下」或「我猜：擋下」，再看 Lean 的回覆。`;
    else {
      const passed = v.fails.length === 0;
      const hit = (guess === 'pass') === passed;
      now = `目前能刪除的：**${whoTxt}**。Lean **${passed ? '收下' : '擋下'}**${passed ? '' : `（${v.fails.map((r) => `\`case ${r}\``).join('、')}）`}；${redo ? '這次是看過回覆之後的重答，不算分' : `你${hit ? '猜對了' : '猜錯了'}`}。`;
    }
    left.replaceChildren(
      h('p', { class: 'pm-h' }, '點「刪除」那一欄切換 ✓／✗（讀、寫照上線版）'),
      table('mine'),
      h('div', { class: 'pm-hints' }, '試試：', hint('管理員和訪客能刪', 'YNY'), hint('誰都不能刪除', 'NNN'), hint('大家都能刪', 'YYY')),
      h('p', { class: 'pm-now', html: inlineMd(now) }),
      h('p', { class: 'pm-rule', html: '<strong>安全規則</strong>：只要某個角色被允許刪除，他一定是管理員。' }),
      h('p', { class: 'pm-legend' }, '8 種組合（依序是管理員、會員、訪客，Y＝可以刪除）：'), tries,
      h('details', { class: 'pm-det' }, h('summary', {}, `看 Lean 程式碼（del-${st.del}.lean 第 10–21 行）`),
        codeBlock(ctx, codeLines, { ln: 10, hl: [11, 13, 15], label: `del-${st.del}.lean` })));

    const res = h('div', { class: 'pm-res' });
    const g = h('div', { class: 'pm-guess', role: 'group', 'aria-label': '先猜' },
      h('p', { html: inlineMd(`現在能刪除的：**${who.length ? who.join('、') : '沒有人'}**。交給 Lean，安全規則證得過嗎？`) }),
      ...['pass', 'fail'].map((k) => {
        const b = h('button', { type: 'button', class: 'ac-btn', onclick: () => { markSeen(st.del); st.guesses[st.del] = k; save(); render(); } },
          k === 'pass' ? '我猜：收下' : '我猜：擋下');
        if (guess) {
          b.disabled = true;
          const hit = (k === 'pass') === (v.fails.length === 0);
          if (guess === k && !redo) b.dataset.mark = hit ? 'ok' : 'bad';
        }
        return b;
      }),
      guess && redo ? h('span', { class: 'pm-gres' }, '看過 Lean 的回覆之後重答，不算分') : null,
      guess && !redo ? h('span', { class: `pm-gres ${(guess === 'pass') === (v.fails.length === 0) ? 'is-ok' : 'is-bad'}` },
        (guess === 'pass') === (v.fails.length === 0) ? '✓ 猜對了' : '✗ 猜錯了') : null);
    if (guess) {
      const pass = v.fails.length === 0;
      const failsZh = v.fails.map((r) => ROLES.find((x) => x.id === r).zh);
      let why;
      if (pass && !del.admin) why = '**收下。**誰都不能刪除，也不違反安全規則：它只說「能刪除的一定是管理員」，沒說「管理員一定能刪除」。規則寫什麼，Lean 就只檢查什麼；想要「管理員一定能刪除」，要另外寫成一條規則。';
      else if (pass) why = '**收下。**沒有任何訊息：只有管理員能刪除，三種角色都檢查過了。';
      else why = `**擋下。**Lean 直接列出出錯的情況：${v.fails.map((r) => `\`case ${r}\``).join('、')}，也就是「${failsZh.join('」和「')}」。`;
      res.replaceChildren(...[
        h('p', { class: `pm-verdict${pass ? '' : ' is-fail'}`, html: inlineMd(why) }),
        h('p', { class: 'pm-h' }, `Lean 的回覆（沙盒實跑，Lean v4.33.1）：$ lean del-${st.del}.lean`),
        outBox(ctx, v.lean, { hl: HL, exit: v.step.exit_code, label: `del-${st.del}.lean 的 Lean 輸出` }),
        pass ? null : plainTable(v.lean),
        h('p', { class: 'pm-src', html: `沙盒裡 8 種組合都真的跑過（<code>${escapeHtml(v.step.cmd)}</code>）。` })].filter(Boolean));
      res.hidden = false;
    } else {
      res.hidden = true;
    }
    right.replaceChildren(g, res);
  }

  function updateScore() {
    const asked = ['v1', 'v2'].filter((m) => st.ask[m] != null && !st.redo[m]);
    const okAsk = { v1: 0, v2: 2 };
    let n = asked.length;
    let ok = asked.filter((m) => st.ask[m] === okAsk[m]).length;
    for (const [k, gs] of Object.entries(st.guesses)) {
      if (!VARS[k] || gs == null || st.redo[k]) continue;
      n += 1;
      if ((gs === 'pass') === (VARS[k].fails.length === 0)) ok += 1;
    }
    score.innerHTML = n ? `猜對 <strong>${ok}</strong>／${n}` : '每一次都先猜，再看 Lean 的回覆';
  }

  function render() {
    const m = st.mode;
    lead.innerHTML = inlineMd({
      v1: '**上線版**：管理員什麼都能做；會員能讀、能寫，不能刪除；訪客只能讀。',
      v2: '**改版 V2**：想讓會員多一個功能，把會員那三行合成一行，不小心連「刪除」也放行了（框起來的格子）。',
      mine: '**自己改**：把「刪除」那一欄開給誰、關掉誰都可以。8 種組合都在沙盒交給 Lean 跑過；每一種先猜，再看真正的回覆。',
    }[m]);
    if (m === 'mine') mineMode(); else fixedMode(m);
    updateScore();
  }
  render();
}
