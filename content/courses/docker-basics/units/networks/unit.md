---
title: 自訂網路：讓容器用名字互相連線
summary: 預設 bridge 網路上的容器叫不出彼此的名字；建一個自訂網路，Docker 的內建 DNS 就會把容器名稱解析成 IP。容器之間連線不需要 -p，不同網路預設互相隔離。
duration: 18
objectives:
  - 說出預設 bridge 網路和自訂網路的差別：自訂網路有內建 DNS，可以用容器名稱連線
  - 會用 `docker network create`、`--network`、`docker network connect` 讓容器用名字互連
  - 知道容器之間連線不需要 `-p`，而不同網路之間預設隔離
  - 從錯誤訊息分辨「名字查不到」「封包到不了」「連線被拒絕」，避開 localhost 與只聽 127.0.0.1 兩個坑
prereqs:
  - 讀過 [docker run 的常用參數](../docker-run/)，知道 `-p 主機埠:容器埠` 讓主機連進容器
---

你把網站拆成兩個容器：`app` 跑應用程式，`db` 跑 Redis 資料庫。在自己電腦上開發時，設定檔寫的是 `localhost:6379`，搬進容器後連不到；改成資料庫容器的名字 `db`，還是連不到。

兩個容器在同一台電腦上，為什麼找不到彼此？先看第二種寫法在真機上的結果：開一個 Redis 容器 `db`，再從另一個容器用名字 `db` 連它。

## 用名字叫 db，叫不到

<ac-terminal src="./runs/default-bridge.json" rows="12">
</ac-terminal>

第 2 步的錯誤是 `Could not connect to Redis at db:6379: Name does not resolve`：不是 Redis 沒開，而是**名字 `db` 換不成 IP**，連線根本還沒開始。第 3 步用 `docker inspect` 查出 db 的 IP 是 `172.17.0.4`，第 4 步改用 IP 連，馬上得到 `PONG`。

兩個容器都沒寫 `--network`，所以都接在 Docker 內建的<ac-term>預設 bridge 網路</ac-term>上。在這個網路上，容器之間**用 IP 連得到，但叫不出名字**：Docker 不替它們做名稱解析。

<ac-reveal prompt="用 IP 連得到。那把 `172.17.0.4` 寫進 app 的設定檔，問題就解決了嗎？">

不行。IP 是容器**啟動時**才分配的：db 重建、重開機後啟動順序不同、網路上多了別的容器，IP 都可能換掉。錄製時 db 拿到 `172.17.0.4`，在你的電腦上同樣的指令很可能是別的號碼（沒有其他容器時，第一個容器通常拿到 `172.17.0.2`）。設定檔裡要寫的是**不會變的名字**，這正是自訂網路要解決的事。

</ac-reveal>

## 自訂網路：容器名稱就是主機名稱

`docker network create` 建一個<ac-term>自訂網路</ac-term>（user-defined network），開容器時用 `--network` 接上去。同一個自訂網路上的容器，可以直接用**容器名稱**找到彼此：

<ac-terminal src="./runs/custom.json" step="1-7" rows="14">
</ac-terminal>

- 第 1 步建立 `app-net`，印出的長字串是網路的 ID。第 2 步列出網路：`app-net` 的 driver 是 `bridge`，和預設網路是同一種技術，差別在下面要講的名稱解析。
- 第 3、4 步：`db` 和 `app` 都加了 `--network app-net`。`app` 用 redis 映像只是為了有 `redis-cli` 可用，`sleep infinity` 讓它一直開著。
- 第 5 步用名字 `db` 連，得到 `PONG`；第 6、7 步把計數器 `visits` 加到 `2`。這個值存在 db 容器裡，後面還會用到。

<ac-callout type="note" title="錄製環境和你的電腦不同的地方" collapsed>

- 錄製工具會替容器名稱加上前綴。為了讓名字對得上，自訂網路上的 `db`、`app`、`db2` 錄製時另外加了 `--network-alias <同名>`（例如 `--network-alias db`）。紀錄顯示的是你會打的指令，在你自己的電腦上**不用加**。
- `docker network ls` 只列出這門課建立的網路；你的電腦上還會看到 Docker 內建的 `bridge`、`host`、`none`。
- 你的電腦上，容器的 IP 和自訂網路的網段不一定和紀錄相同（紀錄裡 app-net 是 `172.23.0.0/16`）。
- 後面「跨網路用名字找 db」等了約 20 秒才回 `Try again`，是錄製主機把查詢轉給外部 DNS 時的情況。你的電腦上等待時間和訊息可能不同（例如很快就回 `Name does not resolve`），但一樣是查不到。

</ac-callout>

### 網路、容器、連線的關係

點圖上的節點看說明，或按「下一步」照順序走一次：

<ac-diagram title="app-net 上的 app 與 db">
<script type="application/json">
{
  "layout": "lr",
  "nodes": [
    { "id": "app", "label": "app", "sub": "172.23.0.3", "kind": "client", "detail": "應用程式容器，設定裡寫的是 `db:6379`：只知道名字，不知道 IP。" },
    { "id": "dns", "label": "內建 DNS", "sub": "127.0.0.11", "kind": "server", "detail": "Docker 在自訂網路上提供的 DNS。它知道 app-net 上有哪些容器，只回答這些名字。" },
    { "id": "net", "label": "app-net", "sub": "172.23.0.0/16", "kind": "net", "detail": "`docker network create app-net` 建立的自訂網路，像一台虛擬交換器。接上的容器各拿到一個 IP。" },
    { "id": "db", "label": "db", "sub": "Redis・172.23.0.2", "kind": "db", "detail": "Redis 聽容器的 6379 埠。沒有用 `-p` 發布，別的電腦連不到它；同一個網路上的容器直接連得到。" }
  ],
  "edges": [
    { "from": "app", "to": "dns", "label": "查名字", "dashed": true },
    { "from": "app", "to": "net", "label": "連線" },
    { "from": "net", "to": "db", "label": "送達" }
  ],
  "steps": [
    { "title": "建立網路", "text": "`docker network create app-net`：Docker 建一個虛擬交換器，配一個網段 `172.23.0.0/16`。", "nodes": ["net"] },
    { "title": "db 接上", "text": "`docker run -d --name db --network app-net redis:8-alpine`：db 接上 app-net，拿到 `172.23.0.2`，名字 `db` 也在這個網路上查得到了。", "nodes": ["net", "db"], "edges": ["net->db"] },
    { "title": "app 接上", "text": "app 也用 `--network app-net` 接上，拿到 `172.23.0.3`。", "nodes": ["app", "net"], "edges": ["app->net"] },
    { "title": "問名字", "text": "app 要連 `db`，先問內建 DNS（`127.0.0.11`）：答案是 `172.23.0.2`。", "nodes": ["app", "dns"], "edges": ["app->dns"] },
    { "title": "直接連線", "text": "app 連 `172.23.0.2:6379`，封包經 app-net 直接送到 db，回來 `PONG`。過程不經過主機的埠，所以不需要 `-p`。", "nodes": ["app", "net", "db"], "edges": ["app->net", "net->db"] }
  ]
}
</script>
</ac-diagram>

### 名字是誰解析的

<ac-run src="./runs/custom.json" step="8-10"></ac-run>

第 8 步 `ping -c 2 db` 的第一行 `PING db (172.23.0.2)` 顯示 `db` 被換成 `172.23.0.2`，兩個封包都有回應（`0% packet loss`）。第 9 步 `docker network inspect` 列出網路上的容器：`db  172.23.0.2/16`、`app  172.23.0.3/16`。第 10 步看 app 的 DNS 設定：`nameserver 127.0.0.11`——這是 Docker 的<ac-term>內建 DNS</ac-term>（embedded DNS），接在自訂網路上的容器都會用它查名字。

一次連線的完整過程，按「下一步」逐則看：

<ac-flow title="app 用名字 db 連線時發生的事">
<script type="application/json">
{
  "actors": [
    { "id": "app", "label": "app" },
    { "id": "dns", "label": "內建 DNS" },
    { "id": "db", "label": "db" }
  ],
  "messages": [
    { "from": "app", "label": "要連 db", "note": "app 執行 `redis-cli -h db ping`。程式只知道名字 `db`，要先換成 IP 才能連線。" },
    { "from": "app", "to": "dns", "label": "db 的 IP 是？", "note": "容器的 `/etc/resolv.conf` 寫著 `nameserver 127.0.0.11`（第 10 步），查詢送給位址 `127.0.0.11` 的 Docker 內建 DNS。" },
    { "from": "dns", "to": "app", "label": "172.23.0.2", "kind": "res", "note": "內建 DNS 知道 app-net 上有哪些容器，回答 db 的 IP，就是第 8 步的 `PING db (172.23.0.2)`。不在同一個自訂網路上的名字，它答不出來。" },
    { "from": "app", "to": "db", "label": "172.23.0.2:6379", "note": "直接連 db 的**容器埠** 6379，封包在 app-net 裡送達，不經過主機的埠。" },
    { "from": "db", "to": "app", "label": "PONG", "kind": "res", "note": "Redis 回應，就是第 5 步看到的 `PONG`。" }
  ]
}
</script>
</ac-flow>

預設 bridge 網路上的容器不會用 `127.0.0.11`，查名字時問的是主機設定的 DNS 伺服器，它不認得 `db`，於是 `Name does not resolve`。兩種網路整理成一張表：

| | 預設 bridge 網路 | 自訂網路 |
|---|---|---|
| 怎麼接上 | `docker run` 沒寫 `--network` 就在這裡 | `docker network create` 建立，再用 `--network` 或 `docker network connect` 接上 |
| 用名字連 | 不行（`Name does not resolve`） | 可以，內建 DNS 解析容器名稱 |
| 誰在同一個網路 | 所有沒指定網路的容器，不管相不相關 | 只有你接上去的容器 |
| 適合 | 單一容器、臨時測試 | 好幾個容器要互相連線 |

## 容器之間不需要 -p

回頭看 db 的啟動指令：`docker run -d --name db --network app-net redis:8-alpine`，沒有 `-p`。

<ac-run src="./runs/custom.json" step="11"></ac-run>

`docker port db` 什麼都沒印，db 沒有發布任何埠，可是第 5 步 app 照樣連得到。[第 2 單元](../docker-run/)的 `-p 主機埠:容器埠` 是在**主機**上開一個埠、轉進容器，給主機和外面的電腦用；容器之間走 Docker 網路，直接連對方的<ac-term>容器埠</ac-term>。

<ac-compare>
<ac-pane label="容器 → 容器">

兩個容器接在**同一個自訂網路**，連 **容器名稱＋容器埠**：`db:6379`。

不需要 `-p`。資料庫只給同網路的容器用時，不發布埠反而更安全：別的電腦連不到它。

</ac-pane>
<ac-pane label="主機或外面 → 容器">

容器要用 `-p 主機埠:容器埠` 發布，例如 `-p 6380:6379`，再連 **主機的位址＋主機埠**：在主機上就是 `localhost:6380`。

容器名稱 `db` 只有 Docker 網路裡查得到，主機上查不到。

</ac-pane>
</ac-compare>

<ac-reveal prompt="db 改成用 `-p 6380:6379` 啟動。同一個自訂網路上的 app，設定該寫 `db:6380` 還是 `db:6379`？">

`db:6379`。`6380` 是開在**主機**上的埠，只有從主機進來的連線才經過它；db 容器裡的 Redis 一直聽在容器埠 `6379`，`-p` 不會改變它。app 透過 app-net 直接連 db 這個容器，用的永遠是容器埠。

</ac-reveal>

## 不同網路預設互相隔離

再建一個網路 `other-net`，在上面開一個 `stranger` 容器，想像成另一個專案的容器：

<ac-run src="./runs/isolation.json" step="1-2"></ac-run>

<ac-reveal prompt="stranger 在 other-net，db 在 app-net。stranger 用名字 `db` 找得到 db 嗎？直接用 db 的 IP `172.23.0.2` 呢？">

兩種都不行，但失敗的方式不一樣：

<ac-run src="./runs/isolation.json" step="3-4"></ac-run>

- **名字**：內建 DNS 只回答同一個網路上的容器名稱，other-net 上沒有 db。錄製時等了約 20 秒才回 `Try again`（「DNS 暫時查不到」；前面收合的說明提過，這是錄製主機的情況）。
- **IP**：Docker 預設擋掉不同網路之間的封包。`nc` 等滿 `-w 3` 設的 3 秒，回 `Operation timed out`——不是被拒絕，是封包根本到不了。

</ac-reveal>

要讓 stranger 連到 db，用 `docker network connect` 把 stranger 也接上 app-net：

<ac-run src="./runs/isolation.json" step="5-6"></ac-run>

第 5 步沒有輸出就是成功。第 6 步用名字讀到 `2`，正是前面 app 用 `incr` 加上去的值。一個容器可以同時接好幾個網路：stranger 現在有兩張網卡，一張在 other-net、一張在 app-net。要拔掉就用 `docker network disconnect app-net stranger`。

<ac-callout type="key" title="網路就是邊界">

同一個自訂網路上：用名字互通。不同網路之間：名字查不到、IP 也到不了。要互連的容器放進同一個網路；不該互連的（例如別的專案），放在不同網路。

</ac-callout>

## 兩個常見的坑：localhost 與 127.0.0.1

名字查得到、網路也通，還是可能連不到。下面兩個坑的錯誤訊息都是 `Connection refused`。

<ac-callout type="pitfall" title="容器裡的 localhost 是容器自己">

在主機上開發時，資料庫就在同一台機器，設定寫 `localhost:6379` 沒問題。搬進容器後，app 裡的 `localhost` 指的是 **app 容器自己**，而 app 裡沒有跑 Redis：

<ac-run src="./runs/pitfalls.json" step="1"></ac-run>

設定要改成資料庫容器的名字：`db:6379`。

</ac-callout>

<ac-reveal prompt="再開一個 Redis 容器 `db2`，也接在 app-net，但啟動時加了 `--bind 127.0.0.1`。app 用名字 `db2` 連它，會怎樣？">

<ac-run src="./runs/pitfalls.json" step="2-3"></ac-run>

被拒絕。名字查得到、封包也到得了，但 `--bind 127.0.0.1` 讓 Redis 只接受「從 db2 自己」來的連線。在 db2 裡面連就可以：

<ac-run src="./runs/pitfalls.json" step="4"></ac-run>

</ac-reveal>

<ac-callout type="pitfall" title="服務只聽 127.0.0.1">

不少服務的預設值或設定檔範本只聽 `127.0.0.1`：Flask 開發伺服器的 `app.run()`、Redis 設定檔範本裡的 `bind 127.0.0.1`。放進容器後，其他容器和 `-p` 轉進來的連線都會被拒絕。要讓別人連，服務要聽 `0.0.0.0`（所有介面）——[第 4 單元](../dockerfile-cache/)的 `app.py` 寫 `app.run(host="0.0.0.0", port=8000)` 就是這個原因。

</ac-callout>

連不到的時候，先看錯誤訊息停在哪一步：

| 看到的訊息 | 卡在哪裡 | 先檢查 |
|---|---|---|
| `Name does not resolve`、`Try again` | 名字換不成 IP | 兩個容器有沒有共用的自訂網路（`docker network inspect`）？名字拼對了嗎？ |
| `Operation timed out` | 封包到不了 | 兩個容器是不是在不同網路？IP 是不是舊的？ |
| `Connection refused` | 到了，但那個埠沒有程式在聽 | 是不是連到 `localhost`？服務是不是只聽 `127.0.0.1`？埠號對嗎？ |

## 實驗台：自己排排看

把這個單元的規則放在一起。決定四個容器各接在哪些網路上、db2 聽哪個位址，再選「從誰、連到誰、怎麼連」，**先猜結果**，再看答案與對應的真機紀錄。可以先試這幾個：在「都在預設 bridge」用名字連 db；在「自訂網路 app-net」讓 stranger 用 IP 連 db；讓 db2 用 localhost 連 db（PONG 是誰回的？）。最後挑戰三個任務。

<ac-widget src="./widgets/netlab.js" height="980" title="容器網路實驗台">

實驗台無法載入時的文字版。推算規則只有四條：

1. **用名字連**：兩個容器要共用一個**自訂**網路，內建 DNS 才查得到；來源只在預設 bridge 上會 `Name does not resolve`（default-bridge.json 第 2 步），在不同的自訂網路上也查不到（isolation.json 第 3 步）。
2. **用 IP 連**：要共用任一個網路；不同網路之間預設隔離，`Operation timed out`（isolation.json 第 4 步）。
3. **到得了之後**：對方的服務只聽 127.0.0.1，`Connection refused`（pitfalls.json 第 3 步）。
4. **用 localhost**：連到的是自己（pitfalls.json 第 1 步）。

三個挑戰的答案：讓 stranger 用名字連 db，最少只要 `docker network connect app-net stranger`；讓 app 用名字連得到 db、stranger 怎樣都連不到，db 和 app 接上 app-net，並把 db 從預設 bridge 拔掉；讓 app 連得到 db2，要拿掉 db2 的 `--bind 127.0.0.1` 重建，網路不用改。

</ac-widget>

## 小測驗

<ac-quiz id="networks-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "app 和 db 在同一個自訂網路上。app 的設定寫 `localhost:6379` 想連 db，會怎樣？", "options": ["連得到，localhost 會轉到同一個網路上的 db", "`Connection refused`：localhost 是 app 自己，app 裡沒有跑 Redis", "名字查不到：localhost 不在內建 DNS 裡", "等到逾時：封包到不了"], "answer": 1, "explain": "實跑 pitfalls.json 第 1 步：`Could not connect to Redis at localhost:6379: Connection refused`。容器裡的 localhost 是容器自己，設定要改成 `db:6379`。"},
  {"type": "single", "q": "stranger 在 other-net，db 在 app-net（IP `172.23.0.2`）。stranger 直接用 IP 連 db 的 6379，結果是？", "options": ["連得到，用 IP 就不需要名稱解析", "`Connection refused`", "等到逾時：不同網路之間預設隔離，封包到不了", "`Name does not resolve`"], "answer": 2, "explain": "實跑 isolation.json 第 4 步：`Operation timed out`。名稱解析不是唯一的障礙，網路本身就隔開了。要互連就 `docker network connect app-net stranger`。"},
  {"type": "single", "q": "db 只給同一個自訂網路上的 app 使用。db 需要加 `-p 6379:6379` 嗎？", "options": ["需要，否則 app 連不到", "不需要：容器之間走 Docker 網路，直接連容器埠；`-p` 是給主機和外面用的", "需要，而且 app 要改連主機的 6379"], "answer": 1, "explain": "實跑 custom.json 第 11 步 `docker port db` 沒有任何輸出，第 5 步 app 照樣得到 `PONG`。不發布埠，別的電腦就連不到資料庫，更安全。"},
  {"type": "single", "q": "兩個容器都沒寫 `--network`，app 用 `redis-cli -h db` 連不到（`Name does not resolve`）。最好的修法是？", "options": ["用 `docker inspect` 查 db 的 IP，寫進設定檔", "建一個自訂網路，兩個容器都接上去，繼續用名字 `db`", "幫 db 加上 `-p 6379:6379`", "設定改成 `localhost:6379`"], "answer": 1, "explain": "IP 是啟動時分配的，重建後可能改變；`-p` 跟容器之間的名稱解析無關；localhost 是自己。自訂網路有內建 DNS，名字不會變。"},
  {"type": "match", "q": "配對錯誤訊息與最可能的原因：", "pairs": [["`Name does not resolve`", "兩個容器沒有共用的自訂網路，名字查不到"], ["`Operation timed out`", "兩個容器在不同網路，封包到不了"], ["連 `localhost` 得到 `Connection refused`", "localhost 是自己，自己的容器裡沒有這個服務"], ["用名字連到對方，卻 `Connection refused`", "對方的服務只聽 127.0.0.1"]], "explain": "名字查不到、封包到不了、到了卻被拒絕，是連線過程中三個不同的關卡。看訊息就知道該查網路設定，還是查服務本身。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="networks-practice" title="在自己的電腦做一次">

- [ ] `docker network create app-net`，再 `docker network ls`：看到 `app-net`（DRIVER 是 `bridge`），還有內建的 `bridge`、`host`、`none`
- [ ] `docker run -d --name db --network app-net redis:8-alpine`，再 `docker run -d --name app --network app-net redis:8-alpine sleep infinity`；`docker ps` 裡兩個都是 `Up`
- [ ] `docker exec app ping -c 2 db`：第一行是 `PING db (…)`，括號裡是 db 在 app-net 上的 IP（不一定是 `172.23.0.2`）；統計那行是 `2 packets transmitted, 2 packets received, 0% packet loss`
- [ ] `docker exec app redis-cli -h db ping` 得到 `PONG`；`docker exec app redis-cli -h db incr visits` 得到 `1`
- [ ] 對照組：`docker run --rm redis:8-alpine redis-cli -h db ping`（沒寫 `--network`，在預設 bridge 上）應該失敗，訊息是名字查不到（例如 `Name does not resolve`）
- [ ] `docker exec app redis-cli -h localhost ping`：得到 `Connection refused`，因為 localhost 是 app 自己
- [ ] 清理：`docker rm -f db app`，再 `docker network rm app-net`；`docker network ls` 裡不再有 `app-net`

</ac-checklist>

## 小結

- 預設 bridge 網路沒有名稱解析，容器之間只能用會變的 IP；`docker network create` 建的自訂網路有內建 DNS（`127.0.0.11`），容器名稱就是主機名稱。
- 同一個網路上的容器直接連對方的容器埠，不需要 `-p`；不同網路預設隔離，用 `docker network connect` 才接得上。
- 連不到時看訊息：名字查不到、逾時、`Connection refused` 各指向不同的原因。容器裡的 localhost 是自己，服務要聽 `0.0.0.0` 別人才連得到。

## 全課總結

這是 Docker 入門的最後一個單元。六個單元各留下一句話：

1. [映像與容器](../image-vs-container/)：映像是唯讀的層，容器是映像加上一層可寫層和一個被隔離的程序。
2. [docker run 的常用參數](../docker-run/)：`-d` 背景執行、`--name` 取名、`--rm` 自動清理、`-e` 傳設定、`-p 主機埠:容器埠` 開埠給主機，選項都寫在映像名稱前面。
3. [看懂容器狀態與除錯](../lifecycle-debug/)：容器停了，用 `docker ps -a`、`logs`、`exec`、`inspect` 和結束碼找出原因。
4. [Dockerfile 與分層快取](../dockerfile-cache/)：不常變的步驟放前面，改程式時才不會連套件安裝一起重做。
5. [volume 與 bind mount](../volumes/)：資料放在 volume 才活得比容器久；bind mount 把主機的資料夾接進容器。
6. 自訂網路（本單元）：同一個自訂網路上的容器用名字互連，不需要 `-p`。

到這裡，`--network`、`-e`、`-v`、`-p` 這些參數每開一個容器都要打一次；下一步可以學 docker compose，把整組容器、網路與 volume 寫進一個 `compose.yaml`，一個指令全部開起來。回到[課程頁](../)可以複習任何一個單元。

<ac-glossary>

- **預設 bridge 網路（default bridge network）**：Docker 安裝後就有、名稱是 `bridge` 的網路。`docker run` 沒寫 `--network` 的容器都接在這裡；容器之間只能用 IP 連，沒有名稱解析。
- **自訂網路（user-defined network）**：用 `docker network create` 建立的網路（預設 driver 也是 bridge）。接在上面的容器可以用容器名稱互相連線，和其他網路預設隔離。
- **內建 DNS（embedded DNS）**：Docker 在自訂網路上提供的 DNS 伺服器，容器裡的位址是 `127.0.0.11`，負責把同一個網路上的容器名稱解析成 IP。
- **容器埠（container port）**：服務在容器裡聽的埠，例如 Redis 的 6379。容器之間連線用容器埠；主機埠是 `-p 主機埠:容器埠` 在主機上開、轉進容器的埠。
- **localhost（127.0.0.1）**：指向「自己」的位址。在容器裡，就是那個容器自己。
- **0.0.0.0**：服務「聽所有介面」的寫法。服務聽 0.0.0.0，別的容器和 `-p` 轉進來的連線才連得到。
- **網路別名（network alias）**：`--network-alias` 讓容器在某個網路上多一個查得到的名字。

</ac-glossary>
