# 課綱：SQL 查詢為什麼慢——用 PostgreSQL 學索引與查詢計畫

課程 id：`pg-query-plans`　分類：`database`　程度：進階　7 個單元、3 章，每單元 15–20 分鐘（讀＋操作）

## 受眾與先備

- **誰會來讀**：會寫基本 `SELECT … WHERE`、`JOIN`、`GROUP BY` 的後端工程師、資料分析師、學生；遇過「查詢很慢」但不知道從哪裡下手。
- **先備**：基本 SQL；會在終端機打指令；電腦上有 Docker（動手練習用，不會也能讀完）。不需要懂資料庫內部。
- **讀完能做到**：
  - 拿到一個慢查詢，能用 `EXPLAIN (ANALYZE, BUFFERS)` 找出最花時間的節點，判斷是「缺索引」「寫法讓索引失效」「估計錯誤」還是「本來就該全表掃描」。
  - 能說出 PostgreSQL 為什麼這次選 Seq Scan、Index Scan 或 Bitmap Scan，並用 `enable_*` 參數實測驗證。
  - 能為一組查詢設計單欄／複合／運算式／部分索引，排對欄位順序，並用前後實測數字證明有效。
  - 能讀懂 JOIN 計畫（Nested Loop／Hash Join／Merge Join），知道統計資訊過時會怎麼害到計畫、怎麼用 `ANALYZE` 修好。

## 整門課的共同場景與實跑環境

- 網路商店「小島選物」的資料庫 `shop`：`customers` 5 萬位顧客、`orders` 50 萬筆訂單（2024–2025 兩年，依時間順序寫入）。
  - 刻意設計的分布：4 位企業大客戶（`customer_id` 1–4）各約 5,000 筆訂單，其他顧客平均約 10 筆（例：顧客 4242 有 9 筆）；
    `status` 80% `delivered`、10% `shipped`、6% `paid`、3% `pending`、1% `cancelled`；`created_at` 與實體儲存順序高度相關，`amount` 完全隨機。
    這些分布讓「同一個查詢換個值就換計畫」「相關性影響掃描方式」都能真的跑出來。
  - 固定亂數種子：每次執行 `setup.sql` 產生的資料逐位元相同（已用 md5 驗證），讀者在自己電腦上會得到一樣的資料。
  - `setup.sql` 另外建一個量測函式 `bench(查詢, 次數)`：暖機一次後跑 n 次 `EXPLAIN (ANALYZE, TIMING OFF)`，回傳執行時間中位數、最小、最大與計畫形狀。課程裡所有圖表的數字都來自它的實跑輸出。
- 映像：`postgres:18-alpine`（PostgreSQL 18.7）；沙盒 2 CPU、4 GB 記憶體，預設設定（`shared_buffers` 128MB、`work_mem` 4MB、`random_page_cost` 4、平行查詢開啟）。
  PostgreSQL 18 的新行為會照實呈現：`EXPLAIN ANALYZE` 預設附 Buffers、列數顯示小數（`rows=9.00`）、`Index Searches`、B-tree skip scan。
- 讀者在自己電腦：`docker run -d --name pg -e POSTGRES_PASSWORD=pg -e PGUSER=postgres -e PGDATABASE=shop postgres:18-alpine`，
  `docker exec -i pg psql -d postgres -q < setup.sql` 灌資料，之後 `docker exec -it pg psql` 就能跟著每個單元做。

## 第一章　看懂查詢計畫

### 單元 1 `slow-query`：慢查詢現場——第一次讀 EXPLAIN ANALYZE（18 分鐘）

**情境**：客服說「我的訂單」頁要轉好一下。頁面背後只是 `SELECT * FROM orders WHERE customer_id = 4242`。

**學習目標**
- 用 `EXPLAIN` 與 `EXPLAIN ANALYZE` 取得查詢計畫，說出兩者的差別（ANALYZE 會真的執行，連 DELETE 也是）。
- 讀懂計畫的每個欄位：節點、`cost`、`rows`、`width`、`actual time`、`loops`、`Rows Removed by Filter`、`Buffers`、Planning／Execution Time。
- 由下往上讀計畫樹，找出最花時間的節點；知道 `loops` 大於 1 時 `rows` 是每次的平均。
- 建一個索引，用實測數字比較前後。

**互動設計**
- 開場（第一個畫面）：`ac-terminal` 回放「慢查詢 → EXPLAIN ANALYZE 看到 Parallel Seq Scan 丟掉 16 萬筆 ×3 → 建索引 → 同一個查詢快了上百倍」。
- **自製 widget `plan-annotator`（EXPLAIN 互動標註）**：顯示真的 EXPLAIN ANALYZE 輸出（從 runs 讀），每個關鍵片段都是可點的熱點，點了在旁邊（手機在下方）解釋「這個數字是什麼、該怎麼看、這次的值代表什麼」。三種模式：
  - 導覽：照建議的閱讀順序一個一個亮；
  - 自由點：任意點；
  - 找找看：題目「哪個數字告訴你掃了多少筆又丟掉？」，讀者點文字作答，立即回饋。
  可切換「建索引前／建索引後」兩份計畫對照。
- 先預測再揭曉：「建了索引後會快幾倍？」「`EXPLAIN ANALYZE DELETE` 會不會真的刪資料？」（實跑：在交易裡 DELETE 後 count 變少、ROLLBACK 復原）。
- `ac-steps`：計畫樹的執行順序（Gather 向兩個 worker 要資料、worker 各自掃描與過濾、彙整回來）。
- `ac-chart`：建索引前後的執行時間（`bench` 九次中位數）；再換算成「每秒 200 次請求要花多少 CPU 時間」。

**實跑**：灌資料與 `\dt+` 看大小；`\timing` 跑慢查詢；`EXPLAIN`（只估計）；`EXPLAIN ANALYZE`（PG18 預設含 Buffers）；`CREATE INDEX`（含耗時）；建索引後的計畫；`bench` 前後；**故意出錯**：欄位打錯的錯誤訊息、`EXPLAIN ANALYZE DELETE` 在交易裡真的刪掉資料。

**測驗與練習**：4 題（loops 換算總列數、哪個節點最慢、估計 vs 實際、ANALYZE 的副作用）；練習 6 步：起容器、灌資料、跑慢查詢、讀計畫、建索引、比較時間。

### 單元 2 `btree`：B-tree 索引怎麼找到一筆資料（18 分鐘）

**學習目標**
- 說出 B-tree 的根、內部、葉節點與葉節點之間的鏈結，追蹤一次等值查找與一次範圍查找。
- 用 `pageinspect` 看真實索引的層數與頁面內容，對上 EXPLAIN 裡 `Buffers: shared hit=4` 的意思。
- 用實測說明資料量變 10 倍時，索引查找幾乎不變、Seq Scan 線性變慢。
- 說出索引的代價：佔空間、拖慢寫入。

**互動設計**
- **自製 widget `btree`（B-tree 查找逐步動畫）**：一棵三層的 B-tree（節點容量小，方便看），讀者輸入或選一個鍵，按「下一步／播放」：
  節點逐一亮起，顯示每一步的比較（`4242 ≥ 4000 → 往右`），計數「讀了幾個頁面」；範圍模式找到起點後沿葉節點鏈結往右走；
  旁邊同步一個「沒有索引時要比對幾筆」的計數器作對照；插入模式示範葉節點滿了之後分裂、分隔鍵往上推。鍵盤可操作、390px 可用。
- 先預測再揭曉：「50 萬筆的索引有幾層？」（pageinspect 實測）、「500 萬筆呢？」（實測）。
- `ac-diagram`：meta 頁 → 根 → 內部 → 葉 → 資料表列（ctid）的路徑，逐步點亮。
- `ac-chart`：資料量（10 萬／50 萬／100 萬／500 萬）對 Seq Scan 與索引查找時間（實測）；有 0／1／3／5 個索引時寫入 10 萬筆的時間（實測）。

**實跑**：`CREATE EXTENSION pageinspect`；`bt_metap`（層數）、`bt_page_stats`（一頁放幾個鍵）、`bt_page_items`（根頁內容）；`\di+` 索引大小；
`EXPLAIN (ANALYZE, BUFFERS)` 查一筆主鍵看 Buffers；不同資料量的表各量一次；不同索引數量的寫入耗時；**故意出錯**：對不存在的索引用 `bt_metap` 的錯誤。

**測驗與練習**：4 題（給樹高推 Buffers、範圍查找走哪些頁、為什麼 10 倍資料只多一層、索引的代價）；練習 5 步：裝 pageinspect、看層數、看根頁、查一筆看 Buffers、量寫入代價。

### 單元 3 `scan-types`：Seq Scan、Index Scan、Bitmap Scan——規劃器怎麼選（20 分鐘）

**學習目標**
- 分辨 Seq Scan、Index Scan、Bitmap Index／Heap Scan、Index Only Scan 的運作方式與適合的情境。
- 用選擇度（selectivity）與資料的實體排列（correlation）解釋規劃器的選擇。
- 看懂 cost 怎麼算，並用 `SET enable_seqscan = off` 等參數驗證「規劃器沒選的路是不是真的比較慢」。

**互動設計**
- **自製 widget `plan-sim`（查詢計畫模擬器，資料全部實測）**：勾選要有哪些索引（`customer_id`、`created_at`、`status`、`amount`），
  下拉選 WHERE 條件（顧客 4242、大客戶 3、一天、一個月、半年的訂單、cancelled、delivered、組合條件…），
  先讓讀者猜「會用哪種掃描」，再顯示該組合的真實計畫：節點方塊樹、估計／實際列數、Buffers、執行時間（和沒有索引時的長條對照），可展開原始 EXPLAIN 輸出。
  背後是每個（索引組合 × 條件）都在沙盒裡真的跑過一次的紀錄。
- `ac-chart`（實測）：同一個範圍查詢的選擇度從 0.1% 拉到 50%，強制三種掃描各量一次——`created_at`（和實體順序相關）與 `amount`（完全隨機）各一張，看交叉點在哪、為什麼隨機欄位的 Index Scan 掉得特別快。
- `ac-steps`：Bitmap Scan 的三步（掃索引 → 建頁面點陣圖 → 依頁面順序讀資料表並 Recheck）。
- 先預測再揭曉：用 `pg_class` 的頁數與列數手算 Seq Scan 的 cost，再看 EXPLAIN 的數字對不對得上；「有索引卻沒用，是壞掉了嗎？」（強制用索引反而更慢的實測）。
- Index Only Scan：`VACUUM` 前後 `Heap Fetches` 的變化（實跑）。

**實跑**：模擬器的完整矩陣；交叉點的 `bench`；`enable_*` 強制比較；cost 手算對照；Index Only Scan 與 VACUUM；**故意出錯／反直覺**：強制 Index Scan 掃一半資料表比 Seq Scan 慢好幾倍。

**測驗與練習**：5 題（給選擇度與相關性判斷掃描方式、Recheck 的意思、Heap Fetches 為何不是 0…）；練習 5 步。

## 第二章　設計用得上的索引

### 單元 4 `composite-index`：複合索引——欄位順序決定能不能用（18 分鐘）

**學習目標**
- 解釋複合索引的排序方式（先依第一欄，第一欄相同再依第二欄），判斷某個 WHERE／ORDER BY 用得到索引的哪一段。
- 依「等值條件在前、範圍條件在後」排欄位順序，並用實測比較兩種順序。
- 用一個複合索引同時滿足篩選與 `ORDER BY … LIMIT`，省掉排序。
- 認識 PostgreSQL 18 的 skip scan 與 `INCLUDE` 覆蓋索引。

**互動設計**
- **自製 widget `composite`（索引排序視覺化）**：約 40 筆真實訂單的 (customer_id, created_at) 索引項目，依目前的欄位順序排好；
  讀者切換欄位順序、選查詢條件，看到要讀的索引項目被標亮——是一整段連續的，還是散在各處；計數「讀了幾筆、符合幾筆」。用電話簿（姓、名）類比。
- `ac-chart`（實測）：同一個查詢在四種索引下的執行時間與 Buffers：`(customer_id)`、`(created_at)`、`(customer_id, created_at)`、`(created_at, customer_id)`。
- `ac-compare`：`ORDER BY created_at DESC LIMIT 20` 有 Sort 節點 vs 沒有 Sort（Index Scan Backward）的計畫。
- 先預測再揭曉：「有 `(status, created_at)` 索引，只查 `created_at` 用得上嗎？」——PG18 的 skip scan（`Index Searches: 5`）實跑揭曉；換成 `customer_id` 開頭就不行了，為什麼。
- `INCLUDE` 覆蓋索引 → Index Only Scan，`Heap Fetches: 0`。

**實跑**：四種索引的 `bench` 與計畫；排序 vs 不排序；skip scan；INCLUDE；**故意出錯／反直覺**：欄位順序放反時規劃器改走別的路、或乾脆全表掃描。

**測驗與練習**：4 題（給索引判斷哪些查詢用得上、怎麼排欄位順序…）；練習 5 步。

### 單元 5 `index-pitfalls`：讓索引失效的寫法（18 分鐘）

**學習目標**
- 認出讓索引用不上的寫法：對欄位套函式或運算、型別不一致的隱性轉型、前置萬用字元與非 C 定序的 `LIKE`、跨欄位的 `OR`。
- 用改寫查詢、運算式索引（expression index）、`text_pattern_ops`、部分索引（partial index）修好它們。
- 分辨「索引失效」與「規劃器判斷不用索引比較快」。

**互動設計**
- **自製 widget `guess-faster`（猜哪個查詢比較快）**：一回合給兩段 SQL（A／B），讀者選 A 快、B 快或差不多；揭曉實測中位數時間、兩邊的計畫形狀、一句原因，累計得分；
  8–10 回合，數字全部從實跑紀錄讀取。有幾題故意反直覺（有索引的查詢反而慢）。
- 每個坑：`ac-compare` 對照壞寫法／好寫法，附實跑的 EXPLAIN。
- 先預測再揭曉：`WHERE id = 42.0` 用得到主鍵嗎？`created_at::date = '2025-03-01'` 能不能直接建索引？（實跑錯誤：`functions in index expression must be marked IMMUTABLE`）。
- 一張實測長條圖：每個坑修好前後的時間。

**實跑**：`lower(email)` 與運算式索引；`created_at::date` 與改寫成範圍；`amount * 1.05 > …` 與移項；`id = 42.0`；`LIKE 'user42%'` 在 en_US 定序下不用索引、`text_pattern_ops` 修好；`LIKE '%gmail%'` 與 pg_trgm GIN 索引；跨欄位 OR 與 BitmapOr；`status = 'pending'` 的部分索引與大小對照；**故意出錯**：IMMUTABLE 錯誤。

**測驗與練習**：5 題（找出哪一行讓索引失效、選修法…）；練習 5 步。

## 第三章　JOIN 與統計資訊

### 單元 6 `join-algorithms`：JOIN 的三種演算法（20 分鐘）

**學習目標**
- 說明 Nested Loop、Hash Join、Merge Join 怎麼運作、各自的成本來自哪裡。
- 從 EXPLAIN 認出用了哪一種、外層與內層是誰、Hash 的 Buckets／Batches／Memory Usage。
- 預測資料量、索引、排序如何影響規劃器的選擇，並用 `enable_*` 實測驗證。

**互動設計**
- **自製 widget `join-anim`（JOIN 演算法動畫）**：同一組小資料（8 筆訂單 × 5 位顧客），三個分頁各自逐步播放：
  Nested Loop（外層一筆、內層逐筆比對；可切換「內層有索引」直接跳到目標）、Hash Join（先建雜湊表的桶子，再逐筆探測）、
  Merge Join（兩邊排好序、兩個指標輪流前進）；即時計數比對次數，下方結果表一列一列長出來。
- 三個自然查詢各自得到三種 JOIN（顧客 4242 → Nested Loop、三月各城市營收 → Hash Join、全部訂單依顧客排序 → Merge Join），`ac-terminal` 回放。
- `ac-chart`（實測）：每個查詢強制三種演算法的時間，看規劃器選的是不是最快的。
- `ac-flow` 或 `ac-steps`：Hash Join 的 build／probe 兩階段；`work_mem` 太小時拆成多個 batch。
- 先預測再揭曉：`work_mem` 降到 64kB 時 Batches 會變幾個、變慢多少（實跑）。

**實跑**：三種自然計畫；強制比較的 `bench`；`work_mem` 實驗；**故意出錯**：強制 Nested Loop 且內層沒有索引，配 `statement_timeout` 實跑出 `canceling statement due to statement timeout`。

**測驗與練習**：4 題（看計畫判斷演算法與內外層、Batches 的意思、哪種情境選哪種…）；練習 5 步。

### 單元 7 `statistics`：統計資訊與 ANALYZE——規劃器的估算從哪來（18 分鐘）

**學習目標**
- 從 `pg_stats` 讀出 `null_frac`、`n_distinct`、`most_common_vals`、`histogram_bounds`、`correlation`。
- 用 MCV 與直方圖手算規劃器的列數估計，和 EXPLAIN ANALYZE 的實際列數比較。
- 認出「估計與實際差很多」造成的壞計畫，用 `ANALYZE`、提高 statistics target、`CREATE STATISTICS` 修正。
- 知道 autovacuum 什麼時候會自動 ANALYZE。

**互動設計**
- 開場實跑：剛灌好資料、還沒 ANALYZE 的表，規劃器估計和實際差上百倍，JOIN 選錯演算法、慢好幾倍；ANALYZE 一下就好（`ac-terminal`）。
- **自製 widget `estimator`（規劃器估算計算機）**：讀實跑紀錄裡真的 `pg_stats`；讀者選欄位（status、customer_id、amount、created_at）、運算子與值（範圍用滑桿），
  widget 照規劃器的公式一步步算出估計列數（MCV 命中 → 直接用頻率；沒命中 → 平均分剩下的；範圍 → 直方圖線性內插），直方圖的桶子即時標亮；
  有預先實跑過的條件會並列實際列數與誤差倍數。
- 先預測再揭曉：`customer_id = 3` 與 `customer_id = 4242` 的估計各是多少、為什麼計畫不同。
- `ac-chart`（實測）：ANALYZE 前後多個條件的估計 vs 實際列數。
- 相關欄位：`city` 與 `district` 這類相依欄位，估計被低估 → `CREATE STATISTICS` 修好（實跑）。
- 課程收尾：「慢查詢診斷流程」`ac-diagram`，串起七個單元。

**實跑**：pg_stats 查詢；ANALYZE 前後的計畫與時間；`ALTER TABLE … SET STATISTICS`；`CREATE STATISTICS`；`pg_stat_user_tables` 的 `last_autoanalyze`；**故意出錯**：統計過時造成的壞計畫。

**測驗與練習**：5 題（看 pg_stats 算估計、誤差從哪來、怎麼修…）；練習 5 步。

## 篇幅與共同規範

- 每單元 2,500–4,000 字（中文），至少 1 個自製 widget、1 個 `ac-chart`（實測）、2 個以上 `ac-run`／`ac-terminal`、1–2 個 `ac-reveal`、測驗 4–5 題、練習 5–6 步。
- 數字一律來自 `sbx` 的實跑紀錄；圖表的 `note` 寫明「`bench` n 次中位數、postgres:18-alpine、2 CPU、共用主機有 ±20% 浮動」。
- 術語統一：查詢計畫（query plan）、規劃器（planner）、節點、循序掃描 Seq Scan、索引掃描 Index Scan、點陣圖掃描 Bitmap Scan、僅索引掃描 Index Only Scan、選擇度（selectivity）、資料表本體（heap）、頁面（page，8 KB）、筆（row）。

## 製作後的調整（實測結果與原規劃不同的地方）

- 單元 3：「有索引卻沒用」的反直覺示範從 `status = 'delivered'` 改成 `amount > 1000`（delivered 強制 Index Scan 反而略快）；交叉點圖延伸到 100% 才看得到 created_at 的交叉。
- 單元 4：skip scan 的 `Index Searches` 實測是 11；`(customer_id, created_at)` 只查 created_at 時規劃器選 Parallel Seq Scan。
- 單元 5：移項到 `5000 / 1.05` 仍是 numeric 比較、修不好，改成整數門檻；trigram 用 `'%4242%'` 示範，`'%@gmail.com'` 成為「差不多」的一題。
- 單元 6：強制比較的 Nested Loop 情境改用「最後一天 115 筆訂單」；故意出錯改用 customers 依 email 自我 JOIN。
- 單元 7：「顧客 3 vs 4242 計畫不同」改用 `ORDER BY … LIMIT 20` 的「我的訂單」查詢（單純等值查詢兩者計畫相同）。
