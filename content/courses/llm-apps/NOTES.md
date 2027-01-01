# 學 LLM 應用開發（舊版課程）製作筆記

- 來源：tag `legacy-2026-12-10` 的 `content/llm-apps/`（舊版「左教學頁＋右 marimo notebook」課）。
- 由 `tools/migrate-legacy/migrate.py` 轉換；轉換規則、每課的處理與丟掉的東西見 `docs/legacy-migration.md`。
- 搬遷已完成，`units/<id>/unit.md` 是正本：改內容直接改它，不要重跑轉換腳本（會蓋掉手改的內容）。
- `legacy.css`／`legacy.js` 是舊課的樣式與互動示範（選擇器限縮在 `.ac-legacy`），
  改了要在淺色、深色、390px 寬各看一次。
- 實驗場（`legacy_lab`）連到 tag 裡的 notebook，那份檔案不會再更新；notebook 內提到「左邊」「右邊」的說明是舊版面的用語。
- 舊網址 `/<課程id>/`、`/<課程id>/nb/*`、`/llm-apps/` 由 `content/redirects.yaml` 轉到新網址。

## 2027-01-02：litellm-basics 的 05 節改成頁面上的判斷互動

- 原本「05 · 換你動手」是三道要離開頁面去 notebook 做的挑戰（system 訊息改風格、先猜相似度、ultra 對 lightning 的延遲與分佈）。
  改成 `units/litellm-basics/widgets/judge.js`：八張情境卡，分三類——該選哪種做法（換模型只改字串、批次選哪個模型名、聊天介面的空白期）、
  這個現象代表什麼（四句話哪句離題、ultra 分佈圖的來源數、12 發裡一發特別慢）、這份結果能不能收（content／reasoning_content、用 header 統計的輪替證據）。
  每個選項都有說明；選錯可重選，選對後攤開全部說明。狀態用 `ctx.persist('picks', version 1)` 存。
- 只用 01–04 節出現過的名詞；第一題原本的「system 訊息」前文沒出現過，所以改練「比較兩個模型只換 model 字串」。
  數字都是課文已寫的實測值（0.54／0.21、2–5 秒／10–30 秒、55–90 秒／15–20 秒），不要求讀者計算。情境都是中性的選擇題，沒有寫成 AI 或系統做錯。
- 節標題改成「05 · 選哪個、代表什麼、能不能收」；互動後面留一句連到實驗場（notebook 末節的原挑戰）。同節的 note callout 與其他章節、測驗未動。
- 可再加深：05 的卡片問「怎麼做／收不收」，06 測驗的第 2、3、5 題問「原因」，目前刻意錯開；之後改測驗時留意不要重複。
