// 測驗的判分與資料檢查（同構：瀏覽器與建置期共用，不碰 DOM）
export const TYPES = ['single', 'multi', 'fill', 'order', 'match'];
export const TYPE_LABEL = { single: '單選', multi: '多選', fill: '填空', order: '排序', match: '配對' };

export function hashStr(s) {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); }
  return (x >>> 0).toString(36);
}

/** 題目文字裡的空格數（___，三個以上底線） */
export function blankCount(q) {
  return Math.max(0, String(q?.q ?? '').split(/_{3,}/).length - 1);
}

/**
 * 填空題題目切成片段：[{text, code}]，片段之間是空格（片段數＝空格數＋1）；code＝片段後面那一格是否在 `程式碼` 裡。
 * 空格落在程式碼裡時，在空格兩側補上反引號，讓兩邊各自成為完整的程式碼片段（輸入框改用等寬樣式）。
 * 空格緊貼著反引號時（`git ___`、`___`）不補，直接拿掉那個反引號，否則會多出一對空的反引號（``）顯示在畫面上。
 * 空格兩側的空白移到程式碼片段外面（`docker run ` ＋ 空格 ＋ ` nginx` → `docker run`␠＋ 空格 ＋␠`nginx`）：
 * 只剩空白的程式碼片段不輸出，片段頭尾也不帶空白，窄螢幕換行時才不會出現沒有字的灰框。
 */
export function clozeSegments(text) {
  const parts = String(text ?? '').split(/_{3,}/);
  let inCode = false;
  return parts.map((p, k) => {
    let t = p;
    let head = false; // 開頭補了反引號（片段開頭接著前一個空格、仍在程式碼裡）
    let tail = false; // 結尾補了反引號（片段結尾接著下一個空格、在程式碼裡）
    if (inCode) {
      if (t.startsWith('`')) t = t.slice(1);
      else { t = `\`${t}`; head = true; }
    }
    inCode = ((t.match(/`/g) || []).length % 2) === 1;
    if (inCode) {
      if (t.endsWith('`')) t = t.slice(0, -1);
      else { t = `${t}\``; tail = true; }
    }
    return { text: tidyClozeCode(t, head, tail), code: k < parts.length - 1 && inCode };
  });
}

/** 把補上的程式碼片段頭尾的空白移到反引號外；只剩空白的片段整個拿掉（只動補上的那一段，不碰題目本來的程式碼） */
function tidyClozeCode(t, head, tail) {
  const wrap = (s) => (s ? `\`${s}\`` : '');
  if (head) {
    const j = t.indexOf('`', 1);
    const whole = tail && j === t.length - 1; // 前後都接空格的同一段（`a ___ b ___ c` 的 b）
    const span = t.slice(1, j);
    let inner = span.replace(/^\s+/, '');
    const lead = span.slice(0, span.length - inner.length);
    let trail = '';
    if (whole) {
      const x = inner.replace(/\s+$/, '');
      trail = inner.slice(x.length);
      inner = x;
    }
    t = lead + wrap(inner) + trail + t.slice(j + 1);
    if (whole) return t;
  }
  if (tail) {
    const i = t.lastIndexOf('`', t.length - 2);
    const span = t.slice(i + 1, -1);
    const inner = span.replace(/\s+$/, '');
    t = t.slice(0, i) + wrap(inner) + span.slice(inner.length);
  }
  return t;
}

/** 每一格的可接受答案：[[…], […]]。接受 answers（每格一個陣列）或 answer（單格：字串或字串陣列） */
export function blanksOf(q) {
  if (Array.isArray(q?.answers)) return q.answers.map((a) => (Array.isArray(a) ? a.map(String) : [String(a)]));
  if (Array.isArray(q?.answer)) return [q.answer.map(String)];
  if (q?.answer != null) return [[String(q.answer)]];
  return [];
}

/**
 * 填空格的手機鍵盤（inputmode）：可接受的答案全是數字時用數字鍵盤（有小數點用 decimal），其他回傳 null。
 * 只要有一個答案打不出來（負號、逗號、單位、文字）就不換，免得讀者打不了。
 */
export function inputModeOf(accepted) {
  const all = (accepted || []).map((a) => String(a).normalize('NFKC').trim());
  if (!all.length || !all.every((a) => /^\d+(\.\d+)?$/.test(a))) return null;
  return all.some((a) => a.includes('.')) ? 'decimal' : 'numeric';
}

export function normalizeAnswer(s, q) {
  let v = String(s ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ');
  if (!q?.case_sensitive) v = v.toLowerCase();
  return v;
}

export function isCorrect(q, v) {
  const type = q?.type || 'single';
  if (type === 'single') return v === q.answer;
  if (type === 'multi') {
    const a = [...(q.answer || [])].sort((x, y) => x - y);
    const b = [...(v || [])].sort((x, y) => x - y);
    return a.length === b.length && a.every((x, i) => x === b[i]);
  }
  if (type === 'fill') {
    const blanks = blanksOf(q);
    return blanks.length > 0 && blanks.every((acc, k) => acc.some((a) => normalizeAnswer(a, q) === normalizeAnswer(v?.[k], q)));
  }
  if (type === 'order') return Array.isArray(v) && v.length === (q.items || []).length && v.every((x, i) => x === i);
  if (type === 'match') return Array.isArray(v) && v.length === (q.pairs || []).length && v.every((x, i) => x === i);
  return false;
}

/** 決定性的洗牌（同一題每次順序相同）；保證不是原本的順序（n ≥ 2） */
export function seededOrder(n, seed) {
  let x = parseInt(hashStr(String(seed)), 36) || 1;
  const rnd = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 100000) / 100000; };
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  if (n >= 2 && a.every((v, i) => v === i)) a.push(a.shift());
  return a;
}

/** 資料檢查：回傳 [{level, message}] */
export function validateQuiz(data) {
  const out = [];
  const err = (m) => out.push({ level: 'error', message: `<ac-quiz> ${m}` });
  const warn = (m) => out.push({ level: 'warning', message: `<ac-quiz> ${m}` });
  if (!data || typeof data !== 'object') { err('資料必須是 JSON 物件 {"questions": […]}'); return out; }
  if (!Array.isArray(data.questions) || !data.questions.length) { err('需要 questions 陣列（至少一題）'); return out; }
  data.questions.forEach((q, i) => {
    const p = `第 ${i + 1} 題`;
    if (!q || typeof q !== 'object') { err(`${p} 必須是物件`); return; }
    const type = q.type || 'single';
    if (!TYPES.includes(type)) { err(`${p} 的 type「${type}」不合法（可用：${TYPES.join('、')}）`); return; }
    if (typeof q.q !== 'string' || !q.q.trim()) err(`${p} 缺少題目文字 q`);
    if (q.explain != null && typeof q.explain !== 'string') err(`${p} 的 explain 必須是字串`);
    if (q.code != null && typeof q.code !== 'string') err(`${p} 的 code 必須是字串（題目附帶的程式碼或輸出，原樣顯示）`);
    if (type === 'single' || type === 'multi') {
      if (!Array.isArray(q.options) || q.options.length < 2) { err(`${p} 需要 options 陣列（至少 2 個選項）`); return; }
      const n = q.options.length;
      if (type === 'single') {
        if (!Number.isInteger(q.answer)) err(`${p}（單選）的 answer 必須是選項索引整數（從 0 開始）`);
        else if (q.answer < 0 || q.answer >= n) err(`${p} 的 answer = ${q.answer} 超出範圍（0–${n - 1}，從 0 開始）`);
      } else if (!Array.isArray(q.answer) || !q.answer.length || !q.answer.every(Number.isInteger)) {
        err(`${p}（多選）的 answer 必須是索引陣列，例如 [0, 2]（從 0 開始）`);
      } else {
        const bad = q.answer.filter((k) => k < 0 || k >= n);
        if (bad.length) err(`${p} 的 answer 有超出範圍的索引：${bad.join(', ')}（0–${n - 1}）`);
        if (new Set(q.answer).size !== q.answer.length) warn(`${p} 的 answer 有重複的索引`);
      }
    } else if (type === 'fill') {
      const blanks = blanksOf(q);
      const nb = Math.max(1, blankCount(q));
      if (!blanks.length) err(`${p}（填空）需要 answer（可接受答案的字串陣列）或 answers（每格一個陣列）`);
      else if (blanks.length !== nb) err(`${p} 題目有 ${blankCount(q)} 個空格（___），但給了 ${blanks.length} 組答案`);
      if (blanks.some((a) => !a.length || a.some((x) => !String(x).trim()))) err(`${p} 有空的可接受答案`);
    } else if (type === 'order') {
      if (!Array.isArray(q.items) || q.items.length < 2) err(`${p}（排序）需要 items 陣列（照正確順序，至少 2 項）`);
      else if (new Set(q.items).size !== q.items.length) err(`${p} 的 items 有重複的項目`);
    } else if (type === 'match') {
      if (!Array.isArray(q.pairs) || q.pairs.length < 2) err(`${p}（配對）需要 pairs 陣列 [[左, 右], …]（至少 2 組）`);
      else if (!q.pairs.every((x) => Array.isArray(x) && x.length === 2)) err(`${p} 的 pairs 每一組都要是 [左, 右]`);
      else if (new Set(q.pairs.map((x) => String(x[1]))).size !== q.pairs.length) err(`${p} 的右側選項有重複，會無法判斷對錯`);
    }
  });
  return out;
}
