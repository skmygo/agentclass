-- 「小島選物」練習資料庫 shop：5 萬位顧客、50 萬筆訂單。
-- 固定亂數種子，每次執行產生的資料都一模一樣；重跑會先刪掉整個 shop 資料庫再重建。
-- 用法（容器名稱是 pg 時）：docker exec -i pg psql -d postgres -q < setup.sql
DROP DATABASE IF EXISTS shop;
CREATE DATABASE shop;
\c shop

CREATE TABLE customers (
  id         int PRIMARY KEY,
  name       text NOT NULL,
  email      text NOT NULL,
  city       text NOT NULL,
  created_at timestamptz NOT NULL
);

CREATE TABLE orders (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id int NOT NULL REFERENCES customers (id),
  status      text NOT NULL,
  amount      int NOT NULL,
  created_at  timestamptz NOT NULL
);

-- 固定亂數種子（\gset 只是讓 psql 不印出這個查詢的結果）
SELECT setseed(0.42) \gset

INSERT INTO customers
SELECT i,
       'customer_' || i,
       'user' || i || '@' || (ARRAY['gmail.com','yahoo.com.tw','outlook.com','hotmail.com','example.com'])[1 + floor(random() * 5)::int],
       (ARRAY['台北市','台北市','台北市','新北市','新北市','桃園市','台中市','台中市','台南市','高雄市','高雄市','新竹市','基隆市','嘉義市','花蓮縣'])[1 + floor(random() * 15)::int],
       timestamptz '2023-01-01' + random() * interval '730 days'
FROM generate_series(1, 50000) AS i;

INSERT INTO orders (customer_id, status, amount, created_at)
SELECT CASE WHEN random() < 0.04 THEN 1 + floor(random() * 4)::int     -- 4 個企業大客戶，各約 1% 的訂單
            ELSE 1 + floor(random() * 50000)::int END,
       CASE WHEN r < 0.80 THEN 'delivered'
            WHEN r < 0.90 THEN 'shipped'
            WHEN r < 0.96 THEN 'paid'
            WHEN r < 0.99 THEN 'pending'
            ELSE 'cancelled' END,
       50 + floor(random() * 4951)::int,
       timestamptz '2024-01-01' + (i - 1) * interval '126 seconds' + random() * interval '120 seconds'
FROM (SELECT i, random() AS r FROM generate_series(1, 500000) AS i) AS s;

VACUUM ANALYZE customers, orders;

-- 量測小工具：把查詢用 EXPLAIN ANALYZE 跑 n 次（先暖機一次不算），回傳執行時間的中位數與計畫的形狀。
-- 例：SELECT * FROM bench($$SELECT * FROM orders WHERE customer_id = 4242$$, 9);
-- 注意：EXPLAIN ANALYZE 會真的執行查詢，只拿它量 SELECT。
CREATE FUNCTION plan_shape(p jsonb) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN p->>'Partial Mode' IN ('Partial', 'Finalize') THEN (p->>'Partial Mode') || ' ' ELSE '' END
         || CASE WHEN (p->>'Parallel Aware')::boolean THEN 'Parallel ' ELSE '' END
         || CASE WHEN p->>'Node Type' = 'Aggregate' THEN
              CASE p->>'Strategy' WHEN 'Hashed' THEN 'HashAggregate' WHEN 'Sorted' THEN 'GroupAggregate'
                                  WHEN 'Mixed' THEN 'MixedAggregate' ELSE 'Aggregate' END
            ELSE p->>'Node Type' END
         || CASE WHEN p ? 'Plans' THEN
              '(' || (SELECT string_agg(plan_shape(c), ', ') FROM jsonb_array_elements(p->'Plans') AS c) || ')'
            ELSE '' END
$$;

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
    t := t || (j->0->>'Execution Time')::numeric;
  END LOOP;
  SELECT array_agg(x ORDER BY x) INTO t FROM unnest(t) AS x;
  median_ms := round(t[(n + 1) / 2], 3);
  min_ms := round(t[1], 3);
  max_ms := round(t[n], 3);
  rows_out := (j->0->'Plan'->>'Actual Rows')::numeric::bigint;
  plan := plan_shape(j->0->'Plan');
  RETURN NEXT;
END $$;
