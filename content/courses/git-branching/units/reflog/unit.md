---
title: reflog：把「不見」的 commit 找回來
summary: Git 幾乎不會真的弄丟 commit：reflog 記著 HEAD 與每個分支走過的每一步，reset 過頭、誤刪分支、rebase 後悔都能救回來。
duration: 25
objectives:
  - 讀懂 `git reflog` 的每一行：雜湊值、`HEAD@{n}`、動作與訊息
  - 用 `HEAD@{n}`、`分支@{n}`、`ORIG_HEAD` 救回 reset、誤刪的分支與 rebase
  - 說出 reflog 的極限：只在本機、會過期（30／90 天）、`git gc` 之後真的會刪，不記錄沒 commit 的修改
prereqs:
  - 完成[第 4 單元](../rebase/)與[第 5 單元](../reset-revert/)：知道 rebase、reset 會讓 commit 失去分支指向
---

本來想退一個 commit，手一滑打成 `git reset --hard HEAD~2`。`git log` 裡只剩一個 commit，另外兩個「不見了」。

前兩個單元一直說：rebase、reset 掉的 commit 其實還在，只是沒有分支指向。問題是，沒有分支指向，你要怎麼知道它的雜湊值？答案是 **reflog**（reference log）：Git 在本機默默記下 HEAD 和每個分支「每一次移動到哪裡」，像行車紀錄器。只要知道 commit 曾經在哪，就能把它接回來。

## 動手：搞砸，再只靠 reflog 救回來

右邊（窄螢幕在下方）是模擬的 `git reflog`，每做一個動作就多一筆。導覽重現下面兩段真機實跑：先 reset 過頭再救回，再誤刪分支再救回。

<ac-widget src="./widgets/gitsim.js" height="760" title="commit 圖模擬器：reflog 救援">
<script type="application/json">
{
  "init": ["git commit -m 記錄豆子產地", "git commit -m 記錄烘焙度", "git commit -m 記錄風味"],
  "hashes": {
    "記錄豆子產地": "f917d4f0c964ea9f7da5d1a8750a9767904de507",
    "記錄烘焙度": "169c41f7c7e9d3be65c650ed474f3f83d074399f",
    "記錄風味": "2eef68ea094cea4312368d75a4957ceb0447b9f6",
    "試水溫 92 度": "ce3b6eef4e5034000b90ca0a175c74d0555b910e",
    "試粉水比 1:15": "6b0b62453a0330b23b1ff9220352eff246bba83b"
  },
  "guide": [
    { "cmd": "git reset --hard HEAD~2", "note": "手滑：main 退了兩格。`169c41f`、`2eef68e` 變成淡色（沒有分支指向），但 reflog 多了一筆 `reset: moving to HEAD~2`。" },
    { "cmd": "git reset --hard HEAD@{1}", "note": "reflog 裡 `HEAD@{1}` 是「上一步之前 HEAD 在哪」，也就是 reset 前的 `2eef68e`。回到那裡，兩個 commit 都回來了。（也可以直接按 reflog 那一筆的「回到這裡」。）" },
    { "cmd": "git switch -c experiment", "note": "第二個情境：開一個實驗分支。" },
    { "cmd": "git commit -m \"試水溫 92 度\"", "note": "在 experiment 上 commit。" },
    { "cmd": "git commit -m \"試粉水比 1:15\"", "note": "再 commit 一次。" },
    { "cmd": "git switch main", "note": "回到 main。experiment 還沒合併。" },
    { "cmd": "git branch -D experiment", "note": "以為沒用了，強制刪掉。兩個實驗 commit 變成淡色。" },
    { "cmd": "git branch experiment HEAD@{1}", "note": "reflog 的 `HEAD@{1}` 是切回 main 之前最後所在的 commit `6b0b624`。在那裡重建分支，實驗紀錄全部回來。" }
  ],
  "done": "換你搞破壞：用快捷按鈕做 rebase、`reset --hard HEAD~2`、`branch -D`，然後只靠 reflog 的「回到這裡」或自己輸入 `git branch 名稱 HEAD@{n}` 救回來。",
  "chips": ["commit", "switch-c", "switch", "merge", "rebase", "reset-hard", "reset-hard-2", "delete"],
  "panels": ["reflog"],
  "intro": "一個有三個 commit 的 repo，main 在最新的「記錄風味」。按「下一步」開始。"
}
</script>

模擬器載入失敗時的文字版：`git reset --hard HEAD~2` 之後 reflog 最上面是 `reset: moving to HEAD~2`，`HEAD@{1}` 是 reset 前的 `2eef68e`，`git reset --hard HEAD@{1}` 就回來了。誤刪 experiment 後，reflog 的 `HEAD@{1}` 是 `6b0b624`（試粉水比 1:15），`git branch experiment HEAD@{1}` 重建分支。

</ac-widget>

## 情境一：reset 過頭

先自己找找看。這是手滑 `git reset --hard HEAD~2` 之後的 reflog：

<ac-run src="./runs/reset-rescue.json" step="4"></ac-run>

<ac-reveal prompt="要把三個 commit 都救回來，該 `git reset --hard` 到哪一筆？寫出 `HEAD@{n}` 或雜湊值。">

`HEAD@{1}`，也就是 `2eef68e`（`commit: 記錄風味`）。最上面的 `HEAD@{0}` 是出事之後的現在；緊接在「出事那一筆」（`reset: moving to HEAD~2`）下面的，就是出事前 HEAD 所在的位置。注意 `HEAD@{3}` 雖然也是 `f917d4f`，但那是最早的 commit，回去只會救回一個。

</ac-reveal>

完整的救援過程：

<ac-terminal src="./runs/reset-rescue.json" rows="14">
</ac-terminal>

第 4 步的 reflog 由新到舊排列，每一行的格式是：

| 欄位 | 例子 | 意思 |
|---|---|---|
| 雜湊值 | `2eef68e` | 那一步之後 HEAD 指向的 commit |
| `HEAD@{n}` | `HEAD@{1}` | 「往回數第 n 次移動」時 HEAD 的位置，可以直接當 revision 用 |
| 動作：訊息 | `commit: 記錄風味` | 是什麼指令讓 HEAD 移動：`commit`、`reset`、`checkout`、`merge`、`rebase`… |

找回的方法：找到「出事前」那一筆，對它 `git reset --hard`。這裡是 `HEAD@{1}`（`2eef68e`，`commit: 記錄風味`），所以第 5 步 `git reset --hard HEAD@{1}`，第 6 步三個 commit 與檔案內容都回來了。

<ac-callout type="tip" title="寫雜湊值比寫 HEAD@{n} 穩">

`HEAD@{n}` 的編號每做一個動作就會往後推。在 reflog 裡看到要的那一筆後，直接用它的雜湊值（`git reset --hard 2eef68e`）就不怕中間又多做了什麼。

</ac-callout>

### 動手：救之前又多做了幾步

真實情況很少是「出事後立刻救」。通常是先切去別的分支做點事、回來才發現東西不見。下面的模擬器停在剛手滑完的狀態：先按幾個按鈕多做幾個動作，看黃框裡的 `HEAD@{1}` 怎麼變，再從 reflog 選出能救回「記錄風味」的那一筆。選錯了會告訴你救回來的是哪個 commit。

<ac-widget src="./widgets/shift.js" height="620" title="挑戰：HEAD@{n} 的編號會跑掉">
<script type="application/json">
{
  "init": ["git commit -m 記錄豆子產地", "git commit -m 記錄烘焙度", "git commit -m 記錄風味"],
  "accident": "git reset --hard HEAD~2",
  "goal": "記錄風味",
  "hashes": {
    "記錄豆子產地": "f917d4f0c964ea9f7da5d1a8750a9767904de507",
    "記錄烘焙度": "169c41f7c7e9d3be65c650ed474f3f83d074399f",
    "記錄風味": "2eef68ea094cea4312368d75a4957ceb0447b9f6"
  }
}
</script>

模擬器載入失敗時的文字版：reset 之後如果先 `git switch -c notes`、commit 一次、再 `git switch main`，reflog 會多三筆，原本的 `HEAD@{1}`（`commit: 記錄風味`）變成 `HEAD@{4}`。這時照記憶打 `git reset --hard HEAD@{1}`，回到的是 notes 上的筆記 commit，不是「記錄風味」。

</ac-widget>

在真機上照著做一次「多做三步、再照記憶打 `HEAD@{1}`」（另開的 repo，雜湊值和上面不同）：

<ac-terminal src="./runs/shift.json" rows="14">
</ac-terminal>

第 3 步的 reflog 裡，「記錄風味」已經從 `HEAD@{1}` 被推到 `HEAD@{4}`。第 4 步照記憶打 `HEAD@{1}`，main 被拉到筆記 commit `75e16f5` 上——又搞砸一次。第 5 步改用雜湊值 `7344f2a`，三個 commit 才回來。

## 情境二：誤刪還沒合併的分支

<ac-reveal prompt="在 experiment 上 commit 兩次、切回 main，然後 `git branch -D experiment`。刪分支這個動作，會在 HEAD 的 reflog 多一筆嗎？experiment 最後的 commit 會是 `HEAD@{幾}`？">

不會多一筆：刪分支沒有移動 HEAD，HEAD 的 reflog 只記 HEAD 的移動。所以最上面還是 `HEAD@{0}`「從 experiment 切到 main」，experiment 最後的 commit 是 `HEAD@{1}`。下面的第 3 步可以驗證。

</ac-reveal>

<ac-terminal src="./runs/branch-rescue.json" rows="12">
</ac-terminal>

其實第 2 步的輸出就給了答案：`Deleted branch experiment (was 6b0b624).`——刪除時 Git 會印出它原本指向的 commit。終端機還開著的話，直接 `git branch experiment 6b0b624` 就好。訊息捲掉了，就像第 3 步一樣到 reflog 找：`HEAD@{0}` 是「從 experiment 切到 main」，所以它前一筆 `HEAD@{1}` 就是 experiment 最後的 commit。

<ac-callout type="note" title="刪掉分支，它自己的 reflog 也沒了">

每個分支有自己的 reflog（下一節會用到），但分支刪掉時它的 reflog 也一起刪除。救援要靠 **HEAD 的** reflog：只要你曾經在那個分支上 commit 或切換過，HEAD 的 reflog 就留著它的足跡。

</ac-callout>

## 情境三：rebase 之後後悔了

rebase 換掉了整串 commit 的雜湊值。想回到 rebase 前，第一個念頭可能是 `HEAD@{1}`。

<ac-reveal prompt="experiment 有兩個 commit，剛做完 `git rebase main`。這時 `HEAD@{1}` 是 rebase 之前的位置嗎？">

不是。一次 rebase 會在 HEAD 的 reflog 留下好幾筆：`rebase (start)`、每個 commit 一筆 `rebase (pick)`、最後 `rebase (finish)`。`HEAD@{1}` 只是最後一次 pick（和現在同一個 commit），rebase 前的位置要數到 `HEAD@{4}`。分支自己的 reflog 不記中間過程，`experiment@{1}` 就是 rebase 前：

<ac-run src="./runs/rebase-headlog.json" step="2-3"></ac-run>

</ac-reveal>

所以想回到 rebase 前，看**分支自己的** reflog 最方便：

<ac-terminal src="./runs/rebase-undo.json" rows="14">
</ac-terminal>

第 3 步 `git reflog show experiment` 只列出 experiment 這個分支的移動：`experiment@{0}` 是 rebase 完成，`experiment@{1}` 是 rebase 之前（這裡顯示 `branch: Created from HEAD@{1}`，因為它是情境二重建的）。第 4 步 `git reset --hard experiment@{1}` 回到 `6b0b624`，第 5 步的圖又是分岔的樣子。

`ORIG_HEAD` 是另一個捷徑：reset、rebase、merge 這類「大動作」開始前，Git 會把原本的位置存進 `ORIG_HEAD`。剛做完就後悔，`git reset --hard ORIG_HEAD` 最快；但它只記得最近一次，隔了幾個動作就要回頭找 reflog。

## reflog 的極限

1. **只在你的電腦上**。reflog 不會被 push、clone 也不會帶過來。在別人的電腦上搞砸，要在那台電腦救。
2. **會過期**。預設還能從分支走到的紀錄保留 90 天、走不到的保留 30 天，過期後由 `git gc` 清掉（設定 `gc.reflogExpire`、`gc.reflogExpireUnreachable`，見 [git-gc 文件](https://git-scm.com/docs/git-gc)）。救援要趁早。下一小節實際看它怎麼清。
3. **只記 commit 的移動**。從來沒 commit 的修改不在 reflog 裡。不過 `git add` 過的內容已經存成物件，還有最後一個辦法：

<ac-run src="./runs/uncommitted.json"></ac-run>

第 3 步的 reflog 只有一筆 `reset: moving to HEAD`，完全沒提到 recipe.txt。第 4 步 `git fsck --lost-found` 找出沒有任何東西指向的物件：`dangling blob` 就是當初 `git add` 進去的 recipe.txt 內容，第 5 步把它印了出來。（另一個 `dangling commit 9c4284a` 是情境三 rebase 產生、後來被丟棄的 commit。）

<ac-callout type="danger" title="沒 add 過的修改，真的救不回來">

recipe.txt 能救，是因為它 `git add` 過。如果一個已追蹤的檔案改了、沒有 add 就被 `reset --hard` 或 `git restore` 蓋掉，Git 從來沒存過那份內容，任何指令都找不回來。另外注意第 2 步：從沒被追蹤過的 draft.txt 不受 `reset --hard` 影響。

</ac-callout>

## 過期之後，git gc 真的會刪

reflog 是「保住」沒有分支指向的 commit 的唯一東西。條目過期被清掉之後，`git gc` 就會把那些 commit 當垃圾刪除。Git 平常會在 commit、merge 之後自動跑 `git gc --auto`（物件多到一個門檻才真的動手），所以這件事可能在你沒注意時發生。

為了不用真的等 45 天，下面這段實跑用 `GIT_COMMITTER_DATE` 把動作「放回過去」：120 天前開店、45 天前試做冬季限定又 reset 掉、10 天前試做春季限定又 reset 掉、今天改價目表。

<ac-reveal prompt="執行 `git gc --prune=now` 之後，45 天前丟掉的「冬季限定」和 10 天前丟掉的「春季限定」，哪個還救得回來？120 天前的「開店菜單」會不會受影響？">

春季限定還在，冬季限定被刪了。冬季限定的 reflog 條目已經超過 30 天、而且 commit 從分支走不到，所以條目先被清掉，commit 再被 gc 刪除。開店菜單那筆條目超過 90 天也被清掉，但這個 commit 從 main 走得到，本來就不需要 reflog 保護。

</ac-reveal>

<ac-terminal src="./runs/gc-expire.json" rows="16">
</ac-terminal>

第 3 步有 6 筆 reflog；第 5 步 gc 之後，第 6 步只剩 10 天內的 3 筆。第 7 步 `git cat-file -t ffa18ac` 得到 `fatal: Not a valid object name ffa18ac`：冬季限定從資料庫裡消失了，任何指令都救不回來；春季限定 `760a12d` 還是 `commit`，第 8 步把它建成分支 spring 就安全了。

注意第 4、6 步的時間是 reflog 記下的時間（被腳本調到過去），所以 gc 依它判斷是否過期。第 5 步加 `--prune=now` 是因為這些物件檔其實是剛剛才建立的；平常的 `git gc` 對沒人指向的物件還會再寬限 2 週（`gc.pruneExpire`）。

換你調時間：拖滑桿決定「再過幾天才 gc」，先猜兩個試做 commit 的命運，再按「執行 git gc」。滑桿在 0、指令選 `--prune=now` 時就是上面的實跑。

<ac-widget src="./widgets/expire.js" height="760" title="reflog 過期與 git gc 模擬">
<script type="application/json">
{
  "run": "gc-expire",
  "main": "main",
  "commits": [
    { "id": "8b49b1e", "msg": "今天的價目表", "age": 0, "parent": "333bea4", "tip": true },
    { "id": "760a12d", "msg": "試做春季限定", "age": 10, "parent": "333bea4" },
    { "id": "ffa18ac", "msg": "試做冬季限定", "age": 45, "parent": "333bea4" },
    { "id": "333bea4", "msg": "開店菜單", "age": 120, "parent": null }
  ],
  "entries": [
    { "old": null, "new": "333bea4", "msg": "commit (initial): 開店菜單", "age": 120 },
    { "old": "333bea4", "new": "ffa18ac", "msg": "commit: 試做冬季限定", "age": 45 },
    { "old": "ffa18ac", "new": "333bea4", "msg": "reset: moving to HEAD~1", "age": 45 },
    { "old": "333bea4", "new": "760a12d", "msg": "commit: 試做春季限定", "age": 10 },
    { "old": "760a12d", "new": "333bea4", "msg": "reset: moving to HEAD~1", "age": 10 },
    { "old": "333bea4", "new": "8b49b1e", "msg": "commit: 今天的價目表", "age": 0 }
  ]
}
</script>

模擬器載入失敗時的文字版：一筆 reflog 條目如果牽涉到從分支走不到的 commit（例如被 reset 丟掉的），超過 30 天就會在 gc 時被清掉；其他條目超過 90 天才清。條目清掉之後，沒有分支指向的 commit 就會被 gc 刪除（`git gc` 預設再寬限 2 週，`--prune=now` 立刻刪）。以實跑為例：再過 21 天才 gc，連春季限定也會消失；先 `git branch spring 760a12d` 就能永遠保住它。

</ac-widget>

幾個值得拖拖看的位置：再過 **21 天**（春季限定的條目滿 31 天，連它也保不住）；勾選「先建 spring 分支」（從分支走得到，什麼時候 gc 都不怕）；改選預設的 `git gc`（剛丟掉不到 2 週的物件會多留一陣子）。

<ac-callout type="tip" title="想多留一點時間">

可以把保留期限拉長，例如 `git config gc.reflogExpireUnreachable 90.days`。但最可靠的做法還是：發現 commit 不見了，**當天**就用 `git branch 救援名稱 <雜湊值>` 把它接回一個分支。

</ac-callout>

## 救援速查表

先用配對題測測自己，再把下面的表當備忘。

<ac-quiz id="reflog-match" title="哪個狀況用哪一招？">
<script type="application/json">
{"questions": [
  {"type": "match", "q": "把每個狀況配上最直接的救法：", "pairs": [
    ["剛做完 rebase，馬上後悔", "`git reset --hard ORIG_HEAD`"],
    ["reset 過頭，之後又切了幾次分支", "`git reflog` 找到那筆，用它的雜湊值 reset"],
    ["誤刪分支，刪除訊息還在畫面上", "`git branch 名稱 <(was …) 裡的雜湊值>`"],
    ["rebase 好幾天了，想回到 rebase 前", "`git reflog show 分支` → `分支@{n}`"],
    ["add 過、沒 commit 就被 `reset --hard` 清掉", "`git fsck --lost-found`"]
  ], "explain": "`ORIG_HEAD` 只記最近一次大動作；隔了幾步就回頭找 reflog，而且用雜湊值不怕編號位移。刪除訊息的 `(was …)` 是最快的線索。分支自己的 reflog 不記 rebase 中間的 pick。沒 commit 的內容不在 reflog，只能找 dangling blob。"},
  {"type": "single", "q": "reset 過頭之後你又切了三次分支，現在 reflog 長這樣。要救回「記錄風味」，下哪個指令最安全？", "code": "81f807b (HEAD -> main) HEAD@{0}: checkout: moving from notes to main\n75e16f5 (notes) HEAD@{1}: commit: 記下沖煮筆記\n81f807b (HEAD -> main) HEAD@{2}: checkout: moving from main to notes\n81f807b (HEAD -> main) HEAD@{3}: reset: moving to HEAD~2\n7344f2a HEAD@{4}: commit: 記錄風味", "options": ["`git reset --hard HEAD@{1}`", "`git reset --hard 7344f2a`", "`git reset --hard ORIG_HEAD`", "`git reset --hard HEAD~1`"], "answer": 1, "explain": "`HEAD@{1}` 現在是筆記 commit（實跑 shift 第 4 步就踩了這個坑）。`ORIG_HEAD` 在這個例子剛好還是 reset 前的位置（switch 不會改它），但之後只要再做 reset、merge、rebase 就會被覆寫；雜湊值不管做了什麼都不會變。"},
  {"type": "single", "q": "一個被 reset 丟掉的 commit，它的 reflog 條目是 40 天前寫的。今天執行 `git gc --prune=now`，會怎樣？", "options": ["條目保留，commit 保留（90 天內）", "條目被清掉，commit 被刪除", "條目被清掉，但 commit 保留"], "answer": 1, "explain": "條目牽涉到從分支走不到的 commit，適用 30 天的 `gc.reflogExpireUnreachable`；條目清掉後沒有東西保護這個 commit，`--prune=now` 立刻刪除（實跑 gc-expire 第 6、7 步的冬季限定）。"}
]}
</script>
</ac-quiz>

| 狀況 | 怎麼救 |
|---|---|
| 剛做完 reset、rebase、merge 就後悔 | `git reset --hard ORIG_HEAD` |
| reset 過頭，或不知道之前在哪 | `git reflog` 找到出事前那筆 → `git reset --hard <雜湊值>` |
| 誤刪分支 | 看刪除訊息的 `(was <雜湊值>)`，或從 HEAD 的 reflog 找 → `git branch <名稱> <雜湊值>` |
| rebase 後想回到之前 | `git reflog show <分支>` → `git reset --hard <分支>@{1}` |
| add 過、沒 commit 就被清掉 | `git fsck --lost-found`，到 `.git/lost-found/other/` 找內容 |
| 不想讓救回的 commit 再被 gc 清掉 | 當天就 `git branch <名稱> <雜湊值>`，讓分支指向它 |

<ac-callout type="key">

commit 過的東西，在本機幾乎都找得回來：分支、HEAD 只是指標，指標搬走了，commit 還在。救援的第一步永遠是 `git reflog`。

</ac-callout>

## 小測驗

<ac-quiz id="reflog-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "`git reset --hard HEAD~2` 之後立刻看 `git reflog`，`HEAD@{1}` 指的是？", "options": ["現在的位置", "reset 之前 HEAD 所在的 commit", "第一個 commit"], "answer": 1, "explain": "`HEAD@{0}` 是現在（reset 後），`HEAD@{1}` 是上一次移動之前，也就是 reset 前（實跑第 4 步）。"},
  {"type": "fill", "q": "誤刪分支時 Git 印出 `Deleted branch experiment (was 6b0b624).`。重建它：`git branch experiment ___`", "answer": ["6b0b624", "HEAD@{1}"], "explain": "刪除訊息裡的雜湊值就是分支原本指向的 commit。"},
  {"type": "single", "q": "想看「experiment 這個分支」自己的移動紀錄，用？", "options": ["`git reflog show experiment`", "`git log experiment`", "`git branch -v`"], "answer": 0, "explain": "分支有自己的 reflog，條目寫成 `experiment@{n}`（實跑：rebase 救援第 3 步）。"},
  {"type": "multi", "q": "哪些說法正確？", "options": ["reflog 會隨 `git push` 傳到遠端", "reflog 的紀錄預設會過期", "`git add` 過但沒 commit 的內容，有機會用 `git fsck --lost-found` 找回", "從沒 add 過的修改被 `reset --hard` 後，reflog 找得到"], "answer": [1, 2], "explain": "reflog 只在本機；只記錄 commit 的移動；add 過的內容會變成物件。"},
  {"type": "single", "q": "剛做完 `git rebase main` 就後悔，最快的回復方式？", "options": ["`git rebase --abort`", "`git reset --hard ORIG_HEAD`", "`git revert HEAD`"], "answer": 1, "explain": "rebase 已經完成就不能 `--abort` 了；`ORIG_HEAD` 存著 rebase 前的位置。`revert` 只會再加 commit。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="reflog-practice" title="在自己的電腦做一次">

- [ ] 建一個有三個 commit 的新 repo，執行 `git reset --hard HEAD~2`，確認 `git log --oneline` 只剩一個。
- [ ] `git reflog`，找到 reset 前那筆，用它的雜湊值 `git reset --hard <雜湊值>`，確認三個 commit 都回來。
- [ ] 開分支 commit 兩次、切回 main、`git branch -D` 刪掉，再從刪除訊息或 reflog 重建它。
- [ ] 讓 main 和分支分岔，在分支上 `git rebase main`，再用 `git reflog show 分支名` 找到 `分支名@{1}` 並回到 rebase 前。
- [ ] `git add` 一個新檔案後 `git reset --hard`，用 `git fsck --lost-found` 找回內容。

</ac-checklist>

## 小結與整門課的回顧

- reflog 記著 HEAD 與每個分支的每一次移動；`HEAD@{n}`、`分支@{n}`、`ORIG_HEAD` 都能直接拿來 reset 或建分支。
- `HEAD@{n}` 的編號每做一個動作就往後推，找到那筆後用雜湊值救最穩。
- 它只在本機、會過期（走不到的 30 天、其他 90 天），過期後 `git gc` 就真的刪掉；沒 commit 的修改要靠 add 過的物件，或者根本救不回來。
- 整門課走完：分支是指標（第 1 單元），合併有 fast-forward 與三方合併（第 2 單元），衝突交給人決定（第 3 單元），rebase 複製 commit、不改寫已分享的歷史（第 4 單元），撤銷看有沒有分享出去選 reset 或 revert（第 5 單元），最後用 reflog 把指標找回來。回到[課程首頁](../)複習任何一段。
