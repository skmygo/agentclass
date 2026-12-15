// 漏斗：2026-12-15 上午 AI 隊伍挑戰開放問題的六輪篩選，最後一步是「停損」。
// 上方是時間軸（每一輪一條，看得出哪幾輪是平行進行的，可以點），中間是這一輪的漏斗：
// 每一層一條長條（對數比例，1 和 3,990 才放得進同一張圖），下面是這一輪的結論。
// 資料全部來自 <ac-widget> 內嵌的 JSON（事實來源：2026-12-15 實作紀錄 C 節），widget 不自己編數字。
// 有 ask 的輪次（和最後的停損）先問「你會怎麼做？」：讀者選完（或按「直接看結論」）才顯示隊伍當時的結論。
// 選擇記在讀者瀏覽器，上方顯示「和隊伍的判斷一致幾次」。自動播放碰到還沒回答的問題會停下來等。

const CSS = `
.fn { display: grid; gap: .75rem; }
.fn-gantt { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.fn-row { display: grid; grid-template-columns: 2.2rem 1fr; align-items: center; gap: .4rem; }
.fn-rno { font: 600 .8rem var(--ac-font-mono); color: var(--ac-fg-muted); text-align: right; }
.fn-track { position: relative; height: 40px; border-radius: var(--ac-radius-sm); background: var(--ac-surface); border: 1px solid var(--ac-border); }
.fn-seg { position: absolute; top: 3px; bottom: 3px; min-width: 36px; max-width: 100%; border-radius: 4px; border: 2px solid var(--fn-c); background: var(--ac-bg);
  color: var(--ac-fg); font: 600 .74rem var(--ac-font-sans); cursor: pointer; padding: 0 .3rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fn-seg:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.fn-seg.is-cur { background: var(--fn-c); color: var(--ac-bg); }
.fn-axis { display: flex; justify-content: space-between; margin-left: 2.6rem; font: .74rem var(--ac-font-mono); color: var(--ac-fg-muted); }
.fn-legend { display: flex; flex-wrap: wrap; gap: .2rem .9rem; margin: .4rem 0 0 2.6rem; padding: 0; list-style: none; font-size: .8rem; color: var(--ac-fg-muted); }
.fn-legend li { display: inline-flex; align-items: center; gap: .3rem; }
.fn-legend li::before { content: ''; width: .75rem; height: .75rem; border-radius: 2px; background: var(--fn-c); }
.fn-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .75rem .85rem; display: grid; gap: .6rem; }
.fn-meta { display: flex; flex-wrap: wrap; gap: .35rem .6rem; align-items: center; font-size: .88rem; color: var(--ac-fg-muted); }
.fn-who { display: inline-flex; align-items: center; gap: .35rem; font-weight: 700; color: var(--ac-fg); }
.fn-who::before { content: ''; width: .8rem; height: .8rem; border-radius: 50%; background: var(--fn-c); }
.fn-title { margin: 0; font-size: 1.02rem; font-weight: 700; }
.fn-bars { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.fn-bar { display: grid; gap: .2rem; }
.fn-lab { font-size: .9rem; }
.fn-line { display: flex; align-items: center; gap: .5rem; }
.fn-fill { height: 22px; border-radius: 4px; background: var(--fn-c); opacity: .85; flex: none; }
.fn-fill.is-zero { width: 22px !important; background: transparent; border: 2px dashed var(--ac-border-strong); opacity: 1; }
.fn-num { font: 700 .95rem var(--ac-font-mono); white-space: nowrap; }
.fn-num.is-zero { color: var(--ac-danger); }
.fn-verdict { margin: 0; outline: none; border-left: 3px solid var(--fn-c); background: var(--ac-bg); padding: .5rem .7rem; border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; }
.fn-verdict strong { display: block; margin-bottom: .1rem; }
.fn-stop { display: grid; gap: .5rem; }
.fn-stop p { margin: 0; }
.fn-usage { display: grid; gap: .25rem; }
.fn-gauge { position: relative; height: 26px; border-radius: 999px; background: var(--ac-bg); border: 1px solid var(--ac-border-strong); overflow: hidden; }
.fn-gauge-used { position: absolute; left: 0; top: 0; bottom: 0; background: var(--ac-accent); }
.fn-gauge-from { position: absolute; left: 0; top: 0; bottom: 0; background: var(--ac-fg-subtle); }
.fn-gauge-cap { position: absolute; top: -2px; bottom: -2px; width: 0; border-left: 3px solid var(--ac-danger); }
.fn-gauge-lab { display: flex; justify-content: space-between; font-size: .8rem; color: var(--ac-fg-muted); flex-wrap: wrap; gap: .2rem .6rem; }
.fn-sw { display: inline-flex; align-items: center; gap: .3rem; }
.fn-sw::before { content: ''; width: .8rem; height: .8rem; border-radius: 2px; flex: none; }
.fn-sw--from::before { background: var(--ac-fg-subtle); }
.fn-sw--used::before { background: var(--ac-accent); }
.fn-sw--cap::before { width: 0; height: .9rem; border-left: 3px solid var(--ac-danger); border-radius: 0; }
.fn-ask { display: grid; gap: .45rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); padding: .55rem .65rem; background: var(--ac-bg); }
.fn-ask-q { margin: 0; font-weight: 700; }
.fn-opts { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.fn-opt { width: 100%; text-align: left; min-height: 40px; padding: .45rem .65rem; border-radius: var(--ac-radius-sm); border: 1px solid var(--ac-border-strong);
  background: var(--ac-surface); color: var(--ac-fg); font: inherit; cursor: pointer; display: grid; gap: .25rem; }
.fn-opt:hover:not([disabled]) { border-color: var(--ac-accent); }
.fn-opt:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.fn-opt[disabled] { cursor: default; }
.fn-opt.is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.fn-opt.is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.fn-opt.is-dim { opacity: .75; }
.fn-opt .fn-why { font-size: .88rem; }
.fn-skip { justify-self: start; }
.fn-score { font-size: .88rem; color: var(--ac-fg-muted); }
.fn-score strong { color: var(--ac-fg); }
.fn-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .4rem .8rem; }
.fn-scale { font-size: .78rem; color: var(--ac-fg-muted); margin: 0; }
`;

const toMin = (t) => { const [hh, mm] = t.split(':').map(Number); return hh * 60 + mm; };
const fmt = (n) => n.toLocaleString('en-US');

export function mount(el, ctx) {
  const { h, inlineMd } = ctx.lib;
  ctx.css(CSS);
  const data = ctx.data || {};
  const rounds = Array.isArray(data.rounds) ? data.rounds : [];
  if (!rounds.length) throw new Error('漏斗沒有資料（內嵌 JSON 的 rounds）');
  const who = data.who || {};
  const colorOf = (r) => `var(--ac-cat-${(who[r.who] && who[r.who].color) || 1})`;

  const t0 = toMin(data.start || rounds[0].from);
  const t1 = toMin(data.end || rounds[rounds.length - 1].to);
  const span = Math.max(1, t1 - t0);
  const maxN = Math.max(...rounds.flatMap((r) => (r.funnel || []).map((f) => f.n)), 1);
  const count = rounds.length + (data.stop ? 1 : 0);

  // 時間軸：每一輪一條，位置依實際時間
  const gantt = h('ol', { class: 'fn-gantt', 'aria-label': '六輪的時間（點一輪看細節）' });
  const segs = rounds.map((r, i) => {
    const left = ((toMin(r.from) - t0) / span) * 100;
    const width = Math.max(((toMin(r.to) - toMin(r.from)) / span) * 100, 1);
    const seg = h('button', {
      type: 'button', class: 'fn-seg', style: { left: `min(${left}%, calc(100% - 40px))`, width: `${width}%`, '--fn-c': colorOf(r) },
      'aria-label': `第 ${i + 1} 輪：${r.from}–${r.to}，${r.who}`, title: `${r.from}–${r.to}　${r.who}`,
      onclick: () => player.go(i),
    }, width >= 16 ? r.from : '');
    gantt.append(h('li', { class: 'fn-row' }, h('span', { class: 'fn-rno', 'aria-hidden': 'true' }, `#${i + 1}`), h('div', { class: 'fn-track' }, seg)));
    return seg;
  });
  const axis = h('div', { class: 'fn-axis', 'aria-hidden': 'true' }, h('span', {}, data.start || rounds[0].from), h('span', {}, data.end || rounds[rounds.length - 1].to));
  const legend = h('ul', { class: 'fn-legend', 'aria-label': '顏色代表誰' }, ...Object.entries(who)
    .filter(([name, v]) => !v.hidden)
    .map(([name, v]) => h('li', { style: { '--fn-c': `var(--ac-cat-${v.color || 1})` } }, name)));
  const card = h('div', { class: 'fn-card', 'aria-live': 'polite' });
  const steps = [...rounds, ...(data.stop ? [data.stop] : [])];
  const asked = steps.map((st, i) => (st.ask && Array.isArray(st.ask.options) ? i : -1)).filter((i) => i >= 0);
  const sig = asked.map((i) => `${i}:${steps[i].ask.options.length}`).join('|');
  const store = ctx.persist('asks', { default: { sig, picks: {} }, validate: (v) => v && v.sig === sig && typeof v.picks === 'object' });
  let picks = { ...store.get().picks };            // {輪次索引: 選項索引 | 'skip'}
  const score = h('div', { class: 'fn-score', 'aria-live': 'polite' });
  function renderScore() {
    if (!asked.length) { score.hidden = true; return; }
    const done = asked.filter((i) => typeof picks[i] === 'number');
    const same = done.filter((i) => steps[i].ask.options[picks[i]]?.ok).length;
    score.innerHTML = `你的判斷和隊伍一致 <strong>${same}</strong>／${asked.length} 次`
      + (done.length < asked.length ? `（還有 ${asked.length - done.length} 個「你會怎麼做？」沒選）` : '');
  }
  const answered = (i) => !steps[i]?.ask || picks[i] != null;

  // 「你會怎麼做？」：選完顯示每個選項對不對，再接隊伍當時的結論
  function askEl(i) {
    const ask = steps[i].ask;
    const p = picks[i];
    const done = p != null;
    const opts = ask.options.map((o, k) => {
      const cls = ['fn-opt'];
      if (done) cls.push(o.ok ? 'is-ok' : k === p ? 'is-bad' : 'is-dim');
      const mark = done ? (o.ok ? '✓ ' : k === p ? '✗ ' : '') : '';
      return h('li', {}, h('button', {
        type: 'button', class: cls.join(' '), disabled: done, 'aria-pressed': done ? String(k === p) : null,
        onclick: () => { picks[i] = k; store.set({ sig, picks }); renderScore(); draw(i); card.querySelector('.fn-verdict')?.focus({ preventScroll: true }); },
      }, h('span', { html: `${mark}${inlineMd(o.text)}` }),
      done && o.why && (o.ok || k === p) ? h('span', { class: 'fn-why', html: inlineMd(o.why) }) : null));
    });
    return h('div', { class: 'fn-ask' },
      h('p', { class: 'fn-ask-q', html: inlineMd(ask.q || '看到這裡，你會怎麼做？') }),
      h('ul', { class: 'fn-opts' }, ...opts),
      done ? null : h('button', { type: 'button', class: 'ac-btn ac-btn--sm fn-skip',
        onclick: () => { picks[i] = 'skip'; store.set({ sig, picks }); renderScore(); draw(i); } }, '不猜，直接看結論'));
  }
  const verdictEl = (i, html) => (answered(i)
    ? h('div', { class: 'fn-verdict', tabindex: '-1', html: `<strong>${steps[i].ask ? '隊伍當時' : '結論'}</strong>${html}` })
    : null);
  const scale = h('p', { class: 'fn-scale' }, '長條用對數比例：1 和 3,990 才放得進同一張圖。虛線框是 0。');

  function barWidth(n) {
    if (n <= 0) return 0;
    return 8 + (Math.log10(n + 1) / Math.log10(maxN + 1)) * 72;   // 8%–80%，右邊留給數字
  }

  function renderRound(i) {
    const r = rounds[i];
    const c = colorOf(r);
    card.style.setProperty('--fn-c', c);
    const bars = (r.funnel || []).map((f) => {
      const zero = f.n === 0;
      return h('li', { class: 'fn-bar' },
        h('span', { class: 'fn-lab', html: inlineMd(f.label) }),
        h('span', { class: 'fn-line' },
          h('span', { class: `fn-fill${zero ? ' is-zero' : ''}`, style: { width: `${barWidth(f.n)}%` }, 'aria-hidden': 'true' }),
          h('span', { class: `fn-num${zero ? ' is-zero' : ''}` }, f.show || fmt(f.n))));
    });
    card.replaceChildren(
      h('div', { class: 'fn-meta' },
        h('span', {}, `第 ${i + 1} 輪`), h('span', {}, `${r.from}–${r.to}`),
        h('span', { class: 'fn-who' }, r.who),
        who[r.who]?.role ? h('span', {}, who[r.who].role) : null),
      h('h4', { class: 'fn-title', html: inlineMd(r.title) }),
      ...[h('ul', { class: 'fn-bars' }, ...bars),
        r.ask ? askEl(i) : null,
        verdictEl(i, inlineMd(r.verdict))].filter(Boolean),
    );
  }

  function renderStop() {
    const s = data.stop;
    card.style.setProperty('--fn-c', 'var(--ac-accent)');
    const g = (v) => `${Math.min(100, Math.max(0, v))}%`;
    card.replaceChildren(
      h('div', { class: 'fn-meta' }, h('span', {}, s.time || ''), h('span', { class: 'fn-who' }, '整支隊伍')),
      h('h4', { class: 'fn-title', html: inlineMd(s.title) }),
      h('div', { class: 'fn-usage' },
        h('div', { class: 'fn-gauge', role: 'img', 'aria-label': `每週用量從 ${s.from}% 到 ${s.to}%，上限 ${s.cap}%` },
          h('span', { class: 'fn-gauge-used', style: { width: g(s.to) } }),
          h('span', { class: 'fn-gauge-from', style: { width: g(s.from) } }),
          h('span', { class: 'fn-gauge-cap', style: { left: g(s.cap) } })),
        h('div', { class: 'fn-gauge-lab' },
          h('span', { class: 'fn-sw fn-sw--from' }, `開始前已用 ${s.from}%`),
          h('span', { class: 'fn-sw fn-sw--used' }, `這次挑戰：${s.from}% → ${s.to}%`),
          h('span', { class: 'fn-sw fn-sw--cap' }, `停止上限 ${s.cap}%`))),
      ...[s.ask ? askEl(rounds.length) : null,
        answered(rounds.length) ? h('div', { class: 'fn-verdict fn-stop', tabindex: '-1' },
          ...(s.lines || []).map((t) => h('p', { html: inlineMd(t) }))) : null].filter(Boolean),
    );
  }

  const player = ctx.stepper({
    count,
    interval: 3200,
    counter: (i, n) => (data.stop && i === n - 1 ? `停損（${n}／${n}）` : `第 ${i + 1} 輪／共 ${rounds.length} 輪`),
    render: (i, { via } = {}) => {
      draw(i);
      // 自動播放碰到還沒回答的「你會怎麼做？」就停下來等讀者
      if (via === 'play' && !answered(i)) setTimeout(() => player.pause(), 0);
    },
  });

  function draw(i) {
    segs.forEach((s, k) => { s.classList.toggle('is-cur', k === i); s.setAttribute('aria-current', k === i ? 'step' : 'false'); });
    if (i < rounds.length) renderRound(i); else renderStop();
    scale.hidden = i >= rounds.length;
  }

  renderScore();
  el.append(h('div', { class: 'fn' }, h('div', { class: 'fn-head' }, player.el, score), h('div', {}, gantt, axis, legend), card, scale));
}
