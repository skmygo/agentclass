---
title: Seq Scan、Index Scan、Bitmap Scan：規劃器怎麼選
summary: 建了索引不代表一定會用。在 50 萬筆訂單上實測選擇度與資料排列（correlation）怎麼決定 Seq Scan、Index Scan、Bitmap Scan，手算 cost，再用 enable_* 驗證規劃器沒選的路是不是真的比較慢。
duration: 20
objectives:
  - 分辨 Seq Scan、Index Scan、Bitmap Index／Heap Scan、Index Only Scan 怎麼讀資料、各適合什麼情境
  - 用選擇度（selectivity）與資料的實體排列（correlation）解釋規劃器的選擇
  - 用 `pg_class` 的頁數與列數手算 Seq Scan 的 cost，並用 `SET enable_seqscan = off` 等參數驗證規劃器沒選的計畫
  - 說出 `Heap Fetches` 不是 0 的原因，以及 VACUUM 和 visibility map 的關係
prereqs:
  - 讀過[慢查詢現場：第一次讀 EXPLAIN ANALYZE](../slow-query/)：會讀 `rows`、`Buffers`、`Rows Removed by Filter`
  - 讀過[B-tree 索引怎麼找到一筆資料](../btree/)：索引查找只讀幾個頁面，範圍查找沿葉頁往右走
---

上一單元看到，B-tree 只要碰 4 個頁面就能從 50 萬筆裡找到一筆訂單。那是不是建了索引，查詢就一定走索引？在「小島選物」的 `orders` 上把 `customer_id`、`created_at`、`status`、`amount` 四個欄位都建好索引，同樣是 `SELECT * FROM orders WHERE …`：查顧客 4242 用的是 Bitmap Heap Scan；查 2025 全年（一半的訂單）還是 Index Scan；查 `status = 'delivered'` 卻把整張表讀一遍，索引擺著不用。

決定這件事的是規劃器（planner）。它每次都在幾種讀法之間算帳，挑估計成本最低的那個。先動手：勾選有哪些索引、換一個查詢，猜猜規劃器會怎麼做，再看真的跑出來的計畫。

## 先玩：查詢計畫模擬器

每一種「查詢 × 索引組合」都在 PostgreSQL 18 上真的跑過一次 `EXPLAIN ANALYZE`（共 28 種，見 `runs/plansim.json`）。一個查詢只會用到和它的條件有關的索引，所以模擬器只錄了相關索引的組合；另外在沙盒裡把 16 個查詢 × 16 種索引組合全部跑過 `EXPLAIN`，確認多勾不相關的索引時計畫完全不變。

<ac-widget src="./widgets/plan-sim.js" height="540" title="查詢計畫模擬器：勾索引、換條件、先猜再看">
<script type="application/json">
{"run": "plansim",
 "start": {"cond": "c4242", "idx": ["customer_id", "created_at", "status", "amount"]},
 "indexes": [
  {"col": "customer_id", "name": "orders_customer_id_idx"},
  {"col": "created_at", "name": "orders_created_at_idx"},
  {"col": "status", "name": "orders_status_idx"},
  {"col": "amount", "name": "orders_amount_idx"}
 ],
 "conds": [
  {"id": "c4242", "group": "顧客", "label": "顧客 4242 的訂單（9 筆）",
   "sql": "SELECT * FROM orders WHERE customer_id = 4242;", "uses": ["customer_id"],
   "cases": {
    "": {"step": 2, "why": "沒有可用的索引，只能把 4,086 頁全部讀過、逐筆比對。結果只有 9 筆，規劃器開了 2 個 worker 一起掃（`Gather`），三個程序各自丟掉約 16.7 萬筆（`Rows Removed by Filter: 166664` 是每個程序的平均）。"},
    "customer_id": {"step": 3, "why": "索引找到 9 個位置，分在 9 個頁面（`Heap Blocks: exact=9`），索引本身只碰了 3 個頁面。為什麼不是 Index Scan？`customer_id` 和資料的實體位置毫無關係，規劃器假設每次回資料表都是隨機讀取，先把位置依頁面排好再讀，估起來稍微便宜一點。筆數這麼少時，兩種做法差別很小。"}
   }},
  {"id": "c3", "group": "顧客", "label": "大客戶 3 的訂單（5,005 筆）",
   "sql": "SELECT * FROM orders WHERE customer_id = 3;", "uses": ["customer_id"],
   "cases": {
    "": {"step": 4, "why": "同樣是平行的 Seq Scan。沒有索引時，不管要找 9 筆還是 5,005 筆都是讀完 4,086 頁，時間和顧客 4242 差不多。"},
    "customer_id": {"step": 5, "why": "同一個索引、同一種計畫，但 5,005 筆散在 2,880 個頁面（`Heap Blocks: exact=2880`），是整張表的七成。大客戶的訂單平均分布在兩年裡，幾乎每兩頁就有一筆，所以只比沒有索引快兩三倍，不像顧客 4242 差了幾十倍。"}
   }},
  {"id": "d1", "group": "日期範圍（created_at）", "label": "2025-03-01 這一天（686 筆）",
   "sql": "SELECT * FROM orders\nWHERE created_at >= '2025-03-01' AND created_at < '2025-03-02';", "uses": ["created_at"],
   "cases": {
    "": {"step": 6, "why": "沒有 `created_at` 索引：平行 Seq Scan 讀完整張表。"},
    "created_at": {"step": 7, "why": "訂單依時間寫入，同一天的 686 筆在資料表裡也排在一起。Index Scan 沿著索引往下讀，回資料表時頁面剛好是連續的，總共只碰 12 個頁面。欄位順序和實體順序一致時，Index Scan 最划算。"}
   }},
  {"id": "m1", "group": "日期範圍（created_at）", "label": "2025 年 3 月（21,258 筆，4%）",
   "sql": "SELECT * FROM orders\nWHERE created_at >= '2025-03-01' AND created_at < '2025-04-01';", "uses": ["created_at"],
   "cases": {
    "": {"step": 8, "why": "平行 Seq Scan，和查一天差不多久：Seq Scan 的工作量只看表有多大，不看要拿幾筆。"},
    "created_at": {"step": 9, "why": "兩萬多筆，仍然是 Index Scan：3 月的訂單連續放在資料表的一小段，總共只碰 236 個頁面（索引加資料），不到整張表 4,086 頁的 6%。"}
   }},
  {"id": "y", "group": "日期範圍（created_at）", "label": "2025 全年（249,029 筆，約一半）",
   "sql": "SELECT * FROM orders\nWHERE created_at >= '2025-01-01' AND created_at < '2026-01-01';", "uses": ["created_at"],
   "cases": {
    "": {"step": 10, "why": "要拿一半的資料：沒有索引時是**單一程序**的 Seq Scan，沒有開平行。worker 每交回一筆都要算傳輸成本（`parallel_tuple_cost`），要交回 25 萬筆時，平行反而不划算。"},
    "created_at": {"step": 11, "why": "一半的資料還是 Index Scan：`created_at` 和實體順序完全一致（correlation = 1），沿索引讀就等於從 2025 年的第一頁循序讀到最後一頁（`Buffers: shared hit=2720`）。實測和 Seq Scan 差不多；比例再高（75%），規劃器就改用 Seq Scan，見下方的交叉點圖。"}
   }},
  {"id": "canc", "group": "訂單狀態（status）", "label": "status = 'cancelled'（5,009 筆，1%）",
   "sql": "SELECT * FROM orders WHERE status = 'cancelled';", "uses": ["status"],
   "cases": {
    "": {"step": 12, "why": "沒有 `status` 索引：平行 Seq Scan。"},
    "status": {"step": 13, "why": "只有 1% 的訂單，但取消的訂單平均散在兩年裡：5,009 筆分在 2,881 頁（`Heap Blocks: exact=2881`）。Bitmap Scan 先把位置依頁面排好，每頁只讀一次，比讀整張表快兩倍多。"}
   }},
  {"id": "deliv", "group": "訂單狀態（status）", "label": "status = 'delivered'（399,661 筆，80%）",
   "sql": "SELECT * FROM orders WHERE status = 'delivered';", "uses": ["status"],
   "cases": {
    "": {"step": 14, "why": "80% 的訂單：單一程序的 Seq Scan，讀完 4,086 頁、丟掉 100,339 筆不是 delivered 的。"},
    "status": {"step": 15, "why": "索引就在那裡，規劃器還是選 Seq Scan：幾乎每一頁都有要的列，透過索引一筆一筆找只會多做事。這不是索引壞了，而是規劃器算過帳。強制用索引會怎樣，見下方「有索引卻沒用」。"}
   }},
  {"id": "an", "group": "金額（amount）", "label": "金額 1000–1010（1,126 筆）",
   "sql": "SELECT * FROM orders WHERE amount BETWEEN 1000 AND 1010;", "uses": ["amount"],
   "cases": {
    "": {"step": 16, "why": "沒有 `amount` 索引：平行 Seq Scan。"},
    "amount": {"step": 17, "why": "`amount` 是隨機的：1,126 筆分在 980 個頁面（`Heap Blocks: exact=980`），幾乎每筆都在不同頁。Bitmap 先把頁面排序，同一頁不會讀兩次，讀取也順著實體順序走。"}
   }},
  {"id": "aw", "group": "金額（amount）", "label": "金額 1000–1500（50,402 筆，10%）",
   "sql": "SELECT * FROM orders WHERE amount BETWEEN 1000 AND 1500;", "uses": ["amount"],
   "cases": {
    "": {"step": 18, "why": "5 萬筆：單一程序的 Seq Scan（要交回的列多，平行不划算）。"},
    "amount": {"step": 19, "why": "只要 10% 的訂單，卻是**每一頁**都要讀：`Heap Blocks: exact=4086` 就是整張表。隨機欄位的 10% 會碰到幾乎所有頁面；同樣比例換成 `created_at`，只會碰到一成的頁面。Bitmap 只檢查被標記的列，所以比 Seq Scan 略快一些。"}
   }},
  {"id": "pm", "group": "兩個條件", "label": "pending 且在 3 月（643 筆）",
   "sql": "SELECT * FROM orders\nWHERE status = 'pending'\n  AND created_at >= '2025-03-01' AND created_at < '2025-04-01';", "uses": ["status", "created_at"],
   "cases": {
    "": {"step": 20, "why": "兩個條件都沒有索引：平行 Seq Scan，每一列檢查兩個條件。"},
    "status": {"step": 21, "why": "只有 `status` 索引：先找出全部 14,997 筆 pending，分在 3,985 頁，讀完才用 `Filter` 丟掉不在 3 月的 14,354 筆。"},
    "created_at": {"step": 22, "why": "只有 `created_at` 索引：Index Scan 讀 3 月連續的 21,258 筆，用 `Filter` 丟掉不是 pending 的 20,615 筆。丟得多，但頁面集中（236 個），反而比只用 `status` 索引快。"},
    "status+created_at": {"step": 23, "why": "兩個索引都在，規劃器仍然只用 `created_at`，和只有 `created_at` 時是同一個計畫：再掃一次 `status` 索引、收集 1.5 萬個位置，換不到多少好處。想讓兩個條件一起用上索引，要靠下一單元的複合索引。"}
   }},
  {"id": "c3canc", "group": "兩個條件", "label": "大客戶 3 的 cancelled（47 筆）",
   "sql": "SELECT * FROM orders\nWHERE customer_id = 3 AND status = 'cancelled';", "uses": ["customer_id", "status"],
   "cases": {
    "": {"step": 24, "why": "兩個條件都沒有索引：平行 Seq Scan，每一列檢查兩個條件。"},
    "customer_id": {"step": 25, "why": "只有 `customer_id` 索引：先取出顧客 3 的 5,005 筆（2,880 頁），再用 `Filter` 丟掉 4,958 筆不是 cancelled 的。"},
    "status": {"step": 26, "why": "只有 `status` 索引：先取出 5,009 筆 cancelled（2,881 頁），再丟掉 4,962 筆不是顧客 3 的。"},
    "customer_id+status": {"step": 27, "why": "兩個索引各建一張點陣圖，`BitmapAnd` 取交集（兩張圖都有的位置才留下），只剩 47 筆、47 頁要讀（`Heap Blocks: exact=47`）；單獨用一個索引都要讀兩千多頁。合併多個索引是 Bitmap Scan 獨有的本事，Index Scan 一次只能用一個索引。"}
   }},
  {"id": "ios", "group": "只取索引裡有的欄位", "label": "3 月，只取 created_at（21,258 筆）",
   "sql": "SELECT created_at FROM orders\nWHERE created_at >= '2025-03-01' AND created_at < '2025-04-01';", "uses": ["created_at"],
   "cases": {
    "": {"step": 28, "why": "沒有索引，只能平行 Seq Scan。"},
    "created_at": {"step": 29, "why": "只要 `created_at` 一個欄位，而它就在索引裡：Index Only Scan 不回資料表（`Heap Fetches: 0`），只碰 62 個頁面；`SELECT *` 的同一個條件要碰 236 個。`Heap Fetches` 什麼時候不是 0，見本頁最後一節。"}
   }}
 ]}
</script>

模擬器載入失敗時的重點（四個索引都建好時的計畫；時間是單次 `EXPLAIN ANALYZE` 的 Execution Time）：

| 查詢 | 規劃器選的計畫 | 有索引 | 沒有索引 |
|---|---|---|---|
| 顧客 4242（9 筆） | Bitmap Heap Scan，讀 9 頁 | 0.334 ms | 12.922 ms |
| 大客戶 3（5,005 筆） | Bitmap Heap Scan，讀 2,880 頁 | 3.812 ms | 10.423 ms |
| 2025-03-01 一天（686 筆） | Index Scan | 0.173 ms | 12.488 ms |
| 2025 全年（249,029 筆） | Index Scan | 23.344 ms | 21.102 ms |
| `status = 'delivered'`（80%） | Seq Scan（不用索引） | 29.660 ms | 29.407 ms |
| 金額 1000–1500（10%） | Bitmap Heap Scan，讀全部 4,086 頁 | 12.257 ms | 14.785 ms |
| 大客戶 3 的 cancelled（47 筆） | BitmapAnd 合併兩個索引，讀 47 頁 | 1.207 ms | 16.831 ms |
| 3 月只取 `created_at` | Index Only Scan | 1.212 ms | 12.789 ms |

</ac-widget>

玩的時候留意三件事，後面各用一節解釋：

- 顧客 4242 和大客戶 3 用同一個索引、同一種計畫，`Heap Blocks` 卻從 9 變成 2,880——**要拿多少列**（選擇度）決定值不值得走索引。
- `created_at` 拿一半的資料還是 Index Scan，`amount` 只拿 10% 就要讀遍每一頁——**這些列在資料表裡擠在一起還是散開**（correlation）一樣重要。
- 有索引的 `status = 'delivered'` 照樣 Seq Scan：規劃器不是「有索引就用」，而是比較估計的成本（cost）。

## 四種讀法

| 掃描 | 怎麼讀 | 適合 | 計畫裡的線索 |
|---|---|---|---|
| Seq Scan（循序掃描） | 從第一頁讀到最後一頁，每一列都檢查條件 | 要拿很大比例的列，或沒有可用的索引 | `Filter`、`Rows Removed by Filter` |
| Index Scan（索引掃描） | 在 B-tree 找到起點，沿葉節點一個一個取出項目，每個項目立刻回資料表本體（heap）讀那一列 | 拿很少的列；或欄位順序和實體順序一致 | `Index Cond` |
| Bitmap Index Scan ＋ Bitmap Heap Scan（點陣圖掃描） | 先掃完索引，把所有位置記在點陣圖上，再依頁面順序讀資料表 | 中等數量、散在各處的列；合併多個索引 | `Recheck Cond`、`Heap Blocks` |
| Index Only Scan（僅索引掃描） | 要的欄位全在索引裡，頁面「全部可見」時不回資料表 | 只取索引裡有的欄位 | `Heap Fetches` |

Index Scan 和 Bitmap Scan 的差別在回資料表的順序。Index Scan 照索引的順序走，索引裡相鄰的兩筆如果在資料表的兩端，就得來回跳；Bitmap Scan 多花一步先把位置整理成「哪幾頁、每頁哪幾列」，每一頁只讀一次、由前往後讀。以 `amount BETWEEN 1000 AND 1010` 為例：

<ac-run src="./runs/bitmap.json" step="1" max-lines="0"></ac-run>

<ac-steps title="Bitmap Scan 的三步：amount BETWEEN 1000 AND 1010">

```text ln
-- ① Bitmap Index Scan：掃索引，只記位置
for 項目 in orders_amount_idx 中 1000 ≤ amount ≤ 1010 的範圍:
    點陣圖[項目所在的頁號] 標記 項目的列號
-- ② 點陣圖本來就依頁號排列：位置自動按頁面排好
-- ③ Bitmap Heap Scan：依頁號由小到大讀資料表
for 頁號 in 點陣圖中有標記的頁（由小到大）:
    讀這一頁（每頁只讀一次）
    for 列號 in 這一頁被標記的列:
        精確標記 → 直接輸出；只記到頁（lossy）→ 整頁重新檢查條件（Recheck）
```

<ac-step title="① 掃索引，建點陣圖" lines="1-3" vars="找到的位置=1,126; 點陣圖上的頁=980; 已讀的頁=0; 輸出=0">

`Bitmap Index Scan` 只讀索引（`Buffers: shared hit=4`），找到 1,126 個位置（`rows=1126.00`），一筆資料都還沒讀。每個位置是「第幾頁的第幾列」，標記到點陣圖上。

</ac-step>

<ac-step title="② 位置按頁面排好" lines="4" vars="找到的位置=1,126; 點陣圖上的頁=980; 已讀的頁=0; 輸出=0">

點陣圖以頁號為單位，同一頁的幾筆合在一起：1,126 個位置只落在 980 頁。這一步不用另外排序，點陣圖本身就是依頁號排列的。

</ac-step>

<ac-step title="③ 依頁面順序讀資料表" lines="5-9" vars="找到的位置=1,126; 點陣圖上的頁=980; 已讀的頁=980; 輸出=1,126">

`Bitmap Heap Scan` 由小到大讀這 980 頁（`Heap Blocks: exact=980`），每頁只讀一次。`exact` 表示點陣圖記得每一列的精確位置，讀到就直接輸出；`Recheck Cond` 列在計畫裡，但只有 lossy 的頁面才真的重新檢查。

</ac-step>

</ac-steps>

點陣圖放在 `work_mem`（預設 4MB）裡。範圍放寬到 1000–1500、約 5 萬筆時，把 `work_mem` 降到 64kB 讓它放不下，部分頁面就只記「這一頁有」（lossy），讀到時整頁每一列都要重新檢查：

<ac-run src="./runs/bitmap.json" step="3" max-lines="0"></ac-run>

`Heap Blocks: exact=980 lossy=3106` 是兩種頁面各幾頁；`Rows Removed by Index Recheck: 340429` 是重新檢查後丟掉的列。同一個查詢在 4MB 下全部是 `exact=4086`、12.333 ms，這裡變成 21.184 ms。看到 `lossy` 時，先想到 `work_mem` 不夠。

## 選擇度：要拿幾成的資料

選擇度（selectivity）是「符合條件的列數 ÷ 總列數」。為了看出它怎麼影響三種掃描，用 `amount < 上限` 從 0.14% 一路拉到全部，在同一個 psql 連線裡用 `SET enable_*` 分別強制 Seq Scan、Index Scan、Bitmap Scan，每個點用 `bench` 量 9 次取中位數。為了公平，三種都關掉平行查詢、只用單一程序。

<ac-chart id="crossover-amount" height="300">
<script type="application/json">
{
  "type": "line",
  "title": "amount（完全隨機）：選擇度 vs 執行時間",
  "x": { "label": "選擇度（符合的列 ÷ 50 萬筆）" },
  "y": { "label": "執行時間（中位數）", "unit": "ms", "min": 0 },
  "labels": ["0.14%", "1%", "4.3%", "12%", "25%", "50%", "75%", "100%"],
  "series": [
    { "name": "Seq Scan（強制）", "values": [9.139, 9.232, 9.351, 10.077, 11.385, 13.577, 13.446, 13.349] },
    { "name": "Index Scan（強制）", "values": [0.080, 0.565, 2.678, 10.298, 23.221, 34.653, 52.567, 70.140] },
    { "name": "Bitmap Scan（強制）", "values": [0.174, 0.986, 2.353, 4.210, 7.909, 12.555, 16.268, 19.997] }
  ],
  "note": "`bench` 9 次中位數；postgres:18-alpine、2 CPU、預設設定，三種掃描都在 `max_parallel_workers_per_gather = 0` 下量；共用主機，時間有 ±20–30% 浮動。資料：`runs/crossover.json` 第 6–9 步。規劃器自己選（第 6 步）：0.14%–50% 用 Bitmap Scan，75% 以上用 Seq Scan。"
}
</script>
</ac-chart>

- **Seq Scan 幾乎是一條水平線**（9.139 → 13.349 ms）：不管要拿幾筆，都是讀完 4,086 頁。
- **Index Scan 隨選擇度直線往上衝**：`amount` 是隨機的，每取一筆就跳到另一個頁面。12% 時和 Seq Scan 打平（10.298 vs 10.077 ms），全部讀完要 70.140 ms，是 Seq Scan 的 5 倍。
- **Bitmap Scan 介於中間**：同一頁只讀一次，又是依頁面順序讀，一直撐到 50% 都還比 Seq Scan 快一點，75% 才被追過。

規劃器在 0.14%–50% 都選 Bitmap、75% 起改 Seq Scan，幾乎每一格都選中了最快的那條線；唯一的例外是 0.14% 和 1%，Index Scan 其實略快（0.080 vs 0.174 ms），但只差零點幾毫秒。

## 資料的排列：correlation

同樣拿四分之一的資料，換成 `created_at` 結果完全不同。差別在 `pg_stats` 的 correlation：欄位值的大小順序和資料在資料表裡的實體位置有多一致（1 是完全一致，0 是毫無關係）。訂單依時間寫入，`created_at` 是 1；`amount` 和 `customer_id` 接近 0：

<ac-run src="./runs/crossover.json" step="1" max-lines="0"></ac-run>

<ac-chart id="crossover-created" height="300">
<script type="application/json">
{
  "type": "line",
  "title": "created_at（和實體順序一致）：選擇度 vs 執行時間",
  "x": { "label": "選擇度（從 2024-01-01 起的 1 天、1 週、1 個月…到全部）" },
  "y": { "label": "執行時間（中位數）", "unit": "ms", "min": 0 },
  "labels": ["0.14%", "1%", "4.3%", "12%", "25%", "50%", "75%", "100%"],
  "series": [
    { "name": "Seq Scan（強制）", "values": [9.692, 9.583, 9.767, 9.973, 10.634, 11.774, 13.226, 14.506] },
    { "name": "Index Scan（強制）", "values": [0.067, 0.344, 0.879, 2.523, 5.017, 10.155, 15.630, 20.437] },
    { "name": "Bitmap Scan（強制）", "values": [0.080, 0.314, 0.735, 2.245, 4.541, 9.686, 14.393, 19.013] }
  ],
  "note": "`bench` 9 次中位數；postgres:18-alpine、2 CPU、預設設定，三種掃描都在 `max_parallel_workers_per_gather = 0` 下量；共用主機，時間有 ±20–30% 浮動。資料：`runs/crossover.json` 第 2–5 步。規劃器自己選（第 2 步）：0.14%–50% 用 Index Scan，75% 以上用 Seq Scan。"
}
</script>
</ac-chart>

`created_at` 的 Index Scan 是一條斜率小得多的線，到 50% 還比 Seq Scan 快（10.155 vs 11.774 ms），規劃器也真的一路選 Index Scan 到 50%。原因是頁面：`created_at` 的 25%（2024 上半年的訂單）就擠在資料表最前面四分之一的頁面，沿索引讀等於循序讀那一段；`amount` 的 25% 散在每一頁，Index Scan 讀一筆跳一次。Index Scan 和 Bitmap Scan 在這裡幾乎重疊，因為點陣圖排好的頁面順序本來就和索引順序一樣。

<ac-callout type="key">

**選擇度決定要拿多少列，correlation 決定這些列擠在多少頁裡。** 拿的列少、或擠在一起 → Index Scan；中等數量又散開 → Bitmap Scan；要拿的列遍布大部分頁面 → Seq Scan。

</ac-callout>

## cost：規劃器怎麼算帳

`EXPLAIN` 印的 `cost=0.00..10336.00` 不是毫秒，而是以「循序讀一頁 = 1」為單位的估計值，只拿來比較同一個查詢的不同計畫。成本參數有預設值：循序讀一頁 `seq_page_cost` = 1、隨機讀一頁 `random_page_cost` = 4、處理一列 `cpu_tuple_cost` = 0.01、算一次運算子 `cpu_operator_cost` = 0.0025。

<ac-reveal prompt="`orders` 有 4,086 頁、50 萬筆（`pg_class` 的 `relpages`、`reltuples`）。還沒建任何索引、也關掉平行查詢時，`SELECT * FROM orders WHERE customer_id = 4242` 的 Seq Scan，total cost 會是多少？">

讀 4,086 頁、處理 50 萬列、每列算一次 `customer_id = 4242`：

4,086 × 1 ＋ 500,000 × 0.01 ＋ 500,000 × 0.0025 ＝ 4,086 ＋ 5,000 ＋ 1,250 ＝ **10,336**

`EXPLAIN` 印的正是 `cost=0.00..10336.00`；沒有 WHERE 時少了最後一項，是 `9086.00`。

<ac-run src="./runs/cost.json" step="1-2" max-lines="0"></ac-run>

</ac-reveal>

Index Scan 的帳比較複雜：回資料表讀頁面時，規劃器先算「完全循序」與「完全隨機」（每頁 `random_page_cost` = 4）兩種極端，再依 correlation 的平方在兩者之間內插。這就是 `created_at`（correlation = 1）拿一半資料還能走索引，`amount`（接近 0）早早就被換掉的原因。Bitmap Scan 的頁面已經排好序，每頁的成本落在 1 和 4 之間。

模擬器裡沒有索引時，少量結果用 `Gather` ＋ `Parallel Seq Scan`，大量結果卻是單一程序的 `Seq Scan`，也是算帳的結果：

<ac-run src="./runs/cost.json" step="3" max-lines="0"></ac-run>

平行版本的 `7691.27` ＝ 啟動 worker 的固定成本 1,000（`parallel_setup_cost`）＋ 每個程序分到的掃描 `6690.17`（讀頁的 4,086 不變，CPU 的 6,250 由 2 個 worker 加主程序分攤，除以 2.4）＋ 每交回一筆 0.1（`parallel_tuple_cost`）。只回 11 筆時很划算；`delivered` 要交回約 40 萬筆，光傳輸就要約 4 萬，比單一程序的 10,336 貴得多。

## 用 enable_* 驗證：有索引卻沒用，是壞掉了嗎？

規劃器的選擇可以驗證。`enable_seqscan`、`enable_indexscan`、`enable_bitmapscan` 設成 `off` 時，規劃器會避開那種計畫（除非別無選擇），改走別條路；`SET` 只影響目前這個連線，最適合拿來做實驗。

<ac-reveal prompt="`amount` 有索引，但 `SELECT * FROM orders WHERE amount > 1000`（約八成的訂單）規劃器選了 Seq Scan。用 `SET enable_seqscan = off` 和 `SET enable_bitmapscan = off` 逼它走索引，會比較快還是比較慢？">

慢很多。`bench` 9 次中位數：Seq Scan 13.305 ms，強制 Index Scan 62.977 ms，約 4.7 倍。看 Buffers 就知道為什麼：Seq Scan 是 `shared hit=4086`（每頁一次），Index Scan 是 `shared hit=399519`——每一筆都跳到另一頁，同一頁平均被讀了將近一百次。規劃器事先估的 cost 也指向同一個結論：`10336.00` 對 `24804.93`。

<ac-run src="./runs/forced.json" step="1-3" max-lines="0"></ac-run>

</ac-reveal>

<ac-callout type="note" title="規劃器也會算錯：status = 'delivered'">

同樣是八成的資料，`status = 'delivered'` 強制 Index Scan 反而略快（15.885 vs 17.622 ms）：

<ac-run src="./runs/forced.json" step="4" max-lines="0"></ac-run>

B-tree 裡同一個值的項目依實體位置排列，所以「`status` 等於某個值」的 Index Scan 其實是由前往後讀頁面。規劃器只看到整欄的 correlation 是 0.65，估計會有不少隨機讀取；再加上這裡資料全在記憶體，`random_page_cost` = 4 原本是為硬碟設計的假設。差距只有一成，不值得為了它改設定——但這說明 cost 是估計，`enable_*` 加實測才是答案。

</ac-callout>

<ac-callout type="pitfall" title="不要把 enable_* 寫進設定檔">

`enable_seqscan = off` 是診斷用的實驗開關，不是調校手段。寫進 `postgresql.conf` 會讓所有查詢都避開 Seq Scan，包括那些本來就該全表掃描的查詢（像上面的 `amount > 1000`，慢了將近 5 倍）。規劃器真的選錯時，先查統計資訊是否過時（第 7 單元），或調整 `random_page_cost` 這類反映硬體的參數。

</ac-callout>

## Index Only Scan 與 visibility map

查詢要的欄位全部在索引裡時，規劃器可以不回資料表，這就是 Index Only Scan。但 PostgreSQL 的索引不記錄「這一列對目前的交易看不看得見」，只有資料表的頁面知道。<ac-term def="每個資料表頁面兩個位元的對照表，其中一個記錄「這一頁的列對所有交易都可見」。由 VACUUM 設定，頁面一被修改就清掉。">visibility map</ac-term> 記錄每一頁是不是「全部可見」：是的話直接相信索引；不是的話就得回資料表確認，這就是 `Heap Fetches`。

<ac-terminal src="./runs/ios.json" rows="16">
</ac-terminal>

第 2 步只更新了 1% 的列，第 3 步的 `Heap Fetches` 就從 0 變成 4849：每 100 筆改 1 筆，等於每一頁都被改過，所有頁面都失去「全部可見」的標記，查詢範圍內的 4,801 筆全得回表（多出的 48 次是指向舊版本的索引項目）。`VACUUM` 之後又回到 0。autovacuum 會自動做這件事，但寫入頻繁的表，Index Only Scan 的效果取決於 VACUUM 跟不跟得上。

<ac-callout type="tip" title="VACUUM 之後 Heap Fetches 還不是 0？" collapsed>

只改了少數幾頁時，VACUUM 可能先不清理索引（省時間），那幾頁就暫時不能標成全部可見。這次只更新 3 月 3 日一天的 686 筆：

<ac-run src="./runs/ios-bypass.json" max-lines="0"></ac-run>

看第 2 步的 `index scan bypassed: 7 pages from table (0.17% of total) have 685 dead item identifiers`：有待清理項目的頁面不到 2%，這次略過索引清理，`Heap Fetches` 仍是 854。用 `VACUUM (INDEX_CLEANUP ON)` 強制清理後才回到 0。

</ac-callout>

## 小測驗

<ac-quiz id="scan-types-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "一張 `events` 表依時間寫入，有 `(created_at)` 和 `(user_id)` 兩個索引，`user_id` 完全隨機。兩個查詢各拿 30% 的資料，哪一個最可能用 Index Scan？", "options": ["`WHERE created_at >= …`（30%）", "`WHERE user_id < …`（30%）", "兩個都會", "兩個都不會：30% 一定是 Seq Scan"], "answer": 0, "explain": "`created_at` 的 correlation 接近 1，30% 的列擠在連續 30% 的頁面裡，沿索引讀就是循序讀。`user_id` 的 30% 散在幾乎每一頁，Index Scan 每筆跳一次，規劃器會選 Bitmap Scan 或 Seq Scan。本單元的實測：`created_at` 到 50% 還是 Index Scan，`amount` 在 12% 時 Index Scan 就和 Seq Scan 打平。"},
  {"type": "single", "q": "`customer_id = 3 AND status = 'cancelled'` 在兩個索引都在時是 `BitmapAnd`，`Heap Blocks: exact=47`。把 `status` 索引拿掉後，最可能看到什麼？", "options": ["改成 Seq Scan，因為少了一個索引就不能用索引", "還是 Bitmap Heap Scan，只用 `customer_id` 索引，`Recheck Cond` 之外多一行 `Filter: (status = 'cancelled'::text)`，要讀的頁面變成兩千多頁", "Index Only Scan", "結果變少，因為 `status` 條件沒有索引就不會被檢查"], "answer": 1, "explain": "沒有索引的條件改成讀到資料後用 `Filter` 檢查，結果不變。實測：只用 `customer_id` 索引時讀 2,880 頁、`Rows Removed by Filter: 4958`，時間是 BitmapAnd 的 4 倍多。"},
  {"type": "single", "q": "Bitmap Heap Scan 出現 `Heap Blocks: exact=980 lossy=3106` 和 `Rows Removed by Index Recheck: 340429`，代表什麼？", "options": ["索引損壞，要 REINDEX", "`work_mem` 放不下完整的點陣圖，部分頁面只記到「這一頁有」，讀到時整頁每一列都要重新檢查條件", "統計資訊過時，估計列數錯了", "有其他交易同時在修改這些列"], "answer": 1, "explain": "lossy 的頁面不知道是哪幾列符合，只好整頁重新檢查（Recheck），不符合的就是 `Rows Removed by Index Recheck`。實測把 `work_mem` 從 4MB 降到 64kB 時出現，時間從 12.333 ms 變成 21.184 ms。"},
  {"type": "single", "q": "`Index Only Scan` 卻出現 `Heap Fetches: 4849`，最可能的原因是？", "options": ["索引裡沒有查詢要的欄位", "最近有大量更新，頁面不再標成「全部可見」，還沒 VACUUM", "`shared_buffers` 太小", "查詢回傳太多列"], "answer": 1, "explain": "索引裡沒有可見性資訊，頁面在 visibility map 上不是「全部可見」時，就得回資料表確認。`VACUUM` 會重新設定標記；如果是索引沒有那個欄位，規劃器根本不會選 Index Only Scan。"},
  {"type": "single", "q": "一張表 1,000 頁、10 萬筆，預設成本參數、不平行。`EXPLAIN SELECT * FROM t WHERE x = 1` 的 Seq Scan total cost 是多少？", "options": ["2250，單位是毫秒", "2250，以「循序讀一頁 = 1」為單位的估計值", "1250，單位是頁數", "1000，因為只讀 1,000 頁"], "answer": 1, "explain": "1,000 × 1（讀頁）＋ 100,000 × 0.01（處理每一列）＋ 100,000 × 0.0025（每列算一次 `x = 1`）＝ 2,250。cost 沒有時間單位，只能拿來比較同一個查詢的不同計畫。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="scan-types-practice" title="在自己的電腦上做一次">

- [ ] 還沒有 shop 資料庫的話，照[第 1 單元](../slow-query/)的練習起容器、灌資料；`docker exec -it pg psql` 進入 psql
- [ ] 先別建索引，手算 cost：`SET max_parallel_workers_per_gather = 0;` 後跑 `EXPLAIN SELECT * FROM orders WHERE customer_id = 4242;`，total cost 應該是 `10336.00`；`RESET max_parallel_workers_per_gather;` 後再跑一次，應該變回 `Gather`
- [ ] 建四個索引：`CREATE INDEX ON orders (customer_id);`，`created_at`、`status`、`amount` 照樣各建一個。跑 `EXPLAIN ANALYZE SELECT * FROM orders WHERE customer_id = 3 AND status = 'cancelled';`，應該看到 `BitmapAnd` 與 `Heap Blocks: exact=47`；再執行 `BEGIN; DROP INDEX orders_status_idx;`、同一個 `EXPLAIN ANALYZE`、`ROLLBACK;`，`Heap Blocks` 應該變成 `exact=2880`
- [ ] 驗證規劃器：`SELECT * FROM bench($$SELECT * FROM orders WHERE amount > 1000$$, 9);`，接著 `SET enable_seqscan = off; SET enable_bitmapscan = off;` 再跑同一行，`plan` 應該從 `Seq Scan` 變成 `Index Scan`，`median_ms` 是好幾倍（這裡量到 13.305 對 62.977 ms）；最後 `RESET ALL;`
- [ ] Index Only Scan：`EXPLAIN ANALYZE SELECT created_at FROM orders WHERE created_at >= '2025-03-01' AND created_at < '2025-03-08';` 應該是 `Heap Fetches: 0`；`UPDATE orders SET amount = amount WHERE id % 100 = 0;` 後重跑應該是 `Heap Fetches: 4849`，`VACUUM orders;` 後回到 0。做完想回到原始資料，在主機上重跑一次 `docker exec -i pg psql -d postgres -q < setup.sql`（四個索引也會一起消失）

</ac-checklist>

## 小結與下一步

- 規劃器不是「有索引就用」：它估計每種讀法的 cost，挑最便宜的。用 `enable_*` 強制別的計畫、量實際時間，就能驗證它選得對不對。
- 選擇度決定要拿多少列，correlation 決定這些列擠在多少頁裡：少量或擠在一起用 Index Scan，中等數量又散開用 Bitmap Scan，遍布整張表就用 Seq Scan。
- 要的欄位都在索引裡時可以 Index Only Scan，但效果取決於 visibility map，也就是 VACUUM 跟不跟得上。

這個單元有好幾次「兩個條件只用得上一個索引」：`pending` 且在 3 月，規劃器只用 `created_at` 索引再過濾。下一單元把兩個欄位放進同一個索引，看[複合索引的欄位順序怎麼決定用不用得上](../composite-index/)。
