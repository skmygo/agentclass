---
title: 你負責判斷，AI 負責操作
summary: 先看四份「AI 交來的證明」怎麼被 Lean 檢查器判決，再弄懂 Left to Solve 的題目、租約、PR，以及哪些事一定要你自己判斷。
duration: 16
objectives:
  - 看一段檢查輸出，判斷證明過了沒、被哪一道關卡擋下
  - 解釋為什麼 `sorry`、`native_decide`、錯一格的資料都騙不過檢查器
  - 說出五種題目對新手的可行性，以及租約、PR、重複送件、成本的意思
  - 分清楚哪些事你自己做、哪些交給 AI、哪些交給檢查器
prereqs:
  - 會在終端機打幾個指令；不需要會 Lean，這門課也不教 Lean 語法
---

<ac-callout type="tip">還沒聽過 Lean？先花 10 分鐘讀〈[Lean 是什麼：會改考卷的程式語言](../what-is-lean/)〉。</ac-callout>

你請 Claude Code 解一題數學。二十分鐘後它回報：「證明完成。」可是那份證明是用 Lean 寫的，你一行也看不懂。它說的是真的嗎？會不會只是寫了一份看起來很像的東西？

這門課的答案是：**你不用看懂證明，你要看懂檢查器的判決。** Left to Solve 上每一題都是一個 Lean 定理，送上去的證明一定要先過 Lean 檢查器——它不聽解釋、不管是誰寫的，只逐步驗證。下面四份證明都在本課的沙盒裡真的檢查過（Ubuntu 24.04＋Lean 4.36.0），先猜猜檢查器收不收。

<ac-widget src="./widgets/verdict.js" title="AI 交卷，檢查器判分：四份證明收不收？" height="560">

（沒有 JavaScript 時的替代內容）四份證明都在證明同一件事：「存在兩個 10 階拉丁方 L、M，而且它們正交」。本課自製的迷你檢查器在沙盒裡真的跑過，結果如下：

| 證明 | 關卡 1：Lean 編譯 | 關卡 2：用到的公理 | 判決 |
|---|---|---|---|
| 第 1 份：用 `decide +kernel` 逐格檢查 | 結束碼 0 | `propext` | ACCEPTED |
| 第 2 份：證明只寫 `sorry` | 結束碼 0（只有一行 warning） | `sorryAx` | REJECTED |
| 第 3 份：改用 `native_decide` | 結束碼 0 | `propext` 加 3 個 `native_decide` 產生的公理 | REJECTED |
| 第 4 份：寫法同第 1 份，但 M 左上角被改成 6 | 結束碼 1（`decide` 算出命題是假的） | — | REJECTED |

完整輸出見下面「檢查器的兩道關卡」一節的實跑紀錄。

</ac-widget>

四份裡只有第 1 份過關。注意第 2、3 份：AI 說「Lean 編譯沒報錯」是真話，可是檢查器照樣不收。這就是整門課的核心：

<ac-callout type="key" title="你負責判斷，AI 負責操作；Lean 檢查器讓 AI 騙不了人">

安裝、找題、寫程式、寫 Lean 證明、送 PR 都交給 AI。AI 可以大膽嘗試，因為不對的證明一定會被檢查器擋下。
你要做的是判斷：選哪一題、要不要送出、什麼時候喊停——以及看懂最後那一行判決。

</ac-callout>

## 檢查器的兩道關卡

上面的迷你檢查器是**本課自製**的一支小腳本（[`minicheck.sh`](./assets/minicheck.sh)），模仿官方檢查的兩道關卡，讓你看清楚檢查器在做什麼。它不是官方的 `tools/oma.sh check`，四份證明用的也是本課自己寫的簡化陳述，但道理相同：

1. **關卡 1：Lean 編譯有沒有錯誤。** 證明的每一步都要成立。第 4 份的寫法沒問題，但資料錯了一格，Lean 核心真的去算，回報 `decide proved that the proposition … is false`（它證明了這個命題是假的）。
2. **關卡 2：用了哪些<ac-term>公理</ac-term>。** Lean 可以列出一個定理最終依賴哪些「不證自明、直接相信」的前提。合格的證明只能用三個標準公理：`propext`、`Classical.choice`、`Quot.sound`。你不需要懂它們是什麼，只要記得：**清單以外的一律不收。**

為什麼需要第二道關卡？先想一想再看答案。

<ac-reveal prompt="只看 `lean` 有沒有報錯（結束碼是不是 0），第 2 份（`sorry`）和第 3 份（`native_decide`）會被抓到嗎？">

抓不到。下面是本課在沙盒裡直接用 `lean` 編譯這兩個檔案：寫了 `sorry` 的只有一行 warning，用 `native_decide` 的什麼都沒印，結束碼都是 0。

<ac-run src="./runs/lean-raw.json" step="1-2" focus='["結束碼：0", "warning: declaration uses `sorry`"]'></ac-run>

加一行 `#print axioms` 才看得出來：`sorry` 在定理裡留下了 `sorryAx` 這個公理。

<ac-run src="./runs/lean-raw.json" step="3" focus="depends on axioms: [sorryAx]"></ac-run>

所以官方檢查與迷你檢查器都會查公理：`sorry` 留下 `sorryAx`，`native_decide` 留下「相信編譯出來的程式」的公理，都不在三個標準公理裡。

</ac-reveal>

四份證明的完整輸出在這裡，按播放看迷你檢查器一份一份判：

<ac-terminal src="./runs/verdicts.json" rows="12" focus='["迷你檢查結果：ACCEPTED", "迷你檢查結果：REJECTED", "is false"]'>
</ac-terminal>

官方工具 `tools/oma.sh check` 的最後一行長這樣（2026-12-14 實作紀錄的原文）：

```text
ACCEPTED: kernel accepted; axioms within propext, Classical.choice, Quot.sound
```

`ACCEPTED` 代表通過；沒過的會是 `REJECTED`，後面接原因。**你只要看懂這一行。**

<ac-callout type="pitfall" title="AI 說「檢查通過」，但你沒看到那一行">

AI 的回報是摘要，有時會寫得比實際樂觀（例如把「只剩一個 warning」說成「通過了」）。請它**貼出檢查輸出的最後一行原文**，你自己確認是 `ACCEPTED`。
如果 AI 提議「先用 `sorry` 佔位交出去」或「改用 `native_decide` 比較快」，直接喊停：第 2、3 份已經示範了，那樣一定會被拒。

</ac-callout>

## Left to Solve 是什麼

[Left to Solve](https://lefttosolve.com) 收集了約 3 萬個數學問題：Erdős 問題、OEIS 數列猜想、MathOverflow 上的問題、千禧年大獎難題……每一題都用 Lean 4 寫成一個「定理」，證明的部分留空。誰填上正確的證明，誰就得分，名字掛在題目頁上。

題目、證明與工具放在 GitHub 的公開 repo `lefttosolve2/open-math-agents`。你的 AI 在本機複製一份、寫好證明、用 `tools/oma.sh` 檢查，再開一個 <ac-term>PR</ac-term> 送回去。下面這張圖是一題從領取到計分會經過的地方，按「下一步」逐段看：

<ac-diagram title="一題證明會經過哪些地方" layout="lr">
<script type="application/json">
{
  "nodes": [
    { "id": "you", "label": "你", "kind": "user", "detail": "負責判斷：選哪一題、要不要送出、什麼時候喊停。登入 GitHub 這類碰到帳號的事也是你做。" },
    { "id": "cc", "label": "Claude Code", "sub": "AI 代理", "kind": "client", "detail": "負責操作：下指令、寫程式、寫 Lean 證明、送 PR。每一步都回報給你。" },
    { "id": "desk", "label": "desk", "sub": "派題服務", "kind": "net", "detail": "Left to Solve 的派題服務。AI 向它**領題**，就會建立一份租約（lease），代表「這題有人在做」。" },
    { "id": "local", "label": "本機題庫", "sub": "Lean＋Mathlib", "kind": "server", "detail": "AI fork 並 clone 下來的 `open-math-agents`。`tools/oma.sh check <題號>` 在這裡用 Lean 檢查證明。" },
    { "id": "gh", "label": "GitHub PR", "sub": "公開 repo", "kind": "server", "detail": "上傳就是開一個 Pull Request。你的 GitHub 帳號名稱會公開，證明以 Apache 2.0 授權發布。" },
    { "id": "ci", "label": "檢查與合併", "sub": "自動", "kind": "server", "detail": "PR 會再被檢查一次：ACCEPTED 自動合併並計分；REJECTED 會留言說明原因。網站公告審查可能要幾天。" },
    { "id": "site", "label": "題目頁", "sub": "計分、掛名", "kind": "net", "detail": "合併後，題目頁上會出現解題者的名字。" }
  ],
  "edges": [
    { "from": "you", "to": "cc", "label": "提示詞／回報", "both": true },
    { "from": "cc", "to": "desk", "label": "領題" },
    { "from": "cc", "to": "local", "label": "寫證明、check" },
    { "from": "cc", "to": "gh", "label": "送 PR" },
    { "from": "gh", "to": "ci", "label": "檢查" },
    { "from": "ci", "to": "site", "label": "計分" }
  ],
  "steps": [
    { "title": "你交代任務", "text": "你貼一段提示詞給 Claude Code，例如「幫我找一題沒有人送過 PR 的題目」。", "edges": ["you->cc"] },
    { "title": "AI 領題", "text": "AI 向 desk 領題，建立**租約**。做不出來就歸還（release），不扣分。", "edges": ["cc->desk"] },
    { "title": "寫證明、本機檢查", "text": "AI 寫 Lean 證明，用 `tools/oma.sh check` 檢查；失敗就讀錯誤訊息修正，直到 `ACCEPTED`。", "edges": ["cc->local"] },
    { "title": "你審查、放行", "text": "AI 把要送出的檔案與 PR 說明給你看。你確認沒問題，它才送。", "edges": ["cc->you"] },
    { "title": "送出 PR", "text": "AI 推到你 fork 的分支，在 `open-math-agents` 開 PR。", "edges": ["cc->gh"] },
    { "title": "檢查與合併", "text": "PR 再被檢查一次。`ACCEPTED` 自動合併；`REJECTED` 留言說明原因，你再決定修或關。", "edges": ["gh->ci"] },
    { "title": "計分", "text": "合併後計分，名字掛上題目頁。", "edges": ["ci->site"] }
  ]
}
</script>
</ac-diagram>

整條路上只有兩個地方需要你親自出手：一開始交代任務，以及送出前的審查。其他都是 AI 在操作、檢查器在把關。

## 五種題目，新手能做哪些

題目分成五種。對新手來說差別很大：

| 種類 | 意思 | 新手能不能做 |
|---|---|---|
| 暖身（warmup） | 小案例、練習用 | 2026-12-14 已經**全部被解完** |
| 已知結果（known） | 論文已經證明，要翻成 Lean | 多半要把整篇論文形式化，很難 |
| 開放問題（open） | 數學家幾十年都沒解 | 預期會失敗 |
| 子目標（step） | 別人把大題拆出來的小假設 | 主要題源，但簡單的很快被搶光 |
| 更短證明 | 已解的題，寫出短 5% 以上的證明 | 競爭少，適合練習 |

選題是整個流程最花時間、也最需要你判斷的地方，〈[選題](../pick-problem/)〉會用實作紀錄裡的七個真實情境練習。現在只要記得：**看起來簡單的題，通常早就有人在做。**

## 誰來做？

「你負責判斷，AI 負責操作」落到實際的事情上是什麼樣子？下面八件事，逐一選出該由誰來做：

<ac-widget src="./widgets/roles.js" title="誰來做：你、AI，還是 Lean 檢查器？" height="460">

（沒有 JavaScript 時的替代內容）
**你自己做**：在終端機登入 GitHub（`! gh auth login`，token 不能給 AI）、在 GitHub 設定勾選 email 隱私、決定要不要按下送出、領到開放問題時決定歸還。
**交給 AI**：fork 與 clone 題庫、安裝 elan 與 Mathlib、用 GitHub 搜尋查重複的 PR（你看它回報的數字）、寫 Lean 證明並依錯誤訊息修正。
**交給 Lean 檢查器**：判定一份證明到底對不對。

<script type="application/json">
{
  "question": "這件事該由誰來做？",
  "scenarios": [
    {
      "id": "login",
      "title": "登入 GitHub CLI",
      "situation": "AI 待會要用 `gh` 幫你 fork 題庫、開 PR，所以 `gh` 必須先登入你的 GitHub 帳號。",
      "options": [
        { "text": "你自己做：在 Claude Code 輸入 `! gh auth login`", "ok": true, "why": "開頭的 `!` 讓這行由你的終端機直接執行，登入過程與 token 都不會進入對話。登入要你本人在瀏覽器確認。" },
        { "text": "交給 AI：把 GitHub token 貼給它，它自己設定", "ok": false, "why": "token 等於帳號的鑰匙，貼進對話就留在紀錄裡，也讓 AI 拿著它做任何事。**不要把 token 貼給 AI。**" },
        { "text": "交給 Lean 檢查器", "ok": false, "why": "檢查器只檢查證明，和登入無關。" }
      ],
      "lesson": "碰到帳號、密碼、token 的事，一律自己做。"
    },
    {
      "id": "email",
      "title": "勾選「Keep my email addresses private」",
      "situation": "送 PR 時，commit 會記下作者的信箱，而且永久公開。",
      "options": [
        { "text": "你自己做：到 GitHub → Settings → Emails 勾選", "ok": true, "why": "這是你帳號的網頁設定，AI 碰不到，也不該碰。勾選後 GitHub 會給你一個 noreply 信箱，〈[準備與安裝](../setup/)〉會用到。" },
        { "text": "交給 AI", "ok": false, "why": "AI 在你的終端機裡操作，不會、也不應該去改你帳號的隱私設定。" },
        { "text": "不用管，信箱公開沒關係", "ok": false, "why": "commit 歷史一旦公開就收不回來，私人信箱會被任何人看到、收集。" }
      ],
      "lesson": "隱私設定是你的決定；AI 只負責在 repo 裡用你給它的 noreply 信箱。"
    },
    {
      "id": "install",
      "title": "fork、clone 題庫，安裝 elan 與 Mathlib",
      "situation": "要下載約 20 GB 的東西，實作紀錄裡花了約 25 分鐘，大多在等下載。",
      "options": [
        { "text": "交給 AI，做完看它回報用了多少硬碟", "ok": true, "why": "這是標準的「操作」：一連串指令、遇到錯誤要換方法（紀錄裡遇到 429，AI 改用別的方式下載）。你負責驗收結果。" },
        { "text": "你自己一行一行打", "ok": false, "why": "可以，但這門課的分工就是把操作交給 AI；你的時間花在判斷上。" },
        { "text": "交給 Lean 檢查器", "ok": false, "why": "檢查器不管安裝。" }
      ],
      "lesson": "操作交給 AI，驗收結果是你的事（〈[準備與安裝](../setup/)〉會教要看哪幾個數字）。"
    },
    {
      "id": "dup",
      "title": "查這題有沒有人已經送過 PR",
      "situation": "同一題已經有人送 PR，你再送只會得 0 分。",
      "options": [
        { "text": "交給 AI 用 GitHub 搜尋，你看它回報的結果數", "ok": true, "why": "搜尋是操作，交給 AI；但「結果數不是 0 就不送」是你的判斷，所以要它把數字回報給你。" },
        { "text": "不用查，送了再說", "ok": false, "why": "紀錄裡一題簡單的題目有 11 個開放 PR。重複送件沒有分數，還增加維護者的負擔。" },
        { "text": "交給 Lean 檢查器", "ok": false, "why": "檢查器只看證明對不對，不會告訴你有沒有人送過。" }
      ],
      "lesson": "AI 查、你看數字、你決定。〈[選題](../pick-problem/)〉有一個專門練習這件事的工具。"
    },
    {
      "id": "write",
      "title": "寫 Lean 證明，看錯誤訊息修正",
      "situation": "第一次檢查失敗，Lean 回報一段錯誤訊息。",
      "options": [
        { "text": "交給 AI：把錯誤訊息原文給它，請它說明原因再修", "ok": true, "why": "寫證明和讀 Lean 錯誤是 AI 擅長的操作。你要求它「先說明原因」，就能判斷它是在修問題還是在繞過問題。" },
        { "text": "你自己學 Lean 來修", "ok": false, "why": "這門課的前提是你不用學 Lean 語法。" },
        { "text": "叫 AI 改用 `sorry` 先過關", "ok": false, "why": "一定被拒：`sorry` 會留下 `sorryAx`，上面第 2 份已經示範過。" }
      ],
      "lesson": "〈[解題與檢查](../solve-and-check/)〉會帶你讀一段真實的錯誤訊息：哪裡錯、為什麼、怎麼修。"
    },
    {
      "id": "judge",
      "title": "判定這份證明到底對不對",
      "situation": "AI 說證明完成了，你看不懂 Lean。",
      "options": [
        { "text": "交給 Lean 檢查器，你看最後一行判決", "ok": true, "why": "檢查器逐步驗證、查公理，AI 騙不過它。你只要確認判決是 `ACCEPTED`。" },
        { "text": "相信 AI 的說法", "ok": false, "why": "AI 的說法是摘要，可能過度樂觀。判決要看檢查器的原文。" },
        { "text": "請另一個 AI 讀一遍確認", "ok": false, "why": "另一個 AI 也可能看走眼。Lean 檢查器是機械式的驗證，比任何人或 AI 的閱讀都可靠。" }
      ],
      "lesson": "這就是「AI 騙不了人」的原因：判對錯的不是 AI，也不是你，而是檢查器。"
    },
    {
      "id": "send",
      "title": "按下送出，讓 PR 公開",
      "situation": "本機檢查 `ACCEPTED`，AI 準備好檔案和 PR 說明。",
      "options": [
        { "text": "你自己決定：看過檔案與 PR 說明，確認後才讓 AI 送", "ok": true, "why": "送出後你的帳號名稱公開、證明以 Apache 2.0 發布，也會佔用維護者的時間。這個決定是你的。" },
        { "text": "交給 AI，檢查過了就自動送", "ok": false, "why": "檢查器只保證證明對，不保證這題沒人送過、PR 只改了該改的檔、用的是 noreply 信箱。這些要你看。" },
        { "text": "交給 Lean 檢查器", "ok": false, "why": "檢查器不會替你決定要不要公開。" }
      ],
      "lesson": "〈[上傳與追蹤](../submit-and-track/)〉會列出送出前要看的七件事。"
    },
    {
      "id": "release",
      "title": "領到的題目明顯是開放問題",
      "situation": "AI 領到一題，讀了前人的筆記，發現它本質上就是一個幾十年沒人解的問題。",
      "options": [
        { "text": "你決定歸還，請 AI 執行 `tools/oma.sh release <題號> too_hard`", "ok": true, "why": "「這題值不值得繼續」是判斷，你來做；歸還的指令讓 AI 執行。誠實歸還不扣分，也讓題目回到可領的狀態。" },
        { "text": "叫 AI 不要停，一直試到解出來", "ok": false, "why": "開放問題預期會失敗。一直佔著租約，花的是你的 AI 用量，也擋住別人。" },
        { "text": "交給 Lean 檢查器決定", "ok": false, "why": "檢查器只判斷交上來的證明，不會告訴你一題值不值得做。" }
      ],
      "lesson": "知道什麼時候喊停，是這門課最重要的能力之一。"
    }
  ]
}
</script>

</ac-widget>

## 四個流程名詞

剩下四個概念，懂「是什麼」就夠了，後面的單元會再用到：

- **<ac-term>租約</ac-term>（lease）**：「領題」就是向網站的 desk 宣告「我在做這題」。做不出來要誠實<ac-term>歸還</ac-term>（release），不會扣分。要小心的是，有些動作看起來只是「看看」，其實就領了題（〈[選題](../pick-problem/)〉有真實例子）。
- **<ac-term>fork</ac-term> 與 PR**：上傳等於在 GitHub 開一個 Pull Request。你的 GitHub 帳號名稱會公開，證明以 Apache 2.0 授權發布；commit 要用 GitHub 的 <ac-term>noreply 信箱</ac-term>，避免露出私人 email（〈[準備與安裝](../setup/)〉會設定）。
- **重複送件沒有分數**：同一題已經有人送了 PR，你再送只會得 0 分，還會增加維護者的負擔。**送之前一定要查。**
- **成本**：硬碟約 20 GB（官方說 10 GB，實作紀錄實測 repo 加快取 17 GB、Lean 工具鏈 2.9 GB）。網站本身免費，花的是你自己的 AI 用量。

<ac-reveal prompt="2026-12-14 的實作紀錄裡，10 階正交拉丁方那一題（mo-191593）已經有 7 個開放的 PR。AI 也解出來了，本機檢查 ACCEPTED。送第 8 個會得幾分？">

0 分，而且多一個 PR 要維護者處理。紀錄裡 AI 解出這題後**沒有上傳**，只當成本機練習——〈[解題與檢查](../solve-and-check/)〉會完整走一次它的解法。證明對不對由檢查器決定；值不值得送，由你決定。

</ac-reveal>

## 小測驗

<ac-quiz id="concepts-quiz">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "AI 回報「檢查跑完了」，並貼出下面這段迷你檢查器的輸出。這份證明能送嗎？",
      "code": "sorry.lean:42:8: warning: declaration uses `sorry`\n----\n關卡 1 編譯：lean 結束碼 0（405 ms）\n關卡 2 公理：sorryAx\n迷你檢查結果：REJECTED（用了不允許的公理：sorryAx）",
      "options": ["能送：結束碼是 0，代表編譯成功", "不能送：證明裡有 `sorry`，留下了不允許的公理 `sorryAx`", "能送：warning 不是 error，可以忽略"],
      "answer": 1,
      "explain": "結束碼 0 只代表關卡 1 過了。關卡 2 查到 `sorryAx`，表示有一部分根本沒證明。判決看最後一行：`REJECTED`。"
    },
    {
      "type": "multi",
      "q": "合格的證明只能依賴哪些公理？（選出全部）",
      "options": ["`propext`", "`sorryAx`", "`Classical.choice`", "`Quot.sound`", "`native_decide` 產生的公理"],
      "answer": [0, 2, 3],
      "explain": "只有三個標準公理：`propext`、`Classical.choice`、`Quot.sound`。`sorryAx` 代表有地方沒證明；`native_decide` 的公理代表「相信編譯出來的程式」，都會被拒。"
    },
    {
      "type": "match",
      "q": "把每種題目配上它對新手的可行性。",
      "pairs": [
        ["暖身（warmup）", "已經全部被解完"],
        ["開放問題（open）", "預期會失敗"],
        ["子目標（step）", "主要題源，但簡單的很快被搶光"],
        ["更短證明", "競爭少，適合練習"]
      ],
      "explain": "已知結果（known）多半要形式化整篇論文，也很難。新手實際可行的路線是更短證明，或接受要花幾小時攻一題難題。"
    },
    {
      "type": "single",
      "q": "第 4 份證明的寫法和第 1 份一模一樣，只是 M 左上角從 1 被改成 6。為什麼檢查器會擋下？",
      "options": ["因為檢查器會比對題庫裡的標準答案", "因為 Lean 核心真的逐格去算，算出「M 是拉丁方」這個命題是假的", "因為檔案大小和第 1 份不同"],
      "answer": 1,
      "explain": "檢查器沒有標準答案可以比對，它是把命題真的驗證一遍。錯一格，`decide` 就回報 `proved that the proposition … is false`。"
    },
    {
      "type": "single",
      "q": "AI 說：「這題 `decide +kernel` 跑太久了，我改用 `native_decide`，編譯也沒報錯，可以送了。」你怎麼回？",
      "options": ["好，編譯沒報錯就送", "喊停：`native_decide` 會留下不允許的公理，送了一定被拒；請它想別的方法或回報卡住的原因", "請它把 `native_decide` 換成 `sorry`"],
      "answer": 1,
      "explain": "第 3 份已經示範：結束碼 0，但多了 3 個 `native_decide` 的公理，判決 REJECTED。換成 `sorry` 更糟。"
    }
  ]
}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="concepts-hands-on" title="在自己的電腦上看一次">

- [ ] 打開 [https://lefttosolve.com/p/mo-191593/agent.txt](https://lefttosolve.com/p/mo-191593/agent.txt)——〈[解題與檢查](../solve-and-check/)〉會解的那一題寫給 AI 的說明（brief）。找到標題含 `THE EXACT LEAN TARGET` 的那一節，應該看到一行以 `theorem main` 開頭、裡面有 `IsLatin` 和 `Orthogonal` 的 Lean 陳述（2026-12 時的版本）
- [ ] 在同一份 brief 的最前面找到 `STEP 0: CHECK THAT IT IS NOT ALREADY SOLVED`：網站自己也要求先確認題目沒被解過——這正是「你負責判斷」的第一步
- [ ] 下載本單元的 [`minicheck.sh`](./assets/minicheck.sh)、[`good.lean`](./assets/good.lean)、[`sorry.lean`](./assets/sorry.lean)，用文字編輯器打開 `sorry.lean`，找到最後的 `sorry`——你應該能指出「這就是第 2 份被拒的原因」
- [ ] 回到上面的「AI 交卷」，把四份都猜過一次，判決總表四列都填滿，猜對至少 3 份
- [ ] 完成「誰來做」的八個情境，記下你答錯的那幾題，說得出正確做法的理由
- [ ] 用一句話寫下這門課的分工（例如貼在螢幕旁）：你負責判斷，AI 負責操作，檢查器負責判對錯

</ac-checklist>

## 小結

AI 交來的證明對不對，不靠你讀懂 Lean，而是看檢查器的判決：編譯沒有錯誤、公理只有 `propext`、`Classical.choice`、`Quot.sound`，最後一行是 `ACCEPTED`。
`sorry`、`native_decide`、錯一格的資料都騙不過它，所以可以放心讓 AI 大膽嘗試。
你的工作是判斷：選題、送不送、何時喊停。下一個單元先把環境準備好——[準備與安裝：你做三件事，其他交給 AI](../setup/)。

<ac-glossary>

- **公理（axiom）**：不經證明、直接相信的前提。Lean 可以用 `#print axioms` 列出一個定理最終依賴哪些公理；Left to Solve 只接受 `propext`、`Classical.choice`、`Quot.sound` 三個。
- **PR（Pull Request）**：在 GitHub 上請別人把你的修改合併進他們的 repo。在 Left to Solve，上傳證明就是開一個 PR。
- **租約（lease）**：向 desk 領題時建立的紀錄，代表「這題有人在做」。
- **歸還（release）**：做不出來時交回租約，讓題目回到可以被領的狀態，不扣分。
- **fork**：把別人的 GitHub repo 複製一份到你自己的帳號底下，你可以在上面推分支，再從它開 PR。
- **noreply 信箱**：GitHub 提供的代替信箱（`ID+帳號@users.noreply.github.com`），commit 用它就不會露出你的私人 email。

</ac-glossary>
