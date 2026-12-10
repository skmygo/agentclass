// 極簡行內 Markdown（同構）：給 JSON 資料裡的文字欄位用（測驗題目、步驟說明、節點說明…）。
// 支援：`程式碼`、**粗體**、*斜體*、[連結](網址)、<kbd>…</kbd> 以外的 HTML 一律跳脫、\n → <br>。
import { escapeHtml } from './dom.js';

export function inlineMd(src) {
  const codes = [];
  let s = String(src ?? '').replace(/`([^`]+)`/g, (m, c) => {
    codes.push(c);
    return `\u0000${codes.length - 1}\u0000`;
  });
  s = escapeHtml(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, text, href) => {
      const h = href.replace(/&amp;/g, '&');
      if (/^(javascript|data|vbscript):/i.test(h)) return text;
      const ext = /^https?:\/\//.test(h);
      return `<a href="${escapeHtml(h)}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ''}>${text}</a>`;
    })
    .replace(/&lt;kbd&gt;(.*?)&lt;\/kbd&gt;/g, '<kbd>$1</kbd>')
    .replace(/\n/g, '<br>');
  return s.replace(/\u0000(\d+)\u0000/g, (m, i) => `<code>${escapeHtml(codes[Number(i)])}</code>`);
}

/**
 * 行內 Markdown 轉成純文字（給 aria-label、title 屬性、<option> 這類不能放 HTML 的地方）：
 * 去掉反引號、粗體／斜體記號，連結只留文字。
 */
export function inlineText(src) {
  const codes = [];
  const s = String(src ?? '').replace(/`([^`]+)`/g, (m, c) => {
    codes.push(c);
    return `\u0000${codes.length - 1}\u0000`;
  })
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1$2')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1')
    .replace(/<\/?kbd>/g, '');
  return s.replace(/\u0000(\d+)\u0000/g, (m, i) => codes[Number(i)]);
}
