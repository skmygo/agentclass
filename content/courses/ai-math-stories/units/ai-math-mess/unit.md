---
title: 是不是刻意爆破？還有做研究的亂象
summary: 才說 AI 做不到，題目就倒了，很像有人故意打臉。把支持和對不上的事實都排出來，再看這段時間的亂象：標題誇大、一天倒 722 篇、沒人看得懂、檢查丟給別人做、功勞吵不完，剛好卡在一個結果要走的四步裡的每一步。
duration: 13
objectives:
  - 知道「AI 公司刻意爆破難題」這個看法有哪些事實支持，哪些地方對不上
  - 知道 AI 做數學研究出過哪些亂子，各卡在一個結果要走的四步裡的哪一步，數學家在氣什麼
  - 看出這些亂子背後是同一個落差：前兩步搶著跑，後兩步接不住
---

看完前面幾個單元，你可能也有同一種感覺：怎麼每次都這麼剛好？

有人說 AI 只會撿簡單題，大題就倒了。有人說黎曼猜想要等到 2050 年，一個多月就倒了。中文網路給這種事取了一個很傳神的說法：[**爆破**](https://www.bilibili.com/video/BV1J8yezdEWQ/)。

所以是 AI 公司故意挑數學家說做不到的題目，一題一題炸給大家看嗎？

<ac-callout type="key" title="先講結論（截至 2026-12-30）">

「AI 公司刻意挑**有名的難題**來展示實力」：有很多事實支持，公司自己也承認一部分。

「AI 公司專挑**某位數學家說過的話**來打臉」：這是很多人的感覺，目前沒有找到證據。

</ac-callout>

## 支持這個看法的事實

**一、公司自己說，就是拿難題來測模型。** OpenAI 在水流方程式的公告裡寫：

> 「受到這些傳聞，以及我們內部模型表現大幅躍進的激勵，我們開始用它測試所有還沒解開的千禧年大獎難題，和其他幾個影響重大的題目。」
>
> 原文：“Inspired by these rumors and by the step change in performance of our internal model, we launched an effort to evaluate it on all open Millennium Prize problems and a few other high-impact problems.”
>
> ——**OpenAI**，2026-09-08，[官方公告](https://openai.com/index/navier-stokes-solution/)（千禧年大獎難題，就是懸賞百萬美元的那幾題）

「傳聞」是什麼？是聽說對手 Anthropic 的模型解出了大題。執行長 Sam Altman 講得很直接：

> 「我們很好奇，我們的模型能不能也做到。」
>
> 原文：“We were curious if ours could do it too.”
>
> ——**Sam Altman**，2026-09-08，[《Axios》報導](https://www.axios.com/2026/09/08/openai-math-solution-navier-stokes-credit)

**二、砸的錢不像在做功課。** Altman 後來承認，公司花在數學上的錢[超過 1 億美元](https://www.scientificamerican.com/article/who-is-levent-alpoege-the-reclusive-genius-behind-ais-math-conquest/)。同一篇報導說，美國最大的數學研究補助單位，2026 年整年投入數學大約 2 億美元。Anthropic 沒有公布自己花了多少；有數學家估算，光是夏天其中一個成果，就用掉最多 400 萬美元的運算，公司不評論。

**三、公布的時機，有人起疑。** 據《科學人》報導，Alpöge 在 11 月 16 日告訴執行長 Dario Amodei 黎曼猜想解開了，Amodei 請 Alpöge [等公司股票上市後再公布](https://www.scientificamerican.com/article/who-is-levent-alpoege-the-reclusive-genius-behind-ais-math-conquest/)。數論學家 Andrew Granville 則認為，選在那天是因為[股價剛跌](https://www.nature.com/articles/d41586-026-03812-7)。Alpöge 在聲明裡先回應了：

> 「關於時機，有一種很明顯的、憤世嫉俗的看法，但那不是真的。」
>
> 原文：“There is an obvious cynical view, to do with the timing, but it is false”
>
> ——**Levent Alpöge**（Anthropic），2026-11-20，[《Nature》報導](https://www.nature.com/articles/d41586-026-03812-7)

**四、數學界最有份量的一群人，公開批評這種做法。** 水流方程式公布三天後，25 位費爾茲獎得主聯名發表公開信：

> 「AI 公司把解數學題當成跑分，這樣的推進，對數學這門科學、對數學界都有害。」
>
> 原文：“The push by AI companies to solve mathematical problems as a benchmark is detrimental to the science of mathematics, and to the mathematical community.”
>
> ——**25 位費爾茲獎得主**，2026-09-11，[《Quanta》報導](https://www.quantamagazine.org/updates/transformation/fields-medalists-denounce-ai-companies/)（幾天內超過 7,400 位研究者連署，陶哲軒也簽了）

做 AI 數學創業的王小康，用一句話翻成白話：

> 「AI 公司為什麼這麼喜歡做數學？因為它需要用一個結果來驗證它的模型是現在最厲害的……所以這是一個非常好的營銷的東西。」
>
> ——**王小康**，2026-12-03，[《晚點 LatePost》訪談](https://www.163.com/dy/article/LD83VN570531M1CO.html)

## 對不上的地方

最像「打臉」的例子，是陶哲軒。9 月 3 日，陶哲軒[發文](https://mathstodon.xyz/@tao/117207849921390904)擔心 AI 直接給出水流方程式的答案。五天後，OpenAI 宣布解出來了。

可是照 OpenAI 的說法，他們 **9 月 1 日**就開工了，比那篇文章早兩天。

黎曼猜想也一樣。Anthropic 早在 8 月就[讓 Claude 試過](https://www.anthropic.com/research/riemann-zeta)，那次沒成功；[10 月初又動工](https://officechai.com/ai/terence-tao-had-a-month-ago-that-ai-could-solve-riemann-hypothesis-only-by-2050/)。陶哲軒說「2050 年」（第二單元開頭那句），是 10 月中的事。

所以比較站得住的說法是：公司本來就盯著最有名的那幾題，數學家本來也最常拿那幾題舉例。兩邊看著同一座山，自然常常撞在一起。至於有沒有人心裡偷偷想著「看我打臉你」，外人沒辦法知道。

## 不管是不是故意，速度本身就出事

刻意也好，碰巧也好，答案一下子來得又多又快，原本的流程接不住。還記得第一單元那四步嗎？宣布、電腦檢查、有人讀懂、數學界認定。下面五種亂象，剛好每一步都卡過：

| 亂象 | 卡在哪一步 |
|---|---|
| 一、標題比結果大 | 宣布：說的比做到的多 |
| 二、論文一車一車倒出來 | 電腦檢查：還沒查完就公開 |
| 三、證明是對的，但沒有人看得懂 | 有人讀懂：電腦說對，人讀不下去 |
| 四、公司放煙火，數學家掃地 | 有人讀懂：讀的工作丟給別人 |
| 五、功勞算誰的 | 數學界認定：算誰做的 |

## 亂象一：標題比結果大

**卡在第一步，宣布**。說出來的，比做到的多。

2025 年 10 月，OpenAI 一位副總裁發文說，GPT-5 替 10 題「先前未解」的難題找到了解答。維護那份題庫的 Thomas Bloom 趕快出來澄清：GPT-5 找到的，是別人早就寫好的論文。

> 「這是嚴重的誤導。」
>
> 原文：“a dramatic misrepresentation”
>
> ——**Thomas Bloom**，2025-10，[《TechCrunch》報導](https://techcrunch.com/2025/10/19/openais-embarrassing-math/)（原貼文後來刪掉了）

一年後的楊－米爾斯也很容易看錯。名字就掛在百萬美元的清單上，但 OpenAI 公布的只有前半，後半叫「質量間隙」，要證明這種理論裡最輕的粒子也有重量、不會輕到是零，[還是沒有人解開](https://ncatlab.org/nlab/files/YM-Mass-Gap-Status_2026-11-30.pdf)。

## 亂象二：論文一車一車倒出來

**卡在第二步，電腦檢查**。宣布得太快，還沒查完就公開。

2026 年 10 月 6 日，OpenAI 一天公開 722 篇手稿。隔天[撤回三篇、修正十四篇](https://retractionwatch.com/2026/10/08/openai-withdraws-preprints-722-manuscripts-unsolved-math-problems/)，起因是一個正負號寫錯。公布時，大約一半還沒有用電腦確認過。

> 「一次放出七百多份檔案，展現的不是學問，是力量。」
>
> 原文：“Releasing over 700 files at once is not a demonstration of scholarship, but a demonstration of power.”
>
> ——**人類數學協會**（反對這種做法的數學家團體），2026-10-07，[《Retraction Watch》報導](https://retractionwatch.com/2026/10/08/openai-withdraws-preprints-722-manuscripts-unsolved-math-problems/)

不只公司。數學家自己也在「抽卡」：把題目丟給 AI，一直抽，抽到好東西為止。钰子一很老實：

> 「這兩個月的時候，我得到了大量大量的數學論文。最開始還有點興奮，後來就完全無感了，我感覺這些都是垃圾。當然你要是放在前 AI 時代看的話呢，每一篇論文都非常的好。」
>
> ——**钰子一**（B 站），2026-11-30 上傳，[直播錄影 1:30:39](https://www.bilibili.com/video/BV1uM1QzZEPU?t=5439)

王小康說，自己那個領域以前一天有十到二十篇新論文，現在五六十篇。對期刊來說，「這其實相當於一個 DDoS 攻擊」，也就是用大量垃圾流量把網站塞爆的那種攻擊。

## 亂象三：證明是對的，但沒有人看得懂

**卡在第三步，有人讀懂**。電腦檢查過了，人卻讀不下去。

12 月 7 日，Anthropic 的 Alpöge 說又證明了 41 個結果，但沒有公開證明。後來交給麻省理工學院檢查的 1,450 萬行程式碼，名字全被換成代號，像 `w230929.v036057`。

檢查結果：是對的。可是滿篇代號，誰讀得下去？

> 「反科學的行為。」
>
> 原文：“anti-scientific behavior.”
>
> ——**Daniel Litt**（多倫多大學），[《Quanta》2026-12-17](https://www.quantamagazine.org/updates/transformation/among-a-new-set-of-huge-ai-generated-proofs-evidence-of-intentional-obfuscation/)（報導說 Anthropic 沒有回覆詢問；負責檢查的 Andrew Sutherland 說，自己的理解是怕洩漏內部模型的資訊，幾天後釋出了比較好讀的版本）

順帶一提，〈[AI 形式化驗證入門班](../../lefttosolve-ai/)〉那門課從頭到尾用的都是 Anthropic 的 Claude Code。用誰的工具，和要不要替那家公司說好話，是兩回事。

## 亂象四：公司放煙火，數學家掃地

**也卡在第三步，但問題換成：誰來讀？**

證明丟出來了，誰來檢查？**漫士沉思錄**替數學家算了這筆帳：

> 「OpenAI 這樣直接把一大坨自己也沒有完全檢查清楚的證明放在網上，數學家們審閱論文純粹就是幫 OpenAI 免費打工，自己是錢也撈不著，名也得不到。」
>
> ——**漫士沉思錄**（B 站），2026-11-02，[影片 12:39](https://www.bilibili.com/video/BV17C4P6CE5f?t=759)

771 人連署、反對加州理工學院 AI 數學競賽的公開信，說的是同一件事：這些工作「沒有報酬、沒有功勞、也沒有人感謝」（[“uncompensated, uncredited, and unacknowledged”](https://thenextweb.com/news/openai-withdraws-caltech-mathathon-slop-mathematics-fields-medallists)）。

王小康的版本最有畫面：

> 「它就好比一個吵鬧的孩子，突然進來，把家裡的一切東西都打碎了……他出去跟所有人說，我多厲害。」
>
> ——**王小康**，2026-12-03，[《晚點 LatePost》訪談](https://www.163.com/dy/article/LD83VN570531M1CO.html)

陶哲軒則說，題目的答案對公司只是訓練模型的副產品，「你甚至可以說是『有毒廢料』」，最後得有人想辦法處理（[2026-10-21 訪談中文整理稿](https://www.36kr.com/p/4034906705253249)）。

## 亂象五：功勞算誰的

**卡在第四步，數學界認定**。認定的不只是對不對，還有算誰做的。

水流方程式公布前幾個小時，紐約大學的 Tristan Buckmaster 先發了聲明：自己和 Alpöge 研究同一類題目快一年，把進度告訴 OpenAI 的人，三天後對方在電話裡說，自家模型也做出來了，還提議論文不要放 Alpöge 的名字。

OpenAI 的 Sébastien Bubeck 否認：

> 「我從來沒有要求把 Levent 從他自己的研究作者名單上拿掉。」
>
> 原文：“I never ever asked for Levent to be removed from authorship of his own work.”
>
> ——**Sébastien Bubeck**（OpenAI），2026-09，[《Decrypt》報導](https://www.yahoo.com/news/science/articles/openai-says-solved-1m-math-213834303.html)（Levent 就是 Alpöge）

電話裡到底說了什麼，外人沒辦法確認。OpenAI 說，發表前沒有看過兩人的研究，但也承認「不能排除」：兩人用過 OpenAI 的產品，去掉身分的使用資料可能幫模型變強（[《Axios》報導](https://www.axios.com/2026/09/08/openai-math-solution-navier-stokes-credit)）。

## 也有人覺得，是大家搞錯重點

Jacob Tsimerman 是費爾茲獎得主，2026 年 7 月加入 OpenAI。大家吵得最兇的時候，Tsimerman 說：

> 「AI 已經解開了一道千禧年大獎難題，我不覺得這件事有達到它該有的效果，至少沒有讓大家明白 AI 有多大的能力。」
>
> 原文：“AI has solved a Millennium [Prize] Problem, and I don't think it's had the kind of effect of at least informing people of AI's capabilities that it's meant to have had.”
>
> ——**Jacob Tsimerman**，2026-09-17，[《Live Science》報導](https://www.livescience.com/physics-mathematics/mathematics/predatory-behavior-elite-mathematicians-clash-over-openais-solution-to-million-dollar-math-problem)

罵 Anthropic「反科學」的 Daniel Litt，10 月看到 OpenAI 那 722 篇時說的是「這對數學是件很棒的事」（[“this is great for mathematics”](https://tech.yahoo.com/ai/chatgpt/articles/openai-publishes-solutions-more-370-194706907.html)）。喜歡結果、討厭做法，可以是同一個人。

## 故事說到這裡

2024 年夏天，AI 還在為 9.11 和 9.9 傷腦筋。兩年四個月後，四步裡的前兩步，宣布和電腦檢查，AI 跑得比誰都快；數學家說過的「AI 做不到」，一句接一句過期。

後兩步卻還是一樣慢。有人讀懂，要有人一行一行讀，也要有人從新手練起；數學界認定，要時間，也要先吵清楚功勞算誰的。第二單元沒過期的擔心、第三單元最後那幾句「我一定要懂」「還需要有人看懂」，說的都是這一段。這一單元的五種亂象，也是同一個落差造成的：前兩步搶著跑，後兩步接不住。

現在輪到我們傷腦筋了：答案一箱一箱送來，看得懂的人卻沒有變多。

懸賞那幾道難題的克雷數學研究所，在 2026 年最後幾天寫了這句話：

> 「從這些宣布，走到人類真正嚴謹地理解，這段路無疑會很艱辛。」
>
> 原文：“The journey from these announcements to the required state of rigorous human understanding will undoubtedly be arduous.”
>
> ——**克雷數學研究所**，2026-12-23，[官方聲明](https://www.claymath.org/news/millennium-prize-problems-update/)

題目可以被爆破，看懂還是要一步一步走。

## 三題小測驗

最後三題，不考日期和人名，只考你能不能用這把尺去量一件事。每一題答完，都會逐一說明每個選項為什麼對、為什麼錯。

<ac-quiz id="ai-math-mess-quiz">
<script type="application/json">
{
  "questions": [
    {
      "type": "single",
      "q": "有人說：「那家 AI 公司是看到某位數學家說『AI 做不到』，才故意去解那一題。」照〈對不上的地方〉那一節，要判斷這句話站不站得住，最該先查哪一件事？",
      "options": [
        "那一題有不有名",
        "公司開始做那一題，是在那句話之前還是之後",
        "那位數學家有不有名",
        "公司宣布得快不快"
      ],
      "answer": 1,
      "hint": "那一節拿陶哲軒的兩個例子來對，對的是哪一種資料？",
      "explain": "**A 不對**：公司本來就盯著最有名的那幾題，數學家也最常拿那幾題舉例。題目有名，只說明兩邊看著同一座山。\n**B 對**：課文就是這樣查的。照 OpenAI 的說法，9 月 1 日就開工，比陶哲軒 9 月 3 日的文章早兩天；Anthropic 8 月就試過黎曼猜想，陶哲軒說「2050 年」是 10 月中。先動工、後有那句話，就說不上是看到那句話才去做的。\n**C 不對**：說話的人有名，那句話容易被注意，不代表公司是衝著他來。\n**D 不對**：宣布得快，也可能只是本來就在做。要看的是什麼時候開始做。"
    },
    {
      "type": "single",
      "q": "下面四件事，哪一件卡在第一步「宣布」？",
      "options": [
        "證明通過了電腦檢查，但裡面的名字全換成代號，數學家讀不下去",
        "一天公開幾百篇手稿，公布時有一半還沒用電腦確認過",
        "新聞稿寫「解開整道百萬美元難題」，其實只做出前半題",
        "兩邊各說各話，吵這份成果該掛誰的名字"
      ],
      "answer": 2,
      "hint": "先替每一件事找出它出狀況的環節，再看哪一件發生在對外說「解出來了」的時候。",
      "explain": "**A 不對**：電腦說對、人讀不下去，卡在第三步有人讀懂，像亂象三。\n**B 不對**：還沒查完就公開，卡在第二步電腦檢查，像亂象二。\n**C 對**：說出來的比做到的多，就是亂象一「標題比結果大」，卡在第一步宣布。亂象一的例子：OpenAI 一位副總裁說 GPT-5 替 10 題「先前未解」的難題找到解答，其實找到的是別人早就寫好的論文。\n**D 不對**：算誰做的，卡在第四步數學界認定，像亂象五。認定的不只是對不對，還有功勞。"
    },
    {
      "type": "single",
      "q": "故事最後說：「答案一箱一箱送來，看得懂的人卻沒有變多。」照整門課的主線，現在真正卡住的是什麼？",
      "options": [
        "AI 交答案還不夠快",
        "電腦檢查跟不上",
        "一行一行讀懂、再讓大家認定，要花的人和時間"
      ],
      "answer": 2,
      "hint": "四步裡，哪兩步 AI 跑得飛快，哪兩步還是要靠人？",
      "explain": "**A 不對**：交答案是前兩步，AI 已經跑得比誰都快。再快，只會讓答案和看懂之間的落差更大。\n**B 不對**：電腦檢查也是前兩步之一。第一單元說過，黎曼猜想的證明，各地的人用電腦重新檢查，48 小時內就通過了。\n**C 對**：後兩步，有人讀懂、數學界認定，靠的都是人。克雷數學研究所的聲明也說，從宣布走到人類真正嚴謹地理解，這段路會很艱辛。"
    }
  ]
}
</script>
</ac-quiz>
