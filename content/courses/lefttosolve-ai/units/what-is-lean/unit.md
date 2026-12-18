---
title: Lean 是什麼：會改考卷的程式語言
summary: 同一個 double(n) = n + n，Python 只能算、只能抽查；Lean 還能證明「所有 n 都對」，說錯了一定被擋下。
duration: 13
objectives:
  - 用一句話說出 Lean 是什麼：程式語言，也是會檢查證明的「證明助理」
  - 分清三層：算一個、抽查很多個、證明全部，知道只有第三層才是證明
  - 看懂 Lean 擋下錯誤的樣子，以及網站為什麼另外禁止 `sorry`、只收三個標準公理
  - 把一行真題的 Lean 敘述翻成白話
  - 知道檢查器只保證「檔案裡寫的那一句」：AI 改弱了題目，檢查器照樣收下，要自己對回原題
prereqs:
  - 不需要會寫程式；會一點點 Python 更好，不會也沒關係
---

這門課會一直提到 Lean：題目用 Lean 寫，AI 交的證明是 Lean，把關的檢查器也是 Lean。你不用學會寫它，但最好知道它是什麼。

**一句話：Lean 是一種程式語言，也是<ac-term def="會逐步檢查數學證明的程式。你寫下推理，它一步一步確認每一步都成立。">證明助理</ac-term>（proof assistant）。** 它能像 Python 一樣算出答案，但更重要的是，它會檢查證明。

打個比方：**Python 像計算機，Lean 像改考卷的老師**——只看答案不夠，每一步推理都要對。

下面用同一個小函數比一比：`double(n) = n + n`，也就是把 n 加兩次。分三層，每一層先猜，再看兩邊真的跑出來的輸出。

<ac-widget src="./widgets/layers.js" title="三層比較：同一個 double，Python 和 Lean 各做到哪裡" height="760">

（沒有 JavaScript 時的替代內容）兩邊都在本課沙盒裡真的跑過（Python 3.12、Lean 4.33.1），完整輸出見下方的實跑紀錄。

| 這一層 | Python（`intro.py`） | Lean（`Intro.lean`） |
|---|---|---|
| 1 算一個 | `print(double(3))` 印出 `6` | `#eval double 3` 印出 `6` |
| 2 抽查很多個 | `all(double(n) == 2 * n for n in range(1_000_000))` 印出 `True`：一百萬個都對，但還是抽查 | `example : double 3 = 6 := by decide` 沒有任何訊息＝通過，但也只是一個例子 |
| 3 證明全部 | 寫不出來：`range` 再大也是有限個 | `theorem double_eq_two_mul (n : Nat) : double n = 2 * n` 沒有任何訊息＝檢查器接受，對所有 n 都成立 |

**第 3 層為什麼就是證明？** `n` 是一個字母，代表「隨便哪一個自然數」。三行各做一件事，而且每一步都不需要知道 n 是幾。這和國中代數寫證明是同一件事：

| Lean 第幾行 | 在做什麼 | 國中代數會這樣寫 | 只寫到這一行就交給 Lean，它說還要證的（`⊢` 後面） |
|---|---|---|---|
| 11 `theorem … := by` | 寫下主張 | 設 n 是任何自然數，要證 double(n) = 2 × n | `⊢ double n = 2 * n` |
| 12 `unfold double` | 照第 2 行的定義，把 `double n` 換成 `n + n` | 由定義，要證的變成 n + n = 2 × n | `⊢ n + n = 2 * n` |
| 13 `omega` | 自動整理加減：兩邊都是「2 個 n」 | n + n 是 2 個 n，左右相同，證畢 | 沒有了，`結束碼：0` |

沒有一步用到「n 是幾」，所以 n 換成任何數，這三步都走得通。拿掉任何一行，檢查器都不收（第 4 步是拿掉 `unfold double` 的結果）：

<ac-run src="./runs/proof-steps.json" focus='["⊢ double n = 2 * n", "⊢ n + n = 2 * n", "omega could not prove the goal"]'></ac-run>

</ac-widget>

## 三層，只有第三層是證明

- **第 1 層：算一個。** 兩邊都印出 `6`。在這一層，Lean 和 Python 一樣，就是程式語言。
- **第 2 層：抽查很多個。** Python 一口氣檢查一百萬個，全部都對。可是第一百萬零一個沒有檢查。**再多也是有限個，抽查不是證明。**
- **第 3 層：證明全部。** Lean 的 `theorem` 說的是「對所有自然數 n，`double n = 2 * n`」。檢查器收下了，就等於對無限多個 n 一次說完。Python 做不到。

範例裡出現的幾個字，懂到這裡就夠：

| 寫法 | 意思 |
|---|---|
| `#eval` | 算出答案，像 Python 的 `print` |
| `example`、`theorem` | 寫下一個要證明的命題，再附上證明；`theorem` 會取名字（例如 `double_eq_two_mul`），檔案最後的 `#print axioms` 就是用名字找它 |
| `by` | 後面接<ac-term def="請 Lean 用某種方法自動完成證明的指令，英文是 tactic。">策略</ac-term>（tactic）：請 Lean 用某種方法自動完成證明 |
| `decide` | 把一個可以直接算出真假的具體命題算出來，例如 `double 3 = 6` |
| `unfold double` | 把 `double` 的定義展開（換成 `n + n`） |
| `omega` | 自動處理整數、自然數加減與大小比較的推理 |

看實跑輸出時有一個重點：**在 Lean 裡，沒有訊息就是通過。** 第 2、3 層加進去的程式，輸出一行都沒多，結束碼是 `0`。下面是 Lean 這邊的逐段回放：

<ac-terminal src="./runs/lean.json" step="1-4" rows="12" focus="結束碼：0">
</ac-terminal>

這個範例只用了 Lean 核心，沒有用到 <ac-term>Mathlib</ac-term>（Lean 的數學函式庫）。Left to Solve 的題目大多建立在 Mathlib 上。整份範例在沙盒裡檢查完不到 1 秒。

<ac-callout type="key" title="Lean 的檢查器看的是推理，不是答案">

`theorem` 後面寫的是「我主張什麼」，`by` 後面寫的是「我怎麼證」。檢查器把每一步都驗過，才會收下。答案碰巧對、但推理不成立，它一樣不收。

</ac-callout>

## 說錯了會怎樣

先看 Python。`intro.py` 最後一行故意寫錯：`assert double(3) == 7`。

<ac-run src="./runs/python.json" step="5" focus="AssertionError"></ac-run>

前面幾行都正常印出，最後丟出 `AssertionError`，指向第 13 行。Python 只檢查你寫下的那一個例子。

<ac-reveal prompt="把最後一行的 `== 7` 改成 `== 6` 再跑一次，最後幾行會印出什麼？">

不會再有 `AssertionError`：最後兩行是「`double(3) == 6 檢查通過`」和「`一百萬個都對： True`」，結束碼 0。改對的那一行只是安靜地通過，不會多印任何東西。（行尾的註解 `# 說錯了` 是原檔留下的，沒有影響。）

<ac-run src="./runs/python-fix.json" focus='["一百萬個都對： True", "結束碼：0"]'></ac-run>

</ac-reveal>

Lean 那邊也故意寫錯兩個定理。先猜第一個：

<ac-reveal prompt="AI 寫了 `theorem wrong : double 3 = 7 := by decide`。Lean 會怎麼回？">

回報 error。`decide` 真的去算了 `double 3 = 7`，結果它**證明了這個命題是假的**。原文是 ``Tactic `decide` proved that the proposition`` ``double 3 = 7`` ``is false``，就在下面整份輸出的第 3–5 行，開頭的 `Intro.lean:16:35` 指出錯在第 16 行。

</ac-reveal>

第二個錯得比較隱密：`theorem wrong_general (n : Nat) : double n = n`，主張「對所有 n，加兩次等於自己」。這次 Lean 不只說「證不出來」，還給了線索。

<ac-reveal prompt="`omega` 回報「可能的反例滿足 `a ≥ 1`，其中 `a := ↑n`」。這句話在告訴你什麼？">

`a` 就是 `n`。意思是：**n ≥ 1 時，這個說法可能不成立。** 拿 n = 1 試試：`double 1 = 2`，不等於 1。說法錯了，Lean 不收，還把找反例的方向指給你。

</ac-reveal>

整份 `Intro.lean` 交給 Lean 的真實輸出，兩個 error 都在這裡：

<ac-run src="./runs/lean.json" step="5" focus='["is false", "a possible counterexample may satisfy the constraints"]'></ac-run>

兩邊對照：

- **說錯一個具體的值**：Python 的 `assert` 丟出 `AssertionError`；Lean 的 `decide` 證明這個命題是假的。
- **說錯一個對所有 n 的說法**：Python 本來就寫不出這種說法（第 3 層）；Lean 的 `omega` 證不出來，還給出「n ≥ 1 時可能是反例」的線索。

<ac-callout type="key" title="AI 寫錯，Lean 會擋下">

這就是整門課說的「AI 騙不了人」。AI 寫的定理說錯了、證明的步驟不成立，檢查器都會回報 error，不會收下。你不用看懂證明，只要確認 AI 證的就是題目那一句，再看檢查器有沒有收下（本單元後面「AI 悄悄改了題目」會看到為什麼要確認）。

</ac-callout>

## 兩條網站規則：`sorry` 與 `#print axioms`

不過 Lean 有一個「先欠著」的寫法，只給警告、不會擋下。所以 Left to Solve 另外定了兩條規則。

### 規則一：不准用 `sorry`

`sorry` 的意思是「這裡的證明先欠著」。把用了 `sorry` 的定理單獨交給 Lean：

<ac-run src="./runs/lean.json" step="6" focus='["warning: declaration uses `sorry`", "結束碼：0"]'></ac-run>

只有一行 **warning**，結束碼是 `0`，Lean 沒有擋下。如果網站接受 `sorry`，什麼都能「證」。所以 **Left to Solve 禁止 `sorry`**，也禁止 `native_decide`。後面〈[你負責判斷，AI 負責操作](../concepts/)〉單元的第 2、3 份證明，就是這兩種被擋下的樣子。

### 規則二：只能用三個標準公理

<ac-term>公理</ac-term>是不用證明、直接相信的前提。`#print axioms` 會列出一個定理最終依賴哪些公理。網站只允許三個：`propext`、`Classical.choice`、`Quot.sound`。

整份輸出的最後一行是：`'double_eq_two_mul' depends on axioms: [propext, Quot.sound]`

| 網站允許的公理 | `double_eq_two_mul` 有沒有用到 |
|---|---|
| `propext` | 有 |
| `Classical.choice` | 沒有 |
| `Quot.sound` | 有 |

兩個都在清單裡，符合規定。清單以外的公理一律不收。官方檢查怎麼用這兩條規則把關，見〈[你負責判斷，AI 負責操作](../concepts/#檢查器的兩道關卡)〉的「檢查器的兩道關卡」；解題時為什麼不能叫 AI 繞過，見〈[解題與檢查](../solve-and-check/#不要讓-ai-繞過檢查)〉。

## 讀懂一行真題

Left to Solve 上的題目都長這樣：一行 Lean 敘述，證明的位置是 `sorry`，等人來補。下面是一題真的開放問題，題號 `oeis-a004642`，來自 OEIS 的一個猜想。看起來全是符號，其實一段一段翻，很快就懂。

<ac-widget src="./widgets/readline.js" title="讀懂一行 Lean：oeis-a004642" height="520">
<script type="application/json">
{
  "code": [
    [{"seg": "thm", "t": "theorem main :"}, " ", {"seg": "all", "t": "∀ n : ℕ,"}, " ", {"seg": "gt", "t": "15 < n →"}, " ", {"seg": "mem", "t": "0 ∈"}, " ", {"seg": "digits", "t": "Nat.digits 3 (2 ^ n)"}, " ", {"seg": "sorry", "t": ":= by"}],
    [{"seg": "sorry", "t": "sorry"}]
  ],
  "segs": [
    {"id": "thm", "code": "theorem main :", "zh": "以下是要證明的命題", "sym": "`theorem` 是定理：一個要證明的命題，這題的名字叫 `main`。冒號後面就是命題本身。"},
    {"id": "all", "code": "∀ n : ℕ,", "zh": "對每一個自然數 n", "sym": "`∀` 讀作「對每一個」；`ℕ` 是自然數（0、1、2、3……）；`n : ℕ` 是「n 是自然數」。"},
    {"id": "gt", "code": "15 < n →", "zh": "只要 n 大於 15，就……", "sym": "`→` 讀作「就」：箭頭前面成立，後面就要成立。"},
    {"id": "digits", "code": "Nat.digits 3 (2 ^ n)", "zh": "把 2 的 n 次方寫成三進位後的各位數字", "sym": "`2 ^ n` 是 2 的 n 次方；`Nat.digits 3` 把一個數寫成三進位，Lean 回傳的是一串數字。"},
    {"id": "mem", "code": "0 ∈ …", "zh": "這串數字裡有 0", "sym": "`∈` 讀作「在……裡面」。`0 ∈ 那串數字`，就是「那串數字裡有 0」。"},
    {"id": "sorry", "code": ":= by sorry", "zh": "證明還沒有人寫出來", "sym": "`:=` 後面接證明，`by` 後面接策略；這裡只有 `sorry`（先欠著）。網站上的題目敘述都長這樣，等人來補。"}
  ],
  "ask": {
    "q": "把六段接起來，整句是什麼意思？",
    "options": [
      {"t": "2 的 n 次方寫成三進位以後，一定超過 15 位"},
      {"t": "n 大於 15 時，2ⁿ 寫成三進位，一定有某一位是 0", "ok": true},
      {"t": "三進位的數字裡，0 一定出現超過 15 次"}
    ],
    "answer": "整句白話：「**n 大於 15 時，2ⁿ 寫成三進位一定有某一位是 0。**」這在網站上是未解的開放問題：證明的位置還是 `sorry`，沒有人寫得出來。"
  }
}
</script>

（沒有 JavaScript 時的替代內容）

```text title="oeis-a004642 的 Lean 敘述"
theorem main : ∀ n : ℕ, 15 < n → 0 ∈ Nat.digits 3 (2 ^ n) := by
  sorry
```

| 片段 | 意思 |
|---|---|
| `theorem main :` | 以下是要證明的命題 |
| `∀ n : ℕ,` | 對每一個自然數 n |
| `15 < n →` | 只要 n 大於 15，就…… |
| `Nat.digits 3 (2 ^ n)` | 把 2 的 n 次方寫成三進位後的各位數字（一串數字） |
| `0 ∈ …` | 這串數字裡有 0 |
| `:= by sorry` | 證明還沒有人寫出來 |

整句白話：「n 大於 15 時，2ⁿ 寫成三進位一定有某一位是 0。」

</ac-widget>

為什麼要「n 大於 15」？因為小的 n 有例外。2⁴ = 16，三進位是 `121`，沒有 0；2¹⁵ = 32768，三進位是 `1122221122`，也沒有 0。自己挑幾個 n 抽查看看：

<ac-widget src="./widgets/base3.js" title="自己抽查：2ⁿ 寫成三進位，有沒有 0？" height="460">

（沒有 JavaScript 時的替代內容）本課在沙盒裡用 Python 3.12 算過：2¹⁶ = 65536，三進位是 `10022220021`，有 0。把 n = 0 到 2999 全部算一遍，三進位沒有 0 的 n 只有 `[0, 1, 2, 3, 4, 15]`，大於 15 的一個都沒有。實跑紀錄就在下方。

</ac-widget>

同樣的抽查，本課在沙盒裡用 Python 也真的跑了一次（程式是 [`a004642.py`](./assets/a004642.py)，十幾行，可以下載來看）：

<ac-run src="./runs/a004642.json" focus="沒有 0 的 n： [0, 1, 2, 3, 4, 15]"></ac-run>

算到 3000，n 大於 15 的每一個都有 0。可是回想三層比較：**這是第 2 層，抽查。** 第 3000 個之後沒有檢查，也沒有人能證明對所有 n 都成立。要讓這題從「看起來都對」變成「已解」，需要一份被檢查器收下的第 3 層證明。

這題的 Lean 敘述用到 `Nat.digits`，要有 Mathlib（Lean 的數學函式庫）才讀得懂；本單元其他例子的沙盒只有 Lean 核心，所以前面只做翻譯。下面這一段另外用 Lean 4.36.0＋Mathlib 真的跑過。

## AI 悄悄改了題目

假設你請 AI 解 oeis-a004642，它回報「證明完成，沒有 sorry」。檢查器真的收下了。這樣就算解了嗎？

<ac-widget src="./widgets/swap.js" title="AI 悄悄改了題目：檢查器收下了，但證的是哪一句？" height="620">

（沒有 JavaScript 時的替代內容）AI 交來的敘述是 `theorem main : ∀ n : ℕ, 15 < n ∧ n < 20 → 0 ∈ Nat.digits 3 (2 ^ n)`，比原題多了「`∧ n < 20`」，只要證 n = 16 到 19 四個數。本課在沙盒（Lean 4.36.0＋Mathlib v4.36.0）實跑：AI 的版本沒有 error，`#print axioms` 只用到三個標準公理，檢查器收下；同一份證明用在原題上，`interval_cases` 找不到上限，被擋下。檢查器只保證「檔案裡寫的那一句」被證明了，那一句是不是原題，要你自己對。

<ac-run src="./runs/swap.json"></ac-run>

</ac-widget>

<ac-callout type="tip" title="你不用會寫 Lean，但要大致看懂">

整門課的分工不變：**Lean 由 AI 寫，你負責判斷。** 你要能做到三件事：把題目敘述大致翻成白話，確認 AI 要證的就是這一句（上面那種改弱的版本，檢查器照樣收下）；看懂檢查器的 error、warning；以及看最後那一行，確認被收下了。

</ac-callout>

## 小測驗

<ac-quiz id="what-is-lean-quiz">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "AI 把第 3 層的主張改成 `theorem t (n : Nat) : double n = n + 1`，證明照樣寫 `unfold double` 和 `omega`。檢查器會收下嗎？",
      "options": [
        "會：證明的寫法和第 3 層一模一樣",
        "不會：n = 0 時 double 0 = 0，不等於 1，說法是錯的，檢查器不會收下錯的說法",
        "會：Lean 只檢查證明的格式，不管主張對不對"
      ],
      "answer": 1,
      "explain": "檢查器看的是「這幾步能不能推出這個主張」。主張本身是錯的，就推不出來，一定回報 error。這和整份 `Intro.lean` 裡的 `wrong_general` 是同一種情況：omega 會給出反例線索。"
    },
    {
      "type": "single",
      "q": "AI 交來一份 Lean 證明，檢查結果只有下面這一行，結束碼 0。Left to Solve 會接受嗎？",
      "code": "owe.lean:4:8: warning: declaration uses `sorry`",
      "options": ["不會：網站禁止 `sorry`，它代表證明還欠著", "會：只是 warning，不是 error", "會：結束碼是 0，就是通過"],
      "answer": 0,
      "explain": "Lean 對 `sorry` 只給 warning，不會擋下，所以網站另外禁止 `sorry`（也禁止 `native_decide`）。否則什麼都能「證」。"
    },
    {
      "type": "single",
      "q": "`#print axioms` 印出下面這行。照網站的公理規定，這個定理過不過？",
      "code": "'double_eq_two_mul' depends on axioms: [propext, Quot.sound]",
      "options": ["不過：三個標準公理沒有全部用到", "不過：用到公理就代表沒有證明", "過：用到的兩個都在網站允許的三個標準公理裡"],
      "answer": 2,
      "explain": "網站只允許 `propext`、`Classical.choice`、`Quot.sound`。用到其中幾個都可以，不必全部用到；清單以外的才不收。"
    },
    {
      "type": "match",
      "q": "把本單元實跑看過的輸出，配上它代表的判決。",
      "pairs": [
        ["`warning: declaration uses sorry`，結束碼 0", "Lean 沒擋下，但網站不收"],
        ["`error: … proved that the proposition … is false`", "擋下：說法是錯的"],
        ["沒有任何訊息，結束碼 0", "收下"],
        ["`depends on axioms: [propext, Quot.sound]`", "公理合乎網站規定"]
      ],
      "explain": "看輸出時先看有沒有 error，再看有沒有 `sorry` 的 warning，最後看公理清單。三關都過，才算收下。"
    },
    {
      "type": "single",
      "q": "如果把 oeis-a004642 的「`15 < n`」拿掉，變成「對每一個自然數 n，2ⁿ 寫成三進位一定有 0」，這句話還對嗎？",
      "options": [
        "對：反正大的 n 都有 0",
        "不對：n = 4 時 2⁴ = 16，三進位是 `121`，沒有 0",
        "不知道：一定要用 Lean 才能判斷"
      ],
      "answer": 1,
      "explain": "本課的 Python 抽查列出了沒有 0 的 n：`[0, 1, 2, 3, 4, 15]`。只要一個反例，「對每一個 n」就不成立。這也是題目要寫「15 < n」的原因：敘述差一個條件，意思就完全不同。"
    }
  ]
}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="what-is-lean-hands-on" title="自己看一次">

- [ ] 在上面的「三層比較」把三層都答過，最下面出現總表。你應該能指出：Python 在「證明全部」那一列是 ✗
- [ ] 下載 [`intro.py`](./assets/intro.py)。電腦有 Python 的話執行 `python3 intro.py`，最後應該看到 `AssertionError`，指向第 13 行；沒有 Python 也沒關係，請 Claude Code 幫你跑，叫它貼出最後 3 行
- [ ] 下載 [`Intro.lean`](./assets/Intro.lean)，用文字編輯器打開，找到第 24 行的 `sorry`，說得出「為什麼網站不收它」
- [ ] 在「讀懂一行 Lean」把六段都點開，先不看答案，自己寫出整句白話，再和答案對照
- [ ] 打開 [https://lefttosolve.com/p/oeis-a004642/agent.txt](https://lefttosolve.com/p/oeis-a004642/agent.txt)，找到 `THE EXACT LEAN TARGET` 那一節，應該看到 `theorem main : ∀ n : ℕ, 15 < n → 0 ∈ Nat.digits 3 (2 ^ n)`，就是你剛剛翻譯的那一行（2026-12-15 時的內容）
- [ ] 在「自己抽查」輸入 n = 16，確認三進位裡有被框起來的 0；再按「n = 15」，確認沒有 0
- [ ] 把 `intro.py` 最後一行的 `== 7` 改成 `== 6`，先預測會印出什麼，再執行一次（或請 Claude Code 跑）。應該不再有 `AssertionError`，最後一行是 `一百萬個都對： True`
- [ ] 在「AI 悄悄改了題目」點出被改掉的那一段，說得出為什麼檢查器收下了、這題卻還沒解

</ac-checklist>

## 小結

Lean 是程式語言，也是證明助理。它能像 Python 一樣算，但真正的差別在第三層：`theorem` 對所有 n 一次說完，而且被檢查器確認。
說錯了，Lean 會回報 error 擋下；`sorry` 只得到 warning，所以網站另外禁止它，並只收三個標準公理。
Lean 不只拿來解數學題：下一個單元〈[大公司怎麼用 Lean：讓重要程式不出錯](../lean-in-industry/)〉會看到，AWS 的權限語言、Windows 用的加密程式庫，也都用它證明程式不出錯。
下一章再看兩件事：題目裡的 `Nat.digits` 從哪裡來（[Mathlib：大家一起蓋的數學定理庫](../mathlib/)），以及 `omega` 這類工具各會做什麼（[omega 與常用 tactic](../tactics/)）。
想直接進入這門課的分工（AI 寫 Lean，你負責判斷），可以跳到〈[你負責判斷，AI 負責操作](../concepts/)〉。

<ac-glossary>

- **證明助理（proof assistant）**：會逐步檢查數學證明的程式。Lean 是程式語言，也是證明助理。
- **定理（theorem）**：一個要證明的命題，加上它的證明。Lean 檢查器確認證明對了才收下。
- **策略（tactic）**：寫在 `by` 後面，請 Lean 用某種方法自動完成證明的指令，例如 `decide`、`unfold`、`omega`。常用的 tactic 見〈[omega 與常用 tactic](../tactics/)〉。
- **`sorry`**：「這裡的證明先欠著」。Lean 只給 warning；Left to Solve 禁止使用。
- **公理（axiom）**：不用證明、直接相信的前提。`#print axioms` 列出一個定理最終依賴哪些公理；Left to Solve 只允許 `propext`、`Classical.choice`、`Quot.sound`。
- **Mathlib**：Lean 的數學函式庫。Left to Solve 的題目大多建立在 Mathlib 上。它的來歷與規模見〈[Mathlib：大家一起蓋的數學定理庫](../mathlib/)〉。

</ac-glossary>
