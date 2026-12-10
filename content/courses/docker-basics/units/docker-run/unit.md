---
title: docker run 的常用參數
summary: 用 -d 放到背景、--name 取名、--rm 自動清理、-e 傳設定、-p 把容器的埠接到主機；選項一律寫在映像名稱前面。
duration: 18
objectives:
  - 分辨前景與背景執行（`-d`），知道背景容器的輸出要用 `docker logs` 看
  - 說出 `docker run [選項] 映像 [指令]` 的順序，認得選項放錯位置時的錯誤
  - 用 `--name`、`--rm`、`-e` 管理容器與傳設定，會處理名稱衝突
  - 讀懂 `-p 主機埠:容器埠`，連不上時判斷是主機埠、容器埠還是綁定位址出錯
prereqs:
  - 讀過[映像與容器到底差在哪](../image-vs-container/)
  - 自己的電腦裝好 Docker，`docker version` 有 `Client` 與 `Server` 兩段
---

網路上的教學說：要跑一個網站，打 `docker run nginx` 就好。照做之後，多半會卡在三個地方：終端機開始一直印訊息、不回到提示字元；按 <kbd>Ctrl</kbd>+<kbd>C</kbd> 想把終端機拿回來，網站也跟著停了；就算讓它跑著，瀏覽器打開 `localhost` 還是連不上。

這三件事都不是 Docker 壞了，而是 `docker run` 少了參數。這一單元用真機紀錄把最常用的五個參數看過一遍：`-d`、`--name`、`--rm`、`-e`、`-p`，最後用指令產生器組出你自己要的指令。（這門課固定用 `nginx:1.31`；不寫 tag 會拿到 `latest`，版本隨時在變。）

## 前景與背景：終端機為什麼被占住

先看一段真機操作。按播放，或用「下一步」一步一步看：

<ac-terminal src="./runs/fg.json" rows="16">
</ac-terminal>

看輸出時注意這幾處：

- 第 1 步：`alpine:3.22` 跑 `echo`，印完 `哈囉，容器` 就回到提示字元。容器裡的程式結束，容器就結束。
- 第 2 步：nginx 是長駐的服務，不加 `-d` 就在<ac-term>前景執行</ac-term>：它的訊息直接印在終端機，指令一直不結束。<ac-term>結束碼</ac-term> `124` 是錄製工具 6 秒後中止它造成的；在你的電腦上要按 <kbd>Ctrl</kbd>+<kbd>C</kbd>，nginx 跟著停止，網站也就沒了。
- 第 3 步：加上 `-d`（detach）改成<ac-term>背景執行</ac-term>，只印出一串 64 個字元的<ac-term>容器 ID</ac-term> 就回來。
- 第 4 步：`docker ps` 的 `CONTAINER ID` 是那串 ID 的前 12 個字元 `699077f0bda2`，`STATUS` 是 `Up Less than a second`。
- 第 5 步：背景容器的輸出沒有消失，改用 `docker logs` 看；最後 3 行和第 2 步前景時的結尾是同一種訊息（`start worker process …`）。

| | 前景（不加 `-d`） | 背景（`-d`） |
|---|---|---|
| 終端機 | 被容器占住，直到容器結束 | 印出容器 ID 就回來 |
| 看輸出 | 直接印在終端機 | `docker logs web` |
| 怎麼停 | <kbd>Ctrl</kbd>+<kbd>C</kbd> | `docker stop web`（第 3 單元） |
| 適合 | 一次性的指令、想直接看輸出時 | 網站、資料庫這類長駐的服務 |

<ac-reveal prompt="`web` 在背景跑著。把這個終端機視窗整個關掉，`web` 會停嗎？">

不會。容器由背景的 Docker Engine（`dockerd`）管理，不屬於你的終端機；加了 `-d` 之後，終端機和容器就沒有關係了。要看它用 `docker ps`、`docker logs web`，要停它用 `docker stop web`。

</ac-reveal>

## 選項要寫在映像名稱前面

`docker run` 的參數分成三段，順序是固定的：`docker run [選項…] 映像 [指令…]`。

- **映像名稱前面是選項**，例如 `-d --name web -p 8080:80`：給 Docker 讀，決定怎麼開這個容器。
- **映像名稱**，例如 `nginx:1.31`：告訴 Docker 用哪個映像。
- **映像名稱後面是指令**（可省略），例如 `nginx -v`、`echo 哈囉`：交給容器，取代映像預設要跑的指令。

Docker 從左往右讀，讀到第一個不是選項的字就當成映像名稱，**後面的全部**交給容器。

<ac-reveal prompt="把 `-d` 寫到映像後面：`docker run --rm nginx:1.31 -d`。nginx 會在背景跑起來嗎？">

不會，而且容器馬上失敗。`-d` 在映像名稱後面，被當成「要在容器裡執行的指令」。nginx 映像的啟動腳本 `/docker-entrypoint.sh` 最後會執行收到的指令，結果找不到叫 `-d` 的程式：

<ac-run src="./runs/order.json" step="1"></ac-run>

結束碼 127 的意思是「找不到要執行的指令」，訊息裡的 `47` 是啟動腳本的行號。`-p`、`--name` 寫到映像後面也一樣：不會生效，只會變成容器裡找不到的指令。

</ac-reveal>

反過來說，在映像後面寫一個真的指令，就能讓容器做別的事：

<ac-run src="./runs/order.json" step="2"></ac-run>

這次容器沒有啟動網站，而是執行 `nginx -v`，印出 `nginx version: nginx/1.31.11` 就結束。前面幾行 `/docker-entrypoint.sh: …` 是啟動腳本看到指令以 `nginx` 開頭，照常先跑一輪設定。第一段的 `docker run --rm alpine:3.22 echo '哈囉，容器'` 也是同一個規則：`echo …` 取代了 alpine 預設的 `/bin/sh`。

## --name：給容器取名字

`docker logs`、`docker stop`、`docker rm` 都要指定是哪個容器。可以用容器 ID，但 `699077f0bda2` 很難記；`--name web` 讓你之後都用 `web` 稱呼它。

<ac-reveal prompt="上一段的 `web` 還在跑。再執行一次 `docker run -d --name web nginx:1.31`，會發生什麼事？">

Docker 拒絕建立，因為名稱 `web` 已經被占用：

<ac-run src="./runs/name.json" step="1"></ac-run>

結束碼 125 表示錯誤來自 Docker 本身，新容器根本沒有建立（對照上一段的 127：容器建立了，是裡面要執行的指令找不到）。訊息裡的 `699077f0bda2…` 就是原本那個 `web` 的容器 ID。

</ac-reveal>

不給 `--name` 也可以，Docker 會隨機取一個「形容詞_科學家」的名字：

<ac-run src="./runs/name.json" step="2-4"></ac-run>

這次拿到的是 `priceless_booth`。之後要操作它，得先從 `docker ps` 的 `NAMES` 欄查出來；第 4 步用這個名字把它刪掉（`-f`：執行中也強制刪除）。

<ac-callout type="pitfall" title="停止的容器也占著名稱">

容器停止（`Exited`）後不會消失，名稱也一直占著，直到 `docker rm`。所以「昨天跑過、今天再跑一次同樣的指令」最常撞到 `Conflict. The container name "/web" is already in use`。解法三選一：`docker rm web` 刪掉舊的（還在跑就 `docker rm -f web`）、換一個名字，或一開始就加 `--rm`。

</ac-callout>

## --rm：一次性的容器用完就丟

<ac-terminal src="./runs/rm.json" rows="12">
</ac-terminal>

第 2 步的 `docker ps -a`（`-a`：連已經停止的也列出來）裡，沒加 `--rm` 的 `once` 已經 `Exited (0)`，卻還留在清單上；第 4 步，加了 `--rm` 的 `once2` 一跑完就不見了。

`--rm` 適合一次性的指令：查版本、跑測試、印個訊息。長駐的服務也可以加，停止時就自動刪除。

<ac-callout type="warning" title="--rm 會連輸出紀錄一起刪掉">

容器一刪，`docker logs` 也就看不到了。容器**一啟動就結束**、需要查原因的時候，先拿掉 `--rm` 再跑一次，才看得到它留下的輸出（第 3 單元會用到）。

</ac-callout>

## -e：同一個映像，用環境變數換設定

映像是固定的，但同一個映像常常要在不同場合用不同設定：測試或正式環境、不同的密碼。慣例是讓程式讀<ac-term>環境變數</ac-term>，`docker run` 用 `-e 名稱=值` 傳進去：

<ac-run src="./runs/env.json" step="1"></ac-run>

`env` 列出容器裡所有的環境變數，兩個 `-e` 給的 `APP_MODE=production`、`GREETING=哈囉` 都在。（`HOSTNAME=5eaeed97f659` 是 Docker 自動設的：容器的主機名稱預設就是容器 ID 的前 12 個字元。）

接下來用同一個映像跑同一段 shell 指令 `sh -c 'echo "$GREETING，模式是 ${APP_MODE:-development}"'`。`${APP_MODE:-development}` 是 shell 的寫法：這個變數沒有值，就用 `development`。

<ac-reveal prompt="只給 `-e 'GREETING=哈囉'`，沒給 `APP_MODE`。容器會印出什麼？換成 `-e 'GREETING=嗨' -e APP_MODE=production` 呢？">

<ac-run src="./runs/env.json" step="2-3"></ac-run>

只給 `GREETING` 時印出 `哈囉，模式是 development`：容器裡沒有 `APP_MODE`，shell 用了預設值。換一組 `-e`，同一個映像就印出 `嗨，模式是 production`。映像不用重做，換設定只要換 `-e`。

</ac-reveal>

<ac-callout type="tip" title="要給哪些變數，看映像的說明">

每個映像讀哪些環境變數，寫在它在 Docker Hub 的說明頁。例如 PostgreSQL 映像**一定**要給 `-e POSTGRES_PASSWORD=…`，沒給的話容器一啟動就結束——第 3 單元會從這個錯誤開始除錯。另外，`-e` 給的值用 `docker inspect` 看得到，真正重要的密碼要用更安全的方式管理。

</ac-callout>

## -p：把容器的埠接到主機

每個容器有自己的網路空間：自己的 IP、自己的 `localhost`、自己一整套<ac-term>埠</ac-term>（port）。容器裡的 nginx 聽 80 埠，指的是**容器的** 80；主機上的瀏覽器連 `localhost:80`，連的是**主機的** 80，兩者沒有關係。這就是開頭「瀏覽器連不上」的原因。

`-p` 在主機上開一個埠，把連進來的連線轉進容器：

- `-p 8080:80`：<ac-term>主機埠</ac-term> 8080 轉到<ac-term>容器埠</ac-term> 80，瀏覽器開 `localhost:8080`。
- 左邊是外面（主機），右邊是裡面（容器）。容器埠由映像裡的程式決定（nginx 是 80），主機埠由你挑一個沒人用的。
- 最前面還可以加<ac-term>綁定位址</ac-term>：`-p 127.0.0.1:8080:80` 只收這台電腦自己的連線；不寫位址等於 `0.0.0.0`，所有網路介面都收，區網其他電腦也連得到。在 Linux 上，Docker 開的埠不受 ufw 這類防火牆規則限制，不想對外就明確綁 `127.0.0.1`。

<ac-terminal src="./runs/ports.json" rows="12">
</ac-terminal>

- 第 2 步看 `PORTS` 欄：`site` 是 `127.0.0.1:32772->80/tcp`，讀法是「主機的 127.0.0.1:32772 轉到容器的 80」；第一段開的 `web` 只有 `80/tcp`，表示容器裡有程式聽 80，但主機沒有轉進去，瀏覽器連不到它。
- 第 3 步：`docker port site` 只列這個容器的對應，`80/tcp -> 127.0.0.1:32772`。
- 第 4、5 步：`site2` 的容器埠一樣是 80，沒有衝突（每個容器有自己的網路空間）；主機那端拿到另一個埠 `32773`。

<ac-callout type="note" title="錄製環境和你的電腦不同的地方" collapsed>

- 錄製用的是多人共用的主機，`-p` 只能綁 `127.0.0.1`，而且不能指定主機埠，所以紀錄裡寫 `-p 127.0.0.1::80`：兩個冒號中間的主機埠留空，由 Docker 挑一個空的，這次挑到 32772 和 32773。在你的電腦上照一般寫法 `-p 8080:80` 就好。
- 從主機用瀏覽器或 curl 連發布出去的埠，錄不進紀錄，所以這門課驗證網站時都用 `docker exec <容器> curl …` 在容器裡連。
- 兩個容器搶同一個主機埠（`port is already allocated`）在錄製環境無法重現，下面關於它的說明沒有實跑紀錄。

</ac-callout>

### 動手：連線走到哪裡

自己設定看看。下面有三個容器：兩個 nginx（聽 80），和一個 Flask 網站 `hello-web`（聽 8000，第 4 單元會自己做出這個映像）。改它們的 `-p`，再從本機瀏覽器或區網另一台電腦連主機的某個埠，看連線一站一站走到哪裡、在哪裡斷掉。四個任務各有一個壞掉的設定，修好並連線成功才算完成。

<ac-widget src="./widgets/portmap.js" height="820" title="埠對應圖解：連線走到哪裡">

互動圖解無法載入時的文字版：`-p 主機埠:容器埠` 把主機上的埠轉進容器。四種常見的「連不上」：

1. 沒加 `-p`：主機上沒有那個埠，連線直接被拒絕（瀏覽器打不開 `localhost:8080`）。補上 `-p 8080:80`。
2. 兩個容器要同一個主機埠：後啟動的那個失敗（`port is already allocated`）。把它的主機埠換成 8081，容器埠不用改。
3. 容器埠寫錯：Flask 聽 8000 卻寫 `-p 8000:80`，連線轉進容器後沒有程式在聽。改成 `-p 8000:8000`。
4. 綁在 `127.0.0.1`：只有這台電腦自己連得到，區網其他電腦連不進來。要開放就綁 `0.0.0.0`（不寫位址時的預設）。

</ac-widget>

### 埠被占用、容器埠寫錯：真機上長什麼樣

<ac-reveal prompt="`site` 裡的 nginx 已經在聽 80。在同一個容器裡再啟動一個 nginx（`docker exec site nginx -g 'daemon off;'`），會怎樣？">

第二個 nginx 搶不到 80 埠：

<ac-run src="./runs/port-busy.json" max-lines="6"></ac-run>

`98: Address already in use` 是作業系統回的錯誤：**同一個網路空間裡，一個埠只能有一個程式聽**。nginx 每 500ms 重試一次，試了 5 次，印出 `still could not bind()` 後放棄；原本的 nginx 和容器都沒受影響（第 2 步）。`nginx -g 'daemon off;'` 正是 nginx 映像預設的指令：讓 nginx 留在前景，不要自己轉到背景。

</ac-reveal>

<ac-callout type="pitfall" title="主機埠衝突：port is already allocated（沒有實跑紀錄）">

主機也是同一個規則，只是錄製環境不能指定主機埠，無法實跑，這裡用文字說明。你的電腦上已經有一個容器用了主機的 8080，另一個容器再寫 `-p 8080:80`，`docker run` 會失敗，訊息裡有 `port is already allocated`；8080 被 Docker 以外的程式占用時，訊息則是 `address already in use`。

解法是**換主機埠**（`-p 8081:80`），容器埠不用動。注意失敗的那個容器已經建立、只是沒啟動，會以 `Created` 狀態留在 `docker ps -a` 裡；重跑之前先 `docker rm` 它，不然會接著撞到名稱衝突。

</ac-callout>

<ac-reveal prompt="有人寫了 `-p 8080:8080` 想連 nginx。主機的 8080 會轉到容器的 8080，但容器裡的 nginx 聽的是 80。連線會怎樣？">

轉進容器之後，8080 沒有程式在聽，連不上。在 `site` 容器裡分別連 80 和 8080 就看得出差別：

<ac-run src="./runs/wrong-port.json"></ac-run>

連 80 拿到 `<title>Welcome to nginx!</title>`；連 8080 是 `curl: (7) Failed to connect to localhost port 8080 after 0 ms: Could not connect to server`。從主機的瀏覽器連，通常會看到連線被重設或無法連線。不確定容器埠是多少時，第 3 步的 `docker inspect` 會列出映像宣告的埠 `{"80/tcp":{}}`，也就是 `-p` 右邊該寫 80。

</ac-reveal>

<ac-callout type="key" title="連不上時，照順序查三件事">

1. `docker ps`：容器是 `Up` 嗎？`PORTS` 有沒有箭頭 `->`？只有 `80/tcp` 表示沒加 `-p`。
2. 箭頭左邊：主機位址和主機埠對不對？`127.0.0.1` 只收本機的連線。
3. 箭頭右邊：容器埠是不是容器裡的程式真的在聽的埠？不確定就用 `docker inspect` 查 `ExposedPorts`。

</ac-callout>

## 綜合練習：組出你要的指令

最後把這些參數組起來。「練習」模式有四個需求，組出符合的指令，條件會一項一項打勾；「自由組合」可以隨意試，組出來的指令剛好實跑過時（例如把 `-d` 寫在映像後面），會直接顯示真實輸出。

<ac-widget src="./widgets/rungen.js" height="980" title="docker run 指令產生器">

指令產生器無法載入時的文字版：依序寫 `docker run`、選項（`-d`、`--rm`、`--name 名稱`、`-p 主機埠:容器埠`、`-e 名稱=值`）、映像，最後才是選填的指令。四個練習的參考答案：

- 一次性指令：`docker run --rm alpine:3.22 echo 哈囉`
- 背景網站：`docker run -d --name web -p 8080:80 nginx:1.31`
- Redis 換主機埠：`docker run -d --name cache -p 6380:6379 redis:8-alpine`
- 資料庫：`docker run -d --name db -e POSTGRES_PASSWORD=你的密碼 -p 127.0.0.1:5432:5432 postgres:18-alpine`

</ac-widget>

所有選項的完整說明在 [docker run 官方文件](https://docs.docker.com/reference/cli/docker/container/run/)。

## 小測驗

<ac-quiz id="docker-run-quiz">
<script type="application/json">
{"questions": [
  {"type": "fill", "q": "讓主機的 8080 轉到容器的 80：`docker run -d -p ___ nginx:1.31`", "answer": ["8080:80", "0.0.0.0:8080:80"], "explain": "左邊是主機埠、右邊是容器埠。nginx 在容器裡聽 80，所以右邊是 80；瀏覽器開 `localhost:8080`。"},
  {"type": "single", "q": "`docker run -d --name api -p 8000:80 hello-web`，hello-web 裡的 Flask 聽 8000。`docker ps` 顯示 `Up`，瀏覽器開 `localhost:8000` 卻連不上。要怎麼改？", "options": ["改成 `-p 80:8000`", "改成 `-p 8000:8000`", "拿掉 `-d`，在前景執行", "加上 `--rm`"], "answer": 1, "explain": "主機埠 8000 沒問題，錯的是右邊的容器埠：連線被轉到容器的 80，那裡沒有程式在聽。容器埠要寫容器裡的程式真正在聽的埠。"},
  {"type": "single", "q": "執行 `docker run --rm nginx:1.31 -p 8080:80`，會發生什麼事？", "options": ["nginx 在前景啟動，主機的 8080 轉到容器的 80", "`-p 8080:80` 被當成容器裡要執行的指令，容器馬上失敗", "Docker 自動把 `-p` 移到映像名稱前面"], "answer": 1, "explain": "映像名稱後面的全部交給容器。實跑把 `-d` 寫在後面得到 `exec: -d: not found`（結束碼 127），`-p` 也是同樣的道理。"},
  {"type": "multi", "q": "下列哪些說法正確？（可複選）", "options": ["加了 `-d` 的容器，輸出要用 `docker logs` 看", "容器停止後，它的名稱就可以給新容器用了", "兩個容器的容器埠都是 80 沒問題，只要主機埠不同", "`--rm` 的容器結束後自動刪除，之後 `docker logs` 也看不到了"], "answer": [0, 2, 3], "explain": "停止的容器還在（`docker ps -a` 看得到），名稱也還占著，`docker rm` 之後才能重用。實跑的 site 與 site2 容器埠都是 80，主機埠分別是 32772、32773。"},
  {"type": "match", "q": "配對錯誤訊息與原因：", "pairs": [["`Conflict. The container name \"/web\" is already in use`", "已經有叫 web 的容器（就算已經停止）"], ["`exec: -d: not found`", "選項寫在映像名稱後面"], ["`curl: (7) Failed to connect to localhost port 8080`", "那個埠沒有程式在聽"], ["`bind() to 0.0.0.0:80 failed (98: Address already in use)`", "同一個網路空間裡，那個埠已經有程式在聽"]], "explain": "四個都是這一單元的真機輸出：name.json、order.json、wrong-port.json、port-busy.json。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="docker-run-practice" title="在自己的電腦做一次">

- [ ] `docker run -d --name web -p 8080:80 nginx:1.31`：印出一長串容器 ID 就回到提示字元
- [ ] `docker ps`：`web` 的 `STATUS` 是 `Up …`，`PORTS` 有 `0.0.0.0:8080->80/tcp`（可能還有一段 `[::]:8080->80/tcp`，是 IPv6 的同一個對應）
- [ ] 瀏覽器打開 `http://localhost:8080`，或執行 `curl -s localhost:8080 | head -4`：看到 `Welcome to nginx!`
- [ ] `docker logs --tail 5 web`：找到一行有 `"GET / HTTP/1.1" 200`，那是剛才那次連線的存取紀錄
- [ ] `docker run -d --name web2 -p 8080:80 nginx:1.31`：主機的 8080 已經給 web 了，應該看到 `port is already allocated`。先 `docker rm web2`，再改用 `-p 8081:80` 跑一次，`localhost:8081` 也是 nginx 首頁
- [ ] `docker run --rm -e GREETING=嗨 alpine:3.22 env`：清單裡有 `GREETING=嗨`；接著 `docker ps -a` 裡找不到這個容器
- [ ] `docker rm -f web web2`：印出 `web` 與 `web2`，`docker ps -a` 裡不再有它們

</ac-checklist>

## 小結

- 選項寫在映像名稱前面：`-d` 放到背景、`--name` 取名、`--rm` 結束就刪、`-e` 傳設定；映像後面的東西會取代容器預設的指令。
- 容器有自己的埠，`-p 主機埠:容器埠` 才把主機的埠接進去；連不上時依序查 `docker ps` 的 `PORTS`、主機位址與主機埠、容器埠。
- 下一單元：[看懂容器狀態與除錯](../lifecycle-debug/)，容器停了、一啟動就結束時，用 `docker ps -a`、`logs`、`exec`、`inspect` 找出原因。

<ac-glossary>

- **前景執行（foreground）**：`docker run` 不加 `-d` 時，容器的輸出直接印在終端機，要等容器結束才回到提示字元。
- **背景執行（detached）**：`docker run -d`，只印出容器 ID 就回來，容器在背景繼續跑，輸出用 `docker logs` 看。
- **容器 ID**：Docker 給每個容器的 64 個字元識別碼，`docker ps` 只顯示前 12 個字元，指令裡可以拿它代替名稱。
- **結束碼（exit code）**：程式結束時回報的數字，0 是成功。`docker run` 的 125 是 Docker 自己的錯誤，127 是容器裡找不到要執行的指令。
- **環境變數（environment variable）**：程式執行時從外部拿到的「名稱＝值」設定，用 `docker run -e` 傳進容器。
- **埠（port）**：同一個 IP 上區分不同服務的號碼，例如網頁伺服器慣用 80。一個網路空間裡，一個埠同時只能有一個程式聽。
- **主機埠**：`-p` 冒號左邊，在主機上開出來讓外面連的埠。
- **容器埠**：`-p` 冒號右邊，容器裡的程式真正在聽的埠。
- **綁定位址（bind address）**：主機埠開在哪個位址上。`127.0.0.1` 只收本機的連線，`0.0.0.0` 收所有網路介面的連線。

</ac-glossary>
