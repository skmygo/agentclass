---
title: 解題與檢查：搜尋找例子、Lean 驗例子、讀錯誤修正
summary: 用 10 階正交拉丁方看 AI 解題的典型樣子：電腦搜尋找到例子，Lean 檢查器逐格驗證，錯誤訊息交回給 AI 修正。
duration: 20
objectives:
  - 用 10 階正交拉丁方說明「電腦搜尋找例子 → Lean 驗證例子」的分工
  - 說出截線與精確覆蓋在搜尋程式裡的角色
  - 讀懂 `unfold` 錯誤訊息的「哪裡錯、為什麼、怎麼修」
  - 看到 `REJECTED` 時把錯誤訊息原文交回給 AI，而不是叫它用 `sorry`／`native_decide` 繞過
prereqs:
  - 認得 `ACCEPTED`／`REJECTED` 與三個標準公理（〈[你負責判斷，AI 負責操作](../concepts/)〉）
  - 知道 mo-191593 在 GitHub 上已有 7 個開放 PR，所以這題只在本機示範（〈[選題](../pick-problem/)〉）
---

1782 年，歐拉猜想：不可能做出兩個 10×10 的拉丁方 L、M（每列、每行 0–9 各出現一次），疊起來 100 格的 (L, M) 配對又全部不同。這個猜想撐了一百七十多年，直到 1959 年才被 Parker 等人用一個具體的例子推翻。Left to Solve 的 mo-191593 就是這一題：證明這樣的一對**存在**。

「存在一個例子」這類題目，正是 AI 最擅長的：**找**例子很難，交給電腦搜尋；**驗**例子很機械，交給 Lean 檢查器逐格核對。2026-12-14 實作紀錄裡，AI 寫的搜尋程式 1 分 45 秒就找到一對，Lean 第二次檢查就 `ACCEPTED`。你不必看懂搜尋程式寫得好不好——只要檢查器說過，例子就是對的。下面就是紀錄找到的那一對，先親手摸摸看。

<ac-widget src="./widgets/latin.js" title="拉丁方與正交檢查器：點格子、改格子、看三項檢查" height="1150">

這個互動需要 JavaScript。以下是 2026-12-14 實作紀錄附錄 A 找到的那一對（左邊是 L、右邊是 M，每行最前面是列號，列、行都從 0 起算）：

```text title="附錄 A：L（左）與 M（右）"
 0  5 1 7 8 4 9 3 2 6 0    1 6 4 9 3 8 7 0 2 5
 1  8 5 3 1 2 6 9 0 7 4    5 8 2 0 9 3 6 4 1 7
 2  2 4 8 6 9 7 0 1 5 3    7 4 8 5 2 9 3 1 6 0
 3  4 3 0 5 1 8 6 7 2 9    2 3 0 4 8 6 9 7 5 1
 4  0 7 9 3 5 2 4 8 1 6    8 0 9 1 7 4 5 2 3 6
 5  6 9 5 7 8 4 1 3 0 2    4 5 3 6 1 0 2 9 7 8
 6  1 8 4 2 0 3 5 6 9 7    9 7 1 3 6 5 0 8 4 2
 7  9 6 2 0 3 1 7 5 4 8    0 1 6 2 4 7 8 5 9 3
 8  3 0 6 4 7 5 2 9 8 1    6 9 7 8 5 2 1 3 0 4
 9  7 2 1 9 6 0 8 4 3 5    3 2 5 7 0 1 4 6 8 9
```

第 0 列第 0 行疊起來是 (5, 1)，這個配對在 100 格裡只出現一次；100 格的配對兩兩不同，所以 L、M 正交。互動版可以點格子看配對、標出截線、改任一格並即時看三項檢查（L 拉丁、M 拉丁、配對全不同）哪一項失敗。

</ac-widget>

三件事試試看：

- 點 M 的任一格：L 的同一格一起亮起來，下面寫著這個配對只出現 1 次。
- 切到「疊起來看」：右邊的次數表 100 格全是 1——100 種可能的配對每種剛好出現一次，這就是**正交**。
- 按「故意改壞：M[0][0] 改成 6」，看三項檢查哪幾項變成 ✗、哪幾格變紅。

## 三項檢查：Python 也指出同一格

檢查器在你的瀏覽器裡算。本課在沙盒裡（Python 3.12）用 [verify.py](./assets/verify.py) 做同樣的三項檢查，先驗附錄的 L、M：

<ac-run src="./runs/verify.json" step="1" focus="結論：L、M 是一對正交拉丁方"></ac-run>

再把 M[0][0] 從 1 改成 6，和檢查器的「故意改壞」是同一個改法：

<ac-run src="./runs/verify.json" step="2" focus='["第 0 列：6 出現在第 0, 1 行", "第 0 行：6 出現在第 0, 8 列", "配對 (5, 6) 重複出現在 [(0, 0), (2, 8)]"]'></ac-run>

只改一格，三項裡就有兩項失敗。M 原本的 6 在第 0 列第 1 行、第 8 列第 0 行，左上角再放一個 6，第 0 列和第 0 行就各有兩個 6；(5, 6) 這個配對本來在第 2 列第 8 行，現在左上角也是 (5, 6)。L 沒動，所以還是拉丁方。Python 指出的格子，和檢查器標紅的格子一模一樣。

<ac-reveal prompt="把 M 的第 0 列和第 1 列整列對調，M 還是拉丁方嗎？L、M 還正交嗎？">

M 還是拉丁方：整列搬動，每一列的內容沒變，每一行也只是兩個數字換位置，不會多出重複。但**不再正交**，疊起來只剩 80 種配對。可見正交比「兩個都是拉丁方」嚴格得多。

<ac-run src="./runs/verify.json" step="3" focus="100 格裡有 80 種不同的配對"></ac-run>

在上面的檢查器按「故意改壞：對調 M 的第 0、1 列」再切到「疊起來看」，次數表會出現 0（沒出現的配對）與 2、3（重複的配對）。

</ac-reveal>

## AI 怎麼找到 M：截線與精確覆蓋

隨便填一個 M 再檢查，幾乎不可能剛好正交。紀錄裡 AI 換了一個拆法。先切到檢查器的「截線」模式、選 k=1：M 裡的 10 個 1 剛好落在每列一格、每行一格，而 L 在這 10 格的值是 0–9 各一次。這樣的 10 格叫 L 的一條**截線**（transversal）。

反過來想：只要在 L 裡找出 10 條**互不相交**的截線，第 k 條的格子填 k，填出來的 M 自動是拉丁方（每個 k 在每列、每行各一次），也自動和 L 正交（每個 k 配到的 L 值 0–9 各一次）。從幾百條截線裡挑 10 條、剛好蓋滿 100 格又不重疊，是一個**精確覆蓋**（exact cover）問題。

本課照紀錄的思路重寫了 [mols10.py](./assets/mols10.py)。下面是它的主迴圈，數字來自下一節沙盒實跑的那一次：

<ac-steps title="mols10.py 的主迴圈：隨機拉丁方 → 截線 → 精確覆蓋 → 填出 M">

```python ln
for attempt in range(1, 1000):
    L = random_latin(rng)
    ts = transversals(L)
    picked, nodes = exact_cover(ts, limit=20000)
    status = "找到 10 條不相交的截線" if picked else "找不到，換下一個"
    print(f"第 {attempt} 個隨機拉丁方：{len(ts)} 條截線，搜尋 {nodes} 個節點 → {status}（累計 {time.time() - start:.1f} 秒）", flush=True)
    if picked:
        M = [[None] * N for _ in range(N)]
        for k, i in enumerate(picked):
            for r, c in ts[i]:
                M[r][c] = k
```

<ac-step title="隨機產生一個拉丁方 L" lines="1-2" vars="attempt=1; len(ts)=–; nodes=–; picked=–">

`random_latin` 一列一列填，每一列都是「每一行還沒用過的數字」的隨機排列。保證 L 是拉丁方，但每次都不一樣。

</ac-step>

<ac-step title="列出 L 的全部截線" lines="3" vars="attempt=1; len(ts)=848; nodes=–; picked=–">

`transversals` 從第 0 列往下，每列挑一格，行和數字都不能和前面重複，挑滿 10 列就是一條截線。第 1 個 L 有 848 條。

</ac-step>

<ac-step title="精確覆蓋：挑 10 條不相交的截線" lines="4-6" vars="attempt=1; len(ts)=848; nodes=20032; picked=None">

`exact_cover` 是 Knuth 的 Algorithm X：每次先處理「能蓋住它的截線最少」的那一格。搜過 2 萬個節點還湊不出 10 條，就放棄這個 L。

</ac-step>

<ac-step title="換一個 L 再試" lines="1-3" vars="attempt=8; len(ts)=936; nodes=–; picked=–">

第 2 到第 7 個 L 也都失敗（各有 740–920 條截線）。第 8 個 L 有 936 條截線。

</ac-step>

<ac-step title="第 8 個 L：找到了" lines="4-6" vars="attempt=8; len(ts)=936; nodes=9725; picked=10 條截線">

這次只搜了 9725 個節點，就找到 10 條互不相交、剛好蓋滿 100 格的截線。

</ac-step>

<ac-step title="第 k 條截線的格子填 k，就是 M" lines="7-11" vars="attempt=8; len(ts)=936; nodes=9725; picked=10 條截線">

第 0 條的 10 格填 0、第 1 條填 1……填滿 100 格。每個數字在每列、每行各一次，配到的 L 值又是 0–9 各一次，所以 L、M 正交。

</ac-step>

</ac-steps>

## 真的跑一次：每次結果都不同

本課在沙盒裡（Python 3.12）把 mols10.py 從頭跑了一次，再用 verify.py 驗收找到的那一對。按播放看它一個一個試：

<ac-terminal src="./runs/search.json" rows="18" focus='["找不到，換下一個", "找到 10 條不相交的截線", "結論：L、M 是一對正交拉丁方"]'>
</ac-terminal>

| | 2026-12-14 實作紀錄 | 本課沙盒實跑 |
|---|---|---|
| 搜尋程式 | AI 當場寫的 `mols10.py` | 本課照同樣思路重寫 |
| 截線數 | 800 條 | 936 條（第 8 個 L） |
| 花多久 | 1 分 45 秒 | 63.5 秒，試了 8 個 L |
| 找到的 L、M | 附錄 A（上面檢查器那一對） | 另一對（輸出裡的 L、M） |

隨機搜尋每次結果都不同：換一個 L，截線數、要搜幾個節點、要試幾次都會變，找到的方陣也不一樣。這沒關係，題目只問「存在」，任何一對通過檢查都算數。這正是分工的重點：搜尋程式可以亂試、可以寫得不漂亮，**對不對最後由檢查器說了算**。

## 寫進 Lean：讓核心逐格檢查

找到例子後，AI 把兩個方陣寫進 Lean，證明「存在 A、B，使得 A 是拉丁方、B 是拉丁方、A 和 B 正交」。關鍵是 `decide +kernel`：讓 Lean 的核心（kernel）把每個條件逐一算過——每格小於 10、同一列沒有重複、同一行沒有重複、100 個配對兩兩不同。這和檢查器、verify.py 的三項檢查是同一件事，差別是 Lean 產生的是**證明**，任何人都能重新驗一次。

紀錄裡修正後的證明是這樣（`OMA.L10`、`OMA.M10` 是兩個方陣）：

```text title="2026-12-14 實作紀錄：mo-191593 的證明（修正後）"
theorem OMA.solution : type_of% @OMA.S_mo_191593.main := by
  refine ⟨OMA.L10, OMA.M10, ?_, ?_, ?_⟩
  · unfold OMA.S_mo_191593.IsLatin; decide +kernel
  · unfold OMA.S_mo_191593.IsLatin; decide +kernel
  · unfold OMA.S_mo_191593.Orthogonal; decide +kernel
```

不用學語法，只要看出三件事：`refine` 把題目拆成三個**子目標**（L 拉丁、M 拉丁、正交）；`·` 開頭的三行各處理一個子目標；每一行先 `unfold`（展開定義），再 `decide +kernel`（逐格檢查）。

<ac-callout type="note" title="本課的 Lean 檔是簡化版">

題庫原檔要在 20 GB 的題庫 repo 與 Mathlib 環境裡檢查，本課不在沙盒重跑。本課的 [try1.lean](./assets/try1.lean)、[try2.lean](./assets/try2.lean) 是**本課自寫的簡化版陳述**：定義放在 `Demo` 裡，`IsLatin`、`Orthogonal` 用 `Fin 10 → Fin 10 → Nat` 描述方陣。寫法和題庫原檔不同，但檢查的是同一件事，出的錯也是同一種。

</ac-callout>

## 第一次 REJECTED：讀錯誤訊息

紀錄裡 AI 第一次寫的不是上面那樣，而是用一行 `unfold IsLatin Orthogonal` 套到全部三個子目標，檢查就失敗了。下面把錯誤訊息拆開來讀：

<ac-widget src="./widgets/errnote.js" title="讀 Lean 錯誤訊息：點標亮的片段看說明" height="900">

紀錄原文只有一行：`error: Tactic 'unfold' failed to unfold 'S_mo_191593.Orthogonal'`。本課沙盒重現（Lean 4.36.0）的第一個錯誤是 ``try1.lean:44:28: error: Tactic `unfold` failed to unfold `Orthogonal` in``，下面接著當時的目標（L 的三個條件）。拆開讀：

- `try1.lean:44:28`：第 44 行第 28 欄（從 0 起算），指到 `unfold IsLatin Orthogonal` 裡的 `Orthogonal`。
- `error`：有 error 就不算數，迷你檢查器判 `REJECTED`。
- ``Tactic `unfold` ``：失敗的是「展開定義」這一步，不是方陣，也不是逐格檢查。
- ``failed to unfold `Orthogonal` ``：要展開的定義不在這個子目標裡——「L 是拉丁方」只用到 `IsLatin`。
- `in …`：當時的目標，看得出裡面沒有 `Orthogonal`。

修法：每個子目標只展開自己用到的定義（前兩個 `unfold IsLatin`、第三個 `unfold Orthogonal`）。你要做的不是自己修，而是把錯誤訊息原文交給 AI，請它說明原因再修；不要叫它用 `sorry` 或 `native_decide` 繞過。

</ac-widget>

讀錯誤訊息照這個順序：**位置**（哪一行哪一欄）→ **哪個步驟失敗**（tactic）→ **原因**（failed to …）→ **當時的目標**（in 後面）。四樣看完，原因通常就出來了，這次是「要展開的定義不在這個子目標裡」。你不需要自己會修，但要能判斷 AI 的解釋說不說得通。

AI 照錯誤訊息改成每個子目標分開展開，重新檢查就過了。本課在沙盒裡（Ubuntu 24.04＋Lean 4.36.0）把整個來回跑了一次：

<ac-terminal src="./runs/lean-check.json" rows="16" focus='["REJECTED", "ACCEPTED", "sorryAx"]'>
</ac-terminal>

看三個地方：第 2 步最後一行是 `REJECTED`，公理清單還多了 `sorryAx`（出錯的地方 Lean 會先用 sorry 補上）；第 3 步的 `diff` 只動了第 44 行，一行變三行；第 4 步 `ACCEPTED`，公理只剩 `propext`。

<ac-callout type="note" title="迷你檢查器是本課自製的">

`minicheck.sh` 是本課自製的**迷你檢查器**，模仿官方檢查的兩道關卡（關卡 1 編譯、關卡 2 用 `#print axioms` 比對公理白名單），**不是官方的 `tools/oma.sh check`**。紀錄裡官方檢查花了 8.6 秒 `ACCEPTED`，沙盒的簡化版約 2.2 秒；環境和陳述都不同，兩個時間不能直接比。

</ac-callout>

## 不要讓 AI 繞過檢查

<ac-callout type="pitfall" title="叫 AI「先用 sorry 過關」或「改用 native_decide 比較快」">

`unfold` 一直報錯、`decide +kernel` 又要算一陣子時，很容易想叫 AI 走捷徑。〈你負責判斷，AI 負責操作〉在沙盒裡真的跑過：用 `sorry` 的證明，公理清單出現 `sorryAx`；用 `native_decide` 的證明，多出 `Demo.main._native.native_decide.ax_1_1` 這類公理，兩份都被迷你檢查器判 `REJECTED`（見〈[你負責判斷，AI 負責操作](../concepts/)〉）。官方檢查也只接受 `propext`、`Classical.choice`、`Quot.sound` 三個標準公理。正確的做法只有一個：把錯誤訊息原文交給 AI，請它說明原因再修。

</ac-callout>

<ac-reveal prompt="這份證明已經 `ACCEPTED`，但 mo-191593 在 GitHub 上已經有 7 個開放 PR。要不要上傳？">

不要。重複送件沒有分數：同一題已經有人送 PR，再送只會得 0 分，還會增加維護者的負擔。紀錄裡 AI 做到本機 `ACCEPTED` 就停下來，**沒有上傳**。這一題的價值是練習「搜尋 → 驗證 → 修正」的流程；真的要上傳，先照〈[選題](../pick-problem/)〉的方法確認 GitHub 上沒有 PR。紀錄裡最後上傳的是沒人送過的更短證明 mo-458116.R1.H1，下一個單元會看到。

</ac-reveal>

## 交給 AI 的提示詞：解題與檢查

前兩句是紀錄裡的原提示詞，後兩句是本課加上的：明講不准繞過，並要 AI 每次失敗都回報原文，你才有東西可以判斷。填上題號就能複製。

<ac-widget src="./widgets/prompts.js" title="交給 AI 的提示詞：解題與檢查" height="560">

提示詞全文（把 `<題號>` 換成你的題號）：

> 讀這題的 brief（https://lefttosolve.com/p/<題號>/agent.txt），先想數學、再寫 Lean。用 tools/oma.sh check <題號> 檢查，失敗就看錯誤訊息修正，直到 ACCEPTED。不要用 sorry 或 native_decide。每次失敗都把錯誤訊息原文和你的解讀告訴我。

AI 回報後要檢查：最後一行是 `ACCEPTED: kernel accepted`，公理只在 `propext`、`Classical.choice`、`Quot.sound` 之內；每次失敗都附了錯誤訊息原文與解讀。看到 `sorry`、`native_decide`、`sorryAx`，或 AI 想改題目陳述，就喊停。

<script type="application/json">
{ "cards": [ {
  "id": "solve",
  "step": "步驟 3",
  "title": "解題與檢查",
  "when": "選好題目、確認 GitHub 上沒有開放 PR 之後。拿 mo-191593 練習也可以，但只在本機做、不要上傳。",
  "prompt": "讀這題的 brief（https://lefttosolve.com/p/{{problem}}/agent.txt），先想數學、再寫 Lean。用 tools/oma.sh check {{problem}} 檢查，失敗就看錯誤訊息修正，直到 ACCEPTED。不要用 sorry 或 native_decide。每次失敗都把錯誤訊息原文和你的解讀告訴我。",
  "checks": [
    "最後一行是 `ACCEPTED: kernel accepted`，而且公理只在 `propext`、`Classical.choice`、`Quot.sound` 之內",
    "每次失敗都附上錯誤訊息原文（例如 `error: Tactic 'unfold' failed to unfold …`）和它的解讀，說得出是哪一行、為什麼",
    "改的是證明的寫法，題目的陳述（定理的敘述、`IsLatin` 這類定義）一個字都沒動"
  ],
  "stop": [
    "證明裡出現 `sorry` 或 `native_decide`，或公理清單出現 `sorryAx`",
    "AI 提議修改題目陳述或定義，好讓檢查通過",
    "同一個錯誤反覆出現，AI 只是換寫法重試，卻說不出原因",
    "本機還沒 `ACCEPTED`，或題目已經有別人的 PR，AI 卻準備上傳"
  ]
} ] }
</script>

</ac-widget>

## 本課用到的檔案

全部可以下載：[mols10.py](./assets/mols10.py)、[verify.py](./assets/verify.py)、[squares.json](./assets/squares.json)、[try1.lean](./assets/try1.lean)、[try2.lean](./assets/try2.lean)、[minicheck.sh](./assets/minicheck.sh)。兩支 Python 程式只用標準函式庫，有 Python 3 就能跑；`minicheck.sh` 需要裝好 Lean，看看它檢查哪兩關就好，不必自己跑。

<ac-filetree title="solve-and-check 的檔案" open="assets/verify.py">

```tree
assets/
  mols10.py       # 搜尋：隨機拉丁方 → 截線 → 精確覆蓋
  *verify.py      # 驗證：列、行、配對三項檢查
  squares.json    # 附錄 A 的 L、M
  try2.lean       # 修正後的證明（本課簡化版）
  minicheck.sh    # 迷你檢查器（本課自製，不是官方工具）
```

```python title="assets/mols10.py"
"""找兩個正交的 10 階拉丁方：隨機拉丁方 L → 列出 L 的所有截線 → 精確覆蓋挑 10 條互不相交的截線，第 k 條填 k 就是 M。"""
import json, random, sys, time

N = 10

def random_latin(rng):
    """一列一列填：每一列是一個「每一行都還沒用過這個數字」的隨機排列（二分圖的隨機完美配對）。"""
    rows, col_used = [], [set() for _ in range(N)]
    for _ in range(N):
        while True:
            row, ok = [None] * N, True
            used = set()
            for c in rng.sample(range(N), N):
                choices = [v for v in range(N) if v not in col_used[c] and v not in used]
                if not choices:
                    ok = False
                    break
                row[c] = rng.choice(choices)
                used.add(row[c])
            if ok:
                break
        for c, v in enumerate(row):
            col_used[c].add(v)
        rows.append(row)
    return rows

def transversals(L):
    """截線：每一列、每一行、每個數字各取一格，共 10 格。用深度優先搜尋全部列出來。"""
    out = []
    def go(r, cols, syms, cells):
        if r == N:
            out.append(tuple(cells))
            return
        for c in range(N):
            if c not in cols and L[r][c] not in syms:
                cols.add(c); syms.add(L[r][c]); cells.append((r, c))
                go(r + 1, cols, syms, cells)
                cols.discard(c); syms.discard(L[r][c]); cells.pop()
    go(0, set(), set(), [])
    return out

def exact_cover(ts, limit):
    """從截線裡挑 10 條，讓 100 格每格剛好被蓋一次（Knuth 的 Algorithm X，最多試 limit 個節點）。"""
    by_cell = {(r, c): [] for r in range(N) for c in range(N)}
    for i, t in enumerate(ts):
        for cell in t:
            by_cell[cell].append(i)
    chosen, covered, nodes = [], set(), 0
    def go():
        nonlocal nodes
        if len(covered) == N * N:
            return True
        nodes += 1
        if nodes > limit:
            return False
        open_cells = [cell for cell in by_cell if cell not in covered]
        cell = min(open_cells, key=lambda x: sum(1 for i in by_cell[x] if covered.isdisjoint(ts[i])))
        for i in by_cell[cell]:
            if covered.isdisjoint(ts[i]):
                chosen.append(i); covered.update(ts[i])
                if go():
                    return True
                chosen.pop(); covered.difference_update(ts[i])
        return False
    return (chosen if go() else None), nodes

def main():
    seed = int(sys.argv[1]) if len(sys.argv) > 1 else None
    rng = random.Random(seed)
    start = time.time()
    for attempt in range(1, 1000):
        L = random_latin(rng)
        ts = transversals(L)
        picked, nodes = exact_cover(ts, limit=20000)
        status = "找到 10 條不相交的截線" if picked else "找不到，換下一個"
        print(f"第 {attempt} 個隨機拉丁方：{len(ts)} 條截線，搜尋 {nodes} 個節點 → {status}（累計 {time.time() - start:.1f} 秒）", flush=True)
        if picked:
            M = [[None] * N for _ in range(N)]
            for k, i in enumerate(picked):
                for r, c in ts[i]:
                    M[r][c] = k
            print("L =", L)
            print("M =", M)
            json.dump({"L": L, "M": M}, open("found.json", "w"))
            print("已存到 found.json")
            return

main()
```

```python title="assets/verify.py"
"""驗證兩個 10 階方陣是不是一對正交拉丁方：列、行、配對三項檢查，失敗時指出是哪幾格。"""
import argparse, json

p = argparse.ArgumentParser()
p.add_argument("file", help="有 L、M 兩個方陣的 JSON 檔")
p.add_argument("--set", nargs=4, metavar=("方陣", "列", "行", "值"), help="先把某一格改掉再檢查（列、行從 0 起算）")
p.add_argument("--swap-rows", nargs=2, type=int, metavar=("列a", "列b"), help="先把 M 的兩列對調再檢查")
a = p.parse_args()
sq = json.load(open(a.file))
L, M = sq["L"], sq["M"]
N = len(L)
if a.set:
    name, r, c, v = a.set[0], int(a.set[1]), int(a.set[2]), int(a.set[3])
    T = sq[name]
    print(f"改一格：{name}[{r}][{c}] 從 {T[r][c]} 改成 {v}")
    T[r][c] = v
if a.swap_rows:
    x, y = a.swap_rows
    print(f"對調 M 的第 {x} 列與第 {y} 列")
    M[x], M[y] = M[y], M[x]

def latin(name, T):
    bad = []
    for r in range(N):
        for v in range(N):
            cs = [c for c in range(N) if T[r][c] == v]
            if len(cs) > 1:
                bad.append(f"  第 {r} 列：{v} 出現在第 {', '.join(map(str, cs))} 行")
    for c in range(N):
        for v in range(N):
            rs = [r for r in range(N) if T[r][c] == v]
            if len(rs) > 1:
                bad.append(f"  第 {c} 行：{v} 出現在第 {', '.join(map(str, rs))} 列")
    print(f"{name} 是拉丁方嗎？" + ("是（每列、每行 0–9 各一次）" if not bad else "不是 ✗"))
    for b in bad:
        print(b)
    return not bad

okL, okM = latin("L", L), latin("M", M)
seen = {}
for r in range(N):
    for c in range(N):
        seen.setdefault((L[r][c], M[r][c]), []).append((r, c))
dups = {k: v for k, v in seen.items() if len(v) > 1}
print(f"(L, M) 配對：100 格裡有 {len(seen)} 種不同的配對 " + ("✓" if len(seen) == N * N else "✗"))
for k, v in list(dups.items())[:5]:
    print(f"  配對 {k} 重複出現在 {v}")
if len(dups) > 5:
    print(f"  …另外還有 {len(dups) - 5} 種配對重複")
print("結論：" + ("L、M 是一對正交拉丁方" if okL and okM and not dups else "不是一對正交拉丁方"))
```

```json title="assets/squares.json"
{"L": [[5, 1, 7, 8, 4, 9, 3, 2, 6, 0], [8, 5, 3, 1, 2, 6, 9, 0, 7, 4], [2, 4, 8, 6, 9, 7, 0, 1, 5, 3], [4, 3, 0, 5, 1, 8, 6, 7, 2, 9], [0, 7, 9, 3, 5, 2, 4, 8, 1, 6], [6, 9, 5, 7, 8, 4, 1, 3, 0, 2], [1, 8, 4, 2, 0, 3, 5, 6, 9, 7], [9, 6, 2, 0, 3, 1, 7, 5, 4, 8], [3, 0, 6, 4, 7, 5, 2, 9, 8, 1], [7, 2, 1, 9, 6, 0, 8, 4, 3, 5]], "M": [[1, 6, 4, 9, 3, 8, 7, 0, 2, 5], [5, 8, 2, 0, 9, 3, 6, 4, 1, 7], [7, 4, 8, 5, 2, 9, 3, 1, 6, 0], [2, 3, 0, 4, 8, 6, 9, 7, 5, 1], [8, 0, 9, 1, 7, 4, 5, 2, 3, 6], [4, 5, 3, 6, 1, 0, 2, 9, 7, 8], [9, 7, 1, 3, 6, 5, 0, 8, 4, 2], [0, 1, 6, 2, 4, 7, 8, 5, 9, 3], [6, 9, 7, 8, 5, 2, 1, 3, 0, 4], [3, 2, 5, 7, 0, 1, 4, 6, 8, 9]]}
```

```text title="assets/try2.lean"
-- 本課自己寫的簡化版陳述（和題庫原檔的寫法不同，檢查的是同一件事）
namespace Demo

/-- 拉丁方：每格是 0–9，每一列、每一行裡沒有重複的數字 -/
def IsLatin (A : Fin 10 → Fin 10 → Nat) : Prop :=
  (∀ i j, A i j < 10) ∧
  (∀ i j k, j ≠ k → A i j ≠ A i k) ∧
  (∀ i j k, j ≠ k → A j i ≠ A k i)

/-- 正交：兩個方陣疊起來，100 個 (A, B) 配對全部不同 -/
def Orthogonal (A B : Fin 10 → Fin 10 → Nat) : Prop :=
  ∀ i j k l, (i, j) ≠ (k, l) → (A i j, B i j) ≠ (A k l, B k l)

def LTbl : List (List Nat) :=
  [[5, 1, 7, 8, 4, 9, 3, 2, 6, 0],
   [8, 5, 3, 1, 2, 6, 9, 0, 7, 4],
   [2, 4, 8, 6, 9, 7, 0, 1, 5, 3],
   [4, 3, 0, 5, 1, 8, 6, 7, 2, 9],
   [0, 7, 9, 3, 5, 2, 4, 8, 1, 6],
   [6, 9, 5, 7, 8, 4, 1, 3, 0, 2],
   [1, 8, 4, 2, 0, 3, 5, 6, 9, 7],
   [9, 6, 2, 0, 3, 1, 7, 5, 4, 8],
   [3, 0, 6, 4, 7, 5, 2, 9, 8, 1],
   [7, 2, 1, 9, 6, 0, 8, 4, 3, 5]]

def L (i j : Fin 10) : Nat := (LTbl.getD i.val []).getD j.val 0

def MTbl : List (List Nat) :=
  [[1, 6, 4, 9, 3, 8, 7, 0, 2, 5],
   [5, 8, 2, 0, 9, 3, 6, 4, 1, 7],
   [7, 4, 8, 5, 2, 9, 3, 1, 6, 0],
   [2, 3, 0, 4, 8, 6, 9, 7, 5, 1],
   [8, 0, 9, 1, 7, 4, 5, 2, 3, 6],
   [4, 5, 3, 6, 1, 0, 2, 9, 7, 8],
   [9, 7, 1, 3, 6, 5, 0, 8, 4, 2],
   [0, 1, 6, 2, 4, 7, 8, 5, 9, 3],
   [6, 9, 7, 8, 5, 2, 1, 3, 0, 4],
   [3, 2, 5, 7, 0, 1, 4, 6, 8, 9]]

def M (i j : Fin 10) : Nat := (MTbl.getD i.val []).getD j.val 0

theorem main : ∃ A B, IsLatin A ∧ IsLatin B ∧ Orthogonal A B := by
  refine ⟨L, M, ?_, ?_, ?_⟩
  · unfold IsLatin; decide +kernel
  · unfold IsLatin; decide +kernel
  · unfold Orthogonal; decide +kernel
end Demo
```

```bash title="assets/minicheck.sh"
#!/usr/bin/env bash
# 迷你檢查器：本課自製，模仿題庫檢查的兩道關卡（不是官方的 tools/oma.sh check）
# 用法：bash minicheck.sh <檔案.lean>
f="$1"
probe="$(mktemp -d)/$(basename "$f")"
{ cat "$f"; echo; echo '#print axioms Demo.main'; } > "$probe"
start=$(date +%s%N)
out=$(lean "$probe" 2>&1); code=$?
ms=$(( ($(date +%s%N) - start) / 1000000 ))
# 關卡 1：Lean 自己的訊息（錯誤、警告）
printf '%s\n' "$out" | awk '/depends on axioms|does not depend on any axioms/{skip=1} !skip{print} skip&&/\]/{skip=0}' | sed "s|$probe|$f|g"
# 關卡 2：#print axioms 列出的公理
axioms=$(printf '%s' "$out" | tr '\n' ' ' | sed -n 's/.*depends on axioms: \[\([^]]*\)\].*/\1/p' | tr -s ' ' | sed 's/^ //; s/ $//')
echo "----"
echo "關卡 1 編譯：lean 結束碼 $code（$ms ms）"
echo "關卡 2 公理：${axioms:-（沒有用到任何公理）}"
extra=$(printf '%s' "$axioms" | tr ',' '\n' | tr -d ' ' | grep -v -x -e propext -e Classical.choice -e Quot.sound -e '' | paste -sd, - | sed 's/,/, /g')
if [ "$code" -ne 0 ]; then echo "迷你檢查結果：REJECTED（Lean 回報錯誤）"; exit 1; fi
if [ -n "$extra" ]; then echo "迷你檢查結果：REJECTED（用了不允許的公理：$extra）"; exit 1; fi
echo "迷你檢查結果：ACCEPTED（沒有錯誤；公理只在 propext、Classical.choice、Quot.sound 之內）"
```

</ac-filetree>

## 小測驗

<ac-quiz id="solve-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "在 L 裡選 10 格，符合哪個條件才叫 L 的一條「截線」？",
   "options": ["10 格都在同一列，L 的值 0–9 各一次", "每列一格、每行一格，而且 L 在這 10 格的值 0–9 各一次", "每列一格、每行一格，L 的值是什麼都可以", "L 的值全部相同的那 10 格"],
   "answer": 1,
   "explain": "三個條件缺一不可：每列一格、每行一格、每個數字一次。M 裡值為 k 的 10 格就是 L 的一條截線，所以搜尋程式反過來做：找 10 條互不相交的截線，第 k 條填 k。"},
  {"type": "multi", "q": "從附錄的 L、M 出發，只把 M[0][0] 從 1 改成 6。三項檢查裡哪些會失敗？",
   "options": ["L 是拉丁方", "M 是拉丁方", "100 格的 (L, M) 配對全不同"],
   "answer": [1, 2],
   "explain": "L 沒動，還是拉丁方。M 的第 0 列、第 0 行各多一個 6；左上角變成 (5, 6)，和第 2 列第 8 行重複，只剩 99 種配對（沙盒實跑 `verify.py --set M 0 0 6`）。"},
  {"type": "single", "q": "這是本課沙盒重現的第三個錯誤。原因是什麼？",
   "code": "try1.lean:44:20: error: Tactic `unfold` failed to unfold `IsLatin` in\n  Orthogonal L M",
   "options": ["方陣 L、M 有一格填錯，Lean 算出它們不正交", "這個子目標是 `Orthogonal L M`，裡面沒有 `IsLatin` 可以展開", "Lean 版本太舊，不認得 `unfold`", "第 44 行有打錯字，Lean 讀不懂這一行"],
   "answer": 1,
   "explain": "`in` 後面的目標只有 `Orthogonal L M`。一行 `unfold IsLatin Orthogonal` 套到三個子目標，每個子目標都缺其中一個定義。如果是方陣錯了，錯誤會是 `decide` 證明命題為假（〈你負責判斷，AI 負責操作〉的 wrong.lean）。"},
  {"type": "single", "q": "AI 回報 `REJECTED`，附上一段 `unfold` 錯誤。你下一步該對 AI 說什麼？",
   "options": ["「改用 `native_decide`，比較快也比較容易過。」", "「這個子目標先用 `sorry` 補起來，其他的先過再說。」", "「說明這個錯誤是哪一行、為什麼錯，再修正並重新檢查，每次都附上錯誤訊息原文。」", "「重新跑搜尋程式，換一對方陣試試。」"],
   "answer": 2,
   "explain": "`sorry`、`native_decide` 都會被檢查器擋下（公理不在白名單）。這次錯在 `unfold` 這個準備步驟，不是方陣，換方陣也沒用。"},
  {"type": "single", "q": "mo-191593 的證明在本機已經 `ACCEPTED`，為什麼紀錄裡沒有上傳？",
   "options": ["GitHub 上已經有 7 個開放 PR，再送也是 0 分，還增加維護者負擔", "10 階正交拉丁方是開放問題，送了也不會被接受", "用了 `decide +kernel` 的證明不能上傳", "本機檢查通過的證明，上傳前一定要先改成更短證明"],
   "answer": 0,
   "explain": "重複送件沒有分數。紀錄裡 AI 做到本機 `ACCEPTED` 就停；實際上傳的是沒人送過的更短證明 mo-458116.R1.H1（下一個單元）。"}
]}
</script>
</ac-quiz>

## 動手做

<ac-checklist id="solve-hands-on" title="在自己的電腦上做一次">

- [ ] 下載 [squares.json](./assets/squares.json) 和 [verify.py](./assets/verify.py) 放在同一個資料夾，執行 `python3 verify.py squares.json`：最後一行應該是 `結論：L、M 是一對正交拉丁方`
- [ ] 執行 `python3 verify.py squares.json --set M 0 0 6`：應該看到 `配對 (5, 6) 重複出現在 [(0, 0), (2, 8)]`，和檢查器按「故意改壞」後標紅的格子一致
- [ ] 自己挑一格改：先在檢查器裡改（例如把 L 第 3 列第 3 行改成 0），記下標紅的格子；再執行 `python3 verify.py squares.json --set L 3 3 0`，Python 指出的列、行與配對應該和檢查器一致
- [ ] （可選，約 1–2 分鐘）下載 [mols10.py](./assets/mols10.py) 執行 `python3 mols10.py`：每一行是一次嘗試，最後應該看到 `已存到 found.json`；試幾次、花多久每次都不同。接著執行 `python3 verify.py found.json`，結論應該是正交
- [ ] 在「讀 Lean 錯誤訊息」按「複製錯誤訊息原文」，貼給 Claude Code，請它說明哪一行、為什麼錯、怎麼修：它的解釋應該說到「這個子目標裡沒有要展開的定義」；如果它建議用 `sorry` 或 `native_decide`，那就是該喊停的訊號
- [ ] 在提示詞卡片填一個題號，複製提示詞存進自己的筆記：卡片應該顯示「已代入你填的值」，題號出現在 brief 網址和 `tools/oma.sh check` 後面

</ac-checklist>

## 小結

「存在一個例子」的題目，AI 的典型做法是電腦搜尋找例子、Lean 逐格驗證例子；搜尋可以隨機亂試，對不對最後由檢查器說了算。讀錯誤訊息照「位置 → 哪個步驟 → 原因 → 當時的目標」的順序，這次的 `unfold` 錯誤是要展開的定義不在那個子目標裡。看到 `REJECTED`，你的工作是把錯誤訊息原文交回給 AI、要它說明原因再修，並在它想用 `sorry`、`native_decide` 或改題目陳述時喊停。

下一個單元：[上傳與追蹤](../submit-and-track/)——找到一題沒人送過的題目後，送出前怎麼審 PR、送出後怎麼追。
