---
title: "FastMCP 4 專屬功能：背景任務、快取、路由 header、擴充"
summary: "每個新功能都用側錄器看線路上真的發生什麼：tools/call 變成 tasks/get 輪詢、三次 list_tools 伺服器只收到一次、參數升成 Mcp-Param header、參數自動完成，最後自己寫一個 extension。"
video: https://youtu.be/y3z2_6lhLwg
legacy_lab:
  path: content/llm-apps/fastmcp4-features/fastmcp4-features_ext.py
  kind: external
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 llm-apps/fastmcp4-features（tag legacy-2026-12-10）轉換而來。 -->

第 3 課你看到 4.0 把協定變成**無狀態**。這堂補充課把 4.0 建在這個地基上的新功能一個一個拿出來用，而且每一個都用第 3 課那台**側錄器**看線路上真的發生了什麼。先看最有感的一個：同一行 `call_tool("brew", cups=3)`，新協定變成「投遞 → 輪詢 → 取結果」，舊協定一發等到底——

<ac-legacy>
<div class="hero-demo" id="tk-demo">
  <div class="row">
    <button id="tk-play">▶ 呼叫一次 brew(cups)</button>
    <label>cups <input type="range" id="tk-cups" min="1" max="5" value="3"> <span id="tk-cups-v">3</span></label>
  </div>
  <div class="lanes">
    <div class="lane modern">
      <h4>新協定（4.0 預設）：背景任務</h4>
      <div class="reqs" id="tk-modern"></div>
      <div class="bar"><i id="tk-bar-m"></i></div>
      <div class="sum" id="tk-sum-m"></div>
    </div>
    <div class="lane legacy">
      <h4>舊協定（mode="legacy"）：同步等到底</h4>
      <div class="reqs" id="tk-legacy"></div>
      <div class="bar"><i id="tk-bar-l"></i></div>
      <div class="sum" id="tk-sum-l"></div>
    </div>
  </div>
</div>
</ac-legacy>

<ac-callout type="note">

上面的請求序列是 notebook 實測的側錄紀錄（每杯 0.3 秒；`tasks/get` 次數每次跑會飄）。這堂課的 notebook 不連任何外部服務，全部在 molab 裡起本機伺服器。本課用 `fastmcp==4.0.0b1` ＋ `fastmcp-tasks==4.0.0b1`，與第 3 課同版。

</ac-callout>

## 01 · 投遞、輪詢、取結果——你只寫 `task=True`

```python
from fastmcp.dependencies import Progress
from fastmcp_tasks import TasksExtension

mcp = FastMCP("慢工茶行")
mcp.add_extension(TasksExtension())

@mcp.tool(task=True)                      # 工具必須是 async def
async def brew(cups: int, progress: Progress = Progress()) -> str:
    await progress.set_total(cups)
    for i in range(cups):
        await progress.set_message(f"第 {i + 1} 杯")
        await asyncio.sleep(0.3)
        await progress.increment()
    return f"泡好 {cups} 杯"
```

長工作不能把 HTTP 請求開著等。4.0 用 MCP 的 **tasks 擴充**解決：伺服器先回一張任務單（`taskId`、`status: working`、`pollIntervalMs`），客戶端之後用 `tasks/get` 輪詢，完成時結果就在同一個回應裡。FastMCP 的 `Client` 把這整件事藏起來——程式碼跟呼叫普通工具一模一樣，只有側錄表看得出差別。

notebook 還用裸 POST 自己輪詢一次：`tools/call` 的 params 多一個 `"task": {"ttl": 60000}` 就是「我要背景跑」的宣告；每次 `tasks/get` 的 `statusMessage` 就是 `progress.set_message()` 寫的「第 N 杯」。舊協定客戶端（`mode="legacy"`）呼叫同一個工具則直接同步跑到底——tasks 是新協定才協商得到的能力。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4-features/fastmcp4-features_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣ 節：兩種協定的側錄表、自己輪詢一次</a>

## 02 · 伺服器說「這份可以留 300 秒」，客戶端三次只打一次

```python
mcp = FastMCP("天氣", cache_ttl=300, cache_scope="public")   # 伺服器：附上提示

async with Client(url, cache=True) as c:                     # 客戶端：尊重提示
    await c.list_tools()   # 打伺服器
    await c.list_tools()   # 吃快取
    await c.list_tools()   # 吃快取
```

因為新協定的請求自帶一切、不綁連線，回應**才快取得起來**。裸 POST 一次 `tools/list` 可以看到結果裡多了 `ttlMs: 300000` 與 `cacheScope: "public"`；實測開快取的客戶端三次 `list_tools()` 伺服器只收到 **1** 次，沒開的收到 **3** 次。`"public"` 表示回應不含個人資料，gateway 或一整群客戶端可以共用同一份。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4-features/fastmcp4-features_ext.py" target="_blank" rel="noopener">到 notebook 的 2️⃣ 節：快取命中對照表、裸 POST 看提示欄位</a>

## 03 · 參數升成 header，負載平衡器不拆 body 就能分流

```python
@mcp.tool
def forecast(city: Annotated[str, Field(json_schema_extra={"x-mcp-header": "City"})],
             days: int = 1) -> str: ...

# 側錄到的請求：
# POST tools/call forecast  {'mcp-param-city': 'taipei'}
# POST tools/call forecast  {'mcp-param-city': '=?base64?5Y+w5YyX?='}   ← 「台北」
```

第 3 課看過每個新協定請求都帶 `Mcp-Method`／`Mcp-Name`；4.0 再讓參數也能升成 `Mcp-Param-*` header，例如依租戶或城市把請求釘到專屬後端。兩個實測細節：客戶端要**先 `list_tools()` 看過 schema** 才知道哪些參數要升 header——沒看過就直接呼叫，伺服器會拒絕 `Mcp-Param-City header is missing but the request body's 'city' argument is present`（header 只是路由提示，body 才是真相，兩者必須一致）；非 ASCII 的值會被包成 `=?base64?…?=`。舊協定完全沒有這些 header。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4-features/fastmcp4-features_ext.py" target="_blank" rel="noopener">到 notebook 的 3️⃣ 節：新舊協定側錄對照</a>

## 04 · 在協定上加自己的東西——背景任務就是這樣做出來的

```python
class CallCounter(ServerExtension):
    identifier = "tw.agentclass/call-counter"          # 反向 DNS 形式

    def settings(self): return {"unit": "calls"}       # 出現在 capabilities.extensions
    def methods(self):                                 # 加自訂的 JSON-RPC 方法
        return [MethodBinding(method="callCounter/get", params_type=GetParams, handler=self.get_count)]
    async def intercept_tool_call(self, params, context, call_next):   # 每次 tools/call 的最後一道關卡
        self.count += 1
        return await call_next()

mcp.add_extension(CallCounter())
```

客戶端連上時 `capabilities.extensions` 裡會看到 `io.modelcontextprotocol/tasks`（若有裝）、內建的 `io.modelcontextprotocol/ui`，以及你自己的。自訂方法用裸 POST 帶 `mcp-method: callCounter/get` 就能呼叫。同一節還有 `@mcp.completion`：一個 handler 回答所有 prompt／template 參數的自動完成請求，輸入 `貓` 候選剩兩個、輸入 `颱` 剩一個。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4-features/fastmcp4-features_ext.py" target="_blank" rel="noopener">到 notebook 的 4️⃣–5️⃣ 節：completion 與 extension</a>

## 05 · 路徑穿越進不了函式；五十個工具變兩個

| 請求 `docs://{path*}` | 結果 | handler 有被叫到？ |
|---|---|---|
| `guide`、`a/b` | <span class="ok">✅ 回內容</span> | 有 |
| `../etc/passwd`、`%2e%2e/x` | <span class="no">🛑 Resource not found</span> | 沒有 |
| `/etc/passwd`、`x%00y` | <span class="no">🛑 Resource not found</span> | 沒有 |

4.0 **預設**在 resource template 參數進 handler 之前就篩掉路徑穿越、絕對路徑與 null byte，對外看起來就像資源不存在。合法但長得像穿越的值（git ref）用 `ResourceSecurity(exempt_params={...})` 豁免。

規模的另一端：工具太多時 `FastMCP(transforms=[BM25SearchTransform()])` 讓 `list_tools()` 只剩 `search_tools` 與 `call_tool` 兩個，模型先用自然語言搜（「delete something from the database」→ `delete_record` 排第一）再呼叫；原本的工具只是從清單隱形，指名呼叫仍然可以。這個 transform 不是 4.0 新增，但跟大伺服器場景常一起出現。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4-features/fastmcp4-features_ext.py" target="_blank" rel="noopener">到 notebook 的 6️⃣–7️⃣ 節：六個路徑實測、BM25 搜尋</a>

## 06 · 4.0 新功能一句話

| 功能 | 一句話 | 在哪 |
|---|---|---|
| 背景任務 | `task=True`；新協定投遞→輪詢，舊協定同步 | 1️⃣ |
| 回應快取提示 | `cache_ttl`／`cache_scope` ＋ `Client(cache=True)` | 2️⃣ |
| 路由 header | `x-mcp-header` → `Mcp-Param-*` | 3️⃣ |
| 參數自動完成 | `@mcp.completion` | 4️⃣ |
| Extension 介面 | 自訂 capability／方法／tools/call 攔截 | 5️⃣ |
| 路徑安全 | template 參數預設擋 `../`、`/`、null byte | 6️⃣ |
| 多回合互動工具、移除 `ctx.sample()` | 回傳 `InputRequiredResult`，下一個請求接著做 | 補充課「狀態」 |
| Identity assertion、`InsufficientScopeError`、client credentials | 企業身分與精準補授權 | 補充課「認證」 |
| 版本化工具、OpenAPI → MCP、middleware | 知道有就好 | notebook 8️⃣ |

## 07 · 選哪個、代表什麼、能不能收

下面十張卡是你用這幾節的功能時會遇到的選擇。每張選一個你認為對的，選了馬上看到為什麼，選錯可以再選。

<ac-widget src="./widgets/judge.js" title="十張情境卡：先判斷，再看為什麼" height="480">

這裡是十張可以點選的情境卡，需要 JavaScript 才能操作。十個情境與答案：

- 要依城市把請求分到專屬後端，負載平衡器不想拆開請求內容 → 把城市這個參數標成要升 header，負載平衡器看 header 分流。
- 想統計每個工具被呼叫幾次，伺服器上有二十個工具 → 寫一個 extension，每次呼叫工具都經過它，加一之後再放行；工具本身不用改。
- 五十個工具，想讓清單變短又不拿掉任何工具 → 用「先搜尋再呼叫」的設定，清單只剩搜尋和呼叫兩個，原本的工具只是隱形。
- 同一個背景任務跑兩次，輪詢次數不一樣 → 正常，每次跑實際花的時間都有一點差。
- 舊協定的客戶端呼叫背景任務工具，側錄表上沒有任務單和輪詢 → 正常，背景任務是新協定才談得到的能力，舊協定就同步跑到底。
- 伺服器說清單可以留 300 秒，剛加的新工具，客戶端馬上再列還看不到 → 正常，手上那份還沒過期；時間一過再列，就會再問伺服器。
- 城市是「台北」時，header 上變成一串看不懂的字 → 正常，客戶端自動把不是英文字母的值包起來，請求內容裡仍是「台北」。
- 請 AI 加上快取後 → 側錄表上，開快取的客戶端連列三次清單，伺服器只收到一次；沒開的收到三次。
- 請 AI 把租戶也升成 header 後 → 先列過清單再呼叫，側錄表上那次呼叫同時帶著城市和租戶兩個 header，呼叫也成功。
- 請 AI 寫一個只對說自己支援的客戶端加工結果的 extension 後 → 兩種客戶端各呼叫一次：說支援的拿到加工過的，沒說的拿到跟原本一模一樣的結果。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4-features/fastmcp4-features_ext.py" target="_blank" rel="noopener">notebook 末節有原本的三道挑戰與折疊解答</a>

## 08 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "你的 MCP 工具一跑要好幾分鐘（例如影片轉檔）。客戶端呼叫時 HTTP 請求一直開著等，常撞 timeout，使用者也看不到進度。最佳做法是？",
   "options": [
    "把客戶端的 timeout 調大到十分鐘，請求繼續開著等",
    "把工作拆成幾十個小步驟工具，讓客戶端自己一步一步呼叫",
    "掛上 `TasksExtension()`、把工具改成 `async def` 並標 `task=True`，用 `Progress` 依賴回報進度",
    "在工具裡自己開 threading 背景執行緒、立刻回「已開始」，再另外寫一個查進度的工具"
   ],
   "answer": 2,
   "explain": "這正是 4.0 背景任務要解的問題：伺服器先回任務單（`taskId`、`status: working`、`pollIntervalMs`），客戶端用 `tasks/get` 輪詢，`progress.set_message()` 寫的字就出現在 `statusMessage` 裡。A 只是把爆炸時間延後——中間任何一層（gateway、負載平衡器）都可能先斷線，而且還是沒進度；B 把協定該解的問題轉嫁成客戶端的流程負擔；D 做得到，但等於自己土砲 TasksExtension 已經給你的任務單、輪詢、進度與 `mode=\"required\"/\"forbidden\"` 控制。"
  },
  {
   "type": "single",
   "q": "你給 `forecast` 的 `city` 參數標了 `x-mcp-header`，寫了支腳本連上就直接呼叫，結果被伺服器拒絕。最可能的原因是？",
   "options": [
    "客戶端沒先 `list_tools()` 看過 schema，不知道 `city` 要升成 header——補上再呼叫就過",
    "header 名 `City` 大小寫不合規範，schema 裡改成小寫 `city` 就會過",
    "值要先包成 `=?base64?…?=` 才能放進 header，`\"taipei\"` 沒編碼所以被拒",
    "改用 `mode=\"legacy\"` 連線，這個錯就不會再出現"
   ],
   "answer": 0,
   "code": "await c.call_tool(\"forecast\", {\"city\": \"taipei\"})\nMCPError: Mcp-Param-City header is missing but the request body's 'city' argument is present",
   "explain": "header 只是路由提示，body 才是真相，伺服器會嚴格核對兩者一致——而客戶端要先看過 schema（`list_tools()`）才知道哪些參數要升成 header，沒看過就直接呼叫，header 就缺了。B 無關：HTTP header 名不分大小寫；C 搞反了——只有非 ASCII 值（例如「台北」）才需要編碼，而且是客戶端自動包的；D 能讓錯誤消失，但代價是整個退回舊協定——舊協定完全沒有 `Mcp-Param-*` header，gateway 分流這個功能也就沒了。"
  },
  {
   "type": "single",
   "q": "你維護一台公開的天氣 MCP 伺服器，工具清單幾乎不變，但成千上萬個客戶端（前面還有一層 gateway）不停打 `tools/list`。要怎麼降低這些重複請求？",
   "options": [
    "請客戶端把工具清單寫死在自己程式裡，別再呼叫 `list_tools()`",
    "改用舊協定的長連線，連線期間只列一次就好",
    "伺服器設 `cache_ttl=300, cache_scope=\"private\"`，客戶端開 `cache=True`",
    "伺服器設 `cache_ttl=300, cache_scope=\"public\"`，客戶端開 `cache=True`"
   ],
   "answer": 3,
   "explain": "實測開 `cache=True` 的客戶端三次 `list_tools()` 伺服器只收到 1 次；`\"public\"` 宣告回應不含個人資料，gateway 與一整群客戶端可以共用同一份快取——正是「成千上萬個客戶端」場景要的。C 只差一個字，但 `\"private\"` 表示各自留、gateway 不能代為共用，效果差一大截；A 能動，但 schema 一改全體壞掉，快取提示就是為了取代這種硬寫死；B 方向相反——正因為新協定請求自帶一切、不綁連線，回應才快取得起來。"
  },
  {
   "type": "single",
   "q": "你的文件伺服器用 `docs://{ref*}` 模板收 git ref。使用者請求合法的 `HEAD~3..HEAD` 卻拿到下面的結果，而你在 handler 裡記的 log 顯示函式根本沒被執行。最可能的原因是？",
   "options": [
    "這個 ref 對應的資源真的不存在，換一個存在的 ref 就會過",
    "4.0 預設的路徑安全把含 `..` 的參數在進 handler 前就擋掉了——用 `ResourceSecurity(exempt_params={\"ref\"})` 豁免這個參數",
    "把 `..` 先編碼成 `%2e%2e` 再請求就會通過",
    "設 `security=None` 整個關掉最省事"
   ],
   "answer": 1,
   "code": "read_resource(\"docs://HEAD~3..HEAD\")\n🛑 Resource not found　（handler 完全沒被呼叫）",
   "explain": "4.0 預設在 template 參數進 handler 之前就篩掉路徑穿越（`../`）、絕對路徑與 null byte，被擋的請求對外看起來就像資源不存在——「handler 完全沒被呼叫」正是這一層在動作的鐵證，A 因此可排除（伺服器根本還沒走到查資源那一步）。C 不通：實測 `%2e%2e` 一樣被擋；D 能解，但整台伺服器所有 template 參數都失去保護，`../etc/passwd` 也跟著放行——正確做法是用 `exempt_params` 只豁免確定安全的那一個參數。"
  }
 ]
}
</script>
</ac-quiz>
