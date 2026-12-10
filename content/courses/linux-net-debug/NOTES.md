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
- debug-map：`lab-tour`（正常時導覽，上一個願望錄的）、`symptoms`（七種故障，上一個願望錄的；封包旅程 widget 讀它）、`triage`（症狀分流器：10 題 × 故障／症狀／證據，30 步；31–33 步是反向題用的 /etc/hosts 過時（3089 ms）；curl 加了 `-w 'HTTP %{http_code}  time_total=…'`）
- link-addr-route：`link`（網卡 down/up，預設路由不回來）、`route`（ip route／get／neigh，route-lookup widget 讀第 1、6、8 步的路由表）、`gateway`（閘道 .253，neigh FAILED）、`return`（web 刪預設路由）
- ports-tcp：`listen`（第 2 輪：web 上 `python3 -m http.server 9000 --bind` 0.0.0.0／127.0.0.1／192.168.88.20，各 6 步：起服務、ss、web→127.0.0.1、web→192.168.88.20、client→192.168.88.20、關服務）、`race`（第 2 輪：`watch80` 包著 `nc -zv -w 3 web.lab 80`，正常／nginx 停／DROP／REJECT／web 刪預設路由）、`ss`、`refused`（服務停／DROP／REJECT）、`handshake`（client 上 tcpdump：正常 10 包、RST 2 包、DROP 3 個 SYN）、`handshake-curl`（同時的 curl）、`synretry`（tcp_syn_retries=6、tcp_syn_linear_timeouts=4）
- dns：`dig`、`faults`（NXDOMAIN、dnsmasq 停、resolv.conf 指錯、/etc/hosts 過時）、`resolve-cases`（24 步＝4 狀況 × getent/dig × web.lab/web/wbe.lab，給 playground cases）、`dns-stopped`（2026-12-11 第 2 輪：dnsmasq 停掉後用 `watch53` 包著 dig／getent／curl／連續 3 次 dig，各間隔 8 秒讓 ICMP 額度回滿，每個之後在 router 看 `nstat -z IcmpOutDestUnreachs IcmpOutRateLimitHost`）、`search`（search／ndots／絕對名稱／hosts 短名字／沒有 search／`search example.com lab` 被 Refused 中止）
- http-curl：`verbose`、`gateway`（504、502 與 error.log）、`curlv`（8 種情況的 curl -v，給 curlv-reader）、`timing`（curl -w；ac-chart 的數字由此相減而來）
- tcpdump-drill：`counters`（甲乙丙 × 4 個計數器指令：web 的 INPUT、`nstat TcpExtIPReversePathFilter`〔curl 前先 `nstat -n` 記基準〕、`ip route get`、router 的 FORWARD；每情境前 `iptables -Z`）、`loss-rates`（router eth1 掉包 0／10／30／50%，各連 10 次 curl 印 time_connect 與 time_total；10% 這次 10 次都沒掉，文中照實寫並解釋機率）、`filters`（第 1 步在 client 背景 `tcpdump -w /tmp/mix.pcap` 錄 28 個混合封包，第 2 步全部讀出，3–15 步是 13 個常用過濾條件的 `tcpdump -r`，16–17 步是沒加引號與語法錯誤）、`points`（4 情境〔正常、甲、乙、丙〕× 4 抓包點〔client eth0、router eth0、router eth1、web eth0〕，每步 `timeout 7 tcpdump -c 6`，同時從主機背景觸發 client 的 curl）、`tcpdump`（-A、-i any、ARP）、`where`（甲 web DROP／乙 web 無回程路由＋rp_filter 計數／丙 router FORWARD DROP）、`loss`（netem delay 300ms、loss 30%）、`case-a`～`case-e`（診斷遊戲，每關 12 步：第 1 步是症狀，2–12 步固定是同一組工具指令）

## 互動設計
- `debug-map/widgets/packet-journey.js`：七種故障的封包旅程 SVG 動畫，停在哪一格、curl 真機輸出（讀 symptoms.json）、該查哪一層。
- `link-addr-route/widgets/route-lookup.js`：路由查詢模擬器。路由表解析自 route.json 的真機 `ip route`；可套故障（閘道 .253、刪預設路由、eth0 down）；逐行顯示位元比對與最長前綴勝出、模擬 `ip route get`，有錄到的組合附真機對照（REAL 表）。
- `ports-tcp/widgets/handshake.js`：TCP 三向交握逐步圖解，解析 handshake.json 的真實 tcpdump 行，畫時序圖、推算兩端 TCP 狀態、驗算 ack＝ISN＋1；三情境（正常／RST／DROP）；結尾附同時的 curl 輸出。
- `dns`：`ac-playground mode="cases"`（狀況 × 工具 × 名字），加上 ac-diagram 的解析路徑。
- `http-curl/widgets/curlv-reader.js`：curl -v 逐行分類（DNS／TCP／送出／收到／各種 ✗）、五關判定、點行看解釋、下一步指令。純函式 `classifyLine`、`stages`、`diagnose` 有 export。
- `tcpdump-drill/widgets/diag-game.js`：診斷遊戲。5 關，工具箱 11 個指令（client 5、router 2、web 4），輸出全取自 case-*.json；每關每個指令有一句解讀（CASES.hints），關鍵證據標亮；8 個根因選項；進度存在 localStorage。
- `debug-map/widgets/packet-journey.js` 的「失敗得多快」計時軸（2026-12-11 加）：七種故障的 curl 耗時（優先解析輸出裡的 `after N ms`／`total: Xs`，否則用 duration_ms），目前的故障隨播放依 `times` 長出來，經過 3 秒（ARP 放棄）、5 秒（curl 逾時）時刻度點亮；點列也能切換故障。
- `debug-map/widgets/triage.js` 症狀分流器（2026-12-11 加）：10 題依序解鎖，照真實耗時「等」curl（可略過），讀者選五層之一；三級回饋（best／ok 也說得通／bad，部分題有 trap 說明），揭曉故障指令＋證據輸出＋單元連結；做完列出十題依耗時排序。答案存在 `ctx.persist('answers')`。第 4、7、8 題同為 0 ms 但根因分屬服務、監聽位址、本機路由；第 10 題 3 秒但是 HTTP 504（反 ARP 聯想）。
- `tcpdump-drill/widgets/tcpdump-line.js` 一行解碼器（2026-12-11 加）：11 個範例行（router -i any 的交握 4 行、client 混合流量的 GET、RST、ARP、DNS、ICMP），`tokenize()` 把一行切成欄位並產生白話說明，ctx.stepper 逐段走；有 export 可在 node 測（拼回去必須等於原行）。
- `tcpdump-drill/widgets/bpf-lab.js` 過濾條件試驗台（2026-12-11 加）：自寫的小型 BPF 子集（host／net／port／src／dst、tcp／udp／icmp／arp／ip、and／or／not／括號、`tcp[tcpflags]`／`tcp[13]` 的 & 與比較）。13 個預設條件的模擬結果已在 node 對照 filters.json 3–15 步，全部一致；輸入與預設相同時顯示真機對照。5 個挑戰（目標集合由參考條件算出，任何等價條件都算過）。注意站上等寬字型有連字（`!=` 會變 ≠），widget 已關掉 ligatures。
- `tcpdump-drill/widgets/capture-points.js` 抓包點（2026-12-11 加）：路徑圖＋四個抓包點，4 情境（含「神秘逾時」隨機甲乙丙），點顏色：綠＝有去有回、黃＝只有 SYN、紅＝0 個；神秘模式記抓了幾個點並對照「最少 1 個點（web eth0）」。
- `diag-game.js` 破關時加了「你的路徑 vs 參考路徑」（每關 `path`／`pathWhy`）。第 2 輪：點指令前先預測「和正常時一樣／不一樣／不確定」（每關 `diff` 列出和正常不同的步驟），紀錄裡標猜中與否；預算 5 個指令（超過顯示提醒，不擋）；破關顯示預測命中率。狀態沿用 `progress`，新增 `preds`。
- `capture-points.js` 第 2 輪：神秘逾時的第一問改成「有沒有到 web」（web eth0 一個點即可回答）；新增「第二步：計數器」（讀 counters.json，12 個輸出，每個附一句判讀），神秘模式最後選甲乙丙並對照「最少 2 步」。persist 版本升到 2。
- `tcpdump-drill/widgets/retrans.js` 重送指紋（第 2 輪）：選掉包率→先用滑桿猜「10 次有幾次慢 0.1 秒以上」→逐列出現 10 次的耗時，拆成交握（time_connect）與交握後兩段；點列看推論（交握 ≥0.5 秒＝SYN 重送、交握後 ≥0.15 秒＝請求重送）。
- `debug-map/widgets/reverse.js` 反向題（第 2 輪）：選耗時（立刻／約 3 秒／約 5 秒），勾出所有可能的故障（11 種，都來自 triage.json），對答案後列出每一種的 curl 輸出並標出區分的字串。
- `packet-journey.js` 第 2 輪：「考考我：先猜再播」模式（預設）：選故障先看 curl 輸出與耗時，從 6 個位置（client 網卡、lan 段、dmz 段、web、回程、沒斷）猜停在哪，答完自動播放；`ctx.state('mode')`。直排時 lan／dmz 標籤移到線右側並加底色描邊。
- 2026-12-11 也把兩個單元裡手機會截斷的多欄表格（五層表、耗時表、拆開第一行表、三種逾時 5 欄表）改成清單，或收進 widget 的無 JS 說明。
- 其他：ac-diagram（拓撲、DNS 解析路徑）、ac-flow（ARP、反向代理 502/504）、ac-terminal 回放所有故障流程、ac-compare、ac-reveal、ac-chart（curl -w 時間拆解）、每單元 ac-quiz＋ac-checklist。

## 第 2 輪（2026-12-11）新增的互動
- 觀察腳本：`watch53`、`watch80` 放在 client 的 `/usr/local/bin/`（錄製時用 `sbx cp` 放進去；內容各印在 dns-stopped 第 2 步、race 第 1 步）。lab-up.sh 沒有內建，要重錄得先放進去。
- **實測發現**：dnsmasq 停掉時 router 回 ICMP port unreachable，但核心對同一主機限速（`icmp_ratelimit=1000`，實測一口氣最多 6 個，之後每秒 1 個；`IcmpOutRateLimitHost` 計數）。glibc 一次解析送 8 個查詢（A／AAAA × 原名／search × 收到拒絕重試 1 次），第 7 個起沒有回音就等 5 秒；glibc 在 search 迴圈收到 ECONNREFUSED 會整個放棄、收到 Refused／逾時則放棄剩下的 search 網域再照原樣試一次（glibc res_search 的行為，與 search.json 第 10 步、resolve-cases 第 20 步一致）。resolve-cases 的耗時忽快忽慢就是額度被前一個指令用掉。
- `dns/widgets/resolve-sim.js` 解析順序模擬器：可改 /etc/hosts 額外行、nameserver（正常／dnsmasq 停／不存在）、search、名字，按 getent 或 dig；先猜位址，再用 ctx.stepper 逐關（nsswitch→hosts→search 補全→DNS→結果）揭曉；有錄的組合（REAL 表）附真機輸出。`simulate()` 有 export，已在 node 對 18 組設定比對過真機結果。只模擬 A 查詢；DNS 伺服器模型：hosts 檔裡的名字有答案、其他 `.lab` NXDOMAIN、非 `.lab` Refused。
- `dns/widgets/dns-race.js`：dns-stopped 的三條（或「連續 3 次 dig」一條）時間軸，先猜「立刻／約 5 秒」，照真實時間播放；封包由 tcpdump 輸出解析（`parseWatch` export），沒配到 ICMP 的查詢畫成橘色等待段；結束後列出封包數與 router 計數器。
- `ports-tcp/widgets/listen-lab.js`：監聽位址 3 × 連線 3 的先猜再看，附 ss 那一行與 nc 真機輸出、九格結果表。
- `ports-tcp/widgets/conn-race.js`：連線計時賽，5 種情況先猜（連上／立刻拒絕／3 秒逾時），計時條照真實時間跑、封包依時間冒出（`parseWatch80` export，會標出 seq 相同的重送 SYN），做過的依耗時排成表。
- 兩個單元的多欄表格（ss 欄位、dig 欄位、四種 DNS 故障、三種連線故障）改成條列。

## 第 2 輪審稿修改（2026-12-11）
- 新錄：dns-stopped 11–18 步（getent hosts web 只送 4 個查詢就放棄；緊接著 `time getent hosts web.lab` 5.007 秒；dig 先 timed out 再 refused；curl `--connect-timeout 10` 5021 ms 印 `(6) Could not resolve host`）；search 13–15 步（`options ndots:2`）；ports-tcp `syn-w`（DROP 下 nc -w 1／3／10／不設：1、3、7、11 個 SYN；不設 -w 時 133.6 秒才 `Connection timed out`，修正了原文「tcp_syn_retries=6 是最多重送 6 次」的說法）。
- `dns/widgets/icmp-bucket.js`：令牌桶模型（上限 6000 ms、每個 ICMP 1000 ms、等待 5000 ms；循序工具沒回音就等 5 秒再送下一個，curl 視為同時送出、上限 5 秒）。`runTool`／`startTokens` export，已在 node 對 5 組真機結果比對一致。
- `resolve-sim.js`：nameserver 選項縮短、加 ndots 選單與「options ndots:2」範例、ICMP 規則說明改成和真機封包一致（as-is 收到拒絕繼續、search 清單裡收到拒絕整個放棄）、stopped 時顯示連到時間軸的提示。persist 版本升到 2。
- `ports-tcp/widgets/syn-retry.js`（先猜 SYN 個數）、`pkt-judge.js`（看 client 端 tcpdump 判斷故障，DROP／回程路由兩題都接受兩個答案），兩者 import `conn-race.js` 的 `parseWatch80`。
- conn-race 初始畫面不再先顯示 t=0 的封包；ports-tcp 的 ac-compare 換成一句總結；練習改成 `-D` 再 `-A`、加監聽位址練習；dns 練習給出 dnsmasq 完整指令、加 `time getent` 項目；新測驗 `dns-icmp-quiz`；playground 前加 reveal。

## 已知限制
- `rp_filter=0` 時「回程路由不見」的計數器沒有實測（容器 /proc/sys 唯讀），文中只寫行為、不寫計數器名稱。
- 實驗室只用 IPv4、HTTP（沒有 TLS）。
- 掉包情境的數字是單次實跑（機率性），文中引用的百分比、耗時都照紀錄寫。
- 課程目前 `status: draft`；課內互相連結會有 `link-draft` 警告（草稿課程的正常現象），改 published 後消失。

## 可以加深的方向
- 全站的表格在窄螢幕的呈現（審稿建議全站處理）是 site 層級，這門課只把自己的多欄表格改成條列。
- ICMP 限速可以再做一個「調 icmp_ratelimit」的實驗，但容器的 /proc/sys 唯讀，需要能改 sysctl 的環境。
- TLS：`curl -v https://` 的憑證錯誤、SNI、`openssl s_client`；時間拆解多一段 `time_appconnect`。
- MTU／PMTU 黑洞（`tracepath`、`ping -M do -s`）與 TCP MSS。
- conntrack 與 NAT（`conntrack -L`、DNAT 埠轉送）、nftables 原生語法。
- IPv6（`ip -6 route`、AAAA 與 Happy Eyeballs）。
- 把診斷遊戲做成可加關卡的資料檔格式，加更多關（MTU、TLS、NAT、DNS search 錯誤）。
