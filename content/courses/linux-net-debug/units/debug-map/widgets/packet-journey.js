// 封包旅程：client 執行 `curl http://web.lab/` 時，封包依序走過 DNS 查詢、TCP 三向交握、HTTP 請求與回應。
// 選一種故障，看封包在哪裡停下來、curl 印出什麼（取自 runs/symptoms.json 的真機輸出）、該先查哪一層。
const CSS = `
.pj { display: grid; gap: .75rem; }
.pj-scen { display: flex; flex-wrap: wrap; gap: .35rem; }
.pj-scen button { min-height: 36px; padding: .3rem .65rem; border: 1px solid var(--ac-border-strong); border-radius: 999px;
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .85rem; cursor: pointer; }
.pj-scen button[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); }
.pj-scen button:focus-visible, .pj-bar button:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.pj-bar { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem; }
.pj-bar .ac-btn { min-height: 36px; }
.pj-bar__count { margin-left: auto; font-size: .8rem; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.pj-stage { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.pj-stage svg { display: block; width: 100%; height: auto; }
.pj-node rect { fill: var(--ac-surface); stroke: var(--ac-border-strong); stroke-width: 1.5; }
.pj-node.is-bad rect { stroke: var(--ac-danger); stroke-width: 2.5; }
.pj-node .pj-name { fill: var(--ac-fg); font-weight: 700; font-size: 15px; }
.pj-node .pj-ip { fill: var(--ac-fg-muted); font-size: 12px; font-family: var(--ac-font-mono); }
.pj-wire { stroke: var(--ac-border-strong); stroke-width: 3; }
.pj-lanlabel { fill: var(--ac-fg-subtle); font-size: 12px; font-family: var(--ac-font-mono); paint-order: stroke; stroke: var(--ac-bg); stroke-width: 4px; }
.pj-trail { stroke-width: 3; fill: none; }
.pj-trail.k-dns { stroke: var(--ac-cat-3); } .pj-trail.k-tcp { stroke: var(--ac-accent); } .pj-trail.k-http { stroke: var(--ac-ok); }
.pj-trail.k-rst, .pj-trail.k-bad { stroke: var(--ac-danger); }
.pj-dot { stroke: var(--ac-bg); stroke-width: 2; }
.pj-dot.k-dns { fill: var(--ac-cat-3); } .pj-dot.k-tcp { fill: var(--ac-accent); } .pj-dot.k-http { fill: var(--ac-ok); }
.pj-dot.k-rst, .pj-dot.k-bad { fill: var(--ac-danger); }
.pj-x { stroke: var(--ac-danger); stroke-width: 4; stroke-linecap: round; }
.pj-slow { fill: var(--ac-warn); font-size: 13px; font-weight: 700; font-family: var(--ac-font-mono); }
.pj-log { margin: 0; padding: 0; list-style: none; display: grid; gap: .2rem; font-size: .88rem; }
.pj-log li { display: grid; grid-template-columns: 1.6rem 6.5rem 1fr; gap: .4rem; align-items: baseline; padding: .15rem .3rem; border-radius: 4px; }
.pj-log li.is-cur { background: var(--ac-accent-soft); }
.pj-log li.is-bad { color: var(--ac-danger); font-weight: 600; }
.pj-log .pj-n { color: var(--ac-fg-subtle); font-variant-numeric: tabular-nums; text-align: right; }
.pj-log .pj-dir { font-family: var(--ac-font-mono); font-size: .8rem; color: var(--ac-fg-muted); }
.pj-out { display: grid; gap: .5rem; }
.pj-term { margin: 0; padding: .6rem .75rem; border-radius: var(--ac-radius-sm); background: var(--ac-term-bg); color: var(--ac-term-fg);
  font-family: var(--ac-font-mono); font-size: .82rem; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.pj-term .pj-p { color: var(--ac-term-prompt); }
.pj-verdict { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .45rem; margin: 0; }
.pj-verdict div { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .45rem .6rem; min-width: 0; }
.pj-verdict dt { font-size: .75rem; color: var(--ac-fg-subtle); }
.pj-verdict dd { margin: 0; font-size: .9rem; overflow-wrap: anywhere; }
.pj-verdict code { font-family: var(--ac-font-mono); font-size: .85em; }
.pj-explain { margin: 0; padding: .6rem .8rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft);
  border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; font-size: .92rem; line-height: 1.75; }
.pj-explain code { font-family: var(--ac-font-mono); font-size: .88em; }
.pj-hidden { display: none; }
.pj-quiz { display: grid; gap: .5rem; padding: .6rem .75rem; border: 2px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.pj-quiz p { margin: 0; font-size: .92rem; line-height: 1.7; }
.pj-quiz__opts { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: .35rem; }
.pj-quiz__opts button { min-height: 38px; padding: .3rem .6rem; text-align: left; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .86rem; cursor: pointer; }
.pj-quiz__opts button:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.pj-quiz__opts button.is-right { border-color: var(--ac-ok); background: var(--ac-ok-soft); font-weight: 700; }
.pj-quiz__opts button.is-wrong { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.pj-quiz__fb { font-weight: 400; }
.pj-mode { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; font-size: .85rem; color: var(--ac-fg-muted); }
.pj-tl { display: grid; gap: .3rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .6rem .7rem .5rem; }
.pj-tl__h { margin: 0 0 .2rem; font-size: .82rem; font-weight: 700; color: var(--ac-fg-muted); }
.pj-tl__row { display: grid; grid-template-columns: 6.2rem minmax(0, 1fr) 4.6rem; gap: .5rem; align-items: center; }
.pj-tl__row > button { min-height: 32px; padding: .15rem .4rem; border: 1px solid transparent; border-radius: 6px; background: none;
  color: var(--ac-fg-muted); font: inherit; font-size: .8rem; text-align: left; cursor: pointer; }
.pj-tl__row > button:hover { border-color: var(--ac-border-strong); }
.pj-tl__row > button:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 1px; }
.pj-tl__row.is-cur > button { color: var(--ac-fg); font-weight: 700; border-color: var(--ac-accent); }
.pj-tl__track { position: relative; height: 14px; border-radius: 7px; background: var(--ac-surface); }
.pj-tl__bar { position: absolute; left: 0; top: 2px; bottom: 2px; min-width: 6px; border-radius: 5px; opacity: .35;
  background: var(--ac-fg-subtle); transition: width .55s ease-out; }
.pj-tl.no-motion .pj-tl__bar { transition: none; }
.pj-tl__bar.t-fast { background: var(--ac-accent); } .pj-tl__bar.t-arp { background: var(--ac-warn); }
.pj-tl__bar.t-timeout { background: var(--ac-danger); } .pj-tl__bar.t-ok, .pj-tl__bar.t-slow { background: var(--ac-ok); }
.pj-tl__row.is-cur .pj-tl__bar { opacity: 1; }
.pj-tl__mark { position: absolute; top: -3px; bottom: -3px; width: 0; border-left: 2px dashed var(--ac-border-strong); }
.pj-tl__mark.is-lit { border-left-color: var(--ac-danger); }
.pj-tl__mark.m3.is-lit { border-left-color: var(--ac-warn); }
.pj-tl__val { font-family: var(--ac-font-mono); font-size: .78rem; text-align: right; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.pj-tl__row.is-cur .pj-tl__val { color: var(--ac-fg); font-weight: 700; }
.pj-tl__axis { position: relative; height: 2.4rem; font-size: .72rem; color: var(--ac-fg-subtle); }
.pj-tl__tick { position: absolute; top: 0; transform: translateX(-50%); font-family: var(--ac-font-mono); white-space: nowrap; }
.pj-tl__tick.is-land { top: 1.1rem; font-family: inherit; font-weight: 700; padding: 0 .3rem; border-radius: 4px; }
.pj-tl__tick.is-land.is-lit { color: var(--ac-fg); background: var(--ac-danger-soft); }
.pj-tl__tick.is-land.m3.is-lit { background: var(--ac-warn-soft); }
.pj-tl__note { margin: .2rem 0 0; font-size: .88rem; line-height: 1.7; }
.pj-tl__note code { font-family: var(--ac-font-mono); font-size: .88em; }
@container (max-width: 560px) {
  .pj-tl__row { grid-template-columns: 4.6rem minmax(0, 1fr) 3.9rem; gap: .35rem; }
  .pj-tl__tick.is-land { font-size: .68rem; }
}
@container (max-width: 560px) {
  .pj-verdict { grid-template-columns: 1fr; }
  .pj-log li { grid-template-columns: 1.4rem 1fr; }
  .pj-log .pj-dir { grid-column: 2; }
  .pj-log .pj-txt { grid-column: 2; }
  .pj-bar__count { margin-left: 0; width: 100%; }
}
`;

const SVG_NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}, text) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (text != null) el.textContent = text;
  return el;
};

// 事件：from/to 是節點（C=client、R=router、W=web），kind 決定顏色；
// stop：封包沒到 to，停在 from→to 的這個比例位置並畫 X；slow：這段慢 300ms
const ok = (from, to, text, kind) => ({ from, to, text, kind });
const DNS_OK = [ok('C', 'R', 'DNS 查詢：web.lab 的 IP 是多少？', 'dns'), ok('R', 'C', 'DNS 回答：192.168.88.20', 'dns')];
const SYN_IN = [ok('C', 'R', 'SYN（要連 192.168.88.20:80）', 'tcp'), ok('R', 'W', 'router 轉送 SYN', 'tcp')];

// 「考考我」的選項：封包停在哪一段
const STOPS = [
  { id: 'client', label: '出不了 client（網卡）' },
  { id: 'lan', label: 'lan 段：client 與 router 之間' },
  { id: 'dmz', label: 'dmz 段：router 與 web 之間' },
  { id: 'web', label: '到了 web，被 web 擋下或拒絕' },
  { id: 'ret', label: 'web 的回覆回不來' },
  { id: 'none', label: '沒有斷，只是慢' },
];

const SCENARIOS = [
  {
    id: 'ok', stop: 'none', stopWhy: '', label: '一切正常', short: '正常', speed: 'ok', step: 1, fault: null, layer: '—', tool: '—',
    events: [...DNS_OK, ...SYN_IN, ok('W', 'R', 'SYN-ACK', 'tcp'), ok('R', 'C', 'router 轉送 SYN-ACK', 'tcp'),
      ok('C', 'R', 'ACK，接著送出 GET / HTTP/1.1', 'http'), ok('R', 'W', 'router 轉送請求', 'http'),
      ok('W', 'R', 'HTTP/1.1 200 OK', 'http'), ok('R', 'C', 'router 轉送回應', 'http')],
    explain: '名稱解析 → 三向交握 → 請求 → 回應。來回各經過 router 一次。每一種故障，都是這串事件裡的某一格斷掉。',
  },
  {
    id: 'link', stop: 'client', stopWhy: 'DNS 查詢連網卡都出不去：eth0 是 DOWN。', label: '① 網卡關閉', short: '① 網卡', speed: 'fast', step: 3, fault: 2, layer: '介面', tool: '`ip -br link`', bad: 'C',
    events: [{ from: 'C', to: 'R', text: 'DNS 查詢送不出去：eth0 是 DOWN', kind: 'bad', stop: 0.12 }],
    explain: 'curl 說「Could not resolve host」，看起來是 DNS 的問題；其實連 DNS 查詢都出不了網卡。**錯誤訊息只告訴你第一個失敗的步驟，不一定是根因**——所以要由下往上查。',
  },
  {
    id: 'gw', stop: 'lan', stopWhy: '名字解析成功了（DNS 伺服器就在同網段），但 SYN 要交給閘道 .253，ARP 問不到，封包停在 lan 段。', label: '② 閘道寫錯', short: '② 閘道', speed: 'arp', times: [0, 0, 3071], step: 5, fault: 4, layer: '路由', tool: '`ip route`、`ip neigh`', bad: 'C',
    events: [...DNS_OK, { from: 'C', to: 'R', text: 'SYN 要先交給閘道 192.168.77.253，但 ARP 問不到它的 MAC', kind: 'bad', stop: 0.4 }],
    explain: 'DNS 伺服器就在同一個網段，不需要閘道，所以名稱解析正常。要連 192.168.88.20 時得把封包交給「預設閘道」，但 192.168.77.253 不存在，ARP 問了約 3 秒沒人回答，curl 放棄（3071 ms）。',
  },
  {
    id: 'dns', stop: 'lan', stopWhy: 'DNS 查詢送往 192.168.77.53——lan 上沒有這台機器，查詢石沉大海。', label: '③ DNS 指錯', short: '③ DNS', speed: 'timeout', times: [5000], step: 7, fault: 6, layer: 'DNS', tool: '`cat /etc/resolv.conf`、`dig`', bad: 'C',
    events: [{ from: 'C', to: 'R', text: 'DNS 查詢送往 192.168.77.53——那裡沒有任何機器', kind: 'bad', stop: 0.45 }],
    explain: '查詢送出去了但沒有回音，curl 在 5 秒後放棄：`Resolving timed out`。後面的 TCP、HTTP 根本還沒開始。',
  },
  {
    id: 'svc', stop: 'web', stopWhy: 'SYN 一路到了 web，web 回 RST：80 埠沒人在聽。0 ms 就失敗＝有人明確拒絕。', label: '④ 服務沒開', short: '④ 服務', speed: 'fast', step: 9, fault: 8, layer: '連線與埠', tool: 'web 上 `ss -tlnp`', bad: 'W',
    events: [...DNS_OK, ...SYN_IN, ok('W', 'R', 'RST：80 埠沒有程式在聽', 'rst'), ok('R', 'C', 'router 轉送 RST', 'rst')],
    explain: 'SYN 一路到了 web，web 的核心發現 80 埠沒人在聽，立刻回 RST。**0 ms 就失敗＝對方明確拒絕**，表示網路是通的，問題在服務本身。',
  },
  {
    id: 'fw', stop: 'web', stopWhy: 'SYN 到了 web，被 web 的防火牆默默丟掉，所以要等滿 5 秒。', label: '⑤ 防火牆丟包', short: '⑤ 防火牆', speed: 'timeout', times: [0, 0, 0, 0, 0, 1000, 1000, 5002], step: 11, fault: 10, layer: '連線與埠', tool: '`nc -zv -w 3`、web 上 `iptables -L -n`', bad: 'W',
    events: [...DNS_OK, ...SYN_IN, { from: 'W', to: 'W', text: 'iptables 把 SYN 默默丟掉，不回任何東西', kind: 'bad', stop: 0 },
      ok('C', 'R', '等不到回應，重送 SYN', 'tcp'), ok('R', 'W', 'router 轉送 SYN', 'tcp'),
      { from: 'W', to: 'W', text: '又被丟掉……直到 5 秒逾時', kind: 'bad', stop: 0 }],
    explain: '防火牆 DROP 不回任何訊息，用戶端只能一直重送 SYN 直到逾時：`Timeout was reached`。**「拒絕」很快、「逾時」很慢**，這是區分服務沒開與被擋的第一個線索。',
  },
  {
    id: 'ret', stop: 'ret', stopWhy: 'SYN 到了 web，但 web 沒有路回 client——回覆回不來。從 client 看和 ⑤ 一模一樣。', label: '⑥ 回程路由不見', short: '⑥ 回程', speed: 'timeout', times: [0, 0, 0, 0, 0, 1000, 1000, 5002], step: 13, fault: 12, layer: '路由（對方）', tool: 'web 上 `ip route get 192.168.77.10`', bad: 'W',
    events: [...DNS_OK, ...SYN_IN, { from: 'W', to: 'R', text: 'web 想回 SYN-ACK，卻沒有路由回 192.168.77.0/24', kind: 'bad', stop: 0.1 },
      ok('C', 'R', '等不到回應，重送 SYN', 'tcp'), ok('R', 'W', 'router 轉送 SYN', 'tcp'),
      { from: 'W', to: 'R', text: '還是回不去……直到 5 秒逾時', kind: 'bad', stop: 0.1 }],
    explain: '用戶端看到的和 ⑤ **一字不差**（都是 5002 ms 逾時）。只在 client 上查不出差別：要到 web 上看路由，或用 tcpdump 看 SYN 有沒有到、SYN-ACK 有沒有出去。',
  },
  {
    id: 'slow', stop: 'none', stopWhy: '沒有斷：每一趟多了 300 ms，總耗時 0.60 秒。', label: '⑦ 延遲 300ms', short: '⑦ 延遲', speed: 'slow', times: [0, 0, 0, 300, 300, 300, 300, 600, 600, 601], step: 15, fault: 14, layer: '效能', tool: '`ping`、`curl -w` 計時', bad: null,
    events: [...DNS_OK, ok('C', 'R', 'SYN', 'tcp'), { ...ok('R', 'W', 'router 轉送 SYN（這一段慢 300ms）', 'tcp'), slow: true },
      ok('W', 'R', 'SYN-ACK', 'tcp'), ok('R', 'C', 'router 轉送 SYN-ACK', 'tcp'),
      ok('C', 'R', 'ACK，接著送出 GET', 'http'), { ...ok('R', 'W', 'router 轉送請求（又慢 300ms）', 'http'), slow: true },
      ok('W', 'R', 'HTTP/1.1 200 OK', 'http'), ok('R', 'C', 'router 轉送回應', 'http')],
    explain: '連得上，只是慢：總耗時 0.60 秒≈交握一趟＋請求一趟，每趟多 300ms。「慢」也是網路問題，要用計時資料而不是「感覺」來判斷。',
  },
];


// curl 實際花了多久（ms）：優先用 curl 自己印的「after N ms」「total: Xs」，沒有就用整步的耗時
function curlMs(st) {
  const out = st?.output || '';
  let m = out.match(/after (\d+) (?:ms|milliseconds)/);
  if (m) return Number(m[1]);
  m = out.match(/total: ([\d.]+)s/);
  if (m) return Math.round(Number(m[1]) * 1000);
  return st?.duration_ms ?? 0;
}
const TL_MAX = 5600;
const SPEED_NOTE = {
  ok: '一切正常：整個請求不到 0.1 秒。',
  fast: '**立刻失敗**：不是被對方明確拒絕（RST），就是封包根本沒出門——沒有任何東西需要「等」。',
  arp: '**約 3 秒**：核心用 ARP 問閘道的 MAC，問了 3 次（約 3 秒）沒人回答就放棄，curl 隨即回報連不上。',
  timeout: '**等滿 5 秒**：封包送出去後就**消失**了，沒有任何回音，curl 只能等到 `--connect-timeout 5` 才放棄。',
  slow: '**成功但慢**：每一趟都多了 300 ms。沒有失敗，只是慢——要靠計時資料判斷。',
};

export async function mount(el, ctx) {
  const { h, icons, inlineMd, escapeHtml } = ctx.lib;
  const run = await ctx.runs('symptoms');
  el.append(h('style', {}, CSS));

  let scen = SCENARIOS.find((x) => x.id === ctx.state.get('scen', 'ok')) || SCENARIOS[0];
  let cur = 0; // 已顯示的事件數
  let timer = null;
  let raf = null;
  let narrow = (el.clientWidth || 600) < 520;

  const scenBox = h('div', { class: 'pj-scen', role: 'group', 'aria-label': '選擇故障情境' });
  const btns = SCENARIOS.map((sc) => {
    const b = h('button', { type: 'button', 'aria-pressed': 'false' }, sc.label);
    b.addEventListener('click', () => { select(sc); if (mode !== 'quiz' || sc.id === 'ok') play(); }, { signal: ctx.signal });
    scenBox.append(b);
    return b;
  });
  const btnPlay = h('button', { type: 'button', class: 'ac-btn ac-btn--primary ac-btn--sm' });
  const btnNext = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': '下一個封包', html: `${icons.next}<span>下一個封包</span>` });
  const btnAll = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost', html: '<span>直接看結果</span>' });
  const count = h('span', { class: 'pj-bar__count', 'aria-live': 'polite' });
  const stage = h('div', { class: 'pj-stage' });
  const log = h('ol', { class: 'pj-log', 'aria-label': '封包記錄' });
  const outBox = h('div', { class: 'pj-out' });
  // 計時軸：每種故障 curl 花了多久（真機數字），目前的故障隨播放長出來
  const finals = Object.fromEntries(SCENARIOS.map((sc) => [sc.id, curlMs(run.steps[sc.step - 1])]));
  const pct = (t) => `${(Math.min(t, TL_MAX) / TL_MAX) * 100}%`;
  const fmtMs = (t) => (t >= 1000 ? `${(t / 1000).toFixed(2)} 秒` : `${t} ms`);
  const tlRows = SCENARIOS.map((sc) => {
    const bar = h('span', { class: `pj-tl__bar t-${sc.speed}` });
    const m3 = h('span', { class: 'pj-tl__mark m3', style: { left: pct(3000) }, 'aria-hidden': 'true' });
    const m5 = h('span', { class: 'pj-tl__mark m5', style: { left: pct(5000) }, 'aria-hidden': 'true' });
    const val = h('span', { class: 'pj-tl__val' });
    const btn = h('button', { type: 'button', 'aria-label': `${sc.label}：curl 花了 ${fmtMs(finals[sc.id])}，播放這個故障` }, sc.short);
    btn.addEventListener('click', () => { select(sc); if (mode !== 'quiz' || sc.id === 'ok') play(); }, { signal: ctx.signal });
    const row = h('div', { class: 'pj-tl__row' }, btn, h('span', { class: 'pj-tl__track' }, bar, m3, m5), val);
    return { sc, row, bar, m3, m5, val };
  });
  const land3 = h('span', { class: 'pj-tl__tick is-land m3', style: { left: pct(3000) } }, 'ARP 放棄');
  const land5 = h('span', { class: 'pj-tl__tick is-land m5', style: { left: pct(5000) } }, 'curl 逾時');
  const axis = h('div', { class: 'pj-tl__axis', 'aria-hidden': 'true' },
    ...[0, 1, 2, 3, 4, 5].map((k) => h('span', { class: 'pj-tl__tick', style: { left: pct(k * 1000) } }, `${k}s`)), land3, land5);
  const tlNote = h('p', { class: 'pj-tl__note', 'aria-live': 'polite' });
  const tl = h('div', { class: `pj-tl${ctx.reducedMotion ? ' no-motion' : ''}`, role: 'group', 'aria-label': '失敗得多快：七種故障的耗時' },
    h('p', { class: 'pj-tl__h' }, '失敗得多快？（curl 從開始到放棄的時間，取自真機紀錄）'),
    ...tlRows.map((r) => r.row),
    h('div', { class: 'pj-tl__row' }, h('span'), axis, h('span')), tlNote);
  // 模式：考考我（先看 curl 的輸出與耗時，猜封包停在哪，再播動畫對答案）／直接看
  let mode = ctx.state.get('mode', 'quiz') === 'watch' ? 'watch' : 'quiz';
  const quizBox = h('div', { 'aria-live': 'polite' });
  const modePick = ctx.lib.choiceGroup([{ id: 'quiz', label: '考考我：先猜再播' }, { id: 'watch', label: '直接看' }], {
    label: '模式', value: mode, variant: 'seg',
    onChange: (id) => { mode = id || 'quiz'; ctx.state.set('mode', mode); select(scen); if (mode === 'watch') { cur = scen.events.length; renderStatic(); } },
  });
  el.append(h('div', { class: 'pj' }, h('div', { class: 'pj-mode' }, modePick.el), scenBox, quizBox,
    h('div', { class: 'pj-bar' }, btnPlay, btnNext, btnAll, count), stage, tl, log, outBox));

  function renderQuiz() {
    if (mode !== 'quiz' || scen.id === 'ok') { quizBox.replaceChildren(); return false; }
    const st0 = run.steps[scen.step - 1];
    const term = h('pre', { class: 'pj-term', 'aria-label': 'client 上 curl 的真機輸出' });
    term.innerHTML = `<span class="pj-p">client$</span> ${escapeHtml(st0.cmd)}\n${escapeHtml(st0.output.trimEnd())}\n<span class="pj-p"># 結束碼 ${st0.exit_code}，curl 花了 ${fmtMs(finals[scen.id])}</span>`;
    const fb = h('p', { class: 'pj-quiz__fb' });
    const opts = STOPS.map((o) => {
      const b = h('button', { type: 'button' }, o.label);
      b.addEventListener('click', () => {
        opts.forEach((x, i) => { x.disabled = true; x.classList.toggle('is-right', STOPS[i].id === scen.stop); x.classList.toggle('is-wrong', x === b && o.id !== scen.stop); });
        const right = STOPS.find((x) => x.id === scen.stop);
        fb.innerHTML = inlineMd(`${o.id === scen.stop ? '**猜對了。**' : `**不對，答案是「${right.label}」。**`}${scen.stopWhy} 下面播放動畫對答案。`);
        play();
      });
      return b;
    });
    quizBox.replaceChildren(h('div', { class: 'pj-quiz' },
      h('p', { html: inlineMd(`**${scen.label}**：client 上的 curl 印出這些。封包會停在哪裡？先猜，再播動畫。`) }), term,
      h('div', { class: 'pj-quiz__opts', role: 'group', 'aria-label': '封包停在哪裡' }, ...opts), fb));
    return true;
  }

  // 目前的故障「已經過了多久」：依事件的時間點（times）推算；沒寫 times 的按比例
  function elapsed(sc, n) {
    const fin = finals[sc.id];
    if (n >= sc.events.length) return fin;
    if (n <= 0) return 0;
    if (sc.times) return Math.min(fin, sc.times[n - 1]);
    return Math.round((fin * n) / sc.events.length);
  }
  function renderTimeline() {
    const done = cur >= scen.events.length;
    let curT = 0;
    for (const r of tlRows) {
      const isCur = r.sc === scen;
      const t = isCur ? elapsed(scen, cur) : finals[r.sc.id];
      if (isCur) curT = t;
      r.row.classList.toggle('is-cur', isCur);
      r.bar.style.width = pct(t);
      r.val.textContent = isCur && !done ? fmtMs(t) : fmtMs(finals[r.sc.id]);
      r.m3.classList.toggle('is-lit', isCur && t >= 2900);
      r.m5.classList.toggle('is-lit', isCur && t >= 4900);
    }
    land3.classList.toggle('is-lit', curT >= 2900 && scen.speed === 'arp');
    land5.classList.toggle('is-lit', curT >= 4900);
    tlNote.innerHTML = done ? inlineMd(`${scen.short}：${fmtMs(finals[scen.id])}。${SPEED_NOTE[scen.speed]}`)
      : inlineMd(`播放中：curl 已經等了 **${fmtMs(curT)}**……`);
  }

  function setPlayBtn(playing) {
    btnPlay.innerHTML = playing ? `${icons.pause}<span>暫停</span>` : `${icons.play}<span>播放</span>`;
  }
  function stop() { clearTimeout(timer); timer = null; setPlayBtn(false); }

  // 版面：寬螢幕左右排、窄螢幕上下排
  function geom() {
    if (!narrow) return { W: 640, H: 200, P: { C: [90, 110], R: [320, 110], W: [550, 110] }, box: [130, 58] };
    return { W: 320, H: 470, P: { C: [160, 60], R: [160, 235], W: [160, 410] }, box: [150, 58] };
  }
  const NODES = { C: ['client', '192.168.77.10'], R: ['router', '.77.254 ／ .88.254'], W: ['web', '192.168.88.20'] };
  let svg; let gTrail; let dot;

  function drawBase() {
    const g = geom();
    svg = s('svg', { viewBox: `0 0 ${g.W} ${g.H}`, role: 'img', 'aria-label': '實驗室拓撲：client 經 router 連到 web' });
    const [c, r, w] = [g.P.C, g.P.R, g.P.W];
    svg.append(s('line', { class: 'pj-wire', x1: c[0], y1: c[1], x2: r[0], y2: r[1] }));
    svg.append(s('line', { class: 'pj-wire', x1: r[0], y1: r[1], x2: w[0], y2: w[1] }));
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const [l1, l2] = [mid(c, r), mid(r, w)];
    // 直排時標籤放在線的右側（靠左對齊），不和封包軌跡重疊
    const off = narrow ? [16, 4] : [0, -42];
    const anchor = narrow ? 'start' : 'middle';
    svg.append(s('text', { class: 'pj-lanlabel', x: l1[0] + off[0], y: l1[1] + off[1], 'text-anchor': anchor, ...(narrow ? { style: 'font-size: 11px' } : {}) }, 'lan 192.168.77.0/24'));
    svg.append(s('text', { class: 'pj-lanlabel', x: l2[0] + off[0], y: l2[1] + off[1], 'text-anchor': anchor, ...(narrow ? { style: 'font-size: 11px' } : {}) }, 'dmz 192.168.88.0/24'));
    gTrail = s('g');
    svg.append(gTrail);
    for (const k of ['C', 'R', 'W']) {
      const [x, y] = g.P[k];
      const [bw, bh] = g.box;
      const gn = s('g', { class: `pj-node${scen.bad === k && cur >= scen.events.length ? ' is-bad' : ''}` });
      gn.append(s('rect', { x: x - bw / 2, y: y - bh / 2, width: bw, height: bh, rx: 8 }));
      gn.append(s('text', { class: 'pj-name', x, y: y - 4, 'text-anchor': 'middle' }, NODES[k][0]));
      gn.append(s('text', { class: 'pj-ip', x, y: y + 15, 'text-anchor': 'middle' }, NODES[k][1]));
      svg.append(gn);
    }
    dot = s('circle', { class: 'pj-dot', r: 8, cx: -20, cy: -20 });
    svg.append(dot);
    stage.replaceChildren(svg);
  }

  // 事件在圖上的路徑（起點、終點）；同一段的去與回錯開一點
  function seg(ev) {
    const g = geom();
    const a = g.P[ev.from];
    const b = g.P[ev.to];
    const half = g.box[narrow ? 1 : 0] / 2 + 4;
    const forward = 'CRW'.indexOf(ev.to) >= 'CRW'.indexOf(ev.from);
    const shift = forward ? -9 : 9;
    if (ev.from === ev.to) {
      // 在節點本身停下（防火牆丟包）
      return narrow ? { a: [a[0], a[1] - half - 6], b: [a[0], a[1] - half - 6] } : { a: [a[0] - half - 6, a[1]], b: [a[0] - half - 6, a[1]] };
    }
    if (narrow) {
      const dir = Math.sign(b[1] - a[1]);
      return { a: [a[0] + shift, a[1] + dir * half], b: [b[0] + shift, b[1] - dir * half] };
    }
    const dir = Math.sign(b[0] - a[0]);
    return { a: [a[0] + dir * half, a[1] + shift], b: [b[0] - dir * half, b[1] + shift] };
  }
  function endPoint(ev) {
    const { a, b } = seg(ev);
    const f = ev.stop != null ? ev.stop : 1;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }
  function trail(ev) {
    const { a } = seg(ev);
    const e = endPoint(ev);
    const kind = ev.kind;
    if (a[0] !== e[0] || a[1] !== e[1]) {
      gTrail.append(s('line', { class: `pj-trail k-${kind}`, x1: a[0], y1: a[1], x2: e[0], y2: e[1], 'stroke-dasharray': kind === 'bad' ? '6 5' : '' }));
    }
    if (ev.slow) {
      const m = [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2];
      gTrail.append(s('text', { class: 'pj-slow', x: m[0] + (narrow ? 40 : 0), y: m[1] + (narrow ? 4 : 28), 'text-anchor': 'middle' }, '+300ms'));
    }
    if (ev.stop != null) {
      const [x, y] = e;
      gTrail.append(s('path', { class: 'pj-x', d: `M${x - 8} ${y - 8}l16 16M${x + 8} ${y - 8}l-16 16` }));
    }
  }

  function renderLog() {
    log.replaceChildren(...scen.events.slice(0, cur).map((ev, i) => {
      const dir = ev.from === ev.to ? `${NODES[ev.from][0]}` : `${NODES[ev.from][0]} → ${NODES[ev.to][0]}`;
      return h('li', { class: `${i === cur - 1 ? 'is-cur' : ''}${ev.kind === 'bad' || ev.kind === 'rst' ? ' is-bad' : ''}` },
        h('span', { class: 'pj-n' }, String(i + 1)), h('span', { class: 'pj-dir' }, dir), h('span', { class: 'pj-txt' }, ev.text));
    }));
  }

  function renderOut() {
    renderTimeline();
    const done = cur >= scen.events.length;
    count.textContent = `封包 ${cur}／${scen.events.length}`;
    btnNext.disabled = done;
    btnAll.disabled = done;
    if (!done) { outBox.replaceChildren(); return; }
    const st = run.steps[scen.step - 1];
    const fault = scen.fault ? run.steps[scen.fault - 1] : null;
    const term = h('pre', { class: 'pj-term', 'aria-label': 'client 上 curl 的真機輸出' });
    term.innerHTML = (fault ? `<span class="pj-p"># 製造故障：</span>${escapeHtml(fault.cmd)}\n` : '')
      + `<span class="pj-p">client$</span> ${escapeHtml(st.cmd)}\n${escapeHtml(st.output.trimEnd())}\n<span class="pj-p"># 結束碼 ${st.exit_code}，耗時 ${(st.duration_ms / 1000).toFixed(2)} 秒</span>`;
    const row = (k, v) => h('div', {}, h('dt', {}, k), h('dd', { html: inlineMd(v) }));
    const verdict = h('dl', { class: 'pj-verdict' }, row('壞在哪一層', scen.layer), row('先下的指令', scen.tool),
      row('curl 結束碼', st.exit_code === 0 ? '0（成功）' : String(st.exit_code)));
    outBox.replaceChildren(term, scen.id === 'ok' ? '' : verdict, h('p', { class: 'pj-explain', html: inlineMd(scen.explain) }));
  }

  function renderStatic() {
    drawBase();
    for (const ev of scen.events.slice(0, cur)) trail(ev);
    renderLog();
    renderOut();
  }

  function animateEvent(ev, done) {
    cancelAnimationFrame(raf);
    const { a } = seg(ev);
    const e = endPoint(ev);
    dot.setAttribute('class', `pj-dot k-${ev.kind}`);
    if (ctx.reducedMotion) { trail(ev); dot.setAttribute('cx', -20); done(); return; }
    const dur = ev.slow ? 1500 : ev.from === ev.to ? 350 : 650;
    const t0 = performance.now();
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      const q = 1 - (1 - k) ** 2;
      dot.setAttribute('cx', a[0] + (e[0] - a[0]) * q);
      dot.setAttribute('cy', a[1] + (e[1] - a[1]) * q);
      if (k < 1) { raf = requestAnimationFrame(tick); return; }
      trail(ev);
      dot.setAttribute('cx', -20);
      done();
    };
    raf = requestAnimationFrame(tick);
  }

  function stepOnce(after) {
    if (cur >= scen.events.length) { after?.(); return; }
    const ev = scen.events[cur];
    cur += 1;
    renderLog();
    renderTimeline();
    count.textContent = `封包 ${cur}／${scen.events.length}`;
    animateEvent(ev, () => {
      if (cur >= scen.events.length) { drawBase(); for (const x of scen.events) trail(x); renderOut(); stop(); }
      after?.();
    });
  }

  function play() {
    stop();
    if (cur >= scen.events.length) { cur = 0; renderStatic(); }
    setPlayBtn(true);
    const loop = () => { timer = setTimeout(() => stepOnce(() => { if (timer && cur < scen.events.length) loop(); }), 150); };
    loop();
  }

  function select(sc) {
    stop();
    cancelAnimationFrame(raf);
    scen = sc;
    cur = 0;
    ctx.state.set('scen', sc.id);
    btns.forEach((b, i) => b.setAttribute('aria-pressed', String(SCENARIOS[i] === sc)));
    renderStatic();
    renderQuiz();
  }

  btnPlay.addEventListener('click', () => { if (timer) stop(); else play(); }, { signal: ctx.signal });
  btnNext.addEventListener('click', () => { stop(); cancelAnimationFrame(raf); renderStatic(); stepOnce(); }, { signal: ctx.signal });
  btnAll.addEventListener('click', () => { stop(); cancelAnimationFrame(raf); cur = scen.events.length; renderStatic(); }, { signal: ctx.signal });

  const offResize = ctx.onResize(({ width }) => {
    const n = width < 520;
    if (n !== narrow) { narrow = n; cancelAnimationFrame(raf); renderStatic(); }
  });

  // 考考我模式：一開始就出題（預設從 ① 開始）；直接看模式：顯示完整路徑
  if (mode === 'quiz' && scen.id === 'ok') scen = SCENARIOS[1];
  select(scen);
  if (mode === 'watch') { cur = scen.events.length; renderStatic(); }

  return () => { stop(); cancelAnimationFrame(raf); offResize(); };
}
