---
title: "ONNX 匯出上線：同一個模型，推論快幾百倍"
summary: "pickle 綁 Python 又慢：一行 to_onnx 轉成通用運算圖，檔案剩一半、單筆推論從 6 毫秒變 0.008 毫秒（500 倍以上）、機率差不到 1e-6；float32 型別與欄數是硬合約，餵錯 onnxruntime 當場擋下。"
legacy_lab:
  path: content/mlops/onnx-export/onnx-export_ext.py
  kind: external
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 mlops/onnx-export（tag legacy-2026-12-10）轉換而來。 -->

模型上線之後，那台伺服器裡跑的其實是一個 `pickle` 出來的 Python 物件——它綁 Python、綁 scikit-learn 版本，而且每一筆預測都要穿過一整層 Python 呼叫。把同一個模型匯出成 **ONNX**（模型的通用交換格式）之後，用 `onnxruntime` 執行，答案一模一樣，時間差幾個數量級。差多少要看你一次送幾列——自己選選看：

<ac-legacy>
<div class="hero-demo" id="ox-demo">
  <div class="ctl">
    <span class="lbl">一次送</span>
    <button type="button" data-k="1" class="on">1 列</button>
    <button type="button" data-k="10">10 列</button>
    <button type="button" data-k="100">100 列</button>
    <button type="button" data-k="500">500 列</button>
  </div>
  <div class="ctl">
    <span class="lbl">模型</span>
    <button type="button" data-m="rf" class="on">RandomForest（100 棵樹）</button>
    <button type="button" data-m="lr">LogisticRegression</button>
  </div>
  <div class="bars">
    <div class="bar sk"><span>scikit-learn</span><div class="track"><i></i><em id="ox-sk"></em></div></div>
    <div class="bar ox"><span>onnxruntime</span><div class="track"><i></i><em id="ox-ox"></em></div></div>
  </div>
  <p class="axis">長條為 log 刻度（不用 log，快的那根短到看不見）</p>
  <div class="verdict" id="ox-verdict"></div>
</div>
</ac-legacy>

<ac-callout type="note">

毫秒數是同一台 CPU 機器上的實測（onnxruntime 1.29、onnx 1.22、100 棵樹深度 8 的 RandomForest），多次量測會在一個範圍內浮動——看倍數，不要看絕對值。GPU 或深度模型的比例完全不同（常見是 1–3 倍）。

</ac-callout>

## 01 · pickle 的三個代價，上線後才會痛

訓練完 `pickle.dumps(rf)` 存檔，是最順手的做法，也是大多數服務上線時的樣子。它有三個代價，在筆記本裡完全感覺不到，一上線就全部浮出來：

<ac-legacy>
<table class="cmp">
  <tr><th>代價</th><th>症狀</th><th>ONNX 怎麼解</th></tr>
  <tr><td>綁 Python</td><td>只有 Python 讀得回來。前端、行動裝置、Java 服務要用，只能再包一層 API</td><td>存的是<b>運算圖</b>不是 Python 物件；C++／Java／C#／JavaScript 都有 onnxruntime</td></tr>
  <tr><td>綁版本</td><td>scikit-learn 1.7 存的檔在 1.4 的機器上可能載不起來，或更糟——不報錯但算錯</td><td>圖裡只有算子與 opset 版本，執行端不需要 scikit-learn</td></tr>
  <tr><td>慢</td><td>每筆預測穿過一長串 Python 函式；單筆延遲以毫秒計</td><td>算子是編譯好的 C++，實測單筆 <b>約 6–7 ms → 0.008 ms</b></td></tr>
</table>
</ac-legacy>

第三點最容易被低估：批次算 500 列的時候均攤下來很便宜，但線上 API 是**一次來一筆**——那時候你付的是「單筆」的價錢，不是「每列」的價錢。實測同一個 RandomForest，500 列一次要 8.7–10.4 ms，**一列也要 5.9–7.1 ms**：幾乎一樣貴，因為時間幾乎全花在跟資料量無關的固定成本上。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/onnx-export/onnx-export_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣ 節：pickle 的三個代價</a>

## 02 · `to_onnx` 只有一行，但那一行裡有三個要點

```python
from skl2onnx import to_onnx

onx = to_onnx(
    rf,                                    # ① 必須是已經 fit 過的模型
    X_train[:1],                           # ② 範例輸入：決定型別（float32）與欄數（12）
    options={id(rf): {"zipmap": False}},   # ③ 機率回 ndarray，不要 list of dict
)
(WORK / "rf.onnx").write_bytes(onx.SerializeToString())
```

<strong>① 已經 fit 過。</strong>拿沒訓練的 estimator 去轉，會得到 `RuntimeError: No known ways to retrieve the number of classes…`。

<strong>② 範例輸入就是對外合約。</strong>轉換器不猜你的資料，它從這一筆讀出「12 個欄位、`float32`」，把形狀**寫死進圖裡**。所以範例的 dtype 就是上線時**必須**用的 dtype。忘了給範例會直接說：`NotImplementedError: Initial types must be specified.`

<strong>③ `zipmap=False` 幾乎每次都要加。</strong>sklearn 分類器的預設會把機率包成「每列一個 `{類別: 機率}` 字典」（那個算子叫 ZipMap），拿到手是 Python 的 list of dict，不能切欄、也不好給別的語言用。關掉之後 `probabilities` 就是乾淨的 `(n, 2)` 陣列。

轉出來以後先看圖的合約與檔案大小（實測輸出）：

```text
轉換耗時: 0.2–0.3 s

--- graph 合約 ---
  input  X                shape=['?', 12]  (elem_type 1 = float32)
  output label            shape=['?']
  output probabilities    shape=['?', 2]
  opset: [('ai.onnx.ml', 1), ('ai.onnx', 22)]
  節點: {'TreeEnsembleClassifier': 1}

--- 檔案大小 ---
  rf.onnx      548 KB
  rf.pkl      1215 KB   → ONNX 是 pickle 的 0.45 倍
```

輸入第一維是動態的（幾列都行），第二維 12 寫死。輸出兩個：`label` 與 `probabilities`。最值得注意的是**整座 100 棵樹的森林在圖裡只有一個節點**——樹的分支條件與葉值全放在那個 `TreeEnsembleClassifier` 算子的屬性裡，所以檔案比 pickle 小一半，執行時也不必在 Python 層走訪 100 次。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/onnx-export/onnx-export_ext.py" target="_blank" rel="noopener">到 notebook 的 2️⃣ 節：三個要點與 graph 合約</a>

## 03 · 換格式，不可以換答案

轉換是「翻譯」，翻譯可能翻錯：不支援的參數被靜靜忽略、機率欄序顛倒、float32 捨入。這種故障**沒有任何錯誤訊息**，只是答案悄悄不一樣了。所以每轉一次就要對一次答案，而且要寫成函式進 CI：

```python
sess = ort.InferenceSession(str(ONNX_PATH), providers=["CPUExecutionProvider"])
IN = sess.get_inputs()[0].name          # 這個模型是 "X"
label, proba = sess.run(None, {IN: X_test})   # None ＝ 所有輸出都要，回來是 list

def assert_same(sk_model, session, in_name, X, atol=1e-5):
    lab, pr = session.run(None, {in_name: X})
    max_diff = float(np.abs(np.asarray(pr) - sk_model.predict_proba(X)).max())
    agree = float((np.asarray(lab) == sk_model.predict(X)).mean())
    return max_diff < atol and agree == 1.0
```

500 列 test set 的實測結果：

```text
機率最大差異 1.91e-07（門檻 1e-05）｜類別一致率 100.0%  → ✅ 通過
第 0 筆：ONNX [0.254004 0.745996]  ｜  sklearn [0.254004 0.745996]
```

`1e-07` 這個量級的差不是 bug，是 **float32 的捨入**——ONNX 圖用 32 位元算，sklearn 內部用 64 位元。對「機率大於 0.5 就判正」完全無關痛癢，但你要知道它存在：閾值卡在 0.500000 附近、或下游要拿機率做精算的話，容許值要自己定。真正該警覺的是**類別不一致**，或誤差跳到 `1e-2` 等級——那就是翻譯出錯了，別上線。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/onnx-export/onnx-export_ext.py" target="_blank" rel="noopener">到 notebook 的 3️⃣ 節：InferenceSession 與 assert_same()</a>

## 04 · 批次快 10 倍上下，單筆快好幾百倍

<ac-legacy>
<table class="cmp">
  <tr><th>情境</th><th>scikit-learn</th><th>onnxruntime</th><th>倍數</th></tr>
  <tr><td>RandomForest · 500 列一次</td><td class="s">8.7–10.4 ms</td><td class="f">0.6–1.2 ms</td><td>9–14×</td></tr>
  <tr><td>RandomForest · 單筆</td><td class="s">5.9–7.1 ms</td><td class="f">0.008–0.012 ms</td><td><b>500–840×</b></td></tr>
  <tr><td>LogisticRegression · 單筆</td><td class="s">0.10–0.25 ms</td><td class="f">0.006–0.012 ms</td><td>16–20×</td></tr>
</table>
</ac-legacy>

<strong>為什麼差這麼多？</strong>兩件事加起來。第一，**Python 物件的開銷**：`rf.predict_proba(一筆)` 要建 numpy 陣列、跑輸入檢查、在 Python 層迴圈走訪 100 棵樹再平均——這些成本跟資料量幾乎無關，所以一列和五百列花的時間差不多，單筆時它們就是**全部**的成本。第二，**編譯好的算子**：onnxruntime 那邊整座森林是一個 C++ 實作的算子，圖在建立 session 時就規劃好了記憶體與執行順序，呼叫一次只是把資料丟進去。

所以請記住這個區別：<strong>加速主要來自「每次呼叫的固定成本」，批次越大越被均攤掉。</strong>LogisticRegression 的倍數小很多，也是同一個道理——它在 sklearn 裡本來就只是一次矩陣乘法，Python 開銷占比沒那麼誇張。<strong>永遠在付單筆價錢的線上 API，才是換 ONNX 收益最大的地方。</strong>

<ac-callout type="note">

notebook 的 6️⃣ 節有一個拉桿：自己選 1–500 列與模型，按一下當場量、當場畫圖。把列數從 1 拉到 500，看那個倍數怎麼一路縮小——這是本課最值得自己跑一次的東西。

</ac-callout>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/onnx-export/onnx-export_ext.py" target="_blank" rel="noopener">到 notebook 的 4️⃣ 與 6️⃣ 節：延遲對照與互動量測</a>

## 05 · 存進 MLflow、包成函式、守住合約

`.onnx` 是一個檔案，但別讓它變成「某台機器上的孤兒檔案」——跟訓練它的那個 run 綁在一起，三個月後才有人說得出線上跑的是誰：

```python
with mlflow.start_run(run_name="rf-onnx") as run:
    mlflow.log_params({"n_estimators": 100, "max_depth": 8, "runtime": "onnxruntime"})
    info = mlflow.onnx.log_model(onx, name="model_onnx")   # → models:/m-0abcaa0c…

def predict_proba_onnx(session, in_name, rows):
    X = np.asarray(rows, dtype=np.float32)      # 型別合約：一律轉 float32
    if X.ndim == 1:
        X = X.reshape(1, -1)                    # 形狀合約：單筆也要是二維
    return np.asarray(session.run(None, {in_name: X})[1])[:, 1]
```

這個函式短得有點可疑，但那兩行防呆正是把三種最常見的上線錯誤擋在門外。ONNX 的合約很硬，違反了會**當場報錯**——這是好消息，因為 pickle 的 sklearn 模型在同樣情況下常常照算不誤，算出一個沒有意義的機率，沒有人會發現。三種實測錯誤原文：

```text
[餵 float64]  InvalidArgument: [ONNXRuntimeError] : 2 : INVALID_ARGUMENT :
  Unexpected input data type. Actual: (tensor(double)) , expected: (tensor(float))

[少一欄]      InvalidArgument: [ONNXRuntimeError] : 2 : INVALID_ARGUMENT :
  Got invalid dimensions for input: X for the following indices
   index: 1 Got: 11 Expected: 12

[忘了 reshape] InvalidArgument: [ONNXRuntimeError] : 2 : INVALID_ARGUMENT :
  Invalid rank for input: X Got: 1 Expected: 2
```

<strong>接上線的三條路，都用同一個檔：</strong>把上一課 FastAPI 的 `model.predict` 換成 `predict_proba_onnx`（`InferenceSession` 在服務啟動時建立一次，跟「模型載一次」同一個原則）；或把檔案交給 C++／Java／C# 的 onnxruntime，模型不再需要一台 Python 伺服器才能存在；或用 `onnxruntime-web` 直接在使用者的瀏覽器裡跑這張圖，資料完全不離開裝置。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/onnx-export/onnx-export_ext.py" target="_blank" rel="noopener">到 notebook 的 5️⃣ 節：MLflow、推論函式與合約錯誤</a>

## 06 · 三個判斷：倍數小算不算壞、一個節點對不對、推論函式選哪種

把前面幾節放在一起用一次：下面三件各是一件請人做完、交回來給你看的事。三件其實是同一個判斷——交回來的那個數字或測試，碰不碰得到你真正要問的事。倍數大小要看一次送幾列，說不出轉得對不對；節點數和檔案大小說不出答案一不一樣；test set 碰不到線上一次一筆的請求。每一件都改改看輸入，找出結論什麼時候翻過來。

<ac-widget src="./widgets/ox-bench.js" title="驗收台：改改看輸入，看結論什麼時候翻過來" height="900">

（互動載入不了時的文字版。三件交回來的東西都是假設的情況，判準照第 01–05 節的說明。）

- **倍數小算不算壞**：交回來說 LogisticRegression 單筆只快約 18 倍，RandomForest 快了幾百倍，是不是轉壞了？用開頭互動的同一組實測算倍數：RandomForest 一次 1 列約 600 倍、10 列約 123 倍、100 列約 34 倍、500 列約 11 倍；LogisticRegression 1 列約 18 倍、10 列約 19 倍、100 列約 15 倍、500 列約 9 倍。RandomForest 一次送 500 列時，倍數也比 LogisticRegression 單筆還小：固定成本被均攤掉了（第 04 節）。倍數說的是「能省多少」，不是「轉得對不對」；轉得對不對，另外看第 03 節的答案比對。
- **一個節點對不對**：交回來附上「1 個 TreeEnsembleClassifier 節點、548 KB」。一個節點是正常的（第 02 節），可是節點數、檔案大小、轉換時沒有錯誤訊息，說明的都只是「怎麼存」或「轉換跑完了」；只有同一批資料的答案比對（機率最大差異 1.91e-07、類別一致率 100%）說得出答案一樣。容許值設得比 1.91e-07 還嚴（例如 1e-07）時比對會沒過，但類別一致率照樣 100%：第 03 節說這個量級是 float32 的捨入，不是翻譯出錯。
- **推論函式選哪種**：甲收到什麼就直接送進模型；乙是第 05 節那個先一律轉 float32、單筆整理成二維的函式。拿 test set（一次 500 列、float32、12 欄）測，兩種都回傳機率，分不出來。改成一次一筆，甲當場報錯「Invalid rank」；改成 float64，甲當場報錯「Unexpected input data type」，乙都照樣回傳機率。改成少一欄，兩種都當場報錯：乙的兩行防呆只管型別和形狀。所以選乙，並請他拿一筆資料、拿 float64 的資料各再測一次。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/onnx-export/onnx-export_ext.py" target="_blank" rel="noopener">到 notebook 末節的三個延伸挑戰（附參考解答）</a>

## 07 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "兩個服務都吃同一個 RandomForest：A 是即時反詐 API，每次一筆、延遲要求 20 ms；B 是每天半夜把 200 萬列跑完的批次評分，跑 40 分鐘。團隊只有時間改一個。先改哪個、為什麼？",
   "options": [
    "先改 B，因為 200 萬列的總時間最長，省下來的機器成本最多",
    "兩個都改，反正是同一個 `.onnx` 檔，一次做完",
    "先改 A：單筆場景的加速實測 500–840 倍，批次 500 列只有 9–14 倍",
    "先改 A，因為批次任務不能用 ONNX，只有線上 API 可以"
   ],
   "answer": 2,
   "explain": "ONNX 省下的主要是「每次呼叫的固定成本」——建陣列、輸入檢查、Python 層走訪 100 棵樹。這些成本跟資料量幾乎無關，所以批次時被均攤到幾乎看不見（實測 500 列只快 9–14 倍），單筆時卻是全部的成本（實測約 6–7 ms → 0.008 ms，500–840 倍）。A 的直覺不對：批次 40 分鐘裡真正花在 `predict` 的往往只是一小段，讀寫資料才是大頭，而且就算全部是推論，倍數也小一個數量級；B 在時間有限的前提下不是「選一個」的答案，而且 A 每快一毫秒都直接影響使用者；D 是錯的，批次一樣可以用 ONNX，只是收益小得多。"
  },
  {
   "type": "single",
   "q": "模型轉換與本機測試都過了。接上線上服務後，每一筆請求都回 500，日誌裡是這一段。最直接的修法是？",
   "options": [
    "模型轉壞了，重跑一次 `to_onnx` 並加上 `target_opset`",
    "pandas 預設是 float64：推論函式裡固定寫 `np.asarray(rows, dtype=np.float32)`",
    "輸入名稱寫死成 `\"X\"` 不對，改用 `sess.get_inputs()[0].name`",
    "onnxruntime 版本比轉換時舊，升級 onnxruntime 就好"
   ],
   "answer": 1,
   "code": "rows = df[FEATURES].values          # df 從 JSON 建出來的 DataFrame\nsess.run(None, {\"X\": rows})\n\nonnxruntime.capi.onnxruntime_pybind11_state.InvalidArgument:\n[ONNXRuntimeError] : 2 : INVALID_ARGUMENT : Unexpected input data type.\nActual: (tensor(double)) , expected: (tensor(float))",
   "explain": "錯誤把兩邊都講明了：收到的是 `double`（float64），圖要的是 `float`（float32）。而圖之所以要 float32，是因為當初 `to_onnx` 的範例輸入就是 float32——那一筆範例把型別寫死成合約了。pandas 的 `.values` 預設給 float64，本機測試沒炸多半是因為當時直接餵訓練用的 float32 陣列。修法就是在推論函式的入口統一轉型。A 沒有根據，opset 跟 dtype 是兩回事；C 是好習慣但症狀不符——名稱錯會得到 `Required inputs (['X']) are missing from input feed`；D 版本不合會在 `InferenceSession` 建立時就失敗，不會等到 `run`。"
  },
  {
   "type": "single",
   "q": "同事照著文件轉了模型，要取正類機率時炸了。他堅持「形狀我印過，就是 (n, 2)」。最可能的原因是？",
   "options": [
    "`sess.run` 的輸出順序不固定，`[1]` 這次拿到的是 label",
    "`X_test` 只有一列，要先 `reshape(1, -1)` 才會是二維",
    "RandomForest 是多分類器，機率要用 `sess.run` 的第三個輸出",
    "轉換時少了 `options={id(rf): {\"zipmap\": False}}`，機率回的是 list of dict 不是 ndarray"
   ],
   "answer": 3,
   "code": "onx = to_onnx(rf, X_train[:1])                # 轉換這一行\nproba = np.asarray(sess.run(None, {IN: X_test})[1])[:, 1]\n\nIndexError: too many indices for array: array is 1-dimensional, but 2 were indexed\n# 印出來看：sess.get_outputs() → ['output_label', 'output_probability']\n#           probabilities[0]  → {0: 0.2540045380592346, 1: 0.7459954619407654}",
   "explain": "兩個線索直接指向 ZipMap：輸出名稱是 `output_label`／`output_probability`（關掉 zipmap 之後會是 `label`／`probabilities`），而 `probabilities[0]` 印出來是一個 `{類別: 機率}` 字典。sklearn 分類器轉 ONNX 的預設行為就是加上 ZipMap 算子，把每列的機率包成字典；`np.asarray` 一個 list of dict 得到的是一維的 object 陣列，所以切第二維才會炸。他印過的 (n, 2) 是 sklearn 那邊的形狀，不是 ONNX 這邊的。A 是誤解，輸出順序就是 graph outputs 的順序、固定不變；B 症狀不符，錯的是機率陣列不是輸入；C 這是二分類，而且輸出只有兩個。"
  },
  {
   "type": "single",
   "q": "重訓的模型要換到線上。CI 只跑得動一件事，你要讓它抓住「ONNX 轉換出錯」這種故障。加哪一步最有效？",
   "options": [
    "拿同一批資料同時跑 sklearn 與 onnxruntime，比對機率最大差異與類別一致率（`assert_same()`）",
    "跑 `onnx.checker.check_model()`，通過就代表轉換正確",
    "確認 `.onnx` 的檔案大小跟上一版差不多，差太多就擋下來",
    "用 onnxruntime 重算一次 AUC，跟訓練時記錄的指標比對"
   ],
   "answer": 0,
   "explain": "轉換出錯最可怕的形態是**安靜的**：不支援的參數被忽略、機率欄序顛倒、某個算子行為有細微差異——全都不會拋例外，只是答案變了。唯一抓得到的方法就是拿同一批輸入跑兩邊、逐筆比對輸出。實測的通過長相是機率最大差異 1.9e-07（float32 捨入）、類別一致率 100%；一旦類別不一致、或誤差跳到 1e-2 等級，就是翻譯真的出錯了。B 只驗「這張圖結構合法」，一張結構完全合法的圖照樣可以算出錯的答案；C 檔案大小跟正確性沒有因果關係，重訓後樹的深度不同大小本來就會變；D 方向對但太鈍——AUC 是排序指標，機率整體偏移或少數幾筆算錯，AUC 可能完全看不出來，而且它混淆了「模型品質」與「轉換正確性」這兩件事。"
  }
 ]
}
</script>
</ac-quiz>

## 接下來

- 回主線：[第 1 課：MLflow Tracking——把每次實驗記下來](../mlflow-tracking/)
