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
