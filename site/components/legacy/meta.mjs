// <ac-legacy>：舊版課程（marimo 時代）搬遷時原樣保留的 HTML 區塊——各課的互動示範、自訂圖解與版面。
// 內容原樣輸出（不經 Markdown）；樣式由相容層（style.css）＋單元的 legacy.css 提供，行為由單元的 legacy.js 提供。
// 只給搬遷過來的舊課使用：新教材請用其他 ac-* 元件或 <ac-widget>。
export default {
  name: 'ac-legacy',
  attrs: [],
  content: 'raw',
  validate({ inner }) {
    const out = [];
    if (!String(inner || '').trim()) out.push({ level: 'warning', message: '<ac-legacy> 沒有內容' });
    if (/<script\b(?![^>]*type=["']application\/json)/i.test(inner || '')) {
      out.push({ level: 'error', message: '<ac-legacy> 裡不能放 <script>；舊課的腳本放在單元目錄的 legacy.js（frontmatter 的 legacy_assets）' });
    }
    return out;
  },
};
