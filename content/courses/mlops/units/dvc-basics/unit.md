---
title: "DVC 資料版本控制：資料與模型也要有 git"
summary: "git 只存 89 bytes 的指標檔，470 KB 的資料放 cache；改一格資料 git diff 只有一行 md5，git checkout＋dvc checkout 就回到上個月； dvc.yaml 管線依賴沒變就 skip、params／metrics diff 一眼看出調參前後，push 到遠端同事 pull 就有。"
legacy_lab:
  path: content/mlops/dvc-basics/dvc-basics_ext.py
  kind: external
legacy_assets: [legacy.css, legacy.js]
---

<!-- 由 tools/migrate-legacy 從舊課 mlops/dvc-basics（tag legacy-2026-12-10）轉換而來。 -->

你的程式碼有 git，每一行改動都查得到。那**資料**呢？300 MB 的訓練資料丟進 git，clone 一次十分鐘、`git diff` 給你看兩百萬行亂碼；500 MB 的模型檔每訓練一次多一份，半年後 repo 變 40 GB。於是大家的資料夾裡開始出現 `raw_final_v2_修正版.csv`。DVC 的解法只有一句話：<strong>git 只存一個小小的指標檔，真正的檔案放在別的地方。</strong>這台時光機是 notebook 跑出來的四個 commit——點一個版本，看 git 裡到底存了什麼：

<ac-legacy>
<div class="hero-demo" id="tm">
  <div class="cap">四個 COMMIT（點一個看內容）</div>
  <div class="rail" id="tm-rail"></div>
  <div class="panes">
    <div class="pane git"><span class="ptag">GIT 裡存的</span><pre id="tm-git"></pre></div>
    <div class="pane cache"><span class="ptag">.DVC/CACHE 裡存的</span><pre id="tm-cache"></pre></div>
    <div class="pane ws"><span class="ptag">DVC CHECKOUT 之後的工作區</span><pre id="tm-ws"></pre></div>
  </div>
  <p class="say" id="tm-say"></p>

  <div class="hr"></div>
  <div class="cap">那「要不要重跑」呢？改一樣東西，按下 DVC REPRO</div>
  <div class="chips" id="tm-chips"></div>
  <div class="out"><pre id="tm-out"></pre></div>
  <p class="tally" id="tm-tally"></p>
</div>
</ac-legacy>

<ac-callout type="note">

md5、檔案大小、AUC、每一行終端機輸出都是 notebook 的實測結果（DVC 3.67.1）；你自己跑會拿到一樣的 md5——這正是「內容定址」的意思。

</ac-callout>

## 01 · git 不是設計來裝資料的

git 之所以快，是因為它假設你放的是**文字**：它會存差異、會壓縮、會讓你看得懂每一次改了什麼。二進位大檔完全踩在這些假設的反面——存不了差異（每一版都是完整一份）、壓不動、diff 出來沒有意義，而且 **git 的歷史是不會縮小的**：你今天刪掉那個 800 MB 的檔案，它還是躺在每一個人的 `.git` 裡，永遠。

DVC 的做法是把「檔案」跟「這是哪一版檔案」拆成兩件事。**git 只負責後者**——存一個記著 md5 的小文字檔；檔案本身交給 DVC 放進 cache 與遠端儲存。本課的實測：

<ac-legacy>
<table class="cmp">
  <tr><th></th><th>大小</th><th>誰在管</th></tr>
  <tr><td>訓練資料 <span class="kbd">data/raw.csv</span></td><td class="o">470,591 bytes（460 KB）</td><td class="o">DVC（cache ＋ 遠端）</td></tr>
  <tr><td>指標檔 <span class="kbd">data/raw.csv.dvc</span></td><td class="b">89 bytes</td><td class="b">git</td></tr>
  <tr><td>跑完四個版本後的 <span class="kbd">.git</span></td><td class="b">348 KB</td><td class="b">git</td></tr>
  <tr><td>同時期的 <span class="kbd">.dvc/cache</span></td><td class="o">2,092 KB</td><td class="o">DVC</td></tr>
</table>
</ac-legacy>

把 460 KB 換成 460 GB，`.git` 還是那個大小——**指標檔的大小跟資料完全無關**。這就是全部的魔法，剩下的都是這件事的推論。

<strong>那 Git LFS 呢？</strong>LFS 解決的是同一個容量問題，但它到此為止。DVC 多做了兩件事：**①** 遠端可以是你自己的 S3／GCS／NAS，不必買 LFS 的儲存配額；**②** 它還管**管線**——哪一版資料配哪一版程式產出哪一個模型、以及「這一步到底要不要重跑」。後面五節講的全是這一半，而那一半 LFS 沒有。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dvc-basics/dvc-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 0️⃣ 節：開一個真的 git repo，跑 dvc init</a>

## 02 · 一個指令，三件事

```bash
$ dvc add data/raw.csv
To track the changes with git, run:

	git add data/.gitignore data/raw.csv.dvc
```

`dvc add` 做完這三件事：算出檔案的 md5 並把**檔案本身**複製進 `.dvc/cache`、產生指標檔 `data/raw.csv.dvc`、在 `data/.gitignore` 加一行 `/raw.csv` **叫 git 不要碰這個大檔**。指標檔整個就這 5 行：

```yaml
outs:
- md5: 8445065497d9a2aa59d1ee84e100dc5d
  size: 470591
  hash: md5
  path: raw.csv
```

然後看 cache 裡那個檔名：`.dvc/cache/files/md5/84/45065497d9a2aa59d1ee84e100dc5d`——前兩碼當資料夾、剩下的當檔名，**合起來就是指標檔裡那串 md5**。這叫**內容定址**，兩個直接的好處：同樣的內容只會存一份（十個人各自 add 同一份資料，cache 裡還是一份）；檔案在不在、有沒有被動過，比對 md5 就知道，**不需要相信檔名或修改時間**。

資料改了會怎樣？notebook 裡把 2000 列中的一格標籤翻掉，重新 `dvc add`，然後看 `git diff`：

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

<strong>整個 diff 就是一行。</strong>資料的改動在 code review 裡是一行，不是兩百萬行亂碼——但那一行足以精確指出「是哪一份資料」。同時 cache 裡變成**兩份**內容：舊的沒有被覆蓋掉，所以下一節回得去。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dvc-basics/dvc-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 1️⃣ 節：指標檔、.gitignore、cache 一次看完</a>

## 03 · 切版本永遠是兩步

這是新手最容易掉進去的一個洞，先把規則寫死：<strong>git 管指標檔，DVC 管檔案本身，所以切版本要兩個動作。</strong>

```bash
$ git checkout e713732 -- data/raw.csv.dvc     # ← 只有指標檔回到 v1
$ dvc status
data/raw.csv.dvc:
	changed outs:
		modified:           data/raw.csv          # ← DVC 在說：檔案跟指標檔對不上了

$ dvc checkout                                 # ← 資料才真的變回去
M       data/raw.csv
```

中間那個狀態很危險：指標檔已經是 v1 的，但 `data/raw.csv` 還是新的那一份，**而 git 一句話都不會說**——它根本不知道有這個檔案存在。你會拿舊程式配新資料訓練，然後對著一個「重現不出來」的數字抓半天。

唯一會告訴你的是 `dvc status`。所以請把它變成肌肉記憶：<strong>每次 `git checkout` 之後，接一句 `dvc status`</strong>；看到 `modified` 就 `dvc checkout`。還原是從 cache 直接複製的，不重算、不連網，大檔案也是一瞬間。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dvc-basics/dvc-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 2️⃣ 節：把「中間狀態」實際演一次</a>

## 04 · `dvc.yaml`：把「模型是怎麼來的」寫下來

版本控制只解決了一半的問題。另一半是：<strong>這個模型是怎麼來的？</strong>`dvc.yaml` 用很像 Makefile 的方式描述一條管線。一個 **stage** 要講四件事：

<ac-legacy>
<table class="cmp">
  <tr><th>欄位</th><th>意思</th><th>為什麼重要</th></tr>
  <tr><td class="b">cmd</td><td>要跑的指令</td><td>就是你平常在終端機打的那行，程式完全不用知道 DVC 存在</td></tr>
  <tr><td class="b">deps</td><td>這一步吃什麼（資料、程式）</td><td><b>任何一個變了才需要重跑</b></td></tr>
  <tr><td class="b">params</td><td>從 <span class="kbd">params.yaml</span> 讀哪些設定</td><td>參數變了也要重跑；<b>沒宣告的參數 DVC 看不見</b></td></tr>
  <tr><td class="b">outs / metrics</td><td>這一步吐出什麼</td><td>產物交給 DVC 管：自動進 cache、自動 gitignore</td></tr>
</table>
</ac-legacy>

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
      - model.pkl        # ← 模型檔也歸 DVC 管，這就是課名的「模型」那一半
    metrics:
      - metrics.json
```

`dvc repro` 會走過每個 stage，比對 `deps` 與 `params` 的 md5：<strong>對得上就跳過，對不上才跑 `cmd`</strong>。實測第一次 2.2–2.6 秒（真的訓練），第二次 0.5–0.6 秒、什麼都沒跑：

```bash
$ dvc repro
'data/raw.csv.dvc' didn't change, skipping
Stage 'train' didn't change, skipping
Data and pipelines are up to date.
```

跑完會多一個 `dvc.lock`——這次執行的**收據**：每一個依賴、每一個參數、每一個產物的 md5 全部記在裡面。它很小，**要進 git**；`model.pkl` 與 `metrics.json` 則被自動寫進 `.gitignore`。於是任何一個 commit 都完整回答了「這個模型是用哪一版資料、哪些參數、哪一版程式跑出來的」。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dvc-basics/dvc-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 3️⃣ 節：寫 dvc.yaml、跑 repro、讀 dvc.lock</a>

## 05 · 管線的價值不是「一鍵重跑」，是「不跑」

真實管線不會只有一步。notebook 把它拆成兩個 stage：`prepare` 讀原始資料切成訓練／測試集（2000 列 → train 1500 / test 500），`train` 讀那兩個檔訓練。**你不用宣告執行順序**——DVC 從「誰吃誰的產物」自己推出來，`dvc dag` 畫出來的圖因此永遠跟真正跑的東西一致，不會像投影片上的架構圖那樣過期。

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
```

拆開之後最有感的一件事：**只改參數，切分資料那一步不會重做**。

```bash
$ dvc repro                                  # 只把 max_depth 改成 8
'data/raw.csv.dvc' didn't change, skipping
Stage 'prepare' didn't change, skipping      # ← 依賴一個字都沒變
Running stage 'train':
> python train.py
auc = 0.97016
```

實測：只重跑 `train` 是 1.9 秒；改到資料、兩個 stage 都要跑是 4.9 秒。這裡差的是三秒，在真實專案裡是三十秒與三小時的差別——而且管線越長、前面的步驟越重（資料清洗、特徵工程、embedding），省下來的越多。

還有一個更狠的：把 `max_depth` **改回**剛剛跑過的值再 repro——

```bash
$ dvc repro
Stage 'prepare' didn't change, skipping
Stage 'train' is cached - skipping run, checking out outputs
```

<strong>`is cached`</strong>：這組依賴＋參數的組合 DVC 以前算過，它直接把當時的產物從 cache 撈回來，連跑都不用跑。這叫 **run cache**——來回比較兩組參數時，第二次之後都是瞬間完成。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dvc-basics/dvc-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 5️⃣ 節：兩個 stage、dag、skip 與 run cache</a>

## 06 · 這次改動換到了什麼？

改完參數重跑之後，兩個指令直接告訴你差在哪——比的是**工作區**與 <strong>HEAD（上一個 commit）</strong>：

```bash
$ dvc params diff
Path         Param            HEAD    workspace
params.yaml  train.max_depth  4       12

$ dvc metrics diff
Path          Metric    HEAD     workspace    Change
metrics.json  auc       0.95318  0.97287      0.01969
```

`Change` 那一欄是 DVC 幫你算的，可以直接貼進 PR 描述裡。注意這一輪**沒有任何一份資料被複製**——資料的 md5 沒變，DVC 認得出來是同一份。<strong>參數的版本與資料的版本，是分開追蹤的兩件事。</strong>

但如果你想試十二組參數呢？照上面那套「改 `params.yaml` → repro → commit」，你的 git 歷史會多出十二個沒人想看的 commit。`dvc exp run` 就是為這件事存在的：

```bash
$ dvc exp run --set-param train.max_depth=6
$ dvc exp run --set-param train.max_depth=20
$ dvc exp show --only-changed
  Experiment                 Created        auc   train.max_depth
  workspace                  -          0.97063   20
  master                     05:15 AM   0.97287   12
  ├── d4186d7 [blunt-torc]   05:15 AM   0.97063   20
  └── 9285a95 [gaunt-debs]   05:15 AM   0.96376   6
```

它暫時換掉參數、跑一次管線、把結果存成一個**實驗**（掛在 git 上但不是 commit），`dvc exp show` 再把它們排成一張表（`--only-changed` 讓表只留有變動的欄位，不然沒動的參數會塞滿畫面）。試錯的過程不會弄髒 git 歷史；覺得某一組值得留下來，`dvc exp branch <實驗名>` 把它變成真正的分支。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dvc-basics/dvc-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 4️⃣ 與 6️⃣ 節：diff 與 dvc exp</a>

## 07 · 同事 clone 完之後，資料從哪來

到這裡為止，資料都只在你這台機器的 `.dvc/cache` 裡。同事把 repo clone 下來只會拿到指標檔——這就是 **remote** 的工作：一個放「內容」的地方。它可以是 S3、GCS、Azure、SSH、HTTP，**也可以只是一個資料夾**（NAS、共用磁碟機都算）。對 DVC 來說差別只有那一行網址：

```bash
dvc remote add -d storage s3://my-bucket/dvcstore
dvc remote add -d storage gs://my-bucket/dvcstore
dvc remote add -d storage ssh://user@host/path
dvc remote add -d storage /mnt/nas/dvcstore   # 本課用這種，看得見裡面

$ dvc push
5 files pushed
```

`-d` 是 default 的意思，設定寫進 `.dvc/config`——**這個檔會進 git**，所以團隊裡每個人 clone 完自動吃到同一個遠端。打開遠端資料夾看，裡面是跟 cache 一模一樣的 `files/md5/46/4179a42e1b28…` 結構：**遠端就是 cache 的另一份拷貝**，沒有資料庫、沒有中繼服務。換成 S3 的話，這些就是 bucket 裡的 object key。

notebook 接著把 `.dvc/cache` 與所有資料檔**整個刪掉**，模擬「同事剛 clone 完」的狀態，然後：

```bash
$ dvc pull
A       data/raw.csv
A       data/test.csv
A       data/train.csv
A       model.pkl
5 files fetched and 4 files added
```

資料與模型都回來了。所以**新同事的完整流程就是三行**：`git clone` → `cd` → `dvc pull`。沒有「請找 Alice 要那份 CSV」，也沒有 `raw_final_v2_真的最終版.csv`。**但這也代表一件事**：`git push` 之後別忘了 `dvc push`——只推指標檔不推內容，對方 pull 下來只會拿到一句「檔案不在本機也不在遠端」。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dvc-basics/dvc-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 7️⃣ 節：push、刪光、pull 回來</a>

## 08 · 那 MLflow 呢？兩個一起用，接點只有一行

這個主題的第 1、2 課你用 MLflow 記過訓練。DVC 跟 MLflow **不是二選一**——它們管的是不同的東西：

<ac-legacy>
<table class="cmp">
  <tr><th></th><th>DVC</th><th>MLflow</th></tr>
  <tr><td>管什麼</td><td class="b">檔案的版本、管線的可重現</td><td class="o">實驗的紀錄、模型的註冊</td></tr>
  <tr><td>綁在哪</td><td class="b">git commit</td><td class="o">run id</td></tr>
  <tr><td>典型問題</td><td>「上個月那版資料在哪？」「這步要不要重跑？」</td><td>「哪一次跑的 AUC 最高？當時參數是什麼？」</td></tr>
  <tr><td>存什麼</td><td>資料、模型檔、中間產物（內容定址）</td><td>params、metrics、artifacts、模型版本與 alias</td></tr>
  <tr><td>誰在用</td><td>整個團隊共用一份資料</td><td>每個人的每一次訓練</td></tr>
</table>
</ac-legacy>

```python
md5 = yaml.safe_load(open("data/raw.csv.dvc"))["outs"][0]["md5"]

with mlflow.start_run():
    mlflow.log_param("data_md5", md5)                 # 用了哪一份資料
    mlflow.log_param("git_commit", git_short_sha())   # 用了哪一版程式
    mlflow.log_metric("auc", metrics["auc"])
```

就這一行。半年後看到某個 run，你可以 `git checkout <git_commit>` 拿回當時的程式與指標檔、`dvc checkout` 拿回當時的資料、`dvc repro` 重跑一次——而且因為 md5 對得上，你會拿到**一模一樣**的模型。**這就是「可重現」的完整定義**：程式、資料、參數、產物四樣都能指名道姓，少一樣都做不到。

<a class="golab" href="https://molab.marimo.io/github/skmygo/agentclass/blob/legacy-2026-12-10/content/mlops/dvc-basics/dvc-basics_ext.py" target="_blank" rel="noopener">到 notebook 的 8️⃣ 節：把 md5 記進 MLflow run</a>

## 09 · 三個判斷：新參數、新 stage、半年後的 run

把前面八節放在一起用一次：下面三題各是一件請人做完、交回來給你看的事，選完就看得到結果。

<ac-widget src="./widgets/dvc-judge.js" title="三個判斷：新參數、新 stage、半年後的 run" height="640">

（互動載入不了時的文字版。三題裡交回來的寫法與紀錄都是假設的情況，判準照第 02、04、05、08 節的說明。）

- **新參數有沒有生效**：你請人在訓練裡加一個新的參數，交回來說程式讀了它、params.yaml 也寫了。你換了它的值再 dvc repro，train 這一步卻寫著 didn't change, skipping。這代表 dvc.yaml 的 params 沒宣告它，DVC 看不見它變了（第 04 節），模型還是舊的，dvc.lock 也沒記到它；請他補上宣告再重跑。反過來，宣告了但程式沒讀，train 會重跑，可是程式沒用到這個值，模型不會因為它而不同，重跑了不代表換值有作用。兩處都做到，換值才會重跑、模型才會換。
- **新的 stage 接好了沒**：你請人在 train 後面加一個讀 model.pkl 和 data/test.csv 的評估 stage，交回來說 dvc repro 有跑到、沒報錯。新的 stage 第一次一定會跑，兩種寫法的 dvc repro 結果一樣，分不出好壞。要看 dvc dag 裡它接在 train 下面（第 05 節：DVC 照誰吃誰的產物推出順序，不用另外寫順序），再改一次 max_depth 重跑，它要跟著 train 重跑。若它只宣告了評估程式，改參數時 train 重跑、評估卻被跳過，留下的評估結果是上一個模型的，而且沒有任何錯誤訊息。
- **這個 run 半年後重現得出來嗎**：交回來的 MLflow run 記了 auc、資料檔名、訓練日期。先不接受，請他補上資料的 md5 和當時的 git commit。檔名不算證據：改一格，檔名沒變、內容已經是另一份，DVC 只認 md5（第 02 節）。commit 讓你找得到程式、參數和記著模型 md5 的 dvc.lock；資料的 md5 讓你當場比對用的是不是同一份資料，不必靠「當時工作區應該是對的」。auc 只是拿來對照的：重跑出來數字一樣，不代表用的是同一份資料和程式。程式、資料、參數、產物四樣都能指名道姓，加上 auc 可以對照，才叫可重現（第 08 節）。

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
   "q": "團隊的 repo 裡有一個 800 MB 的訓練資料檔，已經 commit 進 git 半年了，現在 clone 一次要十分鐘。你要怎麼收拾？",
   "options": [
    "把檔案刪掉再 commit 一次，repo 就會瘦回來",
    "把資料搬到共用磁碟機，README 寫清楚路徑，不要進版本控制",
    "`git rm -r --cached` 把它從 git 追蹤中移除並 commit，然後 `dvc init`、`dvc add`、設一個遠端 `dvc push`——git 只留 89 bytes 的指標檔",
    "用 gzip 壓縮後再 commit，順便把歷史上的舊版本壓縮一遍"
   ],
   "answer": 2,
   "explain": "A 是最常見的誤解：**git 的歷史不會縮小**——刪掉只是新增一個「這個檔不見了」的 commit，那 800 MB 還是躺在每個人的 `.git` 裡（要真的移除得改寫歷史，全團隊重新 clone）。所以 C 的第一步 `git rm -r --cached` 只是「別再往前疊」，它解決的是未來；而把資料交給 DVC 之後，往後每一版資料在 git 裡都只有一行 md5 的差異。B 確實讓 repo 變小，但也把版本資訊整個丟掉了——半年後沒人答得出「當時那個模型是用哪一版資料訓的」，而這正是這堂課要解決的問題。D 壓縮救不了：CSV 壓完還是幾百 MB，而且壓縮後的二進位每改一格就整個變一份，git 反而更存不動。"
  },
  {
   "type": "single",
   "q": "你在一個既有專案裡第一次跑 `dvc add`，得到這個錯誤。最直接的修法是？",
   "options": [
    "先 `dvc init --force` 重新初始化，DVC 的設定壞掉了",
    "照訊息做：`git rm -r --cached 'data/raw.csv'` 並 commit，把它從 git 的追蹤名單移除，再 `dvc add` 一次",
    "手動在 `.gitignore` 加一行 `data/raw.csv`，git 就不會管它了",
    "用 `dvc add --force` 蓋過去"
   ],
   "answer": 1,
   "code": "$ dvc add data/raw.csv\nERROR:  output 'data/raw.csv' is already tracked by SCM (e.g. Git).\n    You can remove it from Git, then add to DVC.\n        To stop tracking from Git:\n            git rm -r --cached 'data/raw.csv'\n            git commit -m \"stop tracking data/raw.csv\"",
   "explain": "DVC 擋下來是有道理的：**同一個檔不能同時被 git 和 DVC 追蹤**，兩邊都想決定「這個檔該長什麼樣」，一 checkout 就打架。訊息本身已經把解法印出來了——`git rm -r --cached` 只把它從 git 的索引移除，**檔案本身不會被刪**（少了 `--cached` 才會真的刪檔，這是要看清楚的一個字）。C 是很多人的第一反應，但 `.gitignore` 對**已經被追蹤**的檔案無效——git 只用它來決定要不要追蹤「新」檔案，所以錯誤照樣出現。A 跟這個錯誤完全無關，DVC 的設定好好的。D 的 `--force` 在這裡繞不過去，因為衝突在 git 那邊不在 DVC 這邊。"
  },
  {
   "type": "single",
   "q": "同事照著 README 做「重現三個月前那次實驗」：`git checkout v1.2` 之後 `python train.py`，AUC 卻跟當時記錄的 0.953 差很多。過程中沒有任何錯誤訊息、沒有例外。第一件該做的事是？",
   "options": [
    "檢查 sklearn 版本，一定是套件升級改了預設值",
    "把 `random_state` 拿掉多跑幾次取平均，單次結果本來就會晃",
    "回報這個 tag 標錯了，請當初的人重新確認 commit",
    "跑 `dvc status`：多半是只做了 `git checkout`、忘了 `dvc checkout`，資料還停在最新版"
   ],
   "answer": 3,
   "explain": "「沒有錯誤訊息但數字對不上」是這個坑的招牌症狀。`git checkout` 只換了指標檔，`data/raw.csv` 仍然是最新那一份——**而 git 不會警告你，因為它根本不知道有這個檔**（它被寫在 `data/.gitignore` 裡）。唯一會講話的是 `dvc status`，它會印 `modified: data/raw.csv`；接著 `dvc checkout` 就從 cache 還原了。A 值得懷疑但排在後面：如果是套件升級，通常整組指標一起變，而且 `dvc.lock` 已經釘住了資料與參數，先排除便宜的可能性再說。B 是把問題掩蓋掉——本課的訓練有固定 `random_state`，同樣輸入就該有同樣輸出，「取平均」只會讓你永遠查不出根因。C 沒有根據，tag 指的 commit 本來就對，錯的是「工作區只回去了一半」。"
  },
  {
   "type": "single",
   "q": "你把新版資料 commit 完 `git push`，同事 clone 下來跑 `dvc pull` 拿到這個。原因與修法是？",
   "options": [
    "你只做了 `git push`：指標檔上去了、內容還在你的 `.dvc/cache` 裡——你要補一次 `dvc push`",
    "同事的 `.dvc/config` 沒設遠端，請他自己 `dvc remote add -d` 一個",
    "指標檔的 md5 算錯了，重新 `dvc add` 一次再 commit",
    "同事忘了 `dvc checkout`，先 checkout 再 pull"
   ],
   "answer": 0,
   "code": "$ dvc pull\nEverything is up to date.\nWARNING: Some of the cache files do not exist neither locally nor on remote. Missing cache files:\nmd5: 65eea634c19580aa1c6fec509f4a181f\nERROR: failed to pull data from the cloud - Checkout failed for following targets:\ndata/raw.csv\nIs your cache up to date?\n<https://error.dvc.org/missing-files>",
   "explain": "訊息直接說了：「這些 cache 檔在本機和遠端都不存在」，然後指名缺的那個 md5。git 與 DVC 是兩條各自獨立的推送管道——`git push` 送走的是指標檔與 `dvc.lock`，**460 MB 的內容要靠 `dvc push` 才會上遠端**。把 `dvc push` 加進你的收工習慣（或做成 pre-push hook / CI 的一步）就不會再犯。B 症狀不符：真的沒設遠端時錯誤是 `config file error: no remote specified`，而且遠端設定寫在會進 git 的 `.dvc/config` 裡，同事 clone 完就有了。C 沒有根據——md5 是算出來的不會「算錯」，重新 add 只會產生一模一樣的指標檔。D 順序反了也沒用：`dvc checkout` 是從**本機 cache** 還原，同事的 cache 裡根本沒有這份內容。"
  },
  {
   "type": "single",
   "q": "你要試 12 組 `max_depth`，最後只留最好的那一組。前面 4 個 stage（下載、清洗、特徵、切分）跑一輪要 20 分鐘，訓練只要 2 秒。最有效率、又不會弄髒 git 歷史的做法是？",
   "options": [
    "開 12 個 git 分支，每個分支改一次 `params.yaml` 再 `dvc repro`，最後 merge 贏的那個",
    "先 `dvc repro` 一次讓前 4 個 stage 進 cache，再跑 12 次 `dvc exp run --set-param train.max_depth=...`，用 `dvc exp show` 比較，最後 `dvc exp branch` 留下贏的那個",
    "寫一個 for 迴圈直接呼叫 `train.py` 12 次，把結果印出來自己挑",
    "每試一組就 `git commit` 一次，之後用 `git log` 配合 `dvc metrics diff` 回頭比較"
   ],
   "answer": 1,
   "explain": "兩件事同時成立才是好答案。**效率**：`max_depth` 只是 `train` 這一個 stage 的參數，前 4 個 stage 的依賴完全沒變，DVC 會一路印 `didn't change, skipping`——20 分鐘只付一次，之後每組只花 2 秒。**乾淨**：`dvc exp run` 把每次結果存成掛在 git 上的實驗而不是 commit，`dvc exp show` 一張表比完，只有贏家用 `dvc exp branch` 變成真正的分支。A 能動但 12 個分支的管理成本遠高於 12 個實驗，而且 merge 一堆 `dvc.lock` 是自找麻煩。C 最快但把管線繞過去了：這 12 次跑用的是哪一版資料、哪一版特徵程式，沒有任何紀錄，最後你會有一堆對不上來源的數字。D 弄髒歷史，而且 `metrics diff` 一次只比兩個版本，12 組要比 11 次。"
  }
 ]
}
</script>
</ac-quiz>
