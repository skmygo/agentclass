// docker run 指令產生器：勾選參數，即時組出指令、逐段解釋，並提醒「這樣跑會發生什麼事」。
// 組出來的指令剛好等於某一步實跑紀錄時，直接顯示那一步的真實輸出（ctx.runs 讀 runs/*.json）；
// 同一行指令錄過兩種結果（第一次成功、名稱已被占用）時兩個都列出。沒錄過的組合只給文字說明，不產生假的終端機輸出。
// 四個練習題：讀者組出符合需求的指令，條件逐項即時打勾（完成紀錄存在 ctx.state）。

const CSS = `
.rg { display: grid; gap: .8rem; font-size: .92rem; padding: .85rem; }
@container (max-width: 420px) { .rg { padding: .6rem; } }
.rg-modes, .rg-presets { display: flex; flex-wrap: wrap; gap: .35rem; align-items: center; }
.rg-modes > span, .rg-presets > label { font-size: .82rem; color: var(--ac-fg-muted); margin-right: .2rem; }
.rg .ac-btn { min-height: 36px; }
.rg-modes .ac-btn { font-size: .82rem; }
.rg-modes .ac-btn[aria-pressed="true"] { background: var(--ac-accent-soft); border-color: var(--ac-accent); color: var(--ac-accent); font-weight: 600; }
.rg-modes .rg-tick { color: var(--ac-ok); font-weight: 700; }
.rg-presets select { flex: 1 1 14rem; width: auto; }
.rg-task { border: 1px solid var(--ac-border); border-left: 3px solid var(--ac-accent); border-radius: var(--ac-radius-sm); padding: .55rem .8rem; display: grid; gap: .4rem; background: var(--ac-surface); }
.rg-task.is-done { border-left-color: var(--ac-ok); }
.rg-task h4 { margin: 0; font-size: .92rem; display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.rg-task p { margin: 0; line-height: 1.7; }
.rg-task code { overflow-wrap: anywhere; }
.rg-checks-list { margin: 0; padding: 0; list-style: none; display: grid; gap: .2rem; }
.rg-checks-list li { display: grid; grid-template-columns: 1.3rem minmax(0, 1fr); gap: .3rem; align-items: baseline; font-size: .86rem; color: var(--ac-fg-muted); }
.rg-checks-list li .mk { font-weight: 700; color: var(--ac-fg-subtle); text-align: center; }
.rg-checks-list li.is-ok { color: var(--ac-fg); }
.rg-checks-list li.is-ok .mk { color: var(--ac-ok); }
.rg-form { display: grid; gap: .55rem; grid-template-columns: 1fr; }
@container (min-width: 620px) { .rg-form { grid-template-columns: 1fr 1fr; } }
.rg-field { display: grid; gap: .25rem; min-width: 0; align-content: start; }
.rg-field > .rg-lbl { font-size: .8rem; color: var(--ac-fg-muted); font-weight: 600; }
.rg-field.is-wide { grid-column: 1 / -1; }
.rg input[type="text"], .rg select { min-height: 36px; padding: 0 .5rem; font: inherit; font-size: .88rem; background: var(--ac-bg-elev); color: var(--ac-fg); border: 1px solid var(--ac-border-strong); border-radius: 6px; min-width: 0; width: 100%; box-sizing: border-box; }
.rg input[type="text"] { font-family: var(--ac-font-mono); font-size: .85rem; }
.rg input[type="text"]:focus-visible, .rg select:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.rg-checks { display: flex; flex-wrap: wrap; gap: .2rem 1rem; }
.rg-chk { display: inline-flex; gap: .4rem; align-items: center; min-height: 36px; cursor: pointer; font-family: var(--ac-font-mono); font-size: .85rem; }
.rg-chk input { width: 1.1rem; height: 1.1rem; accent-color: var(--ac-accent); }
.rg-rows { display: grid; gap: .35rem; }
.rg-rows:empty { display: none; }
.rg-row { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr) auto; gap: .35rem; align-items: center; }
.rg-row .sep { font-family: var(--ac-font-mono); color: var(--ac-fg-muted); }
.rg-row .ac-btn, .rg-add { font-size: .8rem; }
.rg-add { justify-self: start; }
.rg-cmd { display: flex; gap: .4rem; align-items: flex-start; padding: .55rem .7rem; background: var(--ac-term-bg); color: var(--ac-term-fg); border-radius: var(--ac-radius-sm); }
.rg-cmd code { flex: 1; min-width: 0; font-family: var(--ac-font-mono); font-size: .85rem; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; background: none; color: inherit; padding: 0; }
.rg-cmd code .p { color: var(--ac-term-prompt); }
.rg-cmd code .bad { text-decoration: underline wavy var(--ac-danger); text-underline-offset: 3px; }
.rg-cmd .ac-copy { color: var(--ac-term-fg); background: transparent; border-color: var(--ac-term-muted); flex: none; }
.rg-cmd .ac-copy:hover { background: color-mix(in srgb, var(--ac-term-fg) 14%, transparent); border-color: var(--ac-term-fg); color: var(--ac-term-fg); }
.rg-parts { margin: 0; padding: 0; list-style: none; display: grid; gap: .3rem; }
.rg-parts li { display: grid; grid-template-columns: minmax(6.5rem, auto) minmax(0, 1fr); gap: .6rem; align-items: baseline; padding: .25rem 0; border-bottom: 1px solid var(--ac-border); font-size: .86rem; line-height: 1.65; }
.rg-parts li > code { font-size: .8rem; overflow-wrap: anywhere; }
@container (max-width: 420px) { .rg-parts li { grid-template-columns: 1fr; gap: .1rem; } }
.rg-warns { display: grid; gap: .4rem; }
.rg-w { margin: 0; padding: .5rem .75rem; border-left: 3px solid var(--ac-info); background: var(--ac-info-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.7; font-size: .88rem; }
.rg-w.is-warn { border-left-color: var(--ac-warn); background: var(--ac-warn-soft); }
.rg-w.is-bad { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.rg-w.is-ok { border-left-color: var(--ac-ok); background: var(--ac-ok-soft); }
.rg-w code, .rg-real code { overflow-wrap: anywhere; }
.rg-w pre, .rg-real pre { margin: .4rem 0 0; padding: .45rem .6rem; background: var(--ac-term-bg); color: var(--ac-term-fg); border-radius: 6px; font-family: var(--ac-font-mono); font-size: .78rem; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.rg-real { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .5rem .7rem; display: grid; gap: .2rem; }
.rg-real + .rg-real { margin-top: .4rem; }
.rg-real h4 { margin: 0; font-size: .85rem; }
.rg-real p { margin: .2rem 0 0; font-size: .84rem; color: var(--ac-fg-muted); line-height: 1.65; }
.rg h4.rg-sub { margin: 0; font-size: .85rem; color: var(--ac-fg-muted); }
.rg-w code, .rg-w kbd, .rg-task code, .rg-real code, .rg-real kbd, .rg-parts code { font-size: max(12px, .8rem); }
.rg-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; }
`;

const IMAGES = {
  'nginx:1.31': { port: '80', kind: 'service', app: 'nginx', what: 'nginx 網頁伺服器，容器裡聽 80 埠，會一直執行' },
  'alpine:3.22': { port: null, kind: 'tool', app: null, what: '很小的 Linux 工具箱，預設只跑 `/bin/sh`，沒有任何服務' },
  'postgres:18-alpine': { port: '5432', kind: 'service', app: 'PostgreSQL', what: 'PostgreSQL 資料庫，容器裡聽 5432 埠，第一次啟動必須用 `-e POSTGRES_PASSWORD=…` 給密碼', needEnv: 'POSTGRES_PASSWORD' },
  'redis:8-alpine': { port: '6379', kind: 'service', app: 'Redis', what: 'Redis 資料庫，容器裡聽 6379 埠，會一直執行' },
};

// 實跑紀錄裡的 docker run 步驟：[檔名, 第幾步, 同一行指令有多種結果時的說明]
const REAL = [
  ['fg', 1], ['fg', 2], ['fg', 3, '第一次執行'], ['name', 1, '再執行一次（名稱 web 已經被剛才那個容器用掉）'], ['name', 2],
  ['order', 1], ['order', 2], ['rm', 1], ['rm', 3], ['env', 1], ['env', 2], ['env', 3], ['ports', 1], ['ports', 4],
];
const RUN_FILES = ['fg', 'name', 'order', 'rm', 'env', 'ports', 'wrong-port'];

const BLANK = { image: 'nginx:1.31', d: false, rm: false, name: '', bind: false, ports: [], envs: [], cmd: '' };
const PRESETS = [
  { label: '一次性指令', s: { ...BLANK, image: 'alpine:3.22', rm: true, cmd: "echo '哈囉，容器'" } },
  { label: '前景跑 nginx', s: { ...BLANK, rm: true, name: 'fg' } },
  { label: '背景跑 nginx', s: { ...BLANK, d: true, name: 'web' } },
  { label: '選項寫在映像後面', s: { ...BLANK, rm: true, cmd: '-d' } },
  { label: '換掉映像的預設指令', s: { ...BLANK, rm: true, cmd: 'nginx -v' } },
  { label: '不加 --rm 的一次性指令', s: { ...BLANK, image: 'alpine:3.22', name: 'once', cmd: "echo '跑完了'" } },
  { label: '傳環境變數', s: { ...BLANK, image: 'alpine:3.22', rm: true, envs: [{ k: 'APP_MODE', v: 'production' }, { k: 'GREETING', v: '哈囉' }], cmd: 'env' } },
  { label: '開一個埠：錄製環境的寫法', s: { ...BLANK, d: true, name: 'site', bind: true, ports: [{ h: '', c: '80' }] } },
  { label: '開一個埠：你的電腦上的寫法', s: { ...BLANK, d: true, name: 'web', ports: [{ h: '8080', c: '80' }] } },
];
const DEFAULT = PRESETS[8].s;

// 練習題：checks 的每一項是 [說明, (st, x) => 是否符合]；x 是解析過的指令（見 facts()）
const TASKS = [
  {
    title: '一次性指令',
    goal: '用 `alpine:3.22` 執行 `echo 哈囉`：輸出要直接印在終端機，跑完不要留下容器。',
    start: { ...BLANK },
    checks: [
      ['映像是 `alpine:3.22`', (st) => st.image === 'alpine:3.22'],
      ['沒有 `-d`（前景執行，輸出直接印出來）', (st) => !st.d],
      ['加了 `--rm`（跑完自動刪掉）', (st) => st.rm],
      ['映像後面的指令是 `echo …`', (st, x) => x.cmd[0] === 'echo' && x.cmd.length > 1],
    ],
  },
  {
    title: '背景網站',
    goal: '在背景跑 `nginx:1.31`，取名 `web`，讓瀏覽器打開 `localhost:8080` 就看到首頁。',
    start: { ...BLANK, image: 'alpine:3.22' },
    checks: [
      ['映像是 `nginx:1.31`', (st) => st.image === 'nginx:1.31'],
      ['加了 `-d`', (st) => st.d],
      ['名稱是 `web`', (st) => st.name.trim() === 'web'],
      ['主機 8080 → 容器 80（`-p 8080:80`）', (st, x) => x.hasPort('8080', '80')],
      ['映像後面沒有多餘的指令（用映像預設的指令啟動 nginx）', (st, x) => x.cmd.length === 0],
    ],
  },
  {
    title: 'Redis 換一個主機埠',
    goal: '在背景跑 `redis:8-alpine`，取名 `cache`。主機的 6379 已經有別的程式在用，改讓主機的 **6380** 連到容器裡的 Redis。',
    start: { ...BLANK },
    checks: [
      ['映像是 `redis:8-alpine`', (st) => st.image === 'redis:8-alpine'],
      ['加了 `-d`', (st) => st.d],
      ['名稱是 `cache`', (st) => st.name.trim() === 'cache'],
      ['主機 6380 → 容器 6379（容器埠是 Redis 聽的埠，不用改）', (st, x) => x.hasPort('6380', '6379')],
      ['映像後面沒有多餘的指令', (st, x) => x.cmd.length === 0],
    ],
  },
  {
    title: '資料庫：密碼與只給本機',
    goal: '在背景跑 `postgres:18-alpine`，取名 `db`，用 `-e POSTGRES_PASSWORD=…` 設一個密碼，並讓主機的 5432 **只有這台電腦自己**連得到。',
    start: { ...BLANK },
    checks: [
      ['映像是 `postgres:18-alpine`', (st) => st.image === 'postgres:18-alpine'],
      ['加了 `-d`', (st) => st.d],
      ['名稱是 `db`', (st) => st.name.trim() === 'db'],
      ['`-e POSTGRES_PASSWORD=…`（值不能空白）', (st) => st.envs.some((e) => e.k.trim() === 'POSTGRES_PASSWORD' && e.v.trim() !== '')],
      ['`-p 127.0.0.1:5432:5432`（勾「只綁 127.0.0.1」）', (st, x) => st.bind && x.hasPort('5432', '5432')],
      ['映像後面沒有多餘的指令', (st, x) => x.cmd.length === 0],
    ],
  },
];

const clone = (o) => JSON.parse(JSON.stringify(o));

// 簡單的 shell 斷詞（處理單引號、雙引號、空白）；open = 引號沒有成對
function split(s) {
  const out = [];
  let cur = '';
  let q = null;
  let has = false;
  for (const ch of s) {
    if (q) {
      if (ch === q) q = null; else cur += ch;
    } else if (ch === "'" || ch === '"') { q = ch; has = true; } else if (/\s/.test(ch)) {
      if (cur || has) { out.push(cur); cur = ''; has = false; }
    } else cur += ch;
  }
  if (cur || has) out.push(cur);
  return { tokens: out, open: q !== null };
}

function quote(t) {
  if (t === '') return "''";
  if (/^[\w@%+=:,./-]+$/.test(t)) return t;
  return "'" + t.replace(/'/g, "'\\''") + "'";
}

// 把 docker run 的參數整理成可比對的形式（選項順序不同視為同一行指令）
function normalize(argv) {
  const a = argv.slice(argv[0] === 'docker' ? 2 : 1);
  const r = { d: false, rm: false, name: '', ports: [], envs: [], image: '', cmd: [] };
  let i = 0;
  while (i < a.length) {
    const t = a[i];
    if (t === '-d') r.d = true;
    else if (t === '--rm') r.rm = true;
    else if (t === '--name') { r.name = a[i + 1] || ''; i += 1; } else if (t === '-p') { r.ports.push(a[i + 1] || ''); i += 1; } else if (t === '-e') { r.envs.push(a[i + 1] || ''); i += 1; } else { r.image = t; r.cmd = a.slice(i + 1); break; }
    i += 1;
  }
  r.ports.sort();
  r.envs.sort();
  return JSON.stringify(r);
}

function sanitize(s, fallback) {
  if (!s || typeof s !== 'object' || !IMAGES[s.image]) return clone(fallback);
  const str = (v) => (typeof v === 'string' ? v.slice(0, 200) : '');
  return {
    image: s.image, d: !!s.d, rm: !!s.rm, bind: !!s.bind, name: str(s.name), cmd: str(s.cmd),
    ports: Array.isArray(s.ports) ? s.ports.slice(0, 2).map((p) => ({ h: str(p && p.h), c: str(p && p.c) })) : [],
    envs: Array.isArray(s.envs) ? s.envs.slice(0, 4).map((e) => ({ k: str(e && e.k), v: str(e && e.v) })) : [],
  };
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const isPort = (p) => /^\d+$/.test(p) && +p >= 1 && +p <= 65535;

export async function mount(el, ctx) {
  const { h, inlineMd, ansiToHtml, copyButton } = ctx.lib;
  el.append(h('style', {}, CSS));

  // 讀實跑紀錄；讀不到就只是少了「真實輸出」這一塊
  const runs = {};
  await Promise.all(RUN_FILES.map(async (n) => {
    try { runs[n] = await ctx.runs(n); } catch { runs[n] = null; }
  }));
  const step = (f, n) => (runs[f] && runs[f].steps[n - 1]) || null;
  const realIndex = new Map();
  for (const [f, n, label] of REAL) {
    const s = step(f, n);
    if (!s) continue;
    const key = normalize(split(s.cmd).tokens);
    if (!realIndex.has(key)) realIndex.set(key, []);
    realIndex.get(key).push({ f, n, s, label });
  }
  const randomName = (step('name', 4) && step('name', 4).output.trim()) || '';
  const pickedPort = (step('ports', 3) && step('ports', 3).output.trim()) || '';

  // ---- 狀態
  const savedMode = ctx.state.get('mode', -1);
  let mode = Number.isInteger(savedMode) && savedMode >= -1 && savedMode < TASKS.length ? savedMode : -1;
  const savedSolved = ctx.state.get('solved', []);
  const solved = new Set(Array.isArray(savedSolved) ? savedSolved.filter((i) => Number.isInteger(i) && i >= 0 && i < TASKS.length) : []);
  const keyOf = (m) => (m < 0 ? 's' : `t${m}`);
  const startOf = (m) => (m < 0 ? DEFAULT : TASKS[m].start);
  let st = sanitize(ctx.state.get(keyOf(mode), null), startOf(mode));

  // ---- 表單
  const modeBtns = [];
  const modes = h('div', { class: 'rg-modes', role: 'group', 'aria-label': '模式' }, h('span', {}, '模式：'));
  [[-1, '自由組合'], ...TASKS.map((_, i) => [i, `練習 ${i + 1}`])].forEach(([i, text]) => {
    const b = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-pressed': 'false' });
    b.addEventListener('click', () => setMode(i), { signal: ctx.signal });
    modeBtns.push({ i, b, text });
    modes.append(b);
  });
  const announce = h('div', { class: 'rg-sr', 'aria-live': 'polite' });
  const taskBox = h('div', { class: 'rg-task' });

  const presetSel = h('select', { id: `rg-preset-${Math.random().toString(36).slice(2, 8)}` },
    h('option', { value: '' }, '選一個範例載入…'),
    ...PRESETS.map((p, i) => h('option', { value: String(i) }, p.label)));
  const presetRow = h('div', { class: 'rg-presets' }, h('label', { for: presetSel.id }, '範例：'), presetSel);

  const imgSel = h('select', { 'aria-label': '映像' }, ...Object.keys(IMAGES).map((k) => h('option', { value: k }, k)));
  const chk = (label, key) => {
    const i = h('input', { type: 'checkbox' });
    i.addEventListener('change', () => { st[key] = i.checked; update(); }, { signal: ctx.signal });
    return [i, h('label', { class: 'rg-chk' }, i, label)];
  };
  const [dBox, dLbl] = chk('-d（背景執行）', 'd');
  const [rmBox, rmLbl] = chk('--rm（結束就刪掉）', 'rm');
  const [bindBox, bindLbl] = chk('-p 只綁 127.0.0.1', 'bind');
  const nameIn = h('input', { type: 'text', placeholder: '不填＝隨機名稱', 'aria-label': '--name 容器名稱', autocomplete: 'off', spellcheck: 'false', maxlength: '64' });
  const cmdIn = h('input', { type: 'text', placeholder: '不填＝用映像預設的指令', 'aria-label': '映像後面的指令', autocomplete: 'off', spellcheck: 'false', maxlength: '200' });
  const portRows = h('div', { class: 'rg-rows' });
  const envRows = h('div', { class: 'rg-rows' });
  const addPort = h('button', { type: 'button', class: 'ac-btn ac-btn--sm rg-add' }, '＋ 加一個 -p');
  const addEnv = h('button', { type: 'button', class: 'ac-btn ac-btn--sm rg-add' }, '＋ 加一個 -e');

  let built = { text: '', argv: [], extra: [], open: false };
  const cmdCode = h('code', {});
  const cmdBox = h('div', { class: 'rg-cmd', role: 'group', 'aria-label': '組出來的指令' }, cmdCode, copyButton(() => built.text, { label: '複製指令' }));
  const parts = h('ul', { class: 'rg-parts', 'aria-label': '每一段的意思' });
  const warns = h('div', { class: 'rg-warns' });
  const real = h('div', {});

  el.append(h('div', { class: 'rg' },
    modes, taskBox, presetRow, announce,
    h('div', { class: 'rg-form' },
      h('div', { class: 'rg-field' }, h('span', { class: 'rg-lbl' }, '映像'), imgSel),
      h('div', { class: 'rg-field' }, h('span', { class: 'rg-lbl' }, '--name'), nameIn),
      h('div', { class: 'rg-field is-wide' }, h('div', { class: 'rg-checks' }, dLbl, rmLbl, bindLbl)),
      h('div', { class: 'rg-field' }, h('span', { class: 'rg-lbl' }, '-p 主機埠 : 容器埠'), portRows, addPort),
      h('div', { class: 'rg-field' }, h('span', { class: 'rg-lbl' }, '-e 變數名稱 = 值'), envRows, addEnv),
      h('div', { class: 'rg-field is-wide' }, h('span', { class: 'rg-lbl' }, '映像後面的指令（選填）'), cmdIn)),
    cmdBox,
    h('h4', { class: 'rg-sub' }, '每一段在做什麼'), parts,
    h('h4', { class: 'rg-sub' }, '這樣跑會發生什麼'), warns,
    real));

  presetSel.addEventListener('change', () => {
    const p = PRESETS[Number(presetSel.value)];
    if (!p) return;
    st = clone(p.s);
    fill(); update();
  }, { signal: ctx.signal });
  imgSel.addEventListener('change', () => { st.image = imgSel.value; update(); }, { signal: ctx.signal });
  nameIn.addEventListener('input', () => { st.name = nameIn.value; update(); }, { signal: ctx.signal });
  cmdIn.addEventListener('input', () => { st.cmd = cmdIn.value; update(); }, { signal: ctx.signal });
  addPort.addEventListener('click', () => {
    if (st.ports.length >= 2) return;
    st.ports.push({ h: '', c: IMAGES[st.image].port || '80' });
    fill(); update();
    portRows.querySelector('.rg-row:last-child input')?.focus();
  }, { signal: ctx.signal });
  addEnv.addEventListener('click', () => {
    if (st.envs.length >= 4) return;
    st.envs.push({ k: '', v: '' });
    fill(); update();
    envRows.querySelector('.rg-row:last-child input')?.focus();
  }, { signal: ctx.signal });

  function rowInputs(list, i, keys, labels, sep) {
    const a = h('input', { type: 'text', value: list[i][keys[0]], placeholder: labels[0], 'aria-label': `${labels[0]}（第 ${i + 1} 列）`, autocomplete: 'off', spellcheck: 'false', maxlength: '64' });
    const b = h('input', { type: 'text', value: list[i][keys[1]], placeholder: labels[1], 'aria-label': `${labels[1]}（第 ${i + 1} 列）`, autocomplete: 'off', spellcheck: 'false', maxlength: '64' });
    a.addEventListener('input', () => { list[i][keys[0]] = a.value; update(); }, { signal: ctx.signal });
    b.addEventListener('input', () => { list[i][keys[1]] = b.value; update(); }, { signal: ctx.signal });
    const del = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `刪掉第 ${i + 1} 列` }, '刪');
    del.addEventListener('click', () => { list.splice(i, 1); fill(); update(); }, { signal: ctx.signal });
    return h('div', { class: 'rg-row' }, a, h('span', { class: 'sep', 'aria-hidden': 'true' }, sep), b, del);
  }

  function fill() {
    imgSel.value = st.image;
    dBox.checked = st.d; rmBox.checked = st.rm; bindBox.checked = st.bind;
    nameIn.value = st.name; cmdIn.value = st.cmd;
    portRows.textContent = '';
    st.ports.forEach((_, i) => portRows.append(rowInputs(st.ports, i, ['h', 'c'], ['主機埠（可留空）', '容器埠'], ':')));
    envRows.textContent = '';
    st.envs.forEach((_, i) => envRows.append(rowInputs(st.envs, i, ['k', 'v'], ['名稱', '值'], '=')));
    addPort.hidden = st.ports.length >= 2;
    addEnv.hidden = st.envs.length >= 4;
  }

  const portSpec = (p, s = st) => {
    const hp = p.h.trim(); const cp = p.c.trim();
    return s.bind ? `127.0.0.1:${hp}:${cp}` : (hp ? `${hp}:${cp}` : cp);
  };

  function build(s = st) {
    const argv = ['docker', 'run'];
    if (s.d) argv.push('-d');
    if (s.rm) argv.push('--rm');
    if (s.name.trim()) argv.push('--name', s.name.trim());
    for (const p of s.ports) if (p.c.trim()) argv.push('-p', portSpec(p, s));
    for (const e of s.envs) if (e.k.trim()) argv.push('-e', `${e.k.trim()}=${e.v}`);
    argv.push(s.image);
    const { tokens: extra, open } = split(s.cmd || '');
    argv.push(...extra);
    return { argv, extra, open, text: argv.map(quote).join(' ') };
  }

  // 範例選單：組出來的指令有實跑紀錄的，標上「有實跑」
  PRESETS.forEach((p, i) => {
    if (realIndex.has(normalize(build(p.s).argv))) presetSel.options[i + 1].textContent = `${p.label}（有實跑）`;
  });

  function facts() {
    return {
      cmd: built.extra,
      hasPort: (hp, cp) => st.ports.some((p) => p.h.trim() === hp && p.c.trim() === cp),
    };
  }

  function renderModes() {
    for (const { i, b, text } of modeBtns) {
      b.setAttribute('aria-pressed', String(i === mode));
      b.textContent = '';
      b.append(text);
      if (i >= 0 && solved.has(i)) b.append(' ', h('span', { class: 'rg-tick', 'aria-hidden': 'true' }, '✓'), h('span', { class: 'rg-sr' }, '（已完成）'));
    }
  }

  function renderTask() {
    presetRow.hidden = mode >= 0;
    taskBox.textContent = '';
    if (mode < 0) {
      taskBox.className = 'rg-task';
      taskBox.append(
        h('h4', {}, '自由組合'),
        h('p', { html: inlineMd(`勾選參數組出指令，下面會逐段解釋、提醒會發生什麼；指令剛好實跑過時，直接顯示真實輸出。也可以從「範例」載入。四個練習題在上面（已完成 ${solved.size}／${TASKS.length}）。`) }));
      return;
    }
    const t = TASKS[mode];
    const x = facts();
    const results = t.checks.map(([label, fn]) => [label, !!fn(st, x)]);
    const okCount = results.filter((r) => r[1]).length;
    const all = okCount === results.length;
    if (all && !solved.has(mode)) {
      solved.add(mode);
      ctx.state.set('solved', [...solved]);
      renderModes();
      announce.textContent = `練習 ${mode + 1} 完成`;
    }
    taskBox.className = `rg-task${all ? ' is-done' : ''}`;
    taskBox.append(
      h('h4', {}, `練習 ${mode + 1}：${t.title}`,
        h('span', { class: `ac-badge${all ? ' ac-badge--ok' : ''}` }, all ? '完成' : `${okCount}／${results.length}`)),
      h('p', { html: inlineMd(t.goal) }),
      h('ul', { class: 'rg-checks-list', 'aria-label': '條件' }, ...results.map(([label, ok]) => h('li', { class: ok ? 'is-ok' : '' },
        h('span', { class: 'mk', 'aria-hidden': 'true' }, ok ? '✓' : '○'),
        h('span', {}, h('span', { html: inlineMd(label) }), h('span', { class: 'rg-sr' }, ok ? '（已符合）' : '（還沒符合）'))))),
      ...(all ? [h('p', { html: inlineMd('條件都符合了。按指令右邊的複製按鈕，到自己的電腦跑一次，再用 `docker ps` 看結果。') })] : []));
  }

  function setMode(i) {
    mode = i;
    ctx.state.set('mode', mode);
    st = sanitize(ctx.state.get(keyOf(mode), null), startOf(mode));
    presetSel.value = '';
    announce.textContent = '';
    renderModes();
    fill(); update();
  }

  function update() {
    built = build();
    const img = IMAGES[st.image];
    const cmdTokens = built.extra;
    const hasCmd = cmdTokens.length > 0;
    const dashCmd = hasCmd && cmdTokens[0].startsWith('-');
    const nm = st.name.trim();
    const matches = realIndex.get(normalize(built.argv)) || [];

    // ---- 指令本身（寫錯位置的選項加波浪底線）
    const shown = built.argv.map((t, i) => {
      const q = esc(quote(t));
      return dashCmd && i === built.argv.length - cmdTokens.length ? `<span class="bad">${q}</span>` : q;
    });
    cmdCode.innerHTML = `<span class="p">$ </span>${shown.join(' ')}`;

    // ---- 每一段
    parts.textContent = '';
    const part = (code, md) => parts.append(h('li', {}, h('code', {}, code), h('span', { html: inlineMd(md) })));
    part('docker run', '用映像建立一個新容器並啟動它（本機沒有這個映像時會先自動下載）。');
    if (st.d) part('-d', '背景執行（detach）：終端機只印出容器 ID 就回來，容器的輸出要用 `docker logs` 看。');
    if (st.rm) part('--rm', '容器結束時自動刪掉，不會在 `docker ps -a` 留下 `Exited` 的容器。');
    if (nm) part(`--name ${nm}`, `給容器取名字，之後 \`docker logs ${nm}\`、\`docker stop ${nm}\` 都用這個名字。`);
    for (const p of st.ports) {
      if (!p.c.trim()) continue;
      const hp = p.h.trim();
      part(`-p ${portSpec(p)}`, `${hp ? `主機的 ${hp} 埠` : '主機上一個由 Docker 挑的空埠'}轉到容器的 ${p.c.trim()} 埠；${st.bind ? '只綁 `127.0.0.1`，只有這台電腦自己連得到' : '綁在主機所有的網路介面，區網其他電腦也連得到'}。`);
    }
    for (const e of st.envs) if (e.k.trim()) part(`-e ${e.k.trim()}=${e.v}`, `在容器裡設環境變數 \`${e.k.trim()}\`，容器裡的程式讀它拿設定。`);
    part(st.image, `映像：${img.what}。`);
    if (hasCmd) {
      part(cmdTokens.map(quote).join(' '), dashCmd
        ? '映像後面的東西全部交給容器，當成**要在容器裡執行的指令**——這裡的 `' + cmdTokens[0] + '` 不是 `docker run` 的選項。'
        : '取代映像預設的指令：容器啟動後跑這個，它結束容器就結束。');
    }

    // ---- 會發生什麼
    warns.textContent = '';
    const w = (level, md, pre) => {
      const p = h('div', { class: `rg-w is-${level}` }, h('span', { html: inlineMd(md) }));
      if (pre) p.append(h('pre', { html: ansiToHtml(pre.replace(/\n$/, '')) }));
      warns.append(p);
    };
    if (built.open) w('bad', '映像後面的指令有引號沒有成對（`\'` 或 `"`），shell 會等你把引號補完，指令根本不會送出。');
    if (nm && !/^[a-zA-Z0-9][a-zA-Z0-9_.-]+$/.test(nm)) w('bad', `名稱 \`${nm}\` 不合法：至少 2 個字元，只能用英文字母、數字和 \`_ . -\`，而且要用英數字開頭。Docker 會拒絕建立容器。`);
    for (const e of st.envs) {
      const k = e.k.trim();
      if (k && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) w('warn', `環境變數名稱 \`${k}\` 有空白或特殊字元，程式通常讀不到；習慣用大寫英文、數字與底線。`);
    }

    if (dashCmd) {
      const o = step('order', 1);
      const exact = matches.some((m) => m.f === 'order');
      w('bad', `\`${cmdTokens[0]}\` 寫在映像名稱**後面**，Docker 不會把它當成 \`docker run\` 的選項，而是整串交給容器當成要執行的指令。選項要移到映像名稱前面。${exact ? '真機結果在下面。' : `把 \`-d\` 寫在 nginx 映像後面時，真機是這樣（\`order.json\` 第 1 步，結束碼 ${o ? o.exit_code : 127}）；其他映像、其他選項的錯誤訊息不同，但一樣不是你要的效果：`}`, exact ? null : (o && o.output));
    } else if (img.kind === 'tool' && !hasCmd) {
      w('bad', `\`alpine:3.22\` 預設只跑 \`/bin/sh\`。沒有給指令、也沒有用 \`-it\` 接上終端機，shell 讀不到輸入就馬上結束，${st.d ? '`-d` 印出容器 ID 時它其實已經 `Exited (0)` 了' : '指令一下就回到提示字元、什麼都沒印'}。原因與查法見[第 3 單元](../lifecycle-debug/)。想進去操作就用 \`docker run -it --rm alpine:3.22 sh\`。`);
    } else if (img.kind === 'tool') {
      w(st.d ? 'warn' : 'ok', st.d
        ? '指令在背景跑完，容器就結束；輸出不會印在終端機，要用 `docker logs` 看。一次性的指令通常不加 `-d`。'
        : '前景執行：指令的輸出直接印在終端機，跑完容器就結束、回到提示字元。');
      if (!st.rm) w('warn', '沒有 `--rm`：跑完的容器會以 `Exited (0)` 留在 `docker ps -a` 裡，占著名稱和磁碟（實跑 `rm.json` 第 2 步）。一次性的指令建議加 `--rm`。');
    } else if (hasCmd) {
      w('note', `映像後面有指令：容器啟動後改跑 \`${cmdTokens.map(quote).join(' ')}\`，**不會**啟動 ${img.app} 服務；這個指令結束，容器就結束${st.d ? '（`-d` 讓輸出不印在終端機，要用 `docker logs` 看）' : ''}。`);
    } else if (!st.d) {
      w('warn', `沒有 \`-d\`：${img.app} 是長駐的服務，輸出會一直印在終端機，**不會回到提示字元**，要按 <kbd>Ctrl</kbd>+<kbd>C</kbd> 才停（實跑 \`fg.json\` 第 2 步）。服務通常加 \`-d\` 放到背景。`);
      if (st.rm) w('note', '`--rm` 加前景執行：按 <kbd>Ctrl</kbd>+<kbd>C</kbd> 停掉之後，容器也跟著被刪掉。');
    } else {
      w('ok', `容器會在背景持續執行。用 \`docker ps\` 確認 \`STATUS\` 是 \`Up\`，\`docker logs ${nm || '<名稱>'}\` 看輸出。`);
    }
    if (img.needEnv && !hasCmd && !st.envs.some((e) => e.k.trim() === img.needEnv && e.v.trim() !== '')) {
      w('bad', `沒有給 \`-e ${img.needEnv}=…\`：PostgreSQL 映像第一次啟動找不到密碼，會印出錯誤後**一啟動就結束**（\`Exited (1)\`）。[第 3 單元](../lifecycle-debug/)有這段實跑與除錯過程。`);
    }

    const ports = st.ports.filter((p) => p.c.trim());
    if (img.kind === 'service' && !hasCmd && !ports.length && st.d) {
      w('note', `沒有 \`-p\`：容器裡的 ${img.app} 在跑，但主機（瀏覽器）連不進去，\`docker ps\` 的 \`PORTS\` 只會顯示 \`${img.port}/tcp\`（實跑 \`fg.json\` 第 4 步）。`);
    }
    if (ports.length && img.kind === 'tool') w('warn', '`alpine:3.22` 裡沒有任何服務在聽埠，`-p` 轉過去也沒有程式接。');
    let portBad = false;
    for (const p of ports) {
      const cp = p.c.trim(); const hp = p.h.trim();
      if (!isPort(cp)) { w('bad', `容器埠 \`${cp}\` 不是 1–65535 的數字。`); portBad = true; continue; }
      if (hp && !isPort(hp)) { w('bad', `主機埠 \`${hp}\` 不是 1–65535 的數字。`); portBad = true; continue; }
      if (img.port && !hasCmd && cp !== img.port) {
        const wp = step('wrong-port', 2);
        w('bad', `\`${st.image}\` 在容器裡聽的是 **${img.port}**，你轉到的是容器的 **${cp}**：連線會被轉進容器，但那裡沒有程式在聽。容器埠要寫映像裡的程式聽的埠（\`-p ${hp || '主機埠'}:${img.port}\`）。在容器裡連一個沒人聽的埠，真機是這樣（\`wrong-port.json\` 第 2 步，nginx 容器裡連 8080）：`, wp ? wp.output : null);
      }
    }
    if (!portBad && ports.length === 2) {
      const a = ports[0].h.trim(); const b = ports[1].h.trim();
      if (a && a === b) w('bad', `兩個 \`-p\` 都要用主機的 ${a} 埠：主機上一個埠只能給一個人用，這個容器會啟動失敗（**示意，未實跑**：錄製環境不能指定主機埠。真實的錯誤訊息會有 \`port is already allocated\`）。`);
    }
    if (!portBad && ports.length) {
      if (ports.some((p) => p.h.trim())) {
        w('note', '主機上已經有別的容器（或程式）用了同一個主機埠時，這個容器會啟動失敗（訊息有 `port is already allocated` 或 `address already in use`；錄製環境無法重現，未實跑）。換一個主機埠就好，容器埠不用改。');
      } else {
        w('note', `主機埠留空：Docker 自己挑一個空的主機埠，用 \`docker port ${nm || '<名稱>'}\` 查。實跑時挑到的是 \`${pickedPort || '127.0.0.1:32772'}\`（\`ports.json\` 第 3 步）。`);
      }
    }
    if (nm) w('note', `已經有叫 \`${nm}\` 的容器（**就算已經停止**）時，會出現名稱衝突，容器不會建立（實跑 \`name.json\` 第 1 步）。先 \`docker rm ${nm}\` 或換一個名字。`);
    else w('note', `沒給 \`--name\`：Docker 隨機取一個「形容詞_科學家」的名字${randomName ? `（實跑時是 \`${randomName}\`）` : ''}，之後的指令要先用 \`docker ps\` 查出這個名字。`);

    // ---- 真實輸出
    real.textContent = '';
    if (matches.length) {
      for (const m of matches) {
        const lines = m.s.output.replace(/\n$/, '').split('\n');
        const out = lines.length > 14 ? [`…（前面省略 ${lines.length - 12} 行）`, ...lines.slice(-12)].join('\n') : lines.join('\n');
        real.append(h('div', { class: 'rg-real' },
          h('h4', {}, `真機實跑過這行指令：runs/${m.f}.json 第 ${m.n} 步${m.label ? `・${m.label}` : ''}`),
          h('pre', { html: ansiToHtml(out || '（沒有輸出）') }),
          h('p', { html: inlineMd(`結束碼 ${m.s.exit_code}，耗時 ${m.s.duration_ms} ms。${m.s.note || ''}`) })));
      }
    } else {
      real.append(h('p', { class: 'rg-w', html: inlineMd(st.bind && st.ports.some((p) => p.h.trim())
        ? '這行指令沒有實跑紀錄（錄製環境只能寫 `-p 127.0.0.1::容器埠`，不能指定主機埠）。請在自己的電腦跑跑看。'
        : '這行指令沒有實跑紀錄。「範例」選單裡標「有實跑」的組合看得到真實輸出；其他組合請在自己的電腦跑跑看。') }));
    }

    ctx.state.set(keyOf(mode), st);
    renderTask();
  }

  renderModes();
  fill();
  update();
}
