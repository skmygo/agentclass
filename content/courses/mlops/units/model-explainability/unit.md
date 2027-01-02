---
title: "模型可解釋性：上線前要能說出為什麼"
summary: "三種特徵重要度前三名一致、第四名分家，純亂數欄位卻在內建重要度排第 11；SHAP 把每筆預測拆成「基準 0.488 ＋ 各特徵貢獻」加總對得起來；洩漏欄位一眼現形、禁用欄位檢查會被代理特徵繞過、同模型吃漂移資料排名一名都不動。"
legacy_lab:
  path: content/mlops/model-explainability/model-explainability_ext.py
  kind: external
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 mlops/model-explainability（tag legacy-2026-12-10）轉換而來。 -->

模型評審會上，AUC `0.9684` 投影在牆上。業務主管問：「它憑什麼說這位客戶會流失？我要打電話過去，總得說個理由。」法遵同事問：「有沒有用到不該用的欄位？」——**AUC 一個都答不出來**，它是一個總分，總分不會告訴你分數是怎麼來的。SHAP 給的是明細：把預測跟平均之間的差距，一分不剩地分給每個特徵。挑一位客戶，看它怎麼分——

<ac-legacy>
<div class="hero-demo" id="xa-demo" data-m="shap">
  <div class="tabs" id="xa-cust">
    <span class="lbl">客戶</span>
    <button type="button" data-c="high" class="on">#1340 高流失</button>
    <button type="button" data-c="mid">#842 說不準</button>
    <button type="button" data-c="low">#775 低流失</button>
    <button type="button" id="xa-replay">↺ 重播</button>
  </div>

  <div class="meter">
    <div class="mtrack"><i class="mfill" id="xa-fill"></i><span class="mbase"></span></div>
    <div class="mnums">
      <span>基準 48.8%</span>
      <b id="xa-now">48.8%</b>
      <span id="xa-goal">預測 98.6%</span>
    </div>
  </div>

  <div class="steps" id="xa-steps"></div>
  <div class="say" id="xa-say"></div>

  <hr class="rule">
  <div class="tabs" id="xa-methods">
    <span class="lbl">全域重要度</span>
    <button type="button" data-m="builtin">RF 內建</button>
    <button type="button" data-m="perm">permutation</button>
    <button type="button" data-m="shap" class="on">mean|SHAP|</button>
  </div>
  <div class="rank" id="xa-rank"></div>
  <p class="hint" id="xa-hint"></p>
</div>
</ac-legacy>

<ac-callout type="note">

貢獻值、機率、排名全部來自 notebook 的實測輸出（shap 0.52.0，RandomForest 100 棵樹 depth 8，測試集 500 位客戶）；特徵的中文名字是為了好讀而貼上去的，資料本身是模擬的 `f0`–`f11`。

</ac-callout>

## 01 · 「為什麼」有兩種問法，別答錯題

可解釋性不是一個問題，是兩個。搞混了，你會拿全域的答案去回答局部的問題——而那正是最常見的錯。

<ac-legacy>
<table class="cmp">
  <tr><th></th><th>全域（global）</th><th>局部（local）</th></tr>
  <tr><td>問題長什麼樣</td><td>整體來說，哪些特徵在決定這個模型的輸出？</td><td><b>這一筆</b>為什麼被判成 0.986？</td></tr>
  <tr><td>誰在問</td><td>模型審核、法遵、監控</td><td>客戶、客服、申訴處理</td></tr>
  <tr><td>本課的工具</td><td>三種重要度、蜂群圖</td><td>SHAP 值、waterfall 圖</td></tr>
  <tr><td>典型誤用</td><td colspan="2">拿「全域前三名」去解釋某一位客戶——實測那位低風險客戶身上，全域排第 3 的欄位是他的<b>第 2 大</b>原因</td></tr>
</table>
</ac-legacy>

SHAP 用一句白話講完就是：<strong>把「這一筆的預測」跟「平均」之間的差距，公平地分給每一個特徵。</strong>「公平」不是形容詞，是有數學定義的（合作賽局理論的 Shapley value）。實務上你只要記住一個檢查：

```text
expected_value  +  sum(這一筆 12 個特徵的 SHAP 值)  =  模型對這一筆的預測
    基準                    各自的功過                       最後的機率
```

一分不多、一分不少。這條等式讓 SHAP 跟「感覺型」的解釋徹底分開：它不是「大概是這幾個原因」，而是把 0.9860 減 0.4882 的那 0.4978 **分完**。第 3 節會拿真實的一位客戶驗算到小數點後 15 位。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/model-explainability/model-explainability_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣ 節：資料與 champion 模型</a>

## 02 · 同一個模型，三種答案，而三種都對

```python
# ① 這個特徵讓樹分得多乾淨（加總一定等於 1）
rf.feature_importances_

# ② 打亂這一欄，分數掉多少
permutation_importance(rf, Xte, yte, scoring="roc_auc")

# ③ 平均把預測機率推動多遠（單位就是機率）
np.abs(shap.TreeExplainer(rf).shap_values(Xte)[:, :, 1]).mean(0)
```

三行程式，三個**不同的問題**。所以答案不一樣是正常的，不是誰算錯了：

<ac-legacy>
<div class="tw">
<table class="cmp">
  <tr><th>特徵</th><th>① 內建（佔比）</th><th>② permutation（AUC 掉多少）</th><th>③ mean|SHAP|（機率）</th></tr>
  <tr><td class="n">f2</td><td class="n b">0.4078 (#1)</td><td class="n o">+0.2424 (#1)</td><td class="n g">0.2137 (#1)</td></tr>
  <tr><td class="n">f3</td><td class="n b">0.1608 (#2)</td><td class="n o">+0.0862 (#2)</td><td class="n g">0.1003 (#2)</td></tr>
  <tr><td class="n">f9</td><td class="n b">0.0868 (#3)</td><td class="n o">+0.0218 (#3)</td><td class="n g">0.0509 (#3)</td></tr>
  <tr><td class="n">f4</td><td class="n">0.0747 (#4)</td><td class="n">+0.0090 (#5)</td><td class="n">0.0359 (#4)</td></tr>
  <tr><td class="n">f1</td><td class="n">0.0449 (#7)</td><td class="n">+0.0093 (#4)</td><td class="n">0.0142 (#6)</td></tr>
  <tr><td class="n">f11</td><td class="n">0.0499 (#6)</td><td class="n">+0.0038 (#7)</td><td class="n">0.0117 (#8)</td></tr>
  <tr><td class="n">f10</td><td class="n">0.0189 (#10)</td><td class="n">−0.0005 (#12)</td><td class="n">0.0037 (#10)</td></tr>
</table>
</div>
</ac-legacy>

**前三名 f2 → f3 → f9 三種完全一致**——這是好消息：三個問法不同的方法都指向同一組主角，你可以放心跟業務說「模型主要靠這三件事在判斷」。**第 4 名開始就分家了**，而每一處分歧都有原因：f4 被模型用得多（內建與 SHAP 都排第 4），但打亂它 AUC 只掉 0.0090——**用得多不等於有用**。尾巴那幾欄 permutation 是負的，那不代表「有害」，只代表「打亂它反而剛好好一點點」，也就是雜訊。

①「加起來一定等於 1」是它最大的限制：它只講得出相對佔比，講不出「重要多少」。而且它**偏愛切得動的特徵**——連續值與高基數類別可以切出很多刀，每刀貢獻一點，加起來就不低了。在資料裡加一欄**純亂數的客戶編號**重訓，三種算法對它的評價是：

<ac-legacy>
<table class="cmp">
  <tr><th>算法</th><th><span class="kbd">customer_id</span>（純亂數）的分數</th><th>排名（共 13 欄）</th></tr>
  <tr><td class="b">RF 內建</td><td class="n b">0.0172</td><td>第 11 名——<b>排在兩個真特徵之上</b>（f10 0.0165、f5 0.0158）</td></tr>
  <tr><td class="o">permutation</td><td class="n o">+0.0003</td><td>第 9 名，數值基本上是 0（打亂它 AUC 一動也不動）</td></tr>
  <tr><td class="g">mean|SHAP|</td><td class="n g">0.0038</td><td>第 10 名，很小但不是 0——<b>模型確實在用它</b>，SHAP 照實說</td></tr>
</table>
</ac-legacy>

一句話記住三者的分工：<strong>內建說「建樹時切了幾刀」、permutation 說「有沒有用」、SHAP 說「模型實際上怎麼用」。</strong>看到「客戶編號很重要」這種結果，先別急著寫進報告——換一種算法問一次。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/model-explainability/model-explainability_ext.py" target="_blank" rel="noopener">到 notebook 的 2️⃣ 節：三張長條圖、排名對照與亂數陷阱</a>

## 03 · SHAP 值可以驗算——這是它跟「感覺」的分界線

拿測試集第 1 位客戶（編號 #405，預測機率 0.7460）實際走一遍。從基準出發，把 12 個貢獻依序加上去：

```text
基準 expected_value = 0.48824   ← 訓練資料的流失率
  f2 = +1.342  →  SHAP +0.2600   累積 0.74824
  f9 = +1.473  →  SHAP +0.0534   累積 0.80166
  f3 = +1.046  →  SHAP −0.0345   累積 0.76715   ← 有的推、有的拉
  f1 = +0.041  →  SHAP −0.0205   累積 0.74668
  ...（其餘 8 欄）
加總結果          = 0.74600
predict_proba 的答案 = 0.74600
兩者差距          = 2.22e-16   ← 浮點捨入誤差，不是近似
500 位客戶的最大誤差 = 1.80e-15
```

這條等式有兩個立即可用的價值。第一，**它是你「有沒有把 SHAP 用錯」最快的自我檢查**：算完加總一次，對不上就是哪裡錯了（多半是忘了選類別、或欄序跟訓練時不同——第 11 節的測驗有實例）。第二，**它讓「最不可能流失的客戶」有唯一解**：因為預測 ＝ 基準 ＋ 總和，而基準對每一筆都一樣，所以「SHAP 總和最小」必然等於「預測最小」。

另外兩個一定要知道的細節。**形狀**：`shap_values(Xte)` 回的是 `(500, 12, 2)`——`(列數, 特徵數, 類別數)`。二元分類的兩面完全對稱，要「往流失推」那一面就得寫 `[:, :, 1]`。**忘了這一刀是新手最常見的錯，而且它多半不會噴錯**。**單位**：sklearn 樹模型的 `TreeExplainer` 預設解釋 `predict_proba`，所以 SHAP 值的單位是機率；XGBoost／LightGBM 預設是 log-odds，加總會等於 margin 而不是機率。看到「加起來不等於機率」，先確認單位。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/model-explainability/model-explainability_ext.py" target="_blank" rel="noopener">到 notebook 的 3️⃣ 節：逐欄累積、驗算到 1e-15</a>

## 04 · 三張圖，各回答一個問題

<ac-legacy>
<table class="cmp">
  <tr><th>圖</th><th>回答什麼</th><th>拿給誰看</th></tr>
  <tr><td class="n">waterfall</td><td>這一位客戶，從基準走到預測值的每一步</td><td>客服、申訴處理、業務</td></tr>
  <tr><td class="n">beeswarm</td><td>全部客戶疊在一起：這個特徵越大，機率越高還是越低</td><td>模型審核、領域專家</td></tr>
  <tr><td class="n">scatter</td><td>一個特徵的值 vs 它的 SHAP 值：形狀與交互作用</td><td>你自己（除錯與理解）</td></tr>
</table>
</ac-legacy>

<strong>兩位客戶，兩個世界。</strong>高風險的 #1340（0.986）從 0.488 出發，`f2 = +1.45` 推了 +0.235、`f3` 再推 +0.103，一路加到 0.986——他身上幾乎沒有任何一項在往下拉（最大的負貢獻只有 −0.001），**所以他不是「某一項特別糟」，而是全面偏向流失**。低風險的 #775（0.004）則是十二項全部為負：`f2` 拉了 −0.215、`f9` 拉了 −0.097。

注意 `f9`：它在全域重要度只排第 3，但在**這一位**身上是第 2 大原因。**全域重要度不能拿來解釋個案**——這是可解釋性最常被誤用的地方，也是第 1 節那張表最後一列講的事。

蜂群圖用來看**方向**：每個點是一位客戶，橫軸是 SHAP 值，顏色是那位客戶的特徵值（紅＝高、藍＝低）。把方向量化成「特徵值與它的 SHAP 值的相關係數」：

<ac-legacy>
<table class="cmp">
  <tr><th>特徵</th><th>corr(值, SHAP)</th><th>讀法</th></tr>
  <tr><td class="n">f2</td><td class="n r">+0.924</td><td>越大，流失機率越高</td></tr>
  <tr><td class="n">f3</td><td class="n b">−0.921</td><td>越大，流失機率越低</td></tr>
  <tr><td class="n">f4</td><td class="n b">−0.895</td><td>越大，流失機率越低</td></tr>
  <tr><td class="n">f0</td><td class="n r">+0.838</td><td>越大，流失機率越高</td></tr>
  <tr><td class="n">f9</td><td class="n r">+0.775</td><td>越大，流失機率越高（散得比較開＝交互作用較強）</td></tr>
</table>
</ac-legacy>

這張圖是**上線前審核最好用的一張**：拿給業務看，問一句「照你們的經驗，這個方向對嗎？」——方向跟常識相反的特徵，十次有九次是資料處理出了問題（符號寫反、欄位對錯位、缺值被填成 0）。

依賴圖則揭露兩件事。**形狀**：f2 對 SHAP 的曲線是 **S 形**，兩端都會飽和——分箱平均是 −0.311 / −0.133 / +0.054 / +0.176 / +0.247，中段變化最劇烈、兩端趨平。樹模型學到的是「切點」不是直線，所以線性模型的係數講不出這件事。**交互作用**：f2 落在 1.0 附近的那 26 位客戶，f2 幾乎一樣，SHAP 值卻從 0.111 散到 0.256、**相差超過兩倍**。所以：<strong>SHAP 值不是「f2 的效果」，是「f2 在這位客戶身上的效果」。</strong>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/model-explainability/model-explainability_ext.py" target="_blank" rel="noopener">到 notebook 的 4️⃣ 節：兩張 waterfall、蜂群圖、依賴圖</a>

## 05 · 解釋要跟模型一起版本化，不然它只是一張漂亮的圖

```python
# 續掛回「訓練那個 run」，不要另開一個
with mlflow.start_run(run_id=TRAIN_RUN_ID):
    shap.plots.beeswarm(expl[:, :, 1], show=False, plot_size=(6.2, 4))
    mlflow.log_figure(plt.gcf(), "explain/global_beeswarm.png")
    mlflow.log_dict({"base_value": 0.48824,
                     "mean_abs_shap": {...},
                     "top3": ["f2", "f3", "f9"]},
                    "explain/global_importance.json")
```

要變成 MLOps 資產，解釋必須滿足三個條件：**跟模型版本綁在一起、之後查得到、跟當時的數字一模一樣**。`log_figure` 讓圖不用先存檔就進 artifact；`log_dict` 存的是**可以被程式讀回來比對**的數字——第 6 節的監控就靠它。重點在**掛到哪一個 run**：解釋是訓練完之後才算的，用 `start_run(run_id=...)` 續掛回訓練那個 run，否則半年後你會有一堆孤兒報告，對不回是哪一版模型。

有了報告，模型評審就有東西可以問。三個問題按殺傷力排序：**①** 有沒有一枝獨秀的特徵？**②** 方向合不合常識？**③** 有沒有用到不該用的欄位？第 ① 個值得當場做一次——假設有人在特徵表加了一欄 `days_since_cancel`（距離上次取消服務幾天），聽起來很合理，但它**是客戶流失之後才算得出來的**：

<ac-legacy>
<table class="cmp">
  <tr><th></th><th>正常模型</th><th>混進洩漏特徵</th></tr>
  <tr><td>測試集 AUC</td><td class="n">0.9684</td><td class="n r">0.9996</td></tr>
  <tr><td>重要度冠軍</td><td class="n">f2（0.2137）</td><td class="n r">days_since_cancel（0.3542）</td></tr>
  <tr><td>冠軍佔全部重要度</td><td class="n">44.4%</td><td class="n r">65.7%</td></tr>
</table>
</ac-legacy>

AUC 0.9996——只看指標，這是一個該開香檳的模型；而它上線之後會是一場災難，因為預測的那一刻根本拿不到這一欄。**重要度分佈是抓洩漏最便宜的雷達**：看到一欄吃掉大半重要度、而且 AUC 好得不像話，先問一句「這一欄在預測的那一刻真的存在嗎？」。這不是判決（真的有主導特徵的問題確實存在），**它是一個要求你解釋的訊號**。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/model-explainability/model-explainability_ext.py" target="_blank" rel="noopener">到 notebook 的 5️⃣ 節：掛 artifact ＋ 洩漏偵測</a>

## 06 · 重要度什麼時候會變？答案可能跟你想的相反

第 7 課（模型監控）看的是「**哪個特徵的分佈變了**」，這一課看的是「**哪個特徵在決定**」。很容易混為一談，做兩個實驗就分得清楚。

<strong>實驗 A：同一個模型 ＋ 漂移的資料。</strong>把生產資料的 `f0` 整體平移 +1.5（跟第 7 課同一種漂移），丟給同一個模型重算 SHAP：

<ac-legacy>
<table class="cmp">
  <tr><th></th><th>正常資料</th><th>f0 漂移 +1.5 之後</th></tr>
  <tr><td>測試集 AUC</td><td class="n">0.9684</td><td class="n">0.9676</td></tr>
  <tr><td>平均預測機率</td><td class="n">0.5070</td><td class="n o">0.5225 ← 第 7 課抓得到的預測漂移</td></tr>
  <tr><td>12 欄重要度排名</td><td class="n" colspan="2"><b>一名都沒換</b>（f0 自己從 0.0261 微升到 0.0337，但誰都沒換位置）</td></tr>
</table>
</ac-legacy>

第一次看到會意外，但很合理：**模型是同一個模型、樹是同一批樹，它的「想法」當然沒變**，變的是資料。所以 **SHAP 重要度不是資料漂移偵測器**——想知道「輸入變了沒」用 PSI／KS，想知道「模型的想法變了沒」才看重要度排名。混用會讓你在最需要警報的時候什麼都收不到。

<strong>實驗 B：重訓之後，才是重要度該警報的時候。</strong>假設上游改版，`f2` 被灌成常數 0（欄位改名、join 失敗、預設值填 0，這種事每季發生一次）。管線照常跑完、模型照常重訓、照常註冊成新版本，**沒有任何一個步驟報錯**：

<ac-legacy>
<table class="cmp">
  <tr><th></th><th>上一版 champion</th><th>重訓後的新版</th></tr>
  <tr><td>測試集 AUC</td><td class="n">0.9684</td><td class="n">0.8884 ← 掉了，但不到會有人尖叫</td></tr>
  <tr><td>前五名</td><td class="n">f2 → f3 → f9 → f4 → f0</td><td class="n r">f3 → f9 → f4 → f6 → f0</td></tr>
  <tr><td>f2 的 mean|SHAP|</td><td class="n">0.2137</td><td class="n r">0.0000</td></tr>
  <tr><td>換過位置的欄位</td><td>—</td><td class="n r">9 / 12</td></tr>
</table>
</ac-legacy>

品質閘門若設在 0.85，這個模型會被放過去。而重要度講的是完全不同的故事：原本一個人扛起 44% 決策權的 f2，貢獻變成 0。警報寫起來只有三行：

```python
prev = json.loads(client.download_artifacts(
    champion_run, "explain/global_importance.json"))
new_top = imp.sort_values(ascending=False).index[:5].tolist()

assert new_top[:3] == prev["top3"], "重要度前三名變了"
```

把它寫成 Dagster 的 `@asset_check`（第 3 課）或 pytest（第 13 課），每次重訓都跟上一版比。**這就是第 5 節那份 artifact 的真正用途**：它不是給人看的圖，是給下一次重訓當比較基準的資料。門檻用「前三名有沒有換人」比「數值差多少」穩，因為數值本來就會浮動；而警報的動作是**要求人來看一眼**，不是自動擋——重要度變了，也可能只是模型真的變好了。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/model-explainability/model-explainability_ext.py" target="_blank" rel="noopener">到 notebook 的 6️⃣ 節：兩個實驗並排比較</a>

## 07 · 禁用欄位檢查：寫得出來，也會被繞過去

```python
# 禁用欄位檢查：每一欄的 mean|SHAP| 必須低於門檻
def forbidden_report(vals, cols, forbidden, thr=0.01):
    imp = pd.Series(np.abs(vals).mean(0), index=cols)
    return [(c, float(imp[c]), thr,
             "PASS" if imp[c] < thr else "FAIL") for c in forbidden]

欄位    mean|SHAP|    門檻   結果
f8          0.0052    0.01   PASS
f6          0.0130    0.01   FAIL   ← 超過門檻
```

法遵給你一張清單：「這幾欄是敏感資訊，可以用來統計，**不得作為個案決策的依據**。」「沒有放進訓練資料」是最乾淨的做法，但真實專案的特徵表是共用的、是別的團隊維護的、上週還多了三欄——所以你需要一個**每次上線都跑一次**的檢查。注意它回傳的是報告不是 `True/False`：出事的時候你需要知道**差多少**。

`f6` 沒過。這時候該做的**不是把門檻調到 0.02**（雖然那樣報告會變綠色），而是三步：**①** 從訓練資料把它拿掉重訓，看代價有多大——實測拿掉 f6 之後 AUC 是 `0.9699`，**比原本的 0.9684 還高一點點**（合規常常沒有你以為的那麼貴，做過才知道）；**②** 確認沒有代理特徵頂上來；**③** 把檢查寫進管線，不是上線前才想起來。

第 ② 步比第 ① 步重要得多。把 `f2` 當成禁用欄位、照規定移除，但特徵表裡另外有一欄 `region_score`（與 f2 的相關係數 0.97）：

<ac-legacy>
<table class="cmp">
  <tr><th>檢查項目</th><th>結果</th></tr>
  <tr><td>禁用欄位檢查</td><td class="g">PASS——<span class="kbd">f2</span> 根本不在欄位清單裡</td></tr>
  <tr><td>模型 AUC</td><td class="n">0.9655（原本 0.9684，幾乎沒損失）</td></tr>
  <tr><td>新的重要度冠軍</td><td class="n r">region_score 0.2104（原本 f2 是 0.2137）</td></tr>
</table>
</ac-legacy>

<strong>模型照樣在用那個資訊，只是換了個名字。</strong>這叫代理特徵（proxy），是所有「禁用欄位」制度共同的漏洞，而且不需要有人故意——只要特徵表裡有任何跟禁用欄位相關的東西就會自然發生。SHAP 幫得上忙的地方是**讓它現形**：一個新欄位突然衝上第一名，你至少會問一句「這欄是怎麼算出來的？」。真正的解法在資料治理那一層（查代理欄位的相關係數、要求特徵有來源說明），但這一節至少告訴你：**只查名字的合規檢查，是會被繞過去的**。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/model-explainability/model-explainability_ext.py" target="_blank" rel="noopener">到 notebook 的 7️⃣ 節：檢查函式與代理特徵實驗</a>

## 08 · 把 waterfall 變成三句話

瀑布圖是給你看的，不是給客戶看的。客服打電話出去需要的是三句話，而這完全可以自動生成——SHAP 值本來就是排好序的數字：

```text
【高風險 #1340】
這位客戶（編號 1340）未來一季的流失機率我們估計是 98.6%，
所有客戶的平均是 48.8%。
把機率推高最多的是 合約剩餘月數指標（目前值 +1.45，推動 +0.235）、
方案滿意度分數（目前值 −0.54，推動 +0.103）、
帳單金額變化（目前值 −2.19，推動 +0.058）。
往下拉的則有 續約提醒回應（目前值 +0.10，推動 −0.001）、
推薦人數（目前值 +0.06，推動 −0.000）。

【低風險 #775】
這位客戶（編號 775）未來一季的流失機率我們估計是 0.4%，
所有客戶的平均是 48.8%。
沒有任何一項在推高流失機率。
往下拉的則有 合約剩餘月數指標（目前值 −1.26，推動 −0.215）、
競品優惠曝光度（目前值 −4.16，推動 −0.097）、
方案滿意度分數（目前值 +0.84，推動 −0.052）。
```

這段模板有三個刻意的設計，每一個都是被投訴教出來的：

<ac-legacy>
<table class="cmp">
  <tr><th>設計</th><th>不這樣做會怎樣</th></tr>
  <tr><td><b>先給基準再給分數</b></td><td>單獨一個「98.6%」客戶只會問「所以呢」；有了 48.8% 才有意義</td></tr>
  <tr><td><b>推高與拉低都講</b></td><td>只講壞消息像在找碴</td></tr>
  <tr><td><b>「沒有」也要有分支</b></td><td>低風險那位十二項全是負的，沒有這個分支就會印出半句話——<b>上線後炸掉的都是這種邊界情況</b></td></tr>
  <tr><td><b>特徵值與 SHAP 值分開講</b></td><td>混在一起講，客戶會以為你在說「中斷 3 次就一定會流失」</td></tr>
</table>
</ac-legacy>

⚠️ 最後一件事，也是最重要的一件：這三句話講的是**模型怎麼算的**，不是**為什麼會發生**。下一節就講這件事。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/model-explainability/model-explainability_ext.py" target="_blank" rel="noopener">到 notebook 的 8️⃣ 節與 🎛 互動格：換一位客戶看解釋</a>

## 09 · 誠實比方便重要：SHAP 做不到的三件事

<strong>① SHAP 不是因果。</strong>f2 的 SHAP 是 +0.26，正確的說法是「**這個模型**因為 f2 的值而把機率調高了 0.26」；錯誤的說法是「f2 高**導致**客戶流失」，更錯的是「把 f2 降下來就能留住客戶」。模型只學到相關；相關可能來自因果，也可能來自共同原因或反向因果——「客服接觸次數多」不是流失的原因，是**已經想走**的症狀。實務分界線：SHAP 可以拿來**排優先順序**（先打給誰）與**做審核**（模型有沒有亂來），不能拿來**制定干預**（改哪個欄位就會怎樣）。

<strong>② 相關的特徵會分攤貢獻。</strong>把 f2 原封不動複製一欄叫 f2\_copy 再訓練：

<ac-legacy>
<table class="cmp">
  <tr><th></th><th>原本</th><th>多了一欄一模一樣的 f2_copy</th></tr>
  <tr><td>模型 AUC</td><td class="n">0.9684</td><td class="n">0.9653（一樣強）</td></tr>
  <tr><td>f2 的 mean|SHAP|</td><td class="n">0.2137</td><td class="n r">0.1150 ← 腰斬</td></tr>
  <tr><td>f2_copy 的 mean|SHAP|</td><td>—</td><td class="n">0.1368（兩者相加 0.2517）</td></tr>
</table>
</ac-legacy>

f2 沒有變得比較不重要，只是有人跟它平分功勞。真實特徵表裡這太常見了（「近 30 天訂單數」和「近 30 天訂單金額」高度相關），後果是**你會低估一整組相關特徵裡每一個成員**，甚至誤以為某個關鍵資訊「模型沒在用」。對策不是換工具，是先看特徵之間的相關係數、把高度相關的欄位當一組看。

<strong>③ `TreeExplainer` 只吃樹模型。</strong>餵它一個 `LogisticRegression` 會直接拒絕（`InvalidModelError`）。兩條退路，代價差很多：

<ac-legacy>
<div class="tw">
<table class="cmp">
  <tr><th></th><th>TreeExplainer</th><th>KernelExplainer</th><th>LinearExplainer</th></tr>
  <tr><td>適用</td><td>只有樹</td><td>任何模型</td><td>線性模型</td></tr>
  <tr><td>這次算了幾列</td><td class="n">500</td><td class="n">20</td><td class="n">500</td></tr>
  <tr><td>花了多久</td><td class="n">0.6–1.2 秒</td><td class="n r">5–6 秒</td><td class="n">0.3 毫秒</td></tr>
  <tr><td>每列成本</td><td class="n">1–3 毫秒</td><td class="n r">約 270 毫秒（差 200 倍上下）</td><td class="n">—</td></tr>
  <tr><td>結果</td><td>精確</td><td>與 TreeSHAP 相關 0.9906</td><td>封閉解，完全精確</td></tr>
</table>
</div>
</ac-legacy>

`KernelExplainer` 靠反覆遮蔽特徵、重新預測來估計，所以要給它一份**背景資料**（被遮掉的特徵用什麼值代替），成本大約正比於背景筆數——用 `shap.sample(X, 100)` 壓縮，別把整個訓練集丟進去。實務規則：**能用專用 explainer 就用專用的**，Kernel 是最後手段（抽樣看全域、個案來申訴時才現算那一筆）。

`LinearExplainer` 快到不用計時（500 列 0.3 毫秒），而且給了理解 SHAP 最好的入口——它的結果不是估計，是封閉解：

```text
SHAP(第 i 筆, 第 j 欄) = coef[j] × (x[i, j] − 訓練集平均[j])

實測 shap_values 與手算的最大差距 = 0.0（完全相等）
expected_value = −0.04768
  ← 注意：這是 log-odds 不是機率（換算回機率是 0.4881）
```

<strong>線性模型的 SHAP 就是「係數 × 這一筆偏離平均多少」</strong>，樹模型只是把同一個概念推廣到非線性。順帶戳破一個統計課上的簡化：mean\|SHAP\| 的排名跟「\|係數\| × 標準差」的排名**完全一致**，但跟「只看係數大小」從第 6 名起就不同——一個係數再大，如果那一欄在資料裡幾乎不變動，它對實際預測就沒有影響力。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/model-explainability/model-explainability_ext.py" target="_blank" rel="noopener">到 notebook 的 9️⃣ 節：三種 explainer 實測與計時</a>

## 10 · 三個判斷：三句話的模板、係數當重要度、禁用欄位沒過

把前面幾節放在一起用一次：下面三件是請人做完、交回來給你看的東西。每一件都可以自己改輸入（勾要拿誰試、拉桿、下拉選單、開關），看結論在哪一個設定翻過來。

<ac-widget src="./widgets/xj-bench.js" title="驗收台：換個輸入，結論會不會翻過來" height="900">

（互動載入不了時的文字版。這是簡化的示意，不是實測；交回來的寫法都是假設的情況，判準照第 07、08、09 節。）

- **三句話拿誰試**：交回來說拿 #1340 試過、三句都很通順。假設模板可能是甲（只會寫「把機率推高最多的是…」）或乙（多一個「沒有任何一項在推高」的分支）。名單只有 #1340、或加上 #842，兩份印出來一模一樣，因為這兩位都有在推高的項目；加上十二項全是負的 #775，甲才會露出只剩「把機率推高最多的是 。」半句話的樣子。名單只留 #775 一位也分得出來。要試的是邊界情況（第 08 節）。
- **係數當重要度**：兩欄假設的欄位，乙欄係數 1.0、客戶之間平均差 1.00；甲欄係數 3.0。一位客戶被這一欄推離平均多少＝係數 ×（他的值 − 平均），推動的大小取平均就是 SHAP 重要度。甲欄客戶之間平均差 1.00 時，甲欄推動 3.00，兩種排法都是甲欄第一；把差調到 0.25，甲欄推動只剩 0.75，只看係數還是甲欄第一，照 SHAP 重要度卻是乙欄第一；差調到 0，係數再大推動也是 0。第 09 節：一個係數再大，如果那一欄在客戶之間幾乎都一樣，它對實際預測就沒有影響力。
- **禁用欄位沒過**：f6 0.0130、f8 0.0052，必須低於門檻 0.010。門檻放寬到 0.014 以上，f6 就變成通過，可是模型照樣在用 f6；門檻剛好 0.013 時 f6 等於門檻，不算低於，還是沒過；門檻調到 0.005 以下，連 f8 也沒過。拿掉 f6 重訓，f6 不在欄位清單裡，只要門檻沒調得比 f8 還嚴，報告就通過：特徵表裡若另有一欄跟它高度相關，那一欄可能接手（像第 07 節地區分數接手 f2）；沒有相關欄位、門檻維持 0.010，才是真的修好，實測 AUC 0.9699，比原本的 0.9684 還高一點點。三種做法（放寬門檻、拿掉但留著相關欄位、拿掉且沒有相關欄位）報告都會通過。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/model-explainability/model-explainability_ext.py" target="_blank" rel="noopener">到 notebook 末節的三個延伸挑戰（附參考解答）</a>

## 11 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "客服要打電話給一位被判為高流失風險（0.986）的客戶，問你「跟他說什麼理由」。你手上有全域重要度報告（前三名 f2 → f3 → f9）。最好的做法是？",
   "options": [
    "直接用全域前三名回答：「因為 f2、f3、f9 這三項」——反正它們是模型最重要的特徵",
    "告訴客服模型不可解釋，只能給機率不能給理由",
    "算這一筆的 SHAP 值畫 waterfall，用「基準 0.488 → 各項貢獻 → 0.986」的明細，挑貢獻最大的幾項講",
    "拿 permutation importance 重跑一次，只用這位客戶的資料算，看哪一欄打亂之後他的機率變最多"
   ],
   "answer": 2,
   "explain": "這是**局部**問題，要用局部工具。全域重要度講的是「模型整體靠什麼」，不是「這一位為什麼」——實測就有反例：全域排第 3 的 f9，在低風險客戶 #775 身上是他的**第 2 大**原因；而某些客戶的主因根本不在全域前三名裡。C 的 waterfall 直接把 0.986 減 0.488 的差距分完，每一項都有數字可以講，這也正是第 8 節那個三句話模板的來源。A 是最常見的誤用，講出來的理由可能跟這位客戶完全無關。B 放棄太早，SHAP 就是為這件事發明的。D 概念上混了：permutation 是把整欄在客戶之間洗牌來看**指標**掉多少，單筆資料無從洗起，而且它衡量的是「對準確度有沒有用」，不是「這一筆為什麼」。"
  },
  {
   "type": "single",
   "q": "同事照文件寫了下面這段，程式跑完**沒有任何錯誤訊息**，但畫出來的圖只剩兩個特徵、x 軸寫著 `SHAP interaction value`。最可能的原因？",
   "options": [
    "`Xte` 要傳 numpy 陣列，傳 DataFrame 會讓 shap 誤判成交互作用矩陣",
    "三維陣列的最後一維是「類別」，忘了選 `shap_raw[:, :, 1]`——shap 把三維輸入當成交互作用值去畫了",
    "`summary_plot` 已經被棄用，要改用 `shap.plots.beeswarm` 才會正常",
    "模型要先 `predict_proba` 過一次，explainer 才知道要解釋哪一個輸出"
   ],
   "answer": 1,
   "code": "explainer = shap.TreeExplainer(rf)      # RandomForest，二元分類\nshap_raw = explainer.shap_values(Xte)\nprint(shap_raw.shape)                   # (500, 12, 2)\nshap.summary_plot(shap_raw, Xte)        # → 畫得出來，但不是那張圖",
   "explain": "`shape` 已經把答案印出來了：`(500, 12, 2)` ＝（列數, 特徵數, **類別數**）。二元分類的兩面完全對稱，要「往流失推」那一面必須寫 `[:, :, 1]`。而 `summary_plot` 收到三維陣列時會把它當成**交互作用值**（interaction values）來畫——這是本課最危險的一種錯：**它不噴任何錯誤**，只是安靜地畫出一張看起來很專業、但完全不是你要的圖。防身法有兩個：形狀先 print 出來看；以及第 3 節那條加總等式，`base + vals.sum(1)` 必須等於 `predict_proba`。A 不成立，DataFrame 正是建議的傳法（欄名是解釋的一部分）。C 是杜撰，`summary_plot` 沒有被棄用，而且 `beeswarm` 收到同樣的三維輸入一樣會出問題。D 是誤解，explainer 建立時就知道模型的輸出形狀。"
  },
  {
   "type": "single",
   "q": "團隊想加一個「模型的想法有沒有變」的監控，提案是：**每天**把當天的生產資料丟給**現在線上這個模型**重算 SHAP，比對重要度排名，變了就發警報。這個設計最大的問題是？",
   "options": [
    "每天算 SHAP 太貴，TreeExplainer 跑不動生產資料量",
    "沒有標籤就算不出 SHAP，生產資料當天拿不到真實答案",
    "排名會每天小幅浮動，警報會一直誤報，應該改成比對數值差異並設容忍區間",
    "模型沒換，重要度排名就幾乎不會動——這個警報永遠不會響；排名要在**重訓後**跟上一版的解釋報告比才有意義"
   ],
   "answer": 3,
   "explain": "實測直接打臉這個設計：把 f0 整體平移 +1.5（明顯的資料漂移，平均預測機率從 0.5070 跳到 0.5225）丟給同一個模型，12 欄的重要度**一名都沒換**。原因很簡單——模型是同一個模型、樹是同一批樹，它的「想法」當然沒變，變的是資料。所以這個監控會安安靜靜地永遠不響。正確的分工是：**資料變了沒**用第 7 課的 PSI／KS；**模型的想法變了沒**在每次重訓後、拿新模型的重要度跟 champion 的 `explain/global_importance.json` 比。實測那個「上游把 f2 灌成常數」的案例，重訓後前五名整批換人、9/12 欄換位置，而 AUC 只從 0.9684 掉到 0.8884——閘門設 0.85 還會放它過。A 不對，TreeSHAP 每列只要 1–3 毫秒，成本不是問題。B 是誤解，SHAP 解釋的是模型的輸出，完全不需要標籤（這正是它適合上線後使用的原因）。C 的觀察本身沒錯（所以實務上比「前三名有沒有換人」比較穩），但它沒有點出這個設計根本不會偵測到任何東西。"
  },
  {
   "type": "single",
   "q": "解釋報告產出來了、圖也畫得很漂亮，但同事做自我檢查時發現加總對不上。他把同一份 DataFrame 丟給模型預測時看到下面的錯誤。最可能的原因與修法？",
   "options": [
    "`X_new` 的欄位順序跟訓練時不同：sklearn 會擋，但 `shap_values()` 不檢查欄名、照樣算出一份對到錯欄位的值——把欄序調回 `rf.feature_names_in_` 再重算",
    "`expected_value` 取錯了一面，應該用 `expected_value[0]`",
    "資料有缺值，SHAP 對 NaN 的處理跟模型不同，補值後就會一致",
    "浮點誤差累積，12 個特徵相加本來就會有 0.3 的誤差，屬正常範圍"
   ],
   "answer": 0,
   "code": "# 自我檢查：應該要是 1e-15 等級\n>>> base + shap_vals.sum(1) - rf.predict_proba(X_new)[:, 1]\narray([ 0.31, -0.28,  0.44, ...])       # 卻差了 0.3 以上\n\n>>> rf.predict_proba(X_new)\nValueError: The feature names should match those that were\npassed during fit.\nFeature names must be in the same order as they were in fit.",
   "explain": "錯誤訊息最後一句寫得很明白：「欄名必須跟 fit 時**同一個順序**」。真正危險的是另一半——實測同一份亂序資料丟給 `explainer.shap_values()` **完全不報錯**，照樣回一個形狀正確的陣列，只是每個值都對到錯的欄位。這種錯畫得出圖、有小數點、看起來很專業，全部是錯的。第 3 節那條加總等式就是為這種情況存在的自我檢查：對不上就是哪裡錯了。B 不成立，取 `[0]` 只會讓整批差一個固定常數（而且方向相反），不會每一筆差不同的量。C 不成立，這份資料沒有缺值，而且錯誤訊息講的是欄名順序不是 NaN。D 明顯不對，實測 500 筆的最大誤差是 1.8e-15，差 0.3 是十四個數量級以外的事。"
  },
  {
   "type": "single",
   "q": "法遵要求某一欄不得作為決策依據。你把它從訓練資料移除、重訓、跑禁用欄位檢查——PASS，AUC 幾乎沒掉。可以送審了嗎？",
   "options": [
    "可以，欄位已經不存在，模型不可能用到它",
    "不行，要把檢查門檻從 0.01 調到 0.001 再跑一次才算嚴謹",
    "不行，先查**代理特徵**：把剩下每一欄跟被移除那欄算相關係數——實測一欄相關 0.97 的 `region_score` 就會直接接手重要度第一名，而檢查照樣 PASS",
    "不行，應該把那一欄留著但在預測時填成常數 0，這樣模型結構不變、比較好回溯"
   ],
   "answer": 2,
   "explain": "只查名字的合規檢查會被繞過去。實測：拿掉 f2、留下一欄與它相關 0.97 的 `region_score`，禁用欄位檢查 PASS（f2 根本不在清單裡）、AUC 只從 0.9684 掉到 0.9655、而 `region_score` 以 0.2104 直接坐上重要度第一名——**模型照樣在用那個資訊，只是換了個名字**。而且這不需要有人故意，只要特徵表裡有任何相關的欄位就會自然發生。SHAP 在這裡的價值是讓它現形（一個新欄位突然衝上第一名，你至少會去問「這欄怎麼算的」），真正的解法在資料治理那一層。A 正是這一題要打破的直覺。B 調門檻沒有意義，被移除的欄位根本不在報告裡，門檻再嚴也查不到不存在的東西。D 更糟：把欄位灌成常數就是第 6 節那個「上游 bug」的樣子，模型會沉默地失去 0.08 AUC，而且留著一個隨時可能被還原的洞。"
  }
 ]
}
</script>
</ac-quiz>

## 接下來

- 系列已完課：[回主線第 1 課，從頭複習](../mlflow-tracking/)
