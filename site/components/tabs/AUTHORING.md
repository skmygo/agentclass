### `<ac-tabs>` ＋ `<ac-tab>` 內容分頁

**用途**：同一件事在不同環境有不同做法（macOS／Ubuntu／Windows、npm／pnpm、GUI／CLI）。讀者只需要看其中一個。
只有程式碼不同時用 `<ac-code>` 的分頁；分頁裡有說明文字、清單、多個程式碼區塊時用 `<ac-tabs>`。

| 元素 | 屬性 | 說明 |
|---|---|---|
| `<ac-tabs>` | `group` | 選填。同 `group` 的分頁（整個網站）一起切換並記住讀者的選擇，例如 `group="os"`。只能用英數字、`-`、`_` |
| `<ac-tabs>` | `label` | 選填。分頁列的無障礙名稱 |
| `<ac-tab>` | `label` | **必填**。分頁名稱（行內 Markdown），12 字以內 |

````markdown
<ac-tabs group="os">
<ac-tab label="macOS">

用 Homebrew 安裝：

```bash
brew install --cask docker
```

</ac-tab>
<ac-tab label="Ubuntu">

用官方 apt 套件庫安裝 Docker Engine。

</ac-tab>
</ac-tabs>
````

同一個 `group` 裡各組分頁的 `label` 要**完全一樣**（`macOS` 與 `MacOS` 會被當成不同分頁），切換才會同步。
沒有 JS 時所有分頁依序顯示，前面標上分頁名稱。

**常見錯誤**
- `<ac-tab>` 一定要直接放在 `<ac-tabs>` 裡；`<ac-tabs>` 裡、`<ac-tab>` 以外的內容不會顯示（check 會警告）。
- 每個 `<ac-tab>` 的開始、結束標籤各自一行，內容前後空一行。
- 只有一個分頁就不要用分頁。
