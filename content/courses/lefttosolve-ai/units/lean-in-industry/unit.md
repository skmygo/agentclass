---
title: 大公司怎麼用 Lean：讓重要程式不出錯
summary: Lean 不只是數學玩具：AWS 的權限語言、Windows 的加密程式庫都用它證明程式不出錯。再用兩個新手版範例，親眼看 Lean 擋下測試抓不到的錯。
duration: 11
objectives:
  - 說出 AWS、Microsoft、Google DeepMind 各用 Lean 做什麼
  - 說出共同做法：先寫規格，再證明程式符合規格，測試只是補強
  - 看懂 Lean 擋下權限錯誤時，怎麼指出「哪一種情況」出錯
  - 解釋為什麼十萬次隨機測試都通過，程式還是可能有錯
prereqs:
  - 讀過〈[Lean 是什麼：會改考卷的程式語言](../what-is-lean/)〉（三層比較：算一個、抽查、證明全部）
---

你可能每天都在用被 Lean 證明過的程式：雲端服務的權限檢查、Windows 用的加密程式庫，背後都有 Lean。

Lean 不只是解數學題的玩具。大公司用它，是為了**讓會出大事的程式不出錯**：權限、加密、隱私。下面三張卡片，每張先猜一題，再翻面看它做了什麼。

<ac-widget src="./widgets/cards.js" title="三家公司，三種用法：先猜，再翻面" height="620">
<script type="application/json">
{
  "cards": [
    {
      "id": "aws", "org": "AWS（Amazon）", "name": "Cedar 權限語言", "tag": "權限：誰可以對什麼做什麼", "color": 1,
      "short": "權限：證明「允許或拒絕」的規則正確，沒更新證明就不發版",
      "ask": {
        "q": "AWS 用 Lean 寫了一份 Cedar 的「數學模型」來做證明。比起正式上線的程式碼，這份模型大概？",
        "options": [{ "t": "大 10 倍左右：證明要寫很多" }, { "t": "差不多大" }, { "t": "小約 10 倍", "ok": true }],
        "explain": "據 AWS 公布，這些 Lean 模型約比正式上線的程式碼小 10 倍。"
      },
      "did": "據 AWS 公布：Cedar 是 AWS 開源的**授權政策語言**，決定「誰可以對什麼做什麼」，用在 Amazon Verified Permissions、AWS Verified Access 等雲端服務。",
      "proved": "用 Lean 寫 Cedar 的數學模型，證明關鍵的正確性與安全性質。被證明的有三個元件：evaluator（算出運算式的值）、authorizer（做出允許或拒絕的決定）、validator（先做型別檢查，擋掉會出錯的政策）。另外做**差分測試**：數百萬個隨機輸入同時餵給 Lean 模型和 Rust 正式程式，比對兩邊結果（Lean 每個測試 5 微秒，Rust 7 微秒）。",
      "why": "上線門檻寫死了：模型、證明、差分測試沒有全部更新到最新，就**不發新版**。權限規則多放行一條，不該進來的人就進來了（本單元的範例一就是這種錯）。",
      "quote": "No new Cedar version is released unless its model, proofs, and differential tests are current.",
      "extra": "另外，AWS 的 **SampCert** 是用 Lean 證明正確的差分隱私演算法庫（差分隱私：在統計資料裡保護個人隱私的一種方法），用在 AWS Clean Rooms Differential Privacy。論文發表於 PLDI 2025，超過 12,000 行證明。",
      "sources": [
        { "t": "Lean 官方：Cedar 使用案例", "u": "https://lean-lang.org/use-cases/cedar/" },
        { "t": "AWS 開源部落格", "u": "https://aws.amazon.com/blogs/opensource/lean-into-verified-software-development/" },
        { "t": "SampCert 論文", "u": "https://arxiv.org/abs/2412.01671" }
      ]
    },
    {
      "id": "microsoft", "org": "Microsoft", "name": "SymCrypt 加密程式庫", "tag": "加密：Windows、Azure 用的加密程式", "color": 2,
      "short": "加密：證明 Rust 寫的加密程式和標準規格一致",
      "ask": {
        "q": "SymCrypt 的新程式用哪一種語言寫，再轉成 Lean 來證明？",
        "options": [{ "t": "Rust", "ok": true }, { "t": "Python" }, { "t": "直接用 Lean 寫，不用轉" }],
        "explain": "據 Microsoft 公布，新程式用 Rust 寫，再用 Aeneas 工具把 Rust 轉成 Lean。"
      },
      "did": "據 Microsoft 公布：SymCrypt 是 Windows、Azure 等產品使用的**加密程式庫**。新程式用 Rust 寫，再用 Aeneas 工具把 Rust 轉成 Lean。",
      "proved": "在 Lean 裡證明程式和標準規格（NIST 的標準）一致。ML-KEM（後量子加密：設計來抵擋未來量子電腦的加密方法）和 SHA-3（一種雜湊演算法）已經完整證明，用在 Windows 的 insider 測試版。",
      "why": "Windows、Azure 都用它。而且做法和本課一樣：**AI 可以提出證明，Lean 獨立檢查它對不對。**",
      "quote": "An agent may propose a proof script, but Lean independently verifies whether the proof is valid.",
      "extra": "Lean 本身也出自 Microsoft：據 Lean FRO（推動 Lean 的非營利組織）網站，Leonardo de Moura 在 2013 年於 Microsoft Research 開始做 Lean；他現在是 AWS 自動推理部門的副總裁。",
      "sources": [
        { "t": "Microsoft Research 部落格（2026-07-13）", "u": "https://www.microsoft.com/en-us/research/blog/verifying-rust-cryptography-in-symcrypt-from-standards-to-code/" },
        { "t": "Lean FRO：關於", "u": "https://lean-lang.org/fro/about/" }
      ]
    },
    {
      "id": "deepmind", "org": "Google DeepMind", "name": "AlphaProof", "tag": "數學：AI 解奧林匹亞題", "color": 3,
      "short": "數學：AI 寫證明，Lean 判斷對錯",
      "ask": {
        "q": "2024 年國際數學奧林匹亞（IMO）共 6 題。AlphaProof（加上 AlphaGeometry 2）解出幾題？",
        "options": [{ "t": "2 題" }, { "t": "4 題", "ok": true }, { "t": "6 題全解" }],
        "explain": "據 Google DeepMind 公布，6 題解出 4 題，拿到 28 分（滿分 42），達到銀牌水準。"
      },
      "did": "據 Google DeepMind 公布：AlphaProof 用 Lean **訓練自己證明數學題**。2024 年 IMO 6 題解出 4 題、28 分（滿分 42），達到銀牌水準（這是 AlphaProof 加 AlphaGeometry 2 一起的成績）。方法在 2025 年 11 月 12 日發表於 Nature。",
      "proved": "這裡 Lean 的角色是**檢查**：AlphaProof 寫的每一個證明，都由 Lean 判斷對不對。",
      "why": "和本課直接有關：Left to Solve 網站用的題目敘述庫 **formal-conjectures**，就是 Google DeepMind 在 GitHub 公開的專案。",
      "quote": "AlphaProof is a system that trains itself to prove mathematical statements in the formal language Lean",
      "sources": [
        { "t": "Google DeepMind 部落格（2024-07-25）", "u": "https://deepmind.google/discover/blog/ai-solves-imo-problems-at-silver-medal-level/" },
        { "t": "formal-conjectures（GitHub）", "u": "https://github.com/google-deepmind/formal-conjectures" }
      ]
    }
  ],
  "summary": {
    "title": "三張卡片的共同點",
    "text": "三家都不是「多測幾次就好」，而是**先寫清楚「應該做到什麼」，再讓 Lean 證明（或檢查）真的做到了**。下一節把這個做法拆成三步。"
  }
}
</script>

（沒有 JavaScript 時的替代內容）以下數字都由各公司自己公布，事實清單在 2026-12-18 查證。

| 公司 | 做了什麼 | Lean 證明（檢查）了什麼 | 為什麼重要 |
|---|---|---|---|
| AWS：Cedar 權限語言 | 開源的授權政策語言，決定「誰可以對什麼做什麼」，用在 Amazon Verified Permissions、AWS Verified Access | 用 Lean 寫的數學模型（約比正式程式小 10 倍）證明 evaluator、authorizer、validator 的正確性與安全性質；再用數百萬個隨機輸入比對 Lean 模型與 Rust 程式 | 模型、證明、差分測試沒有全部更新，就不發新版 |
| Microsoft：SymCrypt 加密程式庫 | Windows、Azure 等產品用的加密程式庫；新程式用 Rust 寫，再用 Aeneas 轉成 Lean | 程式和 NIST 標準規格一致；ML-KEM、SHA-3 已完整證明，用在 Windows insider 測試版 | AI 提出證明、Lean 獨立檢查，和本課的分工一樣；Lean 本身也是 2013 年在 Microsoft Research 開始的 |
| Google DeepMind：AlphaProof | 用 Lean 訓練自己證明數學題 | Lean 檢查每一個證明；2024 年 IMO 6 題解 4 題、28／42 分，銀牌水準 | Left to Solve 的題目敘述庫 formal-conjectures 就是 DeepMind 公開的 |

出處：[Cedar 使用案例](https://lean-lang.org/use-cases/cedar/)、[AWS 部落格](https://aws.amazon.com/blogs/opensource/lean-into-verified-software-development/)、[Microsoft Research 部落格](https://www.microsoft.com/en-us/research/blog/verifying-rust-cryptography-in-symcrypt-from-standards-to-code/)、[Google DeepMind 部落格](https://deepmind.google/discover/blog/ai-solves-imo-problems-at-silver-medal-level/)。

</ac-widget>

Lean 從研究室走進工程界，時間大致是這樣：

<ac-timeline title="Lean 走進工程界">
<script type="application/json">
{
  "items": [
    { "time": "2013", "title": "Lean 在 Microsoft Research 開始", "text": "由 Leonardo de Moura 開始做。", "color": 2 },
    { "time": "2023-07", "title": "Lean FRO 成立", "text": "非營利組織，目標是讓形式化驗證更容易用在數學、軟體與硬體驗證、AI 輔助證明。", "color": 4 },
    { "time": "2024-04", "title": "AWS Cedar 的 Lean 驗證", "text": "Lean FRO 的年表記載這時釋出「Lean verification of AWS Cedar policies」。", "color": 1 },
    { "time": "2024-07", "title": "AlphaProof：IMO 銀牌水準", "text": "6 題解出 4 題、28 分（滿分 42），由 Lean 檢查證明。", "color": 3 },
    { "time": "2025", "title": "AWS SampCert 論文", "text": "用 Lean 證明正確的差分隱私演算法庫，PLDI 2025，超過 12,000 行證明。", "color": 1 },
    { "time": "2025-11", "title": "AlphaProof 的方法登上 Nature", "text": "2025 年 11 月 12 日發表。", "color": 3 },
    { "time": "2026-07", "title": "Microsoft 公布 SymCrypt 的證明", "text": "Rust 寫的 ML-KEM、SHA-3 已在 Lean 完整證明，用在 Windows insider 測試版。", "color": 2, "highlight": true }
  ]
}
</script>
</ac-timeline>

## 共同做法：先寫規格，再證明，測試只是補強

三家的做法可以濃縮成三步。<ac-term def="用精確的語言寫下「程式應該做到什麼」，例如一條安全規則。">規格</ac-term>（specification）就是「程式應該做到什麼」。按「下一步」逐步看：

<ac-diagram title="大公司用 Lean 的共同做法" layout="lr">
<script type="application/json">
{
  "nodes": [
    { "id": "spec", "label": "寫規格", "sub": "應該做到什麼", "kind": "box", "detail": "用 Lean 寫下程式應該做到什麼，或一條安全規則。Cedar 是 Lean 模型；SymCrypt 是 NIST 的標準規格；本單元範例一是「只有管理員能刪除」。" },
    { "id": "proof", "label": "Lean 證明", "sub": "所有輸入", "kind": "server", "detail": "證明程式符合規格（或規格滿足安全規則）。證明涵蓋**所有**輸入，不是挑幾個試。" },
    { "id": "test", "label": "測試補強", "sub": "抽查", "kind": "box", "detail": "Cedar 兩個都做：證明之外，再用數百萬個隨機輸入比對 Lean 模型和 Rust 正式程式。" },
    { "id": "ship", "label": "發新版", "sub": "三樣都更新", "kind": "net", "detail": "據 AWS 公布：Cedar 的模型、證明、差分測試沒有全部更新到最新，就不發新版。" }
  ],
  "edges": [
    { "from": "spec", "to": "proof", "label": "證明" },
    { "from": "proof", "to": "test", "label": "再比對" },
    { "from": "test", "to": "ship", "label": "都過才發" }
  ],
  "steps": [
    { "title": "1. 寫規格", "text": "先寫清楚「應該做到什麼」。範例一的規格只有一句：**只有管理員能刪除**。", "nodes": ["spec"] },
    { "title": "2. 證明", "text": "Lean 證明程式符合規格。範例一裡，Lean 把三種角色一個一個檢查過，一個都不漏。", "edges": ["spec->proof"] },
    { "title": "3. 測試補強", "text": "測試是**抽查**：試很多個，但不是全部。Cedar 用數百萬次隨機比對，確認正式程式和證明過的模型一致。", "edges": ["proof->test"] },
    { "title": "4. 上線門檻", "text": "三樣都過才發版。改了規則卻沒重新證明，就不發。", "edges": ["test->ship"] }
  ]
}
</script>
</ac-diagram>

<ac-callout type="key" title="測試是抽查，證明涵蓋所有輸入">

這就是〈[Lean 是什麼](../what-is-lean/)〉裡的第 2 層和第 3 層。測試再多，也只是挑一些輸入試；證明一次說完所有輸入。所以大公司把證明當主角，測試當補強。

</ac-callout>

## 範例一：權限規則（Cedar 的縮小版）

接下來兩個範例是新手版，在本課沙盒用 **Lean v4.33.1** 和 **Python 3.12** 真的跑過（程式：[Eng.lean](./assets/Eng.lean)、[eng.py](./assets/eng.py)）。不用看懂 Lean 語法，只要認得三樣東西：**規則**、**安全規則**、**被擋下**。

規則表有三種角色（管理員 admin、會員 member、訪客 guest）和三種動作（讀 read、寫 write、刪除 delete）。`#eval` 和 Python 一樣可以直接算：訪客讀是 `true`，訪客刪除是 `false`。安全規則 `only_admin_deletes` 說：**只要某個角色被允許刪除，他一定是管理員。**

先看上線版，再切到改版 V2。最後一頁可以自己改「刪除」那一欄，看 Lean 抓不抓得到。

<ac-widget src="./widgets/perm.js" title="權限規則：改版前、改版後、自己改" height="640">

（沒有 JavaScript 時的替代內容）上線版的規則：管理員什麼都能做；會員能讀、能寫，不能刪除；訪客只能讀。交給 Lean 證「只有管理員能刪除」：只印出兩個 `#eval` 的 `true`、`false`，沒有 error＝通過。

改版 V2 想讓會員多一個功能，把會員那三行合成一行 `| .member, _ => true`，不小心把刪除也放行了。同一條安全規則再證一次，Lean 擋下，直接指出 `case member`：

<ac-run src="./runs/eng-lean.json" step="2-3" focus="case member"></ac-run>

另外 8 種「刪除權限」組合也都交給 Lean 跑過：只要會員或訪客能刪除，Lean 就列出那個 case；誰都不能刪除時，安全規則照樣成立。

<ac-run src="./runs/del.json" step="2-9" max-lines="10"></ac-run>

</ac-widget>

改版後的錯誤，一行一行翻成白話：

| Lean 的原文 | 白話 |
|---|---|
| `error: unsolved goals` | 有一部分證不完 |
| `case member` | 在「會員」這種情況 |
| `h : True` | 規則說他能刪除（條件成立） |
| `⊢ Role.member = Role.admin` | 安全規則要求他必須是管理員，做不到 |

這就是 Cedar 做法的縮小版：**規則一改，安全規則就要重新證一次；證不過，就不發版。** 而且 Lean 不只說「錯了」，還直接指出是哪一種情況錯了。

## 範例二：差一錯誤，十萬次測試都沒抓到

<ac-term def="邊界多算或少算一個的錯誤，例如把 < 寫成 ≤。工程上最常見的錯誤之一。">差一錯誤</ac-term>（off-by-one）是工程上最常見的錯誤之一。

`safeIndex i n` 是一個「安全的索引」：如果 `i < n` 就用 `i`，否則用最後一格 `n - 1`。Lean 證明了：**只要 n > 0，結果一定小於 n**。這對所有的 i、n 都成立（無限多個），用 `omega` 一行就證完。

`buggyIndex` 只差一個符號：`<` 寫成 `≤`。先看 Python 這邊，用隨機測試能不能抓到它。

<ac-widget src="./widgets/spotcheck.js" title="抽查機：隨機測試抓得到差一錯誤嗎？" height="560">

（沒有 JavaScript 時的替代內容）`eng.py` 用固定亂數種子 2026，對有錯的 `buggy_index` 隨機測 10 萬次（n 在 1 到 1,000,000、i 在 0 到 2,000,000）：全部通過，錯誤沒被抓到。只有 i 剛好等於 n 時才會出錯；本課另外用同一個種子數過，那十萬組裡 i = n 的有 0 組。直接試 `buggy_index(5, 5)` 才看到 `5`：長度 5 的陣列，最大索引只有 4。

<ac-run src="./runs/eng-py.json" step="2-3"></ac-run>

</ac-widget>

再看 Lean 這邊。同樣的定理，換成 `buggyIndex` 就證不過。下面是整份 `Eng.lean` 的真實輸出（Lean v4.33.1）：

<ac-run src="./runs/eng-lean.json" step="4" focus='["a possible counterexample may satisfy the constraints", "a ≥ 1"]'></ac-run>

<ac-reveal prompt="Lean 說「可能的反例滿足 `a ≥ 1`，其中 `a := ↑i`」。這句話在告訴你什麼？">

`a` 就是 `i`。意思是：**i ≥ 1 時可能有反例。** 在這個分支裡 `i ≤ n`，但不是 `i < n`，所以 i 剛好等於 n。例如 i = n = 5：輸出裡 `#eval buggyIndex 5 5` 印出的 `5`，就是越界的那一格。Lean 不用運氣，直接把邊界指給你看。

</ac-reveal>

`safeIndex_ok` 那一段沒有任何訊息，就是證明通過。最後兩行 `#print axioms` 顯示：`only_admin_deletes` 只用到 `propext`，`safeIndex_ok` 用到 `propext`、`Quot.sound`，都在網站允許的三個標準公理裡。

| | Python 隨機測試 | Lean 證明 |
|---|---|---|
| 檢查了多少個 | 10 萬組 (i, n) | 所有的 i、n |
| 有錯的 `buggyIndex` | 全部通過，沒抓到 | 證不過，指出 i ≥ 1 時可能有反例 |
| 抓不抓得到，靠什麼 | 要剛好抽到 i = n | 不靠運氣 |

<ac-callout type="pitfall" title="「十萬次都通過」不等於沒有錯">

測試是抽查，可能剛好漏掉邊界。證明涵蓋所有輸入，邊界的錯躲不掉。AI 跟你說「測過很多次都沒問題」時，記得這個例子。

</ac-callout>

## 小測驗

<ac-quiz id="lean-in-industry-quiz">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "`eng.py` 對有錯的 `buggy_index` 跑了十萬次隨機測試，全部通過。這代表它沒有錯嗎？",
      "options": [
        "代表沒有錯：十萬次已經夠多了",
        "不代表：測試是抽查，剛好沒抽到 i 等於 n 的那種情況",
        "代表沒有錯：Python 會自己檢查索引有沒有越界"
      ],
      "answer": 1,
      "explain": "只有 i 剛好等於 n 時才會出錯。用同一個種子數過，那十萬組裡 i = n 的有 0 組，所以測試一次都沒碰到。直接試 `buggy_index(5, 5)` 就得到 5，越界。"
    },
    {
      "type": "single",
      "q": "改版後，Lean 回報下面這段。它告訴你什麼？",
      "code": "Eng.lean:32:90: error: unsolved goals\ncase member\nh : True\n⊢ Role.member = Role.admin",
      "options": [
        "在「會員」這種情況，規則放行了刪除，違反了「只有管理員能刪除」",
        "Lean 當掉了，重跑一次就好",
        "管理員的刪除權限被拿掉了"
      ],
      "answer": 0,
      "explain": "`case member` 是出錯的情況；`h : True` 是規則說他能刪除；`⊢ Role.member = Role.admin` 是安全規則要求他必須是管理員，做不到。改版把會員那三行合成一行，連刪除也放行了。"
    },
    {
      "type": "single",
      "q": "你在 Cedar 團隊，改了一條授權規則。差分測試數百萬次都通過，但證明還沒更新。照 AWS 公布的上線門檻，能發新版嗎？",
      "options": [
        "可以：差分測試數百萬次都通過了",
        "可以：先發版，下一版再補證明",
        "不行：模型、證明、差分測試沒有全部更新到最新，就不發新版"
      ],
      "answer": 2,
      "explain": "據 AWS 公布：「No new Cedar version is released unless its model, proofs, and differential tests are current.」測試只是補強，證明沒更新就不發。"
    }
  ]
}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="lean-in-industry-hands-on" title="自己看一次">

- [ ] 在「權限規則」切到「改版 V2」，先猜再看：Lean 的輸出裡應該有 `case member`，錯誤位置是第 32 行
- [ ] 在「自己改刪除權限」按「只開放訪客」，先猜 Lean 會指出哪一種情況，再看：應該是 `case guest`；再按「誰都不能刪除」，說得出為什麼 Lean 收下
- [ ] 在「抽查機」用 eng.py 的範圍跑三輪，記下「全部通過」幾輪；再把範圍改成 n ≤ 10 跑一輪，應該很快就「抓到了」
- [ ] 下載 [eng.py](./assets/eng.py)，執行 `python3 eng.py`（或請 Claude Code 跑）：應該印出 `有錯的版本，十萬次隨機測試都通過： True`，下一行是 `buggy_index(5, 5) = 5`
- [ ] 打開 [Cedar 的使用案例頁](https://lean-lang.org/use-cases/cedar/)，找到「No new Cedar version is released unless …」那一句
- [ ] 打開 [formal-conjectures](https://github.com/google-deepmind/formal-conjectures)：Left to Solve 的題目敘述，就是從這個 DeepMind 公開的專案來的

</ac-checklist>

## 小結

大公司用 Lean，是為了讓權限、加密這類會出大事的程式不出錯。做法都一樣：先寫規格，再讓 Lean 證明，測試只是補強。
兩個範例你都看到了：Lean 指出權限錯在哪一種角色，也抓到十萬次測試都漏掉的邊界。

這門課接下來教你怎麼讓 AI 寫這種證明、由 Lean 把關。下一章先看 Lean 背後的數學定理庫（[Mathlib：大家一起蓋的數學定理庫](../mathlib/)）和常用工具（[omega 與常用 tactic](../tactics/)）；想直接看分工，跳到〈[你負責判斷，AI 負責操作](../concepts/)〉。

<ac-glossary>

- **規格（specification）**：用精確的語言寫下「程式應該做到什麼」，例如「只有管理員能刪除」。
- **差分測試（differential testing）**：同一批輸入同時餵給兩份程式（例如 Lean 模型和 Rust 正式程式），比對結果是否一致。
- **差一錯誤（off-by-one）**：邊界多算或少算一個，例如把 `<` 寫成 `≤`。
- **安全規則**：規格裡的一種，說「絕對不能發生什麼」。範例一的安全規則是「只有管理員能刪除」。

</ac-glossary>
