# linux-net-debug 製作筆記（不發布）

## 受眾與先備知識
- 會基本 Linux 指令（`cd`、`cat`、`sudo`），用過 `docker exec` 更好；不需要事先懂 TCP/IP。
- 目標：遇到「連不上」時，能依「症狀與耗時 → 介面 → 路由 → 連線與埠 → DNS → HTTP → 封包」的順序，用具體指令找出原因。

## 課綱決策
| 章節 | 單元 | 內容 | 理由 |
|---|---|---|---|
| start | debug-map | 實驗室拓撲、七種結局、五層檢查順序、耗時線索 | 先建立「錯誤訊息只說第一個失敗步驟」的觀念，後面每單元都回扣 |
| lower | link-addr-route | ip link/addr/route/neigh、最長前綴、ARP、回程路由 | 最底兩層；「網卡 up 後預設路由不回來」「去得了回不來」是兩個真實的坑 |
| lower | ports-tcp | ss、nc、三向交握、refused vs timeout、DROP vs REJECT | 「拒絕快、逾時慢」是區分服務問題與網路問題的第一條線索 |
| upper | dns | nsswitch→hosts→resolv.conf、dig vs getent、四種故障 | DNS 排在連線之後講，因為 DNS 查詢也依賴下面三層（第一單元的網卡故障就被誤報成 DNS） |
| upper | http-curl | curl -v 逐行、Host/--resolve、502/504＋nginx 日誌、curl -w 計時 | 5xx 是「網路通了」的證據；把「慢」拆成網路與伺服器 |
| upper | tcpdump-drill | tcpdump 讀法與過濾、三種一樣的逾時、延遲掉包、**診斷遊戲** | 收尾：工具都學過後，用封包定案並綜合演練 |

單元 id 與章節 id 已定，不要改名。

## 實驗室與實跑環境
- 拓撲：client 192.168.77.10 —(lan 192.168.77.0/24)— router .77.254／.88.254 —(dmz 192.168.88.0/24)— web 192.168.88.20。
  router 跑 dnsmasq（`.lab` 網域，hosts 檔 `/etc/lab.hosts`）；web 跑 nginx（web.lab 預設站、shop.lab）＋ Python 後端（只聽 127.0.0.1:8080，/hello、/slow 2 秒、/stuck 10 秒；nginx `proxy_read_timeout 3s`）。
- 映像 `netlab:24.04`（Ubuntu 24.04.5 ＋ iproute2 6.1.0、curl 8.5.0、dig 9.18.39、tcpdump 4.99.4、iptables 1.8.10（nf_tables）、nginx 1.24.0、dnsmasq-base）。digest 記在每份紀錄的 env。主機核心 7.0.0-34，Docker 29.1.3。
- 學習者腳本：`units/debug-map/assets/lab-up.sh`、`lab-down.sh`。用 `DOCKER="${DOCKER:-docker}"` 變數呼叫 docker；設定檔先寫到本機 `netlab/` 再 `docker cp` 進容器（不用 stdin heredoc，`sbx docker` 不轉 stdin）。router 加了 `--sysctl net.ipv4.ip_forward=1`。
  跨兩個 bridge 轉送需要 Docker 28+ 的 `com.docker.network.bridge.trusted_host_interfaces`（否則 Docker 的 raw 表會擋掉目的地是另一個 bridge 容器的封包）。
- **怎麼重現錄製**（在許願工作室裡）：**不要**建立名為 `docker` 的 shim（上一次因此無限遞迴把記憶體吃光）。做法是把腳本裡的 `$DOCKER ` 換成 `sbx docker ` 存成另一份再用 bash 執行（PreToolUse 防護會讀 `sh lab-up.sh` 的內容並擋下未帶標籤的 `docker network create`，所以不能直接 `DOCKER="sbx docker" sh lab-up.sh`）。映像 `netlab:24.04` 若已在主機上就跳過 build（sbx 不允許覆蓋別的願望建的同名標籤）。
  容器由 `sbx docker run` 建立，之後用 `sbx exec <名稱> --cwd /root --tty --record …` 錄（`--cwd /work` 在這些容器裡不存在）。
- 錄製輔助函式放在願望暫存目錄的 `rec.sh`（rec／q／heal／show）。`heal` 把所有故障復原；注意：
  - `pgrep -f /opt/app.py` 會比對到執行它的 shell 自己，改用 `pidof python3`；`kill $(pgrep -f …)` 會殺掉自己（結束碼 143）。
  - nginx 的 `listen` 從 `0.0.0.0:80` 改成 `127.0.0.1:80`（或反過來）用 `nginx -s reload` 會 `bind() … Address already in use` 失敗，要 stop 再 start。
  - Docker 管理的 /etc/hosts 不能 `sed -i`，用 `grep -v … > /tmp/h && cat /tmp/h > /etc/hosts`。
  - 容器的 `/proc/sys` 是唯讀，`sysctl -w` 不能改 rp_filter。
- 有幾步是「背景跑 curl、前景錄 tcpdump」：tcpdump 那一步的 note 會寫「同時 client 執行 curl」，背景的 curl 本身沒有錄。

## 實跑紀錄一覽（全部 sbx 真機實跑）
- debug-map：`lab-tour`（正常時導覽，上一個願望錄的）、`symptoms`（七種故障，上一個願望錄的；封包旅程 widget 讀它）
- link-addr-route：`link`（網卡 down/up，預設路由不回來）、`route`（ip route／get／neigh，route-lookup widget 讀第 1、6、8 步的路由表）、`gateway`（閘道 .253，neigh FAILED）、`return`（web 刪預設路由）
- ports-tcp：`ss`、`refused`（服務停／DROP／REJECT）、`handshake`（client 上 tcpdump：正常 10 包、RST 2 包、DROP 3 個 SYN）、`handshake-curl`（同時的 curl）、`synretry`（tcp_syn_retries=6、tcp_syn_linear_timeouts=4）
- dns：`dig`、`faults`（NXDOMAIN、dnsmasq 停、resolv.conf 指錯、/etc/hosts 過時）、`resolve-cases`（24 步＝4 狀況 × getent/dig × web.lab/web/wbe.lab，給 playground cases）
- http-curl：`verbose`、`gateway`（504、502 與 error.log）、`curlv`（8 種情況的 curl -v，給 curlv-reader）、`timing`（curl -w；ac-chart 的數字由此相減而來）
- tcpdump-drill：`tcpdump`（-A、-i any、ARP）、`where`（甲 web DROP／乙 web 無回程路由＋rp_filter 計數／丙 router FORWARD DROP）、`loss`（netem delay 300ms、loss 30%）、`case-a`～`case-e`（診斷遊戲，每關 12 步：第 1 步是症狀，2–12 步固定是同一組工具指令）

## 互動設計
- `debug-map/widgets/packet-journey.js`：七種故障的封包旅程 SVG 動畫，停在哪一格、curl 真機輸出（讀 symptoms.json）、該查哪一層。
- `link-addr-route/widgets/route-lookup.js`：路由查詢模擬器。路由表解析自 route.json 的真機 `ip route`；可套故障（閘道 .253、刪預設路由、eth0 down）；逐行顯示位元比對與最長前綴勝出、模擬 `ip route get`，有錄到的組合附真機對照（REAL 表）。
- `ports-tcp/widgets/handshake.js`：TCP 三向交握逐步圖解，解析 handshake.json 的真實 tcpdump 行，畫時序圖、推算兩端 TCP 狀態、驗算 ack＝ISN＋1；三情境（正常／RST／DROP）；結尾附同時的 curl 輸出。
- `dns`：`ac-playground mode="cases"`（狀況 × 工具 × 名字），加上 ac-diagram 的解析路徑。
- `http-curl/widgets/curlv-reader.js`：curl -v 逐行分類（DNS／TCP／送出／收到／各種 ✗）、五關判定、點行看解釋、下一步指令。純函式 `classifyLine`、`stages`、`diagnose` 有 export。
- `tcpdump-drill/widgets/diag-game.js`：診斷遊戲。5 關，工具箱 11 個指令（client 5、router 2、web 4），輸出全取自 case-*.json；每關每個指令有一句解讀（CASES.hints），關鍵證據標亮；8 個根因選項；進度存在 localStorage。
- 其他：ac-diagram（拓撲、DNS 解析路徑）、ac-flow（ARP、反向代理 502/504）、ac-terminal 回放所有故障流程、ac-compare、ac-reveal、ac-chart（curl -w 時間拆解）、每單元 ac-quiz＋ac-checklist。

## 已知限制
- `rp_filter=0` 時「回程路由不見」的計數器沒有實測（容器 /proc/sys 唯讀），文中只寫行為、不寫計數器名稱。
- 實驗室只用 IPv4、HTTP（沒有 TLS）。
- 掉包情境的數字是單次實跑（機率性），文中引用的百分比、耗時都照紀錄寫。
- 課程目前 `status: draft`；課內互相連結會有 `link-draft` 警告（草稿課程的正常現象），改 published 後消失。

## 可以加深的方向
- TLS：`curl -v https://` 的憑證錯誤、SNI、`openssl s_client`；時間拆解多一段 `time_appconnect`。
- MTU／PMTU 黑洞（`tracepath`、`ping -M do -s`）與 TCP MSS。
- conntrack 與 NAT（`conntrack -L`、DNAT 埠轉送）、nftables 原生語法。
- IPv6（`ip -6 route`、AAAA 與 Happy Eyeballs）。
- 把診斷遊戲做成可加關卡的資料檔格式，加更多關（MTU、TLS、NAT、DNS search 錯誤）。
