// 路由查詢模擬器：選一台機器、一個目的地 IP，看核心怎麼在路由表裡挑出「前綴最長的符合項」，
// 決定直接送（同網段，ARP 問目的地）還是交給閘道（ARP 問閘道）。路由表取自 runs/route.json 的真機 `ip route` 輸出；
// 真機對照取自 runs/route-get.json（三台機器 × 各種狀態 × 6 個目的地的 `ip route get`）。
// 上方的「任務挑戰」要讀者自己把模擬器調到符合條件的狀態，再按「檢查」。
const CSS = `
.rl { display: grid; gap: .8rem; }
.rl-row { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem .6rem; }
.rl-lbl { font-size: .82rem; font-weight: 700; color: var(--ac-fg-muted); min-width: 4.5em; }
.rl-chip { min-height: 36px; padding: .3rem .65rem; border: 1px solid var(--ac-border-strong); border-radius: 999px;
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .85rem; cursor: pointer; }
.rl-chip[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); }
.rl-chip.is-fault[aria-pressed="true"] { background: var(--ac-danger); border-color: var(--ac-danger); color: var(--ac-accent-fg); }
.rl button:focus-visible, .rl input:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.rl-ip { width: 11em; min-height: 36px; padding: 0 .55rem; font: inherit; font-family: var(--ac-font-mono); font-size: .9rem;
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); }
.rl-ip[aria-invalid="true"] { border-color: var(--ac-danger); }
.rl-quick { min-height: 36px; padding: .25rem .55rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: transparent; color: var(--ac-fg); font-family: var(--ac-font-mono); font-size: .78rem; cursor: pointer; }
.rl-table { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.rl-route { display: grid; grid-template-columns: 2rem minmax(0, 1fr); gap: .1rem .5rem; padding: .45rem .6rem;
  border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.rl-route.is-match { border-color: var(--ac-border-strong); }
.rl-route.is-win { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.rl-mark { grid-row: span 2; font-weight: 700; text-align: center; font-size: .95rem; padding-top: .05rem; }
.rl-route.is-win .rl-mark { color: var(--ac-accent); }
.rl-route.is-miss .rl-mark { color: var(--ac-fg-subtle); }
.rl-line { font-family: var(--ac-font-mono); font-size: .82rem; overflow-wrap: anywhere; }
.rl-why { font-size: .8rem; color: var(--ac-fg-muted); }
.rl-bits { font-family: var(--ac-font-mono); font-size: .74rem; letter-spacing: .02em; color: var(--ac-fg-subtle); overflow-wrap: anywhere; }
.rl-bits b { color: var(--ac-fg); font-weight: 700; }
.rl-bits .rl-x { color: var(--ac-danger); font-weight: 700; }
.rl-empty { margin: 0; padding: .5rem .7rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); font-size: .88rem; color: var(--ac-fg-muted); }
.rl-out { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .6rem; }
.rl-card { display: grid; gap: .35rem; align-content: start; min-width: 0; }
.rl-card h4 { margin: 0; font-size: .8rem; color: var(--ac-fg-subtle); font-weight: 700; }
.rl-term { margin: 0; padding: .55rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-term-bg); color: var(--ac-term-fg);
  font-family: var(--ac-font-mono); font-size: .8rem; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.rl-term .rl-p { color: var(--ac-term-prompt); }
.rl-term .rl-m { color: var(--ac-term-muted); }
.rl-explain { margin: 0; padding: .6rem .8rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft);
  border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; font-size: .92rem; line-height: 1.75; }
.rl-explain.is-bad { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.rl-explain code, .rl-ch code { font-family: var(--ac-font-mono); font-size: .88em; }
.rl-ch { display: grid; gap: .55rem; padding: .7rem .8rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius);
  background: var(--ac-surface); }
.rl-ch__top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .4rem .8rem; }
.rl-ch__h { margin: 0; font-size: .9rem; font-weight: 700; }
.rl-ch__dots { display: flex; flex-wrap: wrap; gap: .3rem; }
.rl-ch__dots button { width: 36px; height: 36px; border-radius: 50%; border: 1px solid var(--ac-border-strong); background: var(--ac-bg);
  color: var(--ac-fg); font: inherit; font-size: .82rem; font-variant-numeric: tabular-nums; cursor: pointer; }
.rl-ch__dots button[aria-current="step"] { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.rl-ch__dots button.is-done { background: var(--ac-ok-soft); border-color: var(--ac-ok); }
.rl-ch__dots button.is-half { background: var(--ac-warn-soft); border-color: var(--ac-warn); }
.rl-ch__goal { margin: 0; font-size: .95rem; line-height: 1.75; }
.rl-ch__found { margin: 0; font-size: .82rem; color: var(--ac-fg-muted); }
.rl-ch__btns { display: flex; flex-wrap: wrap; gap: .45rem; }
.rl-ch__btns .ac-btn { min-height: 36px; }
.rl-ch__hint { margin: 0; font-size: .85rem; color: var(--ac-fg-muted); line-height: 1.7; }
.rl-ch .ac-wnote { line-height: 1.75; }
@container (max-width: 560px) {
  .rl-out { grid-template-columns: 1fr; }
  .rl-lbl { min-width: 100%; }
}
`;

// 實驗室裡真的存在的位址（用來判斷 ARP 問不問得到）
const KNOWN = {
  '192.168.77.10': 'client', '192.168.77.254': 'router 的 eth0', '192.168.88.254': 'router 的 eth1',
  '192.168.88.20': 'web', '192.168.77.1': 'Docker 主機（lan 網段的閘道）', '192.168.88.1': 'Docker 主機（dmz 網段的閘道）',
};

// 每台機器的路由表來自 route.json 的哪一步、自己的位址（走 local 表）、可套用的故障
const HOSTS = {
  client: { step: 1, local: ['192.168.77.10'], faults: [['ok', '正常'], ['gw', '閘道寫成 .253'], ['nodef', '預設路由不見'], ['down', 'eth0 關掉']] },
  router: { step: 6, local: ['192.168.77.254', '192.168.88.254'], faults: [['ok', '正常']] },
  web: { step: 8, local: ['192.168.88.20'], faults: [['ok', '正常'], ['nodef', '預設路由不見']] },
};
const QUICK = ['192.168.88.20', '192.168.77.254', '192.168.77.10', '192.168.88.254', '8.8.8.8'];

// 真機對照：route-get.json 的哪幾步是哪台機器、哪個狀態（每一段都是連續的 `ip route get <IP>`）
const REAL_SEGMENTS = [
  ['client', 'ok', 1, 6], ['client', 'gw', 8, 12], ['client', 'nodef', 14, 18], ['client', 'down', 20, 24],
  ['router', 'ok', 27, 31], ['web', 'ok', 32, 36], ['web', 'nodef', 38, 42],
];

const ipToInt = (s) => s.split('.').reduce((a, n) => ((a << 8) + Number(n)) >>> 0, 0);
const isIp = (s) => /^\d{1,3}(\.\d{1,3}){3}$/.test(s) && s.split('.').every((n) => Number(n) <= 255);
const bits = (n) => (n >>> 0).toString(2).padStart(32, '0');
const maskOf = (len) => (len === 0 ? 0 : (0xffffffff << (32 - len)) >>> 0);

// 解析 `ip route` 的一行
function parseRoute(line) {
  const t = line.trim().split(/\s+/);
  if (!t[0]) return null;
  const r = { text: line.trim(), dst: t[0], via: null, dev: null, src: null };
  for (let i = 1; i < t.length - 1; i += 1) {
    if (t[i] === 'via') r.via = t[i + 1];
    if (t[i] === 'dev') r.dev = t[i + 1];
    if (t[i] === 'src') r.src = t[i + 1];
  }
  if (r.dst === 'default') { r.net = 0; r.len = 0; } else {
    const [a, l] = r.dst.split('/');
    if (!isIp(a)) return null;
    r.len = l == null ? 32 : Number(l);
    r.net = (ipToInt(a) & maskOf(r.len)) >>> 0;
  }
  return r;
}

// 依故障修改路由表（與真機行為一致：關網卡會移除該介面的所有路由）
function tableFor(tables, host, fault) {
  const base = tables[host].map((r) => ({ ...r }));
  if (fault === 'gw') return base.map((r) => (r.dst === 'default' ? parseRoute(r.text.replace(r.via, '192.168.77.253')) : r));
  if (fault === 'nodef') return base.filter((r) => r.dst !== 'default');
  if (fault === 'down') return [];
  return base;
}

// 一個目的地在某台機器、某個狀態下的結果
function evaluate(tables, host, fault, dst) {
  const routes = tableFor(tables, host, fault);
  const d = ipToInt(dst);
  let win = null;
  const rows = routes.map((r) => {
    const match = ((d & maskOf(r.len)) >>> 0) === r.net;
    if (match && (!win || r.len > win.len)) win = r;
    return { r, match };
  });
  const local = HOSTS[host].local.includes(dst);
  const matches = rows.filter((x) => x.match).length;
  if (local) return { routes, rows, win: null, local: true, matches, deliverable: true, error: null };
  if (!win) return { routes, rows, win, local, matches, deliverable: false, error: 'unreach' };
  const nextHop = win.via || dst;
  const known = !!KNOWN[nextHop];
  return { routes, rows, win, local, matches, nextHop, known, deliverable: known, error: known ? null : 'arp' };
}

export async function mount(el, ctx) {
  const { h, inlineMd, escapeHtml, note } = ctx.lib;
  const [route, routeGet] = await Promise.all([ctx.runs('route'), ctx.runs('route-get')]);
  ctx.css(CSS);

  const tables = {};
  for (const [k, v] of Object.entries(HOSTS)) {
    tables[k] = route.steps[v.step - 1].output.split('\n').map(parseRoute).filter(Boolean);
  }
  const REAL = {};
  for (const [host, fault, a, b] of REAL_SEGMENTS) {
    for (let n = a; n <= b; n += 1) {
      const m = /^ip route get (\S+)$/.exec(routeGet.steps[n - 1]?.cmd || '');
      if (m) REAL[`${host}|${fault}|${m[1]}`] = n;
    }
  }

  const saved = ctx.state.get('v', { host: 'client', fault: 'ok', dst: '192.168.88.20' });
  let host = HOSTS[saved.host] ? saved.host : 'client';
  let fault = HOSTS[host].faults.some(([f]) => f === saved.fault) ? saved.fault : 'ok';

  // ---------- 任務挑戰 ----------
  const CH = [
    {
      goal: '在 **client** 上找出一個狀態：去 `192.168.77.254` 還送得出去，去 `192.168.88.20` 卻送不出去。這樣的狀態有**兩個**，都找出來。',
      hint: '先按 client，再逐一切換「狀態」；每個狀態都把目的地分別設成這兩個位址，看哪一行勝出、下一站存不存在。',
      need: ['gw', 'nodef'],
      check() {
        if (host !== 'client') return { msg: '這一題在 client 上做：先按上面的「client」。' };
        const near = evaluate(tables, 'client', fault, '192.168.77.254');
        const far = evaluate(tables, 'client', fault, '192.168.88.20');
        if (near.deliverable && !far.deliverable) {
          return fault === 'gw'
            ? { key: 'gw', msg: '**閘道寫成 .253**：去 192.168.88.20 仍然「有路由」（★ `default via 192.168.77.253`），但 .253 沒有機器，ARP 問不到——封包默默不見，沒有錯誤訊息。去 .77.254 走 /24 直連，不受影響。' }
            : { key: 'nodef', msg: '**預設路由不見**：去 192.168.88.20 沒有任何路由符合，核心立刻回 `Network is unreachable`，連送都不送。去 .77.254 走 /24 直連，不受影響。' };
        }
        if (fault === 'down') return { msg: 'eth0 關掉時路由表是空的，連 192.168.77.254 都送不出去——兩個都不通，不符合條件。' };
        return { msg: '現在兩個目的地都送得出去：去 192.168.88.20 走 `default` 交給 router。先讓狀態壞掉一點。' };
      },
      done: '兩個都找到了。同樣是「同網段通、跨網段不通」：閘道寫錯是**默默掉封包**，預設路由不見是**立刻報錯**。錯誤訊息的差別，就是分辨兩者的線索。',
    },
    {
      goal: '讓核心對某個目的地直接回 `Network is unreachable`——但這次要在 **web** 上做到。',
      hint: 'web 的直連網段是 192.168.88.0/24；不在這個網段的位址都要靠預設路由。',
      check() {
        if (host !== 'web') return { msg: '這一題在 web 上做：先按上面的「web」。' };
        const dst = dstIn.value.trim();
        if (!isIp(dst)) return { msg: '先在「目的地」填一個 IPv4 位址。' };
        const r = evaluate(tables, 'web', fault, dst);
        if (r.error === 'unreach') return { key: 'ok', msg: `web 沒有預設路由時，去 \`${dst}\` 沒有任何路由符合。如果這是 client 的位址（192.168.77.10），就等於 **web 回 client 的路斷了**——後面「去得了、回不來」一節的 web 就是這個狀態。` };
        if (fault === 'ok') return { msg: 'web 現在有預設路由，任何位址都至少符合 `default`。先讓它的預設路由不見。' };
        return { msg: r.local ? '這是 web 自己的位址，走 local 表，一定有路。' : `\`${dst}\` 在 web 的直連網段 192.168.88.0/24 裡，還是有路。換一個別的網段的位址。` };
      },
      done: '在 web 上看到 `Network is unreachable`，代表它回不了那個網段。從 client 那頭只會看到「沒回應」——所以回程要到對方機器上查。',
    },
    {
      goal: '找一個組合：路由表**找得到**路（有 ★），封包卻還是送不出去。',
      hint: '路由只決定「交給誰」；交給的那一站，還得用 ARP 問得到 MAC 才送得出去。試試閘道寫錯，或同網段一個沒有機器的位址（例如 192.168.77.99）。',
      check() {
        const dst = dstIn.value.trim();
        if (!isIp(dst)) return { msg: '先在「目的地」填一個 IPv4 位址。' };
        const r = evaluate(tables, host, fault, dst);
        if (r.error === 'arp') {
          return { key: 'ok', msg: r.win.via
            ? `★ \`${r.win.text}\` 勝出，下一站是閘道 \`${r.win.via}\`——但實驗室裡沒有這台機器，ARP 問不到，鄰居表會記成 \`FAILED\`。`
            : `★ 直連路由勝出，要直接問 \`${dst}\` 的 MAC——但這個網段裡沒有這台機器，ARP 問不到。` };
        }
        if (r.error === 'unreach') return { msg: '這個組合是「沒有任何路由符合」（`Network is unreachable`）。要找的是「有路由，但下一站不存在」。' };
        if (r.local) return { msg: '這是自己的位址，走 local 表，不必上網路。' };
        return { msg: `這個組合送得出去：下一站 \`${r.nextHop}\` 是 ${KNOWN[r.nextHop]}，ARP 問得到。` };
      },
      done: '`ip route get` 正常，只代表核心挑得到路；下一站在不在，要看 `ip neigh`。兩個都要查。',
    },
    {
      goal: '在 **client** 上，找一個讓兩行路由**同時符合**的目的地。哪一行會勝出？',
      hint: '`default` 什麼都符合；另一行是 192.168.77.0/24。挑一個在這個網段裡的位址（但不要挑 client 自己）。',
      check() {
        if (host !== 'client') return { msg: '這一題在 client 上做：先按上面的「client」。' };
        const dst = dstIn.value.trim();
        if (!isIp(dst)) return { msg: '先在「目的地」填一個 IPv4 位址。' };
        const r = evaluate(tables, 'client', fault, dst);
        if (r.local) return { msg: '192.168.77.10 是 client 自己的位址：核心先查 local 表，直接交給 lo，主表的兩行都用不上。換一個同網段的其他位址。' };
        if (r.matches >= 2) return { key: 'ok', msg: `兩行都符合，**/24 勝出**（前綴越長越具體），所以直接從 eth0 送給 \`${dst}\`。路由表的順序不影響結果。` };
        if (r.routes.length < 2) return { msg: '現在的路由表不到兩行。先把狀態切回「正常」。' };
        return { msg: `\`${dst}\` 只符合 ${r.matches} 行。` };
      },
      done: '最長前綴比對：所有符合的路由裡，前綴最長的勝出。`default`（/0）永遠是最後的退路。',
    },
    {
      goal: '在 **router** 上，找一個會用到 router 自己**預設路由**的目的地。',
      hint: 'router 有兩個直連網段：192.168.77.0/24、192.168.88.0/24。兩個網段以外的位址呢？',
      check() {
        if (host !== 'router') return { msg: '這一題在 router 上做：先按上面的「router」。' };
        const dst = dstIn.value.trim();
        if (!isIp(dst)) return { msg: '先在「目的地」填一個 IPv4 位址。' };
        const r = evaluate(tables, 'router', fault, dst);
        if (r.win && r.win.dst === 'default') return { key: 'ok', msg: `去 \`${dst}\` 只有 \`default\` 符合，交給 Docker 主機 192.168.88.1。` };
        if (r.local) return { msg: '這是 router 自己的位址，走 local 表。' };
        return { msg: `去 \`${dst}\` 有更長的直連路由（\`${r.win?.dst}\`）勝出，用不到預設路由。` };
      },
      done: 'client 和 web 之間的流量，router 只用兩條直連路由，用不到它的 `default`。後面的「回程路由實驗台」可以驗證：只拿掉 router 的 default，client 照樣連得到 web。',
    },
  ];
  const chState = ctx.persist('challenges', {
    default: { cur: 0, found: {} },
    validate: (v) => v && Number.isInteger(v.cur) && v.found && typeof v.found === 'object',
    version: 1,
  });
  const isDone = (i) => {
    const f = chState.get().found[i] || [];
    return CH[i].need ? CH[i].need.every((k) => f.includes(k)) : f.length > 0;
  };
  const chDots = h('div', { class: 'rl-ch__dots', role: 'group', 'aria-label': '選擇挑戰' });
  const chGoal = h('p', { class: 'rl-ch__goal' });
  const chFound = h('p', { class: 'rl-ch__found' });
  const chHint = h('p', { class: 'rl-ch__hint', hidden: true });
  const chMsg = note({ tone: 'info', text: '' });
  const bCheck = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary' }, '檢查目前的設定');
  const bHint = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-expanded': 'false' }, '提示');
  const bNextCh = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '下一題');
  const chCount = h('span', { class: 'rl-ch__found', 'aria-live': 'polite' });
  const chBox = h('section', { class: 'rl-ch', 'aria-label': '任務挑戰' },
    h('div', { class: 'rl-ch__top' }, h('p', { class: 'rl-ch__h' }, '任務挑戰：把模擬器調到符合條件，再按「檢查」'), chCount),
    chDots, chGoal, chFound, h('div', { class: 'rl-ch__btns' }, bCheck, bHint, bNextCh), chHint, chMsg);

  function renderCh() {
    const st = chState.get();
    const i = Math.min(Math.max(0, st.cur), CH.length - 1);
    chDots.replaceChildren(...CH.map((c, k) => {
      const f = st.found[k] || [];
      const done = isDone(k);
      const b = h('button', {
        type: 'button', class: done ? 'is-done' : f.length ? 'is-half' : '',
        'aria-current': k === i ? 'step' : null, 'aria-label': `挑戰 ${k + 1}${done ? '（完成）' : ''}`,
      }, done ? '✓' : String(k + 1));
      b.addEventListener('click', () => { chState.set({ ...chState.get(), cur: k }); chMsg.say(''); hideHint(); renderCh(); }, { signal: ctx.signal });
      return b;
    }));
    chGoal.innerHTML = `<strong>挑戰 ${i + 1}／${CH.length}</strong>　${inlineMd(CH[i].goal)}`;
    const f = st.found[i] || [];
    if (CH[i].need) {
      const names = { gw: '閘道寫成 .253', nodef: '預設路由不見' };
      chFound.textContent = `已找到 ${f.length}／${CH[i].need.length}${f.length ? `：${f.map((k) => names[k]).join('、')}` : ''}`;
      chFound.hidden = false;
    } else chFound.hidden = true;
    chHint.innerHTML = inlineMd(CH[i].hint);
    bNextCh.hidden = i >= CH.length - 1;
    const n = CH.filter((_, k) => isDone(k)).length;
    chCount.textContent = `完成 ${n}／${CH.length}`;
  }
  function hideHint() { chHint.hidden = true; bHint.setAttribute('aria-expanded', 'false'); }
  bHint.addEventListener('click', () => {
    chHint.hidden = !chHint.hidden;
    bHint.setAttribute('aria-expanded', String(!chHint.hidden));
  }, { signal: ctx.signal });
  bNextCh.addEventListener('click', () => {
    chState.set({ ...chState.get(), cur: Math.min(CH.length - 1, chState.get().cur + 1) });
    chMsg.say(''); hideHint(); renderCh();
  }, { signal: ctx.signal });
  bCheck.addEventListener('click', () => {
    const st = chState.get();
    const i = st.cur;
    const res = CH[i].check();
    if (!res.key) { chMsg.say(inlineMd(res.msg), 'warn'); return; }
    const f = new Set(st.found[i] || []);
    const isNew = !f.has(res.key);
    f.add(res.key);
    chState.set({ ...st, found: { ...st.found, [i]: [...f] } });
    renderCh();
    let text = `<strong>${isNew ? '答對' : '這個找過了'}。</strong>${inlineMd(res.msg)}`;
    if (isDone(i)) text += `<br>${inlineMd(CH[i].done)}`;
    else if (CH[i].need) text += '<br>還有另一個狀態也符合，找得到嗎？';
    chMsg.say(text, isDone(i) ? 'ok' : 'info');
  }, { signal: ctx.signal });
  chMsg.say('');

  // ---------- 模擬器 ----------
  const hostRow = h('div', { class: 'rl-row', role: 'group', 'aria-label': '在哪台機器上查' }, h('span', { class: 'rl-lbl' }, '機器'));
  const hostBtns = Object.keys(HOSTS).map((k) => {
    const b = h('button', { type: 'button', class: 'rl-chip' }, k);
    b.addEventListener('click', () => { host = k; fault = 'ok'; if (dstIn.value === QUICK[0] && k === 'web') dstIn.value = '192.168.77.10'; render(); }, { signal: ctx.signal });
    hostRow.append(b);
    return [k, b];
  });
  const faultRow = h('div', { class: 'rl-row', role: 'group', 'aria-label': '狀態' });
  const dstIn = h('input', { class: 'rl-ip', type: 'text', inputmode: 'decimal', value: saved.dst, 'aria-label': '目的地 IP', spellcheck: 'false' });
  const quick = QUICK.map((ip) => {
    const b = h('button', { type: 'button', class: 'rl-quick' }, ip);
    b.addEventListener('click', () => { dstIn.value = ip; render(); }, { signal: ctx.signal });
    return b;
  });
  const dstRow = h('div', { class: 'rl-row' }, h('span', { class: 'rl-lbl' }, '目的地'), dstIn, ...quick);
  const table = h('ol', { class: 'rl-table', 'aria-label': '路由表' });
  const out = h('div', { class: 'rl-out' });
  const explain = h('p', { class: 'rl-explain', 'aria-live': 'polite' });
  el.append(h('div', { class: 'rl' }, chBox, hostRow, faultRow, dstRow,
    h('p', { class: 'rl-lbl', style: 'margin:0' }, '路由表（由上往下比對，前綴最長的勝出）'), table, explain, out));
  dstIn.addEventListener('input', render, { signal: ctx.signal });

  function render() {
    hostBtns.forEach(([k, b]) => b.setAttribute('aria-pressed', String(k === host)));
    faultRow.replaceChildren(h('span', { class: 'rl-lbl' }, '狀態'), ...HOSTS[host].faults.map(([f, label]) => {
      const b = h('button', { type: 'button', class: `rl-chip${f === 'ok' ? '' : ' is-fault'}`, 'aria-pressed': String(f === fault) }, label);
      b.addEventListener('click', () => { fault = f; render(); }, { signal: ctx.signal });
      return b;
    }));
    const dst = dstIn.value.trim();
    const ok = isIp(dst);
    dstIn.setAttribute('aria-invalid', String(!ok));
    ctx.state.set('v', { host, fault, dst });
    if (!ok) {
      const routes = tableFor(tables, host, fault);
      table.replaceChildren(...routes.map((r) => h('li', { class: 'rl-route' }, h('span', { class: 'rl-mark' }, ''), h('span', { class: 'rl-line' }, r.text))));
      explain.className = 'rl-explain is-bad';
      explain.textContent = '請輸入 IPv4 位址，例如 192.168.88.20。';
      out.replaceChildren();
      return;
    }
    const res = evaluate(tables, host, fault, dst);
    const { rows, win, routes } = res;
    const items = [];
    if (res.local) {
      items.push(h('li', { class: 'rl-route is-match is-win' },
        h('span', { class: 'rl-mark', 'aria-hidden': 'true' }, '★'),
        h('span', { class: 'rl-line' }, `local ${dst} dev lo（local 表）`),
        h('span', {}, h('span', { class: 'rl-why' }, `${dst} 是 ${host} 自己的位址：核心先查 local 表，下面的主表不必比對`))));
    }
    if (!rows.length) {
      items.push(h('li', {}, h('p', { class: 'rl-empty' }, '（路由表是空的：eth0 關掉時，核心把經過它的路由全部移除了）')));
    } else {
      const db = bits(ipToInt(dst));
      items.push(...rows.map(({ r, match }) => {
        const nb = bits(r.net);
        let bitHtml = '';
        if (r.len === 0) bitHtml = '前綴長度 0：不必比對任何位元，什麼位址都符合';
        else {
          const head = db.slice(0, r.len);
          const diff = [...head].map((c, i) => (c === nb[i] ? c : `<span class="rl-x">${c}</span>`)).join('');
          bitHtml = `目的地前 ${r.len} 位元 <b>${diff}</b>${db.slice(r.len)}`;
        }
        const why = match ? (r === win ? `符合，前綴 /${r.len}——最長，勝出` : res.local ? `符合，但自己的位址走 local 表` : `符合，但前綴 /${r.len} 比較短`) : `不符合：前 ${r.len} 位元和 ${r.dst} 不同`;
        return h('li', { class: `rl-route ${match ? 'is-match' : 'is-miss'}${r === win ? ' is-win' : ''}` },
          h('span', { class: 'rl-mark', 'aria-hidden': 'true' }, r === win ? '★' : match ? '○' : '×'),
          h('span', { class: 'rl-line' }, r.text),
          h('span', {}, h('span', { class: 'rl-why' }, why), h('div', { class: 'rl-bits', html: bitHtml })));
      }));
    }
    table.replaceChildren(...items);

    // 模擬 `ip route get` 的結果與下一步
    let sim; let text; let bad = false;
    if (res.local) {
      sim = `local ${dst} dev lo src ${dst}`;
      text = `這是 ${host} 自己的位址：封包交給 lo（迴環介面），不會送上網路——就算 eth0 關掉也一樣。`;
    } else if (!win) {
      sim = 'RTNETLINK answers: Network is unreachable';
      text = '沒有任何路由符合，核心連封包都不送，直接回錯誤。程式看到的是「Network is unreachable」，curl 會在 0 ms 失敗。';
      bad = true;
    } else {
      const src = win.src || routes.find((r) => r.dev === win.dev && r.src)?.src || '?';
      sim = `${dst} ${win.via ? `via ${win.via} ` : ''}dev ${win.dev} src ${src}`;
      if (win.via) {
        text = `${dst} 不在直連網段，交給閘道 \`${win.via}\`。實際送出前，${host} 要先用 ARP 問「${win.via} 的 MAC 是多少」，封包的目的 MAC 填閘道的，目的 IP 仍是 ${dst}。`;
        if (!res.known) { text += ` **但 ${win.via} 在實驗室裡沒有任何機器**：ARP 問不到，鄰居表會出現 \`FAILED\`，封包一個也送不出去。`; bad = true; }
      } else {
        text = `${dst} 就在 \`${win.dst}\` 這個直連網段，直接從 ${win.dev} 送出：用 ARP 問 ${dst} 自己的 MAC。`;
        if (!res.known) { text += ` 不過 ${dst} 在實驗室裡沒有機器，ARP 會問不到。`; bad = true; }
      }
    }
    explain.className = `rl-explain${bad ? ' is-bad' : ''}`;
    explain.innerHTML = inlineMd(text);

    const simPre = h('pre', { class: 'rl-term' });
    simPre.innerHTML = `<span class="rl-p">${host}$</span> ip route get ${escapeHtml(dst)}\n${escapeHtml(sim)}`;
    const cards = [h('div', { class: 'rl-card' }, h('h4', {}, '模擬結果'), simPre)];
    const real = REAL[`${host}|${fault}|${dst}`];
    if (real) {
      const st = routeGet.steps[real - 1];
      const pre = h('pre', { class: 'rl-term' });
      pre.innerHTML = `<span class="rl-p">${host}$</span> ${escapeHtml(st.cmd)}\n${escapeHtml(st.output.trimEnd())}\n<span class="rl-m"># 結束碼 ${st.exit_code}</span>`;
      cards.push(h('div', { class: 'rl-card' }, h('h4', {}, '真機對照（實跑紀錄）'), pre));
    } else {
      cards.push(h('div', { class: 'rl-card' }, h('h4', {}, '真機對照'), h('p', { class: 'rl-empty' }, '這個組合沒有錄製真機輸出；「模擬結果」是依路由表推算的。上面那排位址在每個狀態下都有錄。')));
    }
    out.replaceChildren(...cards);
  }

  renderCh();
  render();
}

export { evaluate, parseRoute, tableFor, HOSTS, KNOWN };
