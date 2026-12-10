### `<ac-quiz>` 測驗

**用途**：單元結尾或段落中的自我檢查。即時回饋（對／錯＋正確答案＋解說）、上方計分「答對 3／5」、「全部重來」。作答狀態記在讀者的瀏覽器。

| 屬性 | 說明 |
|---|---|
| `id` | **建議必給**（例如 `id="perm-quiz"`）：作答狀態用它當鍵；沒給 id 時，同頁測驗增減會讓狀態錯位 |
| `src` ／內嵌 JSON | 題目資料：`./quiz.json` 或 `<script type="application/json">` |
| `title` | 覆寫資料裡的 `title`（預設「小測驗」） |

**資料格式**：`{"title": "…", "questions": [ … ]}`。所有文字欄位支援行內 Markdown（`` `code` ``、`**粗體**`、`[連結](…)`）。每題都可以有 `explain`（作答後顯示）。

| `type` | 欄位 | 判分 |
|---|---|---|
| `single` | `options: [...]`、`answer: 1` | `answer` 是索引，**從 0 開始** |
| `multi` | `options`、`answer: [0, 2]` | 全對才算對；按「檢查答案」 |
| `fill` | `q` 裡用 `___`（三個以上底線）標空格；單格 `answer: ["644", "0644"]`（可接受答案）；多格 `answers: [["126"], ["127"]]`；可選 `case_sensitive: true` | 去頭尾空白、全形轉半形、預設不分大小寫 |
| `order` | `items: [...]`（**照正確順序**寫，畫面會打亂） | 讀者用上移／下移（或拖曳）排序 |
| `match` | `pairs: [["左", "右"], ...]` | 每個左項選一個右項（右項不能重複） |

**最小範例**：

```html
<ac-quiz id="ssh-port">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "SSH 預設用哪個埠？", "options": ["21", "22", "80"], "answer": 1, "explain": "21 是 FTP、80 是 HTTP。"}
]}
</script>
</ac-quiz>
```

**常見錯誤**
- `answer` 用了 1 起算（第 2 個選項是 `1`）。
- `fill` 的空格數（`___`）與 `answers` 組數不一致。
- `order` 的 `items` 寫成打亂後的順序（要寫正確順序）。
- 題目改版後舊的作答紀錄會自動作廢，不必處理。
