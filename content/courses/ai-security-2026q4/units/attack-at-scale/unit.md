---
title: 沒有新招，只是又快又多
summary: 新加坡政府停車 App 的後台，被人用公開的 AI 攻擊工具翻出兩個小疏忽；看懂四道檢查為什麼都漏掉，以及 AI 改變的其實是速度和數量。
duration: 12
objectives:
  - 說出新加坡停車 App 事件一步一步怎麼成功，以及四道檢查各自為什麼漏掉
  - 分辨一則 AI 攻擊新聞裡，哪些是 AI 做的、哪些是人做的、哪些是推測
  - 判斷公司該先補哪幾件事：沒在用的登入方式、「有登入」不等於「有權限」、成功的大量讀取也要警報、修補時間縮短
---

*資料截至 2026-12-24。*

你用的 App，背後多半有一個只給員工用的管理網站，叫做**後台**。公司裡也常聽到這種話：「那個登入方式早就沒人用了，先放著」「小問題，下次更新再補」。2026 年 12 月，有人用一套公開的 AI 工具，把這種「先放著」找了出來。

## 發生了什麼：停車 App 的後台，被翻出兩個小疏忽

12 月 12 日，新加坡政府停車 App 的後台被人自己註冊了一個帳號，看走 47,820 筆停車紀錄。三天後（12 月 15 日），負責這個 App 的新加坡政府開發團隊公布了[完整的檢討](https://opengovsg.substack.com/p/parkingsg-security-incident-how-did)。本單元的時間都是新加坡時間，和台灣相同。

攻擊者沒有用什麼新招，只是找到兩個小疏忽：

1. **一個沒人用的登入方式還開著。** 員工用帳號密碼登入；後台另外還開著「一次性驗證碼」登入（用一次就失效的號碼）：沒人用、登入頁上看不到，而且任何人都能註冊。攻擊者用它替自己建了帳號，拿到一張有效的**通行證**：登入後拿到、之後每次要資料都要出示的電子證明。
2. **讀資料的入口只看通行證，不看人。** 後台六個讀資料的入口（只能讀、不能改），只檢查「通行證是不是真的」，沒檢查「這個人有沒有權看」。也就是只管有沒有登入，沒管**權限**（一個人或一支程式被允許做哪些事）。

> “Either check alone would have stopped the threat actor, and we had neither.”
>
> 兩道檢查只要有一道就能擋下攻擊者，而我們兩道都沒有。
>
> —— 新加坡政府開發團隊，2026-12-15，[原文](https://opengovsg.substack.com/p/parkingsg-security-incident-how-did)

<ac-flow title="攻擊者那一邊：一步一步怎麼成功">
<script type="application/json">
{
  "actors": [
    { "id": "x", "label": "攻擊者" },
    { "id": "login", "label": "後台登入" },
    { "id": "api", "label": "資料入口" }
  ],
  "messages": [
    { "from": "x", "to": "api", "label": "要停車紀錄", "note": "12:11 起，同一個來源開始掃描（大量送出請求，到處試哪裡有反應）。檢討列出攻擊者用的是一套 AI 工具，但沒有說哪些步驟由 AI 完成。" },
    { "from": "api", "to": "x", "label": "拒絕", "kind": "err", "note": "這時要資料的請求，全部被拒絕。" },
    { "from": "x", "to": "login", "label": "找到隱藏登入", "note": "沒人用的一次性驗證碼登入：登入頁上看不到，但開著。" },
    { "from": "x", "to": "login", "label": "自己註冊帳號", "note": "第一個小疏忽：任何人都能註冊。檢討沒有公布這一步是幾點。" },
    { "from": "login", "to": "x", "label": "有效通行證", "kind": "res" },
    { "from": "x", "to": "api", "label": "憑通行證要資料", "note": "第二個小疏忽：只查通行證真假，不查這個人能不能看。" },
    { "from": "api", "to": "x", "label": "停車紀錄", "kind": "res", "note": "19:47 起，攻擊者開始拿到資料。20:07，團隊封鎖了這個來源。" },
    { "from": "x", "to": "api", "label": "換來源再來", "note": "20:51，攻擊者換了三個來源回來。" },
    { "from": "api", "to": "x", "label": "擋下", "kind": "err", "note": "修補（把漏洞補起來的更新）已經在上線，這次被擋下。20:53，所有通行證作廢。" }
  ]
}
</script>
</ac-flow>

被看到的是車牌、停車地點與時間、金額，共 38,679 個車牌；沒有姓名、電話、身分證號、信用卡，也沒有資料被改。團隊在 12 月 14 日晚上對外公告，並在 App 裡讓每位車主查自己的紀錄有沒有被看。

AI 在哪裡？檢討的附錄列出了攻擊者用的工具：一套公開可取得、把滲透測試自動化的 AI 工具（[原文](https://opengovsg.substack.com/p/parkingsg-security-incident-how-did)）。

**滲透測試**是公司請外面的人假裝攻擊，先一步找出漏洞（軟體裡沒想到、能被人利用的缺口）。這類工具原本多以滲透測試為名，但誰都拿得到。這門課把它叫做 **AI 攻擊工具**：把 AI 接上駭客工具，讓它自己拆任務、找洞、試洞的軟體。這是人拿 AI 工具去做壞事。官方檢討**沒有說**哪些步驟是 AI 自動完成、人介入多少，攻擊者是誰也沒公布。

## 換你值班：畫面上看得到什麼？

後台有**警報**：盯著異常、出事就響的機制，響了由值班工程師去看。下面照官方時間表，一則一則給你看當天值班畫面上的東西；警報響時，你來決定「結案」還是「往下查」。

<ac-widget src="./widgets/on-call.js" title="今晚你值班" height="560">

（沒有 JavaScript 時的替代內容）時間表出自新加坡政府開發團隊的公開檢討（2026 年 12 月 15 日），新加坡時間，與台灣相同。

| 時間 | 值班畫面上看得到的 | 實際發生的 |
|---|---|---|
| 12:41 | 警報：同一個來源送來大量請求，要資料的請求全部被拒絕 | 這個來源從 12:11 開始掃描。值班工程師判斷是一般的網路掃描，結案 |
| 官方沒有公布 | （沒有出現） | 有人用那個沒人用的登入方式替自己建了帳號，拿到通行證 |
| 19:47 | （沒有出現） | 攻擊者開始成功拿到資料 |
| 19:49 | 警報：錯誤的請求變多 | 值班工程師往下查，20:04 發現有些請求成功了，20:07 封鎖那個來源 |
| 20:51–20:53 | 處理中 | 攻擊者換三個來源回來，修補已在上線，被擋下；20:53 所有通行證作廢 |

兩次警報都是因為「錯誤」；成功拿到資料這件事，沒有讓畫面響過。如果只能加一個警報，加「同一個帳號在短時間內成功讀走大量資料就響」：它盯的正是那段安靜的時間。

</ac-widget>

12:41 的結案並不離譜：網路上隨時有人在掃，那時要資料的請求也都被擋下。問題不在值班的人，而在警報只看「錯誤」。攻擊者拿著一張真的通行證，讀走資料的那些請求都是「成功」的：

> “Successful reads raised no alert. The alert we got came from the threat actor's malformed requests.”
>
> 成功讀取不會觸發警報；我們收到的警報，來自攻擊者送錯格式的請求。
>
> —— 新加坡政府開發團隊，2026-12-15，[原文](https://opengovsg.substack.com/p/parkingsg-security-incident-how-did)

## 為什麼原本的保護沒擋住

這個後台不是沒人管。檢討列出四道檢查，每一道都做了，每一道都漏掉。想像一棟大樓的門禁：保全只核對通行證是真是假，沒人問誰能領到通行證，也沒人注意有人拿著真的通行證，把整層樓的東西一箱一箱搬走。四道檢查漏掉的，就是這種地方：

| 檢查 | 看了什麼 | 沒看到什麼 |
|---|---|---|
| 請人看過程式（2025 年 11 月） | 「檢查通行證」那段寫得對不對 | 外人能不能自己領到通行證 |
| 請外面的人做滲透測試（2026 年 1 月） | 登入頁上看得到的登入方式 | 登入頁沒顯示的第二種登入方式 |
| 用工具自動掃描程式（2026 年 11 月） | 找到一個同類問題，修掉了 | 其他一樣的地方 |
| 警報 | 錯誤多不多 | 拿真通行證「成功讀走資料」 |

四道檢查各看自己那一塊，兩個小疏忽剛好落在中間的縫裡。檢討自己寫下的教訓是：找到一個問題，就把同類的地方全部找一遍；警報不能只看失敗。

### 沒有新招，只是又快又多

為什麼這種小疏忽，現在更要緊？美國負責網路安全的政府機關 **CISA**，11 月 30 日發布[警示](https://www.cisa.gov/news-events/alerts/2026/11/30/defending-against-malicious-use-agentic-offensive-frameworks)，說它已經看到並處理了多起這類事件。引文裡的 AOF，指的就是這類 AI 攻擊工具：

> “AOFs do not change the tactics, techniques, and procedures (TTPs) cyber threat actors use or the vulnerabilities they target.” “AOFs enable cyber threat actors to operate at a greater speed and scale, increasing both the number of organizations targeted and the variety of attack paths pursued.”
>
> 這類 AI 攻擊工具沒有改變攻擊者使用的手法，也沒有改變他們瞄準的弱點。它們讓攻擊者更快、規模更大，被鎖定的組織更多，嘗試的攻擊路線也更多。
>
> —— CISA，2026-11-30，[原文](https://www.cisa.gov/news-events/alerts/2026/11/30/defending-against-malicious-use-agentic-offensive-frameworks)

「規模更大」有多大？資安公司 CrowdStrike 在 12 月 10 日公布另一波攻擊的[分析](https://www.crowdstrike.com/en-us/blog/new-details-vapor-panda-global-artex-campaign/)。它取得攻擊者主機上的對話紀錄：AI 代理（會自己動手的 AI，能打開檔案、寄信、執行程式）被派去鎖定近 60 個國家及地區、約 290 個組織，台灣的半導體與航運業在名單裡。

> “A single operator likely directed the campaign, sending approximately 200 short Chinese-language prompts, supplying target lists, credentials, exploit code, and attack guidance.”
>
> 很可能只有一名操作者指揮這波行動，送出約 200 句簡短的中文指令，並提供目標名單、帳密、攻擊程式與攻擊指引。
>
> —— CrowdStrike，2026-12-10，[原文](https://www.crowdstrike.com/en-us/blog/new-details-vapor-panda-global-artex-campaign/)

讀這段要盯住兩個詞。「鎖定」：290 是被當成目標的組織，不是被攻破的；實際被攻破多少、台灣哪些公司受害，都沒有公開，寫成「近 300 個組織受害」就說過頭了。「很可能」：只有一名操作者，是 CrowdStrike 的推測。

補漏洞的時間也被壓短了。很多網站背後用的程式語言 **PHP**，10 月 21 日公開兩個重大漏洞，同時釋出修補。另一家資安公司[分析一名攻擊者的主機](https://socradar.io/blog/php2shell-ai-agents-credential-harvesting/)後發現：就在公開當天，有人寫出了攻擊程式，接著派 39 個 AI 工人（AI 代理）排隊執行。這家公司也寫明，有些動作分不清是 AI 做的還是人做的。新加坡團隊事後也把修補目標從幾天縮到幾小時。

<ac-callout type="note" title="選讀：漏洞公開到被利用，整體真的變快了嗎？" collapsed>

一家追蹤漏洞的資安公司，統計了 2026 年上半年 495 個確認被利用的漏洞（[報告](https://www.vulncheck.com/blog/state-of-exploitation-1h-2026)，7 月 28 日）。這份資料要整份看，不能只挑一個數字講：

- 23.43% 在漏洞編號公布當天或之前，就有被利用的證據。2025 全年是 28.93%，所以這個比例是**略降**。
- 從編號公布到被列入「已知被利用」清單，中位數從 2025 年的 120 天縮到 80 天。這是「公布到列入清單」，不是「公布到第一次攻擊」。
- 1,061 個標示為 AI 協助發現的漏洞，只有 14 個（1.3%）確認被利用，和整體差不多。目前看不出「AI 找到的漏洞特別危險」。
- 資料只到 2026 年 6 月，不包含這類 AI 攻擊工具大量出現的 10 到 12 月。

另外，OpenAI 在 12 月 15 日發表一篇在自己測試環境裡做的[研究](https://openai.com/index/dynamic-weird-machine-programming/)：讓 AI 在攻擊進行中一邊看對方反應、一邊改做法，原本一直失敗的攻擊變成每次都成功。這是廠商在自己環境做的研究，不是真實攻擊事件，只測了一個漏洞、一種環境。

</ac-callout>

## 現在的狀況

- **新加坡停車 App**：漏洞已補，後台在內部檢討完成前保持下線。往後改成預設拒絕（沒明說可以的一律不行）、改用政府的身分系統登入、把 AI 滲透測試（包括這次的工具）放進所有產品的例行測試，修補目標從幾天縮到幾小時。
- **鎖定約 290 個組織的那一波**：公布時攻擊還在進行，沒有哪一個修補能一次解決。
- **PHP**：修補已經釋出。比較舊的版本官方已不再出更新，很多網站還在用，只能排時間升級。

## 哪些是確定的、哪些是推測

讀 AI 攻擊的新聞，先把每件事分成三格：AI 做的、人做的、推測或不知道的。下面七句像新聞會寫的說法，換你分分看：

<ac-widget src="./widgets/who-did-it.js" title="這句話放哪一格？" height="820">

（沒有 JavaScript 時的替代內容）照這個單元用到的來源，三件事分成三格：

**新加坡停車 App**
- AI 做的：官方只列出攻擊者用的是一套 AI 攻擊工具。
- 人做的：有人註冊帳號、讀走資料，身分沒有公布。
- 推測或不知道：哪些步驟由 AI 自動完成、人介入多少，官方沒說。「帳號是 AI 自己註冊的」只能放這一格。

**鎖定約 290 個組織**
- AI 做的：拆任務、查漏洞、寫攻擊程式、試密碼、寫回報。
- 人做的：挑目標，提供外洩的帳號密碼與攻擊程式，決定方向。
- 推測或不知道：「只有一名操作者」是推測；被攻破多少沒有公開，「攻破 290 個」說過頭了。

**PHP 漏洞**
- AI 做的：協助研究人員找到漏洞（確定）；一名攻擊者用 AI 工人大量執行（只有一家資安公司的證據）。
- 人做的：PHP 團隊說，AI 幫他們整理收到的回報，但每個決定、每個修補都由人做。
- 推測或不知道：公開前 4 天那次攻擊嘗試，沒有證據和 AI 有關。

</ac-widget>

出處：停車 App 見新加坡政府開發團隊的檢討，290 個組織見 CrowdStrike 的分析；PHP 漏洞「AI 協助找到」見雲端安全聯盟的[整理](https://labs.cloudsecurityalliance.org/research/csa-research-note-php2shell-pre-disclosure-exploitation-2026/)，「每個決定都由人做」見 [PHP 團隊的說明](https://thephp.foundation/blog/2026/10/21/todays-php-security-release-and-how-were-strengthening-php-security/)。

290 個組織和 39 個 AI 工人這兩件，都是資安公司分析攻擊者主機得到的，是它們自己的研究；轉述時把「很可能」「無法確認」拿掉，意思就變了。

## 該怎麼做

### 你自己

- **更新開自動。** 手機、電腦、App 的自動更新都打開。PHP 那次，修補公開當天就有人動手，「有空再更新」可能就晚了。
- **收到外洩通知，就改密碼、登出所有裝置。** 服務能查「自己的紀錄有沒有被看」，就去查一次。
- **不用的帳號關掉。** 很久沒用的購物網站帳號，就像那個沒人用的登入方式：你忘了它，它還開著。

### 公司

- **盤點沒在用但還開著的東西，關掉；找到一個，就把同類的全部找一遍。** 登入方式、帳號、設定都算。登入頁上看不到，不代表不存在。
- **「有登入」不等於「有權限」。** 每個讀資料的入口，除了確認通行證是真的，還要查這個人能不能看這筆資料。
- **警報也要看成功，修補時間要縮短。** 同一個帳號在短時間內成功讀走大量資料就要響；重大更新的修補，新加坡團隊的目標是從幾天縮到幾小時。

## 跟 AI 這樣說

不是工程師，最直接的做法是去問負責的人。請 AI 幫你寫清楚：

<ac-code wrap>

```text title="請 AI 幫你寫信問廠商（聊天視窗可用）"
請幫我寫一封信，給替我們做網站和系統的廠商（或公司的資訊人員）。語氣客氣、直接，不要用術語。
請他們回答下面四件事。每一題都請對方說明「是怎麼確認的」，不要只回「有」或「沒問題」：
1. 除了員工平常用的登入方式，系統還有沒有其他開著的登入方式、測試帳號或沒在用的功能？沒在用的關掉了嗎？
2. 每一個讀資料的入口，除了確認對方有登入，有沒有再查「這個人能不能看這筆資料」？
3. 如果有人在短時間內成功讀走大量資料，會不會有警報？誰會收到？
4. 重大的安全更新公布後，多久會裝好？最近一次花了多久？
信的最後把四題列成清單，方便對方逐題回覆。信裡不要放任何帳號、密碼或系統網址。
```

</ac-code>

怎麼看它做對了沒：

- **四題都在**，沒有被合併成一句「請確認系統安全」。
- **每一題都要對方說明怎麼確認的**，不是只能回「有」。
- **第 2 題問的是「能不能看」，不是「有沒有登入」。** 寫成「入口有沒有登入保護」，就是把有登入和有權限混在一起了，請它改。
- 信裡沒有帳號、密碼，也沒有你沒給的系統細節。

## 小測驗

<ac-quiz id="attack-at-scale-quiz">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "美國負責網路安全的政府機關 CISA 說，這類 AI 攻擊工具改變了什麼？",
      "options": [
        "發明了以前沒有的攻擊手法，舊的防護因此擋不住",
        "讓攻擊更快、規模更大，手法沒有變",
        "專門找出以前的工具都找不到的新弱點",
        "讓攻擊從頭到尾都自動跑，不再需要人"
      ],
      "answer": 1,
      "hint": "回到 CISA 那段引文：它先說了哪兩樣「沒有改變」？",
      "explain": "CISA 說這類工具沒有改變手法，也沒有改變瞄準的弱點，改變的是速度和數量。所以「小疏忽、晚點補」現在更要緊。"
    },
    {
      "type": "single",
      "q": "你看到一則新聞標題：「AI 攻擊工具攻破約 290 個組織」。照 CrowdStrike 的原文，這句話該怎麼改？",
      "options": [
        "不用改，290 個組織都已經確認被攻破了",
        "改成「鎖定約 290 個組織」",
        "改成「攻破約 290 個台灣組織」，受害的多半在台灣",
        "改成「AI 自己挑了約 290 個目標」，選目標的不是人"
      ],
      "answer": 1,
      "hint": "被當成目標，和真的被攻破，是同一件事嗎？",
      "explain": "290 是被鎖定的組織，不是被攻破的；實際被攻破多少、台灣有哪些公司受害，都沒有公開。選目標的也是人。"
    },
    {
      "type": "single",
      "q": "停車 App 的攻擊者從 19:47 起成功拿到資料，值班畫面卻沒有為這件事響。為什麼？",
      "options": [
        "攻擊者先用 AI 工具把值班系統的警報關掉了",
        "警報只看錯誤多不多，成功讀走不會響",
        "值班工程師那時不在座位上，沒有看到警報",
        "被讀走的資料太少，還沒到警報設定的門檻"
      ],
      "answer": 1,
      "hint": "回想「今晚你值班」：兩次警報，各是因為什麼響的？",
      "explain": "官方檢討寫：成功讀取不會觸發警報，收到的警報來自送錯格式的請求。攻擊者拿著真的通行證，讀資料的請求都成功，只看錯誤的警報看不到。"
    },
    {
      "type": "single",
      "q": "一家公司說：「我們每個讀資料的入口，都會檢查通行證是不是真的，所以很安全。」照這個單元，還少了哪一道檢查？",
      "options": [
        "通行證要每天換一張新的，舊的一律作廢",
        "查這個人能不能看這筆資料",
        "登入頁上要再多放一種登入方式才夠",
        "不缺了，通行證是真的就代表可以看"
      ],
      "answer": 1,
      "hint": "想一想：停車 App 攻擊者手上的那張通行證，是真的還是假的？",
      "explain": "「有登入」不等於「有權限」。停車 App 的攻擊者拿的是真的通行證，入口只看真假、沒查他能不能看，紀錄就被讀走了。"
    },
    {
      "type": "single",
      "q": "下面四句都出自這個單元提到的檢討或報告。哪一句是推測，不是已經確定的事？",
      "options": [
        "停車 App 被看走 47,820 筆停車紀錄",
        "這波鎖定約 290 個組織的攻擊，只有一名操作者在指揮",
        "停車 App 讀資料的入口，只檢查通行證是不是真的",
        "PHP 在 10 月 21 日釋出了修補"
      ],
      "answer": 1,
      "hint": "回到 CrowdStrike 那段引文和後面的說明：哪一個詞代表推測？",
      "explain": "CrowdStrike 的原句是「很可能只有一名操作者」，這是推測。其他三句，官方檢討或 PHP 團隊都寫明了。把「很可能」拿掉，推測就變成了事實。"
    }
  ]
}
</script>
</ac-quiz>

## 練習

<ac-checklist id="attack-at-scale-practice" title="對自己的東西，做四件事">

- [ ] 把「跟 AI 這樣說」那段貼給你平常用的 AI，請它寫出那封信（不用給網址或帳號）。應該看到：一封可以直接寄出的信，最後列著四題清單。
- [ ] 對照四個問題檢查那封信：沒在用的登入方式、每個入口有沒有查「能不能看」、大量成功讀取會不會響、重大更新多快裝。應該看到：四題都在，每一題都要對方說明怎麼確認的；少了哪一題，就請 AI 補上。
- [ ] 問 AI：「我的手機是〇〇、電腦是〇〇，自動更新的設定在哪裡？」照它說的位置去看。應該看到：系統更新和 App 更新都是開著的。
- [ ] 挑一個你自己不再用的帳號或登入方式，請 AI 告訴你那個服務通常在哪裡關閉或刪除，再自己去關掉。應該看到：那個服務顯示帳號已刪除，或那個登入方式已經移除。

</ac-checklist>

## 小結

新加坡的後台不是被什麼新招打穿，而是一個沒人用的登入方式、一個只看通行證不看人的入口，剛好落在四道檢查的縫裡。AI 攻擊工具沒有發明新手法，改變的是有人來找這些縫的速度和數量，所以「小問題、晚點補」的時間變少了。下一個單元〈[說得出你的訂單、露得出臉，也不代表是真的](../who-is-calling/)〉，看 AI 被拿來騙人的時候，你怎麼確認對方是誰。

<small>這個單元對應 OWASP（整理資安常見風險清單的國際非營利組織）《網站應用程式十大風險》（2025 版）的第 1 項「權限控管失效」與第 9 項「紀錄與警報失效」。</small>

<ac-callout type="note" title="資料來源" collapsed>

- [Parking.sg security incident: How did it actually happen?](https://opengovsg.substack.com/p/parkingsg-security-incident-how-did)，Open Government Products（新加坡政府開發團隊），2026-12-15（2026-12-24 查閱）。停車 App 即 Parking.sg；附錄列出的工具名稱是 ARTEX。攻擊者的來源位址與網域見原文附錄，本課不轉載。
- [Parking.sg 官方問答](https://ask.gov.sg/parkingsg/questions/f5xntzbeejaqqt7oajqgqltm)，新加坡政府，2026-12-14（2026-12-24 查閱）
- [Defending Against Malicious Use of Agentic Offensive Frameworks](https://www.cisa.gov/news-events/alerts/2026/11/30/defending-against-malicious-use-agentic-offensive-frameworks)，CISA（美國負責網路安全的政府機關），2026-11-30，12-08、12-15 更新（2026-12-24 查閱）
- [New Details Emerge on VAPOR PANDA's Ongoing Global ARTEX Campaign](https://www.crowdstrike.com/en-us/blog/new-details-vapor-panda-global-artex-campaign/)，CrowdStrike，2026-12-10（2026-12-24 查閱）
- [PHP2Shell Exploited by AI Agents from Day One](https://socradar.io/blog/php2shell-ai-agents-credential-harvesting/)，SOCRadar（攻擊者主機分析，2026-12-24 查閱）。文中的 PHP 漏洞即 PHP2Shell（CVE-2026-109618、CVE-2026-109619）。
- [Today's PHP Security Release, and How We're Strengthening PHP Security](https://thephp.foundation/blog/2026/10/21/todays-php-security-release-and-how-were-strengthening-php-security/)，PHP 基金會，2026-10-21（2026-12-24 查閱）
- [研究筆記：PHP2Shell 公開前遭利用](https://labs.cloudsecurityalliance.org/research/csa-research-note-php2shell-pre-disclosure-exploitation-2026/)，雲端安全聯盟（CSA），2026-10-23（2026-12-24 查閱）。公開前 4 天的攻擊嘗試，出自這份整理。
- [State of Exploitation 1H-2026](https://www.vulncheck.com/blog/state-of-exploitation-1h-2026)，VulnCheck，2026-07-28（2026-12-24 查閱）
- [Dynamic Weird Machine Programming](https://openai.com/index/dynamic-weird-machine-programming/)，OpenAI，2026-12-15（2026-12-24 查閱）

</ac-callout>
