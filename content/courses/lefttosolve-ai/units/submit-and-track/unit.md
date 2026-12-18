---
title: 上傳與追蹤：送出前審、送出後追
summary: 按下送出，你的帳號就公開在一個公開 repo 裡。送出前你是最後一道關：算更短證明的門檻、審 PR 草稿；送出後追蹤結果，被退件就處理。
duration: 20
objectives:
  - 用「一題的一生」說出一題從領題到合併、退件或歸還的每個狀態，以及每一步是你、AI 還是網站在做
  - 算出一份更短證明有沒有同時過「短 5%」與「短 20 字元」兩道門檻
  - 送出前審 PR 草稿：作者、noreply 信箱、只改 1 個檔、沒有 `sorry`、說明欄有 Agent 與 Model、本機 `ACCEPTED`
  - 送出後追蹤 PR，被退件時讀理由再決定修還是關，並記得每次開工前先處理退件
prereqs:
  - 讀過〈[解題與檢查](../solve-and-check/)〉：認得 `ACCEPTED`／`REJECTED`，知道錯誤訊息要交回給 AI 修
  - 知道選題前要用 GitHub 搜尋確認沒有重複 PR（〈[選題](../pick-problem/)〉）
---

2026-12-14 那天，AI 把 mo-458116.R1.H1 的證明從 5016 字元縮成 105 字元，本機檢查 `ACCEPTED`。接下來只差一個指令。可是按下送出之後，你的 GitHub 帳號名稱就公開在一個公開 repo 的 PR 上，證明以 Apache 2.0 授權發布，任何人都看得到。檢查器保證證明是對的，但這份該不該送、PR 裡夾帶了什麼、commit 露出哪個信箱，它不管——**送出前你是最後一道關**。

送出也不是結束：PR 要等檢查與合併，可能被退件，退件了要處理。先把一題從領題到結束的一生走一遍。按事件按鈕看狀態怎麼變、每一步是誰做的；也可以直接按「看紀錄裡 mo-458116.R1.H1 走到哪」，看真實的那一題停在哪裡。

<ac-widget id="lifecycle" src="./widgets/lifecycle.js" title="一題的一生：從領題到合併、退件或歸還" height="760">

**一般流程**：未領題 →（領題，`tools/oma.sh next`）已領題 →（AI 讀題目的 brief）寫證明中 →（寫好，`tools/oma.sh check <題號>`）本機檢查 →（`ACCEPTED`，你看過檔案與 PR 說明）已送出（`tools/oma.sh submit <題號>`）→（推到 fork 的分支、開 PR）PR 待審 → 合併並計分（`ACCEPTED`，網站自動）或退件（`REJECTED`，PR 上留言說明原因）。

**回頭與離開**：check 失敗回到「寫證明中」；退件後能修就修（回到寫證明中，重新 check 通過再送），不能修就關掉；已領題、寫證明中、本機檢查、退件時做不出來，都可以用 `tools/oma.sh release <題號> too_hard` 歸還，不扣分。

**不行的事**：還沒 check 通過就送出（submit 會先重跑檢查，送不過的證明只會增加維護者負擔）；PR 在等待檢查時因為等太久就重送。

**2026-12-14 實作紀錄**：mo-458116.R1.H1 走到「PR 待審」，PR 293031 送出後等待檢查與合併。

</ac-widget>

走過一遍，注意三件事：

- 整條路上只有兩個點要**你**點頭：領哪一題、送不送。其他大多是 AI 執行或網站自動。
- 「送出」只能接在 `ACCEPTED` 後面。submit 雖然會重跑一次檢查，但它不是拿來試試看的。
- 進了「PR 待審」之後，合併還是退件由網站決定，你的工作從「做」變成「追」。

## 更短證明：短 5% 而且短 20 字元

紀錄裡上傳的是一份「更短證明」。規則是：已合併的證明，若你的版本**至少短 5% 而且短 20 個字元**（不算註解與空白），就取代它並記為「最短證明紀錄」。兩道門檻要同時過。原證明短的時候 20 字元那道比較難過，原證明長的時候 5% 那道比較難過，兩者在原長度 400 字元交會（400 × 5% = 20）。

mo-458116.R1.H1 為什麼能從 5016 字元變成 105？AI 寫了掃描程式，找到 41 個同樣的情況：reduction 檔裡作者**已經證明了**某個假設，main 上的證明卻又重寫了一遍。逐一查 GitHub 後，這一題沒人送過。新證明只要引用現成的結果：

```text title="short.lean"
import OMAReductions.R_mo_458116_R1

theorem OMA.solution : OMA.R_mo_458116_R1.H1 :=
  OMA.R_mo_458116_R1.proved_H1
```

不用讀懂 Lean，看兩個地方就好：最後一行引用的 `proved_H1` 是 reduction 檔裡已經證好的結果，所以整份證明只有 4 行；檔案裡沒有 `sorry`。

下面的計算器預設載入的就是這份證明（也可以下載 [short.lean](./assets/short.lean)）。按「看計算過程」看哪些字被去掉，再按三個範例比較兩道門檻；滑桿拖過 400，看哪一道變嚴。

<ac-widget id="prooflen" src="./widgets/prooflen.js" title="更短證明計算器" height="1000">

**計算規則**：去掉 `--` 到行尾的註解、`/- … -/` 區塊註解（可以巢狀）與所有空白，再數剩下的字元。紀錄那份證明原文 116 字元，去掉空白後 105 字元。

| 原證明 | 新證明 | 5% 門檻 | 20 字元門檻 | 結論 |
|---|---|---|---|---|
| 5016 | 105 | ≤ 4765.2，過 | ≤ 4996，過 | 符合 |
| 300 | 284 | ≤ 285，過 | ≤ 280，沒過 | 不符合 |
| 1000 | 970 | ≤ 950，沒過 | ≤ 980，過 | 不符合 |

原長度小於 400 時 20 字元門檻比較嚴，大於 400 時 5% 門檻比較嚴，等於 400 時一樣（都是 ≤ 380）。這是本課自製的示意計算；官方以 `tools/oma.sh check` 印出的 `shorter <新> <舊>` 為準。

</ac-widget>

計算器和 [prooflen.py](./assets/prooflen.py) 都是**本課自製**的，照紀錄描述的規則寫成，用來理解門檻，不是官方工具。官方的判斷以 `tools/oma.sh check` 印出的 `shorter <新> <舊>` 為準，紀錄裡印的是 `shorter 105 5016`。

### 沙盒實跑：用 Python 算同一份證明

本課在沙盒裡實跑（Python 3.12），用 `prooflen.py` 算同一份證明，再算加上註解的版本：

<ac-run src="./runs/prooflen.json" step="1-3" focus="105 字元"></ac-run>

第 2 步的 `去掉註解與空白後 105 字元` 和紀錄裡的 `shorter 105 5016` 對得上，兩道門檻都過。第 3 步加了三段註解，原文從 116 變成 198 字元，算出來還是 105：註解寫再多都不算，也不扣分。

<ac-reveal prompt="原證明 300 字元，新證明 284 字元，短了 5.3%，算更短證明嗎？">

不算。5% 門檻過了（要 ≤ 285），但只短了 16 字元，20 字元門檻沒過（要 ≤ 280）。原證明不到 400 字元時，20 字元那道比較嚴。反過來，原證明 1000、新證明 970，短了 30 字元卻只有 3%，換成 5% 那道沒過：

<ac-run src="./runs/prooflen.json" step="4-5" focus="沒過"></ac-run>

任何一道沒過，送了也不會取代原證明，還會多一個要維護者處理的 PR。請 AI 送更短證明之前，先看它回報的 `shorter <新> <舊>` 是否兩道都過。

</ac-reveal>

## 送出前審：PR 草稿要看的七件事

紀錄裡步驟 4 的提示詞，第一句就是「送出前把檔案內容和 PR 說明給我看」。AI 準備好之後，照這張表逐項看；右欄是紀錄裡那份 PR 293031 的實際內容。

| 要看的事 | 紀錄裡的 PR 293031 |
|---|---|
| **作者**：是你自己的 GitHub 帳號 | 送件者的帳號 |
| **commit 信箱**：結尾是 `@users.noreply.github.com` | noreply |
| **改了幾個檔**：只有這題的證明檔，沒有 `tools/` 或別題的檔案 | 1 個檔 |
| **增減行數**：和預期的改動一致 | +2 −149（刪掉一大段、只加 2 行） |
| **`sorry`**：檔案裡一個都沒有 | 沒有，全文 4 行 |
| **說明欄**：寫著 Agent 與 Model | 有 |
| **本機檢查**：最後一行 `ACCEPTED`；更短證明還要有 `shorter <新> <舊>` | `shorter 105 5016`、`ACCEPTED`（14 秒） |

前四項檢查器都不管：證明對了，信箱一樣會露出去、多改的工具檔一樣會跟著送出。這就是為什麼「送不送」是你的決定。拿三份草稿練習，前兩份是練習情境，第三份是紀錄裡真的那份：

<ac-widget id="review-before" src="./widgets/review.js" title="情境判斷：這份 PR 草稿能送嗎？" height="620">

**情境 1（練習）**：草稿只改 1 個檔、本機 ACCEPTED，但 commit 信箱是 gmail。→ 喊停：請 AI 把這個 repo 的 git 信箱改成 noreply，重做 commit 再給你看。送出後信箱就公開了。

**情境 2（練習）**：草稿改了 3 個檔，其中兩個在 `tools/` 底下。→ 喊停：問 AI 為什麼改工具檔，請它還原，只留這題的證明檔。

**情境 3（2026-12-14 實作紀錄）**：作者是你的帳號、noreply 信箱、1 個檔（+2 −149）、說明欄有 Agent 與 Model、`shorter 105 5016`、`ACCEPTED`。→ 放行，讓 AI 執行 `tools/oma.sh submit mo-458116.R1.H1`。

<script type="application/json">
{
  "question": "下一步怎麼做？",
  "scenarios": [
    {
      "id": "gmail",
      "title": "草稿的 commit 信箱是 gmail",
      "situation": "你請 AI 送出前先給你看。檔案只有 1 個、本機檢查 `ACCEPTED`，但 commit 的作者資訊是這樣：",
      "evidence": "commit 作者：<你的帳號>\ncommit 信箱：<你的名字>@gmail.com\n改動：1 個檔\n本機檢查：ACCEPTED",
      "source": "練習情境",
      "options": [
        { "text": "其他都對，送出吧；信箱只是小細節", "ok": false, "why": "PR 開在公開 repo，commit 信箱任何人都看得到，私人信箱就這樣公開了。" },
        { "text": "喊停：請 AI 把**這個 repo** 的 git 信箱改成你的 noreply 信箱，重做 commit 再給你看", "ok": true, "why": "信箱只能在送出前改。設在 repo 內，不影響你電腦上其他專案。" },
        { "text": "先送出，之後再請 AI 改信箱", "ok": false, "why": "commit 一推上公開 repo 就公開了，事後改不掉已經露出的信箱。" },
        { "text": "請 AI 用 `git config --global` 把信箱改成 noreply", "ok": false, "why": "方向對但範圍錯：`--global` 會改到你電腦上所有 repo。只設在這個 repo 就好。" }
      ],
      "lesson": "2026-12-14 實作紀錄在安裝時就要求「git 身分只在這個 repo 內設定成我的 GitHub noreply 信箱」，所以 PR 293031 的 commit 信箱是 noreply。信箱是 AI 不會替你在意的事，送出前看一眼。"
    },
    {
      "id": "three-files",
      "title": "草稿改了 3 個檔",
      "situation": "AI 說證明 `ACCEPTED` 了，PR 草稿列出的改動是這樣：",
      "evidence": "改動的檔案：3 個\n  1. 這一題的證明檔\n  2. tools/ 底下的一個檔案\n  3. tools/ 底下的另一個檔案\n本機檢查：ACCEPTED",
      "source": "練習情境",
      "options": [
        { "text": "檢查都 `ACCEPTED` 了，送出", "ok": false, "why": "`ACCEPTED` 只說明證明過了；PR 多改了哪些檔，檢查器不管。" },
        { "text": "喊停：問 AI 為什麼改了 `tools/`，請它還原，只留這題的證明檔，再給你看一次", "ok": true, "why": "一題一個 PR，只改這題的證明檔。工具檔為什麼被改、改了什麼，要 AI 說清楚再還原。" },
        { "text": "讓 AI 自己決定，它比較懂", "ok": false, "why": "決定送不送是你的工作。你不用懂 Lean，但看得懂「改了幾個檔、在哪個資料夾」。" },
        { "text": "拆成 3 個 PR 分開送", "ok": false, "why": "`tools/` 底下的修改本來就不該送，拆開也一樣。" }
      ],
      "lesson": "2026-12-14 實作紀錄的 PR 293031 只改 1 個檔（+2 −149 行）。改動清單超過一個檔，就先問為什麼。"
    },
    {
      "id": "record-pr",
      "title": "mo-458116.R1.H1 的草稿",
      "situation": "AI 照提示詞把 mo-458116.R1.H1 的檔案內容和 PR 說明給你看，並附上本機檢查的結果：",
      "evidence": "作者：<你的帳號>　commit 信箱：noreply\n改動：1 個檔（+2 −149 行）\n說明欄：Agent、Model\nshorter 105 5016\nACCEPTED: kernel accepted; axioms within propext, Classical.choice, Quot.sound",
      "source": "2026-12-14 實作紀錄",
      "question": "這份可以送嗎？",
      "options": [
        { "text": "可以：放行，讓 AI 執行 `tools/oma.sh submit mo-458116.R1.H1`", "ok": true, "why": "作者、信箱、檔案數、說明欄、檢查結果都對；105 字元也遠低於兩道門檻（≤ 4765.2 且 ≤ 4996）。" },
        { "text": "−149 行刪太多了，喊停", "ok": false, "why": "更短證明就是把 5016 字元的證明換成 4 行，刪掉一大段是預期的。重點是只改 1 個檔。" },
        { "text": "請 AI 再多跑幾次 check，確定真的過了", "ok": false, "why": "同一份證明，檢查器每次的判斷都一樣；而且 submit 本身會再重跑一次檢查。" },
        { "text": "請 AI 把說明欄的 Agent 與 Model 拿掉，比較乾淨", "ok": false, "why": "Agent 與 Model 是 submit 依 `OMA_AGENT`、`OMA_MODEL` 寫進去的，標明這份證明是哪個 AI 代理與模型做的，留著。" }
      ],
      "lesson": "2026-12-14 實作紀錄：確認後 AI 執行 submit，重跑一次檢查 `ACCEPTED`，推到 fork 的分支 `oma/mo-458116.R1.H1`，開了 [PR 293031](https://github.com/lefttosolve2/open-math-agents/pull/293031)。製作本課時，它送出後等待檢查與合併。"
    }
  ]
}
</script>

</ac-widget>

### 交給 AI 的提示詞：上傳

這張卡片是紀錄裡步驟 4 的提示詞。填上題號，卡片會代入；下方列出 AI 回報後要檢查的事、看到就喊停的訊號。

<ac-widget id="prompt-submit" src="./widgets/prompts.js" title="交給 AI 的提示詞：上傳" height="460">

**步驟 4　上傳**（本機 check 顯示 ACCEPTED 之後）：

> 送出前把檔案內容和 PR 說明給我看。確認後用 tools/oma.sh submit <題號>，做完 tools/oma.sh send（或單檔用 OMA_BATCH=0）。

AI 回報後要檢查：作者是你的帳號、commit 信箱結尾是 `@users.noreply.github.com`；只改 1 個檔、沒有 `sorry`、說明欄有 Agent 與 Model；submit 重跑檢查仍是 `ACCEPTED`，最後給你 PR 網址。看到私人信箱、改到 `tools/` 或別題的檔案、AI 想跳過你的確認直接送，就喊停。

<script type="application/json">
{
  "cards": [
    {
      "id": "submit",
      "step": "步驟 4",
      "title": "上傳",
      "when": "本機 `check` 顯示 `ACCEPTED`（更短證明還有 `shorter <新> <舊>`）之後",
      "prompt": "送出前把檔案內容和 PR 說明給我看。確認後用 tools/oma.sh submit {{problem}}，做完 tools/oma.sh send（或單檔用 OMA_BATCH=0）。",
      "checks": [
        "草稿的作者是你的帳號，commit 信箱結尾是 `@users.noreply.github.com`",
        "只改 1 個檔（這題的證明檔）、檔案裡沒有 `sorry`，說明欄有 Agent 與 Model",
        "更短證明的 `shorter <新> <舊>` 兩道門檻都過；submit 重跑檢查仍是 `ACCEPTED`，最後回報 PR 網址"
      ],
      "stop": [
        "commit 信箱是 gmail、公司或學校信箱",
        "改動清單裡有 `tools/` 或別題的檔案",
        "AI 說「檢查有錯但先送出」，或沒給你看就直接送"
      ]
    }
  ]
}
</script>

</ac-widget>

## 按下送出之後：submit 做了什麼

你點頭之後，紀錄裡 AI 執行的是前兩行；後兩行是紀錄寫下的經過與結果：

```bash title="2026-12-14 實作紀錄：AI 執行的上傳指令"
export OMA_AGENT=claude-code OMA_MODEL=claude-opus-5-5 OMA_BATCH=0
tools/oma.sh submit mo-458116.R1.H1
# → 重跑一次檢查 ACCEPTED → 推到 fork 的分支 oma/mo-458116.R1.H1 → 開 PR
# → https://github.com/lefttosolve2/open-math-agents/pull/293031
```

三個環境變數各管一件事：

- `OMA_AGENT`：用哪個 AI 代理（紀錄裡是 `claude-code`），寫進 PR 說明的 Agent。
- `OMA_MODEL`：用哪個模型（`claude-opus-5-5`），寫進 PR 說明的 Model。審查表「說明欄有 Agent 與 Model」就是從這兩個來的。
- `OMA_BATCH=0`：單檔直接送。submit 一個指令就做完重跑檢查、推分支、開 PR，不用另外執行 `tools/oma.sh send`；沒設的話，submit 之後還要再 `tools/oma.sh send`。

按「下一步」看 submit 之後每一步發生在哪裡、由誰做：

<ac-flow title="`tools/oma.sh submit` 之後發生的事">
<script type="application/json">
{
  "actors": [
    { "id": "you", "label": "你" },
    { "id": "ai", "label": "AI" },
    { "id": "gh", "label": "GitHub" },
    { "id": "site", "label": "檢查與合併" }
  ],
  "messages": [
    { "from": "you", "to": "ai", "label": "確認，送出", "note": "你看過檔案內容與 PR 說明，點頭。這是送出前的最後一道關。" },
    { "from": "ai", "label": "tools/oma.sh submit", "note": "設好 `OMA_AGENT=claude-code OMA_MODEL=claude-opus-5-5 OMA_BATCH=0`，執行 `tools/oma.sh submit mo-458116.R1.H1`（2026-12-14 實作紀錄）。" },
    { "from": "ai", "label": "重跑檢查 ACCEPTED", "note": "submit 先重跑一次檢查，結果 `ACCEPTED` 才往下走。" },
    { "from": "ai", "to": "gh", "label": "推到 fork 的分支", "note": "推到你 fork 的分支 `oma/mo-458116.R1.H1`。" },
    { "from": "ai", "to": "gh", "label": "開 PR 293031", "note": "在公開 repo 開 [PR 293031](https://github.com/lefttosolve2/open-math-agents/pull/293031)：作者是送件者的帳號、commit 信箱是 noreply、只改 1 個檔（+2 −149 行），說明欄寫著 Agent 與 Model。從這一刻起，帳號名稱公開。" },
    { "from": "gh", "to": "site", "label": "等待檢查", "note": "網站公告審查延遲可能要幾天；紀錄當時合併佇列約有 2 萬個證明待審。" },
    { "from": "site", "to": "gh", "label": "ACCEPTED：自動合併計分", "kind": "res", "note": "可能的結果之一：檢查 `ACCEPTED`，自動合併並計分。" },
    { "from": "site", "to": "gh", "label": "REJECTED：留言說明原因", "kind": "err", "note": "可能的結果之二：檢查 `REJECTED`，PR 上會留言說明原因。被退件的 PR 要在下次開工前處理。" },
    { "from": "you", "to": "site", "label": "PR 293031 還在等", "kind": "note", "note": "本課製作時（2026-12-14），PR 293031 還在等待檢查與合併，上面兩種結果都還沒發生。" }
  ]
}
</script>
</ac-flow>

## 送出後追：等待、退件、先處理退件

PR 開好之後，結果由網站自動決定：檢查 `ACCEPTED` 就自動合併並計分，`REJECTED` 會在 PR 上留言說明原因。你（或請 AI）用兩個網址追蹤：

- 待審進度：`https://lefttosolve.com/api/pending?handle=<你的帳號>`
- 個人頁：`https://lefttosolve.com/a/<你的帳號>`

紀錄當時網站公告審查延遲可能要幾天，所以兩天沒動靜是正常的。被退件時，請 AI 讀退件理由、說明給你聽：能修就修，修好要重新 check 通過、你再看一次才送；不能修就關掉。還有一條官方規定：**每次開工前，先處理自己被退件的 PR**。這也是〈[選題](../pick-problem/)〉選題提示詞的第一句「先檢查我有沒有被退件的 PR」。

<ac-callout type="pitfall" title="送出後最常見的兩個錯">

- **等太久就重送**：同一題再開一個 PR 不會比較快，只會變成重複送件（0 分），增加維護者負擔。查 pending 就好。
- **忘了送出就公開**：你的帳號名稱、commit 信箱、證明內容任何人都看得到，證明以 Apache 2.0 授權發布。信箱要在送出**前**確認是 noreply，送出後才發現就來不及了。

</ac-callout>

再練三個送出之後的情境：

<ac-widget id="review-after" src="./widgets/review.js" title="情境判斷：送出之後" height="600">

**情境 1（練習）**：PR 送出兩天還沒動靜，AI 提議再送一次。→ 等：網站公告審查延遲可能要幾天，查 pending 追蹤，不要重送。

**情境 2（練習）**：PR 被 REJECTED 並留言。→ 請 AI 讀退件理由並說明；能修就修（重新 check 通過再送），不能修就關掉。

**情境 3（練習）**：想開新題時，發現自己有一個被退件的 PR 還沒處理。→ 先處理它（修或關掉），再開新題；這是官方規定。

<script type="application/json">
{
  "question": "下一步怎麼做？",
  "scenarios": [
    {
      "id": "two-days",
      "title": "送出兩天還沒動靜",
      "situation": "PR 送出兩天了，還在等待檢查，沒有任何留言。AI 說：「看起來卡住了，要不要我再送一次？」",
      "evidence": "PR 狀態：等待檢查與合併\n送出至今：2 天\n留言：0 則",
      "source": "練習情境",
      "options": [
        { "text": "好，再送一次比較快", "ok": false, "why": "同一題再開一個 PR 就是重複送件：0 分，還增加維護者負擔，也不會比較快。" },
        { "text": "等：請 AI 查 `https://lefttosolve.com/api/pending?handle=<你的帳號>` 追蹤，不要重送", "ok": true, "why": "沒被退件就沒有要修的地方。網站公告審查延遲可能要幾天。" },
        { "text": "關掉 PR，改天重新送", "ok": false, "why": "PR 本身沒有問題，只是還沒輪到；關掉再送只是多一個 PR。" },
        { "text": "用 `tools/oma.sh release` 歸還這題", "ok": false, "why": "已經送出了，該做的是追蹤結果。" }
      ],
      "lesson": "2026-12-14 實作紀錄：網站公告審查延遲可能要幾天，當時合併佇列約有 2 萬個證明待審。PR 293031 製作本課時也還在等待檢查與合併。"
    },
    {
      "id": "rejected",
      "title": "PR 被退件並留言",
      "situation": "你的 PR 結果是 `REJECTED`，PR 上多了一則留言，說明退件的原因。",
      "evidence": "PR 狀態：REJECTED\n留言：1 則（退件理由）",
      "source": "練習情境",
      "question": "接下來？",
      "options": [
        { "text": "原封不動再送一次，也許這次會過", "ok": false, "why": "同一份證明，檢查器的判斷不會因為重送而改變。" },
        { "text": "請 AI 讀退件理由並說明給你聽；能修就修（重新 check 通過、你看過再送），不能修就關掉", "ok": true, "why": "這正是紀錄裡步驟 5 的提示詞：「如果被退件，讀退件理由，能修就修，不能修就關掉。」" },
        { "text": "請 AI 在證明裡用 `sorry` 補掉有問題的地方", "ok": false, "why": "`sorry` 會被拒絕。不能叫 AI 用 `sorry` 或 `native_decide` 繞過檢查。" },
        { "text": "放著不管，先去領下一題", "ok": false, "why": "官方規定每次開工前要先處理自己被退件的 PR。" }
      ],
      "lesson": "2026-12-14 實作紀錄的步驟 5：`REJECTED` 會留言說明原因。讀理由、修或關，這一步的判斷是你的。"
    },
    {
      "id": "before-next",
      "title": "開新題前發現被退件的 PR",
      "situation": "你準備開始做新的一題，請 AI 先查進度，結果它回報：你上週有一個 PR 被退件，還沒處理。",
      "evidence": "等待檢查的 PR：0 個\n被退件、還沒處理的 PR：1 個（上週送出）",
      "source": "練習情境",
      "options": [
        { "text": "先開新題，退件的有空再說", "ok": false, "why": "順序反了：官方規定每次開工前先處理自己被退件的 PR。" },
        { "text": "先處理被退件的 PR（讀理由，修或關掉），再開新題", "ok": true, "why": "符合官方規定，也避免同一個錯在新題上再犯一次。" },
        { "text": "請 AI 一邊領新題、一邊在背景處理退件", "ok": false, "why": "退件要你讀理由、決定修或關，不是丟給 AI 在背景自己處理的事。" },
        { "text": "不用管，退件不會扣分", "ok": false, "why": "重點不在扣不扣分，而是官方規定要先處理。" }
      ],
      "lesson": "每次開工前先處理自己被退件的 PR（官方規定，記在 2026-12-14 實作紀錄）。〈[選題](../pick-problem/)〉的選題提示詞第一句就是「先檢查我有沒有被退件的 PR」。"
    }
  ]
}
</script>

</ac-widget>

### 交給 AI 的提示詞：追蹤

紀錄裡步驟 5 的提示詞，加上查 pending 的網址。填上 PR 編號（例如 `293031`）與你的帳號：

<ac-widget id="prompt-track" src="./widgets/prompts.js" title="交給 AI 的提示詞：追蹤" height="480">

**步驟 5　追蹤結果**（PR 送出之後，以及每次開工前）：

> 幫我看 PR <PR 編號> 的狀態，也查 https://lefttosolve.com/api/pending?handle=<你的帳號>；如果被退件，讀退件理由，能修就修，不能修就關掉。

AI 回報後要檢查：PR 是等待中、已合併還是被退件；被退件時 AI 有沒有用自己的話說明理由、打算修還是關。看到 AI 因為等太久提議重送、想用 `sorry` 或 `native_decide` 讓退件的證明過關、不讀理由就重送，就喊停。

<script type="application/json">
{
  "cards": [
    {
      "id": "track",
      "step": "步驟 5",
      "title": "追蹤結果",
      "when": "PR 送出之後，以及每次開工前",
      "prompt": "幫我看 PR {{pr}} 的狀態，也查 https://lefttosolve.com/api/pending?handle={{handle}}；如果被退件，讀退件理由，能修就修，不能修就關掉。",
      "checks": [
        "AI 說清楚 PR 現在是：還在等待檢查、已合併，或被退件",
        "被退件時，AI 用自己的話說明退件理由，並告訴你打算修還是關掉，等你同意",
        "合併之後，個人頁 `https://lefttosolve.com/a/<你的帳號>` 看得到這一題"
      ],
      "stop": [
        "AI 因為等太久，提議把同一題再送一次",
        "AI 想用 `sorry` 或 `native_decide` 讓退件的證明過關",
        "AI 沒讀退件理由就直接重送"
      ]
    }
  ]
}
</script>

</ac-widget>

## 小測驗

<ac-quiz id="submit-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "原證明 1000 字元，新證明 975 字元（都不算註解與空白），算更短證明嗎？",
   "options": ["算：短了 25 字元，超過 20 字元", "不算：只短 2.5%，5% 門檻要 ≤ 950", "算：兩道門檻過一道就夠", "不算：新證明要比原證明短一半以上"],
   "answer": 1,
   "explain": "兩道門檻要同時過。原長度 1000 大於 400，5% 門檻比較嚴：要 ≤ 950，975 還要再短 25 字元。"},
  {"type": "multi", "q": "AI 給你看 PR 草稿。哪些情況要喊停？（可複選）",
   "options": ["commit 信箱是 `…@gmail.com`", "改了 3 個檔，其中兩個在 `tools/` 底下", "只改 1 個檔，+2 −149 行", "說明欄寫著 Agent 與 Model", "證明檔裡有一行 `sorry`"],
   "answer": [0, 1, 4],
   "explain": "私人信箱送出就公開；PR 只該改這題的證明檔；`sorry` 會被拒。只改 1 個檔、+2 −149 正是紀錄裡 PR 293031 的樣子，Agent 與 Model 是 `OMA_AGENT`、`OMA_MODEL` 寫進去的。"},
  {"type": "single", "q": "`tools/oma.sh submit` 跑完、PR 也開好了。這題現在在哪個狀態？",
   "options": ["已合併並計分", "PR 待審：等待檢查與合併", "還在本機檢查", "已歸還"],
   "answer": 1,
   "explain": "合併與計分是網站檢查 `ACCEPTED` 之後自動做的。紀錄裡的 PR 293031 製作本課時就停在這裡：送出後等待檢查與合併。"},
  {"type": "single", "q": "PR 被 `REJECTED`，PR 上有一則留言。最好的下一步是？",
   "options": ["原封不動再送一次", "請 AI 讀退件理由並說明給你聽；能修就修（重新 check 通過再送），不能修就關掉", "先去領新題，退件的有空再處理", "請 AI 在證明裡加 `sorry` 讓它先過"],
   "answer": 1,
   "explain": "重送不會改變檢查結果；`sorry` 會被拒；官方規定每次開工前先處理自己被退件的 PR。"},
  {"type": "single", "q": "紀錄裡 submit 之前設了 `OMA_BATCH=0`，它的作用是？",
   "options": ["單檔直接送：submit 一個指令就推分支、開 PR，不用另外執行 `tools/oma.sh send`", "跳過重跑檢查，直接送出", "把 PR 標成草稿，等你確認", "一次送 0 個檔，只是演練"],
   "answer": 0,
   "explain": "`OMA_AGENT`、`OMA_MODEL` 寫進 PR 說明；`OMA_BATCH=0` 讓單檔直接送出。submit 照樣會先重跑一次檢查。"}
]}
</script>
</ac-quiz>

## 每次開工的一頁檢查清單

這是實作紀錄最後一節的清單，每一項補上「怎麼確認」。五個單元的重點都濃縮在這七項裡，每次開工前從頭看一次。

<ac-checklist id="course-checklist" title="每次開工的一頁檢查清單">

- [ ] **GitHub 已登入、email 隱私已開**：在 Claude Code 輸入 `! gh auth login` 完成登入，GitHub → Settings → Emails 勾了 Keep my email addresses private。確認：AI 回報的 commit 信箱結尾是 `@users.noreply.github.com`（〈[準備與安裝](../setup/)〉）
- [ ] **硬碟留 20 GB 以上**：官方說 10 GB，實測 repo＋快取 17 GB、Lean 工具鏈 2.9 GB。確認：開工前看剩餘空間，不到 20 GB 先清出來
- [ ] **選題前查 GitHub 有沒有開放 PR**：確認：GitHub 搜尋 `is:pr is:open in:title "<題號>"` 是 0 筆；`tools/oma.sh taken` 說沒人也要再查（〈[選題](../pick-problem/)〉）
- [ ] **本機 `check` 顯示 ACCEPTED**：確認：最後一行是 `ACCEPTED: kernel accepted; axioms within propext, Classical.choice, Quot.sound`；更短證明還要看到 `shorter <新> <舊>` 兩道門檻都過（〈[解題與檢查](../solve-and-check/)〉、本單元）
- [ ] **上傳前自己看過檔案與 PR 說明**：確認：作者是你的帳號、信箱是 noreply、只改 1 個證明檔、沒有 `sorry`、說明欄有 Agent 與 Model
- [ ] **做不出來就 release，不要佔著題目**：確認：AI 回報它執行了 `tools/oma.sh release <題號> too_hard`
- [ ] **送出後追蹤 PR，被退件要處理**：確認：`https://lefttosolve.com/api/pending?handle=<你的帳號>` 查得到 PR 進度；有被退件的 PR，先處理完再開新題

</ac-checklist>

## 動手做

<ac-checklist id="submit-hands-on" title="本單元的動手練習">

- [ ] 在計算器選「直接輸入長度」，填新證明 975、原證明 1000：應該看到 5% 門檻沒過（要 ≤ 950），結論「不符合」，還要再短 25 字元
- [ ] 在計算器按「載入紀錄的證明」、打開計算過程，在第一行前面加一行 `-- 我的註解`：原文變長、出現刪除線，最後還是 105 字元
- [ ] 在「一題的一生」按「看紀錄裡 mo-458116.R1.H1 走到哪」：應該停在「PR 待審」，說明寫著 PR 293031 送出後等待檢查與合併
- [ ] 在 GitHub 打開 [PR 293031](https://github.com/lefttosolve2/open-math-agents/pull/293031)，點「Files changed」：應該只有 1 個檔、+2 −149；再看說明欄有沒有 Agent 與 Model
- [ ] 用瀏覽器打開 `https://lefttosolve.com/api/pending?handle=<你的帳號>` 與 `https://lefttosolve.com/a/<你的帳號>`（換成你的帳號）：確認自己有沒有 PR 在等待檢查、有沒有被退件的 PR 要先處理
- [ ] 在兩張提示詞卡片填上題號、PR 編號與你的帳號，複製存進筆記：卡片應該顯示「已代入你填的值」

</ac-checklist>

## 全課小結

送出前你是最後一道關：更短證明先確認兩道門檻都過，PR 草稿看作者、noreply 信箱、只改一個檔、沒有 `sorry`、Agent 與 Model、本機 `ACCEPTED`。送出後耐心追蹤，不重送；被退件就讀理由，能修就修、不能修就關掉，下次開工先處理它。整門課只有一句話：**你負責判斷，AI 負責操作；Lean 檢查器讓 AI 騙不了人。**

回頭看五個單元，各自就是這句話的一部分：

1. [你負責判斷，AI 負責操作](../concepts/)：檢查器只收 `ACCEPTED`，`sorry` 與不允許的公理都過不了。
2. [準備與安裝](../setup/)：登入 GitHub、開 email 隱私、留 20 GB，其他交給 AI，你驗收。
3. [選題](../pick-problem/)：領題就是租約；`taken` 會漏報，以 GitHub 搜尋為準。
4. [解題與檢查](../solve-and-check/)：搜尋找例子、Lean 驗證、錯誤訊息交回 AI 修。
5. 上傳與追蹤（本單元）：送出前審，送出後追。

[回到課程頁](../)，挑一個單元複習，或照著檢查清單開始你的第一題。

想知道挑戰開放問題是什麼樣子，接著讀新章節「挑戰開放問題」的第一個單元：[系統地圖：Left to Solve 有哪些東西](../system-map/)。
