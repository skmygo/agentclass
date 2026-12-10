### `<ac-legacy>` 舊課相容區塊（只給搬遷的舊課）

**用途**：舊版課程（tag `legacy-2026-12-10`）搬過來時，各課自製的互動示範與自訂版面原樣保留在這裡。**新教材不要用**——
要自訂互動請寫 `<ac-widget>`。

- 內容原樣輸出（不經 Markdown），不能放 `<script>`。
- 樣式：相容層把舊樣式用的變數（`--ink`、`--panel`、`--grid`、`--chip-bg`、`--mono`、`--c1`…）對應到網站的深淺色主題；
  單元自己的舊樣式放 `legacy.css`（選擇器限縮在 `.ac-legacy`）。
- 行為：單元的 `legacy.js`（一般的 classic script，頁面載入完才執行）。
- 兩個檔案都要列在 frontmatter：`legacy_assets: [legacy.css, legacy.js]`；產生器會在頁面載入它們，並在內文容器加上 `ac-legacy` class。

```html
<ac-legacy>
<div class="hero-demo" id="tok-demo">
  <div class="chips" id="tok-chips"></div>
</div>
</ac-legacy>
```
