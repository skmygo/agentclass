// 症狀分流器：給一段 client 上 curl 的真機輸出（含耗時），讀者先選「第一個該查哪一層」，再揭曉故障與證據。
// 十題的故障、症狀與證據全部取自 runs/triage.json；這裡只寫情境、判斷理由與每題的正解。
const CSS = `
.tg { display: grid; gap: .8rem; }
.tg-top { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem .8rem; }
.tg-dots { display: flex; flex-wrap: wrap; gap: .3rem; }
.tg-dots button { width: 36px; height: 36px; border-radius: 50%; border: 1px solid var(--ac-border-strong); background: var(--ac-bg);
  color: var(--ac-fg); font: inherit; font-size: .82rem; font-variant-numeric: tabular-nums; cursor: pointer; }
.tg-dots button[aria-current="step"] { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.tg-dots button.is-best { background: var(--ac-ok-soft); border-color: var(--ac-ok); }
.tg-dots button.is-ok { background: var(--ac-warn-soft); border-color: var(--ac-warn); }
.tg-dots button.is-bad { background: var(--ac-danger-soft); border-color: var(--ac-danger); }
.tg-dots button:disabled { opacity: .4; cursor: not-allowed; }
.tg button:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.tg-score { font-size: .85rem; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.tg-score strong { color: var(--ac-fg); }
.tg-ctx { margin: 0; font-size: .95rem; line-height: 1.75; }
.tg-ctx b { font-weight: 700; }
.tg-clock { display: grid; grid-template-columns: minmax(0, 1fr) 5.2rem; gap: .6rem; align-items: center; }
.tg-track { position: relative; height: 16px; border-radius: 8px; background: var(--ac-surface); border: 1px solid var(--ac-border); }
.tg-bar { position: absolute; left: 0; top: 0; bottom: 0; min-width: 6px; border-radius: 8px; background: var(--ac-accent); }
.tg-bar.is-long { background: var(--ac-danger); } .tg-bar.is-mid { background: var(--ac-warn); }
.tg-tick { position: absolute; top: 100%; transform: translateX(-50%); font-size: .7rem; color: var(--ac-fg-subtle); font-family: var(--ac-font-mono); padding-top: 2px; }
.tg-tick::before { content: ""; position: absolute; left: 50%; top: -18px; height: 16px; border-left: 1px dashed var(--ac-border-strong); }
.tg-time { font-family: var(--ac-font-mono); font-size: .85rem; text-align: right; font-variant-numeric: tabular-nums; }
.tg-clockwrap { display: grid; gap: 1.2rem; padding: 0 .5rem .6rem .7rem; }
.tg .ac-wterm-wrap { margin: 0; }
.tg-wait { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; font-size: .85rem; color: var(--ac-fg-muted); }
.tg-h { margin: 0; font-size: .88rem; font-weight: 700; }
.tg-layers { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: .45rem; }
.tg-layer { display: grid; gap: .15rem; min-height: 44px; padding: .45rem .6rem; text-align: left; border: 1px solid var(--ac-border-strong);
  border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; cursor: pointer; }
.tg-layer:hover:not(:disabled) { border-color: var(--ac-accent); }
.tg-layer:disabled { cursor: default; }
.tg-layer__n { font-weight: 700; font-size: .92rem; }
.tg-layer__n small { font-weight: 400; color: var(--ac-fg-subtle); margin-right: .3rem; font-variant-numeric: tabular-nums; }
.tg-layer__q { font-size: .8rem; color: var(--ac-fg-muted); }
.tg-layer__c { font-family: var(--ac-font-mono); font-size: .74rem; color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.tg-layer.is-best { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.tg-layer.is-ok { border-color: var(--ac-warn); background: var(--ac-warn-soft); }
.tg-layer.is-picked.is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.tg-layer.is-picked::after { content: "你選的"; justify-self: start; font-size: .72rem; font-weight: 700; color: var(--ac-fg); }
.tg-reveal { display: grid; gap: .55rem; }
.tg-reveal code, .tg-ctx code { font-family: var(--ac-font-mono); font-size: .88em; }
.tg-root { margin: 0; padding: .6rem .8rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft);
  border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; font-size: .92rem; line-height: 1.75; }
.tg-sub { margin: 0; font-size: .8rem; font-weight: 700; color: var(--ac-fg-muted); }
.tg-nav { display: flex; flex-wrap: wrap; gap: .5rem; }
.tg-nav .ac-btn { min-height: 36px; }
.tg-sum { margin: 0; padding: 0; list-style: none; display: grid; gap: .25rem; font-size: .85rem; }
.tg-sum li { display: grid; grid-template-columns: 2rem 5.5rem minmax(0, 1fr); gap: .4rem; align-items: baseline; }
.tg-sum .tg-sum__t { font-family: var(--ac-font-mono); text-align: right; font-variant-numeric: tabular-nums; }
@container (max-width: 520px) {
  .tg-layers { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .tg-layer__q { display: none; }
  .tg-clock { grid-template-columns: minmax(0, 1fr) 4.6rem; }
  .tg-sum li { grid-template-columns: 1.6rem 4.6rem minmax(0, 1fr); }
}
`;

const LAYERS = [
  { id: 'link', name: '介面與位址', q: '網卡有沒有開？位址對不對？', cmd: 'ip -br link、ip -br addr', unit: '../link-addr-route/' },
  { id: 'route', name: '路由', q: '封包要交給誰？回不回得來？', cmd: 'ip route get、ip neigh', unit: '../link-addr-route/' },
  { id: 'port', name: '連線與埠', q: '對方有沒有在聽？有沒有被擋？', cmd: 'ss -tlnp、nc -zv', unit: '../ports-tcp/' },
  { id: 'dns', name: 'DNS', q: '名字換成了哪個 IP？', cmd: 'cat /etc/resolv.conf、dig', unit: '../dns/' },
  { id: 'http', name: 'HTTP', q: '伺服器回了什麼？', cmd: 'curl -v、伺服器日誌', unit: '../http-curl/' },
];

// step：triage.json 的第幾步（1 起算）。{t} 會換成症狀那一步 curl 印出的 time_total。
const PUZZLES = [
  {
    id: 'link', ctx: '使用者回報：「什麼網站都打不開。」你在 client 上試了一次：',
    fault: [1, 'client'], symptom: 2, evidence: [[3, 'client']], best: 'link', ok: [],
    reason: '耗時只有 **{t}**——curl 連等都沒等就說解析不了。DNS 查詢要是真的送出去卻沒回音，會等滿 5 秒（第 3 題）。「立刻解析失敗」先懷疑封包根本出不了門：`ip -br link` 只要一秒。',
    trap: { dns: '這正是本題的陷阱：訊息說 DNS，但 DNS 伺服器完全正常。' },
    root: 'client 的 `eth0` 是 **DOWN**：連 DNS 查詢都送不出網卡。curl 只能回報第一個失敗的步驟——解析名字。',
  },
  {
    id: 'gw', ctx: '同事說：「我只是改了一下 client 的網路設定。」',
    fault: [4, 'client'], symptom: 5, evidence: [[6, 'client']], best: 'route', ok: [],
    reason: '名字解析成功了（訊息說的是連 `web.lab port 80`），卻要 **{t}** 才失敗。約 3 秒是 **ARP 放棄**的指紋：核心問不到「下一站」的 MAC。先看路由表把封包交給誰、那一站有沒有回應。',
    trap: { port: '連線與埠的問題要嘛立刻被拒（0 ms），要嘛等滿逾時（5 秒），不會剛好 3 秒。' },
    root: '預設閘道被改成不存在的 `192.168.77.253`；`ip neigh` 顯示它 `FAILED`——ARP 問不到。',
  },
  {
    id: 'dns', ctx: '另一位同事也說：「我只是改了一下 client 的網路設定。」',
    fault: [7, 'client'], symptom: 8, evidence: [[9, 'client']], best: 'dns', ok: ['link'],
    reason: '`Resolving timed out`：查詢送出去了，等了 **{t}** 沒人回答，TCP 連線根本還沒開始。先看 `/etc/resolv.conf` 問的是誰，再用 `dig` 確認。',
    okWhy: '保守但不算錯。不過網卡關閉時是「立刻」解析失敗（第 1 題），這題卻等滿 5 秒，代表查詢有送出門。',
    root: '`/etc/resolv.conf` 指向不存在的 `192.168.77.53`，查詢石沉大海。',
  },
  {
    id: 'svc', ctx: 'web 早上做過系統更新。',
    fault: [10, 'web'], symptom: 11, evidence: [[12, 'web']], best: 'port', ok: ['route'],
    reason: '`after 0 ms`：**立刻被拒絕**。名字已經解析出來，SYN 送到了對方、對方回了 RST——網路是通的，先查對方有沒有程式在聽這個埠。',
    okWhy: '0 ms 也可能是本機沒有路由（第 8 題），先用 `ip route get` 一秒排除也合理；不過這題的證據在 web 上。',
    root: 'web 上的 nginx 停了：`ss -tlnp` 裡沒有任何程式聽 `:80`，核心對 SYN 回 RST。',
  },
  {
    id: 'fw', ctx: 'web 的管理員說：「nginx 好好的在跑。」',
    fault: [13, 'web'], symptom: 14, evidence: [[15, 'client'], [16, 'web']], best: 'port', ok: ['route'],
    reason: '名字解析了，但等滿 **{t}** 才放棄（`Timeout was reached`）：SYN 送出去後就**消失**了，沒有拒絕、也沒有回應。先確認那個埠連不連得上，再到對方看防火牆。',
    okWhy: '也說得通：回程路由不見（第 6 題）的症狀和這題一字不差。從 client 這端分不出來。',
    trap: { http: 'HTTP 根本還沒開始——連線都沒建立。' },
    root: 'web 的 `iptables` INPUT 鏈有一條 `DROP … tcp dpt:80`，計數器在增加：SYN 一進門就被默默丟掉。',
  },
  {
    id: 'ret', ctx: 'web 的管理員說：「nginx 在跑，防火牆規則也是空的。」',
    fault: [17, 'web'], symptom: 18, evidence: [[19, 'web']], best: 'route', ok: ['port'],
    reason: '和第 5 題一字不差：等滿 **{t}** 逾時。但這次服務在跑、防火牆是空的——封包有去無回的另一個可能是**回程**：web 的回覆找不到路回 client。',
    okWhy: '一般來說先用 `nc -zv` 確認埠也沒錯；但管理員已經排除了服務與防火牆，剩下最可疑的是路由。',
    root: 'web 的預設路由被刪掉：`ip route get 192.168.77.10` 回 `Network is unreachable`。去程通、回程不通。',
  },
  {
    id: 'listen', ctx: 'web 的管理員說：「nginx 有在跑啊，我剛改了設定、重新啟動過。」',
    fault: [20, 'web'], symptom: 21, evidence: [[22, 'web']], best: 'port', ok: ['route'],
    reason: '`after 0 ms` 立刻被拒絕：SYN 到了 web，但對外的 80 埠沒人接。管理員說 nginx 有在跑——那就看它**聽在哪個位址**。',
    okWhy: '0 ms 也可能是本機沒有路由，先排除也合理；但這題的證據在 web 的 `ss -tlnp`。',
    root: 'nginx 只聽 `127.0.0.1:80`：從外面打到 `192.168.88.20:80` 的連線沒有程式接，核心回 RST。這就是「監聽位址」的坑（[連線與埠](../ports-tcp/)單元）。',
  },
  {
    id: 'noroute', ctx: '同一台 client 上，`ping 192.168.77.254`（router）是通的。',
    fault: [23, 'client'], symptom: 24, evidence: [[25, 'client']], best: 'route', ok: ['port'],
    reason: '和第 4、7 題一模一樣的 `after 0 ms`。但同網段的 router ping 得到——本機網路是活的。0 ms 失敗的另一個可能是**本機根本沒有路**：核心連封包都不送，直接回報錯誤。',
    okWhy: '0 ms 通常先懷疑對方沒在聽；但 `ip route get` 只要一秒，這題它就是答案。',
    root: 'client 的預設路由不見了：只剩 `192.168.77.0/24` 這條，`ip route get 192.168.88.20` 回 `Network is unreachable`。DNS 伺服器在同網段，所以名字還解析得出來。',
  },
  {
    id: 'bad-gw', ctx: '首頁 `http://web.lab/` 正常，只有 `/api/` 開頭的網址壞了。',
    fault: [26, 'web'], symptom: 27, evidence: [[28, 'web']], best: 'http', ok: [],
    reason: '這次 curl **收到了回應**：`HTTP 502`，只花 {t}。有 HTTP 狀態碼，代表 DNS、路由、連線全都通了——問題在 HTTP 這層：nginx 在說「我後面的服務出問題」。',
    root: 'Python 後端被停掉；nginx 的 error.log 寫著 `connect() failed (111: Connection refused) while connecting to upstream`。',
  },
  {
    id: 'gw-timeout', ctx: '`/api/hello` 正常，只有 `/api/stuck` 這個網址有問題。',
    fault: null, symptom: 29, evidence: [[30, 'web']], best: 'http', ok: [],
    reason: '花了約 **{t}**——但別急著聯想 ARP：這次有 `HTTP 504`，表示連線早就建立、nginx 也回應了。3 秒是 nginx 等後端的上限（`proxy_read_timeout 3s`）。',
    trap: { route: '約 3 秒確實是 ARP 放棄的指紋——但只適用於**連不上**的時候。這題 curl 收到了 HTTP 狀態碼。' },
    root: '後端 `/stuck` 要 10 秒才回，nginx 只等 3 秒；error.log 寫著 `upstream timed out (110: Connection timed out) while reading response header from upstream`。',
  },
];

const SCALE = 6000; // 時間軸 0～6 秒

export async function mount(el, ctx) {
  const { h, inlineMd, term, stepBlocks, runStep, note } = ctx.lib;
  const run = await ctx.runs('triage');
  ctx.css(CSS);

  const store = ctx.persist('answers', { default: {}, validate: (v) => v && typeof v === 'object' && !Array.isArray(v), version: 1 });
  let answers = store.get();
  const firstOpen = () => { const i = PUZZLES.findIndex((p) => !answers[p.id]); return i < 0 ? 0 : i; };
  let idx = Math.min(firstOpen(), PUZZLES.length - 1);
  let timer = null;
  let raf = null;

  const timeOf = (p) => {
    const m = (runStep(run, p.symptom)?.output || '').match(/time_total=([\d.]+)s/);
    return m ? Number(m[1]) * 1000 : (runStep(run, p.symptom)?.duration_ms || 0);
  };
  const fmtT = (ms) => (ms >= 1000 ? `${(ms / 1000).toFixed(2)} 秒` : ms >= 1 ? `${ms.toFixed(1)} ms` : `${ms.toFixed(2)} ms`);
  const grade = (p, a) => (!a ? null : a === p.best ? 'best' : p.ok.includes(a) ? 'ok' : 'bad');

  const dots = h('div', { class: 'tg-dots', role: 'group', 'aria-label': '題目' });
  const score = h('span', { class: 'tg-score', 'aria-live': 'polite' });
  const body = h('div', { class: 'tg-body' });
  el.append(h('div', { class: 'tg' }, h('div', { class: 'tg-top' }, dots, score), body));

  function stopClock() { clearTimeout(timer); cancelAnimationFrame(raf); timer = null; raf = null; }

  function renderTop() {
    dots.replaceChildren(...PUZZLES.map((p, i) => {
      const g = grade(p, answers[p.id]);
      const locked = i > 0 && !answers[PUZZLES[i - 1].id] && !answers[p.id];
      const b = h('button', {
        type: 'button', class: g ? `is-${g}` : '', disabled: locked, 'aria-current': i === idx ? 'step' : null,
        'aria-label': `第 ${i + 1} 題${g === 'best' ? '：答對' : g === 'ok' ? '：說得通' : g === 'bad' ? '：答錯' : locked ? '：還沒解鎖' : ''}`,
      }, String(i + 1));
      b.addEventListener('click', () => { idx = i; render(); });
      return b;
    }));
    const done = PUZZLES.filter((p) => answers[p.id]);
    const right = done.filter((p) => grade(p, answers[p.id]) !== 'bad').length;
    let streak = 0;
    for (const p of PUZZLES) { const g = grade(p, answers[p.id]); if (!g) break; streak = g === 'bad' ? 0 : streak + 1; }
    score.innerHTML = `答對 <strong>${right}</strong>／${PUZZLES.length}（已作答 ${done.length}）${streak >= 2 ? `　連續答對 <strong>${streak}</strong> 題` : ''}`;
  }

  function clock(ms) {
    const bar = h('span', { class: `tg-bar${ms >= 4500 ? ' is-long' : ms >= 2500 ? ' is-mid' : ''}` });
    const ticks = [0, 1, 2, 3, 4, 5, 6].map((k) => h('span', { class: 'tg-tick', style: { left: `${(k * 1000 / SCALE) * 100}%` } }, `${k}s`));
    const time = h('span', { class: 'tg-time', 'aria-live': 'off' }, '0 ms');
    const box = h('div', { class: 'tg-clockwrap', role: 'img', 'aria-label': `curl 從開始到結束花了 ${fmtT(ms)}` },
      h('div', { class: 'tg-clock' }, h('span', { class: 'tg-track' }, bar, ...ticks), time));
    box.set = (t) => { bar.style.width = `${(Math.min(t, SCALE) / SCALE) * 100}%`; time.textContent = fmtT(t); };
    box.set(0);
    return box;
  }

  function render() {
    stopClock();
    renderTop();
    const p = PUZZLES[idx];
    const sym = runStep(run, p.symptom);
    const ms = timeOf(p);
    const answered = answers[p.id];
    const ck = clock(ms);
    const symTerm = term([{ cmd: sym.cmd, prompt: 'client$' }], { label: 'client 上 curl 的真機輸出' });
    const wait = h('div', { class: 'tg-wait' });
    const layerBtns = LAYERS.map((L, k) => {
      const b = h('button', { type: 'button', class: 'tg-layer' },
        h('span', { class: 'tg-layer__n', html: `<small>${k + 1}</small>${L.name}` }),
        h('span', { class: 'tg-layer__q' }, L.q), h('span', { class: 'tg-layer__c' }, L.cmd));
      b.addEventListener('click', () => choose(L.id));
      return b;
    });
    const layersBox = h('div', { class: 'tg-layers', role: 'group', 'aria-label': '五層：選第一個要查的' }, ...layerBtns);
    const reveal = h('div', { class: 'tg-reveal' });
    body.replaceChildren(
      h('p', { class: 'tg-ctx', html: `<b>第 ${idx + 1} 題</b>　${inlineMd(p.ctx)}` }),
      symTerm, ck, wait,
      h('p', { class: 'tg-h' }, '依錯誤訊息與耗時，你第一個要查哪一層？'),
      layersBox, reveal,
    );

    const showOutput = () => {
      stopClock();
      ck.set(ms);
      symTerm.update([...stepBlocks(sym, { prompt: 'client$', showExit: true })]);
      wait.replaceChildren(h('span', {}, `curl 結束了：結束碼 ${sym.exit_code}，耗時 ${fmtT(ms)}。`));
      layerBtns.forEach((b) => { b.disabled = !!answers[p.id]; });
    };

    if (answered || ctx.reducedMotion) { showOutput(); if (answered) showResult(); return; }

    // 照真實耗時讓讀者「等」（最多 5 秒多一點），可以略過
    layerBtns.forEach((b) => { b.disabled = true; });
    const skip = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '不等了，直接看結果');
    skip.addEventListener('click', showOutput);
    wait.replaceChildren(h('span', {}, 'curl 執行中……'), skip);
    const t0 = performance.now();
    const tick = (now) => {
      const t = Math.min(ms, now - t0);
      ck.set(t);
      if (t >= ms) { showOutput(); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    function choose(id) {
      if (answers[p.id]) return;
      answers = { ...answers, [p.id]: id };
      store.set(answers);
      renderTop();
      layerBtns.forEach((b) => { b.disabled = true; });
      showResult();
    }

    function showResult() {
      const a = answers[p.id];
      const g = grade(p, a);
      layerBtns.forEach((b, k) => {
        const L = LAYERS[k];
        b.disabled = true;
        b.classList.toggle('is-best', L.id === p.best);
        b.classList.toggle('is-ok', p.ok.includes(L.id));
        b.classList.toggle('is-picked', L.id === a);
        b.classList.toggle('is-bad', L.id === a && g === 'bad');
      });
      const best = LAYERS.find((L) => L.id === p.best);
      const picked = LAYERS.find((L) => L.id === a);
      const reason = p.reason.replace('{t}', fmtT(ms));
      let msg;
      if (g === 'best') msg = `<strong>對：先查「${best.name}」。</strong>${inlineMd(reason)}`;
      else if (g === 'ok') msg = `<strong>說得通，但最快的是「${best.name}」。</strong>${inlineMd(p.okWhy || '')} ${inlineMd(reason)}`;
      else msg = `<strong>先查「${picked.name}」會繞遠路，這題先查「${best.name}」。</strong>${p.trap?.[a] ? inlineMd(p.trap[a]) + ' ' : ''}${inlineMd(reason)}`;
      const fb = note({ tone: g === 'best' ? 'ok' : g === 'ok' ? 'warn' : 'bad', html: msg });
      const parts = [fb, h('p', { class: 'tg-sub' }, '答案揭曉：這一題的故障與證據（真機輸出）')];
      if (p.fault) {
        const f = runStep(run, p.fault[0]);
        parts.push(term([{ note: `# 製造故障（在 ${p.fault[1]} 上）` }, ...stepBlocks(f, { prompt: `${p.fault[1]}#` })], { label: '製造故障的指令' }));
      }
      for (const [n, host] of p.evidence) {
        parts.push(term(stepBlocks(runStep(run, n), { prompt: `${host}#` }), { label: `${host} 上的證據` }));
      }
      parts.push(h('p', { class: 'tg-root', html: `${inlineMd(p.root)} <a href="${best.unit}">→ 這一層在哪個單元</a>` }));
      const nav = h('div', { class: 'tg-nav' });
      if (idx < PUZZLES.length - 1) {
        const next = h('button', { type: 'button', class: 'ac-btn ac-btn--primary ac-btn--sm' }, `下一題（${idx + 2}／${PUZZLES.length}）`);
        next.addEventListener('click', () => { idx += 1; render(); body.querySelector('.tg-ctx')?.scrollIntoView?.({ block: 'nearest' }); });
        nav.append(next);
      }
      const resetBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost' }, '全部重來');
      resetBtn.addEventListener('click', () => { store.reset(); answers = {}; idx = 0; render(); });
      nav.append(resetBtn);
      parts.push(nav);
      if (PUZZLES.every((q) => answers[q.id])) parts.push(summary());
      reveal.replaceChildren(...parts);
    }
  }

  // 十題做完：依耗時排序，一眼看出「快＝拒絕或出不去、約 3 秒＝ARP 或 nginx 的上限、5 秒＝封包消失」
  function summary() {
    const rows = PUZZLES.map((p, i) => ({ p, i, ms: timeOf(p) })).sort((a, b) => a.ms - b.ms);
    return h('div', { class: 'tg-reveal' },
      h('p', { class: 'tg-sub' }, '十題依耗時排序：'),
      h('ol', { class: 'tg-sum' }, ...rows.map(({ p, i, ms }) => {
        const out = (runStep(run, p.symptom)?.output || '').split('\n')[0].replace(/^<html>$/, (runStep(run, p.symptom).output.match(/HTTP \d{3}/) || ['回應'])[0]);
        return h('li', {}, h('span', {}, `${i + 1}.`), h('span', { class: 'tg-sum__t' }, fmtT(ms)),
          h('span', { html: `${inlineMd(`\`${out.slice(0, 64)}${out.length > 64 ? '…' : ''}\``)} → ${LAYERS.find((L) => L.id === p.best).name}` }));
      })));
  }

  render();
  return () => stopClock();
}
