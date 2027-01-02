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

## 4. 元件參考

所有元件與允許的屬性（`id`、`class`、`data-*`、`aria-*` 等通用屬性另外都可以用）。這張表由程式從元件定義產生，與 check 的規則一致。

| 元件 | 內容 | 屬性 |
|---|---|---|
| `<ac-legacy>` | 原樣 | — |
| `<ac-callout>` | Markdown | `type` `title` `collapsed` |
| `<ac-code>` | Markdown | `labels` `group` `wrap` |
| `<ac-run>` | JSON | `src` `step` `max-lines` `title` `focus` |
| `<ac-terminal>` | JSON | `src` `speed` `autoplay` `step` `title` `rows` `focus` |
| `<ac-playground>` | Markdown | `mode` `src` `height` `title` `autorun` `max-lines` |
| `<ac-quiz>` | JSON | `src` `title` |
| `<ac-step>` | Markdown（放在 `<ac-steps>` 裡） | `title` `lines` `vars` |
| `<ac-steps>` | Markdown | `title` |
| `<ac-tab>` | Markdown（放在 `<ac-tabs>` 裡） | `label` |
| `<ac-tabs>` | Markdown | `group` `label` |
| `<ac-reveal>` | Markdown | `prompt` `label` |
| `<ac-compare>` | Markdown | — |
| `<ac-pane>` | Markdown（放在 `<ac-compare>` 裡） | `label` `tone` |
| `<ac-checklist>` | Markdown | `title` |
| `<ac-filetree>` | Markdown | `title` `open` |
| `<ac-diagram>` | JSON | `src` `title` `layout` `interval` `autoplay` |
| `<ac-flow>` | JSON | `src` `title` `interval` `autoplay` |
| `<ac-chart>` | JSON | `src` `title` `height` |
| `<ac-timeline>` | JSON | `src` `title` `layout` |
| `<ac-glossary>` | Markdown | `title` |
| `<ac-term>` | 行內 | `def` `ref` |
| `<ac-widget>` | Markdown | `src` `height` `title` `pad` |

### `<ac-callout>` 提示框

**用途**：從正文裡拉出一段需要特別注意的話。一個單元 2～4 個就夠，太多等於沒有重點。

| 屬性 | 必填 | 說明 |
|---|---|---|
| `type` | | `note`（說明，預設）、`tip`（提示）、`key`（重點）、`warning`（注意）、`danger`（危險：會壞資料、外洩、花錢）、`pitfall`（常見的坑） |
| `title` | | 標題（行內 Markdown）；沒給就用類型名稱（「說明」「提示」…） |
| `collapsed` | | 預設收合，按標題展開。用在「延伸閱讀」這類非必讀內容，要給 `title` |

內容照 Markdown 渲染（段落、清單、程式碼區塊、行內 `<ac-term>` 都可以）。

```markdown
<ac-callout type="pitfall" title="容器裡綁 127.0.0.1">

服務綁在 `127.0.0.1` 時，主機用 `-p 8000:8000` 也連不到——容器內的 127.0.0.1 是容器自己。改綁 `0.0.0.0`。

</ac-callout>

<ac-callout type="tip">一句話的提示可以寫成一行。</ac-callout>
```

**選哪一種**：`key` 留給整個單元最重要的一兩句結論；`warning` 是「會出錯」，`danger` 是「會造成損失」；`pitfall` 描述讀者真的會踩的錯，最好附上實跑的錯誤輸出（`<ac-run>`）。

**常見錯誤**
- `type` 拼錯（例如 `warn`、`info`）會被 check 擋下。
- 不要在標題重複類型名稱（`type="tip" title="提示：…"`），標頭已經會顯示圖示與顏色。
- 不要用 callout 包整段教學內容；正文就是正文。

### `<ac-code>` 程式碼分頁、標頭、註解

**用途**：包住一個或多個 Markdown 程式碼區塊。多個 → 分頁（同一件事的不同語言／作業系統／版本）；單個 → 加上檔名／語言標頭列與「複製」按鈕（手機上不顯示語言標籤，標題太長會折行）。註解圓點、換行切換兩者都有。一般程式碼區塊不需要包它（已經有複製按鈕）。

| 屬性 | 說明 |
|---|---|
| `labels` | 分頁名稱，用 `|` 分隔：`labels="Debian／Ubuntu|Fedora|macOS"`。沒給時用 fence 的 `title=`，再沒有就用語言名 |
| `group` | 同頁同 `group` 的 `<ac-code>` 一起切換並記住選擇（只能用英數字、`-`、`_`，例如 `group="lang"`）。連動依「`labels` 或語言」比對，跟檔名無關 |
| `wrap` | 長行預設自動換行（讀者可用標頭按鈕切換） |

fence 寫法（建置期處理，不在 `<ac-code>` 裡也有效）：

- 檔名：```` ```python title="app.py" ````
- 重點行：```` ```js {2,4-5} ````；行號：```` ```js ln ````（從 10 開始：`ln=10`）
- diff：```` ```diff ```` 用 `+`／`-` 開頭，或在行尾寫 `// [!code ++]`、`// [!code --]`
- 行內註解：行尾寫 `# [!note 說明文字]`（依語言用 `//`、`#`、`--`、`<!-- -->`），會變成編號圓點，點開看說明；沒有 JS 時說明直接顯示在行尾

**最小範例**（標籤與 fence 之間要空一行）：

````markdown
<ac-code group="lang">

```python
print("hello")
```

```javascript
console.log("hello");
```

</ac-code>
````

**常見錯誤**
- `<ac-code>` 與 ```` ``` ```` 之間沒有空行 → fence 不會被辨識。
- `labels` 的數量要等於程式碼區塊數。
- 想讓分頁跨區塊連動，各區塊的語言（或 labels）要一致；用不同檔名沒關係。

### `<ac-run>` 真機實跑紀錄

**用途**：顯示「真的在容器裡跑過」的指令與輸出（終端機樣式、靜態）。教指令、設定、除錯時，凡是要給讀者看輸出，一律用實跑紀錄，不要手打輸出。要「播放」的效果改用 `<ac-terminal>`（同一份資料）。

| 屬性 | 必填 | 說明 |
|---|---|---|
| `src` | 二選一 | 實跑紀錄檔，相對單元目錄：`./runs/x.json` |
| （內嵌） | 二選一 | 元素內放 `<script type="application/json">…</script>` |
| `step` | | 只顯示其中幾步，1 起算：`"2"`、`"1,3-4"` |
| `max-lines` | | 每步輸出超過幾行就摺疊（預設 `20`；`0`＝不摺疊） |
| `title` | | 覆寫紀錄裡的 `title`（行內 Markdown） |
| `focus` | | 重點：符合的輸出文字加上醒目底色，第一個重點在顯示時自動橫向捲進可視範圍。一段文字 `focus="Index Cond"`、正規式 `focus="/rows=\d+/"`、多個用 JSON 陣列 `focus='["Seq Scan", "/Rows Removed.*/"]'` |

**資料格式**（`agentclass.run/1`，由錄製工具產生，不要手寫輸出）：
`schema`（固定 `"agentclass.run/1"`）、`id`、`title`、`recorded_at`（ISO 8601 含時區）、`env`（`image`、`image_digest`、`os`、`kernel`、`arch`、`cpus`、`memory`、`tools`；`cpus`／`memory`／`gpu` 等主機規格只留在來源檔，建置輸出與頁面不顯示）、
`steps[]`：`cmd`（字串）、`cwd`、`exit_code`（整數）、`duration_ms`（數字）、`output`（字串，保留 ANSI 色碼）、`chunks`（選填 `[[毫秒, 文字], …]`）、`truncated`（布林）、`timed_out`（選填布林，逾時被中止時為 `true`，顯示「逾時」）、`note`（選填，行內 Markdown，顯示在指令上方）。`env.kind` 是 `docker-sandbox`（預設）或 `docker-host`（在主機上下 docker 指令，`image` 為 `null`）。

錄製：在許願工作室用 `sbx exec … --record`（見第 5 節）；在這個 repo 開發時也可以用 `record-run.mjs`（在拋棄式容器實際執行；`--note` 依序對應每一步）：

```bash
node site/dev/record-run.mjs --image ubuntu:24.04 --out <單元>/runs/etc.json --id etc --title "看 /etc" --cwd /root \
  --note "先確認發行版" --note "列出前幾個項目" -- "cat /etc/os-release" "ls -la --color=always /etc | head"
```

**最小範例**：

```html
<ac-run src="./runs/etc.json"></ac-run>
```

**常見錯誤**
- 可以整個寫在一行（如上）；寫成多行時，開始、結束標籤要各自獨立一行。`</ac-run>` 後面同一行不能有文字。
- `step` 從 **1** 開始；超出步數會被 check 擋下。
- 想要有顏色的 `ls`／`grep` 輸出，錄製時加 `--color=always`（管線裡預設不上色）。
- 不要把輸出貼成 Markdown 程式碼區塊假裝是實跑結果；也不要手改 JSON 的 `output`。
- `focus` 的文字要和輸出一字不差（大小寫、空白）；找不到時 check 會警告。`focus` 是標籤屬性，**不要**寫進 runs JSON（紀錄有簽章）。
  JSON 陣列寫法外層用單引號，正規式裡的反斜線要寫兩次（`"/\\d+ rows/"`）。

### `<ac-terminal>` 終端機回放

**用途**：把一份實跑紀錄「播」出來：指令逐字打出、輸出照真實節奏出現，每一步的 `note` 顯示在終端機下方的說明區。適合有先後順序、要讀者一步一步跟的操作（建專案、部署、除錯流程）。只要靜態對照時用 `<ac-run>`。

| 屬性 | 必填 | 說明 |
|---|---|---|
| `src` ／內嵌 JSON | 擇一 | 實跑紀錄（格式同 `<ac-run>`） |
| `step` | | 只回放其中幾步，1 起算：`"3-5"` |
| `speed` | | 初始速度 `0.5`／`1`（預設）／`2`／`4` |
| `autoplay` | | 捲到畫面中才自動開始（只播一次） |
| `rows` | | 終端機高度行數（4–60，預設 `16`），內容超過會自動捲到底 |
| `title` | | 覆寫紀錄的 `title`（行內 Markdown） |
| `focus` | | 重點標記（寫法同 `<ac-run>`）：回放出現的輸出裡符合的文字加上底色，每一步跑完時第一個重點捲進可視範圍 |

讀者操作：播放／暫停、上一步、下一步（直接完成目前這步）、重來、速度、步驟清單（跳到某步，前面的步驟直接顯示完成）。終端機有焦點時：空白鍵播放／暫停、← →。偏好減少動態效果的讀者會看到整步直接出現。沒有 JS 時顯示與 `<ac-run>` 相同的靜態逐字稿。

**最小範例**：

```html
<ac-terminal src="./runs/chmod.json">
</ac-terminal>
```

**常見錯誤**
- 每一步都寫 `note`（錄製時用 `--note`）：說明區是回放的主要講解位置，沒有 note 只會顯示指令本身。
- 輸出很長（上百行）的步驟不適合回放，改用 `<ac-run max-lines="…">`。
- `rows` 太小（< 8）會讓輸出一直捲動，讀者看不到上下文。

### `<ac-playground>` 可編輯範例

兩種模式：

**`mode="web"`（預設）**：HTML／CSS／JavaScript 可編輯（編輯器有語法上色：沿用建置期的上色結果，讀者改過的那幾行暫時以純文字顯示），右側（窄螢幕在下方）即時預覽，`console.log` 輸出顯示在預覽下方。預覽在 `sandbox="allow-scripts"` 的 iframe 執行（碰不到頁面、不能 `alert()`／存取 localStorage）。讀者的修改會記在瀏覽器，「重設」回到原始程式碼。

| 屬性 | 說明 |
|---|---|
| `title` | 標題（行內 Markdown，預設「動手改改看」） |
| `height` | 預覽高度（像素，預設 `300`） |
| `autorun` | 預設開（停打 0.3 秒自動更新）；`autorun="false"` → 顯示「執行」按鈕（Ctrl＋Enter） |

內容：```` ```html ````、```` ```css ````、```` ```js ```` 各最多一個（可只給其中一兩個；`title=` 會當檔名分頁）。HTML 只寫 `<body>` 裡的內容。

````markdown
<ac-playground title="改改按鈕顏色" height="220">

```html
<button>按我</button>
```

```css
button { background: teal; color: white; }
```

</ac-playground>
````

**`mode="cases"`**：不能在瀏覽器執行的語言（Python、Go、Shell…）。先用 `site/dev/record-run.mjs` 把每組參數**真的跑一次**（一組一步），讀者用按鈕（或下拉選單，選項多或長時自動切換）換參數，看到該步的指令、輸出、結束碼、耗時與環境。程式碼裡的 `{{參數名}}` 會換成目前的值並標亮。

| 屬性 | 說明 |
|---|---|
| `src` | 實跑紀錄 `./runs/x.json`（**建議用屬性**：建置期才讀得到，沒有 JS 時也能列出所有結果；也可寫在 JSON 的 `"record"`） |
| `title` | 標題 |
| `max-lines` | 輸出超過幾行摺疊（預設 20） |

內容＝一個程式碼區塊（原始碼）＋內嵌 JSON：
`params`：`[{ "name": "n", "label": "n", "values": ["5", "25", {"value": "none", "label": "不給參數"}] }]`；
`cases`：`[{ "when": {"n": "5"}, "step": 1 }]`（`step` 是實跑紀錄的第幾步，**從 1 開始**；`when` 的值要出現在 `values` 裡）；可選 `defaults`。

````markdown
<ac-playground mode="cases" src="./runs/fib.json" title="n 變大會多慢？">

```python title="fib.py"
n = int(sys.argv[1])  # python3 fib.py {{n}}
```

<script type="application/json">
{ "params": [{ "name": "n", "values": ["5", "25", "35"] }],
  "cases": [{ "when": {"n": "5"}, "step": 1 }, { "when": {"n": "25"}, "step": 2 }, { "when": {"n": "35"}, "step": 3 }] }
</script>

</ac-playground>
````

**常見錯誤**
- 標籤、fence、`<script>` 之間都要空行。
- `values` 一律寫字串（`"5"` 不是 `5`），`when` 也一樣。
- web 模式的 JS 用 `console.log` 不要用 `alert`（沙盒會擋）。
- cases 的輸出要來自實跑紀錄，不要手寫。

### `<ac-quiz>` 測驗

**用途**：單元結尾或段落中的自我檢查。即時回饋（對／錯＋正確答案＋解說）、上方計分「答對 3／5」、「全部重來」。作答狀態記在讀者的瀏覽器。

**答錯時**：第一次答錯先不給正確答案與解說，只說還不對（多格、排序、配對會說錯了幾個，但不說是哪幾個），讀者可以按「再試一次」或「看答案」。
答對、按了「看答案」、第二次又答錯，才顯示正確答案與 `explain`。只有兩個選項（項目）的題目答錯就等於知道答案了，會直接顯示。計分只看目前的作答對不對，不扣重試。
題目有 `hint` 時，第一次答錯會在「還不對」下面多一句提示（接在錯了幾個的說明後面）；答案亮出來之後就不再顯示，沒有 JavaScript 時也不輸出。

| 屬性 | 說明 |
|---|---|
| `id` | **建議必給**（例如 `id="perm-quiz"`）：作答狀態用它當鍵；沒給 id 時，同頁測驗增減會讓狀態錯位 |
| `src` ／內嵌 JSON | 題目資料：`./quiz.json` 或 `<script type="application/json">` |
| `title` | 覆寫資料裡的 `title`（預設「小測驗」） |

**資料格式**：`{"title": "…", "questions": [ … ]}`。所有文字欄位支援行內 Markdown（`` `code` ``、`**粗體**`、`[連結](…)`）。每題都可以有 `explain`（和正確答案一起顯示，時機見上面「答錯時」）、`hint`（選填，一行，第一次答錯時顯示：把讀者指回該想的那一點或那一節，不給答案，也不要排除到只剩一個）；題目要附一段程式碼、指令輸出或錯誤訊息時放在 `code`（純文字，原樣顯示在題目下方，保留換行與縮排）。

| `type` | 欄位 | 判分 |
|---|---|---|
| `single` | `options: [...]`、`answer: 1` | `answer` 是索引，**從 0 開始** |
| `multi` | `options`、`answer: [0, 2]` | 全對才算對；按「檢查答案」 |

單選、多選的選項在畫面上會固定打亂一次（正解不會老是落在同一格；三個以上選項才打亂）。所以 `explain`、`hint`、題目**不要用字母或「第幾個」指選項**（✗「A 不對」「第二種才對」），要指哪個選項就引它的字（✓「『21』是 FTP」）。寫了字母、「第幾個」，或選項裡有「以上皆是」這類說法的題目，會照你寫的順序顯示；也可以在那一題寫 `"shuffle": false` 明講不要打亂（補這個欄位不算改版）。

| `fill` | `q` 裡用 `___`（三個以上底線）標空格；單格 `answer: ["644", "0644"]`（可接受答案）；多格 `answers: [["126"], ["127"]]`；可選 `case_sensitive: true` | 去頭尾空白、全形轉半形、預設不分大小寫。可接受答案全是數字時，手機跳數字鍵盤 |
| `order` | `items: [...]`（**照正確順序**寫，畫面會打亂） | 讀者用上移／下移按鈕排序（電腦也可以用滑鼠拖曳） |
| `match` | `pairs: [["左", "右"], ...]` | 每個左項選一個右項（右項不能重複） |

**最小範例**：

```html
<ac-quiz id="ssh-port">
<script type="application/json">
{"questions": [
  {"type": "single", "q": "SSH 預設用哪個埠？", "options": ["21", "22", "80"], "answer": 1,
   "hint": "想一想：遠端登入用的是哪一個服務？", "explain": "21 是 FTP、80 是 HTTP。"}
]}
</script>
</ac-quiz>
```

**常見錯誤**
- `answer` 用了 1 起算（第 2 個選項是 `1`）。
- `fill` 的空格數（`___`）與 `answers` 組數不一致。
- `order` 的 `items` 寫成打亂後的順序（要寫正確順序）。
- `explain` 用「A」「第二個」指選項：畫面上的順序和你寫的不一樣，改成引選項的字。
- `hint` 寫出正確選項的原文（`npm run check` 會警告），或放在只有兩個選項的題目上（答錯就直接給答案，提示不會出現）。
- 題目改版後舊的作答紀錄會自動作廢，不必處理（只補 `hint` 不算改版，讀者的作答會留著）。

### `<ac-steps>` ＋ `<ac-step>` 逐步圖解

**用途**：一步一步追蹤程式執行（演算法、遞迴、迴圈），或一個流程的每個階段。每一步亮起對應的程式行、列出當下的變數值（和上一步不同的會標色）。

| 元素 | 屬性 | 說明 |
|---|---|---|
| `<ac-steps>` | `title` | 選填。標題（行內 Markdown） |
| `<ac-step>` | `title` | 建議。步驟名稱 |
| `<ac-step>` | `lines` | 選填。這一步亮起共用程式碼的哪幾行：`"3"`、`"2-4,7"`（1 起算） |
| `<ac-step>` | `vars` | 選填。變數值，`;` 分隔：`"lo=0; hi=6; mid=3"` |

`<ac-steps>` 裡第一個（`<ac-step>` 以外的）程式碼區塊是所有步驟共用的程式碼；每個 `<ac-step>` 的內容是那一步的說明（Markdown）。

````markdown
<ac-steps title="binary_search(nums, 34)">

```python ln
def binary_search(nums, target):
    lo, hi = 0, len(nums) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        ...
```

<ac-step title="初始化" lines="2" vars="target=34; lo=0; hi=6">

搜尋範圍是整個陣列。

</ac-step>

<ac-step title="取中間" lines="3-4" vars="target=34; lo=0; hi=6; mid=3">

`mid = (0 + 6) // 2 = 3`。

</ac-step>

</ac-steps>
````

讀者用「上一步／下一步」、步驟編號或鍵盤 ← → 切換。沒有 JS 時程式碼在上、各步驟依序編號列出（含行號與變數）。

**常見錯誤**
- 至少 2 步；每一步的說明 1～3 句，只講這一步改變了什麼。
- `vars` 每一步都列出**全部**要追蹤的變數（不是只列改變的），標色才會正確。
- 變數值是你推算的，請確認與實際執行一致；可以用 `<ac-run>` 附上真的執行結果。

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

### `<ac-reveal>` 先想再看

**用途**：先丟一個問題讓讀者預測，再揭曉答案。適合「這樣做會發生什麼事？」「為什麼會失敗？」這類需要停下來想的地方。
讀者可以先在輸入框寫下自己的想法（只留在頁面上，不儲存、不上傳），再按「看答案」。

| 屬性 | 必填 | 說明 |
|---|---|---|
| `prompt` | 建議 | 問題（行內 Markdown） |
| `label` | | 按鈕文字（行內 Markdown），預設「看答案」 |

元素內容（Markdown）是答案。

```markdown
<ac-reveal prompt="容器裡的程式寫入 `/app/data.db`，容器刪掉再重跑，資料還在嗎？">

不在。寫入落在容器的可寫層，`docker rm` 時一起刪除。要保留資料請掛 volume：`docker run -v appdata:/app …`。

</ac-reveal>
```

**寫好問題**：問題要能從前文推理出來、答案要短（2～4 句）並說明**為什麼**。答案有實跑結果時，在答案裡放 `<ac-run>`。
沒有 JS 時問題與答案都直接顯示（答案前有「答案」小標）。

### `<ac-compare>` ＋ `<ac-pane>` 並排對照

**用途**：錯誤 vs 正確、舊寫法 vs 新寫法、A 方案 vs B 方案。寬螢幕左右並排、窄螢幕上下排列（不需要 JS）。窗格裡有程式碼或實跑紀錄時，版面寬度不到 40rem（手機、平板直向）就一律上下排列，程式碼貼齊窗格左右緣。這是靜態對照，不算「互動」元件（課程卡的互動數不計入）。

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
- 並排時每欄只有版面的一半寬：窗格裡的程式碼一行不要超過約 40 字元，實跑輸出很寬（`EXPLAIN ANALYZE`、`docker ps`）時不要並排，
  改成上下兩段 `<ac-run>`（各自加 `focus` 標出要比較的那一行），或用 `<ac-tabs>`。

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

### `<ac-diagram>` 架構圖（節點與連線）

**何時用**：說明「有哪些角色、誰連到誰」的架構或路徑——網頁請求經過的伺服器、微服務與佇列、Git 分支、容器網路。
要表達**時間先後、一來一往的訊息**（TCP 交握、HTTP 往返）改用 `ac-flow`；只有一兩個方塊就用文字或清單。

讀者可以點節點（或 Tab 聚焦後按 Enter）看 `detail` 說明；有 `steps` 時可逐步點亮（其餘變淡）、上一步／下一步／播放，
聚焦圖後 ← → 切換、空白鍵播放。容器窄於 520px 時 `lr` 自動改成 `tb`；再放不下就在元件內部橫向捲動（字不會縮到看不清）。

| 屬性 | 說明 |
|---|---|
| `src` | JSON 資料檔（相對單元目錄，如 `./arch.json`）。不給就讀內嵌 `<script type="application/json">` |
| `title` | 標題列文字（行內 Markdown）。不給時用資料的 `title` |
| `layout` | `lr`（左到右，預設）／`tb`（上到下）／`manual`（用節點 x、y）。會覆寫資料裡的 `layout` |
| `interval` | 播放時每步毫秒數，預設 3200 |
| `autoplay` | 捲到畫面中時自動播放一次（使用者偏好減少動態時不會自動播放） |

**資料格式**

```json
{
  "layout": "lr",
  "nodes": [
    { "id": "client", "label": "瀏覽器", "sub": "Chrome", "kind": "client", "detail": "說明（行內 Markdown）", "x": 0, "y": 0 }
  ],
  "edges": [
    { "from": "client", "to": "dns", "label": "DNS 查詢", "dashed": false, "both": false }
  ],
  "steps": [
    { "title": "查 IP", "text": "說明（行內 Markdown）", "nodes": ["client", "dns"], "edges": ["client->dns"] }
  ]
}
```

- `nodes[]`：`id`、`label` 必填。`sub` 是第二行小字（產品名、版本、IP）。`kind` 決定圖示與顏色：
  `client`（螢幕）、`server`（主機）、`db`（資料庫）、`cache`（閃電）、`queue`（佇列）、`user`（人）、`net`（地球：CDN、負載平衡、閘道）、`box`（無圖示，預設）。
  有 `detail` 的節點右上角有小圓點，可點開說明。`x`、`y` 只在 `manual` 用（格座標，可用小數）。
- `edges[]`：`from`、`to` 必填。`dashed` 畫虛線（非同步、不一定發生）；`both` 兩端都有箭頭（同步呼叫、雙向讀寫）。
  同一對節點的兩條連線（去與回）會自動錯開。
- `steps[]`：`nodes` 是要點亮的節點；`edges` 用 `"from->to"` 指定要點亮的連線（`both` 的連線兩個方向都可寫）。
  只給 `edges` 時，兩端節點自動點亮；只給 `nodes` 時，兩端都被點亮的連線自動點亮。

**最小範例**

````markdown
<ac-diagram title="DNS 查詢">
<script type="application/json">
{
  "nodes": [
    { "id": "pc", "label": "筆電", "kind": "client" },
    { "id": "dns", "label": "DNS 伺服器", "sub": "1.1.1.1", "kind": "server", "detail": "把網域名稱換成 IP。" }
  ],
  "edges": [{ "from": "pc", "to": "dns", "label": "example.com 的 IP？" }]
}
</script>
</ac-diagram>
````

**常見錯誤**

- `edges` 或 `steps` 參照了不存在的節點 id（建置期檢查會報錯）；步驟的連線要寫 `"a->b"`，不是 `"a-b"`。
- 標籤太長：`label` 控制在 8 個中文字內，細節放 `sub` 或 `detail`；連線標籤更短（2～6 字），不然圖會被撐寬、手機上要捲動。
- 一張圖塞超過 8～10 個節點、5 層以上：拆成兩張圖，或用 `steps` 帶讀者一段一段看。
- `manual` 版面忘了給每個節點 `x`、`y`。
- 內嵌 JSON 不能有註解或結尾逗號。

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

### `<ac-chart>` 圖表

把一組數字畫成長條、折線、面積或散布圖。讀者滑過（手機點一下）看數值、點圖例切換系列，鍵盤可逐點查看；
沒有 JS 時顯示成資料表。

**何時用**：要讓讀者「看出差異或趨勢」的數據——協定效能比較、延遲分解、隨時間變化、兩個變數的關係。
只有一兩個數字就直接寫在文字裡；要讀精確值的大量數據用表格。

| 圖形 | 用在 |
|---|---|
| `bar` | 類別之間比大小（HTTP/1.1 vs HTTP/2 的載入時間） |
| `bar` ＋ `stacked` | 整體由哪些部分組成（DNS／TCP／TLS／TTFB／下載） |
| `bar` ＋ `horizontal` | 類別名稱很長或類別很多（映像名稱、指令名稱） |
| `line` | 隨時間或順序的變化（快取暖機的命中率） |
| `area` ＋ `stacked` | 隨時間變化的總量與組成（各用戶端的請求量） |
| `scatter` | 兩個數值的關係（資料筆數 vs 查詢延遲） |

#### 屬性

| 屬性 | 說明 |
|---|---|
| `src` | JSON 資料檔，相對單元目錄（`./data/latency.json`）。不給就讀內嵌 `<script type="application/json">` |
| `title` | 圖表標題，會蓋過 JSON 的 `title` |
| `height` | 繪圖高度（px，預設 280；手機上自動略降）。橫條圖的高度依類別數自動決定，給了就當最小值 |
| `id` | 建議給，方便連結 |

#### 資料格式

```json
{
  "type": "bar",
  "title": "圖表標題（行內 Markdown）",
  "x": { "label": "類別軸名稱" },
  "y": { "label": "數值軸名稱", "unit": "ms", "min": 0, "max": 100 },
  "labels": ["類別一", "類別二", "類別三"],
  "series": [
    { "name": "系列 A", "values": [120, 340, null] },
    { "name": "系列 B", "values": [90, 210, 180] }
  ],
  "stacked": false,
  "horizontal": false,
  "note": "資料來源或「示意數據」說明（行內 Markdown，顯示在圖下方）"
}
```

| 欄位 | 說明 |
|---|---|
| `type` | `bar`（預設）／`line`／`area`／`scatter` |
| `labels` | 類別或時間點，順序就是軸上的順序。`scatter` 不用 |
| `series[].values` | 和 `labels` 一樣長；缺值寫 `null`（折線會斷開，不會畫成 0） |
| `series[].points` | 只有 `scatter` 用：`[[x, y], …]`，第三個元素可放說明：`[100, 236, "一百萬筆"]` |
| `x` / `y` | `label` 軸名稱、`unit` 單位（`%` 緊貼數字，其他單位前空一格）、`min`／`max` 固定範圍。`scatter` 的 `x` 也可以有 `unit`、`min`、`max` |
| `stacked` | `bar`、`area` 疊起來；提示框會多一行「合計」 |
| `horizontal` | 只對 `bar`：類別在左、數值在下。`x` 仍是類別軸、`y` 仍是數值軸 |

刻度自動取整（1／2／5 的倍數），超過一萬顯示成 `10K`、`2.5M`。`bar`、`area` 的數值軸一定從 0 開始；
`line`、`scatter` 依資料決定，要固定範圍用 `min`／`max`。系列顏色依序取分類色，最多 8 個系列。

#### 最小範例

```html
<ac-chart>
<script type="application/json">
{
  "type": "bar",
  "title": "三代 HTTP 的頁面載入時間",
  "y": { "label": "載入時間", "unit": "ms" },
  "labels": ["光纖", "4G", "3G"],
  "series": [
    { "name": "HTTP/1.1", "values": [820, 1650, 3900] },
    { "name": "HTTP/2", "values": [610, 1180, 2700] }
  ],
  "note": "示意數據。"
}
</script>
</ac-chart>
```

散布圖：

```html
<ac-chart src="./data/query-latency.json" height="320"></ac-chart>
```

```json
{
  "type": "scatter",
  "x": { "label": "資料表筆數", "unit": "萬筆" },
  "y": { "label": "查詢延遲", "unit": "ms" },
  "series": [
    { "name": "沒有索引", "points": [[1, 3.1], [50, 118], [200, 468]] },
    { "name": "有索引", "points": [[1, 0.4], [50, 0.7], [200, 0.86]] }
  ]
}
```

#### 常見錯誤

- `values` 的個數和 `labels` 不一樣 → 建置檢查報錯。缺的值用 `null` 補位，不要省略。
- 數字寫成字串（`"820"`）或帶單位（`"820ms"`）→ 報錯。單位放 `y.unit`。
- `scatter` 用了 `labels`／`values` → 要改用 `series[].points`。
- 兩種尺度差很多的量（使用者數 vs 請求數）硬放同一張圖：小的那條會被壓扁成一條線。拆成兩張圖。
- 超過 8 個系列：顏色不夠分辨，把尾端併成「其他」或拆圖。
- 自己編的數字沒標明：在 `note` 寫「示意數據」與條件（硬體、資料量、版本）。
- `<ac-chart>` 和 `</ac-chart>` 要各自獨立一行；內嵌 JSON 必須是合法 JSON（不能有註解、結尾逗號）。

### `<ac-timeline>` 時間軸

時間軸、版本演進、事件序列（「HTTP/1.0 → 1.1 → 2 → 3」「一次部署事故的時間線」「TCP 連線從建立到關閉」）。
寬螢幕橫排（超過三筆可以橫向捲動，有前後按鈕），窄螢幕（容器小於 600px）自動直排。方向鍵在事件之間移動。
沒有 JS 時就是完整的直排清單。

**何時用**：順序本身就是重點的內容。要讀者「一步一步跟著做」用 `<ac-steps>`；要逐步回放終端機用 `<ac-terminal>`。

| 屬性 | 說明 |
|---|---|
| `src` | JSON 資料檔（`./assets/http-history.json`）；不給就讀內嵌 `<script type="application/json">` |
| `title` | 標題（蓋過 JSON 的 `title`） |
| `layout` | `auto`（預設）或 `vertical`（一律直排，適合每筆文字較長時） |

資料：`{"title"?, "note"?, "items": [...]}`（也可以直接給陣列）。每筆：

| 欄位 | 說明 |
|---|---|
| `time` | **必填**。時間或順序標籤，原樣顯示：`"1996"`、`"2015-05"`、`"v2.0"`、`"T+3 分"`、`"第 2 步"` |
| `title` | **必填**。事件標題（行內 Markdown） |
| `text` | 說明（行內 Markdown，一兩句） |
| `tag` | 小標籤（「里程碑」「已淘汰」「LTS」） |
| `color` | 1–8，分類色（同一類事件同色） |
| `highlight` | `true` 標亮（「現在」「本課用的版本」）；第一筆標亮的事件也是鍵盤的起點 |
| `group` | 分段標題（同一段連續的事件給同一個值，例如年代、階段） |
| `id` | 錨點（`#http2` 可直接連到這筆） |

````markdown
<ac-timeline title="HTTP 的版本演進">

<script type="application/json">
{
  "items": [
    { "time": "1996", "title": "HTTP/1.0", "text": "每個請求一條 TCP 連線。", "color": 1 },
    { "time": "1997", "title": "HTTP/1.1", "text": "`keep-alive` 重用連線、`Host` 標頭必填。", "color": 1 },
    { "time": "2015", "title": "HTTP/2", "text": "二進位分框、一條連線多工。", "color": 2, "tag": "現在主流", "highlight": true },
    { "time": "2022", "title": "HTTP/3", "text": "改走 QUIC（UDP），連線建立更快。", "color": 3 }
  ]
}
</script>

</ac-timeline>
````

**常見錯誤**：`time` 寫成數字也可以，但前導零會不見（`"05"` 請寫字串）；一條時間軸超過 40 筆會有警告，拆成幾段。

### `<ac-term>` 術語提示、`<ac-glossary>` 詞彙表

**用途**：第一次出現的專有名詞加上定義，讀者滑過、點一下或用 Tab 移過去就看得到，不必離開正文。

`<ac-term>` 是**行內**元素，直接寫在段落裡：

| 屬性 | 必填 | 說明 |
|---|---|---|
| `def` | 二選一 | 定義（純文字，160 字以內） |
| `ref` | 二選一 | 到本頁 `<ac-glossary>` 查哪個詞（預設用元素的文字查） |

```markdown
容器（<ac-term def="把程式和需要的函式庫打包在一起、與主機其他程式隔離執行的單位。">container</ac-term>）共用主機的核心。
```

同一個單元有好幾個術語、或定義比較長時，放一張 `<ac-glossary>`（通常在單元最後），正文裡的 `<ac-term>` 不寫 `def` 就會到這裡查：

```markdown
<ac-term>映像</ac-term>是唯讀的<ac-term>層</ac-term>疊。

<ac-glossary>

- **映像（image）**：建置好的唯讀檔案系統加上啟動設定，是建立容器的範本。
- **層（layer）**：Dockerfile 每個改動檔案系統的指令產生一層。

</ac-glossary>
```

詞彙表每一項寫成 `- **詞**：定義`。詞寫成「中文（English）」時，用中文、英文或整串都查得到（不分大小寫）。
`<ac-glossary>` 可給 `title`（預設「名詞解釋」）。沒有 JS 時，有 `def` 的術語會把定義放在括號裡接在後面。

**常見錯誤**
- `def` 裡不能有雙引號 `"`；要引用時用「」。
- 不要每次出現都標；只標該單元第一次出現的地方。
- 查不到定義的 `<ac-term>` 會顯示成灰色虛線，請檢查詞彙表的寫法。

### `<ac-widget>` 單元專屬互動元件

**用途**：共用元件做不到的模擬器、動畫、視覺化（例如 TCP 三向交握、子網路計算、排程演算法動畫）。寫成單元目錄下的 ES module。元素裡的 Markdown 是**沒有 JS 或載入失敗時**讀者看到的說明，掛載成功後自動藏起來。

| 屬性 | 說明 |
|---|---|
| `src` | 必填，相對單元目錄：`./widgets/subnet.js`（只能 `.js`／`.mjs`，不能外部網址） |
| `height` | 預留高度（像素），**只在載入前**佔位避免版面跳動；掛載完成後高度由 widget 自己的內容決定（可以比它高，也可以比它矮，不會留白）。需要固定最小高度（例如畫布）請在 widget 自己的樣式設定 |
| `title` | 顯示在上方的標題（行內 Markdown） |
| `pad` | 外框內距。外框預設有內距（`.85rem`，容器窄於 420px 時 `.6rem`），widget 根節點不必再自己加 `padding`；mount 後若頂層元素已自帶左右內距（舊寫法）就不再加，避免雙重內距。`pad="0"` 退出（例如滿版畫布），也可在頁面 CSS 用 `--ac-widget-pad` 調整 |
| `data-*` | 變成 `ctx.props`（`data-start-port="80"` → `ctx.props.startPort === "80"`，值都是字串） |
| 內嵌 JSON | `<script type="application/json">` → `ctx.data`（沒有就是 `null`） |

**模組介面**：

```js
// widgets/demo.js
export function mount(el, ctx) {          // 可以是 async
  const { h } = ctx.lib;                  // h、icons、inlineMd、ansiToHtml、copyButton、setupTablist…
  const btn = h('button', { class: 'ac-btn' }, '開始');
  el.append(btn);
  const stop = ctx.onResize(({ width }) => el.classList.toggle('is-narrow', width < 480));
  return () => stop();                    // 可選：卸載時的清理
}
// 可選：export function unmount(el, ctx) {}
```

`ctx`：`el`（容器，`container-type: inline-size`）、`props`、`data`、`lib`、`theme.get()`（`'light'|'dark'`）、`theme.colors()`（目前主題的顏色，含 `cats` 分類色 8 個）、`theme.var('accent')`、`onThemeChange(cb)`（回傳取消函式；用 canvas／SVG 畫圖時在這裡重畫）、`asset('./assets/x.png')`（相對單元頁的網址）、`fetchJSON(path)`、`runs('ping')`（讀 `./runs/ping.json` 實跑紀錄）、`onResize(cb)`、`state.get(k, def)`／`state.set(k, v)`／`state.clear()`（記在讀者瀏覽器）、`signal`（卸載時 abort，給 fetch／事件用）、`reducedMotion`、`preview`。

樣式：在容器裡放一個 `<style>`，class 用自己的前綴；顏色一律用 `var(--ac-fg)`、`var(--ac-accent)`、`var(--ac-surface)` 等變數，深淺色就會自動正確；按鈕可直接用 `ac-btn`。

**錯誤邊界**：載入失敗、`mount` 丟錯（含 promise reject）、執行期未捕捉的錯誤（stack 指向這個模組）→ 只有這一塊顯示「這個互動元件載入失敗／執行時發生錯誤」與錯誤摘要，並恢復顯示元素裡的說明；頁面其他部分不受影響。

**最小範例**：

```html
<ac-widget src="./widgets/subnet.js" height="320" title="子網路計算器" data-cidr="192.168.1.20/24">

前綴長度 `/24` 表示前 24 位是網路位址，剩下 8 位給主機。

</ac-widget>
```

**常見錯誤**
- 元素裡沒寫說明：載入失敗或沒有 JS 時讀者什麼都看不到。
- 寫死顏色（`#333`、`white`）：深色模式會看不見。
- 在 `document` 上掛全域事件或計時器卻不清理：用 `ctx.signal`（`addEventListener(…, { signal: ctx.signal })`）或在回傳的清理函式裡移除。
- 從外部 CDN 載入函式庫：不允許，網站不外連。

### `<ac-legacy>` 舊課相容區塊（只給搬遷的舊課）

**用途**：舊版課程（tag `legacy-2026-12-10`）搬過來時，各課自製的互動示範與自訂版面原樣保留在這裡。**新教材不要用**——
要自訂互動請寫 `<ac-widget>`。

- 內容原樣輸出（不經 Markdown），不能放 `<script>`。
- 樣式：相容層把舊樣式用的變數（`--ink`、`--panel`、`--grid`、`--chip-bg`、`--mono`、`--c1`…）對應到網站的深淺色主題；
  單元自己的舊樣式放 `legacy.css`（選擇器限縮在 `.ac-legacy`）。
- 行為：單元的 `legacy.js`（一般的 classic script，頁面載入完才執行）。
- 兩個檔案都要列在 frontmatter：`legacy_assets: [legacy.css, legacy.js]`；產生器會在頁面載入它們，並在內文容器加上 `ac-legacy` class。

```html
<ac-legacy>
<div class="hero-demo" id="tok-demo">
  <div class="chips" id="tok-chips"></div>
</div>
</ac-legacy>
```

## 5. 真機實跑紀錄（runs）

**原則：讀者在頁面上看到的每一段指令輸出，都必須是真的在機器上跑出來的。** 不要憑記憶寫輸出、不要「修飾」輸出
（版本號、雜湊、時間、錯誤訊息都照實）。讀者會拿自己的結果來對照，假的輸出會讓他們卡住。

### 5.1 怎麼產生

在工作室裡用 `sbx` 工具在拋棄式容器實際執行並記錄：

```bash
sbx up demo --image ubuntu:24.04                    # 開容器（限制記憶體與 CPU，用完會清掉）
sbx exec demo --record content/courses/<c>/units/<u>/runs/first-run.json \
  --title "第一次 docker run" --note "先看看系統資訊" -- cat /etc/os-release
sbx exec demo --record …/runs/first-run.json --note "列出根目錄" -- ls -la --color=always /
sbx down demo
```

同一個 `--record` 檔可以附加多步（一個情境一個檔）。要有顏色的輸出就加 `--color=always`（ls、grep、git 的
`-c color.ui=always`）。執行環境要和讀者會用的一致（映像版本寫進 NOTES.md）。

### 5.2 格式 `agentclass.run/1`

```json
{
  "schema": "agentclass.run/1",
  "id": "first-run",
  "title": "第一次 docker run",
  "recorded_at": "2026-12-10T23:10:05+08:00",
  "env": {
    "kind": "docker-sandbox",
    "image": "ubuntu:24.04", "image_digest": "sha256:…",
    "os": "Ubuntu 24.04.1 LTS", "kernel": "6.8.0", "arch": "x86_64",
    "cpus": 2, "memory": "2g", "gpu": null,
    "tools": { "git": "2.43.0" }
  },
  "steps": [
    {
      "cmd": "git init demo",
      "cwd": "/work",
      "exit_code": 0,
      "duration_ms": 41,
      "output": "Initialized empty Git repository in /work/demo/.git/\n",
      "chunks": [[12, "Initialized empty Git repository in /work/demo/.git/\n"]],
      "truncated": false,
      "note": "建立一個新的 repository"
    }
  ]
}
```

- `output`：stdout＋stderr 依時間合併，保留 ANSI 色碼。`chunks`（選填）是 `[毫秒, 文字]`，回放時用來還原節奏。
- `note`：這一步在做什麼（一句話，會顯示在指令上方或回放的說明區）。可以事後補寫 note，**但不要改 cmd／output／exit_code**。
- 輸出太長可以截斷，但要把 `truncated` 設成 `true`。
- `timed_out`（選填）：指令超過時限被中止時是 `true`（`sbx` 會自動加上，`note` 也會註明），頁面上那一步標示「逾時」。
- `env.kind`：`docker-sandbox`（在拋棄式容器裡執行，預設）或 `docker-host`（用 `sbx docker` 在主機上下 docker 指令；
  這時沒有映像，`env.image` 是 `null`，頁面上的環境顯示「Docker 主機」，`tools.docker` 是 daemon 版本）。
- `env.cpus`／`env.memory`／`env.gpu`（錄製時的 CPU、記憶體、GPU）只留在來源檔：建置輸出（發布的 `runs/*.json`、內嵌 JSON、
  沒有 JS 時的靜態內容）與頁面的「環境」欄只保留 `kind`、`image`、`image_digest`、`os`、`kernel`、`arch`、`tools` 與 `recorded_at`，
  其他 env 欄位（包括日後新增的）一律不公開。widget 用 `ctx.runs()` 讀到的也是過濾後的版本。正文要講資源限制時直接寫在正文裡，
  不要引用 env 的數字。來源檔帶簽章，不要手改 env。
- 紀錄裡不能有內網 IP、主機名、家目錄路徑、token（`sbx` 會遮蔽，`check` 會再擋一次：實跑紀錄是把 JSON 解開後逐一檢查
  每個字串，整段輸出擠在一行或用 `\uXXXX` 跳脫都擋得到）。

### 5.3 怎麼用

| 想要的效果 | 用法 |
|---|---|
| 直接看指令與結果（大多數情況） | `<ac-run src="./runs/first-run.json"></ac-run>` |
| 只顯示其中幾步 | `<ac-run src="./runs/first-run.json" step="2-3"></ac-run>` |
| 像看人操作一樣逐步回放（適合多步驟流程） | `<ac-terminal src="./runs/first-run.json"></ac-terminal>` |
| 換參數看不同結果（預錄多組） | `<ac-playground mode="cases">`（見元件參考） |
| 在 widget 裡用實跑數據畫圖 | `ctx.runs('first-run')` 讀進來自己處理 |

文中引用輸出內容時（例如「注意第二行的 `Status: Downloaded newer image`」），要和紀錄裡的字一模一樣。

### 5.4 很寬的輸出：標重點、摘錄、裁切

`EXPLAIN ANALYZE` 的計畫、`docker ps`、`ip route`、`dpkg -l` 這類表格式輸出常比版面寬（桌機約 85 字元、手機約 40 字元）。
頁面會自動處理「看得到」：框的左右緣有漸層與箭頭表示那一邊還有內容，讀者可以切換自動換行（會記住選擇），
寬螢幕還能展開成全螢幕檢視。作者要處理的是「看哪裡」：

1. **用 `focus` 標出內文要讀者看的字**。內文說「注意 `Index Cond: (customer_id = 3)`」，就在元件上寫同一段字：

   ```html
   <ac-run src="./runs/plan.json" step="2" focus="Index Cond: (customer_id = 3)"></ac-run>
   <ac-run src="./runs/plan.json" focus='["Seq Scan", "/Rows Removed by Filter: \\d+/"]'></ac-run>
   ```

   符合的文字加上醒目底色，**第一個重點在顯示時自動橫向捲進可視範圍**（手機上也看得到），沒有 JS 時底色照樣有。
   `<ac-terminal>` 也有同樣的屬性（每一步跑完時捲過去）。文字要和輸出一字不差，找不到時 check 會警告。
   `focus` 只能寫在標籤上，不要加進 `runs/*.json`：實跑紀錄有簽章（`provenance`），改了內容就驗證不過。
2. **用 `step` 只顯示需要的步驟**，一個 `<ac-run>` 講一件事；重點在不同步驟時拆成幾個 `<ac-run step="…" focus="…">`，
   每個後面接一句說明。
3. **摘錄：錄製時就只取需要的欄位或列**（紀錄必須是真的輸出，不能事後刪改 `output`）。例如
   `docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'`、`ps -o pid,rss,cmd`、`ip -br addr`、
   `EXPLAIN (ANALYZE, COSTS OFF)`、`COLUMNS=100 dpkg -l …`，或用 `| head -20`、`| grep …` 篩選。
   讀者照著打也會得到同樣精簡的結果；指令本身就說明了你篩掉什麼。
4. **裁切：輸出很長（上百行）時用 `max-lines` 摺疊**（預設 20 行），讀者可以按「展開全部」。
   第一個 `focus` 落在摺疊範圍外時，摺疊行數會自動放寬到看得到它。錄製時被截斷的輸出要有 `truncated: true`。

不要為了版面把寬輸出改貼成程式碼區塊、或手動刪掉欄位：那就不是實跑結果了。並排對照（`<ac-compare>`）每欄只有一半寬，
寬輸出不要放進並排的窗格，改成上下兩段 `<ac-run>`。

## 6. 單元專屬 widget（`<ac-widget>`）

元件庫涵蓋常見情境；**每個主題都有它最適合的互動**——子網路計算器、TCP 狀態機、B-tree 插入動畫、
Git 分支圖、CPU 排程模擬、CORS 預檢流程、K8s 調度器…這些都應該做成 widget。不要只會堆文字與程式碼區塊。

### 6.1 寫法

`units/<unit>/widgets/subnet.js`：

```js
// 子網路計算器：輸入 IP 與前綴長度，即時顯示網路位址、廣播位址與可用主機範圍。
export function mount(el, ctx) {
  const { h } = ctx.lib;
  const saved = ctx.state.get('input', { ip: '192.168.10.37', prefix: 26 });
  const ip = h('input', { type: 'text', value: saved.ip, 'aria-label': 'IPv4 位址', class: 'sn-ip' });
  const prefix = h('input', { type: 'range', min: 8, max: 30, value: saved.prefix, 'aria-label': '前綴長度' });
  const out = h('div', { class: 'sn-out', 'aria-live': 'polite' });
  el.append(h('div', { class: 'sn-form' }, ip, prefix), out);

  function render() {
    const parts = ip.value.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => !(n >= 0 && n <= 255))) {
      out.textContent = '請輸入正確的 IPv4 位址（例如 192.168.10.37）';
      return;
    }
    const p = Number(prefix.value);
    const addr = parts.reduce((a, n) => (a << 8) + n, 0) >>> 0;
    const mask = p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0;
    const net = (addr & mask) >>> 0;
    const bcast = (net | ~mask) >>> 0;
    const fmt = (n) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');
    out.innerHTML = `網路 <code>${fmt(net)}/${p}</code>　廣播 <code>${fmt(bcast)}</code>　可用主機 ${Math.max(0, bcast - net - 1)} 台`;
    ctx.state.set('input', { ip: ip.value, prefix: p });
  }
  ip.addEventListener('input', render);
  prefix.addEventListener('input', render);
  render();

  return () => { /* 卸載時的清理（計時器、全域事件）；沒有可以不回傳 */ };
}
```

在 unit.md：

```markdown
<ac-widget src="./widgets/subnet.js" title="子網路計算器" height="220">

（沒有 JS 時顯示的說明：例如 192.168.10.37/26 的網路位址是 192.168.10.0，廣播位址 192.168.10.63，可用主機 62 台。）

</ac-widget>
```

元素內的 Markdown 是**沒有 JS 或載入失敗時**的替代內容，要寫一段有資訊量的文字（或一張靜態圖），不要只寫「互動元件」。

### 6.2 `ctx` API

| 成員 | 說明 |
|---|---|
| `ctx.el` | 掛載的容器（與 `mount` 的第一個參數相同），寬度隨版面變化 |
| `ctx.props` | `<ac-widget>` 上 `data-*` 屬性（`data-max="5"` → `props.max === "5"`，字串） |
| `ctx.data` | 元素內 `<script type="application/json">` 的內容（沒有則為 `null`） |
| `ctx.lib` | 共用工具：`h(tag, attrs, ...children)`、`icons`、`escapeHtml`、`inlineMd`、`ansiToHtml`、`copyButton`、`setupTablist`… |
| `ctx.theme.get()` | `'light'` 或 `'dark'` |
| `ctx.theme.colors()` | 目前主題的顏色：`{bg, fg, 'fg-muted', border, accent, mark, ok, warn, danger, …, cats: [8 個分類色]}` |
| `ctx.theme.var(name)` | 讀任一 CSS 變數，例如 `ctx.theme.var('--ac-font-mono')` |
| `ctx.onThemeChange(cb)` | 主題切換時呼叫 `cb(theme)`；canvas／SVG 要在這裡重畫。回傳取消函式 |
| `ctx.onResize(cb)` | 容器尺寸改變時呼叫 `cb({width, height})`。回傳取消函式 |
| `ctx.asset(path)` | 單元資產的網址：`ctx.asset('./assets/topo.json')` |
| `ctx.fetchJSON(path)` | 讀單元目錄下的 JSON |
| `ctx.runs(name)` | 讀實跑紀錄：`await ctx.runs('ping')` 讀 `./runs/ping.json` |
| `ctx.state.get(key, def)` / `set(key, value)` / `clear()` | 存小狀態到 localStorage（依頁面與 widget 區分） |
| `ctx.signal` | `AbortSignal`，卸載時 abort（可傳給 `addEventListener` 或 `fetch`） |
| `ctx.reducedMotion` | 讀者偏好減少動態效果時為 `true`：動畫改成直接切換 |
| `ctx.preview` | 是否為預覽建置 |
| `ctx.loadRuns(names)`、`ctx.persist()`、`ctx.stepper()`、`ctx.css()`、`ctx.on()` | 選用的共用工具，見 6.4 |

### 6.4 widget 共用工具（選用）

各課 widget 反覆自己寫的東西（讀實跑紀錄、情境切換、逐步播放器、終端機輸出框、說明框、狀態保存、SVG）
已經做成共用工具。**全部是選用的**：用了可以只寫「這個主題特有的邏輯」；要完全不同的樣子，照樣用 `h()` 自己組。
完整的示範在「互動元件展示」課的〈widget 共用工具〉單元（`content/courses/showcase/units/widget-kit/`）。

**讀實跑紀錄**

```js
const runs = await ctx.loadRuns(['ping-ok', 'ping-fail']);   // {名稱: 紀錄 | null}，讀不到給 null、不會讓 mount 失敗
const { runStep, findStep, outputLines, fmtDuration } = ctx.lib;
const s2 = runStep(runs['ping-ok'], 2);                       // 第 2 步（從 1 開始，和內文「第 2 步」一致；超出範圍給 null）
const hit = findStep(runs['ping-ok'], /^ip route/);           // 依指令找：{step, n} 或 null（重錄後不怕步驟編號錯位）
const lines = outputLines(s2.output);                         // 去 ANSI、去結尾空行後拆行
fmtDuration(s2.duration_ms);                                  // '230 ms'、'1.53 秒'
```

只想要「一定要有、沒有就顯示替代說明」時，照舊用 `await ctx.runs('x')`（讀不到會丟錯，widget 顯示作者寫的說明）。

**終端機樣式的輸出框**：`term(blocks, opts)`／`termFromStep(step, opts)`

```js
const { term, termFromStep } = ctx.lib;
el.append(termFromStep(s2, { prompt: 'client$', tail: 12, showDuration: true, copy: true }));
el.append(term([{ cmd: 'ss -tlnp', prompt: '#' }, { out: '…輸出…' }, { note: '# 只聽 127.0.0.1' }]));
// 回傳的元素有 .update(blocks)，換內容不用重建
```

`blocks`：`{cmd, prompt}`（指令列）、`{out, ansi}`（輸出；`ansi: true` 保留顏色）、`{note}`（灰色說明）。
`termFromStep` 的選項：`prompt`、`tail`（只留最後幾行）、`showExit`（預設 true，非 0 才顯示）、`showDuration`、`ansi`、`copy`。

**情境切換按鈕組**：`choiceGroup(items, opts)`

```js
const pick = ctx.lib.choiceGroup([{ id: 'ok', label: '正常' }, { id: 'dns', label: 'DNS 壞掉' }], {
  label: '選擇情境', value: 'ok', onChange: (id) => render(id),
});
el.append(pick.el);       // pick.value、pick.set(id)、pick.setItems(items)
```

`aria-pressed`、方向鍵／Home／End 切換都做好了。`variant: 'seg'` 是相連的分段按鈕；`toggle: true` 再按一次取消選取；項目可加 `disabled`、`badge`。

**逐步播放器**：`ctx.stepper(opts)`

```js
const player = ctx.stepper({
  count: packets.length,
  render: (i, { animate }) => drawPacket(i, animate),   // 畫第 i 步（從 0 開始）；animate＝這次要不要播動畫
  interval: 1200,                                        // 自動播放每步間隔（ms）
});
el.append(player.el);     // player.go(i)、next()、prev()、play()、pause()、reset()、setCount(n)、index、playing
```

播放／暫停、上一步、下一步、重來、「第 i／n 步」都在 `player.el` 裡；widget 內按 ←／→／Home／End 換步；
讀者偏好減少動態時 `animate` 一律是 `false`；卸載時計時器自動清掉。窄螢幕只顯示圖示。

**說明／回饋框、鍵值列表**

```js
const { note, dl } = ctx.lib;
const msg = note({ tone: 'info', text: '選一個情境開始' });   // tone：info｜ok｜warn｜bad
msg.say('<strong>連不上</strong>：DNS 查不到名字', 'bad');   // 字串當 HTML（自己 escapeHtml／inlineMd）
el.append(msg, dl([['網路位址', '192.168.10.0/26'], ['廣播位址', '192.168.10.63']]));
```

**保存狀態**：`ctx.persist(key, {default, validate, version})`

```js
const cfg = ctx.persist('cfg', { default: { port: 8080, host: '0.0.0.0' }, validate: (v) => Number.isInteger(v?.port), version: 1 });
cfg.get();                       // 讀回來的值不合法或版本不同 → 預設值的副本
cfg.set({ ...cfg.get(), port: 80 });
cfg.reset();                     // 回到預設並清掉存檔（「重來」按鈕用）
if (cfg.restored) msg.say('接續你上次的設定');
```

資料形狀改了就把 `version` 加 1，舊存檔自動作廢。`ctx.state` 照舊可用（簡單的值不必用 persist）。

**SVG**：`svg(tag, attrs, ...children)`、`svgArrow(svgEl)`、`textWidth(str, size)`、`clipText(str, maxW, size)`

```js
const { svg, svgArrow, clipText } = ctx.lib;
const root = svg('svg', { viewBox: '0 0 320 120', role: 'img', 'aria-label': '封包從 client 到 server' });
const arrow = svgArrow(root);                                   // 'url(#…)'，顏色跟著線
root.append(
  svg('line', { x1: 20, y1: 60, x2: 300, y2: 60, class: 'pk-line', 'marker-end': arrow }),
  svg('text', { x: 20, y: 40 }, clipText('feature/very-long-branch-name', 120, 12)),
);
```

顏色用 class＋CSS 變數（`.pk-line { stroke: var(--ac-accent); }`），切換深淺色會自動生效，不必重畫。
`textWidth` 把中日韓字算成全形，排版文字框時用它估寬度。

**樣式與事件**

```js
ctx.css(`.pk-line { stroke: var(--ac-accent); stroke-width: 2; }`);   // 同一個模組只插一次，卸載時移除
ctx.on(window, 'keydown', onKey);                                     // 自動帶 ctx.signal，卸載時移除
```

**其他**：`shellSplit('docker run -e "A=b c" nginx')` → `['docker', 'run', '-e', 'A=b c', 'nginx']`、`shellQuote('A=b c')` → `'A=b c'`（做指令產生器時用）。

全站樣式也有：`.ac-sr-only`（只給螢幕閱讀器的文字）、`.ac-btn`／`.ac-btn--sm`／`.ac-btn--primary`（按鈕）。

### 6.5 同一門課的 widget 共用程式碼（`_shared/`）

好幾個單元用同一個模擬器時，**不要每個單元複製一份**：把它放在 `content/courses/<course>/_shared/`，
單元的 widget 只寫一行轉出：

```js
// units/rebase/widgets/gitsim.js
export { mount } from '../../_shared/gitsim.js';
```

`_shared/` 會發布到 `/c/<course>/_shared/`，check 會檢查它的語法與外部 import。各單元的差異放在 `<ac-widget>` 內嵌的 JSON（`ctx.data`）或 `data-*`（`ctx.props`）。

### 6.3 widget 的品質要求

- **純 JS（ES module），不能 import 外部網址**；需要的小函式自己寫在同一個檔或同目錄的另一個模組（相對 import）。
- **樣式**：用 `--ac-*` CSS 變數取色（`var(--ac-accent)`、`var(--ac-border)`、`var(--ac-cat-1)`…），淺色深色都要看得清楚。
  樣式可以用 `h('style', {}, '…')` 插進 `el`，class 名稱加上 widget 專屬前綴（`sn-`）避免衝突。
- **手機**：390px 寬不能撐破版面；用 `ctx.onResize` 依寬度調整版面，SVG 用 `viewBox` 縮放，字不要小於 12px。
  觸控目標至少 36px。
- **鍵盤**：可操作的東西用 `<button>`、`<input>`、`<select>`；不要只靠滑鼠拖曳或 hover。
- **錯誤**：`mount` 丟錯會被攔下，那一塊顯示「這個互動元件載入失敗」，不影響頁面其他部分；但這是最後防線，
  輸入值要自己驗證並給友善的提示。
- **可清理**：計時器、`requestAnimationFrame`、掛在 `window`／`document` 的事件，都要在回傳的清理函式裡移除
  （或用 `{ signal: ctx.signal }`）。同一頁可能有多個實例，不要用全域變數或固定 id。
- **數據要真**：模擬器的參數與結果要符合真實行為；能用實跑紀錄（`ctx.runs`）驅動的就用實跑數據。

## 7. 教學設計準則

讀者沒寫過程式，以後都由 AI 動手做事。課只教四件事：**這是什麼、為什麼需要、怎麼跟 AI 講清楚要什麼、怎麼判斷結果能不能信**。
不教背指令、參數或手動操作細節；短，比完整重要。

許願工作室會在合併前逐單元檢查（品質關卡），太難、情境不合理、名詞或步驟沒講清楚的會退回改寫，改不好的留在草稿。
難度的正面參考是〈對 AI 許願〉（`big-wish`）。

### 7.1 單元的骨架

1. **情況（1–2 段）**：讀者會在什麼時候碰到這件事？用一個具體的情況開場，不要用定義開場。
2. **一個讓讀者下判斷的互動**：看兩個結果選一個、決定要不要收貨、把話講完整。先有感覺，再講概念。
3. **概念**：一段講一件事，用白話和生活裡的例子。看得懂名詞就好，不必會操作。
4. **怎麼跟 AI 說**：給一段可以直接貼給 AI 的話，說明為什麼要這樣講。
5. **怎麼判斷結果能不能信**：看哪一個證據、什麼情況要喊停。要展示輸出就用真的跑過的紀錄，並用白話說重點在哪。
6. **小測驗**：3–5 題，只考概念與判斷；只看過前面的課文就答得出來，不考指令、參數、檔名、輸出格式。每題都有解說。
7. **小結**：三句話，連到下一個單元。

要讀者動手的地方一律做成頁面上能操作、當場看到結果的互動（見 7.2），不另外放只列待辦事項的「動手練習」「練習」「帶走的幾件事」章節。

### 7.2 選對互動

| 你要教的 | 適合的互動 |
|---|---|
| 指令怎麼用、輸出長怎樣 | `ac-run`（看結果）、`ac-terminal`（看過程） |
| 多步驟操作流程（部署、除錯） | `ac-terminal`（每步有 note）、`ac-steps` |
| 程式怎麼一步步執行、變數怎麼變 | `ac-steps`（共用程式碼＋`lines`＋`vars`） |
| 系統元件之間的關係（架構） | `ac-diagram`（節點可點開說明、可逐步點亮） |
| 時序與協定（TCP、HTTP、OAuth、DNS） | `ac-flow` |
| 參數對結果的影響（效能、成本、演算法） | `ac-chart`（實測數據）、自寫 widget（可調參數） |
| 錯誤寫法與正確寫法、兩種方案的差別 | `ac-compare` |
| 不同作業系統／語言的寫法 | `ac-tabs`、`ac-code`（`group` 讓整頁同步） |
| 專案的檔案結構 | `ac-filetree` |
| HTML／CSS／JS 的效果 | `ac-playground`（即時預覽） |
| 其他語言換輸入看輸出 | `ac-playground mode="cases"`（預錄實跑） |
| 先想再看 | `ac-reveal` |
| 名詞解釋 | `ac-term`（行內提示）、`ac-glossary` |
| 這個主題獨有的東西 | **自己寫 widget**（子網路計算器、權限位元、排程模擬、封包動畫、B-tree…） |

一個單元有一兩個用得到的互動就夠；和要讀者下的判斷無關的互動不要放。上表裡教指令與程式細節的那幾種，只在課文真的需要展示時才用。

### 7.3 寫作風格

- 用繁體中文，語氣中性、專業、直接。一段講一件事，段落 2–4 句。
- 專有名詞、縮寫第一次出現時，同一段就用白話說它是做什麼的，不能用另一個還沒解釋的詞來解釋；之後統一用一種說法。
  名詞太多就拿掉那個概念，不是每個詞補一句解釋（一個單元的新名詞以 8 個以內為準）。
- 前後步驟不能跳：每一步用到的東西，前面要給過或教過。
- 情境要合理：說「AI 做錯了」要有依據（實測紀錄或查得到的來源），沒有依據就換情境。人沒講清楚、資料本身互相矛盾，都是真的會發生的情況。
- 每個抽象說法都接一個具體例子或數字（「很慢」→「每次查詢 1.8 秒，加了索引後 3 ms」——數字要來自實測）。
- 不要寫空話（「在現代軟體開發中扮演重要角色」）、不要用表情符號、不要用驚嘆號堆情緒。
- 指令、檔名、參數用行內程式碼；按鍵用 `<kbd>Ctrl</kbd>`。
- 單元長度：讀加做 5–10 分鐘；一門課最多 6 個單元。太長先刪，再考慮拆。

### 7.4 版本與正確性

- 所有版本號、指令、選項以實跑環境為準，在 `NOTES.md` 記錄映像與工具版本。
- 寫到會隨時間改變的事（預設值、價格、API 名稱）時註明時間點或版本。
- 引用外部資料時附連結（官方文件優先）。

## 8. `npm run check` 會擋什麼

| 規則 | 層級 | 說明 |
|---|---|---|
| `yaml-parse` | error | course.yaml、frontmatter、redirects.yaml 的 YAML 語法錯誤 |
| `course-schema` / `unit-schema` / `site-schema` | error/warning | 必填欄位、型別、status、level、未知欄位 |
| `category-unknown` | error | course.yaml 的 category 不在 site.yaml |
| `chapter-unit-missing` / `unit-duplicate` / `unit-orphan` | error/warning | 章節引用的單元不存在、重複、單元沒被引用 |
| `id-format` | error | id 不是小寫英數與 `-` |
| `heading-h1` | warning | 內文用了 `#` 一級標題 |
| `component-unknown` / `component-attr` / `component-parent` | error | 未知元件、未知屬性、子元件放錯位置（例如 `ac-tab` 不在 `ac-tabs` 裡） |
| `component-unclosed` / `component-tag-line` | error | 元件沒有結束標籤、開始／結束標籤和內容擠在同一行 |
| `component-data` / `data-json` / `data-src-missing` | error | 元件資料缺少、JSON 語法錯誤、資料檔不存在、欄位不合規格 |
| `unit-placeholder` | error/warning | 單元正文（去掉 frontmatter 與 HTML 註解）少於 400 字元：published 課 error、draft 課 warning。還沒寫的單元不要先列進 chapters |
| `link-broken` / `link-absolute` / `link-slash` | error/warning | 站內連結或資產不存在、用了 `/` 開頭的絕對路徑、頁面連結少了結尾 `/` |
| `link-draft` | warning | 從別的課連到草稿課（正式站上不存在）；同一門課內的單元與 assets 互連不算 |
| `external-resource` | error | 從外部網址載入圖片、腳本、樣式、iframe；widget import 外部網址 |
| `widget-missing` / `widget-syntax` / `widget-export` | error/warning | widget 檔案不存在、語法錯誤、沒有 export mount（課程 `_shared/*.js` 也檢查語法） |
| `run-schema` | error | runs/*.json 不符合 `agentclass.run/1` |
| `code-lang` | warning | 程式碼區塊的語言不支援（以純文字顯示） |
| `forbidden-ip` | error | Tailscale／CGNAT IP（`100.64.0.0/10`）。各環境的內網網段由部署端設定的禁用字擋下（見 `forbidden-host`） |
| `forbidden-host` | error | 主機名、家目錄路徑、內網網段等禁用字（由部署端設定，`/…/` 寫法是正規式）。`runs/*.json` 解開 JSON 後逐一檢查每個字串值（訊息帶 `steps[2].output` 這類路徑） |
| `forbidden-token` | error | API key、token、私鑰形狀的字串（範例請用 `sk-xxxx` 這種明顯的假值） |
| `asset-size` / `pages-limit` | error | 單檔超過 25 MB、輸出超過 20000 檔 |

指令：

```bash
npm run check -- --course <course-id>          # 只檢查一門課
npm run check -- --unit <course-id>/<unit-id>  # 只檢查一個單元
npm run check -- --json                        # 機器可讀：{ok, problems:[{level, file, line, rule, message}]}
npm run build -- --preview --out /tmp/p        # 預覽建置（含 draft 課）
```

## 9. 交出去之前

- [ ] `npm run check -- --course <id>` 沒有 error，warning 都有理由。
- [ ] 每個單元都說得出自己在教四件事的哪一件；開頭有情況、中間有一個要讀者下判斷的互動、結尾有測驗與練習。
- [ ] 每個專有名詞第一次出現時就有白話解釋；每題測驗都能指出答案在前面課文的哪一句。
- [ ] 說「AI 做錯了」的地方都有實測紀錄或來源連結。
- [ ] 所有指令輸出都來自 `runs/*.json`，文中引用的輸出字句與紀錄一致。
- [ ] 自寫 widget 在 390px 寬、深色模式、只用鍵盤都能用；沒有 JS 時有替代說明。
- [ ] 連結都是相對路徑；沒有外部載入的資源。
- [ ] `course.yaml` 的 `updated` 是今天；新課先用 `status: draft`，確認過再改 `published`。
- [ ] `NOTES.md`：實跑環境（映像、版本）、每個 widget 在做什麼、已知限制、之後可以加深的方向。
