# statistics 單元筆記（不發布）

單元 7「統計資訊與 ANALYZE：規劃器的估算從哪來」，全課最後一個單元。

## 實跑環境

- `postgres:18-alpine`（PostgreSQL 18.7），sbx 沙盒 `u7-pg`，`--mem 4g --cpus 2`，預設設定，`TimeZone` = UTC。
- 資料：`../slow-query/assets/setup.sql`（全課共用，沒有改）。
- 實驗用 SQL 草稿在工作室暫存目錄 `work/u7/`（`addresses.sql`、`try-conds.sh`、`edge.sh`），沒有放進 repo；
  `addresses.sql` 的內容和 unit.md 的程式碼區塊、`runs/addresses.json` 第 1 步一模一樣。

## 錄製順序（有先後關係，重錄時要照這個順序）

`orders` 的統計是抽樣的，所以「計算機的資料」與「驗證用的 EXPLAIN」必須來自同一次 ANALYZE，之後才能動 `orders` 的統計。

1. `stats.json`：`pg_class`（reltuples／relpages）＋ `pg_stats` 四個欄位（`psql -x -A`，每欄一步，`key|value` 格式給 widget 解析）。
2. `verify.json`：12 個條件，每步 `EXPLAIN SELECT * FROM orders WHERE …` ＋ `SELECT count(*) …`。和 1 同一份統計（setup.sql 結尾的 VACUUM ANALYZE）。
3. `reveal.json`：建 `orders_customer_id_idx`、`orders_created_at_idx`，「我的訂單」查詢在顧客 3（Index Scan Backward）與 4242（Bitmap ＋ Sort）的計畫，以及 pg_stats。統計仍和 1 相同。
4. `stale.json` 第 1–3 步 → `stale-why.json`（三步，統計還是舊的時候錄）→ `stale.json` 第 4–5 步。開場的 `ac-terminal`。
5. `stale-measure.json`：重建同樣的過時情境，建 `check_est(tbl, cond)` 小函式（`EXPLAIN (FORMAT JSON)` 的 Plan Rows ＋ `count(*)`），ANALYZE 前後六個條件與兩個查詢的 `bench`。兩張 `ac-chart` 的數字都來自這裡。
6. `target.json`：`customer_id` 的 statistics target 100 → 1000 → 改回 -1（這一步會改掉 orders 的統計）。
7. `addresses.json`：相依欄位與 `CREATE STATISTICS … (dependencies)`。
8. `autoanalyze.json`：最後錄，會 UPDATE `orders` 50,100 列並觸發 autoanalyze（兩次 `sleep 70`）。

「過時前」的統計是 1,000 筆整張讀完算的，所以是確定的（估計 45 筆、`rows=19`、Gather `rows=5`）；ANALYZE 之後的估計每次抽樣略有不同。

## 圖表數字

- `stale-estimates`（橫條圖）：`stale-measure.json` 第 3、6 步。ANALYZE 前 `created_at >= '2025-01-01'` 估 45、實際 249029。
- `stale-bench`：`stale-measure.json` 第 4、7 步，`bench` 9 次中位數：全年 141.767 → 28.434 ms，下半年 76.491 → 23.798 ms。共用主機，±20–30% 浮動。

## widget：`widgets/estimator.js`（規劃器估算計算機）

- 讀 `runs/stats.json` 與 `runs/verify.json`，解析都是匯出的純函式（`parseStatsRun`、`parseVerifyRun`、`parsePgArray`、`parseTs`）。
- 算法逐行對照 PostgreSQL 18 原始碼（REL_18_STABLE）：`selfuncs.c` 的 `var_eq_const`、`scalarineqsel`、`mcv_selectivity`、
  `ineq_histogram_selectivity`（含第一個桶的 `eq_selec` 修正、`<`／`>=` 扣掉一個值、1% 個桶的 cutoff）、`get_variable_numdistinct`；
  `clausesel.c` 的範圍配對（BETWEEN ＝ hibound ＋ lobound − 1 ＋ null_frac，≤ 0 時的 1e-10／0.005）；`clamp_row_est`（rint，至少 1）。
  `most_common_freqs`、`null_frac`、`n_distinct` 用 `Math.fround` 還原成 float4，和 C 的 double 運算一致。
- 驗證：12 個紀錄條件全部和 EXPLAIN 一字不差；另外用 26 個沒錄的條件（第一個桶、超出兩端、`<=`／`>=`、BETWEEN 負值、時間等值…）
  對照當時沙盒裡的 EXPLAIN，也全部一致（測試腳本在暫存目錄 `work/u7/test/`，沒有放進 repo）。
- 讀者操作：選欄位（status／customer_id／amount／created_at）、運算子（=、<、>、BETWEEN；status 只有 =，另有「refunded」示範不在統計裡的值）、
  值（數字框、日期框、滑桿；customer_id 有快速鍵 3／4242／17198／17658／60000）；看 MCV 長條或標籤（符合的標亮）、等高直方圖色帶
  （完整涵蓋的桶標亮、部分涵蓋的桶框起來並另有放大條）、逐步公式；實跑過的條件並列「EXPLAIN 的估計／計算機／實際／誤差」；
  底部總表 12 個條件可點一下載入。輸入驗證：非整數、空白、日期格式、BETWEEN 上限小於下限。
- 已知限制：沒有模擬「有索引時用 `get_actual_variable_range` 修正直方圖兩端」（頁尾有說明；這張表在這四欄沒有索引）；
  只處理單一欄位的條件，不做多條件 AND（相依欄位那一節用實跑說明）；時間值以紀錄裡的時區（UTC）解讀。

## 其他

- 開場的 EXPLAIN ANALYZE 很寬，回放時關鍵的 `rows=` 在右邊，要左右捲動；note 已經寫出要看的數字。試過 `psql -P format=wrapped`，會把字從中間切斷，更難讀，所以沒用。
- `stale-why.json` 第 3 步的 `n_mod_since_analyze` 是 500000、`n_live_tup` 是 501000（比預期多 1,000）：第一天那 1,000 筆的計數和 ANALYZE 在同一個連線，晚一步才送進統計。note 裡照實說明。
- statistics target 實驗的結果不是全部變準：17198 從高估 5 倍變成低估約 2 倍。文中照實寫成「誤差變小，但仍是抽樣」。
- 可以加深的方向：widget 加「兩個欄位 AND」模式（相乘 vs dependencies）；把 `get_actual_variable_range` 也模擬進去；
  開場加一個「內層沒有索引」的版本（配 `statement_timeout`），讓誤判的後果更戲劇化。

## 自我檢查結果

- `npm run check -- --unit pg-query-plans/statistics --json`：`{"ok":true,"problems":[]}`。
- `sbx verify runs/*.json`：9 份全部通過。
- 截圖（1280／390、淺色／深色、操作後狀態）：沒有 console 錯誤、元件都載入、沒有橫向捲動。
