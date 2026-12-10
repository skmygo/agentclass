---
title: 看懂容器狀態與除錯
summary: 容器會在 Created、Running、Paused、Exited 之間移動；它停掉的時候，用 docker ps -a、logs、exec、inspect 與結束碼找出原因。
duration: 18
objectives:
  - 說出容器在不存在、Created、Running、Paused、Exited 之間怎麼移動，以及哪些指令在哪些狀態會報錯
  - 用 `docker ps -a`、`docker logs`、`docker exec`、`docker inspect` 找出容器為什麼停了
  - 從結束碼判斷原因：0 正常結束、1 程式回報錯誤、137 被 SIGKILL（`docker kill` 或記憶體不足）
prereqs:
  - 讀過 [docker run 的常用參數](../docker-run/)（`-d`、`--name`、`-e`）
---

你照著教學在背景開一個 PostgreSQL 資料庫：`docker run -d --name db postgres:18-alpine`。終端機印出一長串容器 ID，沒有任何錯誤訊息。過幾秒想連線，卻怎麼也連不上；打 `docker ps` 一看，清單是空的。

容器跑到哪裡去了？先看真機上發生的事。

## 印出了 ID，卻不在 docker ps 裡

<ac-terminal src="./runs/db-exits.json" step="1-3" rows="10">
</ac-terminal>

容器沒有消失。`docker ps` 只列**執行中**的容器，加 `-a`（all）才連停掉的也列出來。第 3 步的 STATUS 欄 `Exited (1) 4 seconds ago` 說了兩件事：它已經停了（Exited），而它的<ac-term>主程式</ac-term>結束時回報的<ac-term>結束碼</ac-term>是 1。

<ac-reveal prompt="第 1 步的 `docker run -d` 印出了 ID、沒有報錯，為什麼容器還是停了？">

`-d` 只負責建立容器、把主程式啟動起來，啟動成功就立刻回到提示字元（第 1 步只花了 174 毫秒）。PostgreSQL 是在啟動之後才發現少了設定、自己結束的，那時 `docker run` 早就回報成功了。所以**印出 ID 只代表「啟動了」，不代表「跑得起來」**；開完背景容器，習慣再看一次 `docker ps`。

</ac-reveal>

要查出它為什麼停，先弄清楚容器有哪些狀態、每個指令會把它帶到哪裡；再回來用四個工具查 db。

## 容器的一生：五種狀態

一個容器從建立到刪除，會在這幾個狀態之間移動。`docker ps -a` 的 STATUS 欄就是狀態的寫法（下表的字取自實跑紀錄）：

| 狀態 | `docker ps -a` 的 STATUS | 意思 |
|---|---|---|
| 不存在 | （清單裡沒有它） | 還沒建立，或已經 `docker rm` |
| Created | `Created` | `docker create` 建好了可寫層與設定，主程式還沒啟動 |
| Running | `Up Less than a second` | 主程式在跑 |
| Paused | `Up Less than a second (Paused)` | 容器裡所有程序被凍結，還在記憶體裡但不會被執行 |
| Exited | `Exited (0) Less than a second ago` | 主程式結束了，括號裡是結束碼；容器和可寫層都還在，可以再啟動 |

哪個指令在哪個狀態會成功、會報錯？自己按按看。預設是**先猜再按**：按下指令後先預測「成功還是報錯、容器會到哪個狀態」，再看實跑結果。猜熟了切到**挑戰**，用最少的指令把容器帶到指定狀態。

<ac-widget src="./widgets/lifecycle.js" height="900" title="容器生命週期狀態機：對容器 web 下指令">

狀態機無法載入時的文字版：`docker create` → Created；`docker start`（或 `restart`）→ Running；`docker pause` → Paused，`docker unpause` 回到 Running；`docker stop` → Exited (0)（nginx 正常結束），`docker kill` → Exited (137)；Exited 的容器可以 `docker start` 回到 Running，可寫層都還在；`docker rm` 只能刪 Created 或 Exited 的容器，Running 與 Paused 要用 `docker rm -f`。會報錯的組合：對 Created 或 Exited 的容器 `pause`、`kill`（`is not running`）；對沒暫停的容器 `unpause`（`is not paused`）；對 Paused 的容器 `start`（`cannot start a paused container, try unpause instead`）與 `rm`（`must be unpaused first`）；對 Running 的容器 `rm`（`container is running`）。

</ac-widget>

狀態機的終端機下方有兩種「結束碼」，不要混在一起：一種是 `docker pause` 這類**指令本身**成功（0）或失敗（1）；另一種是 STATUS 括號裡、**容器的主程式**結束時回報的數字。除錯時看的是後者。

同一個容器 web 在真機上走一遍 create、start、pause 與三個錯誤。注意每次 `docker ps -a` 的 STATUS 欄怎麼變：

<ac-terminal src="./runs/lifecycle.json" step="1-11" rows="14">
</ac-terminal>

第 8、10、11 步的錯誤訊息都直接說明了原因：`is already paused`、`is not paused`，以及 `container is running: stop the container before removing or force remove`。

整理成一張表（「不變」＝成功但狀態沒變）：

| 指令 | Created | Running | Paused | Exited |
|---|---|---|---|---|
| `start` | → Running | 不變 | 報錯 | → Running |
| `stop` | 不變 | → Exited | → Exited | 不變 |
| `restart` | → Running | 重新啟動 | → Running | → Running |
| `pause` | 報錯 | → Paused | 報錯 | 報錯 |
| `unpause` | 報錯 | 報錯 | → Running | 報錯 |
| `kill` | 報錯 | → Exited (137) | → Exited (137) | 報錯 |
| `rm` | → 不存在 | 報錯 | 報錯 | → 不存在 |
| `rm -f` | → 不存在 | → 不存在 | → 不存在 | → 不存在 |

另外兩個規則：對**不存在**的容器下 `create`、`run` 以外的指令，Docker 會回報找不到這個容器；名稱已經被占用時再 `create` 或 `run`，會得到第 2 單元看過的 `Conflict. The container name "/web" is already in use` 錯誤。

## stop 和 kill：差在給不給程式收尾

兩個指令都會讓執行中的容器變成 Exited，差別在括號裡的數字。

<ac-reveal prompt="上面的真機紀錄裡，`docker stop web` 之後 STATUS 是 `Exited (0)`。如果改用 `docker kill web`，括號裡會是多少？">

`137`。程式被訊號終止時，結束碼是 **128 加上訊號編號**。`docker kill` 預設送 <ac-term>SIGKILL</ac-term>（9 號訊號），128 ＋ 9 ＝ 137。下面右欄就是實跑結果。

</ac-reveal>

<ac-compare>
<ac-pane label="`docker stop`：先請它自己結束">

<ac-run src="./runs/lifecycle.json" step="12" title="docker stop"></ac-run>

先送映像設定的停止<ac-term>訊號</ac-term>（大多數映像是 <ac-term>SIGTERM</ac-term>；nginx 映像設定成 `SIGQUIT`，第 1 單元 `docker history` 裡那行 `STOPSIGNAL SIGQUIT` 就是它），讓程式關掉連線、寫完檔案再結束；等 10 秒還沒結束，才補送 SIGKILL。

接著 `docker ps -a`（第 13 步）的 STATUS：`Exited (0) Less than a second ago`。nginx 收尾後正常結束。

</ac-pane>
<ac-pane label="`docker kill`：直接終止">

<ac-run src="./runs/lifecycle.json" step="18" title="docker kill"></ac-run>

直接送 SIGKILL，核心立刻終止程序，不等待，程式也完全沒有機會收尾。

接著 `docker ps -a`（第 19 步）的 STATUS：`Exited (137) Less than a second ago`。137 ＝ 128 ＋ 9。

</ac-pane>
</ac-compare>

平常停容器用 `docker stop`（程式收尾比較久時可以用 `-t` 給更長的等待秒數）；`docker kill` 留給卡住、stop 等不完的時候。資料庫這類正在寫檔的程式被直接終止，下次啟動可能要先花時間做復原。

<ac-callout type="pitfall" title="`docker rm -f` 也是直接終止">

`rm -f` 對執行中的容器等於先送 SIGKILL 再刪除：不給程式收尾，可寫層也一起刪掉。正在寫資料的容器，先 `docker stop` 再 `docker rm`。

</ac-callout>

## 容器為什麼停了：四個除錯工具

回到一開始的 db。容器停了之後，從外面還是查得到很多東西。先看它停之前說了什麼，再補上缺的設定重開：

<ac-terminal src="./runs/db-exits.json" step="4-9" rows="14">
</ac-terminal>

第 4 步一眼就看到原因：`Database is uninitialized and superuser password is not specified`，要求設定 `POSTGRES_PASSWORD`。第 5 步用 `inspect --format` 只取出狀態與結束碼（`狀態=exited 結束碼=1`），寫腳本檢查時很好用。補上 `-e POSTGRES_PASSWORD=change-me` 重開後，第 8 步是 `Up 4 seconds`，第 9 步最後一行是 `database system is ready to accept connections`。

四個工具各回答一個問題：

<ac-tabs label="除錯工具">
<ac-tab label="ps -a">

**它現在是什麼狀態？結束碼多少？** 先看 STATUS 欄。下面這份清單同時有執行中與已停止的容器：

<ac-run src="./runs/exits.json" step="6" title="docker ps -a：執行中與已停止的容器"></ac-run>

`box2` 與 `db` 是 `Up`，`box` 是 `Exited (0) 2 seconds ago`：主程式正常結束了。`COMMAND` 欄是主程式（`"/bin/sh"`、`"sleep infinity"`），太長會被截斷（`"docker-entrypoint.s…"`）。

</ac-tab>
<ac-tab label="logs">

**它結束前說了什麼？** `docker logs` 印出主程式寫到標準輸出與標準錯誤的內容。容器停了也查得到，刪掉才沒了。`--tail N` 只看最後 N 行，`-f` 持續追蹤新的輸出：

<ac-run src="./runs/db-exits.json" step="9" title="docker logs：只看最後 3 行"></ac-run>

程式自己出錯結束時（結束碼 1 這類），原因通常就在最後幾行。

</ac-tab>
<ac-tab label="exec">

**進去看看。** `docker exec` 在**執行中**的容器裡再跑一個指令，用的是容器裡的程式與檔案：

<ac-run src="./runs/tools.json" step="1-2" title="docker exec：在執行中的 db 裡跑指令"></ac-run>

第 2 步的主機名稱 `fe5537710dc6` 就是容器 ID 的前 12 碼。要開一個互動的 shell，用 `docker exec -it db sh`。容器已經停了就進不去，要先 `docker start`，或改用 logs 與 inspect。

</ac-tab>
<ac-tab label="inspect">

**完整的設定與狀態。** `docker inspect` 印出一大段 JSON（下面只節錄開頭），`State` 裡有狀態、結束碼、`OOMKilled`：

<ac-run src="./runs/tools.json" step="3" title="docker inspect（節錄開頭）"></ac-run>

整段太長，平常用 `--format` 只取需要的欄位（`{{.State.ExitCode}}` 這種寫法是 Go 範本，大小寫要和 JSON 一致）：

<ac-run src="./runs/tools.json" step="4,6" title="docker inspect --format：只取需要的欄位"></ac-run>

</ac-tab>
</ac-tabs>

<ac-callout type="warning" title="用 `-e` 給的密碼，inspect 看得到">

環境變數是容器設定的一部分，任何能執行 `docker inspect` 的人都看得到：

<ac-run src="./runs/tools.json" step="5" title="容器的環境變數"></ac-run>

練習時無妨；正式環境改用檔案傳密碼，例如 PostgreSQL 映像支援 `POSTGRES_PASSWORD_FILE`，把密碼放在掛進容器的檔案裡。

</ac-callout>

<ac-callout type="note" title="錄製環境和你的電腦不一樣的地方" collapsed>

- `docker ps -a` 只列出這門課自己建立的容器，所以清單很短。你的電腦上會列出所有容器，包括以前練習留下來的。
- 每個容器預設有 4GB 記憶體、2 顆 CPU 的上限（下一節 `docker stats` 的 `4GiB` 就是這個）。你的電腦上沒有加 `--memory` 時，容器可以用到主機（或 Docker Desktop 虛擬機）的全部記憶體。

</ac-callout>

## 三種「一啟動就結束」

db 是程式自己報錯。容器一啟動就停，還有另外兩種常見原因，結束碼和日誌的樣子都不一樣。下面三個案例都是真機紀錄：先看症狀，自己挑工具查線索，再下診斷。

<ac-widget src="./widgets/whystop.js" height="600" title="容器為什麼停了？三個真實案例">

互動無法載入時的文字版：案例 1 db 是 `Exited (1)`，`docker logs db` 說缺少 `POSTGRES_PASSWORD`，補上 `-e` 就好。案例 2 box 是 `Exited (0)`、日誌空白，`docker inspect --format '{{json .Config.Cmd}}' box` 看到預設指令是 `["/bin/sh"]`：在背景沒有輸入可讀，shell 就結束了；改成 `docker run -d --name box2 alpine:3.22 sleep infinity` 就會留下來。案例 3 hog 用 `--memory 32m` 限制記憶體、讓 `tail` 吃下 200MB，一個字都沒印就以結束碼 137 結束，`docker inspect` 看到 `結束碼=137 OOMKilled=true`：被核心的 OOM killer 砍掉。完整紀錄在下方的「案例 2、3 的完整實跑紀錄」。

</ac-widget>

三個案例歸納成一張表，看到結束碼就知道先查什麼：

| 結束碼 | 意思 | 先查什麼 |
|---|---|---|
| 0 | 主程式正常結束（做完了，或像 `sh` 一樣沒事可做） | `docker inspect --format '{{json .Config.Cmd}}'`：跑的是不是一個會一直執行的程式 |
| 1（或其他小數字） | 程式自己回報錯誤 | `docker logs`：錯誤訊息通常在最後幾行 |
| 127 | 找不到要執行的指令（第 2 單元把 `-d` 寫在映像名稱後面，得到 `exec: -d: not found`） | `docker run` 映像名稱後面寫了什麼 |
| 137 | 128 ＋ 9：被 SIGKILL 終止 | 有人下 `docker kill`、`rm -f` 嗎？沒有的話查 `{{.State.OOMKilled}}` |
| 143 | 128 ＋ 15：被 SIGTERM 終止，程式沒有自己處理這個訊號（這門課沒有錄到） | 通常是 `docker stop` 造成，屬於正常的停止 |

<ac-callout type="key" title="容器停了，照這個順序查">

`docker ps -a` 看 STATUS 與結束碼 → `docker logs` 看它最後說了什麼 → 日誌是空的，用 `docker inspect` 查 `OOMKilled` 與 `Config.Cmd`。主程式結束，容器就結束。

</ac-callout>

被記憶體上限砍掉之前，可以用 `docker stats` 看用量（`--no-stream` 只取一次，不加會持續更新）：

<ac-run src="./runs/tools.json" step="7" title="docker stats：CPU 與記憶體用量"></ac-run>

db 目前用了 `27.12MiB`，離上限還很遠。如果某個容器的用量一路逼近上限，下一個 `Exited (137)` 多半就是它。

<ac-callout type="note" title="案例 2、3 的完整實跑紀錄" collapsed>

<ac-run src="./runs/exits.json"></ac-run>

</ac-callout>

## 小測驗

<ac-quiz id="lifecycle-debug-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "`docker run -d --name api myapp` 印出了容器 ID，但 `docker ps` 裡沒有它，`docker ps -a` 的 STATUS 是 `Exited (1) 3 seconds ago`。下一步最該做什麼？", "options": ["`docker start api` 再試一次", "`docker logs api`，看它結束前印了什麼", "`docker exec api sh` 進去看設定檔", "加大記憶體上限重開"], "answer": 1, "explain": "結束碼 1 是程式自己回報錯誤，原因通常就寫在日誌最後幾行（db 的例子是缺少 `POSTGRES_PASSWORD`）。原樣再啟動只會因為同樣的原因結束；容器停了也不能 `exec`；記憶體不足的結束碼是 137，不是 1。"},
  {"type": "single", "q": "一個處理資料的容器 STATUS 是 `Exited (137) 2 minutes ago`，`docker logs` 是空的，也沒有人下過 `docker kill` 或 `docker rm -f`。先查什麼？", "options": ["`docker inspect --format '{{.State.OOMKilled}}'`", "`docker logs --tail 100`", "`docker inspect --format '{{json .Config.Cmd}}'`"], "answer": 0, "explain": "137 ＝ 128 ＋ 9，被 SIGKILL 終止。沒人下 kill，最常見的就是記憶體超過上限被 OOM killer 砍掉；被砍的程式來不及留下任何輸出，所以日誌是空的。實跑的 hog 案例得到 `OOMKilled=true`。"},
  {"type": "multi", "q": "容器 web 目前是 Paused。下列哪些指令會**成功**？（可複選）", "options": ["`docker start web`", "`docker stop web`", "`docker rm web`", "`docker rm -f web`", "`docker kill web`", "`docker unpause web`"], "answer": [1, 3, 4, 5], "explain": "暫停中可以 stop（實跑得到 `Exited (0)`）、kill（`Exited (137)`）、`rm -f`、unpause。`start` 會被拒絕（`cannot start a paused container, try unpause instead`），不加 `-f` 的 `rm` 也會（`container is paused and must be unpaused first`）。"},
  {"type": "single", "q": "`docker run -d --name box alpine:3.22` 之後 STATUS 是 `Exited (0)`、日誌是空的。你想讓它留著、之後再 `docker exec` 進去。該怎麼做？", "options": ["`docker start box`，再啟動一次就好", "刪掉重開，給它一個不會結束的主程式：`docker run -d --name box alpine:3.22 sleep infinity`", "直接 `docker exec box sh`", "加上 `--memory 1g` 重開"], "answer": 1, "explain": "Alpine 映像的預設指令是 `/bin/sh`，在背景沒有輸入可讀，馬上正常結束（0）。再 start 一次還是一樣；容器停了也不能 exec。主程式不結束，容器才會留下來，實跑的 `box2` 用 `sleep infinity` 就一直是 `Up`。"},
  {"type": "match", "q": "配對容器的結束碼與最可能的原因：", "pairs": [["0", "主程式正常結束"], ["1", "程式自己回報錯誤"], ["127", "找不到要執行的指令"], ["137", "被 SIGKILL 終止（`docker kill` 或記憶體不足）"]], "explain": "128 以上的結束碼表示被訊號終止，減掉 128 就是訊號編號：137 − 128 ＝ 9（SIGKILL）。127 是 shell 找不到指令，第 2 單元把 `-d` 寫在映像名稱後面就得到 `exec: -d: not found`。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="lifecycle-debug-practice" title="在自己的電腦查一次容器為什麼停了">

- [ ] `docker run -d --name db postgres:18-alpine`，印出一串 ID；幾秒後 `docker ps` 看不到它，`docker ps -a` 的 STATUS 是 `Exited (1) …`
- [ ] `docker logs db`，找到 `You must specify POSTGRES_PASSWORD to a non-empty value`；`docker inspect --format '{{.State.ExitCode}}' db` 印出 `1`
- [ ] `docker rm db`，再加上 `-e POSTGRES_PASSWORD=change-me` 重開；`docker ps` 的 STATUS 是 `Up …`，`docker logs --tail 3 db` 的最後一行是 `database system is ready to accept connections`
- [ ] `docker exec db psql -U postgres -c 'SELECT version();'`，看到 `PostgreSQL 18` 開頭的版本字串
- [ ] `docker pause db`，`docker ps` 的 STATUS 後面多了 `(Paused)`；這時 `docker rm db` 會被拒絕，訊息裡有 `must be unpaused first`；再 `docker unpause db`
- [ ] `docker run --name hog --memory 32m --memory-swap 32m alpine:3.22 sh -c 'head -c 200m /dev/zero | tail'`，什麼都沒印；接著 `echo $?`（PowerShell 用 `$LASTEXITCODE`）是 `137`，`docker inspect --format '{{.State.OOMKilled}}' hog` 是 `true`
- [ ] `docker rm -f db hog` 清掉練習用的容器，`docker ps -a` 裡不再有它們

</ac-checklist>

## 小結

- 容器在 Created、Running、Paused、Exited 之間移動，`docker ps -a` 的 STATUS 欄告訴你它在哪裡；主程式一結束，容器就變成 Exited，但它和可寫層都還在，`docker start` 就能再跑。
- 容器停了，先看結束碼：0 是正常結束、1 是程式報錯（看 `docker logs`）、137 是被 SIGKILL（有人 `docker kill`，或 `OOMKilled=true`）；`docker exec` 與 `docker inspect` 用來進去看與精準取出設定。
- 下一單元：[Dockerfile 與分層快取](../dockerfile-cache/)，開始做自己的映像。

<ac-glossary>

- **主程式**：容器啟動時執行的那個程式（映像預設的指令，或 `docker run` 映像名稱後面寫的指令）。它結束，容器就結束。
- **結束碼（exit code）**：程式結束時回報的數字，0 表示成功，其他表示出錯或被終止。`docker ps -a` 的 `Exited (1)` 括號裡就是主程式的結束碼。
- **訊號（signal）**：作業系統通知程序的方式，每種訊號有編號。程式被訊號終止時，結束碼是 128 加上訊號編號。
- **SIGTERM**：15 號訊號，請程式自己收尾後結束，程式可以攔下來處理。`docker stop` 預設送這個（映像可以改成別的，例如 nginx 用 `SIGQUIT`）。
- **SIGKILL**：9 號訊號，核心直接終止程序，程式無法攔截、沒有機會收尾。`docker kill` 預設送這個，結束碼 137。
- **OOM killer**：Linux 核心在記憶體不夠時強制終止程序的機制（OOM 是 Out Of Memory）。容器超過 `--memory` 上限時被它用 SIGKILL 砍掉，`docker inspect` 的 `OOMKilled` 會是 `true`。

</ac-glossary>
