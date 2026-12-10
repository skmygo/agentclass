# btree 單元筆記（不發布）

## 實跑環境
- `postgres:18-alpine`（PostgreSQL 18.7，x86_64-pc-linux-musl），sbx 沙盒 `u2-pg`：`--mem 4g --cpus 2`，預設設定，資料由 `../slow-query/assets/setup.sql` 灌入。
- 所有紀錄都由 `sbx exec --record` 產生，`sbx verify runs/*.json` 7 份全部通過。

## runs
| 檔案 | 內容 | 用在 |
|---|---|---|
| `metap.json` | `CREATE EXTENSION pageinspect`；`bt_metap('orders_pkey')` → root 412、level 2 | 「有幾層」的 reveal |
| `walk.json` | 4 步：根頁 412（5 個項目，用 `reverse(decode(...))::bigint` 把 `data` 換回整數）→ 內部頁 698（286 項，high key 312931，第 115 項 249979 → 頁 687）→ 葉頁 687（367 項，prev 686／next 688，第 23 項 250000 → htid (2042,81)）→ `SELECT ctid, *` | 「打開真正的索引」逐步引用；ac-diagram 的數字都出自這裡 |
| `lookup.json` | 1：同一連線跑兩次主鍵 EXPLAIN → `shared hit=7`、`4`；2：`::bigint` 新連線第一次就是 4，找不存在的 600000 → 3；3：`BETWEEN 250000 AND 250999` → ctid (2042,81)–(2050,103)、`shared hit=14`；4：用 `created_at` 找同一筆 → Parallel Seq Scan `shared hit=4086` | Buffers 一節、範圍 reveal；widget 用 `ctx.runs('lookup')` 讀第 1 步最後一個與第 4 步的 `shared hit=` |
| `size.json` | `pg_class`：orders 4086 頁 32 MB、orders_pkey 1374 頁 11 MB；`bt_multi_page_stats`：r 1、i 5（平均 274 項）、l 1367（平均 367 項） | 索引的代價、扇出 callout |
| `error.json` | 故意出錯：`bt_metap('orders_customer_idx')` → `ERROR:  relation "orders_customer_idx" does not exist`；`\di` 列出真正的名稱 | pitfall callout |
| `scale.json` | 1：建 `t_100000`／`t_500000`／`t_1000000`／`t_5000000`（`id` 主鍵、`id_copy` 同值無索引）；2：各自的 level（10 萬筆 level 1，其餘 level 2；根頁項目 274／5／10／49）；3：關閉平行查詢後 `bench(…, 9)`：Index Scan 0.012／0.014／0.014／0.017 ms，Seq Scan 1.506／7.761／16.871／83.700 ms；4：平行開著的 500 萬筆 Seq Scan：93.707（36.723–170.006）ms | 500 萬筆 reveal、scatter 圖、平行查詢說明 |
| `write-cost.json` | `time_insert()`（`clock_timestamp()`，3 次取中位數）寫 orders 前 10 萬筆：0／1／3／5 個索引 → 37.7／81.8／206.5／359.7 ms；之後 `\dt+`、`\di+`：資料表 6544 kB，5 個索引合計 8592 kB | 寫入代價長條圖 |

紀錄完成後實驗表（`t_*`、`w`、`time_insert`）已在沙盒裡刪掉，不影響其他紀錄。

### 實測時發現的細節
- **新連線第一次跑主鍵查詢是 `shared hit=7`，不是 4。** 多的 3 頁是系統目錄：`id` 是 bigint、常數 250000 是 int，第一次要查跨型別比較函式（pg_amproc）。常數寫成 `::bigint` 就第一次是 4（lookup.json 第 2 步證實）。meta 頁不算在執行的 Buffers 裡：規劃器估成本時（`_bt_getrootheight`）已讀過並快取。課文與練習都提醒「同一個連線跑第二次」。
- 找不存在的鍵只讀 3 頁（走到葉頁就知道沒有）。
- 2 CPU 的共用沙盒上，平行 Seq Scan 不比單一程序快（中位數 93.7 vs 83.7 ms，變異很大），所以規模實驗關掉平行查詢，課文有說明並附紀錄。
- orders_pkey 是建表時就有、資料用 INSERT 寫進去（不是事後 CREATE INDEX），但葉頁一樣是 366 鍵／頁；同一版本、同一份 setup.sql，讀者的頁號（root 412 等）應該相同，練習清單照這個寫。

## widget：`widgets/btree.js`
一棵每頁最多 4 個鍵的 B+tree（25 個鍵、3 層、7 個葉頁；頁號模仿由下往上建索引的配置順序，根是頁 9），資料表每頁 3 筆（9 頁）。頁面上用三個實例（`id` 各自不同，狀態分開存）：`data-mode="lookup"`／`"range"`／`"insert"`，三種模式在每個實例裡都能切換。
- **查一筆**：輸入或按 chip（34、42、44、56），上一步／下一步／播放／重來／鍵盤 ← →。每一步亮起目前的頁、標出比對的鍵（藍）、走的指標與連線（探針沿連線移動），說明「29 ≤ 34 < 38 → 第 4 個子頁（頁 5）」；找到時葉頁鍵標綠並拉出 `ctid (4,2)`，最後一步亮起下方資料表頁的那一格。找不到時在葉頁結束並說明。
- **查範圍**：先往下找起點，再沿葉頁鏈結一頁一頁往右（鏈結弧線變綠），遇到 > 上限的鍵標橘色停止；最後列出資料表要讀哪些頁。
- **插入**：先寫資料表（新 ctid），再往下找葉頁；有空位就放進去，滿了先畫出 5 個鍵的溢位頁（紅），再分裂（新頁紫色、分隔鍵複製到上一層），必要時內部頁分裂（分隔鍵「搬」上去）、根分裂（新根，meta 頁更新，樹變 4 層）。結構改變時節點滑到新位置。計數「改寫了幾個索引頁」（含左右鏈結要改的鄰居、meta 頁）。「快轉到根分裂」先插入 18 筆（`FF` 常數），再一步步看第 19 筆（32）讓根分裂——這個序列是用亂數搜尋找到的最短序列之一。
- 對照計數：用索引讀幾頁（索引＋資料表）vs Seq Scan 讀全部資料表頁、比對全部鍵；下方一行用 `runs/lookup.json` 的真實 Buffers（4 vs 4086）。
- 輸入驗證：空白、非數字、小數、超出 1–99、範圍上下限顛倒、重複插入（提示主鍵不能重複）、上限 50 個鍵（請按「重設樹」）。全形數字會轉半形。
- 版面：容器寬 ≥ 600px 用由上而下的樹（SVG 1:1，太寬就在框內橫向捲動並把目前的頁捲到中間，顯示提示）；< 600px 改成縮排式的樹（根在上、越深越往右，葉頁鏈結畫在右側），390px 不需要捲動。`ctx.reducedMotion` 時不做滑動與探針動畫。顏色全部用 `--ac-*`（比對 info、命中 ok、停止 warn、新增 cat-5、溢位 danger）。
- 狀態存 localStorage：模式、輸入、已插入的鍵（重新載入時重播插入）。
- 曾用一份複製的模組在 node 做過不變量測試（所有葉頁同深度、鍵排序、分隔鍵範圍、範圍查找筆數與暴力計算一致，200 組隨機插入）。

## 與規格不同／已知限制
- 練習樹的分裂規則：葉頁 5 個鍵時左 3 右 2；PostgreSQL 實際會依可用空間選分裂點，而且最右邊葉頁分裂時會讓左頁保持接近 fillfactor（遞增的主鍵大多插在最右邊）。課文沒有細講這點。
- 只畫了葉頁之間的鏈結；真實的內部頁之間也有左右鏈結（插入時「改寫鄰居」的計數有算進去）。
- high key 只在 pageinspect 一節說明，動畫沒有畫出 high key。
- 寬版樹插入很多鍵（例如快轉後 17 個葉頁）時要在框內橫向捲動。

## 可以加深的方向
- 用很長的 text 鍵建索引（扇出小）示範層數變多；或實測 3 千萬筆時是否長到 4 層（目前課文的「約 3 千萬筆」是 286 × 286 × 366 的推算）。
- PostgreSQL 13+ 的 deduplication（`status` 索引只有 656 kB）與 `fillfactor` 的影響。
- 在 widget 加「先猜要讀幾頁」的作答模式。
