// 解析順序模擬器：讀者改 /etc/hosts、resolv.conf（nameserver、search）與名字，按 getent 或 dig，
// 先猜結果，再逐步看 nsswitch → /etc/hosts → search 補全 → DNS 查詢 → 結果，每一步的判斷都寫出來。
// 規則照 glibc 2.39 的 res_search 與實驗室 dnsmasq 的行為（.lab 以外一律 Refused）；
// 設定和實驗室錄過的情況相同時，附上真機輸出（resolve-cases、search、dns-stopped 三份紀錄）。
const CSS = `
.rs { display: grid; gap: .8rem; }
.rs :is(button, input, textarea, select):focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.rs-lbl { margin: 0 0 .3rem; font-size: .8rem; font-weight: 700; color: var(--ac-fg-muted); }
.rs-cfg { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: .7rem; }
.rs.is-narrow .rs-cfg { grid-template-columns: minmax(0, 1fr); }
.rs-file { display: grid; gap: .25rem; padding: .55rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); min-width: 0; }
.rs-file h4 { margin: 0; font-family: var(--ac-font-mono); font-size: .82rem; color: var(--ac-fg-muted); font-weight: 700; }
.rs-fixed { margin: 0; font-family: var(--ac-font-mono); font-size: .8rem; line-height: 1.5; color: var(--ac-fg-subtle); white-space: pre-wrap; }
.rs textarea, .rs input[type="text"], .rs select { width: 100%; box-sizing: border-box; min-height: 38px; padding: .35rem .5rem; border: 1px solid var(--ac-border-strong);
  border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font-family: var(--ac-font-mono); font-size: .85rem; }
.rs textarea { min-height: 3.6em; resize: vertical; line-height: 1.5; }
.rs-row { display: grid; grid-template-columns: 6.5em minmax(0, 1fr); gap: .4rem; align-items: center; font-family: var(--ac-font-mono); font-size: .82rem; }
.rs-warn { margin: 0; font-size: .8rem; color: var(--ac-danger); }
.rs-ask { display: flex; flex-wrap: wrap; align-items: end; gap: .5rem; }
.rs-ask label { display: grid; gap: .25rem; flex: 1 1 12rem; font-size: .8rem; font-weight: 700; color: var(--ac-fg-muted); }
.rs-ask .ac-btn { min-height: 38px; font-family: var(--ac-font-mono); }
.rs-guess { display: grid; gap: .45rem; padding: .65rem .75rem; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); }
.rs-guess p { margin: 0; font-size: .92rem; }
.rs-guess .rs-opts { display: flex; flex-wrap: wrap; gap: .4rem; }
.rs-guess .rs-opts .ac-btn { min-height: 38px; font-family: var(--ac-font-mono); }
.rs-pipe { display: flex; flex-wrap: wrap; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.rs-pipe li { padding: .25rem .55rem; border: 1px solid var(--ac-border); border-radius: 999px; font-size: .78rem; color: var(--ac-fg-subtle); }
.rs-pipe li.is-on { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-accent); font-weight: 700; }
.rs-pipe li.is-done { color: var(--ac-fg-muted); border-color: var(--ac-border-strong); }
.rs-pipe li.is-skip { text-decoration: line-through; opacity: .6; }
.rs-steps { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; counter-reset: rs; }
.rs-steps li { display: grid; grid-template-columns: 1.7em minmax(0, 1fr); gap: .45rem; align-items: start; padding: .45rem .6rem; border-left: 3px solid var(--ac-border-strong);
  background: var(--ac-surface); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; font-size: .88rem; line-height: 1.6; }
.rs-steps li[hidden] { display: none; }
.rs-steps li.t-ok { border-left-color: var(--ac-ok); }
.rs-steps li.t-bad { border-left-color: var(--ac-danger); }
.rs-steps li.t-warn { border-left-color: var(--ac-warn); }
.rs-steps li.is-cur { box-shadow: 0 0 0 2px var(--ac-accent-soft); }
.rs-steps .rs-ic { font-weight: 700; text-align: center; }
.rs-steps li.t-ok .rs-ic { color: var(--ac-ok); }
.rs-steps li.t-bad .rs-ic { color: var(--ac-danger); }
.rs-steps li.t-warn .rs-ic { color: var(--ac-warn); }
.rs-steps code, .rs-foot code { font-family: var(--ac-font-mono); font-size: .9em; overflow-wrap: anywhere; }
.rs-steps small { display: block; color: var(--ac-fg-muted); font-size: .8rem; }
.rs-out { display: grid; gap: .35rem; }
.rs-cap { margin: 0; font-size: .8rem; font-weight: 700; color: var(--ac-fg-muted); }
.rs-foot { margin: 0; font-size: .8rem; color: var(--ac-fg-subtle); line-height: 1.6; }
`;

const ZONE = { 'web.lab': '192.168.88.20', 'shop.lab': '192.168.88.20', 'router.lab': '192.168.77.254', 'client.lab': '192.168.77.10' };
const BASE_HOSTS = '127.0.0.1\tlocalhost\n::1\tlocalhost ip6-localhost ip6-loopback\n192.168.77.10\tclient';
const NS = [
  { id: 'ok', label: '.77.254 正常', ip: '192.168.77.254' },
  { id: 'stopped', label: '.77.254 停了', ip: '192.168.77.254' },
  { id: 'wrong', label: '.77.53 不存在', ip: '192.168.77.53' },
];
const NDOTS = [1, 2];
const PRESETS = [
  { id: 'normal', label: '一切正常', cfg: { hosts: '', ns: 'ok', search: 'lab', name: 'web' } },
  { id: 'stale', label: '/etc/hosts 過時', cfg: { hosts: '192.168.88.99 web.lab', ns: 'ok', search: 'lab', name: 'web.lab' } },
  { id: 'short', label: '/etc/hosts 寫短名字', cfg: { hosts: '192.168.88.99 web', ns: 'ok', search: 'lab', name: 'web.lab' } },
  { id: 'nosearch', label: '沒有 search', cfg: { hosts: '', ns: 'ok', search: '', name: 'web' } },
  { id: 'vpn', label: 'search 多了 example.com', cfg: { hosts: '', ns: 'ok', search: 'example.com lab', name: 'web' } },
  { id: 'wrong', label: 'DNS 伺服器指錯', cfg: { hosts: '', ns: 'wrong', search: 'lab', name: 'web.lab' } },
  { id: 'stopped', label: 'DNS 服務停了', cfg: { hosts: '', ns: 'stopped', search: 'lab', name: 'web.lab' } },
  { id: 'ndots', label: 'options ndots:2', cfg: { hosts: '', ns: 'ok', search: 'lab', name: 'web.lab', ndots: 2 } },
];
// 真機對照：設定 → [紀錄, 第幾步]
const REAL = {};
const addReal = (hosts, ns, search, tool, name, run, step, ndots = 1) => { REAL[[hosts, ns, search, ndots, tool, name].join('|')] = [run, step]; };
[['web.lab', 1, 4], ['wbe.lab', 3, 6], ['web', null, 5]].forEach(([n, g, d]) => {
  if (g) addReal('', 'ok', 'lab', 'getent', n, 'resolve-cases', g);
  addReal('', 'ok', 'lab', 'dig', n, 'resolve-cases', d);
});
addReal('', 'ok', 'lab', 'getent', 'web', 'search', 1);
addReal('', 'ok', 'lab', 'getent', 'web.lab.', 'search', 3);
[['web.lab', 7, 10], ['web', 8, 11], ['wbe.lab', 9, 12]].forEach(([n, g, d]) => {
  addReal('192.168.88.99 web.lab', 'ok', 'lab', 'getent', n, 'resolve-cases', g);
  addReal('192.168.88.99 web.lab', 'ok', 'lab', 'dig', n, 'resolve-cases', d);
});
addReal('192.168.88.99 web', 'ok', 'lab', 'getent', 'web', 'search', 5);
addReal('192.168.88.99 web', 'ok', 'lab', 'getent', 'web.lab', 'search', 5);
addReal('', 'ok', '', 'getent', 'web', 'search', 8);
addReal('', 'ok', 'example.com lab', 'getent', 'web', 'search', 10);
[['web.lab', 13, 16], ['web', 14, 17], ['wbe.lab', 15, 18]].forEach(([n, g, d]) => {
  addReal('', 'wrong', 'lab', 'getent', n, 'resolve-cases', g);
  addReal('', 'wrong', 'lab', 'dig', n, 'resolve-cases', d);
});
[['wbe.lab', 21, 24]].forEach(([n, g, d]) => {
  addReal('', 'stopped', 'lab', 'getent', n, 'resolve-cases', g);
  addReal('', 'stopped', 'lab', 'dig', n, 'resolve-cases', d);
});
addReal('', 'stopped', 'lab', 'getent', 'web.lab', 'dns-stopped', 5);
addReal('', 'stopped', 'lab', 'getent', 'web', 'dns-stopped', 12);
addReal('', 'stopped', 'lab', 'dig', 'web', 'resolve-cases', 23);
addReal('', 'ok', 'lab', 'getent', 'web.lab', 'search', 14, 2);
addReal('', 'stopped', 'lab', 'dig', 'web.lab', 'dns-stopped', 3);

const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
const LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
const validName = (s) => s.length > 0 && s.length <= 80 && s.replace(/\.$/, '').split('.').every((p) => LABEL.test(p));

/** 把 /etc/hosts 的額外行解析成 [{ip, names}]；不合格的行放進 bad */
export function parseHosts(text) {
  const ok = [];
  const bad = [];
  String(text || '').split('\n').forEach((raw) => {
    const line = raw.replace(/#.*/, '').trim();
    if (!line) return;
    const [ip, ...names] = line.split(/\s+/);
    if (!IPV4.test(ip) || !names.length || !names.every((n) => validName(n.toLowerCase()))) { bad.push(raw.trim()); return; }
    ok.push({ ip, names: names.map((n) => n.toLowerCase()) });
  });
  return { ok, bad };
}
const normHosts = (list) => list.map((e) => `${e.ip} ${e.names.join(' ')}`).sort().join(';');
const normSearch = (s) => String(s || '').trim().toLowerCase().split(/\s+/).filter(Boolean).join(' ');

/** DNS 伺服器對一個名字（不含結尾的點）的回應 */
export function server(q, ns) {
  if (ns === 'wrong') return { k: 'timeout' };
  if (ns === 'stopped') return { k: 'icmp' };
  if (ZONE[q]) return { k: 'answer', ip: ZONE[q] };
  if (q === 'lab' || q.endsWith('.lab')) return { k: 'nx' };
  return { k: 'refused' };
}

/**
 * 模擬一次解析。回傳 {rows: [{stage, tone, html, sub?}], out: [輸出行], exit, ip}
 * tool：'getent'（nsswitch：files → dns，套 search）或 'dig'（只問 DNS、不套 search）
 */
export function simulate({ hosts, ns, search, name, tool, ndots = 1 }) {
  const rows = [];
  const nsIp = NS.find((x) => x.id === ns)?.ip || '192.168.77.254';
  const abs = name.endsWith('.');
  const base = name.replace(/\.$/, '').toLowerCase();
  const fixed = [{ ip: '127.0.0.1', names: ['localhost'] }, { ip: '192.168.77.10', names: ['client'] }];
  const domains = normSearch(search).split(' ').filter(Boolean);
  const qtext = (q) => `<code>${q}.</code>`;
  const failMsg = (r) => ({
    nx: ['bad', 'NXDOMAIN：伺服器說「沒有這個名字」'],
    refused: ['warn', 'Refused：伺服器拒絕回答（dnsmasq 只管 `.lab`、沒有上游）'],
    icmp: ['bad', 'ICMP port unreachable：53 埠沒有程式在聽'],
    timeout: ['bad', `沒有任何回應，等到逾時（${nsIp} 不存在，問不到 MAC）`],
  }[r.k]);

  if (tool === 'dig') {
    rows.push({ stage: 'nss', tone: 'warn', html: 'dig **不經過 nsswitch**：/etc/hosts 完全不看。' });
    rows.push({ stage: 'search', tone: 'warn', html: `dig 預設**不套 search**：照原樣問 ${qtext(base)}。` });
    const r = server(base, ns);
    if (r.k === 'answer') {
      rows.push({ stage: 'dns', tone: 'ok', html: `問 ${nsIp}：${qtext(base)} → A <code>${r.ip}</code>` });
      rows.push({ stage: 'result', tone: 'ok', html: `dig +short 印出 <code>${r.ip}</code>，結束碼 0。` });
      return { rows, out: [r.ip], exit: 0, ip: r.ip };
    }
    if (r.k === 'nx' || r.k === 'refused') {
      const [, t] = failMsg(r);
      rows.push({ stage: 'dns', tone: 'bad', html: `問 ${nsIp}：${qtext(base)} → ${t}` });
      rows.push({ stage: 'result', tone: 'warn', html: '伺服器有回答，只是沒有位址：dig +short **什麼都不印，結束碼 0**。要看狀態得拿掉 `+short`。' });
      return { rows, out: [], exit: 0, ip: null };
    }
    const why = r.k === 'icmp' ? 'connection refused' : 'timed out';
    rows.push({ stage: 'dns', tone: 'bad', html: `問 ${nsIp}：${qtext(base)} → ${why}，dig 重試，一共 3 次` });
    const line = `;; communications error to ${nsIp}#53: ${why}`;
    rows.push({ stage: 'result', tone: 'bad', html: `三次都失敗：印出錯誤與 \`no servers could be reached\`，結束碼 9。${r.k === 'timeout' ? '每次等 5 秒，約 15 秒。' : ''}` });
    return { rows, out: [line, line, line, ';; no servers could be reached'], exit: 9, ip: null };
  }

  // getent hosts：nsswitch 的 files
  rows.push({ stage: 'nss', tone: 'info', html: '`/etc/nsswitch.conf` 是 `hosts: files dns`：先查 /etc/hosts，找不到才問 DNS。' });
  const hit = [...hosts, ...fixed].find((e) => e.names.includes(base));
  if (hit) {
    rows.push({ stage: 'files', tone: 'ok', html: `/etc/hosts 有一行 <code>${hit.ip} ${hit.names.join(' ')}</code> 一字不差地寫了 <code>${base}</code> → **直接用，不問 DNS**。` });
    rows.push({ stage: 'result', tone: 'ok', html: `getent 印出 <code>${hit.ip}</code>，結束碼 0。` });
    return { rows, out: [`${hit.ip.padEnd(15)} ${hit.names[0]}`], exit: 0, ip: hit.ip };
  }
  const near = hosts.find((e) => e.names.some((n) => n.split('.')[0] === base.split('.')[0]));
  rows.push({ stage: 'files', tone: 'info', html: `/etc/hosts 沒有一字不差的 <code>${base}</code>，換問 DNS。`,
    sub: near ? `有一行 <code>${near.ip} ${near.names.join(' ')}</code> 很像，但 /etc/hosts 只比對完整名字，**不套 search**。` : '' });

  // 候選名字（search 補全）
  const dots = (base.match(/\./g) || []).length;
  const cands = [];
  if (abs) cands.push({ q: base, as: true });
  else {
    if (dots >= ndots) cands.push({ q: base, as: true });
    domains.forEach((d) => cands.push({ q: `${base}.${d}`, as: false }));
    if (dots < ndots) cands.push({ q: base, as: true });
  }
  const why = abs ? '結尾有點＝絕對名稱，不套 search'
    : dots >= ndots ? `有 ${dots} 個點（≥ ndots ${ndots}）：先照原樣，再補 search`
      : `${dots ? `只有 ${dots} 個點` : '沒有點'}（&lt; ndots ${ndots}）：先補 search，最後才照原樣`;
  rows.push({ stage: 'search', tone: 'info', html: `search 補全：${why}。候選順序：${cands.map((c) => `<code>${c.q}</code>`).join(' → ') || '（無）'}${!abs && !domains.length ? '（resolv.conf 沒有 search）' : ''}` });

  const ask = (q) => {
    const r = server(q, ns);
    if (r.k === 'answer') {
      rows.push({ stage: 'dns', tone: 'ok', html: `問 ${nsIp}：${qtext(q)} → A <code>${r.ip}</code>` });
      rows.push({ stage: 'result', tone: 'ok', html: `getent 印出 <code>${r.ip}</code>（名字是 <code>${q}</code>），結束碼 0。` });
    }
    return r;
  };
  const failRow = (q, r, sub) => { const [tone, t] = failMsg(r); rows.push({ stage: 'dns', tone, html: `問 ${nsIp}：${qtext(q)} → ${t}`, sub }); };
  const won = (r, q) => ({ rows, out: [`${r.ip.padEnd(15)} ${q}`], exit: 0, ip: r.ip });
  let triedAsIs = false;
  if (abs || dots >= ndots) {
    const r = ask(base);
    if (r.k === 'answer') return won(r, base);
    triedAsIs = true;
    failRow(base, r, abs ? '' : (domains.length ? `照原樣查${r.k === 'icmp' ? '（收到拒絕會再送一次）' : ''}失敗不會中止，接著試補上 search 的名字。` : ''));
  }
  if (!abs) {
    for (let k = 0; k < domains.length; k++) {
      const q = `${base}.${domains[k]}`;
      const r = ask(q);
      if (r.k === 'answer') return won(r, q);
      const rest = domains.length - k - 1;
      if (r.k === 'icmp') { failRow(q, r, `同一個查詢會再送一次（還是拒絕）。在 search 清單裡收到「拒絕連線」，glibc 就放棄整個解析，${rest || !triedAsIs ? '剩下的名字都不試（真機：`getent hosts web` 只問了 `web.lab`，`web.` 沒問）' : '這已經是最後一個候選'}。`); return fail(); }
      if (r.k === 'nx') { failRow(q, r, rest || !triedAsIs ? '名字不存在是明確的答案，繼續試下一個候選。' : ''); continue; }
      failRow(q, r, `glibc 把它當成錯誤，**放棄剩下的 search 網域**${rest ? `（${domains.slice(k + 1).map((d) => `\`${base}.${d}\``).join('、')} 不試了）` : ''}${triedAsIs ? '' : '，最後只再照原樣試一次'}。`);
      break;
    }
    if (!triedAsIs) {
      const r = ask(base);
      if (r.k === 'answer') return won(r, base);
      failRow(base, r, '');
    }
  }
  return fail();

  function fail() {
    rows.push({ stage: 'result', tone: 'bad', html: `沒有拿到答案：getent **什麼都不印**，只有結束碼 2。${ns === 'ok' ? '' : '要看耗時才知道是「沒這個名字」還是「等到逾時」。'}` });
    return { rows, out: [], exit: 2, ip: null };
  }
}

const md = (s) => s.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

export async function mount(el, ctx) {
  const { h, escapeHtml, choiceGroup, runStep, termFromStep, note, fmtDuration } = ctx.lib;
  ctx.css(CSS);
  const runs = await ctx.loadRuns(['resolve-cases', 'search', 'dns-stopped']);
  const st = ctx.persist('cfg', {
    default: { ...PRESETS[0].cfg, ndots: 1, preset: 'normal' },
    validate: (v) => v && typeof v.hosts === 'string' && NS.some((x) => x.id === v.ns) && typeof v.search === 'string' && typeof v.name === 'string',
    version: 2,
  });
  let cfg = st.get();
  let phase = 'idle'; // idle → guess → reveal
  let tool = 'getent';
  let result = null;
  let guess = null;

  const root = h('div', { class: 'rs' });
  const presets = choiceGroup(PRESETS.map((p) => ({ id: p.id, label: p.label })), {
    label: '載入範例', value: cfg.preset || null,
    onChange: (id) => { const p = PRESETS.find((x) => x.id === id); if (!p) return; cfg = { ndots: 1, ...p.cfg, preset: id }; fill(); save(); reset(); },
  });

  const hostsTa = h('textarea', { rows: 2, spellcheck: 'false', 'aria-label': '/etc/hosts 另外加的行（一行一筆：IP 名字…）', placeholder: '例如：192.168.88.99 web.lab' });
  const nsSel = h('select', { 'aria-label': 'resolv.conf 的 nameserver' }, NS.map((x) => h('option', { value: x.id }, x.label)));
  const ndotsSel = h('select', { 'aria-label': 'resolv.conf 的 options ndots' }, NDOTS.map((n) => h('option', { value: String(n) }, n === 1 ? '1（預設，不寫）' : `options ndots:${n}`)));
  const searchIn = h('input', { type: 'text', spellcheck: 'false', 'aria-label': 'resolv.conf 的 search（空白分隔，可留空）', placeholder: '（留空＝沒有 search）' });
  const nameIn = h('input', { type: 'text', spellcheck: 'false', autocomplete: 'off', 'aria-label': '要解析的名字' });
  const warn = h('p', { class: 'rs-warn', role: 'status' });
  const btnGetent = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' }, 'getent hosts');
  const btnDig = h('button', { type: 'button', class: 'ac-btn' }, 'dig +short');

  const cfgBox = h('div', { class: 'rs-cfg' },
    h('div', { class: 'rs-file' }, h('h4', {}, '/etc/hosts'), h('pre', { class: 'rs-fixed', 'aria-label': 'Docker 自動寫的行（不能改）' }, BASE_HOSTS), hostsTa),
    h('div', { class: 'rs-file' }, h('h4', {}, '/etc/resolv.conf'),
      h('label', { class: 'rs-row' }, h('span', {}, 'nameserver'), nsSel),
      h('label', { class: 'rs-row' }, h('span', {}, 'search'), searchIn),
      h('label', { class: 'rs-row' }, h('span', {}, 'ndots'), ndotsSel),
      h('p', { class: 'rs-fixed' }, '/etc/nsswitch.conf → hosts: files dns')));
  const ask = h('div', { class: 'rs-ask' }, h('label', {}, '名字', nameIn), btnGetent, btnDig);
  const stage = h('div', { class: 'rs-stage', 'aria-live': 'polite' });
  root.append(h('div', {}, h('p', { class: 'rs-lbl' }, '載入範例（也可以直接改下面的設定）'), presets.el), cfgBox, ask, warn, stage);
  el.append(root);
  ctx.onResize(({ width }) => root.classList.toggle('is-narrow', width < 620));

  function fill() {
    hostsTa.value = cfg.hosts; nsSel.value = cfg.ns; searchIn.value = cfg.search; nameIn.value = cfg.name; ndotsSel.value = String(cfg.ndots || 1);
  }
  function save() { st.set(cfg); }
  function readCfg() {
    cfg = { hosts: hostsTa.value, ns: nsSel.value, search: searchIn.value, name: nameIn.value.trim(), ndots: Number(ndotsSel.value) || 1, preset: null };
    const match = PRESETS.find((p) => normHosts(parseHosts(p.cfg.hosts).ok) === normHosts(parseHosts(cfg.hosts).ok)
      && p.cfg.ns === cfg.ns && normSearch(p.cfg.search) === normSearch(cfg.search) && p.cfg.name === cfg.name.toLowerCase() && (p.cfg.ndots || 1) === cfg.ndots);
    cfg.preset = match ? match.id : null;
    presets.set(cfg.preset);
    save();
  }
  function reset() { phase = 'idle'; result = null; guess = null; draw(); }
  [hostsTa, searchIn, nameIn].forEach((x) => x.addEventListener('input', () => { readCfg(); reset(); }, { signal: ctx.signal }));
  [nsSel, ndotsSel].forEach((x) => x.addEventListener('change', () => { readCfg(); reset(); }, { signal: ctx.signal }));
  nameIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); start('getent'); } }, { signal: ctx.signal });
  btnGetent.addEventListener('click', () => start('getent'));
  btnDig.addEventListener('click', () => start('dig'));

  function check() {
    const name = cfg.name.toLowerCase();
    const hp = parseHosts(cfg.hosts);
    const msgs = [];
    if (!validName(name)) msgs.push('名字只能用英數字、`-` 與 `.`（例如 `web`、`web.lab`、`web.lab.`）。');
    if (hp.bad.length) msgs.push(`/etc/hosts 這幾行格式不對，先略過：${hp.bad.map((b) => `\`${b}\``).join('、')}（格式：IPv4 位址 空白 名字…）`);
    const sd = normSearch(cfg.search).split(' ').filter(Boolean);
    if (sd.some((d) => !validName(d))) msgs.push('search 的網域格式不對（例如 `lab` 或 `example.com lab`）。');
    if (sd.length > 4) msgs.push('search 最多放 4 個網域。');
    warn.innerHTML = msgs.map((m) => md(escapeHtml(m))).join('<br>');
    const fatal = !validName(name) || sd.some((d) => !validName(d)) || sd.length > 4;
    return fatal ? null : { name, hosts: hp.ok, search: sd.join(' ') };
  }

  function start(t) {
    const c = check();
    if (!c) return;
    tool = t;
    const nd = cfg.ndots || 1;
    result = simulate({ hosts: c.hosts, ns: cfg.ns, search: c.search, name: c.name, tool: t, ndots: nd });
    result.key = [normHosts(c.hosts), cfg.ns, c.search, nd, t, c.name].join('|');
    phase = 'guess';
    guess = null;
    draw();
    stage.querySelector('.rs-opts button')?.focus();
  }

  function draw() {
    if (phase === 'idle') {
      stage.replaceChildren(note({ tone: 'info', html: md('改好設定後按 `getent hosts`（一般程式走的路）或 `dig +short`（直接問 DNS 伺服器）。會先請你猜結果。') }));
      return;
    }
    const cmd = `${tool === 'getent' ? 'getent hosts' : 'dig +short'} ${cfg.name}`;
    if (phase === 'guess') {
      const ips = new Set(['192.168.88.20', ...parseHosts(cfg.hosts).ok.map((e) => e.ip)]);
      if (result.ip) ips.add(result.ip);
      const opts = [...ips].slice(0, 4).map((ip) => ({ id: ip, label: ip }));
      opts.push({ id: 'none', label: tool === 'getent' ? '什麼都沒印' : '沒有 IP（空白或錯誤）' });
      const wrap = h('div', { class: 'rs-guess' },
        h('p', { html: `先猜：<code>${escapeHtml(cmd)}</code> 會印出哪個位址？` }),
        h('div', { class: 'rs-opts', role: 'group', 'aria-label': '你的猜測' }, opts.map((o) => {
          const b = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, o.label);
          b.addEventListener('click', () => { guess = o.id; phase = 'reveal'; draw(); });
          return b;
        })),
        h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost', onclick: () => { guess = null; phase = 'reveal'; draw(); } }, '不猜，直接看'));
      stage.replaceChildren(wrap);
      return;
    }
    // reveal：逐步顯示
    const rows = result.rows;
    const STAGES = [['nss', '① nsswitch'], ['files', '② /etc/hosts'], ['search', '③ search 補全'], ['dns', '④ DNS 伺服器'], ['result', '⑤ 結果']];
    const pipe = h('ol', { class: 'rs-pipe', 'aria-label': '解析的關卡' }, STAGES.map(([id, label]) => h('li', { 'data-stage': id }, label)));
    const list = h('ol', { class: 'rs-steps' }, rows.map((r) => h('li', { class: `t-${r.tone}`, hidden: true },
      h('span', { class: 'rs-ic', 'aria-hidden': 'true' }, { ok: '✓', bad: '✗', warn: '!', info: '→' }[r.tone]),
      h('div', {}, h('span', { html: md(r.html) }), r.sub ? h('small', { html: md(r.sub) }) : null))));
    const out = h('div', { class: 'rs-out', hidden: true });
    const correct = guess == null ? null : (guess === 'none' ? !result.ip : guess === result.ip);
    const fb = note({ tone: correct == null ? 'info' : correct ? 'ok' : 'warn', html: '' });
    out.append(fb);
    const simBlocks = [{ cmd, prompt: 'client$' }, result.out.length ? { out: result.out.join('\n') } : null, { note: `# 結束碼 ${result.exit}（模擬）` }].filter(Boolean);
    out.append(h('p', { class: 'rs-cap' }, '模擬器的輸出'), ctx.lib.term(simBlocks));
    const real = REAL[result.key];
    const step = real && runStep(runs[real[0]], real[1]);
    if (step) {
      const w = step.output.match(/耗時 (\d+) ms/);
      const took = w ? `${Number(w[1]) < 1000 ? `${w[1]} ms` : `${(Number(w[1]) / 1000).toFixed(2)} 秒`}（watch53 量的）` : fmtDuration(step.duration_ms);
      out.append(h('p', { class: 'rs-cap' }, `真機對照（實驗室實跑，耗時 ${took}）`), termFromStep(step, { prompt: 'client$', showDuration: false, maxHeight: 280 }));
    } else {
      out.append(h('p', { class: 'rs-foot' }, '這組設定實驗室沒有錄，只有模擬結果。載入上面的範例就有真機對照。'));
    }
    const foot = [];
    if (tool === 'getent') foot.push('真的 getent 會先問 AAAA（IPv6）再問 A，所以真機封包比模擬多；模擬器只畫 A 查詢。');
    if (cfg.ns === 'stopped') {
      out.append(note({ tone: 'warn', html: md('**注意耗時**：模擬器只畫「問了哪些名字」。router 對同一台主機一口氣最多回 6 個 ICMP，超過的查詢沒有回音、要乾等 5 秒，所以真機耗時有時幾毫秒、有時 5 或 10 秒。') + ' <a href="#為什麼-dns-服務停了有時立刻有時乾等-5-秒">到「為什麼 DNS 服務停了，有時立刻、有時乾等 5 秒」看時間軸與令牌桶</a>。' }));
    }
    if (foot.length) out.append(h('p', { class: 'rs-foot' }, foot.join(' ')));

    view = { rows, list, pipe, out, fb, correct };
    const again = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost', onclick: () => start(tool) }, '重新猜一次');
    stage.replaceChildren(pipe, list, h('div', { class: 'rs-ask' }, player.el, again), out);
    player.setCount(rows.length);
    player.play();
  }

  let view = null;
  const player = ctx.stepper({
    count: 1,
    interval: 1400,
    counter: (i, n) => `第 ${i + 1}／${n} 關`,
    render: (i) => {
      if (!view) return;
        [...view.list.children].forEach((li, k) => { li.hidden = k > i; li.classList.toggle('is-cur', k === i); });
        const cur = view.rows[i].stage;
        const seen = new Set(view.rows.slice(0, i + 1).map((r) => r.stage));
        [...view.pipe.children].forEach((li) => {
          const id = li.dataset.stage;
          li.classList.toggle('is-on', id === cur);
          li.classList.toggle('is-done', seen.has(id) && id !== cur);
          li.classList.toggle('is-skip', tool === 'dig' && id === 'files');
        });
        const last = i === view.rows.length - 1;
        view.out.hidden = !last;
        if (last) {
          const got = result.ip ? `<code>${result.ip}</code>` : '沒有位址';
          view.fb.say(view.correct == null ? `結果：${got}。` : view.correct ? `<strong>猜對了</strong>：結果是 ${got}。` : `<strong>不是你猜的那個</strong>：結果是 ${got}。往上看是哪一關決定的。`,
            view.correct == null ? 'info' : view.correct ? 'ok' : 'warn');
        }
    },
  });

  fill();
  check();
  draw();
}
