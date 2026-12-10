// 「這次會 fast-forward 嗎？」判斷小遊戲：每一題隨機長一張 commit 圖（HEAD 在 main），
// 讀者①點出 main 與對方的共同祖先（merge base）②回答 main 是不是對方的祖先 ③預測 git merge 的結果。
// 檢查後在圖上從對方的分支沿 parent 往回走（箭頭），看走不走得到 main：走得到＝main 是祖先＝fast-forward。
// 題型：一般快轉、分岔（三方合併）、對方早已併進 main（Already up to date）、對方先合併過 main（看起來分岔其實能快轉）。
// 圖與規則用 gitsim.js 的 engine；判斷規則和 runs/judge.json 的 merge-base --is-ancestor 實跑一致。
import { engine } from './gitsim.js';

const PAD = 16;
const MSGS = ['新增燕麥拿鐵', '拿鐵調整為 85 元', '加入 README', '新增桂花拿鐵', 'README 加上營業時間', '加入週三優惠', '新增早餐套餐', '卡布奇諾換杯型', '新增熱可可', '修正錯字', '新增草莓拿鐵', '註明公休日'];
const NAMES = ['feature', 'promo', 'oat-latte', 'fix-menu', 'seasonal'];
const KINDS = {
  ff: '一般快轉',
  three: '分岔',
  uptodate: '早已合併',
  tricky: '對方先合併過 main',
};
const ANS = {
  ff: { id: 'ff', label: 'fast-forward（只移 main）' },
  three: { id: 'three', label: '三方合併（新的合併 commit）' },
  uptodate: { id: 'uptodate', label: 'Already up to date（什麼都不做）' },
};

const CSS = `
.fj { display: grid; gap: .7rem; font-size: .92rem; }
.fj-top { display: flex; flex-wrap: wrap; gap: .4rem .8rem; align-items: center; justify-content: space-between; }
.fj-score { font-size: .85rem; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.fj-task { margin: 0; line-height: 1.7; }
.fj-task code, .fj-q code, .fj-res code { font-family: var(--ac-font-mono); font-size: .9em; }
.fj .gs-graph svg { max-width: none; height: auto; }
.fj .gs-node .fj-hit { fill: transparent; }
.fj .gs-node.is-walk circle.gs-dot { stroke: var(--ac-mark); stroke-width: 4; }
.fj-walk { fill: none; stroke: var(--ac-danger); stroke-width: 2.5; stroke-dasharray: 6 4; }
.fj-walk.is-ok { stroke: var(--ac-ok); }
.fj-goal { fill: none; stroke-width: 3; stroke: var(--ac-ok); }
.fj-goal.is-bad { stroke: var(--ac-danger); stroke-dasharray: 3 3; }
.fj-qs { display: grid; gap: .55rem; }
.fj-q { display: grid; gap: .35rem; padding: .55rem .7rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); }
.fj-q > p { margin: 0; font-weight: 700; line-height: 1.6; }
.fj-q.is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.fj-q.is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.fj-picked { font-family: var(--ac-font-mono); font-size: .85rem; color: var(--ac-fg-muted); }
.fj .ac-choice__btn { min-height: 40px; white-space: normal; text-align: left; }
.fj-act { display: flex; flex-wrap: wrap; gap: .5rem; }
.fj-res { display: grid; gap: .4rem; }
.fj-res .ac-wterm { font-size: .78rem; }
.fj-res figure { margin: 0; }
`;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 依題號與種子長一張圖：回傳 { S, kind, other } */
function makeRound(seed, round) {
  const r = rng(seed * 7919 + round * 104729 + 13);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const n = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  // 前兩題一定是一般快轉與分岔各一（順序依種子），之後才出現兩種變化題
  const first = seed % 2 ? ['ff', 'three'] : ['three', 'ff'];
  const kind = round < 2 ? first[round] : pick(['ff', 'three', 'three', 'uptodate', 'tricky', 'tricky']);
  const other = pick(NAMES);
  const msgs = [...MSGS].sort(() => r() - 0.5);
  let mi = 0;
  const c = () => `git commit -m "${msgs[mi++ % msgs.length]}"`;
  const cmds = ['git commit -m 建立菜單'];
  for (let i = n(0, 1); i > 0; i--) cmds.push(c());
  cmds.push(`git switch -c ${other}`);
  if (kind === 'ff') {
    for (let i = n(1, 3); i > 0; i--) cmds.push(c());
    cmds.push('git switch main');
  } else if (kind === 'three') {
    for (let i = n(1, 2); i > 0; i--) cmds.push(c());
    cmds.push('git switch main');
    for (let i = n(1, 2); i > 0; i--) cmds.push(c());
  } else if (kind === 'uptodate') {
    for (let i = n(1, 2); i > 0; i--) cmds.push(c());
    cmds.push('git switch main', c(), `git merge ${other}`);
    if (r() < 0.5) cmds.push(c());
  } else {
    cmds.push(c());
    cmds.push('git switch main', c());
    if (r() < 0.4) cmds.push(c());
    cmds.push(`git switch ${other}`, 'git merge main');
    if (r() < 0.6) cmds.push(c());
    cmds.push('git switch main');
  }
  const S = engine.emptyState({});
  for (const x of cmds) engine.run(S, x);
  return { S, kind, other };
}

function ancestors(S, id) {
  const seen = new Set();
  const stack = [id];
  while (stack.length) {
    const x = stack.pop();
    if (!x || seen.has(x)) continue;
    seen.add(x);
    for (const p of S.commits[x].parents) stack.push(p);
  }
  return seen;
}

function mergeBase(S, a, b) {
  const A = ancestors(S, a);
  const common = [...ancestors(S, b)].filter((x) => A.has(x));
  const best = common.filter((x) => !common.some((y) => y !== x && engine.isAncestor(S, x, y)));
  return best.sort((x, y) => S.commits[y].seq - S.commits[x].seq)[0];
}

export const _test = { makeRound, mergeBase };

export function mount(el, ctx) {
  const { h, choiceGroup, note, inlineMd, term, svg } = ctx.lib;
  ctx.css(engine.CSS + CSS);
  const short = engine.short;

  const saved = ctx.persist('judge', {
    default: { seed: Math.floor(Math.random() * 1e6), round: 0, right: 0, done: 0 },
    validate: (v) => v && Number.isInteger(v.seed) && Number.isInteger(v.round),
    version: 1,
  });
  const st = saved.get();
  let R; let mainId; let otherId; let base; let correct;
  let sel = null; let anc = null; let res = null; let checked = false;

  const score = h('span', { class: 'fj-score', 'aria-live': 'polite' });
  const kindTag = h('span', { class: 'fj-score' });
  const task = h('p', { class: 'fj-task' });
  const graphWrap = h('div', { class: 'gs-graph', role: 'group' });
  const q1 = h('div', { class: 'fj-q' });
  const q1picked = h('span', { class: 'fj-picked' });
  const ancPick = choiceGroup([{ id: 'yes', label: '是' }, { id: 'no', label: '不是' }], { label: 'main 是不是對方的祖先', variant: 'seg', onChange: (v) => { anc = v; sync(); } });
  const resPick = choiceGroup(Object.values(ANS), { label: 'git merge 的結果', onChange: (v) => { res = v; sync(); } });
  const q2 = h('div', { class: 'fj-q' });
  const q3 = h('div', { class: 'fj-q' });
  const checkBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => check() }, '檢查');
  const nextBtn = h('button', { type: 'button', class: 'ac-btn', onclick: () => { st.round += 1; saved.set(st); newRound(); } }, '下一題');
  const zeroBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--ghost', onclick: () => { st.right = 0; st.done = 0; saved.set(st); paintScore(); } }, '分數歸零');
  const msg = note({ tone: 'info' });
  const resBox = h('div', { class: 'fj-res' });

  el.append(h('div', { class: 'fj' },
    h('div', { class: 'fj-top' }, h('span', {}, kindTag), score),
    task, graphWrap,
    h('div', { class: 'fj-qs' }, q1, q2, q3),
    h('div', { class: 'fj-act' }, checkBtn, nextBtn, zeroBtn),
    msg, resBox));

  function paintScore() {
    score.textContent = st.done ? `全對 ${st.right}／${st.done} 題` : '還沒作答';
  }

  function newRound() {
    R = makeRound(st.seed, st.round);
    mainId = R.S.branches.main;
    otherId = R.S.branches[R.other];
    base = mergeBase(R.S, mainId, otherId);
    const isAnc = engine.isAncestor(R.S, mainId, otherId);
    const otherIn = engine.isAncestor(R.S, otherId, mainId);
    correct = { base, anc: isAnc ? 'yes' : 'no', res: otherIn ? 'uptodate' : isAnc ? 'ff' : 'three' };
    sel = null; anc = null; res = null; checked = false;
    ancPick.set(null); resPick.set(null);
    kindTag.textContent = `第 ${st.round + 1} 題`;
    task.innerHTML = inlineMd(`HEAD 在 \`main\`，接下來要執行 \`git merge ${R.other}\`。`);
    q1.replaceChildren(h('p', {}, '① 在圖上點出 main 與 ', h('code', {}, R.other), ' 的共同祖先（merge base）'), q1picked);
    q2.replaceChildren(h('p', {}, '② main 指向的 commit，是 ', h('code', {}, R.other), ' 的祖先嗎？'), ancPick.el);
    q3.replaceChildren(h('p', {}, '③ ', h('code', {}, `git merge ${R.other}`), ' 會？'), resPick.el);
    [q1, q2, q3].forEach((q) => q.classList.remove('is-ok', 'is-bad'));
    msg.say('三題都答完再按「檢查」。圖上的圓點可以點，也可以用 Tab 移過去按 Enter。', 'info');
    resBox.replaceChildren();
    paintScore();
    draw();
    sync();
  }

  function sync() {
    q1picked.textContent = sel ? `你選了 ${short(sel)}（${R.S.commits[sel].msg}）` : '（還沒選）';
    checkBtn.disabled = checked || !sel || !anc || !res;
    nextBtn.disabled = !checked;
  }

  function draw() {
    const g = engine.drawGraph(R.S, { showGhosts: true, sel, base: checked ? base : null, reduced: true });
    const root = g.svg;
    const [, , vw, vh] = root.getAttribute('viewBox').split(' ').map(Number);
    root.setAttribute('viewBox', `-${PAD} 0 ${vw + PAD} ${vh}`);
    const w = vw + PAD;
    const avail = el.clientWidth || w;
    root.setAttribute('width', Math.round(Math.max(w * 0.82, Math.min(w, avail - 4))));
    root.removeAttribute('height');
    const pos = {};
    root.querySelectorAll('.gs-node').forEach((n) => {
      const id = n.dataset.id;
      const dot = n.querySelector('circle.gs-dot');
      pos[id] = { x: +dot.getAttribute('cx'), y: +dot.getAttribute('cy') };
      n.insertBefore(svg('circle', { class: 'fj-hit', cx: pos[id].x, cy: pos[id].y, r: 20 }), n.firstChild);
      if (checked) {
        n.removeAttribute('tabindex'); n.removeAttribute('role');
        return;
      }
      const choose = () => { sel = id; draw(); sync(); graphWrap.querySelector(`[data-id="${id}"]`)?.focus({ preventScroll: true }); };
      n.addEventListener('click', choose);
      n.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(); } });
    });
    if (checked) {
      // 從對方的分支沿 parent 往回走：走過的 commit 加粗、走過的連線畫箭頭
      const walk = ancestors(R.S, otherId);
      const reached = walk.has(mainId);
      const arrow = ctx.lib.svgArrow(root);
      const layer = svg('g', { 'aria-hidden': 'true' });
      for (const id of walk) {
        root.querySelector(`.gs-node[data-id="${id}"]`)?.classList.add('is-walk');
        for (const p of R.S.commits[id].parents) {
          if (!walk.has(p) || !pos[p] || !pos[id]) continue;
          const a = pos[id]; const b = pos[p];
          const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const k = 15 / len;
          layer.append(svg('line', { class: `fj-walk${reached ? ' is-ok' : ''}`, x1: a.x + (b.x - a.x) * k, y1: a.y + (b.y - a.y) * k, x2: b.x - (b.x - a.x) * k, y2: b.y - (b.y - a.y) * k, 'marker-end': arrow }));
        }
      }
      if (pos[mainId]) layer.append(svg('circle', { class: `fj-goal${reached ? '' : ' is-bad'}`, cx: pos[mainId].x, cy: pos[mainId].y, r: 19 }));
      root.append(layer);
    }
    graphWrap.setAttribute('aria-label', `commit 圖：main 指向 ${short(mainId)}，${R.other} 指向 ${short(otherId)}（可橫向捲動）`);
    graphWrap.replaceChildren(root);
  }

  function check() {
    if (checked || !sel || !anc || !res) return;
    checked = true;
    const ok1 = sel === base; const ok2 = anc === correct.anc; const ok3 = res === correct.res;
    q1.classList.add(ok1 ? 'is-ok' : 'is-bad');
    q2.classList.add(ok2 ? 'is-ok' : 'is-bad');
    q3.classList.add(ok3 ? 'is-ok' : 'is-bad');
    st.done += 1;
    if (ok1 && ok2 && ok3) st.right += 1;
    saved.set(st);
    paintScore();
    draw();
    sync();
    const reached = correct.anc === 'yes';
    const parts = [];
    parts.push(ok1 ? `① 對：merge base 是 \`${short(base)}\`（虛線圈、標著 base）。` : `① 不對：merge base 是 \`${short(base)}\`（虛線圈、標著 base），你選的是 \`${short(sel)}\`。共同祖先是「兩邊往回走都會經過、而且最新」的那個 commit。`);
    parts.push(`② ${ok2 ? '對' : '不對'}：從 \`${R.other}\`（\`${short(otherId)}\`）沿著箭頭往回走，${reached ? '**走得到** main 指的那個 commit（綠圈），所以 main 是它的祖先' : '**走不到** main 指的那個 commit（紅色虛線圈），所以 main 不是它的祖先'}。`);
    let why;
    if (correct.res === 'uptodate') why = `反過來看，\`${R.other}\` 早就是 main 的祖先（從 main 往回走走得到它），它的修改都在 main 裡了：Git 只會說 \`Already up to date.\`。`;
    else if (correct.res === 'ff') why = R.kind === 'tricky'
      ? `雖然圖上看起來分岔過，但 \`${R.other}\` 曾經 \`git merge main\`，把 main 變成了自己的祖先：所以這次 main 只要往前移，**fast-forward**。`
      : `main 是祖先，表示 main 分出去後沒動過：只要把 main 移到 \`${short(otherId)}\`，**fast-forward**。`;
    else why = 'main 不是祖先，標籤沒辦法往前移（會丟掉 main 自己的 commit），只能做**三方合併**，產生有兩個 parent 的合併 commit。';
    parts.push(`③ ${ok3 ? '對' : '不對'}：${why}`);
    msg.say(parts.map((p) => `<p style="margin:.2rem 0">${inlineMd(p)}</p>`).join(''), ok1 && ok2 && ok3 ? 'ok' : 'bad');
    resBox.replaceChildren(term([
      { note: '# 在這張圖上執行會看到（依同樣規則推出；真機實跑見下方 judge 紀錄）' },
      { cmd: `git merge-base main ${R.other}`, prompt: 'main$' },
      { out: base },
      { cmd: `git merge-base --is-ancestor main ${R.other}; echo $?`, prompt: 'main$' },
      { out: reached ? '0' : '1' },
      { note: reached ? '# 0：main 是祖先' : '# 1：main 不是祖先' },
    ], { label: '推算的 merge-base 輸出' }));
  }

  let lastW = 0;
  ctx.onResize(({ width }) => { if (R && Math.abs(width - lastW) > 8) { lastW = width; draw(); } });
  newRound();
}
