// 站內搜尋的比對核心（同構：前端與單元測試共用）。
// 中文沒有空白分詞，所以：子字串比對為主；找不到完整子字串時，用 bigram（相鄰兩字）重疊率當部分符合。
const CJK = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3040-\u30ff]/;

export function normalize(s) {
  return String(s ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** 查詢字串 → 詞（以空白分開；中文長詞保留整詞，比對時再用 bigram） */
export function tokenize(q) {
  return normalize(q).split(' ').filter(Boolean);
}

export function bigrams(s) {
  const chars = Array.from(s.replace(/\s+/g, ''));
  const out = new Set();
  for (let i = 0; i < chars.length - 1; i++) out.add(chars[i] + chars[i + 1]);
  return out;
}

const FIELDS = [
  ['t', 12], // 標題
  ['h', 7], // 小標
  ['g', 6], // 標籤
  ['s', 5], // 摘要
  ['c', 4], // 指令（實跑紀錄的 cmd、程式碼區塊與行內 code）
  ['p', 2], // 所屬課程／分類
  ['x', 2], // 內文
];

function fieldText(doc, f) {
  if (f === 'h') return (doc.h || []).map((x) => x[1]).join(' \u0001 ');
  if (f === 'g') return (doc.g || []).join(' ');
  if (f === 'c') return (doc.c || []).join(' \u0001 ');
  return doc[f] || '';
}

/** 準備索引（一次性正規化） */
export function prepare(index) {
  return index.docs.map((d) => {
    const n = {};
    for (const [f] of FIELDS) n[f] = normalize(fieldText(d, f));
    return { doc: d, n, bi: null };
  });
}

/** 一個詞在一份文件的分數；0 表示不符合 */
function termScore(entry, term) {
  let score = 0;
  let where = null;
  for (const [f, w] of FIELDS) {
    const text = entry.n[f];
    if (!text) continue;
    const i = text.indexOf(term);
    if (i >= 0) {
      score += w * (f === 't' && i === 0 ? 1.5 : 1);
      if (!where) where = f;
    }
  }
  if (score > 0) return { score, where, partial: false };
  // 中文詞找不到完整子字串：bigram 重疊
  if (CJK.test(term) && Array.from(term).length >= 3) {
    const qb = bigrams(term);
    let best = 0;
    let bestF = null;
    for (const [f, w] of FIELDS) {
      const text = entry.n[f];
      if (!text) continue;
      let hit = 0;
      for (const b of qb) if (text.includes(b)) hit++;
      const ratio = hit / qb.size;
      if (ratio >= 0.6 && ratio * w > best) { best = ratio * w; bestF = f; }
    }
    if (best > 0) return { score: best * 0.6, where: bestF, partial: true };
  }
  return { score: 0 };
}

/** 搜尋：回傳 [{doc, score, heading, snippet}]（全部詞都要符合） */
export function search(prepared, query, { limit = 30 } = {}) {
  const terms = tokenize(query);
  if (!terms.length) return [];
  const results = [];
  for (const entry of prepared) {
    let total = 0;
    let ok = true;
    for (const t of terms) {
      const r = termScore(entry, t);
      if (!r.score) { ok = false; break; }
      total += r.score;
    }
    if (!ok) continue;
    if (entry.doc.k === 'c') total *= 1.1;
    // 內文沒有、只有指令符合時，摘錄顯示那一行指令（前面加 $）
    const cmd = (entry.doc.c || []).find((c) => terms.every((t) => normalize(c).includes(t)));
    const inText = terms.some((t) => entry.n.x.includes(t));
    const snippet = cmd && !inText ? `$ ${cmd}` : makeSnippet(entry.doc.x || entry.doc.s || '', terms);
    results.push({ doc: entry.doc, score: total, heading: findHeading(entry.doc, terms), snippet });
  }
  results.sort((a, b) => b.score - a.score || a.doc.t.localeCompare(b.doc.t));
  return results.slice(0, limit);
}

function findHeading(doc, terms) {
  for (const [id, text] of doc.h || []) {
    const n = normalize(text);
    if (terms.some((t) => n.includes(t))) return { id, text };
  }
  return null;
}

/** 摘錄：第一個符合處前後各約 40 字 */
export function makeSnippet(text, terms, radius = 42) {
  const n = normalize(text);
  let pos = -1;
  for (const t of terms) {
    const i = n.indexOf(t);
    if (i >= 0 && (pos < 0 || i < pos)) pos = i;
  }
  if (pos < 0) {
    for (const t of terms) for (const b of bigrams(t)) { const i = n.indexOf(b); if (i >= 0 && (pos < 0 || i < pos)) pos = i; }
  }
  if (pos < 0) return text.slice(0, radius * 2);
  const start = Math.max(0, pos - radius);
  const end = Math.min(text.length, pos + radius * 1.6);
  return (start > 0 ? '…' : '') + text.slice(start, end).trim() + (end < text.length ? '…' : '');
}

const CJK_RUN = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3040-\u30ff]+/g;
const WORD_RUN = /[\p{L}\p{N}]+/gu;

/**
 * 要標亮的字串：查詢詞完整出現就標整個詞；沒有完整出現（bigram 部分符合）時只標
 * 「完整出現的中文片段（至少 2 字，從長到短貪婪取）」與「完整出現的英數詞（至少 3 字）」，
 * 不標英數詞的部分字串（避免 rebase 的 as 標到 fast-forward 裡）。hay 是已 normalize 的要顯示的文字。
 */
export function markTerms(terms, hay) {
  const out = new Set();
  for (const t of terms) {
    if (!t) continue;
    if (hay.includes(t)) { out.add(t); continue; }
    for (const run of t.match(CJK_RUN) || []) {
      const chars = Array.from(run);
      for (let i = 0; i < chars.length - 1;) {
        let hit = 0;
        for (let j = chars.length; j >= i + 2; j--) {
          if (hay.includes(chars.slice(i, j).join(''))) { hit = j; break; }
        }
        if (hit) { out.add(chars.slice(i, hit).join('')); i = hit; } else i++;
      }
    }
    for (const w of t.replace(CJK_RUN, ' ').match(WORD_RUN) || []) {
      if (Array.from(w).length >= 3 && hay.includes(w)) out.add(w);
    }
  }
  return [...out];
}

/** 在已跳脫的 HTML 上標記查詢詞（<mark>） */
export function highlight(html, terms) {
  let out = html;
  for (const t of [...terms].sort((a, b) => b.length - a.length)) {
    if (!t) continue;
    const esc = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    out = out.replace(new RegExp(`(${esc})(?![^<]*>)`, 'gi'), '<mark>$1</mark>');
  }
  return out;
}
