---
title: "模型上線：從 pyfunc 到 REST API"
summary: "批次評分 500 列 10 毫秒、線上 API 一筆 15 毫秒——差 300 倍的成本怎麼選；自己包 FastAPI vs 一行 mlflow models serve，載一次與每次載差 8–10 倍；少一欄回 400 的原文；alias 換版之後 API 什麼時候才拿到新模型。"
legacy_lab:
  path: content/mlops/model-serving/model-serving_ext.py
  kind: external
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 mlops/model-serving（tag legacy-2026-12-10）轉換而來。 -->

Registry 裡有一個 `models:/churn-clf@champion` 了，然後呢？模型待在 Registry 裡不會替公司賺到一塊錢——它要被「用」，才叫上線。而「上線」有三種形態，成本差好幾個數量級。先玩最貴的那一種：一台 `mlflow models serve` 起來的伺服器，你送什麼、它回什麼——

<ac-legacy>
<div class="hero-demo" id="sv-demo">
  <div class="ctl">
    <span class="lbl">端點</span>
    <button type="button" data-ep="ping">GET /ping</button>
    <button type="button" data-ep="version">GET /version</button>
    <button type="button" data-ep="inv" class="on">POST /invocations</button>
  </div>
  <div class="ctl" id="sv-fmts">
    <span class="lbl">payload</span>
    <button type="button" data-fmt="split" class="on">dataframe_split</button>
    <button type="button" data-fmt="records">dataframe_records</button>
    <button type="button" data-fmt="instances">instances</button>
    <button type="button" data-fmt="missing">少一欄 f11</button>
    <button type="button" data-fmt="raw">沒有信封</button>
  </div>
  <div class="io">
    <div class="pane"><span class="ptag">送出的 REQUEST</span><pre id="sv-req"></pre></div>
    <div class="pane"><span class="ptag">收到的 RESPONSE</span><div class="stat" id="sv-stat"></div><pre id="sv-res"></pre></div>
  </div>
  <div class="lat">
    <label><input type="checkbox" id="sv-slow"> 把 <span class="kbd">load_model</span> 寫進每一個請求裡（很多人第一版都這樣寫）</label>
    <div class="bars">
      <div class="bar fast now"><span>模型載一次</span><div class="track"><i style="width:7%"></i><em>14–36 ms</em></div></div>
      <div class="bar slow"><span>每次請求都載</span><div class="track"><i style="width:58%"></i><em>120–310 ms</em></div></div>
    </div>
  </div>
</div>
</ac-legacy>

<ac-callout type="note">

狀態碼、JSON 與錯誤訊息都是 notebook 的實測輸出（MLflow 3.15.2）；毫秒是同一台機器上多次量測的範圍，你自己跑會不一樣——看倍數，不要看絕對值。

</ac-callout>

## 01 · 上線不是一件事，是三個選擇

很多人一聽到「模型上線」就開始寫 REST API——那是最貴的一種，而且常常沒必要。先問一個問題：<strong>答案什麼時候需要？</strong>

<ac-legacy>
<table class="cmp">
  <tr><th></th><th>批次評分</th><th>線上 API</th><th>嵌入式</th></tr>
  <tr><td>答案什麼時候要</td><td>明天早上就好</td><td>這一秒</td><td>這一秒，而且不能連網</td></tr>
  <tr><td>怎麼跑</td><td>排程跑一支腳本，結果寫回資料庫</td><td>一台一直開著的伺服器收 HTTP 請求</td><td>模型跟著 App 發佈，同一個行程裡呼叫</td></tr>
  <tr><td>一列的成本</td><td class="b">最低（實測每列約 0.02 ms）</td><td class="o">高（實測每筆 14–36 ms）</td><td>最低（沒有網路）</td></tr>
  <tr><td>要維運什麼</td><td>一個排程</td><td>伺服器、擴縮、健康檢查、監控、版本切換</td><td>App 的發版流程</td></tr>
  <tr><td>換模型多快</td><td>下一次排程就生效</td><td>一行 alias ＋ 重載</td><td>要等使用者更新 App</td></tr>
  <tr><td>典型場景</td><td>每日流失名單、隔夜信用評分</td><td>交易反詐、即時定價、對話系統</td><td>手機相機特效、離線裝置、資料庫 UDF</td></tr>
</table>
</ac-legacy>

三種不互斥——真實系統常常是「批次算好大部分，線上 API 只補算新客戶」。**判準只有一條**：如果「昨天算好的答案」就夠用，就別為了即時性去付一台伺服器 24 小時的錢；那台伺服器要監控、要擴縮、要值班，而排程壞掉只是明天的報表晚一點。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/model-serving/model-serving_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣ 節：三種形態的完整對照</a>

## 02 · signature、input\_example、pyfunc\_predict\_fn：為了上線而存在的三樣東西

```python
sig = infer_signature(X_train, rf.predict_proba(X_train))   # 輸出 Tensor('float64', (-1, 2))

with mlflow.start_run(run_name="v2-rf-depth8"):
    info = mlflow.sklearn.log_model(
        rf, name="churn_model",
        signature=sig,                        # → 之後變成 REST API 的輸入驗證
        input_example=X_train.head(2),        # → 資料夾裡多一個 serving_input_example.json
        pyfunc_predict_fn="predict_proba",    # → pyfunc 的 predict 改叫 predict_proba
    )
mlflow.register_model(info.model_uri, "churn-clf")
```

**signature** 上一課擋掉了「少一欄」的輸入；這一課它更狠——`mlflow models serve` 會把它**直接變成 REST API 的輸入驗證**：少一欄、型別錯的請求根本進不到模型，伺服器回 400 並指名哪裡錯。你一行驗證程式都不用寫。

**input\_example** 會讓模型資料夾多一個 `serving_input_example.json`——那是一份**可以直接 POST 的 payload**（信封就是 `dataframe_split`）。實測 champion 那一版的資料夾共 8 個檔案：`MLmodel`、`model.skops`、`conda.yaml`、`python_env.yaml`、`requirements.txt`、`input_example.json`、`serving_input_example.json`、`registered_model_meta`。

**pyfunc\_predict\_fn**：pyfunc 是部署工具唯一認得的介面，但它只有一個 `predict`，而 sklearn 分類器的 `predict` 回類別（0/1）。流失預測要的是機率——這個參數就是在說「被當成 pyfunc 呼叫時，請去叫 predict\_proba」。之後不管是 `pyfunc.predict()` 還是 `/invocations`，每列都回兩個數字 `[P(不流失), P(流失)]`。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/model-serving/model-serving_ext.py" target="_blank" rel="noopener">到 notebook 的 2️⃣ 節：三個參數與模型資料夾</a>

## 03 · 最便宜的上線方式，只有三行

```python
model = mlflow.pyfunc.load_model("models:/churn-clf@champion")
scores = model.predict(all_customers)                      # 一次算完整張表
all_customers.assign(prob=scores[:, 1]).to_csv("today.csv")
```

沒有伺服器、沒有 API、沒有健康檢查——一支腳本掛到排程上就上線了；模型換版？下一次排程自動載到新的 `@champion`。這是維運成本最低的一種上線。

<ac-legacy>
<table class="cmp">
  <tr><th>怎麼餵</th><th>總耗時</th><th>每列成本</th></tr>
  <tr><td class="b">一次 500 列</td><td>約 9–12 ms</td><td class="b">約 0.02 ms</td></tr>
  <tr><td>一次 1 列（跑 50 次取平均）</td><td>—</td><td>約 7–11 ms</td></tr>
  <tr><td colspan="3" style="color:var(--ink-soft)">同一個模型、同一台機器，每列成本差 <b>300–500 倍</b>（多次量測）；<span class="kbd">load_model</span> 本身約 100–200 ms。</td></tr>
</table>
</ac-legacy>

為什麼？推論的固定開銷（建 DataFrame、schema 檢查、走訪 100 棵樹的 Python 呼叫）幾乎跟列數無關，一次算越多列就攤得越薄。**這就是批次便宜的全部原因**——反過來說，一次只算十列的「批次」，跟線上 API 差不了多少。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/model-serving/model-serving_ext.py" target="_blank" rel="noopener">到 notebook 的 3️⃣ 節：批次計時、寫回 CSV</a>

## 04 · 模型載一次，請求只做推論

```python
model = mlflow.pyfunc.load_model("models:/churn-clf@champion")   # ← 啟動時載入，一次

@api.post("/predict")
def api_predict(rows: list[dict]):
    proba = model.predict(pd.DataFrame(rows))
    return {"prob": [round(float(p[1]), 4) for p in proba], "model_version": SERVED["version"]}

@api.get("/health")
def api_health():
    return {"status": "ok", "model_uri": MODEL_URI, "model_version": SERVED["version"]}
```

自己包的好處是**介面完全照你的規矩**：欄位名稱、回傳格式、認證、記錄都自己決定。伺服器用 uvicorn 跑在背景執行緒，port 現跟作業系統要一個（寫死 port 的下場是 `OSError(98, 'Address already in use')`）。

這裡有一個新手最常犯、而且上線之後才會痛的錯：**把 `load_model` 寫進 handler 裡面**。看起來很合理（「這樣就永遠是最新的模型」），但每一筆請求都要重新讀檔、反序列化、重建模型物件。實測同一台機器、同一個模型：

<ac-legacy>
<table class="cmp">
  <tr><th>端點</th><th>差別</th><th>單筆延遲（多次量測的範圍）</th></tr>
  <tr><td class="o">/predict</td><td>模型載一次</td><td>約 14–36 ms（中位 14–33 ms）</td></tr>
  <tr><td style="color:var(--cut);font-weight:700">/predict_slow</td><td>每次請求都 <span class="kbd">load_model</span></td><td>約 120–310 ms（中位 122–297 ms）</td></tr>
</table>
</ac-legacy>

同樣的答案，延遲差 **8–10 倍**——而且這台機器沒有別的負載；正式環境同時有幾十個請求進來時差距只會更大，因為每個請求都在重複做同一件昂貴的事，還互相搶 CPU 與磁碟。「換版怎麼辦」是第 6 節的題目，不是把 `load_model` 搬進 handler 的理由。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/model-serving/model-serving_ext.py" target="_blank" rel="noopener">到 notebook 的 4️⃣ 節：兩個端點並排實測＋對數刻度成本圖</a>

## 05 · 不寫服務程式的另一條路

```bash
mlflow models serve -m models:/churn-clf@champion -p 5001 --env-manager local

GET  /ping          → 200，body 是空的（健康檢查只看狀態碼，別去解析它）
GET  /version       → 3.15.2（MLflow 的版本，不是模型版本）
POST /invocations   → {"predictions": [[0.2540, 0.7460], [0.9286, 0.0714]]}
```

自己包很自由，但也代表**每一個模型都要有人寫一支服務程式**。MLflow 內建的伺服器一行指令就把 Registry 裡的模型變成 REST API，實測從下指令到 `/ping` 回 200 約 **7–15 秒**（載模型、建 app、起 WSGI 伺服器）——所以**正式環境不要靠重啟來換模型**。

`--env-manager local` 是「直接用目前這個 Python 環境」。不加的話 MLflow 會照模型資料夾裡的 `requirements.txt` 建一個乾淨的虛擬環境再跑——那才是正式部署該做的（環境跟著模型走，不會因為這台機器裝了別的版本而算錯），代價是啟動要多花好幾分鐘。

`/invocations` **不吃裸的 JSON 陣列**，一定要有信封告訴它形狀。四個名字擇一：`dataframe_split`（欄名與資料分開，最省頻寬）、`dataframe_records`（每列一個物件，最好讀）、`inputs`（欄名對值清單）、`instances`（純 2D 陣列——**這個模型不吃**，因為 signature 要欄名）。實測 `dataframe_split` 帶不帶 `index` 都回 200，慣例是拿掉。

```text
// 少一欄 f11 → HTTP 400
{"error_code": "INVALID_PARAMETER_VALUE", "message": "Failed to predict data ... Error: Failed to enforce
 schema of data ... Error: Model is missing inputs ['f11'].", "sqlstate": "KAM01",
 "error_class": "SCHEMA_ENFORCEMENT_FAILED"}

// 沒有信封（直接送 list）→ HTTP 400
{"error_code": "BAD_REQUEST", "message": "Invalid input. The input must be a JSON dictionary with exactly
 one of the input fields {'dataframe_split', 'inputs', 'dataframe_records', 'instances'}. Received a list.",
 "sqlstate": "KAM00", "error_class": "INVALID_PARAMETER_VALUE"}
```

看懂這兩段，就懂了這條路的價值：**signature 變成了 API 的輸入驗證**，呼叫端少送一欄在進到模型之前就被擋下，訊息還直接指名缺哪一欄；連信封放錯都講得清清楚楚（那四個名字的順序每次不同，因為它是 Python 的 set）。自己包的 FastAPI 要達到同樣品質，schema、400、錯誤訊息都得自己寫。**這就是取捨**：內建伺服器給你標準與嚴謹，自包給你自由。

最後別忘了收：子行程不會跟著 notebook 結束，`terminate()` ＋ `communicate(timeout=15)` 送出結束訊號並等它真的走掉，不然它會一直占著那個 port 跑下去。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/model-serving/model-serving_ext.py" target="_blank" rel="noopener">到 notebook 的 5️⃣ 節：六種請求一次打完、看伺服器怎麼回</a>

## 06 · alias 移了，跑著的 API 什麼時候才知道？

上一課說「晉升＝把 champion 移到新版本，服務程式一行不用改」。這句話有一個沒說出口的前提：<strong>服務程式要重新載入模型，才會看到新的 alias。</strong>因為第 4 節那條規則——模型在啟動時載入一次——跑著的行程裡是一個**已經載好的物件**，它不會因為資料庫裡一列 alias 改了就自己變身。實測：v3 註冊、alias 移過去之後，`/health` 照樣回舊版本、`/predict` 照樣回舊機率。

```python
@api.post("/reload")
def api_reload():
    now = int(client.get_model_version_by_alias("churn-clf", "champion").version)
    if now == SERVED["version"]:
        return {"reloaded": False, "model_version": now}      # ← 版本沒變就別動
    SERVED["model"] = mlflow.pyfunc.load_model(MODEL_URI)     # 換上新的
    SERVED["version"] = now
    return {"reloaded": True, "model_version": now}
```

<ac-legacy>
<table class="cmp">
  <tr><th>做法</th><th>怎麼觸發</th><th>停機</th><th>適合</th></tr>
  <tr><td>重啟服務</td><td>部署流程重跑（<span class="kbd">mlflow models serve</span> 只能這樣）</td><td>有（起一次 7–15 秒）</td><td>多台輪流更新時可接受</td></tr>
  <tr><td>主動觸發 <span class="kbd">POST /reload</span></td><td>晉升流程的最後一步去打它</td><td>無</td><td>自己包的 API、換版時機明確</td></tr>
  <tr><td>定時輪詢</td><td>背景每 N 秒問 Registry，版本變了才重載</td><td>無</td><td>多台機器、不想讓晉升流程知道有誰在跑</td></tr>
</table>
</ac-legacy>

那個 `if` 很重要：重載期間行程會多吃一份記憶體、還有幾百毫秒的延遲尖峰，版本沒變就不該白做。另外兩個實務細節：**換版要留紀錄**（哪一秒從 v2 換到 v3，之後查指標異常時第一個要對的就是它）；**回滾走同一條路**（alias 指回去、再打一次 `/reload`），所以這條路平常就要是通的。順帶一提，`get_model_version_by_alias(...).version` 回的是 **int** 不是字串——拿去跟 `"3"` 比對會永遠不相等，這種靜默的比較失敗最難查。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/model-serving/model-serving_ext.py" target="_blank" rel="noopener">到 notebook 的 6️⃣ 節：晉升 → 不重載 → /reload 的完整過程</a>

## 07 · 檢查清單，與上線之後該記什麼

```python
payload = json.loads((model_dir / "serving_input_example.json").read_text())
mlflow.models.validate_serving_input(model_uri, payload)   # 不用起伺服器，完整走一次反序列化＋schema＋推論
```

模型能載入 ≠ 模型能上線。四件事，每一件都是有人半夜被叫起來換來的：**①** 用模型自己帶的 `serving_input_example.json` 跑 `validate_serving_input`——別讓 400 在正式環境才出現；**②** 用同一份 payload 打一次真的服務（「模型能載入」跟「服務能回應」中間還隔著 HTTP 與 JSON 序列化）；**③** 對答案：同一批輸入，批次算的機率要跟 API 回的一樣，不一樣就是線上／離線前處理不同步（陷阱：對答案前要**重新載入** champion，拿換版前那份舊模型去比，只會得到一個假的「不一致」警報）；**④** 版本要看得見：`/health` 回目前模型版本，不然出事時你連「當時線上是哪一版」都答不出來。

<ac-legacy>
<table class="cmp">
  <tr><th>上線後記什麼</th><th>為什麼</th><th>出事時的樣子</th></tr>
  <tr><td>延遲 p50 / p95 / p99</td><td>平均值會騙人</td><td>平均 20 ms 很漂亮，p99 是 3 秒</td></tr>
  <tr><td>錯誤率（依狀態碼分）</td><td>400 跟 500 是完全不同的故障</td><td>400 暴增＝上游資料格式變了；500 暴增＝服務壞了</td></tr>
  <tr><td>輸入分佈</td><td>資料會漂移，沒人會通知你</td><td>模型還在回答，只是越答越不準</td></tr>
  <tr><td>預測分佈</td><td>最省事的早期警報</td><td>判為流失的比例從 5% 跳到 30%</td></tr>
</table>
</ac-legacy>

前兩類是**軟體維運**，任何 API 都要有；後兩類是**機器學習特有**的——模型不會拋例外，它只會安靜地越答越爛。這正是下一課「模型監控」要處理的事。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/model-serving/model-serving_ext.py" target="_blank" rel="noopener">到 notebook 的 7️⃣–8️⃣ 節：三項冒煙檢查＋自己拉桿量成本</a>

## 08 · 三個判斷：健康檢查該回什麼、400 算不算擋對了、正式上線用哪個環境

把前面七節放在一起用一次。三題各是一個你會碰到的選擇：

1. 請人擴充服務的健康檢查，讓值班的人排查時用得上，交回來三種設計，你接受哪一種。
2. 請人故意少送一欄、確認服務會在入口擋下，對方回報「回了 400，擋下來了」，你要看到什麼才接受。
3. 模型要正式上線，直接用這台機器目前的 Python 環境，還是照模型資料夾裡的 requirements.txt 建一個乾淨的環境。

<ac-widget src="./widgets/serving-judge.js" title="三個判斷：健康檢查該回什麼、400 算不算擋對了、正式上線用哪個環境" height="640">

（互動載入不了時的文字版。狀態碼、錯誤訊息與 /version 的回應照第 05 節；健康檢查的三種設計、載入時刻、「這台機器裝了別的版本」都是假設的情況。）

- **健康檢查該回什麼**：接受「回目前在服務的模型版本，以及它是什麼時候載進來的」。alias 移到 v3 之後，服務重載前它回 v2、載入時刻還是早上，重載後變成 v3、載入時刻變成剛才，一眼分得出換版生效了沒，出事時也答得出「當時線上是哪一版、什麼時候換的」。只回「服務活著」的，重載前後看起來一模一樣；改看 /version 的也一樣，它回的 3.15.2 是 MLflow 的版本，不是模型版本。
- **400 算不算擋對了**：要看到錯誤訊息指名缺了哪一欄（「Model is missing inputs ['f11']」）。沒有信封的請求也回 400（「Received a list」），所以只看狀態碼，分不出是少一欄被擋下，還是請求根本沒包對；欄位齊全的那份回 200，也只證明請求包對了。訊息指名缺的那一欄，才證明是 signature 在入口擋下、模型根本沒被呼叫。
- **正式上線用哪個環境**：照模型資料夾裡的 requirements.txt 建乾淨的環境。啟動多花好幾分鐘，但環境跟著模型走，這台機器裝了什麼都不影響算出來的機率；啟動慢的代價，靠「不要靠重啟換模型」避開。直接用目前環境起得快（實測 7–15 秒），適合在 notebook 裡試；這台機器剛好跟訓練時一樣只是碰巧，裝了別的版本時算出來的不保證一樣，而且模型不會因此拋例外，「哪天發現算錯了再換」往往已經錯了很久。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/model-serving/model-serving_ext.py" target="_blank" rel="noopener">到 notebook 末節的三個挑戰（附折疊解答）</a>

## 09 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "客服部門要一份「今天最該打電話的 200 位流失高風險客戶」名單，每天早上九點看；資料半夜三點就備妥。團隊提議先寫一個 REST API 給客服系統即時查。最佳做法是？",
   "options": [
    "照提議寫 FastAPI 服務常駐，客服系統每開一位客戶就打一次",
    "寫一支批次評分腳本掛排程：三點半 `load_model` 一次、把整張客戶表算完寫回資料庫，九點客服直接查表",
    "起一台 `mlflow models serve`，早上用迴圈一列一列打 `/invocations` 產出名單",
    "把模型嵌進客服系統，每台客服電腦各自載一份模型算"
   ],
   "answer": 1,
   "explain": "需求裡的關鍵字是「每天早上九點看」——答案**不需要即時**，那就別去付一台伺服器 24 小時的錢。批次評分只是一支腳本加一個排程：沒有擴縮、沒有健康檢查、沒有值班，換模型下一次排程自動生效；而且每列成本實測差約 300 倍（一次 500 列每列約 0.02 ms，一次一列每列約 7 ms）。A 能動，但為了一個不需要即時的需求引進了伺服器、監控、版本切換一整套維運。C 最糟：既付了伺服器的代價，又用一列一筆的方式打，把批次的成本優勢全丟掉。D 讓每台電腦各自載模型，換版時要等所有客戶端更新，而且模型檔散在各處。"
  },
  {
   "type": "single",
   "q": "同事把原本打自家 FastAPI 的程式（`requests.post(url, json=rows)`，`rows` 是一串 dict）直接指向新起的 `mlflow models serve`，每次都回 400。最直接的修法是？",
   "options": [
    "模型的 signature 壞了，重新 `log_model` 一次再註冊",
    "少了信封：把整串包成 `{\"dataframe_records\": rows}` 再送",
    "請求沒帶 `Content-Type: application/json`，伺服器把 body 當成純文字",
    "端點打錯了，`mlflow models serve` 的推論端點是 `/predict` 不是 `/invocations`"
   ],
   "answer": 1,
   "code": "{\"error_code\": \"BAD_REQUEST\", \"message\": \"Invalid input. The input must be a JSON dictionary with exactly\n one of the input fields {'dataframe_split', 'inputs', 'dataframe_records', 'instances'}. Received a list.\",\n \"sqlstate\": \"KAM00\", \"error_class\": \"INVALID_PARAMETER_VALUE\"}",
   "explain": "訊息把答案寫在臉上：「必須是一個 JSON 物件，而且剛好含有這四個欄位之一」，「收到的是一個 list」。`/invocations` 不吃裸陣列，一定要有信封說明形狀——這串 dict 的形狀正好對應 `dataframe_records`（`dataframe_split`／`inputs` 是另外兩種寫法，`instances` 沒有欄名，這個模型的 signature 不吃）。順帶一提，那四個名字的順序每次執行都不同，因為它是 Python 的 set，別把順序當成規格。A 完全沒有根據，訊息連 schema 都還沒檢查到；C 若真的沒帶 Content-Type，錯誤會長得完全不一樣，而且 `requests` 的 `json=` 會自動帶；D 是把自家 API 的習慣套上來，`/predict` 是第 4 節自己包的那台才有的端點。"
  },
  {
   "type": "single",
   "q": "推論服務上線後延遲從 15 ms 掉到 300 ms 上下，錯誤率是 0、機器負載也不高。這次改動只動了這一段。最可能的原因與修法？",
   "options": [
    "RandomForest 有 100 棵樹太重，換成 LogisticRegression 就會快回來",
    "單一 worker 塞住了，把 uvicorn 的 `--workers` 開到 8",
    "每個請求都重新 `load_model`（實測慢 8–10 倍）——改回啟動時載一次，換版改走 `/reload` 或重啟",
    "payload 改用 `dataframe_split` 省頻寬，序列化成本就會降下來"
   ],
   "answer": 2,
   "code": "@api.post(\"/predict\")\ndef api_predict(rows: list[dict]):\n    model = mlflow.pyfunc.load_model(\"models:/churn-clf@champion\")   # 「這樣才會永遠載到最新版」\n    return {\"prob\": [float(p[1]) for p in model.predict(pd.DataFrame(rows))]}",
   "explain": "把 `load_model` 搬進 handler，等於每一筆請求都要重新讀檔、反序列化、重建模型物件；實測同一台機器、同一個模型，載一次是 15–35 ms，每次都載是 120–310 ms，差 8–10 倍——正好對得上症狀（延遲整體上移、錯誤率 0、負載不高，因為瓶頸是每次請求的固定成本而不是流量）。註解裡那個動機是真的需求，但解法不是這個：模型啟動時載一次，換版由 `/reload`（或定時輪詢版本）處理。A 換模型只會讓推論那幾毫秒變快，占大頭的載入成本一點都沒少；B 多開 worker 只是讓更多份重複的昂貴工作平行做，每台還各自吃一份記憶體；D 序列化在這裡是幾百微秒等級的事，不可能造成 300 ms。"
  },
  {
   "type": "single",
   "q": "晉升流程剛把 `champion` 從 v2 移到 v3，Registry 查起來確實是 v3。但線上服務的 `/health` 還是回 `\"model_version\": 2`，預測值也沒變。你該怎麼處理？",
   "options": [
    "這是預期行為：已載入的模型物件不會自己更新——打 `POST /reload`（或重啟服務），再確認 `/health` 變成 v3",
    "alias 沒寫進去，重跑一次 `set_registered_model_alias` 並清掉 MLflow 的快取",
    "把 `load_model` 移進 `/predict`，這樣每次請求都保證是最新版",
    "刪掉 v2 這個版本，服務找不到舊模型就會自動改載 v3"
   ],
   "answer": 0,
   "explain": "「alias 一行切換」講的是**下一次載入**會拿到誰；跑著的行程裡是一個早就載好的物件，資料庫改一列不會讓它變身。所以換版流程是兩步：移 alias、再讓服務重載（主動打 `/reload`、背景輪詢版本、或重啟）——而 `/health` 回版本號正是為了讓你能確認第二步做完了。B 症狀不符，Registry 已經查到是 v3；C 是把換版問題丟給每一筆請求付錢，延遲會變 8–10 倍；D 很危險：刪版本破壞了可回滾性，而且服務手上那個物件不會因此改變，只會讓你連回滾的路都沒了。"
  },
  {
   "type": "single",
   "q": "模型明天要上線。你只有半小時做部署前檢查，想用最少的步驟涵蓋最多的失敗模式。最有效的一組是？",
   "options": [
    "打開 `MLmodel` 檔確認 flavor 與套件版本，再看一次 `requirements.txt`",
    "直接小流量上線觀察半小時，有問題再回滾",
    "把整份 test set 重跑一次確認 AUC 跟訓練時記錄的一致",
    "用模型自帶的 `serving_input_example.json` 跑 `validate_serving_input`，再拿同一份 payload 打一次真的起來的服務，最後跟批次算的機率對答案"
   ],
   "answer": 3,
   "explain": "這三步剛好覆蓋三層不同的失敗：`validate_serving_input` 驗「反序列化＋schema＋模型」這條路（不用起伺服器，最快）；打真的服務多驗了 HTTP 與 JSON 序列化那一層；跟批次結果對答案則抓「線上／離線前處理不同步」——那是機率靜靜算錯、卻沒有任何錯誤訊息的一種故障。而且測資不用自己編，`input_example` 已經幫你生成現成的 payload。A 是讀檔案，讀對了也不代表跑得起來；B 把驗證成本轉嫁給真實客戶，而且流失機率算錯不會噴錯，小流量觀察半小時多半看不出來；C 驗的是模型品質（訓練時就驗過了），跟「能不能被服務起來」是兩件事。"
  }
 ]
}
</script>
</ac-quiz>
