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
- `_shared/gitsim.js`（課程層級，**只有這一份**）；why-branches、fast-forward、rebase、reset-revert、reflog 的 `widgets/gitsim.js` 只是一行轉出 `export { mount, engine, _test } from '../../_shared/gitsim.js';`，所以 ffmatrix／ffjudge／shared／revertm／shift 照舊 `import { engine } from './gitsim.js'`。改模擬器只改 `_shared/` 那一份。
  - 只模擬 commit 圖與指標（commit、branch、switch/checkout、merge 含 --no-ff/--ff-only、rebase、reset、revert 含 -m、cherry-pick、reflog、log、status），不模擬檔案，所以合併不衝突。
  - 輸出字串照 git 2.49.1 的實際格式（`Updating a..b`／`Fast-forward`、`Merge made by the 'ort' strategy.`、reflog 的 `checkout: moving from …`、`rebase (start|pick|finish)`、revert 兩次變 `Reapply "…"` 等都對照過實跑）。
  - 設定在 `<ac-widget>` 內嵌 JSON：`init`、`guide`（導覽，對應實跑的指令順序）、`chips`、`panels`（`refs`／`reflog`）、`hashes`（讓模擬雜湊值等於實跑雜湊值；同訊息出現多次用陣列，例如 rebase 前後）、`split`（並排兩個模擬器：rebase、reset-revert 單元）。
  - 沒有分支指向的 commit 以虛線淡色顯示（可切換），是 rebase／reset／reflog 三個單元的核心視覺。
  - 讀者的操作記在 localStorage（`history` 重放），復原用快照。
- `conflicts/widgets/merge3.js`：以行為單位的 diff3（LCS 對齊＋穩定行＋zealous 修剪），五個預設案例在頁面上與 `runs/cases.json` 的真機結果逐字比對並顯示「一致」；下方「解衝突練習」可逐處選 ours／theirs／兩者，最後的檔案可直接編輯並偵測殘留標記。已知限制：重複行很多時 LCS 對齊可能和 git（Myers＋xdl_merge）不同，畫面上有說明。
- `reset-revert/widgets/trees.js`：HEAD／暫存區／工作目錄三欄，三種 reset 的結果與 `git status --short` 兩欄；「工作目錄有未 commit 修改」的 MM／ M／清空結果另外在沙盒驗證過（未錄製成 run，僅推算顯示）。
- 其他共用元件：ac-steps（三方合併逐行、rebase 逐步）、ac-flow（Mei／遠端／Bob）、ac-diagram（合併中的狀態）、ac-playground cases（五種衝突案例）、各單元 ac-quiz／ac-checklist。

## 2026-12-11 加深（自動精進第 1 輪：reflog、rebase）
依審稿意見（reflog 83、rebase 84 分）補互動，其他單元只動了 gitsim.js 的匯出。
- `gitsim.js` 檔尾新增 `export const engine = { CSS, emptyState, run, resolve, reachable, isAncestor, headId, drawGraph, short }`（只增不改，五份仍相同），讓同單元的新 widget 重用模型與繪圖。
- reflog 單元：
  - `widgets/shift.js`「HEAD@{n} 的編號會跑掉」挑戰：停在 reset --hard HEAD~2 之後，讀者先多做 switch／commit，黃框即時顯示 `HEAD@{1}` 指向哪裡，再從 reflog 選一筆救；選錯會說救回的是哪個 commit，可取消重選、可要提示。不在 main 時拒絕並解釋（再 switch 又會推一格）。狀態鍵 `shift`。
  - `widgets/expire.js` reflog 過期與 gc：滑桿「再過幾天才 gc」、可選先建 spring 分支、`--prune=now`／預設 gc（2 週寬限）；先猜兩個試做 commit 的命運再執行。規則：條目的前後 commit 任一走不到 → 30 天，否則 90 天（實跑證實 6 週前的 `reset: moving to HEAD~1` 因 old 走不到而被清）。滑桿 0＋prune=now 時與 `runs/gc-expire.json` 第 6、7 步逐項比對並顯示一致。狀態鍵 `cfg`。
  - 新實跑：`gc-expire.json`（用 `GIT_COMMITTER_DATE` 把 reflog 時間放回 120／45／10 天前，`git gc --prune=now` 後冬季限定 `ffa18ac` 被刪、春季 `760a12d` 保住；腳本 `make-history.sh` 在第 1 步 cat 出來）、`shift.json`（多做三步後 `HEAD@{1}` 救錯、改用雜湊值救回）、`rebase-headlog.json`（一次 rebase 在 HEAD reflog 留 4 筆，`experiment@{1}` 與 ORIG_HEAD 才是 rebase 前）。三份都在新的小 repo 錄，雜湊值與 rescue repo 不同。
  - 每個情境前加 `ac-reveal`；新測驗 `reflog-match`（配對＋2 題單選）放在速查表前，速查表保留並加一列。原 `reflog-quiz`、`reflog-practice` 未動。
- rebase 單元（子代理製作）：
  - `widgets/oursTheirs.js`：merge／rebase／並排三種模式，先答「HEAD 段是 drinks 嗎」「--ours 拿到哪行」再揭曉，內容取自 `runs/ours-theirs-both.json`（另開 `ot` repo，12 步）。
  - `widgets/shared.js`：Mei／遠端／Bob 三張 commit 圖（engine 繪圖）＋ stepper；最後一步選 `pull` 或 `pull --rebase`；情境二 `--force-with-lease`（stale info 被拒）vs `--force`（Bob 的 818a9e6 消失），用 `runs/force-lease.json`（8 步）。Bob 的 pull --rebase 在模型裡以 reset＋cherry-pick 呈現（engine 不會跳過已改寫的 commit），結果與實跑第 13 步一致。
  - `widgets/todo.js`：可編輯的 rebase -i 待辦清單（select 改動作、上下移），六組錄過的清單顯示真實雜湊與輸出，其他組合只顯示結構、標「新的雜湊值」；`runs/rebase-i.json`（16 步，另開 `ri` repo）。
  - 新測驗 `rebase-quiz-2`；原 `rebase-quiz`、`rebase-practice` 未動。

## 2026-12-11 加深（自動精進第 2 輪：fast-forward、reset-revert）
依審稿意見（兩單元各 83 分）補「先預測再驗證」的互動；其他單元只動了 gitsim.js（五份仍相同）。
- `gitsim.js`：`intro` 改用 `inlineMd` 渲染（原本反引號直接露出）。
- 新實跑都在 alpine:3.22、git 2.49.1 的新小 repo 錄（雜湊值與 cafe 不同），建 repo 的腳本在各紀錄第 1 步 `cat` 出來；`merge` 用 `--exec-env GIT_MERGE_AUTOEDIT=no` 免開編輯器，並以固定的 `GIT_AUTHOR_DATE`／`GIT_COMMITTER_DATE` 讓雜湊值可重現。每一格／每條路徑都從 `cp -r` 的副本開始（複製未錄製）。
- fast-forward 單元：
  - `runs/ff-matrix.json`（14 步）：ff（main 沒動）／div（main 也動）兩個起點 × merge、--no-ff、--ff-only，每格一步 merge＋一步 `log --graph`（第 3–14 步）。div 的 merge 與 --no-ff 雜湊值都是 `7a3211b`（內容、parent、時間都一樣）。
  - `widgets/ffmatrix.js` 預測矩陣：選情境、選指令、先選「移動標籤／合併 commit／拒絕」再揭曉；合併前後兩張 engine 圖＋實跑輸出；做過的格子填進 2×3 表（點格子可跳過去）。狀態鍵 `matrix`。原本的表改放進 `ac-reveal` 當對照答案。
  - `runs/judge.json`（5 步）：`merge-base` 與 `merge-base --is-ancestor` 在兩種情境的結果，第 5 步 promo 已是 main 祖先 → `Already up to date.`。
  - `widgets/ffjudge.js`「這次會 fast-forward 嗎？」：依種子隨機長圖（前兩題固定是一般快轉與分岔各一，之後加入「早已合併」與「對方先 merge 過 main」兩種易錯題），讀者點 merge base、答「main 是祖先嗎」、選結果；檢查後從對方分支沿 parent 畫往回走的箭頭，main 的 commit 用綠圈（走得到）或紅虛線圈（走不到）。狀態鍵 `judge`（種子、題號、分數）。
- reset-revert 單元：
  - 模式表改成 4 欄（分支／暫存區／工作目錄），「常見用途」移到表下清單（手機原本被截斷）。
  - `runs/reset-dirty.json`（5 步）：工作目錄有沒 add 的「黑糖拿鐵 99」時三種 reset 的真機結果（`MM`／` M`／清空），取代原本「推算、未錄製」。`trees.js` 按任一模式時在下方顯示對應實跑步驟（乾淨→reset-modes，有修改→reset-dirty）；正文加一題 ac-reveal。
  - `runs/revert-m.json`（10 步）：main 加草莓拿鐵、combo 加早餐套餐後合併；`git diff HEAD^1/HEAD^2`、-m 1 路徑（第 5–7 步）與 -m 2 路徑（rv2 副本，第 8–10 步），各含再合併（Already up to date）與 revert 那個 revert（Reapply）。
  - `widgets/revertm.js`：兩個 parent 與合併結果的 menu.txt 並排（行標出來自哪一邊），先選 -m 1／-m 2、預測撤掉哪一行再執行；之後可「再合併 combo」「revert 那個 revert」，圖與輸出跟著變。狀態鍵 `revertm`。
- 測驗 `fast-forward-quiz`、`reset-revert-quiz` 與兩份練習清單未動。

### 這一輪沒做的審稿意見
- reset-revert 的「reset --hard＋push --force vs revert＋push」三方圖（重用 rebase 的 shared.js 的 Mei／遠端／Bob）：還沒做。目前由 revert.json 的終端回放（push 被拒 → revert → 正常 push）呈現。

## 2026-12-11 修正（擁有者指定的三件事，其他內容未動）
- gitsim 搬到 `_shared/gitsim.js`（手冊 §6.5），五個單元改成一行轉出；行為不變（五頁用 Playwright 走完導覽、點 commit、輸入指令，1280 深色／390 淺色都正常，其他依賴 engine 的 widget 也都正常掛載）。
- gitsim 的 `title` 改用 `ctx.lib.inlineMd` 渲染（`intro`、`done`、導覽 `note` 前一輪已經是）；設定裡的文字欄位現在都支援行內 Markdown。
- reflog `shift.js`：commit 圓點原本有 role="button" 卻沒有反應。改成真的可以點（滑鼠或 Tab＋Enter／空白鍵）：圖上標出選取、下方說明框顯示它**現在**是 `HEAD@{幾}` 並列出對應的 reflog 行，reflog 清單裡同一行加左側色條；之後每做一個動作（或取消救援），會顯示「剛才是 HEAD@{n}，最上面多了／少了幾筆」。HEAD 從沒停過的 commit 會說明沒有 `HEAD@{n}`、只能用雜湊值。選取不存檔（`shift` 狀態鍵的格式沒變）。
- 已知：fast-forward 的 ffmatrix、rebase 的 shared、reset-revert 的 revertm 也用 `engine.drawGraph`，圓點同樣有 role="button"、可 Tab 到但點了沒反應（這次願望沒有要求改）。要修可以在 drawGraph 加一個選項讓它不輸出 role／tabindex，或照 shift.js 的做法接上點選。（→ 已在下一次修正處理）

## 2026-12-11 修正：ffmatrix、shared、revertm 的 commit 圓點（其他內容未動）
- 原因：三個 widget 早就把節點的 role／tabindex 拿掉了，但 `engine.CSS` 的 `.gs-node { cursor: pointer }` 讓每個圓點都有手指游標，看起來可以點。
  `_shared/gitsim.js` 改成 `.gs-node[role="button"] { cursor: pointer; }`：只有真的能點的圓點有手指游標（ffjudge 檢查後的圖也因此不再顯示手指）。
- 三個都判斷為「點了有教學意義」，改成真的可以點。共用工具 `_shared/commitpick.js`：`pickable(svg, {onPick, hint})`（role=button、tabindex=0、
  aria-pressed、滑鼠點與 Enter／空白鍵同一個處理、直徑 36px 的透明點擊範圍）、`markSel(container, id)`（只切 class，不重畫，焦點不會跑掉）、
  `facts(S, id)`（parent、指向的分支、包含它的分支、是否沒有分支指向）。選取都不存檔，原本的狀態鍵格式沒變。
  - ffmatrix：兩張圖一起標出選取；下方說明 parent、合併前／執行後在哪些分支的歷史裡。點合併前的 main 會說明「promo 的歷史裡有沒有它 → 能不能快轉」；
    點新的合併 commit 會標出第 1 個 parent（合併前的 main）與第 2 個（promo）；點 fast-forward 後 main 指到的 commit 會說明「標籤移過來、沒有新 commit」。
  - shared：三張圖一起標出同一個 commit；說明框移到點的那張圖下方（手機上三張圖疊起來），列出 parent（合併 commit 標第 1、第 2 個）
    與 Mei／遠端／Bob 各自的狀態（沒有這個 commit／在哪些分支的歷史裡／有但沒有分支指向／還沒 clone）；同訊息的另一個 commit（rebase 複製的）
    會並列兩邊的 parent，說明雜湊值為什麼不同。原本 svg 的 `aria-hidden` 拿掉（節點可以聚焦了）。
  - revertm：點合併 commit `533aa38` 看第 1、第 2 個 parent（對應 `-m 1`、`-m 2`）；點 Revert／Reapply 看它撤掉／加回哪一行（引用 revert-m.json 的
    `1 file changed, 1 deletion(-)`／`1 insertion(+)`）；revert 之後點 `d0788af` 會說明它仍在 main 的歷史裡，所以再合併是 `Already up to date.`。
- 驗證：Playwright 在 390／1280 × 淺／深色各跑一次：圓點 role=button、tabindex=0、手指游標；滑鼠點、Enter、Tab 到下一個再按空白鍵都會更新說明框、
  aria-pressed 正確、焦點留在圓點上、空白鍵不捲頁；沒有橫向捲動、沒有主控台錯誤。另外確認 why-branches 等五個 gitsim、ffjudge、shift 的圓點照舊可點。

## 可以加深的方向
- `git commit --fixup` ＋ `git rebase -i --autosquash`、`git commit --amend`（rebase -i 的基本動作已在 rebase 單元）。
- 審稿其他單元的待辦：改到一半切分支何時被擋的互動、gitsim 不模擬檔案（不會衝突）、reset+force 與 revert 對 Bob 的影響（三方圖）。
- `git cherry-pick`、`git stash` 的完整用法、`git switch --detach` 與 detached HEAD 的救援。
- 合併策略（`-X ours/theirs`、`ort` 的 rename 偵測）、`git rerere`、`git mergetool`／VS Code 解衝突。
- 團隊分支策略（GitHub Flow、trunk-based、release 分支）與 PR 的 merge／squash／rebase 三種按鈕對應的歷史形狀（gitsim 可直接加 squash 指令）。
