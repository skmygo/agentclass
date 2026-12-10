// 子網路計算器：示範 ctx.props、ctx.data、ctx.state、ctx.onResize、ctx.lib，以及用 --ac-* 變數取色（自動跟深淺色）。
const STYLE = `
.subnet { padding: 1rem 1.1rem 1.2rem; font-size: .9rem; }
.subnet__row { display: flex; flex-wrap: wrap; gap: .6rem 1rem; align-items: end; }
.subnet label { display: grid; gap: .3rem; font-size: .8rem; color: var(--ac-fg-muted); }
.subnet input[type=text] { min-height: 2.4rem; padding: .3rem .6rem; border: 1px solid var(--ac-border-strong); border-radius: 6px;
  background: var(--ac-bg); color: var(--ac-fg); font: 500 1rem var(--ac-font-mono); width: 17ch; max-width: 100%; }
.subnet input[type=range] { width: min(16rem, 60vw); accent-color: var(--ac-accent); min-height: 2.4rem; }
.subnet input:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.subnet__presets { display: flex; gap: .3rem; flex-wrap: wrap; }
.subnet__bits { display: grid; grid-template-columns: repeat(32, minmax(0, 1fr)); gap: 2px; margin: 1rem 0 .4rem; font: 600 .72rem var(--ac-font-mono); }
.subnet.is-narrow .subnet__bits { grid-template-columns: repeat(16, minmax(0, 1fr)); }
.subnet__bit { display: grid; place-items: center; height: 1.7rem; border-radius: 3px; background: var(--ac-surface); color: var(--ac-fg-muted); }
.subnet__bit.is-net { background: var(--ac-accent-soft); color: var(--ac-accent); }
.subnet__bit.is-octet { margin-left: 4px; }
.subnet.is-narrow .subnet__bit:nth-child(17) { margin-left: 0; }
.subnet__legend { display: flex; gap: 1rem; font-size: .75rem; color: var(--ac-fg-subtle); }
.subnet__legend span::before { content: ""; display: inline-block; width: .7rem; height: .7rem; border-radius: 2px; margin-right: .3rem; vertical-align: -1px; background: var(--ac-surface); }
.subnet__legend .net::before { background: var(--ac-accent-soft); outline: 1px solid var(--ac-accent); }
.subnet dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: .35rem 1rem; margin: 1rem 0 0; }
.subnet dt { color: var(--ac-fg-muted); }
.subnet dd { margin: 0; font-family: var(--ac-font-mono); color: var(--ac-fg); overflow-wrap: anywhere; }
.subnet__err { color: var(--ac-danger); font-size: .85rem; min-height: 1.3em; margin-top: .4rem; }
`;

const toInt = (ip) => ip.split('.').reduce((a, o) => (a << 8) + Number(o), 0) >>> 0;
const toIp = (n) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');

export function mount(el, ctx) {
  const { h } = ctx.lib;
  const presets = Array.isArray(ctx.data?.presets) ? ctx.data.presets : [];
  const saved = ctx.state.get('cidr', ctx.props.cidr || '192.168.10.37/26');
  let [ip, prefix] = saved.split('/');
  prefix = Number(prefix) || 24;

  const ipInput = h('input', { type: 'text', value: ip, 'aria-label': 'IPv4 位址', inputmode: 'decimal', spellcheck: 'false' });
  const range = h('input', { type: 'range', min: '0', max: '32', value: String(prefix), 'aria-label': '前綴長度' });
  const prefixOut = h('output', { style: { font: '600 1rem var(--ac-font-mono)', color: 'var(--ac-fg)' } });
  const bits = h('div', { class: 'subnet__bits', 'aria-hidden': 'true' });
  const dl = h('dl');
  const err = h('div', { class: 'subnet__err', role: 'status' });
  const presetBtns = presets.map((p) => h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { [ipInput.value, range.value] = p.cidr.split('/'); update(); } }, p.label));
  const root = h('div', { class: 'subnet' },
    h('style', {}, STYLE),
    h('div', { class: 'subnet__row' },
      h('label', {}, 'IPv4 位址', ipInput),
      h('label', {}, h('span', {}, '前綴長度 /', prefixOut), range),
      presetBtns.length ? h('div', { class: 'subnet__presets' }, presetBtns) : null),
    bits,
    h('div', { class: 'subnet__legend' }, h('span', { class: 'net' }, '網路位元'), h('span', {}, '主機位元')),
    dl, err);
  el.append(root);

  function update() {
    const v = ipInput.value.trim();
    const p = Number(range.value);
    prefixOut.textContent = p;
    if (!/^(\d{1,3})(\.\d{1,3}){3}$/.test(v) || v.split('.').some((o) => Number(o) > 255)) {
      err.textContent = '請輸入合法的 IPv4 位址，例如 10.0.0.5';
      return;
    }
    err.textContent = '';
    ctx.state.set('cidr', `${v}/${p}`);
    const addr = toInt(v);
    const mask = p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0;
    const net = (addr & mask) >>> 0;
    const bc = (net | (~mask >>> 0)) >>> 0;
    const hosts = p >= 31 ? (p === 32 ? 1 : 2) : 2 ** (32 - p) - 2;
    bits.textContent = '';
    for (let i = 0; i < 32; i++) {
      bits.append(h('span', { class: `subnet__bit${i < p ? ' is-net' : ''}${i % 8 === 0 && i ? ' is-octet' : ''}` }, String((addr >>> (31 - i)) & 1)));
    }
    const rows = [
      ['子網路遮罩', `${toIp(mask)}（/${p}）`],
      ['網路位址', toIp(net)],
      ['廣播位址', p >= 31 ? '（無）' : toIp(bc)],
      ['可用主機', p >= 31 ? `${toIp(net)} – ${toIp(bc)}` : `${toIp(net + 1)} – ${toIp(bc - 1)}`],
      ['主機數', hosts.toLocaleString('zh-TW')],
    ];
    dl.textContent = '';
    for (const [k, val] of rows) dl.append(h('dt', {}, k), h('dd', {}, val));
  }
  ipInput.addEventListener('input', update);
  range.addEventListener('input', update);
  const stop = ctx.onResize(({ width }) => root.classList.toggle('is-narrow', width < 520));
  update();
  return () => { stop(); root.remove(); };
}
