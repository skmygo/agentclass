### `<ac-widget>` 單元專屬互動元件

**用途**：共用元件做不到的模擬器、動畫、視覺化（例如 TCP 三向交握、子網路計算、排程演算法動畫）。寫成單元目錄下的 ES module。元素裡的 Markdown 是**沒有 JS 或載入失敗時**讀者看到的說明，掛載成功後自動藏起來。

| 屬性 | 說明 |
|---|---|
| `src` | 必填，相對單元目錄：`./widgets/subnet.js`（只能 `.js`／`.mjs`，不能外部網址） |
| `height` | 預留高度（像素），**只在載入前**佔位避免版面跳動；掛載完成後高度由 widget 自己的內容決定（可以比它高，也可以比它矮，不會留白）。需要固定最小高度（例如畫布）請在 widget 自己的樣式設定 |
| `title` | 顯示在上方的標題（行內 Markdown） |
| `pad` | 外框內距。外框預設有內距（`.85rem`，容器窄於 420px 時 `.6rem`），widget 根節點不必再自己加 `padding`；mount 後若頂層元素已自帶左右內距（舊寫法）就不再加，避免雙重內距。`pad="0"` 退出（例如滿版畫布），也可在頁面 CSS 用 `--ac-widget-pad` 調整 |
| `data-*` | 變成 `ctx.props`（`data-start-port="80"` → `ctx.props.startPort === "80"`，值都是字串） |
| 內嵌 JSON | `<script type="application/json">` → `ctx.data`（沒有就是 `null`） |

**模組介面**：

```js
// widgets/demo.js
export function mount(el, ctx) {          // 可以是 async
  const { h } = ctx.lib;                  // h、icons、inlineMd、ansiToHtml、copyButton、setupTablist…
  const btn = h('button', { class: 'ac-btn' }, '開始');
  el.append(btn);
  const stop = ctx.onResize(({ width }) => el.classList.toggle('is-narrow', width < 480));
  return () => stop();                    // 可選：卸載時的清理
}
// 可選：export function unmount(el, ctx) {}
```

`ctx`：`el`（容器，`container-type: inline-size`）、`props`、`data`、`lib`、`theme.get()`（`'light'|'dark'`）、`theme.colors()`（目前主題的顏色，含 `cats` 分類色 8 個）、`theme.var('accent')`、`onThemeChange(cb)`（回傳取消函式；用 canvas／SVG 畫圖時在這裡重畫）、`asset('./assets/x.png')`（相對單元頁的網址）、`fetchJSON(path)`、`runs('ping')`（讀 `./runs/ping.json` 實跑紀錄）、`onResize(cb)`、`state.get(k, def)`／`state.set(k, v)`／`state.clear()`（記在讀者瀏覽器）、`signal`（卸載時 abort，給 fetch／事件用）、`reducedMotion`、`preview`。

樣式：在容器裡放一個 `<style>`，class 用自己的前綴；顏色一律用 `var(--ac-fg)`、`var(--ac-accent)`、`var(--ac-surface)` 等變數，深淺色就會自動正確；按鈕可直接用 `ac-btn`。

**錯誤邊界**：載入失敗、`mount` 丟錯（含 promise reject）、執行期未捕捉的錯誤（stack 指向這個模組）→ 只有這一塊顯示「這個互動元件載入失敗／執行時發生錯誤」與錯誤摘要，並恢復顯示元素裡的說明；頁面其他部分不受影響。

**最小範例**：

```html
<ac-widget src="./widgets/subnet.js" height="320" title="子網路計算器" data-cidr="192.168.1.20/24">

前綴長度 `/24` 表示前 24 位是網路位址，剩下 8 位給主機。

</ac-widget>
```

**常見錯誤**
- 元素裡沒寫說明：載入失敗或沒有 JS 時讀者什麼都看不到。
- 寫死顏色（`#333`、`white`）：深色模式會看不見。
- 在 `document` 上掛全域事件或計時器卻不清理：用 `ctx.signal`（`addEventListener(…, { signal: ctx.signal })`）或在回傳的清理函式裡移除。
- 從外部 CDN 載入函式庫：不允許，網站不外連。
