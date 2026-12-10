# ac-chart 圖表

資料驅動的 SVG 圖表：長條、折線、面積、散布，長條可以堆疊或橫放。滑過（或觸控）看數值、點圖例切換系列；
繪圖區有焦點時用方向鍵逐一查看。沒有 JS 時顯示成資料表。

## 分組長條：三代 HTTP 的頁面載入時間

<ac-chart>
<script type="application/json">
{
  "type": "bar",
  "title": "同一個頁面在不同網路下的載入時間",
  "x": { "label": "網路環境" },
  "y": { "label": "完整載入時間", "unit": "ms" },
  "labels": ["光纖（RTT 10 ms）", "4G（RTT 60 ms）", "3G（RTT 150 ms）", "衛星（RTT 600 ms）"],
  "series": [
    { "name": "HTTP/1.1", "values": [820, 1650, 3900, 9800] },
    { "name": "HTTP/2", "values": [610, 1180, 2700, 6900] },
    { "name": "HTTP/3（QUIC）", "values": [580, 1020, 2250, 5100] }
  ],
  "note": "示意數據：同一頁面約 80 個資源。延遲越高，HTTP/2 的多工與 HTTP/3 的 0-RTT、不受 TCP 隊頭阻塞影響的優勢越明顯。"
}
</script>
</ac-chart>

## 堆疊長條：一次 HTTPS 請求的時間花在哪

<ac-chart height="300">
<script type="application/json">
{
  "type": "bar",
  "stacked": true,
  "title": "HTTPS 請求各階段耗時",
  "y": { "label": "耗時", "unit": "ms" },
  "labels": ["第一次造訪", "重複造訪（連線重用）", "CDN 快取命中"],
  "series": [
    { "name": "DNS 查詢", "values": [45, 0, 0] },
    { "name": "TCP 交握", "values": [60, 0, 0] },
    { "name": "TLS 交握", "values": [120, 0, 0] },
    { "name": "等待首位元組（TTFB）", "values": [180, 170, 18] },
    { "name": "內容下載", "values": [95, 95, 40] }
  ],
  "note": "示意數據。重用連線省掉 DNS、TCP、TLS 三段；CDN 命中則讓 TTFB 從伺服器處理時間降到邊緣節點的回應時間。"
}
</script>
</ac-chart>

## 折線：快取暖機時的命中率

`y.min` 與 `y.max` 指定縱軸範圍（這裡固定 0–100%）。

<ac-chart>
<script type="application/json">
{
  "type": "line",
  "title": "部署新版後的快取命中率",
  "x": { "label": "部署後經過時間" },
  "y": { "label": "命中率", "unit": "%", "min": 0, "max": 100 },
  "labels": ["0 分", "5 分", "10 分", "15 分", "20 分", "30 分", "45 分", "60 分", "90 分", "120 分"],
  "series": [
    { "name": "CDN 邊緣快取", "values": [0, 38, 61, 74, 82, 89, 92, 94, 95, 95] },
    { "name": "Redis 應用快取", "values": [0, 52, 70, 79, 84, 87, 88, null, 89, 90] }
  ],
  "note": "Redis 在第 60 分鐘那一筆沒有量到，以 `null` 表示，線會斷開而不是畫成 0。"
}
</script>
</ac-chart>

## 堆疊面積：API 流量依用戶端

<ac-chart>
<script type="application/json">
{
  "type": "area",
  "stacked": true,
  "title": "一天內的 API 請求量",
  "y": { "label": "每分鐘請求數", "unit": "rpm" },
  "labels": ["00", "02", "04", "06", "08", "10", "12", "14", "16", "18", "20", "22"],
  "series": [
    { "name": "網頁", "values": [1200, 700, 500, 900, 4200, 6800, 7400, 6900, 6500, 5800, 4100, 2600] },
    { "name": "iOS App", "values": [2100, 1100, 600, 1300, 3600, 3900, 5200, 4100, 4300, 6100, 8200, 5600] },
    { "name": "Android App", "values": [1800, 900, 500, 1100, 3300, 3700, 4800, 3900, 4000, 5600, 7600, 5100] }
  ]
}
</script>
</ac-chart>

## 散布圖：資料量與查詢延遲（資料放在外部 JSON）

<ac-chart src="./data/query-latency.json" height="320"></ac-chart>

## 橫條：常見基礎映像的大小

標籤很長、類別很多時用 `"horizontal": true`。屬性 `title` 會蓋過 JSON 的 title。

<ac-chart title="常見 Docker 基礎映像大小（解壓後）">
<script type="application/json">
{
  "type": "bar",
  "horizontal": true,
  "x": { "label": "映像" },
  "y": { "label": "大小", "unit": "MB" },
  "labels": ["node:22", "python:3.12", "node:22-alpine", "python:3.12-slim", "ubuntu:24.04", "debian:bookworm-slim", "alpine:3.20", "gcr.io/distroless/static"],
  "series": [
    { "name": "映像大小", "values": [1100, 1020, 155, 130, 78, 75, 7.8, 2] }
  ],
  "note": "約略值，依版本與 CPU 架構不同。多階段建置把編譯好的 Go 二進位放進 `distroless/static`，整個映像可以只有十幾 MB。"
}
</script>
</ac-chart>

## 分組橫條

<ac-chart>
<script type="application/json">
{
  "type": "bar",
  "horizontal": true,
  "title": "建置時間：有沒有善用 Docker 層快取",
  "y": { "label": "建置時間", "unit": "秒" },
  "labels": ["只改了程式碼", "改了相依套件清單", "換了基礎映像"],
  "series": [
    { "name": "COPY . 放在最前面", "values": [148, 152, 171] },
    { "name": "先 COPY 相依清單再 COPY 程式碼", "values": [9, 139, 168] }
  ]
}
</script>
</ac-chart>
