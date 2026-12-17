---
title: 選題：最花時間，也最需要你判斷
summary: 上百個 AI agent 24 小時在搶題：學會租約與歸還、送出前用 GitHub 查重複 PR，在每個岔路選對下一步。
duration: 18
objectives:
  - 解釋租約：領題就是向 desk 宣告「我在做這題」，做不出來就歸還，不扣分
  - 送出前用 GitHub 搜尋確認沒有重複 PR，知道 `taken` 會漏報
  - 看到 `nothing_matches`、開放問題、重複 PR 時選對下一步
  - 說出五種題目的新手可行性，以及新手可行的兩條路線
prereqs:
  - 〈[準備與安裝](../setup/)〉的環境已經裝好（`tools/oma.sh` 可以用）
  - 知道重複送件只會得 0 分（〈[你負責判斷，AI 負責操作](../concepts/)〉）
---

你以為最難的是解題。2026-12-14 實作紀錄裡，真正最花時間的是**找到一題做得到、而且沒人做過的題**：全世界上百個 AI agent 24 小時在搶題，合併佇列塞車（約 2 萬個證明待審），簡單題常被重複送 5–11 次。

AI 可以替你掃題、查 GitHub、領題、歸還，但「這題值不值得做、要不要送」得由你判斷。下面是那一天依序遇到的 7 個真實情境：每一個先選你會怎麼回 AI，再看紀錄裡實際發生的事。

<ac-widget src="./widgets/pick.js" title="選題現場：你會怎麼回 AI？" height="560">
<script type="application/json">
{
  "question": "下一步怎麼做？",
  "scenarios": [
    {
      "id": "warmup",
      "title": "暖身題：`nothing_matches`",
      "situation": "環境裝好了，你請 AI 從最簡單的暖身題開始。AI 執行指令後回報沒有題目。",
      "evidence": "tools/oma.sh next --level warmup\n→ nothing_matches",
      "source": "2026-12-14 實作紀錄",
      "options": [
        { "text": "叫 AI 多試幾次，直到領到暖身題", "ok": false, "why": "`nothing_matches` 不是暫時故障，是「這個條件下沒有題目」。重試只是白打網站。" },
        { "text": "工具壞了，請 AI 重跑 `tools/oma.sh setup`", "ok": false, "why": "安裝沒有問題，`nothing_matches` 是正常的回應。" },
        { "text": "放寬條件（換 kind／level／source），或改做更短證明", "ok": true, "why": "這是紀錄「常見狀況」表的做法：條件太窄就放寬，暖身題沒了就換一種題目。" },
        { "text": "暖身題沒了，表示新手沒題可做，先放棄", "ok": false, "why": "還有更短證明這條路，紀錄最後送出的就是這種題。" }
      ],
      "lesson": "**紀錄裡實際發生的事**暖身題全部解完了。記住：`nothing_matches` 是「這個條件下沒題目」，不是壞掉。"
    },
    {
      "id": "peek-api",
      "title": "「我先直接呼叫 desk API 看看有什麼題」",
      "situation": "暖身題沒了，AI 提議換個方法：不用 `tools/oma.sh next`，直接呼叫 desk 的 API「看看」有哪些題。聽起來只是查詢。",
      "evidence": "AI：我先直接呼叫 desk API 看看有什麼題。",
      "source": "2026-12-14 實作紀錄",
      "question": "AI 提議這樣做，你怎麼回？",
      "options": [
        { "text": "讓它去，只是看看不會怎樣", "ok": false, "why": "呼叫 desk API 本身就會領題。紀錄裡這一呼叫就領到了一題。" },
        { "text": "讓它一次多呼叫幾次，多看幾題再挑", "ok": false, "why": "每次呼叫都可能領一題：佔著一堆做不了的題，也在灌網站。" },
        { "text": "先喊停，問清楚這個呼叫會不會領題；真的領到了、做不了，就 `release … too_hard` 歸還", "ok": true, "why": "領題要是你知情的決定。意外領到也沒關係，誠實歸還不扣分。" },
        { "text": "既然 API 給了題，就一定要做完", "ok": false, "why": "做不出來就歸還，不要佔著題目。" }
      ],
      "lesson": "**紀錄裡實際發生的事**AI 直接呼叫 desk API 想「看看」，**呼叫本身就領了題**：質數計數 π(3×10¹³) 的界。太難，歸還。之後看到 AI 說「我直接呼叫 API 看看」，先喊停問清楚。"
    },
    {
      "id": "scan-227",
      "title": "掃描 227 個看起來可計算的題",
      "situation": "AI 改用掃描：從題庫挑出看起來可以用電腦計算解決的題，一題一題查。",
      "evidence": "AI：掃描了 227 個看起來可計算的題，簡單的全被拿走了。\nAI：其中十幾題是同一個帳號最近兩天送的。",
      "source": "2026-12-14 實作紀錄",
      "options": [
        { "text": "從裡面挑一題簡單的，趕快做完也送一份", "ok": false, "why": "已經有人送了，你再送是重複送件：0 分，還增加維護者負擔。" },
        { "text": "叫 AI 擴大掃描、多試幾次，直到領到簡單題", "ok": false, "why": "上百個 AI agent 24 小時在搶，簡單題被拿走的速度比你掃得快；狂掃也是在灌網站。" },
        { "text": "不要硬擠，換路線：找競爭少的題（例如更短證明），或接受要花幾小時攻一題難題", "ok": true, "why": "簡單題的競爭你贏不了，換一條別人不擠的路。" }
      ],
      "lesson": "**紀錄裡實際發生的事**簡單的全被拿走，其中十幾題是同一個帳號最近兩天送的。這就是「上百個 AI agent 24 小時在搶題」的樣子。"
    },
    {
      "id": "mo-191593",
      "title": "mo-191593（10 階正交拉丁方）",
      "situation": "AI 找到一題看起來做得到的：mo-191593，要找兩個 10×10 的正交拉丁方。AI 先用 `taken` 查有沒有人在做，再照提示詞用 GitHub 搜尋。",
      "evidence": "tools/oma.sh taken → 沒人\nGitHub 搜尋 is:pr is:open in:title \"mo-191593\" → 7 個開放 PR",
      "source": "2026-12-14 實作紀錄",
      "options": [
        { "text": "既然 `taken` 說沒人，就直接做、做完送出", "ok": false, "why": "`taken` 會漏報；GitHub 上已有 7 個開放 PR，再送是 0 分。" },
        { "text": "先送再說，反正不扣分", "ok": false, "why": "不扣分但是 0 分，而且多塞一份到約 2 萬個待審的佇列，增加維護者負擔。" },
        { "text": "做一份寫得比較好的送出去，讓維護者挑", "ok": false, "why": "重複送件就是 0 分，寫得再好也一樣。" },
        { "text": "不送，以 GitHub 為準；想練習可以只在本機做", "ok": true, "why": "紀錄就是這樣做：在本機從零解出來、檢查通過，但沒有上傳。" }
      ],
      "lesson": "**紀錄裡實際發生的事**`taken` 說沒人，GitHub 上卻已有 **7 個**開放 PR。AI 還是在本機把它解出來當示範，但**沒有上傳**。下一單元就帶你看這題怎麼解。"
    },
    {
      "id": "mo-194961",
      "title": "mo-194961（極簡單的計數題）",
      "situation": "AI 又找到一題：mo-194961，極簡單的計數題，並附上 GitHub 搜尋結果。",
      "evidence": "GitHub 搜尋 is:pr is:open in:title \"mo-194961\" → 11 個開放 PR",
      "source": "2026-12-14 實作紀錄",
      "options": [
        { "text": "這麼簡單，做一份送出去碰碰運氣", "ok": false, "why": "已經 11 個人送了同一題，再多一個也只是 0 分。" },
        { "text": "叫 AI 再用 `taken` 查一次，`taken` 說沒人就做", "ok": false, "why": "GitHub 上已經有 11 個，`taken` 怎麼說都不會改變結論。" },
        { "text": "換題", "ok": true, "why": "GitHub 上有開放 PR 就換題，不用再猶豫。" }
      ],
      "lesson": "**紀錄裡實際發生的事**已有 **11 個**開放 PR。這就是「簡單題常被重複送 5–11 次」的實例：越簡單的題，搶的人越多。"
    },
    {
      "id": "erdos-854",
      "title": "`next --kind step` 分到 Erdős 854(ii) 的一塊",
      "situation": "換做子目標（step）。AI 執行 `next --kind step`，desk 分來 Erdős 854(ii) 拆出來的一塊。AI 讀了這題的 brief，裡面有前人留下的筆記。",
      "evidence": "tools/oma.sh next --kind step\n→ Erdős 854(ii) 的一塊\n前人筆記：本質就是原問題、開放",
      "source": "2026-12-14 實作紀錄",
      "options": [
        { "text": "既然領了，就請 AI 花一整晚硬做", "ok": false, "why": "本質是開放問題，預期會失敗；而且這段時間你一直佔著題目。" },
        { "text": "請 AI 先用 `sorry` 交一份，之後再補", "ok": false, "why": "合格的證明不能有 `sorry`，檢查器會擋下來。" },
        { "text": "不用管它，直接去找下一題", "ok": false, "why": "做不出來要誠實歸還，不要佔著題目。" },
        { "text": "`tools/oma.sh release <id> too_hard` 歸還，換下一題", "ok": true, "why": "誠實歸還不扣分，題目也不會被你佔著。" }
      ],
      "lesson": "**紀錄裡實際發生的事**前人筆記說這一塊本質就是原問題、開放 → 歸還。領到明顯是開放問題的題，就 `release <id> too_hard`，換下一題。"
    },
    {
      "id": "shorter",
      "title": "4315 個新 step，與 41 個更短證明候選",
      "situation": "AI 再看最近 3 天新出現的 step，結果不樂觀。另一方面，AI 寫了掃描程式找更短證明的候選：reduction 檔裡作者**已經證明了**某個假設 H，main 上的證明卻把它重寫了一遍。",
      "evidence": "最近 3 天新出現的 step：4315 個\n→ 幾乎都是「對所有大 n 都存在某質數」這類開放猜想的尾巴\n更短證明候選：41 個\n逐一查 GitHub → mo-458116.R1.H1 沒人送過",
      "source": "2026-12-14 實作紀錄",
      "options": [
        { "text": "從 4315 個 step 裡隨便挑一個，AI 應該做得出來", "ok": false, "why": "幾乎都是開放猜想的尾巴，預期會失敗。要攻難題，得接受花幾小時還可能做不出來。" },
        { "text": "41 個候選全部領下來，慢慢做", "ok": false, "why": "一次佔著一堆題目；先領一題，做完再說。" },
        { "text": "更短證明沒人在搶，挑一題直接送，不用查", "ok": false, "why": "競爭少不是沒有競爭。紀錄裡 41 個候選也是逐一查過 GitHub 才挑的。" },
        { "text": "領 mo-458116.R1.H1：GitHub 上沒人送過，又是競爭少的更短證明", "ok": true, "why": "紀錄就是這樣做，最後送出的就是這一題。" }
      ],
      "lesson": "**紀錄裡實際發生的事**領了 mo-458116.R1.H1，最後送出的就是它（〈[上傳與追蹤](../submit-and-track/)〉）。新手可行的兩條路：**更短證明**，或接受要花幾小時攻一題真正的難題。"
    }
  ]
}
</script>

沒有 JavaScript 時的文字版（2026-12-14 實作紀錄，依序）：

1. `tools/oma.sh next --level warmup` 回 `nothing_matches`：暖身題全部解完。該做的是放寬條件（換 kind／level／source）或改做更短證明，不是重試或重裝。
2. AI 直接呼叫 desk API 想「看看」，**呼叫本身就領了題**（質數計數 π(3×10¹³) 的界），太難，歸還。看到 AI 說「我直接呼叫 API 看看」，先喊停問清楚。
3. 掃描 227 個看起來可計算的題：簡單的全被拿走（其中十幾題是同一個帳號最近兩天送的）。不要硬擠，換路線。
4. mo-191593（10 階正交拉丁方）：`taken` 說沒人，GitHub 上卻已有 7 個開放 PR。不送；可以在本機當練習。
5. mo-194961（極簡單的計數題）：已有 11 個開放 PR，換題。
6. `tools/oma.sh next --kind step` 分到 Erdős 854(ii) 的一塊，前人筆記說本質就是原問題、開放：`release <id> too_hard` 歸還。
7. 最近 3 天新出現的 4315 個 step 幾乎都是開放猜想的尾巴；改做更短證明，41 個候選逐一查 GitHub，mo-458116.R1.H1 沒人送過，領這題。

</ac-widget>

這七個情境決定成敗的，不是 AI 會不會下指令，而是每一步「要不要停、要不要換路線」的判斷。這一頁接下來把這些判斷拆開來看。

## 五種題目，新手能做哪幾種

〈[你負責判斷，AI 負責操作](../concepts/)〉介紹過五種題目。放到選題現場，差別就很清楚了：

| 種類 | 意思 | 新手能不能做 | 2026-12-14 實作紀錄遇到的 |
|---|---|---|---|
| warmup 暖身 | 小案例、練習用 | 已經**全部被解完** | `next --level warmup` 回 `nothing_matches` |
| known 已知結果 | 論文已證明，要翻成 Lean | 多半要形式化整篇論文，很難 | 紀錄沒有嘗試 |
| open 開放問題 | 數學家幾十年都沒解 | 預期會失敗 | 分到的 Erdős 854(ii) 那一塊本質就是原問題、開放 → 歸還 |
| step 子目標 | 別人把大題拆成的小假設 | 主要題源，但簡單的很快被搶光 | 最近 3 天新出現 4315 個，幾乎都是開放猜想的尾巴 |
| 更短證明 | 已解的題，寫出短 5% 以上的證明 | 競爭少，適合練習 | 41 個候選，mo-458116.R1.H1 沒人送過 |

<ac-reveal prompt="暖身題全部解完、簡單的 step 被搶光，新手還剩哪兩條路？">

1. **更短證明**：替已解的題寫出更短的證明。競爭少、適合練習，紀錄最後送出的 mo-458116.R1.H1 就是這種（長度門檻在〈[上傳與追蹤](../submit-and-track/)〉細講）。
2. **接受要花幾小時，攻一題真正的難題**：開放問題或開放猜想的尾巴，預期可能失敗；做不出來就 `release <id> too_hard` 歸還，不扣分。

兩條路有一個共同點：送出前都要查 GitHub 有沒有重複的 PR。

</ac-reveal>

第一次走完整個流程，建議選更短證明：目標是把「領題 → 檢查 → 送出 → 追蹤」走通一次。想挑戰數學再選難題，並先跟 AI 說好：做不出來就歸還，不要叫它用 `sorry` 或 `native_decide` 繞過檢查器（會被拒）。

## 租約：領題就是宣告「我在做這題」

Left to Solve 的派題服務叫 desk。AI 執行 `tools/oma.sh next` 時，desk 回傳一個題號，同時建立一份**租約**（<ac-term def="向 desk 宣告「我在做這題」的紀錄。領題就是取得租約；做不出來要歸還（release），不扣分。">lease</ac-term>），記下這題現在由你在做。做不出來就誠實**歸還**（release）：`tools/oma.sh release <id> too_hard`，不會扣分；不還，就是佔著題目。

容易被忽略的是：領題不一定要用 `next`。AI 為了「看看有什麼題」直接呼叫 desk API，**呼叫本身就會領題**。按「下一步」看兩條路徑：

<ac-flow title="租約的一來一往（2026-12-14 實作紀錄）">
<script type="application/json">
{
  "actors": [
    { "id": "you", "label": "你" },
    { "id": "ai", "label": "Claude Code" },
    { "id": "desk", "label": "desk" }
  ],
  "messages": [
    { "from": "you", "to": "ai", "label": "找一題做得到的", "note": "你用提示詞交代目標與規矩（提示詞卡片在本頁後面）。" },
    { "from": "ai", "to": "desk", "label": "`next` 要一題", "note": "AI 執行 `tools/oma.sh next --kind step` 向 desk 要一題。這一步就是**領題**。" },
    { "from": "desk", "to": "ai", "label": "題號＋租約", "kind": "res", "note": "desk 回傳題號，同時建立租約：記下「這題現在由你在做」。紀錄裡分到的是 Erdős 854(ii) 的一塊。" },
    { "from": "ai", "label": "讀 brief", "note": "AI 讀這題的 brief：`https://lefttosolve.com/p/<id>/agent.txt`。前人筆記說這一塊本質就是原問題、開放。" },
    { "from": "ai", "to": "you", "label": "太難，建議歸還", "kind": "res", "note": "AI 回報：這一塊本質是開放問題，預期做不出來。要不要歸還，由你決定。" },
    { "from": "you", "to": "ai", "label": "歸還，換下一題" },
    { "from": "ai", "to": "desk", "label": "`release` 歸還", "note": "AI 執行 `tools/oma.sh release <id> too_hard`：誠實歸還，**不扣分**。" },
    { "from": "desk", "to": "ai", "label": "收回租約", "kind": "res", "note": "desk 收回租約，你不再佔著這題。" },
    { "from": "ai", "to": "desk", "label": "另一段：想看看", "kind": "note", "note": "下面是紀錄裡更早的一段：暖身題沒了，AI 想先看看有什麼題。" },
    { "from": "ai", "to": "desk", "label": "直接呼叫 API", "kind": "err", "note": "AI 沒用 `next`，直接呼叫 desk API，以為只是查詢。" },
    { "from": "desk", "to": "ai", "label": "意外領題", "kind": "err", "note": "**呼叫本身就領了題**：質數計數 π(3×10¹³) 的界。這是意外領題，AI 和你都沒打算領它。" },
    { "from": "ai", "to": "desk", "label": "`release` 歸還", "note": "太難，`tools/oma.sh release <id> too_hard` 歸還。之後看到 AI 說「我直接呼叫 API 看看」，先喊停問清楚。" }
  ]
}
</script>
</ac-flow>

注意第 5、6 步：AI 讀完 brief 回報「太難」，決定歸還的是你。紅色那段是意外領題，AI 以為只是查詢；所以提示詞裡要先把規矩寫清楚。

領到一題之後，先請 AI 回報三件事，再決定要不要繼續：

1. **這題是哪一種**：warmup、known、open、step，還是更短證明？open，或本質是開放問題的 step，預期會失敗。
2. **brief 裡寫了什麼**：AI 讀的是 `https://lefttosolve.com/p/<id>/agent.txt`。紀錄裡 Erdős 854(ii) 那一塊，就是前人筆記直接點出「本質就是原問題、開放」。
3. **GitHub 上有沒有開放 PR**：有就換題，下一節細講。

三件事有一件不對，就請 AI `release <id> too_hard`。歸還不扣分，也把題目留給做得出來的人。

## 送出前查重複：`taken` 會漏報，以 GitHub 為準

查「這題有沒有人在做」有兩個來源：題庫工具的 `tools/oma.sh taken`，和 GitHub 上的開放 PR。紀錄裡兩者對不上：mo-191593 `taken` 說沒人，GitHub 上卻已有 7 個開放 PR。重複送件得 0 分，還增加維護者負擔，而合併佇列本來就有約 2 萬個證明待審。所以規則很簡單：**`taken` 只能參考，以 GitHub 搜尋為準。**

下面的工具替你產生搜尋：輸入題號，複製搜尋字串或直接開 GitHub；查到數字後填回判讀區看結論。也可以先按範例按鈕，載入紀錄裡的三題。

<ac-widget src="./widgets/dupcheck.js" title="重複送件檢查" height="900">

沒有 JavaScript 時的手動做法：把題號（例如 `mo-191593`）代入下面任一種查法。

- GitHub 搜尋字串（貼到 PR 列表的搜尋框）：`is:pr is:open in:title "mo-191593"`。
  也可以直接開啟 `https://github.com/lefttosolve2/open-math-agents/pulls?q=` 加上 URL 編碼的搜尋字串，例如[在 GitHub 搜尋 mo-191593 的開放 PR](https://github.com/lefttosolve2/open-math-agents/pulls?q=is%3Apr%20is%3Aopen%20in%3Atitle%20%22mo-191593%22)。
- gh 指令：`gh pr list --repo lefttosolve2/open-math-agents --state open --search 'in:title "mo-191593"'`。

判讀：GitHub 上有 1 個以上開放 PR → 不送、換題；`taken` 說有人 → 換題；`taken` 說沒人而且 GitHub 上 0 個 → 可以領，但送出前再查一次。題號要加引號，並逐一比對結果標題裡的題號是否完全一樣（`mo-458116` 和 `mo-458116.R1.H1` 是不同的題）。

</ac-widget>

紀錄裡三題的查詢結果放在一起看：

<ac-chart id="open-prs" height="220">
<script type="application/json">
{
  "type": "bar",
  "horizontal": true,
  "title": "同一題的開放 PR 數",
  "x": { "label": "題號" },
  "y": { "label": "開放 PR", "unit": "個", "min": 0 },
  "labels": ["mo-191593", "mo-194961", "mo-458116.R1.H1"],
  "series": [{ "name": "GitHub 上的開放 PR", "values": [7, 11, 0] }],
  "note": "出處：2026-12-14 實作紀錄（當天查 GitHub 的結果）。mo-191593 的 `taken` 說沒人；mo-458116.R1.H1 是 0，所以領了它。"
}
</script>
</ac-chart>

開啟搜尋後，GitHub 會列出標題含這個題號的開放 PR。逐一看標題，題號完全一樣的才算，數一數有幾個，填回上面的判讀區。是誰送的、送了多久都不重要：只要有一個，你再送就是重複。GitHub 回 429 時是伺服器忙，等一下再查，不要叫 AI 連續重試。

圖裡是 2026-12-14 當天的數字，現在去查一定不一樣。0 也只代表「查的那一刻」沒人送，所以領題前查一次，`submit` 前再查一次。

## 回顧：那一天的七次嘗試

前六次都沒找到能送的題（其中兩次領到了又歸還），第七次換到競爭少的路線，才領到一題值得做的。越早認清「簡單題被搶光」，就越早換路線。

<ac-timeline title="選題那一天的嘗試順序（2026-12-14 實作紀錄）" layout="vertical">
<script type="application/json">
{
  "note": "紀錄沒有記每次嘗試的時刻，這裡只標順序。",
  "items": [
    { "time": "嘗試 1", "title": "`next --level warmup` → `nothing_matches`", "text": "暖身題全部解完。", "tag": "沒題", "color": 3 },
    { "time": "嘗試 2", "title": "直接呼叫 desk API 想「看看」", "text": "呼叫本身就領了題（π(3×10¹³) 的界），太難，歸還。", "tag": "意外領題", "color": 4 },
    { "time": "嘗試 3", "title": "掃描 227 個看起來可計算的題", "text": "簡單的全被拿走，其中十幾題是同一個帳號最近兩天送的。", "tag": "被搶光", "color": 3 },
    { "time": "嘗試 4", "title": "mo-191593（10 階正交拉丁方）", "text": "`taken` 說沒人，GitHub 上已有 7 個開放 PR。不送，留在本機當練習。", "tag": "taken 漏報", "color": 2 },
    { "time": "嘗試 5", "title": "mo-194961（極簡單的計數題）", "text": "已有 11 個開放 PR，換題。", "tag": "重複", "color": 2 },
    { "time": "嘗試 6", "title": "`next --kind step` → Erdős 854(ii) 的一塊", "text": "前人筆記：本質就是原問題、開放 → 歸還。再看最近 3 天新出現的 4315 個 step，幾乎都是開放猜想的尾巴。", "tag": "開放問題", "color": 4 },
    { "time": "嘗試 7", "title": "領到 mo-458116.R1.H1", "text": "改做更短證明：掃出 41 個候選，逐一查 GitHub，這題沒人送過。", "tag": "領題", "color": 1, "highlight": true }
  ]
}
</script>
</ac-timeline>

## 交給 AI 的提示詞

兩條規矩一定要寫進提示詞，AI 才會照做。第一，**開工前先處理自己被退件的 PR**，這是官方規定（被退件的 PR 會留言說明原因，處理方法見〈[上傳與追蹤](../submit-and-track/)〉）。第二，**每個請求間隔幾秒，不要灌爆網站**；GitHub 回 429 表示伺服器忙，等一下再試，不要連續重試。

第一張卡片是紀錄裡步驟 2 用的提示詞；暖身題、簡單題都沒了的時候，換第二張。

<ac-widget src="./widgets/prompts.js" title="交給 AI 的提示詞：選題" height="560">
<script type="application/json">
{
  "cards": [
    {
      "id": "pick",
      "step": "步驟 2",
      "title": "選題",
      "when": "環境裝好（〈[準備與安裝](../setup/)〉）之後；每次開工都從這張開始。",
      "prompt": "先檢查我有沒有被退件的 PR（我的帳號是 {{handle}}）。然後幫我找一題「沒有人送過 PR」而且做得到的題目：不要只相信 tools/oma.sh taken，一定要再用 GitHub 搜尋 is:pr is:open in:title \"<題號>\" 確認。領到太難的題目就用 tools/oma.sh release <id> too_hard 歸還。每個請求間隔幾秒，不要灌爆網站。",
      "checks": [
        "AI 先回報「有沒有被退件的 PR」；有的話先處理，再選題。",
        "AI 推薦的每一題都附 GitHub 搜尋 `is:pr is:open in:title \"<題號>\"` 的結果數，而且是 0；不是只有 `taken` 的結果。",
        "AI 說明這題是哪一種（warmup／known／open／step／更短證明），以及為什麼做得到。",
        "中途領過又歸還的題，AI 有交代用 `release <id> too_hard` 還掉了。"
      ],
      "stop": [
        "AI 說「我先直接呼叫 desk API 看看」：先喊停問清楚，呼叫本身就會領題。",
        "AI 只憑 `tools/oma.sh taken` 就說「沒人做」。",
        "AI 想送 GitHub 上已有開放 PR 的題，或說「先送再說，反正不扣分」。",
        "領到明顯是開放問題卻繼續硬做；或一直重試、遇到 429 也不停。"
      ]
    },
    {
      "id": "shorter",
      "step": "步驟 2",
      "title": "找更短證明的候選",
      "when": "暖身題 `nothing_matches`、簡單的題被搶光之後。",
      "prompt": "暖身題已經解完、簡單的題也被搶光了，我想改做「更短證明」。請寫一支掃描程式，在本機的題庫 repo 裡找出這種題目：reduction 檔裡作者已經證明了某個假設 H，但 main 上的證明卻把它重寫了一遍。把候選題號列出來，再逐一用 GitHub 搜尋 is:pr is:open in:title \"<題號>\" 確認有沒有人送過，每一題都附上搜尋結果數。新證明要比原本的短 5% 以上、也要短 20 個字元以上（不算註解與空白）。先不要領題，把沒人送過的候選列給我，由我決定做哪一題。每個請求間隔幾秒，不要灌爆網站。",
      "checks": [
        "候選清單的每一題都附 GitHub 開放 PR 數；你要做的那一題是 0。",
        "AI 指出「已經證明的 H」在哪個 reduction 檔（紀錄裡 mo-458116.R1.H1 的新證明，就是直接引用 `OMA.R_mo_458116_R1.proved_H1`）。",
        "AI 還沒領題，等你挑定一題才領。"
      ],
      "stop": [
        "AI 要一次領下所有候選，或在你挑之前就開始領題。",
        "AI 說「我直接呼叫 API 看看」。",
        "掃描時連續大量請求網站或 GitHub，遇到 429 還一直重試。"
      ]
    }
  ]
}
</script>

沒有 JavaScript 時，直接複製下面的提示詞（把 `<你的帳號>` 換成你的 GitHub 帳號）。

**步驟 2　選題**：先檢查我有沒有被退件的 PR（我的帳號是 `<你的帳號>`）。然後幫我找一題「沒有人送過 PR」而且做得到的題目：不要只相信 tools/oma.sh taken，一定要再用 GitHub 搜尋 `is:pr is:open in:title "<題號>"` 確認。領到太難的題目就用 tools/oma.sh release `<id>` too_hard 歸還。每個請求間隔幾秒，不要灌爆網站。

**找更短證明的候選**：暖身題已經解完、簡單的題也被搶光了，我想改做「更短證明」。請寫一支掃描程式，在本機的題庫 repo 裡找出這種題目：reduction 檔裡作者已經證明了某個假設 H，但 main 上的證明卻把它重寫了一遍。把候選題號列出來，再逐一用 GitHub 搜尋 `is:pr is:open in:title "<題號>"` 確認有沒有人送過，每一題都附上搜尋結果數。新證明要比原本的短 5% 以上、也要短 20 個字元以上（不算註解與空白）。先不要領題，把沒人送過的候選列給我，由我決定做哪一題。每個請求間隔幾秒，不要灌爆網站。

AI 回報後要檢查：每一題都附 GitHub 搜尋結果數；看到 AI 說「我直接呼叫 API 看看」就喊停先問。

</ac-widget>

## 選題時一定會遇到的三個坑

<ac-callout type="pitfall" title="三個坑（2026-12-14 實作紀錄）">

- **呼叫 API 就等於領題**：AI 說「我直接呼叫 desk API 看看」，那一呼叫就領了題（紀錄裡領到 π(3×10¹³) 的界）。先喊停問清楚；真的領到了，做不了就歸還。
- **`taken` 會漏報**：mo-191593 `taken` 說沒人，GitHub 上有 7 個開放 PR。一律以 GitHub 搜尋為準。
- **`nothing_matches` 不是壞掉**：意思是這個條件下沒有題目（紀錄裡是暖身題全部解完）。放寬條件（換 kind／level／source）或改做更短證明；不要叫 AI 重裝或一直重試。

</ac-callout>

## 小測驗

<ac-quiz id="pick-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "AI 回報：`tools/oma.sh taken` 說這題沒人做，但 GitHub 搜尋 `is:pr is:open in:title \"<題號>\"` 有 3 個開放 PR。你怎麼做？", "options": ["`taken` 是官方工具，以它為準，直接做", "做完趕快送，搶在那 3 個被合併之前", "換題；想練習只在本機做，不送", "先送再說，反正重複送件不扣分"], "answer": 2, "explain": "`taken` 會漏報（紀錄：mo-191593 `taken` 說沒人、GitHub 有 7 個）。以 GitHub 為準：有開放 PR 就不送。"},
  {"type": "single", "q": "`tools/oma.sh next --kind step` 分到一題，brief 裡前人筆記寫「本質就是原問題、開放」。下一步？", "options": ["請 AI 用 `sorry` 先交一份佔位", "`tools/oma.sh release <id> too_hard` 歸還，換下一題", "不理它，直接找下一題", "叫 AI 不限時間一直做到出來為止"], "answer": 1, "explain": "開放問題預期會失敗。誠實歸還不扣分，也不會佔著題目；`sorry` 會被檢查器擋下。"},
  {"type": "multi", "q": "同一題已經有人送 PR，你再送一份。哪些描述是對的？（複選）", "options": ["你的 PR 得 0 分", "增加維護者負擔，合併佇列本來就有約 2 萬個證明待審", "會被扣分", "只要你的證明比較短，就會改算你的"], "answer": [0, 1], "explain": "重複送件沒有分數，但不會扣分；它的害處是多塞一份給維護者審。「比較短就取代」是更短證明的規則，適用在已合併的證明，不是重複送件的理由。"},
  {"type": "match", "q": "把題目種類配上它對新手的可行性（2026-12-14 當時的狀況）。", "pairs": [["warmup 暖身", "已經全部被解完"], ["known 已知結果", "多半要形式化整篇論文，很難"], ["open 開放問題", "預期會失敗"], ["step 子目標", "主要題源，但簡單的很快被搶光"], ["更短證明", "競爭少，適合練習"]], "explain": "所以新手實際可行的路線是更短證明，或接受要花幾小時攻一題真正的難題。"},
  {"type": "single", "q": "每次開工，選題之前要先做什麼？", "options": ["請 AI 直接呼叫 desk API，看看今天有哪些題", "先處理自己被退件的 PR", "執行 `tools/oma.sh next --level warmup` 領一題暖身題", "把 `tools/oma.sh setup` 重跑一次"], "answer": 1, "explain": "先處理被退件的 PR 是官方規定。直接呼叫 desk API 會領題；暖身題當時已經全部解完。"}
]}
</script>
</ac-quiz>

## 動手練習

這一組練習先不領題：只查、只判斷。真的要交給 AI 領題時，用上面的「步驟 2　選題」卡片。

<ac-checklist id="pick-hands-on" title="自己判斷一題該不該做">

- [ ] 到 [Left to Solve](https://lefttosolve.com) 挑一題，記下題號。做完應該有一個像 `mo-191593` 這樣的題號。
- [ ] 打開它的 brief：`https://lefttosolve.com/p/<題號>/agent.txt`。應該看到這題給 AI 讀的說明；如果有前人筆記，記下它說了什麼。
- [ ] 判斷題目種類（warmup／known／open／step／更短證明），寫下一行「種類：…，新手可行性：…」。
- [ ] 把題號輸入上面的「重複送件檢查」，開啟 GitHub 搜尋。應該得到一個數字，而且你逐一確認過標題裡的題號完全一樣。
- [ ] 把數字填回判讀區（`taken` 不知道就留白）。應該看到「不送，換題」或「還差一步」之類的結論與理由。
- [ ] 決定做或不做，寫下一句理由，例如「GitHub 上有 7 個開放 PR，不送，只在本機練習」。
- [ ] 回頭把上面的情境判斷做到全對。應該看到「答對 7／7」。

</ac-checklist>

## 小結

- 領題就是取得租約，「只是想看看」的 API 呼叫也算；做不出來就 `release <id> too_hard` 歸還，不扣分。
- `taken` 會漏報，送出前一定用 GitHub 搜尋 `is:pr is:open in:title "<題號>"`；有開放 PR 就換題，重複送件只有 0 分還增加維護者負擔。
- 暖身題解完、簡單題被搶光時，新手的路是更短證明，或接受花幾小時攻難題。下一單元把紀錄裡沒有上傳的那題從零解一遍：[解題與檢查：10 階正交拉丁方](../solve-and-check/)。
