### `<ac-diagram>` 架構圖（節點與連線）

**何時用**：說明「有哪些角色、誰連到誰」的架構或路徑——網頁請求經過的伺服器、微服務與佇列、Git 分支、容器網路。
要表達**時間先後、一來一往的訊息**（TCP 交握、HTTP 往返）改用 `ac-flow`；只有一兩個方塊就用文字或清單。

讀者可以點節點（或 Tab 聚焦後按 Enter）看 `detail` 說明；有 `steps` 時可逐步點亮（其餘變淡）、上一步／下一步／播放，
聚焦圖後 ← → 切換、空白鍵播放。容器窄於 520px 時 `lr` 自動改成 `tb`；再放不下就在元件內部橫向捲動（字不會縮到看不清）。

| 屬性 | 說明 |
|---|---|
| `src` | JSON 資料檔（相對單元目錄，如 `./arch.json`）。不給就讀內嵌 `<script type="application/json">` |
| `title` | 標題列文字（行內 Markdown）。不給時用資料的 `title` |
| `layout` | `lr`（左到右，預設）／`tb`（上到下）／`manual`（用節點 x、y）。會覆寫資料裡的 `layout` |
| `interval` | 播放時每步毫秒數，預設 3200 |
| `autoplay` | 捲到畫面中時自動播放一次（使用者偏好減少動態時不會自動播放） |

**資料格式**

```json
{
  "layout": "lr",
  "nodes": [
    { "id": "client", "label": "瀏覽器", "sub": "Chrome", "kind": "client", "detail": "說明（行內 Markdown）", "x": 0, "y": 0 }
  ],
  "edges": [
    { "from": "client", "to": "dns", "label": "DNS 查詢", "dashed": false, "both": false }
  ],
  "steps": [
    { "title": "查 IP", "text": "說明（行內 Markdown）", "nodes": ["client", "dns"], "edges": ["client->dns"] }
  ]
}
```

- `nodes[]`：`id`、`label` 必填。`sub` 是第二行小字（產品名、版本、IP）。`kind` 決定圖示與顏色：
  `client`（螢幕）、`server`（主機）、`db`（資料庫）、`cache`（閃電）、`queue`（佇列）、`user`（人）、`net`（地球：CDN、負載平衡、閘道）、`box`（無圖示，預設）。
  有 `detail` 的節點右上角有小圓點，可點開說明。`x`、`y` 只在 `manual` 用（格座標，可用小數）。
- `edges[]`：`from`、`to` 必填。`dashed` 畫虛線（非同步、不一定發生）；`both` 兩端都有箭頭（同步呼叫、雙向讀寫）。
  同一對節點的兩條連線（去與回）會自動錯開。
- `steps[]`：`nodes` 是要點亮的節點；`edges` 用 `"from->to"` 指定要點亮的連線（`both` 的連線兩個方向都可寫）。
  只給 `edges` 時，兩端節點自動點亮；只給 `nodes` 時，兩端都被點亮的連線自動點亮。

**最小範例**

````markdown
<ac-diagram title="DNS 查詢">
<script type="application/json">
{
  "nodes": [
    { "id": "pc", "label": "筆電", "kind": "client" },
    { "id": "dns", "label": "DNS 伺服器", "sub": "1.1.1.1", "kind": "server", "detail": "把網域名稱換成 IP。" }
  ],
  "edges": [{ "from": "pc", "to": "dns", "label": "example.com 的 IP？" }]
}
</script>
</ac-diagram>
````

**常見錯誤**

- `edges` 或 `steps` 參照了不存在的節點 id（建置期檢查會報錯）；步驟的連線要寫 `"a->b"`，不是 `"a-b"`。
- 標籤太長：`label` 控制在 8 個中文字內，細節放 `sub` 或 `detail`；連線標籤更短（2～6 字），不然圖會被撐寬、手機上要捲動。
- 一張圖塞超過 8～10 個節點、5 層以上：拆成兩張圖，或用 `steps` 帶讀者一段一段看。
- `manual` 版面忘了給每個節點 `x`、`y`。
- 內嵌 JSON 不能有註解或結尾逗號。
