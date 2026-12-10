---
title: HTTP 與 curl：連上了，伺服器回了什麼
summary: 用 curl -v 逐行看名稱解析、連線、請求與回應；用 Host 標頭與 --resolve 找對站台；從 502、504 與 nginx 日誌找出後端的問題；用 curl -w 量出時間花在哪一段。
duration: 20
objectives:
  - 讀懂 `curl -v` 的 `*`、`>`、`<` 三種行，判斷失敗停在哪一關
  - "用 `-H 'Host: …'` 與 `--resolve` 測虛擬主機，跳過 DNS"
  - 分辨 502 與 504，並到伺服器的錯誤日誌找原因
  - 用 `curl -w` 把耗時拆成 DNS、連線、等待、傳輸
prereqs:
  - 讀過[DNS](../dns/)
  - 知道 HTTP 狀態碼的大類（2xx 成功、4xx 用戶端錯誤、5xx 伺服器錯誤）
---

到了這一層，網路本身大多沒問題了：名字解析得到、TCP 連得上。但使用者看到的可能是 502、504、別的網站的內容，或者「很慢」。這時要回答的是：**請求送出去長什麼樣？伺服器回了什麼？時間花在哪？**

`curl -v` 把一次請求的每一關都印出來，是這一層最好用的工具。前面幾個單元的故障，在 `curl -v` 裡都看得到停在哪裡。

## 先玩：curl -v 停在哪一關

八種情況的 `curl -v` 輸出，全部在 client 上真的跑過。選一種情況，看它通過了哪幾關、停在哪一行；點任一行看那一行在說什麼。

<ac-widget src="./widgets/curlv-reader.js" height="640" title="讀懂 curl -v">

curl -v 的輸出依序是：`* Host web.lab:80 was resolved`（名稱解析）→ `*   Trying 192.168.88.20:80...`（開始連線）→ `* Connected to`（TCP 連上）→ `> GET / HTTP/1.1`（送出請求）→ `< HTTP/1.1 200 OK`（收到回應）。名字打錯或 DNS 伺服器指錯時，停在第一關；沒有路由、服務沒開、防火牆 DROP 時，停在連線那一關，分別印出 `Network is unreachable`、`Connection refused`、`connect timeout`；後端停了或太慢時，前四關都通過，但狀態碼是 502 或 504。

</ac-widget>

## curl -v 逐行讀

<ac-run src="./runs/verbose.json" step="1" max-lines="0"></ac-run>

每一行的第一個字元告訴你它是什麼：

| 開頭 | 意思 | 這裡的例子 |
|---|---|---|
| `*` | curl 自己的說明：解析、連線、關閉 | `* Connected to web.lab (192.168.88.20) port 80` |
| `>` | **送出去**的請求：請求列與請求標頭 | `> GET / HTTP/1.1`、`> Host: web.lab` |
| `<` | **收回來**的回應：狀態列與回應標頭 | `< HTTP/1.1 200 OK`、`< Server: nginx/1.24.0 (Ubuntu)` |
| （沒有符號） | 回應本文 | `hello from web.lab` |

除錯時特別看三個地方：`Trying` 後面的 IP（連的是不是你以為的那台）、`> Host:`（伺服器用它決定是哪個網站）、`< HTTP/1.1` 的狀態碼與 `< Server:`（是誰回的——你的程式、反向代理，還是中間的某台設備）。

## 同一個 IP，兩個網站：Host 標頭

web 上的 nginx 有兩個站：`web.lab` 與 `shop.lab`，都在 192.168.88.20:80。nginx 靠請求裡的 `Host` 標頭決定給哪一個：

<ac-run src="./runs/verbose.json" step="2-5"></ac-run>

- 直接用 IP 連，`Host` 是 `192.168.88.20`，兩個站都對不上，nginx 給標了 `default_server` 的 web.lab。
- 同一個 IP，用 `-H 'Host: shop.lab'` 手動指定，拿到的就是 shop 的內容。
- `--resolve shop.lab:80:192.168.88.20` 讓 curl 不問 DNS，直接把名字對到指定的 IP，而 `Host` 標頭照常是 `shop.lab`。新伺服器上線前、DNS 還沒切過去時，用它先測。
- 路徑不存在時，伺服器回 404：網路與連線都沒問題，是請求的內容不對。

<ac-callout type="tip" title="DNS 沒問題，卻拿到別的網站">

用 IP 連、或 DNS 指到共用的負載平衡器時，`Host` 標頭不對就會落到預設站台，看起來像「網站內容錯了」。先看 `curl -v` 的 `> Host:` 那一行。

</ac-callout>

## 502 與 504：問題在 nginx 後面

web 上的 `/api/` 不是 nginx 自己處理，而是轉給只聽 127.0.0.1:8080 的 Python 後端。nginx 在這裡是**反向代理**：client 連的是 nginx，nginx 再去連後端。

<ac-flow title="/api/ 的請求經過兩段連線">
<script type="application/json">
{
  "actors": [
    { "id": "c", "label": "client" },
    { "id": "n", "label": "nginx :80" },
    { "id": "p", "label": "Python :8080" }
  ],
  "messages": [
    { "from": "c", "to": "n", "label": "GET /api/hello", "note": "client 只看得到 nginx。" },
    { "from": "n", "to": "p", "label": "GET /hello", "note": "nginx 依 `proxy_pass http://127.0.0.1:8080/` 轉給後端（路徑去掉了 `/api`）。" },
    { "from": "p", "to": "n", "label": "200 OK（JSON）", "kind": "res" },
    { "from": "n", "to": "c", "label": "200 OK", "kind": "res", "note": "正常情況：nginx 把後端的回應轉回去。" },
    { "from": "c", "to": "n", "label": "GET /api/stuck", "note": "後端處理 `/stuck` 要 10 秒。" },
    { "from": "n", "to": "p", "label": "GET /stuck" },
    { "from": "n", "label": "等了 3 秒沒有回應", "kind": "err", "note": "設定是 `proxy_read_timeout 3s`，時間到 nginx 就放棄。" },
    { "from": "n", "to": "c", "label": "504 Gateway Time-out", "kind": "err", "note": "**504**：nginx 連上了後端，但等不到回應。" },
    { "from": "c", "to": "n", "label": "GET /api/hello（後端停了）" },
    { "from": "n", "to": "p", "label": "連 127.0.0.1:8080", "kind": "err", "note": "後端程式不在，連線被拒絕。" },
    { "from": "n", "to": "c", "label": "502 Bad Gateway", "kind": "err", "note": "**502**：nginx 連不上後端，或後端回了無法解讀的東西。" }
  ]
}
</script>
</ac-flow>

真機實跑：

<ac-terminal src="./runs/gateway.json" rows="16">
</ac-terminal>

兩個錯誤都是 nginx 回的（`Server: nginx/1.24.0 (Ubuntu)`），但 nginx 只是報信的人。真正的原因寫在 web 上的錯誤日誌裡：

| 狀態碼 | client 等了多久 | nginx 錯誤日誌 | 該查什麼 |
|---|---|---|---|
| 504 Gateway Time-out | 約 3 秒（`proxy_read_timeout`） | `upstream timed out (110: Connection timed out) while reading response header from upstream` | 後端為什麼慢：資料庫、外部 API、卡住的程序 |
| 502 Bad Gateway | 立刻 | `connect() failed (111: Connection refused) while connecting to upstream` | 後端有沒有在跑、聽在哪個埠：`ss -tlnp` |

<ac-callout type="key">

**5xx 不是網路問題的證據，而是「網路通了」的證據**：請求已經到了伺服器，伺服器還有能力回一個錯誤頁。看到 502／504，直接到伺服器上讀錯誤日誌，日誌裡的 `upstream:` 會告訴你它想連誰。

</ac-callout>

## 時間花在哪：curl -w

「很慢」要拆開來看才知道該找誰。`-w` 可以印出 curl 量到的各個時間點（從開始算起的秒數）：`time_namelookup`（解析完成）、`time_connect`（TCP 連上）、`time_starttransfer`（收到回應的第一個位元組）、`time_total`（全部結束）。

<ac-run src="./runs/timing.json"></ac-run>

把相鄰兩個時間點相減，就是每一段花的時間：

<ac-chart height="300">
<script type="application/json">
{
  "type": "bar",
  "horizontal": true,
  "stacked": true,
  "title": "一次請求的時間拆解",
  "x": { "label": "情況" },
  "y": { "label": "耗時", "unit": "ms" },
  "labels": ["正常：首頁", "正常：/api/slow", "加 300ms 延遲：首頁", "加 300ms 延遲：/api/slow"],
  "series": [
    { "name": "DNS 解析", "values": [0.8, 0.5, 0.7, 0.5] },
    { "name": "TCP 連線", "values": [0.2, 0.1, 300.6, 300.2] },
    { "name": "等待第一個位元組", "values": [0.4, 2002.0, 300.9, 2301.6] },
    { "name": "傳輸", "values": [0.1, 0.1, 0.1, 0.1] }
  ],
  "note": "數據取自上方實跑紀錄的 `curl -w` 輸出（相鄰時間點相減，四捨五入到 0.1 ms）。延遲加在 router 往 web 的方向。"
}
</script>
</ac-chart>

- **後端慢**（`/api/slow`）：DNS 與連線都不到 1 ms，2 秒全部花在「等待第一個位元組」——請求送到了，伺服器在算。該找寫程式的人或看資料庫。
- **網路慢**（加 300 ms 延遲）：連線那一段就多了 300 ms，等待又多 300 ms（請求再走一趟）。每多一趟來回就多一份延遲，跟伺服器快不快無關。
- 兩個都慢時會疊加：2.6 秒＝網路的 0.6 秒＋後端的 2 秒。

<ac-reveal prompt="使用者說「網站要 2 秒才出來」。你量到 `connect=0.0006` 秒、`ttfb=2.0026` 秒。該先找網路管理員還是後端工程師？">

後端工程師。TCP 連線只花了 0.6 毫秒，網路很快；2 秒都在「請求送到之後、第一個位元組回來之前」，也就是伺服器處理請求的時間。如果 `time_connect` 本身就很大（例如 0.3 秒），才是網路延遲的問題。

</ac-reveal>

## 小測驗

<ac-quiz id="http-curl-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "`curl -v` 的輸出停在 `*   Trying 192.168.88.20:80...` 之後，接著是 `* ipv4 connect timeout after 5000ms, move on!`。問題在哪一關？", "options": ["名稱解析", "TCP 連線", "HTTP 回應", "TLS"], "answer": 1, "explain": "已經解析出 IP（有 Trying），但一直沒有 `Connected to`：SYN 沒有得到回應，回到上一個單元的「逾時」思路。"},
  {"type": "match", "q": "配對狀態碼與 nginx 錯誤日誌：", "pairs": [["502 Bad Gateway", "`connect() failed (111: Connection refused) while connecting to upstream`"], ["504 Gateway Time-out", "`upstream timed out (110: Connection timed out)`"], ["404 Not Found", "請求的路徑不存在"]], "explain": "502＝連不上後端；504＝等後端逾時；404＝請求本身指向不存在的資源。"},
  {"type": "single", "q": "`curl http://192.168.88.20/` 拿到 web.lab 的內容，但你要測的是同一台上的 shop.lab，而 DNS 還沒設定好。最好的做法是？", "options": ["改 /etc/hosts", "`curl --resolve shop.lab:80:192.168.88.20 http://shop.lab/`", "`curl -L http://192.168.88.20/`", "重開 nginx"], "answer": 1, "explain": "`--resolve` 只影響這一次 curl，不動系統設定；`Host` 標頭照常帶 `shop.lab`。改 /etc/hosts 也行，但容易忘了改回來——上一個單元的故障就是這樣來的。"},
  {"type": "single", "q": "`curl -w` 量到 `dns=0.0005 connect=0.3007 ttfb=2.6023`。哪個說法正確？", "options": ["只有網路慢", "只有後端慢", "網路約慢 0.3 秒一趟，後端另外花了約 2 秒", "DNS 太慢"], "answer": 2, "explain": "連線花了 0.3 秒（網路延遲）；連上後到第一個位元組 2.3 秒，扣掉請求那一趟的 0.3 秒，伺服器自己約 2 秒。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="http-curl-practice" title="在自己的實驗室做一次">

- [ ] `docker exec client curl -v http://web.lab/`：找出 `Trying` 的 IP、`> Host:` 與 `< HTTP/1.1` 那三行
- [ ] `docker exec client curl -sS -H 'Host: shop.lab' http://192.168.88.20/`：應該是 `welcome to shop.lab`
- [ ] `docker exec client curl -sS -i http://web.lab/api/stuck`：約 3 秒後應該是 504；接著 `docker exec web tail -n 1 /var/log/nginx/error.log` 應該看到 `upstream timed out`
- [ ] `docker exec web sh -c 'kill $(pidof python3)'`，再 curl `/api/hello` 應該是 502；用 `docker exec -d web python3 /opt/app.py` 把後端開回來
- [ ] `docker exec router tc qdisc add dev eth1 root netem delay 300ms`，再用 `curl -sS -o /dev/null -w 'connect=%{time_connect} total=%{time_total}\n' http://web.lab/` 量一次，`connect` 應該約 0.3；最後 `tc qdisc del dev eth1 root` 拿掉

</ac-checklist>

## 小結

- `curl -v`：`*` 是 curl 的說明、`>` 是送出的、`<` 是收到的。看它停在哪一行，就知道停在哪一關。
- `Host` 標頭決定虛擬主機；`--resolve` 可以跳過 DNS 測特定 IP。
- 502＝代理連不上後端，504＝代理等後端逾時，原因寫在伺服器的錯誤日誌。`curl -w` 把「慢」拆成網路與伺服器兩部分。

最後一個單元：當兩邊的說法對不上時，[用 tcpdump 看封包定案，再做一輪診斷演練](../tcpdump-drill/)。
