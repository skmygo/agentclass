// 建置期讀元件資料：src="./runs/x.json"（相對單元目錄）或內嵌 <script type="application/json">
import path from 'node:path';
import { readFileSync, existsSync } from 'node:fs';

const INLINE_JSON_RE = /<script\s+type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/i;

/**
 * 回傳 loadData({name, attrs, inner, meta, line}) → data | null。問題記到 problems。
 * baseDir：單元目錄（相對路徑的基準）。
 */
export function makeDataLoader({ baseDir, problems, file }) {
  return ({ name, attrs, inner, meta, line }) => {
    const report = (level, rule, message) => problems.push({ level, rule, file, line, message });
    if (attrs.src && (meta?.dataSrc || /\.json$/i.test(attrs.src))) {
      if (/^[a-z]+:|^\/\//i.test(attrs.src)) { report('error', 'data-src-external', `<${name}> 的 src 不能是外部網址：${attrs.src}`); return null; }
      if (attrs.src.startsWith('/')) { report('error', 'link-absolute', `<${name}> 的 src 請用相對路徑（./runs/x.json）：${attrs.src}`); return null; }
      const f = path.resolve(baseDir, attrs.src.split(/[?#]/)[0]);
      if (!f.startsWith(path.resolve(baseDir))) { report('error', 'data-src-outside', `<${name}> 的 src 不能指到單元目錄以外：${attrs.src}`); return null; }
      if (!existsSync(f)) { report('error', 'data-src-missing', `<${name}> 的資料檔不存在：${attrs.src}`); return null; }
      try {
        return JSON.parse(readFileSync(f, 'utf8'));
      } catch (e) {
        report('error', 'data-json', `<${name}> 的資料檔 ${attrs.src} 不是合法 JSON：${e.message}`);
        return null;
      }
    }
    const m = INLINE_JSON_RE.exec(inner || '');
    if (m) {
      try {
        return JSON.parse(m[1]);
      } catch (e) {
        report('error', 'data-json', `<${name}> 的內嵌 JSON 解析失敗：${e.message}`);
        return null;
      }
    }
    return null;
  };
}
