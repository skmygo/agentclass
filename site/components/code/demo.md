# ac-code：程式碼分頁、標註與換行

## 同一件事的不同寫法（分頁＋同組連動）

下面兩個 `<ac-code group="lang">` 屬於同一組：切換其中一個，另一個也會跟著切，
而且會記住你的選擇（重新整理後還在）。分頁可以用 <kbd>←</kbd> <kbd>→</kbd> 切換。

<ac-code group="lang">

```python title="read_config.py"
import json

with open("config.json", encoding="utf-8") as f:
    config = json.load(f)
print(config["port"])
```

```javascript title="read_config.mjs"
import { readFile } from "node:fs/promises";

const config = JSON.parse(await readFile("config.json", "utf8"));
console.log(config.port);
```

```bash title="read_config.sh"
jq '.port' config.json
```

</ac-code>

寫回設定檔也一樣：

<ac-code group="lang">

```python
config["port"] = 8080
with open("config.json", "w", encoding="utf-8") as f:
    json.dump(config, f, indent=2)
```

```javascript
config.port = 8080;
await writeFile("config.json", JSON.stringify(config, null, 2));
```

```bash
jq '.port = 8080' config.json > config.tmp && mv config.tmp config.json
```

</ac-code>

## 自訂分頁名稱

`labels="Debian／Ubuntu|Fedora／RHEL|macOS"` 覆寫預設的語言名稱。

<ac-code labels="Debian／Ubuntu|Fedora／RHEL|macOS">

```bash
sudo apt update && sudo apt install -y git
```

```bash
sudo dnf install -y git
```

```bash
brew install git
```

</ac-code>

## 單一程式碼區塊：標頭列、行號、重點行、註解圓點

行尾的 `# [!note …]` 會變成編號圓點，點一下（或用 <kbd>Tab</kbd> 移過去）就會顯示說明。

<ac-code>

```nginx title="/etc/nginx/sites-available/app.conf" {4-5} ln
server {
    listen 80;
    server_name app.example.com;  # [!note 這個 server 區塊只回應這個網域]
    location / {
        proxy_pass http://127.0.0.1:3000;  # [!note 把請求轉給本機 3000 埠的應用程式]
        proxy_set_header Host $host;
    }
}
```

</ac-code>

## diff 與長行換行

`wrap` 屬性讓長行預設自動換行（標頭右側的按鈕可以切換）。

<ac-code wrap>

```diff title="Dockerfile"
 FROM python:3.12-slim
-RUN pip install flask
+RUN pip install --no-cache-dir flask==3.1.0 gunicorn==23.0.0  # 鎖定版本、不留下 pip 快取，映像小一點也比較好重現
 COPY . /app
-CMD ["python", "app.py"]
+CMD ["gunicorn", "--bind", "0.0.0.0:8000", "--workers", "2", "app:app"]
```

</ac-code>

## 沒有標題的單一區塊

<ac-code>

```sql
SELECT department, COUNT(*) AS headcount, ROUND(AVG(salary), 0) AS avg_salary FROM employees WHERE hired_at >= '2024-01-01' GROUP BY department ORDER BY headcount DESC;
```

</ac-code>
