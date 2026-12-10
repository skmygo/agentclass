---
title: reflog：把「不見」的 commit 找回來
summary: Git 幾乎不會真的弄丟 commit：reflog 記著 HEAD 與每個分支走過的每一步，reset 過頭、誤刪分支、rebase 後悔都能救回來。
duration: 18
objectives:
  - 讀懂 `git reflog` 的每一行：雜湊值、`HEAD@{n}`、動作與訊息
  - 用 `HEAD@{n}`、`分支@{n}`、`ORIG_HEAD` 救回 reset、誤刪的分支與 rebase
  - 說出 reflog 的極限：只在本機、會過期、不記錄沒 commit 的修改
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

## 情境二：誤刪還沒合併的分支

<ac-terminal src="./runs/branch-rescue.json" rows="12">
</ac-terminal>

其實第 2 步的輸出就給了答案：`Deleted branch experiment (was 6b0b624).`——刪除時 Git 會印出它原本指向的 commit。終端機還開著的話，直接 `git branch experiment 6b0b624` 就好。訊息捲掉了，就像第 3 步一樣到 reflog 找：`HEAD@{0}` 是「從 experiment 切到 main」，所以它前一筆 `HEAD@{1}` 就是 experiment 最後的 commit。

<ac-callout type="note" title="刪掉分支，它自己的 reflog 也沒了">

每個分支有自己的 reflog（下一節會用到），但分支刪掉時它的 reflog 也一起刪除。救援要靠 **HEAD 的** reflog：只要你曾經在那個分支上 commit 或切換過，HEAD 的 reflog 就留著它的足跡。

</ac-callout>

## 情境三：rebase 之後後悔了

rebase 換掉了整串 commit 的雜湊值。想回到 rebase 前，看**分支自己的** reflog 最方便：

<ac-terminal src="./runs/rebase-undo.json" rows="14">
</ac-terminal>

第 3 步 `git reflog show experiment` 只列出 experiment 這個分支的移動：`experiment@{0}` 是 rebase 完成，`experiment@{1}` 是 rebase 之前（這裡顯示 `branch: Created from HEAD@{1}`，因為它是情境二重建的）。第 4 步 `git reset --hard experiment@{1}` 回到 `6b0b624`，第 5 步的圖又是分岔的樣子。

`ORIG_HEAD` 是另一個捷徑：reset、rebase、merge 這類「大動作」開始前，Git 會把原本的位置存進 `ORIG_HEAD`。剛做完就後悔，`git reset --hard ORIG_HEAD` 最快；但它只記得最近一次，隔了幾個動作就要回頭找 reflog。

## reflog 的極限

1. **只在你的電腦上**。reflog 不會被 push、clone 也不會帶過來。在別人的電腦上搞砸，要在那台電腦救。
2. **會過期**。預設還能從分支走到的紀錄保留 90 天、走不到的保留 30 天，過期後由 `git gc` 清掉（設定 `gc.reflogExpire`、`gc.reflogExpireUnreachable`，見 [git-gc 文件](https://git-scm.com/docs/git-gc)）。救援要趁早。
3. **只記 commit 的移動**。從來沒 commit 的修改不在 reflog 裡。不過 `git add` 過的內容已經存成物件，還有最後一個辦法：

<ac-run src="./runs/uncommitted.json"></ac-run>

第 3 步的 reflog 只有一筆 `reset: moving to HEAD`，完全沒提到 recipe.txt。第 4 步 `git fsck --lost-found` 找出沒有任何東西指向的物件：`dangling blob` 就是當初 `git add` 進去的 recipe.txt 內容，第 5 步把它印了出來。（另一個 `dangling commit 9c4284a` 是情境三 rebase 產生、後來被丟棄的 commit。）

<ac-callout type="danger" title="沒 add 過的修改，真的救不回來">

recipe.txt 能救，是因為它 `git add` 過。如果一個已追蹤的檔案改了、沒有 add 就被 `reset --hard` 或 `git restore` 蓋掉，Git 從來沒存過那份內容，任何指令都找不回來。另外注意第 2 步：從沒被追蹤過的 draft.txt 不受 `reset --hard` 影響。

</ac-callout>

## 救援速查表

| 狀況 | 怎麼救 |
|---|---|
| 剛做完 reset、rebase、merge 就後悔 | `git reset --hard ORIG_HEAD` |
| reset 過頭，或不知道之前在哪 | `git reflog` 找到出事前那筆 → `git reset --hard <雜湊值>` |
| 誤刪分支 | 看刪除訊息的 `(was <雜湊值>)`，或從 HEAD 的 reflog 找 → `git branch <名稱> <雜湊值>` |
| rebase 後想回到之前 | `git reflog show <分支>` → `git reset --hard <分支>@{1}` |
| add 過、沒 commit 就被清掉 | `git fsck --lost-found`，到 `.git/lost-found/other/` 找內容 |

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
- 它只在本機、會過期、只記 commit；沒 commit 的修改要靠 add 過的物件，或者根本救不回來。
- 整門課走完：分支是指標（第 1 單元），合併有 fast-forward 與三方合併（第 2 單元），衝突交給人決定（第 3 單元），rebase 複製 commit、不改寫已分享的歷史（第 4 單元），撤銷看有沒有分享出去選 reset 或 revert（第 5 單元），最後用 reflog 把指標找回來。回到[課程首頁](../)複習任何一段。
