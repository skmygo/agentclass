---
title: JOIN 的三種演算法
summary: 同一個 JOIN 條件，PostgreSQL 有 Nested Loop、Hash Join、Merge Join 三種做法。用動畫看懂它們怎麼配對，讀懂計畫裡的外層與內層、loops、Hash Cond 與 Batches，再強制換演算法實測規劃器選得對不對。
duration: 20
objectives:
  - 說出 Nested Loop、Hash Join、Merge Join 怎麼運作，以及各自的成本來自哪裡
  - 從 EXPLAIN 認出用了哪一種 JOIN、誰是外層誰是內層，讀懂 `loops`、`Hash Cond`、`Buckets／Batches／Memory Usage`、`Merge Cond`
  - 用 `enable_*` 參數強制換演算法實測，判斷規劃器的選擇對不對
  - 預測索引、資料量、排序需求與 `work_mem` 會讓規劃器改選哪一種
prereqs:
  - 讀過[慢查詢現場：第一次讀 EXPLAIN ANALYZE](../slow-query/)：會讀 EXPLAIN ANALYZE 的 `actual time`、`rows`、`loops`
  - 讀過[Seq Scan、Index Scan、Bitmap Scan：規劃器怎麼選](../scan-types/)：分得出 Seq Scan、Index Scan、Bitmap Scan
---

前五個單元都在回答同一個問題：**一張表**要怎麼掃。可是「小島選物」後台的查詢幾乎都有 JOIN——訂單要配上顧客名字、營收要依顧客的城市加總、匯出報表要依顧客排好。

下面三個查詢的 JOIN 條件一字不差，都是 `orders JOIN customers ON o.customer_id = c.id`。PostgreSQL 卻用了三種完全不同的做法：查顧客 4242 用 **Nested Loop**（0.125 ms），算三月各城市營收用 **Hash Join**（11.664 ms），把 50 萬筆訂單依顧客排序用 **Merge Join**（161.614 ms）。先用一份縮小的資料，看這三種做法各自怎麼把兩張表配對起來。

## 先玩：同一份資料，三種配對方法

下面是 shop 裡挑出來的 5 位顧客與 8 筆訂單，`SELECT … FROM customers c JOIN orders o ON o.customer_id = c.id` 應該得到 8 列。按「播放」之前先猜：最直接的做法「每位顧客都把所有訂單比一遍」要比對幾次？另外兩種能省下多少？

<ac-widget src="./widgets/join-anim.js" height="980" title="JOIN 演算法動畫：Nested Loop、Hash Join、Merge Join">

（互動載入失敗時的文字版）同一份資料：5 位顧客（id 3、7、12、2417、4242）與 8 筆訂單。

- **Nested Loop**：外層 customers 每拿一筆，內層 orders 就從頭比到尾，5 × 8 ＝ 40 次比對；內層有 `customer_id` 索引時，改成 5 次索引查找，只讀到 8 筆符合的訂單。
- **Hash Join**：先把 5 位顧客依「id % 4」放進 4 個桶子（Build），再讓 8 筆訂單各算一次雜湊、只跟同一個桶裡的顧客比（Probe）：雜湊 13 次、比對 12 次。記憶體不夠時，雜湊表分成幾個 batch 輪流處理，放不下的部分先寫進暫存檔。
- **Merge Join**：兩邊依 JOIN 鍵排好序（orders 沒排序時要先排，8 筆比較 15 次），兩個指標輪流往前走，比對 12 次。

三種做法的結果都是同樣 8 列，只有順序不同；顧客 2417 沒有任何訂單，不會出現在結果裡。

</ac-widget>

<ac-callout type="note" title="這份示意資料從哪來" collapsed>

5 位顧客與 8 筆訂單都是 shop 裡的真實資料，顧客 2417 是整個 shop 裡唯一一位沒有下過訂單的顧客。第三個查詢是 PostgreSQL 對這份小資料真正跑出來的 JOIN 結果，動畫最後會拿它核對。

<ac-run src="./runs/sample.json" max-lines="0"></ac-run>

</ac-callout>

動畫裡三個數字的差別，就是三種演算法的成本結構：Nested Loop 是「外層筆數 × 內層每次的成本」，Hash Join 是「建一次表＋每筆探測一次」，Merge Join 是「排序（如果還沒排好）＋兩邊各走一遍」。下面到真的 50 萬筆資料上看。

## 真機上：三個查詢，三種計畫

這個單元用到 `orders(customer_id)` 與 `orders(created_at)` 兩個索引，第一步先把它們備齊。接著三個查詢各跑一次 `EXPLAIN ANALYZE`：

<ac-terminal src="./runs/plans.json" step="1-4" rows="22">
</ac-terminal>

JOIN 節點底下一定有兩個子節點。PostgreSQL 的慣例是：**第一個（上面那個）是外層**（outer），**第二個是內層**（inner）。三種演算法怎麼使用這兩邊各不相同，下面逐一看。

### Nested Loop：外層每一筆，內層跑一次

第 2 步顧客 4242 的計畫：外層 `Index Scan using customers_pkey` 找到 `rows=1.00` 位顧客，內層 `Bitmap Heap Scan on orders` 就只執行一次（`loops=1`），經 `orders_customer_id_idx` 取出 `rows=9.00` 筆訂單。外層只有一筆、內層有索引，這是 Nested Loop 最理想的情況。

外層不只一筆時，`loops` 就派上用場了。最後一天（2025-12-30）有 115 筆訂單，要配上顧客名字：

<ac-run src="./runs/plans.json" step="5" max-lines="0"></ac-run>

內層 `Index Scan using customers_pkey` 的 `rows=1.00 loops=115`：它被執行了 115 次，**每次**平均回傳 1 筆。`actual time=0.004..0.004` 也是每次的平均，所以內層總共花了大約 0.004 × 115 ≈ 0.46 ms。`Index Searches: 115` 與 `Buffers: shared hit=345`（每次 3 頁）說的是同一件事：外層每一筆都走一次 B-tree。

Nested Loop 的成本是「外層筆數 × 內層每次的成本」。外層 115 筆、內層每次 3 頁，很划算；外層一多，或內層每次都得整張表掃一遍，就會變成災難——本單元後半會真的跑一次。

<ac-reveal prompt="`SET enable_nestloop = off` 之後，顧客 4242 的查詢會改用 Hash Join 還是 Merge Join？">

都不會，還是 Nested Loop：

<ac-run src="./runs/disabled.json" max-lines="0"></ac-run>

`WHERE o.customer_id = 4242` 加上 `c.id = o.customer_id`，規劃器推得出 `c.id = 4242`，於是兩邊各自變成「找 id 4242」的常數條件，JOIN 條件本身被吸收掉了。Hash Join 與 Merge Join 都需要一個等值的 JOIN 條件才能運作，剩下能做的只有 Nested Loop。`enable_nestloop = off` 不是禁止，而是給它一個很大的懲罰；沒有別的路時規劃器照樣用，PostgreSQL 18 會在節點下標出 `Disabled: true`。

</ac-reveal>

### Hash Join：先建表，再探測

第 3 步三月營收的計畫，要從 `Hash` 節點讀起。它先把一整張 customers（`rows=50000.00`）放進記憶體裡的雜湊表（hash table），這叫 **Build**；接著外層 `Index Scan using orders_created_at_idx` 送出三月的 21,258 筆訂單，每一筆依 `Hash Cond: (o.customer_id = c.id)` 算出雜湊值、到對應的桶子（bucket）找顧客，這叫 **Probe**。

<ac-steps title="Hash Join 計畫的執行順序（節錄上面第 3 步的實跑輸出，省略 cost 與時間）">

```text
HashAggregate
  Group Key: c.city
  ->  Hash Join
        Hash Cond: (o.customer_id = c.id)
        ->  Index Scan using orders_created_at_idx on orders o
        ->  Hash
              Buckets: 65536  Batches: 1  Memory Usage: 2856kB
              ->  Seq Scan on customers c
```

<ac-step title="最上層開始要資料" lines="1-3" vars="雜湊表筆數=0; 已探測=0; 已輸出=0">

`HashAggregate` 要依城市加總，向 `Hash Join` 要資料。Hash Join 的第一個動作不是讀訂單，而是先把雜湊表建好。

</ac-step>

<ac-step title="Build：執行 Hash 子節點" lines="6-8" vars="雜湊表筆數=50,000; 已探測=0; 已輸出=0">

`Seq Scan on customers c` 讀出 5 萬筆，`Hash` 把它們放進 65,536 個桶子，用了 2856kB，一個 batch 就放得下。注意 `Hash` 的 `actual time=6.405..6.405`：開始與結束是同一個時間點——它要整張表建完才交得出東西。

</ac-step>

<ac-step title="Probe：外層逐筆探測" lines="3-5" vars="雜湊表筆數=50,000; 已探測=21,258; 已輸出=21,258">

外層 Index Scan 依時間順序送出三月的 21,258 筆訂單，每一筆算一次 `customer_id` 的雜湊、只比對同一個桶裡的顧客。每筆訂單都有對應的顧客，所以輸出也是 21,258 筆。`Hash Join` 的 `actual time=6.559..9.941`：第一筆在雜湊表建好（6.405 ms）之後才出來。

</ac-step>

<ac-step title="彙總" lines="1-2" vars="雜湊表筆數=50,000; 已探測=21,258; 已輸出=21,258 → 10 個城市">

`HashAggregate` 把 21,258 筆依城市加總成 10 列，整個查詢 11.664 ms。

</ac-step>

</ac-steps>

Hash Join 不需要任何索引，雜湊表就是它臨時建的「索引」，用完就丟。它的成本大約是「讀兩邊各一次」，所以兩邊都很大、又只是等值條件時最划算。被拿去建表的不一定是筆數少的那邊：規劃器也看鍵的分布。customers 的 id 每個值只出現一次，平均分散在桶子裡；orders 的 `customer_id` 有 4 位大客戶各約 5,000 筆，拿它建表會有幾個桶子擠滿同一個值，這次規劃器估算用 customers 建表比較便宜。

雜湊表放不下時會怎樣？`Batches` 這個欄位就是答案。

<ac-reveal prompt="把 `work_mem` 從預設的 4MB 降到 64kB，三月營收的 `Batches` 會變成幾個？會慢多少？">

`Batches: 16`，慢了約 1.4 倍：

<ac-run src="./runs/workmem.json" max-lines="0"></ac-run>

雜湊表放不下 5 萬位顧客，PostgreSQL 依雜湊值把兩邊都切成 16 份，一次只在記憶體裡處理一份，其他份先寫進暫存檔、輪到時再讀回來。代價出現在 `Buffers`：多了 `temp read=288 written=288`。`Buckets` 也從 65536 減少到 8192：每一輪的雜湊表只放一部分顧客，用不著那麼多桶子。`Memory Usage: 214kB` 比 64kB 大，是因為雜湊表可以用到 `work_mem` 乘上 `hash_mem_multiplier`（預設 2），實際峰值也不會剛好卡在上限；重點是 Batches 從 1 變成 16。

`bench` 量起來，中位數從 8.481 ms 變成 12.185 ms。資料都在快取裡，暫存檔也很小，所以只慢 1.4 倍；雜湊表大到 GB 等級時，batch 太多會讓磁碟讀寫成為主要成本。動畫裡 Hash Join 分頁的「work_mem 不夠」選項，示範的就是這件事。

</ac-reveal>

### Merge Join：兩邊排好序，像拉鍊一樣合起來

第 4 步把 50 萬筆訂單依顧客排序。計畫裡 `Merge Cond: (c.id = o.customer_id)`，兩個子節點都是 Index Scan：`customers_pkey` 依 id、`orders_customer_id_idx` 依 customer_id，兩邊送出來的資料**本來就排好序**。Merge Join 只要用兩個指標，一邊比一邊往前走：相等就輸出，小的那邊往下一格。

這個計畫沒有任何 Sort 節點，雖然查詢寫了 `ORDER BY c.id`：Merge Join 輸出的順序本來就是 JOIN 鍵的順序，排序被省掉了。這就是「結果要依 JOIN 鍵排序」時，規劃器偏好 Merge Join 的原因。兩邊沒有現成順序時，Merge Join 得先各自 Sort，成本就會被排序吃掉。

同一位顧客有好幾筆訂單（重複鍵）時，o 指標會一直往下走到 customer_id 變了為止。如果兩邊都有重複鍵，PostgreSQL 會記住 o 這一段的起點，換下一個 c 時退回去重比（mark／restore）。

## 規劃器選對了嗎？強制換演算法實測

`SET enable_hashjoin = off` 這類參數可以把某種演算法關掉（其實是加上很大的懲罰）。每個查詢關掉兩種、只留一種，就能量到「規劃器沒選的那條路」有多快。下面三個查詢各強制三種演算法，用 `bench` 跑 9 次取中位數：

<ac-tabs label="三個查詢的強制比較">
<ac-tab label="最後一天">

<ac-chart height="200">
<script type="application/json">
{
  "type": "bar",
  "horizontal": true,
  "title": "最後一天的 115 筆訂單＋顧客名字",
  "x": { "label": "演算法" },
  "y": { "label": "執行時間中位數", "unit": "ms" },
  "labels": ["Nested Loop（規劃器的選擇）", "Hash Join", "Merge Join"],
  "series": [{ "name": "中位數", "values": [0.307, 4.811, 2.589] }],
  "note": "`bench` 9 次中位數（`runs/bench.json` 第 1 步）；postgres:18-alpine、2 CPU、預設設定；共用主機，時間有 ±20–30% 浮動。"
}
</script>
</ac-chart>

外層只有 115 筆，Nested Loop 對 customers 查 115 次主鍵就好，0.307 ms。Hash Join 得先把 5 萬位顧客全部讀進雜湊表才能開始，慢了約 16 倍；Merge Join 要先排序 115 筆訂單，再沿著 customers 的主鍵索引走到最後一位顧客，也慢了 8 倍。

<ac-run src="./runs/bench.json" step="1" max-lines="0"></ac-run>

</ac-tab>
<ac-tab label="三月營收">

<ac-chart height="200">
<script type="application/json">
{
  "type": "bar",
  "horizontal": true,
  "title": "三月各城市營收（21,258 筆訂單）",
  "x": { "label": "演算法" },
  "y": { "label": "執行時間中位數", "unit": "ms" },
  "labels": ["Nested Loop", "Hash Join（規劃器的選擇）", "Merge Join"],
  "series": [{ "name": "中位數", "values": [16.978, 8.497, 8.992] }],
  "note": "`bench` 9 次中位數（`runs/bench.json` 第 2 步）；postgres:18-alpine、2 CPU、預設設定；共用主機，時間有 ±20–30% 浮動。"
}
</script>
</ac-chart>

2 萬筆訂單 × 每筆查一次主鍵，Nested Loop 要 16.978 ms，是 Hash Join 的兩倍。Merge Join 與 Hash Join 只差 6%，在量測誤差範圍內——規劃器的選擇沒錯，但兩條路其實差不多。

<ac-run src="./runs/bench.json" step="2" max-lines="0"></ac-run>

</ac-tab>
<ac-tab label="全部排序">

<ac-chart height="200">
<script type="application/json">
{
  "type": "bar",
  "horizontal": true,
  "title": "全部 50 萬筆訂單依顧客排序",
  "x": { "label": "演算法" },
  "y": { "label": "執行時間中位數", "unit": "ms" },
  "labels": ["Nested Loop", "Hash Join", "Merge Join（規劃器的選擇）"],
  "series": [{ "name": "中位數", "values": [194.249, 140.43, 119.901] }],
  "note": "`bench` 9 次中位數（`runs/bench.json` 第 3 步）；postgres:18-alpine、2 CPU、預設設定；共用主機，時間有 ±20–30% 浮動。"
}
</script>
</ac-chart>

Merge Join 119.901 ms 最快：兩邊的索引已經排好序，JOIN 完也不用再排。Hash Join 的 JOIN 本身不慢，但結果是亂序，得再 `Sort` 50 萬筆，140.430 ms。Nested Loop 要查 50 萬次索引，最慢。

<ac-run src="./runs/bench.json" step="3" max-lines="0"></ac-run>

</ac-tab>
</ac-tabs>

三個查詢，規劃器都選中了最快的那一種。差距卻很不一樣：第一個查詢差到 16 倍，後兩個只差 6%～17%。規劃器只要估計正確，通常選得不錯；`enable_*` 參數是用來**驗證**的工具，不要寫進正式環境的設定。

## 故意出錯：內層沒有索引的 Nested Loop

Nested Loop 什麼時候會變成災難？內層沒有索引可用，外層每一筆都得把內層整個掃一遍。拿一個很實際的資料品質檢查來試：「有沒有兩個帳號用同一個 email 註冊？」這是 customers 自己 JOIN 自己，而 `email` 沒有索引。

<ac-terminal src="./runs/nl-no-index.json" step="1-3" rows="20">
</ac-terminal>

- **第 1 步**：規劃器選 Hash Join，15.934 ms 就做完。`Rows Removed by Join Filter: 50000`：每個 email 都在雜湊表裡找到自己，再被 `a.id <> b.id` 濾掉，所以 0 筆，沒有重複。Hash Join 不需要索引，email 有沒有索引都不影響它。
- **第 2 步**：關掉 Hash Join 與 Merge Join，只剩 Nested Loop。三秒一到，`ERROR:  canceling statement due to statement timeout`，`Time: 3000.455 ms`。
- **第 3 步**：不執行、只看估計。內層是 `Materialize`（把 customers 存一份在記憶體，反覆從頭讀），`Join Filter` 要對每一對組合都算一次，總成本 `cost=0.00..43752255.00`，是 Hash Join（`3567.50`）的一萬兩千倍。

為什麼這麼慘？外層 5 萬筆，每一筆都要跟內層 5 萬筆比，總共 5 萬 × 5 萬 ＝ 25 億次比對——成本是兩邊筆數**相乘**（O(N×M)）。把其中一邊縮小，就看得出時間跟筆數成正比：

<ac-chart height="260">
<script type="application/json">
{
  "type": "bar",
  "title": "找重複 email：一邊 5 萬筆，另一邊 1,000／2,000／4,000 筆",
  "x": { "label": "另一邊的筆數" },
  "y": { "label": "執行時間中位數", "unit": "ms" },
  "labels": ["1,000 筆", "2,000 筆", "4,000 筆"],
  "series": [
    { "name": "Nested Loop（強制）", "values": [1078.46, 2159.521, 4321.981] },
    { "name": "Hash Join", "values": [2.927, 2.56, 2.929] }
  ],
  "note": "`bench` 3 次中位數（`runs/nl-no-index.json` 第 4 步）；postgres:18-alpine、2 CPU、預設設定；共用主機，時間有 ±20–30% 浮動。Hash Join 的長條只有 3 ms 左右，在這個尺度下幾乎看不見。"
}
</script>
</ac-chart>

<ac-run src="./runs/nl-no-index.json" step="4" max-lines="0"></ac-run>

筆數加倍，Nested Loop 的時間就加倍：1,000 筆 1078.460 ms、4,000 筆 4321.981 ms，每 5,000 萬次比對大約 1 秒。照這個斜率推算，完整的 5 萬 × 5 萬要 50 多秒；Hash Join 不管哪一種大小都在 3 ms 左右。

<ac-callout type="pitfall" title="Nested Loop 不是壞演算法，是「內層沒有索引＋外層很多」才壞">

前面「最後一天 115 筆」的查詢，Nested Loop 比 Hash Join 快約 16 倍。差別在內層：有索引時，外層每一筆只要讀 3 個索引頁；沒有索引時，每一筆都要掃完整張內層表。在計畫裡看到 Nested Loop 的內層是 `Seq Scan` 或 `Materialize`，而且外層的 `rows` 很大，就是警訊。

</ac-callout>

## 怎麼選：三種演算法的口訣

<ac-callout type="key" title="規劃器怎麼挑 JOIN 演算法">

- **一邊很少＋另一邊的 JOIN 鍵有索引 → Nested Loop**。實測：最後一天 115 筆，0.307 ms，比 Hash Join 快約 16 倍。
- **兩邊都大、等值條件、不要求順序 → Hash Join**。實測：三月 21,258 筆 × 5 萬位顧客，8.497 ms；不需要任何索引。
- **兩邊都已依 JOIN 鍵排好序（有索引），或結果要依 JOIN 鍵排序 → Merge Join**。實測：50 萬筆依顧客排序，119.901 ms，省掉一個 50 萬筆的 Sort。
- JOIN 條件不是等號（`<`、`BETWEEN`、`<>`）時，Hash Join 與 Merge Join 都不能用，只剩 Nested Loop。

</ac-callout>

這些規則的前提，是規劃器知道每一邊大約有幾筆。Nested Loop 只在外層很少時划算——如果規劃器**以為**外層只有 1 筆，實際卻有 5 萬筆呢？它會很有信心地選 Nested Loop，然後內層被執行 5 萬次。規劃器的估計從哪裡來、什麼時候會估錯，是下一單元的主題。

## 小測驗

<ac-quiz id="join-algorithms-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "計畫是 `Nested Loop`，底下第一個子節點是 `Index Scan using orders_created_at_idx on orders o (… rows=115.00 loops=1)`，第二個是 `Index Scan using customers_pkey on customers c (… rows=1.00 loops=115)`。哪個說法正確？", "options": ["customers 是外層，被掃了 1 次", "orders 是外層；customers 是內層，執行了 115 次、每次回傳 1 筆", "orders 是內層，執行了 115 次", "兩個子節點各自獨立執行一次，最後再合併"], "answer": 1, "explain": "JOIN 節點的第一個子節點是外層、第二個是內層。外層送出 115 筆訂單，內層就為每一筆執行一次，所以內層 `loops=115`；`rows=1.00` 是每次的平均。"},
  {"type": "single", "q": "`Hash` 節點顯示 `Buckets: 8192  Batches: 16  Memory Usage: 214kB`，`Buffers` 出現 `temp read=288 written=288`。這代表什麼？", "options": ["雜湊表建了 16 次，因為有 16 個城市", "雜湊表放不下，兩邊的資料依雜湊值切成 16 份輪流處理，暫時放不下的部分寫進暫存檔再讀回來", "查詢平行用了 16 個 worker", "雜湊表有 16 個桶子發生碰撞"], "answer": 1, "explain": "Batches 大於 1 表示 `work_mem`（乘上 `hash_mem_multiplier`）不夠放整張雜湊表。結果不變，但多了暫存檔的讀寫；實測三月營收從 8.481 ms 變成 12.185 ms。"},
  {"type": "match", "q": "配對情境與規劃器最可能選的演算法（JOIN 條件都是 `o.customer_id = c.id`）：", "pairs": [["列出最後一天 115 筆訂單與顧客名字（`customers.id` 有主鍵索引）", "Nested Loop"], ["三月 2 萬筆訂單依顧客城市加總營收", "Hash Join"], ["匯出全部 50 萬筆訂單，`ORDER BY c.id`，兩邊的 JOIN 鍵都有索引", "Merge Join"]], "explain": "外層少＋內層有索引 → Nested Loop；兩邊都大、只要等值配對 → Hash Join；兩邊都能依 JOIN 鍵有序讀出、結果又要依它排序 → Merge Join。三個都是本單元實測過的規劃器選擇。"},
  {"type": "single", "q": "內層節點顯示 `actual time=0.004..0.004 rows=1.00 loops=115`。這個節點總共輸出幾筆、大約花了多少時間？", "options": ["1 筆、0.004 ms", "115 筆、約 0.46 ms", "115 筆、0.004 ms", "1 筆、約 0.46 ms"], "answer": 1, "explain": "`rows` 與 `actual time` 都是每次執行的平均，要乘上 `loops`：1 × 115 ＝ 115 筆，0.004 × 115 ≈ 0.46 ms。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="join-algorithms-practice" title="在自己的機器上做一次">

- [ ] 還沒有 shop 資料庫的話，照[第 1 單元](../slow-query/)的練習起容器、灌資料。進 `docker exec -it pg psql`，執行本單元第一步的兩行 `CREATE INDEX IF NOT EXISTS …` 與 `ANALYZE orders;`，應該看到 `CREATE INDEX`（已經建過的話是 `NOTICE: relation … already exists, skipping`）
- [ ] 對「最後一天的訂單＋顧客名字」跑 `EXPLAIN ANALYZE`：應該是 `Nested Loop`，內層 `Index Scan using customers_pkey` 的那一行有 `loops=115`
- [ ] 對三月各城市營收跑 `EXPLAIN ANALYZE`，找到 `Buckets: 65536  Batches: 1`；接著 `SET work_mem = '64kB';` 再跑一次，應該變成 `Batches: 16`，`Buffers` 多出 `temp read=… written=…`。做完 `RESET work_mem;`
- [ ] 同一個連線裡 `SET enable_hashjoin = off; SET enable_mergejoin = off;`，對三月營收跑 `SELECT * FROM bench($$…$$, 9);`：`plan` 欄應該出現 `Nested Loop`（還可能有 `Memoize`），中位數大約是原本的兩倍。做完 `RESET ALL;`
- [ ] 故意出錯：`SET enable_hashjoin = off; SET enable_mergejoin = off; SET statement_timeout = '3s';` 後跑找重複 email 的查詢，3 秒後應該看到 `ERROR:  canceling statement due to statement timeout`。`RESET ALL;` 再跑一次，應該在幾十毫秒內回傳 0 筆（如果幾乎立刻就完成，先用 `\d customers` 看看是不是還留著上一單元在 email 上建的索引——那正是「內層有索引」的效果）

</ac-checklist>

## 小結與下一步

- JOIN 節點的第一個子節點是外層、第二個是內層；`loops` 是內層被執行的次數，`rows` 與 `actual time` 都要乘上它。
- Nested Loop 的成本是「外層筆數 × 內層每次的成本」，外層少、內層有索引時最快；Hash Join 先建表再探測，不需要索引，`Batches` 大於 1 代表記憶體不夠、動用了暫存檔；Merge Join 靠兩邊已排序，順便省掉 `ORDER BY` 的排序。
- 三個實測查詢規劃器都選對了，因為它對每一邊的筆數估得準。

估計一旦錯了，選擇就跟著錯。下一單元：[統計資訊與 ANALYZE](../statistics/)，看規劃器的估計從哪裡來，以及估錯時怎麼修。
