# 製作筆記（first-ai-evals）

給之後接手的 AI 看，不發布。課綱與每個單元的規格在 `PLAN.md`。

## 受眾與定位

- 用過聊天式 AI、會打開終端機貼指令，但沒做過評測的人。不一定寫過程式。
- **操作課**：讀者在自己的電腦上，照擁有者的操作紀錄把六題的小評測做一遍。
  建資料 → 第一次跑 → 讀每一題 → 發現是評分程式錯 → 修評分程式 → 修代理 → 整套重跑。
- 擁有者要求：2–3 個單元、`status: draft`（不要發布）、第 1 單元放影片、指令／程式／輸出逐字照紀錄、不自己編輸出、
  至少一個能操作的互動、不要「動手練習」「帶走的幾件事」這類章節。

## 素材與依據

- 影片（第 1 單元 `video`）：https://youtu.be/NCRNOaDuw-Y ，整理自 Prompt Engineering 頻道〈What Exactly are AI Evals?〉 https://www.youtube.com/watch?v=AyzLIRBuUN8 。
  兩個網址都寫在第 1 單元；第 2、3 單元用到影片說法的段落也附整理版連結。
  影片裡虛構公司的會計年度從 **2 月**開始；這門課的咖啡批發商從 **4 月**開始，課文兩者分開寫，不要混。
- 操作紀錄：擁有者提供，沒有公開網址（工作室附件〈素材2-操作紀錄.md〉）。Python 3 內建的 sqlite3，不用套件、不用連網、不用 AI 帳號。
- **沒有沙盒**：這次 `sbx` 不在主機上，擁有者也說明沒有沙盒可用。所以**沒有 `runs/*.json`**，指令與輸出用程式碼區塊呈現，
  標題寫「操作紀錄的輸出（第 n 步）」，課文寫明是擁有者實際跑過的紀錄、我們沒有重跑。之後有沙盒時，可以用 `python:3.12-slim`
  照下載檔重錄成實跑紀錄（程式是確定性的，輸出應該一字不差），再把程式碼區塊換成 `<ac-run>`。
- 影片數字（一般題約 9/10、公司規則題不到一半；修好評分程式後約四分之一的失敗消失；修代理後一題變好一題變差）只當「講者的例子」一兩句帶過，
  不放進學習目標、測驗或互動主情境。

## 下載檔（逐字照紀錄）

| 檔案 | 來源 |
|---|---|
| `units/first-run/assets/first-eval/make_db.py`、`show.py`、`cases.json` | 紀錄「程式（最後的版本）」原樣 |
| `units/first-run/assets/first-eval/agent.py` | 起始版：紀錄最後版本＋「中間改過的兩個地方」第 2 條還原（q5、q6 用 `WHERE day BETWEEN '2025-01-01' AND '2025-12-31'`、沒有 `AND status = 'paid'`） |
| `units/first-run/assets/first-eval/run_eval.py` | 起始版：`grade` 只有 `return got == expected`（紀錄「中間改過的兩個地方」第 1 條） |
| `units/first-run/assets/first-eval.zip` | 上面五個檔案，資料夾名 `first-eval/`（`zip -X -r`，不帶擁有者資訊） |
| `units/read-each-case/assets/run_eval.py` | 紀錄最後版本原樣（第 4 步換上） |
| `units/fix-and-rerun/assets/agent.py` | 紀錄最後版本原樣（第 5 步換上） |

- 和紀錄逐字比對過（`diff`）：最後版本完全相同；起始版只差那兩處。改任何一個檔案，要重打 zip，並對照課文的 diff 區塊。
- 數字都用 9 筆訂單算過：日曆 2025 含退款 126,000 元／6 筆；會計年度扣退款 103,500 元／5 筆；
  **只扣退款、仍用日曆年也是 103,500 元／5 筆**（18,000＋9,000＝10,800＋16,200＝27,000），第 3 單元的重點就靠這個巧合；
  日出咖啡館會計年度 63,000、日曆年 81,000；巷口早午餐會計年度扣退款 16,200、含退款 38,700。

## 全課一致的說法

- AI 代理＝會自己動手查資料、執行程式來完成任務的 AI；評測＝題目＋標準答案＋評分程式，跑完給分數；
  標準答案＝懂這門生意的人事先算好的答案；評分程式＝拿回答和標準答案比、判通過／沒過的程式。
- **練習裡的代理不是真的 AI**，是固定程式；q5、q6 的錯是「寫程式時故意照影片裡代理的錯放進去的」。每個單元講到代理答錯時都這樣交代，
  不寫成 AI 做錯了。評分程式第一版一字不差，是「沒有人講過寫法不同算不算對」（人沒講清楚）。
- 兩種評分方式固定叫「一字不差」「先整理再比／先去掉逗號和『元』再比」。
- 不在紀錄裡的東西一律標「示範，不在操作紀錄裡」：第 2 單元測驗第 1 題（「5 筆」）、第 3 單元 widget 的第 7 題與兩種中間組合。
  中間組合不用終端機框，避免看起來像實際跑出來的輸出。

## 互動的設計意圖

- `_shared/lab.js`：三個 widget 共用的資料（9 筆訂單、6 題）、代理回答（照規則算）、兩種評分邏輯、照 `run_eval.py` 格式產生輸出。
  `gradeClean` 只去掉半形逗號和「元」、再照 Python `str.strip()` 的空白字元去頭尾，**不要讓它比真的程式更聰明**。
  用 node 驗過：兩個都關＋一字不差＝第 3 步輸出、兩個都關＋先整理＝第 4 步、兩個都開＝第 5 步，逐字相同。
- 第 1 單元 `answer-key.js`「q5 的標準答案，你來算」：讀者逐筆決定算不算，對答案時逐筆說多算／少算的理由；
  「不知道公司規則的人會怎麼算」一鍵選出日曆 2025 全部 6 筆（126,000 元）。要讀者體會：公司規則題的標準答案是照規則算的，規則不在資料表裡。
- 第 2 單元 `grader.js`，兩個實例：
  - `data-part="judge"`：先替 q3、q5、q6 選「代理答錯／評分程式判錯」看理由；再切換兩種評分方式，六題的輸出跟著變（終端機框，兩種都是紀錄裡跑過的）。
  - `data-part="probe"`：讀者打一種寫法（`NT$36,000`、`3.6 萬元`…），看兩種評分各判什麼。修好的版本還是有看不懂的寫法，所以修完還要讀。
- 第 3 單元 `rules.js`「交代了哪幾條規則？」：兩個開關決定 q5、q6 算進哪些訂單；只開「退款不算」時兩題也過，讀者自己發現這套題分不出會計年度；
  第 7 題（示範）分得出來。
- 自己在 390px／1024px、淺色／深色用無頭瀏覽器（請求攔截，不開埠）點過：沒有錯誤、沒有橫向捲動、鍵盤可操作（按鈕都是 `<button>`）。

## 已知限制與可以加深的方向

- 沒有實跑紀錄（見上）。有沙盒時第一件事是重錄。
- Windows 沒有實機輸出：Windows 分頁不列指令，用文字說明要做的事＋貼給 AI 的話＋判斷標準（見修訂紀錄 w270102094347a07c 第 1 輪）。擁有者提供 Windows 實跑紀錄後，可以把指令與輸出放回分頁。
- 影片後半（錯誤分析、LLM 評審、跑多次取比例、換另一個模型當評審）這門課沒做，擁有者的紀錄也沒有。可以另開一門接續：
  把這套六題換成真的 AI 代理、每題跑多次，再加一個拿人工標記校正過的 LLM 評審。

## 修訂紀錄

- 2027-01-02（w27010202403120da）：第 1 單元開頭的片長原寫「約 18 分鐘」，擁有者確認嵌入的影片（`NCRNOaDuw-Y`）實際長 15 分 54 秒，改成「影片長 15 分 54 秒」。其他內容沒動。
- 2027-01-02（w2701020256290773）：第 1 單元「準備」一節第一次叫讀者打開終端機的地方，加了 Windows／Mac 分頁（`ac-tabs group="os"`），
  各寫怎麼打開終端機（Windows：Windows 鍵搜「終端機」，Windows 10 改搜 PowerShell；Mac：Command＋空白鍵搜「終端機」或 Finder→應用程式→工具程式）。
  原本那句「先進到 first-eval 資料夾裡」移到分頁後面，改成「打開了，還要讓它進到 first-eval 資料夾裡……」，後面問 AI 的那句照舊。其他內容沒動。
- 2027-01-02（w270102084625b850）：第 1 單元「準備」一節，在打開終端機的分頁後面加了兩小節（其他章節、互動、測驗、影片沒動）：
  - 「確認電腦上有 Python 3」：Windows／Mac 分頁（`group="os"`）。Windows 打 `python --version`，看到 Python 3 開頭就把後面每一步的 python3 改打 python；
    打開 Microsoft Store 或找不到＝還沒裝，連 python.org Windows 下載頁；`python` 不行但 `py --version` 可以就改打 py。
    Mac 打 `python3 --version`，沒有就連 python.org macOS 下載頁。開頭那句「不用另外安裝任何東西」改成「電腦上要有 Python 3……除此之外不用另外安裝」。
  - 「進到 first-eval 資料夾」：Windows `cd $HOME\Downloads\first-eval`＋`ls`、Mac `cd ~/Downloads/first-eval`＋`ls`；
    列出剛好五個檔名才算對；只列出一個 first-eval＝解壓縮多包一層，再 `cd first-eval`。原本「問 AI」那句留作備案。
  - **依據**：這次主機上仍然沒有 `sbx`，所以沒有簽章的 `runs/*.json`。Mac 分頁的三段「實際跑的輸出」（`Python 3.12.3`、五個檔名、多包一層時的兩行）
    是 2027-01-02 在工作暫存目錄裡、用 Linux 主機上的 zsh 5.9（Mac 預設 shell）透過 `script` 取得終端機寬度實際跑的唯讀指令
    （查版本、換資料夾、列檔案；HOME 指到暫存目錄，解壓縮課程的 first-eval.zip），輸出原樣貼上，課文寫明是 Linux 跑的、沒有 Mac。
    Windows 部分沒有實機跑過，照官方文件寫並附連結：docs.python.org〈Using Python on Windows〉（裝好後 python、py 可用，建議 python；
    python 打開 Store＝沒裝好）、Microsoft Learn Set-Location／Get-ChildItem（Windows 上 ls 是別名，預設 Mode、LastWriteTime、Length、Name 四欄）／
    about_Automatic_Variables（$HOME）。有沙盒或 Windows 機器時，應重錄成 `<ac-run>` 並補 Windows 實機輸出。
  - 「解壓縮時多包一層」是一般情況的提醒，沒有指明哪一種解壓縮工具會這樣（沒有官方依據）。
  - 同日第 1 輪品質關卡退回（K2：Windows 分頁的指令沒有實跑輸出）。改成：Windows 兩個分頁**不列出任何沒跑過的指令**，
    各放一段可以貼給 AI 的話（確認 Python 3／進到 first-eval 資料夾），再寫怎麼判斷 AI 給的做法對不對（要看到「Python 3.」開頭、要列出五個檔名，Windows 看 Name 欄）。
    官方文件連結留著（Python〈Using Python on Windows〉、微軟 Get-ChildItem）。`py --version`、`$HOME\Downloads\…` 都拿掉了。
    擁有者之後若提供 Windows 上實際跑的紀錄，可以把 Windows 指令與輸出放回分頁裡（當作附上的操作素材）。
    Mac 分頁仍是 Linux 上跑的輸出（課文寫明），檢查員有提到這點但沒有要求改。
- 2027-01-02（w270102094347a07c）：第 1 單元「準備：一個資料夾、五個檔案」一節（其他章節、互動、測驗、影片沒動）：
  - 三組 `ac-tabs group="os"` 都改成 Mac 在前（預設分頁）。Windows 開終端機改成「搜 PowerShell」（Win10／11 都內建）。
  - 分頁前加一段：要確認兩件事（有 Python 3、停在解開的 first-eval 裡）；Mac 指令附實跑輸出，Windows 指令沒在 Windows 跑過、沒有輸出可貼。
  - Windows 分頁列出 `python --version`、`cd $HOME\Downloads\first-eval`、`ls`，每一行下面寫「這一行我們沒有在 Windows 上實際跑過，沒有輸出可貼」，
    再用文字寫要看什麼（「Python 3.」開頭；Get-ChildItem 的 Name 欄五個檔名）。依據：docs.python.org〈Using Python on Windows〉（建議 `python`；
    打 python 開 Store／找不到＝沒裝好）、〈Command line and environment〉`--version`、Microsoft Learn about_Automatic_Variables、Get-ChildItem。
    原本貼給 AI 的兩段提示詞留作卡住時的備案。
  - 拿掉「我們手邊沒有 Windows／Mac 電腦」這類製作過程的話，改寫成事實：標「實際跑的輸出」的是 2027-01-02 在 Linux 上打同一行跑的。
  - 補解壓縮：Mac Finder 點兩下、Windows 右鍵「解壓縮全部」；附「解開後應該長這樣」的樹狀圖。主機仍無 sbx，用 `unzip -l` 列出並在暫存目錄實際解開確認：
    壓縮檔本身就有頂層 `first-eval/`，五個檔案在它裡面（和 assets/first-eval 用 diff 比過一致）。多包一層的提醒沒有指名是哪一種解壓縮工具。
  - 390px 橫向捲動：兩段 `ls` 輸出（五個檔名那一行）包進 `<ac-code wrap>`。用 Playwright（請求攔截，不開埠）量過：這一節 390px 淺深色都沒有橫向捲動的 `<pre>`。
    （第 2、3 步的輸出在 390px 仍會橫向捲動，不在這次範圍。）
  - 同日第 1 輪品質關卡退回兩項，照擁有者事先給的備案改：
    - K2：Windows 指令沒有實跑輸出，不接受「沒有輸出可貼」。改成 Windows 分頁**不列指令**，用文字寫要確認的兩件事，給一段貼給 AI 的話
      （資料夾那段多加一句「只列出一個 first-eval 時要再打哪一行」），再寫判斷標準。多包一層的 `cd first-eval` 改成只說 Mac，Windows 照 AI 給的打。
    - 名詞順序：解壓縮那段原寫「等一下終端機要進的」，終端機在後面才解釋，改成「等一下要用的」。
    - `cd`、`ls`、`~`、Downloads 的說明移回 Mac 分頁（Windows 分頁不再列這些指令）。
- 2027-01-02（w270102101136833a）：第 1 單元「準備：一個資料夾、五個檔案」一節重做（其他章節、互動、測驗、影片沒動）。擁有者這次拿掉了「每個指令要貼實跑輸出」的條件，所以：
  - Windows 分頁**列出指令**：`python --version`、`cd $HOME\Downloads\first-eval`＋`ls`，多包一層時 `cd first-eval`（兩種電腦共用）。
    每一處都寫「我們沒有在 Windows 上實際跑過，沒有輸出可以貼」，再用文字寫打完要看什麼；依據附官方文件連結（docs.python.org〈Using Python on Windows〉、
    Microsoft Learn about_Automatic_Variables、Get-ChildItem）。兩段貼給 AI 的話留在 Windows 分頁最後，當卡住時的備案。
  - Mac 分頁維持預設（排在前面）；三組分頁都是 Mac 在前。
  - 製作過程的話改成事實：分頁前一段寫明「標『實際跑的輸出』的是 2027-01-02 在 Linux 上打 Mac 分頁那幾行跑的；Windows 指令沒有在 Windows 跑過」。
    起始版 agent.py／run_eval.py 的來歷改寫成事實句（照紀錄寫的兩處改回去）。
  - 解壓縮：用 Python zipfile 列出 first-eval.zip，確認頂層就是 `first-eval/`、五個檔案在裡面（主機仍沒有 sbx）。課文加了「多包了一層的時候」的第二張樹狀圖，
    並寫明要用（`cd` 要進）的是直接裝著五個檔案的那一層。沒有指名哪一種解壓縮工具會多包一層（沒有實測或官方依據）。
  - `cd`／`ls` 的白話說明移到分頁前（兩種電腦共用）。
  - 390px：用 Playwright（請求攔截、不開埠）量過這一節淺深色、Mac／Windows 分頁，沒有任何元素橫向捲動，頁面寬 390。
