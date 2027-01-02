---
title: "看懂 KV Cache"
summary: "快取＝存會被重複讀的東西。看懂注意力怎麼算，就知道為什麼只存 K、V 不存 Q，也知道為什麼開頭多一行時間戳，後面幾千字的前綴就全部作廢。"
legacy_lab:
  path: content/local-llm/kv-cache/lesson.py
  kind: browser
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 local-llm/kv-cache（tag legacy-2026-12-10）轉換而來。 -->

上一課你調 temperature、top-p，看模型怎麼從一排候選字裡挑一個。這一課往回追一步：那排候選是**怎麼算出來的**——以及為什麼句子越長，每多寫一個字就越貴。下面是同一句話生成兩次，上排沒有快取、下排有。按下去看看紅色的部分：

<ac-legacy>
<div class="hero-demo" id="kv-demo">
  <div class="lane">
    <div class="lane-name">沒有 KV CACHE</div>
    <div class="cells" id="kv-lane-a"></div>
    <div class="cost" id="kv-cost-a"></div>
  </div>
  <div class="lane">
    <div class="lane-name">有 KV CACHE</div>
    <div class="cells" id="kv-lane-b"></div>
    <div class="cost" id="kv-cost-b"></div>
  </div>
  <div class="ctrl">
    <button id="kv-step">生成下一個字</button>
    <button id="kv-auto" class="ghost">自動播放</button>
    <button id="kv-reset" class="ghost">重來</button>
  </div>
  <div class="verdict" id="kv-verdict"></div>
</div>
</ac-legacy>

<ac-callout type="note">

實驗場是一份真的 Python notebook，按上方「實驗場」區塊的按鈕在 molab 開啟，登入後按 Fork 就能執行。每個實驗都有滑桿與選項可以拉，拉完立刻重算——這是你的沙盒，盡量玩。

</ac-callout>

## 01 · Prefill 讀題，Decode 寫答案

模型回答問題其實分兩步，而且這兩步的個性完全相反。

<strong>Prefill（讀題）</strong>把你輸入的整段提示詞**一次全部**讀進去。所有 token 的 K、V 在同一次矩陣乘法裡算完，位置之間沒有先後依賴——這一步平行度高、跑得快。

<strong>Decode（寫答案）</strong>一次只生一個字，生完再生下一個。沒得平行：下一個字要看前面所有字。這裡就是 KV Cache 要解決的戰場。

實驗場的第一張圖把每一步的兩種工作量畫在一起：<b style="color:var(--c1)">藍柱</b>是這一步要算幾個 token 的 K/V，<b style="color:var(--c2)">橘柱</b>是這一步要讀多少格快取。Decode 的藍柱永遠是 1，橘柱卻一路長高——<strong>每生一個字，都要把整個快取從記憶體讀一遍，只換來一個 token 的計算量。</strong>算力大量閒著，卡住的是記憶體頻寬。

<ac-callout type="note">

這個「算力閒著等記憶體」的怪現象先記著。第 6 課的投機解碼會回來收割它。

</ac-callout>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/kv-cache/lesson.py" target="_blank" rel="noopener">到實驗場拉生成長度，看兩根柱子背道而馳</a>

## 02 · Q、K、V：一次圖書館找書

每個字都會產生三個向量。用找書比喻最好懂：

<ac-legacy>
<div class="roles">
  <div class="role q">
    <b>Q（Query）查詢 —— 「我想找什麼？」</b>
    <p>當下這個新字提出的問題。像你走進圖書館時腦中那句「我要找講快取的書」。</p>
  </div>
  <div class="role">
    <b>K（Key）索引 —— 「我是講什麼的？」</b>
    <p>每個字的標籤，像書背上的書名。拿 Q 跟它比對，越相關的越受關注。</p>
  </div>
  <div class="role">
    <b>V（Value）內容 —— 「我實際攜帶的資訊」</b>
    <p>書的內文。比對完之後，按相關度把 V 加權取出來，就是這一步的輸出。</p>
  </div>
</div>
</ac-legacy>

流程一句話：<strong>新字的 Q × 前面所有字的 K（算相關度）→ 按相關度加權取出所有字的 V → 得到下一個字。</strong>

看清楚誰是誰的：<b style="color:var(--c2)">Q 只有一個，是「當下這個新字」的</b>；<b style="color:var(--c1)">K 和 V 是「前面每一個字」的</b>，是被查的那張表。實驗場的第二張圖是真的算出來的一組權重（加起來剛好是 1）——往前拉那個下拉選單，你會看到權重的長度跟著變短：新字只看得到自己和前面的字。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/kv-cache/lesson.py" target="_blank" rel="noopener">到實驗場看「查表」長什麼樣</a>

## 03 · 沒有快取：每寫一個字，前面全部重算一遍

K、V 如果不存起來，會發生什麼事？生第 1 個字，要算前面 4 個字的 K、V；生第 2 個字，前面變 5 個字，**再算一次**；生第 3 個字，前面 6 個字，**又算一次**。「今天天氣」的 K、V 在第一輪就算過了，結果每一輪都陪跑。

這不是多做一點——**總計算量隨長度平方成長**。實驗場的第三張圖把兩條線畫在一起：有快取是一條幾乎貼著地板的直線，沒快取是一條翹起來的曲線。預設值（提示 200 字、生成 300 字）之下，沒快取要算 **105,350** 個 token 的 K/V，有快取只要 **500** 個——<b class="cut">多做了 211 倍的工</b>。

把生成長度再拉長一格，紅線的成長速度就明顯不一樣。那是平方項在動。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/kv-cache/lesson.py" target="_blank" rel="noopener">到實驗場拉長度，看紅線把綠線甩開</a>

## 04 · 算過的存起來，答案一模一樣

KV Cache 做的事簡單得有點無趣：Prefill 算好的 K、V 放進顯示卡記憶體裡的一張表，Decode 每一步只做四件事——

1. 只為新字算出它的 <b style="color:var(--c2)">Q</b>（和它自己的 K、V）
2. 拿 Q 去跟快取裡**所有舊的 K** 比對相關度
3. 按相關度加權取用快取裡的 <b style="color:var(--c1)">V</b>，得到輸出
4. 把新字的 K、V 也塞進快取，留給下一步用

重要的是：<strong>快取不是近似、不是壓縮、不會掉品質。</strong>實驗場裡那格真的跑了兩遍——一遍每步重算整串（合計 12 格），一遍只算新字其餘查表（合計 5 格）——然後比對兩邊的輸出向量：<b style="color:var(--c3)">完全相同</b>，最大差距在 1e-16 這個量級，那是浮點數的捨入誤差，不是演算法的差別。

## 那為什麼只存 K、V，不存 Q？

答案不在 Q 有什麼特別，而在**誰會被重複讀**。實驗場的第四張圖統計整趟生成裡每個 token 被讀取的次數：

- <b style="color:var(--c2)">Q</b>：每個 token 都是 **1**。問完、答案拿到，這一步就結束了。之後生成任何新字，都是新字自己重新提問，永遠不會回頭用舊的 Q。
- <b style="color:var(--c1)">K、V</b>：堆得老高。生第 10 個字要查它們、第 100 個字還是要查它們——只要對話繼續，就一直被用到。

一句話收尾：<strong>快取的意義是「存會被重複讀取的東西」。</strong>這條原則到這裡就講完了，剩下兩節都是它的推論。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/kv-cache/lesson.py" target="_blank" rel="noopener">到實驗場驗證「有快取＝沒快取」</a>

## 05 · Prefix Caching：同一個技術，換一個範圍

到目前為止講的 KV Cache，範圍都在**同一次請求之內**：Decode 每生一個字，重用這次對話前面算好的 K、V；請求結束，快取通常就丟掉。

**Prefix Caching** 就是把它延伸到**跨請求、跨使用者**：算好的 K、V 留著，下一個請求如果開頭（前綴）一模一樣，這段的 Prefill 直接跳過。典型場景是所有人共用同一份系統提示詞。

但它有一個硬條件：<strong>只有「從第一個 token 開始、完全相同」的前綴才能重用。</strong>為什麼看起來一樣的字不能搬？實驗場的第五張圖用兩段話驗證：

- 「你好，天氣如何」對上「你好，明天天氣如何」：<b style="color:var(--c3)">前 3 格的 K 差 0.0%</b>——逐位元完全相同，這幾格的 Prefill 可以整段跳過。第 4 格起就衝到 <b class="cut">70–125%</b>，一個字都救不回來。
- <strong>理由 1：位置不同。</strong>同一段話原封不動往後移 2 格，K 就差了 <strong>23%</strong>。前文一模一樣，只是位置變了——位置編碼在算 K 之前就混進去了。
- <strong>理由 2：前文不同。</strong>換一段不同開頭的前文，再看同一個「天」字，K 差 <strong>99%</strong>。模型有很多層，深層的 K、V 是「看過前面所有字」之後才算出來的。

所以「天氣如何」這四個字，在兩個開頭不同的請求裡是**兩組不同的 K、V**。看起來一樣，搬過去就會算錯。

<ac-callout type="note">

這也是為什麼 Prefix Caching 的效果完全由**命中率**決定：省下的比例就是重複前綴的比例。9 成前綴相同，Prefill 接近 10 倍；只有 2 成相同，大概 1.25 倍。而且是 token 級精確比對——開頭多一個空格、多一行時間戳，後面幾千字的共用前綴就全部作廢。

</ac-callout>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/kv-cache/lesson.py" target="_blank" rel="noopener">到實驗場看前綴從哪一格開始失效</a>

## 06 · 代價：拿記憶體換計算

天下沒有白吃的快取。K、V 要放在顯示卡記憶體裡，而且**會隨對話變長一直長大**。每個 token 要吃多少，攤開來算就知道：

```text
每 token bytes = 層數 × KV 頭數 × 每頭維度 × 2（K 和 V 兩份） × 2（fp16 每個數 2 bytes）
                = 32 × 8 × 128 × 2 × 2
                = 131,072 bytes = 128 KiB ≈ 0.13 MB
```

公式裡的 **KV 頭數**是模型規格表上的一個數字，代表每一層要為每個 token 存幾組 K、V：數字越大，每個 token 吃的記憶體越多。層數、每頭維度也都寫在規格表上，不用背，要算的時候請 AI 照規格表代進去就好。上面這組是 Llama 3 8B 的配置。`0.13 MB` 聽起來很小，但它是**每個 token**、而且要**乘上同時上線的人數**：

<ac-legacy>
<table class="cmp" id="kv-mem-table">
  <tr><th>場景</th><th>tokens × 並發</th><th>需要的 KV 快取</th></tr>
  <tr><td>手邊隨手測一句</td><td class="num">2k × 1</td><td class="num">0.26 GB</td></tr>
  <tr><td>短文本 RAG</td><td class="num">8k × 1</td><td class="num">1.05 GB</td></tr>
  <tr><td>整篇論文分析</td><td class="num">32k × 1</td><td class="num">4.19 GB</td></tr>
  <tr class="over"><td>10 人同時上線</td><td class="num">8k × 10</td><td class="num">10.49 GB</td></tr>
  <tr class="over"><td>整本書</td><td class="num">128k × 1</td><td class="num">16.78 GB</td></tr>
  <tr class="over"><td>超長 context</td><td class="num">1M × 1</td><td class="num">131.07 GB</td></tr>
</table>
</ac-legacy>

假設一張 16 GB 的卡、權重吃掉約 6 GB，剩下約 **10 GB** 給快取——<b class="cut">紅色那三列就是放不下的那一邊</b>。而它們一點都不極端：十個人同時用、丟一整本書進去、或是現在流行的百萬 context，都在這三列裡。

實驗場的第六張圖是可以拉的估算器：換層數、換 KV 頭數、換上下文長度與人數，看你的設定落在虛線的哪一邊。放不下的時候怎麼辦？砍上下文、砍並發，或者把快取搬到別的地方去——那是第 5 課的題目。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/kv-cache/lesson.py" target="_blank" rel="noopener">到實驗場算你自己那台機器</a>

## 07 · 先猜再算：放得下、省多少、怎麼排

三題各對應一個判斷：這張卡放得下幾個人、KV Cache 在哪種工作最省、一段提示怎麼排才能讓下一個請求重用。先選你覺得會怎樣，選完馬上告訴你對不對（第一次答錯先給提示，可以再選一次），答對或看過答案後，再用前面的算法把那個情況算出來；每題下面的試算工具也可以自己拉。

<ac-widget src="./widgets/kv-judge.js" title="先猜再算：KV Cache 的三個判斷" height="640">

（互動載入不了時的文字版）

- **放得下幾個人**：兩顆都是 32 層，KV 頭數一顆 8、一顆 32。卡上剩 10 GB、每人 8k 上下文：KV 頭數 8 那顆每人約 1.05 GB，最多 9 人；32 那顆每 token 吃 4 倍，每人約 4.19 GB，最多 2 人。問 AI 撐得住幾人時，要它拿這顆模型的規格算每個 token 吃多少。
- **哪種工作最省**：提示 2,000、生成 100 時，沒有快取要多做約 99 倍的工；提示 100、生成 2,000 時要多做約 1,048 倍。每多生一個字就多一整輪重算，所以生成越長，KV Cache 越划算。
- **開頭怎麼排**：規則 2,000 token、文件 3,000 token 每次一樣，時間與問題每次不同。一樣的放前面，第二個請求能重用 5,000 token；時間放最前面，一個 token 都不能重用。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/kv-cache/lesson.py" target="_blank" rel="noopener">到實驗場的實驗區開工</a>

## 08 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "你要在一張 16 GB 的卡上跑 Llama 3 8B（權重約 6 GB），服務 10 個同時上線的使用者，每人 8k 上下文。上線前最該先算的是什麼？",
   "options": [
    "權重 6 GB 遠小於 16 GB，放得下就可以開跑",
    "先估 KV 快取：128 KiB × 8k × 10 ≈ 10.5 GB，拿去跟「權重之後剩下的約 10 GB」比",
    "先看這張卡的 TFLOPS 夠不夠算 10 個人的注意力",
    "把 batch 調大讓 GPU 更忙，把吞吐撐起來就不會有問題"
   ],
   "answer": 1,
   "explain": "解釋：吃掉 VRAM 的不只有權重，還有會隨對話一直長大的 KV 快取。這個場景要 10.49 GB，比權重之後剩下的約 10 GB 還多——上線後第一批使用者塞滿就會爆。A 是最常見的誤判，它只算了固定成本、漏掉了隨長度成長的那一項。C 方向錯了：Decode 階段每步只算一個 token 卻要把整個快取讀一遍，卡住的是記憶體（容量與頻寬），不是算力。D 反而讓事情更糟——batch 越大，同時存在的快取越多。"
  },
  {
   "type": "single",
   "q": "你的客服機器人每個請求都帶同一份 1800 字的規則說明，再接上使用者的問題。你想讓 Prefix Caching 幫你跳過那 1800 字的 Prefill，哪個做法最有效？",
   "options": [
    "使用者問題放最前面、規則說明放後面，讓模型先看到問題",
    "規則說明放最前面、使用者問題接在後面，而且規則那段一個字都不要動",
    "在規則說明最前面加一行「現在時間：2026-08-28 14:03」，讓模型知道時間",
    "把規則說明拆成幾段，散在使用者問題的前後"
   ],
   "answer": 1,
   "explain": "解釋：可重用的只有「從第一個 token 起完全相同」的那一段，所以共用的東西必須擺在最前面、而且逐字穩定。A 把每次都不同的內容放在最前面，前綴長度直接歸零。C 更糟：那行時間戳每一次請求都不一樣，後面 1800 字的規則因為位置與前文都被它改變，一格都命中不了。D 的中間段落不是前綴，位置與前文都會隨使用者問題浮動，同樣無法重用。"
  },
  {
   "type": "single",
   "q": "同事提議做一個「片段快取池」：把公司地址、產品規格這些常出現的段落各自算好 K/V 存起來，之後不管它們出現在 prompt 的哪個位置，都直接貼進快取跳過那段 Prefill。這個設計會怎樣？",
   "options": [
    "可行——只要段落的文字完全一樣，算出來的 K/V 就會一樣",
    "可行，但要順便把那段的 Q 也存起來才完整",
    "不可行——K/V 裡混著位置與前文的資訊，同一段字在不同位置、不同前文下算出來就是不同的向量，貼過去模型會算錯",
    "不可行——快取只能放在 VRAM，段落一多就會爆掉"
   ],
   "answer": 2,
   "explain": "解釋：這是「非前綴不能重用」的正面版本。實驗場的第五張圖量過：同一段話只是往後移 2 格，K 就差了 23%；換一段不同的前文再看同一個字，差 99%。貼進去不會報錯，模型只會安靜地算錯——這種 bug 比崩潰難抓。A 正是那個誤解：文字一樣不代表 K/V 一樣。B 連 Q 都存更沒用，Q 只在它自己那一步被用一次。D 講的是容量問題，就算記憶體無限大，這個設計還是錯的。"
  },
  {
   "type": "single",
   "q": "有人看到實驗場第四張圖的統計，提議「那就連 Q 也一起存進快取，反正順手」。結果記憶體用得更多，生成速度卻一點都沒變快。最貼切的解釋是？",
   "options": [
    "Q 存錯地方了，應該存到 CPU 記憶體再搬回來",
    "Q 只在它自己那一步被用一次，之後每個新字都是自己重新提問，沒有人會回頭讀舊的 Q——存了沒人讀",
    "Q 要和 K 做矩陣乘法，存起來反而多一次搬運，所以拖慢了",
    "Q 的維度和 K、V 對不齊，快取索引會錯位"
   ],
   "answer": 1,
   "code": "整趟生成裡每個 token 被讀取的次數（提示 4 個 + 生成 6 個）\n\ntoken   K/V 被讀取   Q 被使用\nt0          6            1\nt1          6            1\nt2          6            1\nt3          6            1\nt4          6            1\nt5          5            1\nt6          4            1\nt7          3            1\nt8          2            1\nt9          1            1",
   "explain": "解釋：實驗場那張圖就是答案——Q 那一欄從頭到尾都是 1。快取只對「會被重複讀取的東西」有意義；K、V 每一步都被查，所以值得存，Q 用一次就丟，存下來只是佔記憶體。要避免這類判斷失誤，養成問一句話的習慣：「這個東西之後還會被誰讀？」C 描述的是變慢，但題目說的是沒變快，症狀不符；A 和 D 都不是真正的原因。"
  },
  {
   "type": "single",
   "q": "上線前有人估了一下 KV 快取，算出 5.24 GB、看起來很安全，結果第 6 個使用者連進來就 OOM。估算哪裡錯了？",
   "options": [
    "GB 應該用 1024 換算，不是 1000",
    "漏了「K 和 V 兩份」——每個 token 要存 K 一份、V 一份，正確是 131,072 bytes，這個場景其實要 10.49 GB",
    "並發數不該乘進去，10 個使用者共用同一份快取",
    "fp16 應該算 4 個 bytes"
   ],
   "answer": 1,
   "code": "per_token = 32 * 8 * 128 * 2          # 層數 x KV 頭數 x 每頭維度 x fp16 兩個 bytes\nneed_gb   = per_token * 8000 * 10 / 1e9\nprint(f\"{need_gb:.2f} GB\")            # → 5.24 GB\n\n# 實際：第 6 個使用者連進來就 OOM",
   "explain": "解釋：公式裡的 `* 2` 只算到「fp16 一個數 2 bytes」，漏掉「K 和 V 是兩份」。補上之後每 token 是 131,072 bytes（128 KiB），8k × 10 人 = 10.49 GB，剛好越過那台機器可用的約 10 GB——OOM 完全在預期之內。記憶體估算的兩個常漏項就是「K、V 兩份」和「乘上並發」。A 換算方向相反，會讓數字更小；C 是常見誤解，除非兩個請求共用前綴、否則每個人的快取是各自獨立的；D 是杜撰，fp16 就是 2 bytes。"
  }
 ]
}
</script>
</ac-quiz>
