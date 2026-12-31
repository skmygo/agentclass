---
title: 從算錯小數點，到黎曼猜想
summary: 2024 年夏天，好幾個當紅的 AI 說 9.11 比 9.9 大。兩年四個月後，AI 交出黎曼猜想的證明。一條時間軸看這段路有多快，再用「一個結果要走的四步」看幾道百萬美元難題各走到哪裡：這四步，就是整門課的主線。
duration: 12
objectives:
  - 看懂 AI 的數學怎麼從「會算錯」跳到「解開百年難題」，中間隔了多久
  - 分得出「推翻一個猜想」和「證明一個猜想」是兩種不同的成果，各難在哪裡
  - 知道一個數學結果要走哪四步才算數，黎曼猜想等難題到 2026 年底各走到哪一步
---

2024 年 7 月，中國的歌唱節目《歌手 2024》公布票數：孫楠拿 13.8%，香緹莫（Chanté Moore）拿 13.11%，孫楠贏。

有網友不服氣：13.11 不是比 13.8 大嗎？又有人說：那去問 AI 啊。

結果 AI 也栽了。大家把題目改成「9.11 和 9.9 哪個大」，連 [GPT-4o 和 Kimi 都答錯](https://technode.com/2024/07/18/large-language-models-are-rubbish-at-elementary-level-math/)。記者去問專家，專家見怪不怪：

> 「大型語言模型的數學很差，這很常見。」
>
> 原文：“LLMs are bad at maths - it's very common”
>
> ——**Wu Yiquan**（浙江大學的電腦科學研究者），2024-07-18，[《南華早報》報導](https://sg.finance.yahoo.com/news/maths-test-stumps-ai-models-093000989.html)

兩年四個月後，同一種東西，交出了黎曼猜想的證明。這個難題猜的是質數（2、3、5、7 這種只能被 1 和自己整除的數）怎麼分布，一百多年來沒有人證得出來。

<ac-compare>
<ac-pane label="2024 年 7 月">

**9.11 和 9.9，哪個大？**

小學生的題目。好幾個當紅的 AI 答錯。

</ac-pane>
<ac-pane label="2026 年 11 月">

**黎曼猜想**

數學裡最有名的難題，掛了 167 年。AI 和一位數學家交出 1,740 萬行的證明，各地的人搶著用電腦重新檢查，[48 小時內就通過了](https://spectrum.ieee.org/riemann-ai-proof)。

</ac-pane>
</ac-compare>

這門課不寫證明，也不用動手。泡杯茶，聽故事就好。

故事分四段，一個單元回答一個問題：

1. **AI 的數學跑得多快**：就是這一單元。
2. **說「AI 做不到」的人，後來怎樣了**：〈[「AI 做不到」說完沒多久](../said-cant/)〉
3. **天天講數學給大家聽的人，心情如何**：〈[眩暈癱坐](../math-creators/)〉
4. **跑這麼快，哪裡出了亂子**：〈[是不是刻意爆破？](../ai-math-mess/)〉

四段背後是同一件事。這一單元的結尾會把它講清楚，後面三個單元都從那裡接下去。

## 它是一級一級跳上來的

如果把這段路畫成樓梯，每一階都矮矮的，那叫進步。這次比較像有人在樓梯間裝了彈簧。

<ac-timeline title="兩年四個月，從小數點到黎曼猜想" layout="vertical">

<script type="application/json">
{
  "items": [
    { "time": "2024-07", "group": "第一級：會算錯", "title": "9.11 比 9.9 大？", "text": "聊天機器人看數字像在看字，一塊一塊拆開來猜。", "color": 1 },
    { "time": "2024-07", "group": "第二級：會考試", "title": "高中生數學奧林匹亞，銀牌水準", "text": "同一個月，Google DeepMind 專門訓練的 AI [六題解出四題](https://deepmind.google/blog/ai-solves-imo-problems-at-silver-medal-level/)，有的題目想了三天。", "color": 2 },
    { "time": "2025-07", "group": "第二級：會考試", "title": "隔一年，金牌水準", "text": "六題解出五題，而且[在比賽時間內寫完](https://deepmind.google/discover/blog/advanced-version-of-gemini-with-deep-think-officially-achieves-gold-medal-standard-at-the-international-mathematical-olympiad/)。", "color": 2 },
    { "time": "2026-01", "group": "第三級：會做研究", "title": "開始撿沒人解過的小題目", "text": "陶哲軒說，匈牙利數學家艾狄胥（Erdős）留下的一題，[大致是 AI 自己解出來的](https://mathstodon.xyz/@tao/115855840223258103)。", "color": 3 },
    { "time": "2026-05-20", "group": "第三級：會做研究", "title": "推翻一個 80 年的猜想", "text": "平面上擺很多點，最多能有幾對剛好距離 1？大家相信的答案，[被 OpenAI 的模型推翻](https://arxiv.org/abs/2605.20695)。", "color": 3 },
    { "time": "2026-07-19", "group": "第三級：會做研究", "title": "世界盃決賽那天，又倒一題", "text": "1939 年留下的雅可比猜想，被 Claude [找到反例](https://lens.monash.edu/hello-there-the-jacobian-conjecture-is-false-thanx-why-a-tiny-social-media-post-has-mathematicians-rethinking-ai/)，也就是一個讓它不成立的例子。宣布的貼文只有一句，大意是「哈囉，雅可比猜想是錯的，謝啦」。", "color": 3 },
    { "time": "2026-09-08", "group": "第四級：百萬美元難題", "title": "水流的方程式", "text": "OpenAI 宣布解決：約[一萬個 AI 分工、跑了 88 小時](https://www.yahoo.com/news/science/articles/openai-says-solved-1m-math-213834303.html)。", "color": 4 },
    { "time": "2026-10-06", "group": "第四級：百萬美元難題", "title": "一天倒出 722 篇手稿", "text": "OpenAI 說，在 [372 個問題](https://retractionwatch.com/2026/10/08/openai-withdraws-preprints-722-manuscripts-unsolved-math-problems/)上有進展。隔天撤回三篇。", "color": 4 },
    { "time": "2026-10-26", "group": "第四級：百萬美元難題", "title": "楊－米爾斯，解了前半題", "text": "楊－米爾斯是描述原子核內力量的理論，題目問它在數學上站不站得住。OpenAI 宣布做出[前半](https://ncatlab.org/nlab/files/YM-Mass-Gap-Status_2026-11-30.pdf)。後半還沒有人解開。", "color": 4 },
    { "time": "2026-11-20", "group": "第四級：百萬美元難題", "title": "黎曼猜想", "text": "Anthropic 的數學家 Levent Alpöge 和 Claude [交出證明](https://spectrum.ieee.org/riemann-ai-proof)。", "color": 5, "highlight": true, "tag": "最有名的一題" },
    { "time": "2026-12-12", "group": "第四級：百萬美元難題", "title": "一天 12 個結果", "text": "OpenAI [一次宣布](https://www.quantamagazine.org/updates/transformation/among-a-new-set-of-huge-ai-generated-proofs-evidence-of-intentional-obfuscation/)，連「π 加 e 能不能寫成分數」這種老問題也在裡面。", "color": 4 },
    { "time": "2026-12-19", "group": "第四級：百萬美元難題", "title": "BSD 猜想", "text": "BSD 猜想問的是：某一類曲線上，藏著多少個分數點？OpenAI [再宣布一題](https://www.quantamagazine.org/updates/transformation/openai-claims-another-millennium-prize-problem/)，手稿 896 頁。", "color": 4 }
  ]
}
</script>

</ac-timeline>

這兩年四個月，第一年還在考高中生的試，2025 年 7 月拿到金牌水準；從那時到黎曼猜想，只用了剩下的一年四個月。YouTube 數學頻道 3Blue1Brown 的主持人 Grant Sanderson，在黎曼猜想倒下之前一個月這樣形容：

> 「四年前，這些東西連加法都不會。」
>
> 原文：“four years ago, these things couldn't even add numbers.”
>
> ——**Grant Sanderson**（3Blue1Brown），2026-10-16，[影片 14:12](https://www.youtube.com/watch?v=LKrwhjOI8Nc&t=852s)

## 試鑰匙和蓋樓

時間軸的第三級和第四級，差的不只是題目多難，還差在交出來的是哪一種東西。

數學家相信某件事永遠成立、卻還說不出道理時，就先把它寫下來，叫做**猜想**。處理一個猜想有兩條路：

- **推翻它**：找到一個讓它不成立的例子，也就是反例。像拿一大串鑰匙試一扇門，可能要試很久，但只要有一把打得開就贏了，而且別人拿那把鑰匙試一次，就知道是不是真的。
- **證明它**：說明每一種情況都成立，一種都不能漏。像蓋一棟樓，每一塊磚都要放對，歪了一塊，整棟就不算數。

第三級的單位距離和雅可比，AI 交出來的都是反例。第四級的水流、楊－米爾斯、黎曼猜想，交出來的是證明，短的上百頁，長的上千萬行。從第三級跳到第四級，是從「試到一把鑰匙」跳到「蓋好一整棟樓」。後面幾個單元會看到，數學家對這兩種成果的反應差很多。

## 同一份考卷，兩年前後

2024 年 11 月，六十多位數學家一起出了一份很難的考卷，叫 FrontierMath，專門拿來考倒 AI。有些題目，專家自己也要想上好幾天。

第一次開考，最強的 AI 答對不到 2%。後來是這樣：

<ac-chart id="frontiermath" height="300">
<script type="application/json">
{
  "type": "bar",
  "title": "FrontierMath：當時最好的 AI 答對多少",
  "x": { "label": "時間" },
  "y": { "label": "答對的比例", "unit": "%", "min": 0, "max": 100 },
  "labels": ["2024-11", "2026-02", "2026-12"],
  "series": [ { "name": "答對的比例", "values": [2, 40, 95] } ],
  "note": "來源：[2024-11 論文](https://arxiv.org/abs/2411.04872)（不到 2%）、[IEEE Spectrum，2026-02-25](https://spectrum.ieee.org/ai-math-benchmarks)（超過 40%，只算公開買得到的模型）、[Epoch AI 排行榜](https://epoch.ai/benchmarks/frontiermath-tiers-1-3-v2)，2026-12-30 查看（95%）。題庫在 2026-06 改正過錯誤，前後不能精確相比；這份考卷由 OpenAI 出資。"
}
</script>
</ac-chart>

## 黎曼猜想，一分鐘版

**質數**是只能被 1 和自己整除的數：2、3、5、7、11……它們出現得毫無規律，有時候兩個擠在一起，有時候隔很遠才來一個。

1859 年，德國數學家黎曼猜：其實有規律，而且偏差永遠不會失控。這就是黎曼猜想。

很多數學家等不及，先當它是對的，往上蓋了[幾百篇論文](https://the-decoder.com/hours-after-anthropic-claims-a-claude-proof-of-the-riemann-hypothesis-stanford-releases-an-all-human-competing-draft/)。所以它一成立，整棟樓才算有了地基。

## 所以，到底解了沒？

一個數學結果要算數，大致要走四步。這四步是整門課會一直用到的一把尺，後面每個單元都會拿出來量：

1. **宣布**：做出來的人對外說「解出來了」，通常會附上證明。
2. **電腦檢查**：把證明交給 Lean 這個程式，一步一步核對。Lean 像很嚴格的改考卷老師，有一步不對就不讓它過，但它只打勾打叉，不會告訴你為什麼要這樣解（想多知道一點，看〈[Lean 是什麼](../../lefttosolve-ai/what-is-lean/)〉）。
3. **有人讀懂**：其他數學家一行一行讀過，確認論證講得通，也明白它為什麼成立。要登上期刊，得先請其他數學家這樣讀過、挑過錯，這叫**同行審查**。
4. **數學界認定**：大家普遍接受，懸賞的單位也點頭。

四道百萬美元難題，用同一把尺量，截至 **2026-12-30**：

| 難題（一句話版） | 電腦檢查 | 有人讀懂了嗎 |
|---|---|---|
| **水流的方程式**：水會不會突然轉到無限快？<br>OpenAI 宣布，09-08 | 通過 | 166 頁，[多數人相信是對的，但很難讀](https://www.npr.org/2026/09/22/nx-s1-5968588/openai-navier-stokes-problem-mathematicians-learn-little) |
| **楊－米爾斯**：描述原子核內力量的理論，數學上站得住嗎？<br>OpenAI 宣布，10-26 | 只有前半，通過 | [專家小組審過前半](https://ncatlab.org/nlab/files/YM-Mass-Gap-Status_2026-11-30.pdf)。**後半沒解**，OpenAI 也沒說解了 |
| **黎曼猜想**：質數的規律會不會失控？<br>Anthropic 宣布，11-20 | 通過，[題目也核對過](https://leanprover-community.github.io/blog/posts/riemann-hypothesis/) | 還沒有人完全讀懂 |
| **BSD 猜想**：某一類曲線上，藏著多少個分數點？<br>OpenAI 宣布，12-19 | [通過](https://www.quantamagazine.org/updates/transformation/openai-claims-another-millennium-prize-problem/) | 896 頁，專家還來不及細讀 |

第四步最好記：**四題都還沒有被認定**。

懸賞的是克雷數學研究所，一題 100 萬美元。照[規矩](https://spectrum.ieee.org/riemann-ai-proof)，要先登上期刊（也就是通過同行審查），再等兩年，還要整個數學界普遍接受。所以就算明天就登出來，也要等到 2028 年底。

那現在能不能說「證明了」？連數學家都分兩派。倫敦帝國學院的 Kevin Buzzard 很乾脆：

> 「是的，黎曼猜想證明了。」
>
> 原文：“Yes, the Riemann Hypothesis is proven”
>
> ——**Kevin Buzzard**，2026-12-02，[《IEEE Spectrum》報導](https://spectrum.ieee.org/riemann-ai-proof)

說到克雷的那套規矩，Buzzard 是這樣說的：

> 「這些規矩，是為另一個時代寫的。」
>
> 原文：“The guidelines were written for a different time.”
>
> ——**Kevin Buzzard**，2026-12-02，[同一篇報導](https://spectrum.ieee.org/riemann-ai-proof)

親手檢查過那份證明的 Andrew Sutherland，反而比較保留：

> 「我們現在知道黎曼猜想是對的。但證明也應該是一段別的數學家看得懂的論證，用這個標準來看，我們還沒有。」
>
> 原文：“We know now that the Riemann hypothesis is true … But a proof is also supposed to be an argument that other mathematicians can understand, and by that standard we do not yet have one”
>
> ——**Andrew Sutherland**（麻省理工學院），2026-12-02，[同一篇報導](https://spectrum.ieee.org/riemann-ai-proof)

兩個人都不懷疑答案是對的，電腦已經核對過了。分歧在「證明」兩個字，要不要包括第三步：有人讀懂。

以前不用問這個問題。證明是人寫的，寫的人自己就讀懂了，第三步至少有一個人走過。現在 AI 把前兩步跑得飛快，第三步卻可能一個人都還沒走到。

知道答案是對的，卻說不出為什麼。這在數學史上是很新的處境，也是這門課的主線：**AI 交出答案的速度，比人看懂的速度快太多**。後面三個單元，都是這句話的不同面。

<ac-callout type="note" title="那我的 AI 也行嗎？">

別急著叫你的 AI 去解百萬美元難題。水流那題用的是沒公開的模型，花了[幾百萬美元](https://www.axios.com/2026/09/08/openai-math-solution-navier-stokes-credit)的運算。一般人的訂閱帳號會遇到什麼，〈[實戰紀錄](../../lefttosolve-ai/open-attempt/)〉裡有一次真的。

</ac-callout>

## 三題小測驗

不考人名和日期，只考故事裡的道理。每一題答完，都會逐一說明每個選項為什麼對、為什麼錯。

<ac-quiz id="ai-math-leap-quiz">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "新聞說：AI 找到一個例子，讓一個大家相信了 60 年的猜想不成立。照「試鑰匙和蓋樓」那一節，哪個說法最貼切？",
      "options": [
        "這是一份證明：它說明了這個猜想在每一種情況都成立",
        "這是一個反例：別人拿那個例子自己算一次，就知道是不是真的",
        "找反例一定很快，所以這份成果不算什麼",
        "只要再多找幾個符合的例子，用同樣的方法也能證明一個猜想成立"
      ],
      "answer": 1,
      "hint": "回想那一節的比喻：只要一把鑰匙打得開就贏，和一塊磚都不能歪，分別在說哪一種成果？",
      "explain": "**A 不對**：方向反了。這個例子讓猜想**不成立**，而且只靠一個例子；證明是要說明每一種情況都成立。\n**B 對**：這就是反例，像試到一把打得開的鑰匙，別人拿那把鑰匙試一次，就知道是不是真的。\n**C 不對**：課文說試鑰匙「可能要試很久」，時間軸上的單位距離猜想掛了 80 年才被推翻。\n**D 不對**：證明要每一種情況都成立、一種都不能漏。例子找得再多，也只是試過的那幾種。"
    },
    {
      "type": "single",
      "q": "假設明天有家公司宣布：AI 證明了一道百萬美元難題，證明也通過了 Lean 的檢查。照「所以，到底解了沒？」那一節的四步，這時候最多可以說走到哪裡？",
      "options": [
        "四步都走完了，電腦核對過就不會錯",
        "只走了第一步，Lean 的檢查不算數",
        "走到第三步，Lean 一步一步核對過，就等於有人讀懂了",
        "走完宣布和電腦檢查；有人讀懂、數學界認定都還沒有"
      ],
      "answer": 3,
      "hint": "對照四步的定義：Lean 做的是哪一步？它會不會告訴你為什麼？",
      "explain": "**A 不對**：電腦檢查只是第二步。後面還有第三步，要其他數學家讀懂；第四步，要數學界普遍接受、懸賞的單位點頭。\n**B 不對**：Lean 有一步不對就不讓它過，通過了就是走完第二步。它不解釋為什麼，但打勾打叉是算數的。\n**C 不對**：Lean 只打勾打叉，不會告訴你為什麼要這樣解。讀懂要靠其他數學家一行一行讀。\n**D 對**：宣布是第一步，Lean 通過是第二步。後兩步要靠人：課文表格裡的四道難題，第四步一題都還沒走到。"
    },
    {
      "type": "single",
      "q": "Buzzard 說「是的，黎曼猜想證明了」。Sutherland 說「我們現在知道黎曼猜想是對的」，但用「別的數學家看得懂」這個標準，還沒有證明。兩個人意見不同的地方在哪裡？",
      "options": [
        "答案對不對：Sutherland 懷疑電腦檢查出了錯",
        "「證明」兩個字，要不要包括有人讀懂",
        "100 萬美元的獎金該給誰",
        "Lean 能不能檢查這麼長的證明"
      ],
      "answer": 1,
      "hint": "兩段話裡，有哪件事是兩個人都同意的？",
      "explain": "**A 不對**：Sutherland 自己說「我們現在知道黎曼猜想是對的」，兩個人都不懷疑答案。\n**B 對**：電腦已經核對過，分歧在「證明」要不要包括第三步：有人讀懂。以前證明是人寫的，寫的人自己就讀懂了，所以不用問這個問題。\n**C 不對**：兩段話都沒有提到獎金。四道難題也都還沒有被認定，還談不到獎金。\n**D 不對**：電腦已經檢查過了，表格裡黎曼猜想那一列寫的是「通過，題目也核對過」。"
    }
  ]
}
</script>
</ac-quiz>

跳得這麼快，最尷尬的是誰？是剛剛才說「這個 AI 做不到」的人。下一個單元，我們一回合一回合看，每一句話都對得上這道樓梯的某一級：〈[「AI 做不到」說完沒多久](../said-cant/)〉。
