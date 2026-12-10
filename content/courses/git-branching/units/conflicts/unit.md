---
title: 解衝突
summary: 衝突不是 Git 壞掉，而是它停下來請你決定：看懂衝突標記、改出要的內容、git add、git commit；不想現在處理就 --abort。
duration: 20
objectives:
  - 判斷哪些修改會造成衝突：同一行、相鄰行、刪除對上修改
  - 看懂 `<<<<<<<`、`=======`、`>>>>>>>`，以及 zdiff3 多出來的 `|||||||` 段
  - 走完「改檔 → `git add` → `git commit`」，或用 `git merge --abort` 回到合併前
prereqs:
  - 完成[第 2 單元](../fast-forward/)：知道三方合併以共同祖先為基準
---

店長在 `latte-price` 分支把「拿鐵 85」改成「拿鐵 90」；同一時間，另一個人在 main 把同一行改成「拿鐵（熱／冰） 85」。合併時 Git 拿共同祖先一比：兩邊都改了這一行，而且改得不一樣。該聽誰的？Git 不猜，它停下來，把兩個版本都放進檔案，請你決定。這就是**衝突**（conflict）。

上一單元的規則還記得嗎：只有一邊改 → 用改的那邊；兩邊改成不同內容 → 衝突。但「同一處」到底多近才算？先用實驗台試，答案可能和你想的不一樣。

## 實驗台：什麼時候會衝突

選一個案例，或直接改三個框裡的內容。下方立刻顯示 `git merge` 之後的檔案；五個預設案例都和真的用 Git 跑出來的結果逐字比對過。

<ac-widget src="./widgets/merge3.js" height="760" title="三方合併實驗台">
<script type="application/json">
{"presets": [
  {"id": "far", "label": "改不相鄰的兩行", "step": 1,
   "base": "美式咖啡 60\n拿鐵 80\n卡布奇諾 85\n摩卡 90\n熱可可 70\n",
   "ours": "美式咖啡 65\n拿鐵 80\n卡布奇諾 85\n摩卡 90\n熱可可 70\n",
   "theirs": "美式咖啡 60\n拿鐵 80\n卡布奇諾 85\n摩卡 90\n熱可可 75\n"},
  {"id": "same-line", "label": "改同一行", "step": 2,
   "base": "美式咖啡 60\n拿鐵 80\n卡布奇諾 85\n摩卡 90\n熱可可 70\n",
   "ours": "美式咖啡 60\n拿鐵 85\n卡布奇諾 85\n摩卡 90\n熱可可 70\n",
   "theirs": "美式咖啡 60\n拿鐵 90\n卡布奇諾 85\n摩卡 90\n熱可可 70\n"},
  {"id": "adjacent", "label": "改相鄰兩行", "step": 3,
   "base": "美式咖啡 60\n拿鐵 80\n卡布奇諾 85\n摩卡 90\n熱可可 70\n",
   "ours": "美式咖啡 60\n拿鐵 85\n卡布奇諾 85\n摩卡 90\n熱可可 70\n",
   "theirs": "美式咖啡 60\n拿鐵 80\n卡布奇諾 90\n摩卡 90\n熱可可 70\n"},
  {"id": "identical", "label": "改得一模一樣", "step": 4,
   "base": "美式咖啡 60\n拿鐵 80\n卡布奇諾 85\n摩卡 90\n熱可可 70\n",
   "ours": "美式咖啡 60\n拿鐵 85\n卡布奇諾 85\n摩卡 90\n熱可可 70\n",
   "theirs": "美式咖啡 60\n拿鐵 85\n卡布奇諾 85\n摩卡 90\n熱可可 70\n"},
  {"id": "delete-modify", "label": "刪除對上修改", "step": 5,
   "base": "美式咖啡 60\n拿鐵 80\n卡布奇諾 85\n摩卡 90\n熱可可 70\n",
   "ours": "美式咖啡 60\n拿鐵 80\n卡布奇諾 85\n熱可可 70\n",
   "theirs": "美式咖啡 60\n拿鐵 80\n卡布奇諾 85\n摩卡 95\n熱可可 70\n"}
]}
</script>

實驗台載入失敗時的重點：兩邊改不相鄰的行會自動合併；改同一行、改**相鄰**的兩行、一邊刪除另一邊修改同一行，都會衝突；兩邊改得一模一樣則不衝突。下一節有這五種情況的真機實跑結果。

</ac-widget>

<ac-reveal prompt="「改相鄰兩行」：main 只改了拿鐵、theirs 只改了卡布奇諾，兩人改的根本不是同一行。為什麼還是衝突？">

Git 是一段一段比，不是一行一行各自獨立比。兩處修改中間沒有任何「兩邊都沒動」的行把它們隔開，Git 就把它們視為同一段修改，無法確定合在一起的順序與意思是否正確，於是交給你判斷。只要中間隔一行沒人改的（像「改不相鄰的兩行」），就能自動合併。

</ac-reveal>

## 真機驗證：五種情況

實驗台的結果都來自這支腳本：用 base 建立共同祖先，`theirs` 分支改成 theirs 的內容，main 改成 ours 的內容，再在 main 上 `git merge theirs`。切換案例看真的跑出來的輸出：

<ac-playground mode="cases" src="./runs/cases.json" title="sh try-merge.sh 案例" max-lines="40">

```sh title="try-merge.sh"
#!/bin/sh
# 用法：sh try-merge.sh <案例>
# cases/<案例>/ 裡有 base.txt、ours.txt、theirs.txt：
# 先用 base 做共同祖先，theirs 分支改成 theirs.txt，main 改成 ours.txt，再在 main 上 git merge theirs。
set -e
c="$PWD/cases/$1"
rm -rf "/tmp/$1" && git init -q "/tmp/$1" && cd "/tmp/$1"
cp "$c/base.txt" menu.txt && git add menu.txt && git commit -qm base
git switch -qc theirs && cp "$c/theirs.txt" menu.txt && git commit -qam theirs
git switch -q main && cp "$c/ours.txt" menu.txt && git commit -qam ours
echo "--- git diff base ours（我方的修改）"
git diff --no-color HEAD~1 HEAD | tail -n +6
echo "--- git diff base theirs（對方的修改）"
git diff --no-color HEAD~1 theirs | tail -n +6
echo "--- git merge theirs"
git -c merge.conflictStyle=merge merge --no-edit theirs || true
echo "--- 合併後的 menu.txt"
cat menu.txt
```

<script type="application/json">
{ "params": [{ "name": "case", "label": "案例", "values": [
    {"value": "far", "label": "改不相鄰的兩行"},
    {"value": "same-line", "label": "改同一行"},
    {"value": "adjacent", "label": "改相鄰兩行"},
    {"value": "identical", "label": "改得一模一樣"},
    {"value": "delete-modify", "label": "刪除對上修改"}] }],
  "cases": [
    { "when": {"case": "far"}, "step": 1 },
    { "when": {"case": "same-line"}, "step": 2 },
    { "when": {"case": "adjacent"}, "step": 3 },
    { "when": {"case": "identical"}, "step": 4 },
    { "when": {"case": "delete-modify"}, "step": 5 }] }
</script>

</ac-playground>

腳本最後用 `|| true` 讓它在衝突時繼續印出檔案，所以每一步的結束碼都是 0；真正的 `git merge` 遇到衝突會回傳 1（下一節的實跑第 3 步）。想自己跑，下載 [merge-lab.tar.gz](./assets/merge-lab.tar.gz)，解開後在 `lab/` 裡執行 `sh try-merge.sh same-line`（腳本假設預設分支叫 main，第 1 單元設定過 `init.defaultBranch`）。

## 解一次真的衝突

回到咖啡店的 repo。按播放，看衝突從發生到解完的完整過程：

<ac-terminal src="./runs/conflict.json" rows="16">
</ac-terminal>

### 衝突標記怎麼讀

第 5 步 `cat menu.txt` 的內容：

<ac-run src="./runs/conflict.json" step="5"></ac-run>

| 區段 | 意思 |
|---|---|
| `<<<<<<< HEAD` 到 `=======` | 我方：目前所在分支（main）的版本 |
| `=======` 到 `>>>>>>> latte-price` | 對方：要合併進來的分支的版本 |
| 標記以外的行 | 已經自動合併好的部分，不用管 |

解衝突就是：把這一段改成你要的最終內容，並**刪掉三行標記**。可以選一邊、兩邊都留、或寫出全新的內容——這裡兩個修改的意思都要保留，所以寫成「拿鐵（熱／冰） 90」（第 7 步）。然後 `git add` 告訴 Git「這個檔案解完了」，最後 `git commit` 完成合併 commit。

<ac-diagram title="合併中的幾個狀態" layout="lr">
<script type="application/json">
{
  "nodes": [
    { "id": "before", "label": "合併前", "sub": "工作目錄乾淨", "kind": "box", "detail": "在 main 上，準備執行 `git merge latte-price`。" },
    { "id": "conflict", "label": "合併中：有衝突", "sub": "UU menu.txt", "kind": "box", "detail": "`git status` 顯示 `You have unmerged paths.`，檔案裡有衝突標記。這時不能切分支、也不能 commit。" },
    { "id": "resolved", "label": "合併中：已解完", "sub": "All conflicts fixed", "kind": "box", "detail": "改好檔案並 `git add` 之後，`git status` 顯示 `All conflicts fixed but you are still merging.`" },
    { "id": "done", "label": "合併完成", "sub": "兩個 parent", "kind": "box", "detail": "`git commit` 產生合併 commit，和自動合併的結果一樣有兩個 parent。" }
  ],
  "edges": [
    { "from": "before", "to": "conflict", "label": "git merge" },
    { "from": "conflict", "to": "resolved", "label": "改檔＋add" },
    { "from": "resolved", "to": "done", "label": "git commit" },
    { "from": "conflict", "to": "before", "label": "--abort", "dashed": true }
  ],
  "steps": [
    { "title": "撞上衝突", "text": "`git merge` 自動合併失敗，停在合併中（結束碼 1）。", "edges": ["before->conflict"] },
    { "title": "解完、標記為已解決", "text": "把檔案改成最終內容、刪掉標記，再 `git add menu.txt`。", "edges": ["conflict->resolved"] },
    { "title": "完成合併", "text": "`git commit`（可加 `--no-edit` 沿用預設訊息）。", "edges": ["resolved->done"] },
    { "title": "或者：放棄", "text": "`git merge --abort` 回到合併前，像什麼都沒發生。", "edges": ["conflict->before"] }
  ]
}
</script>
</ac-diagram>

## 一次選一整邊：`--ours`、`--theirs`

如果整個檔案就是要用某一邊的版本（例如設定檔、自動產生的檔案），不必手動刪標記：

<ac-run src="./runs/ours-theirs.json"></ac-run>

注意 `--ours` 和 `--theirs` 是對**整個檔案**生效，連自動合併好的部分也一起換掉。選錯了，第 4 步的 `git checkout -m` 能把衝突標記還原回來重新選。

## 不想現在處理：`--abort`，以及更好讀的 zdiff3

合併到一半發現衝突很多、想先問清楚再說？`git merge --abort` 會回到合併前的狀態。下面這段還示範了另一種衝突樣式 **zdiff3**：多顯示一段 `|||||||`，是共同祖先的版本，讓你看出「兩邊各自從什麼改成什麼」：

<ac-terminal src="./runs/abort-zdiff3.json" rows="16">
</ac-terminal>

第 6 步的 `||||||| 8e70569` 段是空的：共同祖先在這個位置什麼都沒有，表示熱可可和桂花拿鐵都是新加的，通常兩行都留就對了。若共同祖先段有內容（像實驗台的「改同一行」勾選 zdiff3 時顯示的「拿鐵 80」），就能看出兩邊分別把 80 改成了什麼。

<ac-callout type="tip" title="建議打開 zdiff3">

`git config --global merge.conflictStyle zdiff3`（Git 2.35 起支援）。多出來的祖先段能幫你判斷該怎麼合，尤其是兩邊改動都很長的時候。之後的單元都用這個設定。

</ac-callout>

## 常見的坑：標記沒刪乾淨就 commit

Git 不會檢查你有沒有刪掉衝突標記。`git add` 只是「我說解完了」，Git 就相信你：

<ac-run src="./runs/leftover.json"></ac-run>

<ac-callout type="pitfall" title="把衝突標記 commit 進去">

第 3 步的 `grep -c` 印出 `1`：`<<<<<<<` 被 commit 進歷史了。add 之前先跑 `git diff --check`（第 2 步：有殘留標記時會列出行號，並以非 0 結束碼結束），或用 `grep -n '^[<=>|]\{7\}' 檔名` 找一下。

</ac-callout>

## 小測驗

<ac-quiz id="conflicts-quiz">
<script type="application/json">
{"questions": [
  {"type": "multi", "q": "base 是五行菜單。哪些情況合併時**會**衝突？", "options": ["main 改第 1 行、分支改第 5 行", "main 改第 2 行、分支改第 3 行", "兩邊都把第 2 行改成「拿鐵 85」", "main 刪掉第 4 行、分支修改第 4 行"], "answer": [1, 3], "explain": "相鄰的修改會被當成同一段；刪除對上修改也衝突。兩邊改得一模一樣則直接採用。"},
  {"type": "single", "q": "在 main 上 `git merge latte-price` 發生衝突，`=======` 和 `>>>>>>> latte-price` 之間是誰的內容？", "options": ["main 的", "latte-price 的", "共同祖先的"], "answer": 1, "explain": "上半段（`<<<<<<< HEAD` 之後）是目前分支，下半段是被合併進來的分支。"},
  {"type": "order", "q": "撞上衝突後，完成合併的順序：", "items": ["用 `git status` 看哪些檔案衝突", "編輯檔案、刪掉衝突標記", "`git add 檔案`", "`git commit`"], "explain": "`git add` 是標記「解完了」；最後的 commit 產生合併 commit。"},
  {"type": "single", "q": "合併到一半想全部放棄、回到合併前，該用？", "options": ["`git reset --soft HEAD~1`", "`git merge --abort`", "`git checkout --theirs .`"], "answer": 1, "explain": "`--abort` 回到 `git merge` 執行前的狀態（實跑：abort 後 `git status --short` 沒有任何輸出）。"},
  {"type": "fill", "q": "想在衝突標記裡多看到共同祖先的版本：`git config --global merge.conflictStyle ___`", "answer": ["zdiff3", "diff3"], "explain": "zdiff3（Git 2.35+）或舊的 diff3 都會多一段 `|||||||`；zdiff3 會把兩邊相同的行移出衝突區，比較精簡。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="conflicts-practice" title="在自己的電腦做一次">

- [ ] 下載並解開 merge-lab.tar.gz，在 `lab/` 執行 `sh try-merge.sh adjacent`，確認最後的檔案有衝突標記。
- [ ] 自己做一個新案例：複製 `cases/far` 成 `cases/mine`，改 ours.txt 與 theirs.txt，先猜會不會衝突，再執行 `sh try-merge.sh mine` 驗證。
- [ ] 在 cafe repo 開分支和 main 各改同一行，`git merge` 後 `git status`，應該看到 `both modified:   menu.txt`。
- [ ] 刪掉標記、改好內容後 `git diff --check` 沒有輸出，再 `git add`、`git commit --no-edit`。
- [ ] 再製造一次衝突，這次用 `git merge --abort`，確認 `git status --short` 沒有輸出。
- [ ] 執行 `git config --global merge.conflictStyle zdiff3`，再製造一次衝突，看到 `|||||||` 段。

</ac-checklist>

## 小結

- 兩邊把同一段（同一行、相鄰行、刪除對上修改）改成不同內容才會衝突；Git 停在「合併中」，等你決定。
- 解法：改出最終內容並刪掉標記 → `git add` → `git commit`；整檔選一邊用 `git checkout --ours/--theirs`；放棄用 `git merge --abort`。
- 合併會留下分岔與合併 commit。想要一直線的歷史？下一單元：[rebase 與 merge 怎麼選](../rebase/)。
