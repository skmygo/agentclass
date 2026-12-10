---
title: DNS：名字換成了哪個 IP
summary: 從 /etc/resolv.conf、/etc/hosts 到 dig 與 getent：名稱解析走哪條路、四種常見故障長什麼樣，以及為什麼 dig 說沒問題，程式卻連錯地方。
duration: 25
objectives:
  - 說出一般程式解析名稱的路徑：nsswitch → /etc/hosts → resolv.conf 指定的 DNS 伺服器
  - 讀懂 dig 輸出裡的 `status`、`ANSWER SECTION` 與 `SERVER`
  - 分辨 NXDOMAIN、連線被拒、逾時三種 DNS 失敗
  - 知道 dig 不看 /etc/hosts，要看程式實際拿到什麼得用 `getent hosts`
  - 預測 search 與 ndots 會把名字補成什麼，並解釋為什麼 DNS 服務停了時 curl 會乾等 5 秒
prereqs:
  - 讀過[連線與埠](../ports-tcp/)
---

`curl: (6) Could not resolve host` 大概是最常見的網路錯誤訊息。DNS 是最常出錯的一層，也是最常被冤枉的一層：第一個單元裡，網卡關掉時 curl 怪罪的就是 DNS。這個單元把名稱解析拆開來看：程式到底去哪裡問、問到什麼，以及四種真的會發生的故障。

## 先玩：同一個名字，兩種工具，四種狀況

`getent hosts` 走的是 curl、瀏覽器這類一般程式解析名稱的同一條路；`dig` 則直接對 DNS 伺服器發查詢。選工具、名字與狀況，看兩者的回答哪裡不一樣。24 種組合全部在 client 上真的跑過。

<ac-reveal prompt="先猜再點：client 的 /etc/hosts 多了一行過時的 `192.168.88.99 web.lab`。`getent hosts web.lab` 和 `dig +short web.lab` 會給同一個位址嗎？如果名字找不到，getent 會印什麼？" label="看答案，再到下面驗證">

不一樣：getent 先查 /etc/hosts，拿到 `192.168.88.99`；dig 不看 /etc/hosts，回答 DNS 上的 `192.168.88.20`。名字找不到時，getent **什麼都不印**，只有結束碼 2——在下面的輸出框裡是一片空白，要看框下方的結束碼與耗時。把狀況切到「/etc/hosts 過時」親眼確認。

</ac-reveal>

<ac-playground mode="cases" src="./runs/resolve-cases.json" title="getent 與 dig：誰說的才算數？">

```bash title="在 client 上"
# 狀況：{{sit}}
{{tool}} {{name}}
```

<script type="application/json">
{
  "params": [
    { "name": "sit", "label": "狀況", "values": [
      { "value": "一切正常", "label": "一切正常" },
      { "value": "/etc/hosts 有一行過時的 web.lab", "label": "/etc/hosts 過時" },
      { "value": "resolv.conf 指向不存在的 192.168.77.53", "label": "DNS 伺服器指錯" },
      { "value": "router 上的 dnsmasq 停了", "label": "DNS 服務停了" }
    ] },
    { "name": "tool", "label": "工具", "values": ["getent hosts", "dig +short"] },
    { "name": "name", "label": "名字", "values": ["web.lab", "web", "wbe.lab"] }
  ],
  "cases": [
    { "when": { "sit": "一切正常", "tool": "getent hosts", "name": "web.lab" }, "step": 1 },
    { "when": { "sit": "一切正常", "tool": "getent hosts", "name": "web" }, "step": 2 },
    { "when": { "sit": "一切正常", "tool": "getent hosts", "name": "wbe.lab" }, "step": 3 },
    { "when": { "sit": "一切正常", "tool": "dig +short", "name": "web.lab" }, "step": 4 },
    { "when": { "sit": "一切正常", "tool": "dig +short", "name": "web" }, "step": 5 },
    { "when": { "sit": "一切正常", "tool": "dig +short", "name": "wbe.lab" }, "step": 6 },
    { "when": { "sit": "/etc/hosts 有一行過時的 web.lab", "tool": "getent hosts", "name": "web.lab" }, "step": 7 },
    { "when": { "sit": "/etc/hosts 有一行過時的 web.lab", "tool": "getent hosts", "name": "web" }, "step": 8 },
    { "when": { "sit": "/etc/hosts 有一行過時的 web.lab", "tool": "getent hosts", "name": "wbe.lab" }, "step": 9 },
    { "when": { "sit": "/etc/hosts 有一行過時的 web.lab", "tool": "dig +short", "name": "web.lab" }, "step": 10 },
    { "when": { "sit": "/etc/hosts 有一行過時的 web.lab", "tool": "dig +short", "name": "web" }, "step": 11 },
    { "when": { "sit": "/etc/hosts 有一行過時的 web.lab", "tool": "dig +short", "name": "wbe.lab" }, "step": 12 },
    { "when": { "sit": "resolv.conf 指向不存在的 192.168.77.53", "tool": "getent hosts", "name": "web.lab" }, "step": 13 },
    { "when": { "sit": "resolv.conf 指向不存在的 192.168.77.53", "tool": "getent hosts", "name": "web" }, "step": 14 },
    { "when": { "sit": "resolv.conf 指向不存在的 192.168.77.53", "tool": "getent hosts", "name": "wbe.lab" }, "step": 15 },
    { "when": { "sit": "resolv.conf 指向不存在的 192.168.77.53", "tool": "dig +short", "name": "web.lab" }, "step": 16 },
    { "when": { "sit": "resolv.conf 指向不存在的 192.168.77.53", "tool": "dig +short", "name": "web" }, "step": 17 },
    { "when": { "sit": "resolv.conf 指向不存在的 192.168.77.53", "tool": "dig +short", "name": "wbe.lab" }, "step": 18 },
    { "when": { "sit": "router 上的 dnsmasq 停了", "tool": "getent hosts", "name": "web.lab" }, "step": 19 },
    { "when": { "sit": "router 上的 dnsmasq 停了", "tool": "getent hosts", "name": "web" }, "step": 20 },
    { "when": { "sit": "router 上的 dnsmasq 停了", "tool": "getent hosts", "name": "wbe.lab" }, "step": 21 },
    { "when": { "sit": "router 上的 dnsmasq 停了", "tool": "dig +short", "name": "web.lab" }, "step": 22 },
    { "when": { "sit": "router 上的 dnsmasq 停了", "tool": "dig +short", "name": "web" }, "step": 23 },
    { "when": { "sit": "router 上的 dnsmasq 停了", "tool": "dig +short", "name": "wbe.lab" }, "step": 24 }
  ]
}
</script>

</ac-playground>

幾個值得停下來看的組合：

- **/etc/hosts 過時＋web.lab**：getent 說 `192.168.88.99`，dig 說 `192.168.88.20`。程式用的是 getent 這一個。
- **一切正常＋web**：getent 自動補成 `web.lab` 找到了，dig 什麼都沒印——dig 預設不套用搜尋網域。
- **DNS 伺服器指錯**：getent 安靜地等了 12～25 秒才放棄（結束碼 2、沒有任何訊息），dig 至少會說 `timed out`。
- getent 找不到名字時**不印任何東西**，只有結束碼 2。看結束碼與耗時，才知道它是「沒這個名字」還是「等到逾時」。
- **DNS 服務停了**：耗時忽快忽慢——`getent hosts web` 51 ms，`getent hosts web.lab` 卻 5054 ms，`dig +short web` 甚至混著 `connection refused` 與 `timed out`。這不是隨機，原因在[後面那一節](#為什麼-dns-服務停了有時立刻有時乾等-5-秒)用封包查清楚。

## 名稱解析走哪條路

<ac-diagram title="curl 解析 web.lab 的路徑" layout="tb">
<script type="application/json">
{
  "nodes": [
    { "id": "app", "label": "curl、瀏覽器", "sub": "getent 也走這條", "kind": "client", "detail": "程式呼叫 C 函式庫的 `getaddrinfo()`，自己不直接發 DNS 查詢。" },
    { "id": "nss", "label": "nsswitch", "sub": "/etc/nsswitch.conf", "kind": "box", "detail": "`hosts: files dns`：先查檔案（/etc/hosts），找不到才問 DNS。" },
    { "id": "hosts", "label": "/etc/hosts", "sub": "files", "kind": "box", "detail": "本機的名稱對照表。**有寫就直接用**，不會再問 DNS。" },
    { "id": "resolv", "label": "resolv.conf", "sub": "nameserver、search", "kind": "box", "detail": "`nameserver` 決定問哪台 DNS 伺服器；`search lab` 讓 `web` 自動補成 `web.lab` 再試。" },
    { "id": "dns", "label": "dnsmasq", "sub": "router 192.168.77.254:53", "kind": "server", "detail": "實驗室的 DNS 伺服器，負責 `.lab` 網域。" },
    { "id": "dig", "label": "dig", "sub": "直接發 DNS 查詢", "kind": "client", "detail": "dig 讀 resolv.conf 找伺服器，但**不經過 nsswitch 與 /etc/hosts**，也預設不套 search。它回答的是「DNS 伺服器怎麼說」。" }
  ],
  "edges": [
    { "from": "app", "to": "nss", "label": "getaddrinfo" },
    { "from": "nss", "to": "hosts", "label": "① files" },
    { "from": "nss", "to": "resolv", "label": "② dns" },
    { "from": "resolv", "to": "dns", "label": "UDP 53" },
    { "from": "dig", "to": "dns", "label": "直接問", "dashed": true }
  ],
  "steps": [
    { "title": "程式不自己問 DNS", "text": "curl 呼叫 `getaddrinfo(\"web.lab\")`，交給 C 函式庫處理。", "edges": ["app->nss"] },
    { "title": "先查 /etc/hosts", "text": "nsswitch 的順序是 `files dns`。/etc/hosts 有 `web.lab` 的話，答案就是它，後面都不會發生。", "edges": ["nss->hosts"] },
    { "title": "再問 DNS 伺服器", "text": "/etc/hosts 沒有，才照 resolv.conf 的 `nameserver` 送 DNS 查詢到 UDP 53 埠。", "edges": ["nss->resolv", "resolv->dns"] },
    { "title": "dig 走捷徑", "text": "dig 直接問 DNS 伺服器，完全不看 /etc/hosts。所以 dig 的答案正確，不代表程式拿到的也正確。", "edges": ["dig->dns"] }
  ]
}
</script>
</ac-diagram>

client 上的實際設定：

<ac-run src="./runs/dig.json" step="1-2"></ac-run>

## 名字怎麼補全：search 與 ndots

resolv.conf 的 `search lab` 讓你只打 `web` 也找得到 `web.lab`。但補全有規則，而且**只發生在問 DNS 的那一段**：

- 名字的點數少於 `ndots`（預設 1，`web` 是 0 個點）：先試補上 search 的 `web.lab`，最後才照原樣試 `web`。
- 點數夠（`web.lab` 有 1 個點）：先照原樣查，查不到才補成 `web.lab.lab`。
- 結尾有點（`web.lab.`）是絕對名稱，完全不補。
- resolv.conf 加 `options ndots:2` 會改變門檻：`web.lab` 只有 1 個點，變成先試 `web.lab.lab`，才照原樣查（模擬器的「options ndots:2」範例有真機封包）。
- /etc/hosts 只比對**一字不差**的名字，不套 search。

下面的模擬器照 glibc 的規則與實驗室 DNS 伺服器的實際反應來算。改 /etc/hosts、resolv.conf 或名字，按 `getent hosts` 或 `dig +short`，先猜結果，再一關一關看名字在哪裡被決定。範例都在實驗室跑過，揭曉時附真機輸出（`watch53` 是一邊跑指令、一邊用 tcpdump 錄 DNS 封包的小腳本，內容在[下面](#為什麼-dns-服務停了有時立刻有時乾等-5-秒)）。

<ac-widget src="./widgets/resolve-sim.js" height="640" title="解析順序模擬器：nsswitch → /etc/hosts → search → DNS">

模擬器的規則與真機結果：`getent hosts web` 會先查 /etc/hosts 有沒有一字不差的 `web`，沒有就照 search 補成 `web.lab` 問 DNS，得到 192.168.88.20。/etc/hosts 寫 `192.168.88.99 web` 時，`getent hosts web` 拿到 .99，`getent hosts web.lab` 卻照樣問 DNS 拿到 .20。resolv.conf 沒有 search 時，`getent hosts web` 只會問 `web.`，被伺服器拒絕，結束碼 2。search 寫成 `example.com lab` 時，`web.example.com` 被拒絕後 glibc 放棄剩下的網域，`web.lab` 根本沒問到，一樣失敗。

</ac-widget>

<ac-reveal prompt="VPN 連上之後，resolv.conf 的 search 從 `lab` 變成 `example.com lab`。`getent hosts web` 還找得到 `web.lab` 嗎？">

找不到。glibc 先試 `web.example.com`，實驗室的 DNS 伺服器只管 `.lab`，回答 **Refused**。Refused 不是「沒有這個名字」（NXDOMAIN），glibc 把它當成錯誤，放棄剩下的 search 網域，只再照原樣試一次 `web.`（一樣被拒），所以 `web.lab` 從頭到尾沒被問過：

<ac-run src="./runs/search.json" step="9-10" focus='["web.example.com", "== 結束碼 2"]'></ac-run>

如果第一個網域回的是 NXDOMAIN，glibc 就會繼續試 `web.lab`。同一份設定在別的 DNS 伺服器上可能正常，這種「換了網路，短名字就壞掉」的問題，看 tcpdump 裡實際問了哪些名字最快。

</ac-reveal>

<ac-quiz id="dns-search-quiz" title="search 與 /etc/hosts">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "/etc/hosts 有 `192.168.88.99 web`，resolv.conf 有 `search lab`。`getent hosts web.lab` 會拿到什麼？", "options": ["192.168.88.99，因為 web 補上 lab 就是 web.lab", "192.168.88.20，/etc/hosts 只比對一字不差的名字，web.lab 要去問 DNS", "什麼都沒有，結束碼 2"], "answer": 1, "explain": "search 補全只發生在問 DNS 的那一段。實驗室實跑：`getent hosts web` 拿到 `192.168.88.99   web`，`getent hosts web.lab` 拿到 `192.168.88.20   web.lab`。"},
  {"type": "order", "q": "resolv.conf 是 `search lab`。`getent hosts wbe.lab`（打錯字）會依序問 DNS 哪些名字？", "items": ["`wbe.lab.`（有 1 個點，先照原樣）", "`wbe.lab.lab.`（補上 search）", "兩個都 NXDOMAIN：沒有輸出、結束碼 2"], "explain": "點數 ≥ ndots（預設 1）時先照原樣查，查不到才補 search。兩個都是明確的 NXDOMAIN，所以很快（實測 60 ms）就結束。"},
  {"type": "single", "q": "想確定只查 `web.lab`、不要被任何 search 網域干擾，名字該怎麼寫？", "options": ["`web`", "`web.lab`", "`web.lab.`（結尾加點）"], "answer": 2, "explain": "結尾的點表示絕對名稱，glibc 不會再補 search。實跑 `getent hosts web.lab.` 只問了 `web.lab.` 一個名字。"}
]}
</script>
</ac-quiz>

## 讀懂 dig 的輸出

<ac-run src="./runs/dig.json" step="3" max-lines="0"></ac-run>

從上往下看這五個地方：

- **`status:`** 是 `NOERROR`——查詢成功。名字不存在是 `NXDOMAIN`，伺服器出錯是 `SERVFAIL`。
- **`flags:` 裡的 `aa`**——權威回答：這台伺服器自己就管這個網域，不是轉問來的。
- **`ANSWER SECTION`** 的 `web.lab. 0 IN A 192.168.88.20`——依序是名字、TTL（可快取幾秒）、類別、紀錄類型、值。
- **`SERVER:`** 的 `192.168.77.254#53 … (UDP)`——**是哪台伺服器回答的**，確認問對了地方。
- **`Query time:`** 的 `0 msec`——查詢花了多久。

TTL 是 0，是因為 dnsmasq 對 hosts 檔裡的紀錄預設不讓人快取。正式環境的紀錄通常是幾分鐘到幾小時，改了 DNS 之後「有些人看得到、有些人看不到」，多半就是舊答案還在快取裡。

其他常用寫法：

<ac-run src="./runs/dig.json" step="4-8"></ac-run>

`-x` 是反查（IP 換名字）。`dig +short web` 什麼都沒印，因為 dig 真的去問了一個叫 `web.` 的名字；加 `+search` 才會照 resolv.conf 的 `search lab` 補成 `web.lab`。getent 則一律套用 search。

## 四種 DNS 故障

<ac-terminal src="./runs/faults.json" rows="14">
</ac-terminal>

四種故障，curl 與 dig 各說了什麼：

- **名字打錯**：curl 立刻 `(6) Could not resolve host`；dig 說 `status: NXDOMAIN`。伺服器明確回答「沒有這個名字」，檢查拼字與 DNS 紀錄。
- **DNS 服務停了**：curl 等 5 秒 `(28) Resolving timed out`；dig 立刻 `connection refused` ×3。伺服器那台機器在、53 埠沒人聽，到伺服器上 `ss -ulnp`。
- **resolv.conf 指錯**：curl 等 5 秒 `(28) Resolving timed out`；dig `timed out` ×3，約 15 秒。`dig @正確的伺服器 名字` 有答案，就是 resolv.conf 寫錯。
- **/etc/hosts 過時**：curl `(7) … after 3053 ms`；dig 一切正常。用 `getent hosts 名字` 與 `grep 名字 /etc/hosts` 確認。

## 為什麼 DNS 服務停了，有時立刻、有時乾等 5 秒

第二種故障有個怪地方：dig 立刻就說 53 埠拒絕連線，curl 卻等滿 5 秒才放棄；上面 playground 裡的耗時更是忽快忽慢。直接問不出原因，所以在 client 上一邊錄封包一邊跑（`watch53` 是錄製用的小腳本，第 2 步印出了它的內容），router 上再看核心的 ICMP 計數器：

<ac-run src="./runs/dns-stopped.json" step="1-2"></ac-run>

先猜三個工具各花多久，再照真實時間播放：

<ac-widget src="./widgets/dns-race.js" height="620" title="DNS 服務停了：dig、getent、curl 各等了多久">

真機結果（每個工具之間隔 8 秒）：`dig +short web.lab` 送 3 個查詢、收到 3 個 ICMP「port unreachable」，29 ms 結束；`getent hosts web.lab` 送 8 個查詢，第 7 個沒有收到 ICMP，等了 5 秒才重送，5010 ms 結束；`curl` 送 8 個查詢，最後 2 個沒有回音，5016 ms 時 curl 自己的 5 秒上限先到。router 的 `IcmpOutRateLimitHost` 計數器分別是 0、1、2。

</ac-widget>

把封包和計數器對起來，原因有三層。

**第一層，伺服器端：拒絕要靠 ICMP，而 ICMP 有限速。** 53 埠沒人聽時，router 的核心回 ICMP「port unreachable」。但 Linux 對同一台主機的這類 ICMP 有限速（`net.ipv4.icmp_ratelimit`，預設約每秒 1 個、可以先累積幾個）：實測一口氣最多回 6 個，之後的查詢**什麼都收不到**。router 上的 `IcmpOutRateLimitHost` 就是被省略的次數：

<ac-run src="./runs/dns-stopped.json" step="6" focus="IcmpOutRateLimitHost            1"></ac-run>

這個「一口氣 6 個、每秒補 1 個」的額度可以自己算算看。選上一個指令、隔了幾秒、這次的指令，先猜這次要多久，再一個查詢一個查詢看額度怎麼被用掉：

<ac-widget src="./widgets/icmp-bucket.js" height="560" title="ICMP 額度：哪些查詢拿得到「拒絕」">

規則：額度最多 6 個，每個 ICMP 用掉 1 個，每秒補回 1 個；沒有額度的查詢收不到任何回應，工具只能等 5 秒。額度全滿時，dig（3 個查詢）幾毫秒結束；getent hosts web.lab（8 個）第 7 個沒有回音，約 5 秒；curl（8 個）最後 2 個沒有回音，撐到自己的 5 秒上限。先跑 getent hosts web 用掉 4 個、立刻再跑 getent hosts web.lab，只剩 2 個額度，一樣要 5 秒（實測 5.007 秒）。

</ac-widget>

**第二層，用戶端：每個工具送出的查詢數不同。** dig 只問一個名字（最多 3 次）。getent 與 curl 走 glibc：A 與 AAAA 各問、收到拒絕再送一次；名字有點時還會照 search 試 `web.lab.lab`，所以是 8 個。只打 `web` 時，glibc 在 search 清單裡收到拒絕就放棄整個解析，連 `web.` 都不問，只有 4 個：

<ac-run src="./runs/dns-stopped.json" step="12" focus="== 結束碼 2，耗時 6 ms"></ac-run>

**第三層，等的上限不同。** glibc 等一個沒回音的查詢 5 秒；curl 的 `--connect-timeout 5` 把解析也算在內，同樣 5 秒一到就自己放棄，所以印的是 curl 的 `Resolving timed out`。把 curl 的上限放寬到 10 秒，耗時還是約 5 秒，訊息卻換成 glibc 的解析失敗——同樣的 5 秒，誰先到決定了你看到哪一句：

<ac-run src="./runs/dns-stopped.json" step="17" focus='["Could not resolve host", "耗時 5021 ms"]'></ac-run>

上面 playground 的 24 個組合是一個接一個連續跑的，額度常常還沒補回來，所以 `getent hosts web` 51 ms、`getent hosts web.lab` 卻 5054 ms。緊接著上面那個 `getent hosts web` 再量一次 `web.lab`，就重現了：

<ac-run src="./runs/dns-stopped.json" step="13-14" focus='["real\t0m5.007s", "timed out"]'></ac-run>

`dig` 這次也先等了 5 秒（第一次嘗試 `timed out`），後兩次才拿到 `connection refused`——playground 裡 `dig +short web` 混著兩種訊息，就是這個原因。

<ac-quiz id="dns-icmp-quiz" title="ICMP 限速與逾時">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "DNS 服務停了。`dig web.lab` 29 ms 就印出 3 行 `connection refused`，`curl --connect-timeout 5 http://web.lab/` 卻 5 秒後才 `Resolving timed out`。最能解釋的是？", "options": ["curl 用的 DNS 伺服器和 dig 不同", "curl 送出的查詢比較多，超過 router 一口氣肯回的 ICMP 數量，沒回音的查詢只能等", "curl 不認得 ICMP port unreachable", "dig 有快取"], "answer": 1, "explain": "實測 dig 送 3 個查詢、收到 3 個 ICMP；curl 送 8 個，只收到 6 個，router 的 `IcmpOutRateLimitHost` 加了 2。沒收到 ICMP 的查詢，對 glibc 來說和逾時一樣。"},
  {"type": "single", "q": "同樣的故障、額度全滿，把 curl 改成 `--connect-timeout 10`。實驗室實跑的結果是？", "options": ["一樣約 5 秒結束，但訊息變成 `(6) Could not resolve host`", "等滿 10 秒，`Resolving timed out after 10000 milliseconds`", "立刻結束", "解析成功"], "answer": 0, "explain": "沒回音的查詢讓 glibc 等滿自己的 5 秒，然後回報解析失敗；這次 glibc 比 curl 的 10 秒上限先到，所以訊息是 `(6) Could not resolve host`，耗時 5021 ms（dns-stopped 紀錄第 17 步）。同樣的 5 秒，誰先到決定了訊息。"},
  {"type": "single", "q": "為什麼連續跑好幾次 `getent hosts web.lab`，耗時會從幾毫秒變成 5 秒、甚至 10 秒？", "options": ["dnsmasq 越跑越慢", "router 的 ICMP 額度被前面的指令用掉，還沒補回來", "client 的 ARP 快取過期", "glibc 會越等越久"], "answer": 1, "explain": "額度每秒只補 1 個。前一個指令用掉的額度沒補滿，下一個指令就有更多查詢收不到 ICMP，每一個都多等 5 秒。"}
]}
</script>
</ac-quiz>

<ac-callout type="key" title="這些耗時要怎麼用">

5 秒、6 個這些數字是**這個實驗室這次實測**的結果，換一台機器、換一版 glibc 或核心都可能不同，不要背。要記的是方法：同一個故障，**經過 glibc 的工具（curl、getent、瀏覽器）會把「拒絕」包裝成等待或逾時**；懷疑 DNS 時，用 `dig` 直接問伺服器，`connection refused`、`timed out`、`NXDOMAIN` 才是伺服器那一端的真實狀況。

</ac-callout>

<ac-callout type="pitfall" title="dig 說沒問題，程式卻連錯地方">

第四種故障最難抓：curl 的錯誤（3 秒後連不上）看起來像網路問題，`dig web.lab` 又回答了正確的 192.168.88.20，很容易就去查路由和防火牆了。真正的原因是 /etc/hosts 裡一行過時的紀錄，它比 DNS 優先，而 dig 根本不看它。**要知道程式實際拿到哪個 IP，用 `getent hosts`**；或看 `curl -v` 的 `Trying` 那一行、`ping` 第一行括號裡的位址。

</ac-callout>

<ac-compare>
<ac-pane label="`dig`">

直接對 DNS 伺服器發查詢，印出完整的回答（狀態碼、TTL、是哪台伺服器回的）。不看 /etc/hosts、預設不套 search。

**用來問：DNS 伺服器怎麼回答？**

</ac-pane>
<ac-pane label="`getent hosts`">

走 nsswitch，和 curl、瀏覽器、大部分程式同一條路：先 /etc/hosts、再 DNS，會套 search。找不到時什麼都不印，只有結束碼 2。

**用來問：程式實際拿到哪個 IP？**

</ac-pane>
</ac-compare>

<ac-callout type="note" title="你的機器上可能多一層 systemd-resolved">

很多桌面版與雲端的 Linux 會跑 systemd-resolved：`/etc/resolv.conf` 裡寫的是 `nameserver 127.0.0.53`，那是本機的轉送程式，真正的上游伺服器要用 `resolvectl status` 看。實驗室的容器沒有這一層，resolv.conf 直接指向 router。

</ac-callout>

## 小測驗

<ac-quiz id="dns-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "`dig web.lab` 回答 192.168.88.20，但 `curl http://web.lab/` 連到了 192.168.88.99。最可能的原因是？", "options": ["DNS 伺服器的快取過期", "/etc/hosts 裡有一行 `192.168.88.99 web.lab`", "curl 有 bug", "路由表錯誤"], "answer": 1, "explain": "nsswitch 先查 /etc/hosts，而 dig 不看它。用 `getent hosts web.lab` 就能看到程式實際拿到的 192.168.88.99。"},
  {"type": "match", "q": "把 dig 的結果配對到原因：", "pairs": [["`status: NXDOMAIN`", "名字不存在（例如打錯字）"], ["`communications error … connection refused`", "伺服器那台在，但 53 埠沒有程式在聽"], ["`communications error … timed out`", "問的位址沒有任何回應"]], "explain": "NXDOMAIN 是伺服器給的明確答案；refused 表示有機器、沒服務；timed out 表示什麼都沒回來。"},
  {"type": "single", "q": "resolv.conf 有 `search lab`。為什麼 `dig +short web` 沒有輸出，`getent hosts web` 卻找得到？", "options": ["dig 預設不套用 search，真的去查了 `web.`", "dig 不讀 resolv.conf", "getent 會自動猜網域", "`web` 不是合法名稱"], "answer": 0, "explain": "dig 要加 `+search` 才會補上搜尋網域；getent 走 C 函式庫，一律套用。"},
  {"type": "fill", "q": "想跳過 resolv.conf、直接問 192.168.77.254 這台 DNS 伺服器：`dig ___192.168.77.254 web.lab`", "answer": ["@"], "explain": "`dig @伺服器 名字`。用來確認「伺服器本身好不好」與「resolv.conf 有沒有寫錯」。"},
  {"type": "single", "q": "`getent hosts wbe.lab` 什麼都沒印，花了 60 ms。這代表什麼？", "options": ["解析成功，只是沒有輸出", "很快得到「沒有這個名字」的答案", "DNS 伺服器沒有回應", "網卡沒開"], "answer": 1, "explain": "getent 失敗時只回結束碼 2、不印訊息。60 ms 就結束，表示很快拿到了否定的答案；如果是等到逾時，會花好幾秒。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="dns-practice" title="在自己的實驗室做一次">

- [ ] `docker exec client dig web.lab`：`status` 應該是 `NOERROR`、`SERVER` 是 `192.168.77.254#53`
- [ ] `docker exec client dig +short web` 應該沒有輸出；`dig +short +search web` 應該是 `192.168.88.20`
- [ ] `docker exec client sh -c "echo '192.168.88.99 web.lab' >> /etc/hosts"`，再分別執行 `dig +short web.lab` 與 `getent hosts web.lab`，兩者應該不同
- [ ] 把剛剛那一行刪掉：`docker exec client sh -c "grep -v 192.168.88.99 /etc/hosts > /tmp/h && cat /tmp/h > /etc/hosts"`（Docker 管理的 /etc/hosts 不能用 `sed -i` 直接改）
- [ ] `docker exec router sh -c 'kill $(pidof dnsmasq)'`，在 client 上 `dig web.lab` 應該看到 `connection refused`
- [ ] 量量看：`docker exec client bash -c 'time getent hosts web.lab; echo "結束碼 $?"'` 連跑兩三次。結束碼都是 2，耗時應該有時幾毫秒、有時約 5 秒（看 router 的 ICMP 額度還剩多少）；再跑一次 `dig web.lab` 比較
- [ ] 把 dnsmasq 開回來：`docker exec router dnsmasq --no-resolv --no-hosts --addn-hosts=/etc/lab.hosts --local=/lab/ --domain=lab --listen-address=192.168.77.254 --bind-interfaces`，`docker exec client dig +short web.lab` 應該又是 `192.168.88.20`

</ac-checklist>

## 小結

- 一般程式照 nsswitch 的順序解析：先 /etc/hosts，再問 resolv.conf 的 DNS 伺服器；dig 只問 DNS 伺服器。
- dig 的 `status` 與 `SERVER` 告訴你「誰回答了什麼」：NXDOMAIN（沒這個名字）、refused（沒服務）、timed out（沒回應）是三種不同的故障。
- 程式實際拿到哪個 IP，用 `getent hosts` 看；dig 正確不代表程式正確。

下一個單元：名字解析好了、連線建立了，[HTTP 回了什麼](../http-curl/)。
