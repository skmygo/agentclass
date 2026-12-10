// 反向題：給一個耗時（立刻／約 3 秒／約 5 秒），讀者勾出所有可能造成它的故障，再看每一個的真機輸出差在哪一行。
// 十一種故障的症狀都取自 runs/triage.json（和症狀分流器同一份紀錄）。
const CSS = `
.rv { display: grid; gap: .7rem; }
.rv button:focus-visible, .rv input:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.rv-q { margin: 0; font-size: .95rem; font-weight: 700; }
.rv-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: .3rem; margin: 0; padding: 0; list-style: none; }
.rv-list label { display: flex; align-items: center; gap: .45rem; min-height: 38px; padding: .25rem .55rem; border: 1px solid var(--ac-border);
  border-radius: var(--ac-radius-sm); font-size: .88rem; cursor: pointer; }
.rv-list input { width: 18px; height: 18px; accent-color: var(--ac-accent); flex: none; }
.rv-list label.is-right { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.rv-list label.is-missed { border-color: var(--ac-warn); background: var(--ac-warn-soft); }
.rv-list label.is-wrong { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.rv-list small { margin-left: auto; font-size: .72rem; font-weight: 700; }
.rv-bar { display: flex; flex-wrap: wrap; gap: .5rem; }
.rv-bar .ac-btn { min-height: 36px; }
.rv-ev { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.rv-ev li { display: grid; gap: .15rem; padding: .45rem .6rem; border-left: 3px solid var(--ac-accent); background: var(--ac-surface); border-radius: 0 6px 6px 0; }
.rv-ev b { font-size: .88rem; }
.rv-ev code { font-family: var(--ac-font-mono); font-size: .8rem; overflow-wrap: anywhere; }
.rv-ev mark { background: var(--ac-mark-soft, var(--ac-warn-soft)); color: inherit; padding: 0 .1rem; border-radius: 3px; }
.rv-ev span { font-size: .84rem; color: var(--ac-fg-muted); }
`;

// step：triage.json 裡症狀那一步；key：輸出裡最能區分它的那段文字
const CAUSES = [
  { id: 'link', label: 'client 網卡關閉', step: 2, key: 'Could not resolve host', why: '解析名字就失敗，但其實是封包出不了網卡' },
  { id: 'svc', label: 'web 的服務沒開', step: 11, key: 'after 0 ms', why: 'web 回 RST' },
  { id: 'listen', label: 'nginx 只聽 127.0.0.1', step: 21, key: 'after 0 ms', why: '訊息和「服務沒開」一字不差，要到 web 上 `ss -tlnp` 才分得出來' },
  { id: 'noroute', label: 'client 沒有預設路由', step: 24, key: 'after 0 ms', why: '訊息也一樣，差別在 client 的 `ip route get`' },
  { id: 'bad-gw', label: '後端停掉（HTTP 502）', step: 27, key: 'HTTP 502', why: '有 HTTP 狀態碼：網路全通' },
  { id: 'gw', label: 'client 的閘道寫錯', step: 5, key: 'after 3104 ms', why: 'client 問不到閘道的 MAC' },
  { id: 'hosts', label: '/etc/hosts 指到不存在的 IP', step: 32, key: 'after 3089 ms', why: '和閘道寫錯幾乎一樣；`getent hosts` 才看得出位址不對' },
  { id: 'gw-timeout', label: '後端太慢（HTTP 504）', step: 29, key: 'HTTP 504', why: '有 HTTP 狀態碼：3 秒是 nginx 等後端的上限' },
  { id: 'dns', label: 'DNS 伺服器指錯', step: 8, key: 'Resolving timed out', why: '卡在解析名字' },
  { id: 'fw', label: 'web 防火牆 DROP', step: 14, key: 'Timeout was reached', why: '卡在連線' },
  { id: 'ret', label: 'web 回程路由不見', step: 18, key: 'Timeout was reached', why: '和防火牆 DROP 一字不差，要到 web 上查' },
];
const BUCKETS = [
  { id: 'fast', label: '立刻（0.1 秒內）', test: (t) => t < 0.1 },
  { id: 'three', label: '約 3 秒', test: (t) => t >= 2.5 && t < 4 },
  { id: 'five', label: '約 5 秒', test: (t) => t >= 4.5 },
];

export async function mount(el, ctx) {
  const { h, inlineMd, escapeHtml, choiceGroup, runStep, note } = ctx.lib;
  const run = await ctx.runs('triage');
  ctx.css(CSS);
  const time = (c) => Number((runStep(run, c.step)?.output.match(/time_total=([\d.]+)s/) || [0, 0])[1]);
  const st = ctx.persist('rv', { default: { bucket: 'three', checked: {}, done: {} }, validate: (v) => v && typeof v.bucket === 'string' && typeof v.checked === 'object', version: 1 });
  let s = st.get();

  const pick = choiceGroup(BUCKETS.map((b) => ({ id: b.id, label: b.label })), {
    label: '耗時', value: s.bucket, variant: 'seg', onChange: (id) => { s = { ...s, bucket: id }; st.set(s); render(); },
  });
  const body = h('div', { class: 'rv' });
  el.append(h('div', { class: 'rv' }, pick.el, body));

  function render() {
    const b = BUCKETS.find((x) => x.id === s.bucket);
    const answer = new Set(CAUSES.filter((c) => b.test(time(c))).map((c) => c.id));
    const checked = new Set(s.checked[b.id] || []);
    const done = !!s.done[b.id];
    const items = CAUSES.map((c) => {
      const box = h('input', { type: 'checkbox', disabled: done });
      box.checked = checked.has(c.id);
      box.addEventListener('change', () => {
        const set = new Set(s.checked[b.id] || []);
        if (box.checked) set.add(c.id); else set.delete(c.id);
        s = { ...s, checked: { ...s.checked, [b.id]: [...set] } };
        st.set(s);
      });
      let cls = '';
      let tag = null;
      if (done) {
        if (answer.has(c.id) && checked.has(c.id)) { cls = 'is-right'; tag = '✓'; }
        else if (answer.has(c.id)) { cls = 'is-missed'; tag = '漏了'; }
        else if (checked.has(c.id)) { cls = 'is-wrong'; tag = '不是'; }
      }
      return h('li', {}, h('label', { class: cls }, box, h('span', {}, c.label), tag ? h('small', {}, tag) : null));
    });
    const parts = [h('p', { class: 'rv-q' }, `curl ${b.label}就結束了。哪些故障會造成這個耗時？全部勾起來：`), h('ul', { class: 'rv-list' }, ...items)];
    const bar = h('div', { class: 'rv-bar' });
    if (!done) {
      const go = h('button', { type: 'button', class: 'ac-btn ac-btn--primary ac-btn--sm' }, '對答案');
      go.addEventListener('click', () => { s = { ...s, done: { ...s.done, [b.id]: true } }; st.set(s); render(); });
      bar.append(go);
    } else {
      const again = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost' }, '重做這一題');
      again.addEventListener('click', () => { const d = { ...s.done }; delete d[b.id]; s = { ...s, done: d }; st.set(s); render(); });
      bar.append(again);
    }
    parts.push(bar);
    if (done) {
      const right = [...answer].every((id) => checked.has(id)) && [...checked].every((id) => answer.has(id));
      parts.push(note({ tone: right ? 'ok' : 'warn', html: inlineMd(`${right ? '**全對。**' : '**有幾個沒抓到或多勾了。**'}同樣是「${b.label}」，至少有 ${answer.size} 種原因。耗時只能**縮小範圍**，真正把它們分開的是輸出的那一行——下面是每一種的真機輸出，標出來的地方就是差別：`) }));
      parts.push(h('ul', { class: 'rv-ev' }, ...CAUSES.filter((c) => answer.has(c.id)).map((c) => {
        const out = runStep(run, c.step).output.split('\n').filter((l) => /^curl:|^HTTP \d/.test(l)).join('\n');
        const html = escapeHtml(out).replace(escapeHtml(c.key), `<mark>${escapeHtml(c.key)}</mark>`).replace(/\n/g, '<br>');
        return h('li', {}, h('b', {}, `${c.label}（${time(c).toFixed(3)} 秒）`), h('code', { html }), h('span', { html: inlineMd(c.why) }));
      })));
    }
    body.replaceChildren(...parts);
  }

  render();
}
