# 製作筆記：用 AI 在 Left to Solve 解數學題（新手入門）

給之後接手的 AI 看（不發布）。課綱見 `PLAN.md`。

## 受眾與核心訊息

- 完全不會 Lean、也不打算學 Lean 語法的新手；把操作交給 Claude Code，自己只判斷與喊停。
- 全課反覆出現的一句話：**你負責判斷，AI 負責操作；Lean 檢查器讓 AI 騙不了人。**
- 不教 Lean 語法。出現 Lean 程式碼時只教「看哪裡、判斷什麼」。

## 事實來源（重要）

- 唯一事實來源是擁有者 2026-12-14 的真機實作紀錄（願望 w2612141702339b57 附錄 A、B）。數字只能用紀錄裡的：
  3 萬題、20 GB（官方 10 GB；repo＋快取 17 GB、工具鏈 2.9 GB）、約 25 分鐘安裝、fork 約 15 分鐘、6.9 萬個證明檔、8690 個 Mathlib 預編譯檔、
  227 題、mo-191593 的 7 個 PR、mo-194961 的 11 個 PR、4315 個 step、41 個更短證明候選、約 2 萬個待審、5–11 次重複送件、
  800 條截線、1 分 45 秒、8.6 秒、5016 → 105 字元、14 秒、+2 −149 行。
- fork／clone／`tools/oma.sh setup`／`check`／`submit`／領題／送 PR **沒有在沙盒重跑**（20 GB、要登入、會在公開 repo 開 PR）。
  這些內容一律標「2026-12-14 實作紀錄」，用文字、表格、時間軸、情境卡呈現，**不放進 `<ac-run>`／`<ac-terminal>`**。
- PR https://github.com/lefttosolve2/open-math-agents/pull/293031 製作時仍在審查：全課一律寫「送出後等待檢查與合併」。
  之後若合併或退件，要改的地方：`submit-and-track/unit.md`（「一題的一生」說明、ac-flow 最後一則、情境、測驗第 4 題）、
  `submit-and-track/widgets/lifecycle.js` 的 `RECORD_END` 與紀錄重播。
- 擁有者的 GitHub 帳號名稱不寫進課程（用「你的帳號」）。
- **第 3 章（`system-map`、`open-attempt`）的事實來源是另一份附件**：2026-12-15 上午 10:14–11:31 的「讓 AI 隊伍挑戰開放問題」紀錄
  （願望 w2612151600497f9c 的 `open-challenge-facts.md`）。只能用其中的數字：42,821／14,175 題、1,472、335＋8、3,990／3,989、383／373／10／3、
  8–12 個重複 PR、3,357／1,195、398／約 110／約 90 片、1,200／454、約 610 個敘述 PR、約 2 萬待審、9% → 12%、50% 上限、46% 警報、
  <1%、5·10¹³、3·10⁷、30 個起點、2·10⁶、約 3 分鐘、約每 5 題 1 題已解、1.5 倍。
  擁有者特別要求：附件沒寫的規則不要寫（例如「歸還不扣分」在第 3 章一律不提；前面單元原本就有的不動）。不寫任何其他網站使用者的 GitHub 帳號。
- 第 3 章與前面單元的說法差異：單元 1／3 的題目表把「更短證明」當一類、沒有 formalize；`system-map` 改照網站的 kind 列五種（warmup／known／open／step／formalize），
  並在頁面上說明「單元 1 是從新手能不能做來分」。known 的說法：單元 1 寫「多半要形式化整篇論文，很難」，`system-map` 依附件寫「官方說大部分 Lean 證明來自這裡」。
- `https://lefttosolve.com/p/mo-191593/agent.txt` 在 2026-12-14 有 `STEP 0: CHECK THAT IT IS NOT ALREADY SOLVED` 與
  `THE EXACT LEAN TARGET` 兩節（單元 1 的動手練習引用）；網站改版時要更新那兩項。

## 實跑環境（sbx 沙盒）

| 紀錄 | 映像 | 工具 | 內容 |
|---|---|---|---|
| `concepts/runs/verdicts.json` | ubuntu:24.04 | Lean 4.36.0 | 迷你檢查器判四份證明（good／sorry／native／wrong） |
| `concepts/runs/lean-raw.json` | ubuntu:24.04 | Lean 4.36.0 | 只看 `lean` 結束碼會被騙；`#print axioms` 才看到 `sorryAx` |
| `setup/runs/elan-install.json` | ubuntu:24.04 | elan 4.5.0、Lean 4.36.0 | 安裝 elan、第一次 `lean --version` 才下載、工具鏈 3.1G |
| `setup/runs/git-identity.json` | ubuntu:24.04 | git 2.43.0 | 只在 repo 內設定 noreply 信箱、全域沒設定、commit 公開什麼、沒設定時 git 拒絕 |
| `setup/runs/git-global.json` | ubuntu:24.04 | git 2.43.0 | （子代理錄）AI 誤用 `--global` 蓋掉公司信箱的後果與還原 |
| `solve-and-check/runs/search.json` | python:3.12-slim | Python 3.12.16 | `mols10.py` 從零找正交拉丁方：試 8 個 L、63.5 秒 |
| `solve-and-check/runs/verify.json` | python:3.12-slim | Python 3.12.16 | 驗證附錄 L、M；改壞 M[0][0]；對調 M 兩列 |
| `solve-and-check/runs/lean-check.json` | ubuntu:24.04 | Lean 4.36.0 | `unfold` 錯誤 → diff → ACCEPTED |
| `submit-and-track/runs/prooflen.json` | python:3.12-slim | Python 3.12.16 | 更短證明長度：105 vs 5016、加註解仍 105、兩個不合格的例子 |
| `open-attempt/runs/a261307.json` | python:3.12-slim | Python 3.12.16 | `a261307.py terms 25`（前 25 步）、`zeros 100000`（零點 n=2、23、113、899、6973、55633；n>2 的 7n+6 全是質數） |

- Lean 檔是**本課自寫的簡化陳述**（`namespace Demo`，`IsLatin`／`Orthogonal` 用 `Fin 10 → Fin 10 → Nat`），和題庫原檔
  （值是 `Fin 10`、名稱在 `OMA.S_mo_191593`）不同，頁面上都有說明。沙盒的錯誤訊息用反引號（Lean 4.36.0），紀錄原文用單引號，兩者都呈現。
- 迷你檢查器 `minicheck.sh` 是本課自製（關卡 1：`lean` 結束碼；關卡 2：`#print axioms` 只允許 propext、Classical.choice、Quot.sound），
  每次出現都標明不是官方 `tools/oma.sh check`。Lean 4.36.0 的 `native_decide` 會產生 `…native_decide.ax_1_1` 這類輔助公理，所以被關卡 2 擋下。
- 腳本與資料複製在各單元的 `assets/`（讀者可下載）：concepts（minicheck.sh、四個 .lean）、solve-and-check（mols10.py、verify.py、squares.json、try1/try2.lean、minicheck.sh）、
  submit-and-track（prooflen.py、short.lean）。改 assets 時要和 runs 的輸出一致（runs 不能改，只能重錄）。
- 重錄 Lean：`sbx up lean --image ubuntu:24.04`，`apt-get install curl git`，`curl … elan-init.sh` → `sh elan-init.sh -y --default-toolchain stable`；
  `sbx record-env` 要寫完整路徑 `/root/.elan/bin/lean --version`（record-env 不是 login shell）。

## 單元與互動的設計意圖

共用（`_shared/`）：
- `promptcard.js`：提示詞卡片。讀者填的值（handle、problem、pr、folder）存在 `localStorage` 的 `ac:lefttosolve-ai:vars`，**全課共用**
  （setup 的 `identity.js` 也會寫入 handle）。改這個鍵名要兩邊一起改。
- `decide.js`：情境判斷（先選再揭曉、計分、進度點）。用在 concepts（誰來做）、setup（該不該喊停）、pick-problem（選題 7 情境，主力）、
  submit-and-track（PR 草稿審查、送出後兩組）。只有紀錄裡真的發生的情境 `source` 寫「2026-12-14 實作紀錄」，其餘標「練習情境」。

各單元：
1. `concepts`：開場 `verdict.js`（四份證明先猜收不收；判決與兩道關卡從 `runs/verdicts.json` 解析，畫面和紀錄必然一致）；
   兩道關卡＋`ac-reveal`（只看結束碼會被騙）；`ac-diagram` 一題會經過哪些地方（逐步點亮）；五種題目表；`decide.js` 誰來做（8 情境）。
   原本規劃在這裡的硬碟圖表移到 setup。
2. `setup`：開場 `ac-terminal` 沙盒裝 Lean；三件親自做的事（tabs）；`identity.js`（noreply 信箱產生、範圍切換、信箱檢查）；git 實跑；
   安裝時間軸、硬碟圖表；`decide.js` 該不該喊停；安裝提示詞卡。
3. `pick-problem`：開場 `decide.js`（紀錄 7 個情境）；租約 `ac-flow`；`dupcheck.js`（題號 → GitHub 搜尋字串／連結／`gh` 指令＋判讀）；PR 數圖表、時間軸；兩張提示詞卡。沒有沙盒實跑（選題要連網站與 GitHub）。
4. `solve-and-check`：開場 `latin.js`（擁有者點名：點格子看配對、疊起來看、截線模式、改格子看哪項檢查失敗、兩個「故意改壞」對照實跑）；
   `ac-steps` 搜尋演算法；搜尋與驗證實跑；`errnote.js`（擁有者點名：紀錄原文與沙盒重現的錯誤訊息逐片段標註「哪裡錯／為什麼／怎麼修」、修正前後切換）；Lean 實跑；filetree。
5. `submit-and-track`：開場 `lifecycle.js`（擁有者點名：狀態機，紀錄重播停在 PR 待審）；`prooflen.js`（擁有者點名：去註解與空白計數、5% 與 20 字元門檻、400 字元交會圖）；
   長度實跑；送出前審查表＋情境；submit `ac-flow`；兩張提示詞卡；全課一頁檢查清單。

第 3 章（2026-12-15 加深）：
6. `system-map`：`ac-diagram` 只畫五站主線（題庫 → 派題台 → AI → Lean 檢查器 → PR），不畫 Wiki 回流（第 1 輪審稿：加了 wiki 邊後靜態圖的「送 PR」標籤被蓋掉）；
   派題台的 detail 連回單元 3。**`kinds.js`「known 還是 open？」分類**：六句官方／網站說法（內嵌 JSON），按 known／open 立刻揭曉並附原文，全部分完顯示兩欄整理（取代原本的 `ac-compare`）。
   **`tree.js` 拆解樹**：葉子「證完了」「再拆成兩題」（最多 3 層、15 個節點），摘要顯示還差幾片葉子；原題沒解決前，每個 step 顯示「分數：先保留（顯示 0）」。
   **原題解決後不顯示分數**：附件沒寫解決後怎麼計分（第 1 輪審稿的 major），不要再加回「不再保留」之類的說法。只差一片時顯示 frontier／maxOpen=1 的說明。
   團隊角色表把網站的五個角色對到下一單元的隊伍（lead＋splitter＝Fable、scout＋checker＝Opus、helper 這次沒有單獨指定）。測驗 4 題、動手 5 項。
7. `open-attempt`：開頭 `key` 提示框直接講結論；**`funnel.js` 漏斗**：資料全部在 `<ac-widget>` 內嵌 JSON（附件 C 節）；
   第 2、4、6 輪與最後的停損有 `ask`（「你會怎麼做？」先選再揭曉「隊伍當時」），上方顯示和隊伍一致幾次；自動播放碰到沒回答的題會停下。
   時間條依實際時間定位（第 2、3 輪重疊＝平行）、長條用對數比例、停損步是用量量表（9% → 12%、50% 紅線）。
   六個原因每個只留一句＋一個例子，其餘例子與名題的白話解釋收在「更多例子」收合提示框。
   `famous-quiz`（4 題，答案位置 1／2／0／1；Q2、Q3 改成要推理的情境題）。
   **`seq.js` A261307 步進器**：先選猜測（不猜不能「跳到下一個 0」），碰到 n>2 的零點後揭曉「目前看到的數值」和猜測一不一致（開放問題沒有標準答案，不說誰對）；
   最下面的對數比例條對照「你算到的 n／沙盒 10⁵／偵察員約 5·10¹³／所有 n」。掛載時和 `runs/a261307.json` 逐行比對（輸出格式改了要一起改 `TERM` 正規式）。
   `ac-run` 的 focus 用從行首開始的正規式，手機上不會把行首的 `n=…` 捲出畫面。
   「學到什麼」只留「先查再做」「停損是能力」兩點（其他兩點分別在分工段與最後一句話）。

## 已知限制

- 手機（390px）上頁首的單元目標框較高，第一個互動落在第一個畫面下方（頁面範本的版面，不是課程內容）。
- `prooflen.js` 與 `prooflen.py` 的計算是本課依紀錄規則（不算註解與空白、短 5% 且短 20 字元）做的示意；官方以 `tools/oma.sh check` 的 `shorter <新> <舊>` 為準。
  Lean 字串裡的 `--` 會被誤判成註解（證明裡很少見）。
- `lifecycle.js` 的狀態圖是概念模型；「退件後租約是否還在」紀錄沒寫，圖上只畫「修正後重送」與「歸還」兩條路。

## 還能加深的方向

- 第 3 章：等擁有者再有紀錄時，補「盯新題」的實際做法（新敘述合併後怎麼最快發現）、known 題完整走一次的經過。
- `open-attempt`：把 A261307 的 7 換成 1 到 12 的同一族數列（附件說同一族只在第一個零點出現過合數）。**第 1 輪審稿建議過，但沒做**：
  附件沒寫清楚「把 7 換成 c」後另一個常數怎麼變（c·n+6 還是 c·n+(c−1)），用猜的定義去實跑會補上附件沒有的事實。擁有者提供完整定義後再做。

- PR 293031 有結果後，補上真實的合併或退件經過（退件留言的樣子、怎麼判斷能不能修）。
- 加一個單元：攻一題真正的 step 題（幾小時）的節奏，什麼時候該 release。
- 用 sbx 錄一份 Mathlib 版的檢查（需要下載 Mathlib 快取，數 GB），讓簡化陳述與題庫原檔一致。
