---
title: "ML 測試：用 pytest 幫模型寫行為測試"
summary: "AUC 0.968 不是驗收。合約、表現、切片、不變性、方向性、黃金樣本十條測試 0.2 秒跑完；換上淺樹或打亂標籤的壞模型，各紅六條但紅的不同組——測試就是把 code review 的直覺自動化，exit code 當註冊閘門。"
legacy_lab:
  path: content/mlops/ml-testing/ml-testing_ext.py
  kind: external
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 mlops/ml-testing（tag legacy-2026-12-10）轉換而來。 -->

「這一版 AUC 0.968，比上一版好，可以上線了嗎？」——大多數團隊的模型驗收就停在這一句。但那個數字測不到：加一點雜訊預測會不會翻掉、哪一群客戶特別不準、把某個特徵推高機率是不是往**反方向**跑、少送一欄會炸還是默默算錯。這一課把那些「我相信模型應該怎樣」寫成 10 條會自己跑的斷言。先挑一個模型，看同一套測試怎麼判它——

<ac-legacy>
<div class="hero-demo" id="mt-panel">
  <div class="ctl">
    <span class="lbl">要測哪一版</span>
    <button type="button" data-m="champion">champion</button>
    <button type="button" data-m="shallow" class="on">shallow（深度 1）</button>
    <button type="button" data-m="shuffled">shuffled（標籤打亂）</button>
  </div>
  <div id="mt-list"></div>
  <div class="foot">
    <span class="code bad" id="mt-code">exit 1</span>
    <span class="verdict bad" id="mt-verdict">不會註冊</span>
  </div>
</div>
</ac-legacy>

<ac-callout type="note">

每一條的判定、每一句 `E AssertionError` 都是 notebook 跑同一份測試檔的實測輸出（pytest 9.1.1、scikit-learn 1.9）；點紅色那條的「看訊息」就是 pytest 印出來的原文。

</ac-callout>

## 01 · 軟體有單元測試，模型呢？

寫程式的人不會說「這支程式我跑過一次沒噴錯，可以上線了」——他們寫測試。測試不是為了證明程式對，而是**把「我相信它應該怎樣」寫成會自動跑的斷言**：以後任何人改任何一行，這些信念都被重新檢查一次。模型完全一樣，只是「應該怎樣」的內容不同。

<ac-legacy>
<div class="tw"><table class="cmp">
  <tr><th></th><th>軟體單元測試</th><th>模型行為測試</th></tr>
  <tr><td>測什麼</td><td>函式的輸入 → 輸出</td><td>模型的輸入 → 預測</td></tr>
  <tr><td>誰會讓它變</td><td>有人改了程式碼</td><td>有人<b>重訓</b>了模型（換資料也算）</td></tr>
  <tr><td>通過的意思</td><td>這些行為還在</td><td>這些信念還成立</td></tr>
  <tr><td>沒過怎麼辦</td><td>不准 merge</td><td><b>不准註冊、不准晉升 champion</b></td></tr>
</table></div>
</ac-legacy>

ML 的測試金字塔跟軟體同一個形狀，只是每一層換了主角：底層是**資料測試**（第 9 課的 pandera 合約，壞資料進不了管線）、中層是**模型行為測試**（本課）、上層是**管線／整合測試**（第 5 課，訓練→評估→閘門→註冊真的跑得完）。第 5 課那個 `quality_gate` 是「一個數字的門檻」；這一課把它擴成一整套 10 條測試。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/ml-testing/ml-testing_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣ 節：準備 champion 與兩個壞模型</a>

## 02 · 第一組：介面沒變

```python
def test_output_shape_and_range(model, X):
    p = model.predict_proba(X)
    assert p.shape == (len(X), 2), f"形狀是 {p.shape}，期待 {(len(X), 2)}"
    assert ((p >= 0) & (p <= 1)).all(), "有機率跑出 [0, 1] 之外"
    assert np.allclose(p.sum(axis=1), 1.0), "每列兩個機率相加不等於 1"

def test_missing_column_raises(model, X):
    with pytest.raises(ValueError, match="feature names"):   # 少一欄要「炸」，不是默默算
        model.predict(X.drop(columns="f11"))
```

最基本、也最常被跳過的一組：形狀與範圍、少一欄要炸、同樣輸入跑兩次要一樣。第二條特別值得說——**吵鬧的失敗永遠好過安靜的錯誤**。如果模型少一欄還能算出答案，那答案一定是錯的，而且沒有人會發現。sklearn 對欄位很嚴格，實測三種破壞都會拋 `ValueError`，但訊息不一樣：

```text
少一欄  → ValueError: The feature names should match those that were passed during fit.
          Feature names seen at fit time, yet now missing:
          - f11
多一欄  → Feature names unseen at fit time:
          - extra
順序不同 → Feature names must be in the same order as they were in fit.
```

所以 `pytest.raises` 一定要加 `match=`，不然任何一種 `ValueError`（包括你自己寫錯測試造成的）都算它過。

### 這跟第 2 課的 signature 是什麼關係？

<ac-legacy>
<div class="tw"><table class="cmp">
  <tr><th></th><th>signature（第 2 課）</th><th>合約測試（本課）</th></tr>
  <tr><td>誰寫的</td><td>MLflow 在 <span class="kbd">log_model</span> 時自動推論</td><td>你自己決定要承諾什麼</td></tr>
  <tr><td>管什麼</td><td>欄位名稱與型別</td><td>任何介面性質：範圍、決定性、要不要炸</td></tr>
  <tr><td>什麼時候擋</td><td>呼叫模型的當下</td><td><b>重訓完、還沒註冊之前</b></td></tr>
</table></div>
</ac-legacy>

<strong>一句話：signature 是自動的合約，測試是你額外的承諾。</strong>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/ml-testing/ml-testing_ext.py" target="_blank" rel="noopener">到 notebook 的 2️⃣ 節：三條合約測試與 conftest.py</a>

## 03 · 第二組：把品質閘寫成一組測試

```python
def test_min_auc(model, X, y):                       # ① 夠不夠好
    auc = roc_auc_score(y, model.predict_proba(X)[:, 1])
    assert auc >= 0.95, f"AUC {auc:.4f} 低於上線門檻 0.95"

def test_no_regression_vs_baseline(model, X, y):     # ② 有沒有退步
    prev = json.loads((HERE / "baseline.json").read_text())
    acc = accuracy_score(y, model.predict(X))
    assert acc >= prev["accuracy"] - 0.02, ...

def test_slice_not_much_worse(model, X, y):          # ③ 有沒有哪一群特別慘
    mask = (X["f3"] > 1).to_numpy()
    assert accuracy_score(y[mask], model.predict(X[mask])) >= overall - 0.05, ...
```

第二條比第一條重要得多。<strong>絕對門檻只保證「不會爛到不能用」</strong>，但真正常見的事故是「這一版比上一版差一點，卻因為還在門檻之上而被放行」——連續三次各退 1%，半年後你換了一個明顯更差的模型，而且每一次都合規。

第三條最容易被忽略、也最容易上新聞。<strong>整體 accuracy 是平均數，平均數會把某一群人的災難藏起來。</strong>門檻要**先實測再寫**：把測試集切成幾群，看誰跟整體差最多。這份資料實測——

<ac-legacy>
<div class="tw"><table class="cmp">
  <tr><th>切片</th><th>客戶數</th><th>champion 的 accuracy</th><th>跟整體 0.9160 的落差</th></tr>
  <tr><td><span class="kbd">f1 &gt; 1</span></td><td>258</td><td>0.8837</td><td class="f">低 0.0323（最慘的一群）</td></tr>
  <tr><td><span class="kbd">f0 &lt; -1</span></td><td>270</td><td>0.9000</td><td>低 0.0160</td></tr>
  <tr><td><span class="kbd">f3 &gt; 1</span></td><td>208</td><td>0.9038</td><td>低 0.0122</td></tr>
  <tr><td><span class="kbd">f0 &gt; 1</span></td><td>64</td><td>0.9844</td><td class="p">高 0.0684（最好的一群）</td></tr>
</table></div>
</ac-legacy>

切片要挑「**你會被追究責任**」的那些群：不同地區、不同方案、新客戶 vs 老客戶、樣本最少的那一群。門檻通常比整體寬鬆（子群樣本少、波動大），但**必須有**——沒有它，你永遠不知道自己的平均數是誰在扛。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/ml-testing/ml-testing_ext.py" target="_blank" rel="noopener">到 notebook 的 3️⃣ 節：三條表現測試與切片實測</a>

## 04 · 第三組：CheckList 的三件事

2020 年 Ribeiro 等人的論文《Beyond Accuracy: Behavioral Testing of NLP Models with CheckList》提出一組到今天還在用的分類。原本講 NLP，換個主角完全成立：

<ac-legacy>
<div class="tw"><table class="cmp">
  <tr><th>類型</th><th>白話</th><th>這份資料的寫法</th></tr>
  <tr><td class="g3">不變性 invariance</td><td>改了<b>不該影響結果</b>的東西，預測就不該變</td><td>每欄加 <span class="kbd">sigma=0.01</span> 的雜訊，98% 的預測要不變（champion 實測 0.9980）</td></tr>
  <tr><td class="g3">方向性 directional</td><td>改了<b>該往某方向影響</b>的東西，預測要往那個方向動</td><td><span class="kbd">f2</span> 調高 → 流失機率上升；<span class="kbd">f3</span> 調高 → 下降</td></tr>
  <tr><td class="g3">最低功能 minimum functionality</td><td>幾筆「連新人都不會答錯」的樣本，一定要對</td><td>14 位教科書等級的流失客戶，機率不得低於 0.70</td></tr>
</table></div>
</ac-legacy>

### 方向性：先看曲線，再寫斷言

「`f2` 調高，流失機率應該上升」這句話從哪來？<strong>不能用猜的。</strong>做法是畫**部分依賴**：把整欄換成訓練分佈的 P05/P25/P50/P75/P95，看平均預測機率怎麼走。實測：

<ac-legacy>
<div class="tw"><table class="cmp">
  <tr><th>模型</th><th>f2 的曲線（P05 → P95）</th><th>總變化</th><th>判定</th></tr>
  <tr><td>champion</td><td>0.141 → 0.197 → 0.553 → 0.716 → 0.751</td><td>+0.610</td><td class="p">單調上升、幅度夠</td></tr>
  <tr><td>shallow</td><td>0.414 → 0.414 → 0.530 → 0.537 → 0.537</td><td>+0.122</td><td class="f">方向對，但幾乎沒反應</td></tr>
  <tr><td>shuffled</td><td>0.484 → 0.490 → 0.478 → 0.490 → 0.501</td><td>+0.017</td><td class="f">上上下下，中途反轉</td></tr>
</table></div>
</ac-legacy>

```python
@pytest.mark.parametrize("col,sign", [("f2", +1), ("f3", -1)])
def test_directional(model, X, col, sign):
    grid = json.loads((HERE / "quantiles.json").read_text())[col]
    curve = np.array([model.predict_proba(X.assign(**{col: q})[X.columns])[:, 1].mean() for q in grid])
    monotone = bool((np.diff(curve) * sign >= 0).all())
    assert monotone, f"{col} 往預期方向動時，機率中途反轉：{curve.round(3)}"     # 抓 shuffled
    move = float((curve[-1] - curve[0]) * sign)
    assert move >= 0.20, f"{col} 從 P05 拉到 P95，流失機率只動了 {move:.3f}"    # 抓 shallow
```

**兩個斷言缺一不可**：只檢查方向，抓不到「方向沒錯但根本沒反應」的 shallow；只檢查幅度，抓不到「總量有動但中途亂走」的 shuffled。

### 黃金樣本：用領域規則挑，不要用模型挑

最低功能測試最像人工驗收：挑幾筆「一定要對」的樣本，每次重訓都問一次。**挑法決定了它有沒有用**——如果拿「模型最有把握的那幾筆」當黃金樣本，那測試只是讓模型同意自己，永遠會過。這一課用領域規則挑：**真的流失了，而且兩個主訊號都站在同一邊**（`f2` 在 P80 以上、`f3` 在 P20 以下）——實測挑出 14 位典型流失客戶、11 位典型續約客戶。門檻不是「分類對就好」：機率不得低於 0.70，因為一個把所有人都猜 0.51 的模型分類全對，但它其實什麼都不知道。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/ml-testing/ml-testing_ext.py" target="_blank" rel="noopener">到 notebook 的 4️⃣ 節：部分依賴曲線圖與三條行為測試</a>

## 05 · 一套從來沒紅過的測試，你不知道它會不會紅

綠燈很好看，但沒有意義——除非你看過它紅。把 `MODEL_UNDER_TEST` 換成兩個故意做壞的模型：**shallow**（深度 1 的樹，有點笨但正常，AUC 0.8903）與 **shuffled**（訓練前把標籤打亂，看起來正常但完全沒學到東西，AUC 0.4637）。兩個都是 6 條紅、4 條綠——**但紅的不是同一組**：

<ac-legacy>
<div class="tw"><table class="cmp">
  <tr><th>測試</th><th>shallow</th><th>shuffled</th><th>為什麼</th></tr>
  <tr><td class="g1">三條合約測試</td><td class="p">通過</td><td class="p">通過</td><td><b>合約測試抓不到爛模型</b>——介面對不代表答案對</td></tr>
  <tr><td class="g2">test_min_auc</td><td class="f">失敗</td><td class="f">失敗</td><td>0.8903 / 0.4637 都低於 0.95</td></tr>
  <tr><td class="g2">test_no_regression</td><td class="f">失敗</td><td class="f">失敗</td><td>比上一版 logreg 的 0.8820 退步太多</td></tr>
  <tr><td class="g2">test_slice_not_much_worse</td><td class="f">失敗</td><td class="p">通過</td><td>shuffled <b>對每一群都一樣爛</b>，切片跟整體沒有落差</td></tr>
  <tr><td class="g3">test_invariance_to_noise</td><td class="p">通過</td><td class="f">失敗</td><td>shallow 幾乎不隨輸入變（一致率 <b>1.0000</b>），shuffled 的決策邊界是噪音（0.9740）</td></tr>
  <tr><td class="g3">test_directional ×2</td><td class="f">失敗（幅度不足）</td><td class="f">失敗（中途反轉）</td><td>同一條測試，兩種不同的失敗訊息</td></tr>
  <tr><td class="g3">test_golden_samples</td><td class="f">失敗</td><td class="f">失敗</td><td>兩個都對「教科書客戶」沒有把握（0.4569 / 0.4005）</td></tr>
</table></div>
</ac-legacy>

這張表就是本課最重要的一句話：<strong>沒有任何一種測試能單獨守住模型。</strong>合約測試放過了兩個垃圾模型；切片測試放過了 shuffled；不變性測試放過了 shallow，還給了它**滿分**——一個什麼都不學的模型，本來就最「穩定」。要靠**一整組彼此互補的測試**，才會在不同的故障模式下各自亮紅燈。

換個說法：<strong>測試就是把 code review 的直覺自動化。</strong>資深同事看模型時腦子裡跑的就是這幾條——「這數字比上一版好嗎」「哪一群比較差」「把這個特徵推高會怎樣」「我隨手挑幾個案例看看」。寫成 pytest 之後，這些直覺就不再依賴那位同事今天有沒有空。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/ml-testing/ml-testing_ext.py" target="_blank" rel="noopener">到 notebook 的 5️⃣–6️⃣ 節：10 條全綠，再換兩個壞模型撞一次</a>

## 06 · exit code 就是那道閘門

測試寫完只是一半，它要**擋得住東西**才算上線。pytest 的 exit code 實測有四種你會遇到：

<ac-legacy>
<div class="tw"><table class="cmp">
  <tr><th>code</th><th>意思</th><th>什麼時候出現</th></tr>
  <tr><td class="p">0</td><td>全部通過</td><td>正常</td></tr>
  <tr><td class="f">1</td><td>有測試失敗</td><td>你希望它擋下來的那種</td></tr>
  <tr><td class="f">2</td><td>收集階段就出錯、直接中斷</td><td><span class="kbd">parametrize</span> 的參數對不上、import 失敗</td></tr>
  <tr><td class="f">5</td><td><b>一條測試都沒跑到</b></td><td>檔名沒有 <span class="kbd">test_</span> 前綴、<span class="kbd">-k</span> 打錯字</td></tr>
</table></div>
</ac-legacy>

<strong>5 是最危險的一個。</strong>CI 腳本如果寫「失敗＝回傳 1」來判斷，那「一條都沒跑」會被當成成功放行——判準一律寫「不等於 0」。實測掃一個只有 `checks_model.py` 的資料夾，pytest 回的是 `no tests ran in 0.00s` 加 exit code 5；`-k` 打錯字則是 `2 deselected`，一樣 exit 5。

### 選測試：-k 與 mark

```bash
pytest -q -k "directional or golden"    # 名字比對，只跑幾條
pytest -q -m "not slow"                 # 依 mark 過濾，跳過慢的（要在 pytest.ini 註冊 slow）
pytest -q --collect-only                # 只列出會跑哪些，不執行
pytest -q --tb=line                     # 每個失敗只印一行（CI log 最好讀）
```

慢的測試（例如「用完整資料重訓一次再比較」）掛 `@pytest.mark.slow`，平常 PR 只跑快的、每晚跑全部。mark 沒在 `pytest.ini` 註冊時，打錯字只會得到一行 `PytestUnknownMarkWarning: Unknown pytest.mark.slwo - is this a typo?`——而且**測試照跑、照過**，你不會發現自己少跑了東西。

### 接進 CI：測試綠了才准註冊

```yaml
name: model-tests
on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: astral-sh/setup-uv@v5
      - name: 跑模型測試（慢的留給夜間排程）
        env:
          MODEL_UNDER_TEST: candidate
        run: uv run pytest tests/ -q --tb=short -m "not slow"
      - name: 只有全綠才註冊並移動 champion alias
        run: uv run python scripts/promote.py
```

GitHub Actions 的預設行為就是「前一步非 0 就中斷」，所以不用自己寫判斷——`pytest` 的 exit code 直接變成閘門。這跟第 5 課 Dagster 的 `@asset_check(blocking=True)` 是同一件事的兩種寫法：**一個在管線裡擋、一個在 CI 裡擋，通常兩個都要有**（管線擋排程重訓，CI 擋人為改動）。

### 測試結果要跟著 run 走

```python
mlflow.log_metric("tests_passed", 4)
mlflow.log_metric("tests_failed", 6)
mlflow.set_tag("tests_green", "False")
mlflow.log_dict({"exit_code": 1, "failed": ["test_min_auc", "test_golden_samples", ...]},
                "tests/summary.json")
```

通過與否跟 AUC 一樣，是這一版模型的性質。寫進 run 之後，半年後有人問「上線那一版當時測試過了嗎、哪幾條沒過」，答案在 Registry 裡，不在誰的記憶裡。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/ml-testing/ml-testing_ext.py" target="_blank" rel="noopener">到 notebook 的 7️⃣–8️⃣ 節：exit code、-k、MLflow，與可以自己按的測試面板</a>

## 07 · 補充系列走完了

這是 MLOps 補充系列的最後一堂。主線五課（第 1–5 課）把訓練變成有紀錄、有版本、會自動跑、有品質閘的東西；補充八課各補上一塊：

<ac-legacy>
<div class="tw"><table class="cmp">
  <tr><th></th><th>課</th><th>一句話</th></tr>
  <tr><td class="lv">補充 A</td><td><a href="../model-serving/">模型上線</a></td><td>批次評分、自包 FastAPI、<span class="kbd">mlflow models serve</span>：模型要被「用」才叫上線</td></tr>
  <tr><td class="lv">補充 B</td><td><a href="../model-monitoring/">模型監控</a></td><td>PSI／KS 看資料漂移、預測漂移是最省事的早期警報</td></tr>
  <tr><td class="lv">補充 C</td><td><a href="../optuna-hpo/">Optuna 調參</a></td><td>超參數搜尋自己跑，價值在「掃不完的空間」</td></tr>
  <tr><td class="lv">補充 D</td><td><a href="../data-validation/">資料驗證</a></td><td>pandera 合約：把安靜的錯誤變成吵鬧的錯誤</td></tr>
  <tr><td class="lv">補充 E</td><td><a href="../mlflow-tracing/">MLflow Tracing</a></td><td>LLM 應用的每一步都留下 span，出事看得到中間</td></tr>
  <tr><td class="lv">補充 F</td><td><a href="../feature-store/">Feast 特徵倉</a></td><td>訓練與上線用同一份特徵，point-in-time join 防穿越</td></tr>
  <tr><td class="lv">補充 G</td><td><a href="../dvc-basics/">DVC 資料版控</a></td><td>資料與模型也要有 git：內容定址、<span class="kbd">repro</span> 只重跑改過的</td></tr>
  <tr><td class="lv">補充 H</td><td><b>ML 測試</b>（本課）</td><td>把「模型應該怎樣」寫成 10 條 pytest，exit code 就是閘門</td></tr>
</table></div>
</ac-legacy>

八堂課合起來是同一句話：<strong>讓「這個模型可以上線」變成一件有人能檢查、機器能重跑的事。</strong>

## 08 · 組一套測試、接上閘門：看誰會被放行

把前面幾節放在一起用一次。先準備一條**新加的測試**：平均預測機率跟實際流失的比率，差不能超過 0.05。照實驗場 notebook 末節的參考解答，這條對 champion、shallow、shuffled 三個模型全都放行：shuffled 什麼都沒學到，給的機率平均起來接近一半，這份資料實際流失的比率也接近一半。所以只在 champion 上看到它綠，還不能接受；要換上壞模型，看到它會紅才算數（第 05 節）。

另外一件事放不進下面的模擬，先用一句話講完：切片測試擴成好幾群時，一群寫一條、名字帶著群名。這樣紅的時候，報告直接說出是哪一群出事。寫成一條、依序檢查好幾群的，第一群失敗就停，後面幾群根本沒被檢查。

下面分兩塊。上面那塊自己勾要放哪幾種測試、調不變性的門檻，看三個模型各被哪幾條擋下；下面那塊把這套測試接成註冊前的閘門，換規則、打開「找不到測試」「跑到一半就中斷」兩個開關，看模型最後有沒有被註冊。

<ac-widget src="./widgets/suite-bench.js" title="測試組合台：勾哪幾種、門檻多嚴、閘門怎麼判" height="1400">

（互動載入不了時的文字版。這是簡化的示意，不是實測：每條測試在三個模型上是紅是綠，照第 05 節那張表；不變的比例照第 04、05 節；閘門照第 06 節。）

- **組一套測試**：七種全勾時，shallow 紅 6 條、shuffled 紅 6 條，兩個都擋下，champion 全綠。擋 shallow 的是 AUC 門檻、不比上一版退步、切片、方向性、黃金樣本；擋 shuffled 的是 AUC 門檻、不比上一版退步、不變性、方向性、黃金樣本，不是同一組。只留合約、不變性，shallow 就混過去；只留合約、切片，shuffled 就混過去。只留新加的那條，三個都放行。
- **不變性的門檻**：不變的比例 champion 0.9980、shallow 1.0000、shuffled 0.9740。門檻 0.980 時只擋 shuffled；拉到 1.000，champion 和 shuffled 都被擋，shallow 照樣過。門檻越嚴，越不隨輸入變的模型越佔便宜。
- **接成閘門**：交 shallow、有測試失敗時，「有失敗才擋」和「只有全部跑完且全過才放行」都擋得下來，分不出好壞。測試的檔名沒照規矩取（一條都沒跑到），或測試程式寫壞了（跑到一半就中斷），都沒有任何一條顯示失敗：「有失敗才擋」會放行，沒被檢查過的模型就被註冊了；「只有全部跑完且全過才放行」會擋下。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/ml-testing/ml-testing_ext.py" target="_blank" rel="noopener">到 notebook 末節的三個延伸挑戰（附參考解答）</a>

## 09 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "新版模型整體 accuracy 從 0.912 升到 0.916，順利通過「AUC ≥ 0.95」的閘門上線。兩週後客服反映：某個方案的客戶被大量誤判。你要在測試裡加什麼，讓下次不會再發生？",
   "options": [
    "把 AUC 門檻從 0.95 提高到 0.97，標準嚴一點就不會出事",
    "加一條不變性測試：對那些客戶的特徵加雜訊，確認預測不會亂跳",
    "加切片測試：把測試集依方案切群，每一群的 accuracy 不得比整體低超過某個幅度，並讓測試名字帶上群名",
    "加一條 `test_no_regression`，確認新版不比上一版差"
   ],
   "answer": 2,
   "explain": "症狀是「**整體變好、某一群變壞**」——這是平均數把子群災難藏起來的典型樣子，只有切片測試看得到。實測這份資料就有這種落差：整體 0.9160，但 `f1>1` 那 258 位客戶只有 0.8837（低 0.0323），而 `f0>1` 那群反而有 0.9844。切片門檻通常比整體寬鬆（子群樣本少、波動大），重點是**要有**，而且用 `parametrize` 讓測試名字帶上群名，報告才會直接說出是哪一群出事。A 把門檻拉高只是讓整體平均更難過關，子群落差照樣看不見（一個 AUC 0.98 但對某群特別差的模型仍然過關）；B 不變性測的是「對雜訊穩不穩」，跟「某群特別不準」是兩件事——實測連什麼都沒學到的模型都能拿到 0.974 的一致率；D 是好測試但也只比整體數字，這一版整體確實變好了，它會是綠的。"
  },
  {
   "type": "single",
   "q": "同事把模型測試接上 CI，之後每次都是綠燈、非常快。你手動跑了一次，看到下面的輸出。發生了什麼、怎麼修？",
   "options": [
    "測試檔裡的 `assert` 全被 `@pytest.mark.skip` 標掉了，拿掉標記即可",
    "一條測試都沒被收集到（檔名或函式名沒有 `test_` 前綴）——改名，並且把 CI 的成功判準改成「exit code 等於 0」而不是「不等於 1」",
    "`conftest.py` 的 fixture 壞了，pytest 靜靜跳過所有測試，修 fixture 就好",
    "缺 `pytest.ini`，pytest 找不到 rootdir 所以不跑，補一個設定檔即可"
   ],
   "answer": 1,
   "code": "$ pytest -q tests/\nno tests ran in 0.00s\n$ echo $?\n5",
   "explain": "`no tests ran` ＋ exit code **5** 是 pytest 專門用來說「我一條都沒收集到」的組合。最常見的原因是命名：掃資料夾時 pytest 只收 `test_*.py`，一個叫 `checks_model.py` 的檔案會被完全忽略（實測就是這個輸出）；函式名沒有 `test_` 前綴也一樣，而且那種更陰險——檔案裡其他測試照跑照過，你只是少跑了幾條。**但真正要修的是 CI 的判準**：很多腳本寫「exit code 是 1 就算失敗」，於是 5 被當成成功，綠燈連續好幾個月都是假的。判準一律寫「不等於 0」。A 若真被 skip，輸出會是 `3 skipped` 而不是 `no tests ran`；C 的 fixture 出錯會是 `ERROR at setup` ＋ exit 1，例如 `fixture 'modle' not found`；D 沒有 `pytest.ini` 也照跑，它只影響 rootdir 與 mark 註冊。"
  },
  {
   "type": "single",
   "q": "你的模型測試只有一組不變性測試（加雜訊後預測不變）。這次重訓後它拿到 `1.0000` 的完美一致率，比上一版的 0.9980 還高。團隊想直接上線。你的判斷是？",
   "options": [
    "一致率變高代表模型更穩定，可以上線，並把門檻從 0.98 提高到 0.999",
    "一致率 1.0000 太完美，一定是測試寫錯了（雜訊沒真的加進去），先去修測試",
    "改用更大的雜訊（`sigma=0.3`）重測，看它還能不能維持 0.98",
    "擋下來：不變性滿分很可能代表模型**對輸入根本沒反應**——先補上表現測試與方向性測試，看它是不是退化了"
   ],
   "answer": 3,
   "explain": "這是本課實測過的陷阱：深度 1 的 `shallow` 模型一致率正好是 **1.0000**，比正常的 champion（0.9980）還「穩」——因為它幾乎對所有人都給同一個答案。**一個什麼都不學的模型，不變性必然滿分。**所以不變性不能單獨當驗收；它只有跟表現測試（AUC 0.8903，低於門檻）與方向性測試（`f2` 從 P05 拉到 P95 只動了 0.122）放在一起，才會顯示出這一版其實退化了。A 把門檻拉高只會讓「越呆越容易過」；B 這個數字是真的，不是測試壞掉——真相比 bug 更糟；C 加大雜訊是有用的補充實驗（champion 在 `sigma=0.3` 是 0.9540），但它仍然只在同一個軸上量，答不出「這個模型還會不會分辨客戶」。本課的核心結論就是這句：**沒有任何一種測試能單獨守住模型。**"
  },
  {
   "type": "single",
   "q": "你在 notebook 裡用 `pytest.main()` 反覆跑測試。剛剛把 `test_model.py` 裡的門檻從 0.90 改成 0.99（應該要失敗才對），重跑卻還是 `1 passed`、exit code 0。最可能的原因是？",
   "options": [
    "測試模組被 `sys.modules` 快取了——同名檔案改了內容，同一個行程再跑會拿到舊的那一份；跑之前要把它從 `sys.modules` 刪掉",
    "`.pytest_cache` 記住了上次的結果，加 `-p no:cacheprovider` 或刪掉那個資料夾就好",
    "檔案沒有真的寫進磁碟，要在寫入後呼叫 `flush()`",
    "`pytest.main()` 回傳的 exit code 在 notebook 裡不準，要改看輸出文字判斷"
   ],
   "answer": 0,
   "explain": "Python 匯入過的模組會留在 `sys.modules`，而 `pytest.main()` 是在**同一個行程**裡跑的——所以第二次執行時，pytest 拿到的是上一次匯入的那份舊程式碼。實測非常明確：把一個必過的測試改成必敗的測試，不清快取重跑仍然是 `1 passed`、exit 0；把模組從 `sys.modules` 刪掉之後再跑，立刻變成 `1 failed`。修法就是在每次 `pytest.main()` 之前掃一遍 `sys.modules`，把 `__file__` 落在測試資料夾裡的模組（包括 `conftest.py`）刪掉。B 的 `.pytest_cache` 只存「上次哪些失敗」給 `--lf` 用，不會改變測試結果（不過 `-p no:cacheprovider` 仍值得加，避免在工作目錄留垃圾）；C 用 `write_text()` 寫檔會自己關檔，磁碟上的內容是新的——這正是最迷惑的地方，你打開檔案看是新的，跑起來卻是舊的；D exit code 完全準確，它只是誠實地回報了那份舊程式碼的結果。"
  },
  {
   "type": "single",
   "q": "你要幫流失模型建一組「黃金樣本」測試（幾筆一定要答對的客戶）。手上有訓練集、測試集與現在的 champion。最好的挑法是？",
   "options": [
    "拿 champion 預測機率最高的 10 位與最低的 10 位，斷言下一版也要給出同方向的高／低機率",
    "用領域規則挑：真實標籤是流失、而且已知的主要訊號都指向流失的那幾位（反向亦然），斷言機率不得低於 0.70 ／高於 0.30",
    "從測試集隨機抽 20 位，斷言分類結果與真實標籤一致",
    "拿 champion 預測錯的那幾位當黃金樣本，要求下一版一定要答對"
   ],
   "answer": 1,
   "explain": "黃金樣本的意義是「**連新人都不會答錯的案例**」，所以挑選標準必須**獨立於模型**——用真實標籤加上領域知識（本課實測：真的流失了，且 `f2` 在 P80 以上、`f3` 在 P20 以下，挑出 14 位典型流失客戶）。門檻也不只是「分類對」而是「要有把握」（機率 ≥ 0.70）：一個把所有人都猜 0.51 的模型分類全對，卻什麼都不知道——實測 `shallow` 對這 14 位的最低機率只有 0.4569，就這樣被抓出來。A 是最常見的錯誤：用模型自己最有把握的樣本當標準，等於讓模型同意自己，換一版只要行為相近就過，測不到任何東西。C 隨機抽會混進本來就模稜兩可的邊界案例，那些案例答錯很正常，測試會變得又脆弱又沒說服力（然後大家開始習慣性忽略它）。D 方向相反：模型答錯的通常正是最難的案例，把它們變成硬性門檻，會逼著下一版去過擬合這幾筆。"
  }
 ]
}
</script>
</ac-quiz>

## 接下來

- 從頭複習：[回主線第 1 課：MLflow 實驗追蹤](../mlflow-tracking/)
