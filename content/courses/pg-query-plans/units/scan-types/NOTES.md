# scan-types 製作筆記（不發布）

單元 3「Seq Scan、Index Scan、Bitmap Scan：規劃器怎麼選」。

## 實跑環境

- `postgres:18-alpine`（PostgreSQL 18.7，x86_64-pc-linux-musl），sbx 沙盒 `u3-pg`，`--mem 4g --cpus 2`，預設設定。
- 資料：`../slow-query/assets/setup.sql`（固定種子）。orders 4,086 頁、50 萬筆。
- 錄製順序與資料狀態：
  1. 重灌資料 → `cost.json`（此時只有主鍵索引）。
  2. `plansim.json` 第 1 步建四個索引（`orders_customer_id_idx`、`orders_created_at_idx`、`orders_status_idx`、`orders_amount_idx`），
     暖機後錄第 2–29 步；接著錄 `crossover.json`、`forced.json`、`bitmap.json`（同一份資料、同一次 ANALYZE）。
  3. 重灌＋建四個索引 → `ios.json`（UPDATE 會改動實體排列，所以放最後、錄前重灌）。
  4. 再重灌＋建四個索引 → `ios-bypass.json`。
- ANALYZE 是抽樣的：估計列數（`rows=11` 之類）每次灌資料都可能略有不同；文中只引用紀錄裡的數字。

## 實跑紀錄

| 檔案 | 內容 |
|---|---|
| `runs/plansim.json` | 29 步。第 1 步建四個索引並 `\di`；第 2–29 步是 12 個查詢 × 相關索引子集合的 `EXPLAIN ANALYZE`。拿掉索引用 `BEGIN; DROP INDEX …; EXPLAIN ANALYZE …; ROLLBACK;`。 |
| `runs/crossover.json` | 第 1 步 `pg_stats` correlation；第 2–5 步 `created_at < 日期`、第 6–9 步 `amount < 上限`，各 8 個選擇度（0.14%–100%），依序是「規劃器自選／強制 Seq／強制 Index／強制 Bitmap」，每格 `bench(…, 9)`。全部在 `max_parallel_workers_per_gather = 0` 下量。 |
| `runs/cost.json` | `pg_class` 頁數列數＋成本參數；不平行的 Seq Scan cost（9086.00、10336.00）；預設下 Gather（7691.27）與 delivered 的單一程序 Seq Scan。 |
| `runs/forced.json` | `amount > 1000`（80%）：規劃器 Seq Scan vs 強制 Index Scan（EXPLAIN ANALYZE 各一次＋bench：13.305 vs 62.977 ms）；第 4 步 `status = 'delivered'` 強制 Index Scan 反而略快（17.622 vs 15.885 ms）。 |
| `runs/bitmap.json` | amount 1000–1010（exact=980）；1000–1500 在 4MB（exact=4086）與 64kB（exact=980 lossy=3106、Rows Removed by Index Recheck: 340429）。 |
| `runs/ios.json` | Index Only Scan `Heap Fetches: 0` → `UPDATE … WHERE id % 100 = 0`（5,000 筆，每頁都被改）→ 4849 → `VACUUM` → 0。 |
| `runs/ios-bypass.json` | 只更新一天 686 筆：`VACUUM (VERBOSE)` 印出 `index scan bypassed: 7 pages …`，之後 `Heap Fetches: 854`；`VACUUM (INDEX_CLEANUP ON)` 後才是 0。第 2 步用 `sbx trim` 節錄到 orders 本身的 13 行。 |

## 「多勾不相關的索引，計畫不變」的驗證（沒有錄進 runs）

在錄 `plansim.json` 的同一份資料、同一次統計資訊下，用 `BEGIN; DROP INDEX …; EXPLAIN (COSTS OFF) …; ROLLBACK;`
把 16 個候選查詢 × 四個索引的 16 種有無組合（共 256 個）全部跑過，依「相關索引的子集合」分組，**每組的計畫形狀完全相同（0 個不一致）**。
所以 widget 依「目前勾選 ∩ 這個查詢的相關欄位」選紀錄，畫面上會說明其他索引勾不勾都一樣。
（腳本在暫存目錄 `work/u3/matrix.sql`、`checkrel.py`，不在 repo 裡。）

順帶觀察到的計畫（可用來加題目）：`customer_id = 3 AND created_at 3 月` 兩個索引都在時走 created_at 的 Index Scan＋Filter（不是 BitmapAnd）；
`customer_id = 3 AND amount 1000–1500`、`cancelled AND amount 1000–1500` 都是 BitmapAnd；半年（25%）沒有索引時是單一程序 Seq Scan。

## widget：`widgets/plan-sim.js`

- 讀者操作：勾選 `orders` 上的四個索引、從下拉選單選 12 個查詢之一（顧客 4242／大客戶 3、日期一天／3 月／全年、cancelled／delivered、
  金額窄／寬範圍、兩個條件 ×2、只取 created_at 的 Index Only Scan）。「先猜再看」開著時，沒看過的組合要先選 Seq／Index／Bitmap／Index Only Scan（或略過），
  揭曉後顯示猜對與否並累計「猜對 X／Y」（存在 `ctx.state`，可「重新計分」）。
- 結果：計畫樹（節點名稱、索引、估計 vs 實際列數、Buffers、Heap Blocks、Heap Fetches、條件式與 Rows Removed by Filter）、
  執行時間長條（這個組合 vs 同一查詢沒有任何索引，寫出倍數；差距在 15% 內顯示「差不多」）、一句白話解說（`ctx.data` 的 `why`）、
  下一步建議、可展開的原始 EXPLAIN 輸出（附「runs/plansim.json 第 N 步」）。
- 資料：計畫、列數、Buffers、Execution Time 全部用 `parsePlan()` 從 `runs/plansim.json` 的 `output` 解析；內嵌 JSON 只有
  查詢 → `uses`（相關欄位）→ `cases`（相關索引子集合的鍵，例如 `"status+created_at"`、沒有索引是 `""`）→ `{step, why}`。
  鍵的欄位順序要和 `uses` 相同。已用腳本核對 28 個 case 的 step 與紀錄裡的 SQL、DROP INDEX 清單一致。
- 版面：控制項在上；計畫樹在寬度 ≥ 620px 時橫向（子節點在左、箭頭指向父節點），窄螢幕或三層的樹（BitmapAnd）改縱向縮排。
  只用 `--ac-*` 變數；按鈕、checkbox、select 都是原生元素；猜完後焦點移到結果；`aria-live` 播報計畫與時間；`ctx.reducedMotion` 時取消展開箭頭的轉場。
- 沒有 JS 時：元素裡是一張 8 列的小表（查詢 → 計畫 → 有索引／沒有索引的時間）。

## 與規格不同的地方

- **「有索引卻沒用」的反直覺示範改用 `amount > 1000`**。規格指定 `status = 'delivered'`，但實測強制 Index Scan 並不比 Seq Scan 慢
  （15.885 vs 17.622 ms）：B-tree 裡同一個值的項目依 TID 排列，單一值的 Index Scan 其實是循序讀頁面，而規劃器只看整欄 correlation 0.65。
  這個結果照實寫成一個 note callout（「規劃器也會算錯」），並附 `forced.json` 第 4 步。
- **交叉點圖拉到 100%**（規格是 0.1%–50%）：多了 75%、100% 才看得到 created_at 的 Seq Scan 交叉點與規劃器改選 Seq Scan。
  範圍改成單邊（`created_at < 日期`、`amount < 上限`），讓 SQL 簡單。規劃器的選擇寫在圖的 note 與正文，沒有另畫一條線（會和被選中的線重疊）。
- 下拉選單 12 個查詢，比「約 8–10 個」多：保留兩個組合條件（一個 BitmapAnd、一個「只用一個索引＋Filter」）和 Index Only Scan，沒有放「半年」（和全年的結論相同）。
- Index Only Scan 的 UPDATE 用 `WHERE id % 100 = 0`（5,000 筆、遍布每一頁），而不是集中的「幾千筆」：集中的少量更新會觸發 VACUUM 的
  index cleanup bypass（有死項目的頁面 < 2%），`VACUUM` 之後 `Heap Fetches` 不會歸零。這個情況另錄成 `ios-bypass.json`，放在收合的 callout。

## 已知限制與可以加深的方向

- 模擬器的時間是單次 `EXPLAIN ANALYZE`（含計時開銷），和 `bench`（TIMING OFF）的數字不能直接比；共用主機有 ±20–30% 浮動。
- 所有量測都在資料全在 shared_buffers 的情況下（32 MB 表），隨機讀很便宜；冷快取或真的硬碟上，Index Scan 在隨機欄位會更早輸。
  可以加一組 `random_page_cost = 1.1`（SSD 常見設定）前後的計畫對照。
- 可加：`enable_*` 都關掉時 PG 18 的 `Disabled: true` 標記；`BitmapOr`（跨欄位 OR，第 5 單元也會碰到）。

## 自我檢查結果

- `npm run check -- --unit pg-query-plans/scan-types --json`：`ok: true`，本單元沒有 warning（只剩其他單元的 objectives 提醒）。
- `sbx verify content/courses/pg-query-plans/units/scan-types/runs/*.json`：7 份全部通過。
- 截圖（暫存目錄 `work/u3/shot/`）：1280／390、淺色／深色，模擬器的猜題、揭曉、BitmapAnd（三層樹）、沒有索引（Gather）、展開原始輸出各狀態都看過，沒有 console 錯誤、沒有橫向捲動。
