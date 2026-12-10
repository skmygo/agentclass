# 換機／在別台電腦接手 agentclass

> **這個 repo 是公開的**（molab 直讀 GitHub main）。本檔與 repo 裡任何檔案都不能放金鑰、token、內網 IP、帳密；
> 那些東西的位置寫在這裡，內容放私人的地方。

## 結論先講

- **部署不依賴 homelab**：網站是純靜態，`scripts/build.sh` 組出 `dist/`，`wrangler pages deploy` 直傳
  Cloudflare Pages（project `agentclass`，網域 `class.itsmygo.uk`）。任何電腦登入同一個 Cloudflare 帳號就能部署。
- **Pages 沒連 GitHub**：push 不會觸發部署，deploy 一律手動跑。反過來，molab 課改完**一定要 push**（molab 讀 main）。
- **上線後有 5 堂課依賴 homelab**（見「執行期依賴」），homelab 停機時網站照常、只有那 5 堂的 LLM 呼叫會失敗。

## 目前的工作副本與部署方式（2026-12-10 實測）

- **唯一的工作副本**在公司共用主機 chtti-gpu 的 `~/work/agentclass`。acer 上的舊副本不再保留（不要再從那台改或部署）；
  修改與部署一律從這份做，其他電腦要接手就照下面「新電腦步驟」重新 clone。
- **部署憑證**：這台 `npx wrangler login` 的 OAuth 登入（存在 `~/.config/.wrangler/config/default.toml`，
  會自動 refresh）。`npx wrangler whoami` 列得出帳號、scope 含 `pages (write)` 就能部署，不必設環境變數。
- **登入失效時**：在這台重跑 `npx wrangler login`（沒有桌面，要先開 `ssh -L 8976:localhost:8976` 轉發，見下面第 2 步）；
  或改用 API token 環境變數 `CLOUDFLARE_API_TOKEN`＋`CLOUDFLARE_ACCOUNT_ID`。chtti-gpu 上這兩個值放在 repo 外的
  `~/.config/agentclass/cloudflare.env`（600），用 `(set -a; . ~/.config/agentclass/cloudflare.env; set +a; npx wrangler …)` 載入；
  正本在私人 repo 的 homelab-infra skill（`references/infra.md`）。絕不寫進這個 repo。
- **上傳的只有 `dist/`**：`scripts/build.sh` 只從 `content/` 組 `dist/`，`video/` 的 mp4、`ref_data/`、`.venv/`、
  `node_modules/` 都不會進去（部署前 `find dist -name '*.mp4' | wc -l` 應為 0）。

```bash
git fetch && git status -sb                                    # 必須是 main...origin/main、沒有本機修改
bash .claude/skills/make-lesson/scripts/smoke-all.sh --build   # build + 全站冒煙（約 7 分鐘）
git commit … && git push origin main                           # 先 commit 再部署，deployment 的 Source 才會是新 commit
npx wrangler pages deployment list --project-name agentclass --environment production   # 線上 Source 要是 HEAD 的祖先，否則會蓋掉別人的版本
npx wrangler pages deploy dist --project-name=agentclass --branch=main                  # production branch＝main
npx wrangler pages deployment list --project-name agentclass --environment production   # 最新一筆 Source＝HEAD
curl -s https://class.itsmygo.uk/ | grep -c '最後更新'                                   # 線上抽查
```

- **回退**：wrangler 4.x 沒有 rollback 子指令。到 Cloudflare dashboard → Pages → agentclass → Deployments，
  在要回去的那筆 Production deployment 選 Rollback；或 `git checkout <舊 commit>` 重新 build 後再
  `pages deploy … --branch=main`（之後記得切回 main）。

## 新電腦步驟

### 1. 工具與環境

| 工具 | 用途 | 舊機版本（參考） |
|---|---|---|
| git + `gh` | clone／push（GitHub 帳號 `skmygo`） | |
| `uv` | Python 環境；`requires-python >=3.14`，uv 會自己裝 Python | 0.11.7 |
| Node.js + npm | `npx wrangler` 部署、headless Playwright 冒煙 | v24.15.0 |

```bash
git clone https://github.com/skmygo/agentclass.git && cd agentclass
uv sync                              # 依 uv.lock 安裝；marimo 釘 0.23.16，版本一飄 WASM assets 就無法共用
npm install                          # Playwright（冒煙用）
npx playwright install chromium      # 全新 Linux 加 --with-deps
```

### 2. Cloudflare 登入（部署用）

```bash
npx wrangler login                                   # 登入擁有 Pages project「agentclass」的帳號
npx wrangler pages project list | grep agentclass    # 看得到才算成功
```

- 沒桌面的機器：`wrangler login` 授權後會導回 `localhost:8976`，在有瀏覽器的電腦先開
  `ssh -L 8976:localhost:8976 <新機器>` 再登入。
- 或不用 OAuth，改設環境變數 `CLOUDFLARE_API_TOKEN`（權限至少 Account › Cloudflare Pages › Edit）＋ `CLOUDFLARE_ACCOUNT_ID`。
- 舊機的登入存在 `~/.config/.wrangler/`，不用搬，新機器重登即可。

### 3. YouTube 上傳憑證（只有要發影片才需要）

上傳工具與憑證都不在這個 repo：`publish-videos` skill 用的是**私人 marketplace `sk-work-plugins` 的 youtube-upload plugin**
（`upload.py` ＋ 隨附的 OAuth 用戶端與 token）。裝好 plugin，第一次執行會把憑證複製到 `~/.config/youtube-upload/`（chmod 600）。
**永遠不要把憑證放進這個 repo**——token 的 scope 是 `youtube`，拿到的人可以完整管理頻道（包含刪影片）。

```bash
UP="$(python3 .claude/skills/publish-videos/scripts/plan.py uploader)"   # plugin 裡的 upload.py
uv run "$UP" --check-auth    # exit 0＝可用；exit 3＝要重新登入；exit 1＝網路／SSL 暫時錯誤，重跑
```

- refresh token 沒有測試模式的 7 天期限（同意畫面已發佈）；2026-10-02 在 chtti 機器用這條路上傳 mlops 六支。
- token 失效時：`uv run "$UP" --login`（沒桌面加 `--no-browser`，並開 `ssh -L 8090:localhost:8090`，細節見
  youtube-upload skill），**再把新的 token.json 覆蓋回 sk-work-plugins 的 plugin credentials 並 sync**。

### 4. Claude Code 環境

- repo 內的 skill（`make-lesson`、`publish-videos`）與 OpenSpec 指令都在 `.claude/`，跟著 git 走。
- 部署的 API token 備援與 homelab 服務資訊在 user scope 的 homelab plugin（homelab-infra skill），要另外裝
  （chtti-gpu 不裝這個 plugin、也不保留 sk-plugins clone：備援 token 已放在 `~/.config/agentclass/cloudflare.env`，
  其他內容要看就用 `gh api repos/skmygo/sk-plugins/contents/<路徑>` 讀 GitHub）：

  ```bash
  claude plugin marketplace add skmygo/sk-plugins
  claude plugin install homelab@sk-plugins
  ```

- fastmcp4-auth 課示範用的 `banqiao-weather` MCP 註冊在舊機 `~/.claude.json` 的 local scope，不會跟 repo 走；
  要用就重跑 `claude mcp add`（指令與 token 見 homelab-infra skill 的 `mcp.itsmygo.uk` 條目）。

### 5. 驗證後才部署

```bash
git pull                                                         # ⚠️ 先確認是最新 main
bash .claude/skills/make-lesson/scripts/smoke-all.sh --build     # build + 起 server + 全站冒煙
npx wrangler pages deploy dist --project-name=agentclass --branch=main
bash .claude/skills/make-lesson/scripts/smoke-all.sh --base https://agentclass.pages.dev
```

**部署是拿本機 `dist/` 整包覆蓋線上**：在舊的 checkout 上 deploy 會把線上退回舊內容。
目前只有一份工作副本（見上面「目前的工作副本與部署方式」）；換機期間若又有兩份，deploy 前一律先 `git pull`，改完一律 push。

## 只在舊電腦、不在任何 repo 的東西

| 路徑 | 內容 | 要怎麼處理 |
|---|---|---|
| `ref_data/`（約 24 MB，gitignore） | 私人參考教材；`mcp/` 是 `mcp.itsmygo.uk` 的 server 程式正本（含 `.env` token）；`litellm/` 是 gateway 的 config 正本 | **目前沒有任何備份**。換機前用 scp／rsync 搬走，或放進私人 repo；絕不能進這個公開 repo |
| `video/*.mp4`、`video/data/*.mp4` | 原始影片 | 已上傳 YouTube；要留原檔就另存 |
| `~/.config/youtube-upload/` | YouTube 憑證與上傳紀錄 | 正本隨 youtube-upload plugin 發佈（見上面第 3 步），不用搬 |
| `.venv/`、`node_modules/`、`dist/`、`.wrangler/`、`__marimo__/`、`.hypothesis/`、`preview-shots/` | 產物與快取 | 不用搬，重建即可 |

## 執行期依賴（網站上線之後）

- **純瀏覽器課（19 堂）**：在學員瀏覽器內用 Pyodide 執行，不依賴任何伺服器。
- **molab 課（25 堂）**：「在 molab 開啟」連到 `molab.marimo.io/github/skmygo/agentclass/blob/main/...`，
  **repo 必須維持公開**；轉私人，這 25 堂的 molab 連結就會失效。
- **5 堂 LLM 課依賴 homelab**：`litellm-basics`、`litellm-tools`、`qdrant-basics`、`rag-zh`、`rag-mcp-agent`
  寫死了 `https://litellm.itsmygo.uk/v1` 和教學用 virtual key。這個 gateway 跑在 homelab（Dokploy），
  homelab 停機或搬家時，這 5 堂的 LLM 呼叫會失敗。要脫鉤就改這幾課的 `BASE_URL`／`API_KEY`
  （`grep -rn litellm.itsmygo.uk content --exclude-dir=__marimo__`），`litellm-basics` 的 `page_content.py`
  改完要重跑 page-fill，然後 build、deploy、**push**（molab 課讀的是 GitHub 上的版本）。

## 如果連 Cloudflare 帳號也要換

- 新帳號建 Pages project；名稱不是 `agentclass` 的話，要改 `.claude/skills/publish-videos/config.json` 的 `pages_project`、
  CLAUDE.md 與 make-lesson skill 裡的 `--project-name`。
- `class.itsmygo.uk` 要先從舊 project 移除，再加到新 project（`itsmygo.uk` 的 DNS zone 若也在舊帳號，要一起處理）。
- `scripts/build.sh` 的 `ANALYTICS_TOKEN`（Web Analytics，公開值、不是秘密）要換成新帳號的。
