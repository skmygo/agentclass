// 抓包點：client → router → web 的路徑上有四個可以抓封包的位置。選情境、按「抓」，
// 看那個位置在 client 執行 curl 時真的抓到什麼（runs/points.json：4 情境 × 4 位置，共 16 次實跑）。
// 「神秘逾時」模式：隨機一種逾時，讀者用最少的抓包點判斷封包停在哪一站。
const CSS = `
.cp { display: grid; gap: .75rem; }
.cp .ac-wterm-wrap { margin: 0; }
.cp button:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.cp-desc { margin: 0; font-size: .92rem; line-height: 1.7; }
.cp-desc code { font-family: var(--ac-font-mono); font-size: .88em; }
.cp-stage { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.cp-stage svg { display: block; width: 100%; height: auto; }
.cp-node rect { fill: var(--ac-surface); stroke: var(--ac-border-strong); stroke-width: 1.5; }
.cp-node text { fill: var(--ac-fg); font-weight: 700; font-size: 15px; text-anchor: middle; }
.cp-node .cp-ip { fill: var(--ac-fg-muted); font-weight: 400; font-size: 12px; font-family: var(--ac-font-mono); }
.cp-wire { stroke: var(--ac-border-strong); stroke-width: 3; }
.cp-pt circle { fill: var(--ac-bg); stroke: var(--ac-fg-muted); stroke-width: 2; }
.cp-pt text { font-size: 12px; font-family: var(--ac-font-mono); fill: var(--ac-fg-muted); text-anchor: middle; }
.cp-pt .cp-res { font-family: var(--ac-font-sans); font-weight: 700; font-size: 12.5px; }
.cp-pt.is-sel circle { stroke: var(--ac-accent); stroke-width: 3.5; }
.cp-pt.r-full circle { fill: var(--ac-ok); stroke: var(--ac-ok); } .cp-pt.r-full .cp-res { fill: var(--ac-ok); }
.cp-pt.r-syn circle { fill: var(--ac-warn); stroke: var(--ac-warn); } .cp-pt.r-syn .cp-res { fill: var(--ac-warn); }
.cp-pt.r-none circle { fill: var(--ac-danger); stroke: var(--ac-danger); } .cp-pt.r-none .cp-res { fill: var(--ac-danger); }
.cp-pts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .4rem; }
.cp-pts button { display: grid; gap: .1rem; min-height: 44px; padding: .35rem .45rem; text-align: left; border: 1px solid var(--ac-border-strong);
  border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .85rem; cursor: pointer; }
.cp-pts button small { font-size: .72rem; color: var(--ac-fg-muted); }
.cp-pts button[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.cp-bar { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; font-size: .85rem; color: var(--ac-fg-muted); }
.cp-bar .ac-btn { min-height: 36px; }
.cp-sum { margin: 0; font-size: .9rem; line-height: 1.7; }
.cp-ans { display: flex; flex-wrap: wrap; gap: .4rem; }
.cp-ans button { min-height: 40px; padding: .35rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .88rem; cursor: pointer; }
.cp-ans button:disabled { cursor: default; opacity: .7; }
.cp-ans button.is-right { border-color: var(--ac-ok); background: var(--ac-ok-soft); font-weight: 700; }
.cp-ans button.is-wrong { border-color: var(--ac-danger); background: var(--ac-danger-soft); text-decoration: line-through; }
.cp-h { margin: 0; font-size: .85rem; font-weight: 700; }
@container (max-width: 560px) {
  .cp-pts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
`;

const POINTS = [
  { id: 'c0', host: 'client', nic: 'eth0', label: 'client eth0', at: 'C', side: 1 },
  { id: 'r0', host: 'router', nic: 'eth0', label: 'router eth0', at: 'R', side: -1 },
  { id: 'r1', host: 'router', nic: 'eth1', label: 'router eth1', at: 'R', side: 1 },
  { id: 'w0', host: 'web', nic: 'eth0', label: 'web eth0', at: 'W', side: -1 },
];
// first：points.json 裡這個情境第一個抓包點的步驟（之後依 POINTS 的順序各一步）
const SCENES = [
  { id: 'ok', label: '正常', first: 1, desc: '一切正常。先看看「正常」時每個點抓到什麼：三向交握、請求、回應都有。' },
  { id: 'a', label: '甲：web 防火牆 DROP', first: 5, stop: 'web', desc: 'web 上加了 `iptables -A INPUT -p tcp --dport 80 -j DROP`。' },
  { id: 'b', label: '乙：web 回程路由不見', first: 9, stop: 'web', desc: 'web 上執行了 `ip route del default`。' },
  { id: 'c', label: '丙：router 擋轉送', first: 13, stop: 'router', desc: 'router 上加了 `iptables -A FORWARD -p tcp --dport 80 -j DROP`。' },
  { id: 'mystery', label: '神秘逾時', desc: '三種逾時（甲、乙、丙）之一，但不告訴你是哪一種——client 上只看到 `Timeout was reached`。用**最少的抓包點**判斷封包停在哪一站。' },
];

// 第二步：計數器。step 是 counters.json 裡「這個情境」的第幾個指令（情境甲 1–4、乙 5–8、丙 9–12）
const COUNTERS = [
  { id: 'in', host: 'web', label: 'web：防火牆 INPUT 計數器' },
  { id: 'rp', host: 'web', label: 'web：反向路徑過濾計數器' },
  { id: 'rt', host: 'web', label: 'web：回 client 的路' },
  { id: 'fw', host: 'router', label: 'router：FORWARD 計數器' },
];
const CBASE = { a: 1, b: 5, c: 9 };
const VERDICT = {
  a: {
    in: ['hit', 'DROP 規則的計數器是 **5**——client 送的 5 個 SYN 全被這條規則丟掉。**定案：web 的防火牆（甲）**。'],
    rp: ['no', '只印出 `#kernel`：反向路徑過濾沒有丟任何封包。'],
    rt: ['no', '回 client 會交給 router（`via 192.168.88.254`），回程路由正常。'],
    fw: ['no', 'FORWARD 沒有任何規則；policy 的 5 個封包就是 router 正常轉送過去的 SYN。'],
  },
  b: {
    in: ['no', 'INPUT 是空的，連 policy 都是 `0 packets`——SYN 根本沒走到 INPUT 鏈，在更前面就被丟了。'],
    rp: ['hit', '`TcpExtIPReversePathFilter` 增加 **5**：核心收到 SYN 後找不到回 client 的路，判定可疑丟掉。'],
    rt: ['hit', '`Network is unreachable`：web 沒有回 192.168.77.10 的路。**定案：回程路由不見（乙）**。'],
    fw: ['no', 'FORWARD 沒有規則；policy 的 5 個封包是正常轉送過去的 SYN。'],
  },
  c: {
    in: ['no', 'INPUT 是空的、policy 也是 `0 packets`：SYN 根本沒到 web。'],
    rp: ['no', '只印出 `#kernel`：web 沒收到需要過濾的封包。'],
    rt: ['no', '回程路由正常。'],
    fw: ['hit', 'FORWARD 鏈的 DROP 規則計數 **5**。**定案：router 擋轉送（丙）**。'],
  },
};

function classify(output) {
  const lines = String(output).split('\n').filter((l) => /^\d\d:\d\d:\d\d\.\d{6} /.test(l));
  const syn = lines.filter((l) => /Flags \[S\]/.test(l)).length;
  const reply = lines.filter((l) => /192\.168\.88\.20\.80 > /.test(l)).length;
  if (!lines.length) return { kind: 'none', short: '0 個', text: '**一個封包都沒有**：SYN 沒有經過這裡。' };
  if (reply) return { kind: 'full', short: `${lines.length} 個`, text: `**${lines.length} 個封包，有去有回**：SYN、SYN-ACK、ACK，接著是 HTTP 請求與回應。` };
  return { kind: 'syn', short: `SYN×${syn}`, text: `**${syn} 個 SYN，沒有任何回應**：同一個 seq 每秒重送一次，直到 curl 放棄。封包經過了這裡。` };
}

export async function mount(el, ctx) {
  const { h, inlineMd, term, stepBlocks, runStep, note } = ctx.lib;
  const run = await ctx.runs('points');
  const crun = await ctx.runs('counters');
  ctx.css(CSS);

  const st = ctx.persist('cp', { default: { scene: 'ok', mystery: null, picked: [], answered: null, checked: [], cause: null }, validate: (v) => v && typeof v.scene === 'string' && Array.isArray(v.picked) && Array.isArray(v.checked), version: 2 });
  let s = st.get();
  if (!SCENES.some((x) => x.id === s.scene)) { st.reset(); s = st.get(); }
  let sel = null;
  let narrow = (el.clientWidth || 600) < 520;

  const realScene = () => (s.scene === 'mystery' ? SCENES.find((x) => x.id === s.mystery) : SCENES.find((x) => x.id === s.scene));
  const stepFor = (sceneObj, p) => runStep(run, sceneObj.first + POINTS.indexOf(p));
  const save = () => st.set(s);

  const pick = ctx.lib.choiceGroup(SCENES.map((x) => ({ id: x.id, label: x.label })), {
    label: '選擇情境', value: s.scene, onChange: (id) => {
      s = { ...s, scene: id, picked: [], answered: null, checked: [], cause: null };
      if (id === 'mystery') s.mystery = ['a', 'b', 'c'][Math.floor(Math.random() * 3)];
      sel = null;
      selC = null;
      save();
      render();
    },
  });
  const desc = h('p', { class: 'cp-desc' });
  const stage = h('div', { class: 'cp-stage' });
  const pts = h('div', { class: 'cp-pts', role: 'group', 'aria-label': '抓包位置' });
  const ptBtns = POINTS.map((p) => {
    const b = h('button', { type: 'button', 'aria-pressed': 'false' }, h('span', {}, `抓 ${p.label}`), h('small', {}, `在 ${p.host} 上 tcpdump -i ${p.nic}`));
    b.addEventListener('click', () => capture(p));
    pts.append(b);
    return b;
  });
  const bar = h('div', { class: 'cp-bar', 'aria-live': 'polite' });
  const out = h('div', { class: 'cp', 'aria-live': 'polite' });
  const quiz = h('div', { class: 'cp' });
  const step2 = h('div', { class: 'cp' });
  let selC = null;
  el.append(h('div', { class: 'cp' }, pick.el, desc, stage, pts, bar, out, quiz, step2));

  // 第二步：抓包只能說「停在哪一站」，甲和乙要靠計數器分
  function renderStep2() {
    const sc = realScene();
    const show = sc && sc.id !== 'ok' && (s.scene !== 'mystery' || s.answered);
    if (!show) { step2.replaceChildren(); return; }
    const btns = COUNTERS.map((c) => {
      const b = h('button', { type: 'button', 'aria-pressed': String(selC === c.id) }, h('span', {}, c.label),
        h('small', {}, crun.steps[CBASE.a + COUNTERS.indexOf(c) - 1].cmd));
      b.addEventListener('click', () => {
        selC = c.id;
        if (!s.checked.includes(c.id)) { s = { ...s, checked: [...s.checked, c.id] }; save(); }
        renderStep2();
      });
      return b;
    });
    const parts = [h('p', { class: 'cp-h' }, '第二步：抓包只告訴你「停在哪一站」。到那一站看計數器，找出是誰丟的：'),
      h('div', { class: 'cp-pts', role: 'group', 'aria-label': '計數器指令' }, ...btns)];
    if (selC) {
      const c = COUNTERS.find((x) => x.id === selC);
      const step = runStep(crun, CBASE[sc.id] + COUNTERS.indexOf(c));
      const [kind, text] = VERDICT[sc.id][selC];
      parts.push(term([{ note: '# curl 連過一次之後' }, ...stepBlocks(step, { prompt: `${c.host}#` })], { label: `${c.label} 的輸出` }));
      parts.push(note({ tone: kind === 'hit' ? 'ok' : 'info', html: inlineMd(text) }));
    }
    if (s.scene === 'mystery') {
      const causes = [{ id: 'a', label: '甲：web 防火牆' }, { id: 'b', label: '乙：web 回程路由' }, { id: 'c', label: '丙：router 擋轉送' }];
      const cb = causes.map((o) => {
        const b = h('button', { type: 'button', disabled: !!s.cause || !s.checked.length,
          class: s.cause ? (o.id === sc.id ? 'is-right' : o.id === s.cause ? 'is-wrong' : '') : '' }, o.label);
        b.addEventListener('click', () => { s = { ...s, cause: o.id }; save(); renderStep2(); });
        return b;
      });
      parts.push(h('p', { class: 'cp-h' }, s.checked.length ? '最後：是哪一種？' : '至少看一個計數器，再下結論：'), h('div', { class: 'cp-ans' }, ...cb));
      if (s.cause) {
        const right = s.cause === sc.id;
        const best = sc.id === 'a' ? '`web eth0` 抓包＋web 的 INPUT 計數器' : sc.id === 'b' ? '`web eth0` 抓包＋`nstat` 或 `ip route get`' : '`web eth0` 抓包（沒有封包）＋router 的 FORWARD 計數器';
        parts.push(note({ tone: right ? 'ok' : 'bad', html: inlineMd(`${right ? '**答對。**' : '**不對。**'}這一題是「${sc.label}」。你用了 ${s.picked.length} 個抓包點＋${s.checked.length} 個計數器；最少 **2 步**：${best}。`) }));
        const again = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary' }, '再來一題');
        again.addEventListener('click', () => {
          const pool = ['a', 'b', 'c'].filter((x) => x !== s.mystery);
          s = { ...s, mystery: pool[Math.floor(Math.random() * pool.length)], picked: [], answered: null, checked: [], cause: null };
          sel = null; selC = null; save(); render();
        });
        parts.push(h('div', { class: 'cp-bar' }, again));
      }
    }
    step2.replaceChildren(...parts);
  }

  function capture(p) {
    sel = p;
    if (!s.picked.includes(p.id)) { s = { ...s, picked: [...s.picked, p.id] }; save(); }
    render();
  }

  function geom() {
    if (!narrow) return { W: 640, H: 210, N: { C: [80, 105], R: [320, 105], W: [560, 105] }, box: [120, 56], vertical: false };
    return { W: 320, H: 480, N: { C: [160, 55], R: [160, 240], W: [160, 425] }, box: [140, 56], vertical: true };
  }

  function drawStage() {
    const g = geom();
    const { svg } = ctx.lib;
    const root = svg('svg', { viewBox: `0 0 ${g.W} ${g.H}`, role: 'img', 'aria-label': 'client、router、web 三台機器與四個抓包點' });
    const [c, r, w] = [g.N.C, g.N.R, g.N.W];
    root.append(svg('line', { class: 'cp-wire', x1: c[0], y1: c[1], x2: r[0], y2: r[1] }), svg('line', { class: 'cp-wire', x1: r[0], y1: r[1], x2: w[0], y2: w[1] }));
    const names = { C: ['client', '192.168.77.10'], R: ['router', 'eth0 ｜ eth1'], W: ['web', '192.168.88.20'] };
    for (const k of ['C', 'R', 'W']) {
      const [x, y] = g.N[k];
      const [bw, bh] = g.box;
      root.append(svg('g', { class: 'cp-node' }, svg('rect', { x: x - bw / 2, y: y - bh / 2, width: bw, height: bh, rx: 8 }),
        svg('text', { x, y: y - 3 }, names[k][0]), svg('text', { class: 'cp-ip', x, y: y + 16 }, names[k][1])));
    }
    const sc = realScene();
    for (const p of POINTS) {
      const [x0, y0] = g.N[p.at];
      const off = (g.vertical ? g.box[1] : g.box[0]) / 2 + (g.vertical ? 22 : 28);
      const [x, y] = g.vertical ? [x0, y0 + p.side * off] : [x0 + p.side * off, y0];
      const done = s.picked.includes(p.id) && sc;
      const res = done ? classify(stepFor(sc, p).output) : null;
      // 橫排時標籤上下交錯，避免相鄰兩個點的字疊在一起
      const up = POINTS.indexOf(p) % 2 === 0;
      const lx = g.vertical ? x + 62 : x;
      const ly = g.vertical ? y - 2 : up ? y - 46 : y + 60;
      const ry = g.vertical ? y + 14 : up ? y - 20 : y + 32;
      root.append(svg('g', { class: `cp-pt${sel === p ? ' is-sel' : ''}${res ? ` r-${res.kind}` : ''}` },
        svg('circle', { cx: x, cy: y, r: 9 }),
        svg('text', { x: lx, y: ly }, p.label),
        res ? svg('text', { class: 'cp-res', x: lx, y: ry }, res.short) : null));
    }
    stage.replaceChildren(root);
  }

  function render() {
    const scene = SCENES.find((x) => x.id === s.scene);
    pick.set(s.scene);
    desc.innerHTML = inlineMd(scene.desc);
    ptBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(sel === POINTS[i])));
    drawStage();
    const sc = realScene();
    bar.textContent = s.scene === 'mystery' ? `已經抓了 ${s.picked.length} 個點` : '';
    if (sel && sc) {
      const step = stepFor(sc, sel);
      const res = classify(step.output);
      out.replaceChildren(
        term([{ note: `# 同時 client 執行 curl --connect-timeout 5 http://web.lab/` }, ...stepBlocks(step, { prompt: `${sel.host}#` })], { label: `${sel.label} 抓到的封包` }),
        h('p', { class: 'cp-sum', html: inlineMd(`${sel.label}：${res.text}${step.exit_code === 124 ? ' 結束碼 124 是 `timeout 7` 把等不到第 6 個封包的 tcpdump 結束了。' : ''}`) }));
    } else {
      out.replaceChildren(h('p', { class: 'cp-sum' }, '選一個位置按「抓」：在那台機器上開 tcpdump，同時讓 client 連一次 web。'));
    }
    renderQuiz();
    renderStep2();
  }

  function renderQuiz() {
    if (s.scene !== 'mystery') { quiz.replaceChildren(); return; }
    const sc = realScene();
    const opts = [
      { id: 'router', label: '沒到 web：停在 web 之前' },
      { id: 'web', label: '到了 web，web 沒有回應' },
    ];
    const btns = opts.map((o) => {
      const b = h('button', { type: 'button', disabled: !!s.answered || !s.picked.length,
        class: s.answered ? (o.id === sc.stop ? 'is-right' : o.id === s.answered ? 'is-wrong' : '') : '' }, o.label);
      b.addEventListener('click', () => { s = { ...s, answered: o.id }; save(); render(); });
      return b;
    });
    const parts = [h('p', { class: 'cp-h' }, s.picked.length ? '第一步的結論：封包有沒有到 web？' : '先抓至少一個點，再下結論：'), h('div', { class: 'cp-ans' }, ...btns)];
    if (s.answered) {
      const right = s.answered === sc.stop;
      const msg = `${right ? '<strong>對。</strong>' : '<strong>不對。</strong>'}你抓了 ${s.picked.length} 個點。這個問題最少只要 <strong>1 個點</strong>：終點的 <code>web eth0</code>——看得到 SYN 就是「到了 web 卻沒回」，一個都沒有就是「停在 web 之前」。`
        + (sc.stop === 'web' ? '' : '要確定是 router 丟的，再看 router eth0 有 SYN 進來、或 router 的計數器。');
      parts.push(note({ tone: right ? 'ok' : 'bad', html: msg }));
    }
    quiz.replaceChildren(...parts);
  }

  ctx.onResize(({ width }) => { const n = width < 520; if (n !== narrow) { narrow = n; drawStage(); } });
  if (s.scene === 'mystery' && !s.mystery) { s.mystery = 'a'; save(); }
  render();
}
