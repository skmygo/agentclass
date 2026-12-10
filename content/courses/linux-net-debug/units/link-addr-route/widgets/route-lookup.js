// 路由查詢模擬器：選一台機器、一個目的地 IP，看核心怎麼在路由表裡挑出「前綴最長的符合項」，
// 決定直接送（同網段，ARP 問目的地）還是交給閘道（ARP 問閘道）。路由表取自 runs/route.json 的真機 `ip route` 輸出；
// 有錄到的組合，旁邊附上真機 `ip route get` 的輸出對照。
const CSS = `
.rl { display: grid; gap: .8rem; }
.rl-row { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem .6rem; }
.rl-lbl { font-size: .82rem; font-weight: 700; color: var(--ac-fg-muted); min-width: 4.5em; }
.rl-chip { min-height: 36px; padding: .3rem .65rem; border: 1px solid var(--ac-border-strong); border-radius: 999px;
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .85rem; cursor: pointer; }
.rl-chip[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); }
.rl-chip.is-fault[aria-pressed="true"] { background: var(--ac-danger); border-color: var(--ac-danger); color: var(--ac-accent-fg); }
.rl button:focus-visible, .rl input:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.rl-ip { width: 11em; min-height: 36px; padding: 0 .55rem; font: inherit; font-family: var(--ac-font-mono); font-size: .9rem;
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); }
.rl-ip[aria-invalid="true"] { border-color: var(--ac-danger); }
.rl-quick { min-height: 36px; padding: .25rem .55rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: transparent; color: var(--ac-fg); font-family: var(--ac-font-mono); font-size: .78rem; cursor: pointer; }
.rl-table { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.rl-route { display: grid; grid-template-columns: 2rem minmax(0, 1fr); gap: .1rem .5rem; padding: .45rem .6rem;
  border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.rl-route.is-match { border-color: var(--ac-border-strong); }
.rl-route.is-win { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.rl-mark { grid-row: span 2; font-weight: 700; text-align: center; font-size: .95rem; padding-top: .05rem; }
.rl-route.is-win .rl-mark { color: var(--ac-accent); }
.rl-route.is-miss .rl-mark { color: var(--ac-fg-subtle); }
.rl-line { font-family: var(--ac-font-mono); font-size: .82rem; overflow-wrap: anywhere; }
.rl-why { font-size: .8rem; color: var(--ac-fg-muted); }
.rl-bits { font-family: var(--ac-font-mono); font-size: .74rem; letter-spacing: .02em; color: var(--ac-fg-subtle); overflow-wrap: anywhere; }
.rl-bits b { color: var(--ac-fg); font-weight: 700; }
.rl-bits .rl-x { color: var(--ac-danger); font-weight: 700; }
.rl-empty { margin: 0; padding: .5rem .7rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); font-size: .88rem; color: var(--ac-fg-muted); }
.rl-out { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .6rem; }
.rl-card { display: grid; gap: .35rem; align-content: start; min-width: 0; }
.rl-card h4 { margin: 0; font-size: .8rem; color: var(--ac-fg-subtle); font-weight: 700; }
.rl-term { margin: 0; padding: .55rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-term-bg); color: var(--ac-term-fg);
  font-family: var(--ac-font-mono); font-size: .8rem; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.rl-term .rl-p { color: var(--ac-term-prompt); }
.rl-term .rl-m { color: var(--ac-term-muted); }
.rl-explain { margin: 0; padding: .6rem .8rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft);
  border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; font-size: .92rem; line-height: 1.75; }
.rl-explain.is-bad { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.rl-explain code { font-family: var(--ac-font-mono); font-size: .88em; }
@container (max-width: 560px) {
  .rl-out { grid-template-columns: 1fr; }
  .rl-lbl { min-width: 100%; }
}
`;

// 實驗室裡真的存在的位址（用來判斷 ARP 問不問得到）
const KNOWN = {
  '192.168.77.10': 'client', '192.168.77.254': 'router 的 eth0', '192.168.88.254': 'router 的 eth1',
  '192.168.88.20': 'web', '192.168.77.1': 'Docker 主機（lan 網段的閘道）', '192.168.88.1': 'Docker 主機（dmz 網段的閘道）',
};

// 每台機器的路由表來自 route.json 的哪一步；可套用的故障
const HOSTS = {
  client: { step: 1, faults: [['ok', '正常'], ['gw', '閘道寫成 .253'], ['nodef', '預設路由不見'], ['down', 'eth0 關掉']] },
  router: { step: 6, faults: [['ok', '正常']] },
  web: { step: 8, faults: [['ok', '正常'], ['nodef', '預設路由不見']] },
};
const QUICK = ['192.168.88.20', '192.168.77.254', '192.168.77.10', '192.168.88.254', '8.8.8.8'];

// 真機對照：主機／狀態／目的地 → [紀錄名稱, 第幾步]
const REAL = {
  'client|ok|192.168.88.20': ['route', 2],
  'client|ok|192.168.77.254': ['route', 3],
  'router|ok|192.168.88.20': ['route', 7],
  'web|ok|192.168.77.10': ['route', 9],
  'client|gw|192.168.88.20': ['gateway', 3],
  'client|nodef|192.168.88.20': ['link', 11],
  'web|nodef|192.168.77.10': ['return', 7],
};

const ipToInt = (s) => s.split('.').reduce((a, n) => ((a << 8) + Number(n)) >>> 0, 0);
const isIp = (s) => /^\d{1,3}(\.\d{1,3}){3}$/.test(s) && s.split('.').every((n) => Number(n) <= 255);
const bits = (n) => (n >>> 0).toString(2).padStart(32, '0');

// 解析 `ip route` 的一行
function parseRoute(line) {
  const t = line.trim().split(/\s+/);
  if (!t[0]) return null;
  const r = { text: line.trim(), dst: t[0], via: null, dev: null, src: null };
  for (let i = 1; i < t.length - 1; i += 1) {
    if (t[i] === 'via') r.via = t[i + 1];
    if (t[i] === 'dev') r.dev = t[i + 1];
    if (t[i] === 'src') r.src = t[i + 1];
  }
  if (r.dst === 'default') { r.net = 0; r.len = 0; } else {
    const [a, l] = r.dst.split('/');
    if (!isIp(a)) return null;
    r.len = l == null ? 32 : Number(l);
    r.net = r.len === 0 ? 0 : (ipToInt(a) & ((0xffffffff << (32 - r.len)) >>> 0)) >>> 0;
  }
  return r;
}

export async function mount(el, ctx) {
  const { h, inlineMd, escapeHtml } = ctx.lib;
  const recs = {};
  await Promise.all(['route', 'gateway', 'link', 'return'].map(async (n) => { recs[n] = await ctx.runs(n); }));
  el.append(h('style', {}, CSS));

  const tables = {};
  for (const [k, v] of Object.entries(HOSTS)) {
    tables[k] = recs.route.steps[v.step - 1].output.split('\n').map(parseRoute).filter(Boolean);
  }

  const saved = ctx.state.get('v', { host: 'client', fault: 'ok', dst: '192.168.88.20' });
  let host = HOSTS[saved.host] ? saved.host : 'client';
  let fault = HOSTS[host].faults.some(([f]) => f === saved.fault) ? saved.fault : 'ok';

  const hostRow = h('div', { class: 'rl-row', role: 'group', 'aria-label': '在哪台機器上查' }, h('span', { class: 'rl-lbl' }, '機器'));
  const hostBtns = Object.keys(HOSTS).map((k) => {
    const b = h('button', { type: 'button', class: 'rl-chip' }, k);
    b.addEventListener('click', () => { host = k; fault = 'ok'; if (dstIn.value === QUICK[0] && k === 'web') dstIn.value = '192.168.77.10'; render(); }, { signal: ctx.signal });
    hostRow.append(b);
    return [k, b];
  });
  const faultRow = h('div', { class: 'rl-row', role: 'group', 'aria-label': '狀態' });
  const dstIn = h('input', { class: 'rl-ip', type: 'text', inputmode: 'decimal', value: saved.dst, 'aria-label': '目的地 IP', spellcheck: 'false' });
  const quick = QUICK.map((ip) => {
    const b = h('button', { type: 'button', class: 'rl-quick' }, ip);
    b.addEventListener('click', () => { dstIn.value = ip; render(); }, { signal: ctx.signal });
    return b;
  });
  const dstRow = h('div', { class: 'rl-row' }, h('span', { class: 'rl-lbl' }, '目的地'), dstIn, ...quick);
  const table = h('ol', { class: 'rl-table', 'aria-label': '路由表' });
  const out = h('div', { class: 'rl-out' });
  const explain = h('p', { class: 'rl-explain', 'aria-live': 'polite' });
  el.append(h('div', { class: 'rl' }, hostRow, faultRow, dstRow,
    h('p', { class: 'rl-lbl', style: 'margin:0' }, '路由表（由上往下比對，前綴最長的勝出）'), table, explain, out));
  dstIn.addEventListener('input', render, { signal: ctx.signal });

  // 依故障修改路由表（與真機行為一致：關網卡會移除該介面的所有路由）
  function currentTable() {
    const base = tables[host].map((r) => ({ ...r }));
    if (fault === 'gw') return base.map((r) => (r.dst === 'default' ? parseRoute(r.text.replace(r.via, '192.168.77.253')) : r));
    if (fault === 'nodef') return base.filter((r) => r.dst !== 'default');
    if (fault === 'down') return [];
    return base;
  }

  function render() {
    hostBtns.forEach(([k, b]) => b.setAttribute('aria-pressed', String(k === host)));
    faultRow.replaceChildren(h('span', { class: 'rl-lbl' }, '狀態'), ...HOSTS[host].faults.map(([f, label]) => {
      const b = h('button', { type: 'button', class: `rl-chip${f === 'ok' ? '' : ' is-fault'}`, 'aria-pressed': String(f === fault) }, label);
      b.addEventListener('click', () => { fault = f; render(); }, { signal: ctx.signal });
      return b;
    }));
    const dst = dstIn.value.trim();
    const ok = isIp(dst);
    dstIn.setAttribute('aria-invalid', String(!ok));
    ctx.state.set('v', { host, fault, dst });
    const routes = currentTable();
    if (!ok) {
      table.replaceChildren(...routes.map((r) => h('li', { class: 'rl-route' }, h('span', { class: 'rl-mark' }, ''), h('span', { class: 'rl-line' }, r.text))));
      explain.className = 'rl-explain is-bad';
      explain.textContent = '請輸入 IPv4 位址，例如 192.168.88.20。';
      out.replaceChildren();
      return;
    }
    const d = ipToInt(dst);
    let win = null;
    const rows = routes.map((r) => {
      const mask = r.len === 0 ? 0 : (0xffffffff << (32 - r.len)) >>> 0;
      const match = ((d & mask) >>> 0) === r.net;
      if (match && (!win || r.len > win.len)) win = r;
      return { r, match };
    });
    if (!rows.length) {
      table.replaceChildren(h('li', {}, h('p', { class: 'rl-empty' }, '（路由表是空的：eth0 關掉時，核心把經過它的路由全部移除了）')));
    } else {
      const db = bits(d);
      table.replaceChildren(...rows.map(({ r, match }) => {
        const nb = bits(r.net);
        let bitHtml = '';
        if (r.len === 0) bitHtml = '前綴長度 0：不必比對任何位元，什麼位址都符合';
        else {
          const head = db.slice(0, r.len);
          const diff = [...head].map((c, i) => (c === nb[i] ? c : `<span class="rl-x">${c}</span>`)).join('');
          bitHtml = `目的地前 ${r.len} 位元 <b>${diff}</b>${db.slice(r.len)}`;
        }
        const why = match ? (r === win ? `符合，前綴 /${r.len}——最長，勝出` : `符合，但前綴 /${r.len} 比較短`) : `不符合：前 ${r.len} 位元和 ${r.dst} 不同`;
        return h('li', { class: `rl-route ${match ? 'is-match' : 'is-miss'}${r === win ? ' is-win' : ''}` },
          h('span', { class: 'rl-mark', 'aria-hidden': 'true' }, r === win ? '★' : match ? '○' : '×'),
          h('span', { class: 'rl-line' }, r.text),
          h('span', {}, h('span', { class: 'rl-why' }, why), h('div', { class: 'rl-bits', html: bitHtml })));
      }));
    }

    // 模擬 `ip route get` 的結果與下一步
    let sim; let text; let bad = false;
    if (!win) {
      sim = 'RTNETLINK answers: Network is unreachable';
      text = '沒有任何路由符合，核心連封包都不送，直接回錯誤。程式看到的是「Network is unreachable」，curl 會在 0 ms 失敗。';
      bad = true;
    } else {
      const src = win.src || routes.find((r) => r.dev === win.dev && r.src)?.src || '?';
      sim = `${dst} ${win.via ? `via ${win.via} ` : ''}dev ${win.dev} src ${src}`;
      const nextHop = win.via || dst;
      const who = KNOWN[nextHop];
      if (dst === src) {
        text = `這是 ${host} 自己的位址。`;
      } else if (win.via) {
        text = `${dst} 不在直連網段，交給閘道 \`${win.via}\`。實際送出前，${host} 要先用 ARP 問「${win.via} 的 MAC 是多少」，封包的目的 MAC 填閘道的，目的 IP 仍是 ${dst}。`;
        if (!who) { text += ` **但 ${win.via} 在實驗室裡沒有任何機器**：ARP 問不到，鄰居表會出現 \`FAILED\`，封包一個也送不出去。`; bad = true; }
      } else {
        text = `${dst} 就在 \`${win.dst}\` 這個直連網段，直接從 ${win.dev} 送出：用 ARP 問 ${dst} 自己的 MAC。`;
        if (!who) { text += ` 不過 ${dst} 在實驗室裡沒有機器，ARP 會問不到。`; bad = true; }
      }
    }
    explain.className = `rl-explain${bad ? ' is-bad' : ''}`;
    explain.innerHTML = inlineMd(text);

    const simPre = h('pre', { class: 'rl-term' });
    simPre.innerHTML = `<span class="rl-p">${host}$</span> ip route get ${escapeHtml(dst)}\n${escapeHtml(sim)}`;
    const cards = [h('div', { class: 'rl-card' }, h('h4', {}, '模擬結果'), simPre)];
    const real = REAL[`${host}|${fault}|${dst}`];
    if (real) {
      const st = recs[real[0]].steps[real[1] - 1];
      const pre = h('pre', { class: 'rl-term' });
      pre.innerHTML = `<span class="rl-p">${host}$</span> ${escapeHtml(st.cmd)}\n${escapeHtml(st.output.trimEnd())}\n<span class="rl-m"># 結束碼 ${st.exit_code}</span>`;
      cards.push(h('div', { class: 'rl-card' }, h('h4', {}, '真機對照（實跑紀錄）'), pre));
    } else {
      cards.push(h('div', { class: 'rl-card' }, h('h4', {}, '真機對照'), h('p', { class: 'rl-empty' }, '這個組合沒有錄製真機輸出；「模擬結果」是依路由表推算的。')));
    }
    out.replaceChildren(...cards);
  }

  render();
}
