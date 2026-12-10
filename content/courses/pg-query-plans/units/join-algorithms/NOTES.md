# 單元筆記：join-algorithms（JOIN 的三種演算法）

給之後接手的人看，不發布。

## 實跑環境

- 沙盒 `u6-pg`：`postgres:18-alpine`（PostgreSQL 18.7），2 CPU、4 GB，預設設定（`work_mem` 4MB、`hash_mem_multiplier` 2）。
- 資料：全課共用的 `units/slow-query/assets/setup.sql`（固定種子），之後在 `runs/plans.json` 第 1 步建 `orders_customer_id_idx`、`orders_created_at_idx` 並 `ANALYZE orders`。
- 錄製用的指令草稿在暫存目錄 `work/u6/cmd/*.sh`（只是 heredoc，內容與紀錄裡的 `cmd` 相同）。

## runs

| 檔案 | 內容 |
|---|---|
| `plans.json` | 1 建索引＋ANALYZE；2 顧客 4242 → Nested Loop（0.125 ms）；3 三月各城市營收 → Hash Join（`Buckets: 65536  Batches: 1  Memory Usage: 2856kB`，11.664 ms）；4 全部訂單 `ORDER BY c.id` → Merge Join（兩邊 Index Scan，161.614 ms）；5 最後一天 115 筆訂單＋顧客名字 → Nested Loop，內層 `loops=115` |
| `bench.json` | 三個查詢各強制三種演算法（關掉另外兩種），`bench(…, 9)`。A 最後一天：NL 0.307／Hash 4.811／Merge 2.589；B 三月：NL 16.978／Hash 8.497／Merge 8.992；C 全部排序：NL 194.249／Hash 140.430／Merge 119.901（ms，中位數）。規劃器三次都選了最快的 |
| `disabled.json` | `SET enable_nestloop = off` 後顧客 4242 的查詢仍是 Nested Loop，PG18 標 `Disabled: true`（JOIN 條件被常數條件吸收，只剩 NL 可用） |
| `workmem.json` | `work_mem = 64kB` → `Buckets: 8192  Batches: 16  Memory Usage: 214kB`、`temp read=288 written=288`；bench 8.481 → 12.185 ms |
| `nl-no-index.json` | 故意出錯：找重複 email（customers 自我 JOIN，email 無索引）。1 自然計畫 Hash Join 15.934 ms；2 只留 NL＋`statement_timeout = '3s'` → `ERROR:  canceling statement due to statement timeout`；3 EXPLAIN 成本 43752255 vs 3567.50；4 一邊縮成 1,000／2,000／4,000 筆，NL 1078.460／2159.521／4321.981 ms，Hash 約 2.5–2.9 ms（`bench(…, 3)`） |
| `sample.json` | widget 用的示意資料：5 位顧客（3、7、12、2417、4242）、8 筆訂單，以及 PostgreSQL 真正跑出來的 JOIN 結果（8 列）。顧客 2417 是 shop 裡唯一沒有訂單的顧客 |

圖表數字全部抄自上面紀錄的 bench 輸出；note 寫明紀錄檔與步驟。

## widget：`widgets/join-anim.js`

- 讀 `runs/sample.json` 的 psql 表格輸出（`parseTables`／`dataFromRun`），讀不到時用檔內 `FALLBACK`（內容相同）。
- 三個分頁（`setupTablist`，← → Home End）：
  - Nested Loop：外層 customers × 內層 orders 逐筆比對（40 次）；選項「內層有索引」改成 5 次索引查找＋8 筆。計數比對次數、loops。
  - Hash Join：Build（id % 4、4 個桶）→ Probe；計數雜湊 13、比對 12（桶 3 有 3、7 碰撞）。選項「work_mem 不夠」分 2 個 batch：仿 PostgreSQL，低位決定桶子、⌊id ÷ 4⌋ 的奇偶決定 batch，batch 1 的顧客與訂單寫暫存檔、第二輪讀回（寫 5、讀 5）。這時比對次數變 8（3 和 7 分到不同 batch，沒有碰撞），最後一步的說明有解釋。
  - Merge Join：預設 orders 未排序 → 先排序（合併排序實際計數 15 次，FLIP 動畫重排列）→ 兩指標 12 次比對；選項「已排好序」省掉 Sort。
- 每一步都是預先算好的快照（`buildNested`／`buildHash`／`buildMerge` 是純函式，可在 Node 直接 import 測試）；上一步／下一步／播放（0.5–4×）／重來／進度拉桿只是切換快照。
- 結果表一列一列長出來；最後一步核對結果與 sample.json 的實跑 JOIN 結果；三種做法對照表在各分頁播到最後才填上（記在 `ctx.state` 的 `v1`），另有「放大到 shop 的規模」量級估算（文字標明不是實測）。
- 播放中說明區 `aria-live="off"`，暫停後恢復 `polite`；`ctx.reducedMotion` 時加 `is-still` 關掉所有過場與 FLIP。
- 390px：兩張表上下排、桶子 2×2、控制列縮小 padding；已用 shot.mjs 看過 1280／390／390 深色與操作後狀態，無橫向捲動、無 console 錯誤。

## 與規格的差異、已知限制

- 「Nested Loop 的強制比較」沒有用顧客 4242 的查詢：它的 JOIN 條件被 `customer_id = 4242` 吸收，強制其他演算法也還是 NL（這件事改成一個 `ac-reveal`，用 `disabled.json`）。改用「最後一天 115 筆訂單＋顧客名字」，這個查詢也拿來示範 `loops=115`。
- 故意出錯沒有用 orders × customers：兩邊的 JOIN 鍵都有索引（`customers_pkey`、`orders_customer_id_idx`），強制 NL 也很快。改用「找重複 email」的自我 JOIN（email 沒有索引）。讀者若保留上一單元在 email 上建的索引（例如 `text_pattern_ops`），強制 NL 會很快——練習清單裡有提醒。
- 文中「Hash 建表選 customers 而不是筆數較少的三月訂單」的解釋是依 PostgreSQL 成本模型（考慮 `customer_id` 的 MCV 偏斜），措辭寫成「規劃器估算這樣比較便宜」，沒有另外實測證明。
- `Memory Usage: 214kB` 大於 64kB 的原因只寫到 `hash_mem_multiplier` 與「峰值不是硬上限」，沒有深入 PG18 的 batch 記憶體平衡細節。
- sub-ms 的 bench（查詢 A 的 NL 0.307 ms）在共用主機上浮動很大（試跑時 0.089–0.307 都出現過），文字只強調倍數。

## 可以加深的方向

- Hash Join 的 skew 最佳化（大客戶 1–4 的 MCV）、`Hash Right Join`／`Hash Anti Join` 等變形。
- Merge Join 兩邊都有重複鍵時的 mark／restore 可以在 widget 加一組示意資料。
- `Memoize` 節點（強制 NL 時出現）值得一小節。
- 平行 Hash Join（`Parallel Hash`）在更大的資料量才會出現。
