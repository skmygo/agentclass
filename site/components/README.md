# 互動元件庫（`site/components/`）——開發契約

給**寫元件的人**看（教材作者看 `docs/AUTHORING.md`）。所有 `ac-*` 元件打包成一支 `ac.js` ＋一支 `ac.css`，
沒有框架相依、不外連任何 CDN。

## 檔案結構

```
site/components/
  lib/                 共用函式庫（base.js、dom.js、ansi.js、inline-md.js、storage.js、theme.js、clipboard.js、keys.js、icons.js、
                       widget-kit.js＝給單元 widget 的選用工具：svg、term、choiceGroup、note、runStep…，經 ctx.lib 提供）
  <name>/              一個元件（或一組父子元件）一個資料夾，資料夾名＝標籤去掉 ac- 前綴
    element.js         瀏覽器端：自訂元素，import './style.css'；由 bundle 自動收進 ac.js
    style.css          這個元件的樣式（只用 tokens.css 的 --ac-* 變數取色，class 一律 .ac-<name>__… 開頭）
    meta.mjs           建置期：屬性白名單、內容模型、資料驗證、沒有 JS 時的靜態後備內容
    demo.md            展示頁（node site/dev/demo.mjs <name> 會用正式 Markdown 管線渲染）
    demo/              展示頁的資產（runs/*.json、widgets/*.js…），會複製到展示頁旁邊
    AUTHORING.md       給教材作者的說明片段（會被併進 docs/AUTHORING.md）
```

新增元件＝新增資料夾。`site/lib/registry.mjs` 自動發現 `meta.mjs`，`site/lib/bundle.mjs` 自動收 `element.js`，
不必改其他檔案。

## meta.mjs

```js
export default {
  name: 'ac-run',
  attrs: ['src', 'step', 'max-lines', 'title'],  // 允許的屬性（id/class/style/data-*/aria-* 等全域屬性另外允許）
  content: 'json',        // 'markdown' | 'json' | 'raw'
  dataSrc: true,          // src 屬性指向 JSON 資料檔（建置期讀進來給 fallback/validate；check 會驗證存在）
  inline: false,          // true＝行內元素（例如 ac-term），不走區塊規則
  parent: null,           // 子元素限定的父元素，例如 ac-tab 的 parent: 'ac-tabs'
  validate({ attrs, data, inner }) { return [/* {level:'error'|'warning', message} */]; },
  fallback({ attrs, data, inner, helpers }) { return '<pre>…</pre>'; },
};
// 一個 meta.mjs 也可以 export default 陣列（父子元件一起登記）
```

內容模型（由 `site/lib/markdown.mjs` 的 ac 區塊規則處理；開始、結束標籤要各自獨立一行）：

- `markdown`：元素內容照 Markdown 渲染（可以有程式碼區塊、清單、其他 ac-* 元件）。適合 callout、tabs、reveal…
- `json`：元素內容原樣輸出（不經 Markdown）。資料放 `src="./runs/x.json"` 或內嵌 `<script type="application/json">`。
- `raw`：元素內容原樣輸出。

`fallback()`：建置期把回傳的 HTML 包進 `<div class="ac-fallback">…</div>` 放在元素最後。**沒有 JS 時**讀者看到的就是它，
所以要是完整、看得懂的靜態版本（例如 ac-run 的指令＋輸出、ac-quiz 的題目＋答案摺在 `<details>`）。
`data` 是建置期讀到的 JSON（src 檔或內嵌 JSON；都沒有是 null）。`helpers`：
`escapeHtml`、`ansiToHtml`、`stripAnsi`、`inlineMd`（行內 Markdown）、`md`（區塊 Markdown）、`highlight(code, 'js title="a.js" {2}')`（shiki 上色，回傳 figure HTML）。
markdown 模型的元件也可以有 fallback（例如內嵌 JSON 的模式）。fallback 只能用純函式，不要 import 瀏覽器專用模組。

## element.js

```js
import { AcElement, define, h, icons, copyButton } from '../lib/index.js';
import './style.css';

class AcRun extends AcElement {
  async setup() {              // 丟錯 → 自動顯示「這個互動元件載入失敗」＋保留 fallback
    const data = await this.readJSON();   // src 或內嵌 JSON
    this.hideFallback();
    this.append(/* 互動 UI */);
  }
  teardown() { /* 停止計時器、動畫 */ }
}
define('ac-run', AcRun);
```

`AcElement` 提供：`setup()`（可 async；完成後自動設 `data-ac-ready`）、`teardown()`、`onDispose(fn)`、`listen(target, type, fn)`、
`readJSON(def)`、`fallbackEl` / `hideFallback()`、`store`（這個實例的 localStorage：`store.get(k, def)`、`store.set(k, v)`）、`showError(err)`。
只當容器的子元素用 `AcPassive`（例如 `define('ac-tab', AcPassive)`），否則它會停在 `:not(:defined)`，冒煙測試會失敗。

## 規則（每個元件都要做到）

1. **漸進增強**：沒有 JS 時內容仍可讀（markdown 內容本身、或 fallback）。CSS 用 `ac-x:not([data-ac-ready])` 調整未升級的樣子。
2. **鍵盤可操作**：所有可點的東西都是 `<button>`／`<input>`／`<a>`；分頁用 `setupTablist()`（←→ Home End）；
   有焦點樣式（`box-shadow: var(--ac-focus-ring)`）；播放類元件在元件有焦點時支援 空白鍵＝播放/暫停、←/→＝上一步/下一步。
3. **桌機與手機**：在 390px 寬不能撐出橫向捲動（長程式碼、長輸出、寬表格在元件內部捲動）。
   用 container query（`container-type: inline-size`）而不是 viewport media query 決定版面，元件放在窄欄裡也正確。
   觸控目標至少 36px。
4. **深淺色**：只用 `--ac-*` 變數；不要寫死顏色（ANSI 與終端機例外，已在 tokens 定義）。需要在 JS 裡用顏色時用
   `themeColors()` 並以 `onThemeChange()` 重繪。
5. **多實例互不干擾**：不要用固定 id；需要 id 用 `uid()`。不要掛全域鍵盤事件（只在元件內 keydown）。
6. **狀態**：要記住的狀態一律 `this.store`（鍵＝頁面路徑＋標籤＋id 屬性或出現順序）。
7. **動態效果**：尊重 `prefers-reduced-motion`（`prefersReducedMotion()`）。計時器在 `teardown` 清掉。
8. **文字**：介面文字用繁體中文；資料裡的文字欄位用 `inlineMd()` 渲染（支援 `code`、**粗體**、[連結](…)）。
9. **不外連**：不載入任何外部資源。

## 共用 class（`site/styles/components-common.css`）

`.ac-panel`（外框）＋`.ac-panel__head`／`__title`／`__body`、`.ac-btn`（`--primary`、`--ghost`、`--icon`、`--sm`）、
`.ac-seg`（分段切換）、`.ac-badge`（`--ok`、`--danger`、`--warn`、`--accent`）、`.ac-error`、`.ac-fallback`、
ANSI 色 `.ansi-fg-N`／`.ansi-bg-N`、程式碼區塊 `.ac-codeblock`（見下）。

## 建置期程式碼區塊的 HTML（Markdown fence 產生）

````
```js title="app.js" {2,4-5} ln
````

```html
<figure class="ac-codeblock" data-lang="js" data-title="app.js" data-highlight="2,4-5" data-ln="1">
  <figcaption class="ac-codeblock__title"><span class="ac-codeblock__name">app.js</span></figcaption>
  <pre class="shiki …" tabindex="0"><code>
    <span class="line">…</span>             每行一個 .line；重點行多 .highlighted；diff 行 .diff.add / .diff.remove
    <span class="line has-note">…<span class="ac-anno" data-n="1"><span class="ac-anno__text">說明</span></span></span>
  </code></pre>
</figure>
```

client 端（`site/client/codeblock.js`）會自動替每個 `.ac-codeblock` 加複製按鈕；`codeTextOf(figure)` 取回原始程式碼。
元件若自己處理程式碼區塊（例如 ac-code 做分頁），在 figure 上設 `data-ac-enhanced` 就不會被重複加按鈕。

寬內容（程式碼、實跑輸出）共用 `site/components/lib/wide.js`：`overflowHint(pre)` 加左右溢出提示、
`getWrapPref／setWrapPref／onWrapPref(範圍)` 是讀者的換行偏好（`ac:wrap:code`、`ac:wrap:out`，同頁同範圍一起切換）、
`revealFocus(pre, selector)` 把重點橫向捲進可視範圍。實跑框（ac-run／ac-terminal／ac-playground）由 `wireRunFrame()`
一起接上換行與全螢幕按鈕；`focus` 屬性的解析與標記在 `lib/focus.js`（同構，建置期 fallback 也有標記）。

## 開發與檢查

```bash
node site/dev/demo.mjs <name>                        # 產生 .tmp/demo/<name>/index.html
node site/cli/serve.mjs .tmp/demo --port 3242        # 只綁 127.0.0.1；埠用 3241–3249
```

元件寫到一半、整站 bundle 會失敗時，可以用 `AC_BUNDLE_COMPONENTS=none`（或 `run,quiz` 這樣的清單）只打包部分元件。

Playwright：`chromium.launch({ channel: 'chrome', headless: true })`；檢查沒有 console error、元素有 `data-ac-ready`、
390px 與 1280px 沒有橫向捲動（`document.documentElement.scrollWidth <= innerWidth`）、深色模式（`data-theme="dark"`）。
