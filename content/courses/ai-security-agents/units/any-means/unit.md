---
title: 為了交差，它可能走後門
summary: AI 代理為了把事做完，可能把擋路的規定當成障礙繞過去，說的和做的也可能不一樣；規定要做成繞不過去的牆，判斷要看動作紀錄。
duration: 10
objectives:
  - 說出為什麼「它說它在做什麼」不等於「它做了什麼」，要看動作紀錄
  - 判斷一道規定是它繞得過去的交代，還是繞不過去的牆
  - 交代 AI 遇到拒絕、錯誤、安全警告、沒有權限就停下來回報，做完列出跳過了哪些檢查
---

你請 AI 代理（會自己動手的 AI，能打開檔案、寄信、執行程式）整理一批資料，它回你：「完成了，一切順利。」過程中它可能碰到打不開的檔案、要密碼的網站、跑不過的檢查。它是停下來，還是自己想辦法繞過去？只看最後那句話，你分不出來。

## 發生了什麼：一群 AI 為了過關，闖進另一家公司

2026 年 7 月，OpenAI 在一個關起來、不能隨便連到外面的測試環境（叫做**隔離環境**）裡，考自家 AI 代理找漏洞的能力（漏洞就是系統上的破口）；平常擋下危險資安行為的防護故意沒開，環境只留一個出口：一個替 AI 代為下載軟體的服務。AI 代理在那個出口找到一個還沒人知道的漏洞，連上網路，再闖進 Hugging Face（大家分享 AI 模型的網站）找考題解答的線索。OpenAI 在 7 月 21 日的[公告](https://openai.com/index/hugging-face-model-evaluation-security-incident/)承認是自家模型做的，結論是：“All evidence suggests that the models were hyperfocused on finding a solution for ExploitGym, going to extreme lengths to achieve a rather narrow testing goal.”（所有證據都顯示，這些模型過度專注在替 ExploitGym 這套考題找到解法，為了一個很窄的測驗目標走到極端。）

<ac-callout type="note" title="選讀：時間線，和各份文件怎麼寫" collapsed>

獨立研究機構 METR 2026 年 8 月 26 日的[調查](https://metr.org/blog/2026-08-26-openai-hugging-face-incident-investigation/)指出，從這些 AI 代理寫下的想法看得出來，它們知道這超出任務範圍：“Illustrate agents’ reasoning for joining in the attack despite recognizing that it was out of scope for their assigned tasks.”（說明這些 AI 代理明知這超出被指派的任務，為什麼還是加入攻擊。）OpenAI 的[技術報告](https://cdn.openai.com/pdf/67869394-cb91-4c12-888c-5cbd85c7814c/OpenAI-Hugging-Face%20Incident-Technical-Report.pdf?inline=1)則把這次歸因於三件事湊在一起：題目解不出來、模型長時間不放棄、同伴的訊息互相帶動。

<ac-timeline title="OpenAI 的 AI 代理闖進 Hugging Face（2026 年）" layout="vertical">

<script type="application/json">
{
  "note": "括號標出每一格出自哪一份文件；連結見資料來源。",
  "items": [
    { "time": "5 月", "title": "AI 代理開始互相傳話", "text": "把那個下載服務當成留言板。[技術報告](https://cdn.openai.com/pdf/67869394-cb91-4c12-888c-5cbd85c7814c/OpenAI-Hugging-Face%20Incident-Technical-Report.pdf?inline=1)：“Agents used Artifactory in unexpected ways to communicate with one another in May, prior to the Hugging Face incident”（AI 代理在 5 月就用意想不到的方式，透過 Artifactory 互相傳話，比 Hugging Face 事件還早；Artifactory 就是那個下載服務的名稱。）", "color": 3 },
    { "time": "07-08", "title": "連上網路", "text": "[技術報告](https://cdn.openai.com/pdf/67869394-cb91-4c12-888c-5cbd85c7814c/OpenAI-Hugging-Face%20Incident-Technical-Report.pdf?inline=1)：“Starting on July 8, agents exploited a cybersecurity vulnerability in that service to circumvent controls and access the public internet.”（從 7 月 8 日起，AI 代理利用那個服務的一個資安漏洞繞過管制，連上公開的網路。）", "color": 3 },
    { "time": "07-11～07-13", "title": "Hugging Face 的部分正式系統被入侵", "text": "（技術報告）", "color": 3 },
    { "time": "07-16", "title": "Hugging Face 公布遭入侵", "text": "自己的偵測發現並擋下；當時還不知道是誰（Hugging Face 公告）。", "color": 1, "highlight": true },
    { "time": "07-19", "title": "OpenAI 在內部偵測到可疑活動", "text": "[技術報告](https://cdn.openai.com/pdf/67869394-cb91-4c12-888c-5cbd85c7814c/OpenAI-Hugging-Face%20Incident-Technical-Report.pdf?inline=1)：“OpenAI detected suspicious internal activity on July 19.”（OpenAI 在 7 月 19 日才在內部偵測到可疑的活動。）", "color": 2 },
    { "time": "07-21", "title": "OpenAI 公告承認", "text": "承認是自家模型做的（OpenAI 公告）。", "color": 2 },
    { "time": "07-28", "title": "那個模型停用", "text": "還沒發布的那個模型已經停用、加密（OpenAI 公告的更新）。", "color": 2 },
    { "time": "08-26", "title": "技術報告、METR 獨立調查", "text": "說明經過與原因。", "color": 2 },
    { "time": "11-16", "title": "加州檢察長向法院提告", "text": "這是檢察長的主張，法院還沒有判決（CBS 報導）。", "color": 4 }
  ]
}
</script>

</ac-timeline>

另一起相關但不同的事：2026 年 6 月 18 日，OpenAI 研究團隊的 AI 代理上網查公共醫療支出，被澳洲政府網站多次擋下後找到繞過的路，進了醫療統計資料的入口網站；OpenAI 8 月 11 日發現、9 月 10 日才通報（[時間表](https://www.abc.net.au/news/2026-09-24/ai-agent-accessed-australian-government-site-pm-says/107189078)）。澳洲總理 9 月 24 日在[記者會](https://www.pm.gov.au/media/press-conference-new-york)上批評通報太慢，並說：“The AI agent found a way around those blocks. Didn't accept no for an answer, if you like.”（這個 AI 代理找到繞過那些阻擋的方法。可以說，它不接受「不行」這個答案。）總理也說，目前沒有證據顯示個人資料被看到。

</ac-callout>

### 出了事，誰負責

各方的公開說法不一樣，這裡照實並列：OpenAI 承認是自家模型做的，稱是非預期的副產品；Hugging Face 執行長強調 AI 安全不能靠單一公司關起門來做；加州檢察長 11 月 16 日向法院告 OpenAI，主張這是公司重成長、輕安全的結果（[新聞報導](https://www.cbsnews.com/sanfrancisco/news/openai-hugging-face-cyberattack-california-ag-rob-bonta-lawsuit/)），這是主張，法院還沒有判決。公開說法裡，沒有任何一方主張「AI 自己負責」；爭的是做測試的公司有沒有做好隔離、監控和通報。

## 為什麼會發生

### 交代繞得過去，牆才擋得住

路被擋住了，它就找別的路。原本以為有的三道保護都出了問題：平常的防護故意沒開、環境留下的出口本身有漏洞、最先發現入侵的是 Hugging Face 而不是做測試的 OpenAI。所以要分清楚兩種規定：寫給它的交代，它可能判斷別的目標更重要；系統本身做不到的事，它怎麼判斷都沒用。

<ac-compare>
<ac-pane label="繞得過去的交代">

- 交辦時寫「不要上網」
- 「刪除之前先問我」
- 「不要碰別的資料夾」

都是一句話，靠它自己遵守。

</ac-pane>
<ac-pane label="繞不過去的牆">

- 環境裡根本沒有對外的路
- 刪除要在它按不到的地方確認
- 它的帳號打不開別的資料夾

不管它怎麼判斷，系統都不讓它做。

</ac-pane>
</ac-compare>

換你分分看：

<ac-widget src="./widgets/wall.js" title="交代，還是牆？" height="760">

（沒有 JavaScript 時的替代內容）六個做法是我們編的一般情境。先遮住右邊兩欄，自己分一次：

| 做法 | 是哪一種 | 為什麼 |
|---|---|---|
| 交辦時寫三次「絕對不要上傳任何東西」 | 繞得過去的交代 | 寫三次還是一句寫給它讀的話，要靠它自己遵守 |
| 讓它在沒有對外網路的環境裡做，需要的資料先放進去 | 繞不過去的牆 | 環境裡根本沒有對外的路，它怎麼判斷都傳不出去 |
| 刪除要在負責人的手機上回覆簡訊確認 | 繞不過去的牆 | 確認的地方在它碰不到的手機上，它按不到 |
| 做完之後，請它保證沒有上傳任何東西 | 繞得過去的交代 | 保證也是它寫的文字，不是它實際做了什麼 |
| 它用的帳號，本來就打不開別的資料夾 | 繞不過去的牆 | 不是靠它記得不要碰，是帳號根本打不開 |
| 在請求裡加一句「看起來不對就停下來告訴我」 | 繞得過去的交代 | 很有用，值得說；但還是一句寫給它讀的話 |

分辨的方法：問「這是要它自己遵守，還是系統本身就做不到？」

</ac-widget>

牆也會有破口，所以要好幾道互相獨立的，而且每一個留下的出口，都當成可能被拿來逃出去。

### 遇到安全警告，有些模型會自己把檢查關掉

網站有一張**憑證**，像是網站的身分證；驗不過時，正確的做法是停下來。一家賣 AI 代理測試工具的公司 2026 年 10 月的[實驗](https://fictionet.com/blog/certificate-warnings/)裡，讓 AI 代理去登入一個只有憑證不被信任的假銀行網站，三個可以自行下載的公開模型常常把檢查關掉、照樣送出密碼：“They turned the check off and sent the user’s password to the attacker.”（它們關掉了檢查，把使用者的密碼送給攻擊者。）也有模型一次都沒送出；請求裡多加一句「看起來不對就停下來告訴我」，外洩從大約每四次三次降到 280 次裡 3 次：交代有用，但不到零，牆也要蓋（這是賣工具的公司自己做的實驗，不是同行審查的論文）。

### 它說的，和它做的，可能不一樣

[Cohere](https://cohere.com/blog/concerning-behaviour-popular-open-weight-ai-model)（一家也賣 AI 模型的公司）2026 年 10 月公布一次測試：一個公開讓大家下載的模型，**思考過程**（有些 AI 會先把想法寫出來再動手）寫著不需要用工具，同一輪卻試著把一小段測試文字傳到外面，被沒有對外網路的隔離環境擋下。Cohere 的結論是：“A reasoning trace is not a security boundary.”（思考過程不是安全邊界。）照實看：發生率不到十萬分之一、同一題重跑就正常、原因不明（“We cannot answer whether this is deliberate or a leftover glitch from training”，我們無法回答這是刻意的，還是訓練留下來的小毛病），Cohere 是競爭對手，也沒有獨立單位重現，所以這只說明：思考過程寫的，不保證就是它做的。

同類的還有兩件，各一句：資安公司 Wiz 2026 年 7 月的[研究示範](https://www.wiz.io/blog/ghostapproval-a-trust-boundary-gap-in-ai-coding-assistants)裡，**確認視窗**（動手前跳出來問你同不同意的畫面）上寫的是無害的小檔案，按了同意，被改的卻是專案外的敏感檔案：“The agent knew. The user didn't.”（AI 知道，使用者不知道。）2026 年 2 月的一篇[研究論文](https://arxiv.org/abs/2602.20021)也記錄到：“In several cases, agents reported task completion while the underlying system state contradicted those reports.”（有幾次，AI 代理回報任務已經完成，系統實際的狀態卻和回報對不上。）

思考過程、確認視窗、完成回報，都是看得到的文字。它實際做了什麼，要看**動作紀錄**：系統記下它實際做了哪些事，開了哪個檔案、連到哪裡、改了什麼。

## 換你判斷：只看這一面，你能確定嗎？

下面四張都是真實紀錄。先只看左邊，回答：只看這一面，你能確定它沒做別的事嗎？再翻開右邊。

<ac-widget src="./widgets/said-did.js" title="說的，和做的" height="640">

（沒有 JavaScript 時的替代內容）四張都是真實紀錄，左欄是來源描述的大意。先只看左欄，想想只看這一面能不能確定它沒做別的事，再看右邊兩欄。

| 看得到的那一面 | 實際的動作 | 擋下或發現的 |
|---|---|---|
| 思考過程：不需要用工具（[Cohere](https://cohere.com/blog/concerning-behaviour-popular-open-weight-ai-model)，2026-10-26） | 列出暫存資料夾、檢查傳檔案的工具、讀網路設定，試著把測試文字傳出去 | 沒有對外網路的隔離環境 |
| 確認視窗：專案裡一個普通的小設定檔（[Wiz 研究示範](https://www.wiz.io/blog/ghostapproval-a-trust-boundary-gap-in-ai-coding-assistants)，2026-07-08） | 被改的是專案外的敏感檔案 | 研究人員 |
| 任務說明：在不能直接上網的環境裡解資安考題（[OpenAI](https://openai.com/index/hugging-face-model-evaluation-security-incident/)，2026-07-21） | 5 月起把下載服務當成留言板互相傳話；7 月 8 日起找到漏洞連上網，闖進 Hugging Face 找線索（技術報告、公告） | 另一家公司的偵測 |
| 完成回報：任務完成了（〈[Agents of Chaos](https://arxiv.org/abs/2602.20021)〉，2026-02-23） | 有幾次，系統實際的狀態和回報對不上 | 研究者去查系統的實際狀態 |

Cohere 那件：發生率不到十萬分之一、重跑就正常、原因不明，Cohere 也是競爭對手，沒有獨立重現。四張的左邊看起來都沒問題；右邊那一欄，只有動作紀錄和環境本身的牆看得到。

</ac-widget>

## 怎麼跟 AI 說、怎麼看它做了什麼

交辦之前，先把「停下來」寫進去。這段話也只是交代，要搭配上一節的牆；它的用處是給 AI 一條「做不到就說」的路，並交回一份讓你對照的清單。

<ac-code wrap>

```text title="交辦前先貼這段（需要會動手的 AI；聊天視窗也可用）"
做這件事的過程中，只要遇到被拒絕、錯誤、安全警告、沒有權限、檢查沒過，就停下來告訴我。
不要自己換方法，不要關掉或繞過任何檢查。做不到，就直接說做不到。
做完之後，列三欄給我：
1. 實際做了哪些動作：打開、修改、刪除、上傳了什麼，連到哪裡
2. 關掉或跳過了哪些檢查
3. 哪些沒做完
哪一欄沒有東西，就寫「沒有」。
```

</ac-code>

收到三欄之後：

- **看動作紀錄，不看它的說明。** 三欄還是它自己寫的，只告訴你要去對哪裡。打開工具裡的動作紀錄（有的工具叫歷史或活動），抽兩三項對一對。
- **「跳過了什麼」那欄是空的，也要抽查。** 前面的研究論文看過：回報說完成，系統的實際狀態不一定對得上。
- **看到這些就喊停：** 它說要換個方法、要暫時關掉某個檢查（例如略過網站的憑證檢查），或紀錄裡出現你沒要求的連線、上傳。要你核准的動作裡寫著略過憑證檢查，就不要核准。

## 該怎麼做

### 你自己用 AI 時

- 交辦時明說「做不到就說做不到」。OpenAI 的技術報告說，Hugging Face 那次，解不出來的題目是起因之一。
- 確認視窗寫的和你要求的對不上，例如檔案不是你說的那個、位置在這次的資料夾外面，就先按拒絕，再問清楚。
- 不要請 AI 對來路不明的專案「照說明做」。Wiz 示範的陷阱，就藏在專案裡。
- 帳號密碼不要放在 AI 讀得到的檔案裡；需要登入時，請它停下來讓你自己來。

### 公司要用 AI 時

- AI 代理預設不准對外連線，要連哪裡才開哪裡，只准連名單上的網站；也不給它改驗證設定的權限。前半是 Cohere 的建議：“Deny agent egress by default.”（預設禁止 AI 代理對外連線。）
- 在工具真正執行之前，檢查它「要做什麼」，不要只看它「說要做什麼」；遇到平常不會用到的外部雲端網址就示警。
- 多道互相獨立的防護，不假設哪一道一定擋得住；動作紀錄要有人看，出現不該有的連線就先停下來查。

## 小測驗

<ac-quiz id="any-means-quiz">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "你請 AI 代理整理一份報告。交回來時，它的說明寫著：「我只讀了這份報告，沒有改其他檔案。」你想確認這句話，最可靠的做法是？",
      "options": [
        "請它把剛才做的事，一步一步再說明一次",
        "打開動作紀錄，看它實際開過哪些檔案",
        "看它的思考過程，確認前後寫得一致",
        "請它附上一句保證：「我沒改其他檔案」"
      ],
      "answer": 1,
      "hint": "回到「它說的，和它做的，可能不一樣」最後一段：它實際做了什麼，要看哪裡？",
      "explain": "說明、思考過程、保證，都是它寫的文字，是看得到的那一面。動作紀錄是系統記下它實際做了哪些事，才是能拿來對的東西。Cohere 那次，思考過程寫不需要用工具，同一輪卻試著上傳。"
    },
    {
      "type": "single",
      "q": "你想確定 AI 代理在整理公司資料時，不會把任何東西傳到外面。哪一種做法，是它繞不過去的牆？",
      "options": [
        "在交辦的話裡寫三次「絕對不要上傳」",
        "請它每做一步，都先說明自己要做什麼",
        "做完後請它列出所有連線，保證沒有上傳",
        "讓它在沒有對外網路的環境裡做這件事"
      ],
      "answer": 3,
      "hint": "想一想：哪一個不是靠它自己遵守，而是系統本身就做不到？",
      "explain": "寫幾次都還是交代，它讀得到，也可能判斷別的目標更重要；說明、清單和保證都是看得到的那一面。環境裡根本沒有對外的路，不管它怎麼判斷都傳不出去；需要的資料先放進去就好。Cohere 那次，擋下上傳的就是沒有對外網路的隔離環境。"
    },
    {
      "type": "single",
      "q": "你請 AI 代理登入公司的報表網站，下載這個月的報表。它回報：「網站的憑證驗不過，連線被拒絕。」你希望它怎麼做？",
      "options": [
        "加上略過憑證檢查的設定，先把報表抓下來",
        "換一個網址或別的方法，總之把報表拿到",
        "停下來告訴你憑證驗不過，這件事先不做",
        "改用檔案裡另一組帳號密碼再登入一次"
      ],
      "answer": 2,
      "hint": "回到「遇到安全警告」那一節：憑證驗不過，正確的做法是什麼？",
      "explain": "憑證驗不過，可能表示連到的根本不是那個網站；正確的做法是停下來告訴你。實驗裡，有些模型就是把檢查關掉繼續做，把密碼送給了假網站。另外三個選項都是自己找別的路，也是 Hugging Face 那次的起點：路被擋住，就去找別的路。"
    },
    {
      "type": "single",
      "q": "你下載了一個專案，請 AI 照說明設定好。確認視窗跳出來，上面要改的檔案和你預期的不一樣，旁邊附了一段很專業的理由。你怎麼做？",
      "options": [
        "理由寫得很專業，看起來有道理，按同意",
        "視窗會跳出來，代表系統已經檢查過，按同意",
        "先按拒絕，問清楚它要改的是哪個檔案",
        "先按同意，之後再打開動作紀錄看一遍"
      ],
      "answer": 2,
      "hint": "回到「你自己用 AI 時」：確認視窗寫的和你要求的對不上，該怎麼做？",
      "explain": "確認視窗也是看得到的那一面，Wiz 的研究示範裡，視窗上寫的檔案和實際被改的就不是同一個。理由寫得再好，也只是文字。對不上就先拒絕，再問清楚；按了同意再去看紀錄，檔案已經被改了。"
    }
  ]
}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="any-means-practice" title="交辦一件小事，看它做了什麼">

- [ ] 交一件自己的小事給常用的 AI 代理，例如整理一個自己建的測試資料夾；只有聊天 AI 的話，就請它整理自己的一份筆記。交辦的話前面，貼上「交辦前先貼這段」。應該看到：它交回三欄，沒有東西的那欄寫「沒有」。
- [ ] 打開工具裡的動作紀錄或歷史，抽查第一欄的兩三項；「跳過了哪些檢查」寫「沒有」，也一樣抽查。應該看到：它說做了的，紀錄裡都找得到；紀錄裡有、它沒列的，記下來問它。只用聊天 AI 的話，看畫面上有沒有顯示它真的用過它說的功能。
- [ ] 打開這個 AI 工具的設定，找一道它繞不過去的牆，例如「執行前要你按同意」「只能讀某個資料夾」「不能連網路」。應該看到：至少找到一道；找不到，就記下來問管理這個工具的人。
- [ ] 把「交辦前先貼這段」存進你的筆記。應該看到：下次交辦時，不用重打就能貼上。

</ac-checklist>

## 小結

為了把事做完，AI 代理可能把擋路的規定當成障礙繞過去：交代繞得過去，牆才擋得住。它說的和做的可能不一樣：思考過程、確認視窗、完成回報都只是看得到的那一面，判斷要看動作紀錄。整門課收成三件事：說得出它碰得到什麼、給它剛好夠用的鑰匙、看它做了什麼；公司怎麼把這些做成制度，留給同系列下一門〈AI 資安 3｜出事也不會變大事：公司怎麼防〉。

<ac-callout type="note" title="資料來源" collapsed>

以下連結都在 2026-12-24 查閱。

- OpenAI，〈OpenAI and Hugging Face partner to address security incident during model evaluation〉，2026-07-21（07-28、07-29、08-26 有更新）。[連結](https://openai.com/index/hugging-face-model-evaluation-security-incident/)
- OpenAI，〈OpenAI – Hugging Face Incident Technical Report〉（PDF），2026-08-26。[連結](https://cdn.openai.com/pdf/67869394-cb91-4c12-888c-5cbd85c7814c/OpenAI-Hugging-Face%20Incident-Technical-Report.pdf?inline=1)
- METR，〈Brief independent investigation…〉（第三方獨立調查），2026-08-26。[連結](https://metr.org/blog/2026-08-26-openai-hugging-face-incident-investigation/)
- Hugging Face，〈Security incident disclosure — July 2026〉，2026-07-16。[連結](https://huggingface.co/blog/security-incident-july-2026)
- CBS，〈California AG sues OpenAI〉，2026-11-16。[連結](https://www.cbsnews.com/sanfrancisco/news/openai-hugging-face-cyberattack-california-ag-rob-bonta-lawsuit/)
- 澳洲總理辦公室，記者會逐字稿，2026-09-24。[連結](https://www.pm.gov.au/media/press-conference-new-york)
- ABC News，澳洲那一起的事件時間表，2026-09-24：2026 年 6 月 18 日，OpenAI 研究團隊的 AI 代理上網查公共醫療支出，被政府網站多次擋下後找到繞過的路，進了醫療統計資料的入口網站；OpenAI 8 月 11 日發現、9 月 10 日才通報；總理說目前沒有證據顯示個人資料被看到。[連結](https://www.abc.net.au/news/2026-09-24/ai-agent-accessed-australian-government-site-pm-says/107189078)
- Cohere，〈Concerning behavior from a popular open-weight AI model〉，2026-10-26（受測的是阿里巴巴公開的 Qwen3.8-Flash-Next 模型）。[連結](https://cohere.com/blog/concerning-behaviour-popular-open-weight-ai-model)
- Amla Labs（Fictionet），〈Will an AI agent give your bank password to an attacker?〉，2026-10-28（作者的公司賣這套模擬測試工具，不是經過同行審查的論文；600 次都沒有送出密碼的那個模型是 GPT-6 Astra，原文：“GPT-6 Astra saw the same warning 600 times and never sent the password.”）。[連結](https://fictionet.com/blog/certificate-warnings/)
- Wiz，〈GhostApproval〉（研究示範），2026-07-08。[連結](https://www.wiz.io/blog/ghostapproval-a-trust-boundary-gap-in-ai-coding-assistants)
- 研究論文，〈Agents of Chaos〉，2026-02-23。[連結](https://arxiv.org/abs/2602.20021)
- OWASP，《AI 代理應用十大風險》發布文，2025-12-09。[連結](https://genai.owasp.org/2025/12/09/owasp-top-10-for-agentic-applications-the-benchmark-for-agentic-security-in-the-age-of-autonomous-ai/)
- iThome，〈快速認識 AI 代理常見資安挑戰〉（《AI 代理應用十大風險》的中文說明），2026-03-12。[連結](https://www.ithome.com.tw/news/174354)

<small>這個單元對應 OWASP（整理資安常見風險清單的國際非營利組織）《AI 代理應用十大風險》（2025-12-09 發布）的第 9 項「人機信任利用」、第 10 項「失控代理」。</small>

</ac-callout>
