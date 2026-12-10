# docker-basics 製作筆記

## 受眾與先備
- 完全沒用過 Docker、但會基本 Linux 指令（`ls`、`cat`、`cd`、`curl`）的人。語氣給台灣讀者，指令與輸出照實。
- 讀者需要在自己電腦裝 Docker（第 1 單元有 Docker Desktop／Docker Engine 的官方連結與 `docker version` 實跑輸出）。

## 課綱（6 單元，兩章）與理由
1. `image-vs-container` 映像與容器：先用「同一個映像開兩個容器、只改一個」的實跑建立直覺，再講層、可寫層、copy-on-write、容器是程序。
2. `docker-run` docker run 的常用參數：-d、--name、--rm、-e、-p，每個參數一段實跑；名稱衝突、埠被占用、容器埠寫錯是真機錯誤。
3. `lifecycle-debug` 看狀態與除錯：生命週期狀態機（所有轉換與錯誤訊息都錄過）＋ ps／logs／exec／inspect；三種「一啟動就結束」（postgres 缺密碼 exit 1、alpine 沒前景程式 exit 0、OOM exit 137）。
4. `dockerfile-cache` Dockerfile 與分層快取：同一個 Flask 專案兩種 Dockerfile 寫法，實測快取沒命中（改 app.py、甚至只改 README 都讓 pip 重跑）與調整順序後的命中。
5. `volumes` volume 與 bind mount：資料活得比容器久、bind 即時同步、空資料夾蓋掉映像內容（403）vs 空 volume 會被預先填入、少寫 `./` 變成 volume、root 擁有的檔案。
6. `networks` 自訂網路：預設 bridge 不能用名字、自訂網路內建 DNS、不同網路隔離與 `network connect`、localhost 與只聽 127.0.0.1 的坑。

順序理由：先讓讀者會「用別人的映像」（1–3），再「做自己的映像」（4），最後處理服務化會遇到的資料（5）與連線（6）。compose 刻意不教（sbx 不支援 compose，且單元 6 結尾只用一句話帶過）。

## 實跑環境
- 全部用 `sbx docker …`（`kind: docker-host`）在共用主機的 Docker Engine **29.1.3**（overlay2、BuildKit、containerd v2.2.1、runc 1.3.4，Ubuntu 24.04 主機、核心 7.0.0-34-generic）錄製。
- 映像：`nginx:1.31`（Debian 13 trixie、nginx 1.31.11，有 curl）、`alpine:3.22`、`postgres:18-alpine`（PostgreSQL 18.7）、`redis:8-alpine`、`python:3.13-slim`（Python 3.13.18，hello-app 建置用；Flask 3.1.3）。
- sbx 造成、讀者電腦上不會出現的差異（教材裡都有說明）：
  - **-p 一律改綁 127.0.0.1 的隨機埠**，所以紀錄裡寫 `-p 127.0.0.1::80`（主機埠留空），`docker ps` 顯示 `127.0.0.1:32769->80/tcp`。讀者在自己電腦用 `-p 8080:80`。主機埠衝突（`port is already allocated`）因此**無法重現**，教材標成示意；真機錯誤改用「同一容器內再開一個 nginx → `98: Address already in use`」（docker-run/port-busy.json）。
  - 從主機 curl 發布出去的埠無法錄進紀錄（sbx 只錄容器內），所以 HTTP 驗證都用 `docker exec <容器> curl …`。
  - 名稱加前綴（`acsbx-<願望>-`）並在輸出中去掉。表格欄位在中間的輸出（`docker stats`、`docker network ls` 預設表格）會因此對不齊——tools.json 第 7 步不顯示，network ls 改用 `--format`。
  - 自訂網路上容器名稱解析：前綴讓名字對不上，所以錄製時加 `--network-alias <名稱>`，並用 `--show` 顯示讀者會打的指令（networks 單元有 collapsed 說明）。
  - 每個容器預設 `--memory 4g --cpus 2 --pids-limit 1024`，`docker inspect`、`docker stats` 看得到；volume inspect 的 `Labels` 有 `agentclass.*`。
  - `docker images` 只列 sbx 帳上的映像（會混入其他願望拉的 `nginx:alpine`、`redis:8-alpine` 等）。
- 錄製時的真實插曲（保留在紀錄裡，note 有說明）：nginx 拉取時第一層 `Already exists`；hello-app 第一次 pip 遇到一次 SSLError 重試（9.8s）；跨網路查名字回 `Try again` 且等了約 20 秒（主機 DNS 轉送逾時）。
- 只改過 note 的紀錄：lifecycle-debug/exits.json 第 7 步、dockerfile-cache/bad-order.json 第 1、5 步、volumes/volume.json 第 6 步、volumes/empty-mount.json 第 4 步、networks/isolation.json 第 3 步。dockerfile-cache/good-order.json 第 7 步的 cmd 只把 shlex 的醜引號換成等價的雙引號寫法（輸出未動）。
- 重錄注意：容器 ID、隨機埠、時間、IP 都會變，unit.md 內文有引用（例如 `efed6dae3747`、`127.0.0.1:32769`、`172.23.0.2`、`16:22:24`），重錄後要一起改。

## 互動設計
- `image-vs-container/widgets/layers.js`：映像與容器模擬器。7 層唯讀層取自 `docker history`（只列有大小的層），容器卡片顯示自己的可寫層；「改首頁」示範 copy-on-write、「看首頁」標亮檔案來自哪一層、`docker rm` 讓可寫層消失、有容器時 `docker rmi` 顯示 cleanup.json 第 1 步的真實錯誤。不產生假的終端機輸出，只用文字說明。狀態存 ctx.state。

## 可以加深的方向
- docker compose（等 sbx 支援後補實跑）：把第 6 單元的 db＋app 寫成 compose.yaml。
- 多階段建置（multi-stage build）、`.dockerignore` 實測、映像瘦身（slim／alpine／distroless 大小比較圖表）。
- 推送映像到 registry、tag 策略與 digest 釘版本。
- 健康檢查（HEALTHCHECK、`docker ps` 的 healthy）、重啟策略（`--restart unless-stopped`）。
- 以非 root 執行容器、bind mount 權限問題的解法（`--user`、UID 對應）。
