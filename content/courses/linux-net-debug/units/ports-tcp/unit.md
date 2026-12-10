---
title: 連線與埠：ss、nc 與 TCP 三向交握
summary: 封包到了對方之後：有沒有程式在聽、聽在哪個位址、有沒有被防火牆擋。從真實封包看懂三向交握，以及「拒絕」與「逾時」的差別。
duration: 20
objectives:
  - 用 `ss -tlnp` 看誰在聽哪個埠，分清楚 `0.0.0.0` 與 `127.0.0.1`
  - 用 `nc -zv` 只測 TCP 連線，不牽涉 HTTP
  - 從真實封包說出三向交握的 SYN、SYN-ACK、ACK 與序號怎麼對應
  - 分辨 Connection refused 與 timed out，以及防火牆 DROP 與 REJECT 的差別
prereqs:
  - 讀過[介面、位址與路由](../link-addr-route/)
---

路由通了，封包到得了 web，也回得來。下一個問題是：web 上**有沒有程式收這個連線**？服務掛了、只聽在本機位址、被防火牆擋掉，都會讓 TCP 連線建立不起來，但三種情況的症狀不一樣——有的立刻被拒絕，有的要等到逾時。

要看懂這些差別，得先知道一條 TCP 連線是怎麼建立的。下面是 client 上真的錄到的封包。

## 先看：一次連線的真實封包

這是 client 執行 `curl http://web.lab/` 時，用 `tcpdump` 在 client 的 eth0 上錄到的全部封包。一個一個往下走，看兩端的 TCP 狀態怎麼變；再切到「埠沒開」與「防火牆 DROP」，比較封包少了什麼。

<ac-widget src="./widgets/handshake.js" height="640" title="TCP 三向交握逐步圖解（真實封包）">

正常時一共 10 個封包：client 送 SYN（seq 4014507487）→ web 回 SYN-ACK（ack 4014507488，也就是 client 的序號加 1；同時送出自己的初始序號 2780174111）→ client 回 ACK，連線建立。接著 client 送出 70 位元組的 `GET / HTTP/1.1`、web 回 264 位元組的 `HTTP/1.1 200 OK`，最後雙方各送一個 FIN 關閉連線。埠沒開時只有 2 個封包：SYN 與 web 回的 RST。防火牆 DROP 時，同一個 SYN 每隔約 1 秒重送，web 一個也沒回。

</ac-widget>

## 三向交握在做什麼

TCP 要保證資料按順序、不遺失地送到，所以雙方得先對好兩件事：**對方收得到我**、**我們從哪個序號開始數**。

1. **SYN**：client 隨機選一個初始序號（ISN），送出「我想連線，我從 4014507487 開始數」。client 進入 `SYN-SENT`。
2. **SYN-ACK**：web 回「收到了，你下一個該是 4014507488」（ack＝對方 ISN＋1），同時附上自己的 ISN 2780174111。web 進入 `SYN-RECEIVED`。
3. **ACK**：client 回「你的我也收到了」。雙方進入 `ESTABLISHED`，可以開始送資料。

<ac-run src="./runs/handshake.json" step="1" max-lines="8"></ac-run>

第 3 個封包開始，tcpdump 把序號改成**相對序號**（從 0 起算）方便閱讀，所以 ACK 寫成 `ack 1`、GET 請求是 `seq 1:71`（第 1 到第 70 個位元組）。`Flags` 欄位的縮寫：`S`＝SYN、`.`＝ACK、`P`＝PUSH（帶資料）、`F`＝FIN、`R`＝RST。

## 誰在聽：ss -tlnp

在 web 上：`-t` 只看 TCP、`-l` 只看 LISTEN、`-n` 不把埠號翻成名稱、`-p` 顯示是哪個程式。

<ac-run src="./runs/ss.json" step="1"></ac-run>

| 欄位 | 這裡的值 | 意思 |
|---|---|---|
| `Local Address:Port` | `0.0.0.0:80` | nginx 在**所有**位址的 80 埠等連線 |
| `Local Address:Port` | `127.0.0.1:8080` | Python 後端只在**本機迴路**位址等連線 |
| `Send-Q`（LISTEN 時） | `511`、`5` | 等待被程式接手的連線佇列上限 |
| `Process` | `nginx`、`python3` | 哪個程式、哪個 PID 開的 |

位址的差別直接決定外面連不連得到。從 client 測兩個埠（`nc -z` 只做三向交握、不送資料，`-v` 印出結果）：

<ac-run src="./runs/ss.json" step="2-4"></ac-run>

<ac-compare>
<ac-pane label="`0.0.0.0:80`">

任何網卡收到、目的埠是 80 的連線都接。client 連 192.168.88.20:80 成功。

</ac-pane>
<ac-pane label="`127.0.0.1:8080`">

只接目的地是 127.0.0.1 的連線，也就是 web 自己連自己。client 連 192.168.88.20:8080 被拒絕，在 web 上連 127.0.0.1:8080 才成功。

</ac-pane>
</ac-compare>

這個實驗室是故意的：後端只讓同一台機器上的 nginx 轉進來。但如果是你**以為**有對外開放的服務只聽在 127.0.0.1，就會變成「本機測都好的，別人連不到」。

`ss` 不加 `-l` 時看的是已建立的連線。在 client 等 `/api/slow` 回應的那 2 秒內看 web：

<ac-run src="./runs/ss.json" step="5"></ac-run>

第三行是 client（192.168.77.10）連到 nginx 的 80 埠；前兩行是同一條連線的兩端：nginx 從 127.0.0.1:53582 連到後端的 8080。一個請求，在 web 上其實是兩條 TCP 連線。

## 拒絕與逾時：服務沒開、DROP、REJECT

依序製造三種故障，每次都在 client 上用 `nc -zv -w 3` 測 80 埠（`-w 3` 最多等 3 秒）：

<ac-terminal src="./runs/refused.json" rows="14">
</ac-terminal>

| 故障 | client 看到 | 耗時（實跑） | 封包上發生什麼 |
|---|---|---|---|
| nginx 停了 | `Connection refused` | 78 ms | SYN 到了 web，核心回 TCP RST |
| 防火牆 `DROP` | `timed out: Operation now in progress` | 3064 ms | SYN 被默默丟掉，client 重送到放棄 |
| 防火牆 `REJECT` | `Connection refused` | 45 ms | 防火牆代替回覆 ICMP「埠不可達」 |

DROP 時，`iptables -L INPUT -n -v` 的計數器顯示 3 個封包撞上規則：那是同一個 SYN 送了 3 次。client 這台核心的 SYN 重送設定如下：

<ac-run src="./runs/synretry.json"></ac-run>

`tcp_syn_retries = 6` 是最多重送 6 次；`tcp_syn_linear_timeouts = 4` 表示前 4 次重送用固定間隔（約 1 秒），之後才每次加倍，所以三向交握圖解裡的 SYN 大約每秒一個。沒有這個設定的較舊核心，從一開始就是 1、2、4 秒倍增。

<ac-reveal prompt="從 client 看，「nginx 停了」和「防火牆 REJECT」都是 Connection refused。只能在 client 上查的話分得出來嗎？到 web 上又該看什麼？">

只看 `nc` 或 `curl` 的訊息分不出來。到 web 上看兩個地方：`ss -tlnp` 有沒有程式聽 80 埠；`iptables -L INPUT -n -v` 有沒有規則、計數器有沒有在增加。抓封包也看得出差別：服務沒開時回的是 TCP 的 `[R.]`，REJECT 預設回的是 ICMP「port unreachable」（規則寫 `--reject-with tcp-reset` 時則同樣是 RST）。

</ac-reveal>

<ac-callout type="key">

**拒絕（refused）快、逾時（timed out）慢。** 拒絕代表封包到了對方、對方明確說不——網路是通的，往服務或防火牆 REJECT 查。逾時代表封包有去無回——往防火牆 DROP、回程路由、中間設備查。

</ac-callout>

<ac-callout type="tip" title="為什麼用 nc 而不是 curl">

`nc -zv` 只做 TCP 連線，結果只有「成功、拒絕、逾時」三種，不受 HTTP、TLS、程式邏輯影響。curl 連得上卻回 500，是應用程式的問題；nc 都連不上，就不必看 HTTP 了。

</ac-callout>

## 小測驗

<ac-quiz id="ports-tcp-quiz">
<script type="application/json">
{"questions": [
  {"type": "order", "q": "把三向交握的封包照順序排好：", "items": ["client → web：`[S]`，seq 4014507487", "web → client：`[S.]`，ack 4014507488", "client → web：`[.]`，ack 1"], "explain": "SYN → SYN-ACK → ACK。第三個封包的 `ack 1` 是 tcpdump 顯示的相對序號。"},
  {"type": "fill", "q": "client 的 SYN 是 `seq 3619574866`。web 回 SYN-ACK 或 RST 時，ack 欄位應該是 ___。", "answer": ["3619574867"], "explain": "ack＝對方的序號＋1。實跑紀錄裡 nginx 停掉時，web 回的正是 `Flags [R.], seq 0, ack 3619574867`。"},
  {"type": "single", "q": "`ss -tlnp` 顯示 `LISTEN … 127.0.0.1:8080 … python3`。從另一台機器 `nc -zv <這台的 IP> 8080` 會怎樣？", "options": ["成功", "Connection refused", "逾時", "No route to host"], "answer": 1, "explain": "程式只聽本機迴路位址。外面送來、目的地是網卡 IP 的 SYN 找不到聽它的程式，核心回 RST。"},
  {"type": "match", "q": "把 client 看到的結果配對到 web 上的狀況：", "pairs": [["`ss -tlnp` 沒有 `:80`，client 立刻 Connection refused", "nginx 沒有在跑"], ["約 3 秒，timed out", "防火牆規則 `-j DROP`"], ["iptables 計數器增加，且 Connection refused", "防火牆規則 `-j REJECT`"]], "explain": "拒絕快、逾時慢；REJECT 和服務沒開都是拒絕，要靠伺服器上的 `ss` 與 `iptables -L -n -v` 分辨。"},
  {"type": "single", "q": "`nc -zv web.lab 80` 成功，但 `curl http://web.lab/` 回 HTTP 500。問題最可能在哪一層？", "options": ["網卡", "路由", "TCP 連線", "應用程式（HTTP 以上）"], "answer": 3, "explain": "TCP 連線建立得起來，下面三層都沒問題。500 是伺服器程式自己回的錯誤，下一個單元處理。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="ports-tcp-practice" title="在自己的實驗室做一次">

- [ ] `docker exec web ss -tlnp`：應該看到 nginx 聽 `0.0.0.0:80`、python3 聽 `127.0.0.1:8080`
- [ ] `docker exec client nc -zv web.lab 80` 應該 `succeeded`；`nc -zv -w 3 web.lab 8080` 應該 `Connection refused`
- [ ] `docker exec web iptables -A INPUT -p tcp --dport 80 -j DROP`，再從 client 測 80 埠：應該等約 3 秒後 `timed out`
- [ ] `docker exec web iptables -L INPUT -n -v`：DROP 那一行的 `pkts` 應該大於 0
- [ ] 把規則換成 REJECT（`iptables -R INPUT 1 -p tcp --dport 80 -j REJECT`），再測一次應該立刻 `Connection refused`
- [ ] `docker exec web iptables -F INPUT` 清掉規則，確認 80 埠恢復

</ac-checklist>

## 小結

- `ss -tlnp` 看誰在聽：`0.0.0.0` 對外開放，`127.0.0.1` 只有本機連得到。
- 三向交握是 SYN、SYN-ACK、ACK；ack＝對方序號＋1。`nc -zv` 只測這一步。
- 拒絕快、逾時慢：拒絕＝封包到了、對方說不；逾時＝封包消失。REJECT 與服務沒開都是拒絕，要到伺服器上用 `ss` 與 `iptables -L -n -v` 分辨。

下一個單元：連線前的那一步——[名稱怎麼變成 IP](../dns/)。
