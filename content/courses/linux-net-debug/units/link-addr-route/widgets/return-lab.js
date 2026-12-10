// 回程路由實驗台：拿掉 client／router／web 的路由，先猜 client ping web 會看到什麼、封包在哪一台被擋下，
// 再逐站看去程與回程，對照真機輸出。32 種組合全部在實驗室實跑過（runs/return-lab.json，每種組合：拿掉路由 → ping → 證據）。
// 模型（與 32 筆真機結果一致）：rp_filter=2（寬鬆）——收到封包時，只要「有任何一條路」回得了來源就收下；
// 連 ARP 請求也做同樣的檢查，所以 router 沒有回 lan 的路時，連 client 的 ARP 都不回。
const CSS = `
.rx { display: grid; gap: .8rem; }
.rx button:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.rx-h { margin: 0; font-size: .85rem; font-weight: 700; color: var(--ac-fg-muted); }
.rx-try { display: flex; flex-wrap: wrap; gap: .35rem; }
.rx-try button { min-height: 36px; padding: .25rem .6rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: transparent; color: var(--ac-fg); font: inherit; font-size: .8rem; cursor: pointer; }
.rx-hosts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .5rem; }
.rx-host { display: grid; gap: .3rem; align-content: start; min-width: 0; padding: .55rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.rx-host__n { margin: 0; font-weight: 700; font-size: .9rem; }
.rx-host__n small { font-weight: 400; font-family: var(--ac-font-mono); font-size: .76rem; color: var(--ac-fg-muted); margin-left: .3rem; }
.rx-rt { display: grid; gap: .1rem; width: 100%; min-height: 40px; padding: .3rem .45rem; text-align: left; font: inherit;
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); cursor: pointer; }
.rx-rt__r { font-family: var(--ac-font-mono); font-size: .76rem; overflow-wrap: anywhere; }
.rx-rt__s { font-size: .72rem; color: var(--ac-fg-muted); }
.rx-rt[aria-pressed="true"] { border-style: dashed; border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.rx-rt[aria-pressed="true"] .rx-rt__r { text-decoration: line-through; color: var(--ac-fg-muted); }
.rx-rt[aria-pressed="true"] .rx-rt__s { color: var(--ac-danger); font-weight: 700; }
.rx-rt.is-lock { cursor: default; border-style: dotted; }
.rx-q { display: grid; gap: .35rem; }
.rx-q p { margin: 0; font-size: .92rem; line-height: 1.7; }
.rx-q code, .rx-hop code, .rx-sum code, .rx-found code { font-family: var(--ac-font-mono); font-size: .86em; }
.rx-btns { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
.rx-btns .ac-btn { min-height: 36px; }
.rx-need { font-size: .8rem; color: var(--ac-fg-muted); }
.rx-res { display: grid; gap: .6rem; padding: .7rem .8rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); }
.rx-verdict { margin: 0; padding: 0; list-style: none; display: grid; gap: .25rem; font-size: .9rem; line-height: 1.65; }
.rx-verdict .is-hit { color: var(--ac-ok); font-weight: 700; }
.rx-verdict .is-miss { color: var(--ac-danger); font-weight: 700; }
.rx-path { display: grid; grid-template-columns: 4.2em minmax(0, 1fr) 2.6em minmax(0, 1fr) 2.6em minmax(0, 1fr); gap: .35rem .2rem; align-items: center; }
.rx-dir { font-size: .78rem; font-weight: 700; color: var(--ac-fg-muted); }
.rx-st { min-height: 40px; display: grid; place-items: center; padding: .2rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); font-size: .82rem; font-weight: 700; text-align: center; }
.rx-st.is-idle { color: var(--ac-fg-subtle); border-style: dashed; }
.rx-st.is-pass { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.rx-st.is-fail { border-color: var(--ac-danger); background: var(--ac-danger-soft); color: var(--ac-fg); }
.rx-st.is-cur { box-shadow: 0 0 0 2px var(--ac-accent); }
.rx-ar { display: grid; justify-items: center; font-size: .95rem; color: var(--ac-fg-subtle); line-height: 1.1; }
.rx-ar small { font-size: .66rem; color: var(--ac-warn); font-weight: 700; white-space: nowrap; }
.rx-ar.is-on { color: var(--ac-accent); }
.rx-hops { margin: 0; padding: 0; list-style: none; display: grid; gap: .3rem; }
.rx-hop { display: grid; grid-template-columns: 1.6rem minmax(0, 1fr); gap: .4rem; padding: .4rem .55rem; border-radius: var(--ac-radius-sm);
  border: 1px solid var(--ac-border); background: var(--ac-bg); font-size: .88rem; line-height: 1.7; }
.rx-hop.is-cur { border-color: var(--ac-accent); }
.rx-hop.is-fail { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.rx-hop__i { font-weight: 700; text-align: center; }
.rx-hop.is-ok .rx-hop__i { color: var(--ac-ok); }
.rx-hop.is-detour .rx-hop__i { color: var(--ac-warn); }
.rx-hop.is-fail .rx-hop__i { color: var(--ac-danger); }
.rx-hop__w { font-size: .74rem; font-weight: 700; color: var(--ac-fg-muted); margin-right: .35rem; }
.rx-sum { margin: 0; padding: .55rem .75rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft);
  border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; font-size: .92rem; line-height: 1.75; }
.rx .ac-wterm-wrap { margin: 0; }
.rx-found { display: grid; gap: .35rem; }
.rx-found ul { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: .3rem; }
.rx-found li { padding: .3rem .5rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); font-size: .8rem; color: var(--ac-fg-subtle); line-height: 1.55; }
.rx-found li.is-on { border-style: solid; border-color: var(--ac-ok); background: var(--ac-ok-soft); color: var(--ac-fg); }
@container (max-width: 620px) {
  .rx-hosts { grid-template-columns: minmax(0, 1fr); }
  .rx-path { grid-template-columns: 3.2em minmax(0, 1fr) 2em minmax(0, 1fr) 2em minmax(0, 1fr); }
  .rx-ar small { font-size: .62rem; white-space: normal; text-align: center; }
}
`;

const HOSTS = [
  { id: 'client', ip: '192.168.77.10', routes: [
    { key: 'cdef', text: 'default via 192.168.77.254 dev eth0' },
    { key: null, text: '192.168.77.0/24 dev eth0 … src 192.168.77.10' }] },
  { id: 'router', ip: '.77.254／.88.254', routes: [
    { key: 'rdef', text: 'default via 192.168.88.1 dev eth1' },
    { key: 'rlan', text: '192.168.77.0/24 dev eth0 … src 192.168.77.254' },
    { key: 'rdmz', text: '192.168.88.0/24 dev eth1 … src 192.168.88.254' }] },
  { id: 'web', ip: '192.168.88.20', routes: [
    { key: 'wdef', text: 'default via 192.168.88.254 dev eth0' },
    { key: null, text: '192.168.88.0/24 dev eth0 … src 192.168.88.20' }] },
];
const KEY_OF = { 'client default': 'cdef', 'router 192.168.77.0/24': 'rlan', 'router 192.168.88.0/24': 'rdmz', 'router default': 'rdef', 'web default': 'wdef' };
const ORDER = ['cdef', 'rlan', 'rdmz', 'rdef', 'wdef'];
const comboKey = (set) => ORDER.filter((k) => set.has(k)).join(',') || '-';

const TRY = [
  ['只拿掉 web 的 default', ['wdef']],
  ['只拿掉 client 的 default', ['cdef']],
  ['只拿掉 router 往 dmz 的直連', ['rdmz']],
  ['router 往 dmz 的直連＋default', ['rdmz', 'rdef']],
  ['router 往 lan 的直連＋default', ['rlan', 'rdef']],
  ['全部加回', []],
];

const SYMPTOMS = [
  ['ok', '有回應（通了）'],
  ['local', '立刻 `connect: Network is unreachable`'],
  ['icmp', '`From 192.168.77.254 … Destination Net Unreachable`'],
  ['silent', '沒有任何回應，也沒有錯誤訊息'],
];
const STOPS = [['client', 'client'], ['router', 'router'], ['web', 'web'], ['none', '沒有被擋下']];

const FINDS = [
  ['plain', '通，`ttl=63`（正常）'],
  ['local', '自己沒路：立刻 `Network is unreachable`'],
  ['icmp', '中途站沒路：router 寄回 `Destination Net Unreachable`'],
  ['rp', '對方回不來：web 收下前就丟掉，沒有任何回應'],
  ['arp', '閘道回不來：router 連 ARP 都不回'],
  ['detour', '拿掉了還是通：改走 default 繞經 Docker 主機'],
];

/** 依拿掉的路由推算 client ping web 的經過。回傳 {hops, symptom, stop, find, ttl} */
export function simulate(removed) {
  const has = (k) => !removed.has(k);
  const hops = [];
  const end = (symptom, stop, find, ttl = null) => ({ hops, symptom, stop, find, ttl });
  // 去程 ①：client 查路由
  if (!has('cdef')) {
    hops.push({ at: 'go-client', ok: false, who: 'client', md: '查路由：去 192.168.88.20，**沒有任何路由符合**（只剩 192.168.77.0/24）。核心直接回 `Network is unreachable`，一個封包都沒送出去。' });
    return end('local', 'client', 'local');
  }
  hops.push({ at: 'go-client', ok: true, who: 'client', md: '查路由：去 192.168.88.20 → ★ `default via 192.168.77.254`，交給 router。' });
  // 去程 ②：ARP 問 router 的 MAC；router 先檢查自己回不回得了 client
  const rBack = has('rlan') ? '`192.168.77.0/24`' : has('rdef') ? '`default`（寬鬆模式只要有路就行）' : null;
  if (!rBack) {
    hops.push({ at: 'go-router', ok: false, who: 'router', arrow: 'go-1', md: 'client 用 ARP 問 192.168.77.254 的 MAC，**router 不回答**：它找不到回 192.168.77.10 的路（直連和 default 都沒了），反向路徑檢查不通過——連 ARP 都不回。client 的鄰居表停在 `INCOMPLETE`，接著變成 `FAILED`。' });
    return end('silent', 'router', 'arp');
  }
  hops.push({ at: 'go-router', ok: true, who: 'router', arrow: 'go-1', md: `client 用 ARP 問 192.168.77.254 的 MAC，router 回答（它回得了 192.168.77.10：${rBack}）。封包送到 router。` });
  // 去程 ③：router 查路由
  let fwdDetour = false;
  if (has('rdmz')) hops.push({ at: 'go-router', ok: true, who: 'router', md: '查路由：去 192.168.88.20 → ★ `192.168.88.0/24 dev eth1`，直接送給 web。' });
  else if (has('rdef')) {
    fwdDetour = true;
    hops.push({ at: 'go-router', ok: true, detour: true, who: 'router', md: '查路由：去 192.168.88.20 → 只剩 ★ `default via 192.168.88.1`，交給 **Docker 主機**。主機有 dmz 網段的直連路由，再把封包轉給 web——多繞了一站。' });
  } else {
    hops.push({ at: 'go-router', ok: false, who: 'router', md: '查路由：去 192.168.88.20，**沒有任何路由符合**。router 寄一個 ICMP `Destination Net Unreachable` 回給 client——所以 client 看得到錯誤，而且寄件人是 router。' });
    return end('icmp', 'router', 'icmp');
  }
  // 去程 ④：web 收到，反向路徑檢查
  if (!has('wdef')) {
    hops.push({ at: 'go-web', ok: false, who: 'web', arrow: 'go-2', md: '收到 ping。反向路徑檢查：回 192.168.77.10 **沒有路**（只剩 192.168.88.0/24）。核心判定來源可疑，直接丟掉（`TcpExtIPReversePathFilter` 加 1），不回應。' });
    return end('silent', 'web', 'rp');
  }
  hops.push({ at: 'go-web', ok: true, who: 'web', arrow: 'go-2', md: '收到 ping。反向路徑檢查：回 192.168.77.10 → `default via 192.168.88.254`，有路，收下。' });
  // 回程
  hops.push({ at: 'back-web', ok: true, who: 'web', md: '回 echo reply：查路由 → ★ `default via 192.168.88.254`，交給 router。' });
  let backDetour = false;
  if (has('rlan')) hops.push({ at: 'back-router', ok: true, who: 'router', arrow: 'back-2', md: '查路由：回 192.168.77.10 → ★ `192.168.77.0/24 dev eth0`，直接送給 client。' });
  else {
    backDetour = true;
    hops.push({ at: 'back-router', ok: true, detour: true, who: 'router', arrow: 'back-2', md: '查路由：回 192.168.77.10 → 只剩 ★ `default via 192.168.88.1`，交給 Docker 主機，主機再轉回 lan 給 client——多經過一台路由器。' });
  }
  const ttl = backDetour ? 62 : 63;
  hops.push({ at: 'back-client', ok: true, who: 'client', arrow: 'back-1', md: `收到回應，\`ttl=${ttl}\`${backDetour ? '：比正常的 63 少 1，回程多經過了一台路由器' : fwdDetour ? '：和正常一樣——去程繞路從 ttl 看不出來（ttl 是 web 送出回應時才開始算的）' : '：web 送出時是 64，經過 router 減 1'}。` });
  return end('ok', 'none', fwdDetour || backDetour ? 'detour' : 'plain', ttl);
}

// 把 return-lab.json 拆成組合：連續的 `ip route del` → ping → 證據
function parseCombos(rec) {
  const map = new Map();
  let cur = null;
  const flush = () => { if (cur && cur.ping) map.set(comboKey(cur.removed), cur); };
  rec.steps.forEach((s, i) => {
    const del = /^docker exec (\w+) ip route del (\S+)$/.exec(s.cmd);
    if (del) {
      if (!cur || cur.ping) { flush(); cur = { removed: new Set(), ping: null, ev: {} }; }
      cur.removed.add(KEY_OF[`${del[1]} ${del[2]}`]);
      return;
    }
    if (/^docker exec client ping /.test(s.cmd)) {
      if (!cur || cur.ping) { flush(); cur = { removed: new Set(), ping: null, ev: {} }; }
      cur.ping = s;
      return;
    }
    if (!cur) return;
    if (/^docker exec client ip neigh/.test(s.cmd)) cur.ev.neigh = s;
    else if (/^docker exec router nstat/.test(s.cmd)) cur.ev.router = s;
    else if (/^docker exec web nstat/.test(s.cmd)) cur.ev.web = s;
    void i;
  });
  flush();
  return map;
}

export async function mount(el, ctx) {
  const { h, inlineMd, choiceGroup, term, stepBlocks } = ctx.lib;
  const rec = await ctx.runs('return-lab');
  const combos = parseCombos(rec);
  if (combos.size < 32) throw new Error(`return-lab.json 只解析出 ${combos.size} 種組合`);
  ctx.css(CSS);

  const st = ctx.persist('lab', {
    default: { removed: [], found: [], tried: [] },
    validate: (v) => v && Array.isArray(v.removed) && Array.isArray(v.found) && Array.isArray(v.tried),
    version: 1,
  });
  let removed = new Set(st.get().removed.filter((k) => ORDER.includes(k)));
  let guess = { symptom: null, stop: null };
  let revealed = false;
  let player = null;

  const tryRow = h('div', { class: 'rx-try', role: 'group', 'aria-label': '建議的實驗' });
  TRY.forEach(([label, keys]) => {
    const b = h('button', { type: 'button' }, label);
    b.addEventListener('click', () => setRemoved(new Set(keys)), { signal: ctx.signal });
    tryRow.append(b);
  });
  const hostsEl = h('div', { class: 'rx-hosts' });
  const qBox = h('div', { class: 'rx-q' });
  const resBox = h('div', { hidden: true });
  const foundBox = h('div', { class: 'rx-found' });
  el.append(h('div', { class: 'rx' },
    h('p', { class: 'rx-h' }, '試試這些（或直接點路由，拿掉／加回）'), tryRow, hostsEl, qBox, resBox, foundBox));

  function setRemoved(next) {
    removed = next;
    st.set({ ...st.get(), removed: [...removed] });
    guess = { symptom: null, stop: null };
    revealed = false;
    player?.pause();
    render();
  }

  function renderHosts() {
    hostsEl.replaceChildren(...HOSTS.map((host) => h('div', { class: 'rx-host' },
      h('p', { class: 'rx-host__n' }, host.id, h('small', {}, host.ip)),
      ...host.routes.map((r) => {
        if (!r.key) {
          return h('div', { class: 'rx-rt is-lock' }, h('span', { class: 'rx-rt__r' }, r.text), h('span', { class: 'rx-rt__s' }, '直連網段（跟著位址，這裡不拿掉）'));
        }
        const off = removed.has(r.key);
        const b = h('button', { type: 'button', class: 'rx-rt', 'aria-pressed': String(off), 'aria-label': `${host.id} 的 ${r.text}：${off ? '已拿掉，按一下加回' : '按一下拿掉'}` },
          h('span', { class: 'rx-rt__r' }, r.text), h('span', { class: 'rx-rt__s' }, off ? '已拿掉（按一下加回）' : '按一下拿掉'));
        b.addEventListener('click', () => {
          const next = new Set(removed);
          if (off) next.delete(r.key); else next.add(r.key);
          setRemoved(next);
          hostsEl.querySelector(`[data-k="${r.key}"]`)?.focus();
        }, { signal: ctx.signal });
        b.dataset.k = r.key;
        return b;
      }))));
  }

  function renderQ() {
    const removedText = removed.size ? ORDER.filter((k) => removed.has(k)).map((k) => {
      const host = HOSTS.find((x) => x.routes.some((r) => r.key === k));
      const r = host.routes.find((x) => x.key === k);
      return `${host.id} 的 \`${r.text.split(' dev ')[0]}\``;
    }).join('、') : '（沒有拿掉任何路由）';
    const g1 = choiceGroup(SYMPTOMS.map(([id, label]) => ({ id, label: h('span', { html: inlineMd(label) }), disabled: revealed })), {
      label: 'client 會看到什麼', value: guess.symptom, onChange: (v) => { guess.symptom = v; sync(); },
    });
    const g2 = choiceGroup(STOPS.map(([id, label]) => ({ id, label, disabled: revealed })), {
      label: '封包在哪一台被擋下', value: guess.stop, onChange: (v) => { guess.stop = v; sync(); },
    });
    const bRun = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary' }, '在 client 上 ping（揭曉）');
    const bSkip = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '不猜，直接看');
    const need = h('span', { class: 'rx-need' });
    const sync = () => {
      const left = (guess.symptom ? 0 : 1) + (guess.stop ? 0 : 1);
      bRun.disabled = left > 0;
      need.textContent = left ? `還有 ${left} 題沒猜` : '';
    };
    bRun.addEventListener('click', reveal, { signal: ctx.signal });
    bSkip.addEventListener('click', reveal, { signal: ctx.signal });
    qBox.replaceChildren(...[
      h('p', { html: `現在拿掉的：${inlineMd(removedText)}` }),
      h('p', { html: `<strong>1.</strong> client 執行 <code>ping -c 3 -W 1 192.168.88.20</code>，會看到什麼？` }), g1.el,
      h('p', { html: '<strong>2.</strong> 封包在哪一台被擋下？' }), g2.el,
      revealed ? null : h('div', { class: 'rx-btns' }, bRun, bSkip, need)].filter(Boolean));
    sync();
  }

  function reveal() {
    revealed = true;
    const sim = simulate(removed);
    const s = st.get();
    const key = comboKey(removed);
    st.set({ ...s, found: [...new Set([...s.found, sim.find])], tried: [...new Set([...s.tried, key])] });
    renderQ();
    renderRes(sim);
    renderFound();
    if (!ctx.reducedMotion) player.play();
    resBox.scrollIntoView?.({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  function renderRes(sim) {
    const combo = combos.get(comboKey(removed));
    const symLabel = (id) => SYMPTOMS.find(([x]) => x === id)?.[1] ?? '';
    const stopLabel = (id) => STOPS.find(([x]) => x === id)?.[1] ?? '';
    const line = (q, mine, right, label) => h('li', { html: mine == null
      ? `${q}：${inlineMd(label(right))}（沒有作答）`
      : mine === right
        ? `<span class="is-hit">✓ 猜對</span>　${q}：${inlineMd(label(right))}`
        : `<span class="is-miss">✗</span>　${q}：你猜「${inlineMd(label(mine))}」，實際是「${inlineMd(label(right))}」` });
    const verdict = h('ul', { class: 'rx-verdict' },
      line('client 看到', guess.symptom, sim.symptom, symLabel),
      line('擋下的地方', guess.stop, sim.stop, stopLabel));

    // 路徑圖：去程 client→router→web；回程 client←router←web（同一欄是同一台機器）
    const cell = {};
    const mk = (id, label) => { cell[id] = h('div', { class: 'rx-st is-idle' }, label); return cell[id]; };
    const ar = (id, text) => { cell[id] = h('div', { class: 'rx-ar', 'aria-hidden': 'true' }, text); return cell[id]; };
    const path = h('div', { class: 'rx-path', role: 'img', 'aria-label': '去程與回程的路徑' },
      h('span', { class: 'rx-dir' }, '去程'), mk('go-client', 'client'), ar('go-1', '→'), mk('go-router', 'router'), ar('go-2', '→'), mk('go-web', 'web'),
      h('span', { class: 'rx-dir' }, '回程'), mk('back-client', 'client'), ar('back-1', '←'), mk('back-router', 'router'), ar('back-2', '←'), mk('back-web', 'web'));
    const hopsEl = h('ol', { class: 'rx-hops', 'aria-live': 'polite' });

    const paint = (k) => {
      Object.entries(cell).forEach(([id, c]) => {
        if (c.classList.contains('rx-st')) c.className = 'rx-st is-idle';
        else { c.className = 'rx-ar'; c.querySelector('small')?.remove(); }
      });
      sim.hops.slice(0, k + 1).forEach((hop, j) => {
        const c = cell[hop.at];
        c.classList.remove('is-idle', 'is-pass');
        c.classList.add(hop.ok ? 'is-pass' : 'is-fail');
        if (!hop.ok) c.classList.remove('is-pass');
        if (j === k) c.classList.add('is-cur');
        if (hop.arrow && hop.ok) cell[hop.arrow].classList.add('is-on');
        if (hop.detour) {
          const a = cell[hop.at === 'go-router' ? 'go-2' : 'back-1'];
          a.classList.add('is-on');
          if (!a.querySelector('small')) a.append(h('small', {}, '經 Docker 主機'));
        }
      });
      hopsEl.replaceChildren(...sim.hops.slice(0, k + 1).map((hop, j) => h('li', {
        class: `rx-hop ${hop.ok ? (hop.detour ? 'is-ok is-detour' : 'is-ok') : 'is-fail'}${j === k ? ' is-cur' : ''}`,
      }, h('span', { class: 'rx-hop__i', 'aria-hidden': 'true' }, hop.ok ? (hop.detour ? '↷' : '✓') : '✗'),
      h('span', { html: `<span class="rx-hop__w">${j + 1}．${hop.at.startsWith('go') ? '去程' : '回程'}・${hop.who}</span>${inlineMd(hop.md)}` }))));
    };
    const wrap = h('div', { class: 'rx-res' });
    player = ctx.stepper({
      count: sim.hops.length, interval: 1300, start: ctx.reducedMotion ? sim.hops.length - 1 : 0, keys: wrap,
      render: (k) => paint(k), counter: (k, n) => `第 ${k + 1}／${n} 站`,
    });

    const sumText = {
      local: '**去程斷在自己**：client 沒有路，錯誤立刻出現，而且就在 client 上。',
      icmp: '**去程斷在中途站**：router 找不到下一站，但它回得了 client，所以寄回 ICMP 錯誤。看到「From 某某 … Unreachable」，就到「某某」上查路由。',
      rp: '**回程斷在對方**：web 找不到回 client 的路，收到就丟。從 client 看，和防火牆 DROP 一模一樣——只有到 web 上 `ip route get 192.168.77.10` 或看計數器才分得出來。',
      arp: '**回程斷在閘道**：router 回不了 client，連 ARP 都不回。從 client 看，和「閘道寫錯」一樣是鄰居表 `FAILED`——要到 router 上查它回 lan 的路。',
      detour: '**拿掉了還是通**：router 少了直連路由，就退回 `default`，交給 Docker 主機繞一圈。真實網路裡，這種「漏到預設閘道」的封包可能繞遠路，也可能在上游被丟掉；能不能繞回來取決於上游設備（這次實驗室的主機剛好轉回來了）。',
      plain: '**全部正常**：去程、回程每一站都有路。',
    }[sim.find];

    const blocks = combo ? stepBlocks(combo.ping, { prompt: '$' }) : [];
    if (combo && sim.ttl === 62) blocks.push({ note: '# 注意 ttl=62：比正常的 63 少 1，回程多經過一台路由器' });
    const outs = [h('p', { class: 'rx-h' }, '真機：client 的 ping'), combo ? term(blocks) : h('p', {}, '（找不到這個組合的紀錄）')];
    const ev = sim.find === 'arp' ? combo?.ev.neigh : sim.find === 'rp' ? combo?.ev.web : null;
    if (ev) {
      outs.push(h('p', { class: 'rx-h' }, sim.find === 'arp' ? '證據：client 的鄰居表' : '證據：web 的反向路徑過濾計數器（ping 前已歸零）'));
      outs.push(term(stepBlocks(ev, { prompt: '$' })));
    }
    wrap.append(verdict, h('p', { class: 'rx-h' }, '逐站看（← → 切換）'), path, player.el, hopsEl,
      h('p', { class: 'rx-sum', html: inlineMd(sumText) }), ...outs);
    resBox.replaceChildren(wrap);
    resBox.hidden = false;
  }

  function renderFound() {
    const s = st.get();
    const n = FINDS.filter(([id]) => s.found.includes(id)).length;
    foundBox.replaceChildren(
      h('p', { class: 'rx-h' }, `你看過的結果：${n}／${FINDS.length} 種（試過 ${s.tried.length}／32 種組合）`),
      h('ul', {}, ...FINDS.map(([id, label]) => h('li', { class: s.found.includes(id) ? 'is-on' : '', html: `${s.found.includes(id) ? '✓ ' : ''}${inlineMd(label)}` }))));
  }

  function render() {
    renderHosts();
    renderQ();
    if (!revealed) { resBox.hidden = true; resBox.replaceChildren(); }
    renderFound();
  }

  render();
}

export { parseCombos, comboKey, ORDER };
