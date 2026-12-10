// 規劃器估算計算機：讀 runs/stats.json 裡真的 pg_class／pg_stats 輸出，照 PostgreSQL 18 的
// selfuncs.c（var_eq_const、scalarineqsel、ineq_histogram_selectivity）與 clausesel.c（範圍條件配對）
// 一步步算出 WHERE 條件的選擇度與估計列數；runs/verify.json 裡實跑過的條件另外並列 EXPLAIN 的估計與 count(*) 的實際筆數。
// 解析與計算都是下方匯出的純函式，不依賴 DOM。

// ---------- 解析 ----------

/** psql 的陣列文字 {a,b,"c d"} → 字串陣列（NULL → null） */
export function parsePgArray(text) {
  const s = String(text ?? '').trim();
  if (!s.startsWith('{') || !s.endsWith('}')) return [];
  const out = [];
  let i = 1;
  const end = s.length - 1;
  while (i < end) {
    let v = '';
    if (s[i] === '"') {
      i += 1;
      while (i < end && s[i] !== '"') {
        if (s[i] === '\\') i += 1;
        v += s[i];
        i += 1;
      }
      i += 1; // 結尾的引號
      out.push(v);
    } else {
      while (i < end && s[i] !== ',') { v += s[i]; i += 1; }
      out.push(v === 'NULL' ? null : v);
    }
    if (s[i] === ',') i += 1;
  }
  return out;
}

/** 時間字串（2024-01-01、2024-01-01 00:57:16.092411+00）→ { us: 自 1970 起的微秒, off: 分鐘 }；無法解析時為 null */
export function parseTs(text, defaultOffsetMin = 0) {
  const m = /^\s*(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,6}))?)?)?\s*(?:([+-])(\d{2})(?::?(\d{2}))?)?\s*$/.exec(String(text ?? ''));
  if (!m) return null;
  const [y, mo, d, hh = '0', mi = '0', ss = '0'] = m.slice(1, 7);
  const frac = m[7] ? Number(m[7].padEnd(6, '0')) : 0;
  const off = m[8] ? (m[8] === '-' ? -1 : 1) * (Number(m[9]) * 60 + Number(m[10] || 0)) : defaultOffsetMin;
  const ms = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(hh), Number(mi), Number(ss));
  const chk = new Date(ms);
  if (chk.getUTCFullYear() !== Number(y) || chk.getUTCMonth() !== Number(mo) - 1 || chk.getUTCDate() !== Number(d)) return null;
  if (Number(hh) > 23 || Number(mi) > 59 || Number(ss) > 59) return null;
  return { us: (ms - off * 60000) * 1000 + frac, off };
}

/** 微秒 → 'YYYY-MM-DD'（或含時間），依給定的時區位移顯示 */
export function fmtTs(us, offMin = 0, withTime = false) {
  const d = new Date(Math.floor(us / 1000) + offMin * 60000);
  const p = (n) => String(n).padStart(2, '0');
  const date = `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
  return withTime ? `${date} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}` : date;
}

export const COLUMNS = {
  status: { type: 'text', desc: '訂單狀態，5 種值' },
  customer_id: { type: 'int', desc: '顧客編號，1–50000' },
  amount: { type: 'int', desc: '金額，50–5000 均勻' },
  created_at: { type: 'ts', desc: '下單時間，2024–2025' },
};

/** 字串值 → 比較用的數值（text 原樣） */
export function toValue(type, raw, offMin = 0) {
  if (type === 'int') {
    const s = String(raw ?? '').trim();
    return /^-?\d+$/.test(s) ? Number(s) : null;
  }
  if (type === 'ts') {
    const t = parseTs(raw, offMin);
    return t ? t.us : null;
  }
  return String(raw ?? '');
}

const stripAnsi = (s) => String(s ?? '').replace(/\x1b\[[0-9;?]*[A-Za-z]/g, ''); // eslint-disable-line no-control-regex

/** runs/stats.json → { reltuples, relpages, tzOff, cols: { name: {...} } } */
export function parseStatsRun(run) {
  const steps = Array.isArray(run?.steps) ? run.steps : [];
  const res = { reltuples: NaN, relpages: NaN, tzOff: 0, cols: {} };
  for (const st of steps) {
    const out = stripAnsi(st.output);
    const m = /^\s*orders\s*\|\s*([\d.e+-]+)\s*\|\s*(\d+)\s*$/m.exec(out);
    if (m) { res.reltuples = Math.fround(Number(m[1])); res.relpages = Number(m[2]); continue; }
    const kv = {};
    for (const line of out.split('\n')) {
      const k = /^([a-z_]+)\|(.*)$/.exec(line);
      if (k) kv[k[1]] = k[2];
    }
    const name = kv.attname;
    if (!name || !COLUMNS[name]) continue;
    const type = COLUMNS[name].type;
    if (type === 'ts') {
      const off = /([+-]\d{2}(?::?\d{2})?)"?\s*[,}]/.exec(kv.histogram_bounds || '');
      if (off) res.tzOff = parseTs(`2000-01-01 00:00:00${off[1]}`).off;
    }
    const vals = parsePgArray(kv.most_common_vals);
    const freqs = parsePgArray(kv.most_common_freqs);
    const hist = parsePgArray(kv.histogram_bounds);
    res.cols[name] = {
      name, type,
      nullFrac: Math.fround(Number(kv.null_frac || 0)),
      nullRaw: kv.null_frac || '0',
      nDistinct: Math.fround(Number(kv.n_distinct || 0)),
      nDistinctRaw: kv.n_distinct || '0',
      corrRaw: kv.correlation || '',
      mcv: vals.map((v, i) => ({ raw: v, v: null, f: Math.fround(Number(freqs[i])), fRaw: freqs[i] })),
      hist: hist.map((raw) => ({ raw, v: null })),
    };
  }
  // 時區要先知道，再換算時間值
  for (const c of Object.values(res.cols)) {
    for (const x of c.mcv) x.v = toValue(c.type, x.raw, res.tzOff);
    for (const x of c.hist) x.v = toValue(c.type, x.raw, res.tzOff);
  }
  return res;
}

/** WHERE 子句文字 → { col, op, a, b? }（a、b 是原始字串，不含引號） */
export function parseCondition(text) {
  const s = String(text ?? '').trim();
  const unq = (x) => x.trim().replace(/^'(.*)'$/, '$1');
  let m = /^(\w+)\s+BETWEEN\s+(.+?)\s+AND\s+(.+)$/i.exec(s);
  if (m) return { col: m[1], op: 'BETWEEN', a: unq(m[2]), b: unq(m[3]) };
  m = /^(\w+)\s*(<=|>=|=|<|>)\s*(.+)$/.exec(s);
  if (m) return { col: m[1], op: m[2], a: unq(m[3]) };
  return null;
}

/** runs/verify.json → [{ where, cond, explainRows, actual, note, cmd, output }] */
export function parseVerifyRun(run) {
  const steps = Array.isArray(run?.steps) ? run.steps : [];
  const res = [];
  for (const st of steps) {
    const w = /EXPLAIN SELECT \* FROM orders WHERE (.+?)"/.exec(st.cmd || '');
    const out = stripAnsi(st.output);
    const e = /\(cost=[\d.]+\.\.[\d.]+ rows=(\d+) width=\d+\)/.exec(out);
    const c = /\bcount\s*\n-+\s*\n\s*(\d+)/.exec(out);
    if (!w || !e || !c) continue;
    const cond = parseCondition(w[1]);
    if (!cond) continue;
    res.push({ where: w[1], cond, explainRows: Number(e[1]), actual: Number(c[1]), note: st.note || '', cmd: st.cmd, output: out });
  }
  return res;
}

// ---------- PostgreSQL 的估算公式 ----------

/** C 的 rint()：四捨六入、剛好 .5 時取偶數 */
export function rint(x) {
  const f = Math.floor(x);
  const d = x - f;
  if (d > 0.5) return f + 1;
  if (d < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
}
/** costsize.c 的 clamp_row_est：至少 1，其餘取整 */
export const clampRowEst = (n) => (n <= 1 ? 1 : rint(n));
const clampProb = (p) => (p < 0 ? 0 : p > 1 ? 1 : p);

/** get_variable_numdistinct：n_distinct 正數是個數，負數是「× 筆數」的比例 */
export function numDistinct(col, tuples) {
  const d = col.nDistinct;
  if (d > 0) return clampRowEst(d);
  if (d < 0) return clampRowEst(-d * tuples);
  return 200; // DEFAULT_NUM_DISTINCT
}

const sumFreqs = (mcv) => mcv.reduce((a, x) => a + x.f, 0);
const CMP = { '<': (a, b) => a < b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '>=': (a, b) => a >= b };

/** var_eq_const：x = v */
export function eqSel(col, v, tuples) {
  const r = { kind: 'eq', v, nullFrac: col.nullFrac, mcvCount: col.mcv.length };
  const idx = col.mcv.findIndex((x) => x.v === v);
  if (idx >= 0) return { ...r, hit: true, idx, sel: col.mcv[idx].f };
  r.hit = false;
  r.sumMcv = sumFreqs(col.mcv);
  r.rest = clampProb(1.0 - r.sumMcv - col.nullFrac);
  r.nd = numDistinct(col, tuples);
  r.otherDistinct = r.nd - col.mcv.length;
  let sel = r.rest;
  if (r.otherDistinct > 1) sel /= r.otherDistinct;
  r.beforeCap = sel;
  const least = col.mcv.length ? col.mcv[col.mcv.length - 1].f : null;
  r.capped = least != null && sel > least;
  if (r.capped) sel = least;
  r.least = least;
  r.sel = sel;
  return r;
}

/** ineq_histogram_selectivity：只看直方圖（MCV 以外的部分），回傳介於 0 和 1 的比例；沒有直方圖時 hsel = -1 */
export function histSel(col, op, v, tuples) {
  const isgt = op === '>' || op === '>=';
  const iseq = op === '<=' || op === '>=';
  const H = col.hist;
  const n = H.length;
  const r = { op, isgt, iseq, n, hsel: -1 };
  if (n < 2) return r;
  let lo = 0;
  let hi = n;
  while (lo < hi) {
    const probe = (lo + hi) >> 1;
    let ltcmp = CMP[op](H[probe].v, v);
    if (isgt) ltcmp = !ltcmp;
    if (ltcmp) lo = probe + 1; else hi = probe;
  }
  let histfrac;
  r.lobound = lo;
  if (lo <= 0) { r.pos = 'below'; histfrac = 0; }
  else if (lo >= n) { r.pos = 'above'; histfrac = 1; }
  else {
    const i = lo;
    r.pos = 'inside';
    r.i = i;
    r.low = H[i - 1].v;
    r.high = H[i].v;
    let eq = 0;
    if (i === 1 || isgt === iseq) {
      let od = numDistinct(col, tuples);
      od -= col.mcv.length;
      r.otherDistinct = od;
      if (od > 1) eq = 1.0 / od;
    }
    r.eq = eq;
    let binfrac;
    if (r.high <= r.low) binfrac = 0.5;
    else if (v <= r.low) binfrac = 0;
    else if (v >= r.high) binfrac = 1;
    else {
      binfrac = (v - r.low) / (r.high - r.low);
      if (Number.isNaN(binfrac) || binfrac < 0 || binfrac > 1) binfrac = 0.5;
    }
    r.binfrac = binfrac;
    histfrac = (i - 1 + binfrac) / (n - 1);
    r.base = histfrac;
    if (i === 1) { r.firstAdj = eq * (1.0 - binfrac); histfrac += r.firstAdj; }
    if (isgt === iseq) { r.eqAdj = eq; histfrac -= eq; }
  }
  r.histfrac = histfrac;
  let hs = isgt ? 1.0 - histfrac : histfrac;
  r.unclamped = hs;
  const cutoff = 0.01 / (n - 1);
  r.cutoff = cutoff;
  if (hs < cutoff) { hs = cutoff; r.clamped = 'low'; }
  else if (hs > 1.0 - cutoff) { hs = 1.0 - cutoff; r.clamped = 'high'; }
  r.hsel = hs;
  return r;
}

/** scalarineqsel：x < v、x <= v、x > v、x >= v */
export function ineqSel(col, op, v, tuples) {
  let mcvSel = 0;
  let sumMcv = 0;
  const hits = [];
  col.mcv.forEach((x, k) => {
    if (CMP[op](x.v, v)) { mcvSel += x.f; hits.push(k); }
    sumMcv += x.f;
  });
  const h = histSel(col, op, v, tuples);
  const rest = 1.0 - col.nullFrac - sumMcv;
  let sel = rest;
  sel *= h.hsel >= 0 ? h.hsel : 0.5;
  sel += mcvSel;
  return { kind: 'ineq', op, v, mcvSel, sumMcv, hits, rest, hist: h, sel: clampProb(sel) };
}

/** clausesel.c：x >= a AND x <= b 配成一對，s = hibound + lobound − 1 + null_frac */
export function betweenSel(col, a, b, tuples) {
  const lo = ineqSel(col, '>=', a, tuples);
  const hi = ineqSel(col, '<=', b, tuples);
  let s2 = hi.sel + lo.sel - 1.0;
  const raw = s2;
  s2 += col.nullFrac;
  let fix = null;
  if (s2 <= 0) {
    if (s2 < -0.01) { s2 = 0.005; fix = 'default'; } else { s2 = 1.0e-10; fix = 'tiny'; }
  }
  return { kind: 'between', a, b, lo, hi, raw, sel: s2, fix };
}

/** 一個條件的完整估算：{ ...細節, sel, rows } ；cond 的值是比較用的數值 */
export function estimate(stats, col, op, a, b) {
  const t = stats.reltuples;
  let r;
  if (op === '=') r = eqSel(col, a, t);
  else if (op === 'BETWEEN') r = betweenSel(col, a, b, t);
  else r = ineqSel(col, op, a, t);
  r.tuples = t;
  r.rawRows = r.sel * t;
  r.rows = clampRowEst(r.rawRows);
  return r;
}

// ---------- 顯示用 ----------


const fmtInt = (n) => String(n); // 和 psql 輸出一致：不加千分位
/** 小數：6 位有效數字，去掉多餘的 0 */
export function fmtNum(x, digits = 6) {
  if (x === 0) return '0';
  if (!Number.isFinite(x)) return String(x);
  const a = Math.abs(x);
  if (a >= 1e-6 && a < 1e7) return String(Number(x.toPrecision(digits)));
  return x.toExponential(digits - 1).replace(/\.?0+e/, 'e');
}
/** 未取整的列數：4 位小數（避免 95261.4997 被顯示成 95261.5） */
const fmtRaw = (x) => (x >= 0.0001 ? String(Number(x.toFixed(4))) : fmtNum(x));
const fmtPct = (x) => {
  const p = x * 100;
  if (p === 0) return '0%';
  if (p >= 10) return `${p.toFixed(1)}%`;
  if (p >= 0.1) return `${p.toFixed(2)}%`;
  return `${Number(p.toPrecision(2))}%`;
};
/** 誤差倍數：{ text, tone } */
export function errRatio(est, act) {
  if (act === 0) return { text: est <= 1 ? '準（實際 0 筆，估計至少 1）' : `實際 0 筆，估計 ${fmtInt(est)}`, tone: est <= 1 ? 'ok' : 'bad', factor: Infinity };
  const f = est >= act ? est / act : act / est;
  const word = est >= act ? '高估' : '低估';
  const tone = f < 1.5 ? 'ok' : f < 3 ? 'warn' : 'bad';
  return { text: f < 1.05 ? '準（差不到 5%）' : `${word} ${f < 10 ? f.toFixed(1) : Math.round(f)} 倍`, tone, factor: f };
}

const CSS = `
.es { display: grid; gap: .85rem; padding: .9rem 1rem 1rem; font-size: .92rem; }
.es p, .es ol, .es ul, .es dl, .es dd { margin: 0; }
.es-h { font-size: .78rem; font-weight: 700; letter-spacing: .04em; color: var(--ac-fg-muted); margin-bottom: .35rem; }
.es-row { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem .6rem; }
.es-lab { min-width: 3.4em; font-size: .82rem; color: var(--ac-fg-muted); }
.es-seg { display: inline-flex; flex-wrap: wrap; gap: .3rem; }
.es-seg button, .es-chip, .es-tbtn { min-height: 36px; padding: .25rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: 999px;
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .85rem; cursor: pointer; }
.es-seg button { font-family: var(--ac-font-mono); }
.es-seg button:hover, .es-chip:hover, .es-tbtn:hover { border-color: var(--ac-accent); }
.es-seg button[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); }
.es-seg button:disabled { opacity: .4; cursor: not-allowed; border-style: dashed; }
.es button:focus-visible, .es input:focus-visible, .es select:focus-visible, .es summary:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.es-vals { display: grid; gap: .45rem; }
.es-vline { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem .6rem; }
.es-vline > label, .es-vline > .es-lab { font-size: .82rem; color: var(--ac-fg-muted); min-width: 3.4em; }
.es input[type="number"], .es input[type="date"], .es select { min-height: 36px; padding: .2rem .5rem; border: 1px solid var(--ac-border-strong);
  border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-family: var(--ac-font-mono); font-size: .88rem; }
.es input[type="number"] { width: 8.5em; }
.es input[type="range"] { flex: 1 1 11rem; min-width: 0; min-height: 36px; accent-color: var(--ac-accent); }
.es input[aria-invalid="true"] { border-color: var(--ac-danger); box-shadow: inset 0 0 0 1px var(--ac-danger); }
.es-sql { padding: .45rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-term-bg); color: var(--ac-term-fg);
  font-family: var(--ac-font-mono); font-size: .85rem; overflow-wrap: anywhere; }
.es-sql b { color: var(--ac-term-prompt); font-weight: 600; }
.es-msg { font-size: .85rem; line-height: 1.6; color: var(--ac-danger); }
.es-msg:empty { display: none; }
.es-msg.is-info { color: var(--ac-fg-muted); }
.es-chips { display: flex; flex-wrap: wrap; gap: .35rem; }
.es-chip { border-radius: var(--ac-radius-sm); font-family: var(--ac-font-mono); font-size: .8rem; padding: .2rem .55rem; text-align: left; }
.es-chip[aria-pressed="true"] { background: var(--ac-accent-soft); border-color: var(--ac-accent); box-shadow: inset 0 0 0 1px var(--ac-accent); }
.es-chip i, .es-badge { font-style: normal; font-family: var(--ac-font-sans); font-size: .72rem; padding: 0 .3rem; margin-left: .35rem; border-radius: 3px; white-space: nowrap; }
.is-ok.es-badge, .es-chip i.is-ok { color: var(--ac-ok); background: var(--ac-ok-soft); }
.is-warn.es-badge, .es-chip i.is-warn { color: var(--ac-warn); background: var(--ac-warn-soft); }
.is-bad.es-badge, .es-chip i.is-bad { color: var(--ac-danger); background: var(--ac-danger-soft); }
.es-main { display: grid; grid-template-columns: minmax(0, 1fr); gap: .85rem; align-items: start; }
.es.is-wide .es-main { grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); }
.es-card { min-width: 0; padding: .7rem .8rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.es-meta { display: flex; flex-wrap: wrap; gap: .25rem .9rem; font-size: .8rem; color: var(--ac-fg-muted); }
.es-meta code { font-family: var(--ac-font-mono); font-size: .8rem; color: var(--ac-fg); }
.es-comp { display: flex; gap: 2px; height: 20px; margin-top: .5rem; }
.es-comp span { display: block; height: 100%; border-radius: 3px; min-width: 3px; }
.es-comp .c-mcv { background: var(--ac-cat-3); }
.es-comp .c-hist { background: color-mix(in srgb, var(--ac-cat-1) 55%, var(--ac-surface)); }
.es-comp .c-null { background: var(--ac-fg-subtle); }
.es-legend { display: flex; flex-wrap: wrap; gap: .2rem .9rem; margin-top: .35rem; font-size: .8rem; color: var(--ac-fg-muted); }
.es-legend b { display: inline-block; width: .75rem; height: .75rem; margin-right: .3rem; border-radius: 2px; vertical-align: -1px; }
.es-legend .k-mcv { background: var(--ac-cat-3); }
.es-legend .k-hist { background: color-mix(in srgb, var(--ac-cat-1) 55%, var(--ac-surface)); }
.es-legend .k-on { background: var(--ac-mark); outline: 1px solid var(--ac-fg); outline-offset: -1px; }
.es-sub { margin-top: .75rem; }
.es-mcv { display: grid; grid-template-columns: max-content minmax(2.5rem, 1fr) max-content; gap: .2rem .6rem; align-items: center; padding: 0; }
.es-mcv li { display: contents; list-style: none; }
.es-mcv span { font-family: var(--ac-font-mono); font-size: .8rem; color: var(--ac-fg-muted); }
.es-mcv .v { color: var(--ac-fg); }
.es-mcv .f { text-align: right; }
.es-mcv .bar { display: block; height: .65rem; border-radius: 0 3px 3px 0; background: color-mix(in srgb, var(--ac-cat-3) 40%, var(--ac-surface)); }
.es-mcv li.is-on span { color: var(--ac-fg); font-weight: 700; }
.es-mcv li.is-on .bar { background: var(--ac-mark); box-shadow: 0 0 0 1px var(--ac-fg); }
.es-mcvc { display: flex; flex-wrap: wrap; gap: .25rem; padding: 0; }
.es-mcvc li { list-style: none; padding: .05rem .4rem; border-radius: 3px; border: 1px solid var(--ac-border); background: var(--ac-bg);
  font-family: var(--ac-font-mono); font-size: .76rem; color: var(--ac-fg); }
.es-mcvc li small { font-size: .72rem; color: var(--ac-fg-muted); margin-left: .3rem; }
.es-mcvc li.is-on { background: var(--ac-mark-soft); border-color: var(--ac-fg); font-weight: 700; }
.es-none { font-size: .84rem; color: var(--ac-fg-muted); }
.es-hist { position: relative; padding-top: 1.35rem; }
.es-band { display: block; width: 100%; height: 46px; }
.es-band .cell { fill: color-mix(in srgb, var(--ac-cat-1) 28%, var(--ac-surface)); }
.es-band .cell.alt { fill: color-mix(in srgb, var(--ac-cat-1) 45%, var(--ac-surface)); }
.es-band .on { fill: var(--ac-mark); }
.es-band .pcell { fill: none; stroke: var(--ac-fg); stroke-width: 2; }
.es-band .out { fill: none; stroke: var(--ac-border-strong); stroke-width: 1; stroke-dasharray: 4 3; }
.es-band .mark { stroke: var(--ac-fg); stroke-width: 2; }
.es-mlab { position: absolute; top: 0; transform: translateX(-50%); padding: 0 .25rem; border-radius: 3px; white-space: nowrap;
  background: var(--ac-fg); color: var(--ac-bg); font-family: var(--ac-font-mono); font-size: .76rem; line-height: 1.2rem; }
.es-mlab.is-l { transform: none; }
.es-mlab.is-r { transform: translateX(-100%); }
.es-axis { position: relative; height: 1.3rem; margin-top: .15rem; border-top: 1px solid var(--ac-border-strong); }
.es-axis span { position: absolute; top: .15rem; font-family: var(--ac-font-mono); font-size: .75rem; color: var(--ac-fg-muted); white-space: nowrap; }
.es-cap { font-size: .78rem; line-height: 1.55; color: var(--ac-fg-muted); margin-top: .25rem; }
.es-zoom { margin-top: .6rem; padding: .5rem .6rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); font-size: .82rem; color: var(--ac-fg-muted); }
.es-zoom .zb { position: relative; height: 18px; margin: .3rem 0 .15rem; border: 2px solid var(--ac-fg); border-radius: 2px; background: var(--ac-bg); overflow: hidden; }
.es-zoom .zf { position: absolute; top: 0; bottom: 0; background: var(--ac-mark); }
.es-zoom .zl { display: flex; justify-content: space-between; gap: .5rem; font-family: var(--ac-font-mono); font-size: .76rem; }
.es-steps { counter-reset: es; display: grid; gap: .55rem; padding: 0; }
.es-steps > li { counter-increment: es; list-style: none; position: relative; padding-left: 1.8rem; line-height: 1.6; }
.es-steps > li::before { content: counter(es); position: absolute; left: 0; top: .12rem; width: 1.3rem; height: 1.3rem; border-radius: 50%;
  background: var(--ac-accent-soft); color: var(--ac-accent); font-size: .74rem; font-weight: 700; text-align: center; line-height: 1.3rem; }
.es-steps .t { display: block; font-size: .85rem; color: var(--ac-fg-muted); }
.es-steps .t code { font-family: var(--ac-font-mono); font-size: .82rem; color: var(--ac-fg); }
.es-steps .f { display: block; font-family: var(--ac-font-mono); font-size: .86rem; color: var(--ac-fg); overflow-wrap: anywhere; }
.es-steps .f b { color: var(--ac-accent); }
.es-steps ul { padding-left: 1rem; margin-top: .2rem; display: grid; gap: .15rem; }
.es-steps ul li { font-family: var(--ac-font-mono); font-size: .8rem; color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.es-result { display: flex; flex-wrap: wrap; align-items: baseline; gap: .3rem .9rem; padding: .6rem .8rem; border-radius: var(--ac-radius-sm);
  background: var(--ac-accent-soft); border-left: 3px solid var(--ac-accent); }
.es-result .big { font-family: var(--ac-font-mono); font-size: 1.35rem; font-weight: 700; color: var(--ac-fg); }
.es-result .sub { font-size: .84rem; color: var(--ac-fg-muted); }
.es-cmp { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .4rem; }
.es-cmp div { padding: .45rem .55rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); min-width: 0; }
.es-cmp dt { font-size: .76rem; color: var(--ac-fg-muted); }
.es-cmp dd { font-family: var(--ac-font-mono); font-size: 1rem; font-weight: 700; color: var(--ac-fg); overflow-wrap: anywhere; }
.es-cmp .is-ok dd { color: var(--ac-ok); }
.es-cmp .is-warn dd { color: var(--ac-warn); }
.es-cmp .is-bad dd { color: var(--ac-danger); }
.es-cmp .s { display: block; font-size: .74rem; font-weight: 400; color: var(--ac-fg-muted); font-family: var(--ac-font-sans); }
.es-why { margin-top: .45rem; font-size: .86rem; line-height: 1.65; color: var(--ac-fg-muted); }
.es-why code { font-family: var(--ac-font-mono); font-size: .82rem; }
.es details { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.es summary { min-height: 36px; display: flex; align-items: center; padding: .3rem .7rem; cursor: pointer; font-size: .86rem; color: var(--ac-fg); }
.es-tablewrap { overflow-x: auto; padding: 0 .5rem .5rem; }
.es table { width: 100%; border-collapse: collapse; font-size: .82rem; }
.es th, .es td { padding: .25rem .45rem; border-bottom: 1px solid var(--ac-border); text-align: right; white-space: nowrap; font-family: var(--ac-font-mono); }
.es th { font-family: var(--ac-font-sans); font-weight: 600; color: var(--ac-fg-muted); font-size: .76rem; }
.es th:first-child, .es td:first-child { text-align: left; }
.es td.is-ok { color: var(--ac-ok); } .es td.is-warn { color: var(--ac-warn); } .es td.is-bad { color: var(--ac-danger); }
.es-tbtn { min-height: 32px; border-radius: var(--ac-radius-sm); padding: .1rem .45rem; font-family: var(--ac-font-mono); font-size: .8rem; text-align: left; white-space: normal; }
.es-foot { font-size: .8rem; color: var(--ac-fg-muted); line-height: 1.6; }
.es-foot code { font-family: var(--ac-font-mono); font-size: .78rem; }
.es.is-narrow { padding: .75rem .7rem .85rem; }
.es.is-narrow .es-cmp { grid-template-columns: repeat(2, minmax(0, 1fr)); }
`;

const OPS = ['=', '<', '>', 'BETWEEN'];

export async function mount(el, ctx) {
  const { h, inlineMd } = ctx.lib;
  const [statsRun, verifyRun] = await Promise.all([ctx.runs('stats'), ctx.runs('verify')]);
  const stats = parseStatsRun(statsRun);
  const verified = parseVerifyRun(verifyRun);
  const style = h('style', {}, CSS);
  const root = h('div', { class: 'es' });
  el.append(style, root);
  const cleanup = () => { root.remove(); style.remove(); };

  if (!Number.isFinite(stats.reltuples) || !Object.keys(stats.cols).length) {
    root.append(h('p', { class: 'es-msg' }, '讀不到實跑紀錄裡的統計資訊（runs/stats.json）。'));
    return cleanup;
  }
  const tz = stats.tzOff;
  const colNames = Object.keys(COLUMNS).filter((c) => stats.cols[c]);
  const DAY = 86400e6;

  // 每個欄位的滑桿範圍：比直方圖兩端各多一點，才能試「超出直方圖」的情況
  const range = {};
  for (const name of colNames) {
    const c = stats.cols[name];
    if (c.type === 'int') {
      const all = [...c.hist.map((x) => x.v), ...c.mcv.map((x) => x.v)];
      const lo = Math.min(...all);
      const hi = Math.max(...all);
      const step = hi - lo > 2000 && hi - lo <= 20000 ? 10 : 1;
      const pad = Math.max(step, Math.round((hi - lo) * 0.02 / step) * step);
      range[name] = { min: Math.max(0, Math.floor((lo - pad) / step) * step), max: Math.ceil((hi + pad) / step) * step, step };
    } else if (c.type === 'ts') {
      range[name] = { min: Math.floor(c.hist[0].v / DAY) * DAY - 15 * DAY, max: Math.ceil(c.hist[c.hist.length - 1].v / DAY) * DAY + 15 * DAY, step: DAY };
    }
  }
  const dayStr = (us) => fmtTs(us, tz);
  const disp = (c, v) => (c.type === 'ts' ? dayStr(v) : String(v));
  const sqlLit = (c, raw) => (c.type === 'int' ? raw : `'${raw}'`);
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

  // ---- 狀態 ----
  const DEFAULTS = {
    status: { op: '=', a: 'cancelled', b: '' },
    customer_id: { op: '=', a: '4242', b: '' },
    amount: { op: '<', a: '1000', b: '' },
    created_at: { op: 'BETWEEN', a: '2025-06-01', b: '2025-06-30' },
  };
  const st = { col: 'customer_id', per: JSON.parse(JSON.stringify(DEFAULTS)) };
  const saved = ctx.state.get('v1', null);
  if (saved && typeof saved === 'object' && colNames.includes(saved.col)) {
    st.col = saved.col;
    for (const k of colNames) {
      const p = saved.per && saved.per[k];
      if (p && OPS.includes(p.op) && typeof p.a === 'string' && typeof p.b === 'string') st.per[k] = p;
    }
  }

  // ---- 版面 ----
  const on = (node, ev, fn) => node.addEventListener(ev, fn, { signal: ctx.signal });
  const colSeg = h('div', { class: 'es-seg', role: 'group', 'aria-label': '欄位' });
  const colBtns = colNames.map((name) => {
    const b = h('button', { type: 'button', 'aria-pressed': 'false', title: COLUMNS[name].desc }, name);
    on(b, 'click', () => { st.col = name; syncInputs(); update(); });
    colSeg.append(b);
    return b;
  });
  const opSeg = h('div', { class: 'es-seg', role: 'group', 'aria-label': '運算子' });
  const opBtns = OPS.map((op) => {
    const b = h('button', { type: 'button', 'aria-pressed': 'false' }, op);
    on(b, 'click', () => {
      const p = st.per[st.col];
      if (p.op === op) return;
      if (op === 'BETWEEN' && !p.b) p.b = defaultUpper(st.col, p.a);
      p.op = op;
      syncInputs();
      update();
    });
    opSeg.append(b);
    return b;
  });
  const vals = h('div', { class: 'es-vals' });
  const msg = h('p', { class: 'es-msg', role: 'status' });
  const sql = h('p', { class: 'es-sql' });
  const chipHead = h('p', { class: 'es-h' });
  const chips = h('div', { class: 'es-chips', role: 'group', 'aria-label': '這個欄位實跑過的條件' });
  const chipBox = h('div', {}, chipHead, chips);
  const statsCard = h('div', { class: 'es-card' });
  const calcCard = h('div', { class: 'es-card' });
  const result = h('div', { class: 'es-result', 'aria-live': 'polite' });
  const cmpBox = h('div', {});
  const summary = h('details', {});

  root.append(
    h('div', {},
      h('p', { class: 'es-h' }, '1　選條件'),
      h('div', { class: 'es-vals' },
        h('div', { class: 'es-row' }, h('span', { class: 'es-lab' }, '欄位'), colSeg),
        h('div', { class: 'es-row' }, h('span', { class: 'es-lab' }, '運算子'), opSeg),
        vals)),
    sql,
    msg,
    chipBox,
    h('div', { class: 'es-main' },
      h('div', {}, h('p', { class: 'es-h' }, '2　規劃器手上的統計（pg_stats）'), statsCard),
      h('div', {}, h('p', { class: 'es-h' }, '3　照公式算'), calcCard)),
    result,
    cmpBox,
    summary,
    h('p', { class: 'es-foot', html: inlineMd(`資料來源：實跑紀錄 \`runs/stats.json\`（\`reltuples\` = ${fmtInt(stats.reltuples)}）與 \`runs/verify.json\`。算法照 PostgreSQL 18 的 \`selfuncs.c\`。這張表在這四個欄位上沒有索引；有索引時，範圍條件碰到直方圖兩端會改用索引查實際的最小／最大值，估計會略有不同。`) }),
  );

  const stopResize = ctx.onResize(({ width }) => {
    root.classList.toggle('is-narrow', width < 560);
    root.classList.toggle('is-wide', width >= 920);
  });

  function defaultUpper(name, a) {
    const c = stats.cols[name];
    if (c.type === 'int') { const v = toValue('int', a); return v == null ? '' : String(v + (name === 'amount' ? 100 : 1000)); }
    if (c.type === 'ts') { const t = parseTs(a, tz); return t ? dayStr(t.us + 29 * DAY) : ''; }
    return '';
  }

  // ---- 值的輸入 ----
  let inputs = [];
  function syncInputs() {
    const name = st.col;
    const c = stats.cols[name];
    const p = st.per[name];
    if (c.type === 'text') p.op = '=';
    colBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(colNames[k] === name)));
    opBtns.forEach((b, k) => {
      b.setAttribute('aria-pressed', String(OPS[k] === p.op));
      b.disabled = c.type === 'text' && OPS[k] !== '=';
      b.title = b.disabled ? 'status 是文字欄位，這裡只示範等於' : '';
    });
    inputs = [];
    vals.replaceChildren();
    if (c.type === 'text') {
      const id = `es-${Math.random().toString(36).slice(2, 8)}`;
      const sel = h('select', { id });
      for (const x of c.mcv) sel.append(h('option', { value: x.raw }, x.raw));
      sel.append(h('option', { value: 'refunded' }, 'refunded（統計裡沒有的值）'));
      sel.value = p.a;
      if (sel.value !== p.a) { sel.value = c.mcv[0].raw; p.a = sel.value; }
      on(sel, 'change', () => { p.a = sel.value; update(); });
      vals.append(h('div', { class: 'es-vline' }, h('label', { for: id }, '值'), sel));
    } else {
      const keys = p.op === 'BETWEEN' ? [['a', '下限'], ['b', '上限']] : [['a', '值']];
      for (const [key, lab] of keys) {
        const id = `es-${Math.random().toString(36).slice(2, 8)}`;
        const line = h('div', { class: 'es-vline' }, h('label', { for: id }, lab));
        const r = range[name];
        const box = c.type === 'int'
          ? h('input', { id, type: 'number', step: '1', inputmode: 'numeric', value: p[key] })
          : h('input', { id, type: 'date', value: p[key], min: dayStr(r.min), max: dayStr(r.max) });
        line.append(box);
        let slider = null;
        if (p.op !== '=' || name === 'amount') {
          slider = h('input', { type: 'range', min: r.min, max: r.max, step: r.step, 'aria-label': `${lab}的滑桿` });
          line.append(slider);
        }
        const setSlider = () => {
          if (!slider) return;
          const v = toValue(c.type, p[key], tz);
          if (v != null) slider.value = String(c.type === 'ts' ? Math.floor(v / DAY) * DAY : v);
        };
        setSlider();
        on(box, 'input', () => { p[key] = box.value.trim(); setSlider(); update(); });
        if (slider) {
          on(slider, 'input', () => {
            const v = Number(slider.value);
            p[key] = c.type === 'ts' ? dayStr(v) : String(v);
            box.value = p[key];
            box.removeAttribute('aria-invalid');
            update();
          });
        }
        inputs.push({ el: box, key });
        vals.append(line);
      }
    }
    if (name === 'customer_id' && p.op === '=') {
      const quick = h('div', { class: 'es-vline' }, h('span', { class: 'es-lab' }, '試試'));
      for (const v of ['3', '4242', '17198', '17658', '60000']) {
        const b = h('button', { type: 'button', class: 'es-chip' }, v);
        on(b, 'click', () => { p.a = v; syncInputs(); update(); });
        quick.append(b);
      }
      vals.append(quick);
    }
    // 這個欄位實跑過的條件
    const mine = verified.map((vf, k) => ({ vf, k })).filter((x) => x.vf.cond.col === name);
    chipHead.textContent = `${name} 實跑過的條件（點一下，和 EXPLAIN 與實際筆數對照；全部 ${verified.length} 個在最下面的總表）`;
    chips.replaceChildren(...mine.map(({ k }) => chipBtns[k]));
    chipBox.hidden = !mine.length;
  }

  // 實測條件的按鈕（建一次，依欄位顯示）
  const chipBtns = verified.map((vf, k) => {
    const er = errRatio(vf.explainRows, vf.actual);
    const tag = er.tone === 'ok' ? '準' : er.factor === Infinity ? '實際 0' : `差 ${er.factor < 10 ? er.factor.toFixed(1) : Math.round(er.factor)} 倍`;
    const b = h('button', { type: 'button', class: 'es-chip', 'aria-pressed': 'false' }, vf.where, h('i', { class: `is-${er.tone}` }, tag));
    on(b, 'click', () => loadVerified(k));
    return b;
  });

  function loadVerified(k) {
    const { col, op, a, b } = verified[k].cond;
    if (!stats.cols[col]) return;
    st.col = col;
    st.per[col] = { op, a, b: b || '' };
    syncInputs();
    update();
  }

  // ---- 計算與顯示 ----
  function validate() {
    const name = st.col;
    const c = stats.cols[name];
    const p = st.per[name];
    inputs.forEach((x) => x.el.removeAttribute('aria-invalid'));
    const bad = (key, text) => {
      const x = inputs.find((i) => i.key === key);
      if (x) x.el.setAttribute('aria-invalid', 'true');
      return { error: text };
    };
    if (c.type === 'text') return { a: p.a };
    const out = {};
    for (const key of p.op === 'BETWEEN' ? ['a', 'b'] : ['a']) {
      const raw = p[key];
      if (!raw) return bad(key, c.type === 'ts' ? '請選一個日期。' : '請輸入一個整數。');
      const v = toValue(c.type, raw, tz);
      if (v == null) return bad(key, c.type === 'ts' ? '日期格式是 YYYY-MM-DD，例如 2025-06-01。' : `「${raw}」不是整數：${name} 是 int，請輸入像 4242 這樣的整數。`);
      if (c.type === 'int' && Math.abs(v) > 2147483647) return bad(key, 'int 的範圍是 ±2147483647。');
      out[key] = v;
    }
    if (p.op === 'BETWEEN' && out.a > out.b) return bad('b', '上限比下限小，BETWEEN 會是空的（PostgreSQL 照樣會算出一個預設的估計）。請把上限調大。');
    return out;
  }

  function condText(name, p) {
    const c = stats.cols[name];
    if (p.op === 'BETWEEN') return `${name} BETWEEN ${sqlLit(c, p.a)} AND ${sqlLit(c, p.b)}`;
    return `${name} ${p.op} ${sqlLit(c, p.a)}`;
  }

  function sameCond(vf, name, p) {
    const c = stats.cols[name];
    if (vf.cond.col !== name || vf.cond.op !== p.op) return false;
    const eqv = (x, y) => (c.type === 'text' ? x === y : toValue(c.type, x, tz) === toValue(c.type, y, tz));
    return eqv(vf.cond.a, p.a) && (p.op !== 'BETWEEN' || eqv(vf.cond.b, p.b));
  }

  function hint(name, p, v) {
    if (name === 'customer_id' && p.op === '=' && (v.a < 1 || v.a > 50000)) return '這個編號沒有顧客，實際是 0 筆；規劃器不知道，照樣分到平均值。';
    if (name === 'status' && p.a === 'refunded') return 'refunded 不在統計裡：五種值的頻率加起來已經是 100%，規劃器認為幾乎不可能，但估計列數最少是 1。';
    if (name === 'created_at' && p.op !== '=') return '日期代表當天 00:00（UTC）：<= 2025-06-30 不含 6 月 30 日當天稍晚的訂單。';
    if (name === 'created_at' && p.op === '=') return '時間欄位幾乎每筆都不同，等於某個時間點的估計是 1 筆。';
    return '';
  }

  function update() {
    const name = st.col;
    const c = stats.cols[name];
    const p = st.per[name];
    ctx.state.set('v1', { col: st.col, per: st.per });
    const v = validate();
    sql.replaceChildren(h('b', {}, 'SELECT'), ' * FROM orders ', h('b', {}, 'WHERE'), ` ${condText(name, p)}`);
    const vIdx = verified.findIndex((vf) => sameCond(vf, name, p));
    chipBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(k === vIdx)));
    if (v.error) {
      msg.className = 'es-msg';
      msg.textContent = v.error;
      renderStats(c, null);
      calcCard.replaceChildren(h('p', { class: 'es-none' }, '條件修正之後才會計算。'));
      result.replaceChildren(h('span', { class: 'sub' }, '等待有效的條件'));
      cmpBox.replaceChildren();
      return;
    }
    const r = estimate(stats, c, p.op, v.a, v.b);
    msg.className = 'es-msg is-info';
    msg.textContent = hint(name, p, v);
    renderStats(c, r);
    renderCalc(c, r);
    result.replaceChildren(
      h('span', { class: 'sub' }, '規劃器的估計'),
      h('span', { class: 'big' }, `rows=${fmtInt(r.rows)}`),
      h('span', { class: 'sub' }, `選擇度 ${fmtNum(r.sel)}（${fmtPct(r.sel)}）× reltuples ${fmtInt(r.tuples)}`),
    );
    renderCompare(r, vIdx);
  }

  // 2　統計：摘要、組成、MCV、直方圖
  function renderStats(c, r) {
    const sumMcv = sumFreqs(c.mcv);
    const histPart = Math.max(0, 1 - sumMcv - c.nullFrac);
    const nd = numDistinct(c, stats.reltuples);
    const kids = [];
    kids.push(h('p', { class: 'es-meta' },
      h('span', {}, h('code', {}, 'n_distinct'), ` = ${c.nDistinctRaw}${c.nDistinct < 0 ? `（× reltuples ＝ ${nd} 種）` : ''}`),
      h('span', {}, h('code', {}, 'null_frac'), ` = ${c.nullRaw}`),
      h('span', {}, h('code', {}, 'correlation'), ` = ${c.corrRaw}`)));
    const comp = h('div', { class: 'es-comp', role: 'img', 'aria-label': `MCV 佔 ${fmtPct(sumMcv)}，直方圖代表其餘 ${fmtPct(histPart)}` });
    if (sumMcv > 0) comp.append(h('span', { class: 'c-mcv', style: { flex: `${sumMcv} 1 0` } }));
    if (histPart > 1e-6 && c.hist.length) comp.append(h('span', { class: 'c-hist', style: { flex: `${histPart} 1 0` } }));
    if (c.nullFrac > 0) comp.append(h('span', { class: 'c-null', style: { flex: `${c.nullFrac} 1 0` } }));
    kids.push(comp, h('p', { class: 'es-legend' },
      c.mcv.length ? h('span', {}, h('b', { class: 'k-mcv' }), `MCV：${c.mcv.length} 個值，合計 ${fmtPct(sumMcv)}`) : null,
      c.hist.length ? h('span', {}, h('b', { class: 'k-hist' }), `直方圖：${c.hist.length - 1} 桶，代表其餘 ${fmtPct(histPart)}`) : null,
      h('span', {}, h('b', { class: 'k-on' }), '這個條件算進去的部分')));

    // MCV
    const onSet = new Set();
    if (r && r.kind === 'eq' && r.hit) onSet.add(r.idx);
    if (r && r.kind === 'ineq') r.hits.forEach((k) => onSet.add(k));
    if (r && r.kind === 'between') r.lo.hits.filter((k) => r.hi.hits.includes(k)).forEach((k) => onSet.add(k));
    const mcvBox = h('div', { class: 'es-sub' });
    if (c.mcv.length) {
      mcvBox.append(h('p', { class: 'es-h' }, `MCV：最常見的值與頻率（${onSet.size ? `${onSet.size} 個符合` : '都不符合'}）`));
      if (c.mcv.length <= 8) {
        const maxF = Math.max(...c.mcv.map((x) => x.f));
        mcvBox.append(h('ul', { class: 'es-mcv', 'aria-label': 'most_common_vals 與 most_common_freqs' },
          ...c.mcv.map((x, k) => h('li', { class: onSet.has(k) ? 'is-on' : '' },
            h('span', { class: 'v' }, disp(c, x.v)),
            h('span', {}, h('span', { class: 'bar', style: { width: `${Math.max(2, (x.f / maxF) * 100)}%` } })),
            h('span', { class: 'f' }, x.fRaw)))));
      } else {
        mcvBox.append(h('ul', { class: 'es-mcvc', 'aria-label': 'most_common_vals 與 most_common_freqs' },
          ...c.mcv.map((x, k) => h('li', { class: onSet.has(k) ? 'is-on' : '' }, disp(c, x.v), h('small', {}, x.fRaw)))));
      }
    } else {
      mcvBox.append(h('p', { class: 'es-none' }, '沒有 MCV：抽樣裡幾乎每個值都只出現一次，沒有特別常見的值。'));
    }
    kids.push(mcvBox);

    // 直方圖
    const histBox = h('div', { class: 'es-sub' });
    if (c.hist.length > 1) {
      histBox.append(h('p', { class: 'es-h' }, `直方圖：${c.hist.length - 1} 個桶，每個桶裝一樣多的列（約 ${fmtPct(histPart / (c.hist.length - 1))}），值域寬窄不一`));
      histBox.append(histView(c, r));
      const z = zoomBox(c, r);
      if (z) histBox.append(z);
    } else {
      histBox.append(h('p', { class: 'es-none' }, `沒有直方圖：${c.mcv.length} 種值全部在 MCV 裡，用不到。`));
    }
    kids.push(histBox);
    statsCard.replaceChildren(...kids);
  }

  function histView(c, r) {
    const NS = 'http://www.w3.org/2000/svg';
    const s = (tag, attrs = {}) => {
      const e = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
      return e;
    };
    const n = c.hist.length;
    const H0 = c.hist[0].v;
    const H1 = c.hist[n - 1].v;
    const marks = [];
    if (r && r.kind === 'eq' && !r.hit) marks.push(r.v);
    if (r && r.kind === 'ineq') marks.push(r.v);
    if (r && r.kind === 'between') marks.push(r.a, r.b);
    const lo = Math.min(H0, ...marks);
    const hi = Math.max(H1, ...marks);
    const span = hi - lo || 1;
    const X = (v) => ((v - lo) / span) * 1000;
    let cov = null;
    if (r && r.kind === 'ineq') cov = r.op === '<' || r.op === '<=' ? [-Infinity, r.v] : [r.v, Infinity];
    if (r && r.kind === 'between') cov = [r.a, r.b];
    const svg = s('svg', { class: 'es-band', viewBox: '0 0 1000 40', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    if (lo < H0) svg.append(s('rect', { class: 'out', x: 0, y: 1, width: X(H0), height: 38, 'vector-effect': 'non-scaling-stroke' }));
    if (hi > H1) svg.append(s('rect', { class: 'out', x: X(H1), y: 1, width: 1000 - X(H1), height: 38, 'vector-effect': 'non-scaling-stroke' }));
    let covered = 0;
    for (let i = 1; i < n; i += 1) {
      const a = c.hist[i - 1].v;
      const b = c.hist[i].v;
      const w = Math.max(0.6, X(b) - X(a));
      const full = cov && a >= cov[0] && b <= cov[1];
      if (full) covered += 1;
      svg.append(s('rect', { class: full ? 'on' : `cell${i % 2 ? '' : ' alt'}`, x: X(a), y: 0, width: w, height: 40 }));
      if (cov && !full && b > cov[0] && a < cov[1]) {
        const pa = Math.max(a, cov[0]);
        const pb = Math.min(b, cov[1]);
        if (pb > pa) svg.append(s('rect', { class: 'on', x: X(pa), y: 0, width: Math.max(0.6, X(pb) - X(pa)), height: 40 }));
        svg.append(s('rect', { class: 'pcell', x: X(a), y: 1, width: w, height: 38, 'vector-effect': 'non-scaling-stroke' }));
      }
    }
    for (const m of marks) svg.append(s('line', { class: 'mark', x1: X(m), x2: X(m), y1: 0, y2: 40, 'vector-effect': 'non-scaling-stroke' }));
    const box = h('div', { class: 'es-hist' });
    box.append(svg);
    // 條件值的標籤（在色帶上方）與座標軸（下方），用 HTML 才不會跟著縮小
    const mlab = (pct, text) => box.append(h('span', { class: `es-mlab${pct < 15 ? ' is-l' : pct > 85 ? ' is-r' : ''}`, style: { left: `${pct}%` } }, text));
    if (marks.length === 2 && Math.abs(X(marks[1]) - X(marks[0])) < 300) mlab((X(marks[0]) + X(marks[1])) / 20, `${disp(c, marks[0])} ～ ${disp(c, marks[1])}`);
    else marks.forEach((m) => mlab(X(m) / 10, disp(c, m)));
    const mid = c.hist[Math.round((n - 1) / 2)].v;
    box.append(h('div', { class: 'es-axis' },
      h('span', { style: { left: `${X(H0) / 10}%` } }, disp(c, H0)),
      h('span', { style: { left: `${X(mid) / 10}%`, transform: 'translateX(-50%)' } }, disp(c, mid)),
      h('span', { style: { left: `${X(H1) / 10}%`, transform: 'translateX(-100%)' } }, disp(c, H1))));
    let cap = `色帶從抽樣的最小值 ${disp(c, H0)} 到最大值 ${disp(c, H1)}，中間的刻度是第 ${Math.round((n - 1) / 2) + 1} 個邊界。`;
    if (cov) cap += `標亮的完整桶 ${covered} 個${r.kind === 'between' ? '，兩端的桶各算一部分' : '，加上框起來那個桶的一部分'}。`;
    if (r && r.kind === 'eq' && !r.hit) cap += '等值條件不看直方圖：只用 n_distinct 把 MCV 以外的比例平均分。';
    if (lo < H0 || hi > H1) cap += '虛線框是直方圖範圍以外。';
    box.append(h('p', { class: 'es-cap' }, cap));
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', `直方圖 ${n - 1} 個桶，從 ${disp(c, H0)} 到 ${disp(c, H1)}${cov ? `；條件涵蓋 ${covered} 個完整的桶` : ''}`);
    return box;
  }

  function zoomBox(c, r) {
    const hs = r && r.kind === 'ineq' ? [r.hist] : r && r.kind === 'between' ? [r.lo.hist, r.hi.hist] : [];
    const inside = hs.filter((x) => x.pos === 'inside');
    if (!inside.length) return null;
    const box = h('div', { class: 'es-zoom' });
    for (const hh of inside) {
      const left = hh.isgt ? hh.binfrac : 0;
      const width = hh.isgt ? 1 - hh.binfrac : hh.binfrac;
      box.append(
        h('div', {}, `放大框起來的第 ${hh.i} 個桶：值在桶內 ${fmtNum(hh.binfrac, 3)} 的位置，算${hh.isgt ? '右邊' : '左邊'}的 ${fmtNum(width, 3)} 個桶`),
        h('div', { class: 'zb', role: 'img', 'aria-label': `第 ${hh.i} 個桶 ${disp(c, hh.low)} 到 ${disp(c, hh.high)}，算進去 ${Math.round(width * 100)}%` },
          h('span', { class: 'zf', style: { left: `${left * 100}%`, width: `${width * 100}%` } })),
        h('div', { class: 'zl' }, h('span', {}, disp(c, hh.low)), h('span', {}, disp(c, hh.high))),
      );
    }
    return box;
  }

  // 3　公式
  const li = (t, f, extra) => h('li', {}, h('span', { class: 't', html: inlineMd(t) }), f != null ? h('span', { class: 'f', html: f }) : null, extra || null);
  const B = (s) => `<b>${s}</b>`;
  const N = (x) => B(fmtNum(x));

  function histLines(c, hh, v) {
    const lines = [];
    if (hh.pos === 'below') lines.push(`${esc(disp(c, v))} 比直方圖的最小邊界 ${esc(disp(c, c.hist[0].v))} 還小 → 「≤」的比例 0`);
    else if (hh.pos === 'above') lines.push(`${esc(disp(c, v))} 比直方圖的最大邊界 ${esc(disp(c, c.hist[hh.n - 1].v))} 還大 → 「≤」的比例 1`);
    else {
      lines.push(`落在第 ${hh.i} 個桶 [${esc(disp(c, hh.low))}, ${esc(disp(c, hh.high))}]`);
      if (c.type === 'ts') lines.push(`桶內位置（時間換成微秒算）＝ ${fmtNum(hh.binfrac)}`);
      else lines.push(`桶內位置 ＝ (${v} − ${hh.low}) ÷ (${hh.high} − ${hh.low}) ＝ ${fmtNum(hh.binfrac)}`);
      lines.push(`「≤」的比例 ＝ (${hh.i - 1} + ${fmtNum(hh.binfrac)}) ÷ ${hh.n - 1} ＝ ${fmtNum(hh.base)}`);
      if (hh.firstAdj) lines.push(`第 1 個桶補上「等於最小值」的份量：+ ${fmtNum(hh.firstAdj)}`);
      if (hh.eqAdj) lines.push(`不含等於，扣掉一個值的份量 1 ÷ ${hh.otherDistinct}：− ${fmtNum(hh.eqAdj)} → ${fmtNum(hh.histfrac)}`);
    }
    if (hh.isgt) lines.push(`要的是「${esc(hh.op)}」：1 − ${fmtNum(hh.histfrac)} ＝ ${fmtNum(hh.unclamped)}`);
    if (hh.clamped === 'low') lines.push(`比 ${fmtNum(hh.cutoff)}（1% 個桶）還小：直方圖的兩端可能過時，不相信 0，改用 ${fmtNum(hh.cutoff)}`);
    if (hh.clamped === 'high') lines.push(`比 1 − ${fmtNum(hh.cutoff)} 還大：不相信 1，改用 ${fmtNum(hh.hsel)}`);
    return lines;
  }

  function mcvLine(c, rr) {
    if (!c.mcv.length) return '沒有 MCV → 0';
    if (!rr.hits.length) return `一個也沒有 → ${B('0')}`;
    const vals = rr.hits.map((k) => `${esc(disp(c, c.mcv[k].v))}（${c.mcv[k].fRaw}）`);
    return `${vals.slice(0, 5).join('、')}${vals.length > 5 ? ` 等 ${vals.length} 個` : ''} → ${N(rr.mcvSel)}`;
  }

  function combineLine(c, rr) {
    const hs = rr.hist.hsel >= 0 ? rr.hist.hsel : 0.5;
    return `${fmtNum(hs)} × (1 − ${fmtNum(rr.sumMcv)} − ${c.nullRaw}) + ${fmtNum(rr.mcvSel)} ＝ ${N(rr.sel)}`;
  }

  function renderCalc(c, r) {
    const items = [];
    const col = st.col;
    if (r.kind === 'eq') {
      const shown = disp(c, r.v);
      if (r.hit) {
        items.push(li(`在 MCV 清單裡找 \`${shown}\``, `找到了：第 ${r.idx + 1} 個，頻率 ${B(c.mcv[r.idx].fRaw)}`));
        items.push(li('常見值的選擇度 ＝ 它的頻率（ANALYZE 在樣本裡數出來的比例）', B(c.mcv[r.idx].fRaw)));
      } else {
        items.push(li(`在 MCV 清單裡找 \`${shown}\``, c.mcv.length ? `不在清單裡（MCV 有 ${c.mcv.length} 個值）` : '這個欄位沒有 MCV'));
        items.push(li('MCV 以外的比例 ＝ 1 − ΣMCV 頻率 − null_frac', `1 − ${fmtNum(r.sumMcv)} − ${c.nullRaw} ＝ ${N(r.rest)}`));
        const ndTxt = c.nDistinct < 0 ? `${c.nDistinctRaw} × −${fmtInt(stats.reltuples)}` : fmtInt(r.nd);
        items.push(li('MCV 以外還有幾種值 ＝ n_distinct − MCV 個數', `${ndTxt} − ${c.mcv.length} ＝ ${B(r.otherDistinct)}`));
        if (r.otherDistinct > 1) items.push(li('假設這些值一樣常見，平均分', `${fmtNum(r.rest)} ÷ ${r.otherDistinct} ＝ ${N(r.beforeCap)}`));
        else items.push(li('不到 2 種，不再平均分', N(r.beforeCap)));
        if (r.capped) items.push(li('上限：不能比 MCV 裡最少見的值還常見', `改用 ${N(r.least)}`));
      }
    } else if (r.kind === 'ineq') {
      if (c.mcv.length) items.push(li(`MCV 裡符合 \`${r.op} ${disp(c, r.v)}\` 的值，頻率相加`, mcvLine(c, r)));
      if (r.hist.hsel >= 0) items.push(li('直方圖裡符合的比例', N(r.hist.hsel), h('ul', {}, ...histLines(c, r.hist, r.v).map((t) => h('li', { html: t })))));
      else items.push(li('沒有直方圖：其餘的值假設一半符合', N(0.5)));
      items.push(li('選擇度 ＝ 直方圖比例 × (1 − ΣMCV − null_frac) ＋ MCV 符合的頻率', combineLine(c, r)));
    } else {
      items.push(li(`\`BETWEEN\` 會被拆成 \`${col} >= ${disp(c, r.a)} AND ${col} <= ${disp(c, r.b)}\`，兩邊各算一次`, null));
      const sub = (rr, lab) => li(lab, N(rr.sel), h('ul', {},
        ...(c.mcv.length ? [h('li', { html: `MCV 符合：${mcvLine(c, rr).replace(/<\/?b>/g, '')}` })] : []),
        ...histLines(c, rr.hist, rr.v).map((t) => h('li', { html: t })),
        h('li', { html: combineLine(c, rr).replace(/<\/?b>/g, '') })));
      items.push(sub(r.lo, `\`${col} >= ${disp(c, r.a)}\` 的選擇度`));
      items.push(sub(r.hi, `\`${col} <= ${disp(c, r.b)}\` 的選擇度`));
      items.push(li('合併：兩邊相加 − 1（兩邊都排除了 NULL，把重複扣掉的 null_frac 加回來）', `${fmtNum(r.hi.sel)} + ${fmtNum(r.lo.sel)} − 1 + ${c.nullRaw} ＝ ${N(r.raw + c.nullFrac)}`));
      if (r.fix === 'tiny') items.push(li('結果不是正數：當成計算誤差，改用極小值', N(r.sel)));
      if (r.fix === 'default') items.push(li('結果是明顯的負數：改用預設的 0.005', N(r.sel)));
    }
    items.push(li('估計列數 ＝ 選擇度 × reltuples，四捨五入，至少 1', `${fmtNum(r.sel)} × ${fmtInt(r.tuples)} ＝ ${fmtRaw(r.rawRows)} → ${B(fmtInt(r.rows))}`));
    calcCard.replaceChildren(h('ol', { class: 'es-steps' }, ...items));
  }

  function renderCompare(r, vIdx) {
    if (vIdx < 0) {
      cmpBox.replaceChildren(h('p', { class: 'es-why' }, '這個條件沒有實跑過，只有估計。挑上面「實跑過的條件」，可以和 EXPLAIN 與實際筆數對照。'));
      return;
    }
    const vf = verified[vIdx];
    const match = Math.abs(vf.explainRows - r.rows) <= 1;
    const er = errRatio(vf.explainRows, vf.actual);
    const cell = (t, val, cls, sub) => h('div', { class: cls || '' }, h('dt', {}, t), h('dd', {}, val, sub ? h('span', { class: 's' }, sub) : null));
    cmpBox.replaceChildren(
      h('dl', { class: 'es-cmp' },
        cell('EXPLAIN 的估計', `rows=${fmtInt(vf.explainRows)}`, '', '實跑紀錄'),
        cell('計算機算的', fmtInt(r.rows), match ? 'is-ok' : 'is-bad', match ? '和 EXPLAIN 一致' : '和 EXPLAIN 不同'),
        cell('實際筆數', fmtInt(vf.actual), '', 'count(*)'),
        cell('估計的誤差', er.text, `is-${er.tone}`)),
      vf.note ? h('p', { class: 'es-why', html: inlineMd(vf.note) }) : null,
    );
  }

  function renderSummary() {
    if (!verified.length) { summary.remove(); return; }
    let okCount = 0;
    const rows = verified.map((vf, k) => {
      const c = stats.cols[vf.cond.col];
      const a = toValue(c.type, vf.cond.a, tz);
      const b = vf.cond.b != null ? toValue(c.type, vf.cond.b, tz) : null;
      const r = estimate(stats, c, vf.cond.op, a, b);
      const er = errRatio(vf.explainRows, vf.actual);
      const ok = Math.abs(vf.explainRows - r.rows) <= 1;
      if (ok) okCount += 1;
      const btn = h('button', { type: 'button', class: 'es-tbtn', title: '載入這個條件' }, vf.where);
      on(btn, 'click', () => { loadVerified(k); root.scrollIntoView({ block: 'start', behavior: ctx.reducedMotion ? 'auto' : 'smooth' }); });
      return h('tr', {},
        h('td', {}, btn),
        h('td', {}, fmtInt(vf.explainRows)),
        h('td', { class: ok ? 'is-ok' : 'is-bad' }, `${fmtInt(r.rows)} ${ok ? '✓' : '✗'}`),
        h('td', {}, fmtInt(vf.actual)),
        h('td', { class: `is-${er.tone}` }, er.text));
    });
    summary.replaceChildren(
      h('summary', {}, `${verified.length} 個實測條件總表：計算機和 EXPLAIN 對上 ${okCount} 個`),
      h('div', { class: 'es-tablewrap' }, h('table', {},
        h('thead', {}, h('tr', {}, h('th', {}, 'WHERE（點一下載入）'), h('th', {}, 'EXPLAIN'), h('th', {}, '計算機'), h('th', {}, '實際'), h('th', {}, '估計的誤差'))),
        h('tbody', {}, ...rows))),
    );
  }

  renderSummary();
  syncInputs();
  update();
  return () => { stopResize(); cleanup(); };
}
