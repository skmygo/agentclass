---
title: "MLflow Models 與 Model Registry：從最好的 run 到線上那一版"
summary: "模型＋規格＋環境打包成一個資料夾、signature 擋下少一欄的輸入、Registry 給名字與版本、 alias 一行晉升或回滾、evaluate 一行產出 8 個指標 5 張圖、自訂 pyfunc 把前後處理一起包進部署單位。"
video: https://youtu.be/z0O54Ph-QoU
legacy_lab:
  path: content/mlops/mlflow-registry/mlflow-registry_ext.py
  kind: external
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 mlops/mlflow-registry（tag legacy-2026-12-10）轉換而來。 -->

上一課找到了最好的 run。但「最好的 run」離「線上那一版」還差三件事：模型要能被**別人**載入、要有大家都認得的**名字與版本**、上線那一版要能**一行切換**。先玩最後這件：服務程式永遠載 `models:/churn-clf@champion`，按晉升或回滾，看它拿到的模型與預測怎麼變——

<ac-legacy>
<div class="hero-demo" id="rg-demo">
  <div class="reg">
    <div class="ver v1" id="rg-v1"><span class="alias">@champion</span><b>churn-clf · version 1</b>LogisticRegression<div class="metrics">roc_auc 0.951 · recall 0.860 · f1 0.885</div></div>
    <div class="ver v2" id="rg-v2"><span class="alias">@champion</span><b>churn-clf · version 2</b>RandomForest（depth 8）<div class="metrics">roc_auc 0.968 · recall 0.913 · f1 0.920</div></div>
  </div>
  <div class="ctl">
    <button type="button" id="rg-promote">晉升：champion → v2</button>
    <button type="button" id="rg-rollback">回滾：champion → v1</button>
    <label>門檻 <input type="range" id="rg-thr" min="0.1" max="0.9" step="0.05" value="0.5"><span id="rg-thr-v">0.50</span></label>
  </div>
  <div class="svc" id="rg-svc"></div>
  <div class="tbl"><table id="rg-tbl"></table></div>
</div>
</ac-legacy>

<ac-callout type="note">

機率與指標都是 notebook 的實測數字（同一組亂數種子）。notebook 裡的 alias 是真的 Registry：`set_registered_model_alias` 一行，服務端的載入程式一個字不改。

</ac-callout>

## 01 · 模型＋規格＋環境，一個資料夾

```python
from mlflow.models import infer_signature

signature = infer_signature(X_train, model.predict_proba(X_train)[:, 1])   # 輸入 12 欄 double → 輸出 double
with mlflow.start_run(run_name="v1-logreg"):
    info = mlflow.sklearn.log_model(model, name="churn_model",
                                    signature=signature, input_example=X_train.head(3))
info.model_uri          # models:/m-4052…   （MLflow 3 的 LoggedModel，有自己的 id）
info.flavors            # ['python_function', 'sklearn']
```

`log_model` 不是存 pickle，而是產生一個資料夾：`MLmodel` 說明書（YAML：有哪些 flavor、signature、Python 與套件版本）、模型本體（`model.skops`）、`requirements.txt`／`python_env.yaml`／`conda.yaml` 重建環境用、`input_example.json` 一筆範例輸入——實測資料夾裡共 8 個檔案，notebook 會把 `MLmodel` 印給你看。

**flavor** 是「可以用哪些方式載入」：`sklearn` flavor 載回原生物件（有 `feature_importances_`、`predict_proba`）；`python_function`（pyfunc）是**統一介面**——不管底層是 sklearn、PyTorch、XGBoost，都是 `load_model(uri).predict(df)`。部署工具只認 pyfunc，所以每個 flavor 都附帶它。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-registry/mlflow-registry_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣ 節：log_model、資料夾內容、MLmodel 說明書</a>

## 02 · 合約：載回來推論，餵錯資料會怎樣

```python
pyfunc = mlflow.pyfunc.load_model(info.model_uri)
pyfunc.predict(X_test.head(3))                        # [1 0 1]
pyfunc.predict(X_test.head(3).drop(columns=["f11"]))  # ✗ Model is missing inputs ['f11'].
pyfunc.predict(X_test.head(3).assign(f1=["a","b","c"]))
# ✗ Failed to convert column f1 from type object to DataType.double.
pyfunc.predict(X_test.head(3).assign(extra=1.0))      # 多一欄：靜靜忽略
```

有 signature，MLflow 在呼叫模型**之前**就把關（schema enforcement）：少一欄、型別錯都直接拒絕並說清楚是哪欄；多一欄則忽略。沒有 signature 的模型什麼都吃，錯誤延後到 scikit-learn 內部才爆，訊息難懂得多。所以 `log_model` 一定要給 signature——它是模型與呼叫端之間的合約。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-registry/mlflow-registry_ext.py" target="_blank" rel="noopener">到 notebook 的 2️⃣ 節：三種錯誤輸入的實際反應</a>

## 03 · 名字、版本、alias：晉升與回滾各一行

```python
mv1 = mlflow.register_model(v1_info.model_uri, "churn-clf")   # → version 1
mv2 = mlflow.register_model(v2_info.model_uri, "churn-clf")   # → version 2

client = MlflowClient()
client.set_registered_model_alias("churn-clf", "champion", mv1.version)     # 線上：v1
client.set_registered_model_alias("churn-clf", "challenger", mv2.version)   # 候選：v2

model = mlflow.pyfunc.load_model("models:/churn-clf@champion")   # 服務端永遠這一行
client.set_registered_model_alias("churn-clf", "champion", mv2.version)     # 晉升（回滾就指回 1）
```

Registry 是「有名字的模型」的目錄：一個 registered model（`churn-clf`）底下多個 version，每個 version 指向一個 LoggedModel，可以掛 description 與 tag（例如 `validated=true`）。**alias** 是貼在 version 上的可移動標籤，一個 alias 同時只指一個 version；指到不存在的 alias 會報 `Registered model alias nope not found.` 舊版的 stage（Staging／Production）已 deprecated，現在用 alias，名字自己取。

實測：v1 LogisticRegression AUC 0.9508、v2 RandomForest AUC 0.9684。晉升前後同一行載入程式拿到的 run id 不同、預測也換成 v2 的——注意 Registry 需要**資料庫後端**（sqlite 或 server）；MLflow 3.15 起純資料夾模式 `./mlruns` 已進維護模式，預設直接報錯。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-registry/mlflow-registry_ext.py" target="_blank" rel="noopener">到 notebook 的 3️⃣ 節：註冊、alias、晉升、壞 alias</a>

## 04 · 晉升不憑感覺：一行評估，兩版並排

```python
with mlflow.start_run(run_name="eval-v2-rf"):
    res = mlflow.models.evaluate(v2_info.model_uri, eval_df, targets="label", model_type="classifier")
res.metrics["roc_auc"]     # 0.968
res.artifacts              # roc_curve_plot, precision_recall_curve_plot, lift_curve_plot, calibration_curve_plot, confusion_matrix
```

| metric（同一份 test） | v1 logreg | v2 rf |
|---|---|---|
| accuracy | 0.882 | 0.916 |
| precision / recall | 0.912 / 0.860 | 0.927 / 0.913 |
| f1 | 0.885 | 0.920 |
| log\_loss | 0.288 | 0.270 |
| roc\_auc / pr\_auc | 0.951 / 0.956 | 0.968 / 0.975 |

指標與 5 張圖全部記進當前 run，混淆矩陣可以直接讀回來畫。第 5 課會把「roc\_auc 必須高於目前 champion」變成管線裡的自動閘門。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-registry/mlflow-registry_ext.py" target="_blank" rel="noopener">到 notebook 的 4️⃣ 節：evaluate 兩個版本、讀回混淆矩陣</a>

## 05 · 把前後處理跟模型包在一起；讓 run 記得用哪份資料

```python
class ChurnWrapper(mlflow.pyfunc.PythonModel):
    def load_context(self, context):                       # 載入時讀回打包的模型檔
        self.model = pickle.load(open(context.artifacts["sk_model"], "rb"))
    def predict(self, context, model_input, params=None):  # 前處理 → 模型 → 後處理
        thr = (params or {}).get("threshold", 0.5)
        proba = self.model.predict_proba(model_input.fillna(0.0))[:, 1]
        return pd.DataFrame({"prob": proba, "churn": (proba >= thr).astype(int)})

mlflow.pyfunc.log_model(name="churn_model", python_model=ChurnWrapper(),
                        artifacts={"sk_model": "rf.pkl"}, signature=sig_with_params)
wrapper.predict(X, params={"threshold": 0.9})              # 門檻由呼叫端決定
```

真實模型很少「餵 DataFrame 就出機率」：前面要清資料、後面要用門檻轉成決策。這些邏輯散在服務程式裡，換模型就對不上。繼承 `PythonModel` 把它們包進同一個部署單位；signature 的 `params` 段宣告可調參數。實測同樣 4 筆客戶：門檻 0.5 判流失 2 筆，`threshold=0.9` 剩 0 筆（機率 0.746／0.071／0.843／0.174）。

資料版本：`mlflow.data.from_pandas(df, name=..., targets=...)` 自動算內容指紋（digest），`mlflow.log_input(dataset, context="training")` 記進 run——兩個 run 指標不同時，先看 digest 是不是變了。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-registry/mlflow-registry_ext.py" target="_blank" rel="noopener">到 notebook 的 5️⃣–7️⃣ 節：ChurnWrapper、log_input、切版本拉門檻</a>

## 06 · 三個判斷：用哪種方式載、要不要晉升、改好的包裝要不要接受

把前面五節放在一起用一次。三題各是一個你會碰到的選擇：

1. 同一個版本要做兩件不同的事，各該用哪一種方式載入。
2. 新版本量完了，要照什麼規則決定 champion 移不移過去。
3. 別人交回改好的包裝（第 05 節那種把前後處理跟模型包在一起的部署單位），看到什麼才接受。

先選你會怎麼做。選完馬上告訴你對不對、為什麼，並在下面放一個可以點點看的結果。

<ac-widget src="./widgets/registry-judge.js" title="三個判斷：怎麼載、怎麼晉升、要不要接受" height="640">

（互動載入不了時的文字版。數字是本課前面各節的實測結果。）

- **用哪種方式載**：要看 v2 哪幾欄資料對預測影響最大，就用 sklearn flavor 載回原生物件，每一欄有多重要的那份數字就在上面；pyfunc 是統一介面，只會推論，看不到那份數字。要交給服務程式上線、以後底層換成別種模型也不改服務程式，就用 pyfunc 載：不管底層是哪種模型都是同一行推論，部署工具也只認 pyfunc。同一個版本兩種方式都拿得到，看這次要做哪件事來挑。
- **要不要晉升**：規則是「用第 04 節那一行評估在同一份 test 上量，roc_auc 高過目前 champion 才把 champion 移過去；沒高過就不動，在那個版本貼 tag 記下沒過」。champion 是 v1（roc_auc 0.951）、候選 v2（0.968）時，champion 移到 v2，服務端那一行不用改就拿到 v2。假設之後的 v3 沒高過 v2，champion 留在 v2，v3 留下「沒過」的紀錄。如果規則是「新版本一律晉升」，這時線上就會換成沒比較好的 v3，而且沒有紀錄說它沒過。憑同事看圖「覺得不錯」也不行：沒有一條說得清楚的線。
- **改好的包裝要不要接受**：同事說改好的包裝能吃多一欄、欄位順序換過的輸入。接受之前要親眼看到四件事：signature 還在（型別錯照樣在進模型之前被擋下、說出是哪一欄）；同一批客戶，欄位順序換過的輸入算出的機率跟原始輸入一模一樣；多一欄的輸入也一樣；門檻還是由呼叫端決定（0.5 和 0.9 判出的流失筆數不同）。把 signature 拿掉換來「什麼都吃」不接受；「都跑得出來、沒報錯」或一段「測過了」的說明也不算證據。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/mlflow-registry/mlflow-registry_ext.py" target="_blank" rel="noopener">到 notebook 末節的三個挑戰（附折疊解答）</a>

## 07 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "線上服務程式寫死 `load_model(\"models:/churn-clf/2\")`。現在 v3 驗證通過要上線，而且以後每週都會有新版。最佳做法是？",
   "options": [
    "把程式裡的 `/2` 改成 `/3`，重新部署服務；以後每週改一次",
    "服務程式改成載 `models:/churn-clf@champion`，之後每週只做 `set_registered_model_alias(\"churn-clf\", \"champion\", N)`",
    "用 `transition_model_version_stage(..., \"Production\")` 把 v3 設成 Production，程式改載 `models:/churn-clf/Production`",
    "把 v3 的模型檔案覆蓋到 v2 的 artifacts 路徑，程式與版本號都不用動"
   ],
   "answer": 1,
   "explain": "alias 就是為了這件事存在：服務端永遠載同一個 URI，「線上是哪一版」由 Registry 裡的一個可移動標籤決定，晉升與回滾都是一行、不重新部署。A 能動但每次都要改程式碼＋部署，回滾也一樣慢；C 是舊做法，stage 已標記 deprecated，而且只有固定的幾個名字；D 是災難：版本 2 的內容被偷換，紀錄與實際不符，永遠回不去。"
  },
  {
   "type": "single",
   "q": "模型上線第一天，服務端呼叫 `pyfunc.predict(df)` 就炸。最可能的原因與正確修法？",
   "options": [
    "重新 `log_model` 時不要給 signature，就不會有 schema 檢查",
    "Registry 版本指錯了，載到的是舊模型；把 alias 指回正確版本",
    "呼叫端送來的資料少了 `f11` 欄——合約沒變、資料變了；修呼叫端的資料管線（或在自訂 pyfunc 裡明確處理缺欄）",
    "改用 `mlflow.sklearn.load_model` 原生載入，sklearn 不會檢查欄位名"
   ],
   "answer": 2,
   "code": "MlflowException: Failed to enforce schema of data '...' with schema\n'['f0': double (required), ..., 'f11': double (required)]'. Error: Model is missing inputs ['f11'].",
   "explain": "訊息說得很清楚：模型要 12 欄、輸入缺 `f11`。signature 在這裡發揮了它的功能——在進到模型之前就擋下，並指名缺哪欄。A 只是把錯誤延後到 scikit-learn 內部（會變成一個難懂的 shape 錯誤，甚至默默算錯）；B 症狀不符，版本錯不會產生 missing inputs；D 跟 A 一樣是拆掉安全帶，且 RandomForest 對欄位順序敏感，少一欄照樣炸或算錯。"
  },
  {
   "type": "single",
   "q": "業務說「機率 ≥ 0.7 才算高風險客戶，而且這個數字每季會調」。你要把這條規則跟模型一起交付。最佳做法是？",
   "options": [
    "寫一個 `PythonModel` 包住模型，`predict` 輸出機率與決策，門檻放在 signature 的 `params`，呼叫時可覆蓋",
    "訓練時把標籤改成「機率 ≥ 0.7」重新訓一個分類器，模型直接輸出高／低風險",
    "門檻寫在服務程式的常數裡，每季改一次程式碼重新部署",
    "把門檻存成 registered model 的 tag `threshold=0.7`，服務端每次推論前讀 tag"
   ],
   "answer": 0,
   "explain": "門檻是業務規則，不是模型的一部分，但又必須跟模型一起版本化與交付——自訂 pyfunc 正是為此：模型與後處理同一個部署單位，`params` 讓呼叫端調整而不改包裝（notebook 實測 0.5 → 0.9，判流失從 2 筆變 0 筆）。B 把可調的規則烙進模型，每季要重訓；C 能動但規則與模型分家，換模型時容易對不上、改一次要部署一次；D 想法對但用錯地方——tag 是中繼資料，服務端每次推論去查 Registry 既慢又脆弱。"
  },
  {
   "type": "single",
   "q": "同事照舊教學寫 `mlflow.set_tracking_uri(\"./mlruns\")`，第一個 run 就炸出下面這段。怎麼修最對？",
   "options": [
    "磁碟權限問題，`./mlruns` 資料夾要先手動建立並開放寫入",
    "降版到 MLflow 2.x，舊教學都是用那版寫的",
    "設環境變數 `MLFLOW_ALLOW_FILE_STORE=true` 就好，之後一直這樣用",
    "改成 `set_tracking_uri(\"sqlite:///mlflow.db\")`——一樣零安裝，而且 Registry、alias 這些功能都要資料庫後端才有"
   ],
   "answer": 3,
   "code": "MlflowException: The filesystem tracking backend (e.g., './mlruns') is in maintenance mode and\nwill not receive further updates. Please migrate to a database backend (e.g., 'sqlite:///mlflow.db')\n... set `MLFLOW_ALLOW_FILE_STORE=true` to opt out of this exception.",
   "explain": "訊息本身就給了答案：檔案後端進入維護模式，請改用資料庫後端。SQLite 是一個檔案、零安裝，跟資料夾模式一樣方便，卻多了 Model Registry（純檔案模式從來不支援註冊與 alias）。A 讀錯訊息，這不是權限錯誤；B 為了舊教學鎖死版本，之後所有新功能都用不到；C 是訊息提供的**暫時**逃生口——課堂上救急可以，但它明說「不再更新」，而且照樣沒有 Registry。"
  },
  {
   "type": "single",
   "q": "同一份訓練程式、同樣的 params、同樣的隨機種子，上週的 run AUC 0.968，今天重跑只有 0.951。第一件該查的事是？",
   "options": [
    "隨機種子沒生效，多跑幾次取平均",
    "比對兩個 run 的 `inputs`——`log_input` 記的 dataset digest 是否相同；不同就是資料變了",
    "換一個更強的模型，讓它對資料變化沒那麼敏感",
    "把今天的 run 刪掉，alias 繼續指上週那版就好"
   ],
   "answer": 1,
   "explain": "重現 ＝ 同樣的程式＋設定＋**資料**。程式與設定都有紀錄且相同，剩下的變數就是資料；`log_input` 記的 digest 是內容指紋，任何一格改了指紋就不同——先看它，一秒排除或確認。A 種子相同的話 sklearn 是決定性的，平均不會揭露原因；C 在沒搞清楚原因前換模型，只是把問題藏起來；D 逃避問題，如果資料真的變了（例如上游欄位定義改了），線上那版可能也已經不適用。"
  }
 ]
}
</script>
</ac-quiz>
