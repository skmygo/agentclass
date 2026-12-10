// DNS 服務停了：dig、getent、curl 各等了多久。讀 runs/dns-stopped.json：每個工具都用 watch53 包著跑，
// 輸出裡有工具自己的訊息、結束碼與耗時，以及 client 上 tcpdump 錄到的每個 DNS 查詢與 ICMP「port unreachable」。
// 讀者先猜每個工具「立刻結束」還是「等約 5 秒」，再照真實時間播放三條時間軸：沒有收到 ICMP 的查詢畫成橘色的等待段。
const CSS = `
.dr { display: grid; gap: .8rem; }
.dr :is(button):focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.dr-q { margin: 0; font-size: .95rem; font-weight: 700; }
.dr-pred { display: grid; gap: .45rem; }
.dr-pred > div { display: grid; grid-template-columns: 11.5em minmax(0, 1fr); gap: .5rem; align-items: center; }
.dr.is-narrow .dr-pred > div { grid-template-columns: minmax(0, 1fr); gap: .25rem; }
.dr-pred code, .dr-lane code, .dr-sum code { font-family: var(--ac-font-mono); font-size: .86em; overflow-wrap: anywhere; }
.dr-bar { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
.dr-bar .ac-btn { min-height: 38px; }
.dr-clock { margin-left: auto; font-family: var(--ac-font-mono); font-variant-numeric: tabular-nums; font-size: .95rem; font-weight: 700; color: var(--ac-accent); }
.dr-lanes { display: grid; gap: .9rem; }
.dr-lane { display: grid; gap: .3rem; }
.dr-head { display: flex; flex-wrap: wrap; gap: .3rem .6rem; align-items: baseline; font-size: .88rem; }
.dr-head b { font-family: var(--ac-font-mono); font-size: .86rem; }
.dr-res { margin-left: auto; font-size: .82rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.dr-res.is-fast { color: var(--ac-ok); }
.dr-res.is-slow { color: var(--ac-warn); }
.dr-track { position: relative; height: 40px; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); overflow: hidden; }
.dr-fill { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: var(--ac-accent-soft); }
.dr-grid { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--ac-border); }
.dr-wait { position: absolute; top: 15px; height: 10px; border-radius: 3px; background: repeating-linear-gradient(90deg, var(--ac-warn) 0 6px, transparent 6px 10px); opacity: .9; }
.dr-ev { position: absolute; top: 6px; transform: translateX(-50%); display: flex; gap: 2px; align-items: center; font-family: var(--ac-font-mono); font-size: 12px;
  line-height: 1; padding: 3px 4px; border-radius: 4px; background: var(--ac-bg); border: 1px solid var(--ac-border-strong); color: var(--ac-fg); white-space: nowrap; }
.dr-ev[hidden], .dr-wait[hidden], .dr-end[hidden] { display: none; }
.dr-ev.is-first { transform: none; left: 3px !important; }
.dr-ev .q { color: var(--ac-accent); font-weight: 700; }
.dr-ev .x { color: var(--ac-danger); font-weight: 700; }
.dr-ev .s { color: var(--ac-warn); font-weight: 700; }
.dr-end { position: absolute; top: 0; bottom: 0; width: 3px; margin-left: -1px; background: var(--ac-fg); }
.dr-axis { position: relative; height: 1.1rem; font-size: .72rem; color: var(--ac-fg-subtle); font-variant-numeric: tabular-nums; }
.dr-axis span { position: absolute; transform: translateX(-50%); }
.dr-axis span:first-child { transform: none; }
.dr-msg { margin: 0; font-family: var(--ac-font-mono); font-size: .78rem; line-height: 1.5; color: var(--ac-fg-muted); white-space: pre-wrap; overflow-wrap: anywhere; }
.dr-sum { margin: 0; font-size: .86rem; line-height: 1.65; }
.dr-legend { display: flex; flex-wrap: wrap; gap: .3rem .9rem; margin: 0; padding: 0; list-style: none; font-size: .78rem; color: var(--ac-fg-muted); }
.dr-legend b { font-family: var(--ac-font-mono); }
.dr-legend .q { color: var(--ac-accent); } .dr-legend .x { color: var(--ac-danger); } .dr-legend .s { color: var(--ac-warn); }
.dr details summary { cursor: pointer; font-size: .82rem; color: var(--ac-fg-muted); min-height: 32px; display: flex; align-items: center; }
`;

const SCEN = {
  solo: { label: '三個工具分開跑（每次間隔 8 秒）', lanes: [
    { id: 'dig', step: 3, nstat: 4, tool: 'dig +short web.lab' },
    { id: 'getent', step: 5, nstat: 6, tool: 'getent hosts web.lab' },
    { id: 'curl', step: 7, nstat: 8, tool: 'curl --connect-timeout 5' },
  ] },
  burst: { label: '連續跑 3 次 dig', lanes: [
    { id: 'dig3', step: 9, nstat: 10, tool: 'dig ×3（連續）' },
  ] },
};
const WHY = {
  dig: 'dig 只送 1 個查詢（最多試 3 次），每次都在 1 毫秒內收到 ICMP，立刻知道「拒絕連線」。',
  getent: '照 search 清單問 `web.lab` 與 `web.lab.lab`，AAAA 與 A 各問、收到拒絕再試一次。前 6 個查詢都立刻收到 ICMP；第 7 個（`A? web.lab.lab`）沒有回音，glibc 只能等滿 5 秒再重送，這次才收到拒絕。',
  curl: 'curl 呼叫 getaddrinfo，同時問 A 與 AAAA、也照 search 清單，一樣送出 8 個查詢。最後 2 個沒有回音；glibc 還在等，curl 自己的 `--connect-timeout 5` 先到，印出 `Resolving timed out`。',
  dig3: '3 次 dig 一共 9 個查詢。前 6 個都立刻收到 ICMP；第 7 個沒有回音，第三次 dig 等滿 5 秒、印出 `timed out`，重試的那兩次才又收到拒絕。',
};

/** 解析 watch53 的輸出：工具訊息、結束碼、耗時（ms）、封包 [{t, kind:'q'|'icmp', type, name, silent}] */
export function parseWatch(output) {
  const text = String(output || '');
  const cut = text.indexOf('== 結束碼');
  const msg = (cut >= 0 ? text.slice(0, cut) : '').trim();
  const m = text.match(/== 結束碼 (\d+)，耗時 (\d+) ms/);
  const pk = [];
  text.split('\n').forEach((line) => {
    const t = line.match(/^\s*(\d\d):(\d\d):(\d\d(?:\.\d+)?) IP /);
    if (!t) return;
    const sec = Number(t[1]) * 3600 + Number(t[2]) * 60 + Number(t[3]);
    if (/ ICMP /.test(line)) { pk.push({ t: sec, kind: 'icmp' }); return; }
    const q = line.match(/: \d+\+ (?:\[1au\] )?(A|AAAA)\? (\S+) /);
    if (q) pk.push({ t: sec, kind: 'q', type: q[1], name: q[2] });
  });
  // ICMP 配到它前面最近一個還沒配對的查詢
  const open = [];
  pk.forEach((p) => {
    if (p.kind === 'q') { p.silent = true; open.push(p); }
    else { const q = open.pop(); if (q) { q.silent = false; p.of = q; } }
  });
  return { msg, exit: m ? Number(m[1]) : null, ms: m ? Number(m[2]) : null, packets: pk };
}

export async function mount(el, ctx) {
  const { h, choiceGroup, runStep, note, inlineMd, outputLines, term } = ctx.lib;
  ctx.css(CSS);
  const run = await ctx.runs('dns-stopped');
  const st = ctx.persist('pred', { default: { scen: 'solo', pred: {}, done: {} }, validate: (v) => v && SCEN[v.scen] && typeof v.pred === 'object', version: 1 });
  let s = st.get();
  let raf = 0;

  const root = h('div', { class: 'dr' });
  const scenPick = choiceGroup(Object.entries(SCEN).map(([id, x]) => ({ id, label: x.label })), {
    label: '情境', value: s.scen, variant: 'seg', onChange: (id) => { s = { ...s, scen: id }; st.set(s); build(); },
  });
  const body = h('div', { class: 'dr' });
  root.append(scenPick.el, body);
  el.append(root);
  ctx.onResize(({ width }) => root.classList.toggle('is-narrow', width < 560));
  ctx.signal.addEventListener('abort', () => cancelAnimationFrame(raf));

  function lanesData() {
    return SCEN[s.scen].lanes.map((l) => {
      const step = runStep(run, l.step);
      const p = parseWatch(step?.output);
      const ns = outputLines(runStep(run, l.nstat)?.output || '').join('\n');
      const sent = Number((ns.match(/IcmpOutDestUnreachs\s+(\d+)/) || [])[1] || 0);
      const limited = Number((ns.match(/IcmpOutRateLimitHost\s+(\d+)/) || [])[1] || 0);
      return { ...l, step, ...p, sent, limited };
    });
  }

  function build() {
    cancelAnimationFrame(raf);
    const lanes = lanesData();
    const pred = s.pred[s.scen] || {};
    const done = !!s.done[s.scen];
    const maxMs = Math.max(...lanes.map((l) => l.ms || 0));
    const span = Math.max(1000, Math.ceil((maxMs + 300) / 1000) * 1000); // 毫秒
    const pct = (ms) => `${Math.min(100, (ms / span) * 100)}%`;

    const predBox = h('div', { class: 'dr-pred' }, lanes.map((l) => {
      const g = choiceGroup([{ id: 'fast', label: '立刻結束' }, { id: 'slow', label: '等約 5 秒' }], {
        label: `${l.tool} 的猜測`, value: pred[l.id] || null, variant: 'seg',
        onChange: (id) => { s = { ...s, pred: { ...s.pred, [s.scen]: { ...(s.pred[s.scen] || {}), [l.id]: id } } }; st.set(s); goBtn.disabled = !ready(); },
      });
      return h('div', {}, h('code', {}, l.tool), g.el);
    }));
    const ready = () => lanes.every((l) => (s.pred[s.scen] || {})[l.id]);
    const goBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', disabled: !ready() }, '照真實時間播放');
    const skipBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost', hidden: true }, '直接跳到結束');
    const againBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost', hidden: !done }, '重新猜');
    const clock = h('span', { class: 'dr-clock', 'aria-hidden': 'true' }, '0.000 s');

    const views = lanes.map((l) => {
      const track = h('div', { class: 'dr-track', role: 'img', 'aria-label': `${l.tool} 的時間軸` });
      const fill = h('div', { class: 'dr-fill' });
      track.append(fill);
      for (let k = 1; k * 1000 < span; k++) track.append(h('div', { class: 'dr-grid', style: { left: pct(k * 1000) } }));
      // 事件：1 毫秒內的封包合成一顆「↑n ✗m」，之後的封包各自一顆
      const groups = [];
      l.packets.forEach((p) => {
        const ms = p.t * 1000;
        const g = groups.find((x) => Math.abs(x.ms - ms) < 50);
        if (g) g.items.push(p); else groups.push({ ms, items: [p] });
      });
      const evs = groups.map((g, gi) => {
        const q = g.items.filter((p) => p.kind === 'q').length;
        const x = g.items.filter((p) => p.kind === 'icmp').length;
        const sil = g.items.filter((p) => p.kind === 'q' && p.silent).length;
        const e = h('div', { class: `dr-ev${gi === 0 ? ' is-first' : ''}`, style: { left: pct(g.ms) }, hidden: true },
          h('span', { class: 'q' }, `↑${q}`), x ? h('span', { class: 'x' }, `✗${x}`) : null, sil ? h('span', { class: 's' }, `…${sil}`) : null);
        e.dataset.ms = g.ms;
        return e;
      });
      // 等待段：沒有回音的查詢，從送出到下一個事件（重送）或工具結束
      const waits = [];
      groups.forEach((g, gi) => {
        if (!g.items.some((p) => p.kind === 'q' && p.silent)) return;
        const until = gi + 1 < groups.length ? groups[gi + 1].ms : l.ms;
        const w = h('div', { class: 'dr-wait', style: { left: pct(g.ms + span * 0.03), width: `calc(${pct(until - g.ms)} - 3%)` }, hidden: true });
        w.dataset.ms = g.ms; w.dataset.until = until;
        waits.push(w);
      });
      const end = h('div', { class: 'dr-end', style: { left: pct(l.ms) }, hidden: true });
      track.append(...waits, ...evs, end);
      const res = h('span', { class: 'dr-res' });
      const msg = h('p', { class: 'dr-msg', hidden: true }, l.msg || '（沒有輸出）');
      const qn = l.packets.filter((p) => p.kind === 'q').length;
      const xn = l.packets.filter((p) => p.kind === 'icmp').length;
      const sum = h('p', { class: 'dr-sum', hidden: true, html: inlineMd(`${WHY[l.id]}　**封包：**送出 ${qn} 個查詢、收到 ${xn} 個 ICMP。**router 的計數器：**送出 ICMP ${l.sent} 個、因限速沒送 \`IcmpOutRateLimitHost\` ${l.limited} 個。`) });
      const raw = h('details', {}, h('summary', {}, '看這一步的完整真機輸出'), term([{ cmd: l.step.cmd, prompt: 'client$' }, { out: l.step.output }], { maxHeight: 320 }));
      const axis = h('div', { class: 'dr-axis', 'aria-hidden': 'true' }, Array.from({ length: span / 1000 + 1 }, (_, k) => h('span', { style: { left: pct(k * 1000) } }, `${k}s`)).filter((_, k) => k * 1000 < span || k === 0));
      const lane = h('div', { class: 'dr-lane' }, h('div', { class: 'dr-head' }, h('b', {}, l.tool), res), track, axis, msg, sum, raw);
      return { l, lane, fill, evs, waits, end, res, msg, sum };
    });

    const fb = note({ tone: 'info', html: '' });
    fb.hidden = true;

    function paint(now, final) {
      clock.textContent = `${(now / 1000).toFixed(3)} s`;
      views.forEach((v) => {
        const fin = now >= v.l.ms;
        v.fill.style.width = pct(Math.min(now, v.l.ms));
        v.evs.forEach((e) => { e.hidden = Number(e.dataset.ms) > now; });
        v.waits.forEach((w) => {
          const from = Number(w.dataset.ms);
          w.hidden = from > now;
          if (!w.hidden) w.style.width = `calc(${pct(Math.min(now, Number(w.dataset.until)) - from)} - 3%)`;
        });
        v.end.hidden = !fin;
        v.msg.hidden = !fin;
        v.sum.hidden = !fin || !final;
        v.res.textContent = fin ? `結束碼 ${v.l.exit}，${v.l.ms < 1000 ? `${v.l.ms} ms` : `${(v.l.ms / 1000).toFixed(2)} 秒`}` : '';
        v.res.className = `dr-res ${fin ? (v.l.ms < 1000 ? 'is-fast' : 'is-slow') : ''}`;
      });
      if (final) {
        const p = s.pred[s.scen] || {};
        const hits = views.filter((v) => (v.l.ms < 1000 ? 'fast' : 'slow') === p[v.l.id]).length;
        fb.hidden = false;
        fb.say(inlineMd(`你猜中 **${hits}／${views.length}**。同一個故障（53 埠沒人聽），差別不在網路，而在**每個工具送出幾個查詢**：router 對同一台主機一口氣最多回 6 個 ICMP，之後每秒只補 1 個（核心的 \`icmp_ratelimit\`）。沒拿到 ICMP 的查詢，對工具來說就跟逾時一樣，只能等。`), hits === views.length ? 'ok' : 'warn');
      }
    }

    function play() {
      s = { ...s, done: { ...s.done, [s.scen]: true } };
      st.set(s);
      goBtn.hidden = true; skipBtn.hidden = false; againBtn.hidden = true;
      predBox.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      if (ctx.reducedMotion) { finish(); return; }
      const t0 = performance.now();
      const loop = (t) => {
        const now = t - t0;
        if (now >= maxMs) { finish(); return; }
        paint(now, false);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }
    function finish() {
      cancelAnimationFrame(raf);
      skipBtn.hidden = true; goBtn.hidden = true; againBtn.hidden = false;
      predBox.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      paint(maxMs, true);
    }
    goBtn.addEventListener('click', play);
    skipBtn.addEventListener('click', finish);
    againBtn.addEventListener('click', () => {
      const d = { ...s.done }; delete d[s.scen];
      const pr = { ...s.pred }; delete pr[s.scen];
      s = { ...s, done: d, pred: pr }; st.set(s); build();
    });

    const legend = h('ul', { class: 'dr-legend' },
      h('li', {}, h('b', { class: 'q' }, '↑n'), ' 送出 n 個 DNS 查詢'),
      h('li', {}, h('b', { class: 'x' }, '✗n'), ' 收到 n 個 ICMP「port unreachable」'),
      h('li', {}, h('b', { class: 's' }, '…n'), ' n 個查詢沒有回音（橘色虛線＝在等）'));
    body.replaceChildren(
      h('p', { class: 'dr-q' }, 'router 上的 dnsmasq 停了。先猜：每個指令會立刻結束，還是要等約 5 秒？'),
      predBox, h('div', { class: 'dr-bar' }, goBtn, skipBtn, againBtn, clock), legend,
      h('div', { class: 'dr-lanes' }, views.map((v) => v.lane)), fb);
    if (done) finish(); else paint(0, false);
  }

  build();
}
