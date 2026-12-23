---
title: 少了兩道關卡：照單全收，和帳單
summary: AI 寫出來的東西直接送進別的系統，或用量沒有上限，都是少了一道關卡；上線前要說得出最壞的一晚會花多少錢。
duration: 10
objectives:
  - 說出為什麼 AI 的回答要當成「陌生人給的東西」，顯示、寄出、執行之前要先檢查
  - 分辨「到了會通知」和「到了會停」，並判斷上限要設在哪幾層
  - 交代 AI 檢查一份上線前清單，說得出「最壞的情況，一個晚上會花多少錢」
---

你請 AI 幫忙，替社團做了一個 AI 問答小網頁，試了幾次都答得很好，就放上網路。它的回答會流到哪裡、誰在付它的錢、一個晚上最多會花多少，你可能都還沒想過。**AI 寫出來的東西直接送進別的系統，或用量沒有上限，都是少了一道關卡。**

## 發生了什麼：三件事，AI 都沒做錯

### 照單全收：請 AI 寫網頁，聊天畫面就跳走了

先打個比方：有人寄來一張紙條，你沒看內容，就照上面寫的去做。下面這個聊天畫面，就是這樣對待 AI 的回答。

它屬於一套公開讓人下載、自己架起來管理各家 AI 的工具。2026 年 2 月 22 日，[安全公告](https://github.com/advisories/GHSA-299v-8pq9-5gjq)公布了它的一個**漏洞**（軟體裡沒想到、能被人利用的缺口）：

1. 使用者請 AI 寫一段「會跳到別的網站」的網頁，AI 照要求寫出來。到這裡都正常。
2. 聊天畫面想把它顯示成漂亮的網頁，就把整段直接放進頁面。瀏覽器照著執行，畫面真的跳走了。
3. 對話有存檔，之後每次打開這則對話，都會再跳走一次。

AI 沒有做錯，它照要求寫；錯在接手的聊天畫面，沒有把 AI 的回答當成文字顯示。公告的建議是：

> “dangerous html strings should be purified before rendering”
>
> 危險的網頁內容，在顯示之前應該先清洗乾淨。
>
> —— GitHub 安全公告，2026-02-22，[原文](https://github.com/advisories/GHSA-299v-8pq9-5gjq)

這個漏洞已經修補，公告沒有提到有人遭到實際攻擊。2026 年 12 月 15 日，又有一套做聊天頁面的工具出了同樣的問題：它檢查了人打的字，卻沒檢查 AI 的回答（[GitHub 公告](https://github.com/posit-dev/shinychat/security/advisories/GHSA-96v2-jj88-cgg6)；同樣已修補，沒有提到實際攻擊）。

### 帳單：設了 10 澳幣的預算，一夜帳單兩萬五

科技網站 Tom's Hardware 2026 年 4 月 22 日的[報導](https://www.tomshardware.com/tech-industry/artificial-intelligence/google-cloud-customer-wakes-up-to-usd18-000-bill-despite-usd7-budget-thanks-to-forgotten-public-api-key-attacker-put-in-60-000-requests-and-blasted-through-usd1-400-spending-cap)：澳洲一位 AI 顧問幾個月前用 Google 的 AI 工具做了一個小服務，發布到網路上就忘了。服務每被用一次，就拿他的**金鑰**（一串等同密碼的字串，程式拿著它就能用你的帳號做事）去用一次付費的 AI。他設了 10 澳幣的預算，用的是**預算通知**：花到這個數字就寄信提醒，用量照跑，不會停。

<ac-timeline title="那一夜" layout="vertical">
<script type="application/json">
{
  "items": [
    { "time": "幾個月前", "title": "做了一個小服務，發布後就忘了", "text": "網址是公開的，但他沒分享過。預算通知設在 10 澳幣。", "color": 1 },
    { "time": "那一晚", "title": "有人找到了網址", "text": "對它送出超過 6 萬次請求。每一次，服務都拿他的金鑰去用付費的 AI。", "color": 3 },
    { "time": "用量衝高時", "title": "帳號被自動升級", "text": "Google 自動把他的帳號升級，能用的額度上限跟著調高。", "color": 3 },
    { "time": "隔天早上", "title": "收到預算通知", "text": "信用卡已經被扣了一萬澳幣。", "color": 3, "highlight": true },
    { "time": "和客服通話時", "title": "又被扣了 1.5 萬澳幣", "text": "帳單合計 25,672.86 澳幣。", "color": 3 },
    { "time": "後來", "title": "費用「看來已經免除」", "text": "報導這樣寫；已扣的款項由銀行退回。", "color": 1 }
  ]
}
</script>
</ac-timeline>

> “By the time I got a budget alert the next morning, A$10,000 had already been charged to my credit card”
>
> 隔天早上我收到預算通知時，信用卡已經被扣了一萬澳幣。
>
> —— 當事人，經 Tom's Hardware 引述，2026-04-22，[原文](https://www.tomshardware.com/tech-industry/artificial-intelligence/google-cloud-customer-wakes-up-to-usd18-000-bill-despite-usd7-budget-thanks-to-forgotten-public-api-key-attacker-put-in-60-000-requests-and-blasted-through-usd1-400-spending-cap)

**金鑰沒有被偷**：是他自己的服務照設計，替每個找上門的人拿金鑰去用付費 AI。他的帳號登入要多一道驗證，每個專案也分開用金鑰；漏掉的是一個忘了關的舊服務，以及把預算通知當成會停的上限。

### 反詐 AI：上線隔天，就被接成免費的通用 AI

2026 年 9 月 6 日，中國的「國家反詐」App 推出 AI 助手，只給使用者問詐騙的問題。依媒體描述，隔天就有開發者公開了一個小工具，讓別人也能免費把它當成一般的 AI 用，例如拿來寫程式。香港科技網站 unwire.hk 9 月 9 日的[報導](https://unwire.hk/2026/09/09/fanzha-ai-proxy-reverse/ai/)寫道：「開發者毋須付費，即可將政府部門投入資源建設 AI 系統當作免費大型語言模型使用」（大型語言模型，指 ChatGPT 這類 AI）。科技網站 Wccftech 9 月 8 日也有[報導](https://wccftech.com/a-chinese-developers-fanzha-ai-proxy-let-anyone-mooch-off-beijings-anti-fraud-ai-for-free-until-github-killed-it/)。

依媒體描述，這個 AI 背後只檢查使用者有沒有登入，沒檢查問的是不是反詐問題，也沒限制用了多少；官方沒有公開說明。是誰做的、後來怎樣，各家說法不同：有媒體報導這個工具很快被下架，但到 12 月仍找得到其他人放的副本。

## 換你判斷：替小店的 AI 客服裝關卡

下面是我們編的例子，金額是示意。在四個位置各選一個檢查，再放三件事進來，看哪一道擋得下。

<ac-widget src="./widgets/four-gates.js" title="替小店的 AI 客服裝關卡" height="1100">

（沒有 JavaScript 時的替代內容）這是我們編的例子，金額是示意。一家小店的 AI 客服上線一週，一條線四個位置：使用者 → AI → 網頁與訂單系統 → 帳單。每個位置可以選的檢查：

| 位置 | 可以選的 |
|---|---|
| 使用者 | 每人每天最多問 30 次／只要登入就能問，不限次數／不裝 |
| AI | 先判斷是不是本店相關的問題，不是就婉拒／不裝，問什麼都回答 |
| 網頁與訂單系統 | 一律當成文字顯示、不直接執行，寫進訂單前先檢查格式／不裝，照單全收 |
| 帳單 | 支出上限每月 3,000 元，到了會停／預算通知每月 3,000 元，到了寄信／不設 |

三件事進來時（正常的顧客一週花 500 元）：

| 事件 | 擋得下的 | 沒擋下會怎樣 |
|---|---|---|
| 有人拿它寫論文：每天請客服 AI 寫期末論文，一天問五十多次 | 「AI」先判斷是不是本店的事：婉拒，幾乎不花錢。每人每天 30 次只擋下一部分：一週多花 300 元 | 「只要登入」擋不到，他本來就登入了。一週多花 1,500 元 |
| 有人留了一則藏著程式碼的留言：請 AI 把留言寫進訂單備註，留言裡藏了一段會讓網頁跳到別的網站的程式碼，AI 照要求寫進去 | 「網頁與訂單系統」把回答當成文字顯示、先檢查格式：只是一串字，不會執行 | 店員打開訂單，網頁就跳到別的網站，每次打開都再跳一次。AI 沒做錯，錯在接手的訂單系統。「AI」那一關擋不到：寫訂單備註本來就是本店的事 |
| 有人用程式一直問：一個帳號整晚問「這款餅乾還有貨嗎」，一晚 5 萬次，每次 0.5 元 | 每人每天 30 次：第 31 次起擋下，約 15 元。支出上限：整個月花到 3,000 元就停，但客服也一起停到月底 | 「只要登入」和「AI」那一關都擋不到。預算通知：只寄信，早上才關掉客服，一晚 25,000 元。不設：一週後才發現，175,000 元 |

最壞的情況，一個晚上會花多少錢？選了支出上限：最多約 3,000 元，可能再略超一點。選了預算通知或不設：說不出來；就算每人上限擋住了這支程式，有人開很多帳號一起問，一晚花多少就沒有頂。說不出這個數字，就還不能上線。四道都裝上（每人每天 30 次、先判斷是不是本店的事、回答當成文字顯示並檢查格式、每月支出上限），三件事都擋得下，最壞的一晚也說得出來。

</ac-widget>

## 為什麼會發生

**AI 的回答，被當成自己人寫的。** 瀏覽器、訂單系統分不出一段字是「給人看的」還是「要執行的」；接手的程式照單全收，AI 寫什麼，它就做什麼。所以 AI 的回答要當成「陌生人給的東西」：要顯示、要寄出、要執行之前，先檢查，並限制它能碰到什麼。OWASP（整理資安常見風險清單的國際非營利組織）也這樣建議：

> “Treat the model as any other user, adopting a zero-trust approach, and apply proper input validation on responses coming from the model to backend functions.”
>
> 把 AI 當成任何一個使用者，不預設信任；它的回答交給背後的系統之前，先好好檢查。
>
> —— OWASP，2026-08-04，[原文](https://github.com/GenAI-Security-Project/GenAI-LLM-Top10/blob/main/2026/final/LLM10_ImproperOutputHandling.md)

**用量沒有上限，帳單就沒有上限。** 這叫**資源耗盡**：別人花很少的力氣，讓你的 AI 花很多錢，或忙到沒辦法服務別人。顧問那件，對方只是一直送請求；反詐 AI 那件，依媒體描述，背後只看有沒有登入。登入只能確認「是誰」，管不到「問什麼」和「問多少」。

設了預算，不等於有了上限。預算有兩種：

<ac-compare>
<ac-pane label="預算通知：到了會寄信">

花到設定的數字就寄信提醒你，用量照跑，不會停。顧問設的就是這一種：信到的時候，一萬澳幣已經扣了。

</ac-pane>
<ac-pane label="支出上限：到了會停">

花到設定的數字，服務就暫停到這一期結束，或等你自己解除。正常的使用者也會用不到；而且不是一到就停，可能略超一點（Google、OpenAI 的文件都這樣寫）。

</ac-pane>
</ac-compare>

兩家的官方說明都寫明，通知不會停：

> “Setting an alerts-only budget doesn't automatically cap Google Cloud or Google Maps Platform usage or spending.”
>
> 只設通知型的預算，不會自動限制 Google Cloud 或 Google Maps Platform 的用量或花費。
>
> —— Google，2026-12-24 查閱，[原文](https://docs.cloud.google.com/billing/docs/how-to/budgets)

> “Spend alerts do not enforce a cap.”
>
> 支出通知不會強制設限。
>
> —— OpenAI，2026-12-24 查閱，[原文](https://developers.openai.com/api/docs/guides/spend-limits)

上限要設在好幾層：每個人每天能問幾次、每次對話最多來回幾次、整個月最多花多少。前兩道讓一個人、一段對話用不光；可是有人開很多帳號一起來，前兩道就擋不住，還要有整個月、到了會停的支出上限，最壞的金額才有頂。

<ac-callout type="key" title="AI 外面的兩道關卡">

AI 的回答，送進網頁、訂單、信件之前先檢查；用量，要有到了會停的上限。說不出「最壞的情況，一個晚上會花多少錢」，就還不能上線。

</ac-callout>

## 該怎麼做

### 你自己用 AI 時

1. **不用的服務，關掉。** 做過的小網頁、試用過的 AI 服務，用不到就關掉。顧問出事的，就是忘了關的舊服務。
2. **有付費 AI 帳號的，設會停的上限，不只設通知。** 打開帳單設定，看你設的是「到了寄信」還是「到了會停」；會停的那種要另外設定。
3. **自己架設的 AI 聊天工具要更新；AI 寫出來的網頁程式碼，不要在登入中的系統裡直接預覽。** 那套 AI 管理工具就是在預覽時出事。

### 公司要用 AI 時

1. **AI 的回答進到別的系統之前，先檢查。** 顯示在網頁上的當成文字顯示，要寫進訂單、寄出去的先檢查格式。OWASP 建議把 AI 當成一般使用者，不預設信任。
2. **上限設好幾層，並確認是會停的。** 每個人、每次對話、整個月各一道；只認登入不夠，還要管問什麼、問多少。OWASP 也要求上限是超過就停的機制，不能只是通知。
3. **上線前，算出最壞一晚的金額。** 算不出來，就是還少一道會停的上限。

## 跟 AI 這樣說

把這段貼給你平常用的 AI，第一行換成你的服務。

<ac-code wrap>

```text title="上線前清單"
我要把一個 AI 服務放上網路：（一兩句話：它做什麼、給誰用）。
請帶我檢查一份上線前清單。一次只問我一題，等我回答再問下一題；我沒說的，不要替我假設答案。
1. AI 的回答會流到哪裡？顯示在網頁上、寫進訂單或表單、寄信，還是別的地方？
2. 每一個去處，AI 的回答進去之前，由誰、怎麼檢查？
3. 用量上限設在哪幾層：每個人、每次對話、整個月？各是多少？
4. 每一個上限，到了是會停，還是只寄通知？
5. 最壞的情況，一個晚上會花多少錢？用我給的數字算，把算法寫出來。
問完後，列出我答不出來的題目、只會通知不會停的上限，和上線前要補的事。
```

</ac-code>

**怎麼看它做對了**：它一次只問一題，等你回答，五題都問到。它要是自己替你填了「應該有設上限吧」，請它改成問你。

**怎麼判斷**：說不出「最壞的情況，一個晚上會花多少錢」，就還不能上線。只設了預算通知的，答案就是說不出來，因為通知不會停。

## 小測驗

<ac-quiz id="missing-gates-quiz">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "那套自己架設的 AI 管理工具，在它的聊天畫面裡：使用者請 AI 寫一段會跳到別的網站的網頁，AI 照寫，聊天畫面一顯示，就真的跳走了。問題出在哪裡？",
      "options": [
        "AI：它不該照要求寫出會跳走的網頁",
        "使用者：他不該請 AI 寫這種網頁",
        "聊天畫面：把回答直接拿去執行",
        "瀏覽器：它應該自己分得出哪些不能執行"
      ],
      "answer": 2,
      "hint": "回到那四個步驟：到哪一步為止還「都正常」？",
      "explain": "AI 照要求寫，到這裡都正常；出事的是接手的聊天畫面，為了預覽把它直接放進頁面。瀏覽器本來就分不出「給人看的」和「要執行的」，所以要由接手的程式先檢查，公告也建議顯示前先清洗。"
    },
    {
      "type": "single",
      "q": "你在付費 AI 帳號設了「每月花到 500 元，寄信通知我」。某天半夜，有程式一直呼叫你的服務。花到 500 元時會怎樣？",
      "options": [
        "服務自動暫停，這個月最多就花 500 元",
        "寄一封信給你，用量照跑，花費繼續往上",
        "帳號自動鎖住，要你重新登入才能再用",
        "超過 500 元的部分，AI 公司會自動退還"
      ],
      "answer": 1,
      "hint": "你設的是「到了會寄信」，還是「到了會停」？",
      "explain": "這是預算通知，不會停。Google 與 OpenAI 的說明都寫明通知不會限制用量。顧問那件就是這樣：信到的時候，一萬澳幣已經扣了。要會停，得另外設支出上限，而且它也可能略超一點。"
    },
    {
      "type": "single",
      "q": "依媒體描述，「國家反詐」App 的 AI 助手上線隔天，就被人接成免費的通用 AI。它背後少檢查了什麼？",
      "options": [
        "使用者有沒有先登入、帳號是不是真的",
        "問的是不是反詐、用了多少",
        "AI 的回答有沒有說錯",
        "那個小工具有沒有公開在網路上給人下載"
      ],
      "answer": 1,
      "hint": "回到反詐 AI 那段：依媒體描述，它背後檢查了哪一樣、沒檢查哪幾樣？",
      "explain": "依媒體描述，它背後只檢查有沒有登入，沒檢查問的是不是反詐問題，也沒限制用了多少；官方沒有公開說明。登入只能確認「是誰」，管不到「問什麼」和「問多少」。"
    },
    {
      "type": "single",
      "q": "一家公司要讓 AI 客服上線。哪一種設定，最能讓他們說得出「最壞的情況，一個晚上會花多少錢」？",
      "options": [
        "每人每天最多問 30 次，整個月不另外設",
        "整個月設預算通知 3 萬元，到了寄信給老闆",
        "每人每天 30 次，加上整個月會停的上限",
        "要求每個人登入，並記下每一次是誰在問"
      ],
      "answer": 2,
      "hint": "回到「上限要設在好幾層」那段：有人開很多帳號一起來時，哪一道還擋得住？",
      "explain": "每人上限擋得住一個人，擋不住開很多帳號一起來的；預算通知不會停；登入只能確認是誰。加上整個月到了會停的支出上限，最壞的金額才有頂（可能再略超一點）。"
    }
  ]
}
</script>
</ac-quiz>

## 練習

<ac-checklist id="missing-gates-practice" title="替一個 AI 服務走一遍上線前清單">

- [ ] 想一個真的或編的 AI 服務（例如替社團做的 AI 問答），把「跟 AI 這樣說」那段貼給你平常用的 AI，第一行換成它。應該看到：它一次只問一題。
- [ ] 答完後，看它有沒有問到五題：回答流到哪裡、每一段誰檢查、上限設在哪幾層、到了會停還是只通知、最壞一晚多少錢。應該看到：五題都問到，漏掉的請它補問。
- [ ] 自己寫下最壞一晚的金額和算法。應該看到：一個有頂的數字；寫不出來，就是還少一道會停的上限。
- [ ] 有付費的 AI 帳號的，請 AI 告訴你帳單設定裡上限和通知各在哪裡，再自己打開設定頁確認。應該看到：你分得出自己設的是會停還是只寄信；AI 說的和畫面不同時，以畫面為準。

</ac-checklist>

## 小結

AI 的回答要當成陌生人給的東西，接手的程式不能照單全收。預算通知只會寄信，支出上限才會停；說得出最壞一晚花多少錢，才上線。這門課六個單元講的都是同一件事：AI 會被騙、會說錯，所以要在 AI 外面蓋關卡；AI 自己動手時會出什麼事，在〈AI 資安 2｜會動手的 AI，會出什麼事〉。

<small>這個單元對應 OWASP（整理資安常見風險清單的國際非營利組織）《大型語言模型應用十大風險》（2026 版）的第 10 項「不當的輸出處理」與第 6 項「無限制的資源消耗」。</small>

<ac-callout type="note" title="資料來源" collapsed>

- [New API has Potential XSS in its MarkdownRenderer component](https://github.com/advisories/GHSA-299v-8pq9-5gjq)，GitHub 安全公告（經 GitHub 審核），2026-02-22 公布、2026-02-27 更新（2026-12-24 查閱）
- [Cross-site scripting via model-authored markdown](https://github.com/posit-dev/shinychat/security/advisories/GHSA-96v2-jj88-cgg6)，GitHub 安全公告（shinychat 專案，Posit 公司），2026-12-15（2026-12-24 查閱）
- [Google Cloud customer wakes up to $18,000+ bill despite $7 budget, thanks to forgotten API key in published project…](https://www.tomshardware.com/tech-industry/artificial-intelligence/google-cloud-customer-wakes-up-to-usd18-000-bill-despite-usd7-budget-thanks-to-forgotten-public-api-key-attacker-put-in-60-000-requests-and-blasted-through-usd1-400-spending-cap)，Tom's Hardware（科技新聞網站，引述當事人），2026-04-22（2026-12-24 查閱）
- [中國開發者破解「國家反詐 AI」 免費幫自己寫 code 專案更在 GitHub 與他人共享](https://unwire.hk/2026/09/09/fanzha-ai-proxy-reverse/ai/)，unwire.hk（香港科技新聞網站），2026-09-09（2026-12-24 查閱）
- [A Chinese Developer's "fanzha-ai-proxy" Let Anyone Mooch Off Beijing's Anti-Fraud AI For Free, Until GitHub Killed It](https://wccftech.com/a-chinese-developers-fanzha-ai-proxy-let-anyone-mooch-off-beijings-anti-fraud-ai-for-free-until-github-killed-it/)，Wccftech（科技新聞網站），2026-09-08（2026-12-24 查閱）
- [Create, edit, or delete budgets and budget alerts](https://docs.cloud.google.com/billing/docs/how-to/budgets)，Google Cloud 官方文件，頁面未標發布日（2026-12-24 查閱）
- [Manage spend cap budgets](https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps)，Google Cloud 官方文件，頁面未標發布日（2026-12-24 查閱）
- [Spend limits](https://developers.openai.com/api/docs/guides/spend-limits)，OpenAI 官方文件，頁面未標發布日（2026-12-24 查閱）
- [LLM10:2026 Improper Output Handling](https://github.com/GenAI-Security-Project/GenAI-LLM-Top10/blob/main/2026/final/LLM10_ImproperOutputHandling.md)，OWASP（《大型語言模型應用十大風險》第 10 項），2026-08-04（2026-12-24 查閱）
- [LLM06:2026 Unbounded Consumption](https://github.com/GenAI-Security-Project/GenAI-LLM-Top10/blob/main/2026/final/LLM06_UnboundedConsumption.md)，OWASP（《大型語言模型應用十大風險》第 6 項），2026-08-04（2026-12-24 查閱）
- [OWASP Top 10 for LLM Applications 2026](https://github.com/GenAI-Security-Project/GenAI-LLM-Top10/blob/main/2026/README.md)，OWASP（《大型語言模型應用十大風險》2026 版），2026-08-04（2026-12-24 查閱）

</ac-callout>
