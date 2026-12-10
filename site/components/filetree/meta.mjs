// <ac-filetree [title] [open="路徑"]>：檔案樹＋點檔名看內容。
// 內容：第一個是 ```tree 區塊（檔案樹），之後每個帶 title="路徑" 的程式碼區塊是那個檔案的內容。
// 沒有 JS 時就是樹狀文字加上各檔案的程式碼區塊。
import { parseTree, matchPath } from './tree.js';

function fences(src) {
  const out = [];
  const re = /^[ \t]*(`{3,}|~{3,})([^\n]*)\n([\s\S]*?)^[ \t]*\1[ \t]*$/gm;
  let m;
  while ((m = re.exec(src))) out.push({ info: m[2].trim(), body: m[3] });
  return out;
}

export default {
  name: 'ac-filetree',
  attrs: ['title', 'open'],
  content: 'markdown',
  validate({ attrs, inner }) {
    const out = [];
    const fs = fences(String(inner || ''));
    const tree = fs.find((f) => /^tree\b/.test(f.info));
    if (!tree) return [{ level: 'error', message: '<ac-filetree> 裡要有一個 ```tree 程式碼區塊（檔案樹）' }];
    if (fs[0] !== tree) out.push({ level: 'warning', message: '<ac-filetree> 的 ```tree 區塊建議放第一個' });
    const entries = parseTree(tree.body);
    if (!entries.length) out.push({ level: 'error', message: '<ac-filetree> 的 ```tree 區塊是空的' });
    for (const f of fs) {
      if (f === tree) continue;
      const t = f.info.match(/title="([^"]+)"/)?.[1];
      if (!t) { out.push({ level: 'warning', message: `<ac-filetree> 裡的程式碼區塊（${f.info || '無語言'}）沒有 title="路徑"，對應不到檔案` }); continue; }
      if (!matchPath(entries, t)) out.push({ level: 'warning', message: `<ac-filetree> 的程式碼區塊 title="${t}" 在檔案樹裡找不到（或對應到不只一個檔案）` });
    }
    if (attrs.open && !matchPath(entries, attrs.open)) out.push({ level: 'warning', message: `<ac-filetree> open="${attrs.open}" 在檔案樹裡找不到` });
    return out;
  },
};
