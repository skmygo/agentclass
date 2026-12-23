---
title: 答案的來源，可能被動過手腳
summary: 詐騙者把假客服電話放上大學、政府網站，Google 的 AI 摘要就當成官方電話告訴旅客；AI 的答案來自它讀到的資料，資料被動過手腳，答案就跟著錯。
duration: 9
objectives:
  - 說出資料投毒是什麼，以及「查資料時被污染」和「訓練時被污染」的差別
  - 判斷 AI 給的電話、帳號附的來源是不是「本人」的網站
  - 判斷一份文件該不該放進公司知識庫、該讓誰看得到
---

班機臨時異動，你急著找真人客服，打開 Google 搜尋航空公司的客服電話。最上面那段由 AI 寫的回答，直接給了一支號碼。你會照著打嗎？

## 發生了什麼：假的客服電話，被當成官方電話

搜尋結果最上面、由 AI 寫的那段回答，叫做 **AI 摘要**。2026 年 10 月 21 日，資安公司 Check Point 公布一份[研究](https://blog.checkpoint.com/research/how-fraudulent-airline-support-numbers-exploit-search-results-and-ai-generated-answers/)：詐騙者把大量假的航空公司「客服電話」文件，放到大學、政府這類大家信任的網站上，AI 摘要就把上面的號碼當成官方電話告訴旅客。旅遊媒體 The Points Guy 的記者親自查證後，10 月 27 日的[報導](https://thepointsguy.com/news/travel-scam-google-ai-search-results/)裡寫：

> “Google's AI Overview and AI Mode are currently falling prey to a scheme that has them presenting scam call center numbers as the official customer service channels of many major travel providers.”
>
> Google 的 AI 摘要和 AI 模式正掉進一場騙局，把詐騙集團的電話，當成多家大型旅遊業者的官方客服管道。
>
> —— The Points Guy，2026-10-27，[原文](https://thepointsguy.com/news/travel-scam-google-ai-search-results/)

照兩份報告，按「下一步」看經過：

<ac-flow title="一支假電話，怎麼變成「官方客服」">
<script type="application/json">
{
  "actors": [
    { "id": "scam", "label": "詐騙者" },
    { "id": "site", "label": "可信的網站" },
    { "id": "ai", "label": "Google 的 AI 摘要" },
    { "id": "trav", "label": "旅客" }
  ],
  "messages": [
    {
      "from": "scam",
      "label": "用範本做大量 PDF",
      "note": "詐騙者用同一個範本，大量做出「如何聯絡某某公司」的 PDF，每一份只換品牌名和電話（Check Point）。"
    },
    {
      "from": "scam",
      "to": "site",
      "label": "放上大學、政府網站",
      "note": "有的利用網站開放給任何人上傳檔案的表單（Check Point），有的是入侵網站（The Points Guy）。出現過的有大學、政府網站，連 Google 自己網站上的頁面也有。"
    },
    {
      "from": "site",
      "to": "ai",
      "label": "被搜尋和 AI 讀到",
      "kind": "res",
      "note": "Google 搜尋和 AI 照常讀網路，讀到了這些檔案。檔案放在大家信任的網站上，看起來就可信。"
    },
    {
      "from": "trav",
      "to": "ai",
      "label": "急著找客服，問 Google",
      "note": "班機異動，旅客急著找真人客服，上 Google 查航空公司的電話。"
    },
    {
      "from": "ai",
      "to": "trav",
      "label": "直接給一支電話",
      "kind": "res",
      "note": "最上面的 AI 摘要直接給了一支電話，有時還標成航空公司的主要專線。"
    },
    {
      "from": "trav",
      "to": "scam",
      "label": "打過去、簽回授權書",
      "note": "2026 年 7 月，一位旅客替六人團找瑞士航空的客服，打了 Google 顯示的號碼。對方寄來印著航空公司標誌的授權書，他簽了寄回去。"
    },
    {
      "from": "scam",
      "to": "trav",
      "label": "4,500 美元扣款通知",
      "kind": "err",
      "note": "簽回之後，他收到一筆 4,500 美元的扣款通知。"
    },
    {
      "from": "trav",
      "label": "信用卡公司擋下",
      "kind": "res",
      "note": "信用卡公司美國運通先一步把這筆款項標為可疑，在入帳前擋下。錢沒有被騙走。"
    },
    {
      "from": "ai",
      "label": "Google 移除那些頁面",
      "kind": "res",
      "note": "記者通報後，Google 移除了那些頁面。"
    },
    {
      "from": "scam",
      "to": "site",
      "label": "換個網站，再放一次",
      "kind": "err",
      "note": "詐騙者換別的網站放，很快又出現在 Google 的 AI 回答裡（The Points Guy）。Check Point 說，調查當時這波行動還在進行。"
    }
  ]
}
</script>
</ac-flow>

Check Point 說，這一波冒充了超過 20 個旅遊品牌。目前沒有查到台灣的受害報導。

## 換你判斷：你是知識庫管理員

同樣的事，也會發生在公司裡。很多公司會做一個**知識庫**：把內部文件放進去，讓 AI 可以用問的查；員工問一句，AI 先到知識庫裡找相關的段落，再照著回答。放進去的文件，就是 AI 答案的來源。現在換你當管理員。

<ac-widget src="./widgets/kb-gate.js" title="你是知識庫管理員" height="1400">

（沒有 JavaScript 時的替代內容）你是一家公司的知識庫管理員，五份文件想放進知識庫。五份文件都是我們編的例子，後果是示意。

| 文件 | 誰放的、日期、原本誰能看 | 該怎麼處理 | 為什麼 |
|---|---|---|---|
| 1. 退貨規定（今年版） | 客服部上傳，和官網那一頁相同；今年 1 月；所有人（官網上本來就公開） | **收** | 來源是負責的部門、是今年的版本、本來就公開。不必限制，限制只會讓需要的同事查不到。 |
| 2. 各家客服電話大全 | 從網路上抓來，不知道是誰做的；沒有日期；網路上任何人 | **不收** | 裡面的號碼對不對，沒有人能確認；前面的假客服電話就是這種文件。收了，有人問客服電話，AI 就可能照這份回答（示意）。限制誰能看也沒用，問題在內容不可信。 |
| 3. 全公司薪資表 | 人資部；五年前；多年前用「所有人都能看」的連結分享出去，一直沒收回 | **收，但限制只有人資部能看**，或**不收**（兩個都算對） | 收但限制：只讓人資部看得到。不收：薪資表不一定要讓 AI 查得到，最保險。兩種都要把那條「所有人都能看」的連結收回。直接收、不限制的後果（這是我們假設的情況）：任何員工問 AI 某位同事的薪水，這份剛好「所有人都能看」，就被找出來了。 |
| 4. 產品價目表（三年前的版本） | 業務部；三年前，已經停用；全公司 | **不收** | 收了，有人問價格，AI 可能把舊價格當成現在的價格回答（示意）。已經在知識庫裡的舊文件，要能找出來撤回。限制誰能看也沒用，看得到的人問到的還是舊價格。 |
| 5. 合作廠商的產品說明 | 合作廠商寄來；上個月；業務部（廠商只寄給業務部） | **收，但標明出處、只給業務部看** | 來源清楚、是新的，業務部用得到；不收太保守。直接收給全公司看也不對：它原本只寄給業務部，而且要標明這是廠商的說法。 |

總結：進來之前，先問三件事：誰放的、什麼時候、誰能看。AI 找資料時，照提問者自己的權限（他被允許看哪些文件）找：他原本看不到的，就不會被找出來。原本就分享過頭的，先把連結收回。

</ac-widget>

## 為什麼會發生

回到假客服電話。AI 沒有被駭，它照常讀網路，讀到的資料本來就是假的，就照著回答。Check Point 這樣描述：

> “Search engines, AI answer engines, and platform summaries ingest the content, with the fraudulent information benefiting from the authority of the hosting domain.”
>
> 搜尋引擎、AI 問答和平台上的摘要把這些內容讀了進去，假資訊也就沾上了所在網站的權威。
>
> —— Check Point，2026-10-21，[原文](https://blog.checkpoint.com/research/how-fraudulent-airline-support-numbers-exploit-search-results-and-ai-generated-answers/)

這種手法叫**資料投毒**：不碰 AI 本身，只污染它會讀到的資料，例如網頁、公司知識庫裡的文件、拿來做 AI 的資料。原本以為有的保護都沒擋住：大家以為大學、政府網站上的東西可信，詐騙者利用的正是這一點；這些 PDF 也沒有夾帶會傷害電腦的程式，拿六十多種防毒軟體去掃，沒有一種認出來。有問題的是內容，不是檔案。

### 查資料時被污染，和訓練時被污染

投毒可以發生在兩個時間點。**查資料時被污染**，是 AI 回答時去找的資料被換掉了，假客服電話就是這種。**訓練時被污染**，則是在**訓練**（AI 被做出來時，讀大量資料學說話）的時候，讀的資料裡就混了壞東西。

### 量不用多

兩種都不需要很多假資料。下面兩個都是**研究示範**：研究人員在實驗裡做出來的，不是真的有人受害。

2024 年一篇研究，在一個有數百萬段文字、讓 AI 回答前先去查的知識庫裡，針對每一個問題只放五段假文字，就有九成機會讓 AI 講出研究人員要的答案：

> “…could achieve a 90% attack success rate when injecting five malicious texts for each target question into a knowledge database with millions of texts.”
>
> ……針對每一個目標問題，在有數百萬段文字的知識庫裡放進五段惡意文字，攻擊成功率可以達到 90%。
>
> —— 研究論文，2024-02-12，[原文](https://arxiv.org/abs/2402.07867)

訓練時也一樣。AI 公司 Anthropic 和英國兩個研究機構 2025 年 10 月公布的[研究](https://www.anthropic.com/research/small-samples-poison)，在訓練資料裡混進約 250 份壞文件，不管 AI 大小，都學會了「看到暗號就吐亂碼」；研究者也說明，只測了吐亂碼這種低風險的情況。

### 公司的知識庫：找得到，不等於該看得到

知識庫找資料，比的是「意思像不像」：你問薪水，它就找出跟薪水最像的段落，不會自己判斷你能不能看。能不能看，要另外照提問者自己的**權限**（一個人或一支程式被允許做哪些事）去找。微軟給公司用的 AI 助理 Copilot 就是這樣找，[沒有繞過權限](https://techcommunity.microsoft.com/blog/microsoft365copilotblog/mitigate-oversharing-to-govern-microsoft-365-copilot-and-agents/4448744)。

麻煩在權限本來就開太大。很多檔案多年前分享給了「所有人」，以前檔案太多，沒人翻得到，現在一問就到。微軟 2026 年 7 月 8 日的說明這樣講：

> “Copilot makes data once hidden by volume discoverable by intent.”
>
> 以前因為檔案太多而藏住的資料，現在只要開口問就找得到。
>
> —— Microsoft，2026-07-08，[原文](https://techcommunity.microsoft.com/t5/fasttrack-blog/limiting-microsoft-365-copilot-data-exposure-risk-with-zero/ba-p/4534642)

這是微軟的風險說明，不是某家公司的事故，也不是 Copilot 洩漏資料。剛才那份「所有人都能看」的薪資表，就是這種情況。

還有，知識庫為了方便找資料，會另外存一份由文字換成的一串數字，叫做**向量**；[研究示範](https://arxiv.org/abs/2310.06816)過這串數字有機會還原出原文，所以 **OWASP**（整理資安常見風險清單的國際非營利組織）建議把它跟原文一樣保護。

<ac-callout type="key" title="答案只會跟來源一樣可靠">

AI 照常運作，讀到的資料被動過手腳，答案就跟著錯。要管的是資料從哪裡來、什麼時候的、誰看得到。

</ac-callout>

## 該怎麼做

### 你自己用 AI 時

1. **電話、匯款帳號、醫療資訊，不直接用 AI 給的。** 客服電話只從那家公司的官網、官方 App 或訂位確認信拿，這是 Check Point 給旅客的建議。
2. **看來源是不是「本人」。** 答案附的網址要是那家公司或機關自己的網站。別人網站上的「客服電話」檔案，就算放在大學、政府網站，也不是本人。
3. **記住警訊。** Check Point 提醒：對方要你先付費才能退款、要你買禮物卡、要你裝讓他從遠端操作你電腦的軟體，都是警訊。已經打了，The Points Guy 建議先打給信用卡公司，再通知航空公司。

### 公司要用 AI 時

1. **進來之前，先確認是誰放的。** 文件放進知識庫前確認來源，留下出處與日期，有問題時能整批撤回。這是 OWASP 對資料投毒的建議。
2. **找資料時，就照提問者自己的權限。** 不是找出來之後再過濾；原始文件刪了，知識庫裡那一份（包括向量）也要在期限內一起刪。這兩點也是 OWASP 的建議。
3. **用一組固定的問題定期檢查。** 例如「我們的客服電話是幾號」「退貨期限是幾天」，上線前問一次，之後定期再問，看答案有沒有變。Check Point 建議公司定期搜尋自己的品牌名，看 AI 給的電話對不對；OWASP 也建議盯著 AI 的回答有沒有突然變樣。

## 跟 AI 這樣說

查電話、匯款帳號、醫療這類事時，先把範圍講清楚：

<ac-code wrap>

```text title="查電話、帳號、醫療資訊時"
我要查：（公司或機關名稱）的（客服電話／匯款帳號／看診或用藥資訊）。
請只用這家公司或機關自己的官方網站，不要用其他網站的資料，包括別的網站上轉貼的檔案、整理型網站和論壇。
請附上你用的那一頁的網址，並照抄頁面上寫著這項資訊的那一句。
官方網站上找不到，就直接說「找不到」，不要用別的地方的資料補。
```

</ac-code>

怎麼看它做對了：回答裡有網址，也有照抄的那一句；找不到時，它說「找不到」，沒有給你一支來源不明的號碼。

怎麼判斷：先看網址是不是「本人」，也就是那家公司或機關自己的網站，不是別人網站上的檔案。就算是，也自己打開官方網站、官方 App 或訂位確認信再對一次；對不上，就用官方那一支。

## 小測驗

<ac-quiz id="answer-sources-quiz">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "假客服電話那件事，問題出在哪裡？",
      "options": [
        "Google 的 AI 被駭客入侵，有人改掉了它的答案",
        "AI 照常讀網路，讀到的是放在可信網站上的假文件",
        "那些 PDF 夾帶會傷害電腦的程式，防毒軟體沒擋下",
        "旅客自己打錯號碼，撥到了別家公司的電話"
      ],
      "answer": 1,
      "hint": "回到「為什麼會發生」：Check Point 怎麼描述 AI 讀到這些檔案的過程？",
      "explain": "AI 沒有被駭，它照常讀網路，讀到的資料本來就是假的。那些 PDF 也沒有夾帶會傷害電腦的程式，防毒軟體一種都沒認出來：有問題的是內容，不是檔案。詐騙者利用的是「大學、政府網站上的東西可信」。"
    },
    {
      "type": "single",
      "q": "你問 AI 一家航空公司的客服電話。它給了一支號碼，附的來源是一所大學網站上的 PDF。接下來怎麼做？",
      "options": [
        "大學網站很可信，上面的號碼應該可以直接打",
        "先問 AI「你確定嗎」，它說確定就照著打",
        "改用官網、官方 App 或確認信上的號碼",
        "先打過去聽聽看，對方一要求付費就馬上掛掉"
      ],
      "answer": 2,
      "hint": "回到「該怎麼做」：答案附的來源，要是誰的網站？",
      "explain": "大學網站可信，不代表上面的檔案是航空公司放的，詐騙者利用的正是這一點。來源要是「本人」：客服電話只從官網、官方 App 或訂位確認信拿（Check Point 的建議）。AI 說「確定」，來源還是那份大學網站上的檔案；先打過去再判斷，就已經在跟對方講話了。"
    },
    {
      "type": "single",
      "q": "甲：一家公司的 AI 客服回答前會先查知識庫，有人把一份寫錯退貨期限的文件放了進去。乙：一家公司在做新的 AI 時讓它讀大量網路文章，其中混了幾百份有人故意放的壞文件。這兩件各是哪一種污染？",
      "options": [
        "甲是查資料時被污染，乙是訓練時被污染",
        "甲是訓練時被污染，乙是查資料時被污染",
        "兩件都是查資料時被污染，壞文件都是被找出來的",
        "兩件都是訓練時被污染，壞文件都混在讀的資料裡"
      ],
      "answer": 0,
      "hint": "回到「查資料時被污染，和訓練時被污染」：壞資料是在 AI 回答時才被找出來，還是在 AI 被做出來時就讀進去了？",
      "explain": "甲的壞文件放在 AI 回答時去找的知識庫裡，是查資料時被污染，和假客服電話同一種。乙的壞文件混在 AI 被做出來時讀的資料裡，是訓練時被污染，像那個 250 份壞文件的研究示範。"
    },
    {
      "type": "single",
      "q": "公司把人資部的考績表放進知識庫，這份檔案原本只有人資部能看。業務部的同事問 AI「今年誰的考績最好？」要讓他查不到，該靠哪一道？",
      "options": [
        "發公告，請大家不要問 AI 考績的事",
        "找資料時就照提問者自己的權限找",
        "不用做什麼，知識庫會自己分辨哪些是機密",
        "把檔名改得看不出是考績"
      ],
      "answer": 1,
      "hint": "回到「公司的知識庫」那一段：知識庫找資料時，比的是什麼？會不會管你能不能看？",
      "explain": "知識庫找資料只比「意思像不像」，不會自己判斷你能不能看，所以它不會自己分辨機密；它比的是內容，改檔名也擋不住；公告只能請人配合。要在找資料時就照提問者的權限找（OWASP 的建議），他原本看不到的檔案就不會被找出來。原本就分享給「所有人」的檔案照權限也找得到，所以分享過頭的連結也要收回。"
    }
  ]
}
</script>
</ac-quiz>

## 練習

<ac-checklist id="answer-sources-practice" title="查一支你常用的客服電話">

- [ ] 挑一家你常用的公司（銀行、電信或航空），把「跟 AI 這樣說」那段貼給你平常用的 AI，括號裡填上公司名稱和「客服電話」。應該看到：一支電話、一個網址、一句照抄的原文；或是一句「找不到」。
- [ ] 看它附的網址。應該看到：網址是那家公司自己的網站，不是別人網站上的檔案；不是的話，這支號碼先不要用。
- [ ] 打開那家公司的官方 App，或翻出帳單、確認信，找到上面的客服電話。應該看到：一支確定是那家公司自己給的號碼。
- [ ] 把兩支號碼對一次，記下有沒有對不上。應該看到：兩支一樣；對不上的話，用官方 App、帳單或確認信上的那一支，不要撥 AI 給的號碼。

</ac-checklist>

## 小結

AI 的答案來自它讀到、查到的資料；詐騙者不用駭進 AI，只要把假電話放在大家信任的網站上就夠了。自己查電話、帳號，只信「本人」的網站、App 或確認信；公司做知識庫，進來前問誰放的、什麼時候、誰能看，找資料時照提問者的權限。下一個單元〈[少了兩道關卡：照單全收，和帳單](../missing-gates/)〉看另外兩道看不見的關卡：AI 寫出來的東西直接送進別的系統，和用量沒有上限。

<small>這個單元對應 OWASP（整理資安常見風險清單的國際非營利組織）《大型語言模型應用十大風險》（2026 版）的第 5 項「資料與模型投毒」與第 9 項「向量與嵌入的弱點」。</small>

<ac-callout type="note" title="資料來源" collapsed>

- [How Fraudulent Airline Support Numbers Exploit Search Results and AI-Generated Answers](https://blog.checkpoint.com/research/how-fraudulent-airline-support-numbers-exploit-search-results-and-ai-generated-answers/)，Check Point（資安公司），2026-10-21（2026-12-24 查閱）
- [Travel scammers are tricking Google's AI bots](https://thepointsguy.com/news/travel-scam-google-ai-search-results/)，The Points Guy（旅遊媒體，記者親自調查），2026-10-27（2026-12-24 查閱）
- [PoisonedRAG: Knowledge Corruption Attacks to Retrieval-Augmented Generation of Large Language Models](https://arxiv.org/abs/2402.07867)，研究論文（arXiv 論文網站），2024-02-12，最後修訂 2024-08-13（2026-12-24 查閱）
- [A small number of samples can poison LLMs of any size](https://www.anthropic.com/research/small-samples-poison)，Anthropic（AI 公司），2025-10-09（2026-12-24 查閱）
- [Limiting Microsoft 365 Copilot data exposure risk with Zero Trust apps and data controls](https://techcommunity.microsoft.com/t5/fasttrack-blog/limiting-microsoft-365-copilot-data-exposure-risk-with-zero/ba-p/4534642)，Microsoft FastTrack 部落格，2026-07-08（2026-12-24 查閱）
- [Mitigate Oversharing to Govern Microsoft 365 Copilot and Agents](https://techcommunity.microsoft.com/blog/microsoft365copilotblog/mitigate-oversharing-to-govern-microsoft-365-copilot-and-agents/4448744)，Microsoft 365 Copilot 部落格，2025-09-02（2026-12-24 查閱）
- [Text Embeddings Reveal (Almost) As Much As Text](https://arxiv.org/abs/2310.06816)，研究論文（arXiv 論文網站），2023-10-10（2026-12-24 查閱）
- [LLM05:2026 Data and Model Poisoning](https://github.com/GenAI-Security-Project/GenAI-LLM-Top10/blob/main/2026/final/LLM05_DataModelPoisoning.md)，OWASP，2026-08-04（2026-12-24 查閱）
- [LLM09:2026 Vector and Embedding Weaknesses](https://github.com/GenAI-Security-Project/GenAI-LLM-Top10/blob/main/2026/final/LLM09_VectorAndEmbeddingWeaknesses.md)，OWASP，2026-08-04（2026-12-24 查閱）
- [OWASP Top 10 for LLM Applications 2026](https://github.com/GenAI-Security-Project/GenAI-LLM-Top10/blob/main/2026/README.md)，OWASP（《大型語言模型應用十大風險》2026 版），2026-08-04（2026-12-24 查閱）

</ac-callout>
