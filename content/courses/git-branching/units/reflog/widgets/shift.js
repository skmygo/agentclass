// HEAD@{n} 位移挑戰：手滑 reset 之後先多做幾個動作，再從 reflog 選出「出事前那一筆」來救。
// 模型與繪圖重用 gitsim.js 的 engine（同一個 commit 圖模擬器），雜湊值與 runs/reset-rescue.json 一致。
// 設定（ctx.data）：{ hashes, init: [指令…], accident: '指令', goal: '要救回的 commit 訊息', main: 'main' }

import { engine } from './gitsim.js';

const CSS = `
.sf { display: grid; gap: .75rem; font-size: .92rem; }
.sf-task { margin: 0; line-height: 1.7; }
.sf-graph { overflow-x: auto; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.sf-graph svg { display: block; }
.sf-at1 { display: flex; flex-wrap: wrap; gap: .3rem .8rem; align-items: baseline; margin: 0; padding: .5rem .75rem; border: 1px solid var(--ac-border); border-left: 4px solid var(--ac-warn); border-radius: var(--ac-radius-sm); background: var(--ac-surface); line-height: 1.6; }
.sf-at1 code { font-family: var(--ac-font-mono); }
.sf-at1 .sf-flash { animation: sf-flash 1s ease-out; border-radius: 4px; }
@keyframes sf-flash { from { background: var(--ac-mark); } to { background: transparent; } }
.sf-count { font-size: .8rem; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.sf-acts { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.sf-acts .ac-btn { font-family: var(--ac-font-mono); font-size: .82rem; min-height: 36px; }
.sf-acts-label { width: 100%; font-size: .8rem; color: var(--ac-fg-muted); }
.sf-log { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .55rem .7rem; }
.sf-log h4 { margin: 0 0 .4rem; font-size: .82rem; color: var(--ac-fg-muted); }
.sf-log ol { list-style: none; margin: 0; padding: 0; display: grid; gap: .3rem; }
.sf-log li { display: flex; gap: .5rem; align-items: center; justify-content: space-between; padding: .15rem .35rem; border-radius: 6px; font-family: var(--ac-font-mono); font-size: .82rem; }
.sf-log li span { overflow-wrap: anywhere; min-width: 0; }
.sf-log li .ac-btn { flex: none; font-family: var(--ac-font-sans); font-size: .78rem; min-height: 36px; padding: .1rem .6rem; }
.sf-log li.is-hint { outline: 2px dashed var(--ac-ok); }
.sf-log li.is-picked-ok { background: var(--ac-ok-soft); }
.sf-log li.is-picked-bad { background: var(--ac-danger-soft); }
.sf-log .sf-n { color: var(--ac-accent); font-weight: 700; }
.sf-tools { display: flex; flex-wrap: wrap; gap: .4rem; }
`;

export function mount(el, ctx) {
  const { h, note } = ctx.lib;
  const cfg = ctx.data || {};
  const hashes = cfg.hashes || {};
  const init = cfg.init || [];
  const accident = cfg.accident || 'git reset --hard HEAD~2';
  const goalMsg = cfg.goal || '記錄風味';
  const MAIN = cfg.main || 'main';
  const short = engine.short;

  el.append(h('style', {}, engine.CSS + CSS));
  const box = h('div', { class: 'sf' });
  el.append(box);

  let S;
  let acts = [];          // 出事後讀者做的動作（指令）
  let rescued = null;     // { n, ok, id, cmdLine }
  let hint = false;
  let lastAt1 = null;
  const saved = ctx.persist('shift', { default: { acts: [] }, validate: (v) => Array.isArray(v?.acts), version: 1 });

  function build(list) {
    const st = engine.emptyState(hashes);
    for (const c of init) engine.run(st, c);
    engine.run(st, accident);
    const ok = [];
    for (const c of list) {
      const snap = structuredClone(st);
      const r = engine.run(st, c);
      if (r.err) Object.keys(snap).forEach((k) => { st[k] = snap[k]; }); else ok.push(c);
    }
    return { st, ok };
  }

  const goalId = () => Object.values(S.commits).find((c) => c.msg === goalMsg)?.id;
  const at = (st, n) => st.reflog[st.reflog.length - 1 - n];

  const elTask = h('p', { class: 'sf-task' });
  const elGraph = h('div', { class: 'sf-graph', tabindex: '0', role: 'region', 'aria-label': 'commit 圖' });
  const elAt1 = h('p', { class: 'sf-at1', 'aria-live': 'polite' });
  const elActs = h('div', { class: 'sf-acts', role: 'group', 'aria-label': '救援前先多做的動作' });
  const elLog = h('div', { class: 'sf-log' });
  const msg = note({ tone: 'info', text: '' });
  const btnHint = h('button', { type: 'button', class: 'ac-btn' }, '給我提示');
  const btnUndo = h('button', { type: 'button', class: 'ac-btn' }, '取消這次救援，再選一次');
  const btnReset = h('button', { type: 'button', class: 'ac-btn ac-btn--ghost' }, '重來');
  box.append(elTask, elGraph, elAt1, elActs, elLog, msg, h('div', { class: 'sf-tools' }, btnHint, btnUndo, btnReset));

  function nextBranch() {
    for (const n of ['notes', 'try', 'idea', 'temp']) if (!(n in S.branches)) return n;
    let i = 2;
    while (`try-${i}` in S.branches) i++;
    return `try-${i}`;
  }

  function actionList() {
    const out = [];
    const onMain = S.head.branch === MAIN;
    if (onMain) out.push(`git switch -c ${nextBranch()}`);
    else {
      let k = 1;
      while (Object.values(S.commits).some((c) => c.msg === `沖煮筆記${k}`)) k++;
      out.push(`git commit -m 沖煮筆記${k}`);
    }
    for (const b of Object.keys(S.branches).sort()) if (b !== S.head.branch) out.push(`git switch ${b}`);
    return out.slice(0, 5);
  }

  function defaultMsg() {
    msg.say(acts.length
      ? `出事前那一筆一開始是 <code>HEAD@{1}</code>，現在呢？在 reflog 裡找到它，按「用這筆救」。`
      : '先按上面的按鈕做兩三個動作，留意黃框裡的 <code>HEAD@{1}</code> 指向哪裡。', 'info');
  }

  function doAct(cmd) {
    if (rescued) return;
    const snap = structuredClone(S);
    const r = engine.run(S, cmd);
    if (r.err) S = snap; else { acts.push(cmd); saved.set({ acts }); }
    defaultMsg();
    render(true);
  }

  function pick(n) {
    if (rescued) return;
    const e = at(S, n);
    if (S.head.branch !== MAIN) {
      msg.say(`你現在在 <code>${S.head.branch ?? 'detached HEAD'}</code> 上，<code>git reset --hard</code> 會移動的是它，不是 <code>${MAIN}</code>。先按「<code>git switch ${MAIN}</code>」回去——注意這又會多一筆 reflog，編號會再往後推一格。`, 'warn');
      return;
    }
    const before = structuredClone(S);
    engine.run(S, `git reset --hard HEAD@{${n}}`);
    const ok = S.branches[MAIN] === goalId();
    rescued = { n, ok, id: e.id, before };
    const lost = ['記錄烘焙度', goalMsg].filter((m) => {
      const c = Object.values(S.commits).find((x) => x.msg === m);
      return c && !engine.reachable(S).has(c.id);
    });
    if (ok) {
      msg.say(`<strong>救回來了。</strong><code>git reset --hard HEAD@{${n}}</code>：${MAIN} 回到 <code>${short(e.id)}</code>（${esc(S.commits[e.id].msg)}），三個 commit 都在。${acts.length ? `出事後你多做了 ${acts.length} 個動作，所以要的那筆從 <code>HEAD@{1}</code> 推到了 <code>HEAD@{${n}}</code>。` : '你沒有多做動作，所以它還是 <code>HEAD@{1}</code>；按「取消這次救援」，多做幾步再試一次。'}寫成 <code>git reset --hard ${short(e.id)}</code> 就不用數。`, 'ok');
    } else {
      msg.say(`<strong>救錯了。</strong><code>git reset --hard HEAD@{${n}}</code> 讓 ${MAIN} 指向 <code>${short(e.id)}</code>（${esc(S.commits[e.id].msg)}）。${lost.length ? `${lost.map((m) => `「${esc(m)}」`).join('、')}還是淡色，沒有救回來。` : ''}找的是 reset 之前 HEAD 停留的那一筆：訊息是 <code>commit: ${esc(goalMsg)}</code>。按「取消這次救援」再選一次。`, 'bad');
    }
    render(false);
  }

  function esc(s) { return ctx.lib.escapeHtml(String(s)); }

  function render(flash) {
    const g = engine.drawGraph(S, { showGhosts: true, reduced: ctx.reducedMotion });
    elGraph.textContent = '';
    if (g) { elGraph.append(g.svg); elGraph.scrollLeft = elGraph.scrollWidth; }

    elTask.innerHTML = rescued
      ? '看圖：淡色虛線的 commit 是沒有分支指向的。'
      : `已經發生的事：<code>${esc(accident)}</code>，「${esc(goalMsg)}」和「記錄烘焙度」變成淡色。<strong>先別急著救</strong>：按下面的按鈕多做幾個動作，看 <code>HEAD@{1}</code> 怎麼變；再從 reflog 選出能救回「${esc(goalMsg)}」的那一筆。`;

    const e1 = S.reflog.length > 1 ? at(S, 1) : null;
    const changed = e1 && lastAt1 !== null && lastAt1 !== `${e1.id}|${e1.msg}`;
    elAt1.hidden = !!rescued;
    elAt1.innerHTML = '';
    const val = h('span', {}, '現在的 ', h('code', {}, 'HEAD@{1}'), ' → ',
      h('code', {}, e1 ? short(e1.id) : '（無）'), e1 ? ` ${S.commits[e1.id].msg}（${e1.msg.split(':')[0]}）` : '');
    if (changed && flash && !ctx.reducedMotion) val.classList.add('sf-flash');
    elAt1.append(val, h('span', { class: 'sf-count' }, `出事後多做了 ${acts.length} 個動作`));
    lastAt1 = e1 ? `${e1.id}|${e1.msg}` : null;

    elActs.textContent = '';
    if (!rescued) {
      elActs.append(h('span', { class: 'sf-acts-label' }, `目前在 ${S.head.branch ?? 'detached HEAD'}。救之前先做點別的（按一下就執行）：`));
      for (const c of actionList()) elActs.append(h('button', { type: 'button', class: 'ac-btn', onclick: () => doAct(c) }, c));
    }

    elLog.textContent = '';
    const ol = h('ol');
    const gid = goalId();
    const items = S.reflog.slice().reverse();
    items.forEach((e, n) => {
      const li = h('li', {}, h('span', {}, `${short(e.id)} `, h('span', { class: 'sf-n' }, `HEAD@{${n}}`), `: ${e.msg}`));
      if (hint && e.id === gid) li.classList.add('is-hint');
      if (rescued && rescued.n === n) li.classList.add(rescued.ok ? 'is-picked-ok' : 'is-picked-bad');
      if (!rescued && n > 0) {
        li.append(h('button', { type: 'button', class: 'ac-btn', 'aria-label': `用 HEAD@{${n}} 救（git reset --hard HEAD@{${n}}）`, onclick: () => pick(n) }, '用這筆救'));
      }
      ol.append(li);
    });
    elLog.append(h('h4', {}, 'git reflog（最新在上）'), ol);

    btnUndo.hidden = !rescued;
    btnHint.hidden = !!rescued;
  }

  btnHint.addEventListener('click', () => {
    hint = true;
    msg.say(`要找的是 <code>${short(goalId())}</code>：reflog 裡訊息是 <code>commit: ${esc(goalMsg)}</code> 的那一筆，就在 <code>reset: moving to HEAD~2</code> 的下面（綠色虛線框）。數數看它現在是 <code>HEAD@{幾}</code>。`, 'info');
    render(false);
  });
  btnUndo.addEventListener('click', () => {
    if (!rescued) return;
    S = rescued.before;
    rescued = null;
    msg.say('已取消。reflog 回到救援前的樣子，再選一次。', 'info');
    render(false);
  });
  btnReset.addEventListener('click', () => {
    acts = [];
    rescued = null;
    hint = false;
    saved.reset();
    S = build([]).st;
    lastAt1 = null;
    defaultMsg();
    render(false);
  });

  const b = build(saved.get().acts);
  S = b.st;
  acts = b.ok;
  defaultMsg();
  render(false);
}
