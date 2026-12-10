---
title: 複合索引：欄位順序決定能不能用
summary: 同樣是 customer_id 與 created_at 兩個欄位，排成 (customer_id, created_at) 時「我的訂單」頁讀 16 個頁面、不用排序；排反了可能整張表掃一遍。用 36 筆真實索引項目看懂排序方式，再實測四種索引、skip scan 與 INCLUDE。
duration: 18
objectives:
  - 說出複合索引的排序方式（先依第一欄，第一欄相同再依第二欄），判斷一個 `WHERE`／`ORDER BY` 能用到索引裡連續的哪一段
  - 依「等值條件在前、範圍條件在後」排欄位順序，並用 `bench` 與 `Buffers` 實測比較兩種順序
  - 用一個複合索引同時滿足篩選與 `ORDER BY … LIMIT`，讓計畫裡的 `Sort` 節點消失
  - 認識 PostgreSQL 18 的 B-tree skip scan（`Index Searches`）與 `INCLUDE` 覆蓋索引
prereqs:
  - 讀過[B-tree 索引怎麼找到一筆資料](../btree/)：葉頁面依鍵排序、彼此鏈結，範圍查找是找到起點後往右走
  - 讀過[Seq Scan、Index Scan、Bitmap Scan：規劃器怎麼選](../scan-types/)：會看 `Buffers`、`Rows Removed by Filter`、`Index Cond`
---

上一單元的查詢條件都只有一個欄位。真實的頁面很少這麼單純：「小島選物」的「我的訂單」頁要顯示某位顧客某段時間的訂單、新的在前、一頁 20 筆。

```sql
SELECT * FROM orders
WHERE customer_id = 3
  AND created_at >= '2025-06-01' AND created_at < '2025-07-01'
ORDER BY created_at DESC
LIMIT 20;
```

兩個欄位都有條件，還要排序。該建 `(customer_id)`、`(created_at)`，還是把兩個欄位放進同一個**複合索引（composite index）**？如果是複合索引，哪個欄位在前？在這張 50 萬筆的表上實測，四種索引跑第一頁最快 0.013 ms、最慢 1.044 ms，差了 80 倍。先動手看索引裡的項目是怎麼排的。

## 先玩：索引裡的項目怎麼排

複合索引的項目先依第一欄排序，第一欄相同時再依第二欄排序。下面是從真實的 `orders` 抽出的 36 筆索引項目。先切換欄位順序，看同一批項目怎麼重新排列；再選查詢條件，看索引要讀哪幾格。

<ac-widget src="./widgets/composite.js" height="1200" title="複合索引的排序與讀取範圍">

複合索引 `(customer_id, created_at)` 先依 customer_id 排，同一位顧客再依時間排；`(created_at, customer_id)` 則先依時間排。以從 orders 抽出的 36 筆項目為例（顧客 3、4 每 50 筆取 1 筆，加上顧客 4240–4244 的全部訂單，2025 年 5–7 月），索引要讀的項目如下：

| 條件 | `(customer_id, created_at)` | `(created_at, customer_id)` |
|---|---|---|
| `customer_id = 3` | 一段連續的 12 筆，全部符合 | 從頭掃到尾 36 筆，符合 12 筆 |
| `created_at` 在 6 月 | 從頭掃到尾 36 筆，符合 17 筆 | 一段連續的 17 筆，全部符合 |
| `customer_id = 3` 且 6 月 | 一段連續的 5 筆，全部符合 | 讀整個 6 月 17 筆，符合 5 筆 |
| `customer_id IN (3, 4242)` | 兩段共 15 筆，全部符合 | 從頭掃到尾 36 筆，符合 15 筆 |
| `customer_id = 3` 最新 5 筆 | 倒著讀 5 筆就停，不用排序 | 倒著讀 7 筆才湊滿 5 筆，不用排序 |
| `customer_id = 4242` 最新 5 筆 | 倒著讀 3 筆（只有 3 筆） | 倒著讀完 36 筆，只找到 3 筆 |
| `IN (3, 4242)` 最新 5 筆 | 讀兩段 15 筆，排序後取前 5 筆 | 倒著讀 7 筆湊滿 5 筆，不用排序 |

</ac-widget>

操作時注意三件事：

- **等值條件在第一欄，符合的項目才會擠在一起。** `customer_id = 3` 在 `(customer_id, created_at)` 裡是連續的 12 筆；換成 `(created_at, customer_id)`，同一批項目散在整個索引裡，只能從頭掃到尾。
- **第一欄是範圍條件時，第二欄只能拿來過濾。** `customer_id = 3` 且 6 月：customer_id 在前時讀 5 筆、5 筆都符合；created_at 在前時要讀整個 6 月的 17 筆，再丟掉 12 筆。
- **索引本身就有順序，ORDER BY 跟著索引走就不用排序。** 「排序＋LIMIT」那一排，只有兩段要合併的 `IN (3, 4242)` 碰上 `(customer_id, created_at)` 時，才得全部取出再排序。

每個組合下方的「真機上的計畫」，是同一個條件在 50 萬筆的 `orders` 上真的跑出來的 EXPLAIN。縮小版裡「從頭掃到尾」的三個組合，真機上規劃器都乾脆改走 Seq Scan，整張表讀一遍。

<ac-callout type="note" title="這 36 筆項目從哪來" collapsed>

用下面這個查詢從 `orders` 抽出來，widget 直接讀這份實跑紀錄。顧客 3、4 的訂單太多（6 月各有兩百筆左右），所以每 50 筆取 1 筆。

<ac-run src="./runs/sample.json" max-lines="12"></ac-run>

</ac-callout>

## 最左前綴：索引能用的是「從第一欄開始」的條件

[第 2 單元](../btree/)看過，B-tree 的葉頁面依鍵排序，範圍查找是「找到起點、往右走到終點」。複合索引的鍵是一組值，比較時先比第一欄，相同才比第二欄——和電話簿先依姓、同姓再依名排一樣。知道姓，翻到那一段就好；知道姓和名，那一段裡再翻到名字；只知道名，得整本翻完。

所以索引 `(a, b)` 能拿來**縮小讀取範圍**的條件，必須從第一欄開始：`a`、`a` 加 `b` 都可以，只有 `b` 就不行。這叫**最左前綴（leftmost prefix）**。還有一個細節：`a` 是範圍條件（`>=`、`<`、`BETWEEN`）時，範圍裡的 `b` 不再有序，`b` 的條件只能逐筆檢查——所以等值條件的欄位要排在範圍條件前面。

## 實測：同一個查詢，四種索引

回到「我的訂單」頁的兩個查詢：顧客 3 在 6 月的全部訂單（198 筆），以及加上 `ORDER BY created_at DESC LIMIT 20` 的第一頁。四種索引每次只留一個，各跑 `bench` 9 次。

<ac-chart id="four-indexes-time" height="300">
<script type="application/json">
{
  "type": "bar",
  "horizontal": true,
  "title": "顧客 3 在 6 月的訂單：四種索引的執行時間",
  "x": { "label": "索引" },
  "y": { "label": "執行時間（中位數）", "unit": "ms" },
  "labels": ["(customer_id)", "(created_at)", "(customer_id, created_at)", "(created_at, customer_id)"],
  "series": [
    { "name": "6 月全部（198 筆）", "values": [1.007, 0.833, 0.040, 0.182] },
    { "name": "最新 20 筆（LIMIT 20）", "values": [1.044, 0.088, 0.013, 0.026] }
  ],
  "note": "`bench` 9 次中位數，紀錄 `runs/four-indexes.json`；postgres:18-alpine、2 CPU、預設設定；共用主機，時間有 ±20–30% 浮動。沒有索引時兩個查詢都是 Parallel Seq Scan：8.143 ms 與 9.291 ms（沒畫進來，否則其他長條會看不見）。"
}
</script>
</ac-chart>

<ac-chart id="four-indexes-buffers" height="300">
<script type="application/json">
{
  "type": "bar",
  "horizontal": true,
  "title": "同樣的查詢讀了幾個頁面（Buffers）",
  "x": { "label": "索引" },
  "y": { "label": "Buffers（shared hit＋read）", "unit": "頁" },
  "labels": ["(customer_id)", "(created_at)", "(customer_id, created_at)", "(created_at, customer_id)"],
  "series": [
    { "name": "6 月全部（198 筆）", "values": [2887, 228, 125, 203] },
    { "name": "最新 20 筆（LIMIT 20）", "values": [2887, 24, 16, 24] }
  ],
  "note": "同一份紀錄裡 `EXPLAIN (ANALYZE, COSTS OFF)` 最上層節點的 `Buffers`。整張 orders 是 4,086 頁。"
}
</script>
</ac-chart>

- **`(customer_id, created_at)`**：0.040 ms，第一頁只要 0.013 ms。索引只讀 4 頁就框出剛好 198 筆，其餘 121 頁是回資料表本體（heap）拿這些訂單。
- **`(customer_id)`**：索引先找出顧客 3 的全部 5,005 筆，回表讀了 2,880 個資料表頁面，才用 `Filter` 丟掉不是 6 月的 `Rows Removed by Filter: 4807`。1.007 ms，是複合索引的 25 倍。
- **`(created_at)`**：反過來先讀整個 6 月，再一筆一筆回表檢查 customer_id。頁數只有 228（6 月的訂單在表裡本來就擠在相鄰的頁面），但檢查了兩萬多筆。
- **`(created_at, customer_id)`**：一樣要讀整個 6 月，但 customer_id 就在索引裡，不必回表就能丟掉別的顧客。0.182 ms，比 `(created_at)` 快 4.6 倍，仍是排對順序的 4.5 倍。

後兩者的差別在計畫裡看得到：`customer_id = 3` 出現在 `Filter`（回表之後才檢查），還是 `Index Cond`（在索引裡就檢查）。

<ac-run src="./runs/filter-vs-cond.json" step="1-2" max-lines="0"></ac-run>

<ac-callout type="note" title="圖表的原始量測：四種索引各跑一次 bench 與 EXPLAIN" collapsed>

<ac-run src="./runs/four-indexes.json" max-lines="0"></ac-run>

</ac-callout>

## ORDER BY 跟著索引走：Sort 節點消失

「我的訂單」頁平常不帶日期，只要最新 20 筆：`WHERE customer_id = 3 ORDER BY created_at DESC LIMIT 20`。這裡加了 `COSTS OFF`，省掉估計成本，輸出短一點。

<ac-compare>
<ac-pane label="只有 (customer_id)" tone="bad">

<ac-run src="./runs/sort-vs-backward.json" step="1" max-lines="0"></ac-run>

取出顧客 3 的全部 5,005 筆（`rows=5005.00`），交給 `Sort` 挑出最新的 20 筆。

</ac-pane>
<ac-pane label="(customer_id, created_at)" tone="good">

<ac-run src="./runs/sort-vs-backward.json" step="2" max-lines="0"></ac-run>

沒有 `Sort`：`Index Scan Backward` 倒著讀，第 20 筆就停（`rows=20.00`）。

</ac-pane>
</ac-compare>

左邊的 `Sort Method: top-N heapsort` 已經是聰明的排序：只留一個 20 筆的堆積，不必把 5,005 筆完整排好。但它還是得等 5,005 筆全部取出才能開始，`Buffers` 是 2,890 頁、2.959 ms。右邊的顧客 3 在索引裡已經依時間排好，B-tree 的葉頁面左右都有鏈結，從這一段的尾端往回走就是新到舊；`Limit` 拿到 20 筆就不再要資料，15 頁、0.048 ms。

把 ORDER BY 的欄位接在等值欄位後面，索引的順序就是輸出的順序。這也是「我的訂單」頁該用 `(customer_id, created_at)` 的第二個理由。

## 第一欄沒有條件：PostgreSQL 18 的 skip scan

最左前綴說「只有第二欄就不行」，但 PostgreSQL 18 加了一個例外。先猜猜看。

<ac-reveal prompt="只有 `(customer_id, created_at)` 這個索引，查 6 月 15 日一天的訂單（`WHERE created_at >= '2025-06-15' AND created_at < '2025-06-16'`，不帶 customer_id），規劃器會用這個索引嗎？">

不會。規劃器選了 Parallel Seq Scan，把 4,086 頁全部讀一遍：

<ac-run src="./runs/skip-scan.json" step="1" max-lines="0"></ac-run>

關掉 Seq Scan、逼它走索引，才看得出原因。`Index Searches: 7`，只從根往下找了 7 次，看起來很省；但 Bitmap Index Scan 的 `Buffers: shared hit=21 read=1847`，共 1,868 頁，而這棵索引總共 1,928 頁——幾乎整棵讀完。每位顧客在這一天最多一兩筆，這一天的項目散在索引的每一頁，沒有地方可以跳過。

<ac-run src="./runs/skip-scan.json" step="2-3" max-lines="0"></ac-run>

兩條路各量 9 次：Seq Scan 8.844 ms，強制走索引 4.809 ms。在這台資料全在記憶體裡的沙盒上，硬走索引其實快一點；規劃器估算時把讀索引頁當成隨機讀（預設 `random_page_cost = 4`，是循序讀的 4 倍），算起來比較貴。不管走哪條路，都是把整個結構讀過一遍的量級。

</ac-reveal>

<ac-reveal prompt="換成 `(status, created_at)`，同一個只查 created_at 一天的條件呢？status 只有 5 種值。">

用得上，而且規劃器自己選了它：`Index Searches: 11`，Bitmap Index Scan 只讀 44 頁（`hit=24 read=20`），`bench` 中位數 0.056 ms，比上一題的 Seq Scan 快 150 多倍。

<ac-run src="./runs/skip-scan.json" step="4-5" max-lines="0"></ac-run>

這就是 PostgreSQL 18 新增的 **B-tree skip scan**：第一欄沒有條件時，對第一欄的每一個值各做一次「跳進去、讀那一天、再跳到下一個值」，大約每種 status 兩次搜尋，加起來 11 次。第一欄的不同值越少越划算：status 5 種，跳 11 次；customer_id 有 49,999 種、每位只有幾筆，跳不出去，等於整棵讀完。PostgreSQL 17 以前沒有這個功能，條件不含第一欄時只能把整棵索引掃一遍，或乾脆不用（見 [PostgreSQL 18 release notes](https://www.postgresql.org/docs/18/release-18.html) 的「Allow skip scans of btree indexes」）。

</ac-reveal>

## 常見的坑：順序放反、重複建索引

<ac-callout type="pitfall" title="customer_id 明明在索引裡，卻還是 Seq Scan">

只建了 `(created_at, customer_id)`，查顧客 4242 的訂單。customer_id 在索引裡，但不在第一欄：

<ac-terminal src="./runs/wrong-order.json" rows="18">
</ac-terminal>

第 1 步是 Parallel Seq Scan，三個程序各丟掉約 `Rows Removed by Filter: 166664` 筆。第 2 步強制走索引，`Index Cond: (customer_id = 4242)` 看起來有用上，但 `Buffers: shared hit=18 read=1918`：1,936 頁，整棵索引從頭讀到尾，9.365 ms，和 Seq Scan 的 8.896 ms 差不多。第 3 步換成 `(customer_id, created_at)`，同一個查詢 12 頁、0.059 ms。

</ac-callout>

另一個常見的情況是建了 `(customer_id, created_at)` 之後，又為了 `WHERE customer_id = ?` 另建一個 `(customer_id)`。依最左前綴，單欄索引能做的事複合索引都做得到：

<ac-terminal src="./runs/redundant.json" rows="16">
</ac-terminal>

單欄的 `orders_customer_id_idx` 比較小（4568 kB，同一位顧客的重複鍵會被壓縮），兩個都在時規劃器挑它；刪掉之後改用複合索引，讀的頁面一樣是 12 頁（索引 3 頁＋資料表 9 頁）。多一個索引就多佔空間，每次 INSERT 也多維護一棵樹（[第 2 單元](../btree/)量過寫入的代價），換來的幾乎是零。反過來不成立：有 `(customer_id)` 取代不了 `(customer_id, created_at)`。

## INCLUDE：讓索引直接回答

「我的訂單」頁其實只顯示日期、金額與狀態。前面的 `(customer_id, created_at)` 框出 198 筆之後，還要讀 121 個資料表頁面去拿 `amount`、`status`。把這兩欄用 `INCLUDE` 放進索引：

<ac-run src="./runs/include.json" step="1-3" max-lines="0"></ac-run>

- 計畫變成 `Index Only Scan`，`Heap Fetches: 0`：一筆都沒有回表。`Buffers` 從 125 頁降到 5 頁，`bench` 從 0.045 ms 降到 0.019 ms。
- `Heap Fetches: 0` 的前提是資料表剛 VACUUM 過，visibility map 把這些頁面標成「全部可見」，見[第 3 單元](../scan-types/)。
- 代價是索引從 15 MB 長到 24 MB。`INCLUDE` 的欄位只存在葉頁面，不參與排序，也不能拿來縮小範圍；它只用來讓查詢不必回表。

<ac-callout type="key" title="排複合索引欄位順序的規則">

1. **等值條件的欄位在前，範圍條件的欄位在後**：`WHERE customer_id = ? AND created_at >= ?` → `(customer_id, created_at)`。
2. **ORDER BY 的欄位接在等值欄位之後**：索引的順序就是輸出的順序，省掉 `Sort`，`LIMIT` 讀夠就停。
3. **最左前綴**：`(a, b)` 能服務 `a`、`a` 加 `b` 的條件；只有 `b` 時要看 `a` 有幾種值——很少（status 5 種）可以 skip scan，很多（customer_id 近 5 萬種）就等於整棵掃。
4. **熱門查詢只要少數欄位時**，用 `INCLUDE` 換 Index Only Scan；代價是索引變大、寫入變慢。

</ac-callout>

## 小測驗

<ac-quiz id="composite-index-quiz">
<script type="application/json">
{"questions": [
  {"type": "multi",
   "q": "只有索引 `(customer_id, created_at)`。下面哪些條件能讓索引只讀**一段（或幾段）連續的範圍**，而不是從頭掃到尾？",
   "options": ["`WHERE customer_id = 42`", "`WHERE customer_id = 42 AND created_at >= '2025-01-01'`", "`WHERE created_at >= '2025-01-01' AND created_at < '2025-01-02'`", "`WHERE customer_id IN (7, 8, 9)`"],
   "answer": [0, 1, 3],
   "explain": "前兩個從第一欄開始（最左前綴）：顧客 42 是一段，再加上時間條件是其中更小的一段。`IN` 的每個值各找一次起點，是 3 段連續範圍（EXPLAIN 會寫 `Index Searches: 3`）。只有 created_at 的條件跳過了第一欄，這一天的項目散在每一位顧客底下；前面實測 6 月 15 日那一天，規劃器選了 Seq Scan，強制走索引也讀了 1,868 頁、幾乎整棵索引。"},
  {"type": "single",
   "q": "客服後台常跑 `WHERE status = 'pending' AND created_at >= now() - interval '7 days'`。只能建一個索引，選哪個？",
   "options": ["`(created_at, status)`", "`(status, created_at)`", "`(status)`", "`(created_at)`"],
   "answer": 1,
   "explain": "等值條件在前、範圍條件在後：pending 的項目擠在一段裡、再依時間排好，最近 7 天是其中連續的一小段，讀到的都符合。`(created_at, status)` 要讀最近 7 天所有狀態的項目再逐筆過濾 status；單欄索引則得回表才能檢查另一個條件。"},
  {"type": "single",
   "q": "有 `(customer_id, created_at)` 時，`WHERE customer_id = 3 ORDER BY created_at DESC LIMIT 20` 的計畫裡沒有 `Sort` 節點。為什麼？",
   "options": ["規劃器看 LIMIT 很小就跳過排序，結果的順序不保證正確", "顧客 3 的項目在索引裡已經依 created_at 排好，倒著讀就是新到舊，讀到第 20 筆就停", "`top-N heapsort` 被合併進 Index Scan 節點，只是沒有顯示", "PostgreSQL 18 會快取上一次的排序結果"],
   "answer": 1,
   "explain": "複合索引先依 customer_id、再依 created_at 排序，所以顧客 3 那一段本身就是時間順序。`Index Scan Backward` 從這一段的尾端往回走，`Limit` 拿到 20 筆就停：實測 15 頁、0.048 ms。只有 `(customer_id)` 時要取出全部 5,005 筆再 `top-N heapsort`，2,890 頁、2.959 ms。"},
  {"type": "single",
   "q": "只查 `created_at` 一天的範圍，不帶第一欄。PostgreSQL 18 的 skip scan 在哪個索引上划算？",
   "options": ["`(customer_id, created_at)`：customer_id 有 49,999 種值", "`(status, created_at)`：status 只有 5 種值", "兩個都一樣划算：有了 skip scan，第一欄是什麼已經不重要", "兩個都用不上：skip scan 只適用於等值條件"],
   "answer": 1,
   "explain": "skip scan 對第一欄的每個值各跳一次。status 只有 5 種值：`Index Searches: 11`、只讀 44 頁、0.056 ms。customer_id 近 5 萬種、每位顧客只有幾筆，沒有東西可以跳過：強制走索引時 `Index Searches: 7`，卻讀了 1,868 頁（整棵索引 1,928 頁），規劃器寧可選 Seq Scan。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="composite-index-lab" title="在自己的 shop 資料庫上做一次">

- [ ] 還沒有 shop 資料庫的話，照[第 1 單元](../slow-query/)的練習起容器、灌資料，再用 `docker exec -it pg psql` 進入 psql，提示字元是 `shop=#`
- [ ] 建一個順序放反的索引 `CREATE INDEX ON orders (created_at, customer_id);`，執行 `EXPLAIN ANALYZE SELECT * FROM orders WHERE customer_id = 4242;`：應該看到 `Parallel Seq Scan` 與 `Rows Removed by Filter: 166664`
- [ ] `DROP INDEX orders_created_at_customer_id_idx;`，改建 `CREATE INDEX ON orders (customer_id, created_at);`，執行 `EXPLAIN ANALYZE SELECT * FROM orders WHERE customer_id = 3 ORDER BY created_at DESC LIMIT 20;`：應該看到 `Index Scan Backward using orders_customer_id_created_at_idx` 與 `rows=20.00`，沒有 `Sort` 節點
- [ ] 再建 `CREATE INDEX ON orders (customer_id, created_at) INCLUDE (amount, status);`，對 `SELECT created_at, amount, status FROM orders WHERE customer_id = 3 AND created_at >= '2025-06-01' AND created_at < '2025-07-01';` 執行 `EXPLAIN ANALYZE`：應該看到 `Index Only Scan` 與 `Heap Fetches: 0`
- [ ] 建 `CREATE INDEX ON orders (status, created_at);`，對 `SELECT * FROM orders WHERE created_at >= '2025-06-15' AND created_at < '2025-06-16';` 執行 `EXPLAIN ANALYZE`：應該看到 `Bitmap Index Scan on orders_status_created_at_idx` 與 `Index Searches: 11`

</ac-checklist>

做完想回到只有主鍵的狀態：`DROP INDEX orders_customer_id_created_at_idx, orders_customer_id_created_at_amount_status_idx, orders_status_created_at_idx;`，之後 `\di` 只剩 `customers_pkey` 與 `orders_pkey`。

## 小結與下一步

複合索引先依第一欄、再依第二欄排序，所以能用來縮小範圍的條件必須從第一欄開始；等值條件在前、範圍條件在後，「我的訂單」頁的查詢就是一段剛好的連續範圍。把 ORDER BY 的欄位接在等值欄位後面，連 `Sort` 都省掉，`LIMIT` 讀夠就停；第一欄沒有條件時，PostgreSQL 18 的 skip scan 只在第一欄的值很少時划算。

索引排對了，查詢的寫法也可能讓它用不上：對欄位套函式、型別不一致、`LIKE '%…'`。下一單元[讓索引失效的寫法](../index-pitfalls/)一個一個實測。
