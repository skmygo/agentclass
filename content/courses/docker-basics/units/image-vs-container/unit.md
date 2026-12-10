---
title: 映像與容器到底差在哪
summary: 映像是一疊唯讀的層，容器是在映像上面多疊一層可寫層、再跑起一個程序。同一個映像可以開很多個容器，彼此互不影響。
duration: 15
objectives:
  - 用自己的話說出映像（image）和容器（container）的差別
  - 看懂 `docker pull`、`docker images`、`docker history` 的輸出，知道映像由好幾層組成
  - 解釋為什麼容器刪掉後，在裡面改的東西就不見了
  - 知道容器是共用主機核心、被隔離的程序，不是虛擬機
prereqs:
  - 會在終端機用 `ls`、`cat`、`cd` 這類基本 Linux 指令
---

你寫好一個網站，在自己電腦上跑得好好的，放到伺服器上卻壞了：Python 版本不同、少了一個系統套件、設定檔路徑不一樣。**Docker** 的做法是把「程式＋它需要的整套檔案」打包成一個<ac-term>映像</ac-term>，在任何裝了 Docker 的機器上，都從同一份映像把程式跑起來，跑起來的那個東西叫<ac-term>容器</ac-term>。

這兩個字是整門課的基礎，也最常被混在一起。先看一段真機操作：用**同一個** nginx 映像開兩個容器，只改其中一個。

## 先看一次：同一個映像，開兩個容器

<ac-terminal src="./runs/two.json" step="1-7" rows="16">
</ac-terminal>

注意三件事：第 3 步的 `docker ps` 裡兩個容器的 `IMAGE` 都是 `nginx:1.31`；第 5 步 web1 的首頁已經變成 `<h1>我是 web1</h1>`，第 6 步 web2 的首頁卻還是 `Welcome to nginx!`；第 7 步 `docker diff web1` 列出的 `C /usr/share/nginx/html/index.html`，就是 web1 改過的檔案。

同一個映像開出來的容器，各自有一份「自己的修改」。這份修改放在哪裡？先從映像本身看起。

## 映像：一疊唯讀的層

映像要先下載到本機才能用。`docker pull` 從 <ac-term def="存放映像的伺服器。Docker 預設用 Docker Hub（hub.docker.com），nginx、python、redis 這類官方映像都放在那裡。">registry</ac-term> 下載，冒號後面的 `1.31` 是<ac-term>tag</ac-term>，用來區分同一個映像的不同版本：

<ac-terminal src="./runs/pull.json" step="1-2" rows="14">
</ac-terminal>

`docker pull` 的輸出一行一個雜湊值，每個雜湊值是映像的一<ac-term>層</ac-term>（layer）。下載完，`docker images` 列出本機的映像，`nginx 1.31` 解開後是 `171MB`。

<ac-reveal prompt="第一行是 `40748add9f4f: Already exists`，其他層都是 `Pull complete`。為什麼第一層不用下載？">

這台機器上別的映像剛好也用了一模一樣的一層（Debian 13 的基底）。層是用內容的雜湊值辨認的，內容一樣就是同一層，**只存一份、大家共用**。所以「每個映像都有一份完整作業系統」並不會讓磁碟爆掉。第 4 單元建置 Python 映像時，你會再看到這件事。

</ac-reveal>

`docker history` 把這些層攤開來看（最上面是最後疊上去的）：

<ac-run src="./runs/pull.json" step="3"></ac-run>

有大小的只有 7 行：最下面 `78.8MB` 是 Debian 基底，`92.6MB` 那層是 `RUN` 安裝 nginx 套件，中間幾個 `COPY` 是 nginx 啟動腳本；其他 `0B` 的行只改了設定（環境變數、預設指令、要開的埠），不佔空間。`docker image inspect` 列出的 `RootFS.Layers` 剛好也是 7 個：

<ac-run src="./runs/pull.json" step="4"></ac-run>

<ac-callout type="key" title="映像是什麼">

映像是**唯讀**的範本：一疊檔案系統的層，加上「啟動時要跑什麼指令」之類的設定。下載後它就固定不變，不管開多少個容器、在容器裡怎麼改，映像本身都不會被改到。

</ac-callout>

## 容器：映像上面再疊一層可寫層

`docker run` 從映像開一個容器時，不會把 171MB 複製一份，而是在映像的唯讀層上面多疊一層**空的<ac-term>可寫層</ac-term>**。容器裡讀檔案時從最上層往下找；寫檔案時，Docker 先把那個檔案從下面的唯讀層複製到可寫層再改（copy-on-write，寫入時複製）。

自己操作看看：開兩個容器、改其中一個的首頁、分別看首頁，再試試刪容器和刪映像。

<ac-widget src="./widgets/layers.js" height="620" title="映像與容器模擬器：nginx:1.31">

模擬器無法載入時的文字版：映像 nginx:1.31 有 7 層唯讀層（Debian 基底 78.8MB、nginx 套件 92.6MB、五個小的啟動腳本）。每次 `docker run` 只在上面加一層空的可寫層。在 web1 改首頁時，`index.html` 從第 2 層被複製到 web1 的可寫層再修改，web2 讀到的仍是第 2 層原本的歡迎頁。刪掉 web1 時它的可寫層一起消失；還有容器在用時，`docker rmi` 會被拒絕。

</ac-widget>

回到真機。把改過首頁的 web1 刪掉，再用同一個映像開一個同名的 web1：

<ac-terminal src="./runs/two.json" step="8-10" rows="10">
</ac-terminal>

新的 web1 首頁又是 `Welcome to nginx!`，容器 ID 也換了（`efed6dae…`）。剛才的修改只存在被刪掉的那個容器的可寫層裡，映像從頭到尾沒被改過。

<ac-callout type="pitfall" title="在容器裡改的東西，容器刪掉就沒了">

在容器裡裝套件、改設定、存資料，全部都在可寫層。容器一刪，這些都消失。要「保留修改」有兩條正路：程式與設定寫進 Dockerfile 做成新映像（第 4 單元），資料放到 volume（第 5 單元）。

</ac-callout>

## 容器就是一個被隔離的程序

容器常被說成「輕量的虛擬機」，但它其實更簡單：**就是主機上的一個（或一組）程序**，只是被隔離起來，看不到主機上其他的程序和檔案。

<ac-terminal src="./runs/process.json" rows="14">
</ac-terminal>

- 第 1 步 `docker top web2`：容器裡只有一個 nginx master 加上一排 worker。`PID` 欄是這些程序在**主機上**的編號——它們本來就是主機上的程序。（`USER` 欄的 `message+` 是 `docker top` 拿主機的帳號表去翻譯 UID 101；在容器裡這個 UID 叫 `nginx`。）
- 第 2 步：在 Alpine 容器裡跑 `ps`，只看得到 `ps` 自己，而且它是 `PID 1`。
- 第 3、4 步：Alpine 容器和 Debian 容器的核心版本都是 `7.0.0-34-generic`，就是主機的核心。
- 第 5、6 步：兩個容器的「作業系統」不同（`Alpine Linux` 與 `Debian GNU/Linux 13 (trixie)`），只是因為映像裡的檔案不同。

<ac-compare>
<ac-pane label="虛擬機">

每台虛擬機有**自己的核心**，開機要幾十秒，記憶體要先切一大塊給它。可以在 Linux 主機上跑 Windows。

</ac-pane>
<ac-pane label="容器">

所有容器**共用主機的核心**，啟動就是開一個程序（上面每個 `docker run --rm` 都在半秒內跑完）。Linux 容器只能跑在 Linux 核心上（Mac、Windows 的 Docker Desktop 其實在背後開了一台小的 Linux 虛擬機）。

</ac-pane>
</ac-compare>

## 刪容器、刪映像

用完的容器用 `docker rm` 刪；映像用 `docker rmi`（remove image）刪。順序很重要：

<ac-terminal src="./runs/cleanup.json" rows="12">
</ac-terminal>

第 1 步被拒絕，訊息說得很明白：`container efed6dae3747 is using its referenced image`——還有容器用著這個映像。第 2 步把兩個容器刪掉後，第 4 步的 `docker images` 裡 `nginx 1.31` 還在：映像會一直留著，下次 `docker run` 就不用再下載。

## 一張表整理

| | 映像（image） | 容器（container） |
|---|---|---|
| 是什麼 | 唯讀的層＋啟動設定 | 映像＋一層可寫層＋一個執行中的程序 |
| 怎麼來 | `docker pull` 下載、`docker build` 建置 | `docker run`（或 `docker create`）從映像建立 |
| 能不能改 | 不能，要改就做一個新映像 | 可以，但改動只在自己的可寫層 |
| 列出來 | `docker images` | `docker ps`（加 `-a` 連停止的也列） |
| 刪除 | `docker rmi`（沒有容器在用才行） | `docker rm`（執行中要加 `-f`） |
| 比喻 | 食譜、程式的類別（class） | 照食譜做出來的菜、類別產生的物件 |

<ac-callout type="note" title="這門課的實跑環境" collapsed>

所有輸出都是在一台 Linux 主機（Docker Engine 29.1.3）上透過沙盒工具真的跑出來的。因為是多人共用的主機，工具做了幾件事，讀紀錄時要知道：

- 容器、網路、volume 的實際名稱會加上沙盒前綴，紀錄裡已經去掉，看起來就是你會打的名字。
- `docker images`、`docker ps`、`docker network ls`、`docker volume ls` 只列出這門課自己建立或下載的東西。
- `-p` 只能綁 `127.0.0.1` 的隨機埠（第 2 單元會說明怎麼讀）。
- 每個容器預設有 4GB 記憶體、2 顆 CPU 的上限，`docker inspect`、`docker stats` 裡看得到。

</ac-callout>

## 在你的電腦裝好 Docker

接下來的單元都要動手做。先確認你的電腦上有 Docker：

<ac-tabs group="os">
<ac-tab label="Windows／macOS">

安裝 [Docker Desktop](https://docs.docker.com/desktop/)，安裝後打開它（左下角顯示 Engine running）。在終端機（Windows 用 PowerShell，macOS 用「終端機」）執行 `docker version`。

</ac-tab>
<ac-tab label="Linux">

依發行版照 [Docker Engine 安裝說明](https://docs.docker.com/engine/install/) 用官方套件庫安裝，再照 [安裝後步驟](https://docs.docker.com/engine/install/linux-postinstall/) 把自己加進 `docker` 群組（重新登入後生效），就不必每個指令都加 `sudo`。然後執行 `docker version`。

</ac-tab>
</ac-tabs>

輸出應該像這樣，`Client` 和 `Server` 兩段都有：

<ac-run src="./runs/version.json" max-lines="12"></ac-run>

只有 `Client`、接著出現 `Cannot connect to the Docker daemon` 的話，表示背景的 Docker Engine 沒在跑：Docker Desktop 沒打開，或 Linux 上的服務沒啟動。

## 小測驗

<ac-quiz id="image-vs-container-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "用 `nginx:1.31` 開了 web1、web2 兩個容器，在 web1 裡改了首頁。web2 的首頁會怎樣？", "options": ["也變成新的首頁，因為它們用同一個映像", "還是原本的歡迎頁，修改只在 web1 的可寫層", "web2 會出錯，因為映像被改壞了"], "answer": 1, "explain": "實跑第 5、6 步：web1 是新首頁，web2 還是 `Welcome to nginx!`。映像是唯讀的，修改只寫進 web1 自己的可寫層。"},
  {"type": "single", "q": "`docker rm -f web1` 之後再 `docker run -d --name web1 nginx:1.31`，新 web1 的首頁是？", "options": ["剛才改過的首頁", "原本的 nginx 歡迎頁"], "answer": 1, "explain": "舊容器的可寫層隨容器刪除；新容器是從沒被改過的映像重新開的。"},
  {"type": "multi", "q": "下列哪些說法正確？（可複選）", "options": ["映像由好幾層唯讀層組成", "每開一個容器，就把整個映像複製一份", "容器共用主機的 Linux 核心", "還有容器在用時，`docker rmi` 會被拒絕"], "answer": [0, 2, 3], "explain": "容器只在映像上加一層可寫層，不複製映像。實跑的 `uname -r` 顯示容器的核心就是主機的核心。"},
  {"type": "single", "q": "`docker pull` 的輸出裡出現 `Already exists`，代表？", "options": ["這個映像已經下載過，指令什麼都沒做", "這一層的內容本機已經有了（可能來自別的映像），直接共用", "下載失敗，要重試"], "answer": 1, "explain": "層用內容雜湊辨認，內容相同就共用同一份。"},
  {"type": "match", "q": "配對指令與用途：", "pairs": [["`docker images`", "列出本機的映像"], ["`docker ps -a`", "列出所有容器（含已停止）"], ["`docker history`", "看映像的每一層"], ["`docker diff`", "看容器改了哪些檔案"]], "explain": "`images` 看映像、`ps` 看容器；`history` 看映像怎麼一層層疊起來；`diff` 看容器的可寫層裡有什麼。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="image-vs-container-practice" title="在自己的電腦做一次">

- [ ] `docker pull nginx:1.31`，最後一行應該是 `docker.io/library/nginx:1.31`
- [ ] `docker images`，看到 `nginx` 的 `1.31`
- [ ] `docker run -d --name web1 nginx:1.31` 和 `docker run -d --name web2 nginx:1.31`，再 `docker ps` 看到兩個容器
- [ ] `docker exec web1 sh -c 'echo "<h1>我是 web1</h1>" > /usr/share/nginx/html/index.html'`
- [ ] `docker exec web1 curl -s http://localhost/` 和 `docker exec web2 curl -s http://localhost/`，兩個首頁應該不一樣
- [ ] `docker diff web1`，找到 `C /usr/share/nginx/html/index.html`
- [ ] `docker rm -f web1 web2` 清掉容器，`docker ps -a` 應該是空的

</ac-checklist>

## 小結

- 映像是唯讀的層疊起來的範本，用 `docker pull` 下載、`docker images` 列出；相同的層在本機只存一份。
- 容器＝映像＋一層自己的可寫層＋一個被隔離的程序。改動只在可寫層，容器刪掉就沒了。
- 下一單元：[docker run 的常用參數](../docker-run/)，學會讓容器在背景跑、對外開埠、傳設定、自動清理。

<ac-glossary>

- **映像（image）**：唯讀的檔案系統層加上啟動設定，是建立容器的範本。
- **容器（container）**：從映像建立、在映像上加一層可寫層，並執行一個被隔離的程序。
- **層（layer）**：映像的組成單位，每一層記錄一批檔案的新增或修改，用內容雜湊辨認，可以被多個映像共用。
- **可寫層（writable layer）**：每個容器自己的最上層，容器裡所有的寫入都落在這裡，容器刪除時一起刪除。
- **tag**：映像名稱冒號後面的版本標籤，例如 `nginx:1.31` 的 `1.31`；沒寫時預設是 `latest`。

</ac-glossary>
