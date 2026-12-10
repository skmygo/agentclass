---
title: -I、-L、-s -o 的差別
summary: 同一個網址，加不同旗標，看到的東西完全不同：標頭、轉址、存檔各是哪個旗標的工作。
duration: 15
objectives:
  - 說出 `-I`、`-L`、`-s -o` 各自改變 curl 的哪一件事
  - 看懂 301 轉址的 `Location` 標頭，並用 `-L` 跟過去
  - 在腳本裡用 `-s -o /dev/null -w` 只取狀態碼
prereqs:
  - 會開終端機、輸入指令
---

平常直接打 `curl 網址`，它只會做一件事：發一個 GET 請求，把拿到的內容一股腦印到螢幕上。可是真的在工作時，你想知道的往往不是「內容長怎樣」，而是：「這個網址還活著嗎？」「它把我轉去哪了？」「幫我存成檔案就好，別在螢幕上洗版。」剛好，這三個問題各有一組旗標負責。

<ac-callout type="tip" title="記不住旗標？看它的長名稱">

每個短旗標都有一個長名稱，意思直接寫在名字裡，兩種寫法效果完全一樣：

- 「還活著嗎？」→ `-I`，也就是 `--head`：只要標頭
- 「轉去哪了？」→ `-L`，也就是 `--location`：照著回應裡的 `Location` 走
- 「存檔就好，別洗版」→ `-s -o`，也就是 `--silent --output`：不印東西、寫進檔案

平常在終端機打短的比較快；寫進腳本時用長的，過幾個月回頭看還讀得懂。

</ac-callout>

下面所有輸出都是在沙盒容器（Alpine 3.20、curl 8.14.1）裡，對容器內一個小型 HTTP 伺服器**真的跑出來**的。伺服器有兩個網址：`/new` 直接回 200；`/old` 回 301，要你改去 `/new`。

## 先玩玩看：勾旗標，看結果

<ac-widget src="./widgets/flagpicker.js" height="260" title="旗標組合器">

沒有 JS 時請看下一節的完整實跑紀錄。重點：`-I` 只回標頭；`-L` 跟著 301 到最後一站；`-s -o` 讓終端機安靜。

</ac-widget>

## 不加旗標：本文直接印出來

<ac-run src="./runs/flags.json" step="1"></ac-run>

## `-I`：只看標頭（HEAD 請求）

`-I` 讓 curl 改送 `HEAD` 請求，伺服器只回狀態列與標頭，不回本文。用來快速確認網址狀態、`Content-Type`、`Content-Length`。

<ac-run src="./runs/flags.json" step="2"></ac-run>

對 `/old` 用 `-I`，會看到 `301` 與 `Location: /new`——curl **不會**自己跟過去：

<ac-run src="./runs/flags.json" step="3"></ac-run>

## `-L`：跟著轉址走

<ac-flow title="curl -L 對 /old 做了什麼">
<script type="application/json">
{
  "actors": [{ "id": "c", "label": "curl" }, { "id": "s", "label": "伺服器" }],
  "messages": [
    { "from": "c", "to": "s", "label": "GET /old", "note": "第一次請求。" },
    { "from": "s", "to": "c", "label": "301 Location: /new", "kind": "res", "note": "伺服器說網址搬家了。沒有 `-L` 時 curl 到這裡就結束。" },
    { "from": "c", "to": "c", "label": "讀取 Location", "kind": "note", "note": "加了 `-L`，curl 讀出新位置。" },
    { "from": "c", "to": "s", "label": "GET /new", "note": "第二次請求。" },
    { "from": "s", "to": "c", "label": "200 + 本文", "kind": "res", "note": "最後一站，這才是你要的內容。" }
  ]
}
</script>
</ac-flow>

加上 `-i` 可以把每一段回應的標頭都印出來，下面能看到兩段回應（301 與 200）：

<ac-run src="./runs/flags.json" step="4"></ac-run>

## `-s -o`：靜音，並把本文存成檔案

`-o 檔名` 把本文寫進檔案；`-s`（silent）關掉進度表與錯誤訊息。兩個一起用，終端機就什麼都不印：

<ac-run src="./runs/flags.json" step="5-6"></ac-run>

只用 `-o`、不加 `-s` 的話，本文雖然進了檔案，curl 會在終端機畫進度表（輸出到 stderr）：

<ac-run src="./runs/flags.json" step="7"></ac-run>

### 腳本常用：只取狀態碼

`-o /dev/null` 丟掉本文，`-w` 指定結束後要印的格式。注意有沒有 `-L` 的差別：

<ac-run src="./runs/flags.json" step="8-9"></ac-run>

<ac-callout type="pitfall" title="-s 也會藏起錯誤">

`-s` 連連線失敗的訊息都吞掉。腳本裡想靜音又要看錯誤，改用 `-sS`（`-S` 讓錯誤仍然顯示）。

</ac-callout>

<ac-callout type="key">

`-I` 決定「問什麼」（只要標頭）；`-L` 決定「走多遠」（跟轉址）；`-s -o` 決定「結果去哪」（不印、存檔）。三者互相獨立。

</ac-callout>

## 小測驗

<ac-quiz id="curl-flags-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "`curl -I http://localhost:8080/old` 會得到什麼？", "options": ["301 與 `Location: /new` 標頭，不會跟過去", "`/new` 的 HTML 本文", "200 與標頭"], "answer": 0, "explain": "`-I` 只要標頭，沒有 `-L` 就不跟轉址（見上方實跑第 3 步）。"},
  {"type": "single", "q": "`curl -s -o /dev/null -w '%{http_code}\\n' …/old` 印出 `301`。要得到最後一站的 200，該加哪個旗標？", "options": ["-I", "-L", "-S"], "answer": 1, "explain": "加 `-L` 跟著轉址，`-w` 就反映最後一次回應（第 9 步）。"},
  {"type": "multi", "q": "哪些說法正確？", "options": ["`-s` 會關掉進度表", "`-o page.html` 會把本文存到檔案", "`-I` 會下載整個本文", "`-L` 會跟著 `Location` 轉址"], "answer": [0, 1, 3], "explain": "`-I` 送 HEAD 請求，沒有本文。"},
  {"type": "fill", "q": "想把網頁靜音存成 `out.html`：`curl ___ -o out.html URL`", "answer": ["-s"], "explain": "`-s` 為 silent。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="curl-flags-practice" title="在自己的機器上做一次">

- [ ] 執行 `curl -I https://example.com`，應該看到 `HTTP/…200` 與一排標頭，沒有 HTML。
- [ ] 執行 `curl -I http://github.com`，找出 `Location:` 標頭（通常是 https 版）。
- [ ] 執行 `curl -sL -o /dev/null -w '%{http_code} %{url_effective}\n' http://github.com`，確認最終網址與狀態碼。
- [ ] 執行 `curl -s -o page.html https://example.com && ls -l page.html`，終端機應該很安靜，檔案大小大於 0。

</ac-checklist>

## 小結

- `-I` 只看標頭、`-L` 跟轉址、`-s -o` 靜音並導向檔案。
- 這三個旗標可以自由組合，腳本裡最常見的是 `-sL -o /dev/null -w`。
