# slow-query 製作筆記（不發布）

## 實跑環境
- 沙盒 `u1-pg`：`postgres:18-alpine`（PostgreSQL 18.7，Alpine 3.25，x86_64），`--mem 4g --cpus 2`，預設設定。
- 資料：`assets/setup.sql`（全課共用，不要改）。錄 `setup.json` 前重開過容器，所以第 1 步有第一次執行才會出現的 `NOTICE:  database "shop" does not exist, skipping`。
- 錄製順序（狀態有關）：setup → explain-only → typo → delete → verbose → bench 第 1–2 步（無索引）→ opening（第 3 步建索引）→ bench 第 3–4 步 → customer3（有索引）。
  opening 重錄過一次：第一版「建索引」與「再查一次」分在兩個新的 psql 連線，第二次查詢的 `\timing` 含新連線第一次規劃的成本（2.890 ms），比較起來失真；現版把 CREATE INDEX 與再查一次放在同一步（同一個連線）。

## runs
| 檔案 | 內容 | 文中引用的數字 |
|---|---|---|
| `opening.json` | 開場回放 4 步：`\timing` 慢查詢 → EXPLAIN ANALYZE → CREATE INDEX＋再查一次 → EXPLAIN ANALYZE | `Time: 11.728 ms`、`13.759 ms`、`Time: 92.586 ms`、`Time: 0.452 ms`、`0.131 ms` |
| `setup.json` | 灌資料、`\dt+`、`\d orders`、count | 32 MB、4560 kB、500000、50000 |
| `explain-only.json` | 只用 EXPLAIN | — |
| `verbose.json` | EXPLAIN (ANALYZE, VERBOSE)，每個 worker 的 rows／Buffers | Worker 0：2 筆、1370 頁；Worker 1：1 筆、1139 頁；leader 推算 6 筆、1577 頁；17.019 ms |
| `delete.json` | BEGIN; EXPLAIN ANALYZE DELETE; count; ROLLBACK; count | 0 → 9、`Rows Removed by Filter: 499991`（loops=1） |
| `typo.json` | `customerid` 打錯（結束碼 1） | `HINT:  Perhaps you meant to reference the column "orders.customer_id".` |
| `bench.json` | bench 9 次：4242／3 建索引前（第 1–2 步）、後（第 3–4 步） | 8.296 → 0.025 ms；7.781 → 1.009 ms |
| `customer3.json` | 建索引後顧客 3 的計畫 | `Heap Blocks: exact=2880`、`Buffers: shared hit=2887` |

圖表 `#bench-chart` 與「每秒 200 次」表格都取自 `bench.json`（中位數 × 200）。

## widget：`widgets/plan-annotator.js`（EXPLAIN 互動標註）
- 資料：`ctx.runs('opening')` 第一個與最後一個含 `Execution Time:` 的步驟（建索引前／後），`ctx.runs('explain-only')`（只用 EXPLAIN）。換紀錄不用改 widget。
- `planText()` 去掉 psql 表頭與 `(N rows)`；`parsePlan()` 用正規式切出熱點（節點名稱、`->`、cost、估計 rows、width、actual time、實際 rows、loops、Workers Planned／Launched、Filter、Rows Removed by Filter、Buffers、Planning Buffers、Heap Blocks、Index Cond、Recheck Cond、Index Searches、Planning／Execution Time），並建出節點樹（縮排決定父子）。
- `explainHotspot()` 產生「這是什麼／怎麼讀／這一次」，「這一次」的數字全從解析結果算（例：`166664 × 3 = 499,992`、Gather 的 cost ＝ 子節點 6690.17 ＋ 1000 ＋ 1.10、平行節點估計 11 ÷ 2.4 ≈ 5、Buffers 12 ＝ 3 ＋ 9），也會引用另一份計畫對照（建索引前後的 Execution Time、根節點 cost、頁數）。
- 模式：導覽（每份計畫 9–14 步，`TOURS`）、自由點（切換計畫時停在同一種欄位）、找找看（5 題，`QUIZ`；顏色會關掉，答錯有針對性提示、兩次錯給提示、可看答案，計第一次就點對的題數）。
- 顏色分類：節點／估計／實際／條件／頁面／總時間，用 `--ac-ansi-*`（計畫框兩種主題都是深底）。
- 版面：寬度 ≥ 560px 預設「自動換行」（懸掛縮排＋行號，括號與熱點綁在一起不單獨折行）；更窄預設不換行、框內橫向捲動，選到的熱點自動捲進可見範圍。讀者切換過就記住。
  說明面板在 widget 容器 ≥ 980px 時放右側，否則在計畫下方——文章欄寬 46rem（約 734px），計畫每行 100–130 字元，放旁邊會擠到每行折三次，所以實際上都在下方；窄螢幕點了熱點後若面板在畫面外會捲過去。
- 鍵盤：熱點都是 `<button>`（Tab 可達、Enter 觸發），方向鍵／Home／End 在熱點間移動；說明面板 `aria-live`。
- 純函式可在 Node 測：`node <腳本>` import 後對 runs 跑 `parsePlan`／`explainHotspot`（製作時用的測試腳本放在暫存目錄，沒進 repo）。

## 其他互動
- `ac-terminal`（opening，rows=18）、`ac-steps`（verbose 的 18 行，6 步追蹤每個行程的頁數、留下筆數、平均）、2 個 `ac-reveal`（DELETE 會不會真的刪；顧客 3 會不會也快 300 倍）、`ac-chart`、`ac-glossary`＋`ac-term`、測驗 4 題、練習 6 步（最後 DROP INDEX 還原，讓下一單元從「只有主鍵」的狀態開始）。

## 已知限制與可以加深的方向
- 估計列數（`rows=11`）來自 ANALYZE 抽樣，讀者的數字可能略有不同；練習清單已註明。`Rows Removed by Filter: 166664`、`Heap Blocks: exact=9` 是確定的。
- 開場 `\timing` 的 26 倍、Execution Time 的 105 倍、bench 的 330 倍是三種量法，文中各自說明；圖表只用 bench。
- 可以加：每秒請求數滑桿換算 CPU 負載的小互動；在 widget 加第四份計畫（DELETE 的非平行 Seq Scan，對照 loops=1）。
