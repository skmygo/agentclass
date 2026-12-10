// reflog 過期與 git gc：拖「再過幾天才 gc」，看每筆 reflog 條目是否過期、每個 commit 會不會被刪。
// 規則（git 2.49 預設）：
//   - reflog 條目的前後任一個 commit 從分支走不到 → 超過 gc.reflogExpireUnreachable（30 天）就刪
//   - 其他條目 → 超過 gc.reflogExpire（90 天）就刪
//   - gc 只保留「分支走得到」或「還沒過期的 reflog 條目提到」的 commit；其他物件超過 gc.pruneExpire（2 週）才刪，--prune=now 立刻刪
// 資料（ctx.data）：{ run, commits: [{id, msg, age, parent}], entries: [{old, new, msg, age}]（舊到新）, main }
// 滑桿在 0、--prune=now、不建 spring 時，結果會和 runs/gc-expire.json 第 6、7 步的真機輸出比對。

const CSS = `
.ex { display: grid; gap: .8rem; font-size: .92rem; }
.ex-ctl { display: grid; gap: .55rem; padding: .7rem .8rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.ex-range { display: grid; gap: .25rem; }
.ex-range label { font-weight: 700; display: flex; flex-wrap: wrap; justify-content: space-between; gap: .3rem; }
.ex-range output { font-family: var(--ac-font-mono); font-variant-numeric: tabular-nums; color: var(--ac-accent); }
.ex-range input { width: 100%; min-height: 36px; accent-color: var(--ac-accent); }
.ex-opts { display: flex; flex-wrap: wrap; gap: .3rem 1.1rem; align-items: center; font-size: .86rem; }
.ex-opts label { display: inline-flex; gap: .4rem; align-items: center; min-height: 36px; cursor: pointer; }
.ex-opts input[type=checkbox] { width: 1.1rem; height: 1.1rem; accent-color: var(--ac-accent); }
.ex-opts select { min-height: 36px; font: inherit; font-size: .85rem; color: var(--ac-fg); background: var(--ac-bg); border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); padding: 0 .4rem; max-width: 100%; }
.ex h4 { margin: 0 0 .35rem; font-size: .85rem; color: var(--ac-fg-muted); }
.ex-log { list-style: none; margin: 0; padding: 0; display: grid; gap: .45rem; }
.ex-row { display: grid; gap: .2rem; padding: .35rem .5rem; border: 1px solid var(--ac-border); border-radius: 6px; }
.ex-row-top { display: flex; flex-wrap: wrap; gap: .2rem .6rem; align-items: baseline; justify-content: space-between; font-family: var(--ac-font-mono); font-size: .82rem; }
.ex-row-top span { overflow-wrap: anywhere; }
.ex-chip { font-family: var(--ac-font-sans); font-size: .76rem; padding: .05rem .45rem; border-radius: 999px; border: 1px solid var(--ac-border-strong); white-space: nowrap; }
.ex-chip.is-keep { border-color: var(--ac-ok); color: var(--ac-ok); }
.ex-chip.is-exp { border-color: var(--ac-danger); color: var(--ac-danger); }
.ex-bar { position: relative; height: 14px; border-radius: 4px; background: var(--ac-surface-2); overflow: hidden; }
.ex-bar i { position: absolute; left: 0; top: 0; bottom: 0; background: var(--ac-accent); opacity: .55; border-radius: 4px; }
.ex-bar.is-exp i { background: var(--ac-danger); }
.ex-bar b { position: absolute; top: 0; bottom: 0; width: 2px; background: var(--ac-fg-muted); }
.ex-bar b.is-active { background: var(--ac-fg); width: 3px; }
.ex-scale { position: relative; height: 1.1rem; font-size: .72rem; color: var(--ac-fg-muted); }
.ex-scale span { position: absolute; transform: translateX(-50%); white-space: nowrap; }
.ex-row.is-gone { opacity: .45; }
.ex-row.is-gone .ex-row-top span:first-child { text-decoration: line-through; }
.ex-commits { list-style: none; margin: 0; padding: 0; display: grid; gap: .4rem; grid-template-columns: 1fr; }
@container (min-width: 620px) { .ex-commits { grid-template-columns: 1fr 1fr; } }
.ex-c { display: grid; gap: .3rem; padding: .45rem .6rem; border: 1px solid var(--ac-border); border-left: 4px solid var(--ac-border-strong); border-radius: 6px; }
.ex-c.is-reach { border-left-color: var(--ac-ok); }
.ex-c.is-reflog { border-left-color: var(--ac-warn); }
.ex-c.is-none { border-left-color: var(--ac-danger); }
.ex-c.is-deleted { opacity: .5; }
.ex-c.is-deleted .ex-c-name { text-decoration: line-through; }
.ex-c-name { font-family: var(--ac-font-mono); font-size: .84rem; overflow-wrap: anywhere; }
.ex-c-why { font-size: .8rem; color: var(--ac-fg-muted); margin: 0; }
.ex-c select { min-height: 36px; font: inherit; font-size: .82rem; color: var(--ac-fg); background: var(--ac-bg); border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); justify-self: start; }
.ex-c .ex-res { font-size: .8rem; font-weight: 700; }
.ex-c .ex-res.is-ok { color: var(--ac-ok); }
.ex-c .ex-res.is-bad { color: var(--ac-danger); }
.ex-actions { display: flex; flex-wrap: wrap; gap: .4rem; }
.ex-real { margin: 0; font-size: .84rem; color: var(--ac-fg-muted); }
.ex-real.is-ok { color: var(--ac-ok); }
`;

const MAX = 150;

export async function mount(el, ctx) {
  const { h, note, escapeHtml: esc } = ctx.lib;
  const cfg = ctx.data || {};
  const commits = cfg.commits || [];
  const entries = cfg.entries || [];
  const MAIN = cfg.main || 'main';
  const byId = Object.fromEntries(commits.map((c) => [c.id, c]));
  const sh = (id) => (id ? id.slice(0, 7) : '');

  ctx.css(CSS);
  const runs = await ctx.loadRuns([cfg.run || 'gc-expire']);
  const run = runs[cfg.run || 'gc-expire'];

  const cfgState = ctx.persist('cfg', {
    default: { days: 0, spring: false, prune: 'now', guess: {} },
    validate: (v) => Number.isInteger(v?.days) && v.days >= 0 && v.days <= MAX && typeof v.guess === 'object',
    version: 1,
  });
  let st = cfgState.get();
  let ran = false;

  // ---- 控制項 ----
  const out = h('output', {}, '');
  const range = h('input', { type: 'range', min: 0, max: MAX, step: 1, value: st.days, 'aria-label': '再過幾天才執行 git gc' });
  const chkSpring = h('input', { type: 'checkbox', checked: st.spring });
  const selPrune = h('select', { 'aria-label': 'gc 的指令' },
    h('option', { value: 'now' }, 'git gc --prune=now（和實跑相同）'),
    h('option', { value: 'default' }, 'git gc（預設：物件再放 2 週）'));
  selPrune.value = st.prune;
  const btnGc = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' }, '執行 git gc');
  const btnBack = h('button', { type: 'button', class: 'ac-btn' }, '回到 gc 之前');
  const btnReset = h('button', { type: 'button', class: 'ac-btn ac-btn--ghost' }, '重來');
  const springId = commits.find((c) => /春季/.test(c.msg))?.id;
  const elLog = h('ol', { class: 'ex-log' });
  const elCommits = h('ul', { class: 'ex-commits' });
  const msg = note({ tone: 'info', text: '' });
  const real = h('p', { class: 'ex-real', 'aria-live': 'polite' });
  el.append(h('div', { class: 'ex' },
    h('div', { class: 'ex-ctl' },
      h('div', { class: 'ex-range' }, h('label', {}, '從實跑那天起，再過幾天才執行 gc', out), range),
      h('div', { class: 'ex-opts' },
        h('label', {}, chkSpring, `gc 前先 git branch spring ${sh(springId)}`),
        h('label', {}, '指令', selPrune))),
    h('div', {}, h('h4', {}, 'HEAD 的 reflog（最新在上）：條長＝距今天數，直線是 30 天與 90 天'), elLog),
    h('div', {}, h('h4', {}, 'commit 的命運（gc 前先猜猜看）'), elCommits),
    h('div', { class: 'ex-actions' }, btnGc, btnBack, btnReset),
    msg, real));

  // ---- 模型 ----
  function reachSet() {
    const tips = [commits.find((c) => c.tip)?.id];
    if (st.spring && springId) tips.push(springId);
    const set = new Set();
    for (let t of tips) while (t && !set.has(t)) { set.add(t); t = byId[t]?.parent; }
    return set;
  }

  function model() {
    const reach = reachSet();
    const rows = entries.map((e, i) => {
      const age = e.age + st.days;
      const unreach = (e.old && !reach.has(e.old)) || !reach.has(e.new);
      const limit = unreach ? 30 : 90;
      return { ...e, i, age, unreach, limit, expired: age > limit };
    });
    const kept = rows.filter((r) => !r.expired);
    const fromLog = new Set(kept.flatMap((r) => [r.old, r.new].filter(Boolean)));
    const fate = commits.map((c) => {
      const age = c.age + st.days;
      const inReach = reach.has(c.id);
      const inLog = fromLog.has(c.id);
      const young = st.prune === 'default' && age < 14;
      const survive = inReach || inLog || young;
      return { ...c, age, inReach, inLog, young, survive };
    });
    return { rows, fate, reach };
  }

  // ---- 畫面 ----
  const pct = (d) => `${Math.min(100, (d / (MAX + 130)) * 100)}%`;

  function render() {
    out.value = st.days ? `再過 ${st.days} 天` : '就在實跑當天';
    out.textContent = out.value;
    const { rows, fate } = model();
    elLog.textContent = '';
    rows.slice().reverse().forEach((r, k) => {
      const gone = ran && r.expired;
      const chip = !ran
        ? h('span', { class: `ex-chip ${r.expired ? 'is-exp' : 'is-keep'}` }, r.expired ? `gc 時會清掉（>${r.limit} 天）` : `保留（${r.limit} 天內）`)
        : h('span', { class: `ex-chip ${r.expired ? 'is-exp' : 'is-keep'}` }, r.expired ? '已清掉' : '還在');
      const bar = h('div', { class: `ex-bar${r.expired ? ' is-exp' : ''}`, 'aria-hidden': 'true' },
        h('i', { style: `width:${pct(r.age)}` }),
        h('b', { class: r.unreach ? 'is-active' : '', style: `left:${pct(30)}` }),
        h('b', { class: r.unreach ? '' : 'is-active', style: `left:${pct(90)}` }));
      elLog.append(h('li', { class: `ex-row${gone ? ' is-gone' : ''}` },
        h('div', { class: 'ex-row-top' },
          h('span', {}, `${sh(r.new)} HEAD@{${k}}: ${r.msg}`),
          h('span', {}, `距今 ${r.age} 天・${r.unreach ? '有走不到的 commit' : '都走得到'}　`, chip)),
        bar));
    });
    elLog.append(h('li', { 'aria-hidden': 'true' }, h('div', { class: 'ex-scale' },
      h('span', { style: `left:${pct(30)}` }, '30 天'), h('span', { style: `left:${pct(90)}` }, '90 天'))));

    elCommits.textContent = '';
    for (const c of fate) {
      const cls = c.inReach ? 'is-reach' : c.inLog ? 'is-reflog' : 'is-none';
      const why = c.inReach ? `從 ${c.tip ? MAIN : st.spring && c.id === springId ? 'spring' : MAIN} 走得到：gc 不會動它`
        : c.inLog ? '分支走不到，只靠還沒過期的 reflog 條目保住'
          : c.young ? `沒有任何東西指向，但物件才 ${c.age} 天（未滿 2 週），這次 gc 先不刪`
            : '沒有任何東西指向了';
      const li = h('li', { class: `ex-c ${cls}${ran && !c.survive ? ' is-deleted' : ''}` },
        h('span', { class: 'ex-c-name' }, `${sh(c.id)} ${c.msg}`),
        h('p', { class: 'ex-c-why' }, ran ? (c.survive ? `留下：${why}` : '已刪除：git cat-file 會回 fatal: Not a valid object name') : why));
      if (!c.inReach) {
        const sel = h('select', { 'aria-label': `猜猜 ${sh(c.id)} ${c.msg} 在 gc 後的命運` },
          h('option', { value: '' }, '我猜 gc 之後…'), h('option', { value: 'keep' }, '還在'), h('option', { value: 'gone' }, '被刪掉'));
        sel.value = st.guess[c.id] || '';
        sel.disabled = ran;
        sel.addEventListener('change', () => { st.guess = { ...st.guess, [c.id]: sel.value }; save(); });
        li.append(sel);
        if (ran && st.guess[c.id]) {
          const right = (st.guess[c.id] === 'keep') === c.survive;
          li.append(h('span', { class: `ex-res ${right ? 'is-ok' : 'is-bad'}` }, right ? '猜對了' : `猜錯了：它${c.survive ? '還在' : '被刪掉了'}`));
        }
      }
      elCommits.append(li);
    }

    btnGc.disabled = ran;
    btnBack.disabled = !ran;
    range.disabled = ran;
    chkSpring.disabled = ran;
    selPrune.disabled = ran;
    renderReal(rows, fate);
  }

  function renderReal(rows, fate) {
    real.className = 'ex-real';
    if (!run) { real.textContent = ''; return; }
    if (st.days !== 0 || st.spring || st.prune !== 'now') {
      real.textContent = '把滑桿拉回 0、取消 spring、選 --prune=now，就是下面真機實跑的條件，可以對照第 6、7 步。';
      return;
    }
    const s6 = ctx.lib.findStep(run, /^git reflog/);
    const after = run.steps.slice(s6 ? s6.n : 0).find((s) => /^git reflog/.test(s.cmd));
    const lines = after ? ctx.lib.outputLines(after.output) : [];
    const realKept = lines.map((l) => /^([0-9a-f]{7}).*?HEAD@\{[^}]*\}: (.*)$/.exec(l)).filter(Boolean).map((m) => `${m[1]} ${m[2]}`);
    const modelKept = rows.filter((r) => !r.expired).reverse().map((r) => `${sh(r.new)} ${r.msg}`);
    const gone = fate.filter((c) => !c.survive).map((c) => sh(c.id));
    const fatal = run.steps.map((s) => ctx.lib.outputLines(s.output).join('\n')).join('\n');
    const goneOk = gone.every((g) => fatal.includes(`Not a valid object name ${g}`));
    const ok = realKept.length > 0 && realKept.join('|') === modelKept.join('|') && goneOk;
    real.classList.toggle('is-ok', ok);
    real.textContent = ok
      ? `這個條件和真機實跑相同：gc 後留下的 reflog（${modelKept.map((x) => x.split(' ')[0]).join('、')}）與被刪的 commit（${gone.join('、') || '無'}）都和第 6、7 步的輸出一致。`
      : '這個條件和真機實跑相同，但模型結果與紀錄不一致，請以實跑輸出為準。';
  }

  function save() { cfgState.set({ ...st }); }

  range.addEventListener('input', () => { st.days = Number(range.value); save(); render(); });
  chkSpring.addEventListener('change', () => { st.spring = chkSpring.checked; save(); render(); });
  selPrune.addEventListener('change', () => { st.prune = selPrune.value; save(); render(); });
  btnGc.addEventListener('click', () => {
    ran = true;
    const { rows, fate } = model();
    const goneE = rows.filter((r) => r.expired).length;
    const goneC = fate.filter((c) => !c.survive);
    const guessed = fate.filter((c) => !c.inReach && st.guess[c.id]);
    const right = guessed.filter((c) => (st.guess[c.id] === 'keep') === c.survive).length;
    msg.say(`<code>${st.prune === 'now' ? 'git gc --prune=now' : 'git gc'}</code>：清掉 ${goneE} 筆 reflog 條目，刪除 ${goneC.length} 個 commit${goneC.length ? `（${goneC.map((c) => `<code>${sh(c.id)}</code> ${esc(c.msg)}`).join('、')}）` : ''}。${guessed.length ? `你猜了 ${guessed.length} 個，對 ${right} 個。` : ''}`, goneC.length ? 'warn' : 'ok');
    render();
    btnBack.focus();
  });
  btnBack.addEventListener('click', () => { ran = false; msg.say('回到 gc 之前。換個天數或選項再試。', 'info'); render(); btnGc.focus(); });
  btnReset.addEventListener('click', () => {
    cfgState.reset();
    st = cfgState.get();
    ran = false;
    range.value = st.days; chkSpring.checked = st.spring; selPrune.value = st.prune;
    msg.say('拖滑桿或改選項，先猜兩個試做 commit 的命運，再按「執行 git gc」。', 'info');
    render();
  });

  msg.say('拖滑桿或改選項，先猜兩個試做 commit 的命運，再按「執行 git gc」。', 'info');
  render();
}
