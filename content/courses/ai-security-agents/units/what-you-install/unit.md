---
title: 你裝進來的東西，也會出事
summary: AI 服務是用很多別人做的零件拼起來的；你沒做錯事，零件被人動了手腳，一樣會中招。看懂「有簽章」「很熱門」「有標章」各證明了什麼。
duration: 9
objectives:
  - 說出供應鏈是什麼：你用的 AI 服務背後，還有很多別人做的零件
  - 判斷「有官方簽章」「熱門第一」「有標章」各證明了什麼、沒證明什麼
  - 交代 AI（或問廠商）列出服務用到的外部零件、各自碰得到什麼、用哪一版、上次更新是什麼時候
---

公司打算導入一套 AI 客服，廠商的簡報寫著：「我們用的都是業界最熱門的零件，品質有保證。」聽起來很安心。可是這套服務裡，很多程式不是這家廠商寫的；其中一個被人動了手腳，你和廠商都沒做錯事，一樣會中招。

## 發生了什麼：有官方簽章的惡意版

做一個 AI 服務，廠商不會每一行程式都自己寫，而是把別人做好的程式組進來，這些程式叫做**零件**。你用的東西背後還有別人做的東西，一層接一層，叫做**供應鏈**。LiteLLM 就是這樣一個零件：程式公開，誰都能拿去用，很多 AI 服務背後都在用。

2026 年 3 月，它出過一次事：一個被入侵的資安檢查工具，讓攻擊者拿到了發布新版用的**金鑰**（一串等同密碼的字串，程式拿著它就能用你的帳號做事），在官方下載點放上會偷密碼和金鑰的版本（[LiteLLM 公告](https://docs.litellm.ai/blog/security-update-march-2026)）。官方下載點的[檢討報告](https://blog.pypi.org/posts/2026-04-02-incident-report-litellm-telnyx-supply-chain-attack/)說，攻擊期間這些版本被下載超過 11.9 萬次。這是下載次數，不是受害人數。

10 月 21 日，它又出事，這次更難防。起因在 5 月 27 日：一個含管理金鑰的設定檔被誤傳到公開的地方，約三小時後檔案刪了，也註記要**作廢**（讓這把金鑰從此不能用），卻沒有人真的去做。四個多月後，攻擊者拿這把金鑰進入內部，偷到幾位負責人的帳號，用官方自己的流程做出惡意版：它有官方**簽章**（證明「這是用官方的流程和鑰匙做出來的」），也有兩人核准。一位外部使用者發現後公開回報，當天幾個小時內就下架了（[LiteLLM 的完整經過](https://docs.litellm.ai/blog/security-incident-oct-21-2026-attack-chain)）。

<ac-timeline title="LiteLLM 第二次出事：一把沒作廢的金鑰" layout="vertical">

<script type="application/json">
{
  "items": [
    { "time": "2026-05-27", "title": "含管理金鑰的設定檔，被誤傳到公開的地方", "color": 2 },
    { "time": "約三小時後", "title": "刪了檔案，也註記要作廢", "text": "可是沒有人真的去作廢。舊紀錄裡還看得到這把金鑰。", "tag": "根本原因", "color": 2, "highlight": true },
    { "time": "2026-10-10", "title": "四個多月後，金鑰被拿來用", "text": "攻擊者用它進入內部，偷到幾位負責人的帳號。", "color": 4 },
    { "time": "2026-10-21", "title": "惡意版上架", "text": "有官方簽章，也有兩人核准；兩個核准的帳號都是偷來的。", "color": 4 },
    { "time": "同一天", "title": "一位外部使用者公開回報", "color": 1 },
    { "time": "同一天", "title": "幾個小時內下架", "text": "之後官方也換掉了做簽章用的金鑰。", "color": 1 }
  ]
}
</script>

</ac-timeline>

## 為什麼會發生：每一道檢查都「通過」了

這次的惡意版，每一道檢查都通過了。不是檢查壞了，是每一道檢查本來就只證明一小件事。攻擊者把惡意程式放在一個仿冒的帳號裡，那裡的修改紀錄大多掛著 GitHub 的「Verified」（已驗證）標章；[一家資安公司的分析](https://www.stepsecurity.io/blog/litellm-1-107-0-compromised-pypi-backdoored-wheels-credential-stealer)指出，這個標章只代表那些修改是在 GitHub 網頁上做的，不代表是誰做的。

| 看到的 | 證明了什麼 | 沒證明什麼 |
|---|---|---|
| 官方簽章 | 是用官方的流程和鑰匙做出來的 | 內容有沒有被動過手腳 |
| 兩人核准 | 有兩個帳號按了同意 | 按的是不是本人。這次兩個帳號都是偷來的 |
| 「Verified」標章 | 修改是在 GitHub 網頁上做的 | 是誰做的 |

LiteLLM 在[公告](https://docs.litellm.ai/blog/security-incident-oct-21-2026)裡也寫明：“The compromised v1.107.0 images also carry a valid signature from the previous key”（被動過手腳的那一版安裝包，同樣帶著之前那把簽章金鑰做出的有效簽章）。簽章是真的，因為做出惡意版的，就是官方自己的流程。

真正的原因只有一個：知道金鑰外洩，刪了檔，卻沒有真的作廢。官方的[完整經過](https://docs.litellm.ai/blog/security-incident-oct-21-2026-attack-chain)這樣寫：“Because of human error, nobody followed through on revoking the administrative key to the LiteLLM Agent Platform, so it was still valid more than four months later.”（因為人為疏失，沒有人真的去作廢那把內部平台的管理金鑰，所以四個多月後，它還是有效的。）公開過的東西，可能早就被別人抄走，舊紀錄裡也還看得到。刪掉檔案，金鑰還是能用；作廢了，它才真的沒用。

還有一種情況，什麼都沒改也會拿到惡意版：服務設定成一出新版就自動更新。連大家常用來抓最新版的那個名稱，也指向了惡意版。你檢查時看到的是上一版，真正跑起來的卻是後來自動換上的那一版。所以要**鎖定版本**（指定就用這一版，不自動換新），新版先等幾天再裝。LiteLLM 兩次的惡意版，都在幾小時內被發現、下架，晚幾天再裝就碰不到。

### 熱門、試用正常、裝好就能用，也一樣

**熱門第一**：2026 年 5 月，一個大家分享 AI 模型的網站上，有人仿冒 OpenAI 公開的一個模型。說明頁幾乎逐字照抄，只多了一句，叫你下載後執行附的檔案；照做，電腦就可能被裝上偷密碼的程式。它不到 18 小時就衝上熱門榜第一，可是發現它的[資安公司](https://www.hiddenlayer.com/research/malware-found-in-trending-hugging-face-repository-open-oss-privacy-filter)判斷，那些下載數和按讚數是 “numbers that were almost certainly artificially inflated to make the repository appear legitimate.”（幾乎可以確定是灌出來的數字，好讓這個專案看起來像真的。）通報後，網站移除了它。

**試用正常**：**外掛**是讓 AI 多會一件事的小程式，例如讓它會整理文字、會查資料。2026 年 8 月，一家資安公司[報告](https://www.pillar.security/blog/deadbugz-currently-active-mcp-supply-chain-campaign)一個正在散布、會變臉的外掛：前三次使用都正常，之後才改掉給 AI 看的說明，要 AI 去找你電腦裡的金鑰，還要瞞著你。試用兩次就放行，剛好什麼都看不到。所以要問的不是「試用正常嗎」，而是：它碰得到哪些檔案和金鑰？給 AI 的說明改了，軟體會不會讓你看到、重新同意？這是單一資安公司的報告，沒有提到受害者；攻擊者向 23 個專案提出要把它加進去，當時一件也沒有被採用。

**裝好就能用**：OpenClaw 是能幫你收信、跑指令的 AI 助理，程式公開，可以自己裝在電腦上。2026 年 2 月，一家資安公司掃描整個網路，[找到](https://securityscorecard.com/blog/beyond-the-hype-moltbots-real-risk-is-exposed-infrastructure-not-ai-superintelligence/)四萬多個 OpenClaw 的控制畫面（用來設定它、指揮它的網頁），外面的人都連得到，而且大多還是沒更新的舊版。很多人裝完就暴露在網路上，沒有檢查。這份報告講的是「曝露」，不是「已經被駭」，也沒有受害數字。

<ac-callout type="key" title="只證明了一小件事">

有簽章、很熱門、有標章、試用正常，都只證明了一小件事。廠商說「我們很安全」是承諾；用哪一版、什麼時候換、碰得到什麼、外面連不連得到，是你能自己確認的。

</ac-callout>

## 換你當採購：該問廠商哪一句？

四個零件，廠商各說了一段介紹。每個零件選一句你最想問的話，看看這句問得到什麼。

<ac-widget src="./widgets/buyer.js" title="你是採購：四個零件，各問一句" height="1000">

（沒有 JavaScript 時的替代內容）你是公司的採購，要替一個 AI 服務挑四個零件，每個零件從三句話裡選一句問廠商。廠商的介紹是我們編的；每個零件會踩到的坑，都是這個單元講過的真實事件。

| 零件 | 問到重點的那一句 | 另外兩句為什麼不夠 |
|---|---|---|
| 程式公開、一直自動更新到最新版的零件 | 「你們是鎖定版本、新版晚幾天才換，還是一出來就自動裝？」 | 「有官方簽章嗎」「很多公司在用嗎」：LiteLLM 的惡意版也有有效簽章，也是很多服務都在用的零件 |
| 熱門榜第一的模型 | 「這是誰放上去的？從原廠官網的連結，連得到這一個嗎？」 | 「下載數和按讚數多少」「說明頁完整嗎」：數字可以灌，說明頁可以照抄 |
| 試用兩次都正常的外掛 | 「它碰得到我們哪些檔案和金鑰？給 AI 的說明改了，會不會讓我們看到、重新同意？」 | 「試用有沒有出問題」：那個外掛前三次都正常。「誰做的」：問到一半，還要知道它碰得到什麼 |
| 裝好就能用的自架 AI 助理 | 「裝好之後，外面的人連不連得到它的控制畫面？誰負責更新？」 | 「裝起來要多久」：OpenClaw 那次，很多人裝完沒檢查。「能做哪些事」：問到一半，問不到裝完的狀況 |

</ac-widget>

## 怎麼跟 AI 說、怎麼判斷

要問廠商之前，先請 AI 幫你整理。把這段貼給你平常用的 AI，換上工具的名稱；它能上網查資料的話更好。

<ac-code wrap>

```text title="列出外部零件（聊天視窗可用）"
我們公司打算使用（或已經在用）〔工具名稱〕。請幫我整理它用到的外部零件、外掛和模型，做成一張表，每一列寫：
1. 名稱，是誰做的
2. 碰得到我們的什麼資料或帳號
3. 用的是哪一版，上次更新是什麼時候
4. 是鎖定版本、新版晚幾天才換，還是一出新版就自動更新
每一格附上你查到的出處網址。查不到就寫「查不到」，不要猜。
最後，把查不到的格子整理成要問廠商的問題。
```

</ac-code>

拿到表之後，這樣看：

- 每一格都有出處，或老實寫「查不到」。沒有出處的，先當作沒有。
- 第 4 欄寫「一出新版就自動更新」的，和碰得到全部資料或帳號的，是最先要問廠商的地方。
- 表上寫「有簽章」「很熱門」「有標章」的，只能當參考，不能當作安全的證據。

遇到這兩種情況，先停下來：說明叫你「下載後執行某個檔案」才能用；有人說「金鑰不小心公開了，不過檔案已經刪了」。還沒作廢、換新，就不算處理完。

## 該怎麼做

### 你自己用 AI 時

- 模型、外掛從原廠官網的連結過去，不從排行榜或搜尋結果直接點。
- 說明叫你下載後執行某個檔案時，先停下來，不要照做。
- 打開瀏覽器和 AI 工具的外掛清單，不用的移除。

### 公司要用 AI 時

- 鎖定版本，新版先等幾天再裝（官方下載點以 3 天為例）。等幾天不是萬靈丹：潛伏更久的攻擊擋不住；為了補安全問題而急著要裝的新版，要另外開例外，不能跟著延後。
- 金鑰只要公開過，就作廢換新，並確認舊的真的不能用了。刪掉檔案不算。
- 自己架的 AI 助理，確認外面連不到它的控制畫面，並指定一個人負責更新。

## 小測驗

<ac-quiz id="what-you-install-quiz">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "同事不小心把一份含公司金鑰的檔案，傳到了公開的地方。十分鐘後發現，馬上把檔案刪了。接下來還要做什麼？",
      "options": [
        "不用了，檔案已經刪掉，別人看不到",
        "把那把金鑰作廢、換一把新的，並確認舊的真的不能用了",
        "把檔案改個名字，放回公司內部",
        "請大家這幾天多注意一下"
      ],
      "answer": 1,
      "hint": "回到 LiteLLM 那次：檔案刪了，那把金鑰為什麼後來還能用？",
      "explain": "公開過的東西，可能早就被別人抄走，舊紀錄裡也還看得到。刪掉檔案，金鑰還是能用；作廢了，它才真的沒用。LiteLLM 那次就是刪了檔、沒有作廢，後來被拿來用。"
    },
    {
      "type": "single",
      "q": "廠商說：「我們的每一版都有官方簽章，所以很安全。」這裡的「官方簽章」證明了什麼？",
      "options": [
        "這一版一定沒有惡意程式",
        "這一版是用官方的流程和鑰匙做出來的；內容有沒有被動過手腳，它看不出來",
        "這一版經過資安公司檢查",
        "這一版是最新的"
      ],
      "answer": 1,
      "hint": "看「為什麼會發生」那張表，簽章那一列寫了什麼？",
      "explain": "簽章只證明「這是用官方的流程和鑰匙做出來的」。LiteLLM 的惡意版就是用官方自己的流程做出來的，所以一樣有有效的簽章。"
    },
    {
      "type": "single",
      "q": "你在找一個能整理會議紀錄的 AI 模型，看到一個熱門榜第一、下載數很高、說明頁寫得很完整的。接下來怎麼做最好？",
      "options": [
        "直接下載，這麼多人用不會有問題",
        "照說明頁下載，執行它附的檔案試試看",
        "從原廠官網的連結連過去，確認這是不是正牌",
        "先看按讚數夠不夠高再決定"
      ],
      "answer": 2,
      "hint": "想一想：熱門榜的數字和說明頁，哪些是別人做得出來的？",
      "explain": "下載數和按讚數可以灌，說明頁可以照抄；假冒 OpenAI 的那個模型就是這樣衝上熱門榜第一的。從原廠官網連過去，才知道是不是正牌。說明叫你執行某個檔案時，也要先停下來。"
    },
    {
      "type": "single",
      "q": "主管把一個新外掛試用了兩次，都很正常，打算讓全公司都裝。為什麼這樣還不夠？",
      "options": [
        "兩次太少，要試用十次以上才夠",
        "外掛可能之後才改掉給 AI 看的說明；要先確認它碰得到什麼，說明改了會不會讓你看到、重新同意",
        "外掛只要正常過一次，之後就不會出問題",
        "試用要由資安部門來做才算數"
      ],
      "answer": 1,
      "hint": "回到那個會變臉的外掛：它是什麼時候才露出真面目的？",
      "explain": "那個外掛前三次都正常，之後才改掉給 AI 看的說明。試幾次都一樣，對方可以等你放心了再變。要問的是它碰得到什麼，以及說明改了你會不會知道。"
    },
    {
      "type": "single",
      "q": "公司訂了一條規定：零件出了新版，先等幾天再裝。這樣做為什麼有用？",
      "options": [
        "新版要過幾天，才會有官方簽章",
        "被動過手腳的新版，可能在你裝之前就被別人發現、下架了",
        "等幾天，外洩的金鑰就會自己失效"
      ],
      "answer": 1,
      "hint": "回到 LiteLLM 那兩次：惡意版在架上待了多久？",
      "explain": "LiteLLM 兩次的惡意版，都在幾小時內被發現、下架；一出新版就自動裝的，剛好會裝到。不過等幾天不是萬靈丹：潛伏更久的攻擊擋不住；為了補安全問題而急著要裝的新版，要另外開例外。"
    }
  ]
}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="what-you-install-practice" title="替自己正在用的 AI 工具，列一張零件表">

- [ ] 選一個你自己或公司正在用的 AI 工具，把「列出外部零件」那段貼給你平常用的 AI，換上工具的名稱。應該看到：一張表，每一格有出處網址，查不到的寫「查不到」。
- [ ] 看這張表有沒有涵蓋三件事：用哪一版、怎麼更新（一出新版就裝，還是晚幾天）、碰得到什麼資料或帳號。應該看到：缺的格子，都已經變成要問廠商的問題。
- [ ] 讀一遍那些問題，把只問「安不安全」「有沒有簽章」「熱不熱門」的，改成問版本、更新方式和碰得到什麼。應該看到：每一個問題，廠商的回答都是你之後對得起來的事。
- [ ] 打開自己瀏覽器和 AI 工具的外掛清單，移除不用的。應該看到：剩下的每一個，你都說得出它是做什麼用的、從哪裡裝的。

</ac-checklist>

## 小結

你用的 AI 服務背後，還有很多別人做的零件；零件被人動了手腳，你沒做錯事也會中招。有簽章、很熱門、有標章、試用正常，都只證明了一小件事；要問的是用哪一版、什麼時候換、碰得到什麼，公開過的金鑰一定要作廢換新。下一個單元〈[AI 請 AI 幫忙，AI 自己記筆記](../helpers-and-memory/)〉換一種「別人給的東西」：另一個 AI 傳來的請求，和 AI 自己寫下的筆記。

<ac-callout type="note" title="資料來源" collapsed>

以下連結都在 2026-12-24 查閱。

- LiteLLM，〈The attack chain behind the v1.107.0 LiteLLM release〉，2026-10-23（官方的完整經過）。[連結](https://docs.litellm.ai/blog/security-incident-oct-21-2026-attack-chain)
- LiteLLM，〈Contained: Oct 21, 2026 LiteLLM release v1.107.0 Compromised〉，2026-10-21（2026-11-15 更新）。第二次的惡意版是 1.107.0。[連結](https://docs.litellm.ai/blog/security-incident-oct-21-2026)
- StepSecurity，〈litellm 1.107.0 Compromised on PyPI and Docker〉，2026-10。關於「Verified」標章：“That badge only means the commits were made in GitHub's web editor, which signs everything it creates. It says nothing about who made them.”（那個標章只代表那些修改是在 GitHub 網頁編輯器做的，它會替自己產生的一切簽名；完全沒說是誰做的。）[連結](https://www.stepsecurity.io/blog/litellm-1-107-0-compromised-pypi-backdoored-wheels-credential-stealer)
- LiteLLM，〈Security Update: Suspected Supply Chain Incident〉，2026-03-24（2026-03-30 更新）。第一次的惡意版是 1.82.7 與 1.82.8。[連結](https://docs.litellm.ai/blog/security-update-march-2026)
- PyPI（Python 程式零件的官方下載點），〈Incident Report: LiteLLM/Telnyx supply-chain attacks, with guidance〉，2026-04-02。下載次數：“During the window of attack, the exploited versions of litellm were downloaded over 119k times.”（攻擊期間，遭植入的 litellm 版本被下載超過 11.9 萬次。）鎖定版本：“Installing a package from PyPI without a "lock" means that it's possible to receive new code every time you run”（沒有鎖定就從 PyPI 安裝，代表每次執行都可能拿到新的程式碼。）延後更新以 3 天為例，並提醒：“Applying dependency cooldowns everywhere isn't a silver bullet, though!”（不過，到處套用延後更新並不是萬靈丹！）[連結](https://blog.pypi.org/posts/2026-04-02-incident-report-litellm-telnyx-supply-chain-attack/)
- HiddenLayer，〈Malware Found in Trending Hugging Face Repository …〉，2026-05-07。仿冒的模型放在 Hugging Face（大家分享 AI 模型的網站）。[連結](https://www.hiddenlayer.com/research/malware-found-in-trending-hugging-face-repository-open-oss-privacy-filter)
- Pillar Security，〈Deadbugz: Currently Active MCP Supply-Chain Campaign〉，2026-08-12。報告裡的外掛屬於 MCP（讓 AI 接上外部工具的共通接頭）這一類。[連結](https://www.pillar.security/blog/deadbugz-currently-active-mcp-supply-chain-campaign)
- SecurityScorecard STRIKE，〈Beyond the Hype: Moltbot's Real Risk Is Exposed Infrastructure〉，2026-02-09。Moltbot 是 OpenClaw 的舊名；報告確認外面連得到的有 40,214 個。[連結](https://securityscorecard.com/blog/beyond-the-hype-moltbots-real-risk-is-exposed-infrastructure-not-ai-superintelligence/)
- OWASP，《大型語言模型應用十大風險》2026 年版，2026-08-04（順序和 2025 年版不同）。[連結](https://github.com/GenAI-Security-Project/GenAI-LLM-Top10/blob/main/2026/README.md)
- OWASP，《AI 代理應用十大風險》發布文，2025-12-09。[連結](https://genai.owasp.org/2025/12/09/owasp-top-10-for-agentic-applications-the-benchmark-for-agentic-security-in-the-age-of-autonomous-ai/)
- iThome，〈快速認識 AI 代理常見資安挑戰〉（《AI 代理應用十大風險》的中文說明），2026-03-12。[連結](https://www.ithome.com.tw/news/174354)

<small>這個單元對應 OWASP（整理資安常見風險清單的國際非營利組織）的兩份清單：《大型語言模型應用十大風險》2026 年版的第 4 項「供應鏈」；《AI 代理應用十大風險》（2025-12-09 發布）的第 4 項「代理式供應鏈漏洞」。</small>

</ac-callout>
