---
title: DNS：名字換成了哪個 IP
summary: 從 /etc/resolv.conf、/etc/hosts 到 dig 與 getent：名稱解析走哪條路、四種常見故障長什麼樣，以及為什麼 dig 說沒問題，程式卻連錯地方。
duration: 20
objectives:
  - 說出一般程式解析名稱的路徑：nsswitch → /etc/hosts → resolv.conf 指定的 DNS 伺服器
  - 讀懂 dig 輸出裡的 `status`、`ANSWER SECTION` 與 `SERVER`
  - 分辨 NXDOMAIN、連線被拒、逾時三種 DNS 失敗
  - 知道 dig 不看 /etc/hosts，要看程式實際拿到什麼得用 `getent hosts`
prereqs:
  - 讀過[連線與埠](../ports-tcp/)
---

`curl: (6) Could not resolve host` 大概是最常見的網路錯誤訊息。DNS 是最常出錯的一層，也是最常被冤枉的一層：第一個單元裡，網卡關掉時 curl 怪罪的就是 DNS。這個單元把名稱解析拆開來看：程式到底去哪裡問、問到什麼，以及四種真的會發生的故障。

## 先玩：同一個名字，兩種工具，四種狀況

`getent hosts` 走的是 curl、瀏覽器這類一般程式解析名稱的同一條路；`dig` 則直接對 DNS 伺服器發查詢。選工具、名字與狀況，看兩者的回答哪裡不一樣。24 種組合全部在 client 上真的跑過。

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

## 讀懂 dig 的輸出

<ac-run src="./runs/dig.json" step="3" max-lines="0"></ac-run>

| 看哪一行 | 這裡的值 | 意思 |
|---|---|---|
| `status:` | `NOERROR` | 查詢成功。名字不存在是 `NXDOMAIN`，伺服器出錯是 `SERVFAIL` |
| `flags:` 裡的 `aa` | 有 | 權威回答：這台伺服器自己就管這個網域，不是轉問來的 |
| `ANSWER SECTION` | `web.lab. 0 IN A 192.168.88.20` | 名字、TTL（可快取幾秒）、類別、紀錄類型、值 |
| `SERVER:` | `192.168.77.254#53 … (UDP)` | **是哪台伺服器回答的**——確認問對了地方 |
| `Query time:` | `0 msec` | 查詢花了多久 |

TTL 是 0，是因為 dnsmasq 對 hosts 檔裡的紀錄預設不讓人快取。正式環境的紀錄通常是幾分鐘到幾小時，改了 DNS 之後「有些人看得到、有些人看不到」，多半就是舊答案還在快取裡。

其他常用寫法：

<ac-run src="./runs/dig.json" step="4-8"></ac-run>

`-x` 是反查（IP 換名字）。`dig +short web` 什麼都沒印，因為 dig 真的去問了一個叫 `web.` 的名字；加 `+search` 才會照 resolv.conf 的 `search lab` 補成 `web.lab`。getent 則一律套用 search。

## 四種 DNS 故障

<ac-terminal src="./runs/faults.json" rows="14">
</ac-terminal>

| 故障 | curl | dig | 怎麼確認 |
|---|---|---|---|
| 名字打錯 | `(6) Could not resolve host`，立刻 | `status: NXDOMAIN` | 伺服器明確回答「沒有這個名字」：檢查拼字與 DNS 紀錄 |
| DNS 服務停了 | `(28) Resolving timed out`，5 秒 | `connection refused` ×3，立刻 | 伺服器那台機器在，53 埠沒人聽：到伺服器上 `ss -ulnp` |
| resolv.conf 指錯 | `(28) Resolving timed out`，5 秒 | `timed out` ×3，約 15 秒 | `dig @正確的伺服器 名字` 有答案，就是 resolv.conf 寫錯 |
| /etc/hosts 過時 | `(7) … after 3053 ms` | 一切正常 | `getent hosts 名字` 與 `grep 名字 /etc/hosts` |

注意第二列：同一個「DNS 服務停了」，curl 一直等到逾時，dig 卻立刻說 53 埠拒絕連線。不同工具對同一個故障的描述不同，所以懷疑 DNS 時，**用 dig 直接問伺服器**，才看得到伺服器那一端的真實狀況。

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
- [ ] `docker exec router sh -c 'kill $(pidof dnsmasq)'`，在 client 上 `dig web.lab` 應該看到 `connection refused`；最後用 `lab-up.sh` 裡啟動 dnsmasq 的那一行把它開回來

</ac-checklist>

## 小結

- 一般程式照 nsswitch 的順序解析：先 /etc/hosts，再問 resolv.conf 的 DNS 伺服器；dig 只問 DNS 伺服器。
- dig 的 `status` 與 `SERVER` 告訴你「誰回答了什麼」：NXDOMAIN（沒這個名字）、refused（沒服務）、timed out（沒回應）是三種不同的故障。
- 程式實際拿到哪個 IP，用 `getent hosts` 看；dig 正確不代表程式正確。

下一個單元：名字解析好了、連線建立了，[HTTP 回了什麼](../http-curl/)。
