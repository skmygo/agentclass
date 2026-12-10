---
title: "取樣參數：模型怎麼挑下一個字"
summary: "temperature、top_p、penalty 看起來各管各的，其實全部在調同一顆不公平的骰子——拉一下拉桿、擲二十次骰子，你就懂了。"
legacy_lab:
  path: content/local-llm/sampling-params/lesson.py
  kind: browser
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 local-llm/sampling-params（tag legacy-2026-12-10）轉換而來。 -->

上一課你把引擎架好了——Ollama 兩行指令能跑、vLLM 扛得住併發。接下來不管你用哪一個，每一次呼叫都會遇到同一組參數：`temperature`、`top_p`、`frequency_penalty`、`presence_penalty`。它們看起來各管各的，其實**全部在調同一顆不公平的骰子**。

先看骰子長什麼樣。模型讀完「今天天氣真」之後，**不會直接挑一個字**——它給每個候選字一個機率，然後照這組機率擲一次骰子。拉動 temperature，看同一組候選字的機率怎麼被壓尖、壓平：

<ac-legacy>
<div class="hero-demo" id="dice">
  <div class="row">
    <label for="t-slider">temperature</label>
    <input id="t-slider" type="range" min="5" max="200" step="5" value="100">
    <span class="tval" id="t-val">1.00</span>
    <button id="t-roll" type="button">擲 20 次</button>
  </div>
  <div id="t-bars"></div>
  <div class="verdict" id="t-verdict"></div>
  <div class="rolls" id="t-rolls"></div>
</div>
</ac-legacy>

<ac-callout type="note">

實驗場是一份真的 Python notebook，按上方「實驗場」區塊的按鈕在 molab 開啟，登入後按 Fork 就能執行。裡面每一根拉桿都在**真的算** softmax、真的跑生成迴圈——玩壞了重新開啟就復原，這是你的沙盒，盡量玩。

</ac-callout>

## 01 · 模型輸出的是機率分佈，不是一個字

這是整堂課唯一要先接受的事實：語言模型每一步吐出來的是一排分數（`logit`），經過 softmax 變成**所有候選字的機率**。「今天天氣真」之後的五個候選長這樣：

| 候選字 | 機率 | 直覺 |
|---|---|---|
| 好 | 47.1% | 模型最想講的 |
| 不錯 | 26.2% | 第二順位，也很常出現 |
| 熱 | 15.7% | 合理但沒那麼通用 |
| 冷 | 10.5% | 合理但沒那麼通用 |
| 量子 | 0.52% | 長尾亂字——就是它讓模型偶爾講怪話 |

「取樣」就是照這組機率**擲一顆不公平的骰子**：好佔 47% 的面積、量子佔 0.52%。實驗場第 1 節可以真的擲——擲 200 次，量子很可能**一次都不出現**；把次數拉到 2000，它就會冒出來十幾次。這件事很重要：**機率小不等於不會發生，只是要等**。一篇長文有幾千個 token，每一個都是一次擲骰——長尾遲早會被抽中。

所以接下來的四個參數，做的都是同一件事的三種變化：**改機率**（temperature）、**改名單**（top\_p）、**改分數**（penalty）。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/sampling-params/lesson.py" target="_blank" rel="noopener">到實驗場擲骰子，把次數從 200 拉到 3000</a>

## 02 · temperature：T 在分母，這就是全部

<ac-legacy>
<div class="formula">P(token) ∝ exp( logit / <b style="color:var(--c2)">T</b> )</div>
</ac-legacy>

公式只有這一條，而且只要記住一件事：**T 在分母**。

- **T 小** ⇒ 除以小數 ⇒ logit 之間的差距被**放大** ⇒ 分佈變尖 ⇒ 幾乎只選第一名
- **T 大** ⇒ 除以大數 ⇒ 差距被**抹平** ⇒ 分佈變平 ⇒ 冷門字也有機會

同一組 logit，只是換了分母，出來的骰子差這麼多：

| T | 好 | 量子 | 行為 | 適合 |
|---|---|---|---|---|
| 0.2 | 94.6% | ≈0% | 每次幾乎相同：「今天天氣真好」 | 抽取／分類／寫程式 |
| 1.0 | 47.1% | 0.52% | 模型原本的想法 | 一般對話 |
| 2.0 | 34.5% | 3.64% | 每次都不同，開始出現怪組合 | 創作／腦力激盪 |

盯著最後一欄：T 從 1.0 拉到 2.0，「量子」的機率從 0.52% 變成 3.64%——**七倍**。這就是「調高 temperature 比較有創意」的真面目：不是模型變聰明了，是**你把爛選項的中獎機率放大了**。創意和胡言亂語，在這條公式裡是同一件事。

<ac-callout type="note">

實務上 `temperature` 是**幾乎每個任務都要先設**的那一顆。要可重現（抽欄位、分類、產生程式碼）就設 0；要多樣性就 0.7\~1.0。先動它，其餘遇到問題再說。

</ac-callout>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/sampling-params/lesson.py" target="_blank" rel="noopener">到實驗場拉 temperature，看分佈壓尖壓平</a>

## 03 · top\_p：核採樣，把長尾直接砍掉

temperature 是把爛選項的機率**壓小**，但永遠壓不到 0。`top_p`（核採樣 / nucleus sampling）換一個思路：**改名單**。

1. 候選字照機率**由大到小排序**
2. 一路**累加**，累積機率**第一次跨過 p** 的那個字為止都留著
3. 名單外的字**丟棄**——機率變成 0，不是變小，是**抽不到了**
4. 留下來的重新歸一化，只在這個「核」裡面擲骰子

T=1 的五個候選，累積起來是這樣（`top_p = 0.9`）：

<ac-legacy>
<table class="cmp">
  <tr><th>候選字</th><th>機率</th><th>累積</th><th>結果</th></tr>
  <tr><td>好</td><td class="num">0.471</td><td class="num">0.471</td><td>留</td></tr>
  <tr><td>不錯</td><td class="num">0.262</td><td class="num">0.733</td><td>留</td></tr>
  <tr><td>熱</td><td class="num">0.157</td><td class="num">0.890</td><td>留（差 0.01 就跨過門檻）</td></tr>
  <tr><td>冷</td><td class="num">0.105</td><td class="num">0.995</td><td>留——累積跨過 0.9，到它為止</td></tr>
  <tr><td style="color:var(--cut)">量子</td><td class="num">0.005</td><td class="num">1.000</td><td style="color:var(--cut)">丟棄，永遠抽不到</td></tr>
</table>
</ac-legacy>

這比單調 temperature 更能避免離譜輸出：<strong>怪字直接出局，而不是「機率很小」</strong>。注意「熱」累積到 0.890，只差 0.01 就跨過門檻——把 top\_p 拉到 0.88，連「冷」都會被砍掉。核的邊界比你想的還敏感，實驗場的拉桿一動就看得到。

<strong>但兩個一起大改就完蛋了。</strong>temperature 和 top\_p 都在控隨機性，方向還相反：T 拉高讓量子的機率變 7 倍，top\_p 又立刻把它整個砍掉——兩個參數在互相抵銷，結果難以預測。所以實務建議只有一句：**固定一個、調另一個**。多數 API 的 `top_p` 預設 1.0（或 0.9\~0.95），一般不必動它，先調 temperature 就好。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/sampling-params/lesson.py" target="_blank" rel="noopener">到實驗場兩根拉桿一起玩，親眼看互相抵銷</a>

## 04 · penalty：唯一會回頭看你寫過什麼的參數

前兩個參數只看「這一步」。penalty 不一樣——它會回頭數**已經寫出來的字**，在 logit 上直接扣分：

<ac-legacy>
<div class="formula">
  logit′ = logit − <b style="color:var(--c2)">freq_penalty</b> × 出現次數 − <b style="color:var(--c3)">pres_penalty</b> × 出現過嗎(0 或 1)
</div>
</ac-legacy>

差別全在後面那一項。假設模型正在寫餐廳評論，已經寫出「很棒」**三次**：

| 參數 | 扣法 | 「很棒」的機率 | 專治 | 常用值 |
|---|---|---|---|---|
| `frequency_penalty` | 按**次數**累加：扣 3 × penalty | 42.0% → 16.6% | 複讀機、長文跳針 | 0.3 \~ 0.7 |
| `presence_penalty` | 出現過就扣**一次**：1 次和 10 次一樣 | 42.0% → 35.2% | 鼓勵換新詞、換話題 | 0.3 \~ 0.6（預設 0） |

同樣填 0.5，力道差一倍以上——因為 frequency 乘的是次數 3，presence 乘的永遠是 1。再把 frequency 拉到 2.0 看看：「很棒」剩 0.3%，那些本來冷門的詞硬被推上第一名。這就是「**penalty 開太高會開始說怪話**」的長相。

### 連續寫下去，差別才真的浮出來

上面只算了「下一步」。penalty 的威力要**一直寫下去**才看得出來，因為次數會累積、扣分會變重。實驗場第 5 節真的跑生成迴圈：每一步照扣分後的分佈抽一個詞、把次數加上去、再算下一步，同時跑 200 條長度 20 的序列取平均。跑出來是這樣：

<ac-legacy>
<table class="cmp">
  <tr><th>設定</th><th>最常出現字佔比<br><span style="font-weight:400">（越低越不跳針）</span></th><th>相異用字數<br><span style="font-weight:400">（八個詞用到幾個）</span></th></tr>
  <tr><td>無 penalty</td><td class="num">0.43</td><td class="num">6.2 / 8</td></tr>
  <tr><td><span class="kbd">frequency</span> 0.5</td><td class="num" style="color:var(--c2)"><b>0.26</b></td><td class="num">7.4 / 8</td></tr>
  <tr><td><span class="kbd">presence</span> 0.5</td><td class="num">0.40（幾乎沒動）</td><td class="num" style="color:var(--c3)"><b>6.8 / 8</b></td></tr>
</table>
</ac-legacy>

這張表就是那兩句口訣的實際長相：**frequency 把最愛用的詞壓掉四成**（0.43 → 0.26），**presence 幾乎沒碰它**（0.43 → 0.40）<strong>，但把用字撐開了</strong>（6.2 → 6.8）。它們壓的根本不是同一件事。

實驗場還有一張掃描圖，把 penalty 從 0 掃到 1.5：frequency 一路俯衝、presence 幾乎是條水平線。原因就寫在公式裡——presence 對每個出現過的字通通只扣 1 × penalty，寫得夠長、大家都出現過之後，**整排被扣一樣多等於沒扣**（softmax 對整排平移免疫）。所以它不是治跳針的藥，它是「換點沒講過的詞」的藥。

<ac-callout type="note">

這幾個數字是模擬跑出來的：真的照公式扣分、真的抽樣 200 條序列取平均。你在實驗場改 seed 或序列長度，數字會小幅浮動，但方向不會變。

</ac-callout>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/sampling-params/lesson.py" target="_blank" rel="noopener">到實驗場拉 penalty，看扣分前後的分佈</a>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/sampling-params/lesson.py" target="_blank" rel="noopener">再往下：真的寫一段，看複讀機修好了沒</a>

## 05 · 什麼任務調什麼

整堂課壓成一句話：<strong>模型輸出的是機率分佈，四個參數都只是在改這顆骰子的挑法。</strong>

| 參數 | 改的是 | 常用值 | 什麼時候調 |
|---|---|---|---|
| `temperature` | **機率**（分佈壓尖／壓平） | 0：抽取／分類／程式<br>0.7\~1.0：創作 | 幾乎每個任務都先設它 |
| `top_p` | **名單**（砍掉長尾候選字） | 預設即可 0.9\~1.0 | 與 temperature 擇一調，別同時大改 |
| `frequency_penalty` | **分數**（按出現次數累加扣） | 0.3 \~ 0.7 | 長文複讀、跳針時再開 |
| `presence_penalty` | **分數**（出現過就扣一次） | 0.3 \~ 0.6 | 希望話題／用詞更多元時 |

調參的順序也是這張表的順序：**先動 temperature，其餘遇到問題再調**。如果四個都調過還是不對，那通常不是取樣參數的問題——換模型的差異會比調參大得多。

## 06 · 換你動手

挑戰在實驗場 notebook 的第 6 節，由淺到深：

<ac-legacy>
<div class="ex">
  <span class="lv">LEVEL 1</span>
  <p>把 2️⃣ 的 <span class="kbd">temperature</span> 拉到 <span class="kbd">0.05</span>，再拉到 <span class="kbd">2.00</span>，各記下「量子」的機率。從「幾乎不可能」變成多少？</p>
</div><div class="ex">
  <span class="lv">LEVEL 2</span>
  <p>自己寫一個 <span class="kbd">nucleus(probs, p)</span> 函式做 top_p 截斷＋重新歸一化。驗證條件：<span class="kbd">top_p=0.9</span> 時「量子」要<b>恰好是 0</b>，其餘四個相加為 1。</p>
</div><div class="ex">
  <span class="lv">LEVEL 3</span>
  <p>驗證「presence penalty 寫越長越無效」：把生成長度從 20 拉到 80，分別算前 20 步與後 60 步的最常出現字佔比。先猜，哪一種 penalty 的兩個數字會幾乎一樣？</p>
</div>
</ac-legacy>

卡住了？每一題在 notebook 末節都有折疊解答（含預期輸出）——先自己做，再打開對照。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/local-llm/sampling-params/lesson.py" target="_blank" rel="noopener">到實驗場的實驗區開工</a>

<ac-callout type="note">

下一課要拆的是速度的另一半：模型每吐一個字，前面所有字的計算怎麼被存下來重複用——那個東西叫 KV Cache，也是你的顯示卡記憶體最大的消耗者。

</ac-callout>

## 07 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上看得到解釋。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "你要把幾千張發票的 OCR 文字批次抽成 JSON 欄位。同一張發票跑兩次結果不一樣，偶爾還多出不相干的字。最該先做什麼？",
   "options": [
    "開 `frequency_penalty=0.5`，把多出來的字壓掉",
    "把 `top_p` 設成 0.5，只留最前面的候選字",
    "把 `temperature` 設成 0（或極低），讓它每次都挑機率最高的字",
    "換一個參數量更大的模型"
   ],
   "answer": 2,
   "explain": "抽取／分類這類任務要的是**可重現**，而 `temperature` 正是「幾乎每個任務都先設它」的那一顆：T 往下壓，分佈被壓尖到幾乎只剩第一名（課裡實算：T=0.2 時第一名已佔 94.6%，T=0.05 時是 100.0%），輸出就穩定了。B 方向對但不是最佳做法——top_p 砍的是名單，砍完仍在核裡擲骰子；T=1 時 `top_p=0.5` 還留著兩個候選字，照樣會飄，而且官方建議是與 temperature 擇一調。A 是治複讀機的藥，跟「結果不穩定」無關，還可能把本來就該重複出現的欄位名扣掉。D 成本最高，而且沒解到隨機性的根本原因。"
  },
  {
   "type": "single",
   "q": "模型在寫一份 800 字的產品說明，讀起來一直跳針：「很棒」出現了十幾次。你只能改取樣參數，最對症的是？",
   "options": [
    "`presence_penalty=0.5`——它就是用來避免重複的",
    "`frequency_penalty=0.5`，按出現次數累加扣分",
    "`temperature` 從 0.7 拉到 1.3，讓文字更有變化",
    "`top_p` 從 1.0 降到 0.8，把重複的候選字砍掉"
   ],
   "answer": 1,
   "explain": "`logit′ = logit − freq_penalty × 出現次數`：出現越多次扣越重，正好對付「同一個詞出現十幾次」。課裡的生成模擬（200 條長度 20 的序列）量到：無 penalty 時最常出現的詞佔 0.43，開 frequency 0.5 掉到 0.26；改成 presence 0.5 只掉到 0.40——presence 乘的永遠是 0/1，出現 1 次和 10 次扣一樣多，所以 A 幾乎沒效（它的專長是把用字撐開，同一份模擬裡相異用字 6.2 → 6.8）。C 提高的是整體隨機性，跳針沒解決還可能更離譜。D 方向相反：把候選名單砍小，可挑的詞更少，只會更容易重複。"
  },
  {
   "type": "single",
   "q": "有人想讓模型「更敢講怪話」，於是把 `temperature` 從 1.0 拉到 2.0，同時把 `top_p` 從 1.0 降到 0.9。結果跑了幾百次，「量子」這個冷門字**一次都沒出現**。最可能的原因是？",
   "options": [
    "temperature 2.0 還不夠高，要拉到 5.0 才會出現冷門字",
    "`top_p` 只在 `temperature < 1` 時生效，這裡設了也沒用",
    "這只是取樣的隨機性，機率 3.6% 本來就要多跑幾次才會中",
    "兩個參數在互相抵銷：T 把量子的機率拉高 7 倍，`top_p=0.9` 又把它整個踢出名單"
   ],
   "answer": 3,
   "code": "T = 1.0                P(量子) = 0.0052   排序累積 0.471 0.733 0.890 0.995 1.000\nT = 2.0                P(量子) = 0.0364   排序累積 0.345 0.602 0.801 0.964 1.000\nT = 2.0, top_p = 0.9   P(量子) = 0.0000   ← 累積到「冷」已是 0.964，跨過 0.9 就截斷",
   "explain": "關鍵在 **top_p 砍的是名單不是機率**：被排除的字機率**歸零**，不是變小，所以「多跑幾次」永遠不會出現——C 因此不成立。實算確實如表：T=2.0 讓量子從 0.52% 升到 3.64%（七倍），但排序累積到「冷」就已經是 0.964、跨過 0.9 門檻，量子落在核外，重新歸一化後恰好是 0。這正是「temperature 與 top_p 擇一調」的理由：兩者都在控隨機性、方向相反，同時大改就互相抵銷。修法：想放行長尾就把 `top_p` 留在 1.0 只調 temperature；或固定 T=1 只調 top_p。A 錯——T 拉更高只是讓量子的機率再大一點，照樣被同一條門檻砍掉。B 是杜撰的規則，top_p 永遠作用在當下那組分佈上。"
  }
 ]
}
</script>
</ac-quiz>
