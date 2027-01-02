# 製作筆記：prompt-caching-basics

## 受眾與先備

每天用 ChatGPT、Claude 聊天，沒寫過程式。讀完要能：說出提示快取存的是什麼（不是答案、不是記憶）；判斷一次送出的內容哪一段接得上快取；
交代 AI「不變的放前、會變的放後、確認有開、回報每一輪幾成從快取讀」；看懂「第 1 輪 0、之後九成」是正常，「每輪都 0」是沒用上。

## 課綱決策

- 擁有者要求：只有一個單元、草稿（`status: draft`）。
- 全課只圍繞一句話：**開頭一字不差，才接得上快取**。三條規則（一字不差、第一個不同處起全部重算、會過期）寫在 key callout，
  widget 與測驗的正解都只從這三條推。
- 讀者是聊天 App 使用者，但提示快取對他們真正有感的場合是「請 AI 做一個透過 API 呼叫 AI 的小工具」。所以情境選客服小幫手，
  並用一個 callout 說明聊天 App 背後怎麼做是業者的事（沒有查到 ChatGPT／Claude App 是否或如何用快取的一手說明，所以不寫）。
- 不寫任何「AI 做錯」的事件。接不上快取的原因都是安排（時間放最前面、換規定、隔太久），由規則推出。
- 不教欄位名稱（`cache_read_input_tokens` 等），交代 AI 用白話回報「幾成從快取讀」。
- 不放影片嵌入：素材是 17 分鐘英文影片，單元本身要能獨立讀完；在出處與結尾連結原片。

## 素材與查證（2027-01-02 查閱）

- 素材：Hugging Face〈Prompt Caching Explained: Stop Overpaying for AI Agents〉https://www.youtube.com/watch?v=SkM4k4SKvCM （2026-08-10，17 分鐘）；
  AI 武林整理 https://aiwulin.itsmygo.uk/c/6dbcd6a402/ 。影片說明與字幕抓不到（這次環境沒有沙盒），只用 oEmbed 確認的標題／頻道、
  AI 武林列的章節標題與重點。課文引用影片時只說章節標題撐得住的事（例如「開頭談的正是……為什麼跑越久越貴」，對應第一個章節「長時間的 AI 代理為什麼貴」），
  不對讀者談製作過程（不寫「素材」「從章節標題看」）；引用整理時寫「AI 武林的整理寫」。
  2027-01-02 願望 w27010208455960c1：依擁有者要求改了〈為什麼會越聊越貴〉那一句，其他段落（第 38、194、221 行附近仍有「素材」字樣）沒動。
- Anthropic〈Prompt caching〉https://platform.claude.com/docs/en/build-with-claude/prompt-caching ：
  “Cache hits require 100 percent identical prompt segments”；“Changes at each level invalidate that level and all subsequent levels.”；
  預設 5 分鐘、每用一次重新計時，1 小時選項較貴（存入 2 倍）；5 分鐘存入 1.25 倍、讀取 0.1 倍（Opus/Sonnet 5.5、5.6 是 0.05 倍）；
  太短的內容不快取也不報錯；“The response you receive is identical to what you would get if prompt caching were not used.”
- OpenAI〈Prompt caching〉https://developers.openai.com/api/docs/guides/prompt-caching ：預設開啟；穩定內容放前、動態放後；
  “discounted up to 95%”；“Cache entries are not stored indefinitely.”；不改變產生回答的方式；“Caches are not shared across organizations”。
- Anthropic〈Context windows〉https://platform.claude.com/docs/en/build-with-claude/context-windows ：每一輪輸入＝前面全部對話＋這一次訊息。
- 價格倍率會變，之後更新時重查上面兩頁。

## 實跑環境

這次願望的環境沒有 `sbx`（PATH 上是 no-sbx），也沒有 API 可用，所以沒有 `runs/*.json`，課文不放任何指令輸出。
報告甲／乙是標明「示意」的表格，不是實跑輸出。

## 互動設計

- `units/reuse-the-beginning/widgets/reuse.js`「這一次，用得上多少？」：六張情境卡，左右欄列出上一次／這一次送出的段落。
  讀者先猜三選一，按下後右欄每段塗成「從快取讀／重新算」（文字標籤＋顏色），第一個不同的段落加虛線框，並試算「約付沒有快取時的幾 %」
  （讀取以 `rate`＝0.1 計，不算存入加價；份量 size 是示意）。判定由程式照三條規則算（key 逐段比對、`expired` 整份重算），
  作者寫的 `ans` 只用來判讀者猜得對不對——改資料時兩者要一致。作答存在 `ctx.persist('answers')`。
- 兩個 `ac-reveal`：另一位客人會不會被看到（不會）；新舊兩版小幫手的報告（乙＝舊版，你自己在系統說明第一行放了現在時間；甲＝照交代改過），哪份有用上、乙為什麼是 0。第 1 輪品質關卡後改成這樣：報告乙不能寫成「AI 照交代做了卻沒用上」，沒有依據。揭曉內容在主線後面的段落再講一次，測驗不依賴揭曉框。
- 測驗 4 題：存的是什麼、時間放最前面、怎麼排、報告怎麼判讀。

## 可以加深的方向

- 真的接一個 API 帳號後，用 sbx 錄下同一段對話三輪的快取用量（時間放前 vs 放後），取代示意的報告表。
- 第二個單元：長時間 AI 代理（例如 Claude Code）的快取與「換模型、改工具說明會讓快取整個失效」。
- 補一張各家快取時效與倍率的對照（要附查閱日期，會過時）。

- 2027-01-02（w270102094347327e）：單元裡剩下三處用「素材」指影片的地方改成讀者看得懂的說法（第 38 行「AI 武林對這支影片的整理」、第 194 行「Hugging Face 那支講提示快取的影片」、結尾「回到 Hugging Face 的影片」）。之後對讀者提影片時不要用「素材」，直接寫影片名稱或「Hugging Face 那支影片」。
