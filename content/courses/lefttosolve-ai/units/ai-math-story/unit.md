---
title: 從塗地圖到黎曼猜想：AI 數學五十年
summary: 1976 年電腦幫忙數地圖，2026 年 AI 交出黎曼猜想的證明。用一條時間軸看懂這五十年，再用三盞燈分清楚「電腦檢查過」「有人看懂」「獎頒了」是三件不同的事。
duration: 10
objectives:
  - 照時間說出 AI 在數學裡從「幫忙數」走到「自己找證明」的大概過程
  - 用一句白話說出黎曼猜想在問什麼、為什麼有名
  - 看到「某某難題被 AI 證明了」時，分得出是電腦檢查過、有人看懂，還是主辦單位認可
---

2026 年 8 月，AI 公司 Anthropic 有位同事，數學不是專長，卻出了一道很過分的題目給還沒公開的 Claude：去挑戰黎曼猜想。

Claude 試了 650 個點子，全部失敗。這位同事沒幫上數學的忙，只是一直打氣：「繼續」「相信自己」。最後黎曼猜想還是沒解開，只順手推進了一個相關的小問題。[公司的文章](https://www.anthropic.com/research/riemann-zeta)老實寫著：沒成功。

三個多月後，同一家公司的數學家宣布：證出來了。

<ac-callout type="key" title="先講結論（截至 2026-12-30）">

黎曼猜想的 AI 證明，**電腦檢查已經通過**，維護 Lean 的團隊也確認題目沒有寫錯。

但是**還沒有人完全看懂**，懸賞 100 萬美元的單位也**還沒認定**。這三件事要分開看。

</ac-callout>

## 五十年，一條線

<ac-timeline title="從幫忙數，到自己找證明" layout="vertical">

<script type="application/json">
{
  "items": [
    { "time": "1976", "group": "電腦幫忙數", "title": "四色定理", "text": "任何地圖只要四種顏色，相鄰的地區就不會同色。兩位數學家把它拆成一千多種情況，讓電腦[跑了一千多個小時](https://en.wikipedia.org/wiki/Four_color_theorem)逐一檢查。當時不是每個數學家都服氣：人沒辦法用手算一遍，這算證明嗎？", "color": 1 },
    { "time": "2024-07", "group": "AI 會考試", "title": "數學奧林匹亞，銀牌水準", "text": "這是給高中生的國際數學比賽。Google DeepMind 的 AI [六題解出四題](https://deepmind.google/discover/blog/ai-solves-imo-problems-at-silver-medal-level/)，不過有的題目想了三天，題目也要先由人翻譯給它。", "color": 2 },
    { "time": "2025-07", "group": "AI 會考試", "title": "隔一年，金牌水準", "text": "六題解出五題，[直接讀一般文字的題目](https://deepmind.google/discover/blog/advanced-version-of-gemini-with-deep-think-officially-achieves-gold-medal-standard-at-the-international-mathematical-olympiad/)，在比賽時間內寫完。", "color": 2 },
    { "time": "2026-05", "group": "AI 做研究", "title": "推翻一個 80 年的猜想", "text": "平面上擺很多點，最多能有幾對剛好距離 1？大家相信的答案，被 [OpenAI 的內部模型推翻](https://openai.com/index/model-disproves-discrete-geometry-conjecture/)。這次不是考試題，是沒有人知道答案的問題。", "color": 3 },
    { "time": "2026-09", "group": "AI 做研究", "title": "百萬美元難題：水流方程式", "text": "水流的方程式會不會算到「爆掉」？[OpenAI 宣布解決](https://openai.com/index/navier-stokes-solution/)，約一萬個 AI 同時分工，花了 88 小時。懸賞單位說這題[「看來已經解決」](https://www.claymath.org/news/navier-stokes-announcement/)，審查照規矩慢慢來。", "color": 3 },
    { "time": "2026-10", "group": "AI 做研究", "title": "一次公開 722 篇手稿", "text": "OpenAI 說解開三百多個問題。媒體同時寫了另一半：[試了大約 4,000 題，絕大多數失敗](https://www.quantamagazine.org/updates/transformation/deluge-of-377-openai-proofs-bewilders-the-math-world/)。", "color": 3 },
    { "time": "2026-11-20", "group": "AI 做研究", "title": "黎曼猜想", "text": "Anthropic 的數學家 Levent Alpöge 說，他和 Claude 一起[找到了證明](https://www.scientificamerican.com/article/anthropic-mathematician-claims-to-prove-riemann-hypothesis-most-famous-problem-in-all-of-math/)。這題掛了 167 年。", "color": 4, "highlight": true, "tag": "最有名的一題" },
    { "time": "2026-12-19", "group": "AI 做研究", "title": "又一題百萬美元難題", "text": "OpenAI 宣布證明「BSD 猜想」，問的是某一類曲線上有多少特別的點。[報導](https://www.quantamagazine.org/updates/transformation/openai-claims-another-millennium-prize-problem/)說，電腦檢查過了，專家還沒有時間細讀。", "color": 3 }
  ]
}
</script>

</ac-timeline>

注意看每一段的小標題：從「幫忙數」到「會考試」花了快五十年，從「會考試」到「做研究」不到兩年。數學家覺得暈，不是沒有道理。

## 黎曼猜想到底在問什麼

先認識一個角色：**質數**，只能被 1 和自己整除的數，像 2、3、5、7、11。它們出現得很沒規律，有時候兩個靠在一起，有時候隔很遠才來一個。

1859 年，德國數學家黎曼猜：一個一個看很亂，但是從遠處看，質數的個數會緊緊貼著一條平滑的曲線，差距永遠不會失控。這就是黎曼猜想的白話版。

按按看，把鏡頭拉遠：

<ac-widget src="./widgets/primes.js" title="把鏡頭拉遠，看質數怎麼貼著曲線" height="430">

（沒有 JavaScript 時的替代內容）階梯是真正的質數個數，曲線是事先算好的預估：

| 數到多少 | 真正有幾個質數 | 曲線預估 |
|---|---|---|
| 50 | 15 | 17 |
| 500 | 95 | 101 |
| 5,000 | 669 | 683 |
| 50,000 | 5,133 | 5,166 |

數得越遠，兩條線看起來越像同一條。

</ac-widget>

看到「很貼」不等於證明。電腦可以一直數下去，但永遠數不完；要說「**不管數到多遠都不會失控**」，就需要證明。這和你在〈[實戰紀錄](../open-attempt/)〉看到的是同一件事：數值上一直都對，還不算證明。

它有名，是因為很多別的數學都蓋在它上面。[有幾百篇論文](https://the-decoder.com/hours-after-anthropic-claims-a-claude-proof-of-the-riemann-hypothesis-stanford-releases-an-all-human-competing-draft/)開頭都寫著「假設黎曼猜想成立」。它一旦成立，那些論文就一起成立。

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
        "machine": { "on": false, "why": "公告沒有提到電腦檢查，靠的是公司外面的數學家逐步讀過。" },
        "human": { "on": true, "why": "這群數學家另外寫了一篇文章，解釋論證在做什麼。" }
      },
      "src": "[OpenAI，2026-05-20](https://openai.com/index/model-disproves-discrete-geometry-conjecture/)。這題沒有懸賞單位負責審查，所以只看兩盞燈"
    },
    {
      "id": "rh", "title": "2026-11 黎曼猜想（Anthropic）",
      "lights": {
        "machine": { "on": true, "why": "隔天，維護 Lean 的團隊確認題目和證明都正確。" },
        "human": { "on": false, "why": "還沒有人完全看懂。已經有數學家請 AI 幫忙，寫出六百多頁的說明，大家還在消化。" },
        "official": { "on": false, "why": "懸賞的克雷數學研究所說這是歷史性的一刻，但認定要等人真正理解，還沒有發獎。" }
      },
      "src": "[ScienceDaily 刊載的數學家解說，2026-12-26](https://www.sciencedaily.com/releases/2026/12/261220235615.htm)、[Lean 團隊聲明，2026-11-21](https://leanprover-community.github.io/blog/posts/riemann-hypothesis/)、[克雷數學研究所，2026-12-23](https://www.claymath.org/news/millennium-prize-problems-update/)"
    }
  ],
  "after": "第一個和第三個剛好相反：考試那次，人看懂了、電腦沒檢查；黎曼猜想，電腦檢查過了、人還沒看懂。所以只問「是不是證明了」不夠，要問亮了哪幾盞。"
}
</script>

（沒有 JavaScript 時的替代內容）截至 2026-12-30：

| 事件 | 電腦檢查過 | 有人看懂 | 主辦單位認可 |
|---|---|---|---|
| 2025-07 數學奧林匹亞金牌水準 | 沒有，由人改考卷 | 有 | 有 |
| 2026-05 推翻距離猜想 | 公告沒提到，由外部數學家讀過 | 有 | 沒有主辦單位 |
| 2026-11 黎曼猜想 | 通過 | 還沒有人完全看懂 | 還沒認定 |

</ac-widget>

懸賞的克雷數學研究所怎麼說？先祝賀，再提醒路還很長：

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

所以兩件事都是真的：公司解得出百萬美元難題，你的訂閱帳號挑戰開放問題還是很可能空手而回。新聞上的成功，不能直接換算成你今天下午的成功率。

## 怎麼跟 AI 說：請它幫你看燈

```text
我看到新聞說「＿＿＿＿已經被 AI 證明了」。請幫我查到今天為止的狀態，分三項回答：
1. 電腦檢查過了嗎？是誰檢查的？
2. 有人看懂了嗎？有沒有數學家寫出別人讀得懂的說明？
3. 出題、評分或懸賞的單位認可了嗎？
每一項都附日期、連結和一句原文。查不到的寫「查不到」，不要猜。
```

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
        "質數看起來很亂，但它們的個數是不是永遠緊貼著一條平滑的曲線",
        "一張地圖最少要用幾種顏色",
        "世界上最大的質數是多少"
      ],
      "answer": 0,
      "explain": "一個一個看很亂，從遠處看很整齊。黎曼猜的是「不管看多遠，差距都不會失控」。"
    },
    {
      "type": "single",
      "q": "朋友說：「黎曼猜想的證明通過電腦檢查了，所以數學家都看懂了。」哪裡不對？",
      "options": [
        "電腦檢查一定會出錯，所以不能信",
        "電腦檢查過，是說每一步沒有跳步；有沒有人看懂，是另一盞燈",
        "沒有不對，電腦檢查過就等於有人看懂"
      ],
      "answer": 1,
      "explain": "檢查器只管每一步合不合規則，不會把道理講給你聽。黎曼猜想就是第一盞亮、第二盞還沒亮。"
    },
    {
      "type": "single",
      "q": "你想請 AI 查「某個難題到底解決了沒」。哪一種問法最好？",
      "options": [
        "這題是不是已經被 AI 完全解決了？回答是或不是",
        "請用最震撼的方式介紹這個突破",
        "請分成電腦檢查、有人看懂、主辦單位認可三項，各附日期和連結"
      ],
      "answer": 2,
      "explain": "只准答「是或不是」，就把三盞燈壓成一盞。拆開來問，你才看得到還有哪一步沒完成。"
    },
    {
      "type": "single",
      "q": "公司的 AI 解出了百萬美元難題，你用自己的訂閱帳號去挑戰開放問題，該怎麼期待？",
      "options": [
        "同樣是 AI，應該很快也能解出來",
        "可以試，但很可能解不出來：公司用的是內部模型和大得多的規模，而且他們自己也常失敗",
        "完全不可能，不用試"
      ],
      "answer": 1,
      "explain": "模型不同、規模不同，新聞也多半只看得到成功的那幾題。可以試，先寫好停損點。"
    }
  ]
}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="ai-math-story-hands-on" title="替一則新聞點燈">

- [ ] 在「三盞燈」把三個例子都猜完，說得出黎曼猜想為什麼只亮一盞
- [ ] 找一則「AI 解出數學難題」的新聞，把那段話貼給你平常用的 AI
- [ ] 打開它附的連結，確認每盞燈都有日期和原文
- [ ] 用一句話寫下結果，開頭寫「截至某年某月某日」

</ac-checklist>

故事講到這裡，好像都是 AI 一路過關。可是每過一關之前，都有人說過「這個 AI 做不到」。那些話後來怎麼了？下一單元〈[「AI 做不到」的保存期限](../cant-do-list/)〉來對答案。
