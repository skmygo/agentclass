### `<ac-flow>` 時序圖（訊息一來一往）

**何時用**：步驟有**先後順序**、角色之間**來回傳訊息**的過程——TCP 三向交握、HTTP 請求生命週期、DNS 遞迴解析、
OAuth 登入、TLS 握手。靜態的架構關係（誰連誰）改用 `ac-diagram`。

每個角色一條生命線、每則訊息一列。讀者按「下一步」／「播放」逐步看（封包點沿線移動，偏好減少動態時不動畫），
也可以直接點任一則訊息跳到那一步；目前訊息的 `note` 顯示在圖下方。聚焦圖後 ← → 切換、空白鍵播放、Home／End 到頭尾。
角色多、畫面窄時在元件內部橫向捲動，並自動把目前訊息捲進可見範圍。

| 屬性 | 說明 |
|---|---|
| `src` | JSON 資料檔（相對單元目錄，如 `./tcp.json`）。不給就讀內嵌 `<script type="application/json">` |
| `title` | 標題列文字（行內 Markdown）。不給時用資料的 `title`；沒有標題就不顯示標題列 |
| `interval` | 播放時每步毫秒數，預設 2600 |
| `autoplay` | 捲到畫面中時自動播放一次 |

**資料格式**

```json
{
  "actors": [
    { "id": "c", "label": "用戶端" },
    { "id": "s", "label": "伺服器" }
  ],
  "messages": [
    { "from": "c", "to": "s", "label": "SYN seq=100", "note": "說明（行內 Markdown）", "kind": "req" }
  ]
}
```

- `actors[]`：`id` 必填，`label` 是顯示名稱。順序就是由左到右的順序——把互動最多的兩個角色放相鄰。
- `messages[]`：`from`、`label` 必填。`to` 省略或等於 `from` 表示**角色內部處理**（畫成自己指向自己的小迴圈）。
- `kind`：`req`（實線，預設）、`res`（虛線，回應）、`err`（紅色，錯誤／失敗）、`note`（黃色便條，橫跨 `from` 到 `to` 的生命線，不畫箭頭）。
- `note`：這一步的詳細說明，只在下方說明區顯示，可以寫長一點。

**最小範例**

````markdown
<ac-flow title="TCP 三向交握">
<script type="application/json">
{
  "actors": [{ "id": "c", "label": "用戶端" }, { "id": "s", "label": "伺服器" }],
  "messages": [
    { "from": "c", "to": "s", "label": "SYN seq=100", "note": "用戶端想建立連線。" },
    { "from": "s", "to": "c", "label": "SYN-ACK ack=101", "kind": "res" },
    { "from": "c", "to": "s", "label": "ACK", "note": "連線建立。" }
  ]
}
</script>
</ac-flow>
````

**常見錯誤**

- `from`／`to` 寫了 `actors` 裡沒有的 id（建置期檢查會報錯）。
- 把長說明塞進 `label`：`label` 是畫在箭頭上的短字（封包、指令、狀態碼，20 字內），解釋放 `note`。
- 角色超過 5 個：手機上一定要橫向捲動；考慮拆成兩張圖。
- 用 `kind: "res"` 表示錯誤回應——錯誤請用 `err`，讀者才看得出是失敗路徑。
