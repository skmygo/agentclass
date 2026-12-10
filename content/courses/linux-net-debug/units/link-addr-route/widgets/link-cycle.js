// 關網卡、開網卡、補路由：四站時間線。每一站先猜（位址在不在、路由表剩幾行、ping／curl 的結果），
// 再揭曉真機輸出。所有輸出取自 runs/link-cycle.json（在 client 上依序實跑的 18 步）。
const CSS = `
.lc { display: grid; gap: .8rem; }
.lc button:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.lc-tl { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .4rem; margin: 0; padding: 0; list-style: none; counter-reset: lc; }
.lc-tl li { position: relative; min-width: 0; }
.lc-tl li + li::before { content: ""; position: absolute; left: -.4rem; top: 50%; width: .4rem; border-top: 2px solid var(--ac-border-strong); }
.lc-stop { display: grid; gap: .15rem; width: 100%; min-height: 56px; padding: .4rem .5rem; text-align: left; border: 1px solid var(--ac-border-strong);
  border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; cursor: pointer; }
.lc-stop[aria-current="step"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); box-shadow: 0 0 0 1px var(--ac-accent); }
.lc-stop__t { font-weight: 700; font-size: .88rem; }
.lc-stop__c { font-family: var(--ac-font-mono); font-size: .72rem; color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.lc-stop__s { font-size: .72rem; color: var(--ac-ok); font-weight: 700; }
.lc-panel { display: grid; gap: .7rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); }
.lc-h { margin: 0; font-size: .98rem; font-weight: 700; }
.lc-intro { margin: 0; font-size: .92rem; line-height: 1.75; }
.lc-intro code, .lc-q code, .lc-ex code { font-family: var(--ac-font-mono); font-size: .88em; }
.lc-state { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: .35rem .7rem; align-items: start; }
.lc-k { font-size: .8rem; font-weight: 700; color: var(--ac-fg-muted); padding-top: .35rem; white-space: nowrap; }
.lc-eth { justify-self: start; padding: .2rem .6rem; border-radius: 999px; font-family: var(--ac-font-mono); font-size: .82rem; font-weight: 700;
  border: 1px solid var(--ac-border-strong); background: var(--ac-bg); }
.lc-eth.is-up { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.lc-eth.is-down { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.lc-slots { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; min-width: 0; }
.lc-slot { display: grid; gap: .1rem; padding: .35rem .55rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.lc-slot__r { font-family: var(--ac-font-mono); font-size: .8rem; overflow-wrap: anywhere; }
.lc-slot__n { font-size: .76rem; color: var(--ac-fg-muted); }
.lc-slot.is-gone { border-style: dashed; background: transparent; }
.lc-slot.is-gone .lc-slot__r { text-decoration: line-through; color: var(--ac-fg-subtle); }
.lc-slot.is-gone .lc-slot__n { color: var(--ac-danger); font-weight: 700; }
.lc-slot.is-back .lc-slot__n { color: var(--ac-ok); font-weight: 700; }
.lc-slot.is-unknown { border-style: dashed; }
.lc-slot.is-unknown .lc-slot__r { color: var(--ac-fg-subtle); }
.lc-qs { display: grid; gap: .7rem; margin: 0; padding: 0; list-style: none; }
.lc-q { display: grid; gap: .35rem; }
.lc-q__t { margin: 0; font-size: .92rem; line-height: 1.7; }
.lc-q__t b { font-variant-numeric: tabular-nums; }
.lc-res { margin: 0; font-size: .88rem; line-height: 1.75; padding: .45rem .65rem; border-radius: var(--ac-radius-sm); border-left: 3px solid var(--ac-ok); background: var(--ac-ok-soft); }
.lc-res.is-bad { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.lc-res.is-skip { border-left-color: var(--ac-border-strong); background: var(--ac-bg); }
.lc-btns { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
.lc-btns .ac-btn { min-height: 36px; }
.lc-need { font-size: .8rem; color: var(--ac-fg-muted); }
.lc-outs { display: grid; gap: .45rem; }
.lc-outs h5 { margin: 0; font-size: .8rem; font-weight: 700; color: var(--ac-fg-muted); }
.lc .ac-wterm-wrap { margin: 0; }
.lc-foot { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem; font-size: .85rem; color: var(--ac-fg-muted); }
.lc-foot strong { color: var(--ac-fg); font-variant-numeric: tabular-nums; }
@container (max-width: 560px) {
  .lc-tl { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .lc-tl li + li::before { display: none; }
  .lc-state { grid-template-columns: minmax(0, 1fr); }
  .lc-k { padding-top: 0; }
}
`;

const ROUTE_SLOTS = [
  { key: 'default', text: 'default via 192.168.77.254 dev eth0', why: '用 `ip route add` 手動加的' },
  { key: '192.168.77.0/24', text: '192.168.77.0/24 dev eth0 proto kernel scope link src 192.168.77.10', why: '`proto kernel`：核心依位址自動產生' },
];

// 每一站：觸發這一站的指令（第幾步）、要看的輸出（第幾步）、問題。步驟編號對應 runs/link-cycle.json，從 1 起算。
const STAGES = [
  {
    label: '① 正常', short: '開始前', cmdStep: null, addrStep: 1, routeStep: 2, obs: [1, 2, 3, 4],
    intro: '先看正常時的樣子：eth0 是 `UP`、路由表兩行，同網段的 router 和另一個網段的 web 都連得到。接下來每一站，先猜再看。',
    qs: [],
  },
  {
    label: '② 關掉', cmdStep: 5, addrStep: 6, routeStep: 7, obs: [6, 7, 8, 9],
    intro: '在 client 上執行 `ip link set eth0 down`。',
    qs: [
      { id: 'addr', q: '`ip -br addr show eth0`：位址 `192.168.77.10/24` 還在嗎？', opts: [['keep', '還在'], ['gone', '不見了']], ans: 'keep',
        ex: '**還在**。`down` 只是停用網卡，位址設定保留，狀態欄變成 `DOWN`。' },
      { id: 'routes', q: '`ip route` 會剩幾行？', opts: [['2', '2 行'], ['1', '1 行'], ['0', '0 行']], ans: '0',
        ex: '**一行都沒有**。網卡停用時，核心把所有經過 eth0 的路由移除——直連網段和預設路由都一樣。' },
      { id: 'curl', q: '`curl http://web.lab/` 會印出哪一種錯誤？', opts: [['dns', 'Could not resolve host'], ['conn0', 'Failed to connect … after 0 ms'], ['timeout', '等 5 秒後逾時']], ans: 'dns',
        ex: 'curl 的第一步是問 DNS（router 192.168.77.254），但沒有任何路由，連 DNS 查詢都送不出去。curl 只回報**第一個失敗的步驟**，於是網卡的問題被說成了 `Could not resolve host`。' },
    ],
  },
  {
    label: '③ 打開', cmdStep: 10, addrStep: 11, routeStep: 12, obs: [11, 12, 13, 14, 15],
    intro: '執行 `ip link set eth0 up`，網卡回來了。',
    qs: [
      { id: 'routes', q: '`ip route` 現在有幾行？', opts: [['0', '0 行'], ['1', '1 行'], ['2', '2 行（全部回來）']], ans: '1',
        ex: '**只回來 1 行**。`proto kernel` 的直連網段是核心依位址自動產生的，網卡一開就補回；預設路由是手動加的，核心不會替你記住。' },
      { id: 'ping', q: 'ping 同網段的 router（192.168.77.254）會？', opts: [['ok', '通'], ['fail', '不通']], ans: 'ok',
        ex: '**通**。router 在直連網段裡，那一行路由已經回來了。' },
      { id: 'curl', q: '`curl http://web.lab/` 會？', opts: [['ok', '成功'], ['dns', 'Could not resolve host'], ['conn0', '0 ms 就連不上'], ['timeout', '等 5 秒逾時']], ans: 'conn0',
        ex: 'DNS 伺服器（router）在同網段，**解析成功**；但 web 在別的網段，要靠預設路由——沒有，核心立刻拒絕，curl 在 **0 ms** 失敗。最後一步 `ip route get 192.168.88.20` 直接說出原因。' },
    ],
  },
  {
    label: '④ 補路由', cmdStep: 16, addrStep: null, routeStep: 17, obs: [17, 18],
    intro: '把預設路由加回去：`ip route add default via 192.168.77.254`。',
    qs: [
      { id: 'routes', q: '`ip route` 有幾行？', opts: [['1', '1 行'], ['2', '2 行']], ans: '2',
        ex: '**2 行**，回到一開始的樣子。' },
      { id: 'curl', q: '`curl http://web.lab/` 會？', opts: [['ok', '成功'], ['conn0', '還是 0 ms 就連不上']], ans: 'ok',
        ex: '**成功**。去 web 的路由回來了。一般主機上，NetworkManager 這類網路管理程式會替你補這一步；手動設定的路由要自己補。' },
    ],
  },
];
const EXPECT = { 1: 'ip -br addr show eth0', 2: 'ip route', 5: 'ip link set eth0 down', 7: 'ip route', 9: 'curl', 10: 'ip link set eth0 up', 12: 'ip route', 15: 'ip route get', 16: 'ip route add default', 17: 'ip route', 18: 'curl' };

export async function mount(el, ctx) {
  const { h, inlineMd, choiceGroup, termFromStep, runStep } = ctx.lib;
  const rec = await ctx.runs('link-cycle');
  for (const [n, c] of Object.entries(EXPECT)) {
    if (!runStep(rec, Number(n))?.cmd.startsWith(c)) throw new Error(`link-cycle.json 第 ${n} 步不是預期的指令（${c}）`);
  }
  ctx.css(CSS);
  const total = STAGES.reduce((a, s) => a + s.qs.length, 0);
  const st = ctx.persist('cycle', {
    default: { cur: 0, ans: {}, rev: { 0: true } },
    validate: (v) => v && Number.isInteger(v.cur) && v.ans && v.rev,
    version: 1,
  });

  const routesAt = (i) => {
    const n = STAGES[i].routeStep;
    const lines = runStep(rec, n).output.split('\n').map((x) => x.trim()).filter(Boolean);
    return new Set(ROUTE_SLOTS.filter((s) => lines.some((l) => l.startsWith(`${s.key} `))).map((s) => s.key));
  };
  const ethAt = (i) => {
    for (let k = i; k >= 0; k -= 1) {
      const n = STAGES[k].addrStep;
      if (n) return /\s(UP|DOWN)\s/.exec(runStep(rec, n).output)?.[1] || '?';
    }
    return '?';
  };

  const tl = h('ol', { class: 'lc-tl', 'aria-label': '時間線' });
  const panel = h('div', { class: 'lc-panel' });
  const score = h('span', { 'aria-live': 'polite' });
  const bReset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  bReset.addEventListener('click', () => { st.reset(); render(); }, { signal: ctx.signal });
  el.append(h('div', { class: 'lc' }, tl, panel, h('div', { class: 'lc-foot' }, score, bReset)));

  function go(i) { st.set({ ...st.get(), cur: i }); render(); }

  function render() {
    const s = st.get();
    const i = Math.min(Math.max(0, s.cur), STAGES.length - 1);
    const stage = STAGES[i];
    const revealed = !!s.rev[i];
    const ans = s.ans[i] || {};

    tl.replaceChildren(...STAGES.map((x, k) => {
      const cmd = x.cmdStep ? runStep(rec, x.cmdStep).cmd : x.short;
      const b = h('button', { type: 'button', class: 'lc-stop', 'aria-current': k === i ? 'step' : null },
        h('span', { class: 'lc-stop__t' }, x.label), h('span', { class: 'lc-stop__c' }, cmd),
        k > 0 && s.rev[k] ? h('span', { class: 'lc-stop__s' }, '已揭曉') : null);
      b.addEventListener('click', () => go(k), { signal: ctx.signal });
      return h('li', {}, b);
    }));

    // 狀態：eth0 與路由表
    const prevRoutes = i > 0 ? routesAt(i - 1) : null;
    const now = routesAt(i);
    const eth = revealed ? ethAt(i) : '？';
    const slots = ROUTE_SLOTS.map((slot) => {
      if (!revealed) {
        return h('li', { class: 'lc-slot is-unknown' }, h('span', { class: 'lc-slot__r' }, slot.text), h('span', { class: 'lc-slot__n' }, '還在嗎？先猜，再揭曉'));
      }
      const has = now.has(slot.key);
      const had = prevRoutes ? prevRoutes.has(slot.key) : true;
      let tag = inlineMd(slot.why);
      let cls = 'lc-slot';
      if (!has) { cls += ' is-gone'; tag = had ? '被核心移除' : '沒有回來'; }
      else if (!had) { cls += ' is-back'; tag = `回來了（${inlineMd(slot.why)}）`; }
      return h('li', { class: cls }, h('span', { class: 'lc-slot__r' }, slot.text), h('span', { class: 'lc-slot__n', html: tag }));
    });
    const state = h('div', { class: 'lc-state' },
      h('span', { class: 'lc-k' }, 'eth0'),
      h('span', { class: `lc-eth${eth === 'UP' ? ' is-up' : eth === 'DOWN' ? ' is-down' : ''}` }, eth),
      h('span', { class: 'lc-k' }, '路由表'),
      h('ul', { class: 'lc-slots', 'aria-label': '路由表的兩個位置' }, ...slots));

    // 問題
    const qs = stage.qs.map((q, k) => {
      const items = q.opts.map(([id, label]) => ({ id, label, disabled: revealed, badge: revealed && id === q.ans ? '真機' : null }));
      const grp = choiceGroup(items, {
        label: `第 ${k + 1} 題的選項`, value: ans[q.id] ?? null,
        onChange: (v) => {
          const cur = st.get();
          st.set({ ...cur, ans: { ...cur.ans, [i]: { ...(cur.ans[i] || {}), [q.id]: v } } });
          syncBtn();
        },
      });
      let res = null;
      if (revealed) {
        const mine = ans[q.id];
        const good = mine === q.ans;
        const head = mine == null ? '沒有作答。' : good ? '猜對了。' : `你猜「${q.opts.find(([id]) => id === mine)?.[1]}」，不對。`;
        res = h('p', { class: `lc-res${mine == null ? ' is-skip' : good ? '' : ' is-bad'}`, html: `<strong>${head}</strong>${inlineMd(q.ex)}` });
      }
      return h('li', { class: 'lc-q' }, ...[h('p', { class: 'lc-q__t', html: `<b>${k + 1}.</b> ${inlineMd(q.q)}` }), grp.el, res].filter(Boolean));
    });

    const bReveal = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary' }, '揭曉：看真機輸出');
    const bSkip = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '不猜，直接看');
    const need = h('span', { class: 'lc-need' });
    const syncBtn = () => {
      const a = st.get().ans[i] || {};
      const left = stage.qs.filter((q) => a[q.id] == null).length;
      bReveal.disabled = left > 0;
      need.textContent = left ? `還有 ${left} 題沒猜` : '';
    };
    const reveal = () => { const cur = st.get(); st.set({ ...cur, rev: { ...cur.rev, [i]: true } }); render(); panel.querySelector('.lc-res, .lc-outs')?.scrollIntoView?.({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' }); };
    bReveal.addEventListener('click', reveal, { signal: ctx.signal });
    bSkip.addEventListener('click', reveal, { signal: ctx.signal });
    const bNext = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary' }, `下一站：${STAGES[i + 1]?.label ?? ''} →`);
    bNext.addEventListener('click', () => go(i + 1), { signal: ctx.signal });

    const btns = h('div', { class: 'lc-btns' });
    if (!revealed) { btns.append(bReveal, bSkip, need); syncBtn(); } else if (i < STAGES.length - 1) btns.append(bNext);

    const outs = revealed ? h('div', { class: 'lc-outs' }, h('h5', {}, '真機輸出（client）'),
      ...stage.obs.map((n) => termFromStep(runStep(rec, n), { prompt: 'client$' }))) : null;
    const cmdTerm = stage.cmdStep ? termFromStep(runStep(rec, stage.cmdStep), { prompt: 'client$' }) : null;

    panel.replaceChildren(...[
      h('p', { class: 'lc-h' }, `${stage.label}`),
      h('p', { class: 'lc-intro', html: inlineMd(stage.intro) }),
      cmdTerm, state,
      qs.length ? h('ol', { class: 'lc-qs' }, ...qs) : null,
      btns, outs].filter(Boolean));

    // 計分
    let hit = 0; let done = 0;
    STAGES.forEach((x, k) => { if (!s.rev[k]) return; x.qs.forEach((q) => { done += 1; if ((s.ans[k] || {})[q.id] === q.ans) hit += 1; }); });
    score.innerHTML = done ? `已揭曉 ${done}／${total} 題，猜中 <strong>${hit}</strong> 題` : `共 ${total} 題：每一站先猜，再看真機輸出`;
  }

  render();
}
