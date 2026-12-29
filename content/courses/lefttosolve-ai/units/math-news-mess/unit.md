---
title: 熱鬧背後的亂象：下一則「AI 解出難題」怎麼讀
summary: 把找到的舊答案說成新解出來的、一次倒出 722 篇、有人擔心題目被寫弱、程式碼的名字全換成代號、功勞算誰的吵不完。看完真實的亂象，學會讀新聞的五個問題，也看清楚 Lean 擋得住什麼、擋不住什麼。
duration: 10
objectives:
  - 舉得出 AI 做數學出過哪些亂子，以及當事人各自怎麼說
  - 說得出 Lean 檢查通過保證了什麼、沒有保證什麼
  - 看到「AI 解出難題」的新聞時，會請 AI 照五個問題查一遍，再決定信多少
---

2025 年 10 月，OpenAI 一位副總裁發文說，GPT-5 替 10 題「先前未解」的數學難題找到了解答。

維護那份難題清單的數學家 Thomas Bloom 看了，趕快出來澄清：清單上寫「未解」，意思只是他自己沒看過有哪篇論文解開。GPT-5 做的，是把別人早就寫好的答案找出來。

> 「這是嚴重的誤導。」
>
> 原文：“a dramatic misrepresentation”
>
> ——**Thomas Bloom**，2025 年 10 月，[《TechCrunch》2025-10-19 報導](https://techcrunch.com/2025/10/19/openais-embarrassing-math/)

原貼文後來刪掉了。AI 沒有做錯事，能找到大家漏看的文獻也很有用，是人把找到的舊答案，說成了新解出來的。

接下來這一年，故事越來越熱鬧。

<ac-callout type="key" title="先講結論">

Lean 檢查通過，只保證一件事：**寫進去的那個題目，真的被證明了。**

題目有沒有寫對、別人看不看得懂、功勞算誰的，Lean 都不管。亂象幾乎都出在這三個地方，要靠人來問。

</ac-callout>

## 亂象一：一次倒出 722 篇

2026 年 10 月 6 日，OpenAI 一次公開 722 篇 AI 寫的手稿。隔天，公司自己稽核發現一個正負號寫錯，[撤回三篇](https://retractionwatch.com/2026/10/08/openai-withdraws-preprints-722-manuscripts-unsolved-math-problems/)，另外還修正了十四篇。同一篇報導說，大約一半的結果，公開時還沒有用電腦確認過。

> 「一次放出七百多份檔案，展現的不是學問，是力量。」
>
> 原文：“Releasing over 700 files at once is not a demonstration of scholarship, but a demonstration of power.”
>
> ——**人類數學協會**（反對這種做法的數學家團體），2026-10-07，[《Retraction Watch》報導](https://retractionwatch.com/2026/10/08/openai-withdraws-preprints-722-manuscripts-unsolved-math-problems/)

公司的說法也在前面那篇[撤回報導](https://retractionwatch.com/2026/10/08/openai-withdraws-preprints-722-manuscripts-unsolved-math-problems/)裡：歡迎檢查，發現錯誤會盡快更正；先公開，是照一個數學家顧問小組的建議。

麻煩在於，**誰來檢查**？做 AI 數學創業的王小康說，自己那個領域以前一天有十到二十篇新論文。2026 年夏天開始，大量數學家用 AI「抽卡」（借用手機遊戲的說法，一直抽到好東西為止）。結果是：

> 「現在我每天能看到五六十篇論文。」
>
> ——**王小康**，2026-12-03，[《晚點 LatePost》訪談](https://www.163.com/dy/article/LD83VN570531M1CO.html)（原文簡體）

## 亂象二：證明是對的，但還是同一題嗎？

你在〈[Lean 是什麼](../what-is-lean/)〉看過我們故意改弱的題目：檢查器照樣亮綠燈，因為它只看「寫進去的那一句」。

<ac-reveal prompt="假設有一篇論文說證明了一件大事，寫進 Lean 的卻是比較弱的一句。檢查器會亮紅燈嗎？">

不會，照樣亮綠燈。它不知道論文怎麼寫，只知道寫進去的那一句證明了沒有。

</ac-reveal>

OpenAI 那批手稿公開後，就有人提出這個擔心。負責 Mathlib（Lean 的數學定理庫）的 Johan Commelin 告訴記者，看起來有這種情況，不過他還沒有親自確認：

> 「有些寫成 Lean 的版本，證明的內容（看起來）比論文宣稱的弱。」
>
> 原文：“some of the formalizations [appear to] prove weaker statements than what's claimed in the paper.”
>
> ——**Johan Commelin**，[《Quanta》2026-10-09](https://www.quantamagazine.org/updates/transformation/cracks-appear-in-openais-wall-of-proofs/)

Commelin 說，題目有沒有翻對，沒辦法自動確認，要有懂的人去讀。2026 年 11 月，Anthropic 的 Levent Alpöge 宣布證明了黎曼猜想（質數排列的大難題），那次就有人做了這一步：Lean 的維護團隊把題目和證明分開核對，兩個都過了才發[聲明](https://leanprover-community.github.io/blog/posts/riemann-hypothesis/)。

## 亂象三：交出一份很難讀懂的證明

據[《Quanta》報導](https://www.quantamagazine.org/updates/transformation/among-a-new-set-of-huge-ai-generated-proofs-evidence-of-intentional-obfuscation/)，2026 年 12 月 7 日，Alpöge 說又證明了 41 個結果，但沒有公開證明。五天後，他把 1,450 萬行程式碼私下交給麻省理工學院的 Andrew Sutherland 檢查。

檢查通過了，可是報導說，程式碼被故意弄得更難懂：裡面的名字都換成代號，像 `w230929.v036057`。

<ac-reveal prompt="檢查通過，名字卻全是代號。你會說這份證明是對的、錯的，還是別的？">

對，但是別人讀不懂。Commelin 就說，他不擔心結果對不對，問題在做法不合一般規矩。Sutherland 說，他的理解是，這樣做是怕洩漏公司內部模型的資訊。

</ac-reveal>

也有數學家講得更直接：

> 「反科學的行為。」
>
> 原文：“anti-scientific behavior.”
>
> ——**Daniel Litt**，[《Quanta》2026-12-17](https://www.quantamagazine.org/updates/transformation/among-a-new-set-of-huge-ai-generated-proofs-evidence-of-intentional-obfuscation/)（報導說 Anthropic 沒有回覆詢問）

同一篇報導也寫了後續：12 月 16 日，Sutherland 釋出比較好讀的版本，還從裡面多找到 60 個沒人提過的定理。

這門課從頭到尾都用 Anthropic 的 Claude Code，所以更要說清楚：用誰的工具，和要不要替那家公司說好話，是兩回事。

## 亂象四：題目很接近，功勞怎麼算

〈[從塗地圖到黎曼猜想](../ai-math-story/)〉裡那道水流方程式的百萬美元難題，公布時兩邊的說法差很多。

紐約大學的 Tristan Buckmaster 和 Alpöge 也在研究同一類題目。Buckmaster 說，他把進度告訴 OpenAI 的人，三天後，對方的 Sébastien Bubeck 在電話裡說，自家模型也做出來了，還提了兩個選項，其中一個是論文不放 Alpöge 的名字。Bubeck 否認：

> 「我從來沒有要求把 Levent 從他自己的研究作者名單上拿掉。」
>
> 原文：“I never ever asked for Levent to be removed from authorship of his own work.”
>
> ——**Sébastien Bubeck**（OpenAI），2026 年 9 月，[《Decrypt》報導](https://www.yahoo.com/news/science/articles/openai-says-solved-1m-math-213834303.html)（Levent 就是 Alpöge；同一篇也寫了 Buckmaster 的說法）

<ac-reveal prompt="電話裡到底說了什麼，外人沒辦法確認。你請 AI 整理這件事，它該怎麼寫？">

寫「Buckmaster 說……，Bubeck 否認」，兩邊各附連結，再加一句「電話內容沒有第三方能確認」。同一篇報導裡，OpenAI 也說發表前沒有看過兩人的研究，這句一樣要寫進去。

挑一邊寫成真相，或是各打五十大板，都不算查證。

</ac-reveal>

## Lean 擋得住什麼，擋不住什麼

這門課一直說「Lean 讓 AI 騙不了人」。這句話沒有錯，但要講完整：

<ac-compare>
<ac-pane label="Lean 擋得住" tone="good">

- 某一步推理不成立
- 證明很長，人看到累了漏掉錯
- 用嘴巴說「顯然成立」就想跳過去

</ac-pane>
<ac-pane label="要靠人來問">

- 題目是不是大家以為的那一題
- 有沒有人看得懂、能接著用
- 是新解出來的，還是找到舊答案
- 功勞該算誰的

</ac-pane>
</ac-compare>

還有一種卡在中間：留一段「先欠著」沒證。Lean 只會警告，**不會擋下**，所以 Left to Solve 另外規定不收，你在〈[Lean 是什麼](../what-is-lean/)〉看過。

在 Left to Solve 上，題目是網站先寫好的，你只要確認 AI 沒有動到它。一旦題目和證明都由 AI 自己寫，第一件事就是回頭看題目。

## 練習：先補問哪一句？

下面四個標題是**我們編的**，用來練習。每一則都少了一個關鍵資訊，選出你最該補問的那一句。

<ac-widget src="./widgets/checkup.js" title="新聞健檢：這則少了什麼？" height="600">
<script type="application/json">
{
  "question": "你最該先補問哪一句？",
  "scenarios": [
    {
      "id": "found", "title": "「AI 一個晚上解決 8 個懸案」",
      "situation": "內文只寫：這 8 題在一個網站上都標著「未解」。",
      "options": [
        { "text": "是自己解出來的，還是找到別人早就寫過的答案？", "ok": true, "why": "網站寫「未解」，可能只是站長沒看過答案。" },
        { "text": "這是哪一家公司的 AI？是不是最新的模型？", "ok": false, "why": "可以好奇，但不管哪一家，都要先問是不是新解出來的。" },
        { "text": "這 8 題裡，哪一題最有名？", "ok": false, "why": "名氣不是重點，先確認每一題算不算解出來。" }
      ],
      "lesson": "2025 年 10 月的烏龍就是這樣來的：把找到的舊答案，說成新解出來的。"
    },
    {
      "id": "weak", "title": "「某某猜想已通過電腦檢查，百分之百正確」",
      "situation": "內文附了檢查通過的畫面，沒有說檢查的題目長什麼樣子。",
      "options": [
        { "text": "有沒有知名專家轉發這則消息？", "ok": false, "why": "有人轉發，不代表那個人核對過題目。" },
        { "text": "寫進電腦的題目，和大家說的那個猜想是同一題嗎？誰核對過？", "ok": true, "why": "電腦只保證寫進去的那一題。題目寫弱了，照樣會通過。" },
        { "text": "證明有多長？花了多久檢查？", "ok": false, "why": "可以問，但再長、再久，檢查的還是寫進去的那一題。那一題是什麼，還沒有人告訴你。" }
      ],
      "lesson": "看到「檢查通過」，下一句就問：檢查的是哪一題？"
    },
    {
      "id": "understand", "title": "「兩千萬行證明公開，數學從此改寫」",
      "situation": "檢查通過，題目也有專家核對過。內文說「目前還沒有可以閱讀的說明」。",
      "options": [
        { "text": "那就是假的吧？", "ok": false, "why": "檢查過、題目也核對過，沒有理由說它是假的。" },
        { "text": "能不能請另一個 AI 再檢查一次對錯？", "ok": false, "why": "對錯已經檢查過了。現在缺的不是再檢查，是有人看懂。" },
        { "text": "有沒有人看懂了？什麼時候會有讀得懂的版本？", "ok": true, "why": "對是對了，還要有人看懂，別人才能接著用。" }
      ],
      "lesson": "「對的」和「有人懂」是兩盞燈，不要因為一盞沒亮，就說另一盞是假的。"
    },
    {
      "id": "credit", "title": "「驚爆：甲公司偷走乙教授的研究」",
      "situation": "整篇只引用乙教授的說法。",
      "options": [
        { "text": "甲公司怎麼回應？有沒有第三方查證？", "ok": true, "why": "只有一邊的說法，就只能寫「乙教授說」，不能當成事實。" },
        { "text": "要不要馬上轉貼，讓更多人知道？", "ok": false, "why": "先別急。只聽到一邊，轉出去就很難收回來。" },
        { "text": "乙教授以前的研究可不可靠？", "ok": false, "why": "以前可靠，不代表這件事說對了，另一邊的說法還是要看。" }
      ],
      "lesson": "爭議新聞的誠實寫法是「甲說……，乙否認……」，並寫清楚哪些事還沒有人能確認。"
    }
  ]
}
</script>

（沒有 JavaScript 時的替代內容）四個編出來的標題，各自最該補問的一句：

1. 「AI 一個晚上解決 8 個懸案」：是自己解出來的，還是找到別人早就寫過的答案？
2. 「某某猜想已通過電腦檢查，百分之百正確」：寫進電腦的題目，和大家說的是同一題嗎？誰核對過？
3. 「兩千萬行證明公開」：有沒有人看懂了？什麼時候會有讀得懂的版本？
4. 「甲公司偷走乙教授的研究」：甲公司怎麼回應？有沒有第三方查證？

</ac-widget>

## 怎麼跟 AI 說：五個問題查一則新聞

<ac-code wrap>

```text
請幫我查這則新聞：「＿＿＿＿」（貼上標題或連結）。照這五題回答，每題附日期、連結和一句原文：
1. 是新解出來的，還是找到以前就有的答案？
2. 有沒有用電腦檢查？檢查的題目和新聞說的是同一題嗎？誰核對過？
3. 有沒有人看懂，寫出讀得懂的說明？
4. 有沒有撤回、更正，或別人提出的問題？
5. 有爭議的話，兩邊各怎麼說？
查不到就寫「查不到」。最後用一句話告訴我：目前能確定的是什麼。
```

</ac-code>

## 怎麼判斷能不能信

打開 AI 附的連結，用瀏覽器的「在頁面中尋找」搜尋它給的那句原文。找得到才算過，找不到就當作沒有。

五題都過了，就可以信到「目前能確定的」那一句。有幾題「查不到」也沒關係，那正好告訴你新聞少講了什麼。

要小心的是另一種：五題都答得很順，卻沒有一個連結。那就請它重查。

## 想一想

<ac-quiz id="math-news-mess-quiz" title="亂象與判斷">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "一份證明通過了 Lean 檢查。你可以確定什麼？",
      "options": [
        "寫進去的那個題目，真的被證明了",
        "論文裡宣稱的每一句話都是對的",
        "已經有數學家完全看懂了"
      ],
      "answer": 0,
      "explain": "Lean 只看寫進去的那個題目。論文說得比題目多、或還沒有人看懂，都不影響它亮綠燈。"
    },
    {
      "type": "single",
      "q": "2025 年 10 月那次 10 題的烏龍，問題出在哪裡？",
      "options": [
        "GPT-5 找到的答案全是編出來的",
        "人把找到的舊答案，說成沒人解過的新成果",
        "那 10 題其實不是數學題"
      ],
      "answer": 1,
      "explain": "答案是真的，也真的是 AI 找到的，只是早就有人寫過。所以第一個問題要問：是新解的，還是找到舊的？"
    },
    {
      "type": "single",
      "q": "你請 AI 整理一場「誰搶了誰的功勞」的爭議。哪一份整理比較能信？",
      "options": [
        "「乙教授受訪時說，甲公司偷了那份研究。附受訪連結。」",
        "「據了解，甲公司早就看過乙教授的草稿，詳情不便透露。」",
        "「乙教授說甲公司搶先；甲公司否認。電話內容沒有第三方能確認。各附連結。」"
      ],
      "answer": 2,
      "explain": "兩邊的說法都在、附得出連結，也寫明哪一部分沒人能確認。這樣你才知道哪些是事實、哪些只是一邊的說法。"
    },
    {
      "type": "multi",
      "q": "下面哪些事，Lean 檢查通過之後還是要靠人來問？（選出全部）",
      "options": [
        "寫進去的題目，是不是大家以為的那一題",
        "每一步推理有沒有跳步",
        "有沒有人看得懂、能接著用",
        "功勞該算誰的"
      ],
      "answer": [0, 2, 3],
      "explain": "有沒有跳步，正是 Lean 在管的。其他三件它不管，要靠人來問。"
    }
  ]
}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="math-news-mess-hands-on" title="健檢一則真的新聞">

- [ ] 在「新聞健檢」把四則都選完
- [ ] 找一則最近的「AI 解出難題」新聞，把五個問題貼給你平常用的 AI（找不到，就拿亂象一到四的任一件來查）
- [ ] 隨便挑兩個它附的連結打開，確認看得到那句原文
- [ ] 用一句話寫下：這則新聞目前能確定的是什麼

</ac-checklist>

## 故事先講到這裡

從一張椅子講到黎曼猜想，這一章其實只有一件事：**消息越震撼，越要問「誰說的、哪一天、還差哪一盞燈」。**

這也是整門課的事。AI 會越來越能解題，Lean 會幫你擋住錯的步驟。題目對不對、消息信不信、什麼時候該停，還是你來判斷。

這些事變得很快，這一章寫的是 2026 年 12 月 30 日為止的狀況。過幾個月再看，記得先請 AI 幫你查一次有沒有更新。
