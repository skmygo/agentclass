# index-pitfalls 製作筆記（不發布）

## 實跑環境

- 沙盒 `u5-pg`：`postgres:18-alpine`（PostgreSQL 18.7，x86_64-pc-linux-musl，Alpine 3.25），`--mem 4g --cpus 2`，預設設定。
- 資料：`../slow-query/assets/setup.sql`（固定種子）。錄製前重灌一次，起點只有 `customers_pkey`、`orders_pkey`。
- 定序 `en_US.utf8`（`datlocprovider = c`，libc）、時區 `UTC`。
- 每份紀錄（一節一份）都從「只有主鍵」開始、最後一步刪掉該節建的索引，所以各檔可以獨立重錄；重錄某一份時不必動其他份。
- 錄製用的小腳本在暫存目錄 `work/u5/scripts/rec.sh`（把 stdin 的 SQL 包成 `psql <<'SQL' … SQL` 交給 `sbx exec --record`）。`$$` 一定要放在 heredoc 裡，不然會被 shell 展開。

## 實跑紀錄（runs/）

| 檔案 | 內容 |
|---|---|
| `p1-lower.json` | 建 `email` 索引 → `email =` 走 Index Scan、`lower(email) =` 變 Seq Scan → bench 兩者 → 運算式索引 `(lower(email))` + `ANALYZE` → bench → 清理 |
| `p2-date.json` | `created_at` 索引；`::date` 的 Parallel Seq Scan vs 半開區間 Index Scan；bench；**故意出錯** `CREATE INDEX ON orders ((created_at::date))` → `functions in index expression must be marked IMMUTABLE`（結束碼 1）；id 500 在 UTC 與台北時區下日期不同；`AT TIME ZONE 'Asia/Taipei'` 的運算式索引（`orders_timezone_idx`）可以建、可以用 |
| `p3-amount.json` | `amount` 索引；`count(*)` 的 `amount * 1.05 > 5000`、移項 `amount > 5000 / 1.05`（仍是 numeric 轉型 → Seq Scan）、整數門檻 `amount > 4761`（Index Only Scan）；三者 bench |
| `p4-type.json` | `id = 42.0`（`(id)::numeric`、Seq Scan）vs `id = 42`；`pg_typeof`；`customer_id = '4242'`（常數被轉成 int，用得到索引）；`4242::bigint` 可、`4242.0` 不可（COSTS OFF）；**故意出錯** `'4242'::text` → `operator does not exist: integer = text`；四個 bench |
| `p5-like.json` | 定序查詢；一般 `email` 索引下 `LIKE 'user42%'` 是 Seq Scan；`text_pattern_ops`（`customers_email_idx1`）修好；`LIKE '%4242%'` Seq Scan；`pg_trgm` GIN（`customers_email_idx2`）修好；`'%@gmail.com'` 用了 trigram 索引但沒變快；`\di+` 大小；bench 共 6 個 |
| `p6-or.json` | 只有 `customer_id` 索引時 `customer_id = 4242 OR amount = 4242` 是 Parallel Seq Scan；加 `amount` 索引後 BitmapOr；同欄 OR 被 PG18 改寫成 `= ANY`；bench 前後 |
| `p7-partial.json` | delivered（80%）沒索引／有索引（不用）／`enable_seqscan = off` 強迫用；`Disabled: true` 對照（`id = 42.0`）；pending 前 50 筆：沒索引／`status` 索引／部分索引 `(created_at) WHERE status = 'pending'`；paid 用不上部分索引；索引大小（344 kB／3456 kB／19 MB）；顧客 3 vs 4242 |

## 自製 widget：`widgets/guess-faster.js`（猜哪個查詢比較快）

- 10 回合。每回合：情境一行、A／B 兩段 SQL（等寬、`pre-wrap` 換行）、三個按鈕「A 比較快／B 比較快／差不多（兩倍以內）」。
- 揭曉：兩邊的 bench 中位數、比例長條（快的綠、慢的紅；差不多時同色）、計畫形狀（bench 的 `plan` 欄）、輸出列數、倍數、原因、「詳見本頁」錨點。累計得分、進度圓點、最後總結（每題對錯與答案、各題「詳見」連結）、「再玩一次」會洗牌題目並隨機對調 A／B。
- **數字全部來自紀錄**：`ctx.runs()` 讀 `runs/*.json`，從 bench 那一步的 `cmd` 抽出 `$$…$$` 之間的查詢當作顯示的 SQL，從 `output` 表格解析 `median_ms`、`rows_out`、`plan`。正解（A 快、B 快、差不多）也由數字算出：比值 < 2 為「差不多」。unit.md 內嵌 JSON 只有情境、原因、`{run, step, tag}` 與錨點。
- 鍵盤：全部是 `<button>`；焦點在元件內時可按 1／2／3。作答後焦點移到「下一題」，下一題時焦點移到題目標題（`tabindex=-1`）。回饋區 `aria-live="polite"`。`ctx.state` 記最高分（`best`）。`ctx.reducedMotion` 時長條不做動畫；rAF 在卸載時取消；事件都掛 `ctx.signal`。
- 390px：容器寬 < 560px 時 A／B 改成上下排。只用 `--ac-*` 變數，淺深色都看過截圖。
- 錨點 id 是 `site/lib/markdown.mjs` 的 `slugify` 算出來的（例如 `坑-1對欄位套函式`）。**改了小節標題要同步改 JSON 的 `see`**。
- 回合與正解（依目前紀錄）：lower(B 866 倍)、id 42 vs 42.0（A 895 倍）、delivered 有無索引（差不多）、日期（A 196 倍）、'4242' vs 4242（差不多）、乘 1.05 vs 移項（差不多）、顧客 3 vs 4242（B 34 倍）、LIKE 前綴兩種索引（A 11 倍）、gmail 有無 trigram（差不多）、跨欄位 OR（B 130 倍）。

## 圖表

- `status-chart`：p7-partial 第 1、4、6、2、8、10 步的 bench 中位數。
- `before-after`：各坑修好前後，取自 p1 第 4／6 步、p2 第 4／5 步、p3 第 5／7 步、p4 第 7／8 步、p5 第 3／5、7／10 步、p6 第 3／5 步、p7 第 8／10 步（pending 的「修好前」是只有一般 `status` 索引）。修好後全部 < 1 ms，長條很短，靠長條旁的數值標籤閱讀。
- 量測條件：`bench` 9 次中位數；postgres:18-alpine、2 CPU、預設設定；共用主機（錄製時有其他作者的沙盒同時在跑），±20–30% 浮動。

## 與規格不同的地方

- **坑 3 的「移項」**：規格寫 `amount * 1.05 > 5000` → `amount > 5000 / 1.05` 修好。實跑發現 `5000 / 1.05` 是 numeric，`amount` 被轉成 numeric，仍然是 Seq Scan（14.977 ms，原寫法 21.467 ms）。教材照實呈現，用 `ac-reveal` 讓讀者先猜，正確修法是整數門檻 `amount > 4761`（Index Only Scan，0.736 ms），也順勢接到坑 4。查詢用 `count(*)`（「有幾筆」），因為 `SELECT *` 會回 2 萬多列。
- **`LIKE '%@gmail.com'` 加 trigram 並沒有變快**（3.059 → 3.024 ms，9,809 位、約 20%，Heap Blocks 565 = 全表）。規格把它當成「反直覺地變快」的例子；實測相反。教材改用 `LIKE '%4242%'`（15 位）示範 trigram 修好（2.092 → 0.134 ms），gmail 當成「trigram 不是萬靈丹、接到不划算」的例子，遊戲裡也是「差不多」題。
- 「`IN (…)` 與 `= ANY` 一樣快」沒有放進遊戲（10 題已滿）；改在坑 6 用實跑說明同欄 OR 被改寫成 `= ANY`。
- 部分索引的預設名稱是 `orders_created_at_idx`（因為坑 2 的 `created_at` 索引已刪掉），文中以「部分索引」稱呼，大小查詢的輸出有 `WHERE (status = 'pending'::text)` 可辨認。
- 「索引只認得它存的東西」一節沒有獨立互動（開場遊戲緊接在前），用表列＋`key` callout。

## 已知限制與可以加深的方向

- customers 只有 565 頁，坑 1、5 的絕對時間差不大（倍數仍明顯）。若要更戲劇化，可以在更大的表上重錄。
- 單次 `EXPLAIN ANALYZE` 的 `Execution Time` 與 bench 中位數不同（例如 p7 第 7 步 16.697 ms vs bench 2.306 ms），文中在「索引只認得它存的東西」一節末尾已說明，以 bench 為準。
- 可加深：`citext` 型別、`ILIKE` 與 trigram、`COLLATE "C"` 欄位、`UNION` 改寫跨欄位 OR、`CREATE INDEX CONCURRENTLY`、運算式索引的統計（接第 7 單元）。

## 自我檢查結果

- `npm run check -- --unit pg-query-plans/index-pitfalls --json`：`ok: true`，本單元沒有 error／warning（警告都在其他單元的 stub）。
- `sbx verify runs/*.json`：7 份全部通過。
- 截圖（暫存目錄 `work/u5/shot/`）：1280／390 淺色、390 深色、作答後、鍵盤作答、總結、洗牌重玩；沒有 console 錯誤、元件載入失敗或橫向捲動。
