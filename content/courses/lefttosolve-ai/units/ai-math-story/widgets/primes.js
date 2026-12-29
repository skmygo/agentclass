// 質數階梯：把鏡頭拉遠（數到 50／500／5,000／50,000），看真正的質數個數（階梯）怎麼貼著預估曲線（對數積分 ∫₂ˣ dt/ln t）。
// 兩條線都在瀏覽器裡現算，沒有外部資料。

const CSS = `
.pr { display: grid; gap: .7rem; }
.pr-chart { width: 100%; height: auto; display: block; }
.pr-chart text { font: 12px var(--ac-font-sans); fill: var(--ac-fg-muted); }
.pr-axis { stroke: var(--ac-border-strong); stroke-width: 1; }
.pr-real { fill: none; stroke: var(--ac-accent); stroke-width: 2.5; }
.pr-est { fill: none; stroke: var(--ac-warn); stroke-width: 2; stroke-dasharray: 6 4; }
.pr-legend { display: flex; flex-wrap: wrap; gap: .3rem 1.1rem; font-size: .88rem; color: var(--ac-fg-muted); }
.pr-legend i { display: inline-block; width: 1.6rem; border-top: 3px solid var(--ac-accent); vertical-align: middle; margin-right: .4rem; }
.pr-legend .is-est i { border-top: 3px dashed var(--ac-warn); }
.pr-say { margin: 0; }
`;
const RANGES = [50, 500, 5000, 50000];
const fmt = (n) => n.toLocaleString('en-US');

export function mount(el, ctx) {
  const { h, svg, choiceGroup } = ctx.lib;
  ctx.css(CSS);
  const max = RANGES[RANGES.length - 1];
  const composite = new Uint8Array(max + 1);
  const count = new Uint32Array(max + 1);          // count[n]＝n 以內的質數個數
  const guess = new Float64Array(max + 1);         // guess[n]＝∫₂ⁿ dt/ln t（每格用辛普森法）
  const f = (t) => 1 / Math.log(t);
  for (let n = 2; n <= max; n++) {
    count[n] = count[n - 1] + (composite[n] ? 0 : 1);
    if (!composite[n]) for (let m = n * n; m <= max; m += n) composite[m] = 1;
    if (n > 2) guess[n] = guess[n - 1] + (f(n - 1) + 4 * f(n - 0.5) + f(n)) / 6;
  }

  const L = 48, R = 14, T = 14, B = 34;
  let cur = 50;
  const chart = h('div', {});
  const say = h('p', { class: 'pr-say', 'aria-live': 'polite' });
  const pick = choiceGroup(RANGES.map((n) => ({ id: String(n), label: `數到 ${fmt(n)}` })), { value: '50', label: '數到多少', onChange: (v) => draw(Number(v)) });
  el.append(h('div', { class: 'pr' }, pick.el, chart,
    h('div', { class: 'pr-legend' }, h('span', {}, h('i'), '真正的質數個數'), h('span', { class: 'is-est' }, h('i'), '曲線預估')), say));

  function draw(n) {
    cur = n;
    const W = Math.max(280, Math.min(720, chart.clientWidth || 640));   // 依實際寬度畫，手機上的字才不會縮小
    const H = W < 480 ? 230 : 300;
    const top = Math.max(count[n], guess[n]) * 1.04;
    const x = (v) => L + ((W - L - R) * v) / n;
    const y = (v) => H - B - ((H - T - B) * v) / top;
    const stepN = Math.max(1, Math.floor(n / 500));
    let real = `M${x(0)},${y(0)}`;
    let est = `M${x(2)},${y(0)}`;
    for (let i = stepN; i <= n; i += stepN) {
      real += `H${x(i).toFixed(1)}V${y(count[i]).toFixed(1)}`;
      if (i > 2) est += `L${x(i).toFixed(1)},${y(guess[i]).toFixed(1)}`;
    }
    const est0 = Math.round(guess[n]);
    chart.replaceChildren(svg('svg', { class: 'pr-chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `數到 ${fmt(n)}：真正有 ${fmt(count[n])} 個質數，曲線預估 ${fmt(est0)} 個` },
      svg('line', { class: 'pr-axis', x1: L, y1: H - B, x2: W - R, y2: H - B }),
      svg('line', { class: 'pr-axis', x1: L, y1: T, x2: L, y2: H - B }),
      svg('path', { class: 'pr-real', d: real }),
      svg('path', { class: 'pr-est', d: est }),
      svg('text', { x: L, y: H - 12 }, '0'),
      svg('text', { x: W - R, y: H - 12, 'text-anchor': 'end' }, `數到 ${fmt(n)}`),
      svg('text', { x: L - 6, y: y(count[n]) + 4, 'text-anchor': 'end' }, fmt(count[n]))));
    const gap = Math.abs(est0 - count[n]);
    say.textContent = `數到 ${fmt(n)}，真正有 ${fmt(count[n])} 個質數，曲線預估 ${fmt(est0)} 個，差 ${gap} 個（約 ${((gap / count[n]) * 100).toFixed(1)}%）。`
      + (n === 50 ? '近看是一格一格的階梯，很不整齊。' : n === max ? '遠看幾乎是同一條線，但差的個數還在慢慢變多。黎曼猜想問的是：它會不會永遠都長得這麼慢？' : '拉遠一點，階梯開始貼著曲線走。');
  }
  draw(cur);
  let width = chart.clientWidth;
  new ResizeObserver(() => {
    if (Math.abs(chart.clientWidth - width) < 2) return;
    width = chart.clientWidth;
    draw(cur);
  }).observe(chart);
}
