// 子網路計算器：輸入 IPv4 位址與前綴長度，以位元圖顯示網路位元與主機位元，
// 並算出網路位址、廣播位址、可用主機範圍、子網路遮罩；可把目前網段再切成更小的子網路。
const CSS = `
.sn { display: grid; gap: 1rem; font-size: .95rem; }
.sn-form { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .6rem 1rem; align-items: end; }
.sn-field { display: flex; flex-direction: column; gap: .3rem; min-width: 0; }
.sn-field label { font-size: .8rem; color: var(--ac-fg-muted); font-weight: 600; }
.sn-ip { font: inherit; font-family: var(--ac-font-mono); font-size: 1rem; height: 2.5rem; padding: 0 .75rem; min-width: 0; width: 100%;
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); }
.sn-ip:focus { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.sn-ip[aria-invalid="true"] { border-color: var(--ac-danger); }
.sn-prefix { display: flex; align-items: center; gap: .5rem; }
.sn-prefix output { font-family: var(--ac-font-mono); font-size: 1.15rem; font-weight: 700; min-width: 2.6ch; color: var(--ac-accent); }
.sn-prefix button { width: 2.5rem; height: 2.5rem; border-radius: var(--ac-radius-sm); border: 1px solid var(--ac-border-strong);
  background: var(--ac-bg-elev); color: var(--ac-fg); font: inherit; font-size: 1.1rem; cursor: pointer; }
.sn-prefix button:hover { background: var(--ac-surface); }
.sn-prefix button:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.sn-range { grid-column: 1 / -1; width: 100%; accent-color: var(--ac-accent); }
.sn-bits { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .5rem; }
.sn-octet { display: flex; flex-direction: column; align-items: center; gap: .25rem; min-width: 0; }
.sn-octet__dec { font-family: var(--ac-font-mono); font-weight: 700; }
.sn-octet__bits { display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); width: 100%; gap: 2px; }
.sn-bit { display: grid; place-items: center; height: 1.6rem; border-radius: 3px; font-family: var(--ac-font-mono); font-size: .78rem;
  background: var(--ac-surface); color: var(--ac-fg-muted); transition: background-color .2s, color .2s; }
.sn-bit.is-net { background: var(--ac-accent-soft); color: var(--ac-accent); font-weight: 700; }
.sn-legend { display: flex; flex-wrap: wrap; gap: .3rem 1rem; font-size: .8rem; color: var(--ac-fg-muted); }
.sn-legend i { display: inline-block; width: .8rem; height: .8rem; border-radius: 2px; margin-right: .35rem; vertical-align: -1px; background: var(--ac-surface); border: 1px solid var(--ac-border); }
.sn-legend i.is-net { background: var(--ac-accent-soft); border-color: var(--ac-accent); }
.sn-result { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 12.5rem), 1fr)); gap: .5rem; margin: 0; }
.sn-result div { padding: .55rem .75rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); min-width: 0; }
.sn-result dt { font-size: .75rem; color: var(--ac-fg-subtle); }
.sn-result dd { margin: 0; font-family: var(--ac-font-mono); font-weight: 600; overflow-wrap: anywhere; }
.sn-split { border-top: 1px dashed var(--ac-border); padding-top: .9rem; }
.sn-split__head { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem .75rem; margin-bottom: .6rem; font-size: .875rem; }
.sn-split select { font: inherit; font-size: .875rem; height: 2.25rem; padding: 0 .5rem; border-radius: var(--ac-radius-sm);
  border: 1px solid var(--ac-border-strong); background: var(--ac-bg-elev); color: var(--ac-fg); }
.sn-split ol { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr)); gap: .35rem; }
.sn-split li { display: flex; justify-content: space-between; gap: .5rem; padding: .35rem .6rem; border-radius: var(--ac-radius-sm); background: var(--ac-surface);
  font-family: var(--ac-font-mono); font-size: .8rem; }
.sn-split li.is-mine { background: var(--ac-accent-soft); color: var(--ac-accent); font-weight: 700; }
.sn-split li span:last-child { color: var(--ac-fg-subtle); font-weight: 400; }
.sn-msg { color: var(--ac-danger); font-size: .85rem; min-height: 1.2em; margin: 0; }
@container (max-width: 420px) {
  .sn-bit { height: 1.35rem; font-size: .7rem; }
  .sn-bits { grid-template-columns: repeat(2, minmax(0, 1fr)); row-gap: .6rem; }
}
`;

const toInt = (parts) => parts.reduce((a, n) => ((a << 8) >>> 0) + n, 0) >>> 0;
const fmt = (n) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');
const maskOf = (p) => (p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0);

export function parseIPv4(s) {
  const m = String(s).trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d{1,2}))?$/);
  if (!m) return null;
  const parts = m.slice(1, 5).map(Number);
  if (parts.some((n) => n > 255)) return null;
  const prefix = m[5] == null ? null : Number(m[5]);
  if (prefix != null && prefix > 32) return null;
  return { addr: toInt(parts), prefix };
}

export function calc(addr, prefix) {
  const mask = maskOf(prefix);
  const net = (addr & mask) >>> 0;
  const bcast = (net | (~mask >>> 0)) >>> 0;
  const size = 2 ** (32 - prefix);
  const usable = prefix >= 31 ? size : Math.max(0, size - 2);
  const first = prefix >= 31 ? net : net + 1;
  const last = prefix >= 31 ? bcast : bcast - 1;
  return { mask, net, bcast, size, usable, first, last };
}

export function mount(el, ctx) {
  const { h } = ctx.lib;
  el.append(h('style', {}, CSS));
  const saved = ctx.state.get('v1', null);
  const initIp = saved?.ip || ctx.props.ip || '192.168.10.37';
  const initPrefix = Number(saved?.prefix ?? ctx.props.prefix ?? 26);

  const ipId = `sn-ip-${Math.random().toString(36).slice(2, 8)}`;
  const ip = h('input', { id: ipId, class: 'sn-ip', type: 'text', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false', value: initIp });
  const out = h('output', { 'aria-live': 'polite' }, `/${initPrefix}`);
  const range = h('input', { class: 'sn-range', type: 'range', min: '1', max: '32', value: String(initPrefix), 'aria-label': '前綴長度（網路位元數）' });
  const minus = h('button', { type: 'button', 'aria-label': '前綴減 1' }, '−');
  const plus = h('button', { type: 'button', 'aria-label': '前綴加 1' }, '+');
  const msg = h('p', { class: 'sn-msg', role: 'status' });
  const bits = h('div', { class: 'sn-bits', 'aria-hidden': 'true' });
  const result = h('dl', { class: 'sn-result' });
  const splitSel = h('select', { 'aria-label': '切成更小的子網路' });
  const splitList = h('ol');
  const split = h('div', { class: 'sn-split' },
    h('div', { class: 'sn-split__head' }, h('span', {}, '把這個網段再切成'), splitSel), splitList);

  el.append(h('div', { class: 'sn' },
    h('div', { class: 'sn-form' },
      h('div', { class: 'sn-field' }, h('label', { for: ipId }, 'IPv4 位址（可直接輸入 CIDR，例如 10.0.0.9/20）'), ip),
      h('div', { class: 'sn-field' }, h('label', {}, '前綴長度'), h('div', { class: 'sn-prefix' }, minus, out, plus)),
      range),
    msg,
    h('div', {}, bits, h('p', { class: 'sn-legend' }, h('span', {}, h('i', { class: 'is-net' }), '網路位元（前綴）'), h('span', {}, h('i'), '主機位元'))),
    result,
    split));

  let addr = parseIPv4(initIp)?.addr ?? toInt([192, 168, 10, 37]);
  let prefix = initPrefix;
  let splitTo = saved?.splitTo ?? null;

  function render() {
    out.textContent = `/${prefix}`;
    range.value = String(prefix);
    minus.disabled = prefix <= 1;
    plus.disabled = prefix >= 32;
    const r = calc(addr, prefix);
    bits.replaceChildren(...[24, 16, 8, 0].map((shift, oi) => {
      const octet = (addr >>> shift) & 255;
      return h('div', { class: 'sn-octet' },
        h('span', { class: 'sn-octet__dec' }, String(octet)),
        h('span', { class: 'sn-octet__bits' }, ...Array.from({ length: 8 }, (_, bi) => {
          const idx = oi * 8 + bi;
          return h('span', { class: `sn-bit${idx < prefix ? ' is-net' : ''}` }, String((octet >> (7 - bi)) & 1));
        })));
    }));
    const row = (k, v) => h('div', {}, h('dt', {}, k), h('dd', {}, v));
    result.replaceChildren(
      row('網路位址', `${fmt(r.net)}/${prefix}`),
      row('子網路遮罩', fmt(r.mask)),
      row('廣播位址', prefix >= 31 ? '（/31、/32 沒有廣播位址）' : fmt(r.bcast)),
      row('可用主機範圍', r.usable ? `${fmt(r.first)} – ${fmt(r.last)}` : '—'),
      row('可用主機數', `${r.usable.toLocaleString('zh-TW')} 台`),
      row('位址總數', `2^${32 - prefix} = ${r.size.toLocaleString('zh-TW')}`),
    );
    // 切子網路：最多列 64 個
    const options = [];
    for (let p = prefix + 1; p <= Math.min(32, prefix + 8); p++) options.push(p);
    if (!options.includes(splitTo)) splitTo = options[Math.min(1, options.length - 1)] ?? null;
    splitSel.replaceChildren(...options.map((p) => h('option', { value: String(p), selected: p === splitTo }, `/${p}（${2 ** (p - prefix)} 個子網路）`)));
    split.hidden = !options.length;
    if (splitTo) {
      const count = 2 ** (splitTo - prefix);
      const step = 2 ** (32 - splitTo);
      const shown = Math.min(count, 64);
      splitList.replaceChildren(...Array.from({ length: shown }, (_, i) => {
        const n = (r.net + i * step) >>> 0;
        const mine = addr >= n && addr <= n + step - 1;
        return h('li', { class: mine ? 'is-mine' : '' }, h('span', {}, `${fmt(n)}/${splitTo}`), h('span', {}, mine ? '← 你的位址' : `${Math.max(splitTo >= 31 ? step : step - 2, 0)} 台`));
      }), ...(count > shown ? [h('li', {}, h('span', {}, `…還有 ${count - shown} 個`), h('span'))] : []));
    }
    ctx.state.set('v1', { ip: ip.value, prefix, splitTo });
  }

  ip.addEventListener('input', () => {
    const v = parseIPv4(ip.value);
    if (!v) {
      ip.setAttribute('aria-invalid', 'true');
      msg.textContent = '請輸入 IPv4 位址，四段 0–255 的數字，例如 192.168.10.37 或 10.0.0.9/20。';
      return;
    }
    ip.removeAttribute('aria-invalid');
    msg.textContent = '';
    addr = v.addr;
    if (v.prefix != null && v.prefix >= 1) prefix = v.prefix;
    render();
  });
  range.addEventListener('input', () => { prefix = Number(range.value); render(); });
  minus.addEventListener('click', () => { prefix = Math.max(1, prefix - 1); render(); });
  plus.addEventListener('click', () => { prefix = Math.min(32, prefix + 1); render(); });
  splitSel.addEventListener('change', () => { splitTo = Number(splitSel.value); render(); });
  render();
}
