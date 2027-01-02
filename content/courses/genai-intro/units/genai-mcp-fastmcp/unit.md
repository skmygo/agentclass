---
title: "MCP 新版協定與 FastMCP 4：線路上的真相"
summary: "同一台伺服器、同一次 add(2, 3)，五個協定年代的真實封包並排看：握手和 session 在 2026-07-28 一次消失，而新版每一發反而更大。兩台副本實測下，舊協定第 2 發就 Session not found，新協定隨便分都過。"
video: https://youtu.be/0BIya1QE7Ks
legacy_lab:
  path: content/genai-intro/genai-mcp-fastmcp/lesson.py
  kind: browser
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 genai-intro/genai-mcp-fastmcp（tag legacy-2026-12-10）轉換而來。 -->

主線 [AI Agent 與 MCP](../genai-agents/) 那一課說 MCP 是 AI 工具界的 USB。但這個「USB」兩年內改了五版，而現行的 **2026-07-28** 版一口氣拿掉了三樣老規矩：**握手**（正式開始前，雙方先來回幾發，互報版本、說好各自會什麼）、**session**（握手後伺服器發給你的一組號碼，之後每一發都要帶著它，伺服器才認得你）和**長連線**（一條一直開著、不掛斷的線）。下面是同一份 **FastMCP 4.0.8**（一套幫你寫 MCP 伺服器的現成工具，4.0.8 是它的版本號）伺服器程式、同一件事（列出工具，再呼叫 `add(2, 3)`），用五個年代的協定各做一次，錄下在網路上實際來回的每一發請求與回應——切換年代，點任何一列看 header 與 body。每個請求像一封信：header 是寫在信封上的幾行資訊（寄給誰、用哪一版協定），body 是信封裡的內文（真正要做的事）；點開一列，兩部分都看得到：

<ac-legacy>
<div class="hero-demo" id="era-demo">
  <div class="pills" id="era-pills"></div>
  <div class="cap" id="era-cap"></div>
  <div class="rows" id="era-rows"></div>
  <div class="sum" id="era-sum"></div>
  <div class="ctrl">
    <button type="button" id="era-prev">‹ 上一版</button>
    <button type="button" id="era-next">下一版 ›</button>
  </div>
  <div class="src">實測側錄：FastMCP 4.0.8＋MCP Python SDK 2.2.0，本機 HTTP 伺服器，2026-09-24。session id 是那一次的亂數。</div>
</div>
</ac-legacy>

<ac-callout type="note">

實驗場是一份 Python notebook（在 molab 開啟），不連任何伺服器——封包都是錄好的，圖表與模擬是現場算的。

</ac-callout>

## 01 · 五個版本：從「打電話」到「寄信」

<ac-callout type="key" title="一句話重點">

MCP 的版本號是日期（最後一次不相容改動的那天）。前四版都在**同一條有狀態連線**上加功能；2026-07-28 把連線拆掉，改成**每一發請求自帶一切**。

</ac-callout>

第一版規格的「基礎協定」清單裡白紙黑字寫著 *Stateful connections*：先握手、協商能力，之後所有對話都在這條線上，伺服器還能順著線反過來問客戶端（要 LLM 生成、要使用者輸入）。像打電話——線不斷，雙方隨時能開口。現行版把它改成寄信：每封信都寫齊寄件人、版本與能力，哪個郵局收到都能處理，代價是伺服器再也不能在你講到一半時插嘴反問。

<ac-legacy>
<div class="tw">
<table class="cmp">
  <tr><th>版本</th><th>一句話</th><th>重點改動（官方 changelog）</th></tr>
  <tr><td class="v" style="color:var(--c4)">2024-11-05</td><td>誕生</td><td>JSON-RPC＋有狀態連線；stdio 與 HTTP+SSE 兩種傳輸；tools／resources／prompts；sampling、roots</td></tr>
  <tr><td class="v" style="color:var(--c2)">2025-03-26</td><td>上雲</td><td>Streamable HTTP 取代 HTTP+SSE（單一端點＋Mcp-Session-Id）；OAuth 2.1；tool annotations；JSON-RPC batching</td></tr>
  <tr><td class="v" style="color:var(--c2)">2025-06-18</td><td>收斂與加固</td><td>拿掉剛加的 batching；structured output；elicitation；HTTP 請求必帶 MCP-Protocol-Version</td></tr>
  <tr><td class="v" style="color:var(--c2)">2025-11-25</td><td>企業化</td><td>實驗性 tasks；URL elicitation；CIMD 用戶端註冊；icons；sampling 可帶 tools</td></tr>
  <tr><td class="v" style="color:var(--c1)">2026-07-28</td><td>無狀態（現行）</td><td>移除握手、session、GET 長連線、ping；新增 server/discover、_meta 信封、Mcp-Method／Mcp-Name header、多回合請求（MRTR）、快取提示；tasks 改成官方擴充；Roots／Sampling／Logging 棄用</td></tr>
</table>
</div><p class="src">來源：modelcontextprotocol.io 各版 changelog 與 deprecated 登記表（2026-09-24 查閱）。棄用的功能至少保留 12 個月才可能移除（SEP-2596）。</p>
</ac-legacy>

同一天（2026-07-28）MCP Python SDK v2 與 FastMCP 4.0.0b1 一起發布；FastMCP **4.0.0 正式版**在 2026-08-31 推出，本課用的 **4.0.8** 是 2026-09-23 的版本（PyPI）。一台 FastMCP 4 伺服器**同時服務新舊年代**——開場 2025-03-26 到 2026-07-28 那四組封包是同一台伺服器接的（2024-11-05 的 HTTP+SSE 是同一份程式改用 `transport="sse"` 起的）。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-mcp-fastmcp/lesson.py" target="_blank" rel="noopener">到實驗場 1️⃣ 看版本×機制對照圖，逐版翻 changelog</a>

## 02 · 新協定的一發請求，身上帶了什麼

<ac-callout type="key" title="一句話重點">

沒有握手之後，每一發都要**自我介紹**——body 的 `_meta` 帶協定版本與客戶端能力，header 鏡射 method 與工具名，給看不懂 JSON-RPC 的中間設備讀。

</ac-callout>

這是開場 2026-07-28 那組的第 3 發，內容原封不動、只重新排版（FastMCP Client 送出的）：

```http
POST /mcp
accept: application/json, text/event-stream
content-type: application/json
mcp-protocol-version: 2026-07-28
mcp-method: tools/call
mcp-name: add

{"jsonrpc": "2.0", "id": 3, "method": "tools/call",
 "params": {
   "name": "add",
   "arguments": {"a": 2, "b": 3},
   "_meta": {
     "io.modelcontextprotocol/protocolVersion": "2026-07-28",
     "io.modelcontextprotocol/clientInfo":
         {"name": "mcp", "version": "0.1.0"},
     "io.modelcontextprotocol/clientCapabilities": {},
     "io.modelcontextprotocol/logLevel": "debug",
     "progressToken": 3}}}
```

對照握手年代（2025-11-25）同一個呼叫，body 只剩 `{"name": "add", "arguments": {...}}`，身分全靠 header 裡那把 `mcp-session-id`——伺服器得記得「這把 id 是誰、協商了什麼」。回應也多了東西：新協定的每個結果都有 `resultType`（`complete` 或 `input_required`），列表類結果帶 `ttlMs`／`cacheScope` 快取提示。

一個誠實的細節：無狀態**不等於省流量**。實測同一個動作，新協定 3 發請求的 body 合計比舊協定 6 發還大（數字在實驗場 2️⃣ 的帳本裡）——每一發都自帶身分證是要成本的。它換到的是下一節的東西。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-mcp-fastmcp/lesson.py" target="_blank" rel="noopener">到實驗場 2️⃣ 逐封包拆解七個情境</a>

## 03 · 站在負載平衡器的位置看

<ac-callout type="key" title="一句話重點">

session 活在發它的那台伺服器的記憶體裡。副本一多，請求走錯台就是 `Session not found`；無狀態協定讓**任何一台都接得住任何一發**。

</ac-callout>

我們真的起了兩台副本（A、B）和一個「輪流分派」的負載平衡器，新舊客戶端各做一次「列工具＋呼叫 add」：

<ac-legacy>
<div class="tw">
<table class="cmp">
  <tr><th>情境</th><th>請求落點（實測）</th><th>結果</th></tr>
  <tr><td>輪流 × 新協定</td><td><span class="kbd">A:discover</span> <span class="kbd">B:tools/list</span> <span class="kbd">A:tools/call</span>，全部 200</td><td style="color:var(--c3);font-weight:800">成功</td></tr>
  <tr><td>輪流 × 舊協定</td><td><span class="kbd">A:initialize</span> 拿到 session，下一發被分到 B → <span class="kbd">404</span></td><td style="color:var(--cut);font-weight:800">MCPError: Session not found</td></tr>
  <tr><td>黏著 × 舊協定</td><td>負載平衡器記住「這把 session 是 A 發的」，6 發全送 A</td><td style="color:var(--c3);font-weight:800">成功</td></tr>
</table>
</div>
</ac-legacy>

黏著分派（sticky）救得了路由，救不了「那台不見了」——副本重啟、縮容，上面的 session 全滅。新協定還順手解了兩件事：

<strong>① gateway 不拆 body 也能路由。</strong>每發都有 `Mcp-Method`、`Mcp-Name`；工具參數標上 `x-mcp-header` 還會鏡射成 `Mcp-Param-*`（實測：租戶參數變成 `mcp-param-tenant: acme`），按租戶分叢集不用解析 JSON。伺服器則**強制檢查 header 與 body 一致**，免得 gateway 看 header、伺服器看 body、兩邊各說各話。

<strong>② 伺服器不再「插嘴反問」。</strong>舊協定裡工具可以停在半路，順著連線發一個 `elicitation/create` 給客戶端，等答案回到**同一台、同一條 session**。新協定改成多回合請求（MRTR）：工具直接回 `resultType: "input_required"` 結束這一回合，客戶端問完使用者，帶著 `inputResponses` 重打同一個工具——第二發落到哪台都行。長時間的連線也一起退場：GET 長連線與斷線續傳（Last-Event-ID）移除，要訂閱變更改用 `subscriptions/listen`，要跑很久的工作改用 tasks 擴充（投遞 → 輪詢）。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-mcp-fastmcp/lesson.py" target="_blank" rel="noopener">到實驗場 3️⃣ 拉副本數、換分派策略</a>

## 04 · 不用 SDK、不用握手，一發 POST 呼叫工具

<ac-callout type="key" title="一句話重點">

四樣東西一個都不能少、而且要彼此一致——版本 header、`_meta` 信封、`Mcp-Method`、`Mcp-Name`。

</ac-callout>

實驗場 4️⃣ 給你四個旋鈕，每一種組合的回應都是真的打過一次錄下來的（4×3×3×5＝180 發）。從實測回推出 FastMCP 4.0.8 的檢查順序：

<ac-legacy>
<div class="tw">
<table class="cmp">
  <tr><th>#</th><th>檢查</th><th>沒過的實測回應</th></tr>
  <tr><td class="v">1</td><td>版本 header 決定走哪個年代（沒帶或帶 2025-11-25 → 當你是舊客戶端）</td><td><span class="kbd">-32600 Bad Request: Missing session ID</span></td></tr>
  <tr><td class="v">2</td><td><span class="kbd">_meta</span> 要有 protocolVersion 與 clientCapabilities</td><td><span class="kbd">-32602 params._meta …</span></td></tr>
  <tr><td class="v">3</td><td>header 版本＝<span class="kbd">_meta</span> 版本</td><td><span class="kbd">-32020 mcp-protocol-version header does not match …</span></td></tr>
  <tr><td class="v">4</td><td>Mcp-Method 要有且等於 body 的 method</td><td><span class="kbd">-32020 mcp-method header does not match …</span></td></tr>
  <tr><td class="v">5</td><td>Mcp-Name 要有且等於工具名</td><td><span class="kbd">-32020 mcp-name header does not match …</span></td></tr>
  <tr><td class="v">6</td><td>伺服器支援這個版本</td><td><span class="kbd">-32022 Unsupported protocol version</span>（附上 supported 清單）</td></tr>
</table>
</div><p class="src">順序是從實測回推的（FastMCP 4.0.8＋mcp 2.2.0），不是規格規定的順序；錯誤碼 -32020／-32022 則是 2026-07-28 規格分配的。</p>
</ac-legacy>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-mcp-fastmcp/lesson.py" target="_blank" rel="noopener">到實驗場 4️⃣ 轉旋鈕，找出唯一回 200 的組合</a>

## 05 · 我遇到這個問題 → 用哪個功能

<ac-callout type="key" title="一句話重點">

傳輸無狀態，**應用照樣可以有狀態**——FastMCP 4 把 session、反問、長任務改成應用層的顯式零件，一台伺服器同時服務新舊兩個年代。

</ac-callout>

<ac-legacy>
<div class="tw">
<table class="cmp">
  <tr><th>遇到的問題</th><th>用這個</th></tr>
  <tr><td>已經有 FastAPI 服務／別家 REST API 的 OpenAPI 規格</td><td><span class="kbd">FastMCP.from_fastapi(app)</span>／<span class="kbd">FastMCP.from_openapi(spec, client)</span></td></tr>
  <tr><td>好幾台 server 想合成一台；要轉手別人的 server</td><td><span class="kbd">hub.mount(sub, namespace=…)</span>／<span class="kbd">create_proxy(…)</span></td></tr>
  <tr><td>agent 要同時接很多台（客戶端）</td><td><span class="kbd">ClientGroup</span>（4.0.0b5 新增）</td></tr>
  <tr><td>工具幾十個，模型挑不準</td><td><span class="kbd">BM25SearchTransform</span>：模型只看到 search_tools＋call_tool</td></tr>
  <tr><td>每次呼叫都要記 log、計時、限流</td><td><span class="kbd">Middleware</span></td></tr>
  <tr><td>只有管理員能用某些工具</td><td><span class="kbd">auth=</span>＋<span class="kbd">require_scopes("admin")</span></td></tr>
  <tr><td>gateway 要依租戶分流；客戶端一直重複 list_tools</td><td><span class="kbd">x-mcp-header</span>；<span class="kbd">cache_ttl</span>＋<span class="kbd">Client(cache=True)</span></td></tr>
  <tr><td>工具跑到一半要使用者確認</td><td>回傳 <span class="kbd">InputRequiredResult</span>（新協定）；<span class="kbd">ctx.elicit()</span> 只剩舊協定能用</td></tr>
  <tr><td>工具要跑好幾分鐘</td><td><span class="kbd">@mcp.tool(task=True)</span>＋<span class="kbd">fastmcp-tasks</span></td></tr>
  <tr><td>要記住購物車（跨呼叫、跨連線）</td><td><span class="kbd">SessionId</span>／<span class="kbd">UserSession</span>＋共用 store</td></tr>
</table>
</div>
</ac-legacy>

實驗場 5️⃣ 有 19 張卡，每張附最小程式與**在 4.0.8 上實測到的證據**（例如 30 個工具的目錄，模型 `list_tools` 只看到 2 個；客戶端呼叫 3 次 `list_tools`，線路上只有 1 發）。

<ac-legacy>
<div class="box">
  <h3 class="sub">上過 LLM 應用開發系列的 FastMCP 4 課？那幾課用 4.0.0b1，正式版有這些不同</h3>
  <ul style="margin:4px 0 0;padding-left:1.2em">
    <li>線路形狀沒變：本課用 4.0.8 重測，新協定 3 發、舊協定 6 發，與 b1 的紀錄一致；裸 POST 的必要條件也相同。</li>
    <li>裝法變簡單：正式版直接 <span class="kbd">fastmcp==4.0.8</span>，不必再同時釘 prerelease 的 fastmcp-slim。</li>
    <li>新增 <span class="kbd">ClientGroup</span>（b5）、<span class="kbd">CallArgument</span>／<span class="kbd">Depends</span> 注入（b3）；4.0.2 起可 <span class="kbd">from fastmcp import ClientGroup</span>。</li>
    <li>確定拿掉 <span class="kbd">ctx.sample()</span>、<span class="kbd">ctx.list_roots()</span>；<span class="kbd">ctx.elicit()</span> 只在舊協定連線可用（新協定連線上實測：<span class="kbd">elicitation via server-initiated requests is unavailable on 2026-07-28 connections.</span>）。</li>
    <li><span class="kbd">Client("server.py")</span> 用字串指本機檔案改為棄用，請傳 <span class="kbd">Path</span>（FastMCP 5 移除）。</li>
  </ul>
  <p class="src" style="margin-top:6px">來源：FastMCP GitHub releases v4.0.0–v4.0.8 與官方 What's New（2026-09-24 查閱）。</p>
</div>
</ac-legacy>

想真的動手寫這些 server，本站有外部軌的深入版：[FastMCP 4 入門](../../llm-apps/fastmcp4/)、[認證](../../llm-apps/fastmcp4-auth/)、[狀態與加密](../../llm-apps/fastmcp4-state/)、[4.0 專屬功能](../../llm-apps/fastmcp4-features/)、[常見 MCP 服務](../../llm-apps/mcp-servers/)（LLM 應用開發系列，在 molab 免費 CPU 環境跑）。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-mcp-fastmcp/lesson.py" target="_blank" rel="noopener">到實驗場 5️⃣ 翻功能卡，看實測證據</a>

## 06 · 本課名詞速查卡

- <strong>協定版本（日期）</strong>：最後一次不相容改動的日期；現行 **2026-07-28**。每個請求自己宣告版本，伺服器逐發接受或拒絕。
- **server/discover**：取代 initialize 的「自我介紹」RPC：一發拿到支援版本、能力、伺服器身分。伺服器必須實作，客戶端**可以不呼叫**。
- <strong>\_meta 信封</strong>：每個請求 body 裡的 `io.modelcontextprotocol/protocolVersion`＋`clientCapabilities`（＋clientInfo）——握手搬進了每一發。
- **Mcp-Method／Mcp-Name**：把 method 與工具名鏡射到 HTTP header，讓 gateway 不拆 body 就能路由；與 body 不一致回 <strong>-32020</strong>。
- <strong>MRTR（input\_required）</strong>：伺服器不再主動發 request；回 `input_required` 結束回合，客戶端帶 `inputResponses` 重打。
- **Mcp-Session-Id**：握手年代的 session 鑰匙，只有發它的那台認得；2026-07-28 移除。跨請求狀態改由應用層發「顯式鑰匙」（FastMCP 的 SessionId）。
- **FastMCP 4**：一台伺服器同時服務新舊年代；stateless transport, stateful application。4.0.0 正式版 2026-08-31。

## 07 · 哪一發會卡住：自己調副本、分派和客戶端

第 03 節只實測了兩台副本的三種組合。下面先猜一題，再自己調副本幾台、怎麼分派、有哪些客戶端、要不要中途重啟一台，看每一發落在哪一台、哪一發會卡在 Session not found，也看什麼時候結果會翻轉。

<ac-widget src="./widgets/dispatch-lab.js" title="分派模擬台：每一發落在哪一台" height="1100">

（互動載入失敗時的文字版。規則照第 03 節：session 只活在發它的那台記憶體裡，請求走錯台、或那台重啟過，就是 Session not found；新協定每一發自帶一切，任何一台都接得住。舊客戶端做「列工具＋呼叫 add」共 6 發，新客戶端 3 發。2 台的結果對得上第 03 節的實測，其他組合是照同一條規則推的簡化示意，不是實測。）

- **2 台、輪流分派、舊客戶端**：握手落在 A，第 2 發被輪到 B，B 不認得這把 session，卡在第 2 發（第 03 節實測）。
- **2 台、黏著分派、舊客戶端**：6 發全送 A，全部走完（第 03 節實測）。
- **同上，但送到一半 A 重啟**：第 3 發回到 A，A 已經不記得 session，卡住。黏著分派救得了路由，救不了那台不見了。
- **1 台、輪流分派、舊客戶端**：不會走錯台，走得完；但放棄了多副本，而且只用一台測，也測不出走錯台的問題。
- **2 台以上、輪流分派、A 重啟、只有新客戶端**：3 發全部走完。客戶端全部升級後，一般的輪流分派就夠了；只要還有舊客戶端，就要替它們留黏著分派。

可以直接貼給 AI 的交代：「我要把 MCP 伺服器升級成 FastMCP 4，請先在正式環境的樣子下測過再交給我。正式環境：3 台副本，前面的負載平衡器用黏著分派；有用新協定的客戶端，也有還沒升級的舊客戶端。請照這個樣子起伺服器，新、舊客戶端各做一次『列工具＋呼叫 add』，而且在中途把其中一台重啟一次。交回時，列出每一發落在哪一台、回了什麼；有卡住的，寫出卡在第幾發、你認為的原因。」

</ac-widget>

想自己動手跑，可以到實驗場。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-mcp-fastmcp/lesson.py" target="_blank" rel="noopener">到實驗場 6️⃣ 自己跑一次</a>

<ac-legacy>
<div class="box">
  <h3 class="sub">帶回家自己跑（免費）</h3>
  <p style="margin:0">
    本課的全部封包出自一支腳本：<a href="https://github.com/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/_spikes/spike_genai_mcp_fastmcp.py" target="_blank" rel="noopener">spike_genai_mcp_fastmcp.py</a>。裝好 <a href="https://docs.astral.sh/uv/" target="_blank" rel="noopener">uv</a> 後一行
    <span class="kbd">uv run --script spike_genai_mcp_fastmcp.py</span> 就會在你的電腦起十台小伺服器（只綁 127.0.0.1）、把五個年代、180 發手刻請求、兩副本實驗全部重錄一遍，約 10 秒。純 CPU、不需要任何 key、除了第一次下載套件不連外。我們在 Linux（Python 3.12）實測過；其他平台與雲端筆記本沒有驗證。
  </p>
</div>
</ac-legacy>

## 08 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "你的 MCP 伺服器升級成 FastMCP 4，部署成 3 個副本、前面是一般的輪流分派負載平衡器。新版客戶端一切正常，但還沒升級的舊客戶端（只會握手協定）時不時噴 `Session not found`。最合適的處理是？",
   "options": [
    "把所有客戶端都設成 `mode=\"legacy\"`，讓大家行為一致",
    "負載平衡器對帶 `Mcp-Session-Id` 的請求做黏著分派（依 header 釘同一台），新協定請求照常輪流；同時推動客戶端升級",
    "副本縮回 1 台，問題就消失了",
    "把 session 閒置逾時調長，session 就不會被清掉"
   ],
   "answer": 1,
   "explain": "問題的根源是舊協定的 session 只活在發它的那一台（本課兩副本實測：initialize 落在 A 拿到 session，下一發被分到 B，B 回 `404 Session not found`）。只有「帶 session 的請求」需要回到原來那台，所以對它們做黏著分派就夠了（實測黏著後 6 發全落 A、成功）；新協定請求沒有 session，繼續輪流、享受無狀態的擴展性。A 走回頭路，把能自由分派的新客戶端也綁死；C 能動但放棄了多副本的意義；D 症狀相似但原因不同——session 不是被清掉，是請求根本送到了不認得它的另一台。"
  },
  {
   "type": "single",
   "q": "同事想不透過 SDK、用一發 POST 呼叫 `add` 工具。他的 header 是從上一發 `tools/list` 請求複製來改的，結果拿到 400。最可能的原因是？",
   "options": [
    "伺服器不支援 2026-07-28 版",
    "新協定一定要先打一發 `server/discover` 才能呼叫工具",
    "header 的 `Mcp-Method` 還是 `tools/list`，跟 body 的 `tools/call` 對不上——改成 `tools/call` 就好",
    "`_meta` 少了 `clientInfo`"
   ],
   "answer": 2,
   "code": "POST /mcp\nMCP-Protocol-Version: 2026-07-28\nMcp-Method: tools/list\nMcp-Name: add\n\n{\"jsonrpc\": \"2.0\", \"id\": 1, \"method\": \"tools/call\",\n \"params\": {\n   \"name\": \"add\",\n   \"arguments\": {\"a\": 2, \"b\": 3},\n   \"_meta\": {\n     \"io.modelcontextprotocol/protocolVersion\": \"2026-07-28\",\n     \"io.modelcontextprotocol/clientCapabilities\": {}}}}\n\n→ 400\n{\"jsonrpc\":\"2.0\",\"id\":1,\"error\":{\"code\":-32020,\n\"message\":\"mcp-method header does not match the request body's method\"}}",
   "explain": "這段錯誤訊息是本課實測原文：新協定把 method 鏡射到 `Mcp-Method` header 讓 gateway 不拆 body 就能路由，伺服器因此**強制檢查 header 與 body 一致**——否則 gateway 以為是無害的 tools/list、伺服器卻執行了 tools/call，正是規格要防的「兩邊各信各的」。錯誤碼 -32020 就是 HeaderMismatch。A 不對：不支援版本會回 -32022 並附 supported 清單；B 不對：discover 是選用的，本課 180 發手刻請求都沒打 discover，照樣有 1 發成功；D 不對：clientInfo 是 SHOULD 不是必填，實測成功的那發也沒帶。"
  },
  {
   "type": "single",
   "q": "你在 FastMCP 4 的刪檔工具裡寫了 `await ctx.elicit(\"確定刪除？\", response_type=bool)`。舊版 Claude Desktop 接上來一切正常；換成新版客戶端呼叫同一個工具，得到下面的錯誤。該怎麼修？",
   "options": [
    "新版客戶端忘了設 `elicitation_handler`，請客戶端補上",
    "新協定拿掉了「伺服器反向發 request」：改成工具直接回傳 `InputRequiredResult`，下一回合從 `ctx.input_responses` 讀答案（要同時服務舊客戶端就依 `ctx.request_context.protocol_version` 分支）",
    "FastMCP 版本太舊，升級到最新版就好",
    "改用 `ctx.sample()` 讓客戶端的模型幫忙判斷要不要刪"
   ],
   "answer": 1,
   "code": "ToolError: elicitation via server-initiated requests is unavailable on 2026-07-28 connections.",
   "explain": "錯誤原文（本課在 4.0.8 實測）已經講了原因：2026-07-28 連線上**沒有**伺服器反向發 request 的通道。舊協定的 `ctx.elicit()` 是讓工具停在半路、順著 session 問客戶端；新協定改成多回合請求——工具回 `input_required` 結束這一回合，客戶端問完使用者、帶著 `inputResponses` 重打（實驗場 2️⃣ 情境 ④ 就是這個線路）。A 症狀相似但原因不同：handler 有沒有設都一樣，這條路在新協定上根本不存在；C 說反了，4.0.8 就是最新版，這是設計不是 bug；D 更糟：`ctx.sample()` 在 FastMCP 4 已經移除（實測 `'Context' object has no attribute 'sample'`），Sampling 本身在 2026-07-28 也被棄用。"
  },
  {
   "type": "single",
   "q": "公司有一套 40 個端點的訂單系統 REST API（有 OpenAPI 規格），想讓 agent 能用它；你也擔心 40 個工具說明書塞爆上下文、模型挑錯工具。最省力又穩的做法是？",
   "options": [
    "手寫 40 個 `@mcp.tool` 包裝函式，每個都仔細寫 docstring",
    "`FastMCP.from_openapi(spec, client)` 直接把規格變成工具，再加 `BM25SearchTransform`，讓模型先 `search_tools` 再 `call_tool`",
    "把整份 OpenAPI 規格塞進 system prompt，讓模型自己組 HTTP 請求",
    "每個端點各包成一台 MCP server，再用 `ClientGroup` 全部接起來"
   ],
   "answer": 1,
   "explain": "兩個問題各有現成零件：`from_openapi` 讀規格自動生成工具（實測三個路由 → 三個工具，名稱取自 operationId、參數取自規格），`BM25SearchTransform` 把大目錄藏在搜尋後面（實測 30 個工具的目錄，模型 `list_tools` 只看到 `search_tools` 與 `call_tool`）。A 能動但 40 份手工包裝要跟著 API 改版一起維護，而且沒解決上下文爆量；C 讓模型直接拼 HTTP，失去 schema 驗證與權限控管，出錯也難追；D 把一個系統拆成 40 台 server，部署與命名都變複雜，而且模型看到的工具數一個也沒少。"
  },
  {
   "type": "single",
   "q": "有個「產生月報」工具要跑 8–10 分鐘。伺服器是多副本部署，使用者的網路偶爾會斷。在 2026-07-28 協定下怎麼設計最穩？",
   "options": [
    "把 `tools/call` 的逾時調到 15 分鐘，讓請求一直開著等結果",
    "用舊協定連線，斷線時靠 `Last-Event-ID` 續傳",
    "做成背景任務：`@mcp.tool(task=True)`＋`fastmcp-tasks`（多副本用共用的 Redis 後端），呼叫立刻拿到 taskId，客戶端用 `tasks/get` 輪詢",
    "工具先回「請十分鐘後再問我一次」，讓使用者自己記得回來問"
   ],
   "answer": 2,
   "explain": "長工作要脫離請求本身：tasks 擴充（2026-07-28 從核心移出、成為官方擴充 `io.modelcontextprotocol/tasks`）讓 `tools/call` 立刻回一個 taskId，之後每次 `tasks/get` 都是獨立的一發（實驗場 2️⃣ 情境 ⑥：投遞後一串輪詢，最後 `completed`）。多副本時把任務後端放在共用的 Redis，哪一台接到輪詢都查得到。A 很脆弱：新協定下回應串流一斷，這個請求就沒了、只能重打（規格已移除續傳）；B 正是 2026-07-28 拿掉的機制，而且又把你綁回 session；D 沒有任何可追蹤的把手，使用者問第二次時伺服器也不知道是哪一份報表。"
  }
 ]
}
</script>
</ac-quiz>
