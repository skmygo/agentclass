// 「改一行，看哪些層要重建」：Dockerfile 建置快取模擬器。
// 讀者選 Dockerfile 寫法（直覺／調整順序）、有沒有 .dockerignore、這次改了什麼，
// 先替每個建置步驟猜 CACHED 或重做，再按 docker build 揭曉，並說明從哪一步開始失效、為什麼。
// 規則照 BuildKit：每一步的快取鍵＝前一步的結果＋這一步的指令文字＋（COPY）複製進來的檔案內容；
// 某一步重做，它後面的每一步都重做。EXPOSE、CMD 只寫進映像設定，不是建置步驟。
// 有實跑紀錄的組合（runs/bad-order、good-order、dockerignore）用 ctx.runs 讀出那一次建置的真實輸出與耗時；
// 其他組合標示「依規則推算，未實跑」，不產生假的終端機輸出。

const CSS = `
.dc { display: grid; gap: .8rem; font-size: .92rem; }
.dc-ctl { display: grid; gap: .6rem; padding: .65rem .75rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.dc-field { display: grid; gap: .3rem; min-width: 0; }
.dc-lbl { font-size: .8rem; font-weight: 600; color: var(--ac-fg-muted); }
.dc-seg { display: flex; flex-wrap: wrap; gap: .35rem; }
.dc .ac-btn { min-height: 36px; }
.dc-seg .ac-btn { font-size: .84rem; }
.dc-seg .ac-btn code { background: none; padding: 0; color: inherit; font-size: .8rem; }
.dc-seg .ac-btn[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); }
.dc-chk { display: flex; gap: .5rem; align-items: center; min-height: 36px; cursor: pointer; font-size: .88rem; line-height: 1.5; }
.dc-chk input { width: 1.1rem; height: 1.1rem; margin: 0; accent-color: var(--ac-accent); flex: none; }
.dc-chk code { font-size: .82rem; }
.dc select { min-height: 36px; padding: 0 .5rem; font: inherit; font-size: .88rem; background: var(--ac-bg-elev); color: var(--ac-fg); border: 1px solid var(--ac-border-strong); border-radius: 6px; width: 100%; max-width: 26rem; box-sizing: border-box; }
.dc select:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.dc-src { margin: 0; font-size: .82rem; color: var(--ac-fg-muted); }
.dc-src .dot { font-weight: 700; }
.dc-src.is-real .dot { color: var(--ac-ok); }
.dc-files { display: grid; gap: .35rem; }
.dc-chips { display: flex; flex-wrap: wrap; gap: .3rem; }
.dc-file { display: inline-flex; gap: .35rem; align-items: baseline; padding: .15rem .5rem; border: 1px solid var(--ac-border-strong); border-radius: 5px; background: var(--ac-bg-elev); }
.dc-file code { font-size: .8rem; background: none; padding: 0; }
.dc-file small { font-size: .75rem; color: var(--ac-fg-muted); }
.dc-file.is-changed { border-color: var(--ac-mark); background: var(--ac-mark-soft); }
.dc-file.is-changed small { color: var(--ac-mark); font-weight: 700; }
.dc-file.is-out { border-style: dashed; background: transparent; }
.dc-file.is-out code { text-decoration: line-through; color: var(--ac-fg-muted); }
.dc-ctxline { margin: 0; font-size: .8rem; color: var(--ac-fg-muted); }
.dc-ctxline code { font-size: .78rem; }
.dc-stack { display: grid; gap: .3rem; }
.dc-stack-h { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .2rem .8rem; font-size: .8rem; color: var(--ac-fg-muted); }
.dc-stack-h b { color: var(--ac-fg); }
.dc-row { display: grid; grid-template-columns: 3.2rem minmax(0, 1fr) auto; grid-template-areas: "n code act" "n why why"; gap: .3rem .6rem; align-items: center; padding: .45rem .6rem; border: 1px solid var(--ac-border-strong); border-left-width: 4px; border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.dc-row .n { grid-area: n; align-self: start; font-size: .75rem; line-height: 1.3; color: var(--ac-fg-muted); }
.dc-row .n b { display: block; font-family: var(--ac-font-mono); font-weight: 600; color: var(--ac-fg); }
.dc-row .code { grid-area: code; min-width: 0; display: grid; gap: .15rem; }
.dc-row .code code { font-family: var(--ac-font-mono); font-size: .84rem; background: none; padding: 0; overflow-wrap: anywhere; }
.dc-row .code del { font-family: var(--ac-font-mono); font-size: .78rem; color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.dc-row .code small { font-size: .75rem; color: var(--ac-fg-muted); }
.dc-row .code ins { text-decoration: none; font-size: .75rem; font-weight: 700; color: var(--ac-mark); }
.dc-row .act { grid-area: act; display: flex; flex-wrap: wrap; gap: .35rem; align-items: center; justify-content: flex-end; }
.dc-row .why { grid-area: why; margin: 0; font-size: .84rem; line-height: 1.6; }
.dc-row .why:empty { display: none; }
.dc-row .why .real { display: block; margin-top: .1rem; font-size: .8rem; color: var(--ac-fg-muted); }
.dc-row .why .real code { font-size: .78rem; }
.dc-row.is-cfg { border-style: dashed; border-left-width: 1px; background: transparent; }
.dc-row.is-cfg .tag { font-size: .75rem; color: var(--ac-fg-muted); padding: .1rem .4rem; border: 1px dashed var(--ac-border-strong); border-radius: 4px; white-space: nowrap; }
.dc-row.is-cached { border-left-color: var(--ac-ok); }
.dc-row.is-redo { border-left-color: var(--ac-warn); background: var(--ac-warn-soft); }
.dc-row.is-cfg.is-touched { border-color: var(--ac-mark); }
.dc-g { display: inline-flex; gap: .3rem; }
.dc-g .ac-btn { font-size: .8rem; padding-inline: .6rem; min-width: 4.6rem; }
.dc-g .ac-btn[aria-pressed="true"].g-cached { background: var(--ac-ok); border-color: var(--ac-ok); color: var(--ac-bg-elev); font-weight: 700; }
.dc-g .ac-btn[aria-pressed="true"].g-redo { background: var(--ac-warn); border-color: var(--ac-warn); color: var(--ac-bg-elev); font-weight: 700; }
.dc-ans { display: inline-flex; flex-wrap: wrap; gap: .35rem; align-items: center; justify-content: flex-end; font-size: .8rem; }
.dc-badge { display: inline-flex; align-items: center; gap: .25rem; padding: .15rem .5rem; border-radius: 999px; font-weight: 700; font-size: .8rem; border: 1px solid currentColor; white-space: nowrap; }
.dc-badge.b-cached { color: var(--ac-ok); background: var(--ac-ok-soft); }
.dc-badge.b-redo { color: var(--ac-warn); background: var(--ac-bg-elev); }
.dc-mine { color: var(--ac-fg-muted); white-space: nowrap; }
.dc-mine.ok { color: var(--ac-ok); }
.dc-mine.bad { color: var(--ac-danger); }
.dc-break { display: flex; align-items: center; gap: .5rem; margin: .15rem 0; color: var(--ac-mark); font-size: .8rem; font-weight: 700; }
.dc-break::before, .dc-break::after { content: ""; flex: 1; border-top: 2px dashed var(--ac-mark); }
.dc-btns { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.dc-btns .ac-btn--primary { font-family: var(--ac-font-mono); }
.dc-hint { margin: 0; font-size: .82rem; color: var(--ac-fg-muted); }
.dc-out { display: grid; gap: .45rem; padding: .6rem .8rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.7; }
.dc-out:empty { display: none; }
.dc-out p { margin: 0; }
.dc-score { font-size: 1.05rem; font-weight: 700; }
.dc-score .num { font-family: var(--ac-font-mono); font-size: 1.2rem; }
.dc-real { display: grid; gap: .35rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .55rem .7rem; }
.dc-real:empty { display: none; }
.dc-real h4 { margin: 0; font-size: .88rem; }
.dc-real p { margin: 0; font-size: .84rem; color: var(--ac-fg-muted); line-height: 1.6; }
.dc-real pre { margin: 0; padding: .5rem .65rem; background: var(--ac-term-bg); color: var(--ac-term-fg); border-radius: 6px; font-family: var(--ac-font-mono); font-size: .78rem; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.dc-real pre .p { color: var(--ac-term-prompt); }
.dc-real pre .m { color: var(--ac-term-muted); }
.dc-real pre .c { color: var(--ac-ansi-2); }
.dc-real pre .d { color: var(--ac-ansi-3); }
.dc-jump { display: flex; flex-wrap: wrap; gap: .3rem; }
.dc-jump .ac-btn { font-size: .78rem; }
.dc-anim .dc-row { transition: background-color .3s, border-color .3s; }
.dc-anim .dc-row.is-wait .dc-ans, .dc-anim .dc-row.is-wait .why { opacity: 0; }
.dc-anim .dc-row .dc-ans, .dc-anim .dc-row .why { transition: opacity .25s; }
@container (max-width: 560px) {
  .dc-row { grid-template-columns: 2.6rem minmax(0, 1fr); grid-template-areas: "n code" "act act" "why why"; }
  .dc-row .act, .dc-ans { justify-content: flex-start; }
  .dc-g { flex: 1; }
  .dc-g .ac-btn { flex: 1; }
}
`;

// Dockerfile 的每一行。kind：from（基底）、run（看指令文字＋前一步）、copy（再加上複製進來的檔案內容）、cfg（映像設定，不是建置步驟）
const LINES = {
  from: { text: 'FROM python:3.13-slim', alt: 'FROM python:3.14-slim', kind: 'from', what: '基底映像（python:3.13-slim 本身就是好幾層）' },
  workdir: { text: 'WORKDIR /app', kind: 'run', what: '建立並切換到 /app' },
  copyReq: { text: 'COPY requirements.txt .', kind: 'copy', src: ['requirements.txt'], what: '只複製依賴清單' },
  pip: { text: 'RUN pip install --no-cache-dir -r requirements.txt', kind: 'run', what: '安裝 Flask 與它的依賴' },
  copyAll: { text: 'COPY . .', kind: 'copy', src: null, what: '複製整個專案目錄' },
  expose: { text: 'EXPOSE 8000', kind: 'cfg', what: '標註程式聽 8000 埠' },
  cmd: { text: 'CMD ["python", "app.py"]', alt: 'CMD ["python", "-u", "app.py"]', kind: 'cfg', what: '容器啟動時預設執行的指令' },
};
const ORDERS = {
  bad: { label: '直覺：先', code: 'COPY . .', ids: ['from', 'workdir', 'copyAll', 'pip', 'expose', 'cmd'] },
  good: { label: '調整順序：先', code: 'COPY requirements.txt', ids: ['from', 'workdir', 'copyReq', 'pip', 'copyAll', 'expose', 'cmd'] },
};
// docker history（runs/bad-order.json 第 5 步）的層大小；WORKDIR、EXPOSE、CMD 在兩種寫法都是 0B
const SIZES = {
  bad: { workdir: '0B', copyAll: '520B', pip: '13.1MB', expose: '0B', cmd: '0B' },
  good: { workdir: '0B', expose: '0B', cmd: '0B' },
};
const FILES = ['app.py', 'requirements.txt', 'README.md', '.env', 'Dockerfile'];
// .dockerignore 的內容（PLAN 附錄）：.env、.git、__pycache__/、Dockerfile、.dockerignore、README.md
const EXCLUDED = new Set(['.env', 'Dockerfile', 'README.md', '.dockerignore']);
const CHANGES = [
  ['none', '什麼都不改，再建置一次'],
  ['app', '改 app.py（首頁文字改一個字）'],
  ['readme', '改 README.md（加一行說明）'],
  ['req', '改 requirements.txt（釘死 Flask 版本）'],
  ['cmd', '改 Dockerfile 的 CMD'],
  ['from', '把 FROM 換成 python:3.14-slim'],
];
const CHANGED_FILE = { none: null, app: 'app.py', readme: 'README.md', req: 'requirements.txt', cmd: 'Dockerfile', from: 'Dockerfile' };

// 有實跑紀錄的組合：寫法｜有無 .dockerignore｜改動 → [紀錄檔, 第幾步]
const REAL = {
  'bad|0|none': ['bad-order', 2],
  'bad|0|app': ['bad-order', 3],
  'bad|0|readme': ['bad-order', 4],
  'good|0|app': ['good-order', 2],
  'good|0|readme': ['good-order', 3],
  'good|0|req': ['good-order', 4],
  'good|1|readme': ['dockerignore', 5],
};
const JUMPS = [
  ['bad', false, 'none', '直覺＋不改'],
  ['bad', false, 'app', '直覺＋改 app.py'],
  ['bad', false, 'readme', '直覺＋改 README'],
  ['good', false, 'app', '調整順序＋改 app.py'],
  ['good', false, 'readme', '調整順序＋改 README'],
  ['good', false, 'req', '調整順序＋改 requirements'],
  ['good', true, 'readme', '調整順序＋.dockerignore＋改 README'],
];
const RUN_FILES = ['bad-order', 'good-order', 'dockerignore'];

const keyOf = (s) => `${s.order}|${s.ignore ? 1 : 0}|${s.change}`;
const list = (a) => a.join('、');

function fmtMs(ms) {
  const v = Number(ms);
  if (!Number.isFinite(v)) return '';
  return v < 1000 ? `${Math.round(v)} ms` : `${(v / 1000).toFixed(2)} 秒`;
}

// 依 BuildKit 的快取規則推算每一行的結果
function simulate(order, ignore, change) {
  const ctxFiles = FILES.filter((f) => !(ignore && EXCLUDED.has(f)));
  const changed = CHANGED_FILE[change];
  const rows = [];
  let k = 0;
  let broken = null; // 第一個重做的步驟
  let prev = null; // 前一個建置步驟
  const nBuild = ORDERS[order].ids.filter((id) => LINES[id].kind !== 'cfg').length;
  ORDERS[order].ids.forEach((id, i) => {
    const L = LINES[id];
    const row = { id, line: i + 1, kind: L.kind, text: L.text, old: null, what: L.what };
    if ((change === 'from' && id === 'from') || (change === 'cmd' && id === 'cmd')) { row.old = L.text; row.text = L.alt; }
    if (L.kind === 'cfg') {
      row.touched = change === 'cmd' && id === 'cmd';
      if (row.touched) {
        row.reason = ignore
          ? 'CMD 改了，但它只是映像設定：建置步驟一個都不用重做，只會得到一個設定不同的新映像。'
          : 'CMD 本身只是映像設定，不會讓任何步驟重做；上面 COPY . . 會重做，是因為 Dockerfile 這個檔案被複製進映像了。';
      } else {
        row.reason = '映像設定，不是建置步驟（BuildKit 輸出裡沒有它，docker history 裡是 0B）。';
      }
      rows.push(row);
      return;
    }
    k += 1;
    row.k = k;
    row.n = nBuild;
    if (broken) {
      row.status = 'redo';
      row.reason = id === 'pip' && prev === broken && change !== 'req'
        ? `前一步 ${prev.text} 重做了，這一步的起點不一樣——requirements.txt 明明沒變，pip install 也得整個重跑。`
        : '前一步重做了，這一步的起點不一樣，快取不能用。';
    } else if (L.kind === 'from') {
      if (change === 'from') {
        row.status = 'redo';
        row.first = true;
        row.reason = '指令文字變了：基底從 python:3.13-slim 換成 python:3.14-slim，上面每一步都得在新基底上重來。';
      } else {
        row.status = 'cached';
        row.reason = '基底沒換，直接用本機已有的 python:3.13-slim。實際輸出是 DONE 0.0s 而不是 CACHED（FROM 不是建置出來的），但同樣沒有重做任何事。';
      }
    } else if (L.kind === 'copy') {
      const inputs = L.src || ctxFiles;
      if (changed && inputs.includes(changed)) {
        row.status = 'redo';
        row.first = true;
        if (changed === 'Dockerfile') {
          row.reason = 'Dockerfile 本身也在專案目錄裡、會被 COPY . . 複製進映像；改了它的內容，這一步的輸入就變了。';
        } else if (L.src) {
          row.reason = `這一步複製的 ${changed} 內容變了。`;
        } else {
          row.reason = `這一步複製整個專案目錄（${list(inputs)}），其中 ${changed} 的內容變了。`;
        }
      } else {
        row.status = 'cached';
        if (L.src) {
          row.reason = `只複製 ${list(L.src)}，它沒變${changed ? `（改的是 ${changed}，跟這一步無關）` : ''}。`;
        } else if (changed && ignore && EXCLUDED.has(changed)) {
          row.reason = `${changed} 被 .dockerignore 排除，根本沒送進建置；複製進來的 ${list(inputs)} 都沒變。`;
        } else {
          row.reason = `複製進來的檔案（${list(inputs)}）內容都沒變。`;
        }
      }
    } else {
      row.status = 'cached';
      row.reason = id === 'pip'
        ? '指令文字沒變、前一步也沒變。RUN 只比對指令文字，不會去看檔案或網路上有沒有新版套件。'
        : '指令文字沒變、前一步也沒變。';
    }
    if (row.status === 'redo' && !broken) broken = row;
    prev = row;
    rows.push(row);
  });
  const build = rows.filter((r) => r.kind !== 'cfg');
  return { rows, build, first: broken, redo: build.filter((r) => r.status === 'redo').length, pip: build.find((r) => r.id === 'pip').status === 'redo' };
}

// 從 BuildKit 輸出擷取 [k/n] 步驟與它的結果行（照原輸出順序），以及建置內容（build context）那幾行
function parseBuild(out) {
  const lines = String(out || '').split('\n');
  const steps = new Map();
  let ctxNum = null;
  for (const ln of lines) {
    let m = ln.match(/^#(\d+) \[(\d+)\/(\d+)\] (.*)$/);
    if (m) { steps.set(m[1], { num: m[1], k: Number(m[2]), n: Number(m[3]), text: m[4], result: null }); continue; }
    m = ln.match(/^#(\d+) \[internal\] load build context$/);
    if (m) { ctxNum = m[1]; continue; }
    m = ln.match(/^#(\d+) (CACHED|DONE \d+(?:\.\d+)?s|ERROR.*)$/);
    if (m && steps.has(m[1])) steps.get(m[1]).result = m[2];
  }
  const keep = (ln) => {
    const m = ln.match(/^#(\d+) /);
    if (!m) return false;
    if (m[1] === ctxNum) return true;
    return steps.has(m[1]) && /^#\d+ (\[\d+\/\d+\] |CACHED$|DONE |ERROR)/.test(ln);
  };
  const shown = [];
  let skipped = 0;
  for (const ln of lines) {
    if (keep(ln)) {
      if (skipped) shown.push({ t: `   ⋮（省略 ${skipped} 行）`, cls: 'm' });
      skipped = 0;
      shown.push({ t: ln, cls: / CACHED$/.test(ln) ? 'c' : '' });
    } else if (shown.length && ln.trim()) {
      skipped += 1;
    }
  }
  const byK = new Map();
  for (const st of steps.values()) byK.set(st.k, st);
  return { byK, shown };
}

export function mount(el, ctx) {
  const { h, inlineMd } = ctx.lib;
  el.append(h('style', {}, CSS));

  // ---- 狀態
  const saved = ctx.state.get('s', null);
  const st = { order: 'bad', ignore: false, change: 'app', guesses: {}, revealed: false };
  if (saved && ORDERS[saved.order] && CHANGED_FILE[saved.change] !== undefined) {
    Object.assign(st, { order: saved.order, ignore: !!saved.ignore, change: saved.change, guesses: saved.guesses || {}, revealed: !!saved.revealed });
  }
  const save = () => ctx.state.set('s', st);

  // ---- 實跑紀錄（讀不到只是少了「真實輸出」這一塊）
  const runs = {};
  let runsState = 'loading';
  let stats = null;
  const loadRuns = Promise.all(RUN_FILES.map(async (n) => {
    try { runs[n] = await ctx.runs(n); } catch { runs[n] = null; }
  })).then(() => {
    runsState = RUN_FILES.every((n) => runs[n]) ? 'ok' : 'partial';
    stats = buildStats();
  });

  // 所有實跑的 docker build：pip install 那一步的秒數、整個指令的耗時（分成有沒有重跑 pip）
  function buildStats() {
    const pipSecs = [];
    const withPip = [];
    const noPip = [];
    for (const n of RUN_FILES) {
      for (const s of (runs[n] && runs[n].steps) || []) {
        if (!/^docker build /.test(s.cmd) || s.exit_code !== 0) continue;
        const { byK } = parseBuild(s.output);
        const pip = [...byK.values()].find((x) => /^RUN pip install/.test(x.text));
        if (!pip || !pip.result) continue;
        if (pip.result.startsWith('DONE')) { pipSecs.push(parseFloat(pip.result.slice(5))); withPip.push(s.duration_ms); } else noPip.push(s.duration_ms);
      }
    }
    const range = (a, f) => (a.length ? `${f(Math.min(...a))}～${f(Math.max(...a))}` : null);
    return {
      pip: range(pipSecs, (v) => `${v.toFixed(1)} 秒`), pipN: pipSecs.length,
      withPip: range(withPip, fmtMs), withPipN: withPip.length,
      noPip: range(noPip, fmtMs), noPipN: noPip.length,
    };
  }

  // ---- 控制項
  const orderBtns = Object.entries(ORDERS).map(([k, o]) => h('button', {
    type: 'button', class: 'ac-btn', 'aria-pressed': 'false', 'data-k': k,
    onclick: () => { if (st.order !== k) { st.order = k; resetGuesses(); rebuild(); } },
  }, `${o.label} `, h('code', {}, o.code)));
  const ignoreBox = h('input', { type: 'checkbox' });
  ignoreBox.addEventListener('change', () => { st.ignore = ignoreBox.checked; resetGuesses(); rebuild(); });
  const changeSel = h('select', { class: 'dc-sel' }, ...CHANGES.map(([v, t]) => h('option', { value: v }, t)));
  changeSel.addEventListener('change', () => { st.change = changeSel.value; resetGuesses(); rebuild(); });
  const srcLine = h('p', { class: 'dc-src' });

  const ctl = h('div', { class: 'dc-ctl' },
    h('div', { class: 'dc-field', role: 'group', 'aria-label': 'Dockerfile 寫法' },
      h('span', { class: 'dc-lbl', 'aria-hidden': 'true' }, 'Dockerfile 寫法'),
      h('div', { class: 'dc-seg' }, ...orderBtns)),
    h('label', { class: 'dc-chk' }, ignoreBox, h('span', {}, '專案裡有 ', h('code', {}, '.dockerignore'), '（排除 .env、Dockerfile、README.md…）')),
    h('label', { class: 'dc-field' }, h('span', { class: 'dc-lbl' }, '這次的改動'), changeSel),
    srcLine);

  const chips = h('div', { class: 'dc-chips', role: 'list', 'aria-label': '專案目錄裡的檔案' });
  const ctxLine = h('p', { class: 'dc-ctxline' });
  const files = h('div', { class: 'dc-files' },
    h('span', { class: 'dc-lbl' }, '專案目錄（docker build 的「.」）'), chips, ctxLine);


  const stackHead = h('div', { class: 'dc-stack-h' },
    h('span', {}, h('b', {}, 'Dockerfile'), '：由上往下＝建置順序 [1/n] → [n/n]'),
    h('span', {}, 'docker history 的方向相反（最後一步在最上面）'));
  const stack = h('div', { class: 'dc-stack' });

  const buildBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' }, 'docker build -t hello-web .');
  const againBtn = h('button', { type: 'button', class: 'ac-btn' }, '再猜一次');
  const nextBtn = h('button', { type: 'button', class: 'ac-btn' }, '換一題');
  const hint = h('p', { class: 'dc-hint' });
  const out = h('div', { class: 'dc-out', 'aria-live': 'polite' });
  const real = h('div', { class: 'dc-real' });

  el.append(h('div', { class: `dc${ctx.reducedMotion ? '' : ' dc-anim'}` },
    ctl, files, h('div', { class: 'dc-stack-wrap' }, stackHead, stack),
    h('div', { class: 'dc-btns' }, buildBtn, againBtn, nextBtn), hint, out, real));

  // ---- 計時器（揭曉動畫）
  let timers = [];
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

  let sim = null;
  let rowEls = {};

  function resetGuesses() { st.guesses = {}; st.revealed = false; }

  // 選項改變：重畫控制項狀態、專案目錄、每一行
  function rebuild() {
    clearTimers();
    sim = simulate(st.order, st.ignore, st.change);
    orderBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === st.order)));
    ignoreBox.checked = st.ignore;
    changeSel.value = st.change;
    const rk = REAL[keyOf(st)];
    srcLine.className = `dc-src${rk ? ' is-real' : ''}`;
    srcLine.textContent = '';
    srcLine.append(h('span', { class: 'dot', 'aria-hidden': 'true' }, rk ? '● ' : '○ '),
      rk ? `這個組合有實跑紀錄（${rk[0]}.json 第 ${rk[1]} 步），揭曉時附上真實輸出。` : '這個組合沒有實跑，揭曉時依規則推算。');

    // 專案目錄
    chips.textContent = '';
    const all = st.ignore ? [...FILES, '.dockerignore'] : FILES;
    const changed = CHANGED_FILE[st.change];
    for (const f of all) {
      const isOut = st.ignore && EXCLUDED.has(f);
      const isCh = f === changed;
      const tags = [isCh ? '改過' : null, isOut ? '排除' : null].filter(Boolean).join('・');
      chips.append(h('span', { class: `dc-file${isCh ? ' is-changed' : ''}${isOut ? ' is-out' : ''}`, role: 'listitem' },
        h('code', {}, f), tags ? h('small', {}, tags) : null));
    }
    const sent = FILES.filter((f) => !(st.ignore && EXCLUDED.has(f)));
    ctxLine.textContent = '';
    ctxLine.append('送進建置、', h('code', {}, 'COPY . .'), ' 看得到的檔案：', h('code', {}, list(sent)));

    // Dockerfile 的每一行
    stack.textContent = '';
    rowEls = {};
    for (const r of sim.rows) {
      const isCfg = r.kind === 'cfg';
      const size = isCfg ? null : SIZES[st.order][r.id];
      const n = h('div', { class: 'n' }, h('b', {}, isCfg ? '設定' : `[${r.k}/${r.n}]`), `第 ${r.line} 行`);
      const code = h('div', { class: 'code' },
        h('code', {}, r.text),
        r.old ? h('del', {}, r.old) : null,
        r.old ? h('ins', {}, '這一行改過') : null,
        h('small', {}, size ? `${r.what}・${size}` : r.what));
      const act = h('div', { class: 'act' });
      const why = h('p', { class: 'why' });
      const root = h('div', { class: `dc-row${isCfg ? ' is-cfg' : ''}${r.touched ? ' is-touched' : ''}` }, n, code, act, why);
      const els = { root, act, why, r };
      if (isCfg) {
        act.append(h('span', { class: 'tag' }, '不是建置步驟・0B'));
      } else {
        const bC = h('button', { type: 'button', class: 'ac-btn g-cached', 'aria-pressed': 'false' }, 'CACHED');
        const bR = h('button', { type: 'button', class: 'ac-btn g-redo', 'aria-pressed': 'false' }, '重做');
        bC.addEventListener('click', () => guess(r.id, 'cached'));
        bR.addEventListener('click', () => guess(r.id, 'redo'));
        els.g = h('div', { class: 'dc-g', role: 'group', 'aria-label': `預測第 ${r.line} 行 ${r.text}` }, bC, bR);
        els.bC = bC;
        els.bR = bR;
        els.ans = h('div', { class: 'dc-ans' });
        act.append(els.g, els.ans);
      }
      if (r.first) els.brk = h('div', { class: 'dc-break' }, '▼ 從這一步開始失效，它和後面每一步都重做');
      rowEls[r.id] = els;
      stack.append(root);
    }
    paint(false);
    save();
  }

  function progressHint() {
    const done = sim.build.filter((r) => st.guesses[r.id]).length;
    if (!done) return '先替每個建置步驟選 CACHED（沿用上次的結果）或重做，再按 docker build。';
    return done < sim.build.length
      ? `已預測 ${done}／${sim.build.length} 步。`
      : `${sim.build.length} 步都猜好了，按 docker build 看結果。`;
  }

  function guess(id, v) {
    if (st.revealed) return;
    if (st.guesses[id] === v) delete st.guesses[id]; else st.guesses[id] = v;
    const e = rowEls[id];
    e.bC.setAttribute('aria-pressed', String(st.guesses[id] === 'cached'));
    e.bR.setAttribute('aria-pressed', String(st.guesses[id] === 'redo'));
    hint.textContent = progressHint();
    save();
  }

  // 揭曉一行：結果徽章、猜對沒、原因、實跑輸出的那一行
  function showRow(e) {
    e.root.classList.remove('is-wait');
    e.root.classList.add(`is-${e.r.status}`);
    if (e.brk) e.root.before(e.brk);
  }

  // 依目前狀態更新每一行（揭曉前：預測按鈕；揭曉後：結果、原因、實跑輸出）
  function paint(animate) {
    clearTimers();
    const rk = REAL[keyOf(st)];
    const realStep = rk && runs[rk[0]] ? runs[rk[0]].steps[rk[1] - 1] : null;
    const parsed = realStep ? parseBuild(realStep.output) : null;
    const seq = [];
    for (const r of sim.rows) {
      const e = rowEls[r.id];
      e.why.textContent = '';
      if (e.brk) e.brk.remove();
      if (r.kind === 'cfg') {
        if (st.revealed) e.why.append(r.reason);
        continue;
      }
      const g = st.guesses[r.id];
      e.bC.setAttribute('aria-pressed', String(g === 'cached'));
      e.bR.setAttribute('aria-pressed', String(g === 'redo'));
      e.g.hidden = st.revealed;
      e.ans.hidden = !st.revealed;
      e.root.classList.remove('is-cached', 'is-redo', 'is-wait');
      e.ans.textContent = '';
      if (!st.revealed) continue;
      const ok = g === r.status;
      const fromSame = r.kind === 'from' && r.status === 'cached';
      e.ans.append(
        h('span', { class: `dc-mine${g ? (ok ? ' ok' : ' bad') : ''}` },
          g ? `你猜 ${g === 'cached' ? 'CACHED' : '重做'}・${ok ? '✓ 對' : '✗ 錯'}` : '沒猜'),
        h('span', { class: `dc-badge ${r.status === 'cached' ? 'b-cached' : 'b-redo'}` },
          r.status === 'cached' ? (fromSame ? '✓ 沿用' : '✓ CACHED') : '↻ 重做'));
      e.why.append(r.reason);
      const s = parsed && parsed.byK.get(r.k);
      if (s && s.result) e.why.append(h('span', { class: 'real' }, '實跑輸出：', h('code', {}, `#${s.num} ${s.result}`)));
      seq.push(e);
    }
    againBtn.hidden = !st.revealed;
    hint.textContent = st.revealed ? '' : progressHint();
    if (st.revealed && animate && !ctx.reducedMotion) {
      out.textContent = '';
      real.textContent = '';
      seq.forEach((e) => e.root.classList.add('is-wait'));
      seq.forEach((e, i) => timers.push(setTimeout(() => showRow(e), 220 * (i + 1))));
      timers.push(setTimeout(() => { timers = []; renderResult(); }, 220 * (seq.length + 1)));
    } else {
      seq.forEach(showRow);
      renderResult();
    }
  }

  function renderResult() {
    out.textContent = '';
    real.textContent = '';
    if (!st.revealed) return;
    const correct = sim.build.filter((r) => st.guesses[r.id] === r.status).length;
    const blank = sim.build.filter((r) => !st.guesses[r.id]).length;
    out.append(h('p', { class: 'dc-score' }, '你猜對 ', h('span', { class: 'num' }, `${correct}／${sim.build.length}`), ' 步',
      blank ? h('span', { class: 'dc-mine' }, `（${blank} 步沒猜）`) : null));
    if (!sim.first) {
      let why = '這次的改動沒有碰到任何一步的輸入。';
      if (st.change === 'none') why = '什麼都沒改，每一步的快取鍵都和上次一樣。';
      else if (st.change === 'readme' && st.ignore) why = 'README.md 被 .dockerignore 排除，改它不會改到任何一步的輸入。';
      else if (st.change === 'cmd' && st.ignore) why = 'CMD 只是映像設定，Dockerfile 又被 .dockerignore 排除、COPY . . 看不到它。結果只是一個設定不同的新映像。';
      out.append(h('p', {}, h('strong', {}, '全部沿用快取。'), why));
    } else {
      out.append(h('p', {}, h('strong', {}, `要重做 ${sim.redo} 步：`),
        `從第 ${sim.first.line} 行 `, h('code', {}, sim.first.text), ' 開始失效，它後面的每一步都跟著重做。'));
    }
    // 預估耗時（取自實跑紀錄）
    if (stats) {
      let est = null;
      if (st.change === 'from') {
        est = `預估耗時：第一次用到 python:3.14-slim 要先下載它（看網路速度），接著每一步都重做，pip install 在錄製主機上每次 ${stats.pip}。`;
      } else if (sim.pip && stats.withPip) {
        est = `預估耗時：要重跑 pip install。錄製主機上這一步每次 ${stats.pip}（${stats.pipN} 次實測），整個 docker build ${stats.withPip}。Flask 連依賴只有 7 個套件；依賴幾十個的專案，這一步常要好幾分鐘。`;
      } else if (stats.noPip) {
        est = `預估耗時：不用重跑 pip install。錄製主機上這種建置整個只要 ${stats.noPip}（${stats.noPipN} 次實測）。`;
      }
      if (est) out.append(h('p', {}, est));
    }
    renderReal();
  }

  function renderReal() {
    real.textContent = '';
    const rk = REAL[keyOf(st)];
    if (!rk) {
      real.append(
        h('h4', {}, '依規則推算，未實跑'),
        h('p', {}, '這個組合沒有錄製紀錄，上面的結果是照 BuildKit 的快取規則推出來的。想對照真實輸出，換成有實跑的組合：'),
        h('div', { class: 'dc-jump' }, ...JUMPS.map(([o, ig, c, t]) => h('button', {
          type: 'button', class: 'ac-btn ac-btn--sm',
          onclick: () => { Object.assign(st, { order: o, ignore: ig, change: c }); resetGuesses(); rebuild(); changeSel.focus(); },
        }, t))));
      return;
    }
    const step = runs[rk[0]] && runs[rk[0]].steps[rk[1] - 1];
    if (!step) {
      real.append(h('h4', {}, `實跑：${rk[0]}.json 第 ${rk[1]} 步`),
        h('p', {}, runsState === 'loading' ? '讀取實跑紀錄中…' : '實跑紀錄讀取失敗，只顯示規則推算的結果。'));
      return;
    }
    const { shown } = parseBuild(step.output);
    const pre = h('pre', { tabindex: '0', 'aria-label': `${rk[0]}.json 第 ${rk[1]} 步的輸出擷取` },
      h('span', { class: 'p' }, '$ '), step.cmd, '\n',
      ...shown.flatMap((x) => [x.cls ? h('span', { class: x.cls }, x.t) : x.t, '\n']));
    real.append(
      h('h4', {}, `實跑：${rk[0]}.json 第 ${rk[1]} 步・整個指令耗時 ${fmtMs(step.duration_ms)}`),
      ...(step.note ? [h('p', { html: inlineMd(step.note) })] : []),
      pre,
      h('p', {}, '只擷取 [k/n] 步驟、它們的結果行與 load build context 那幾行，其餘照原樣省略。CACHED 的步驟 BuildKit 不一定照 [k/n] 的順序印出來。'));
  }

  buildBtn.addEventListener('click', () => {
    st.revealed = true;
    save();
    paint(true);
  });
  againBtn.addEventListener('click', () => {
    resetGuesses();
    save();
    paint(false);
    const first = stack.querySelector('.dc-g button');
    if (first) first.focus();
  });
  nextBtn.addEventListener('click', () => {
    const combos = [];
    for (const o of Object.keys(ORDERS)) {
      for (const ig of [false, true]) {
        for (const [c] of CHANGES) {
          if (o === st.order && ig === st.ignore && c === st.change) continue;
          combos.push([o, ig, c]);
        }
      }
    }
    const [o, ig, c] = combos[Math.floor(Math.random() * combos.length)];
    Object.assign(st, { order: o, ignore: ig, change: c });
    resetGuesses();
    rebuild();
  });

  rebuild();
  loadRuns.then(() => { if (st.revealed && !timers.length) paint(false); });

  return () => clearTimers();
}
