# composite-index 製作筆記（不發布）

單元 4「複合索引：欄位順序決定能不能用」。沙盒前綴 `u4-`。

## 實跑環境

- `postgres:18-alpine`（PostgreSQL 18.7，x86_64-pc-linux-musl），`sbx up u4-pg … --mem 4g --cpus 2`，預設設定，時區 UTC。
- 資料：`../slow-query/assets/setup.sql`（固定種子）。紀錄開始前只有主鍵索引；每份紀錄最後一步都會 DROP 自己建的索引，回到只有主鍵。
- 所有紀錄都由 `sbx exec --record` 產生，`sbx verify runs/*.json` 全部通過。錄製用的指令檔在暫存目錄 `work/u4/cmds/`（不在 repo）。

## 實跑紀錄（runs/）

| 檔案 | 內容 | 用在 |
|---|---|---|
| `sample.json` | 1 步：抽出 36 筆索引項目（2025-05～07，顧客 3、4 取 `id % 50 = 0`，加上顧客 4240–4244 全部），依 `(customer_id, created_at)` 排序 | widget 的資料；正文收合的 callout |
| `widget-plans.json` | 20 步：`(customer_id, created_at)` 與 `(created_at, customer_id)` 各自對 widget 的 7 個條件跑 `EXPLAIN (ANALYZE, COSTS OFF)`（第 16–20 步是後補的 `IN (3, 4242) … LIMIT 5`） | widget 的「真機上的計畫」 |
| `four-indexes.json` | 5 步：沒有索引的 bench；四種索引各自 bench 兩個查詢＋EXPLAIN 看 Buffers | 兩張 `ac-chart`；正文收合的 callout |
| `filter-vs-cond.json` | 3 步：`(created_at)` 的 `Filter` vs `(created_at, customer_id)` 的 `Index Cond` | 實測一節 |
| `sort-vs-backward.json` | 2 步：`customer_id = 3 ORDER BY created_at DESC LIMIT 20`，`(customer_id)`（top-N heapsort）vs `(customer_id, created_at)`（Index Scan Backward） | `ac-compare` |
| `skip-scan.json` | 6 步：`(customer_id, created_at)` 查一天 → Seq Scan；強制走索引（Index Searches 7、讀 1,868／1,928 頁）；兩者 bench；status／customer_id 的不同值數；`(status, created_at)` 的 skip scan（Index Searches 11、44 頁）；清理 | 兩個 `ac-reveal` |
| `wrong-order.json` | 3 步：`(created_at, customer_id)` 查 4242 → Seq Scan；強制走索引讀整棵（1,936 頁）；改成 `(customer_id, created_at)` → 12 頁 | pitfall callout 裡的 `ac-terminal` |
| `redundant.json` | 4 步：同時有 `(customer_id, created_at)` 與 `(customer_id)` 的 `\di+`（15 MB vs 4568 kB）；兩個都在時用單欄；刪掉單欄後改用複合，Buffers 一樣 12 頁；清理 | `ac-terminal` |
| `include.json` | 4 步：Bitmap Heap Scan（125 頁、bench 0.045 ms）→ `INCLUDE (amount, status)` 的 Index Only Scan（Heap Fetches 0、5 頁、0.019 ms）；三個索引的大小（11／15／24 MB）；清理 | INCLUDE 一節 |

## 圖表數字（皆取自 `four-indexes.json`，bench 9 次中位數）

查詢 A＝顧客 3 在 2025-06 的全部訂單（198 筆）；B＝A 加上 `ORDER BY created_at DESC LIMIT 20`。

| 索引 | A ms | B ms | A Buffers | B Buffers |
|---|---|---|---|---|
| 沒有索引 | 8.143 | 9.291 | （整表 4,086） | — |
| `(customer_id)` | 1.007 | 1.044 | 2,887 | 2,887 |
| `(created_at)` | 0.833 | 0.088 | 228 | 24 |
| `(customer_id, created_at)` | 0.040 | 0.013 | 125 | 16 |
| `(created_at, customer_id)` | 0.182 | 0.026 | 203 | 24 |

Buffers 取最上層節點 `shared hit + read`。「沒有索引」沒畫進圖（會把其他長條壓扁），寫在 note。

## widget：`widgets/composite.js`

- 讀 `runs/sample.json` 的 psql 表格輸出（36 筆），依目前欄位順序排序，分成 6 個「葉頁面」（每頁 6 筆）顯示；項目內欄位的左右順序也跟著索引的欄位順序。
- 讀者操作：切換欄位順序（兩個按鈕，換順序時 FLIP 排序動畫，`ctx.reducedMotion` 時直接切換）；7 個查詢條件分兩排（篩選：`customer_id = 3`、6 月、兩者、`IN (3, 4242)`；排序＋LIMIT：顧客 3 最新 5 筆、顧客 4242 最新 5 筆、`IN (3, 4242)` 最新 5 筆）；「逐筆看讀取順序」播放掃描游標。
- 顯示：讀到的項目（底色＋讀取順序編號）、符合（✓）、LIMIT 回傳（綠框）、沒讀到（變淡）；統計「索引讀了 N／36」「符合 M」「怎麼讀」「排序：要／不用」；一句白話結論（`aria-live`）；真機計畫摘要（節點鏈、索引名、Index Searches、Buffers、單次執行時間，可展開完整輸出）。
- 模擬規則（`simulate`，純函式、已用 node 對 14 個組合驗證）：第一欄有等值／IN → 每個值一段；`(created_at, …)` 有時間範圍 → 一段、第二欄只過濾；否則從頭掃到尾。LIMIT 時若讀出順序就是時間順序（`(created_at, …)` 或單一 customer_id）→ 從尾端倒著讀、湊滿就停；否則全部讀完再排序。14 個組合的結果與 `widget-plans.json` 的真實計畫一致（縮小版「從頭掃到尾」的三個組合，真機都是 Seq Scan；倒著讀的都是 Index Scan Backward；需要排序的是 `Sort … top-N heapsort`）。
- 結論句是手寫的（`verdict`），句中的數字取自模擬結果。改了抽樣查詢要重看這些句子與 `unit.md` widget 內的替代說明表格。
- 狀態（欄位順序、條件）存在 `ctx.state`；390px 時控制項改兩欄格線、頁面兩欄、只顯示月日。

## 與規格不同／值得注意的實測

- PLAN 寫 `(status, created_at)` 的 skip scan 是 `Index Searches: 5`，實測是 **11**（規劃器自己選的，沒有強制）。正文說「大約每種 status 兩次」，沒有逐次拆解。
- 規格的揭曉①：`(customer_id, created_at)` 只查 created_at 時規劃器選 Parallel Seq Scan；但強制走索引時（skip scan，`Index Searches: 7`、讀 1,868 頁）在這台資料全在記憶體的沙盒上反而較快（4.809 vs 8.844 ms）。正文照實寫，並說明規劃器把索引頁當隨機讀計價（`random_page_cost = 4`）。
- widget 的條件多加了一個 `IN (3, 4242) 最新 5 筆`：其他 LIMIT 條件在兩種順序下都不需要排序，加這個才看得到「要先全部取出再排序」；它也剛好是 `(created_at, customer_id)` 比較省的反例。
- 原本規劃的 `(customer_id)` 與 `(customer_id, created_at)` 並存時「規劃器挑小的」有另外錄成 `redundant.json` 第 2–3 步佐證。
- `four-indexes.json` 的 Buffers 與 `filter-vs-cond.json` 同組合的 Buffers 略有差異（203 vs 218），後者是剛建好索引的第一次執行；正文只引用前者。
- 揭曉②引用 PostgreSQL 18 release notes 的「Allow skip scans of btree indexes」，沒有實跑舊版。

## 已知限制與可加深的方向

- widget 的「葉頁面」是縮小模型（每頁 6 筆），讀取筆數不等於真實的 Buffers；真實數字放在下方的真機計畫摘要。
- 正文的 compare 兩欄在桌機較窄，計畫長行要在框內橫向捲動。
- 可加深：三欄索引（例如 `(status, customer_id, created_at)`）的最左前綴練習；`ORDER BY created_at ASC` 與 `DESC` 混用（`ORDER BY a, b DESC`）需要 `(a, b DESC)` 索引；寫入成本與 INCLUDE 的 HOT 更新影響。
