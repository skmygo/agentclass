---
title: 慢查詢現場：第一次讀 EXPLAIN ANALYZE
summary: 「我的訂單」頁要等好一下，背後只是一句 WHERE customer_id = 4242。用 EXPLAIN ANALYZE 看 PostgreSQL 實際怎麼執行、時間花在哪，建一個索引後再量一次。
duration: 18
objectives:
  - 用 `EXPLAIN`、`EXPLAIN ANALYZE` 取得查詢計畫，說出兩者的差別（ANALYZE 會真的執行）
  - 讀懂 `cost`、`rows`、`actual time`、`loops`、`Rows Removed by Filter`、`Buffers` 等欄位
  - 由內往外讀計畫樹找出最花時間的節點，知道 `loops` 大於 1 時數字是平均
  - 建一個索引，用 `bench` 實測比較前後
prereqs:
  - 會寫 `SELECT … WHERE`
  - 會在終端機打指令；電腦上有 Docker（做練習用，不裝也能讀完）
---

「小島選物」是一家賣生活雜貨的網路商店。客服轉來一則抱怨：會員點開「我的訂單」，頁面要轉好一下才出來。那一頁背後只有一句 `SELECT * FROM orders WHERE customer_id = 4242`，而顧客 4242 總共只有 9 筆訂單——只拿 9 筆，為什麼會慢？

下面是在 PostgreSQL 18 上真的跑過的過程：先計時，再問 PostgreSQL「你是怎麼查的」，建一個索引，然後再查一次。按播放之前先猜猜看：建一個索引，會快幾倍？

## 先看一次：同一個查詢，建索引前後

<ac-terminal src="./runs/opening.json" rows="18">
</ac-terminal>

四步裡要看的地方：

- 第 1 步最後一行 `Time: 11.728 ms`：psql 從送出查詢到收完 9 筆的時間。
- 第 2 步印出的是**查詢計畫**（query plan），也就是 PostgreSQL 實際怎麼執行這個查詢。最上面是 `Gather`，往內一層是 `Parallel Seq Scan on orders`，再往下有一行 `Rows Removed by Filter: 166664`：為了 9 筆，有十幾萬筆被讀進來又丟掉。
- 第 3 步建索引花了 `Time: 92.586 ms`，接著同一個查詢只要 `Time: 0.452 ms`。
- 第 4 步的計畫換成 `Bitmap Index Scan` ＋ `Bitmap Heap Scan`，`Execution Time` 從第 2 步的 `13.759 ms` 降到 `0.131 ms`，約 105 倍。

這個單元要學的，就是第 2 步那十幾行怎麼讀。讀得懂它，就知道時間花在哪、該不該加索引、加了有沒有用。

## 小島選物的資料庫

整門課都用同一個資料庫 `shop`，由一支腳本 [setup.sql](./assets/setup.sql) 產生。腳本用固定的亂數種子，你在自己電腦上灌出來的資料會和這裡一模一樣。

| 資料表 | 筆數 | 大小 | 欄位 |
|---|---|---|---|
| `customers` | 50,000 | 4560 kB | `id`、`name`、`email`、`city`、`created_at` |
| `orders` | 500,000 | 32 MB | `id`、`customer_id`、`status`、`amount`、`created_at` |

訂單的分布是刻意設計的：顧客 1–4 是企業大客戶，各有約 5,000 筆訂單；其他顧客平均約 10 筆，顧客 4242 有 9 筆。訂單依時間順序寫入，從 2024 年初到 2025 年底。剛灌好時，除了兩張表的主鍵，**沒有任何索引**。

PostgreSQL 把資料表存成一個個 8 KB 的<ac-term>頁面</ac-term>，這些頁面合起來就是資料表本體（<ac-term>heap</ac-term>）。orders 的 32 MB 大約是 4,000 個頁面，等一下在計畫裡會看到精確的數字。

<ac-run src="./runs/setup.json"></ac-run>

想在自己電腦上跟著做：裝好 Docker，下載 [setup.sql](./assets/setup.sql)，在它所在的目錄依序執行下面三行（細節在文末的動手練習）：

```bash
docker run -d --name pg -e POSTGRES_PASSWORD=pg -e PGUSER=postgres -e PGDATABASE=shop postgres:18-alpine
docker exec -i pg psql -d postgres -q < setup.sql
docker exec -it pg psql
```

上面的紀錄是在容器裡直接執行 `psql`；`docker exec -i pg` 只是把同一個指令送進容器。第三行進入互動式的 psql，提示字元是 `shop=#`。

## 把計畫攤開來讀

PostgreSQL 執行查詢之前，先由規劃器（planner）想出幾種做法、估計每一種的成本，挑最便宜的那個，排成一棵由節點（node）組成的樹——這就是查詢計畫。`EXPLAIN ANALYZE` 會真的執行這個計畫，並在每個節點旁邊附上實際量到的數字。

下面是開場回放裡的計畫原文，每個上色的片段都可以點。第一次讀，先用「導覽」照順序走一遍；切換「建索引前／建索引後」對照兩份計畫；最後到「找找看」測自己。

<ac-widget src="./widgets/plan-annotator.js" height="780" title="EXPLAIN 互動標註">

互動標註載入失敗時的文字版（建索引前的計畫，`runs/opening.json` 第 2 步）：

- `Gather`：根節點，收集平行 worker 的結果。`Workers Planned: 2`、`Workers Launched: 2` 表示另外開了 2 個 worker，加上 leader 共 3 個行程。
- `->  Parallel Seq Scan on orders`：最內層的節點，三個行程分工把整張表讀一遍。
- `(cost=0.00..6690.17 rows=5 width=33)`：規劃器的估計——成本（相對單位，啟動..總計）、每個行程估計交出 5 筆、每筆約 33 bytes。
- `(actual time=2.946..7.820 rows=3.00 loops=3)`：實際量到的——平均每個行程 7.820 ms 掃完、交出 3.00 筆，一共執行 3 次，所以總共 9 筆。
- `Filter: (customer_id = 4242)` 與 `Rows Removed by Filter: 166664`：讀進來再篩，平均每個 loop 丟掉 166664 筆，總共約 50 萬筆。
- `Buffers: shared hit=4086`：碰了 4086 個 8 KB 頁面（總數，不是平均），全部在記憶體裡。
- `Planning Time: 0.474 ms`、`Execution Time: 13.759 ms`：規劃與執行各花的時間。

建索引後的計畫是 `Bitmap Heap Scan on orders` ＋ `Bitmap Index Scan on orders_customer_id_idx`：`Index Cond: (customer_id = 4242)` 直接用索引定位，`Heap Blocks: exact=9`、`Buffers: shared hit=12`，`Execution Time: 0.131 ms`。

</ac-widget>

不管計畫多長，都可以照這個順序讀：

1. 先看最後一行 `Execution Time`，判斷值不值得往下查。
2. 找最內層（縮排最深）的節點：資料從那裡開始產生，時間通常也花在那裡。
3. 看它怎麼挑資料：`Filter` 配上很大的 `Rows Removed by Filter`，就是讀了一堆用不到的資料。
4. 有 `loops` 就換算總數，再比對估計與實際的 `rows` 差多少。

<ac-callout type="key" title="loops 大於 1，數字是平均">

`rows`、`actual time`、`Rows Removed by Filter` 都是**每個 loop 的平均**，乘上 `loops` 才是總數；`Buffers` 則本來就是總數。建索引前的計畫裡，`rows=3.00 loops=3` 是總共 9 筆，`Rows Removed by Filter: 166664` 是總共約 50 萬筆。

</ac-callout>

## 由內往外：三個行程怎麼分工

`rows=3.00` 是平均，那每個行程實際各拿到幾筆？加上 `VERBOSE` 再跑一次，PostgreSQL 會把每個 <ac-term>worker</ac-term> 的數字分開列出來（`Worker 0`、`Worker 1` 那幾行）：

<ac-run src="./runs/verbose.json" max-lines="0"></ac-run>

這是另一次執行，時間和開場的回放略有不同，計畫的形狀一樣。用它一步一步看這棵樹怎麼執行：

<ac-steps title="Gather ＋ Parallel Seq Scan 的執行順序">

```text title="EXPLAIN (ANALYZE, VERBOSE) 的輸出（runs/verbose.json）"
Gather  (cost=1000.00..7691.27 rows=11 width=33) (actual time=0.515..16.919 rows=9.00 loops=1)
  Output: id, customer_id, status, amount, created_at
  Workers Planned: 2
  Workers Launched: 2
  Buffers: shared hit=4086
  ->  Parallel Seq Scan on public.orders  (cost=0.00..6690.17 rows=5 width=33) (actual time=4.230..9.791 rows=3.00 loops=3)
        Output: id, customer_id, status, amount, created_at
        Filter: (orders.customer_id = 4242)
        Rows Removed by Filter: 166664
        Buffers: shared hit=4086
        Worker 0:  actual time=6.597..8.642 rows=2.00 loops=1
          Buffers: shared hit=1370
        Worker 1:  actual time=6.009..7.196 rows=1.00 loops=1
          Buffers: shared hit=1139
Planning:
  Buffers: shared hit=72
Planning Time: 0.802 ms
Execution Time: 17.019 ms
```

<ac-step title="先找最內層的節點" lines="6" vars="行程=—; leader=—; worker 0=—; worker 1=—; 丟掉合計=—; 每 loop 平均=—; Gather 收到=—">

計畫樹由內往外讀：縮排最深、`->` 開頭的 `Parallel Seq Scan` 是資料的源頭，它從資料表讀出列，交給外層的 `Gather`。外層的節點要等內層交資料上來才有事可做。

</ac-step>

<ac-step title="Gather 開 2 個 worker" lines="1,3-4" vars="行程=leader ＋ 2 個 worker; leader=—; worker 0=—; worker 1=—; 丟掉合計=—; 每 loop 平均=—; Gather 收到=—">

`Gather` 依計畫啟動 2 個 worker（`Workers Planned: 2`、`Workers Launched: 2`）。啟動它們的行程叫 leader，它不只等結果，預設也一起掃描，所以同一個 Parallel Seq Scan 有 3 個行程在跑。

</ac-step>

<ac-step title="三個行程分頭讀頁面" lines="10,12,14" vars="行程=leader ＋ 2 個 worker; leader=讀 1577 頁; worker 0=讀 1370 頁; worker 1=讀 1139 頁; 丟掉合計=—; 每 loop 平均=—; Gather 收到=—">

三個行程向同一個共用的進度領頁面來讀，手上的讀完就再領下一批。worker 要等行程啟動好才開始，leader 最早開始，這次領到最多。VERBOSE 只列出 worker，leader 的頁數是總數減掉兩個 worker：4086 − 1370 − 1139 ＝ 1577。

</ac-step>

<ac-step title="逐筆比對，丟掉不符合的" lines="8-9" vars="行程=leader ＋ 2 個 worker; leader=讀 1577 頁，留 6 筆; worker 0=讀 1370 頁，留 2 筆; worker 1=讀 1139 頁，留 1 筆; 丟掉合計=499991 筆; 每 loop 平均=—; Gather 收到=—">

每個行程把讀到的每一筆拿來比對 `customer_id = 4242`，不符合就丟掉。兩個 worker 分別留下 2 筆、1 筆（`rows=2.00`、`rows=1.00`），leader 留下 9 − 3 ＝ 6 筆；一共丟掉 500000 − 9 ＝ 499991 筆。

</ac-step>

<ac-step title="計畫印的是平均" lines="6,9,11,13" vars="行程=leader ＋ 2 個 worker; leader=讀 1577 頁，留 6 筆; worker 0=讀 1370 頁，留 2 筆; worker 1=讀 1139 頁，留 1 筆; 丟掉合計=499991 筆; 每 loop 平均=交出 3.00 筆、丟掉 166664 筆; Gather 收到=—">

`rows=3.00 loops=3` 的意思是「執行了 3 次，平均每次交出 3 筆」，不是每個行程都剛好 3 筆——實際是 6、2、1。`Rows Removed by Filter: 166664` 也是平均：499991 ÷ 3 ≈ 166664。要總數，就乘回 loops。

</ac-step>

<ac-step title="Gather 收齊，交出結果" lines="1,18" vars="行程=leader ＋ 2 個 worker; leader=讀 1577 頁，留 6 筆; worker 0=讀 1370 頁，留 2 筆; worker 1=讀 1139 頁，留 1 筆; 丟掉合計=499991 筆; 每 loop 平均=交出 3.00 筆、丟掉 166664 筆; Gather 收到=9 筆">

`Gather` 把三個行程交上來的 9 筆合在一起交給用戶端：`rows=9.00 loops=1`。Gather 只執行一次，它的數字就是總數。這次的 `Execution Time` 是 17.019 ms。

</ac-step>

</ac-steps>

這也解釋了開場第 1 步的一個小細節：9 筆結果的順序是亂的，`464838` 排在 `372111` 前面。三個行程各自找到就交給 Gather，誰先交誰先出；建索引後（第 3 步）結果就照頁面順序出來。查詢沒寫 `ORDER BY`，順序本來就不保證。

## EXPLAIN 只估計，EXPLAIN ANALYZE 真的執行

只加 `EXPLAIN`，PostgreSQL 只規劃、不執行：

<ac-run src="./runs/explain-only.json"></ac-run>

和開場的第 2 步對照：節點、`cost`、`rows`、`width` 一模一樣，但沒有第二組括號，也沒有 `Workers Launched`、`Rows Removed by Filter`、`Buffers` 與 `Execution Time`——這些都得真的執行才量得到。在上面的互動標註切到「只用 EXPLAIN」，可以逐一對照少了什麼。

| | `EXPLAIN` | `EXPLAIN ANALYZE` |
|---|---|---|
| 會執行查詢嗎 | 不會，只規劃 | 會，完整執行一次 |
| 看得到什麼 | 計畫與估計：`cost`、`rows`、`width` | 再加上實際的 `actual time`、`rows`、`loops`，`Buffers`（PostgreSQL 18 起預設附上），以及 Planning／Execution Time |
| 適合什麼時候 | 查詢要跑很久、或會改資料時，先看計畫長怎樣 | 要知道時間實際花在哪 |

<ac-reveal prompt="`EXPLAIN ANALYZE DELETE FROM orders WHERE customer_id = 4242` 只是想看看計畫——資料會不會真的被刪掉？">

會。ANALYZE 就是「真的執行一次」，DELETE、UPDATE、INSERT 都一樣。下面在交易裡試：`EXPLAIN ANALYZE DELETE` 之後，顧客 4242 的訂單數變成 `0`；`ROLLBACK` 之後才回到 `9`。

<ac-run src="./runs/delete.json" max-lines="0"></ac-run>

順帶看這份計畫：會改資料的查詢不會用平行計畫，所以這裡是單一行程的 `Seq Scan`，`loops=1`，`Rows Removed by Filter: 499991` 就是總數，和上一節算出來的一樣。

</ac-reveal>

<ac-callout type="warning" title="要看 UPDATE、DELETE 的實際數字">

先只用 `EXPLAIN`。真的需要實際數字時，包在 `BEGIN` … `ROLLBACK` 裡，而且不要在正式環境的尖峰時段做：即使最後 ROLLBACK，執行當下還是會鎖住那些列、做完所有的工作。

</ac-callout>

<ac-callout type="pitfall" title="欄位名稱打錯，連計畫都沒有">

把 `customer_id` 打成 `customerid`，錯誤在規劃之前就發生了，所以 EXPLAIN 什麼都不印。看最後一行的 `HINT`：PostgreSQL 會猜你要的是哪個欄位（`orders.customer_id`）。

<ac-run src="./runs/typo.json"></ac-run>

</ac-callout>

## 建索引前後：用 bench 量準一點

開場的 `\timing` 和 `Execution Time` 都只量一次，而 EXPLAIN ANALYZE 要替每個節點計時，本身就會拖慢一點。要比較快慢，課程裡用 `setup.sql` 附的 `bench` 函式：先暖機一次，再用 `EXPLAIN (ANALYZE, TIMING OFF)` 跑 n 次，取執行時間的中位數。

```sql title="setup.sql（節錄）"
CREATE FUNCTION bench(q text, n int DEFAULT 7)
RETURNS TABLE (median_ms numeric, min_ms numeric, max_ms numeric, rows_out bigint, plan text)
LANGUAGE plpgsql AS $$
DECLARE
  j jsonb;
  t numeric[] := '{}';
BEGIN
  EXECUTE 'EXPLAIN (ANALYZE, TIMING OFF, FORMAT JSON) ' || q INTO j;   -- 暖機
  FOR i IN 1..n LOOP
    EXECUTE 'EXPLAIN (ANALYZE, TIMING OFF, FORMAT JSON) ' || q INTO j;
    t := t || (j->0->>'Execution Time')::numeric;  -- [!note 每次只取伺服器量到的 Execution Time]
  END LOOP;
  SELECT array_agg(x ORDER BY x) INTO t FROM unnest(t) AS x;
  median_ms := round(t[(n + 1) / 2], 3);  -- [!note 排序後取正中間那個：偶爾一次特別慢不會影響結果]
  min_ms := round(t[1], 3);
  max_ms := round(t[n], 3);
  rows_out := (j->0->'Plan'->>'Actual Rows')::numeric::bigint;
  plan := plan_shape(j->0->'Plan');  -- [!note 計畫的形狀，例如 Gather(Parallel Seq Scan)]
  RETURN NEXT;
END $$;
```

拿它量兩個顧客在建索引前後的時間：顧客 4242（9 筆）與企業客戶顧客 3（5005 筆）。

<ac-run src="./runs/bench.json"></ac-run>

`plan` 欄是計畫的形狀：建索引前是 `Gather(Parallel Seq Scan)`，建索引後是 `Bitmap Heap Scan(Bitmap Index Scan)`。沒有索引時，找 9 筆（8.296 ms）和找 5005 筆（7.781 ms）幾乎一樣快，因為兩者都得把整張表掃完。

<ac-reveal prompt="顧客 4242 建索引後從 8.296 ms 變成 0.025 ms，快了三百多倍。顧客 3 有 5005 筆訂單，建索引後也會快三百倍嗎？">

不會。顧客 3 從 7.781 ms 變成 1.009 ms，不到 8 倍。索引讓 PostgreSQL 直接找到這 5005 筆在哪，但它們散在 `Heap Blocks: exact=2880` 個頁面裡，還是得把大半張表讀一遍：

<ac-run src="./runs/customer3.json"></ac-run>

要找的筆數越多，索引省下的就越少；多到某個程度，規劃器乾脆不用索引。這是第 3 單元的主題。

</ac-reveal>

<ac-chart id="bench-chart">
<script type="application/json">
{
  "type": "bar",
  "title": "建索引前後的執行時間",
  "x": { "label": "查詢" },
  "y": { "label": "執行時間（中位數）", "unit": "ms" },
  "labels": ["顧客 4242（9 筆）", "顧客 3（5005 筆）"],
  "series": [
    { "name": "建索引前：Parallel Seq Scan", "values": [8.296, 7.781] },
    { "name": "建索引後：Bitmap Scan", "values": [0.025, 1.009] }
  ],
  "note": "`bench` 9 次中位數（`runs/bench.json`）；postgres:18-alpine（PostgreSQL 18.7）、2 CPU、4 GB、預設設定；共用主機，時間有 ±20–30% 浮動。"
}
</script>
</ac-chart>

8 毫秒聽起來不多，乘上流量就不一樣了。假設「我的訂單」頁在尖峰每秒被開 200 次，把中位數乘上 200，就是資料庫每秒要花在這個查詢上的執行時間：

| 查詢 | 每次（中位數） | 每秒 200 次 | 相當於幾個 CPU 核心整秒在跑 |
|---|---|---|---|
| 顧客 4242，建索引前 | 8.296 ms | 1659 ms | 1.66 個 |
| 顧客 4242，建索引後 | 0.025 ms | 5 ms | 0.005 個 |
| 顧客 3，建索引前 | 7.781 ms | 1556 ms | 1.56 個 |
| 顧客 3，建索引後 | 1.009 ms | 202 ms | 0.2 個 |

建索引前，每秒要 1.66 秒的執行時間，超過一個核心的全部；平行查詢同時動用 3 個行程，實際吃掉的 CPU 只會更多，這台 2 核心的沙盒會被這一頁拖垮。建索引後每秒 5 ms，不到一個核心的 1%。

<ac-glossary>

- **查詢計畫（query plan）**：PostgreSQL 執行一個查詢的步驟，排成一棵由節點組成的樹。用 `EXPLAIN` 看。
- **規劃器（planner）**：替查詢想出可行的做法、估計每一種的成本，挑成本最低的那個。
- **節點（node）**：計畫樹裡的一個步驟，例如 Seq Scan、Gather。子節點把資料一筆一筆交給父節點。
- **資料表本體（heap）**：資料表的列實際存放的地方，由一個個頁面組成；索引是另外存放的檔案。
- **頁面（page）**：PostgreSQL 讀寫資料的單位，8 KB，一個頁面放很多筆。orders 一共 4086 頁。
- **緩衝區（buffer）**：PostgreSQL 共享記憶體裡放頁面的格子。`Buffers: shared hit` 表示要的頁面已經在裡面，不必向作業系統讀。
- **worker**：平行查詢時另外啟動、幫忙掃描的行程。啟動它們的原本那個行程叫 leader，預設也一起掃描。
- **loop**：節點被執行一次叫一個 loop。平行查詢裡每個行程各算一次。

</ac-glossary>

## 小測驗

<ac-quiz id="slow-query-quiz">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "假設某個節點印出 `(actual time=0.050..4.200 rows=120.00 loops=3)`，底下是 `Rows Removed by Filter: 20000` 與 `Buffers: shared hit=900`。這個節點總共交出幾筆、丟掉幾筆、碰了幾個頁面？", "options": ["120 筆、20000 筆、900 頁", "360 筆、60000 筆、2700 頁", "360 筆、60000 筆、900 頁", "40 筆、6667 筆、300 頁"], "answer": 2, "explain": "`rows` 與 `Rows Removed by Filter` 是每個 loop 的平均，要乘以 3；`Buffers` 本來就是總數，不用乘。對照本單元：`rows=3.00 loops=3` 是 9 筆，而 Parallel Seq Scan 的 `Buffers: shared hit=4086` 正好是整張表（VERBOSE 裡兩個 worker 的 1370、1139 加上 leader 的 1577）。"},
  {"type": "single", "q": "`EXPLAIN ANALYZE DELETE` 的計畫裡，`Delete on orders` 是 `actual time=12.738..12.743`，它底下的 `Seq Scan on orders` 是 `actual time=0.033..12.716`。時間主要花在哪個節點？", "options": ["`Delete on orders`：它的 12.743 ms 最大", "`Seq Scan on orders`：父節點的時間包含子節點，Delete 自己只多花了約 0.03 ms", "兩個節點各花一半", "看不出來，要比較 `cost`"], "answer": 1, "explain": "`actual time` 包含子節點的時間。子節點在 12.716 ms 就交完了，Delete 在 12.743 ms 結束，自己只花約 0.027 ms；時間幾乎都在掃描 50 萬筆的 Seq Scan。找最慢的節點，要找「自己的時間」（自己的值減掉子節點的值）最大的那個。"},
  {"type": "multi", "q": "建索引後的這一行裡，哪些是規劃器的**估計**？`Bitmap Index Scan on orders_customer_id_idx  (cost=0.00..4.50 rows=11 width=0) (actual time=0.013..0.015 rows=9.00 loops=1)`", "options": ["`cost=0.00..4.50`", "`rows=11`", "`width=0`", "`actual time=0.013..0.015`", "`rows=9.00`", "`loops=1`"], "answer": [0, 1, 2], "explain": "第一組括號是規劃器在執行前的估計，第二組是執行時量到的。估計 11 筆、實際 9 筆，很接近；兩者差上幾十倍時，規劃器就可能選錯計畫（第 7 單元）。"},
  {"type": "single", "q": "同事想知道 `UPDATE orders SET status = 'cancelled' WHERE customer_id = 4242` 為什麼慢，但不能真的改到資料。哪個做法正確？", "options": ["直接 `EXPLAIN ANALYZE UPDATE …`：EXPLAIN 只是分析，不會改資料", "`BEGIN;` → `EXPLAIN ANALYZE UPDATE …;` → `ROLLBACK;`", "只用 `EXPLAIN UPDATE …`，一樣看得到 `actual time`", "寫成 `EXPLAIN (ANALYZE, TIMING OFF) UPDATE …` 就不會執行"], "answer": 1, "explain": "ANALYZE 會真的執行：本單元的實跑在交易裡 `EXPLAIN ANALYZE DELETE` 之後，顧客 4242 的訂單數變成 0，`ROLLBACK` 才回到 9。只用 EXPLAIN 不會執行，但也就沒有實際數字；`TIMING OFF` 只是不替每個節點計時，查詢照樣執行（`bench` 就是這樣量的）。"}
]}
</script>
</ac-quiz>

## 動手練習

<ac-checklist id="slow-query-practice" title="在自己的電腦上做一次">

- [ ] 起容器：`docker run -d --name pg -e POSTGRES_PASSWORD=pg -e PGUSER=postgres -e PGDATABASE=shop postgres:18-alpine`，接著 `docker ps` 應該看到 `pg` 的狀態是 `Up`
- [ ] 下載 [setup.sql](./assets/setup.sql)，在同一個目錄執行 `docker exec -i pg psql -d postgres -q < setup.sql`，幾秒後回到命令列（第一次會有一行 `does not exist, skipping` 的 NOTICE，不是錯誤；剛起容器時連不上就等幾秒再試）。然後 `docker exec -it pg psql` 進入 psql，`SELECT count(*) FROM orders;` 應該是 `500000`
- [ ] 跑慢查詢：先 `\timing on`，再 `SELECT * FROM orders WHERE customer_id = 4242;`，應該是 `(9 rows)`；接著 `SELECT * FROM bench($$SELECT * FROM orders WHERE customer_id = 4242$$, 9);`，記下建索引前的 `median_ms`
- [ ] 讀計畫：`EXPLAIN ANALYZE SELECT * FROM orders WHERE customer_id = 4242;`，找到 `Parallel Seq Scan on orders`、`loops=3` 與 `Rows Removed by Filter: 166664`，算出總共丟掉約 50 萬筆（估計的 `rows=` 可能和這裡差一點，統計資訊是抽樣算的）
- [ ] 建索引：`CREATE INDEX ON orders (customer_id);` 應該印出 `CREATE INDEX` 與建索引花的 `Time:`；再跑一次 EXPLAIN ANALYZE，應該看到 `Bitmap Index Scan on orders_customer_id_idx` 與 `Heap Blocks: exact=9`
- [ ] 比較時間：再跑一次同樣的 `bench`，`median_ms` 應該比建索引前小上百倍；最後 `DROP INDEX orders_customer_id_idx;` 把索引刪掉，下一單元從同樣的起點開始

</ac-checklist>

## 小結與下一步

- `EXPLAIN` 只給計畫與估計；`EXPLAIN ANALYZE` 真的執行，附上實際時間、筆數、loops 與 Buffers——連 DELETE 也會真的刪。
- 由內往外讀：先看 `Execution Time`，再找最內層的節點，看它的 `Filter`、`Rows Removed by Filter`、`Buffers`；`loops` 大於 1 時記得乘回去。
- 為了 9 筆讀了 4086 頁、丟掉約 50 萬筆，就是缺索引的訊號。建索引後整個查詢只碰 12 頁，`bench` 中位數從 8.296 ms 降到 0.025 ms。

索引為什麼只讀 3 個頁面就找得到這 9 筆？下一單元打開 B-tree 來看：[索引為什麼這麼快？B-tree 索引怎麼找到一筆資料](../btree/)。
