### `<ac-run>` 真機實跑紀錄

**用途**：顯示「真的在容器裡跑過」的指令與輸出（終端機樣式、靜態）。教指令、設定、除錯時，凡是要給讀者看輸出，一律用實跑紀錄，不要手打輸出。要「播放」的效果改用 `<ac-terminal>`（同一份資料）。

| 屬性 | 必填 | 說明 |
|---|---|---|
| `src` | 二選一 | 實跑紀錄檔，相對單元目錄：`./runs/x.json` |
| （內嵌） | 二選一 | 元素內放 `<script type="application/json">…</script>` |
| `step` | | 只顯示其中幾步，1 起算：`"2"`、`"1,3-4"` |
| `max-lines` | | 每步輸出超過幾行就摺疊（預設 `20`；`0`＝不摺疊） |
| `title` | | 覆寫紀錄裡的 `title`（行內 Markdown） |
| `focus` | | 重點：符合的輸出文字加上醒目底色，第一個重點在顯示時自動橫向捲進可視範圍。一段文字 `focus="Index Cond"`、正規式 `focus="/rows=\d+/"`、多個用 JSON 陣列 `focus='["Seq Scan", "/Rows Removed.*/"]'` |

**資料格式**（`agentclass.run/1`，由錄製工具產生，不要手寫輸出）：
`schema`（固定 `"agentclass.run/1"`）、`id`、`title`、`recorded_at`（ISO 8601 含時區）、`env`（`image`、`image_digest`、`os`、`kernel`、`arch`、`cpus`、`memory`、`tools`；`cpus`／`memory`／`gpu` 等主機規格只留在來源檔，建置輸出與頁面不顯示）、
`steps[]`：`cmd`（字串）、`cwd`、`exit_code`（整數）、`duration_ms`（數字）、`output`（字串，保留 ANSI 色碼）、`chunks`（選填 `[[毫秒, 文字], …]`）、`truncated`（布林）、`timed_out`（選填布林，逾時被中止時為 `true`，顯示「逾時」）、`note`（選填，行內 Markdown，顯示在指令上方）。`env.kind` 是 `docker-sandbox`（預設）或 `docker-host`（在主機上下 docker 指令，`image` 為 `null`）。

錄製：在許願工作室用 `sbx exec … --record`（見第 5 節）；在這個 repo 開發時也可以用 `record-run.mjs`（在拋棄式容器實際執行；`--note` 依序對應每一步）：

```bash
node site/dev/record-run.mjs --image ubuntu:24.04 --out <單元>/runs/etc.json --id etc --title "看 /etc" --cwd /root \
  --note "先確認發行版" --note "列出前幾個項目" -- "cat /etc/os-release" "ls -la --color=always /etc | head"
```

**最小範例**：

```html
<ac-run src="./runs/etc.json"></ac-run>
```

**常見錯誤**
- 可以整個寫在一行（如上）；寫成多行時，開始、結束標籤要各自獨立一行。`</ac-run>` 後面同一行不能有文字。
- `step` 從 **1** 開始；超出步數會被 check 擋下。
- 想要有顏色的 `ls`／`grep` 輸出，錄製時加 `--color=always`（管線裡預設不上色）。
- 不要把輸出貼成 Markdown 程式碼區塊假裝是實跑結果；也不要手改 JSON 的 `output`。
- `focus` 的文字要和輸出一字不差（大小寫、空白）；找不到時 check 會警告。`focus` 是標籤屬性，**不要**寫進 runs JSON（紀錄有簽章）。
  JSON 陣列寫法外層用單引號，正規式裡的反斜線要寫兩次（`"/\\d+ rows/"`）。
