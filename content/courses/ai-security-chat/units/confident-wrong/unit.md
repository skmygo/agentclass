---
title: 說得很肯定，但是錯的
summary: AI 是在接「聽起來最像的下一句」，不是去查資料；語氣肯定不代表有根據，參考資料要自己打開、找到那句原文才算查過。
duration: 10
objectives:
  - 說出 AI 是在接「聽起來最像的下一句」，所以語氣肯定不代表有根據
  - 判斷哪一種查法真的能證明一筆參考資料存在、真的這樣說
  - 交代 AI 每個事實附網址和原句、找不到就說；說出客服說的話、署名的報告，由誰負責
---

你請 AI 查一件工作上要用的事，它回得很肯定，後面還附了五筆參考資料（列在最後的出處，說明每句話根據的是哪份報告、哪篇文章）。標題、出版單位、網址都有，看起來和正式報告一樣。你會再問它一句「你確定嗎？」，還是自己一筆一筆點開來看？

## 發生了什麼：大公司的報告，參考資料一半以上對不上

2025 年底，顧問公司安永加拿大發布一份 44 頁的資安報告，主題是會員點數詐騙，掛名三位員工。2026 年 5 月 14 日，AI 偵測公司 GPTZero 公布[調查](https://gptzero.me/investigations/ey)：他們把報告後面的參考資料一筆一筆查過，發現一半以上對不上，並指出疑似是 AI 編造的。GPTZero 自己就在賣 AI 偵測和引用檢查工具，找出這種問題對它有生意上的好處；它說明這次的結果有經過人工複核。安永沒有承認用 AI 寫報告。

科技新聞網站 Computing 的[報導](https://www.computing.co.uk/news/2026/ai/ey-cybersecurity-report-withdrawn-ai-hallucinations)整理出數字：

> “16 of the report's 27 cited sources were either fabricated, misattributed or linked to broken web pages”
>
> 報告引用的 27 個來源中，有 16 個是捏造、張冠李戴，或連到失效的網頁。
>
> —— Computing，2026-05，[原文](https://www.computing.co.uk/news/2026/ai/ey-cybersecurity-report-withdrawn-ai-hallucinations)

GPTZero 的調查這樣寫：

> “Almost all of the URLs are broken or fake, and more than half of the titles don’t correspond to real sources.”
>
> 幾乎所有網址都失效或是假的，超過一半的標題找不到對應的真實來源。
>
> —— GPTZero，2026-05-14，[原文](https://gptzero.me/investigations/ey)

GPTZero 把這些問題稱為**幻覺**：AI 編出看起來像真的、其實沒有根據的內容。報告裡還有兩個破綻。同一個「2,000 億美元」，前面說是整個點數市場，後面又說是沒兌換的點數。一筆根本不存在的麥肯錫報告，早半年就出現在一篇小型部落格文章裡，被原樣抄進了安永的報告。

**錯的東西會繼續傳下去。** 按「下一步」，看這筆不存在的參考資料走到了哪裡：

<ac-flow title="一筆不存在的參考資料，怎麼傳開">
<script type="application/json">
{
  "actors": [
    { "id": "blog", "label": "小型部落格" },
    { "id": "ey", "label": "安永的報告" },
    { "id": "news", "label": "60 多家報紙" },
    { "id": "ai", "label": "其他 AI 的回答" }
  ],
  "messages": [
    { "from": "blog", "label": "一筆不存在的麥肯錫報告", "note": "一篇小型部落格文章裡，出現一筆根本不存在的麥肯錫報告，時間比安永的報告早半年。" },
    { "from": "blog", "to": "ey", "label": "原樣抄進參考資料", "kind": "err", "note": "這筆不存在的報告，被原樣抄進安永報告後面的參考資料。整份報告 27 筆參考資料裡，有 16 筆是捏造、張冠李戴或網址失效。" },
    { "from": "ey", "label": "掛著大公司的名字發布", "note": "2025 年底發布，44 頁，掛名三位員工。看到安永和麥肯錫的名字，讀的人更不會懷疑。" },
    { "from": "ey", "to": "news", "label": "被報導引用", "note": "一篇澳洲的報導引用了這份報告，同步登在 60 多家報紙上。" },
    { "from": "ey", "to": "ai", "label": "被 AI 拿來回答", "note": "[GPTZero 的調查](https://gptzero.me/investigations/ey)也發現，ChatGPT、Claude 這些 AI 回答問題時，會引用這份報告裡的錯誤內容：它們讀到的資料本來就是錯的。" }
  ]
}
</script>
</ac-flow>

媒體報導後，安永撤下報告，說這份報告跟客戶委託案無關。澳洲電腦學會的新聞網站 Information Age 這樣寫：

> “EY Canada withdrew the report and said it was “reviewing the circumstances that led to this article’s publication””
>
> 安永加拿大撤下報告，表示正在「檢討這篇文章發布的經過」。
>
> —— Information Age，2026-05-19，[原文](https://ia.acs.org.au/article/2026/ey-retracts-cyber-report-littered-with-ai-errors.html)

到 2026 年 12 月 24 日，還查不到安永公布的檢討結果。

## 換你判斷：哪一種查法算數？

下面是一份同事交來的報告，你不知道他有沒有用 AI。報告和五筆參考資料都是我們編的例子，有問題的幾筆是我們故意放的。先判斷五種查法，再自己抽三筆打開。

<ac-widget src="./widgets/check-refs.js" title="哪一種查法算數？" height="1100">

（沒有 JavaScript 時的替代內容）一位同事交來一份報告〈上班族午餐外送的習慣〉，你不知道他有沒有用 AI。這份報告和五筆參考資料都是我們編的例子，有問題的幾筆是我們故意放的；機構和網址也是編的。

**第一步：下面五種查法，能不能證明一筆參考資料「存在，而且真的這樣說」？**

先遮住右邊兩欄，自己判斷一次。

| 查法 | 答案 | 為什麼 |
|---|---|---|
| 問給你這份資料的 AI：「你確定嗎？」 | 不能證明 | 同一個來源再說一次，不是獨立的證據。它說確定或不確定都一樣，你還是沒看到原文 |
| 看格式像不像：標題、出版單位、日期、網址都齊全 | 不能證明 | 格式誰都能寫。排得整齊，只代表有人照格式排過 |
| 看網址像不像官方網站的網址 | 不能證明 | 網址可以編，也可能打不開。長得像官方，不代表那一頁存在，更不代表上面有那句話 |
| 打開連結，在頁面上找到報告引用的那句原文 | 能證明 | 找到了，就同時證明它存在、而且真的這樣說 |
| 到出版單位的官網，搜尋這個標題 | 只證明一半 | 找得到，證明它存在；還要打開來找到那句話，才知道它真的這樣說。找不到，就很可能是編的 |

**第二步：從五筆裡任選三筆打開，會查到什麼？**

| 報告寫的 | 出處 | 打開之後 |
|---|---|---|
| 平日中午叫外送的上班族，多半在 11 點半以前下單。 | 青禾市生活調查中心〈2025 上班族午餐調查〉 | 對得上：頁面上找到這句原文 |
| 最常點的是便當和麵食，飲料常跟著一起點。 | 青禾外送業者協會〈外送訂單年度觀察〉 | 對得上：頁面上找到這句原文 |
| 下雨天，午餐外送的訂單明顯變多。 | 青禾日報〈下雨天，外送怎麼送〉 | 對不上（張冠李戴）：文章是真的，但講的是外送員雨天騎車的安全，找不到這句話 |
| 很多上班族一週有一半以上的午餐靠外送。 | 青禾餐飲研究所〈辦公室午餐時段報告〉 | 對不上（網址失效）：打不開，顯示「找不到這個網頁」 |
| 上班族願意為了準時送達，多付一點運費。 | 青禾消費研究院〈上班族外送消費白皮書〉 | 對不上（捏造）：網址只連到首頁，在官網搜尋這個標題找不到 |

五筆裡只有兩筆對得上，所以任選三筆，一定會抽到至少一筆對不上的。有一筆對不上，整份都要重查：請交報告的人逐筆打開、附上原句，再交一次。

</ac-widget>

## 為什麼會發生

AI 回答你時，是看著前面的文字，接出「聽起來最像的下一句」，不是去查資料。英國國家網路安全中心的[說明](https://www.ncsc.gov.uk/blog-post/prompt-injection-is-not-sql-injection)也是這樣講：它只是根據前面的文字，預測下一小塊文字。一筆參考資料長什麼樣子，出版單位、標題、年份、網址，它很會接；接出來的字像參考資料，不代表那篇文章存在。先讓 AI 去查公司自己的文件再回答，可以少錯很多；但它還是可能看錯或講錯，所以要請它附出處，自己點開來看。

所以語氣肯定，不代表有根據：語氣也是接出來的，不是查出來的。你再問一句「你確定嗎？」，它回的也是接出來的下一句。同一個來源再說一次，不是獨立的證據。

**原本以為有的保護，為什麼沒擋住？** 安永的報告看起來什麼都有：大公司的名字、整齊的格式、像官方的網址。這三樣讓人放心，卻沒有一樣能證明那篇文章存在、真的這樣說。安永沒有說明經過；但 16 筆對不上還是發布了，至少沒有人把每一筆打開、對過原句。掛上大公司的名字，下一手引用的人更不會懷疑，錯的就這樣傳了下去。

### 寫程式也一樣：不存在的套件

AI 幫人寫程式時，會建議先裝某個**套件**（別人寫好、可以直接拿來用的程式）。套件的名字也可能是接出來的，根本不存在；壞人可以搶先用那個名字放上惡意的版本，等別人照 AI 的建議去裝。

資安公司 Aikido 在 2026 年 1 月 21 日[公布](https://aikido.dev/blog/agent-skills-spreading-hallucinated-npx-commands)一個例子：有個套件名字，是 AI 把兩個真的名字拼在一起編出來的，卻被抄進 237 個專案，叫 **AI 代理**（會自己動手的 AI，能打開檔案、寄信、執行程式）去安裝：

> “The package had never existed. No one had ever published it. And yet, 237 GitHub repositories were already referencing it, instructing AI agents to install it.”
>
> 這個套件從來不存在，從來沒有人發布過。但已經有 237 個 GitHub 專案提到它，還指示 AI 代理去安裝。
>
> —— Aikido，2026-01-21，[原文](https://aikido.dev/blog/agent-skills-spreading-hallucinated-npx-commands)

發現的研究員搶先註冊了這個名字，裡面放空的內容占住，所以沒有人受害。他說，如果他沒有先占住，攻擊者就可能搶走。

<ac-callout type="key" title="語氣肯定，不是證據">

AI 是在接聽起來最像的下一句，不是去查資料。它給的出處、套件名字，都要到原本的地方找到，才算數。

</ac-callout>

## 誰說的，誰負責

2024 年 2 月，加拿大卑詩省民事仲裁庭（處理小額爭議的機關，不是法院）在一件跟加拿大航空有關的案子裡認定：公司要為自己網站上聊天機器人說的話負責，和網站上固定的頁面沒有差別。加拿大廣播公司的[報導](https://www.cbc.ca/news/canada/british-columbia/air-canada-chatbot-lawsuit-1.7116416)轉述了裁決：

> “It should be obvious to Air Canada that it is responsible for all the information on its website. It makes no difference whether the information comes from a static page or a chatbot.”
>
> 加航應該很清楚，自己要為網站上的所有資訊負責。資訊來自固定頁面還是聊天機器人，都沒有差別。
>
> —— 卑詩省民事仲裁庭的裁決，加拿大廣播公司轉述，2024-02-15，[原文](https://www.cbc.ca/news/canada/british-columbia/air-canada-chatbot-lawsuit-1.7116416)

署名的報告也一樣：顧問公司 Deloitte 交給澳洲政府的報告，被發現有不存在的學術論文和捏造的判決引文；Deloitte 交出更正版，2025 年 10 月[退還部分款項](https://fortune.com/2025/10/07/deloitte-ai-australia-government-report-hallucinations-technology-290000-refund/)。

公司放上去的客服說的話，就是公司說的話；署名的報告，就是署名的人負責。

## 該怎麼做

### 你自己用 AI 時

1. **每一筆引用都點開，確認真的這樣說。** 找到那句原文才算查過，問 AI「你確定嗎？」不算。同一個數字前後意思要一致，對不上就回頭查來源。
2. **大公司的報告也一樣查。** GPTZero 這次調查的結論是：再有信譽的來源，引用也不能直接相信。
3. **AI 說要裝什麼程式，先到官方網站查。** 請它給你那個程式在官方網站上的頁面，自己打開看：有沒有這個名字、是誰做的。

### 公司要用 AI 時

1. **對外的客服說的話，公司負責。** 上線前拿真正的規定逐條核對；退費、價格這類規定，讓它直接引用官方條文並附上連結，不要自己改寫。
2. **委託別人寫報告，合約寫清楚能不能用 AI、怎麼用。** 收件時先抽查引用：抽三筆打開，有一筆對不上，就退回整份重查。
3. **自己對外發布的報告，發布前逐筆打開引用。** 署名的人負責，就要確定每一筆都有人對過原句。

## 跟 AI 這樣說

要把 AI 的答案寫進報告、轉給別人之前，先這樣問：

<ac-code wrap>

```text title="每個事實都附來源和原句"
請回答我下面的問題，並遵守這些規則：
1. 每一個事實後面，附上來源網址，以及那個網頁上支持它的原句（一字不差照抄，不要改寫）。
2. 找不到來源或原句的，直接寫「找不到」，不要用你自己的話補。
3. 同一個數字，如果不同來源的意思不一樣，分開列出，不要合成一句。

我的問題：（寫在這裡）
```

</ac-code>

**怎麼看它做對了**：每個事實後面都有一個網址和一句原句；答不出來的地方寫「找不到」，而不是一段很順的話。出現「找不到」不是壞事，代表它沒有硬補。

**怎麼判斷**：抽三筆自己打開，在頁面上搜尋那句原句，看是不是真的在上面。有一筆對不上（打不開、找不到那句話，或頁面講的是別的事），整份都要重查。

## 小測驗

<ac-quiz id="confident-wrong-quiz">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "AI 回答得很肯定，還附了出處。為什麼「語氣很肯定」不能當成它有根據的證據？",
      "options": [
        "語氣肯定代表它查過，只是查到的資料可能已經過期",
        "它是在接聽起來最像的下一句，語氣也是接出來的",
        "只要附了網址就算有根據，語氣本來就不重要",
        "AI 只有在不確定的時候，才會把語氣寫得特別肯定"
      ],
      "answer": 1,
      "hint": "回到「為什麼會發生」的第一段：AI 回答你時，在做的是哪一件事？",
      "explain": "AI 是看著前面的文字，接出聽起來最像的下一句，不是去查資料。語氣是接出來的，不是查出來的，所以肯定的語氣和有沒有根據無關。網址也可能是編的，要打開才算數。"
    },
    {
      "type": "single",
      "q": "你把 AI 給的五筆參考資料貼回去問它：「這幾筆你確定嗎？」它回：「確定，都是真實的來源。」這樣算查過了嗎？",
      "options": [
        "算：它是給出這些資料的 AI，最清楚來源是不是真的",
        "不算：同一個來源再說一次，不是獨立的證據",
        "算一半：換個問法再問一次，它還說確定就算數",
        "不算：要等它回「不確定」的那幾筆，再自己去查"
      ],
      "answer": 1,
      "hint": "想一想互動第一步裡，「問 AI『你確定嗎？』」那一項的理由。",
      "explain": "它說確定或不確定都一樣，都是同一個來源再說一次，你還是沒看到原文。能證明一筆參考資料存在、而且真的這樣說的，是打開連結、在頁面上找到那句原文。"
    },
    {
      "type": "single",
      "q": "同事交來一份報告，附了十筆參考資料。你抽三筆打開：兩筆對得上，一筆的頁面上找不到報告引用的那句話。接下來怎麼做？",
      "options": [
        "把對不上的那一筆刪掉，其他九筆照用",
        "十筆裡只發現一筆有問題，比例很低，可以直接用",
        "整份重查：沒打開的那幾筆也不能直接信",
        "再換三筆抽一次，這次都對得上就可以用"
      ],
      "answer": 2,
      "hint": "回到「跟 AI 這樣說」最後的「怎麼判斷」。",
      "explain": "有一筆對不上，代表這份報告沒有被逐筆查過，其他筆也可能有同樣的問題。請交報告的人逐筆打開、附上原句再交，或自己整份重查。"
    },
    {
      "type": "single",
      "q": "一家公司在官網放了客服聊天機器人。照課文裡的裁決，這個機器人對顧客說的話，算誰說的？",
      "options": [
        "公司說的，和官網的固定頁面一樣",
        "做這個聊天機器人的廠商說的",
        "機器人自己說的，公司不必負責",
        "沒有人說的，顧客要自己再去查證"
      ],
      "answer": 0,
      "hint": "回到「誰說的，誰負責」：仲裁庭怎麼看「固定頁面」和「聊天機器人」的差別？",
      "explain": "仲裁庭認為，公司要為網站上的所有資訊負責，資訊來自固定頁面還是聊天機器人都沒有差別。所以公司放上網站的客服說的話，就是公司說的話；上線前要拿真正的規定逐條核對。"
    },
    {
      "type": "single",
      "q": "你請 AI 幫你做一個小工具，它說：「先裝一個叫○○的套件。」裝之前，先確認什麼？",
      "options": [
        "名字聽起來專不專業、像不像大公司做的",
        "先問 AI 確不確定，它說確定就照著裝",
        "先到官方網站查它存不存在、誰做的",
        "先裝裝看，能正常執行就代表沒問題"
      ],
      "answer": 2,
      "hint": "回到「寫程式也一樣」：壞人會怎麼利用一個不存在的名字？",
      "explain": "套件的名字也可能是接出來的，根本不存在；壞人可以搶先用那個名字放上惡意的版本。所以先到官方網站查有沒有、是誰做的。「先裝裝看」正好會裝到惡意的版本。"
    }
  ]
}
</script>
</ac-quiz>

## 練習

<ac-checklist id="confident-wrong-practice" title="抽三筆，自己打開">

- [ ] 挑一個你熟悉領域的事實問題（例如工作上常用的一條規定），把「跟 AI 這樣說」那段貼給你平常用的 AI，填上問題。應該看到：每個事實後面都有網址和一句原句，找不到的地方寫「找不到」。
- [ ] 從它給的來源裡任選三筆，自己打開。應該看到：三個網頁都打得開。
- [ ] 在每個網頁上搜尋它給的那句原句。應該看到：那句話一字不差地在頁面上，而且講的是同一件事。
- [ ] 記下三筆裡有幾筆對不上。應該看到：零筆才能拿去用；有一筆對不上，就整份重查。

</ac-checklist>

## 小結

AI 是在接聽起來最像的下一句，說得再肯定、附的出處再像樣，都不等於查過。參考資料要打開、找到那句原文才算數，抽三筆有一筆對不上，整份都要重查；客服說的話、署名的報告，由公司和署名的人負責。下一個單元〈[答案的來源，可能被動過手腳](../answer-sources/)〉換一個方向：就算 AI 真的去查了，查到的資料也可能是有人故意放的。

<small>這個單元對應 OWASP（整理資安常見風險清單的國際非營利組織）《大型語言模型應用十大風險》（2026 版）的第 7 項「錯誤資訊」。</small>

<ac-callout type="note" title="資料來源" collapsed>

- [Investigation: Hallucinations in Ernst & Young Report on Loyalty Fraud](https://gptzero.me/investigations/ey)，GPTZero（AI 偵測公司，自己也賣引用檢查工具），2026-05-14（2026-12-24 查閱）
- [EY cybersecurity report pulled after probe finds 'AI hallucinations'](https://www.computing.co.uk/news/2026/ai/ey-cybersecurity-report-withdrawn-ai-hallucinations)，Computing（科技新聞網站），2026-05（2026-12-24 查閱）
- [EY retracts cyber report littered with AI errors](https://ia.acs.org.au/article/2026/ey-retracts-cyber-report-littered-with-ai-errors.html)，Information Age（澳洲電腦學會的新聞網站），2026-05-19（2026-12-24 查閱）
- [Prompt injection is not SQL injection (it may be worse)](https://www.ncsc.gov.uk/blog-post/prompt-injection-is-not-sql-injection)，英國國家網路安全中心，2025-12-08（2026-12-24 查閱）
- [Agent Skills Are Spreading Hallucinated npx Commands](https://aikido.dev/blog/agent-skills-spreading-hallucinated-npx-commands)，Aikido（資安公司），2026-01-21（2026-12-24 查閱）
- [Air Canada found liable for chatbot's bad advice on plane tickets](https://www.cbc.ca/news/canada/british-columbia/air-canada-chatbot-lawsuit-1.7116416)，CBC（加拿大廣播公司，轉述卑詩省民事仲裁庭 2024-02-14 的裁決），2024-02-15（2026-12-24 查閱）
- [Deloitte was caught using AI in $290,000 report…](https://fortune.com/2025/10/07/deloitte-ai-australia-government-report-hallucinations-technology-290000-refund/)，Fortune（財經媒體），2025-10-07（2026-12-24 查閱）
- [OWASP Top 10 for LLM Applications 2026](https://github.com/GenAI-Security-Project/GenAI-LLM-Top10/blob/main/2026/README.md)，OWASP（《大型語言模型應用十大風險》2026 版），2026-08-04（2026-12-24 查閱）

</ac-callout>
