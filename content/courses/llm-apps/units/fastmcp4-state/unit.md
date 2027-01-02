---
title: "FastMCP 4 狀態：無狀態協定上的三種記憶"
summary: "傳來傳去的狀態有沒有加密？把 requestState 從線路上截下來拆開：AES-256-GCM 密文，竄改、換伺服器、換參數、換伺服器名、過期五個攻擊全被拒；多副本要共用 store 與金鑰。"
video: https://youtu.be/bTbVs9vTc80
legacy_lab:
  path: content/llm-apps/fastmcp4-state/fastmcp4-state_ext.py
  kind: external
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 llm-apps/fastmcp4-state（tag legacy-2026-12-10）轉換而來。 -->

第 3 課你用 `SessionId` 在無狀態協定上做了購物車。這堂課把「無狀態傳輸怎麼有狀態」講完整，並回答一個所有人都會問的問題：<strong>狀態在客戶端與伺服器之間傳來傳去，它是加密的嗎？客戶端能不能偷看、能不能改？</strong>下面是 notebook 從線路上截下來的一個真的 `requestState`——伺服器發給客戶端、要它下一回合帶回來的東西。選一個攻擊方式，看伺服器怎麼回：

<ac-legacy>
<div class="hero-demo" id="rs-lab">
  <div class="token" id="rs-token"></div>
  <div class="legend"><span><b class="k">■</b> 4 bytes 金鑰指紋</span><span><b class="n">■</b> 12 bytes nonce</span><span><b>■</b> AES-256-GCM 密文＋驗證標籤</span></div>
  <div class="btns" id="rs-btns"></div>
  <div class="resp" id="rs-resp"></div>
</div>
</ac-legacy>

<ac-callout type="note">

上面每一個回應都是 notebook 實測的紀錄（本機起多台 FastMCP 伺服器、用裸 `httpx.post` 一回合一回合發）。本課不連任何外部服務，用 `fastmcp==4.0.0b1`，與第 3 課相同。

</ac-callout>

## 01 · 先分清楚：它活在哪、活多久、跨副本要什麼

<ac-legacy>
<div class="mem">
  <div class="m a"><h4>請求內狀態</h4><p><span class="kbd">ctx.set_state</span>／<span class="kbd">get_state</span></p><p>活在伺服器記憶體、<b>一個請求</b>就沒了：同一個請求裡，前面的步驟用 set_state 存下算好的東西（例如先查出這是哪位使用者），後面的工具用 get_state 拿出來。</p><p>跨副本：不需要。</p></div>
  <div class="m b"><h4>Session 狀態</h4><p><span class="kbd">SessionId</span>／<span class="kbd">UserSession</span></p><p>資料在<b>伺服器端的 store</b>（伺服器端專門存放 session 資料的地方：可以是一台副本自己的記憶體，也可以是所有副本都連得到的共用資料庫），客戶端只拿鑰匙；活到 <span class="kbd">end_session</span>（主動結束這個 session）或 store 的 TTL（存放期限，時間到自動清掉）。</p><p>跨副本：共用 store。</p></div>
  <div class="m c"><h4>請求狀態</h4><p><span class="kbd">InputRequiredResult.request_state</span></p><p><b>真的經過客戶端</b>：伺服器發、客戶端下一回合帶回；預設 10 分鐘。</p><p>跨副本：共用金鑰。</p></div>
</div>
</ac-legacy>

前兩種根本不離開伺服器，「要不要加密」的問題不存在——notebook 先用 `tick` 連叫三次證明請求內狀態每次從 0 開始，再用同一個 `MemoryStore` 餵兩台 FastMCP 模擬兩個副本：副本 A 建的購物車、副本 B 讀得到，不共用 store 的副本 C 回 `Invalid or unknown session`。要記得它的安全模型：**沒有認證時 session id 是一張不記名票**——猜不到，但不等於隔離；多租戶隔離要靠認證（補充課 A）。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4-state/fastmcp4-state_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣–2️⃣ 節：tick 三次、兩台副本共用 store</a>

## 02 · 工具「回傳一個問題」，客戶端答完再來一次

第三種記憶來自 4.0 的新招。無狀態協定沒有活連線讓工具中途 `ctx.elicit()` 問使用者，所以改成 **guard 模式**：工具發現還沒拿到答案就**回傳**一個 `InputRequiredResult`，請求結束；客戶端問完使用者，**重新呼叫同一個工具**把答案放在 `inputResponses` 帶上；工具從頭再跑一次，這次 `ctx.input_responses` 有值了。

```python
@mcp.tool
async def book_table(ctx: Context) -> str | InputRequiredResult:
    answers = ctx.input_responses
    if answers is None:                         # 第 1 回合：問人數
        return ask("people", "幾位？", "people")
    if "people" in answers:                     # 第 2 回合：問日期，人數塞進 request_state
        people = answers["people"].content["people"]
        return ask("date", f"{people} 位，哪一天？", "date",
                   request_state=json.dumps({"people": people, "vip": True}))
    carried = json.loads(ctx.request_state)     # 第 3 回合：人數從 request_state 拿回來
    return f"已訂位：{carried['people']} 位，{answers['date'].content['date']}"
```

對呼叫端 `call_tool("book_table")` 看起來就是一次呼叫、直接拿到「已訂位：4 位，8/30」——SDK 的 `elicitation_handler` 自動跑完三回合（實測客戶端被問了 2 次）。「第一回合問到的人數」靠 `request_state` 帶到第三回合，**它真的經過客戶端**。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4-state/fastmcp4-state_ext.py" target="_blank" rel="noopener">到 notebook 的 3️⃣ 節：三回合訂位、SDK 自動跑完</a>

## 03 · 把 requestState 截下來——它是密文

notebook 在本機起一台真的 HTTP 伺服器，**不用 SDK**、用裸 `httpx.post` 一回合一回合發 `tools/call`，把伺服器回來的 `requestState` 原封不動印出來：`v1.` 前綴＋約 270–290 個 base64url 字元。工具放進去的明文是 `{"people": "4", "vip": true}`；解開 base64 之後找不到 `people` 也找不到 `vip`——它不是包起來的 JSON，是 **AES-256-GCM 密文**：

| 位置 | 內容 | 用途 |
|---|---|---|
| `v1.` | 格式版本 | 綁進 GCM 的 associated data，不能把 token 改頭換面當別的版本用 |
| 前 4 bytes | 金鑰指紋 | 金鑰環上 O(1) 找到該用哪一把（非祕密） |
| 接著 12 bytes | nonce | 每次加密重抽，同樣明文密文也不同 |
| 其餘 | 密文＋驗證標籤 | 明文是一個 claims 信封：`iat`／`exp`（預設 10 分鐘）、綁定的 method、工具名、**參數摘要**、`aud`（伺服器名）、有認證時的使用者指紋，以及你的 `s` |

金鑰由伺服器祕密經 HKDF-SHA256 派生；你在工具裡寫 `request_state=...` 時完全沒碰密碼學——是 `RequestStateBoundary` 中介層在線路邊界自動封裝、自動驗證。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4-state/fastmcp4-state_ext.py" target="_blank" rel="noopener">到 notebook 的 4️⃣ 節：裸 POST 三回合、把 token 拆開</a>

## 04 · 竄改、換伺服器、換參數、換伺服器名、等它過期

<ac-legacy>
<table class="cmp">
  <tr><th>#</th><th>實驗</th><th>在測什麼</th><th>實測回應</th></tr>
  <tr><td>1</td><td>把密文改掉一個字元</td><td>完整性（GCM 驗證標籤）</td><td rowspan="5" style="vertical-align:middle"><b style="color:var(--cut)">-32602 Invalid or expired requestState</b><br><span style="color:var(--ink-soft);font-size:12.5px">五個全部同一句；真正原因只進伺服器 log：seal／unknown key／request binding／audience／expired</span></td></tr>
  <tr><td>2</td><td>同一個 token 打另一台（各自的臨時金鑰）</td><td>金鑰不同就解不開</td></tr>
  <tr><td>3</td><td>同一個 token，<span class="kbd">arguments</span> 改掉</td><td>綁定：只對同一個工具＋同樣參數有效</td></tr>
  <tr><td>4</td><td>同一把金鑰、伺服器名不同</td><td><span class="kbd">aud</span>：共用金鑰的兩個服務也不能互換</td></tr>
  <tr><td>5</td><td><span class="kbd">ttl=2</span>，等 2.5 秒</td><td>過期</td></tr>
</table>
</ac-legacy>

伺服器故意不說是哪裡錯——不給攻擊者可以逐步修正的線索。回到開頭的問題：<strong>傳來傳去的狀態是加密的。</strong>客戶端讀不到、改不了、換不了用途、放不久。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4-state/fastmcp4-state_ext.py" target="_blank" rel="noopener">到 notebook 的 5️⃣ 節：五個實驗一次跑</a>

## 05 · 共用金鑰與輪替

實驗 2 揭露了部署陷阱：**預設金鑰是每個 process 啟動時隨機產生的**。多回合工具的第 2 回合落到另一台副本、或伺服器重啟，使用者就莫名其妙拿到 `Invalid or expired requestState`。解法：所有副本同一把金鑰（≥ 32 bytes，放環境變數）。

```python
mcp = FastMCP("訂位", request_state_security=RequestStateSecurity(
    keys=[os.environ["REQUEST_STATE_KEY"]],   # 所有副本相同；keys[0] 加密、環上每把都能解
    ttl=600,
))
# 換金鑰不停機：keys=[舊, 新] → keys=[新, 舊] → 等一個 ttl → keys=[新]
```

notebook 證明：共用金鑰的副本 C 發的 token，到副本 D 照樣完成訂位。三種記憶跨副本收斂成一句：<strong>請求內狀態不用、session 狀態共用 store、請求狀態共用金鑰。</strong>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4-state/fastmcp4-state_ext.py" target="_blank" rel="noopener">到 notebook 的 6️⃣–7️⃣ 節：跨副本、金鑰環、該用哪一種記憶</a>

## 06 · 訂位跨副本：人數放哪、副本要共用什麼

02 節的訂位工具要走三回合：第 1 回合問人數，第 2 回合拿到人數、再問日期，第 3 回合才用得到人數。上線時開了好幾台副本，同一段訂位的每一回合可能落到不同台。你要決定兩件事：人數放在哪一種記憶，副本之間要共用什麼。這裡說的 store，是伺服器端專門存放 session 資料的地方：可以是某一台副本自己的記憶體，也可以是所有副本都連得到的一個共用資料庫；客戶端手上只有一把對應的鑰匙。

下面先猜一個情況，再自己動手：改人數記在哪、副本數、共不共用 store 和金鑰，再決定每一回合落到哪一台，看第 3 回合拿不拿得到人數、卡在哪一句。

<ac-widget src="./widgets/route.js" title="訂位跨副本：第 3 回合拿不拿得到人數" height="900">

這裡是一個可以操作的試算，需要 JavaScript。它照 01、05 節的規則算（簡化的示意，不是實測），試得出這幾種結果：

- 人數記在請求內狀態：連只開一台都卡在第 3 回合，因為每一回合都是新的請求，上一回合記的已經沒了。
- 只開一台，或第 2、3 回合剛好落在同一台：session 狀態、請求狀態都照樣訂好，看不出要不要共用。
- 人數記在 session 狀態、第 3 回合換到別台：副本之間不共用 store 就回「Invalid or unknown session」；共用 store 就訂好，共不共用金鑰沒差。
- 人數記在請求狀態、第 3 回合換到別台：副本之間不共用金鑰就回「Invalid or expired requestState」；共用金鑰就訂好，共不共用 store 沒差。

所以收 AI 部署好的多台副本時，要看到一段訂位中途換到別台、照樣訂好才算數。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/llm-apps/fastmcp4-state/fastmcp4-state_ext.py" target="_blank" rel="noopener">notebook 末節有原本的三道挑戰與折疊解答</a>

## 07 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "你在做點餐 MCP 服務：使用者的購物車要在幾十次工具呼叫之間一直都在，服務要跑 10 個副本。狀態該放哪？",
   "options": [
    "`ctx.set_state(\"cart\", ...)`——工具之間直接共享",
    "把整個購物車 JSON 放進 `request_state`，每回合讓客戶端帶來帶去",
    "`SessionId` 開 session，所有副本共用同一個 store（正式環境 Redis）",
    "各副本自己記在記憶體，負載平衡器設 sticky session 把使用者綁在同一台"
   ],
   "answer": 2,
   "explain": "「跨很多次呼叫、可能變大」的狀態正是 session 狀態的主場：資料留在伺服器端、客戶端只拿鑰匙，跨副本只要共用 store。A 的請求內狀態活一個請求就沒了——`tick` 連叫三次每次歸零就是證明；B 能動但副作用大：`request_state` 每回合都經過客戶端來回、預設 10 分鐘過期，塞大東西正是課裡點名的誤用；D 是土砲——副本一重啟購物車就消失，還把負載綁死在單台。"
  },
  {
   "type": "single",
   "q": "你想拿 `ctx.set_state` 當計數器，把 `tick` 連叫三次，結果如下。為什麼不是 1、2、3？",
   "options": [
    "請求內狀態只活一個請求，請求結束就沒了——這是設計，不是 bug",
    "少掛了 `SessionProvider()`，掛上去 `set_state` 就會記住",
    "沒設 `session_state_store`，狀態沒有地方可以存",
    "三次呼叫太快，狀態還沒寫完就被下一次讀走（race condition）"
   ],
   "answer": 0,
   "code": "[{'n_before': 0, 'n_after': 1}, {'n_before': 0, 'n_after': 1}, {'n_before': 0, 'n_after': 1}]",
   "explain": "`ctx.set_state`／`get_state` 是給**同一個請求內**前後步驟互傳值用的，每個請求從零開始正是無狀態協定的本色。B、C 講的是另一種記憶：`SessionProvider` 與 store 服務的是 `SessionId` 那條路，掛了也不會讓 `ctx.set_state` 跨請求。D 方向錯——三次呼叫是循序 await，沒有並發。真的要計數就開 session，把 n 存進 store。"
  },
  {
   "type": "single",
   "q": "多回合訂位工具在本機測試一切正常；上線跑兩個副本後，使用者常常訂到一半就收到這個錯。最可能的原因是？",
   "options": [
    "`ttl` 太短，使用者回答太慢、token 過期了——調大 `ttl` 就好",
    "預設金鑰是每個 process 啟動時隨機產生的：第 2 回合落到另一台副本就解不開——所有副本要共用同一把 `keys`",
    "副本之間沒共用 session store，換成 Redis 就好",
    "對話超過 `input_required_max_rounds=10` 的回合上限，被防呆擋下"
   ],
   "answer": 1,
   "code": "🛑 -32602 Invalid or expired requestState",
   "explain": "這是課裡點名的部署陷阱：預設金鑰每個 process 啟動時隨機產生，單機測不出來、一上多副本就中——攻擊實驗 2「拿去另一台伺服器」正是同一件事。修法：`RequestStateSecurity(keys=[os.environ[\"REQUEST_STATE_KEY\"]])`，所有副本同一把（伺服器重啟也不再作廢進行中的對話）。A 症狀相似，但預設 ttl 有 600 秒，而且過期解釋不了「單機正常、多副本才出事」；C 走的是 session 那條路，錯誤會是 `Invalid or unknown session`；D 是 SDK 防無限迴圈的上限，兩三回合的訂位差得遠。"
  },
  {
   "type": "single",
   "q": "使用者回報收到 `-32602 Invalid or expired requestState`，你想知道到底是過期、金鑰不對還是參數被改。該怎麼查？",
   "options": [
    "把 token 去掉 `v1.` 前綴、解開 base64，讀裡面的 `exp` 欄位",
    "請使用者把完整錯誤訊息原文貼給你，比對五種失敗各自的說法",
    "先把 `ttl` 調大重新佈署，看還會不會發生",
    "查伺服器 log——真正原因只寫在那裡（`seal`／`unknown key`／`request binding`／`audience`／`expired`）"
   ],
   "answer": 3,
   "explain": "統一的錯誤訊息是刻意設計——不給攻擊者可以逐步修正的線索，所以線索也不在回應裡：五個攻擊實驗全部拿到同一句。診斷的正道是伺服器 log，五種原因各有記號。A 做不到：解開 base64 之後是 AES-256-GCM 密文，notebook 實測連 `people`、`vip` 都找不到，更讀不到 `exp`；B 白忙——貼一百次都是同一句；C 是瞎槍打鳥，過期只是五種原因之一。"
  }
 ]
}
</script>
</ac-quiz>
