# docker-basics 製作筆記

> 給接手的 AI 看，不發布。完整規格見同目錄的 `PLAN.md`。

## 受眾與先備
- 完全沒用過 Docker、但會基本 Linux 指令（`ls`、`cat`、`cd`、`curl`）的人。語氣給台灣讀者，指令與輸出照實。
- 讀者需要在自己電腦裝 Docker（第 1 單元有 Docker Desktop／Docker Engine 的官方連結與 `docker version` 實跑輸出）。

## 製作歷程
- 願望 w2612110009570f9b：完成第 1 單元 `image-vs-container`；2～6 單元只錄了紀錄、寫了部分 widget，unit.md 是佔位。
- 願望 w261211005441adce（2026-12-11）：完成第 2～6 單元。
  - 舊的 2～6 單元紀錄是 sbx 簽章機制上線前錄的（全部 unsigned，不能 annotate／trim），**全部用同樣的指令重錄**，現在都有簽章；同時補錄了新情境（見下）。
  - 錄製由主代理依序做（容器名稱 web／db／site／app 在各單元重複，平行錄製會撞名），五個子代理平行寫 unit.md 與 widget，主代理審稿整合。
  - 第 1 單元的 5 份紀錄（`image-vs-container/runs/*.json`）**仍是 unsigned**，這次沒有動（不在願望範圍；重錄會改變內文引用的容器 ID `efed6dae3747` 等）。之後要重錄時記得同步改 unit.md 與 `widgets/layers.js`。

## 課綱（6 單元，兩章）與理由
1. `image-vs-container` 映像與容器：同一個映像開兩個容器只改一個 → 層、可寫層、copy-on-write、容器是程序。
2. `docker-run` docker run 的常用參數：-d、選項順序、--name、--rm、-e、-p；名稱衝突、選項寫在映像後面（`exec: -d: not found` 127）、埠被占用、容器埠寫錯是真機錯誤。
3. `lifecycle-debug` 看懂容器狀態與除錯：生命週期狀態機（51 步實跑查表）＋ ps／logs／exec／inspect；三種一啟動就結束（postgres 缺密碼 1、alpine 沒前景程式 0、OOM 137 且無輸出）。
4. `dockerfile-cache` Dockerfile 與分層快取：hello-web（Flask）兩種 Dockerfile 寫法的快取命中、`.env` 密碼被 COPY 進映像 → `.dockerignore`、COPY 檔名打錯的建置失敗。
5. `volumes` volume 與 bind mount：資料庫沒掛 volume 重開資料表不見 → 具名 volume 修好；PostgreSQL 18 照舊教學掛 `/var/lib/postgresql/data` 被拒絕；bind 即時同步與 root 擁有的檔案；空資料夾蓋掉網頁（403）vs 空 volume 預先填入；少寫 `./`；`:ro`；`-v` 自動建目錄 vs `--mount` 報錯。
6. `networks` 自訂網路：預設 bridge 沒有名稱解析、自訂網路內建 DNS（`nameserver 127.0.0.11`）、容器之間不需要 -p、不同網路隔離與 `network connect`、localhost 與只聽 127.0.0.1；結尾有全課總結。

順序理由：先會「用別人的映像」（1–3），再「做自己的映像」（4），最後處理服務化會遇到的資料（5）與連線（6）。compose 刻意不教（sbx 不支援 compose），第 6 單元結尾一句話帶過。

## 實跑環境
- 全部用 `sbx docker … --record`（`kind: docker-host`）在共用主機的 Docker Engine **29.1.3**（overlay2、BuildKit，Ubuntu 24.04 主機、核心 7.0.0-34-generic）錄製；2～6 單元於 2026-12-11 重錄。
- 映像：`nginx:1.31`（Debian 13、nginx 1.31.11，有 curl）、`alpine:3.22`、`postgres:18-alpine`（PostgreSQL 18.7）、`redis:8-alpine`、`python:3.13-slim`（Python 3.13.18；Flask 3.1.3）。
- 錄製用的腳本與專案檔放在願望暫存目錄（不在 repo）；hello-web 每個版本的檔案內容寫在 PLAN.md 附錄。
- sbx 造成、讀者電腦上不會出現的差異（教材裡都有 collapsed 說明）：
  - **-p 一律改綁 127.0.0.1 的隨機埠**：紀錄寫 `-p 127.0.0.1::80`，`docker ps` 顯示 `127.0.0.1:32772->80/tcp`。主機埠衝突（`port is already allocated`）**無法重現**，教材以文字說明並標「沒有實跑」；真機錯誤改用「同一容器內再開一個 nginx → `98: Address already in use`」。
  - 從主機 curl 發布出去的埠錄不進紀錄，HTTP 驗證都用 `docker exec <容器> curl …`（python 映像沒有 curl，用 `python -c 'import urllib.request …'`）。
  - 名稱加前綴（`acsbx-<願望>-`）並在輸出中去掉。**自訂網路上的名稱解析**因此對不上，錄製時加 `--network-alias <同名>`，用 `--show` 顯示讀者會打的指令（networks 單元有 collapsed 說明）。
  - 每個容器預設 `--memory 4g --cpus 2`；volume inspect 的 `Labels` 有 `agentclass.*`；`docker images`／`ps`／`volume ls`／`network ls` 只列本願望的東西。
  - `hello-app:latest` 這個 tag 被主機上別的願望占用（sbx 不准覆蓋），第 4 單元的映像改叫 **hello-web**。
  - BuildKit 的建置快取是整台主機共用的：重錄時要讓檔案內容和以前建過的不同，否則「第一次建置」會意外全部 CACHED（這次 requirements.txt 加了 `# 網站需要的套件` 這行就是為了這個）。`WORKDIR /app` 在第一次建置就是 CACHED，note 與內文都有解釋。
- 錄製時的真實插曲（保留在紀錄裡，note 或內文有說明）：
  - fg.json 第 2 步前景 nginx 6 秒後被 sbx 中止（exit 124），容器還留著，錄完另外 `rm -f`（沒有錄）。
  - name.json 的隨機名稱是 `priceless_booth`。
  - exits.json 第 7 步 OOM：這次**一個字都沒印**（舊版紀錄印了兩行 `Killed`），結束碼 137。
  - isolation.json 第 3 步跨網路查名字等了約 20 秒回 `Try again`（主機 DNS 轉送）。
- **不要錄 `cat /etc/resolv.conf`**：完整內容的 `search` 行會帶出錄製主機的內部網域（第一次錄 custom.json 時發生，已刪除重錄成 `grep nameserver`）。容器裡的 `nslookup` 也會把那個網域接在名字後面。
- 只改過 note 的步驟（sbx annotate）：docker-run fg 第 2 步、port-busy 第 2 步；lifecycle-debug lifecycle 第 12 步（nginx 的 STOPSIGNAL 是 SIGQUIT）、exits 第 7 步；dockerfile-cache bad-order 第 1、2 步；volumes db-volume 第 4 步、typo 第 3 步；networks isolation 第 3 步。lifecycle-debug tools.json 第 3 步（docker inspect）用 sbx trim 裁成前 21 行。
- 重錄注意：容器 ID、隨機埠、時間、IP、耗時都會變，unit.md 內文與 widget 有大量引用（例如 `699077f0bda2`、`32772`、`priceless_booth`、`fe5537710dc6`、`17:04:19`、`653 ms`、`172.23.0.2`），ac-chart 的數字取自 `duration_ms`。重錄後要逐一核對。

## 互動設計（widget）
- `image-vs-container/widgets/layers.js`：映像與容器模擬器。7 層唯讀層取自 `docker history`，容器卡片顯示自己的可寫層；改首頁示範 copy-on-write、`docker rm` 讓可寫層消失、有容器時 `docker rmi` 顯示 cleanup.json 的真實錯誤。
- `docker-run/widgets/portmap.js`：埠對應圖解。三個容器（web、web2、api＝hello-web）的 `-p` 與綁定位址可調，從本機瀏覽器或區網另一台電腦連某個主機埠，逐站看連線走到哪裡、在哪裡斷。四個「修好壞掉的設定」任務（沒加 -p、主機埠衝突、容器埠寫錯、綁 127.0.0.1），完成要真的連線成功。主機埠衝突標「示意，未實跑」。
- `docker-run/widgets/rungen.js`：docker run 指令產生器。勾參數組指令、逐段解釋；組出的指令等於實跑紀錄某一步時顯示真實輸出（含 order.json；同一指令有兩種實跑結果時兩個都列）；映像後面接 `-` 開頭的東西會警告並顯示 `exec: -d: not found`。另有四個練習需求，條件即時打勾。
- `lifecycle-debug/widgets/lifecycle.js`：生命週期狀態機（SVG，窄版改成膠囊列）。三種模式：自由操作、先猜再按（預測報錯／不變／到哪個狀態，計分）、挑戰（5 題，用最少指令到達目標）。每個（狀態, 指令）對應 lifecycle／lifecycle-more／db-exits 的一步（「執行中＋restart」是主代理審稿時補錄的 lifecycle-more 第 29–32 步）。
- `lifecycle-debug/widgets/whystop.js`（新）：「容器為什麼停了」三個真實案例（db exit 1、box exit 0、hog OOM 137）。讀者挑工具查線索、再下診斷；答對後顯示修正後的實跑（hog 沒有修正紀錄，只有文字）。
- `dockerfile-cache/widgets/cache.js`（新）：「改一行，看哪些層要重建」。選 Dockerfile 寫法（直覺／調整順序）、是否有 .dockerignore、六種改動（不改、app.py、README、requirements、改 CMD、換 FROM），先替每一步猜 CACHED／重做，按 `docker build` 逐列揭曉、畫出「從這一步開始失效」並說明原因、計分、用紀錄裡的真實秒數估耗時。7 種組合對得上實跑（bad-order 2–4、good-order 2–4、dockerignore 5），顯示那次建置的真實輸出；其他標「依規則推算，未實跑」。規則已用 node 對 7 份紀錄逐步比對過。
- `volumes/widgets/mounts.js`：「資料去哪了」。同一支程式兩種用法（`data-variant`）：`basic` 三種掛法（不掛／`-v html:`／`-v ./site:`），刪容器前先猜檔案還在不在；`full` 七種寫法（./site、./empty、html、少寫 ./、./nope、--mount ./nope、:ro），docker run 前先猜首頁是什麼。主機／volume／容器三個區塊顯示檔案落在哪裡，對得上實跑就顯示紀錄輸出。
- `networks/widgets/netlab.js`：容器網路實驗台。勾選四個容器（db、db2、app、stranger）接在哪些網路（bridge、app-net、other-net）、db2 聽哪個位址，選來源／目標／方式（名字、IP、localhost）先猜結果再揭曉；每次改動顯示對應的 `docker network connect/disconnect` 指令；三個挑戰任務。實跑過的 IP 用實際值（db：bridge 172.17.0.4、app-net 172.23.0.2；app：172.23.0.3），其他標「示意」。
- 另外用到的共用元件：每單元開場都是 `ac-terminal`；`ac-reveal` 先猜再看（每單元 3～6 個）；第 3 單元 `ac-tabs`（四個工具）、`ac-compare`（stop vs kill）；第 4 單元 `ac-filetree`、`ac-steps`（Dockerfile 行 ↔ BuildKit 輸出 ↔ history）、`ac-chart`（實測建置耗時）、`ac-compare`；第 6 單元 `ac-diagram`（app-net 拓撲，5 步）、`ac-flow`（名稱解析時序）。
- widget 內距：`.ac-widget__root` 只有外框、沒有內距，widget 根節點要自己留白。這門課的寫法是根節點 `padding: .85rem`，容器窄於 420px 時 `.6rem`（`mounts.js`、`portmap.js`、`rungen.js`；2026-12-11 補上後兩個）。`portmap.js` 為了在 1280 寬三欄並排時不切掉「主機 8080」「容器 8000」選單的字，容器卡片的左右內距與 `-p` 那一列的選單內距也縮小了一些。`layers.js`、`lifecycle.js`、`whystop.js`、`cache.js`、`netlab.js` 還是貼齊外框。
- 有狀態元件 id：`<unit>-quiz`、`<unit>-practice`；第 4 單元另有 `dockerfile-cache-predict`（先猜的小測驗，第一題必須是單選題：冒煙測試會點頁面上第一個 ac-quiz 的單選題）。

## 已知限制
- `<ac-glossary>` 在全站都是 `display: inline`，邊框會變成上下兩個小框（第 1 單元也一樣）。修法是 `site/components/glossary/style.css` 加 `display: block`，屬於全站修改，這次沒有動。
- `ac-run` 不換行：`docker ps -a`、`docker history` 這類寬表格在手機上要在框內橫向捲動，內文都另外寫出要看的欄位值。
- 沒有實跑、只用文字說明的：主機埠衝突（`port is already allocated`）、結束碼 143、讀者練習清單裡的 `[::]:8080->80/tcp`、`"GET / HTTP/1.1" 200`。
- 第 5 單元提到 postgres 映像對 `/var/lib/postgresql` 宣告了 `VOLUME`（匿名 volume），這是映像 Dockerfile 的事實，沒有另外錄 `docker volume ls` 看匿名 volume。

## 可以加深的方向
- docker compose（等 sbx 支援後補實跑）：把第 5、6 單元的 db＋app 寫成 compose.yaml。
- 多階段建置（multi-stage build）、映像瘦身（slim／alpine／distroless 大小比較圖表）。
- 推送映像到 registry、tag 策略與 digest 釘版本。
- 健康檢查（HEALTHCHECK、`docker ps` 的 healthy）、重啟策略（`--restart unless-stopped`）。
- 以非 root 執行容器、bind mount 權限問題的解法（`--user`、UID 對應），第 5 單元的 root 擁有檔案可以接著講。
- 重錄第 1 單元的紀錄讓全課都有簽章。
