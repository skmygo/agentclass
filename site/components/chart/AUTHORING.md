### `<ac-chart>` 圖表

把一組數字畫成長條、折線、面積或散布圖。讀者滑過（手機點一下）看數值、點圖例切換系列，鍵盤可逐點查看；
沒有 JS 時顯示成資料表。

**何時用**：要讓讀者「看出差異或趨勢」的數據——協定效能比較、延遲分解、隨時間變化、兩個變數的關係。
只有一兩個數字就直接寫在文字裡；要讀精確值的大量數據用表格。

| 圖形 | 用在 |
|---|---|
| `bar` | 類別之間比大小（HTTP/1.1 vs HTTP/2 的載入時間） |
| `bar` ＋ `stacked` | 整體由哪些部分組成（DNS／TCP／TLS／TTFB／下載） |
| `bar` ＋ `horizontal` | 類別名稱很長或類別很多（映像名稱、指令名稱） |
| `line` | 隨時間或順序的變化（快取暖機的命中率） |
| `area` ＋ `stacked` | 隨時間變化的總量與組成（各用戶端的請求量） |
| `scatter` | 兩個數值的關係（資料筆數 vs 查詢延遲） |

#### 屬性

| 屬性 | 說明 |
|---|---|
| `src` | JSON 資料檔，相對單元目錄（`./data/latency.json`）。不給就讀內嵌 `<script type="application/json">` |
| `title` | 圖表標題，會蓋過 JSON 的 `title` |
| `height` | 繪圖高度（px，預設 280；手機上自動略降）。橫條圖的高度依類別數自動決定，給了就當最小值 |
| `id` | 建議給，方便連結 |

#### 資料格式

```json
{
  "type": "bar",
  "title": "圖表標題（行內 Markdown）",
  "x": { "label": "類別軸名稱" },
  "y": { "label": "數值軸名稱", "unit": "ms", "min": 0, "max": 100 },
  "labels": ["類別一", "類別二", "類別三"],
  "series": [
    { "name": "系列 A", "values": [120, 340, null] },
    { "name": "系列 B", "values": [90, 210, 180] }
  ],
  "stacked": false,
  "horizontal": false,
  "note": "資料來源或「示意數據」說明（行內 Markdown，顯示在圖下方）"
}
```

| 欄位 | 說明 |
|---|---|
| `type` | `bar`（預設）／`line`／`area`／`scatter` |
| `labels` | 類別或時間點，順序就是軸上的順序。`scatter` 不用 |
| `series[].values` | 和 `labels` 一樣長；缺值寫 `null`（折線會斷開，不會畫成 0） |
| `series[].points` | 只有 `scatter` 用：`[[x, y], …]`，第三個元素可放說明：`[100, 236, "一百萬筆"]` |
| `x` / `y` | `label` 軸名稱、`unit` 單位（`%` 緊貼數字，其他單位前空一格）、`min`／`max` 固定範圍。`scatter` 的 `x` 也可以有 `unit`、`min`、`max` |
| `stacked` | `bar`、`area` 疊起來；提示框會多一行「合計」 |
| `horizontal` | 只對 `bar`：類別在左、數值在下。`x` 仍是類別軸、`y` 仍是數值軸 |

刻度自動取整（1／2／5 的倍數），超過一萬顯示成 `10K`、`2.5M`。`bar`、`area` 的數值軸一定從 0 開始；
`line`、`scatter` 依資料決定，要固定範圍用 `min`／`max`。系列顏色依序取分類色，最多 8 個系列。

#### 最小範例

```html
<ac-chart>
<script type="application/json">
{
  "type": "bar",
  "title": "三代 HTTP 的頁面載入時間",
  "y": { "label": "載入時間", "unit": "ms" },
  "labels": ["光纖", "4G", "3G"],
  "series": [
    { "name": "HTTP/1.1", "values": [820, 1650, 3900] },
    { "name": "HTTP/2", "values": [610, 1180, 2700] }
  ],
  "note": "示意數據。"
}
</script>
</ac-chart>
```

散布圖：

```html
<ac-chart src="./data/query-latency.json" height="320"></ac-chart>
```

```json
{
  "type": "scatter",
  "x": { "label": "資料表筆數", "unit": "萬筆" },
  "y": { "label": "查詢延遲", "unit": "ms" },
  "series": [
    { "name": "沒有索引", "points": [[1, 3.1], [50, 118], [200, 468]] },
    { "name": "有索引", "points": [[1, 0.4], [50, 0.7], [200, 0.86]] }
  ]
}
```

#### 常見錯誤

- `values` 的個數和 `labels` 不一樣 → 建置檢查報錯。缺的值用 `null` 補位，不要省略。
- 數字寫成字串（`"820"`）或帶單位（`"820ms"`）→ 報錯。單位放 `y.unit`。
- `scatter` 用了 `labels`／`values` → 要改用 `series[].points`。
- 兩種尺度差很多的量（使用者數 vs 請求數）硬放同一張圖：小的那條會被壓扁成一條線。拆成兩張圖。
- 超過 8 個系列：顏色不夠分辨，把尾端併成「其他」或拆圖。
- 自己編的數字沒標明：在 `note` 寫「示意數據」與條件（硬體、資料量、版本）。
- `<ac-chart>` 和 `</ac-chart>` 要各自獨立一行；內嵌 JSON 必須是合法 JSON（不能有註解、結尾逗號）。
