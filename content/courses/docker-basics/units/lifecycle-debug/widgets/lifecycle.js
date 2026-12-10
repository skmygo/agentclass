// 容器生命週期狀態機：按指令看容器在 不存在／Created／Running／Paused／Exited 之間怎麼移動。
// 三種模式：自由操作、先猜再按（預測成功或報錯、到哪個狀態，按下後揭曉並計分）、挑戰（用最少的指令到達目標狀態）。
// 每一個（目前狀態, 指令）都對應到實跑紀錄的一步：runs/lifecycle.json（容器名 web）、
// runs/lifecycle-more.json（容器名 box）、runs/db-exits.json（PostgreSQL 自己結束）。
// 畫面上的輸出與錯誤訊息都直接取自紀錄；沒有錄到的組合（對不存在的容器下指令、名稱已被占用）
// 只用文字說明，不顯示輸出。執行中 restart 對應 lifecycle-more.json 第 30 步（第 29–32 步是後來補錄的）。

const CSS = `
.lc { display: grid; gap: .75rem; font-size: .92rem; }
.lc > * { min-width: 0; }
.lc code { font-size: max(.88em, 12px); }
.lc-top { display: flex; flex-wrap: wrap; gap: .5rem .8rem; align-items: center; justify-content: space-between; }
.lc-top .ac-seg > button { min-height: 36px; padding-inline: .75rem; font-size: .85rem; }
.lc-score { font-size: .85rem; color: var(--ac-fg-muted); }
.lc-score strong { color: var(--ac-fg); font-variant-numeric: tabular-nums; }
.lc-svgwrap { display: none; }
.lc.is-wide .lc-svgwrap { display: block; }
.lc.is-wide .lc-pills { display: none; }
.lc-svg { width: 100%; height: auto; display: block; }
.lc-svg .nd rect { fill: var(--ac-surface); stroke: var(--ac-border-strong); stroke-width: 1.5; }
.lc-svg .nd text { fill: var(--ac-fg); font-size: 15px; font-weight: 600; text-anchor: middle; dominant-baseline: middle; font-family: var(--ac-font-sans); }
.lc-svg .nd text.sub { font-size: 12px; font-weight: 400; fill: var(--ac-fg-muted); }
.lc-svg .nd.is-cur rect { fill: var(--ac-accent-soft); stroke: var(--ac-accent); stroke-width: 3; }
.lc-svg .nd.is-goal rect { stroke: var(--ac-ok); stroke-width: 2.5; stroke-dasharray: 3 3; }
.lc-svg .nd.is-err rect { stroke: var(--ac-danger); stroke-width: 3; stroke-dasharray: 6 4; }
.lc-svg .eg line, .lc-svg .eg polyline { stroke: var(--ac-border-strong); stroke-width: 1.6; fill: none; }
.lc-svg .eg text { fill: var(--ac-fg-muted); font-size: 13px; font-family: var(--ac-font-mono); text-anchor: middle; dominant-baseline: middle; paint-order: stroke; stroke: var(--ac-bg); stroke-width: 5px; stroke-linejoin: round; }
.lc-svg .eg.is-on line, .lc-svg .eg.is-on polyline { stroke: var(--ac-accent); stroke-width: 3.2; }
.lc-svg .eg.is-on text { fill: var(--ac-accent); font-weight: 700; }
.lc-svg .mk path { fill: var(--ac-border-strong); }
.lc-svg .mk-on path { fill: var(--ac-accent); }
.lc-anim .nd rect, .lc-anim .eg line, .lc-anim .eg polyline { transition: stroke .35s, fill .35s, stroke-width .35s; }
.lc-pills { display: flex; flex-wrap: wrap; gap: .35rem; }
.lc-pill { padding: .25rem .6rem; border: 1px solid var(--ac-border); border-radius: 999px; font-size: .82rem; color: var(--ac-fg-muted); }
.lc-pill.is-cur { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.lc-pill.is-goal { border-color: var(--ac-ok); border-style: dashed; }
.lc-move { margin: 0; font-size: .88rem; color: var(--ac-fg-muted); }
.lc-move strong { color: var(--ac-fg); }
.lc-chal { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); padding: .6rem .75rem; display: grid; gap: .45rem; background: var(--ac-surface); }
.lc-chal p { margin: 0; line-height: 1.7; }
.lc-chal .lc-chal-h { display: flex; flex-wrap: wrap; gap: .3rem .8rem; justify-content: space-between; align-items: baseline; font-size: .82rem; color: var(--ac-fg-muted); }
.lc-chal .lc-chal-h strong { color: var(--ac-fg); font-size: .9rem; }
.lc-chal .lc-row { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.lc-chal .lc-row .ac-btn { min-height: 36px; }
.lc-dots { display: flex; gap: .3rem; }
.lc-dot { width: .7rem; height: .7rem; border-radius: 50%; border: 1.5px solid var(--ac-border-strong); }
.lc-dot.is-done { background: var(--ac-ok-soft); border-color: var(--ac-ok); }
.lc-dot.is-best { background: var(--ac-ok); border-color: var(--ac-ok); }
.lc-dot.is-cur { box-shadow: 0 0 0 2px var(--ac-accent); }
.lc-cmds { display: grid; gap: .35rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 9.5rem), 1fr)); }
.lc-cmds .ac-btn { font-family: var(--ac-font-mono); font-size: .8rem; min-height: 38px; justify-content: flex-start; text-align: left; }
.lc-cmds .lc-exit { font-family: var(--ac-font-sans); }
.lc-cmds .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); box-shadow: inset 0 0 0 1px var(--ac-accent); }
.lc-guess { border: 1px solid var(--ac-accent); border-radius: var(--ac-radius-sm); padding: .6rem .75rem; display: grid; gap: .5rem; background: var(--ac-surface); }
.lc-guess p { margin: 0; line-height: 1.7; }
.lc-opts { display: grid; gap: .35rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 8.6rem), 1fr)); }
.lc-opts .ac-btn { min-height: 38px; font-size: .84rem; }
.lc-opts .ac-btn.is-right { border-color: var(--ac-ok); background: var(--ac-ok-soft); color: var(--ac-fg); font-weight: 700; }
.lc-opts .ac-btn.is-wrong { border-color: var(--ac-danger); background: var(--ac-danger-soft); color: var(--ac-fg); text-decoration: line-through; }
.lc-opts .ac-btn[aria-disabled="true"] { opacity: 1; cursor: default; }
.lc-opts .ac-btn[aria-disabled="true"]:not(.is-right):not(.is-wrong) { opacity: .55; }
.lc-verdict { font-weight: 700; }
.lc-verdict.ok { color: var(--ac-ok); }
.lc-verdict.bad { color: var(--ac-danger); }
.lc-out { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); overflow: hidden; }
.lc-term { margin: 0; padding: .55rem .7rem; background: var(--ac-term-bg); color: var(--ac-term-fg); font-family: var(--ac-font-mono); font-size: .8rem; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; min-height: 3.2em; }
.lc-term .p { color: var(--ac-term-prompt); }
.lc-term .m { color: var(--ac-term-muted); }
.lc-src { padding: .3rem .7rem; font-size: .78rem; color: var(--ac-fg-muted); background: var(--ac-surface-2); border-top: 1px solid var(--ac-border); }
.lc-note { margin: 0; padding: .55rem .8rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.7; }
.lc-note.is-err { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.lc-note code, .lc-guess code, .lc-chal code { overflow-wrap: anywhere; }
.lc-status { display: grid; grid-template-columns: minmax(0, 1fr); gap: .25rem; font-size: .85rem; }
.lc-status code { font-size: .82rem; }
.lc-status pre { margin: 0; padding: .4rem .6rem; background: var(--ac-surface-2); color: var(--ac-fg); border: 1px solid var(--ac-border); border-radius: 6px; font-size: .75rem; line-height: 1.5; overflow-x: auto; white-space: pre; min-width: 0; }
.lc-hist { margin: 0; padding-left: 1.4rem; font-size: .82rem; color: var(--ac-fg-muted); max-height: 9.5rem; overflow-y: auto; }
.lc-hist li { margin: .1rem 0; }
.lc-hist code { font-size: .78rem; }
.lc-hist .ok { color: var(--ac-ok); }
.lc-hist .bad { color: var(--ac-danger); }
.lc-foot { display: flex; gap: .4rem; flex-wrap: wrap; align-items: center; justify-content: space-between; }
.lc details summary { cursor: pointer; font-size: .85rem; min-height: 36px; display: flex; align-items: center; }
`;

const STATES = {
  none: { label: '不存在', sub: '已刪除或還沒建立' },
  created: { label: 'Created', sub: '建好、沒啟動' },
  running: { label: 'Running', sub: 'STATUS：Up …' },
  paused: { label: 'Paused', sub: '程序被凍結' },
  exited: { label: 'Exited', sub: '主程式結束了' },
};
const ORDER = ['none', 'created', 'running', 'paused', 'exited'];

const CMDS = [
  ['create', 'docker create'],
  ['run', 'docker run -d'],
  ['start', 'docker start'],
  ['stop', 'docker stop'],
  ['restart', 'docker restart'],
  ['pause', 'docker pause'],
  ['unpause', 'docker unpause'],
  ['kill', 'docker kill'],
  ['rm', 'docker rm'],
  ['rmf', 'docker rm -f'],
  ['exit', '主程式自己結束'],
];
const FULL = {
  create: 'docker create --name web nginx:1.31', run: 'docker run -d --name web nginx:1.31', start: 'docker start web',
  stop: 'docker stop web', restart: 'docker restart web', pause: 'docker pause web', unpause: 'docker unpause web',
  kill: 'docker kill web', rm: 'docker rm web', rmf: 'docker rm -f web', exit: '（容器裡的主程式自己結束）',
};

// 紀錄代號 → 檔名、實跑時的容器名
const SRC = { L: ['lifecycle', 'web'], M: ['lifecycle-more', 'box'], D: ['db-exits', 'db'] };

// (目前狀態, 指令) → [紀錄, 第幾步, 結果, 說明, 走過的箭頭]
// 結果：null＝報錯、狀態不變；'same'＝成功但狀態不變；其餘是新狀態（Exited 帶結束碼：exited0／exited137／exited1）
const T = {
  none: {
    create: ['L', 1, 'created', '`docker create` 只建立容器：可寫層準備好了，主程式還沒啟動。印出的是容器 ID。', 'create'],
    run: ['M', 25, 'running', '`docker run -d` ＝ create ＋ start，一步建立並啟動，印出容器 ID。', 'run'],
  },
  created: {
    start: ['L', 3, 'running', '啟動主程式，進入執行中。', 'start'],
    restart: ['M', 7, 'running', '對還沒啟動過的容器 restart，就等於直接啟動。', 'start'],
    stop: ['M', 4, 'same', '還沒啟動，stop 什麼都不做，也不報錯。', null],
    pause: ['M', 2, null, '只有執行中的容器能暫停：`is not running`。', null],
    unpause: ['M', 5, null, '沒有暫停，談不上解凍：`is not paused`。', null],
    kill: ['M', 3, null, '沒有在跑的程序可以送訊號：`is not running`。', null],
    rm: ['M', 24, 'none', '沒在跑的容器可以直接刪，連同它的可寫層。', 'crm'],
    rmf: ['M', 24, 'none', '這裡顯示的是不加 `-f` 的 `docker rm`：容器沒在跑時，加不加 `-f` 結果一樣。', 'crm'],
  },
  running: {
    start: ['L', 5, 'same', '已經在跑了，start 什麼都不做，只印出名稱。', null],
    restart: ['M', 30, 'same', '`docker restart` ＝ stop 再 start：容器先停止、再啟動，最後還是 Running。是同一個容器，可寫層都在。', null],
    stop: ['L', 12, 'exited0', '`docker stop` 送出映像設定的停止訊號（nginx 是 `SIGQUIT`，沒設定的映像是 `SIGTERM`），程式自己收尾後正常結束，結束碼 0。程式 10 秒內不結束，Docker 才改送 `SIGKILL`。', 'stop'],
    pause: ['L', 6, 'paused', '凍結容器裡所有程序：它們還在記憶體裡，只是暫時不會被 CPU 執行。', 'pause'],
    unpause: ['L', 10, null, '沒有暫停，不能解凍：`is not paused`。', null],
    kill: ['L', 18, 'exited137', '直接送 `SIGKILL`，程式沒有機會收尾。結束碼 137 ＝ 128 ＋ 9（SIGKILL 是 9 號訊號）。', 'stop'],
    rm: ['L', 11, null, '執行中的容器不能直接刪：先 `docker stop`，或用 `docker rm -f` 強制刪。', null],
    rmf: ['L', 22, 'none', '強制刪除：先砍掉程序再刪容器。容器裡沒存到外面的東西全部消失。', 'rrm'],
    exit: ['D', 4, 'exited1', '主程式結束，容器就跟著結束。結束碼由程式決定：這裡換成 PostgreSQL 缺密碼的實例，它印出上面這段錯誤後以結束碼 1 結束（輸出是 `docker logs db` 看到的內容）。', 'stop'],
  },
  paused: {
    start: ['M', 10, null, '暫停中不能 start，錯誤訊息直接告訴你要用 unpause。', null],
    stop: ['M', 20, 'exited0', '暫停中也能直接 stop，實跑結果是 `Exited (0)`：Docker 先解凍，nginx 照樣收到停止訊號、正常結束。', 'pstop'],
    restart: ['M', 12, 'running', '暫停中 restart 也可以，結果回到 Up。', 'unpause'],
    pause: ['L', 8, null, '已經暫停了：`is already paused`。', null],
    unpause: ['L', 9, 'running', '解凍，程序從暫停的地方繼續跑。', 'unpause'],
    kill: ['M', 15, 'exited137', '暫停中也能 kill，結果一樣是 137。', 'pstop'],
    rm: ['M', 11, null, '暫停中的容器不能直接刪：`must be unpaused first`。', null],
    rmf: ['M', 27, 'none', '`-f` 強制刪除，暫停中也照刪。', 'prm'],
  },
  exited: {
    start: ['L', 17, 'running', '同一個容器重新啟動：可寫層的內容都還在，和「刪掉再開一個」不一樣。', 'estart'],
    restart: ['M', 18, 'running', '對已停止的容器 restart，就是 start。', 'estart'],
    stop: ['L', 14, 'same', '已經停了，再 stop 也不會報錯。', null],
    pause: ['L', 15, null, '已停止的容器不能暫停：`is not running`。', null],
    unpause: ['M', 17, null, '已停止的容器沒有暫停：`is not paused`。', null],
    kill: ['L', 16, null, '已停止的容器不能 kill：`is not running`。', null],
    rm: ['M', 22, 'none', '已停止的容器可以直接刪，連同它的可寫層。', 'erm'],
    rmf: ['M', 22, 'none', '這裡顯示的是不加 `-f` 的 `docker rm`：容器沒在跑時，加不加 `-f` 結果一樣。', 'erm'],
  },
};

// 每個狀態在 docker ps -a 的那一步
const PS = { none: ['L', 23], created: ['L', 2], running: ['L', 4], paused: ['L', 7], exited0: ['L', 13], exited137: ['L', 19], exited1: ['D', 3] };

// 先猜模式的選項
const OPTS = [
  ['err', '報錯，狀態不變'],
  ['same', '成功，狀態不變'],
  ['none', '→ 不存在'],
  ['created', '→ Created'],
  ['running', '→ Running'],
  ['paused', '→ Paused'],
  ['exited0', '→ Exited (0)'],
  ['exited137', '→ Exited (137)'],
];
// 揭曉時的句子
const OUTCOME = {
  err: '報錯，狀態不變', same: '成功，狀態不變', none: '成功，容器被刪除（不存在）', created: '成功，變成 Created',
  running: '成功，變成 Running', paused: '成功，變成 Paused', exited0: '成功，變成 Exited (0)', exited137: '成功，變成 Exited (137)',
};

// 挑戰：起點、目標、最少指令數
const CHALLENGES = [
  { start: 'paused', goal: 'none', min: 1,
    q: '容器 web 暫停中（Paused）。把它刪掉，最少要幾個指令？',
    why: '`docker rm -f web` 一步完成。不加 `-f` 的 `docker rm` 會被拒絕（`must be unpaused first`）；不想用 `-f`，就 `docker stop` 再 `docker rm`，共 2 步——暫停中可以直接 stop，不必先 unpause。' },
  { start: 'paused', goal: 'exited0', min: 1,
    q: '容器 web 暫停中。讓它**正常**停止（`Exited (0)`），最少幾個指令？',
    why: '暫停中可以直接 `docker stop`，Docker 會先解凍再送停止訊號。先 unpause 再 stop 會多一步；用 `docker kill` 得到的是 `Exited (137)`，不是正常停止。' },
  { start: 'none', goal: 'exited137', min: 2,
    q: '還沒有容器。做出一個 `Exited (137)` 的 web，最少幾個指令？',
    why: '`docker run -d` 建立並啟動，再 `docker kill`。用 `create` → `start` → `kill` 要 3 步：`run -d` 就是 create 加 start。' },
  { start: 'created', goal: 'paused', min: 2,
    q: '容器 web 剛 `docker create` 完（Created）。讓它進入 Paused，最少幾個指令？',
    why: 'Created 不能直接 pause（`is not running`）：要先 `start`（或 `restart`），再 `pause`。' },
  { start: 'exited137', goal: 'running', min: 1, keep: true,
    q: '容器 web 被 kill 了（`Exited (137)`），可寫層裡有你改過的檔案。讓它回到 Running，**而且不能弄丟可寫層**。',
    why: '`docker start web`（或 `docker restart web`）一步：同一個容器重新啟動，可寫層都還在。先 `rm` 再 `run -d` 也會看到 Running，但那是全新的容器，原本的修改已經跟著舊容器刪掉了。' },
];

const MODES = [['free', '自由操作'], ['guess', '先猜再按'], ['chal', '挑戰']];

// 狀態圖（viewBox 720×330）
const POS = { created: [100, 60], running: [360, 60], paused: [620, 60], exited: [490, 190] };
const BAR = { x: 20, y: 272, w: 680, h: 44 };
const HW = 64, HH = 26;

const parseKey = (key) => {
  if (key && key.startsWith('exited')) return { state: 'exited', code: Number(key.slice(6)) || 0 };
  return { state: ORDER.includes(key) ? key : 'none', code: null };
};
const freshSt = (key = 'none') => ({ ...parseKey(key), hist: [] });

export async function mount(el, ctx) {
  const { h, escapeHtml, inlineMd, setupTablist } = ctx.lib;
  const [L, M, D] = await Promise.all([ctx.runs('lifecycle'), ctx.runs('lifecycle-more'), ctx.runs('db-exits')]);
  const RUNS = { L, M, D };
  const step = (code, n) => {
    const sp = RUNS[code] && RUNS[code].steps[n - 1];
    if (!sp) throw new Error(`實跑紀錄 ${SRC[code][0]} 沒有第 ${n} 步`);
    return sp;
  };
  // 掛載時先確認所有對應的步驟都在，紀錄被改短時直接報錯（不要等讀者按到才壞）
  for (const rows of Object.values(T)) for (const r of Object.values(rows)) step(r[0], r[1]);
  for (const [c, n] of Object.values(PS)) step(c, n);

  el.append(h('style', {}, CSS));
  const uid = Math.random().toString(36).slice(2, 8);
  const NS = 'http://www.w3.org/2000/svg';
  const s = (tag, attrs = {}, ...kids) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, String(v));
    for (const c of kids) if (c != null) e.append(c);
    return e;
  };
  const md = (t) => inlineMd(t);

  // ---- 狀態（可還原）
  let mode = 'guess';
  let main = freshSt();
  let score = { right: 0, total: 0 };
  let chal = { i: 0, used: 0, lost: false, finished: false, st: freshSt(CHALLENGES[0].start), best: CHALLENGES.map(() => 0) };
  const validSt = (x) => x && ORDER.includes(x.state) && Array.isArray(x.hist);
  const cleanSt = (x) => ({ state: x.state, code: x.state === 'exited' ? (Number(x.code) || 0) : null, hist: x.hist.slice(-30) });
  {
    const saved = ctx.state.get('v2', null);
    if (saved && typeof saved === 'object') {
      if (MODES.some((m) => m[0] === saved.mode)) mode = saved.mode;
      if (validSt(saved.main)) main = cleanSt(saved.main);
      if (saved.score && Number.isFinite(saved.score.right) && Number.isFinite(saved.score.total)) score = { right: saved.score.right, total: saved.score.total };
      const c = saved.chal;
      if (c && Number.isInteger(c.i) && c.i >= 0 && c.i < CHALLENGES.length && validSt(c.st)) {
        chal = {
          i: c.i, used: Number(c.used) || 0, lost: !!c.lost, finished: !!c.finished, st: cleanSt(c.st),
          best: CHALLENGES.map((_, j) => (Array.isArray(c.best) && [0, 1, 2].includes(c.best[j]) ? c.best[j] : 0)),
        };
      }
    }
  }
  const S = () => (mode === 'chal' ? chal.st : main);
  let lastEdge = null;
  let errNode = null;
  let pending = null; // 先猜模式：等待預測的指令
  let guessResult = null; // { k, pick, ans }

  // ---- SVG
  const mk = (cls, id) => s('marker', { id, class: cls, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, s('path', { d: 'M0,0 L10,5 L0,10 z' }));
  const mkId = `lc-mk-${uid}`, mkOn = `lc-mkon-${uid}`;
  const svg = s('svg', { class: 'lc-svg', viewBox: '0 0 720 330', role: 'img', 'aria-label': '容器生命週期狀態圖' },
    s('defs', {}, mk('mk', mkId), mk('mk-on', mkOn)));
  const edges = {};
  function clip(ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const t = Math.min(dx ? HW / Math.abs(dx) : Infinity, dy ? HH / Math.abs(dy) : Infinity);
    return [ax + dx * t, ay + dy * t];
  }
  function edge(id, a, b, label, off = 0, lab = [0, 0]) {
    const [ax0, ay0] = POS[a], [bx0, by0] = POS[b];
    const len = Math.hypot(bx0 - ax0, by0 - ay0);
    const nx = -(by0 - ay0) / len * off, ny = (bx0 - ax0) / len * off;
    const ax = ax0 + nx, ay = ay0 + ny, bx = bx0 + nx, by = by0 + ny;
    const [x1, y1] = clip(ax, ay, bx, by);
    const [x2, y2] = clip(bx, by, ax, ay);
    const line = s('line', { x1, y1, x2, y2, 'marker-end': `url(#${mkId})` });
    const g = s('g', { class: 'eg' }, line, s('text', { x: (x1 + x2) / 2 + lab[0], y: (y1 + y2) / 2 + lab[1] }, label));
    edges[id] = { g, line };
    svg.append(g);
  }
  function drop(id, st0, x, up, label, lx) {
    const y0 = POS[st0][1] + HH;
    const y1 = BAR.y;
    const line = up ? s('line', { x1: x, y1, x2: x, y2: y0 + 2, 'marker-end': `url(#${mkId})` }) : s('line', { x1: x, y1: y0, x2: x, y2: y1 - 2, 'marker-end': `url(#${mkId})` });
    const g = s('g', { class: 'eg' }, line, s('text', { x: lx, y: (y0 + y1) / 2 }, label));
    edges[id] = { g, line };
    svg.append(g);
  }
  edge('start', 'created', 'running', 'start', 0, [0, -14]);
  edge('pause', 'running', 'paused', 'pause', -9, [0, -14]);
  edge('unpause', 'paused', 'running', 'unpause', -9, [0, 14]);
  edge('stop', 'running', 'exited', 'stop／kill', -9, [52, -14]);
  edge('estart', 'exited', 'running', 'start', -9, [-30, 12]);
  edge('pstop', 'paused', 'exited', 'stop／kill', 0, [50, 6]);
  drop('create', 'created', 82, true, 'create', 46);
  drop('crm', 'created', 118, false, 'rm', 140);
  drop('run', 'running', 318, true, 'run -d', 276);
  drop('rrm', 'running', 350, false, 'rm -f', 382);
  drop('erm', 'exited', 490, false, 'rm', 512);
  // 暫停 → 刪除（rm -f）：從右側繞下來
  {
    const pl = s('polyline', { points: `${POS.paused[0] + HW},${POS.paused[1]} 700,${POS.paused[1]} 700,${BAR.y - 2}`, 'marker-end': `url(#${mkId})` });
    const g = s('g', { class: 'eg' }, pl, s('text', { x: 676, y: 205 }, 'rm -f'));
    edges.prm = { g, line: pl };
    svg.append(g);
  }
  const nodes = {};
  const nodeLabel = {};
  for (const k of ['created', 'running', 'paused', 'exited']) {
    const [x, y] = POS[k];
    const t = s('text', { x, y: y - 7 }, STATES[k].label);
    nodeLabel[k] = t;
    const g = s('g', { class: 'nd' },
      s('rect', { x: x - HW, y: y - HH, width: HW * 2, height: HH * 2, rx: 10 }),
      t,
      s('text', { x, y: y + 12, class: 'sub' }, STATES[k].sub));
    nodes[k] = g;
    svg.append(g);
  }
  nodes.none = s('g', { class: 'nd' },
    s('rect', { x: BAR.x, y: BAR.y, width: BAR.w, height: BAR.h, rx: 10 }),
    s('text', { x: 230, y: BAR.y + BAR.h / 2 }, '不存在（還沒建立或已刪除）'));
  svg.append(nodes.none);
  if (!ctx.reducedMotion) svg.classList.add('lc-anim');

  // ---- 其他元素
  const modeBtns = MODES.map(([, label]) => h('button', { type: 'button' }, label));
  const modeBar = h('div', { class: 'ac-seg', 'aria-label': '模式' }, modeBtns);
  const scoreEl = h('div', { class: 'lc-score', 'aria-live': 'polite' });
  const chalBox = h('div', { class: 'lc-chal' });
  const pills = h('div', { class: 'lc-pills', 'aria-hidden': 'true' });
  const move = h('p', { class: 'lc-move', 'aria-live': 'polite' });
  const btns = {};
  const cmdBox = h('div', { class: 'lc-cmds', role: 'group', 'aria-label': '對容器 web 下指令' },
    CMDS.map(([k, label]) => {
      const b = h('button', { type: 'button', class: `ac-btn${k === 'exit' ? ' lc-exit' : ''}`, title: FULL[k], onclick: () => press(k) }, label);
      btns[k] = b;
      return b;
    }));
  const guessBox = h('div', { class: 'lc-guess', 'aria-live': 'polite' });
  const term = h('pre', { class: 'lc-term', 'aria-label': '指令輸出' });
  const src = h('div', { class: 'lc-src' });
  const note = h('p', { class: 'lc-note', 'aria-live': 'polite' });
  const status = h('div', { class: 'lc-status' });
  const hist = h('ol', { class: 'lc-hist', 'aria-label': '指令歷史' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--ghost' });
  const root = h('div', { class: 'lc' },
    h('div', { class: 'lc-top' }, modeBar, scoreEl),
    chalBox,
    h('div', { class: 'lc-svgwrap' }, svg),
    pills, move,
    cmdBox,
    guessBox,
    h('div', { class: 'lc-out' }, term, src),
    note, status,
    h('div', { class: 'lc-foot' }, h('details', {}, h('summary', {}, '指令歷史'), hist), reset));
  el.append(root);

  const stopResize = ctx.onResize(({ width }) => root.classList.toggle('is-wide', width >= 560));

  // ---- 工具
  const stateKey = (x = S()) => (x.state === 'exited' ? `exited${x.code ?? 0}` : x.state);
  const label = (x = S()) => (x.state === 'exited' ? `Exited (${x.code ?? 0})` : STATES[x.state].label);
  const keyLabel = (key) => label(parseKey(key));
  // 取 docker ps -a 第一列的 STATUS。不用標題的字元位置切：COMMAND 欄的「…」讓後面的欄位對不齊。
  // 前四欄（ID、IMAGE、COMMAND、CREATED）一定有值、欄內最多只有單一空白，所以用兩個以上的空白切，第 5 格就是 STATUS。
  function statusCol(output) {
    const lines = output.replace(/\n+$/, '').split('\n');
    const head = lines[0] || '';
    if (!head.includes('STATUS') || lines.length < 2) return null;
    const cells = lines[1].trim().split(/\s{2,}/);
    return { head, row: lines[1], val: cells[4] || '' };
  }
  function srcText(code, n) {
    const [file, name] = SRC[code];
    return `取自實跑紀錄 runs/${file}.json 第 ${n} 步${name === 'web' ? '' : `（實跑時的容器名是 ${name}）`}`;
  }

  // 解析（目前狀態, 指令）→ 結果
  function resolve(k) {
    const from = S().state;
    const row = (T[from] || {})[k];
    if (row) {
      const [c, n, to, why, edgeId] = row;
      return { rec: [c, n], to, why, edge: edgeId, ans: k === 'exit' ? null : (to === null ? 'err' : to) };
    }
    // 沒有實跑紀錄的組合：只用文字說明
    if (k === 'exit') {
      const why = from === 'none' ? '沒有容器，也就沒有主程式。'
        : from === 'paused' ? '暫停中的程序被凍結了，不會自己結束。'
          : '主程式沒有在跑，談不上「自己結束」。';
      return { rec: null, to: null, why, edge: null, ans: null };
    }
    if (from === 'none') {
      if (k === 'rmf') return { rec: null, to: null, why: '沒有叫 web 的容器可以刪。這個組合沒有實跑紀錄，不計分。', edge: null, ans: null };
      return { rec: null, to: null, why: `還沒有叫 web 的容器（或已經刪掉了）。\`${FULL[k]}\` 會回報找不到這個容器，指令失敗。先 \`docker create\` 或 \`docker run -d\`。`, edge: null, ans: 'err' };
    }
    if (k === 'create' || k === 'run') {
      return { rec: null, to: null, why: '名稱 `web` 已經被這個容器占用，Docker 拒絕建立。第 2 單元實跑過 `docker run` 撞名的錯誤：`Conflict. The container name "/web" is already in use by container …`，結束碼 125。要重用名稱，先把舊的刪掉。', edge: null, ans: 'err' };
    }
    return { rec: null, to: null, why: '這個組合沒有實跑紀錄。', edge: null, ans: null };
  }

  // 執行指令：更新狀態與畫面；回傳結果
  function act(k) {
    const cur = S();
    const from = cur.state;
    const fromLabel = label(cur);
    const r = resolve(k);
    errNode = null;
    lastEdge = null;
    let ok;
    if (!r.rec) {
      const isCmd = k !== 'exit';
      ok = r.to === 'same';
      term.innerHTML = `${isCmd ? `<span class="p">$ </span>${escapeHtml(FULL[k])}\n` : ''}<span class="m">（這一步沒有實跑紀錄，見下方說明，不顯示輸出）</span>`;
      src.textContent = '沒有實跑紀錄：只用文字說明。';
      if (!ok) errNode = from;
    } else {
      const [c, n] = r.rec;
      const sp = step(c, n);
      ok = sp.exit_code === 0;
      const body = sp.output.trim() ? escapeHtml(sp.output.replace(/\n+$/, '')) : '<span class="m">（沒有輸出）</span>';
      const foot = k === 'exit' ? '' : `\n<span class="m">（docker 指令本身的結束碼：${sp.exit_code}${ok ? '，成功' : '，失敗'}）</span>`;
      term.innerHTML = `<span class="p">$ </span>${escapeHtml(sp.cmd)}\n${body}${foot}`;
      src.textContent = srcText(c, n);
      if (!ok) errNode = from;
      lastEdge = r.edge;
    }
    if (r.to && r.to !== 'same') {
      const p = parseKey(r.to);
      cur.state = p.state;
      cur.code = p.code;
    }
    note.className = `lc-note${ok ? '' : ' is-err'}`;
    note.innerHTML = md(r.why) + (r.to === 'same' ? '（狀態沒變）' : '');
    const cmdLabel = CMDS.find((c) => c[0] === k)[1];
    move.innerHTML = ok
      ? (r.to === 'same'
        ? `<strong>${escapeHtml(cmdLabel)}</strong> 成功，狀態維持 <strong>${escapeHtml(label(cur))}</strong>`
        : `${escapeHtml(fromLabel)} ──<strong>${escapeHtml(cmdLabel)}</strong>──▶ <strong>${escapeHtml(label(cur))}</strong>`)
      : `${k === 'exit' ? '沒有發生' : '指令失敗'}，狀態維持 <strong>${escapeHtml(label(cur))}</strong>`;
    cur.hist.push({ cmd: FULL[k], ok, to: stateKey(cur) });
    if (cur.hist.length > 30) cur.hist.shift();
    return { ok, r };
  }

  // 按下指令按鈕
  function press(k) {
    if (mode === 'chal') {
      if (chal.finished) {
        note.className = 'lc-note';
        note.innerHTML = '這題已經完成了。按「下一題」繼續，或「重來這題」再走一次。';
        return;
      }
      if (k === 'exit') {
        note.className = 'lc-note';
        note.innerHTML = '挑戰只能用 docker 指令，「主程式自己結束」不算。';
        return;
      }
      act(k);
      chal.used += 1;
      if (chal.st.state === 'none') chal.lost = true;
      const C = CHALLENGES[chal.i];
      if (stateKey(chal.st) === C.goal) {
        chal.finished = true;
        if (!(C.keep && chal.lost)) chal.best[chal.i] = Math.max(chal.best[chal.i], chal.used <= C.min ? 2 : 1);
      }
      render(true);
      return;
    }
    if (mode === 'guess' && k !== 'exit') {
      const r = resolve(k);
      if (r.ans) {
        pending = k;
        guessResult = null;
        render(true);
        const first = guessBox.querySelector('button');
        if (first) first.focus();
        return;
      }
    }
    pending = null;
    guessResult = null;
    act(k);
    render(true);
  }

  function pick(ans) {
    if (!pending || guessResult) return;
    const k = pending;
    const r = resolve(k);
    const right = ans === r.ans;
    score.total += 1;
    if (right) score.right += 1;
    guessResult = { k, pick: ans, ans: r.ans, from: label() };
    act(k);
    render(true);
    btns[k].focus(); // 選項按鈕已被換掉，焦點回到剛才的指令
  }

  function renderGuess() {
    guessBox.textContent = '';
    guessBox.hidden = mode !== 'guess';
    if (mode !== 'guess') return;
    const k = guessResult ? guessResult.k : pending;
    if (!k) {
      guessBox.append(h('p', { html: md('先猜再按：按一個指令，先預測它會**成功還是報錯**、容器會到**哪個狀態**，再看實跑結果。') }));
      return;
    }
    const cur = S();
    if (guessResult) {
      const right = guessResult.pick === guessResult.ans;
      guessBox.append(h('p', {},
        h('span', { class: `lc-verdict ${right ? 'ok' : 'bad'}` }, right ? '猜對了。' : '沒猜中。'),
        ' ',
        h('span', { html: md(right
          ? `${guessResult.from} 時下 \`${FULL[k]}\`：${OUTCOME[guessResult.ans]}。`
          : `你猜「${OUTCOME[guessResult.pick]}」，實際是「${OUTCOME[guessResult.ans]}」。看下面的輸出與說明。`) })));
      return;
    }
    const fromKey = stateKey(cur);
    guessBox.append(h('p', { html: md(`容器現在是 **${label(cur)}**。按下 \`${FULL[k]}\` 會怎樣？`) }));
    const opts = OPTS.filter(([v]) => v !== fromKey);
    guessBox.append(h('div', { class: 'lc-opts', role: 'group', 'aria-label': '你的預測' },
      opts.map(([v, t]) => h('button', { type: 'button', class: 'ac-btn', onclick: () => pick(v) }, t))));
    guessBox.append(h('div', {}, h('button', {
      type: 'button', class: 'ac-btn ac-btn--ghost',
      onclick: () => { pending = null; guessResult = null; act(k); render(true); btns[k].focus(); },
    }, '不猜了，直接執行')));
  }

  function renderChal() {
    chalBox.textContent = '';
    chalBox.hidden = mode !== 'chal';
    if (mode !== 'chal') return;
    const C = CHALLENGES[chal.i];
    chalBox.append(h('div', { class: 'lc-chal-h' },
      h('strong', {}, `挑戰 ${chal.i + 1}／${CHALLENGES.length}`),
      h('span', { class: 'lc-dots', 'aria-hidden': 'true' }, CHALLENGES.map((_, j) => h('span', {
        class: `lc-dot${chal.best[j] === 2 ? ' is-best' : chal.best[j] === 1 ? ' is-done' : ''}${j === chal.i ? ' is-cur' : ''}`,
      }))),
      h('span', {}, `目標：${keyLabel(C.goal)}`)));
    chalBox.append(h('p', { html: md(C.q) }));
    const go = (i) => { gotoChal(i); const q = chalBox.querySelector('p'); if (q) { q.tabIndex = -1; q.focus(); } };
    const nextBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => go((chal.i + 1) % CHALLENGES.length) }, chal.i + 1 < CHALLENGES.length ? '下一題' : '回到第 1 題');
    const againBtn = h('button', { type: 'button', class: 'ac-btn', onclick: () => go(chal.i) }, '重來這題');
    if (!chal.finished) {
      chalBox.append(h('p', { class: 'lc-move', 'aria-live': 'polite' }, `已用 ${chal.used} 個指令（報錯的也算）。`));
      chalBox.append(h('div', { class: 'lc-row' }, againBtn));
      return;
    }
    let verdict;
    if (C.keep && chal.lost) verdict = h('span', { class: 'lc-verdict bad' }, `到了 Running，但這是新的容器：原本的可寫層在 rm 時就刪掉了。`);
    else if (chal.used <= C.min) verdict = h('span', { class: 'lc-verdict ok' }, `完成，用了 ${chal.used} 個指令，就是最少步數。`);
    else verdict = h('span', { class: 'lc-verdict ok' }, `完成，用了 ${chal.used} 個指令（最少只要 ${C.min} 個）。`);
    chalBox.append(h('p', {}, verdict));
    chalBox.append(h('p', { html: md(C.why) }));
    chalBox.append(h('div', { class: 'lc-row' }, nextBtn, againBtn));
  }

  function gotoChal(i) {
    chal.i = i;
    chal.used = 0;
    chal.lost = false;
    chal.finished = false;
    chal.st = freshSt(CHALLENGES[i].start);
    lastEdge = null; errNode = null;
    intro();
    render();
  }

  function render(keepMove = false) {
    const cur = S();
    for (const k of ORDER) {
      nodes[k].classList.toggle('is-cur', cur.state === k);
      nodes[k].classList.toggle('is-err', errNode === k);
      nodes[k].classList.toggle('is-goal', mode === 'chal' && !chal.finished && parseKey(CHALLENGES[chal.i].goal).state === k && cur.state !== k);
    }
    nodeLabel.exited.textContent = cur.state === 'exited' ? label(cur) : (mode === 'chal' && parseKey(CHALLENGES[chal.i].goal).state === 'exited' ? keyLabel(CHALLENGES[chal.i].goal) : 'Exited');
    svg.setAttribute('aria-label', `容器生命週期狀態圖，目前狀態：${label(cur)}`);
    for (const [id, e] of Object.entries(edges)) {
      const on = id === lastEdge;
      e.g.classList.toggle('is-on', on);
      e.line.setAttribute('marker-end', `url(#${on ? mkOn : mkId})`);
    }
    pills.textContent = '';
    const goalState = mode === 'chal' && !chal.finished ? parseKey(CHALLENGES[chal.i].goal).state : null;
    for (const k of ORDER) {
      pills.append(h('span', { class: `lc-pill${cur.state === k ? ' is-cur' : ''}${goalState === k && cur.state !== k ? ' is-goal' : ''}` },
        k === 'exited' && cur.state === 'exited' ? label(cur) : STATES[k].label));
    }
    if (!keepMove) move.innerHTML = `目前狀態：<strong>${escapeHtml(label(cur))}</strong>`;

    for (const [k, b] of Object.entries(btns)) {
      if (mode === 'guess' && pending === k && !guessResult) b.setAttribute('aria-pressed', 'true');
      else b.removeAttribute('aria-pressed');
      const off = mode === 'chal' && (k === 'exit' || chal.finished);
      if (off) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
    }

    const [pc, pn] = PS[stateKey(cur)];
    const col = statusCol(step(pc, pn).output);
    status.textContent = '';
    if (col) {
      status.append(
        h('div', { html: `<code>docker ps -a</code> 的 STATUS 欄：<code>${escapeHtml(col.val)}</code>` }),
        h('pre', { 'aria-label': 'docker ps -a 的輸出', tabindex: '0' }, `${col.head}\n${col.row}`),
        h('div', { class: 'lc-move' }, srcText(pc, pn) + (pc === 'D' ? '，PostgreSQL 容器' : '')));
    } else {
      status.append(h('div', { html: '<code>docker ps -a</code> 裡沒有這個容器。' }),
        h('div', { class: 'lc-move' }, srcText(pc, pn)));
    }

    hist.textContent = '';
    if (!cur.hist.length) hist.append(h('li', {}, '還沒有指令。'));
    for (const x of cur.hist) {
      hist.append(h('li', {}, h('code', {}, x.cmd), ' ',
        h('span', { class: x.ok ? 'ok' : 'bad' }, x.ok ? '成功' : '報錯'), ` → ${keyLabel(x.to)}`));
    }

    if (mode === 'guess') {
      scoreEl.hidden = false;
      scoreEl.innerHTML = `猜對 <strong>${score.right}</strong>／${score.total}`;
    } else if (mode === 'chal') {
      scoreEl.hidden = false;
      const done = chal.best.filter((b) => b > 0).length, best = chal.best.filter((b) => b === 2).length;
      scoreEl.innerHTML = `完成 <strong>${done}</strong>／${CHALLENGES.length}・最少步數 <strong>${best}</strong> 題`;
    } else {
      scoreEl.hidden = true;
    }
    reset.textContent = mode === 'chal' ? '全部挑戰重來' : mode === 'guess' ? '重來（分數歸零）' : '重來';
    renderGuess();
    renderChal();
    ctx.state.set('v2', { mode, main, score, chal });
  }

  function intro() {
    term.innerHTML = '<span class="m">按上面的指令按鈕，這裡會顯示實跑時的真實輸出。</span>';
    src.textContent = '輸出取自 runs/lifecycle.json、runs/lifecycle-more.json、runs/db-exits.json。';
    note.className = 'lc-note';
    if (mode === 'chal') {
      note.innerHTML = md(`起點：容器 web 是 **${label(chal.st)}**。用上面的按鈕下指令，到達目標狀態就算完成。`);
    } else if (S().state === 'none') {
      note.innerHTML = md('容器 web 還不存在。先 `docker create` 或 `docker run -d`，再試試 pause、stop、kill、rm。故意按「不該按」的指令也可以，錯誤訊息都是真的。');
    } else {
      note.innerHTML = md(`接續你上次的狀態（${label()}）。按「重來」從頭開始。`);
    }
  }

  const modeTabs = setupTablist(modeBar, modeBtns, null, (i) => {
    mode = MODES[i][0];
    pending = null;
    guessResult = null;
    lastEdge = null; errNode = null;
    intro();
    render();
  });
  modeTabs.select(MODES.findIndex((m) => m[0] === mode), { silent: true });

  reset.addEventListener('click', () => {
    pending = null; guessResult = null; lastEdge = null; errNode = null;
    if (mode === 'chal') {
      chal.best = CHALLENGES.map(() => 0);
      gotoChal(0);
      return;
    }
    main = freshSt();
    if (mode === 'guess') score = { right: 0, total: 0 };
    intro();
    render();
  }, { signal: ctx.signal });

  intro();
  render();
  return () => stopResize();
}
