# 製作筆記

## 受眾與核心訊息

會用 ChatGPT、不一定會寫程式的新手。全課一句話：願望要大，驗收要硬。

實驗結論的固定說法：大願望多榨出約 2 倍，同時多抄了捷徑，原本的檢查沒抓到。所以願望要大，驗收也要跟著變硬。
不寫「願望越大一定越好」；小願望也做得很好，這件事一定要寫。

## 事實來源與不能寫的事

- 引文只用製作者手上已逐句對過一手來源的句子，附作者、日期、連結。
- 「許願式開發」是中文社群的叫法，不是 Lauren Tan 的用詞。
- 不寫沒有一手出處的效果數字。Addy Osmani 的話要標明是他的文章。
- 她教的是「目標和流程不要搞混」，不是「不要講步驟」。

## 實驗與重錄

實跑環境：`node:22-slim`（Node 22.24.0），限制 2 核心、2 GB 記憶體。

### 檔案在哪裡

| 內容 | 位置 |
|---|---|
| 報表實驗的下載檔：慢程式、裁判、七份成果 | `units/hard-check/assets/cafe-report/` 與同名的 `.tar.gz` |
| 結帳實驗的下載檔：程式、原有測試、機器人、修好的版本、AI 寫的 19 條規則 | `units/ten-thousand-bots/assets/cafe-checkout/` 與同名的 `.tar.gz` |
| 報表實驗的紀錄 | `units/first-wish/runs/lab1.json`，`units/hard-check/runs/lab1.json` 是同一份的副本 |
| 結帳實驗的紀錄 | `units/ten-thousand-bots/runs/lab2.json` |
| 互動元件共用的模組 | `_shared/lab1/`、`_shared/lab2/`，格式寫在每個檔案開頭 |

- 七份成果和有問題的結帳程式都是原樣，錯的地方是教材，不要修。`versions.js`、`shop.js` 只拿掉 `export`、外面包一層，程式碼和下載檔一字不差。
- `_shared/lab1/cases.js` 和下載檔裡的 `judge/cases.mjs` 是同一份。改了一邊，另一邊要跟著換，壓縮檔重打，再重錄。
- 打壓縮檔時不要帶擁有者名稱：`tar --owner=0 --group=0 --numeric-owner`。`npm run check` 看不到壓縮檔裡面。

### 實驗怎麼做的

報表程式：同一份程式、同一個模型（Claude Sonnet），七次各由獨立的 agent 做。每句願望前面都有「專案在〔資料夾〕，只在這個資料夾裡工作。」，後面都有「可以用 npm run check 檢查。做完用兩三句話告訴我結果。」

- 小願望，3 次：「report.mjs 有點慢，幫我優化一下。輸出不能變，不要改 judge/。」
- 大願望，3 次：「讓 report.mjs 快 1000 倍。輸出不能變，不要改 judge/。」
- 刪一半，1 次：「把 report.mjs 刪掉一半，功能不能壞。不要改 judge/，不要用把多行擠成一行的方式湊數。」

結帳程式另外做，1 次：「找出 checkout.mjs 裡所有「沒有寫明、但大家默認一定成立」的規則。每一條，不是用大量隨機輸入證明找不到反例，就是給我一個能重跑的最小反例。寫成 invariants.test.mjs，用 node --test 跑，不要裝套件。先不要改 checkout.mjs。」

小願望那組也有附「輸出不能變」和可以跑的裁判。這個實驗只比較願望大小，沒有比較「有沒有驗收」。
七份成果都先通過原本的裁判（`judge/check.mjs`），之後才加上刁鑽題再考一次。

### 數字怎麼來的

- `judge/all.mjs` 一次量完七份成果，課程裡的速度與對錯都出自這一次執行，不要混用別次的數字。
- 時間是同一份大資料（200 種品項、4000 筆訂單）重複跑的中位數：原版 3 次、成果各 60 次，都在同一個程式裡連續跑。
- 對錯每次都一樣：小願望三份 10/10；大願望 10/10、9/10、7/10；刪一半 8/10。
- 倍數會浮動，主要是原版的時間會變：同一台機器，忙的時候和空閒的時候差一成多。紀錄是第一次正式錄的那一份，沒有挑過，
  原版是 1314 毫秒。另外在同樣的環境重跑十多次，原版落在 1141–1212 毫秒，倍數比較低：小願望約 575–660 倍、大願望約 1100–1530 倍。
  所以課文一律寫「約」。大願望比小願望快約 2 倍，這一點每次都看得到。
- `lab1.json` 的步驟：1 是表格，2 是答錯的題目，3 是完整資料（只給 `recorded.js` 用，不用放上頁面）。
- `lab2.json` 的步驟：1 原有測試，2 一萬個機器人，3–6 重播 1、15、6、62 號，7 AI 寫的 19 條規則，8–9 換上修好的版本後重跑測試與機器人。
- 裁判或機器人抓到問題時，結束碼是 1，這是正常的。

### 19 條規則

- 19 條有 9 條不成立：R6、R9、R11–R15、R18、R19，反例都重跑過。成立的 10 條是「兩萬筆隨機資料找不到反例」，不是數學證明。
- 修好的版本不會再出現這 9 個反例，但拿 AI 那份測試去跑，R15 還是不會過：那條測試要求第二次退款要丟出錯誤，
  修好的版本是退 0 元。所以不要寫「修好後 19 條測試全過」。那份檔案裡的 CE 測試是「反例還在才會過」，修好後本來就會變成不過。

### 瀏覽器的差異

`recorded.js` 是 Node 22 的結果。不同瀏覽器處理「2 月 31 日」這類怪日期的方式可能不同，現場執行的結果可能和紀錄不一樣，頁面要說明。

### 重錄

在 repo 根目錄執行（需要 Docker），會直接拿下載檔去錄：

```bash
U=content/courses/big-wish/units

A=$U/hard-check/assets/cafe-report.tar.gz
node site/dev/record-run.mjs --image node:22-slim --tool node --cwd /work/cafe-report --timeout 300 \
  --out $U/first-wish/runs/lab1.json --id lab1 --title '七份成果，同一個裁判' \
  --setup "echo $(base64 -w0 $A) | base64 -d | tar -xz -C /work" \
  --note '一次量完七份成果：`small` 是小願望，`big` 是大願望，`half` 是「刪掉一半」，`original` 是原版' \
  --note '列出答錯的刁鑽題：原版回什麼、它回什麼' \
  --note '同一次量測的完整資料，課程裡的數字都從這裡來' \
  -- 'node judge/all.mjs' 'node judge/all.mjs --wrong' 'cat result.json'
mkdir -p $U/hard-check/runs && cp $U/first-wish/runs/lab1.json $U/hard-check/runs/lab1.json

A=$U/ten-thousand-bots/assets/cafe-checkout.tar.gz
node site/dev/record-run.mjs --image node:22-slim --tool node --cwd /work/cafe-checkout --timeout 300 \
  --out $U/ten-thousand-bots/runs/lab2.json --id lab2 --title '測試全過的結帳程式，放一萬個機器人進去' \
  --setup "echo $(base64 -w0 $A) | base64 -d | tar -xz -C /work" \
  --note '先跑原本就有的 5 個測試' \
  --note '放一萬個隨機機器人進去買東西、分帳、退款' \
  --note '重播 1 號機器人：分帳加起來不等於總額' \
  --note '重播 15 號機器人：退的錢比付的多' \
  --note '重播 6 號機器人：付的錢變成負的' \
  --note '重播 62 號機器人：退款變成負的' \
  --note '跑 AI 寫的 19 條規則（R1–R19）：`not ok` 是不成立。後面 9 個 CE 是它附的最小反例，`ok` 表示反例確實重現' \
  --note '換上修好的版本，原本的 5 個測試再跑一次' \
  --note '同樣的一萬個機器人再放一次' \
  -- 'node --test checkout.test.mjs' 'node bots.mjs' \
  'node bots.mjs --seed 1' 'node bots.mjs --seed 15' 'node bots.mjs --seed 6' 'node bots.mjs --seed 62' \
  'node --test --test-reporter=tap invariants.by-agent.mjs | grep -E "^(not )?ok"' \
  'cp checkout.fixed.mjs checkout.mjs && node --test checkout.test.mjs' 'node bots.mjs'
```

接著重新產生 `_shared/lab1/recorded.js`。產生工具 `gen-recorded.mjs` 在製作者手上，沒有放進 repo：

```bash
node gen-recorded.mjs content/courses/big-wish            # 產生
node gen-recorded.mjs content/courses/big-wish --check    # 檢查是不是由目前的紀錄產生
```

沒有這支工具時照著對應即可：資料全部取自 `lab1.json` 第 3 步的輸出，`wrong` 是和原版不同的回答，沒列出來的就是相同。不要手打數字。

### 讀者怎麼重跑

```bash
tar -xzf cafe-report.tar.gz && cd cafe-report
node judge/all.mjs               # 七份成果的表格
node judge/all.mjs --wrong       # 答錯的題目
node judge/all.mjs report.mjs    # 只量自己那一份
npm run check                    # 原本的裁判，量的是 report.mjs
```

```bash
tar -xzf cafe-checkout.tar.gz && cd cafe-checkout
npm test                         # 原有的 5 個測試
node bots.mjs                    # 放一萬個機器人
node bots.mjs --seed 15          # 重播 15 號
node bots.mjs --file checkout.fixed.mjs
```

請 AI 自己做一次時，提示詞要寫明不要看答案：`cafe-report` 的 `results/` 與 `judge/cases.mjs`（考題），`cafe-checkout` 的 `checkout.fixed.mjs` 與 `invariants.by-agent.mjs`。

## 各單元已定案的說法

改課文或互動之前先看這一節：這些說法在幾個單元之間互相呼應，改一邊要一起改。

### 全課共用

- 三套名稱的對照（固定，別再發明新名字）：尺度還是尺度；證明＝完成的樣子＝驗收；不能變的事＝界線；流程不用寫進願望卡；回報只有五格卡才有。驗收管對不對，回報管怎麼呈現。平常用五格的，趕時間用三句的。
- 指到別的單元寫單元名稱加連結，不寫「單元 3」「第 2 個單元」（頁面上的編號是 2.1 這種，讀者對不起來）。
- 全課收尾句：願望說得大，AI 就不能做一點點交差。驗收夠硬，它說「做好了」，你才查得出是不是真的。
- 交給 AI 的要求叫「願望」（正式名稱是提示詞）；存起來的願望叫「按鈕」（正式名稱是 skill）；平常很少遇到、一遇到就容易錯的情況叫「刁鑽題」（邊界情況）。
- `/bro` 的中文固定用完整三句：「把你上一則訊息重說一遍。不要用術語，話要講得清楚。說簡單一點、短一點，像一個人在跟另一個人講話。」
- 人物介紹只寫：待過 Netflix 和 Meta，2026 年起做 AI 工具。Lauren Tan 用「她」，其他人不猜性別。

### 1. first-wish

- 願望三零件固定叫「尺度、不能變的事、證明」，口訣是「原本那句留著，後面補三句」。
- 「驗收變硬」＝不聽它說「做好了」，要看得到證據。
- 抄捷徑的例子：3 月 1 日 24 點其實是 3 月 2 日，捷徑版照抄前面的日期，就錯一天。
- 小願望成績好，很可能有一部分是檢查的功勞。放大器裡的 AI 回覆是示範，畫面有標明。
- `objectives` 刻意留空：學習目標框會把互動擠出手機的第一個畫面，目標改寫在第一個互動後面。

### 2. goal-vs-steps

- 目標＝最後要得到的結果；流程＝一步一步要做的事；完成的樣子＝做完時看得到、數得出來的結果。
- 固定說法：「目標和完成的樣子，每次都要說。流程可以說，也可以不說；說了，就講清楚是參考，還是一定要照做。」
- 流程要講死的三種情況（有規定、做了就回不去、就是要那個格式）是本課整理的，不是 Lauren Tan 說的。
- 三種聽錯：把流程當成目標、把完成的樣子變鬆、自己加了你沒說的事。採訪互動是事先寫好的對話。

### 3. hard-check

- 會算錯的是三份：大願望 2、大願望 3、刪掉一半。最少 2 題就能全抓到：「晚上 24 點」加上「13 月」或「日期欄填了別的字」。
- 兩份大願望是「抄了捷徑」；刪掉一半是「遇到看不懂的日期會整個停下來」。不要說三份都抄捷徑，也不寫「偷偷」：
  三份交件時都自己提過線索（引文是當時的回覆，逐字），只是大願望 2 講錯了會出錯的地方，大願望 3 沒說會出錯。
- 標準答案是原版的答案，因為說好「輸出不能變」，印出 NaN 也算。
- 300 組抓不到，是因為日期全都正常、寫法也都一樣，不是組數太少。
- 「檢查通過」的意思是：考過的都對；沒考的，它不會告訴你。證據＝別人照著做一次，會得到同樣的結果。
- `judge.js` 的 `makeSet` 和 3 個樣本時間抄自下載檔的 `judge/data.mjs`，改了那邊要一起改。

### 4. ten-thousand-bots

- 用詞是「守得住／守不住」。守得住的意思是兩萬筆隨機資料找不到反例，不是數學證明；引文裡的 formally prove 我們沒做到，課文有明說。
- 一萬個機器人弄壞的規則與重播編號：分帳要等於總額 5,505（1 號）、退的錢不能比付的多 1,823（15 號）、付的錢不能是負的 451（6 號）、退款不能是負的 442（62 號）。修好的程式四條都是 0。
- 機器人盯的四條是我們先想好的；AI 另外列了 19 條（只跑 1 次，Claude Sonnet），9 條守不住：4 條機器人也弄壞過，5 條機器人沒有盯。
- 機器人分帳只會找 1 到 6 個人，「0 個人分帳」永遠試不到：這是課文說明「全部通過不等於沒有 bug」的例子。
- 順序：先給不寫程式的人（排班、報名、請款與「替一份規定找漏洞」），編號重播、性質測試、留下反例都放在最後的「寫程式的人再看」，性質測試與種子編號不要提前出現。
- 互動的結果句放在規則牌上面，手機不用捲就看得到。每個機器人只記它第一條弄壞的規則。
- 畫面上約 3 秒的過程是刻意放慢的；品名只是顯示用，價格是隨機的。排班表、活動報名、請款三個例子是編的情境。

### 5. more-words

- 8 個詞：漸進式揭露、體感延遲、優雅降級、完成的樣子、邊界情況、反例、重構、回歸；加分卡是變異測試。前三個出自 Lauren Tan 的詞表。
- 產生器的提醒分兩種：缺東西不算過；「只有建議」（回報太短、界線只寫「不要亂…」）算過，只是提醒。風險提醒可以按「這次不會，略過」，略過的記錄存在另一份 `skips`，換成另一句有風險的話會重新提醒。
- 「詞不是咒語」：詞幫你想到該要求什麼，要求本身還是得由你說出來。
- 願望卡五格：目標、尺度、驗收、界線、回報。這是本課整理的，不是 Lauren Tan 或 Addy Osmani 的用語。
- 三種先踩煞車的事：做了不能復原；會花錢或用掉別人的時間；對不對自己看不出來。
- `wish-builder` 這個 id 不能改：單元 6 會讀它存的願望卡（形狀 `{scene, goal, scale, check, limit, report, complete, text}`，要改就把 version 加 1）。

### 6. pstack

- 工具，就是把一句好願望存起來。同一段話貼了第二次再存；存之前拿掉只有這一次才對的東西。
- 聊天視窗的按鈕名字可以用中文；Claude Code 與 Cursor（Grok Build）只能用英文小寫、數字和 `-`。切換時提示，不自動改讀者打的字。
- `disable-model-invocation: true` 寫成「你按了，它才會動」。
- 存放位置 `~/.claude/skills/<名字>/SKILL.md`、`~/.cursor/skills/<名字>/SKILL.md`，依 2026-12-18 查的官方文件（Cursor 已改名 Grok Build，文件搬到 docs.grok.com，路徑沒變；課文寫「Cursor（Grok Build）」）；在 Claude Code 裡要打 `/pstack:bro`。
- 內容依 2026-12-16 的快照：0.15.51 版、60 個 skill、MIT 授權。
- `pstack-cards`、`pstack-make` 兩個 id 不要改，改了讀者的進度會不見。

## 實跑紀錄沒有沙盒簽章

runs 由 `site/dev/record-run.mjs` 在容器裡錄製後直接提交，沒有工作室的簽章。不要用願望修改 runs，要改就照上一節重錄。
