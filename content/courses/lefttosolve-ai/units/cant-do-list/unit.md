---
title: 「AI 做不到」的保存期限
summary: 數學家說過的「AI 做不到」，有的幾個月就過期，有的到今天還成立。把六句有日期的話和後來發生的事排在一起，再分清楚哪些是事實、哪些只是巧合或猜測。
duration: 10
objectives:
  - 看懂一句「AI 做不到」是有日期的：哪些過期了，哪些到今天還成立
  - 分得出「先後發生」和「故意針對」，知道公司搶難題的證據到哪裡、哪裡開始是猜的
  - 會請 AI 把一串事件拆成事實、當事人的說法和推測
---

2026 年 1 月，加州大學洛杉磯分校的數學家 Igor Pak 接受訪問，聊到一個很難的老問題：π 加上 e，到底能不能寫成分數？

（π 是圓周率，e 是另一個常見的數，兩個都寫不成分數。加起來呢？沒有人知道。）

> 「我真的很懷疑，AI 在這裡能敲出任何一點凹痕。」
>
> 原文：“I’m really doubtful AI can make any dents there at all”
>
> ——**Igor Pak**，2026 年 1 月受訪，[《Quanta》2026-12-17 刊出](https://www.quantamagazine.org/updates/transformation/among-a-new-set-of-huge-ai-generated-proofs-evidence-of-intentional-obfuscation/)

同年 12 月 12 日，OpenAI 宣布證明了：寫不成分數。

從說這句話到被打破，大約 11 個月。訪問 Pak 的記者說，自己當初也完全相信這個預測。這不是誰笨，是東西變得太快。

<ac-callout type="key" title="先講結論">

「AI 做不到」這種話，要連**日期**一起看，像看牛奶一樣。有的幾個月就過期，有的到今天還沒過期。

至於「AI 公司是不是故意挑數學家說做不到的題目來打臉」：公司搶著解難題，有證據；針對某個人說的話，目前沒有找到證據。

</ac-callout>

## 猜猜看，後來怎麼了？

六句真的有人說過的話。每一句猜一個結局：過期了、說中了，還是到今天還成立？

<ac-widget src="./widgets/expiry.js" title="六句話的保存期限" height="560">
<script type="application/json">
{
  "asof": "截至 2026-12-30",
  "labels": { "expired": "過期了", "came": "說中了", "holds": "還成立" },
  "cards": [
    {
      "id": "litt", "who": "Daniel Litt（多倫多大學）", "date": "2025-03", "ans": "expired", "months": 11, "then": "2026-02",
      "say": "和人打賭：到 2030 年，AI 還沒辦法自己寫出和 2025 年最好那幾篇同等級的論文。",
      "later": "不到一年，Litt 自己在部落格寫：「我現在預期會輸掉這個賭注。」",
      "quote": "I now expect to lose this bet.",
      "src": "[Litt 的部落格，2026-02-21](https://www.daniellitt.com/blog/2026/2/20/mathematics-in-the-library-of-babel)"
    },
    {
      "id": "theory", "who": "幾位數學家（報導沒有寫名字）", "date": "2026-08", "ans": "expired", "months": 4.5, "then": "2026-12",
      "say": "AI 不擅長「建立理論」，也就是自己想出全新的概念和架構。",
      "later": "OpenAI 用一套新方法連破幾個難題。數論專家 Samit Dasgupta 評論：「這是最高層次的理論建構。」這是一位專家的評價，不是定論。",
      "quote": "This is theory-building at the highest level.",
      "src": "[Understanding AI，2026-08-04](https://www.understandingai.org/p/mathematicians-are-grappling-with)、[Quanta，2026-12](https://www.quantamagazine.org/updates/transformation/openai-claims-another-millennium-prize-problem/)"
    },
    {
      "id": "tao", "who": "陶哲軒（費爾茲獎得主）", "date": "2026-07", "ans": "came", "months": 4, "then": "2026-11",
      "say": "「我們非常、非常接近這種情況：一個重大成果被證明、也檢查過了，卻沒有人能看懂和解釋它。」",
      "later": "大約四個月後，黎曼猜想的證明就是這樣登場：電腦檢查通過，人還沒完全看懂。",
      "quote": "We are very, very close to a scenario in which a major result gets proved and verified and no human can understand and explain it",
      "src": "[Understanding AI，2026-08-04](https://www.understandingai.org/p/mathematicians-are-grappling-with)"
    },
    {
      "id": "gowers", "who": "Timothy Gowers（費爾茲獎得主）", "date": "2026-05", "ans": "holds",
      "say": "拿「比較溫和的題目」給剛入門的博士生練習，這條路走不通了，因為 AI 自己就會解。",
      "later": "到年底還是沒有好辦法。陶哲軒 12 月上節目時也說：「我們得改變訓練學生的方式。」",
      "quote": "If LLMs are at the point where they can solve “gentle problems”, then that is no longer an option.",
      "src": "[Gowers 的部落格，2026-05-08](https://gowers.wordpress.com/2026/05/08/a-recent-experience-with-chatgpt-5-5-pro/)、[Business Insider 報導，2026-12-11](https://www.yahoo.com/news/science/articles/terence-tao-says-ai-making-101101006.html)"
    },
    {
      "id": "yau", "who": "丘成桐（費爾茲獎得主）", "date": "2026-10", "ans": "holds",
      "say": "「數學證明與數學理解是兩回事。」",
      "later": "黎曼猜想的證明出來後，克雷數學研究所也說，要等到人類真正嚴謹地理解。證明先到，理解還在路上。",
      "src": "[《財經》專訪，10 月底訪問、2026-12-22 刊出](https://news.qq.com/rain/a/20261222A0D57X00)（原文簡體）"
    },
    {
      "id": "sutherland", "who": "Andrew Sutherland（麻省理工學院）", "date": "2024-10", "ans": "expired", "months": 25, "then": "2026-11",
      "say": "「能證明黎曼猜想的 AI，我可不想遇到。真有那一天，數學家有沒有工作，會是我們最不需要擔心的事。」",
      "later": "那一天來了。Sutherland 親自檢查那份證明，然後說：「對我來說，這是人類的勝利，是值得慶祝的一天。」過期的不是事實判斷，是當時的心情。",
      "quote": "to me this is a human triumph, and a day for celebration.",
      "src": "[The Decoder（2024-10 那句的時間地點）](https://the-decoder.com/hours-after-anthropic-claims-a-claude-proof-of-the-riemann-hypothesis-stanford-releases-an-all-human-competing-draft/)、[Scientific American，2026-11-20](https://www.scientificamerican.com/article/anthropic-mathematician-claims-to-prove-riemann-hypothesis-most-famous-problem-in-all-of-math/)"
    }
  ],
  "after": "關於「AI 解不解得出來」的話，過期得很快。關於「人看不看得懂、年輕人怎麼練習」的話，到今天都還成立。"
}
</script>

（沒有 JavaScript 時的替代內容）截至 2026-12-30：

| 誰、什麼時候 | 說了什麼 | 後來 |
|---|---|---|
| Daniel Litt，2025-03 | 打賭 AI 到 2030 年還寫不出最好等級的論文 | 過期：2026-02 自己說預期會輸 |
| 幾位數學家，2026-08 | AI 不擅長建立理論 | 過期：2026-12 有專家說新方法是「最高層次的理論建構」 |
| 陶哲軒，2026-07 | 很快會有檢查過、卻沒有人看懂的重大成果 | 說中了：2026-11 的黎曼猜想 |
| Timothy Gowers，2026-05 | 沒有溫和的題目給新手練習了 | 還成立 |
| 丘成桐，2026-10 | 數學證明與數學理解是兩回事 | 還成立 |
| Andrew Sutherland，2024-10 | 不想遇到能證明黎曼猜想的 AI | 過期：2026-11 說這是值得慶祝的一天 |

</ac-widget>

## 是 AI 公司故意「爆破」的嗎？

一句「做不到」剛說完，題目就被解掉，看起來很像有人專門盯著數學家打臉。先看一個最像的例子。

2026 年 9 月 3 日，陶哲軒發文談[水流方程式那題](https://mathstodon.xyz/@tao/117207849921390904)，擔心 AI 直接給出答案，反而讓這個領域少了成長的機會。5 天後，OpenAI 宣布解出來了。

<ac-reveal prompt="OpenAI 是看到這篇文章，才衝去解這題的嗎？">

時間對不上。OpenAI 自己說，他們[9 月 1 日就開始了](https://openai.com/index/navier-stokes-solution/)，比那篇文章還早兩天。

那為什麼開始？公司的說法是：聽到傳聞，說有兩個百萬美元難題被解開了，受到刺激，決定把所有難題都試一遍。後來他們發現，傳聞講的是 Anthropic 員工和另一位數學家的研究。

所以這次有證據的是「**聽說對手快做到了，趕快衝**」，不是「數學家說不行，偏要做給你看」。

</ac-reveal>

把目前找得到的證據分成三層，會清楚很多：

| 層次 | 內容 | 依據 |
|---|---|---|
| 有證據 | 公司因為聽到對手的消息而加速；公司拿數學難題展示模型實力 | OpenAI 自己的公告；[《Fortune》報導](https://tech.yahoo.com/ai/chatgpt/articles/openai-publishes-solutions-more-370-194706907.html) |
| 有人這樣看 | 這是行銷，是在數學裡「露天開採」 | 數學家的評論，見下面幾段話 |
| 只是猜測 | 專挑某位數學家說「做不到」的題目來打臉 | 沒有找到公司聲明或可靠報導 |

2026 年 9 月，二十多位費爾茲獎得主聯名寫了一封公開信，直接點出這件事：

> 「AI 公司的目標，和數學界的目標，嚴重地不一致。」
>
> 原文：“The goals of the AI companies and the goals of the mathematical community are severely misaligned.”
>
> ——**費爾茲獎得主公開信**，2026-09-11，[洛桑聯邦理工學院刊出的全文](https://actu.epfl.ch/news/a-severe-misalignment-of-ai-in-mathematics/)

創業做 AI 數學的王小康說得更白：

> 「AI 公司為什麼這麼喜歡做數學？因為它需要用一個結果來驗證它的模型是現在最厲害的。」
>
> ——**王小康**，2026-12-03，[《晚點 LatePost》訪談](https://www.163.com/dy/article/LD83VN570531M1CO.html)（原文簡體）

公司那邊也有自己的說法。OpenAI 說，讓全世界知道 AI 進步得多快很重要。Anthropic 的黎曼猜想在公司股票上市隔天公布，很多人覺得是在挑時間；證明的作者 Alpöge 在文件裡先回了一句：

> 「有一個很明顯的犬儒看法，跟時間點有關，但那不是真的。」
>
> 原文：“There is an obvious cynical view, to do with the timing, but it is false”
>
> ——**Levent Alpöge**（Anthropic），2026-11-20，[《Nature》報導引用](https://www.nature.com/articles/d41586-026-03812-7)

你可以不相信，但要記得：這是當事人的說法，懷疑的人說的也只是看法。

## 還沒過期的擔心：年輕人拿什麼練習？

學數學很像練琴，要從比較簡單的曲子開始。以前，老師會挑「沒人做過、但不會太難」的題目給新手。現在這種題目，AI 可能一個下午就做完了。

美國有三位研究生做了調查，收到 260 多份年輕數學家的回答。[《史密森尼》雜誌報導](https://www.smithsonianmag.com/science-nature/as-ai-races-through-famous-unsolved-math-problems-young-researchers-worry-theyll-be-sacrificed-to-the-spectacle-180990038/)：76% 擔心更難找到大學教職，將近七成說自己更不可能留在數學界。做調查的 Hanna Mularczyk 說：

> 「如果我要失業了，我其實不太在乎『身為人類的意義』是什麼。」
>
> 原文：“I don’t really care about what it means to be human if I’m going to be unemployed”
>
> ——**Hanna Mularczyk**（麻省理工學院研究生），2026-12-15，出處同上

也有人看到好的一面。前面打賭的那位 Litt，看到 OpenAI 一口氣公開幾百個結果，說的是：

> 「我的看法是，這對數學是件很棒的事。」
>
> 原文：“My view is that this is great for mathematics”
>
> ——**Daniel Litt**，2026-10-07，[《Fortune》報導](https://tech.yahoo.com/ai/chatgpt/articles/openai-publishes-solutions-more-370-194706907.html)

不過 Litt 也擔心，如果大家以為「數學被解完了」，研究經費和年輕人會一起流失。支持和擔心，可以在同一個人身上。

## 怎麼跟 AI 說：把故事拆成三層

看到「某公司狠狠打臉某專家」這類故事，貼這段：

```text
我讀到一個說法：「＿＿＿＿」。請幫我查證，整理成一張表：
1. 每件事發生的日期，照時間排好。
2. 每件事標明是「事實」「當事人的說法」還是「別人的推測」。
3. 每一列附連結和一句原文。
特別檢查：後面那件事，是不是在前面那句話之前就已經開始了？
沒有證據證明動機的，直接寫「沒有證據」。
```

## 怎麼判斷能不能信

- **有沒有日期？** 「專家說 AI 做不到」沒有日期，就不知道過期了沒。
- **先後不等於因為。** 兩件事靠得很近，要再看後面那件是什麼時候開始的。
- **動機是誰說的？** 公司自己承認的是一層，旁人猜的是另一層，不要混在一起。

## 想一想

<ac-quiz id="cant-do-list-quiz" title="保存期限與動機">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "有人傳來一句「知名數學家說，AI 不可能做到某某事」。你第一個要補問的是？",
      "options": [
        "這位數學家有沒有得過大獎？",
        "這句話是什麼時候說的，後來有沒有變？",
        "這句話夠不夠有道理？"
      ],
      "answer": 1,
      "explain": "說的人很厲害、話也很有道理，還是可能過期。Pak 那句話，專業記者當時也完全相信。"
    },
    {
      "type": "single",
      "q": "陶哲軒發文 5 天後，OpenAI 就宣布解出同一題。為什麼不能說「OpenAI 是看到文章才去解的」？",
      "options": [
        "因為 OpenAI 說自己在文章發表之前就開始了",
        "因為 5 天太久了",
        "因為陶哲軒說的是另一題"
      ],
      "answer": 0,
      "explain": "先後發生，不等於因為。要看後面那件事是什麼時候開始的，這裡比文章還早兩天。"
    },
    {
      "type": "match",
      "q": "把每個說法配到它的層次。",
      "pairs": [
        ["OpenAI 公告說：聽到傳聞後決定投入", "公司自己說的，有出處"],
        ["數學家說：這是很好的行銷", "一個人的看法"],
        ["AI 公司專挑說「做不到」的人來打臉", "目前沒有證據的猜測"]
      ],
      "explain": "三層都可以討論，但不能混成同一句「大家都知道」。請 AI 整理時，也要它照這三層分開。"
    },
    {
      "type": "single",
      "q": "下面哪一個擔心，到今天還沒過期？",
      "options": [
        "AI 不會做高中生的數學比賽題",
        "AI 碰不了 π 加 e 這種老問題",
        "新手少了可以練習的題目，要怎麼培養下一代"
      ],
      "answer": 2,
      "explain": "「AI 解不解得出來」的話過期得快；「人要怎麼學會、怎麼看懂」不會因為 AI 變強就自動解決。"
    }
  ]
}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="cant-do-list-hands-on" title="檢查一個打臉故事">

- [ ] 在「六句話的保存期限」把六張都猜完，說出一句過期的、一句還成立的
- [ ] 找一則「AI 打臉專家」的新聞或貼文，把那段話貼給你平常用的 AI
- [ ] 看它整理的表：每一列有沒有日期、連結，有沒有標明是事實還是推測
- [ ] 寫下一句你自己現在相信的「AI 做不到」，加上今天的日期，明年再打開來看

</ac-checklist>

公司搶快，數學家追不上，中間就會出亂子。最後一個單元〈[熱鬧背後的亂象](../math-news-mess/)〉，我們來看出過哪些事，以及 Lean 到底幫你擋住了什麼、擋不住什麼。
