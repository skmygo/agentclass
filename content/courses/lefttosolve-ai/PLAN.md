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

## 第 3 章　挑戰開放問題（2026-12-15 加深，願望 w2612151600497f9c）

- 受眾同全課（完全不會 Lean 的新手）。重點是簡單好懂：短句、先講結論、少術語，每單元讀完 10 分鐘內、2–3 個互動。
- **唯一事實來源**：擁有者附件 `open-challenge-facts.md`（2026-12-15 上午 10:14–11:31 的真實操作）。只用裡面的事實、數字、題號、時間；
  附件沒有的規則（例如「歸還不扣分」）不寫。前五個單元不動，只在 `submit-and-track` 結尾加一句連到本章。

### 單元 6　系統地圖：Left to Solve 有哪些東西（`system-map`，附件 A 節）

- 學習目標：說出五站（題庫 → 派題台領題（租約）→ AI 寫證明 → Lean 檢查器 → PR 排隊合併）；分清 known 與 open（成果稱呼、1.5 倍、「預期會失敗」、約每 5 題 1 題已解要 solved-elsewhere）；
  用拆解樹解釋「葉子全部證完原題才關閉、step 分數先保留（顯示 0）」；LTS Wiki 三用途；團隊角色。
- 互動：`ac-diagram` 五站圖（逐步點亮）；**自製 `kinds.js`** known／open 分類（第 1 輪審稿後取代 `ac-compare`）；**自製 `tree.js` 拆解樹**（葉子「證完了」／「再拆成兩題」，即時顯示還差幾片、解決前分數先保留、maxOpen=1 提示）；測驗 4 題；動手 5 項。
- 不重講安裝、送件：一句話連回單元 2–5。

### 單元 7　實戰紀錄：讓 AI 隊伍挑戰開放問題，為什麼這麼難（`open-attempt`，附件 B–F 節）

- 開頭 `key` 提示框直接講結論：沒解出、每週用量 9% → 12% 主動停損、為什麼停。
- 隊伍分工表（調度員／Fable 5.2 隊長／Opus 5.5 偵察員）與理由；調度員改的那一處；預算警報。
- 互動：**自製 `funnel.js` 漏斗**（C 節六輪＋停損，時間條看出平行、對數長條、用量量表；第 1 輪審稿後在第 2、4、6 輪與停損加「你會怎麼做？」先選再揭曉）；`ac-quiz` 「看起來簡單？其實是名題」4 題（D 節第 3、5 點，答案位置 1／2／0／1）；
  **自製 `seq.js` A261307 步進器**（先猜再跳、算下一項／連算 10 項／跳到下一個 0，零點清單標質數、有限對無限的比例條；掛載時和實跑紀錄逐行比對）。
- 沙盒實跑：`runs/a261307.json`（`python:3.12-slim`）：`a261307.py terms 25`、`a261307.py zeros 100000`。
- 結尾：F 節學到什麼、新手三個方向、動手 4 項、全課收束句「Lean 保證『對』，但不會讓題目變簡單；你的判斷（選題、查重、停損）才是最值錢的部分」。

## 新第 1 章　先認識 Lean（2026-12-15 加深，願望 w261215181416fede；放在最前面）

- 位置：整門課最前面的新章節 `lean-intro`（網站顯示為第 1 章，原本的「先懂分工」變第 2 章；課程與單元 id 都不變）。
- 受眾：完全沒聽過 Lean 的新手，可能會一點點 Python，也可能完全不會寫程式。目標是「有感覺」，不教 Lean 語法或 tactic 細節。
- **唯一事實來源**：擁有者附件 `lean-intro-facts.md`、`Intro.lean`、`Intro.out`、`intro.py`、`intro.py.out`（2026-12-15 真機）。附件沒寫的 Lean 歷史、功能、數字都不寫。

### 單元 1.1　Lean 是什麼：會改考卷的程式語言（`what-is-lean`，約 10 分鐘）

- 學習目標：一句話說出 Lean 是什麼（程式語言＋證明助理）；分清三層（算一個／抽查很多個／證明全部）；看懂 Lean 擋下錯誤的樣子與 `sorry`、`#print axioms` 兩條網站規則的由來；把 oeis-a004642 的一行敘述翻成白話。
- 開場一句定義＋一個比喻（Python 像計算機，Lean 像改考卷的老師），立刻進入互動。
- 互動：
  - **自製 `layers.js`「三層比較」**：三層分頁，每層先預測再揭曉；左右並排 Python 與 Lean 的程式碼（從 `assets/` 的原檔切行、行號一致）與沙盒實跑輸出；上方一條「檢查涵蓋範圍」數線（一個點 → 一百萬個 → 所有 n）；三層都答完出現總表。
  - **自製 `readline.js`「讀懂一行 Lean」**：真題敘述拆成 7 段可點的片段，逐段翻成中文，全部讀完後先選整句白話再揭曉。
  - **自製 `base3.js`「自己抽查」**：輸入 n 看 2ⁿ 的三進位（0 標亮）；先猜「16 到 2999 有沒有例外」，再在瀏覽器裡抽查一次，和沙盒 Python 的結果比對。結論回扣第 2 層「抽查不是證明」。
  - `ac-reveal` 兩個（decide 判定為假、omega 的反例線索）；`ac-run` 引用實跑；測驗 4 題（答案位置 1／0／2＋配對）；動手清單。
- 沙盒實跑：
  - `runs/lean.json`（ubuntu:24.04＋elan＋Lean v4.33.1，只有核心）：`lean --version`、前 5／8／13 行逐段檢查（結束碼 0）、整份 `Intro.lean`（輸出與附件 `Intro.out` 一字不差）、只留 `sorry` 的 `owe.lean`（warning、結束碼 0）。
  - `runs/python.json`（python:3.12-slim）：前 5／8／11 行、整份 `intro.py`（AssertionError）。
  - `runs/a004642.json`（python:3.12-slim）：2⁴、2¹⁵、2¹⁶ 的三進位；n < 3000 沒有 0 的只有 [0, 1, 2, 3, 4, 15]。
- 其他單元只改一處：`concepts` 開頭加一句連回本單元；`course.yaml` 的 description 提一句新章節。

## 新第 2 章　Mathlib 與證明工具（2026-12-16 加深，願望 w261216113444081b；接在「先認識 Lean」後面）

- 擁有者的願望：接著一個小章節，簡單介紹 Mathlib 的歷史、Lean 的 `omega` 是什麼，以及 Mathlib 能做更多基礎證明的工具（常用 tactic，給範例）。
- 位置：新章節 `lean-tools`，排在 `lean-intro` 之後、`basics` 之前；兩個短單元，各約 12–15 分鐘。受眾同第 1 章（完全不會 Lean 的新手），
  仍然不教「怎麼寫」，只教「看到這些名字知道在做什麼、看到失敗訊息知道是什麼意思」。
- **事實來源**：全部是本課沙盒的實跑（2026-12-16）。歷史日期與人數用 `git log` 從四個公開 repo（leanprover/lean4、leanprover-community/mathlib、
  mathlib4、lean-liquid）查出來；Mathlib 的規模用 `find`／`grep` 數；tactic 的成敗全部真的交給 Lean 4.36.0＋Mathlib v4.36.0 檢查。
  查不到紀錄的歷史（論文、獎項、人物軼事）不寫。

### 單元 2.1　Mathlib：大家一起蓋的數學定理庫（`mathlib`）

- 學習目標：說出 Mathlib 是什麼、為什麼題目離不開它；用時間軸講出它的來歷；會用名字猜定理在說什麼；知道 `exact?` 會找定理、不存在的名字會被 Lean 擋下。
- 互動：
  - 開場 `ac-terminal`（`runs/digits.json`）：同一行 `#eval Nat.digits 3 (2 ^ 16)`，沒有 Mathlib → `Unknown constant`；`import Mathlib` → 算出來；再用 `norm_num` 證「有 0」、讀進 oeis-a004642 的敘述（只有 `sorry` warning）。
  - **自製 `shelf.js`「Mathlib 書架」**：先猜大約幾個定理、哪一櫃最多，再看實跑數出來的長條；點書櫃看放在那裡的名定理（`#check` 原文＋檔案路徑）。
  - `ac-timeline` 歷史（每個日期都對到 `runs/history.json` 的 git 輸出）＋ `ac-reveal`（猜 2026 年有幾個人）＋兩張 `ac-chart`（每年貢獻者、每月移植 commit）。
  - **自製 `names.js`「定理名字解碼器」**：名字拆成零件（`add`、`comm`、`sq`、`nonneg`、`lt`、`of`…），先猜它說什麼，再看 `#check` 的真實輸出（只看最後冒號後面那段）。
  - `exact?` 實跑（`runs/search.json`）＋ `ac-reveal`：AI 編出不存在的名字 `square_nonneg` → `Unknown identifier`。
  - 測驗 4 題、動手 5 項。
- 實跑：`runs/digits.json`、`runs/shelf.json`、`runs/names.json`、`runs/search.json`（ubuntu:24.04＋elan＋Lean 4.36.0＋Mathlib v4.36.0，`lake exe cache get` 下載 9117 個預編譯檔）；
  `runs/history.json`（ubuntu:24.04＋git 2.43.0，`git clone --bare --filter=tree:0` 只抓 commit 紀錄）。

### 單元 2.2　omega 與常用 tactic：AI 證明裡的工具箱（`tactics`）

- 學習目標：說出 omega 會什麼、不會什麼；讀懂 omega 的反例線索，分辨「說法錯了」與「超出 omega 的能力」；認得 norm_num、simp、ring、linarith、nlinarith、positivity、decide 各管哪一類目標；跟著一份四行證明看懂每一行。
- 互動：
  - **自製 `omega.js`「omega 收不收？」**（開場）：六個敘述先猜收不收，再看實跑輸出；揭曉後切換「omega 看到的樣子」（x * x 變成新字母 a），並分類「說法錯了／超出 omega 的能力」。
  - **自製 `toolbox.js`「選對工具」**：7 個目標 × 8 個 tactic，每格都是實跑。讀者先勾「你猜哪幾個會收下」，再一次揭曉；點任一格看 Lean 的原文與耗時；下方總表隨答題填滿。
  - `ac-steps`「一份四行的證明」：`Solve.lean`（x + y = 10、x − y = 2 → x · y = 24），每一步嵌入「寫到這一行就交給 Lean」的實跑輸出；`ac-reveal` 把第 5 行寫錯會怎樣。
  - 速查表（tactic／管什麼／失敗時的訊息開頭，全部引用實跑原文）；測驗 5 題、動手 5 項。
- 實跑：`runs/omega.json`（6 步）、`runs/toolbox.json`（56 步）、`runs/steps.json`（7 步），環境同上。
- 第 1 章 `what-is-lean` 只改小結與詞彙表：連到本章。
- 第 1 輪審稿後（2026-12-16）：`mathlib` 加 `growth.js`（成長滑桿，取代人數圖表）、`decode.js`（換你拆）；`tactics` 加 `sees.js`（omega 看得懂嗎，取代對照表）、
  `fix.js`（修一修＋速查表）、hint 的 `ac-reveal`；`what-is-lean` 加「AI 悄悄改了題目」`swap.js`（Lean 4.36.0＋Mathlib 實跑）與 Python 改對再跑的 `ac-reveal`。

## 2026-12-18 加深（願望 w261218002929de9f）：兩個新單元＋編號整理

擁有者要求：事實只用附件（`lean-industry-facts.md`、`eng-example-facts.md`＋`Eng.lean`／`Eng.out`／`eng.py`／`eng.py.out`、`earn-points-facts.md`），
附件沒寫的公司、數字、年份都不寫；不寫任何人的帳號名稱、PR 編號、本機路徑或 IP。繁體中文、短句、先講結論；每個新單元 8～12 分鐘。

### 第 1 章新增　大公司怎麼用 Lean：讓重要程式不出錯（`lean-in-industry`，放在 `what-is-lean` 之後，約 11 分鐘）

- 學習目標：說出 AWS（Cedar、SampCert）、Microsoft（SymCrypt；Lean 出自 Microsoft Research）、Google DeepMind（AlphaProof；formal-conjectures）各用 Lean 做什麼；
  說出共同做法「規格 → 證明 → 測試補強」；看懂 Lean 指出權限錯在哪一個 case；解釋十萬次隨機測試都通過為什麼還可能有錯。
- 互動：
  - **自製 `cards.js` 公司卡片**（開場）：每張先猜一題（Cedar 模型比正式程式小約 10 倍／SymCrypt 用 Rust 寫／IMO 6 題解 4 題，答案位置 2／0／1），選了就翻面；
    背面三列「做了什麼／Lean 證明了什麼／為什麼重要」＋原文短引＋出處連結，口吻一律「據 X 公布」。三張都翻開後出現「共同點」。
  - `ac-timeline`「Lean 走進工程界」7 筆（全部來自附件的年份）。
  - `ac-diagram`（4 步逐步點亮）：寫規格 → Lean 證明 → 測試補強 → 發新版；`key` 提示框回扣第 1 單元的第 2、3 層。
  - **自製 `perm.js` 權限規則**：上線版／改版 V2／自己改刪除權限。前兩種先猜再看沙盒輸出（`head -n 24`、`head -n 33`）；改版的錯誤逐行翻白話。
    「自己改」可切換刪除那一欄（8 種組合，全部真的交給 Lean），每種先猜「收下／擋下」再看輸出；「誰都不能刪除」也收下，帶出「規格沒寫的，Lean 不替你檢查」。
  - **自製 `spotcheck.js` 抽查機**：先猜 eng.py 的範圍抓不抓得到錯 → 讀者在瀏覽器自己跑 10 萬次（可縮小範圍到 n ≤ 10）、看「i = n 的組數」→ 對照沙盒的 eng.py 與 boundary.py。
  - `ac-run`（整份 Eng.lean）＋`ac-reveal`（omega 的 `a ≥ 1` 線索）＋對照表＋`pitfall` 提示框。
  - 測驗 3 題（答案位置 1／0／2）、動手 6 項。
- 實跑（python:3.12-slim＋elan＋Lean v4.33.1；ubuntu:24.04 拉不到映像）：`runs/eng-lean.json`（版本、v1、v2、整份，整份輸出和附件 `Eng.out` 一字不差）、
  `runs/del.json`（8 種刪除權限組合）、`runs/eng-py.json`（Python 3.12.16：eng.py、boundary.py）。

### 第 5 章新增　怎麼拿分：我們實際跑了一輪（`earn-points`，放在 `open-attempt` 之後，約 11 分鐘）

- 學習目標：分清楚哪些做法有分、哪些是 0 分；看懂分數快照（step 中位數 1 分）；說出試過但拿不到分的路與「先偵察、設停止線」；知道「搬運開源證明」這條路停在哪裡、有什麼風險。
- 互動：
  - 開頭 `key` 提示框：分數只給第一個被合併的證明 → 找「沒人做、自己做得到」的那一片；到 2026-12-18 還沒拿到分。
  - **自製 `scorecard.js`「這樣做有沒有分？」**：8 種做法（更短證明、第一個合併、step 樹沒關、審查、敘述＋證明同批 48 小時、第二個送、只寫敘述、step 樹關閉），猜「有分／0 分」立刻揭曉理由與依據，全部答完出現兩欄整理。
  - `ac-reveal`（猜 step 的分數中位數）內含 `ac-chart`（2026-12-14 快照：known 35、open 45、step 1）。
  - 試過的路（表格 5 列）＋`ac-reveal`（wiki 誤判：比對只看前約一千字元）＋「先派便宜偵察、設停止線」提示框。
  - **自製 `trees.js`「一片關三棵樹」**：先猜證完共用的第一片會關閉幾棵（答案 3），再按按鈕看三棵一起關、題目頁分數合計 86（標明不是已拿到的分）。
  - **自製 `route.js` 路線圖**：9 站（找到 → 確認沒人做 → 搬運＋出處 → 本機檢查 → 申請例外 → 等核准 → 送出 → 排隊合併 → 發分），「等核准」標「目前在這裡」並附風險；
    「申請例外」那一站先問「你會怎麼做？」；可逐站播放。
  - 拿分前的檢查清單（附件第五節 8 點，可勾選）、測驗 4 題（答案位置 1／2／0／1）。
- 沒有沙盒實跑：內容都是網站與 GitHub 上的操作（要登入、會動到公開 repo），附件也沒有可重跑的指令輸出。

### 編號整理

- 各單元正文（含內嵌 JSON 的說明文字、frontmatter 的 prereqs）裡寫死的「單元 1～5」一律改成〈標題〉連結；`system-map` 的「前五個單元」改成「『先懂分工』『一題從頭到尾』兩章」，
  `open-attempt` 的「七個單元走下來」改成「整門課走下來」。其他文字不動。

## 第 6 章　AI 闖進數學的故事（2026-12-30 新增，放在最後）

擁有者要的是輕鬆的故事：中文網路的「眩暈癱坐」、數學家對 AI 的質疑與後來發生的事、AI 做數學的亂象。每個單元 10 分鐘內讀完，教的能力是「查證 AI 新聞」。

- 6.1 `dizzy-slump`　「眩暈癱坐」怎麼來、標題和原話差在哪、怎麼傳進數學圈；會請 AI 還原原話。
- 6.2 `ai-math-story`　1976 四色定理到 2026 黎曼猜想的時間軸；黎曼猜想在問什麼；三盞燈（電腦檢查過、有人看懂、主辦單位認可）。
- 6.3 `cant-do-list`　有日期的「AI 做不到」與後來的結果；公司為什麼解難題、哪些查得到原文、哪些是猜測；還成立的擔心（新手沒有題目練習）。
- 6.4 `math-news-mess`　四種亂象與雙方說法；Lean 擋得住什麼、擋不住什麼；讀新聞的五個問題。
