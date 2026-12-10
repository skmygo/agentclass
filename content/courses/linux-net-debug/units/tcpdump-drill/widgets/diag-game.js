// 診斷遊戲：每一關是實驗室裡一個沒說破的故障。讀者看症狀、從工具箱挑下一個指令，
// 每個指令的輸出都取自 runs/case-<關卡>.json 的真機紀錄；找到證據後選出根因。
// 指令與輸出一律從紀錄讀取，這裡只寫情境說明、每個指令在該關的解讀與根因選項。
const CSS = `
.dg { display: grid; gap: .8rem; }
.dg-cases { display: flex; flex-wrap: wrap; gap: .35rem; }
.dg-cases button { min-height: 36px; padding: .3rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: 999px;
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .85rem; cursor: pointer; }
.dg-cases button[aria-pressed="true"] { background: var(--ac-accent); border-color: var(--ac-accent); color: var(--ac-accent-fg); }
.dg-cases button .dg-ok { margin-left: .3rem; font-weight: 700; }
.dg button:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.dg-story { margin: 0; font-size: .95rem; line-height: 1.75; }
.dg-term { margin: 0; padding: .6rem .75rem; border-radius: var(--ac-radius-sm); background: var(--ac-term-bg); color: var(--ac-term-fg);
  font-family: var(--ac-font-mono); font-size: .8rem; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; max-height: 22em; overflow-y: auto; }
.dg-term .dg-p { color: var(--ac-term-prompt); }
.dg-term .dg-m { color: var(--ac-term-muted); }
.dg-h { margin: 0; font-size: .82rem; font-weight: 700; color: var(--ac-fg-muted); letter-spacing: .02em; }
.dg-tools { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .6rem; }
.dg-host { display: grid; gap: .35rem; align-content: start; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .5rem; }
.dg-host__name { font-weight: 700; font-size: .85rem; }
.dg-host__name small { font-weight: 400; color: var(--ac-fg-subtle); font-family: var(--ac-font-mono); font-size: .75rem; margin-left: .3rem; }
.dg-tool { display: block; width: 100%; min-height: 36px; padding: .35rem .5rem; text-align: left; border: 1px solid var(--ac-border-strong);
  border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font-family: var(--ac-font-mono); font-size: .76rem;
  line-height: 1.4; overflow-wrap: anywhere; cursor: pointer; }
.dg-tool:hover { border-color: var(--ac-accent); }
.dg-tool.is-used { background: var(--ac-surface); color: var(--ac-fg-muted); }
.dg-tool.is-used::after { content: " ✓"; color: var(--ac-ok); font-family: var(--ac-font-sans); }
.dg-bar { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; font-size: .85rem; color: var(--ac-fg-muted); }
.dg-bar .ac-btn { min-height: 36px; }
.dg-bar__count { font-variant-numeric: tabular-nums; }
.dg-log { display: grid; gap: .6rem; margin: 0; padding: 0; list-style: none; }
.dg-entry { display: grid; gap: .35rem; }
.dg-hint { margin: 0; padding: .5rem .7rem; border-left: 3px solid var(--ac-border-strong); background: var(--ac-surface);
  border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; font-size: .9rem; line-height: 1.7; }
.dg-hint.is-key { border-left-color: var(--ac-accent); background: var(--ac-accent-soft); }
.dg-hint code, .dg-verdict code, .dg-story code { font-family: var(--ac-font-mono); font-size: .88em; }
.dg-causes { display: flex; flex-wrap: wrap; gap: .35rem; }
.dg-causes button { min-height: 36px; padding: .3rem .65rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .85rem; cursor: pointer; }
.dg-causes button.is-wrong { border-color: var(--ac-danger); color: var(--ac-danger); text-decoration: line-through; }
.dg-causes button.is-right { border-color: var(--ac-ok); background: var(--ac-ok-soft); color: var(--ac-fg); font-weight: 700; }
.dg-verdict { margin: 0; padding: .65rem .85rem; border-radius: var(--ac-radius-sm); font-size: .92rem; line-height: 1.75; border: 1px solid var(--ac-border); }
.dg-verdict.is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.dg-verdict.is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.dg-verdict strong { display: block; margin-bottom: .15rem; }
.dg-pred { display: grid; gap: .45rem; padding: .6rem .75rem; border: 2px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.dg-pred p { margin: 0; font-size: .92rem; line-height: 1.7; }
.dg-pred code { font-family: var(--ac-font-mono); font-size: .88em; overflow-wrap: anywhere; }
.dg-pred__btns { display: flex; flex-wrap: wrap; gap: .4rem; }
.dg-pred__btns button { min-height: 36px; padding: .3rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .88rem; cursor: pointer; }
.dg-predtag { margin: 0; font-size: .82rem; color: var(--ac-fg-muted); }
.dg-predtag.is-hit { color: var(--ac-ok); font-weight: 700; } .dg-predtag.is-miss { color: var(--ac-danger); font-weight: 700; }
.dg-budget { font-variant-numeric: tabular-nums; }
.dg-budget.is-over { color: var(--ac-danger); font-weight: 700; }
.dg-empty { margin: 0; font-size: .88rem; color: var(--ac-fg-subtle); }
@container (max-width: 640px) {
  .dg-tools { grid-template-columns: 1fr; }
}
.dg-path { display: grid; gap: .25rem; margin-top: .45rem; font-size: .86rem; }
.dg-path__row { display: grid; grid-template-columns: 5.5rem minmax(0, 1fr); gap: .4rem; align-items: baseline; }
.dg-path__row > span:first-child { font-weight: 700; color: var(--ac-fg-muted); }
.dg-path code { font-family: var(--ac-font-mono); font-size: .86em; overflow-wrap: anywhere; }
@container (max-width: 640px) {
  .dg-path__row { grid-template-columns: 1fr; gap: .1rem; }
}
`;

const HOSTS = {
  client: { name: 'client', ip: '192.168.77.10' },
  router: { name: 'router', ip: '.77.254／.88.254' },
  web: { name: 'web', ip: '192.168.88.20' },
};

// 工具箱：step 是 case-*.json 裡的第幾步（1 起算；第 1 步是症狀）
const TOOLS = [
  { step: 2, host: 'client' }, { step: 3, host: 'client' }, { step: 4, host: 'client' },
  { step: 5, host: 'client' }, { step: 6, host: 'client' },
  { step: 7, host: 'router' }, { step: 8, host: 'router' },
  { step: 9, host: 'web' }, { step: 10, host: 'web' }, { step: 11, host: 'web' }, { step: 12, host: 'web' },
];

const BUDGET = 5; // 每關建議的指令預算
const PRED = { same: '和正常時一樣', diff: '和正常時不一樣', unsure: '不確定' };

const CAUSES = [
  { id: 'link', label: 'client 的網卡或位址有問題' },
  { id: 'gw', label: 'client 的路由（閘道）錯了' },
  { id: 'name', label: '名稱解析拿到錯的位址' },
  { id: 'listen', label: 'web 的服務沒有對外聽' },
  { id: 'fwd', label: 'router 擋掉了轉送' },
  { id: 'fw', label: 'web 的防火牆擋掉了' },
  { id: 'ret', label: 'web 回不了 client（回程路由）' },
  { id: 'loss', label: '線路掉包' },
];

// 每一關：讀者看到的情境、根因、關鍵證據（step）、每個指令在這一關的解讀
const OK_LINK = '介面 `UP`、位址是 `192.168.77.10/24`，網卡與位址沒問題。';
const OK_ROUTE = '要去 192.168.88.20 會交給 router（`via 192.168.77.254`），client 的路由正常。';
const OK_NAME = '`web.lab` 解析成 `192.168.88.20`，正確。';
const OK_FWD = 'FORWARD 鏈沒有任何規則，router 沒有擋轉送。';
const OK_TC = '`noqueue` 是預設值：這張網卡沒有被加上延遲或掉包。';
const OK_SS = 'nginx 聽在 `0.0.0.0:80`，對所有位址開放，服務本身正常。';
const OK_RET = 'web 回 client 會交給 router（`via 192.168.88.254`），回程路由正常。';
const OK_IN = 'INPUT 鏈是空的，web 的防火牆沒有擋東西。';

const CASES = [
  {
    id: 'a', diff: [6, 9, 10], path: [6, 9], pathWhy: '`nc` 立刻被拒絕（0 ms）＝網路通、對方沒在聽 → 直接到 web 看 `ss -tlnp`。', label: '關卡 1', answer: 'listen', key: [9],
    story: '使用者回報：「網站打不開，一按就說連不上。」你在 client 上重現了一次：',
    hints: {
      2: OK_LINK, 3: OK_ROUTE, 4: OK_NAME,
      5: 'ping 得通，`ttl=63` 表示經過一個路由器。IP 層到 web 是通的。',
      6: '**Connection refused**：web 明確回了「拒絕」。網路是通的，問題在 web 上的服務（或防火牆用 REJECT）。',
      7: OK_FWD, 8: OK_TC,
      9: '**找到了**：nginx 聽在 `127.0.0.1:80`，只接受 web 自己連自己。從外面送到 192.168.88.20:80 的 SYN 找不到聽它的程式，核心就回 RST。',
      10: 'SYN 有到 web，web 立刻回 `[R.]`（RST）。封包層面證實「對方拒絕」。',
      11: OK_RET, 12: OK_IN,
    },
    explain: '設定檔的 `listen 80` 被改成 `listen 127.0.0.1:80`。修法：改回 `listen 80` 再重啟 nginx。判斷順序：**0 ms 就被拒絕 → 網路是通的 → 到伺服器上用 `ss -tlnp` 看 Local Address**。',
  },
  {
    id: 'b', diff: [6, 7, 10], path: [6, 10, 7], pathWhy: '`nc` 逾時＝封包消失 → 在終點 web 抓封包，一個都沒有 → 往前一站看 router 的 FORWARD 計數器。', label: '關卡 2', answer: 'fwd', key: [10, 7],
    story: '使用者回報：「網站轉很久，最後顯示逾時。」你在 client 上重現了一次：',
    hints: {
      2: OK_LINK, 3: OK_ROUTE, 4: OK_NAME,
      5: 'ping 完全正常。但 ping 走的是 ICMP，不代表 TCP 80 也過得去——防火牆常常只擋特定的埠。',
      6: '`timed out`：SYN 送出去，沒有任何回應。可能在路上被丟掉，也可能回程出了問題。下一步要找出封包停在哪一站。',
      7: '**找到了**：FORWARD 鏈有一條 `DROP tcp dpt:80`，計數器顯示已經丟了 8 個封包——client 的 SYN 在 router 就被丟掉了。',
      8: OK_TC, 9: OK_SS,
      10: '**重要線索**：同時在 client 發出連線，web 的 eth0 在 8 秒內一個封包都沒收到（被 `timeout` 結束，所以結束碼是 124）。SYN 沒有到達 web，問題在 web **之前**。',
      11: OK_RET, 12: OK_IN,
    },
    explain: 'router 上被加了 `iptables -A FORWARD -p tcp --dport 80 -j DROP`。判斷順序：**逾時 → 在終點抓封包 → 終點沒看到 SYN → 往前一站（router）查**。',
  },
  {
    id: 'c', diff: [4, 5, 6, 10], path: [3, 4], pathWhy: '約 3 秒連不上，路由卻正常 → 懷疑「要去的位址」本身：`getent hosts` 看程式拿到哪個 IP。', label: '關卡 3', answer: 'name', key: [4],
    story: '使用者回報：「網站打不開，等了幾秒才出現錯誤。」你在 client 上重現了一次：',
    hints: {
      2: OK_LINK,
      3: '去 192.168.88.20 的路由正常。但 curl 真的是要去 192.168.88.20 嗎？',
      4: '**找到了**：`web.lab` 被解析成 `192.168.88.99`，不是 web 的 `192.168.88.20`。',
      5: '**找到了**：ping 的第一行寫著 `web.lab (192.168.88.99)`；router 回報 `Destination Host Unreachable`——那個位址沒有機器。',
      6: '`No route to host`（約 2 秒）：router 在 dmz 網段用 ARP 找不到 192.168.88.99，回了 ICMP「主機不可達」。注意錯誤訊息裡的位址。',
      7: OK_FWD, 8: OK_TC, 9: OK_SS,
      10: 'web 一個封包都沒收到——因為 client 根本不是送給它。',
      11: OK_RET, 12: OK_IN,
    },
    explain: 'client 的 `/etc/hosts` 有一行過時的 `192.168.88.99 web.lab`，比 DNS 優先。用 `dig` 查會拿到正確的 192.168.88.20（dig 不看 /etc/hosts），很容易誤判；要用 `getent hosts` 看程式實際拿到的位址。',
  },
  {
    id: 'd', diff: [8], path: [8], pathWhy: '「時快時慢」而且有時完全正常 → 設定沒壞，是路況：直接看路上的 router 有沒有被加上 `netem`。', label: '關卡 4', answer: 'loss', key: [8],
    story: '使用者回報：「網站時快時慢，有時候要等一秒多。」你在 client 上連續連了 6 次，印出每次的總耗時（秒）：',
    hints: {
      2: OK_LINK, 3: OK_ROUTE, 4: OK_NAME,
      5: '4 個 ping 剛好全部回來。掉包是機率性的，4 個樣本看不出來；要用 `ping -c 50 -i 0.2 -q` 這種大量測試，看統計的 packet loss。',
      6: 'nc 一次就連上了。偶發的問題，單次測試常常是正常的。',
      7: OK_FWD,
      8: '**找到了**：router 的 eth1 被掛了 `netem loss 30%`——往 web 的封包有 30% 會被丟掉。',
      9: OK_SS,
      10: '這一次運氣好，三向交握一次就完成了。抓一次封包不一定看得到重送。',
      11: OK_RET, 12: OK_IN,
    },
    explain: '6 次裡有 4 次約 **1.0 秒**、1 次約 **0.2 秒**，只有 1 次是正常的 0.001 秒。1 秒是 SYN 遺失後的重送間隔，0.2 秒是資料封包遺失後的重送（Linux 的最小重送逾時是 200 ms）。看到耗時是「固定間隔的倍數」，就要懷疑掉包。修法：在 router 上 `tc qdisc del dev eth1 root`。',
  },
  {
    id: 'e', diff: [5, 6, 10, 11], path: [6, 10, 11], pathWhy: '`nc` 逾時 → 在終點 web 抓封包，SYN 有到卻沒回 → 查 web 自己的回程路由。', label: '關卡 5', answer: 'ret', key: [10, 11],
    story: '使用者回報：「網站轉很久，最後顯示逾時。」（跟關卡 2 一樣？）你在 client 上重現了一次：',
    hints: {
      2: OK_LINK, 3: OK_ROUTE, 4: OK_NAME,
      5: 'ping 也完全不通。但 client 這邊的位址、路由、名稱都正常——問題可能在對面。',
      6: '`timed out`：SYN 沒有得到任何回應。',
      7: OK_FWD, 8: OK_TC, 9: OK_SS,
      10: '**重要線索**：SYN 有到 web（同一個 seq 重送了 3 次），但 web 一個封包都沒回。問題在 web 自己身上。',
      11: '**找到了**：`Network is unreachable`——web 沒有回 192.168.77.0/24 的路，預設路由不見了。',
      12: 'INPUT 鏈是空的，不是 web 的防火牆。',
    },
    explain: 'web 的預設路由被刪了。client 看到的症狀和關卡 2 一字不差，但 web 上的 tcpdump 看得到 SYN——所以查 web 自己：防火牆是空的、回程路由沒有。（這台的 `rp_filter` 會在收到 SYN 時就因為「找不到回去的路」把它丟掉，細節見本單元「同樣是逾時，封包停在哪裡」一節的情境乙。）',
  },
];

export async function mount(el, ctx) {
  const { h, inlineMd, escapeHtml } = ctx.lib;
  const runs = {};
  await Promise.all(CASES.map(async (c) => { runs[c.id] = await ctx.runs(`case-${c.id}`); }));
  el.append(h('style', {}, CSS));

  // 狀態：{ [caseId]: { used: [step…], wrong: [causeId…], solved: bool } }
  const progress = ctx.state.get('progress', {});
  const st = (id) => (progress[id] ||= { used: [], wrong: [], solved: false });
  const save = () => ctx.state.set('progress', progress);
  let cur = CASES.find((c) => c.id === ctx.state.get('case', 'a')) || CASES[0];

  const caseBar = h('div', { class: 'dg-cases', role: 'group', 'aria-label': '選擇關卡' });
  const caseBtns = CASES.map((c) => {
    const b = h('button', { type: 'button', 'aria-pressed': 'false' });
    b.addEventListener('click', () => select(c), { signal: ctx.signal });
    caseBar.append(b);
    return b;
  });
  const story = h('p', { class: 'dg-story' });
  const symptom = h('pre', { class: 'dg-term', 'aria-label': '症狀：client 上的真機輸出' });
  const tools = h('div', { class: 'dg-tools' });
  const count = h('span', { class: 'dg-bar__count', 'aria-live': 'polite' });
  const btnReset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost' }, '重玩這一關');
  const log = h('ol', { class: 'dg-log', 'aria-label': '調查紀錄', 'aria-live': 'polite' });
  const predBox = h('div', { 'aria-live': 'polite' });
  const causes = h('div', { class: 'dg-causes', role: 'group', 'aria-label': '根因選項' });
  const verdict = h('div', { 'aria-live': 'polite' });

  el.append(h('div', { class: 'dg' },
    caseBar, story, symptom,
    h('p', { class: 'dg-h' }, '工具箱：下一步要在哪台機器、下哪個指令？（下之前會先請你預測結果）'), tools, predBox,
    h('div', { class: 'dg-bar' }, count, btnReset),
    log,
    h('p', { class: 'dg-h' }, '我知道原因了：'), causes, verdict));

  function termHtml(host, step) {
    const out = step.output.trimEnd();
    const tail = `<span class="dg-m"># 結束碼 ${step.exit_code}，耗時 ${(step.duration_ms / 1000).toFixed(2)} 秒</span>`;
    return `<span class="dg-p">${host}$</span> ${escapeHtml(step.cmd)}\n${out ? `${escapeHtml(out)}\n` : ''}${tail}`;
  }

  function renderCases() {
    caseBtns.forEach((b, i) => {
      const c = CASES[i];
      b.setAttribute('aria-pressed', String(c === cur));
      b.replaceChildren(c.label);
      if (st(c.id).solved) b.append(h('span', { class: 'dg-ok', 'aria-label': '已破關' }, '✓'));
    });
  }

  function renderTools() {
    const run = runs[cur.id];
    const used = new Set(st(cur.id).used);
    tools.replaceChildren(...Object.keys(HOSTS).map((k) => {
      const box = h('div', { class: 'dg-host' },
        h('div', { class: 'dg-host__name' }, HOSTS[k].name, h('small', {}, HOSTS[k].ip)));
      for (const t of TOOLS.filter((x) => x.host === k)) {
        const step = run.steps[t.step - 1];
        const b = h('button', { type: 'button', class: `dg-tool${used.has(t.step) ? ' is-used' : ''}` }, step.cmd);
        b.addEventListener('click', () => ask(t), { signal: ctx.signal });
        box.append(b);
      }
      return box;
    }));
  }

  function entry(t) {
    const step = runs[cur.id].steps[t.step - 1];
    const hint = cur.hints[t.step] || '和正常時一樣，可以排除這一項。';
    const isKey = cur.key.includes(t.step);
    const pre = h('pre', { class: 'dg-term' });
    pre.innerHTML = termHtml(t.host, step);
    const pred = st(cur.id).preds?.[t.step];
    const actual = cur.diff.includes(t.step) ? 'diff' : 'same';
    const tag = pred ? h('p', { class: `dg-predtag${pred === 'unsure' ? '' : pred === actual ? ' is-hit' : ' is-miss'}` },
      `你預測：${PRED[pred]} → 實際：${PRED[actual]}${pred === 'unsure' ? '' : pred === actual ? '（猜中）' : '（沒猜中）'}`) : null;
    return h('li', { class: 'dg-entry' }, tag, pre, h('p', { class: `dg-hint${isKey ? ' is-key' : ''}`, html: inlineMd(hint) }));
  }

  function renderLog() {
    const s = st(cur.id);
    count.replaceChildren(h('span', { class: `dg-budget${s.used.length > BUDGET ? ' is-over' : ''}` },
      `已下 ${s.used.length}／預算 ${BUDGET} 個指令${s.used.length > BUDGET ? '：超過預算了，回頭看症狀，想想它指向哪一層' : ''}`));
    if (!s.used.length) {
      log.replaceChildren(h('li', {}, h('p', { class: 'dg-empty' }, '還沒有下任何指令。先想想：這個症狀最可能是哪一層的問題？')));
      return;
    }
    log.replaceChildren(...s.used.map((n) => entry(TOOLS.find((t) => t.step === n))));
  }

  function renderVerdict() {
    const s = st(cur.id);
    causes.replaceChildren(...CAUSES.map((c) => {
      const cls = s.solved && c.id === cur.answer ? 'is-right' : s.wrong.includes(c.id) ? 'is-wrong' : '';
      const b = h('button', { type: 'button', class: cls, 'aria-pressed': String(s.solved && c.id === cur.answer) }, c.label);
      if (s.solved || s.wrong.includes(c.id) || !s.used.length) b.disabled = true;
      b.addEventListener('click', () => guess(c), { signal: ctx.signal });
      return b;
    }));
    if (s.solved) {
      const keyCmds = cur.key.map((n) => `\`${runs[cur.id].steps[n - 1].cmd}\``).join(' → ');
      verdict.replaceChildren(h('div', { class: 'dg-verdict is-ok' },
        h('strong', {}, `破關：用了 ${s.used.length} 個指令${s.wrong.length ? `，猜錯 ${s.wrong.length} 次` : ''}`),
        h('span', { html: inlineMd(`${cur.explain}　最關鍵的證據：${keyCmds}。`) }), pathCompare(s)));
    } else if (s.wrong.length) {
      const last = CAUSES.find((c) => c.id === s.wrong[s.wrong.length - 1]);
      verdict.replaceChildren(h('div', { class: 'dg-verdict is-bad' },
        h('strong', {}, `不是「${last.label}」`),
        h('span', {}, s.used.length < 2 ? '證據還不夠。先從工具箱多查幾個地方，再下結論。' : '目前的輸出不支持這個結論。回頭看看哪一個輸出和「正常時」不一樣。')));
    } else if (!s.used.length) {
      verdict.replaceChildren(h('p', { class: 'dg-empty' }, '先從工具箱下至少一個指令，找到證據再下結論。'));
    } else {
      verdict.replaceChildren();
    }
  }

  // 下指令前先預測：輸出會和「一切正常」時一樣嗎？
  let pending = null;
  function ask(t) {
    const s0 = st(cur.id);
    if (s0.used.includes(t.step)) { use(t); return; }
    pending = t;
    const step = runs[cur.id].steps[t.step - 1];
    const btns = Object.entries(PRED).map(([k, label]) => {
      const b = h('button', { type: 'button' }, label);
      b.addEventListener('click', () => { pending = null; predBox.replaceChildren(); use(t, k); });
      return b;
    });
    const cancel = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost' }, '先不下這個');
    cancel.addEventListener('click', () => { pending = null; predBox.replaceChildren(); });
    predBox.replaceChildren(h('div', { class: 'dg-pred' },
      h('p', { html: inlineMd(`要在 **${t.host}** 上執行 \`${step.cmd}\`。先預測：這一關的輸出會和一切正常時一樣嗎？`) }),
      h('div', { class: 'dg-pred__btns' }, ...btns, cancel)));
    btns[0].focus({ preventScroll: true });
  }

  // 破關時對照：讀者實際下的指令順序 vs 參考的最短路徑
  function pathCompare(s) {
    const run = runs[cur.id];
    const host = (n) => TOOLS.find((t) => t.step === n)?.host || '';
    const fmt = (list) => list.map((n) => `${host(n)}: \`${run.steps[n - 1].cmd}\``).join(' → ');
    const extra = s.used.length - cur.path.length;
    const preds = Object.entries(s.preds || {}).filter(([, v]) => v !== 'unsure');
    const hit = preds.filter(([k, v]) => (cur.diff.includes(Number(k)) ? 'diff' : 'same') === v).length;
    const verdictTxt0 = extra <= 0 ? '和參考路徑一樣短，漂亮。' : `比參考路徑多了 ${extra} 步——多查的不算錯，排除法也是證據，但下次可以先想「這個症狀指向哪一層」。`;
    const verdictTxt = `${verdictTxt0}${preds.length ? ` 預測命中 ${hit}／${preds.length}。` : ''}${s.used.length > BUDGET ? `（超過預算 ${BUDGET} 個指令）` : ''}`;
    return h('div', { class: 'dg-path' },
      h('div', { class: 'dg-path__row' }, h('span', {}, `你的路徑（${s.used.length} 步）`), h('span', { html: inlineMd(fmt(s.used)) })),
      h('div', { class: 'dg-path__row' }, h('span', {}, `參考路徑（${cur.path.length} 步）`), h('span', { html: inlineMd(fmt(cur.path)) })),
      h('div', { class: 'dg-path__row' }, h('span', {}, '為什麼'), h('span', { html: inlineMd(`${cur.pathWhy} ${verdictTxt}`) })));
  }

  function use(t, pred) {
    const s = st(cur.id);
    if (!s.used.includes(t.step)) {
      s.used.push(t.step);
      if (pred) s.preds = { ...(s.preds || {}), [t.step]: pred };
      save();
    }
    renderTools();
    renderLog();
    renderVerdict();
    const items = log.querySelectorAll('.dg-entry');
    const idx = s.used.indexOf(t.step);
    items[idx]?.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  function guess(c) {
    const s = st(cur.id);
    if (c.id === cur.answer) s.solved = true;
    else if (!s.wrong.includes(c.id)) s.wrong.push(c.id);
    save();
    renderCases();
    renderVerdict();
  }

  function select(c) {
    cur = c;
    pending = null;
    predBox.replaceChildren();
    ctx.state.set('case', c.id);
    story.innerHTML = inlineMd(c.story);
    symptom.innerHTML = termHtml('client', runs[c.id].steps[0]);
    renderCases();
    renderTools();
    renderLog();
    renderVerdict();
  }

  btnReset.addEventListener('click', () => { progress[cur.id] = { used: [], wrong: [], solved: false }; save(); select(cur); }, { signal: ctx.signal });

  select(cur);
}
