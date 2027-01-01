# 教材製作手冊（AUTHORING）

> 給**寫教材的 AI 作者**看的規格與準則。這份手冊會放進許願工作室的 system prompt。
> 規則是硬性的（`npm run check` 會擋）；準則是品質要求（審稿會看）。範例都可以直接複製。
> 這個檔案由 `npm run docs` 從 `docs/authoring/*.md` 與 `site/components/*/AUTHORING.md` 組成，**不要直接改 docs/AUTHORING.md**。

## 1. 你在做什麼

「AI 互動教室」是純靜態的資訊技術課程網站（Cloudflare Pages）。每個單元是一頁 Markdown，裡面可以放
**互動元件**（`<ac-*>` 自訂元素）與**單元專屬的 widget**（你自己寫的 JS 模組）。沒有後端、沒有帳號；
學習進度與作答存在讀者瀏覽器的 localStorage。

你的產出是 `content/courses/<course-id>/` 底下的檔案。完成的標準：

1. `npm run check -- --course <id>` 沒有 error（warning 也盡量清掉）。
2. 指令與輸出全部來自**真機實跑紀錄**（`runs/*.json`），不是憑記憶寫的。
3. 每個單元至少有一個要讀者下判斷的互動，而不只是文字；內容只教概念與判斷（見第 7 節）。
4. 單元結尾有小測驗。不放「動手練習」「帶走的幾件事」這類讀者不能在頁面上操作、看不到結果的章節。
5. `NOTES.md` 記下之後接手的人需要知道的事。

## 2. 檔案結構

```text
content/
  site.yaml                         網站設定、分類清單與課程系列（通常不用動）
  redirects.yaml                    舊網址轉址（通常不用動）
  courses/<course-id>/
    course.yaml                     課程中繼資料與章節
    NOTES.md                        製作筆記（不發布）
    units/<unit-id>/
      unit.md                       單元內容：frontmatter ＋ Markdown ＋ 元件
      assets/                       圖片、下載檔、資料檔（照原樣發布）
      runs/<name>.json              真機實跑紀錄（agentclass.run/1）
      widgets/<name>.js             這個單元專屬的互動（ES module）
```

- **id 規則**：課程、章節、單元的 id 只能用小寫英數與 `-`（`docker-basics`、`ch2`、`port-mapping`）。
  **一經發布不改名**（網址是 `/c/<course-id>/<unit-id>/`）。
- 單元目錄裡除了 `unit.md`、`NOTES.md`、以 `.` 開頭的檔案，其他檔案都會照原樣發布到單元網址底下。
- 單檔不得超過 25 MB；整站檔案數上限 20000。大檔（影片）不要放進 repo，影片用 YouTube（`video` 欄位）。

### 2.1 course.yaml

```yaml
title: Docker 入門：從映像到容器        # 必填
summary: 用真機實跑看懂映像分層、容器生命週期與資料保存。   # 必填，一兩句，會出現在卡片與搜尋
category: containers                  # 必填，site.yaml 的分類 id：start programming linux networking database containers git devops cloud security ai
tags: [docker, 容器, 映像]             # 選填，字串陣列（搜尋與課程頁標籤）
level: 入門                           # 選填：入門｜基礎｜進階｜專家
status: draft                         # 必填：draft（只在預覽出現）｜published（正式站）
updated: 2026-12-10                   # 建議填，YYYY-MM-DD，首頁「最新課程」依此排序
featured: false                       # 選填，true 會出現在首頁「精選課程」（site.yaml 有 featured 清單時以清單為準）
legacy: false                         # 選填，舊版課程搬遷過來的標記
description: |                        # 選填，課程頁上方的較長介紹（Markdown）
  這門課適合……
chapters:                             # 必填，至少一章（draft 課可以先只有課綱，見下方）
  - id: images                        # 章節 id（選填，預設 ch1、ch2…）
    title: 映像是什麼                  # 必填
    summary: 從 docker pull 看映像分層  # 選填
    units: [what-is-image, layers]    # 必填，依序列出單元 id（units/<id>/ 必須存在）
```

沒有列在任何章節的單元目錄**不會被建置**（check 會給 warning）。

- **課程系列**不寫在 course.yaml，寫在 `site.yaml` 的 `series`：`- {id, name, courses: [課程 id…]}`，`courses` 的順序就是第幾門，一門課只能屬於一個系列。
  首頁把同系列的課合成一張系列卡，課程頁顯示第幾門，最後一個單元接到同系列的下一門；門數與下一門只算這次建置有輸出的課（正式站不含草稿）。
- **還沒寫的單元不要先建佔位檔**（「製作中」之類）：正文少於 400 字元的單元，published 課是 error、draft 課是 warning（`unit-placeholder`）。
- 剛開始規劃的課可以**只有課綱**：`status: draft`、`chapters` 只寫 `title`／`summary`（`units` 省略或空陣列），甚至 `chapters: []`。
  預覽的課程頁會顯示「規劃中」與章節摘要；課程目錄下有 `PLAN.md` 就一併顯示（不發布到正式站）。單元寫好再加進 `units`。
- 草稿課內單元互相連結、連到自己的 `assets/` 都沒問題；只有**從別的課**連到草稿課才會有 `link-draft` 警告。

### 2.2 unit.md 的 frontmatter

```markdown
---
title: 映像分層與快取                  # 必填
summary: 一個 Dockerfile 指令一層，改哪一行就從哪一層開始重建。   # 建議填（一句話）
duration: 15                          # 建議填，預估分鐘數（正數）
objectives:                           # 建議填，2–4 條「讀完你會……」，可用行內 Markdown
  - 說出映像層與 Dockerfile 指令的對應
  - 會用 `docker history` 看每一層的大小
prereqs:                              # 選填，先備知識
  - 會用 `docker run` 跑一個容器
video: dQw4w9WgXcQ                    # 選填，YouTube 影片 id 或網址（讀者按下才載入）
legacy_lab:                           # 選填，舊課的「實驗場」：molab 開啟 notebook（搬遷舊課才用）
  path: content/mlops/mlflow-tracking/mlflow-tracking_ext.py   # tag legacy-2026-12-10 裡的路徑
  kind: external                      # browser（舊版右欄在瀏覽器執行）｜external（舊版就導到 molab）
  note: 需要可用的 OpenAI 相容端點     # 選填，環境需求（行內 Markdown）
legacy_assets: [legacy.css, legacy.js]  # 選填，舊課的樣式與腳本（搬遷舊課才用，見 <ac-legacy>）
---
```

不認得的欄位會有 warning。`title` 由頁面自動顯示成大標，**內文不要再寫 `# 一級標題`**，從 `##` 開始。

## 3. 寫 unit.md

### 3.1 Markdown

一般 Markdown（CommonMark ＋ 表格、任務清單 `- [ ]`、自動連結）。也可以直接寫 HTML。

- **標題**：`##` 是小節（會進「本頁目錄」並有錨點），`###` 是子節。小節標題要能單獨看懂（「為什麼需要 volume」而不是「說明」）。
- **中文排版**：用全形標點（，。：；「」）。中英文之間**不需要**手動加空格（網站會處理）。段落內換行不會變成空白，可以放心折行。
- **強調**：`**粗體**` 用在關鍵詞，一段最多一兩處。
- **表格**：比較性的資訊用表格。手機上表格會在框內橫向捲動，但欄位不要超過 4–5 欄。
- **圖片**：`![說明文字](./assets/topology.png)`，說明文字要描述圖的內容。優先用元件或 SVG，而不是截圖。

### 3.2 程式碼區塊

建置時用 shiki 上色（淺色、深色主題都有），自動加複製按鈕。fence 後面可以加選項：

````markdown
```python title="app.py" {3,5-6} ln
import os

port = int(os.environ.get("PORT", 8000))   # [!note 從環境變數讀設定]

def main():
    print(f"listening on {port}")
```
````

| 選項 | 效果 |
|---|---|
| 語言（第一個字） | `bash` `python` `js` `ts` `go` `rust` `java` `c` `cpp` `sql` `yaml` `json` `toml` `dockerfile` `nginx` `html` `css` `diff` `hcl` `http` `text`… 不支援的語言會以純文字顯示並給 warning |
| `title="檔名"` | 顯示檔名列 |
| `{3,5-6}` | 標亮第 3、5、6 行 |
| `ln` 或 `ln=10` | 顯示行號（從 10 開始） |
| `// [!note 說明]` | 行尾的註解標記：那一行出現編號圓點，點開看說明（註解符號依語言：`#`、`//`、`--`、`<!-- -->`） |
| `// [!code ++]`、`// [!code --]` | 把那一行標成新增／刪除（diff 呈現） |
| `// [!code highlight]`、`// [!code focus]` | 標亮那一行／其他行變淡 |

整段 diff 也可以直接用 ` ```diff `。**終端機指令與輸出不要用程式碼區塊假裝**——用 `<ac-run>` 引用實跑紀錄（見第 5 節）。
程式碼區塊只放「檔案內容」與「讀者要輸入的單一指令」。

### 3.3 連結與資產：一律用相對路徑

網站可能掛在子路徑下（預覽是 `/preview/<id>/`），所以**不能用 `/` 開頭的絕對路徑**（check 會擋）。
單元網址是 `/c/<course>/<unit>/`，相對路徑以它為基準：

| 目標 | 寫法 |
|---|---|
| 同單元的資產 | `./assets/topology.png`、`./runs/build.json` |
| 同一門課的其他單元 | `../other-unit/`（結尾要有 `/`） |
| 同一門課的某一節 | `../other-unit/#錨點` |
| 課程頁 | `../` |
| 其他課程的單元 | `../../other-course/unit-id/` |
| 首頁 | `../../../` |
| 外部網站 | `https://…`（自動開新分頁） |

外部網址只能用在連結（`<a>`／`[文字](網址)`）。**圖片、腳本、樣式、iframe 不能從外部載入**（不外連任何 CDN）；
需要的檔案下載下來放進 `assets/`，並確認授權允許。

### 3.4 元件語法通則

互動元件是 `<ac-名稱 屬性="值">…</ac-名稱>`。規則：

1. **開始與結束標籤各自獨立一行**，前後空一行。內容裡可以有空行（不會像一般 HTML 區塊那樣被切斷）。
2. 單行寫法只適合很短的內容：`<ac-callout type="tip">一句話</ac-callout>`。
3. 元件分兩種內容模型：
   - **Markdown 內容**（callout、tabs、reveal、compare、steps、code、checklist、widget…）：裡面照常寫 Markdown，可以巢狀其他元件。
   - **JSON 資料**（run、terminal、quiz、diagram、flow、chart…）：資料放在 `src="./runs/x.json"` 指向的檔案，
     或元素裡的 `<script type="application/json">…</script>`。**JSON 裡不能有註解、結尾逗號**；
     文字欄位支援行內 Markdown（`` `code` ``、`**粗體**`、`[連結](網址)`），不支援區塊 Markdown。
   - 元件的標題／說明屬性（`title`、`label`、`prompt`、`labels`）也支援行內 Markdown：`` title="用 `git rebase` 整理" `` 的 `git rebase` 會顯示成程式碼。
4. 只能用下面「元件參考」列出的元件與屬性；寫錯名字或屬性 check 會擋。需要的互動不在清單裡 → 寫 `<ac-widget>`。
5. **有狀態的元件要給 `id`**（quiz、checklist…），作答紀錄才不會因為內容調整而錯位。id 在同一頁內唯一。
6. 每個元件在沒有 JS 時都會顯示靜態內容（建置期產生），所以資料要完整、文字要能獨立閱讀。
