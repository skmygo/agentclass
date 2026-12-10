---
title: reset 與 revert：撤銷 commit 的兩個方向
summary: reset 把分支往回移，改寫歷史，適合還沒推出去的 commit；revert 新增一個反向的 commit，歷史只增不減，適合已經分享出去的 commit。
duration: 26
objectives:
  - 分辨 `reset --soft`、`--mixed`、`--hard` 各自改動 HEAD、暫存區、工作目錄的哪幾個
  - 已經推出去的 commit 用 `git revert` 撤銷，並說出為什麼不能用 reset
  - revert 合併 commit 時加 `-m 1`，並避開「revert 合併之後再也合不回來」的坑
prereqs:
  - 完成[第 4 單元](../rebase/)：知道改寫已分享的歷史會出什麼事
---

「試賣黑糖拿鐵」commit 下去才發現不該上。要撤銷一個 commit，Git 有兩個方向：

- **reset**：把分支標籤往回移，像是那個 commit 從沒發生過。歷史被改寫了。
- **revert**：往前多加一個 commit，內容正好抵銷掉那次修改。歷史只增不減。

上一單元看過改寫已分享歷史的後果，所以「選哪個方向」的判斷標準其實一樣：**那個 commit 有沒有被別人拿到**。先在模擬器裡比較兩者的圖。

## 先看：兩種撤銷，圖長得完全不一樣

<ac-widget src="./widgets/gitsim.js" height="1400" title="commit 圖模擬器：reset 與 revert 並排">
<script type="application/json">
{"split": [
  {
    "title": "reset --hard HEAD~1",
    "init": ["git commit -m （之前的歷史）", "git commit -m \"README 加上外送說明\"", "git commit -m 黑糖拿鐵上架"],
    "hashes": { "README 加上外送說明": "553f5f9eb861ab8fd4c7406108b30c7781add9f8", "黑糖拿鐵上架": "4f22465f7ddb8b4be8a44f4b0782748525bfe315" },
    "guide": [ { "cmd": "git reset --hard HEAD~1", "note": "main 往回移一格。`4f22465` 沒有分支指向了（淡色），從 `git log` 看起來它像沒存在過。" } ],
    "done": "如果 `4f22465` 已經推上遠端，遠端的 main 還指著它，你的 main 卻退到它前面：推送會被拒絕。",
    "chips": ["commit", "reset-soft", "reset-hard", "revert"],
    "intro": "main 最新的 commit 是「黑糖拿鐵上架」。"
  },
  {
    "title": "revert HEAD",
    "init": ["git commit -m （之前的歷史）", "git commit -m \"README 加上外送說明\"", "git commit -m 黑糖拿鐵上架"],
    "hashes": { "README 加上外送說明": "553f5f9eb861ab8fd4c7406108b30c7781add9f8", "黑糖拿鐵上架": "4f22465f7ddb8b4be8a44f4b0782748525bfe315", "Revert \"黑糖拿鐵上架\"": "90fc93c031f984cbb98017ac3e4c4a0ec79742c3" },
    "guide": [ { "cmd": "git revert HEAD", "note": "main 往前多一個 commit `90fc93c`，內容是「刪掉黑糖拿鐵那一行」。原本的 `4f22465` 還在歷史裡。" } ],
    "done": "歷史只是變長了：遠端的 main 是新 main 的祖先，可以正常推送。再按一次 `git revert HEAD` 試試（revert 那個 revert）。",
    "chips": ["commit", "reset-soft", "reset-hard", "revert"],
    "intro": "main 最新的 commit 是「黑糖拿鐵上架」。"
  }
]}
</script>

模擬器載入失敗時的文字版：`git reset --hard HEAD~1` 讓 main 退回 `553f5f9`，`4f22465` 不再有分支指向；`git revert HEAD` 則在 `4f22465` 後面新增 `90fc93c`（Revert "黑糖拿鐵上架"），原本的 commit 保留在歷史裡。

</ac-widget>

模擬器只畫指標，不分 `--soft`、`--mixed`、`--hard`——它們移動分支的方式完全一樣，差別在檔案。下一節就來看檔案。

## reset 的三種模式：三棵樹

Git 裡同一個檔案同時存在三個地方：**HEAD**（分支指向的 commit 裡的版本）、**暫存區**（index，`git add` 放進去、下次 commit 的內容）、**工作目錄**（你在編輯器裡看到的檔案）。三種 reset 都把分支往回移，差別是順便把幾個區域也改回去：

<ac-widget src="./widgets/trees.js" height="520" title="reset 的三棵樹">

文字版：`--soft` 只移動分支，暫存區與工作目錄不變（`git status --short` 顯示綠色 `M ` 在第一欄）；`--mixed`（預設）再把暫存區改回去，工作目錄不變（紅色 ` M` 在第二欄）；`--hard` 三個區域全部改回去，修改消失。

</ac-widget>

| 模式 | 分支 | 暫存區 | 工作目錄 |
|---|---|---|---|
| `--soft` | 移回 | 不動 | 不動 |
| `--mixed` | 移回 | 改回 | 不動 |
| `--hard` | 移回 | 改回 | 改回 |

- `--soft`：重新 commit，例如改訊息、把幾個 commit 併成一個。
- `--mixed`（不加選項時的預設）：重新挑選要 add 哪些修改。
- `--hard`：整個丟掉，回到某個乾淨的狀態。

真機上依序試三種模式（每次試完用 `ORIG_HEAD` 回到 reset 前，第 6 單元會解釋它）：

<ac-terminal src="./runs/reset-modes.json" rows="12">
</ac-terminal>

`git status --short` 的兩欄：第一欄（綠色）是「暫存區和 HEAD 不同」，第二欄（紅色）是「工作目錄和暫存區不同」。第 2 步 `--soft` 的 `M ` 在第一欄，第 4 步 `--mixed` 的 ` M` 在第二欄，第 6 步 `--hard` 什麼都沒印，`tail` 顯示黑糖拿鐵那一行已經不在檔案裡。

<ac-reveal prompt="如果 reset 之前，你已經把工作目錄的黑糖拿鐵改成 99 元、還沒 add，`git reset --soft HEAD~1` 之後 `git status --short` 會印出什麼？（提示：分別比較 HEAD 與暫存區、暫存區與工作目錄）">

兩欄都是 `M`：暫存區還是 95 元的版本，和退回去的 HEAD 不同（第一欄）；工作目錄是 99 元，又和暫存區不同（第二欄）。`--mixed` 只剩第二欄，`--hard` 連 99 元都清掉。在另一個重現同樣兩個 commit 的小 repo 真的跑一次（雜湊值和上面不同）：

<ac-run src="./runs/reset-dirty.json" step="3-5" focus='["MM", "黑糖拿鐵 99"]'></ac-run>

上面的三棵樹模擬器勾選「工作目錄還有一個沒 commit 的修改」，按三種 reset，下方也會顯示這三步的真機輸出。

</ac-reveal>

<ac-callout type="danger" title="--hard 會清掉沒 commit 的修改">

`--hard` 把工作目錄也改回去。commit 過的東西還能用 reflog 找回來（第 6 單元），但**從來沒 commit 過**的修改，被 `--hard` 清掉就沒有任何紀錄了。按 `--hard` 前先 `git status` 看一眼。

</ac-callout>

## 已經推出去了：用 revert

這次黑糖拿鐵正式上架，而且已經推上遠端。隔天決定下架：

<ac-terminal src="./runs/revert.json" rows="14">
</ac-terminal>

第 2 步就是用 reset 的後果：本機的 main 退到 `553f5f9`，遠端還在 `4f22465`，推送被拒絕（`non-fast-forward`）。硬要 `--force` 推上去，就會變成上一單元 Bob 遇到的情況：所有已經拉過 `4f22465` 的人，歷史都和遠端對不起來。

revert 不改寫任何東西：第 5 步的 log 裡原本的 commit 還在，後面多了 `90fc93c Revert "黑糖拿鐵上架"`；第 6 步 `git show` 的 diff 只有一行 `-黑糖拿鐵 95`，正好是原本修改的反向。第 7 步正常推送成功。

## revert 一個合併 commit

合併 commit 有兩個 parent，「反向修改」要相對於哪一個？Git 不會替你決定，要用 `-m 1` 或 `-m 2` 指定。

先在一個兩邊都有修改的小 repo 裡猜：main 在第一行加了草莓拿鐵，combo 在最後加了早餐套餐，合併成 `533aa38`。選一個參數、猜它會撤掉哪一行，再執行；之後試試「再合併 combo」與「revert 那個 revert」。

<ac-widget src="./widgets/revertm.js" height="980" title="revert -m 1 還是 -m 2？">

（互動載入失敗時的文字版）`git revert -m 1 HEAD` 把檔案改回第 1 個 parent（main，`49677be`）的樣子，撤掉 combo 帶來的「早餐套餐 120」，產生 `21a971d`；`-m 2` 改回第 2 個 parent（combo，`d0788af`）的樣子，撤掉的反而是 main 這邊的「草莓拿鐵 110」，產生 `10b4f9d`。兩種情況之後再 `git merge combo` 都是 `Already up to date.`，要 `git revert HEAD`（`Reapply "Merge branch 'combo'"`）修改才回來。全部輸出在 `runs/revert-m.json`。

</ac-widget>

規則是：`-m N` 把第 N 個 parent 當主線，revert 把檔案改回**那個 parent 的樣子**。用 `git diff` 看得更清楚——相對第 1 個 parent，合併帶進來的是早餐套餐；相對第 2 個 parent，帶進來的是草莓拿鐵：

<ac-run src="./runs/revert-m.json" step="3-4" focus='["早餐套餐 120", "草莓拿鐵 110"]'></ac-run>

回到 cafe repo，實際撤銷 combo 的合併：

<ac-terminal src="./runs/revert-merge.json" rows="14">
</ac-terminal>

`-m 1` 表示「以第 1 個 parent 為主線」——也就是合併當時你所在的 main——所以撤銷的是 combo 帶進來的修改（第 3 步：早餐套餐那一行不見了）。

<ac-callout type="pitfall" title="revert 合併之後，再合併同一個分支沒有用">

第 4 步：combo 修好想重新合併，Git 卻說 `Already up to date.`。revert 只抵銷了檔案內容，combo 的 commit 仍然是 main 的祖先，Git 認為它們早就合併過了。要讓修改回來，得 **revert 那個 revert**（第 5 步，Git 2.49 把這種 commit 的訊息寫成 `Reapply "…"`）。

</ac-callout>

<ac-reveal prompt="同事說：「revert 好麻煩，我都用 `git reset --hard HEAD~1` 再 `git push --force`。」什麼情況下他這樣做不會出事？">

只有在那個 commit 還沒有被任何人拉下來時（例如剛推上自己的個人分支、確定沒人用）。一旦別人拉過，他們的歷史裡還有那個 commit，下次 pull 時就會分岔、甚至把它合併回來。共用分支上一律用 revert。

</ac-reveal>

## 怎麼選

| 情況 | 用 |
|---|---|
| 最新的 commit 還沒推，想改訊息或補檔案後重新 commit | `git reset --soft HEAD~1`，改好再 commit |
| 還沒推，想重新挑選要 commit 哪些修改 | `git reset HEAD~1`（mixed） |
| 還沒推，整個不要了 | `git reset --hard HEAD~1`（先確認沒有未 commit 的修改） |
| 已經推出去，或在共用分支上 | `git revert <commit>` |
| 要撤銷的是合併 commit（撤掉合併進來的那一邊） | `git revert -m 1 <合併 commit>` |

## 小測驗

<ac-quiz id="reset-revert-quiz">
<script type="application/json">
{"questions": [
  {"type": "match", "q": "配對 reset 模式與執行後 `git status --short` 的樣子（原本工作目錄乾淨，撤掉最新一個修改 menu.txt 的 commit）：", "pairs": [["`git reset --soft HEAD~1`", "`M  menu.txt`（第一欄）"], ["`git reset HEAD~1`", "` M menu.txt`（第二欄）"], ["`git reset --hard HEAD~1`", "沒有輸出"]], "explain": "對照實跑第 2、4、6 步。"},
  {"type": "single", "q": "`4f22465` 已經推上遠端、同事都拉了。要撤銷它最好用？", "options": ["`git reset --hard HEAD~1` 再 `git push --force`", "`git revert 4f22465` 再 `git push`", "`git branch -D main`"], "answer": 1, "explain": "revert 新增一個反向 commit，不改寫歷史，正常推送即可（實跑第 7 步）。"},
  {"type": "single", "q": "`git revert <合併 commit>` 出現 `is a merge but no -m option was given`，該怎麼做？", "options": ["加 `-m 1`，以合併當時所在的分支為主線", "改用 `git reset --soft`", "先 `git merge --abort`"], "answer": 0, "explain": "合併 commit 有兩個 parent，要指定撤銷時相對於哪一個；通常是第 1 個。"},
  {"type": "single", "q": "revert 了 combo 的合併之後，再 `git merge combo` 會？", "options": ["把早餐套餐加回來", "顯示 `Already up to date.`，什麼都沒變", "產生衝突"], "answer": 1, "explain": "combo 的 commit 早已是 main 的祖先。要加回來得 revert 那個 revert。"},
  {"type": "multi", "q": "哪些東西被 `git reset --hard` 清掉後，**無法**用 Git 找回？", "options": ["已經 commit 過、後來被 reset 掉的 commit", "從來沒 add、也沒 commit 的檔案修改", "已經推上遠端的 commit"], "answer": [1], "explain": "commit 過的東西還在資料庫裡（reflog 找得到），遠端也有一份；沒 add 過的修改 Git 從未存過。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="reset-revert-practice" title="在自己的電腦做一次">

- [ ] 在 cafe 的 main 上加一行並 commit，執行 `git reset --soft HEAD~1 && git status --short`，應該看到第一欄的 `M`。
- [ ] `git reset --hard ORIG_HEAD` 回去，再試 `git reset HEAD~1`，`git status --short` 應該是第二欄的 `M`。
- [ ] 再回去一次，試 `git reset --hard HEAD~1`，確認 `git status --short` 沒有輸出、那一行從檔案消失。
- [ ] 做一個新 commit，用 `git revert --no-edit HEAD` 撤銷它，`git log --oneline -2` 應該看到 `Revert "…"`。
- [ ] 用 `git merge --no-ff` 合併一個分支，`git revert HEAD` 看錯誤訊息，再用 `git revert -m 1 --no-edit HEAD` 完成。

</ac-checklist>

## 小結

- reset 把分支往回移（`--soft` 只動分支、`--mixed` 再動暫存區、`--hard` 連工作目錄一起改），改寫歷史，只用在還沒推出去的 commit。
- revert 新增反向 commit，歷史只增不減，用在已經分享的 commit；合併 commit 要加 `-m 1`（`-m 2` 撤掉的是自己這邊），revert 合併後要再帶回修改得 revert 那個 revert。
- reset 掉的 commit 真的消失了嗎？下一單元：[用 reflog 救回來](../reflog/)。
