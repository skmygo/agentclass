// 三方 commit 圖：Mei、遠端（bare repo）、Bob 各一張，逐步看「rebase 已推出去的分支」時三邊各自長什麼樣。
// 情境一取自 runs/shared-rebase.json（最後一步讓讀者選 git pull 或 git pull --rebase），
// 情境二取自 runs/force-lease.json（Bob 先推了 commit，Mei 選 --force-with-lease 或 --force）。
// 圖用 gitsim.js 的 engine 建模型、畫圖；雜湊值照紀錄（7 碼），終端機輸出直接讀紀錄。
// 圖上的 commit 可以點（滑鼠、Tab＋Enter／空白鍵）：三張圖一起標出同一個 commit，下方列出它的 parent 與它在三邊的狀態，
// 訊息相同的另一個 commit（rebase 複製出來的）也一併說明。
import { engine } from './gitsim.js';
import { pickable, markSel, facts, PICK_CSS } from '../../_shared/commitpick.js';

const PAD = 16;
const MERGE_MSG = "Merge branch 'menu-v2' of /work/remote into menu-v2";

/** 情境一（shared-rebase.json） */
const SHARED = {
  id: 'shared',
  label: '情境一：Bob 怎麼拉',
  run: 'shared-rebase',
  hashes: {
    卡布奇諾註明可換燕麥奶: '48fe2b8',
    'README 加上外送說明': '553f5f9',
    新增季節限定公告: ['2e5fb82', '00d03fc'],
    桂花拿鐵註明限量: ['4aca15a', '0fa7291'],
    [MERGE_MSG]: 'b7d917d',
  },
  // 顏色（lane）：main 一條、Mei 的 menu-v2 一條、Bob 的 commit 一條；三張圖同一個 commit 同一個顏色
  lanes: { '48fe2b8': 0, '553f5f9': 0, '2e5fb82': 1, '00d03fc': 1, '4aca15a': 2, b7d917d: 2, '0fa7291': 2 },
  choice: {
    at: 6,
    q: 'Bob 的 menu-v2 和新的 origin/menu-v2 分岔了。他要用哪一種方式拉？',
    items: [{ id: 'merge', label: 'git pull（merge）' }, { id: 'rebase', label: 'git pull --rebase' }],
  },
  steps: [
    {
      title: 'Mei 推出 menu-v2',
      text: 'Mei 在 menu-v2 上 commit `2e5fb82` 並推上遠端。這時三邊一致；Bob 還沒 clone。',
      mei: ['git commit -m 卡布奇諾註明可換燕麥奶', 'git branch origin/main', 'git switch -c menu-v2', 'git commit -m 新增季節限定公告', 'git branch origin/menu-v2'],
      remote: ['git commit -m 卡布奇諾註明可換燕麥奶', 'git switch -c menu-v2', 'git commit -m 新增季節限定公告', 'git switch main'],
      show: [{ n: 2, prompt: 'mei$' }],
    },
    {
      title: 'Bob clone，接著做',
      text: 'Bob clone 下來，在 menu-v2 上 commit `4aca15a`（還沒推）。它的 parent 是 `2e5fb82`。',
      bob: ['git commit -m 卡布奇諾註明可換燕麥奶', 'git branch origin/main', 'git switch -c menu-v2', 'git commit -m 新增季節限定公告', 'git branch origin/menu-v2', 'git commit -m 桂花拿鐵註明限量'],
      show: [{ n: 3, prompt: 'bob$', pick: /^\*/ }],
    },
    {
      title: 'Mei 更新 main',
      text: 'Mei 在 main 加了 `553f5f9` 並推上去。遠端的 main 往前；Bob 還不知道。',
      mei: ['git switch main', 'git commit -m "README 加上外送說明"', 'git branch -f origin/main main'],
      remote: ['git commit -m "README 加上外送說明"'],
      show: [{ n: 4, prompt: 'mei$' }],
    },
    {
      title: 'Mei rebase',
      text: 'Mei 把 menu-v2 rebase 到 main：`2e5fb82` 被複製成 `00d03fc`（parent 換成 `553f5f9`）。Mei 的 `origin/menu-v2` 還記著 `2e5fb82`，所以它還不是淡色。',
      mei: ['git switch menu-v2', 'git rebase main'],
      show: [{ n: 5, prompt: 'mei$' }],
    },
    {
      title: '一般 push 被拒',
      text: '遠端的 `2e5fb82` 不是 `00d03fc` 的祖先（non-fast-forward），一般的 push 被拒絕。三張圖都沒變。',
      show: [{ n: 6, prompt: 'mei$', pick: /rejected|^error/ }],
    },
    {
      title: 'Mei 強制推',
      text: '`--force-with-lease` 改寫遠端：menu-v2 改指 `00d03fc`，遠端的 `2e5fb82` 沒有分支指向了（淡色）。可是 Bob 的 `4aca15a` 還建在它上面。',
      mei: ['git branch -f origin/menu-v2 menu-v2'],
      remote: ['git switch menu-v2', 'git reset --hard main', 'git commit -m 新增季節限定公告', 'git switch main'],
      show: [{ n: 7, prompt: 'mei$', pick: /^To |forced update/ }],
    },
    {
      title: 'Bob 拉取',
      text: '`git pull` 先 fetch：Bob 的 `origin/menu-v2` 變成 `00d03fc`，和他的 menu-v2（`4aca15a`）分岔了，Git 要他決定怎麼整合。',
      bob: ['git switch origin/menu-v2', 'git reset --hard origin/main', 'git commit -m "README 加上外送說明"', 'git branch -f origin/main HEAD', 'git commit -m 新增季節限定公告', 'git switch menu-v2'],
      show: [{ n: 8, prompt: 'bob$', pick: /forced update|->|^fatal/ }],
      branches: {
        merge: {
          text: '「新增季節限定公告」出現**兩次**：舊的 `2e5fb82` 和新的 `00d03fc`，內容一樣、雜湊值不同，再加上合併 commit `b7d917d`。Bob 一推，兩份就永遠留在團隊的歷史裡。',
          bob: [`git merge origin/menu-v2 -m "${MERGE_MSG}"`],
          show: [{ n: 9, prompt: 'bob$' }, { n: 10, prompt: 'bob$', ansi: true }],
          tone: 'bad',
        },
        rebase: {
          text: 'Git 認出 `2e5fb82` 已經被改寫成 `00d03fc`，只把 Bob 自己的 `4aca15a` 複製成 `0fa7291` 接上去：一直線，沒有重複。（紀錄裡 Bob 是先撤回 merge 再改用 `--rebase`。）',
          // 模型：Bob 的 menu-v2 移到 00d03fc，再把 4aca15a 複製上去（git 用 fork-point 略過已被改寫的 2e5fb82）
          bob: ['git reset --hard origin/menu-v2', 'git cherry-pick 4aca15a'],
          show: [{ n: 12, prompt: 'bob$' }, { n: 13, prompt: 'bob$', ansi: true }],
          tone: 'ok',
        },
      },
    },
  ],
};

/** 情境二（force-lease.json） */
const LEASE = {
  id: 'lease',
  label: '情境二：Bob 先推了',
  run: 'force-lease',
  hashes: {
    初始菜單: '6cb952d',
    'README 加上外送說明': '7d8f619',
    新增季節限定公告: ['8abbe57', 'f4aa8c3'],
    桂花拿鐵註明限量: '818a9e6',
  },
  lanes: { '6cb952d': 0, '7d8f619': 0, '8abbe57': 1, f4aa8c3: 1, '818a9e6': 2 },
  choice: {
    at: 3,
    q: 'Mei 不知道 Bob 推過。她要用哪一種強制推？',
    items: [{ id: 'lease', label: 'git push --force-with-lease' }, { id: 'force', label: 'git push --force' }],
  },
  steps: [
    {
      title: 'Mei 推出 menu-v2',
      text: '另開的 lease 實驗（雜湊值和情境一不同）：Mei 推出 main（`6cb952d`）與 menu-v2（`8abbe57`）。',
      mei: ['git commit -m 初始菜單', 'git branch origin/main', 'git switch -c menu-v2', 'git commit -m 新增季節限定公告', 'git branch origin/menu-v2'],
      remote: ['git commit -m 初始菜單', 'git switch -c menu-v2', 'git commit -m 新增季節限定公告', 'git switch main'],
      show: [{ n: 1, prompt: 'mei$', pick: /^\*/, ansi: true }],
    },
    {
      title: 'Bob 先推了',
      text: 'Bob 在 menu-v2 上 commit `818a9e6`，**而且推上去了**。Mei 沒有 fetch，她的 `origin/menu-v2` 還停在 `8abbe57`。',
      bob: ['git commit -m 初始菜單', 'git branch origin/main', 'git switch -c menu-v2', 'git commit -m 新增季節限定公告', 'git commit -m 桂花拿鐵註明限量', 'git branch origin/menu-v2'],
      remote: ['git switch menu-v2', 'git commit -m 桂花拿鐵註明限量', 'git switch main'],
      show: [{ n: 2, prompt: 'bob$', ansi: true }],
    },
    {
      title: 'Mei rebase',
      text: 'Mei 在 main 加 `7d8f619` 並推上去，再把 menu-v2 rebase 成 `f4aa8c3`。遠端的 menu-v2 其實是 Bob 的 `818a9e6`，Mei 的圖上看不到。',
      mei: ['git switch main', 'git commit -m "README 加上外送說明"', 'git branch -f origin/main main', 'git switch menu-v2', 'git rebase main'],
      remote: ['git commit -m "README 加上外送說明"'],
      show: [{ n: 3, prompt: 'mei$', ansi: true }],
    },
    {
      title: 'Mei 強制推',
      text: '選一種強制推，看遠端的 menu-v2 與 Bob 的 `818a9e6`。',
      show: [],
      branches: {
        lease: {
          text: '被拒絕（`stale info`）：Git 拿 Mei 記得的 `origin/menu-v2`（`8abbe57`）和遠端實際的 `818a9e6` 比，不一樣就不蓋。遠端與 Bob 的 commit 都沒變。',
          show: [{ n: 4, prompt: 'mei$' }, { n: 5, prompt: 'mei$', ansi: true }, { n: 6, prompt: 'mei$', ansi: true }],
          tone: 'ok',
        },
        force: {
          text: '`--force` 不檢查，直接蓋掉：遠端的 menu-v2 變成 `f4aa8c3`，Bob 的 `818a9e6` 在遠端沒有分支指向了（淡色）。現在只有 Bob 自己的電腦上還有它。',
          mei: ['git branch -f origin/menu-v2 menu-v2'],
          remote: ['git switch menu-v2', 'git reset --hard main', 'git commit -m 新增季節限定公告', 'git switch main'],
          show: [{ n: 7, prompt: 'mei$', pick: /^To |forced update/ }, { n: 8, prompt: 'mei$', ansi: true }],
          tone: 'bad',
        },
      },
    },
  ],
};

export const SCENARIOS = { shared: SHARED, lease: LEASE };
const REPOS = [
  { id: 'mei', label: 'Mei 的電腦' },
  { id: 'remote', label: '遠端（bare repo）' },
  { id: 'bob', label: 'Bob 的電腦' },
];

// ---------------- 純邏輯（node 測試也用） ----------------

/** 建出第 i 步（choice＝讀者在分歧步驟的選擇，可為 null）時三個 repo 的模型；Bob 還沒 clone 時是 null */
export function buildRepos(sc, i, choice) {
  const out = {};
  for (const r of REPOS) {
    let S = null;
    for (let k = 0; k <= i; k++) {
      const st = sc.steps[k];
      const cmds = [...(st[r.id] || [])];
      if (st.branches && choice && st.branches[choice]) cmds.push(...(st.branches[choice][r.id] || []));
      if (!cmds.length) continue;
      if (!S) S = engine.emptyState(sc.hashes);
      for (const c of cmds) {
        const res = engine.run(S, c);
        if (res.err) throw new Error(`模型指令失敗（${r.id}）：${c}\n${res.out}`);
      }
    }
    if (S) for (const c of Object.values(S.commits)) if (c.id in sc.lanes) c.lane = sc.lanes[c.id];
    out[r.id] = S;
  }
  return out;
}

/** 一個 repo 的文字摘要：分支 → 雜湊、沒有分支指向的 commit */
export function describe(S) {
  if (!S) return { refs: [], ghosts: [] };
  const reach = engine.reachable(S);
  const names = Object.keys(S.branches).sort((a, b) => a.length - b.length || a.localeCompare(b));
  return {
    refs: names.map((b) => ({ name: b, id: engine.short(S.branches[b]), head: S.head.branch === b })),
    ghosts: S.order.filter((c) => !reach.has(c)).map((c) => engine.short(c)),
  };
}

/** 和前一個狀態相比：哪些標籤移動了、哪些 commit 是新的 */
export function diff(prev, cur) {
  if (!cur) return { moved: [], fresh: [], changed: false };
  if (!prev) return { moved: Object.keys(cur.branches), fresh: [...cur.order], changed: true };
  const moved = Object.keys(cur.branches).filter((b) => prev.branches[b] !== cur.branches[b]);
  const fresh = cur.order.filter((c) => !prev.commits[c]);
  const ghostChange = describe(prev).ghosts.join() !== describe(cur).ghosts.join();
  return { moved, fresh, changed: moved.length > 0 || fresh.length > 0 || ghostChange };
}

// ---------------- 介面 ----------------

const CSS = `
.sh { display: grid; gap: .75rem; }
.sh-head { display: grid; gap: .3rem; }
.sh-title { margin: 0; font-weight: 700; }
.sh-text { margin: 0; line-height: 1.7; }
.sh-text code { font-family: var(--ac-font-mono); font-size: .9em; }
.sh-cap code { font-family: var(--ac-font-mono); font-size: 1em; }
.sh-choice { display: grid; gap: .45rem; padding: .6rem .75rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); }
.sh-choice p { margin: 0; font-weight: 700; }
.sh-choice .ac-choice__btn { font-family: var(--ac-font-mono); min-height: 38px; }
.sh-repos { display: grid; gap: .7rem; grid-template-columns: minmax(0, 1fr); }
@container (min-width: 1040px) { .sh-repos { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.sh-repo { display: grid; gap: .35rem; align-content: start; min-width: 0; padding: .5rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); }
.sh-repo.is-changed { border-color: var(--ac-mark); box-shadow: 0 0 0 1px var(--ac-mark); }
.sh-repo h4 { margin: 0; font-size: .88rem; display: flex; gap: .5rem; align-items: baseline; flex-wrap: wrap; }
.sh-repo h4 span { font-weight: 400; font-size: .78rem; color: var(--ac-fg-muted); }
.sh-repo .gs-graph { max-width: 100%; }
.sh-repo .gs-graph svg { max-width: none; height: auto; }
.sh-empty { margin: 0; padding: 1rem; color: var(--ac-fg-muted); border: 1px dashed var(--ac-border); border-radius: var(--ac-radius-sm); text-align: center; font-size: .85rem; }
.sh-cap { margin: 0; font-size: .8rem; color: var(--ac-fg-muted); line-height: 1.6; overflow-wrap: anywhere; }
.sh-cap .sh-ghost { text-decoration: line-through dotted; }
.sh-pick { display: grid; gap: .2rem; margin: 0; padding: .5rem .75rem; border: 1px solid var(--ac-border); border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); line-height: 1.7; overflow-wrap: anywhere; font-size: .9rem; }
.sh-pick p { margin: 0; }
.sh-pick ul { margin: 0; padding-left: 1.2rem; }
.sh-pick code { font-family: var(--ac-font-mono); font-size: .9em; }
.sh-pick .sh-pick-hint { color: var(--ac-fg-muted); }
.sh-terms { display: grid; gap: .4rem; }
.sh-terms .ac-wterm { font-size: .78rem; }
`;

export async function mount(el, ctx) {
  const { h, choiceGroup, note, term, inlineMd, outputLines, stripAnsi, runStep } = ctx.lib;
  ctx.css(engine.CSS + PICK_CSS + CSS);
  const runs = await ctx.loadRuns([SHARED.run, LEASE.run]);

  const saved = ctx.persist('sh-state', {
    default: { sc: 'shared', step: 0, choice: { shared: null, lease: null } },
    validate: (v) => v && SCENARIOS[v.sc] && Number.isInteger(v.step) && v.choice,
    version: 1,
  });
  const st = saved.get();
  const save = () => saved.set(st);

  const pickSc = choiceGroup(Object.values(SCENARIOS).map((s) => ({ id: s.id, label: s.label })), {
    label: '選擇情境', value: st.sc, variant: 'seg',
    onChange: (id) => {
      if (!id) return;
      st.sc = id; st.step = 0; save();
      player.setCount(sc().steps.length);
    },
  });
  const head = h('div', { class: 'sh-head' });
  const choiceBox = h('div', { class: 'sh-choice' });
  const msg = note({ tone: 'info' });
  const repos = h('div', { class: 'sh-repos' });
  const pickInfo = h('div', { class: 'sh-pick', 'aria-live': 'polite' });
  let sel = null;        // 圖上點選的 commit（7 碼雜湊；不存檔）
  let selRepo = null;    // 在哪一張圖上點的：說明框放在那張圖的下方（手機上三張圖疊起來，放最下面會看不到）
  let curRepos = {};     // 目前這一步三邊的模型
  const terms = h('div', { class: 'sh-terms' });
  const sc = () => SCENARIOS[st.sc];

  const choiceCtls = {};

  function stepTerm(run, spec) {
    const s = runStep(run, spec.n);
    if (!s) return null;
    let lines = outputLines(s.output, { strip: !spec.ansi });
    let cut = 0;
    if (spec.pick) {
      const kept = lines.filter((l) => spec.pick.test(stripAnsi(l).trim()));
      cut = lines.length - kept.length;
      lines = kept;
    }
    return term([
      { cmd: s.cmd, prompt: spec.prompt },
      lines.length ? { out: lines.join('\n'), ansi: !!spec.ansi } : null,
      cut ? { note: `…（省略 ${cut} 行）` } : null,
      s.exit_code ? { note: `# 結束碼 ${s.exit_code}` } : null,
    ].filter(Boolean), { label: `實跑紀錄第 ${spec.n} 步` });
  }

  function repoBox(r, S, d) {
    const box = h('section', { class: `sh-repo${d.changed ? ' is-changed' : ''}`, 'aria-label': r.label, 'data-repo': r.id });
    const info = describe(S);
    box.append(h('h4', {}, r.label, d.changed ? h('span', {}, '這一步有變化') : null));
    if (!S) {
      box.append(h('p', { class: 'sh-empty' }, '（還沒 clone）'));
      return box;
    }
    const g = engine.drawGraph(S, { showGhosts: true, moved: d.moved, fresh: d.fresh, reduced: ctx.reducedMotion });
    const wrap = h('div', { class: 'gs-graph', tabindex: '0', role: 'group', 'aria-label': `${r.label}的 commit 圖（可橫向捲動）` });
    if (g) {
      // 圓點可以點：三張圖一起標出同一個 commit（下方另有文字摘要）
      pickable(g.svg, { onPick: pickCommit, hint: '按下在三張圖標出它，並看它的 parent 與三邊的狀態' });
      // 第一個 commit 的訊息標籤置中在圓點下，左邊會超出 viewBox：往左多留一點空間
      const [, , vw, vh] = g.svg.getAttribute('viewBox').split(' ').map(Number);
      g.svg.setAttribute('viewBox', `-${PAD} 0 ${vw + PAD} ${vh}`);
      g.svg.setAttribute('width', vw + PAD);
      wrap.append(g.svg);
    }
    box.append(wrap);
    const refs = info.refs.map((x) => `${x.head ? 'HEAD → ' : ''}${x.name} → <code>${x.id}</code>`).join('、');
    const ghosts = info.ghosts.length ? `；沒有分支指向（淡色）：${info.ghosts.map((x) => `<code class="sh-ghost">${x}</code>`).join('、')}` : '';
    box.append(h('p', { class: 'sh-cap', html: refs + ghosts }));
    return box;
  }

  function render(i) {
    st.step = i; save();
    const s = sc();
    const step = s.steps[i];
    const isChoice = s.choice && s.choice.at === i;
    const choice = st.choice[s.id];
    const br = isChoice && choice ? step.branches[choice] : null;

    head.replaceChildren(h('p', { class: 'sh-title' }, `${i + 1}. ${step.title}`), h('p', { class: 'sh-text', html: inlineMd(step.text) }));

    choiceBox.hidden = !isChoice;
    if (isChoice) {
      // 每個情境一組按鈕，重畫時沿用同一個元素，焦點才不會跑掉
      const ctl = (choiceCtls[s.id] ||= choiceGroup(s.choice.items, {
        label: s.choice.q, value: choice, onChange: (id) => { st.choice[s.id] = id; save(); render(player.index); },
      }));
      if (!choiceBox.contains(ctl.el)) choiceBox.replaceChildren(h('p', {}, s.choice.q), ctl.el);
    }

    // 分歧步驟還沒選：先顯示選之前的狀態
    const cur = buildRepos(s, i, choice);
    const prev = br ? buildRepos(s, i, null) : i > 0 ? buildRepos(s, i - 1, choice) : {};
    repos.replaceChildren(...REPOS.map((r) => repoBox(r, cur[r.id], diff(prev[r.id], cur[r.id]))));
    curRepos = cur;
    if (sel && !REPOS.some((r) => cur[r.id]?.commits[sel])) sel = null;
    markSel(repos, sel);
    placePick();
    renderPick();

    if (br) msg.say(inlineMd(br.text), br.tone);
    else if (isChoice) msg.say('選一種做法，看三張圖怎麼變。', 'info');
    else msg.say(null);

    const run = runs[s.run];
    const specs = [...(step.show || []), ...(br ? br.show : [])];
    terms.replaceChildren(...(run ? specs.map((sp) => stepTerm(run, sp)).filter(Boolean)
      : [note({ tone: 'warn', text: `讀不到實跑紀錄 runs/${s.run}.json，只顯示 commit 圖。` })]));
  }

  // ---- 點圖上的 commit ----
  const esc = (x) => ctx.lib.escapeHtml(String(x));
  const code = (x) => `<code>${esc(x)}</code>`;

  function pickCommit(id, node) {
    sel = id;
    selRepo = node?.closest('.sh-repo')?.dataset.repo || selRepo;
    markSel(repos, sel);
    placePick();
    renderPick();
  }

  // 有選取時放在點的那張圖（那一步沒有這個 commit 就換一張有的）下方；沒有選取時放在三張圖上方當提示
  function placePick() {
    const ids = [selRepo, ...REPOS.map((r) => r.id)];
    const rid = sel ? ids.find((x) => x && curRepos[x]?.commits[sel]) : null;
    const box = rid ? repos.querySelector(`.sh-repo[data-repo="${rid}"]`) : null;
    if (box) { if (pickInfo.parentNode !== box) box.append(pickInfo); } else if (pickInfo.nextSibling !== repos) repos.before(pickInfo);
  }

  function renderPick() {
    const any = sel && REPOS.map((r) => curRepos[r.id]).find((S) => S?.commits[sel]);
    if (!any) {
      pickInfo.innerHTML = '<p class="sh-pick-hint">點下面任一張圖上的圓點（或用 Tab 移過去按 Enter）：三張圖會一起標出同一個 commit，並在那張圖下方列出它的 parent，以及它在 Mei、遠端、Bob 三邊各是什麼狀態。</p>';
      return;
    }
    const c = any.commits[sel];
    const ps = c.parents;
    const parents = !ps.length ? 'parent：無（第一個 commit）'
      : ps.length === 1 ? `parent：${code(ps[0])}` : ps.map((p, i) => `第 ${i + 1} 個 parent ${code(p)}`).join('、');
    const lines = [`<p><strong>${code(sel)} ${esc(c.msg)}</strong>　${parents}</p>`];
    const items = REPOS.map((r) => {
      const S = curRepos[r.id];
      const f = S ? facts(S, sel) : null;
      const state = !S ? '還沒 clone'
        : !f ? '沒有這個 commit'
          : f.ghost ? '有，但<strong>沒有分支指向</strong>（淡色）'
            : `在 ${f.tips.map(code).join('、')} 的歷史裡`;
      return `<li>${esc(r.label)}：${state}</li>`;
    });
    lines.push(`<ul>${items.join('')}</ul>`);
    // 訊息相同、雜湊不同的 commit：rebase 複製出來的
    const twins = new Map();
    for (const r of REPOS) {
      const S = curRepos[r.id];
      if (!S) continue;
      for (const x of Object.values(S.commits)) if (x.msg === c.msg && x.id !== sel && !twins.has(x.id)) twins.set(x.id, x);
    }
    for (const t of twins.values()) {
      lines.push(`<p>訊息一樣的 ${code(t.id)} 是<strong>另一個 commit</strong>：它的 parent 是 ${t.parents.map((p) => code(p)).join('、') || '無'}，這裡的是 ${c.parents.map((p) => code(p)).join('、') || '無'}。parent 不同，雜湊值就不同——rebase 不是搬動 commit，而是複製出新的。</p>`);
    }
    pickInfo.innerHTML = lines.join('');
  }

  const resume = st.step;
  el.append(h('div', { class: 'sh' }, pickSc.el, head, choiceBox, msg, pickInfo, repos, terms));
  const player = ctx.stepper({ count: sc().steps.length, start: 0, render: (i) => render(i), interval: 3200 });
  pickSc.el.after(player.el);
  player.go(Math.min(resume, sc().steps.length - 1), 'init');
}

export const _logic = { buildRepos, describe, diff, SCENARIOS };
