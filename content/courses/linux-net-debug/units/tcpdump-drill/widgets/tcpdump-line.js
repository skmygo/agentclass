// tcpdump 一行解碼器：選一行真機輸出，把它切成欄位（時間、網卡與方向、協定、來源、目的、旗標、序號…），
// 逐段標亮並用白話說明。範例行取自 runs/tcpdump.json（router 上 -i any）與 runs/filters.json（client 上的混合流量）。
const CSS = `
.td { display: grid; gap: .7rem; font-variant-ligatures: none; }
.td-pick { display: flex; flex-wrap: wrap; gap: .3rem; }
.td-pick button { min-height: 36px; padding: .25rem .6rem; border: 1px solid var(--ac-border-strong); border-radius: 999px;
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .8rem; cursor: pointer; }
.td-pick button[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); }
.td button:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.td-src { margin: 0; font-size: .8rem; color: var(--ac-fg-subtle); }
.td-src code { font-family: var(--ac-font-mono); }
.td-line { margin: 0; padding: .6rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-term-bg); color: var(--ac-term-fg);
  font-family: var(--ac-font-mono); font-size: .82rem; line-height: 2.1; overflow-wrap: anywhere; }
.td-tok { display: inline; padding: .12rem .18rem; margin: 0 .05rem; border: 0; border-radius: 4px; background: transparent;
  color: inherit; font: inherit; line-height: inherit; cursor: pointer; border-bottom: 2px solid transparent; }
.td-tok:hover { background: color-mix(in srgb, var(--ac-term-fg) 14%, transparent); }
.td-tok.k-time { border-bottom-color: var(--ac-cat-1); } .td-tok.k-if { border-bottom-color: var(--ac-cat-2); }
.td-tok.k-proto { border-bottom-color: var(--ac-cat-3); } .td-tok.k-addr { border-bottom-color: var(--ac-cat-4); }
.td-tok.k-flags { border-bottom-color: var(--ac-cat-5); } .td-tok.k-seq { border-bottom-color: var(--ac-cat-6); }
.td-tok.k-len { border-bottom-color: var(--ac-cat-7); } .td-tok.k-misc { border-bottom-color: var(--ac-cat-8); }
.td-tok[aria-pressed="true"] { background: var(--ac-accent); color: var(--ac-accent-fg); }
.td-sep { color: var(--ac-term-muted); }
.td-explain { display: grid; gap: .3rem; padding: .6rem .8rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft);
  border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; min-height: 5.5rem; }
.td-explain__k { margin: 0; font-size: .78rem; font-weight: 700; color: var(--ac-fg-muted); }
.td-explain__v { margin: 0; font-family: var(--ac-font-mono); font-size: .85rem; overflow-wrap: anywhere; }
.td-explain__t { margin: 0; font-size: .92rem; line-height: 1.75; }
.td-explain code { font-family: var(--ac-font-mono); font-size: .88em; }
.td-tip { margin: 0; font-size: .82rem; color: var(--ac-fg-muted); }
`;

// 範例行：src 是紀錄名稱與第幾步，find 是這一行開頭的時間戳記（從輸出裡找出完整的那一行）
const SAMPLES = [
  { id: 'syn-in', label: 'SYN 進 router', src: ['tcpdump', 2], find: '16:05:38.212968' },
  { id: 'syn-out', label: 'SYN 轉出', src: ['tcpdump', 2], find: '16:05:38.212979' },
  { id: 'synack', label: 'SYN-ACK', src: ['tcpdump', 2], find: '16:05:38.213025' },
  { id: 'ack', label: 'ACK', src: ['tcpdump', 2], find: '16:05:38.213065' },
  { id: 'get', label: '帶資料的 GET', src: ['filters', 2], find: '20:08:44.040457' },
  { id: 'rst', label: 'RST（被拒絕）', src: ['filters', 2], find: '20:08:44.044702' },
  { id: 'arpq', label: 'ARP 請求', src: ['filters', 2], find: '20:08:42.987891' },
  { id: 'arpr', label: 'ARP 回覆', src: ['filters', 2], find: '20:08:42.987960' },
  { id: 'dnsq', label: 'DNS 查詢', src: ['filters', 2], find: '20:08:42.987975' },
  { id: 'dnsr', label: 'DNS 回答', src: ['filters', 2], find: '20:08:42.988261' },
  { id: 'icmp', label: 'ping', src: ['filters', 2], find: '20:08:43.005161' },
];

const NAMES = {
  '192.168.77.10': 'client', '192.168.77.254': 'router（lan 那一側）', '192.168.88.254': 'router（dmz 那一側）', '192.168.88.20': 'web',
};
const WELL_KNOWN = { 80: 'HTTP', 53: 'DNS', 81: '沒有服務在聽的 81 埠', 443: 'HTTPS', 22: 'SSH' };
const FLAG_NAMES = { S: 'SYN（要求建立連線）', '.': 'ACK（確認收到）', P: 'PSH（帶資料，請立刻交給程式）', F: 'FIN（我說完了，要關閉）', R: 'RST（拒絕／強制中斷）' };

const toUs = (t) => { const [hh, mm, ss] = t.split(':'); return Math.round(((Number(hh) * 60 + Number(mm)) * 60 + Number(ss)) * 1e6); };
const who = (ip) => (NAMES[ip] ? `${ip}（${NAMES[ip]}）` : ip);
const portWhy = (p) => (WELL_KNOWN[p] ? `${p} 埠是 ${WELL_KNOWN[p]}` : `${p} 是作業系統臨時挑的埠（ephemeral port），每條連線都不同`);

function flagsWhy(f) {
  const set = f.split('');
  const parts = set.map((c) => FLAG_NAMES[c] || c).join('＋');
  let role = '';
  if (f === 'S') role = '這是三向交握的第一步：用戶端想連線。';
  else if (f === 'S.') role = '這是三向交握的第二步：伺服器答應連線。';
  else if (f === '.') role = '只有 ACK、沒有資料，通常是交握的第三步或單純的確認。';
  else if (f === 'P.') role = '帶著應用程式的資料（這裡是 HTTP）。';
  else if (f === 'R.') role = '對方說「這個埠沒有人在聽」——`Connection refused` 在封包上的樣子。';
  else if (f === 'F.') role = '要結束這條連線。';
  return `\`[${f}]\` ＝ ${parts}。${role}`;
}

// 把一行切成 [{text, kind, k（欄位名）, why}]；認不得的部分當成一般文字
export function tokenize(line, prev) {
  const toks = [];
  let rest = line;
  const take = (re, fn) => {
    const m = rest.match(re);
    if (!m) return null;
    rest = rest.slice(m[0].length);
    const t = fn(m);
    if (t) toks.push(...(Array.isArray(t) ? t : [t]));
    return m;
  };
  const sep = (s) => ({ text: s, sep: true });

  take(/^(\d\d:\d\d:\d\d\.\d{6})(\s+)/, (m) => {
    const d = prev ? toUs(m[1]) - toUs(prev) : null;
    const gap = d == null ? '' : d < 1000 ? `比上一行晚 ${d} 微秒。` : d < 1e6 ? `比上一行晚 ${(d / 1000).toFixed(1)} 毫秒。` : `比上一行晚 ${(d / 1e6).toFixed(2)} 秒。`;
    return [{ text: m[1], kind: 'time', k: '時間', why: `時：分：秒，精確到微秒（容器用 UTC）。${gap}兩行相減就是間隔：重送、延遲都靠它看出來。` }, sep(m[2])];
  });
  take(/^(\S+)(\s+)(In|Out)(\s+)/, (m) => [
    { text: m[1], kind: 'if', k: '網卡', why: `封包經過 \`${m[1]}\`。只有用 \`-i any\` 同時聽好幾張網卡時才會印出來。` }, sep(m[2]),
    { text: m[3], kind: 'if', k: '方向', why: m[3] === 'In' ? '`In`：從這張網卡**進來**的封包。' : '`Out`：從這張網卡**送出去**的封包。同一個封包先 `In` 再從另一張網卡 `Out`，就是 router 在轉送。' }, sep(m[4])]);

  if (/^ARP, /.test(rest)) {
    take(/^(ARP)(, )/, (m) => [{ text: m[1], kind: 'proto', k: '協定', why: 'ARP：在同一個網段裡，用 IP 問出對方網卡的 MAC 位址。沒有 IP 標頭、沒有埠。' }, sep(m[2])]);
    take(/^Request who-has (\S+) tell (\S+)/, (m) => ({ text: m[0], kind: 'addr', k: 'ARP 請求', why: `廣播問：「誰是 ${who(m[1])}？請告訴 ${who(m[2])}。」問了沒人回，就是閘道寫錯時看到的樣子。` }));
    take(/^Reply (\S+) is-at (\S+)/, (m) => ({ text: m[0], kind: 'addr', k: 'ARP 回覆', why: `${who(m[1])} 回答：「我的 MAC 是 \`${m[2]}\`。」之後 client 就知道要把封包交給哪張網卡。` }));
    take(/^(, )(length (\d+))$/, (m) => [sep(m[1]), { text: m[2], kind: 'len', k: '長度', why: `ARP 訊息固定 ${m[3]} 個位元組（IPv4 over 乙太網路）。` }]);
  } else if (/^IP /.test(rest)) {
    take(/^(IP)( )/, (m) => [{ text: m[1], kind: 'proto', k: '協定', why: 'IPv4 封包。後面接來源與目的位址；TCP／UDP 會在位址後面多一段 `.埠號`。' }, sep(m[2])]);
    const ap = take(/^(\d+\.\d+\.\d+\.\d+)(?:\.(\d+))?( > )(\d+\.\d+\.\d+\.\d+)(?:\.(\d+))?(: )/, (m) => [
      { text: m[2] ? `${m[1]}.${m[2]}` : m[1], kind: 'addr', k: '來源', why: m[2] ? `來源 ${who(m[1])}，埠 ${m[2]}：${portWhy(m[2])}。最後一段數字是埠號，不是 IP 的一部分。` : `來源 ${who(m[1])}。ICMP 沒有埠號。` },
      sep(m[3]),
      { text: m[5] ? `${m[4]}.${m[5]}` : m[4], kind: 'addr', k: '目的', why: m[5] ? `目的 ${who(m[4])}，埠 ${m[5]}：${portWhy(m[5])}。` : `目的 ${who(m[4])}。` },
      sep(m[6])]);
    const sport = ap?.[2];
    const dport = ap?.[5];
    if (/^Flags /.test(rest)) {
      take(/^Flags \[([^\]]+)\]/, (m) => ({ text: m[0], kind: 'flags', k: 'TCP 旗標', why: flagsWhy(m[1]) }));
      for (;;) {
        if (take(/^(, )/, (m) => sep(m[1]))) continue;
        if (take(/^seq (\d+):(\d+)/, (m) => ({ text: m[0], kind: 'seq', k: '序號（相對）', why: `這個封包帶的是第 ${Number(m[1])}～${Number(m[2]) - 1} 個位元組（共 ${m[2] - m[1]} 個）。交握之後 tcpdump 改用從 1 起算的相對序號，比較好讀。` }))) continue;
        if (take(/^seq (\d+)/, (m) => ({ text: m[0], kind: 'seq', k: '序號', why: Number(m[1]) > 100000 ? `初始序號（ISN）${m[1]}：每條連線隨機挑一個。重送的封包 seq 不變——同一個 seq 出現兩次就是重送。` : `相對序號 ${m[1]}。` }))) continue;
        if (take(/^ack (\d+)/, (m) => ({ text: m[0], kind: 'seq', k: '確認號', why: Number(m[1]) > 100000 ? `ack ${m[1]} ＝ 對方的初始序號＋1：「你的 SYN 我收到了，下一個請從這裡開始」。` : `ack ${m[1]}：「到第 ${Number(m[1]) - 1} 個位元組為止我都收到了」（相對序號）。` }))) continue;
        if (take(/^win (\d+)/, (m) => ({ text: m[0], kind: 'misc', k: '接收視窗', why: `接收視窗 ${m[1]}：還能收多少資料（交握後要乘上 wscale）。除錯時通常可以略過。` }))) continue;
        if (take(/^options \[[^\]]*\]/, (m) => ({ text: m[0], kind: 'misc', k: 'TCP 選項', why: '`mss`（每段最大資料量）、`sackOK`、`TS`（時間戳記）、`wscale`（視窗放大倍數）等。交握時雙方在這裡協商；除錯時通常可以略過。' }))) continue;
        if (take(/^length (\d+)/, (m) => ({ text: m[0], kind: 'len', k: '資料長度', why: Number(m[1]) === 0 ? '`length 0`：這個封包**沒有帶資料**，只有 TCP 標頭——SYN、ACK、RST 都是這樣。' : `帶了 ${m[1]} 個位元組的資料（不含標頭）。` }))) continue;
        if (take(/^(: )(HTTP: .*)$/, (m) => [sep(m[1]), { text: m[2], kind: 'misc', k: '內容摘要', why: 'tcpdump 認得 80 埠的 HTTP，會把資料的第一行印出來。想看完整內容要加 `-A`。' }])) continue;
        break;
      }
    } else if (/^ICMP /.test(rest)) {
      take(/^ICMP echo (request|reply)/, (m) => ({ text: m[0], kind: 'proto', k: 'ICMP 類型', why: m[1] === 'request' ? 'ping 送出的「回音請求」。' : '對方回的「回音回覆」。請求與回覆的 `id`、`seq` 會一樣。' }));
      for (;;) {
        if (take(/^(, )/, (m) => sep(m[1]))) continue;
        if (take(/^id (\d+)/, (m) => ({ text: m[0], kind: 'seq', k: 'id', why: '這一次 ping 程式的識別碼，同一次 ping 的每個封包都一樣。' }))) continue;
        if (take(/^seq (\d+)/, (m) => ({ text: m[0], kind: 'seq', k: '序號', why: `第 ${m[1]} 個 ping。少了哪個 seq 的回覆，就是那一個掉了。` }))) continue;
        if (take(/^length (\d+)/, (m) => ({ text: m[0], kind: 'len', k: '長度', why: `ICMP 資料 ${m[1]} 個位元組（ping 預設 56＋8 個標頭）。` }))) continue;
        break;
      }
    } else if (sport === '53' || dport === '53') {
      take(/^(\d+)([+*]?)/, (m) => ({ text: m[0], kind: 'seq', k: 'DNS 查詢編號', why: `查詢編號 ${m[1]}：回答會帶同一個編號，才對得起來。${m[2] === '+' ? '`+` 表示「請幫我遞迴查詢」。' : m[2] === '*' ? '`*` 表示這是**權威**回答：dnsmasq 自己就管 `.lab` 網域。' : ''}` }));
      for (;;) {
        if (take(/^( )/, (m) => sep(m[1]))) continue;
        if (take(/^\[1au\]/, (m) => ({ text: m[0], kind: 'misc', k: '附加紀錄', why: '`[1au]`：查詢附了一筆額外紀錄（EDNS），`dig` 預設會加；`curl` 透過系統函式庫查時就沒有。' }))) continue;
        if (take(/^(A|AAAA)\? (\S+)/, (m) => ({ text: m[0], kind: 'proto', k: '問題', why: `問 \`${m[2]}\` 的 ${m[1] === 'A' ? 'IPv4（A 紀錄）' : 'IPv6（AAAA 紀錄）'}。名字最後的 \`.\` 代表完整網域名稱。` }))) continue;
        if (take(/^(\d+)\/(\d+)\/(\d+)/, (m) => ({ text: m[0], kind: 'misc', k: '筆數', why: `答案 ${m[1]} 筆／權威 ${m[2]} 筆／附加 ${m[3]} 筆。答案 0 筆就是「查不到這種紀錄」。` }))) continue;
        if (take(/^A (\d+\.\d+\.\d+\.\d+)/, (m) => ({ text: m[0], kind: 'addr', k: '答案', why: `答案：${who(m[1])}。` }))) continue;
        if (take(/^\((\d+)\)/, (m) => ({ text: m[0], kind: 'len', k: '長度', why: `DNS 訊息 ${m[1]} 個位元組。` }))) continue;
        break;
      }
    }
  }
  if (rest) toks.push({ text: rest, kind: 'misc', k: '其他', why: '這一段除錯時通常用不到。' });
  return toks;
}

export async function mount(el, ctx) {
  const { h, inlineMd } = ctx.lib;
  const runs = await ctx.loadRuns(['tcpdump', 'filters']);
  if (!runs.tcpdump || !runs.filters) throw new Error('讀不到實跑紀錄');
  ctx.css(CSS);

  // 從輸出找出每個範例的那一行，以及它的上一行（算時間差）
  const samples = SAMPLES.map((s) => {
    const step = runs[s.src[0]].steps[s.src[1] - 1];
    const lines = step.output.split('\n').filter((l) => /^\d\d:\d\d:\d\d\.\d{6} /.test(l));
    const i = lines.findIndex((l) => l.startsWith(s.find));
    return i < 0 ? null : { ...s, line: lines[i], prev: i > 0 ? lines[i - 1].slice(0, 15) : null, cmd: step.cmd, host: s.src[0] === 'tcpdump' ? 'router' : 'client' };
  }).filter(Boolean);

  const saved = ctx.state.get('pick', 'syn-in');
  let cur = samples.find((s) => s.id === saved) || samples[0];
  let toks = [];
  let fields = [];

  const pick = h('div', { class: 'td-pick', role: 'group', 'aria-label': '選一行 tcpdump 輸出' });
  const btns = samples.map((s) => {
    const b = h('button', { type: 'button', 'aria-pressed': 'false' }, s.label);
    b.addEventListener('click', () => select(s));
    pick.append(b);
    return b;
  });
  const src = h('p', { class: 'td-src' });
  const line = h('p', { class: 'td-line', role: 'group', 'aria-label': '這一行的各個欄位（點一下看說明）' });
  const exK = h('p', { class: 'td-explain__k' });
  const exV = h('p', { class: 'td-explain__v' });
  const exT = h('p', { class: 'td-explain__t' });
  const explain = h('div', { class: 'td-explain', 'aria-live': 'polite' }, exK, exV, exT);
  const player = ctx.stepper({ count: 1, render: (i) => focusField(i) });
  el.append(h('div', { class: 'td' }, pick, src, line, explain, player.el,
    h('p', { class: 'td-tip' }, '點一行裡的任一段，或用「下一步」從左到右一段一段看。底線顏色代表欄位種類：時間、網卡、協定、位址、旗標、序號、長度。')));

  function focusField(i) {
    fields.forEach((f, k) => f.btn.setAttribute('aria-pressed', String(k === i)));
    const f = fields[i];
    if (!f) return;
    exK.textContent = `第 ${i + 1}／${fields.length} 段：${f.tok.k}`;
    exV.textContent = f.tok.text;
    exT.innerHTML = inlineMd(f.tok.why);
  }

  function select(s) {
    cur = s;
    ctx.state.set('pick', s.id);
    btns.forEach((b, i) => b.setAttribute('aria-pressed', String(samples[i] === s)));
    src.innerHTML = inlineMd(`在 **${s.host}** 上：\`${s.cmd}\``);
    toks = tokenize(s.line, s.prev);
    fields = [];
    line.replaceChildren(...toks.map((t) => {
      if (t.sep) return h('span', { class: 'td-sep' }, t.text);
      const idx = fields.length;
      const btn = h('button', { type: 'button', class: `td-tok k-${t.kind}`, 'aria-pressed': 'false', 'aria-label': `${t.k}：${t.text}` }, t.text);
      btn.addEventListener('click', () => player.go(idx));
      fields.push({ tok: t, btn });
      return btn;
    }));
    player.setCount(fields.length);
    player.go(0);
  }

  select(cur);
}
