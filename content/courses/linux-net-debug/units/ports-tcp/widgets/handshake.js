// TCP 三向交握逐步圖解（真實封包）：解析 runs/handshake.json 裡在 client 上用 tcpdump 錄下的封包，
// 逐一畫成時序圖，並依封包推算兩端的 TCP 狀態（web 一側為推論）；情境有正常連線、埠沒開（RST）、防火牆 DROP。
// 播到最後一個封包時，附上同一時間 client 上 curl 的真機輸出（runs/handshake-curl.json）。
const CSS = `
.hs { display: grid; gap: .75rem; padding: .85rem; }
.hs:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: -2px; border-radius: var(--ac-radius-sm); }
.hs-scen { display: flex; flex-wrap: wrap; gap: .4rem; }
.hs-scen button { min-height: 36px; padding: .3rem .8rem; border: 1px solid var(--ac-border-strong); border-radius: 999px;
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .875rem; cursor: pointer; }
.hs-scen button[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); }
.hs-scen button:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.hs-scen button:disabled { opacity: .45; cursor: not-allowed; }
.hs-desc { margin: 0; font-size: .85rem; line-height: 1.65; color: var(--ac-fg-muted); }
.hs-desc code, .hs-explain code, .hs-mono { font-family: var(--ac-font-mono); font-size: .9em; overflow-wrap: anywhere; }
.hs-bar { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem; }
.hs-bar .ac-btn { min-height: 36px; min-width: 36px; }
.hs-count { margin-left: auto; font-size: .85rem; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.hs-stage { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); overflow: hidden; }
.hs-stage svg { display: block; width: 100%; height: auto; }
.hs-empty { margin: 0; padding: 1.2rem; color: var(--ac-fg-muted); font-size: .9rem; }
.hs-note { margin: -.35rem 0 0; font-size: .8rem; line-height: 1.6; color: var(--ac-fg-subtle); }
.hs-detail[hidden] { display: none; }
.hs-detail { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: .7rem .9rem; align-items: start; }
.hs-raw { grid-column: 1 / -1; display: grid; gap: .3rem; min-width: 0; }
.hs-cap { margin: 0; font-size: .78rem; color: var(--ac-fg-subtle); }
.hs-rawbox { margin: 0; padding: .5rem .7rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface);
  color: var(--ac-fg); font-family: var(--ac-font-mono); font-size: .8rem; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.hs-fields { margin: 0; display: grid; gap: .3rem; font-size: .875rem; min-width: 0; }
.hs-fields > div { display: grid; grid-template-columns: 7.2em minmax(0, 1fr); gap: .6rem; align-items: baseline; }
.hs-fields dt { font-size: .78rem; color: var(--ac-fg-subtle); }
.hs-fields dd { margin: 0; min-width: 0; overflow-wrap: anywhere; color: var(--ac-fg); }
.hs-sub { display: block; font-size: .78rem; color: var(--ac-fg-muted); }
.hs-explain { margin: 0; padding: .6rem .8rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft);
  border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; font-size: .92rem; line-height: 1.75; color: var(--ac-fg); min-width: 0; }
.hs-out { display: grid; gap: .3rem; }
.hs-term { margin: 0; padding: .6rem .75rem; border-radius: var(--ac-radius-sm); background: var(--ac-term-bg); color: var(--ac-term-fg);
  font-family: var(--ac-font-mono); font-size: .82rem; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.hs-term .hs-p { color: var(--ac-term-prompt); }
.hs-err { margin: 0; padding: .9rem; color: var(--ac-danger); font-size: .9rem; }
.hs-svg { font-family: inherit; }
.hs-svg text { font-size: 13px; }
.hs-addr, .hs-lab, .hs-subt, .hs-hist, .hs-dt, .hs-stbox .is-code { font-family: var(--ac-font-mono); }
.hs-name { fill: var(--ac-fg); font-weight: 700; }
.hs-svg .hs-name { font-size: 15px; }
.hs-addr { fill: var(--ac-fg-muted); }
.hs-svg .hs-addr, .hs-svg .hs-tag, .hs-svg .hs-subt, .hs-svg .hs-hist { font-size: 12px; }
.hs-svg.is-narrow .hs-addr, .hs-svg.is-narrow .hs-tag { font-size: 13px; }
.hs-tag { fill: var(--ac-fg-subtle); }
.hs-life { stroke: var(--ac-border-strong); stroke-width: 2; stroke-dasharray: 4 5; }
.hs-stbox rect { fill: var(--ac-surface); stroke: var(--ac-border-strong); stroke-width: 1.5; }
.hs-stbox text { fill: var(--ac-fg); font-weight: 700; }
.hs-stbox.is-changed rect { stroke: var(--ac-accent); stroke-width: 2.5; }
.hs-stbox.is-est rect { fill: var(--ac-accent-soft); stroke: var(--ac-accent); }
.hs-stbox.is-est text { fill: var(--ac-accent); }
.hs-stbox.is-warn rect { stroke: var(--ac-warn); }
.hs-stbox.is-warn text { fill: var(--ac-warn); }
.hs-stbox.is-bad rect { stroke: var(--ac-danger); }
.hs-stbox.is-bad text { fill: var(--ac-danger); }
.hs-ln { stroke: var(--ac-fg-muted); stroke-width: 1.6; fill: none; }
.hs-head { fill: var(--ac-fg-muted); }
.hs-lab { fill: var(--ac-fg-muted); }
.hs-labbg { fill: var(--ac-bg); opacity: .9; }
.hs-subt { fill: var(--ac-fg-subtle); }
.hs-row.is-cur .hs-ln { stroke: var(--ac-accent); stroke-width: 2.6; }
.hs-row.is-cur .hs-head { fill: var(--ac-accent); }
.hs-row.is-cur .hs-lab { fill: var(--ac-accent); font-weight: 700; }
.hs-row.is-cur .hs-subt { fill: var(--ac-fg-muted); }
.hs-row.k-rst .hs-ln { stroke: var(--ac-danger); }
.hs-row.k-rst .hs-head { fill: var(--ac-danger); }
.hs-row.k-rst .hs-lab { fill: var(--ac-danger); }
.hs-row.is-future .hs-ln { stroke: var(--ac-border-strong); stroke-width: 1.2; stroke-dasharray: 2 5; opacity: .55; }
.hs-x { stroke: var(--ac-danger); stroke-width: 3; stroke-linecap: round; fill: none; }
.hs-dt { fill: var(--ac-warn); font-weight: 700; }
.hs-hist { fill: var(--ac-fg-subtle); }
.hs-hist.is-cur { fill: var(--ac-accent); font-weight: 700; }
.hs-anim-line { animation: hs-draw .55s ease-out forwards; }
.hs-anim-fade { animation: hs-fade .25s ease-out .45s both; }
@keyframes hs-draw { to { stroke-dashoffset: 0; } }
@keyframes hs-fade { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .hs-anim-line { animation: none; stroke-dashoffset: 0 !important; }
  .hs-anim-fade { animation: none; }
}
@container (max-width: 560px) {
  .hs-detail { grid-template-columns: minmax(0, 1fr); }
  .hs-count { margin-left: 0; width: 100%; }
}
@container (max-width: 420px) {
  .hs { padding: .6rem; }
  .hs-bar .hs-lbl { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .hs-fields > div { grid-template-columns: minmax(0, 1fr); gap: 0; }
}
`;

const SVG_NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}, text) => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== '') node.setAttribute(k, String(v));
  if (text != null) node.textContent = text;
  return node;
};

// 三個情境對應紀錄裡的第幾步（handshake.json 與 handshake-curl.json 的步驟一一對應）
const SCENARIOS = [
  { id: 'ok', label: '正常連線', step: 0 },
  { id: 'rst', label: '埠沒開（RST）', step: 1 },
  { id: 'drop', label: '防火牆 DROP', step: 2 },
];
const STEP_MS = 1200;
const MOD = 2 ** 32;

const FLAG_INFO = {
  S: ['SYN', '要求建立連線、同步初始序號'],
  F: ['FIN', '這一方的資料送完了'],
  R: ['RST', '重置／拒絕這條連線'],
  P: ['PSH', '請對方立即把資料交給應用程式'],
  U: ['URG', '帶有緊急資料'],
  E: ['ECE', 'ECN 壅塞回報'],
  W: ['CWR', '已降低傳送速率'],
  A: ['ACK', '確認收到對方的資料'],
};
const FLAG_ORDER = ['S', 'F', 'R', 'P', 'U', 'E', 'W', 'A'];
// 不屬於 RFC 狀態機、只用來描述「推論不到 web 的 TCP」的狀態
const SPECIAL = new Set(['NO-LISTENER', 'NO-SYN', 'UNKNOWN']);

const last = (arr) => arr[arr.length - 1];
const findLast = (arr, fn) => { for (let k = arr.length - 1; k >= 0; k--) if (fn(arr[k])) return arr[k]; return null; };
const num = (x) => { const n = Number(x); return x != null && x !== '' && Number.isSafeInteger(n) ? n : null; };
const fmtMs = (us) => `${(us / 1000).toFixed(3)} ms`;
const fmtSec = (us) => `${(us / 1e6).toFixed(3)} 秒`;
const fmtDt = (us) => `+${(us / 1e6).toFixed(2)}s`;

// ---------- 解析 tcpdump 輸出 ----------

const LINE_RE = /^(\d{1,2}):(\d{2}):(\d{2})(?:\.(\d{1,9}))?\s+IP6?\s+(\S+)\s+>\s+(\S+):\s+Flags\s+\[([^\]]*)\],?(.*)$/;

function splitHostPort(str) {
  const k = str.lastIndexOf('.');
  if (k <= 0 || k === str.length - 1) return null;
  return { host: str.slice(0, k), port: str.slice(k + 1) };
}

/** 解析一行 tcpdump（-nn）TCP 輸出；不是封包的行或格式不符時回傳 null */
export function parseTcpdumpLine(line) {
  const raw = String(line ?? '').trim();
  const m = LINE_RE.exec(raw);
  if (!m) return null;
  const [, hh, mm, ss, frac = '', srcStr, dstStr, flagStr, restRaw] = m;
  const src = splitHostPort(srcStr);
  const dst = splitHostPort(dstStr);
  if (!src || !dst) return null;
  if (flagStr !== 'none' && !/^[SFRPUEW.]+$/.test(flagStr)) return null;
  const fs = flagStr === 'none' ? '' : flagStr;
  const flags = { S: false, F: false, R: false, P: false, U: false, E: false, W: false, A: fs.includes('.') };
  for (const ch of fs) if (ch in flags) flags[ch] = true;
  const us = ((Number(hh) * 60 + Number(mm)) * 60 + Number(ss)) * 1e6 + Number(`${frac}000000`.slice(0, 6));
  // 先拿掉 options [...]，再把「length N: 摘要」切開，避免摘要裡的字被誤認成欄位
  const rest = restRaw.replace(/options \[[^\]]*\]/, '');
  const lenM = /\blength (\d+)(?::\s*(.*))?$/.exec(rest);
  const head = lenM ? rest.slice(0, lenM.index) : rest;
  const seqM = /\bseq (\d+)(?::(\d+))?/.exec(head);
  const ackM = /\back (\d+)/.exec(head);
  const winM = /\bwin (\d+)/.exec(head);
  const p = {
    raw,
    time: `${hh}:${mm}:${ss}${frac ? `.${frac}` : ''}`,
    us,
    src,
    dst,
    flagsRaw: flagStr,
    flags,
    seq: seqM ? num(seqM[1]) : null,
    seqEnd: seqM && seqM[2] != null ? num(seqM[2]) : null,
    ack: ackM ? num(ackM[1]) : null,
    win: winM ? num(winM[1]) : null,
    len: lenM ? num(lenM[1]) : null,
    summary: lenM && lenM[2] ? lenM[2].trim() : '',
  };
  if (!Number.isFinite(p.us)) return null;
  return p;
}

/** 解析整段 tcpdump 輸出：略過非封包行與解析失敗的行；t 為相對第一個封包的微秒數 */
export function parseTcpdump(text) {
  const out = [];
  for (const line of String(text ?? '').split(/\r?\n/)) {
    let p = null;
    try { p = parseTcpdumpLine(line); } catch { p = null; }
    if (p) out.push(p);
  }
  const t0 = out.length ? out[0].us : 0;
  out.forEach((p, i) => {
    let t = p.us - t0;
    if (t < -12 * 3600e6) t += 24 * 3600e6; // 跨過午夜
    p.t = t;
    p.n = i + 1;
  });
  return out;
}

// ---------- 由封包推算兩端狀態 ----------

const same = (x, y) => x.host === y.host && x.port === y.port;
const relTo = (v, isn) => (v == null ? null : isn != null && v >= isn ? v - isn : v);

/**
 * 分析一條連線的封包：認出 client／server、ISN、每個封包的種類、重送、是否被丟棄，
 * 並用簡化的 TCP 狀態機推算每個封包之後兩端的狀態（cPath／sPath 是這個封包造成的狀態變化路徑）。
 */
export function analyzeCapture(pkts) {
  const list = Array.isArray(pkts) ? pkts.filter(Boolean) : [];
  const res = { client: null, server: null, cIsn: null, sIsn: null, initial: null, rows: [] };
  if (!list.length) return res;
  // 第一個「只有 SYN」的封包由 client 送出；沒有 SYN 時以埠號較小的一端為 server
  const firstSyn = list.find((p) => p.flags.S && !p.flags.A);
  const ref = firstSyn || list[0];
  let client = ref.src;
  let server = ref.dst;
  if (!firstSyn && Number(ref.src.port) < Number(ref.dst.port)) [client, server] = [ref.dst, ref.src];
  const conn = list.filter((p) => (same(p.src, client) && same(p.dst, server)) || (same(p.src, server) && same(p.dst, client)));
  const synC = conn.find((p) => same(p.src, client) && p.flags.S);
  const synS = conn.find((p) => same(p.src, server) && p.flags.S);
  const cIsn = synC ? synC.seq : null;
  const sIsn = synS ? synS.seq : null;
  Object.assign(res, { client, server, cIsn, sIsn });

  const rows = conn.map((p, i) => {
    const dir = same(p.src, client) ? 'c2s' : 's2c';
    const f = p.flags;
    const kind = f.R ? 'rst' : f.S ? (f.A ? 'synack' : 'syn') : f.F ? 'fin' : (p.len || 0) > 0 ? 'data' : 'ack';
    const [myIsn, peerIsn] = dir === 'c2s' ? [cIsn, sIsn] : [sIsn, cIsn];
    return {
      i, p, dir, kind,
      rseq: relTo(p.seq, myIsn),
      rseqEnd: relTo(p.seqEnd, myIsn),
      rack: f.A ? relTo(p.ack, peerIsn) : null,
      retrans: false, retransNo: 0, dtPrev: null, firstSyn: null, lost: false,
    };
  });

  // 同一個 seq 的 SYN 再出現＝重送；之後完全沒有 server 的封包＝被丟棄（或沒有回應）
  const synBySeq = new Map();
  rows.forEach((r, idx) => {
    if (r.kind !== 'syn' || r.dir !== 'c2s') return;
    const prev = synBySeq.get(r.p.seq);
    if (prev) {
      r.retrans = true;
      r.retransNo = prev.retransNo + 1;
      r.dtPrev = r.p.t - prev.p.t;
      r.firstSyn = prev.firstSyn ?? prev.i;
    }
    synBySeq.set(r.p.seq, r);
    r.lost = !rows.slice(idx + 1).some((x) => x.dir === 's2c');
  });

  // 初始狀態：web 有回 SYN-ACK＝本來在 LISTEN；回 RST＝沒人在聽；完全沒回應＝沒看到 SYN
  const firstReply = rows.find((r) => r.dir === 's2c');
  const hasSyn = rows.some((r) => r.kind === 'syn');
  let c0 = 'CLOSED';
  let s0;
  if (!hasSyn) { c0 = 'ESTABLISHED'; s0 = 'ESTABLISHED'; } // 錄到一半的連線
  else if (!firstReply) s0 = 'NO-SYN';
  else if (firstReply.kind === 'rst') s0 = 'NO-LISTENER';
  else s0 = 'LISTEN';
  res.initial = { c: c0, s: s0 };

  const E = { c: { st: c0, fin: null }, s: { st: s0, fin: null } };
  for (const r of rows) {
    const snd = r.dir === 'c2s' ? 'c' : 's';
    const rcv = snd === 'c' ? 's' : 'c';
    const path = { c: [E.c.st], s: [E.s.st] };
    const set = (side, st) => { if (E[side].st !== st) { E[side].st = st; path[side].push(st); } };
    const f = r.p.flags;
    // 送出端
    const S = E[snd].st;
    if (r.kind === 'syn') { if (S === 'CLOSED') set(snd, 'SYN-SENT'); }
    else if (r.kind === 'synack') { if (S === 'LISTEN' || S === 'UNKNOWN') set(snd, 'SYN-RECEIVED'); }
    else if (r.kind === 'rst') { if (!SPECIAL.has(S)) set(snd, 'CLOSED'); }
    else if (r.kind === 'fin') {
      E[snd].fin = r.rseqEnd != null ? r.rseqEnd : r.rseq;
      if (S === 'ESTABLISHED' || S === 'SYN-RECEIVED') set(snd, 'FIN-WAIT-1');
      else if (S === 'CLOSE-WAIT') set(snd, 'LAST-ACK');
    }
    // 接收端（web 一側是推論）
    const R = E[rcv].st;
    if (r.kind === 'syn') {
      if (R === 'LISTEN') set(rcv, 'SYN-RECEIVED');
    } else if (r.kind === 'synack') {
      if (R === 'SYN-SENT') set(rcv, 'ESTABLISHED');
    } else if (r.kind === 'rst') {
      if (!SPECIAL.has(R)) set(rcv, 'CLOSED');
    } else {
      if (f.A) {
        const finAcked = E[rcv].fin != null && r.rack != null && r.rack >= E[rcv].fin + 1;
        if (R === 'SYN-RECEIVED') set(rcv, 'ESTABLISHED');
        else if (R === 'FIN-WAIT-1' && finAcked) set(rcv, 'FIN-WAIT-2');
        else if (R === 'CLOSING' && finAcked) set(rcv, 'TIME-WAIT');
        else if (R === 'LAST-ACK' && finAcked) set(rcv, 'CLOSED');
      }
      if (r.kind === 'fin') {
        const R2 = E[rcv].st;
        if (R2 === 'ESTABLISHED') set(rcv, 'CLOSE-WAIT');
        else if (R2 === 'FIN-WAIT-1') set(rcv, 'CLOSING');
        else if (R2 === 'FIN-WAIT-2') set(rcv, 'TIME-WAIT');
      }
    }
    r.cPath = path.c;
    r.sPath = path.s;
    r.c = E.c.st;
    r.s = E.s.st;
  }
  res.rows = rows;
  return res;
}

/** 狀態代碼 → 顯示文字 */
export function stateText(code, port = '80') {
  if (code === 'NO-LISTENER') return `${port} 埠沒人在聽`;
  if (code === 'NO-SYN') return '（沒看到 SYN）';
  if (code === 'UNKNOWN') return '（未知）';
  return code;
}

function summaryText(p) { return p.summary ? p.summary.replace(/^HTTP:\s*/, '') : ''; }
function summaryShort(p) {
  const t = summaryText(p);
  if (!t) return '';
  const resp = /^HTTP\/\d(?:\.\d)?\s+(.*)$/.exec(t);
  const short = resp ? resp[1] : t.split(/\s+/).slice(0, 2).join(' ');
  return short.length > 14 ? `${short.slice(0, 13)}…` : short;
}

/** 箭頭上的短標籤；narrow 時省略 -ACK 等字 */
export function packetLabel(r, narrow = false) {
  const f = r.p.flags;
  if (r.kind === 'syn') return r.retrans ? 'SYN（重送）' : 'SYN';
  if (r.kind === 'synack') return 'SYN-ACK';
  if (r.kind === 'rst') return narrow || !f.A ? 'RST' : 'RST-ACK';
  if (r.kind === 'fin') return narrow || !f.A ? 'FIN' : 'FIN-ACK';
  if (r.kind === 'data') {
    const base = f.P ? (narrow || !f.A ? 'PSH' : 'PSH-ACK') : 'ACK';
    const sum = summaryShort(r.p);
    return sum ? `${base}（${sum}）` : `${base}（${r.p.len} B）`;
  }
  return 'ACK';
}

function seqText(p) {
  if (p.seq == null) return '';
  return p.seqEnd != null ? `${p.seq}:${p.seqEnd}` : String(p.seq);
}

/** 細節面板的解碼欄位：[{ k, v, sub, mono }] */
export function decodeFields(a, i) {
  const r = a?.rows?.[i];
  if (!r) return [];
  const p = r.p;
  const port = a.server.port;
  const [me, peer] = r.dir === 'c2s' ? ['client', 'web'] : ['web', 'client'];
  const [myIsn, peerIsn] = r.dir === 'c2s' ? [a.cIsn, a.sIsn] : [a.sIsn, a.cIsn];
  const names = FLAG_ORDER.filter((k) => p.flags[k]).map((k) => FLAG_INFO[k]);

  let seqNote = '';
  if (p.seq != null) {
    if (r.kind === 'syn' || r.kind === 'synack') {
      seqNote = `${me} 的初始序號（ISN）`;
      if (r.retrans && r.firstSyn != null) seqNote += `，與第 ${r.firstSyn + 1} 個封包相同`;
    } else if (myIsn != null && p.seq < myIsn) {
      const absA = (myIsn + p.seq) % MOD;
      seqNote = `相對序號；實際 ${absA}${p.seqEnd != null ? `:${(myIsn + p.seqEnd) % MOD}` : ''}`;
    }
  }
  let ackNote = '沒有 ACK 旗標';
  if (p.flags.A && p.ack != null) {
    if (peerIsn != null && p.ack >= peerIsn) ackNote = `＝${peer} 的 ISN ${peerIsn}＋${p.ack - peerIsn}`;
    else if (peerIsn != null) ackNote = `相對序號；實際 ${(peerIsn + p.ack) % MOD}`;
    else ackNote = '';
  }
  return [
    { k: '時間', v: i === 0 ? '+0 ms' : `+${fmtMs(p.t)}`, sub: `${i === 0 ? '以第 1 個封包為基準；' : '相對第 1 個封包；'}tcpdump 時間戳 ${p.time}`, mono: true },
    { k: '方向', v: `${me} → ${peer}`, sub: `${p.src.host}:${p.src.port} → ${p.dst.host}:${p.dst.port}` },
    { k: '旗標', v: `[${p.flagsRaw}] ${names.map((x) => x[0]).join('＋') || '（無）'}`, sub: names.map((x) => `${x[0]}：${x[1]}`).join('；') },
    { k: 'seq', v: seqText(p) || '—', sub: seqNote, mono: true },
    { k: 'ack', v: p.flags.A && p.ack != null ? String(p.ack) : '—', sub: ackNote, mono: true },
    { k: 'length', v: `${p.len ?? 0} bytes`, sub: p.summary ? `tcpdump 摘要：${p.summary}` : (p.len ? '' : '不帶資料') },
    { k: 'client 狀態', v: r.cPath.map((x) => stateText(x, port)).join(' → ') },
    { k: 'web 狀態（推論）', v: r.sPath.map((x) => stateText(x, port)).join(' → ') },
  ];
}

/**
 * 目前封包的中文說明（行內 Markdown），數字一律取自解析結果。
 * opts：scen（情境 id）、capCmd（tcpdump 指令）、curl（同一情境的 curl 紀錄步驟）
 */
export function describePacket(a, i, opts = {}) {
  const r = a?.rows?.[i];
  if (!r) return '';
  const p = r.p;
  const rows = a.rows;
  const prev = rows.slice(0, i);
  const srv = a.server;
  const [from, to] = r.dir === 'c2s' ? ['client', 'web'] : ['web', 'client'];
  const inf = (who) => (who === 'web' ? '（推論）' : '');
  const rcvPath = r.dir === 'c2s' ? r.sPath : r.cPath;
  const sndPath = r.dir === 'c2s' ? r.cPath : r.sPath;
  const curl = opts.curl || null;
  const curlAfter = curl ? (/after (\d+) ms/.exec(curl.output || '') || [])[1] : undefined;
  const capCount = (/(?:^|\s)-c\s+(\d+)/.exec(opts.capCmd || '') || [])[1];

  switch (r.kind) {
    case 'syn': {
      if (!r.retrans) {
        let t = `client 送出 **SYN**，要求連到 ${srv.host} 的 ${srv.port} 埠；seq ${p.seq} 是 client 隨機選的初始序號（ISN），來源埠 ${p.src.port} 由系統臨時分配。`;
        if (r.lost) {
          t += opts.scen === 'drop'
            ? '這個 SYN 被 web 的防火牆丟掉，web 的 TCP 根本沒看到它，所以 client 收不到任何回應。'
            : '之後這份紀錄裡沒有任何來自 web 的回應。';
        } else {
          t += `SYN 本身佔一個序號，所以 client 之後的資料從 ${(p.seq + 1) % MOD} 開始。`;
        }
        return t;
      }
      let t = r.retransNo === 1
        ? `距離上一個 SYN 已過 ${fmtSec(r.dtPrev)}，仍沒有任何回應，client 送出**同一個 seq ${p.seq}** 的 SYN：同一個 seq 再送一次＝重送。`
        : `又過了 ${fmtSec(r.dtPrev)}，client 第 ${r.retransNo} 次重送，seq 仍是 ${p.seq}。`;
      if (i === rows.length - 1 && capCount) {
        t += `tcpdump 錄滿 \`-c ${capCount}\` 個封包就停止了`;
        t += curl && curlAfter != null ? `；curl 等到 ${curlAfter} ms 仍連不上，以結束碼 ${curl.exit_code} 放棄。` : '。';
      } else {
        t += opts.scen === 'drop'
          ? 'web 的防火牆把 SYN 直接丟掉、不回任何封包，client 只能等逾時後再試。'
          : '對方既沒回 SYN-ACK 也沒回 RST，client 只能等逾時後再試。';
      }
      return t;
    }
    case 'synack': {
      const ackOk = a.cIsn != null && p.ack === (a.cIsn + 1) % MOD;
      let t = ackOk
        ? `web 回 **SYN-ACK**：ack ${p.ack}＝client 的初始序號 ${a.cIsn}＋1，表示「你的 SYN 我收到了」；web 也送出自己的初始序號 ${p.seq}。`
        : `web 回 **SYN-ACK**，用 ack ${p.ack} 確認 client 的 SYN，並送出自己的初始序號 ${p.seq}。`;
      const syn = findLast(prev, (x) => x.kind === 'syn');
      if (syn) t += `從 SYN 送出到 SYN-ACK 回來只隔 ${fmtMs(p.t - syn.p.t)}，這大約就是一趟來回時間（RTT）；client 收到後進入 ESTABLISHED。`;
      return t;
    }
    case 'rst': {
      const syn = findLast(prev, (x) => x.kind === 'syn');
      if (r.dir === 's2c' && syn && r.s === 'NO-LISTENER') {
        const ackOk = a.cIsn != null && p.ack === (a.cIsn + 1) % MOD;
        let t = `web 的核心發現 ${srv.port} 埠沒有程式在聽，直接回 **RST**`;
        t += ackOk ? `：ack ${p.ack}＝client 的 ISN ${a.cIsn}＋1，表示拒絕的正是剛才那個 SYN。` : '。';
        t += `從 SYN 送出到 RST 回來只隔 ${fmtMs(p.t - syn.p.t)}`;
        t += curl
          ? `，這就是 curl 結束碼 ${curl.exit_code}${curlAfter != null ? `、\`after ${curlAfter} ms\`` : ''} 就失敗的原因：連線被明確拒絕（Connection refused），不必等逾時。`
          : '：連線被明確拒絕（Connection refused），不必等逾時。';
        return t;
      }
      return `${from} 送出 **RST**，強制中斷這條連線；${to} 收到後直接回到 CLOSED${inf(to)}。`;
    }
    case 'fin': {
      const finSeq = p.seqEnd != null ? p.seqEnd : p.seq;
      const peerFinRow = findLast(prev, (x) => x.kind === 'fin' && x.dir !== r.dir);
      if (!peerFinRow) {
        return `${from} 這一方不再送資料，送出 **FIN** 關閉連線，進入 ${last(sndPath)}${inf(from)}。`
          + `FIN 也佔一個序號（seq ${finSeq}），所以對方要回 ack ${finSeq + 1} 才算確認；${to} 收到後進入 ${last(rcvPath)}${inf(to)}。`;
      }
      const peerFin = peerFinRow.p.seqEnd != null ? peerFinRow.p.seqEnd : peerFinRow.p.seq;
      if (p.flags.A && peerFin != null && p.ack === peerFin + 1) {
        return `${from} 用 ack ${p.ack}（＝${peerFin}＋1）確認 ${to} 的 FIN，同時送出自己的 **FIN**（seq ${finSeq}），進入 ${last(sndPath)}${inf(from)}。`
          + '「四次揮手」的第 2、3 步（確認對方的 FIN、送出自己的 FIN）合在這一個封包裡。'
          + `${to} 收到後 ${rcvPath.join(' → ')}${inf(to)}，接著只剩回最後一個 ACK。`;
      }
      return `${from} 送出自己的 **FIN**（seq ${finSeq}），進入 ${last(sndPath)}${inf(from)}；${to} 收到後為 ${last(rcvPath)}${inf(to)}。`;
    }
    case 'data': {
      const sum = summaryText(p);
      const isHttp = /^HTTP:/.test(p.summary);
      const what = sum ? `（${isHttp ? (r.dir === 'c2s' ? 'HTTP 請求' : 'HTTP 回應') : '內容'} \`${sum}\`）` : '';
      let t = `${from} 送出 ${p.len} bytes 的資料${what}。`;
      if (p.seqEnd != null) {
        const myIsn = r.dir === 'c2s' ? a.cIsn : a.sIsn;
        const relNote = myIsn != null && p.seq < myIsn ? '（相對序號）' : '';
        t += `seq ${p.seq}:${p.seqEnd} 表示這段資料佔第 ${p.seq} 到 ${p.seqEnd - 1} 號${relNote}，下一段從 ${p.seqEnd} 開始。`;
      }
      if (p.flags.P) t += `PSH 旗標請 ${to} 立即把資料交給應用程式。`;
      return t;
    }
    default: {
      // 純 ACK
      if (r.dir === 'c2s' && r.sPath[0] === 'SYN-RECEIVED' && r.s === 'ESTABLISHED') {
        let t = 'client 回 **ACK**，web 收到後也進入 ESTABLISHED，三向交握完成。';
        if (a.sIsn != null && p.ack != null && p.ack < a.sIsn) {
          t += `這裡的 ack ${p.ack} 不是寫錯：交握之後 tcpdump 改顯示「相對序號」（減掉對方的初始序號），ack ${p.ack} 其實是 ${a.sIsn}＋${p.ack}＝${(a.sIsn + p.ack) % MOD}。`;
        } else if (a.sIsn != null && p.ack != null) {
          t += `ack ${p.ack}＝web 的初始序號 ${a.sIsn}＋${p.ack - a.sIsn}。`;
        }
        return t;
      }
      if (rcvPath[0] === 'LAST-ACK' && last(rcvPath) === 'CLOSED') {
        const finRow = findLast(prev, (x) => x.kind === 'fin' && x.dir !== r.dir);
        const finSeq = finRow ? (finRow.p.seqEnd != null ? finRow.p.seqEnd : finRow.p.seq) : null;
        let t = `${from} 回最後一個 **ACK**${finSeq != null && p.ack === finSeq + 1 ? `（ack ${p.ack}＝${to} 的 FIN 序號 ${finSeq}＋1）` : ''}，${to} 收到後這條連線就關閉了（CLOSED${inf(to) ? '，推論' : ''}）`;
        t += to === 'web' ? '；web 上負責監聽的 socket 仍在 LISTEN，等下一條連線。' : '。';
        if (last(sndPath) === 'TIME-WAIT') t += `${from} 則留在 TIME-WAIT 一段時間（Linux 約 60 秒），避免遲到的舊封包混進之後的新連線。`;
        return t;
      }
      const acked = findLast(prev, (x) => x.dir !== r.dir && x.kind === 'data' && x.rseqEnd != null && x.rseqEnd === r.rack);
      if (acked) {
        const sum = summaryShort(acked.p);
        const eq = acked.p.seq != null && acked.p.seq + acked.p.len === p.ack ? `ack ${p.ack}＝${acked.p.seq}＋${acked.p.len}` : `ack ${p.ack}`;
        return `${from} 確認收到第 ${acked.i + 1} 個封包的 ${acked.p.len} bytes${sum ? `（${sum}）` : ''}：${eq}，意思是「下一個想收第 ${p.ack} 號」。`
          + '這個 ACK 本身不帶資料（length 0），所以不佔序號。';
      }
      return `${from} 送出不帶資料的 **ACK**（ack ${p.ack ?? '—'}），確認目前為止收到的資料。`;
    }
  }
}

// ---------- 畫面 ----------

/** 估計 SVG 文字寬度：英數約 0.62em，全形字 1em */
function textW(str, fs) {
  let w = 0;
  for (const ch of String(str)) w += ch.codePointAt(0) > 0x2e80 ? fs : fs * 0.62;
  return w;
}

function arrowHead(x1, y1, x2, y2, len = 10, half = 4.5) {
  const d = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / d;
  const uy = (y2 - y1) / d;
  const bx = x2 - ux * len;
  const by = y2 - uy * len;
  const f = (n) => n.toFixed(1);
  return `M${f(x2)} ${f(y2)}L${f(bx - uy * half)} ${f(by + ux * half)}L${f(bx + uy * half)} ${f(by - ux * half)}Z`;
}

function seqAckText(p) {
  const parts = [];
  const sq = seqText(p);
  if (sq) parts.push(`seq ${sq}`);
  if (p.flags.A && p.ack != null) parts.push(`ack ${p.ack}`);
  if (p.len) parts.push(`len ${p.len}`);
  return parts.join(', ');
}

export async function mount(el, ctx) {
  const { h, icons, inlineMd, escapeHtml } = ctx.lib;
  el.append(h('style', {}, CSS));

  const [capRes, curlRes] = await Promise.allSettled([ctx.runs('handshake'), ctx.runs('handshake-curl')]);
  if (capRes.status !== 'fulfilled' || !Array.isArray(capRes.value?.steps)) {
    const why = capRes.status === 'rejected' && capRes.reason?.message ? `：${capRes.reason.message}` : '';
    el.append(h('p', { class: 'hs-err', role: 'alert' }, `讀不到封包紀錄 runs/handshake.json${why}`));
    return () => {};
  }
  const cap = capRes.value;
  const curlRun = curlRes.status === 'fulfilled' && Array.isArray(curlRes.value?.steps) ? curlRes.value : null;
  const data = SCENARIOS.map((sc) => {
    const step = cap.steps[sc.step] || null;
    let a = { client: null, server: null, cIsn: null, sIsn: null, initial: null, rows: [] };
    try { a = analyzeCapture(parseTcpdump(step?.output ?? '')); } catch { /* 解析失敗就當作沒有封包 */ }
    return { sc, step, curl: curlRun?.steps?.[sc.step] ?? null, a };
  });

  let si = Math.max(0, SCENARIOS.findIndex((x) => x.id === ctx.state.get('scen', 'ok')));
  if (!data[si].a.rows.length) si = Math.max(0, data.findIndex((d) => d.a.rows.length));
  let cur = 0;
  let timer = null;
  let playing = false;
  let lastW = 0;

  // ---- DOM ----
  const scenBox = h('div', { class: 'hs-scen', role: 'group', 'aria-label': '選擇情境' });
  const scenBtns = data.map((d, k) => {
    const b = h('button', { type: 'button', 'aria-pressed': 'false', disabled: !d.a.rows.length }, d.sc.label);
    b.addEventListener('click', () => select(k), { signal: ctx.signal });
    scenBox.append(b);
    return b;
  });
  const desc = h('p', { class: 'hs-desc' });
  const btnPlay = h('button', { type: 'button', class: 'ac-btn ac-btn--primary ac-btn--sm' });
  const btnPrev = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', html: `${icons.prev}<span class="hs-lbl">上一個</span>` });
  const btnNext = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', html: `<span class="hs-lbl">下一個</span>${icons.next}` });
  const btnReset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost', html: `${icons.restart}<span class="hs-lbl">重來</span>` });
  const count = h('span', { class: 'hs-count', 'aria-live': 'polite' });
  const stage = h('div', { class: 'hs-stage' });
  const note = h('p', { class: 'hs-note' });
  const rawCap = h('p', { class: 'hs-cap' });
  const rawBox = h('pre', { class: 'hs-rawbox' });
  const fields = h('dl', { class: 'hs-fields' });
  const explain = h('p', { class: 'hs-explain' });
  const detail = h('div', { class: 'hs-detail' }, h('div', { class: 'hs-raw' }, rawCap, rawBox), fields, explain);
  const outBox = h('div', { class: 'hs-out' });
  const wrap = h('div', {
    class: 'hs', tabindex: '0', role: 'group',
    'aria-label': 'TCP 三向交握逐步圖解（真實封包）。用左右方向鍵切換封包',
  }, scenBox, desc, h('div', { class: 'hs-bar' }, btnPlay, btnPrev, btnNext, btnReset, count), stage, note, detail, outBox);
  el.append(wrap);

  function setPlayBtn() {
    btnPlay.innerHTML = playing ? `${icons.pause}<span>暫停</span>` : `${icons.play}<span>播放</span>`;
  }
  function stopPlay() {
    clearTimeout(timer);
    timer = null;
    if (playing) { playing = false; setPlayBtn(); }
  }

  // ---- 時序圖 ----
  function stageWidth() {
    return Math.round(Math.max(320, Math.min(760, stage.clientWidth || el.clientWidth || 640)));
  }

  function drawSvg(animate) {
    const d = data[si];
    const { rows } = d.a;
    if (!rows.length) {
      stage.replaceChildren(h('p', { class: 'hs-empty' }, '這個情境的紀錄裡沒有可解析的封包。'));
      return;
    }
    // 1:1 的 viewBox（寬度跟著容器），SVG 字級就等於畫面上的像素
    const W = stageWidth();
    lastW = W;
    const narrow = W < 520;
    const pad = narrow ? Math.round(Math.max(72, W * 0.22)) : Math.round(Math.min(170, Math.max(112, W * 0.2)));
    const cx = pad;
    const wx = W - pad;
    const top = 118;
    const rowH = narrow ? 40 : 46;
    const drop = 22;
    const H = top + rows.length * rowH + 4;
    const r = rows[cur];
    const port = d.a.server.port;
    const anim = animate && !ctx.reducedMotion;

    const svg = s('svg', {
      class: `hs-svg${narrow ? ' is-narrow' : ''}`, viewBox: `0 0 ${W} ${H}`, role: 'img',
      'aria-label': `TCP 時序圖（${d.sc.label}）：第 ${cur + 1} 個封包 ${packetLabel(r)}，`
        + `${r.dir === 'c2s' ? 'client 到 web' : 'web 到 client'}；client 狀態 ${stateText(r.c, port)}，web 狀態（推論）${stateText(r.s, port)}`,
    });
    for (const x of [cx, wx]) svg.append(s('line', { class: 'hs-life', x1: x, y1: 98, x2: x, y2: H - 2 }));

    // 標頭：名稱、位址、目前狀態
    const header = (x, name, addr, tag, code, changed, extra) => {
      svg.append(s('text', { class: 'hs-name', x, y: 22, 'text-anchor': 'middle' }, name));
      svg.append(s('text', { class: 'hs-addr', x, y: 40, 'text-anchor': 'middle' }, addr));
      svg.append(s('text', { class: 'hs-tag', x, y: 60, 'text-anchor': 'middle' }, tag));
      const label = stateText(code, port);
      const isCode = label === code;
      const bw = Math.min(2 * pad - 8, Math.max(96, textW(label, 13) + 22));
      const g = s('g', {
        class: ['hs-stbox', changed ? 'is-changed' : '', code === 'ESTABLISHED' ? 'is-est' : '',
          SPECIAL.has(code) ? 'is-bad' : '', extra].filter(Boolean).join(' '),
      });
      g.append(s('rect', { x: x - bw / 2, y: 67, width: bw, height: 28, rx: 6 }));
      g.append(s('text', { class: isCode ? 'is-code' : '', x, y: 86, 'text-anchor': 'middle' }, label));
      svg.append(g);
    };
    header(cx, 'client', d.a.client.host, 'TCP 狀態', r.c, r.cPath.length > 1, r.lost && r.c === 'SYN-SENT' ? 'is-warn' : '');
    header(wx, 'web', `${d.a.server.host}:${port}`, 'TCP 狀態（推論）', r.s, r.sPath.length > 1, '');

    rows.forEach((row, i) => {
      const y1 = top + i * rowH;
      const y2 = y1 + drop;
      const x1 = row.dir === 'c2s' ? cx : wx;
      const x2 = row.dir === 'c2s' ? wx : cx;
      const when = i < cur ? 'is-past' : i === cur ? 'is-cur' : 'is-future';
      const g = s('g', { class: `hs-row ${when} k-${row.kind}` });
      const frac = row.lost ? 0.55 : 1;
      const ex = x1 + (x2 - x1) * frac;
      const ey = y1 + (y2 - y1) * frac;
      const line = s('line', { class: 'hs-ln', x1, y1, x2: ex, y2: ey });
      g.append(line);
      svg.append(g);
      if (i > cur) return; // 尚未到的封包只留很淡的虛線

      const animThis = anim && i === cur;
      if (animThis) {
        const len = Math.hypot(ex - x1, ey - y1).toFixed(1);
        line.setAttribute('stroke-dasharray', len);
        line.setAttribute('stroke-dashoffset', len);
        line.setAttribute('class', 'hs-ln hs-anim-line');
      }
      const deco = s('g', { class: animThis ? 'hs-anim-fade' : '' });
      if (row.lost) {
        deco.append(s('path', { class: 'hs-x', d: `M${ex - 7} ${ey - 7}l14 14M${ex + 7} ${ey - 7}l-14 14` }));
        deco.append(s('text', { class: 'hs-dt', x: ex + 13, y: ey + 5 }, row.retrans ? fmtDt(row.dtPrev) : '被丟棄'));
      } else {
        deco.append(s('path', { class: 'hs-head', d: arrowHead(x1, y1, ex, ey) }));
      }
      const lf = row.lost ? 0.27 : 0.5;
      const lx = x1 + (x2 - x1) * lf;
      const ly = y1 + (y2 - y1) * lf - 8;
      const label = packetLabel(row, narrow);
      const tw = textW(label, 13) + 8;
      deco.append(s('rect', { class: 'hs-labbg', x: (lx - tw / 2).toFixed(1), y: ly - 12, width: tw.toFixed(1), height: 16, rx: 3 }));
      deco.append(s('text', { class: 'hs-lab', x: lx, y: ly, 'text-anchor': 'middle' }, label));
      if (!narrow) {
        const sub = seqAckText(row.p);
        if (sub) deco.append(s('text', { class: 'hs-subt', x: lx, y: ly + 26, 'text-anchor': 'middle' }, sub));
        // 生命線外側標出狀態在哪個封包改變
        const isCur = i === cur ? ' is-cur' : '';
        if (row.cPath.length > 1) {
          deco.append(s('text', { class: `hs-hist${isCur}`, x: cx - 10, y: (row.dir === 'c2s' ? y1 : y2) + 4, 'text-anchor': 'end' }, stateText(last(row.cPath), port)));
        }
        if (row.sPath.length > 1) {
          deco.append(s('text', { class: `hs-hist${isCur}`, x: wx + 10, y: (row.dir === 's2c' ? y1 : y2) + 4 }, stateText(last(row.sPath), port)));
        }
      }
      g.append(deco);
    });
    stage.replaceChildren(svg);
  }

  // ---- 細節面板 ----
  function renderDetail() {
    const d = data[si];
    const r = d.a.rows[cur];
    if (!r) {
      detail.hidden = true;
      outBox.replaceChildren();
      return;
    }
    detail.hidden = false;
    rawCap.textContent = `tcpdump 原始輸出（第 ${cur + 1} 個封包）`;
    rawBox.textContent = r.p.raw;
    fields.replaceChildren(...decodeFields(d.a, cur).map((f) => h('div', {},
      h('dt', {}, f.k),
      h('dd', {}, h('span', { class: f.mono ? 'hs-mono' : '' }, f.v), f.sub ? h('span', { class: 'hs-sub' }, f.sub) : null))));
    explain.innerHTML = inlineMd(describePacket(d.a, cur, { scen: d.sc.id, capCmd: d.step?.cmd, curl: d.curl }));

    // 播到最後一個封包：附上同一時間 client 上 curl 的真機輸出
    const c = d.curl;
    if (cur === d.a.rows.length - 1 && c) {
      const meaning = { 0: '成功', 7: '無法連線', 28: '逾時' }[c.exit_code];
      const term = h('pre', { class: 'hs-term' });
      term.innerHTML = `<span class="hs-p">client$</span> ${escapeHtml(c.cmd)}\n${escapeHtml(String(c.output ?? '').trimEnd())}\n`
        + `<span class="hs-p"># 結束碼 ${escapeHtml(String(c.exit_code))}${meaning ? `（${meaning}）` : ''}，耗時 ${(Number(c.duration_ms) / 1000).toFixed(2)} 秒</span>`;
      outBox.replaceChildren(h('p', { class: 'hs-cap' }, '同一時間 client 上 curl 的真實輸出'), term);
    } else {
      outBox.replaceChildren();
    }
  }

  function render(animate = false) {
    const d = data[si];
    const n = d.a.rows.length;
    drawSvg(animate);
    renderDetail();
    count.textContent = n ? `封包 ${cur + 1}／${n}` : '封包 0／0';
    const focused = document.activeElement;
    btnPrev.disabled = cur <= 0;
    btnNext.disabled = cur >= n - 1;
    btnReset.disabled = n === 0;
    btnPlay.disabled = n <= 1;
    // 按鈕變成停用時焦點會掉，改放回容器
    if (focused && focused.disabled && wrap.contains(focused)) wrap.focus();
  }

  function go(i, animate) {
    const n = data[si].a.rows.length;
    const k = Math.max(0, Math.min(n - 1, i));
    if (k === cur && n) { render(false); return; }
    cur = k;
    render(animate);
  }

  function tick() {
    timer = setTimeout(() => {
      timer = null;
      if (!playing) return;
      const n = data[si].a.rows.length;
      if (cur < n - 1) go(cur + 1, true);
      if (cur < n - 1) tick(); else stopPlay();
    }, STEP_MS);
  }

  function startPlay() {
    const n = data[si].a.rows.length;
    if (n <= 1) return;
    if (cur >= n - 1) { cur = 0; render(true); }
    playing = true;
    setPlayBtn();
    tick();
  }

  function select(k) {
    if (!data[k].a.rows.length) return;
    stopPlay();
    si = k;
    cur = 0;
    ctx.state.set('scen', data[k].sc.id);
    scenBtns.forEach((b, j) => b.setAttribute('aria-pressed', String(j === k)));
    const d = data[k];
    const parts = [];
    if (d.step?.note) parts.push(d.step.note);
    if (d.step?.cmd) parts.push(`錄製指令：\`${d.step.cmd}\``);
    desc.innerHTML = inlineMd(parts.join('。'));
    note.textContent = d.a.client
      ? `封包是在 client（${d.a.client.host}）的網卡上錄的；web 一側的狀態是依這些封包推論，不是在 web 上直接觀察到的。`
      : '';
    render(false);
  }

  btnPlay.addEventListener('click', () => { if (playing) stopPlay(); else startPlay(); }, { signal: ctx.signal });
  btnPrev.addEventListener('click', () => { stopPlay(); go(cur - 1, false); }, { signal: ctx.signal });
  btnNext.addEventListener('click', () => { stopPlay(); go(cur + 1, true); }, { signal: ctx.signal });
  btnReset.addEventListener('click', () => { stopPlay(); cur = 0; render(false); }, { signal: ctx.signal });
  wrap.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const n = data[si].a.rows.length;
    if (e.key === 'ArrowRight') { e.preventDefault(); stopPlay(); go(cur + 1, true); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); stopPlay(); go(cur - 1, false); }
    else if (e.key === 'Home') { e.preventDefault(); stopPlay(); go(0, false); }
    else if (e.key === 'End') { e.preventDefault(); stopPlay(); go(n - 1, false); }
  }, { signal: ctx.signal });

  // 尺寸改變時延到下一個畫格再重畫，避免在 ResizeObserver 回呼裡改變被觀察元素的高度
  let raf = 0;
  const offResize = ctx.onResize(() => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const w = stageWidth();
      if (Math.abs(w - lastW) >= 4) drawSvg(false);
    });
  });

  const cleanup = () => { playing = false; clearTimeout(timer); timer = null; cancelAnimationFrame(raf); };
  ctx.signal.addEventListener('abort', cleanup, { once: true });

  setPlayBtn();
  select(si);

  return () => { cleanup(); offResize(); };
}
