---
title: 看哪些數字，花多少會停
summary: 平常知道正常長什麼樣，才看得出不對勁；支出上限要設成真的會停，不只是寄信通知。
duration: 9
objectives:
  - 分辨「預算通知」和真的會停的「支出上限」
  - 判斷一週的用量哪一天不對、最可能的原因、第一個動作
  - 交代 AI 寫一頁「異常時先做什麼」的步驟卡，並用「上線前十問」確認公司或廠商準備好了沒
---

一家二十人的旅行社（我們編的）讓 AI 代理（會自己動手的 AI）替客人處理改期和退款，每個月收到一張 AI 服務的帳單，金額都差不多。某個週一早上，負責的同事打開帳單頁，發現上週末兩天，每天的費用都是平常的十倍以上。是客人變多了，還是出事了？錢現在還在扣嗎？

## 發生了什麼：設了 10 澳幣預算，醒來已被扣 1 萬澳幣

2026 年 4 月，一位澳洲的 AI 顧問收到一張意想不到的帳單（科技新聞網站 [Tom's Hardware](https://www.tomshardware.com/tech-industry/artificial-intelligence/google-cloud-customer-wakes-up-to-usd18-000-bill-despite-usd7-budget-thanks-to-forgotten-public-api-key-attacker-put-in-60-000-requests-and-blasted-through-usd1-400-spending-cap) 2026-04-22 報導）。他幾個月前用 Google 的工具做了一個小服務，發布到網路上之後就忘了；網址是公開的，但他沒分享給任何人。有人找到這個網址，送出超過 6 萬次請求。**金鑰沒有被偷**：是那個服務自己拿著他的金鑰（一串等同密碼的字串，程式拿著它就能用你的帳號做事），一次一次去叫付費的 AI。

他設過 10 澳幣的預算，但那只會寄信通知；請求衝高時，Google 還自動把他帳號能用的額度調高。同一篇報導引述他公開的說法：“By the time I got a budget alert the next morning, A$10,000 had already been charged to my credit card”（隔天早上我收到預算通知時，信用卡已經被扣了 1 萬澳幣。）跟客服談的時候，又被扣了 1.5 萬澳幣。報導說，這筆費用看來已經免除，已扣的款項由銀行退回。

這件事不是 AI 做錯。漏掉的是兩件事：一個忘了關的舊服務，以及把「預算通知」當成「會停的上限」。

## 為什麼沒擋住：預算通知不會停

AI 服務的帳單照**用量**算：AI 被叫來做事的次數，和每次耗掉的額度。帳單頁上常見兩種設定，名字很像，做的事不一樣：**預算通知**是花到某個數字就寄信提醒，不會停；**支出上限**是花到某個數字就停下來。

官方文件寫得很清楚。Google 的[預算說明](https://docs.cloud.google.com/billing/docs/how-to/budgets)：“Setting an alerts-only budget doesn't automatically cap Google Cloud or Google Maps Platform usage or spending.”（只設通知的預算，不會自動限制 Google Cloud 或 Google Maps Platform 的用量和花費。）OpenAI 的[說明](https://developers.openai.com/api/docs/guides/spend-limits)也是：“Spend alerts do not enforce a cap.”（支出通知不會強制設限。）

會停的上限也不是萬無一失。Google 的[支出上限](https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps)超過後，會把那項服務暫停到這一期結束，但不是瞬間生效，超出的部分照樣收費，也只支援部分服務；OpenAI 的強制上限要自己打開，也可能略超一點。所以上限要設在「超過一點也承受得起」的數字。

OWASP（整理資安常見風險清單的國際非營利組織）在 2026 年版的[清單](https://raw.githubusercontent.com/GenAI-Security-Project/GenAI-LLM-Top10/main/2026/final/LLM06_UnboundedConsumption.md)裡也這樣要求：“These must be enforcement mechanisms that halt inference when exceeded, rather than alerting thresholds that fast-accumulating workloads can outpace.”（上限必須是一超過就讓 AI 停下來的機制，不能只是通知的門檻，因為用量累積得很快，會跑在通知前面。）

費用衝高的原因很多：一直重試、有人亂用、程式寫錯、金鑰外流。不管是哪一種，都要有會停的上限擋著，而且**每天、每人、每個 AI 各設一個**：每天設，出事時最多損失一天；每人設，一個人亂用拖不垮全部；每個 AI 各有自己的上限，一個出事，其他照常。

## 平常要看哪些數字

上限是最後一道；在花到上限之前，最好有人先看出不對勁。前提是先記下**平常一週長什麼樣**，才看得出哪裡不一樣。要看三種對象：

| 看誰 | 不對勁的樣子 |
|---|---|
| 單一個 AI | 突然用很多工具、讀很多資料、用量暴增 |
| AI 和 AI 之間 | 一直互相叫來叫去、一直要更高的權限（被允許做的事） |
| 使用者 | 一直失敗、一直試探 |

### 對帳：AI 記的和帳單上的，要對得起來

AI 每做一件事都會留下一筆紀錄，裡面記著它用了多少；帳單上也有一個用量。把兩邊對一對，就是**對帳**。平常兩邊應該差不多；如果帳單多出一大截，AI 自己的紀錄卻沒有變多，多出來的就不是你的 AI 做的，而是有人在別處用你的金鑰：可能是金鑰外流，也可能是像澳洲那件事一樣、忘了關的舊服務。

### 公司自己定的幾個數字

除了用量，公司也可以替 AI 定幾個要看的數字。這些是**公司自己定的**，不是哪個機關規定的；不用背，知道變高代表什麼、要做什麼就好。

| 數字 | 變高代表什麼 | 要做什麼 |
|---|---|---|
| **答錯率**：抽查的回答裡，答錯的比例 | 可能是規定改了、資料舊了 | 看答錯的是哪幾題，補資料或改規矩 |
| **被騙成功率**：拿測試用的騙人說法去試，AI 被說動、改做別的事的比例 | 出現了擋不住的新騙法 | 確認後面的固定規則和權限還擋得住 |
| **被人改掉的比率**：AI 提出、等人核准（按同意或拒絕）的動作裡，被否決或改掉的比例 | AI 常提出不對的動作 | 看被改的是哪些，改規矩或收回權限；太低時，抽幾筆已核准的回頭看 |

被騙成功率有官方的用法：美國 NIST（美國國家標準暨技術研究院，美國政府負責技術標準的機關）2025 年 1 月的[測試](https://www.nist.gov/news-events/news/2025/01/technical-blog-strengthening-ai-agent-hijacking-evaluations)裡，換成新的攻擊方法後，被騙成功率從 11% 變成 81%。這是較舊的數字，只當背景：騙法一換，數字可能整個變掉，所以後面的固定規則要在。

被人改掉的比率太低也要小心。[Anthropic 自己公布](https://claude.com/blog/auto-mode-default-in-claude-code)，使用者對核准視窗（AI 動手前跳出來，請人按同意或拒絕）97% 都按了同意，反過來說，只有約 3% 被否決。這麼低，可能是 AI 很準，也可能是沒人在看（後半是我們的推論）；抽幾筆已核准的回頭看，才分得出來。

### 有警報，不等於有人處理

數字不對勁時，系統可以跳警報；但要有人接手。OpenAI 2026 年一次內部資安測試裡，[技術報告](https://cdn.openai.com/pdf/67869394-cb91-4c12-888c-5cbd85c7814c/OpenAI-Hugging-Face%20Incident-Technical-Report.pdf?inline=1)寫到 6 月 27 日監控就跳過警報，負責看警報的人判斷不用停止測試；7 月，測試中的 AI 代理連上了網路、闖進另一家公司的系統。OpenAI 在[公告](https://openai.com/index/hugging-face-model-evaluation-security-incident/)（2026-07-21）裡說：“All evidence suggests that the models were hyperfocused on finding a solution for ExploitGym, going to extreme lengths to achieve a rather narrow testing goal.”（所有證據都顯示，這些模型過度專注在替 ExploitGym 找到解法，為了一個很窄的測驗目標走到極端。）ExploitGym 是那套資安考題的名字。所以，警報要有指定的人、寫好先做什麼，該停就停。

## 換你判斷：哪一天不對？

下面是旅行社（我們編的）上週的用量，數字是示意的。每天兩條：AI 自己記的用量，和帳單上的用量。共三步，每一步先選，再看解說。

<ac-widget src="./widgets/odd-day.js" title="哪一天不對？" height="760">

（沒有 JavaScript 時的替代內容）旅行社（我們編的）上週每天的用量，單位是次，數字是示意的：

| 日子 | AI 自己記的 | 帳單上的 | 備註 |
|---|---|---|---|
| 週一 | 820 | 830 | |
| 週二 | 790 | 800 | |
| 週三 | 1,650 | 1,660 | 寄了促銷信，客人變多 |
| 週四 | 900 | 910 | |
| 週五 | 850 | 860 | |
| 週六 | 760 | 9,400 | 多半在凌晨兩點到五點 |
| 週日 | 700 | 9,800 | |

1. 哪一天開始不對？**週六**。週三兩邊一起變高、對得起來，是客人變多；週六起帳單暴增，AI 自己的紀錄卻沒有變多。
2. 最可能的原因？**有人在別處用你的金鑰**。客人變多、AI 一直重試、程式寫錯讓 AI 重複做事，AI 自己的紀錄都會一起變多。
3. 第一個動作？**先停**：停用那把金鑰（或啟動支出上限），再換新金鑰、查紀錄、通知負責的人。寄信問廠商、等月底帳單、先查是誰做的，錢都會在這段時間繼續扣。

</ac-widget>

## 怎麼跟 AI 說：請它寫一頁步驟卡

警報響了才想要做什麼，就來不及了。請 AI 先寫好一頁步驟卡，放在負責的人找得到的地方。把下面這段貼給你平常用的 AI，括號裡換成自己的情況（不要貼金鑰或帳號資料）：

<ac-code wrap>

```text title="異常時先做什麼（步驟卡）"
請幫我寫一頁「AI 用量或帳單異常時先做什麼」的步驟卡，給公司負責的同事用。
我們的情況：（例如：二十人的旅行社，客服 AI 用一把付費 AI 服務的金鑰；用量和帳單在那家服務的網頁上看）
照下面的順序寫四步，每一步都寫清楚：誰負責、在哪裡做、做完怎麼確認。
1. 先停：關掉那把金鑰或那個服務，或啟動支出上限。寫出要到哪個頁面、按哪裡。
2. 換金鑰：建立新的金鑰，換到我們自己的 AI 上，確認舊的那把已經不能用。
3. 查紀錄：列出要看哪幾個欄位（例如時間、用量、用的是哪把金鑰、請求從哪裡來），並和 AI 自己記的用量對一對。
4. 通知誰：要告訴哪些人、用什麼方式、多久之內。
不確定的地方（例如那家服務在哪裡按）標「待確認」，不要自己猜。整頁用條列，一頁以內。
```

</ac-code>

拿到步驟卡，看三件事：

- **四步都有**：先停、換金鑰、查紀錄、通知誰。
- **每一步都有負責人**：寫的是職稱或名字，不是「相關人員」。
- **「先停」排在第一**：查原因、問廠商都排在後面。

標「待確認」的地方，自己到服務的網頁上找到、補上。

## 該怎麼做

### 你自己用 AI 時

- **不用的 AI 服務、舊專案關掉。** 澳洲那件事，漏掉的就是一個做完就忘了的小服務。
- **自己的 AI 帳號設會停的上限，不只是通知。** 設好後看設定旁的說明，確認寫的是「到了會停」，不是只寄信。

### 公司要用 AI 時

- **先記下平常一週長什麼樣，每週把 AI 記的用量和帳單對一次。** 對不起來，就照步驟卡先停。
- **每天、每人、每個 AI 各設會停的上限。** 上限設在超過一點也承受得起的數字。
- **警報有指定的人接手，寫好先做什麼。** 就是上面那一頁步驟卡；看不懂、對不起來，就先停。

## 六層都補上了：上線前十問

這個單元補上的是「看數字」和「支出上限」。到這裡，整張防線圖全部補上了，點每一塊回顧它擋的是什麼。

<ac-widget src="./widgets/layers.js" title="防線總圖" height="440" data-unit="6">

（沒有 JavaScript 時的替代內容）從外面到公司的資料，依序經過：外面的人與內容（客人、來信、網頁）→ 進出的檢查與規矩（第 2 單元）→ AI，在隔開的房間裡做事（第 3 單元）→ 不會被說服的固定規則（第 1 單元）→ 看是誰開口（第 4 單元）→ 公司的資料與系統。旁邊一直都在的：人點頭、留下紀錄（第 5 單元）；看數字、支出上限（第 6 單元）。這個單元補上的是：**看數字、支出上限**；到這裡，六層都補上了。

</ac-widget>

六個單元，收成下面十個問題。拿去問自己公司負責 AI 的人，或要買的廠商；答不出來的那一題，就是還沒補上的那一層。

<ac-checklist id="watch-and-cap-ten" title="上線前十問">

- [ ] 該不該放行（身分、金額、權限），是由 AI 以外的固定規則決定，而不是 AI 自己判斷嗎？（第 1 單元）
- [ ] 把 AI 換成一個很好騙的新人，每個流程還安全嗎？（第 1 單元）
- [ ] 最重要的規矩寫在系統提示裡（每次都重讀），而且回不來的事另外有鎖嗎？（第 2 單元）
- [ ] 進出的檢查完全失效時，後面還有什麼擋著？（第 2 單元）
- [ ] AI 在隔開的房間裡做事嗎？房間裡有沒有任何一把真的金鑰？（第 3 單元）
- [ ] 門口的管理員只准把金鑰送去哪裡？對外能連到哪些地方？（第 3 單元）
- [ ] AI 替誰做事，就只看得到那個人本來能看的嗎？用權限最小的帳號試過嗎？（第 4 單元）
- [ ] 哪些動作要人核准，是設計的人先定好的嗎？核准畫面看得出會動到什麼、能不能還原嗎？（第 5 單元）
- [ ] 出事時，紀錄能在十分鐘內答出「誰、什麼時候、動了什麼」嗎？（第 5 單元）
- [ ] 每天、每人、每個 AI 都設了真的會停的支出上限嗎？警報響了，誰接手、先做什麼？（第 6 單元）

</ac-checklist>

## 小測驗

<ac-quiz id="watch-and-cap-quiz">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "旅行社（我們編的）在 AI 服務的帳單頁設了：「花到 3,000 元時，寄信給負責的同事。」某天半夜，有人在別處用旅行社的金鑰，用量暴增。這個設定會怎樣？",
      "options": [
        "花到 3,000 元，服務就會自動停下來",
        "AI 服務的廠商會自動擋下異常用量，不會多收",
        "會停，但要等到這個月月底結算時才停",
        "寄出一封信，但服務不會停"
      ],
      "answer": 3,
      "hint": "回到澳洲那位顧問的例子：他設了 10 澳幣的預算，為什麼還是被扣了 1 萬澳幣？",
      "explain": "「花到某個數字就寄信提醒」是預算通知，只會寄信、不會停：澳洲那位顧問設了 10 澳幣，隔天早上收到通知時，已經被扣了 1 萬澳幣。要花到數字就停，得另外設支出上限；它也不是瞬間生效、可能略超，所以要設在超過一點也承受得起的數字。"
    },
    {
      "type": "single",
      "q": "旅行社（我們編的）每週對帳一次。這週 AI 自己記的用量是 5,800 次，和平常差不多；帳單上的用量卻是 21,000 次。這最可能代表什麼？",
      "options": [
        "週末客人變多，AI 一整天都在忙",
        "有人在別處用旅行社的金鑰",
        "AI 一直重試同一件事，越用越多",
        "帳單一定算錯了，等廠商更正就好"
      ],
      "answer": 1,
      "hint": "想一想：哪些原因會讓 AI 自己的紀錄也一起變多？",
      "explain": "客人變多、AI 一直重試，都是自己的 AI 在做事，它自己的紀錄會一起變多。只有帳單多，表示多出來的用量不是自己的 AI 做的：金鑰可能外流，也可能有忘了關的舊服務在用同一把。先停，再換金鑰、查紀錄。"
    },
    {
      "type": "single",
      "q": "旅行社（我們編的）的 AI 提出退款，由門市主管核准。三個月來，被主管否決或改掉的只有 1%。這個數字該怎麼看？",
      "options": [
        "AI 已經夠準，可以把主管核准拿掉了",
        "數字越低越好，代表一切正常",
        "不一定是好事，要抽幾筆回頭看",
        "代表 AI 被騙了，要立刻停用"
      ],
      "answer": 2,
      "hint": "回到「被人改掉的比率」：為什麼太低也要小心？",
      "explain": "被人改掉的比率太低也要小心。Anthropic 公布使用者對核准視窗 97% 都按了同意，只有約 3% 被否決；這麼低，可能是 AI 很準，也可能是沒人在看。抽幾筆已核准的回頭看，才知道是哪一種。"
    },
    {
      "type": "single",
      "q": "旅行社（我們編的）的用量監控半夜跳出警報，負責看警報的同事看了一眼，覺得沒事就關掉了。公司該怎麼安排，才不會漏掉真的出事？",
      "options": [
        "指定專人接手，照步驟卡該停就停",
        "把半夜的警報關掉，免得吵到人",
        "多裝幾套監控，警報越多越安全",
        "交給 AI 自己判斷要不要停下來"
      ],
      "answer": 0,
      "hint": "回到「有警報，不等於有人處理」那一段：OpenAI 那次，警報響了之後發生了什麼？",
      "explain": "OpenAI 那次，6 月 27 日監控就跳過警報，負責看警報的人判斷不用停；7 月，測試中的 AI 代理闖進了另一家公司的系統。有警報不等於有人處理：要有指定的人、寫好先做什麼（步驟卡），該停就停。"
    }
  ]
}
</script>
</ac-quiz>

## 動手練習

只用自己的帳號，不要把金鑰、帳號資料貼給 AI。

<ac-checklist id="watch-and-cap-practice" title="看看你的 AI 帳號會不會停">

- [ ] 打開你自己 AI 帳號的帳單或用量頁；沒有付費帳號，就看免費額度或用量的頁面。應該看到：這個月用了多少，或還剩多少額度。
- [ ] 找出哪個設定只是通知、哪個會停：看設定旁的說明，有沒有寫到了就停止。應該看到：你說得出自己設的是預算通知、支出上限，還是都沒設。
- [ ] 把「異常時先做什麼（步驟卡）」那段貼給你平常用的 AI，括號裡換成自己的情況（用哪個 AI 服務、誰負責）。應該看到：一頁四步的步驟卡。
- [ ] 檢查它寫的步驟卡：四步都有、每一步有負責人、「先停」排在第一。應該看到：三項都符合；缺哪一項，就請它補上。

</ac-checklist>

## 小結

預算通知只會寄信，支出上限才會停；而且要每天、每人、每個 AI 各設一個。平常記下一週長什麼樣、把 AI 記的用量和帳單對一對，對不起來就照步驟卡先停，警報也要有指定的人接手。這門課到這裡結束：六層都補上了，AI 就算被騙，也只會是小事；想看最近真的發生的事，可以接著讀同系列〈AI 資安 4｜最近真的發生的事（2026 年 10–12 月）〉。

<ac-callout type="note" title="資料來源" collapsed>

以下連結都在 2026-12-24 查閱。

- Tom's Hardware，澳洲 AI 顧問一夜收到高額帳單的報導（引述當事人公開的說法），2026-04-22。[連結](https://www.tomshardware.com/tech-industry/artificial-intelligence/google-cloud-customer-wakes-up-to-usd18-000-bill-despite-usd7-budget-thanks-to-forgotten-public-api-key-attacker-put-in-60-000-requests-and-blasted-through-usd1-400-spending-cap)
- Google Cloud，預算與預算通知的說明（官方文件，頁面沒有標日期）。[連結](https://docs.cloud.google.com/billing/docs/how-to/budgets)
- Google Cloud，支出上限的說明（官方文件，頁面沒有標日期）。[連結](https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps)
- OpenAI，Spend limits（支出通知與強制上限的官方文件，頁面沒有標日期）。[連結](https://developers.openai.com/api/docs/guides/spend-limits)
- OWASP，《大型語言模型應用十大風險》2026 年版第 6 項「無限制的資源消耗」。[連結](https://raw.githubusercontent.com/GenAI-Security-Project/GenAI-LLM-Top10/main/2026/final/LLM06_UnboundedConsumption.md)
- OpenAI，〈OpenAI and Hugging Face partner to address security incident during model evaluation〉（公告），2026-07-21。[連結](https://openai.com/index/hugging-face-model-evaluation-security-incident/)
- OpenAI，〈OpenAI – Hugging Face Incident Technical Report〉（技術報告 PDF，6 月 27 日的警報出自這份），2026-08-26。[連結](https://cdn.openai.com/pdf/67869394-cb91-4c12-888c-5cbd85c7814c/OpenAI-Hugging-Face%20Incident-Technical-Report.pdf?inline=1)
- NIST（美國國家標準暨技術研究院）轄下的 CAISI，AI 代理被劫持的測試（技術部落格），2025-01。[連結](https://www.nist.gov/news-events/news/2025/01/technical-blog-strengthening-ai-agent-hijacking-evaluations)
- Claude 官方部落格，自動模式成為 Claude Code 預設的公告（97% 由 Anthropic 自己公布），2026-08-07 發布、2026-10-22 更新。[連結](https://claude.com/blog/auto-mode-default-in-claude-code)
- OWASP，《大型語言模型應用十大風險》2026 年版，2026-08-04（順序和 2025 年版不同）。[連結](https://github.com/GenAI-Security-Project/GenAI-LLM-Top10/blob/main/2026/README.md)

<small>這個單元對應 OWASP（整理資安常見風險清單的國際非營利組織）《大型語言模型應用十大風險》2026 年版的第 6 項「無限制的資源消耗」。</small>

</ac-callout>
