---
title: "會思考的模型：CoT 與 Reasoning Model"
summary: "同一題，直接答是 55（錯）、一步一步想是 5（對）——實測紀錄重播給你看，再看多數決怎麼從 6/9 的答對率投出正解。"
video: https://youtu.be/DyyXIopgSMo
legacy_lab:
  path: content/genai-intro/genai-reasoning/lesson.py
  kind: browser
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 genai-intro/genai-reasoning（tag legacy-2026-12-10）轉換而來。 -->

同一題、同一顆模型、同樣 temperature=0——只差**一句話的問法**，答案一個錯一個對。這是真實紀錄（qwen3.5-2b，2026-08 實測；你跑同一題結果可能不同），自己按按看：

<ac-legacy>
<div class="hero-demo" id="cot-demo">
  <div class="q">❓ 一根球棒和一顆球總共 110 元，球棒比球貴 100 元。球多少錢？</div>
  <div class="btns">
    <button type="button" class="go" id="cot-a">問法 A：「請直接回答，只給數字」</button>
    <button type="button" class="go" id="cot-b">問法 B：「請一步一步推理」</button>
  </div>
  <div class="trace" id="cot-trace">（點上面任一種問法，看模型的真實回答）</div>
  <div class="verdict" id="cot-verdict"></div>
  <div class="src">實測紀錄：qwen3.5-2b、temperature=0、2026-08。正解是 5 元。</div>
</div>
</ac-legacy>

<ac-callout type="note">

實驗場是一份真的 Python notebook，按上方「實驗場」區塊的按鈕在 molab 開啟，登入後按 Fork 就能執行。每個實驗都有滑桿與選項可以拉，拉完立刻重算——這是你的沙盒，盡量玩。

</ac-callout>

## 01 · CoT：讓模型把步驟寫出來

<ac-callout type="key" title="一句話重點">

Chain-of-Thought＝要求模型**先寫推理過程再給答案**——一句提示詞的成本，數學與邏輯題的正確率大幅提升。

</ac-callout>

為什麼有效？回想[第 1 課](../genai-tokens/)：模型是自迴歸的，一次吐一個 token、吐出去就不能回頭改。問法 A 逼它「一口氣直接吐答案」，等於要它憑直覺搶答——它抓了 110÷2 的直覺就輸出 55。問法 B 讓它把中間步驟寫出來，**寫下的每一步都成為後面步驟的輸入**（前文越完整、下一個 token 越有依據）——紙上談兵的「紙」本身就是工作記憶。

你在 hero 看到的就是這兩種問法的完整原文，程式上只差一行：

```python
q = "一根球棒和一顆球總共 110 元，球棒比球貴 100 元。球多少錢？"

# 問法 A：直接答（實測輸出：55，錯）
ask(q + "請直接回答，只給一個數字，不要解釋。")

# 問法 B：CoT（實測輸出：四步推導，答案 5 元，對）
ask(q + "請一步一步推理，把每一步寫出來，最後一行寫「答案：X 元」。")
```

這招 2022 年被命名為 Chain-of-Thought prompting，現在已經是基本功——連「把答案抽出來」都有慣用款式（要求固定格式的最後一行，方便程式解析）。

## 02 · Reasoning Model：把「先想再答」內建進模型

<ac-callout type="key" title="一句話重點">

reasoning model（OpenAI o 系列、DeepSeek-R1、Claude 的 extended thinking）把 CoT **內建成模型行為**——回答前先產生一段思考軌跡，思考與答案分開回傳。

</ac-callout>

你不用再手寫「請一步一步想」，模型自己會想，而且想多深是**訓練出來的**——用強化學習獎勵「想了之後答對」（[第 2 課](../genai-training/)的 GRPO 正是 DeepSeek-R1 用的配方；訓練中模型自發長出檢查、回溯的行為，論文稱之為「aha moment」）。API 的介面也跟著變：思考和答案是兩個欄位。

Claude 的 extended thinking（真實 API，2026-08 規格）：

```python
import anthropic

client = anthropic.Anthropic()
resp = client.messages.create(
    model="claude-opus-5",
    max_tokens=16000,
    thinking={"type": "adaptive", "display": "summarized"},  # 模型自己決定想多深
    messages=[{"role": "user", "content": "一根球棒和一顆球總共 110 元…球多少錢？"}],
)
for block in resp.content:
    if block.type == "thinking":
        print("思考軌跡：", block.thinking)
    elif block.type == "text":
        print("最終回答：", block.text)
```

DeepSeek-R1 這一系開源模型走同樣的介面慣例（思考在 `reasoning_content`）：

```python
from openai import OpenAI

client = OpenAI(base_url="https://api.deepseek.com", api_key="...")
resp = client.chat.completions.create(
    model="deepseek-reasoner",
    messages=[{"role": "user", "content": "……"}],
)
print(resp.choices[0].message.reasoning_content)  # 思考軌跡
print(resp.choices[0].message.content)            # 最終答案
```

<ac-legacy>
<p class="src">
  工程備忘：reasoning model 的 max_tokens 要給足（思考也算 token）——給太小，思考還沒想完就被截斷，有的服務會回空答案。
</p>
</ac-legacy>

## 03 · Test-time Compute：拿算力換正確率

<ac-callout type="key" title="一句話重點">

不改模型，在**回答的當下**多花算力（想更久、抽多次投票）換更高正確率——但效益遞減，簡單題想太多就是 **overthinking**。

</ac-callout>

「想更久」是一條路，「多抽幾次、投票表決」是另一條。實測：問 qwen3.5-2b「47 × 38 = ?」只准直接答，temperature=1 抽 9 次——單次答對率只有 6/9，但 9 個答案投票，正解 1786 以 6 票勝出（錯誤答案 1451、1466、1446 各自只有 1 票：**對的答案只有一種，錯的各錯各的**）。到實驗場看真實開票結果，再用二項分布算清楚「該投幾票」。

反面是 **overthinking**：簡單題也長篇思考，多付延遲與 token 費用、正確率卻沒得漲，深度思考甚至可能把原本對的直覺推翻。所以現代 API 把「想多深」做成可調參數（Claude 的 adaptive thinking 讓模型自己判斷、OpenAI o 系列的 reasoning effort 檔位）——**難題才值得深思，簡單題直答就好**，這個判斷本身成了工程決策。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-reasoning/lesson.py" target="_blank" rel="noopener">到實驗場 1️⃣ 看 9 次抽樣的真實開票</a>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-reasoning/lesson.py" target="_blank" rel="noopener">到實驗場 2️⃣ 算「該投幾票」的數學</a>

## 04 · ToT／GoT：從一條鏈到一棵樹（進階閱讀）

<ac-callout type="key" title="一句話重點">

Tree-of-Thoughts／Graph-of-Thoughts 是 CoT 的結構化進階——推理可以**分支、回溯、合併、投票**，不再是一條直線。

</ac-callout>

<ac-legacy>
<div class="tot-fig">
  <figure>
    <svg viewBox="0 0 120 90" width="100%" height="84" aria-label="CoT: linear chain">
      <g stroke="var(--c1)" stroke-width="2.5" fill="none">
        <line x1="20" y1="45" x2="52" y2="45"/><line x1="68" y1="45" x2="100" y2="45"/>
      </g>
      <g fill="var(--c1)"><circle cx="14" cy="45" r="7"/><circle cx="60" cy="45" r="7"/><circle cx="106" cy="45" r="7"/></g>
    </svg>
    <figcaption><b>CoT</b>：一條直線想到底，走錯就錯到底</figcaption>
  </figure>
  <figure>
    <svg viewBox="0 0 120 90" width="100%" height="84" aria-label="ToT: branching tree">
      <g stroke="var(--c4)" stroke-width="2.5" fill="none">
        <line x1="18" y1="45" x2="55" y2="20"/><line x1="18" y1="45" x2="55" y2="70"/>
        <line x1="62" y1="20" x2="99" y2="10"/><line x1="62" y1="20" x2="99" y2="34"/>
        <line x1="62" y1="70" x2="99" y2="70"/>
      </g>
      <g fill="var(--c4)"><circle cx="14" cy="45" r="7"/><circle cx="60" cy="20" r="6"/><circle cx="60" cy="70" r="6"/>
      <circle cx="104" cy="10" r="5"/><circle cx="104" cy="34" r="5"/></g>
      <circle cx="104" cy="70" r="5" fill="none" stroke="var(--cut)" stroke-width="2"/>
    </svg>
    <figcaption><b>ToT</b>：分支探索、評分、剪掉死路（紅圈）、可回溯</figcaption>
  </figure>
  <figure>
    <svg viewBox="0 0 120 90" width="100%" height="84" aria-label="GoT: graph with merges">
      <g stroke="var(--c4)" stroke-width="2.5" fill="none">
        <line x1="18" y1="45" x2="55" y2="20"/><line x1="18" y1="45" x2="55" y2="70"/>
        <line x1="62" y1="20" x2="99" y2="45"/><line x1="62" y1="70" x2="99" y2="45"/>
      </g>
      <g fill="var(--c4)"><circle cx="14" cy="45" r="7"/><circle cx="60" cy="20" r="6"/><circle cx="60" cy="70" r="6"/></g>
      <circle cx="104" cy="45" r="7" fill="var(--c3)"/>
    </svg>
    <figcaption><b>GoT</b>：分支再<b>合併</b>（綠點）——部分解可以彙整</figcaption>
  </figure>
</div>
</ac-legacy>

知道有這回事就好：ToT 適合「走錯要能回頭」的搜尋型問題（解謎、規劃），GoT 再加上「把幾條思路的成果合併」。代價都是**多很多次**模型呼叫——它們是 test-time compute 的重型版本，日常任務用不到；你在 3️⃣ 玩的多數決（self-consistency）就是這家族裡最便宜實用的一招。

## 05 · 本課名詞速查卡

發講義用的濃縮版——一個名詞一句話：

- **Chain-of-Thought**：要求模型**先寫步驟再答**——一句提示詞，數學正確率大增（實測：直接答 55 錯、CoT 答 5 對）。
- **Reasoning Model**：把「先想再答」**內建**的模型（o 系列、R1、Claude extended thinking）；思考與答案分欄回傳。
- **Test-time Compute**：回答當下多花算力（想久、多抽投票）換正確率；**效益遞減**，且單次答對率須過半投票才有用。
- **Overthinking**：簡單題想太多——多付延遲與費用、正確率不漲反跌的反效果；「想多深」因此成為可調參數。
- **ToT / GoT**：CoT 的樹狀／圖狀進階：分支、回溯、合併、投票——重型 test-time compute，特定搜尋型問題才划算。

## 06 · 六個情境：投不投票、想多深、能不能收

前面幾節講的事，平常請 AI 幫你解題時會變成一個個小判斷：哪種題目適合投票、票數要不要再加、怎麼開口要它寫出步驟、簡單的工作要不要讓它想很深、交回來的推導怎麼收。下面六個情境，每一題先想一下你會怎麼判斷，再點選項，點下去就看得到為什麼；選錯可以直接改選。

<ac-widget src="./widgets/situations.js" title="六個情境，各選一個" height="1200">

（互動載入失敗時的文字版）

1. **哪種題目最適合「抽很多次、投票取多數」？** 單次答對的機會超過一半、錯的時候答案各不相同的題目。答對不到一半，投再多次也救不回來；錯的都擠在同一個答案上，多數決可能把錯答案投出來，這時要讓它先寫出步驟（CoT）。
2. **抽 9 次，1786 拿 6 票、另外三個答案各 1 票，代表什麼？** 投票發揮了作用：對的答案只有一種，錯的各錯各的。每次答得不一樣是正常的，勝負也已經很清楚，不必再多抽。
3. **每題已經抽 9 次投票，要不要改成 41 次？** 先比一比多付的延遲和費用，換到的那一點正確率值不值得。test-time compute 的效益會遞減，算力多好幾倍，正確率通常只多一點點。
4. **請聊天 AI 算多步驟的應用題，怎麼問？** 「請一步一步推理，把每一步寫出來，最後一行寫『答案：X』。」只要答案等於叫它憑直覺搶答；只加重語氣不會讓它多出寫步驟的空間。
5. **一天跑上萬次的日期格式整理，要不要用 reasoning model 想到最深？** 不用。一般模型直接答，或把「想多深」調到最低。簡單題想太多就是 overthinking，多等、多付費，正確率不會變高；抽 9 次投票也一樣划不來。
6. **AI 用 CoT 交回分帳的推導和「答案：X 元」，怎麼收？** 順著推導看一遍：數字都來自你給的資料、每一步接得起來、結論和最後一行一致才收。只看答案等於丟掉能檢查的東西；推導長不等於對。

</ac-widget>

想自己動手跑，可以到實驗場。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-reasoning/lesson.py" target="_blank" rel="noopener">到實驗場 3️⃣ 的實驗區開工</a>

## 07 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "你的產品有兩條 LLM 功能線：(1) 客服 FAQ 快答（一天十萬次、使用者等在線上）、(2) 每晚跑一次的財務對帳異常分析（複雜、錯了很貴）。reasoning model 該用在哪？",
   "options": [
    "兩條都用——會思考的模型一定比不會思考的好",
    "對帳分析用 reasoning model（難題、離線、錯誤成本高）；FAQ 用一般模型直答（簡單、量大、延遲敏感），必要時開低檔思考",
    "兩條都不用——reasoning model 還不成熟，等技術穩定再說",
    "FAQ 用 reasoning model 提升品質，對帳用一般模型省成本"
   ],
   "answer": 1,
   "explain": "套本課的判斷式：**難題才值得深思**。對帳分析是多步推理、離線執行（延遲無感）、錯誤成本高——多花的思考 token 都買在刀口上。FAQ 是簡單題＋大流量＋使用者在線等：reasoning model 的思考時間直接變成使用者的等待，token 費用乘十萬倍，正確率卻沒得漲——教科書級的 overthinking 場景。A 忽略成本與延遲是真實約束；C 因噎廢食，o 系列與 R1 已在生產環境大量使用；D 剛好把兩邊都放錯位置。"
  },
  {
   "type": "single",
   "q": "你的報表工具用 LLM 把自然語言轉成 SQL，複雜查詢常轉錯。老闆說「換最貴的模型」。在那之前，最便宜、最該先試的一步是？",
   "options": [
    "收集轉錯的例子，微調一個專屬模型",
    "把 temperature 調成 0，輸出就會穩定正確",
    "改提示詞：要求模型先寫出「要查哪些表、怎麼 join、篩選條件是什麼」的推理步驟，再輸出 SQL——CoT 是一行提示詞的成本",
    "同一題抽 20 次、挑出現最多次的 SQL"
   ],
   "answer": 2,
   "explain": "成本階梯由低到高：改提示詞 → 多抽投票 → 換模型 → 微調。CoT 站在階梯最底層：一行話的成本，對「多步推理型」錯誤（join 邏輯、條件遺漏）常有立竿見影的改善——本課 hero 就是活例子。B 混淆了穩定與正確：temperature=0 只是每次錯得一樣（hero 實測就是 temp=0 照樣答 55）。D 可行但比 C 貴 20 倍，而且 SQL 字串比對「同一答案」不容易，該在 C 之後才考慮。A 是最後手段：貴、慢，且 CoT 沒試過之前你根本不知道需不需要。"
  },
  {
   "type": "single",
   "q": "同事的自動閱卷程式用下面的問法呼叫模型（temperature=0），球棒與球那題模型回了「55」。他說「temperature 已經是 0 了，輸出最穩定的答案還是錯，這模型數學不行，只能換模型」。他的診斷哪裡有問題？",
   "options": [
    "沒問題，2B 小模型本來就不會算術，換大模型是唯一解",
    "temperature=0 才是錯誤根源，調高就有機會抽到正解",
    "問法禁止了推理：「只給數字、不要解釋」逼模型一步輸出直覺答案。同一模型改要求「一步一步推理」就答對 5——先修問法，再談換模型",
    "題目描述有歧義，模型理解成另一種題意才答 55"
   ],
   "answer": 2,
   "code": "prompt = 題目 + \"請直接回答，只給一個數字，不要解釋。\"\n# 模型輸出：55        （正解：5）",
   "explain": "這正是本課 hero 的實測：同一顆 qwen3.5-2b、同樣 temperature=0，禁止解釋→ 55（錯）、要求逐步推理→ 5（對）。「只給數字」不是無害的格式要求，它剝奪了自迴歸模型唯一的工作記憶——寫在紙上的中間步驟。B 說反了：temp=0 與對錯無關，調高只是讓錯法多樣化（想穩定又想推理，就 CoT＋temp=0）；D 無中生有，題目數學上沒有歧義；A 下結論太早——換模型可能也有幫助，但一行提示詞就能修好的問題，先用一行提示詞修。診斷順序：先檢查「問法是否允許模型推理」，再懷疑模型能力。"
  }
 ]
}
</script>
</ac-quiz>
