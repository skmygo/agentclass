// 預測矩陣：兩種情境（main 沒動過／main 也有新 commit）× 三種指令（merge、--no-ff、--ff-only）。
// 讀者先選「會發生什麼」再揭曉：commit 圖用 gitsim.js 的 engine 畫（雜湊值照實跑），輸出直接讀 runs/ff-matrix.json。
// 做過的格子填進下方 2×3 表格，六格都做完就等於把「控制合併方式」那張表自己填了一次。
// 圖上的 commit 可以點（滑鼠、Tab＋Enter／空白鍵）：兩張圖一起標出它，下方說明它的 parent、合併前後在哪些分支的歷史裡。
import { engine } from './gitsim.js';
import { pickable, markSel, facts, PICK_CSS } from '../../_shared/commitpick.js';

const PAD = 16;
const BASE = ['git commit -m 建立菜單', 'git commit -m "加入 README"', 'git switch -c promo', 'git commit -m 加入週三優惠', 'git switch main'];
const H = {
  建立菜單: '5d580943bd1b22354ec56b51217c775ee1b35a21',
  '加入 README': 'f20752cd75a233ca090d341e598e782989da069d',
  加入週三優惠: 'e17e1099370a65c9de63fa5a395851cb321bc585',
  '拿鐵調整為 85 元': '8b79fb18cb21cc34ccd9661f3499bd204ee5f7d6',
};

const SITS = {
  ff: {
    label: '情境 A：main 沒動過', short: 'A：main 沒動', cond: 'main 沒動過',
    init: BASE,
    hashes: { ...H, "Merge branch 'promo'": '6edb9e4b5e527a3b068280cbaaa3cf314243d356' },
    desc: 'promo 從 `f20752c` 分出去 commit 了一次，**main 還停在 `f20752c`**：main 是 promo 的祖先。',
  },
  div: {
    label: '情境 B：main 也有新 commit', short: 'B：main 也動了', cond: 'main 也有新 commit',
    init: [...BASE, 'git commit -m "拿鐵調整為 85 元"'],
    hashes: { ...H, "Merge branch 'promo'": '7a3211b3740f012a8ca518d482eb6c4426d9c231' },
    desc: 'promo 分出去之後，**main 也 commit 了 `8b79fb1`**（拿鐵調價）：兩條線分岔了，main 不是 promo 的祖先。',
  },
};

const CMDS = {
  merge: { label: 'git merge promo', short: 'merge' },
  noff: { label: 'git merge --no-ff promo', short: '--no-ff' },
  ffonly: { label: 'git merge --ff-only promo', short: '--ff-only' },
};

const RESULTS = {
  move: { label: '只把 main 標籤往前移（fast-forward）', short: '移動標籤' },
  commit: { label: '產生一個合併 commit', short: '合併 commit' },
  refuse: { label: '拒絕，什麼都不做', short: '拒絕' },
};

// 每一格：正確結果、實跑紀錄的步驟（merge、之後的 log）、解說
const CELLS = {
  'ff-merge': { res: 'move', steps: [3, 4], why: '預設的 merge 能快轉就快轉：main 是 promo 的祖先，所以只把 main 移到 `e17e109`，沒有新 commit（輸出的 `Fast-forward`）。' },
  'ff-noff': { res: 'commit', steps: [5, 6], why: '`--no-ff` 就是「明明能快轉，也要做合併 commit」：多了 `6edb9e4`，第 1 個 parent 是 `f20752c`、第 2 個是 promo 的 `e17e109`，圖上鼓起一個泡泡。' },
  'ff-ffonly': { res: 'move', steps: [7, 8], why: '`--ff-only` 的意思是「只接受快轉」。這裡本來就能快轉，所以結果和預設 merge 一模一樣。' },
  'div-merge': { res: 'commit', steps: [9, 10], why: '兩邊分岔了，標籤沒辦法往前移（會丟掉 `8b79fb1`），只能三方合併：產生 `7a3211b`，有兩個 parent。' },
  'div-noff': { res: 'commit', steps: [11, 12], why: '反正要做合併 commit，`--no-ff` 沒有差別。實跑的雜湊值也是 `7a3211b`：內容、parent、作者與時間都一樣，commit 就一樣。' },
  'div-ffonly': { res: 'refuse', steps: [13, 14], why: '不能快轉，`--ff-only` 就印出 `fatal: Not possible to fast-forward, aborting.` 並以結束碼 128 停下，main 完全沒動。hint 提示你改用 `--no-ff` 或先 rebase。' },
};

const CSS = `
.fm { display: grid; gap: .75rem; font-size: .92rem; }
.fm-row { display: grid; gap: .35rem; }
.fm-lab { margin: 0; font-size: .8rem; font-weight: 700; color: var(--ac-fg-muted); }
.fm-desc { margin: 0; line-height: 1.7; }
.fm-desc code, .fm-why code { font-family: var(--ac-font-mono); font-size: .9em; }
.fm .ac-choice__btn { min-height: 40px; }
.fm-cmds .ac-choice__btn { font-family: var(--ac-font-mono); font-size: .82rem; }
.fm-pred { display: grid; gap: .45rem; padding: .6rem .75rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); }
.fm-pred > p { margin: 0; font-weight: 700; line-height: 1.6; }
.fm-pred .ac-choice { display: grid; grid-template-columns: 1fr; gap: .35rem; }
@container (min-width: 620px) { .fm-pred .ac-choice { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.fm-pred .ac-choice__btn { text-align: left; white-space: normal; justify-content: flex-start; }
.fm-act { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
.fm-graphs { display: grid; gap: .6rem; grid-template-columns: minmax(0, 1fr); }
@container (min-width: 700px) { .fm-graphs.is-two { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.fm-graph { display: grid; gap: .25rem; min-width: 0; }
.fm-graph h4 { margin: 0; font-size: .8rem; color: var(--ac-fg-muted); font-weight: 700; }
.fm-graph .gs-graph svg { max-width: none; height: auto; }
.fm-why { margin: 0; line-height: 1.7; }
.fm-pick { display: grid; gap: .2rem; margin: 0; padding: .5rem .75rem; border: 1px solid var(--ac-border); border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); line-height: 1.7; overflow-wrap: anywhere; }
.fm-pick p { margin: 0; }
.fm-pick code { font-family: var(--ac-font-mono); font-size: .9em; }
.fm-pick .fm-pick-hint { color: var(--ac-fg-muted); }
.fm-terms { display: grid; gap: .4rem; }
.fm-terms .ac-wterm { font-size: .78rem; }
.fm-terms figure { margin: 0; }
.fm-table-wrap { overflow-x: auto; }
.fm-table { width: 100%; border-collapse: collapse; font-size: .82rem; table-layout: fixed; }
.fm-table th, .fm-table td { border: 1px solid var(--ac-border); padding: 0; text-align: center; }
.fm-table thead th { padding: .35rem .2rem; font-family: var(--ac-font-mono); font-weight: 700; background: var(--ac-surface); overflow-wrap: anywhere; }
.fm-table tbody th { padding: .3rem; font-weight: 700; background: var(--ac-surface); font-size: .78rem; width: 26%; }
.fm-table thead th:first-child { width: 26%; }
.fm-cell { width: 100%; min-height: 44px; padding: .3rem .2rem; border: 0; background: transparent; color: var(--ac-fg); font: inherit; cursor: pointer; display: grid; place-items: center; gap: .05rem; line-height: 1.3; }
.fm-cell:hover { background: var(--ac-accent-soft); }
.fm-cell:focus-visible { outline: 3px solid var(--ac-accent); outline-offset: -3px; }
.fm-cell.is-cur { box-shadow: inset 0 0 0 2px var(--ac-accent); }
.fm-cell .fm-q { color: var(--ac-fg-subtle); font-size: 1rem; }
.fm-cell .fm-mark { font-size: .72rem; }
.fm-cell.is-ok { background: var(--ac-ok-soft); }
.fm-cell.is-bad { background: var(--ac-danger-soft); }
.fm-foot { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; justify-content: space-between; font-size: .82rem; color: var(--ac-fg-muted); }
`;

function graphBox(ctx, title, S, onPick) {
  const { h } = ctx.lib;
  const g = engine.drawGraph(S, { showGhosts: true, reduced: ctx.reducedMotion });
  const wrap = h('div', { class: 'gs-graph', tabindex: '0', role: 'group', 'aria-label': `${title}（可橫向捲動）` });
  if (g) {
    pickable(g.svg, { onPick, hint: '按下看它的 parent、在哪些分支的歷史裡' });
    const [, , vw, vh] = g.svg.getAttribute('viewBox').split(' ').map(Number);
    g.svg.setAttribute('viewBox', `-${PAD} 0 ${vw + PAD} ${vh}`);
    const avail = ctx.el.clientWidth || vw + PAD;
    g.svg.setAttribute('width', Math.round(Math.max((vw + PAD) * 0.8, Math.min(vw + PAD, avail - 4))));
    g.svg.removeAttribute('height');
    wrap.append(g.svg);
  }
  return h('div', { class: 'fm-graph' }, h('h4', {}, title), wrap);
}

function build(sit, cmd) {
  const S = engine.emptyState(SITS[sit].hashes);
  for (const c of SITS[sit].init) engine.run(S, c);
  if (cmd) engine.run(S, CMDS[cmd].label);
  return S;
}

export async function mount(el, ctx) {
  const { h, choiceGroup, note, inlineMd, runStep, termFromStep } = ctx.lib;
  ctx.css(engine.CSS + PICK_CSS + CSS);
  const runs = await ctx.loadRuns(['ff-matrix']);
  const run = runs['ff-matrix'];

  const saved = ctx.persist('matrix', {
    default: { sit: 'ff', cmd: 'merge', cells: {} },
    validate: (v) => v && SITS[v.sit] && CMDS[v.cmd] && typeof v.cells === 'object' && v.cells,
    version: 1,
  });
  const st = saved.get();
  let pred = null;       // 這一格還沒揭曉前讀者選的答案
  let shown = false;     // 這一格是否已揭曉（剛揭曉或之前做過）
  let sel = null;        // 圖上點選的 commit（完整雜湊；不存檔）
  let views = [];        // 目前畫出來的圖：[{ title, S }]，第 0 張是合併前
  const key = () => `${st.sit}-${st.cmd}`;

  const sitPick = choiceGroup(Object.entries(SITS).map(([id, s]) => ({ id, label: s.label })), {
    label: '選情境', value: st.sit, onChange: (id) => { if (id) { st.sit = id; openCell(); } },
  });
  const cmdPick = choiceGroup(Object.entries(CMDS).map(([id, c]) => ({ id, label: c.label })), {
    label: '選指令', value: st.cmd, onChange: (id) => { if (id) { st.cmd = id; openCell(); } },
  });
  cmdPick.el.classList.add('fm-cmds');
  const desc = h('p', { class: 'fm-desc' });
  const predQ = h('p', {});
  const predPick = choiceGroup(Object.entries(RESULTS).map(([id, r]) => ({ id, label: r.label })), {
    label: '你的預測', onChange: (id) => { pred = id; revealBtn.disabled = !pred || shown; },
  });
  const revealBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => reveal() }, '揭曉');
  const againBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--ghost', onclick: () => { delete st.cells[key()]; saved.set(st); openCell(); } }, '這格重猜');
  const predBox = h('div', { class: 'fm-pred' }, predQ, predPick.el, h('div', { class: 'fm-act' }, revealBtn, againBtn));
  const msg = note({ tone: 'info' });
  const graphs = h('div', { class: 'fm-graphs' });
  const pickInfo = h('div', { class: 'fm-pick', 'aria-live': 'polite' });
  const terms = h('div', { class: 'fm-terms' });

  const table = h('table', { class: 'fm-table' });
  const tally = h('span', { 'aria-live': 'polite' });
  const resetAll = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost', onclick: () => { st.cells = {}; saved.set(st); openCell(); } }, '全部重來');

  el.append(h('div', { class: 'fm' },
    h('div', { class: 'fm-row' }, h('p', { class: 'fm-lab' }, '1. 情境'), sitPick.el, desc),
    h('div', { class: 'fm-row' }, h('p', { class: 'fm-lab' }, '2. 在 main 上執行'), cmdPick.el),
    predBox, msg, graphs, pickInfo, terms,
    h('div', { class: 'fm-row' }, h('p', { class: 'fm-lab' }, '你的結果表（點格子直接跳過去）'), h('div', { class: 'fm-table-wrap' }, table),
      h('div', { class: 'fm-foot' }, tally, resetAll))));

  function renderTable() {
    const head = h('tr', {}, h('th', { scope: 'col' }, h('span', { class: 'ac-sr-only' }, '情境＼指令')), ...Object.values(CMDS).map((c) => h('th', { scope: 'col' }, c.short)));
    const rows = Object.entries(SITS).map(([sid, s]) => h('tr', {}, h('th', { scope: 'row' }, s.short), ...Object.keys(CMDS).map((cid) => {
      const k = `${sid}-${cid}`;
      const rec = st.cells[k];
      const cls = ['fm-cell'];
      if (rec) cls.push(rec.ok ? 'is-ok' : 'is-bad');
      if (k === key()) cls.push('is-cur');
      const label = rec ? `${s.short}，${CMDS[cid].label}：${RESULTS[CELLS[k].res].short}（${rec.ok ? '你猜對了' : '你猜錯了'}）` : `${s.short}，${CMDS[cid].label}：還沒做`;
      return h('td', {}, h('button', {
        type: 'button', class: cls.join(' '), 'aria-label': label, 'aria-current': k === key() ? 'true' : null,
        onclick: () => { st.sit = sid; st.cmd = cid; sitPick.set(sid); cmdPick.set(cid); openCell(); },
      }, rec ? [h('span', {}, RESULTS[CELLS[k].res].short), h('span', { class: 'fm-mark' }, rec.ok ? '✓ 猜對' : '✗ 猜錯')] : h('span', { class: 'fm-q', 'aria-hidden': 'true' }, '？')));
    })));
    table.replaceChildren(h('thead', {}, head), h('tbody', {}, rows));
    const done = Object.keys(st.cells).length;
    const ok = Object.values(st.cells).filter((r) => r.ok).length;
    tally.textContent = done === 6 ? `六格都填好了：第一次就猜對 ${ok}／6。` : `已填 ${done}／6 格，猜對 ${ok} 格。`;
  }

  function openCell() {
    saved.set(st);
    const k = key();
    const rec = st.cells[k];
    pred = null;
    shown = !!rec;
    desc.innerHTML = inlineMd(SITS[st.sit].desc);
    predQ.innerHTML = inlineMd(`先猜：${SITS[st.sit].cond}時執行 \`${CMDS[st.cmd].label}\`，會發生什麼？`);
    predPick.setItems(Object.entries(RESULTS).map(([id, r]) => ({ id, label: r.label, disabled: !!rec })));
    predPick.set(rec ? rec.pred : null);
    revealBtn.disabled = true;
    againBtn.hidden = !rec;
    if (rec) showResult(rec.pred);
    else {
      msg.say('選一個預測，再按「揭曉」。', 'info');
      graphs.className = 'fm-graphs';
      showGraphs([['合併前', build(st.sit, null)]]);
      terms.replaceChildren();
    }
    renderTable();
  }

  function reveal() {
    if (!pred || shown) return;
    const k = key();
    st.cells[k] = { pred, ok: pred === CELLS[k].res };
    saved.set(st);
    shown = true;
    revealBtn.disabled = true;
    againBtn.hidden = false;
    predPick.setItems(Object.entries(RESULTS).map(([id, r]) => ({ id, label: r.label, disabled: true })));
    predPick.set(pred);
    showResult(pred);
    renderTable();
  }

  function showResult(p) {
    const k = key();
    const cell = CELLS[k];
    const ok = p === cell.res;
    msg.say(`${ok ? '<strong>猜對了。</strong>' : `<strong>不對</strong>：你選「${RESULTS[p].short}」，實際是「${RESULTS[cell.res].short}」。`}${inlineMd(cell.why)}`, ok ? 'ok' : 'bad');
    graphs.className = 'fm-graphs is-two';
    showGraphs([['合併前', build(st.sit, null)], [`執行 ${CMDS[st.cmd].label} 之後`, build(st.sit, st.cmd)]]);
    if (!run) { terms.replaceChildren(note({ tone: 'warn', text: '讀不到實跑紀錄 runs/ff-matrix.json，只顯示 commit 圖。' })); return; }
    terms.replaceChildren(...cell.steps.map((n) => {
      const s = runStep(run, n);
      return s ? termFromStep(s, { prompt: 'main$', ansi: true, label: `實跑紀錄第 ${n} 步` }) : null;
    }).filter(Boolean));
  }

  // ---- 點圖上的 commit ----
  const esc = (x) => ctx.lib.escapeHtml(String(x));
  const code = (x) => `<code>${esc(x)}</code>`;
  const short = engine.short;

  function showGraphs(list) {
    views = list.map(([title, S]) => ({ title, S }));
    graphs.replaceChildren(...views.map((v) => graphBox(ctx, v.title, v.S, pickCommit)));
    if (sel && !views.some((v) => v.S.commits[sel])) sel = null;
    markSel(graphs, sel);
    renderPick();
  }

  function pickCommit(id) {
    sel = id;
    markSel(graphs, sel);
    renderPick();
  }

  function parentsText(f, S) {
    const name = (p) => `${code(short(p))}（${esc(S.commits[p].msg)}）`;
    if (!f.parents.length) return 'parent：無（第一個 commit）';
    if (f.parents.length === 1) return `parent：${name(f.parents[0])}`;
    return f.parents.map((p, i) => `第 ${i + 1} 個 parent ${name(p)}`).join('、');
  }

  const where = (f) => (!f ? '還不存在' : f.tips.length ? `在 ${f.tips.map(code).join('、')} 的歷史裡` : '沒有分支包含它');

  function renderPick() {
    if (!sel) {
      pickInfo.innerHTML = '<p class="fm-pick-hint">點圖上的圓點（或用 Tab 移過去按 Enter），看那個 commit 的 parent，以及合併前後哪些分支的歷史包含它。</p>';
      return;
    }
    const [v0, v1] = views;
    const f0 = facts(v0.S, sel);
    const f1 = v1 ? facts(v1.S, sel) : null;
    const f = f1 || f0;
    const S = f1 ? v1.S : v0.S;
    const lines = [`<p><strong>${code(short(sel))} ${esc(f.msg)}</strong>　${parentsText(f, S)}</p>`];
    lines.push(`<p>合併前：${where(f0)}</p>`);
    if (v1) lines.push(`<p>執行後：${where(f1)}</p>`);
    let why = '';
    const main0 = v0.S.branches.main;
    const main1 = v1?.S.branches.main;
    if (sel === main0) {
      why = engine.isAncestor(v0.S, sel, v0.S.branches.promo)
        ? '合併前 main 指向它，而 promo 的歷史裡也有它（從 promo 沿 parent 往回走得到）：main 是 promo 的祖先，所以<strong>能快轉</strong>。'
        : '合併前 main 指向它，但 promo 的歷史裡沒有它：main 不是 promo 的祖先，所以<strong>不能快轉</strong>。';
      if (v1 && main1 === main0) why += '執行後 main 還是指向它：什麼都沒變。';
    } else if (f1 && !f0) {
      why = f.parents.length > 1
        ? `這是執行後才出現的<strong>合併 commit</strong>：第 1 個 parent ${code(short(f.parents[0]))} 是合併前的 main，第 2 個 parent ${code(short(f.parents[1]))} 是 promo。`
        : '這是執行後才出現的新 commit。';
    } else if (v1 && main1 === sel && main0 !== sel) {
      why = '合併前它只在 promo 上；執行後 main 的標籤直接移到這裡，<strong>沒有產生新 commit</strong>：這就是 fast-forward。';
    }
    if (why) lines.push(`<p>${why}</p>`);
    pickInfo.innerHTML = lines.join('');
  }

  openCell();
}
