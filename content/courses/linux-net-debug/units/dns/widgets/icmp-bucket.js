// ICMP 限速的令牌桶：router 對同一台主機的 ICMP「port unreachable」一口氣最多 6 個，之後每秒補 1 個
// （核心的 icmp_ratelimit=1000 ms、桶上限 6 秒；數字來自 dns-stopped.json 的 nstat 實測）。
// 讀者選「上一個指令」「隔了幾秒」「這次的指令」，先猜這次要多久，再一個查詢一個查詢看桶裡的額度怎麼被用掉。
// 有錄過的組合附 dns-stopped.json 的真機結果。
const CSS = `
.ib { display: grid; gap: .75rem; }
.ib :is(button, input):focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.ib-lbl { margin: 0 0 .3rem; font-size: .8rem; font-weight: 700; color: var(--ac-fg-muted); }
.ib code { font-family: var(--ac-font-mono); font-size: .86em; overflow-wrap: anywhere; }
.ib-gap { display: grid; grid-template-columns: minmax(0, 1fr) 4.5em; gap: .6rem; align-items: center; }
.ib-gap input { width: 100%; min-height: 36px; accent-color: var(--ac-accent); }
.ib-gap output { font-family: var(--ac-font-mono); font-weight: 700; text-align: right; }
.ib-bucket { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; padding: .55rem .7rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.ib-tokens { display: flex; gap: 5px; }
.ib-tok { width: 22px; height: 22px; border-radius: 50%; border: 2px solid var(--ac-danger); background: transparent; box-sizing: border-box; }
.ib-tok.is-full { background: var(--ac-danger); }
.ib-tok.is-part { background: linear-gradient(90deg, var(--ac-danger) var(--p), transparent var(--p)); }
.ib-bucket span { font-size: .86rem; }
.ib-sends { display: grid; grid-template-columns: repeat(auto-fill, minmax(8.2rem, 1fr)); gap: .35rem; margin: 0; padding: 0; list-style: none; }
.ib-sends li { display: grid; gap: .1rem; padding: .35rem .5rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); font-size: .8rem; }
.ib-sends li[hidden] { display: none; }
.ib-sends li b { font-family: var(--ac-font-mono); font-size: .78rem; }
.ib-sends li.is-ok { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.ib-sends li.is-silent { border-color: var(--ac-warn); background: var(--ac-warn-soft); }
.ib-sends li.is-cur { box-shadow: 0 0 0 2px var(--ac-accent); }
.ib-sends small { color: var(--ac-fg-muted); }
.ib-row { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
.ib-row .ac-btn { min-height: 38px; }
.ib-cap { margin: 0; font-size: .8rem; font-weight: 700; color: var(--ac-fg-muted); }
`;

const CAP = 6000;   // 桶上限（ms）：一口氣 6 個
const COST = 1000;  // 每個 ICMP 花 1 秒的額度
const WAIT = 5000;  // glibc／dig 等一個查詢的時間
const TOOLS = {
  dig: { label: 'dig +short web.lab', n: 3, par: false, desc: '1 個名字，最多試 3 次' },
  getentShort: { label: 'getent hosts web', n: 4, par: false, desc: '只問 web.lab：AAAA、A 各 2 次', hidden: true },
  getent: { label: 'getent hosts web.lab', n: 8, par: false, desc: 'web.lab 與 web.lab.lab，AAAA、A 各 2 次' },
  curl: { label: 'curl --connect-timeout 5', n: 8, par: true, cap: 5000, desc: '同時問 A 與 AAAA，一樣 8 個' },
};
const PREV = [
  { id: 'none', label: '沒有（額度全滿）', run: [] },
  { id: 'dig', label: 'dig', run: ['dig'] },
  { id: 'dig2', label: 'dig 兩次', run: ['dig', 'dig'] },
  { id: 'getentShort', label: 'getent hosts web', run: ['getentShort'] },
  { id: 'getent', label: 'getent hosts web.lab', run: ['getent'] },
];
// 真機對照：[上一個, 間隔, 這次] → dns-stopped.json 第幾步
const REAL = [
  { prev: 'none', tool: 'dig', step: 3 }, { prev: 'none', tool: 'getent', step: 5 }, { prev: 'none', tool: 'curl', step: 7 },
  { prev: 'dig2', gap: 0, tool: 'dig', step: 9, note: '三次 dig 連著跑，這是整段的耗時' },
  { prev: 'getentShort', gap: 0, tool: 'getent', step: 13 },
];

/** 跑一個工具：tok 是開始時的額度（ms），回傳 {sends: [{ok, tokBefore, t}], ms, tok（結束時的額度）, silent} */
export function runTool(id, tok0) {
  const tool = TOOLS[id];
  let tok = tok0;
  let t = 0;
  const sends = [];
  if (tool.par) {
    for (let i = 0; i < tool.n; i++) {
      const ok = tok >= COST;
      sends.push({ ok, tokBefore: tok, t: 0 });
      if (ok) tok -= COST;
    }
    const silent = sends.filter((s) => !s.ok).length;
    const ms = silent ? tool.cap : 5;
    return { sends, ms, tok: Math.min(CAP, tok + ms), silent };
  }
  for (let i = 0; i < tool.n; i++) {
    const ok = tok >= COST;
    sends.push({ ok, tokBefore: tok, t });
    if (ok) tok -= COST;
    else { t += WAIT; tok = Math.min(CAP, tok + WAIT); }
  }
  return { sends, ms: t + 5, tok, silent: sends.filter((s) => !s.ok).length };
}
export function startTokens(prevId, gapSec) {
  let tok = CAP;
  (PREV.find((p) => p.id === prevId)?.run || []).forEach((id) => { tok = runTool(id, tok).tok; });
  return Math.min(CAP, tok + gapSec * 1000);
}

export async function mount(el, ctx) {
  const { h, choiceGroup, runStep, termFromStep, inlineMd, note } = ctx.lib;
  ctx.css(CSS);
  const runs = await ctx.loadRuns(['dns-stopped']);
  const st = ctx.persist('ib', {
    default: { prev: 'none', gap: 0, tool: 'getent' },
    validate: (v) => v && PREV.some((p) => p.id === v.prev) && Number.isInteger(v.gap) && v.gap >= 0 && v.gap <= 8 && TOOLS[v.tool] && !TOOLS[v.tool].hidden,
    version: 1,
  });
  let s = st.get();
  let phase = 'guess';
  let guess = null;

  const root = h('div', { class: 'ib' });
  const prevPick = choiceGroup(PREV.map((p) => ({ id: p.id, label: p.label })), { label: '上一個指令', value: s.prev, onChange: (id) => { if (!id) return; s = { ...s, prev: id }; changed(); } });
  const gapIn = h('input', { type: 'range', min: 0, max: 8, step: 1, value: s.gap, 'aria-label': '和上一個指令隔了幾秒' });
  const gapOut = h('output', {}, `${s.gap} 秒`);
  gapIn.addEventListener('input', () => { s = { ...s, gap: Number(gapIn.value) }; gapOut.textContent = `${s.gap} 秒`; changed(); }, { signal: ctx.signal });
  const toolPick = choiceGroup(Object.entries(TOOLS).filter(([, t]) => !t.hidden).map(([id, t]) => ({ id, label: t.label })), {
    label: '這次的指令', value: s.tool, variant: 'seg', onChange: (id) => { if (!id) return; s = { ...s, tool: id }; changed(); },
  });
  const bucket = h('div', { class: 'ib-bucket', 'aria-live': 'polite' });
  const stage = h('div', { class: 'ib' });
  root.append(
    h('div', {}, h('p', { class: 'ib-lbl' }, '1. 上一個指令（也是在 dnsmasq 停掉時跑的）'), prevPick.el),
    h('div', {}, h('p', { class: 'ib-lbl' }, '2. 隔了幾秒才跑這一個（額度每秒補 1 個）'), h('div', { class: 'ib-gap' }, gapIn, gapOut)),
    h('div', {}, h('p', { class: 'ib-lbl' }, '3. 這次的指令'), toolPick.el),
    bucket, stage);
  el.append(root);

  function drawBucket(tok, label) {
    const dots = Array.from({ length: 6 }, (_, k) => {
      const v = Math.max(0, Math.min(1, (tok - k * COST) / COST));
      const d = h('span', { class: `ib-tok${v >= 1 ? ' is-full' : v > 0 ? ' is-part' : ''}` });
      if (v > 0 && v < 1) d.style.setProperty('--p', `${Math.round(v * 100)}%`);
      return d;
    });
    bucket.replaceChildren(h('span', { class: 'ib-tokens', 'aria-hidden': 'true' }, dots),
      h('span', { html: inlineMd(`${label}：router 還能回 **${Math.floor(tok / COST)}** 個 ICMP`) }));
  }

  function changed() { st.set(s); phase = 'guess'; guess = null; draw(); }

  let view = null;
  const player = ctx.stepper({
    count: 1, interval: 700, counter: (i, n) => `第 ${i}／${n - 1} 個查詢`,
    render: (i) => {
      if (!view) return;
      [...view.list.children].forEach((li, k) => { li.hidden = k >= i; li.classList.toggle('is-cur', k === i - 1); });
      const sd = view.res.sends[i - 1];
      if (i === 0) drawBucket(view.tok0, '開始時');
      else {
        const after = sd.ok ? sd.tokBefore - COST : Math.min(CAP, sd.tokBefore + WAIT);
        drawBucket(after, sd.ok ? `第 ${i} 個查詢拿到 ICMP 之後` : `第 ${i} 個查詢沒有回音、等了 5 秒之後`);
      }
      view.end.hidden = i < view.res.sends.length;
    },
  });

  function draw() {
    const tok0 = startTokens(s.prev, s.gap);
    const tool = TOOLS[s.tool];
    if (phase === 'guess') {
      drawBucket(tok0, '開始時');
      const opts = [['fast', '立刻（1 秒內）'], ['five', '約 5 秒'], ['ten', '10 秒以上']].map(([id, label]) => {
        const b = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, label);
        b.addEventListener('click', () => { guess = id; phase = 'show'; draw(); });
        return b;
      });
      stage.replaceChildren(h('p', { class: 'ib-cap', html: inlineMd(`先猜：\`${tool.label}\` 會送 ${tool.n} 個查詢（${tool.desc}）。這次要多久？`) }), h('div', { class: 'ib-row' }, ...opts));
      return;
    }
    const res = runTool(s.tool, tok0);
    const bucketOf = (ms) => (ms < 1000 ? 'fast' : ms < 9000 ? 'five' : 'ten');
    const hit = guess === bucketOf(res.ms);
    const list = h('ol', { class: 'ib-sends', 'aria-label': '每個查詢的結果' }, res.sends.map((sd, k) => h('li', { class: sd.ok ? 'is-ok' : 'is-silent', hidden: true },
      h('b', {}, `#${k + 1}　t≈${(sd.t / 1000).toFixed(0)}s`),
      h('span', {}, sd.ok ? '✗ 收到 ICMP（拒絕）' : '… 沒有回音'),
      h('small', {}, sd.ok ? `額度 ${Math.floor(sd.tokBefore / COST)} → ${Math.floor((sd.tokBefore - COST) / COST)}` : (tool.par ? '等到 curl 的 5 秒上限' : '只能等 5 秒；這段時間額度補回 5 個')))));
    const secs = res.ms < 1000 ? '幾毫秒' : `約 ${(res.ms / 1000).toFixed(0)} 秒`;
    const msg = res.silent === 0
      ? `每個查詢都拿到 ICMP，**${secs}**就結束。`
      : `${res.silent} 個查詢沒有拿到 ICMP，${tool.par ? 'curl 撐到自己的 5 秒上限才放棄' : `每個都讓工具乾等 5 秒`}，一共**${secs}**。`;
    const end = h('div', { class: 'ib', hidden: true }, note({ tone: hit ? 'ok' : 'warn', html: inlineMd(`${hit ? '**猜對了。**' : '**沒猜中。**'}${msg}router 上的 \`IcmpOutRateLimitHost\` 會加 ${res.silent}。`) }));
    const real = REAL.find((r) => r.prev === s.prev && r.tool === s.tool && (r.gap == null || r.gap === s.gap));
    const step = real && runStep(runs['dns-stopped'], real.step);
    if (step) {
      const m = step.output.match(/耗時 (\d+) ms/) || step.output.match(/real\s+0m([\d.]+)s/);
      const took = m ? (m[0].startsWith('耗時') ? `${m[1]} ms` : `${m[1]} 秒`) : `${step.duration_ms} ms`;
      end.append(h('p', { class: 'ib-cap' }, `真機對照：實驗室實跑 ${took}${real.note ? `（${real.note}）` : ''}`), termFromStep(step, { prompt: 'client$', tail: 6, maxHeight: 220 }));
    } else {
      end.append(h('p', { class: 'ib-cap' }, '這個組合實驗室沒有錄。換成「上一個指令：沒有」，或「dig 兩次＋0 秒＋dig」「getent hosts web＋0 秒＋getent」就有真機對照。'));
    }
    view = { list, res, tok0, end };
    const again = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost', onclick: () => { phase = 'guess'; draw(); } }, '重新猜');
    stage.replaceChildren(list, h('div', { class: 'ib-row' }, player.el, again), end);
    player.setCount(res.sends.length + 1);
    player.play();
  }

  draw();
}
