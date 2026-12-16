---
title: Mathlib：大家一起蓋的數學定理庫
summary: Lean 本身不認得 Nat.digits，它來自 Mathlib。看它有多大、怎麼一路蓋起來，以及定理的名字怎麼讀、怎麼找。
duration: 12
objectives:
  - 說出 Mathlib 是什麼，為什麼 Left to Solve 的題目離不開它
  - 用時間軸講出 Mathlib 的來歷：2017 年從 Lean 3 起家，2023 年整套搬到 Lean 4
  - 看定理的名字（例如 `sq_nonneg`）猜出它大概在說什麼
  - 知道 `exact?` 會在庫裡找定理，而 AI 記錯的名字一定會被 Lean 擋下
prereqs:
  - 讀過〈[Lean 是什麼](../what-is-lean/)〉
---

〈[Lean 是什麼](../what-is-lean/)〉最後讀的那題寫著 `Nat.digits 3 (2 ^ n)`。其實 Lean 本身不認得 `Nat.digits`，它來自 **Mathlib**。

**一句話：Mathlib 是 Lean 的數學定理庫。** 很多數學家和程式設計師把數學的定義和定理寫成 Lean，每一條都要通過檢查器才放得進去。Left to Solve 的題目敘述和 AI 交的證明，大多建立在它上面。

<ac-reveal prompt="把 `#eval Nat.digits 3 (2 ^ 16)`（2¹⁶ 的三進位各位數）交給**只有 Lean 本身**的檢查器，會得到什麼？第一行加上 `import Mathlib` 之後呢？先猜，再播下面的回放。">

只有 Lean 本身：回報 `Unknown constant`，不認得這個名字。加上 `import Mathlib`：算出 `[1, 2, 0, 0, 2, 2, 2, 2, 0, 0, 1]`。回放裡每一步的說明，就顯示在終端機下方。

</ac-reveal>

<ac-terminal src="./runs/digits.json" rows="12" focus='["Unknown constant `Nat.digits`", "[1, 2, 0, 0, 2, 2, 2, 2, 0, 0, 1]", "declaration uses `sorry`", "6.8G"]'>
</ac-terminal>

第 3 步的清單是**個位數在最前面**，倒過來讀是 `10022220021`，就是〈Lean 是什麼〉抽查過的 2¹⁶。

<ac-callout type="key" title="Mathlib 是 Lean 的「數學課本」">

Lean 本身只懂自然數、加減乘除、清單這些基本的東西；質數、實數、三進位都在 Mathlib 裡。AI 的證明會直接引用 Mathlib 的定理名字，所以認得名字很重要（本單元後半）。

</ac-callout>

## Mathlib 有多大

本課在沙盒裡把 Mathlib v4.36.0（2026-11-16 的版本）的檔案數了一遍。先猜，再看：

<ac-widget src="./widgets/shelf.js" title="Mathlib 書架：先猜，再看每一櫃有多少定理" height="560">

（沒有 JavaScript 時的替代內容）本課沙盒實際數出來：8,712 個 `.lean` 檔、2,368,060 行，以 `theorem`／`lemma` 開頭的行有 192,772 個（grep 數的，粗略數字）。照第一層資料夾分，最多的是：

| 書櫃（資料夾） | 定理數 |
|---|---|
| 代數 Algebra | 30,122 |
| 分析 Analysis | 23,751 |
| 拓樸 Topology | 17,712 |
| 基本資料 Data | 17,454 |
| 環論 RingTheory | 14,605 |
| 數論 NumberTheory | 5,963（第 11） |

名定理的例子：√2 是無理數（`irrational_sqrt_two`，數論櫃）、π > 3（`Real.pi_gt_three`，分析櫃）、質數有無限多個（`Nat.exists_infinite_primes`，Data 櫃）、費馬小定理（`ZMod.pow_card_sub_one_eq_one`，體論櫃）。

</ac-widget>

數論櫃只排第 11，但數論題常常要借別櫃的定理：真題用到的 `Nat.digits` 就在 Data 櫃。

<ac-callout type="note" title="這些數字怎麼數的（實跑紀錄）" collapsed>

數的方法很簡單：`find` 數檔案、`wc -l` 數行、`grep` 數以 `theorem` 或 `lemma` 開頭的行。少數寫法（例如 `alias`、`instance`）沒有算進去，所以是粗略的數字。

<ac-run src="./runs/shelf.json" step="1-5" max-lines="14" focus="192772"></ac-run>

</ac-callout>

## 一段簡短的歷史

Mathlib 不是一家公司做的，是一群人花了快十年，一條一條蓋起來的。下面每個日期都是本課在沙盒裡用 `git log`，從公開的程式庫查出來的（指令和輸出在這一節最後）。

<ac-timeline title="Lean 與 Mathlib 大事記">
<script type="application/json">
{
  "items": [
    { "time": "2013-07", "title": "Lean 的第一個 commit", "text": "Leonardo de Moura 在 2013-07-15 送出 Lean 的第一個 commit。", "color": 1, "group": "Lean 3 的時代" },
    { "time": "2017-07", "title": "mathlib 誕生", "text": "2017-07-21 建立。兩天後，Mario Carneiro 把 Lean 3 內建函式庫裡的數學內容搬進來，從此數學由社群一起維護。", "color": 2, "tag": "起點", "group": "Lean 3 的時代" },
    { "time": "2020-11", "title": "Liquid Tensor Experiment 開始", "text": "把數學家 Peter Scholze 和 Dustin Clausen 的一個新的困難定理寫成 Lean，讓檢查器確認（2020-11-30 建立專案）。", "color": 3, "group": "Lean 3 的時代" },
    { "time": "2021-01", "title": "Lean 4 第一個里程碑版本", "text": "`v4.0.0-m1`（2021-01-04）。Lean 4 是重新設計的新版，Lean 3 寫的檔案不能直接用。", "color": 1, "group": "換到 Lean 4" },
    { "time": "2021-05", "title": "Lean 4 版 Mathlib 開始", "text": "mathlib4 的第一個 commit 在 2021-05-09。", "color": 2, "group": "換到 Lean 4" },
    { "time": "2022-07", "title": "Liquid Tensor Experiment 完成", "text": "2022-07-14 的 commit 訊息只有一個字：`DONE`。前沿數學的新證明，也能被檢查器逐步確認。", "color": 3, "tag": "里程碑", "group": "換到 Lean 4" },
    { "time": "2022-10 → 2023-07", "title": "大搬家：整套庫搬到 Lean 4", "text": "十個月裡有 2,786 個「`feat: port …`」commit，一個檔一個檔搬。最多的 2023-06，一個月 654 個。", "color": 2, "tag": "大工程", "group": "換到 Lean 4" },
    { "time": "2023-09", "title": "Lean 4.0.0 正式版", "text": "2023-09-08。", "color": 1, "group": "Lean 4 的時代" },
    { "time": "2023-10", "title": "Lean 3 版 mathlib 停止更新", "text": "最後一個 commit 在 2023-10-30。之後所有新內容都進 Lean 4 版。", "color": 2, "group": "Lean 4 的時代" },
    { "time": "2026-11", "title": "本課用的版本", "text": "Lean 4.36.0＋Mathlib `v4.36.0`（2026-11-16）。這一年到 12 月 16 日為止，有 520 個作者名字的 commit 進了 Mathlib。", "color": 2, "highlight": true, "tag": "現在", "group": "Lean 4 的時代" }
  ]
}
</script>
</ac-timeline>

最辛苦的是 2022 到 2023 年的「大搬家」。Lean 4 不能直接讀 Lean 3 的檔案，所以整套 mathlib 要一個檔一個檔搬過去（英文叫 port）。搬家期間，兩個版本同時存在：

<ac-chart title="每個月有幾個「搬檔案」的 commit 進了 Lean 4 版 Mathlib">
<script type="application/json">
{
  "type": "bar",
  "x": { "label": "月份" },
  "y": { "label": "commit 數" },
  "labels": ["2022-10", "2022-11", "2022-12", "2023-01", "2023-02", "2023-03", "2023-04", "2023-05", "2023-06", "2023-07", "2023-08"],
  "series": [{ "name": "feat: port 開頭的 commit", "values": [22, 89, 171, 303, 270, 367, 319, 514, 654, 77, 1] }],
  "note": "資料：本課沙盒 2026-12-16 對 leanprover-community/mathlib4 執行 `git log`，數 commit 訊息以「feat: port 」開頭的數量（實跑紀錄第 7 步）。"
}
</script>
</ac-chart>

搬完之後，Mathlib 長得更快了。先猜猜看：

<ac-reveal prompt="2017 年，有 13 個作者名字的 commit 進了 mathlib。2026 年（到 12 月 16 日為止）有幾個？">

**520 個**，是 2017 年的 40 倍。git 只記得作者的名字，同一個人換了名字寫法會被算兩次，所以這是人數的上限估計，但數量級不會錯：每年有幾百個人在寫。下面拖年份，看每一年兩個版本各進了多少。

</ac-reveal>

<ac-widget src="./widgets/growth.js" title="Mathlib 的成長：先猜，再拖年份" height="620">

（沒有 JavaScript 時的替代內容）本課沙盒 2026-12-16 用 `git log` 數的（2026 年只算到 12 月 16 日；作者是「同一年不同的作者名字」）：

| 年份 | Lean 3 版：commit（作者名字） | Lean 4 版：commit（作者名字） |
|---|---|---|
| 2017 | 247（13） | — |
| 2018 | 854（26） | — |
| 2019 | 1,296（53） | — |
| 2020 | 3,354（112） | — |
| 2021 | 5,209（146） | 211（18） |
| 2022 | 6,140（169） | 937（63） |
| 2023 | 1,171（97） | 7,000（186） |
| 2024 | — | 8,780（307） |
| 2025 | — | 10,251（397） |
| 2026 | — | 9,900（520） |

</ac-widget>

<ac-callout type="note" title="這些日期怎麼查的（實跑紀錄）" collapsed>

用 `git clone --filter=tree:0` 只下載 commit 紀錄（不下載檔案內容），四個程式庫加起來不到 60 MB。再用 `git log` 找第一個、最後一個 commit，以及每年、每月的數量。你也可以在自己的電腦上照打一次。

<ac-run src="./runs/history.json" max-lines="12"></ac-run>

</ac-callout>

## 定理的名字怎麼讀

AI 的證明裡常常直接寫定理的名字，例如 `exact sq_nonneg x`。Mathlib 有十幾萬個名字，但取名有規則：**把名字拆成零件，照順序念出來，就是它說的事。**

<ac-widget src="./widgets/names.js" title="定理名字解碼器：拆成零件，先猜，再看 #check" height="560">

（沒有 JavaScript 時的替代內容）本課在沙盒裡用 `#check` 查了六個名字（Lean 4.36.0＋Mathlib v4.36.0），最後一個冒號後面就是定理說的事：

| 名字 | 拆成零件 | `#check` 的敘述 |
|---|---|---|
| `Nat.add_comm` | 自然數的、加法、交換 | `n + m = m + n` |
| `two_mul` | 2、乘 | `2 * n = n + n` |
| `sq_nonneg` | 平方、不是負的 | `0 ≤ a ^ 2` |
| `mul_pos` | 乘、正的 | `0 < a → 0 < b → 0 < a * b` |
| `Nat.Prime.two_le` | 質數、2 ≤ | `Nat.Prime p → 2 ≤ p` |
| `Nat.lt_of_lt_of_le` | < 由 < 和 ≤ 推得 | `n < m → m ≤ k → n < k` |

<ac-run src="./runs/names.json"></ac-run>

</ac-widget>

前面有 `Nat.`、`Real.` 的，是說「這是關於自然數、實數的定理」。換你拆：下面沒有選項了，先用自己的話寫，再看 `#check`。

<ac-widget src="./widgets/decode.js" title="換你拆：沒見過的名字，先寫再看 #check" height="520">

（沒有 JavaScript 時的替代內容）本課沙盒用 `#check` 查了八個名字。先自己拆零件猜，再對照下面的輸出（最後一個冒號後面就是敘述）。注意最後的 `add_pos`：敘述比名字多了 b、c 兩個字母，名字只是線索。

<ac-run src="./runs/decode.json" step="1-8"></ac-run>

</ac-widget>

## 找不到名字？請 Lean 去找：`exact?`

名字記不得怎麼辦？在 `by` 後面寫 `exact?`，Lean 會自己去 Mathlib 裡找一條剛好能用的定理，用 `Try this:` 回報它找到什麼：

<ac-run src="./runs/search.json" step="1-3" focus='["exact Nat.add_comm a b", "exact sq_nonneg x", "exact Nat.Prime.two_le hp"]'></ac-run>

三題都找到了，而且找到的正是上面解碼器裡的名字。第三題連條件 `hp`（p 是質數）都幫你填好了。`Try this:` 後面那一行，就是可以直接寫進證明的寫法。

可是 AI 有時不查，憑印象直接寫一個「聽起來很像」的名字。

<ac-reveal prompt="AI 寫了 `exact square_nonneg x`，想證明 `0 ≤ x ^ 2`。名字聽起來很合理，Lean 會怎麼回？">

**擋下來。** Mathlib 裡沒有 `square_nonneg` 這個定理（真名是 `sq_nonneg`），Lean 回報 `Unknown identifier`，結束碼 1。換成真名字，就沒有訊息、結束碼 0，收下了（看每一步下方的結束碼）：

<ac-run src="./runs/search.json" step="4-5" focus="Unknown identifier `square_nonneg`"></ac-run>

</ac-reveal>

<ac-callout type="key" title="AI 記錯名字，騙不了 Lean">

不存在的名字一定是 error，不會被當成證明收下。你看到 `Unknown identifier`（或 `Unknown constant`）時，先問一個問題：**其他 Mathlib 的名字都認得嗎？** 都認得，就是 AI 編了一個不存在的名字，請它用 `exact?` 查真名。全部都不認得，多半是忘了 `import Mathlib`，或環境沒裝好（開頭第 2 步就是這個樣子）。

</ac-callout>

## 小測驗

<ac-quiz id="mathlib-quiz">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "AI 的證明裡直接用了 Mathlib 的 `irrational_sqrt_two`（√2 是無理數），你沒看過這個定理。這樣引用為什麼可以放心？",
      "options": [
        "Mathlib 裡的定理都已經通過 Lean 檢查；名字存在、敘述對得上，就可以引用",
        "因為 AI 很少記錯定理的名字",
        "因為 Left to Solve 會請人逐一審查每個引用"
      ],
      "answer": 0,
      "explain": "Mathlib 的每一條都通過檢查器才放得進去，所以引用它等於站在已經驗證過的結果上。AI 會記錯名字，但記錯的名字一定被擋下（`Unknown identifier`）。"
    },
    {
      "type": "single",
      "q": "AI 說證明用了 `Nat.digits`，檢查結果如下。檔案裡其他 Mathlib 的名字（例如 `Real.pi_gt_three`）也全都不認得。最可能漏了什麼？",
      "code": "<stdin>:1:6: error(lean.unknownIdentifier): Unknown constant `Nat.digits`",
      "options": [
        "AI 記錯名字，應該是 `Nat.digit`",
        "檔案第一行沒有 `import Mathlib`，或環境沒有裝好 Mathlib",
        "這題的數學說錯了"
      ],
      "answer": 1,
      "explain": "只有一個名字不認得，多半是名字記錯；**全部** Mathlib 的名字都不認得，就是 Mathlib 根本沒載入。本單元開頭的回放第 2 步就是這個樣子：只有 Lean 本身時，`Nat.digits` 也是 `Unknown constant`。"
    },
    {
      "type": "single",
      "q": "AI 的證明裡用了 `abs_nonneg`（`abs` 是絕對值）。照取名規則，它最可能在說什麼？",
      "options": ["`|a| = a`", "`0 < |a|`", "`0 ≤ |a|`：絕對值不是負的"],
      "answer": 2,
      "explain": "`nonneg` 是 ≥ 0。本課沙盒 `#check abs_nonneg` 的結果是 `0 ≤ |a|`。不是 > 0：a = 0 時 |a| = 0。"
    },
    {
      "type": "single",
      "q": "AI 交來的證明檢查結果如下。同一份檔案裡其他 Mathlib 的名字都正常。最可能是什麼問題？",
      "code": "<stdin>:2:40: error(lean.unknownIdentifier): Unknown identifier `square_nonneg`",
      "options": [
        "數學說錯了：x 的平方可能是負的",
        "AI 寫了一個不存在的定理名字，請它用 `exact?` 查真名",
        "Mathlib 沒裝好，要整個重裝"
      ],
      "answer": 1,
      "explain": "其他名字都認得，表示 Mathlib 有載入；只有這個名字不認得，就是名字本身不存在（真名是 `sq_nonneg`）。這是 error，Lean 不會收下。"
    }
  ]
}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="mathlib-hands-on" title="自己查一次">

- [ ] 在「Mathlib 書架」把兩題都答過，再按「★ 名定理」裡的「√2 是無理數」，應該看到它放在 `Mathlib/NumberTheory/Real/Irrational.lean`
- [ ] 打開 Mathlib 的官方文件 [leanprover-community.github.io/mathlib4_docs](https://leanprover-community.github.io/mathlib4_docs/)，在搜尋框輸入 `sq_nonneg`，應該看到它的敘述裡有 `0 ≤ a ^ 2`
- [ ] 打開 [github.com/leanprover-community/mathlib4](https://github.com/leanprover-community/mathlib4)，看首頁的 commit 數：應該比本課 2026-12-16 數到的數字更多（每天都有新 commit）
- [ ] 在「定理名字解碼器」猜完六個名字，最下面的零件字典應該全部解鎖。不看字典，說出 `nonneg` 和 `pos` 差在哪裡
- [ ] 在「換你拆」把八個名字都寫過、看過答案，上方的計數應該是「看過 8／8」。特別看 `add_pos`：它的敘述和你從名字猜的一樣嗎？
- [ ] 如果已照〈[準備與安裝](../setup/)〉裝好環境：先自己寫下 `mul_comm`、`sub_nonneg` 的意思，再請 Claude Code 在 repo 裡對這兩個名字跑 `#check` 並貼出輸出。應該看到結尾分別是 `a * b = b * a` 和 `0 ≤ a - b ↔ b ≤ a`（和「換你拆」裡的沙盒結果一樣）
- [ ] 下次 AI 的證明裡出現一個你沒看過的定理名字，先自己拆成零件猜意思，再請 AI 用 `#check` 印出它的敘述，對照看猜得對不對

</ac-checklist>

## 小結

Mathlib 是 Lean 的數學定理庫：2017 年從 Lean 3 起家，2023 年整套搬到 Lean 4，現在有十九萬多個定理，每年有幾百個人一起寫（2026 年有 520 個作者名字）。
定理的名字有規則，拆成零件就念得出來；記不得就用 `exact?` 找。AI 記錯名字時，Lean 一定擋下。
下一個單元看 AI 證明裡最常見的工具：[omega 與常用 tactic](../tactics/)。

<ac-glossary>

- **Mathlib**：Lean 的數學定理庫。社群把數學的定義和定理寫成 Lean，每一條都通過檢查器才放進去。
- **`import Mathlib`**：寫在 Lean 檔第一行，把整個 Mathlib 載入。沒有這一行，`Nat.digits`、實數 `ℝ` 這些都不認得。
- **commit**：程式庫裡的一次修改紀錄，有作者、日期和說明。本單元的歷史都是從 commit 紀錄查出來的。
- **移植（port）**：把 Lean 3 寫的檔案改寫成 Lean 4 能用的版本。2022–2023 年整套 mathlib 都移植過一次。
- **`#check`**：請 Lean 印出一個名字的敘述。最後一個冒號後面就是它說的事。
- **`exact?`**：請 Lean 在 Mathlib 裡找一條剛好能證明目前目標的定理，用 `Try this:` 回報。

</ac-glossary>
