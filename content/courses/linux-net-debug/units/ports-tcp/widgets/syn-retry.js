// SYN 重送與 nc -w：防火牆 DROP 時，-w 給 1、3、10 秒或不設，client 會送出幾個 SYN、何時放棄。
// 讀者先猜 SYN 的個數，再看 runs/syn-w.json 裡 tcpdump 錄到的真實時間點與間隔。
import { parseWatch80 } from './conn-race.js';

const CSS = `
.sr { display: grid; gap: .75rem; }
.sr :is(button):focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.sr-lbl { margin: 0 0 .3rem; font-size: .8rem; font-weight: 700; color: var(--ac-fg-muted); }
.sr code { font-family: var(--ac-font-mono); font-size: .86em; }
.sr-nums { display: flex; flex-wrap: wrap; gap: .3rem; }
.sr-nums .ac-btn { min-width: 40px; min-height: 38px; font-variant-numeric: tabular-nums; }
.sr-track { position: relative; height: 42px; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); overflow: hidden; }
.sr-grid { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--ac-border); }
.sr-syn { position: absolute; top: 9px; width: 4px; height: 24px; margin-left: -2px; border-radius: 2px; background: var(--ac-accent); }
.sr-syn.is-first { background: var(--ac-fg); }
.sr-syn.is-dbl { background: var(--ac-warn); }
.sr-end { position: absolute; top: 0; bottom: 0; width: 3px; margin-left: -1px; background: var(--ac-danger); }
.sr-axis { position: relative; height: 1.1rem; font-size: .72rem; color: var(--ac-fg-subtle); font-variant-numeric: tabular-nums; }
.sr-axis span { position: absolute; transform: translateX(-50%); }
.sr-axis span:first-child { transform: none; }
.sr-list { display: flex; flex-wrap: wrap; gap: .3rem; margin: 0; padding: 0; list-style: none; font-family: var(--ac-font-mono); font-size: .78rem; }
.sr-list li { padding: .15rem .4rem; border: 1px solid var(--ac-border); border-radius: 4px; font-variant-numeric: tabular-nums; }
.sr-list li.is-dbl { border-color: var(--ac-warn); background: var(--ac-warn-soft); }
`;

const OPTS = [
  { id: 'w1', label: '-w 1', step: 2, cmd: 'nc -zv -w 1 web.lab 80' },
  { id: 'w3', label: '-w 3', step: 3, cmd: 'nc -zv -w 3 web.lab 80' },
  { id: 'w10', label: '-w 10', step: 4, cmd: 'nc -zv -w 10 web.lab 80' },
  { id: 'none', label: '不設 -w', step: 5, cmd: 'nc -zv web.lab 80' },
];

export async function mount(el, ctx) {
  const { h, choiceGroup, runStep, termFromStep, inlineMd, note } = ctx.lib;
  ctx.css(CSS);
  const run = await ctx.runs('syn-w');
  const data = Object.fromEntries(OPTS.map((o) => [o.id, { ...o, ...parseWatch80(runStep(run, o.step)?.output) }]));
  const st = ctx.persist('sr', { default: { opt: 'w10', guess: {} }, validate: (v) => v && data[v.opt] && typeof v.guess === 'object', version: 1 });
  let s = st.get();

  const root = h('div', { class: 'sr' });
  const pick = choiceGroup(OPTS.map((o) => ({ id: o.id, label: o.label })), { label: 'nc 的 -w', value: s.opt, variant: 'seg', onChange: (id) => { if (!id) return; s = { ...s, opt: id }; st.set(s); draw(); } });
  const body = h('div', { class: 'sr' });
  root.append(h('div', {}, h('p', { class: 'sr-lbl' }, 'web 上有 DROP 規則。client 執行 nc 時給多少 -w？'), pick.el), body);
  el.append(root);

  function draw() {
    const d = data[s.opt];
    const syns = d.packets.filter((p) => p.dir === 'out' && (p.kind === 'syn' || p.kind === 'retry'));
    const g = s.guess[s.opt];
    const parts = [h('p', { class: 'sr-lbl', html: inlineMd(`先猜：\`${d.cmd}\` 會送出幾個 SYN（含第一個）？`) })];
    const nums = h('div', { class: 'sr-nums', role: 'group', 'aria-label': 'SYN 的個數' }, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => {
      const b = h('button', { type: 'button', class: `ac-btn ac-btn--sm${g === n ? ' ac-btn--primary' : ''}`, 'aria-pressed': String(g === n), disabled: g != null }, String(n));
      b.addEventListener('click', () => { s = { ...s, guess: { ...s.guess, [s.opt]: n } }; st.set(s); draw(); body.querySelector('.sr-track')?.focus(); });
      return b;
    }));
    parts.push(nums);
    if (g != null) {
      const span = Math.max(d.ms, 1000) * 1.04;
      const pct = (ms) => `${(ms / span) * 100}%`;
      const step = span > 30000 ? 10000 : span > 6000 ? 2000 : 1000;
      const track = h('div', { class: 'sr-track', role: 'img', tabindex: '-1', 'aria-label': `${syns.length} 個 SYN，${(d.ms / 1000).toFixed(2)} 秒後放棄` });
      for (let t = step; t < span; t += step) track.append(h('div', { class: 'sr-grid', style: { left: pct(t) } }));
      const gaps = syns.map((p, i) => (i ? p.t - syns[i - 1].t : 0));
      syns.forEach((p, i) => {
        const dbl = i > 1 && gaps[i] > gaps[i - 1] * 1.5;
        track.append(h('span', { class: `sr-syn${i === 0 ? ' is-first' : dbl ? ' is-dbl' : ''}`, style: { left: pct(p.t) } }));
      });
      track.append(h('span', { class: 'sr-end', style: { left: pct(d.ms) } }));
      const ticks = [];
      for (let t = 0; t < span; t += step) ticks.push(h('span', { style: { left: pct(t) } }, `${t / 1000}s`));
      const list = h('ol', { class: 'sr-list', 'aria-label': '每個 SYN 的時間與間隔' }, syns.map((p, i) => h('li', { class: i > 1 && gaps[i] > gaps[i - 1] * 1.5 ? 'is-dbl' : '' },
        `#${i + 1} ${(p.t / 1000).toFixed(2)}s${i ? `（+${(gaps[i] / 1000).toFixed(1)}）` : ''}`)));
      const hit = g === syns.length;
      const why = s.opt === 'none'
        ? '沒有 `-w` 時，nc 等核心自己放棄。前 5 次重送間隔約 1 秒（`tcp_syn_linear_timeouts=4`），之後 2、4、8、16、32 秒倍增；核心依 `tcp_syn_retries=6` 換算出一個**總時間**上限，所以不是只送 7 個，而是 11 個、約 134 秒才印出 `Connection timed out`。'
        : `nc 在 ${d.label.slice(3)} 秒時自己放棄（訊息是 \`timed out: Operation now in progress\`），核心的重送還沒用完。${s.opt === 'w10' ? '第 6 個 SYN 之後間隔從 1 秒變成 2 秒：固定間隔的次數用完，開始倍增。' : '這段時間內的重送都是固定約 1 秒的間隔。'}`;
      parts.push(note({ tone: hit ? 'ok' : 'warn', html: inlineMd(`${hit ? '**猜對了**' : `**是 ${syns.length} 個**`}：${syns.length} 個 SYN，${(d.ms / 1000).toFixed(2)} 秒後放棄。${why}`) }),
        h('div', {}, track, h('div', { class: 'sr-axis', 'aria-hidden': 'true' }, ticks)), list,
        termFromStep({ cmd: d.cmd, output: d.msg, exit_code: d.exit }, { prompt: 'client$' }));
      const again = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost' }, '重新猜');
      again.addEventListener('click', () => { const gg = { ...s.guess }; delete gg[s.opt]; s = { ...s, guess: gg }; st.set(s); draw(); });
      parts.push(again);
    }
    body.replaceChildren(...parts);
  }
  draw();
}
