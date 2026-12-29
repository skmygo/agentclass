// 三盞燈：每個事件有兩到三盞燈（電腦檢查過／有人看懂／主辦單位認可），讀者逐盞猜「亮」或「沒亮」，猜了才揭曉理由。
// 資料在 <ac-widget> 內嵌的 JSON：asof、lights、cases[{id,title,lights:{key:{on,why}},src}]、after。作答存在讀者瀏覽器。

const CSS = `
.lt { display: grid; gap: .75rem; }
.lt-case { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .8rem .95rem; display: grid; gap: .6rem; }
.lt-title { margin: 0; font-size: 1rem; font-weight: 700; }
.lt-row { display: grid; grid-template-columns: 2.2rem minmax(0, 1fr) auto; gap: .3rem .65rem; align-items: center; border-top: 1px solid var(--ac-border); padding-top: .55rem; }
.lt-bulb { width: 2rem; height: 2rem; border-radius: 999px; border: 2px dashed var(--ac-border-strong); background: var(--ac-bg); display: inline-flex; align-items: center; justify-content: center; font-size: .85rem; font-weight: 700; color: var(--ac-fg-muted); }
.lt-bulb.is-on { border: 2px solid var(--ac-ok); background: var(--ac-ok-soft); color: var(--ac-ok); }
.lt-bulb.is-off { border: 2px solid var(--ac-border-strong); background: var(--ac-surface); }
.lt-name { font-weight: 600; }
.lt-acts { display: flex; gap: .4rem; }
.lt-acts .ac-btn { min-height: 40px; min-width: 4.2rem; justify-content: center; }
.lt-res { font-size: .88rem; font-weight: 700; white-space: nowrap; }
.lt-res.is-ok { color: var(--ac-ok); }
.lt-res.is-bad { color: var(--ac-danger); }
.lt-why { grid-column: 2 / -1; margin: 0; font-size: .92rem; }
.lt-why:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); border-radius: 3px; }
.lt-src { margin: 0; font-size: .8rem; color: var(--ac-fg-muted); }
.lt-foot { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .5rem; font-size: .9rem; color: var(--ac-fg-muted); }
.lt-after { margin: 0; border-left: 3px solid var(--ac-ok); background: var(--ac-ok-soft); padding: .6rem .8rem; border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; }
@container (max-width: 460px) { .lt-row { grid-template-columns: 2.2rem minmax(0, 1fr); } .lt-acts, .lt-res { grid-column: 2; } .lt-acts .ac-btn { flex: 1; } }
`;

export function mount(el, ctx) {
  const { h, inlineMd } = ctx.lib;
  const { lights, cases, asof, after } = ctx.data || {};
  if (!lights || !cases) throw new Error('三盞燈沒有資料（內嵌 JSON）');
  ctx.css(CSS);
  const all = cases.flatMap((c) => Object.keys(c.lights).map((k) => ({ key: `${c.id}.${k}`, on: c.lights[k].on })));
  const sig = all.map((x) => `${x.key}:${x.on ? 1 : 0}`).join('|');
  const store = ctx.persist('picks', { default: { sig, picks: {} }, validate: (v) => v && v.sig === sig && typeof v.picks === 'object' });
  let picks = { ...store.get().picks };

  const list = h('div', { class: 'lt' });
  const score = h('span', { 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '重來');
  const end = h('div', { 'aria-live': 'polite' });
  reset.addEventListener('click', () => { picks = {}; store.reset(); render(); list.querySelector('button')?.focus({ preventScroll: true }); });
  el.append(h('div', { class: 'lt' }, list, h('div', { class: 'lt-foot' }, score, reset), end));

  function choose(key, on) {
    if (key in picks) return;
    picks[key] = on;
    store.set({ sig, picks });
    render();
    list.querySelector(`[data-why="${key}"]`)?.focus({ preventScroll: true });
  }

  function row(c, k) {
    const key = `${c.id}.${k}`;
    const { on, why } = c.lights[k];
    const done = key in picks;
    const ok = picks[key] === on;
    return h('div', { class: 'lt-row' },
      h('span', { class: `lt-bulb${done ? (on ? ' is-on' : ' is-off') : ''}`, 'aria-hidden': 'true' }, done ? (on ? '亮' : '暗') : '？'),
      h('span', { class: 'lt-name' }, lights[k]),
      done
        ? h('span', { class: `lt-res ${ok ? 'is-ok' : 'is-bad'}` }, `${ok ? '✓ 猜對' : '✗ 猜錯'}：${on ? '亮' : '沒亮'}`)
        : h('div', { class: 'lt-acts', role: 'group', 'aria-label': `${c.title}：${lights[k]}` },
          h('button', { type: 'button', class: 'ac-btn', onclick: () => choose(key, true) }, '亮'),
          h('button', { type: 'button', class: 'ac-btn', onclick: () => choose(key, false) }, '沒亮')),
      done ? h('p', { class: 'lt-why', tabindex: '-1', 'data-why': key, html: inlineMd(why) }) : null);
  }

  function render() {
    list.replaceChildren(...cases.map((c) => h('section', { class: 'lt-case' },
      h('h4', { class: 'lt-title', html: inlineMd(c.title) }),
      Object.keys(c.lights).map((k) => row(c, k)),
      Object.keys(c.lights).every((k) => `${c.id}.${k}` in picks) ? h('p', { class: 'lt-src', html: inlineMd(`依據：${c.src}`) }) : null)));
    const done = all.filter((x) => x.key in picks);
    const right = done.filter((x) => picks[x.key] === x.on).length;
    score.textContent = `${asof ? `${asof}。` : ''}猜對 ${right}／${all.length}${done.length < all.length ? `，還有 ${all.length - done.length} 盞` : ''}`;
    end.replaceChildren(...(done.length === all.length && after ? [h('p', { class: 'lt-after', html: inlineMd(after) })] : []));
  }
  render();
}
