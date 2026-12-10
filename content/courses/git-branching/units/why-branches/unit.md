---
title: 為什麼需要分支
summary: 分支只是一個指向 commit 的 41 位元組小檔案；開分支、切換、各自 commit，彼此互不干擾。
duration: 15
objectives:
  - 說出分支與 HEAD 在 `.git` 裡實際是什麼
  - 用 `git branch`、`git switch`、`git switch -c` 開分支與切換
  - 看懂 `git log --oneline --graph --all` 畫出的分岔
prereqs:
  - 會用 `git add`、`git commit` 存一個版本
---

你在咖啡店的菜單 repo 裡做季節新品「燕麥拿鐵」，做到一半，老闆跑來說：「拿鐵今天起改 85 元，馬上改。」新品還沒定案不能上線，改價卻要立刻生效。如果所有修改都擠在同一條線上，你只能把半成品先藏起來，或冒險一起上線。

**分支**（branch）讓兩件事各走各的線：新品在自己的分支慢慢做，`main` 隨時保持乾淨、可以直接修。下面這個模擬器先讓你看整個過程——按「下一步」，每一步都對應本頁後面真的在容器裡跑過的指令，連雜湊值都一樣。

## 先看：一個分支從開出來到分岔

<ac-widget src="./widgets/gitsim.js" height="620" title="commit 圖模擬器：開分支、切換、各自 commit">
<script type="application/json">
{
  "init": ["git commit -m 建立菜單", "git commit -m \"加入 README\""],
  "hashes": {
    "建立菜單": "7005e4da85ef73bd46fde3f744b664bccb864827",
    "加入 README": "c2c8280166496e6cbdd4fa42b6f78a7c830d95ae",
    "新增燕麥拿鐵": "e905e8fa013c4a194b28b9e9332fedb7fb2dfa29",
    "拿鐵調整為 85 元": "15589830165e65629682ccc5598bb520f7301c5e"
  },
  "guide": [
    { "cmd": "git branch oat-latte", "note": "開一個新分支。圖上沒有多任何 commit，只是 `c2c8280` 上多了一個標籤；右邊的 `.git/refs/heads/` 多了一個檔案。" },
    { "cmd": "git switch oat-latte", "note": "切換分支：改變的是 **HEAD**——它從指向 `main` 改成指向 `oat-latte`。看右邊 `.git/HEAD` 的內容。" },
    { "cmd": "git commit -m 新增燕麥拿鐵", "note": "在 oat-latte 上 commit：新 commit 的 parent 是 `c2c8280`，HEAD 所在的 `oat-latte` 往前走，`main` 留在原地。" },
    { "cmd": "git switch main", "note": "切回 main。工作目錄的檔案會換回 main 的版本（菜單上沒有燕麥拿鐵）。" },
    { "cmd": "git commit -m \"拿鐵調整為 85 元\"", "note": "在 main 上修價格。兩條線從 `c2c8280` 分岔，各自往前，互不影響。" }
  ],
  "done": "導覽走完了。自由玩玩看：再開一個分支、在不同分支上 commit，觀察「哪個標籤會動」。規則只有一條：**commit 時，HEAD 指向的那個分支往前走**。",
  "chips": ["commit", "branch", "switch-c", "switch"],
  "panels": ["refs"],
  "intro": "按「下一步」開始。圖上每個圓點是一個 commit，底下是訊息與雜湊值；上方的標籤是指向它的分支，藍底的是 HEAD 所在的分支。"
}
</script>

模擬器載入失敗時的文字版：一開始 `main` 指向 `c2c8280`。`git branch oat-latte` 只是在同一個 commit 上多一個標籤；`git switch oat-latte` 讓 HEAD 改指向它；在 oat-latte 上 commit 後只有 oat-latte 往前；切回 main 再 commit，兩條線就從 `c2c8280` 分岔。

</ac-widget>

模擬器只畫「commit 與指標」，不模擬檔案內容；雜湊值和下面的實跑紀錄一致，是因為我們把實跑結果餵給了它。你自己多做的 commit，雜湊值是模擬器產生的。

## 準備：建立練習用的 repo

想在自己的電腦跟著做，先建一個和教材一樣的 repo（第一步的 `git config --global` 每台電腦只要做一次）：

<ac-terminal src="./runs/setup.json" rows="12">
</ac-terminal>

<ac-callout type="note" title="雜湊值會和你的不一樣">

commit 的雜湊值由內容、作者、**時間**一起算出來，你自己跑出來的一定和教材不同。對照時看結構（幾個 commit、標籤在哪）就好。

</ac-callout>

## 分支到底是什麼：一個 41 位元組的檔案

很多人以為開分支會把整個專案複製一份。實際上，Git 只是在 `.git/refs/heads/` 底下寫一個小檔案，內容是一個 commit 的雜湊值。**HEAD** 也是一個檔案，記著「你現在在哪個分支」。

<ac-run src="./runs/branch.json" step="1-5"></ac-run>

注意第 3 步：`git log --oneline --all` 在同一個 commit 旁印出 `(HEAD -> main, oat-latte)`，兩個分支指向同一個 commit。第 5 步的 `41 .git/refs/heads/oat-latte` 就是全部：40 個十六進位字元加一個換行。

<ac-compare>
<ac-pane label="複製一份資料夾當「分支」" tone="bad">

`cp -r cafe cafe-oat-latte`

- 專案多大就複製多大
- 兩份各改各的，之後要手動比對、搬修改
- 不知道兩份是從哪個版本分出去的

</ac-pane>
<ac-pane label="Git 分支" tone="good">

`git branch oat-latte`

- 只寫一個 41 位元組的檔案，瞬間完成
- 兩條線共用分岔前的所有 commit
- Git 記得分岔點，合併時自動找出差異

</ac-pane>
</ac-compare>

<ac-glossary>

- **分支（branch）**：一個會移動的指標，指向某個 commit。存在 `.git/refs/heads/<名稱>`，內容是 commit 的雜湊值。
- **HEAD**：「你現在在哪裡」。通常指向一個分支（`.git/HEAD` 的內容是 `ref: refs/heads/main`）。commit 時，HEAD 指向的分支會往前移到新 commit。
- **parent**：每個 commit 記著它的上一個 commit。commit 圖就是沿著 parent 一路往回連起來的。

</ac-glossary>

## 切換分支：HEAD 換指向，檔案跟著換

`git switch oat-latte` 做兩件事：把 `.git/HEAD` 改成 `ref: refs/heads/oat-latte`，並把工作目錄的檔案換成 oat-latte 那個 commit 的版本。之後的 commit 只會讓 oat-latte 往前。

<ac-callout type="tip" title="switch 和 checkout">

舊教學常寫 `git checkout oat-latte`、`git checkout -b 新分支`。Git 2.23 起多了專門切分支的 `git switch`（`-c` 等於 `checkout -b`），不會和「還原檔案」的用法混在一起。本課都用 `switch`。

</ac-callout>

<ac-reveal prompt="在 oat-latte 加了「燕麥拿鐵 95」並 commit，再 `git switch main`。這時 `cat menu.txt` 會看到燕麥拿鐵嗎？">

不會。切回 main 時，Git 把工作目錄換成 main 指向的 commit 的內容，而那個 commit 裡沒有這一行。燕麥拿鐵安安穩穩待在 oat-latte 上：

<ac-run src="./runs/branch.json" step="10"></ac-run>

</ac-reveal>

## 完整走一次：兩條線各自往前

下面是模擬器導覽對應的真機實跑，按播放逐步看（每一步下方有說明）。最後兩步的 `--graph` 用 `|/` 畫出分岔：

<ac-terminal src="./runs/branch.json" step="6-13" rows="14">
</ac-terminal>

讀 `git log --oneline --graph --all` 的方法：最上面是最新的 commit；每個 `*` 是一個 commit；`|/` 表示右邊那條線在這裡從左邊分出去。括號裡是指向這個 commit 的分支，`HEAD ->` 標出你現在在哪。

## 常見的坑：改到一半就切分支

工作目錄有還沒 commit 的修改，而且切過去會覆蓋到同一個檔案時，Git 會拒絕切換，保護你的修改不被蓋掉：

<ac-run src="./runs/dirty-switch.json" step="1-2"></ac-run>

<ac-callout type="pitfall" title="Your local changes … would be overwritten by checkout">

兩種解法：修改已經可以存了就先 `git commit`；還沒完成就用 `git stash` 暫時收起來，切過去忙完再回來 `git stash pop`。

</ac-callout>

<ac-run src="./runs/dirty-switch.json" step="3-5"></ac-run>

如果修改的檔案在兩個分支內容一樣，Git 會讓你直接切過去，修改跟著你走——所以「切了分支發現修改也帶過來了」不是 bug。

## 小測驗

<ac-quiz id="why-branches-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "`.git/refs/heads/oat-latte` 這個檔案的內容是什麼？", "options": ["oat-latte 分支所有檔案的副本", "一個 commit 的完整雜湊值", "oat-latte 上所有 commit 的清單"], "answer": 1, "explain": "分支只是指標：40 個十六進位字元＋換行，共 41 位元組（實跑第 5 步）。"},
  {"type": "single", "q": "HEAD 指向 `oat-latte` 時執行 `git commit`，哪些指標會移動？", "options": ["main 和 oat-latte 都往前", "只有 oat-latte 往前到新 commit", "HEAD 改成直接指向新 commit，oat-latte 不動"], "answer": 1, "explain": "HEAD 的內容是 `ref: refs/heads/oat-latte`，commit 讓 HEAD 所指的分支往前；HEAD 本身仍然指向 oat-latte。"},
  {"type": "fill", "q": "在 main 上執行 `cat .git/HEAD`，會印出 `ref: refs/heads/___`", "answer": ["main"], "explain": "HEAD 記的是「現在在哪個分支」。"},
  {"type": "multi", "q": "menu.txt 改到一半還沒 commit，而它在另一個分支的內容不同。想切過去，哪些做法可行？", "options": ["先 `git commit` 存起來", "用 `git stash` 暫時收起來，回來再 `git stash pop`", "直接 `git switch`，Git 會自動合併兩邊的修改", "刪掉 `.git` 重來"], "answer": [0, 1], "explain": "直接切會被拒絕（實跑：`Please commit your changes or stash them before you switch branches.`）。"},
  {"type": "order", "q": "開分支做新品、中途回 main 修價格，正確順序是？", "items": ["`git switch -c oat-latte`", "修改 menu.txt 後 `git commit -am \"新增燕麥拿鐵\"`", "`git switch main`", "修價格後 `git commit -am \"拿鐵調整為 85 元\"`"], "explain": "先開分支再 commit，新品才會在 oat-latte 上；回 main 修的價格不會混進新品分支。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="why-branches-practice" title="在自己的電腦做一次">

- [ ] 照「準備」那段建立 `cafe` repo，`git log --oneline` 應該看到 2 個 commit。
- [ ] 執行 `git switch -c oat-latte` 後 `cat .git/HEAD`，應該是 `ref: refs/heads/oat-latte`。
- [ ] 在 oat-latte 加一行並 `git commit -am "新增燕麥拿鐵"`，`git log --oneline --graph --all` 應該看到 oat-latte 比 main 多一個 commit。
- [ ] `git switch main` 後 `cat menu.txt`，確認沒有燕麥拿鐵。
- [ ] 在 main 修改並 commit 一次，再看 `git log --oneline --graph --all`，應該出現 `|/` 的分岔。
- [ ] 執行 `wc -c .git/refs/heads/*`，每個分支檔案都是 41 位元組。

</ac-checklist>

## 小結

- 分支是指向 commit 的指標（41 位元組的檔案），HEAD 記著你在哪個分支；開分支幾乎不花成本。
- commit 時，只有 HEAD 指向的那個分支往前；`git switch` 換的是 HEAD 與工作目錄的檔案。
- 兩條線分岔之後要怎麼接回來？下一單元：[fast-forward 與三方合併](../fast-forward/)。
