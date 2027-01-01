---
title: "MLflow 實驗追蹤：每一次訓練都留下證據"
summary: "上週 AUC 0.95、今天 0.92，當時參數是什麼沒人記得。把每次訓練記成 run：params／metrics／tags／artifacts、有 step 的曲線、一行 autolog、nested runs 掃參數，再用 search_runs 像查資料庫一樣查實驗。"
video: https://youtu.be/FfGdOXCP0vY
legacy_lab:
  path: content/mlops/mlflow-tracking/mlflow-tracking_ext.py
  kind: external
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 mlops/mlflow-tracking（tag legacy-2026-12-10）轉換而來。 -->

上週訓的模型 AUC 0.95，今天重跑變 0.92——當時 `max_depth` 是多少？哪一版資料？哪個 commit？沒人記得。MLflow Tracking 把每一次訓練記成一個 **run**，幾週後一句查詢就能把當時的設定、指標、圖和模型全部翻出來。先體驗「像查資料庫一樣查實驗」：下面是 notebook 實際跑出來的 9 個 run，改條件看它篩：

<ac-legacy>
<div class="hero-demo" id="sr-demo">
  <div class="q">
    <label>filter_string <input type="text" id="sr-q" value="metrics.auc > 0.95" spellcheck="false"></label>
    <label>order_by
      <select id="sr-o">
        <option value="metrics.auc DESC">metrics.auc DESC</option>
        <option value="metrics.auc ASC">metrics.auc ASC</option>
        <option value="metrics.accuracy DESC">metrics.accuracy DESC</option>
        <option value="params.max_depth ASC">params.max_depth ASC</option>
      </select>
    </label>
  </div>
  <div class="chips" id="sr-chips">
    <button type="button" data-q="metrics.auc > 0.95">metrics.auc &gt; 0.95</button>
    <button type="button" data-q="params.model = 'rf' and metrics.auc > 0.96">params.model = 'rf' and metrics.auc &gt; 0.96</button>
    <button type="button" data-q="tags.stage = 'sweep'">tags.stage = 'sweep'</button>
    <button type="button" data-q="params.model = rf">params.model = rf（少引號）</button>
  </div>
  <div class="tbl"><table id="sr-tbl"></table></div>
  <p class="msg" id="sr-msg"></p>
</div>
</ac-legacy>

<ac-callout type="note">

表格內容是 notebook 的實測紀錄（同一份程式、同一組亂數種子，你在 molab 跑出來會一樣）。notebook 裡的查詢框接的是真的 `mlflow.search_runs`，錯誤訊息也是 MLflow 回的。

</ac-callout>

## 01 · 一個 run 裡有什麼

```python
import mlflow
mlflow.set_tracking_uri("sqlite:///mlflow.db")      # 紀錄簿放哪（正式環境換成 http://tracking-server）
mlflow.set_experiment("churn-demo")                  # 之後的 run 都歸這個實驗

with mlflow.start_run(run_name="logreg-baseline"):   # 一次訓練 = 一個 run
    mlflow.log_param("C", 1.0)                       # 設定值
    clf = LogisticRegression(C=1.0).fit(X_train, y_train)
    mlflow.log_metric("auc", roc_auc_score(y_test, clf.predict_proba(X_test)[:, 1]))   # 量測值
    mlflow.set_tag("stage", "baseline")              # 標籤
    mlflow.log_figure(fig, "plots/roc.png")          # 任何檔案
```

<ac-legacy>
<div class="four">
  <div class="p"><b>params</b>你設定的：<span class="kbd">C=1.0</span>、<span class="kbd">max_depth=8</span>。同一個 run 內同名<b>只能記一次</b>，改了會報錯——設定就不該中途變。</div>
  <div class="m"><b>metrics</b>你量出來的：<span class="kbd">auc=0.9508</span>。同名可以記很多次，配 <span class="kbd">step</span> 就是曲線。</div>
  <div class="t"><b>tags</b>你貼的標籤，之後拿來篩選；run 結束後還能改。MLflow 也自動貼：誰跑的、哪個檔案、git commit。</div>
  <div class="a"><b>artifacts</b>任何檔案：圖、JSON、混淆矩陣、資料快照、<b>模型本身</b>。中繼資料進 SQLite，檔案落在 artifacts 資料夾（正式環境通常是 S3）。</div>
</div>
</ac-legacy>

實測 baseline 的 LogisticRegression：AUC 0.9508、accuracy 0.882——這兩個數字之後都會在查詢結果裡再出現。notebook 還會把整個目錄樹印出來給你看：MLflow 不神秘，就是**一個資料庫檔＋一個檔案夾**。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-tracking/mlflow-tracking_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣–2️⃣ 節：第一個 run、artifacts、磁碟目錄樹</a>

## 02 · 有 step 的指標，以及一行 autolog

`log_metric("test_logloss", v, step=n)` 同一個 key 記很多次就是一條曲線，事後用 `get_metric_history` 取回來畫。notebook 用 Gradient Boosting 記了 150 輪的 train／test log-loss：實測 test loss 在第 **116** 輪最低（0.239），之後 train 一路掉到 0.097、test 卻回升到 0.242——典型過擬合，**只看最後一輪的數字看不出來**。

```python
mlflow.sklearn.autolog()          # 一行；之後每次 .fit() 自動變成一個 run

with mlflow.start_run(run_name="rf-autolog"):
    rf = RandomForestClassifier(n_estimators=100, max_depth=6).fit(X_train, y_train)
    mlflow.log_metric("auc", roc_auc_score(y_test, rf.predict_proba(X_test)[:, 1]))   # 測試集要自己補
```

手動 `log_param` 很快就會漏，所以常見框架（scikit-learn、PyTorch、XGBoost、LightGBM、transformers、OpenAI…）都有 **autolog**。實測這個 RandomForest 一行 `log_*` 都沒寫，run 裡卻有 **19 個 params**（估計器的每個超參數）、**7 個 training\_ 指標**、**4 個 artifacts**（estimator.html、混淆矩陣、ROC、PR 曲線）＋模型本身。但 autolog 只看得到 `fit`：它記的 `training_roc_auc` 是訓練集的 0.992，測試集的 0.966 是我們自己補的——兩個都在，才看得出差距。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-tracking/mlflow-tracking_ext.py" target="_blank" rel="noopener">到 notebook 的 3️⃣–4️⃣ 節：曲線重建、autolog 記了什麼</a>

## 03 · nested runs，然後 search\_runs 就是你的 UI

```python
with mlflow.start_run(run_name="rf-depth-sweep"):              # parent：代表這次掃描
    for depth in [2, 4, 8, 16]:
        with mlflow.start_run(run_name=f"depth={depth}", nested=True):   # child：一組參數
            mlflow.log_params({"model": "rf", "max_depth": depth})
            ...
            mlflow.log_metrics({"auc": auc, "accuracy": acc})

df = mlflow.search_runs(experiment_names=["churn-demo"],
                        filter_string="params.model = 'rf' and metrics.auc > 0.96",
                        order_by=["metrics.auc DESC"])          # 回傳 pandas DataFrame
```

調參一次跑很多組，用 **parent run ＋ nested 子 run** 收成一組；查詢時 `tags.mlflow.parentRunId = '…'` 就能撈出整組。實測 max\_depth 掃描：

| max\_depth | 2 | 4 | 8 | 16 |
|---|---|---|---|---|
| test AUC | 0.925 | 0.956 | 0.967 | 0.969 |
| test accuracy | 0.85 | 0.90 | 0.91 | 0.92 |

`search_runs` 回傳的是 **DataFrame**：一列一個 run，欄位 `params.*`／`metrics.*`／`tags.*` 加上狀態與時間——實測 9 個 run、51 欄。之後「比較 run」就是普通的 pandas＋matplotlib。查詢語言很小：

| 寫法 | 意思 |
|---|---|
| `metrics.auc > 0.95` | 數值比較（實測命中 7 個 run） |
| `params.model = 'rf'` | 字串**一定要加引號**，params 與 tags 的值都是字串 |
| `tags.stage != 'autolog'` | 比較子只有 `= != < <= > >= LIKE ILIKE`，沒有 `==` |
| `attributes.run_name LIKE 'depth%'` | run 本身的屬性（名稱、狀態、時間） |
| `... and ...` | 只有 and，沒有 or（要 or 就查兩次再 concat） |

notebook 最後有一組拉桿＋按鈕：按一下就真的訓練一次、記成你的 run（tag `stage='yours'`），多按幾次再回查詢框看紀錄簿長大。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-tracking/mlflow-tracking_ext.py" target="_blank" rel="noopener">到 notebook 的 5️⃣–7️⃣ 節：nested runs、查詢框、比較圖、你自己的 run</a>

## 04 · 誰、用哪份程式、什麼設定——以及網頁 UI

每個 run 自動帶 `mlflow.user`、`mlflow.source.name`（哪個檔案跑的），在 git repo 內執行還有 `mlflow.source.git.commit`。加上 params，就是重現的線索；資料版本用 `log_input`（第 2 課）。

```bash
mlflow ui --backend-store-uri sqlite:///mlflow.db --port 5000    # 讀同一個 SQLite 檔
# 團隊共用：mlflow server ...，大家 set_tracking_uri("http://那台機器:5000")
```

本課全程用程式讀紀錄簿，是為了讓你知道 UI 底下沒有魔法——網頁 UI 讀的是同一個檔，點選、並排比較、看曲線、下載 artifacts 都在裡面。整理紀錄：`delete_run` 是軟刪除（實測 active 9→8、deleted 1，`restore_run` 又回 9），`mlflow gc` 才真的清磁碟。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-tracking/mlflow-tracking_ext.py" target="_blank" rel="noopener">到 notebook 的 8️⃣ 節：自動標籤、刪除與還原</a>

## 05 · 三個判斷：比新設定、挑出候選、驗收一個 run

把前面四節放在一起用一次。三題各是一個你會碰到的選擇：

1. 想試另一組設定時，該怎麼記、怎麼比。
2. 想把挑出來的幾個 run 之後找回來，該記成什麼。
3. 別人說「已經包成 run 了」，看到什麼才收。

先選你會怎麼做。選完馬上告訴你對不對、為什麼，並在下面放一個可以點點看的結果。

<ac-widget src="./widgets/run-judge.js" title="三個判斷：怎麼記、怎麼找、怎麼收" height="620">

（互動載入不了時的文字版。數字是本課前面各節的實測結果。）

- **比新設定**：想知道另一組設定的 LogisticRegression 會不會比 baseline（測試集 AUC 0.9508）好，就另開一個 run，兩個 run 都記同一份測試集算的 AUC，再用 search_runs 把兩列並排。不要回到 baseline 那個 run 改設定：同一個 run 裡 params 同名只能記一次。也不要拿 autolog 記的訓練集分數去比 baseline 的測試集 AUC：rf-autolog 的訓練集分數是 0.992、測試集 AUC 是 0.966，拿哪一個比，結論就不一樣。
- **挑出候選**：想把 max_depth 掃描裡「model 是 rf、AUC 高於 0.96」的 run（depth=8、depth=16）標成候選、之後一查就找回來，就貼 tag、用 tags 查。tags 是拿來篩選的標籤，run 結束後還能改，改主意時撤下就好。記成 param 不對：params 是訓練設定，同名只能記一次；把名字貼進聊天群組也不對：紀錄簿查不到它。
- **驗收一個 run**：看的是紀錄簿裡找得到什麼，不是程式裡寫了什麼。從網頁 UI 或另一支程式查得到這個 run、params 裡有設定、metrics 裡有指標、artifacts 下載得回來，四件都驗到才收。只看腳本寫了那幾行，或只看訓練時印在畫面上的數字，都不算。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-tracking/mlflow-tracking_ext.py" target="_blank" rel="noopener">到 notebook 末節的三個挑戰（附折疊解答）</a>

## 06 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "你和兩位同事各自在自己筆電上用 MLflow 記錄實驗，現在想把三個人的 run 放在一起比較、找出最好的設定。最佳做法是？",
   "options": [
    "每人把自己的 `mlruns` 資料夾壓縮傳給一個人，由他手動合併",
    "用 `search_runs` 把各自的結果匯出成 CSV，貼進同一張試算表比較",
    "架一台 `mlflow server`，三個人的程式都改 `set_tracking_uri(\"http://那台機器:5000\")`，其餘程式不動",
    "三個人輪流用同一台電腦跑實驗，紀錄自然就在同一個 SQLite 檔裡"
   ],
   "answer": 2,
   "explain": "紀錄簿放哪裡只由 `set_tracking_uri` 決定——換成 tracking server 的網址，`log_*`、`search_runs`、autolog 一個字都不用改，之後的 run 直接落在同一個地方、UI 也是同一個。A 能動但每次都要重做，而且不同機器的 run id 與 artifact 路徑合併起來很痛；B 把 MLflow 最有價值的部分（可查詢、可回溯 artifacts）丟掉，只剩數字；D 沒有解決問題，只是把三個人綁在一台機器上。"
  },
  {
   "type": "single",
   "q": "你在一個 run 裡先記了 `max_depth=4`，跑完覺得不好，同一個 run 內又改記 8，結果炸了。最可能的原因與正確做法？",
   "options": [
    "SQLite 後端不支援更新，換成 `./mlruns` 資料夾模式就能改",
    "param 是「這次訓練的設定」，一個 run 內同名只能記一次；不同設定就是不同 run——用 nested run 或另開一個 run",
    "先 `delete_run` 再重新 `log_param`，刪掉就能重記",
    "改用 `log_metric(\"max_depth\", 8)`，metric 可以重複記"
   ],
   "answer": 1,
   "code": "MlflowException: Changing param values is not allowed. Param with key='max_depth'\nwas already logged with value='4' for run ID='cd047f42...'. Attempted logging new value '8'.",
   "explain": "這是 MLflow 刻意的設計：params 代表「這個 run 是用什麼設定跑的」，允許中途改就失去重現的意義。要試另一組設定，就是另一個 run（掃參數時用 parent＋`nested=True` 的子 run 收成一組）。A 方向錯了，任何後端都擋；C 軟刪除只是把 run 標成 deleted，不會讓你「重記」；D 把設定塞進 metric 雖然不報錯，但之後 `params.max_depth` 查不到、比較時也對不上——症狀消失、問題還在。"
  },
  {
   "type": "single",
   "q": "你要訓練一個跑 200 個 epoch 的模型，想事後看每個 epoch 的 train／val loss 曲線判斷有沒有過擬合。應該怎麼記？",
   "options": [
    "每個 epoch `log_metric(\"val_loss\", v, step=epoch)`，事後用 `get_metric_history` 取回整條曲線",
    "每個 epoch 開一個新的 run，run 名字叫 epoch-*n*，之後用 `search_runs` 排序",
    "訓練結束時只記最後一個 epoch 的 `val_loss`，曲線用 print 印在終端機看",
    "每個 epoch `log_param(f\"val_loss_{epoch}\", v)`，200 個 param 排開就是曲線"
   ],
   "answer": 0,
   "explain": "metric 天生可以同名記很多次，配 `step` 就是曲線；notebook 裡 150 輪的 GBDT 就是這樣記的，事後才看得出 test loss 在第 116 輪之後回升。B 做得到但把一次訓練拆成 200 個 run，parent／child 關係、params 全都要重複記，UI 也塞爆；C 正是本課開頭的悲劇——只剩最後一個數字，過擬合看不見；D 會撞上 params 的設計（同名不能改、而且 200 個 key 沒有順序語義），並且查詢時 `params.*` 全是字串。"
  },
  {
   "type": "single",
   "q": "你想找出所有 RandomForest 的 run，寫了 `filter_string=\"params.model = rf\"`，MLflow 回了下面這句。怎麼修？",
   "options": [
    "`params.model` 這欄不存在——先 `search_runs()` 看欄位名，可能是 `params.estimator`",
    "比較子寫錯，字串要用 `==`：`params.model == rf`",
    "改用 `tags.model = rf`，tag 才能用字串比較",
    "字串值要加引號：`params.model = 'rf'`——params 與 tags 的值一律是字串"
   ],
   "answer": 3,
   "code": "MlflowException: Parameter value is either not quoted or unidentified quote types\nused for string value rf. Use either single or double quotes.",
   "explain": "錯誤訊息已經把答案講白了：「not quoted」。MLflow 的查詢語言裡 params／tags 的值全是字串，比較時必須用單引號或雙引號括起來；數值比較只有 `metrics.*` 才能裸寫。A 是另一種錯誤（欄位不存在會回 `Invalid attribute key`），跟這句訊息對不上；B 更糟——`==` 根本不是合法比較子（實測回 `Invalid comparator '=='`）；C 換成 tag 一樣要加引號，沒解決問題。"
  },
  {
   "type": "single",
   "q": "你開了 `mlflow.sklearn.autolog()` 訓練，UI 上看到 `training_roc_auc = 0.992`，很開心地把模型交出去了。同事問「那測試集呢？」——最佳做法是？",
   "options": [
    "autolog 已經評估過了，0.992 就是模型的表現，可以直接上線",
    "autolog 只看得到 `fit`，`training_*` 全是訓練集指標；在同一個 run 裡自己補 `log_metric(\"auc\", 測試集AUC)`，兩個並排看差距",
    "把測試集也丟進 `fit`，autolog 就會一起算出來",
    "關掉 autolog，全部改回手動 `log_param`，比較可靠"
   ],
   "answer": 1,
   "explain": "notebook 實測的 rf-autolog 正是這個情況：`training_roc_auc` 0.992、自己補的測試集 `auc` 0.966——差距就是過擬合的程度。autolog 幫你記設定、訓練指標、診斷圖與模型，但它不知道你的測試集在哪。A 會把訓練集分數當成真實表現；C 把測試集混進訓練，之後再也沒有乾淨的評估資料；D 因噎廢食，手寫反而更容易漏掉那 19 個超參數——正確用法是 autolog＋自己補測試集指標。"
  }
 ]
}
</script>
</ac-quiz>
