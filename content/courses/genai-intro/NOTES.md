# 生成式 AI 導論（舊版課程）製作筆記

- 來源：tag `legacy-2026-12-10` 的 `content/genai-intro/`（舊版「左教學頁＋右 marimo notebook」課）。
- 由 `tools/migrate-legacy/migrate.py` 轉換；轉換規則、每課的處理與丟掉的東西見 `docs/legacy-migration.md`。
- 搬遷已完成，`units/<id>/unit.md` 是正本：改內容直接改它，不要重跑轉換腳本（會蓋掉手改的內容）。
- `legacy.css`／`legacy.js` 是舊課的樣式與互動示範（選擇器限縮在 `.ac-legacy`），
  改了要在淺色、深色、390px 寬各看一次。
- 實驗場（`legacy_lab`）連到 tag 裡的 notebook，那份檔案不會再更新；notebook 內提到「左邊」「右邊」的說明是舊版面的用語。
- 舊網址 `/<課程id>/`、`/<課程id>/nb/*`、`/genai-intro/` 由 `content/redirects.yaml` 轉到新網址。

## genai-tokens：〈06〉改成頁面上的情境判斷（2027-01-02）

- 原本〈06 · 換你動手〉是三題叫讀者到實驗場做的練習（舊版 `ac-legacy` 的 `.ex` 卡片），頁面上不能操作。
  改名〈06 · 四個情境：看到這個，代表什麼〉，換成 `widgets/situations.js`（`<ac-widget>`），編號維持 06。
- 四個情境：沒看過的字怎麼被切（舊 LEVEL 1）、token 數怎麼估（新增，兩種做法選一個）、
  同一題問兩次用字不同（舊 LEVEL 2 的「抽樣」，刻意不提 temperature 這個參數名）、拿鐵的最近鄰是拉麵（舊 LEVEL 3，數據出自第 02 節的真向量，不出現 cosine 數字）。
- 只用本單元前文出現過的名詞（token、tokenizer、embedding、語意搜尋、抽樣）；沒有任何情境寫成「AI 做錯了」。
  每個選項都有自己的說明，選錯時另外列出比較好的答案與理由；可以改選，有「全部重來」。
- 作答存在 `ctx.persist('picks')`（鍵是情境 id，值是選項索引；審稿後改過選項順序，version 已升為 2）。改情境 id 或選項數時把 version 加 1。
- 實驗場連結留在互動後面；舊的「卡住了？三題在 notebook 最後一格都有折疊解答」那句因為題目不在頁面上了而拿掉。
- 這次只動這一節；本單元其他章節原有的問題（未解釋的 RAG、KV cache、temperature 等）沒有處理。
- 依審稿意見（第 1 輪）：正解位置打散（C、A、B、A），情境 2 加第三個選項「請 AI 看一眼說個大概」；
  情境 1 的說明拿掉「切到字母」（和前文的 byte 不一致），改成「切得更碎，照樣切得出來」；導言加「先想一下再點選項」。
