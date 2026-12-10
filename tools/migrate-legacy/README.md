# tools/migrate-legacy

把舊版網站（tag `legacy-2026-12-10`，marimo 時代的 47 堂課）轉成 v2 內容格式的工具。搬遷已在 2026-12-10 完成，
轉換規則、逐課清單與丟掉的東西見 [`docs/legacy-migration.md`](../../docs/legacy-migration.md)。

**`content/courses/{genai-intro,llm-apps,local-llm,mlops}/` 現在才是正本。** 之後修改內容直接改 `unit.md`，
不要回頭改這裡的規則再重跑——重跑會把手改的內容蓋掉（都在 git 裡，可以用 `git diff` 檢查、`git checkout` 還原）。
留著這些腳本是為了：看得到每一課是怎麼轉的、要追查某段內容從哪來時可以重現。

## 檔案

| 檔案 | 用途 |
|---|---|
| `migrate.py` | 主程式：用 `git archive` 從 tag 讀舊內容（不需要 `legacy-src/`），寫出 `course.yaml`、`NOTES.md`、`units/<課>/{unit.md, legacy.css, legacy.js}` 與 `content/redirects.yaml`。內容沒變就不寫檔（冪等）。 |
| `config.py` | 四門課的標題、簡介、等級、章節名稱；依賴舊閘道的課的實驗場備註；轉址；輸出不能含的字樣。 |
| `rewrites.py` | 全部課共用的改寫規則（舊版面用語、舊網址、閘道網址與金鑰）與逐課規則的格式說明。 |
| `rewrites_<主題>.py` | 逐課規則（審稿時補的）：改寫依賴舊版面的句子、指定程式碼語言、修深色模式的顏色。 |
| `htmltree.py`、`cssscope.py` | 極簡 HTML 樹（只用標準函式庫）；把舊 `STYLE` 的選擇器限縮到 `.ac-legacy`、白底換成相容層變數。 |
| `shoot.mjs` | 審稿用：建置指定課程，逐單元截 1280／390 寬 × 淺色／深色的圖，檢查 console error、橫向溢出、舊互動點不點得動。 |
| `verify-labs.mjs` | 檢查每個實驗場連結：GitHub raw 回 200 且是 marimo notebook；molab 頁面回 200 且真的含 notebook 內容（molab 對不存在的路徑也回 200）。 |

## 用法（repo 根目錄）

```bash
python3 tools/migrate-legacy/migrate.py --only kv-cache --stdout   # 只轉一課、印出 unit.md，不寫檔
python3 tools/migrate-legacy/migrate.py --course local-llm          # 只重轉一門課（會覆寫該課的單元）
python3 tools/migrate-legacy/migrate.py --report /tmp/report.json   # 全部重轉，並輸出每課摘要
node tools/migrate-legacy/shoot.mjs --course mlops --port 3243 --only mlops-why,dvc-basics
node tools/migrate-legacy/verify-labs.mjs [--sample 8] [--json /tmp/labs.json]
```

輸出若含舊閘道網址、金鑰形狀的字串，或 `.forbidden-words`／`AC_FORBIDDEN_WORDS` 列的禁用字，`migrate.py` 會中止。
