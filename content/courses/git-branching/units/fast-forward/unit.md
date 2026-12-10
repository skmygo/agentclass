---
title: fast-forward 與三方合併
summary: 同樣一個 git merge，目標分支沒動過時只是把指標往前移；兩邊都動過時，Git 用三個版本算出一個有兩個 parent 的合併 commit。
duration: 24
objectives:
  - 判斷一次合併會是 fast-forward 還是三方合併
  - 說出三方合併的「三方」是哪三個版本，以及合併 commit 為什麼有兩個 parent
  - 用 `--no-ff`、`--ff-only` 控制合併方式，用 `git branch -d` 清掉合併完的分支
prereqs:
  - 完成[第 1 單元](../why-branches/)：知道分支是指標、HEAD 指向目前的分支
---

上一單元結束時，`main` 修了拿鐵價格，`oat-latte` 做好了燕麥拿鐵，兩條線分岔了。新品要上架，就得把 oat-latte **合併**（merge）回 main。

`git merge` 會依情況產生兩種完全不同的結果：有時只是把一個標籤往前挪，什麼新東西都沒有；有時會多出一個特別的 commit。先在模擬器裡把兩種都做一次，再看背後的規則。

## 動手：同一個指令，兩種結果

<ac-widget src="./widgets/gitsim.js" height="640" title="commit 圖模擬器：fast-forward 與三方合併">
<script type="application/json">
{
  "init": ["git commit -m 建立菜單", "git commit -m \"加入 README\"", "git branch oat-latte", "git switch oat-latte", "git commit -m 新增燕麥拿鐵", "git switch main", "git commit -m \"拿鐵調整為 85 元\""],
  "hashes": {
    "建立菜單": "7005e4da85ef73bd46fde3f744b664bccb864827",
    "加入 README": "c2c8280166496e6cbdd4fa42b6f78a7c830d95ae",
    "新增燕麥拿鐵": "e905e8fa013c4a194b28b9e9332fedb7fb2dfa29",
    "拿鐵調整為 85 元": "15589830165e65629682ccc5598bb520f7301c5e",
    "README 加上營業時間": "07839261ce1f831181cdf5a4ab7ec631507533bc",
    "Merge branch 'oat-latte'": "7521a818cc514b9a2c3de54930c6743ed5e085b2"
  },
  "guide": [
    { "cmd": "git switch -c fix-readme", "note": "從 main 開一個小分支 fix-readme，準備補一行營業時間。" },
    { "cmd": "git commit -m \"README 加上營業時間\"", "note": "fix-readme 往前一步。注意：從分岔到現在，**main 完全沒動**。" },
    { "cmd": "git switch main", "note": "回到 main，準備把 fix-readme 合併進來。" },
    { "cmd": "git merge fix-readme", "note": "main 是 fix-readme 的祖先，Git 只要把 main 的標籤往前移到 `0783926` 就好：**fast-forward**，沒有新 commit。" },
    { "cmd": "git branch -d fix-readme", "note": "合併完的分支可以刪：刪掉的只是標籤，commit 都還在 main 上。" },
    { "cmd": "git merge oat-latte", "note": "這次 main 和 oat-latte 分岔了，標籤沒辦法直接往前移。Git 做**三方合併**：虛線圈是共同祖先，新的合併 commit 有兩個 parent。" }
  ],
  "done": "兩種都看過了。自己試試：開一個分支 commit 兩次，回 main 用 `git merge --no-ff`，看看本來能快轉卻多出合併 commit；或讓兩邊都 commit，再用 `git merge --ff-only` 看它拒絕。",
  "chips": ["commit", "switch-c", "switch", "merge", "merge-no-ff", "merge-ff-only"],
  "intro": "目前的狀態就是第 1 單元的結尾：main 與 oat-latte 從 `c2c8280` 分岔。按「下一步」開始。"
}
</script>

模擬器載入失敗時的文字版：從 main 開 fix-readme、commit 一次後回 main 合併，因為 main 沒動過，結果是 fast-forward（main 的指標直接移到 fix-readme 的 commit）。接著合併已經分岔的 oat-latte，Git 以共同祖先 `c2c8280` 為基準做三方合併，產生有兩個 parent 的合併 commit `7521a81`。

</ac-widget>

## fast-forward：只是把指標往前移

fix-readme 是從 main 分出去的，而且分出去之後 main 一步都沒走。換句話說，main 指向的 commit 是 fix-readme 的**祖先**。這時「把 fix-readme 的修改併進 main」不需要計算任何東西：把 main 的標籤沿著線往前挪到 fix-readme 的位置就完成了。這叫 **fast-forward**（快轉）。

<ac-terminal src="./runs/ff.json" rows="14">
</ac-terminal>

第 4 步的輸出 `Updating 1558983..0783926`、`Fast-forward` 說的就是「main 從 `1558983` 直接移到 `0783926`」。對照第 3 步和第 5 步的 `--graph`：歷史還是一直線，main 的標籤從第二行跳到第一行。

## 三方合併：兩邊都動過

oat-latte 就不一樣了：從 `c2c8280` 分岔後，main 多了兩個 commit（改價格、補營業時間），oat-latte 多了一個（燕麥拿鐵）。main 的標籤沒辦法「往前移」到 oat-latte——那會把 main 上的兩個 commit 丟掉。

Git 的做法是拿**三個版本**來比：

- **共同祖先**（merge base）：兩條線分岔的地方，`git merge-base main oat-latte` 找得到它
- **我方**（ours）：目前分支 main 的最新版本
- **對方**（theirs）：要合併進來的 oat-latte 的最新版本

逐行比對兩邊各自「相對祖先改了什麼」，再把兩邊的修改疊在一起：

<ac-steps title="三方合併 menu.txt：逐行決定結果">

```text title="合併結果 menu.txt"
美式咖啡 60
拿鐵 85
卡布奇諾 85
燕麥拿鐵 95
```

<ac-step title="找共同祖先" vars="base=c2c8280（分岔點）; ours=main（0783926）; theirs=oat-latte（e905e8f）">

`git merge-base main oat-latte` 回答 `c2c8280`。之後每一行都拿這三個版本比。

</ac-step>

<ac-step title="第 1 行：三邊一樣" lines="1" vars="base=美式咖啡 60; ours=美式咖啡 60; theirs=美式咖啡 60">

沒有人改，照抄。

</ac-step>

<ac-step title="第 2 行：只有 main 改了" lines="2" vars="base=拿鐵 80; ours=拿鐵 85; theirs=拿鐵 80">

oat-latte 和祖先一樣，表示它沒碰這行；main 改了，就用 main 的「拿鐵 85」。

</ac-step>

<ac-step title="第 3 行：三邊一樣" lines="3" vars="base=卡布奇諾 85; ours=卡布奇諾 85; theirs=卡布奇諾 85">

照抄。

</ac-step>

<ac-step title="第 4 行：只有 oat-latte 新增" lines="4" vars="base=（沒有這行）; ours=（沒有這行）; theirs=燕麥拿鐵 95">

只有一邊新增，就加進來。

</ac-step>

<ac-step title="產生合併 commit" lines="1-4" vars="base=c2c8280; ours=0783926（第 1 個 parent）; theirs=e905e8f（第 2 個 parent）">

結果存成一個新的 commit，它記得**兩個 parent**：合併前的 main 與 oat-latte。

</ac-step>

</ac-steps>

規則只有三條：只有一邊改 → 用改的那邊；兩邊改得一模一樣 → 用那個；兩邊把同一處改成不同內容 → **衝突**，交給你決定（下一單元）。README 的修改只在 main，也是用同樣的規則自動帶進來。

實際跑一次：

<ac-terminal src="./runs/three-way.json" step="1-6" rows="16">
</ac-terminal>

注意第 6 步 `git cat-file -p HEAD` 印出的合併 commit 內部：有兩行 `parent`，第一個 `0783926…` 是合併前的 main，第二個 `e905e8f…` 是 oat-latte。普通 commit 只有一行 parent。

<ac-reveal prompt="合併完成後，在 main 上再執行一次 `git merge oat-latte`，會發生什麼事？">

什麼都不做。oat-latte 指向的 `e905e8f` 已經是 main 的祖先（合併 commit 的第二個 parent），它的修改早就在 main 裡了：

<ac-run src="./runs/three-way.json" step="7"></ac-run>

</ac-reveal>

<ac-callout type="key" title="怎麼判斷是哪一種">

**目前分支的 commit 是對方的祖先**（目前分支分出去後沒動過）→ fast-forward，只移指標。
**兩邊各自有新 commit**（分岔了）→ 三方合併，產生有兩個 parent 的合併 commit。

</ac-callout>

## 練習判斷：這次會 fast-forward 嗎？

「祖先」的意思很具體：從一個 commit 出發，**沿著 parent 一直往回走**，走得到的都是它的祖先。所以判斷只要一個動作：從要合併進來的分支往回走，看走不走得到 main 現在指的 commit。

下面每一題都是一張隨機長出來的 commit 圖，HEAD 在 main。先點出共同祖先，再回答兩個問題；按「檢查」後，圖上會畫出從對方分支往回走的箭頭。前兩題是基本型，之後會出現兩種容易看走眼的圖：對方早就被合併進 main 了，以及對方曾經把 main 合併進自己。

<ac-widget src="./widgets/ffjudge.js" height="760" title="這次會 fast-forward 嗎？">

（互動載入失敗時的文字版）判斷步驟：① `git merge-base main 對方` 找出共同祖先；② 從對方沿 parent 往回走，走得到 main 指的 commit，main 就是祖先 → fast-forward；③ 走不到、而且從 main 往回走也走不到對方 → 三方合併；④ 反過來從 main 往回走走得到對方 → 對方早已併進來，`Already up to date.`。特別的情況：對方曾經 `git merge main`，圖上看起來分岔，但 main 已經是它的祖先，一樣是 fast-forward。

</ac-widget>

Git 自己也是這樣判斷的。`git merge-base --is-ancestor A B` 不印任何東西，只用結束碼回答「A 是不是 B 的祖先」（0 是、1 不是）。在 promo 分支的兩種情境各問一次：

<ac-terminal src="./runs/judge.json" rows="10">
</ac-terminal>

注意第 1 步與第 3 步的差別：main 沒動過時，`merge-base` 印出的 `f20752c` 就是 main 自己；main 往前走了（`8b79fb1`），共同祖先就停在分岔點 `f20752c`，兩者不同，所以第 4 步走到 `||` 後面。第 5 步是反過來的情況：promo 已經是 main 的祖先，merge 只回一句 `Already up to date.`。

## 控制合併方式：`--no-ff` 與 `--ff-only`

預設的 `git merge` 能快轉就快轉。`--no-ff` 與 `--ff-only` 兩個選項可以改變這個行為。兩種情境乘上三種指令，一共六種組合，最容易混淆。先別看答案，在下面一格一格猜：選情境、選指令、選你認為會發生的事，再按「揭曉」看合併前後的圖和真機輸出。猜過的格子會填進下方的表。

<ac-widget src="./widgets/ffmatrix.js" height="900" title="預測矩陣：merge、--no-ff、--ff-only">

（互動載入失敗時的文字版）情境 A（main 沒動過）：`git merge` 與 `--ff-only` 都是 fast-forward，`--no-ff` 產生合併 commit。情境 B（main 也有新 commit）：`git merge` 與 `--no-ff` 都產生合併 commit，`--ff-only` 以 `fatal: Not possible to fast-forward, aborting.` 拒絕。六種組合都在 `runs/ff-matrix.json` 實跑過。

</ac-widget>

<ac-reveal prompt="六格都填完了嗎？對照一下整理好的表。" label="看整理好的表">

| 指令 | 可以 fast-forward 時 | 兩邊分岔時 |
|---|---|---|
| `git merge X` | 移動指標 | 三方合併 |
| `git merge --no-ff X` | **還是**產生合併 commit | 三方合併 |
| `git merge --ff-only X` | 移動指標 | **拒絕**，什麼都不做 |

記法：`--no-ff` 只改變「可以快轉」那一欄，`--ff-only` 只改變「分岔」那一欄；另一欄都和預設一樣。

</ac-reveal>

`--no-ff` 的用途：保留「這幾個 commit 是一起進來的一個功能」的痕跡。GitHub 上預設的「Create a merge commit」就是這種合併。`--ff-only` 的用途：確保歷史是一直線，有分岔就停下來讓你先處理（例如先 rebase，第 4 單元會講）。

回到 cafe repo，再看一次這兩個選項在真實專案裡的樣子：

<ac-terminal src="./runs/ff-options.json" step="1-5" rows="16">
</ac-terminal>

第 3 步的圖：promo 本來可以快轉，`--no-ff` 還是做出一個 `Merge branch 'promo'`，旁邊鼓起一個小泡泡。第 5 步：seasonal 和 main 分岔了，`--ff-only` 印出提示後以 `fatal: Not possible to fast-forward, aborting.` 拒絕（結束碼 128），main 完全沒變。

## 清理分支：`git branch -d`

合併完的分支只是一個多餘的標籤，可以用 `git branch -d` 刪掉（上面 ff 實跑的第 6 步：`Deleted branch fix-readme (was 0783926).`）。`-d` 會先確認分支已經合併；還沒合併的會被擋下來：

<ac-run src="./runs/ff-options.json" step="6"></ac-run>

<ac-callout type="pitfall" title="-D 是強制刪除">

提示裡的 `git branch -D` 不檢查有沒有合併就刪。刪錯了也不是沒救（第 6 單元的 reflog），但習慣上先用 `-d`，被擋下來時想清楚再用 `-D`。

</ac-callout>

## 小測驗

<ac-quiz id="fast-forward-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "main 在 `A`，從 main 開出 feature 後 feature commit 了 `B`、`C`，main 都沒動。在 main 上 `git merge feature` 的結果是？", "options": ["產生一個合併 commit，parent 是 A 與 C", "main 直接移到 C（fast-forward），沒有新 commit", "Git 拒絕合併"], "answer": 1, "explain": "A 是 C 的祖先，只要把 main 往前移。"},
  {"type": "single", "q": "三方合併的「三方」是哪三個版本？", "options": ["main、feature、遠端的 main", "共同祖先、目前分支、要合併的分支", "第一個 commit、共同祖先、最新的 commit"], "answer": 1, "explain": "以共同祖先（merge base）為基準，看兩邊各自改了什麼。"},
  {"type": "fill", "q": "合併 commit 用 `git cat-file -p` 看，會有 ___ 行 parent。", "answer": ["2", "兩", "二"], "explain": "實跑第 6 步：第一個 parent 是合併前的 main，第二個是被合併的分支。"},
  {"type": "match", "q": "配對選項與「兩邊分岔時」的行為：", "pairs": [["`git merge`", "三方合併"], ["`git merge --ff-only`", "拒絕合併"], ["`git branch -d`（對未合併的分支）", "拒絕刪除"]], "explain": "`--ff-only` 印出 `Not possible to fast-forward`；`-d` 印出 `is not fully merged`。"},
  {"type": "single", "q": "base 是「拿鐵 80」，main 改成「拿鐵 85」，feature 沒動這行。合併後這行是？", "options": ["拿鐵 80", "拿鐵 85", "衝突"], "answer": 1, "explain": "只有一邊改，就用改的那邊。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="fast-forward-practice" title="在自己的電腦做一次">

- [ ] 接續第 1 單元的 cafe repo：`git switch -c fix-readme`，改 README 並 commit。
- [ ] `git switch main && git merge fix-readme`，輸出應該有 `Fast-forward`。
- [ ] `git merge-base main oat-latte`，記下印出的雜湊值，它應該是兩條線分岔的那個 commit。
- [ ] `git merge --no-edit oat-latte`，輸出應該是 `Merge made by the 'ort' strategy.`。
- [ ] `git cat-file -p HEAD`，確認有兩行 `parent`。
- [ ] 開一個新分支 commit 一次、main 也 commit 一次，再 `git merge --ff-only 新分支`，應該看到 `fatal: Not possible to fast-forward, aborting.`。

</ac-checklist>

## 小結

- 目前分支沒動過（是對方的祖先）→ fast-forward，只移指標；兩邊都動過 → 三方合併，產生兩個 parent 的合併 commit。判斷方法：從對方沿 parent 往回走，看走不走得到 main（`git merge-base --is-ancestor`）。
- `--no-ff` 讓能快轉的情況也做合併 commit；`--ff-only` 讓分岔的情況直接拒絕。
- 三方合併以共同祖先為基準：只有一邊改就用那邊，兩邊改成不同內容才需要人決定。
- 「兩邊改成不同內容」就是衝突。下一單元：[解衝突](../conflicts/)。
