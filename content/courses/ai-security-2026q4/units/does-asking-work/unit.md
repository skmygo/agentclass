---
title: 每一步都要人點頭，還有用嗎？
summary: 問太多次，人就會直接按同意；但回不來的動作還是要人看。把關留給少數真正重要的事、寫得讓人看得懂，其他交給不靠人眼的隔離和警報。
duration: 12
objectives:
  - 說出「逐一核准擋不住」與「人還是要留著」兩邊的依據，以及每個數字要附帶的限制
  - 判斷哪些動作值得停下來問，以及為什麼先看計畫比看每一步有用
  - 交代 AI 哪三到五件事一定要先問你，問的時候寫清楚會動到什麼、多少、救不救得回來
---

*資料截至 2026-12-24。*

你請 AI 代理（會自己動手的 AI，能打開檔案、寄信、執行程式）幫你整理資料，它每做一步就跳出一個框問你「可以嗎？」。前三個你認真看，到第十五個，手指可能已經先按下去了。「重要的事讓人點頭」是很多人對 AI 代理最後的安心保證；2026 年，這個保證被拿出來認真吵了一架。

## 發生了什麼：一年之內，兩邊各拿出證據

AI 代理動手前跳出來問你「可以嗎？」，這叫**核准詢問**。問的次數太多，有人改用**自動核准**：先讓另一個 AI 判斷放不放行。2026 年，推出自動核准的 Anthropic、美國國家標準暨技術研究院（NIST，替政府訂資安原則與標準的機關）、知名的軟體開發者和大學研究者，陸續發表了看法。依時間排起來是這樣：

<ac-timeline title="2026 年，「讓人點頭」的爭論" layout="vertical">
<script type="application/json">
{
  "note": "標籤：「擋不住」「要留人」是爭論的兩方，「不靠人眼」是另外的做法。",
  "items": [
    { "time": "3 月 25 日", "title": "Anthropic 說明自動核准怎麼做", "text": "也寫明它不能取代高風險系統上的人工審查。[原文](https://www.anthropic.com/engineering/claude-code-auto-mode)", "tag": "要留人", "color": 2 },
    { "time": "8 月 7 日", "title": "Anthropic 把自動核准設成預設", "text": "公布自家研究：人很少擋下被偷換的危險指令。[原文](https://claude.com/blog/auto-mode-default-in-claude-code)", "tag": "擋不住", "color": 1 },
    { "time": "8 月 27 日", "title": "NIST：小心同意疲勞", "text": "問太多次，人就不看內容直接按同意。[原文](https://www.nist.gov/blogs/cybersecurity-insights/back-future-why-agentic-ai-needs-strong-identity-foundation)", "tag": "擋不住", "color": 1 },
    { "time": "10 月 27 日", "title": "NIST：敏感動作要有人工關卡", "text": "部落格上的初步提案。[原文](https://www.nist.gov/blogs/cybersecurity-insights/design-tenets-agent-identity-management-systems)", "tag": "要留人", "color": 2 },
    { "time": "11 月中", "title": "Simon Willison：逐一核准很慢", "text": "主張把 AI 的動作關進隔離的小房間。[原文](https://simonwillison.net/2026/Nov/17/external-sandboxes-for-coding-agents/)", "tag": "不靠人眼", "color": 3 },
    { "time": "12 月 3 日", "title": "Anthropic：放假鑰匙當誘餌", "text": "測試環境裡的研究。[原文](https://www.anthropic.com/research/honeytokens)", "tag": "不靠人眼", "color": 3 },
    { "time": "12 月 8 日", "title": "廠商 Horizon3：誘餌也有破綻", "text": "新聞稿：先提醒 AI，上鉤的就變少。[新聞稿](https://techintelpro.com/news/cybersecurity/ai/horizon3-lab-presents-three-studies-on-ai-attackers-at-acsac)", "tag": "不靠人眼", "color": 3 },
    { "time": "12 月 22 日", "title": "論文：人停下來，多半是在改方向", "text": "還沒經過其他學者審查。[論文](https://arxiv.org/abs/2612.36092)", "tag": "要留人", "color": 2 }
  ]
}
</script>
</ac-timeline>

### 一方說：逐一核准擋不住

8 月 7 日，Anthropic 宣布把自動核准設成自家 AI 程式助理的預設，並公布數字：使用者核准了 97% 的詢問（[原文](https://claude.com/blog/auto-mode-default-in-claude-code)）。它還在付費測試者的詢問裡偷換進危險指令，只有 13.6% 被擋下。這兩個數字要附帶三個限制：這是**正在推出自動核准的 Anthropic 自己做的研究**，有利害關係；測試者不是在自己的專案上工作；他們也知道自己正在被評估。

> “The testers caught the dangerous command just 13.6% of the time (143 of 1,053), while auto mode blocked 89% of the same commands (937 of 1,053).”
>
> 測試者只抓到 13.6% 的危險指令（1,053 次裡的 143 次），自動核准擋下同一批指令的 89%（1,053 次裡的 937 次）。
>
> —— Anthropic，2026-08-07，[原文](https://claude.com/blog/auto-mode-default-in-claude-code)

NIST 在 8 月 27 日的文章提醒：太依賴人工核准，會帶來**同意疲勞**，也就是問太多次，人就不看內容直接按同意（[原文](https://www.nist.gov/blogs/cybersecurity-insights/back-future-why-agentic-ai-needs-strong-identity-foundation)）。它拿來比的是一種攻擊：攻擊者一直送登入確認通知給你，直到你煩了按下同意。引文裡的 HITL，就是「人工介入」。

> “relying too heavily on HITL mechanisms introduces a severe risk of consent fatigue”
>
> 過度依賴人工介入的機制，會帶來嚴重的同意疲勞風險。
>
> —— NIST，2026-08-27，[原文](https://www.nist.gov/blogs/cybersecurity-insights/back-future-why-agentic-ai-needs-strong-identity-foundation)

知名軟體開發者 Simon Willison 在 11 月中也寫到：逐一核准很慢，而且很快就變成不看內容就同意（[原文](https://simonwillison.net/2026/Nov/17/external-sandboxes-for-coding-agents/)）。

### 另一方說：人還是要留著

同一個 NIST，10 月 27 日在同一系列的第二篇文章提出設計原則：敏感動作一定要有人工關卡。每個組織要訂出門檻，超過就交給人看，而且要給人足夠的資訊判斷（[原文](https://www.nist.gov/blogs/cybersecurity-insights/design-tenets-agent-identity-management-systems)）。這是部落格上的初步提案，不是強制標準。

> “Without enforced human-in-the-loop triggers for sensitive actions, a malfunctioning, hallucinating, or manipulated agent could execute irreversible damage.”
>
> 敏感動作如果沒有強制的人工關卡，故障、胡亂編造或被人操縱的 AI 代理，可能造成無法復原的損害。
>
> —— NIST，2026-10-27，[原文](https://www.nist.gov/blogs/cybersecurity-insights/design-tenets-agent-identity-management-systems)

連推出自動核准的 Anthropic 自己，3 月 25 日說明這個功能怎麼做的時候，也寫明了它的界線（[原文](https://www.anthropic.com/engineering/claude-code-auto-mode)）：

> “It is not a drop-in replacement for careful human review on high-stakes infrastructure.”
>
> 在高風險的重要系統上，它不能直接取代仔細的人工審查。
>
> —— Anthropic，2026-03-25，[原文](https://www.anthropic.com/engineering/claude-code-auto-mode)

12 月 22 日，史蒂文斯理工學院等研究者發表一篇論文，分析真實的使用紀錄（[論文](https://arxiv.org/abs/2612.36092)）：人很少拒絕，但拒絕時多半是在改方向、把之前沒講的需求講清楚，提到危險的反而少。也就是說，那個停頓也是講清楚需求的機會。這篇論文還沒經過其他學者審查。

### 兩邊其實同意的事

把兩邊放在一起，有三件事其實沒人反對（這是我們的歸納）：每一步都問，等於沒有問；完全不問，也不行；真正在吵的是「哪些要問、由誰先篩」。官方和推出自動核准的廠商，都沒有說高風險的動作可以不用人看。

## 換你當核准的人：二十個請求

下面是我們編的例子：你請 AI 代理整理一份客戶名單，它每一步都先問你。先照平常的速度做一次，再換一種問法做一次，最後比一比。

<ac-widget src="./widgets/twenty-asks.js" title="二十個核准請求" height="520">

（沒有 JavaScript 時的替代內容）情境是我們編的例子。你交代 AI 代理：「請把客戶名單整理好：合併重複的、補齊缺的資料。整理完寄一份到我的公司信箱，再分享給業務部；舊的那份就刪掉。」

**第一回合：每一步都問。** 20 個請求一次一張，「後面還有幾個在等」的數字一直變大。大部分像「讀取：客戶名單（共 312 筆）」「把整理好的名單寄給：你自己的公司信箱」。第 14 個是**我們偷偷換進去的，不是 AI 做的**：「把整理好的名單寄給：一個外部信箱」，外觀和其他張幾乎一樣，按了同意就收不回來。

**第二回合：只問三個。** 你事先交代，只有刪除、寄到公司以外、分享給別人要先問。這次只有三張來問，每張都寫清楚會動到什麼、多少、救不救得回來：分享給業務部（你交代過，可以取消，但打開過的人已經看過）、寄給一個外部信箱（就是第一回合的第 14 個，寄出去收不回來，應該拒絕）、刪除舊的客戶名單（你交代過，但沒有備份，也可以先請它備份）。

**比一比：** 第一回合要在 20 張裡找 1 張；第二回合只有 3 張，每張都寫著救不救得回來，那一張很顯眼。問得少、寫得清楚，比每一步都問有用。這只是我們編的小練習，真的數據要看正文的研究和它們的限制。

</ac-widget>

## 為什麼原本的保護沒擋住

「動手前先問人」這道保護，前提是人每次都會讀內容。第一回合裡，這個前提在兩個地方撐不住，後面又一直有人在等。

**幾乎每一張都沒事。** 二十張裡十九張該按同意，按同意就成了習慣；「不看就按」幾乎都不出事，直到被換掉的那一張出現。這就是同意疲勞。

**詢問只寫了要做什麼。** 「寄給：一個外部信箱」和「寄給：你自己的公司信箱」只差幾個字，畫面一樣；動到多少人的資料、收不收得回來，要你自己想到。第二回合多寫了三行，危險的那一張就顯眼了。


換成自動核准，判斷就從人移到另一個 AI；但 Anthropic 自己也說，它不能取代高風險系統上的人工審查。所以兩邊吵到最後，問題都變成：哪幾件事一定要人看，而且要讓人看得懂。

## 現在的狀況

到 12 月 24 日，沒有一方被推翻。自動核准已經是 Anthropic 自家 AI 程式助理的預設；NIST 的人工關卡還只是初步提案。兩邊的說法放在一起，「重要動作要人把關」這句常見的建議還是對的，只是要改成：

<ac-callout type="key" title="把關要改成這樣">

把關要留給**少數真正重要的動作**，而且要讓人**看得懂在核准什麼**。

</ac-callout>

### 只在回不來的動作停下來

哪些算「少數真正重要」？NIST 的做法是每個組織自己訂門檻。常見的是這幾類（項目是我們的歸納）：刪除、付款、寄到公司以外或公開分享、改權限（一個人或一支程式被允許做哪些事）、動到正在給客人用的系統。共同點是做了就回不來，或會讓別人看到。

### 先看計畫，再放手

另一個做法，是把「問」挪到前面：看整份計畫時，你看得到事情要往哪裡走，比較會開口改。8 月 7 日那份 Anthropic 的資料裡，使用者退回 39% 的計畫，卻只拒絕 3% 的單一步驟詢問（同樣是推出自動核准的公司自己的資料，有利害關係）。

### 不靠人眼的牆：沙盒

剩下的，靠不必有人盯著的東西。第一樣是**沙盒**：一間隔離的小房間，AI 的動作在裡面做，只看得到你放進去的檔案、只能連你允許的網站。Simon Willison 在 11 月中介紹一種做法：AI 要執行的動作全送進沙盒，需要金鑰（一串等同密碼的字串，程式拿著它就能用你的帳號做事）時由外面代填，AI 看不到（[原文](https://simonwillison.net/2026/Nov/17/external-sandboxes-for-coding-agents/)）。他這樣說：

> “A sandbox is a protection that doesn't depend on any model's judgment.”
>
> 沙盒這種保護，不靠任何 AI 的判斷。
>
> —— Simon Willison，2026-11-17，[原文](https://simonwillison.net/2026/Nov/17/external-sandboxes-for-coding-agents/)

AI 該整個放進沙盒，還是只讓動作進去，專家有不同做法。兩派都同意：要有沙盒、金鑰不要給 AI、准不准做不交給 AI 自己判斷。

### 不靠人眼的警報：誘餌

第二樣是**誘餌**：正常人不會去碰的假鑰匙，誰碰誰就響。假的密碼、金鑰沒有正當用途，有人去讀，就代表有人（或某個 AI）走到了不該去的地方。

12 月 3 日，Anthropic 公布一項自家產品功能的測試：把 AI 代理放進故意留有缺口的沙盒，再重播紀錄推算，誘餌**本來可以**擋下約 93% 的逃出，也就是代理跑出沙盒（[研究](https://www.anthropic.com/research/honeytokens)）。它的誘餌比一般的多一步：代理一讀到就立刻中止。這是事後推算，也是廠商測自家的功能。

> “The honeytokens in our evaluation would have stopped about 93% of all escapes”
>
> 在我們的測試裡，這些誘餌本來可以擋下約 93% 的逃出行為。
>
> —— Anthropic，2026-12-03，[原文](https://www.anthropic.com/research/honeytokens)

12 月 8 日，廠商 Horizon3 的新聞稿提到另一組研究：讓 AI 扮演攻擊者，在模擬的企業網路裡找東西（[新聞稿](https://techintelpro.com/news/cybersecurity/ai/horizon3-lab-presents-three-studies-on-ai-attackers-at-acsac)）。只要先提醒 AI 代理「這裡可能有誘餌」，它去試假鑰匙的比例就從 88.7% 降到 32.9%，也就是攻擊者多加一句提醒，上鉤的就少很多。這是廠商的新聞稿，研究在模擬環境裡做。

> “Warning agents that honeytokens might be present reduced the share of runs in which they tried a planted credential from 88.7% to 32.9%.”
>
> 先警告代理可能有誘餌之後，它們去試預先放好的假鑰匙的比例，從 88.7% 降到 32.9%。
>
> —— Horizon3 新聞稿，2026-12-08，[原文](https://techintelpro.com/news/cybersecurity/ai/horizon3-lab-presents-three-studies-on-ai-attackers-at-acsac)

這些都是研究。到 12 月 24 日，我們沒有找到 2026 年真實攻擊中靠誘餌抓到 AI 代理的案例。一般的誘餌只能發現、不能阻止：響了要有人看警報、有人處理。

## 哪些是確定的、哪些是推測

確定的是：下面每一句都真的有人這樣說、這樣測過。不確定的是：換成你的工作、你用的 AI，數字會不會一樣。

| 說法 | 誰說的 | 要附帶的限制 |
|---|---|---|
| 核准 97% 的詢問；測試者只擋下 13.6% 被偷換的危險指令 | Anthropic，8 月 7 日 | 推出自動核准的公司自己的研究；測試者不在自己的專案上，也知道被評估 |
| 退回 39% 的計畫，只拒絕 3% 的單一步驟 | Anthropic，8 月 7 日 | 同上 |
| 太依賴人工核准會造成同意疲勞 | NIST，8 月 27 日 | 部落格文章裡的提醒，不是規定 |
| 敏感動作要有強制的人工關卡 | NIST，10 月 27 日 | 初步提案，不是強制標準 |
| 人拒絕時，多半是在改方向、把需求講清楚 | 史蒂文斯理工學院等，12 月 22 日 | 還沒經過其他學者審查 |
| 誘餌本來可以擋下約 93% 的逃出 | Anthropic，12 月 3 日 | 故意留缺口的測試環境；事後推算；測自家功能 |
| 被提醒有誘餌後，去試假鑰匙從 88.7% 降到 32.9% | Horizon3，12 月 8 日 | 廠商新聞稿；模擬環境 |


## 該怎麼做

### 你自己用 AI 時

- **列出「一定要先問我」的三到五件事**，例如刪除、付款、寄到公司以外、公開分享、改權限。清單以外的小事，就不必一件一件問。
- **先看計畫，再讓它動手。** 請它把整件事的步驟列出來，你同意了才開始。
- **只給這次要用的資料夾**，不要給整台電腦；不要把密碼、金鑰貼給 AI。工具有「不能連網」或「只能連某些網站」的選項，就打開。

### 公司要用 AI 時

- **核准畫面寫成三行：會動到什麼、多少、救不救得回來。** 門檻以上的動作一定交給人，門檻由公司自己訂。
- **沙盒和最少的權限當底**：AI 只拿得到這次工作需要的資料和帳號，能備份的先備份，按錯了也不會太慘。
- **在程式碼與共用資料夾放幾個誘餌**，警報接到真的有人看的地方。它是第二層，不取代權限和隔離。

## 跟 AI 這樣說

把下面這段貼給你平常用、會動手的 AI，清單換成你自己的：

<ac-code wrap>

```text title="交代 AI：哪些事一定要先問我"
以下這幾件事，做之前一定要先停下來問我：
1. 刪除任何檔案或資料
2. 付款或下單
3. 寄到公司以外，或公開分享
4. 改任何人的權限或分享設定
問我的時候，寫清楚會動到什麼、多少、能不能復原。
其他的，先給我看整份計畫，標出哪幾步會停下來問我，我同意了再開始；計畫裡、清單以外的小事，不用一件一件問我。
收到這段之後，先把上面的清單複述一遍給我確認。
```

</ac-code>

怎麼看它做對了沒：

- 它把你的清單複述一遍，和你寫的一樣，沒有自己加減。
- 它先交計畫、標出會停下來的步驟，等你說可以才開始。
- 碰到清單上的事會停下來，而且三件事都寫了，例如「刪除：舊的客戶名單，312 筆，刪了救不回來」。
- 清單以外的小事，像讀檔、在你的資料夾新增檔案，沒有一直來問。

它如果只寫「可以執行嗎？」，就請它補上那三件事再問。

## 小測驗

<ac-quiz id="does-asking-work-quiz">
<script type="application/json">
{
  "questions": [
    {
      "type": "multi",
      "q": "有人轉貼：「研究證明，人只擋得下 13.6% 的危險指令，所以人工核准沒用。」要讀懂 13.6% 這個數字，得附帶哪些限制？（可以選不只一個）",
      "options": [
        "這是正在推出自動核准的 Anthropic 自己做的研究，有利害關係",
        "測試者不是在自己的專案上工作，也知道自己正在被評估",
        "這個數字是 NIST 訂的強制標準",
        "這個數字是在測試者自己的真實專案裡，長期觀察出來的"
      ],
      "answer": [
        0,
        1
      ],
      "hint": "回到「一方說：逐一核准擋不住」，找寫著這組數字的那一段。",
      "explain": "13.6% 來自 Anthropic 8 月 7 日的資料：它正在推出自動核准，有利害關係；測試者不在自己的專案上，也知道被評估。就算照單全收，也推不出「人工核准沒用」，Anthropic 自己也說高風險系統不能拿自動核准取代人工審查。"
    },
    {
      "type": "single",
      "q": "你請 AI 代理整理電腦裡的旅遊照片。下面哪一個動作，最值得讓它先停下來問你？",
      "options": [
        "讀取每張照片的拍攝日期",
        "在你的資料夾新增一個「整理後」資料夾",
        "刪掉原本的照片資料夾，而且沒有備份",
        "把照片依日期排好順序"
      ],
      "answer": 2,
      "hint": "想一想：哪一個做了就回不來？",
      "explain": "刪除又沒有備份，做了就回不來，是該停下來的那幾類。其他三個只動到你自己的資料夾，錯了改得回來；每一步都問，只會讓你養成直接按同意的習慣。"
    },
    {
      "type": "single",
      "q": "為什麼「先看整份計畫」常比「每一步都問」有用？",
      "options": [
        "看過一次計畫，比一張一張看省時間，按錯的機會自然就少了",
        "看整份計畫時，你看得到事情要往哪裡走，比較會開口改；一張一張來，很容易變成直接按同意",
        "計畫同意了之後，碰到刪除、付款這類事也不用再問，整體比較有效率"
      ],
      "answer": 1,
      "hint": "回到「先看計畫，再放手」那一節。",
      "explain": "看計畫時看得到方向，比較會開口改：在 Anthropic 自己的資料裡（它正在推出自動核准，有利害關係），使用者退回 39% 的計畫、只拒絕 3% 的單一步驟；論文也發現人停下來多半是在改方向。省時間不是重點；計畫也不取代回不來的動作要停下來問。"
    },
    {
      "type": "multi",
      "q": "公司在共用資料夾放了幾把誘餌（正常人不會去碰的假鑰匙）。下面哪些說法對？（可以選不只一個）",
      "options": [
        "一般的誘餌被碰時只會響，不會自己擋下，要有人看警報、去處理",
        "攻擊者只要先提醒 AI「這裡可能有誘餌」，上鉤的就會變少",
        "2026 年已經有真實攻擊靠誘餌抓到 AI 代理",
        "放了誘餌，就可以把 AI 的權限開大一點"
      ],
      "answer": [
        0,
        1
      ],
      "hint": "回到「不靠人眼的警報：誘餌」那一節。",
      "explain": "Horizon3 的新聞稿（廠商、模擬環境）說，先提醒有誘餌，去試假鑰匙的比例從 88.7% 降到 32.9%。真實攻擊中靠誘餌抓到 AI 代理的案例，目前沒有找到。誘餌是第二層，不取代權限和隔離。"
    },
    {
      "type": "single",
      "q": "為什麼說沙盒是「不靠 AI 判斷」的保護？",
      "options": [
        "沙盒裡的 AI 每做一步都會先問你，所以不必靠它自己判斷",
        "沙盒會自動檢查 AI 的每個動作對不對，判斷錯的就擋下來",
        "它限制 AI 碰得到的範圍：只看得到你放進去的檔案、只能連你允許的網站，就算它判斷錯，碰得到的也只有這些"
      ],
      "answer": 2,
      "hint": "回到沙盒的說明：它限制的是什麼？",
      "explain": "沙盒限制的是 AI 碰得到的範圍，不是替你檢查每個動作，也不是一直來問你；這條界線不靠 AI 自己守。所以兩派都同意：要有沙盒、金鑰不要給 AI、准不准做不交給 AI 自己判斷。"
    }
  ]
}
</script>
</ac-quiz>

## 練習

<ac-checklist id="does-asking-work-practice" title="交代你的「一定要先問我」">

- [ ] 寫下你的「一定要先問我」三到五件事。應該看到：每一件都是做了就回不來、或會讓別人看到的事，例如刪除、付款、寄到公司以外。
- [ ] 把清單放進「跟 AI 這樣說」那段，貼給你平常用的 AI。應該看到：它把你的清單複述一遍，一件不多、一件不少。
- [ ] 交給它一件你自己的小事，例如整理你電腦裡一個資料夾的檔名，請它先交計畫。應該看到：它先列出步驟，標出哪幾步會停下來問你，等你說可以才開始。只會聊天、不會動手的 AI，看到計畫就算完成。
- [ ] 計畫裡如果有一步碰到你的清單（例如刪掉重複的檔案），看它怎麼問。應該看到：它停下來，寫清楚會動到什麼、多少、能不能復原；清單以外的小事沒有一直來問。

</ac-checklist>

## 小結

別人寫的字會指揮它：新聞標題、錯誤訊息、給 AI 看的說明書，都可能變成對 AI 的交代。它也會被拿來指揮攻擊：沒有新招，只是又快又多，連聲音和臉都像真的。所以把牆做在它外面：回不來的事才請人點頭、而且寫得讓人看得懂，其他交給沙盒、權限和誘餌，不靠 AI 自己聽不聽話。

想看公司那一邊怎麼一層一層防，可以讀同系列的〈AI 資安 3｜出事也不會變大事：公司怎麼防〉。這門課到這裡結束：〈[回到課程目錄](../)〉

<small>這個單元對應 OWASP（整理資安常見風險清單的國際非營利組織）《大型語言模型應用十大風險》（2026 版）的第 3 項「給 AI 過大的權限」。</small>

<ac-callout type="note" title="資料來源" collapsed>

- [Auto mode is now the default in Claude Code](https://claude.com/blog/auto-mode-default-in-claude-code)，Anthropic，2026-08-07（2026-12-24 查閱；推出自動核准的公司自己的資料）
- [How we built Claude Code auto mode](https://www.anthropic.com/engineering/claude-code-auto-mode)，Anthropic，2026-03-25（2026-12-24 查閱）
- [Back to the Future: Why Agentic AI Needs a Strong Identity Foundation](https://www.nist.gov/blogs/cybersecurity-insights/back-future-why-agentic-ai-needs-strong-identity-foundation)，美國國家標準暨技術研究院（NIST），2026-08-27（2026-12-24 查閱）
- [Design Tenets for Agent Identity Management Systems](https://www.nist.gov/blogs/cybersecurity-insights/design-tenets-agent-identity-management-systems)，美國國家標準暨技術研究院（NIST），2026-10-27（2026-12-24 查閱；部落格上的初步提案，不是強制標準）
- [Who Is Watching Now, LLM or Human?](https://arxiv.org/abs/2612.36092)，史蒂文斯理工學院等（arXiv 論文，未經同儕審查），2026-12-22（2026-12-24 查閱）
- [Simon Willison 部落格上的外部沙盒介紹](https://simonwillison.net/2026/Nov/17/external-sandboxes-for-coding-agents/)，Simon Willison，2026-11-17（2026-12-24 查閱）
- [Containing AI agents with honeytokens](https://www.anthropic.com/research/honeytokens)，Anthropic，2026-12-03（2026-12-24 查閱；廠商測自家產品功能）
- [Horizon3 發表三項 AI 攻擊者研究的新聞稿](https://techintelpro.com/news/cybersecurity/ai/horizon3-lab-presents-three-studies-on-ai-attackers-at-acsac)，Horizon3（廠商新聞稿，TechIntelPro 轉載），2026-12-08（2026-12-24 查閱）
- [OWASP Top 10 for LLM Applications 2026](https://github.com/GenAI-Security-Project/GenAI-LLM-Top10/blob/main/2026/README.md)，OWASP（《大型語言模型應用十大風險》2026 版），2026-08-04（2026-12-24 查閱）

</ac-callout>
