# 製作筆記：上下文工程入門

給之後接手的 AI。課綱在 `PLAN.md`。擁有者要求**保持草稿（status: draft），不要發布**。

## 受眾與先備

會用 ChatGPT、Claude 聊天、會貼文字和上傳檔案；沒寫過程式，沒聽過「上下文工程」。全課不用任何指令或程式。

## 課綱決策

- 三個單元，對應擁有者要的三件事：①AI 只看得到這一次塞給它的東西（`what-ai-sees`）②塞錯、塞矛盾、塞太多會怎麼出錯（`how-it-goes-wrong`）③自己交代時怎麼判斷該給什麼、收到後怎麼驗收（`what-to-give`）。
- 固定說法（改內容時不要換）：
  - 上下文＝「這一次交給它的全部東西」。
  - 四種狀況＝**缺了、錯了、打架、太多**。原文名字（中毒、衝突、分心、混淆、腐敗）只在單元 2 對照一次。
  - 單元 3 的四句＝用得到嗎（精選）／對的、最新的嗎（驗證）／會不會打架（剪掉）／可以給嗎。第四個方法「壓縮」＝整理成摘要、換新對話。
  - 驗收的說法＝「請 AI 把它根據的那一句原文貼出來，你對著你給它的那份看」。學習目標、課文、測驗都用這句。
- **不寫 AI 答錯的具體事件。** 單元 1、3 的互動與單元 2 的五包，後果都只從「框裡有什麼」推出來（沒給、給了作廢的、兩份說法不同、混進別的說法）。
  講「東西太多時 AI 會變不可靠」的地方，只轉述來源自己的定義與原句（Breunig 的文章、IBM 影片說明與章節標題、史丹佛投影片），不舉 AI 出錯的事件。
  **第 1 輪品質關卡**退回了單元 2 的俄文／法文研究實驗（Camassa & Shiller，arXiv 2605.20382）：關卡判定這不能當依據（課文連到摘要頁，找不到引用的原句；模型是否相近也有疑慮）。已換成不靠 AI 出錯的情境：同一個對話改過十幾次主意，那些說法全都還在這一包裡。之後不要再把這個實驗放回來。
  第 4 包（太多）的答案固定是「說不準」，不要改成「答不對」。
- 情境全是編的：差旅規定（2026 年版 2,400 元／2024 年版 2,000 元，專員）、王小姐的電熱水壺（12 月 20 日到貨，今天 1 月 2 日；新版 30 天、舊版 7 天、群組傳言 14 天）。數字改了要三處一起改：widget JS、unit.md 的內嵌 JSON／替代表格、課文。

## 來源與查證（2027-01-02 查閱）

三筆素材（AI 武林整理的摘要只當索引，事實都回原站查過）：

| 素材 | 原站 | 查證到、課裡有用的 |
|---|---|---|
| IBM Technology〈Context Engineering for AI Agents: 4 Failure Modes to Avoid〉，Martin Keen，2026-10-15 | https://www.youtube.com/watch?v=BwXremQ-i6I | **只用影片說明與創作者寫的章節標題**（逐字稿拿不到）：說明原句 “More context should make AI agents better. It often does the opposite.”、“Learn why better agents often require less context, not more.”；章節：Context Rot: Why AI Models Become Less Reliable Over Time、Context Poisoning: When Bad Information Becomes ‘Truth’、Context Clash、4 Context Engineering Fixes: Validate, Compact, Curate & Prune（07:32）。二手摘要提到的「18 個模型的研究」「46 個工具」沒有在原站查到，**不要寫** |
| Stanford CS329Z 第 2 講〈LLMs for Agent Builders: Context Engineering〉，Michael Ryan，YouTube 2026-11-10（美西時間） | https://www.youtube.com/watch?v=Vr1NzH8bT44 ；投影片 https://web.stanford.edu/class/cs329z/slides/lecture02.pdf | 投影片「What goes in the context of an agent?」：System Prompt、Message History、Memories、Tool Call Results、Attached Files；「Why not just put everything? Context Rot」；Compaction：“Keep too much and you will have to compact again soon. Drop too much and you can lose critical context needed to complete the task.”；影片說明 “why stuffing everything into the context window backfires” |
| Drew Breunig〈The State of Context Engineering〉，2026-10-24（演講整理成的文章） | https://www.dbreunig.com/2026/10/24/the-state-of-context-engineering.html | 2023 提示詞工程／2025 上下文工程的原句；四種失敗的定義；關掉記憶功能的理由；他自己對話拉長就重開的做法（“I'm going to reset and start fresh.”）；“Long contexts let you fit in more information, but they also let you fit in more errors.”；剪掉（is this still needed? If not, cut it.）與摘要（Take the old turns, create a summary, and start the new context from that summary.）|

另外引用的一手來源：

- Anthropic〈System prompts〉https://platform.claude.com/docs/en/release-notes/system-prompts ：Claude 網頁版、桌面與手機 App 每個對話開頭都放一段系統說明。
- OpenAI〈Memory FAQ〉https://help.openai.com/en/articles/8590148-memory-faq ：參考聊天紀錄會拿過去對話裡相關的資訊；可在設定裡看、刪。
- Claude 說明中心〈How do usage and length limits work?〉https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work ：一個對話能處理的資訊量有上限；開啟程式執行功能的使用者，長對話會自動把前面的訊息縮成摘要（說明頁也寫完整紀錄會保留）。課裡只寫到「有些 App 會自己做、Claude 的說明頁有寫」。

沒有實跑紀錄：這門課沒有要展示的指令或輸出（製作時工作室的 sbx 也不在這個環境）。

## 互動元件

| 單元 | 檔案 | 讀者做什麼、看到什麼 | 設計意圖 |
|---|---|---|---|
| 1 | `units/what-ai-sees/widgets/sees.js` | 8 張卡一次一張，猜「看得到／看不到／看情況」，當場揭曉；看得到的進框、看不到的列在框外；猜完框亮出「這就是上下文」與對照表 | 先有感覺再給名詞：框就是上下文。記憶功能、上網搜尋兩件事在互動前的正文先講過（課綱審查的要求） |
| 2 | `units/how-it-goes-wrong/widgets/guess.js` | 同一題、五包東西，猜「能／不能／說不準」照現行規定回答；揭曉標出缺了／錯了／打架／太多／剛好 | 答案只從框裡推：能答的只有東西最少的第 5 包 |
| 2 | `ac-reveal`（unit.md 內） | 先猜：改了十幾次主意的對話裡，關於格式和標題有幾種說法；揭曉：全都還在這一包裡（打架＋太多） | 只靠第 1 單元的邏輯推得出，接到「換方向就開新對話」 |
| 3 | `units/what-to-give/widgets/pack.js` | 勾選九樣東西；勾下去那一項旁邊馬上標出需要／錯了／太多／還沒確認／不該給；框裡份量、三件事答不答得出來、提醒跟著變；放對了產生可複製的交代 | 擁有者指定的「勾選要不要放進去、看到後果」。窄螢幕上框和三件事在清單下面，所以每一項旁邊另給就近的判定 |

- 三個 widget 共用 `_shared/tray.js`（「這一次交給它的東西」框：框內卡片、框外清單、框底附註、亮出「這就是上下文」）。
- 狀態用 `ctx.persist`（版本 1）。資料形狀改了就把 version 加 1。
- 單元 1、2 的卡片與理由在 unit.md 的內嵌 JSON；單元 3 的九樣東西與判斷邏輯寫在 `pack.js` 裡（`ITEMS`、`VERDICT`、`questions()`）。
- 製作時用 Playwright（路由攔截供檔，不開埠）在 390px 淺色、1100px 深色各點過一輪：沒有橫向捲動、沒有錯誤。

## 還能加深的方向

- 「AI 代理」版：工具太多（IBM 的 Context Confusion）、子代理隔離、把狀態存到檔案外。要先找到一手來源的原句，二手摘要裡的數字不能用。
- 記憶功能專門一個單元：它記了什麼、怎麼看、什麼時候該關（Breunig 的例子）。
- 一個「對話太長時的摘要」互動：給一段很長的對話，讓讀者挑摘要該留什麼、看刪太多會少掉哪個決定。
