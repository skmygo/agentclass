---
title: omega 與常用 tactic：AI 證明裡的工具箱
summary: by 後面那一兩個字是什麼？omega 會什麼、不會什麼；Mathlib 的 norm_num、simp、ring、linarith、positivity 各管哪一類題目，失敗時長什麼樣子。
duration: 15
objectives:
  - 說出 `omega` 會什麼：整數、自然數的加減、乘以或除以固定數字、餘數、比大小；也知道它不會什麼
  - 讀懂 omega 的反例線索，分辨「說法本身錯了」和「超出 omega 的能力」
  - 認得 Mathlib 常用的 tactic，知道 `norm_num`、`simp`、`ring`、`linarith`、`positivity` 各管哪一類目標
  - 跟著一份四行的證明，看懂每一行把「還要證的」變成什麼
prereqs:
  - 讀過〈[Lean 是什麼](../what-is-lean/)〉與〈[Mathlib：大家一起蓋的數學定理庫](../mathlib/)〉
---

AI 交來的 Lean 證明裡，`by` 後面常常只有一兩個字：`omega`、`simp`、`linarith`、`norm_num`……這些都是<ac-term def="寫在 by 後面，請 Lean 用某種方法自動完成證明的指令。">策略</ac-term>（tactic），也就是 Lean 的自動化工具。每個工具專門處理一類題目，用錯了，Lean 會回報 error。

你不用會挑工具，但看到名字要知道它在做什麼，看到失敗要看得懂為什麼。

## omega：整數算術的自動推理

`omega` 是 Lean 內建的工具，〈Lean 是什麼〉第 3 層的最後一步就是它，專門處理**整數與自然數**的算術。下面六個敘述都只用 `omega` 證，先猜收不收：

<ac-widget src="./widgets/omega.js" title="omega 收不收？六個敘述，先猜再看" height="640">

（沒有 JavaScript 時的替代內容）六個敘述都在本課沙盒裡交給 Lean 4.36.0（＋Mathlib v4.36.0）檢查過：

| 敘述 | 結果 | 原因 |
|---|---|---|
| x + y = 10、x ≥ 7 ⟹ y ≤ 3 | 收下 | 只有加減、比大小 |
| 2x + 1 = 10 ⟹ 矛盾 | 收下 | 整數：奇數不會等於 10 |
| n 除以 4 餘 3 ⟹ n 除以 2 餘 1 | 收下 | 除以固定數字的餘數 |
| n − 5 + 5 = n | 不收：說法錯了 | 自然數減法減到 0 為止，n = 3 時等於 5 |
| 0 ≤ x × x（x 是整數） | 不收：超出能力 | omega 把 x × x 當成新字母 a，以為 a 可以是 −1 |
| x < 3 ⟹ x + 1 < 4（x 是實數） | 不收：超出能力 | omega 只處理整數、自然數 |

<ac-run src="./runs/omega.json" max-lines="8"></ac-run>

</ac-widget>

omega 到底看得懂哪些式子？下面八句**都是對的**，所以 omega 收不收，只看它看不看得懂。把每一句分成「看得懂／看不懂」：

<ac-widget src="./widgets/sees.js" title="omega 看得懂嗎？八句都是對的，先分再看" height="680">

（沒有 JavaScript 時的替代內容）八句都在本課沙盒只用 `omega` 交給 Lean 檢查過。看得懂（收下）：加減與比大小、乘以固定的數字（3 * x）、除以固定的數字（n / 2）、「不是」（¬）。看不懂（不收）：兩個未知數相乘（x * y）、平方（x ^ 2）、分數 ℚ、未知數在指數上（2 ^ n）。另外，不認識的函數（例如〈Lean 是什麼〉的 `double n`）要先 `unfold` 展開。Lean 自己的錯誤訊息也這樣說：omega 看得懂的是 `linear arithmetic facts about Nat and Int, which may also involve multiplication, division, and modular remainder by constants`。

<ac-run src="./runs/sees.json" max-lines="6"></ac-run>

</ac-widget>

<ac-callout type="pitfall" title="omega 說「不收」，不一定是說法錯了">

把它給的反例代回原式算一次：代得進去（第一個互動的第 4 張，n = 3），是說法錯了，換什麼工具都沒用；代不進去（第 5 張，x × x = −1），是 omega 看不懂，請 AI 換工具。

</ac-callout>

## Mathlib 的工具箱：選對工具

Mathlib 帶來更多工具。下面 8 個最常見：`omega`、`decide`、`simp` 是 Lean 內建的，另外 5 個來自 Mathlib；按鈕下的小字是它管的事。7 個目標 × 8 個 tactic，56 格都交給 Lean 檢查過。先猜，再揭曉：

<ac-widget src="./widgets/toolbox.js" title="選對工具：7 個目標 × 8 個 tactic，56 格都是實跑" height="720">

（沒有 JavaScript 時的替代內容）56 格都在本課沙盒交給 Lean 4.36.0＋Mathlib v4.36.0 檢查過。✓＝收下，✗＝回報 error：

| 目標 | norm_num | simp | ring | linarith | nlinarith | positivity | omega | decide |
|---|---|---|---|---|---|---|---|---|
| 1. 2¹⁰ = 1024 | ✓ | ✗ | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ |
| 2. 97 是質數 | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ |
| 3. 展開平方 | ✗ | ✗ | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ |
| 4. x<3 ⟹ 2x+1<7 | ✗ | ✗ | ✗ | ✓ | ✓ | ✗ | ✗ | ✗ |
| 5. x²+1 > 0 | ✗ | ✗ | ✗ | ✗ | ✓ | ✓ | ✗ | ✗ |
| 6. A ∩ A = A | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| 7. 餘數 | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ |

</ac-widget>

看完總表，記三件事就夠：

1. **每一題都有專門的工具**：數字找 `norm_num`、恆等式找 `ring`、不等式找 `linarith`、「一定是正的」找 `positivity`、整數餘數找 `omega`。
2. **有些工具比較全能，但沒有萬能的**：`nlinarith` 收下了 4 題，可是第 2、6、7 題它都不收。
3. **用錯工具一定被擋下**：56 格裡 40 格是 ✗，沒有一格是「蒙混過關」。工具不對，Lean 就回報 error。

## 一份四行的證明

真正的證明通常是好幾個工具接力。下面是國中的聯立方程式：已知 x + y = 10、x − y = 2，證明 x × y = 24。每寫一行就交給 Lean 一次，看「還要證的」怎麼變。

<ac-steps title="Solve.lean：每寫一行，交給 Lean 一次">

```text title="Solve.lean" ln
import Mathlib

-- 已知 x + y = 10、x - y = 2，證明 x * y = 24
example (x y : ℝ) (h₁ : x + y = 10) (h₂ : x - y = 2) : x * y = 24 := by
  have hx : x = 6 := by linarith
  have hy : y = 4 := by linarith
  rw [hx, hy]
  norm_num
```

<ac-step title="寫下主張" lines="4">

只寫到第 4 行就交給 Lean。`⊢` 上面是**已知**（x、y 是實數，`h₁`、`h₂` 是兩個條件），`⊢` 後面是**還要證的**。

<ac-run src="./runs/steps.json" step="2" focus="⊢ x * y = 24"></ac-run>

</ac-step>

<ac-step title="have：先證 x = 6" lines="5">

`have` 是「先證一個小結論，記下來」。`by linarith` 從 `h₁`、`h₂` 推出 x = 6（兩式相加：2x = 12）。已知多了一行 `hx`，要證的還沒變。

<ac-run src="./runs/steps.json" step="3" focus="hx : x = 6"></ac-run>

</ac-step>

<ac-step title="have：再證 y = 4" lines="6">

同樣用 `linarith` 推出 y = 4，記成 `hy`。

<ac-run src="./runs/steps.json" step="4" focus="hy : y = 4"></ac-run>

</ac-step>

<ac-step title="rw：把 x、y 換掉" lines="7">

`rw`（rewrite，改寫）照 `hx`、`hy`，把要證的式子裡的 x 換成 6、y 換成 4。要證的變成純數字了。

<ac-run src="./runs/steps.json" step="5" focus="⊢ 6 * 4 = 24"></ac-run>

</ac-step>

<ac-step title="norm_num：算出來" lines="8">

`norm_num` 算出 6 × 4 = 24，什麼都不剩。整份交給 Lean：沒有任何訊息，結束碼 0（看下方的結束碼），收下。前面幾步都是 error、結束碼 1，因為證明還沒寫完。

<ac-run src="./runs/steps.json" step="6"></ac-run>

</ac-step>

</ac-steps>

四行用了三種工具：`linarith` 推出 x、y 的值，`rw` 代入，`norm_num` 算數字。每一行都很小，Lean 每一步都檢查過。

<ac-reveal prompt="如果 AI 把第 5 行寫成 `have hx : x = 7 := by linarith`，Lean 會怎麼回？會出現幾個 error？">

**兩個 error，結束碼 1。** 第一個在第 5 行：`linarith failed`，因為從 x + y = 10、x − y = 2 推不出 x = 7。Lean 接著假裝 `hx` 成立、繼續往下檢查，結果要證的變成 7 × 4 = 24，`norm_num` 算出它是假的（`⊢ False`），所以又多一個 error。

<ac-run src="./runs/steps.json" step="7" focus='["linarith failed to find a contradiction", "hx : x = 7", "⊢ False"]'></ac-run>

**先看第一個 error。** 後面的 error 常常是第一個錯誤連帶造成的。把第一個修好（x = 6），後面的通常跟著消失。

</ac-reveal>

## 工具失敗了，換一個

換你來當修證明的人。下面五份證明都用錯了工具，Lean 擋下。挑一個換上去：

<ac-widget src="./widgets/fix.js" title="修一修：換一個工具，救回 AI 的證明" height="700">

（沒有 JavaScript 時的替代內容）五份證明與可以救回它們的工具（全部是上面「選對工具」56 格裡的實跑結果）：x² + 1 > 0 用 `omega` 失敗 → 換 `positivity` 或 `nlinarith`；x < 3 ⟹ 2x + 1 < 7 用 `ring` 失敗 → 換 `linarith` 或 `nlinarith`；展開平方用 `norm_num` 失敗 → 換 `ring`、`linarith` 或 `nlinarith`；餘數用 `linarith` 失敗 → 只有 `omega`；A ∩ A = A 用 `ring` 失敗 → 換 `simp` 或 `norm_num`。

失敗訊息速查表（本課實跑原文；同一個工具不只一種，認得出是誰就夠了）：

| tactic | 失敗時 Lean 說 |
|---|---|
| `omega` | `omega could not prove the goal`（常附反例線索） |
| `norm_num` | `unsolved goals` |
| `simp` | `` `simp` made no progress `` |
| `ring` | ``The `ring` tactic failed to close the goal``、`` `ring_nf` made no progress `` |
| `linarith`、`nlinarith` | `linarith failed to find a contradiction` |
| `positivity` | `not a positivity goal`、`failed to prove positivity` |
| `decide` | `Expected type must not contain free variables`、`` Tactic `decide` failed to reduce `` |

</ac-widget>

widget 下方的「失敗訊息速查表」列出每個工具失敗時的訊息開頭，之後看 AI 的檢查結果時可以回來查。

<ac-reveal prompt="要證 `0 ≤ x ^ 2 + 2 * x + 1`（x 是實數）。AI 試了 `positivity`、`linarith`、`nlinarith`，三個都不收。這句話是錯的嗎？">

**不是。** x² + 2x + 1 = (x + 1)²，平方不會是負的。三個工具只是看不出這一點：`positivity` 一項一項看正負，`2 * x` 可能是負的；`linarith` 不懂平方。給 `nlinarith` 一個提示，也就是 Mathlib 的 `sq_nonneg (x + 1)`（(x + 1)² ≥ 0），就收下了。有時候不是工具選錯，而是工具需要一點提示。

<ac-run src="./runs/hint.json" focus='["failed to prove positivity", "linarith failed to find a contradiction"]'></ac-run>

</ac-reveal>

除了這些自動工具，證明裡還有幾個「搭骨架」的 tactic：`have`（先證一個小結論）、`rw`（照等式換掉）在上面的四行證明看過；`exact`（直接交出一個定理）在〈[Mathlib](../mathlib/#找不到名字請-lean-去找exact)〉的 `exact?` 看過；`unfold`（展開定義）在〈[Lean 是什麼](../what-is-lean/)〉看過。

<ac-callout type="key" title="失敗了是換工具或補步驟，不是繞過去">

看到 AI 把那一行換成 `sorry` 或 `native_decide`（Left to Solve 禁止，見〈[Lean 是什麼](../what-is-lean/#兩條網站規則sorry-與-print-axioms)〉），就該喊停。

</ac-callout>

## 小測驗

<ac-quiz id="tactics-quiz">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "AI 用 `omega` 證「任何整數 x，`0 ≤ x * x`」，Lean 回報下面的訊息。這代表什麼？",
      "code": "error: omega could not prove the goal:\na possible counterexample may satisfy the constraints\n  a ≤ -1\nwhere\n a := x * x",
      "options": [
        "這句話是錯的：存在某個整數 x，讓 x × x ≤ −1",
        "omega 把 x × x 當成新字母 a，看不出 a 不可能是負的；說法是對的，要換工具",
        "Lean 壞了，要重裝"
      ],
      "answer": 1,
      "explain": "把反例代回去：沒有整數 x 讓 x × x = −1，所以反例不可能發生，是 omega 看不懂兩個未知數相乘。換 `positivity` 或 `nlinarith` 這類工具。"
    },
    {
      "type": "single",
      "q": "AI 用 `omega` 證「任何自然數 n，`n - 5 + 5 = n`」，反例線索是 `0 ≤ a ≤ 4`、`a := ↑n`。下一步該怎麼做？",
      "options": [
        "說法本身錯了：n = 3 時 3 − 5 + 5 = 5。請 AI 回頭檢查敘述",
        "換一個更強的 tactic 再試，例如 `nlinarith`",
        "在那一行加 `sorry`，先送出再說"
      ],
      "answer": 0,
      "explain": "代回去：自然數的 3 − 5 是 0，0 + 5 = 5 ≠ 3。反例是真的，換什麼工具都不會過。`sorry` 在 Left to Solve 是禁止的。"
    },
    {
      "type": "single",
      "q": "要證 `(a - b) * (a + b) = a ^ 2 - b ^ 2`（a、b 是實數），最適合的 tactic 是哪一個？",
      "options": ["`omega`", "`decide`", "`ring`"],
      "answer": 2,
      "explain": "展開、整理兩邊的代數恆等式是 `ring` 的專長。`omega` 不處理實數，`decide` 不能有變數。"
    },
    {
      "type": "single",
      "q": "AI 用 `positivity` 證 `0 ≤ x ^ 2 + 2 * x + 1`（x 是實數），Lean 回報下面這一行。為什麼？",
      "code": "error: failed to prove positivity/nonnegativity/nonzeroness",
      "options": [
        "`positivity` 一項一項看正負，`2 * x` 可能是負的，它看不出整體是 (x + 1)²",
        "說法錯了：x = −1 時 x² + 2x + 1 是負的",
        "`positivity` 不處理實數"
      ],
      "answer": 0,
      "explain": "x = −1 時是 1 − 2 + 1 = 0，不是負的；說法是對的。`positivity` 能處理實數（它證得出 x² + 1 > 0），只是看不出要先湊成 (x + 1)²。本課實跑：給 `nlinarith` 一個提示 `sq_nonneg (x + 1)` 就收下了。"
    },
    {
      "type": "single",
      "q": "AI 說「證明完成」，但你請它貼出檢查結果，最前面是下面這一行（後面還有一個 error）。你要怎麼回應？",
      "code": "<stdin>:5:24: error: linarith failed to find a contradiction",
      "options": [
        "請 AI 把第 5 行換成 `sorry`，先送出",
        "沒有通過。請 AI 先看第 5 行：`linarith` 推不出那個 `have` 的結論，檢查那一步是不是寫錯了",
        "換成 `nlinarith` 一定會過，叫 AI 換掉就好"
      ],
      "answer": 1,
      "explain": "有 error 就是沒有通過，AI 說完成也不算。先看第一個 error：第 5 行的小結論推不出來（本單元的例子是把 x = 6 寫成 x = 7）。結論本身錯了，換更強的工具也不會過；`sorry` 是禁止的。"
    }
  ]
}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="tactics-hands-on" title="自己看一次">

- [ ] 在「omega 收不收？」答完六張卡，最下面出現整理表。說得出第 4 張和第 5 張「不收」的原因哪裡不一樣
- [ ] 在第 5 張的「自己代代看」，把 x 從 −12 試到 12，確認沒有任何一個讓 x × x ≤ −1
- [ ] 在「選對工具」揭曉全部 7 題，總表最下面出現「收下幾題」。找出只有一個 tactic 收下的那一題（應該是第 7 題，只有 `omega`）
- [ ] 下載 [`Solve.lean`](./assets/Solve.lean)，用文字編輯器打開，指出哪兩行用了 `linarith`、哪一行把 x 換成 6
- [ ] 在「修一修」把五題都修好，上方應該顯示「修好 5／5」。記下哪一題你換了不只一次，那一題的失敗訊息代表什麼
- [ ] 如果已照〈[準備與安裝](../setup/)〉裝好環境：先預測，再請 Claude Code 把 `Solve.lean` 第 6 行的 `linarith` 換成 `omega`，交給 Lean 並貼出輸出。你該預測的是「收不收、錯在第幾行」；本課沙盒的結果是第 6 行 `omega could not prove the goal`，接著 `No usable constraints found`（x、y 是實數），結束碼 1
- [ ] 下次 AI 交來證明時，掃一遍 `by` 後面的 tactic 名字，用本單元的兩張表說出每一個大概在做什麼；有 error 時，先讀第一個 error 的開頭

</ac-checklist>

## 小結

`omega` 是 Lean 內建的整數算術工具：加減、乘以固定數字、餘數都難不倒它，碰到 x × x、實數就看不懂；它說不收時，把反例代回去，分清是說法錯了還是工具不對。
Mathlib 再帶來一整箱工具：`norm_num` 算數字、`ring` 管恆等式、`linarith` 管不等式、`positivity` 管「一定是正的」、`simp` 用規則化簡。用錯工具，Lean 一定擋下。
認識了 Lean、Mathlib 和這些工具，接下來看整門課的分工：[你負責判斷，AI 負責操作](../concepts/)。

<ac-glossary>

- **策略（tactic）**：寫在 `by` 後面，請 Lean 用某種方法自動完成證明的指令。
- **omega**：Lean 內建的工具，自動處理整數、自然數的加減、乘除固定數字、餘數與比大小。
- **反例線索**：omega 失敗時給的「可能的反例」。代回原式算得通，說法就是錯的；代不進去，就是 omega 看不懂。
- **norm_num**：Mathlib 的工具，把式子裡的數字算出來，也會判斷質數。
- **simp**：用一大堆已知成立的改寫規則化簡目標。Lean 內建，Mathlib 加了大量規則。
- **ring**：Mathlib 的工具，證明代數恆等式（展開、整理兩邊）。
- **linarith**：Mathlib 的工具，從已知的一次不等式推出要證的不等式。`nlinarith` 是加強版，會考慮平方與相乘。
- **positivity**：Mathlib 的工具，證明「某個式子 > 0 或 ≥ 0」。
- **decide**：Lean 內建，把沒有變數的具體命題直接算出真假。
- **have**：在證明中間先證一個小結論，取名字記下來，後面可以用。
- **rw**：rewrite，照一個等式把目標裡的東西換掉。

</ac-glossary>
