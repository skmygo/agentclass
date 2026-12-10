// 從封包判別故障：給一段 client 上錄到的 tcpdump（取自 runs/race.json），讀者選是哪一種故障，
// 揭曉時指出判別依據。只有 SYN 重送的兩題，DROP 與回程路由不見都算對——從 client 這一端分不出來。
import { parseWatch80 } from './conn-race.js';

const CSS = `
.pj { display: grid; gap: .7rem; }
.pj :is(button):focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.pj-top { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; font-size: .86rem; }
.pj-top b { font-variant-numeric: tabular-nums; }
.pj-cap { margin: 0; font-size: .9rem; font-weight: 700; }
.pj-pk { margin: 0; padding: .55rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-term-bg); color: var(--ac-term-fg);
  font-family: var(--ac-font-mono); font-size: .8rem; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.pj-pk mark { background: var(--ac-mark-soft, var(--ac-warn-soft)); color: var(--ac-fg); border-radius: 3px; padding: 0 .15rem; }
.pj-opts { display: flex; flex-wrap: wrap; gap: .35rem; }
.pj-opts .ac-btn { min-height: 38px; }
.pj-opts .ac-btn.is-right { border-color: var(--ac-ok); color: var(--ac-ok); }
.pj-opts .ac-btn.is-wrong { border-color: var(--ac-danger); color: var(--ac-danger); }
.pj-nav { display: flex; flex-wrap: wrap; gap: .4rem; }
.pj-nav .ac-btn { min-height: 36px; }
.pj-dots { display: flex; gap: .3rem; }
.pj-dots span { width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--ac-border-strong); }
.pj-dots span.is-ok { background: var(--ac-ok); border-color: var(--ac-ok); }
.pj-dots span.is-bad { background: var(--ac-danger); border-color: var(--ac-danger); }
.pj-dots span.is-cur { outline: 2px solid var(--ac-accent); outline-offset: 1px; }
`;

const CHOICES = [
  { id: 'ok', label: '一切正常' },
  { id: 'stopped', label: '服務停了' },
  { id: 'drop', label: '防火牆 DROP' },
  { id: 'reject', label: '防火牆 REJECT' },
  { id: 'return', label: '回程路由不見' },
];
// 題目順序固定；step 是 race.json 的第幾步；accept 是算對的答案；key 是要標出來的字
const ROUNDS = [
  { step: 6, accept: ['drop', 'return'], key: 'Flags [S]', why: '只有 client 自己的 `[S]`，間隔約 1 秒重送、seq 不變，對方什麼都沒回。這次的答案是**防火牆 DROP**，但「回程路由不見」從 client 看一模一樣，所以兩個都算對。要分辨得到 web 上：`iptables -L INPUT -n -v` 的計數器有沒有增加、`ip route` 有沒有回 client 的路。' },
  { step: 4, accept: ['stopped'], key: 'Flags [R.]', why: 'web 回了 `[R.]`（RST），而且是幾毫秒內：封包到了、**web 的核心**說這個埠沒人聽。' },
  { step: 8, accept: ['reject'], key: 'ICMP', why: '回來的不是 TCP，是 ICMP「tcp port 80 unreachable」：這是 iptables `REJECT` 預設的回法。nc 一樣印 `Connection refused`，只有封包分得出來。' },
  { step: 2, accept: ['ok'], key: 'Flags [S.]', why: '有 `[S.]`（SYN-ACK），client 回 `[.]`（ACK），三向交握完成；`nc -z` 接著送 `[F.]` 關閉。' },
  { step: 10, accept: ['drop', 'return'], key: 'Flags [S]', why: '和第 1 題一模一樣的指紋。這次的答案其實是**回程路由不見**：SYN 到了 web，web 卻沒有路把 SYN-ACK 送回 192.168.77.10。從 client 端只能縮小到「DROP 或回程路由」，要到 web 上抓包或看路由才定案（[tcpdump 單元](../tcpdump-drill/)會做）。' },
];

const shorten = (line) => line.replace(/, options \[[^\]]*\]/, '').replace(/, win \d+/, '');

export async function mount(el, ctx) {
  const { h, runStep, inlineMd, escapeHtml, note } = ctx.lib;
  ctx.css(CSS);
  const run = await ctx.runs('race');
  const rounds = ROUNDS.map((r) => ({ ...r, ...parseWatch80(runStep(run, r.step)?.output) }));
  const st = ctx.persist('pj', { default: { i: 0, ans: {} }, validate: (v) => v && Number.isInteger(v.i) && v.i >= 0 && v.i < ROUNDS.length && typeof v.ans === 'object', version: 1 });
  let s = st.get();
  const root = h('div', { class: 'pj' });
  el.append(root);

  function draw() {
    const r = rounds[s.i];
    const a = s.ans[s.i];
    const done = a != null;
    const right = done && r.accept.includes(a);
    const lines = r.packets.map((p) => shorten(p.line));
    const html = lines.map((l) => {
      const e = escapeHtml(l);
      return done ? e.replace(escapeHtml(r.key), `<mark>${escapeHtml(r.key)}</mark>`) : e;
    }).join('\n');
    const score = Object.entries(s.ans).filter(([k, v]) => rounds[k].accept.includes(v)).length;
    const dots = h('span', { class: 'pj-dots', 'aria-hidden': 'true' }, rounds.map((x, k) => h('span', {
      class: `${s.ans[k] != null ? (x.accept.includes(s.ans[k]) ? 'is-ok' : 'is-bad') : ''}${k === s.i ? ' is-cur' : ''}`,
    })));
    const opts = h('div', { class: 'pj-opts', role: 'group', 'aria-label': '是哪一種故障' }, CHOICES.map((c) => {
      const cls = done ? (r.accept.includes(c.id) ? ' is-right' : c.id === a ? ' is-wrong' : '') : '';
      const b = h('button', { type: 'button', class: `ac-btn ac-btn--sm${cls}`, disabled: done, 'aria-pressed': String(a === c.id) }, c.label);
      b.addEventListener('click', () => { s = { ...s, ans: { ...s.ans, [s.i]: c.id } }; st.set(s); draw(); root.querySelector('.pj-next')?.focus(); });
      return b;
    }));
    const prev = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', disabled: s.i === 0 }, '上一題');
    const next = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary pj-next', disabled: s.i === rounds.length - 1 }, '下一題');
    prev.addEventListener('click', () => { s = { ...s, i: s.i - 1 }; st.set(s); draw(); });
    next.addEventListener('click', () => { s = { ...s, i: s.i + 1 }; st.set(s); draw(); });
    const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost' }, '全部重來');
    reset.addEventListener('click', () => { s = { i: 0, ans: {} }; st.set(s); draw(); });
    const parts = [
      h('div', { class: 'pj-top' }, h('span', {}, `第 ${s.i + 1}／${rounds.length} 題`), dots, h('span', {}, '答對 ', h('b', {}, String(score)), `／${Object.keys(s.ans).length}`)),
      h('p', { class: 'pj-cap', html: inlineMd(`client 上執行 \`nc -zv -w 3 web.lab 80\` 時，tcpdump 錄到這些封包（拿掉了 options 與 win 欄位）：`) }),
      h('pre', { class: 'pj-pk', tabindex: '0', html }),
      h('p', { class: 'pj-cap' }, '這是哪一種故障？'),
      opts,
    ];
    if (done) {
      parts.push(note({ tone: right ? 'ok' : 'warn', html: inlineMd(`${right ? '**對。**' : '**不對。**'}${r.why} nc 印出：\`${r.msg}\`，耗時 ${r.ms < 1000 ? `${r.ms} ms` : `${(r.ms / 1000).toFixed(2)} 秒`}。`) }));
    }
    parts.push(h('div', { class: 'pj-nav' }, prev, next, reset));
    root.replaceChildren(...parts);
  }
  draw();
}
