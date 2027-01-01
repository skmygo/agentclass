---
title: "FastMCP 4：把函式變成 AI 工具，一發請求不用握手"
summary: "一個裝飾器自動生成說明書、自動把關參數。在 notebook 裡起一台真的 HTTP 伺服器側錄請求：舊協定 6 發帶 session、新協定 3 發無狀態——再用一發裸 POST 呼叫工具證明它。"
video: https://youtu.be/5COzYLpeyrQ
legacy_lab:
  path: content/llm-apps/fastmcp4/fastmcp4_ext.py
  kind: external
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 llm-apps/fastmcp4（tag legacy-2026-12-10）轉換而來。 -->

上一課你手寫工具說明書、手組兩回合。**MCP** 把這件事標準化：你蓋一台工具伺服器，Claude Desktop、Claude Code、Cursor 都能直接接上來用你的函式；**FastMCP** 讓這台伺服器只剩一個裝飾器。而 4.0 最大的改版是協定變**無狀態**——同樣「呼叫一次 add」，舊協定要握手、發 session id、綁死同一台伺服器；新協定每個請求自帶一切。按下去比較：

<ac-legacy>
<div class="hero-demo" id="st-demo">
  <div class="row">
    <button id="st-play">▶ 呼叫一次 add(1, 2)</button>
    <label>伺服器副本數 <input type="range" id="st-rep" min="1" max="3" value="1"> <span id="st-rep-v">1</span></label>
  </div>
  <div class="lanes">
    <div class="lane legacy">
      <h4>舊協定（握手時代）</h4>
      <div class="reqs" id="st-legacy"></div>
      <div class="servers" id="st-srv-l"></div>
      <div class="sum" id="st-sum-l"></div>
    </div>
    <div class="lane modern">
      <h4>新協定（4.0 預設）</h4>
      <div class="reqs" id="st-modern"></div>
      <div class="servers" id="st-srv-m"></div>
      <div class="sum" id="st-sum-m"></div>
    </div>
  </div>
</div>
</ac-legacy>

<ac-callout type="note">

這堂課的 notebook 不連任何外部服務——它會在 molab 裡**真的起一台 HTTP 伺服器**並側錄每個請求，上面這張圖的每一列都是實測結果。本課用 `fastmcp==4.0.0b1`。

</ac-callout>

## 01 · 說明書自動生成、參數自動把關

```python
from fastmcp import FastMCP

mcp = FastMCP("茶飲店")

@mcp.tool
def search_menu(keyword: str, limit: int = 3) -> list[dict]:
    """依關鍵字搜尋菜單，回傳最多 limit 筆品項（含價格）。"""
    return [m for m in MENU if keyword in m["name"]][:limit]
```

你**沒有寫任何 schema**。FastMCP 從型別提示、預設值與 docstring 生成說明書：`limit` 有 `default: 3`、`keyword` 在 `required`。用 `Client(mcp)` 直接連同一個 process 裡的伺服器（不開網路）就能 `list_tools()`、`call_tool()`；故意把 `a` 給成 `"two"`，pydantic 在進你的函式**之前**就擋下，回一個 `ToolError` 說明哪個欄位錯。

工具之外還有兩種東西：**resource**（給 AI 讀的資料，URI 定址如 `menu://today`，URI 放 `{name}` 就是 template）與 **prompt**（帶參數的話術範本）。tool 是模型主動呼叫、resource 是應用決定要不要餵、prompt 是使用者挑選。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4/fastmcp4_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣–2️⃣ 節：蓋伺服器、連上去、加 resources 與 prompts</a>

## 02 · 同一台伺服器、兩種協定，側錄給你看

notebook 用 `mcp.http_app()`（標準 ASGI app）在背景起一台真的 HTTP 伺服器，前面塞一個只側錄不干擾的中介層。`Client(網址)` 自動協商最新協定，`mode="legacy"` 強制舊的。兩邊各呼叫一次 `add`：

|   | 舊協定 `2025-11-25` | 新協定 `2026-07-28` |
|---|---|---|
| HTTP 請求數 | 6（initialize → initialized → GET 長連線 → tools/call → tools/list → DELETE） | 3（server/discover → tools/call → tools/list） |
| session id | initialize 後伺服器發 `mcp-session-id`，之後每發都帶 | 無 |
| 請求自帶什麼 | 只有 JSON-RPC body | header `mcp-method`／`mcp-name`＋body 的 `_meta` 信封（協定版本、客戶端能力） |
| 可以落到哪台副本 | 只能回到發 session 的那台 | 任何一台 |

最有感的證明：不用 SDK、不握手，**一發 `httpx.post` 就能呼叫工具**——

```python
meta = {"io.modelcontextprotocol/protocolVersion": "2026-07-28",
        "io.modelcontextprotocol/clientCapabilities": {}}
r = httpx.post("http://127.0.0.1:8765/mcp",
    json={"jsonrpc": "2.0", "id": 1, "method": "tools/call",
          "params": {"name": "add", "arguments": {"a": 40, "b": 2}, "_meta": meta}},
    headers={"Accept": "application/json, text/event-stream",
             "MCP-Protocol-Version": "2026-07-28", "mcp-method": "tools/call", "mcp-name": "add"})
# → 200  {"result": 42}
# 同一個 body 不宣告新協定 → 400  "Bad Request: Missing session ID"
```

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4/fastmcp4_ext.py" target="_blank" rel="noopener">到 notebook 的 3️⃣ 節：起伺服器、側錄表、裸 POST</a>

## 03 · 傳輸無狀態，應用照樣記得你：SessionId

購物車、多步驟流程怎麼辦？4.0 的答案是把狀態綁在一把**鑰匙**上而不是連線上：裝上 `SessionProvider()`，伺服器自動多出 `create_session()`（發一把猜不到的 uuid）與 `end_session()`；你的工具宣告 `session_id: SessionId`，用 `get_session(session_id)` 拿到可 `get`／`set` 的小儲存格。

```python
mcp.add_provider(SessionProvider())

@mcp.tool
async def add_to_cart(session_id: SessionId, item: str) -> list[str]:
    s = await get_session(session_id)
    items = await s.get("items", default=[])
    items.append(item)
    await s.set("items", items)
    return items
```

實測：拿鑰匙加兩樣東西 → **換一條全新連線**帶同一把鑰匙 → 購物車還在；亂猜一把 → `Invalid or unknown session`。FastMCP 還會在 `session_id` 的 schema 裡自動寫一段給 AI 看的說明（先建 session、之後每次帶著）。另一個選項 `session: UserSession` 自動注入、不進 schema，但要有認證身分——它把狀態綁在登入的使用者上。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4/fastmcp4_ext.py" target="_blank" rel="noopener">到 notebook 的 4️⃣ 節：購物車、換連線、亂猜鑰匙</a>

## 04 · 接給真的 AI 客戶端

```python
# server.py 結尾
if __name__ == "__main__":
    mcp.run(transport="http", host="0.0.0.0", port=8000)

# 終端機
uv run --with "fastmcp==4.0.0b1" --with "fastmcp-slim==4.0.0b1" python server.py
claude mcp add --transport http tea http://localhost:8000/mcp
```

接上之後對 AI 說「幫我找有茶的飲料」，它會自己呼叫 `search_menu`。4.0 還拿掉了 `ctx.sample()`、`ctx.list_roots()` 這類需要活連線的反向呼叫、新增多回合互動工具與背景任務——細節在 notebook 末節，知道有就好。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4/fastmcp4_ext.py" target="_blank" rel="noopener">到 notebook 的 5️⃣ 節：部署方式與 4.0 其他改動</a>

## 05 · 選哪個、代表什麼、能不能收

前面四節講了說明書怎麼自動生成、兩種協定差在哪、狀態怎麼綁在鑰匙上、怎麼接給 AI 客戶端。下面九張情境卡把它們拿來用：每張選一個你認為對的，選了馬上看到為什麼；選錯可以再選。

<ac-widget src="./widgets/judge.js" title="九張情境卡：先判斷，再看為什麼" height="480">

這裡是九張可以點選的情境卡，需要 JavaScript 才能操作。九個情境與答案：加一個下單工具時，函式照常寫好型別提示、預設值和說明文字，說明書交給 FastMCP 自動生成；要開三台伺服器副本、請求可能落到任何一台時，選新協定；把數字給成文字被擋下並指出哪一欄錯，代表參數自動把關正常；換一條新連線帶同一把鑰匙、購物車還在，代表狀態綁在鑰匙上；亂編的鑰匙拿到無效的錯誤是正常的，顧客之間就是這樣隔開；請 AI 接給 Claude Code 後，要看到列得出工具、而且實際問「幫我找有茶的飲料」時它呼叫了搜尋菜單，才算接上；請 AI 開成三台副本後，要它連續呼叫好幾次、三台都處理過且結果都對，才算做好；重新列出工具看到下單工具、品項必填、數量預設 1，可以收；結帳工具要用「加兩樣、結帳看收據、再用同一把鑰匙查到空購物車」來驗收。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4/fastmcp4_ext.py" target="_blank" rel="noopener">notebook 末節有原本的三道挑戰與折疊解答</a>

## 06 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "你的茶飲店伺服器已經有 `search_menu` 工具。現在想把「今日完整菜單」這份資料也提供出去——由接上來的**應用程式**決定要不要餵進模型的上下文。應該怎麼註冊？",
   "options": [
    "再加一個 `@mcp.tool` 的 `today_menu()`，讓模型想到就自己呼叫",
    "`@mcp.resource(\"menu://today\")`：URI 定址的資料，餵不餵由應用程式決定",
    "`@mcp.prompt`：包成帶參數的話術範本",
    "把完整菜單寫進 `search_menu` 的 docstring，說明書裡就看得到"
   ],
   "answer": 1,
   "explain": "三者的分工就是答案：tool 是模型主動呼叫、resource 是應用程式決定要不要餵、prompt 是使用者挑選——「給 AI 讀的資料、由應用決定餵不餵」正是 resource 的定義，URI 裡放 `{name}` 還能升級成 template（`menu://item/{name}`）。A 能動，但把資料做成動作，主導權從應用移到模型，模型沒想到呼叫就沒有菜單；C 是給使用者一鍵套用的範本，不是資料通道；D 會污染工具說明書——docstring 是給模型看的使用說明，菜單一改還得改程式碼。"
  },
  {
   "type": "single",
   "q": "你想試「一發 POST 呼叫工具」，發出下面的請求卻拿到 400。最可能的原因是？",
   "options": [
    "伺服器沒起來，這是連線失敗的訊息",
    "MCP 本來就不能裸 POST，一定要先用 SDK 握手拿 session id",
    "`_meta` 信封放錯位置，應該放在 body 頂層而不是 `params` 裡",
    "沒帶 `MCP-Protocol-Version`／`mcp-method` header 宣告新協定——伺服器把這發當成舊協定客戶端，而舊協定要先握手拿 session id"
   ],
   "answer": 3,
   "code": "r = httpx.post(\"http://127.0.0.1:8765/mcp\",\n    json={\"jsonrpc\": \"2.0\", \"id\": 1, \"method\": \"tools/call\",\n          \"params\": {\"name\": \"add\", \"arguments\": {\"a\": 40, \"b\": 2}, \"_meta\": meta}},\n    headers={\"Accept\": \"application/json, text/event-stream\"})\n# → 400  \"Bad Request: Missing session ID\"",
   "explain": "新舊協定走同一個端點，伺服器靠 header 分流：補上 `MCP-Protocol-Version: 2026-07-28` 與 `mcp-method`／`mcp-name`，同一個 body 立刻 200 拿到 42；不宣告就被當舊協定客戶端，而舊協定的規矩是先 `initialize` 握手拿 `mcp-session-id`——所以才回 Missing session ID。A 不對：400 是伺服器親口回的 HTTP 狀態，連不上根本不會有回應；B 正好說反——無握手一發就中正是新協定的賣點；C 位置沒錯，`params._meta` 就是規格寫的位置。"
  },
  {
   "type": "single",
   "q": "你要在 4.0 無狀態協定上做購物車：同一位顧客分多次呼叫加品項、中途可能換連線，而且不同顧客不能看到彼此的購物車。應該怎麼做？",
   "options": [
    "裝上 `SessionProvider()`，工具宣告 `session_id: SessionId`——狀態綁在 `create_session()` 發的鑰匙上，呼叫端每次帶著",
    "在伺服器開一個全域 list 存購物車，工具直接讀寫它",
    "改用 `mode=\"legacy\"` 舊協定，讓 session 綁在連線上——連線在，購物車就在",
    "工具宣告 `session: UserSession`，讓 FastMCP 自動注入使用者的狀態"
   ],
   "answer": 0,
   "explain": "4.0 的口訣是「stateless transport, stateful application」——狀態綁在鑰匙上，不綁在連線上。實測：換一條全新連線帶同一把鑰匙，購物車還在；亂猜一把拿到 `Invalid or unknown session`，顧客之間自然隔離。B 所有顧客共用同一個 list，甲客加的珍奶會出現在乙客的購物車；C 能動但走回頭路——狀態綁死連線與那台副本，換連線就掉，正是 4.0 要擺脫的；D 部分正確，但 `UserSession` 把狀態綁在「登入的使用者」上，要有認證身分才能用，本課的伺服器沒有登入機制。"
  }
 ]
}
</script>
</ac-quiz>

## 接下來

- 想深入 4.0 · 補充系列：[補充 A：認證與授權 → B：狀態與加密 → C：4.0 專屬功能 → D：常見 MCP 服務](../fastmcp4-auth/)
