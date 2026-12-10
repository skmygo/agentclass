// merge 與 rebase 的衝突標記對照：同一組 base／main／drinks，切換「在 drinks 上 merge main」與「在 drinks 上 rebase main」，
// 先預測「<<<<<<< HEAD 那段是不是你的 drinks」與「--ours 會拿到哪一行」，再揭曉真機紀錄 runs/ours-theirs-both.json 的輸出。
// 畫面上的檔案內容、--ours／--theirs 的結果全部取自紀錄；這裡只負責切段、上色與說明。

const RUN = 'ours-theirs-both';
const DRINKS_LINE = '卡布奇諾 90';
const MAIN_LINE = '卡布奇諾（可換燕麥奶） 85';

const MODES = {
  merge: {
    label: '在 drinks 上 git merge main',
    cmd: /^git merge main/,
    end: /^git merge --abort/,
    headIsDrinks: true,
    why: 'merge 是「站在 drinks 上，把 main 合進來」：HEAD 就是 drinks，所以 `<<<<<<< HEAD` 段是你的修改，`>>>>>>> main` 段是被合進來的 main。',
    oursWhy: '`--ours` 永遠是 HEAD 那一側。merge 時 HEAD＝drinks，所以拿到你的「卡布奇諾 90」；`--theirs` 拿到 main 的版本。',
  },
  rebase: {
    label: '在 drinks 上 git rebase main',
    cmd: /^git rebase main/,
    end: /^git rebase --abort/,
    headIsDrinks: false,
    why: 'rebase 先切到 main 的最新 commit，再把 drinks 的 commit 一個個「合併進來」重做。所以 HEAD 是 main 那一側，你的修改在 `>>>>>>>` 段，標記上寫的是正在重做的那個 commit。',
    oursWhy: '`--ours` 還是 HEAD 那一側，但 rebase 時 HEAD 是 main，所以拿到「卡布奇諾（可換燕麥奶） 85」。想保留自己 drinks 的版本，要用 `--theirs`。',
  },
};

const CSS = `
.ot { display: grid; gap: .8rem; }
.ot-q { display: grid; gap: .5rem; padding: .7rem .8rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); }
.ot-q p { margin: 0; line-height: 1.7; }
.ot-q code, .ot-sum code, .ot-why code { font-family: var(--ac-font-mono); font-size: .9em; }
.ot-ans { display: flex; flex-wrap: wrap; gap: .45rem; }
.ot-ans .ac-btn { min-height: 38px; }
.ot-ans .ac-btn[aria-pressed="true"] { outline: 2px solid var(--ac-fg); outline-offset: 1px; }
.ot-ans .ac-btn.is-right { border-color: var(--ac-ok); }
.ot-ans .ac-btn.is-wrong { border-color: var(--ac-danger); }
.ot-why { margin: 0; line-height: 1.7; }
.ot-cols { display: grid; gap: .8rem; grid-template-columns: 1fr; }
@container (min-width: 680px) { .ot-cols { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); } .ot-cols.is-pair { grid-template-columns: 1fr 1fr; } }
.ot-pane { display: grid; gap: .5rem; align-content: start; min-width: 0; }
.ot-pane h4 { margin: 0; font-size: .9rem; }
.ot-file { margin: 0; padding: .45rem 0; overflow-x: auto; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); font-family: var(--ac-font-mono); font-size: .84rem; line-height: 1.6; }
.ot-l { display: flex; flex-wrap: wrap; align-items: baseline; gap: .2rem .6rem; padding: 0 .7rem; white-space: pre; border-left: 4px solid transparent; }
.ot-l.is-mark { color: var(--ac-fg-muted); font-weight: 700; }
.ot-l.side-drinks { background: var(--ac-accent-soft); border-left-color: var(--ac-accent); }
.ot-l.side-main { background: var(--ac-warn-soft); border-left-color: var(--ac-warn); }
.ot-l.side-base { background: var(--ac-surface-2); border-left-color: var(--ac-border-strong); color: var(--ac-fg-muted); }
.ot-tag { font-family: var(--ac-font-sans); font-size: .75rem; font-weight: 700; padding: 0 .4rem; border-radius: 999px; white-space: nowrap; }
.ot-tag.side-drinks { color: var(--ac-accent-fg); background: var(--ac-accent); }
.ot-tag.side-main { color: var(--ac-fg); background: var(--ac-bg); border: 1.5px solid var(--ac-warn); }
.ot-tag.side-base { color: var(--ac-fg-muted); border: 1px solid var(--ac-border-strong); }
.ot-hidden { margin: 0; padding: 1rem; border: 1px dashed var(--ac-border); border-radius: var(--ac-radius-sm); color: var(--ac-fg-muted); text-align: center; }
.ot-sum { margin: 0; display: grid; gap: .35rem; font-size: .88rem; }
.ot-sum > div { display: grid; gap: .1rem; padding: .4rem .6rem; border-radius: var(--ac-radius-sm); background: var(--ac-surface); border-left: 4px solid var(--ac-border-strong); }
.ot-sum > div.side-drinks { border-left-color: var(--ac-accent); }
.ot-sum > div.side-main { border-left-color: var(--ac-warn); }
.ot-sum dt { color: var(--ac-fg-muted); font-size: .8rem; }
.ot-sum dd { margin: 0; overflow-wrap: anywhere; }
.ot-foot { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; justify-content: space-between; font-size: .82rem; color: var(--ac-fg-muted); }
`;

// ---------------- 純邏輯（node 測試也用） ----------------

/** 把含衝突標記的檔案切成行，標上所在區段：ctx（一般行）、mark（標記行）、ours、base、theirs */
export function parseConflict(text) {
  const out = [];
  let sec = 'ctx';
  for (const line of String(text).replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n')) {
    if (line.startsWith('<<<<<<< ')) { out.push({ kind: 'mark', mark: 'start', text: line, sec: 'ours' }); sec = 'ours'; continue; }
    if (line.startsWith('||||||| ') && sec === 'ours') { out.push({ kind: 'mark', mark: 'base', text: line, sec: 'base' }); sec = 'base'; continue; }
    if (line === '=======' && sec !== 'ctx') { out.push({ kind: 'mark', mark: 'mid', text: line, sec: 'theirs' }); sec = 'theirs'; continue; }
    if (line.startsWith('>>>>>>> ') && sec === 'theirs') { out.push({ kind: 'mark', mark: 'end', text: line, sec: 'theirs' }); sec = 'ctx'; continue; }
    out.push({ kind: 'line', text: line, sec });
  }
  return out;
}

/** 一段內容屬於哪個分支：含 drinks 那一行 → drinks；含 main 那一行 → main；base 段 → base */
export function sideOf(lines, sec) {
  if (sec === 'base') return 'base';
  const texts = lines.filter((l) => l.kind === 'line' && l.sec === sec).map((l) => l.text);
  if (texts.includes(DRINKS_LINE)) return 'drinks';
  if (texts.includes(MAIN_LINE)) return 'main';
  return null;
}

/** 從紀錄整理出一個模式需要的資料：衝突指令、cat 的內容、--ours／--theirs 拿到的卡布奇諾那一行 */
export function analyze(run, mode, findStep, outputLines) {
  const m = MODES[mode];
  const start = findStep(run, m.cmd);
  if (!start) return null;
  const end = findStep(run, m.end, { from: start.n });
  const within = (re) => {
    const hit = findStep(run, re, { from: start.n });
    return hit && (!end || hit.n < end.n) ? hit : null;
  };
  const cat = within(/^cat menu\.txt/);
  const ours = within(/checkout --ours/);
  const theirs = within(/checkout --theirs/);
  if (!cat || !ours || !theirs) return null;
  const lines = parseConflict(cat.step.output);
  const pick = (s) => outputLines(s.output).filter((l) => l.startsWith('卡布奇諾')).pop() || '';
  const startMark = lines.find((l) => l.mark === 'start')?.text || '';
  const endMark = lines.find((l) => l.mark === 'end')?.text || '';
  return {
    start, cat, ours, theirs, end, lines, startMark, endMark,
    headSide: sideOf(lines, 'ours'),
    theirsSide: sideOf(lines, 'theirs'),
    oursLine: pick(ours.step),
    theirsLine: pick(theirs.step),
  };
}

const SIDE_LABEL = { drinks: 'drinks：你的修改', main: 'main 那一側', base: '共同祖先（base）' };
const LINE_SIDE = { [DRINKS_LINE]: 'drinks', [MAIN_LINE]: 'main' };

// ---------------- 介面 ----------------

export async function mount(el, ctx) {
  const { h, choiceGroup, note, termFromStep, inlineMd, findStep, outputLines, escapeHtml } = ctx.lib;
  ctx.css(CSS);
  const runs = await ctx.loadRuns([RUN]);
  const run = runs[RUN];
  const data = run && { merge: analyze(run, 'merge', findStep, outputLines), rebase: analyze(run, 'rebase', findStep, outputLines) };
  if (!data || !data.merge || !data.rebase) {
    el.append(note({ tone: 'warn', text: '讀不到實跑紀錄 runs/ours-theirs-both.json，請看下方的文字說明與 ac-run。' }));
    return;
  }

  const blank = () => ({ merge: { head: null, ours: null }, rebase: { head: null, ours: null } });
  const saved = ctx.persist('ot-answers', {
    default: { mode: 'merge', ans: blank() },
    validate: (v) => v && MODES[v.mode] && v.ans?.merge && v.ans?.rebase,
    version: 1,
  });
  let st = saved.get();
  const save = () => saved.set(st);
  const both = () => st.ans.merge.head && st.ans.rebase.head;

  const modeItems = () => [
    { id: 'merge', label: MODES.merge.label },
    { id: 'rebase', label: MODES.rebase.label },
    { id: 'pair', label: '並排比較', disabled: !both(), badge: both() ? null : '兩種都答完' },
  ];
  const pick = choiceGroup(modeItems(), {
    label: '選擇整合方式', value: st.mode === 'pair' && !both() ? 'merge' : st.mode,
    onChange: (id) => { if (!id) return; st.mode = id; save(); render(); },
  });
  const body = h('div', { class: 'ot-body' });
  const live = h('p', { class: 'ac-sr-only', 'aria-live': 'polite' });
  const reset = h('button', {
    type: 'button', class: 'ac-btn ac-btn--sm',
    onclick: () => { st = { mode: 'merge', ans: blank() }; save(); pick.setItems(modeItems()); pick.set('merge'); render(); live.textContent = '已清除作答'; },
  }, '重新作答');
  const foot = h('div', { class: 'ot-foot' }, h('span', {}, `內容取自實跑紀錄（另開的 ot repo，git ${run.env?.tools?.git || ''}）`), reset);
  el.append(h('div', { class: 'ot' }, pick.el, body, foot, live));

  const md = (s) => inlineMd(s);

  function fileView(d, revealed) {
    if (!revealed) return h('p', { class: 'ot-hidden' }, '先回答上面的問題，再看真機的 menu.txt');
    const pre = h('div', { class: 'ot-file', role: 'group', 'aria-label': 'cat menu.txt 的實際輸出（已依分支上色）', tabindex: '0' });
    for (const l of d.lines) {
      const side = l.kind === 'mark'
        ? (l.mark === 'start' ? sideOf(d.lines, 'ours') : l.mark === 'base' ? 'base' : l.mark === 'end' ? sideOf(d.lines, 'theirs') : null)
        : l.sec === 'ctx' ? null : sideOf(d.lines, l.sec);
      const row = h('div', { class: `ot-l${l.kind === 'mark' ? ' is-mark' : ''}${side ? ` side-${side}` : ''}` }, h('span', {}, l.text));
      if (l.kind === 'mark' && l.mark !== 'mid' && side) row.append(h('span', { class: `ot-tag side-${side}` }, l.mark === 'end' ? `↑ ${SIDE_LABEL[side]}` : `↓ ${SIDE_LABEL[side]}`));
      pre.append(row);
    }
    return pre;
  }

  function summary(d) {
    const item = (k, v, side) => h('div', { class: side ? `side-${side}` : '' }, h('dt', {}, k), h('dd', { html: v }));
    const sideTxt = (s) => (s === 'drinks' ? 'drinks（你的修改）' : 'main 那一側');
    return h('dl', { class: 'ot-sum' },
      item(`${d.startMark.split(' ')[0]} HEAD 段`, `${escapeHtml(sideTxt(d.headSide))}`, d.headSide),
      item(`${d.endMark} 段`, `${escapeHtml(sideTxt(d.theirsSide))}`, d.theirsSide),
      item('git checkout --ours 拿到', `<code>${escapeHtml(d.oursLine)}</code>（${LINE_SIDE[d.oursLine] || '?'}）`, LINE_SIDE[d.oursLine]),
      item('git checkout --theirs 拿到', `<code>${escapeHtml(d.theirsLine)}</code>（${LINE_SIDE[d.theirsLine] || '?'}）`, LINE_SIDE[d.theirsLine]),
    );
  }

  function answerRow(options, chosen, correct, onPick, label) {
    const row = h('div', { class: 'ot-ans', role: 'group', 'aria-label': label });
    for (const o of options) {
      const cls = ['ac-btn'];
      if (chosen != null && o.id === correct) cls.push('is-right');
      if (chosen === o.id && o.id !== correct) cls.push('is-wrong');
      row.append(h('button', {
        type: 'button', class: cls.join(' '), 'aria-pressed': String(chosen === o.id), 'data-k': `${label}:${o.id}`,
        onclick: () => {
          onPick(o.id);
          [...body.querySelectorAll('[data-k]')].find((b) => b.dataset.k === `${label}:${o.id}`)?.focus();
        },
      }, o.label));
    }
    return row;
  }

  function renderMode(mode) {
    const m = MODES[mode];
    const d = data[mode];
    const a = st.ans[mode];
    const headRight = m.headIsDrinks ? 'yes' : 'no';
    // 紀錄本身也要支持這個答案（重錄後若不一致，以紀錄為準）
    const recordHead = d.headSide === 'drinks' ? 'yes' : 'no';
    const q1 = h('div', { class: 'ot-q' },
      h('p', { html: md(`你在 drinks 上執行 \`${d.start.step.cmd}\`，menu.txt 衝突了。打開檔案時，**\`<<<<<<< HEAD\` 那一段是你 drinks 的修改嗎？**`) }),
      answerRow([{ id: 'yes', label: '是，HEAD 段是 drinks' }, { id: 'no', label: '不是' }], a.head, recordHead, (id) => {
        a.head = id; save(); pick.setItems(modeItems()); pick.set(st.mode); render();
        live.textContent = id === recordHead ? '答對了' : '答錯了';
      }, 'HEAD 段是不是 drinks'));
    const parts = [termFromStep(d.start.step, { prompt: 'drinks$', ansi: true }), q1];
    if (a.head) {
      const ok = a.head === recordHead;
      const fb = note({ tone: ok ? 'ok' : 'bad' });
      fb.say(`<strong>${ok ? '答對了' : '不對'}</strong>：${md(m.why)}${headRight !== recordHead ? '（注意：這份紀錄的結果和說明不一致，請以紀錄為準）' : ''}`);
      q1.append(fb);
    }
    const left = h('div', { class: 'ot-pane' }, h('h4', {}, '$ cat menu.txt'), fileView(d, !!a.head));
    const right = h('div', { class: 'ot-pane' });
    if (a.head) {
      const q2 = h('div', { class: 'ot-q' },
        h('p', { html: md('接著執行 `git checkout --ours menu.txt`，卡布奇諾那一行會變成哪一個？') }),
        answerRow([{ id: DRINKS_LINE, label: DRINKS_LINE }, { id: MAIN_LINE, label: MAIN_LINE }], a.ours, d.oursLine, (id) => {
          a.ours = id; save(); render();
          live.textContent = id === d.oursLine ? '答對了' : '答錯了';
        }, '--ours 會拿到哪一行'));
      right.append(q2);
      if (a.ours) {
        const ok = a.ours === d.oursLine;
        const fb = note({ tone: ok ? 'ok' : 'bad' });
        fb.say(`<strong>${ok ? '答對了' : '不對'}</strong>：${md(m.oursWhy)}`);
        q2.append(fb);
        right.append(
          termFromStep(d.ours.step, { prompt: 'drinks$', ansi: true }),
          termFromStep(d.theirs.step, { prompt: 'drinks$', ansi: true }),
          summary(d),
        );
      }
    }
    return [...parts, h('div', { class: 'ot-cols' }, left, right)];
  }

  function renderPair() {
    const pane = (mode) => {
      const d = data[mode];
      return h('div', { class: 'ot-pane' }, h('h4', {}, MODES[mode].label), fileView(d, true), summary(d));
    };
    return [
      h('p', { class: 'ot-why', html: md('同一組 base／main／drinks，兩種整合方式的標記**內容對調**：HEAD 段永遠是「目前站的地方」。merge 站在 drinks，rebase 站在 main（再把 drinks 的 commit 重做上去）。`--ours`＝HEAD 段、`--theirs`＝另一段，跟著一起對調。') }),
      h('div', { class: 'ot-cols is-pair' }, pane('merge'), pane('rebase')),
    ];
  }

  function render() {
    body.replaceChildren(...(st.mode === 'pair' && both() ? renderPair() : renderMode(st.mode === 'pair' ? 'merge' : st.mode)));
  }
  render();
}

export const _logic = { parseConflict, sideOf, analyze, MODES, DRINKS_LINE, MAIN_LINE };
