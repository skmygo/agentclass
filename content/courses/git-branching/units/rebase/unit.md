---
title: rebase 與 merge 怎麼選
summary: rebase 把你的 commit 複製到新的起點，換來一直線的歷史，代價是雜湊值全部改變；已經分享出去的分支不要 rebase。
duration: 32
objectives:
  - 說出 rebase 實際做了什麼：逐一複製 commit、產生新雜湊值、舊 commit 不再有分支指向
  - 用 `git rebase -i` 整理還沒推出去的 commit：調順序、`squash`／`fixup`、`drop`
  - 處理 rebase 途中的衝突（`--continue`、`--skip`、`--abort`），分得清這時的 `--ours`／`--theirs`
  - 依「分支有沒有被別人用」選擇 merge 或 rebase，會用 `--force-with-lease` 與 `git pull --rebase`
prereqs:
  - 完成[第 2 單元](../fast-forward/)與[第 3 單元](../conflicts/)：會合併、會解衝突
---

三方合併會保留分岔，並多一個合併 commit。一個人一天合幾次、一個團隊十幾個人一起合，`git log --graph` 很快就變成一團麻花，想找「這個功能是哪幾個 commit」都要沿著線爬。

**rebase** 是另一種整合方式：把你分支上的 commit「搬」到 main 的最新位置後面，歷史變成一直線。不過「搬」其實是**複製**——這個細節決定了什麼時候絕對不能用它。先並排比較兩種做法的結果。

## 動手：同一個起點，merge 與 rebase 各做一次

兩邊的起點相同：loyalty 分支做了兩個集點卡的 commit，同時 main 修了一個價格。左邊用 merge 整合，右邊先 rebase 再合併。按各自的「下一步」，比較最後的圖。

<ac-widget src="./widgets/gitsim.js" height="1500" title="commit 圖模擬器：merge 與 rebase 並排">
<script type="application/json">
{"split": [
  {
    "title": "做法 A：merge",
    "init": ["git commit -m （之前的歷史）", "git switch -c loyalty", "git commit -m 新增集點卡說明", "git commit -m 集點卡兌換規則", "git switch main", "git commit -m \"美式咖啡調整為 65 元\""],
    "hashes": {
      "新增集點卡說明": "7d02b135f197c6de3e9a422885ef05ce0c0b775d",
      "集點卡兌換規則": "e891d52d368c14460c5954e7a3c670e7b95d24ec",
      "美式咖啡調整為 65 元": "9b5452a51d16ef957012dba999b8bc4362567f83"
    },
    "guide": [
      { "cmd": "git merge loyalty", "note": "在 main 上直接合併：兩邊分岔，所以是三方合併，多一個有兩個 parent 的合併 commit。原本的兩個 commit 原封不動。" }
    ],
    "done": "歷史保留了「loyalty 曾經是一條獨立的線」。接著比較右邊。",
    "chips": ["commit", "switch", "merge", "rebase"],
    "ghosts": true,
    "intro": "目前在 main。按「下一步」合併。"
  },
  {
    "title": "做法 B：rebase 再合併",
    "init": ["git commit -m （之前的歷史）", "git switch -c loyalty", "git commit -m 新增集點卡說明", "git commit -m 集點卡兌換規則", "git switch main", "git commit -m \"美式咖啡調整為 65 元\""],
    "hashes": {
      "新增集點卡說明": ["7d02b135f197c6de3e9a422885ef05ce0c0b775d", "8697d5949da0f5aa29b2e5c2e26523230af8e61f"],
      "集點卡兌換規則": ["e891d52d368c14460c5954e7a3c670e7b95d24ec", "fe85f3b3b86fe51c12b974b5de84802563af28ac"],
      "美式咖啡調整為 65 元": "9b5452a51d16ef957012dba999b8bc4362567f83"
    },
    "guide": [
      { "cmd": "git switch loyalty", "note": "rebase 是在「要被搬的分支」上執行：先切到 loyalty。" },
      { "cmd": "git rebase main", "note": "把 loyalty 的兩個 commit 依序複製到 main 後面。新的 `8697d59`、`fe85f3b` 訊息和原本一樣，雜湊值不同；原本的 `7d02b13`、`e891d52` 變成淡色：沒有分支指向了。" },
      { "cmd": "git switch main", "note": "回到 main。現在 main 是 loyalty 的祖先了。" },
      { "cmd": "git merge loyalty", "note": "所以合併是 fast-forward：main 的標籤往前移，沒有合併 commit，歷史一直線。" }
    ],
    "done": "把「顯示沒有分支指向的 commit」關掉，看到的就是 `git log` 呈現的乾淨直線。",
    "chips": ["commit", "switch", "merge", "rebase"],
    "ghosts": true,
    "intro": "目前在 main。按「下一步」開始。"
  }
]}
</script>

模擬器載入失敗時的文字版：merge 的結果保留分岔，多一個合併 commit；rebase 把 loyalty 的 `7d02b13`、`e891d52` 複製成接在 main 後面的 `8697d59`、`fe85f3b`，之後 main 合併 loyalty 是 fast-forward，歷史成為一直線，原本的兩個 commit 不再有分支指向。

</ac-widget>

模擬器裡有實跑對應的 commit（集點卡、美式咖啡）雜湊值和下面的實跑紀錄一致；左邊的合併 commit 在實跑中沒有做，它的雜湊值是模擬器產生的。

## rebase 實際做了什麼

先看準備好的分岔狀態（第 1 步順便清掉前幾個單元合併完的分支）：

<ac-run src="./runs/rebase.json" step="1-4"></ac-run>

`git rebase main` 的意思是「把目前分支上、main 沒有的 commit，重新接到 main 的最新位置後面」。Git 一個一個重做：

<ac-steps title="git rebase main（在 loyalty 上）">

```text title="rebase 的待辦清單"
pick 7d02b13 新增集點卡說明
pick e891d52 集點卡兌換規則
```

<ac-step title="列出要搬的 commit" lines="1-2" vars="HEAD=loyalty（e891d52）; 新起點=main（9b5452a）">

找出 loyalty 有、main 沒有的 commit，依時間排成待辦清單。`git rebase -i` 會先讓你編輯這份清單（調換順序、合併、刪除）。

</ac-step>

<ac-step title="切到新起點" vars="HEAD=9b5452a（暫時不在分支上）; 新起點=main（9b5452a）">

HEAD 暫時移到 main 的最新 commit。reflog 會記一筆 `rebase (start): checkout main`。

</ac-step>

<ac-step title="重做第 1 個" lines="1" vars="HEAD=8697d59; 新起點=main（9b5452a）">

把 `7d02b13` 的修改套用上去，產生新 commit `8697d59`：訊息相同，但 parent 是 `9b5452a`，所以雜湊值不同。

</ac-step>

<ac-step title="重做第 2 個" lines="2" vars="HEAD=fe85f3b; 新起點=main（9b5452a）">

`e891d52` 的修改套用在 `8697d59` 上，產生 `fe85f3b`。

</ac-step>

<ac-step title="移動分支" vars="HEAD=loyalty（fe85f3b）; 新起點=main（9b5452a）">

loyalty 的標籤改指向 `fe85f3b`。原本的 `7d02b13`、`e891d52` 還在資料庫裡，只是沒有分支指向了。

</ac-step>

</ac-steps>

實際跑：

<ac-terminal src="./runs/rebase.json" step="5-10" rows="14">
</ac-terminal>

對照第 7 步和準備時的第 2 步：訊息一模一樣，雜湊值從 `7d02b13`、`e891d52` 變成 `8697d59`、`fe85f3b`。commit 的雜湊值是由內容**加上 parent** 算出來的，parent 換了，雜湊值一定換。第 8 步證明舊的 `e891d52` 還是一個 `commit` 物件，但包含它的分支數是 `0`。

<ac-callout type="key">

rebase 不是「移動」commit，而是**複製出一批新的 commit，再把分支標籤移過去**。所有後續的規則都從這一點推導出來。

</ac-callout>

## `git rebase -i`：重排、合併、刪掉 commit

上面那份待辦清單，加上 `-i`（interactive）時 Git 會先打開編輯器讓你改，存檔後才照著執行。最常見的用途是推出去之前整理自己的 commit：把「修正錯字」這種小 commit 併回它修的那一個、調整順序、刪掉試驗用的 commit。

為了讓輸出短而好讀，這裡另開一個 `ri` repo：loyalty 分支有三個 commit，第 1 個把「每杯一點」打成「每杯一点」，第 3 個才修正。第 2 步用 `grep` 當編輯器，印出 Git 產生的原始清單（由舊到新，每行是「動作 雜湊值 訊息」）再原封不動交回：

<ac-run src="./runs/rebase-i.json" step="1-2"></ac-run>

全部 `pick`、順序不變，三個雜湊值都沒變。每一行的動作可以換成：

| 動作 | 效果 |
|---|---|
| `pick` | 照原樣重做 |
| `reword` | 重做，停下來讓你改訊息 |
| `squash` | 併進上一行的 commit，兩段訊息都保留（開編輯器讓你整理） |
| `fixup` | 併進上一行的 commit，丟掉自己的訊息 |
| `drop` | 不要這個 commit |

改改看。上面的按鈕是真機錄過的清單，選了會顯示實際的雜湊值與輸出；自己排的組合只推算結構，新雜湊值無法事先知道，就寫「新的雜湊值」。

<ac-widget src="./widgets/todo.js" height="560" title="rebase -i 待辦清單：改動作、調順序，再執行">

互動元件載入失敗時的文字版（都是真機結果，見下方實跑紀錄）：原樣執行，三個雜湊值不變；把 `643c810 修正錯字` 移到第 2 行並改成 `fixup`，剩兩個 commit：`b393884 新增集點卡說明`（內容已經是「一點」）與 `4894f61 集點卡兌換規則`；只對調後兩行，`8f3e364` 照舊、後兩個變成 `5147efe`、`1cfd7a0`；第一行就寫 `squash` 或 `fixup`，Git 回 `error: cannot 'squash' without a previous commit` 不開始。把建立 loyalty.txt 的第 1 個 commit `drop` 掉或排到後面，後面的 commit 會因為檔案不存在而停在衝突。

</ac-widget>

<ac-reveal prompt="清單改成 `pick 8f3e364`、`pick 643c810`、`pick fb42cee`（只對調後兩行）。第一個 commit 的雜湊值會變嗎？">

不會。重做 `pick` 時，如果那個 commit 的 parent 剛好就是目前的位置，Git 直接沿用它，所以輸出從 `Rebasing (2/3)` 開始。第一行沒動，`8f3e364` 照舊；從第一個被改動的位置起，後面全部是新的 commit。

<ac-run src="./runs/rebase-i.json" step="6-8"></ac-run>

</ac-reveal>

把錯字併回第 1 個 commit 的實跑。待辦清單用 `GIT_SEQUENCE_EDITOR` 指定的「編輯器」（這裡是 `cp`）換成事先寫好的版本，效果等於在編輯器裡改好存檔：

<ac-run src="./runs/rebase-i.json" step="3-5"></ac-run>

第一行不能是 `squash` 或 `fixup`：它們要併進「上一個 commit」，第一行前面沒有。Git 會拒絕開始，用 `git rebase --abort` 退出即可：

<ac-run src="./runs/rebase-i.json" step="12-14"></ac-run>

`rebase -i` 一樣是產生新 commit，所以下面的黃金守則同樣適用：只整理還沒推出去的 commit。

## rebase 途中的衝突

rebase 是一個一個重做 commit，所以衝突也可能發生在其中任何一個。遇到時 rebase 會暫停，等你解完再繼續：

<ac-terminal src="./runs/rebase-conflict.json" rows="16">
</ac-terminal>

和合併衝突的差別：

| | 合併衝突 | rebase 衝突 |
|---|---|---|
| 解完之後 | `git add` → `git commit` | `git add` → `git rebase --continue` |
| 放棄 | `git merge --abort` | `git rebase --abort`（回到 rebase 前） |
| 跳過這個 commit | （無） | `git rebase --skip` |
| `HEAD` 那一段是 | 你的分支 | **新起點那一側**（main 加上已重做的 commit） |

<ac-callout type="pitfall" title="rebase 時 ours 和 theirs 是反過來的">

看第 5 步的標記：`<<<<<<< HEAD` 底下是 main 的「卡布奇諾（可換燕麥奶） 85」，你自己分支的修改反而在 `>>>>>>> 2e3cb41` 那一段。因為 rebase 是站在新起點上，把你的 commit 一個個「合併進來」。這時用 `git checkout --ours` 拿到的是 main 那一側，不是你的。

</ac-callout>

### 自己驗證：同一組衝突，merge 與 rebase 各做一次

為了把兩種情況放在一起比，另開一個乾淨的 `ot` repo 重現同一組內容：base「卡布奇諾 85」、main「卡布奇諾（可換燕麥奶） 85」、drinks「卡布奇諾 90」，一樣用 zdiff3。在 drinks 上先 `git merge main`、`--abort` 之後再 `git rebase main`，每次都試 `--ours` 與 `--theirs`。雜湊值和上面的 cafe repo 不同。先回答，再看真機的檔案：

<ac-widget src="./widgets/oursTheirs.js" height="480" title="衝突標記的 HEAD 是誰？merge 與 rebase 對照">

互動元件載入失敗時的文字版（取自 `runs/ours-theirs-both.json`）：在 drinks 上 `git merge main`，`<<<<<<< HEAD` 段是 drinks 的「卡布奇諾 90」，`>>>>>>> main` 段是 main 的「卡布奇諾（可換燕麥奶） 85」，`git checkout --ours` 拿到「卡布奇諾 90」。改成 `git rebase main`，兩段對調：HEAD 段是 main 的「卡布奇諾（可換燕麥奶） 85」，你的「卡布奇諾 90」在 `>>>>>>> 507cf2c (卡布奇諾漲到 90 元)` 段；`--ours` 拿到 main 的版本，`--theirs` 才是你的。

</ac-widget>

<ac-reveal prompt="rebase 卡在這個衝突，你確定要保留自己 drinks 的「卡布奇諾 90」。該用 `--ours` 還是 `--theirs`？">

`--theirs`。`--ours` 永遠是 HEAD 那一側，rebase 時 HEAD 是新起點（main），正在重做的你的 commit 才是 theirs。拿到之後照常 `git add menu.txt`、`git rebase --continue`。

<ac-run src="./runs/ours-theirs-both.json" step="10-11"></ac-run>

</ac-reveal>

## 黃金守則：別人也在用的分支，不要 rebase

rebase 換掉了雜湊值。如果舊的 commit 已經推上遠端、同事也在上面接著做，他手上的歷史就和你的對不起來了。下面用一個本機的 bare repo 當作 GitHub，重現 Mei 和同事 Bob 的情況：

<ac-flow title="Mei rebase 了已經推出去的 menu-v2">
<script type="application/json">
{
  "actors": [{ "id": "mei", "label": "Mei" }, { "id": "remote", "label": "遠端" }, { "id": "bob", "label": "Bob" }],
  "messages": [
    { "from": "mei", "to": "remote", "label": "push menu-v2（2e5fb82）", "note": "Mei 推出 menu-v2 的第一個 commit。" },
    { "from": "remote", "to": "bob", "label": "clone", "kind": "res", "note": "Bob 複製下來，在 menu-v2 上接著 commit（4aca15a），還沒推。" },
    { "from": "mei", "to": "mei", "label": "rebase main", "note": "Mei 想跟上 main，rebase 之後 2e5fb82 變成新的 00d03fc。" },
    { "from": "mei", "to": "remote", "label": "push", "kind": "err", "note": "被拒絕：遠端的 2e5fb82 不是 00d03fc 的祖先（non-fast-forward）。" },
    { "from": "mei", "to": "remote", "label": "push --force-with-lease", "note": "強制改寫遠端的 menu-v2。" },
    { "from": "remote", "to": "bob", "label": "pull", "kind": "err", "note": "Bob 的 4aca15a 建立在舊的 2e5fb82 上，和遠端分岔了。用 merge 拉，同一份修改會出現兩次。" }
  ]
}
</script>
</ac-flow>

時序圖只畫了訊息。下面把三邊各自的 commit 圖並排：按「下一步」，最後一步選 Bob 怎麼拉。再切到情境二，看 Bob **先推了** commit 時，`--force-with-lease` 和 `--force` 對遠端做了什麼（另開的 lease repo 實跑，雜湊值和情境一不同）。

<ac-widget src="./widgets/shared.js" height="900" title="Mei、遠端、Bob 三方的 commit 圖">

互動元件載入失敗時的文字版。情境一（`runs/shared-rebase.json`）：Mei 推出 `2e5fb82`，Bob 在上面 commit `4aca15a`；Mei rebase 成 `00d03fc` 並強制推，遠端的 `2e5fb82` 就沒有分支指向了。Bob 用 `git pull`（merge）會同時留著 `2e5fb82` 與 `00d03fc` 兩個「新增季節限定公告」，再多一個合併 commit `b7d917d`；用 `git pull --rebase` 則是一直線 `0fa7291` → `00d03fc` → `553f5f9` → `48fe2b8`。情境二（`runs/force-lease.json`）：Bob 先推了 `818a9e6`，Mei 沒有 fetch。`--force-with-lease` 被拒絕（`stale info`），遠端還是 `818a9e6`；`--force` 成功，遠端的 menu-v2 變成 `f4aa8c3`，Bob 的 commit 不在遠端的分支上了。

</ac-widget>

<ac-reveal prompt="情境二裡 Mei 沒有 fetch，`--force-with-lease` 怎麼知道遠端被 Bob 動過？">

它拿 Mei 本機的 `origin/menu-v2`（她上次看到的 `8abbe57`）和遠端實際的 `818a9e6` 比，不一樣就拒絕。反過來說，如果 Mei 先 `git fetch`，`origin/menu-v2` 會更新成 `818a9e6`，這時 `--force-with-lease` 就會通過、照樣蓋掉 Bob 的 commit——fetch 之後要先看 `git log origin/menu-v2` 再決定。

<ac-run src="./runs/force-lease.json" step="4-6"></ac-run>

</ac-reveal>

回到情境一的完整實跑：

<ac-terminal src="./runs/shared-rebase.json" rows="18">
</ac-terminal>

關鍵在第 10 步：Bob 的歷史裡「新增季節限定公告」出現了**兩次**——`2e5fb82` 是 rebase 前的舊版，`00d03fc` 是 rebase 後的新版，內容一樣、雜湊值不同。如果 Bob 接著推上去，這兩份就永遠留在團隊的歷史裡。

第 11～13 步是補救：撤回那次合併，改用 `git pull --rebase`。Git 認出舊的 `2e5fb82` 已經被改寫，只把 Bob 自己的 commit 接到新版後面，歷史又恢復一直線。

<ac-callout type="danger" title="--force 會蓋掉別人的 commit">

`git push --force` 不管遠端現在是什麼，直接蓋掉。如果 Bob 在你 rebase 期間先推了 commit，那個 commit 就從遠端消失了（上面互動的情境二）。`--force-with-lease` 會先確認「遠端還是我上次看到的樣子」才覆寫，被別人更新過就拒絕。真的要強制推，一律用 `--force-with-lease`。

</ac-callout>

## 怎麼選

| 情況 | 建議 |
|---|---|
| 自己的分支還沒推出去，想跟上最新的 main | `git rebase main`：歷史乾淨，沒人受影響 |
| 拉遠端更新，而本地有還沒推的 commit | `git pull --rebase`：不會產生「Merge branch 'main' of …」這種無意義的合併 commit |
| 分支已經推上去，而且有別人基於它工作 | 用 `git merge` 整合，不要 rebase |
| 功能完成、要整合進 main | 看團隊慣例：`--no-ff` 合併保留「一個功能一個泡泡」，或先 rebase 再 fast-forward 得到一直線 |

<ac-reveal prompt="Bob 每次 `git pull` 都要打 `--rebase` 很麻煩。第 8 步的提示裡給了什麼設定？">

`git config pull.rebase true`（加 `--global` 套用到所有 repo）。設定後 `git pull` 預設就用 rebase 的方式整合，不會再出現 `Need to specify how to reconcile divergent branches.`。

<ac-run src="./runs/shared-rebase.json" step="8"></ac-run>

</ac-reveal>

## 小測驗

<ac-quiz id="rebase-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "rebase 之後，commit 的訊息不變，雜湊值為什麼會變？", "options": ["Git 會隨機重新產生雜湊值", "雜湊值包含 parent，rebase 換了 parent", "rebase 會改寫 commit 訊息再改回來"], "answer": 1, "explain": "commit 的雜湊值由內容、parent、作者、時間等一起算出；parent 換了，雜湊值就不同。"},
  {"type": "single", "q": "rebase 之後，原本的舊 commit 怎麼了？", "options": ["立刻被刪除", "還在，只是沒有分支指向它", "被併進新的 commit 裡"], "answer": 1, "explain": "實跑第 8 步：`git cat-file -t` 仍是 `commit`，包含它的分支數是 0。第 6 單元會用 reflog 找回它。"},
  {"type": "order", "q": "rebase 途中遇到衝突，正確的處理順序：", "items": ["看 `git status` 卡在哪個 commit", "編輯檔案、刪掉衝突標記", "`git add 檔案`", "`git rebase --continue`"], "explain": "rebase 衝突解完不是 commit，而是 `--continue` 讓它繼續重做剩下的 commit。"},
  {"type": "multi", "q": "哪些情況**不適合** rebase？", "options": ["自己的分支、還沒推出去", "已推上遠端、同事在上面接著開發的分支", "團隊共用的 main", "拉遠端更新時本地有未推的 commit"], "answer": [1, 2], "explain": "rebase 換雜湊值，會讓已經拿到舊 commit 的人歷史分岔、出現重複的 commit。"},
  {"type": "single", "q": "真的必須強制推送時，比較安全的是？", "options": ["`git push --force`", "`git push --force-with-lease`", "先 `git branch -D` 再推"], "answer": 1, "explain": "`--force-with-lease` 在遠端被別人更新過時會拒絕，不會默默蓋掉別人的 commit。"}
]}
</script>
</ac-quiz>

<ac-quiz id="rebase-quiz-2" title="小測驗（二）：ours／theirs、強制推、rebase -i">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "在 drinks 上 `git rebase main` 卡在衝突，執行 `git checkout --ours menu.txt` 會拿到哪一邊的內容？", "options": ["drinks（你正在重做的 commit）", "main（rebase 的新起點）", "合併前的共同祖先"], "answer": 1, "explain": "`--ours` 是 HEAD 那一側。rebase 時 HEAD 站在 main（加上已重做的 commit），所以拿到「卡布奇諾（可換燕麥奶） 85」；要你自己的版本用 `--theirs`。merge 時則反過來。"},
  {"type": "single", "q": "Bob 已經推了 `818a9e6` 到 menu-v2，Mei 沒有 fetch 就 rebase，然後執行 `git push --force-with-lease`。結果是？", "options": ["成功，遠端 menu-v2 變成 Mei 的版本", "被拒絕（stale info），遠端仍有 Bob 的 commit", "Git 自動把 Bob 的 commit 合併進 Mei 的版本再推"], "answer": 1, "explain": "Mei 記得的 `origin/menu-v2` 是 `8abbe57`，遠端實際是 `818a9e6`，不一致就拒絕。換成 `--force` 才會蓋掉。"},
  {"type": "single", "q": "對下面的待辦清單執行 `git rebase -i main`，之後 `git log --oneline main..` 會看到什麼？", "code": "pick 8f3e364 新增集點卡說明\nfixup 643c810 修正錯字\npick fb42cee 集點卡兌換規則", "options": ["三個 commit，雜湊值不變", "兩個 commit：「新增集點卡說明」和「集點卡兌換規則」，雜湊值都是新的", "兩個 commit：「新增集點卡說明」沿用 `8f3e364`，只有「集點卡兌換規則」是新的", "兩個 commit，其中一個的訊息是「修正錯字」"], "answer": 1, "explain": "`fixup` 把「修正錯字」併進第 1 個 commit、丟掉自己的訊息；第 1 個內容變了，雜湊值就變（實跑是 `b393884`），排在它後面的也全部重做（`4894f61`）。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="rebase-practice" title="在自己的電腦做一次">

- [ ] 在 cafe repo 開分支 commit 兩次，main 也 commit 一次，記下分支上兩個 commit 的雜湊值（`git log --oneline main..分支`）。
- [ ] 切到分支執行 `git rebase main`，應該看到 `Successfully rebased and updated refs/heads/分支名`。
- [ ] 再看 `git log --oneline main..分支`：訊息一樣，雜湊值不同。
- [ ] `git switch main && git merge 分支`，輸出應該是 `Fast-forward`。
- [ ] 製造一次 rebase 衝突，解完用 `git add` 加 `git rebase --continue` 完成；再製造一次，改用 `git rebase --abort`，確認回到 rebase 前。
- [ ] 執行 `git config --global pull.rebase true`，之後 `git pull` 預設用 rebase 整合。

</ac-checklist>

## 小結

- rebase 把 commit 複製到新起點，歷史變一直線；新 commit 雜湊值不同，舊的還在但沒有分支指向。`git rebase -i` 用同一套機制整理 commit，從第一個被改動的位置起全部是新雜湊值。
- rebase 衝突用 `add` ＋ `--continue`，放棄用 `--abort`；過程中 HEAD 那一側是新起點，不是你的分支。
- 只 rebase 還沒分享出去的 commit；拉更新用 `git pull --rebase`，強制推用 `--force-with-lease`。下一單元：[reset 與 revert](../reset-revert/)，學怎麼撤銷 commit。
