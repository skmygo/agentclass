---
title: 圖解、時序與資料
summary: 架構圖可以點開與逐步點亮、時序圖可以逐步播放、圖表用實測數據、逐步圖解追蹤變數。
duration: 12
objectives:
  - 用 `ac-diagram` 畫可互動的架構圖，並用 steps 逐步講解請求路徑
  - 用 `ac-flow` 呈現協定的時序（HTTP 快取驗證）
  - 用 `ac-chart` 呈現實測數據，用 `ac-steps` 追蹤演算法每一步的變數
---

## 架構圖：一個請求經過哪些元件

點任一個節點看說明；按「下一步」沿著請求的路徑逐步點亮。窄螢幕上會自動改成直向排列。

<ac-diagram title="容器化 Web 服務的請求路徑">
<script type="application/json">
{
  "layout": "lr",
  "nodes": [
    { "id": "user", "label": "瀏覽器", "kind": "user", "detail": "讀者在網址列輸入 `https://shop.example.com`。" },
    { "id": "dns", "label": "DNS", "kind": "net", "detail": "把網域名稱解析成負載平衡器的 IP。結果會依 TTL 快取。" },
    { "id": "lb", "label": "反向代理", "sub": "nginx", "kind": "server", "detail": "終結 TLS、依路徑轉送：`/api/` 送到應用程式容器，靜態檔直接回應。" },
    { "id": "app", "label": "應用程式", "sub": "3 個容器", "kind": "server", "detail": "無狀態的 API 服務，可以水平擴充；工作階段存在 Redis，不存在容器裡。" },
    { "id": "cache", "label": "快取", "sub": "Redis", "kind": "cache", "detail": "熱門查詢與工作階段。命中時不必查資料庫。" },
    { "id": "db", "label": "資料庫", "sub": "PostgreSQL", "kind": "db", "detail": "唯一有持久狀態的元件，資料放在 volume，容器重建也不會遺失。" }
  ],
  "edges": [
    { "from": "user", "to": "dns", "label": "查 IP", "dashed": true },
    { "from": "user", "to": "lb", "label": "HTTPS" },
    { "from": "lb", "to": "app", "label": "HTTP /api/" },
    { "from": "app", "to": "cache", "label": "GET key" },
    { "from": "app", "to": "db", "label": "SQL" }
  ],
  "steps": [
    { "title": "解析網域", "text": "瀏覽器先問 DNS：`shop.example.com` 在哪裡？", "nodes": ["user", "dns"], "edges": ["user->dns"] },
    { "title": "建立 HTTPS 連線", "text": "連到反向代理，完成 TLS 握手。", "nodes": ["user", "lb"], "edges": ["user->lb"] },
    { "title": "轉送到應用程式", "text": "`/api/products` 轉給其中一個應用程式容器（輪流分配）。", "nodes": ["lb", "app"], "edges": ["lb->app"] },
    { "title": "先查快取", "text": "命中就直接回應；沒命中才查資料庫，並把結果寫回快取。", "nodes": ["app", "cache", "db"], "edges": ["app->cache", "app->db"] }
  ]
}
</script>
</ac-diagram>

## 時序圖：HTTP 快取驗證

第二次請求帶上 `If-None-Match`，內容沒變時伺服器只回 `304`，不必重傳本體。

<ac-flow title="ETag 與 304 Not Modified">
<script type="application/json">
{
  "actors": [
    { "id": "b", "label": "瀏覽器" },
    { "id": "c", "label": "瀏覽器快取" },
    { "id": "s", "label": "伺服器" }
  ],
  "messages": [
    { "from": "b", "to": "s", "label": "GET /app.css", "note": "第一次請求，快取裡沒有這個檔案。" },
    { "from": "s", "to": "b", "label": "200 OK（附 ETag）", "kind": "res", "note": "回應帶 `ETag: \"6b1061bb-380\"`（內容的指紋）與 `Cache-Control: no-cache`：可以存，但每次用之前要先問伺服器。" },
    { "from": "b", "to": "c", "label": "存入快取", "kind": "note", "note": "連同 ETag 一起存。" },
    { "from": "b", "to": "s", "label": "GET /app.css（If-None-Match）", "note": "第二次請求：用 `If-None-Match: \"6b1061bb-380\"` 把手上版本的 ETag 帶過去問「這版還能用嗎」。" },
    { "from": "s", "to": "b", "label": "304 Not Modified", "kind": "res", "note": "ETag 相同代表內容沒變，只回標頭、不回本體，省下傳輸量。" },
    { "from": "c", "to": "b", "label": "使用快取的內容", "kind": "res", "note": "瀏覽器直接用快取裡的檔案。" }
  ]
}
</script>
</ac-flow>

## 圖表：實測數據

在 `python:3.12-slim` 容器裡量 `x in list` 與 `x in set` 的耗時（查最後一個元素，取 5 次最小值）：

<ac-run src="./runs/lookup-bench.json"></ac-run>

把輸出畫成圖：list 的耗時隨資料量**線性成長**，set 幾乎不變。

<ac-chart title="成員查詢耗時（越低越好）">
<script type="application/json">
{
  "type": "line",
  "x": { "label": "元素個數" },
  "y": { "label": "每次查詢耗時", "unit": "µs", "min": 0 },
  "labels": ["1,000", "10,000", "100,000", "1,000,000"],
  "series": [
    { "name": "list", "values": [4.36, 42.41, 420.70, 4378.85] },
    { "name": "set", "values": [0.024, 0.024, 0.024, 0.024] }
  ]
}
</script>
</ac-chart>

同一份數據換成長條圖比較 10 萬筆時的差距：

<ac-chart title="100,000 個元素時的查詢耗時">
<script type="application/json">
{
  "type": "bar",
  "horizontal": true,
  "y": { "label": "耗時", "unit": "µs", "min": 0 },
  "labels": ["list", "set"],
  "series": [{ "name": "100,000 個元素", "values": [420.70, 0.024] }]
}
</script>
</ac-chart>

## 逐步圖解：二分搜尋

在排序好的陣列 `[3, 8, 15, 21, 34, 55, 89]` 找 `34`。每一步標出正在執行的程式行與變數的值。

<ac-steps title="`binary_search(nums, 34)` 逐步追蹤">

```python ln
def binary_search(nums, target):
    lo, hi = 0, len(nums) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
```

<ac-step title="初始化 `lo`、`hi`" lines="2" vars="target=34; lo=0; hi=6">

搜尋範圍是整個陣列：索引 0 到 6。

</ac-step>

<ac-step title="第一次取中間" lines="3-4" vars="target=34; lo=0; hi=6; mid=3; nums[mid]=21">

`mid = (0 + 6) // 2 = 3`，`nums[3]` 是 21。

</ac-step>

<ac-step title="往右半邊找" lines="7-8" vars="target=34; lo=4; hi=6; mid=3; nums[mid]=21">

21 比 34 小，答案只可能在右邊：`lo` 移到 `mid + 1 = 4`。一次就排除了一半。

</ac-step>

<ac-step title="第二次取中間" lines="3-4" vars="target=34; lo=4; hi=6; mid=5; nums[mid]=55">

`mid = (4 + 6) // 2 = 5`，`nums[5]` 是 55，比 34 大。

</ac-step>

<ac-step title="往左半邊找" lines="9-10" vars="target=34; lo=4; hi=4; mid=5; nums[mid]=55">

答案在左邊：`hi` 移到 `mid - 1 = 4`。現在範圍只剩一個元素。

</ac-step>

<ac-step title="找到了" lines="4-6" vars="target=34; lo=4; hi=4; mid=4; nums[mid]=34">

`mid = 4`，`nums[4] == 34`，回傳 4。7 個元素只比較了 3 次——資料量加倍，最多只多比一次。

</ac-step>

</ac-steps>
