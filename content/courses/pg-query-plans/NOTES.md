# pg-query-plans 製作筆記（不發布）

課程「SQL 查詢為什麼慢：用 PostgreSQL 學索引與查詢計畫」。課綱在 `PLAN.md`；每個單元的錄製順序、widget 設計、已知限制寫在
`units/<單元>/NOTES.md`——**重錄任何紀錄之前先讀那一份**（有幾個單元的紀錄彼此依賴同一次 ANALYZE 或同一個索引狀態）。

## 受眾與先備

- 會寫基本 `SELECT … WHERE`、`JOIN`、`GROUP BY`，遇過慢查詢但不知道從哪裡下手的工程師、分析師、學生。不需要懂資料庫內部。
- 動手練習需要 Docker；不裝也能讀完（所有輸出都是實跑紀錄）。
- 程度標 `進階`：SQL 本身是基礎，但內容是效能調校與規劃器內部。

## 課綱決策

- 擁有者列了七個主題、「大約 6 個單元」：最後做成 7 個單元、3 章，一個主題一個單元。JOIN 演算法與統計資訊各自都需要一個自製動畫／計算機和整套實測，
  併成一個單元會超過 20 分鐘。
- 順序：讀計畫（基本功）→ B-tree（為什麼快）→ 掃描選擇（為什麼有索引也不用）→ 複合索引 → 失效寫法 → JOIN → 統計（估計從哪來，並收尾整門課）。
  第 6 單元結尾埋伏筆（Nested Loop 只在外層很少時划算），第 7 單元開場就是「估計錯 → 選了 Nested Loop」。
- 整門課共用一個固定種子的資料庫（讀者在自己電腦上的資料逐位元相同），所有數字讀者都能重現；每個單元結尾的練習都從「只有主鍵」的狀態開始，
  第 1 單元練習最後 `DROP INDEX` 還原。

## 實跑環境

- 映像 `postgres:18-alpine`（PostgreSQL 18.7，x86_64-pc-linux-musl，定序 en_US.utf8／libc），沙盒 `--mem 4g --cpus 2`，預設設定
  （`shared_buffers` 128MB、`work_mem` 4MB、`random_page_cost` 4、`max_parallel_workers_per_gather` 2、`jit` on）。`TimeZone` = UTC。
- 沙盒啟動：`sbx up <名稱> --image postgres:18-alpine --keep-cmd --env POSTGRES_PASSWORD=pg --env PGUSER=postgres --env PGDATABASE=shop --mem 4g --cpus 2`，
  等 `pg_isready -d postgres`，再 `sbx exec <名稱> --cwd <setup.sql 所在目錄> -- 'psql -d postgres -q < setup.sql'`（約 5 秒）。
  容器帶 `PGUSER`／`PGDATABASE`，所以紀錄裡直接打 `psql`；讀者的 `docker run` 也帶同樣的環境變數（第 1 單元）。
- 資料：`units/slow-query/assets/setup.sql`（**全課共用，不要改**；改了所有單元的數字都要重錄）。
  固定種子 `setseed(0.42)`；驗證值 orders md5 `6dacd7daa92abb3fe3bbbe46171bc86a`、customers md5 `74db9d5a43c453498f6a7788196db5a5`（重灌兩次相同）。
  - `customers` 5 萬筆（4,560 kB）；`orders` 50 萬筆（32 MB、4,086 頁）。顧客 1–4 各約 5,000 筆訂單（顧客 3：5,005），其他平均約 10 筆（顧客 4242：9 筆，招牌例子）。
  - `status`：delivered 399,661／shipped 50,004／paid 30,329／pending 14,997／cancelled 5,009。`amount` 50–5000 均勻；`created_at` 2024-01-01～2025-12-30 依時間寫入（correlation≈1）。
  - `bench(查詢, n)`：暖機一次後跑 n 次 `EXPLAIN (ANALYZE, TIMING OFF, FORMAT JSON)`，回傳 `median_ms | min_ms | max_ms | rows_out | plan`（`plan_shape` 把計畫樹壓成一行）。
    所有圖表的時間都是 `bench(…, 9)` 的中位數（第 6 單元的規模圖用 3 次），每張圖的 `note` 寫明紀錄檔與條件。
- ANALYZE 是抽樣的：估計列數（`rows=11` 之類）在每個沙盒略有不同；每個單元只引用自己紀錄裡的數字。
- 共用主機上時間有 ±20–30% 浮動；文中強調倍數與趨勢。

## 每個單元的互動（自製 widget 都讀 `ctx.runs()` 的實跑紀錄，不手抄數字）

| 單元 | 自製 widget | 其他主要互動 |
|---|---|---|
| 1 `slow-query` | `plan-annotator.js`：EXPLAIN 原文上的熱點，導覽／自由點／找找看三種模式，建索引前／後／只用 EXPLAIN 三份計畫 | 開場 `ac-terminal`、`ac-steps`（VERBOSE 拆 worker）、兩個 `ac-reveal`（DELETE 真的刪、顧客 3 不會快 300 倍）、建索引前後 `ac-chart` |
| 2 `btree` | `btree.js`：3 層玩具 B+tree，查找／範圍／插入（分裂、快轉到根分裂），對照 Seq Scan 的計數；頁面用三次（不同起始模式） | pageinspect 走真實的 `orders_pkey`（root 412、level 2）、`ac-diagram`、資料量與寫入代價兩張實測圖 |
| 3 `scan-types` | `plan-sim.js`：勾 4 個索引 × 12 個查詢，先猜掃描方式再看真實計畫樹、時間長條與解說（28 種組合實錄；256 種組合抽查過不相關索引不影響） | 選擇度交叉點兩張圖（相關 vs 隨機欄位）、Bitmap Scan `ac-steps`、手算 cost 的 `ac-reveal`、Index Only Scan 與 VACUUM |
| 4 `composite-index` | `composite.js`：36 筆真實索引項目，切換欄位順序與 7 種條件，標出讀取範圍與是否要排序，並附 50 萬筆上的真實計畫摘要 | 四種索引的時間與 Buffers 兩張圖、Sort vs Index Scan Backward 的 `ac-compare`、skip scan 兩個 `ac-reveal`、INCLUDE |
| 5 `index-pitfalls` | `guess-faster.js`：10 回合「猜哪個比較快」，4 題答案是「差不多」，揭曉實測中位數、計畫形狀與原因 | 7 個坑各一組 `ac-compare`＋實跑、4 個 `ac-reveal`、修前修後實測圖 |
| 6 `join-algorithms` | `join-anim.js`：5 位顧客 × 8 筆訂單（shop 的真實資料），Nested Loop／Hash Join（含 2 個 batch）／Merge Join 逐步動畫與比對次數 | 三種自然計畫 `ac-terminal`、強制換演算法的三張實測圖、work_mem `ac-reveal`、statement_timeout 錯誤示範 |
| 7 `statistics` | `estimator.js`：照 PostgreSQL 18 `selfuncs.c` 的公式算估計列數，MCV 與直方圖即時標亮；12 個實錄條件和 EXPLAIN 一字不差 | 開場「統計過時」劇場 `ac-terminal`、ANALYZE 前後兩張圖、statistics target、CREATE STATISTICS、收尾的「慢查詢診斷流程」`ac-diagram` |

## 實測推翻課綱預設的地方（教材照實寫）

- `amount * 1.05 > 5000` 移項成 `amount > 5000 / 1.05` **修不好**（右邊是 numeric，欄位仍被轉型）；要寫成整數 `amount > 4761`。
- `status = 'delivered'`（80%）強制 Index Scan 反而略快於 Seq Scan（同值的索引項目依 heap 順序排），所以第 3 單元的「有索引卻沒用」改用 `amount > 1000`（強制 Index Scan 慢 4.7 倍）。
- PG18 skip scan 在 `(status, created_at)` 上是 `Index Searches: 11`（不是 5）。
- `LIKE '%@gmail.com'` 加 trigram 索引不會變快（約 20% 的顧客符合）；trigram 改用 `'%4242%'` 示範。
- 顧客 4242 的 JOIN 在強制其他演算法時仍是 Nested Loop（條件被推成兩邊的常數篩選），強制比較改用「最後一天 115 筆訂單」。

## 一致性約定

- 術語：查詢計畫、規劃器、節點、資料表本體（heap）、頁面、緩衝區、選擇度、估計列數 vs 實際列數；計畫節點名稱保留英文。
- 索引名稱一律用預設命名（`orders_customer_id_idx` 等）。
- 每單元結構：開場情境 1–2 段 → 互動 → 觀念展開 → 實跑與錯誤示範 → 小測驗 → `## 動手練習`（`ac-checklist`）→ `## 小結與下一步`。`prereqs` 一律寫「讀過[單元標題](../id/)：要會的東西」。

## 可以加深的方向

- 新單元候選：`pg_stat_statements` 與 `auto_explain` 找出慢查詢、`random_page_cost`／冷快取（SSD vs 硬碟）對計畫的影響、`Memoize` 與平行 JOIN、
  分割表（partition pruning）、GIN／BRIN 索引、`CREATE INDEX CONCURRENTLY` 與鎖。
- 各單元自己的加深方向見 `units/<單元>/NOTES.md`（例如第 7 單元 widget 加「兩欄 AND」模式、第 2 單元實測 3 千萬筆是否長到 4 層）。
