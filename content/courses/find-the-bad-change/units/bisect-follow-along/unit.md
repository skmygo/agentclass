---
title: 跟著做一遍：找出來，只退回那一次
summary: 照一份真的跑過的操作紀錄，讓 git 自己從中間試，三版就找到改壞的那一次；看那一次改了什麼，再只把那一次退回去。
duration: 15
objectives:
  - 說出八個步驟各在做什麼，並確認自己看到的和操作紀錄一致
  - 判斷 git 找到的那一次可不可信：那一次改的幾行，要能解釋 841 和 842 的差別
  - 分辨「只退回那一次」和「整個回到舊版」，確認退回後測試全過、後來加的會員價還在
prereqs:
  - 讀過上一個單元〈九個版本，從中間試〉
---

上一個單元你自己挑版本試過了。這一次換 Git 來挑：在自己的電腦上建出同一個練習專案，讓 Git 從中間一版一版試，找出改壞的那一次，再只把那一次退回去。

下面每一步的指令和輸出，都逐字取自課程擁有者在自己電腦上實際跑過一遍的操作紀錄。出處：課程擁有者提供的實際操作紀錄（沒有公開網址）。我們沒有另外重跑，輸出一個字都沒改。紀錄裡的 `/home/you/practice` 是擁有者把自己的資料夾名稱換掉的寫法，你看到的會是你自己的資料夾。

## 準備：一個空資料夾、一個檔案

這次要在**終端機**裡打指令：終端機是打指令給電腦的文字視窗。會用到兩樣東西：上一個單元講的 Git，以及 **Python**，一種程式語言，`python3` 就是叫電腦執行 Python 程式的指令。只用它們內建的功能，不用另外安裝套件、不用連網。

1. 開一個空的資料夾，例如叫 practice。
2. 下載 [make_repo.py](./assets/make_repo.py)，放進這個資料夾。它就是建練習專案的那支小程式：依序寫進九次提交，其中第 6 次是故意放進去的錯。提交的時間和作者都寫死了，所以每個人建出來的提交代號都一樣。它也會替 shop 這個專案設好一組名字（demo）和 email（demo@example.com）：Git 每新增一筆提交都要記下是誰做的，剛裝好、還沒設定過的電腦沒有這組資料，第 8 步就會停住。這組設定只在 shop 裡有效，不會動到你電腦上其他地方。
3. 打開終端機：
   - Mac：按 <kbd>Command</kbd>＋<kbd>空白鍵</kbd>，輸入「終端機」（或 Terminal），按 <kbd>Enter</kbd>。
   - Windows：先安裝 Git for Windows，它會附一個叫 Git Bash 的終端機。裝好後按 <kbd>開始</kbd>鍵，輸入 Git Bash，按 <kbd>Enter</kbd>。請用 Git Bash，**不要用 PowerShell**：後面的指令是照操作紀錄原樣給的，用到幾個 PowerShell 沒有的寫法，在 PowerShell 裡會失敗。
4. 在終端機裡進到這個資料夾。

在 Windows 上，如果終端機說找不到 `python3`，這台電腦的 Python 可能叫 `python`，把指令開頭的 `python3` 換成 `python` 再試；還是不行就照下面「卡住時」問 AI。

找不到終端機、不知道怎麼確認電腦上有沒有 Git 和 Python 3、或怎麼進到資料夾，就問 AI：「我用的是 Mac（或 Windows），想打開終端機（Windows 要用 Git Bash）、進到下載資料夾底下的 practice 資料夾，並確認電腦上有 git 和 python3，要怎麼做？」

<ac-callout type="tip" title="卡住時">

每一步都寫了「應該看到什麼」。你看到的不一樣，例如跳出一段英文錯誤訊息、或說找不到 `python3`、`git`，不用自己猜。把你打的指令和終端機上的整段訊息原樣貼給 AI，加一句：「我用的是 Windows（或 Mac），正在照一份操作紀錄用 git bisect 找出改壞的提交，這一步的結果和紀錄不一樣，哪裡不對？要怎麼改？」照它說的做完，再跑一次同一個指令，拿結果和紀錄對。

</ac-callout>

## 第 1 步：建出練習專案

<ac-code wrap>

```bash
python3 make_repo.py
```

</ac-code>

<ac-code wrap>

```text title="操作紀錄的輸出（第 1 步）"
建好了：shop 資料夾，9 次提交
```

</ac-code>

這一步建出一個 shop 資料夾：一個算訂單金額的小程式，已經有九次提交。你應該看到和上面一樣的一行字。如果它說 shop 資料夾已經存在，表示你之前跑過，把舊的 shop 改名或刪掉再跑一次。

接下來的指令都要在 shop 資料夾裡打。先用這一行進去：

```bash
cd shop
```

打完沒有任何輸出是正常的。紀錄裡沒有寫出這一行，不過第 2 步的錯誤訊息裡有 `…/shop/test_price.py`，看得出擁有者是在 shop 裡跑的。忘了這一行，後面的指令會找不到測試和提交紀錄。

## 第 2 步：跑測試，看到壞了

<ac-code wrap>

```bash
python3 -m unittest -q 2>&1 | tail -12
```

</ac-code>

<ac-code wrap>

```text title="操作紀錄的輸出（第 2 步）"
======================================================================
FAIL: test_discount_rounds_to_nearest (test_price.TotalTest.test_discount_rounds_to_nearest)
----------------------------------------------------------------------
Traceback (most recent call last):
  File "/home/you/practice/shop/test_price.py", line 11, in test_discount_rounds_to_nearest
    self.assertEqual(price.discount(990, "SAVE15"), 842)
AssertionError: 841 != 842

----------------------------------------------------------------------
Ran 4 tests in 0.000s

FAILED (failures=1)
```

</ac-code>

這一步跑專案的所有測試，只留最後 12 行。要看的是三處：

- `FAIL:` 後面是沒過的那一條，名字裡有 discount（折扣）。
- `AssertionError: 841 != 842`：程式算出 841，測試要的是 842。
- 最後兩行：一共跑了 4 條測試，有 1 條沒過。

你的輸出應該一樣。這就是上一個單元開頭的那個錯：990 元用 SAVE15，應該是 842 元，現在是 841 元。

## 第 3 步：看提交紀錄

<ac-code wrap>

```bash
git log --oneline
```

</ac-code>

<ac-code wrap>

```text title="操作紀錄的輸出（第 3 步）"
cf06aff 補會員價的測試
eadee11 README 補上會員價的說明
5a0c201 加會員價
14528dc 簡化折扣的算式
03b3d90 加運費：滿 1000 免運
3f67fc5 整理：把單項金額搬進 line_total
5c6bda5 補 README
fb9494a 加上折扣碼 SAVE15（四捨五入到元）
b133086 第一版：算訂單總金額
```

</ac-code>

每一行是一筆提交：前面是提交代號，後面是說明。注意順序是**新的在上面**，和上一個單元那張表相反：最上面的 `cf06aff` 是第 9 次、最新的一版；最下面的 `b133086` 是第 1 次。九行的代號和說明，要和你的一字不差。

第 1 次那一版，測試是過的；最新這一版是壞的。改壞的那一次，就在這兩者之間。

## 第 4 步：告訴 git 哪一版好、哪一版壞

先想一下：範圍是第 1 次（好）到第 9 次（壞），還沒試的是第 2 到第 8 次。

<ac-reveal prompt="照上一個單元「從中間試」的做法，git 第一個會挑哪一版來試？">

第 5 次，`03b3d90`「加運費：滿 1000 免運」。它正好在第 2 到第 8 次的正中間。下面輸出的最後一行，就是 git 挑好、已經把程式叫回去的那一版。

</ac-reveal>

<ac-code wrap>

```bash
git bisect start && git bisect bad HEAD && git bisect good b133086
```

</ac-code>

<ac-code wrap>

```text title="操作紀錄的輸出（第 4 步）"
status: waiting for both good and bad commits
status: waiting for good commit(s), bad commit known
Bisecting: 3 revisions left to test after this (roughly 2 steps)
[03b3d906e0e9942f92a328b072fe8393c9c1edd6] 加運費：滿 1000 免運
```

</ac-code>

這一行其實是三個指令接在一起：開始找（start）、說目前這一版是壞的（bad，`HEAD` 指的就是目前這一版）、說 `b133086` 是好的（good）。有了起點和終點，git 才知道要在哪個範圍裡挑。

最後兩行是 git 的回報：還剩 3 版要試、大約再 2 步，現在已經換到 `03b3d90`。和你在上一個單元挑的第一版一樣。

## 第 5 步：讓 git 自己一版一版試

上一個單元，每一版是你自己跑測試、自己標好或壞。這一步把這件事交給 git：給它一個指令，它每換一版就跑一次，過了就標好、沒過就標壞，自己往下挑，這叫**自動試**（`git bisect run`）。這裡交給它的指令，就是第 2 步跑測試的那一個。

<ac-code wrap>

```bash
git bisect run python3 -m unittest -q 2>&1 | grep -v '^Ran \|^$\|^-\{10,\}\|^OK$'
```

</ac-code>

<ac-code wrap>

```text title="操作紀錄的輸出（第 5 步）"
running 'python3' '-m' 'unittest' '-q'
Bisecting: 1 revision left to test after this (roughly 1 step)
[5a0c201e726cc21a47d65b4560826e8af16c3138] 加會員價
running 'python3' '-m' 'unittest' '-q'
======================================================================
FAIL: test_discount_rounds_to_nearest (test_price.TotalTest.test_discount_rounds_to_nearest)
Traceback (most recent call last):
  File "/home/you/practice/shop/test_price.py", line 11, in test_discount_rounds_to_nearest
    self.assertEqual(price.discount(990, "SAVE15"), 842)
AssertionError: 841 != 842
FAILED (failures=1)
Bisecting: 0 revisions left to test after this (roughly 0 steps)
[14528dcb3327626300fc035c88b6077469220c33] 簡化折扣的算式
running 'python3' '-m' 'unittest' '-q'
======================================================================
FAIL: test_discount_rounds_to_nearest (test_price.TotalTest.test_discount_rounds_to_nearest)
Traceback (most recent call last):
  File "/home/you/practice/shop/test_price.py", line 11, in test_discount_rounds_to_nearest
    self.assertEqual(price.discount(990, "SAVE15"), 842)
AssertionError: 841 != 842
FAILED (failures=1)
14528dcb3327626300fc035c88b6077469220c33 is the first bad commit
commit 14528dcb3327626300fc035c88b6077469220c33
Author: demo <demo@example.com>
Date:   Fri Mar 6 10:00:00 2026 +0800
    簡化折扣的算式
 price.py | 2 +-
 1 file changed, 1 insertion(+), 1 deletion(-)
bisect found first bad commit
```

</ac-code>

指令後半段（從 `|` 開始）只是把一些空行和分隔線藏起來，讓輸出短一點，不用看懂它，照打就好。照順序讀：

1. 第一個 running 是在試 `03b3d90`。底下沒有 FAIL，表示測試過了，git 標成好。
2. 接著換到 `5a0c201`「加會員價」，跑出 `841 != 842`，標成壞。
3. 再換到 `14528dc`「簡化折扣的算式」，一樣沒過，標成壞。
4. 最後 git 宣布 `14528dc` 是第一個壞掉的提交（first bad commit），這一次改了 price.py 這個檔案裡的 1 行。

九次提交，git 只試了 3 版，試的版本和順序，都和上一個單元從中間試的一樣。

## 第 6 步：看那一次改了什麼

找到了還不夠，要看那一次到底改了什麼，確認說得通。

<ac-code wrap>

```bash
git show 14528dc --format='%h %s' -- price.py
```

</ac-code>

<ac-code wrap>

```text title="操作紀錄的輸出（第 6 步）"
14528dc 簡化折扣的算式

diff --git a/price.py b/price.py
index e66b7e8..f092ae5 100644
--- a/price.py
+++ b/price.py
@@ -8,7 +8,7 @@ def total(items):
 
 def discount(amount, code):
     if code == "SAVE15":
-        return (amount * 85 + 50) // 100
+        return amount * 85 // 100
     return amount
```

</ac-code>

這叫那一次提交的**差異**：哪幾行被刪、哪幾行被加。`-` 開頭的是原本的，`+` 開頭的是改成的。只有一行變了：

- 原本：乘 85、加 50、再除以 100，這是四捨五入到元。
- 改成：乘 85、再除以 100，這是小數直接捨去。

990 元打 85 折是 841.5 元。四捨五入是 842，直接捨去是 841，正好就是第 2 步看到的 `841 != 842`。找到的這一次，說得通這個錯。

## 第 7 步：結束，回到最新的版本

<ac-code wrap>

```bash
git bisect reset
```

</ac-code>

<ac-code wrap>

```text title="操作紀錄的輸出（第 7 步）"
Previous HEAD position was 14528dc 簡化折扣的算式
Switched to branch 'main'
```

</ac-code>

找的過程中，git 把程式叫回了好幾個舊版本，最後停在 `14528dc`。這一步結束尋找，回到 main：這個專案主要那條線的名字，最新的一版在這裡。要修，一定是在最新的一版上修，所以要先回來。

## 第 8 步：只把那一次退回去

先想一下：第 6 次之後，還有第 7、8、9 次，加了會員價和它的測試。

<ac-reveal prompt="只把第 6 次的改動退回去之後，後來加的會員價還會在嗎？">

在。退回只把第 6 次那一行反著改回去，第 7、8、9 次的改動都留著。下面輸出的最後一行，4 條測試全過，其中一條就是第 9 次補上的會員價測試，它還在、也過了。

</ac-reveal>

<ac-code wrap>

```bash
git revert --no-edit 14528dc && python3 -m unittest -q 2>&1 | tail -3
```

</ac-code>

<ac-code wrap>

```text title="操作紀錄的輸出（第 8 步）"
Auto-merging price.py
[main f81ff9b] Revert "簡化折扣的算式"
 Date: Tue Mar 10 10:00:00 2026 +0800
 1 file changed, 1 insertion(+), 1 deletion(-)
Ran 4 tests in 0.000s

OK
```

</ac-code>

這叫**退回**（revert）：新增一筆提交，把指定那一次的改動反著做一次，之後的改動都保留。你會看到多了一筆說明是 `Revert "簡化折扣的算式"` 的提交；這一筆的代號和日期，你的可能不一樣（它是你做這一步時新增的），也可能沒有 Date 那一行；要對的是後面兩行：跑了 4 條測試、全部 OK。

如果這一步跳出 `Author identity unknown`、`Please tell me who you are`，意思是 Git 不知道這筆新提交要記在誰名下，通常是用了舊版的 make_repo.py。把 shop 刪掉，重新下載上面準備步驟的 make_repo.py，從第 1 步再做一次；九次提交的代號不會變。

為什麼不乾脆整個回到第 5 次那一版？因為那樣第 7 到第 9 次的會員價也會一起不見。退回只拿掉壞掉的那一件事。

## 收貨時看三個證據

以後這件事多半交給 AI 做。它說「找到了、修好了」時，看這三樣，不要只聽結論：

| 證據 | 這次在哪裡看到 |
|---|---|
| 找到的那一次，改的幾行說得通那個錯 | 第 6 步：四捨五入改成捨去，正好是 842 變 841 |
| 退回之後，測試全過 | 第 8 步：4 條測試、OK |
| 其他改動還在 | 第 8 步：會員價的測試也在、也過了；是新增一筆退回，不是整個回到舊版 |

換你判斷一次：

<ac-widget src="./widgets/evidence.js" title="哪一份回報可以收？" height="560">

（沒有 JavaScript 時的替代說明）三份示範回報，都是我們寫的，不是真的 AI 輸出。回報 A 只說「找到了，是第 6 次，已經修好了」，三個證據都沒有，先別收。回報 B 說明了那一次把四捨五入改成捨去、所以 842 變 841，也說已經只退回這一次，但沒有跑測試：有第一個證據，缺「退回之後測試全過」和「其他改動還在」，先別收，請它補跑測試、原樣貼上結果。回報 C 多了「退回後 4 條測試全部 OK，包括會員價的測試」，三個證據都有，可以收。

</ac-widget>

如果找到的那一次只改了 README，跟折扣一點關係都沒有，就要喊停：通常是判斷好壞的標準不對，例如某一版跑的不是同一條測試。

## 請 AI 照這個流程做，要它交回什麼

可以把這段貼給會在你電腦上動手的 AI（例如 Claude Code），方括號裡換成你的情況：

<ac-code wrap>

```text title="請 AI 找出改壞的那一次，只退回那一次"
這個專案以前是好的，現在壞了：〔990 元用折扣碼 SAVE15，應該是 842 元，現在算出 841 元〕。
〔b133086〕那一版是好的，現在這一版是壞的。
1. 請用 git bisect 自動試，判斷好壞的標準是跑專案的測試：全部過算好，有沒過的算壞。
2. 找到之後先結束 bisect、回到最新的版本，不要改任何東西。把找到的提交代號、說明，和那一次改了哪幾行原樣貼給我，並說明這幾行為什麼會造成上面那個錯。
3. 我說可以之後，只退回那一次（用 git revert，不要整個回到舊版），再跑一次全部的測試，把結果原樣貼給我。
```

</ac-code>

第 1 點給了範圍和判斷標準；第 2 點讓你在動手修之前，先拿到第一個證據；第 3 點說清楚「只退回那一次」，並要回另外兩個證據。

## 小測驗

<ac-quiz id="follow-along-quiz">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "第 4 步為什麼要先告訴 git 哪一版是好的、哪一版是壞的？",
      "options": [
        "這樣 git 才知道範圍的起點和終點，才能從中間開始挑",
        "這樣 git 會自動修好程式",
        "這樣測試才會跑得比較快",
        "不告訴也可以，git 自己知道"
      ],
      "answer": 0,
      "hint": "回頭看第 4 步輸出下面那一段：有了什麼，git 才知道要在哪裡挑？",
      "explain": "從中間試，要先有「最後一個好的」和「第一個壞的」。說了第 1 次好、目前這一版壞，git 才在第 2 到第 8 次裡挑正中間的第 5 次。"
    },
    {
      "type": "single",
      "q": "第 5 步讓 git 自己一版一版試。它每換一版，是怎麼決定標好或標壞的？",
      "options": [
        "看那一筆提交的說明",
        "跑你交給它的那個測試指令：過了標好、沒過標壞",
        "比較那一版改了幾行",
        "隨機決定"
      ],
      "answer": 1,
      "hint": "看第 5 步一開始那一段：交給 git 的是什麼？",
      "explain": "自動試就是把上一個單元「你自己跑測試、自己標」那件事交給 git：每換一版就跑一次同一個測試指令，依結果標好或壞。"
    },
    {
      "type": "single",
      "q": "git 找到的那一次，把「乘 85、加 50、再除以 100」改成「乘 85、再除以 100」。為什麼說這一次說得通第 2 步看到的錯？",
      "options": [
        "因為它改的是 README",
        "因為 990 元打 85 折是 841.5 元：原本四捨五入是 842，改成捨去變 841，正好是測試抓到的差別",
        "因為它是最新的一次提交",
        "因為它改了很多行"
      ],
      "answer": 1,
      "hint": "看第 6 步最後一段的算式。",
      "explain": "證據要能對上那個錯：測試說應該 842、算出 841；這一次正好把四捨五入改成捨去，841.5 從 842 變成 841。"
    },
    {
      "type": "single",
      "q": "AI 說：「找到了，也修好了。」下面哪一個，最能確認第 7、8、9 次加的會員價沒有被一起拿掉？",
      "options": [
        "AI 說它只改了一行",
        "退回之後跑全部的測試，4 條都過，包括第 9 次補上的會員價測試",
        "程式還打得開",
        "git 說找到了第一個壞掉的提交"
      ],
      "answer": 1,
      "hint": "回頭看「收貨時看三個證據」那張表的第三列。",
      "explain": "會員價的測試是第 9 次才補上的。退回之後它還在、也過了，表示會員價的程式還在。只聽 AI 的結論，看不出這一點。"
    },
    {
      "type": "single",
      "q": "要修好這個錯，「只退回第 6 次」和「整個回到第 5 次那一版」差在哪裡？",
      "options": [
        "沒有差別，結果一樣",
        "整個回到第 5 次，第 7 到第 9 次的會員價也會一起不見；只退回第 6 次，其他改動都留著",
        "只退回第 6 次會讓測試變多",
        "整個回到第 5 次比較安全，因為第 5 次是好的"
      ],
      "answer": 1,
      "hint": "看第 8 步最後一段。",
      "explain": "退回是新增一筆提交，把指定那一次反著做一次，之後的改動都保留。整個回到舊版，會把之後每一次改動一起丟掉。"
    }
  ]
}
</script>
</ac-quiz>

## 小結

這次 git 照「從中間試」的做法，九次提交只試了 3 版，就找到第 6 次「簡化折扣的算式」。收貨前看了三個證據：那一次改的一行正好把 842 變成 841、只退回那一次之後 4 條測試全過、後來加的會員價還在。以後交給 AI 做，就請它照這個流程走，並把這三樣原樣交回來。回到[上一個單元](../halve-the-suspects/)再玩一次，或回[課程首頁](../)。
