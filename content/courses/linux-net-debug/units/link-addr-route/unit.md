---
title: 介面、位址與路由：封包出得去、回得來嗎
summary: 用 ip link、ip addr、ip route、ip neigh 確認最底下兩層：網卡有沒有開、位址對不對、封包交給誰、對方回不回得來。
duration: 20
objectives:
  - 讀懂 `ip -br link`、`ip addr` 的狀態與旗標
  - 用 `ip route get` 問核心「去這個 IP 走哪條路」，理解最長前綴比對
  - 用 `ip neigh` 判斷閘道的 MAC 有沒有問到
  - 分辨「去不了」與「回不來」，知道要到對方機器上查回程路由
prereqs:
  - 讀過[除錯的地圖](../debug-map/)，知道實驗室的三台機器與兩個網段
---

上一個單元的練習最後一步：把 client 的網卡關掉再打開，網卡明明回到 `UP` 了，curl 卻還是連不上 web。問題不在網卡，而在**路由表**——網卡關掉的那一刻，核心把經過它的路由都刪了，打開時只會補回一部分。

這個單元處理最底下兩層：封包出不出得了網卡、要交給誰、對方的回應找不找得到路回來。四個指令就夠：`ip link`、`ip addr`、`ip route`、`ip neigh`。

## 先玩：核心怎麼挑路

每送一個封包，核心都會拿目的地 IP 去比對路由表，挑出**前綴最長**的符合項，決定直接送給對方，還是交給閘道。選一台機器、一個目的地，再切換故障狀態，看結果怎麼變。路由表取自實驗室的真機輸出；有錄到的組合，會附上真機 `ip route get` 的結果對照。

<ac-widget src="./widgets/route-lookup.js" height="620" title="路由查詢模擬器">

client 的路由表只有兩行：`default via 192.168.77.254 dev eth0` 與 `192.168.77.0/24 dev eth0 … src 192.168.77.10`。要去 192.168.88.20 時，只有 `default`（/0）符合，所以交給閘道 192.168.77.254；要去 192.168.77.254 時，/24 與 /0 都符合，/24 比較長，所以直接從 eth0 送出。預設路由不見時，去 192.168.88.20 沒有任何路由符合，核心回 `Network is unreachable`。

</ac-widget>

## 介面：網卡有沒有開

先看最底層。`-br`（brief）讓每張網卡只佔一行；要看細節時不加：

<ac-run src="./runs/link.json" step="1-3"></ac-run>

| 看哪裡 | 意思 |
|---|---|
| `UP`（狀態欄、或 `<…>` 裡的旗標） | 管理上是開的（`ip link set eth0 up`） |
| `LOWER_UP` | 實體層有連上：網路線接著、或虛擬網卡的另一端存在。只有 `UP` 沒有 `LOWER_UP`，通常是線沒接 |
| `mtu 1500` | 一個封包最大 1500 位元組 |
| `link/ether 22:de:fa:bc:d1:ae` | 這張網卡的 MAC 位址 |
| `inet 192.168.77.10/24` | IPv4 位址與前綴長度：前 24 位元是網段 192.168.77.0 |

`eth0@if413` 的 `@if413` 表示這是一對虛擬網卡（veth）的一端，另一端在主機上——容器的網卡都是這樣接出去的。實體機器上不會有這個後綴。

## 把網卡關掉，再打開

<ac-terminal src="./runs/link.json" step="4-13" rows="14">
</ac-terminal>

依序看下來：

- 關掉之後 `ip -br link` 顯示 `DOWN`，旗標裡的 `UP` 不見了。
- 位址還在，但 `ip route` **一行都沒有**：核心把經過 eth0 的路由全部移除。連同網段的 router 都 ping 不到，錯誤是 `Network is unreachable`——連送都沒送。
- 打開之後，只有核心自動產生的直連網段路由（`proto kernel`）回來了，**預設路由沒有回來**。
- 於是 curl 解析得到 `web.lab`（DNS 伺服器在同網段，走直連路由），連 web 卻在 0 ms 失敗；`ip route get` 一問就知道：`Network is unreachable`。

<ac-callout type="pitfall" title="「0 ms 就失敗」不一定是對方拒絕">

這裡 curl 印的是 `Failed to connect to web.lab port 80 after 0 ms: Couldn't connect to server`，和「web 的服務沒開」**一字不差**。差別要用 `ip route get` 或 `curl -v` 才看得出來：本機沒有路由時，封包根本沒送出去。

</ac-callout>

一般的 Linux 主機上，NetworkManager、systemd-networkd 這類網路管理程式會在網卡重新連上時把預設路由補回來；但手動用 `ip` 設定的路由、容器裡的路由、或管理程式本身設定有錯時，就要自己 `ip route add default via …`。

## 路由表怎麼讀

<ac-run src="./runs/route.json" step="1-3"></ac-run>

client 的路由表只有兩行：

- `192.168.77.0/24 dev eth0 proto kernel scope link src 192.168.77.10`：直連網段。目的地在 192.168.77.0～255 之間，就直接從 eth0 送出。`proto kernel` 表示這行是設定位址時核心自動加的。
- `default via 192.168.77.254 dev eth0`：其他所有目的地，交給閘道 192.168.77.254。`default` 等於 `0.0.0.0/0`，前綴長度 0，什麼位址都符合。

兩行都符合時（例如去 192.168.77.254），**前綴長的優先**——`/24` 勝過 `/0`。與其自己心算，不如直接問核心：`ip route get <IP>` 印出的就是核心真的會用的那一條。輸出裡有 `via` 表示交給閘道，沒有 `via` 表示直接送。

router 與 web 的路由表：

<ac-run src="./runs/route.json" step="6-9"></ac-run>

router 有兩張網卡、兩個直連網段，所以去 web 不必再經過誰；它自己的預設路由指向 Docker 主機（192.168.88.1），跟這門課的實驗無關。web 的預設路由指回 router——**這條就是 web 回應 client 時要走的回程路**。

## 鄰居表：閘道的 MAC 問到了沒

路由表只決定「交給誰」。真的要把封包送上網路線，還要知道對方的 MAC 位址，這是 ARP 的工作，結果記在鄰居表：

<ac-run src="./runs/route.json" step="4-5"></ac-run>

client ping 的是 web，但鄰居表裡只有 router（192.168.77.254）。因為 web 不在同一個網段，client 只需要把封包交給閘道：**目的 MAC 填 router 的，目的 IP 仍是 web 的**。

<ac-flow title="ARP：先問到 MAC，封包才送得出去">
<script type="application/json">
{
  "actors": [
    { "id": "c", "label": "client .77.10" },
    { "id": "r", "label": "router .77.254" },
    { "id": "g", "label": ".77.253（沒有機器）" }
  ],
  "messages": [
    { "from": "c", "to": "r", "label": "ARP：誰是 .77.254？", "note": "client 查路由表，決定交給閘道 192.168.77.254；鄰居表裡還沒有它的 MAC，於是在網段上廣播 ARP 請求。" },
    { "from": "r", "to": "c", "label": "我是，MAC a6:b4:fe:68:d0:03", "kind": "res", "note": "router 回答自己的 MAC。client 把它記進鄰居表，狀態 `REACHABLE`。" },
    { "from": "c", "to": "r", "label": "IP 封包 → 192.168.88.20", "note": "封包的目的 MAC 是 router，目的 IP 是 web。router 收下後再查自己的路由表，從 eth1 送給 web。" },
    { "from": "c", "to": "g", "label": "閘道改成 .77.253 之後", "kind": "note", "note": "現在把預設閘道寫錯，指向一個沒有機器的位址。" },
    { "from": "c", "to": "g", "label": "ARP：誰是 .77.253？", "note": "一樣先廣播 ARP 請求。" },
    { "from": "c", "to": "g", "label": "（約每秒再問一次）", "note": "沒有人回答。client 會重問幾次，同時把要送的封包先排著等。" },
    { "from": "c", "label": "鄰居狀態 FAILED，丟掉封包", "kind": "err", "note": "問了約 3 秒沒有回應，鄰居表記成 `FAILED`，排著的封包全部丟掉。這就是上個單元 curl 等了 3071 ms 才失敗的原因。" }
  ]
}
</script>
</ac-flow>

把閘道寫錯，實際跑一次：

<ac-terminal src="./runs/gateway.json" rows="12">
</ac-terminal>

ping web 全部遺失，但沒有任何錯誤訊息。`ip route get` 顯示核心選了 `via 192.168.77.253`，`ip neigh` 則直接說 `192.168.77.253 dev eth0 FAILED`：閘道的 MAC 根本沒問到。同時 router 本身 ping 得通，證明網卡、位址、網段都沒問題，錯的只有閘道那一行。

## 去得了、回不來

最容易漏掉的一種：client 這邊一切正常，問題在**對方的回程路由**。

<ac-terminal src="./runs/return.json" rows="14">
</ac-terminal>

- client 的 ping 全部遺失，同樣沒有錯誤訊息；client 自己的 `ip route get` 完全正常。
- `tracepath` 的第 1 跳 router 有回應，第 2 跳開始 `no reply`：封包大概到了 web 附近，但回不來。
- router 卻 ping 得到 web。
- 到 web 上看：路由表只剩直連網段，`ip route get 192.168.77.10` 回 `Network is unreachable`。

<ac-reveal prompt="web 的預設路由不見了，為什麼 router 還 ping 得到 web，client 卻不行？">

web 回應 router（192.168.88.254）時，目的地在 web 自己的直連網段 192.168.88.0/24 裡，走直連路由就夠了，不需要預設路由。回應 client（192.168.77.10）時，目的地不在任何直連網段，必須靠預設路由交給 router——那一條不見了，回應就送不出去。**路由要兩個方向都對**；從 client 只能看到去程，回程要到對方機器上查。

</ac-reveal>

<ac-callout type="key">

去程查自己：`ip -br link`、`ip route get <對方 IP>`、`ip neigh`。回程查對方：在對方機器上 `ip route get <你的 IP>`。兩邊都 `ip route get` 一次，路由層就確認完了。

</ac-callout>

## 小測驗

<ac-quiz id="link-route-quiz">
<script type="application/json">
{"questions": [
  {"type": "fill", "q": "想問核心「要去 192.168.88.20 會走哪條路」，指令是 `ip ___ get 192.168.88.20`。", "answer": ["route", "r", "ro"], "explain": "`ip route get` 印出的就是核心實際會用的路由。"},
  {"type": "single", "q": "client 的路由表是 `default via 192.168.77.254 dev eth0` 與 `192.168.77.0/24 dev eth0 … src 192.168.77.10`。去 192.168.77.99 時用哪一條？", "options": ["`default`，因為它排在第一行", "`192.168.77.0/24`，因為前綴比較長", "兩條都用", "都不符合"], "answer": 1, "explain": "兩條都符合，前綴 /24 比 /0 長，所以直接從 eth0 送出（ARP 問 192.168.77.99 的 MAC）。順序不影響結果。"},
  {"type": "single", "q": "`ip neigh` 出現 `192.168.77.253 dev eth0 FAILED`，最可能的意思是？", "options": ["192.168.77.253 的服務沒開", "ARP 問不到 192.168.77.253 的 MAC，那個位址沒有機器回應", "DNS 解析失敗", "防火牆擋掉了 80 埠"], "answer": 1, "explain": "鄰居表記錄的是 ARP 結果。FAILED 表示問了沒人回答；如果它是你的閘道，所有往外的封包都送不出去。"},
  {"type": "multi", "q": "把 eth0 關掉再打開（`ip link set eth0 down`、`up`）之後，哪些說法正確？", "options": ["eth0 上的 IP 位址會不見", "直連網段的路由會自動回來", "預設路由會自動回來", "要手動 `ip route add default via 192.168.77.254`"], "answer": [1, 3], "explain": "位址還在；`proto kernel` 的直連路由會自動回來；用 `ip` 手動加的預設路由不會，要自己加回去（實跑紀錄第 9～12 步）。"},
  {"type": "single", "q": "client ping 不到 web，但 client 上 `ip route get 192.168.88.20` 正常、router 也 ping 得到 web。下一步該查什麼？", "options": ["client 的網卡", "在 web 上執行 `ip route get 192.168.77.10`", "client 的 /etc/resolv.conf", "重開 router"], "answer": 1, "explain": "去程與中間站都沒問題，剩下回程：到 web 上看它回 client 的路。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="link-route-practice" title="在自己的實驗室做一次">

- [ ] `docker exec client ip -br addr`：eth0 應該是 `UP`、位址 `192.168.77.10/24`
- [ ] `docker exec client ip route get 192.168.88.20`：應該看到 `via 192.168.77.254 dev eth0`
- [ ] `docker exec client ip route replace default via 192.168.77.253`，再 `docker exec client ping -c 3 -W 1 192.168.88.20`：應該 100% packet loss；接著 `docker exec client ip neigh` 應該看到 `192.168.77.253 … FAILED`
- [ ] 用 `docker exec client ip route replace default via 192.168.77.254` 修好，再 ping 一次應該全部回來
- [ ] `docker exec web ip route del default`，在 client ping web 確認不通；再到 web 上執行 `ip route get 192.168.77.10`，應該看到 `Network is unreachable`
- [ ] 用 `docker exec web ip route add default via 192.168.88.254` 修好

</ac-checklist>

## 小結

- `ip -br link`／`ip -br addr` 看網卡開了沒、位址對不對；網卡關掉時經過它的路由會被移除，打開後預設路由不一定會回來。
- `ip route get <IP>` 直接問核心走哪條路（最長前綴勝出）；`ip neigh` 看下一站的 MAC 問到了沒。
- 路由要兩個方向都對：去程在自己這邊查，回程要到對方機器上查。

下一個單元往上一層：封包到了對方，[有沒有程式在聽、有沒有被防火牆擋](../ports-tcp/)。
