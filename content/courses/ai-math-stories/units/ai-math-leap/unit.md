---
title: 從算錯小數點，到黎曼猜想
summary: 2024 年夏天，好幾個當紅的 AI 說 9.11 比 9.9 大。兩年四個月後，AI 交出黎曼猜想的證明。一條時間軸、一張圖，看這段路有多快，再看幾道百萬美元難題現在各走到哪一步。
duration: 8
objectives:
  - 看懂 AI 的數學怎麼從「會算錯」跳到「解開百年難題」，中間隔了多久
  - 知道黎曼猜想等難題到 2026 年底各走到哪一步，哪些檢查過了，哪些還沒有定論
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

這一章不寫證明，也不用動手。泡杯茶，聽故事就好。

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

這要分三件事看：**電腦檢查過了嗎**、**有人讀懂了嗎**、**懸賞的單位認定了嗎**。電腦檢查用的是 Lean：一個會把證明一步一步核對的程式，有一步不對就不讓它過，像很嚴格的改考卷老師（想多知道一點，看〈[Lean 是什麼](../../lefttosolve-ai/what-is-lean/)〉）。

四道百萬美元難題，用同一把尺量，截至 **2026-12-30**：

| 難題（一句話版） | 電腦檢查 | 有人讀懂了嗎 |
|---|---|---|
| **水流的方程式**：水會不會突然轉到無限快？<br>OpenAI 宣布，09-08 | 通過 | 166 頁，[多數人相信是對的，但很難讀](https://www.npr.org/2026/09/22/nx-s1-5968588/openai-navier-stokes-problem-mathematicians-learn-little) |
| **楊－米爾斯**：描述原子核內力量的理論，數學上站得住嗎？<br>OpenAI 宣布，10-26 | 只有前半，通過 | [專家小組審過前半](https://ncatlab.org/nlab/files/YM-Mass-Gap-Status_2026-11-30.pdf)。**後半沒解**，OpenAI 也沒說解了 |
| **黎曼猜想**：質數的規律會不會失控？<br>Anthropic 宣布，11-20 | 通過，[題目也核對過](https://leanprover-community.github.io/blog/posts/riemann-hypothesis/) | 還沒有人完全讀懂 |
| **BSD 猜想**：某一類曲線上，藏著多少個分數點？<br>OpenAI 宣布，12-19 | [通過](https://www.quantamagazine.org/updates/transformation/openai-claims-another-millennium-prize-problem/) | 896 頁，專家還來不及細讀 |

第三件事最好記：**四題都還沒有被認定**。

懸賞的是克雷數學研究所，一題 100 萬美元。照[規矩](https://spectrum.ieee.org/riemann-ai-proof)，要先登上期刊（也就是讓同行審查），再等兩年，還要整個數學界普遍接受。所以就算明天就登出來，也要等到 2028 年底。

那現在能不能說「證明了」？連數學家都分兩派。倫敦帝國學院的 Kevin Buzzard 很乾脆：

> 「是的，黎曼猜想證明了。」
>
> 原文：“Yes, the Riemann Hypothesis is proven”
>
> ——**Kevin Buzzard**，2026-12-02，[《IEEE Spectrum》報導](https://spectrum.ieee.org/riemann-ai-proof)

親手檢查過那份證明的 Andrew Sutherland，反而比較保留：

> 「我們現在知道黎曼猜想是對的。但證明也應該是一段別的數學家看得懂的論證，用這個標準來看，我們還沒有。」
>
> 原文：“We know now that the Riemann hypothesis is true … But a proof is also supposed to be an argument that other mathematicians can understand, and by that standard we do not yet have one”
>
> ——**Andrew Sutherland**（麻省理工學院），2026-12-02，[同一篇報導](https://spectrum.ieee.org/riemann-ai-proof)

知道答案是對的，卻說不出為什麼。這在數學史上是很新的處境，後面三個單元都會繞回來。

<ac-callout type="note" title="那我的 AI 也行嗎？">

別急著叫你的 AI 去解百萬美元難題。水流那題用的是沒公開的模型，花了[幾百萬美元](https://www.axios.com/2026/09/08/openai-math-solution-navier-stokes-credit)的運算。一般人的訂閱帳號會遇到什麼，〈[實戰紀錄](../../lefttosolve-ai/open-attempt/)〉裡有一次真的。

</ac-callout>

跳得這麼快，最尷尬的是誰？是剛剛才說「這個 AI 做不到」的人。下一個單元，我們一回合一回合看：〈[「AI 做不到」說完沒多久](../said-cant/)〉。
