---
title: 除錯的地圖：連不上時由下往上查
summary: 同一句「連不上」背後有七種原因。先認識三台機器的實驗室，再學會從錯誤訊息與耗時判斷該先查哪一層。
duration: 20
objectives:
  - 說出一次 `curl http://web.lab/` 依序經過哪些步驟：名稱解析、三向交握、請求、回應
  - 從 curl 的錯誤訊息與**耗時**，判斷該先查哪一層
  - 在自己的機器上用腳本建起 client、router、web 三台機器的實驗室
prereqs:
  - 會用 `cd`、`cat`、`sudo` 這類基本 Linux 指令
  - 要自己動手做實驗的話，需要一台裝了 Docker 的 Linux 機器
---

「網站連不上」是最常聽到、也最沒有資訊量的回報。網卡沒開、路由寫錯、服務掛了、防火牆擋了、DNS 指錯——每一種都會讓瀏覽器轉圈圈，但修法完全不同。亂槍打鳥地重開服務、清快取，運氣好會好，運氣不好會把現場破壞掉。

這門課用一個固定的實驗室，把這些故障**一個一個真的做出來**，再示範怎麼從介面、路由、連線、DNS、HTTP 一路往上查，最後用 tcpdump 看封包定案。先來看同一個指令能有幾種結局。

## 先玩：同一個 curl，七種結局

下面是實驗室裡的 client 執行 `curl http://web.lab/` 時，封包怎麼走。預設是「考考我」：選一種故障，先看 curl 印出什麼、花了多久（真機輸出），猜封包停在哪裡，再播動畫對答案。想直接看，切到「直接看」。

<ac-widget src="./widgets/packet-journey.js" height="760" title="封包旅程：在哪裡斷掉？">

一次 `curl http://web.lab/` 依序是：向 router 上的 DNS 問 `web.lab` 的 IP → 對 192.168.88.20:80 做 TCP 三向交握（經過 router 轉送）→ 送出 HTTP 請求 → 收到回應。七種故障各斷在不同的地方：網卡關閉（DNS 查詢出不了網卡）、閘道寫錯（ARP 問不到閘道）、DNS 指錯（查詢沒有回音）、服務沒開（web 回 RST）、防火牆丟包（SYN 一直重送到逾時）、回程路由不見（web 回不了 client）、延遲 300 ms（成功但慢）。

失敗得多快（真機耗時）：網卡關閉、服務沒開都是立刻失敗；閘道寫錯 3071 ms（ARP 放棄）；DNS 指錯、防火牆丟包、回程路由不見都等滿 5 秒（curl 的 `--connect-timeout 5`）；延遲 300 ms 時成功，總耗時 0.60 秒。

</ac-widget>

玩過一輪後，注意兩件事：**錯誤訊息只告訴你「第一個失敗的步驟」**，而**失敗得多快**本身就是線索——看動畫下方的計時軸：④ 被拒絕在 0 ms 就結束，⑤、⑥ 的封包消失了，curl 要等滿 5 秒。**快＝拒絕或根本出不去，慢＝封包在路上消失**。這兩點是整門課的出發點。

## 實驗室：三台機器、兩個網段

整門課都用同一個實驗室。client 和 web 分在兩個網段，中間靠 router 轉送；router 同時兼任 DNS 伺服器，負責 `.lab` 這個網域。點節點看說明，或按播放看一次請求怎麼走。

<ac-diagram title="實驗室拓撲" layout="lr">
<script type="application/json">
{
  "nodes": [
    { "id": "client", "label": "client", "sub": "192.168.77.10", "kind": "client", "detail": "我們下指令、重現問題的地方。預設閘道與 DNS 伺服器都指向 router（192.168.77.254）。" },
    { "id": "router", "label": "router", "sub": ".77.254／.88.254", "kind": "net", "detail": "兩張網卡：`eth0` 接 lan、`eth1` 接 dmz，開了 IP 轉送。上面跑 `dnsmasq`，回答 `web.lab`、`shop.lab` 等名稱。" },
    { "id": "web", "label": "web", "sub": "192.168.88.20", "kind": "server", "detail": "nginx 聽 80 埠，有 `web.lab` 與 `shop.lab` 兩個站；`/api/` 轉給只聽 `127.0.0.1:8080` 的 Python 後端。" }
  ],
  "edges": [
    { "from": "client", "to": "router", "label": "lan", "both": true },
    { "from": "router", "to": "web", "label": "dmz", "both": true }
  ],
  "steps": [
    { "title": "名稱解析", "text": "client 依 `/etc/resolv.conf` 問 router 上的 dnsmasq：`web.lab` 的 IP 是多少？答案是 192.168.88.20。DNS 伺服器和 client 在同一個網段，不需要經過閘道。", "edges": ["client->router"] },
    { "title": "去程", "text": "192.168.88.20 不在 client 的網段，依路由表交給預設閘道 router；router 再從 `eth1` 送給 web。", "edges": ["client->router", "router->web"] },
    { "title": "回程", "text": "web 的回應要回 192.168.77.10，同樣靠**它自己的**預設路由交給 router。去程通、回程不通，也會「連不上」。", "edges": ["web->router", "router->client"] }
  ]
}
</script>
</ac-diagram>

一切正常時，從 client 看出去是這樣（最後一步在 web 上）：

<ac-run src="./runs/lab-tour.json"></ac-run>

`tracepath` 的第 1 跳是 router（192.168.77.254），第 2 跳就到了 web，和拓撲圖一致。web 上的 `ss -tlnp` 有三行：nginx 聽 `0.0.0.0:80`、Python 後端只聽 `127.0.0.1:8080`，還有一行 `127.0.0.11` 是 Docker 內建的 DNS 代理，這門課用不到，可以忽略。

## 由下往上的五層

封包要先出得了網卡，才談得上路由；路由通了，才連得上埠；連上了，HTTP 才有機會出錯。所以檢查也照這個順序：**下面那層沒確認，上面那層的錯誤訊息不可信**。

光背順序不夠，要練的是「看到一段輸出，知道從哪一層下手」。下面十題都是在實驗室裡真的弄壞後，client 上 curl 印出的東西：先看錯誤訊息，再看它**等了多久**（時間軸照真實耗時跑，等不及可以略過），然後選第一個要查的層。選完會揭曉故障是怎麼做出來的，以及證明它的那一行真機輸出。

<ac-widget src="./widgets/triage.js" height="620" title="症狀分流器：第一個該查哪一層？">

五層與該先下的指令：

1. **介面與位址**——網卡有沒有開？位址對不對？`ip -br link`、`ip -br addr`（[介面、位址與路由](../link-addr-route/)）
2. **路由**——封包要交給誰？回不回得來？`ip route`、`ip route get`、`ip neigh`（同上）
3. **連線與埠**——對方有沒有在聽？有沒有被擋？`ss -tlnp`、`nc -zv`（[連線與埠](../ports-tcp/)）
4. **DNS**——名字換成了哪個 IP？`cat /etc/resolv.conf`、`dig`、`getent hosts`（[DNS](../dns/)）
5. **HTTP**——伺服器回了什麼？`curl -v`、伺服器日誌（[HTTP 與 curl](../http-curl/)）

最後，封包到底走到哪一站，用 `tcpdump` 定案（[tcpdump 與診斷演練](../tcpdump-drill/)）。

十題的答案：網卡關閉（立刻 `Could not resolve host`→介面）、閘道寫錯（約 3 秒→路由）、DNS 指錯（`Resolving timed out`→DNS）、服務沒開（0 ms→連線與埠）、防火牆丟包（5 秒逾時→連線與埠）、回程路由不見（5 秒逾時→路由）、nginx 只聽 127.0.0.1（0 ms→連線與埠）、本機沒有預設路由（0 ms→路由）、後端停掉（HTTP 502→HTTP）、後端太慢（約 3 秒的 HTTP 504→HTTP）。

</ac-widget>

做完十題，你會發現同一句訊息常常對應好幾種原因（第 4、7、8 題都是 `after 0 ms`），這時候就靠「現場描述」與最便宜的那個指令來排除。

DNS 排在連線之後，是因為 DNS 查詢本身也要靠下面三層才送得出去：網卡關掉時，curl 回報的是「解析不了名字」，但 DNS 一點問題也沒有。

<ac-callout type="key">

錯誤訊息只描述**第一個失敗的步驟**，不一定是根因。看到 `Could not resolve host` 先別急著改 DNS——先花五秒確認網卡和路由。

</ac-callout>

## 七種結局的真機紀錄

封包旅程裡的輸出全部出自這份紀錄：在實驗室裡依序製造七種故障（每次做完都恢復原狀），每次都在 client 上跑同一個 `curl`。按播放逐步看，或用步驟清單跳到想看的故障。

<ac-terminal src="./runs/symptoms.json" rows="12">
</ac-terminal>

把錯誤訊息和**耗時**一起看，就能縮小範圍（封包旅程下方的計時軸，畫的就是這些數字）：

- **立刻失敗（0 ms 左右）**
  - `(6) Could not resolve host`：名字沒解析出來——也可能根本出不了網卡。先查 `ip -br link`、`/etc/resolv.conf`。
  - `(7) … after 0 ms`：對方明確拒絕，或本機沒有路由。先查對方的 `ss -tlnp`、本機的 `ip route`。
- **約 3 秒**：`(7) … after 3071 ms`——核心問不到下一站的 MAC（ARP 放棄）。下一站可能是寫錯的閘道，也可能是**名字解析成了不存在的 IP**（例如 `/etc/hosts` 過時）。先 `ip route get <IP>`、`ip neigh`，再用 `getent hosts` 確認程式拿到的位址；[DNS](../dns/) 單元會再碰到這個坑。另外，有收到 HTTP 狀態碼的 3 秒（例如 504）是伺服器端的逾時，不是 ARP。
- **等滿逾時（這裡是 `--connect-timeout 5` 的 5 秒）**
  - `(28) Resolving timed out`：DNS 伺服器沒有回應。先查 `/etc/resolv.conf`、`dig`。
  - `(28) … Timeout was reached`：封包有去無回。先查 `nc -zv`、`tcpdump`。
- **成功，但慢**：延遲或掉包。先查 `ping`、`curl -w`。

反過來練一次：只給耗時，你能列出所有可能的原因嗎？選一個耗時，把可能的故障全部勾起來，再看它們的真機輸出差在哪一行。

<ac-widget src="./widgets/reverse.js" height="460" title="反向題：同一個耗時，有幾種可能？">

同一個耗時背後有好幾種原因（全部取自實驗室的實跑）：**立刻**——網卡關閉（`Could not resolve host`）、服務沒開、nginx 只聽 127.0.0.1、client 沒有預設路由（這三個都是 `after 0 ms`）、後端停掉（HTTP 502）；**約 3 秒**——閘道寫錯（`after 3104 ms`）、/etc/hosts 指到不存在的 IP（`after 3089 ms`）、後端太慢（HTTP 504）；**約 5 秒**——DNS 伺服器指錯（`Resolving timed out`）、web 防火牆 DROP、web 回程路由不見（後兩個都是 `Timeout was reached`）。耗時只縮小範圍，錯誤訊息那一行才分得開。

</ac-widget>

<ac-reveal prompt="④「服務沒開」在 0 ms 就失敗，⑤「防火牆丟包」卻要等滿 5 秒。兩個都是連不上 80 埠，為什麼差這麼多？">

服務沒開時，SYN 確實送到了 web，web 的核心發現 80 埠沒有程式在聽，立刻回一個 RST（「沒這回事」），curl 馬上就知道結果。防火牆用 DROP 時，SYN 被默默丟掉，web 什麼也不回，curl 只能一直重送 SYN、等到逾時。**「拒絕」代表網路是通的；「逾時」代表封包在某處消失了**——這是後面區分「服務問題」與「網路問題」的第一條線索。

</ac-reveal>

<ac-callout type="pitfall" title="⑤ 和 ⑥ 從 client 看一模一樣">

防火牆丟包與回程路由不見，curl 都是 `Failed to connect to web.lab port 80 after 5002 ms: Timeout was reached`，一字不差。只在 client 上查不出差別，必須到路徑上的其他機器看——這是最後一個單元用 tcpdump 要解決的問題。

</ac-callout>

## 自己架一次實驗室

所有實驗都可以在自己的 Linux 機器上重做。下載兩支腳本放在同一個目錄：

- [lab-up.sh](./assets/lab-up.sh)：建映像（Ubuntu 24.04 ＋ 網路工具）、兩個網段、三台機器，並啟動 dnsmasq、nginx 與 Python 後端
- [lab-down.sh](./assets/lab-down.sh)：拆掉三台機器與兩個網段（映像保留）

```bash
sh lab-up.sh
```

之後用 `docker exec` 進到任一台機器下指令，例如：

```bash
docker exec -it client bash
```

<ac-callout type="warning" title="執行前確認三件事">

- 需要 **Docker 28 以上**（Linux 主機）。腳本用 `trusted_host_interfaces` 讓 Docker 放行「經 router 轉送、跨兩個網段」的封包，舊版 Docker 沒有這個選項，client 會連不到 web。
- 腳本會建立 `192.168.77.0/24` 與 `192.168.88.0/24` 兩個網段。如果你的區域網路剛好用到這兩段，請先把腳本裡的位址換掉。
- 要用 `sudo docker` 或其他相容指令時，用環境變數帶入：`DOCKER="sudo docker" sh lab-up.sh`。

</ac-callout>

## 小測驗

<ac-quiz id="debug-map-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "client 上 curl 顯示 `curl: (6) Could not resolve host: web.lab`。依「由下往上」的原則，第一個該下的指令是？", "options": ["`dig web.lab`", "`ip -br link`", "重開 router 上的 DNS 伺服器", "`curl -v http://web.lab/`"], "answer": 1, "explain": "封包要先出得了網卡。實驗裡把 eth0 關掉時，curl 回報的正是 `Could not resolve host`，DNS 其實完全正常。"},
  {"type": "match", "q": "把 curl 的結果配對到最可能的原因：", "pairs": [["`(7) … after 0 ms`", "對方沒有程式在聽這個埠"], ["`(7) … after 3071 ms`", "預設閘道寫成不存在的位址"], ["`(28) Resolving timed out`", "resolv.conf 指向沒有回應的 DNS 伺服器"], ["成功但總耗時 0.60 秒", "路上有額外的延遲"]], "explain": "0 ms＝立刻被拒絕；約 3 秒＝ARP 放棄；Resolving timed out＝DNS 查詢沒有回音；成功但慢＝延遲或掉包。"},
  {"type": "single", "q": "SYN 送到了 web，但 web 上沒有程式聽 80 埠。client 會看到什麼？", "options": ["等到逾時", "立刻被拒絕（Connection refused）", "`Could not resolve host`", "HTTP 404"], "answer": 1, "explain": "web 的核心立刻回 RST，所以 curl 在 0 ms 就失敗。等到逾時通常表示封包被丟掉或回不來。"},
  {"type": "order", "q": "照「由下往上」的順序排列這些檢查：", "items": ["`ip -br link`：網卡有沒有開", "`ip route get 192.168.88.20`：封包交給誰", "`nc -zv web.lab 80`：埠連不連得上", "`curl -v http://web.lab/`：HTTP 回了什麼"], "explain": "介面 → 路由 → 連線與埠 → HTTP。"},
  {"type": "single", "q": "防火牆丟包（⑤）與回程路由不見（⑥）在 client 上的 curl 輸出完全相同。要分辨它們，下一步該做什麼？", "options": ["在 client 上多跑幾次 curl", "到 web（或 router）上查：抓封包、看防火牆與路由", "改用瀏覽器連", "把 curl 的逾時調長"], "answer": 1, "explain": "症狀相同時，只在一端查不出差別。要到路徑上的其他機器看封包到了沒、有沒有回。"},
  {"type": "single", "q": "沒在實驗室出現過的組合：`nc -zv web.lab 80` 回 `Connection refused`，可是 `ping -c 4 web.lab` 是 100% packet loss。最合理的推論是？", "options": ["網路不通，所以 nc 也連不上", "TCP 的路是通的（對方回了拒絕）；ping 不通多半是 ICMP 被防火牆擋。先到 web 上 `ss -tlnp` 看 80 埠有沒有人聽", "DNS 解析錯了", "閘道的 ARP 問不到"], "answer": 1, "explain": "`Connection refused` 代表有封包回來說「沒人在聽」（RST，或 REJECT 規則回的拒絕），所以往返的路是通的。ping 走的是 ICMP，很多防火牆只擋它——ping 不通不能推翻 TCP 已經有回應的證據。"},
  {"type": "single", "q": "curl 在 `after 3089 ms` 時 `Couldn't connect`。你在 client 上查過：`ip route get 192.168.88.20` 正常、`ip neigh` 裡閘道是 `REACHABLE`。下一個最該下的指令是？", "options": ["`getent hosts web.lab`", "`ip -br link`", "重開 web 的 nginx", "`cat /etc/resolv.conf`"], "answer": 0, "explain": "約 3 秒是 ARP 放棄的指紋，但閘道明明問得到——那麼被問不到的，可能是**要連的位址本身**。`getent hosts` 會顯示程式實際拿到的 IP（這門課的實驗裡，過時的 /etc/hosts 讓 web.lab 指到不存在的 192.168.88.99，curl 就是 3089 ms 後失敗）。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="debug-map-practice" title="在自己的機器上做一次">

- [ ] 執行 `sh lab-up.sh`，最後一行應該是「實驗室已就緒」
- [ ] 執行 `docker exec client curl -sS http://web.lab/`，應該看到 `hello from web.lab`
- [ ] 執行 `docker exec client tracepath -n web.lab`，第 1 跳應該是 192.168.77.254、第 2 跳是 192.168.88.20
- [ ] 執行 `docker exec web nginx -s stop` 再連一次，應該看到 `(7) … after 0 ms`；用 `docker exec web nginx` 恢復
- [ ] 執行 `docker exec client ip link set eth0 down` 再連一次，應該看到 `(6) Could not resolve host`（怪罪的是 DNS）；用 `docker exec client ip link set eth0 up` 打開後再連一次，應該看到 `(7) … after 0 ms`——網卡開了卻還是連不上，原因在下一個單元。用 `docker exec client ip route add default via 192.168.77.254` 恢復後，應該又看到 `hello from web.lab`

</ac-checklist>

## 小結

- 一次 HTTP 連線是名稱解析、三向交握、請求、回應的串連，任何一格斷掉都會「連不上」。
- 錯誤訊息只說第一個失敗的步驟；**耗時**（立刻、約 3 秒、等滿逾時）是判斷層次的第二條線索。
- 檢查由下往上：介面 → 路由 → 連線與埠 → DNS → HTTP，最後用封包定案。

下一個單元從最底層開始：[介面、位址與路由](../link-addr-route/)。
