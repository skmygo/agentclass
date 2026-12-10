// docker run 指令產生器：勾選參數，即時組出指令、逐段解釋，並提醒「這樣跑會發生什麼事」。
// 組出來的指令剛好等於某一步實跑紀錄時，直接顯示那一步的真實輸出（ctx.runs 讀 runs/*.json）。
// 沒錄過的組合只給文字說明，不產生假的終端機輸出。

const CSS = `
.rg { display: grid; gap: .8rem; font-size: .92rem; }
.rg-presets { display: flex; flex-wrap: wrap; gap: .35rem; align-items: center; }
.rg-presets > span { font-size: .82rem; color: var(--ac-fg-muted); margin-right: .2rem; }
.rg-presets .ac-btn { font-size: .8rem; min-height: 36px; }
.rg-form { display: grid; gap: .55rem; grid-template-columns: 1fr; }
@container (min-width: 620px) { .rg-form { grid-template-columns: 1fr 1fr; } }
.rg-field { display: grid; gap: .25rem; min-width: 0; }
.rg-field > .rg-lbl { font-size: .8rem; color: var(--ac-fg-muted); font-weight: 600; }
.rg-field.is-wide { grid-column: 1 / -1; }
.rg input[type="text"], .rg select { min-height: 36px; padding: 0 .5rem; font: inherit; font-size: .88rem; background: var(--ac-surface); color: var(--ac-fg); border: 1px solid var(--ac-border-strong); border-radius: 6px; min-width: 0; width: 100%; box-sizing: border-box; }
.rg input[type="text"]:focus-visible, .rg select:focus-visible { outline: 2px solid var(--ac-focus-ring, var(--ac-accent)); outline-offset: 1px; }
.rg input.is-bad { border-color: var(--ac-danger); }
.rg-checks { display: flex; flex-wrap: wrap; gap: .3rem 1rem; }
.rg-chk { display: inline-flex; gap: .4rem; align-items: center; min-height: 36px; cursor: pointer; font-family: var(--ac-font-mono); font-size: .85rem; }
.rg-chk input { width: 1.1rem; height: 1.1rem; accent-color: var(--ac-accent); }
.rg-rows { display: grid; gap: .35rem; }
.rg-row { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr) auto; gap: .35rem; align-items: center; }
.rg-row .sep { font-family: var(--ac-font-mono); color: var(--ac-fg-muted); }
.rg-row .ac-btn, .rg-add { min-height: 36px; font-size: .8rem; }
.rg-add { justify-self: start; }
.rg-cmd { display: flex; gap: .4rem; align-items: flex-start; padding: .55rem .7rem; background: var(--ac-term-bg); color: var(--ac-term-fg); border-radius: var(--ac-radius-sm); }
.rg-cmd code { flex: 1; min-width: 0; font-family: var(--ac-font-mono); font-size: .85rem; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; background: none; color: inherit; padding: 0; }
.rg-cmd code .p { color: var(--ac-term-prompt); }
.rg-cmd .ac-copy { color: var(--ac-term-fg); flex: none; }
.rg-parts { margin: 0; padding: 0; list-style: none; display: grid; gap: .3rem; }
.rg-parts li { display: grid; grid-template-columns: minmax(6.5rem, auto) minmax(0, 1fr); gap: .6rem; align-items: baseline; padding: .25rem 0; border-bottom: 1px solid var(--ac-border); font-size: .86rem; }
.rg-parts li > code { font-size: .8rem; overflow-wrap: anywhere; }
@container (max-width: 420px) { .rg-parts li { grid-template-columns: 1fr; gap: .1rem; } }
.rg-warns { display: grid; gap: .4rem; }
.rg-w { margin: 0; padding: .5rem .75rem; border-left: 3px solid var(--ac-info, var(--ac-accent)); background: var(--ac-info-soft, var(--ac-accent-soft)); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.7; font-size: .88rem; }
.rg-w.is-warn { border-left-color: var(--ac-warn); background: var(--ac-warn-soft); }
.rg-w.is-bad { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.rg-w.is-ok { border-left-color: var(--ac-ok); background: var(--ac-ok-soft); }
.rg-w pre, .rg-real pre { margin: .4rem 0 0; padding: .45rem .6rem; background: var(--ac-term-bg); color: var(--ac-term-fg); border-radius: 6px; font-family: var(--ac-font-mono); font-size: .78rem; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.rg-real { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .5rem .7rem; }
.rg-real h4 { margin: 0; font-size: .85rem; }
.rg-real p { margin: .2rem 0 0; font-size: .84rem; color: var(--ac-fg-muted); }
.rg h4.rg-sub { margin: 0; font-size: .85rem; color: var(--ac-fg-muted); }
`;

const IMAGES = {
  'nginx:1.31': { port: '80', kind: 'service', what: 'nginx 網頁伺服器，容器裡聽 80 埠，會一直執行' },
  'alpine:3.22': { port: null, kind: 'tool', what: '很小的 Linux 工具箱，預設只跑 `/bin/sh`，沒有任何服務' },
  'postgres:18-alpine': { port: '5432', kind: 'service', what: 'PostgreSQL 資料庫，容器裡聽 5432 埠，必須用 `-e POSTGRES_PASSWORD` 給密碼', needEnv: 'POSTGRES_PASSWORD' },
  'redis:8-alpine': { port: '6379', kind: 'service', what: 'Redis 資料庫，容器裡聽 6379 埠，會一直執行' },
};

// 實跑紀錄裡的 docker run 步驟：[檔名, 第幾步]
const REAL = [['fg', 1], ['fg', 2], ['fg', 3], ['name', 2], ['rm', 1], ['rm', 3], ['env', 1], ['env', 2], ['env', 3], ['ports', 1], ['ports', 4]];

const PRESETS = [
  { label: '一次性指令', s: { image: 'alpine:3.22', d: false, rm: true, name: '', bind: false, ports: [], envs: [], cmd: "echo '哈囉，容器'" } },
  { label: '背景跑 nginx', s: { image: 'nginx:1.31', d: true, rm: false, name: 'web', bind: false, ports: [], envs: [], cmd: '' } },
  { label: '傳環境變數', s: { image: 'alpine:3.22', d: false, rm: true, name: '', bind: false, ports: [], envs: [{ k: 'APP_MODE', v: 'production' }, { k: 'GREETING', v: '哈囉' }], cmd: 'env' } },
  { label: '開一個埠', s: { image: 'nginx:1.31', d: true, rm: false, name: 'site', bind: true, ports: [{ h: '', c: '80' }], envs: [], cmd: '' } },
  { label: '你的電腦上常見寫法', s: { image: 'nginx:1.31', d: true, rm: true, name: 'web', bind: false, ports: [{ h: '8080', c: '80' }], envs: [], cmd: '' } },
];

const DEFAULT = PRESETS[4].s;

// 簡單的 shell 斷詞（處理單引號、雙引號、空白）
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
  return out;
}

function quote(t) {
  if (t === '') return "''";
  if (/^[\w@%+=:,./-]+$/.test(t)) return t;
  return "'" + t.replace(/'/g, "'\\''") + "'";
}

// 把 docker run 的參數整理成可比對的形式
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

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function mount(el, ctx) {
  const { h, inlineMd, ansiToHtml, copyButton } = ctx.lib;
  el.append(h('style', {}, CSS));

  // 讀實跑紀錄；讀不到就只是少了「真實輸出」這一塊
  const runs = {};
  await Promise.all(['fg', 'name', 'rm', 'env', 'ports', 'wrong-port'].map(async (n) => {
    try { runs[n] = await ctx.runs(n); } catch { runs[n] = null; }
  }));
  const realIndex = new Map();
  for (const [f, n] of REAL) {
    const s = runs[f] && runs[f].steps[n - 1];
    if (s) realIndex.set(normalize(split(s.cmd)), { f, n, s });
  }

  const saved = ctx.state.get('s', null);
  let st = JSON.parse(JSON.stringify(saved && saved.image && IMAGES[saved.image] ? saved : DEFAULT));

  // ---- 表單
  const imgSel = h('select', { 'aria-label': '映像' }, ...Object.keys(IMAGES).map((k) => h('option', { value: k }, k)));
  const chk = (label, key) => {
    const i = h('input', { type: 'checkbox' });
    i.addEventListener('change', () => { st[key] = i.checked; update(); }, { signal: ctx.signal });
    return [i, h('label', { class: 'rg-chk' }, i, label)];
  };
  const [dBox, dLbl] = chk('-d（背景執行）', 'd');
  const [rmBox, rmLbl] = chk('--rm（結束就刪掉）', 'rm');
  const [bindBox, bindLbl] = chk('-p 只綁 127.0.0.1', 'bind');
  const nameIn = h('input', { type: 'text', placeholder: '不填＝隨機名稱', 'aria-label': '--name 容器名稱', autocomplete: 'off', spellcheck: 'false' });
  const cmdIn = h('input', { type: 'text', placeholder: '不填＝用映像預設的指令', 'aria-label': '要執行的指令', autocomplete: 'off', spellcheck: 'false' });
  const portRows = h('div', { class: 'rg-rows' });
  const envRows = h('div', { class: 'rg-rows' });
  const addPort = h('button', { type: 'button', class: 'ac-btn ac-btn--sm rg-add' }, '＋ 加一個 -p');
  const addEnv = h('button', { type: 'button', class: 'ac-btn ac-btn--sm rg-add' }, '＋ 加一個 -e');

  const cmdCode = h('code', { 'aria-live': 'polite' });
  const cmdBox = h('div', { class: 'rg-cmd' }, cmdCode, copyButton(() => built.text, { label: '複製指令' }));
  const parts = h('ul', { class: 'rg-parts', 'aria-label': '每一段的意思' });
  const warns = h('div', { class: 'rg-warns', 'aria-live': 'polite' });
  const real = h('div', {});

  el.append(h('div', { class: 'rg' },
    h('div', { class: 'rg-presets', role: 'group', 'aria-label': '範例' }, h('span', {}, '範例：'),
      ...PRESETS.map((p) => h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { st = JSON.parse(JSON.stringify(p.s)); fill(); update(); } }, p.label))),
    h('div', { class: 'rg-form' },
      h('div', { class: 'rg-field' }, h('span', { class: 'rg-lbl' }, '映像'), imgSel),
      h('div', { class: 'rg-field' }, h('span', { class: 'rg-lbl' }, '--name'), nameIn),
      h('div', { class: 'rg-field is-wide' }, h('div', { class: 'rg-checks' }, dLbl, rmLbl, bindLbl)),
      h('div', { class: 'rg-field' }, h('span', { class: 'rg-lbl' }, '-p 主機埠 : 容器埠'), portRows, addPort),
      h('div', { class: 'rg-field' }, h('span', { class: 'rg-lbl' }, '-e 變數名稱 = 值'), envRows, addEnv),
      h('div', { class: 'rg-field is-wide' }, h('span', { class: 'rg-lbl' }, '映像後面的指令'), cmdIn)),
    cmdBox,
    h('h4', { class: 'rg-sub' }, '每一段在做什麼'), parts,
    h('h4', { class: 'rg-sub' }, '這樣跑會發生什麼'), warns,
    real));

  imgSel.addEventListener('change', () => { st.image = imgSel.value; update(); }, { signal: ctx.signal });
  nameIn.addEventListener('input', () => { st.name = nameIn.value; update(); }, { signal: ctx.signal });
  cmdIn.addEventListener('input', () => { st.cmd = cmdIn.value; update(); }, { signal: ctx.signal });
  addPort.addEventListener('click', () => { if (st.ports.length < 2) { st.ports.push({ h: '', c: IMAGES[st.image].port || '80' }); fill(); update(); } }, { signal: ctx.signal });
  addEnv.addEventListener('click', () => { if (st.envs.length < 4) { st.envs.push({ k: '', v: '' }); fill(); update(); } }, { signal: ctx.signal });

  function rowInputs(list, i, keys, labels, seps) {
    const a = h('input', { type: 'text', value: list[i][keys[0]], placeholder: labels[0], 'aria-label': `${labels[0]}（第 ${i + 1} 列）`, autocomplete: 'off', spellcheck: 'false' });
    const b = h('input', { type: 'text', value: list[i][keys[1]], placeholder: labels[1], 'aria-label': `${labels[1]}（第 ${i + 1} 列）`, autocomplete: 'off', spellcheck: 'false' });
    a.addEventListener('input', () => { list[i][keys[0]] = a.value; update(); }, { signal: ctx.signal });
    b.addEventListener('input', () => { list[i][keys[1]] = b.value; update(); }, { signal: ctx.signal });
    const del = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `刪掉第 ${i + 1} 列` }, '刪');
    del.addEventListener('click', () => { list.splice(i, 1); fill(); update(); }, { signal: ctx.signal });
    return h('div', { class: 'rg-row' }, a, h('span', { class: 'sep', 'aria-hidden': 'true' }, seps), b, del);
  }

  function fill() {
    imgSel.value = st.image;
    dBox.checked = !!st.d; rmBox.checked = !!st.rm; bindBox.checked = !!st.bind;
    nameIn.value = st.name || ''; cmdIn.value = st.cmd || '';
    portRows.textContent = '';
    st.ports.forEach((_, i) => portRows.append(rowInputs(st.ports, i, ['h', 'c'], ['主機埠（可留空）', '容器埠'], ':')));
    envRows.textContent = '';
    st.envs.forEach((_, i) => envRows.append(rowInputs(st.envs, i, ['k', 'v'], ['名稱', '值'], '=')));
    addPort.hidden = st.ports.length >= 2;
    addEnv.hidden = st.envs.length >= 4;
  }

  let built = { text: '', argv: [] };

  function build() {
    const argv = ['docker', 'run'];
    if (st.d) argv.push('-d');
    if (st.rm) argv.push('--rm');
    if (st.name.trim()) argv.push('--name', st.name.trim());
    for (const p of st.ports) {
      const hp = p.h.trim(); const cp = p.c.trim();
      if (!cp) continue;
      argv.push('-p', st.bind ? `127.0.0.1:${hp}:${cp}` : (hp ? `${hp}:${cp}` : cp));
    }
    for (const e of st.envs) if (e.k.trim()) argv.push('-e', `${e.k.trim()}=${e.v}`);
    argv.push(st.image);
    const extra = split(st.cmd || '');
    argv.push(...extra);
    return { argv, extra, text: argv.map(quote).join(' ') };
  }

  function update() {
    built = build();
    const img = IMAGES[st.image];
    const hasCmd = built.extra.length > 0;
    cmdCode.innerHTML = `<span class="p">$ </span>${esc(built.text)}`;

    // ---- 每一段
    parts.textContent = '';
    const part = (code, md) => parts.append(h('li', {}, h('code', {}, code), h('span', { html: inlineMd(md) })));
    part('docker run', '用映像建立一個新容器並啟動它（等於 `docker create` ＋ `docker start`）。');
    if (st.d) part('-d', '背景執行（detach）：終端機只印出容器 ID 就回來，輸出要用 `docker logs` 看。');
    if (st.rm) part('--rm', '容器結束時自動刪掉，不會在 `docker ps -a` 留下一堆 `Exited` 的容器。');
    if (st.name.trim()) part(`--name ${st.name.trim()}`, `給容器取名字，之後 \`docker logs ${st.name.trim()}\`、\`docker stop ${st.name.trim()}\` 都用這個名字。`);
    for (const p of st.ports) {
      if (!p.c.trim()) continue;
      const hp = p.h.trim();
      const spec = st.bind ? `127.0.0.1:${hp}:${p.c.trim()}` : (hp ? `${hp}:${p.c.trim()}` : p.c.trim());
      part(`-p ${spec}`, `${hp ? `主機的 ${hp} 埠` : '主機上一個由 Docker 挑的空埠'}轉到容器的 ${p.c.trim()} 埠；${st.bind ? '只綁 `127.0.0.1`，只有這台電腦自己連得到' : '綁在所有網路介面上，區網其他電腦也連得到'}。`);
    }
    for (const e of st.envs) if (e.k.trim()) part(`-e ${e.k.trim()}=${e.v}`, `在容器裡設環境變數 \`${e.k.trim()}\`，程式讀它拿設定。`);
    part(st.image, `映像：${img.what}。本機沒有就先自動下載。`);
    if (hasCmd) part(built.extra.map(quote).join(' '), '取代映像預設的指令：容器啟動後跑這個，它結束容器就結束。');

    // ---- 會發生什麼
    warns.textContent = '';
    const w = (level, md, pre) => {
      const p = h('div', { class: `rg-w is-${level}` }, h('span', { html: inlineMd(md) }));
      if (pre) p.append(h('pre', { html: ansiToHtml(pre) }));
      warns.append(p);
    };
    const nm = st.name.trim();
    if (nm && !/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(nm)) w('bad', `名稱 \`${nm}\` 不合法：只能用英文字母、數字和 \`_ . -\`，而且要用英數字開頭。Docker 會直接拒絕建立。`);
    for (const e of st.envs) if (e.k.trim() && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(e.k.trim())) w('warn', `環境變數名稱 \`${e.k.trim()}\` 有空白或特殊字元，程式通常讀不到；習慣用大寫英文與底線。`);

    if (img.kind === 'tool' && !hasCmd) {
      w('bad', `\`alpine:3.22\` 預設只跑 \`/bin/sh\`。沒有給指令、也沒有 \`-it\` 接上終端機，shell 讀不到輸入就馬上結束，${st.d ? '`-d` 印出容器 ID 後它就已經是 `Exited (0)` 了' : '指令一下就回到提示字元、什麼都沒印'}。原因與查法見[第 3 單元](../lifecycle-debug/)。要互動就用 \`docker run -it --rm alpine:3.22 sh\`。`);
    } else if (img.kind === 'tool') {
      w(st.d ? 'warn' : 'ok', st.d
        ? '指令在背景跑完容器就結束；輸出不會印在終端機，要用 `docker logs` 看。一次性的指令通常不加 `-d`。'
        : '前景執行：指令的輸出直接印在終端機，跑完容器就結束、回到提示字元。');
      if (!st.rm) w('warn', '沒有 `--rm`：跑完的容器會以 `Exited (0)` 留在 `docker ps -a` 裡，佔著名稱和磁碟（實跑 `rm.json` 第 2 步）。一次性的指令建議加 `--rm`。');
    } else if (!st.d && !hasCmd) {
      w('warn', '沒有 `-d`：這是長駐的服務，輸出會一直印在終端機，**不會回到提示字元**，按 <kbd>Ctrl</kbd>+<kbd>C</kbd> 才會停（實跑 `fg.json` 第 2 步）。服務通常加 `-d` 放到背景。');
    } else if (st.d) {
      w('ok', '容器會在背景持續執行。用 `docker ps` 確認狀態、`docker logs' + (nm ? ` ${nm}` : ' <名稱>') + '` 看輸出。');
    }
    if (img.needEnv && !st.envs.some((e) => e.k.trim() === img.needEnv && e.v !== '')) {
      w('bad', `沒有給 \`-e ${img.needEnv}=…\`：PostgreSQL 映像第一次啟動找不到密碼，會印出錯誤後**一啟動就結束**（\`Exited (1)\`）。第 3 單元有這段[實跑與除錯過程](../lifecycle-debug/)。`);
    }
    if (st.rm && !st.d && img.kind === 'service' && !hasCmd) w('note', '`--rm` 加前景執行：按 Ctrl+C 停掉之後容器就會被刪掉。');

    const ports = st.ports.filter((p) => p.c.trim());
    if (ports.length && img.kind === 'tool') w('warn', '`alpine:3.22` 裡沒有任何服務在聽埠，`-p` 轉過去也沒人接。');
    for (const p of ports) {
      const cp = p.c.trim(); const hp = p.h.trim();
      if (!/^\d+$/.test(cp) || +cp < 1 || +cp > 65535) { w('bad', `容器埠 \`${cp}\` 不是 1–65535 的數字。`); continue; }
      if (hp && (!/^\d+$/.test(hp) || +hp < 1 || +hp > 65535)) { w('bad', `主機埠 \`${hp}\` 不是 1–65535 的數字。`); continue; }
      if (img.port && cp !== img.port) {
        const wp = runs['wrong-port'] && runs['wrong-port'].steps[1];
        w('bad', `\`${st.image}\` 在容器裡聽的是 **${img.port}**，你轉到的是容器的 **${cp}**：連線會被轉進容器，但那裡沒人在聽，連不到。在容器裡直接連一個沒人聽的埠，真機是這樣（\`wrong-port.json\` 第 2 步，nginx 容器裡連 8080）：`, wp ? wp.output : null);
      }
    }
    if (ports.length === 2) {
      const a = ports[0].h.trim(); const b = ports[1].h.trim();
      if (a && a === b) w('bad', `兩個 \`-p\` 都要用主機的 ${a} 埠：主機上一個埠只能給一個人用，Docker 會拒絕啟動這個容器（**示意**：錄製環境不能指定主機埠，無法重現這個錯誤，訊息大意是「port is already allocated／address already in use」）。`);
    }
    if (ports.some((p) => p.h.trim()) && !st.bind) w('note', '另一個容器（或主機上其他程式）已經在用同一個主機埠的話，這個容器會啟動失敗。換一個主機埠就好，容器埠不用改。');
    if (nm) w('note', `已經有叫 \`${nm}\` 的容器（**就算已經停止**）時，會出現名稱衝突、容器不會建立（實跑 \`name.json\` 第 1 步）。先 \`docker rm ${nm}\` 或換名字。`);
    else w('note', '沒給 `--name`：Docker 會隨機取一個「形容詞_人名」的名字（實跑時是 `wonderful_cannon`），之後的指令要先查出這個名字。');

    // ---- 真實輸出
    real.textContent = '';
    const m = realIndex.get(normalize(built.argv));
    if (m) {
      const lines = m.s.output.replace(/\n$/, '').split('\n');
      const shown = lines.length > 14 ? ['…（前面省略 ' + (lines.length - 12) + ' 行）', ...lines.slice(-12)].join('\n') : lines.join('\n');
      real.append(h('div', { class: 'rg-real' },
        h('h4', {}, `真機實跑過這個指令：runs/${m.f}.json 第 ${m.n} 步`),
        h('pre', { html: ansiToHtml(shown || '（沒有輸出）') }),
        h('p', { html: inlineMd(`結束碼 ${m.s.exit_code}，耗時 ${m.s.duration_ms} ms。${m.s.note || ''}`) })));
    } else {
      real.append(h('p', { class: 'rg-w', html: inlineMd('這個組合沒有錄製實跑紀錄（上面的範例按鈕都有）。要看真實輸出，到自己的電腦跑一次。') }));
    }
    ctx.state.set('s', st);
  }

  fill();
  update();
}
