## 7. 教學設計準則

讀者是想學會資訊技術的人：有的完全新手，有的工作中要補洞。好的單元讓他們**先動手感受，再理解原理，最後自己做一次**。

### 7.1 單元的骨架

1. **動機（1–2 段）**：這個東西解決什麼問題？讀者在哪裡會撞到它？用一個具體情境開場
   （「容器刪掉之後資料庫的資料也不見了」），不要用定義開場。
2. **第一個互動，在第一個畫面內**：讓讀者馬上操作或觀察——回放一段終端機、拖一下滑桿、點一下圖解。
   先有感覺，再講細節。
3. **觀念展開**：每個重要觀念配一個互動（模擬、逐步圖解、可改參數的計算器、對照）。
   文字負責「為什麼」，互動負責「是什麼、怎麼變」。
4. **真機驗證**：關鍵指令都附實跑紀錄，並告訴讀者要看輸出的哪個部分。
5. **常見的坑**：用 `<ac-callout type="pitfall">` 寫真正會發生的錯誤（附實跑的錯誤輸出更好）。
6. **小測驗**：3–5 題，考理解而不是背誦（「這個指令輸出的第三欄代表什麼」「如果改成 /25 會怎樣」），每題都有解說。
7. **動手練習**：`<ac-checklist>` 列出讀者在自己機器上做一次的步驟，每步可驗證（「執行後應該看到 …」）。
8. **小結與下一步**：三句話總結，連到下一個單元。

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

### 7.3 寫作風格

- 用繁體中文，語氣中性、專業、直接。一段講一件事，段落 2–4 句。
- 名詞第一次出現時給中文與原文：「容器映像（container image）」，之後統一用一種說法。
- 每個抽象說法都接一個具體例子或數字（「很慢」→「每次查詢 1.8 秒，加了索引後 3 ms」——數字要來自實測）。
- 不要寫空話（「在現代軟體開發中扮演重要角色」）、不要用表情符號、不要用驚嘆號堆情緒。
- 指令、檔名、參數用行內程式碼；按鍵用 `<kbd>Ctrl</kbd>`。
- 單元長度：讀加做 10–20 分鐘。太長就拆單元。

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
- [ ] 每個單元：開頭 1–2 段動機後馬上有一個互動；每個重要觀念都有互動；結尾有測驗與練習。
- [ ] 所有指令輸出都來自 `runs/*.json`，文中引用的輸出字句與紀錄一致。
- [ ] 自寫 widget 在 390px 寬、深色模式、只用鍵盤都能用；沒有 JS 時有替代說明。
- [ ] 連結都是相對路徑；沒有外部載入的資源。
- [ ] `course.yaml` 的 `updated` 是今天；新課先用 `status: draft`，確認過再改 `published`。
- [ ] `NOTES.md`：實跑環境（映像、版本）、每個 widget 在做什麼、已知限制、之後可以加深的方向。
