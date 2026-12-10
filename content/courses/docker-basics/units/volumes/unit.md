---
title: volume 與 bind mount：讓資料活得比容器久
summary: 容器刪掉，存在裡面的資料就跟著消失。要保存的資料放進具名 volume（交給 Docker 保管），或用 bind mount 接上主機的資料夾；兩者在「掛上空目錄」「路徑寫錯」時的行為不一樣。
duration: 20
objectives:
  - 解釋為什麼資料庫容器刪掉重開之後，資料表就不見了
  - 用具名 volume 保存 PostgreSQL 的資料，換了容器資料還在
  - 用 bind mount 把主機資料夾接進容器，並說出它和具名 volume 在空目錄、路徑寫錯時的差別
  - 會用 `:ro` 唯讀掛載，知道 `--mount` 遇到不存在的路徑會直接報錯
prereqs:
  - 讀過[映像與容器](../image-vs-container/)的「可寫層」：容器裡的修改只存在自己的可寫層
  - 會用 `docker run -d` 在背景開容器、用 `-e` 傳環境變數（[docker run 的常用參數](../docker-run/)）
---

你用 `postgres:18-alpine` 開了一個資料庫容器，建好資料表、存進資料。過幾天要多加一個 `-e` 設定，於是照常把舊容器刪掉、用新參數重開——連進去一看，資料表不見了。PostgreSQL 沒有壞，是資料放錯了地方。

下面是真機重現：開一個沒有掛 volume 的 PostgreSQL，建表、寫一筆、停掉，再用**一模一樣**的指令開回來。

## 先看一次：資料庫重開，資料表不見了

<ac-terminal src="./runs/db-lost.json" rows="14">
</ac-terminal>

第 3 步還查得到 `第一筆筆記`。第 4 步 `docker stop pg` 之後，因為開容器時加了 `--rm`，容器停下就被刪除。第 5 步用同一行指令開回來，第 6 步卻得到 `ERROR:  relation "notes" does not exist`（結束碼 1）：資料表根本不存在。

<ac-reveal prompt="第 5 步的指令和第 1 步一字不差，為什麼開出來的資料庫是空的？用第 1 單元的「可寫層」想一想。">

PostgreSQL 把資料寫在容器裡的 `/var/lib/postgresql`。我們沒有告訴 Docker 這份資料要放到哪裡，它就只屬於**第 1 步開的那一個容器**：第 4 步容器被刪除，資料跟著刪除。第 5 步是從映像重新開的全新容器，資料目錄是空的，PostgreSQL 只好重新初始化一個什麼都沒有的資料庫。

</ac-reveal>

## 資料跟著容器一起消失

用一個更小的例子看清楚。這行指令開一個 Alpine 容器，在 `/data/log.txt` 後面**追加**一行現在時間，再印出整個檔案：

```bash
docker run --rm alpine:3.22 sh -c 'mkdir -p /data; date +%T >> /data/log.txt; cat /data/log.txt'
```

<ac-reveal prompt="同一行指令連跑兩次。第二次會印出幾行時間？">

只有一行。每次 `docker run` 都從映像開一個**新的**容器，`/data/log.txt` 寫在那個容器的可寫層；`--rm` 讓容器一結束就連同可寫層刪掉，第二次跑的是另一個全新的容器：

<ac-run src="./runs/lost.json"></ac-run>

第 1 次印出 `17:04:17`，第 2 次印出 `17:04:19`，都只有自己那一行。

</ac-reveal>

要讓資料活得比容器久，就要把容器裡的某個目錄「接」到容器外面的儲存空間，這叫**掛載**（mount）。之後寫進那個目錄的東西，就不在可寫層，而是在外面那一份。Docker 最常用的有兩種：

- <ac-term>具名 volume</ac-term>：`-v html:/usr/share/nginx/html`，冒號前面是一個**名字**，資料由 Docker 保管。
- <ac-term>bind mount</ac-term>：`-v ./site:/usr/share/nginx/html`，冒號前面是主機上的**路徑**（`./` 或 `/` 開頭），容器直接用你資料夾裡的檔案。

冒號後面都是容器裡的路徑，也就是<ac-term>掛載點</ac-term>。先自己操作看看三種做法的差別：讓容器寫一個檔案，再把容器刪掉、開一個新的。

<ac-widget src="./widgets/mounts.js" height="480" title="資料去哪了：同一個 nginx 容器，三種掛法" data-variant="basic">

模擬器無法載入時的文字版：同一個 `nginx:1.31` 容器，讓它在網頁目錄 `/usr/share/nginx/html` 寫一個 `built-at.txt`，再刪掉容器、開一個新的。**不掛**：檔案寫在容器的可寫層，新容器裡就沒有了（實跑：`lost.json` 每次只有一行）。**具名 volume `html`**：第一次掛上時 volume 是空的，Docker 先把映像的 `index.html`、`50x.html` 複製進去；容器寫的檔案存在 volume 裡，刪容器不影響，新容器掛同一個 volume 還看得到。**bind mount `./site`**：容器看到的就是主機資料夾，主機上改 `index.html` 立刻生效；容器寫的檔案直接出現在主機上，擁有者是 root（UID 0）；刪容器後檔案都還在。

</ac-widget>

<ac-callout type="note" title="細節：PostgreSQL 的資料其實放在「匿名 volume」" collapsed>

postgres 映像在 Dockerfile 裡對 `/var/lib/postgresql` 宣告了 `VOLUME`。沒有用 `-v` 指定時，Docker 會替這個容器自動建一個名字是一長串亂碼的<ac-term>匿名 volume</ac-term>，資料寫在那裡，不在可寫層。但它和可寫層一樣只跟著這一個容器：

- 開容器時加了 `--rm`（開頭的例子），容器刪除時匿名 volume 一起刪掉。
- 沒加 `--rm` 的話，`docker rm` 之後它會留在主機上，可是新容器不會自動接回去，而是又建一個新的空 volume。

結果都一樣：新容器看不到舊資料。要讓新容器接上舊資料，就要給 volume 取一個名字。

</ac-callout>

## 具名 volume：交給 Docker 保管

`docker volume create` 建立一個 volume，`docker run -v 名稱:容器路徑` 把它掛進容器（名稱不存在時，`docker run` 也會自動建立）。這次兩個容器輪流在同一個 volume 裡記時間：

<ac-terminal src="./runs/volume.json" rows="16">
</ac-terminal>

- 第 3 步第一個容器寫下 `17:04:19`；第 4 步是另一個新容器，印出 `17:04:19` 和 `17:04:20` 兩行——上一個容器寫的還在。
- 第 5 步換成 `nginx:1.31` 映像、掛到不同的路徑 `/backup`，一樣讀得到。volume 不屬於任何容器，也不綁定映像或路徑。
- 第 6 步 `docker volume inspect` 的 `Mountpoint` 是 `/var/lib/docker/volumes/notes/_data`：資料實際放在 Docker 管理的目錄裡。平常不需要直接去碰這個目錄，透過容器讀寫就好。

<ac-callout type="note" title="錄製環境和你的電腦不一樣的地方" collapsed>

- `docker volume inspect` 的 `Labels` 裡 `agentclass.created`、`agentclass.sandbox`、`agentclass.wish` 是錄製工具自動加的標記，你自己建的 volume 不會有。
- 錄製主機是多人共用的，`docker volume ls` 只列出這門課錄製時建立的 volume。你的電腦上可能還有別的，例如其他專案的 volume，或名字是一長串亂碼的匿名 volume。
- 所有步驟都在同一個工作目錄執行，`./site`、`./empty` 是那個目錄底下的資料夾。

</ac-callout>

### 修好開頭的資料庫

和開頭的指令只差一個 `-v pgdata:/var/lib/postgresql`：

<ac-terminal src="./runs/db-volume.json" rows="16">
</ac-terminal>

- 第 4 步：容器已經被刪除，`docker volume ls` 裡還有 `pgdata`。
- 第 6 步：新容器的日誌一開頭就是 `PostgreSQL Database directory appears to contain a database; Skipping initialization`——資料目錄裡已經有資料庫，所以跳過初始化。
- 第 7 步：`第一筆筆記` 回來了。

之後要改參數、換容器，只要每次都掛同一個 `pgdata`，資料就會跟著過去。

<ac-callout type="pitfall" title="照舊教學掛 /var/lib/postgresql/data，PostgreSQL 18 起不來">

網路上很多教學（PostgreSQL 17 以前）寫的是 `-v …:/var/lib/postgresql/data`。在 18 版的映像照抄，容器直接拒絕啟動（結束碼 1）：

<ac-run src="./runs/pg-old-path.json" max-lines="0"></ac-run>

訊息指出 `/var/lib/postgresql/data (unused mount/volume)`，並在後半段說明 18 版的建議：`The suggested container configuration for 18+ is to place a single mount` 在 `/var/lib/postgresql`，資料會放在它底下以版本命名的子目錄。掛載路徑要看你用的映像版本的說明，不要照抄舊文章。

</ac-callout>

## bind mount：把主機的資料夾接進容器

bind mount 把**主機上的一個資料夾**直接接到容器裡。錄製前，工作目錄裡先放了一個 `site/index.html`，內容是 `<h1>我的網站 v1</h1>`：

<ac-terminal src="./runs/bind.json" rows="14">
</ac-terminal>

- 第 2 步 nginx 送出的就是主機上那份 `index.html`。
- 第 2、3 步之間，在**主機上**用編輯器把檔案改成 v2；第 3 步不用重啟容器，首頁已經是 `<h1>我的網站 v2（在主機上改的）</h1>`。容器和主機看到的是同一份檔案，開發時改網頁、改程式就是這樣即時生效的。
- 第 5 步刪掉容器，第 6 步開一個新容器掛同一個資料夾，兩個檔案都還在：它們本來就在主機上。注意 `ls -ln` 的擁有者欄：`index.html` 是 `1000`（主機上的使用者），`built-at.txt` 是 `0`。

<ac-reveal prompt="`built-at.txt` 的權限是 `-rw-r--r--`、擁有者 UID 0。你在主機上用自己的帳號（UID 1000）打開它、修改、存檔，會怎樣？">

存不了，編輯器會回報權限不足。容器裡的程式以 root 身分寫入，主機上這個檔案就屬於 root（UID 0），而 `-rw-r--r--` 只允許擁有者寫入。這種「容器寫出來的檔案在主機上改不動」在 Linux 主機上很常見。

解法有兩個方向：事後用 `sudo chown` 把擁有權改回自己；或讓容器裡的程式用你的 UID 執行（`docker exec --user "$(id -u)" …`、`docker run --user …`），寫出來的檔案就是你的。後者要看映像是否支援以一般使用者執行。

</ac-reveal>

<ac-callout type="tip">較舊的 Docker 版本不接受 `./site` 這種相對路徑，遇到時改寫成完整路徑：`-v "$(pwd)/site":/usr/share/nginx/html`。</ac-callout>

## 空目錄：兩種掛法最不一樣的地方

掛載會把容器裡那個路徑原本的內容「蓋住」。如果掛上去的是**空的**呢？

<ac-reveal prompt="把一個空的主機資料夾 `./empty` 用 bind mount 掛到 nginx 的網頁目錄 `/usr/share/nginx/html`，首頁會是什麼？換成一個全新、空的具名 volume `html` 呢？">

**bind mount 空資料夾：403。** 映像原本放在那裡的 `index.html` 被空資料夾蓋住，Docker 不會幫你複製任何東西。第 2 步只剩 `.` 和 `..`，第 3 步首頁回 `403`，第 4 步 nginx 的日誌記下 `"GET / HTTP/1.1" 403 154`：

<ac-run src="./runs/empty-mount.json" step="1-4"></ac-run>

**空的具名 volume：200。** volume 第一次掛上、而且是空的時候，Docker 先把映像在那個路徑的檔案複製進 volume。第 6 步看得到 `50x.html` 和 `index.html`，第 7 步首頁 `200`：

<ac-run src="./runs/empty-mount.json" step="5-7"></ac-run>

</ac-reveal>

<ac-callout type="key" title="空目錄的規則">

**bind mount**：主機資料夾裡有什麼，容器就看到什麼；空的就是空的。**具名 volume**：只有在 volume 是空的時候，才先複製映像在那個路徑的內容；裡面已經有檔案就直接用。所以 volume 一旦有了內容，之後就算換成新版映像，volume 裡還是舊的那些檔案。

</ac-callout>

## 路徑寫錯時會發生什麼

### 少寫 `./`：變成具名 volume

<ac-callout type="pitfall" title="少寫 ./，bind mount 變成具名 volume">

`-v` 冒號前面的來源，以 `/` 或 `./` 開頭才是主機路徑；只寫一個名字（`site`）就是 volume 的名字。Docker 不會報錯，而是默默建一個新的 volume：

<ac-terminal src="./runs/typo.json" rows="12">
</ac-terminal>

第 2 步首頁是 `<title>Welcome to nginx!</title>`，不是主機上的 v2；第 3 步 `docker volume ls` 多了一個 `site`。症狀是「改了主機上的檔案，網頁卻完全沒反應」。第 4、5 步也說明了：刪容器**不會**順便刪具名 volume，要另外 `docker volume rm`。

</ac-callout>

### `-v` 自動建立，`--mount` 直接報錯

`-v` 還有另一種寫法 `--mount`，用 `key=value` 逐項寫清楚：`--mount type=bind,src=./site,dst=/usr/share/nginx/html`（volume 是 `type=volume,src=pgdata,dst=/var/lib/postgresql`）。寫起來比較長，但遇到主機上**不存在的路徑**時，兩者的反應完全不同：

<ac-compare>
<ac-pane label="`-v ./nope:/data`" tone="bad">

**指令成功**（結束碼 0）。主機上沒有 `nope/`，Docker 自動建立一個空資料夾（擁有者 root）掛進去。路徑打錯時你只會看到一個空目錄；掛的是網頁目錄，首頁就是 403。

</ac-pane>
<ac-pane label="`--mount type=bind,src=./typo,dst=/data`" tone="good">

**指令失敗**（結束碼 125）：`bind source path does not exist`，容器根本沒有建立。打錯字當場就知道，不會帶著錯的掛載跑下去。

</ac-pane>
</ac-compare>

兩次都用 `alpine:3.22` 列出 `/data` 的內容。`-v` 那一次列出的 `.`，擁有者與群組都是 `root`，就是 Docker 剛建立的那個空資料夾：

<ac-run src="./runs/options.json" step="2-3" title="主機上不存在的路徑：-v 與 --mount"></ac-run>

<ac-callout type="note" title="錯誤訊息裡的路徑" collapsed>

`--mount` 會先把 `./typo` 換成完整路徑再檢查，所以訊息裡出現 `/home/user/…/work/vol/typo`。那是錄製時的工作目錄（使用者名稱已遮蔽）；在你的電腦上會是你自己的目錄。

</ac-callout>

## 唯讀掛載：`:ro`

設定檔、網頁原始檔這類**不該被容器改掉**的東西，在 `-v` 最後加 `:ro`（read-only）。容器只能讀，寫入會失敗：

<ac-run src="./runs/options.json" step="1" title="唯讀掛載：容器寫入失敗"></ac-run>

錯誤是 `Read-only file system`，結束碼 2。唯讀只限制容器那一邊，主機上照樣可以改檔案，容器也會立刻看到。用 `--mount` 時寫成 `--mount type=bind,src=./site,dst=/usr/share/nginx/html,readonly`。

## 換個寫法，先猜結果

把這個單元的情況放在一起：選一種寫法，按 `docker run` 之前先預測首頁會是什麼，再看結果與對應的實跑紀錄。猜完之後也可以讓容器寫入、在主機改檔、刪掉重開，看檔案落在哪裡。

<ac-widget src="./widgets/mounts.js" height="480" title="七種寫法：首頁會是什麼？" data-variant="full">

模擬器無法載入時的文字版：`-v ./site:…` 首頁是自己的 v1；`-v ./empty:…` 空資料夾蓋住網頁目錄，403；`-v html:…` 新的空 volume 先填入映像的歡迎頁，200；`-v site:…` 少了 `./`，變成叫 `site` 的 volume，首頁是 nginx 歡迎頁；`-v ./nope:…` 不存在的路徑被自動建立成空資料夾（擁有者 root），403；`--mount type=bind,src=./nope,…` 直接報錯 `bind source path does not exist`（結束碼 125）；`-v ./site:…:ro` 首頁正常是 v1，但容器寫入時得到 `Read-only file system`。

</ac-widget>

## volume 還是 bind mount？

| | 具名 volume | bind mount |
|---|---|---|
| `-v` 冒號前面 | 名字：`pgdata` | 路徑：`./site`、`/srv/site` |
| 資料放在 | Docker 管理的目錄 | 主機上你指定的資料夾 |
| 來源不存在 | 自動建立空的 volume | `-v` 自動建立空資料夾，`--mount` 報錯 |
| 掛上空的 | 先複製映像在那個路徑的檔案 | 不複製，容器看到空目錄 |
| 刪掉容器後 | 留著，用 `docker volume rm` 刪 | 留著，本來就在主機上 |
| 適合放 | 資料庫、服務自己產生的資料 | 原始碼、網頁、要從主機改的設定檔 |

簡單的判斷：**你要從主機上直接編輯的**，用 bind mount；**只有容器裡的服務在讀寫的**，用具名 volume，不必擔心主機路徑與檔案擁有者。

## 小測驗

<ac-quiz id="volumes-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "PostgreSQL 容器是用 `-v pgdata:/var/lib/postgresql` 開的。要多加一個 `-e` 設定：`docker rm -f pg`，再用加了設定、同樣掛 `-v pgdata:/var/lib/postgresql` 的指令開新容器。資料表 `notes` 還在嗎？", "options": ["還在，資料在 volume `pgdata` 裡，刪容器不會刪它", "不在，容器刪掉資料就沒了", "要先 `docker volume create pgdata` 才會在"], "answer": 0, "explain": "實跑 db-volume：容器刪除後 `docker volume ls` 還有 `pgdata`，新容器的日誌寫著 `Skipping initialization`，`SELECT` 查得到 `第一筆筆記`。"},
  {"type": "single", "q": "承上，如果重開時**忘了**加 `-v pgdata:/var/lib/postgresql`，會怎樣？", "options": ["一樣查得到，Docker 會自動接回 `pgdata`", "查不到 `notes`；資料其實還在 `pgdata` 裡，只是這個新容器沒有掛它", "`pgdata` 會被刪掉"], "answer": 1, "explain": "volume 不會自動接到新容器上。沒掛 `pgdata` 的新容器拿到的是空的資料目錄，PostgreSQL 重新初始化一個空資料庫（就像開頭的 db-lost）。補上 `-v` 重開就接回來了。"},
  {"type": "multi", "q": "下列哪些 `-v` 寫法是 **bind mount**（把主機資料夾接進容器）？（可複選）", "options": ["`-v ./site:/usr/share/nginx/html`", "`-v site:/usr/share/nginx/html`", "`-v /srv/site:/usr/share/nginx/html`", "`-v pgdata:/var/lib/postgresql`"], "answer": [0, 2], "explain": "冒號前面以 `./` 或 `/` 開頭才是主機路徑。`site` 和 `pgdata` 都會被當成 volume 的名字——實跑 typo 就是少寫 `./`，結果多了一個叫 `site` 的 volume。"},
  {"type": "single", "q": "主機上的 `./empty` 是空資料夾。`docker run -d --name blank -v ./empty:/usr/share/nginx/html nginx:1.31` 之後，首頁會是？", "options": ["nginx 歡迎頁，Docker 會先把映像的檔案複製進去", "403 Forbidden，網頁目錄被空資料夾蓋住了", "`docker run` 失敗"], "answer": 1, "explain": "bind mount 不會複製映像的內容，實跑 empty-mount 第 3 步就是 `403`。只有空的**具名 volume**才會先被填入映像的檔案（第 7 步 `200`）。"},
  {"type": "single", "q": "主機上沒有 `./typo` 這個資料夾。`docker run --rm --mount type=bind,src=./typo,dst=/data alpine:3.22 ls /data` 會怎樣？", "options": ["自動建立空的 `typo/`，列出空目錄", "報錯 `bind source path does not exist`，容器沒有建立", "建立一個叫 `typo` 的 volume"], "answer": 1, "explain": "`--mount` 遇到不存在的主機路徑會直接報錯（結束碼 125）。換成 `-v ./nope:/data` 則會自動建立空資料夾、指令照樣成功——這就是建議用 `--mount` 的理由之一。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="volumes-practice" title="在自己的電腦做一次">

- [ ] `docker volume create notes`，再 `docker volume ls`，清單裡應該有 `notes`
- [ ] `docker run --rm -v notes:/data alpine:3.22 sh -c 'date +%T >> /data/log.txt; cat /data/log.txt'` 連跑兩次，第二次應該印出**兩行**時間
- [ ] 準備網頁：`mkdir site && echo '<h1>我的網站 v1</h1>' > site/index.html`，再 `docker run -d --name site -v ./site:/usr/share/nginx/html nginx:1.31`；`docker exec site curl -s http://localhost/` 應該印出 `<h1>我的網站 v1</h1>`
- [ ] 用編輯器把 `site/index.html` 改成 v2，不重啟容器，再執行一次上一步的 `curl`，應該立刻看到新內容
- [ ] `mkdir empty`，`docker run -d --name blank -v ./empty:/usr/share/nginx/html nginx:1.31`，`docker exec blank curl -s -o /dev/null -w '%{http_code}\n' http://localhost/` 應該是 `403`
- [ ] `docker run --rm --mount type=bind,src=./typo,dst=/data alpine:3.22 ls /data`，應該看到 `bind source path does not exist`
- [ ] 清理：`docker rm -f site blank`、`docker volume rm notes`，`docker volume ls` 裡不再有 `notes`

</ac-checklist>

## 小結

- 沒有掛載時，容器寫的資料只跟著那一個容器，容器刪掉資料就沒了；要保存的路徑（例如 PostgreSQL 18 的 `/var/lib/postgresql`）要掛到容器外面。
- 具名 volume（`-v 名字:路徑`）由 Docker 保管，適合資料庫這類服務自己的資料；bind mount（`-v ./路徑:路徑`）直接用主機資料夾，適合開發時要從主機改的檔案。空目錄、路徑寫錯時兩者行為不同：少寫 `./` 會變成 volume，`--mount` 才會對不存在的路徑報錯。
- 下一單元：[自訂網路](../networks/)，讓資料庫和應用程式容器用名字互相連線。

<ac-glossary>

- **掛載（mount）**：把容器裡的一個目錄接到容器外面的儲存空間；之後寫進那個目錄的資料不在容器的可寫層。
- **掛載點（mount point）**：容器裡被接出去的那個路徑，也就是 `-v` 冒號後面的部分，例如 `/var/lib/postgresql`。
- **具名 volume（named volume）**：有名字、由 Docker 建立與保管的儲存空間（`-v pgdata:/var/lib/postgresql`）。不屬於任何容器，刪容器不會刪它，要用 `docker volume rm` 刪除。
- **匿名 volume（anonymous volume）**：映像宣告了 `VOLUME`、但執行時沒有指定時，Docker 自動建立的 volume，名字是一長串亂碼，只跟著那一個容器。
- **bind mount**：把主機上的資料夾直接接進容器（`-v ./site:/usr/share/nginx/html`），兩邊看到的是同一份檔案。
- **可寫層（writable layer）**：每個容器自己的最上層，沒有掛載的路徑寫入都落在這裡，容器刪除時一起刪除。
- **唯讀掛載（`:ro`）**：在 `-v` 最後加 `:ro`（`--mount` 寫 `readonly`），容器只能讀不能寫，寫入會得到 `Read-only file system`。

</ac-glossary>
