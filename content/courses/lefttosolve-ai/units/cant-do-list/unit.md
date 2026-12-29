---
title: 「AI 做不到」的保存期限
summary: 數學家談 AI 的話，有的幾個月就過期，有的到今天還成立。把有日期的話和後來發生的事排在一起，再分清楚哪些是事實、哪些只是巧合或猜測。
duration: 10
objectives:
  - 分得出兩種話：「AI 解不出來」容易過期，「人看不懂、新手沒得練」到今天還成立
  - 分得出「先後發生」和「故意針對」，知道公司搶難題的證據到哪裡、哪裡開始是猜的
  - 會請 AI 把一串事件拆成事實、看法和猜測
---

2026 年 1 月，加州大學洛杉磯分校的數學家 Igor Pak 接受訪問，聊到一個很難的老問題：π 加上 e，到底能不能寫成分數？

（π 是圓周率，e 是另一個常見的數，兩個都寫不成分數。加起來呢？沒有人知道。）

> 「我真的很懷疑，AI 在這裡能敲出任何一點凹痕。」
>
> 原文：“I'm really doubtful AI can make any dents there at all”
>
> ——**Igor Pak**，2026 年 1 月受訪，[《Quanta》2026-12-17 刊出](https://www.quantamagazine.org/updates/transformation/among-a-new-set-of-huge-ai-generated-proofs-evidence-of-intentional-obfuscation/)

同年 12 月 12 日，OpenAI 宣布證明了：寫不成分數。

從說這句話到被打破，大約 11 個月。訪問 Pak 的記者說，自己當初也完全相信這個預測。這不是誰笨，是東西變得太快。

<ac-callout type="key" title="先講結論">

數學家談 AI 的話，要連**日期**一起看，像看牛奶一樣。有的幾個月就過期，有的到今天還新鮮。差別在哪裡？先猜五句，答案在後面。

至於「AI 公司是不是故意挑數學家說做不到的題目來打臉」：公司聽到對手的消息就搶著解，有公司自己的公告可查；針對某個人說的話去打臉，目前沒有找到出處。

</ac-callout>

## 猜猜看，後來怎麼了？

五句真的有人說過的話。每一句猜一個結局：

- **過期了**：後來發生的事，和這句話相反。
- **說中了**：當時的預測，後來成真。
- **還成立**：這句話講的情況，到今天還是這樣。

<ac-widget src="./widgets/expiry.js" title="五句話的保存期限" height="560">
<script type="application/json">
{
  "asof": "截至 2026-12-30",
  "labels": { "expired": "過期了", "came": "說中了", "holds": "還成立" },
  "cards": [
    {
      "id": "litt", "kind": "講 AI 解不解得出來", "who": "Daniel Litt（多倫多大學）", "date": "2025-03", "ans": "expired", "months": 11, "then": "2026-02",
      "say": "和人打賭：到 2030 年，AI 還沒辦法自己寫出和 2025 年最好那幾篇同等級的論文。",
      "later": "不到一年，Litt 自己在部落格寫：「我現在預期會輸掉這個賭注。」",
      "quote": "I now expect to lose this bet.",
      "src": "[Litt 的部落格，2026-02-21](https://www.daniellitt.com/blog/2026/2/20/mathematics-in-the-library-of-babel)"
    },
    {
      "id": "theory", "kind": "講 AI 解不解得出來", "who": "Jacob Tsimerman（費爾茲獎得主，那時剛宣布加入 OpenAI）", "date": "2026-08", "ans": "came", "months": 4.5, "then": "2026-12",
      "say": "有同行說 AI 不擅長「建立理論」，也就是想出全新的概念。Tsimerman 不信：以前大家也說 AI 永遠不會做研究。",
      "later": "四個多月後，OpenAI 用一套新方法連破難題，數論專家 Samit Dasgupta 說「這是最高層次的理論建構」。這是一位專家的評價，不是定論。",
      "quote": "even though it can do contest math, it'll never do research math.",
      "src": "[Understanding AI，2026-08-04](https://www.understandingai.org/p/mathematicians-are-grappling-with)、[Quanta，2026-12](https://www.quantamagazine.org/updates/transformation/openai-claims-another-millennium-prize-problem/)"
    },
    {
      "id": "tao", "kind": "講人看不看得懂", "who": "陶哲軒（費爾茲獎得主）", "date": "2026-07", "ans": "came", "months": 4, "then": "2026-11",
      "say": "「我們非常、非常接近這種情況：一個重大成果被證明、也檢查過了，卻沒有人能看懂和解釋它。」",
      "later": "大約四個月後，黎曼猜想的證明就是這樣登場：電腦檢查通過，人還沒完全看懂。",
      "quote": "We are very, very close to a scenario in which a major result gets proved and verified and no human can understand and explain it",
      "src": "[Understanding AI，2026-08-04](https://www.understandingai.org/p/mathematicians-are-grappling-with)"
    },
    {
      "id": "gowers", "kind": "講新手怎麼練習", "who": "Timothy Gowers（費爾茲獎得主）", "date": "2026-05", "ans": "holds",
      "say": "拿「比較溫和的題目」給剛入門的博士生練習，這條路走不通了，因為 AI 自己就會解。",
      "later": "七個月後，陶哲軒上節目時還在說：「我們得改變訓練學生的方式。」",
      "quote": "If LLMs are at the point where they can solve “gentle problems”, then that is no longer an option.",
      "src": "[Gowers 的部落格，2026-05-08](https://gowers.wordpress.com/2026/05/08/a-recent-experience-with-chatgpt-5-5-pro/)、[Business Insider 報導，2026-12-11](https://www.yahoo.com/news/science/articles/terence-tao-says-ai-making-101101006.html)"
    },
    {
      "id": "yau", "kind": "講人看不看得懂", "who": "丘成桐（費爾茲獎得主）", "date": "2026-10", "ans": "holds",
      "say": "「數學證明與數學理解是兩回事。」",
      "later": "黎曼猜想的證明出來後，克雷數學研究所也說，要等到人類真正嚴謹地理解。證明先到，理解還在路上。",
      "src": "[《財經》專訪，10 月底訪問、2026-12-22 刊出](https://news.qq.com/rain/a/20261222A0D57X00)（中文原話，原文簡體）、[克雷數學研究所聲明，2026-12-23](https://www.claymath.org/news/millennium-prize-problems-update/)"
    }
  ],
  "after": "講 AI 解不解得出來的，過期得很快。講人看不看得懂、新手怎麼練習的，不是說中，就是到今天還成立。"
}
</script>

（沒有 JavaScript 時的替代內容）截至 2026-12-30：

| 誰、什麼時候 | 說了什麼 | 後來 |
|---|---|---|
| Daniel Litt，2025-03 | 打賭 AI 到 2030 年還寫不出最好等級的論文 | 過期：2026-02 自己說預期會輸 |
| Jacob Tsimerman，2026-08 | 不信「AI 不會建立理論」這種話 | 說中了：2026-12 有專家說新方法是「最高層次的理論建構」 |
| 陶哲軒，2026-07 | 很快會有檢查過、卻沒有人看懂的重大成果 | 說中了：2026-11 的黎曼猜想 |
| Timothy Gowers，2026-05 | 沒有溫和的題目給新手練習了 | 還成立 |
| 丘成桐，2026-10 | 數學證明與數學理解是兩回事 | 還成立 |

</ac-widget>

## 是 AI 公司故意「爆破」的嗎？

看出規律了嗎？「**AI 解不出來**」的話過期得很快；「**人會看不懂、新手沒得練**」的話，不是說中，就是到今天還成立。

那麼，過期得這麼快，是有人故意「爆破」（中文網路的說法，意思是一舉解掉）嗎？一句「做不到」剛說完，題目就被解掉，看起來很像有人專門盯著數學家打臉。先看一個最像的例子。

2026 年 9 月 3 日，陶哲軒發文談上一單元的[水流方程式那題](https://mathstodon.xyz/@tao/117207849921390904)，擔心 AI 直接給出答案，反而讓這個領域少了成長的機會。5 天後，OpenAI 宣布解出來了。

<ac-reveal prompt="OpenAI 是看到這篇文章，才衝去解這題的嗎？">

時間對不上。OpenAI 自己說，他們[9 月 1 日就開始了](https://openai.com/index/navier-stokes-solution/)，比那篇文章還早兩天。

那為什麼開始？公司的說法是：聽到傳聞，說有兩個百萬美元難題被解開了，受到刺激，決定把所有難題都試一遍。後來他們發現，傳聞講的是 Anthropic 員工和另一位數學家的研究。

所以這次查得到的，是公司自己說「**聽說對手快做到了，趕快衝**」，不是「數學家說不行，偏要做給你看」。

</ac-reveal>

換你來分。分成三層：**事實**（誰做了什麼、說了什麼，查得到）、**看法**（某人的評價或辯解）、**猜測**（沒有出處的動機）。下面四句話，各放進哪一層？

<ac-widget src="./widgets/layers.js" title="四句話，放進哪一層？" height="560">
<script type="application/json">
{
  "question": "這句話屬於哪一層？",
  "scenarios": [
    {
      "id": "rush", "title": "「OpenAI 說，自己是聽說對手解出兩題，才把所有難題都試一遍。」",
      "situation": "這句話是 OpenAI 自己寫在公告裡的。",
      "options": [
        { "text": "事實：查得到", "ok": true, "why": "公司真的這樣寫，附得出原文。" },
        { "text": "看法：某人的評價或辯解", "ok": false, "why": "這不是旁人的評論，是公司自己的說明。" },
        { "text": "猜測：沒有出處的動機", "ok": false, "why": "有[公告原文](https://openai.com/index/navier-stokes-solution/)可以查。" }
      ],
      "lesson": "「OpenAI 這樣說過」是事實。真正的動機是不是只有這個，外人沒辦法確認。"
    },
    {
      "id": "mine", "title": "「難題像礦一樣，被 AI 一座一座挖光。」",
      "situation": "陶哲軒受訪時用了這個比喻。",
      "options": [
        { "text": "事實：查得到", "ok": false, "why": "陶哲軒真的說過，但比喻是對這件事的評價，不是查得出對錯的事實。" },
        { "text": "看法：某人的評價或辯解", "ok": true, "why": "很有份量的看法，還是看法。" },
        { "text": "猜測：沒有出處的動機", "ok": false, "why": "這不是在猜誰的動機，是在說自己怎麼看。" }
      ],
      "lesson": "出處：[IBM Think 的訪問](https://www.ibm.com/think/news/will-ai-solve-math-too-fast-navier-stokes-terence-tao)。「某人說過」是事實，「說的內容對不對」是另一回事。"
    },
    {
      "id": "ipo", "title": "「Anthropic 等公司股票上市以後，才公布黎曼猜想的證明。」",
      "situation": "《Scientific American》報導：證明 11 月 16 日就完成了，執行長請作者等上市後再公布。",
      "options": [
        { "text": "事實：查得到", "ok": true, "why": "時間有安排過，這一點有[記者的報導](https://www.scientificamerican.com/article/who-is-levent-alpoege-the-reclusive-genius-behind-ais-math-conquest/)。" },
        { "text": "看法：某人的評價或辯解", "ok": false, "why": "哪一天完成、哪一天公布，是查得到的事。" },
        { "text": "猜測：沒有出處的動機", "ok": false, "why": "如果說的是「為了救股價」，那才是推測的動機。" }
      ],
      "lesson": "再往前一步說「是為了救股價」，就換了一層：數論學者 Andrew Granville 這樣認為，作者 Alpöge 否認。"
    },
    {
      "id": "target", "title": "「AI 公司專挑說『做不到』的數學家，解他們的題目來打臉。」",
      "situation": "網路上很多人這樣講，沒有附來源。",
      "options": [
        { "text": "事實：查得到", "ok": false, "why": "我們找過，沒有找到公司聲明或可靠報導。" },
        { "text": "看法：某人的評價或辯解", "ok": false, "why": "這句話在講公司的動機，可以查，不是單純的評價。" },
        { "text": "猜測：沒有出處的動機", "ok": true, "why": "時間靠得近，看起來很像；目前沒有證據說那是故意的。" }
      ],
      "lesson": "以後如果有新證據，它可以往上搬一層。現在先放這裡。"
    }
  ]
}
</script>

（沒有 JavaScript 時的替代內容）

| 層次 | 內容 | 依據 |
|---|---|---|
| 事實 | 公司聽到對手的消息而加速；Anthropic 等股票上市後才公布黎曼猜想的證明 | [OpenAI 公告](https://openai.com/index/navier-stokes-solution/)；[《Scientific American》報導](https://www.scientificamerican.com/article/who-is-levent-alpoege-the-reclusive-genius-behind-ais-math-conquest/) |
| 看法 | 難題像礦一樣，被 AI 一座一座挖光 | [陶哲軒受訪](https://www.ibm.com/think/news/will-ai-solve-math-too-fast-navier-stokes-terence-tao) |
| 猜測 | 專挑說「做不到」的數學家來打臉 | 沒有找到公司聲明或可靠報導 |

</ac-widget>

不滿的人很多。2026 年 9 月，二十多位費爾茲獎（數學界最高榮譽之一）得主聯名寫了一封公開信：

> 「AI 公司的目標，和數學界的目標，嚴重地不一致。」
>
> 原文：“The goals of the AI companies and the goals of the mathematical community are severely misaligned.”
>
> ——**費爾茲獎得主公開信**，2026-09-11，[洛桑聯邦理工學院刊出的全文](https://actu.epfl.ch/news/a-severe-misalignment-of-ai-in-mathematics/)

創業做 AI 數學的王小康說得更白：

> 「AI 公司為什麼這麼喜歡做數學？因為它需要用一個結果來驗證它的模型是現在最厲害的。」
>
> ——**王小康**，2026-12-03，[《晚點 LatePost》訪談](https://www.163.com/dy/article/LD83VN570531M1CO.html)（原文簡體）

公司那邊也有話說。OpenAI 在[公告](https://openai.com/index/navier-stokes-solution/)裡說，讓全世界知道 AI 進步得多快很重要。有人懷疑黎曼猜想的公布時間是為了股價，作者 Alpöge 在公布的文件裡先否認了：

> 「有一種很明顯、把人往壞處想的解讀，跟時間點有關，但那不是真的。」
>
> 原文：“There is an obvious cynical view, to do with the timing, but it is false”
>
> ——**Levent Alpöge**（Anthropic），2026-11-20，[《Nature》報導引用](https://www.nature.com/articles/d41586-026-03812-7)

用同一把尺來量：「Alpöge 否認過」是事實，和 OpenAI 的公告一樣；真正的動機是什麼，外人一樣沒辦法確認。

## 還沒過期的擔心：年輕人拿什麼練習？

學數學很像練琴，要從比較簡單的曲子開始。以前，老師會挑「沒人做過、但不會太難」的題目給新手。現在這種題目，AI 可能一個下午就做完了。

美國有三位研究生做了[調查](https://arxiv.org/abs/2610.40584)，收到 260 多份年輕數學家的回答。

<ac-reveal prompt="猜猜看，每 10 個年輕數學家，有幾個擔心更難找到大學教職？">

大約 8 個（76%）。將近七成說，自己更不可能留在數學界（[《史密森尼》雜誌報導](https://www.smithsonianmag.com/science-nature/as-ai-races-through-famous-unsolved-math-problems-young-researchers-worry-theyll-be-sacrificed-to-the-spectacle-180990038/)）。

</ac-reveal>

做調查的 Hanna Mularczyk 說得很直接：

> 「如果我要失業了，我其實不太在乎『身為人類的意義』是什麼。」
>
> 原文：“I don't really care about what it means to be human if I'm going to be unemployed”
>
> ——**Hanna Mularczyk**（麻省理工學院研究生），2026-12-15，[《史密森尼》雜誌報導](https://www.smithsonianmag.com/science-nature/as-ai-races-through-famous-unsolved-math-problems-young-researchers-worry-theyll-be-sacrificed-to-the-spectacle-180990038/)

那怎麼辦？提出這個擔心的 Gowers，在[同一篇文章](https://gowers.wordpress.com/2026/05/08/a-recent-experience-with-chatgpt-5-5-pro/)裡也給了一個方向：新手可以和 AI 一起做，目標改成「AI 自己一個人做不到的事」。

也有人看到好的一面。前面打賭的那位 Litt，看到 OpenAI 一口氣公開幾百個結果，說的是：

> 「我的看法是，這對數學是件很棒的事。」
>
> 原文：“My view is that this is great for mathematics”
>
> ——**Daniel Litt**，2026-10-07，[《Fortune》報導](https://tech.yahoo.com/ai/chatgpt/articles/openai-publishes-solutions-more-370-194706907.html)

不過 Litt 也擔心，如果大家以為「數學被解完了」，研究經費和年輕人會一起流失。支持和擔心，可以在同一個人身上。

## 怎麼跟 AI 說：把故事拆成三層

看到「某公司狠狠打臉某專家」這類故事，貼這段：

<ac-code wrap>

```text
我讀到一個說法：「＿＿＿＿」。請幫我查證，整理成一張表：
1. 每件事發生的日期，照時間排好。
2. 每件事標明是哪一層：
   「事實」：誰做了什麼、說了什麼，查得到。
   「看法」：某個人的評價或辯解。
   「猜測」：沒有出處的動機。
3. 每一列附連結和一句原文。
特別檢查：後面那件事，是不是在前面那句話之前就已經開始了？
沒有出處的動機，一律放「猜測」。
```

</ac-code>

## 怎麼判斷能不能信

- **有沒有日期？** 「專家說 AI 做不到」沒有日期，就不知道過期了沒。
- **先後不等於因為。** 兩件事靠得很近，要再看後面那件是什麼時候開始的。
- **動機是誰說的？** 有公告或報導的放「事實」，某個人這樣認為的放「看法」，找不到出處的放「猜測」。

## 想一想

<ac-quiz id="cant-do-list-quiz" title="保存期限與動機">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "有人傳來一句「知名數學家說，AI 不可能做到某某事」。你第一個要補問的是？",
      "options": [
        "這位數學家是不是這個領域的專家？",
        "其他數學家同不同意這句話？",
        "這句話是哪一天說的，後來有沒有變？"
      ],
      "answer": 2,
      "explain": "是專家、大家也都同意，還是可能過期。Pak 那句話，專業記者當時也完全相信。"
    },
    {
      "type": "single",
      "q": "3 月 8 日，某教授說某題 AI 做不到。3 月 10 日，某公司宣布解出來了。朋友說：「這是衝著教授來的！」你怎麼回？",
      "options": [
        "對，只差兩天，太巧了",
        "還不知道，要先查公司是哪一天開始做的",
        "不對，公司不會去看教授說了什麼"
      ],
      "answer": 1,
      "explain": "先後發生，不等於因為。先查後面那件事是什麼時候開始的：水流方程式那次，公司說自己開始得比文章還早。"
    },
    {
      "type": "match",
      "q": "朋友傳來一段話，裡面混了三種句子。把每一句配到它的層次。",
      "pairs": [
        ["某公司在公告裡寫：我們上週開始做這題", "事實"],
        ["一位教授說：我覺得他們太急了", "看法"],
        ["網友留言：一定是衝著那位教授來的啦", "猜測"]
      ],
      "explain": "三種都可以討論，但不能混成同一句「大家都知道」。請 AI 整理時，也要它照這三層分開。"
    },
    {
      "type": "single",
      "q": "下面哪一句，到今天還沒過期？",
      "options": [
        "新手找不到適合練習的題目",
        "AI 沒辦法做高中生的數學比賽題",
        "AI 碰不了 π 加 e 這種老問題"
      ],
      "answer": 0,
      "explain": "講「AI 解不解得出來」的話過期得快；「人要怎麼學會、怎麼看懂」不會因為 AI 變強就自動解決。"
    }
  ]
}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="cant-do-list-hands-on" title="檢查一個打臉故事">

- [ ] 在「五句話的保存期限」把五張都猜完，說出一句過期的、一句還成立的
- [ ] 找一則「AI 打臉專家」的新聞或貼文，把那段話貼給你平常用的 AI
- [ ] 看它整理的表：每一列有沒有日期、連結，有沒有標明是事實、看法還是猜測
- [ ] 寫下一句你自己現在相信的「AI 做不到」，加上今天的日期，明年再打開來看

</ac-checklist>

公司搶快，數學家追不上，中間就會出亂子。最後一個單元〈[熱鬧背後的亂象](../math-news-mess/)〉，我們來看出過哪些事，以及 Lean 到底幫你擋住了什麼、擋不住什麼。
