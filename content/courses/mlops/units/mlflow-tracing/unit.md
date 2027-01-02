---
title: "MLflow Tracing：LLM 應用的每一步都留下軌跡"
summary: "LLM 應用出錯只看得到最後一句話——把一次請求拆成 retriever → prompt → llm 的 span 樹，看每步的輸入輸出與毫秒；人工標記與程式化 scorer 評分、Prompt Registry 給 prompt 版本與 alias，哪個回答是哪一版 prompt 一查就知道。"
legacy_lab:
  path: content/mlops/mlflow-tracing/mlflow-tracing_ext.py
  kind: external
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 mlops/mlflow-tracing（tag legacy-2026-12-10）轉換而來。 -->

客服機器人回了一句「可以分期，通常提供 3 期與 6 期免利息。」，客戶照做了，然後投訴。你手上只有這句話——是**檢索**沒撈到文件？**prompt** 沒把文件放進去？還是**模型**自己編的？點下面任何一個問題，把中間那段點亮：

<ac-legacy>
<div class="hero-demo" id="tr-demo">
  <div class="ctl" id="tr-qs">
    <span class="lbl">問題</span>
    <button type="button" data-q="退貨要多久內？">退貨要多久內？</button>
    <button type="button" data-q="運費怎麼算？">運費怎麼算？</button>
    <button type="button" data-q="可以分期嗎？" class="on">可以分期嗎？</button>
  </div>
  <div class="ctl" id="tr-vs">
    <span class="lbl">prompt</span>
    <button type="button" data-v="v1" class="on">v1（舊版）</button>
    <button type="button" data-v="v2">v2（加了拒答規則）</button>
  </div>
  <div class="card">
    <div class="hd" id="tr-hd"></div>
    <div id="tr-tree"></div>
    <p class="hint">點任何一列展開它的 inputs／outputs 原文。</p>
    <div class="verdict" id="tr-verdict"></div>
  </div>
</div>
</ac-legacy>

<ac-callout type="note">

六條 trace 都是 notebook 的實測紀錄（MLflow 3.15.2，不打真的 LLM）：trace id、標籤、每個 span 的 inputs／outputs 全是原文。毫秒是單次量測——這一課的耗時來自刻意加上的模擬延遲，你自己跑會不一樣。

</ac-callout>

## 01 · 訓練記「一次訓練」，上線記「一次請求」

第 1 課的 **run** 是訓練的紀錄簿：一次訓練一筆，裡面有 params、metrics、artifacts，好壞用一個 AUC 說了算。那套東西到了 LLM 應用就整個不夠用——因為你要記的不是「今天訓了一個模型」，而是**今天有八萬個人問了問題**。

<ac-legacy>
<table class="cmp">
  <tr><th></th><th>run（第 1 課）</th><th>trace（這一課）</th></tr>
  <tr><td>記錄的單位</td><td>一次<b>訓練</b></td><td>一次<b>請求</b></td></tr>
  <tr><td>一天幾筆</td><td>幾十筆</td><td>幾十萬筆</td></tr>
  <tr><td>裡面有什麼</td><td>params / metrics / artifacts</td><td class="o"><b>span 樹</b>：每一步的 inputs、outputs、耗時、屬性</td></tr>
  <tr><td>好壞怎麼判斷</td><td>一個 AUC 說了算</td><td class="r">沒有標準答案——要人標、要 scorer 打分</td></tr>
  <tr><td>版本控制什麼</td><td>模型（Registry）</td><td class="b"><b>prompt</b>（Prompt Registry）</td></tr>
  <tr><td>出事時你要回答</td><td>當時的參數是什麼</td><td>當時<b>檢索到什麼、prompt 長什麼樣、用的哪一版</b></td></tr>
</table>
</ac-legacy>

**span** 就是「一步」：一次檢索、一次模型呼叫、一次工具呼叫。一次請求裡的每一步各是一個 span，串起來就是一棵樹——這就是 trace。你原本的 log 也記得到這些，前提是你想得到要記、而且記得下次也要記；tracing 的價值在於**它是預設就記完整的**，而且結構化到可以搜尋、可以比較、可以打分。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-tracing/mlflow-tracing_ext.py" target="_blank" rel="noopener">到 notebook 的 0️⃣ 節：假 LLM 客服與三條知識庫</a>

## 02 · 三個裝飾器，一棵樹

```python
@mlflow.trace(span_type="RETRIEVER")
def retrieve(question): ...          # 去知識庫找文件

@mlflow.trace(span_type="LLM")
def fake_llm(prompt): ...            # 呼叫模型

@mlflow.trace(name="answer", span_type="CHAIN")
def answer(question):                # 把上面兩步串起來
    ctx = retrieve(question)
    return fake_llm(f"資料：{ctx}\n問題：{question}")["content"]
```

要被記錄，只要加一行 `@mlflow.trace`。**你不用宣告誰是誰的父節點**——`answer()` 呼叫了另外兩個函式，MLflow 就把它們變成巢狀 span，**呼叫關係就是樹的形狀**。函式的參數自動變成 span 的 inputs、回傳值自動變成 outputs，你一個字都不用寫。

然後是**這一課最容易踩的一個坑**：trace 是**非同步寫入**的（不然每個請求都要等資料庫寫完才能回應）。在 notebook 或測試腳本裡「跑完馬上查」，你查到幾筆是**不一定的，而且沒有任何錯誤訊息**：

```python
for q in ["退貨要多久內？", "運費怎麼算？", "可以分期嗎？"]:
    answer(q)

mlflow.search_traces(experiment_ids=[EXP_ID])      # → 實測 0 筆或 2 筆，每次不一定
mlflow.flush_trace_async_logging()                 # ← 少了這行，上面那行就是擲骰子
mlflow.search_traces(experiment_ids=[EXP_ID])      # → 穩定 3 筆
```

背景執行緒可能剛好寫完一部分，所以結果是隨機的——<strong>「有時會過、有時不會」的測試比直接壞掉更難查</strong>。正式服務不需要 `flush`（背景執行緒自己會寫完），它是給「跑完馬上要查」的場景用的。另外注意參數名是 `experiment_ids`（複數、要 id）——寫成 `experiment_names` 會直接 `TypeError: … Did you mean 'experiment_ids'?`。

`search_traces()` 回一張 12 欄的 DataFrame（一列一條 trace，有 `trace_id`、`state`、`execution_duration`、`request`、`response`、`tags`…），要看樹則用 `mlflow.get_trace(trace_id)`：`.info` 是整條的資訊，`.data.spans` 是每一步。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-tracing/mlflow-tracing_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣–2️⃣ 節：跑三題、把 span 樹畫出來</a>

## 03 · 那個字串不影響執行，但決定三件事

`span_type="RETRIEVER"` 不會改變任何計算結果，很容易讓人覺得可有可無。它決定的是：

<ac-legacy>
<table class="cmp">
  <tr><th>它影響什麼</th><th>標對了</th><th>標錯（或沒標）</th></tr>
  <tr><td>MLflow UI 怎麼畫這一步</td><td class="g"><span class="kbd">RETRIEVER</span> 畫成「找到哪幾份文件」的清單，<span class="kbd">LLM</span> 畫成對話框並顯示 token 數</td><td class="r">畫成一坨看不懂的 JSON</td></tr>
  <tr><td>內建 scorer 找不找得到料</td><td class="g">「檢索到的文件跟問題有沒有關係」這類評分器靠 <span class="kbd">RETRIEVER</span> 找文件</td><td class="r">評分器找不到文件，靜靜跳過</td></tr>
  <tr><td>你自己的查詢與統計</td><td class="g">「所有 LLM span 的總 token」「TOOL span 的失敗率」</td><td class="r">分不了組</td></tr>
</table>
</ac-legacy>

`mlflow.entities.SpanType` 提供 15 個常數（3.15.2 實測）：`CHAIN`、`LLM`、`CHAT_MODEL`、`RETRIEVER`、`TOOL`、`AGENT`、`EMBEDDING`、`RERANKER`、`PARSER`、`GUARDRAIL`、`EVALUATOR`、`MEMORY`、`TASK`、`WORKFLOW`、`UNKNOWN`。傳字串或傳常數都可以，值一樣。

**這個欄位沒有校驗**——`span_type="RETREIVER"` 打錯字不會報錯，程式照跑、trace 照存，只是 UI 不知道怎麼畫、scorer 當作沒看到。這是最沉默的那種錯，所以能用常數就別打字串。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-tracing/mlflow-tracing_ext.py" target="_blank" rel="noopener">到 notebook 的 3️⃣ 節：15 種 span_type 與它們的用途</a>

## 04 · 一天幾十萬條，你需要能篩

```python
mlflow.get_current_active_span().set_attributes({"n_docs": len(ctx), "question_len": len(q)})
mlflow.update_current_trace(tags={"topic": "退貨"})

mlflow.search_traces(experiment_ids=[EXP_ID], filter_string="tags.topic = '退貨'")
```

MLflow 給你兩個掛東西的地方，很多人混用，但用途完全不同：

<ac-legacy>
<table class="cmp">
  <tr><th></th><th><span class="kbd">span.set_attributes()</span></th><th><span class="kbd">update_current_trace(tags=)</span></th></tr>
  <tr><td>掛在哪</td><td class="b">單一 <b>span</b></td><td class="o">整條 <b>trace</b></td></tr>
  <tr><td>典型內容</td><td><span class="kbd">n_docs</span>、<span class="kbd">top_k</span>、<span class="kbd">temperature</span></td><td><span class="kbd">topic</span>、<span class="kbd">user_tier</span>、<span class="kbd">prompt_ver</span>、<span class="kbd">session_id</span></td></tr>
  <tr><td>能拿來搜尋嗎</td><td class="r">不能（要撈回來自己看）</td><td class="g">能</td></tr>
  <tr><td>什麼時候用</td><td>事後想「<b>那一步</b>當時是什麼設定」</td><td>事前想「之後我要用什麼條件<b>撈出一群</b>請求」</td></tr>
</table>
</ac-legacy>

<strong>一句話判準：想用它「找出一群 trace」就放 tag；想用它「解釋某一步」就放 attribute。</strong>這個選擇在寫程式的當下不痛不癢，但等到出事、你想撈「所有 VIP 客戶問退貨而且答錯的請求」時，當初放錯地方的欄位就撈不出來了。

搜尋語法跟第 1 課的 `search_runs` 是同一套解析器（同樣的坑會再踩一次）。有一條分界線值得先記起來：<strong>「點」前面那一段（entity type）MLflow 會驗，「點」後面那一段（key）不會</strong>——所以打錯前綴會被罵，打錯 tag 名字只會靜靜回 0 筆。全部是實測原文：

```text
"tags.topic = 退貨"                     ← 值沒有引號
  → Parameter value is either not quoted or unidentified quote types used for string value 退貨.

"tags.topic == '退貨'"                  ← 用了 ==
  → Invalid comparator '==' not one of '{'IS NOT NULL', 'IS NULL', '!=', 'ILIKE', '=', 'LIKE', 'RLIKE'}'

"attributes.execution_duration > 100"   ← DataFrame 的欄名不是 filter 的欄名
  → Invalid attribute key 'execution_duration' specified. Valid keys are
    '{'execution_time_ms', 'status', 'name', 'timestamp_ms', 'run_id', 'request_id', …}'

"foo.topic = '退貨'"                    ← entity type 不存在
  → Invalid entity type 'foo'. Valid values are {'attribute', 'request_metadata', 'attributes',
    'metadata', 'span', 'tags', 'expectation', 'tag', 'trace', 'issue', 'feedback'}

"tags.Topic = '退貨'"                   ← 只是 tag 名字大小寫錯
  → 不報錯，回 0 筆   ← 唯一不會叫你的那一種
```

前四個會叫你，第五個不會。<strong>查不到東西的時候，先懷疑自己的 filter，不要先懷疑資料。</strong>兩個閱讀提示：那份合法清單裡 `tag` 與 `tags` 都在，兩種寫法都能用——別把少一個 s 當成 bug；還有**大括號裡的順序每次執行都不一樣**（那是 Python 的 set），上面是某一次的輸出、也做了截斷，別把順序或長度當成規格。同一組陷阱還有兩個孿生兄弟：`get_current_active_span()` 在 trace 外面呼叫回 `None`（接著 `.set_attributes()` 就是 `AttributeError`）；`update_current_trace()` 在 trace 外面呼叫**什麼都不會發生也不會報錯**——標籤靜靜地掉了。

不是每個 span 都來自裝飾器：一段 for 迴圈、一個批次流程沒有函式可以掛，就用 `with mlflow.start_span(name=…, span_type=…) as s` 手動開一個，自己呼叫 `s.set_inputs()` / `s.set_outputs()`——裝飾器做的其實就是幫你自動抓參數與回傳值而已。

<strong>順手就能拿到的第二個好處是延遲分析。</strong>「這個請求要 3 秒」是抱怨，「這 3 秒有 2.7 秒在等模型」才是可以動手的情報，而 trace 天生就有這份資料。本課實測（**耗時是刻意加上的模擬延遲**：檢索 20 毫秒、生成 50 毫秒）：

<ac-legacy>
<table class="cmp">
  <tr><th>問題</th><th>總計</th><th>retrieve</th><th>fake_llm</th><th>LLM 佔比</th></tr>
  <tr><td>退貨要多久內？（<b>第一筆</b>）</td><td class="r">130–220 ms</td><td>約 20 ms</td><td>約 50 ms</td><td>23–38%</td></tr>
  <tr><td>運費怎麼算？</td><td>71–73 ms</td><td>約 20 ms</td><td class="o">約 50 ms</td><td class="o">約 70%</td></tr>
  <tr><td>可以分期嗎？</td><td>71–92 ms</td><td>約 20–41 ms</td><td class="o">約 50 ms</td><td class="o">55–71%</td></tr>
</table>
</ac-legacy>

第一筆的總計時間明顯偏高，那是**第一次呼叫時 tracing 自己的暖機成本**，不是你的程式慢。<strong>看延遲永遠要看分佈（p50／p95），不要看單筆、更不要看第一筆。</strong>真實系統裡這張表的比例會更極端：生成通常是幾百毫秒到幾秒，檢索是幾十毫秒。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-tracing/mlflow-tracing_ext.py" target="_blank" rel="noopener">到 notebook 的 4️⃣–5️⃣ 節：六種 filter 的命中數＋延遲拆解</a>

## 05 · 沒有 AUC 的世界：把人的判斷寫回 trace

```python
TEACHER = AssessmentSource(source_type=AssessmentSourceType.HUMAN, source_id="teacher")

mlflow.log_feedback(trace_id=tid, name="correct", value=False,
                    rationale="知識庫沒有分期付款這條，模型自己編了一個答案", source=TEACHER)
mlflow.log_expectation(trace_id=tid, name="expected_answer",
                       value="手冊裡沒有寫。", source=TEACHER)
```

訓練模型時有標準答案，AUC 一個數字說了算。LLM 應用沒有這種東西——「這個回答好不好」要人看了才知道。MLflow 的做法是把人的判斷**掛回那條 trace**，叫 **assessment**：

<ac-legacy>
<table class="cmp">
  <tr><th></th><th><span class="kbd">log_feedback</span></th><th><span class="kbd">log_expectation</span></th></tr>
  <tr><td>記什麼</td><td>這次的回答<b>好不好</b></td><td>這一題<b>正確答案應該是什麼</b></td></tr>
  <tr><td>誰給的</td><td>人工標記、線上的讚／倒讚、LLM judge</td><td>人工（領域專家）</td></tr>
  <tr><td>本課實測</td><td class="r"><span class="kbd">correct = False</span>，理由寫在 <span class="kbd">rationale</span></td><td class="g"><span class="kbd">expected_answer = "手冊裡沒有寫。"</span></td></tr>
</table>
</ac-legacy>

`AssessmentSource` 要寫清楚**是誰標的**（`HUMAN` / `LLM_JUDGE` / `CODE`）——之後要分「人標的」跟「機器標的」全靠它。讀回來用 `get_trace(tid).info.assessments`，但**要重新讀一次**：assessment 是掛上去之後才存在的，手上那個舊的 trace 物件不會自己更新。

這件事的意義比它看起來大得多：<strong>一批被標記過的 trace，就是你的評估資料集。</strong>你不用另外維護一份 CSV、不用請人編題目——線上真實流量本身就是題庫，出問題的那幾條標一標，下次改 prompt 就有回歸測試可以跑。這也是為什麼上一節那些 tag 那麼重要：<strong>你要先撈得出「該標的那一群」，才標得動。</strong>

實測會踩到的一個錯誤：`log_feedback` 給一個不存在的 trace\_id 會噴 `MlflowException: Trace with ID 'tr-…' not found. It may have been deleted.`——這句話八成不是真的被刪了，而是**你忘了 flush**，trace 還在緩衝區裡沒進資料庫。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-tracing/mlflow-tracing_ext.py" target="_blank" rel="noopener">到 notebook 的 6️⃣ 節：標記那條幻覺 trace 並讀回來</a>

## 06 · 寫一個 scorer，讓機器幫你標——然後小心它騙你

```python
@scorer
def refuses_when_empty(inputs, outputs) -> bool:
    if inputs.get("context"):          # 這一題本來就該有答案 → 放行
        return True
    return "手冊裡沒有寫" in str(outputs)

mlflow.genai.evaluate(data=[{"inputs": {...}, "outputs": "..."}, ...],
                      scorers=[has_number, refuses_when_empty, short_enough])
```

人工標記很準，但一天標不了一百條。真實的做法是兩層：**code-based scorer**（純 Python 規則，快、免費、100% 可重現）處理「有沒有引用來源」「有沒有超過長度上限」「該拒答時有沒有拒答」；**LLM-as-judge scorer**（拿另一個模型當評審）處理「語氣夠不夠禮貌」「有沒有答非所問」這類寫不出規則的事——準，但要錢、要金鑰，而且**評審本身也會出錯**。這一課只跑第一種，一毛錢都不用花。

同樣三題、同一個假模型，只換 prompt 版本（v2 加了拒答規則），三個 scorer 的實測分數：

<ac-legacy>
<table class="cmp">
  <tr><th>scorer</th><th>prompt v1</th><th>prompt v2</th><th>怎麼讀</th></tr>
  <tr><td><span class="kbd">refuses_when_empty</span></td><td>0.667</td><td class="g">1.000</td><td>拒答規則生效了，幻覺被修掉 ✅</td></tr>
  <tr><td><span class="kbd">has_number</span></td><td>1.000</td><td class="r">0.667</td><td><b>看起來變差了</b></td></tr>
  <tr><td><span class="kbd">short_enough</span></td><td>1.000</td><td>1.000</td><td>兩版都沒超過 40 字</td></tr>
</table>
</ac-legacy>

<strong>但 v2 沒有變差。</strong>它那一題答的是「手冊裡沒有寫。」——**正確的拒答裡本來就不會有數字**，是這個 scorer 誤殺了它。更諷刺的是：v1 那句幻覺「3 期與 6 期免利息」裡有數字，所以 `has_number` 給了它滿分。

<strong>兩個教訓。</strong>第一，**一個指標會騙人，一組指標才看得出真相**——如果團隊只盯 `has_number`，這次修正會被判定為「退步」而回滾。第二，scorer 要把**合法的例外**寫進規則裡：像 `refuses_when_empty` 那樣先問「這一題本來就該有答案嗎」，而不是無條件套同一條規則。

最後一個實測到、會讓你找很久的坑：**scorer 的參數名只能從 `inputs` / `outputs` / `expectations` / `trace` 裡挑**。寫成 `def my_scorer(answer_text)` 不會報錯——`evaluate` 照跑完，`metrics` 回一個空字典 `{}`，你會以為是資料有問題而不是自己打錯字。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-tracing/mlflow-tracing_ext.py" target="_blank" rel="noopener">到 notebook 的 7️⃣ 節：三個 scorer 對 v1／v2 打分</a>

## 07 · prompt 也是資產，也要版本與 alias

```python
mlflow.genai.register_prompt(name="support-answer", template="…{{context}}…{{question}}…",
                             commit_message="v2 加上拒答規則與問候語")
mlflow.genai.set_prompt_alias("support-answer", alias="production", version=2)

p = mlflow.genai.load_prompt("prompts:/support-answer@production")   # 跟著 alias 走
p.variables                                   # → {'context', 'question'}
p.format(context="退貨期限為 7 天", question="可以退嗎？")
```

第 2 課你把**模型**放進 Registry：一個名字、很多版本、一個 `@champion` 指向線上那版。LLM 應用有一個東西跟模型一樣重要、卻更常被改動——**prompt**。

想想它的日常：產品經理說「語氣太硬」，有人在群組貼了一段新的 prompt，工程師複製貼上進程式碼，deploy。三天後客訴變多了。<strong>上週那版 prompt 長什麼樣？</strong>如果它寫在程式碼裡，也許翻得到 git log；如果它在資料庫、在設定檔、在某個人的筆記本裡，就沒救了。Prompt Registry 給它一套跟模型一樣的規矩：

<ac-legacy>
<table class="cmp">
  <tr><th>URI 寫法</th><th>意思</th><th>什麼時候用</th></tr>
  <tr><td class="b"><span class="kbd">prompts:/support-answer@production</span></td><td>跟著 alias 走，晉升之後下一次載入自動變新版</td><td>服務程式碼裡</td></tr>
  <tr><td class="o"><span class="kbd">prompts:/support-answer/1</span></td><td>釘死第 1 版，之後怎麼晉升都不變</td><td>重現舊結果、A／B 對照</td></tr>
</table>
</ac-legacy>

晉升就是一行 `set_prompt_alias(..., version=2)`，回滾就是把它指回去——跟第 2 課移 `champion` 是同一個動作、同一套心智模型。四個實測到的行為，寫程式前知道比較不會受傷：

<ac-legacy>
<table class="cmp">
  <tr><th>你做的事</th><th>實際發生什麼</th></tr>
  <tr><td>同名、<b>同內容</b>再註冊一次</td><td class="r">產生一個<b>新版本</b>（v1 的內容再註冊一次得到 v3）——不會偵測重複，別放在會重跑的迴圈裡</td></tr>
  <tr><td>載入不存在的 alias</td><td><span class="kbd">Prompt alias nope not found.</span></td></tr>
  <tr><td>載入不存在的版本</td><td><span class="kbd">Prompt (name=support-answer, version=99) not found</span></td></tr>
  <tr><td>URI 忘了 <span class="kbd">prompts:/</span> 前綴</td><td class="r"><span class="kbd">Prompt with name=support-answer@production not found</span>（它把整串當成名字了）</td></tr>
  <tr><td><span class="kbd">format()</span> 少給一個變數</td><td><span class="kbd">Missing variables: {'context'}. To partially format the prompt, set `allow_partial=True`.</span></td></tr>
</table>
</ac-legacy>

第二列與第三列的錯誤訊息長得不一樣，這其實很有用：看到前者是 **alias 沒建**（或打錯 alias 名），看到後者是**版本號打錯**——訊息本身就告訴你該去查哪裡。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-tracing/mlflow-tracing_ext.py" target="_blank" rel="noopener">到 notebook 的 8️⃣ 節：註冊、晉升、回滾、再晉升</a>

## 08 · 哪個回答是哪一版 prompt 生的？一查就知道

```python
@mlflow.trace(name="answer_v", span_type="CHAIN")
def answer_versioned(question, uri="prompts:/support-answer@production"):
    pr = mlflow.genai.load_prompt(uri)          # ← 在 trace 內載入
    ctx = retrieve(question)
    out = llm_v(pr.format(context=ctx[0]["text"] if ctx else "", question=question))
    mlflow.update_current_trace(tags={"prompt_ver": f"v{pr.version}"})
    return out["content"]
```

關鍵在那一行的位置：只要 `load_prompt()` 是在 `@mlflow.trace` 的函式**裡面**呼叫的，MLflow 會自動幫這條 trace 加一個標籤 `mlflow.linkedPrompts`，內容是 `[{"name": "support-answer", "version": "2"}]`。<strong>你不用自己記「這次用了哪版 prompt」——它自己就在 trace 上。</strong>

再加一個自訂 tag `prompt_ver`，兩版的請求就分得開了。同樣三題、同一個模型，只換 prompt 版本（實測原文）：

<ac-legacy>
<table class="cmp">
  <tr><th>問題</th><th>v1（沒有拒答規則）</th><th>v2（加了拒答規則與問候語）</th></tr>
  <tr><td>退貨要多久內？</td><td>退貨期限為 7 天，商品需保留原包裝與吊牌。</td><td>您好，退貨期限為 7 天，商品需保留原包裝與吊牌。</td></tr>
  <tr><td>運費怎麼算？</td><td>單筆滿 1000 元免運，未滿運費 80 元。</td><td>您好，單筆滿 1000 元免運，未滿運費 80 元。</td></tr>
  <tr><td>可以分期嗎？</td><td class="r">可以分期，通常提供 3 期與 6 期免利息。（<b>知識庫沒有這條</b>）</td><td class="g">您好，手冊裡沒有寫。</td></tr>
</table>
</ac-legacy>

這就是 LLMOps 的閉環，而且它跟第 5 課的訓練管線是**同一個形狀**——只是把「模型」換成「prompt」、把「AUC」換成「一組 scorer」：

```text
線上請求留下 trace
   → 有問題的 trace 被人標記（feedback / expectation）
   → 標記過的 trace 就是評估資料集
   → 改 prompt、register 新版本
   → 用同一批資料重跑 scorer，分數過了才 set_prompt_alias 晉升
   → 新的 trace 帶著新版本號回到第一步
```

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-tracing/mlflow-tracing_ext.py" target="_blank" rel="noopener">到 notebook 的 9️⃣ 節：v1／v2 各跑三題、比較表與 linkedPrompts</a>

## 09 · 換成 OpenAI 要改幾行？一行

```python
import mlflow, openai

mlflow.openai.autolog()                # ← 就這一行
client = openai.OpenAI()
resp = client.chat.completions.create(model="gpt-4o-mini", messages=[...])
```

這一課從頭到尾用的是一個**規則式的假 LLM**：prompt 裡有拒答規則它就拒答，沒有它就開始編。這樣設計不是為了省事，是為了讓你在**沒有金鑰、沒有帳單、每次結果都一樣**的條件下把機制學完。

加上 `autolog()` 之後，每一次 API 呼叫都會自動變成一個 `CHAT_MODEL` span，而且比手寫的還完整：**模型名、temperature、每則訊息、token 用量**都自動記進去（支援的供應商還會估算費用）。你自己寫的 `@mlflow.trace(span_type="CHAIN")` 照舊——兩者會自動接成同一棵樹，因為它們共用同一個「目前的 trace」。

LangChain、LlamaIndex、Anthropic、Gemini、DSPy 等等都有各自的 `autolog()`，用法一模一樣。**這一課學的 span 樹、tag、assessment、scorer、Prompt Registry，在真模型上一個字都不用改**——會變的只有兩件事：回答不再每次相同（所以嚴格的 scorer 分數會浮動，寫報告要寫範圍不寫點估計），以及 LLM span 的耗時會從 50 毫秒變成幾百毫秒到幾秒，延遲那張表的比例會整個變樣。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-tracing/mlflow-tracing_ext.py" target="_blank" rel="noopener">到 notebook 的 🔟 節：自己問一題，看它的 span 樹</a>

## 10 · 三個判斷：新加的一步記到了沒、新 scorer 能不能用、換了真模型算不算接上

把前面九節放在一起用一次。三個判斷其實是同一件事：**拿來驗的東西，要讓不合格的版本看起來跟合格的不一樣**，不然驗了也等於沒驗。下面每一件交件都有幾份可能交回來的版本（假設），合格的是甲；你來決定問哪一題、評哪幾題、看回答還是打開 span 樹，畫面會算出哪幾份不合格的看起來跟甲一模一樣、照這樣驗會被收下。可以先猜一次驗法，也可以直接動手。

<ac-widget src="./widgets/trace-bench.js" title="驗收台：怎麼驗，不合格的版本才會露出馬腳" height="900">

（互動載入不了時的文字版。互動裡可以切換三件交件，再用下拉選單和開關決定拿什麼驗，畫面會列出每一份版本照這樣驗看到什麼。這是簡化的示意，不是實測：交件版本、訂單編號和查到的狀態是假設的；回答照第 08 節的實測原文，其餘照第 01、03、06、09 節的說明。）

- **新加的一步記到了沒**：你請人加一個查訂單的步驟、標成 TOOL，交回來說問訂單的都答對了。四份可能的版本：甲有記錄標成 TOOL（合格）、乙沒加上記錄、丙把 TOOL 打成 TOOLL、丁標成 RETRIEVER。四份的回答都一樣，所以只看回答，乙、丙、丁全會被收下；問不會查訂單的題目（退貨、運費），打開樹也一模一樣。只有問有訂單編號的那題、又打開 span 樹，四份才各不相同：甲多一個 TOOL 節點，inputs 是編號、outputs 是查到的狀態；乙看不到這一步；丙程式照跑、不報錯，只是 UI 畫不出來、統計分不到它（第 03 節）；丁被畫成「找到哪幾份文件」的清單，查訂單是一次工具呼叫，不是檢索。
- **新 scorer 能不能用**：你請人寫一個「回答要根據檢索到的文件」的 scorer，交回來說拿 v2 三題評過、全部通過。三條可能的規則：甲「沒有文件時只有拒答算通過」（合格）、乙沒有例外、丙「沒有文件就一律放行」。只評 v2 的三題，丙跟甲一樣三題全過；只評 v1 的三題，乙跟甲一樣抓到分期那句編的答案。要 v1 和 v2 的「可以分期嗎？」都評：v1 那句編的答案，丙放行；v2 那句「手冊裡沒有寫。」，乙判不通過。退貨、運費兩題三條規則都判通過，多評也分不出差別。這是寫得出規則的事，不必改用另一個模型當評審（第 06 節）。
- **換了真模型算不算接上**：你請人把假的模型換成真模型、加上那一行 autolog，交回來說問了一題有回答。三份可能的版本：甲換了也加了那一行（合格）、乙換了沒加那一行、丙其實沒換。看回答只分得出丙（跟假模型一字不差），乙的回答也是真模型生的，跟甲分不出來；打開 span 樹，原本的那幾步都在，只有甲的樹裡多了一個沒標過的 CHAT_MODEL，記著模型名與 token 用量。scorer、tag、Prompt Registry 都不用跟著重寫（第 09 節）。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-tracing/mlflow-tracing_ext.py" target="_blank" rel="noopener">到 notebook 末節的三個挑戰（附折疊解答）</a>

## 11 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "客服機器人對「可以分期嗎？」回了一段講得很篤定的分期方案，但公司根本沒有分期。客訴進來了，你手上有這條請求的 trace。第一步該做什麼？",
   "options": [
    "把同一個問題再問十次，看它是不是偶發",
    "換一個更大的模型，小模型比較容易亂講",
    "打開那條 trace 的 span 樹，看 `RETRIEVER` span 的 outputs 是不是空的、`LLM` span 的 prompt 裡「資料：」後面有沒有東西",
    "在程式裡多加幾行 log，等下次再發生時就有線索了"
   ],
   "answer": 2,
   "explain": "trace 存在的意義就是「不用重現也能查」。span 樹會直接把三種可能分開：`RETRIEVER` 的 outputs 是 `[]` ＝ 知識庫裡根本沒這條（本課實測就是這個）；有文件但 `LLM` span 的 prompt 裡沒有它 ＝ 組 prompt 的程式錯了；兩者都對卻還亂答 ＝ 才輪到模型或 prompt 規則的問題。診斷完才知道要改哪裡——本課這個案例的解法是**在 prompt 加拒答規則**，換模型或加 log 都沒打到點。A 對非決定性系統有用，但這裡的資訊已經在手上，重現只是浪費時間；B 是最貴又最沒根據的一步，檢索沒撈到文件時再大的模型也變不出資料；D 說明你還沒發現 trace 已經記完了——而且它把診斷延後到「下次再發生」。"
  },
  {
   "type": "single",
   "q": "同事寫了一支回歸測試腳本：跑完幾個問題就把結果標記起來。它在 `log_feedback` 這行掛掉，但同一支程式在服務裡跑得好好的。最可能的原因是？",
   "options": [
    "`experiment_ids` 給錯了，應該用 `experiment_names=[\"客服機器人\"]`",
    "trace 是非同步寫入的，查詢與標記之前要先 `mlflow.flush_trace_async_logging()`",
    "有人把那條 trace 刪掉了，改用 `mlflow.get_trace()` 確認它還在不在",
    "`log_feedback` 必須包在 `with mlflow.start_run()` 裡才有作用"
   ],
   "answer": 1,
   "code": "for q in QUESTIONS:\n    answer(q)\ndf = mlflow.search_traces(experiment_ids=[EXP_ID])     # 明明跑了 3 題，這裡有時 0 筆有時 2 筆\nmlflow.log_feedback(trace_id=known_id, name=\"correct\", value=True, source=SRC)\n\nMlflowException: Trace with ID 'tr-51d4bd5e57a…' not found. It may have been deleted.",
   "explain": "兩個症狀合起來只指向一件事：`search_traces` 回的筆數**比實際少、而且每次不一樣**，接著 `log_feedback` 說「找不到」——資料還在記憶體的緩衝區裡，根本沒進資料庫。加一行 `mlflow.flush_trace_async_logging()` 就好（本課實測：不 flush 時 0 筆或 2 筆，flush 之後穩定 3 筆）。「有時會過、有時不會」正是非同步寫入的招牌症狀。服務裡不會出事，是因為背景執行緒早晚會寫完，而服務不會「跑完馬上查」。A 更慘：`experiment_names` 這個參數不存在，會直接 `TypeError: search_traces() got an unexpected keyword argument 'experiment_names'. Did you mean 'experiment_ids'?`；C 被錯誤訊息裡的 “It may have been deleted.” 帶著走了，那只是一句籠統的提示，而且 `get_trace()` 找不到時是**回 `None`**、不會拋錯，你會更困惑；D 把 trace 跟 run 搞混了，assessment 掛在 trace 上，跟 run 沒有關係。"
  },
  {
   "type": "single",
   "q": "你寫了一個 scorer 想檢查回答有沒有引用來源。`evaluate` 跑完沒有任何錯誤，但 `metrics` 是一個空字典。最直接的修法是？",
   "options": [
    "`data` 的每一列少了 `expectations` 欄，補上就會有分數",
    "scorer 不能回傳 `bool`，要回傳 0／1 的數字才算得出平均",
    "少了 LLM judge 的設定，`evaluate` 沒有評審模型就不會產生指標",
    "參數名不合法：scorer 的參數只能是 `inputs` / `outputs` / `expectations` / `trace`，把 `answer_text` 改成 `outputs`"
   ],
   "answer": 3,
   "code": "@scorer\ndef cites_source(answer_text) -> bool:\n    return \"依據\" in str(answer_text)\n\nres = mlflow.genai.evaluate(data=data, scorers=[cites_source])\nprint(res.metrics)      # → {}",
   "explain": "MLflow 是**照參數名**把資料餵給 scorer 的，名字不在那四個裡面就沒東西可餵，於是這個 scorer 整個被跳過——**而且不報錯**，`evaluate` 照樣印出「完成」，只是 `metrics` 空空如也（本課實測）。這種靜默失敗最花時間，所以看到空字典的第一個動作就是回頭看參數名。B 是誤解：`bool` 完全可以，本課三個 scorer 都回 `bool`，平均就是通過率；C 也是誤解，code-based scorer 不需要任何模型，這一課全程沒有金鑰也跑得出 `has_number/mean` 這些數字；A 只有在 scorer 真的宣告了 `expectations` 參數時才需要，這裡的問題出在更前面。"
  },
  {
   "type": "single",
   "q": "團隊只盯一個指標「回答要含數字」。你把 prompt 改成 v2 加上拒答規則，修掉了亂編分期方案的問題，但這個指標從 1.000 掉到 0.667。主管說「數字變差就回滾」。你該怎麼做？",
   "options": [
    "先看掉分的是哪一題：正確的拒答本來就沒有數字，是這個 scorer 誤殺了它——補上「拒答不扣分」的例外，並加一個直接量測拒答行為的 scorer，用一組指標再判斷",
    "照指標回滾到 v1，再想辦法讓 v2 的拒答句裡也帶一個數字",
    "把這個 scorer 拿掉，只留下不會掉分的指標",
    "引進 LLM judge 取代所有 code-based scorer，讓評審模型判斷答案好不好"
   ],
   "answer": 0,
   "explain": "指標掉了要先問「掉的是哪一筆、為什麼」，而不是直接相信數字。本課實測就是這個情形：v2 唯一掉分的那題答的是「手冊裡沒有寫。」——那是**正確行為**，只是不含數字；更諷刺的是 v1 那句幻覺「3 期與 6 期免利息」有數字，反而拿滿分。修法有兩層：把合法例外寫進規則（先判斷「這題本來就該有答案嗎」），以及**不要只有一個指標**——`refuses_when_empty` 從 0.667 升到 1.000 才是這次改動真正的成果。B 為了配合壞掉的量尺去扭曲產品行為，本末倒置；C 讓指標永遠好看，等於放棄評估；D 太貴也太快：judge 要錢、要金鑰，而且評審自己也會出錯——判斷得出規則的事就該用規則，judge 留給規則寫不出來的（語氣、切題）。"
  },
  {
   "type": "single",
   "q": "你們的 prompt 直接寫在服務程式碼裡，每次調整就 deploy 一次。上週改過語氣之後客訴變多，但沒人說得出「上週那版長什麼樣」。要讓這件事下次不再發生，最有效的一組做法是？",
   "options": [
    "把 prompt 搬到設定檔，每次修改在群組公告一次並附上截圖",
    "每次改 prompt 就在程式碼裡把舊版註解掉留著，並在註解寫上日期",
    "`register_prompt` 成版本、`@production` alias 指向線上那版；服務用 `load_prompt(\"prompts:/…@production\")` 且在 trace 內載入，出事時用 `mlflow.linkedPrompts` 查是哪一版",
    "在每則回應的結尾附上 prompt 的 MD5，出事時比對雜湊值"
   ],
   "answer": 2,
   "explain": "問題有兩半：**找得回舊版**，以及**知道當時線上是哪一版**。Registry 解前半（版本＋`commit_message`＋alias，晉升與回滾都是一行 `set_prompt_alias`）；在 `@mlflow.trace` 的函式內 `load_prompt` 解後半——MLflow 會自動幫每條 trace 掛上 `mlflow.linkedPrompts`（實測內容是 `[{\"name\": \"support-answer\", \"version\": \"2\"}]`），哪個回答由哪一版生成不用另外記。這跟第 2 課用 `@champion` 管模型是同一套心智模型。A 靠人的紀律，而且截圖無法程式化比對、也無法回滾；B 讓程式碼越長越髒，還是回答不了「線上跑的是哪一版」；D 事後比得出雜湊，卻換不回 prompt 原文，也不能一行回滾。"
  }
 ]
}
</script>
</ac-quiz>
