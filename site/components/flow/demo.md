# ac-flow 時序圖

一條生命線一個角色、一列一則訊息。按「下一步」或「播放」逐步看（封包點會沿線移動），也可以直接點任一則訊息；
聚焦圖後可用 <kbd>←</kbd> <kbd>→</kbd> 切換、<kbd>空白鍵</kbd> 播放／暫停。

## TCP 三向交握，再送 HTTP 請求

<ac-flow title="從 SYN 到 200 OK" interval="2400">
<script type="application/json">
{
  "actors": [
    { "id": "c", "label": "用戶端" },
    { "id": "s", "label": "伺服器" }
  ],
  "messages": [
    { "from": "c", "to": "s", "label": "SYN seq=100", "note": "用戶端想建立連線，隨機挑一個起始序號 `100`。" },
    { "from": "s", "to": "c", "label": "SYN-ACK seq=300 ack=101", "kind": "res", "note": "伺服器同意，報上自己的起始序號 `300`；`ack=101` 的意思是「100 收到了，下一個請給我 101」。" },
    { "from": "c", "to": "s", "label": "ACK ack=301", "note": "三向交握完成，雙方都進入 **ESTABLISHED**。到這裡已經花了 1.5 個來回（RTT）。" },
    { "from": "c", "to": "s", "label": "GET /index.html", "note": "連線建好才開始送 HTTP 請求（HTTPS 還會先做 TLS 握手，這裡省略）。" },
    { "from": "s", "to": "s", "label": "讀檔、組回應", "note": "伺服器內部處理：找到檔案、決定 `Content-Type`、加上快取標頭。" },
    { "from": "s", "to": "c", "label": "200 OK（1.2 KB）", "kind": "res", "note": "回應送回用戶端。標頭有 `Connection: keep-alive` 時，這條連線可以留著給下一個請求用。" },
    { "from": "c", "to": "s", "label": "Keep-Alive：連線先不關", "kind": "note", "note": "下一個請求直接沿用這條連線，省掉再一次三向交握。" }
  ]
}
</script>
</ac-flow>

## DNS 遞迴解析（資料放在 src 檔）

<ac-flow src="./dns.json" title="www.example.com 的 IP 是怎麼查到的">
</ac-flow>

## 登入失敗（含錯誤訊息與內部處理）

<ac-flow title="POST /login 回 401">
<script type="application/json">
{
  "actors": [
    { "id": "web", "label": "瀏覽器" },
    { "id": "api", "label": "API 伺服器" },
    { "id": "db", "label": "資料庫" }
  ],
  "messages": [
    { "from": "web", "to": "api", "label": "POST /login", "note": "帳號密碼放在請求主體，走 HTTPS。" },
    { "from": "api", "to": "db", "label": "SELECT 使用者", "note": "用 email 查出使用者與**密碼雜湊**（資料庫從不存明碼）。" },
    { "from": "db", "to": "api", "label": "1 筆資料", "kind": "res" },
    { "from": "api", "to": "api", "label": "比對雜湊", "note": "把送來的密碼用同樣的演算法（例如 `bcrypt`）算一次，和存的雜湊比對。" },
    { "from": "api", "to": "web", "label": "401 Unauthorized", "kind": "err", "note": "密碼不符。錯誤訊息只說「帳號或密碼錯誤」，不要透露是哪一個錯，免得被拿來猜帳號。" },
    { "from": "web", "to": "api", "label": "連錯 5 次鎖 15 分鐘", "kind": "note", "note": "伺服器端要限制嘗試次數，擋掉暴力破解。" }
  ]
}
</script>
</ac-flow>
