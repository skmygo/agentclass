// 重送指紋：router 往 web 的方向設定 0／10／30／50% 掉包，client 連續 curl 10 次（runs/loss-rates.json）。
// 讀者先猜「10 次裡有幾次會慢」，再揭曉每次的耗時，並拆成「交握」與「交握後」兩段——SYN 掉了慢在前段（約 1 秒一跳），
// 請求掉了慢在後段（0.2 秒起跳）。
const CSS = `
.rt { display: grid; gap: .75rem; }
.rt button:focus-visible, .rt input:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.rt-guess { display: grid; gap: .4rem; padding: .6rem .7rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); }
.rt-guess label { font-size: .9rem; font-weight: 700; }
.rt-guess__row { display: flex; flex-wrap: wrap; align-items: center; gap: .6rem; }
.rt-guess input[type=range] { flex: 1 1 12rem; min-height: 36px; accent-color: var(--ac-accent); }
.rt-guess output { min-width: 3.5rem; font-variant-numeric: tabular-nums; font-weight: 700; }
.rt-guess .ac-btn { min-height: 36px; }
.rt-legend { display: flex; flex-wrap: wrap; gap: .4rem 1rem; font-size: .8rem; color: var(--ac-fg-muted); }
.rt-legend span::before { content: ""; display: inline-block; width: .9rem; height: .6rem; border-radius: 2px; margin-right: .3rem; vertical-align: middle; }
.rt-legend .l-c::before { background: var(--ac-warn); } .rt-legend .l-d::before { background: var(--ac-accent); }
.rt-rows { display: grid; gap: .25rem; }
.rt-row { display: grid; grid-template-columns: 2.2rem minmax(0, 1fr) 4.6rem; gap: .45rem; align-items: center; min-height: 32px; padding: 0 .2rem;
  border: 1px solid transparent; border-radius: 6px; background: none; color: var(--ac-fg); font: inherit; text-align: left; cursor: pointer; }
.rt-row:hover { border-color: var(--ac-border-strong); }
.rt-row[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.rt-row__n { font-size: .78rem; color: var(--ac-fg-subtle); font-variant-numeric: tabular-nums; }
.rt-track { position: relative; height: 14px; border-radius: 4px; background: var(--ac-surface); }
.rt-seg { position: absolute; top: 2px; bottom: 2px; }
.rt-seg.c { background: var(--ac-warn); border-radius: 3px 0 0 3px; } .rt-seg.d { background: var(--ac-accent); border-radius: 0 3px 3px 0; }
.rt-dot { position: absolute; top: 3px; width: 8px; height: 8px; margin-left: -1px; border-radius: 50%; background: var(--ac-ok); }
.rt-tick { position: absolute; top: -2px; bottom: -2px; border-left: 1px dashed var(--ac-border-strong); }
.rt-val { font-family: var(--ac-font-mono); font-size: .78rem; text-align: right; font-variant-numeric: tabular-nums; }
.rt-axis { position: relative; height: 1.1rem; font-size: .7rem; font-family: var(--ac-font-mono); color: var(--ac-fg-subtle); }
.rt-axis span { position: absolute; transform: translateX(-50%); }
.rt-sum { margin: 0; font-size: .92rem; line-height: 1.75; }
.rt-hidden { color: var(--ac-fg-subtle); font-size: .88rem; margin: 0; }
.rt .ac-wterm-wrap { margin: 0; }
`;

const RATES = [
  { id: '0', label: '0%', step: 1 },
  { id: '10', label: '10%', step: 3 },
  { id: '30', label: '30%', step: 5 },
  { id: '50', label: '50%', step: 7 },
];
const MAX = 4.5; // 時間軸 0～4.5 秒
const SLOW = 0.1;

export function parse(output) {
  return String(output).split('\n').map((l) => l.match(/^(\d+) connect=([\d.]+) total=([\d.]+)/)).filter(Boolean)
    .map((m) => ({ n: Number(m[1]), connect: Number(m[2]), total: Number(m[3]) }));
}

function explain(r) {
  const data = r.total - r.connect;
  const parts = [];
  if (r.connect >= 0.5) parts.push(`交握花了 **${r.connect.toFixed(2)} 秒**：SYN（或回來的 SYN-ACK）掉了，約 ${Math.round(r.connect)} 次重送——這台機器前幾次 SYN 重送的間隔是 1 秒。`);
  if (data >= 0.15) parts.push(`交握後又等了 **${data.toFixed(2)} 秒**：送出的請求（或確認）掉了，要等重送逾時——最短 0.2 秒，連續掉會一次比一次久。`);
  if (!parts.length) parts.push(`總共 ${(r.total * 1000).toFixed(1)} ms：這一次沒有碰到掉包。`);
  return parts.join(' ');
}

export async function mount(el, ctx) {
  const { h, inlineMd, choiceGroup, termFromStep, runStep, note } = ctx.lib;
  const run = await ctx.runs('loss-rates');
  ctx.css(CSS);
  const data = Object.fromEntries(RATES.map((r) => [r.id, parse(runStep(run, r.step).output)]));

  const st = ctx.persist('rt', { default: { rate: '30', guesses: {} }, validate: (v) => v && typeof v.rate === 'string' && typeof v.guesses === 'object', version: 1 });
  let s = st.get();
  let sel = null;
  let timer = null;

  const pick = choiceGroup(RATES.map((r) => ({ id: r.id, label: `掉包 ${r.label}` })), {
    label: 'router 往 web 方向的掉包率', value: s.rate, variant: 'seg',
    onChange: (id) => { s = { ...s, rate: id }; st.set(s); sel = null; render(); },
  });
  const body = h('div', { class: 'rt' });
  el.append(h('div', { class: 'rt' }, pick.el, body));

  function render() {
    clearTimeout(timer);
    const rate = RATES.find((r) => r.id === s.rate);
    const rows = data[rate.id];
    const slow = rows.filter((r) => r.total >= SLOW).length;
    const guess = s.guesses[rate.id];
    if (guess == null) {
      // 先猜
      const range = h('input', { type: 'range', min: 0, max: 10, step: 1, value: 3, id: `rt-g-${rate.id}` });
      const out = h('output', {}, '3 次');
      range.addEventListener('input', () => { out.textContent = `${range.value} 次`; });
      const go = h('button', { type: 'button', class: 'ac-btn ac-btn--primary ac-btn--sm' }, '連 10 次 curl，看結果');
      go.addEventListener('click', () => {
        s = { ...s, guesses: { ...s.guesses, [rate.id]: Number(range.value) } };
        st.set(s);
        render();
      });
      body.replaceChildren(h('div', { class: 'rt-guess' },
        h('label', { for: range.id }, `先猜：掉包 ${rate.label} 時，連續 curl 10 次，有幾次會比平常（約 1 ms）慢上 0.1 秒以上？`),
        h('div', { class: 'rt-guess__row' }, range, out, go)),
      h('p', { class: 'rt-hidden' }, '（結果取自實驗室裡真的連 10 次的紀錄；猜完才顯示。）'));
      return;
    }
    const pct = (t) => `${(Math.min(t, MAX) / MAX) * 100}%`;
    const legend = h('div', { class: 'rt-legend' }, h('span', { class: 'l-c' }, '交握（SYN 重送慢在這段）'), h('span', { class: 'l-d' }, '交握後到收完回應（請求重送慢在這段）'));
    const ticks = [0.2, 1, 2, 3, 4];
    const detail = note({ tone: 'info', html: '點任一列，看這一次慢在哪裡。' });
    const rowEls = rows.map((r, k) => {
      const track = h('span', { class: 'rt-track' }, ...ticks.map((t) => h('span', { class: 'rt-tick', style: { left: pct(t) } })));
      if (r.total < SLOW) track.append(h('span', { class: 'rt-dot', style: { left: '0%' } }));
      else {
        track.append(h('span', { class: 'rt-seg c', style: { left: '0%', width: pct(r.connect) } }));
        track.append(h('span', { class: 'rt-seg d', style: { left: pct(r.connect), width: `calc(${pct(r.total)} - ${pct(r.connect)})` } }));
      }
      const b = h('button', { type: 'button', class: 'rt-row', 'aria-pressed': String(sel === k), 'aria-label': `第 ${r.n} 次：總共 ${r.total.toFixed(3)} 秒，交握 ${r.connect.toFixed(3)} 秒` },
        h('span', { class: 'rt-row__n' }, `#${r.n}`), track, h('span', { class: 'rt-val' }, r.total < 0.01 ? `${(r.total * 1000).toFixed(1)} ms` : `${r.total.toFixed(2)} s`));
      b.addEventListener('click', () => {
        sel = k;
        rowEls.forEach((x, i) => x.setAttribute('aria-pressed', String(i === k)));
        detail.say(inlineMd(`**第 ${r.n} 次**（connect ${r.connect.toFixed(3)} 秒、total ${r.total.toFixed(3)} 秒）：${explain(r)}`), 'info');
      });
      return b;
    });
    const axis = h('div', { class: 'rt-row', style: { cursor: 'default' }, 'aria-hidden': 'true' }, h('span'),
      h('span', { class: 'rt-axis' }, ...[0, 1, 2, 3, 4].map((t) => h('span', { style: { left: pct(t) } }, `${t}s`))), h('span'));
    const synSlow = rows.filter((r) => r.connect >= 0.5).length;
    const dataSlow = rows.filter((r) => r.total - r.connect >= 0.15).length;
    const diff = guess - slow;
    let sum = `你猜 **${guess}** 次，實際 **${slow}** 次比平常慢（SYN 重送 ${synSlow} 次、請求重送 ${dataSlow} 次）。`;
    if (rate.id === '0') sum += '沒有掉包時，10 次都在 2 ms 以內。';
    else if (rate.id === '10' && slow === 0) sum += '這 10 次剛好**一次都沒碰到**：每次 curl 只有 SYN 和請求這兩個去程封包「掉了會讓人等」，一次乾淨的機率約 0.9² ≈ 81%，連續 10 次都乾淨約 12%——不常見，但這次真的發生了。這就是「測幾次都正常」不能排除掉包的原因。';
    else sum += `慢的那幾次集中在固定的間隔：**0.2 秒**附近（請求掉了）與 **1 秒的倍數**（SYN 掉了，掉幾次就多幾秒）。看到耗時是固定間隔的倍數，就是重送的指紋。`;
    if (rate.id !== '0' && Math.abs(diff) >= 3) sum += ' 掉包是機率，猜不準很正常——這正是要用大量樣本看比例的原因。';
    const again = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost' }, '重猜這個掉包率');
    again.addEventListener('click', () => { const g = { ...s.guesses }; delete g[rate.id]; s = { ...s, guesses: g }; st.set(s); render(); });
    body.replaceChildren(legend, h('div', { class: 'rt-rows' }, ...rowEls, axis), detail,
      h('p', { class: 'rt-sum', html: inlineMd(sum) }),
      termFromStep(runStep(run, rate.step), { prompt: 'client$' }), h('div', {}, again));
    // 逐列出現：像真的一次一次在跑
    if (!ctx.reducedMotion) {
      rowEls.forEach((r) => { r.style.visibility = 'hidden'; });
      let i = 0;
      const tick = () => { if (i < rowEls.length) { rowEls[i].style.visibility = ''; i += 1; timer = setTimeout(tick, 120); } };
      tick();
    }
  }

  render();
  return () => clearTimeout(timer);
}
