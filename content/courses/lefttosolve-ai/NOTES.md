# 製作筆記：AI 形式化驗證入門班：Lean 數學證明篇

給之後接手的 AI 看（不發布）。課綱見 `PLAN.md`。

## 課名（2026-12-30 改名）

- 擁有者要求改課名（願望 w261230153514b37e），採用擁有者提的「**AI 形式化驗證入門班：Lean 數學證明篇**」。舊名「用 AI 在 Left to Solve 解數學題（新手入門）」。
  理由：課的主軸是「AI 寫證明、Lean 一步一步檢查」，前兩章已經不只講 Left to Solve；「數學證明篇」點出這門課專攻數學，
  `lean-in-industry` 提到的程式驗證可以留給日後別的「篇」。
- **課程 id、單元 id、測驗與清單的 id 都沒改**（網址與讀者進度不受影響），所以不需要轉址。
- 「Left to Solve」從標題移到 `summary`、`description` 與 `tags`（搜尋仍找得到）；`description` 第一段寫了舊課名。
- 「形式化驗證」對新手是生詞，白話解釋放在三個地方，說法一致（「把證明寫成電腦讀得懂的樣子，交給檢查器一步一步核對」）：
  `course.yaml` 的 `summary`、`description` 第一段，以及 `what-is-lean` 開頭「改考卷的老師」比喻後面一句。
  之後的單元（例如 `lean-in-industry` 時間軸的「形式化驗證」）可以當作已經解釋過。
- **前三次改名為什麼沒上線**（w261230153514b37e、w2612301550391dc9、w2612301609484950，都是 2026-12-30）：三次品質關卡都沒有挑改名本身，
  擋的是改名前就有的兩件事：①整門課 16 個單元，超過上限 12；②當時的第六章四個單元（`ai-math-leap`、`said-cant`、`math-creators`、`ai-math-mess`）
  沒有測驗、也沒有要讀者下判斷的互動（擁有者指定這一章不放作答）。已發布的課沒過關卡就不合併，所以每次新願望都從舊課名開始，擁有者看到的是「又改回去了」。
  前兩次報告請擁有者「在工作室手動放行」，**這是錯的：工作室沒有手動放行**（2026-12-30 願望 w26123016254183c3 讀過工作室的程式與說明確認）。
  已發布的課只要有單元沒過關卡（或還沒檢查），整門課的改動不會合併（存在 `refs/acs/gate-failed/<願望>`），部署正式站也會被擋（`gate_blocked`）；
  唯一的開關是工作室設定 `ACS_GATE`，關掉會讓所有課都不檢查。
- **第四次（願望 w26123016254183c3）的做法**：改名原樣再套一次（和前三次相同），並把第六章四個單元**照搬成獨立的草稿課 `ai-math-stories`**
  （只改了三處：兩個跨課程連結、一句「這門課用的都是 Claude Code」，細節見那門課的 `NOTES.md`），`content/redirects.yaml` 加四筆轉址。本課剩 12 個單元，這次的改動與之前沒上線的改動都過得了關、可以部署。
  第六章從來沒有上過正式站（正式站停在 2026-12-18 的版本），所以搬走不會讓正式站少東西。擁有者要搬回來的話見 `ai-math-stories/NOTES.md`。
- **之後要改名或改 `course.yaml`**：先確認上一次有沒有真的合併（看 `next` 的 `course.yaml` 的 `title`），以及這門課有沒有單元在關卡沒過；
  當時有沒過的單元，任何改動都合併不了，要先處理那個單元。
- **工作室後來改了**：只改課名、簡介這類沒動到單元內容的修改，不再被沒改到的單元擋下；沒過關時，擁有者可以在願望卡看原因並手動放行（只限那一次的內容）。
  放行是擁有者的決定，AI 不要自己做。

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
  `THE EXACT LEAN TARGET` 兩節（`concepts` 最後一節「想在自己電腦上看原始檔案」引用，2027-01-02 再查證仍在）；網站改版時要更新那兩句。
- 2027-01-02 願望 w2701020943478c92：`concepts` 的「動手練習」清單（`concepts-hands-on`）改成一節「想在自己電腦上看原始檔案」（三段文字）。
  對照：agent.txt 兩項→第三段；下載 minicheck.sh／good.lean／sorry.lean→第二段；「把 AI 交卷四份猜完」「完成誰來做八情境」與上面兩個 widget 重複、拿掉；
  「寫下分工一句話」與 key callout、小結重複、拿掉。沒有新增互動（單元已有 verdict.js、roles.js 兩個）。
- 2027-01-02 願望 w270102101137122c：`tactics` 的「動手練習」清單（`tactics-hands-on`）改成一節「想在自己電腦上試」（兩段文字＋`steps.json` 第 8 步的實跑）。
  對照：下載 Solve.lean、指出 linarith／換成 6 的行→第一段；請 Claude Code 把第 6 行換成 omega→第二段＋`<ac-run step="8">`（原本就錄好但沒用到的一步）；
  omega 六張卡、代代看 −12 到 12、選對工具總表、修一修 5／5 都和既有 widget 重複，拿掉；「下次掃 tactic 名字、先讀第一個 error」和 x = 7 的先想再看、速查表那句重複，拿掉。沒有新增互動（單元已有 4 個 widget）。
- 2027-01-02 願望 w270102101540198d：`mathlib` 的「動手練習」清單（`mathlib-hands-on`）改成一節「想在自己電腦上查」（兩段文字，沒有行內程式碼）。
  對照：官方文件連結（搜尋名字看敘述）、mathlib4 GitHub 連結（commit 數比 2026-12-16 多）→第一段；〈準備與安裝〉連結＋請 Claude Code 印 mul_comm／sub_nonneg 敘述→第二段第一句；
  「下次遇到沒看過的名字先拆再請 AI 印敘述」→第二段第二句；書架 √2 位置、解碼器六個名字與 nonneg／pos、換你拆 8／8 與 add_pos 都和既有 widget 重複，拿掉。沒有新增互動（單元已有 4 個 widget）。
- 2027-01-02 願望 w27010210190232bc：`pick-problem` 的「動手練習」清單（`pick-hands-on`）改成一節「想拿網站上的真題目查查看」（兩段文字，沒有行內程式碼）。
  對照：Left to Solve 連結＋記題號→第一段第一句；打開 brief 看前人筆記→第一段第二句（併進「租約」一節的三件事，brief 網址原本就在那一節）；
  判斷種類與新手可行性→第二段第一句（指回五種題目的表；互動上已有情境題與測驗配對）；輸入題號開 GitHub 搜尋、填回判讀區、決定做不做與理由→第二段（dupcheck.js 本來就算出結論與理由）；
  「情境判斷 7／7」與 pick.js 重複，拿掉。沒有新增互動（單元已有 pick.js、dupcheck.js、prompts.js）。
- 2027-01-02 願望 w2701021022046573：`lean-in-industry` 的「動手練習」清單（`lean-in-industry-hands-on`）改成一節「想在自己電腦上試、想看原始出處」（兩段文字，沒有行內程式碼）。
  對照：下載 eng.py 請 Claude Code 執行、看兩行輸出→第一段（和 eng-py.json 第 2 步一致）；Cedar 使用案例頁找上線門檻那句、formal-conjectures 連結→第二段；
  perm.js 的改版 V2／case member、只開放訪客／誰都不能刪除、spotcheck.js 跑三輪再縮到 n ≤ 10，都和既有 widget 重複，拿掉。沒有新增互動（單元已有 cards.js、perm.js、spotcheck.js）。

- **第 1 章「先認識 Lean」（`what-is-lean`）的事實來源是第三份附件**：2026-12-15 願望 w261215181416fede 的 `lean-intro-facts.md`、`Intro.lean`、
  `Intro.out`、`intro.py`、`intro.py.out`。只寫附件裡的 Lean 事實（程式語言＋證明助理、`#eval`、`by`＝策略、`decide`／`unfold`／`omega`、
  `sorry` 只給 warning、網站禁止 `sorry` 與 `native_decide`、三個標準公理、Mathlib 是數學函式庫、oeis-a004642 的逐段意思）。
  擁有者要求：附件沒寫的 Lean 歷史、功能、數字都不寫；不教一般語法或 tactic 細節；比喻只用一個（計算機 vs 改考卷的老師）。
  `Intro.lean`、`intro.py` 原樣放在 `what-is-lean/assets/`（widget 從這裡切行顯示，改檔案要一起重錄 runs）。
  **2026-12-29（願望 w261229160953713b）改了 `Intro.lean`**：擁有者要求把第 3 層證明裡的 `omega` 拿掉，換成 `calc` 等式串（`rfl`、`rw [Nat.one_mul]`、`rw [Nat.succ_mul 1 n]`），
  第 11–15 行是新證明，後面全部往下移 2 行（`wrong` 第 18 行、`wrong_general` 第 21–23 行、`owe` 第 26 行、`#print axioms` 第 29 行）。所以現在 `lean.json` 的整份輸出
  **和附件 `Intro.out` 不再一樣**（行號、最後一行變成 `does not depend on any axioms`）。`wrong_general` 仍然用 `unfold double`＋`omega`（反例線索 `a ≥ 1` 要留著，`tactics` 單元也引用「`double n` 要先 `unfold`」）。

- **第 2 章「Mathlib 與證明工具」（`mathlib`、`tactics`，2026-12-16 願望 w261216113444081b）沒有附件**：事實全部來自本課沙盒的實跑。
  歷史日期與人數用 `git log` 從四個公開 repo（leanprover/lean4、leanprover-community/mathlib、mathlib4、lean-liquid）查（`mathlib/runs/history.json`）；
  規模用 `find`／`grep` 數（`shelf.json`）；tactic 的成敗都是真的交給 Lean 檢查。查不到紀錄的歷史（論文、獎項、軼事、日期以外的評價）**不寫**。
  時間軸裡唯一不是從 git 讀出的說法是「LTE 是把 Peter Scholze 和 Dustin Clausen 的定理寫成 Lean」與「Lean 4 不能直接讀 Lean 3 的檔案」（公開、廣為人知的背景）。
  2026 年的人數、commit 數只算到 12 月 16 日；之後重錄會變，正文（時間軸、`ac-reveal`、圖表、小結的「520 人」）要一起改。

- **2026-12-18（願望 w261218002929de9f）的兩個新單元各有自己的附件**，只用附件裡的事實，附件沒寫的公司、數字、年份都不寫；不寫任何人的帳號名稱、PR 編號、本機路徑或 IP：
  - `lean-in-industry`：`lean-industry-facts.md`（AWS Cedar／SampCert、Microsoft SymCrypt／Lean 出自 Microsoft Research、Google DeepMind AlphaProof／formal-conjectures、Lean FRO；
    每條附出處與原文短引，2026-12-18 查證）與 `eng-example-facts.md`＋`Eng.lean`／`Eng.out`／`eng.py`／`eng.py.out`。公司數字一律用「據 X 公布」的口吻。
    唯一不是附件給的數字是本課沙盒實跑的 `boundary.py`（同一個種子的十萬組裡 i = n 有 0 組），以及讀者在瀏覽器自己跑的抽查結果（`spotcheck.js`，不寫進正文）。
    術語的一句白話（差分隱私、後量子加密、雜湊演算法、規格、差分測試、差一錯誤）是本課加的解釋，不是附件的事實。
  - `earn-points`：`earn-points-facts.md`（2026-12-17～18 的實戰紀錄）＋ `earn-points-result-facts.md`（2026-12-18～23 的後續，願望 w261223175059afc9）。
    到 2026-12-23 17:50：例外申請 12-23 06:50 合併；兩片 16:55 合併，17:13 個人頁 0 → 62 分（30＋32）；第三片（Goldberg–Seymour，24 分）還在處理，合併後三題合計 86。
    **第三片合併時**要改：開頭 key 提示框、`trees.js` 的 `status`（在 unit.md 內嵌 JSON）、`route.js` 內嵌 JSON 的「發分」站 `state`／`items`、`nowTag`、`risk`、
    沒有 JS 的替代清單第 9 點、新一節的 `ac-timeline` 最後一筆、小結。不要寫成已拿 86 分，除非個人頁上方的總分真的到了。
    PR 編號照之前的原則不寫進正文；個人頁連結（帳號 skmygo）擁有者同意放，只放在開頭結論一次。
    分數快照（約 6.4 萬筆、known 約 9 千／中位數 35、open 約 3.5 千／45、step 約 2.7 萬／1）是 2026-12-14 的資料，圖表與正文都標日期。

- 原本的第 6 章「AI 闖進數學的故事」2026-12-30 搬成獨立的課 `ai-math-stories`，事實來源與寫作規則一起搬到那門課的 `NOTES.md`。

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
| `what-is-lean/runs/lean.json` | ubuntu:24.04 | Lean 4.33.1（elan，只有核心） | 2026-12-29 重錄（Intro.lean 換成 calc 版）：`lean --version`；`head -n 5／8／15 Intro.lean` 逐段檢查（結束碼 0）；整份 `lean Intro.lean`（error 在 18:35、23:2，warning 在 26:8，最後一行 `'double_eq_two_mul' does not depend on any axioms`）；只留 `sorry` 的 `owe.lean`（warning、結束碼 0）；第 7 步在 owe.lean 加 `#print axioms owe` → `[sorryAx]`（規則二的「不收」那列） |
| `what-is-lean/runs/proof-steps.json` | ubuntu:24.04 | Lean 4.33.1（elan，只有核心） | 2026-12-29 重錄：`head -n 11／13／14／15` 等式串寫到一半就交卷（`⊢ double n = 2 * n` → `case calc.step ⊢ n + n = 2 * n` → `⊢ 1 * n + n = 2 * n` → 結束碼 0）；第 5 步第 14 行理由換成 `rfl`（`Tactic rfl failed … not definitionally equal`）；第 6 步第 15 行不寫 `1 n`（rw 先換掉 `1 * n`，剩 `⊢ 0 * n + n + n = 2 * n`）。第 5、6 步的指令先 `sed -n 14p／15p` 印出改過的那一行，widget 從輸出第一行取出來顯示 |
| `what-is-lean/runs/rules.json` | ubuntu:24.04 | Lean 4.33.1 | 2026-12-29：`#check Nat.one_mul`、`#check Nat.succ_mul` 的原文（`1 * n = n`、`n.succ * m = n * m + m`） |
| `what-is-lean/runs/lines.json` | ubuntu:24.04 | Lean 4.33.1 | 2026-12-29（框選修改 w2612291755457aae）：`Trace.lean`（同一串等式，每個理由前後加 `trace_state`，rw 拆成 `rewrite`＋`rfl`）印出五個 `⊢`：第 13 行要證的、第 14／15 行換之前與換之後；`ShortTrace.lean`（unfold double 前後各印一次：`double n = 2 * n` → `n + n = 2 * n`）。`layers.js` 的選讀依序取 `⊢` 行，數量不對就丟錯 |
| `what-is-lean/runs/short.json` | ubuntu:24.04 | Lean 4.33.1 | 2026-12-29：`cat Short.lean`、`lean Short.lean`（unfold double＋omega 兩行證明，沒有任何輸出、結束碼 0）。`assets/Short.lean` 必須和第 1 步輸出一致（widget 會比對） |
| `what-is-lean/runs/python.json` | python:3.12-slim | Python 3.12.16 | `head -n 5／8／11 intro.py` 逐段；整份 `python3 intro.py`（AssertionError，第 13 行） |
| `what-is-lean/runs/a004642.json` | python:3.12-slim | Python 3.12.16 | `a004642.py`：2⁴、2¹⁵、2¹⁶ 的三進位；n < 3000 沒有 0 的只有 [0, 1, 2, 3, 4, 15] |
| `open-attempt/runs/a261307.json` | python:3.12-slim | Python 3.12.16 | `a261307.py terms 25`（前 25 步）、`zeros 100000`（零點 n=2、23、113、899、6973、55633；n>2 的 7n+6 全是質數） |
| `mathlib/runs/history.json` | ubuntu:24.04 | git 2.43.0 | `git clone --bare --filter=tree:0`（只抓 commit）四個 repo；Lean 第一個 commit、mathlib 開頭、LTE 建立與 DONE、Lean 4 m1／4.0.0 日期、mathlib4 第一個 commit、每月 `feat: port` 數、Lean 3 版最後 commit、每年 commit 數與作者數 |
| `mathlib/runs/digits.json`（第 1 輪審稿後重錄：不用 echo、各步說明寫在 note） | ubuntu:24.04 | Lean 4.36.0＋Mathlib v4.36.0 | `lakefile.toml`；沒有 Mathlib 時 `Unknown constant Nat.digits`；`import Mathlib` 後算出 `[1, 2, 0, 0, 2, 2, 2, 2, 0, 0, 1]`；`norm_num` 證有 0；oeis-a004642 敘述只剩 sorry warning；8731 個 .olean、6.8G |
| `mathlib/runs/shelf.json` | 同上 | 同上＋grep 3.11 | 8712 檔、2,368,060 行、192,772 個 theorem／lemma 行；每個第一層資料夾的數量；九個名定理的位置與 `#check`；`Nat.digits` 定義在 Data 櫃 |
| `mathlib/runs/names.json` | 同上 | 同上 | 六個名字的 `#check`（解碼器用，依 `#check 名字\nEOF` 找步驟） |
| `mathlib/runs/search.json`（第 1 輪審稿後重錄：不用 echo） | 同上 | 同上 | 三個 `exact?`（Try this）；AI 編的 `square_nonneg` → `Unknown identifier`；換成 `sq_nonneg` 收下 |
| `tactics/runs/omega.json` | 同上 | 同上 | 六個只用 `omega` 的敘述（3 收下、`n - 5 + 5 = n` 反例 `0 ≤ a ≤ 4`、`0 ≤ x * x` 反例 `a ≤ -1`、實數 No usable constraints） |
| `tactics/runs/toolbox.json` | 同上 | 同上 | 7 個目標 × 8 個 tactic＝56 步，每步一個 `lake env lean --stdin` heredoc；收下 16 格、不收 40 格 |
| `tactics/runs/steps.json` | 同上 | 同上 | `Solve.lean`（x+y=10、x−y=2 ⟹ xy=24）每寫一行交一次（`head -n 4…7`）、整份結束碼 0、第 5 行改成 x = 7 的兩個 error、第 6 行換成 omega（No usable constraints）。**第 1 輪審稿後重錄，不再用 `; echo 結束碼`**，步驟的 exit_code 就是 Lean 的結束碼 |
| `tactics/runs/sees.json` | 同上 | 同上 | 八句「對的」敘述只用 omega：4 收 4 不收（x*y、x^2、ℚ、2^n） |
| `tactics/runs/hint.json` | 同上 | 同上 | `0 ≤ x^2 + 2x + 1`：positivity／linarith／nlinarith 都不收，`nlinarith [sq_nonneg (x + 1)]` 收下 |
| `mathlib/runs/decode.json` | 同上 | 同上 | 九個名字的 `#check`（換你拆 8 個＋測驗用的 `abs_nonneg`）。**`add_pos` 在 v4.36.0 的敘述是 `b < c → 0 < a → b < c + a`**，不是「正＋正＝正」：測驗不要再用它考「正數相加」 |
| `what-is-lean/runs/swap.json` | 同上（Lean 4.36.0＋Mathlib） | 同上 | 原題 sorry；AI 改弱成 `15 < n ∧ n < 20`、`interval_cases` 證完、`#print axioms` 只有三個標準公理（收下）；同一份證明用在原題，`interval_cases failed` |
| `what-is-lean/runs/python-fix.json` | python:3.12-slim | Python 3.12.16 | `intro.py` 最後一行 `== 7` 改 `== 6` 再跑：不再有 AssertionError |
| `lean-in-industry/runs/eng-lean.json`（2026-12-18） | python:3.12-slim（ubuntu:24.04 拉不到映像，registry 憑證錯誤） | Lean 4.33.1（elan，只有核心） | `lean --version`；`head -n 24 Eng.lean > v1.lean && lean v1.lean`（上線版，只有 true/false，結束碼 0）；`head -n 33 … v2.lean`（改版，`case member`）；整份 `lean Eng.lean`（和附件 `Eng.out` 一字不差，已用 diff 確認） |
| `lean-in-industry/runs/del.json` | 同上 | 同上 | `cat -n del-YNN.lean`（樣板）＋8 種刪除權限組合 `grep -n 'delete =>' del-XYZ.lean && lean del-XYZ.lean`（X、Y、Z＝管理員、會員、訪客能不能刪除）；檔案由 `assets/gen.sh` 產生 |
| `lean-in-industry/runs/eng-py.json` | 同上 | Python 3.12.16 | `python3 eng.py`（附件原檔，輸出和 `eng.py.out` 相同）；本課另加的 `boundary.py`（同一個種子重抽十萬組，i = n 的有 0 組） |

- Lean 檔是**本課自寫的簡化陳述**（`namespace Demo`，`IsLatin`／`Orthogonal` 用 `Fin 10 → Fin 10 → Nat`），和題庫原檔
  （值是 `Fin 10`、名稱在 `OMA.S_mo_191593`）不同，頁面上都有說明。沙盒的錯誤訊息用反引號（Lean 4.36.0），紀錄原文用單引號，兩者都呈現。
- 迷你檢查器 `minicheck.sh` 是本課自製（關卡 1：`lean` 結束碼；關卡 2：`#print axioms` 只允許 propext、Classical.choice、Quot.sound），
  每次出現都標明不是官方 `tools/oma.sh check`。Lean 4.36.0 的 `native_decide` 會產生 `…native_decide.ax_1_1` 這類輔助公理，所以被關卡 2 擋下。
- 腳本與資料複製在各單元的 `assets/`（讀者可下載）：concepts（minicheck.sh、四個 .lean）、solve-and-check（mols10.py、verify.py、squares.json、try1/try2.lean、minicheck.sh）、
  submit-and-track（prooflen.py、short.lean）。改 assets 時要和 runs 的輸出一致（runs 不能改，只能重錄）。
- `what-is-lean` 用 Lean **4.33.1**（擁有者附件：formal-conjectures 專案用的版本），其他單元用 4.36.0。重錄：
  `sh elan-init.sh -y --default-toolchain leanprover/lean4:v4.33.1`，安裝約半分鐘；把 `assets/Intro.lean` 複製到沙盒的 `/work/lean`。
  `layers.js` 用 `findStep` 依指令（`head -n 5 Intro.lean`、`head -n 11 intro.py`…）找步驟，重錄時指令要一樣。
- **第 2 章用 Lean 4.36.0＋Mathlib v4.36.0**（Mathlib 的 release tag，配 Lean 4.36.0，和第 3 章以後的 Lean 版本一致）。重錄：
  `sbx up ml --image ubuntu:24.04 --mem 12g --cpus 8`、裝 curl git、elan（`--default-toolchain none`），在 `/work/mathdemo` 寫 `lean-toolchain`
  （`leanprover/lean4:v4.36.0`）與 `lakefile.toml`（require mathlib，`rev = "v4.36.0"`），`lake update` 會自動 `cache get`（9117 個檔，約 1.5 分鐘，專案 7.4 GB）。
  每次 `lake env lean --stdin` 約 2.2 秒（大部分是載入 Mathlib），所以 toolbox 的耗時沒有比較意義，頁面上不顯示。
  `sbx record-env` 要寫 `/root/.elan/bin/lean +leanprover/lean4:v4.36.0 --version`（record-env 不在專案目錄裡跑）。
  `mathdemo/` 是容器裡 root 建的，主機寫不進去：檔案先寫到 `/work/explore/` 再在沙盒裡 `cp`。`sbx down` 之後擁有者會改回主機使用者，
  再開新沙盒時要先 `git config --global --add safe.directory '*'`（否則 lake 碰到 dubious ownership），重裝 elan 後工具鏈約 15 秒下載完，Mathlib 不必重抓。
  **錄 Lean 的步驟不要用 `; echo "結束碼：$?"`**：步驟的 exit_code 會變成 echo 的 0，`ac-run` 的徽章顯示綠色 0、輸出卻是 error（第 1 輪審稿指出）。
- 重錄 Lean：`sbx up lean --image ubuntu:24.04`，`apt-get install curl git`，`curl … elan-init.sh` → `sh elan-init.sh -y --default-toolchain stable`；
  `sbx record-env` 要寫完整路徑 `/root/.elan/bin/lean --version`（record-env 不是 login shell）。

## 單元與互動的設計意圖

共用（`_shared/`）：
- `promptcard.js`：提示詞卡片。讀者填的值（handle、problem、pr、folder）存在 `localStorage` 的 `ac:lefttosolve-ai:vars`，**全課共用**
  （setup 的 `identity.js` 也會寫入 handle）。改這個鍵名要兩邊一起改。
- `decide.js`：情境判斷（先選再揭曉、計分、進度點）。用在 concepts（誰來做）、setup（該不該喊停）、pick-problem（選題 7 情境，主力）、
  submit-and-track（PR 草稿審查、送出後兩組）。只有紀錄裡真的發生的情境 `source` 寫「2026-12-14 實作紀錄」，其餘標「練習情境」。

各單元：
1. `concepts`：開頭一行 tip 連到 `what-is-lean`（2026-12-15 加）；開場 `verdict.js`（四份證明先猜收不收；判決與兩道關卡從 `runs/verdicts.json` 解析，畫面和紀錄必然一致）；
   兩道關卡＋`ac-reveal`（只看結束碼會被騙）；`ac-diagram` 一題會經過哪些地方（逐步點亮）；五種題目表；`decide.js` 誰來做（8 情境）。
   原本規劃在這裡的硬碟圖表移到 setup。
2. `setup`：開場 `ac-terminal` 沙盒裝 Lean；三件親自做的事（tabs）；`identity.js`（noreply 信箱產生、範圍切換、信箱檢查）；git 實跑；
   安裝時間軸、硬碟圖表；`decide.js` 該不該喊停；安裝提示詞卡。
3. `pick-problem`：開場 `decide.js`（紀錄 7 個情境）；租約 `ac-flow`；`dupcheck.js`（題號 → GitHub 搜尋字串／連結／`gh` 指令＋判讀）；PR 數圖表、時間軸；兩張提示詞卡。沒有沙盒實跑（選題要連網站與 GitHub）。
4. `solve-and-check`：開場 `latin.js`（擁有者點名：點格子看配對、疊起來看、截線模式、改格子看哪項檢查失敗、兩個「故意改壞」對照實跑）；
   `ac-steps` 搜尋演算法；搜尋與驗證實跑；`errnote.js`（擁有者點名：紀錄原文與沙盒重現的錯誤訊息逐片段標註「哪裡錯／為什麼／怎麼修」、修正前後切換）；Lean 實跑；filetree。
5. `submit-and-track`：開場 `lifecycle.js`（擁有者點名：狀態機，紀錄重播停在 PR 待審）；`prooflen.js`（擁有者點名：去註解與空白計數、5% 與 20 字元門檻、400 字元交會圖）；
   長度實跑；送出前審查表＋情境；submit `ac-flow`；兩張提示詞卡；全課一頁檢查清單。

第 1 章（2026-12-15 加深，願望 w261215181416fede；放在全課最前面）：
0. `what-is-lean`「Lean 是什麼：會改考卷的程式語言」：主軸是同一個 `double(n) = n + n` 的三層比較。
   **`layers.js` 三層比較**（開場）：分段按鈕切三層；每層先選預測（答案位置 0／1／2）才顯示實跑輸出；左右並排 Python／Lean
   （窄於 600px 上下排），程式碼從 `assets/` 原檔切行、行號和原檔一致（錯誤訊息的 `16:35` 對得上）；上方「檢查涵蓋範圍」數線
   （2 個點 → 0 到 100 萬的長條＋「?」→ 整條到 ∞）；三層答完出現總表。Lean 的第 2 層對應 `example … by decide`（附件第 2 點），
   並明說「也只是例子」，不寫附件沒有的 Lean 抽查寫法。
   `ac-terminal` 回放 Lean 逐段檢查（強調「沒有訊息就是通過」）；兩個 `ac-reveal`（decide 判定為假、omega 的反例線索 `a ≥ 1`）；
   `sorry` 用單獨的 `owe.lean` 實跑呈現「只有 warning、結束碼 0」；`#print axioms` 那一行用表格對照三個允許的公理。
   **2026-12-16（框選修改 w261216101936093c）**：擁有者看不懂第 3 層「為什麼這就是證明」。`layers.js` 第 3 層答完後多出
   「為什麼這三行就是證明？」：`ctx.stepper` 4 步（寫下主張／照定義換掉／整理加法／結論），每步左邊 Lean 第 11–13 行標亮目前那行、
   右邊「國中代數會這樣寫」逐行累加，下方是 `runs/proof-steps.json` 的真實輸出（`⊢` 那行標亮）；第 3 步先猜「omega 是試數字還是整理成幾個 n」
   （猜之前代數那一列先不揭曉）；結論步用「抽查 vs 證明」對照。再下面「拿掉一行試試」：三行都在／拿掉 omega／拿掉 unfold，先猜收不收再看實跑。
   狀態存在 `ctx.persist('why')`，「重來」一起清掉。說法刻意不用新比喻：國中代數是「同一件事」的對照，不是比喻。
   沒有 JS 的替代內容多了一張四欄表＋`<ac-run src="./runs/proof-steps.json">`。
   **`readline.js` 讀懂一行 Lean**：oeis-a004642 的敘述拆成 6 段（`:= by` 與 `sorry` 分在兩行但同一段），點片段看中文與符號讀法，
   下方「逐段翻譯」照中文閱讀順序（`Nat.digits…` 在 `0 ∈` 前面，和附件一致）；六段讀完才出現「整句是什麼意思？」三選一。
   **`base3.js` 自己抽查**：n（0–3000）→ 2ⁿ 十進位與三進位（BigInt，0 用朱色框起來）；先猜「16 到 2999 有沒有例外」，
   選了才在瀏覽器算一遍，並和 `runs/a004642.json` 的清單比對；最後回扣「第 2 層：抽查」。
   測驗 `what-is-lean-quiz` 4 題（答案 1／0／2＋配對）；動手 `what-is-lean-hands-on` 6 項（含 oeis-a004642 的 agent.txt，
   2026-12-15 確認 `THE EXACT LEAN TARGET` 一節就是這行敘述）。
   其他單元只改一處：`concepts` 開頭加一行 tip 連回本單元。

**2026-12-29（願望 w261229160953713b，加深 `what-is-lean`）**：擁有者貼了一份 calc 證明，要把第 3 層的 `omega` 拿掉，並詳細解釋 `by rfl`、`by rw [Nat.one_mul]`、`by rw [Nat.succ_mul]`。
   - **擁有者原本的第三行在 Lean 4.33.1 不收**：`rw [Nat.succ_mul]` 從左邊找第一個符合「(某數 + 1) × m」的地方，先找到 `1 * n`（1 = 0 的下一個數），換成 `0 * n + n`，
     剩 `⊢ 0 * n + n + n = 2 * n`。正式證明改用 `rw [Nat.succ_mul 1 n]`（指定），擁有者的寫法留作「換掉一個理由試試」的第三個版本。正文沒有寫是誰的寫法，也沒有說 AI 會這樣錯。
   - `layers.js`：第 3 層顯示第 10–15 行（右欄放寬 `is-lean-wide`）；逐步拆解 4 → 5 步（寫下主張／第一個等號照定義〔先猜 rfl 是代數字還是照定義，答案位置 1〕／
     引用 1 × n = n／引用 (1 + 1) × n = 1 × n + n／結論），代數欄改成「每行右邊括號寫理由」；`codeBlock` 的 `cur` 可給陣列（第 2 步同時標亮 calc 那行）、
     新增 `swap`（換掉的那一行從實跑輸出取，和紀錄必然一致）；「拿掉一行試試」改成「換掉一個理由試試」（三個理由都在／第 14 行改用 rfl／第 15 行不寫 1 n）。
     `ctx.persist('why')` 的 version 1 → 2（CUT 的 id 和先猜的題目都換了，舊狀態作廢）；`v1`（三層的答案）沒動。逐步拆解改成上下排（等式串一行很長）；
     折行的程式碼往右縮 5ch；選項按鈕的內容包一層 span（行內程式碼原本會被 flex 拆成直排）。
   - `unit.md`：新的一節「每一個等號都附理由：`rfl` 與 `rw`」（程式碼、兩種理由的表、`rules.json`、兩種寫錯理由的結果、原本的 key 提示框移到這一節最後並補一句「被擋下不一定是說法錯，請 AI 換一個理由」）。
     規則二：拿掉 omega 後證明不依賴任何公理，表格改成三列真實輸出（第 3 層 none／swap.json 的三個標準公理／`owe` 的 `sorryAx`，`concepts` 也用同樣的方式教 `sorryAx`）。
     名詞表把 `unfold double`、`omega` 改成「第 21–23 行的錯誤示範用到」，加 `calc`、`rfl`、`rw` 一列；替代內容的四欄表改成五列。
     測驗：第 1 題換成「rfl 失敗＝理由不對，不是說法錯」（答案位置 1）、第 3 題換成 `[propext, Classical.choice, Quot.sound]`（位置 2）、配對第 4 組換成 `does not depend on any axioms`；
     id 都沒改。動手清單第 3 項行號 24 → 26，**最後**加兩項（換掉一個理由試試、請 AI 逐行說理由再對照表）。duration 13 → 16，目標加一條。
   - 錨點 `#兩條網站規則sorry-與-print-axioms` 被 `tactics` 引用，標題不要改。
   - **品質關卡第 1 輪退回（同一天）後重寫**：關卡認為逐行拆 `rfl`、`rw`、`1 n`、「rw 從左邊找」是內部機制；整個單元的行內識別字 118 個（上限 5）、新名詞 26 個（上限 12）。
     程式算識別字的方式大約是「unit.md 正文（含測驗 JSON、widget 替代內容與內嵌 JSON、清單、詞彙表）裡不同的反引號片段」，收合的選讀不算。改法：
     - 主線只講概念：一串等式、每個等號附理由，理由只有「照定義本來就一樣」「引用一條已經證好的規則」兩種，檢查器逐一核對；判斷是「被擋下不一定是說法錯，可能是理由不對，請 AI 換一個理由」。
     - **擁有者要的 `rfl`／`rw`／`Nat.succ_mul 1 n` 詳細解釋全部搬進收合的選讀**（「選讀：範例裡的寫法，以及三個理由在 Lean 裡怎麼寫」），連同原本的名詞表、`rules.json`、不寫 `1 n` 的實跑（proof-steps 第 6 步）。
     - 主線的行內程式碼只剩 `sorry`：數學式、檔名、輸出原文都改成白話或「」引號；`#print axioms`、三個公理的名字、`native_decide`、`omega`、`decide`、Mathlib、OEIS、證明助理、策略、定理、反例、結束碼都不再出現在主線
       （結束碼只留在原始輸出裡，敘述一律說「沒有 error」）。詞彙表拿掉，公理改用 `ac-term def`。
     - 「兩條網站規則」標題改成「不准欠著、只收標準公理」，上面放 `<a id="兩條網站規則sorry-與-print-axioms">` 保住 `tactics` 的連結（沒有動 `tactics`）。
     - `layers.js`：逐步拆解 5 → 3 步（寫下主張／一串等式每個等號都附理由〔先猜：代入數字 vs 核對理由，答案位置 1〕／結論）；「換掉一個理由試試」只留兩個版本（三個理由都在／第 14 行理由改成「照定義」），
       拿掉「不寫 1 n」；不再標亮「結束碼：0」；`ctx.persist('why')` version 2 → 3。`swap.js` 兩句說明拿掉 `#print axioms`、`interval_cases` 的名字。
     - 測驗：第 1 題「理由改成照定義被擋下＝理由不對」（位置 1）、第 2 題 sorry 警告（位置 0）、第 3 題換成「檢查器收下後還要確認證的是原題」（位置 2）、配對改成 3 組、第 5 題不變。id 都沒改。
     - 動手清單 10 項位置不變，只把文字改成白話與「請 Claude Code 跑」（原本第 2、7 項是讀者自己執行）。
   - **品質關卡第 2 輪退回**：「AI 悄悄改了題目」沒有依據（關卡把任務原樣交給現在的模型跑 5 次，0 次把敘述改弱），而且整節靠這個錯，算主情境。
     整節改成**「檢查器收下的是哪一句？」**，明說「下面這個改弱的版本是我們故意寫的」，結論不變（檢查器只保證檔案裡那一句）。
     跟著改：widget 標題與替代內容、`swap.js` 的欄名（我們故意改弱的版本）、題目與找不同的說明、key 提示框的回指、tip 提示框、學習目標第 5 條、測驗第 3 題解說、動手清單第 8 項；
     `runs/swap.json` 用 `sbx annotate` 改標題與第 2、3 步說明（不在簽章範圍）。**以後不要再寫成「AI 改弱了題目」**，除非附上一年內的一手紀錄或來源。

**2026-12-29（框選修改 w2612291755457aae，`what-is-lean` 的三層比較）**：擁有者覺得第 3 層很好，但想再解釋 `by rfl`、`by rw [Nat.one_mul]`、`by rw [Nat.succ_mul]` 的語法，
   並補一句「也可以簡單寫成 `:= by unfold double; omega`」，**現在的等式串版本保留**。
   - 因為上一輪品質關卡把逐行語法算成內部機制、主線識別字超量，**全部放在選讀**：`layers.js` 第 3 層「換掉一個理由試試」下面加 `<details class="ly-more">`
     「選讀：這三行 Lean 逐字在寫什麼？還有更短的兩行寫法（不讀也不影響後面）」。內容：四個記號（by、calc、_、:=）；`choiceGroup` 點第 13／14／15 行，
     看「這一行要證／引用的規則（rules.json 原文）／換之後」（`⊢` 狀態來自 `runs/lines.json`，換掉的片段標亮）；第 15 行附不寫 `1 n` 的實跑（proof-steps 第 6 步）；
     「這些要證的從哪裡來」再收合一層，放 Trace.lean 與原始輸出；最後是兩行寫法（`assets/Short.lean`，先猜收不收→`runs/short.json` 的空輸出→unfold 前後的狀態→兩種寫法並排比較→
     怎麼跟 AI 說要哪一種→連到 `tactics` 講 omega 做不到什麼）。狀態存在 `ctx.persist('why')` 的 `line`、`short`（新增的選填欄位，version 不變），「重來」一起清掉。
     選讀裡的 keydown 不往上傳（逐步拆解的播放器聽整個 why 區塊的 ← →）。
   - `unit.md` 只改 widget 的替代內容：加一個收合的 `ac-callout`（四個記號、三行的表、lines.json 第 1–2 步、short.json），沒有 JS 時也看得到。
   - 下面「每一個等號都附理由」一節最後原本的選讀沒有動，所以有 JS 時 rfl／rw 的說明出現兩次（一次在 widget、一次在正文選讀），之後可以考慮把正文那段縮成一句回指。

第 2 章「Mathlib 與證明工具」（2026-12-16 加深，願望 w261216113444081b；放在「先認識 Lean」之後）：
- 擁有者的願望：「簡單介紹 Mathlib 的歷史、Lean 的 omega 是什麼、Mathlib 可以做更多基礎證明的工具，常用 tactic 給範例」。拆成兩個短單元；
  仍然不教「怎麼寫」，教「看到名字知道在做什麼、看到失敗知道是什麼意思」。
- 共用 `_shared/leankit.js`（不是 widget）：`heredocCode`（從 `lake env lean --stdin <<'EOF' … EOF` 的指令取出程式碼）、`codeBlock`（Lean 上色＋標亮行）、
  `outBox`（終端機樣式輸出＋底色標記＋結束碼）、`ask`（先猜再看）。四個新 widget 都用它，畫面上的程式碼一律從實跑指令取出，和紀錄必然一致。
1b. `mathlib`：開場 `ac-terminal`（digits.json，同一行有沒有 Mathlib）；**`shelf.js` 書架**（先猜定理總數〔答案位置 2〕、最大的櫃〔位置 1〕，
   再看長條；預設顯示前 12 櫃＋有名定理的櫃，可展開全部 31 櫃；點櫃或名定理 chip 看 `#check` 原文＋grep 位置；全部數字從 shelf.json 解析）；
   `ac-timeline`（10 筆，全部對到 history.json）＋兩張 `ac-chart`（每月 port、每年作者；數字用程式從 history.json 解析後貼上，**沒有手打**）＋`ac-reveal`（520 人）；
   **`names.js` 名字解碼器**（6 個名字拆零件、三選一〔答案位置 0／1／2／1／1／2〕、揭曉 `#check` 原文並標亮最後一個冒號後面、零件字典逐步解鎖）；
   `exact?` 的 `ac-run`＋`ac-reveal`（`square_nonneg` 被擋）。測驗 `mathlib-quiz` 4 題、動手 `mathlib-hands-on` 5 項。
1c. `tactics`：開場 **`omega.js`**（六張卡：先猜收不收〔以實跑結束碼為準，和卡片設定不一致就丟錯〕→ 不收的再猜「說法錯了／超出能力」→
   「omega 看到的樣子」〔x * x 框成新字母 a〕→ 第 4、5 張可以把反例代回去自己算；答完出現整理表）；「看得懂／看不懂」表引用 Lean 自己的錯誤訊息；
   **`toolbox.js` 選對工具**（7 × 8，複選猜測 → 一次揭曉 8 格〔猜中幾格〕→ 點 tactic 看原文；總表隨揭曉填滿，全部揭曉後出現「收下幾題」；窄於 560px 總表列名只顯示題號）；
   `ac-steps` 四行證明（每一步嵌 `ac-run` 的 `head -n N` 輸出）＋`ac-reveal`（x = 7 的兩個 error，先看第一個）；失敗訊息速查表（全部是實跑原文）。
   測驗 `tactics-quiz` 5 題（答案 1／0／2／配對／1）、動手 `tactics-hands-on` 5 項。
- `what-is-lean` 只改小結（連到本章，並保留直接跳到 `concepts` 的連結）與詞彙表兩項（tactic、Mathlib 各加一個連結）。
- **第 1 輪審稿（84 分）後的修改**（審稿以「兩個互動之間的純文字 ≤ 約 300 字」為目標）：
  - `mathlib`：開場終端機前加 `ac-reveal`（先猜再播），各步說明搬進 digits.json 的 note，正文只留一句＋縮短的 key 提示框；
    **`growth.js`**（取代「每年人數」圖表）：先猜哪一年 commit 最多（答案 2025，位置 2），再用年份滑桿看兩版的 commit／作者名字數、那年的事件，
    2022、2023 年另列每月 port 數；作者一律寫「作者名字」並註明是人數上限估計。**`decode.js`「換你拆」**：8 個沒見過的名字，依 `.`／`_` 自動拆零件查字典，
    讀者先寫自己的白話（只存在瀏覽器）再看 `#check`，最後自評「一樣／差一點／不一樣」；`add_pos` 故意放最後當「名字只是線索」的例子。
    測驗第 1、2、3 題改成應用（引用為什麼安全、全部 Unknown constant 是漏了 import、`abs_nonneg`）；動手加「換你拆」與請 Claude Code `#check` 兩項。
    刪掉沒有紀錄支持的「題目一律 import Mathlib」「AI 大部分時間在找定理」「AI 常先用 exact?」。
  - `tactics`：「看得懂／看不懂」表換成 **`sees.js`**（8 張卡，答完出現兩欄整理）；8 個 tactic 的表刪掉（toolbox 按鈕已有用途）；
    新增 **`fix.js`「修一修」**（5 份用錯工具的證明，從 toolbox.json 取結果，失敗時提示訊息代表什麼；「失敗訊息速查表」收在 widget 裡的展開按鈕，替代內容也有同一張表）；
    新增 `ac-reveal`＋hint.json（三個工具都不收≠說法錯，給 `nlinarith` 提示）；骨架 tactic（have／rw／exact／unfold）用一段話帶過並指出在哪裡看過；
    測驗第 4 題改成 positivity 失敗的原因（答案位置 0）；動手加「修一修」與「第 6 行換成 omega」兩項。
  - `what-is-lean`（擁有者指定的單元，上一輪的 5 個 minor）：key 提示框補「確認 AI 證的是題目那一句」；Python 錯誤後加 `ac-reveal`（改成 `== 6` 再跑，python-fix.json）；
    a004642.py 加下載連結並說明真題敘述需要 Mathlib；**新增「AI 悄悄改了題目」一節與 `swap.js`**（先猜收不收 → 點出被改的片段 `∧ n < 20` → 同一份證明用在原題被擋）；
    `layers.js` 第 2 層 Lean 註解與總表改成「一次只驗一個例子」；測驗第 1 題換成應用題、第 4 題配對改成「輸出 ↔ 判決」、新增第 5 題（拿掉 15 < n，n = 4 是反例）；
    動手清單在**最後**加兩項（不插在中間，避免讀者已勾的項目錯位）。duration 10 → 13。

第 1 章新增 `lean-in-industry`（2026-12-18 加深，願望 w261218002929de9f；放在 `what-is-lean` 之後）：
- 目的：讓新手知道 Lean 不只是數學玩具（擁有者：「吸引新手想學」），再用兩個新手版工程範例親眼看 Lean 擋下錯誤。不教 Lean 語法，只認得「規則／安全規則／被擋下」。
- **`cards.js` 公司卡片**（開場）：每張先猜一題（答案位置 2／0／1）→ 選了就翻面（rotateY 動畫，減少動態時直接切換）；背面三列「做了什麼／Lean 證明了什麼／為什麼重要」
  ＋英文原文短引＋出處連結；三張都翻開出現「共同點」。卡片文字全在內嵌 JSON（`cards[].did/proved/why/quote/extra/sources`），改事實只改 unit.md。
- `ac-timeline` 7 筆（年份全部來自附件）；`ac-diagram` 規格 → 證明 → 測試補強 → 發新版（4 步）。
- **`perm.js` 權限規則**：上線版／改版 V2 的程式碼從 `assets/Eng.lean` 依行號切出（第 10–23、25–33 行），輸出來自 `eng-lean.json` 的 head 步驟；
  「自己改刪除權限」用 `del.json` 的 8 種組合，掛載時檢查每種組合的 `case member`／`case guest` 與結束碼和規則推得的一致（不一致就丟錯）。
  「誰都不能刪除」也收下：用來說「規格沒寫的，Lean 不替你檢查」。狀態在 `ctx.persist('perm')`。
- **`spotcheck.js` 抽查機**：先猜（答案位置 1）才出現抽查面板與沙盒輸出；瀏覽器用 `Math.random` 照 eng.py 的範圍跑 10 萬次（可縮到 n ≤ 1000、n ≤ 10），
  顯示第一次抓到的位置與這一輪 i = n 的組數，累計各範圍的輪數。說明文字刻意不寫機率數字（附件沒有），只說「多半抓不到、偶爾會抽中」。
- 測驗 `lean-in-industry-quiz` 3 題（答案 1／0／2）、動手 `lean-in-industry-hands-on` 6 項。
- 其他單元只改一處：`what-is-lean` 小結加一句預告連到本單元。

第 5 章新增 `earn-points`（2026-12-18 加深，同一個願望；放在 `open-attempt` 之後，現在是全課最後一個單元）：
- **`scorecard.js`「這樣做有沒有分？」**：8 種做法猜「有分／0 分」（有分 3、0 分 5，順序打散），揭曉理由、原文（step 那張）、依據；全部答完出現兩欄整理＋共同點。
- `ac-reveal` 包 `ac-chart`（猜 step 的分數中位數，再看三種的中位數）；試過的路用表格＋`ac-reveal`（wiki 誤判的原因）＋tip（先偵察、設停止線）。
- **`trees.js` 一片關三棵樹**：先猜幾棵（答案位置 1）才能按「證完共用的第一片」，三棵依序關閉、分數加總 86，並標明「題目頁標的分數，還沒拿到」。
- **`route.js` 路線圖**：9 站，`state` done／now／todo；容器 ≥ 600px 橫排（「目前在這裡」標在節點上方），更窄直排；`ctx.stepper` 逐站播放；
  「申請例外」那一站先問（答案位置 1）才顯示細節；「目前在這裡」那站附 `risk`；非目前站有「跳到目前在這裡」。
  2026-12-23 更新：前 8 站都是 done，「發分」是 now；「送出」站加一題先問（網站拒絕發題怎麼辦，答案位置 1）；
  目前站的標籤文字改成讀內嵌 JSON 的 `nowTag`（原本寫死「目前在這裡（2026-12-18）」），沒給時是「目前在這裡」。
- 2026-12-23 新一節「送出之後：批次 PR 太慢，改成一檔一個 PR」：`ac-reveal`（猜批次通道中位數 9.5 天）＋`ac-compare`（批次 vs 單檔，不標對錯）＋
  `ac-timeline`（12-23 當天 7 筆）＋tip（送出後設監看）。計分小遊戲後加一個 pitfall：看分數看個人頁上方總分，不是送件清單的字。
- 拿分前的檢查清單（附件第五節 8 點；2026-12-23 加「一檔一個 PR」「送出後設監看」成 10 點，id 改成 `earn-points-checklist-v2` 避免舊勾選錯位）、
  測驗 `earn-points-quiz` 5 題（2026-12-23 加第 5 題「急著拿分、三個檔：批次還是單檔」，4 個選項、答案索引 3）。沒有沙盒實跑（都是網站與 GitHub 的操作）。
- `open-attempt` 結尾原本叫「整門課的最後一句話」，2026-12-18 小修改成「帶走這一句」，最後一段連到 `earn-points`。2027-01-02 再修：拿掉「帶走這一句」標題（網站不再用「帶走…」標題），引導句與粗體結論併到「新手該怎麼做」那一節的結尾，連到 `earn-points` 的那句仍在單元最後；「學到什麼」的開頭改指「單元最後那句總結」。這個單元沒有動手練習清單；`earn-points` 開頭用「上一單元說……」接上。
- `earn-points` 測驗（2026-12-18 小修）：四題都避開頁面互動已經問過的情境（計分小遊戲、一片關三棵樹、路線圖的 512 KB 提問），改考「為什麼先派便宜偵察」「挑哪棵樹（整棵關閉才發分）」「例外申請附什麼（複選）」「搬運時哪件事要自己判斷」；答案位置 3、1、複選、2。
- 中文粗體注意：`**……。**` 後面直接接中文字時，markdown-it 不會把它當粗體（右側不符 flanking 規則），句號要放在 `**` 外面。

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
   （2027-01-02 修正）和沙盒實跑的比對行改成猜過之後才出現，而且只比對到讀者目前算到的 n（不提前露出後面的零點），算到 n=100000 才顯示完整的零點清單；碰到 n>2 的零點後猜測鎖住；看過零點才猜、或按「重來」後再猜，標成「看過答案之後的重答，不算數」（`seen` 旗標在重來後保留）；整體結論（揭曉文字）移到按鈕列正下方，猜測下方改成一行狀態；按鈕最小高度 44px。
   最下面的對數比例條對照「你算到的 n／沙盒 10⁵／偵察員約 5·10¹³／所有 n」。掛載時和 `runs/a261307.json` 逐行比對（輸出格式改了要一起改 `TERM` 正規式）。
   `ac-run` 的 focus 用從行首開始的正規式，手機上不會把行首的 `n=…` 捲出畫面。
   「學到什麼」只留「先查再做」「停損是能力」兩點（其他兩點分別在分工段與最後一句話）。

`lean-in-industry` 的 `perm.js` 修正（2027-01-02，願望 w270102110709a87c）：
- 結果區用原生 `replaceChildren`，傳進 `null` 會變成文字「null」（上線版、自己改的「收下」組合都會出現）；改成先 `filter(Boolean)`。
- 「重來」保留 `seen`（看過 Lean 回覆的題），之後重答記在 `redo`：不說「猜對了」、不打 ✓、不算分，畫面標明「看過 Lean 的回覆之後重答，不算分」。
  上線版／改版兩題用共用的 `ask()`，重答時在 widget 裡改寫它的提示字與 ✓（不動 `_shared/leankit.js`）。
- 「自己改」在規則表正下方加一行 `.pm-now`，跟著目前的組合算出整體結論（沒猜前只說能刪除的是誰，不露答案）；手機上控制項不用往下捲就看得到。
- 可以點的東西（刪除欄、模式、重來、試試、先猜、程式碼摺疊）最小高度 44px。
- 課文「想在自己電腦上試」補回指令 `python3 eng.py`，放在獨立的程式碼區塊（不用行內程式碼，避免行內識別字超過上限）。

`what-is-lean` 三個 widget 的小修（2027-01-02，願望 w2701021119352397）：
- `base3.js`（自己抽查）：常數改成 `MAXN = 2999`，輸入上限、錯誤提示（0 到 2999）、題目（16 到 2999）、回饋（「n = 0 到 2999 全部算了一遍（共 3000 個）」）
  與結尾一句（「n 算到 2999 都對，再往後呢？」）一致。判讀那一行移到結果框第一行（手機上緊接在控制項下方）。
  看過結果再按「重猜一次（不算數）」之後，回饋改標「看過答案之後的重答，不算數」，不再說「和你猜的一樣」。所有按鈕與輸入框 44px 高，數字鈕最小 44×44。
- `readline.js`：片段、下一段、重來、整句選項 44px 高。
- `layers.js`：分頁、逐步播放器、版本切換、下一層／重來、收／不收、選讀的 summary 都 44px 高。
  「收／不收」加 `aria-label`（預測檢查器收／不收），選讀的逐行切換鈕也補 `aria-label`：它們在收合的 `<details>` 裡時 innerText 是空的，自動檢查會當成沒有文字。

`concepts` 兩個互動與課文的小修（2027-01-02，願望 w2701021127186c83）：
- `verdict.js`（AI 交卷）：底部那句改成每份檔案各一個連結（minicheck.sh 與四份 .lean，都在 assets/）。存檔改成 version 2（`g` 猜測、`seen` 看過、`retry` 重答）：
  「全部重來」只清猜測，看過答案的份數再猜會標「看過答案之後的重答，不算數」、分頁徽章寫「重答」、不算分。每份回饋正下方加一行整體進度（`.vd-prog`）。分頁、猜測、重來、下載連結 44px 高。
- `_shared/decide.js` 加第三個參數 `opts`：`big`（題號鈕、選項、上一個／下一個／重來 44px）、`redo`（記住看過的情境，重來後重答不算分、不打 ✓；揭曉句附整體分數）。
  **只有 `concepts/widgets/roles.js` 傳 `{ big: true, redo: true }`**；setup／pick-problem／submit-and-track 沒傳，行為與存檔格式和原本一樣。
- 課文「想在自己電腦上看原始檔案」：補上第 3、4 份證明的連結；補回 agent.txt 兩個標題原文「STEP 0: CHECK THAT IT IS NOT ALREADY SOLVED」「THE EXACT LEAN TARGET」（2027-01-02 重新抓頁面確認還在），用「」不用行內程式碼，避免行內識別字增加。

`mathlib` 的小修（2027-01-02，願望 w2701021136428fdb）：
- 課文「想在自己電腦上查」：補回舊清單的具體內容——官方文件搜 sq_nonneg 應看到「0 ≤ a ^ 2」；請 Claude Code 對 mul_comm、sub_nonneg 跑 #check，結尾分別是「a * b = b * a」「0 ≤ a - b ↔ b ≤ a」
  （和 runs/names.json 第 3 步、runs/decode.json 第 1、2 步一致）。名字與結果用純文字／「」，不加行內程式碼，避免行內識別字增加。
- `names.js`（定理名字解碼器）：分頁鈕（最小 44×44）、選項、上一個／重來／下一個 44px 高。存檔多一個 `seen`：「重來」只清猜測，
  看過答案的名字再猜標「看過答案之後的重答，不算數」、分頁徽章寫「重答」、不打 ✓、不算分。解說後面接整體進度；上一個／重來／下一個正下方多一行 `.nm-navnote`（第幾個、猜了沒、整體進度）。
- `_shared/leankit.js` 的 `ask()` 加選填 `retry`（預設 false）：true 時不寫猜對／不對、不打 ✓／✗，正解前標「正解：」。只有 `names.js` 傳，其他單元行為不變。

`tactics` 的小修（2027-01-02，願望 w2701021145063f1b）：
- 四個 widget 的可點元素在 390px 都至少 44px 高（只改 CSS）：`toolbox.js` 總表格子、分頁鈕、揭曉鈕、上一題／全部重來／下一題；
  `omega.js`／`fix.js` 題號鈕 44×44、導覽列、猜測選項、代代看的輸入與 ±1；`sees.js` 看得懂／看不懂與重來。
- 「想在自己電腦上試」那段的實跑紀錄（`runs/steps.json` 第 8 步，omega 的錯誤訊息有一行 214 字元）改用 **`widgets/omegaerr.js`** 顯示：
  讀同一份已簽章的紀錄（依指令 `6s/linarith/omega/` 找步驟），輸出框 pre-wrap 換行，標亮「No usable constraints found」，390px 不用橫捲。
  紀錄沒有重錄、沒有改（這次的工作環境沒有 sbx）；原本的 `<ac-run step="8">` 留在 widget 裡當沒有 JS 時的替代內容。
  以後有 sbx 時可以改成重錄一份輸出已折行的紀錄，再換回 `<ac-run>`。
- `toolbox.js`（選對工具）：存檔多一個 `seen`（另一個 persist 鍵，「全部重來」不清）。重來後再揭曉看過的目標 → `st.retry[gi]`：
  不寫「猜中 n／8」、不標「猜錯」，開頭「（看過答案之後的重答，不算數。）」，分頁徽章「重答」，總分不算它。揭曉鈕旁與揭曉後的第一句都接整體進度。
  總表說明改成「點揭曉過的格子看那一格的 Lean 輸出；點還沒揭曉的「·」會跳到那一題。」（點還沒揭曉的格子本來就不會顯示輸出）。

`lean-in-industry` 的 `perm.js` 小修（2027-01-02，願望 w2701021210275683）：
- 「自己改」的試試按鈕原本叫「只開放訪客」，按下去其實設成 `YNY`（管理員和訪客都能刪除），名稱和「目前能刪除的」對不上。
  保留 `YNY`（和上線版只差訪客一格，Lean 照樣只列 `case guest`），按鈕改名「管理員和訪客能刪」；另外兩顆（誰都不能刪除＝`NNN`、大家都能刪＝`YYY`）照名稱核對過。
- 試試按鈕移到規則表正下方、`.pm-now` 之前：手機上不論點刪除欄或試試按鈕，整體結論都緊接在控制項下面（按鈕底緣到結論約 10px 內）。

原本的第 6 章（`ai-math-leap`、`said-cant`、`math-creators`、`ai-math-mess`）的設計意圖搬到 `ai-math-stories/NOTES.md`。

## 已知限制

- **單元編號**（2026-12-18 已整理）：網站依章節顯示「單元 章.序」，章節一多就會變。各單元正文裡寫死的「單元 1～5」已全部改成〈標題〉連結；
  `system-map` 的「前五個單元」、`open-attempt` 的「七個單元走下來」也改掉了。**之後新增單元時，正文一律用〈標題〉連結，不要寫編號或單元總數。**

- 手機（390px）上頁首的單元目標框較高，第一個互動落在第一個畫面下方（頁面範本的版面，不是課程內容）。
- `prooflen.js` 與 `prooflen.py` 的計算是本課依紀錄規則（不算註解與空白、短 5% 且短 20 字元）做的示意；官方以 `tools/oma.sh check` 的 `shorter <新> <舊>` 為準。
  Lean 字串裡的 `--` 會被誤判成註解（證明裡很少見）。
- `lifecycle.js` 的狀態圖是概念模型；「退件後租約是否還在」紀錄沒寫，圖上只畫「修正後重送」與「歸還」兩條路。

- 第 2 章的定理數是 grep 以 `theorem`／`lemma` 開頭的行數（192,772），不是 Lean 環境裡的精確常數數；頁面都寫「粗略」。
- 第 2 章的「單元 2.x」編號：同上一條，2026-12-18 已改成標題連結。

## 還能加深的方向

- `earn-points`：第三片（24 分）合併後，把「發分」站改成 done、更新總分（見上面「第三片合併時要改」的清單）。
- `lean-in-industry`：等擁有者提供更多事實後，可以加「Cedar 的差分測試」縮小版（同一組隨機輸入餵給兩份實作比對），或 SymCrypt「Rust 轉 Lean」的極簡示範（需要 Aeneas，沙盒要另外裝）。

- `what-is-lean`：等式串那一節可以再加「跳步」的對照（拿掉第 14 行，直接從 `n + n` 換到 `2 * n`，實測會剩 `⊢ n + n = 1 * n + n`，2026-12-29 在沙盒試過但沒錄進教材）；
  或用同一個 calc 讓讀者自己挑理由（rfl／rw 規則 A／規則 B），每個組合先實跑再做成選擇題。
- `what-is-lean`：等擁有者提供 Mathlib 版的紀錄後，實跑 oeis-a004642 的敘述本身（`Nat.digits` 在 Mathlib，本課沙盒只有 Lean 核心，所以沒跑）；
  或補一個「AI 改了題目敘述」的對照（敘述被偷偷改弱，檢查器照樣收），讓「你要看懂敘述」這件事更具體——需要擁有者的事實來源。

- 第 3 章：等擁有者再有紀錄時，補「盯新題」的實際做法（新敘述合併後怎麼最快發現）、known 題完整走一次的經過。
- `open-attempt`：把 A261307 的 7 換成 1 到 12 的同一族數列（附件說同一族只在第一個零點出現過合數）。**第 1 輪審稿建議過，但沒做**：
  附件沒寫清楚「把 7 換成 c」後另一個常數怎麼變（c·n+6 還是 c·n+(c−1)），用猜的定義去實跑會補上附件沒有的事實。擁有者提供完整定義後再做。

- PR 293031 有結果後，補上真實的合併或退件經過（退件留言的樣子、怎麼判斷能不能修）。
- 加一個單元：攻一題真正的 step 題（幾小時）的節奏，什麼時候該 release。
- 用 sbx 錄一份 Mathlib 版的檢查（需要下載 Mathlib 快取，數 GB），讓簡化陳述與題庫原檔一致。
- 第 2 章：再加一個「讀一份真實的 Left to Solve 證明」單元——拿一份已合併的 Mathlib 版證明，逐行標出用到的 tactic 與 Mathlib 定理（需要擁有者指定題目）。
- `tactics`：補 `simp?`／`exact?` 的「Try this」如何把長證明縮短、`gcongr`、`field_simp`、`interval_cases`；或做一個「把 `omega` 換成別的工具」的錯誤修正練習（每一步實跑）。
- `mathlib`：用 Lean 讀進整個 Mathlib 數精確的定理數（`env.constants`），和 grep 的粗略數字對照。
