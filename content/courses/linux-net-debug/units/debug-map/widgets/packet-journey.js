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
.pj-lanlabel { fill: var(--ac-fg-subtle); font-size: 12px; font-family: var(--ac-font-mono); }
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

const SCENARIOS = [
  {
    id: 'ok', label: '一切正常', step: 1, fault: null, layer: '—', tool: '—',
    events: [...DNS_OK, ...SYN_IN, ok('W', 'R', 'SYN-ACK', 'tcp'), ok('R', 'C', 'router 轉送 SYN-ACK', 'tcp'),
      ok('C', 'R', 'ACK，接著送出 GET / HTTP/1.1', 'http'), ok('R', 'W', 'router 轉送請求', 'http'),
      ok('W', 'R', 'HTTP/1.1 200 OK', 'http'), ok('R', 'C', 'router 轉送回應', 'http')],
    explain: '名稱解析 → 三向交握 → 請求 → 回應。來回各經過 router 一次。每一種故障，都是這串事件裡的某一格斷掉。',
  },
  {
    id: 'link', label: '① 網卡關閉', step: 3, fault: 2, layer: '介面', tool: '`ip -br link`', bad: 'C',
    events: [{ from: 'C', to: 'R', text: 'DNS 查詢送不出去：eth0 是 DOWN', kind: 'bad', stop: 0.12 }],
    explain: 'curl 說「Could not resolve host」，看起來是 DNS 的問題；其實連 DNS 查詢都出不了網卡。**錯誤訊息只告訴你第一個失敗的步驟，不一定是根因**——所以要由下往上查。',
  },
  {
    id: 'gw', label: '② 閘道寫錯', step: 5, fault: 4, layer: '路由', tool: '`ip route`、`ip neigh`', bad: 'C',
    events: [...DNS_OK, { from: 'C', to: 'R', text: 'SYN 要先交給閘道 192.168.77.253，但 ARP 問不到它的 MAC', kind: 'bad', stop: 0.4 }],
    explain: 'DNS 伺服器就在同一個網段，不需要閘道，所以名稱解析正常。要連 192.168.88.20 時得把封包交給「預設閘道」，但 192.168.77.253 不存在，ARP 問了約 3 秒沒人回答，curl 放棄（3071 ms）。',
  },
  {
    id: 'dns', label: '③ DNS 指錯', step: 7, fault: 6, layer: 'DNS', tool: '`cat /etc/resolv.conf`、`dig`', bad: 'C',
    events: [{ from: 'C', to: 'R', text: 'DNS 查詢送往 192.168.77.53——那裡沒有任何機器', kind: 'bad', stop: 0.45 }],
    explain: '查詢送出去了但沒有回音，curl 在 5 秒後放棄：`Resolving timed out`。後面的 TCP、HTTP 根本還沒開始。',
  },
  {
    id: 'svc', label: '④ 服務沒開', step: 9, fault: 8, layer: '連線與埠', tool: 'web 上 `ss -tlnp`', bad: 'W',
    events: [...DNS_OK, ...SYN_IN, ok('W', 'R', 'RST：80 埠沒有程式在聽', 'rst'), ok('R', 'C', 'router 轉送 RST', 'rst')],
    explain: 'SYN 一路到了 web，web 的核心發現 80 埠沒人在聽，立刻回 RST。**0 ms 就失敗＝對方明確拒絕**，表示網路是通的，問題在服務本身。',
  },
  {
    id: 'fw', label: '⑤ 防火牆丟包', step: 11, fault: 10, layer: '連線與埠', tool: '`nc -zv -w 3`、web 上 `iptables -L -n`', bad: 'W',
    events: [...DNS_OK, ...SYN_IN, { from: 'W', to: 'W', text: 'iptables 把 SYN 默默丟掉，不回任何東西', kind: 'bad', stop: 0 },
      ok('C', 'R', '等不到回應，重送 SYN', 'tcp'), ok('R', 'W', 'router 轉送 SYN', 'tcp'),
      { from: 'W', to: 'W', text: '又被丟掉……直到 5 秒逾時', kind: 'bad', stop: 0 }],
    explain: '防火牆 DROP 不回任何訊息，用戶端只能一直重送 SYN 直到逾時：`Timeout was reached`。**「拒絕」很快、「逾時」很慢**，這是區分服務沒開與被擋的第一個線索。',
  },
  {
    id: 'ret', label: '⑥ 回程路由不見', step: 13, fault: 12, layer: '路由（對方）', tool: 'web 上 `ip route get 192.168.77.10`', bad: 'W',
    events: [...DNS_OK, ...SYN_IN, { from: 'W', to: 'R', text: 'web 想回 SYN-ACK，卻沒有路由回 192.168.77.0/24', kind: 'bad', stop: 0.1 },
      ok('C', 'R', '等不到回應，重送 SYN', 'tcp'), ok('R', 'W', 'router 轉送 SYN', 'tcp'),
      { from: 'W', to: 'R', text: '還是回不去……直到 5 秒逾時', kind: 'bad', stop: 0.1 }],
    explain: '用戶端看到的和 ⑤ **一字不差**（都是 5002 ms 逾時）。只在 client 上查不出差別：要到 web 上看路由，或用 tcpdump 看 SYN 有沒有到、SYN-ACK 有沒有出去。',
  },
  {
    id: 'slow', label: '⑦ 延遲 300ms', step: 15, fault: 14, layer: '效能', tool: '`ping`、`curl -w` 計時', bad: null,
    events: [...DNS_OK, ok('C', 'R', 'SYN', 'tcp'), { ...ok('R', 'W', 'router 轉送 SYN（這一段慢 300ms）', 'tcp'), slow: true },
      ok('W', 'R', 'SYN-ACK', 'tcp'), ok('R', 'C', 'router 轉送 SYN-ACK', 'tcp'),
      ok('C', 'R', 'ACK，接著送出 GET', 'http'), { ...ok('R', 'W', 'router 轉送請求（又慢 300ms）', 'http'), slow: true },
      ok('W', 'R', 'HTTP/1.1 200 OK', 'http'), ok('R', 'C', 'router 轉送回應', 'http')],
    explain: '連得上，只是慢：總耗時 0.60 秒≈交握一趟＋請求一趟，每趟多 300ms。「慢」也是網路問題，要用計時資料而不是「感覺」來判斷。',
  },
];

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
    b.addEventListener('click', () => { select(sc); play(); }, { signal: ctx.signal });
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
  el.append(h('div', { class: 'pj' }, scenBox, h('div', { class: 'pj-bar' }, btnPlay, btnNext, btnAll, count), stage, log, outBox));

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
    const off = narrow ? [52, 4] : [0, -42];
    svg.append(s('text', { class: 'pj-lanlabel', x: l1[0] + off[0], y: l1[1] + off[1], 'text-anchor': 'middle' }, 'lan 192.168.77.0/24'));
    svg.append(s('text', { class: 'pj-lanlabel', x: l2[0] + off[0], y: l2[1] + off[1], 'text-anchor': 'middle' }, 'dmz 192.168.88.0/24'));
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
  }

  btnPlay.addEventListener('click', () => { if (timer) stop(); else play(); }, { signal: ctx.signal });
  btnNext.addEventListener('click', () => { stop(); cancelAnimationFrame(raf); renderStatic(); stepOnce(); }, { signal: ctx.signal });
  btnAll.addEventListener('click', () => { stop(); cancelAnimationFrame(raf); cur = scen.events.length; renderStatic(); }, { signal: ctx.signal });

  const offResize = ctx.onResize(({ width }) => {
    const n = width < 520;
    if (n !== narrow) { narrow = n; cancelAnimationFrame(raf); renderStatic(); }
  });

  select(scen);
  // 一開始直接顯示完整路徑，讓讀者先看到全貌
  cur = scen.events.length;
  renderStatic();

  return () => { stop(); cancelAnimationFrame(raf); offResize(); };
}
