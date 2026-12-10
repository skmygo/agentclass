---
title: 文字、程式碼與提示
summary: 讓說明更好讀的元件：提示框、程式碼分頁與標註、作業系統分頁、先想再看、對照、術語、檔案樹、動手清單。
duration: 10
objectives:
  - 認識 `ac-callout` 的六種類型與適用情境
  - 用 `ac-code` 做多檔案分頁、標亮重點行、行內註解與 diff
  - 用 `ac-tabs`、`ac-compare`、`ac-reveal`、`ac-term`、`ac-filetree`、`ac-checklist` 組織內容
---

這一頁用「把一個 Flask 服務放進容器」當題材，示範說明型元件。所有元件在沒有 JavaScript 時仍然看得懂。

## 提示框：六種語氣

<ac-callout type="note">

容器（<ac-term def="把程式和它需要的函式庫、設定打包在一起，與主機其他程式隔離執行的單位。容器共用主機的核心，所以比虛擬機輕。">container</ac-term>）
不是虛擬機：它們共用主機的 Linux 核心。滑過、點一下或用 Tab 移到虛線底的詞，就會看到定義。

</ac-callout>

<ac-callout type="tip">

在 Dockerfile 裡先 `COPY requirements.txt` 再 `COPY . .`，改程式碼時就不必重裝套件——快取會從改動的那一層開始失效。

</ac-callout>

<ac-callout type="key" title="這一節的重點">

<ac-term>映像</ac-term>是唯讀的<ac-term>層</ac-term>疊；容器是在映像上加一層可寫層的**執行中實例**。

</ac-callout>

<ac-callout type="warning">

`docker rm` 刪掉容器時，可寫層的資料會一起消失。要保留資料請用 volume。

</ac-callout>

<ac-callout type="danger">

不要把 `.env` 或私鑰 `COPY` 進映像：任何拿到映像的人都能用 `docker history` 與 `docker save` 取出來。

</ac-callout>

<ac-callout type="pitfall">

容器裡的服務綁在 `127.0.0.1` 時，主機用 `-p 8000:8000` 也連不到——容器內的 127.0.0.1 是容器自己。要綁 `0.0.0.0`。

</ac-callout>

## 程式碼：分頁、重點行、行內註解

<ac-code group="stack">

```python title="app.py" {5-6} ln
from flask import Flask

app = Flask(__name__)

@app.get("/health")
def health():
    return {"status": "ok"}  # [!note 回傳 dict，Flask 會自動轉成 JSON]

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8000)  # [!note 綁 0.0.0.0 才能從容器外連進來]
```

```dockerfile title="Dockerfile"
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt  # [!note 這一層會被快取]
COPY . .
EXPOSE 8000
CMD ["python", "app.py"]
```

```text title="requirements.txt"
flask==3.1.0
```

</ac-code>

改版時用 diff 呈現差異（` ```diff ` 或在行尾加 `[!code ++]`／`[!code --]`）：

<ac-code>

```dockerfile title="Dockerfile（改用非 root 使用者）"
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN useradd --create-home appuser  # [!code ++]
USER appuser  # [!code ++]
EXPOSE 8000
CMD ["python", "app.py"]
```

</ac-code>

## 分頁：不同作業系統

<ac-tabs group="os">
<ac-tab label="macOS">

用 Homebrew 安裝 Docker Desktop：

```bash
brew install --cask docker
```

</ac-tab>
<ac-tab label="Ubuntu">

用官方的 apt 套件庫安裝 Docker Engine：

```bash
sudo apt-get install docker-ce docker-ce-cli containerd.io
```

</ac-tab>
<ac-tab label="Windows">

安裝 Docker Desktop，並在設定中啟用 WSL 2 後端。

</ac-tab>
</ac-tabs>

同一頁 `group` 相同的分頁會一起切換，並記住讀者的選擇：

<ac-tabs group="os">
<ac-tab label="macOS">

設定檔在 `~/.docker/config.json`。

</ac-tab>
<ac-tab label="Ubuntu">

設定檔在 `~/.docker/config.json`，daemon 設定在 `/etc/docker/daemon.json`。

</ac-tab>
<ac-tab label="Windows">

設定檔在 `%USERPROFILE%\.docker\config.json`。

</ac-tab>
</ac-tabs>

## 對照：錯誤與正確

<ac-compare>
<ac-pane label="先 `COPY . .`：每次都重裝套件" tone="bad">

```dockerfile
COPY . .
RUN pip install -r requirements.txt
```

任何一個檔案改動都讓 `COPY . .` 這層失效，後面的 `pip install` 跟著重跑。

</ac-pane>
<ac-pane label="先 `COPY requirements.txt`：善用層快取" tone="good">

```dockerfile
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
```

只有 `requirements.txt` 改了才重裝套件；平常改程式碼只重做最後一層。

</ac-pane>
</ac-compare>

## 先想再看

<ac-reveal prompt="容器裡的程式寫入 `/app/data.db`，容器刪掉後再用同一個映像跑起來，資料還在嗎？">

不在。寫入發生在容器的**可寫層**，`docker rm` 會把這一層一起刪掉；新容器從映像重新開始。
要保留資料，把目錄掛成 volume：`docker run -v appdata:/app ...`。

</ac-reveal>

## 檔案樹

<ac-filetree>

```tree
flask-demo/
  app.py            # 服務本體
  requirements.txt  # 相依套件
  *Dockerfile       # 建置映像的步驟
  .dockerignore     # 不要送進建置環境的檔案
  tests/
    test_health.py
```

```text title="flask-demo/.dockerignore"
__pycache__/
.venv/
.env
.git/
```

```dockerfile title="flask-demo/Dockerfile"
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
CMD ["python", "app.py"]
```

```python title="flask-demo/tests/test_health.py"
from app import app

def test_health():
    res = app.test_client().get("/health")
    assert res.json == {"status": "ok"}
```

</ac-filetree>

## 動手清單

<ac-checklist id="showcase-docker-checklist" title="在自己的機器上做一次">

- [ ] 建立 `flask-demo/` 目錄，放進上面的 `app.py`、`requirements.txt`、`Dockerfile`
- [ ] 執行 `docker build -t flask-demo .`，看到最後一行 `naming to docker.io/library/flask-demo`
- [ ] 執行 `docker run --rm -p 8000:8000 flask-demo`
- [ ] 另開終端機執行 `curl localhost:8000/health`，應該看到 `{"status":"ok"}`

</ac-checklist>

## 名詞解釋

上面「重點」提示框裡的「映像」與「層」沒有寫 `def`，定義來自這張詞彙表：

<ac-glossary>

- **映像（image）**：建置好的唯讀檔案系統加上啟動設定，是建立容器的範本。用 `docker build` 產生、`docker pull` 下載。
- **層（layer）**：Dockerfile 每一個會改動檔案系統的指令產生一層；沒有改動的層可以直接沿用快取。
- **可寫層（writable layer）**：容器啟動時疊在映像最上面的一層，容器裡的寫入都落在這裡，`docker rm` 時一起刪除。

</ac-glossary>
