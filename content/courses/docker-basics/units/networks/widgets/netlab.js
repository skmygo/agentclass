// 容器網路實驗台：讀者決定每個容器接在哪些網路上、db2 的 Redis 聽哪個位址，
// 再選「從誰、連到誰、用名字／IP／localhost」，先猜結果再揭曉。結果依 Docker 的規則推算，
// 並附上同一個（或同一類）情境的真機實跑步驟（runs/*.json）當證據；另有三個挑戰任務。
//
// 推算規則：
//   - 用名字：來源和目標共用一個「自訂」網路，內建 DNS 才查得到。預設 bridge 不提供名稱解析。
//     來源只接在預設 bridge → Name does not resolve（default-bridge.json 第 2 步）；
//     來源在自訂網路上、但和目標沒有共用的自訂網路 → 內建 DNS 轉問外部，錄製時約 20 秒後 Try again（isolation.json 第 3 步）。
//   - 用 IP：共用任一個網路才到得了；不同網路之間預設隔離，逾時（isolation.json 第 4 步）。
//   - 到得了之後：目標只聽 127.0.0.1 → Connection refused（pitfalls.json 第 3 步）。
//   - 用 localhost：連到的是來源自己。來源沒跑 Redis → Connection refused（pitfalls.json 第 1 步）；有跑就是自己回 PONG。
// 實跑取得的 IP 用實際值（db：bridge 172.17.0.4、app-net 172.23.0.2；app：app-net 172.23.0.3），其他標「示意」。
// 不產生假的終端機輸出：沒錄過的組合只顯示「同一類結果」的真實步驟，並註明不是同一個指令。

const CSS = `
.nl { display: grid; gap: .85rem; font-size: .92rem; }
.nl code { font-family: var(--ac-font-mono); font-size: .86em; overflow-wrap: anywhere; }
.nl-bar { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.nl-bar > span { font-size: .82rem; color: var(--ac-fg-muted); margin-right: .1rem; }
.nl .ac-btn { min-height: 36px; }
.nl-bar .ac-btn { font-size: .82rem; }
.nl-bar .ac-btn[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); }
.nl-hint { margin: 0; font-size: .84rem; color: var(--ac-fg-muted); line-height: 1.6; }
.nl-hint code { color: var(--ac-fg); }
.nl-top { display: grid; gap: .7rem; }
@container (min-width: 640px) { .nl-top { grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); align-items: start; } }
.nl-nets { display: grid; gap: .5rem; }
.nl-net { border: 1.5px solid var(--nl-c); border-radius: var(--ac-radius-sm); padding: .4rem .6rem .5rem; background: color-mix(in srgb, var(--nl-c) 7%, transparent); transition: box-shadow .3s; }
.nl-net.is-hot { box-shadow: 0 0 0 3px color-mix(in srgb, var(--nl-c) 45%, transparent); }
.nl-net h4 { margin: 0 0 .35rem; font-size: .86rem; display: flex; flex-wrap: wrap; gap: .15rem .55rem; align-items: baseline; }
.nl-net h4 b { font-family: var(--ac-font-mono); }
.nl-net h4 small { font-weight: 400; color: var(--ac-fg-muted); font-size: .76rem; }
.nl-net h4 .nl-dns { font-weight: 600; font-size: .74rem; padding: 0 .45rem; border-radius: 999px; border: 1px solid var(--nl-c); color: var(--ac-fg); }
.nl-chips { display: flex; flex-wrap: wrap; gap: .35rem; min-height: 2.2rem; align-items: center; }
.nl-chips .nl-none { color: var(--ac-fg-muted); font-size: .8rem; }
.nl-chip { display: inline-flex; flex-direction: column; padding: .15rem .5rem; border: 1px solid var(--ac-border-strong); border-radius: 8px; background: var(--ac-bg); font-size: .8rem; line-height: 1.35; outline: 2px solid transparent; outline-offset: 1px; transition: outline-color .3s, background-color .3s; }
.nl-chip b { font-family: var(--ac-font-mono); }
.nl-chip small { font-family: var(--ac-font-mono); font-size: .75rem; color: var(--ac-fg-muted); }
.nl-chip small i { font-style: normal; font-family: var(--ac-font-sans); }
.nl-chip.is-from { outline-color: var(--ac-accent); background: var(--ac-accent-soft); }
.nl-chip.is-to { outline-color: var(--ac-warn); background: var(--ac-warn-soft); }
.nl-cfg { display: grid; gap: .4rem; }
.nl-matrix { width: 100%; border-collapse: collapse; font-size: .84rem; }
.nl-matrix caption { text-align: left; font-size: .82rem; color: var(--ac-fg-muted); padding-bottom: .25rem; }
.nl-matrix th, .nl-matrix td { border-bottom: 1px solid var(--ac-border); padding: .1rem .2rem; text-align: center; }
.nl-matrix th:first-child, .nl-matrix td:first-child { text-align: left; }
.nl-matrix thead th { font-weight: 600; font-size: .76rem; color: var(--ac-fg-muted); font-family: var(--ac-font-mono); white-space: nowrap; }
.nl-matrix td:first-child b { font-family: var(--ac-font-mono); }
.nl-matrix td:first-child small { display: block; color: var(--ac-fg-muted); font-size: .75rem; line-height: 1.3; }
.nl-matrix label { display: inline-flex; align-items: center; justify-content: center; min-width: 36px; min-height: 36px; cursor: pointer; }
.nl-matrix input { width: 1.1rem; height: 1.1rem; accent-color: var(--ac-accent); cursor: pointer; }
.nl-bind { display: flex; flex-wrap: wrap; gap: .3rem .5rem; align-items: center; font-size: .82rem; color: var(--ac-fg-muted); }
.nl select { min-height: 36px; max-width: 100%; padding: 0 .4rem; background: var(--ac-surface); color: var(--ac-fg); border: 1px solid var(--ac-border-strong); border-radius: 6px; font-size: .88rem; }
.nl select:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.nl-ask { display: flex; flex-wrap: wrap; gap: .5rem .8rem; align-items: flex-end; padding-top: .7rem; border-top: 1px solid var(--ac-border); }
.nl-ask label { display: grid; gap: .15rem; font-size: .78rem; color: var(--ac-fg-muted); }
.nl-cmd { margin: 0; padding: .4rem .6rem; border-radius: 6px; background: var(--ac-term-bg); color: var(--ac-term-fg); font-family: var(--ac-font-mono); font-size: .82rem; overflow-wrap: anywhere; }
.nl-cmd span { color: var(--ac-term-prompt); }
.nl-cmd i { font-style: normal; color: var(--ac-term-muted); font-family: var(--ac-font-sans); }
.nl-guess { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.nl-guess > span { font-size: .82rem; color: var(--ac-fg-muted); width: 100%; }
.nl-guess .ac-btn { font-size: .82rem; }
.nl-res { margin: 0; padding: .6rem .8rem; border-left: 4px solid var(--ac-border-strong); background: var(--ac-surface); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.7; }
.nl-res.is-ok { border-left-color: var(--ac-ok); background: var(--ac-ok-soft); }
.nl-res.is-bad { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.nl-res.is-wait { border-left-color: var(--ac-warn); background: var(--ac-warn-soft); }
.nl-res .v { display: block; font-size: 1rem; font-weight: 700; }
.nl-res .g { display: block; font-size: .84rem; margin-bottom: .2rem; }
.nl-res .g.is-right { color: var(--ac-ok); font-weight: 600; }
.nl-res .g.is-wrong { color: var(--ac-danger); font-weight: 600; }
.nl-ev { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); overflow: hidden; }
.nl-ev > div { padding: .3rem .6rem; font-size: .78rem; color: var(--ac-fg-muted); background: var(--ac-surface-2); line-height: 1.5; }
.nl-ev pre { margin: 0; padding: .5rem .65rem; background: var(--ac-term-bg); color: var(--ac-term-fg); font-family: var(--ac-font-mono); font-size: .8rem; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.nl-ev pre .p { color: var(--ac-term-prompt); }
.nl-ev pre .e { color: var(--ac-term-muted); }
.nl-score { font-size: .8rem; color: var(--ac-fg-muted); margin: 0; }
.nl-ch { border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); padding: .55rem .7rem; display: grid; gap: .5rem; }
.nl-ch h4 { margin: 0; font-size: .88rem; }
.nl-ch .nl-bar .ac-btn.is-done::after { content: ' ✓'; }
.nl-goal { margin: 0; line-height: 1.65; }
.nl-tests { margin: 0; padding: 0; list-style: none; display: grid; gap: .2rem; font-size: .84rem; }
.nl-tests li { display: flex; gap: .4rem; align-items: baseline; margin: 0; }
.nl-tests li b { flex: none; width: 1.2rem; text-align: center; }
.nl-tests li.is-pass b { color: var(--ac-ok); }
.nl-tests li.is-fail b { color: var(--ac-danger); }
.nl-win { margin: 0; padding: .5rem .7rem; border-left: 4px solid var(--ac-ok); background: var(--ac-ok-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.65; }
.nl-sol { margin: 0; padding: .5rem .7rem; border-left: 4px solid var(--ac-accent); background: var(--ac-accent-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.65; }
.nl.is-still .nl-net, .nl.is-still .nl-chip { transition: none; }
`;

const NETS = [
  { id: 'bridge', sub: '預設網路・172.17.0.0/16', custom: false, cat: 1 },
  { id: 'app-net', sub: '自訂網路・172.23.0.0/16', custom: true, cat: 2 },
  { id: 'other-net', sub: '自訂網路・172.24.0.0/16（示意）', custom: true, cat: 4 },
];
const NET_IDS = NETS.map((n) => n.id);
const isCustom = (id) => NETS.some((n) => n.id === id && n.custom);

// 每個容器在各網路上的 IP：[位址, 是否為實跑取得的值]
const CTRS = {
  db: { sub: 'Redis，聽所有介面', ips: { bridge: ['172.17.0.4', true], 'app-net': ['172.23.0.2', true], 'other-net': ['172.24.0.3', false] } },
  db2: { sub: 'Redis', ips: { bridge: ['172.17.0.6', false], 'app-net': ['172.23.0.5', false], 'other-net': ['172.24.0.4', false] } },
  app: { sub: '應用程式，只有 redis-cli', ips: { bridge: ['172.17.0.5', false], 'app-net': ['172.23.0.3', true], 'other-net': ['172.24.0.5', false] } },
  stranger: { sub: '別的專案的容器', ips: { bridge: ['172.17.0.7', false], 'app-net': ['172.23.0.4', false], 'other-net': ['172.24.0.2', false] } },
};
const ORDER = ['db', 'db2', 'app', 'stranger'];

const PRESETS = [
  { id: 'bridge', label: '都在預設 bridge', bind: 'local',
    m: { db: ['bridge'], db2: ['bridge'], app: ['bridge'], stranger: ['bridge'] },
    note: '沒寫 <code>--network</code> 的容器都接在預設的 bridge（對應 default-bridge.json）。' },
  { id: 'custom', label: '自訂網路 app-net', bind: 'local',
    m: { db: ['app-net'], db2: ['app-net'], app: ['app-net'], stranger: ['other-net'] },
    note: 'db、db2、app 在 app-net，stranger 在 other-net（對應 custom.json、isolation.json 第 1–4 步、pitfalls.json）。' },
  { id: 'connect', label: 'network connect 之後', bind: 'local',
    m: { db: ['app-net'], db2: ['app-net'], app: ['app-net'], stranger: ['app-net', 'other-net'] },
    note: '執行 <code>docker network connect app-net stranger</code> 之後，stranger 同時在兩個網路上（對應 isolation.json 第 5、6 步）。' },
];

const CATS = {
  ok: '連得到（PONG）',
  noname: '名字查不到',
  timeout: '逾時：封包到不了',
  refused: '連線被拒絕',
};
const HOW = { name: '用名字', ip: '用 IP', local: '用 localhost' };

const CHALLENGES = [
  { id: 'c1', label: '挑戰 1', start: 'custom', min: 1, ask: ['stranger', 'db', 'name'],
    goal: 'stranger 在 other-net、db 在 app-net。讓 stranger <strong>用名字</strong>連到 db，最少要改幾格？',
    tests: [['stranger', 'db', 'name', true]],
    solution: '1 格就夠：勾 stranger 的 app-net，等於 <code>docker network connect app-net stranger</code>（isolation.json 第 5 步）。勾 db 的 other-net 也行（<code>docker network connect other-net db</code>），但這樣 other-net 上每個容器都連得到 db。' },
  { id: 'c2', label: '挑戰 2', start: 'bridge', min: 3, ask: ['app', 'db', 'name'],
    goal: '從「都在預設 bridge」出發：app 要能<strong>用名字</strong>連 db；stranger 不管用名字還是 IP，都連不到 db。',
    tests: [['app', 'db', 'name', true], ['stranger', 'db', 'name', false], ['stranger', 'db', 'ip', false]],
    solution: '最少 3 格：db 與 app 都接上 app-net，再把 db 從 bridge 拔掉。只把 db 加進 app-net、不拔 bridge 的話，stranger 還能在 bridge 上用 IP 連到 db：多接一個網路，就多一條路。' },
  { id: 'c3', label: '挑戰 3', start: 'custom', min: 1, ask: ['app', 'db2', 'name'],
    goal: 'app 和 db2 都在 app-net，app 用名字連 db2 卻被拒絕。改哪裡才連得到？',
    tests: [['app', 'db2', 'name', true]],
    solution: '網路一格都不用改：名字查得到、封包也到得了，被拒絕是因為 db2 的 Redis 只聽 127.0.0.1。把 db2 改成聽所有介面（刪掉容器、拿掉 <code>--bind 127.0.0.1</code> 重建）就好。' },
];

// 推算一次連線的結果。cfg = { m: {容器: [網路…]}, bind: 'local'|'all' }
function judge(cfg, from, to, how) {
  const listens = (c) => (c === 'db' ? 'all' : c === 'db2' ? cfg.bind : null);
  const mine = cfg.m[from];
  if (how === 'local') {
    if (!listens(from)) {
      return { kind: 'refusedLocal', cat: 'refused', tone: 'bad', v: '連線被拒絕（Connection refused）',
        why: `容器裡的 <code>localhost</code> 是<strong>容器自己</strong>。${from} 裡沒有跑 Redis，6379 埠沒有人在聽。要連 ${to}，請用它的名字。` };
    }
    const why = to === from
      ? `<code>localhost</code> 就是 ${from} 自己，${from} 裡跑著 Redis，所以連得到。只聽 127.0.0.1 的服務，只有在自己的容器裡這樣連才連得到。`
      : `PONG 是 <strong>${from} 自己</strong>的 Redis 回的，不是 ${to}：<code>localhost</code> 永遠指向自己。這種「連得上、但連錯對象」的錯最難發現。`;
    return { kind: 'pongLocal', cat: 'ok', tone: 'ok', v: '連得到：PONG', why };
  }
  const shared = cfg.m[to].filter((n) => mine.includes(n));
  if (how === 'name') {
    const sharedCustom = shared.filter(isCustom);
    if (!sharedCustom.length) {
      if (mine.some(isCustom)) {
        return { kind: 'tryAgain', cat: 'noname', tone: 'wait', v: '名字查不到（Try again）',
          why: `${from} 和 ${to} 沒有共用的自訂網路。內建 DNS 只回答「同一個自訂網路上」的容器名稱，不認得 ${to} 就轉問外部 DNS。錄製時等了約 20 秒才放棄；在你的電腦上等待時間和訊息可能不同，但一樣查不到。` };
      }
      return { kind: 'noResolve', cat: 'noname', tone: 'bad', v: '名字查不到（Name does not resolve）',
        why: `${from} 只接在預設的 bridge 上，預設網路<strong>不提供</strong>容器名稱解析，${to} 這個名字對它沒有意義。用 IP 也許連得到，但 IP 會變；正解是建一個自訂網路。` };
    }
    const net = sharedCustom[0];
    const [ip, real] = CTRS[to].ips[net];
    const ipTxt = `<code>${ip}</code>${real ? '' : '（示意）'}`;
    if (listens(to) === 'local') {
      return { kind: 'refusedBind', cat: 'refused', tone: 'bad', v: '名字查得到，但連線被拒絕', net,
        why: `兩者都在 ${net}，名字 ${to} 解析成 ${ipTxt}，封包也到得了。可是 ${to} 的 Redis 只聽 127.0.0.1，只接受來自它自己的連線。` };
    }
    return { kind: 'pongName', cat: 'ok', tone: 'ok', v: '連得到：PONG', net,
      why: `兩者都在自訂網路 ${net} 上，內建 DNS 把 ${to} 解析成 ${ipTxt}，直接連容器的 6379 埠，不需要 <code>-p</code>。` };
  }
  // 用 IP：優先用和來源共用的網路上的那個 IP
  const net = shared[0] || cfg.m[to][0];
  const [ip, real] = CTRS[to].ips[net];
  const ipTxt = `<code>${ip}</code>${real ? '' : '（示意）'}`;
  if (!shared.length) {
    return { kind: 'timeout', cat: 'timeout', tone: 'wait', v: '逾時（Operation timed out）', net, ip, real,
      why: `${ipTxt} 是 ${to} 在 ${net} 上的位址，但 ${from} 沒有接在 ${net}。不同網路之間預設隔離，封包送不過去，只能等到逾時。` };
  }
  if (listens(to) === 'local') {
    return { kind: 'refusedBind', cat: 'refused', tone: 'bad', v: '封包到得了，但連線被拒絕', net, ip, real,
      why: `${from} 和 ${to} 都在 ${net}，${ipTxt} 到得了；但 ${to} 的 Redis 只聽 127.0.0.1，拒絕外來的連線。` };
  }
  const tail = net === 'bridge'
    ? '預設 bridge 上只能這樣連，但 IP 是啟動時分配的，容器重建後可能換掉。'
    : '不過在自訂網路上，用名字比寫死 IP 可靠。';
  return { kind: 'pongIp', cat: 'ok', tone: 'ok', v: '連得到：PONG', net, ip, real,
    why: `兩者都在 ${net}，用 IP ${ipTxt} 直接連得到。${tail}` };
}

// 結果 → 實跑證據：[檔名, 第幾步, 是否就是讀者選的這個組合]
function evidenceFor(r, cfg, from, to, how) {
  switch (r.kind) {
    case 'pongName':
      if (from === 'stranger' && to === 'db') return ['isolation', 6, true];
      return ['custom', 5, from === 'app' && to === 'db'];
    case 'pongIp': return ['default-bridge', 4, r.net === 'bridge' && to === 'db'];
    case 'pongLocal': return ['pitfalls', 4, from === 'db2' && to === 'db2' && cfg.bind === 'local'];
    case 'noResolve': return ['default-bridge', 2, to === 'db' && cfg.m.db.length === 1 && cfg.m.db[0] === 'bridge'];
    case 'tryAgain': return ['isolation', 3, from === 'stranger' && to === 'db'];
    case 'timeout': return ['isolation', 4, from === 'stranger' && to === 'db' && r.net === 'app-net' && cfg.m.stranger.join() === 'other-net'];
    case 'refusedBind': return ['pitfalls', 3, from === 'app' && to === 'db2' && how === 'name'];
    case 'refusedLocal': return ['pitfalls', 1, from === 'app'];
    default: return null;
  }
}

const clone = (m) => Object.fromEntries(ORDER.map((c) => [c, m[c].slice()]));

function validSaved(s) {
  if (!s || typeof s !== 'object' || !s.m || typeof s.m !== 'object') return false;
  if (!['local', 'all'].includes(s.bind)) return false;
  return ORDER.every((c) => Array.isArray(s.m[c]) && s.m[c].length > 0 && s.m[c].every((n) => NET_IDS.includes(n)));
}

export async function mount(el, ctx) {
  const { h } = ctx.lib;
  el.append(h('style', {}, CSS));

  const runs = {};
  await Promise.all(['custom', 'default-bridge', 'isolation', 'pitfalls'].map(async (n) => {
    try { runs[n] = await ctx.runs(n); } catch { runs[n] = null; }
  }));

  // ---- 狀態 ----
  const saved = ctx.state.get('v2', null);
  const base = PRESETS[1];
  let cfg = validSaved(saved) ? { m: clone(saved.m), bind: saved.bind } : { m: clone(base.m), bind: base.bind };
  let preset = validSaved(saved) ? (PRESETS.some((p) => p.id === saved.preset) ? saved.preset : null) : base.id;
  let score = saved && saved.score && Number.isInteger(saved.score.n) && Number.isInteger(saved.score.ok) ? saved.score : { n: 0, ok: 0 };
  const done = new Set(saved && Array.isArray(saved.done) ? saved.done.filter((id) => CHALLENGES.some((c) => c.id === id)) : []);
  let chal = null; // { def, start: cfg }
  let showSol = false;
  let last = null; // { from, to, net }

  const root = h('div', { class: `nl${ctx.reducedMotion ? ' is-still' : ''}` });

  // ---- 情境 ----
  const presetBtns = PRESETS.map((p) => h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-pressed': 'false', onclick: () => {
    loadPreset(p); chal = null; showSol = false;
    renderAll();
  } }, p.label));
  const resetBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost', onclick: () => {
    loadPreset(base); chal = null; showSol = false; score = { n: 0, ok: 0 }; done.clear();
    renderAll();
  } }, '全部重來');
  const hint = h('p', { class: 'nl-hint', 'aria-live': 'polite' });

  function loadPreset(p) {
    cfg = { m: clone(p.m), bind: p.bind };
    preset = p.id; last = null;
    hint.innerHTML = p.note;
  }

  // ---- 網路與容器圖 ----
  const netBoxes = {};
  const netsEl = h('div', { class: 'nl-nets', role: 'group', 'aria-label': '網路與接在上面的容器' });
  for (const n of NETS) {
    const chips = h('div', { class: 'nl-chips' });
    const box = h('section', { class: 'nl-net', style: { '--nl-c': `var(--ac-cat-${n.cat})` }, 'aria-label': `網路 ${n.id}` },
      h('h4', {}, h('b', {}, n.id), h('small', {}, n.sub), h('span', { class: 'nl-dns' }, n.custom ? '有內建 DNS' : '沒有名稱解析')),
      chips);
    netBoxes[n.id] = { box, chips };
    netsEl.append(box);
  }

  // ---- 成員矩陣 ----
  const boxes = {};
  const subEls = {};
  const tbody = h('tbody');
  for (const c of ORDER) {
    subEls[c] = h('small', {}, CTRS[c].sub);
    const tr = h('tr', {}, h('td', {}, h('b', {}, c), subEls[c]));
    boxes[c] = {};
    for (const n of NETS) {
      const cb = h('input', { type: 'checkbox', 'aria-label': `${c} 接在 ${n.id}` });
      cb.addEventListener('change', () => toggle(c, n.id, cb));
      boxes[c][n.id] = cb;
      tr.append(h('td', {}, h('label', {}, cb)));
    }
    tbody.append(tr);
  }
  const matrix = h('table', { class: 'nl-matrix' },
    h('caption', {}, '勾選每個容器接在哪些網路上（可以同時接好幾個）'),
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, '容器'), ...NETS.map((n) => h('th', { scope: 'col' }, n.id)))),
    tbody);
  const selBind = h('select', { 'aria-label': 'db2 的 Redis 聽哪個位址' },
    h('option', { value: 'local' }, '--bind 127.0.0.1（只聽自己）'),
    h('option', { value: 'all' }, '不加 --bind（聽所有介面）'));
  selBind.addEventListener('change', () => {
    if (!['local', 'all'].includes(selBind.value)) return;
    cfg.bind = selBind.value; preset = null; last = null;
    hint.innerHTML = cfg.bind === 'all'
      ? '改啟動參數要重建容器：<code>docker rm -f db2</code>，再用 <code>redis-server</code>（不加 <code>--bind 127.0.0.1</code>）開一次。現在 db2 聽所有介面。'
      : 'db2 改回 <code>redis-server --bind 127.0.0.1</code>：只接受來自它自己的連線。';
    renderAll();
  });
  const bindRow = h('label', { class: 'nl-bind' }, 'db2 啟動時：', selBind);

  // ---- 連線 ----
  const selFrom = h('select', {}, ...['app', 'stranger', 'db2'].map((c) => h('option', { value: c }, c)));
  const selTo = h('select', {}, ...['db', 'db2'].map((c) => h('option', { value: c }, c)));
  const selHow = h('select', {}, ...Object.entries(HOW).map(([v, t]) => h('option', { value: v }, t)));
  const cmd = h('p', { class: 'nl-cmd' });
  const guessBtns = Object.entries(CATS).map(([cat, label]) => h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => reveal(cat) }, label));
  const skipBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost', onclick: () => reveal(null) }, '不猜，直接看結果');
  const res = h('div', { class: 'nl-res', 'aria-live': 'polite' });
  const ev = h('div', { class: 'nl-ev', hidden: true });
  const scoreEl = h('p', { class: 'nl-score' });
  for (const s of [selFrom, selTo, selHow]) s.addEventListener('change', () => { last = null; renderAll(); });

  // ---- 挑戰 ----
  const chalBtns = CHALLENGES.map((c) => h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-pressed': 'false', onclick: () => startChallenge(c) }, c.label));
  const chalBody = h('div', { class: 'nl-ch-body', 'aria-live': 'polite' });

  root.append(
    h('div', { class: 'nl-bar', role: 'group', 'aria-label': '情境' }, h('span', {}, '情境：'), presetBtns, resetBtn),
    hint,
    h('div', { class: 'nl-top' }, netsEl, h('div', { class: 'nl-cfg' }, matrix, bindRow)),
    h('div', { class: 'nl-ask' },
      h('label', {}, '從容器', selFrom),
      h('label', {}, '連到', selTo),
      h('label', {}, '方式', selHow)),
    cmd,
    h('div', { class: 'nl-guess', role: 'group', 'aria-label': '先猜結果' }, h('span', {}, '先猜會發生什麼，再看真正的結果：'), guessBtns, skipBtn),
    res, ev, scoreEl,
    h('section', { class: 'nl-ch', 'aria-label': '挑戰任務' },
      h('h4', {}, '挑戰：只改勾選，達成目標'),
      h('div', { class: 'nl-bar', role: 'group', 'aria-label': '選擇挑戰' }, chalBtns),
      chalBody));
  el.append(root);

  function toggle(c, n, cb) {
    const set = new Set(cfg.m[c]);
    if (cb.checked) set.add(n); else set.delete(n);
    if (!set.size) {
      cb.checked = true;
      hint.textContent = `${c} 至少要接一個網路（實際上可以用 --network none 讓容器完全沒有網路，這裡不模擬）。`;
      return;
    }
    cfg.m[c] = NET_IDS.filter((x) => set.has(x));
    preset = null; last = null;
    hint.innerHTML = cb.checked
      ? `等於執行 <code>docker network connect ${n} ${c}</code>：${c} 多了一張接在 ${n} 的網卡，原本的網路不受影響。`
      : `等於執行 <code>docker network disconnect ${n} ${c}</code>：${c} 從 ${n} 拔掉。`;
    renderAll();
  }

  function ipCommand(from, to, how) {
    if (how === 'local') return { text: `docker exec ${from} redis-cli -h localhost ping`, note: '' };
    if (how === 'name') return { text: `docker exec ${from} redis-cli -h ${to} ping`, note: '' };
    const r = judge(cfg, from, to, 'ip');
    return { text: `docker exec ${from} redis-cli -h ${r.ip} ping`, note: r.real ? '' : `（${r.ip} 是 ${to} 在 ${r.net} 上的示意位址）` };
  }

  function reveal(guess) {
    const from = selFrom.value; const to = selTo.value; const how = selHow.value;
    if (!CTRS[from] || !CTRS[to] || !HOW[how]) return;
    const r = judge(cfg, from, to, how);
    last = { from, to: how === 'local' ? from : to, net: r.net };
    res.className = `nl-res is-${r.tone}`;
    res.textContent = '';
    if (guess) {
      const right = guess === r.cat;
      score = { n: score.n + 1, ok: score.ok + (right ? 1 : 0) };
      res.append(h('span', { class: `g ${right ? 'is-right' : 'is-wrong'}` },
        right ? `你猜「${CATS[guess]}」：猜對了。` : `你猜「${CATS[guess]}」，實際是「${CATS[r.cat]}」。`));
    }
    res.append(h('span', { class: 'v' }, r.v), h('span', { html: r.why }));
    showEvidence(r, from, to, how);
    renderAll(true);
  }

  function showEvidence(r, from, to, how) {
    const e = evidenceFor(r, cfg, from, to, how);
    const run = e && runs[e[0]];
    const s = run && run.steps[e[1] - 1];
    ev.textContent = '';
    if (!s) { ev.hidden = true; return; }
    const secs = s.duration_ms >= 1000 ? `，花了 ${(s.duration_ms / 1000).toFixed(1)} 秒` : '';
    const label = e[2]
      ? `真機實跑：runs/${e[0]}.json 第 ${e[1]} 步（同一個情境）`
      : `真機實跑：runs/${e[0]}.json 第 ${e[1]} 步（同一類結果；你選的組合沒有另外錄，指令不完全相同）`;
    const extra = r.kind === 'timeout' ? '。錄製時用 nc 測試連線，等 3 秒逾時' : '';
    const pre = h('pre', {}, h('span', { class: 'p' }, '$ '), s.cmd, '\n', s.output.trimEnd(), s.output.trim() ? '\n' : '',
      h('span', { class: 'e' }, `（結束碼 ${s.exit_code}${secs}）`));
    ev.append(h('div', {}, label + extra), pre);
    ev.hidden = false;
  }

  function startChallenge(def) {
    const p = PRESETS.find((x) => x.id === def.start);
    loadPreset(p);
    chal = { def, start: { m: clone(cfg.m), bind: cfg.bind } };
    showSol = false;
    [selFrom.value, selTo.value, selHow.value] = def.ask;
    hint.innerHTML = `${def.label}：從「${p.label}」開始。改下面的勾選${def.id === 'c3' ? '或 db2 的啟動參數' : ''}，條件會即時檢查。`;
    renderAll();
  }

  function changesFrom(start) {
    let n = cfg.bind === start.bind ? 0 : 1;
    for (const c of ORDER) for (const net of NET_IDS) if (cfg.m[c].includes(net) !== start.m[c].includes(net)) n += 1;
    return n;
  }

  function renderChallenge() {
    chalBtns.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(!!chal && chal.def.id === CHALLENGES[i].id));
      b.classList.toggle('is-done', done.has(CHALLENGES[i].id));
      b.setAttribute('aria-label', `${CHALLENGES[i].label}${done.has(CHALLENGES[i].id) ? '（已完成）' : ''}`);
    });
    chalBody.textContent = '';
    if (!chal) {
      chalBody.append(h('p', { class: 'nl-hint' }, '選一個挑戰，實驗台會換成它的起始狀態。'));
      return;
    }
    const { def } = chal;
    const tests = def.tests.map(([f, t, how, want]) => {
      const r = judge(cfg, f, t, how);
      const pass = (r.cat === 'ok') === want;
      const now = r.cat === 'ok' ? '連得到' : CATS[r.cat];
      return { pass, text: `${f} → ${t}，${HOW[how]}：要${want ? '連得到' : '連不到'}，現在是「${now}」` };
    });
    const all = tests.every((t) => t.pass);
    const n = changesFrom(chal.start);
    chalBody.append(
      h('p', { class: 'nl-goal', html: def.goal }),
      h('ul', { class: 'nl-tests' }, ...tests.map((t) => h('li', { class: t.pass ? 'is-pass' : 'is-fail' },
        h('b', { 'aria-hidden': 'true' }, t.pass ? '✓' : '✗'), h('span', {}, h('span', { class: 'visually-hidden' }, t.pass ? '已達成：' : '未達成：'), t.text)))),
      h('p', { class: 'nl-hint' }, `已改 ${n} 處。`));
    if (all && n > 0) {
      if (!done.has(def.id)) done.add(def.id);
      chalBody.append(h('p', { class: 'nl-win', html: `<strong>完成。</strong>${n <= def.min ? '而且是最少的改法。' : `你改了 ${n} 處，最少 ${def.min} 處就夠。`}${def.solution}` }));
    } else {
      chalBody.append(showSol
        ? h('p', { class: 'nl-sol', html: `<strong>解答：</strong>${def.solution}` })
        : h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost', onclick: () => { showSol = true; renderChallenge(); } }, '想不出來，看解答'));
    }
  }

  function renderAll(keepResult = false) {
    presetBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(PRESETS[i].id === preset)));
    for (const n of NETS) {
      const { box, chips } = netBoxes[n.id];
      chips.textContent = '';
      const here = ORDER.filter((c) => cfg.m[c].includes(n.id));
      if (!here.length) chips.append(h('span', { class: 'nl-none' }, '（沒有容器）'));
      for (const c of here) {
        const [ip, real] = CTRS[c].ips[n.id];
        const cls = ['nl-chip'];
        if (last && last.from === c) cls.push('is-from');
        else if (last && last.to === c) cls.push('is-to');
        chips.append(h('span', { class: cls.join(' ') }, h('b', {}, c), h('small', {}, ip, real ? '' : h('i', {}, ' 示意'))));
      }
      box.classList.toggle('is-hot', !!last && last.net === n.id);
      for (const c of ORDER) boxes[c][n.id].checked = cfg.m[c].includes(n.id);
    }
    subEls.db2.textContent = cfg.bind === 'local' ? 'Redis，只聽 127.0.0.1' : 'Redis，聽所有介面';
    selBind.value = cfg.bind;
    const c = ipCommand(selFrom.value, selTo.value, selHow.value);
    cmd.textContent = '';
    cmd.append(h('span', {}, '$ '), c.text, c.note ? h('i', {}, ` ${c.note}`) : '');
    if (!keepResult) {
      res.className = 'nl-res';
      res.textContent = '選好「從誰、連到誰、怎麼連」，先猜結果，再看答案。';
      ev.hidden = true;
    }
    scoreEl.textContent = score.n ? `已猜 ${score.n} 次，猜對 ${score.ok} 次。` : '';
    scoreEl.hidden = !score.n;
    renderChallenge();
    ctx.state.set('v2', { m: cfg.m, bind: cfg.bind, preset, score, done: [...done] });
  }

  const p0 = PRESETS.find((x) => x.id === preset);
  hint.innerHTML = p0 ? p0.note : '這是你上次離開時的設定。按上面的情境可以回到實跑時的配置。';
  renderAll();
}
