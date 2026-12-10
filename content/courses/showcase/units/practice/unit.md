---
title: 練習與自訂互動
summary: 測驗、可編輯的即時預覽、預錄多組輸入的 SQL 範例，以及兩個單元專屬 widget。
duration: 15
objectives:
  - 用 `ac-quiz` 出單選、多選、填空、排序、配對題
  - 用 `ac-playground` 讓讀者改 HTML／CSS／JS，或切換預錄的實跑結果
  - 用 `ac-widget` 掛上單元專屬的互動（TCP 交握動畫、子網路計算器）
---

## 自訂 widget：TCP 連線的一生

元件庫沒有的互動，就在單元目錄寫一支 `widgets/*.js`。這支 widget 逐步畫出三向交握、傳資料與四次揮手，
每一步顯示封包的旗標、序號與兩端的 TCP 狀態。可以改用戶端的初始序號，或模擬 SYN+ACK 遺失看重送。

<ac-widget src="./widgets/tcp-handshake.js" title="TCP 三向交握與四次揮手" height="420">

（沒有 JavaScript 時的說明）用戶端送 SYN（seq=x）→ 伺服器回 SYN+ACK（seq=y, ack=x+1）→ 用戶端回 ACK（ack=y+1），
連線建立。關閉時雙方各送一次 FIN、各回一次 ACK，主動關閉的一方停在 TIME_WAIT。

</ac-widget>

## 自訂 widget：子網路計算器

輸入 IP 位址與前綴長度，位元圖會標出網路位元與主機位元；也可以把網段再切成更小的子網路。

<ac-widget src="./widgets/subnet.js" title="子網路計算器" data-ip="192.168.10.37" data-prefix="26">

（沒有 JavaScript 時的說明）192.168.10.37/26：網路位址 192.168.10.0，廣播位址 192.168.10.63，
可用主機 192.168.10.1 – 192.168.10.62，共 62 台。

</ac-widget>

## 即時預覽：改 CSS 看效果

改左邊的程式碼，右邊會即時更新；`console.log` 的輸出出現在下方。

<ac-playground title="Flexbox 置中：`justify-content` 與 `align-items`" height="220">

```html
<div class="box">
  <button id="btn">按我</button>
</div>
```

```css
.box {
  display: flex;
  justify-content: center;  /* 水平置中 */
  align-items: center;      /* 垂直置中 */
  height: 160px;
  border: 2px dashed #8a8f97;
  font-family: system-ui, sans-serif;
}
```

```js
let n = 0;
document.getElementById('btn').addEventListener('click', () => {
  n += 1;
  console.log(`按了 ${n} 次`);
});
```

</ac-playground>

## 預錄多組輸入：四種 JOIN

其他語言沒辦法在瀏覽器裡執行，就**預先在容器裡跑好每一組參數**，讓讀者切換看結果。
下面每個結果都是 SQLite 在 `python:3.12-slim` 裡實際執行的輸出。

<ac-playground mode="cases" src="./runs/sql-join.json" title="users 與 orders 的 JOIN">

```python title="join.py"
kind = "{{kind}}"
sql = {
    "INNER": "SELECT u.name, o.item FROM users u INNER JOIN orders o ON o.user_id = u.id",
    "LEFT":  "SELECT u.name, o.item FROM users u LEFT JOIN orders o ON o.user_id = u.id",
    "RIGHT": "SELECT u.name, o.item FROM users u RIGHT JOIN orders o ON o.user_id = u.id",
    "FULL":  "SELECT u.name, o.item FROM users u FULL JOIN orders o ON o.user_id = u.id",
}[kind]
# users: alice(1)、bob(2)、carol(3)
# orders: keyboard→1、mouse→1、monitor→2、cable→9（沒有這個使用者）
```

<script type="application/json">
{
  "params": [{ "name": "kind", "label": "JOIN 種類", "values": ["INNER", "LEFT", "RIGHT", "FULL"] }],
  "cases": [
    { "when": { "kind": "INNER" }, "step": 1 },
    { "when": { "kind": "LEFT" }, "step": 2 },
    { "when": { "kind": "RIGHT" }, "step": 3 },
    { "when": { "kind": "FULL" }, "step": 4 }
  ]
}
</script>

</ac-playground>

## 小測驗：五種題型

<ac-quiz id="showcase-quiz">
<script type="application/json">
{
  "title": "網路與 SQL 小測驗",
  "questions": [
    {
      "type": "single",
      "q": "三向交握中，伺服器回覆的封包帶有哪些旗標？",
      "options": ["`SYN`", "`SYN` 與 `ACK`", "`ACK`", "`FIN` 與 `ACK`"],
      "answer": 1,
      "explain": "伺服器同時確認用戶端的 SYN（ACK）並送出自己的初始序號（SYN）。"
    },
    {
      "type": "multi",
      "q": "對 `users LEFT JOIN orders`，下列哪些敘述正確？",
      "options": ["每個 user 至少出現一次", "沒有對應 user 的訂單也會出現", "沒有訂單的 user，item 欄是 NULL", "結果列數一定等於 users 的列數"],
      "answer": [0, 2],
      "explain": "LEFT JOIN 保留左表每一列；右表沒對到時補 NULL。一個 user 有多筆訂單時會出現多次，所以列數可能比左表多。"
    },
    {
      "type": "fill",
      "q": "192.168.10.37/26 的網路位址是 ___，可用主機有 ___ 台。",
      "answers": [["192.168.10.0"], ["62"]],
      "explain": "/26 的遮罩是 255.255.255.192，區塊大小 64；37 落在 0–63 這一塊，扣掉網路與廣播位址剩 62 台。"
    },
    {
      "type": "order",
      "q": "把 TCP 關閉連線時，主動關閉方經歷的狀態依序排好：",
      "items": ["ESTABLISHED", "FIN_WAIT_1", "FIN_WAIT_2", "TIME_WAIT", "CLOSED"],
      "explain": "送出 FIN 進入 FIN_WAIT_1；收到對方 ACK 進入 FIN_WAIT_2；收到對方 FIN 並回 ACK 後進入 TIME_WAIT，等待 2MSL 後關閉。"
    },
    {
      "type": "match",
      "q": "把指令和用途配對：",
      "pairs": [["`ss -tlnp`", "列出正在監聽的 TCP 埠"], ["`dig example.com`", "查詢 DNS 紀錄"], ["`ip route`", "看路由表"], ["`curl -I`", "只看 HTTP 回應標頭"]],
      "explain": "這四個是網路除錯最常用的起手式。"
    }
  ]
}
</script>
</ac-quiz>

## 錯誤邊界

widget 載入或執行失敗時，只有那一塊顯示錯誤，頁面其他部分照常運作。預覽建置裡錯誤也會回報給工作室。
下面這支 widget 故意在 `mount` 時丟出錯誤：

<div data-expect-error>

<ac-widget src="./widgets/broken.js" title="故意壞掉的 widget">

這裡本來是一個互動元件；它壞掉時，讀者仍然看得到這段說明。

</ac-widget>

</div>
