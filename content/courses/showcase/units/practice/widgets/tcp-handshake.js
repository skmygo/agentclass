// TCP 連線的一生：三向交握 → 傳資料 → 四次揮手。
// 每一步顯示封包的旗標、seq、ack 與兩端的 TCP 狀態；可調整用戶端初始序號（ISN），
// 也可以模擬 SYN-ACK 遺失，看用戶端逾時重送 SYN。序號計算依 RFC 9293。
const CSS = `
.tcp { display: grid; gap: .8rem; }
.tcp-bar { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem .5rem; }
.tcp-bar .ac-btn { min-height: 2.25rem; }
.tcp-bar__count { margin-left: auto; font-size: .8rem; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.tcp-opts { display: flex; flex-wrap: wrap; gap: .5rem 1.2rem; font-size: .85rem; color: var(--ac-fg-muted); align-items: center; }
.tcp-opts label { display: inline-flex; align-items: center; gap: .4rem; }
.tcp-opts input[type="number"] { width: 7.5rem; height: 2rem; padding: 0 .5rem; font: inherit; font-family: var(--ac-font-mono);
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); }
.tcp-opts input[type="checkbox"] { width: 1.05rem; height: 1.05rem; accent-color: var(--ac-accent); }
.tcp-stage { position: relative; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); overflow: hidden; }
.tcp-stage svg { display: block; width: 100%; height: auto; }
.tcp-note { margin: 0; padding: .75rem .9rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; font-size: .92rem; line-height: 1.75; min-height: 4.2em; }
.tcp-note code { font-family: var(--ac-font-mono); font-size: .88em; }
.tcp-fields { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .4rem; margin: 0; }
.tcp-fields div { padding: .4rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); min-width: 0; }
.tcp-fields dt { font-size: .72rem; color: var(--ac-fg-subtle); }
.tcp-fields dd { margin: 0; font-family: var(--ac-font-mono); font-weight: 700; font-size: .9rem; overflow-wrap: anywhere; }
@container (max-width: 460px) { .tcp-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); } .tcp-bar__count { margin-left: 0; width: 100%; } }
`;

const SVG_NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}, text) => {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (text != null) el.textContent = text;
  return el;
};

/** 依 ISN 與是否遺失 SYN-ACK 產生步驟 */
export function buildSteps(isnC, isnS, lose) {
  const req = 78; // GET 請求的位元組數
  const resp = 1200; // 回應的位元組數
  const st = [];
  st.push({ c: 'CLOSED', s: 'LISTEN', note: '伺服器呼叫 `listen()` 在 80 埠等待連線；用戶端還沒有任何連線狀態。' });
  st.push({ from: 'c', flags: 'SYN', seq: isnC, ack: null, len: 0, c: 'SYN_SENT', s: 'LISTEN',
    note: `用戶端送出 **SYN**，帶上自己的初始序號 ISN=${isnC}。SYN 本身佔用一個序號，所以之後的資料從 ${isnC + 1} 開始。` });
  if (lose) {
    st.push({ from: 's', flags: 'SYN+ACK', seq: isnS, ack: isnC + 1, len: 0, lost: true, c: 'SYN_SENT', s: 'SYN_RCVD',
      note: '伺服器回了 **SYN+ACK**，但這個封包在路上遺失了。伺服器進入 SYN_RCVD，用戶端什麼也沒收到。' });
    st.push({ from: 'c', flags: 'SYN', seq: isnC, ack: null, len: 0, retrans: true, c: 'SYN_SENT', s: 'SYN_RCVD',
      note: `用戶端等不到回應，逾時（Linux 初始 RTO 為 1 秒）後**重送同一個 SYN**，序號仍是 ${isnC}。之後的間隔依核心而定：傳統行為是每次加倍（1、2、4、8 秒…，指數退避）；較新的 Linux 核心有 \`tcp_syn_linear_timeouts\`（預設 4），前 4 次重送固定約每 1 秒一次，之後才開始加倍——實測見〈Linux 網路除錯〉課的 ports-tcp 單元。` });
  }
  st.push({ from: 's', flags: 'SYN+ACK', seq: isnS, ack: isnC + 1, len: 0, c: 'SYN_SENT', s: 'SYN_RCVD',
    note: `伺服器回 **SYN+ACK**：自己的 ISN=${isnS}，並用 ack=${isnC + 1} 表示「${isnC} 號之前都收到了，下一個要 ${isnC + 1}」。` });
  st.push({ from: 'c', flags: 'ACK', seq: isnC + 1, ack: isnS + 1, len: 0, c: 'ESTABLISHED', s: 'ESTABLISHED',
    note: `用戶端回 **ACK**（ack=${isnS + 1}），三向交握完成，兩端都進入 ESTABLISHED。這一步就可以順便帶資料。` });
  st.push({ from: 'c', flags: 'PSH+ACK', seq: isnC + 1, ack: isnS + 1, len: req, c: 'ESTABLISHED', s: 'ESTABLISHED',
    note: `用戶端送出 ${req} 位元組的 HTTP 請求（\`GET / HTTP/1.1\`）。seq 仍是 ${isnC + 1}：純 ACK 不佔序號。` });
  st.push({ from: 's', flags: 'PSH+ACK', seq: isnS + 1, ack: isnC + 1 + req, len: resp, c: 'ESTABLISHED', s: 'ESTABLISHED',
    note: `伺服器回 ${resp} 位元組的回應，ack=${isnC + 1 + req}＝${isnC + 1}＋${req}：確認收到整個請求。` });
  st.push({ from: 'c', flags: 'FIN+ACK', seq: isnC + 1 + req, ack: isnS + 1 + resp, len: 0, c: 'FIN_WAIT_1', s: 'ESTABLISHED',
    note: `用戶端讀完回應、呼叫 \`close()\`，送出 **FIN**。ack=${isnS + 1 + resp} 確認收到全部回應。` });
  st.push({ from: 's', flags: 'ACK', seq: isnS + 1 + resp, ack: isnC + 2 + req, len: 0, c: 'FIN_WAIT_2', s: 'CLOSE_WAIT',
    note: '伺服器先確認收到 FIN（FIN 也佔一個序號，所以 ack 再加 1），進入 CLOSE_WAIT：應用程式還可以把剩下的資料送完。' });
  st.push({ from: 's', flags: 'FIN+ACK', seq: isnS + 1 + resp, ack: isnC + 2 + req, len: 0, c: 'FIN_WAIT_2', s: 'LAST_ACK',
    note: '伺服器這邊也關閉，送出自己的 **FIN**，進入 LAST_ACK 等最後一個確認。' });
  st.push({ from: 'c', flags: 'ACK', seq: isnC + 2 + req, ack: isnS + 2 + resp, len: 0, c: 'TIME_WAIT', s: 'CLOSED',
    note: '用戶端回最後的 **ACK**，伺服器收到後釋放連線。用戶端停在 **TIME_WAIT** 約 60 秒（Linux），避免遲到的舊封包混進新連線。' });
  return st;
}

export function mount(el, ctx) {
  const { h, icons } = ctx.lib;
  el.append(h('style', {}, CSS));
  const saved = ctx.state.get('v1', {});
  let isnC = Number.isInteger(saved.isnC) ? saved.isnC : 1000;
  const isnS = 5000;
  let lose = !!saved.lose;
  let steps = buildSteps(isnC, isnS, lose);
  let cur = 0;
  let timer = null;
  let raf = null;
  let width = el.clientWidth || 600;

  const btnPlay = h('button', { type: 'button', class: 'ac-btn ac-btn--primary ac-btn--sm', 'aria-label': '播放' });
  const btnPrev = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': '上一步', html: icons.prev });
  const btnNext = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': '下一步', html: icons.next });
  const btnReset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost', 'aria-label': '重來', html: icons.restart });
  const count = h('span', { class: 'tcp-bar__count', 'aria-live': 'polite' });
  const isnInput = h('input', { type: 'number', min: '0', max: '4294967295', value: String(isnC), 'aria-label': '用戶端初始序號 ISN' });
  const loseBox = h('input', { type: 'checkbox', checked: lose });
  const stage = h('div', { class: 'tcp-stage' });
  const note = h('p', { class: 'tcp-note', 'aria-live': 'polite' });
  const fields = h('dl', { class: 'tcp-fields' });
  el.append(h('div', { class: 'tcp' },
    h('div', { class: 'tcp-bar' }, btnPlay, btnPrev, btnNext, btnReset, count),
    h('div', { class: 'tcp-opts' },
      h('label', {}, '用戶端 ISN', isnInput),
      h('label', {}, loseBox, '模擬 SYN+ACK 遺失')),
    stage, note, fields));

  const stop = () => { clearInterval(timer); timer = null; btnPlay.innerHTML = `${icons.play}<span>播放</span>`; btnPlay.setAttribute('aria-label', '播放'); };
  stop();

  function draw(animate) {
    cancelAnimationFrame(raf);
    const colors = ctx.theme.colors();
    const narrow = width < 460;
    const W = Math.max(280, width);
    const padX = narrow ? 62 : 110;
    const top = 58;
    const rowH = narrow ? 40 : 44;
    const shown = steps.slice(1, cur + 1);
    const H = top + Math.max(steps.length - 1, 1) * rowH + 24;
    const xC = padX;
    const xS = W - padX;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `TCP 時序圖，目前第 ${cur} 步` });
    const fsz = narrow ? 11.5 : 13;
    const state = steps[cur];
    // 兩端標題與狀態
    for (const [x, name, st] of [[xC, '用戶端', state.c], [xS, '伺服器 :80', state.s]]) {
      svg.append(s('text', { x, y: 18, 'text-anchor': 'middle', 'font-size': fsz + 1, 'font-weight': 700, fill: colors.fg }, name));
      const label = st;
      const bw = Math.max(label.length * (fsz * 0.66) + 16, 70);
      svg.append(s('rect', { x: x - bw / 2, y: 26, width: bw, height: 22, rx: 5, fill: st === 'ESTABLISHED' ? colors['accent-soft'] : colors.surface, stroke: st === 'ESTABLISHED' ? colors.accent : colors.border }));
      svg.append(s('text', { x, y: 41, 'text-anchor': 'middle', 'font-size': fsz - 1, 'font-family': 'ui-monospace, monospace', 'font-weight': 700, fill: st === 'ESTABLISHED' ? colors.accent : colors['fg-muted'] }, label));
      svg.append(s('line', { x1: x, y1: 50, x2: x, y2: H - 8, stroke: colors.border, 'stroke-width': 2, 'stroke-dasharray': '4 4' }));
    }
    svg.append(s('defs', {}));
    const defs = svg.querySelector('defs');
    for (const [id, col] of [['a', colors['fg-muted']], ['b', colors.accent], ['d', colors.danger]]) {
      const m = s('marker', { id: `tcp-arrow-${id}-${uidSuffix}`, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' });
      m.append(s('path', { d: 'M0 0L10 5L0 10z', fill: col }));
      defs.append(m);
    }
    let moving = null;
    shown.forEach((p, i) => {
      const y1 = top + i * rowH;
      const y2 = y1 + rowH * 0.72;
      const fromX = p.from === 'c' ? xC : xS;
      const toX = p.from === 'c' ? xS : xC;
      const isCur = i === shown.length - 1;
      const col = p.lost ? colors.danger : isCur ? colors.accent : colors['fg-muted'];
      const endX = p.lost ? fromX + (toX - fromX) * 0.55 : toX;
      const endY = p.lost ? y1 + (y2 - y1) * 0.55 : y2;
      const marker = p.lost ? '' : `url(#tcp-arrow-${isCur ? 'b' : 'a'}-${uidSuffix})`;
      svg.append(s('line', { x1: fromX, y1, x2: endX, y2: endY, stroke: col, 'stroke-width': isCur ? 2.4 : 1.6, 'marker-end': marker, 'stroke-dasharray': p.retrans ? '6 4' : '' }));
      if (p.lost) {
        svg.append(s('path', { d: `M${endX - 6} ${endY - 6}l12 12M${endX + 6} ${endY - 6}l-12 12`, stroke: colors.danger, 'stroke-width': 2.4 }));
      }
      const midX = (fromX + toX) / 2;
      const label = `${p.flags}${narrow ? '' : `  seq=${p.seq}`}${p.ack != null && !narrow ? ` ack=${p.ack}` : ''}${p.len ? (narrow ? ` ${p.len}B` : ` len=${p.len}`) : ''}${p.retrans ? '（重送）' : ''}`;
      const ty = (y1 + y2) / 2 - 6;
      const tw = label.length * fsz * 0.6 + 10;
      svg.append(s('rect', { x: midX - tw / 2, y: ty - fsz + 1, width: tw, height: fsz + 5, rx: 3, fill: colors.bg, opacity: 0.92 }));
      svg.append(s('text', { x: midX, y: ty, 'text-anchor': 'middle', 'font-size': fsz - 1, 'font-family': 'ui-monospace, monospace', fill: col, 'font-weight': isCur ? 700 : 400 }, label));
      if (isCur && animate && !ctx.reducedMotion) moving = { fromX, y1, endX, endY, col };
    });
    stage.replaceChildren(svg);
    if (moving) {
      const dot = s('circle', { r: 6, fill: moving.col, cx: moving.fromX, cy: moving.y1 });
      svg.append(dot);
      const t0 = performance.now();
      const dur = 650;
      const tick = (t) => {
        const k = Math.min(1, (t - t0) / dur);
        const e = 1 - (1 - k) ** 3;
        dot.setAttribute('cx', moving.fromX + (moving.endX - moving.fromX) * e);
        dot.setAttribute('cy', moving.y1 + (moving.endY - moving.y1) * e);
        if (k < 1) raf = requestAnimationFrame(tick); else dot.remove();
      };
      raf = requestAnimationFrame(tick);
    }
  }
  const uidSuffix = Math.random().toString(36).slice(2, 7);

  function render(animate = false) {
    const st = steps[cur];
    count.textContent = `第 ${cur}／${steps.length - 1} 步`;
    note.innerHTML = ctx.lib.inlineMd(st.note);
    const row = (k, v) => h('div', {}, h('dt', {}, k), h('dd', {}, v));
    fields.replaceChildren(
      row('方向', st.from ? (st.from === 'c' ? '用戶端 → 伺服器' : '伺服器 → 用戶端') : '—'),
      row('旗標', st.flags || '—'),
      row('seq / ack', st.flags ? `${st.seq} / ${st.ack ?? '—'}` : '—'),
      row('資料長度', st.flags ? `${st.len} B` : '—'),
    );
    btnPrev.disabled = cur === 0;
    btnNext.disabled = cur === steps.length - 1;
    draw(animate);
  }

  const go = (i, animate = true) => { cur = Math.max(0, Math.min(steps.length - 1, i)); render(animate); };
  btnNext.addEventListener('click', () => { stop(); go(cur + 1); });
  btnPrev.addEventListener('click', () => { stop(); go(cur - 1, false); });
  btnReset.addEventListener('click', () => { stop(); go(0, false); });
  btnPlay.addEventListener('click', () => {
    if (timer) { stop(); return; }
    if (cur === steps.length - 1) go(0, false);
    btnPlay.innerHTML = `${icons.pause}<span>暫停</span>`;
    btnPlay.setAttribute('aria-label', '暫停');
    timer = setInterval(() => {
      if (cur >= steps.length - 1) { stop(); return; }
      go(cur + 1);
    }, ctx.reducedMotion ? 2200 : 1700);
  });
  el.addEventListener('keydown', (e) => {
    if (e.target.closest('input')) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); stop(); go(cur + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); stop(); go(cur - 1, false); }
  }, { signal: ctx.signal });
  isnInput.addEventListener('change', () => {
    const v = Math.floor(Number(isnInput.value));
    if (!Number.isFinite(v) || v < 0 || v > 4294967000) { isnInput.value = String(isnC); return; }
    isnC = v;
    steps = buildSteps(isnC, isnS, lose);
    ctx.state.set('v1', { isnC, lose });
    go(Math.min(cur, steps.length - 1), false);
  });
  loseBox.addEventListener('change', () => {
    lose = loseBox.checked;
    steps = buildSteps(isnC, isnS, lose);
    ctx.state.set('v1', { isnC, lose });
    stop();
    go(0, false);
  });
  const offTheme = ctx.onThemeChange(() => draw(false));
  const offResize = ctx.onResize(({ width: w }) => { if (Math.abs(w - width) > 2) { width = w; draw(false); } });
  render(false);
  return () => { stop(); cancelAnimationFrame(raf); offTheme?.(); offResize?.(); };
}
