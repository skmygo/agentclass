# CLAUDE.md

給在這個 repo 工作的 Claude Code。

## 這個 repo 是什麼

「AI 互動教室」v2：通用資訊技術課程的**靜態網站產生器＋互動元件庫＋內容**。Node（ESM），沒有前端框架。
建置結果部署到 Cloudflare Pages。教材由「許願工作室」後台（另一個私人 repo）的 AI 產生；
兩者之間的介面是 `npm run build`／`npm run check` 的參數、輸出與結束碼（見 README「指令介面」），改介面要兩邊一起改。

**repo 是公開的**：不能出現憑證、內網 IP、主機名、家目錄路徑。`npm run check` 會擋常見形狀；
額外的禁用字放 repo 根的 `.forbidden-words`（不進版控）或環境變數 `AC_FORBIDDEN_WORDS`。

## 常用指令

```bash
npm ci
npm test                                      # 單元測試（node:test）
npm run check -- [--json] [--course <id>] [--unit <c>/<u>]
npm run build -- --out dist [--base /x/] [--preview] [--json]
npm run smoke                                 # 預覽建置＋本機伺服器（127.0.0.1:3241–3249）＋Playwright 逐頁檢查＋截圖 shots/
npm run smoke -- --only '/$' --only /c/showcase/   # 只跑部分頁面（--only 可重複）；--allow-build-errors 內容有錯仍繼續
npm run demo -- <component>                   # 元件展示頁 .tmp/demo/<name>/（npm run serve -- .tmp/demo --port 3242）
npm run docs                                  # 重新組合 docs/AUTHORING.md（改了 docs/authoring/ 或元件的 AUTHORING.md 之後）
node site/dev/record-run.mjs --image ubuntu:24.04 --out <runs/x.json> -- "<指令>"…   # 在拋棄式容器錄實跑紀錄
```

## 架構重點

- `site/lib/markdown.mjs`：markdown-it ＋ 自訂 `ac-*` 區塊規則（成對標籤、不受空行影響）＋ shiki 建置期上色。
  frontmatter 換成空行後整份交給 markdown-it，所以 `token.map` 就是檔案行號 → `data-src`。
- 元件的內容模型（`meta.mjs` 的 `content`）：`markdown`（內容照 Markdown 渲染）、`json`（原樣輸出＋建置期 `fallback()` 靜態內容）。
- `site/lib/check.mjs`：所有內容規則；build 也會跑（production 只看 published 課）。
- 元件自動發現：`site/components/<name>/{element.js, meta.mjs, style.css}`；打包成一支 `_ac/ac.js` ＋ `_ac/ac.css`。
- 網址：`/`、`/category/<id>/`、`/c/<course>/`、`/c/<course>/<unit>/`、`/search/`、`404.html`。站內連結一律經 `ctx.url()` 加 base。
- 學習進度與元件狀態存在 localStorage（前綴 `ac:`），不送到伺服器。進度在 `site/client/progress-store.js`，鍵是課程 id 與單元 id：
  單元改名後舊紀錄就不算了；計數與「接著學」一律以頁面給的單元清單（`data-units`）為準。改到這裡跑 `npm run smoke:progress`。
- 單元 widget 的 `ctx`（`site/components/widget/element.js`）與 `ctx.lib`（`site/components/lib/index.js`＋`widget-kit.js`）
  是給工作室 AI 用的介面：**只增不改**（現有課程的 widget 依賴 `h()`、`ctx.reducedMotion` 是布林、`ctx.runs` 讀不到會丟錯等行為）。
  課程層級共用模組放 `content/courses/<c>/_shared/`，建置發布到 `/c/<c>/_shared/`。

## 約束

- **不外連任何 CDN**：JS／CSS／字型都自己打包；字型用系統字型堆疊。YouTube 只在讀者按下播放後才載入。
- **漸進增強**：每個元件沒有 JS 時都要可讀；390px 寬不能有橫向捲動；鍵盤可操作；淺深色都要正確。
- 改 `site/styles/`、`site/components/lib/` 是改全站：跑 `npm test` 與 `npm run smoke`，並打開 `shots/` 的截圖看過。
- 新增或改元件後跑 `npm run docs`（`npm test` 會檢查 docs/AUTHORING.md 是否同步）。
- `legacy: true` 的四門課（genai-intro、llm-apps、local-llm、mlops）是從舊版搬來的：`unit.md` 是正本，
  互動示範在 `<ac-legacy>`＋單元的 `legacy.css`／`legacy.js`；不要重跑 `tools/migrate-legacy/`（會蓋掉手改）。
  見 `docs/legacy-migration.md`。
- 這台主機是共用的：docker 容器一律帶 `agentclass.sandbox=1` label 並限制資源；不用 sudo、pkill。
  本機伺服器只綁 127.0.0.1 的 3241–3249。
- 部署由許願工作室做；不要在這個 repo 執行 `wrangler pages deploy`，不要推 `main`。
- `main` 是正式站現在的內容，只由工作室在正式部署後推進。PR 一律對 `next` 開（GitHub 預設是 `main`，要加 `--base next`），
  文件與驗收步驟也一樣：直接合進 `main` 的 commit 工作室不認得，之後的正式部署都推不動 `main`。
  已經發生時，把 `origin/main` 用 merge commit 合併進 `next`（不能 squash），再由工作室完整部署一次。
- 程式註解與 commit 訊息用中性、專業的繁體中文。
