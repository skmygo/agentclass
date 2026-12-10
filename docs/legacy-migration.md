# 舊課搬遷紀錄（marimo 時代 → v2）

舊版網站有 4 個主題、47 堂課，每課是「左邊教學頁＋右邊 marimo notebook」。2026-12-10 把它們搬進 v2 的內容格式：
4 個主題變成 4 門課（`category: ai`、`legacy: true`），47 堂課變成 47 個單元。舊版完整保存在 git tag
`legacy-2026-12-10`（含 notebook、舊網站的 HTML 與共用腳本）。

- 搬遷工具：`tools/migrate-legacy/`（說明見該目錄的 `README.md`）。
- 搬過來的內容：`content/courses/{genai-intro,llm-apps,local-llm,mlops}/`。
- 舊網址轉址：`content/redirects.yaml`。

## 怎麼搬的

| 舊版 | v2 |
|---|---|
| 主題頁 `content/<主題>/index.html` 的課程分組 | `course.yaml` 的 `chapters`（分組與順序照舊；卡片上的一句話簡介當單元的 `summary`） |
| 主題頁的介紹文字 | `course.yaml` 的 `description`（去掉「在瀏覽器裡玩、不用裝任何東西」這類舊版面說法，補一段「這門課從舊版搬來」） |
| `page_content.py` 的 `TITLE`、`VIDEO` | 單元 frontmatter 的 `title`、`video`（YouTube 由產生器統一嵌入，讀者按下才載入） |
| 教學頁正文 `WRAP` | `unit.md`：標題、段落、清單、簡單表格、程式碼區塊轉成 Markdown（程式碼由 shiki 建置期上色）。靠顏色傳達意思的表格（格子帶 inline style 或語義色 class）原樣保留 |
| 眉標＋`<h2>`（「03 · 加總等式」＋標題） | `## 03 · 標題`（保留節號） |
| `.tldr`（一句話重點） | `<ac-callout type="key" title="一句話重點">` |
| `p.note` | `<ac-callout type="note">` |
| `table.cheat`（名詞速查表） | 粗體名詞清單（390px 寬也好讀） |
| 課末測驗 `div[data-quiz]` | `<ac-quiz>`（單選、立即回饋；題目附的程式碼片段放進新增的 `code` 欄位） |
| 互動示範（SVG、canvas、按鈕、滑桿）與其他自訂區塊 | 原樣放進 `<ac-legacy>`；舊的 `STYLE` → 單元的 `legacy.css`（選擇器限縮在 `.ac-legacy`），`SCRIPT` → `legacy.js`（原樣） |
| 舊的 CSS 變數（`--ink`、`--panel`、`--c1`…`--cut`） | `ac-legacy` 元件的相容層：對應到 v2 的主題變數，深色模式另給一組調亮的語義色（沒有 JS 時跟著系統深色偏好） |
| 各課 `:root` 重新宣告的色票、寫死的色碼 | 保留各課自己的配色並自動產生深色版本；寫死的色票色碼換成該課的變數，舊色票的淺色底換成「語義色＋面板色」混色，語義色底上的白字換成面板色（深色模式才看得清楚） |
| 右邊的 marimo notebook | frontmatter 的 `legacy_lab`：產生器在單元裡放一個「實驗場」區塊，按鈕連到 molab 開啟 tag 裡的 notebook |
| 教學頁裡的 golab 按鈕（「到實驗場試試」） | 直接連到 molab 的按鈕 |
| `endnav`（上一課／下一課／回主題） | 產生器自己的上一單元／下一單元導覽；舊 endnav 裡額外的推薦連結保留成「接下來」清單 |
| 舊網址 `/<課程id>/`、`/<課程id>/nb/*`、`/<主題>/` | `/c/<主題>/<課程id>/`（notebook 頁轉到同一個單元頁）、`/c/<主題>/` |

依賴舊版面的句子（「右邊的實驗場」「到右邊 2️⃣ 節」「首次載入約需 30–60 秒」「重新整理就復原」等）改寫成
「實驗場」「在 molab 開啟」的說法；規則在 `tools/migrate-legacy/rewrites.py`（全部的課）與
`rewrites_<主題>.py`（逐課），每條逐課規則找不到要改的原文時轉換會中止，避免規則默默失效。

### 實驗場（molab）

- 網址：`https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/<主題>/<課程id>/<檔名>`。
  釘在 tag，不會因為 `main` 改成新架構而失效。
- 檔名有兩種：
  - **browser**（`lesson.py`）：舊版在瀏覽器裡用 WebAssembly 直接跑的 notebook。`genai-intro` 13 課、`local-llm` 8 課、`mlops-why`，共 22 課。
  - **external**（`<課程id>_ext.py`）：舊版就要到 molab 或本機執行的 notebook（要裝 MLflow、Dagster、FastMCP、Qdrant 等套件）。`llm-apps` 10 課、`mlops` 15 課，共 25 課。
- 實驗場區塊同時給「看原始碼」（GitHub）與本機執行的指令（`uvx marimo edit --sandbox <檔名>`）。
- notebook 本身凍結在 tag 裡，沒有改寫；裡面提到「左邊」「右邊」的說明是舊版面的用語。

### 實驗場連結實測（2026-12-10）

`node tools/migrate-legacy/verify-labs.mjs` 對 47 個實驗場逐一檢查：

- GitHub raw（`raw.githubusercontent.com/skmygo/agentclass/legacy-2026-12-10/<路徑>`）：**47／47** 回 200，內容是 marimo notebook。
- molab 頁面：**47／47** 回 200，且頁面裡找得到該 notebook 的一段中文原文（molab 對不存在的路徑也回 200、只是沒有內容，所以要比對內容）。
  browser 22 課、external 25 課全部通過。

另外用瀏覽器（Playwright）實際打開 4 課——browser 軌 `genai-tokens`、`kv-cache`，external 軌 `mlflow-tracking`、`fastmcp4`：
四頁都在約 15 秒內畫出 notebook 的「Read-only preview」（標題、說明文字、程式碼格），沒有頁面錯誤。
未登入時只能預覽；要執行得登入 molab、按 Fork 存成自己的副本——實驗場區塊的說明照這個流程寫。
（執行結果本身沒有逐課驗證：需要登入帳號，且 external 軌要裝套件，屬於 notebook 的範圍、不在這次搬遷裡改動。）

## 丟掉的東西與原因

| 丟掉的 | 原因 |
|---|---|
| 頁面右側內嵌的 notebook（Pyodide／WebAssembly 執行環境、`lesson.js` 的載入流程與狀態列） | v2 不外連 CDN，也不在頁面裡內嵌執行環境；舊版每次打開都要先下載 Python 執行環境與套件（首次載入約 30–60 秒），會拖累整站。改成實驗場區塊連到 molab，notebook 內容不變。 |
| 左右分欄與拖曳分隔線（`splitter.js`） | v2 是單欄版面（390px 寬也要好讀），沒有右欄可分。 |
| `PANEL_STEPS`（右欄 notebook 的分節導覽） | 只對應右欄 notebook 的捲動位置；notebook 移到 molab 後沒有對象。教學頁裡「到實驗場 N️⃣ 節」的說明保留，讀者在 molab 照節號找。 |
| 舊版的密碼閘（`gate.js`，鎖住 5 堂用到自架閘道的課） | v2 沒有登入或密碼的概念；上鎖的原因（頁面上的教學金鑰）已經從內容移除。 |
| 自架 LLM 閘道的網址與教學金鑰 | 公開 repo 不能有金鑰；閘道也不保證繼續提供。內容改成 `https://<你的 gateway>/v1` 與 `sk-xxxx`，實驗場區塊加註「要換成你自己的端點」（見下節）。 |
| 頁首的「下載 .py」「留言回報」連結、頁面 `<h1>`、眉標的短標籤（「03 · 加總等式」的「加總等式」） | 頁首、標題、麵包屑由產生器統一產生；「下載 .py」由實驗場區塊的「看原始碼」取代。眉標的節號保留在 h2 前面（`## 03 · …`），正文的「第 3 節」才指得到。 |
| `endnav` 裡與產生器導覽重複的「下一課」「回主題」 | 產生器已有上一單元／下一單元與課程頁連結。 |
| 舊的 favicon、OG 圖、共用頁首頁尾 | 由 v2 的網站設定提供。 |

## 依賴舊閘道的 5 堂課

`litellm-basics`、`litellm-tools`、`qdrant-basics`、`rag-zh`、`rag-mcp-agent` 的 notebook 寫死了舊站自架的 LiteLLM 閘道網址與一把教學金鑰
（舊版 `MIGRATION.md` 的「執行期依賴」）。教學頁照搬，實驗場區塊加了「環境需求」說明：呼叫模型的格子可能失敗，
要自己跑請把 notebook 開頭的 `BASE_URL`、`API_KEY` 換成自己的 OpenAI 相容端點。不呼叫模型的格子不受影響。

## 逐課清單

47 課全部搬過來，沒有整課丟掉的。29 課有影片、47 課的課末測驗都轉成 `ac-quiz`；
合計 62 個「一句話重點」、67 個註記轉成 callout，211 段程式碼轉成上色的程式碼區塊，13 張速查表轉成清單，
242 個互動示範或自訂區塊原樣保留在 `ac-legacy`。

- **新網址**：都是 `/c/<主題>/<課程id>/`；舊網址 `/<課程id>/`、`/<課程id>/nb/*` 由 `content/redirects.yaml` 轉過來。
- **實驗場**：browser＝舊版在瀏覽器內執行的 `lesson.py`；external＝舊版就在 molab／本機執行的 `<課程id>_ext.py`。
- **升級**：各項的數量（callout、程式碼區塊、原樣區塊）。
- **備註**：審稿時逐課修的地方與留下的疑慮。所有課共同的修正（版面用語、深色模式配色、節號）不再逐課列出。

### 生成式 AI 導論（`genai-intro`，13 課）

| 舊課 id | 新網址 | 實驗場 | 影片 | 升級 | 備註 |
|---|---|---|---|---|---|
| `genai-tokens` | `/c/genai-intro/genai-tokens/` | browser（`lesson.py`） | 有 | 測驗→ac-quiz、重點→callout×4、註記→callout×1、程式碼上色×4、速查表→清單、互動／原樣區塊×2 | hero 的 token／byte 方塊寫死的淺底改成語義色混色（深色模式可讀）。 |
| `genai-training` | `/c/genai-intro/genai-training/` | browser（`lesson.py`） | 有 | 測驗→ac-quiz、重點→callout×5、註記→callout×1、程式碼上色×4、速查表→清單、互動／原樣區塊×3 | 測驗題 1 處版面用語；三個訓練階段的配色從 JS 寫死改成色票變數。淺色模式 STAGE 2 橘字對比偏低（舊版原樣）。 |
| `genai-inference` | `/c/genai-intro/genai-inference/` | browser（`lesson.py`） | 有 | 測驗→ac-quiz、重點→callout×5、註記→callout×1、程式碼上色×4、速查表→清單、互動／原樣區塊×3 | 顯卡量表底條在深色模式是亮白條，改用格線色；判定色改成變數。 |
| `genai-reasoning` | `/c/genai-intro/genai-reasoning/` | browser（`lesson.py`） | 有 | 測驗→ac-quiz、重點→callout×4、註記→callout×1、程式碼上色×3、速查表→清單、互動／原樣區塊×4 | 問法按鈕選取後的淺底改成色調；CoT／ToT／GoT 小圖恢復固定高度（390 寬原本被放大約 3 倍）。 |
| `genai-agents` | `/c/genai-intro/genai-agents/` | browser（`lesson.py`） | 有 | 測驗→ac-quiz、重點→callout×4、註記→callout×1、程式碼上色×6、速查表→清單、互動／原樣區塊×3 | 「下一步」按鈕白字配亮藍底對比不足，改成面板色；對話泡泡配色改成變數。 |
| `genai-devstyle` | `/c/genai-intro/genai-devstyle/` | browser（`lesson.py`） | 有 | 測驗→ac-quiz、重點→callout×4、註記→callout×1、程式碼上色×4、速查表→清單、互動／原樣區塊×2 | 版面用語 2 處（含 JS 動態文字）；四種範式配色改成變數；2 段程式碼語言改標 markdown。 |
| `genai-rag` | `/c/genai-intro/genai-rag/` | browser（`lesson.py`） | 有 | 測驗→ac-quiz、重點→callout×3、註記→callout×1、程式碼上色×2、速查表→清單、互動／原樣區塊×2 | hero 紅綠標記的淺底與深綠字改成混色。 |
| `genai-rag-advanced` | `/c/genai-intro/genai-rag-advanced/` | browser（`lesson.py`） | 有 | 測驗→ac-quiz、重點→callout×5、註記→callout×1、程式碼上色×4、速查表→清單、互動／原樣區塊×10 | 9 處寫死淺底改成色調或混色；開關按鈕白字改面板色；程式碼裡下載網址從 `main` 釘到 tag。 |
| `genai-finetune` | `/c/genai-intro/genai-finetune/` | browser（`lesson.py`） | 有 | 測驗→ac-quiz、重點→callout×6、註記→callout×1、程式碼上色×4、速查表→清單、互動／原樣區塊×10 | loss mask 示範的淺底、loss 圖格線改用變數；一段錯誤訊息的程式碼語言改成 text。390 寬工具表在表內橫向捲動（原設計）。 |
| `genai-agent-sdk` | `/c/genai-intro/genai-agent-sdk/` | browser（`lesson.py`） | 有 | 測驗→ac-quiz、重點→callout×6、註記→callout×1、程式碼上色×6、速查表→清單、互動／原樣區塊×7 | 「下一步」白字改面板色；ResultMessage 泡泡原本是深墨色（深色模式 1.2:1），配色改成變數。 |
| `genai-mcp-fastmcp` | `/c/genai-intro/genai-mcp-fastmcp/` | browser（`lesson.py`） | 有 | 測驗→ac-quiz、重點→callout×5、註記→callout×1、程式碼上色×1、速查表→清單、互動／原樣區塊×8 | 版本切換鈕與 200／202／_meta／session 標籤白字改面板色；各版本配色改成變數；程式碼語言 text→http。 |
| `genai-skills` | `/c/genai-intro/genai-skills/` | browser（`lesson.py`） | 有 | 測驗→ac-quiz、重點→callout×6、註記→callout×1、程式碼上色×4、速查表→清單、互動／原樣區塊×10 | 觸發點與分數顏色改成變數；SKILL.md 程式碼改標 markdown。淺色模式「○ 沒載入」空心圓對比偏低（原設計）。 |
| `genai-vibecoding` | `/c/genai-intro/genai-vibecoding/` | browser（`lesson.py`） | 有 | 測驗→ac-quiz、重點→callout×5、註記→callout×1、程式碼上色×1、速查表→清單、互動／原樣區塊×6 | 說明句補回「實驗場在哪裡開」；「在你的瀏覽器裡重跑」改成「在 notebook 裡重跑」；策略配色改成變數。 |

### 學 LLM 應用開發（`llm-apps`，10 課）

| 舊課 id | 新網址 | 實驗場 | 影片 | 升級 | 備註 |
|---|---|---|---|---|---|
| `litellm-basics` | `/c/llm-apps/litellm-basics/` | external（`litellm-basics_ext.py`） | 有 | 測驗→ac-quiz、註記→callout×2、程式碼上色×1、互動／原樣區塊×2 | 需要自己的 LLM 端點（見上節）。原文「課程提供一把教學用 key」改成「需要自己的 OpenAI 相容端點與 key」；390 寬時供應商方塊蓋住 LiteLLM 方塊，已調窄。兩個測驗選項仍以「教學 key」為情境（不影響作答）。 |
| `litellm-tools` | `/c/llm-apps/litellm-tools/` | external（`litellm-tools_ext.py`） | 有 | 測驗→ac-quiz、註記→callout×1、程式碼上色×1、互動／原樣區塊×2 | 需要自己的 LLM 端點（見上節）。「掃遍教學 key 能用的模型」改成「掃遍 gateway 上能用的模型」。一個測驗選項仍提到「教學 key」。 |
| `fastmcp4` | `/c/llm-apps/fastmcp4/` | external（`fastmcp4_ext.py`） | 有 | 測驗→ac-quiz、註記→callout×1、程式碼上色×4、互動／原樣區塊×2 | `notifications/initialized` 在窄欄改成斷在斜線後。 |
| `qdrant-basics` | `/c/llm-apps/qdrant-basics/` | external（`qdrant-basics_ext.py`） | 有 | 測驗→ac-quiz、註記→callout×1、程式碼上色×1、互動／原樣區塊×2 | 需要自己的 LLM 端點（見上節）。sweet = 1 時圖上標籤重疊、query 被右緣裁到（舊版原樣）。 |
| `rag-zh` | `/c/llm-apps/rag-zh/` | external（`rag-zh_ext.py`） | 有 | 測驗→ac-quiz、註記→callout×1、程式碼上色×2、互動／原樣區塊×2 | 需要自己的 LLM 端點（見上節）。 |
| `rag-mcp-agent` | `/c/llm-apps/rag-mcp-agent/` | external（`rag-mcp-agent_ext.py`） | 有 | 測驗→ac-quiz、註記→callout×2、程式碼上色×3、互動／原樣區塊×3 | 需要自己的 LLM 端點（見上節）。 |
| `fastmcp4-auth` | `/c/llm-apps/fastmcp4-auth/` | external（`fastmcp4-auth_ext.py`） | 有 | 測驗→ac-quiz、註記→callout×1、程式碼上色×4、互動／原樣區塊×3 | 這課把色票重新定義（200 綠、401 紅、資訊藍），恢復成這課自己的配色。 |
| `fastmcp4-state` | `/c/llm-apps/fastmcp4-state/` | external（`fastmcp4-state_ext.py`） | 有 | 測驗→ac-quiz、註記→callout×1、程式碼上色×2、互動／原樣區塊×4 |  |
| `fastmcp4-features` | `/c/llm-apps/fastmcp4-features/` | external（`fastmcp4-features_ext.py`） | 有 | 測驗→ac-quiz、註記→callout×1、程式碼上色×4、互動／原樣區塊×2 |  |
| `mcp-servers` | `/c/llm-apps/mcp-servers/` | external（`mcp-servers_ext.py`） | 有 | 測驗→ac-quiz、註記→callout×1、程式碼上色×3、互動／原樣區塊×4 | stdio／HTTP 徽章用這課自訂的紫、青綠色，恢復原配色。 |

### 個人地端大語言模型實作（`local-llm`，8 課）

| 舊課 id | 新網址 | 實驗場 | 影片 | 升級 | 備註 |
|---|---|---|---|---|---|
| `ollama-vs-vllm` | `/c/local-llm/ollama-vs-vllm/` | browser（`lesson.py`） | — | 測驗→ac-quiz、註記→callout×2、程式碼上色×2、互動／原樣區塊×8 | 刪掉 hero 的「首次載入約 30–60 秒」；版面用語 2 處；「回頭看 03 節」改成指名該節標題；`llama-server` 程式碼改標 bash。 |
| `sampling-params` | `/c/local-llm/sampling-params/` | browser（`lesson.py`） | — | 測驗→ac-quiz、註記→callout×4、互動／原樣區塊×6 | 版面用語 4 處；公式「出現次數 − pres_penalty」補回空白。淺色模式橘、綠字對比約 2.5–2.8（舊色票原樣）。 |
| `kv-cache` | `/c/local-llm/kv-cache/` | browser（`lesson.py`） | — | 測驗→ac-quiz、註記→callout×3、程式碼上色×1、互動／原樣區塊×4 | 版面用語 11 處（含測驗解釋）；hero 兩排格子其實是上下排列，「左邊／右邊」改成「上排／下排」（正文與 JS）；記憶體表原樣保留以保留紅色列。 |
| `prompt-caching` | `/c/local-llm/prompt-caching/` | browser（`lesson.py`） | — | 測驗→ac-quiz、註記→callout×3、程式碼上色×1、互動／原樣區塊×4 | 版面用語 2 處；實驗場第 4 節兩張圖其實上下排，「左／右」改成「上圖／下圖」。 |
| `kv-offload` | `/c/local-llm/kv-offload/` | browser（`lesson.py`） | — | 測驗→ac-quiz、註記→callout×1、程式碼上色×2、互動／原樣區塊×7 | hero 四層的顏色從 JS 寫死改成變數。hero 說「右邊那欄是拿回 GPU 要多久」，那欄實際顯示頻寬（舊版原文如此，保留）。 |
| `speculative-decoding` | `/c/local-llm/speculative-decoding/` | browser（`lesson.py`） | — | 測驗→ac-quiz、註記→callout×2、程式碼上色×7、互動／原樣區塊×3 | 版面用語 13 處（含程式碼註解、按鈕文字、測驗）；「第 8 節」改成指名該節；驗證對照表原樣保留並補回格線；2 段程式碼語言修正。 |
| `llm-observability` | `/c/local-llm/llm-observability/` | browser（`lesson.py`） | — | 測驗→ac-quiz、註記→callout×6、程式碼上色×4、互動／原樣區塊×5 | 版面用語 6 處；表格裡 5 處「第 N 節」改成指名該節；PromQL 改標 text。 |
| `lora-basics` | `/c/local-llm/lora-basics/` | browser（`lesson.py`） | — | 測驗→ac-quiz、註記→callout×1、程式碼上色×4、互動／原樣區塊×4 | 版面用語 4 處；hero SVG 寫死的顏色改成變數（原本深色模式是白板）。390 寬時 hero SVG 縮成約 0.57 倍、標籤約 7px，很難讀（圖要靠整寬畫最大 rank，沒有裁）。 |

### MLOps 自動化技術（`mlops`，16 課）

| 舊課 id | 新網址 | 實驗場 | 影片 | 升級 | 備註 |
|---|---|---|---|---|---|
| `mlops-why` | `/c/mlops/mlops-why/` | browser（`lesson.py`） | 有 | 測驗→ac-quiz、註記→callout×4、程式碼上色×1、互動／原樣區塊×6 | 版面用語由通用規則改寫。開場圖「可接受底線 0.85」的字壓在折線上（舊版原樣）。 |
| `mlflow-tracking` | `/c/mlops/mlflow-tracking/` | external（`mlflow-tracking_ext.py`） | 有 | 測驗→ac-quiz、註記→callout×1、程式碼上色×4、互動／原樣區塊×3 | `.four` 卡片裡第二個 `<b>` 被舊樣式當成區塊而斷行，改成只有第一個當標題。淺色模式表頭橘／綠字對比約 2.5（舊設計）。 |
| `mlflow-registry` | `/c/mlops/mlflow-registry/` | external（`mlflow-registry_ext.py`） | 有 | 測驗→ac-quiz、註記→callout×1、程式碼上色×5、互動／原樣區塊×2 | 程式碼行裡的綠色 `@champion` 淺色模式對比 2.57（舊設計）。 |
| `dagster-assets` | `/c/mlops/dagster-assets/` | external（`dagster-assets_ext.py`） | 有 | 測驗→ac-quiz、註記→callout×1、程式碼上色×10、互動／原樣區塊×3 | 一段錯誤訊息的程式碼語言 yaml→text。 |
| `dagster-automation` | `/c/mlops/dagster-automation/` | external（`dagster-automation_ext.py`） | 有 | 測驗→ac-quiz、註記→callout×1、程式碼上色×8、互動／原樣區塊×3 | `.three` 卡片的斷行修正同 mlflow-tracking；一段程式碼語言 yaml→text。 |
| `mlops-pipeline` | `/c/mlops/mlops-pipeline/` | external（`mlops-pipeline_ext.py`） | 有 | 測驗→ac-quiz、註記→callout×1、程式碼上色×7、互動／原樣區塊×5 | 「被跳過步驟」的白色斜紋改面板色；品質閘結論寫死的深綠／深紅字補上深色模式顏色。 |
| `model-serving` | `/c/mlops/model-serving/` | external（`model-serving_ext.py`） | — | 測驗→ac-quiz、註記→callout×1、程式碼上色×7、互動／原樣區塊×7 | HTTP 狀態碼徽章白字改面板色。390 寬時 `load_model` 斷成兩行。 |
| `model-monitoring` | `/c/mlops/model-monitoring/` | external（`model-monitoring_ext.py`） | — | 測驗→ac-quiz、註記→callout×1、程式碼上色×7、互動／原樣區塊×3 |  |
| `optuna-hpo` | `/c/mlops/optuna-hpo/` | external（`optuna-hpo_ext.py`） | — | 測驗→ac-quiz、註記→callout×1、程式碼上色×6、互動／原樣區塊×9 | 熱圖格子是固定色階，格內試驗編號改成固定深色字（原本深色模式會消失）。 |
| `data-validation` | `/c/mlops/data-validation/` | external（`data-validation_ext.py`） | — | 測驗→ac-quiz、註記→callout×1、程式碼上色×12、互動／原樣區塊×11 | 一段程式碼語言 python→text。窄欄的兩字中文標籤被擠成一字一行（舊版桌面也一樣）。 |
| `mlflow-tracing` | `/c/mlops/mlflow-tracing/` | external（`mlflow-tracing_ext.py`） | — | 測驗→ac-quiz、註記→callout×1、程式碼上色×10、互動／原樣區塊×11 | span 類型徽章白字改面板色；CHAIN 寫死的深灰徽章與長條改成墨色變數（原本深色模式幾乎看不見）；一段程式碼語言 python→text。 |
| `feature-store` | `/c/mlops/feature-store/` | external（`feature-store_ext.py`） | — | 測驗→ac-quiz、註記→callout×1、程式碼上色×6、互動／原樣區塊×9 | 「沒有快照」格子的白色斜紋改面板色。 |
| `dvc-basics` | `/c/mlops/dvc-basics/` | external（`dvc-basics_ext.py`） | — | 測驗→ac-quiz、註記→callout×1、程式碼上色×14、互動／原樣區塊×5 |  |
| `ml-testing` | `/c/mlops/ml-testing/` | external（`ml-testing_ext.py`） | — | 測驗→ac-quiz、註記→callout×1、程式碼上色×7、互動／原樣區塊×10 | 這課的 `--c3` 是紫色（行為測試），恢復成這課自己的配色；通過／失敗圓點與 exit code 徽章白字改面板色。 |
| `model-explainability` | `/c/mlops/model-explainability/` | external（`model-explainability_ext.py`） | — | 測驗→ac-quiz、註記→callout×1、程式碼上色×8、互動／原樣區塊×14 | 3 段公式與執行輸出的程式碼語言 python→text。 |
| `onnx-export` | `/c/mlops/onnx-export/` | external（`onnx-export_ext.py`） | — | 測驗→ac-quiz、註記→callout×2、程式碼上色×6、互動／原樣區塊×4 | 2 段輸出與錯誤訊息的程式碼語言改成 text。 |


## 已知的限制

- **淺色模式的語義色文字對比偏低**：舊色票的橘（`#DD8452`）、綠（`#55A868`）當文字色放在淺色底上，對比約 2.4–2.8。
  這是舊站原本的設計；深色模式已全部提亮（逐課操作所有互動後量過，深色模式沒有低於 3 的文字）。
- **島內表格的欄寬**：原樣保留的舊表格由瀏覽器自動配欄寬，窄欄裡的兩字中文標籤偶爾一字一行（舊版桌面也一樣）。
- **JS 寫死的顏色**：舊課互動腳本裡寫死的色碼已逐課改成變數；之後改 `legacy.js` 時，新的顏色也請用 `var(--c1)` 這類變數。
- **notebook 不會更新**：實驗場連到 tag 裡凍結的檔案；notebook 內「左邊」「右邊」的說明是舊版面的用語，依賴舊閘道的 5 課要自己換端點。
