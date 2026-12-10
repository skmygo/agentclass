### `<ac-timeline>` 時間軸

時間軸、版本演進、事件序列（「HTTP/1.0 → 1.1 → 2 → 3」「一次部署事故的時間線」「TCP 連線從建立到關閉」）。
寬螢幕橫排（超過三筆可以橫向捲動，有前後按鈕），窄螢幕（容器小於 600px）自動直排。方向鍵在事件之間移動。
沒有 JS 時就是完整的直排清單。

**何時用**：順序本身就是重點的內容。要讀者「一步一步跟著做」用 `<ac-steps>`；要逐步回放終端機用 `<ac-terminal>`。

| 屬性 | 說明 |
|---|---|
| `src` | JSON 資料檔（`./assets/http-history.json`）；不給就讀內嵌 `<script type="application/json">` |
| `title` | 標題（蓋過 JSON 的 `title`） |
| `layout` | `auto`（預設）或 `vertical`（一律直排，適合每筆文字較長時） |

資料：`{"title"?, "note"?, "items": [...]}`（也可以直接給陣列）。每筆：

| 欄位 | 說明 |
|---|---|
| `time` | **必填**。時間或順序標籤，原樣顯示：`"1996"`、`"2015-05"`、`"v2.0"`、`"T+3 分"`、`"第 2 步"` |
| `title` | **必填**。事件標題（行內 Markdown） |
| `text` | 說明（行內 Markdown，一兩句） |
| `tag` | 小標籤（「里程碑」「已淘汰」「LTS」） |
| `color` | 1–8，分類色（同一類事件同色） |
| `highlight` | `true` 標亮（「現在」「本課用的版本」）；第一筆標亮的事件也是鍵盤的起點 |
| `group` | 分段標題（同一段連續的事件給同一個值，例如年代、階段） |
| `id` | 錨點（`#http2` 可直接連到這筆） |

````markdown
<ac-timeline title="HTTP 的版本演進">

<script type="application/json">
{
  "items": [
    { "time": "1996", "title": "HTTP/1.0", "text": "每個請求一條 TCP 連線。", "color": 1 },
    { "time": "1997", "title": "HTTP/1.1", "text": "`keep-alive` 重用連線、`Host` 標頭必填。", "color": 1 },
    { "time": "2015", "title": "HTTP/2", "text": "二進位分框、一條連線多工。", "color": 2, "tag": "現在主流", "highlight": true },
    { "time": "2022", "title": "HTTP/3", "text": "改走 QUIC（UDP），連線建立更快。", "color": 3 }
  ]
}
</script>

</ac-timeline>
````

**常見錯誤**：`time` 寫成數字也可以，但前導零會不見（`"05"` 請寫字串）；一條時間軸超過 40 筆會有警告，拆成幾段。
