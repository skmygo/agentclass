---
title: 從塗地圖到黎曼猜想：AI 數學五十年
summary: 1976 年電腦幫忙數地圖，2026 年 AI 交出黎曼猜想的證明。用一條時間軸看懂這五十年，再用三盞燈分清楚「電腦檢查過」「有人看懂」「獎頒了」是三件不同的事。
duration: 10
objectives:
  - 照時間說出 AI 在數學裡從「幫忙數」走到「自己找證明」的大概過程
  - 用一句白話說出黎曼猜想在問什麼、為什麼有名
  - 看到「某某難題被 AI 證明了」時，分得出是電腦檢查過、有人看懂，還是主辦單位認可
---

2026 年 8 月，AI 公司 Anthropic 說了一個自己的故事：有位同事不是數學家，卻出了一道很過分的題目給還沒公開的 Claude，要它去挑戰黎曼猜想。

Claude 先試了 650 個點子，全部失敗。再試一次時，這位同事做的事，大多只是傳訊息打氣，像是「繼續」「相信自己」。最後黎曼猜想還是沒解開，倒是順手推進了一個相關的老問題（[公司的文章](https://www.anthropic.com/research/riemann-zeta)）。

三個多月後，同一家公司的數學家宣布：證出來了。

<ac-callout type="key" title="先講結論（截至 2026-12-30）">

黎曼猜想的 AI 證明，**電腦檢查已經通過**，維護 Lean（會逐步檢查證明的軟體）的團隊也確認題目沒有寫錯。

但是**還沒有人完全看懂**，懸賞 100 萬美元的單位也**還沒認定**。這三件事要分開看。

</ac-callout>

## 五十年，一條線

<ac-reveal prompt="AI 從「會做高中生的數學比賽」到「推翻數學家相信了 80 年的答案」，你猜隔了多久？">

不到兩年。在那之前，電腦從「幫忙數」走到「會考試」，花了快五十年。數學家覺得暈，不是沒有道理。

</ac-reveal>

<ac-timeline title="從幫忙數，到自己找證明" layout="vertical">

<script type="application/json">
{
  "items": [
    { "time": "1976", "group": "電腦幫忙數", "title": "四種顏色塗地圖", "text": "一千多種情況，電腦[跑了一千多個小時](https://en.wikipedia.org/wiki/Four_color_theorem)逐一檢查。有人不服氣：人沒辦法用手算一遍，這算證明嗎？", "color": 1 },
    { "time": "2024-07", "group": "AI 會考試", "title": "高中生數學奧林匹亞，銀牌水準", "text": "Google DeepMind 的 AI [六題解出四題](https://deepmind.google/discover/blog/ai-solves-imo-problems-at-silver-medal-level/)，有的題目想了三天。", "color": 2 },
    { "time": "2025-07", "group": "AI 會考試", "title": "隔一年，金牌水準", "text": "六題解出五題，[在比賽時間內寫完](https://deepmind.google/discover/blog/advanced-version-of-gemini-with-deep-think-officially-achieves-gold-medal-standard-at-the-international-mathematical-olympiad/)。", "color": 2 },
    { "time": "2026-05", "group": "AI 做研究", "title": "推翻一個 80 年的猜想", "text": "平面上擺很多點，最多能有幾對剛好距離 1？大家相信的答案，被 [OpenAI 的內部模型推翻](https://openai.com/index/model-disproves-discrete-geometry-conjecture/)。", "color": 3 },
    { "time": "2026-09", "group": "AI 做研究", "title": "百萬美元難題：水流的方程式", "text": "[OpenAI 宣布解決](https://openai.com/index/navier-stokes-solution/)，約一萬個 AI 分工 88 小時。懸賞單位說[「看來已經解決」](https://www.claymath.org/news/navier-stokes-announcement/)，還要照規矩審查。", "color": 3 },
    { "time": "2026-10", "group": "AI 做研究", "title": "一次公開 722 篇手稿", "text": "OpenAI 說，在三百多個問題上有完整或部分的結果。另一面是：[試了約 4,000 題，絕大多數失敗](https://www.quantamagazine.org/updates/transformation/deluge-of-377-openai-proofs-bewilders-the-math-world/)。", "color": 3 },
    { "time": "2026-11-20", "group": "AI 做研究", "title": "黎曼猜想", "text": "Anthropic 的數學家 Levent Alpöge 說，他和 Claude [找到了證明](https://www.scientificamerican.com/article/anthropic-mathematician-claims-to-prove-riemann-hypothesis-most-famous-problem-in-all-of-math/)。這題掛了 167 年。", "color": 4, "highlight": true, "tag": "最有名的一題" },
    { "time": "2026-12-19", "group": "AI 做研究", "title": "又一題百萬美元難題", "text": "OpenAI [再宣布一題](https://www.quantamagazine.org/updates/transformation/openai-claims-another-millennium-prize-problem/)：電腦檢查過了，專家還沒有時間細讀。", "color": 3 }
  ]
}
</script>

</ac-timeline>

## 黎曼猜想到底在問什麼

先認識一個角色：**質數**，只能被 1 和自己整除的數，像 2、3、5、7、11。它們出現得很沒規律，有時候兩個靠在一起，有時候隔很遠才來一個。

可是從遠處看，質數的個數會貼著一條平滑的曲線走。這個大方向，數學家一百多年前就證明了。

1859 年，德國數學家黎曼猜的是更細的一件事：真正的個數和曲線之間，總會**差幾個**。數得越遠，差的個數會慢慢變多，但是**永遠只會長得很慢，不會失控**。這就是黎曼猜想的白話版。

按按看，把鏡頭拉遠，盯著「差幾個」：

<ac-widget src="./widgets/primes.js" title="把鏡頭拉遠，看質數怎麼貼著曲線" height="430">

（沒有 JavaScript 時的替代內容）階梯是真正的質數個數，曲線是事先算好的預估：

| 數到多少 | 真正有幾個質數 | 曲線預估 | 差幾個 |
|---|---|---|---|
| 50 | 15 | 17 | 2（約 13%） |
| 500 | 95 | 101 | 6（約 6%） |
| 5,000 | 669 | 683 | 14（約 2%） |
| 50,000 | 5,133 | 5,166 | 33（約 0.6%） |

差的個數從 2 變成 33，可是質數已經多了五千個。黎曼猜想問的是：它會不會永遠都長得這麼慢？

</ac-widget>

數到五萬都長得很慢，不等於證明。電腦可以一直數下去，但永遠數不完；要說「**不管數到多遠都不會失控**」，就需要證明。這和你在〈[實戰紀錄](../open-attempt/)〉看到的是同一件事：數值上一直都對，還不算證明。

它有名，是因為很多別的數學都蓋在它上面。[有幾百篇論文](https://the-decoder.com/hours-after-anthropic-claims-a-claude-proof-of-the-riemann-hypothesis-stanford-releases-an-all-human-competing-draft/)是先假設它成立，再往下推的。它一旦成立，那些論文的結論就跟著成立。

## 「證明了」其實有三盞燈

新聞只寫「證明了」三個字。實際上，要看三盞燈亮了幾盞：

- **電腦檢查過**：像 Lean 這樣的檢查器，確認每一步推理都沒有跳步。
- **有人看懂**：有人能把「為什麼對」講給別人聽。
- **主辦單位認可**：出題、評分或懸賞的單位，照自己的規則認定。

猜猜看，下面三個例子各亮了哪幾盞？

<ac-widget src="./widgets/lights.js" title="三盞燈：各亮了哪幾盞？" height="520">
<script type="application/json">
{
  "asof": "截至 2026-12-30",
  "lights": { "machine": "電腦檢查過", "human": "有人看懂", "official": "主辦單位認可" },
  "cases": [
    {
      "id": "imo", "title": "2025-07 數學奧林匹亞金牌水準（Google DeepMind）",
      "lights": {
        "machine": { "on": false, "why": "這次全部用一般文字作答，沒有交給電腦檢查，由人來改考卷。" },
        "human": { "on": true, "why": "評分老師讀完，說解答清楚、精確，大部分很好懂。" },
        "official": { "on": true, "why": "由主辦單位的評分老師用和學生一樣的標準正式評分。" }
      },
      "src": "[Google DeepMind，2025-07-21](https://deepmind.google/discover/blog/advanced-version-of-gemini-with-deep-think-officially-achieves-gold-medal-standard-at-the-international-mathematical-olympiad/)"
    },
    {
      "id": "unit", "title": "2026-05 推翻 80 年的距離猜想（OpenAI）",
      "lights": {
        "machine": { "on": false, "why": "公告沒有提到電腦檢查，查不到就先不能算亮。這次靠的是公司外面的數學家逐步讀過。" },
        "human": { "on": true, "why": "這群數學家另外寫了一篇文章，解釋論證在做什麼。" }
      },
      "src": "[OpenAI，2026-05-20](https://openai.com/index/model-disproves-discrete-geometry-conjecture/)。這題沒有懸賞單位負責審查，所以只看兩盞燈"
    },
    {
      "id": "rh", "title": "2026-11 黎曼猜想（Anthropic）",
      "lights": {
        "machine": { "on": true, "why": "隔天，維護 Lean 的團隊確認題目和證明都正確。" },
        "human": { "on": false, "why": "還沒有人完全看懂。已經有兩位數學家在 AI 協助下，各寫出[六百多頁的說明](https://en.wikipedia.org/wiki/Alp%C3%B6ge%27s_proof_of_the_Riemann_hypothesis)。" },
        "official": { "on": false, "why": "懸賞的克雷數學研究所說這是歷史性的一刻，但認定要等人真正理解，還沒有發獎。" }
      },
      "src": "[ScienceDaily 刊載的數學家解說，2026-12-26](https://www.sciencedaily.com/releases/2026/12/261220235615.htm)、[Lean 團隊聲明，2026-11-21](https://leanprover-community.github.io/blog/posts/riemann-hypothesis/)、[克雷數學研究所，2026-12-23](https://www.claymath.org/news/millennium-prize-problems-update/)"
    }
  ],
  "after": "數學奧林匹亞那次，人看懂了、電腦沒檢查；黎曼猜想那次，電腦檢查過了、人還沒看懂。兩邊剛好相反。所以只問「是不是證明了」不夠，要問亮了哪幾盞。"
}
</script>

（沒有 JavaScript 時的替代內容）截至 2026-12-30：

| 事件 | 電腦檢查過 | 有人看懂 | 主辦單位認可 |
|---|---|---|---|
| 2025-07 數學奧林匹亞金牌水準 | 沒有，由人改考卷 | 有 | 有 |
| 2026-05 推翻距離猜想 | 公告沒提到，由外部數學家讀過 | 有 | 沒有主辦單位 |
| 2026-11 黎曼猜想 | 通過 | 還沒有人完全看懂 | 還沒認定 |

</ac-widget>

懸賞的克雷數學研究所怎麼說？先說這是歷史性的一刻，再提醒路還很長：

> 「從這些宣布，走到人類真正嚴謹地理解，這段路無疑會很艱辛。」
>
> 原文：“The journey from these announcements to the required state of rigorous human understanding will undoubtedly be arduous.”
>
> ——**克雷數學研究所**，2026-12-23，[官方聲明](https://www.claymath.org/news/millennium-prize-problems-update/)

## 等等，前面那支 AI 隊伍不是一題都解不出來？

沒錯。你在〈[實戰紀錄](../open-attempt/)〉看過，一支 Claude Code 隊伍忙了一個早上，一題開放問題也沒解出來。兩邊都是 AI，差在哪裡？

<ac-compare>
<ac-pane label="你我用的">

- 一般人買得到的模型
- 一個早上，用掉每週用量的 3%
- 發現不划算，主動停損

</ac-pane>
<ac-pane label="公司內部用的">

- 還沒公開的內部模型
- 水流那題：約一萬個 AI 同時跑 88 小時
- 一次試幾千題，絕大多數失敗，成功的才上新聞

</ac-pane>
</ac-compare>

所以兩件事都是真的：公司解得出百萬美元難題，你的訂閱帳號挑戰開放問題還是很可能空手而回。新聞上的成功，不能直接換算成你今天下午的成功率。看新聞，先數亮了幾盞燈；自己動手，先寫好停損點。

## 怎麼跟 AI 說：請它幫你看燈

<ac-code wrap>

```text
我看到新聞說「＿＿＿＿已經被 AI 證明了」。請幫我查到今天為止的狀態，分三項回答：
1. 電腦檢查過了嗎？是誰檢查的？
2. 有人看懂了嗎？有沒有數學家寫出別人讀得懂的說明？
3. 出題、評分或懸賞的單位認可了嗎？
每一項都附日期、連結和一句原文。查不到的寫「查不到」，不要猜。
```

</ac-code>

## 怎麼判斷能不能信

- **看日期。** 這種事每週都在變，沒寫「截至哪一天」的答案先打折。
- **看是誰說的。** 公司說自己證明了，和別人檢查後說證明了，份量不一樣。
- **三盞燈分開看。** 亮一盞就說「完全解決了」，是說得太滿；還有燈沒亮就說「都是假的」，也一樣。

## 想一想

<ac-quiz id="ai-math-story-quiz" title="看懂三盞燈">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "用一句白話說，黎曼猜想在問什麼？",
      "options": [
        "世界上最大的質數到底是多少",
        "一張地圖最少要用幾種顏色才夠",
        "質數的個數和曲線差幾個，這個差是不是永遠長得很慢"
      ],
      "answer": 2,
      "explain": "真正的個數和曲線總會差幾個。黎曼猜的是：不管數到多遠，差的個數都只會長得很慢。"
    },
    {
      "type": "single",
      "q": "新聞只寫：「某猜想的證明，已經通過電腦檢查。」內文沒有提別的。你現在能確定什麼？",
      "options": [
        "三盞燈都亮了，電腦都說對了",
        "第一盞亮了，另外兩盞還要再查",
        "一盞都沒亮，要等領到獎金才算數"
      ],
      "answer": 1,
      "explain": "電腦檢查過，是說每一步沒有跳步。有沒有人看懂、主辦單位認不認可，新聞沒寫，就要再查。"
    },
    {
      "type": "single",
      "q": "你想請 AI 查「某個難題到底解決了沒」。哪一種問法最好？",
      "options": [
        "請分成電腦檢查、有人看懂、主辦單位認可三項，各附日期和連結",
        "這題是不是已經被 AI 完全解決了？請直接回答是或不是",
        "請用一般人聽得懂的方式，介紹這個突破有多震撼"
      ],
      "answer": 0,
      "explain": "只准答「是或不是」，就把三盞燈壓成一盞。拆開來問，你才看得到還有哪一步沒完成。"
    },
    {
      "type": "single",
      "q": "公司的 AI 解出了百萬美元難題。你想用自己的訂閱帳號挑戰一題開放問題，該怎麼打算？",
      "options": [
        "同樣是 AI，多跑幾次就會解出來",
        "先等公司把所有難題解完，再來撿剩下的",
        "可以試，但先寫好停損點，因為模型和規模都差很多"
      ],
      "answer": 2,
      "explain": "公司用的是還沒公開的模型、一萬個 AI 一起跑，而且他們自己也常失敗。可以試，先想好什麼時候停。"
    }
  ]
}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="ai-math-story-hands-on" title="替一則新聞點燈">

- [ ] 在「三盞燈」把三個例子都猜完，說得出黎曼猜想為什麼只亮一盞
- [ ] 找一則「AI 解出數學難題」的新聞，用上面「請它幫你看燈」那段話去問你平常用的 AI
- [ ] 打開它附的連結，確認每盞燈都有日期和原文
- [ ] 用一句話寫下結果，開頭寫「截至某年某月某日」

</ac-checklist>

故事講到這裡，好像都是 AI 一路過關。可是每過一關之前，都有人說過「這個 AI 做不到」。那些話後來怎麼了？下一單元〈[「AI 做不到」的保存期限](../cant-do-list/)〉來對答案。
