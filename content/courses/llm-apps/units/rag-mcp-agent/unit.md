---
title: "壓軸：RAG 變成 AI 的工具"
summary: "LiteLLM × FastMCP × Qdrant：把檢索包成 MCP 工具，模型自己決定何時翻手冊、查什麼、查幾段——看它一次合併兩個章節、遇到 1+1 連工具都不碰。"
video: https://youtu.be/wBKR8OJgARY
legacy_lab:
  path: content/llm-apps/rag-mcp-agent/rag-mcp-agent_ext.py
  kind: external
  note: "這份 notebook 寫死了舊版網站自架的 LLM 閘道（LiteLLM gateway）網址與一把教學用金鑰；那個閘道不保證繼續提供，呼叫模型的格子可能失敗。要自己跑，請把 notebook 開頭的 `BASE_URL`、`API_KEY` 換成你自己的 OpenAI 相容端點（例如自架的 LiteLLM）。不呼叫模型的格子不受影響。"
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 llm-apps/rag-mcp-agent（tag legacy-2026-12-10）轉換而來。 -->

前五課的零件全部到齊，組成一台會**自己翻手冊**的客服。跟上一課的差別只有一個但很關鍵：上一課是**我們**決定每題都先檢索；這一課把檢索包成 MCP 工具，**模型自己決定**要不要查、查什麼、查幾段。選一個問題，看請求怎麼走完整條管線（內容是 notebook 的實測紀錄）：

<ac-legacy>
<div class="hero-demo" id="ag-demo">
  <div class="qs" id="ag-qs"></div>
  <div class="pipe">
    <div class="box llm" data-b="llm">LLM<small>nemotron-3.5-lightning · 經 LiteLLM</small></div>
    <div class="box mcp" data-b="client">MCP Client<small>agent 迴圈</small></div>
    <div class="box mcp" data-b="server">FastMCP 伺服器<small>search_handbook()</small></div>
    <div class="box qd" data-b="qd">Qdrant<small>embedding + 最近鄰</small></div>
  </div>
  <div class="trace" id="ag-trace"><div class="step" style="border-color:var(--grid);color:var(--ink-soft)">選一個問題開始。</div></div>
</div>
</ac-legacy>

<ac-callout type="note">

這堂課用到第 1 課的 gateway、第 2 課的 tool calling 迴圈、第 3 課的 FastMCP、第 4 課的 Qdrant、第 5 課的 RAG——沒看過前面也能跑，但每一節會指回對應的課。

</ac-callout>

## 01 · 把檢索包成工具，說明書寫給模型看

```python
mcp = FastMCP("山茶屋知識庫",
    instructions="回答顧客關於山茶屋貓咪咖啡廳的任何問題之前，先用 search_handbook 查手冊。")

@mcp.tool
def search_handbook(query: str, top_k: int = 3) -> list[dict]:
    """在山茶屋店務手冊裡做語意搜尋，回傳最相關的段落（含相似度分數 0–1）。
    回答任何關於營業時間、規定、貓咪、會員、停車、活動的問題前都應先呼叫。"""
    return [{"title": h.payload["title"], "score": round(h.score, 3), "text": h.payload["text"]}
            for h in retrieve(query, top_k)]

@mcp.tool
def list_sections() -> list[str]:
    """列出手冊的所有章節標題。想知道手冊涵蓋哪些主題時呼叫。"""
    return [c["title"] for c in chunks]
```

**docstring 就是給模型看的使用說明**——寫清楚「什麼情況該呼叫」，模型的決策品質差很多。`instructions` 則是整台伺服器的說明，客戶端可以拿去當 system prompt 的一部分。知識庫本身（手冊、切段、批次 embedding、記憶體 Qdrant）是上一課的四步濃縮成一格。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/rag-mcp-agent/rag-mcp-agent_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣–2️⃣ 節：知識庫、兩個工具</a>

## 02 · 三行把 MCP 說明書變成 OpenAI tools，迴圈照第 2 課

```python
def mcp_to_openai_tools(tools):
    return [{"type": "function",
             "function": {"name": t.name, "description": t.description, "parameters": t.input_schema}}
            for t in tools]

# agent 迴圈裡唯一的改動：工具透過 MCP Client 呼叫
res = await c.call_tool(tc.function.name, json.loads(tc.function.arguments))
msgs.append({"role": "tool", "tool_call_id": tc.id, "content": json.dumps(res.data, ensure_ascii=False)})
```

這座橋讓**任何** MCP 伺服器的工具都能給**任何** OpenAI 相容的模型用。兩個實務細節：工具出錯要把錯誤訊息當 tool 結果**餵回去**（模型會自我修正），不要讓例外炸掉迴圈；每一步記進 `trace`——那是你 debug agent 唯一的眼睛，notebook 把它畫成時間軸。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/rag-mcp-agent/rag-mcp-agent_ext.py" target="_blank" rel="noopener">到 notebook 的 3️⃣–4️⃣ 節：橋接、ask_agent、第一個問題</a>

## 03 · 它什麼時候查、查什麼、怎麼合併

<ac-legacy>
<div class="recap">
  <div><b>合併兩個章節</b>「週二中午想去順便停車」→ 一次查 <span class="kbd">query="週二 中午 停車"</span>，答案引「營業時間」＋「交通與停車」兩個來源。</div>
  <div><b>換一個工具</b>「手冊有哪些章節？」→ 不做語意搜尋，改呼叫 <span class="kbd">list_sections</span>。</div>
  <div><b>不用工具</b>「1+1 等於多少？」→ 多半零次工具呼叫直接答 2；偶爾會字面地先查一次 <span class="kbd">1+1</span> 再說手冊裡沒有。</div>
</div>
</ac-legacy>

這三個行為都不是我們寫的 if-else，是模型讀了說明書與 system prompt 之後的判斷。說明書是有用的：沒加「query 請用繁體中文」那句之前，它會用英文 `"parking"` 去搜繁中手冊、漏掉週二公休；加一句就改掉了。第三個問題則示範小模型對規矩更字面，LEVEL 3 讓你調它。notebook 末尾有輸入框，換你問客服。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/rag-mcp-agent/rag-mcp-agent_ext.py" target="_blank" rel="noopener">到 notebook 的 5️⃣ 節：三個問題的時間軸、換你問</a>

## 04 · 同一台伺服器，交給 Claude Code 當 agent

```python
if __name__ == "__main__":
    mcp.run(transport="http", host="0.0.0.0", port=8000)

# 然後
claude mcp add --transport http shancha http://localhost:8000/mcp
```

Claude Code 會看到 `search_handbook` 與 `list_sections`，問它山茶屋的事它會自己查——**不用寫任何 agent 迴圈**，客戶端本身就是 agent。第 3 課的無狀態協定在這裡兌現：每個請求自帶一切，跑 3 個副本放在負載平衡器後面，Qdrant 換成正式伺服器讓副本共用同一份索引，程式碼其他地方一個字不用改。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/rag-mcp-agent/rag-mcp-agent_ext.py" target="_blank" rel="noopener">到 notebook 的 6️⃣ 節：部署與 4.0 的兌現</a>

## 05 · 選哪個、代表什麼、能不能收

前面四節講了把檢索包成工具、說明書寫給模型看、模型自己決定查不查、接給 Claude Code。下面十張情境卡把它們拿來用：每張選一個你認為對的，選了馬上看到為什麼；選錯可以再選。

<ac-widget src="./widgets/judge.js" title="十張情境卡：先判斷，再看為什麼" height="480">

這裡是十張可以點選的情境卡，需要 JavaScript 才能操作。十個情境與答案：

- 「先查手冊」的提醒要兩種用法都看得到 → 寫在伺服器這一邊：伺服器說明和搜尋工具的說明書。
- 只想在自己電腦上用 Claude Code 問山茶屋 → 把伺服器接給 Claude Code，不用自己寫 agent 迴圈。
- 手冊沒提的問題搜尋分數都很低 → 在搜尋工具裡加判斷：最高分太低就回「手冊裡沒有相關內容」。
- 問 1+1 時零次工具呼叫 → 正常，模型判斷跟店務無關、不用翻手冊。
- 問有哪些章節時改用列出章節的工具 → 模型讀了兩個說明書，挑了比較合適的那個。
- 只搜一次卻引了兩個章節 → 一次搜尋回了好幾段，兩個章節都在裡面。
- 刪掉 system prompt 的提醒後它照樣先查 → 伺服器說明和說明書還寫著要先查。
- 請 AI 加了念整節的工具 → 要看時間軸：該念整節時用新工具、問停車時照樣用搜尋。
- 請 AI 加了「分數太低就說沒有」→ 除了手冊沒有的問題，也要試手冊有寫的問題照樣答得對。
- 客服回答「週二公休」並附來源 → 到時間軸上對照那段原文有沒有寫。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/rag-mcp-agent/rag-mcp-agent_ext.py" target="_blank" rel="noopener">notebook 末節有原本的三道挑戰與折疊解答</a>

<ac-callout type="note">

六堂課到此完結：一個網址一把 key（LiteLLM）、讓模型做事（tool calling）、把函式變工具（FastMCP）、最像什麼（Qdrant）、先翻書再回答（RAG）——然後把它們接成一台會自己查資料的客服。

</ac-callout>

## 06 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "你照 LEVEL 1 加了第三個工具 `get_section(title)`，可是問「把會員制度完整念給我聽」，模型還是呼叫 `search_handbook`、只拿到節錄。最佳做法是？",
   "options": [
    "把 `search_handbook` 從伺服器移除，強迫模型只剩 `get_section` 可用",
    "在 agent 迴圈加 if-else：問題含「完整」「全文」就改呼叫 `get_section`",
    "在 `get_section` 的 docstring 寫清楚觸發時機：「當顧客要求完整唸出／全文／整段某個章節時呼叫」",
    "換更大的模型，模型夠大自然會選對工具"
   ],
   "answer": 2,
   "explain": "docstring 就是給模型看的使用說明——LEVEL 1 解答實測：說明書裡「完整唸出／全文／整段」那句就是模型選 `get_section` 的依據，把那句拿掉它多半退回 `search_handbook`。A 是玉石俱焚——其他所有問題都失去語意搜尋；B 能動，但把決策搬回自己寫死的規則，而且 Claude Code 那條路線根本沒有你的迴圈可加 if-else；D 說明書寫不清楚，多大的模型都只能用猜的。"
  },
  {
   "type": "single",
   "q": "你的 `search_handbook` docstring 沒寫 query 該用什麼語言。顧客問「我週二中午想去，順便停車，要注意什麼？」，trace 長這樣，答案漏掉了週二公休。最可能的原因是？",
   "options": [
    "Qdrant 建索引時漏掉了「營業時間」那一段",
    "模型用英文 query 搜繁體中文手冊，語意分數偏低撈不到對的段落——docstring 補一句「query 請用繁體中文」就能改掉",
    "`top_k` 太小，把它調大就一定撈得到",
    "推理型模型 `max_tokens` 不夠，答案被截斷了"
   ],
   "answer": 1,
   "code": "step 1 · tool → search_handbook {'query': 'parking'}\nstep 2 · answer 建議停在對面的饒河停車場…（隻字未提週二公休）",
   "explain": "這是本課實測真的踩過的坑：沒加「query 請用繁體中文」之前，模型會用英文 `parking` 去搜繁中手冊、漏掉週二公休；docstring 補上那一句就改掉了——說明書的一句話能直接改變模型行為。A 手動跑一次 `retrieve(\"停車\")` 就能排除，索引沒壞；C 治標不治本，問題出在 query 的語言不是段數；D 截斷會看到 `finish_reason='length'` 的半句話（第 1 課），不是完整卻漏來源的回答。"
  },
  {
   "type": "single",
   "q": "你自己寫 agent 迴圈接 MCP 工具。某次模型呼叫 `get_section` 帶了不存在的章節標題，工具拋出例外。迴圈應該怎麼處理？",
   "options": [
    "讓例外往上拋，fail fast，請使用者重新問一次",
    "由迴圈自動改呼叫 `search_handbook` 幫模型救回來",
    "略過這個 tool_call、不回任何 tool 訊息，讓對話繼續",
    "接住例外，把錯誤訊息當 tool 結果以 `role: \"tool\"` 餵回去，讓模型自我修正"
   ],
   "answer": 3,
   "explain": "這正是 notebook 的 `ask_agent` 裡那行 `except` 的用意：錯誤訊息餵回去，模型看到「沒有這個章節，可用 list_sections 查看標題」就會自己換工具重試——所以 LEVEL 1 的 `ToolError` 訊息刻意寫成給模型的指引。A 把一個可自癒的小錯變成整段對話陣亡；B 又把決策搬回自己手上，模型明明會修；C 最危險——每個 tool_call 都必須有對應的 tool 訊息，跳過會讓對話缺一塊，模型根本不知道工具失敗了。"
  },
  {
   "type": "single",
   "q": "顧客問客服「1+1 等於多少？」，偶爾會看到這樣的 trace——明明是數學題，它卻先去查了手冊。最可能的原因是？",
   "options": [
    "system prompt 的「先用工具查手冊」「只根據查到的內容回答」被字面遵守——小模型對規矩更字面，把店務規則套到了非店務問題上",
    "模型不檢索就不會做算術，必須查到資料才能回答",
    "迴圈設了強制工具呼叫，每一輪都非呼叫不可",
    "temperature 太高造成隨機亂選工具，調成 0 就不會再發生"
   ],
   "answer": 0,
   "code": "step 1 · tool → search_handbook {'query': '1+1'}\nstep 2 · answer 1+1 等於 2。（來源：手冊中未找到相關章節）",
   "explain": "實測 `nemotron-3.5-lightning` 多數時候直接答 2，但偶爾會字面地遵守「先查手冊」去搜一次 `1+1` 再說手冊裡沒有——該修的是提示詞：加一句「跟店務無關的問題直接回答，不用查手冊」（LEVEL 3 的驗證方法之一）。B 是誤解，給它自由它多數時候直接答 2；C 症狀相似但原因不同——本課迴圈沒有強制工具呼叫，強制的話會是每次、不會是偶爾；D 只是把「偶爾」固定成某一種行為，規矩本身沒改，不算修好。"
  },
  {
   "type": "single",
   "q": "客服上線後流量變大，你想跑 3 個伺服器副本放在負載平衡器後面。目前程式用的是 `QdrantClient(\":memory:\")`。應該怎麼做？",
   "options": [
    "幫 MCP 加 sticky session，讓同一個使用者固定連到同一個副本",
    "什麼都不用改，三個副本開機時各自建自己的記憶體索引就好",
    "只把 `QdrantClient(\":memory:\")` 換成正式 Qdrant 伺服器讓副本共用同一份索引，其他程式碼不用改",
    "把 agent 迴圈也複製三份，每個副本各配一個迴圈"
   ],
   "answer": 2,
   "explain": "第 3 課的無狀態協定在這裡兌現：每個請求自帶一切，伺服器天生就能水平擴展——唯一的共享狀態是向量索引，換成正式 Qdrant（如 `QdrantClient(\"http://qdrant:6333\")`）讓副本共用，程式碼其他地方一個字不用改。A 在解決一個不存在的問題，無狀態就是不需要 session；B 跑得起來但有副作用——每個副本開機都要重算一次 embedding，手冊一更新三份索引就開始各自漂移；D 搞混了角色——迴圈是客戶端的事，伺服器副本上沒有迴圈，Claude Code 那條路線更是連迴圈都不用寫。"
  }
 ]
}
</script>
</ac-quiz>

## 接下來

- 下一步 · FastMCP 4 補充系列：[補充 A：認證與授權——從一把 token 到完整 OAuth 2.1](../fastmcp4-auth/)
- 從頭複習：[第 1 課：LiteLLM：一個網址、一把 key，打遍八家模型](../litellm-basics/)
