// 埠對應圖解：主機上的埠怎麼轉進容器。讀者設定三個容器的 -p（主機埠、容器埠、綁哪個位址），
// 再從「本機瀏覽器」或「區網另一台電腦」連某個主機埠，逐站看封包走到哪裡、在哪裡失敗。
// 「容器裡沒人聽」的錯誤訊息取自實跑 runs/wrong-port.json；主機埠衝突在錄製環境無法重現，標為示意。

const CSS = `
.pm { display: grid; gap: .8rem; font-size: .92rem; }
.pm-ctrs { display: grid; gap: .5rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr)); }
.pm-ctr { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); padding: .5rem .6rem; display: grid; gap: .4rem; background: var(--ac-surface); min-width: 0; }
.pm-ctr.is-fail { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.pm-ctr.is-hit { outline: 2px solid var(--ac-accent); }
.pm-ctr h4 { margin: 0; font-size: .9rem; display: flex; gap: .4rem; flex-wrap: wrap; align-items: baseline; }
.pm-ctr h4 small { font-weight: 400; color: var(--ac-fg-muted); font-size: .78rem; }
.pm-listen { font-size: .8rem; color: var(--ac-fg-muted); }
.pm-listen code { font-size: .78rem; }
.pm-chk { display: inline-flex; gap: .4rem; align-items: center; min-height: 36px; cursor: pointer; font-family: var(--ac-font-mono); font-size: .84rem; }
.pm-chk input { width: 1.1rem; height: 1.1rem; accent-color: var(--ac-accent); }
.pm-map { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); gap: .3rem; align-items: center; }
.pm-map .sep { font-family: var(--ac-font-mono); color: var(--ac-fg-muted); }
.pm select { min-height: 36px; padding: 0 .3rem; font: inherit; font-size: .82rem; background: var(--ac-surface); color: var(--ac-fg); border: 1px solid var(--ac-border-strong); border-radius: 6px; min-width: 0; width: 100%; }
.pm select:disabled { opacity: .5; }
.pm-spec { font-family: var(--ac-font-mono); font-size: .8rem; overflow-wrap: anywhere; }
.pm-host { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); overflow: hidden; }
.pm-host-h { padding: .35rem .6rem; background: var(--ac-surface-2); font-weight: 600; font-size: .85rem; display: flex; gap: .5rem; flex-wrap: wrap; justify-content: space-between; }
.pm-host-h small { font-weight: 400; color: var(--ac-fg-muted); }
.pm-l { display: flex; gap: .5rem; align-items: baseline; flex-wrap: wrap; padding: .3rem .6rem; border-top: 1px solid var(--ac-border); font-family: var(--ac-font-mono); font-size: .82rem; }
.pm-l.is-fail { color: var(--ac-danger); }
.pm-l small { font-family: var(--ac-font-sans); color: var(--ac-fg-muted); font-size: .78rem; }
.pm-l.is-hit { background: var(--ac-mark-soft); }
.pm-test { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.pm-test select { width: auto; }
.pm-test .ac-btn { min-height: 36px; }
.pm-trace { display: flex; flex-wrap: wrap; gap: .3rem; align-items: center; min-height: 2.4rem; }
.pm-hop { padding: .3rem .55rem; border: 1px solid var(--ac-border-strong); border-radius: 999px; font-size: .8rem; font-family: var(--ac-font-mono); background: var(--ac-surface); opacity: 1; transition: opacity .25s, transform .25s; }
.pm-hop.is-wait { opacity: 0; transform: translateX(-4px); }
.pm-hop.is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.pm-hop.is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.pm-arr { color: var(--ac-fg-subtle); }
.pm-arr.is-wait { opacity: 0; }
.pm-note { margin: 0; padding: .55rem .8rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; line-height: 1.7; }
.pm-note.is-ok { border-left-color: var(--ac-ok); background: var(--ac-ok-soft); }
.pm-note.is-bad { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.pm-note pre { margin: .4rem 0 0; padding: .45rem .6rem; background: var(--ac-term-bg); color: var(--ac-term-fg); border-radius: 6px; font-size: .78rem; white-space: pre-wrap; overflow-wrap: anywhere; }
`;

const CTRS = [
  { id: 'web', image: 'nginx:1.31', listen: '80', app: 'nginx' },
  { id: 'web2', image: 'nginx:1.31', listen: '80', app: 'nginx' },
  { id: 'api', image: 'hello-app（Flask）', listen: '8000', app: 'Flask' },
];
const HOST_PORTS = ['80', '3000', '8000', '8080', '8081'];
const CPORTS = ['80', '8000', '8080'];
const DEFAULT = {
  web: { on: true, host: '8080', cport: '80', bind: '0.0.0.0' },
  web2: { on: true, host: '8081', cport: '80', bind: '0.0.0.0' },
  api: { on: true, host: '8000', cport: '8000', bind: '127.0.0.1' },
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function mount(el, ctx) {
  const { h } = ctx.lib;
  el.append(h('style', {}, CSS));
  let wrong = null;
  try { wrong = await ctx.runs('wrong-port'); } catch { wrong = null; }

  const saved = ctx.state.get('cfg', null);
  let cfg = JSON.parse(JSON.stringify(saved && saved.web && saved.web2 && saved.api ? saved : DEFAULT));
  let timers = [];
  let hit = null; // { ctr, port }

  const ctrBox = h('div', { class: 'pm-ctrs', role: 'list', 'aria-label': '容器與它們的 -p 設定' });
  const hostList = h('div', {});
  const host = h('div', { class: 'pm-host' },
    h('div', { class: 'pm-host-h' }, '主機上被 Docker 占用的埠', h('small', {}, '依啟動順序：web → web2 → api')), hostList);
  const src = h('select', { 'aria-label': '從哪裡連' },
    h('option', { value: 'local' }, '本機瀏覽器 localhost'),
    h('option', { value: 'lan' }, '區網另一台電腦'));
  const port = h('select', { 'aria-label': '連到主機的哪個埠' }, ...HOST_PORTS.map((p) => h('option', { value: p }, `:${p}`)));
  port.value = '8080';
  const go = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' }, '連線');
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--ghost' }, '重設');
  const trace = h('div', { class: 'pm-trace', 'aria-hidden': 'true' });
  const note = h('div', { class: 'pm-note', 'aria-live': 'polite' });

  el.append(h('div', { class: 'pm' },
    ctrBox, host,
    h('div', { class: 'pm-test', role: 'group', 'aria-label': '測試連線' }, src, h('span', {}, '連到主機'), port, go, reset),
    trace, note));

  // 依啟動順序決定誰拿到主機埠；同一個主機埠第二個要的人啟動失敗
  function resolve() {
    const owner = {};
    const state = {};
    for (const c of CTRS) {
      const m = cfg[c.id];
      if (!m.on) { state[c.id] = { ok: true, published: false }; continue; }
      if (owner[m.host]) state[c.id] = { ok: false, published: false, by: owner[m.host] };
      else { owner[m.host] = c.id; state[c.id] = { ok: true, published: true }; }
    }
    return { owner, state };
  }

  function sel(options, value, label, onChange, disabled) {
    const s = h('select', { 'aria-label': label }, ...options.map(([v, t]) => h('option', { value: v }, t)));
    s.value = value;
    s.disabled = !!disabled;
    s.addEventListener('change', () => onChange(s.value), { signal: ctx.signal });
    return s;
  }

  function spec(m) { return `-p ${m.bind === '127.0.0.1' ? '127.0.0.1:' : ''}${m.host}:${m.cport}`; }

  function render() {
    const { state } = resolve();
    ctrBox.textContent = '';
    for (const c of CTRS) {
      const m = cfg[c.id];
      const st = state[c.id];
      const box = h('input', { type: 'checkbox' });
      box.checked = m.on;
      box.addEventListener('change', () => { m.on = box.checked; changed(); }, { signal: ctx.signal });
      const upd = (k) => (v) => { m[k] = v; changed(); };
      ctrBox.append(h('div', { class: `pm-ctr${st.ok ? '' : ' is-fail'}${hit && hit.ctr === c.id ? ' is-hit' : ''}`, role: 'listitem' },
        h('h4', {}, `容器 ${c.id}`, h('small', {}, c.image)),
        h('div', { class: 'pm-listen', html: `裡面的 ${c.app} 聽 <code>${c.listen}</code> 埠` }),
        h('label', { class: 'pm-chk' }, box, '加上 -p'),
        h('div', { class: 'pm-map' },
          sel(HOST_PORTS.map((p) => [p, `主機 ${p}`]), m.host, `${c.id} 的主機埠`, upd('host'), !m.on),
          h('span', { class: 'sep', 'aria-hidden': 'true' }, '→'),
          sel(CPORTS.map((p) => [p, `容器 ${p}`]), m.cport, `${c.id} 的容器埠`, upd('cport'), !m.on)),
        sel([['0.0.0.0', '綁 0.0.0.0（所有介面）'], ['127.0.0.1', '綁 127.0.0.1（只有本機）']], m.bind, `${c.id} 綁定的主機位址`, upd('bind'), !m.on),
        h('div', { class: 'pm-spec' }, m.on ? spec(m) : '（沒有 -p：主機連不進來）'),
        st.ok ? null : h('div', { class: 'pm-listen', html: `<strong>啟動失敗（示意）</strong>：主機的 ${m.host} 埠已經給 <code>${st.by}</code> 用了。` })));
    }
    hostList.textContent = '';
    let any = false;
    for (const c of CTRS) {
      const m = cfg[c.id];
      const st = state[c.id];
      if (!m.on) continue;
      any = true;
      if (st.ok) {
        hostList.append(h('div', { class: `pm-l${hit && hit.port === m.host ? ' is-hit' : ''}` },
          `${m.bind}:${m.host} → ${c.id}:${m.cport}`,
          h('small', {}, m.cport === c.listen ? '容器裡有程式在聽' : `容器裡沒人聽 ${m.cport}`)));
      } else {
        hostList.append(h('div', { class: 'pm-l is-fail' }, `${m.bind}:${m.host} ✗ ${c.id}`, h('small', {}, `被 ${st.by} 占用，${c.id} 沒有啟動`)));
      }
    }
    if (!any) hostList.append(h('div', { class: 'pm-l' }, h('small', {}, '沒有任何容器加 -p：從主機外面完全連不進任何容器。')));
    ctx.state.set('cfg', cfg);
  }

  function changed() {
    hit = null;
    clear();
    trace.textContent = '';
    say('設定改好了，選來源與主機埠再按「連線」。', '');
    render();
  }

  function say(html, tone) { note.className = `pm-note${tone ? ` is-${tone}` : ''}`; note.innerHTML = html; }
  function clear() { timers.forEach(clearTimeout); timers = []; }

  function connect() {
    clear();
    const p = port.value;
    const lan = src.value === 'lan';
    const { owner } = resolve();
    const cid = owner[p];
    const c = CTRS.find((x) => x.id === cid);
    const m = cid ? cfg[cid] : null;
    const hops = [];
    let verdict;
    hops.push([lan ? '區網電腦' : '本機瀏覽器', '']);
    if (!cid) {
      hops.push([`主機 :${p}`, 'bad']);
      verdict = [`主機的 <code>${p}</code> 埠上<strong>沒有任何程式在聽</strong>（沒有容器用 <code>-p ${p}:…</code> 成功啟動），連線直接被拒絕，瀏覽器顯示無法連線。檢查 <code>-p</code> 的主機埠有沒有寫對、容器有沒有真的在跑。`, 'bad'];
    } else if (lan && m.bind === '127.0.0.1') {
      hops.push([`主機 :${p}`, 'bad']);
      verdict = [`<code>${cid}</code> 的埠只綁在 <code>127.0.0.1:${p}</code>：只接受這台電腦自己發出的連線，<strong>區網其他電腦連不進來</strong>。這正是錄製環境用 <code>-p 127.0.0.1::80</code> 的原因——不讓共用主機上的服務被別人連到。要開放給區網就綁 <code>0.0.0.0</code>（不寫位址時的預設）。`, 'bad'];
    } else {
      hops.push([`主機 ${m.bind}:${p}`, 'ok']);
      if (m.cport !== c.listen) {
        hops.push([`${cid}:${m.cport}`, 'bad']);
        const out = wrong && wrong.steps[1] ? wrong.steps[1].output : '';
        verdict = [`主機把連線轉進 <code>${cid}</code> 的 <code>${m.cport}</code> 埠，但容器裡的 ${c.app} 聽的是 <code>${c.listen}</code>，<strong>${m.cport} 沒人在聽</strong>，瀏覽器會顯示連線被中斷或沒有回應。主機埠沒寫錯、容器也在跑，最容易被忽略。在 nginx 容器裡直接連一個沒人聽的埠，真機是這樣（<code>wrong-port.json</code> 第 2 步）：${out ? `<pre>${esc(out.trim())}</pre>` : ''}改成 <code>-p ${p}:${c.listen}</code> 就好。`, 'bad'];
      } else {
        hops.push([`${cid}:${m.cport}`, 'ok'], [c.app, 'ok']);
        verdict = [`成功：主機的 <code>${p}</code> 轉進 <code>${cid}</code> 的 <code>${m.cport}</code>，${c.app} 回應了首頁${c.app === 'nginx' ? '（<code>Welcome to nginx!</code>）' : ''}。${lan ? '因為綁的是 <code>0.0.0.0</code>，區網的電腦也連得到。' : ''}`, 'ok'];
      }
    }
    hit = cid ? { ctr: cid, port: p } : null;
    render();
    trace.textContent = '';
    const els = [];
    hops.forEach(([t, tone], i) => {
      if (i) els.push(h('span', { class: 'pm-arr' }, '→'));
      els.push(h('span', { class: `pm-hop${tone ? ` is-${tone}` : ''}` }, t));
    });
    trace.append(...els);
    if (ctx.reducedMotion) { say(...verdict); return; }
    els.forEach((e) => e.classList.add('is-wait'));
    say('連線中…', '');
    els.forEach((e, i) => timers.push(setTimeout(() => e.classList.remove('is-wait'), 180 * i)));
    timers.push(setTimeout(() => say(...verdict), 180 * els.length));
  }

  go.addEventListener('click', connect, { signal: ctx.signal });
  reset.addEventListener('click', () => { cfg = JSON.parse(JSON.stringify(DEFAULT)); changed(); }, { signal: ctx.signal });

  render();
  say('預設：web 用 <code>-p 8080:80</code>、web2 用 <code>-p 8081:80</code>、api 只綁本機。先按「連線」試 8080，再試試：把 web2 的主機埠也改成 8080、把 api 的容器埠改成 80、從區網連 api 的 8000。', '');
  return () => clear();
}
