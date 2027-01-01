---
title: "Agent Skills：把 SOP 打包成 AI 的技能"
summary: "裝了本站 9 個 skill，Claude 每一輪只多付 468 tokens。可是 description 只寫「協助處理報告。」時，一句英文請求跑 3 次，3 次都沒叫到它，整份 SOP 根本沒執行。這堂課拆開本站自己在用的 SKILL.md，看 description 那一句話怎麼決定一個技能用不用得上。"
video: https://youtu.be/7JHexx-ijwU
legacy_lab:
  path: content/genai-intro/genai-skills/lesson.py
  kind: browser
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 genai-intro/genai-skills（tag legacy-2026-12-10）轉換而來。 -->

主線〈AI Agent 與 MCP〉的生態系那一節，Agent Skills 只佔了一段：一份 `SKILL.md`，平常只露 `name` 和 `description` 兩行。這一課把它拆開來量、拿去實測。先玩一個真的實驗——**同一個 skill、同一份 SOP，只改 description 那一句話**，模型還叫不叫得到它？

<ac-legacy>
<div class="hero-demo" id="trig-demo">
  <div class="bar"><span class="lab">模型</span><span id="td-model"></span></div>
  <div class="bar"><span class="lab">description</span><span id="td-var"></span></div>
  <div class="fm" id="td-fm"></div>
  <div id="td-rows"></div>
  <div class="score" id="td-score"></div>
  <div class="det" id="td-det"></div>
  <div class="srcnote">實測紀錄，2026-09-24：每句 prompt 跑 3 次，● 載入了 skill、○ 沒載入。點任一句看那 3 次各自做了什麼。
    Claude 那組是 claude-haiku-4-5 在 Claude Code 2.1.281 裡跑；qwen 那組是本課的最小 skill loader（開源小模型）。</div>
</div>
</ac-legacy>

<ac-callout type="note">

實驗場是一份真的 Python notebook，按上方「實驗場」區塊的按鈕在 molab 開啟，登入後按 Fork 就能執行。每個實驗都有選單與滑桿可以拉，拉完立刻重算。

</ac-callout>

## 01 · Skill 就是一個資料夾

<ac-callout type="key" title="一句話重點">

Skill ＝ 一個資料夾，裡面一份 **SKILL.md**——開頭幾行 frontmatter 寫 `name` 與 `description`，下面是寫給 AI 看的 SOP；需要的話再附 `scripts/`、`references/`、`assets/`。

</ac-callout>

沒有 SDK、沒有伺服器、沒有要註冊的 API——就是檔案。下面是本課實驗用的玩具 skill：幫一個四人小團隊寫週報，工時要從 `timesheet.csv` 加總（description 是節錄，全文在實驗場 3️⃣）。

```text
weekly-report/
├── SKILL.md              ← 必要：frontmatter ＋ SOP
├── scripts/hours.py      ← 加總工時（會算錯的事交給程式）
├── assets/template.md    ← 週報固定格式
└── references/style-guide.md   ← 「給主管看」才需要讀的文風規則
```

```markdown
---
name: weekly-report
description: 產生 ACME 團隊的每週工作週報：用 scripts/hours.py 精確加總
  timesheet.csv 的工時，套公司固定的週報格式。當使用者要寫週報、本週工作摘要、
  status report、進度彙整…時使用——即使他沒說出「週報」兩個字。
  不用於修改或檢查工時資料、一般書信、寫程式。
---

# ACME 週報 SOP
1. 先執行 python3 <本 skill 目錄>/scripts/hours.py timesheet.csv。
   工時數字一律照抄腳本輸出，不要自己加總。
2. 讀 timesheet.csv 的 note 欄，每個專案歸納 2–4 條「本週完成」。
3. 套 assets/template.md 的格式輸出。
4. 使用者說要給主管看時，再讀 references/style-guide.md 的「主管版」規則。
```

frontmatter 的規則是**開放標準**（agentskills.io 規格，2026-09-24 查）：

<ac-legacy>
<div class="tw"><table class="cmp">
  <tr><th>欄位</th><th>必填</th><th>規則</th></tr>
  <tr><td><span class="kbd">name</span></td><td>是</td><td>1–64 字；小寫英數與連字號；不能以連字號開頭／結尾、不能連續兩個連字號；<b>要跟資料夾同名</b></td></tr>
  <tr><td><span class="kbd">description</span></td><td>是</td><td>1–1,024 字；要寫「做什麼」和「什麼時候用」</td></tr>
  <tr><td><span class="kbd">license</span></td><td>否</td><td>授權名稱或附帶的授權檔</td></tr>
  <tr><td><span class="kbd">compatibility</span></td><td>否</td><td>≤500 字；需要什麼環境（產品、系統套件、網路）</td></tr>
  <tr><td><span class="kbd">metadata</span></td><td>否</td><td>任意字串鍵值（作者、版本…）</td></tr>
  <tr><td><span class="kbd">allowed-tools</span></td><td>否</td><td>預先核准的工具清單（實驗性，各家支援程度不同）</td></tr>
</table></div>
</ac-legacy>

真實世界的 skill 長什麼樣？做出這堂課的就是一個：本站 repo 裡的 `make-lesson`，SKILL.md 之外還有 2 份 references（工程底線、網站規範）、9 支 scripts、8 個範本。實驗場 1️⃣ 把它和另外 8 個 skill 一個檔一個檔攤開，量給你看每層多少 token。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-skills/lesson.py" target="_blank" rel="noopener">到實驗場 1️⃣ 拆開 make-lesson</a>

## 02 · 三層載入：用到才付錢

<ac-callout type="key" title="一句話重點">

Agent 啟動時只讀每個 skill 的 name＋description（<span class="l1">Level 1</span>）；判斷用得上才讀 SKILL.md 全文（<span class="l2">Level 2</span>）；做到那一步才讀參考檔、跑腳本（<span class="l3">Level 3</span>）。這叫**漸進揭露**（progressive disclosure）。

</ac-callout>

為什麼要這麼麻煩？回想主線講過的兩件事：上下文有上限，而且 API 是無狀態的——**每一輪都要把整包上下文重送一次**。塞進 system prompt 的每一個字，整場對話每一輪都在付錢。用本 repo 的 skill 實際量一次（token 用 tiktoken `o200k_base`，2026-09-24 的檔案快照）：

<ac-legacy>
<div class="tw"><table class="cmp">
  <tr><th>層級</th><th>什麼時候進上下文</th><th>規格建議</th><th>make-lesson 實測</th><th>本 repo 9 個 skill 合計</th></tr>
  <tr><td class="l1">Level 1</td><td>一直都在（啟動就載入）</td><td>約 100 tokens／個</td><td class="n">156</td><td class="n">561</td></tr>
  <tr><td class="l2">Level 2</td><td>判斷用得上才讀 SKILL.md</td><td>&lt; 5,000 tokens、&lt; 500 行</td><td class="n">4,189</td><td class="n">20,695</td></tr>
  <tr><td class="l3">Level 3</td><td>做到那一步才讀／跑</td><td>不限（沒讀就不花）</td><td class="n">42,028</td><td class="n">51,717</td></tr>
</table></div><p class="src">Level 1 的 561 只算 8 個能被模型自己叫的 skill（第 9 個 <span class="kbd">grill-me</span> 設成只能手動叫，不進清單）。</p>
</ac-legacy>

換成 Claude 自己的 tokenizer 呢？我們在一個玩具專案裡用 Claude Code 2.1.281＋claude-haiku-4-5 實測，只改 `.claude/skills/` 裝了什麼，讀 API 回報的 input tokens：沒裝 skill 時每輪 21,012；裝進 make-lesson <strong>+198</strong>、publish-videos <strong>+212</strong>、九個全裝 <strong>+468</strong>；而一旦真的叫了 make-lesson，下一輪一口氣 <strong>+5,376</strong>——那就是 Level 2 進場。

便宜不等於免費。Claude Code 把所有 skill 的描述排成一張清單，這張清單有**字元預算**（文件寫「context window 的 1%」）。九個全裝那一次，debug log 當場跳出：

```text
[WARN] Skill listing over budget: 21 skills, 8210 chars > 8000 budget
— descriptions will be truncated.
```

21 個＝Claude Code 內建的 13 個＋我們 8 個。超過預算，最少用的 skill 描述會被截短、甚至只剩名字——而描述正是模型決定要不要叫它的唯一依據（下一節）。**skill 不是裝越多越好**，用不到的就關掉。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-skills/lesson.py" target="_blank" rel="noopener">到實驗場 2️⃣ 拉一場對話的 token 帳</a>

## 03 · description 是 skill 唯一的招牌

<ac-callout type="key" title="一句話重點">

模型打開 SKILL.md 之前，對這個 skill 的全部認識就是 **description**。寫太模糊，該用的時候叫不到；寫太寬，不該用的時候亂叫——而且**換個模型，結果可能完全不同**。

</ac-callout>

開場那個實驗的設計照 agentskills.io 的建議：12 句 prompt，6 句該觸發（有直說「週報」的、沒說的、英文的），6 句是「差一點」——跟 timesheet 或主管沾邊、但要的不是週報（改一筆工時、寫請假信、寫轉 Excel 的程式）。每句跑 3 次，看模型有沒有載入 skill。Claude 那組結果（claude-haiku-4-5，2026-09-24，每格 18 次）：

<ac-legacy>
<div class="tw"><table class="cmp">
  <tr><th>description</th><th>該觸發（18 次）</th><th>誤觸發（18 次）</th><th>觀察</th></tr>
  <tr><td><b>模糊版</b>「協助處理報告。」</td><td class="n">12</td><td class="n">0</td>
      <td>英文的 status update 3 次全沒叫到；「主管要本週工作摘要」只叫到 1 次——另外兩次它自己讀 CSV、自己寫</td></tr>
  <tr><td><b>精準版</b>（上一節那段）</td><td class="n">18</td><td class="n">0</td><td>每一句該觸發的都是第一步就叫 skill</td></tr>
  <tr><td><b>太寬版</b>「跟 timesheet、工時、主管或撰寫文件有任何關係就用」</td><td class="n">18</td><td class="n bad">1</td>
      <td>請假信那句被叫了 1 次；Claude 其實很保守</td></tr>
</table></div>
</ac-legacy>

沒叫到 skill 的那幾次，haiku 自己寫的週報裡「總工時」分別寫了 <b class="bad">128.5</b>、141、<b class="bad">138</b> 小時——正確答案是 141。格式也每次都不一樣。skill 沒被叫到的代價不只是「沒用到」，而是**SOP 整個沒發生**。

把開場 hero 的模型切到 **qwen3.5-2b**（開源 2B 小模型，接在本課的最小 skill loader 上）：同樣 12 句，模糊版和太寬版是**每一句都叫**，連「什麼是 OKR」都 3/3；精準版也還有 10/18 次誤觸發。觸發品質是 description 和模型能力一起決定的——**換 agent、換模型，觸發測試要重跑**。

寫 description 的四條原則（agentskills.io〈Optimizing skill descriptions〉）：

<ac-legacy>
<ol class="rules">
  <li><b>用祈使句告訴 agent 何時動手</b>：「當使用者…時使用」，而不是「這個技能可以…」。</li>
  <li><b>寫使用者想達成什麼</b>，不是內部怎麼實作。</li>
  <li><b>主動一點</b>：把沒說出關鍵字的說法也列進去（「即使他沒說出『週報』兩個字」、status report、進度彙整）。</li>
  <li><b>畫邊界</b>：加一句「不用於…」，擋掉差一點的請求；總長守在 1,024 字內、重點放最前面（清單超預算時後面會被截掉）。</li>
</ol><p class="src">
  另一個實測細節：「timesheet.csv 每個欄位代表什麼意思？」三個版本都沒觸發——agent 通常只在任務需要額外知識或流程時才去翻 skill，自己讀一下檔就能答的事，description 寫得再像也不會叫。
</p>
</ac-legacy>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-skills/lesson.py" target="_blank" rel="noopener">到實驗場 3️⃣ 看熱圖、重播每一次</a>

## 04 · 確定性的工作交給程式，不靠模型

<ac-callout type="key" title="一句話重點">

會算錯、要每次都一樣的步驟（加總、轉檔、檢查格式），寫成 `scripts/` 讓 agent 去執行——腳本的程式碼**不進上下文**，只有輸出進來。

</ac-callout>

週報 SOP 第 1 步寫「工時一律照抄腳本輸出，**不要自己加總**」。為什麼要這麼兇？我們把 36 筆 timesheet 直接貼給模型、不准用工具，要它加總四個專案的工時（實測，2026-09-24）：

<ac-legacy>
<div class="tw"><table class="cmp">
  <tr><th>誰來加總</th><th>次數</th><th>四個專案全對</th></tr>
  <tr><td>qwen3.5-2b 心算（12／24／36 筆各 5 次）</td><td class="n">15</td><td class="n bad">0</td></tr>
  <tr><td>claude-haiku-4-5 心算（36 筆）</td><td class="n">5</td><td class="n">3</td></tr>
  <tr><td><span class="kbd">scripts/hours.py</span>（15 行 Python）</td><td class="n">每次</td><td class="n">每次</td></tr>
</table></div>
</ac-legacy>

重點不是「模型不會加法」——大模型多數時候是對的。重點是 SOP 要的是**每次都對、而且查得到為什麼對**。寫成腳本還順便省 token：本 repo 的 `publish-videos` skill 帶了 3 支腳本、共 7,037 tokens 的程式碼，它的 SKILL.md 開宗明義：「格式由程式與 video/config.json 決定，不由對話決定」——那 7 千 tokens 從來不必進上下文。

實驗場 4️⃣ 有兩段**載入了 skill** 的完整執行紀錄可以重播。haiku 照 SOP 叫 skill → 跑 hours.py → 讀 timesheet → 讀範本 → 交件，工時表一字不差是腳本輸出；但第 4 步「要給主管看就讀文風規則」它沒做——Level 3 讀不讀，**是模型判斷的**。2B 小模型也照做跑了腳本、工時全對，卻跳過「讀 note 欄」，完成事項寫成空話：**交給腳本的部分穩如泰山，靠模型自律的部分看模型本事**。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-skills/lesson.py" target="_blank" rel="noopener">到實驗場 4️⃣ 比心算和腳本</a>

## 05 · Skill、MCP、CLAUDE.md、subagent、slash command：什麼時候用哪個？

<ac-callout type="key" title="一句話重點">

**永遠要遵守**的寫進專案記憶（CLAUDE.md）；**特定任務的做法**包成 Skill；**要連外部系統**用 MCP；**要乾淨的獨立上下文**開 subagent；**只准人決定何時跑**用 slash command。

</ac-callout>

<ac-legacy>
<div class="tw"><table class="cmp" style="min-width:600px">
  <tr><th>機制</th><th>什麼時候進上下文</th><th>適合放什麼</th><th>本站 repo 的真實例子</th></tr>
  <tr><td><b>CLAUDE.md</b>（專案記憶）</td><td>每次對話開頭整份載入</td><td>每一件事都要守的規則、專案地圖</td>
      <td>「course id 全站唯一」「marimo 全站釘同一版」這類硬性約束</td></tr>
  <tr><td><b>Skill</b></td><td>description 常駐，全文用到才讀</td><td>某類任務的 SOP＋腳本＋範本</td>
      <td><span class="kbd">make-lesson</span>（建課）、<span class="kbd">publish-videos</span>（上傳影片）</td></tr>
  <tr><td><b>MCP server</b></td><td>工具說明進上下文，呼叫時才執行</td><td>連外部系統、拿即時資料（程式跑在另一個行程）</td>
      <td>本站 <a href="../../llm-apps/mcp-servers/">MCP 系列課</a>；新版協定見<a href="../genai-mcp-fastmcp/">補充 D</a></td></tr>
  <tr><td><b>Subagent</b></td><td>自己一份獨立上下文</td><td>大量探索、平行工作、不想污染主對話</td>
      <td>這個補充系列 6 課，就是 6 個 subagent 平行各寫一課</td></tr>
  <tr><td><b>Slash command</b></td><td>人打 <span class="kbd">/名稱</span> 才跑</td><td>何時執行要由人決定的固定流程</td>
      <td><span class="kbd">grill-me</span>：設了 <span class="kbd">disable-model-invocation: true</span>，模型不會自己叫</td></tr>
</table></div>
</ac-legacy>

它們不是五選一，常常疊著用：本 repo 的 CLAUDE.md 有一節的標題就是「建課一律走 make-lesson skill」——**記憶負責指路、skill 負責做法**。在 Claude Code 裡，自訂 slash command 已經併進 skill（同一個資料夾格式），skill 也能設定在 subagent 裡執行、能叫 MCP 工具。用程式呼叫這一整套（Agent SDK）是[補充 C](../genai-agent-sdk/) 的主題。

先自己判斷，再展開看答案：

<ac-legacy>
<details class="pick"><summary>「所有回覆都要用繁體中文、金額一律加千分位」</summary>
<b>CLAUDE.md</b>。每一次對話、每一件事都要守的規則，本來就該一直在上下文裡；做成 skill 反而要等模型「判斷用得上」才讀。</details><details class="pick"><summary>「每月初照 12 步流程做月結報表，其中金額加總常出錯」</summary>
<b>Skill＋scripts/</b>。只在月結時需要（description 寫清楚何時用），加總交給腳本；平常只佔幾十個 tokens。</details><details class="pick"><summary>「查公司 CRM 裡某客戶的最新訂單」</summary>
<b>MCP server</b>（或一般的工具呼叫）。資料在外部系統、每次都要即時查，這是「工具」不是「做法」。若查完還有固定的整理 SOP，可以再包一個 skill 來指揮怎麼用這個工具。</details><details class="pick"><summary>「翻完整個 repo 的 300 個檔案，找出所有用到舊 API 的地方」</summary>
<b>Subagent</b>。大量讀檔會把主對話的上下文塞爆；讓分身在自己的上下文裡找，只把結論交回來。</details><details class="pick"><summary>「正式部署到 production」</summary>
<b>Slash command</b>（或 skill 加上 <span class="kbd">disable-model-invocation: true</span>）。流程可以寫好，但「什麼時候部署」要由人決定，不能讓模型覺得時機到了就自己跑。</details>
</ac-legacy>

## 06 · 一份 SKILL.md，幾十個 agent 讀得懂

<ac-callout type="key" title="一句話重點">

Agent Skills 由 Anthropic 發起、以開放標準釋出（agentskills.io）——同一個資料夾，Claude Code、Codex、GitHub Copilot、Cursor、Goose、OpenCode… 都能讀。但**各家的擴充欄位不通用**。

</ac-callout>

agentskills.io 的支援名單在 2026-09-24 列了 46 個產品，包括 Claude（網頁版與 API）、Claude Code、OpenAI Codex／ChatGPT、GitHub Copilot、VS Code、Cursor、JetBrains Junie、Gemini CLI、Kiro、Roo Code，以及開源的 Goose、OpenCode、OpenHands 等。各家放 skill 的位置不同：Claude Code 讀 `.claude/skills/`，Gemini CLI 讀 `.gemini/skills/` 或別名 `.agents/skills/`。本站 repo 的做法是 `grill-me` 本體放在 `.agents/skills/`、從 `.claude/skills/` 建一個符號連結過去——一份檔案，兩邊都讀得到；旁邊的 `agents/openai.yaml` 是 Codex 自己的擴充設定。

可攜性有兩個真實的坑，都是這一課實測撞到的：

<ac-legacy>
<ol class="rules">
  <li><b>擴充欄位</b>：用官方參考驗證器（skills-ref 0.1.1）掃本 repo 的 9 個 skill，8 個通過，
    <span class="kbd">grill-me</span> 被擋下——它用了 Claude Code 專屬的 <span class="kbd">disable-model-invocation</span>。</li>
  <li><b>寬容的解析器會藏錯</b>：description 裡寫了半形冒號（<span class="kbd">用途: 產生週報</span>），官方驗證器判 YAML 壞掉；同一份檔案放進 Claude Code，它照樣把整串字當 description 讀進清單。在這家能跑，不代表換一家也能。</li>
</ol>
</ac-legacy>

分享 skill 之前，跑一次官方驗證器（免費）：

```bash
uvx --from skills-ref agentskills validate ./weekly-report
# 文件寫的指令是 skills-ref validate，但 PyPI 上的 skills-ref 0.1.1
# 裝好的執行檔叫 agentskills（2026-09-24 實測）
```

<strong>不花錢、不用任何服務，自己動手的路徑：</strong>

- **寫與驗**：skill 只是文字檔，任何編輯器都能寫；實驗場 5️⃣ 的驗證器逐條照官方規則，上面那行 `uvx` 是官方工具本身（本課實測過）。
- **自己當 agent**：本課的[實測腳本](https://github.com/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/_spikes/spike_genai_skills.py) 裡有一支約 60 行的最小 skill loader——清單放 system prompt、模型要求才塞 SKILL.md、要求才跑腳本，接任何 OpenAI 相容端點（預設是本機 Ollama 的 `http://localhost:11434/v1`）。我們用 qwen3.5-2b 跑通過（就是 hero 裡 qwen 那組）；**Ollama 本身沒有實測**，走的是同一個介面。
- **用現成的開源 agent**：Goose、OpenCode 等都在 agentskills.io 的支援名單上、也能接本機模型——本課沒有逐一實測。
- 注意：網路上「用免費的 Gemini CLI 玩 skill」的舊教學已不適用——Google 公告 Gemini CLI 的免費使用在 2026-06-18 停止服務、改由 Antigravity CLI 接手。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-skills/lesson.py" target="_blank" rel="noopener">到實驗場 5️⃣ 驗證你的 SKILL.md</a>

## 07 · 本課名詞速查卡

- **Agent Skill**：一個資料夾＋一份 SKILL.md（frontmatter＋SOP），可附 scripts／references／assets——**把做法打包給 agent**。
- **漸進揭露**：三層載入：name＋description 常駐 → 用得上才讀 SKILL.md → 做到才讀檔／跑腳本。**用到才付 token**。
- **description**：模型決定叫不叫 skill 的唯一依據：寫「何時用」、列沒講關鍵字的說法、畫「不用於」的邊界；換模型要重測。
- <strong>scripts/</strong>：確定性步驟交給程式：**程式碼不進上下文，只有輸出進**；每次都對、查得到為什麼對。
- **CLAUDE.md vs Skill**：永遠要守的進記憶（每次都載入）；特定任務的做法進 skill（用到才載入）。
- **agentskills.io**：開放標準：name ≤64 小寫英數連字號且同資料夾名、description ≤1,024；各家擴充欄位不通用，分享前先跑官方驗證器。

## 08 · 六個情境：裝多少、怎麼寫招牌、能不能收

下面六個小情境，都是自己寫 skill、或請 AI 幫你寫 skill 時會碰到的判斷：看到什麼代表什麼、該選哪種做法、怎麼交代、交回來的東西能不能收。每題先想一下再點選項，點了就看得到為什麼；選錯可以直接改選。

<ac-widget src="./widgets/situations.js" title="六個情境，各選一個" height="1400">

（互動載入失敗時的文字版）

1. **裝了很多 skill 之後，debug log 出現「清單超過預算、描述會被截短」的警告，代表什麼？** 所有 skill 的描述排成的那張清單超過了字元預算，有些 description 會被截短、甚至只剩名字，模型可能因此叫不到它們。該把用不到的 skill 關掉。這跟 SKILL.md 全文無關，全文要等模型決定叫它才會讀。
2. **一場完全沒提到週報的對話裡，週報 skill 每一輪佔了上下文的什麼？** 只有 name 和 description 那幾行。SKILL.md 全文要用得上才讀，參考檔要做到那一步才讀，腳本的程式碼從來不進上下文。
3. **同事用英文說要寫 status update，哪一種 description 最有機會叫到 skill？** 寫清楚做什麼、什麼時候用，列出 status report、本週工作摘要這些沒說「週報」的說法，再加一句不用於什麼。「協助處理報告。」太模糊；把整份 SOP 塞進 description 也不對，步驟放在本文。
4. **怎麼請 AI 把月結 SOP 寫成 skill？** 交代 description 要寫做什麼、何時用、不用於什麼；金額加總寫成腳本；交回前跑官方驗證器，並用該觸發、差一點不該觸發的句子各試幾次，列出有沒有叫到 skill。
5. **AI 只用「幫我寫這週的週報」試了 3 次、3 次都叫到，能不能收？** 還不能收：直接說「週報」最容易對上。要加沒說週報的說法、英文的說法，以及差一點不該觸發的請求再測。叫到 skill 也不代表每一步都照做，交出來的週報還是要看。
6. **要把在 Claude Code 裡用得很順的 skill 分享給用別家 agent 的同事，先做什麼？** 先跑官方驗證器，處理掉只有 Claude Code 認得的擴充欄位；換了 agent、換了模型，觸發測試要重跑。不必每家各寫一份，同一個資料夾大家都讀得懂。

</ac-widget>

想自己動手跑，可以到實驗場。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/genai-intro/genai-skills/lesson.py" target="_blank" rel="noopener">到實驗場 6️⃣ 自己跑一次</a>

## 09 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "團隊整理出 30 份作業 SOP（發版檢查、月結、客訴回覆…），每份 2–4 千 tokens。有人提議：「全部貼進 CLAUDE.md，AI 就什麼都會了。」你會怎麼做？",
   "options": [
    "照做——CLAUDE.md 每次都載入，最保險",
    "合併成一個大 skill，description 寫「公司所有作業流程」",
    "每份 SOP 各做一個 skill，description 寫清楚何時用；只有「每件事都要守」的規則留在 CLAUDE.md",
    "每份 SOP 各包成一個 MCP server"
   ],
   "answer": 2,
   "explain": "30 份 × 3 千 tokens ≈ 9 萬 tokens，放進 CLAUDE.md 等於**每一輪**都重送 9 萬——對話越長越貴，還會擠壓真正的工作空間（實驗場 2️⃣ 可以拉給自己看）。拆成 30 個 skill，平常只有 30 段描述常駐（本 repo 實測一個約 30–170 tokens），真的要做月結才把月結那份讀進來。B 只是換個地方塞：一個大 skill 一觸發就是 9 萬 tokens，而且「公司所有作業流程」這種描述什麼都像、什麼都不準。D 搞錯層次：SOP 是「做法」，MCP 是連外部系統的「工具」；需要查外部資料時，skill 可以指揮模型去用 MCP 工具，兩者是搭配關係。"
  },
  {
   "type": "single",
   "q": "你的 weekly-report skill 在 Claude Code 裡用得好好的。同事要拿去別的 agent 用，先跑了官方驗證器，卻得到下面的錯誤。最可能的原因與修法是？",
   "options": [
    "官方驗證器不支援中文，description 要改寫成英文",
    "YAML 裡沒加引號的值不能再出現「冒號＋空格」，會被當成另一組鍵值——把整段 description 用引號包起來（或改用全形冒號、區塊寫法）",
    "Claude Code 能跑就代表檔案沒問題，是同事的驗證器版本太舊",
    "description 太短了，要超過 50 字才合法"
   ],
   "answer": 1,
   "code": "$ cat weekly-report/SKILL.md\n---\nname: weekly-report\ndescription: 用途: 產生週報: 每週五用\n---\n\n$ uvx --from skills-ref agentskills validate ./weekly-report\nValidation failed for weekly-report:\n  - Invalid YAML in frontmatter: mapping values are not allowed here\n  in \"<unicode string>\", line 3, column 16:\n    description: 用途: 產生週報: 每週五用\n                   ^ (line: 3)",
   "explain": "錯誤訊息的箭頭指在第 3 行第 16 欄——「用途:」後面那個冒號。YAML 看到沒加引號的值裡又出現「冒號＋空格」，會以為你要開始另一組鍵值，於是判定格式錯誤。修法：`description: \"用途: 產生週報: 每週五用\"`，或用全形「：」、或改成 `description: >` 的區塊寫法。為什麼 Claude Code 沒事？我們實測（2.1.281）它的解析很寬容，照樣把整串字當 description——**寬容的 agent 會把錯藏起來**，換到嚴格的解析器才爆，所以 C 正好說反。A 不對：官方驗證器對中文 description 完全沒意見（同一份檔換成全形冒號就通過）；D 是無中生有，規格只要求 1–1,024 字。英文使用者最常撞的版本是 `description: Use when: ...`，原因一模一樣。"
  },
  {
   "type": "single",
   "q": "專案裝了下面這個 skill。使用者說「write up this week's status update for the team lead from timesheet.csv」，實測 3 次 Claude 都是先讀 CSV 就自己寫，從沒叫 skill，交出來的總工時還一次 141、一次 138。最該先改哪裡？",
   "options": [
    "description 太模糊：改寫成「做什麼＋何時用」，列出 status report、本週工作摘要等沒講「週報」的說法，再加一句不用於什麼",
    "skill 沒裝好——Claude Code 讀不到這個資料夾",
    "SKILL.md 本文太短，要把 SOP 寫得更詳細模型才會用",
    "在 frontmatter 加 allowed-tools，讓它有權限執行 hours.py"
   ],
   "answer": 0,
   "code": "---\nname: weekly-report\ndescription: 協助處理報告。\n---\n# ACME 週報 SOP\n1. 先執行 scripts/hours.py 加總工時，不要自己加總\n...\n\n（實測紀錄，claude-haiku-4-5，2026-09-24：3 次的動作都是\n Read(timesheet.csv) → 自己寫報告；沒有任何一次呼叫 Skill）",
   "explain": "模型決定要不要叫 skill 時，只看得到 name 和 description——本文寫得再好，沒被叫到就等於不存在（所以 C 不對）。「協助處理報告。」沒說何時用、沒有任何跟 status update 對得上的字，英文請求自然對不上。我們實測把同一個 skill 的 description 換成精準版（寫明週報、本週工作摘要、status report、進度彙整，「即使沒說出『週報』兩個字」，以及不用於什麼），同一句英文 3 次都是第一步就叫 skill。B 可以排除：同一個模糊版，「幫我寫這週的週報」3 次都有叫到——skill 在清單上，只是描述沒涵蓋這種說法。D 解的是「叫了之後能不能跑腳本」，但這裡根本沒叫。"
  },
  {
   "type": "single",
   "q": "你想讓 agent 在「使用者說要發新版」時照 12 步流程做：跑測試、比對三個檔案裡的版本號一致、產 changelog。其中版本號比對很容易看走眼。最合適的包法是？",
   "options": [
    "把 12 步寫進 CLAUDE.md，確保它永遠記得",
    "把 12 步寫成一個 skill，版本號比對也寫在步驟裡請模型仔細核對",
    "開一個 subagent 專門負責發版",
    "寫成一個 skill：description 寫明「要發版、release、出新版時使用」，版本號比對寫成 scripts/ 裡的腳本，SOP 叫模型去跑它"
   ],
   "answer": 3,
   "explain": "「只在發版時需要」＝skill 的主場（平常只佔描述那幾十個 tokens）；「很容易看走眼」＝交給腳本（每次都對、程式碼不進上下文）。B 是部分正確：包成 skill 對了，但把確定性的比對交給模型「仔細核對」——實驗場 4️⃣ 的心算實測就是答案：大模型多數時候對，但不是每次。A 讓 12 步在每一輪都佔上下文，跟發版無關的對話也在付錢。C 解的是「上下文要隔離」，發版流程的問題不在這裡；而且 subagent 裡要照什麼 SOP 做，最後還是得寫成 skill 或指令。"
  }
 ]
}
</script>
</ac-quiz>
