// revert 合併 commit 的 -m 1 與 -m 2：main 加了草莓拿鐵、combo 加了早餐套餐，合併成 533aa38。
// 讀者先選 -m 1 或 -m 2、預測會撤掉哪一行，再執行；之後可以「再合併 combo」（Already up to date）
// 或「revert 那個 revert」（Reapply，修改回來）。圖用 gitsim.js 的 engine，雜湊值與輸出全部來自 runs/revert-m.json。
// 圖上的 commit 可以點（滑鼠、Tab＋Enter／空白鍵）：說明它的 parent（合併 commit 標出第 1、第 2 個）與它對 menu.txt 做了什麼。
import { engine } from './gitsim.js';
import { pickable, markSel, facts, PICK_CSS } from '../../_shared/commitpick.js';

const PAD = 16;
const INIT = ['git commit -m 建立菜單', 'git switch -c combo', 'git commit -m 新增早餐套餐', 'git switch main', 'git commit -m 新增草莓拿鐵', 'git merge combo'];
const BASE_H = {
  建立菜單: 'a3c6169b8ce1b8042a9fc87bd3895f818db8e104',
  新增早餐套餐: 'd0788af44cd9d70a3352aaabef9ad211df4642f2',
  新增草莓拿鐵: '49677befa32ebfa8268b838676fe60013dec41c5',
  "Merge branch 'combo'": '533aa381ba3c7047a0df9cd216cf81305fec1e4c',
};
const REV = "Revert \"Merge branch 'combo'\"";
const REAPPLY = "Reapply \"Merge branch 'combo'\"";
const PATHS = {
  1: { hashes: { ...BASE_H, [REV]: '21a971d0730c37625cc1160280f6107b3ce6b47c', [REAPPLY]: '0c0535bfc08acd10939dbc71b8b0cf1390f054e4' }, removes: 'combo', steps: { revert: 5, merge: 6, reapply: 7 } },
  2: { hashes: { ...BASE_H, [REV]: '10b4f9d02df96aee5de0e2fc4346e2a7f0ad8e3d', [REAPPLY]: '2bb80af7411d49a8f484e0da0f726ede18754ea1' }, removes: 'main', steps: { revert: 8, merge: 9, reapply: 10 } },
};
// 合併後的 menu.txt；side 標出這一行是哪一邊帶來的
const LINES = [
  { t: '草莓拿鐵 110', side: 'main' },
  { t: '美式咖啡 60', side: null },
  { t: '拿鐵 85', side: null },
  { t: '早餐套餐 120', side: 'combo' },
];
const SIDE = { main: 'main 這邊的草莓拿鐵', combo: 'combo 帶來的早餐套餐' };
const LINE_OF = { main: '草莓拿鐵 110', combo: '早餐套餐 120' };
// 各 commit 對 menu.txt 做了什麼（照 runs/revert-m.json 第 1 步的腳本）
const DID = {
  建立菜單: 'menu.txt 的第一版：「美式咖啡 60」「拿鐵 85」。',
  新增早餐套餐: '在 combo 上加了「早餐套餐 120」。',
  新增草莓拿鐵: '在 main 上加了「草莓拿鐵 110」。',
};

const CSS = `
.rm { display: grid; gap: .75rem; font-size: .92rem; }
.rm-lab { margin: 0; font-size: .8rem; font-weight: 700; color: var(--ac-fg-muted); }
.rm-parents { display: grid; gap: .5rem; grid-template-columns: minmax(0, 1fr); }
@container (min-width: 600px) { .rm-parents { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.rm-file { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .45rem .6rem; min-width: 0; display: grid; gap: .25rem; align-content: start; }
.rm-file h4 { margin: 0; font-size: .82rem; display: flex; flex-wrap: wrap; gap: .1rem .4rem; align-items: baseline; }
.rm-file h4 small { font-weight: 400; color: var(--ac-fg-muted); font-family: var(--ac-font-mono); }
.rm-file ol { list-style: none; margin: 0; padding: 0; font-family: var(--ac-font-mono); font-size: .82rem; line-height: 1.6; }
.rm-file li { padding: 0 .3rem; border-radius: 4px; }
.rm-file li.is-main { background: color-mix(in srgb, var(--ac-cat-1) 22%, transparent); }
.rm-file li.is-combo { background: color-mix(in srgb, var(--ac-cat-2) 22%, transparent); }
.rm-file li.is-gone { text-decoration: line-through; color: var(--ac-fg-subtle); background: var(--ac-danger-soft); }
.rm-file li.is-back { outline: 2px solid var(--ac-ok); }
.rm-file li .rm-side { font-family: var(--ac-font-sans); font-size: .72rem; color: var(--ac-fg-muted); margin-left: .35rem; }
.rm-file.is-result { border-color: var(--ac-accent); }
.rm-q { display: grid; gap: .45rem; padding: .6rem .75rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); }
.rm-q > p { margin: 0; font-weight: 700; line-height: 1.6; }
.rm-q code, .rm-tip code { font-family: var(--ac-font-mono); font-size: .9em; }
.rm .ac-choice__btn { min-height: 40px; white-space: normal; text-align: left; }
.rm-m .ac-choice__btn { font-family: var(--ac-font-mono); }
.rm-act { display: flex; flex-wrap: wrap; gap: .45rem; align-items: center; }
.rm-act .ac-btn { font-family: var(--ac-font-mono); font-size: .82rem; min-height: 40px; }
.rm .gs-graph svg { max-width: none; height: auto; }
.rm-terms { display: grid; gap: .4rem; }
.rm-terms .ac-wterm { font-size: .78rem; }
.rm-terms figure { margin: 0; }
.rm-tip { margin: 0; font-size: .82rem; color: var(--ac-fg-muted); line-height: 1.6; }
.rm-pick { display: grid; gap: .2rem; margin: 0; padding: .5rem .75rem; border: 1px solid var(--ac-border); border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); line-height: 1.7; overflow-wrap: anywhere; }
.rm-pick p { margin: 0; }
.rm-pick code { font-family: var(--ac-font-mono); font-size: .9em; }
.rm-pick .rm-pick-hint { color: var(--ac-fg-muted); }
`;

export async function mount(el, ctx) {
  const { h, choiceGroup, note, inlineMd, runStep, termFromStep } = ctx.lib;
  ctx.css(engine.CSS + PICK_CSS + CSS);
  const runs = await ctx.loadRuns(['revert-m']);
  const run = runs['revert-m'];

  const saved = ctx.persist('revertm', {
    default: { m: null, pred: null, acts: [] },
    validate: (v) => v && Array.isArray(v.acts) && (v.m == null || PATHS[v.m]) && v.acts.every((a) => ['revert', 'merge', 'reapply'].includes(a)),
    version: 1,
  });
  const st = saved.get();
  const save = () => saved.set(st);
  let lockedNow = false;
  let sel = null;        // 圖上點選的 commit（完整雜湊；不存檔）
  let curS = null;       // 目前畫出來的模型

  const parents = h('div', { class: 'rm-parents' });
  const mPick = choiceGroup([{ id: '1', label: 'git revert -m 1 HEAD' }, { id: '2', label: 'git revert -m 2 HEAD' }], {
    label: '選 -m 1 或 -m 2', variant: 'seg', value: st.m, onChange: (v) => { if (st.acts.length) return; st.m = v ? Number(v) : null; save(); render(); },
  });
  mPick.el.classList.add('rm-m');
  const predPick = choiceGroup([{ id: 'main', label: `撤掉${SIDE.main}` }, { id: 'combo', label: `撤掉${SIDE.combo}` }], {
    label: '你的預測', value: st.pred, onChange: (v) => { if (st.acts.length) return; st.pred = v; save(); render(); },
  });
  const qText = h('p', {});
  const runBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => act('revert') }, '執行');
  const mergeBtn = h('button', { type: 'button', class: 'ac-btn', onclick: () => act('merge') }, 'git merge combo（再合併一次）');
  const reapplyBtn = h('button', { type: 'button', class: 'ac-btn', onclick: () => act('reapply') }, 'git revert HEAD（revert 那個 revert）');
  const resetBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--ghost', onclick: () => { st.m = null; st.pred = null; st.acts = []; save(); mPick.set(null); predPick.set(null); render(); } }, '重來');
  const qBox = h('div', { class: 'rm-q' }, h('p', {}, '1. 選一個參數'), mPick.el, qText, predPick.el, h('div', { class: 'rm-act' }, runBtn));
  const after = h('div', { class: 'rm-act' });
  const msg = note({ tone: 'info' });
  const graph = h('div', { class: 'gs-graph', tabindex: '0', role: 'group' });
  const pickInfo = h('div', { class: 'rm-pick', 'aria-live': 'polite' });
  const terms = h('div', { class: 'rm-terms' });

  el.append(h('div', { class: 'rm' },
    h('p', { class: 'rm-lab' }, '合併 commit 533aa38 的兩個 parent 與合併結果（menu.txt）'), parents,
    qBox, msg, h('p', { class: 'rm-lab' }, 'commit 圖（HEAD 在 main）'), graph, pickInfo, after, terms,
    h('p', { class: 'rm-tip', html: inlineMd('`-m N` 的意思是「把第 N 個 parent 當主線」：revert 會把檔案改回**那個 parent 的樣子**，也就是撤掉「相對它多出來的」修改。') })));

  function act(a) {
    if (a === 'revert') {
      if (!st.m || !st.pred || st.acts.length) return;
      st.acts = ['revert'];
    } else if (a === 'merge') {
      if (!st.acts.length) return;
      if (st.acts[st.acts.length - 1] !== 'merge') st.acts.push('merge');
    } else {
      if (!st.acts.length || st.acts.includes('reapply')) return;
      st.acts.push('reapply');
    }
    save();
    render(a);
  }

  function fileBox(title, sub, lines, extra = {}) {
    return h('div', { class: `rm-file${extra.result ? ' is-result' : ''}` },
      h('h4', {}, title, h('small', {}, sub)),
      h('ol', {}, lines.map((l) => h('li', { class: [l.side ? `is-${l.side}` : '', l.gone ? 'is-gone' : '', l.back ? 'is-back' : ''].join(' ').trim() },
        l.t, l.gone ? h('span', { class: 'rm-side' }, '（被撤掉）') : l.back ? h('span', { class: 'rm-side' }, '（回來了）') : l.side ? h('span', { class: 'rm-side' }, `← ${l.side}`) : null))));
  }

  function state() {
    const P = st.m ? PATHS[st.m] : PATHS[1];
    const S = engine.emptyState(P.hashes);
    for (const c of INIT) engine.run(S, c);
    if (st.m) {
      for (const a of st.acts) {
        if (a === 'revert') engine.run(S, `git revert -m ${st.m} HEAD`);
        if (a === 'merge') engine.run(S, 'git merge combo');
        if (a === 'reapply') engine.run(S, 'git revert HEAD');
      }
    }
    return S;
  }

  function render(last) {
    const done = st.acts.includes('revert');
    const back = st.acts.includes('reapply');
    const removed = done ? PATHS[st.m].removes : null;

    // 兩個 parent 的檔案＋目前的 menu.txt
    const p1 = LINES.filter((l) => l.side !== 'combo');
    const p2 = LINES.filter((l) => l.side !== 'main');
    const cur = LINES.map((l) => ({ ...l, gone: removed && !back && l.side === removed, back: back && l.side === removed }));
    parents.replaceChildren(
      fileBox('parent 1：main', '49677be（HEAD^1）', p1),
      fileBox('parent 2：combo', 'd0788af（HEAD^2）', p2),
      fileBox(done ? '現在的 menu.txt' : '合併結果', done ? `HEAD（${back ? 'Reapply 之後' : 'revert 之後'}）` : '533aa38', cur, { result: true }));

    // 預測區：執行後鎖住
    const locked = st.acts.length > 0;
    // 只有鎖定狀態改變時才重建按鈕（重建會讓鍵盤焦點跑掉）
    if (locked !== lockedNow) {
      lockedNow = locked;
      mPick.setItems([{ id: '1', label: 'git revert -m 1 HEAD', disabled: locked }, { id: '2', label: 'git revert -m 2 HEAD', disabled: locked }]);
      predPick.setItems([{ id: 'main', label: `撤掉${SIDE.main}`, disabled: locked }, { id: 'combo', label: `撤掉${SIDE.combo}`, disabled: locked }]);
    }
    if (mPick.value !== (st.m == null ? null : String(st.m))) mPick.set(st.m == null ? null : String(st.m));
    if (predPick.value !== st.pred) predPick.set(st.pred);
    qText.innerHTML = inlineMd(st.m ? `2. 先猜：\`git revert -m ${st.m} HEAD\` 會撤掉哪一行？` : '2. 先猜：會撤掉哪一行？（先選參數）');
    predPick.el.hidden = !st.m;
    runBtn.disabled = !st.m || !st.pred || locked;
    runBtn.textContent = st.m ? `執行 git revert -m ${st.m} HEAD` : '執行';

    // 之後的動作
    after.replaceChildren();
    if (done) {
      mergeBtn.disabled = false;
      reapplyBtn.disabled = back;
      after.append(h('span', { class: 'rm-lab' }, '3. 接著試試：'), mergeBtn, reapplyBtn, resetBtn);
    } else if (st.m || st.pred) after.append(resetBtn);

    // 回饋
    if (!done) {
      msg.say(inlineMd(st.m ? '選好預測後按「執行」。' : '合併 commit 有兩個 parent。先選 `-m 1` 或 `-m 2`，再猜它會撤掉哪一邊的修改。'), 'info');
    } else if (last === 'merge' || (!last && st.acts[st.acts.length - 1] === 'merge')) {
      msg.say(inlineMd(back
        ? `\`Already up to date.\`：combo 早就是 main 的祖先，再合併什麼都不做。${SIDE[removed]}是靠剛才的 Reapply 回來的，不是靠合併。`
        : `\`Already up to date.\`：combo 的 \`d0788af\` 早就是 main 的祖先，Git 認為它合併過了，**什麼都沒變**。revert 只抵銷了檔案內容，沒有把合併「取消」。要讓${SIDE[removed]}回來，得 revert 那個 revert。`), 'warn');
    } else if (back) {
      msg.say(inlineMd(`revert 那個 revert：Git 2.49 把訊息寫成 \`Reapply "…"\`，${SIDE[removed]}回來了。歷史只增不減：合併、Revert、Reapply 三個 commit 都留著。`), 'ok');
    } else {
      const ok = st.pred === removed;
      const why = st.m === 1
        ? '`-m 1` 以第 1 個 parent（合併當時的 main，`49677be`）為主線：把檔案改回 main 的樣子，撤掉的是「相對 main 多出來的」早餐套餐，也就是 combo 帶進來的修改。這是最常用的寫法。'
        : '`-m 2` 以第 2 個 parent（combo，`d0788af`）為主線：把檔案改回 combo 的樣子，撤掉的反而是 **main 這邊**的草莓拿鐵。想撤銷「合併進來的功能」卻用了 `-m 2`，會把自己這邊的修改弄丟。';
      msg.say(`${ok ? '<strong>猜對了。</strong>' : `<strong>不對</strong>：實際撤掉的是${SIDE[removed]}。`}${inlineMd(why)}`, ok ? 'ok' : 'bad');
    }

    // 圖
    const S = state();
    const g = engine.drawGraph(S, { showGhosts: true, fresh: last && last !== 'merge' ? [S.order[S.order.length - 1]] : [], reduced: ctx.reducedMotion });
    if (g) {
      pickable(g.svg, { onPick: pickCommit, hint: '按下看它的 parent 與它對 menu.txt 做了什麼' });
      const [, , vw, vh] = g.svg.getAttribute('viewBox').split(' ').map(Number);
      g.svg.setAttribute('viewBox', `-${PAD} 0 ${vw + PAD} ${vh}`);
      // 窄螢幕先縮小（最多到 0.8 倍，字還看得清楚），還放不下才橫向捲動
      const avail = el.clientWidth || vw + PAD;
      g.svg.setAttribute('width', Math.round(Math.max((vw + PAD) * 0.8, Math.min(vw + PAD, avail - 4))));
      g.svg.removeAttribute('height');
      graph.replaceChildren(g.svg);
      graph.scrollLeft = graph.scrollWidth;
    }
    curS = S;
    if (sel && !S.commits[sel]) sel = null;
    markSel(graph, sel);
    renderPick();
    const tipId = S.branches.main;
    graph.setAttribute('aria-label', `commit 圖：main 指向 ${engine.short(tipId)}（${S.commits[tipId].msg}），共 ${S.order.length} 個 commit（可橫向捲動）`);

    // 實跑輸出
    if (!run) { terms.replaceChildren(note({ tone: 'warn', text: '讀不到實跑紀錄 runs/revert-m.json，只顯示圖與檔案。' })); return; }
    const show = done ? st.acts.map((a) => PATHS[st.m].steps[a]) : [2];
    const uniq = [...new Set(show)];
    terms.replaceChildren(...uniq.map((n) => {
      const s = runStep(run, n);
      return s ? termFromStep(s, { prompt: n >= 8 ? 'rv2$' : 'rv$', ansi: true, label: `實跑紀錄第 ${n} 步` }) : null;
    }).filter(Boolean));
  }

  // ---- 點圖上的 commit ----
  const esc = (x) => ctx.lib.escapeHtml(String(x));
  const code = (x) => `<code>${esc(x)}</code>`;
  const short = engine.short;

  function pickCommit(id) {
    sel = id;
    markSel(graph, sel);
    renderPick();
  }

  function renderPick() {
    const S = curS;
    const f = sel ? facts(S, sel) : null;
    if (!f) {
      pickInfo.innerHTML = `<p class="rm-pick-hint">${inlineMd('點圖上的圓點（或用 Tab 移過去按 Enter）看它的 parent。先點合併 commit `533aa38`：它的第 1、第 2 個 parent，就是 `-m 1`、`-m 2` 的那個數字。')}</p>`;
      return;
    }
    const name = (p) => `${code(short(p))}（${esc(S.commits[p].msg)}）`;
    const parents = !f.parents.length ? 'parent：無（第一個 commit）'
      : f.parents.length === 1 ? `parent：${name(f.parents[0])}`
        : f.parents.map((p, i) => `第 ${i + 1} 個 parent ${name(p)}`).join('、');
    const lines = [`<p><strong>${code(short(sel))} ${esc(f.msg)}</strong></p>`, `<p>${parents}</p>`];
    let did = DID[f.msg] || '';
    const removed = st.m ? PATHS[st.m].removes : null;
    if (f.parents.length > 1) {
      did = `合併 commit：第 1 個 parent 是合併當時的 main（${code(short(f.parents[0]))}，帶來草莓拿鐵），第 2 個是 combo（${code(short(f.parents[1]))}，帶來早餐套餐）。${code('-m 1')}、${code('-m 2')} 的數字就是這個順序：要把檔案改回哪一個 parent 的樣子。`;
    } else if (f.msg === REV && removed) {
      did = `把 menu.txt 改回合併 commit 第 ${st.m} 個 parent 的樣子：撤掉「${esc(LINE_OF[removed])}」（實跑輸出 ${code('1 file changed, 1 deletion(-)')}）。它只有 1 個 parent，是一個普通的 commit：合併 ${code('533aa38')} 仍然留在歷史裡。`;
    } else if (f.msg === REAPPLY && removed) {
      did = `revert 了上一個 Revert：「${esc(LINE_OF[removed])}」加回來（實跑輸出 ${code('1 file changed, 1 insertion(+)')}）。`;
    } else if (f.msg === '新增早餐套餐' && st.acts.includes('revert')) {
      did += `revert 之後它<strong>仍然在 main 的歷史裡</strong>（從 main 沿 parent 往回走得到），所以再 ${code('git merge combo')} 只會得到 ${code('Already up to date.')}：revert 改的是檔案內容，不會把 commit 從歷史裡拿掉。`;
    }
    if (did) lines.push(`<p>${did}</p>`);
    lines.push(`<p>${f.tips.length ? `在 ${f.tips.map(code).join('、')} 的歷史裡` : '沒有分支包含它'}${f.at.length ? `；${f.at.map(code).join('、')} 指向這裡` : ''}。</p>`);
    pickInfo.innerHTML = lines.join('');
  }

  render();
}
