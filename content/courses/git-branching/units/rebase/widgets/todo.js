// git rebase -i 的待辦清單：每行可改 pick／reword／squash／fixup／drop、上移下移，按「執行」看 loyalty 變成什麼樣。
// 和 runs/rebase-i.json 錄過的清單完全相同時，顯示真機的雜湊值與輸出；其他組合只推算結構，
// 雜湊值只寫「新的雜湊值」——唯一例外是「沒被動到的開頭幾個 pick」：Git 直接沿用原本的 commit（紀錄第 2、8 步可見）。

const RUN = 'rebase-i';
const ACTS = ['pick', 'reword', 'squash', 'fixup', 'drop'];
const ACT_HELP = {
  pick: '照原樣重做',
  reword: '重做，但停下來讓你改訊息',
  squash: '併進上一個 commit，兩段訊息都留下（會開編輯器）',
  fixup: '併進上一個 commit，丟掉自己的訊息',
  drop: '不要這個 commit',
};

/** loyalty 分支原本的三個 commit（runs/rebase-i.json 第 1 步），由舊到新 */
export const ORIG = [
  { id: '8f3e364', msg: '新增集點卡說明', parent: 'main', what: '建立 loyalty.txt（第 1 行把「一點」打成「一点」）' },
  { id: 'fb42cee', msg: '集點卡兌換規則', parent: '8f3e364', what: 'loyalty.txt 加第 3 行「滿十點送一杯」' },
  { id: '643c810', msg: '修正錯字', parent: 'fb42cee', what: 'loyalty.txt 第 1 行「一点」改成「一點」' },
];
const BY_ID = Object.fromEntries(ORIG.map((c) => [c.id, c]));
/** 檔案層面的依賴：後兩個都在改 8f3e364 建立的 loyalty.txt；它們改的行不相鄰，彼此順序可以對調（紀錄第 7 步） */
const NEEDS = { fb42cee: ['8f3e364'], '643c810': ['8f3e364'] };

/** 錄過的清單（key 見 todoKey）→ 紀錄裡的步驟（用指令找，不寫死步驟編號） */
const RECORDED = [
  { key: 'pick 8f3e364|pick fb42cee|pick 643c810', label: '原樣（全部 pick）', run: /grep -v/, log: /grep -v/ },
  { key: 'pick 8f3e364|fixup 643c810|pick fb42cee', label: '錯字 fixup 進第 1 個', run: /cp \/work\/todo\/fixup\.txt/, log: /^git log --oneline main\.\. && git show/ },
  { key: 'pick 8f3e364|pick 643c810|pick fb42cee', label: '調換順序', run: /cp \/work\/todo\/reorder\.txt/, log: /^git log --oneline main\.\.$/ },
  { key: 'pick 8f3e364|squash fb42cee|pick 643c810', label: 'squash 前兩個', run: /cp \/work\/todo\/squash\.txt/, log: /^git log --oneline main\.\. && git log -1/ },
  { key: 'squash 8f3e364|pick fb42cee|pick 643c810', label: '第一行就 squash', run: /cp \/work\/todo\/first-squash\.txt/, log: /^git rebase --abort/ },
  { key: 'fixup 8f3e364|pick fb42cee|pick 643c810', label: '第一行就 fixup', run: /cp \/work\/todo\/first-fixup\.txt/, log: /^git rebase --abort/ },
];

// ---------------- 純邏輯（node 測試也用） ----------------

export const defaultTodo = () => ORIG.map((c) => ({ act: 'pick', id: c.id }));
export const todoKey = (todo) => todo.map((t) => `${t.act} ${t.id}`).join('|');

/**
 * 推算 git rebase -i main 的結果。回傳：
 *   {error: 'squash'|'fixup'}                 第一個不是 drop 的行就是 squash／fixup（Git 拒絕開始）
 *   {commits, conflict, dropped}               commits 由舊到新：{msg, body[], from[], acts[], hash（沿用原雜湊）| null（新的）}
 *     conflict：{line, id, missing[]} 重做到這一行時檔案還不存在 → 會停在衝突（commits 是停下前已完成的部分）
 */
export function simulate(todo) {
  const first = todo.find((t) => t.act !== 'drop');
  if (first && (first.act === 'squash' || first.act === 'fixup')) return { error: first.act };
  let head = 'main';
  const applied = new Set();
  const commits = [];
  for (let i = 0; i < todo.length; i++) {
    const t = todo[i];
    if (t.act === 'drop') continue;
    const c = BY_ID[t.id];
    const missing = (NEEDS[t.id] || []).filter((d) => !applied.has(d));
    if (missing.length) return { commits, conflict: { line: i, id: t.id, act: t.act, missing }, dropped: dropped(todo) };
    applied.add(t.id);
    if (t.act === 'pick' || t.act === 'reword') {
      // pick 的 parent 剛好就是目前的 HEAD → Git 直接沿用（fast-forward），雜湊值不變
      const ff = t.act === 'pick' && c.parent === head;
      commits.push({ msg: c.msg, body: [], from: [t.id], acts: [t.act], hash: ff ? t.id : null });
      head = ff ? t.id : `new:${commits.length}`;
    } else {
      const prev = commits[commits.length - 1];
      prev.from.push(t.id);
      prev.acts.push(t.act);
      if (t.act === 'squash') prev.body.push(c.msg);
      prev.hash = null;
      head = `new:${commits.length}:${prev.from.length}`;
    }
  }
  return { commits, conflict: null, dropped: dropped(todo) };
}

function dropped(todo) { return todo.filter((t) => t.act === 'drop').map((t) => t.id); }

/** 從 git log --oneline 的輸出拿雜湊值與訊息（由新到舊） */
export function parseOneline(lines) {
  const out = [];
  for (const l of lines) {
    const m = /^([0-9a-f]{7,40}) (?:\([^)]*\) )?(.+)$/.exec(l);
    if (m) out.push({ hash: m[1], msg: m[2] });
  }
  return out;
}

/** 錄過的組合：把紀錄裡 log 的雜湊值套到推算結果上（訊息要一一對得上，否則不用） */
export function attachRecorded(result, logLines) {
  if (!result.commits) return null;
  const log = parseOneline(logLines).reverse();
  if (log.length !== result.commits.length) return null;
  if (log.some((x, i) => x.msg !== result.commits[i].msg)) return null;
  return result.commits.map((c, i) => ({ ...c, real: log[i].hash }));
}

// ---------------- 介面 ----------------

const CSS = `
.td { display: grid; gap: .75rem; }
.td-presets p { margin: 0 0 .35rem; font-size: .82rem; color: var(--ac-fg-muted); }
.td-list { margin: 0; padding: 0; list-style: none; display: grid; gap: .35rem; font-family: var(--ac-font-mono); }
.td-row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: .5rem; align-items: center; padding: .3rem .4rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.td-row.is-drop .td-msg { text-decoration: line-through; color: var(--ac-fg-subtle); }
.td-row.is-meld { margin-left: 1.2rem; border-style: dashed; }
.td-row.is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.td-row select { min-height: 36px; min-width: 6.2rem; font: inherit; font-size: .88rem; color: var(--ac-fg); background: var(--ac-surface); border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); padding: 0 .3rem; }
.td-msg { display: flex; flex-wrap: wrap; gap: 0 .5rem; font-size: .86rem; min-width: 0; overflow-wrap: anywhere; }
.td-msg .td-h { color: var(--ac-fg-muted); }
.td-move { display: flex; gap: .25rem; }
.td-move .ac-btn { min-width: 36px; min-height: 36px; padding: 0; justify-content: center; }
.td-help code { font-size: 1em; }
.td-help { margin: 0; font-size: .8rem; color: var(--ac-fg-muted); line-height: 1.6; font-family: var(--ac-font-sans); }
.td-acts { display: flex; flex-wrap: wrap; gap: .5rem; }
.td-out { display: grid; gap: .6rem; }
.td-cols { display: grid; gap: .7rem; grid-template-columns: minmax(0, 1fr); }
@container (min-width: 640px) { .td-cols { grid-template-columns: 1fr 1fr; } }
.td-box { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .5rem .65rem; min-width: 0; }
.td-box h4 { margin: 0 0 .4rem; font-size: .85rem; display: flex; gap: .5rem; flex-wrap: wrap; align-items: center; }
.td-box ol { margin: 0; padding: 0; list-style: none; display: grid; gap: .35rem; }
.td-box li { display: grid; gap: .1rem; font-size: .86rem; }
.td-box li .td-line { display: flex; flex-wrap: wrap; gap: .1rem .5rem; align-items: baseline; font-family: var(--ac-font-mono); overflow-wrap: anywhere; }
.td-box li .td-note { font-size: .78rem; color: var(--ac-fg-muted); }
.td-hash { font-family: var(--ac-font-mono); color: var(--ac-ansi-3, var(--ac-warn)); font-weight: 700; }
.td-newhash { font-family: var(--ac-font-sans); font-size: .76rem; font-weight: 700; padding: 0 .4rem; border-radius: 999px; border: 1.5px solid var(--ac-accent); color: var(--ac-accent); white-space: nowrap; }
.td-same { font-family: var(--ac-font-sans); font-size: .76rem; padding: 0 .4rem; border-radius: 999px; border: 1px solid var(--ac-border-strong); color: var(--ac-fg-muted); white-space: nowrap; }
.td-box li.is-ghost { opacity: .6; }
.td-box li.is-ghost .td-line { text-decoration: line-through dotted; }
.td-real { font-family: var(--ac-font-sans); font-size: .74rem; font-weight: 700; padding: .05rem .45rem; border-radius: 999px; background: var(--ac-ok-soft); color: var(--ac-fg); border: 1px solid var(--ac-ok); }
.td-stale { font-size: .82rem; color: var(--ac-fg-muted); margin: 0; }
`;

export async function mount(el, ctx) {
  const { h, choiceGroup, note, termFromStep, inlineMd, findStep, outputLines } = ctx.lib;
  ctx.css(CSS);
  const runs = await ctx.loadRuns([RUN]);
  const run = runs[RUN];

  const valid = (v) => Array.isArray(v) && v.length === ORIG.length && v.every((t) => ACTS.includes(t?.act) && BY_ID[t?.id])
    && new Set(v.map((t) => t.id)).size === ORIG.length;
  const saved = ctx.persist('td-todo', { default: defaultTodo(), validate: valid, version: 1 });
  let todo = saved.get().map((t) => ({ ...t }));
  let ranKey = null;

  const presets = choiceGroup(RECORDED.map((r) => ({ id: r.key, label: r.label })), {
    label: '載入錄過的清單', value: null,
    onChange: (key) => { if (!key) return; todo = key.split('|').map((s) => { const [act, id] = s.split(' '); return { act, id }; }); commit(); execute(); },
  });
  const list = h('ol', { class: 'td-list', 'aria-label': 'git rebase -i main 的待辦清單（由上往下執行）' });
  const help = h('p', { class: 'td-help', html: ACTS.map((a) => `<code>${a}</code>：${ACT_HELP[a]}`).join('　') });
  const runBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => execute() }, '執行 git rebase -i');
  const resetBtn = h('button', { type: 'button', class: 'ac-btn', onclick: () => { todo = defaultTodo(); presets.set(null); commit(); out.replaceChildren(); msg.say('清單回到原樣（三個 pick）。', 'info'); } }, '重設清單');
  const msg = note({ tone: 'info', text: '改動清單後按「執行」。也可以先載入一份錄過的清單。' });
  const out = h('div', { class: 'td-out' });
  el.append(h('div', { class: 'td' },
    h('div', { class: 'td-presets' }, h('p', {}, '真機錄過的清單（選了直接執行）：'), presets.el),
    list, help, h('div', { class: 'td-acts' }, runBtn, resetBtn), msg, out));

  function commit() {
    saved.set(todo.map((t) => ({ ...t })));
    const k = todoKey(todo);
    presets.set(RECORDED.some((r) => r.key === k) ? k : null);
    renderList();
    if (ranKey && ranKey !== k) {
      out.querySelector('.td-dirty')?.remove();
      out.prepend(h('p', { class: 'td-stale td-dirty' }, '清單改過了，下面是上一次的結果；按「執行」更新。'));
    }
  }

  function move(i, d, focusSel) {
    const j = i + d;
    if (j < 0 || j >= todo.length) return;
    [todo[i], todo[j]] = [todo[j], todo[i]];
    commit();
    // 焦點跟著被移動的那一行
    const btn = list.children[j]?.querySelector(focusSel);
    (btn && !btn.disabled ? btn : list.children[j]?.querySelector('select'))?.focus();
  }

  function renderList() {
    const firstReal = todo.findIndex((t) => t.act !== 'drop');
    list.replaceChildren(...todo.map((t, i) => {
      const c = BY_ID[t.id];
      const sel = h('select', { 'aria-label': `第 ${i + 1} 行「${c.msg}」的動作` },
        ACTS.map((a) => h('option', { value: a, selected: a === t.act }, a)));
      sel.addEventListener('change', () => { todo[i].act = sel.value; commit(); list.children[i]?.querySelector('select')?.focus(); });
      const bad = i === firstReal && (t.act === 'squash' || t.act === 'fixup');
      const cls = ['td-row', t.act === 'drop' ? 'is-drop' : '', (t.act === 'squash' || t.act === 'fixup') && !bad ? 'is-meld' : '', bad ? 'is-bad' : ''].filter(Boolean).join(' ');
      return h('li', { class: cls },
        sel,
        h('span', { class: 'td-msg', title: c.what }, h('span', { class: 'td-h' }, c.id), h('span', {}, c.msg)),
        h('span', { class: 'td-move' },
          h('button', { type: 'button', class: 'ac-btn ac-btn--sm td-up', disabled: i === 0, 'aria-label': `「${c.msg}」上移`, onclick: () => move(i, -1, '.td-up') }, '↑'),
          h('button', { type: 'button', class: 'ac-btn ac-btn--sm td-down', disabled: i === todo.length - 1, 'aria-label': `「${c.msg}」下移`, onclick: () => move(i, 1, '.td-down') }, '↓')));
    }));
  }

  const md = (s) => inlineMd(s);

  function execute() {
    const key = todoKey(todo);
    ranKey = key;
    const rec = RECORDED.find((r) => r.key === key);
    const res = simulate(todo);
    const runHit = rec && run ? findStep(run, rec.run) : null;
    const logHit = rec && run && runHit ? findStep(run, rec.log, { from: runHit.n }) : null;
    out.replaceChildren();

    if (res.error) {
      msg.say(md(`**Git 拒絕開始**：第一個要執行的動作是 \`${res.error}\`，可是它要「併進上一個 commit」，前面沒有 commit 可併。把它改成 \`pick\`（或移到別的 commit 後面）。`), 'bad');
      const shows = [];
      if (runHit) shows.push(termFromStep(runHit.step, { prompt: '$', ansi: true }));
      if (logHit) shows.push(termFromStep(logHit.step, { prompt: '$', ansi: true }));
      if (shows.length) out.append(h('p', { class: 'td-stale' }, h('span', { class: 'td-real' }, '真機實跑'), rec ? ' 同一份清單在真機上的輸出：' : ''), ...shows);
      else if (run) {
        // 例如 drop 之後才 squash：錯誤訊息與錄過的「第一行就 squash／fixup」同一句，只差動作名稱
        const same = RECORDED.find((r) => r.key.startsWith(`${res.error} `));
        const hit = same && findStep(run, same.run);
        if (hit) out.append(h('p', { class: 'td-stale' }, `這份清單沒有錄過；下面是錄過的「${same.label}」，Git 的錯誤訊息相同：`), termFromStep(hit.step, { prompt: '$', ansi: true }));
      }
      return;
    }

    const real = rec && logHit ? attachRecorded(res, outputLines(logHit.step.output)) : null;
    const commits = real || res.commits.map((c) => ({ ...c, real: null }));
    const keptIds = new Set(commits.filter((c) => c.hash).map((c) => c.hash));

    const after = h('div', { class: 'td-box' }, h('h4', {}, '執行後：git log --oneline main..', real ? h('span', { class: 'td-real' }, '真機實跑') : null));
    const ol = h('ol');
    if (!commits.length) ol.append(h('li', {}, h('span', { class: 'td-note' }, res.conflict ? '（停在第一個要重做的 commit，還沒有完成任何 commit）' : '（沒有 commit：loyalty 和 main 指向同一個 commit）')));
    for (const c of [...commits].reverse()) {
      const hashEl = c.hash
        ? [h('span', { class: 'td-hash' }, c.hash), h('span', { class: 'td-same' }, '沿用原本的 commit')]
        : c.real ? [h('span', { class: 'td-hash' }, c.real), h('span', { class: 'td-newhash' }, '新雜湊')]
          : [h('span', { class: 'td-newhash' }, '新的雜湊值')];
      const notes = [];
      if (c.acts[0] === 'reword') notes.push('訊息由你在編輯器裡改（這裡顯示原訊息）');
      const melded = c.from.slice(1).map((id, k) => `${c.acts[k + 1]} ${id}`);
      if (melded.length) notes.push(`併入：${melded.join('、')}`);
      if (c.body.length) notes.push(`預設訊息把 ${c.body.length + 1} 段接在一起，第二段起：「${c.body.join('」「')}」`);
      if (!c.hash && c.acts[0] === 'pick' && c.from.length === 1) notes.push(`${c.from[0]} 的修改重做在新的 parent 上`);
      ol.append(h('li', {}, h('span', { class: 'td-line' }, ...hashEl, h('span', {}, c.msg)), notes.length ? h('span', { class: 'td-note' }, notes.join('；')) : null));
    }
    after.append(ol);

    const before = h('div', { class: 'td-box' }, h('h4', {}, '原本的 commit'));
    const ob = h('ol');
    for (const c of [...ORIG].reverse()) {
      const still = keptIds.has(c.id);
      const fate = still ? '還在 loyalty 上（沒被重做）'
        : res.dropped.includes(c.id) ? '被 drop，沒有分支指向了'
          : res.conflict && res.conflict.id === c.id ? '停在這一個（衝突）'
            : res.conflict && !commits.some((x) => x.from.includes(c.id)) ? '還沒輪到'
            : '被重做成新 commit，舊的沒有分支指向了';
      ob.append(h('li', { class: still ? '' : 'is-ghost' }, h('span', { class: 'td-line' }, h('span', { class: 'td-hash' }, c.id), h('span', {}, c.msg)), h('span', { class: 'td-note' }, fate)));
    }
    before.append(ob);
    out.append(h('div', { class: 'td-cols' }, after, before));

    const nNew = commits.filter((c) => !c.hash).length;
    if (res.conflict) {
      const t = res.conflict;
      msg.say(md(`**會停在衝突**：重做第 ${t.line + 1} 行 \`${t.act} ${t.id}\` 時，它要改的 loyalty.txt 是 \`${t.missing.join('、')}\`（新增集點卡說明）建立的，這時還不存在——你把它 drop 了或排到後面，所以是 modify/delete 衝突。Git 會停下來，等你解完 \`git rebase --continue\`，或 \`git rebase --abort\` 放棄。「執行後」那一欄是停下前已完成的部分。`), 'warn');
    } else if (!nNew) {
      msg.say(md('什麼都沒變：每一行都是 `pick`、順序也沒動，Git 直接沿用原本的 commit，雜湊值一個都沒變。'), 'ok');
    } else {
      const kept = commits.length - nNew;
      msg.say(md(`loyalty 變成 ${commits.length} 個 commit：${kept ? `開頭 ${kept} 個沒被動到，沿用原本的雜湊值；` : ''}從第一個被改動的地方開始，後面 ${nNew} 個都是**新的 commit**。${real ? '雜湊值取自真機紀錄。' : '這份清單沒有錄過，新雜湊值無法事先知道，只顯示結構。'}`), 'ok');
    }
    if (real && runHit) {
      out.append(termFromStep(runHit.step, { prompt: '$', ansi: true }));
      if (logHit && logHit.n !== runHit.n) out.append(termFromStep(logHit.step, { prompt: '$', ansi: true }));
    }
  }

  renderList();
  const k0 = todoKey(todo);
  if (RECORDED.some((r) => r.key === k0)) presets.set(k0);
}

export const _logic = { ORIG, RECORDED, simulate, todoKey, defaultTodo, parseOneline, attachRecorded };
