// 容器網路實驗台：讀者決定每個容器接在哪些網路上，再選「從誰、連到誰、用名字／IP／localhost」，
// 依 Docker 的規則推算結果，並附上同一種情境的真機實跑步驟（runs/*.json）當證據。
// 規則：同一個自訂網路 → 名字查得到；預設 bridge 不提供名稱解析；不同網路 → 名字查不到、IP 逾時；
// 目標只聽 127.0.0.1，或用 localhost 連（等於連自己）→ Connection refused。
// 實跑過的 IP 用實際值（db：bridge 172.17.0.4、app-net 172.23.0.2；app：app-net 172.23.0.3），其他標「示意」。

const CSS = `
.nl { display: grid; gap: .85rem; font-size: .92rem; }
.nl-presets { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.nl-presets > span { font-size: .82rem; color: var(--ac-fg-muted); margin-right: .2rem; }
.nl-presets .ac-btn { min-height: 36px; font-size: .8rem; }
.nl-presets .ac-btn[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); }
.nl-nets { display: grid; gap: .5rem; }
.nl-net { border: 1.5px solid var(--nl-c); border-radius: var(--ac-radius-sm); padding: .45rem .6rem .55rem; background: color-mix(in srgb, var(--nl-c) 7%, transparent); transition: box-shadow .3s; }
.nl-net.is-hot { box-shadow: 0 0 0 3px color-mix(in srgb, var(--nl-c) 45%, transparent); }
.nl-net h4 { margin: 0 0 .35rem; font-size: .85rem; display: flex; flex-wrap: wrap; gap: .2rem .6rem; align-items: baseline; }
.nl-net h4 small { font-weight: 400; color: var(--ac-fg-muted); font-size: .76rem; }
.nl-net h4 .nl-dns { font-weight: 600; font-size: .72rem; padding: .05rem .4rem; border-radius: 999px; border: 1px solid var(--nl-c); }
.nl-chips { display: flex; flex-wrap: wrap; gap: .35rem; min-height: 2.1rem; align-items: center; }
.nl-chips .nl-none { color: var(--ac-fg-subtle); font-size: .8rem; }
.nl-chip { display: inline-flex; flex-direction: column; gap: .05rem; padding: .2rem .5rem; border: 1px solid var(--ac-border-strong); border-radius: 8px; background: var(--ac-bg); font-size: .8rem; line-height: 1.35; transition: outline-color .3s, background-color .3s; outline: 2px solid transparent; }
.nl-chip b { font-family: var(--ac-font-mono); }
.nl-chip small { font-family: var(--ac-font-mono); font-size: .72rem; color: var(--ac-fg-muted); }
.nl-chip small em { font-style: normal; font-family: var(--ac-font-sans); color: var(--ac-fg-subtle); }
.nl-chip.is-from { outline-color: var(--ac-accent); background: var(--ac-accent-soft); }
.nl-chip.is-to { outline-color: var(--ac-warn); background: var(--ac-warn-soft); }
.nl-matrix { width: 100%; border-collapse: collapse; font-size: .84rem; }
.nl-matrix th, .nl-matrix td { border-bottom: 1px solid var(--ac-border); padding: .25rem .3rem; text-align: center; }
.nl-matrix th:first-child, .nl-matrix td:first-child { text-align: left; }
.nl-matrix thead th { font-weight: 600; font-size: .78rem; color: var(--ac-fg-muted); }
.nl-matrix td:first-child small { display: block; color: var(--ac-fg-muted); font-size: .72rem; }
.nl-matrix label { display: inline-flex; align-items: center; justify-content: center; min-width: 36px; min-height: 36px; cursor: pointer; }
.nl-matrix input { width: 1.1rem; height: 1.1rem; accent-color: var(--ac-accent); }
.nl-ask { display: flex; flex-wrap: wrap; gap: .5rem .8rem; align-items: flex-end; }
.nl-ask label { display: grid; gap: .15rem; font-size: .78rem; color: var(--ac-fg-muted); }
.nl-ask select { min-height: 36px; padding: 0 .4rem; background: var(--ac-surface); color: var(--ac-fg); border: 1px solid var(--ac-border-strong); border-radius: 6px; font-size: .88rem; }
.nl-ask .ac-btn { min-height: 36px; }
.nl-cmd { margin: 0; font-family: var(--ac-font-mono); font-size: .82rem; color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.nl-res { margin: 0; padding: .6rem .8rem; border-left: 4px solid var(--ac-border-strong); background: var(--ac-surface); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.7; }
.nl-res.is-ok { border-left-color: var(--ac-ok); background: var(--ac-ok-soft); }
.nl-res.is-bad { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.nl-res.is-wait { border-left-color: var(--ac-warn); background: var(--ac-warn-soft); }
.nl-res strong.v { display: block; font-size: 1rem; }
.nl-res code { overflow-wrap: anywhere; }
.nl-ev { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); overflow: hidden; }
.nl-ev > div { padding: .3rem .6rem; font-size: .78rem; color: var(--ac-fg-muted); background: var(--ac-surface-2); }
.nl-ev pre { margin: 0; padding: .5rem .65rem; background: var(--ac-term-bg); color: var(--ac-term-fg); font-family: var(--ac-font-mono); font-size: .8rem; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.nl-ev pre .p { color: var(--ac-term-prompt); }
.nl-ev pre .e { color: var(--ac-term-muted); }
.nl-hint { margin: 0; font-size: .82rem; color: var(--ac-fg-muted); }
.nl.is-motion .nl-net, .nl.is-motion .nl-chip { transition: none; }
`;

const NETS = [
  { id: 'bridge', label: 'bridge', sub: '預設網路・172.17.0.0/16', custom: false, cat: 1 },
  { id: 'app-net', label: 'app-net', sub: '自訂網路・172.23.0.0/16', custom: true, cat: 2 },
  { id: 'other-net', label: 'other-net', sub: '自訂網路・172.24.0.0/16（示意）', custom: true, cat: 4 },
];

// 每個容器：在各網路上的 IP（real=true 表示實跑取得的值）、是否跑 Redis、聽哪個位址
const CTRS = {
  db: { label: 'db', sub: 'Redis，聽 0.0.0.0:6379', redis: 'all', ips: { bridge: ['172.17.0.4', true], 'app-net': ['172.23.0.2', true], 'other-net': ['172.24.0.3', false] } },
  db2: { label: 'db2', sub: 'Redis，只聽 127.0.0.1', redis: 'local', ips: { bridge: ['172.17.0.6', false], 'app-net': ['172.23.0.4', false], 'other-net': ['172.24.0.4', false] } },
  app: { label: 'app', sub: '應用程式（有 redis-cli）', redis: null, ips: { bridge: ['172.17.0.5', false], 'app-net': ['172.23.0.3', true], 'other-net': ['172.24.0.5', false] } },
  stranger: { label: 'stranger', sub: '別的專案的容器', redis: null, ips: { bridge: ['172.17.0.7', false], 'app-net': ['172.23.0.5', false], 'other-net': ['172.24.0.2', false] } },
};
const ORDER = ['db', 'db2', 'app', 'stranger'];

const PRESETS = [
  { id: 'bridge', label: '都在預設 bridge', m: { db: ['bridge'], db2: ['app-net'], app: ['bridge'], stranger: ['other-net'] }, note: '對應實跑 default-bridge.json：db 和 app 都沒指定網路。' },
  { id: 'custom', label: '自訂網路 app-net', m: { db: ['app-net'], db2: ['app-net'], app: ['app-net'], stranger: ['other-net'] }, note: '對應實跑 custom.json、isolation.json 前半與 pitfalls.json。' },
  { id: 'connect', label: 'network connect 之後', m: { db: ['app-net'], db2: ['app-net'], app: ['app-net'], stranger: ['other-net', 'app-net'] }, note: '對應 isolation.json 第 5 步之後：stranger 同時在 other-net 與 app-net。' },
];

// 結果種類 → 證據（實跑檔、第幾步）
const EVIDENCE = {
  pongName: ['custom', 5],
  pongIp: ['default-bridge', 4],
  pongLocal: ['pitfalls', 4],
  noResolve: ['default-bridge', 2],
  tryAgain: ['isolation', 3],
  timeout: ['isolation', 4],
  refusedBind: ['pitfalls', 3],
  refusedLocal: ['pitfalls', 1],
};

export async function mount(el, ctx) {
  const { h } = ctx.lib;
  el.append(h('style', {}, CSS));

  const runs = {};
  await Promise.all(['custom', 'default-bridge', 'isolation', 'pitfalls'].map(async (n) => {
    try { runs[n] = await ctx.runs(n); } catch { runs[n] = null; }
  }));

  const saved = ctx.state.get('s', null);
  let member = clone(PRESETS[1].m);
  if (saved && saved.member && ORDER.every((c) => Array.isArray(saved.member[c]) && saved.member[c].length)) member = saved.member;
  let preset = saved && saved.preset !== undefined ? saved.preset : 'custom';
  let last = null; // { from, to }

  const root = h('div', { class: `nl${ctx.reducedMotion ? ' is-motion' : ''}` });
  const catColor = (n) => `var(--ac-cat-${n})`;

  // 預設情境
  const presetBtns = PRESETS.map((p) => h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-pressed': 'false', onclick: () => {
    member = clone(p.m); preset = p.id; last = null;
    hint.textContent = p.note;
    render(); clearResult();
  } }, p.label));

  // 網路與容器圖
  const netBoxes = {};
  const netsEl = h('div', { class: 'nl-nets', 'aria-label': '網路與接在上面的容器' });
  for (const n of NETS) {
    const chips = h('div', { class: 'nl-chips' });
    const box = h('section', { class: 'nl-net', style: { '--nl-c': catColor(n.cat) } },
      h('h4', {}, n.label, h('small', {}, n.sub), h('span', { class: 'nl-dns' }, n.custom ? '有內建 DNS：容器名稱查得到' : '沒有名稱解析')),
      chips);
    netBoxes[n.id] = { box, chips };
    netsEl.append(box);
  }

  // 成員矩陣
  const boxes = {};
  const tbody = h('tbody');
  for (const c of ORDER) {
    const tr = h('tr', {}, h('td', {}, h('b', {}, CTRS[c].label), h('small', {}, CTRS[c].sub)));
    boxes[c] = {};
    for (const n of NETS) {
      const cb = h('input', { type: 'checkbox', 'aria-label': `${CTRS[c].label} 接在 ${n.label}` });
      cb.addEventListener('change', () => toggle(c, n.id, cb), { signal: ctx.signal });
      boxes[c][n.id] = cb;
      tr.append(h('td', {}, h('label', {}, cb)));
    }
    tbody.append(tr);
  }
  const matrix = h('table', { class: 'nl-matrix' },
    h('caption', { class: 'nl-hint', style: { textAlign: 'left', captionSide: 'top', paddingBottom: '.3rem' } }, '勾選每個容器接在哪些網路上（一個容器可以同時接好幾個）'),
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, '容器'), ...NETS.map((n) => h('th', { scope: 'col' }, n.label)))),
    tbody);

  // 連線設定
  const selFrom = h('select', {}, ...['app', 'stranger', 'db2'].map((c) => h('option', { value: c }, c)));
  const selTo = h('select', {}, ...['db', 'db2'].map((c) => h('option', { value: c }, c)));
  const selHow = h('select', {},
    h('option', { value: 'name' }, '用名字'),
    h('option', { value: 'ip' }, '用 IP'),
    h('option', { value: 'local' }, '用 localhost'));
  const goBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' }, '連線（redis-cli ping）');
  const cmd = h('p', { class: 'nl-cmd', 'aria-live': 'polite' });
  const res = h('p', { class: 'nl-res', 'aria-live': 'polite' });
  const ev = h('div', { class: 'nl-ev', hidden: true });
  const hint = h('p', { class: 'nl-hint' }, '先選一個情境，或自己勾選網路；再選「從誰、連到誰、怎麼連」，按「連線」。');

  root.append(
    h('div', { class: 'nl-presets', role: 'group', 'aria-label': '實跑情境' }, h('span', {}, '情境：'), presetBtns),
    hint, netsEl, matrix,
    h('div', { class: 'nl-ask' },
      h('label', {}, '從容器', selFrom),
      h('label', {}, '連到', selTo),
      h('label', {}, '方式', selHow),
      goBtn),
    cmd, res, ev);
  el.append(root);

  goBtn.addEventListener('click', connect, { signal: ctx.signal });
  for (const s of [selFrom, selTo, selHow]) s.addEventListener('change', previewCmd, { signal: ctx.signal });

  function clone(m) { return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.slice()])); }

  function toggle(c, n, cb) {
    const set = new Set(member[c]);
    if (cb.checked) set.add(n); else set.delete(n);
    if (!set.size) {
      cb.checked = true;
      hint.textContent = `${c} 至少要接一個網路（實際上可以用 --network none 讓容器完全沒有網路，這裡先不模擬）。`;
      return;
    }
    member[c] = NETS.map((x) => x.id).filter((x) => set.has(x));
    preset = null; last = null;
    render(); clearResult();
  }

  // 目標在哪個網路上的 IP：優先選和來源共用的網路
  function pickIp(from, to) {
    const shared = member[to].filter((n) => member[from].includes(n));
    const net = shared[0] || member[to][0];
    const [ip, real] = CTRS[to].ips[net];
    return { net, ip, real, reachable: shared.length > 0 };
  }

  function judge(from, to, how) {
    if (how === 'local') {
      return CTRS[from].redis
        ? { kind: 'pongLocal', tone: 'ok', v: '連得到：PONG', why: `localhost 指的是 ${from} 自己。${from} 裡面就跑著 Redis，所以連得到——這也是只聽 127.0.0.1 的服務唯一連得到的方式。` }
        : { kind: 'refusedLocal', tone: 'bad', v: '連線被拒絕（Connection refused）', why: `容器裡的 localhost 是<strong>容器自己</strong>。${from} 裡沒有跑 Redis，6379 埠沒人在聽。要連別的容器，請用它的名字。` };
    }
    const sharedCustom = member[to].filter((n) => member[from].includes(n) && NETS.find((x) => x.id === n).custom);
    if (how === 'name') {
      if (!sharedCustom.length) {
        const fromCustom = member[from].some((n) => NETS.find((x) => x.id === n).custom);
        return fromCustom
          ? { kind: 'tryAgain', tone: 'wait', v: '名字查不到（Try again）', why: `${from} 和 ${to} 沒有接在同一個自訂網路上。Docker 內建 DNS 只回答「同一個網路上」的容器名稱，查不到就轉問外部 DNS；實跑時等了約 20 秒才放棄。` }
          : { kind: 'noResolve', tone: 'bad', v: '名字查不到（Name does not resolve）', why: `${from} 只接在預設的 bridge 網路上，預設網路<strong>不提供</strong>容器名稱解析。用 IP 可以連，但 IP 會變；正解是建一個自訂網路。` };
      }
      const net = sharedCustom[0];
      const [ip, real] = CTRS[to].ips[net];
      const ipTxt = `<code>${ip}</code>${real ? '' : '（示意）'}`;
      return CTRS[to].redis === 'local'
        ? { kind: 'refusedBind', tone: 'bad', v: '名字查得到，但連線被拒絕', why: `兩者都在 ${net}，名字 ${to} 解析成 ${ipTxt}，封包也到得了。可是 ${to} 的 Redis 只聽 127.0.0.1，只接受來自它自己的連線。服務要聽 0.0.0.0 才能讓別的容器連。`, net }
        : { kind: 'pongName', tone: 'ok', v: '連得到：PONG', why: `兩者都在自訂網路 ${net} 上，內建 DNS 把 ${to} 解析成 ${ipTxt}，直接連容器的 6379 埠，不需要 <code>-p</code>。`, net };
    }
    // 用 IP
    const t = pickIp(from, to);
    const ipTxt = `<code>${t.ip}</code>${t.real ? '' : '（示意）'}`;
    if (!t.reachable) {
      return { kind: 'timeout', tone: 'wait', v: '逾時（Operation timed out）', why: `${to} 在 ${t.net} 的 IP 是 ${ipTxt}，但 ${from} 沒有接在 ${t.net} 上。不同網路之間預設隔離，封包送不到，只能等到逾時。`, ip: t.ip, net: t.net };
    }
    return CTRS[to].redis === 'local'
      ? { kind: 'refusedBind', tone: 'bad', v: '封包到得了，但連線被拒絕', why: `${from} 和 ${to} 都在 ${t.net}，${ipTxt} 連得過去；但 ${to} 只聽 127.0.0.1，拒絕外來連線。`, ip: t.ip, net: t.net }
      : { kind: 'pongIp', tone: 'ok', v: '連得到：PONG', why: `兩者都在 ${t.net}，用 IP ${ipTxt} 直接連得到。${t.net === 'bridge' ? '預設 bridge 上只能這樣連——但 IP 是啟動時分配的，容器重建後可能換掉。' : '不過在自訂網路上，用名字比寫死 IP 可靠。'}`, ip: t.ip, net: t.net };
  }

  function commandFor(from, to, how) {
    if (how === 'local') return `docker exec ${from} redis-cli -h localhost ping`;
    if (how === 'name') return `docker exec ${from} redis-cli -h ${to} ping`;
    const t = pickIp(from, to);
    return `docker exec ${from} redis-cli -h ${t.ip} ping`;
  }

  function previewCmd() {
    cmd.textContent = `你的情境：$ ${commandFor(selFrom.value, selTo.value, selHow.value)}`;
  }

  function clearResult() {
    res.className = 'nl-res';
    res.textContent = '按「連線」看結果。';
    ev.hidden = true;
    previewCmd();
  }

  function connect() {
    const from = selFrom.value; const to = selTo.value; const how = selHow.value;
    if (from === to && how !== 'local') {
      res.className = 'nl-res';
      res.innerHTML = `從 ${from} 連自己，請選「用 localhost」。`;
      ev.hidden = true;
      return;
    }
    const r = judge(from, to, how);
    last = { from, to: how === 'local' ? from : to, net: r.net };
    previewCmd();
    res.className = `nl-res is-${r.tone}`;
    res.innerHTML = `<strong class="v">${r.v}</strong>${r.why}`;
    showEvidence(r.kind);
    render();
  }

  function showEvidence(kind) {
    const [file, step] = EVIDENCE[kind];
    const run = runs[file];
    const s = run && run.steps[step - 1];
    ev.textContent = '';
    if (!s) { ev.hidden = true; return; }
    const secs = s.duration_ms >= 1000 ? `，花了 ${(s.duration_ms / 1000).toFixed(1)} 秒` : '';
    const pre = h('pre', {}, h('span', { class: 'p' }, '$ '), s.cmd, '\n', s.output.trimEnd(), '\n', h('span', { class: 'e' }, `（結束碼 ${s.exit_code}${secs}）`));
    ev.append(h('div', {}, `真機實跑對照：runs/${file}.json 第 ${step} 步${kind === 'timeout' ? '（錄製時用 nc 測試連線，3 秒逾時）' : ''}`), pre);
    ev.hidden = false;
  }

  function render() {
    presetBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(PRESETS[i].id === preset)));
    for (const n of NETS) {
      const { box, chips } = netBoxes[n.id];
      chips.textContent = '';
      const here = ORDER.filter((c) => member[c].includes(n.id));
      if (!here.length) chips.append(h('span', { class: 'nl-none' }, '（沒有容器）'));
      for (const c of here) {
        const [ip, real] = CTRS[c].ips[n.id];
        const cls = ['nl-chip'];
        if (last && last.from === c) cls.push('is-from');
        else if (last && last.to === c) cls.push('is-to');
        chips.append(h('span', { class: cls.join(' ') }, h('b', {}, c), h('small', {}, ip, real ? '' : h('em', {}, ' 示意'))));
      }
      box.classList.toggle('is-hot', !!last && last.net === n.id);
      for (const c of ORDER) boxes[c][n.id].checked = member[c].includes(n.id);
    }
    ctx.state.set('s', { member, preset });
  }

  if (preset) { const p = PRESETS.find((x) => x.id === preset); if (p) hint.textContent = p.note; }
  render();
  clearResult();
}
