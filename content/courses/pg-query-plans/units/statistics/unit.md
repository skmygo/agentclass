---
title: 統計資訊與 ANALYZE：規劃器的估算從哪來
summary: EXPLAIN 裡的每個 rows= 都是從 pg_stats 的 MCV、直方圖與 n_distinct 算出來的。親手照公式算一次，看統計過時怎麼讓計畫走錯路，再用 ANALYZE、statistics target 與 CREATE STATISTICS 修好；最後用一張診斷流程串起整門課。
duration: 18
objectives:
  - 從 `pg_stats` 讀出 `null_frac`、`n_distinct`、MCV、直方圖與 `correlation`
  - 用 MCV 與直方圖手算等值與範圍條件的估計列數，並和 EXPLAIN 對上
  - 認出「估計和實際差很多」造成的壞計畫，用 `ANALYZE`、提高 statistics target、`CREATE STATISTICS` 修正
  - 說出 autovacuum 什麼時候會自動 ANALYZE
prereqs:
  - 讀過[Seq Scan、Index Scan、Bitmap Scan：規劃器怎麼選](../scan-types/)：選擇度決定掃描方式
  - 讀過[JOIN 的三種演算法](../join-algorithms/)：Nested Loop 只在外層很少時划算
---

上一單元看到：Nested Loop 只有在外層很少時划算，兩邊都多的時候該用 Hash Join。可是「很少」是誰說的？規劃器在執行之前就得做決定，它手上只有估計——就是整門課的 EXPLAIN 裡一直出現的那個 `rows=`。這個單元揭開這個數字從哪來，以及它錯了會發生什麼事。

先看一個真的會發生的場景：一張匯入表上線第一天只有 1,000 筆，有人順手 ANALYZE 了；之後整批匯入 499,000 筆，沒有人再 ANALYZE。按播放看同一個查詢在 `ANALYZE` 前後的計畫，每一步下方的說明會告訴你該看哪一行。

<ac-terminal src="./runs/stale.json" rows="22">
</ac-terminal>

資料一筆都沒變，只多跑了一次 `ANALYZE`：`Execution Time` 從 142.479 ms 降到 33.335 ms，讀過的緩衝區從 `shared hit=751178` 降到 `5797`。規劃器沒有變笨，是它手上的數字過時了。要知道它為什麼會這樣選，得先看它手上有哪些數字。

## 規劃器手上的數字：pg_class 與 pg_stats

規劃器估計列數時不會去數資料，它只查兩個地方。第一個是 `pg_class`：這張表上次 ANALYZE（或 VACUUM）時有幾筆（`reltuples`）、幾頁（`relpages`）。

<ac-run src="./runs/stats.json" step="1"></ac-run>

第二個是 `pg_stats`。`ANALYZE` 從表裡隨機抽樣（預設 30,000 筆），替每個欄位整理出一份摘要，裡面最重要的是<ac-term def="most common values：抽樣裡出現最多次的值，連同各自佔的比例（most_common_freqs）。">MCV</ac-term>與<ac-term def="把 MCV 以外的值排序後切成 100 個「列數一樣多」的桶，記下 101 個邊界。桶裝的列數相同，值域寬窄不一。">直方圖</ac-term>。`customer_id` 的長這樣：

<ac-run src="./runs/stats.json" step="3"></ac-run>

| 欄位 | 意思 | `customer_id` 的值 |
|---|---|---|
| `null_frac` | NULL 佔的比例 | `0` |
| `n_distinct` | 有幾種不同的值；負數表示「筆數的幾倍」，`-1` 就是每筆都不同 | `44380` |
| `most_common_vals`／`most_common_freqs` | 最常見的值（MCV）與各自的比例 | 大客戶 2、3、4、1，還有 17198 |
| `histogram_bounds` | MCV 以外的值排序後切成 100 個等量的桶，這是 101 個邊界 | `5`、`483`、`975`……`49998` |
| `correlation` | 欄位順序和資料實體順序的相關程度（[第 3 單元](../scan-types/)用過） | `0.0071623162` |

其他欄位各有各的樣子：`status` 只有 5 種值，全部進了 MCV，所以沒有直方圖；`created_at` 幾乎每筆都不同，`n_distinct` 是 `-1`，沒有 MCV，只有直方圖。

## 親手算一次：規劃器估算計算機

有了這些數字，規劃器用幾條很短的公式算出選擇度（selectivity），再乘上筆數：

- **等值、值在 MCV 裡**：選擇度＝它的頻率。
- **等值、值不在 MCV 裡**：MCV 以外的比例 (1 − ΣMCV 頻率 − `null_frac`)，平均分給其餘 (`n_distinct` − MCV 個數) 種值。
- **範圍（`<`、`>`、`BETWEEN`）**：找出值落在直方圖的哪個桶，前面的桶整個算、這個桶依位置線性內插，乘上 MCV 以外的比例，再加上 MCV 裡符合條件的頻率。
- **估計列數**＝選擇度 × `reltuples`，四捨五入，至少 1。

下面的計算機讀的就是上面那份實跑的 `pg_stats`，照 PostgreSQL 18 原始碼的公式一步步算。選欄位、運算子和值（範圍可以拖滑桿），看 MCV 與直方圖哪些部分被算進去。挑一個「實跑過的條件」，可以並排看 EXPLAIN 的估計、計算機算的、真正的筆數——12 個條件，計算機和 EXPLAIN 一筆都不差。

<ac-widget src="./widgets/estimator.js" height="1400" title="規劃器估算計算機">

（這個互動元件需要 JavaScript。）以 `customer_id = 4242` 為例：4242 不在 MCV 裡；MCV 五個頻率加起來是 0.0389667，其餘的比例是 1 − 0.0389667 − 0 = 0.961033，平均分給 44380 − 5 = 44375 種值，選擇度 0.0000216571，乘上 500000 得 10.83，估計 11 筆。範圍的例子 `amount < 1000`：1000 落在第 20 個桶 [996, 1043] 的 0.0851 處，直方圖比例 (19 + 0.0851) ÷ 100 = 0.190851，「小於」不含等於再扣一個值的份量，得 0.190648；乘上 MCV 以外的比例 (1 − 0.0087)，再加上 MCV 裡 775、574、110 的頻率 0.00153333，選擇度 0.190523，估計 95261 筆。

12 個實跑條件，EXPLAIN 的估計與實際筆數：

| 條件 | EXPLAIN 的估計 | 實際 |
|---|---|---|
| `status = 'delivered'` | 397983 | 399661 |
| `status = 'cancelled'` | 4817 | 5009 |
| `customer_id = 3` | 4883 | 5005 |
| `customer_id = 4242` | 11 | 9 |
| `customer_id = 17198` | 100 | 20 |
| `customer_id = 17658` | 11 | 26 |
| `amount = 1000` | 100 | 97 |
| `amount < 1000` | 95261 | 95881 |
| `amount BETWEEN 2000 AND 2100` | 10005 | 10224 |
| `amount > 5000` | 50 | 0 |
| `created_at < '2024-03-01'` | 41190 | 41143 |
| `created_at BETWEEN '2025-06-01' AND '2025-06-30'` | 19608 | 19886 |

</ac-widget>

玩的時候留意這幾個條件，它們把估計的極限都露出來了：

- `customer_id = 17198` 估 100、實際 20：它在 30,000 筆樣本裡剛好出現 6 次，被當成「常見值」。統計是抽樣，抽樣就有運氣。
- `customer_id = 17658` 估 11、實際 26：不在 MCV 的值一律拿平均，特別多的少數會被低估。
- `amount > 5000` 估 50、實際 0：直方圖最大的邊界就是 5000，照理是 0 筆，但規劃器不完全相信直方圖的兩端（可能已經過時），最低給 1% 個桶的量。
- `status` 選 `refunded`：五種值的頻率加起來已經是 100%，規劃器認為幾乎不可能，但估計列數最少是 1。

<ac-reveal prompt="「我的訂單」頁的查詢是 `SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC LIMIT 20`，`customer_id` 與 `created_at` 上各有一個索引。換成顧客 3 和顧客 4242，規劃器各估幾筆？會選同一個計畫嗎？（可以先用上面的計算機算）">

顧客 3 估 4883 筆、顧客 4242 估 11 筆，計畫完全不同。顧客 3 在 MCV 裡；規劃器認為每 100 筆訂單就有 1 筆是他的，於是沿著 `created_at` 的索引從最新往回走、邊走邊過濾，丟掉 1806 筆就湊滿了 20 筆：

<ac-run src="./runs/reveal.json" step="2"></ac-run>

顧客 4242 不在 MCV，只分到平均的 11 筆。這麼少的話，倒著走時間索引要走過大半張表才湊得到；何況他總共只有 9 筆，湊不滿 20 筆，得把整個索引走完才能確定沒有了。規劃器改用 `customer_id` 的索引撈出這幾筆再排序：

<ac-run src="./runs/reveal.json" step="3"></ac-run>

兩個估計都來自同一份統計：3 在 `most_common_vals` 裡，頻率 0.009766666；4242 不在，只能分到「其他顧客的平均」。

<ac-run src="./runs/reveal.json" step="4"></ac-run>

</ac-reveal>

## 統計過時：開場的查詢錯在哪

回到開場。在 `ANALYZE` 之前，規劃器手上的 `orders_import` 統計長這樣：

<ac-run src="./runs/stale-why.json" step="1-2"></ac-run>

- **總筆數猜得差不多**：`pg_class` 還記著 1000 筆、9 頁，但檔案現在有 4086 頁。規劃器會照「每頁幾筆」等比例放大：1000 ÷ 9 × 4086 ≈ 45 萬筆。
- **分布完全錯了**：直方圖是第一天那 1,000 筆做的，最大的邊界停在 `2024-01-02 10:59:52.108869+00`。`created_at >= '2025-01-01'` 整個落在直方圖右邊之外，規劃器只給最低的 0.01%：45 萬 × 0.0001 ≈ 45 筆（`Parallel Seq Scan` 的 `rows=19` 是每個 worker 的份量）。實際是 249,029 筆。
- **後果**：外層只有 45 筆的話，Nested Loop 對 `customers_pkey` 查 45 次是最便宜的做法（[第 6 單元](../join-algorithms/)）；變成 249,029 次，就輸給「把 customers 掃一次建成雜湊表」的 Hash Join 了。

同一個時間點，用六個條件量估計與實際（量法見圖下方的說明框）：

<ac-chart id="stale-estimates" height="340">
<script type="application/json">
{
  "type": "bar",
  "horizontal": true,
  "title": "orders_import：ANALYZE 前後的估計列數 vs 實際列數",
  "x": { "label": "WHERE 條件" },
  "y": { "label": "列數", "unit": "筆" },
  "labels": ["created_at >= '2025-01-01'", "created_at < '2024-07-01'", "status = 'delivered'", "status = 'shipped'", "amount < 1000", "customer_id <= 4"],
  "series": [
    { "name": "實際", "values": [249029, 124800, 399661, 50004, 95881, 20068] },
    { "name": "ANALYZE 前的估計", "values": [45, 453955, 355936, 50848, 88168, 16387] },
    { "name": "ANALYZE 後的估計", "values": [246716, 125072, 399850, 49067, 95735, 19565] }
  ],
  "note": "實跑紀錄 `runs/stale-measure.json` 第 3、6 步：`EXPLAIN (FORMAT JSON)` 的估計列數與 `count(*)`。ANALYZE 前第一個條件只估 45 筆，長條短到看不見。postgres:18-alpine、2 CPU、預設設定。"
}
</script>
</ac-chart>

錯得離譜的只有和 `created_at` 有關的兩個條件，而且方向相反：`>= '2025-01-01'` 低估了五千多倍；`< '2024-07-01'` 也落在直方圖右邊，規劃器以為「幾乎全部都是」，估 453955、實際 124800。`status`、`amount`、`customer_id` 的分布沒有變，只差一到兩成——這部分主要來自總筆數只推算到 45 萬。ANALYZE 之後，六個條件都差不到 3%。

執行時間（開場的查詢，以及同一個查詢只查 2025 下半年）：

<ac-chart id="stale-bench">
<script type="application/json">
{
  "type": "bar",
  "title": "ANALYZE 前後的執行時間",
  "x": { "label": "查詢範圍" },
  "y": { "label": "執行時間（中位數）", "unit": "ms" },
  "labels": ["2025 全年（開場的查詢）", "2025 下半年"],
  "series": [
    { "name": "ANALYZE 前（Nested Loop）", "values": [141.767, 76.491] },
    { "name": "ANALYZE 後（Hash Join）", "values": [28.434, 23.798] }
  ],
  "note": "`bench` 9 次中位數；postgres:18-alpine、2 CPU、預設設定；共用主機，時間有 ±20–30% 浮動。實跑紀錄 `runs/stale-measure.json` 第 4、7 步。"
}
</script>
</ac-chart>

全年的查詢慢了約 5 倍，下半年約 3 倍：符合的列越多，Nested Loop 多做的索引查找就越多，差距越大。如果內層沒有索引可用，同樣的誤判會變成「每一筆外層都掃一次整張表」，那就不是幾倍的問題了。

<ac-callout type="note" title="圖上的估計與實際怎麼量的" collapsed>

用一個小函式把條件分別丟給 `EXPLAIN (FORMAT JSON)` 與 `count(*)`，一次列出估計與實際：

<ac-run src="./runs/stale-measure.json" step="2-3"></ac-run>

</ac-callout>

## 修正一：ANALYZE，以及 autovacuum 什麼時候幫你做

最直接的修法就是開場那一行 `ANALYZE orders_import;`。平常不太需要手動跑，是因為<ac-term def="PostgreSQL 內建的背景程序，定期檢查每張表，必要時自動執行 VACUUM 與 ANALYZE。">autovacuum</ac-term>會在背景替你做：一張表「上次 ANALYZE 之後改過的列數」（`pg_stat_user_tables` 的 `n_mod_since_analyze`）超過門檻，它就自動 ANALYZE。

門檻 ＝ `autovacuum_analyze_threshold` ＋ `autovacuum_analyze_scale_factor` × `reltuples` ＝ 50 ＋ 0.1 × 筆數

開場那張表改過 500000 列，門檻只有 50 ＋ 0.1 × 1000 ＝ 150，早該重新 ANALYZE 了；只是我們替它關掉了 autovacuum：

<ac-run src="./runs/stale-why.json" step="3"></ac-run>

門檻是不是真的這樣算？拿 50 萬筆的 `orders` 實測：門檻 50050，先改 50,000 筆、等 70 秒，再多改 100 筆、再等 70 秒。

<ac-run src="./runs/autoanalyze.json"></ac-run>

改 50,000 筆時，`last_autoanalyze` 一直是空的；累計 50,100 筆、超過 50050 之後，autovacuum 在下一輪就動手了，`n_mod_since_analyze` 歸零。`last_analyze` 是手動 ANALYZE 的時間，`last_autoanalyze` 是 autovacuum 的時間，兩個都很舊、`n_mod_since_analyze` 又很大，就是統計過時的訊號。

<ac-callout type="pitfall" title="大量匯入之後，自己補一個 ANALYZE">

autovacuum 最快也要等下一輪（`autovacuum_naptime` 預設 1 分鐘），而且大表要改超過一成才動手：50 萬筆的 `orders` 要改 50050 列，5,000 萬筆的表要改 500 萬列。匯入、批次刪改之後馬上就要查詢的流程（ETL、夜間批次、測試資料庫的初始化），在腳本最後加一行 `ANALYZE 表名;`。暫存表（temporary table）autovacuum 完全碰不到，一定要自己 ANALYZE。

</ac-callout>

## 修正二：提高 statistics target

ANALYZE 抽多少筆、MCV 與直方圖記幾項，由<ac-term def="每個欄位統計的詳細程度，預設 default_statistics_target = 100：抽樣 300 × 100 筆，MCV 與直方圖最多各 100 項。">statistics target</ac-term>決定：預設 100，抽樣 300 × 100 ＝ 30,000 筆，MCV 最多 100 個、直方圖 100 個桶。分布很偏、不同值很多的欄位，30,000 筆可能不夠；可以只替那一欄調高。

<ac-run src="./runs/target.json"></ac-run>

調到 1000 之後，`n_distinct` 從 44380 變成 49898，很接近真正的 49999；MCV 從 5 個變成 1000 個。顧客 4242 估 9（實際 9）、17658 估 25（實際 26）都變準了；17198 卻從高估 5 倍變成低估約 2 倍——樣本變大，誤差變小，但仍然是抽樣。代價也看得到：ANALYZE 從 43.964 ms 變成 269.066 ms，統計變大，規劃時要比對的 MCV 也變多。所以不要整個資料庫一起調，只在看到某一欄的估計錯得影響計畫時，針對那一欄調。

## 修正三：相依欄位與 CREATE STATISTICS

規劃器對每個欄位各有一份統計，但**欄位之間的關係**它不知道。多個條件用 `AND` 連起來時，它假設各欄位互相獨立，把選擇度直接相乘。大多數時候差不多，遇到「知道 A 就知道 B」的欄位就會嚴重低估：郵遞區號與縣市、車款與品牌、區與市。

建一張地址表來試：每位顧客一筆，`district` 一定是那個 `city` 底下的區。

```sql title="addresses.sql"
CREATE TABLE addresses AS
SELECT c.id AS customer_id, c.city,
       d.districts[1 + c.id % array_length(d.districts, 1)] AS district
FROM customers c
JOIN (VALUES
  ('台北市', ARRAY['大安區', '信義區', '中山區', '士林區']),
  ('新北市', ARRAY['板橋區', '新莊區', '中和區', '三重區']),
  ('桃園市', ARRAY['桃園區', '中壢區', '平鎮區', '八德區']),
  ('台中市', ARRAY['西屯區', '北屯區', '南屯區', '大里區']),
  ('台南市', ARRAY['永康區', '安平區', '新營區', '仁德區']),
  ('高雄市', ARRAY['鳳山區', '左營區', '三民區', '苓雅區']),
  ('新竹市', ARRAY['東區', '北區', '香山區']),
  ('基隆市', ARRAY['七堵區', '暖暖區', '安樂區']),
  ('嘉義市', ARRAY['西區']),
  ('花蓮縣', ARRAY['花蓮市', '吉安鄉', '壽豐鄉'])
) AS d (city, districts) ON d.city = c.city;
ANALYZE addresses;
```

<ac-reveal prompt="`city = '台北市'` 單獨估 9990 筆、`district = '大安區'` 單獨估 2505 筆，全表 50,000 筆。兩個條件用 AND 連起來，規劃器會估幾筆？實際呢？">

相乘：9990 ÷ 50000 × 2505 ÷ 50000 × 50000 ≈ 500 筆。但大安區本來就在台北市，第二個條件沒有再篩掉任何人，實際是 2473 筆，低估約 5 倍。下面第一步的 `check_est` 是上一節量圖表用的小函式。

<ac-run src="./runs/addresses.json" step="2-3"></ac-run>

</ac-reveal>

修法是告訴規劃器這兩欄有關係：建立<ac-term def="CREATE STATISTICS 建立的跨欄位統計，有 dependencies（函數相依）、ndistinct（多欄組合的不同值個數）、mcv（多欄組合的常見值）三種。">擴充統計</ac-term>（extended statistics），再 ANALYZE 一次。

<ac-run src="./runs/addresses.json" step="4-6"></ac-run>

`"3 => 2": 1.000000` 的意思是：知道 district（第 3 欄）就能百分之百確定 city（第 2 欄）。規劃器用這個係數修正相乘的結果，估計從 500 變成 2555（實際 2473）。`dependencies` 只用在等值條件（`=`、`IN`）；如果相依欄位常一起出現在 `GROUP BY`，改用 `ndistinct`，要估範圍或非等值的組合時用 `mcv`。

## 課程收尾：慢查詢診斷流程

七個單元的工具串起來，就是一套拿到慢查詢之後的固定流程：實測、找到最花時間的節點，再依序問四個問題。點每個節點看該做什麼、回哪個單元複習；按「下一步」照順序走一遍。

<ac-diagram title="慢查詢診斷流程" layout="manual">
<script type="application/json">
{
  "nodes": [
    { "id": "explain", "label": "EXPLAIN 實測", "sub": "ANALYZE, BUFFERS", "kind": "user", "x": 0, "y": 0, "detail": "先確定是哪一個查詢慢（應用程式的慢查詢日誌，或 `pg_stat_statements`），在和正式環境相近的資料上跑 `EXPLAIN (ANALYZE, BUFFERS)`。它會真的執行，改資料的語句要包在交易裡再 `ROLLBACK`。→ [第 1 單元](../slow-query/)" },
    { "id": "hot", "label": "最花時間的節點", "sub": "由下往上讀", "x": 0, "y": 1, "detail": "`actual time` × `loops` 最大、`Buffers` 最多的節點就是瓶頸；`loops` 大於 1 時，`rows` 是每次的平均。接下來對這個節點依序問四個問題。→ [第 1 單元](../slow-query/)" },
    { "id": "est", "label": "估計差很多？", "sub": "rows= 對 rows=", "x": 0, "y": 2, "detail": "同一個節點的估計 `rows=` 和實際 `rows=` 差 10 倍以上？估計錯了，規劃器後面的選擇都可能跟著錯，所以第一個看。" },
    { "id": "fixest", "label": "修統計", "sub": "本單元", "x": 1, "y": 2, "detail": "`ANALYZE` 那張表（先看 `n_mod_since_analyze`、`last_autoanalyze`）；不常見的值估不準就提高那一欄的 statistics target；相依欄位用 `CREATE STATISTICS`。修完回到 EXPLAIN 再量一次。" },
    { "id": "filter", "label": "丟掉大部分列？", "sub": "Rows Removed", "x": 0, "y": 3, "detail": "`Seq Scan` 的 `Rows Removed by Filter` 很大、只留下少數幾筆？" },
    { "id": "fixfilter", "label": "建索引／改寫", "sub": "第 2、4、5 單元", "x": 1, "y": 3, "detail": "沒有索引就建：[B-tree](../btree/)、[複合索引](../composite-index/)（等值欄位在前、範圍在後）。有索引卻沒用到，檢查[讓索引失效的寫法](../index-pitfalls/)。修完再量一次。" },
    { "id": "scan", "label": "掃描方式不對？", "sub": "有索引卻沒用", "x": 0, "y": 4, "detail": "估計準、也有索引，規劃器卻選了 Seq Scan（或反過來）？" },
    { "id": "fixscan", "label": "實測驗證", "sub": "第 3 單元", "x": 1, "y": 4, "detail": "用選擇度與 `correlation` 判斷誰對，用 `SET enable_seqscan = off` 這類參數強制另一種掃描、量量看是不是真的比較快——很多時候規劃器是對的。→ [第 3 單元](../scan-types/)" },
    { "id": "join", "label": "JOIN 選錯？", "sub": "loops 很大", "x": 0, "y": 5, "detail": "Nested Loop 的內層 `loops` 上萬、Hash 的 `Batches` 大於 1？" },
    { "id": "fixjoin", "label": "改善 JOIN", "sub": "第 6 單元", "x": 1, "y": 5, "detail": "Nested Loop 的內層要有索引；Hash 分批就看 `work_mem`。Nested Loop 選錯，常常是外層的估計太小——回到「估計差很多？」。→ [第 6 單元](../join-algorithms/)" }
  ],
  "edges": [
    { "from": "explain", "to": "hot" },
    { "from": "hot", "to": "est" },
    { "from": "est", "to": "fixest", "label": "是" },
    { "from": "est", "to": "filter", "label": "否" },
    { "from": "filter", "to": "fixfilter", "label": "是" },
    { "from": "filter", "to": "scan", "label": "否" },
    { "from": "scan", "to": "fixscan", "label": "是" },
    { "from": "scan", "to": "join", "label": "否" },
    { "from": "join", "to": "fixjoin", "label": "是" }
  ],
  "steps": [
    { "title": "實測、找瓶頸", "text": "用 `EXPLAIN (ANALYZE, BUFFERS)` 實際跑一次，由下往上讀，找出 `actual time` × `loops` 最大的節點。", "nodes": ["explain", "hot"] },
    { "title": "先看估計", "text": "估計和實際差 10 倍以上，先修統計：這一步錯了，後面每個選擇都可能跟著錯。", "nodes": ["est", "fixest"] },
    { "title": "缺索引或索引失效", "text": "估計準了，再看是不是一路掃過整張表、丟掉幾乎所有列。", "nodes": ["filter", "fixfilter"] },
    { "title": "掃描方式", "text": "有索引、估計也準，規劃器仍選了你意外的掃描方式，就強制另一種量量看。", "nodes": ["scan", "fixscan"] },
    { "title": "JOIN", "text": "多表查詢最後看 JOIN 演算法、內層有沒有索引、Hash 有沒有分批。", "nodes": ["join", "fixjoin"] },
    { "title": "修好再量一次", "text": "每改一處就回到 `EXPLAIN (ANALYZE, BUFFERS)` 重新量（`bench` 多跑幾次取中位數），確認變快了，計畫也真的換了。", "nodes": ["explain", "fixest", "fixfilter", "fixscan", "fixjoin"] }
  ]
}
</script>
</ac-diagram>

### 整門課小結

1. [慢查詢現場](../slow-query/)：`EXPLAIN ANALYZE` 由下往上讀，找最花時間的節點；估計與實際並排看。
2. [B-tree](../btree/)：索引是一棵很矮的樹，50 萬筆也只要讀幾個頁面就找到一筆。
3. [三種掃描](../scan-types/)：選擇度與 `correlation` 決定 Seq、Index、Bitmap 誰便宜。
4. [複合索引](../composite-index/)：等值欄位在前、範圍欄位在後，還能順便省掉排序。
5. [讓索引失效的寫法](../index-pitfalls/)：對欄位套函式、型別不一致、前置萬用字元，改寫查詢或建運算式索引。
6. [JOIN 演算法](../join-algorithms/)：Nested Loop、Hash Join、Merge Join 各有划算的資料量。
7. 這個單元：上面每一個選擇都建立在 `rows=` 上，而 `rows=` 來自 `pg_stats`。

### 延伸方向

- **`pg_stat_statements`**：把每一種查詢（參數換成 `$1`）的執行次數、總時間、平均時間累計起來，找出「最值得優化」的查詢——常常不是最慢的那一個，而是每秒跑幾百次的那一個。
- **`auto_explain`**：超過時間門檻的查詢，自動把計畫寫進伺服器日誌（可以帶 ANALYZE 的實際數字），抓得到「只有在正式環境才慢」的那一次。
- 官方文件：[Using EXPLAIN](https://www.postgresql.org/docs/18/using-explain.html)、[Statistics Used by the Planner](https://www.postgresql.org/docs/18/planner-stats.html)（MCV、直方圖、擴充統計的完整說明，附手算範例）。

## 小測驗

<ac-quiz id="stats-quiz">
<script type="application/json">
{"questions": [
  {"type": "fill",
   "q": "`orders.status` 的 `most_common_vals` 是 `{delivered,shipped,paid,pending,cancelled}`，`most_common_freqs` 是 `{0.7959667,0.099533334,0.063533336,0.031333335,0.009633333}`，`reltuples` 是 500000。`EXPLAIN SELECT * FROM orders WHERE status = 'paid'` 第一行的 `rows=` 會是 ___。",
   "answer": ["31767"],
   "explain": "`paid` 在 MCV 裡，選擇度就是它的頻率：0.063533336 × 500000 = 31766.67，四捨五入得 31767。用計算機選 `status = 'paid'` 可以看到同樣的算式。"},
  {"type": "single",
   "q": "開場的 `orders_import` 在 ANALYZE 前，`created_at >= '2025-01-01'` 估 45 筆、實際 249,029 筆。最主要的原因是？",
   "options": ["`reltuples` 還是 1000，規劃器以為整張表只有 1000 筆", "直方圖是用第一天的 1,000 筆做的，最大邊界停在 2024-01-02；條件整個落在直方圖之外，規劃器只給最低的 0.01%", "`created_at` 上沒有索引，規劃器無法估計", "Parallel Seq Scan 把估計除以 worker 的數量"],
   "answer": 1,
   "explain": "總筆數其實猜得差不多：規劃器依目前的 4086 頁把 1000 ÷ 9 頁等比例放大成約 45 萬筆。錯的是分布——直方圖不知道 2025 年的資料存在，45 萬 × 0.0001 ≈ 45。`rows=19` 才是除以 worker 數之後的份量。"},
  {"type": "match",
   "q": "把症狀和最適合的修法配起來。",
   "pairs": [
     ["大量匯入後沒有 ANALYZE，新資料的範圍不在直方圖裡", "`ANALYZE` 那張表"],
     ["不常見的值估得不準，`n_distinct` 明顯比實際少", "替那一欄提高 statistics target"],
     ["`city = … AND district = …` 一起篩選時被嚴重低估", "`CREATE STATISTICS … (dependencies)`"],
     ["估計和實際差不多，但 Seq Scan 丟掉 99% 的列", "建一個合適的索引"]
   ],
   "explain": "前三個都是估計的問題，對應本單元的三種修法；最後一個估計是準的，規劃器沒選錯，是根本沒有更好的路可走——那是第 2、4、5 單元的事。"},
  {"type": "single",
   "q": "一張 `reltuples` 為 2,000,000 的表，autovacuum 參數都是預設。上次 ANALYZE 之後，要改超過多少列，autovacuum 才會自動 ANALYZE？",
   "options": ["2,050 列", "200,050 列", "400,050 列", "不會自動，一定要手動 ANALYZE"],
   "answer": 1,
   "explain": "門檻 ＝ 50 ＋ 0.1 × 2,000,000 ＝ 200,050。本單元在 50 萬筆的 `orders` 上實測：門檻 50050，改 50,000 筆時沒有動作，改到 50,100 筆後下一輪就自動 ANALYZE 了。400,050 是 VACUUM 的預設門檻（scale factor 0.2），不是 ANALYZE 的。"},
  {"type": "single",
   "q": "另一張地址表裡，假設 `city = '花蓮縣'` 佔 7%、`district = '花蓮市'` 佔 2%，花蓮市一定在花蓮縣。沒有擴充統計時，`WHERE city = '花蓮縣' AND district = '花蓮市'` 的估計大約是實際的多少？",
   "options": ["和實際差不多", "約實際的 1/14", "約實際的 1/2", "約實際的 1/50"],
   "answer": 1,
   "explain": "實際上第二個條件已經包含第一個，符合的是全表的 2%；規劃器把兩者相乘得 0.07 × 0.02 = 0.14%，只有實際的 7%，約 1/14。越少見的市，低估得越嚴重——台北市佔 20%，所以台北市大安區只低估約 5 倍。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="stats-practice" title="在自己的機器上做一次">

- [ ] 還沒有 shop 資料庫的話，照[第 1 單元](../slow-query/)的練習起容器、灌資料，再用 `docker exec -it pg psql` 進入 psql。
- [ ] 執行 `SELECT n_distinct, most_common_vals, most_common_freqs FROM pg_stats WHERE tablename = 'orders' AND attname = 'customer_id';`，用「(1 − 頻率總和) ÷ (n_distinct − MCV 個數) × 500000」算出顧客 4242 的估計，再執行 `EXPLAIN SELECT * FROM orders WHERE customer_id = 4242;`：第一行的 `rows=` 應該和你算的一樣（ANALYZE 是抽樣，你的數字可能和本頁的 11 略有不同）。
- [ ] 照開場的前兩步建 `orders_import`、放 1,000 筆、`ANALYZE`、再匯入其餘的；跑開場的 `EXPLAIN ANALYZE`，應該看到 `Nested Loop` 與 `Index Scan using customers_pkey on customers c`，`loops=249029`。再執行 `ANALYZE orders_import;` 重跑一次，應該換成 `Hash Join`，`Execution Time` 少好幾倍。
- [ ] 用上面的 `addresses.sql` 建地址表，執行 `EXPLAIN ANALYZE SELECT * FROM addresses WHERE city = '台北市' AND district = '大安區';`，應該看到估計 `rows=` 約 500、實際 `rows=2473.00`；建立 `CREATE STATISTICS addresses_city_district (dependencies) ON city, district FROM addresses;` 並 `ANALYZE addresses;` 之後再跑，估計應該接近 2500。
- [ ] 清理：`DROP TABLE orders_import, addresses;`。整個環境都不需要了，就在終端機執行 `docker rm -f pg`。

</ac-checklist>

## 小結與下一步

規劃器的 `rows=` 是從 `pg_stats` 的 MCV、直方圖與 `n_distinct` 算出來的，算法簡單到可以手算；統計過時、抽樣的運氣、欄位之間的相依，都會讓它算錯。錯的估計會讓規劃器選錯掃描方式與 JOIN 演算法，修法依序是 `ANALYZE`、提高 statistics target、`CREATE STATISTICS`。

這是整門課的最後一個單元。下次遇到慢查詢，照上面的診斷流程走一遍；哪一站不熟，就從[課程首頁](../)回到那個單元。
