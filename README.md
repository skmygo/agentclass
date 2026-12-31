# AI 互動教室

通用資訊技術課程平台：程式語言、Linux、網路、資料庫、Docker／Kubernetes、Git、CI/CD、測試自動化、雲端、資安、AI 工程。
每個單元是一頁 Markdown 加上互動元件；指令與輸出來自拋棄式容器裡的真機實跑紀錄。
建置結果是純靜態網站，部署在 Cloudflare Pages（<https://class.itsmygo.uk>）。

教材由「許願工作室」後台的 AI 產生與修改（另一個 repo），這個 repo 是內容與網站產生器。
舊版網站（marimo 課程）保存在 tag `legacy-2026-12-10`；它的 47 堂課已搬成 4 門 `legacy: true` 的課，
搬遷紀錄見 [docs/legacy-migration.md](docs/legacy-migration.md)。

## 快速開始

```bash
npm ci
npm run check                                   # 內容檢查（不建置）
npm run build -- --out dist                     # 正式建置（不含 draft 課）
npm run build -- --preview --out /tmp/preview   # 預覽建置（含 draft 課、帶 data-src）
npm run serve -- dist --port 3241               # 本機預覽（只綁 127.0.0.1）
npm test                                        # 單元測試
npm run smoke                                   # Playwright 冒煙測試（截圖到 shots/）
npm run smoke -- --only '/$' --only /c/showcase/  # 只跑部分頁面（--only 可重複；結尾 $ 表示完全相同）
npm run smoke -- --only /c/x/y/ --all-shots      # 每頁的 1280／390 × 淺／深色都截圖
npm run smoke:progress [-- --base <網址>]        # 學習進度的實際操作（桌機與手機；--base 對已部署的網站跑）
```

需求：Node.js 20 以上。冒煙測試用系統的 Google Chrome（`channel: 'chrome'`）。

## 目錄

```text
content/                 內容（見 docs/AUTHORING.md）
  site.yaml              網站名稱、說明、分類、精選課程、課程系列
  redirects.yaml         舊網址轉址 → _redirects
  static/                favicon、OG 圖等原樣複製的檔案
  courses/<id>/          course.yaml、NOTES.md、units/<id>/{unit.md, assets/, runs/, widgets/}
site/                    產生器與元件庫
  cli/                   build、check、serve 指令
  lib/                   內容讀取、Markdown 管線、檢查規則、頁面模板、搜尋索引、打包
  components/            互動元件庫（ac-*），一個元件一個資料夾
  client/                站台前端行為（主題、導覽抽屜、進度、目錄、搜尋）
  styles/                設計 token 與全站樣式
  test/                  單元測試與冒煙測試
  dev/                   開發工具（元件展示頁、實跑紀錄錄製、手冊組合）
docs/AUTHORING.md        教材製作手冊（給 AI 作者；由 npm run docs 組合）
docs/legacy-migration.md 舊課搬遷紀錄（轉換規則、逐課清單、丟掉的東西）
tools/migrate-legacy/    舊課搬遷工具（已完成；從 tag 讀舊內容，不參與建置）
```

## 指令介面（與許願工作室的契約）

```bash
npm run build -- --out <dir> [--base /prefix/] [--preview] [--json]
npm run check -- [--json] [--course <id>] [--unit <course>/<unit>]
```

- `--base`：整站掛在子路徑下（例如 `/preview/next/`）。
- `--preview`：draft 課也輸出並標示；由 unit.md 產生的區塊元素帶 `data-src="<檔案>:<起>-<迄>"`；`<html data-ac-preview>`。
- `--json`：build 的 stdout 最後一行是 `{ok, courses, warnings, errors}`；check 輸出 `{ok, problems}`。
- 結束碼：0 成功、1 內容有錯、2 用法或環境錯。
- 只有課綱的草稿課：`status: draft` 且 `chapters` 為空（或各章還沒有 `units`）時 check 不報錯；預覽建置的課程頁顯示「規劃中」、
  章節摘要與課程目錄下的 `PLAN.md`（有的話）；正式建置不輸出。**不要再用佔位單元**：正文（去掉 frontmatter 與 HTML 註解）
  少於 400 字元的單元會被 `unit-placeholder` 規則擋下（published 課 error、draft 課 warning）。
- 禁用字：repo 是公開的，check 內建 token 形狀（含閘道 virtual key）與 Tailscale／CGNAT IP 規則；主機名、內網網段等環境專屬的禁用字
  由呼叫端用環境變數 `AC_FORBIDDEN_WORDS`（逗號分隔）或 repo 根的 `.forbidden-words`（不進版控，每行一個）提供，
  `/…/` 寫法是正規式（例如 `/\b10\.0\.\d+\.\d+\b/`）。執行者的家目錄路徑一律禁止。

## 體積

2026-12-11 正式建置（`npm run build -- --out dist`）量到的大小（gzip -9；Cloudflare Pages 實際用 brotli，會再小一些）：

| 檔案 | 原始 | gzip | 說明 |
|---|---:|---:|---|
| 首頁 `index.html` | 22 KB | 5 KB | |
| 單元頁 `c/git-branching/rebase/` | 95 KB | 17 KB | 含建置期的程式碼上色與元件靜態內容（沒有 JS 也可讀） |
| 單元頁 `c/linux-net-debug/ports-tcp/` | 64 KB | 12 KB | 其中約一半是實跑紀錄的靜態版本 |
| `_ac/ac.js`（全部元件＋站台行為） | 163 KB | 58 KB | 每頁都載入（`defer`），一年快取 |
| `_ac/ac.css` | 138 KB | 24 KB | 每頁都載入，一年快取 |
| widget `gitsim.js` | 48 KB | 15 KB | 只有用到的單元載入 |
| widget `handshake.js` | 42 KB | 14 KB | 同上 |
| `_ac/search.json` | 540 KB | 208 KB | 只有搜尋頁載入，快取 5 分鐘 |

第一次開一個典型單元頁約 100 KB（gzip），之後換頁只剩 HTML 與該頁的 widget／實跑紀錄。
可以再省的地方（還沒做）：`ac.js` 依頁面用到的元件拆分載入（需要改成 ES module 與 code splitting）；
`search.json` 的內文欄位（每單元最多 6000 字）可改成分段載入。實跑紀錄 JSON 只在元件讀 `src` 時下載一次，沒有重複內嵌。

## 加一門課

照 [`docs/AUTHORING.md`](docs/AUTHORING.md)：在 `content/courses/<id>/` 建 `course.yaml` 與 `units/<unit>/unit.md`，
指令輸出用實跑紀錄（`runs/*.json`），跑 `npm run check -- --course <id>` 到沒有錯誤。新課先用 `status: draft`。

## 加一個元件

照 [`site/components/README.md`](site/components/README.md)：新增 `site/components/<name>/`
（`element.js`、`style.css`、`meta.mjs`、`demo.md`、`AUTHORING.md`），產生器與打包會自動發現。
用 `npm run demo -- <name>` 產生展示頁，`npm run docs` 更新手冊。

## 部署

由許願工作室的部署功能執行（`check` → 正式建置 → `wrangler pages deploy`），這個 repo 不含部署憑證與腳本。
