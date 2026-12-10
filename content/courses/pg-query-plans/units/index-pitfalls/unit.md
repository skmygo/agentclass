---
title: 讓索引失效的寫法
summary: 索引明明建好了，查詢還是全表掃描。先猜猜看哪個查詢比較快，再逐一拆解對欄位套函式、轉型、運算、LIKE、跨欄位 OR，以及「其實是不划算」，學會從計畫的 Index Cond 與 Filter 判斷，並用實測證明修法有效。
duration: 18
objectives:
  - 認出讓索引用不上的寫法：對欄位套函式或運算、型別不一致的隱性轉型、非 C 定序與前置萬用字元的 `LIKE`、跨欄位的 `OR`
  - 從計畫判斷條件進了 `Index Cond` 還是留在 `Filter`，並用 `enable_seqscan = off` 分辨「用不上」與「不划算」
  - 用改寫查詢、運算式索引、`text_pattern_ops`、`pg_trgm`、部分索引修好它們，並用前後實測證明
prereqs:
  - 讀過[Seq Scan、Index Scan、Bitmap Scan：規劃器怎麼選](../scan-types/)：選擇度決定規劃器要不要用索引
  - 讀過[複合索引：欄位順序決定能不能用](../composite-index/)：索引是依某種順序排好的值
---

上一單元用複合索引讓查詢只讀需要的那一段。這一單元處理反過來的情況：**索引明明建好了，查詢卻還是全表掃描**。

小島選物的登入頁讓顧客不分大小寫輸入 email，後端寫的是 `WHERE lower(email) = lower($1)`。`customers.email` 早就有索引，每次登入卻都要讀完 5 萬位顧客：實測 7.798 ms，用原值查只要 0.009 ms。這類「寫法讓索引用不上」的坑有好幾種，有的一眼就認得出來，有的連老手都會看走眼。先玩一輪，看看你的直覺準不準。

## 先玩：哪個查詢比較快？

每題兩段 SQL，猜 A 比較快、B 比較快，還是差不多（兩倍以內）。揭曉的數字全部是在 PostgreSQL 18 上用 `bench` 跑 9 次取中位數的實測，來自下面各節的實跑紀錄；答完可以點「詳見」跳到說明那一節。

<ac-widget src="./widgets/guess-faster.js" height="430" title="猜猜看：哪個查詢比較快？">

這個小遊戲需要 JavaScript。以下是其中五題與實測答案（`bench` 9 次中位數）：

- 只有 `email` 的一般索引：`lower(email) = 'user42@outlook.com'` 要 7.798 ms，`email = 'user42@outlook.com'` 只要 0.009 ms，原值快 866 倍。
- 主鍵是 bigint：`id = 42.0` 要 14.323 ms，`id = 42` 只要 0.016 ms——`42.0` 是 numeric，被轉型的是欄位。
- `status = 'delivered'`（約 80% 的訂單）：有 `status` 索引 12.838 ms、沒有 13.106 ms，差不多，規劃器根本不用那個索引。
- 有 `amount` 索引：`amount * 1.05 > 5000` 要 21.467 ms，移項成 `amount > 5000 / 1.05` 仍要 14.977 ms，差不多——右邊是 numeric，欄位還是被轉型。
- 有 `customer_id` 索引：`customer_id = 3` 要 1.740 ms，`customer_id = 4242` 只要 0.051 ms，大客戶 3 有 5,005 筆訂單。

<script type="application/json">
{
  "rounds": [
    {
      "id": "lower",
      "title": "`lower(email)` 對上原值",
      "context": "`customers` 有 5 萬位顧客，只有 `email` 欄位的一般 B-tree 索引。",
      "a": { "run": "p1-lower", "step": 4 },
      "b": { "run": "p1-lower", "step": 3 },
      "why": "索引裡存的是 `email` 的原值。`email =` 的條件進了 `Index Cond`，直接在索引裡找到那一筆；`lower(email)` 是算出來的新值，索引裡沒有，只能 `Seq Scan` 把 5 萬列都算一次 `lower()` 再比。修法是建運算式索引 `(lower(email))`。",
      "see": "坑-1對欄位套函式",
      "seeLabel": "坑 1：對欄位套函式"
    },
    {
      "id": "numeric",
      "title": "`id = 42` 對上 `id = 42.0`",
      "context": "`orders` 有 50 萬筆，`id` 是 bigint 主鍵。",
      "a": { "run": "p4-type", "step": 8 },
      "b": { "run": "p4-type", "step": 7 },
      "why": "`42.0` 是 `numeric`。bigint 和 numeric 之間沒有能走 B-tree 的比較，PostgreSQL 只好把每一列的 `id` 轉成 numeric 再比：`Filter: ((id)::numeric = 42.0)`。被轉型的是欄位，主鍵索引就用不上了。",
      "see": "坑-4型別不一致",
      "seeLabel": "坑 4：型別不一致"
    },
    {
      "id": "delivered",
      "title": "`delivered`：有沒有 `status` 索引",
      "context": "算已送達訂單的營收。`delivered` 約佔全部訂單的 80%。",
      "a": { "run": "p7-partial", "step": 4, "tag": "有 `status` 索引" },
      "b": { "run": "p7-partial", "step": 1, "tag": "沒有 `status` 索引" },
      "why": "有索引，規劃器也不用：八成的列都符合，經由索引一筆一筆回資料表讀，比一次把整張表循序讀完還貴。兩邊都是 `Parallel Seq Scan`，時間差只是量測的浮動。這不是索引失效，是不划算。",
      "see": "不是失效是不划算",
      "seeLabel": "不是失效，是不划算"
    },
    {
      "id": "date",
      "title": "日期：轉型對上範圍",
      "context": "`orders` 有 `created_at` 的索引。兩段都是查 2025-03-01（UTC）一整天的 686 筆訂單。",
      "a": { "run": "p2-date", "step": 5 },
      "b": { "run": "p2-date", "step": 4 },
      "why": "`created_at::date` 要把每一列的時間轉成日期才能比，索引裡存的是時間本身，對不上，只能 `Parallel Seq Scan`。改寫成「大於等於當天 0 點、小於隔天 0 點」，欄位保持原樣，就是索引最擅長的範圍查詢。",
      "see": "坑-2把時間欄位轉成日期",
      "seeLabel": "坑 2：把時間欄位轉成日期"
    },
    {
      "id": "quoted",
      "title": "`'4242'` 對上 `4242`",
      "context": "`orders` 有 `customer_id`（int）的索引。",
      "a": { "run": "p4-type", "step": 9 },
      "b": { "run": "p4-type", "step": 10 },
      "why": "加了引號的 `'4242'` 一開始是「還沒決定型別」的常數，和 int 欄位比較時被轉成 int：`Index Cond: (customer_id = 4242)`。被轉型的是常數不是欄位，索引照用，兩邊的計畫一模一樣。",
      "see": "坑-4型別不一致",
      "seeLabel": "坑 4：型別不一致"
    },
    {
      "id": "amount",
      "title": "乘 1.05 對上移項",
      "context": "`orders` 有 `amount`（int）的索引。兩個條件在數學上完全等價。",
      "a": { "run": "p3-amount", "step": 5 },
      "b": { "run": "p3-amount", "step": 6 },
      "why": "移項後右邊是 `5000 / 1.05 = 4761.90…`，型別是 `numeric`；`amount` 是 int，於是又被轉成 numeric 才比，條件仍然在 `Filter`，兩邊都是 `Parallel Seq Scan`。真正的修法是把門檻寫成整數：`amount > 4761`。",
      "see": "坑-3對欄位做運算",
      "seeLabel": "坑 3：對欄位做運算"
    },
    {
      "id": "big-customer",
      "title": "顧客 3 對上顧客 4242",
      "context": "`orders` 有 `customer_id` 的索引。兩段只差一個數字。",
      "a": { "run": "p7-partial", "step": 14 },
      "b": { "run": "p7-partial", "step": 15 },
      "why": "顧客 3 是企業大客戶，有 5,005 筆訂單，散在 2,880 個頁面；顧客 4242 只有 9 筆。兩邊都用了索引，但要回資料表讀的頁面差了好幾百倍。同一種寫法，值不同，成本就不同。",
      "see": "不是失效是不划算",
      "seeLabel": "不是失效，是不划算"
    },
    {
      "id": "pattern-ops",
      "title": "`LIKE 'user42%'`：兩種索引",
      "context": "資料庫的定序是 `en_US.utf8`。找 email 以 `user42` 開頭的 1,111 位顧客。",
      "a": { "run": "p5-like", "step": 5, "tag": "另外建了 `email text_pattern_ops` 索引" },
      "b": { "run": "p5-like", "step": 3, "tag": "只有一般的 `email` 索引" },
      "why": "在 `en_US` 定序下，一般索引依語言規則排序，「以 user42 開頭」不保證是連續的一段，`LIKE` 只能進 `Filter`。`text_pattern_ops` 索引逐位元組排序，前綴就是連續的一段：`Index Cond: ((email ~>=~ 'user42') AND (email ~<~ 'user43'))`。",
      "see": "坑-5like-的定序與前置萬用字元",
      "seeLabel": "坑 5：LIKE 的定序與前置萬用字元"
    },
    {
      "id": "trigram-gmail",
      "title": "`'%@gmail.com'`：有沒有 trigram 索引",
      "context": "找所有 Gmail 使用者：`email LIKE '%@gmail.com'`。",
      "a": { "run": "p5-like", "step": 8, "tag": "只有 B-tree 索引" },
      "b": { "run": "p5-like", "step": 12, "tag": "有 `pg_trgm` 的 GIN 索引" },
      "why": "trigram 索引讓前置萬用字元也能用索引，規劃器也真的用了。但 Gmail 使用者有 9,809 位，約五分之一；`Heap Blocks: exact=565` 表示整張表的頁面還是全讀了一遍，再加上查索引的功夫，並沒有變快。",
      "see": "坑-5like-的定序與前置萬用字元",
      "seeLabel": "坑 5：LIKE 的定序與前置萬用字元"
    },
    {
      "id": "or",
      "title": "跨欄位 OR：一個或兩個索引",
      "context": "顧客 4242 的訂單，或金額剛好 4,242 元的訂單。",
      "a": { "run": "p6-or", "step": 3, "tag": "只有 `customer_id` 有索引" },
      "b": { "run": "p6-or", "step": 5, "tag": "`customer_id` 與 `amount` 都有索引" },
      "why": "OR 的任一邊沒有索引，那一邊就得掃全表，規劃器乾脆把整個條件放進 `Filter` 做 `Parallel Seq Scan`。兩欄都有索引時，各自做 `Bitmap Index Scan`，再用 `BitmapOr` 合併。",
      "see": "坑-6跨欄位的-or",
      "seeLabel": "坑 6：跨欄位的 OR"
    }
  ]
}
</script>

</ac-widget>

## 索引只認得它存的東西

B-tree 索引存的是欄位的**原始值**，依某種順序排好（[第 2 單元](../btree/)）。規劃器要用索引，得先把 WHERE 條件換成「在這個順序上找一個點或一段範圍」。換得過去，條件會出現在計畫的 `Index Cond`；換不過去，就只能把每一列讀出來逐筆檢查，條件出現在 `Filter`，旁邊通常跟著一個很大的 `Rows Removed by Filter`。

所以讀計畫時，先找條件寫在哪一行：

- `Index Cond: (email = '…')`：條件拿去索引裡定位，只讀符合的項目。
- `Filter: (lower(email) = '…')`：每一列讀出來再算、再比，不符合的丟掉。
- `Rows Removed by Filter: 49999`：讀出來又被丟掉的列數，越大越浪費。

<ac-callout type="key" title="判斷口訣">

**條件左邊必須是索引裡存的那個東西本身。** 對欄位套函式、做運算、轉型，左邊就成了「算出來的新值」，索引裡沒有它。

</ac-callout>

下面六個坑都是這句話的不同變形。每一節都只建該節需要的索引，最後一步把它刪掉，下一節從只有主鍵的狀態開始。文中說「實測」的數字都是 `bench` 9 次的中位數；單次 `EXPLAIN ANALYZE` 的 `Execution Time` 多了逐節點計時的負擔，又常是第一次讀資料，會比中位數高、也比較跳動，拿它看計畫的形狀就好。

## 坑 1：對欄位套函式

<ac-compare>
<ac-pane label="對欄位套函式" tone="bad">

```sql
SELECT * FROM customers
WHERE lower(email)
    = 'user42@outlook.com';
```

索引存的是 `email`，不是 `lower(email)`，只能逐列計算。

</ac-pane>
<ac-pane label="替運算式建索引" tone="good">

```sql
CREATE INDEX
  ON customers (lower(email));
SELECT * FROM customers
WHERE lower(email)
    = 'user42@outlook.com';
```

索引裡存的就是 `lower(email)` 的結果，左邊對得上。

</ac-pane>
</ac-compare>

這時 `customers` 只有主鍵和剛建的一般 `email` 索引。同一位顧客，用原值查是 `Index Scan`；套上 `lower()` 就變成 `Seq Scan`，`Rows Removed by Filter: 49999`——5 萬列每一列都算了一次 `lower()`：

<ac-run src="./runs/p1-lower.json" step="1-2"></ac-run>

建一個<ac-term def="索引的鍵不是欄位本身，而是欄位算出來的結果，例如 lower(email)。查詢要寫成同一個運算式才用得上。">運算式索引（expression index）</ac-term>，索引裡存的就是 `lower(email)` 算出來的值。建完跑一次 `ANALYZE`，規劃器才有這個運算式的統計（[第 7 單元](../statistics/)會細講）。再查一次，`Index Cond` 那一行的左邊正是 `lower(email)`：

<ac-run src="./runs/p1-lower.json" step="5"></ac-run>

實測從 7.798 ms 降到 0.011 ms。代價和一般索引一樣：多佔空間、每次寫入多維護一份。查詢也必須寫成**同一個運算式**，寫成 `upper(email)` 或 `lower(trim(email))` 就又對不上了。

## 坑 2：把時間欄位轉成日期

<ac-compare>
<ac-pane label="把欄位轉成日期" tone="bad">

```sql
SELECT * FROM orders
WHERE created_at::date
    = '2025-03-01';
```

每一列的時間先轉成日期才比，索引對不上。

</ac-pane>
<ac-pane label="改寫成半開區間" tone="good">

```sql
SELECT * FROM orders
WHERE created_at >= '2025-03-01'
  AND created_at < '2025-03-02';
```

欄位保持原樣，變成索引最擅長的範圍查詢。

</ac-pane>
</ac-compare>

這一節 `orders` 有主鍵和 `created_at` 的索引。查 2025-03-01 一整天的 686 筆訂單：轉型的寫法是 `Parallel Seq Scan`，條件在 `Filter`；半開區間的寫法是 `Index Scan`，條件在 `Index Cond`。

<ac-run src="./runs/p2-date.json" step="2-3"></ac-run>

實測 13.320 ms 對 0.068 ms。上界用「小於隔天 0 點」而不是 `<= '2025-03-01 23:59:59'`，才不會漏掉最後一秒裡的訂單（`timestamptz` 精確到微秒）。

<ac-reveal prompt="大家都習慣寫 `created_at::date`，那直接建一個 `(created_at::date)` 的運算式索引不就好了？">

建不起來：

<ac-run src="./runs/p2-date.json" step="6"></ac-run>

`functions in index expression must be marked IMMUTABLE`：索引裡的值只能由欄位決定，同樣的輸入永遠算出同樣的結果。`timestamptz` 轉成 `date` 卻要看連線的時區設定——同一筆訂單，時區從 UTC 換成台北，日期就從 2024-01-01 變成 2024-01-02：

<ac-run src="./runs/p2-date.json" step="7"></ac-run>

</ac-reveal>

<ac-callout type="tip" title="真的需要依「台灣日期」查詢時" collapsed>

把時區寫死：`(created_at AT TIME ZONE 'Asia/Taipei')::date` 只由欄位決定，是 IMMUTABLE，可以建索引。查詢必須寫成一模一樣的運算式，計畫裡的 `Index Cond` 才對得上：

<ac-run src="./runs/p2-date.json" step="8"></ac-run>

範圍寫法裡的 `'2025-03-01'` 也是依連線的時區解讀（這個容器是 UTC）。要台灣時間的一天，寫成 `created_at >= '2025-03-01 00:00+08' AND created_at < '2025-03-02 00:00+08'`，不需要額外的索引。

</ac-callout>

## 坑 3：對欄位做運算

<ac-compare>
<ac-pane label="欄位乘上稅率再比" tone="bad">

```sql
SELECT count(*) FROM orders
WHERE amount * 1.05 > 5000;
```

欄位先乘上 1.05 才比，索引裡沒有乘過的值。

</ac-pane>
<ac-pane label="欄位單獨留在左邊" tone="good">

```sql
SELECT count(*) FROM orders
WHERE amount > 4761;
-- 5000 / 1.05 = 4761.9…
```

門檻在應用程式端算好，寫成和欄位同型別的整數。

</ac-pane>
</ac-compare>

財務想知道含 5% 稅超過 5,000 元的訂單有幾筆。這一節 `orders` 有 `amount` 的索引。`amount * 1.05 > 5000` 和坑 1 一樣，左邊是算出來的新值，`Parallel Seq Scan` 逐列相乘：

<ac-run src="./runs/p3-amount.json" step="2"></ac-run>

<ac-reveal prompt="照數學移項，改成 `amount > 5000 / 1.05`，這樣就用得到索引了嗎？">

還是不行。`5000 / 1.05` 算出來是 `numeric`，`amount` 是 `int`，兩者比較時 PostgreSQL 把**欄位**轉成 numeric：`Filter: ((amount)::numeric > 4761.9047619047619048)`。這其實是下一個坑。

<ac-run src="./runs/p3-amount.json" step="3"></ac-run>

`amount` 是整數，`> 4761.90…` 就等於 `> 4761`。門檻寫成整數，`Index Only Scan` 只讀索引就數完了（`Heap Fetches: 0`）：

<ac-run src="./runs/p3-amount.json" step="4"></ac-run>

</ac-reveal>

三種寫法的實測：原寫法 21.467 ms、移項後 14.977 ms（還是全表掃描，只是少了一次乘法）、整數門檻 0.736 ms。

## 坑 4：型別不一致

<ac-reveal prompt="`orders.id` 是 bigint 主鍵。`WHERE id = 42.0` 用得到主鍵索引嗎？">

用不到。`42.0` 是 `numeric`，bigint 與 numeric 之間沒有能走 B-tree 的比較，PostgreSQL 只好把每一列的 `id` 轉成 numeric：`Filter: ((id)::numeric = 42.0)`，`Parallel Seq Scan`。寫成 `42` 就是 `Index Cond: (id = 42)`。

<ac-run src="./runs/p4-type.json" step="1-2"></ac-run>

</ac-reveal>

<ac-compare>
<ac-pane label="常數是 numeric" tone="bad">

```sql
SELECT * FROM orders
WHERE id = 42.0;
```

型別對不上，被轉型的是欄位，每一列都要轉。

</ac-pane>
<ac-pane label="常數和欄位同型別" tone="good">

```sql
SELECT * FROM orders
WHERE id = 42;
```

整數對整數，條件直接進 `Index Cond`。

</ac-pane>
</ac-compare>

這個坑常出在應用程式端：id 被當成浮點數或 Decimal 傳進來（JSON 解析成 `42.0`、ORM 的參數型別設錯）。實測 14.323 ms 對 0.016 ms，差了 895 倍。

那 `customer_id = '4242'` 呢？加了引號的常數一開始是 `unknown`，要等到和欄位比較時才決定型別，於是被轉成 int：

<ac-run src="./runs/p4-type.json" step="3-4"></ac-run>

差別在**轉的是常數還是欄位**。常數只轉一次，索引照用（`'4242'` 0.100 ms、`4242` 0.085 ms，差不多）；欄位被轉，就是每一列都要轉，索引用不上。同屬整數家族的 `bigint` 常數可以直接和 int 欄位比，`numeric` 就不行：

<ac-run src="./runs/p4-type.json" step="5"></ac-run>

<ac-callout type="pitfall" title="參數已經明確是 text 時">

如果常數的型別已經是 `text`（例如程式用字串型別綁定參數），PostgreSQL 不會自己轉，直接報錯。這種錯至少會讓你馬上發現，比悄悄變慢好處理：

<ac-run src="./runs/p4-type.json" step="6"></ac-run>

</ac-callout>

## 坑 5：LIKE 的定序與前置萬用字元

第一個陷阱藏在資料庫的<ac-term def="字串的排序與比較規則。en_US.utf8 依英文的語言規則排序，C 則是逐位元組比較。">定序（collation）</ac-term>裡。`shop` 的定序是 `en_US.utf8`，一般 B-tree 索引依英文的語言規則排序，不是逐位元組比。PostgreSQL 沒辦法保證「以 `user42` 開頭」的字串在這個順序裡是連續的一段，於是有索引也不用：

<ac-run src="./runs/p5-like.json" step="1-2"></ac-run>

<ac-compare>
<ac-pane label="一般索引（en_US 定序）" tone="bad">

```sql
CREATE INDEX
  ON customers (email);
SELECT * FROM customers
WHERE email LIKE 'user42%';
```

依語言規則排序，前綴不一定連續，`LIKE` 只能進 `Filter`。

</ac-pane>
<ac-pane label="text_pattern_ops 索引" tone="good">

```sql
CREATE INDEX ON customers
  (email text_pattern_ops);
SELECT * FROM customers
WHERE email LIKE 'user42%';
```

逐位元組排序，前綴是連續的一段，`LIKE` 變成範圍條件。

</ac-pane>
</ac-compare>

`text_pattern_ops` 讓索引改用逐位元組比較。`LIKE 'user42%'` 被換成 `email ~>=~ 'user42' AND email ~<~ 'user43'`，進了 `Index Cond`；原本的 `LIKE` 留在 `Filter` 再確認一次：

<ac-run src="./runs/p5-like.json" step="4"></ac-run>

實測 2.293 ms 降到 0.209 ms（`customers` 只有 565 個頁面，全表掃描本來就不慢；表越大差距越大）。資料庫或欄位用 `C` 定序時，一般索引就能做前綴比對；反過來，`text_pattern_ops` 索引不能拿來做依語言排序的 `ORDER BY email` 或 `<`、`>` 比較，兩種需求都有就各建一個（見官方文件〈[Operator Classes](https://www.postgresql.org/docs/18/indexes-opclass.html)〉）。

第二個陷阱與定序無關：**開頭就是萬用字元**的 `LIKE '%4242%'`，不知道從索引的哪裡開始找，任何 B-tree 都幫不上忙：

<ac-run src="./runs/p5-like.json" step="6"></ac-run>

擴充套件 `pg_trgm` 把字串切成每三個字元一組的 trigram（`424`、`242`…），GIN 索引記下每一組出現在哪些列。查 `'%4242%'` 時先找出同時含有這些 trigram 的列，再回資料表確認：`Bitmap Index Scan` 找到 28 個候選，`Rows Removed by Index Recheck: 13`，剩下真正符合的 15 位。實測 2.092 ms 降到 0.134 ms。

<ac-run src="./runs/p5-like.json" step="9"></ac-run>

trigram 卻不是萬靈丹。找所有 Gmail 使用者 `LIKE '%@gmail.com'`：符合的有 9,809 位，約五分之一。規劃器用了索引，但 `Heap Blocks: exact=565` 表示整張表的頁面全讀了一遍——實測 3.059 ms 對 3.024 ms，等於沒變。符合的列太多時索引幫不上忙，這是最後一節的主題。

<ac-run src="./runs/p5-like.json" step="11"></ac-run>

## 坑 6：跨欄位的 OR

<ac-compare>
<ac-pane label="只有一欄有索引" tone="bad">

```sql
-- 只有 customer_id 有索引
SELECT * FROM orders
WHERE customer_id = 4242
   OR amount = 4242;
```

另一邊沒有索引，整個 OR 只能進 `Filter`。

</ac-pane>
<ac-pane label="兩欄都有索引" tone="good">

```sql
CREATE INDEX
  ON orders (amount);
SELECT * FROM orders
WHERE customer_id = 4242
   OR amount = 4242;
```

兩邊各查各的索引，`BitmapOr` 合併。

</ac-pane>
</ac-compare>

客服要找「顧客 4242 的訂單，或金額剛好 4,242 元的訂單」。這一節 `orders` 先只有 `customer_id` 的索引。OR 的意思是符合任一邊就要：就算用索引找出顧客 4242 的 9 筆，`amount = 4242` 那一邊還是得掃全表，規劃器乾脆把整個條件放進 `Filter`：

<ac-run src="./runs/p6-or.json" step="2"></ac-run>

替 `amount` 也建索引後，兩邊各做一次 `Bitmap Index Scan`，`BitmapOr` 把兩份點陣圖合併成一份，再依頁面順序回資料表讀（[第 3 單元](../scan-types/)的點陣圖掃描）。實測 9.780 ms 降到 0.075 ms：

<ac-run src="./runs/p6-or.json" step="4"></ac-run>

**同一欄**的 OR 則完全不是問題。PostgreSQL 18 會把 `customer_id = 4242 OR customer_id = 4243` 改寫成 `= ANY (…)`，和寫 `IN (…)` 一樣，一次索引搜尋就查完（`Index Searches: 1`）：

<ac-run src="./runs/p6-or.json" step="6"></ac-run>

## 不是失效，是不划算

最後一種「有索引卻沒用」，根本不是寫法的問題。算已送達訂單的營收 `status = 'delivered'`：建了 `status` 索引，規劃器還是選 `Parallel Seq Scan`，條件留在 `Filter`：

<ac-run src="./runs/p7-partial.json" step="3"></ac-run>

`delivered` 佔了約 80% 的訂單。經由索引得先走過 40 萬個索引項目，再回資料表讀幾乎每一個頁面，不如一次把整張表循序讀完（第 3 單元的選擇度）。條件寫法完全沒問題，是規劃器判斷**不划算**。

怎麼分辨「用不上」和「不划算」？在同一個連線裡關掉 Seq Scan，再看一次計畫：

<ac-run src="./runs/p7-partial.json" step="5"></ac-run>

`id = 42.0` 還是只能 `Seq Scan`，並標著 `Disabled: true`：沒有別的路可走，是寫法讓索引**用不上**。delivered 立刻改走 `orders_status_idx`：索引用得上，只是規劃器**不想用**。強迫它用，實測 13.796 ms，比不用時的 12.838 ms 還慢一點。`enable_seqscan` 只拿來診斷，不要留在正式環境。

同一個 `status` 欄位，查少數的值就不一樣了。客服後台要列出「最早的 50 筆待處理訂單」，`pending` 只佔 3%：

<ac-compare>
<ac-pane label="一般的 status 索引" tone="bad">

```sql
CREATE INDEX
  ON orders (status);
```

3456 kB，八成項目是不會經由索引查的 delivered；查 pending 要讀 3,985 個頁面再排序。

</ac-pane>
<ac-pane label="部分索引" tone="good">

```sql
CREATE INDEX
  ON orders (created_at)
  WHERE status = 'pending';
```

344 kB，只收 pending 的 14,997 筆、依時間排好，讀 50 筆就停。

</ac-pane>
</ac-compare>

有了 `status` 索引，pending 走 `Bitmap Heap Scan`：14,997 筆散在 3,985 個頁面，全部讀完再排序取前 50 筆（實測 2.306 ms）。<ac-term def="只替符合 WHERE 條件的列建索引項目。查詢的條件必須推得出索引的條件，規劃器才會用它。">部分索引（partial index）</ac-term>只收條件成立的列，而且依 `created_at` 排好。計畫裡沒有 `Index Cond` 也沒有 `Filter`——索引裡每一筆都符合，照順序讀 50 筆就停（實測 0.019 ms）：

<ac-run src="./runs/p7-partial.json" step="7,9"></ac-run>

大小也差很多：部分索引 344 kB，完整的 `status` 索引 3456 kB；如果改用上一單元的複合索引 `(status, created_at)`，要 19 MB。

<ac-run src="./runs/p7-partial.json" step="12"></ac-run>

<ac-reveal prompt="部分索引是 `WHERE status = 'pending'` 建的。查「最早的 50 筆**已付款**訂單」（`status = 'paid'`）用得上它嗎？">

用不上。部分索引裡只有 pending 的訂單，paid 根本不在裡面；查詢的 WHERE 必須**推得出**索引的條件，規劃器才會考慮它。計畫回到 `orders_status_idx` 加排序。部分索引適合「固定只查某一小部分」的情境：待處理的訂單、未讀的通知、沒被軟刪除的資料。

<ac-run src="./runs/p7-partial.json" step="11"></ac-run>

</ac-reveal>

同樣的道理也解釋了遊戲裡的顧客 3 與顧客 4242：同一個索引、同一種寫法，顧客 3 有 5,005 筆訂單散在 2,880 個頁面（實測 1.740 ms），顧客 4242 只有 9 筆（0.051 ms）。

<ac-chart id="status-chart">
<script type="application/json">
{
  "type": "bar",
  "horizontal": true,
  "title": "同一個 status 欄位：多數的值與少數的值",
  "x": { "label": "查詢與索引" },
  "y": { "label": "執行時間中位數", "unit": "ms" },
  "labels": ["delivered：沒有索引", "delivered：有 status 索引", "delivered：強迫走索引", "pending 前 50：沒有索引", "pending 前 50：status 索引", "pending 前 50：部分索引"],
  "series": [
    { "name": "bench 中位數", "values": [13.106, 12.838, 13.796, 9.472, 2.306, 0.019] }
  ],
  "note": "`bench` 9 次中位數；postgres:18-alpine、2 CPU、預設設定；共用主機，時間有 ±20–30% 浮動。紀錄：`runs/p7-partial.json` 第 1、4、6、2、8、10 步。delivered 三種情況幾乎一樣：索引在不在、用不用，都改變不了要讀 80% 資料的事實。"
}
</script>
</ac-chart>

## 修好前後的實測

把每個坑修好前後的 `bench` 中位數放在一起。修好後的長條短到幾乎看不見（全部不到 1 ms），數值標在長條旁邊。

<ac-chart id="before-after">
<script type="application/json">
{
  "type": "bar",
  "horizontal": true,
  "title": "每個坑修好前後的執行時間",
  "x": { "label": "坑" },
  "y": { "label": "執行時間中位數", "unit": "ms" },
  "labels": ["lower(email)", "created_at::date", "amount * 1.05", "id = 42.0", "LIKE 'user42%'", "LIKE '%4242%'", "跨欄位 OR", "pending 前 50"],
  "series": [
    { "name": "修好前", "values": [7.798, 13.320, 21.467, 14.323, 2.293, 2.092, 9.780, 2.306] },
    { "name": "修好後", "values": [0.011, 0.068, 0.736, 0.016, 0.209, 0.134, 0.075, 0.019] }
  ],
  "note": "`bench` 9 次中位數；postgres:18-alpine、2 CPU、預設設定；共用主機，時間有 ±20–30% 浮動。紀錄：`runs/p1-lower.json`、`p2-date`、`p3-amount`、`p4-type`、`p5-like`、`p6-or`、`p7-partial`（pending 的「修好前」是只有一般 `status` 索引）。前三項與 `id`、OR 在 50 萬筆的 `orders`，LIKE 兩項在 5 萬筆的 `customers`。"
}
</script>
</ac-chart>

倍數從 11 倍（`LIKE 'user42%'`，在 5 萬筆的小表上）到 895 倍（`id = 42.0`，在 50 萬筆的表上只取一筆）。表越大、要的列越少，用不上索引的代價就越高。修好後最慢的是坑 3 的 0.736 ms：它要數 24,265 筆，本來就得多讀一些。

## 小測驗

<ac-quiz id="index-pitfalls-quiz">
<script type="application/json">
{
  "questions": [
    {
      "type": "multi",
      "q": "`orders` 有 `created_at` 的索引。下面哪些條件**用得上**它？",
      "options": [
        "`created_at >= '2025-12-01'`",
        "`created_at::date = '2025-12-01'`",
        "`date_trunc('month', created_at) = '2025-12-01'`",
        "`created_at >= now() - interval '7 days'`",
        "`created_at + interval '7 days' > now()`"
      ],
      "answer": [0, 3],
      "explain": "左邊是 `created_at` 本身的才用得上。`now() - interval '7 days'` 整個在右邊，執行時先算成一個值再去索引裡找。轉型、`date_trunc`、加減運算放在欄位那一側，左邊就成了算出來的新值，只能進 `Filter`。"
    },
    {
      "type": "single",
      "q": "已知 `customer_id` 有索引，某個查詢的計畫卻是 `Parallel Seq Scan on orders`，下面一行是 `Filter: ((customer_id)::numeric = 4242.0)`。原因是？",
      "options": [
        "`customer_id` 的索引壞了，要重建",
        "常數寫成了 `4242.0`（numeric），被轉型的是欄位",
        "顧客 4242 的訂單太多，規劃器判斷不划算",
        "統計資訊過時"
      ],
      "answer": 1,
      "explain": "`(customer_id)::numeric` 表示欄位被轉成 numeric，這是常數型別不一致的指紋。寫成 `4242` 就會是 `Index Cond: (customer_id = 4242)`。如果是不划算，`Filter` 裡的欄位不會被轉型，而且關掉 Seq Scan 後能改走索引。"
    },
    {
      "type": "match",
      "q": "替每一種慢的寫法選出對應的修法：",
      "pairs": [
        ["`lower(email) = '…'`", "建運算式索引 `(lower(email))`"],
        ["`created_at::date = '2025-03-01'`", "改寫成 `>= '2025-03-01' AND < '2025-03-02'`"],
        ["`email LIKE 'user42%'`（en_US 定序）", "建 `email text_pattern_ops` 索引"],
        ["`email LIKE '%4242%'`", "用 `pg_trgm` 建 GIN 索引"],
        ["`id = 42.0`（id 是 bigint）", "常數改成整數 `42`"]
      ],
      "explain": "前兩個是「欄位被加工」：讓索引存加工後的值，或把加工移到常數那一側。`text_pattern_ops` 解決定序造成的前綴問題，trigram 解決前置萬用字元，型別不一致就把常數改成欄位的型別。"
    },
    {
      "type": "multi",
      "q": "建了部分索引 `CREATE INDEX ON orders (created_at) WHERE status = 'pending'`。下面哪些查詢**有可能**用上它？",
      "options": [
        "`WHERE status = 'pending' ORDER BY created_at LIMIT 50`",
        "`WHERE status = 'paid' ORDER BY created_at LIMIT 50`",
        "`WHERE status = 'pending' AND created_at >= '2025-12-01'`",
        "`WHERE created_at >= '2025-12-01'`（沒有寫 status）"
      ],
      "answer": [0, 2],
      "explain": "查詢的 WHERE 必須推得出 `status = 'pending'`，規劃器才會考慮這個部分索引。沒寫 status 的查詢也要 paid、delivered 的訂單，那些根本不在索引裡。"
    },
    {
      "type": "single",
      "q": "`status = 'delivered'` 有索引卻是 Seq Scan。在同一個連線執行 `SET enable_seqscan = off` 後，計畫改走 `orders_status_idx`，而且慢了一點。這代表什麼？",
      "options": [
        "條件寫法讓索引失效，要改寫查詢",
        "索引用得上，是規劃器判斷符合的列太多、不划算；原本的計畫是對的",
        "索引壞了，要 `REINDEX`",
        "應該把 `enable_seqscan = off` 寫進設定檔，強迫一律走索引"
      ],
      "answer": 1,
      "explain": "寫法讓索引失效時，關掉 Seq Scan 也只會看到 `Seq Scan` 加上 `Disabled: true`。能換成索引、而且更慢，就表示規劃器原本的選擇是對的。`enable_*` 只用來診斷。"
    }
  ]
}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="index-pitfalls-practice" title="在自己的 shop 上重現一個坑並修好">

- [ ] 還沒有 shop 資料庫的話，照[第 1 單元](../slow-query/)的練習起容器、灌資料。用 `docker exec -it pg psql` 進入 psql，執行 `\di customers*`，應該只看到 `customers_pkey`
- [ ] 重現坑：執行 `CREATE INDEX ON customers (email);`，再執行 `EXPLAIN ANALYZE SELECT * FROM customers WHERE lower(email) = 'user42@outlook.com';`。應該看到 `Seq Scan on customers`、`Filter: (lower(email) = 'user42@outlook.com'::text)` 與 `Rows Removed by Filter: 49999`
- [ ] 確認是「用不上」而不是「不划算」：在同一個 psql 裡執行 `SET enable_seqscan = off;`，再跑一次 `EXPLAIN SELECT * FROM customers WHERE lower(email) = 'user42@outlook.com';`。應該還是 `Seq Scan`，並多一行 `Disabled: true`。做完執行 `RESET enable_seqscan;`
- [ ] 修好它：執行 `CREATE INDEX ON customers (lower(email));` 與 `ANALYZE customers;`，再跑一次第 2 步的 `EXPLAIN ANALYZE`。應該看到 `Index Scan using customers_lower_idx` 與 `Index Cond: (lower(email) = 'user42@outlook.com'::text)`，`Execution Time` 從幾 ms 降到 0.1 ms 以下
- [ ] 清理：執行 `DROP INDEX customers_email_idx, customers_lower_idx;`，`\di customers*` 應該又只剩 `customers_pkey`

</ac-checklist>

## 小結與下一步

- 索引存的是欄位的原始值、依某種順序排好。條件左邊必須是索引裡存的那個東西本身，計畫裡才會出現 `Index Cond`；對欄位套函式、做運算、轉型，條件就掉進 `Filter`。
- 修法分兩類：改寫查詢，讓欄位單獨留在左邊（日期範圍、整數門檻、常數型別對齊）；或讓索引存你要查的東西（運算式索引、`text_pattern_ops`、trigram、部分索引）。
- 有索引卻是 Seq Scan 不一定是壞事。用 `SET enable_seqscan = off` 診斷：出現 `Disabled: true` 是用不上，能換成索引卻更慢是不划算。

到這裡都只看一張表。下一單元進到兩張表：[JOIN 的三種演算法](../join-algorithms/)，看 Nested Loop、Hash Join、Merge Join 各在什麼時候被選上，索引又怎麼改變 JOIN 的計畫。
