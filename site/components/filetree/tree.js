// 檔案樹文字解析（瀏覽器與建置期共用，不碰 DOM）。
//
// 支援兩種寫法：
//   縮排：  app/            子項目多縮排一層（空白數不限，但要一致）
//            *main.py  # 註解   * 開頭＝重點檔案；# 之後是註解；/ 結尾＝資料夾
//   tree 指令輸出：├── └── │ 前綴（每層 4 個字元）
const BOX = /^(?:[│|]\s{3}|\s{4})*(?:[├└]──\s|[|`]--\s)?/;

export function parseTree(text) {
  const rows = [];
  const lines = String(text || '').replace(/\t/g, '    ').split('\n');
  const usesBox = lines.some((l) => /[├└]──/.test(l));
  const indents = [];
  for (const raw of lines) {
    if (!raw.trim()) continue;
    let prefix;
    let rest;
    if (usesBox) {
      const m = raw.match(BOX);
      prefix = m ? m[0] : '';
      rest = raw.slice(prefix.length);
    } else {
      prefix = raw.match(/^ */)[0];
      rest = raw.slice(prefix.length);
    }
    // 註解：# 前面至少一個空白（檔名裡的 # 不算）
    let comment = '';
    const cm = rest.match(/\s+#\s?(.*)$/);
    if (cm) { comment = cm[1].trim(); rest = rest.slice(0, cm.index); }
    else if (/^#\s/.test(rest)) continue; // 整行註解
    rest = rest.trim();
    let highlight = false;
    if (rest.startsWith('*')) { highlight = true; rest = rest.slice(1).trim(); }
    if (!rest) continue;
    const dir = rest.endsWith('/');
    const name = dir ? rest.replace(/\/+$/, '') : rest;
    rows.push({ width: [...prefix].length, name, dir, comment, highlight });
    indents.push([...prefix].length);
  }
  // 層級：tree 輸出每層 4 字元；縮排寫法以最小的非零縮排當一層
  let unit = 4;
  if (!usesBox) {
    const nz = indents.filter((n) => n > 0);
    unit = nz.length ? Math.min(...nz) : 2;
  }
  const stack = [];
  const out = [];
  for (const r of rows) {
    let depth = Math.round(r.width / unit);
    depth = Math.min(depth, stack.length); // 不能一次跳兩層
    stack.length = depth;
    // 根目錄寫成 "." 時不放進路徑
    const parts = stack.filter((x) => x !== '.');
    const path = [...parts, r.name].join('/');
    out.push({ depth, name: r.name, dir: r.dir, comment: r.comment, highlight: r.highlight, path });
    stack.push(r.name);
  }
  // 有子項目但沒寫 / 的也當資料夾
  for (let i = 0; i < out.length - 1; i++) if (out[i + 1].depth > out[i].depth) out[i].dir = true;
  return out;
}

/** 把程式碼區塊標題對應到樹裡的檔案：完整路徑優先，否則唯一的結尾比對 */
export function matchPath(entries, title) {
  const t = String(title || '').trim().replace(/^\.\//, '').replace(/\/+$/, '');
  if (!t) return null;
  const files = entries.filter((e) => !e.dir);
  const exact = files.find((e) => e.path === t);
  if (exact) return exact;
  const tail = files.filter((e) => e.path.endsWith('/' + t) || t.endsWith('/' + e.path));
  return tail.length === 1 ? tail[0] : null;
}
