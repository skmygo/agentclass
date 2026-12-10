// 讀懂 curl -v：選一種故障情境，逐行看 client 上 `curl -v` 的真機輸出（runs/curlv.json），每行標出種類，點一行看解釋。
// 同時依輸出判斷請求停在「名稱解析 → TCP 連線 → 送出請求 → 收到回應 → HTTP 狀態」的哪一關，並給出結束碼、耗時與下一步該查的指令。
// 行的分類與關卡判斷都是下方匯出的純函式，只看輸出內容，不依情境編號寫死。
const CSS = `
.cv { display: grid; gap: .75rem; padding: .9rem 1rem 1rem; }
.cv p, .cv ul, .cv ol, .cv dl, .cv li, .cv dd { margin: 0; }
.cv-scen { display: flex; flex-wrap: wrap; gap: .35rem; }
.cv-scen button { min-height: 36px; padding: .3rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: 999px;
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .85rem; line-height: 1.4; cursor: pointer; }
.cv-scen button:hover { border-color: var(--ac-accent); }
.cv-scen button[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); }
.cv-scen button:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.cv-note { font-size: .88rem; line-height: 1.6; color: var(--ac-fg-muted); }
.cv-note strong { color: var(--ac-fg); }
.cv-stages { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: .4rem; }
.cv-st { display: grid; grid-template-areas: "name" "res" "detail"; align-content: start; gap: .1rem; min-width: 0;
  padding: .45rem .55rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); line-height: 1.45; }
.cv-st__name { grid-area: name; font-size: .82rem; font-weight: 600; color: var(--ac-fg); }
.cv-st__res { grid-area: res; font-size: .85rem; font-weight: 700; white-space: nowrap; }
.cv-st__detail { grid-area: detail; font-family: var(--ac-font-mono); font-size: .75rem; color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.cv-st.is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.cv-st.is-ok .cv-st__res { color: var(--ac-ok); }
.cv-st.is-fail { border-color: var(--ac-danger); background: var(--ac-danger-soft); box-shadow: inset 0 0 0 1px var(--ac-danger); }
.cv-st.is-fail .cv-st__res { color: var(--ac-danger); }
.cv-st.is-skip { border-style: dashed; background: var(--ac-bg); }
.cv-st.is-skip .cv-st__name, .cv-st.is-skip .cv-st__res { color: var(--ac-fg-muted); font-weight: 600; }
.cv-hint { font-size: .8rem; color: var(--ac-fg-muted); }
.cv-term { position: relative; max-height: calc(22 * 1.75em + 1rem); overflow-y: auto; padding: .45rem .3rem;
  border-radius: var(--ac-radius-sm); background: var(--ac-term-bg); color: var(--ac-term-fg);
  font-family: var(--ac-font-mono); font-size: .82rem; line-height: 1.5; }
.cv-cmdline { padding: .1rem .45rem .35rem; white-space: pre-wrap; overflow-wrap: anywhere; }
.cv-cmdline .cv-p { color: var(--ac-term-prompt); }
.cv-lines { list-style: none; padding: 0; }
.cv-line { display: grid; grid-template-columns: 4.3rem minmax(0, 1fr); gap: .5rem; align-items: baseline; width: 100%; min-height: 1.75em;
  margin: 0; padding: .12rem .45rem; border: 0; border-radius: 4px; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.cv-line:hover { background: color-mix(in srgb, var(--ac-term-fg) 9%, var(--ac-term-bg)); }
.cv-line[aria-pressed="true"] { background: color-mix(in srgb, var(--ac-term-prompt) 20%, var(--ac-term-bg)); box-shadow: inset 3px 0 0 var(--ac-term-prompt); }
.cv-line:focus-visible { outline: 2px solid var(--ac-term-prompt); outline-offset: -2px; }
.cv-tag { justify-self: start; padding: 0 .3rem; border: 1px solid currentColor; border-radius: 3px; font-family: var(--ac-font-sans);
  font-size: .75rem; line-height: 1.45; white-space: nowrap; color: var(--ac-term-muted); }
.cv-txt { min-width: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.cv-k-dns .cv-tag { color: var(--ac-ansi-12); }
.cv-k-try .cv-tag { color: var(--ac-ansi-6); }
.cv-k-conn .cv-tag { color: var(--ac-ansi-10); }
.cv-k-send .cv-tag { color: var(--ac-ansi-13); }
.cv-k-recv .cv-tag { color: var(--ac-ansi-11); }
.cv-k-result .cv-tag { color: var(--ac-ansi-15); }
.cv-k-body .cv-txt { color: var(--ac-term-muted); }
.cv-line.is-bad .cv-tag { color: var(--ac-ansi-9); background: color-mix(in srgb, var(--ac-ansi-1) 22%, var(--ac-term-bg)); }
.cv-line.is-bad .cv-txt { color: var(--ac-ansi-9); }
.cv-bottom { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: .6rem; align-items: start; }
.cv-h { font-size: .78rem; font-weight: 700; letter-spacing: .04em; color: var(--ac-fg-muted); }
.cv-explain { display: grid; gap: .35rem; min-width: 0; padding: .6rem .8rem; border-left: 3px solid var(--ac-accent);
  border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-accent-soft); }
.cv-exhead { display: flex; flex-wrap: wrap; align-items: baseline; gap: .4rem; min-width: 0; }
.cv-extag { padding: 0 .3rem; border: 1px solid var(--ac-border-strong); border-radius: 3px; font-size: .75rem; line-height: 1.5; color: var(--ac-fg-muted); white-space: nowrap; }
.cv-extag.is-bad { border-color: var(--ac-danger); color: var(--ac-danger); }
.cv .cv-exline { min-width: 0; font-family: var(--ac-font-mono); font-size: .8rem; white-space: pre-wrap; overflow-wrap: anywhere; }
.cv-extext { font-size: .92rem; line-height: 1.75; }
.cv-verdict { display: grid; gap: .45rem; min-width: 0; padding: .6rem .75rem; border: 1px solid var(--ac-border); border-top-width: 3px;
  border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.cv-verdict.is-ok { border-top-color: var(--ac-ok); }
.cv-verdict.is-bad { border-top-color: var(--ac-danger); }
.cv-verdict dl { display: grid; gap: .5rem; }
.cv-verdict dt { font-size: .75rem; color: var(--ac-fg-muted); }
.cv-verdict dd { font-size: .9rem; line-height: 1.6; overflow-wrap: anywhere; }
.cv-sub { display: block; font-size: .8rem; color: var(--ac-fg-muted); }
.cv-next { padding-left: 1.1rem; display: grid; gap: .3rem; }
.cv-explain code, .cv-verdict code { font-family: var(--ac-font-mono); font-size: .86em; overflow-wrap: anywhere; }
@container (max-width: 600px) {
  .cv-stages { grid-template-columns: minmax(0, 1fr); gap: .3rem; }
  .cv-st { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "name res" "detail res"; align-items: center;
    column-gap: .6rem; min-height: 36px; padding: .3rem .6rem; }
  .cv-bottom { grid-template-columns: minmax(0, 1fr); }
}
@container (max-width: 420px) {
  .cv { padding: .75rem .7rem .85rem; }
  .cv-term { font-size: .78rem; }
  .cv-line { grid-template-columns: 3.9rem minmax(0, 1fr); gap: .35rem; padding-left: .35rem; padding-right: .35rem; }
}
`;

// 情境的短標籤，依 runs/curlv.json 的步驟順序；多出來的步驟顯示「情境 N」
const LABELS = ['正常', '名字打錯', 'DNS 伺服器指錯', '沒有路由', '服務沒開', '防火牆 DROP', '502 後端停了', '504 後端太慢'];
export const STAGE_NAMES = ['名稱解析', 'TCP 連線', '送出請求', '收到回應', 'HTTP 狀態'];
const NUMS = ['①', '②', '③', '④', '⑤'];
const MARK = { ok: '✓ 通過', fail: '✗ 失敗', skip: '— 沒走到' };

// 行的種類 → 標籤
const KINDS = {
  dns: 'DNS', try: 'TCP', conn: 'TCP ✓', send: '送出', recv: '收到',
  'dns-fail': 'DNS ✗', route: '路由 ✗', refused: '拒絕 ✗', timeout: '逾時 ✗', 'conn-fail': '連線 ✗',
  close: '連線', result: '結果', info: '訊息', body: '本文',
};
const FAIL_KINDS = new Set(['dns-fail', 'route', 'refused', 'timeout', 'conn-fail']);
const CONNECT_FAILS = new Set(['route', 'refused', 'timeout', 'conn-fail']);
const CONNECT_FAIL_TEXT = { route: '沒有路由', refused: '被拒絕', timeout: '逾時', 'conn-fail': '連不上' };

// curl 常見結束碼（man curl 的 EXIT CODES）
const EXIT_TEXT = {
  0: '成功', 3: '網址格式錯誤', 6: '無法解析主機名稱', 7: '無法連線到伺服器', 22: 'HTTP 錯誤（使用 --fail 時）',
  28: '操作逾時', 35: 'TLS 交握失敗', 52: '伺服器沒有回傳任何資料', 56: '接收資料失敗', 60: '憑證驗證失敗',
};

const q = (s) => `\`${s}\``; // inlineMd 的行內程式碼
const isIp = (s) => /^\d{1,3}(\.\d{1,3}){3}$/.test(s) || s.includes(':');

/** 把輸出拆成行：去掉 ANSI 色碼與 CR，去掉結尾的空行 */
export function splitOutput(output) {
  // eslint-disable-next-line no-control-regex
  const lines = String(output ?? '').replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/\r\n?/g, '\n').split('\n');
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines;
}

/** 一行 curl -v 輸出的種類：{ kind, tag, fail, code? } */
export function classifyLine(line) {
  const s = String(line ?? '');
  const mk = (kind, extra) => ({ kind, tag: KINDS[kind], fail: FAIL_KINDS.has(kind), ...extra });
  const m = /^curl: \((\d+)\)/.exec(s);
  if (m) return mk('result', { code: Number(m[1]) });
  if (/^>( |$)/.test(s)) return mk('send');
  if (/^<( |$)/.test(s)) return mk('recv');
  // 不是 curl 的狀態訊息（* 開頭）就是伺服器送回的本文
  if (!/^\* /.test(s)) return mk('body');
  if (/Could not resolve host|Resolving timed out/i.test(s)) return mk('dns-fail');
  if (/Immediate connect fail|Network is unreachable|No route to host/i.test(s)) return mk('route');
  if (/Connection refused/i.test(s)) return mk('refused');
  if (/connect timeout|Timeout was reached|Connection timed out/i.test(s)) return mk('timeout');
  if (/^\* Host \S+ was resolved/.test(s) || /^\* IPv[46]: /.test(s)) return mk('dns');
  if (/^\*\s+Trying /.test(s)) return mk('try');
  if (/^\* Connected to /.test(s)) return mk('conn');
  if (/^\* Closing connection|^\* Connection #\d+ .*left intact/.test(s)) return mk('close');
  if (/^\* Failed to connect /.test(s)) return mk('conn-fail');
  return mk('info');
}

/** 最後一個回應狀態列：{ version, code, reason, index } 或 null */
export function httpStatus(output) {
  const lines = Array.isArray(output) ? output : splitOutput(output);
  let st = null;
  lines.forEach((l, i) => {
    const m = /^< (HTTP\/[\d.]+) (\d{3})(?: (.*))?$/.exec(l);
    if (m) st = { version: m[1], code: Number(m[2]), reason: (m[3] || '').trim(), index: i };
  });
  return st;
}

/** 解析到的第一個位址（先 IPv4 再 IPv6），沒有則為空字串 */
function resolvedAddr(lines) {
  for (const fam of ['IPv4', 'IPv6']) {
    const l = lines.find((x) => x.startsWith(`* ${fam}: `));
    const v = l ? l.slice(fam.length + 4).split(/,\s*/)[0].trim() : '';
    if (v && v !== '(none)') return v;
  }
  return '';
}

/**
 * 五關的判斷：[{ n, name, status: 'ok'|'fail'|'skip', detail }]
 * 依序判斷，前一關沒通過，後面一律是「沒走到」。
 */
export function stages(output) {
  const lines = Array.isArray(output) ? output : splitOutput(output);
  const cls = lines.map(classifyLine);
  const has = (k) => cls.some((c) => c.kind === k);
  const curlErr = has('result');
  const st = httpStatus(lines);
  const res = STAGE_NAMES.map((name, i) => ({ n: i + 1, name, status: 'skip', detail: '' }));
  const pass = (i, detail = '') => Object.assign(res[i], { status: 'ok', detail });
  const fail = (i, detail = '') => Object.assign(res[i], { status: 'fail', detail });

  // ① 名稱解析：有解析結果；或已經開始連線（網址直接寫 IP 時不會印解析結果）
  const resolved = lines.some((l) => /^\* Host \S+ was resolved/.test(l) || /^\* IPv4: /.test(l)) || has('try') || has('conn');
  const dnsFail = cls.findIndex((c) => c.kind === 'dns-fail');
  if (resolved) pass(0, resolvedAddr(lines));
  else if (dnsFail >= 0) fail(0, /timed out/i.test(lines[dnsFail]) ? '解析逾時' : '查不到這個名字');
  else if (curlErr) fail(0);

  // ② TCP 連線
  if (res[0].status === 'ok') {
    const cf = cls.findIndex((c) => CONNECT_FAILS.has(c.kind));
    const conn = lines.find((l) => /^\* Connected to /.test(l));
    const port = conn && / port (\d+)/.exec(conn);
    if (conn) pass(1, port ? `port ${port[1]}` : '');
    else if (cf >= 0) fail(1, CONNECT_FAIL_TEXT[cls[cf].kind]);
    else if (curlErr) fail(1);
  }

  // ③ 送出請求：有請求列（> GET / HTTP/1.1）
  if (res[1].status === 'ok') {
    const rl = lines.find((l) => /^> [A-Z]+ \S+ HTTP\//.test(l));
    if (rl) pass(2, rl.slice(2).replace(/ HTTP\/.*$/, ''));
    else if (curlErr) fail(2);
  }

  // ④ 收到回應：有狀態列（< HTTP/1.1 200 OK）
  if (res[2].status === 'ok') {
    if (st) pass(3, st.version);
    else if (curlErr) fail(3);
  }

  // ⑤ HTTP 狀態：2xx／3xx 通過，4xx／5xx 失敗
  if (res[3].status === 'ok') {
    const d = `${st.code}${st.reason ? ` ${st.reason}` : ''}`;
    if (st.code < 400) pass(4, d);
    else fail(4, d);
  }
  return res;
}

/**
 * 整體判斷：關卡、停在哪一關、故障種類與預設選取的「最關鍵一行」。
 * kind：ok | dns-fail | route | refused | timeout | conn-fail | http4 | http5 | unknown
 */
export function diagnose(output) {
  const lines = splitOutput(output);
  const classes = lines.map(classifyLine);
  const st = stages(lines);
  const status = httpStatus(lines);
  const stopAt = st.findIndex((s) => s.status === 'fail');
  const allOk = st.every((s) => s.status === 'ok');
  const firstFail = classes.findIndex((c) => c.fail);

  let kind = 'unknown';
  if (allOk) kind = 'ok';
  else if ((stopAt === 0 || stopAt === 1) && firstFail >= 0) kind = classes[firstFail].kind;
  else if (stopAt === 4) kind = status.code >= 500 ? 'http5' : 'http4';

  // 最關鍵的一行：第一個 ✗ 行 → 4xx／5xx 狀態列 → Connected to → curl: (N) → 第一行
  let keyIndex = firstFail;
  if (keyIndex < 0 && status && status.code >= 400) keyIndex = status.index;
  if (keyIndex < 0) keyIndex = classes.findIndex((c) => c.kind === 'conn');
  if (keyIndex < 0) keyIndex = classes.findIndex((c) => c.kind === 'result');
  if (keyIndex < 0) keyIndex = 0;

  const server = (lines.find((l) => /^< Server:/i.test(l)) || '').replace(/^< Server:\s*/i, '');
  return { lines, classes, stages: st, stopAt, allOk, kind, status, keyIndex, failLine: firstFail >= 0 ? lines[firstFail] : '', server };
}

/** 從指令與輸出取出目標：{ host, ip, port, server }（server 是「在哪台機器上查」的稱呼） */
export function target(cmd, output) {
  const lines = Array.isArray(output) ? output : splitOutput(output);
  const url = /\b(https?):\/\/([^/:\s'"]+)(?::(\d+))?/.exec(String(cmd || ''));
  const host = url ? url[2] : '';
  let port = url && url[3] ? Number(url[3]) : url && url[1] === 'https' ? 443 : 80;
  let ip = resolvedAddr(lines);
  const tr = lines.map((l) => /^\*\s+Trying (\S+):(\d+)/.exec(l)).find(Boolean);
  if (tr) { ip = ip || tr[1]; port = Number(tr[2]); }
  const server = host && !isIp(host) ? host.split('.')[0] : '伺服器';
  return { host, ip: ip || host, port, server };
}

/** 點選一行時的解釋（1–3 句，inlineMd 格式）。info：{ status: 這次的 HTTP 狀態碼, server: Server 標頭 } */
export function explainLine(line, info = {}) {
  const s = String(line ?? '');
  const c = classifyLine(s);
  const code = info.status;
  const viaNginx = /nginx/i.test(info.server || '');
  let m;
  switch (c.kind) {
    case 'dns':
      if ((m = /^\* Host (\S+?):(\d+) was resolved/.exec(s))) {
        return `名稱解析完成：curl 查到了 ${q(m[1])} 的位址，接下來要連它的 ${m[2]} 埠。這一關通過，表示 ${q('/etc/hosts')} 或 DNS 伺服器有給出答案。`;
      }
      if ((m = /^\* IPv6: (.*)$/.exec(s))) {
        return m[1].trim() === '(none)'
          ? '解析結果裡沒有 IPv6 位址（查不到 AAAA 紀錄），所以 curl 只會用 IPv4 連線。'
          : `解析到的 IPv6 位址：${q(m[1].trim())}。curl 會和 IPv4 位址一起嘗試，先連上的就用。`;
      }
      if ((m = /^\* IPv4: (.*)$/.exec(s))) {
        return m[1].trim() === '(none)'
          ? '解析結果裡沒有 IPv4 位址（查不到 A 紀錄）。'
          : `解析到的 IPv4 位址是 ${q(m[1].trim())}。從這裡開始，curl 連的是這個位址；名字之後主要用在 ${q('Host')} 標頭。`;
      }
      return '名稱解析的結果。';
    case 'try': {
      m = /Trying (\S+):(\d+)/.exec(s);
      const where = m ? `${q(m[1])} 的 ${m[2]} 埠` : '目標位址';
      return `開始建立 TCP 連線：curl 對 ${where}送出 SYN。這一行只表示「開始嘗試」，有沒有連上要看下一行。`;
    }
    case 'conn': {
      m = / port (\d+)/.exec(s);
      return `三向交握完成（SYN → SYN-ACK → ACK），TCP 連線已經建立。到這一行為止，名稱解析、路由、防火牆與對方${m ? ` ${m[1]} 埠` : ''}的服務都沒有問題；之後若出錯，問題在 HTTP 這一層或伺服器後面。`;
    }
    case 'send': {
      if (/^>\s*$/.test(s)) return '空白行：請求標頭到這裡結束（HTTP 規定標頭和本文之間要空一行）。這個請求沒有本文，送完這一行，curl 就開始等回應。';
      if ((m = /^> ([A-Z]+) (\S+) (HTTP\/[\d.]+)/.exec(s))) {
        return `請求列：方法 ${q(m[1])}、路徑 ${q(m[2])}、版本 ${q(m[3])}。${q('>')} 開頭的行都是 curl 送給伺服器的內容；能看到這一行，代表 TCP 連線已經建立。`;
      }
      m = /^> ([^:]+):\s*(.*)$/.exec(s);
      const name = m ? m[1] : '';
      const val = m ? m[2] : '';
      if (/^host$/i.test(name)) {
        return `${q('Host')} 標頭：告訴伺服器要找哪個網站（${q(val)}）。同一個 IP 上可以有好幾個站，nginx 拿它對照各 ${q('server')} 區塊的 ${q('server_name')}，決定由哪個虛擬主機回應。`;
      }
      if (/^user-agent$/i.test(name)) return `${q('User-Agent')} 標頭：用戶端程式與版本（${q(val)}）。伺服器的存取日誌會記下它。`;
      if (/^accept$/i.test(name)) return `${q('Accept')} 標頭：用戶端能接受的內容類型${val === '*/*' ? `；${q('*/*')} 表示任何格式都可以` : `：${q(val)}`}。`;
      return name ? `請求標頭 ${q(name)}：隨請求一起送給伺服器的附加資訊。` : 'curl 送給伺服器的內容。';
    }
    case 'recv': {
      if (/^<\s*$/.test(s)) return `空白行：回應標頭到這裡結束，下面是本文（長度由 ${q('Content-Length')} 決定）。`;
      if ((m = /^< (HTTP\/[\d.]+) (\d{3})\s*(.*)$/.exec(s))) {
        const n = Number(m[2]);
        const full = q(`${m[2]}${m[3] ? ` ${m[3]}` : ''}`);
        const lead = `${q('<')} 開頭的行都是伺服器回來的內容。`;
        if (n === 502) return `狀態碼 ${full}：nginx 收到了請求，但轉給後端程式時連不上（後端沒在跑，或埠不對）。網路與 nginx 本身都正常，問題在 nginx 後面。`;
        if (n === 504) return `狀態碼 ${full}：nginx 已經把請求轉給後端，但在等待上限內沒等到回應就放棄。後端太慢或卡住，不是網路問題；curl 的耗時大約就是 nginx 設定的等待上限。`;
        if (n >= 500) return `狀態碼 ${full}：5xx 表示伺服器端出錯，請求本身沒有問題。原因要看伺服器的錯誤日誌。`;
        if (n === 404) return `狀態碼 ${full}：伺服器收到了請求，但找不到這個路徑。網路與服務都正常，要核對的是網址。`;
        if (n >= 400) return `狀態碼 ${full}：4xx 表示伺服器認為請求有問題（路徑不存在、沒有權限等）。網路與服務都正常。`;
        if (n >= 300) return `狀態碼 ${full}：重新導向，真正的位置在 ${q('Location')} 標頭；加 ${q('-L')} 讓 curl 自動跟過去。`;
        return `狀態列：版本 ${q(m[1])}、狀態碼 ${full}，2xx 表示請求成功。${lead}`;
      }
      m = /^< ([^:]+):\s*(.*)$/.exec(s);
      const name = m ? m[1] : '';
      const val = m ? m[2] : '';
      if (/^server$/i.test(name)) {
        return `${q('Server')} 標頭：這個回應來自 ${q(val)}。${code >= 500 && /nginx/i.test(val) ? '狀態碼與錯誤頁都是 nginx 自己產生的：nginx 在運作，出問題的是它後面的後端程式。' : ''}`;
      }
      if (/^date$/i.test(name)) return `${q('Date')} 標頭：伺服器產生這個回應的時間（GMT），對照伺服器日誌時會用到。`;
      if (/^content-type$/i.test(name)) return `${q('Content-Type')} 標頭：本文的格式是 ${q(val)}。`;
      if (/^content-length$/i.test(name)) return `${q('Content-Length')} 標頭：本文有 ${val} 個位元組，curl 依這個數字判斷本文什麼時候收完。`;
      if (/^last-modified$/i.test(name)) return `${q('Last-Modified')} 標頭：檔案最後修改的時間，用戶端可以拿它做快取驗證。`;
      if (/^etag$/i.test(name)) return `${q('ETag')} 標頭：這個檔案版本的識別碼，內容改變它就會變，用於快取驗證。`;
      if (/^accept-ranges$/i.test(name)) return `${q('Accept-Ranges')} 標頭：伺服器支援只取部分內容（例如續傳）。`;
      if (/^connection$/i.test(name) && /keep-alive/i.test(val)) return `${q('Connection: keep-alive')}：伺服器願意保留這條 TCP 連線給下一個請求用，所以最後 curl 會說連線「left intact」。`;
      return name ? `回應標頭 ${q(name)}：伺服器隨回應附上的資訊。` : '伺服器回來的內容。';
    }
    case 'dns-fail':
      if ((m = /Resolving timed out after (\d+)/i.exec(s))) {
        return `名稱解析逾時：等了 ${m[1]} 毫秒都沒有得到答案（${q('--connect-timeout')} 的時間也包含名稱解析）。通常是 ${q('/etc/resolv.conf')} 指到的 DNS 伺服器不存在或連不到；名字本身不一定有錯。`;
      }
      m = /Could not resolve host:\s*(\S+)/i.exec(s);
      return `名稱解析失敗：查不到 ${m ? q(m[1]) : '主機名稱'} 的位址，TCP 連線根本沒有開始。很快就失敗通常表示 DNS 伺服器明確回答「沒有這個名字」，先核對網址拼字；等很久才失敗則要懷疑 DNS 伺服器連不到。`;
    case 'route':
      m = /fail for (\S+?):/.exec(s);
      if (/No route to host/i.test(s)) return '對方主機不可達：常見原因是 ARP 問不到對方（或閘道），或中途的路由器回報主機不可達。要檢查路由與鄰居表。';
      return `立即失敗：核心查路由表，找不到通往 ${m ? q(m[1]) : '目的地'} 的路（沒有符合的路由，也沒有預設路由），SYN 根本沒有送出去。問題在本機的路由設定，和對方無關。`;
    case 'refused':
      m = /connect to (\S+) port (\d+)/.exec(s);
      return `連線被拒絕：SYN 送到了${m ? ` ${q(m[1])}` : '對方'}，對方主機明確回了 RST，所以失敗得很快。這表示網路與路由都是通的，但${m ? ` ${m[2]} ` : '那個'}埠沒有程式在聽（服務沒開，或只聽在別的位址）；少數情況是防火牆設成 REJECT。`;
    case 'timeout':
      if ((m = /connect timeout after (\d+)\s*ms/i.exec(s))) {
        return `連線逾時：SYN 送出去之後 ${m[1]} 毫秒內沒有任何回應——沒有 SYN-ACK，也沒有 RST。常見原因是防火牆把封包默默丟掉（DROP），或對方的回程路由有問題；這和 ${q('Connection refused')} 很快就失敗正好相反。`;
      }
      if ((m = /after (\d+) ms: Timeout was reached/i.exec(s))) {
        return `curl 的總結：連線階段花了 ${m[1]} 毫秒仍沒有連上，因逾時放棄。等滿逾時才失敗，代表對方始終沒有回應，而不是拒絕。`;
      }
      return '連線逾時：送出的 SYN 一直等不到回應。常見原因是防火牆把封包丟掉，或回程路由有問題。';
    case 'conn-fail': {
      m = /Failed to connect to (\S+) port (\d+) after (\d+) ms/.exec(s);
      if (!m) return 'curl 的總結：連不上伺服器，確切原因看上面那一行。';
      const fast = Number(m[3]) < 1000;
      return `curl 的總結：連不上 ${q(m[1])} 的 ${m[2]} 埠，花了 ${m[3]} 毫秒。${fast ? '這麼快就失敗，表示被明確拒絕，或本機根本送不出去；' : ''}確切原因看上面那一行。`;
    }
    case 'close':
      if (/left intact/.test(s)) return '傳輸完成，這條 TCP 連線保留下來沒有關閉（keep-alive），之後的請求可以重用。這一行表示 HTTP 交換完整走完，但「走完」不等於「成功」，還要看狀態碼。';
      return `curl 收尾並釋放這次連線用到的資源。出錯時，這一行後面通常就是 ${q('curl: (N) …')} 的最終錯誤訊息。`;
    case 'result':
      return `curl 的最後一行：結束碼 ${q(c.code)}（${EXIT_TEXT[c.code] || '其他錯誤，見 man curl 的 EXIT CODES'}），和 ${q('echo $?')} 看到的一樣。指令稿可以依這個數字判斷失敗的類型。`;
    case 'info':
      return `curl 的狀態訊息：${q('*')} 開頭的行是 curl 說明自己在做什麼，不是網路上傳輸的內容。`;
    default:
      if (code >= 400) return `回應本文：這是${viaNginx ? ' nginx ' : '伺服器'}產生的錯誤頁，內容只重複狀態碼，沒有更多線索；真正的原因要看伺服器的錯誤日誌。`;
      return `回應本文：伺服器送回來的內容。${q('-v')} 的除錯訊息（${q('*')}、${q('>')}、${q('<')} 開頭）印在標準錯誤，本文印在標準輸出，所以 ${q('curl -v … > page.html')} 只會把本文存進檔案。`;
  }
}

/** 下一步該查（inlineMd 字串陣列）；d 是 diagnose() 的結果，t 是 target() 的結果 */
export function nextSteps(d, t = {}) {
  const host = t.host || '主機名稱';
  const ip = t.ip || host;
  const port = t.port || 80;
  const on = `在 ${t.server || '伺服器'} 上`;
  switch (d.kind) {
    case 'ok':
      return ['沒有問題：五關都通過，不需要再查。'];
    case 'dns-fail':
      return /timed out/i.test(d.failLine)
        ? [`${q('cat /etc/resolv.conf')}：${q('nameserver')} 指到的 DNS 伺服器對不對、連不連得到`,
          `${q(`dig ${host}`)}：同樣等不到回答，就確定問題在 DNS 伺服器，不在名字`]
        : [`${q(`dig ${host}`)}：看回答的 ${q('status')}，${q('NXDOMAIN')} 表示沒有這個名字，先核對網址拼字`,
          `${q('cat /etc/resolv.conf')}：確認問的是哪一台 DNS 伺服器`];
    case 'route':
      return [`${q('ip route')}：有沒有 ${q('default via …')} 這一行（預設路由）`,
        `${q(`ip route get ${ip}`)}：核心打算怎麼把封包送往 ${ip}`];
    case 'refused':
      return [`${on} ${q('ss -tlnp')}：${port} 埠有沒有程式在 ${q('LISTEN')}、是哪個程式`];
    case 'timeout':
      return [`${q(`nc -zv -w 3 ${host} ${port}`)}：換個工具再連一次，確認是逾時而不是被拒絕`,
        `${on} ${q(`tcpdump -ni any tcp port ${port}`)}：SYN 有沒有到、有沒有回 SYN-ACK`];
    case 'conn-fail':
      return [`${q(`nc -zv -w 3 ${host} ${port}`)}：確認是被拒絕還是逾時`, `${q(`ip route get ${ip}`)}：確認本機的路由`];
    case 'http5':
      return [`${on} ${q('tail /var/log/nginx/error.log')}：nginx 會寫下連不上後端或等後端逾時的原因`,
        ...(d.status && d.status.code === 502 ? [`${on} ${q('ss -tlnp')}：後端程式的埠有沒有程式在聽`] : [])];
    case 'http4':
      return ['核對網址的路徑與 Host', `${on} ${q('tail /var/log/nginx/access.log')}：伺服器怎麼記錄這個請求`];
    default:
      return [`從最後一行 ${q('curl: (N)')} 的結束碼查起（${q('man curl')} 的 EXIT CODES 一節）`];
  }
}

/** 耗時的提示：前兩關失敗時，快慢本身就是線索 */
function speedHint(d, ms) {
  if (d.allOk || d.stopAt < 0 || d.stopAt > 1) return '';
  if (ms < 1000) return '很快就失敗：有一方明確回答了「不行」，或本機直接判定送不出去。';
  if (ms >= 3000) return '等了好幾秒才放棄：一直沒有人回答，直到逾時。';
  return '';
}

export async function mount(el, ctx) {
  const { h, inlineMd } = ctx.lib;
  const run = await ctx.runs('curlv');
  const style = h('style', {}, CSS);
  const wrap = h('div', { class: 'cv' });
  el.append(style, wrap);
  const cleanup = () => { wrap.remove(); style.remove(); };

  const steps = Array.isArray(run?.steps) ? run.steps.filter((s) => s && typeof s.output === 'string') : [];
  if (!steps.length) {
    wrap.append(h('p', { class: 'cv-note' }, '讀不到實跑紀錄（runs/curlv.json 沒有可用的步驟）。'));
    return cleanup;
  }

  let cur = Number(ctx.state.get('scen', 0));
  if (!Number.isInteger(cur) || cur < 0 || cur >= steps.length) cur = 0;
  let d = null; // 目前情境的判斷結果
  let rows = []; // 目前情境每一行的按鈕

  const scenBox = h('div', { class: 'cv-scen', role: 'group', 'aria-label': '選擇故障情境' });
  const btns = steps.map((st, i) => {
    const b = h('button', { type: 'button', 'aria-pressed': 'false' }, LABELS[i] || `情境 ${i + 1}`);
    b.addEventListener('click', () => select(i), { signal: ctx.signal });
    scenBox.append(b);
    return b;
  });
  const note = h('p', { class: 'cv-note' });
  const stageList = h('ol', { class: 'cv-stages', 'aria-label': '請求走到哪一關' });
  const cmdLine = h('div', { class: 'cv-cmdline' });
  const lineList = h('ul', { class: 'cv-lines', 'aria-label': 'curl -v 的輸出，用上下方向鍵逐行移動' });
  const term = h('div', { class: 'cv-term' }, cmdLine, lineList);
  const exTag = h('span', { class: 'cv-extag' });
  const exLine = h('code', { class: 'cv-exline' });
  const exText = h('p', { class: 'cv-extext' });
  const explain = h('div', { class: 'cv-explain', 'aria-live': 'polite' },
    h('p', { class: 'cv-h' }, '這一行在說什麼'), h('p', { class: 'cv-exhead' }, exTag, exLine), exText);
  const verdict = h('div', { class: 'cv-verdict' });
  wrap.append(scenBox, note, stageList,
    h('p', { class: 'cv-hint' }, '點選任一行看它在說什麼；鍵盤操作時，Tab 進入輸出區後用 ↑ ↓ Home End 移動。'),
    term, h('div', { class: 'cv-bottom' }, explain, verdict));

  function renderStages() {
    stageList.replaceChildren(...d.stages.map((s, k) => h('li', { class: `cv-st is-${s.status}` },
      h('span', { class: 'cv-st__name' }, `${NUMS[k]} ${s.name}`),
      h('span', { class: 'cv-st__res' }, MARK[s.status]),
      s.detail ? h('span', { class: 'cv-st__detail' }, s.detail) : null)));
  }

  function renderTerm(step) {
    const who = (/\*\*([\w.-]+)\*\*/.exec(step.note || '') || [])[1] || '';
    cmdLine.replaceChildren(h('span', { class: 'cv-p' }, `${who}$ `), step.cmd || '');
    rows = d.lines.map((line, k) => {
      const c = d.classes[k];
      const bad = c.fail || (d.status && k === d.status.index && d.status.code >= 400);
      return h('button', { type: 'button', class: `cv-line cv-k-${c.kind}${bad ? ' is-bad' : ''}`, 'aria-pressed': 'false', tabindex: '-1', 'data-i': k },
        h('span', { class: 'cv-tag' }, c.tag), h('span', { class: 'cv-txt' }, line === '' ? ' ' : line));
    });
    lineList.replaceChildren(...rows.map((b) => h('li', {}, b)));
    if (step.truncated) lineList.append(h('li', { class: 'cv-cmdline' }, '（輸出過長，紀錄已截斷）'));
    term.scrollTop = 0;
  }

  function renderVerdict(step) {
    const t = target(step.cmd, d.lines);
    const ms = Number(step.duration_ms) || 0;
    const code = step.exit_code;
    const stop = d.stopAt >= 0 ? d.stages[d.stopAt] : null;
    const stopTxt = d.allOk
      ? `沒有停：全部通過（${d.stages[4].detail}）`
      : stop ? `${NUMS[d.stopAt]} ${stop.name}${stop.detail ? `（${stop.detail}）` : ''}` : '無法從輸出判斷';
    const exitTxt = code === 0
      ? (d.status && d.status.code >= 400
        ? `${q('0')}：對 curl 來說傳輸成功，HTTP 錯誤要看狀態碼（加 ${q('--fail')} 時，4xx／5xx 會回傳結束碼 22）`
        : `${q('0')}（成功）`)
      : `${q(code)}（${EXIT_TEXT[code] || '其他錯誤'}）`;
    const hint = speedHint(d, ms);
    const next = nextSteps(d, t);
    const row = (k, ...v) => h('div', {}, h('dt', {}, k), h('dd', {}, ...v));
    verdict.className = `cv-verdict ${d.allOk ? 'is-ok' : 'is-bad'}`;
    verdict.replaceChildren(h('p', { class: 'cv-h' }, '結論'), h('dl', {},
      row('停在哪一關', stopTxt),
      row('curl 結束碼', h('span', { html: inlineMd(exitTxt) })),
      row('耗時', `${(ms / 1000).toFixed(2)} 秒`, hint ? h('span', { class: 'cv-sub' }, hint) : null),
      row('下一步該查', d.kind === 'ok'
        ? h('span', { html: inlineMd(next[0]) })
        : h('ul', { class: 'cv-next' }, ...next.map((x) => h('li', { html: inlineMd(x) }))))));
  }

  // 選取一行：更新按鈕狀態與解釋面板；focus 為 true 時把焦點移到該行（鍵盤操作）
  // roving tabindex：只有選取的那一行 tabindex=0，整個輸出區只佔一個 Tab 停駐點
  function pick(k, focus) {
    if (!rows.length) return;
    const i = Math.max(0, Math.min(rows.length - 1, k));
    rows.forEach((b, j) => {
      b.setAttribute('aria-pressed', String(j === i));
      b.tabIndex = j === i ? 0 : -1;
    });
    const c = d.classes[i];
    exTag.textContent = c.tag;
    exTag.className = `cv-extag${rows[i].classList.contains('is-bad') ? ' is-bad' : ''}`;
    exLine.textContent = d.lines[i] === '' ? '（空白行）' : d.lines[i];
    exText.innerHTML = inlineMd(explainLine(d.lines[i], { status: d.status ? d.status.code : undefined, server: d.server }));
    if (focus) rows[i].focus();
  }

  // 在輸出框內捲到看得見該行（不捲動整個頁面）
  function reveal(k) {
    const r = rows[k];
    if (!r) return;
    const top = r.offsetTop;
    const bottom = top + r.offsetHeight;
    if (top < term.scrollTop || bottom > term.scrollTop + term.clientHeight) term.scrollTop = Math.max(0, top - term.clientHeight / 3);
  }

  function select(i) {
    cur = i;
    ctx.state.set('scen', i);
    btns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    const step = steps[i];
    d = diagnose(step.output);
    note.innerHTML = inlineMd(step.note || '');
    renderStages();
    renderTerm(step);
    renderVerdict(step);
    pick(d.keyIndex, false);
    reveal(d.keyIndex);
  }

  // 點選（含 Enter／Space）與焦點移入都會選取該行：選取跟著焦點走
  const onRow = (e) => {
    const b = e.target.closest('.cv-line');
    if (b && b.getAttribute('aria-pressed') !== 'true') pick(Number(b.dataset.i), false);
  };
  lineList.addEventListener('click', onRow, { signal: ctx.signal });
  lineList.addEventListener('focusin', onRow, { signal: ctx.signal });
  lineList.addEventListener('keydown', (e) => {
    const b = e.target.closest('.cv-line');
    if (!b) return;
    const i = Number(b.dataset.i);
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: rows.length - 1 }[e.key];
    if (to == null) return;
    e.preventDefault();
    pick(to, true);
  }, { signal: ctx.signal });

  select(cur);
  return cleanup;
}
