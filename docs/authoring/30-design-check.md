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
