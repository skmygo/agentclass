---
title: Dockerfile 與分層快取
summary: Dockerfile 一行指令一個建置步驟；某一步的輸入變了，它和後面每一步都要重做。把常變的檔案放到最後、用 .dockerignore 擋掉不該進映像的檔案，改程式後重新建置就不到一秒。
duration: 20
objectives:
  - 說出 Dockerfile 的 `FROM`、`WORKDIR`、`COPY`、`RUN`、`EXPOSE`、`CMD` 各做什麼，哪些會產生有大小的層
  - 讀懂 `docker build` 的輸出：`#N [k/n]`、`DONE 2.5s`、`CACHED`
  - 預測改了某個檔案之後哪幾步要重做，並調整指令順序讓 `pip install` 留在快取裡
  - 用 `.dockerignore` 把密碼、說明文件這類檔案擋在映像外
prereqs:
  - 讀過[看懂容器狀態與除錯](../lifecycle-debug/)
  - 會用 `docker run`、`docker logs`、`docker exec`
---

你在 hello-web 的首頁把「第 1 版」改成「第 2 版」——程式只動了一個字——重新 `docker build`，畫面卻又跑了一次 `pip install`，把 Flask 和它的 6 個依賴重新下載、安裝一遍。錄製用的主機上這一步要 2.5 秒；真實專案的依賴常是幾十個套件，每改一行程式就要等好幾分鐘。

下面是同一個專案連續兩次建置：第一次什麼都沒改，第二次只改了 `app.py`。按播放，注意 `RUN pip install` 那一步的結果。

<ac-terminal src="./runs/bad-order.json" step="2-3" rows="18">
</ac-terminal>

第一次每一步都是 `CACHED`，整個指令 653 ms；第二次 `COPY . .` 和 `RUN pip install` 都重做了，pip 那一步 `DONE 2.5s`，整個指令 3.30 秒。程式和套件明明無關，為什麼套件要重裝？這個單元先讀懂 Dockerfile 和建置輸出，再找出原因，最後把它修好。

## hello-web：五個檔案的 Flask 專案

整個單元都用這個專案。點檔名看內容；`Dockerfile` 每一行右邊的圓點是那一行的說明。

<ac-filetree title="hello-web 專案">

```tree
hello-web/
  app.py            # 網站本體
  requirements.txt  # 需要的 Python 套件
  README.md         # 專案說明
  .env              # 本機用的設定（含密碼）
  *Dockerfile       # 建置映像的步驟
```

```dockerfile title="hello-web/Dockerfile" ln
FROM python:3.13-slim  # [!note 基底映像（base image）：從官方的 Python 3.13 精簡版開始。它本身就由好幾層組成]
WORKDIR /app  # [!note 之後的指令都在映像裡的 /app 執行；目錄不存在就建立]
COPY . .  # [!note 把建置目錄（第一個 .）的所有檔案，複製到映像裡的目前目錄（第二個 .，也就是 /app）]
RUN pip install --no-cache-dir -r requirements.txt  # [!note 建置時在映像裡執行指令，裝好的套件留在這一層。--no-cache-dir 叫 pip 不要留下載暫存，映像小一點]
EXPOSE 8000  # [!note 標註程式聽 8000 埠。只是說明，不會真的開埠；開埠還是靠 docker run -p]
CMD ["python", "app.py"]  # [!note 容器啟動時預設執行的指令。docker run 時在映像名稱後面寫別的指令就會蓋掉它]
```

```python title="hello-web/app.py"
from flask import Flask

app = Flask(__name__)


@app.get("/")
def index():
    return "哈囉，這是 hello-web 第 1 版\n"


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8000)
```

```text title="hello-web/requirements.txt"
# 網站需要的套件
flask>=3.1,<4
```

```markdown title="hello-web/README.md"
# hello-web

一個最小的 Flask 網站，用來練習 Dockerfile 與建置快取。
```

```dotenv title="hello-web/.env"
DB_PASSWORD=change-me
```

</ac-filetree>

六個指令裡，`FROM` 決定從哪個映像開始，`COPY` 和 `RUN` 會改變檔案、產生有大小的層，`WORKDIR` 只建一個空目錄，`EXPOSE` 和 `CMD` 只寫進映像的設定。下面用真機輸出逐一驗證。

## 第一次建置：讀懂 BuildKit 的輸出

在專案目錄執行 `docker build -t hello-web .`：`-t hello-web` 是建好的映像名稱，最後的 `.` 是<ac-term>建置內容</ac-term>（build context）——要送給建置器的目錄。負責建置的元件叫 <ac-term>BuildKit</ac-term>，它的輸出每一段以 `#編號` 開頭：

<ac-run src="./runs/bad-order.json" step="1" max-lines="30"></ac-run>

<ac-reveal prompt="BuildKit 的步驟只有 `[1/4]` 到 `[4/4]`，可是 Dockerfile 有 6 行。哪兩行沒出現？為什麼？">

`EXPOSE 8000` 和 `CMD ["python", "app.py"]`。它們不改任何檔案，只把「要開的埠」「預設指令」寫進映像的設定，BuildKit 不把它們算成建置步驟。在下面的 `docker history` 裡，它們是最上面兩行 `0B`。

</ac-reveal>

建好之後用 `docker history` 看這個映像的層（這段是做完後面幾次建置之後錄的；最上面是最後疊上去的；輸出很寬，往右捲動可以看到 SIZE 欄）：

<ac-run src="./runs/bad-order.json" step="5"></ac-run>

從上往下看：`CMD`、`EXPOSE` 是 `0B`；`RUN /bin/sh -c pip install` 那層 `13.1MB`，是我們加的層裡最大的；`COPY . . # buildkit` 只有 `520B`；`WORKDIR /app` 是 `0B`，而且 CREATED 是 `42 minutes ago`——它是之前別的建置留下的快取，這次直接拿來用。再往下的 10 行是基底 `python:3.13-slim` 帶來的，最下面 `78.8MB` 那行 `# debian.sh --arch 'amd64' out/ 'trixie' '@1…` 和第 1 單元 `nginx:1.31` 最下面那行一字不差：兩個映像疊在同一個 Debian 13 基底上，內容相同的層只存一份。

把 Dockerfile、建置輸出、`docker history` 三者對起來：

<ac-steps title="Dockerfile 的每一行在輸出與 history 裡長什麼樣">

```dockerfile ln
FROM python:3.13-slim
WORKDIR /app
COPY . .
RUN pip install --no-cache-dir -r requirements.txt
EXPOSE 8000
CMD ["python", "app.py"]
```

<ac-step title="準備工作：[internal]" vars="步驟=#1 #2 #3 #5; 結果=#2 DONE 1.2s; 層大小=不產生層">

`[internal]` 開頭的是準備工作：#1 讀 Dockerfile（`171B`）、#2 查 `python:3.13-slim` 目前對應哪個版本（1.2 秒，後面幾次只要 0.3 秒）、#3 讀 `.dockerignore`（還沒有這個檔案，`2B`）、#5 把建置內容送給建置器。

</ac-step>

<ac-step title="FROM：[1/4]" lines="1" vars="步驟=#4 [1/4]; 結果=DONE 0.0s; 層大小=基底的 10 行，最大 78.8MB">

`[1/4]` 是 4 個建置步驟的第 1 個。tag `3.13-slim` 被換成固定的 `@sha256:168d3a5d…`（<ac-term>digest</ac-term>）。本機已經有這個映像，不用下載，`DONE 0.0s`。

</ac-step>

<ac-step title="WORKDIR：[2/4]" lines="2" vars="步驟=#6 [2/4]; 結果=CACHED; 層大小=0B">

`CACHED`：這台主機之前建過同樣以 `python:3.13-slim` 開頭、同樣 `WORKDIR /app` 的映像，結果直接沿用。你自己第一次建置時，這裡會是 `DONE`。

</ac-step>

<ac-step title="COPY：[3/4]" lines="3" vars="步驟=#7 [3/4]; 結果=DONE 0.0s; 層大小=520B">

把建置內容裡的檔案複製進映像，產生一層新的層。整個專案只有幾百 B，一瞬間完成。

</ac-step>

<ac-step title="RUN：[4/4]" lines="4" vars="步驟=#8 [4/4]; 結果=DONE 2.6s; 層大小=13.1MB">

輸出最長的一步。每行開頭的 `#8 1.155` 是這一步開始後的第幾秒；pip 下載並安裝 7 個套件（`Successfully installed blinker-1.9.0 click-8.5.1 flask-3.1.3 …`），共 2.6 秒。

</ac-step>

<ac-step title="EXPOSE、CMD：不是建置步驟" lines="5-6" vars="步驟=（沒有）; 結果=寫進映像設定; 層大小=0B">

這兩行不改檔案，輸出裡找不到它們；它們寫進映像的設定，在 `docker history` 裡是最上面兩行 `0B`。

</ac-step>

<ac-step title="匯出映像" vars="步驟=#9; 結果=DONE 0.2s; 層大小=（整個映像）">

`exporting to image` 把每一步的結果打包成映像，`naming to docker.io/library/hello-web done` 表示貼上 `-t` 給的名字。

</ac-step>

</ac-steps>

## 快取規則：哪一步會重做

回到開頭的問題：什麼都沒改時每一步都 `CACHED`，改了 `app.py`，`COPY . .` 和它後面的 `pip install` 都重做。BuildKit 是這樣決定的：

<ac-callout type="key" title="快取規則">

每一步執行前，BuildKit 先算出這一步的<ac-term>快取鍵</ac-term>，和以前做過的結果比對。快取鍵由三樣東西決定：

1. **前一步的結果**（所以每一步都綁著它前面整疊層）
2. **這一步的指令文字**
3. `COPY` 的話，再加上**複製進來的每個檔案的內容**

三樣都和以前某次一樣，就直接沿用那次的結果（`CACHED`）；任何一樣不同就重做。重做的步驟產生新的結果，後面每一步的「前一步」都跟著變了——**某一步失效，它和後面的每一步全部重做。**

</ac-callout>

| 指令 | 快取比對什麼 | 產生的層 |
|---|---|---|
| `FROM` | 基底映像（tag 對應到的 digest） | 基底本身的那幾層 |
| `WORKDIR`、`RUN` | 指令文字＋前一步 | `RUN` 有大小；`WORKDIR` 是 `0B` |
| `COPY` | 指令文字＋前一步＋複製進來的檔案內容 | 有大小 |
| `EXPOSE`、`CMD` | 不是建置步驟，只寫進映像設定 | `0B` |

注意 `RUN` 不看檔案：`pip install` 不知道 `requirements.txt` 有沒有變，它重做只是因為前一步 `COPY . .` 重做了。反過來說，`RUN` 的指令文字沒變、前一步也沒變，就算網路上出了新版 Flask，它也照樣 `CACHED`。

自己試試。預設是「直覺寫法＋改 `app.py`」，就是開頭那段實跑；先替每一步選 CACHED 或重做，再按 `docker build` 揭曉。之後換寫法、加 `.dockerignore`、改 `CMD` 或 `FROM`，看失效從哪裡開始。

<ac-widget src="./widgets/cache.js" height="900" title="改一行，看哪些層要重建">

互動元件無法載入時的文字版。下表是 hello-web 在各種改動下**要重做的步驟**（其餘步驟都是 `CACHED`）。「直覺」指先 `COPY . .` 再 `pip install`，「調整順序」指先 `COPY requirements.txt .`、`pip install`，最後才 `COPY . .`；`.dockerignore` 排除了 `.env`、`Dockerfile`、`README.md`。

| 改動 | 直覺寫法 | 調整順序 | 調整順序＋`.dockerignore` |
|---|---|---|---|
| 什麼都不改 | 無 | 無 | 無 |
| 改 `app.py` | `COPY . .`、`pip install` | `COPY . .` | `COPY . .` |
| 改 `README.md` | `COPY . .`、`pip install` | `COPY . .` | 無 |
| 改 `requirements.txt` | `COPY . .`、`pip install` | `COPY requirements.txt .`、`pip install`、`COPY . .` | 同左 |
| 改 Dockerfile 的 `CMD` | `COPY . .`、`pip install`（Dockerfile 被複製進映像） | `COPY . .` | 無（只有映像設定變了） |
| `FROM` 換版本 | 全部 | 全部 | 全部 |

</ac-widget>

<ac-reveal prompt="直覺寫法、沒有 `.dockerignore`，你只改了 `.env` 裡的密碼。哪幾步會重做？">

`COPY . .` 和 `RUN pip install`。`.env` 也在專案目錄裡，會被 `COPY . .` 複製進映像；它的內容變了，`COPY . .` 失效，後面的 `pip install` 跟著重做。這也透露了另一個問題：密碼被複製進映像了（後面處理）。

</ac-reveal>

## 調整順序：把常變的東西放後面

問題出在 `COPY . .` 把專案裡每個檔案都塞進了 `pip install` 的「前一步」。`pip install` 其實只需要 `requirements.txt`，那就先只複製它、裝好套件，最後才複製其他檔案：

<ac-compare>
<ac-pane label="直覺寫法：先 `COPY . .`" tone="bad">

```dockerfile {3-4}
FROM python:3.13-slim
WORKDIR /app
COPY . .
RUN pip install --no-cache-dir -r requirements.txt
EXPOSE 8000
CMD ["python", "app.py"]
```

任何檔案改了，`COPY . .` 失效，`pip install` 跟著重跑。

</ac-pane>
<ac-pane label="調整順序：先 `COPY requirements.txt`" tone="good">

```dockerfile {3-5}
FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 8000
CMD ["python", "app.py"]
```

只有 `requirements.txt` 改了才重跑 `pip install`；改程式只重做最後的 `COPY . .`。

</ac-pane>
</ac-compare>

換成調整順序的 Dockerfile，再做幾次同樣的改動：

<ac-terminal src="./runs/good-order.json" step="1-4" rows="18">
</ac-terminal>

第 1 步換了順序，`[3/5]`、`[4/5]`、`[5/5]` 三步重做，3.24 秒。第 2、3 步改 `app.py`、改 `README.md`，都只有最後的 `[5/5] COPY . .` 重做，分別是 664 ms 和 623 ms。第 4 步把 `requirements.txt` 改成釘死版本 `flask==3.1.3`，`pip install` 才重跑——這次是依賴真的變了，本來就該重裝。

<ac-chart id="build-time-chart">
<script type="application/json">
{
  "type": "bar",
  "title": "同樣的改動，兩種寫法的建置耗時",
  "x": { "label": "這次的改動" },
  "y": { "label": "整個 docker build 的耗時", "unit": "ms" },
  "labels": ["什麼都沒改", "改 app.py", "改 README.md", "改 requirements.txt"],
  "series": [
    { "name": "直覺寫法", "values": [653, 3296, 3158, null] },
    { "name": "調整順序", "values": [null, 664, 623, 3287] },
    { "name": "調整順序＋.dockerignore", "values": [null, null, 535, null] }
  ],
  "note": "實測數據，取自實跑紀錄每一步的 `duration_ms`：直覺寫法是 bad-order.json 第 2–4 步，調整順序是 good-order.json 第 2–4 步，加上 `.dockerignore` 是 dockerignore.json 第 5 步。空白表示沒有錄這個組合。"
}
</script>
</ac-chart>

有沒有重跑 `pip install`，耗時差了大約 5 倍。hello-web 只有 7 個套件；依賴越多，差距越大。

<ac-reveal prompt="調整順序之後，你只在 `requirements.txt` 加了一行註解，套件一個都沒改。`pip install` 會重跑嗎？">

會。`COPY requirements.txt .` 比對的是檔案內容，不懂什麼是註解；內容變了，這一步失效，後面的 `pip install` 和 `COPY . .` 都重做。快取規則只看「輸入有沒有變」，不看「變的東西重不重要」。

</ac-reveal>

映像建好了，開一個容器確認網站真的能用（主機埠寫成 `127.0.0.1::8000` 是錄製環境的限制，你自己的電腦用 `-p 8000:8000`）：

<ac-run src="./runs/good-order.json" step="5-7"></ac-run>

首頁是「第 3 版」，最新的程式進了映像。`docker logs` 裡紅色的 `WARNING: This is a development server.` 是 Flask 提醒內建伺服器只適合開發，這門課不處理。值得注意的是第一行：`Tip: There are .env files present.`——Flask 在 `/app` 裡看到了 `.env`。

## .dockerignore：不該進映像的檔案

`COPY . .` 複製的是**整個**建置內容。先猜猜看：

<ac-quiz id="dockerfile-cache-predict" title="先猜再看">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "放密碼的 `.env` 沒有任何程式用到，Dockerfile 裡也沒有提到它。它會出現在映像的 `/app` 裡嗎？", "options": ["不會，Dockerfile 沒有寫要複製它", "會，`COPY . .` 把建置內容裡的檔案全部複製進去", "只有用 `docker run -e` 時才會"], "answer": 1, "explain": "`COPY . .` 不挑檔案：建置內容裡有什麼就複製什麼，`.env` 也一樣。下面是實跑。"},
  {"type": "multi", "q": "用調整順序的 Dockerfile 建好的 hello-web，容器裡的 `/app` 有哪些檔案？（可複選）", "options": ["`app.py`", "`requirements.txt`", "`README.md`", "`.env`", "`Dockerfile`", "`flask/`（pip 裝的套件）"], "answer": [0, 1, 2, 3, 4], "explain": "專案目錄裡的五個檔案全被 `COPY . .` 複製進去了，包括放密碼的 `.env`。pip 裝的套件在 Python 自己的 `site-packages` 目錄，不在 `/app`。下面是實跑。"}
]}
</script>
</ac-quiz>

<ac-terminal src="./runs/dockerignore.json" step="1-2" rows="10">
</ac-terminal>

<ac-callout type="danger" title="密碼跟著映像走">

`.env` 被原封不動複製進映像，一行 `cat .env` 就印出 `DB_PASSWORD=change-me`。映像推到 registry（尤其是公開的 Docker Hub）之後，任何能 `docker pull` 的人都讀得到；之後刪掉 `.env` 重建，舊映像裡還是有。密碼一旦進過映像，就當作已經外洩，去把它換掉。

</ac-callout>

解法是在專案根目錄（和 Dockerfile 同一層）放一個 `.dockerignore`，一行寫一個不要送進建置的路徑：

```text title="hello-web/.dockerignore"
.env
.git
__pycache__/
Dockerfile
.dockerignore
README.md
```

被排除的檔案根本不會送進建置內容，`COPY . .` 自然看不到。`Dockerfile` 和 `.dockerignore` 自己也可以排除：建置器會另外讀它們（輸出裡的 #1、#3），不需要它們在建置內容裡。

<ac-terminal src="./runs/dockerignore.json" step="3-5" rows="16">
</ac-terminal>

第 3 步：建置內容少了三個檔案，`[5/5] COPY . .` 重做；它前面的 `pip install` 不受影響，`CACHED`。第 4 步：映像裡只剩 `app.py` 和 `requirements.txt`。第 5 步再改 `README.md`，每一步都 `CACHED`，535 ms——`.dockerignore` 不只擋掉密碼，也讓跟執行無關的檔案不再打破快取。

## 建置失敗時怎麼讀錯誤

<ac-callout type="pitfall" title="COPY 的檔名打錯：not found">

把 `requirements.txt` 打成 `requirments.txt`，建置在 `COPY` 那一步就停了：

<ac-run src="./runs/build-error.json" max-lines="0"></ac-run>

錯誤訊息很長，看兩個地方：`#7 ERROR:` 那行最後的 `"/requirments.txt": not found`，說建置內容裡找不到這個檔案（路徑從建置目錄算起）；下面的框標出 `Dockerfile:3`，`>>>` 指著出錯的那一行。結束碼是 1，`hello-web` 這個名字還是指向上一次成功建好的映像。檔名沒打錯卻出現 `not found` 時，檢查它是不是被 `.dockerignore` 排除了。

</ac-callout>

<ac-callout type="note" title="錄製環境和你的電腦有什麼不同" collapsed>

- **輸出格式**：紀錄裡是純文字格式（`#8 [4/4] …`、`#8 DONE 2.5s`）。在一般終端機執行 `docker build` 會看到會動的精簡畫面（`=> CACHED [2/4] WORKDIR /app` 這種行），內容相同。想看到和紀錄一樣的格式，加 `--progress=plain`。
- **第一次建置**：你的電腦上第一次建置要先下載 `python:3.13-slim`（`FROM` 那一步會有下載進度），`WORKDIR /app` 也不會是 `CACHED`。
- **耗時**：數字是在共用的多核心主機上量的，你的電腦可能快一點或慢一點，但「重跑 pip 要幾秒、全部 `CACHED` 不到一秒」的差距差不多。
- **`-p 127.0.0.1::8000`**：錄製環境只能綁 127.0.0.1 的隨機埠。你用 `-p 8000:8000`，瀏覽器開 `http://localhost:8000/`。
- **用 Python 取首頁**：`python:3.13-slim` 裡沒有 `curl`，所以用 Python 內建的 `urllib` 在容器裡請求首頁。
- **pip 的提醒**：`WARNING: Running pip as the 'root' user…` 和 `[notice] A new release of pip is available` 是 pip 自己的提醒；在映像裡用 root 裝套件很常見，可以忽略（想消掉可加 `--root-user-action=ignore`）。

</ac-callout>

## 小測驗

<ac-quiz id="dockerfile-cache-quiz">
<script type="application/json">
{"questions": [
  {"type": "multi", "q": "一個 Dockerfile 依序是 `FROM python:3.13-slim`、`WORKDIR /app`、`COPY . .`、`RUN apt-get update && apt-get install -y curl`、`RUN pip install -r requirements.txt`。只改了 `app.py` 再建置，哪些步驟會重做？（可複選）", "options": ["`FROM python:3.13-slim`", "`WORKDIR /app`", "`COPY . .`", "`RUN apt-get update && apt-get install -y curl`", "`RUN pip install -r requirements.txt`"], "answer": [2, 3, 4], "explain": "`app.py` 是 `COPY . .` 的輸入，從這一步開始失效；後面兩個 `RUN` 的前一步變了，全部重做——連跟 Python 無關的 `apt-get` 也要重跑。把 `apt-get` 移到 `COPY` 前面，它就能留在快取裡。"},
  {"type": "single", "q": "建置輸出出現 `#8 [4/5] RUN pip install --no-cache-dir -r requirements.txt`，下一行是 `#8 CACHED`。這代表什麼？", "options": ["pip 這次下載得很快", "這是 5 個建置步驟的第 4 個，直接沿用以前的結果，沒有執行 pip", "因為加了 `--no-cache-dir`，這一步沒用到快取", "這一步失敗了，被跳過"], "answer": 1, "explain": "`[4/5]` 是第幾步／共幾步，`CACHED` 表示快取鍵和以前某次相同，結果直接沿用。真的執行了才會是 `DONE 2.5s` 這種耗時。`--no-cache-dir` 是 pip 自己的下載暫存，和 Docker 的建置快取無關。"},
  {"type": "single", "q": "調整順序的 Dockerfile、沒有 `.dockerignore`，只把最後一行改成 `CMD [\"python\", \"-u\", \"app.py\"]`。再建置時哪一步會重做？", "options": ["沒有任何步驟，CMD 只是映像設定", "只有最後的 `COPY . .`，因為 Dockerfile 本身也被複製進映像", "從 `FROM` 開始全部，因為 Dockerfile 改了", "`RUN pip install`"], "answer": 1, "explain": "`CMD` 本身不是建置步驟，但 `Dockerfile` 這個檔案也在建置內容裡，被 `COPY . .` 複製進映像；它的內容變了，`COPY . .` 就失效。`.dockerignore` 排除 `Dockerfile` 之後，改 `CMD` 就一步都不用重做。"},
  {"type": "multi", "q": "hello-web 的 `docker history` 裡，哪些 Dockerfile 指令對應到有大小（不是 `0B`）的層？（可複選）", "options": ["`FROM python:3.13-slim` 帶來的基底", "`WORKDIR /app`", "`COPY . .`", "`RUN pip install …`", "`EXPOSE 8000`", "`CMD [\"python\", \"app.py\"]`"], "answer": [0, 2, 3], "explain": "實跑裡 `RUN pip install` 是 `13.1MB`、`COPY . .` 是 `520B`，基底最大的一層 `78.8MB`；`WORKDIR`、`EXPOSE`、`CMD` 都是 `0B`。改檔案的指令才產生有大小的層。"},
  {"type": "single", "q": "`docker build` 在 `COPY requirements.txt .` 失敗，錯誤是 `not found`。可是檔名沒打錯，`ls` 也看得到這個檔案就在 Dockerfile 旁邊。最可能的原因是？", "options": ["`.dockerignore` 排除了 `requirements.txt`", "pip 還沒安裝", "基底映像太舊", "`EXPOSE` 寫錯了"], "answer": 0, "explain": "`not found` 指的是**建置內容**裡沒有這個檔案。檔案在磁碟上、建置內容裡卻沒有，最常見的原因就是被 `.dockerignore` 排除了。這一步還沒輪到 pip，跟 pip 無關。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="dockerfile-cache-practice" title="在自己的電腦做一次">

- [ ] 建一個資料夾 `hello-web`，照上面的檔案樹建立 `app.py`、`requirements.txt`、`README.md`、`.env` 和直覺寫法的 `Dockerfile`
- [ ] 在資料夾裡執行 `docker build --progress=plain -t hello-web .`：第一次會先下載 `python:3.13-slim`，最後應該看到 `naming to docker.io/library/hello-web done`
- [ ] 什麼都不改再執行一次，`[1/4]` 以外的步驟都是 `CACHED`，幾乎馬上結束
- [ ] 把 `app.py` 的「第 1 版」改成「第 2 版」再建置：`[3/4] COPY . .` 和 `[4/4] RUN pip install` 都是 `DONE`，pip 重新下載了套件
- [ ] 把 `Dockerfile` 換成調整順序的寫法，建置一次（三步重做），再把 `app.py` 改成「第 3 版」建置：只有 `[5/5] COPY . .` 是 `DONE`，`[4/5] RUN pip install` 是 `CACHED`
- [ ] 建立 `.dockerignore`（內容同上），建置後執行 `docker run --rm hello-web ls -a`：只看到 `app.py`、`requirements.txt`
- [ ] `docker run -d --name hello -p 8000:8000 hello-web`，瀏覽器開 `http://localhost:8000/` 看到「哈囉，這是 hello-web 第 3 版」，最後 `docker rm -f hello` 收掉

</ac-checklist>

## 小結

- Dockerfile 每個改檔案的指令（`COPY`、`RUN`）產生一層；`EXPOSE`、`CMD` 只寫進映像設定。BuildKit 輸出裡 `[k/n]` 是第幾步，`CACHED` 是沿用，`DONE` 是真的做了。
- 每一步的快取鍵＝前一步的結果＋指令文字＋（`COPY`）檔案內容；某一步失效，它和後面全部重做。所以把很少變的步驟（裝套件）放前面、常變的（`COPY . .`）放最後，再用 `.dockerignore` 擋掉密碼和無關的檔案。
- 下一單元：[volume 與 bind mount](../volumes/)，處理容器刪掉之後資料也跟著不見的問題。

<ac-glossary>

- **Dockerfile**：描述怎麼建置映像的文字檔，一行一個指令，由上往下執行。
- **建置內容（build context）**：`docker build` 最後那個路徑（通常是 `.`）裡的檔案，扣掉 `.dockerignore` 排除的，送給建置器；`COPY` 只能複製這裡面的檔案。
- **BuildKit**：Docker 目前預設的建置引擎，輸出以 `#編號` 分段，標出每一步是 `CACHED` 還是 `DONE`。
- **建置快取（build cache）**：以前建置每一步的結果。快取鍵相同就直接沿用，不必重做。
- **快取鍵（cache key）**：決定一步能不能沿用快取的依據：前一步的結果、這一步的指令文字，`COPY` 再加上複製進來的檔案內容。
- **基底映像（base image）**：`FROM` 指定的起點映像，例如 `python:3.13-slim`，後面每一步都疊在它上面。
- **digest**：映像內容的 sha256 雜湊值（`@sha256:…`）。tag 可以被改指到新版本，digest 永遠指同一份內容。
- **.dockerignore**：放在建置目錄裡的清單，列出不要送進建置內容的檔案與資料夾。

</ac-glossary>
