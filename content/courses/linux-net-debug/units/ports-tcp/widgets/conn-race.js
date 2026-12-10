// 連線計時賽：選一種故障，先猜 `nc -zv -w 3 web.lab 80` 會「連上／立刻被拒絕／等到逾時」，
// 再照真實時間跑計時條，封包（SYN、SYN-ACK、RST、ICMP、重送的 SYN）在它真正出現的時間點冒出來。
// 資料是 runs/race.json：每種故障都用 watch80 包著 nc 跑，輸出裡有 nc 的訊息、耗時與 client 上錄到的封包。
const CSS = `
.cr { display: grid; gap: .75rem; }
.cr :is(button):focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.cr-lbl { margin: 0 0 .3rem; font-size: .8rem; font-weight: 700; color: var(--ac-fg-muted); }
.cr code { font-family: var(--ac-font-mono); font-size: .86em; overflow-wrap: anywhere; }
.cr-q { margin: 0; font-size: .95rem; font-weight: 700; }
.cr-bar { display: flex; flex-wrap: wrap; gap: .45rem; align-items: center; }
.cr-bar .ac-btn { min-height: 38px; }
.cr-clock { margin-left: auto; font-family: var(--ac-font-mono); font-size: 1.25rem; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--ac-accent); }
.cr-track { position: relative; height: 46px; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); overflow: hidden; }
.cr-fill { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: var(--ac-accent-soft); }
.cr-fill.is-bad { background: var(--ac-danger-soft); } .cr-fill.is-warn { background: var(--ac-warn-soft); } .cr-fill.is-ok { background: var(--ac-ok-soft); }
.cr-grid { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--ac-border); }
.cr-limit { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--ac-warn); }
.cr-pin { position: absolute; top: 5px; transform: translateX(-50%); padding: 2px 5px; border-radius: 4px; font-family: var(--ac-font-mono); font-size: 12px; line-height: 1.3;
  border: 1px solid var(--ac-border-strong); background: var(--ac-bg); color: var(--ac-fg); white-space: nowrap; }
.cr-pin.is-first { transform: none; left: 3px !important; }
.cr-pin.is-in { top: 24px; }
.cr-pin.k-rst, .cr-pin.k-icmp { color: var(--ac-danger); border-color: var(--ac-danger); }
.cr-pin.k-synack { color: var(--ac-ok); border-color: var(--ac-ok); }
.cr-pin.k-retry { color: var(--ac-warn); border-color: var(--ac-warn); }
.cr-pin[hidden] { display: none; }
.cr-axis { position: relative; height: 1.1rem; font-size: .72rem; color: var(--ac-fg-subtle); font-variant-numeric: tabular-nums; }
.cr-axis span { position: absolute; transform: translateX(-50%); }
.cr-axis span:first-child { transform: none; }
.cr-log { display: grid; gap: .2rem; margin: 0; padding: 0; list-style: none; font-size: .84rem; }
.cr-log li { display: grid; grid-template-columns: 5.2em 2.2em minmax(0, 1fr); gap: .35rem; align-items: baseline; padding: .2rem .4rem; border-radius: 4px; }
.cr-log li[hidden] { display: none; }
.cr-log .t { font-family: var(--ac-font-mono); font-variant-numeric: tabular-nums; color: var(--ac-fg-muted); font-size: .8rem; }
.cr-log .d { font-family: var(--ac-font-mono); font-weight: 700; }
.cr-log li.k-rst, .cr-log li.k-icmp { background: var(--ac-danger-soft); }
.cr-log li.k-retry { background: var(--ac-warn-soft); }
.cr-log li.k-synack { background: var(--ac-ok-soft); }
.cr-log li.is-wait { color: var(--ac-fg-muted); font-style: italic; }
.cr-board { width: 100%; border-collapse: collapse; font-size: .82rem; }
.cr-board th, .cr-board td { padding: .3rem .35rem; border-bottom: 1px solid var(--ac-border); text-align: left; vertical-align: top; }
.cr-board th { font-size: .76rem; color: var(--ac-fg-muted); }
.cr-board td.num { font-family: var(--ac-font-mono); font-variant-numeric: tabular-nums; text-align: right; white-space: nowrap; }
.cr details summary { cursor: pointer; font-size: .82rem; color: var(--ac-fg-muted); min-height: 32px; display: flex; align-items: center; }
`;

const FAULTS = [
  { id: 'ok', label: '一切正常', step: 2, fix: null, ans: 'ok',
    why: '三向交握完成（SYN → SYN-ACK → ACK），`nc -z` 確認連得上就送 FIN 關閉。' },
  { id: 'stopped', label: 'nginx 停了', step: 4, fix: 3, ans: 'refused',
    why: 'SYN 到了 web，80 埠沒有程式在聽，**核心**立刻回 `[R.]`（RST）。拒絕＝封包有到、對方明確說不。' },
  { id: 'drop', label: '防火牆 DROP', step: 6, fix: 5, ans: 'timeout',
    why: 'SYN 被防火牆默默丟掉，什麼都沒回來。client 以為封包掉了，約每秒重送一次（同一個 seq），`-w 3` 到了才放棄。' },
  { id: 'reject', label: '防火牆 REJECT', step: 8, fix: 7, ans: 'refused',
    why: '防火牆代替回覆 ICMP「port unreachable」，nc 一樣印 `Connection refused`——訊息和「nginx 停了」一字不差，但封包是 ICMP、不是 RST。' },
  { id: 'return', label: '回程路由不見', step: 10, fix: 9, ans: 'timeout',
    why: 'SYN 其實到了 web，web 也想回 SYN-ACK，但它沒有路由回 192.168.77.10，回覆送不出去。從 client 看和 DROP 一模一樣：只有自己的 SYN。' },
];
const ANS = [
  { id: 'ok', label: '連上了' },
  { id: 'refused', label: '立刻被拒絕' },
  { id: 'timeout', label: '等到 3 秒逾時' },
];

/** 解析 watch80 的輸出：{msg, exit, ms, packets: [{t(ms), dir:'out'|'in', kind, text}]} */
export function parseWatch80(output) {
  const text = String(output || '');
  const cut = text.indexOf('== 結束碼');
  const msg = (cut >= 0 ? text.slice(0, cut) : '').trim();
  const m = text.match(/== 結束碼 (\d+)，耗時 (\d+) ms/);
  const packets = [];
  let lastSyn = null;
  text.split('\n').forEach((line) => {
    const t = line.match(/^\s*(\d\d):(\d\d):(\d\d(?:\.\d+)?) IP (\S+) > (\S+?):? (.*)$/);
    if (!t) return;
    const ms = (Number(t[1]) * 3600 + Number(t[2]) * 60 + Number(t[3])) * 1000;
    const dir = t[4].startsWith('192.168.77.10') ? 'out' : 'in';
    const rest = t[6];
    let kind = 'other';
    let label = '';
    if (/ICMP .*unreachable/.test(line)) { kind = 'icmp'; label = 'ICMP port unreachable'; }
    else {
      const f = (rest.match(/Flags \[([^\]]+)\]/) || [])[1] || '';
      const seq = (rest.match(/seq (\d+)/) || [])[1];
      if (f === 'S') { kind = lastSyn === seq ? 'retry' : 'syn'; label = kind === 'retry' ? `SYN（重送，seq 不變）` : 'SYN'; lastSyn = seq; }
      else if (f === 'S.') { kind = 'synack'; label = 'SYN-ACK'; }
      else if (f === 'R.' || f === 'R') { kind = 'rst'; label = 'RST'; }
      else if (f === 'F.') { kind = 'fin'; label = 'FIN'; }
      else if (f === '.') { kind = 'ack'; label = 'ACK'; }
      else label = `[${f}]`;
    }
    packets.push({ t: ms, dir, kind, label, line: line.trim() });
  });
  return { msg, exit: m ? Number(m[1]) : null, ms: m ? Number(m[2]) : null, packets };
}

const fmt = (ms) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} 秒`);

export async function mount(el, ctx) {
  const { h, choiceGroup, runStep, termFromStep, term, inlineMd, note } = ctx.lib;
  ctx.css(CSS);
  const run = await ctx.runs('race');
  const data = Object.fromEntries(FAULTS.map((f) => [f.id, { ...f, ...parseWatch80(runStep(run, f.step)?.output), step: runStep(run, f.step), fixStep: f.fix ? runStep(run, f.fix) : null }]));
  const st = ctx.persist('race', { default: { fault: 'stopped', pred: {}, done: {} }, validate: (v) => v && data[v.fault] && typeof v.pred === 'object' && typeof v.done === 'object', version: 1 });
  let s = st.get();
  let raf = 0;
  ctx.signal.addEventListener('abort', () => cancelAnimationFrame(raf));

  const root = h('div', { class: 'cr' });
  const pick = choiceGroup(FAULTS.map((f) => ({ id: f.id, label: f.label, badge: s.done[f.id] ? '✓' : null })), {
    label: '故障', value: s.fault, onChange: (id) => { if (!id) return; s = { ...s, fault: id }; st.set(s); build(); },
  });
  const body = h('div', { class: 'cr' });
  root.append(h('div', {}, h('p', { class: 'cr-lbl' }, '1. 選一種故障'), pick.el), body);
  el.append(root);

  const SPAN = 3500;
  const pct = (ms) => `${Math.min(100, (ms / SPAN) * 100)}%`;

  function build() {
    cancelAnimationFrame(raf);
    const d = data[s.fault];
    const pred = s.pred[s.fault] || null;
    const done = !!s.done[s.fault];

    const setup = d.fixStep
      ? h('div', {}, h('p', { class: 'cr-lbl' }, '在 web 上製造故障（真機）'), termFromStep(d.fixStep, { prompt: 'web#' }))
      : h('p', { class: 'cr-lbl' }, '沒有故障：nginx 在聽 80 埠、沒有防火牆規則、路由都正常。');

    const predPick = choiceGroup(ANS, {
      label: '你的猜測', value: pred, onChange: (id) => { s = { ...s, pred: { ...s.pred, [s.fault]: id } }; st.set(s); go.disabled = !id; },
    });
    const go = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', disabled: !pred }, h('code', {}, 'nc -zv -w 3 web.lab 80'), '　執行');
    const skip = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost', hidden: true }, '直接看結果');
    const again = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost', hidden: !done }, '重新猜');
    const clock = h('span', { class: 'cr-clock', 'aria-hidden': 'true' }, '0.000 s');

    const fill = h('div', { class: 'cr-fill' });
    const track = h('div', { class: 'cr-track', role: 'img', 'aria-label': '連線計時條：0 到 3.5 秒' }, fill);
    for (let k = 1; k * 1000 < SPAN; k++) track.append(h('div', { class: 'cr-grid', style: { left: pct(k * 1000) } }));
    track.append(h('div', { class: 'cr-limit', style: { left: pct(3000) }, title: 'nc -w 3 的上限' }));
    const pins = d.packets.filter((p) => p.kind !== 'ack' && p.kind !== 'fin').map((p, i) => {
      const pin = h('span', { class: `cr-pin k-${p.kind}${p.dir === 'in' ? ' is-in' : ''}${p.t < 60 ? ' is-first' : ''}`, style: { left: pct(p.t) }, hidden: true },
        `${p.dir === 'out' ? '→' : '←'} ${p.kind === 'retry' ? 'SYN' : p.label.replace('ICMP port unreachable', 'ICMP')}`);
      pin.dataset.t = p.t;
      return pin;
    });
    track.append(...pins);
    const axis = h('div', { class: 'cr-axis', 'aria-hidden': 'true' }, [0, 1, 2, 3].map((k) => h('span', { style: { left: pct(k * 1000) } }, `${k}s`)));

    const log = h('ol', { class: 'cr-log', 'aria-label': '封包紀錄' }, d.packets.map((p) => {
      const li = h('li', { class: `k-${p.kind}`, hidden: true },
        h('span', { class: 't' }, `${(p.t / 1000).toFixed(3)}s`), h('span', { class: 'd' }, p.dir === 'out' ? 'c→w' : 'w→c'), h('span', {}, p.label));
      li.dataset.t = p.t;
      return li;
    }));
    const waitLi = h('li', { class: 'is-wait', hidden: true }, h('span', { class: 't' }, ''), h('span', {}, ''), h('span', {}, '……什麼都沒回來，等待中'));
    log.append(waitLi);

    const result = h('div', { class: 'cr', hidden: true });
    const fb = note({ tone: 'info', html: '' });
    const out = termFromStep({ cmd: 'nc -zv -w 3 web.lab 80', output: d.msg, exit_code: d.exit }, { prompt: 'client$' });
    const raw = h('details', {}, h('summary', {}, '看這一步的完整真機輸出（含 tcpdump）'), term([{ cmd: d.step.cmd, prompt: 'client$' }, { out: d.step.output }], { maxHeight: 300 }));
    result.append(fb, out, raw);

    const board = h('div', {});
    const drawBoard = () => {
      const rows = FAULTS.filter((f) => s.done[f.id]).map((f) => data[f.id]).sort((a, b) => a.ms - b.ms);
      if (!rows.length) { board.replaceChildren(); return; }
      board.replaceChildren(h('p', { class: 'cr-lbl' }, '你跑過的故障（依耗時排序）'), h('table', { class: 'cr-board' },
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, '故障'), h('th', { scope: 'col' }, '結果'), h('th', { scope: 'col' }, '耗時'))),
        h('tbody', {}, rows.map((r) => {
          const hit = s.pred[r.id] === r.ans;
          return h('tr', {}, h('td', {}, r.label, ' ', h('span', { style: { color: hit ? 'var(--ac-ok)' : 'var(--ac-warn)' } }, hit ? '✓' : '✗')),
            h('td', {}, ANS.find((a) => a.id === r.ans).label), h('td', { class: 'num' }, fmt(r.ms)));
        }))));
    };

    function paint(now, final) {
      clock.textContent = `${(Math.max(0, Math.min(now, d.ms)) / 1000).toFixed(3)} s`;
      fill.style.width = pct(Math.max(0, Math.min(now, d.ms)));
      fill.className = `cr-fill${final ? ` is-${d.ans === 'ok' ? 'ok' : d.ans === 'refused' ? 'bad' : 'warn'}` : ''}`;
      pins.forEach((p) => { p.hidden = Number(p.dataset.t) > now; });
      [...log.children].forEach((li) => { if (li !== waitLi) li.hidden = Number(li.dataset.t) > now; });
      const lastPk = Math.max(...d.packets.map((p) => p.t));
      waitLi.hidden = final || now < lastPk + 250 || d.ans !== 'timeout';
      if (!waitLi.hidden) log.append(waitLi);
      if (final) {
        result.hidden = false;
        const hit = pred === d.ans || s.pred[s.fault] === d.ans;
        fb.say(inlineMd(`${hit ? '**猜對了。**' : `**不是「${ANS.find((a) => a.id === s.pred[s.fault])?.label}」。**`}${ANS.find((a) => a.id === d.ans).label}，耗時 **${fmt(d.ms)}**。${d.why}`), hit ? 'ok' : 'warn');
        drawBoard();
      }
    }

    function finish() {
      cancelAnimationFrame(raf);
      go.hidden = true; skip.hidden = true; again.hidden = false;
      predPick.el.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      paint(d.ms, true);
    }
    go.addEventListener('click', () => {
      s = { ...s, done: { ...s.done, [s.fault]: true } };
      st.set(s);
      pick.setItems(FAULTS.map((f) => ({ id: f.id, label: f.label, badge: s.done[f.id] ? '✓' : null })));
      go.hidden = true; skip.hidden = false;
      predPick.el.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      if (ctx.reducedMotion) { finish(); return; }
      const t0 = performance.now();
      const loop = (t) => {
        const now = t - t0;
        if (now >= d.ms) { finish(); return; }
        paint(now, false);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    });
    skip.addEventListener('click', finish);
    again.addEventListener('click', () => {
      const dn = { ...s.done }; delete dn[s.fault];
      const pr = { ...s.pred }; delete pr[s.fault];
      s = { ...s, done: dn, pred: pr }; st.set(s);
      pick.setItems(FAULTS.map((f) => ({ id: f.id, label: f.label, badge: s.done[f.id] ? '✓' : null })));
      pick.set(s.fault);
      build();
    });

    body.replaceChildren(setup,
      h('div', {}, h('p', { class: 'cr-q', html: inlineMd('2. 先猜：在 client 上執行 `nc -zv -w 3 web.lab 80` 會——') }), predPick.el),
      h('div', { class: 'cr-bar' }, go, skip, again, clock),
      h('div', {}, track, axis),
      log, result, board);
    if (done) finish(); else { paint(-1, false); drawBoard(); }
  }

  build();
}
