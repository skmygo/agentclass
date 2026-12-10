---
title: 狀態碼怎麼讀
summary: 用 curl 取回 HTTP 狀態碼，分清 2xx、3xx、4xx、5xx 的意思，以及 curl 何時會把它當成錯誤。
duration: 15
objectives:
  - 用 `-w '%{http_code}'` 取得狀態碼並判斷屬於哪一類
  - 說出 404 與 500 對重試的意義有何不同
  - 知道 curl 預設不把 4xx／5xx 當錯誤，要加 `--fail`
prereqs:
  - 看過上一單元的 `-s -o` 與 `-w`
---

用腳本打 API 的時候，決定你下一步怎麼走的，通常不是回來的內容，而是**狀態碼**：要繼續往下、換個網址、去查權限，還是先等一下再試？好消息是，看第一位數字就能分出大概：2 開頭是成功、3 開頭是叫你換地方、4 開頭是你這邊哪裡弄錯了、5 開頭是伺服器那邊出事了。

<ac-callout type="tip" title="一個口訣">

看到 4 先檢查自己送的東西（網址、權限、參數），看到 5 多半是對方的問題，晚點再試或回報給對方。

</ac-callout>

以下輸出都在沙盒（Alpine 3.20、curl 8.14.1）對容器內一個會回指定狀態碼的小伺服器真的跑出來。

## 先玩玩看：挑兩個狀態碼比一比

<ac-widget src="./widgets/codecompare.js" height="420" title="狀態碼比較器" data-a="301" data-b="404">

沒有 JS 時請看下表。2xx 成功；3xx 轉址（curl 要加 `-L` 才跟）；403／404 是請求本身有問題，重試沒用；500／503 是伺服器問題，可以稍後重試。

</ac-widget>

換成 `404` 對 `500`，注意「要重試嗎？」那一列：同樣是失敗，處理方式相反。

## 取出狀態碼

<ac-run src="./runs/codes.json" step="1-8"></ac-run>

八個網址、八個數字，全部用同一條指令：`-s` 靜音、`-o /dev/null` 丟掉本文、`-w '%{http_code}\n'` 印出狀態碼。

## 3xx：301 與 302

兩者 curl 都不會自己跟，差別在語意：301 是永久搬家（可更新書籤），302 是暫時（下次仍用原網址）。要跟過去請加 `-L`。

## 5xx 常帶有重試線索

<ac-run src="./runs/codes.json" step="9"></ac-run>

`503` 搭配 `Retry-After: 30`，伺服器明講「30 秒後再來」。

<ac-callout type="pitfall" title="404 不會讓 curl 失敗">

curl 的結束碼只代表「傳輸有沒有成功」。拿到 404 也算成功，結束碼是 0；要讓腳本在 4xx／5xx 時失敗，加 `--fail`，結束碼會是 22。

</ac-callout>

<ac-run src="./runs/codes.json" step="10-11"></ac-run>

## 小測驗

<ac-quiz id="curl-status-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "`curl -s -o /dev/null -w '%{http_code}' …/missing` 印出 `404`，接著 `echo $?` 是多少？", "options": ["0", "22", "404"], "answer": 0, "explain": "沒加 `--fail` 時，只要傳輸成功結束碼就是 0（第 10 步）。"},
  {"type": "single", "q": "哪一個狀態碼最適合「過一會兒再重試」？", "options": ["404", "403", "503"], "answer": 2, "explain": "503 是伺服器暫時無法服務，還可能附 `Retry-After`；404、403 重試結果不會變。"},
  {"type": "match", "q": "配對狀態碼與意思", "pairs": [["301", "永久搬家"], ["204", "成功但沒有本文"], ["403", "沒有權限"], ["500", "伺服器內部錯誤"]], "explain": "第一位數字是大類，後兩位是細節。"},
  {"type": "multi", "q": "哪些屬於 4xx（用戶端錯誤）？", "options": ["403", "404", "500", "302"], "answer": [0, 1], "explain": "500 是 5xx，302 是 3xx。"},
  {"type": "fill", "q": "想讓 curl 在 4xx／5xx 時以非 0 結束碼離開：`curl -s ___ -o /dev/null URL`", "answer": ["--fail", "-f"], "explain": "`--fail`（簡寫 `-f`）會讓結束碼變 22。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="curl-status-practice" title="在自己的機器上做一次">

- [ ] 執行 `curl -s -o /dev/null -w '%{http_code}\n' https://example.com`，應印出 `200`。
- [ ] 對 `https://example.com/no-such-page` 做同樣的事，應印出 `404`。
- [ ] 接著 `echo $?`，應為 `0`；改加 `--fail` 再試，應為 `22`。

</ac-checklist>

## 小結

- 狀態碼第一位數字決定處理方式：2 成功、3 轉址、4 改請求、5 可重試。
- `-w '%{http_code}'` 取碼；curl 預設不把 4xx／5xx 當錯誤，要 `--fail`。
