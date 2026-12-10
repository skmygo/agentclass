// 埠對應圖解：主機上的埠怎麼轉進容器。讀者設定三個容器的 -p（主機埠、容器埠、綁哪個位址），
// 再從「本機瀏覽器」或「區網另一台電腦」連某個主機埠，逐站看連線走到哪裡、在哪裡失敗。
// 四個任務各給一個壞掉的設定，讀者修好並按「連線」驗證成功才算完成（進度存在 ctx.state）。
// 「那個埠沒有程式在聽」的真機輸出取自 runs/wrong-port.json 第 2 步；主機埠衝突在錄製環境無法重現，只用文字標為示意。

const CSS = `
.pm { display: grid; gap: .8rem; font-size: .92rem; padding: .85rem; }
@container (max-width: 420px) { .pm { padding: .6rem; } }
.pm-modes { display: flex; flex-wrap: wrap; gap: .35rem; align-items: center; }
.pm-modes > span { font-size: .82rem; color: var(--ac-fg-muted); margin-right: .2rem; }
.pm-modes .ac-btn { min-height: 36px; font-size: .82rem; }
.pm-modes .ac-btn[aria-pressed="true"] { background: var(--ac-accent-soft); border-color: var(--ac-accent); color: var(--ac-accent); font-weight: 600; }
.pm-modes .pm-tick { color: var(--ac-ok); font-weight: 700; }
.pm-task { border: 1px solid var(--ac-border); border-left: 3px solid var(--ac-accent); border-radius: var(--ac-radius-sm); padding: .55rem .8rem; display: grid; gap: .35rem; background: var(--ac-surface); }
.pm-task.is-done { border-left-color: var(--ac-ok); }
.pm-task h4 { margin: 0; font-size: .92rem; display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.pm-task p { margin: 0; line-height: 1.7; }
.pm-task code { overflow-wrap: anywhere; }
.pm-task details > summary { cursor: pointer; min-height: 36px; display: inline-flex; align-items: center; color: var(--ac-accent); font-size: .86rem; }
.pm-task details > summary:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); border-radius: 4px; }
.pm-ctrs { display: grid; gap: .5rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr)); }
.pm-ctr { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); padding: .5rem; display: grid; gap: .4rem; align-content: start; background: var(--ac-surface); min-width: 0; }
.pm-ctr.is-fail { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.pm-ctr.is-hit { outline: 2px solid var(--ac-accent); outline-offset: 1px; }
.pm-ctr h4 { margin: 0; font-size: .9rem; display: flex; gap: .4rem; flex-wrap: wrap; align-items: baseline; }
.pm-ctr h4 small { font-weight: 400; color: var(--ac-fg-muted); font-size: .78rem; }
.pm-listen { font-size: .8rem; color: var(--ac-fg-muted); line-height: 1.6; }
.pm-listen code { font-size: .78rem; }
.pm-listen.is-bad { color: var(--ac-danger); }
.pm-chk { display: inline-flex; gap: .4rem; align-items: center; min-height: 36px; cursor: pointer; font-family: var(--ac-font-mono); font-size: .84rem; }
.pm-chk input { width: 1.1rem; height: 1.1rem; accent-color: var(--ac-accent); }
.pm-map { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); gap: .25rem; align-items: center; }
.pm .pm-map select { padding: 0 .2rem; }
.pm-map .sep { font-family: var(--ac-font-mono); color: var(--ac-fg-muted); }
.pm select { min-height: 36px; padding: 0 .3rem; font: inherit; font-size: .82rem; background: var(--ac-bg-elev); color: var(--ac-fg); border: 1px solid var(--ac-border-strong); border-radius: 6px; min-width: 0; width: 100%; }
.pm select:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.pm select:disabled { opacity: .5; }
.pm-spec { font-family: var(--ac-font-mono); font-size: .78rem; line-height: 1.5; overflow-wrap: anywhere; padding: .3rem .45rem; border-radius: 6px; background: var(--ac-term-bg); color: var(--ac-term-fg); }
.pm-spec.is-off { background: none; color: var(--ac-fg-muted); padding: 0; font-family: var(--ac-font-sans); }
.pm-host { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); overflow: hidden; }
.pm-host-h { padding: .35rem .6rem; background: var(--ac-surface-2); font-weight: 600; font-size: .85rem; display: flex; gap: .5rem; flex-wrap: wrap; justify-content: space-between; }
.pm-host-h small { font-weight: 400; color: var(--ac-fg-muted); font-size: .8rem; }
.pm-l { display: flex; gap: .2rem .6rem; align-items: baseline; flex-wrap: wrap; padding: .3rem .6rem; border-top: 1px solid var(--ac-border); font-family: var(--ac-font-mono); font-size: .82rem; overflow-wrap: anywhere; }
.pm-l.is-fail { color: var(--ac-danger); }
.pm-l small { font-family: var(--ac-font-sans); color: var(--ac-fg-muted); font-size: .78rem; }
.pm-l.is-hit { background: var(--ac-mark-soft); }
.pm-test { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; padding: .5rem .6rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); }
.pm-test select { width: auto; }
.pm-test .ac-btn { min-height: 36px; }
.pm-trace:empty { display: none; }
.pm-trace { display: flex; flex-wrap: wrap; gap: .3rem; align-items: center; min-height: 2.4rem; }
.pm-hop { padding: .3rem .55rem; border: 1px solid var(--ac-border-strong); border-radius: 999px; font-size: .8rem; font-family: var(--ac-font-mono); background: var(--ac-surface); color: var(--ac-fg); transition: opacity .25s, transform .25s; overflow-wrap: anywhere; }
.pm-hop.is-wait { opacity: 0; transform: translateX(-4px); }
.pm-hop.is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.pm-hop.is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.pm-arr { color: var(--ac-fg-subtle); transition: opacity .25s; }
.pm-arr.is-wait { opacity: 0; }
.pm-note { margin: 0; padding: .55rem .8rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.7; }
.pm-note.is-ok { border-left-color: var(--ac-ok); background: var(--ac-ok-soft); }
.pm-note.is-bad { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.pm-note code { overflow-wrap: anywhere; }
.pm-note pre { margin: .4rem 0 0; padding: .45rem .6rem; background: var(--ac-term-bg); color: var(--ac-term-fg); border-radius: 6px; font-family: var(--ac-font-mono); font-size: .78rem; white-space: pre-wrap; overflow-wrap: anywhere; }
.pm-note .pm-pending { display: block; margin-top: .4rem; padding-top: .4rem; border-top: 1px dashed var(--ac-border-strong); color: var(--ac-fg-muted); font-size: .88rem; }
.pm-note .pm-won { display: block; margin-top: .4rem; font-weight: 600; color: var(--ac-ok); }
.pm code, .pm kbd { font-size: max(12px, .8rem); }
@media (prefers-reduced-motion: reduce) { .pm-hop, .pm-arr { transition: none; } }
`;

const CTRS = [
  { id: 'web', image: 'nginx:1.31', listen: '80', app: 'nginx' },
  { id: 'web2', image: 'nginx:1.31', listen: '80', app: 'nginx' },
  { id: 'api', image: 'hello-web', label: 'hello-web（Flask）', listen: '8000', app: 'Flask' },
];
const HOST_PORTS = ['80', '3000', '8000', '8080', '8081'];
const CPORTS = ['80', '8000', '8080'];
const BINDS = ['0.0.0.0', '127.0.0.1'];

const off = (host, cport) => ({ on: false, host, cport, bind: '0.0.0.0' });
const FREE = {
  web: { on: true, host: '8080', cport: '80', bind: '0.0.0.0' },
  web2: { on: true, host: '8081', cport: '80', bind: '0.0.0.0' },
  api: { on: true, host: '8000', cport: '8000', bind: '127.0.0.1' },
};

// 任務：起始設定是壞的，讀者修好並「連線」成功才算完成。done(r, state)：r 是這次連線的結果。
const TASKS = [
  {
    title: '瀏覽器打不開 localhost:8080',
    story: '你用 `docker run -d --name web nginx:1.31` 開了 web，`docker ps` 顯示 `Up`，瀏覽器打開 `localhost:8080` 卻連不上。修好它，再從本機瀏覽器連 8080 驗證。',
    hint: 'web 沒有 `-p`，主機的 8080 沒有轉到任何地方。勾「加上 -p」，設成主機 8080 → 容器 80。',
    cfg: { web: off('8080', '80'), web2: off('8081', '80'), api: off('8000', '8000') },
    test: { src: 'local', port: '8080' },
    need: '要從本機瀏覽器連主機 8080，成功連到 web。',
    done: (r) => r.ok && !r.lan && r.port === '8080' && r.cid === 'web',
  },
  {
    title: 'web2 啟動失敗',
    story: 'web 和 web2 兩個網站都寫了 `-p 8080:80`，web2 啟動失敗。讓兩個都跑起來、都能從本機瀏覽器打開，再連 web2 用的主機埠驗證。',
    hint: '主機上一個埠只能給一個容器。容器埠不用改（兩個 nginx 都聽 80，它們各有自己的網路空間），把 web2 的**主機埠**換成沒人用的，例如 8081。',
    cfg: { web: { on: true, host: '8080', cport: '80', bind: '0.0.0.0' }, web2: { on: true, host: '8080', cport: '80', bind: '0.0.0.0' }, api: off('8000', '8000') },
    test: { src: 'local', port: '8080' },
    need: 'web2 要啟動成功，並連它的主機埠看到回應（web 也要照常運作）。',
    done: (r, st) => r.ok && r.cid === 'web2' && st.web.published,
  },
  {
    title: 'api 有開埠，卻沒有回應',
    story: 'api 裡的 Flask 聽 8000。你照 nginx 的習慣寫了 `-p 8000:80`：容器在跑、主機的 8000 也開了，連過去卻沒有回應。',
    hint: '`-p` 右邊是**容器裡**的程式聽的埠。Flask 聽 8000，要寫 `-p 8000:8000`。',
    cfg: { web: off('8080', '80'), web2: off('8081', '80'), api: { on: true, host: '8000', cport: '80', bind: '0.0.0.0' } },
    test: { src: 'local', port: '8000' },
    need: '要連到 api，並得到 Flask 的回應。',
    done: (r) => r.ok && r.cid === 'api',
  },
  {
    title: '同事從區網連不到 api',
    story: 'api 用 `-p 127.0.0.1:8000:8000` 開著，你自己的瀏覽器連得到；同事從區網的另一台電腦連你的 8000 卻失敗。讓同事也連得到，再從「區網另一台電腦」驗證。',
    hint: '綁在 `127.0.0.1` 只接受這台電腦自己發出的連線。改綁 `0.0.0.0`（`-p` 不寫位址時的預設）。',
    cfg: { web: off('8080', '80'), web2: off('8081', '80'), api: { on: true, host: '8000', cport: '8000', bind: '127.0.0.1' } },
    test: { src: 'lan', port: '8000' },
    need: '要從「區網另一台電腦」連到 api，並得到回應。',
    done: (r) => r.ok && r.lan && r.cid === 'api',
  },
];

const clone = (o) => JSON.parse(JSON.stringify(o));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const validCfg = (c) => !!c && CTRS.every((x) => {
  const m = c[x.id];
  return m && typeof m.on === 'boolean' && HOST_PORTS.includes(m.host) && CPORTS.includes(m.cport) && BINDS.includes(m.bind);
});

export async function mount(el, ctx) {
  const { h, inlineMd } = ctx.lib;
  el.append(h('style', {}, CSS));
  let refused = '';
  try {
    const wrong = await ctx.runs('wrong-port');
    refused = (wrong && wrong.steps[1] && wrong.steps[1].output || '').trim();
  } catch { refused = ''; }

  // ---- 狀態：mode = -1（自由設定）或任務索引；solved = 已完成的任務索引
  const savedMode = ctx.state.get('mode', -1);
  let mode = Number.isInteger(savedMode) && savedMode >= -1 && savedMode < TASKS.length ? savedMode : -1;
  const savedSolved = ctx.state.get('solved', []);
  const solved = new Set(Array.isArray(savedSolved) ? savedSolved.filter((i) => Number.isInteger(i) && i >= 0 && i < TASKS.length) : []);
  const savedCfg = ctx.state.get('cfg', null);
  let cfg = clone(validCfg(savedCfg) ? savedCfg : (mode >= 0 ? TASKS[mode].cfg : FREE));
  let timers = [];
  let hit = null; // { ctr, port }

  // ---- 版面
  const modeBtns = [];
  const modes = h('div', { class: 'pm-modes', role: 'group', 'aria-label': '模式' }, h('span', {}, '模式：'));
  const addMode = (i, text) => {
    const b = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-pressed': 'false' });
    b.addEventListener('click', () => setMode(i), { signal: ctx.signal });
    modeBtns.push({ i, b, text });
    modes.append(b);
  };
  addMode(-1, '自由設定');
  TASKS.forEach((_, i) => addMode(i, `任務 ${i + 1}`));

  const taskBox = h('div', { class: 'pm-task', 'aria-live': 'polite' });
  const ctrBox = h('div', { class: 'pm-ctrs', role: 'list', 'aria-label': '容器與它們的 -p 設定' });
  const hostList = h('div', {});
  const host = h('div', { class: 'pm-host' },
    h('div', { class: 'pm-host-h' }, '主機上被 Docker 占用的埠', h('small', {}, '依啟動順序：web → web2 → api')), hostList);
  const src = h('select', { 'aria-label': '從哪裡連' },
    h('option', { value: 'local' }, '本機瀏覽器'),
    h('option', { value: 'lan' }, '區網另一台電腦'));
  const port = h('select', { 'aria-label': '連到主機的哪個埠' }, ...HOST_PORTS.map((p) => h('option', { value: p }, `主機 :${p}`)));
  port.value = '8080';
  const go = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' }, '連線');
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--ghost' }, '重設');
  const trace = h('div', { class: 'pm-trace', 'aria-hidden': 'true' });
  const note = h('div', { class: 'pm-note', 'aria-live': 'polite' });

  el.append(h('div', { class: 'pm' },
    modes, taskBox, ctrBox, host,
    h('div', { class: 'pm-test', role: 'group', 'aria-label': '測試連線' }, src, h('span', {}, '→'), port, go, reset),
    trace, note));

  // 依啟動順序決定誰拿到主機埠；同一個主機埠第二個要的容器啟動失敗
  function resolve() {
    const owner = {};
    const state = {};
    for (const c of CTRS) {
      const m = cfg[c.id];
      if (!m.on) { state[c.id] = { ok: true, published: false }; continue; }
      if (owner[m.host]) state[c.id] = { ok: false, published: false, by: owner[m.host] };
      else { owner[m.host] = c.id; state[c.id] = { ok: true, published: true }; }
    }
    return { owner, state };
  }

  function sel(options, value, label, onChange, disabled) {
    const s = h('select', { 'aria-label': label }, ...options.map(([v, t]) => h('option', { value: v }, t)));
    s.value = value;
    s.disabled = !!disabled;
    s.addEventListener('change', () => onChange(s.value), { signal: ctx.signal });
    return s;
  }

  const pflag = (m) => `-p ${m.bind === '127.0.0.1' ? '127.0.0.1:' : ''}${m.host}:${m.cport}`;
  const runCmd = (c, m) => `docker run -d --name ${c.id}${m.on ? ` ${pflag(m)}` : ''} ${c.image}`;

  function renderModes() {
    for (const { i, b, text } of modeBtns) {
      b.setAttribute('aria-pressed', String(i === mode));
      b.textContent = '';
      b.append(text);
      if (i >= 0 && solved.has(i)) b.append(' ', h('span', { class: 'pm-tick', 'aria-label': '已完成' }, '✓'));
    }
    taskBox.textContent = '';
    if (mode < 0) {
      taskBox.className = 'pm-task';
      taskBox.append(
        h('h4', {}, '自由設定'),
        h('p', { html: inlineMd(`改每個容器的 \`-p\`，再選「從哪裡連、連主機哪個埠」按「連線」。四個任務各有一個壞掉的設定等你修（已完成 ${solved.size}／${TASKS.length}）。`) }));
      return;
    }
    const t = TASKS[mode];
    const done = solved.has(mode);
    taskBox.className = `pm-task${done ? ' is-done' : ''}`;
    taskBox.append(
      h('h4', {}, `任務 ${mode + 1}：${t.title}`, done ? h('span', { class: 'ac-badge ac-badge--ok' }, '已完成') : null),
      h('p', { html: inlineMd(t.story) }),
      h('details', {}, h('summary', {}, '提示'), h('p', { html: inlineMd(t.hint) })));
  }

  function render() {
    const { state } = resolve();
    ctrBox.textContent = '';
    for (const c of CTRS) {
      const m = cfg[c.id];
      const st = state[c.id];
      const box = h('input', { type: 'checkbox' });
      box.checked = m.on;
      box.addEventListener('change', () => { m.on = box.checked; changed(); }, { signal: ctx.signal });
      const upd = (k) => (v) => { m[k] = v; changed(); };
      ctrBox.append(h('div', { class: `pm-ctr${st.ok ? '' : ' is-fail'}${hit && hit.ctr === c.id ? ' is-hit' : ''}`, role: 'listitem' },
        h('h4', {}, `容器 ${c.id}`, h('small', {}, c.label || c.image)),
        h('div', { class: 'pm-listen', html: `裡面的 ${c.app} 聽 <code>${c.listen}</code> 埠` }),
        h('label', { class: 'pm-chk' }, box, '加上 -p'),
        h('div', { class: 'pm-map' },
          sel(HOST_PORTS.map((p) => [p, `主機 ${p}`]), m.host, `${c.id} 的主機埠`, upd('host'), !m.on),
          h('span', { class: 'sep', 'aria-hidden': 'true' }, '→'),
          sel(CPORTS.map((p) => [p, `容器 ${p}`]), m.cport, `${c.id} 的容器埠`, upd('cport'), !m.on)),
        sel([['0.0.0.0', '綁 0.0.0.0（所有網路介面）'], ['127.0.0.1', '綁 127.0.0.1（只有本機）']], m.bind, `${c.id} 綁定的主機位址`, upd('bind'), !m.on),
        h('div', { class: 'pm-spec', 'aria-label': `${c.id} 的啟動指令` }, `$ ${runCmd(c, m)}`),
        st.ok ? null : h('div', { class: 'pm-listen is-bad', html: `<strong>啟動失敗（示意，未實跑）</strong>：主機的 ${esc(m.host)} 埠已經給 <code>${esc(st.by)}</code> 了。真實的錯誤訊息會有 <code>port is already allocated</code>。` })));
    }
    hostList.textContent = '';
    let any = false;
    for (const c of CTRS) {
      const m = cfg[c.id];
      const st = state[c.id];
      if (!m.on) continue;
      any = true;
      if (st.ok) {
        hostList.append(h('div', { class: `pm-l${hit && hit.port === m.host ? ' is-hit' : ''}` },
          `${m.bind}:${m.host} → ${c.id}:${m.cport}`,
          h('small', {}, `${m.bind === '127.0.0.1' ? '只收本機的連線；' : '區網也連得到；'}${m.cport === c.listen ? '容器裡有程式在聽' : `容器裡沒有程式聽 ${m.cport}`}`)));
      } else {
        hostList.append(h('div', { class: 'pm-l is-fail' }, `${m.bind}:${m.host} ✗ ${c.id}`, h('small', {}, `已經被 ${st.by} 占用，${c.id} 沒有啟動`)));
      }
    }
    if (!any) hostList.append(h('div', { class: 'pm-l' }, h('small', {}, '沒有任何容器加 -p：主機上沒有轉進容器的埠，從主機外面連不進任何容器。')));
    ctx.state.set('cfg', cfg);
  }

  function say(html, tone) { note.className = `pm-note${tone ? ` is-${tone}` : ''}`; note.innerHTML = html; }
  function clear() { timers.forEach(clearTimeout); timers = []; }

  function changed() {
    hit = null;
    clear();
    trace.textContent = '';
    say('設定改好了。選來源與主機埠，按「連線」看看。', '');
    render();
  }

  function setMode(i) {
    mode = i;
    ctx.state.set('mode', mode);
    cfg = clone(mode >= 0 ? TASKS[mode].cfg : FREE);
    if (mode >= 0) { src.value = TASKS[mode].test.src; port.value = TASKS[mode].test.port; }
    renderModes();
    changed();
    if (mode >= 0) say('這是壞掉的設定。先按「連線」看它在哪裡失敗，再改上面的設定。', '');
  }

  const refusedPre = refused ? `<pre>${esc(refused)}</pre>` : '';

  function connect() {
    clear();
    const p = port.value;
    const lan = src.value === 'lan';
    const { owner, state } = resolve();
    const cid = owner[p];
    const c = CTRS.find((x) => x.id === cid);
    const m = cid ? cfg[cid] : null;
    const arrive = lan ? `主機的區網 IP:${p}` : `localhost:${p}`;
    const hops = [[lan ? '區網電腦' : '本機瀏覽器', '']];
    let verdict;
    let ok = false;
    if (!cid) {
      hops.push([arrive, 'bad']);
      verdict = [`主機的 <code>${p}</code> 埠上<strong>沒有任何程式在聽</strong>（沒有容器用 <code>-p ${p}:…</code> 成功啟動），連線立刻被拒絕。跟連一個沒人聽的埠一樣，真機上 curl 是這種錯誤（<code>wrong-port.json</code> 第 2 步）：${refusedPre}檢查 <code>-p</code> 有沒有加、主機埠有沒有寫對、容器有沒有真的啟動。`, 'bad'];
    } else if (lan && m.bind === '127.0.0.1') {
      hops.push([arrive, 'bad']);
      verdict = [`<code>${cid}</code> 只綁在 <code>127.0.0.1:${p}</code>，只收這台電腦自己發出的連線。從區網來的連線到的是主機的區網 IP，那裡沒有程式在聽，<strong>連線被拒絕</strong>。這也是錄製環境一律寫 <code>-p 127.0.0.1::80</code> 的原因：不讓共用主機上的服務被別人連到。要開放給區網就綁 <code>0.0.0.0</code>（<code>-p</code> 不寫位址時的預設）。`, 'bad'];
    } else {
      hops.push([arrive, 'ok']);
      if (m.cport !== c.listen) {
        hops.push([`${cid}:${m.cport}`, 'bad']);
        verdict = [`主機把連線轉進 <code>${cid}</code> 的 <code>${m.cport}</code> 埠，但容器裡的 ${c.app} 聽的是 <code>${c.listen}</code>，<strong>${m.cport} 沒有程式在聽</strong>。主機埠沒寫錯、容器也在跑，所以最容易被忽略；瀏覽器通常顯示連線被重設或被拒絕。在容器裡連一個沒人聽的埠，真機是這樣（<code>wrong-port.json</code> 第 2 步，site 容器裡連 8080）：${refusedPre}改成 <code>-p ${m.bind === '127.0.0.1' ? '127.0.0.1:' : ''}${p}:${c.listen}</code> 就好。`, 'bad'];
      } else {
        ok = true;
        hops.push([`${cid}:${m.cport}`, 'ok'], [`${c.app} 回應`, 'ok']);
        verdict = [`成功：${lan ? '區網電腦' : '本機瀏覽器'}連到 <code>${esc(arrive)}</code>，Docker 轉進 <code>${cid}</code> 的 <code>${m.cport}</code>，${c.app} 回應了${c.app === 'nginx' ? '首頁（<code>Welcome to nginx!</code>）' : ''}。${lan ? '因為綁的是 <code>0.0.0.0</code>，區網的電腦也連得到。' : ''}`, 'ok'];
      }
    }
    const r = { ok, cid, lan, port: p };
    hit = cid ? { ctr: cid, port: p } : null;
    render();
    trace.textContent = '';
    const els = [];
    hops.forEach(([t, tone], i) => {
      if (i) els.push(h('span', { class: 'pm-arr' }, '→'));
      els.push(h('span', { class: `pm-hop${tone ? ` is-${tone}` : ''}` }, t));
    });
    trace.append(...els);
    const finish = () => {
      let html = verdict[0];
      if (mode >= 0 && TASKS[mode].done(r, state)) {
        const first = !solved.has(mode);
        solved.add(mode);
        ctx.state.set('solved', [...solved]);
        renderModes();
        const next = TASKS.findIndex((_, i) => !solved.has(i));
        html += `<span class="pm-won">任務 ${mode + 1} 完成${first ? '' : '（之前就完成過）'}。${next >= 0 ? `接著試試任務 ${next + 1}。` : '四個任務都完成了。'}</span>`;
      } else if (mode >= 0) {
        html += `<span class="pm-pending">任務 ${mode + 1} 還沒完成：${inlineMd(TASKS[mode].need)}</span>`;
      }
      say(html, verdict[1]);
    };
    if (ctx.reducedMotion) { finish(); return; }
    els.forEach((e) => e.classList.add('is-wait'));
    say('連線中…', '');
    els.forEach((e, i) => timers.push(setTimeout(() => e.classList.remove('is-wait'), 160 * i)));
    timers.push(setTimeout(finish, 160 * els.length));
  }

  go.addEventListener('click', connect, { signal: ctx.signal });
  reset.addEventListener('click', () => {
    cfg = clone(mode >= 0 ? TASKS[mode].cfg : FREE);
    changed();
  }, { signal: ctx.signal });

  renderModes();
  render();
  if (mode >= 0) { src.value = TASKS[mode].test.src; port.value = TASKS[mode].test.port; }
  say(mode >= 0
    ? '按「連線」看這個設定在哪裡失敗，再改上面的設定。'
    : '預設：web 用 <code>-p 8080:80</code>、web2 用 <code>-p 8081:80</code>、api 只綁本機。先按「連線」試主機 8080，再試試：把 web2 的主機埠也改成 8080、把 api 的容器埠改成 80、從區網連 api 的 8000。', '');
  return () => clear();
}
