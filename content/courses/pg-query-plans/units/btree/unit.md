---
title: B-tree 索引怎麼找到一筆資料
summary: 50 萬筆的 orders 用主鍵找一筆只讀 4 頁。用逐步動畫走一遍 B-tree 的查找、範圍查找與分裂，再用 pageinspect 打開真實的索引對照，最後實測資料量與索引數量的影響。
duration: 18
objectives:
  - 追蹤 B-tree 的一次等值查找與範圍查找：從根頁、內部頁到葉頁，再沿葉頁之間的鏈結往右讀
  - "用 `pageinspect` 看出 `orders_pkey` 有 3 層，並對上 `EXPLAIN` 的 `Buffers: shared hit=4`"
  - 用實測說明資料量變 10 倍時，索引查找幾乎不變、Seq Scan 跟著線性變慢
  - 說出索引的代價：佔空間，而且每多一個索引，寫入就多一份工
prereqs:
  - 讀過[慢查詢現場：第一次讀 EXPLAIN ANALYZE](../slow-query/)：會讀計畫的節點、`actual time` 與 `Buffers`
---

上一單元替 `customer_id` 建了索引，同一個查詢就從整張表掃一遍（Seq Scan）變成先查索引（Bitmap Index Scan），快了上百倍。這一單元回答：**索引憑什麼這麼快？**

先看一個更極端的對照。`orders` 有 50 萬筆、4,086 個頁面（page，每頁 8 KB）。用主鍵找編號 250000 的訂單，PostgreSQL 只碰了 4 頁（`Buffers: shared hit=4`），執行 0.045 ms；同一筆訂單改用沒有索引的 `created_at` 找，4,086 頁全部讀過一遍（`shared hit=4086`），執行 11.172 ms。那 4 頁是哪 4 頁？下面是一棵縮小版的 B-tree，每頁最多放 4 個鍵，鍵是訂單編號。選一個編號，按「下一步」一頁一頁往下找。

## 動手：在一棵小 B-tree 裡找訂單

<ac-widget id="bt-lookup" src="./widgets/btree.js" height="720" title="B-tree 查找逐步動畫" data-mode="lookup">

文字版（互動元件載入失敗時）：這棵練習用的 B-tree 有 3 層、25 個鍵。根頁 9 只有一個鍵 42；它的兩個子頁是內部頁 3（11、21、29、38）與內部頁 8（53）；最下層是 7 個葉頁，例如葉頁 5 存著 29、31、34、36。找 34 的路徑：根頁 9，34 < 42，走第 1 個子頁（頁 3）→ 內部頁 3，29 ≤ 34 < 38，走第 4 個子頁（頁 5）→ 葉頁 5 找到 34，它記著資料在資料表的位置 ctid (4,2) → 讀資料表第 4 頁的第 2 筆。共讀 4 頁：索引 3 頁＋資料表 1 頁。找不存在的 44 時，走到葉頁 7（42、45、47、50）就知道沒有，只讀 3 頁。

</ac-widget>

多試幾個編號，注意三件事：

- **每一層只讀一頁**。在根頁比對完，就知道答案只可能在哪一個子頁，其他子頁連看都不用看。試試 42：它剛好等於根頁的鍵，規則是「≥ 分隔鍵就往右邊那支走」。
- **讀的頁數＝層數＋1**。3 層的樹，索引讀 3 頁，再到資料表讀那 1 頁。右下角「沒有索引（Seq Scan）」的對照則是把資料表每一頁都讀過、25 筆全部比對。
- **找不到也很快**。試試 44：走到葉頁就確定不存在，連資料表都不必讀。

## 根頁、內部頁、葉頁：每個節點都是一個頁面

B-tree 的每個節點就是索引檔裡的一個 8 KB 頁面，圖上的「頁 9」是它在檔案裡的頁號——頁號只是位置，和它在樹上的哪一層無關。PostgreSQL 的 B-tree 是 Lehman–Yao 演算法的變形，教科書上叫 B+tree 的那種：

| 頁的種類 | 放什麼 | 查找時做什麼 |
|---|---|---|
| meta 頁（第 0 頁） | 根頁的頁號、根在第幾層（level） | 告訴你從哪裡開始；讀過一次就快取在記憶體 |
| 根頁、內部頁 | 分隔鍵＋子頁的頁號 | 比對分隔鍵，決定往下讀哪一個子頁 |
| 葉頁（level 0） | 鍵＋<ac-term def="資料列在資料表裡的實體位置，寫成（頁號,頁內第幾筆），例如 (2042,81)。">ctid</ac-term> | 找到鍵，拿 ctid 去資料表取資料；左右葉頁互相連結 |

所有的鍵都在葉頁，上面幾層只是「路標」。這棵練習樹每頁最多 4 個鍵，所以 25 筆就要 3 層；真實的頁面放得下幾百個鍵，3 層就能裝很多資料。猜猜看有多少：

<ac-reveal prompt="`orders` 有 50 萬筆。它的主鍵索引 `orders_pkey` 有幾層？">

**3 層。** `bt_metap` 讀的是 meta 頁：`root` 是根頁的頁號 412，`level` 2 是根所在的層級。葉頁是 level 0，所以總共 level 0、1、2 三層。

<ac-run src="./runs/metap.json"></ac-run>

50 萬筆和練習樹的 25 筆一樣是 3 層，因為每一頁放的鍵多了將近一百倍。下一節打開這 3 層看看。

</ac-reveal>

## 打開真正的索引：跟著 id = 250000 往下走

`pageinspect` 的 `bt_page_stats`（一頁的概況）與 `bt_page_items`（一頁裡的每個項目）可以直接讀索引的頁面。從根頁 412 開始：

<ac-run src="./runs/walk.json" step="1"></ac-run>

根頁有 5 個項目，`ctid` 的前半是**子頁的頁號**，`id` 欄是分隔鍵（`data` 是它的原始位元組，低位元組在前：`ed 2e 03` 就是十六進位的 032eed＝208621）。第 1 個項目沒有鍵，代表「比 104311 小的全部」，對應動畫裡節點最左邊的那支指標。250000 落在 208621 ≤ 250000 < 312931，所以往下讀第 3 個項目指的頁 698：

<ac-run src="./runs/walk.json" step="2"></ac-run>

頁 698 是內部頁（`type` 是 `i`），有 286 個項目。第 1 個項目是 <ac-term def="每頁的第一個項目，記這一頁負責的鍵的上限。Lehman–Yao 演算法用它判斷要找的鍵是否已經被分裂搬到右邊的鄰居。">high key</ac-term> 312931——正好是根頁的下一個分隔鍵，表示這一頁只負責 312931 以下的鍵。250000 落在第 115 個項目：249979 ≤ 250000 < 250345，往下讀頁 687：

<ac-run src="./runs/walk.json" step="3"></ac-run>

葉頁 687 有 367 個項目：1 個 high key（250345）加上 249979 到 250344 這 366 個鍵。第 23 個項目就是 250000，`htid` 是 (2042,81)。`btpo_prev` 686 與 `btpo_next` 688 是左右兩個葉頁——下一節的範圍查找就靠它們。最後到資料表本體（heap）：

<ac-run src="./runs/walk.json" step="4"></ac-run>

把這條路畫出來，點節點看細節，或按「下一步」逐步點亮：

<ac-diagram title="orders_pkey 找 id = 250000 的路徑" layout="lr">
<script type="application/json">
{
  "nodes": [
    { "id": "meta", "label": "meta 頁", "sub": "頁 0", "detail": "`bt_metap` 讀的就是這一頁：`root=412`、`level=2`。規劃器估算成本時就讀過它並快取起來，所以查找本身不必再讀。" },
    { "id": "root", "label": "根頁", "sub": "頁 412・level 2", "detail": "5 個項目。208621 ≤ 250000 < 312931，走第 3 個項目 → 頁 698。" },
    { "id": "inner", "label": "內部頁", "sub": "頁 698・level 1", "detail": "286 個項目，第 1 個是 high key 312931。249979 ≤ 250000 < 250345，走第 115 個項目 → 頁 687。" },
    { "id": "leaf", "label": "葉頁", "sub": "頁 687・level 0", "detail": "367 個項目＝high key＋366 個鍵（249979–250344）。第 23 個項目是 250000，`htid` (2042,81)。" },
    { "id": "next", "label": "右邊的葉頁", "sub": "頁 688", "detail": "`btpo_next` 指向它：存 250345–250710。範圍查找讀完頁 687 就直接讀它，不必回到根頁。" },
    { "id": "heap", "label": "資料表頁", "sub": "頁 2042", "kind": "db", "detail": "第 81 筆就是編號 250000 的訂單：`ctid` (2042,81)。" }
  ],
  "edges": [
    { "from": "meta", "to": "root", "label": "root=412", "dashed": true },
    { "from": "root", "to": "inner", "label": "第 3 項" },
    { "from": "inner", "to": "leaf", "label": "第 115 項" },
    { "from": "leaf", "to": "heap", "label": "(2042,81)" },
    { "from": "leaf", "to": "next", "label": "鏈結", "dashed": true, "both": true }
  ],
  "steps": [
    { "title": "meta 頁", "text": "根在頁 412、level 2。這一頁已經快取在記憶體，不算在這次查找的 Buffers 裡。", "nodes": ["meta"] },
    { "title": "第 1 頁：根頁", "text": "比對 5 個項目的分隔鍵：250000 在 208621 與 312931 之間 → 頁 698。", "edges": ["meta->root"] },
    { "title": "第 2 頁：內部頁", "text": "比對 286 個項目：250000 在 249979 與 250345 之間 → 頁 687。", "edges": ["root->inner"] },
    { "title": "第 3 頁：葉頁", "text": "在 366 個鍵裡找到 250000，拿到 `htid` (2042,81)。", "edges": ["inner->leaf"] },
    { "title": "第 4 頁：資料表", "text": "讀資料表第 2042 頁的第 81 筆。索引 3 頁＋資料表 1 頁＝`Buffers: shared hit=4`。", "edges": ["leaf->heap"] },
    { "title": "範圍查找會多走這條", "text": "要的是一段範圍時，讀完葉頁 687 沿著 `btpo_next` 讀頁 688，一路往右。", "edges": ["leaf->next"] }
  ]
}
</script>
</ac-diagram>

### 對上 EXPLAIN 的 Buffers

`EXPLAIN (ANALYZE, BUFFERS)` 的 `Buffers: shared hit=N` 是這次執行碰到幾個頁面（`hit` 表示頁面已經在記憶體的共用緩衝區）。在同一個連線裡把主鍵查詢跑兩次：

<ac-run src="./runs/lookup.json" step="1"></ac-run>

第二次的 `shared hit=4` 就是剛才那 4 頁：3 層索引各一頁，加上資料表一頁。第一次多出來的 3 頁不在索引裡：`id` 是 `bigint`、常數 `250000` 是 `int`，連線第一次遇到這種跨型別比較，要到系統目錄查比較函式，查到後就記在這個連線裡。證據是把常數寫成 `::bigint`，新連線第一次就是 4：

<ac-run src="./runs/lookup.json" step="2"></ac-run>

同一步的第二個查詢找不存在的 600000：`shared hit=3`、`rows=0.00`——和動畫裡找 44 一樣，走到葉頁發現沒有，就不必讀資料表。

<ac-callout type="pitfall" title="索引名稱打錯">

`bt_metap` 這類函式要的是索引的**名稱**，憑印象打很容易錯：

<ac-run src="./runs/error.json"></ac-run>

看第一步的 `ERROR:  relation "orders_customer_idx" does not exist`：PostgreSQL 把索引也當成一種 relation，名字對不上就是「不存在」。用 `\di` 列出真正的名稱再複製。`CREATE INDEX ON orders (customer_id)` 沒指定名稱時，預設叫 `orders_customer_id_idx`（表名_欄位名_idx）；你在第 1 單元建過它的話，`\di` 會列出來。

</ac-callout>

## 範圍查找：找到起點，沿著葉頁往右讀

`WHERE id BETWEEN 25 AND 40` 不用每個編號都從根頁找一次。先找到 25 該在的葉頁，之後的鍵在葉頁裡已經排好序，讀完一頁就沿著鏈結讀右邊那一頁，直到遇到比 40 大的鍵。切到「查範圍」試試 25–40，再試 40–45：注意葉頁 6 和葉頁 7 屬於不同的內部頁，鏈結讓查找不必回到上層。

<ac-widget id="bt-range" src="./widgets/btree.js" height="720" title="範圍查找：沿著葉頁鏈結往右" data-mode="range">

文字版：查 25～40 時，先從根頁 9 往下（25 < 42 → 內部頁 3；21 ≤ 25 < 29 → 葉頁 4），在葉頁 4 收下 26、27；沿著鏈結讀葉頁 5，29、31、34、36 全部收下；再讀葉頁 6，收下 38、40，遇到 41 > 40 就停止。索引共讀 5 頁（根頁、內部頁、3 個葉頁），找到 8 筆，再到資料表讀這 8 筆所在的頁。

</ac-widget>

換到真實的 `orders` 算算看。從上一節的輸出可以知道：葉頁 687 存到 250344、頁 688 從 250345 開始、頁 689 從 250711 開始（內部頁的第 116、117 個項目）；資料是依編號順序寫入的，資料表每頁大約 122 筆（50 萬筆／4,086 頁）。

<ac-reveal prompt="`SELECT * FROM orders WHERE id BETWEEN 250000 AND 250999`（1000 筆）的 `Buffers: shared hit=` 是多少？">

**14 頁。** 往下 2 頁（根頁、內部頁）＋葉頁 687、688、689 這 3 頁＋資料表 9 頁：1000 筆落在 (2042,81) 到 (2050,103)，也就是 2042–2050 這 9 頁。

<ac-run src="./runs/lookup.json" step="3"></ac-run>

讀 1000 筆只多讀了 10 頁，因為要的鍵在葉頁上排在一起，資料在資料表裡也排在一起。如果資料在資料表裡是分散的，每一筆都可能落在不同的頁——那是下一單元的主題。

</ac-reveal>

## 資料多 10 倍，查找只多一層（或根本不多）

Seq Scan 要讀的頁數和資料量成正比；索引查找讀的頁數是層數＋1，而層數長得極慢。為了實測，另外建了 4 張只有筆數不同的表（10 萬到 500 萬筆，不動 `orders`）：`id` 是主鍵，`id_copy` 存一樣的值但沒有索引。

<ac-run src="./runs/scale.json" step="1"></ac-run>

<ac-reveal prompt="500 萬筆的表，主鍵索引會有幾層？10 萬筆的呢？">

**500 萬筆還是 3 層，10 萬筆只有 2 層。**

<ac-run src="./runs/scale.json" step="2"></ac-run>

看最後一欄「根頁項目數」：10 萬筆的根頁直接指向 274 個葉頁；50 萬筆多了一層內部頁，根頁指向 5 個內部頁；500 萬筆的根頁也只用了 49 個項目，離放滿還很遠。

</ac-reveal>

接著每張表各找中間那一筆，`id`（有索引）與 `id_copy`（沒有索引）各用 `bench` 量 9 次取中位數：

<ac-run src="./runs/scale.json" step="3"></ac-run>

<ac-chart id="scale-chart" height="320">
<script type="application/json">
{
  "type": "scatter",
  "title": "資料量與查一筆的時間",
  "x": { "label": "資料表筆數", "unit": "萬筆", "min": 0, "max": 500 },
  "y": { "label": "執行時間（中位數）", "unit": "ms", "min": 0 },
  "series": [
    { "name": "沒有索引：Seq Scan（id_copy）", "points": [[10, 1.506, "10 萬筆"], [50, 7.761, "50 萬筆"], [100, 16.871, "100 萬筆"], [500, 83.7, "500 萬筆"]] },
    { "name": "主鍵索引：Index Scan（id）", "points": [[10, 0.012, "10 萬筆，索引 2 層"], [50, 0.014, "50 萬筆，3 層"], [100, 0.014, "100 萬筆，3 層"], [500, 0.017, "500 萬筆，3 層"]] }
  ],
  "note": "`bench` 9 次中位數（`runs/scale.json` 第 3 步）；postgres:18-alpine、2 CPU、關閉平行查詢，其餘為預設設定；共用主機，時間有 ±20–30% 浮動。Index Scan 的點貼在 0 附近：0.012–0.017 ms。"
}
</script>
</ac-chart>

| 筆數 | 索引層數 | Index Scan（`id`） | Seq Scan（`id_copy`） |
|---|---|---|---|
| 10 萬 | 2 | 0.012 ms | 1.506 ms |
| 50 萬 | 3 | 0.014 ms | 7.761 ms |
| 100 萬 | 3 | 0.014 ms | 16.871 ms |
| 500 萬 | 3 | 0.017 ms | 83.700 ms |

資料從 10 萬筆變成 500 萬筆（50 倍），Seq Scan 從 1.506 ms 變成 83.700 ms，大約也是 50 倍；Index Scan 只從 0.012 ms 變成 0.017 ms：資料多了 50 倍，查一筆多讀的只有一頁（10 萬筆的索引 2 層，其他都是 3 層）。到了 500 萬筆，兩者差了將近 5000 倍。

<ac-callout type="key" title="層數大約是以扇出為底的 log(筆數)">

每頁能指向幾個子頁叫<ac-term def="一個內部頁能指向的子頁數。orders_pkey 的內部頁平均指向 274 個子頁，葉頁每頁放 366 個鍵。">扇出（fanout）</ac-term>。`orders_pkey` 的葉頁每頁放 366 個鍵、內部頁平均指向 274 個子頁：50 萬筆 → 1,367 個葉頁 → 5 個內部頁 → 1 個根頁。資料多 10 倍，只是每一層的頁數多 10 倍；根頁還放得下就不會多一層。依這個比例推算，大約要到 3 千萬筆（286 × 286 × 366）才會長到 4 層。

</ac-callout>

<ac-callout type="note" title="為什麼關掉平行查詢">

預設設定下，500 萬筆的 Seq Scan 會變成 Gather＋Parallel Seq Scan。在這台 2 CPU 的共用沙盒上，平行反而沒有比較穩：中位數 93.707 ms，最快 36.723 ms、最慢 170.006 ms。平行只是把同樣的工作分給幾個程序做，讀的頁數一頁也沒少，所以量趨勢時關掉它比較單純。

<ac-run src="./runs/scale.json" step="4"></ac-run>

</ac-callout>

## 索引的代價：空間與寫入

索引不是免費的。第一個代價是空間：`orders_pkey` 有 1,374 頁（11 MB），是資料表 4,086 頁（32 MB）的三分之一；而且根頁、內部頁加起來只有 6 頁，幾乎全部是葉頁。

<ac-run src="./runs/size.json"></ac-run>

第二個代價是寫入：每 INSERT 一筆，**每一個索引**都要從根頁往下找到該放的葉頁、把鍵寫進去；葉頁滿了還要分裂，把分隔鍵往上推。在下面的動畫試試：6 放得進去、48 讓葉頁分裂、15 讓分裂一路推到內部頁。「快轉到根分裂」會先插入 18 筆，再讓第 19 筆把分裂一路推到根——看看樹是怎麼長高的。

<ac-widget id="bt-insert" src="./widgets/btree.js" height="720" title="插入與分裂" data-mode="insert">

文字版：插入 48 時，先把資料寫進資料表，再從根頁 9 往下（48 ≥ 42 → 內部頁 8；48 < 53 → 葉頁 7）。葉頁 7 已經有 42、45、47、50 四個鍵，放進 48 會變 5 個，超過上限，所以分裂：42、45、47 留在頁 7，48、50 搬到新的頁 11，鏈結改成頁 7 ⇄ 頁 11 ⇄ 頁 10，並把新頁的第一個鍵 48 複製到內部頁 8 當分隔鍵。插入 15 時葉頁 2 分裂後，內部頁 3 也變成 5 個鍵，於是內部頁再分裂，中間的鍵 21 搬到根頁；這次 INSERT 在索引裡改寫了 7 頁，沒有索引的話只要寫資料表 1 頁。根頁也滿了的時候，根頁分裂、上面再長出一個新的根，樹就多一層——B-tree 只從根長高，所以每個葉頁到根的距離永遠一樣。

</ac-widget>

實測：同一批 10 萬筆（`orders` 的前 10 萬筆）寫進一張和 `orders` 欄位一樣的表，分別在有 0、1、3、5 個索引時各量 3 次：

<ac-run src="./runs/write-cost.json" step="1" max-lines="40"></ac-run>

<ac-chart id="write-chart" height="280">
<script type="application/json">
{
  "type": "bar",
  "title": "寫入 10 萬筆的時間與索引數量",
  "x": { "label": "表上的索引數" },
  "y": { "label": "INSERT 10 萬筆（3 次中位數）", "unit": "ms" },
  "labels": ["0 個", "1 個（主鍵）", "3 個", "5 個"],
  "series": [{ "name": "INSERT 10 萬筆", "values": [37.7, 81.8, 206.5, 359.7] }],
  "note": "`time_insert()` 用 `clock_timestamp()` 量 3 次取中位數（`runs/write-cost.json` 第 1 步）；postgres:18-alpine、2 CPU、預設設定；共用主機，時間有 ±20–30% 浮動。3 個＝主鍵＋`customer_id`＋`created_at`；5 個＝再加 `status`、`amount`。"
}
</script>
</ac-chart>

沒有索引時 37.7 ms，加上主鍵變 81.8 ms，5 個索引時 359.7 ms，將近 10 倍。寫完之後，5 個索引合計 8592 kB，比資料表的 6544 kB 還大：

<ac-run src="./runs/write-cost.json" step="2"></ac-run>

所以索引要建在真的會用到的查詢上，不是越多越好。下一章的複合索引會談怎麼讓一個索引照顧好幾種查詢。

## 小測驗

<ac-quiz id="btree-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "某張表的主鍵索引，`bt_metap` 顯示 `level = 3`。用主鍵查一筆**存在**的資料（同一個連線第二次跑），`Buffers: shared hit=` 最可能是多少？", "options": ["3", "4", "5", "8"], "answer": 2, "explain": "`level` 3 表示根在第 3 層，加上 level 2、1、0，共 4 層索引頁；再加資料表 1 頁，共 5 頁。`orders_pkey` 的 `level` 是 2，所以是 4。"},
  {"type": "single", "q": "在練習樹查 `BETWEEN 40 AND 45`：讀完葉頁 6（38、40、41）之後，下一頁讀哪裡？", "options": ["回到根頁 9，重新往下找 41 之後的鍵", "讀內部頁 8，看看下一個葉頁是誰", "沿著葉頁的鏈結，直接讀右邊的葉頁 7", "停止，因為葉頁 6 屬於內部頁 3，45 不會在這一支"], "answer": 2, "explain": "葉頁之間左右相連（`bt_page_stats` 的 `btpo_next`），範圍查找找到起點後就一路往右讀，即使跨到另一個內部頁底下也不必回到上層。讀到葉頁 7 的 47 > 45 才停止。"},
  {"type": "single", "q": "實測裡資料從 50 萬筆變成 500 萬筆，主鍵查一筆的時間只從 0.014 ms 變成 0.017 ms。主要原因是？", "options": ["PostgreSQL 把整個索引都放在記憶體", "每頁放得下幾百個鍵，資料多 10 倍只讓每一層多一些頁，層數還是 3", "500 萬筆時規劃器改用了 Bitmap Scan", "`bench` 有暖機，第二次之後不會真的去找"], "answer": 1, "explain": "查一筆讀的頁數是「層數＋1」。扇出有幾百，所以層數大約是 log₂₇₄(筆數)：50 萬與 500 萬筆都是 3 層（根頁項目數從 5 變成 49）。Seq Scan 則要讀每一頁，時間跟著變成 10 倍。"},
  {"type": "multi", "q": "在 `orders` 上多建 3 個索引之後，哪些會變差？（複選）", "options": ["INSERT 變慢", "佔用的磁碟空間變多", "用主鍵查一筆變慢", "沒有用到索引的 Seq Scan 變慢"], "answer": [0, 1], "explain": "每 INSERT 一筆，每個索引都要往下找到葉頁寫入（實測 0 → 5 個索引，10 萬筆從 37.7 ms 變成 359.7 ms），索引本身也佔空間（5 個合計比資料表還大）。查詢只會讀它用到的那個索引，主鍵查找與 Seq Scan 都不受影響。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="btree-practice" title="在自己的電腦上打開 orders_pkey">

- [ ] 還沒有 shop 資料庫的話，照[第 1 單元](../slow-query/)的練習起容器、灌資料，然後 `docker exec -it pg psql` 進到 `shop=#`
- [ ] 執行 `CREATE EXTENSION pageinspect;`，應該看到 `CREATE EXTENSION`（已經裝過的話會說 `already exists`，沒關係）
- [ ] 執行 `SELECT root, level FROM bt_metap('orders_pkey');`，`level` 應該是 2——3 層。資料由固定種子產生，`root` 應該也是 412
- [ ] 看根頁：`SELECT itemoffset, ctid FROM bt_page_items('orders_pkey', 412);`，應該是 5 列，`ctid` 依序是 (3,0)、(411,1)、(698,1)、(984,1)、(1270,1)
- [ ] 在同一個 psql 裡執行兩次 `EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM orders WHERE id = 250000;`，第二次應該是 `Index Scan using orders_pkey` 與 `Buffers: shared hit=4`
- [ ] 看代價：`\di+ orders_pkey` 應該是 11 MB，`\dt+ orders` 是 32 MB。想量寫入的話，照「索引的代價」一節的 SQL 建 `w` 表跑 `time_insert()`，加了索引之後應該明顯變慢；做完 `DROP TABLE w; DROP FUNCTION time_insert;`

</ac-checklist>

## 小結與下一步

- B-tree 的每個節點是一個 8 KB 頁面：根頁與內部頁放分隔鍵當路標，葉頁放「鍵＋ctid」並左右相連。查一筆讀「層數＋1」頁，範圍查找找到起點後沿著葉頁往右讀。
- `orders_pkey` 有 3 層，所以主鍵查一筆是 `Buffers: shared hit=4`；扇出有幾百，資料從 50 萬變 500 萬筆還是 3 層，查找時間幾乎不變，Seq Scan 則跟著資料量線性變慢。
- 索引的代價是空間與寫入：每多一個索引，每筆 INSERT 都要多走一趟、多寫幾頁。

不過，有了索引，規劃器還是可能不用它：要讀的資料一多，一筆一筆跳到資料表反而比整張讀過去慢。下一單元〈[Seq Scan、Index Scan、Bitmap Scan：規劃器怎麼選](../scan-types/)〉就來量這個交叉點。
