---
title: "常見 MCP 服務：接上別人的伺服器，再合成一台"
summary: "uvx／npx 啟動官方參考伺服器、接上 Context7 與 DeepWiki、mcp.json 多伺服器設定；把它們 mount 成一台 HTTP hub 給 Claude Code 用——老伺服器要 pin legacy 的坑也一起踩。"
video: https://youtu.be/fhY3nfPQWKk
legacy_lab:
  path: content/llm-apps/mcp-servers/mcp-servers_ext.py
  kind: external
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 llm-apps/mcp-servers（tag legacy-2026-12-10）轉換而來。 -->

前面每一課都在**自己蓋** MCP 伺服器。但 MCP 的價值在生態系：查時區、抓網頁、讀檔案、操作 git、翻最新文件、開瀏覽器……這些別人寫好了、上千個客戶端在用。這堂課反過來——**接上別人蓋好的**，最後把它們跟你的工具合成一台，給 Claude 用。選一台伺服器，看它怎麼接、實測拿到什麼（內容是 notebook 的實測紀錄）：

<ac-legacy>
<div class="hero-demo" id="sv-demo">
  <div class="picks" id="sv-picks"></div>
  <div class="card" id="sv-card"></div>
</div>
</ac-legacy>

<ac-callout type="note">

本課**需要網路**（`uvx` 下載伺服器套件、連兩台公開的遠端伺服器），molab 免費 CPU 環境即可。生態系資料 2026-08-20 查證；用 `fastmcp==4.0.0b1`。

</ac-callout>

## 01 · 兩種接法、七個官方參考伺服器、一串要 OAuth 的遠端

MCP 伺服器只有兩種接法：**stdio**——客戶端把伺服器當**子行程**拉起來、用管線講 JSON-RPC（`uvx …`／`npx -y …`，跑在你機器上）；**HTTP**——給你一個網址，多半要 OAuth。官方 `modelcontextprotocol/servers` 目前維護 7 個參考伺服器：

<ac-legacy>
<table class="cmp">
  <tr><th>名稱</th><th>做什麼</th><th>怎麼跑</th></tr>
  <tr><td><span class="kbd">time</span></td><td>查時區、換算時間</td><td><span class="kbd">uvx mcp-server-time</span></td></tr>
  <tr><td><span class="kbd">fetch</span></td><td>抓網頁轉 markdown 給模型讀</td><td><span class="kbd">uvx mcp-server-fetch</span></td></tr>
  <tr><td><span class="kbd">git</span></td><td>讀／搜尋／操作 git repo</td><td><span class="kbd">uvx mcp-server-git --repository …</span></td></tr>
  <tr><td><span class="kbd">filesystem</span></td><td>受控目錄內的檔案讀寫</td><td><span class="kbd">npx -y @modelcontextprotocol/server-filesystem …</span></td></tr>
  <tr><td><span class="kbd">memory</span>／<span class="kbd">sequentialthinking</span>／<span class="kbd">everything</span></td><td>知識圖譜記憶／分步推理／協定測試</td><td><span class="kbd">npx -y @modelcontextprotocol/server-*</span></td></tr>
  <tr><td class="x">GitHub、Slack、PostgreSQL、SQLite、Puppeteer…</td><td class="x">已封存到 <span class="kbd">servers-archived</span>（GitHub 改官方版、Slack 由 Zencoder 接手）</td><td class="x">網路教學還在教的 <span class="kbd">server-github</span> 已不更新</td></tr>
</table>
</ac-legacy>

第三方：**DeepWiki**、**Context7**、Cloudflare Docs 是公開免 token 的 HTTP 伺服器；GitHub 官方（`api.githubcopilot.com/mcp/`）、Notion、Linear、Sentry、Stripe 對沒帶 token 的請求一律回 `401`＋`resource_metadata`——就是補充課 A 那套 OAuth 發現流程；Playwright（`npx @playwright/mcp@latest`）讓模型操作真的瀏覽器。完整表在 notebook。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/mcp-servers/mcp-servers_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣ 節：完整生態系表（含要不要 token、查證方式）</a>

## 02 · 一個 dict 拉起子行程——這就是 Claude Desktop 的設定檔格式

```python
SERVERS = {"mcpServers": {
    "time":  {"command": "uvx", "args": ["mcp-server-time"]},
    "fetch": {"command": "uvx", "args": ["mcp-server-fetch"]},
}}
async with Client(SERVERS) as c:
    print(c.protocol_version)                 # 2025-11-25 ← 老伺服器只會握手協定，client 自動退回
    print([t.name for t in await c.list_tools()])   # ['time_get_current_time', 'time_convert_time', 'fetch_fetch']
    await c.call_tool("time_get_current_time", {"timezone": "Asia/Taipei"})
```

`Client(設定)` 自己把子行程拉起來、用完關掉，你不用開終端機、不用管 port。多台時工具自動加**伺服器名前綴**（`time_`、`fetch_`），一台時不加。兩件 stdio 特有的事：子行程只繼承一小份環境變數白名單（`HOME`、`PATH`…），API key 要用 `"env"` 明傳；首次 `uvx` 要下載套件，多等 10–40 秒。實測連線含子行程啟動 0.5–7 秒（看有沒有快取）。

看 `protocol_version`：這些官方伺服器是 MCP Python SDK v1 寫的，只會 `2025-11-25`。FastMCP 4 的 client 先用新協定探一次，老伺服器在 stderr 抱怨一串 pydantic 警告，client 就自動退回握手協定——**那串警告是正常的**。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/mcp-servers/mcp-servers_ext.py" target="_blank" rel="noopener">到 notebook 的 2️⃣–3️⃣ 節：time、fetch、工具前綴</a>

## 03 · 一個網址就好——而且你正看著協定過渡期

<ac-legacy>
<table class="cmp">
  <tr><th>伺服器</th><th>網址</th><th>實測 protocol_version</th><th>工具</th></tr>
  <tr><td><b>DeepWiki</b>（問任何公開 GitHub repo）</td><td><span class="kbd">https://mcp.deepwiki.com/mcp</span></td><td><span class="kbd">2025-11-25</span>（握手協定）</td><td><span class="kbd">read_wiki_structure</span>／<span class="kbd">read_wiki_contents</span>／<span class="kbd">ask_question</span></td></tr>
  <tr><td><b>Context7</b>（查套件最新版文件）</td><td><span class="kbd">https://mcp.context7.com/mcp</span></td><td><span class="kbd">2026-07-28</span>（無狀態協定）</td><td><span class="kbd">resolve-library-id</span> → <span class="kbd">query-docs</span></td></tr>
</table>
</ac-legacy>

同一行 `Client("https://…/mcp")`，一台還是舊協定、一台已經是第 3 課學的新協定——這就是 FastMCP 4「一個客戶端同時服務兩個協定時代」的意義。Context7 解的是模型記錯 API 版本的老問題：先 `resolve-library-id("fastmcp")` 對應成 `/prefecthq/fastmcp`，再用自然語言 `query-docs`，回來的是帶原始碼連結的最新文件片段。遠端服務會變，notebook 這格包了 try/except：連不上會顯示說明而不是炸掉。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/mcp-servers/mcp-servers_ext.py" target="_blank" rel="noopener">到 notebook 的 4️⃣–5️⃣ 節：DeepWiki、Context7、npx filesystem</a>

## 04 · 自己的工具＋time＋Context7，mount 成一個網址

```python
hub = FastMCP("我的工具 hub")

@hub.tool
def hello(name: str) -> str: ...

hub.mount(create_proxy({"mcpServers": {"default": TIME_SERVER}}, mode="legacy"), namespace="time")
hub.mount(create_proxy("https://mcp.context7.com/mcp"), namespace="c7")
# 客戶端連 hub 看到：['hello', 'time_get_current_time', 'time_convert_time', 'c7_resolve-library-id', 'c7_query-docs']
```

`create_proxy(目標)` 把任何 MCP 伺服器（網址、設定 dict、檔案路徑）變成可 mount 的代理，`namespace` 決定前綴（tool → `ns_tool`、resource → `data://ns/…`）。這同時是 **stdio → HTTP 橋接**：原本只能被本機子行程拉起來的 `mcp-server-time`，經過 hub 後任何遠端客戶端都用得到。

**實測踩到的坑**：hub 對外是新協定，proxy 預設會「鏡像」客戶端的協定時代去連後端——新協定客戶端 → proxy 用新協定敲 `mcp-server-time` → 老伺服器不會 → 工具清單裡它整個消失。只會握手協定的老伺服器要 `create_proxy(…, mode="legacy")` 釘住；Context7 本身是新協定，不用釘。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/mcp-servers/mcp-servers_ext.py" target="_blank" rel="noopener">到 notebook 的 6️⃣ 節：起 hub、三個來源的工具一次列出</a>

## 05 · 一行 CLI，或一段 JSON

```bash
claude mcp add --transport http hub http://localhost:8000/mcp   # 接 HTTP 的 hub
claude mcp add time -- uvx mcp-server-time                      # 直接接一台 stdio 伺服器
claude mcp add playwright -- npx @playwright/mcp@latest         # 讓 Claude 操作瀏覽器

fastmcp install claude-code hub.py:hub        # FastMCP CLI 幫你跑 claude mcp add
fastmcp install claude-desktop hub.py:hub     # 寫進 claude_desktop_config.json
fastmcp list http://localhost:8000/mcp        # 不寫程式就看一台伺服器有哪些工具
```

Claude Desktop（`claude_desktop_config.json`）與 Cursor（`.cursor/mcp.json`）吃的就是第 02 節那個 `mcpServers` dict。接上後對 Claude 說「東京現在幾點」它自己呼叫 `time_get_current_time`；問「Qdrant 的 python client 怎麼建 collection」它先 `c7_resolve-library-id` 再 `c7_query-docs`——你一個 agent 迴圈都沒寫。安全常識：stdio 伺服器＝在你機器上跑別人的程式，只裝信得過的；filesystem 永遠限制目錄；hub 對外前掛上補充課 A 的認證。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/mcp-servers/mcp-servers_ext.py" target="_blank" rel="noopener">到 notebook 的 7️⃣ 節：Claude Code／Desktop／Cursor 設定與 fastmcp CLI</a>

## 06 · 選哪個、代表什麼、能不能收

下面十張卡是你接上別人的伺服器、再合成一台 hub 時會遇到的選擇。每張選一個你認為對的，選了馬上看到為什麼，選錯可以再選。

<ac-widget src="./widgets/judge.js" title="十張情境卡：先判斷，再看為什麼" height="480">

這裡是十張可以點選的情境卡，需要 JavaScript 才能操作。十個情境與答案：

- 設定裡已有 time、fetch，想讓模型也能讀 git repo → 在同一份設定裡再加一台官方的 git 伺服器，客戶端會把三台一起拉起來。
- time 只能被本機拉起來，想讓另一台電腦連一個網址就用得到 → 把它 mount 進 hub，遠端客戶端連 hub 的網址。
- hub 要開給團隊從外面連，Context7 本身不要 token → 在 hub 這一層掛上補充課 A 的認證，後面的來源都不用改。
- 想讓模型讀某個專案資料夾的檔案 → filesystem 只給那一個資料夾。
- 加了第二台伺服器後，工具名前面多了伺服器名 → 正常，多台時客戶端自動加前綴，一台時不加。
- 第一次連一台在你機器上拉起來的官方伺服器等了快半分鐘，第二次很快 → 正常，第一次要下載套件。
- 要 API key 的 stdio 伺服器說拿不到 key，key 放在你電腦的環境變數裡 → 子行程只繼承一小份環境變數，要在設定裡明確傳給它。
- 請 AI 加上 git 伺服器後 → 清單多了前面是 git 的工具，再呼叫一個，讀回來的內容對得上你知道的 repo。
- 請 AI 在 hub 掛上認證後 → 不帶 token 被擋；帶 token 連得上，自己的工具、time、Context7 都在。
- 請 AI 把 hub 接進 Claude Code 後 → 問「東京現在幾點」，看到它呼叫了 time 的工具，時間對得上現在。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/mcp-servers/mcp-servers_ext.py" target="_blank" rel="noopener">notebook 末節有原本的三道挑戰與折疊解答</a>

## 07 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "你想讓模型讀 GitHub 的 repo 與 issue，網路教學說裝 `@modelcontextprotocol/server-github`。2026 年的今天，最佳做法是？",
   "options": [
    "照教學跑 `npx -y @modelcontextprotocol/server-github`——npx 抓得到套件就代表還能用",
    "到 `servers-archived` 找封存版的原始碼，自己 fork 來維護比較安心",
    "改接 GitHub 官方的 HTTP 伺服器 `api.githubcopilot.com/mcp/`，用 OAuth 或 PAT 授權",
    "先對網址發個 ping，回 401 表示伺服器壞了，另尋他台"
   ],
   "answer": 2,
   "explain": "官方參考的 `server-github` 已封存到 `servers-archived`、不再更新——GitHub 的 MCP 伺服器改由 GitHub 官方維護（`api.githubcopilot.com/mcp/`，OAuth／PAT）。A 抓得到套件，但那是不再修 bug 的殭屍，「網路教學還在教」正是本課點名的坑；B 把別人封存的包袱背回家，沒必要；D 誤解了 401——帶 `resource_metadata` 的 401 是標準 OAuth 發現流程的第一步（補充課 A），意思是「要登入」，不是壞了。"
  },
  {
   "type": "single",
   "q": "首次用 `uvx` 連官方 `mcp-server-time`，stderr 湧出一串 pydantic validation 警告，但工具照常列出、呼叫也成功。最可能的原因是？",
   "options": [
    "`uvx` 下載到損壞的套件，要清快取重新安裝",
    "fastmcp 4.0.0b1 是 beta 版，跟官方伺服器不相容，該降回 3.x",
    "設定檔忘了用 `\"env\"` 傳 API key，伺服器啟動不完整",
    "client 先用新協定探測，SDK v1 的老伺服器不認得而抱怨，client 隨即自動退回握手協定——警告是正常的"
   ],
   "answer": 3,
   "code": "async with Client({\"mcpServers\": {\"time\": {\"command\": \"uvx\", \"args\": [\"mcp-server-time\"]}}}) as c: …\n# stderr：一長串 pydantic validation 警告\n# 但 protocol_version = '2025-11-25'，list_tools() 與 call_tool() 都正常",
   "explain": "FastMCP 4 的 client 會先用 2026-07-28 新協定探一次（`server/discover`），這些用 MCP Python SDK v1 寫的官方伺服器不認得、在 stderr 抱怨一串 pydantic 警告，client 就自動退回握手協定 `2025-11-25`——一切照常，那串警告不是錯誤。A、B 症狀相似但可排除：真的壞掉或不相容，`list_tools()` 不會成功；C 無關——`mcp-server-time` 根本不需要 API key。判斷準則：看結果（工具列得出、呼叫成功），不是看 stderr 的音量。"
  },
  {
   "type": "single",
   "q": "你請模型寫 FastMCP 程式，它一直用記憶裡的舊版 API，一跑就報錯。想用本課接過的伺服器解決，最佳做法是？",
   "options": [
    "接 DeepWiki，用 `ask_question` 問 PrefectHQ/fastmcp 這個 repo",
    "接 Context7：先 `resolve-library-id(\"fastmcp\")` 對出 `/prefecthq/fastmcp`，再用 `query-docs` 查最新版文件",
    "換參數量更大的模型，大模型記得的版本比較新",
    "接 `fetch` 伺服器抓 FastMCP 官網首頁餵給模型"
   ],
   "answer": 1,
   "explain": "「模型記錯 API 版本」正是 Context7 要解的老問題：`resolve-library-id` → `query-docs` 回來的是帶原始碼連結的最新文件片段，直接對到正確版本。A 看起來可行，但 DeepWiki 的強項是 repo 結構與內容導覽，查即時 API 細節不如專做文件檢索的 Context7 對口；C 是常見誤解——模型大小改不了知識截止日；D 能動但你得自己猜對網址、抓回整頁再讓模型撈重點，繞遠路。"
  },
  {
   "type": "single",
   "q": "你把自己的工具、`mcp-server-time`、Context7 mount 成一台 hub。客戶端連上後 `time_*` 整組消失、也沒有任何報錯。最可能的原因是？",
   "options": [
    "proxy 預設鏡像客戶端的協定時代——新協定去敲只會握手協定的老伺服器，它不會回，工具就消失。要 `create_proxy(…, mode=\"legacy\")` 釘住",
    "`namespace=\"time\"` 組出來的工具名跟 `c7` 的撞名，被蓋掉了",
    "首次 `uvx` 還在下載套件，等 10–40 秒重新列一次就會出現",
    "Context7 的 proxy 也要 `mode=\"legacy\"`，兩個都沒釘所以互相干擾"
   ],
   "answer": 0,
   "code": "hub.mount(create_proxy({\"mcpServers\": {\"default\": TIME_SERVER}}), namespace=\"time\")\nhub.mount(create_proxy(\"https://mcp.context7.com/mcp\"), namespace=\"c7\")\n# 客戶端連 hub 後：\n# list_tools() → ['hello', 'c7_resolve-library-id', 'c7_query-docs']",
   "explain": "這是本課實測踩到的坑：hub 對外是新協定，proxy 預設「鏡像」客戶端的協定時代去連後端——新協定敲到只會 `2025-11-25` 握手協定的 `mcp-server-time`，`tools/list` 拿不到東西，工具靜默消失。修法：對老伺服器釘 `create_proxy(…, mode=\"legacy\")`；Context7 本身是新協定不用釘（D 剛好反了——而且 `c7_*` 明明活得好好的）。B 不成立，兩個 namespace 前綴不同不會撞名；C 症狀相似但原因不同——下載中會表現成連線慢或逾時，不是連上了卻少一組工具。"
  },
  {
   "type": "single",
   "q": "hub 已經在 `http://localhost:8000/mcp` 跑起來了，你想在 Claude Code 裡用它的工具。應該怎麼做？",
   "options": [
    "自己寫個迴圈：用 fastmcp 的 `Client` 呼叫工具，把結果貼回跟 Claude 的對話",
    "把 hub 的網址寫進 `claude_desktop_config.json`",
    "`claude mcp add --transport http hub http://localhost:8000/mcp`（或 `fastmcp install claude-code hub.py:hub`），接上後直接跟 Claude 講人話",
    "`claude mcp add hub -- python hub.py`，讓 Claude Code 把 hub 當子行程拉起來"
   ],
   "answer": 2,
   "explain": "Claude Code 接 HTTP 伺服器就是 CLI 一行 `claude mcp add --transport http`（`fastmcp install claude-code` 就是幫你跑這行）。接上後說「東京現在幾點」它自己呼叫 `time_get_current_time`——你一個 agent 迴圈都不用寫，A 是在土砲客戶端已經幫你做掉的事；B 接錯客戶端：`claude_desktop_config.json` 是 Claude Desktop 的設定檔，Claude Code 不讀它；D 的 transport 搞混了——hub.py 結尾跑的是 HTTP transport，被當 stdio 子行程拉起來根本講不上話。"
  }
 ]
}
</script>
</ac-quiz>

## 接下來

- 回到主線壓軸：[RAG 變成 AI 的工具——那台伺服器現在可以 mount 進 hub、掛上認證，給整個團隊用](../rag-mcp-agent/)
