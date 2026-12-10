### `<ac-playground>` 可編輯範例

兩種模式：

**`mode="web"`（預設）**：HTML／CSS／JavaScript 可編輯（編輯器有語法上色：沿用建置期的上色結果，讀者改過的那幾行暫時以純文字顯示），右側（窄螢幕在下方）即時預覽，`console.log` 輸出顯示在預覽下方。預覽在 `sandbox="allow-scripts"` 的 iframe 執行（碰不到頁面、不能 `alert()`／存取 localStorage）。讀者的修改會記在瀏覽器，「重設」回到原始程式碼。

| 屬性 | 說明 |
|---|---|
| `title` | 標題（行內 Markdown，預設「動手改改看」） |
| `height` | 預覽高度（像素，預設 `300`） |
| `autorun` | 預設開（停打 0.3 秒自動更新）；`autorun="false"` → 顯示「執行」按鈕（Ctrl＋Enter） |

內容：```` ```html ````、```` ```css ````、```` ```js ```` 各最多一個（可只給其中一兩個；`title=` 會當檔名分頁）。HTML 只寫 `<body>` 裡的內容。

````markdown
<ac-playground title="改改按鈕顏色" height="220">

```html
<button>按我</button>
```

```css
button { background: teal; color: white; }
```

</ac-playground>
````

**`mode="cases"`**：不能在瀏覽器執行的語言（Python、Go、Shell…）。先用 `site/dev/record-run.mjs` 把每組參數**真的跑一次**（一組一步），讀者用按鈕（或下拉選單，選項多或長時自動切換）換參數，看到該步的指令、輸出、結束碼、耗時與環境。程式碼裡的 `{{參數名}}` 會換成目前的值並標亮。

| 屬性 | 說明 |
|---|---|
| `src` | 實跑紀錄 `./runs/x.json`（**建議用屬性**：建置期才讀得到，沒有 JS 時也能列出所有結果；也可寫在 JSON 的 `"record"`） |
| `title` | 標題 |
| `max-lines` | 輸出超過幾行摺疊（預設 20） |

內容＝一個程式碼區塊（原始碼）＋內嵌 JSON：
`params`：`[{ "name": "n", "label": "n", "values": ["5", "25", {"value": "none", "label": "不給參數"}] }]`；
`cases`：`[{ "when": {"n": "5"}, "step": 1 }]`（`step` 是實跑紀錄的第幾步，**從 1 開始**；`when` 的值要出現在 `values` 裡）；可選 `defaults`。

````markdown
<ac-playground mode="cases" src="./runs/fib.json" title="n 變大會多慢？">

```python title="fib.py"
n = int(sys.argv[1])  # python3 fib.py {{n}}
```

<script type="application/json">
{ "params": [{ "name": "n", "values": ["5", "25", "35"] }],
  "cases": [{ "when": {"n": "5"}, "step": 1 }, { "when": {"n": "25"}, "step": 2 }, { "when": {"n": "35"}, "step": 3 }] }
</script>

</ac-playground>
````

**常見錯誤**
- 標籤、fence、`<script>` 之間都要空行。
- `values` 一律寫字串（`"5"` 不是 `5`），`when` 也一樣。
- web 模式的 JS 用 `console.log` 不要用 `alert`（沙盒會擋）。
- cases 的輸出要來自實跑紀錄，不要手寫。
