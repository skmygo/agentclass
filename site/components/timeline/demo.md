# ac-timeline 時間軸

寬螢幕橫排、窄螢幕直排；方向鍵在事件之間移動。沒有 JS 時是完整的直排清單。

## 版本演進（橫排、超過三筆可捲動）

<ac-timeline title="HTTP 的版本演進">

<script type="application/json">
{
  "items": [
    { "time": "1991", "title": "HTTP/0.9", "text": "只有 `GET`，回應就是 HTML 本文，沒有標頭。", "color": 8, "tag": "已淘汰" },
    { "time": "1996", "title": "HTTP/1.0", "text": "加入標頭與狀態碼；每個請求一條 TCP 連線。", "color": 1 },
    { "time": "1997", "title": "HTTP/1.1", "text": "`keep-alive` 重用連線、`Host` 標頭必填，讓一台伺服器放多個網站。", "color": 1 },
    { "time": "2015", "title": "HTTP/2", "text": "二進位分框、一條連線多工，解決應用層的隊頭阻塞。", "color": 2, "tag": "現在主流", "highlight": true },
    { "time": "2022", "title": "HTTP/3", "text": "改走 QUIC（UDP），連線建立與 TLS 握手合併，換網路不斷線。", "color": 3 }
  ],
  "note": "年份是規格發布（RFC）的年份。"
}
</script>

</ac-timeline>

## 事件序列（分段、一律直排）

<ac-timeline title="一次部署事故的時間線" layout="vertical">

<script type="application/json">
[
  { "group": "發生", "time": "14:02", "title": "部署 v2.3.1", "text": "CI 綠燈，滾動更新開始。" },
  { "group": "發生", "time": "14:05", "title": "錯誤率升到 12%", "text": "`/api/orders` 回 `502`。", "color": 4, "highlight": true },
  { "group": "處理", "time": "14:09", "title": "回滾到 v2.3.0", "text": "`kubectl rollout undo deployment/api`", "color": 2 },
  { "group": "處理", "time": "14:12", "title": "錯誤率恢復正常" },
  { "group": "事後", "time": "隔天", "title": "事後檢討", "text": "新版少了一個環境變數，readiness probe 沒檢查到。", "tag": "postmortem" }
]
</script>

</ac-timeline>
