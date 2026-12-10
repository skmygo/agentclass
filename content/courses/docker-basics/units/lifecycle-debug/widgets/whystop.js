// 容器為什麼停了：三個「一啟動就結束」的真實案例（PostgreSQL 缺密碼、Alpine 沒有前景程式、記憶體超過上限）。
// 讀者先看症狀（docker run 與 docker ps -a），自己挑除錯工具查線索，再下診斷；答對後看修正後的實跑結果。
// 症狀、線索、修正的輸出都取自實跑紀錄 runs/db-exits.json、runs/exits.json；
// 沒有錄到的工具組合（例如對已停止的容器 docker exec）只用文字說明，不顯示輸出。

const CSS = `
.ws { display: grid; gap: .75rem; font-size: .92rem; }
.ws > * { min-width: 0; }
.ws code { font-size: max(.88em, 12px); }
.ws-top { display: flex; flex-wrap: wrap; gap: .5rem .8rem; align-items: center; justify-content: space-between; }
.ws-top .ac-seg { flex-wrap: wrap; }
.ws-top .ac-seg > button { min-height: 36px; padding-inline: .7rem; font-size: .84rem; }
.ws-score { font-size: .85rem; color: var(--ac-fg-muted); }
.ws-score strong { color: var(--ac-fg); }
.ws h4 { margin: 0; font-size: .9rem; }
.ws-sec { display: grid; gap: .45rem; }
.ws-sec > * { min-width: 0; }
.ws-lead { margin: 0; line-height: 1.7; }
.ws-termbox { background: var(--ac-term-bg); border-radius: var(--ac-radius-sm); padding: .3rem 0; min-width: 0; }
.ws-termbox:focus-visible, .ws-term:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.ws-term { margin: 0; padding: .25rem .7rem; color: var(--ac-term-fg); font-family: var(--ac-font-mono); font-size: .78rem; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.ws-term.is-table { white-space: pre; overflow-x: auto; overflow-wrap: normal; }
.ws-term .p { color: var(--ac-term-prompt); }
.ws-term .m { color: var(--ac-term-muted); }
.ws-src { font-size: .78rem; color: var(--ac-fg-muted); margin: 0; }
.ws-status { margin: 0; font-size: .85rem; display: flex; flex-wrap: wrap; gap: .2rem .9rem; }
.ws-tools, .ws-opts { display: grid; gap: .35rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 14rem), 1fr)); }
.ws-tools .ac-btn { font-family: var(--ac-font-mono); font-size: .8rem; min-height: 40px; flex-direction: column; align-items: flex-start; justify-content: center; gap: .1rem; text-align: left; white-space: normal; }
.ws-tools .ac-btn small { display: block; font-family: var(--ac-font-sans); color: var(--ac-fg-muted); font-size: .75rem; font-weight: 400; }
.ws-tools .ac-btn span { display: block; }
.ws-tools .ac-btn.is-used { border-style: dashed; }
.ws-tools .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); box-shadow: inset 0 0 0 1px var(--ac-accent); }
.ws-opts .ac-btn { min-height: 40px; justify-content: flex-start; text-align: left; white-space: normal; font-size: .85rem; }
.ws-opts .ac-btn.is-right { border-color: var(--ac-ok); background: var(--ac-ok-soft); font-weight: 700; }
.ws-opts .ac-btn.is-wrong { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.ws-opts .ac-btn[aria-disabled="true"] { opacity: 1; cursor: default; }
.ws-opts .ac-btn[aria-disabled="true"]:not(.is-right):not(.is-wrong) { opacity: .6; }
.ws-note { margin: 0; padding: .55rem .8rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.7; }
.ws-note.is-key { border-left-color: var(--ac-ok); background: var(--ac-ok-soft); }
.ws-note.is-err { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.ws-note code, .ws-lead code { overflow-wrap: anywhere; }
.ws-empty { color: var(--ac-fg-muted); font-size: .85rem; margin: 0; }
.ws-foot { display: flex; justify-content: flex-end; }
`;

// 除錯工具（每個案例都一樣，讀者自己選）
const TOOLS = [
  { id: 'logs', cmd: 'docker logs', sub: '它結束前說了什麼' },
  { id: 'state', cmd: 'docker inspect（State）', sub: '狀態、結束碼、OOMKilled' },
  { id: 'cmd', cmd: 'docker inspect（Config.Cmd）', sub: '它啟動時跑的是什麼程式' },
  { id: 'exec', cmd: 'docker exec', sub: '進容器裡看看' },
];

// 診斷選項（每個案例都一樣）
const DIAG = [
  '程式啟動時發現設定有問題，自己以錯誤結束',
  '主程式做完事（或沒事可做），正常結束了',
  '用掉的記憶體超過上限，被核心砍掉（OOM）',
  '有人對它下了 `docker stop` 或 `docker kill`',
];

// 案例。rec：[紀錄名, 步驟陣列]；text：沒有錄到時的文字說明
const CASES = [
  {
    name: 'db', title: 'db（PostgreSQL）',
    lead: '照著網路上的教學開一個 PostgreSQL，幾秒後就不見了。',
    symptom: ['db-exits', [1, 3]],
    clue: 'logs',
    tools: {
      logs: { rec: ['db-exits', [4]], say: '找到了：`Database is uninitialized and superuser password is not specified`，要求設定 `POSTGRES_PASSWORD`。程式自己發現設定不完整，印出原因後結束。', key: true },
      state: { rec: ['db-exits', [5]], say: '確認是 `exited`、結束碼 1。1 表示程式自己回報錯誤，但為什麼出錯，要看它印了什麼（logs）。' },
      cmd: { text: '這個案例沒有錄這一步。結束碼是 1，比起「它跑了什麼程式」，先看程式自己說了什麼（logs）更快。' },
      exec: { text: '`docker exec` 是在**執行中**的容器裡再跑一個指令；db 已經停了，進不去。容器停掉之後還查得到的是 logs 和 inspect。' },
    },
    answer: 0,
    why: '結束碼 1 ＋ logs 裡清楚的錯誤訊息：PostgreSQL 映像第一次啟動時要建立資料庫，沒有超級使用者密碼就拒絕繼續。補上 `-e POSTGRES_PASSWORD=…` 重開：',
    fix: ['db-exits', [6, 7, 8]],
  },
  {
    name: 'box', title: 'box（Alpine）',
    lead: '想開一個 Alpine 容器，之後再 `docker exec` 進去玩，結果它一下就停了。（清單裡的 db 是案例 1 修好之後還在跑的 PostgreSQL。）',
    symptom: ['exits', [1, 2]],
    clue: 'cmd',
    tools: {
      logs: { rec: ['exits', [3]], say: '日誌是空的：它什麼都沒說就結束了。沒有錯誤訊息，加上結束碼 0，不像是出錯。' },
      state: { text: '這個案例沒有錄這一步；`docker ps -a` 已經告訴你是 `Exited (0)`。0 表示主程式正常結束，問題比較可能是「它跑的程式本來就會結束」。' },
      cmd: { rec: ['exits', [4]], say: '找到了：映像預設要跑的是 `/bin/sh`。`-d` 在背景跑、沒有終端機可以讀輸入，shell 讀到結尾就結束了。**主程式結束，容器就結束。**', key: true },
      exec: { text: '`docker exec` 只能進執行中的容器；box 已經停了。這正是它想做卻做不到的事。' },
    },
    answer: 1,
    why: '結束碼 0、日誌空白、預設指令是 `/bin/sh`：沒有出錯，只是主程式沒事可做就結束了。給它一個不會結束的主程式，容器就會留下來：',
    fix: ['exits', [5, 6]],
  },
  {
    name: 'hog', title: 'hog（記憶體 32MB）',
    lead: '一個處理資料的容器（這裡用 `--memory 32m` 把記憶體上限設成 32MB，再讓 `tail` 吃下 200MB），在前景跑完，什麼都沒印，結束碼 137。',
    symptom: ['exits', [7]],
    clue: 'state',
    tools: {
      logs: { text: '這個案例沒有錄這一步。前景執行時已經看到了：**一個字都沒印**。被砍掉的程式沒有機會留下遺言，logs 查不到原因。' },
      state: { rec: ['exits', [8]], say: '找到了：`OOMKilled=true`。記憶體用量超過 `--memory` 的上限，被核心的 OOM killer 用 SIGKILL 砍掉，所以結束碼是 137。', key: true },
      cmd: { text: '這個案例沒有錄這一步；它跑的就是 `docker run` 後面寫的 `sh -c \'head -c 200m /dev/zero | tail\'`，指令本身沒寫錯。' },
      exec: { text: '容器已經停了，`docker exec` 進不去。' },
    },
    answer: 2,
    why: '137 ＝ 128 ＋ 9，代表被 SIGKILL 終止。沒人下 `docker kill`、日誌又是空的，就查 `OOMKilled`：是 `true`，被記憶體上限砍掉。修法是調高 `--memory`，或讓程式少用記憶體（`tail` 要把整段沒有換行的資料放進記憶體）。這門課的錄製環境每個容器預設上限是 4GB，這裡是故意設成 32MB。',
    fix: null,
  },
];

export async function mount(el, ctx) {
  const { h, escapeHtml, inlineMd, setupTablist } = ctx.lib;
  const recs = {};
  await Promise.all(['db-exits', 'exits'].map(async (n) => { recs[n] = await ctx.runs(n); }));
  const step = (file, n) => {
    const sp = recs[file] && recs[file].steps[n - 1];
    if (!sp) throw new Error(`實跑紀錄 ${file} 沒有第 ${n} 步`);
    return sp;
  };
  // 先確認所有引用的步驟都在
  for (const c of CASES) {
    for (const r of [c.symptom, c.fix, ...Object.values(c.tools).map((t) => t.rec)]) if (r) r[1].forEach((n) => step(r[0], n));
  }

  el.append(h('style', {}, CSS));
  const md = (t) => inlineMd(t);

  // 狀態：每個案例查過哪些工具、目前看的工具、診斷（第一次的選擇、是否答對過）
  const blank = () => CASES.map(() => ({ used: [], view: null, picks: [], solved: false }));
  let cs = blank();
  let ci = 0;
  {
    const saved = ctx.state.get('v1', null);
    if (saved && Array.isArray(saved.cs) && saved.cs.length === CASES.length) {
      cs = saved.cs.map((x) => ({
        used: Array.isArray(x.used) ? x.used.filter((t) => TOOLS.some((T) => T.id === t)) : [],
        view: TOOLS.some((T) => T.id === x.view) ? x.view : null,
        picks: Array.isArray(x.picks) ? x.picks.filter((p) => Number.isInteger(p) && p >= 0 && p < DIAG.length) : [],
        solved: !!x.solved,
      }));
      if (Number.isInteger(saved.ci) && saved.ci >= 0 && saved.ci < CASES.length) ci = saved.ci;
    }
  }

  // 把一段紀錄畫成終端機：每一步一個 <pre>；docker ps 的表格不換行（框內橫向捲動），其他輸出自動換行
  function termOf(file, steps) {
    const box = h('div', { class: 'ws-termbox' });
    const rows = [];
    for (const n of steps) {
      const sp = step(file, n);
      const out = sp.output.replace(/\n+$/, '');
      const table = /^CONTAINER ID/.test(out);
      box.append(h('pre', {
        class: `ws-term${table ? ' is-table' : ''}`, tabindex: table ? '0' : null,
        html: `<span class="p">$ </span>${escapeHtml(sp.cmd)}\n${out.trim() ? escapeHtml(out) : '<span class="m">（沒有輸出）</span>'}${sp.exit_code !== 0 ? `\n<span class="m">（結束碼 ${sp.exit_code}）</span>` : ''}`,
      }));
      if (table) {
        for (const line of out.split('\n').slice(1)) {
          const cells = line.trim().split(/\s{2,}/);
          if (cells.length >= 6) rows.push([cells[cells.length - 1], cells[4]]);
        }
      }
    }
    if (!rows.length) return box;
    // 窄畫面要橫向捲動才看得到 STATUS：在下面另外列出每個容器的 STATUS
    const frag = document.createDocumentFragment();
    frag.append(box, h('p', { class: 'ws-status' }, h('span', {}, 'STATUS 欄：'),
      rows.map(([name, st]) => h('span', {}, `${name} `, h('code', {}, st)))));
    return frag;
  }
  const srcOf = (file, steps) => h('p', { class: 'ws-src' }, `取自實跑紀錄 runs/${file}.json 第 ${steps.length > 1 ? `${steps[0]}–${steps[steps.length - 1]}` : steps[0]} 步`);

  const caseBtns = CASES.map((c, i) => h('button', { type: 'button' }, `${i + 1}. ${c.name}`));
  const caseBar = h('div', { class: 'ac-seg', 'aria-label': '案例' }, caseBtns);
  const scoreEl = h('div', { class: 'ws-score', 'aria-live': 'polite' });
  const body = h('div', { class: 'ws-body' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--ghost' }, '全部重來');
  el.append(h('div', { class: 'ws' }, h('div', { class: 'ws-top' }, caseBar, scoreEl), body, h('div', { class: 'ws-foot' }, reset)));

  function useTool(id) {
    const x = cs[ci];
    if (!x.used.includes(id)) x.used.push(id);
    x.view = id;
    render();
    const out = body.querySelector('[data-ws-clue]');
    if (out) out.focus();
  }

  function diagnose(i) {
    const x = cs[ci];
    if (x.solved) return;
    x.picks.push(i);
    if (i === CASES[ci].answer) x.solved = true;
    render();
    const v = body.querySelector('[data-ws-verdict]');
    if (v) v.focus();
  }

  function render() {
    const c = CASES[ci];
    const x = cs[ci];
    caseBtns.forEach((b, i) => {
      b.textContent = `${i + 1}. ${CASES[i].name}${cs[i].solved ? ' ✓' : ''}`;
      b.setAttribute('aria-label', `案例 ${i + 1}：${CASES[i].title}${cs[i].solved ? '（已解決）' : ''}`);
    });
    const solved = cs.filter((s) => s.solved).length;
    const first = cs.filter((s, i) => s.picks.length && s.picks[0] === CASES[i].answer).length;
    scoreEl.innerHTML = `解決 <strong>${solved}</strong>／${CASES.length}・一次就診斷正確 <strong>${first}</strong>`;

    body.textContent = '';
    const sec = (title, ...kids) => h('section', { class: 'ws-sec' }, h('h4', {}, title), ...kids);

    // 1. 症狀
    body.append(h('div', { class: 'ws' },
      sec('症狀', h('p', { class: 'ws-lead', html: md(c.lead) }), termOf(...c.symptom), srcOf(...c.symptom)),

      // 2. 查線索
      sec('查線索：你要先用哪個工具？',
        h('div', { class: 'ws-tools', role: 'group', 'aria-label': '除錯工具' }, TOOLS.map((t) => h('button', {
          type: 'button',
          class: `ac-btn${x.used.includes(t.id) ? ' is-used' : ''}`,
          'aria-pressed': x.view === t.id ? 'true' : 'false',
          onclick: () => useTool(t.id),
        }, h('span', {}, `${t.cmd}${x.used.includes(t.id) ? '（查過）' : ''}`), h('small', {}, t.sub)))),
        clueView(c, x)),

      // 3. 診斷
      sec('診斷：它為什麼停了？',
        h('div', { class: 'ws-opts', role: 'group', 'aria-label': '診斷選項' }, DIAG.map((d, i) => {
          const picked = x.picks.includes(i);
          const cls = picked ? (i === c.answer ? ' is-right' : ' is-wrong') : (x.solved && i === c.answer ? ' is-right' : '');
          return h('button', {
            type: 'button', class: `ac-btn${cls}`,
            'aria-disabled': x.solved ? 'true' : null,
            onclick: () => diagnose(i),
            html: md(d) + (picked && i !== c.answer ? '（不是）' : ''),
          });
        })),
        verdictView(c, x))));
    ctx.state.set('v1', { cs, ci });
  }

  function clueView(c, x) {
    if (!x.view) return h('p', { class: 'ws-empty' }, '還沒查。挑一個工具，看它告訴你什麼。');
    const t = c.tools[x.view];
    const tool = TOOLS.find((T) => T.id === x.view);
    const wrap = h('div', { class: 'ws-sec', tabindex: '-1', 'data-ws-clue': '', 'aria-label': `${tool.cmd} 的結果` });
    if (t.rec) {
      wrap.append(termOf(...t.rec), srcOf(...t.rec));
      wrap.append(h('p', { class: `ws-note${t.key ? ' is-key' : ''}`, html: md(t.say) }));
    } else {
      wrap.append(h('p', { class: 'ws-note', html: md(t.text) }));
    }
    return wrap;
  }

  function verdictView(c, x) {
    if (!x.picks.length) return h('p', { class: 'ws-empty' }, '查到線索之後再選；也可以先憑症狀猜一個。');
    const wrap = h('div', { class: 'ws-sec', tabindex: '-1', 'data-ws-verdict': '' });
    if (!x.solved) {
      const tip = x.used.includes(c.clue) ? '回頭看看你查到的線索。' : `還沒用到關鍵的工具：試試「${TOOLS.find((T) => T.id === c.clue).cmd}」。`;
      wrap.append(h('p', { class: 'ws-note is-err', html: md(`不是這個。${tip}`) }));
      return wrap;
    }
    wrap.append(h('p', { class: 'ws-note is-key', html: md(`${x.picks.length === 1 ? '一次就答對。' : '答對了。'}${c.why}`) }));
    if (c.fix) wrap.append(termOf(...c.fix), srcOf(...c.fix));
    const next = cs.findIndex((s, i) => !s.solved && i !== ci);
    if (next >= 0) wrap.append(h('div', {}, h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => { tabs.select(next, { focus: true }); } }, `下一個案例：${CASES[next].title}`)));
    return wrap;
  }

  const tabs = setupTablist(caseBar, caseBtns, null, (i) => { ci = i; render(); });
  tabs.select(ci, { silent: true });
  reset.addEventListener('click', () => { cs = blank(); tabs.select(0, { silent: true }); ci = 0; render(); }, { signal: ctx.signal });
  render();
}
