---
title: "讓模型做事：Tool calling、結構化輸出與看圖"
summary: "模型不回答而是「請幫我呼叫 get_weather」——兩回合、迴圈、跨模型實測誰能用； json_schema 嚴格輸出與 drop_params 默默失效的陷阱；畫一個紅圓問誰真的看得到圖。"
video: https://youtu.be/Yipiu5PCu2Y
legacy_lab:
  path: content/llm-apps/litellm-tools/litellm-tools_ext.py
  kind: external
  note: "這份 notebook 寫死了舊版網站自架的 LLM 閘道（LiteLLM gateway）網址與一把教學用金鑰；那個閘道不保證繼續提供，呼叫模型的格子可能失敗。要自己跑，請把 notebook 開頭的 `BASE_URL`、`API_KEY` 換成你自己的 OpenAI 相容端點（例如自架的 LiteLLM）。不呼叫模型的格子不受影響。"
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 llm-apps/litellm-tools（tag legacy-2026-12-10）轉換而來。 -->

上一課模型只是回話。要把它放進程式裡**做事**，關鍵是這個動作：模型不直接回答，而是回一個「請幫我呼叫 `get_weather(city="台北")`」的結構化請求，你執行完把結果餵回去，它再寫最終答案。這就是所有 Agent 的地基。先看一次完整的兩回合：

<ac-legacy>
<div class="hero-demo" id="tc-demo">
  <div class="row">
    <span style="font-size:13.5px;font-weight:800">問：</span>
    <button class="q active" data-q="weather">台北現在天氣怎麼樣？</button>
    <button class="q" data-q="math">1+1=?</button>
    <span style="flex:1"></span>
    <button class="go" id="tc-step">▶ 送出問題</button>
  </div>
  <div class="log" id="tc-log"></div>
</div>
</ac-legacy>

<ac-callout type="note">

這三種能力都走同一個 gateway、同一把 key，但**各家支援程度差很多**——notebook 的每一節除了示範，都會掃一遍可用模型產出「誰能用」的結論表。

</ac-callout>

## 01 · 說明書、兩回合、然後把它包成迴圈

工具對模型來說是一份**說明書**：名字、做什麼、參數長什麼樣（JSON Schema）。這是 OpenAI 訂的格式，gateway 會翻譯給各家。第一回合帶著 `tools=` 送出，回應的 `message.content` 是空的、`tool_calls` 裡有一筆 `get_weather`，`arguments` 是 JSON **字串**（要 `json.loads`）。

第二回合最容易搞錯：對話紀錄要按順序塞三樣東西——

```python
messages = QUESTION + [
    {"role": "assistant", "content": "",          # ① 模型的 tool call 回合（手組 dict）
     "tool_calls": [{"id": call.id, "type": "function",
                     "function": {"name": call.function.name,
                                  "arguments": call.function.arguments}}]},
    {"role": "tool", "tool_call_id": call.id,     # ② 你的執行結果，id 要對上
     "content": json.dumps({"weather": "晴", "temp_c": 31}, ensure_ascii=False)},
]
r2 = client.chat.completions.create(model=..., messages=messages, tools=TOOLS)   # ③ 再問一次
```

為什麼手組 dict 而不是直接塞 SDK 物件？序列化後 `content` 是 `null`、欄位齊全度依供應商而異，有的相容層會 400。手組最可攜。真實程式把兩回合包成一個迴圈：只要模型還在要求工具就執行、餵回、再問；問「1+1」它會直接回答——**用不用工具是模型自己判斷的**。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/litellm-tools/litellm-tools_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣–3️⃣ 節：說明書、兩回合、run_with_tools</a>

## 02 · 誰能可靠地呼叫工具？

同一段程式、同一個問題，掃遍 gateway 上能用的對話模型。實測（2026-08-20）：

| 模型 | 結果 | 備註 |
|---|---|---|
| `nemotron-3.5-lightning` | ✅ | 本系列預設模型；會把 `city` 翻成 `"Taipei"`，假天氣函式要接受英文別名 |
| `nemotron-3-ultra` | ✅ | tool call 回合的 `content` 是 `None`（不是空字串） |
| `gpt-oss-120b`（Groq） | ✅ | 約 1 秒 |
| `gemini-3.5-flash` | ✅ | 約 1.3 秒 |
| `cf-gpt-oss-120b` | ✅ | 參數裡的中文被 `\u` 跳脫，`json.loads` 後一樣 |
| `deepseek-v4-flash` | ❌ | HTTP 402：上游（HuggingFace）月額度用完 |

這張表在 notebook 裡是**活的**——你執行時會重跑一次，結果可能跟今天不同。這正是重點：供應商行為會變，pipeline 要依賴某個能力之前，自己掃一遍。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/litellm-tools/litellm-tools_ext.py" target="_blank" rel="noopener">到 notebook 的 4️⃣ 節：掃描所有模型</a>

## 03 · 逼模型吐合法 JSON，以及一個「默默失效」的陷阱

沒有約束時，問「抽取人物資料」模型會回一段漂亮的 markdown、欄位名還自己取（「姓名」「興趣」）。加上 `response_format={"type": "json_schema", ...}` 並設 `strict: True`，輸出就是一行嚴格照 schema 的 JSON：`{"name":"小明","age":12,"city":"台北","hobbies":["籃球","圍棋"]}`，`age` 是真的 `int`。

陷阱：gateway 開了 `drop_params`——某家不認得 `response_format`，這個參數會被**悄悄拿掉**，呼叫不報錯、輸出看似正常、實則毫無約束。更陰險的是 `nemotron-3-ultra` 這種**同一個模型名背後三個上游**的情況：實測這一發嚴格照 schema、下一發回一張 markdown 表格（`json.loads` 當場炸掉），取決於落到哪家；`nemotron-3.5-lightning` 的兩個來源實測都遵守，但別把這當保證。所以驗收標準不是「有沒有報錯」，而是**逐欄驗證輸出型別**——notebook 的 `validate()` 就在做這件事，示範格也寫成「解析失敗就解釋原因」而不是直接崩潰。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/litellm-tools/litellm-tools_ext.py" target="_blank" rel="noopener">到 notebook 的 5️⃣ 節：schema、逐欄驗證、掃描</a>

## 04 · 把圖片塞進訊息——用已知答案驗證

多模態訊息 = `content` 變成一個陣列：文字塊 + 圖片塊（data URL 或公開網址）。為了確認模型「真的看到圖」而不是瞎掰，notebook 當場用 Pillow 畫一張**白底紅色圓形**——答案已知，答對才算。實測只有 `gemini-3.5-flash` 答「圖片中是一個紅色的圓形」；其他模型不是 400 就是 404（本系列預設的 `nemotron-3.5-lightning` 也不吃圖）。結論：圖片任務要**指名**看得懂圖的模型，別丟給多來源的群組名，它會輪到不吃圖的家。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/litellm-tools/litellm-tools_ext.py" target="_blank" rel="noopener">到 notebook 的 6️⃣ 節：畫圖、問圖、掃描</a>

## 05 · 選哪個、代表什麼、能不能收

前面四節講了工具怎麼交給模型、誰能可靠地用、怎麼逼出合法 JSON、怎麼確認模型真的看到圖。下面九張情境卡把它們拿來用：每張選一個你認為對的，選了馬上看到為什麼；選錯可以再選。

<ac-widget src="./widgets/judge.js" title="九張情境卡：先判斷，再看為什麼" height="480">

這裡是九張可以點選的情境卡，需要 JavaScript 才能操作。九個情境與答案：說明書裡有查天氣和換算貨幣兩個工具時，兩份都送出、讓模型依問題挑；原文常常沒寫的 email 欄位，在嚴格照 schema 輸出時要允許它是空的；工具查不到城市時，把錯誤訊息當成這次的執行結果餵回去再問；上線前要依賴 tool calling，就自己把模型再掃一遍；問「1+1」時模型沒有要求任何工具是正常的；加了照 schema 輸出的參數沒報錯，只代表請求送到了，要逐欄驗證輸出；第一回合的工具請求裡，工具名與參數對得上問題，可以當挑對工具的證據；逐欄驗證通過的那一發 JSON 可以收；用白底紅圓這種已知答案的圖驗證看圖能力，才是能收的證據。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/litellm-tools/litellm-tools_ext.py" target="_blank" rel="noopener">notebook 末節有原本的三道挑戰</a>

## 06 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "第一回合模型回了 `tool_calls`，你執行 `get_weather` 拿到 `{\"weather\": \"晴\", \"temp_c\": 31}`。要讓模型寫出最終答案，下一步應該怎麼組 messages？",
   "options": [
    "直接把 SDK 回傳的 message 物件 append 進 messages，再補一則 tool 訊息",
    "開新對話，把結果寫進 user 訊息：「查到台北是晴、31 度，請回答剛才的問題」",
    "手組 assistant dict（含原本的 `tool_calls`）＋一則 `role: \"tool\"`、`tool_call_id` 對上的訊息，接在原對話後再呼叫一次",
    "只 append 一則 `role: \"tool\"` 訊息就好——結果都在裡面了，assistant 那筆可以省"
   ],
   "answer": 2,
   "explain": "對話紀錄要按順序塞三樣：user 原話、模型的 tool call 回合（手組 dict）、你的 `role: \"tool\"` 結果（id 要對上）。A 有副作用——SDK 物件序列化後 `content` 是 `null`、欄位齊全度依供應商而異，有的相容層會 400，手組最可攜；B 能動，但丟掉了 tool 協定——多工具、多回合時對不回哪次呼叫，迴圈就寫不下去；D 少了 assistant 的 `tool_calls` 回合，tool 訊息的 `tool_call_id` 沒有對象，整段紀錄不成立。"
  },
  {
   "type": "single",
   "q": "用同一段程式、同一份 `TOOLS` 掃遍所有模型，某家的結果是 ⚠️：沒報錯、`tool_calls` 是空的，content 直接是一段編出來的天氣描述。最可能的原因是？",
   "options": [
    "`max_tokens` 太小，tool call 被截斷了",
    "virtual key 在這家的額度用完了，gateway 退回純文字模式",
    "工具說明書的 JSON Schema 寫錯，模型看不懂",
    "這個模型不支援（或忽略了）`tools` 參數，把問題當一般聊天回答"
   ],
   "answer": 3,
   "explain": "掃描的三種結果裡最陰險的就是 ⚠️：不報錯、也不呼叫工具，直接瞎掰天氣——「沒報錯」不等於「支援」，這正是 pipeline 依賴某個能力前要自己掃一遍的理由。A 截斷會留下 `finish_reason='length'` 的痕跡（上一課踩過）；B 額度問題是直接報 HTTP 錯——實測 deepseek-v4-flash 回 402，是 ❌ 不是 ⚠️；C 用別的模型就能排除——同一份說明書在其他家都正常發出 `get_weather`。"
  },
  {
   "type": "single",
   "q": "你用 `nemotron-3-ultra` 配 `response_format` 的 json_schema 模式抽資料。上一發輸出嚴格照 schema，這一發卻拿到這樣的結果。最可能的原因是？",
   "options": [
    "模型名背後有多個上游，這發落到不認得 `response_format` 的家——`drop_params` 把參數悄悄拿掉，不報錯但毫無約束",
    "schema 的 `strict: True` 寫錯位置，約束沒生效",
    "prompt 沒明確要求 JSON，要在訊息裡再寫一次「請輸出 JSON」",
    "這家供應商當下負載太高，自動退化成純文字模式"
   ],
   "answer": 0,
   "code": "content = \"| 欄位 | 值 |\\n|---|---|\\n| 姓名 | 小明 |…\"   # 一張 markdown 表格\njson.loads(content)  → json.JSONDecodeError",
   "explain": "`nemotron-3-ultra` 背後三個上游，遵不遵守 schema 取決於這發落到哪家；不支援的那家經 `drop_params` 把 `response_format` 悄悄拿掉——呼叫不報錯、實則毫無約束。修法：驗收改成逐欄驗證型別（notebook 的 `validate()`），或改用實測來源都遵守的模型（lightning 兩個來源實測都遵守，但別當保證）。B 若是寫法錯，每一發都會壞，不會這發好、下發壞；C 治標不治本——沒有 schema 約束時模型愛怎麼包就怎麼包；D——供應商不會因為忙就丟掉你的參數，會丟參數的是 `drop_params`。"
  },
  {
   "type": "single",
   "q": "你要做「使用者上傳圖片，模型描述內容」的功能，走這個 gateway。應該怎麼做？",
   "options": [
    "用本系列預設的 `nemotron-3.5-lightning`——前面每一節它都通過了",
    "`content` 寫成文字塊＋圖片塊的陣列，模型指名實測看得懂圖的那家（`gemini-3.5-flash`）",
    "把圖片的 base64 字串直接貼進一般文字 prompt，請模型自行解碼",
    "丟給多來源的 `nemotron-3-ultra`——來源多，總會輪到一家看得懂圖的"
   ],
   "answer": 1,
   "explain": "多模態訊息＝`content` 從字串變成陣列（文字塊＋圖片塊），而且模型要指名：用「白底紅圓」這種已知答案實測，整排掃下來只有 `gemini-3.5-flash` 答對。A 不行——本系列預設的 lightning 不吃圖，丟過去不是 400 就是 404；C 是誤解——文字通道進去的 base64 對模型只是一串亂碼，它沒有把字串還原成影像的能力；D 正是本課點名的陷阱：gateway 的輪替不看能力，會輪到不吃圖的家。"
  }
 ]
}
</script>
</ac-quiz>
