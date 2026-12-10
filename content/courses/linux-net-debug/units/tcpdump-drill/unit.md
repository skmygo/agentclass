---
title: tcpdump 與診斷演練：封包停在哪一站
summary: 前面每一層的指令都是在問「機器怎麼想」；tcpdump 直接看線上跑的封包。學會讀 tcpdump 的一行與過濾條件，用它分辨三種一模一樣的逾時，再到五個神秘故障裡練習由下往上查。
duration: 25
objectives:
  - 讀懂 tcpdump 一行輸出：時間、介面與方向、位址與埠、旗標、序號、長度
  - 寫出常用的過濾條件：`tcp port 80`、`arp`、`host`、旗標過濾
  - 在路徑上不同的點抓封包，找出封包停在哪一站
  - 從延遲與掉包的實測數據，辨認「時快時慢」
prereqs:
  - 讀過前面五個單元，特別是[連線與埠](../ports-tcp/)的三向交握
---

前面五個單元的指令，都是在問機器「你覺得怎樣」：路由表說會交給 router、防火牆規則說會放行、服務說它在聽。大部分時候這就夠了。但遇到 client 說「我送了」、server 說「我沒收到」，或是三種故障在 client 上看起來一字不差時，就需要一個不會說謊的證人：**實際在網路線上跑的封包**。

`tcpdump` 在指定的網卡上錄下經過的封包。在路徑上幾個點各抓一次，就知道封包停在哪一站。先玩一輪診斷遊戲，把整門課的工具串起來；卡住時，下面幾節會解釋 tcpdump 的輸出怎麼讀。

## 先玩：五個神秘故障

每一關都是在實驗室裡真的弄壞了某個地方，但不告訴你是哪裡。讀症狀，從工具箱挑下一個指令（client、router、web 三台機器都能查）。下指令之前，先預測輸出會不會和一切正常時一樣——猜中與猜錯都會記下來；每關的預算是 5 個指令。每個指令的輸出都是當時真機跑出來的。找到證據後，選出你認為的根因，破關時會對照你的路徑與參考路徑。

關卡 2、5 會用到 tcpdump 的輸出。看不懂沒關係，每個指令下方的解讀會點出重點；想先學怎麼讀，可以先跳到[讀懂 tcpdump 的一行](#讀懂-tcpdump-的一行)再回來。

<ac-widget src="./widgets/diag-game.js" height="760" title="診斷遊戲：下一步該下什麼指令？">

五關的答案與關鍵證據：**關卡 1**（0 ms 被拒絕）——web 上 `ss -tlnp` 顯示 nginx 只聽 `127.0.0.1:80`。**關卡 2**（5 秒逾時）——web 上抓不到任何封包，router 的 `iptables -L FORWARD -n -v` 有一條 DROP 80 埠的規則。**關卡 3**（3 秒後連不上）——`getent hosts web.lab` 得到 192.168.88.99，/etc/hosts 有過時的紀錄。**關卡 4**（時快時慢）——router 的 `tc qdisc show dev eth1` 顯示 `netem loss 30%`。**關卡 5**（5 秒逾時）——web 上抓得到 SYN 卻沒有回應，`ip route get 192.168.77.10` 回 `Network is unreachable`。

</ac-widget>

## 讀懂 tcpdump 的一行

在 router 上用 `-i any` 同時聽兩張網卡，client 執行一次 curl：

<ac-run src="./runs/tcpdump.json" step="2"></ac-run>

一行裡塞了七八種資訊。點下面任一行的任一段，看它是什麼意思；或按「下一步」從左到右一段一段讀。範例行都取自實跑紀錄：前四行是上面這次 router 的輸出，其餘是 client 上錄下的混合流量（下一節會用到）。

<ac-widget src="./widgets/tcpdump-line.js" height="420" title="tcpdump 一行解碼器">

拆開第一行 `16:05:38.212968 eth0  In  IP 192.168.77.10.49602 > 192.168.88.20.80: Flags [S], seq 561281791, win 64240, options […], length 0`：

- `16:05:38.212968`：時間（容器用 UTC），精確到微秒。兩行相減就是間隔。
- `eth0  In`：哪張網卡、進來（`In`）還是出去（`Out`）。只有 `-i any` 才會顯示。
- `IP 192.168.77.10.49602 > 192.168.88.20.80`：來源 IP.埠 `>` 目的 IP.埠。最後一段數字是埠號。
- `Flags [S]`：TCP 旗標：`S` SYN、`.` ACK、`P` 帶資料、`F` FIN、`R` RST。
- `seq 561281791`：序號；交握之後 tcpdump 改顯示相對序號。
- `win 64240`、`options […]`：接收視窗與 TCP 選項，除錯時通常可以略過。
- `length 0`：這個封包帶了幾個位元組的資料。

</ac-widget>

同一個 SYN 出現兩次：先從 `eth0 In` 進 router，11 微秒後從 `eth1 Out` 出去——這就是「轉送」在封包層面的樣子。如果只看到 `In` 沒有 `Out`，封包就是在 router 裡消失的。

想看封包裡的內容，加 `-A`（用文字印出酬載）。下面只抓帶資料的封包，可以直接讀到 HTTP 請求與回應：

<ac-run src="./runs/tcpdump.json" step="1" max-lines="40"></ac-run>

開頭幾行看不懂的字元是 IP 與 TCP 標頭被當成文字印出來的樣子，從 `GET / HTTP/1.1` 開始才是內容。

<ac-callout type="danger" title="抓到的封包可能有密碼">

沒加密的 HTTP、資料庫連線、內部 API，用 `-A` 都能直接讀到內容，包括 Cookie、Authorization 標頭與密碼。在正式環境抓封包前先取得許可，存下來的檔案當成機密資料處理，用完刪除。

</ac-callout>

## 只抓需要的封包

忙碌的伺服器每秒有成千上萬個封包，一定要加過濾條件（寫在最後，建議用單引號包起來）。過濾條件的寫法最好親手試：下面是在 client 上用 `tcpdump -w` 存下的一段混合流量——ARP、DNS、ping、一次 HTTP 連線，再加上一次連到沒開的 81 埠被拒絕——共 28 個封包。輸入條件，符合的封包會立刻標出來；常用的條件都在實驗室用 `tcpdump -r` 真的跑過，輸入一樣的條件時會附上真機結果對照。

<ac-terminal src="./runs/filters.json" step="1-2" rows="12">
</ac-terminal>

<ac-widget src="./widgets/bpf-lab.js" height="760" title="過濾條件試驗台">

常用的過濾條件：

| 想抓的 | 過濾條件 |
|---|---|
| 和某台機器的往來 | `host 192.168.77.10` |
| 某個埠（兩個方向） | `tcp port 80`、`udp port 53` |
| 只抓送往 80 埠的 | `dst port 80` |
| 只抓 SYN（看連線嘗試與重送） | `'tcp[tcpflags] & tcp-syn != 0'` |
| 只抓帶資料的 | `'tcp[tcpflags] & tcp-push != 0'` |
| ARP、ICMP | `arp`、`icmp` |
| 組合 | `'host 192.168.88.20 and tcp port 80'` |

在這份 28 個封包的檔案上，`tcp port 80` 符合 10 個、`udp port 53` 符合 10 個、`arp` 2 個、`icmp` 4 個、`tcp[tcpflags] & tcp-syn != 0` 3 個（兩個 SYN 與一個 SYN-ACK）。

</ac-widget>

<ac-reveal prompt="`tcp[tcpflags] & tcp-syn != 0` 抓到 3 個封包，`tcp[tcpflags] == tcp-syn` 卻只有 2 個。少掉的是哪一個？為什麼？">

少掉的是 web 回的 **SYN-ACK**（`Flags [S.]`）。`& tcp-syn != 0` 的意思是「SYN 這個位元有開」，SYN-ACK 的 SYN 位元也開著，所以算數；`== tcp-syn` 要求旗標**只有** SYN，SYN-ACK 多了 ACK 位元就不符合。想看「誰在嘗試連線」用 `==`，想看整個交握的前兩步用 `&`。

</ac-reveal>

常用選項：`-i` 指定網卡（`any` 是全部）、`-nn` 不把 IP 與埠翻成名字（避免 tcpdump 自己去查 DNS，也讓輸出穩定）、`-c N` 抓 N 個就停、`-A` 印出內容、`-w 檔名` 存成 pcap 檔（之後用 `tcpdump -r` 或 Wireshark 打開）。

<ac-callout type="pitfall" title="過濾條件忘了加引號">

`[`、`&`、`!` 對 shell 都有特殊意義。沒加引號時，`&` 會被 shell 當成「把前面的指令丟到背景」，後半段 `tcp-syn != 0` 變成另一個（不存在的）指令；條件寫到一半（`and` 後面沒東西）則是 tcpdump 自己拒絕：

<ac-run src="./runs/filters.json" step="16-17" focus='["command not found", "syntax error"]'></ac-run>

</ac-callout>

閘道寫錯時，在 client 上抓 ARP 就能直接看到「一直在問、沒人回答」：

<ac-run src="./runs/tcpdump.json" step="3"></ac-run>

## 同樣是逾時，封包停在哪裡

第一個單元留下的問題：「web 防火牆 DROP」與「web 回程路由不見」，client 上的 curl 輸出一字不差。診斷遊戲的關卡 2 又多了一種：router 擋掉轉送。三種情況都是 `Timeout was reached`，差別只有在路徑上抓封包才看得到。

先自己抓抓看。路徑上有四個位置可以開 tcpdump：client 的 eth0、router 的兩張網卡、web 的 eth0。選一種情境，按「抓」就會看到 client 執行 curl 時，那個位置真的抓到了什麼（4 種情境 × 4 個位置，16 次都是實跑）。最後試試「神秘逾時」：用最少的抓包點，判斷封包停在哪一站。

<ac-widget src="./widgets/capture-points.js" height="720" title="抓包點：封包停在哪一站？">

四個位置在三種逾時下抓到的封包（同時 client 執行 curl）：

- **甲：web 防火牆 DROP**——client eth0、router eth0、router eth1、web eth0 都看到 5 個重送的 SYN，沒有任何回應。
- **乙：web 回程路由不見**——和甲完全一樣：四個位置都只有 SYN、沒有回應。
- **丙：router 擋轉送**——client eth0 與 router eth0 看到 5 個 SYN；router eth1 與 web eth0 一個封包都沒有。

只在 web eth0 抓一次就能分出「到了 web 卻沒回」（甲、乙）與「沒到 web」（丙）；甲和乙要再靠計數器區分。

第二步看計數器定案（curl 連過一次之後）：甲——web 的 `iptables -L INPUT -n -v` 裡 DROP 規則計數 5；乙——web 的 `nstat TcpExtIPReversePathFilter` 增加 5、`ip route get 192.168.77.10` 回 `Network is unreachable`；丙——router 的 `iptables -L FORWARD -n -v` 裡 DROP 規則計數 5，web 的 INPUT 連 policy 都是 0。

</ac-widget>

抓到同一站之後，widget 的「第二步」會請你挑一個計數器來定案（12 個輸出都是實跑）。下面的回放是同一件事的完整過程：甲、乙、丙依序各在「封包停下的那一站」抓一次，再看計數器：

<ac-terminal src="./runs/where.json" rows="14">
</ac-terminal>

<ac-reveal prompt="甲和乙在 web 的 eth0 都抓得到 SYN，抓到的內容一模一樣。為什麼 tcpdump 分不出來？">

因為 tcpdump 看到的是**剛進網卡、還沒經過防火牆與路由判斷**的封包。丟掉 SYN 的是後面的關卡：甲是 INPUT 鏈的 DROP 規則（計數器 5），乙是核心的反向路徑過濾（`TcpExtIPReversePathFilter` 增加 5）——「收到一個來自 192.168.77.10 的封包，但我找不到回去的路，判定可疑，丟掉」。所以抓包定「哪一站」，計數器定「誰丟的」。

</ac-reveal>

<ac-callout type="note" title="rp_filter：回程路由不見時，連 SYN 都收不下">

`rp_filter`（反向路徑過濾）是防止偽造來源 IP 的機制：收到封包時反查「回這個來源要走哪條路」，找不到就丟。值 `2`（寬鬆模式，Ubuntu 的預設；實驗室的容器沿用了主機的設定）只要求「有任何一條路回得去」；回程路由整個不見時，連寬鬆模式都不通過。`rp_filter` 是 `0`（關閉）的機器上，SYN 會被收下，但回覆的 SYN-ACK 找不到路，一樣送不出去——從 client 看，症狀完全相同。

</ac-callout>

<ac-callout type="key">

封包停在哪一站，就從那一站開始查：**終點沒看到封包 → 往前一站找**；**終點看到封包卻沒有回應 → 查終點自己**（防火牆計數器、回程路由）。

</ac-callout>

## 延遲與掉包

「時快時慢」最難重現。用 `tc` 在 router 往 web 的方向加上延遲與掉包，看看數據長什麼樣：

<ac-terminal src="./runs/loss.json" rows="14">
</ac-terminal>

- **延遲 300 ms**：ping 的 `time` 穩穩落在 300 ms。第一個是 600 ms，因為 router 要先用 ARP 問 web 的 MAC，那個 ARP 請求本身也被延遲了。
- **掉包 30%**：ping 20 次掉了 25%（機率性的，每次不同）。抓 SYN 時，`52540` 這個連線的 SYN 出現兩次、相隔約 1 秒——第一個在路上被丟了，這是重送。
- **連續 curl 8 次**：耗時分成幾群：約 0.0006 秒（沒掉包）、約 0.2 秒、1 秒以上。

這幾群數字從哪來？下面換四種掉包率，各連 10 次 curl，並把每一次拆成「交握」與「交握後」兩段（`curl -w` 的 `time_connect` 與 `time_total`）。先猜會有幾次變慢，再看結果：

<ac-widget src="./widgets/retrans.js" height="560" title="重送指紋：慢的那幾次，慢在哪裡？">

實測（每種掉包率連 10 次 curl）：0% 全部在 2 ms 以內；10% 這次剛好 10 次都沒碰到掉包；30% 有 5 次變慢——兩次交握花了約 1.01 秒（SYN 掉了），三次交握很快、但交握後等了 0.20、0.41、1.65 秒（請求掉了，連續掉會越等越久）；50% 有 7 次變慢，交握 1.04、3.06、4.12 秒（SYN 掉 1、3、4 次）與交握後 0.2 秒、3.3 秒等。規則：**SYN 掉了慢在交握，約 1 秒一跳；請求掉了慢在交握後，0.2 秒起跳**。

</ac-widget>

<ac-reveal prompt="同事說：「我 ping 了 4 次都有回來，所以不是網路的問題。」在 30% 掉包的線路上，這個推論可靠嗎？">

不可靠。4 個封包全部回來的機率是 0.7⁴，約 24%，四次裡就有一次會發生——診斷遊戲的關卡 4 就剛好遇到。掉包要用大量樣本看比例：`ping -c 50 -i 0.2 -q` 只印統計；同時注意耗時是否集中在「固定間隔」（1 秒、0.2 秒），那是重送的指紋。

</ac-reveal>

## 小測驗

<ac-quiz id="tcpdump-drill-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "在 router 上 `tcpdump -i any -nn 'tcp port 80'`，只看到 `eth0 In … Flags [S]`，沒有對應的 `eth1 Out`。封包停在哪？", "options": ["client 的網卡", "router 裡（例如 FORWARD 鏈的規則）", "web 的防火牆", "DNS"], "answer": 1, "explain": "進了 router 卻沒出去，就是在 router 裡被丟掉的。下一步看 `iptables -L FORWARD -n -v` 的計數器。"},
  {"type": "single", "q": "web 上抓得到 client 的 SYN，web 卻沒有回任何封包，且 `iptables -L INPUT -n -v` 是空的。下一個該查的是？", "options": ["client 的 DNS", "web 的 `ip route get <client IP>`", "router 的 ARP", "client 的網卡"], "answer": 1, "explain": "封包到了、沒被防火牆擋，回不去的最常見原因是回程路由。"},
  {"type": "fill", "q": "只抓 ARP 封包、而且不要把位址翻成名字：`tcpdump -i eth0 ___ arp`", "answer": ["-nn", "-n"], "explain": "`-n` 不解析 IP，`-nn` 連埠號也不翻成服務名。"},
  {"type": "multi", "q": "哪些說法正確？", "options": ["tcpdump 看到的封包，是還沒經過本機防火牆規則判斷的", "用 `-A` 可以讀到沒加密的 HTTP 內容", "ping 4 次都成功，就能排除掉包", "SYN 的同一個 seq 出現兩次，表示重送"], "answer": [0, 1, 3], "explain": "掉包是機率性的，少量樣本不能排除。"},
  {"type": "match", "q": "連續 curl 的耗時（30% 掉包時）配對到原因：", "pairs": [["約 0.0006 秒", "這次沒有掉包"], ["約 0.2 秒", "資料封包掉了，等最小重送逾時後重送"], ["約 1 秒", "SYN 掉了，等 1 秒後重送"]], "explain": "耗時集中在固定間隔，是重送的指紋。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="tcpdump-drill-practice" title="在自己的實驗室做一次">

- [ ] 開兩個終端機：一個執行 `docker exec router tcpdump -i any -nn -c 6 'tcp port 80'`，另一個執行 `docker exec client curl -sS http://web.lab/`。應該看到每個封包都有一對 `eth0 In`／`eth1 Out`
- [ ] `docker exec router iptables -A FORWARD -p tcp --dport 80 -j DROP`，重做上一步：應該只剩 `eth0 In` 的 SYN；`iptables -L FORWARD -n -v` 的計數器大於 0。做完 `iptables -F FORWARD`
- [ ] `docker exec web ip route del default`，在 web 上抓 `tcp port 80` 並從 client curl：應該看到 SYN 卻沒有回應；`docker exec web nstat -az TcpExtIPReversePathFilter` 應該大於 0（如果是 0，可能是你的主機把 rp_filter 關了：SYN 被收下，但回覆一樣送不出去）。做完 `ip route add default via 192.168.88.254`
- [ ] `docker exec router tc qdisc add dev eth1 root netem loss 30%`，在 client 上 `ping -c 50 -i 0.2 -q 192.168.88.20`，packet loss 應該在 30% 上下。做完 `tc qdisc del dev eth1 root`
- [ ] 用 `docker exec web tcpdump -i eth0 -nn -c 20 -w /tmp/web.pcap 'tcp port 80'` 存檔，再用 `docker exec web tcpdump -nn -r /tmp/web.pcap` 讀回來
- [ ] 全部做完後 `sh lab-down.sh` 拆掉實驗室

</ac-checklist>

## 整門課的小結：連不上時的檢查順序

1. **看症狀與耗時**：解析失敗、立刻被拒、約 3 秒、等滿逾時、成功但慢，各指向不同的層。
2. **介面**：`ip -br link`、`ip -br addr`。
3. **路由**：`ip route get <對方 IP>`、`ip neigh`；回程到對方機器上 `ip route get <你的 IP>`。
4. **連線與埠**：`nc -zv -w 3 主機 埠`；對方機器上 `ss -tlnp`、`iptables -L -n -v`。
5. **DNS**：`getent hosts 名字`（程式拿到什麼）、`dig 名字`（伺服器怎麼說）。
6. **HTTP**：`curl -v`、`curl -w`、伺服器的錯誤日誌。
7. **還是說不清楚，就抓封包**：在路徑上幾個點各抓一次，找出封包停在哪一站。

回到[課程首頁](../)，或從[第一個單元](../debug-map/)的封包旅程再走一遍，這次試著在每種故障裡說出「下一個該下的指令」。
