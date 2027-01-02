---
title: "DVC 資料版本控制：資料與模型也要有 git"
summary: "git 只存 89 bytes 的指標檔，470 KB 的資料放在 DVC 的 cache；改一格資料，git 裡只差一行指紋；切回舊版要兩步；管線只重跑受影響的步驟；內容推上遠端，同事拉下來就有。"
legacy_lab:
  path: content/mlops/dvc-basics/dvc-basics_ext.py
  kind: external
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 mlops/dvc-basics（tag legacy-2026-12-10）轉換而來。 -->

你的程式碼有 git，每一行改動都查得到。那**資料**呢？300 MB 的訓練資料丟進 git，同事要把整個專案連同歷史下載一份到自己電腦（這個動作叫 clone），一次就要十分鐘；請 git 列出這次改了什麼（這叫 diff：列出兩個版本之間改了哪些地方），它給你看兩百萬行亂碼；500 MB 的模型檔每訓練一次多一份，半年後專案變 40 GB。於是大家的資料夾裡開始出現「raw_final_v2_修正版.csv」。

DVC 是一個替資料和模型做版本控制的工具，它的解法只有一句話：<strong>git 只存一個小小的指標檔，真正的檔案放在別的地方。</strong>指標檔裡記著一串由檔案內容算出來的指紋，叫 md5：內容一樣，指紋就一樣；改一格，指紋就整串不同。下面這台時光機是 notebook 用 git 存下的四個版本。點一個版本，看 git 裡存了什麼、DVC 另外存了什麼：

<ac-legacy>
<div class="hero-demo" id="tm">
  <div class="cap">四個版本（點一個看內容）</div>
  <div class="rail" id="tm-rail"></div>
  <div class="panes">
    <div class="pane git"><span class="ptag">GIT 裡存的</span><pre id="tm-git"></pre></div>
    <div class="pane cache"><span class="ptag">DVC 在你電腦上另外存的（檔案本體）</span><pre id="tm-cache"></pre></div>
    <div class="pane ws"><span class="ptag">把資料還原到這一版之後，資料夾裡的樣子</span><pre id="tm-ws"></pre></div>
  </div>
  <p class="say" id="tm-say"></p>

  <div class="hr"></div>
  <div class="cap">那「要不要重跑」呢？改一樣東西，再請 DVC 檢查哪些步驟要重跑</div>
  <div class="chips" id="tm-chips"></div>
  <div class="out"><pre id="tm-out"></pre></div>
  <p class="tally" id="tm-tally"></p>
</div>
</ac-legacy>

DVC 在你電腦上放檔案本體的那個資料夾，叫 **cache**。時光機裡的「還原」，是請 DVC 照指標檔把 cache 裡那一份放回資料夾；下半部按的是 DVC 的 **repro** 指令，意思是「重跑檢查」：照管線一步步比對，只重跑受影響的步驟（第 04 節細講）。

<ac-callout type="note">

md5、檔案大小、AUC、每一行終端機輸出都是 notebook 的實測結果（DVC 3.67.1）；你自己跑，同樣的內容會得到同一串指紋。

</ac-callout>

## 01 · git 不是設計來裝資料的

git 之所以快，是因為它假設你放的是**文字**：它存差異、會壓縮、讓你看得懂每一次改了什麼。大型的資料檔、模型檔完全踩在這些假設的反面——存不了差異（每一版都是完整一份）、壓不動、diff 出來沒有意義，而且 **git 的歷史是不會縮小的**：你今天刪掉那個 800 MB 的檔案，它還是躺在每一個人下載的歷史裡，永遠。

DVC 的做法是把「檔案」跟「這是哪一版檔案」拆成兩件事。**git 只負責後者**——存一個記著 md5 的小文字檔，也就是指標檔；檔案本身交給 DVC 放進 cache，要分享時再推到大家共用的地方（第 07 節）。本課的實測：

<ac-legacy>
<table class="cmp">
  <tr><th></th><th>大小</th><th>誰在管</th></tr>
  <tr><td>訓練資料</td><td class="o">470,591 bytes（460 KB）</td><td class="o">DVC</td></tr>
  <tr><td>它的指標檔</td><td class="b">89 bytes</td><td class="b">git</td></tr>
  <tr><td>跑完四個版本後，git 的整個歷史</td><td class="b">348 KB</td><td class="b">git</td></tr>
  <tr><td>同時期 DVC 的 cache</td><td class="o">2,092 KB</td><td class="o">DVC</td></tr>
</table>
</ac-legacy>

把 460 KB 換成 460 GB，git 的歷史還是那個大小——**指標檔的大小跟資料完全無關**。剩下的都是這件事的推論。

<ac-callout type="note" title="那 Git LFS 呢？（選讀，可以跳過）" collapsed>

Git LFS 是 git 官方的大檔外掛，解決的是同一個容量問題，但它到此為止。DVC 多做了兩件事：**①** 放檔案本體的地方可以是你自己的雲端儲存或公司的共用磁碟，不必買 LFS 的儲存配額；**②** 它還管**管線**——哪一版資料配哪一版程式產出哪一個模型、以及「這一步到底要不要重跑」。

</ac-callout>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dvc-basics/dvc-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 0️⃣ 節：開一個真的 git 專案，在裡面啟用 DVC</a>

## 02 · 一個指令，三件事

把一個檔案交給 DVC 管，只要一個指令。它做完三件事：

1. 算出檔案的 md5，把**檔案本身**複製進 cache；
2. 產生一個指標檔，裡面就幾行：md5、大小、檔名；
3. 叫 git 不要碰這個大檔，只追蹤指標檔。

cache 裡那份檔案的檔名，就是它的 md5。DVC 用內容的指紋當檔名，有兩個直接的好處：同樣的內容只會存一份（十個人各自交出同一份資料，cache 裡還是一份）；檔案在不在、有沒有被動過，比對 md5 就知道，**不需要相信檔名或修改時間**。

資料改了會怎樣？notebook 裡把 2000 列中的一格標籤翻掉，再交給 DVC 一次，然後請 git 列出 diff：<strong>整個 diff 就是一行</strong>——指標檔裡的 md5 從 8445… 換成 4641…，大小那一行沒變。資料的改動在別人檢查時是一行，不是兩百萬行亂碼，而那一行足以精確指出「是哪一份資料」。同時 cache 裡變成**兩份**內容：舊的沒有被蓋掉，所以下一節回得去。

<ac-callout type="note" title="看實際的指令、指標檔與 diff（選讀，可以跳過）" collapsed>

```bash
$ dvc add data/raw.csv
To track the changes with git, run:

	git add data/.gitignore data/raw.csv.dvc
```

指標檔 `data/raw.csv.dvc` 整個就這 5 行；`data/.gitignore` 多了一行 `/raw.csv`，叫 git 不要碰這個大檔：

```yaml
outs:
- md5: 8445065497d9a2aa59d1ee84e100dc5d
  size: 470591
  hash: md5
  path: raw.csv
```

cache 裡的位置是 `.dvc/cache/files/md5/84/45065497d9a2aa59d1ee84e100dc5d`：前兩碼當資料夾、剩下的當檔名，合起來就是那串 md5（這種存法叫內容定址）。改一格之後的 diff：

```bash
$ git diff data/raw.csv.dvc
@@ -1,5 +1,5 @@
 outs:
-- md5: 8445065497d9a2aa59d1ee84e100dc5d
+- md5: 464179a42e1b28ead96babdf5cdaa79e
   size: 470591
   hash: md5
   path: raw.csv
```

</ac-callout>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dvc-basics/dvc-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣ 節：指標檔與 cache 一次看完</a>

## 03 · 切版本永遠是兩步

這是新手最容易掉進去的一個洞，先把規則寫死：<strong>git 管指標檔，DVC 管檔案本身，所以切回舊版本要兩個動作。</strong>先讓 git 把指標檔切回舊版，再請 DVC 還原，照指標檔把 cache 裡那一份放回資料夾。

中間那個狀態很危險：指標檔已經是舊版，`raw.csv` 卻還是新的那一份，**而 git 一句話都不會說**——它根本不追蹤這個檔案。你會拿舊程式配新資料訓練，然後對著一個「重現不出來」的數字抓半天。

唯一會告訴你的是 DVC 自己：請它檢查狀態，它會回報「檔案跟指標檔對不上」。所以每次切回舊版之後，都要接著請 DVC 檢查狀態，對不上就還原。還原是從 cache 直接複製的，不重算、不連網，大檔案也是一瞬間。交代 AI 時，把這兩步和證據一起講：「切回 v1.2 之後，請 DVC 檢查狀態並還原資料，把還原後的檢查結果給我看。」

<ac-callout type="note" title="看實際的指令與輸出（選讀，可以跳過）" collapsed>

```bash
$ git checkout e713732 -- data/raw.csv.dvc     # ← 只有指標檔回到 v1
$ dvc status
data/raw.csv.dvc:
	changed outs:
		modified:           data/raw.csv          # ← DVC 在說：檔案跟指標檔對不上了

$ dvc checkout                                 # ← 資料才真的變回去
M       data/raw.csv
```

</ac-callout>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dvc-basics/dvc-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 2️⃣ 節：把「中間狀態」實際演一次</a>

## 04 · 把「模型是怎麼來的」寫下來

版本控制只解決了一半的問題。另一半是：<strong>這個模型是怎麼來的？</strong>DVC 用一個叫 `dvc.yaml` 的檔案描述一條**管線**：資料從哪一步流到哪一步。管線裡的每一步叫一個 **stage**，每個 stage 要寫清楚四件事：跑什麼程式、吃什麼（資料、程式）、讀哪些參數、吐出什麼（例如模型檔 `model.pkl`）。寫進 `dvc.yaml` 的這些東西，叫做「宣告」。

規則只有一條：**宣告過的東西任何一個變了，這一步才需要重跑；沒宣告的，DVC 看不見它變了。**模型檔也交給 DVC 管，這就是課名「模型」那一半。

repro（重跑檢查）會走過每個 stage，比對它宣告過的東西的 md5：<strong>對得上就跳過，對不上才跑</strong>。實測第一次 2.2–2.6 秒（真的訓練），什麼都沒改再跑一次是 0.5–0.6 秒，每一步都寫著「沒變，跳過」。

跑完會多一個小檔案，是這次執行的**收據**：每一個吃進去的檔案、每一個參數、每一個產出的 md5 全部記在裡面。它很小，要進 git。於是 git 裡的任何一個版本都完整回答了「這個模型是用哪一版資料、哪些參數、哪一版程式跑出來的」。

<ac-callout type="note" title="看實際的管線檔與輸出（選讀，可以跳過）" collapsed>

```yaml
stages:
  train:
    cmd: python train.py
    deps:
      - data/raw.csv
      - train.py
    params:
      - train.max_depth
      - train.n_estimators
    outs:
      - model.pkl
    metrics:
      - metrics.json
```

`cmd` 是要跑的指令、`deps` 是吃什麼、`params` 是從 `params.yaml` 讀哪些設定、`outs`／`metrics` 是吐出什麼。什麼都沒改再跑一次：

```bash
$ dvc repro
'data/raw.csv.dvc' didn't change, skipping
Stage 'train' didn't change, skipping
Data and pipelines are up to date.
```

</ac-callout>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dvc-basics/dvc-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 3️⃣ 節：寫管線、重跑檢查、讀收據</a>

## 05 · 管線的價值不是「一鍵重跑」，是「不跑」

真實管線不會只有一步。notebook 把它拆成兩個 stage：prepare 把原始資料切成訓練用和測試用兩份（2000 列 → 1500／500），train 讀那兩份訓練。**你不用寫執行順序**——DVC 從「誰吃誰的產出」自己推出來，畫出來的流程圖因此永遠跟真正跑的東西一致，不會像投影片上的架構圖那樣過期。

拆開之後最有感的一件事：**只改參數，切資料那一步不會重做**。把 `max_depth`（控制模型複雜度的一個訓練參數）從 4 改成 8 再 repro：prepare 跳過，只有 train 重跑，AUC 0.97016。實測只重跑 train 是 1.9 秒；改到資料、兩個 stage 都要跑是 4.9 秒。這裡差的是三秒，在真實專案裡可能是三十秒與三小時的差別，管線越長、前面的步驟越重，省下來的越多。

還有一個：把 `max_depth` **改回**剛剛跑過的值再 repro，train 連跑都不用跑——這組「吃的東西＋參數」DVC 以前算過，它直接把當時的模型從 cache 撈回來。來回比較兩組參數時，第二次之後都是瞬間完成。

<ac-callout type="note" title="看實際的流程圖與輸出（選讀，可以跳過）" collapsed>

```bash
$ dvc dag
+------------------+
| data/raw.csv.dvc |
+------------------+
          *
    +---------+
    | prepare |
    +---------+
          *
      +-------+
      | train |
      +-------+

$ dvc repro                                  # 只把 max_depth 改成 8
'data/raw.csv.dvc' didn't change, skipping
Stage 'prepare' didn't change, skipping      # ← 依賴一個字都沒變
Running stage 'train':
> python train.py
auc = 0.97016

$ dvc repro                                  # 改回剛跑過的值
Stage 'prepare' didn't change, skipping
Stage 'train' is cached - skipping run, checking out outputs
```

</ac-callout>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dvc-basics/dvc-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 5️⃣ 節：兩個 stage、跳過與從 cache 撈回</a>

## 06 · 這次改動換到了什麼？

改完參數重跑之後，DVC 可以直接列出「參數差在哪、分數差在哪」。實測把 `max_depth` 從 4 改成 12：AUC 從 0.95318 變成 0.97287，差 0.01969。注意這一輪**沒有任何一份資料被複製**——資料的 md5 沒變，DVC 認得出是同一份。<strong>參數的版本與資料的版本，是分開追蹤的兩件事。</strong>

但如果你想試十二組參數呢？每試一組就存一個版本，git 的歷史會多出十二個沒人想看的版本。DVC 的**實驗**功能就是為這件事存在的：它暫時換掉參數、跑一次管線、把結果記成一個實驗（記下來了，但不算 git 的版本），最後把所有實驗排成一張表讓你比。試錯的過程不會弄髒 git 的歷史；覺得某一組值得留下來，再把它正式存成一個版本。實測 `max_depth` 6、12、20 的 AUC 分別是 0.96376、0.97287、0.97063。

<ac-callout type="note" title="看實際的比較與實驗表（選讀，可以跳過）" collapsed>

```bash
$ dvc params diff
Path         Param            HEAD    workspace
params.yaml  train.max_depth  4       12

$ dvc metrics diff
Path          Metric    HEAD     workspace    Change
metrics.json  auc       0.95318  0.97287      0.01969

$ dvc exp run --set-param train.max_depth=6
$ dvc exp run --set-param train.max_depth=20
$ dvc exp show --only-changed
  Experiment                 Created        auc   train.max_depth
  workspace                  -          0.97063   20
  master                     05:15 AM   0.97287   12
  ├── d4186d7 [blunt-torc]   05:15 AM   0.97063   20
  └── 9285a95 [gaunt-debs]   05:15 AM   0.96376   6
```

`HEAD` 是上一個 commit，`workspace` 是資料夾裡現在的樣子。要把某個實驗留下來，用 `dvc exp branch <實驗名>`。

</ac-callout>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dvc-basics/dvc-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 4️⃣ 與 6️⃣ 節：比較兩版與實驗</a>

## 07 · 同事 clone 完之後，資料從哪來

到這裡為止，資料都只在你這台電腦的 cache 裡。同事 clone 專案只會拿到指標檔——這就是**遠端**的工作：一個大家共用、放檔案本體的地方。它可以是雲端儲存，**也可以只是一個共用資料夾**；對 DVC 來說差別只有一行網址，而這個設定會進 git，所以團隊每個人 clone 完，自動用同一個遠端。打開遠端看，裡面跟 cache 一模一樣，也是用 md5 當檔名：**遠端就是 cache 的另一份拷貝**。

notebook 接著把 cache 與所有資料檔**整個刪掉**，模擬「同事剛 clone 完」，再請 DVC 從遠端拉回來：原始資料、切好的兩份資料、`model.pkl` 全都回來了。所以新同事只要三步：clone、進到專案資料夾、請 DVC 把資料拉下來。沒有「請找 Alice 要那份 CSV」。

**但這也代表一件事**：git 推上去之後，別忘了也請 DVC 把內容推上遠端。只推了 git，上去的只有指標檔，同事拉的時候只會拿到一句「檔案不在本機也不在遠端」。交代 AI 時可以這樣說：「請把這次的程式和資料都推上去，git 一次、DVC 一次，做完把 DVC 推了幾個檔案給我看。」

<ac-callout type="note" title="看實際的遠端設定與推拉（選讀，可以跳過）" collapsed>

```bash
dvc remote add -d storage s3://my-bucket/dvcstore
dvc remote add -d storage /mnt/nas/dvcstore   # 本課用這種，看得見裡面

$ dvc push
5 files pushed

$ dvc pull
A       data/raw.csv
A       data/test.csv
A       data/train.csv
A       model.pkl
5 files fetched and 4 files added
```

`-d` 是設成預設遠端，設定寫進 `.dvc/config`，這個檔會進 git。

</ac-callout>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dvc-basics/dvc-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 7️⃣ 節：推上遠端、刪光、拉回來</a>

## 08 · 那 MLflow 呢？兩個一起用，接點只有一行

這個主題的第 1、2 課你用 MLflow 記過訓練。DVC 跟 MLflow **不是二選一**——它們管的是不同的東西：

<ac-legacy>
<table class="cmp">
  <tr><th></th><th>DVC</th><th>MLflow</th></tr>
  <tr><td>管什麼</td><td class="b">檔案的版本、管線的可重現</td><td class="o">實驗的紀錄、模型的註冊</td></tr>
  <tr><td>綁在哪</td><td class="b">git 的版本</td><td class="o">run</td></tr>
  <tr><td>典型問題</td><td>「上個月那版資料在哪？」「這步要不要重跑？」</td><td>「哪一次跑的 AUC 最高？當時參數是什麼？」</td></tr>
  <tr><td>存什麼</td><td>資料、模型檔、中間產出（用 md5 當檔名）</td><td>參數、指標、模型版本</td></tr>
  <tr><td>誰在用</td><td>整個團隊共用一份資料</td><td>每個人的每一次訓練</td></tr>
</table>
</ac-legacy>

接點只有一件事：在 MLflow 的 run 裡，記下這次用的資料 md5 和程式在 git 裡的版本。半年後看到某個 run，你可以把 git 切回那個版本、請 DVC 還原當時的資料、再 repro 一次——而且因為 md5 對得上，你會拿到**一模一樣**的模型。**這就是「可重現」的完整定義**：程式、資料、參數、產出四樣都能指名道姓，少一樣都做不到。

<ac-callout type="note" title="看實際的程式（選讀，可以跳過）" collapsed>

```python
md5 = yaml.safe_load(open("data/raw.csv.dvc"))["outs"][0]["md5"]

with mlflow.start_run():
    mlflow.log_param("data_md5", md5)                 # 用了哪一份資料
    mlflow.log_param("git_commit", git_short_sha())   # 用了哪一版程式
    mlflow.log_metric("auc", metrics["auc"])
```

</ac-callout>

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dvc-basics/dvc-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 8️⃣ 節：把 md5 記進 MLflow run</a>

## 09 · 哪一步會重跑：自己改、自己按 repro

第 04、05 節的規則只有一條：DVC 只比對每個 stage 宣告過的東西，對得上就跳過，對不上才跑。下面是一條 prepare → train → 評估的示意管線：先猜一題，再自己開關 `dvc.yaml` 的宣告、改工作區（你資料夾裡現在的檔案），按 repro，看每一步重跑還是跳過，以及模型和評估結果有沒有跟上。

<ac-widget src="./widgets/repro-sim.js" title="示意管線：改一樣東西，按 repro" height="720">

（互動載入不了時的文字版。這是照第 04、05 節的規則做的簡化示意，不是實測；評估 stage 是假設你請人在 train 後面加的，讀模型檔和測試用的那份資料做評估。）

起點是 prepare 和 train 已經用「資料原版、max_depth 4、新參數舊值」跑過一次，評估 stage 剛加上、還沒跑過。互動裡可以開關兩個宣告（train 宣告了新參數、評估宣告吃模型檔），改三樣工作區（原始資料改一格標籤、max_depth、新參數換值），再按 repro。試得出四種情況：

- **新參數換了值，train 卻被跳過**：train 沒宣告新參數時，換值後 train 寫著「沒變，跳過」，模型還是舊值做的，也沒有錯誤訊息。打開宣告再換一次，train 就重跑。
- **模型換了，評估卻被跳過**：評估沒宣告吃模型檔時，改 max_depth 後 train 重跑，評估卻被跳過，留下的評估結果是上一個模型的。打開宣告，它會跟著重跑。所以評估 stage 交回來說「有跑到、沒報錯」還不夠：第一次一定會跑，要改一次 max_depth，看它有沒有跟著重跑。
- **改回以前跑過的 max_depth**：train 直接從 cache 撈回當時的模型，不用再訓練。
- **改到資料**：prepare 和 train 都重跑；只改參數時 prepare 會跳過。

</ac-widget>

想自己動手跑，可以到實驗場：<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dvc-basics/dvc-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 9️⃣ 節與末節的三個挑戰（附折疊解答）</a>

## 10 · 情境測驗

離開前試試看：下面的情境都真的會遇到。每題選一個你認為的最佳做法，選了馬上知道對不對。

<ac-quiz id="quiz" title="情境測驗">
<script type="application/json">
{
 "questions": [
  {
   "type": "single",
   "q": "團隊的專案裡有一個 800 MB 的訓練資料檔，已經交給 git 管了半年，現在 clone 一次要十分鐘。你要怎麼收拾？",
   "options": [
    "把檔案刪掉再存一個版本，專案就會瘦回來",
    "搬到共用磁碟機、寫清楚路徑，不進版本控制",
    "讓 git 不再追蹤它，改交給 DVC 並推上遠端",
    "壓縮成小一點的檔再存，舊版本也一起壓"
   ],
   "answer": 2,
   "explain": "第 01 節：**git 的歷史不會縮小**——刪掉只是新增一個「這個檔不見了」的版本，那 800 MB 還是躺在每個人下載的歷史裡。所以「讓 git 不再追蹤它」解決的是未來：交給 DVC 之後，往後每一版資料在 git 裡只剩一個 89 bytes 的指標檔，改一格也只差一行 md5。搬到共用磁碟機確實讓專案變小，但也把版本資訊整個丟掉了——半年後沒人答得出「當時那個模型是用哪一版資料訓的」。壓縮救不了：壓完還是幾百 MB，而且每改一格就整個變一份，git 反而更存不動。"
  },
  {
   "type": "single",
   "q": "你請 AI 把 `raw.csv` 交給 DVC 管，它回報「完成了」。你請它給你看哪一樣，最能相信它真的做到了？",
   "options": [
    "git 裡只剩一個記著 md5 的小指標檔",
    "資料夾裡的原始資料還在，內容也正確",
    "整個過程跑完，沒有出現任何錯誤訊息",
    "原始資料改了帶日期的新檔名，舊版另存"
   ],
   "answer": 0,
   "hint": "回到第 01 節：交給 DVC 之後，git 負責的是哪一半？",
   "explain": "第 01 節：交給 DVC 之後，**git 只負責「這是哪一版檔案」**——存一個記著 md5 的小文字檔，而且指標檔的大小跟資料完全無關（本課是 89 bytes）。看到 git 裡只有這個小檔、沒有那份大資料，才證明交接做到了。原始資料本來就在資料夾裡，交沒交給 DVC 都一樣；沒有錯誤訊息只說明沒出錯，不說明做了什麼；改檔名另存正是開頭那種「raw_final_v2_修正版.csv」的做法，DVC 要取代的就是它。"
  },
  {
   "type": "single",
   "q": "同事照著說明做「重現三個月前那次實驗」：把 git 切回當時的版本，直接執行訓練程式，AUC 卻跟當時記錄的 0.953 差很多。過程中沒有任何錯誤訊息。第一件該做的事是？",
   "options": [
    "檢查套件版本，一定是升級改了預設值",
    "多跑幾次取平均，單次結果本來就會晃",
    "回報版本標錯了，請當初的人重新確認",
    "請 DVC 檢查狀態，多半是資料沒有還原"
   ],
   "answer": 3,
   "explain": "第 03 節：切版本永遠是兩步。只切了 git，換掉的只有指標檔，原始資料仍然是最新那一份——**而 git 不會警告你，因為它根本不追蹤這個檔**。唯一會講話的是 DVC：請它檢查狀態，它會說檔案跟指標檔對不上；接著請它還原，就從 cache 放回來了。套件版本值得懷疑但排在後面，先排除便宜的可能性。多跑幾次取平均是把問題掩蓋掉：同樣的輸入該有同樣的輸出。說版本標錯沒有根據，錯的是「只回去了一半」。"
  },
  {
   "type": "single",
   "q": "你把新版資料存好版本、把 git 推上去。同事 clone 下來，請 DVC 從遠端拉資料，拿到這個錯誤。原因與修法是？",
   "options": [
    "你只推了 git，內容還在你的 cache 裡",
    "同事那邊沒設遠端，請他自己加一個",
    "指標檔的 md5 算錯了，重新交給 DVC",
    "同事忘了先還原，先還原再拉一次"
   ],
   "answer": 0,
   "code": "$ dvc pull\nEverything is up to date.\nWARNING: Some of the cache files do not exist neither locally nor on remote. Missing cache files:\nmd5: 65eea634c19580aa1c6fec509f4a181f\nERROR: failed to pull data from the cloud - Checkout failed for following targets:\ndata/raw.csv\nIs your cache up to date?\n<https://error.dvc.org/missing-files>",
   "explain": "訊息的結論是：「這些檔案在本機和遠端都不存在」。第 07 節：git 推上去的只有指標檔，**內容要另外請 DVC 推上遠端**，補推一次就好。遠端的設定會進 git，同事 clone 完就有，不用自己加。md5 是照內容算出來的，不會「算錯」，重新交一次只會得到一模一樣的指標檔。還原是從**本機的 cache** 放回來，同事的 cache 裡根本沒有這份內容，順序換了也沒用。"
  },
  {
   "type": "single",
   "q": "你要試 12 組 `max_depth`，最後只留最好的那一組。前面 4 個 stage（下載、清洗、特徵、切分）跑一輪要 20 分鐘，訓練只要 2 秒。最有效率、又不會弄髒 git 歷史的做法是？",
   "options": [
    "每一組存一個版本，之後再一組組比較",
    "先跑一次管線，再用實驗功能試 12 組比表",
    "寫迴圈直接執行訓練程式，印出結果自己挑",
    "每一組另開一份專案資料夾，各自重跑管線"
   ],
   "answer": 1,
   "explain": "兩件事同時成立才是好答案。**效率**（第 05 節）：`max_depth` 只是訓練那一步的參數，前 4 個 stage 宣告的東西完全沒變，repro 會一路跳過——20 分鐘只付一次，之後每組只花 2 秒。**乾淨**（第 06 節）：實驗功能把每次結果記成實驗而不是 git 的版本，排成一張表比完，只有贏家正式存成版本。每組存一個版本會多出一堆沒人想看的版本。直接跑訓練程式最快，但繞過了管線：這 12 次用的是哪一版資料，沒有任何紀錄。每組另開資料夾各自重跑，前 4 個 stage 也要各跑一次，20 分鐘付 12 次。"
  }
 ]
}
</script>
</ac-quiz>
