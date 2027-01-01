---
title: "Claude Agent SDK：把 Claude Code 裝進你的程式"
summary: "同一個任務、同一個模型，只改一行 ClaudeAgentOptions：一次改不了檔、一次修好、一次空轉 22 輪——六段真實錄影告訴你，寫 agent 剩下的工作只有「設邊界」。"
video: https://youtu.be/gCdPe6diR3U
legacy_lab:
  path: content/genai-intro/genai-agent-sdk/lesson.py
  kind: browser
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 genai-intro/genai-agent-sdk（tag legacy-2026-12-10）轉換而來。 -->

主線[第 5 課](../genai-agents/)你看過 agent 迴圈的骨架：模型吐一段 JSON、你的程式執行工具、結果塞回對話，再問一次。Claude Agent SDK 把這個迴圈——連同 Claude Code 整套的讀檔、改檔、跑指令工具、context 管理、權限與 hooks——包成一個 Python 函式 `query()`。你不用再寫迴圈；**剩下的工作只有一件：設邊界**。

下面是同一個任務（「測試沒過，找出 bug、修好、跑測試確認」）、同一個模型，**只改一行設定**的三次真實錄影。按「下一步」一則一則播：

<ac-legacy>
<div class="hero-demo" id="sdk-demo">
  <div class="tabs" id="sdk-tabs"></div>
  <div class="opts" id="sdk-opts"></div>
  <div class="stage" id="sdk-stage"></div>
  <div class="ctrl">
    <button type="button" class="btn go" id="sdk-next">下一步 ▸</button>
    <button type="button" class="btn alt" id="sdk-all">播到底</button>
    <button type="button" class="btn alt" id="sdk-reset">重播</button>
    <span class="pos" id="sdk-pos"></span>
  </div>
  <div class="outcome" id="sdk-out" hidden></div>
  <div class="src" style="margin-top:8px">
    實測紀錄：claude-haiku-4-5，claude-agent-sdk 0.2.159（內含 Claude Code 2.1.281），2026-09-24。每次都從全新的專案複本開始；「測試結果」是跑完後我們自己再跑一次 unittest 的真實狀態，不是模型的自述。
  </div>
</div>
</ac-legacy>

<ac-callout type="note">

實驗場是一份真的 Python notebook，按上方「實驗場」區塊的按鈕在 molab 開啟，登入後按 Fork 就能執行。裡面有六種設定的完整錄影、一台權限閘門模擬器、一台帳單計算機——選單、滑桿、開關隨便玩。

</ac-callout>

## 01 · SDK 替你做掉的事

<ac-callout type="key" title="一句話重點">

Agent SDK ＝把 Claude Code 當函式庫用。迴圈、內建工具、context、權限、hooks、子代理、session 全部內建（這整套叫 **harness**，馬具）；你給的是 prompt 和一份 `ClaudeAgentOptions`。

</ac-callout>

主線第 5 課手寫的是最小迴圈；本站 [LLM 應用開發系列](../../llm-apps/litellm-tools/)把它寫成能跑的程式。同一件事交給 SDK，分工變成這樣：

<ac-legacy>
<div class="tw"><table class="cmp">
  <tr><th>工作</th><th>手寫 tool loop</th><th>Agent SDK</th></tr>
  <tr><td>迴圈</td><td>自己寫 <span class="kbd">while</span>、自己判斷何時停</td>
      <td><span class="kbd">query()</span> 直接吐出一串訊息，停在 <span class="kbd">ResultMessage</span></td></tr>
  <tr><td>工具</td><td>每個都自己寫 schema、自己執行</td>
      <td>內建 Read／Edit／Write／Bash／WebSearch／WebFetch／Agent…（這次錄影的清單有 29 個）</td></tr>
  <tr><td>context</td><td>自己管 messages、自己算長度</td>
      <td>自動重送、自動開 prompt caching，快滿時自動壓縮（有 <span class="kbd">PreCompact</span> hook 可接）</td></tr>
  <tr><td>權限</td><td>自己寫 if</td>
      <td><span class="kbd">permission_mode</span>、<span class="kbd">allowed_tools</span>、<span class="kbd">disallowed_tools</span>、<span class="kbd">can_use_tool</span></td></tr>
  <tr><td>攔截與稽核</td><td>自己包一層</td><td>hooks：<span class="kbd">PreToolUse</span>、<span class="kbd">PostToolUse</span>、<span class="kbd">Stop</span>…</td></tr>
  <tr><td>帳單</td><td>自己加總 usage</td><td><span class="kbd">ResultMessage</span> 給你 <span class="kbd">num_turns</span>、<span class="kbd">total_cost_usd</span>、逐模型的 <span class="kbd">model_usage</span></td></tr>
</table></div>
</ac-legacy>

整支 agent 程式就這麼短（參考程式，不在課內執行；需要 `pip install claude-agent-sdk` 與 API key）：

```python
import asyncio
from claude_agent_sdk import (query, ClaudeAgentOptions,
                              AssistantMessage, ToolUseBlock, ResultMessage)

async def main():
    options = ClaudeAgentOptions(
        model="claude-haiku-4-5",
        cwd="shop-demo",                         # agent 在哪個資料夾工作
        allowed_tools=["Read", "Edit", "Bash"],  # 這三個工具不用問、直接放行
    )
    async for msg in query(prompt="測試沒過，找出 bug、修好、跑測試確認。", options=options):
        if isinstance(msg, AssistantMessage):
            for block in msg.content:
                if isinstance(block, ToolUseBlock):
                    print("→", block.name, block.input)       # 模型要求的工具呼叫
        elif isinstance(msg, ResultMessage):
            print(msg.subtype, msg.num_turns, msg.total_cost_usd)

asyncio.run(main())
```

`query()` 吐出來的訊息串，就是 hero 播放器裡那一則一則的卡片：`SystemMessage(init)`（這次有哪些工具、什麼模式）→ `AssistantMessage`（模型說的話 `TextBlock`、要求的呼叫 `ToolUseBlock`）→ `UserMessage`（工具結果 `ToolResultBlock`）→ …… → `ResultMessage`（帳單）。執行工具、把結果塞回去、再問模型——主線第 5 課你手寫的那幾行，全在 SDK 裡面。

兩個預設值要知道：**system prompt 預設是空的**（SDK 啟動 Claude Code 時傳 `--system-prompt ""`；要 Claude Code 完整的行為準則，寫 `system_prompt={"type": "preset", "preset": "claude_code"}`）；<strong>`setting_sources` 預設會載入你電腦上的設定</strong>（`~/.claude`、專案的 `CLAUDE.md`）。錄影時我們一律設 `setting_sources=[]`，讓結果只反映程式本身——正式上線時也建議這樣做，不然換一台機器行為就變。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-agent-sdk/lesson.py" target="_blank" rel="noopener">到實驗場 1️⃣ 看六種設定的完整錄影</a>

## 02 · 六道閘門：誰說了算

<ac-callout type="key" title="一句話重點">

模型每要求一次工具，SDK 依固定順序過六道閘門，第一個做出決定的說了算——**hooks → deny 規則 → ask 規則 → 權限模式 → allow 規則 → can\_use\_tool**。

</ac-callout>

<ac-legacy>
<ol class="gates">
  <li><b>Hooks</b>：你的 <span class="kbd">PreToolUse</span> 函式最先執行，可以直接擋（hook 的「放行」不會跳過後面的規則）。</li>
  <li><b>deny 規則</b>：<span class="kbd">disallowed_tools</span>。裸名稱（<span class="kbd">"Bash"</span>）乾脆把工具從清單拿掉；有範圍的（<span class="kbd">"Bash(rm *)"</span>）在這裡擋。</li>
  <li><b>ask 規則</b>：settings.json 才能設，符合的一律送去問 <span class="kbd">can_use_tool</span>。</li>
  <li><b>權限模式</b>：<span class="kbd">permission_mode</span>（下表）。</li>
  <li><b>allow 規則</b>：<span class="kbd">allowed_tools</span>。另外，工作目錄內讀檔、<span class="kbd">find</span>／<span class="kbd">ls</span> 這類唯讀指令本來就免審。</li>
  <li><b>can_use_tool</b>：前面都沒決定的，才來問你的函式；沒設函式就沒人可問——拒絕。</li>
</ol><div class="tw"><table class="cmp">
  <tr><th>permission_mode</th><th>行為（官方文件，2026-09 查證）</th></tr>
  <tr><td class="n">default</td><td>模式本身不放行任何東西；需要核准又沒被 allow 規則放行的，送去問 can_use_tool</td></tr>
  <tr><td class="n">acceptEdits</td><td>工作目錄內的改檔，以及 mkdir／touch／rm／mv／cp／sed 自動放行</td></tr>
  <tr><td class="n">plan</td><td>只看、只規劃：改檔一律送審，連 allow 規則都不算</td></tr>
  <tr><td class="n">dontAsk</td><td>不問人：沒被規則放行的一律拒絕，can_use_tool 永遠不會被叫</td></tr>
  <tr><td class="n">bypassPermissions</td><td>全部放行——但 hooks、deny、ask 規則排在它前面，照樣擋得住</td></tr>
  <tr><td class="n">auto</td><td>由一個模型分類器決定放行或拒絕（可用性見官方文件）</td></tr>
</table></div>
</ac-legacy>

錄影裡實際撞到的三件反直覺的事：

<strong>① headless 預設＝能看不能動。</strong>錄影①什麼都沒設：`Read` 和 `find` 直接跑，改檔卻被拒——「Claude requested permissions to write to \~/shop-demo/shop/cart.py, but you haven't granted it yet.」因為沒有人可以按「允許」。模型最後只能把修法用文字告訴你，測試照樣是紅的——<strong>而 `subtype` 仍是 `success`</strong>。

<strong>② `allowed_tools` 是放行清單，不是限制清單。</strong>設 `bypassPermissions` 再把 `allowed_tools` 只寫 `["Read"]`，Bash 照樣執行（實測：`python3 -c "print(6*7)"` 輸出 42）。沒列到的工具掉到權限模式，bypass 一律放行。

<strong>③ deny 規則和 hook 連 bypass 都擋得住。</strong>同樣是 `bypassPermissions`，加上 `disallowed_tools=["Bash(rm *)"]`，`rm -rf build` 被擋下：「Permission to use Bash with command rm -rf build &amp;&amp; echo "清理完成" has been denied.」——它們排在權限模式前面。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-agent-sdk/lesson.py" target="_blank" rel="noopener">到實驗場 2️⃣ 用模擬器找出是哪一道閘門擋的</a>

## 03 · hooks 與 can\_use\_tool

<ac-callout type="key" title="一句話重點">

**hook** 在每一次工具呼叫前都會跑（第一道閘門），適合護欄與稽核；**can\_use\_tool** 只在「沒有規則放行、需要問人」時才被叫（最後一道），適合人工審批。

</ac-callout>

錄影③的 hook：一個記錄每次呼叫，一個規定 Bash 只准跑 unittest（參考程式）：

```python
async def bash_guard(input_data, tool_use_id, context):
    cmd = input_data["tool_input"].get("command", "")
    if not cmd.strip().startswith("python3 -m unittest"):
        return {"hookSpecificOutput": {
            "hookEventName": "PreToolUse",
            "permissionDecision": "deny",
            "permissionDecisionReason": "這個專案只准用 `python3 -m unittest` 跑測試；其他 shell 指令一律擋下。",
        }}
    return {}          # 回空物件＝不插手

options = ClaudeAgentOptions(
    allowed_tools=["Read", "Edit", "Bash"],
    hooks={"PreToolUse": [HookMatcher(matcher=None, hooks=[audit]),        # 每次呼叫都記一筆
                          HookMatcher(matcher="Bash", hooks=[bash_guard])]},
)
```

錄影裡它擋了三次：兩個 `find`、一個 `ls -la`——模型只是想**找檔案**。原因：在 Linux／macOS 上 Claude Code 預設不給 Glob、Grep 工具，搜尋走 Bash 的 `find`／`grep`，所以照樣經過你的 Bash 護欄。擋下的理由會回給模型：它讀到之後改用 `Read` 讀檔、用 `python3 -m unittest discover -v` 跑測試，最後照樣修好。

錄影⑤換成審批函式：

```python
async def approver(tool_name, tool_input, context):
    path = str(tool_input.get("file_path", ""))
    if tool_name in ("Edit", "Write") and "/shop/" in path:
        return PermissionResultAllow()
    return PermissionResultDeny(message="使用者拒絕：這次只准修改 shop/ 底下的程式碼，不准執行任何指令。")

options = ClaudeAgentOptions(can_use_tool=approver)
```

函式被問了兩次：一次 `python -m pytest`（拒絕）、一次改 `shop/cart.py`（放行）；`Read` 一次都沒來問——它在第⑤道就放行了。**陷阱**：同時設 `allowed_tools=["Bash"]` 和 `can_use_tool`，Bash 在第⑤道就被放行，你的函式永遠不會被叫到；SDK 會警告你（實測原文見測驗第 4 題）。要「每一次都檢查」，用 hook。

<strong>plan 模式要配審批函式。</strong>錄影④只設了 `permission_mode="plan"`：沒接 `can_use_tool` 時，init 的工具清單裡根本沒有 `ExitPlanMode`（29 個；接了函式的⑤⑥是 32 個，多了 `AskUserQuestion`、`EnterPlanMode`、`ExitPlanMode`）。模型寫好計畫卻交不出去，四處找工具、兩度嘗試改檔被擋，**繞了 22 輪、花了 $0.198**，檔案一個字沒改——plan 模式確實守住了「不動手」，但流程卡死。錄影⑥加上審批函式：模型呼叫 `ExitPlanMode` 交出計畫 → 函式核准 → 改檔 → 測試全過，14 輪、$0.107。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-agent-sdk/lesson.py" target="_blank" rel="noopener">到實驗場 1️⃣ 對照④和⑥兩段錄影</a>

## 04 · ResultMessage 與 session

<ac-callout type="key" title="一句話重點">

`ResultMessage` 是整趟的收據（輪數、時間、token、花費、被擋清單）；`subtype="success"` 只代表迴圈正常結束，**不代表任務完成**。

</ac-callout>

六段錄影的 `subtype` 全是 `success`，包括檔案一個字沒改的①④。判斷有沒有做成要看 `permission_denials`（①有 4 筆），再自己驗證——跑測試、看 diff。要設上限：`max_turns` 用完會得到 `subtype="error_max_turns"`（實測只給 2 輪：`errors=["Reached maximum number of turns (2)"]`），`max_budget_usd` 超過則是 `error_max_budget_usd`。

花費的大頭是 context。錄影②的第一次 API 呼叫就送出約 1.46 萬個 token——幾乎全是 29 個工具的說明書；之後每一輪重送全部歷史（主線第 5 課的「上下文帳」），但 Claude Code 自動開了 prompt caching：整趟送出約 17 萬個輸入 token，其中 16.2 萬是便宜的 `cache_read`（牌價的 0.1 倍）、8,504 個是寫入快取（2 倍），完全沒快取的只有 82 個。整趟 $0.0495，用 Haiku 4.5 牌價自己重算對得上。

<strong>記憶在 session，不在模型。</strong>第一次跟它說「專案代號是藍鯨」，拿到 `ResultMessage.session_id`；第二次 `resume=session_id` 問「代號是什麼」→「藍鯨」。第三次不帶 resume，它不知道——兩次錄影一次回「shop-demo」（拿資料夾名稱瞎猜）、一次回「找不到明確的專案代號」。resume 一個不存在的 session 會直接丟例外：「No conversation found with session ID: …」。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-agent-sdk/lesson.py" target="_blank" rel="noopener">到實驗場 3️⃣ 看每一輪的 token 帳，換模型重算</a>

## 05 · 自訂工具、子代理

<ac-callout type="key" title="一句話重點">

`@tool`＋`create_sdk_mcp_server` 把 Python 函式變成工具（同一個行程裡的 MCP server，不用另外架伺服器）；`AgentDefinition` 定義專職的子代理。

</ac-callout>

```python
from claude_agent_sdk import tool, create_sdk_mcp_server

@tool("lookup_order", "查詢訂單狀態。輸入訂單編號（例如 A1023），回傳出貨狀態、物流商與預計到貨日。",
      {"order_id": str})
async def lookup_order(args):
    oid = args["order_id"].strip().upper()
    if oid in ORDERS:
        return {"content": [{"type": "text", "text": json.dumps(ORDERS[oid], ensure_ascii=False)}]}
    return {"content": [{"type": "text", "text": f"查無訂單 {oid}"}], "is_error": True}

shop = create_sdk_mcp_server(name="shop", version="1.0.0", tools=[lookup_order])
options = ClaudeAgentOptions(
    tools=[],                                   # 不給任何內建工具
    mcp_servers={"shop": shop},
    allowed_tools=["mcp__shop__lookup_order"],  # 名字會變成 mcp__伺服器__工具
)
```

問「A1023 和 B77 的狀態」：模型呼叫兩次 `mcp__shop__lookup_order`，B77 拿到 `is_error` 的「查無訂單」照樣接得住，3 輪、$0.0058——因為 `tools=[]` 拿掉了內建工具，第一次呼叫只有 1,339 個 token。（訂單資料是教學用的假資料；MCP 協定本身的細節在[補充 D](../genai-mcp-fastmcp/)。）

```python
options = ClaudeAgentOptions(
    agents={"test-runner": AgentDefinition(
        description="執行專案的單元測試並回報哪些測試失敗。需要跑測試時使用。",
        prompt="你只負責執行 python3 -m unittest -v，列出失敗的測試……不要修改任何檔案。",
        tools=["Bash", "Read"], model="haiku")},
    allowed_tools=["Read", "Bash", "Agent"],
)
```

子代理有自己乾淨的 context，只把最終報告交回主代理；它自己的呼叫在串流裡帶 `parent_tool_use_id`。**2.1.281 的坑**：子代理預設丟到背景跑——第一次錄影主代理回一句「已在後台派遣，請稍候」就結束了（`ResultMessage` 先到）；prompt 寫明「等它跑完拿到結果再回答」，模型才以 `run_in_background: false` 前景等待。把「怎麼做某件事」打包成可重用知識的 Skills 在[補充 E](../genai-skills/)；在終端機裡用 Claude Code 開發的實務在[補充 F](../genai-vibecoding/)。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-agent-sdk/lesson.py" target="_blank" rel="noopener">到實驗場 4️⃣ 看自訂工具、子代理、session 的錄影</a>

## 06 · SDK 免費，模型要錢——或者換一個

<ac-callout type="key" title="一句話重點">

`claude-agent-sdk` 本身免費（`pip install`），花錢的是背後的模型。Claude Code 講的是 Anthropic Messages API：用 `ANTHROPIC_BASE_URL` 把它指到任何 Anthropic 相容端點，就能接免費的開源模型。

</ac-callout>

<ac-legacy>
<div class="tw"><table class="cmp">
  <tr><th>跑法</th><th>要錢嗎</th><th>我們驗證了什麼</th></tr>
  <tr><td>Claude API（<span class="kbd">ANTHROPIC_API_KEY</span>）</td>
      <td>按 token 計費；官方定價頁寫新帳號有少量免費試用額度</td>
      <td>本課所有 Claude 錄影（Haiku 4.5，修一次 bug 約 $0.05）</td></tr>
  <tr><td>本機 Ollama（v0.14 起有 <span class="kbd">/v1/messages</span>）</td>
      <td>免費，用自己的電腦</td>
      <td>沒在本機實測；設定照 Ollama 官方文件：<span class="kbd">ANTHROPIC_BASE_URL=http://localhost:11434</span>、
          <span class="kbd">ANTHROPIC_AUTH_TOKEN=ollama</span>，建議模型 context ≥ 32K</td></tr>
  <tr><td>Ollama Cloud 免費方案</td>
      <td>含入門額度、只能用入門模型、同時 1 個請求（ollama.com/pricing，2026-09）</td>
      <td>沒實測</td></tr>
  <tr><td>自架 vLLM（0.26.0 有 <span class="kbd">/v1/messages</span>）</td>
      <td>免費，用自己的 GPU</td>
      <td>✅ 實測 <span class="kbd">qwen3.5-2b</span>：見下文與實驗場 5️⃣</td></tr>
</table></div>
</ac-legacy>

我們把同一個修 bug 任務接到 vLLM 上的 `qwen3.5-2b`（20 億參數，context 只有 16,384）錄了三次，撞到的兩個錯誤就是你自己接小模型時會撞到的：

**A. 什麼都不調**：Claude Code 對不認得的模型預設要 32,000 個輸出 token，伺服器直接回 500「max\_completion\_tokens=32000 cannot be greater than max\_model\_len…」。**B. 用 `CLAUDE_CODE_MAX_OUTPUT_TOKENS=4096` 調小**：換 prompt 爆掉——光內建工具的說明書就「at least 12289 input tokens」。**C. 只開 3 個工具＋短 system prompt**：第一次呼叫降到 2,068 個 token，小模型真的讀檔、改對公式、跑測試全過（9 輪、約 3.5 分鐘）。A、B 兩次的 `subtype` 也是 `success`（`is_error=True`）：錯誤被包成一句文字，不會丟例外。

```python
options = ClaudeAgentOptions(
    model="你拉下來的模型名",        # 例：Ollama 官方文章建議的 qwen3-coder、gpt-oss:20b
    env={
        "ANTHROPIC_BASE_URL": "http://localhost:11434",   # 本機 Ollama
        "ANTHROPIC_AUTH_TOKEN": "ollama",                 # 要有值，Ollama 不檢查
        "ANTHROPIC_API_KEY": "",
        "CLAUDE_CODE_MAX_OUTPUT_TOKENS": "4096",          # 預設 32000，小 context 模型會 500
    },
    tools=["Read", "Edit", "Bash"],     # 只開需要的：工具說明書越少，prompt 越小
    system_prompt="你是程式助理……先讀檔、再修改，最後用 python3 -m unittest 驗證。",
    allowed_tools=["Read", "Edit", "Bash"],
)
```

接本機模型時 `total_cost_usd` 沒有意義：錄影 C 報 $0.1306、`costBasis` 寫 unknown——剛好是拿 $4／$20（Opus 5.5 的牌價）去乘 token 數算出來的，你真正付的是電費。完整可跑的錄製腳本在 GitHub：[spike\_genai\_agent\_sdk.py](https://github.com/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/_spikes/spike_genai_agent_sdk.py)（`free` 段預設就指向本機 Ollama，用環境變數 `FREE_BASE_URL`／`FREE_MODEL` 改；我們實測時指向的是 vLLM）。

<ac-legacy>
<p class="src">
  另一條規則要知道：你把 Agent SDK 做成產品給別人用時，官方要求用 API key（或 Bedrock／Vertex／Foundry）認證；除非事先獲准，不能讓你的使用者用 claude.ai 帳號登入、吃他們的訂閱額度（Agent SDK 官方文件，2026-09 查證）。
</p>
</ac-legacy>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-agent-sdk/lesson.py" target="_blank" rel="noopener">到實驗場 5️⃣ 看三次錄影與 prompt 大小對照</a>

## 07 · 本課速查卡

<ac-legacy>
<div class="tw"><table class="cheat">
  <tr><td class="t" style="color:var(--c1)">query() ／ ClaudeSDKClient</td>
      <td>跑一趟 agent，吐出訊息串；<span class="kbd">ClaudeSDKClient</span> 可多輪對話、中途 <span class="kbd">interrupt()</span>、改權限模式。</td></tr>
  <tr><td class="t" style="color:var(--c1)">訊息串</td>
      <td>SystemMessage(init) → AssistantMessage（TextBlock／ToolUseBlock）→ UserMessage（ToolResultBlock）→ … → ResultMessage。</td></tr>
  <tr><td class="t" style="color:var(--c4)">六道閘門</td>
      <td>hooks → deny → ask → 權限模式 → allow → can_use_tool；第一個做決定的說了算。</td></tr>
  <tr><td class="t" style="color:var(--c4)">allowed_tools ／ disallowed_tools</td>
      <td>放行清單 ／ 禁止清單。allowed_tools <b>不限制</b> bypassPermissions；要禁止用 disallowed_tools。</td></tr>
  <tr><td class="t" style="color:var(--c4)">hooks</td>
      <td>每次呼叫前（PreToolUse）／後（PostToolUse）跑你的函式；deny 連 bypass 都擋得住。</td></tr>
  <tr><td class="t" style="color:var(--c4)">can_use_tool</td>
      <td>沒被規則放行、需要問人時才叫你的函式；會被整個工具的 allow 規則遮蔽。</td></tr>
  <tr><td class="t" style="color:var(--c2)">@tool ＋ create_sdk_mcp_server</td>
      <td>Python 函式變工具，同一個行程裡的 MCP server；名字是 <span class="kbd">mcp__server__tool</span>。</td></tr>
  <tr><td class="t" style="color:var(--c2)">AgentDefinition</td>
      <td>專職子代理：自己的 prompt、工具、模型；2.1.281 起預設背景執行。</td></tr>
  <tr><td class="t" style="color:var(--c1)">ResultMessage</td>
      <td>收據：subtype、is_error、num_turns、total_cost_usd、permission_denials、session_id。success ≠ 任務完成。</td></tr>
  <tr><td class="t" style="color:var(--c3)">ANTHROPIC_BASE_URL</td>
      <td>把 harness 接到任何 Anthropic 相容端點（Ollama、vLLM）；小模型記得調輸出上限、少開工具。</td></tr>
</table></div>
</ac-legacy>

## 08 · 六個情境：怎麼選、怎麼交代、能不能收

下面六個小情境，都是自己寫 agent 或請 AI 幫你寫時會碰到的判斷：該選哪種做法、怎麼交代、交回來的東西能不能收。每題先想一下再點選項，點了就看得到為什麼；選錯可以直接改選。

<ac-widget src="./widgets/situations.js" title="六個情境，各選一個" height="1400">

（互動載入失敗時的文字版）

1. **hook 規定 Bash 只准跑單元測試，紀錄裡它擋了兩次 find、一次 ls，模型改用 Read 讀檔，最後測試全過。這代表什麼？** 正常：找檔案在這裡也是走 Bash，所以同樣歸你的護欄管；擋下的理由會回給模型，它就改用放行的 Read。hook 沒有寫錯，被擋的指令也一個都沒執行；收不收看測試結果。
2. **用 bypassPermissions（全部放行）跑，但 rm -rf build 一定要擋，怎麼做？** 在禁止清單加一條擋 rm 的規則，或加一個 hook：它們排在權限模式前面，全部放行也擋得住。放行清單只寫 Read「看起來會擋、其實擋不住」；寫在 prompt 裡也不是護欄。
3. **第一次說「專案代號是藍鯨」，第二次沒有接續同一個 session 就問代號，會怎樣？** 它不記得：記憶在 session，不在模型，也不會因為在同一個資料夾就自動接上；答不出或答成別的，都不是記得。要它記得，就接續同一個 session。
4. **只查訂單的客服 agent，內建工具怎麼處理？** 不給任何內建工具，只開查訂單的自訂工具：說明書少，每一輪送出的內容就小，用不到的能力也不給。全部開著、再用 prompt 叫它別用，擋不住也省不了錢。
5. **怎麼請 AI 設定一個旁邊沒人按「允許」、每晚自動修測試的 agent？** 說清楚沒人在場、准做哪些事（讀檔、改 shop/cart.py、跑單元測試）、哪件事一定要擋（rm -rf build），並請它把每種呼叫逐一試一次，列出哪個放行、哪個被擋。不要只說「權限全開、prompt 提醒」，也不要拿收據上的 success 當驗收。
6. **AI 加好查訂單的自訂工具，試跑回答 A1023 的狀態、B77「查無訂單」，怎麼收？** 拿訂單資料對：A1023 對得上、B77 確實不在資料裡，訊息串裡也真的有兩次查訂單的呼叫。「查無」本身不是錯，語氣明確和 success 也不等於答案對。

</ac-widget>

想自己動手跑，可以到實驗場。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-agent-sdk/lesson.py" target="_blank" rel="noopener">到實驗場 6️⃣ 自己跑一次</a>

## 09 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "你要在 CI 上讓 agent 自動修測試：可以讀檔、改程式、跑 `python3 -m unittest`，但絕對不能刪檔，而且 CI 上沒有人可以按「允許」。哪組設定最合適？",
   "options": [
    "permission_mode=\"bypassPermissions\"，allowed_tools 只列 Read、Edit、Bash(python3 -m unittest *)",
    "permission_mode=\"dontAsk\"，allowed_tools=[\"Read\", \"Edit\", \"Bash(python3 -m unittest *)\"]，再加 disallowed_tools=[\"Bash(rm *)\"]",
    "什麼權限都不設，在 prompt 裡寫清楚「不准刪檔」",
    "permission_mode=\"acceptEdits\"，並在 prompt 裡寫「不准刪檔」"
   ],
   "answer": 1,
   "explain": "**B**：dontAsk 讓「沒被規則放行的一律拒絕」，不需要有人在場；allowed_tools 精準放行三件事；disallowed_tools 的 `Bash(rm *)` 是雙保險——deny 規則排在權限模式前面，哪天有人改成 bypass 也擋得住。A 是本課實測過的陷阱：allowed_tools 是放行清單不是限制清單，bypass 底下沒列到的 Bash 照樣執行（錄影 g3）。C 的結果就是錄影①：headless 沒人按允許，改檔被拒、測試還是紅的，而且 prompt 不是護欄。D 最陰險：acceptEdits 會自動放行工作目錄內的 `rm`、`mv` 這類檔案操作，「不准刪檔」只剩一句拜託。"
  },
  {
   "type": "single",
   "q": "產品需求：「agent 先交修改計畫，主管在網頁上按核准，它才可以動手改檔。」下面哪個設計做得到？",
   "options": [
    "設 permission_mode=\"plan\" 就好，agent 寫完計畫會自己停下來等",
    "permission_mode=\"plan\" 加上 can_use_tool：在函式裡攔下 ExitPlanMode，把計畫送給主管審，核准才回 PermissionResultAllow；之後的改檔也經過同一個函式",
    "用 bypassPermissions 讓它一次做完，事後再請主管看 diff",
    "把 ExitPlanMode 放進 allowed_tools，讓計畫可以順利送出"
   ],
   "answer": 1,
   "explain": "**B**，這正是錄影⑥：模型呼叫 ExitPlanMode 交出計畫 → 你的函式（這裡可以換成等主管按鈕）核准 → 改檔 → 測試全過，14 輪、$0.107。A 是錄影④：沒接 can_use_tool 時工具清單裡根本沒有 ExitPlanMode，模型寫好計畫交不出去，繞了 22 輪、花了 $0.198，一個字沒改。C 把「先審後做」變成「先做後審」，需求直接不成立。D 看似合理，其實是把主管的核准步驟自動化掉——allow 規則放行的呼叫不會來問任何人。"
  },
  {
   "type": "single",
   "q": "同事的 CI 腳本這樣判斷 agent 有沒有修好 bug：`if msg.subtype == \"success\": mark_green()`。看過本課錄影後，你會建議怎麼改？",
   "options": [
    "改成檢查 is_error == False 就夠了",
    "改成檢查 num_turns 大於 1，代表它真的做了事",
    "檢查 permission_denials 是否為空，並在 agent 跑完後自己跑一次測試（或檢查 diff）當驗收",
    "檢查 result 文字裡有沒有「測試通過」"
   ],
   "answer": 2,
   "explain": "**C**。`success` 只代表迴圈正常結束：錄影①的 subtype 是 success、is_error 也是 False，但被擋了 4 次（2 次跑測試、2 次改檔）、測試還是紅的。permission_denials 告訴你「它想做卻被擋的事」，而真正的驗收要看世界的狀態——我們每段錄影跑完都重跑 unittest，就是這個原因。A 不夠：①的 is_error 也是 False。B 沒意義：①跑了 10 輪。D 相信模型的自述——模型可能宣稱成功卻沒做到，驗收不能靠它自己說。"
  },
  {
   "type": "single",
   "q": "你寫了一個審批函式，想讓每一個 Bash 指令都先經過它，結果它一次都沒被叫到、指令照樣執行。啟動時 SDK 印出這段警告（實測原文）。最可能的原因與修法？",
   "options": [
    "my_approver 必須是 async def，同步函式不會被呼叫",
    "allowed_tools 的 \"Bash\" 在第⑤道就把整個工具放行了，永遠輪不到第⑥道的函式；把 Bash 從 allowed_tools 拿掉（或改成 Bash(python3 -m unittest *) 這種有範圍的），要每次都檢查就改用 PreToolUse hook",
    "can_use_tool 只在 ClaudeSDKClient 裡有效，query() 不支援",
    "要把 permission_mode 設成 bypassPermissions，函式才會被叫到"
   ],
   "answer": 1,
   "code": "options = ClaudeAgentOptions(\n    allowed_tools=[\"Bash\"],\n    can_use_tool=my_approver,\n)\n\nCanUseToolShadowedWarning: can_use_tool will not be invoked for: Bash. An allowed_tools\nentry that allows a whole tool auto-approves it before the callback is consulted. To gate\nevery tool call, use a PreToolUse hook; or narrow the entry so calls fall through to\ncan_use_tool. Allow rules from settings files can also shadow the callback but are not\nvisible here.",
   "explain": "**B**。閘門順序是 hooks → deny → ask → 模式 → **allow** → can_use_tool：裸名稱的 allow 規則會在第⑤道放行整個工具，第⑥道的函式根本沒機會發言——這正是警告在說的事（本課錄影 g5：函式一次都沒被叫，`print(6*7)` 照樣執行）。修法二選一：縮小 allow 的範圍，讓其他呼叫掉到函式；或改用 hook，它在第一道、每次都跑。A 是對的好習慣但不是這裡的病因；C 在 0.2.159 不成立，我們實測 query() 搭配 can_use_tool 可以正常執行；D 恰好相反——bypass 會在第④道就全部放行，函式更輪不到。"
  },
  {
   "type": "single",
   "q": "你用 ANTHROPIC_BASE_URL 把 Agent SDK 接到本機一個 context 16K 的開源模型，也照教學把 CLAUDE_CODE_MAX_OUTPUT_TOKENS 調成 4096，工具沒特別設定。ResultMessage 回來是這樣（實測原文，端點位址已遮）。下一步該怎麼做？",
   "options": [
    "輸出上限還太大，再調到 1024 就好",
    "一萬兩千多 token 幾乎都是內建工具的說明書：用 tools=[\"Read\", \"Edit\", \"Bash\"] 只開需要的、寫一段短的 system_prompt；或換 context 至少 32K 的模型",
    "訊息說是暫時性的伺服器問題，加上重試就會好",
    "開源模型不支援 tool calling，只能換回 Claude"
   ],
   "answer": 1,
   "code": "subtype='success'  is_error=True  num_turns=1\nresult: API Error: 500 This model's maximum context length is 16384 tokens. However, you\nrequested 4096 output tokens and your prompt contains at least 12289 input tokens, for a\ntotal of at least 16385 tokens. Please reduce the length of the input prompt or the number\nof requested output tokens. (parameter=input_tokens, value=12289). This is a server-side\nissue, usually temporary — try again in a moment. If it persists, check your inference\ngateway (<你的端點>).",
   "explain": "**B**。任務還沒開始，第一次呼叫就要 12,289 個輸入 token——使用者的 prompt 才幾十字，其餘是 20 個內建工具的說明書。本課實測：只開 3 個工具、配短 system prompt，第一次呼叫降到 2,068 token，qwen3.5-2b 真的把 bug 修好、測試全過；Ollama 官方也建議 context ≥ 32K。A 治標不治本：12,289 + 1,024 塞得下第一輪，但每一輪都重送全部歷史，幾輪之後照樣爆，還讓模型沒空間回答。C 被錯誤訊息的套話誤導：這個 500 是確定性的長度超限，重試一百次結果一樣。D 與實測相反：同一個 2B 模型在精簡設定下完成了讀檔、改檔、跑測試。另外注意 subtype 仍是 success——要看 is_error。"
  }
 ]
}
</script>
</ac-quiz>
