# git-branching 製作筆記

## 受眾與先備
- 會 `git add`、`git commit`，用過 `git log`；不需要會分支。語氣給台灣讀者，指令與輸出照實。
- 整門課跟著同一個「小巷咖啡」菜單 repo（`/work/cafe`）走：menu.txt 一行一個品項，衝突、合併都好讀。第 6 單元另開乾淨的 `rescue` repo，讓 reflog 輸出短而好讀（cafe 的 reflog 很長，而且含有錄製時為重錄而做的隱藏 reset，不要在教材裡顯示 cafe 的 reflog）。

## 課綱（6 單元，兩章）
1. `why-branches` 為什麼需要分支：分支＝41 位元組的指標檔、HEAD、switch、改到一半切分支的坑（stash）。
2. `fast-forward` fast-forward 與三方合併：merge-base、合併 commit 兩個 parent、`--no-ff`／`--ff-only`、`branch -d`。
3. `conflicts` 解衝突：哪些情況會衝突（五種案例真機比對）、標記怎麼讀、add→commit、`--ours/--theirs`、`--abort`、zdiff3、殘留標記的坑。
4. `rebase` rebase 與 merge 怎麼選：rebase＝複製 commit、rebase 衝突（ours/theirs 反轉）、改寫已分享分支的後果（bare repo 模擬兩人協作）、`--force-with-lease`、`pull --rebase`。
5. `reset-revert` reset 三模式（三棵樹）、revert、revert 合併要 `-m 1`、revert 合併後無法再合併。
6. `reflog` reset 過頭、誤刪分支、rebase 後悔、ORIG_HEAD、reflog 極限與 `fsck --lost-found`。

## 實跑環境
- `sbx up g --image alpine:3.22`（Alpine 3.22.8），`apk add git` → **git 2.49.1**。所有 runs 的 `env.tools.git` 都已記錄。
- 容器內全域設定（未錄製）：`core.pager cat`（`--tty` 錄製時避免進入 less）。教材裡錄製到的設定：`user.name Mei`、`user.email mei@example.com`、`init.defaultBranch main`（why-branches/setup.json）、`merge.conflictStyle zdiff3`（conflicts/abort-zdiff3.json 第 5 步之後的單元都受影響）。
- 一律 `sbx exec --tty`，保留 git 的彩色輸出；`--note=` 要用等號形式（note 以 `--` 開頭時會被當成選項）。
- 錄製順序就是單元順序，同一個 cafe repo 一路接下去；**重錄任何一段都會讓之後所有雜湊值改變**，連帶要改：各單元 `unit.md` 內文引用的雜湊值、gitsim 設定裡的 `hashes`（用 `git log --all --format='%H %s'` 取完整雜湊）。
- rebase/shared-rebase.json 第一次錄成 add/add 衝突（Bob 改的檔案和 Mei 新增的是同一個），已改成 Bob 改 menu.txt 後重錄。
- conflicts 的五種案例用 `assets/merge-lab.tar.gz`（`lab/try-merge.sh`＋`lab/cases/*/{base,ours,theirs}.txt`），在容器裡打包；腳本內固定 `-c merge.conflictStyle=merge`，所以和全域 zdiff3 無關。`leftover.json`、`ours-theirs.json` 在 `/tmp/<案例>` 的衝突狀態上接著錄。

## 互動設計
- `widgets/gitsim.js`（why-branches、fast-forward、rebase、reset-revert、reflog 五份**內容完全相同**；改一份後用 `cp` 同步，`md5sum units/*/widgets/gitsim.js` 檢查）。
  - 只模擬 commit 圖與指標（commit、branch、switch/checkout、merge 含 --no-ff/--ff-only、rebase、reset、revert 含 -m、cherry-pick、reflog、log、status），不模擬檔案，所以合併不衝突。
  - 輸出字串照 git 2.49.1 的實際格式（`Updating a..b`／`Fast-forward`、`Merge made by the 'ort' strategy.`、reflog 的 `checkout: moving from …`、`rebase (start|pick|finish)`、revert 兩次變 `Reapply "…"` 等都對照過實跑）。
  - 設定在 `<ac-widget>` 內嵌 JSON：`init`、`guide`（導覽，對應實跑的指令順序）、`chips`、`panels`（`refs`／`reflog`）、`hashes`（讓模擬雜湊值等於實跑雜湊值；同訊息出現多次用陣列，例如 rebase 前後）、`split`（並排兩個模擬器：rebase、reset-revert 單元）。
  - 沒有分支指向的 commit 以虛線淡色顯示（可切換），是 rebase／reset／reflog 三個單元的核心視覺。
  - 讀者的操作記在 localStorage（`history` 重放），復原用快照。
- `conflicts/widgets/merge3.js`：以行為單位的 diff3（LCS 對齊＋穩定行＋zealous 修剪），五個預設案例在頁面上與 `runs/cases.json` 的真機結果逐字比對並顯示「一致」；下方「解衝突練習」可逐處選 ours／theirs／兩者，最後的檔案可直接編輯並偵測殘留標記。已知限制：重複行很多時 LCS 對齊可能和 git（Myers＋xdl_merge）不同，畫面上有說明。
- `reset-revert/widgets/trees.js`：HEAD／暫存區／工作目錄三欄，三種 reset 的結果與 `git status --short` 兩欄；「工作目錄有未 commit 修改」的 MM／ M／清空結果另外在沙盒驗證過（未錄製成 run，僅推算顯示）。
- 其他共用元件：ac-steps（三方合併逐行、rebase 逐步）、ac-flow（Mei／遠端／Bob）、ac-diagram（合併中的狀態）、ac-playground cases（五種衝突案例）、各單元 ac-quiz／ac-checklist。

## 可以加深的方向
- `git rebase -i`（squash、reword、fixup、`--autosquash`）與 `git commit --amend`。
- `git cherry-pick`、`git stash` 的完整用法、`git switch --detach` 與 detached HEAD 的救援。
- 合併策略（`-X ours/theirs`、`ort` 的 rename 偵測）、`git rerere`、`git mergetool`／VS Code 解衝突。
- 團隊分支策略（GitHub Flow、trunk-based、release 分支）與 PR 的 merge／squash／rebase 三種按鈕對應的歷史形狀（gitsim 可直接加 squash 指令）。
