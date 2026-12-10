# docker-basics 課綱（PLAN）

> 給接手的 AI 看，不發布。第 1 單元在願望 w2612110009570f9b 完成；第 2～6 單元在願望 w261211005441adce 完成（本檔是那次的規格）。

## 完成狀態（2026-12-11）

六個單元都已完成。實作時相對於下方規格的調整：第 3 單元多了 `widgets/whystop.js`（「容器為什麼停了」診斷練習）；
第 5 單元的 `mounts.js` 分 `basic`／`full` 兩種用法放在單元前後；第 4 單元在 .dockerignore 一節前加了先猜的小測驗 `dockerfile-cache-predict`；
lifecycle-more.json 補錄了第 29–32 步（執行中 restart）。各 widget 的設計細節見 NOTES.md。

## 受眾、先備、目標

- 受眾：會基本 Linux 指令（`ls`、`cat`、`cd`、`curl`）、**完全沒用過 Docker** 的人。
- 讀完整門課：分得清映像與容器；會用 `docker run` 的常用參數；容器出問題知道怎麼查；寫得出快取友善的 Dockerfile；
  知道資料該放 volume 還是 bind mount；能讓多個容器用名字互連。
- 每個單元 15–20 分鐘，結構照第 1 單元：動機 → 第一個畫面就有互動 → 觀念＋互動 → 真機實跑（含故意做錯）→ 常見的坑 → 測驗 → 動手練習 → 小結＋名詞解釋。

## 全課一致的寫法

- 術語：映像（image）、容器（container）、層（layer）、可寫層、主機埠／容器埠、具名 volume、bind mount、自訂網路、內建 DNS。第一次出現給中英文，之後統一。
- 實跑紀錄全部由 `sbx docker --record` 錄製（Docker Engine 29.1.3），**都有簽章**；不手改，說明用 `sbx annotate`。
- 錄製環境造成、讀者電腦上不會出現的差異，放在單元內 `collapsed` 的 `ac-callout type="note"` 說明（第 1 單元有總說明）：
  `-p` 只能寫 `127.0.0.1::80`（主機埠隨機）、自訂網路錄製時加了 `--network-alias`（紀錄顯示讀者會打的指令）、每個容器 4GB／2 核上限、`docker images`／`ps`／`volume ls` 只列本課的東西。
- 有狀態元件 id：`<unit>-quiz`、`<unit>-practice`。

## 章節與單元

### 第一章 basics：映像、容器與 docker run

#### 1. `image-vs-container` 映像與容器到底差在哪（已完成）

#### 2. `docker-run` docker run 的常用參數（18 分）

- 目標：分辨前景與背景（`-d`）；選項要寫在映像名稱前面；`--name` 與名稱衝突；`--rm` 自動清理；`-e` 傳設定；`-p 主機埠:容器埠` 讀得懂、錯了會判斷。
- 實跑（runs/）：`fg.json`（5 步：echo、前景 nginx 6 秒被中止、`-d`、ps、logs）、`order.json`（2 步：`docker run --rm nginx:1.31 -d` → `exec: -d: not found` 127；`nginx -v`）、
  `name.json`（4 步：名稱衝突 125、隨機名稱 `priceless_booth`）、`rm.json`（5）、`env.json`（3）、`ports.json`（5：site `127.0.0.1:32772->80/tcp`、site2 `32773`）、
  `port-busy.json`（2：同容器再開 nginx → `98: Address already in use`）、`wrong-port.json`（3：連 8080 → curl (7)；`ExposedPorts`）。
- 互動：開場 `ac-terminal` fg.json；`ac-reveal`（選項寫在映像後面會怎樣 → order.json）；`widgets/portmap.js` 埠對應圖解（三個容器的 -p、從本機或區網連某個主機埠，逐站看封包到哪、在哪失敗）；
  `widgets/rungen.js` 指令產生器（勾參數組指令、逐段解釋、對得上實跑就顯示真實輸出）當全單元的綜合練習。
- 坑：名稱衝突、選項順序、容器埠寫錯、主機埠衝突（錄製環境無法重現，文字說明並標示）。

#### 3. `lifecycle-debug` 看狀態與除錯（18 分）

- 目標：說出 Created／Running／Paused／Exited 與不存在之間怎麼移動；用 `ps -a`、`logs`、`exec`、`inspect` 找出容器為什麼停了；看結束碼判斷原因（0、1、137）。
- 實跑：`db-exits.json`（9：postgres 沒給密碼 Exited (1) → logs → 補 `-e` 後 Up）、`lifecycle.json`（23 步，容器 web）、`lifecycle-more.json`（28 步，容器 box，其餘組合）、
  `exits.json`（8：alpine 沒前景程式 Exited (0)、`sleep infinity`、OOM：32MB 上限、**沒有任何輸出**、137、`OOMKilled=true`）、`tools.json`（7：exec psql、whoami/hostname、inspect（裁成 21 行）、--format 取欄位、Env 看得到密碼、IP、stats --format）。
- 互動：開場 `ac-terminal` db-exits 1–3；`widgets/lifecycle.js` 生命週期狀態機（按指令看狀態移動、錯誤訊息取自紀錄）；stop 與 kill 的 `ac-compare`；結束碼的除錯流程（`ac-steps` 或 `ac-diagram` steps）；`ac-reveal` 先猜再看。

### 第二章 build-data-network：自己做映像、保存資料、互相連線

#### 4. `dockerfile-cache` Dockerfile 與分層快取（20 分）

- 目標：看懂 Dockerfile 的 FROM／WORKDIR／COPY／RUN／EXPOSE／CMD；讀懂 BuildKit 輸出的 `CACHED`；說出快取失效的規則（某一步變了，它和後面全部重做）；會調整指令順序、用 `.dockerignore` 排除檔案。
- 專案 hello-web（錄製時的實際檔案，見下方附錄）。映像名稱用 `hello-web`（`hello-app` 這個 tag 在錄製主機上被別的願望占用了）。
- 實跑：`bad-order.json`（5：第一次建置、全 CACHED、改 app.py → COPY＋pip 重做、改 README → 一樣重做、history）、
  `good-order.json`（7：換順序重建、改 app.py 只重做 COPY . .、改 README 同、改 requirements → pip 重做、run、logs（有 `.env` 提示與 dev server 警告）、exec 取首頁 第 3 版）、
  `dockerignore.json`（5：映像裡有 `.env`／Dockerfile／README、`cat .env` 印出密碼、加 .dockerignore 重建、只剩 app.py＋requirements.txt、改 README 全 CACHED）、
  `build-error.json`（1：`COPY requirments.txt` → `"/requirments.txt": not found`，指出 Dockerfile:3）。
- 互動：**新 widget `widgets/cache.js`**「改一行，看哪些層要重建」——選 Dockerfile 寫法（直覺／調整順序）與是否有 .dockerignore，選一個改動（app.py、README、requirements、Dockerfile 的 CMD、FROM 版本、什麼都不改），
  先讓讀者猜每一步 CACHED 或重做，再按 `docker build` 揭曉；對得上實跑的情境顯示紀錄裡那幾步的真實輸出與耗時。
  另有 `ac-filetree`（專案）、`ac-compare`（兩種順序）、`ac-chart`（各次建置的實測耗時，取自紀錄的 duration_ms）、`ac-reveal`。

#### 5. `volumes` volume 與 bind mount（20 分）

- 目標：解釋為什麼容器刪了資料就沒了；會用具名 volume 保存資料庫資料；會用 bind mount 把主機資料夾接進容器；分得清兩者在「空目錄」「路徑寫錯」時的不同行為。
- 實跑：`db-lost.json`（7：postgres 沒掛 volume，建表 → stop（--rm）→ 重開 → `relation "notes" does not exist`）、`db-volume.json`（8：掛 `pgdata:/var/lib/postgresql` → 重開後 `Skipping initialization`、資料還在）、
  `pg-old-path.json`（1：舊教學的 `/var/lib/postgresql/data` 在 18 版被拒絕啟動）、`lost.json`（2）、`volume.json`（6）、`bind.json`（6：主機改檔立即生效、容器 root 寫的檔案屬於 UID 0）、
  `empty-mount.json`（7：空資料夾蓋住 → 403；空 volume 先填入映像內容 → 200）、`typo.json`（5：`-v site:` 變成 volume）、`options.json`（3：`:ro` → Read-only file system；`-v ./nope` 自動建立空目錄；`--mount` 不存在的路徑直接報錯）。
- 互動：開場 `ac-terminal` db-lost；`widgets/mounts.js`「資料去哪了」模擬器；`ac-reveal`（空資料夾掛上去首頁會怎樣）；volume vs bind mount 對照表與 `ac-compare`。

#### 6. `networks` 自訂網路（18 分）

- 目標：說出預設 bridge 與自訂網路的差別（有沒有名稱解析）；會建網路、把容器接上、用名字連線；知道容器之間不需要 `-p`；避開 localhost 與只聽 127.0.0.1 的坑。
- 實跑：`default-bridge.json`（4：`Name does not resolve`、用 IP 172.17.0.4 才通）、`custom.json`（11：建 app-net、db 與 app、`PONG`、incr、ping 解析成 172.23.0.2、network inspect、`nameserver 127.0.0.11`、`docker port db` 空的）、
  `isolation.json`（6：other-net 的 stranger 查不到 db（等約 20 秒 `Try again`）、IP 也逾時、`network connect` 後連得到）、`pitfalls.json`（4：localhost refused、db2 只聽 127.0.0.1 → refused、db2 自己連 PONG）。
- 互動：`widgets/netlab.js` 容器網路實驗台；`ac-diagram`（app-net 拓撲，逐步點亮）；`ac-flow`（名稱解析：app → 127.0.0.11 → db 的 IP → 連 6379）；`ac-compare`（容器↔容器 vs 主機↔容器）。
- 結尾：全課總結、下一步（compose 一句話帶過）。

## 附錄：hello-web 專案（第 4 單元錄製時的檔案）

`app.py`（`第 1 版` → bad-order 第 3 步改成 `第 2 版` → good-order 第 2 步改成 `第 3 版`）：

```python
from flask import Flask

app = Flask(__name__)


@app.get("/")
def index():
    return "哈囉，這是 hello-web 第 1 版\n"


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8000)
```

`requirements.txt`：一開始是 `# 網站需要的套件` ＋ `flask>=3.1,<4`；good-order 第 4 步改成 `# 網站需要的套件` ＋ `flask==3.1.3`。

`README.md`：一開始是 `# hello-web`、空行、`一個最小的 Flask 網站，用來練習 Dockerfile 與建置快取。`；bad-order 第 4 步追加 ``執行：`docker run -p 8000:8000 hello-web` ``；
good-order 第 3 步追加 `開發時改完程式，重新建置只需要幾秒。`；dockerignore 第 5 步追加 `## 開發筆記` 一節。

`.env`：`DB_PASSWORD=change-me`

直覺寫法 `Dockerfile`（bad-order）：

```dockerfile
FROM python:3.13-slim
WORKDIR /app
COPY . .
RUN pip install --no-cache-dir -r requirements.txt
EXPOSE 8000
CMD ["python", "app.py"]
```

調整順序 `Dockerfile`（good-order、dockerignore）：

```dockerfile
FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 8000
CMD ["python", "app.py"]
```

`.dockerignore`（dockerignore 第 3 步加入）：

```text
.env
.git
__pycache__/
Dockerfile
.dockerignore
README.md
```

build-error 用的 Dockerfile（另一個目錄，第 3 行打錯字、沒有 EXPOSE）：`FROM python:3.13-slim`／`WORKDIR /app`／`COPY requirments.txt .`／`RUN pip install --no-cache-dir -r requirements.txt`／`COPY . .`／`CMD ["python", "app.py"]`。
