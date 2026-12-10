### `<ac-filetree>` 檔案樹

**用途**：呈現專案結構，並讓讀者點檔名看檔案內容（寬時左樹右檔、窄時上下）。

| 屬性 | 必填 | 說明 |
|---|---|---|
| `title` | | 檔案樹的無障礙名稱 |
| `open` | | 一開始顯示哪個檔案（路徑）；預設是第一個標了 `*` 的檔案，否則第一個有內容的檔案 |

內容：第一個是 ` ```tree ` 區塊，之後每個帶 `title="路徑"` 的程式碼區塊就是那個檔案的內容。

````markdown
<ac-filetree>

```tree
flask-demo/
  app.py            # 服務本體
  *Dockerfile       # 建置映像的步驟
  tests/
    test_health.py
```

```dockerfile title="flask-demo/Dockerfile"
FROM python:3.12-slim
COPY . /app
CMD ["python", "/app/app.py"]
```

</ac-filetree>
````

**tree 語法**：用縮排表示層級（每層同樣的空白數）；資料夾以 `/` 結尾；`*` 開頭標成「重點」；` # ` 之後是註解。
也可以直接貼 `tree` 指令的輸出（`├──`、`└──`）。
**路徑對應**：程式碼區塊的 `title` 寫完整路徑（`flask-demo/Dockerfile`）；檔名在樹裡唯一時也可以只寫結尾（`Dockerfile`）。

**常見錯誤**
- 程式碼區塊沒有 `title`，或 `title` 在樹裡找不到：check 會警告，這個區塊會顯示在檔案樹下方。
- 檔案很多時只放關鍵檔案的內容；其他檔案在樹裡列出即可（沒有內容的檔名顯示成灰色）。
