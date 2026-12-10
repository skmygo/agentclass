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
- 紀錄裡不能有內網 IP、主機名、家目錄路徑、token（`sbx` 會遮蔽，`check` 會再擋一次）。

### 5.3 怎麼用

| 想要的效果 | 用法 |
|---|---|
| 直接看指令與結果（大多數情況） | `<ac-run src="./runs/first-run.json"></ac-run>` |
| 只顯示其中幾步 | `<ac-run src="./runs/first-run.json" step="2-3"></ac-run>` |
| 像看人操作一樣逐步回放（適合多步驟流程） | `<ac-terminal src="./runs/first-run.json"></ac-terminal>` |
| 換參數看不同結果（預錄多組） | `<ac-playground mode="cases">`（見元件參考） |
| 在 widget 裡用實跑數據畫圖 | `ctx.runs('first-run')` 讀進來自己處理 |

文中引用輸出內容時（例如「注意第二行的 `Status: Downloaded newer image`」），要和紀錄裡的字一模一樣。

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
