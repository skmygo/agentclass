### `<ac-checklist>` 動手清單

**用途**：讀者在自己的機器上照著做的步驟。勾選狀態記在讀者的瀏覽器，有進度條與「重來」按鈕。

| 屬性 | 必填 | 說明 |
|---|---|---|
| `id` | 建議 | 狀態的鍵；同頁有多個清單或內容會改版時一定要給（例如 `id="docker-first-run"`） |
| `title` | | 標題（行內 Markdown），預設「動手清單」 |

內容是 Markdown 任務清單，每一項 `- [ ] …`：

```markdown
<ac-checklist id="flask-docker" title="在自己的機器上做一次">

- [ ] 執行 `docker build -t flask-demo .`，最後一行應該是 `naming to docker.io/library/flask-demo`
- [ ] 執行 `docker run --rm -p 8000:8000 flask-demo`
- [ ] 另開終端機執行 `curl localhost:8000/health`，應該看到 `{"status":"ok"}`

</ac-checklist>
```

**寫好每一項**：一項只做一件事，並寫出「做完應該看到什麼」，讓讀者能自己驗證。3～7 項為宜。

**常見錯誤**
- 清單項目不是 `- [ ]` 開頭（例如寫成 `1.`）會被 check 擋下。
- 改了項目順序或增刪項目，讀者已存的勾選會錯位；大改時換一個 `id`。
