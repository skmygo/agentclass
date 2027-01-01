---
title: "AI Agent 與 MCP：模型長出手腳"
summary: "模型自己決定「這題要查天氣」並吐出 JSON——四步實測 trace 重播，拆穿 function calling 的水電工程，順便看懂 MCP 為什麼是 AI 界的 USB。"
video: https://youtu.be/Qsy8RAKNN0A
legacy_lab:
  path: content/genai-intro/genai-agents/lesson.py
  kind: browser
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 genai-intro/genai-agents（tag legacy-2026-12-10）轉換而來。 -->

上一課的模型只會「想」，這一課它長出手腳。但「Agent 呼叫工具」不是魔法——模型只是**吐出一段 JSON 文字**，動手的從頭到尾是你的程式。按「下一步」把一次真實互動一步步播出來（模型輸出為實測紀錄，天氣是教學用模擬資料）：

<ac-legacy>
<div class="hero-demo" id="agent-demo">
  <div class="tabs" id="agent-tabs"></div>
  <div class="stage" id="agent-stage"></div>
  <div class="ctrl">
    <button type="button" class="step-btn" id="agent-next">下一步 ▸</button>
    <button type="button" class="reset-btn" id="agent-reset">重播</button>
    <span class="pos" id="agent-pos"></span>
  </div>
  <div class="src">實測紀錄：qwen3.5-2b、temperature=0、2026-08。</div>
</div>
</ac-legacy>

<ac-callout type="note">

實驗場是一份真的 Python notebook，按上方「實驗場」區塊的按鈕在 molab 開啟，登入後按 Fork 就能執行。每個實驗都有滑桿與選項可以拉，拉完立刻重算——這是你的沙盒，盡量玩。

</ac-callout>

## 01 · Agent：會拆任務、用工具、看回饋的迴圈

<ac-callout type="key" title="一句話重點">

AI Agent ＝ 模型（大腦）＋ 工具（手腳）＋ **迴圈**（身體）——能自主拆任務、呼叫工具、根據執行結果決定下一步的系統。

</ac-callout>

純聊天模型只能靠訓練時背下來的知識答題；Agent 多了三件事：**決策**（這個問題需不需要查工具？）、**行動**（發出工具呼叫）、**回饋**（拿到結果後修正或收尾）。開場那個播放器就是最小的完整迴圈——連「什麼是光合作用」它判斷不用查工具、直接回答，也是決策的一部分。

整個迴圈的骨架用虛擬碼寫出來只有五行——注意**模型從沒真的「執行」任何東西**：

```python
while True:
    reply = 呼叫模型(messages)            # 模型只會產生文字
    if 不是工具呼叫(reply): break          # 沒有 JSON → 它決定直接回答
    result = 執行工具(解析JSON(reply))     # 動手的是你的程式
    messages += [reply, result]           # 結果塞回對話，讓模型看到
```

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-agents/lesson.py" target="_blank" rel="noopener">到實驗場 1️⃣ 親手跑一次這個管線</a>

## 02 · Tool Calling：模型用嘴巴呼叫、你用程式執行

<ac-callout type="key" title="一句話重點">

模型呼叫外部工具的機制——模型輸出結構化的呼叫請求（JSON），**執行與回填結果都是你的程式的事**。

</ac-callout>

我們在開場用的是「手工版」：system prompt 裡寫規則、要模型只輸出一行 JSON。正式的 API 把這件事標準化了——你用 schema 宣告工具，模型回專門的 tool-call 欄位。兩大家的寫法（真實 API）：

```python
# OpenAI：tools 是 function 清單
resp = client.chat.completions.create(
    model="gpt-4o",
    messages=[{"role": "user", "content": "台北天氣如何？"}],
    tools=[{
        "type": "function",
        "function": {
            "name": "get_weather",
            "description": "查詢城市目前天氣",
            "parameters": {
                "type": "object",
                "properties": {"city": {"type": "string"}},
                "required": ["city"],
            },
        },
    }],
)
resp.choices[0].message.tool_calls   # 模型的呼叫請求在這
```

```python
# Anthropic：input_schema 直接放頂層
resp = client.messages.create(
    model="claude-opus-5",
    max_tokens=1024,
    messages=[{"role": "user", "content": "台北天氣如何？"}],
    tools=[{
        "name": "get_weather",
        "description": "查詢城市目前天氣",
        "input_schema": {
            "type": "object",
            "properties": {"city": {"type": "string"}},
            "required": ["city"],
        },
    }],
)   # 回應裡 type=="tool_use" 的區塊就是呼叫請求
```

不管哪一家，水電工程都一樣：**解析 → 執行 → 把結果塞回 messages → 再呼叫模型**。實驗場 2️⃣ 還會算給你看：因為 API 無狀態，每一輪都要重送全部歷史——agent 的上下文帳就是這樣滾大的。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-agents/lesson.py" target="_blank" rel="noopener">到實驗場 2️⃣ 看 agent loop 的上下文帳</a>

## 03 · MCP：AI 工具界的 USB 接口

<ac-callout type="key" title="一句話重點">

MCP（Model Context Protocol）是工具接入的**開放標準**——把「M 個應用 × N 個工具」的客製配接地獄，變成「M＋N」份標準接口。

</ac-callout>

上一節的 `get_weather` 只活在你自己的程式裡；想讓 Claude Desktop、IDE、別人的 agent 也能用它，難道每家都寫一次配接？MCP 的答案：工具包成 **MCP server**（寫一次，誰都能接），應用實作 **MCP client**（寫一次，什麼工具都能接）。實驗場 3️⃣ 把 4×6＝24 條客製配接線 vs 4＋6＝10 條標準線畫給你看。

用 FastMCP 把函式包成 server 只要一個修飾器——docstring 就是給模型看的說明書，寫得好不好直接決定模型用不用得對：

```python
from fastmcp import FastMCP

mcp = FastMCP("weather")

@mcp.tool
def get_weather(city: str) -> dict:
    """查詢城市目前天氣，回傳氣溫、天氣狀況與降雨機率。"""
    return weather_db[city]

mcp.run()
```

<ac-legacy>
<p class="src">
  想真的動手架一個？本站的 <a href="../../llm-apps/mcp-servers/">MCP server 實作課</a>（LLM 應用開發系列）從零寫到部署。
</p>
</ac-legacy>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-agents/lesson.py" target="_blank" rel="noopener">到實驗場 3️⃣ 看 M×N 地獄怎麼被解掉</a>

## 04 · 生態系名詞一次看：A2A、AG-UI、Skills、Multi-Agent

<ac-callout type="key" title="一句話重點">

MCP 管「Agent 連工具」；**A2A** 管「Agent 連 Agent」、**AG-UI** 管「Agent 連使用者介面」——各管一段線路的協定。

</ac-callout>

**Agent Skills** 是另一種打包能力的方式：把「怎麼做某件事」的知識寫成 `SKILL.md`（說明文件＋腳本），agent 需要時才載入全文——這叫**漸進式披露**，工具說明書不用一開始全塞進上下文：

```markdown
---
name: brand-guidelines
description: 產出行銷素材時套用公司的品牌規範（何時用：寫文案、做簡報）
---

# 品牌規範
主色 #1A73E8、標語一律「...」、禁用詞清單如下…
```

模型平常只看得到 `name` 和 `description` 兩行；判斷用得上，才把整份文件讀進來。

**Multi-Agent** 則是讓多個 agent 分工協作（一個查資料、一個寫報告、一個審稿）。常見框架的長相（真實 API）：

```python
# CrewAI：用角色描述定義 agent
from crewai import Agent
researcher = Agent(
    role="研究員",
    goal="蒐集主題的最新資料",
    backstory="你是嚴謹的產業分析師",
)

# LangGraph：把 agent 流程畫成狀態圖
from langgraph.graph import StateGraph
graph = StateGraph(State)
graph.add_node("research", research_node)
graph.add_edge("research", "write")
```

新手判斷準則：**一個 agent＋多個工具能解的，就別急著上 multi-agent**——多 agent 代表多倍的上下文成本與更難除錯的訊息流，是「需要才加」的架構。

## 05 · 本課名詞速查卡

發講義用的濃縮版——一個名詞一句話：

- **AI Agent**：能自主拆任務、呼叫工具、根據執行回饋決定下一步的系統——模型是大腦，**迴圈是身體**。
- **Tool / Function Calling**：模型呼叫外部工具的機制：模型輸出 JSON 呼叫請求，**執行與回填是你的程式**。
- **MCP**：AI 工具界的「USB 接口」：工具包成 server、應用實作 client，**M×N 配接變 M+N**。
- **A2A / AG-UI**：分別管「Agent 連 Agent」與「Agent 連 UI」的協定——跟 MCP 各管一段線路。
- **Agent Skills**：用 SKILL.md 打包可重用能力，靠**漸進式披露**（先看兩行摘要、用到才載全文）省上下文。
- **Multi-Agent**：多智能體分工協作（CrewAI／LangGraph／AutoGen）——威力大、成本與除錯難度也大，**需要才加**。

## 06 · 六個情境：結果怎麼回、說明怎麼寫、能不能收

前面幾節講的事，自己做 agent 或請 AI 幫你做的時候，會變成一個個小判斷：工具查不到資料怎麼辦、結果沒塞回對話會怎樣、上下文帳變大代表什麼、給模型看的說明怎麼寫、沒呼叫工具能不能收、怎麼交代 AI 幫你加一個工具。下面六個情境，每一題先想一下你會怎麼判斷，再點選項，點下去就看得到為什麼；選錯可以直接改選。

<ac-widget src="./widgets/situations.js" title="六個情境，各選一個" height="1300">

（互動載入失敗時的文字版）

1. **天氣工具查不到花蓮，程式該怎麼做？** 把「查不到花蓮的資料」當成工具結果塞回對話，再呼叫一次模型。查不到也是一種結果；模型看得到，才能修正或收尾。什麼都不回，模型不知道發生了什麼；直接停下來，使用者什麼都拿不到。
2. **工具查到了台北的天氣，但結果沒塞回對話，下一輪模型知道嗎？** 不知道。它只看得到對話裡有什麼；模型從沒真的執行任何東西，API 也不會自己記住上一輪。
3. **每一輪送出去的內容越來越長、費用越來越高，代表什麼？** 正常。API 無狀態，每一輪都要重送全部歷史，輪數越多上下文帳越大。不是模型在重複；也不能把前面的對話刪掉，那裡面有之前查到的結果。
4. **計算機工具的說明怎麼寫？** 寫清楚做什麼、要給什麼、回什麼，以及什麼時候該用、什麼時候不該用。只寫「計算工具」看不出用途；貼上程式內部怎麼寫，模型用不到。
5. **問「什麼是光合作用？」，agent 沒呼叫工具直接回答，能收嗎？** 能收。判斷這題不需要工具也是決策的一部分。要確認天氣工具有沒有接好，要拿真的需要查天氣的問題去試。
6. **怎麼請 AI 幫你加一個查天氣的工具？** 說清楚工具要給什麼、回什麼，說明裡寫什麼時候該用，查不到時把「查不到」塞回對話，做完用一題該查、一題不該查的問題各跑一次給你看。只說「加個天氣功能」太少；「讓模型自己上網查」行不通，動手的是你的程式。

</ac-widget>

想自己動手跑，可以到實驗場。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-agents/lesson.py" target="_blank" rel="noopener">到實驗場 4️⃣ 的實驗區開工</a>

## 07 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "公司有 3 套 AI 助理（客服、內部知識庫、IDE 外掛），要接進 5 個內部系統（訂單、庫存、HR、行事曆、監控）。工程師報告：「每套助理對每個系統都要寫一次串接，共 15 份配接程式，維護不動了。」最合適的方向是？",
   "options": [
    "挑一套最重要的助理，其他兩套下線，減少配接數量",
    "把 5 個系統各包成 MCP server、3 套助理各實作 MCP client——配接從 3×5=15 份變 3+5=8 份，之後每加一個系統只要多寫一份 server",
    "把 15 份配接程式集中到同一個 repo，統一 code review",
    "訓練一個懂全部內部系統的專屬模型，就不需要工具串接了"
   ],
   "answer": 1,
   "explain": "這就是 MCP 要解的 N×M 配接地獄：讓「工具端寫一次、應用端寫一次」取代「每對組合寫一次」。關鍵收益在**增量成本**——第 6 個系統上線時，MCP 架構只要多一份 server，舊架構要多寫 3 份配接。A 是砍需求不是解問題；C 只是把 15 份程式放整齊，維護量沒變；D 方向錯得深——模型「知道」系統規格也拿不到即時資料（今天的庫存、現在的訂單），存取即時／私有資料正是工具存在的理由，何況重訓模型的成本遠高於寫接口。"
  },
  {
   "type": "single",
   "q": "同事寫的 agent loop 如下。實測時模型第一輪正確輸出了工具呼叫 JSON、工具也成功執行，但模型接下來不是又喊一次要呼叫同一個工具，就是憑空編一個天氣。bug 在哪？",
   "options": [
    "while True 沒有次數上限，模型陷入無窮迴圈",
    "parse_json 沒有處理模型輸出多包文字的情況",
    "工具結果 result 從來沒被塞回 messages——模型下一輪看到的對話停在「我要呼叫工具」，根本不知道結果，只能重呼叫或瞎編",
    "assistant 訊息不該由程式 append，API 會自己記住"
   ],
   "answer": 2,
   "code": "while True:\n    reply = call_model(messages)\n    if not is_tool_call(reply):\n        break\n    result = run_tool(parse_json(reply))   # 有執行、有拿到結果\n    messages.append({\"role\": \"assistant\", \"content\": reply})\n    # 然後直接進下一輪…",
   "explain": "順著訊息流走一遍就看到了：loop 把模型的呼叫（assistant）塞回去了，卻沒把 `result` 塞回去。模型是無狀態的——它只知道 messages 裡有什麼，工具在你程式裡跑得再成功，沒寫進對話就等於沒發生，於是它只能再喊一次（重複呼叫）或硬答（幻覺）。修法：append 完 assistant 後，再 append 一則帶工具結果的訊息。A 描述的是症狀不是病因（加上限只會讓它「早點失敗」）；B 是真實世界該防的另一個坑，但題目說了第一輪解析成功；D 恰好說反——API 無狀態，正因為它不會自己記住，你才要把每一則都塞回去。"
  },
  {
   "type": "single",
   "q": "你要做一個「查訂單狀態、查退貨政策、算運費」的客服 agent。同事提議：「上 Multi-Agent 架構吧——訂單 agent、政策 agent、運費 agent，再加一個總指揮 agent 分派任務。」你該怎麼判斷？",
   "options": [
    "同意——多 agent 分工明確，一定比單一 agent 強",
    "先做「一個 agent＋三個工具」：這三件事本質是三次工具呼叫，單一 agent 就能決策；multi-agent 的多倍上下文成本與除錯難度，等單一 agent 真的不夠用再上",
    "都不用——把三種問題的答案寫成 FAQ 讓模型背下來就好",
    "用 A2A 協定把三個外部 agent 接起來，不用自己寫"
   ],
   "answer": 1,
   "explain": "架構選型的原則是從簡單的開始：這三個能力都是「一次工具呼叫拿結果」的形狀，一個 agent 配三個工具就能決策要用哪個——正是本課播放器示範的迴圈。Multi-agent 才有的代價：每個 agent 各自維護一份滾大的 messages（上下文成本翻倍）、agent 之間的訊息流更難追蹤除錯。它的主場是「子任務本身就需要多輪推理與各自的長上下文」（例如一個查資料、一個寫長報告）。A 是把架構當信仰；C 答不了「我的訂單到哪了」——即時資料必須查工具；D 拿協定當架構——A2A 解的是「agent 之間怎麼講話」，不解「該不該拆成多個 agent」。"
  },
  {
   "type": "single",
   "q": "你把天氣工具包成了 MCP server，模型卻常常在該查天氣時不查、直接瞎猜。檢查程式發現工具長這樣。最該修的是什麼？",
   "options": [
    "回傳型別要改成 str，模型看不懂 dict",
    "MCP server 要換成 OpenAI function calling 才穩定",
    "weather_db 查詢要加上 try/except",
    "函式名 gw、參數名 c、docstring「util v2」對模型全是謎語——工具說明書是給模型看的教材，改成 get_weather(city) 並把「做什麼、參數是什麼、何時該用」寫進 docstring"
   ],
   "answer": 3,
   "code": "@mcp.tool\ndef gw(c: str) -> dict:\n    \"\"\"util v2\"\"\"\n    return weather_db[c]",
   "explain": "模型決定「要不要用工具」的唯一依據，就是工具的名字、參數名與說明文字——它看不到你的程式碼實作。`gw(c)`＋「util v2」提供的資訊量是零，模型自然不知道這工具能查天氣，只好用背下來的知識瞎猜。命名清楚、docstring 寫明「查詢城市目前天氣，回傳氣溫、天氣狀況與降雨機率」，行為立刻改變——「改一句說明書、模型行為就變」是 agent 開發最划算的一根槓桿。A 無中生有，結構化的 dict 對模型完全可讀；B 搞錯層次，OpenAI 與 MCP 的工具一樣靠 description 決策，換協定救不了空白說明書；C 是好習慣，但解的是執行期錯誤，不是「模型不來呼叫」。"
  }
 ]
}
</script>
</ac-quiz>
