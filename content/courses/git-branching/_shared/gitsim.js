// Git commit 圖模擬器（本課共用，只有這一份；各單元的 widgets/gitsim.js 只是一行轉出：
//   export { mount, engine, _test } from '../../_shared/gitsim.js';）
// 只模擬「commit 圖與指標」：commit、分支、HEAD、reflog；不模擬檔案內容，所以合併不會有衝突。
// 設定放在 <ac-widget> 內嵌的 JSON（ctx.data）：
//   init     初始化時默默執行的指令（字串陣列）
//   guide    導覽步驟 [{cmd, note}]：讀者按「下一步」依序執行
//   chips    快捷按鈕要出現哪些：commit branch switch switch-c merge merge-no-ff merge-ff-only rebase reset-soft reset-hard revert cherry-pick delete
//   panels   側欄：refs（.git/HEAD 與 refs/heads）、reflog（可點「回到這裡」）
//   hashes   commit 訊息 → 雜湊值（讓模擬的雜湊和實跑紀錄一致；同訊息出現多次給陣列）
//   ghosts   是否預設顯示「沒有分支指向」的 commit（預設 true）
//   split    [設定A, 設定B]：並排兩個獨立的模擬器（各自可有 title）
//   title、intro、done、guide[].note 都支援行內 Markdown（`code`、**粗體**），用 ctx.lib.inlineMd 渲染

const CSS = `
.gs { display: grid; gap: .7rem; font-size: .92rem; }
.gs-split { display: grid; gap: 1rem; grid-template-columns: 1fr; }
@container (min-width: 760px) { .gs-split { grid-template-columns: 1fr 1fr; } }
.gs-split > .gs { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .7rem; min-width: 0; }
.gs-title { margin: 0; font-weight: 700; font-size: .95rem; }
.gs-graph { position: relative; overflow-x: auto; overflow-y: hidden; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.gs-graph svg { display: block; }
.gs-empty { padding: 1.2rem; color: var(--ac-fg-muted); }
.gs-edge { fill: none; stroke: var(--lc); stroke-width: 2.4; }
.gs-edge.is-ghost { stroke: var(--ac-fg-subtle); stroke-dasharray: 4 4; stroke-width: 1.6; }
.gs-node circle.gs-dot { fill: var(--lc); stroke: var(--ac-bg); stroke-width: 2.5; }
.gs-node.is-merge circle.gs-dot { stroke: var(--lc); stroke-width: 2; fill: var(--ac-bg); }
.gs-node.is-merge circle.gs-core { fill: var(--lc); }
.gs-node.is-ghost circle.gs-dot { fill: var(--ac-bg); stroke: var(--ac-fg-subtle); stroke-dasharray: 3 3; stroke-width: 1.6; }
.gs-node.is-ghost circle.gs-core { fill: var(--ac-fg-subtle); }
.gs-node text { font-size: 12px; fill: var(--ac-fg); }
.gs-node text.gs-hash { font-family: var(--ac-font-mono); fill: var(--ac-fg-muted); }
.gs-node.is-ghost text { fill: var(--ac-fg-subtle); }
.gs-node { outline: none; }
.gs-node[role="button"] { cursor: pointer; }
.gs-node .gs-ring { fill: none; stroke: transparent; stroke-width: 2.5; }
.gs-node.is-sel .gs-ring { stroke: var(--ac-fg); }
.gs-node:focus-visible .gs-ring { stroke: var(--ac-accent); stroke-width: 3; }
.gs-node.is-base .gs-ring { stroke: var(--ac-warn); stroke-dasharray: 4 3; }
.gs-node.is-new circle.gs-dot { animation: gs-pop .45s var(--ac-ease, ease-out); transform-box: fill-box; transform-origin: center; }
@keyframes gs-pop { from { transform: scale(.2); } to { transform: scale(1); } }
.gs-pill rect { fill: var(--ac-surface); stroke: var(--ac-border-strong); }
.gs-pill text { font-size: 12px; font-family: var(--ac-font-mono); fill: var(--ac-fg); }
.gs-pill.is-head rect { fill: var(--ac-accent); stroke: var(--ac-accent); }
.gs-pill.is-head text { fill: var(--ac-accent-fg); font-weight: 700; }
.gs-pill.is-detached rect { fill: var(--ac-warn-soft); stroke: var(--ac-warn); }
.gs-pill.is-moved rect { stroke: var(--ac-mark); stroke-width: 2.5; }
.gs-tag { font-size: 11.5px; fill: var(--ac-warn); font-weight: 700; }
.gs-info { margin: 0; padding: .6rem .8rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.7; min-height: 2.6em; }
.gs-info.is-err { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gs-info code, .gs-guide code, .gs-detail code { font-family: var(--ac-font-mono); font-size: .9em; }
.gs-guide { display: grid; gap: .45rem; padding: .6rem .8rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); }
.gs-guide-head { display: flex; flex-wrap: wrap; gap: .4rem .8rem; align-items: center; justify-content: space-between; }
.gs-guide-count { font-size: .8rem; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.gs-guide p { margin: 0; line-height: 1.7; }
.gs-guide .ac-btn { justify-self: start; max-width: 100%; white-space: normal; text-align: left; font-family: var(--ac-font-mono); font-size: .85rem; }
.gs-chips { display: flex; flex-wrap: wrap; gap: .4rem; }
.gs-chips .ac-btn { font-family: var(--ac-font-mono); font-size: .82rem; padding-inline: .6rem; }
.gs-chips-label { width: 100%; font-size: .8rem; color: var(--ac-fg-muted); }
.gs-cli { display: flex; gap: .4rem; align-items: stretch; }
.gs-cli label { display: flex; align-items: center; flex: 1; min-width: 0; gap: .35rem; padding: 0 .55rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.gs-cli label:focus-within { box-shadow: var(--ac-focus-ring); }
.gs-cli span { font-family: var(--ac-font-mono); color: var(--ac-fg-muted); }
.gs-cli input { flex: 1; min-width: 0; min-height: 36px; border: 0; background: transparent; color: var(--ac-fg); font: inherit; font-family: var(--ac-font-mono); font-size: .88rem; outline: none; }
.gs-cols { display: grid; gap: .7rem; grid-template-columns: 1fr; }
@container (min-width: 640px) { .gs-cols.has-panel { grid-template-columns: 3fr 2fr; } }
.gs-split .gs-cols.has-panel { grid-template-columns: 1fr; }
.gs-console { margin: 0; padding: .55rem .7rem; max-height: 13rem; overflow: auto; background: var(--ac-term-bg); color: var(--ac-term-fg); border-radius: var(--ac-radius-sm); font-family: var(--ac-font-mono); font-size: .8rem; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.gs-console .gs-c-cmd { color: var(--ac-term-prompt); }
.gs-console .gs-c-err { color: var(--ac-ansi-9, #f87171); }
.gs-console .gs-c-muted { color: var(--ac-term-muted); }
.gs-panel { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .55rem .7rem; font-size: .82rem; min-width: 0; }
.gs-panel h4 { margin: 0 0 .35rem; font-size: .82rem; color: var(--ac-fg-muted); font-weight: 700; }
.gs-panel dl { margin: 0; display: grid; gap: .25rem; }
.gs-panel dt { font-family: var(--ac-font-mono); color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.gs-panel dd { margin: 0 0 .3rem; font-family: var(--ac-font-mono); overflow-wrap: anywhere; }
.gs-panel ol { margin: 0; padding: 0; list-style: none; display: grid; gap: .3rem; max-height: 15rem; overflow: auto; }
.gs-panel li { display: flex; gap: .4rem; align-items: center; justify-content: space-between; font-family: var(--ac-font-mono); }
.gs-panel li span { overflow-wrap: anywhere; }
.gs-panel li .ac-btn { flex: none; font-family: var(--ac-font-sans); font-size: .75rem; min-height: 2rem; padding: .1rem .5rem; }
.gs-tools { display: flex; flex-wrap: wrap; gap: .4rem .9rem; align-items: center; font-size: .82rem; color: var(--ac-fg-muted); }
.gs-tools label { display: inline-flex; gap: .35rem; align-items: center; min-height: 36px; cursor: pointer; }
.gs-tools input { width: 1.05rem; height: 1.05rem; accent-color: var(--ac-accent); }
.gs-detail { margin: 0; font-size: .85rem; color: var(--ac-fg-muted); line-height: 1.6; }
.gs-detail strong { color: var(--ac-fg); }
`;

const SVG_NS = 'http://www.w3.org/2000/svg';
const MAX_COMMITS = 60;

// ---------------- 小工具 ----------------

function fnv1a(str, h = 0x811c9dc5) {
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function fakeHash(seed) {
  let out = '';
  let h = fnv1a(seed);
  for (let k = 0; k < 5; k++) {
    h = fnv1a(`${seed}#${k}#${h}`, h);
    out += h.toString(16).padStart(8, '0');
  }
  return out;
}

const short = (id) => (id ? id.slice(0, 7) : '');

function tokenize(line) {
  const out = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(line))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

/** 顯示寬度：中日韓字 1、其他 0.58 */
function textWidth(s) {
  let w = 0;
  for (const ch of s) w += /[⺀-￯]/.test(ch) ? 1 : 0.58;
  return w;
}

function clip(s, max) {
  if (textWidth(s) <= max) return s;
  let out = '';
  for (const ch of s) {
    if (textWidth(out + ch) > max - 0.6) break;
    out += ch;
  }
  return out + '…';
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const code = (s) => `<code>${esc(s)}</code>`;

// ---------------- 模型 ----------------

function emptyState(hashes) {
  return {
    commits: {}, order: [], branches: {}, head: { branch: 'main' },
    reflog: [], blog: {}, orig: null, lanes: {}, nextLane: 0, auto: 0,
    hashes: hashes || {}, hashUse: {},
  };
}

const headId = (S) => (S.head.branch != null ? S.branches[S.head.branch] : S.head.detached);
const headLabel = (S) => (S.head.branch != null ? S.head.branch : short(S.head.detached));
/** reflog 的「從哪裡切走」：detached 時 Git 寫完整雜湊 */
const fromLabel = (S) => (S.head.branch != null ? S.head.branch : S.head.detached);

function laneOf(S, key) {
  if (!(key in S.lanes)) S.lanes[key] = S.nextLane++;
  return S.lanes[key];
}

function newCommit(S, parents, msg, extra = {}) {
  const used = S.hashUse[msg] || 0;
  const preset = S.hashes[msg];
  let id = Array.isArray(preset) ? preset[used] : used === 0 ? preset : null;
  S.hashUse[msg] = used + 1;
  if (!id || S.commits[id]) {
    let salt = 0;
    do id = fakeHash(`${S.order.length}|${msg}|${parents.join(',')}|${salt++}`);
    while (S.commits[id] || Object.keys(S.commits).some((k) => k.slice(0, 7) === id.slice(0, 7)));
  }
  const key = S.head.branch != null ? S.head.branch : '(detached)';
  S.commits[id] = { id, parents, msg, name: extra.name || msg, lane: extra.lane ?? laneOf(S, key), seq: S.order.length, src: extra.src || null };
  S.order.push(id);
  return id;
}

function moveHead(S, id, logMsg) {
  if (S.head.branch != null) {
    S.branches[S.head.branch] = id;
    (S.blog[S.head.branch] ||= []).push({ id, msg: logMsg });
  } else {
    S.head.detached = id;
  }
  S.reflog.push({ id, msg: logMsg });
}

function ancestors(S, id) {
  const seen = new Set();
  const stack = id ? [id] : [];
  while (stack.length) {
    const c = stack.pop();
    if (seen.has(c)) continue;
    seen.add(c);
    for (const p of S.commits[c]?.parents || []) stack.push(p);
  }
  return seen;
}

const isAncestor = (S, a, b) => ancestors(S, b).has(a);

function mergeBase(S, a, b) {
  const A = ancestors(S, a);
  const common = [...ancestors(S, b)].filter((x) => A.has(x));
  const best = common.filter((c) => !common.some((d) => d !== c && isAncestor(S, c, d)));
  best.sort((x, y) => S.commits[y].seq - S.commits[x].seq);
  return best[0] || null;
}

function reachable(S) {
  const set = new Set();
  const tips = [...Object.values(S.branches), headId(S)].filter(Boolean);
  for (const t of tips) for (const c of ancestors(S, t)) set.add(c);
  return set;
}

/** 解析 revision：HEAD、ORIG_HEAD、分支、雜湊前綴、X~n、X^、X^2、HEAD@{n}、分支@{n} */
function resolve(S, rev) {
  if (!rev) return null;
  const m = /^(.+?)((?:[~^]\d*)*)$/.exec(rev);
  if (!m) return null;
  let base = m[1];
  let id = null;
  const at = /^(.+)@\{(\d+)\}$/.exec(base);
  if (base === 'HEAD' || base === '@') id = headId(S);
  else if (base === 'ORIG_HEAD') id = S.orig;
  else if (at) {
    const log = at[1] === 'HEAD' ? S.reflog : S.blog[at[1]];
    const n = Number(at[2]);
    if (log && n < log.length) id = log[log.length - 1 - n].id;
  } else if (base in S.branches) id = S.branches[base];
  else if (/^[0-9a-f]{4,40}$/.test(base)) {
    const hits = S.order.filter((c) => c.startsWith(base));
    if (hits.length === 1) id = hits[0];
  }
  if (!id) return null;
  const ops = m[2].match(/[~^]\d*/g) || [];
  for (const op of ops) {
    const n = op.length > 1 ? Number(op.slice(1)) : 1;
    if (op[0] === '~') {
      for (let i = 0; i < n; i++) { id = S.commits[id]?.parents[0]; if (!id) return null; }
    } else {
      id = n === 0 ? id : S.commits[id]?.parents[n - 1];
      if (!id) return null;
    }
  }
  return id;
}

function decorate(S, id) {
  const refs = [];
  if (S.head.branch == null && S.head.detached === id) refs.push('HEAD');
  for (const [b, c] of Object.entries(S.branches)) {
    if (c !== id) continue;
    if (S.head.branch === b) refs.unshift(`HEAD -> ${b}`); else refs.push(b);
  }
  return refs.length ? ` (${refs.join(', ')})` : '';
}

// ---------------- 指令 ----------------

const HELP = `這個模擬器認得的指令：
  git commit [-m 訊息]          git branch [-v] [-d|-D] [名稱 [起點]]
  git switch [-c] 分支          git checkout [-b] 分支或雜湊
  git merge [--no-ff|--ff-only] 分支
  git rebase 分支               git cherry-pick commit
  git reset [--soft|--mixed|--hard] commit
  git revert [-m 1] commit      git reflog [show 分支]
  git log [--all]               git status
revision 可以寫：main、HEAD、HEAD~2、HEAD^2、ORIG_HEAD、HEAD@{1}、雜湊前幾碼。`;

function fail(out) { return { out, err: true }; }

function run(S, line) {
  const t = tokenize(line.trim());
  if (!t.length) return { out: '' };
  if (t[0] === 'help' || (t[0] === 'git' && (t[1] === 'help' || t[1] == null))) return { out: HELP };
  if (t[0] !== 'git') return fail(`${t[0]}: 這個模擬器只認得 git 指令（輸入 help 看清單）`);
  const sub = t[1];
  const args = t.slice(2);
  const flags = new Set(args.filter((a) => a.startsWith('-')));
  const words = args.filter((a) => !a.startsWith('-'));
  const cur = headId(S);
  const where = S.head.branch != null ? S.head.branch : 'detached HEAD';

  switch (sub) {
    case 'commit': {
      if (S.order.length >= MAX_COMMITS) return fail(`模擬器最多 ${MAX_COMMITS} 個 commit，按「重來」清空再玩。`);
      let msg = null;
      for (let i = 0; i < args.length; i++) {
        if (/^-[a-z]*m$/.test(args[i]) && args[i + 1] != null) { msg = args[i + 1]; break; }
        const mm = /^--message=(.+)$/.exec(args[i]);
        if (mm) { msg = mm[1]; break; }
      }
      if (!msg) { S.auto += 1; msg = `C${S.auto}`; while (S.order.some((c) => S.commits[c].msg === msg)) msg = `C${++S.auto}`; }
      const id = newCommit(S, cur ? [cur] : [], msg);
      moveHead(S, id, `${cur ? 'commit' : 'commit (initial)'}: ${msg}`);
      return {
        out: `[${where}${cur ? '' : ' (root-commit)'} ${short(id)}] ${msg}`,
        info: cur
          ? `新 commit ${code(short(id))} 的 parent 是 ${code(short(cur))}；${S.head.branch != null ? `分支 ${code(where)} 跟著往前移到新 commit。` : 'HEAD 沒有指向任何分支（detached），只有 HEAD 往前移。'}`
          : `第一個 commit（root commit），沒有 parent。`,
        fresh: [id], moved: S.head.branch != null ? [S.head.branch] : ['HEAD'],
      };
    }

    case 'branch': {
      const del = flags.has('-d') || flags.has('-D') || flags.has('--delete');
      const force = flags.has('-D') || flags.has('-f') || flags.has('--force');
      if (del) {
        if (!words.length) return fail('fatal: branch name required');
        const outs = [];
        for (const b of words) {
          if (!(b in S.branches)) { outs.push(`error: branch '${b}' not found`); continue; }
          if (S.head.branch === b) { outs.push(`error: cannot delete branch '${b}' used by worktree at '…'`); continue; }
          if (!force && !isAncestor(S, S.branches[b], cur)) {
            outs.push(`error: the branch '${b}' is not fully merged\nhint: If you are sure you want to delete it, run 'git branch -D ${b}'`);
            continue;
          }
          outs.push(`Deleted branch ${b} (was ${short(S.branches[b])}).`);
          delete S.branches[b];
          delete S.blog[b];
        }
        const err = outs.some((o) => o.startsWith('error'));
        return { out: outs.join('\n'), err, info: err ? '' : '刪掉的只是指標。commit 本身還在，只是可能沒有分支指向它了（淡色顯示）。' };
      }
      if (!words.length) {
        const names = Object.keys(S.branches).sort();
        const lines = [];
        if (S.head.branch == null) lines.push(`* (HEAD detached at ${short(S.head.detached)})`);
        const wide = Math.max(...names.map((n) => n.length), 0);
        for (const b of names) {
          const mark = S.head.branch === b ? '* ' : '  ';
          lines.push(flags.has('-v') || flags.has('-vv')
            ? `${mark}${b.padEnd(wide)} ${short(S.branches[b])} ${S.commits[S.branches[b]].msg}`
            : `${mark}${b}`);
        }
        return { out: lines.join('\n') };
      }
      const [name, start] = words;
      if (!/^[A-Za-z0-9._/-]+$/.test(name) || name.startsWith('-') || name === 'HEAD') return fail(`fatal: '${name}' is not a valid branch name`);
      if (name in S.branches && !force) return fail(`fatal: a branch named '${name}' already exists`);
      const at = start ? resolve(S, start) : cur;
      if (!at) return fail(start ? `fatal: not a valid object name: '${start}'` : 'fatal: not a valid object name: \'main\'');
      S.branches[name] = at;
      S.blog[name] = [{ id: at, msg: `branch: Created from ${start || 'HEAD'}` }];
      return { out: '', info: `新分支 ${code(name)} 指向 ${code(short(at))}。沒有複製任何檔案，只是多了一個指標；HEAD 還在 ${code(headLabel(S))}。`, moved: [name] };
    }

    case 'switch':
    case 'checkout': {
      const create = flags.has('-c') || flags.has('-b') || flags.has('-C') || flags.has('-B');
      if (create) {
        const [name, start] = words;
        if (!name) return fail(`error: switch \`${sub === 'switch' ? 'c' : 'b'}' requires a value`);
        if (name in S.branches) return fail(`fatal: a branch named '${name}' already exists`);
        if (!/^[A-Za-z0-9._/-]+$/.test(name)) return fail(`fatal: '${name}' is not a valid branch name`);
        const at = start ? resolve(S, start) : cur;
        if (!at) return fail(`fatal: invalid reference: ${start || 'HEAD'}`);
        const from = fromLabel(S);
        S.branches[name] = at;
        S.blog[name] = [{ id: at, msg: `branch: Created from ${start || 'HEAD'}` }];
        S.head = { branch: name };
        S.reflog.push({ id: at, msg: `checkout: moving from ${from} to ${name}` });
        return { out: `Switched to a new branch '${name}'`, info: `建立 ${code(name)} 並切過去：HEAD 現在指向 ${code(name)}，之後的 commit 會讓 ${code(name)} 往前走。`, moved: [name] };
      }
      const target = words[0];
      if (!target) return fail(`fatal: missing branch or commit argument`);
      const from = fromLabel(S);
      if (target in S.branches && !flags.has('--detach')) {
        if (S.head.branch === target) return { out: `Already on '${target}'` };
        S.head = { branch: target };
        S.reflog.push({ id: S.branches[target], msg: `checkout: moving from ${from} to ${target}` });
        return { out: `Switched to branch '${target}'`, info: `HEAD 改指向 ${code(target)}（工作目錄的檔案換成 ${code(short(S.branches[target]))} 的版本）。commit 圖本身沒有變。`, moved: ['HEAD'] };
      }
      const id = resolve(S, target);
      if (!id) return fail(sub === 'switch' ? `fatal: invalid reference: ${target}` : `error: pathspec '${target}' did not match any file(s) known to git`);
      if (sub === 'switch' && !flags.has('--detach')) return fail(`fatal: a branch is expected, got commit '${target}'\nhint: If you want to detach HEAD at the commit, try again with the --detach option.`);
      S.head = { detached: id };
      S.reflog.push({ id, msg: `checkout: moving from ${from} to ${target}` });
      return { out: `HEAD is now at ${short(id)} ${S.commits[id].msg}`, info: `HEAD 直接指向 commit ${code(short(id))}，不在任何分支上（detached HEAD）。在這裡 commit 之後再切走，新 commit 就沒有分支指向了。`, moved: ['HEAD'] };
    }

    case 'merge': {
      if (flags.has('--abort')) return fail('fatal: There is no merge to abort (MERGE_HEAD missing).');
      const rev = words[0];
      if (!rev) return fail('fatal: No remote for the current branch.');
      const tgt = resolve(S, rev);
      if (!tgt) return fail(`merge: ${rev} - not something we can merge`);
      if (!cur) return fail('fatal: 目前沒有任何 commit');
      if (isAncestor(S, tgt, cur)) return { out: 'Already up to date.', info: `${code(rev)} 的 commit 都已經在目前的歷史裡了，不需要合併。` };
      const canFF = isAncestor(S, cur, tgt);
      if (canFF && !flags.has('--no-ff')) {
        moveHead(S, tgt, `merge ${rev}: Fast-forward`);
        return {
          out: `Updating ${short(cur)}..${short(tgt)}\nFast-forward`,
          info: `<strong>fast-forward</strong>：${code(where)} 從分岔後沒動過，是 ${code(rev)} 的祖先，所以只要把指標往前移到 ${code(short(tgt))}。沒有產生新 commit。`,
          moved: [S.head.branch ?? 'HEAD'],
        };
      }
      if (flags.has('--ff-only')) {
        return fail(`hint: Diverging branches can't be fast-forwarded, you need to either:\nhint:\nhint: \tgit merge --no-ff\nhint:\nhint: or:\nhint:\nhint: \tgit rebase\nhint:\nfatal: Not possible to fast-forward, aborting.`);
      }
      let msg = rev in S.branches ? `Merge branch '${rev}'` : `Merge commit '${rev}'`;
      if (S.head.branch != null && !['main', 'master'].includes(S.head.branch)) msg += ` into ${S.head.branch}`;
      const mm = args.indexOf('-m');
      if (mm >= 0 && args[mm + 1]) msg = args[mm + 1];
      const base = mergeBase(S, cur, tgt);
      const id = newCommit(S, [cur, tgt], msg, { name: `M:${clip(S.commits[tgt].name, 4)}` });
      moveHead(S, id, `merge ${rev}: Merge made by the 'ort' strategy.`);
      return {
        out: `Merge made by the 'ort' strategy.`,
        info: canFF
          ? `<strong>--no-ff</strong>：本來可以 fast-forward，但強制產生合併 commit ${code(short(id))}，它有兩個 parent：${code(short(cur))} 與 ${code(short(tgt))}。`
          : `<strong>三方合併</strong>：兩邊分岔了。Git 拿共同祖先 ${code(short(base))}（虛線圈）、目前的 ${code(short(cur))}、要合併的 ${code(short(tgt))} 三個版本比對，產生合併 commit ${code(short(id))}（兩個 parent）。`,
        fresh: [id], base, moved: [S.head.branch ?? 'HEAD'],
      };
    }

    case 'rebase': {
      if (flags.has('--abort') || flags.has('--continue') || flags.has('--skip')) return fail('fatal: No rebase in progress?');
      const up = words[0];
      if (!up) return fail('這個模擬器需要指定要接到哪裡，例如 git rebase main');
      const upId = resolve(S, up);
      if (!upId) return fail(`fatal: invalid upstream '${up}'`);
      if (!cur) return fail('fatal: 目前沒有任何 commit');
      const label = S.head.branch != null ? `refs/heads/${S.head.branch}` : 'detached HEAD';
      if (isAncestor(S, upId, cur)) return { out: `Current branch ${where} is up to date.`, info: `${code(up)} 已經是 ${code(where)} 的祖先，沒有東西需要搬。` };
      const upSet = ancestors(S, upId);
      const upSrc = new Set([...upSet].map((c) => S.commits[c].src || c));
      const mine = [...ancestors(S, cur)].filter((c) => !upSet.has(c)).sort((a, b) => S.commits[a].seq - S.commits[b].seq);
      const merges = mine.filter((c) => S.commits[c].parents.length > 1);
      const skipped = mine.filter((c) => S.commits[c].parents.length === 1 && upSrc.has(S.commits[c].src || c));
      const todo = mine.filter((c) => S.commits[c].parents.length === 1 && !upSrc.has(S.commits[c].src || c));
      if (S.order.length + todo.length > MAX_COMMITS) return fail(`模擬器最多 ${MAX_COMMITS} 個 commit，按「重來」清空再玩。`);
      S.orig = cur;
      S.reflog.push({ id: upId, msg: `rebase (start): checkout ${up}` });
      let base = upId;
      const pairs = [];
      const fresh = [];
      const key = S.head.branch != null ? S.head.branch : '(detached)';
      const lane = laneOf(S, key);
      for (const c of todo) {
        const o = S.commits[c];
        const nm = o.name.endsWith('′') ? `${o.name}′` : `${o.name}′`;
        const id = newCommit(S, [base], o.msg, { name: nm, lane, src: o.src || o.id });
        S.reflog.push({ id, msg: `rebase (pick): ${o.msg}` });
        pairs.push(`${code(short(c))}→${code(short(id))}`);
        fresh.push(id);
        base = id;
      }
      if (S.head.branch != null) {
        S.branches[S.head.branch] = base;
        (S.blog[S.head.branch] ||= []).push({ id: base, msg: `rebase (finish): refs/heads/${S.head.branch} onto ${upId}` });
      } else S.head.detached = base;
      S.reflog.push({ id: base, msg: `rebase (finish): returning to ${label}` });
      let info = todo.length
        ? `<strong>rebase</strong>：把 ${todo.length} 個 commit 依序「複製」到 ${code(up)} 後面：${pairs.join('、')}。訊息一樣、雜湊值不同；原本的 commit 沒有分支指向了（淡色）。`
        : `${code(where)} 沒有自己的 commit，直接移到 ${code(up)}。`;
      if (merges.length) info += ` 合併 commit 不會被複製（${merges.map((c) => code(short(c))).join('、')}）。`;
      if (skipped.length) info += ` ${skipped.map((c) => code(short(c))).join('、')} 的修改 ${code(up)} 裡已經有了，跳過。`;
      return { out: `Successfully rebased and updated ${label}.`, info, fresh, moved: [S.head.branch ?? 'HEAD'] };
    }

    case 'reset': {
      const mode = flags.has('--hard') ? 'hard' : flags.has('--soft') ? 'soft' : 'mixed';
      const rev = words[0] || 'HEAD';
      const tgt = resolve(S, rev);
      if (!tgt) return fail(`fatal: ambiguous argument '${rev}': unknown revision or path not in the working tree.`);
      const before = reachable(S);
      S.orig = cur;
      moveHead(S, tgt, `reset: moving to ${rev}`);
      const after = reachable(S);
      const lost = [...before].filter((c) => !after.has(c)).sort((a, b) => S.commits[a].seq - S.commits[b].seq);
      const what = { soft: '暫存區與工作目錄都不動（修改留在暫存區）', mixed: '暫存區改成新位置的內容、工作目錄不動（修改還在，但沒 add）', hard: '暫存區與工作目錄都改成新位置的內容（沒 commit 的修改會消失）' }[mode];
      let info = `<strong>reset --${mode}</strong>：${code(S.head.branch ?? 'HEAD')} 從 ${code(short(cur))} 移到 ${code(short(tgt))}；${what}。這個模擬器只畫指標，檔案的差別請看本單元的圖解。`;
      if (lost.length) info += ` ${lost.map((c) => code(short(c))).join('、')} 沒有分支指向了，但 reflog 還記得。`;
      return { out: mode === 'hard' ? `HEAD is now at ${short(tgt)} ${S.commits[tgt].msg}` : '', info, moved: [S.head.branch ?? 'HEAD'] };
    }

    case 'revert': {
      const rev = words.find((w) => !/^\d+$/.test(w));
      const tgt = resolve(S, rev);
      if (!rev || !tgt) return fail(`fatal: bad revision '${rev || ''}'`);
      const c = S.commits[tgt];
      const mIdx = args.findIndex((a) => a === '-m' || a === '--mainline');
      if (c.parents.length > 1 && mIdx < 0) return fail(`error: commit ${tgt} is a merge but no -m option was given.\nfatal: revert failed`);
      if (c.parents.length < 2 && mIdx >= 0) return fail(`error: mainline was specified but commit ${tgt} is not a merge.\nfatal: revert failed`);
      const inner = /^Revert "(.*)"$/.exec(c.msg);
      const msg = inner ? `Reapply "${inner[1]}"` : `Revert "${c.msg}"`;
      const id = newCommit(S, [cur], msg, { name: `↩${clip(c.name, 4)}` });
      moveHead(S, id, `revert: ${msg}`);
      return {
        out: `[${where} ${short(id)}] ${msg}`,
        info: `<strong>revert</strong>：新增 commit ${code(short(id))}，內容是 ${code(short(tgt))} 的反向修改。原本的 commit 還在歷史裡，歷史只增不減，可以正常推送。`,
        fresh: [id], moved: [S.head.branch ?? 'HEAD'],
      };
    }

    case 'cherry-pick': {
      const tgt = resolve(S, words[0]);
      if (!tgt) return fail(`fatal: bad revision '${words[0] || ''}'`);
      const c = S.commits[tgt];
      if (c.parents.length > 1) return fail(`error: commit ${tgt} is a merge but no -m option was given.\nfatal: cherry-pick failed`);
      const id = newCommit(S, [cur], c.msg, { name: `${c.name}′`, src: c.src || c.id });
      moveHead(S, id, `cherry-pick: ${c.msg}`);
      return { out: `[${where} ${short(id)}] ${c.msg}`, info: `把 ${code(short(tgt))} 的修改複製一份接在目前位置：${code(short(id))}。`, fresh: [id], moved: [S.head.branch ?? 'HEAD'] };
    }

    case 'reflog': {
      let name = 'HEAD';
      const ws = words.filter((w) => w !== 'show');
      if (ws[0]) name = ws[0];
      const log = name === 'HEAD' ? S.reflog : S.blog[name];
      if (!log) return fail(`fatal: ambiguous argument '${name}': unknown revision or path not in the working tree.`);
      const nArg = args.find((a) => /^-\d+$/.test(a));
      const n = nArg ? Number(nArg.slice(1)) : log.length;
      const lines = log.slice().reverse().slice(0, n).map((e, i) => `${short(e.id)} ${name}@{${i}}: ${e.msg}`);
      return { out: lines.join('\n') || '（沒有紀錄）' };
    }

    case 'log': {
      const all = flags.has('--all');
      const nArg = args.find((a) => /^-\d+$/.test(a));
      const n = nArg ? Number(nArg.slice(1)) : Infinity;
      const tips = all ? [...Object.values(S.branches), headId(S)] : [words[0] ? resolve(S, words[0]) : cur];
      if (tips.some((x) => !x) && !all) return fail(`fatal: ambiguous argument '${words[0] || 'HEAD'}': unknown revision`);
      const set = new Set();
      for (const tp of tips.filter(Boolean)) for (const c of ancestors(S, tp)) set.add(c);
      const list = [...set].sort((a, b) => S.commits[b].seq - S.commits[a].seq).slice(0, n);
      return { out: list.map((c) => `${short(c)}${decorate(S, c)} ${S.commits[c].msg}`).join('\n') || 'fatal: your current branch does not have any commits yet' };
    }

    case 'status': {
      const head = S.head.branch != null ? `On branch ${S.head.branch}` : `HEAD detached at ${short(S.head.detached)}`;
      return { out: `${head}\nnothing to commit, working tree clean` };
    }

    default:
      return fail(`git: '${sub}' 這個模擬器不支援（輸入 help 看清單）`);
  }
}

// ---------------- 版面 ----------------

const DX = 74;
const PILL_H = 20;
const R = 11;

function layout(S, showGhosts) {
  const reach = reachable(S);
  const visible = S.order.filter((c) => showGhosts || reach.has(c));
  const laneSet = [...new Set(visible.map((c) => S.commits[c].lane))].sort((a, b) => a - b);
  const row = new Map(laneSet.map((l, i) => [l, i]));
  const col = new Map(visible.map((c, i) => [c, i]));
  // 每個 commit 上的標籤
  const labels = new Map();
  const add = (id, l) => { if (!labels.has(id)) labels.set(id, []); labels.get(id).push(l); };
  if (S.head.branch == null && S.head.detached) add(S.head.detached, { text: 'HEAD', kind: 'detached', ref: 'HEAD' });
  const names = Object.keys(S.branches).sort((a, b) => (a === S.head.branch ? -1 : b === S.head.branch ? 1 : a.localeCompare(b)));
  for (const b of names) add(S.branches[b], { text: S.head.branch === b ? `HEAD → ${b}` : b, kind: S.head.branch === b ? 'head' : 'branch', ref: b });
  // 標籤擺放：同一列由下往上疊，避免左右重疊
  const placed = [];
  const levelsPerRow = new Map();
  for (const c of visible) {
    const ls = labels.get(c) || [];
    const x = 0 + col.get(c) * DX;
    const r = row.get(S.commits[c].lane);
    for (const l of ls) {
      const w = Math.round(l.text.length * 7.4 + 14);
      const x1 = x - w / 2;
      const x2 = x + w / 2;
      let lv = 0;
      while (placed.some((p) => p.row === r && p.lv === lv && !(x2 + 4 < p.x1 || x1 - 4 > p.x2))) lv++;
      placed.push({ row: r, lv, x1, x2, l, c });
      levelsPerRow.set(r, Math.max(levelsPerRow.get(r) ?? 0, lv + 1));
    }
  }
  // 每一列的 y
  const rowY = [];
  let y = 8;
  for (let r = 0; r < laneSet.length; r++) {
    y += (levelsPerRow.get(r) ?? 0) * (PILL_H + 4) + R + 4;
    rowY[r] = y;
    y += R + 36;
  }
  const minX = Math.min(-R - 8, ...placed.map((p) => p.x1)) - 8;
  const maxX = Math.max((visible.length - 1) * DX + R + 30, ...placed.map((p) => p.x2)) + 8;
  return { visible, reach, row, col, rowY, placed, minX, width: Math.max(200, maxX - minX), height: y + 2 };
}

function sv(tag, attrs = {}, text) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) el.setAttribute(k, String(v));
  if (text != null) el.textContent = text;
  return el;
}

const laneStyle = (lane) => `--lc: var(--ac-cat-${(lane % 8) + 1})`;

function drawGraph(S, opts) {
  const L = layout(S, opts.showGhosts);
  if (!L.visible.length) return null;
  const ox = -L.minX;
  const pos = (c) => ({ x: ox + L.col.get(c) * DX, y: L.rowY[L.row.get(S.commits[c].lane)] });
  const svg = sv('svg', { width: L.width, height: L.height, viewBox: `0 0 ${L.width} ${L.height}`, role: 'group', 'aria-label': 'commit 圖' });
  const gEdges = sv('g');
  const gNodes = sv('g');
  const gPills = sv('g');
  svg.append(gEdges, gNodes, gPills);
  for (const c of L.visible) {
    const cc = S.commits[c];
    const b = pos(c);
    cc.parents.forEach((p, i) => {
      if (!L.col.has(p)) return;
      const a = pos(p);
      let d;
      if (a.y === b.y) d = `M${a.x} ${a.y}L${b.x} ${b.y}`;
      else if (i > 0) {
        const k = Math.max(a.x, b.x - DX);
        d = `M${a.x} ${a.y}L${k} ${a.y}C${k + DX * 0.55} ${a.y} ${b.x - DX * 0.45} ${b.y} ${b.x} ${b.y}`;
      } else {
        const k = Math.min(b.x, a.x + DX);
        d = `M${a.x} ${a.y}C${a.x + DX * 0.45} ${a.y} ${k - DX * 0.55} ${b.y} ${k} ${b.y}L${b.x} ${b.y}`;
      }
      const ghost = !L.reach.has(c);
      const lane = i > 0 ? S.commits[p].lane : cc.lane;
      gEdges.append(sv('path', { d, class: `gs-edge${ghost ? ' is-ghost' : ''}`, style: laneStyle(lane) }));
    });
  }
  const headC = headId(S);
  for (const c of L.visible) {
    const cc = S.commits[c];
    const { x, y } = pos(c);
    const ghost = !L.reach.has(c);
    const cls = ['gs-node'];
    if (cc.parents.length > 1) cls.push('is-merge');
    if (ghost) cls.push('is-ghost');
    if (opts.sel === c) cls.push('is-sel');
    if (opts.base === c) cls.push('is-base');
    if (opts.fresh?.includes(c) && !opts.reduced) cls.push('is-new');
    const refs = Object.entries(S.branches).filter(([, v]) => v === c).map(([k]) => k);
    const g = sv('g', {
      class: cls.join(' '), style: laneStyle(cc.lane), tabindex: 0, role: 'button', 'data-id': c,
      'aria-label': `commit ${short(c)}：${cc.msg}${refs.length ? `，${refs.join('、')} 指向這裡` : ''}${ghost ? '，沒有分支指向' : ''}${c === headC ? '，HEAD 在這裡' : ''}`,
    });
    g.append(sv('circle', { class: 'gs-ring', cx: x, cy: y, r: R + 4.5 }));
    g.append(sv('circle', { class: 'gs-dot', cx: x, cy: y, r: R }));
    if (cc.parents.length > 1) g.append(sv('circle', { class: 'gs-core', cx: x, cy: y, r: 4.5 }));
    g.append(sv('text', { x, y: y + R + 15, 'text-anchor': 'middle' }, clip(cc.name, 5.2)));
    g.append(sv('text', { class: 'gs-hash', x, y: y + R + 30, 'text-anchor': 'middle' }, short(c)));
    if (opts.base === c) g.append(sv('text', { class: 'gs-tag', x: x + R + 5, y: y - R + 2 }, 'base'));
    const title = sv('title', {}, `${short(c)} ${cc.msg}`);
    g.prepend(title);
    gNodes.append(g);
  }
  for (const p of L.placed) {
    const { x, y } = pos(p.c);
    const top = y - R - 6 - (p.lv + 1) * (PILL_H + 4) + 4;
    const cls = ['gs-pill', p.l.kind === 'head' ? 'is-head' : p.l.kind === 'detached' ? 'is-detached' : ''];
    if (opts.moved?.includes(p.l.ref) || (p.l.kind === 'head' && opts.moved?.includes('HEAD'))) cls.push('is-moved');
    const g = sv('g', { class: cls.join(' ').trim() });
    g.append(sv('rect', { x: p.x1 + ox, y: top, width: p.x2 - p.x1, height: PILL_H, rx: 6 }));
    g.append(sv('text', { x: x, y: top + 14.5, 'text-anchor': 'middle' }, p.l.text));
    gPills.append(g);
    if (p.lv === 0) gPills.append(sv('line', { x1: x, y1: top + PILL_H, x2: x, y2: y - R - 1, stroke: 'var(--ac-border-strong)', 'stroke-width': 1.2 }));
  }
  return { svg, L };
}

// ---------------- 介面 ----------------

const CHIP_DEFS = {
  commit: () => ['git commit'],
  branch: (S) => [`git branch ${nextName(S)}`],
  'switch-c': (S) => [`git switch -c ${nextName(S)}`],
  switch: (S, others) => others.map((b) => `git switch ${b}`),
  merge: (S, others) => others.map((b) => `git merge ${b}`),
  'merge-no-ff': (S, others) => others.map((b) => `git merge --no-ff ${b}`),
  'merge-ff-only': (S, others) => others.map((b) => `git merge --ff-only ${b}`),
  rebase: (S, others) => others.map((b) => `git rebase ${b}`),
  'cherry-pick': (S, others) => others.map((b) => `git cherry-pick ${b}`),
  'reset-soft': () => ['git reset --soft HEAD~1'],
  'reset-hard': () => ['git reset --hard HEAD~1'],
  'reset-hard-2': () => ['git reset --hard HEAD~2'],
  revert: () => ['git revert HEAD'],
  delete: (S, others) => others.map((b) => `git branch -D ${b}`),
};

function nextName(S) {
  const pool = ['feature', 'fix', 'topic', 'idea', 'try'];
  for (const p of pool) if (!(p in S.branches)) return p;
  let i = 2;
  while (`feature-${i}` in S.branches) i++;
  return `feature-${i}`;
}

function makeSim(root, cfg, ctx, key) {
  const { h } = ctx.lib;
  const chips = cfg.chips || ['commit', 'switch-c', 'switch', 'merge'];
  const panels = new Set(cfg.panels || []);
  const guide = cfg.guide || [];
  const introHtml = cfg.intro ? ctx.lib.inlineMd(cfg.intro) : '';
  let S;
  let history = [];
  let undo = [];
  let gi = 0;
  let sel = null;
  let last = {};
  let showGhosts = cfg.ghosts !== false;
  const consoleLines = [];

  const elTitle = cfg.title ? h('p', { class: 'gs-title' }) : null;
  if (elTitle) elTitle.innerHTML = ctx.lib.inlineMd(cfg.title);
  const elGraph = h('div', { class: 'gs-graph', tabindex: '-1' });
  const elDetail = h('p', { class: 'gs-detail', 'aria-live': 'polite' });
  const elInfo = h('p', { class: 'gs-info', 'aria-live': 'polite' });
  const elGuideCount = h('span', { class: 'gs-guide-count' });
  const elGuideNote = h('p');
  const elGuideBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' });
  const elGuide = guide.length ? h('div', { class: 'gs-guide' },
    h('div', { class: 'gs-guide-head' }, h('strong', {}, '跟著實跑走一次'), elGuideCount), elGuideNote, elGuideBtn) : null;
  const elChips = h('div', { class: 'gs-chips', role: 'group', 'aria-label': '快捷指令' });
  const elInput = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'git merge feature（輸入 help 看清單）', 'aria-label': '輸入 git 指令' });
  const elRun = h('button', { type: 'submit', class: 'ac-btn' }, '執行');
  const elCli = h('form', { class: 'gs-cli' }, h('label', {}, h('span', { 'aria-hidden': 'true' }, '$'), elInput), elRun);
  const elConsole = h('pre', { class: 'gs-console', 'aria-label': '指令輸出（模擬）', tabindex: '0' });
  const elPanel = panels.size ? h('div', { class: 'gs-panel' }) : null;
  const elUndo = h('button', { type: 'button', class: 'ac-btn' }, '復原上一步');
  const elReset = h('button', { type: 'button', class: 'ac-btn ac-btn--ghost' }, '重來');
  const elGhost = h('input', { type: 'checkbox', checked: showGhosts });
  const elTools = h('div', { class: 'gs-tools' }, elUndo, elReset, h('label', {}, elGhost, '顯示沒有分支指向的 commit'));
  root.append(...[elTitle, elGraph, elDetail, elGuide, elInfo, elChips, elCli,
    h('div', { class: `gs-cols${elPanel ? ' has-panel' : ''}` }, elConsole, elPanel), elTools].filter(Boolean));

  function fresh() {
    S = emptyState(cfg.hashes);
    for (const c of cfg.init || []) run(S, c);
  }

  function log(cmd, res) {
    consoleLines.push({ cmd, res });
    while (consoleLines.length > 30) consoleLines.shift();
  }

  function exec(cmd, { record = true, fromGuide = false } = {}) {
    const snap = structuredClone(S);
    let res;
    try {
      res = run(S, cmd);
    } catch (e) {
      S = snap;
      res = fail(`模擬器內部錯誤：${e.message}`);
    }
    if (res.err) S = snap;
    else if (record) { undo.push({ S: snap, gi }); history.push(cmd); }
    if (fromGuide && !res.err) gi += 1;
    log(cmd, res);
    last = res;
    if (res.fresh?.length) sel = res.fresh[res.fresh.length - 1];
    save();
    render(true);
    return res;
  }

  function save() {
    ctx.state.set(key, { history, gi, showGhosts });
  }

  function restore() {
    const saved = ctx.state.get(key, null);
    fresh();
    if (!saved || !Array.isArray(saved.history)) return;
    for (const c of saved.history) {
      const snap = structuredClone(S);
      const r = run(S, c);
      if (r.err) { S = snap; continue; }
      undo.push({ S: snap, gi: 0 });
      history.push(c);
    }
    gi = Math.min(saved.gi || 0, guide.length);
    if (typeof saved.showGhosts === 'boolean') { showGhosts = saved.showGhosts; elGhost.checked = showGhosts; }
    if (history.length) consoleLines.push({ cmd: null, res: { out: `（已還原你上次的 ${history.length} 個指令）` } });
  }

  function renderConsole() {
    elConsole.textContent = '';
    if (!consoleLines.length) {
      elConsole.append(h('span', { class: 'gs-c-muted' }, '這裡顯示模擬的指令輸出。按上面的按鈕，或在 $ 後面輸入 git 指令。'));
      return;
    }
    for (const { cmd, res } of consoleLines) {
      if (cmd != null) elConsole.append(h('span', { class: 'gs-c-cmd' }, `$ ${cmd}\n`));
      if (res.out) elConsole.append(h('span', { class: res.err ? 'gs-c-err' : cmd == null ? 'gs-c-muted' : '' }, `${res.out}\n`));
    }
    elConsole.scrollTop = elConsole.scrollHeight;
  }

  function renderPanel() {
    if (!elPanel) return;
    elPanel.textContent = '';
    if (panels.has('refs')) {
      const dl = h('dl');
      dl.append(h('dt', {}, '.git/HEAD'), h('dd', {}, S.head.branch != null ? `ref: refs/heads/${S.head.branch}` : S.head.detached || ''));
      for (const b of Object.keys(S.branches).sort()) dl.append(h('dt', {}, `.git/refs/heads/${b}`), h('dd', {}, S.branches[b]));
      elPanel.append(h('h4', {}, '指標檔案的內容'), dl);
    }
    if (panels.has('reflog')) {
      const ol = h('ol');
      const items = S.reflog.slice().reverse();
      items.forEach((e, i) => {
        const btn = i > 0 && e.id !== headId(S)
          ? h('button', { type: 'button', class: 'ac-btn', title: `git reset --hard HEAD@{${i}}`, 'aria-label': `回到 HEAD@{${i}}（git reset --hard HEAD@{${i}}）`, onclick: () => exec(`git reset --hard HEAD@{${i}}`) }, '回到這裡')
          : null;
        ol.append(h('li', {}, h('span', {}, `${short(e.id)} HEAD@{${i}}: ${e.msg}`), btn));
      });
      if (!items.length) ol.append(h('li', {}, '（還沒有紀錄）'));
      elPanel.append(h('h4', {}, 'git reflog（HEAD 移動的紀錄，最新在上）'), ol);
    }
  }

  function renderChips() {
    elChips.textContent = '';
    const others = Object.keys(S.branches).filter((b) => b !== S.head.branch).sort();
    const cmds = [];
    for (const c of chips) for (const x of (CHIP_DEFS[c]?.(S, others) || [])) if (!cmds.includes(x)) cmds.push(x);
    elChips.append(h('span', { class: 'gs-chips-label' }, `目前在 ${S.head.branch != null ? S.head.branch : `detached HEAD（${short(S.head.detached)}）`}。按一下就執行：`));
    for (const c of cmds) elChips.append(h('button', { type: 'button', class: 'ac-btn', onclick: () => exec(c) }, c));
  }

  function renderGuide() {
    if (!elGuide) return;
    elGuideCount.textContent = `${Math.min(gi, guide.length)}／${guide.length}`;
    if (gi < guide.length) {
      const g = guide[gi];
      elGuideNote.innerHTML = ctx.lib.inlineMd(g.note || '');
      elGuideBtn.hidden = false;
      elGuideBtn.textContent = `下一步：${g.cmd}`;
    } else {
      elGuideNote.innerHTML = ctx.lib.inlineMd(cfg.done || '導覽走完了。接著自由操作：按快捷按鈕或自己輸入指令，看圖怎麼變。');
      elGuideBtn.hidden = true;
    }
  }

  function renderDetail() {
    if (!sel || !S.commits[sel]) { elDetail.innerHTML = '點圖上的 commit（或用 Tab 移過去按 Enter）看它的內容。'; return; }
    const c = S.commits[sel];
    const reach = reachable(S);
    const tips = Object.entries(S.branches).filter(([, v]) => isAncestor(S, sel, v)).map(([k]) => k);
    elDetail.innerHTML = `<strong>${esc(short(sel))}</strong> ${esc(c.msg)}　parent：${c.parents.length ? c.parents.map((p) => code(short(p))).join('、') : '（無，root commit）'}　${reach.has(sel)
      ? `包含在分支：${tips.length ? tips.map(code).join('、') : '（只有 HEAD）'}`
      : '<strong>沒有分支指向</strong>（還在資料庫裡，reflog 記得它）'}`;
  }

  let firstRender = true;
  function render(scroll) {
    const out = drawGraph(S, { showGhosts, sel, base: last.base, fresh: last.fresh, moved: last.moved, reduced: ctx.reducedMotion });
    const keepLeft = elGraph.scrollLeft;
    elGraph.textContent = '';
    if (out) {
      elGraph.append(out.svg);
      out.svg.querySelectorAll('.gs-node').forEach((g) => {
        const pick = () => { sel = g.dataset.id; render(false); elGraph.querySelector(`[data-id="${sel}"]`)?.focus({ preventScroll: true }); };
        g.addEventListener('click', pick);
        g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      });
      if (scroll || firstRender) elGraph.scrollLeft = elGraph.scrollWidth; else elGraph.scrollLeft = keepLeft;
    } else elGraph.append(h('div', { class: 'gs-empty' }, '還沒有任何 commit。按「git commit」開始。'));
    firstRender = false;
    elInfo.classList.toggle('is-err', !!last.err);
    elInfo.innerHTML = last.err ? `指令失敗（圖沒有改變）：${code(last.out.split('\n').filter((l) => !l.startsWith('hint')).pop() || last.out)}` : last.info || (last.out ? '' : introHtml);
    if (!elInfo.innerHTML) elInfo.innerHTML = introHtml || '試著操作看看。';
    renderDetail();
    renderGuide();
    renderChips();
    renderConsole();
    renderPanel();
    elUndo.disabled = !undo.length;
  }

  elGuideBtn.addEventListener('click', () => { if (gi < guide.length) exec(guide[gi].cmd, { fromGuide: true }); });
  elCli.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = elInput.value.trim();
    if (!v) return;
    elInput.value = '';
    if (v === 'clear') { consoleLines.length = 0; renderConsole(); return; }
    exec(v, { record: !/^(help|git (log|reflog|status|branch$|branch -v|help))/.test(v) });
  });
  elUndo.addEventListener('click', () => {
    const u = undo.pop();
    if (!u) return;
    S = u.S;
    gi = u.gi;
    history.pop();
    last = { info: '已復原上一步。' };
    log(null, { out: '（復原上一步）' });
    save();
    render(false);
  });
  elReset.addEventListener('click', () => {
    fresh();
    history = [];
    undo = [];
    gi = 0;
    sel = null;
    last = {};
    consoleLines.length = 0;
    save();
    render(true);
  });
  elGhost.addEventListener('change', () => { showGhosts = elGhost.checked; save(); render(false); });

  restore();
  render(true);
}

export function mount(el, ctx) {
  const { h } = ctx.lib;
  const cfg = ctx.data || {};
  el.append(h('style', {}, CSS));
  if (Array.isArray(cfg.split)) {
    const wrap = h('div', { class: 'gs-split' });
    el.append(wrap);
    cfg.split.forEach((sub, i) => {
      const box = h('div', { class: 'gs' });
      wrap.append(box);
      makeSim(box, sub, ctx, `sim${i}`);
    });
  } else {
    const box = h('div', { class: 'gs' });
    el.append(box);
    makeSim(box, cfg, ctx, 'sim');
  }
}

// 給測試用
export const _test = { emptyState, run, resolve, reachable, mergeBase, layout };

// 給其他 widget 重用模型與繪圖（只增不改）：
//   import { engine } from './gitsim.js';           // 單元 widgets/ 裡（經由轉出檔）
//   import { engine } from '../../_shared/gitsim.js'; // 或直接引用
//   const S = engine.emptyState(hashes); engine.run(S, 'git commit -m A');
//   const { svg } = engine.drawGraph(S, { showGhosts: true });  // 樣式要先插入 engine.CSS
export const engine = { CSS, emptyState, run, resolve, reachable, isAncestor, headId, drawGraph, short };
