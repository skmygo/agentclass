### `<ac-compare>` ＋ `<ac-pane>` 並排對照

**用途**：錯誤 vs 正確、舊寫法 vs 新寫法、A 方案 vs B 方案。寬螢幕左右並排、窄螢幕上下排列（不需要 JS）。

| 元素 | 屬性 | 說明 |
|---|---|---|
| `<ac-compare>` | — | 放 2～3 個 `<ac-pane>` |
| `<ac-pane>` | `label` | **必填**。這一欄的標題（行內 Markdown） |
| `<ac-pane>` | `tone` | 選填。`bad`（紅色 ✗）、`good`（綠色 ✓）、`neutral`（預設，無記號） |

````markdown
<ac-compare>
<ac-pane label="每次都重裝套件" tone="bad">

```dockerfile
COPY . .
RUN pip install -r requirements.txt
```

任何檔案改動都讓這層失效。

</ac-pane>
<ac-pane label="善用層快取" tone="good">

```dockerfile
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
```

只有 `requirements.txt` 改了才重裝。

</ac-pane>
</ac-compare>
````

**常見錯誤**
- 兩欄的內容結構要對稱（都是「程式碼＋一句說明」），讀者才比得出差異。
- 超過 3 欄太擠，改用表格或 `<ac-tabs>`。
- `tone` 只表示對錯；兩個做法各有取捨時不要標 `bad`／`good`。
