---
title: "Dagster × MLflow：一條會自己訓練、評估、把關、上線的管線"
summary: "前四課的零件接成一條真的會動的線：資料 → 訓練（記進 MLflow）→ 評估 → asset check 品質閘 → 通過才移 champion。四次執行親眼看：第一版上線、弱模型被擋、更強的晉升、資料漂移被擋；再從 Registry 反查回 Dagster run。"
video: https://youtu.be/kVaHKMcsSxg
legacy_lab:
  path: content/mlops/mlops-pipeline/mlops-pipeline_ext.py
  kind: external
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 mlops/mlops-pipeline（tag legacy-2026-12-10）轉換而來。 -->

前四課你各拿到一個零件：訓練有紀錄、最好的版本上得了線、資料查得到來歷、有人會按執行。這一課把它們焊成一條線，並且加上最重要的那個零件——**一道會說「不」的閘門**。下面是這條線在 notebook 裡真的跑過的四次，按一顆按鈕看它走一遍：

<ac-legacy>
<div class="hero-demo" id="pl-demo">
  <div class="ctl">
    <span class="hint">四次執行、同一份程式碼，改的只有設定</span>
    <button type="button" data-run="1">run 1 · rf depth 8</button>
    <button type="button" data-run="2">run 2 · logreg</button>
    <button type="button" data-run="3">run 3 · rf depth 16</button>
    <button type="button" data-run="4">run 4 · 資料漂移</button>
  </div>
  <div class="board">
    <div class="map" id="pl-map"></div>
    <div class="reg" id="pl-reg"></div>
  </div>
  <div class="verdict" id="pl-verdict"></div>
  <div class="log" id="pl-log"></div>
</div>
</ac-legacy>

<ac-callout type="note">

每一個數字都是 notebook 的實測結果（同一組亂數種子）：AUC 0.9684 → 0.9508 → 0.9698 → 0.8641，其中兩次被閘門擋下、沒有任何東西上線。

</ac-callout>

## 01 · 先把「MLflow 在哪」變成可以注入的設定

```python
class MlflowResource(dg.ConfigurableResource):
    tracking_uri: str
    experiment: str

    def setup(self) -> None:
        mlflow.set_tracking_uri(self.tracking_uri)                       # 帳本記在哪
        if mlflow.get_experiment_by_name(self.experiment) is None:
            mlflow.create_experiment(self.experiment, artifact_location=...)
        mlflow.set_experiment(self.experiment)                           # run 歸到哪個實驗

@dg.asset
def trained_model(context, config: TrainConfig, mlflow_res: MlflowResource, train_test: dict) -> str:
    mlflow_res.setup()          # ← 這一行決定這次訓練被記到哪裡
    ...
```

第 4 課的 **resource** 在這裡派上真正的用場。MLflow 的 tracking server 是典型的「環境」：筆電上是一個 SQLite 檔、正式環境是內網的伺服器、CI 上又是另一個。把它宣告成 `ConfigurableResource`（一個 Pydantic 模型，欄位型別會被檢查），資產只要在參數列寫 `mlflow_res: MlflowResource` 就會被注入——換環境只改一行 `Definitions`，用得到 MLflow 的那幾個資產與檢查，程式一個字都不用動。

<strong>忘了 `setup()` 會怎樣？</strong>實測的答案很嚇人：Dagster 回報 `success = True`、沒有任何錯誤，但管線的 tracking 裡**一個 run 都沒有**，工作目錄多出一個誰也不會去看的 `mlflow.db`——訓練確實跑了，只是記到了別的地方。這種「安靜地做錯」正是 MLOps 最貴的一類 bug。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlops-pipeline/mlops-pipeline_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣ 節：把 MLflow 做成 resource</a>

## 02 · 訓練資產：兩邊互相記下對方的 id

```python
with mlflow.start_run(run_name=f"dagster-{context.run_id[:8]}") as run:
    mlflow.log_params({"model": ..., "max_depth": ..., "drift": ...,
                       "dagster_run": context.run_id})            # MLflow 記住 Dagster
    clf.fit(X, y)
    info = mlflow.sklearn.log_model(clf, name="churn_model",
                                    signature=infer_signature(X, clf.predict_proba(X)[:, 1]),
                                    input_example=X.head(3))
    mlflow.set_tag("dagster.asset", "trained_model")

context.add_output_metadata({"mlflow_run": run.info.run_id,       # Dagster 記住 MLflow
                             "model_uri": info.model_uri})
return info.model_uri                                             # 資產的內容是地址，不是模型物件
```

這一格是整條管線的縫合處：第 1 課的 `start_run` 疊在第 3 課的 `@asset` 上。真正的關鍵是**雙向**——只記單向的話，總有一天你會站在錯的那一邊：有人看到線上模型怪怪的，是從 Registry 往回查；資料工程師發現某天的資料有問題，是從 Dagster 往前查。

資產回傳的是一個字串 `models:/m-…`，不是模型物件。模型檔案已經在 MLflow 那裡了，管線裡傳的是它的地址；下游要用就自己載——這也讓「資產」在真實部署裡不必扛著幾百 MB 的東西跑。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlops-pipeline/mlops-pipeline_ext.py" target="_blank" rel="noopener">到 notebook 的 2️⃣–3️⃣ 節：資料資產與訓練資產</a>

## 03 · 一行 evaluate，指標同時進兩本帳

```python
with mlflow.start_run(run_name="evaluate"):
    res = mlflow.models.evaluate(trained_model, test_df, targets="label", model_type="classifier")

metrics = {k: float(v) for k, v in res.metrics.items()
           if k in ("roc_auc", "accuracy_score", "f1_score", "recall_score", "precision_score")}
context.add_output_metadata({k: dg.MetadataValue.float(v) for k, v in metrics.items()})
return metrics
```

第 2 課的 `evaluate` 一行產出 8 個指標與 5 張圖，全部記進當前 run。這裡多做一件事：把其中幾個**也**掛到 Dagster 的中繼資料上。重複記不是浪費——兩本帳的讀者不同：MLflow 的指標是拿來**比較實驗**的（20 個 run 排序找最好的那個），Dagster 的中繼資料是拿來**看管線**的（在資產圖上一眼看到這份指標上次算出來多少，還會畫出歷次趨勢）。

這個資產同時吃 `trained_model`（一個 URI 字串）與 `train_test`（切好的資料），參數名各自對到上游——評估用的是 test 那一半，訓練資產從來沒看過它。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlops-pipeline/mlops-pipeline_ext.py" target="_blank" rel="noopener">到 notebook 的 4️⃣ 節：評估資產</a>

## 04 · 為什麼閘門是 asset check，不是一個 if

```python
@dg.asset_check(asset=model_metrics, blocking=True,
                description="品質閘：AUC 必須 ≥ 0.95 而且不輸目前 champion")
def quality_gate(mlflow_res: MlflowResource, model_metrics: dict) -> dg.AssetCheckResult:
    mlflow_res.setup()
    try:
        champ = MlflowClient().get_model_version_by_alias("churn-clf", "champion")
        champion_auc = mlflow.get_run(champ.run_id).data.metrics.get("eval_auc", 0.0)
    except MlflowException:                     # 第一次執行：Registered Model ... not found
        champion_auc = 0.0
    auc = model_metrics["roc_auc"]
    return dg.AssetCheckResult(passed=bool(auc >= 0.95 and auc >= champion_auc),
                               severity=dg.AssetCheckSeverity.ERROR,
                               metadata={"auc": auc, "champion_auc": champion_auc, "min_auc": 0.95})
```

兩道條件缺一不可：**絕對門檻**（不管以前多爛，低於 0.95 就是不准上線）＋**相對門檻**（不能比現在線上那版還差）。你當然可以把這段寫成上線資產開頭的一個 `if`，但那樣會失去四件事：

<ac-legacy>
<table class="cmp">
  <tr><th></th><th>寫成 if</th><th>寫成 blocking asset check</th></tr>
  <tr><td>這次過了沒</td><td class="no">埋在日誌裡，要翻</td><td class="ok">一筆檢查結果進帳本，紅叉綠勾</td></tr>
  <tr><td>為什麼沒過</td><td class="no">要自己 print</td><td class="ok">metadata 帶著 auc／champion_auc／門檻，永久保存</td></tr>
  <tr><td>下游會不會跑</td><td class="no">每個下游都要再判一次</td><td class="ok">blocking 直接擋住全部下游</td></tr>
  <tr><td>這次執行算成功嗎</td><td class="no">算成功（你自己 return 了）</td><td class="ok">run 標記為失敗，該叫的人會被叫</td></tr>
</table>
</ac-legacy>

最後一項最關鍵：閘門擋下來時，這次執行**必須**是失敗的。如果它算成功，你的監控就永遠不會響——一條「安靜地什麼都沒做」的管線，比一條會壞掉的管線危險得多。另外記得 `dg.materialize()` **沒有** `asset_checks=` 參數：檢查要跟資產放同一個清單，忘了放它就靜靜地不執行，而執行結果照樣顯示成功。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlops-pipeline/mlops-pipeline_ext.py" target="_blank" rel="noopener">到 notebook 的 5️⃣ 節：品質閘與 blocking 的效果</a>

## 05 · 放行之後：註冊、補記、移動 alias

```python
mv = mlflow.register_model(trained_model, MODEL_NAME)                      # 1. 註冊成新版本
src_run = client.get_model_version(MODEL_NAME, mv.version).run_id
client.log_metric(src_run, "eval_auc", model_metrics["roc_auc"])          # 2. 補記評估分數
client.set_registered_model_alias(MODEL_NAME, "champion", mv.version)     # 3. 移動 alias ＝ 上線
client.set_model_version_tag(MODEL_NAME, mv.version, "dagster_run", context.run_id)
```

第 3 步之後，服務端那行 `load_model("models:/churn-clf@champion")` 一個字都不用改，下次載入就是新版。這就是第 2 課 alias 的用途，只是現在按下它的不是你的手，是管線。

<strong>第 2 步是最容易漏掉的一步。</strong>評估是在另一個名叫 `evaluate` 的 run 裡做的，而下一次執行時，閘門要問的是「現任 champion 當初考幾分」——它讀的是 champion 版本指向的**訓練 run**。沒把 `eval_auc` 補記上去，閘門讀到的永遠是實測的 `metrics = {} → .get('eval_auc', 0.0) = 0.0`，相對門檻形同虛設：任何 AUC ≥ 0.95 的模型都能把 champion 換掉，包含比現任差的那些。不報錯、不噴紅字，只是品質閘默默失效。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlops-pipeline/mlops-pipeline_ext.py" target="_blank" rel="noopener">到 notebook 的 6️⃣ 節：上線資產</a>

## 06 · 同一份程式碼，四種劇情

<ac-legacy>
<table class="cmp">
  <tr><th>執行</th><th>設定</th><th>AUC</th><th>當時 champion</th><th>結果</th></tr>
  <tr><td>run 1</td><td>RandomForest depth 8</td><td>0.9684</td><td>—（Registry 空的）</td><td class="ok">通過 → 成為 v1</td></tr>
  <tr><td>run 2</td><td>LogisticRegression</td><td>0.9508</td><td>0.9684</td><td class="no">過了 0.95，但輸給現任 → 擋</td></tr>
  <tr><td>run 3</td><td>RandomForest depth 16</td><td>0.9698</td><td>0.9684</td><td class="ok">通過 → 晉升 v2</td></tr>
  <tr><td>run 4</td><td>depth 16 ＋ drift 1.5</td><td>0.8641</td><td>0.9698</td><td class="no">低於絕對門檻 → 擋</td></tr>
</table>
</ac-legacy>

被擋的兩次，`registered_champion` 從實體化清單裡整個消失，執行結果是**失敗**——這正是 `blocking=True` 在做的事。

最值得停下來想的是 run 4：它跟 run 3 的模型設定**一模一樣**，同樣的森林、同樣的深度、同樣的種子。程式碼沒動、參數沒動，AUC 卻掉了 0.10。變的只有資料。真實世界最常見的模型事故就是這樣：沒有人改壞任何東西，是世界變了。閘門的價值不在於它擋下的那些模型，而在於你不必再靠運氣。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlops-pipeline/mlops-pipeline_ext.py" target="_blank" rel="noopener">到 notebook 的 7️⃣ 節：連跑四次，看閘門開關</a>

## 07 · 「現在線上那個模型，是怎麼來的？」

<ac-legacy>
<div class="flow">Registry @champion ──▶ MLflow run ──▶ dagster_run 參數 ──▶ Dagster 那次執行
                                                         │
materialization 的 mlflow_run 中繼資料 ◀─────────────────┘</div>
</ac-legacy>

```python
champ = client.get_model_version_by_alias("churn-clf", "champion")     # v2
run   = mlflow.get_run(champ.run_id)                                  # 參數、指標、tag
dagster_run_id = run.data.params["dagster_run"]                       # → Dagster 那次執行
instance.get_run_by_id(dagster_run_id).status                         # SUCCESS

records = instance.fetch_materializations(dg.AssetKey("trained_model"), limit=10).records
match   = next(r for r in records if r.run_id == dagster_run_id)
match.asset_materialization.metadata["mlflow_run"].value == champ.run_id   # True
```

半夜有人問「線上跑的模型是誰、什麼時候、用什麼資料訓的」，這題就是三跳到底的查詢：從 alias 找到版本、從版本找到 MLflow run、從 run 的參數找到 Dagster 的執行 id；反過來也走得通——用那個執行 id 去 Dagster 的帳本裡撈當時的中繼資料，會拿到同一個 MLflow run。實測兩個方向指到同一個 run：`True`。

在正式環境裡這兩跳都是 UI 上的一個連結。自己用 API 走一遍的意義是：你知道那個連結底下是什麼，也知道當初少記一邊的 id，今天就會斷在哪裡。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlops-pipeline/mlops-pipeline_ext.py" target="_blank" rel="noopener">到 notebook 的 8️⃣ 節：兩個方向各查一次</a>

## 08 · 收尾：把這條線交給排程、感測器與自動化條件

```python
train_job = dg.define_asset_job("nightly_train", selection=dg.AssetSelection.all())

nightly = dg.ScheduleDefinition(name="nightly_train_schedule", job=train_job,
                                cron_schedule="0 3 * * *", execution_timezone="Asia/Taipei")

@dg.sensor(name="new_data_sensor", job=train_job, minimum_interval_seconds=30)
def new_data_sensor(context):                       # 收件匣有新檔案就重訓，cursor 記住看過幾個
    seen = int(context.cursor) if context.cursor else 0
    files = sorted(INBOX.glob("*.csv"))
    if len(files) > seen:
        context.update_cursor(str(len(files)))
        yield dg.RunRequest(run_key=f"batch-{len(files)}")
    else:
        yield dg.SkipReason(f"沒有新資料（已處理 {seen} 批）")

@dg.asset(automation_condition=dg.AutomationCondition.eager())   # 上游一更新，我自己就該重算
def data_profile(churn_data: pd.DataFrame) -> dict: ...          # 有新資料就重出資料剖析
@dg.asset(automation_condition=dg.AutomationCondition.eager())
def champion_scorecard(registered_champion: str) -> str: ...     # champion 換人就重出成績單

production_defs = dg.Definitions(assets=[...], asset_checks=[quality_gate], resources=RESOURCES,
                                 jobs=[train_job], schedules=[nightly], sensors=[new_data_sensor])
```

第 4 課的三種零件，回答的是同一個問題的三種版本：<strong>誰來按？</strong>排程是「時間到了」、感測器是「有事情發生了」、自動化條件是「我的上游更新了，我自己該動了」。在 notebook 裡用 `evaluate_tick()` 直接問它們「假設那個時刻到了，你會發什麼單子」——不必啟動任何背景服務就看得到答案：排程的 tick 送出 1 張 RunRequest；感測器三個 tick 依序是「沒有新資料」→「發出 batch-1」→「不重複觸發」。

自動化條件的實測結果更值得看。在一本乾淨的帳本上跑一次會被閘門擋下的管線，然後連問三個 tick：第一個 tick 是 **0**（評估器要先有基準，之後才知道什麼是新的——正式環境的 daemon 一直在跑、基準早就有了）；第二個 tick 只有 `data_profile` 舉手，因為它的上游 `churn_data` 剛更新過；而 `champion_scorecard` 一動也不動——它的上游被閘門擋住、這次根本沒有產出。**閘門擋下的不只是這一次執行的下游，連自動化都跟著停在那裡**，這是品質閘最容易被低估的一面。

最後全部收進一份 `Definitions`：7 個資產、1 個檢查、1 份資源、1 個 job、1 個排程、1 個感測器。把它存成專案裡的 `definitions.py`，然後 `dagster dev`——瀏覽器打開就是資產圖、實體化歷史、檢查的紅叉綠勾、排程與感測器的開關。到這裡，這條線就不需要你了。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlops-pipeline/mlops-pipeline_ext.py" target="_blank" rel="noopener">到 notebook 的 9️⃣ 節：job、排程、感測器、Definitions</a>

## 09 · 三個判斷：門檻要不要調高、調高了怎麼驗、第二道檢查跑了沒

把前面八節放在一起用一次。三題各是一個你會碰到的選擇：

1. 有人提議把品質閘的絕對門檻從 0.95 調到 0.97，你要不要接受。
2. 決定調高之後請人改好交回來，要看到什麼才接受。
3. 在品質閘旁邊再加一道檢查，跑完卻只看到品質閘那一筆紀錄，這代表什麼。

<ac-widget src="./widgets/pipeline-judge.js" title="三個判斷：門檻要不要調高、調高了怎麼驗、第二道檢查跑了沒" height="640">

（互動載入不了時的文字版。四次執行的 AUC 照第 06 節；交件版本與「模型甲、乙」都是假設的情況。）

- **門檻要不要調高**：先把第 06 節那四次放到新門檻下重看，再決定。原本的 0.95 下，四次裡有兩次上線；調到 0.97 後四次全部被擋，連最好的 run 3（AUC 0.9698）也過不了，Registry 一直是空的。門檻是一個有後果的決策，這個後果可能正是你要的，也可能不是。「多擋幾個總比放錯一個好，直接接受」和「怕很久沒有新版，直接不接受」都是還沒看後果就下結論；門檻是這條管線自己選的數字，可以調，也可以不調。
- **調高了怎麼驗**：拿舊門檻會過、新門檻該擋的那組設定（run 1 那組，AUC 0.9684）再跑一次，親眼看到閘門紅叉、上線資產沒跑、整次執行失敗：該擋的真的擋下了，這才是證據。閘門中繼資料裡的門檻只能當輔助參考，第 04 節的程式裡，判斷用的數字和記進中繼資料的數字是分開寫的。「執行成功、沒有紅字」證明不了門檻是多少；對方的說明、程式裡找得到 0.97，也不代表閘門判斷時用的是它。拿 run 4 那組（資料漂移）來驗也分不出來：它連舊門檻都過不了，新舊版本都會擋下它。
- **第二道檢查跑了沒**：只看得到品質閘那一筆，代表新檢查沒有跟資產放在同一個清單，它根本沒跑（第 04 節）。有跑的檢查不論過不過都會留下一筆紅叉或綠勾，blocking 決定的只是擋不擋下游。少放了它，一個 AUC 合格、新檢查那個指標不合格的模型照樣上線，執行照樣成功，畫面上沒有任何紅字。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlops-pipeline/mlops-pipeline_ext.py" target="_blank" rel="noopener">到 notebook 末節的三個挑戰（附折疊解答）</a>

## 10 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "你要在自動重訓管線裡加一道「AUC 不到 0.95 就不准上線」的規則。以下哪種做法最好？",
   "options": [
    "在上線資產開頭寫 `if auc < 0.95: return \"skipped\"`，這樣執行不會失敗，半夜不用叫人",
    "訓練完先人工看一眼指標，確認沒問題再手動執行上線那一步",
    "寫成 `@dg.asset_check(asset=model_metrics, blocking=True)`，把 auc 與門檻放進 metadata",
    "在評估資產裡用 `raise ValueError(\"AUC too low\")` 直接讓整條線炸掉"
   ],
   "answer": 2,
   "explain": "blocking 的資產檢查一次給你四件事：判斷結果存成一筆可查詢的紀錄（UI 紅叉綠勾）、判斷依據留在 metadata 裡（auc／champion_auc／門檻）、下游**全部**自動不跑、而且整次執行標記為失敗——監控才會響。A 的致命傷正是「執行不會失敗」：一條安靜地什麼都沒做的管線，比一條會壞掉的管線危險得多。B 把人放回迴圈裡，規模一大就變成瓶頸，而且沒有紀錄。D 雖然會失敗，但錯誤混在例外堆疊裡、沒有結構化的判斷依據，而且評估資產本身會被標成失敗——它其實算對了，是模型不合格。"
  },
  {
   "type": "single",
   "q": "管線跑了三個月都很正常，直到有人發現線上模型比上個月的還差。你去查閘門的中繼資料，看到每一次都長這樣。問題出在哪？",
   "options": [
    "`get_model_version_by_alias` 抓錯版本了，應該改用 `search_model_versions` 自己找最新版",
    "上線資產漏了 `client.log_metric(src_run, \"eval_auc\", ...)`：評估分數記在另一個 run 上，閘門讀訓練 run 永遠讀到 0.0，相對門檻等於沒有",
    "閘門的 `try/except` 把例外吃掉了，應該讓它直接拋出來",
    "門檻設太低，把 `min_auc` 調到 0.97 就不會有這個問題"
   ],
   "answer": 1,
   "code": "quality_gate  passed=True   {\"auc\": 0.9508, \"champion_auc\": 0.0, \"min_auc\": 0.95}\n# 而 champion 那個版本的訓練 run：\nmlflow.get_run(champ.run_id).data.metrics   # {}   → .get(\"eval_auc\", 0.0) = 0.0",
   "explain": "`champion_auc` 一直是 `0.0` 就是證據：閘門讀的是 champion 版本指向的**訓練 run**，而評估是在另一個 run（`evaluate`）裡做的。上線時要用 `log_metric` 把 `eval_auc` 補記到訓練 run 上，下一次的閘門才比得到——漏了這一步，只剩絕對門檻，任何過 0.95 的模型都能把更好的 champion 換掉。A 症狀不符：alias 抓的版本是對的，是那個 run 上沒有指標；C 這裡的 try/except 是為了「第一次執行還沒有 champion」而存在的，拿掉只會讓第一次直接爆炸；D 只是把標準拉高，相對門檻依然失效——今天過 0.97 的爛模型照樣能換掉 0.99 的現任。"
  },
  {
   "type": "single",
   "q": "同事把訓練資產搬進新專案，執行結果一切正常，但 MLflow 上什麼都沒有。以下是他的資產與執行結果。最可能的原因？",
   "options": [
    "`MlflowResource` 沒有被註冊進 `Definitions`，Dagster 會靜靜地傳 `None` 進來",
    "SQLite 檔案權限不足，MLflow 靜靜地退回記憶體模式",
    "`start_run` 沒有指定 `experiment_id`，run 掉進了 Default 實驗",
    "資產裡少了 `mlflow_res.setup()`：注入了資源卻沒有套用，MLflow 用預設位置在工作目錄開了自己的資料庫"
   ],
   "answer": 3,
   "code": "@dg.asset\ndef trained_model(context, mlflow_res: MlflowResource, train_test: dict) -> str:\n    with mlflow.start_run(run_name=\"train\") as run:      # 直接就開 run\n        ...\n\n# 執行結果\nDagster success = True                        # 沒有任何錯誤\n管線的 tracking 裡有幾個 run： 0\n工作目錄多出來的東西： ['mlflow.db']",
   "explain": "資源被注入只代表「你拿到了設定」，套不套用是你的事——少了 `setup()`，`set_tracking_uri` 就沒被呼叫，MLflow 用預設位置在當下的工作目錄開了一個新的 `mlflow.db`，訓練確實跑了、也真的有記錄，只是記到沒人會看的地方。這是最典型的「安靜地做錯」：Dagster 顯示成功、不會有任何紅字。A 不成立，資源沒註冊會在**組圖時**就報 `DagsterInvalidDefinitionError: resource with key 'mlflow_res' ... was not provided`，根本不會執行到；B 是杜撰的行為，MLflow 寫不進去會直接拋例外；C 症狀不符——掉進 Default 實驗的話，run 還是會出現在同一個 tracking 裡，而不是在別的資料庫。"
  },
  {
   "type": "single",
   "q": "每天凌晨的重訓連續三天被閘門擋下，AUC 從 0.97 掉到 0.86，而模型設定完全沒動過。線上還是上週那版 champion。你明天早上第一件該做的事是？",
   "options": [
    "去查上游資料：比對這三天與上週訓練資料的分布，先確認是不是資料源頭變了",
    "把 `min_auc` 降到 0.85，先讓管線恢復綠燈，再慢慢查",
    "把閘門的 `blocking` 改成 `False`，讓新模型先上線，反正還有監控",
    "換一個更複雜的模型（例如加深森林或改用梯度提升）把 AUC 拉回 0.95 以上"
   ],
   "answer": 0,
   "explain": "設定沒變、分數掉了，變的只可能是資料——這正是課堂上 run 4 的情境（同一組參數，只加了 drift，AUC 就從 0.9698 掉到 0.8641）。閘門已經幫你做完該做的事：擋下爛模型、保住線上那版、而且把「這次考幾分」留在紀錄裡；接下來要修的是資料，不是門檻。B 和 C 都是把警報關掉——問題還在，只是你看不到了，而且爛模型會直接上線。D 更糟：在不知道原因的情況下換模型，等於用更複雜的東西去硬記已經壞掉的資料，上線後會以更難察覺的方式失敗。"
  },
  {
   "type": "single",
   "q": "上游團隊每天不定時丟 1～5 批新資料進物件儲存，你希望「有新資料就重訓一次、同一批不要重跑」。最合適的觸發方式是？",
   "options": [
    "`ScheduleDefinition` 設成每 10 分鐘跑一次，反正跑不用錢",
    "`@dg.sensor` 盯著資料位置，用 `cursor` 記住看過哪些批次，有新的才發 `RunRequest`（帶 `run_key`）",
    "請上游團隊在丟完檔案後打一支 API 通知你，你再手動執行",
    "在訓練資產開頭自己寫一個 `while True` 迴圈輪詢資料位置"
   ],
   "answer": 1,
   "explain": "「有事情發生才跑」正是感測器的定義，而 `cursor` 是它的記憶：記住上次看到哪一批，下一 tick 只處理新的；`run_key` 再幫你去重，同一批資料不會開出第二次執行。A 每 10 分鐘無條件重訓，一天 144 次訓練＋144 次評估，浪費算力也把 MLflow 灌滿沒人看的 run，而且新資料最壞還是要等 10 分鐘。C 把自動化退回人工，你等於用一支 API 換來一個待辦事項。D 讓資產永遠不會結束，執行卡住、失敗也無法重試——輪詢是感測器的工作，不是資產的。"
  }
 ]
}
</script>
</ac-quiz>

## 接下來

- 補充系列：[補充 A · 模型上線：從 pyfunc 到 REST API](../model-serving/)
- 從頭複習：[第 1 課：MLflow 實驗追蹤](../mlflow-tracking/)
