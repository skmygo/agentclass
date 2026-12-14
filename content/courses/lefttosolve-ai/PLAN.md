# 課綱：用 AI 在 Left to Solve 解數學題（新手入門）

課程 id：`lefttosolve-ai`　分類：`ai`　程度：入門　5 個單元、每單元 15–20 分鐘

## 受眾與先備

- **誰會來讀**：想用 AI（Claude Code）參加 Left to Solve、但完全不會 Lean、也不打算學 Lean 語法的人。
  會用終端機打幾個指令、有 GitHub 帳號就夠了；數學只需要高中程度（看得懂「每列每行不重複」）。
- **讀完能做到**：
  1. 用一句話說清楚分工：**你負責判斷，AI 負責操作；Lean 檢查器讓 AI 騙不了人**。
  2. 看一段檢查輸出就能判斷「過了沒」：認得 `ACCEPTED`／`REJECTED`、`sorry`、不允許的公理（`sorryAx`、`native_decide` 產生的公理）。
  3. 自己完成 AI 做不了的準備（登入 GitHub、開啟 email 隱私、留 20 GB），再把安裝交給 AI 並驗收。
  4. 選題時知道哪些訊號要喊停：`nothing_matches`、`taken` 漏報（GitHub 上已有 PR）、領到開放問題、呼叫 API 就等於領題。
  5. 看懂 AI 解題的典型樣子（電腦搜尋找例子 → Lean 驗證 → 讀錯誤訊息修正），會把錯誤訊息交回給 AI 而不是叫它繞過。
  6. 上傳前會審 PR（作者、noreply 信箱、只改一個檔、沒有 sorry），送出後會追蹤、被退件會處理。

## 事實來源與實跑原則

- 唯一事實來源：擁有者 2026-12-14 的真機實作紀錄（附錄 B）。fork、clone、`tools/oma.sh setup/check/submit`、領題、送 PR
  **不在沙盒重跑**（20 GB、要登入 GitHub、會在公開 repo 開 PR）。這些步驟的指令與輸出只引用紀錄原文，
  在頁面上明確標成「2026-12-14 實作紀錄」，不偽裝成本站的實跑紀錄、不補寫紀錄裡沒有的輸出。
- 沙盒真機實跑（`sbx … --record`）的部分：
  - Lean 4.36.0（`ubuntu:24.04` 裡用 elan 安裝，不含 Mathlib）：安裝過程與工具鏈大小、用**本課自寫的簡化陳述**
    檢查附錄 A 的 L、M；示範 `sorry`、`native_decide`、錯誤的方陣、`unfold` 錯誤都會被擋下。
    另寫一支「迷你檢查器」`minicheck.sh`（編譯＋公理白名單兩道關卡），明講不是官方工具。
  - Python 3.12（`python:3.12-slim`）：重寫 10 階正交拉丁方搜尋（隨機拉丁方 → 截線 → 精確覆蓋）、驗證 L、M、故意改壞一格、
    證明長度計算（去註解與空白，算 5% 與 20 字元門檻）。
  - git（`ubuntu:24.04`）：只在這個 repo 設定 noreply 信箱，看 commit 會公開什麼。

## 全課共用的互動（`_shared/`）

- **提示詞卡片 `promptcard.js`**（願望 6）：每個步驟交給 AI 的提示詞做成卡片。讀者先填自己的值（GitHub 帳號、題號、PR 編號），
  卡片即時代入並標亮，一鍵複製；卡片下方列「AI 回報後你要檢查的 2–3 件事」。填過的值跨單元記住。
- **情境判斷 `decide.js`**（願望 2）：一張張真實情境卡，讀者先選下一步，再揭曉正確做法、原因與紀錄裡實際發生的事；有計分與重來。
  單元 1（誰來做）、單元 2（該不該喊停）、單元 3（選題，主力）、單元 5（被退件怎麼辦）各用一組資料。

## 單元 1　你負責判斷，AI 負責操作（`concepts`）

- 學習目標：說出 Left to Solve 是什麼、題目怎麼計分；解釋為什麼「AI 騙不了 Lean」；分辨五種題目對新手的可行性；說出租約、PR、重複送件、成本的意思。
- 互動：
  - **開場 widget「AI 交卷，檢查器判分」`verdict.js`**：四份 AI 交出的證明（正確、用 `sorry`、用 `native_decide`、方陣錯一格），
    讀者先猜「收／不收」，再看沙盒真的跑出來的 Lean 輸出與迷你檢查器判決；最後點出「`lean` 結束碼 0 不代表過關」。
  - `ac-diagram` 全貌：你、Claude Code、本機 repo＋Lean、desk（租約）、GitHub PR、檢查與合併、網站計分，逐步點亮一次完整流程。
  - `decide.js`「誰來做？」：8 件事（登入 GitHub、安裝 elan、寫證明、決定要不要送、勾 email 隱私…）分給你／AI。
  - `ac-reveal`：「`lean` 沒報錯就算證明完成嗎？」
- 實跑：`runs/verdicts.json`（minicheck 四份）、`runs/lean-raw.json`（`lean sorry.lean`、`lean native.lean` 結束碼都是 0）。
- 測驗 5 題（題目種類配對、讀判決、sorry、重複送件、公理）；動手練習：在網站上找一題看 Lean 陳述與狀態。

## 單元 2　準備與安裝：你做三件事，其他交給 AI（`setup`）

- 學習目標：完成 AI 不能代勞的準備；寫出（複製）安裝提示詞並驗收結果；在 repo 內設定 noreply 信箱並確認；判斷安裝過程中 AI 的哪些舉動要喊停。
- 互動：
  - **開場 `ac-terminal`**：沙盒裡真的裝 elan＋Lean 4.36.0、`du -sh` 看到 3.1 GB——「AI 幫你做的就是這些」。
  - `ac-timeline`：2026-12-14 安裝實錄（fork 約 15 分鐘、elan 遇 429 改用 `gh release download`、setup 約 2 分鐘下載 8690 個 Mathlib 預編譯檔）。
  - `ac-chart`：硬碟官方 10 GB vs 實測（repo＋快取 17 GB、工具鏈 2.9 GB）＋本課沙盒工具鏈 3.1 GB（製作時從單元 1 移過來）。
  - **自製 widget「noreply 信箱與 git 身分」`identity.js`**：輸入 GitHub 數字 ID 與帳號，產生 noreply 信箱與「只設在這個 repo」的指令；
    切換「全域／這個 repo」看影響範圍；輸入任一信箱判斷會不會露出私人信箱。
  - 實跑 `runs/git-identity.json`：`git config` 只寫進 `.git/config`、全域沒有設定、`git log` 顯示 commit 會公開的作者與信箱。
  - `decide.js`「該不該喊停」：AI 要你貼 token、要用 `sudo`、遇 429 改用 `gh release download`、改全域 git 設定、硬碟只剩 12 GB…
  - 提示詞卡片：步驟 1 安裝。
- 測驗 4 題；動手練習：gh 登入、email 隱私、硬碟、交給 AI、驗收。

## 單元 3　選題：最花時間，也最需要你判斷（`pick-problem`）

- 學習目標：解釋租約（lease）與歸還；在送出前用 GitHub 搜尋確認沒有重複 PR；看到 `nothing_matches`、開放問題、重複 PR 時選對下一步；說出新手可行的兩條路線。
- 互動：
  - **開場 `decide.js`（主力，7 個真實情境）**：暖身題 `nothing_matches`、直接呼叫 desk API 就領了題、掃 227 題簡單的全被拿走、
    mo-191593 `taken` 說沒人但 GitHub 有 7 個 PR、mo-194961 有 11 個 PR、`next --kind step` 分到 Erdős 854(ii)、41 個更短證明候選裡找到沒人送過的 mo-458116.R1.H1。
  - `ac-flow`：領題→desk→租約；做不出來 `release too_hard`；「只是想看看」的 API 呼叫也會領題。
  - **自製 widget「重複送件檢查」`dupcheck.js`**：輸入題號，產生 GitHub 搜尋字串與搜尋連結、`gh` 指令，並列出判讀規則（0 個 → 可以做；≥1 → 換題）；
    比較 `taken` 與 GitHub 搜尋的差別（紀錄：taken 0、GitHub 7）。
  - `ac-timeline`：選題那一天的嘗試順序。
  - 提示詞卡片：步驟 2 選題。
- 測驗 4 題；動手練習：查一個題號的開放 PR、讀 brief、判斷題目種類。

## 單元 4　解題與檢查：搜尋找例子、Lean 驗例子、讀錯誤修正（`solve-and-check`）

- 學習目標：用 10 階正交拉丁方說明「電腦搜尋 → Lean 驗證」；說出截線與精確覆蓋在搜尋裡的角色；讀懂 `unfold` 錯誤的「哪裡、為什麼、怎麼修」；知道不能叫 AI 用 `sorry`／`native_decide` 繞過。
- 互動：
  - **開場 widget「拉丁方與正交檢查器」`latin.js`**（願望 1）：L、M 兩個 10×10 方陣（附錄 A），點格子看 (L, M) 配對；
    「顯示 M 裡的 k」把一條截線標出來；可以改任一格，即時看是「列重複／行重複／配對重複」哪一項檢查失敗、衝突的格子在哪；重設。
  - `ac-steps`：搜尋程式三步（隨機拉丁方、列出截線、精確覆蓋挑 10 條）。
  - 實跑：`runs/search.json`（Python 搜尋，真實耗時與截線數）、`runs/verify.json`（驗證 L、M；改壞一格）、
    `runs/lean-check.json`（`unfold` 錯誤 → 改寫 → 迷你檢查 ACCEPTED；`diff` 看改了什麼）。
  - **自製 widget「讀 Lean 錯誤訊息」`errnote.js`**（願望 4）：紀錄原文 `error: Tactic 'unfold' failed to unfold 'S_mo_191593.Orthogonal'`
    與沙盒重現的訊息，點標亮的片段看「哪裡錯、為什麼、怎麼修」，切換修正前後的證明。
  - `ac-reveal`：「已經有 7 個 PR，還要上傳嗎？」
  - 提示詞卡片：步驟 3 解題。
- 測驗 5 題；動手練習：在自己的電腦用 Python 跑驗證、讓 AI 解釋一個錯誤訊息。

## 單元 5　上傳與追蹤：送出前審、送出後追（`submit-and-track`）

- 學習目標：用流程狀態機說出一題從領題到合併／退件／歸還的每個狀態；計算「更短證明」是否過 5% 與 20 字元門檻；
  上傳前審查 PR 草稿；送出後追蹤與處理退件。
- 互動：
  - **開場 widget「一題的一生」`lifecycle.js`**（願望 3）：狀態機（未領 → 已領 → 寫證明 → 本機檢查 → 送出 → PR 待審 → 合併／退件／歸還），
    按事件按鈕看狀態轉移、不合法的事件說明原因；底部顯示紀錄裡 mo-458116.R1.H1 走到哪一步（送出後等待檢查與合併）。
  - **自製 widget「更短證明計算器」`prooflen.js`**（願望 5）：貼上 Lean 證明，去掉註解與空白後計數；填原證明長度，
    即時顯示 5% 門檻與 20 字元門檻哪個比較嚴；滑桿看兩條門檻在原長度 400 字元處交會。預設載入紀錄的 105 vs 5016。
  - 實跑：`runs/prooflen.json`（Python 計算紀錄那份 105 字元證明、示範只差 15 字元的不合格例子）。
  - `decide.js`「PR 草稿審查」「送出之後」兩組（製作時拆成兩個，放在各自的段落）。
  - `ac-flow`：`tools/oma.sh submit` 之後發生的事（重跑檢查 → 推到 fork 的分支 → 開 PR → 審查 → 合併或退件留言）。
  - 提示詞卡片：步驟 4 上傳、步驟 5 追蹤。
- 測驗 5 題；動手練習＋全課的一頁檢查清單。

## 篇幅

每單元正文約 5000–8000 字元、2–4 個自製或共用 widget、1–3 份沙盒實跑紀錄、測驗 4–5 題、動手清單 5–7 項。
