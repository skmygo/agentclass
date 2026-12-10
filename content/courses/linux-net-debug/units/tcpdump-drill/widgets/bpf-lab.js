// 過濾條件試驗台：client 上錄下的一段混合流量（runs/filters.json 第 2 步，28 個封包），
// 讀者輸入 tcpdump 的過濾條件，即時標出符合的封包。常用條件也都用 `tcpdump -r` 真的跑過（第 3～15 步），
// 輸入的條件和其中一個一樣時，附上真機結果並比對模擬是否一致。
const CSS = `
.bf { display: grid; gap: .7rem; }
.bf, .bf input, .bf code { font-variant-ligatures: none; font-feature-settings: "liga" 0, "calt" 0; }
.bf-cmd { display: flex; flex-wrap: wrap; align-items: center; gap: .3rem; padding: .5rem .6rem; border-radius: var(--ac-radius-sm);
  background: var(--ac-term-bg); color: var(--ac-term-fg); font-family: var(--ac-font-mono); font-size: .82rem; }
.bf-cmd__p { color: var(--ac-term-prompt); }
.bf-cmd input { flex: 1 1 14rem; min-width: 0; min-height: 36px; padding: .25rem .45rem; border: 1px solid var(--ac-term-muted); border-radius: 4px;
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; }
.bf-cmd input:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 1px; }
.bf-cmd input[aria-invalid="true"] { border-color: var(--ac-danger); }
.bf button:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.bf-h { margin: 0; font-size: .82rem; font-weight: 700; color: var(--ac-fg-muted); }
.bf-chips { display: flex; flex-wrap: wrap; gap: .3rem; }
.bf-chips button { display: grid; gap: .05rem; min-height: 36px; padding: .25rem .55rem; text-align: left; border: 1px solid var(--ac-border-strong);
  border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; cursor: pointer; }
.bf-chips button[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.bf-chips small { font-size: .72rem; color: var(--ac-fg-muted); }
.bf-chips code { font-family: var(--ac-font-mono); font-size: .78rem; }
.bf-stat { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem .9rem; font-size: .88rem; }
.bf-stat strong { font-variant-numeric: tabular-nums; }
.bf-stat label { display: inline-flex; align-items: center; gap: .3rem; min-height: 36px; cursor: pointer; }
.bf-real { margin: 0; padding: .5rem .7rem; border-radius: var(--ac-radius-sm); border: 1px solid var(--ac-border); font-size: .86rem; line-height: 1.7; }
.bf-real.is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.bf-real.is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.bf-real code { font-family: var(--ac-font-mono); font-size: .86em; }
.bf-pk { position: relative; margin: 0; padding: .3rem 0; list-style: none; max-height: 24rem; overflow-y: auto; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm);
  font-family: var(--ac-font-mono); font-size: .74rem; line-height: 1.5; }
.bf-pk li { display: grid; grid-template-columns: 1.9rem minmax(0, 1fr); gap: .3rem; padding: .12rem .5rem; border-left: 3px solid transparent; overflow-wrap: anywhere; }
.bf-pk li .bf-n { color: var(--ac-fg-subtle); text-align: right; }
.bf-pk li.is-hit { border-left-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); }
.bf-pk li.is-miss { color: var(--ac-fg-subtle); opacity: .6; }
.bf-pk.only-hits li.is-miss { display: none; }
.bf-goals { display: grid; gap: .35rem; }
.bf-goal { display: grid; grid-template-columns: 1.6rem minmax(0, 1fr); gap: .3rem; align-items: start; padding: .4rem .55rem;
  border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); font-size: .88rem; line-height: 1.6; }
.bf-goal.is-done { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.bf-goal__mark { font-weight: 700; color: var(--ac-ok); text-align: center; }
.bf-goal code { font-family: var(--ac-font-mono); font-size: .86em; }
.bf-goal details { margin-top: .15rem; font-size: .82rem; color: var(--ac-fg-muted); }
.bf-goal summary { cursor: pointer; min-height: 28px; }
`;

// ---------------------------------------------------------------------------
// 封包：解析 tcpdump -nn 的一行

const FLAGBIT = { F: 1, S: 2, R: 4, P: 8, '.': 16, U: 32, E: 64, W: 128 };

export function parsePackets(output) {
  const out = [];
  for (const line of String(output).split('\n')) {
    const m = line.match(/^(\d\d:\d\d:\d\d\.\d{6}) (.*)$/);
    if (!m) continue;
    const p = { line, ts: m[1], ether: 'ip', l4: null, src: null, dst: null, sport: null, dport: null, flags: 0 };
    const body = m[2];
    let a;
    if ((a = body.match(/^ARP, Request who-has (\S+) tell (\S+)/))) {
      Object.assign(p, { ether: 'arp', src: a[2], dst: a[1] });
    } else if ((a = body.match(/^ARP, Reply (\S+) is-at/))) {
      // 回覆的對象就是前一個問這個位址的人
      const q = [...out].reverse().find((x) => x.ether === 'arp' && x.dst === a[1]);
      Object.assign(p, { ether: 'arp', src: a[1], dst: q ? q.src : null });
    } else if ((a = body.match(/^IP (\d+\.\d+\.\d+\.\d+)(?:\.(\d+))? > (\d+\.\d+\.\d+\.\d+)(?:\.(\d+))?: (.*)$/))) {
      Object.assign(p, { src: a[1], sport: a[2] ? Number(a[2]) : null, dst: a[3], dport: a[4] ? Number(a[4]) : null });
      const rest = a[5];
      const f = rest.match(/^Flags \[([^\]]+)\]/);
      if (f) { p.l4 = 'tcp'; p.flags = [...f[1]].reduce((n, c) => n | (FLAGBIT[c] || 0), 0); }
      else if (/^ICMP /.test(rest)) p.l4 = 'icmp';
      else if (p.sport != null) p.l4 = 'udp';
    } else {
      p.ether = 'other';
    }
    out.push(p);
  }
  return out;
}

// ---------------------------------------------------------------------------
// 過濾條件：支援 tcpdump（BPF）最常用的寫法

const PORTNAMES = { http: 80, https: 443, domain: 53, ssh: 22 };
const FLAGNAMES = { 'tcp-fin': 1, 'tcp-syn': 2, 'tcp-rst': 4, 'tcp-push': 8, 'tcp-ack': 16, 'tcp-urg': 32 };
const PROTOS = ['tcp', 'udp', 'icmp', 'arp', 'ip'];

class FilterError extends Error {}

function lex(src) {
  const re = /\s*(tcp\[[^\]]*\]|&&|\|\||!=|==|>=|<=|[()&|!=<>]|[^\s()&|!=<>]+)/y;
  const toks = [];
  let m;
  re.lastIndex = 0;
  while (re.lastIndex < src.length && (m = re.exec(src))) toks.push(m[1]);
  if (src.slice(re.lastIndex).trim()) throw new FilterError(`看不懂「${src.slice(re.lastIndex).trim()}」`);
  return toks;
}

const isIp = (s) => /^\d+\.\d+\.\d+\.\d+$/.test(s) && s.split('.').every((n) => Number(n) <= 255);
const ipNum = (s) => s.split('.').reduce((a, n) => (a * 256) + Number(n), 0);
function inNet(ip, cidr) {
  if (!ip) return false;
  const [net, len] = cidr.split('/');
  const n = Number(len);
  const mask = n === 0 ? 0 : 2 ** 32 - 2 ** (32 - n);
  return (ipNum(ip) & mask) >>> 0 === (ipNum(net) & mask) >>> 0;
}

export function compile(src) {
  const toks = lex(String(src || '').trim());
  if (!toks.length) return () => true; // 沒有條件＝全部
  let i = 0;
  const peek = () => toks[i];
  const next = () => toks[i++];
  const expect = (t) => { if (next() !== t) throw new FilterError(`這裡應該要有「${t}」`); };
  const syntax = () => new FilterError('syntax error（語法錯誤）：條件不完整或順序不對');

  function value() {
    const t = next();
    if (t == null) throw syntax();
    if (t === '(') {
      let v = value();
      while (peek() === '|') { next(); v |= value(); }
      expect(')');
      return v;
    }
    if (/^\d+$/.test(t)) return Number(t);
    if (/^0x[0-9a-f]+$/i.test(t)) return parseInt(t, 16);
    if (t in FLAGNAMES) return FLAGNAMES[t];
    throw new FilterError(`「${t}」不是數字或旗標名稱（tcp-syn、tcp-ack、tcp-rst、tcp-push、tcp-fin）`);
  }

  function relation() {
    const ref = next();
    if (!/^tcp\[\s*(tcpflags|13)\s*\]$/.test(ref)) throw new FilterError(`這個試驗台只支援 \`tcp[tcpflags]\`（或 \`tcp[13]\`），不支援「${ref}」`);
    let mask = null;
    if (peek() === '&') { next(); mask = value(); }
    const op = next();
    if (!['!=', '==', '=', '>', '<', '>=', '<='].includes(op)) throw syntax();
    const rhs = value();
    return (p) => {
      if (p.l4 !== 'tcp') return false;
      const v = mask == null ? p.flags : p.flags & mask;
      return { '!=': v !== rhs, '==': v === rhs, '=': v === rhs, '>': v > rhs, '<': v < rhs, '>=': v >= rhs, '<=': v <= rhs }[op];
    };
  }

  function primitive() {
    let proto = null;
    let dir = null;
    let type = null;
    if (PROTOS.includes(peek())) proto = next();
    if (peek() === 'src' || peek() === 'dst') dir = next();
    if (['host', 'net', 'port'].includes(peek())) type = next();
    if (!dir && !type) {
      if (proto) return (p) => (proto === 'arp' ? p.ether === 'arp' : proto === 'ip' ? p.ether === 'ip' : p.l4 === proto);
      const t = peek();
      if (t == null || ['and', 'or', '&&', '||', ')'].includes(t)) throw syntax();
      throw new FilterError(`不認得「${t}」。試試 \`host\`、\`port\`、\`src\`／\`dst\`、\`tcp\`、\`udp\`、\`icmp\`、\`arp\``);
    }
    const v = next();
    if (v == null || ['and', 'or', 'not', '&&', '||', '!', '(', ')'].includes(v)) throw syntax();
    const pick = (p, f) => (dir === 'src' ? f(p.src, p.sport) : dir === 'dst' ? f(p.dst, p.dport) : f(p.src, p.sport) || f(p.dst, p.dport));
    if (type === 'port') {
      const port = /^\d+$/.test(v) ? Number(v) : PORTNAMES[v];
      if (port == null) throw new FilterError(`「${v}」不是埠號`);
      if (proto && !['tcp', 'udp'].includes(proto)) throw new FilterError(`\`${proto}\` 沒有埠號`);
      return (p) => (proto ? p.l4 === proto : p.l4 === 'tcp' || p.l4 === 'udp') && pick(p, (_a, port2) => port2 === port);
    }
    if (type === 'net') {
      if (!/^\d+\.\d+\.\d+\.\d+\/\d+$/.test(v)) throw new FilterError(`\`net\` 後面要接網段，例如 \`192.168.88.0/24\``);
      return (p) => (proto === 'arp' ? p.ether === 'arp' : proto ? p.l4 === proto || (proto === 'ip' && p.ether === 'ip') : true) && pick(p, (a) => inNet(a, v));
    }
    // host（或 src／dst 後面直接接位址）
    if (!isIp(v)) throw new FilterError(`「${v}」不是 IPv4 位址（這份封包用了 \`-nn\`，請直接寫位址）`);
    return (p) => (proto === 'arp' ? p.ether === 'arp' : proto === 'ip' ? p.ether === 'ip' : proto ? p.l4 === proto : true) && pick(p, (a) => a === v);
  }

  function primary() {
    const t = peek();
    if (t == null) throw syntax();
    if (t === '(') { next(); const e = orExpr(); expect(')'); return e; }
    if (/^tcp\[/.test(t)) return relation();
    return primitive();
  }
  function notExpr() {
    if (peek() === 'not' || peek() === '!') { next(); const e = notExpr(); return (p) => !e(p); }
    return primary();
  }
  function andExpr() {
    let l = notExpr();
    while (peek() === 'and' || peek() === '&&') { next(); const a = l; const r = notExpr(); l = (p) => a(p) && r(p); }
    return l;
  }
  function orExpr() {
    let l = andExpr();
    while (peek() === 'or' || peek() === '||') { next(); const a = l; const r = andExpr(); l = (p) => a(p) || r(p); }
    return l;
  }
  const fn = orExpr();
  if (i < toks.length) throw toks[i] === ')' ? new FilterError('多了一個「)」') : syntax();
  return fn;
}

const norm = (s) => String(s || '').trim().replace(/\s+/g, ' ');

const LABELS = {
  'tcp port 80': '某個埠（兩個方向）', 'dst port 80': '只要送往 80 埠的', 'udp port 53': 'DNS', arp: 'ARP', icmp: 'ping（ICMP）',
  'host 192.168.77.254': '和某台機器的往來', 'tcp[tcpflags] & tcp-syn != 0': 'SYN 有開的', 'tcp[tcpflags] & tcp-rst != 0': 'RST（被拒絕）',
  'tcp[tcpflags] & tcp-push != 0': '帶資料的', 'tcp[tcpflags] == tcp-syn': '只有 SYN', 'port 81': '81 埠',
  'host 192.168.88.20 and not icmp': '組合條件', 'not tcp': 'TCP 以外',
};

const GOALS = [
  { id: 'dnsq', text: '只抓 client **送出**的 DNS 查詢，不要回答。', ref: 'udp dst port 53', hint: '`dst port 53`：目的埠是 53 的才是查詢。' },
  { id: 'fromweb', text: '只抓 **web 送出**的封包（任何協定都算）。', ref: 'src host 192.168.88.20', hint: '`src host 192.168.88.20`' },
  { id: 'refused', text: '抓出被拒絕的那次連線：它的 SYN 和換來的 RST。', ref: 'port 81', hint: '那次連的是 81 埠；或用 `tcp[tcpflags] & (tcp-syn|tcp-rst) != 0 and not port 80`。' },
  { id: 'hs80', text: '只抓 80 埠那條連線三向交握的前兩步（SYN 與 SYN-ACK）。', ref: 'tcp port 80 and tcp[tcpflags] & tcp-syn != 0', hint: '`tcp port 80 and tcp[tcpflags] & tcp-syn != 0`' },
  { id: 'quiet', text: '把 ARP 和 DNS 都排除，看剩下的。', ref: 'not arp and not port 53', hint: '`not arp and not port 53`' },
];

export async function mount(el, ctx) {
  const { h, inlineMd, escapeHtml } = ctx.lib;
  const run = await ctx.runs('filters');
  ctx.css(CSS);
  const all = parsePackets(run.steps[1].output);
  const presets = run.steps.slice(2).map((s, k) => {
    const m = s.cmd.match(/^tcpdump -nn -r \/tmp\/mix\.pcap '(.+)'$/);
    return m && s.exit_code === 0 ? { expr: m[1], step: k + 3, real: parsePackets(s.output).map((p) => p.ts) } : null;
  }).filter(Boolean);
  const goalTargets = Object.fromEntries(GOALS.map((g) => [g.id, all.filter(compile(g.ref)).map((p) => p.ts).join(',')]));

  const st = ctx.persist('bpf', { default: { expr: 'tcp port 80', done: [], only: false }, validate: (v) => typeof v?.expr === 'string' && Array.isArray(v.done), version: 1 });
  let state = st.get();

  const input = h('input', { type: 'text', value: state.expr, spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', 'aria-label': 'tcpdump 過濾條件' });
  const cmd = h('div', { class: 'bf-cmd' }, h('span', { class: 'bf-cmd__p' }, 'client$'), h('span', {}, "tcpdump -nn -r /tmp/mix.pcap '"), input, h('span', {}, "'"));
  const chips = h('div', { class: 'bf-chips', role: 'group', 'aria-label': '常用條件（都在實驗室真的跑過）' });
  const chipBtns = presets.map((p) => {
    const b = h('button', { type: 'button', 'aria-pressed': 'false' }, h('small', {}, LABELS[p.expr] || '條件'), h('code', {}, p.expr));
    b.addEventListener('click', () => { input.value = p.expr; update(); });
    chips.append(b);
    return b;
  });
  const count = h('span', { 'aria-live': 'polite' });
  const only = h('input', { type: 'checkbox' });
  only.checked = !!state.only;
  const stat = h('div', { class: 'bf-stat' }, count, h('label', {}, only, '只看符合的'));
  const real = h('p', { class: 'bf-real', hidden: true });
  const list = h('ol', { class: 'bf-pk', 'aria-label': '28 個封包（標亮的是符合條件的）' });
  const items = all.map((p, k) => {
    const li = h('li', {}, h('span', { class: 'bf-n' }, String(k + 1)), h('span', {}, p.line));
    list.append(li);
    return li;
  });
  const goals = h('div', { class: 'bf-goals' });

  el.append(h('div', { class: 'bf' },
    h('p', { class: 'bf-h' }, '輸入過濾條件（不用寫引號），下面 28 個封包會即時標出符合的：'), cmd, stat, real, list,
    h('p', { class: 'bf-h' }, '常用條件（點一下套用；每一個都在實驗室用 tcpdump -r 真的跑過）：'), chips,
    h('p', { class: 'bf-h' }, '挑戰：自己寫出條件（完成會打勾）'), goals));

  function renderGoals(hitKey) {
    goals.replaceChildren(...GOALS.map((g) => {
      const done = state.done.includes(g.id);
      const n = goalTargets[g.id] ? goalTargets[g.id].split(',').length : 0;
      return h('div', { class: `bf-goal${done ? ' is-done' : ''}` },
        h('span', { class: 'bf-goal__mark', 'aria-label': done ? '已完成' : '未完成' }, done ? '✓' : '○'),
        h('div', {}, h('span', { html: `${inlineMd(g.text)}（目標：${n} 個封包）${hitKey === g.id ? ' <strong>剛剛完成！</strong>' : ''}` }),
          h('details', {}, h('summary', {}, '提示'), h('span', { html: inlineMd(g.hint) }))));
    }));
  }

  function update() {
    const expr = input.value;
    const n = norm(expr);
    chipBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(norm(presets[k].expr) === n)));
    let fn;
    try {
      fn = compile(expr);
    } catch (e) {
      if (!(e instanceof FilterError)) throw e;
      input.setAttribute('aria-invalid', 'true');
      count.innerHTML = `<strong>tcpdump 會拒絕這個條件：</strong>${inlineMd(e.message)}`;
      real.hidden = true;
      items.forEach((li) => { li.className = ''; });
      return;
    }
    input.removeAttribute('aria-invalid');
    const hits = all.map((p) => fn(p));
    const hitTs = all.filter((_, k) => hits[k]).map((p) => p.ts);
    items.forEach((li, k) => { li.className = hits[k] ? 'is-hit' : 'is-miss'; });
    // 清單自己捲到第一個符合的封包（只捲清單內部，不動整頁）
    const first = items.find((_, k) => hits[k]);
    if (first && n) list.scrollTop = Math.max(0, first.offsetTop - 8);
    count.innerHTML = n ? `符合 <strong>${hitTs.length}</strong>／${all.length} 個封包` : `沒有條件：${all.length} 個封包全部印出`;
    const pre = presets.find((p) => norm(p.expr) === n);
    if (pre) {
      const same = pre.real.join(',') === hitTs.join(',');
      real.hidden = false;
      real.className = `bf-real ${same ? 'is-ok' : 'is-bad'}`;
      real.innerHTML = `真機對照：實驗室裡跑 <code>${escapeHtml(run.steps[pre.step - 1].cmd)}</code> 印出 <strong>${pre.real.length}</strong> 個封包，${same ? '和上面標出的完全一樣。' : '和這裡的模擬不同——以真機為準。'}`;
    } else {
      real.hidden = true;
    }
    let justDone = null;
    for (const g of GOALS) {
      if (!state.done.includes(g.id) && hitTs.length && hitTs.join(',') === goalTargets[g.id]) { state.done = [...state.done, g.id]; justDone = g.id; }
    }
    state = { ...state, expr };
    st.set(state);
    renderGoals(justDone);
  }

  input.addEventListener('input', update);
  only.addEventListener('change', () => { list.classList.toggle('only-hits', only.checked); state = { ...state, only: only.checked }; st.set(state); });
  list.classList.toggle('only-hits', only.checked);
  update();
}
