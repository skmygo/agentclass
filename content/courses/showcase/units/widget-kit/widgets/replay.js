// 實跑紀錄回放器：示範 widget 共用工具。這個主題特有的邏輯只有「把步驟畫成進度點」與「說明文字」，
// 其他（讀紀錄、情境切換、逐步播放、終端機輸出框、說明框、狀態保存、樣式）都交給共用工具。
const SCENARIOS = [
  { id: 'git', label: 'Git 分支', run: '../real-runs/runs/git-branch.json' },
  { id: 'http', label: 'HTTP 狀態碼', run: '../real-runs/runs/http-headers.json' },
];

const CSS = `
.rp-track { display: block; width: 100%; height: 40px; margin: .25rem 0 .5rem; }
.rp-track .rp-line { stroke: var(--ac-border-strong); stroke-width: 2; }
.rp-track .rp-dot { fill: var(--ac-bg); stroke: var(--ac-fg-subtle); stroke-width: 2; cursor: pointer; }
.rp-track .rp-dot.is-done { fill: var(--ac-accent-soft); stroke: var(--ac-accent); }
.rp-track .rp-dot.is-cur { fill: var(--ac-accent); stroke: var(--ac-accent); }
.rp-track .rp-dot.is-err { stroke: var(--ac-danger); }
.rp-track .rp-num { fill: var(--ac-fg-muted); font: 11px var(--ac-font-mono); text-anchor: middle; pointer-events: none; }
`;

export async function mount(el, ctx) {
  const { h, svg, choiceGroup, termFromStep, note, dl, runStep, fmtDuration, inlineMd, escapeHtml } = ctx.lib;
  ctx.css(CSS);
  const runs = await ctx.loadRuns(SCENARIOS.map((s) => s.run));             // 讀不到的給 null
  const saved = ctx.persist('scenario', { default: 'git', validate: (v) => SCENARIOS.some((s) => s.id === v) });

  const info = note({ tone: 'info' });
  const out = h('div');
  const track = svg('svg', { class: 'rp-track', viewBox: '0 0 320 40', role: 'img', 'aria-label': '步驟進度' });
  const meta = h('div');
  let run = null;

  const pick = choiceGroup(SCENARIOS.map((s) => ({ id: s.id, label: s.label, disabled: !runs[s.run] })), {
    label: '選擇實跑紀錄', value: saved.get(),
    onChange: (id) => { saved.set(id); load(id); },
  });
  const player = ctx.stepper({ count: 1, render: (i) => show(i), interval: 1600 });
  el.append(pick.el, track, player.el, info, out, meta);

  function drawTrack(cur) {
    const n = run.steps.length;
    const x = (i) => 20 + (n === 1 ? 140 : (i * 280) / (n - 1));
    track.replaceChildren(
      svg('line', { class: 'rp-line', x1: x(0), y1: 14, x2: x(n - 1), y2: 14 }),
      ...run.steps.flatMap((s, i) => [
        svg('circle', {
          class: `rp-dot${i < cur ? ' is-done' : ''}${i === cur ? ' is-cur' : ''}${s.exit_code ? ' is-err' : ''}`,
          cx: x(i), cy: 14, r: 8, onclick: () => player.go(i),
        }, svg('title', {}, `第 ${i + 1} 步：${s.cmd}`)),
        svg('text', { class: 'rp-num', x: x(i), y: 36 }, String(i + 1)),
      ]),
    );
  }

  function show(i) {
    if (!run) return;
    const step = runStep(run, i + 1);                                         // 從 1 開始
    drawTrack(i);
    info.say(step.note ? inlineMd(step.note) : `第 ${i + 1} 步`, step.exit_code ? 'warn' : 'info');
    out.replaceChildren(termFromStep(step, { prompt: '$', tail: 12, showDuration: true, copy: true }));
    meta.replaceChildren(dl([
      ['結束碼', String(step.exit_code)],
      ['耗時', fmtDuration(step.duration_ms)],
      ['環境', { html: escapeHtml([run.env?.image, run.env?.os].filter(Boolean).join(' · ')) }],
    ]));
  }

  function load(id) {
    run = runs[SCENARIOS.find((s) => s.id === id)?.run] || null;
    if (!run) { info.say('這份實跑紀錄讀不到。', 'bad'); return; }
    player.setCount(run.steps.length);                                         // 會自動回到第 1 步並重畫
  }
  load(pick.value);
}
