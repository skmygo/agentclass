---
title: "LiteLLM：一個網址、一把 key，打遍八家模型"
summary: "官方 openai SDK 兩行設定，背後八家供應商。列模型、對話、推理型模型的 max_tokens 坑、串流、embeddings，最後同時發 12 個請求親眼看見同名三來源在輪替。"
video: https://youtu.be/cM-FgqL8hRE
legacy_lab:
  path: content/llm-apps/litellm-basics/litellm-basics_ext.py
  kind: external
  note: "這份 notebook 寫死了舊版網站自架的 LLM 閘道（LiteLLM gateway）網址與一把教學用金鑰；那個閘道不保證繼續提供，呼叫模型的格子可能失敗。要自己跑，請把 notebook 開頭的 `BASE_URL`、`API_KEY` 換成你自己的 OpenAI 相容端點（例如自架的 LiteLLM）。不呼叫模型的格子不受影響。"
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 llm-apps/litellm-basics（tag legacy-2026-12-10）轉換而來。 -->

你寫過打 OpenAI API 的程式嗎？那你已經會用 LiteLLM 了。它是一個**長得跟 OpenAI 一模一樣的入口**，背後卻接著 NVIDIA、Google、Groq、Cloudflare、OpenRouter……八家供應商。程式碼寫死 `model="nemotron-3.5-lightning"`，每一發請求會被分到這顆模型的兩個來源之一（NVIDIA NIM／OpenRouter），哪家慢、哪家限流就換家——你的程式完全無感。先按幾次看看：

<ac-legacy>
<div class="hero-demo" id="gw-demo">
  <div class="row">
    <label style="font-size:13.5px;font-weight:800">model =</label>
    <select id="gw-model">
      <option value="nemotron-3.5-lightning">"nemotron-3.5-lightning"（2 個來源備援）</option>
      <option value="nemotron-3-ultra">"nemotron-3-ultra"（3 個來源備援）</option>
      <option value="gemini-3.5-flash">"gemini-3.5-flash"（指名單一家）</option>
    </select>
    <button id="gw-send">送出一個請求</button>
    <button id="gw-burst" style="background:var(--panel);color:var(--ink)">同時送 12 個</button>
  </div>
  <div class="stage" id="gw-stage">
    <div class="node client">你的程式<br><small style="font-weight:400">openai SDK</small></div>
    <div class="node gate">LiteLLM<br><small style="font-weight:400">一個網址・一把 key</small></div>
    <div class="pkt" id="gw-pkt"></div>
  </div>
  <div class="verdict" id="gw-verdict">把 model 換成別的字串，亮起來的來源就會變。</div>
  <div class="dist" id="gw-dist"></div>
</div>
</ac-legacy>

<ac-callout type="note">

實驗場的 notebook 會**真的**呼叫 gateway——需要你自己的 OpenAI 相容端點與 key（設定方式見上方實驗場區塊的說明）。每一節讀完就到 notebook 的同號章節動手。

</ac-callout>

## 01 · 免費額度池化、模型名穩定、金鑰收斂

免費方案的共同特性是**單家限流都很小**：分鐘級 RPM、日配額都低，稍微跑個批次就 429。gateway 把同一顆模型在不同供應商的免費額度掛在同一個名字下，一家撞牆就換下一家。但池化只是第一個好處：

| 你寫的 | gateway 幫你做的 |
|---|---|
| `model="nemotron-3.5-lightning"` | 同一顆 30B-A3B 輕量推理模型、兩個來源（NIM／OpenRouter）隨機分流，429／5xx 自動重試換家——本系列全程用它 |
| `model="nemotron-3-ultra"` | 550B 旗艦，三個來源備援（想得慢，當對照組） |
| `model="gemini-3.5-flash"` | 指名單一供應商（需要特定能力時用，例如看圖） |
| 一把 virtual key | 八把上游金鑰只存在 gateway；每把子 key 可設預算、限模型、看用量、隨時撤銷 |
| 一份程式碼 | 上游漲價、換家、出新模型，只改 gateway 設定，所有程式立刻生效 |

連線只要兩行設定，SDK 是官方 `openai` 套件、一行都沒改：

```python
from openai import OpenAI

client = OpenAI(
    base_url="https://<你的 gateway>/v1",   # 指到 gateway
    api_key="sk-xxxx",        # 你的 virtual key
)
models = sorted(m.id for m in client.models.list())   # 8 個模型名
```

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/litellm-basics/litellm-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 0️⃣–1️⃣ 節：連上去、列出模型</a>

## 02 · 回應物件裡藏了什麼，以及一個空字串的坑

`client.chat.completions.create(model=..., messages=[...])` 拿回一個 `ChatCompletion`：回答在 `choices[0].message.content`，`usage` 是 token 帳單，`model` 是實際回應的模型。notebook 裡有一個可以換模型、改問題的小面板——同一段程式碼，換的只是那個字串。

然後是這個 gateway 上最常見的「沒報錯卻沒答案」：`nemotron-3.5-lightning` 是**推理型**模型，先在心裡想、再開口，而且想得不少（一句自我介紹先想 600 多個 token）。`max_tokens=20` 問 1+1，實測回來的 content 是 `"Here's a thinking process: 1. Analyze User Input…"`——那不是答案，是**被切斷的思考過程**被當成 content 吐出來，`finish_reason='length'`。給到 4096，答案 `1+1=2` 在 content，思考在非標準欄位 `reasoning_content`。`reasoning_tokens` 只有部分來源回報（OpenRouter 會、NIM 是 `None`）——同一個模型名、不同上游的痕跡。結論：對推理型模型 `max_tokens` 要裝得下思考＋答案（本系列一律 4096）。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/litellm-basics/litellm-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 2️⃣–3️⃣ 節：發話、踩坑</a>

## 03 · 兩個同一個入口就能用的能力

**串流**（`stream=True`）：回傳的不是一個物件而是一串 chunk，每個 `delta.content` 是新增的幾個字。notebook 會把每個 chunk 的到達時間畫成階梯圖，推理型模型的圖常有個特徵：**前面一段是平的**（它在想，思考過程不會串流出來），想完文字才一口氣湧出——有時幾秒、有時不到一秒，看落到哪個來源。做聊天介面時，那段空白就是該放「思考中…」的地方。

**向量**（`client.embeddings.create`）：同一把 key、同一個入口，模型換成 `qwen3-embedding-0.6b`，任何一段文字變成 1024 個數字。意思相近的句子方向相近：實測「貓咪喜歡曬太陽」vs「小貓在窗邊打盹」餘弦相似度 **0.54**，vs「今天股市大跌」只有 **0.21**。這個模型回傳的已經是單位向量，內積就是 cosine。這是後面 Qdrant 與 RAG 兩課的地基。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/litellm-basics/litellm-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 4️⃣–5️⃣ 節：串流階梯圖、相似度熱圖</a>

## 04 · 同時發 12 個，親眼看見輪替

批次推論的標準寫法是 `AsyncOpenAI` + `asyncio.gather`：12 發同時出去，牆鐘時間 ≈ 最慢那一發，不是 12 倍（實測序跑要 55–90 秒、並發約 15–20 秒）。但你怎麼知道 gateway 真的在換家？LiteLLM 每個回應都帶一個 header `x-litellm-model-api-base`，用 `with_raw_response` 讀出來，「隨機輪替」就從黑盒變成一張分佈圖。

同時盯著每一發的秒數：同一顆模型在不同來源的延遲不一樣——實測多數 2–5 秒，偶爾一發要等 10–30 秒。失敗的也算進統計（紅色長條）。**看見失敗與慢，本身就是可觀察性**：一家慢了、倒了，另一家照跑，你的程式碼一個字不用改，這正是 gateway 存在的理由。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/litellm-basics/litellm-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 6️⃣ 節：12 發並發、輪替分佈圖</a>

## 05 · 一家不通時：同名多來源和指名單一家差在哪

01 節說過，gateway 把同一顆模型在幾個來源的額度掛在同一個名字下，每一發隨機分給其中一個來源，一家限流或出錯就換下一家；要特定能力時，也可以指名只有一個來源的模型。請 AI 寫一支要送一批請求的程式時，你要做的選擇就是這個：model 填有備援的名字，還是指名單一家。

下面是一個在兩種做法裡選一個的練習。先猜一題，再自己選模型名、把每個來源切成「通」或「限流或出錯」，同時送 12 發，看 04 節那張分佈圖變成什麼樣子、有幾發換家、幾發失敗，找出結果翻轉的地方。

<ac-widget src="./widgets/pool.js" title="一家不通時：切一切來源，看 12 發落在哪裡" height="900">

這裡是一個可以切換的試算，需要 JavaScript 才能操作。它只照 01 節那條規則算（簡化的示意，不是實測）：每一發隨機分到這個名字底下的一個來源，那個來源限流或出錯就換同名的下一個來源，全部不通才算失敗。同時送 12 發，試出來的幾個結果：

- 來源都通：nemotron-3.5-lightning 的 12 發分到 NIM 和 OpenRouter 兩邊，一發都不失敗；gemini-3.5-flash 的 12 發全部由 Google 回，看起來一樣正常。
- 只有一家不通：nemotron-3.5-lightning 的 NIM 限流時，分到 NIM 的那幾發換到 OpenRouter，12 發照樣全部成功，分佈圖上 NIM 那一欄是 0；nemotron-3-ultra 三個來源裡有兩個不通，也一樣全部成功。
- 指名單一家、那一家不通：gemini-3.5-flash 的 Google 限流時，沒有別家可換，12 發全部失敗。
- 同一個名字底下的來源全部不通：不管哪個名字，12 發都失敗。

所以成功與否看不出有沒有換過家，要看分佈圖：一家不通的那段時間，成功的請求全擠到另一家，才證明換家真的有用。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/litellm-basics/litellm-basics_ext.py" target="_blank" rel="noopener">notebook 末節有原本的三道挑戰</a>

<ac-callout type="note">

離開這堂課前記住兩件事：任何認得 `OPENAI_BASE_URL` / `OPENAI_API_KEY` 的工具（curl、LangChain、Open WebUI、aider）兩個變數指過來就能用；正式專案請到 gateway 管理介面自己發一把 key。

</ac-callout>

## 06 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "你手上有一支用官方 `openai` SDK 打 OpenAI API 的程式，現在想改走 LiteLLM gateway 用免費模型。應該怎麼做？",
   "options": [
    "改裝 litellm 的 Python 套件，把呼叫程式碼重寫一遍",
    "建 client 時把 `base_url` 指到 gateway、`api_key` 換成 virtual key，其餘一行不動",
    "到八家供應商各申請一把 key，在程式裡輪流試哪家沒限流",
    "把 `model` 參數改成供應商的 API 網址"
   ],
   "answer": 1,
   "explain": "gateway 的入口長得跟 OpenAI API 一模一樣，官方 SDK 只要兩行設定（`base_url`、`api_key`）就切過去。A 能動，但 litellm 套件是另一套用法，沒必要重寫；C 正是 gateway 要幫你消掉的苦工（限流換家它自動做）；D 搞混了——`model` 永遠是模型名字串，來源選擇是 gateway 的事。"
  },
  {
   "type": "single",
   "q": "用 `nemotron-3.5-lightning` 問「1+1 等於幾」，`max_tokens=20`，沒報錯，但拿到這種回應。最可能的原因是？",
   "options": [
    "gateway 把請求分到別的模型了，回應不是 lightning 的",
    "virtual key 額度用完，回應被砍掉一半",
    "推理型模型先想再答，20 個 token 連思考都裝不下——被切斷的思考被當成 content 吐回",
    "模型不會算數學，在瞎掰"
   ],
   "answer": 2,
   "code": "content = \"Here's a thinking process: 1. Analyze User Input…\"\nfinish_reason = 'length'",
   "explain": "推理型模型的輸出＝思考＋答案，`max_tokens` 要裝得下兩者——`finish_reason='length'` 就是被截斷的鐵證。修法：調大 `max_tokens`（本系列一律 4096），答案就會出現在 content、思考搬去 `reasoning_content`。A 看 `model` 欄位可排除；B 的額度問題會直接回 4xx 錯誤，不會「成功但被砍」；D——給足 token 它答得出 1+1=2。"
  },
  {
   "type": "single",
   "q": "你用 `stream=True` 接推理型模型：送出後好幾秒完全沒有 chunk 到達，然後文字一口氣湧出。最可能的原因是？",
   "options": [
    "網路不穩，chunk 被中間節點緩衝住了",
    "模型在思考——思考過程不會串流出來，想完答案才開始逐字吐",
    "gateway 在排隊等上游額度釋放",
    "`stream=True` 沒生效，其實是一次性回傳"
   ],
   "answer": 1,
   "explain": "這正是串流階梯圖「前段是平的」的原因：推理型模型的思考不會串流出來。A、C 症狀相似但每次都發生就不是網路或排隊；D 不成立——後面有逐字湧出就是串流在動。做聊天介面時，這段空白就是該顯示「思考中…」的地方。"
  },
  {
   "type": "single",
   "q": "你要對 300 筆客訴各做一次摘要。實測序跑 12 筆要 55–90 秒，全部跑完等不下去。最佳做法是？",
   "options": [
    "改用 `AsyncOpenAI` + `asyncio.gather` 並發送出，牆鐘時間 ≈ 最慢那一發",
    "把 300 筆串成一個超長 prompt，一次請模型全部摘要",
    "換更大的 `nemotron-3-ultra`，大模型跑得快",
    "多開幾個 Python 行程，每個行程各自序跑一段"
   ],
   "answer": 0,
   "explain": "批次推論的標準解就是並發：12 發同時出去約 15–20 秒，不是 12 倍時間，而且 gateway 的多來源輪替正好吃得下這種併發。B 能執行但有副作用——長輸入容易超限、輸出對不回哪一筆；C 方向相反，550B 只會更慢；D 做得到但等於自己土砲 asyncio 已經給你的東西。"
  },
  {
   "type": "single",
   "q": "你想驗證 gateway 真的在 NVIDIA NIM 與 OpenRouter 之間輪替，而不是嘴上說說。應該怎麼做？",
   "options": [
    "看回應物件的 `model` 欄位是哪家",
    "多問幾次，比較回答的文字風格像不像同一家",
    "到兩家供應商的後台各自查用量有沒有增加",
    "用 `with_raw_response` 讀每個回應的 `x-litellm-model-api-base` header，統計分佈"
   ],
   "answer": 3,
   "explain": "LiteLLM 每個回應都帶 `x-litellm-model-api-base`，讀出來統計，「隨機輪替」就從黑盒變成一張分佈圖——這正是課裡 12 發並發那格做的事。A 不行：兩個來源掛的是同一個模型名，`model` 欄位看不出來源；B 不可靠；C 做得到但繞遠路，而且gateway 的上游後台不一定在你手上。"
  }
 ]
}
</script>
</ac-quiz>
