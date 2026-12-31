# 驗收步驟

這個 repo 是靜態網站產生器加課程內容，沒有資料庫、後端、登入。所有指令都在 repo 根目錄執行，
依「一 → 二 → 三」的順序做，全部跑完約 2–3 分鐘。

2026-12-24 在共用的 GPU 主機（28 核、Node 24.15、Google Chrome 143）逐步實跑過；下面的時間與數字是當時量到的，
課程增加後頁數會變多，以「失敗 0」「應檢查＝實際」為準，不要拿數字比對。

共用主機的限制：本機伺服器只用 `127.0.0.1` 的 3241–3249；不用 `sudo`、`pkill`；不動 docker。

## 一、怎麼起

需求：Node.js 20 以上、`rsync`、系統的 Google Chrome（`google-chrome --version` 有輸出；不必跑 `playwright install`）。
不需要設定檔、環境變數或憑證。

```bash
npm ci                                             # 1 秒內（54 MB），最後一行 found 0 vulnerabilities
mkdir -p .tmp
npm run build -- --out dist                        # 正式建置，約 3 秒
npm run build -- --preview --out .tmp/preview      # 預覽建置（多了草稿課），約 3 秒；第二、三段會用到
nohup npm run serve -- dist --port 3241 > .tmp/serve.log 2>&1 &
```

兩次建置都要結束碼 0，最後印 `完成 → …`（當時正式 15 門課 116 個單元、預覽 17 門課 123 個單元）。

起來了的確認：

```bash
cat .tmp/serve.log        # 要有 serving dist at http://127.0.0.1:3241/  (pid …)
for u in / /search/ /c/git-branching/why-branches/ /does-not-exist/ /c/showcase/; do
  echo "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3241$u) $u"; done
```

前三個是 200，後兩個是 404（`showcase` 是草稿課，正式建置不該有）。

記錄檔出現 `EADDRINUSE` 是埠被別人占用：把 3241 換成 3242–3249 的任一個，第三段的 `BASE` 跟著改。不要去停別人的程式。

## 二、怎麼測

都不需要憑證。前三個各約 3 秒：

```bash
npm run check             # 內容規則：最後一行「檢查通過（0 個警告）」，結束碼 0
npm test                  # 單元測試：最後的統計要 fail 0（當時 93 個全過）
FW=~/work/agentclass-next/.forbidden-words
test -s "$FW" && AC_FORBIDDEN_WORDS="$(paste -sd, "$FW")" npm run check   # 加上環境專屬禁用字再檢查一次
```

第三個**只有這台主機能跑**：禁用字清單不進版控（repo 是公開的），放在使用者的 checkout 裡，只讀、不要把內容貼出來。
沒有任何輸出就是檔案不在，代表沒檢查到，不算通過；別台可以跳過，內建規則在第一個指令已經跑過。

冒煙測試（要有 Google Chrome）：用瀏覽器逐頁開 1280／390 寬 × 淺／深色，檢查 console 錯誤、元件載入、橫向捲動、主要互動、關掉 JavaScript 仍可讀，並截圖。

只改了某一門課或某幾頁時，跑相關的頁面就好（下面這 8 頁約 20 秒，截圖在 `shots/`）：

```bash
npm run smoke -- --only '/$' --only /search/ --only /c/showcase/      # --only 是網址的一部分，結尾 $ 表示完全相同
```

改到 `site/`（產生器、元件、樣式）或不確定影響範圍時，跑全站。`npm run smoke` 不帶參數是一頁一頁跑，估計 5 分鐘以上（沒有實跑完整的一輪）；
下面把同樣的頁面分成 8 份同時跑，154 頁約 75 秒。每份用自己的副本，因為同一個資料夾同時跑兩次會互相清掉建置結果與截圖。

```bash
bash <<'EOF'
N=8
mkdir -p .tmp/shards
{ printf '%s\n' '/$' /search/ /does-not-exist/
  (cd .tmp/preview && find c category -name index.html | sort | sed 's|^|/|; s|index\.html$|$|'); } > .tmp/shards/urls
for n in $(seq 0 $((N - 1))); do (
  d=.tmp/shards/$n; mkdir -p "$d"
  rsync -a --delete site content package.json "$d"/
  only=$(awk -v n="$n" -v N="$N" 'NR%N==n {print "--only", $0}' .tmp/shards/urls)
  (cd "$d" && node site/test/smoke/smoke.mjs $only) > "$d.log" 2>&1
  echo "第 $n 份 exit=$?　$(grep '^頁面' "$d.log")　$(tail -1 "$d.log")"
) & done; wait
echo "應檢查 $(wc -l < .tmp/shards/urls) 頁，實際 $(cat .tmp/shards/[0-9].log | awk '/^頁面/{s+=$2} END{print s}') 頁"
EOF
```

算通過：8 份都是 `exit=0`、`冒煙測試全部通過`，而且最後一行「應檢查」等於「實際」。

- 有失敗：看 `.tmp/shards/<編號>.log` 結尾的清單，截圖在 `.tmp/shards/<編號>/shots/`。
- 已知警告、不算失敗：`/c/mlops/mlflow-tracing/` 露出反引號（舊課示範的內容本身就有）。
- `127.0.0.1:3241-3249 都被佔用`：8 份加上第一段的伺服器剛好用滿 9 個埠，有別人在用就把 `N` 改小。

在這台沒有跑的：

- `node site/dev/record-run.mjs`（錄製指令的實跑紀錄）會開 docker 容器，這台是共用主機，驗收時不動 docker。
  替代：已錄好的紀錄由 `npm run check` 驗格式、由冒煙測試驗播放。

## 三、怎麼看

沒有登入，也沒有帳號。學習進度存在瀏覽器的 localStorage，換瀏覽器或用無痕視窗就是全新狀態。

### 要打開的畫面

| 網址（本機 `http://127.0.0.1:3241`，正式站 `https://class.itsmygo.uk`） | 看到什麼才算對 |
|---|---|
| `/` | 標題「看得到真機輸出、摸得到觀念的資訊技術課」、右側黑底終端機卡片、分類與課程卡片；正式建置沒有「草稿」標籤 |
| `/search/?q=git reset` | 「找到 N 筆與「git reset」相關的結果」，第一筆連到 `/c/git-branching/reset-revert/`，關鍵字有底色 |
| `/c/git-branching/` | 課程名稱、章節與單元清單、學習進度條 |
| `/c/git-branching/why-branches/` | 左邊單元清單、右邊本頁目錄、中間有程式碼區塊與可操作的元件；測驗點選項會立刻判對錯 |
| `/genai-tokens/`（只有正式站） | 自動轉到 `/c/genai-intro/genai-tokens/`；本機伺服器不處理轉址，會是 404 |

再加上這次工單改到的那幾頁：1280 與 390 寬、淺色與深色都要看，不能有橫向捲動或文字看不清楚。截圖用冒煙測試產生的就可以，
加 `--all-shots` 會四種組合全截：`npm run smoke -- --only /c/<課程>/<單元>/ --all-shots`。

草稿課只在預覽建置裡看得到。冒煙測試跑完後再起（埠才夠），`http://127.0.0.1:3242/c/showcase/` 要有「草稿（只在預覽出現）」標籤，裡面有每一種元件：

```bash
nohup npm run serve -- .tmp/preview --port 3242 > .tmp/serve-preview.log 2>&1 &
```

### 實際操作一次

主機沒有螢幕時用這段：搜尋 → 答測驗 → 標記完成 → 回課程頁看進度，約 2 秒，截圖在 `.tmp/look/<主機>/`，要打開看過。
正式站改用 `export BASE=https://class.itsmygo.uk` 再跑一次（約 4 秒；用完 `unset BASE`）。

```bash
node --input-type=module <<'EOF'
import { chromium } from 'playwright';
const base = process.env.BASE || 'http://127.0.0.1:3241', out = `.tmp/look/${new URL(base).hostname}`;
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1280, height: 900 }, colorScheme: 'light' });
p.setDefaultTimeout(8000);
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const shot = (n) => p.screenshot({ path: `${out}/${n}.png` });
await p.goto(base + '/'); await shot('1-home');
await p.fill('#hero-q', 'git reset'); await p.press('#hero-q', 'Enter'); await p.waitForSelector('.search-hit');
console.log('搜尋：', await p.locator('.search-hit').count(), '筆，第一筆', await p.locator('.search-hit__title').first().innerText()); await shot('2-search');
await p.goto(base + '/c/git-branching/why-branches/');
const q = p.locator('ac-quiz .ac-quiz__q').first(); await q.locator('input[type=radio]').first().check({ force: true });
await q.scrollIntoViewIfNeeded(); console.log('測驗：', await q.locator('.ac-quiz__verdict').innerText()); await shot('3-quiz');
const done = p.locator('[data-complete]'); await done.click(); console.log('完成按鈕：', await done.innerText()); await shot('4-done');
await p.goto(base + '/c/git-branching/'); console.log('課程頁進度：', (await p.locator('main').innerText()).match(/已完成 \d+／\d+/)?.[0]); await shot('5-course');
console.log('console 錯誤：', errs.length, errs.join(' | ')); await b.close();
EOF
```

算對：搜尋有結果、測驗顯示「還不對」（故意選第一個錯的選項，而且沒有直接露出正確答案）、按鈕變成「已完成（再按一次取消）」、進度「已完成 1／N」（N 是這門課的單元數）、console 錯誤 0。
正式站由 `next` 分支建置，部署後 `main` 會跟上：從 `main` 建置的內容要和正式站相同；從 `next` 或工作分支建置的可能比正式站新，標題與單元數不同是正常的。

### 上線後的確認

這個 repo 不能自己部署：部署由許願工作室（另一個 repo）做，這裡沒有 `wrangler`，也沒有 Cloudflare 憑證；`CLAUDE.md` 也規定不在這裡部署。
替代做法是確認線上內容等於 `main`：在工單合併、工作室部署完之後，從最新的 `main` 重做一次正式建置，再逐頁比對（145 頁約 3 秒）。
工單還沒上線時，改到的頁面本來就會不同，這一步先不用做。

```bash
node --input-type=module <<'EOF'
import { readdirSync, readFileSync } from 'node:fs';
const pages = readdirSync('dist', { recursive: true }).filter((f) => f.endsWith('.html')).sort();
// Cloudflare 會把頁面裡的信箱字串改成遮蔽連結並插入一支解碼程式，比對前先還原
const dec = (h) => { const b = Buffer.from(h, 'hex'); return Buffer.from(b.subarray(1).map((x) => x ^ b[0])).toString(); };
const undo = (s) => s.replace(/<a href="\/cdn-cgi\/l\/email-protection" class="__cf_email__" data-cfemail="(\w+)">.*?<\/a>/g, (_, h) => dec(h))
  .replace(/<script data-cfasync="false" src="\/cdn-cgi\/scripts\/[^>]*><\/script>/g, '');
const bad = []; let i = 0;
await Promise.all(Array.from({ length: 16 }, async () => { while (i < pages.length) { const f = pages[i++];
  const r = await fetch(`https://class.itsmygo.uk/${f === '404.html' ? 'does-not-exist/' : f.replace(/index\.html$/, '')}`);
  if (undo(await r.text()) !== readFileSync(`dist/${f}`, 'utf8')) bad.push(`${r.status} ${f}`); } }));
console.log(`比對 ${pages.length} 頁，不同 ${bad.length} 頁`); bad.forEach((b) => console.log('  ' + b)); process.exit(bad.length ? 1 : 0);
EOF
```

算對：`不同 0 頁`，結束碼 0。接著用上面的操作腳本對正式站跑一次。

### 收尾

只停自己起的伺服器（pid 在記錄檔裡）；沒起預覽站時第二個檔案不存在，會略過：

```bash
for f in .tmp/serve.log .tmp/serve-preview.log; do
  pid=$(sed -n 's/.*(pid \([0-9]*\)).*/\1/p' "$f" 2>/dev/null); [ -n "$pid" ] && kill "$pid"; done
git status --short        # 應該沒有任何輸出：dist/、shots/、.tmp/、node_modules/ 都不進版控
```

`.tmp/` 跑完全站約 900 MB，不用的時候可以刪（刪除時寫完整的絕對路徑）。
