# ac-diagram 圖解

節點與連線的圖解。資料驅動、SVG 繪製；點節點（或 Tab 聚焦後按 Enter）看說明，有 `steps` 時可以逐步點亮。

## 一個網頁請求會經過哪些地方（tb，含步驟與節點說明）

<ac-diagram title="打開 shop.example.com 的旅程" interval="2800">
<script type="application/json">
{
  "layout": "tb",
  "nodes": [
    { "id": "browser", "label": "瀏覽器", "sub": "Chrome", "kind": "client", "detail": "使用者在網址列輸入 `shop.example.com`。瀏覽器先看自己的 DNS 快取，沒有才往外問。" },
    { "id": "dns", "label": "DNS", "sub": "1.1.1.1", "kind": "server", "detail": "把網域名稱換成 IP 位址。回應帶有 **TTL**，在 TTL 內再問同一個名稱會直接用快取。" },
    { "id": "cdn", "label": "CDN", "sub": "邊緣節點", "kind": "net", "detail": "離使用者最近的快取伺服器。圖片、CSS、JS 這類靜態檔案多半在這裡就直接回應，請求不會到源站。" },
    { "id": "lb", "label": "負載平衡", "sub": "Nginx", "kind": "net", "detail": "把請求分給後面多台應用伺服器，並定期做健康檢查，壞掉的機器不會再分到流量。" },
    { "id": "app", "label": "應用伺服器", "sub": "Node.js", "kind": "server", "detail": "執行商業邏輯、組出回應。通常有好幾台，彼此不保存使用者狀態（**無狀態**），才能隨時加減台數。" },
    { "id": "redis", "label": "快取", "sub": "Redis", "kind": "cache", "detail": "放在記憶體裡的鍵值資料庫，讀取在 1 毫秒以內。適合放熱門商品、工作階段（session）。" },
    { "id": "db", "label": "資料庫", "sub": "PostgreSQL", "kind": "db", "detail": "資料的正本。寫入一定到這裡；讀取盡量先走快取，減輕資料庫負擔。" }
  ],
  "edges": [
    { "from": "browser", "to": "dns", "label": "查 IP" },
    { "from": "browser", "to": "cdn", "label": "HTTPS" },
    { "from": "cdn", "to": "lb", "label": "回源", "dashed": true },
    { "from": "lb", "to": "app", "label": "轉送" },
    { "from": "app", "to": "redis", "label": "讀寫", "both": true },
    { "from": "app", "to": "db", "label": "SQL" }
  ],
  "steps": [
    { "title": "DNS 查詢", "text": "瀏覽器把 `shop.example.com` 換成 IP，結果依 TTL 快取。", "edges": ["browser->dns"] },
    { "title": "連到 CDN", "text": "TLS 握手後送出 `GET /`。靜態檔案在 CDN 就有快取，直接回傳。", "edges": ["browser->cdn"] },
    { "title": "回源", "text": "動態頁面或快取過期時，CDN 才把請求轉回源站（虛線＝不一定會發生）；負載平衡器挑一台健康的應用伺服器。", "edges": ["cdn->lb", "lb->app"] },
    { "title": "先查快取", "text": "應用伺服器先查 Redis，命中就不必碰資料庫。", "edges": ["app->redis"] },
    { "title": "快取沒有才查資料庫", "text": "查到的結果寫回 Redis，下一個請求就快了。", "nodes": ["app", "db", "redis"], "edges": ["app->db", "redis->app"] }
  ]
}
</script>
</ac-diagram>

## 用訊息佇列解耦（lr，資料放在 src 檔，含虛線與雙向箭頭）

容器比 520px 窄時，`lr` 會自動改成由上往下排。

<ac-diagram src="./queue.json" title="下單後的非同步處理">
</ac-diagram>

## Git 分支與合併（manual：用 x/y 格座標）

<ac-diagram title="feature 分支合併回 main" layout="manual">
<script type="application/json">
{
  "nodes": [
    { "id": "c1", "label": "a1f3e9c", "sub": "初始提交", "kind": "box", "x": 0, "y": 0 },
    { "id": "c2", "label": "7b2d410", "sub": "加入登入頁", "kind": "box", "x": 1, "y": 0 },
    { "id": "h1", "label": "c0ffee1", "sub": "hotfix", "kind": "box", "x": 2, "y": 0, "detail": "`main` 上的緊急修正，和 feature 分支同時進行。" },
    { "id": "f1", "label": "e93c0aa", "sub": "購物車", "kind": "box", "x": 2, "y": 1, "detail": "在 `feature/cart` 分支上開發，`main` 不受影響。" },
    { "id": "m1", "label": "9e8a7d3", "sub": "合併提交", "kind": "box", "x": 3, "y": 0, "detail": "`git merge feature/cart` 產生的合併提交，有**兩個父提交**：`c0ffee1` 與 `e93c0aa`。" }
  ],
  "edges": [
    { "from": "c1", "to": "c2" },
    { "from": "c2", "to": "h1" },
    { "from": "c2", "to": "f1", "label": "開分支" },
    { "from": "h1", "to": "m1" },
    { "from": "f1", "to": "m1", "label": "git merge" }
  ]
}
</script>
</ac-diagram>
