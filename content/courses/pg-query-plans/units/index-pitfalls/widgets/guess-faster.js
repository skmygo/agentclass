// 猜猜看：兩段 SQL 哪個比較快？
// 每回合的 SQL、執行時間中位數、計畫形狀與輸出列數，全部從 runs/*.json 裡 bench 那一步的指令與輸出解析；
// unit.md 的內嵌 JSON 只放情境、說明、對照哪個紀錄的第幾步，以及「詳見」要連到本頁哪一節。
const CSS = `
.gf { display: grid; gap: .85rem; padding: .9rem 1rem 1rem; font-size: .95rem; }
.gf-round { display: grid; gap: .85rem; }
.gf-top { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem .9rem; font-size: .85rem; color: var(--ac-fg-muted); }
.gf-top strong { color: var(--ac-fg); font-variant-numeric: tabular-nums; }
.gf-dots { display: flex; gap: 5px; margin-left: auto; }
.gf-dot { width: 12px; height: 12px; border-radius: 50%; border: 1px solid var(--ac-border-strong, var(--ac-border)); background: var(--ac-surface-2); }
.gf-dot.is-cur { border: 2px solid var(--ac-accent); background: var(--ac-accent-soft); }
.gf-dot.is-ok { border-color: var(--ac-ok); background: var(--ac-ok); }
.gf-dot.is-bad { border-color: var(--ac-danger); background: var(--ac-danger); }
.gf-q { margin: 0; font-size: 1rem; font-weight: 700; color: var(--ac-fg); }
.gf-q:focus { outline: none; }
.gf-q:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 3px; border-radius: 2px; }
.gf-ctx { margin: 0; padding: .5rem .75rem; border-left: 3px solid var(--ac-info); background: var(--ac-surface);
  border-radius: 0 var(--ac-radius-sm, 6px) var(--ac-radius-sm, 6px) 0; line-height: 1.7; }
.gf code { font-family: var(--ac-font-mono); font-size: .88em; }
.gf-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .7rem; }
.gf-card { display: grid; gap: .5rem; align-content: start; min-width: 0; padding: .6rem; border: 1px solid var(--ac-border);
  border-radius: var(--ac-radius-sm, 6px); background: var(--ac-bg); }
.gf-card.is-fast { border-color: var(--ac-ok); box-shadow: inset 0 0 0 1px var(--ac-ok); }
.gf-card__head { display: flex; align-items: center; gap: .5rem; min-height: 1.8rem; }
.gf-side { flex: none; display: inline-grid; place-items: center; width: 1.8rem; height: 1.8rem; border-radius: 50%;
  background: var(--ac-accent); color: var(--ac-accent-fg, var(--ac-bg)); font-weight: 700; font-size: .9rem; }
.gf-tag { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.gf-sql { margin: 0; padding: .55rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm, 6px);
  background: var(--ac-surface); color: var(--ac-fg); font-family: var(--ac-font-mono); font-size: .82rem; line-height: 1.6;
  white-space: pre-wrap; overflow-wrap: anywhere; }
.gf-res { display: grid; gap: .3rem; font-size: .85rem; color: var(--ac-fg-muted); }
.gf-res[hidden] { display: none; }
.gf-time { font-size: 1.15rem; font-weight: 700; color: var(--ac-fg); font-variant-numeric: tabular-nums; }
.gf-time small { font-size: .8rem; font-weight: 400; color: var(--ac-fg-muted); margin-left: .35rem; }
.gf-meter { height: 10px; border-radius: 999px; background: var(--ac-surface-2); overflow: hidden; }
.gf-meter > span { display: block; height: 100%; width: 0; min-width: 3px; border-radius: inherit; background: var(--ac-accent); transition: width .6s ease; }
.gf-meter.is-fast > span { background: var(--ac-ok); }
.gf-meter.is-slow > span { background: var(--ac-danger); }
.gf-plan { font-family: var(--ac-font-mono); font-size: .78rem; line-height: 1.5; color: var(--ac-fg); overflow-wrap: anywhere; }
.gf-ask { margin: 0; font-weight: 600; }
.gf-choices { display: flex; flex-wrap: wrap; gap: .5rem; }
.gf-choices .ac-btn { flex: 1 1 9.5rem; min-height: 44px; white-space: normal; }
.gf-choices .ac-btn kbd { margin-left: .4rem; }
.gf-choices .ac-btn[aria-disabled="true"] { cursor: default; opacity: .6; }
.gf-choices .ac-btn[aria-disabled="true"].is-right,
.gf-choices .ac-btn[aria-disabled="true"].is-wrong { opacity: 1; }
.gf-choices .ac-btn.is-right { border-color: var(--ac-ok); background: var(--ac-ok-soft); color: var(--ac-fg); font-weight: 700; }
.gf-choices .ac-btn.is-wrong { border-color: var(--ac-danger); background: var(--ac-danger-soft); color: var(--ac-fg); text-decoration: line-through; }
.gf-hint { margin: 0; font-size: .8rem; color: var(--ac-fg-muted); }
.gf-fb { display: grid; gap: .5rem; padding: .7rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm, 6px); line-height: 1.75; }
.gf-fb.is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.gf-fb.is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gf-fb p { margin: 0; }
.gf-fb__verdict { font-weight: 700; color: var(--ac-fg); }
.gf-fb a { color: var(--ac-accent); }
.gf-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
.gf-actions .ac-btn { min-height: 44px; }
.gf-sum { display: grid; gap: .7rem; }
.gf-sum__score { margin: 0; font-size: 1.2rem; font-weight: 700; color: var(--ac-fg); }
.gf-sum__best { margin: 0; color: var(--ac-fg-muted); }
.gf-list { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.gf-list li { display: grid; grid-template-columns: 1.5rem minmax(0, 1fr); gap: .4rem; font-size: .88rem; line-height: 1.65; }
.gf-mark { font-weight: 700; text-align: center; }
.gf-mark.is-ok { color: var(--ac-ok); }
.gf-mark.is-bad { color: var(--ac-danger); }
.gf-list small { color: var(--ac-fg-muted); }
.gf-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
@container (max-width: 560px) {
  .gf { padding: .75rem .7rem .85rem; }
  .gf-cards { grid-template-columns: minmax(0, 1fr); }
  .gf-dots { margin-left: 0; width: 100%; }
}
@media (prefers-reduced-motion: reduce) { .gf-meter > span { transition: none; } }
`;

const CHOICES = [
  { id: 'a', label: 'A 比較快', key: '1' },
  { id: 'b', label: 'B 比較快', key: '2' },
  { id: 'same', label: '差不多（兩倍以內）', key: '3' },
];

/** 去掉 SQL 共同的縮排與頭尾空行 */
function dedent(s) {
  const lines = String(s).replace(/^\s*\n/, '').replace(/\s+$/, '').split('\n');
  const widths = lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length);
  const cut = widths.length ? Math.min(...widths) : 0;
  return lines.map((l) => l.slice(cut)).join('\n');
}

/** 解析 bench 那一步：指令裡 $$…$$ 之間是量測的查詢，輸出的表格是 median_ms | min_ms | max_ms | rows_out | plan */
function parseBench(step) {
  if (!step) return null;
  const q = /\$\$([\s\S]*?)\$\$/.exec(step.cmd || '');
  const lines = String(step.output || '').split('\n');
  const hi = lines.findIndex((l) => /\bmedian_ms\b/.test(l));
  if (!q || hi < 0 || !lines[hi + 2]) return null;
  const head = lines[hi].split('|').map((s) => s.trim());
  const row = lines[hi + 2].split('|').map((s) => s.trim());
  const col = (name) => row[head.indexOf(name)];
  const median = Number(col('median_ms'));
  if (!Number.isFinite(median) || median <= 0) return null;
  return { sql: dedent(q[1]), median, medianText: col('median_ms'), rows: Number(col('rows_out')), plan: col('plan') || '' };
}

const fmtInt = (n) => Math.round(n).toLocaleString('en-US');
const fmtRatio = (r) => (r >= 10 ? fmtInt(r) : r.toFixed(1));

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export async function mount(el, ctx) {
  const { h, inlineMd } = ctx.lib;
  const defs = ctx.data?.rounds;
  if (!Array.isArray(defs) || !defs.length) throw new Error('缺少題目資料（內嵌 JSON 的 rounds）');

  // 讀進所有用到的實跑紀錄
  const names = [...new Set(defs.flatMap((d) => [d.a?.run, d.b?.run]).filter(Boolean))];
  const runs = {};
  await Promise.all(names.map(async (n) => {
    try { runs[n] = await ctx.runs(n); } catch { runs[n] = null; }
  }));
  const side = (s) => {
    const m = parseBench(runs[s?.run]?.steps?.[(s?.step || 0) - 1]);
    return m ? { ...m, tag: s.tag || '' } : null;
  };
  const rounds = defs.map((d) => ({ ...d, A: side(d.a), B: side(d.b) })).filter((r) => r.A && r.B);
  if (rounds.length < 3) throw new Error('讀不到足夠的實跑紀錄（runs/*.json）');

  el.append(h('style', {}, CSS));
  const root = h('div', { class: 'gf' });
  el.append(root);

  let best = ctx.state.get('best', null);
  let order = rounds.map((r) => ({ r, swap: false }));
  let idx = 0;
  let results = [];          // 每一題：{ item, pick, truth, ok }
  let answered = false;
  const rafs = new Set();

  // ---- 版面 ----
  const progress = h('span', {});
  const scoreEl = h('span', {});
  const bestEl = h('span', {});
  const dots = h('div', { class: 'gf-dots', 'aria-hidden': 'true' });
  const top = h('div', { class: 'gf-top' }, progress, scoreEl, bestEl, dots);
  const stage = h('div', { class: 'gf-stage' });
  const live = h('div', { class: 'gf-live', 'aria-live': 'polite' });
  root.append(top, stage, live);

  function truthOf(item) {
    const a = item.swap ? item.r.B : item.r.A;
    const b = item.swap ? item.r.A : item.r.B;
    const ratio = Math.max(a.median, b.median) / Math.min(a.median, b.median);
    const verdict = ratio < 2 ? 'same' : (a.median < b.median ? 'a' : 'b');
    return { a, b, ratio, verdict };
  }

  function renderTop() {
    const done = results.length;
    const score = results.filter((x) => x.ok).length;
    progress.replaceChildren(idx < order.length ? h('strong', {}, `第 ${idx + 1}／${order.length} 題`) : h('strong', {}, '全部答完'));
    scoreEl.replaceChildren('答對 ', h('strong', {}, `${score}／${done}`));
    bestEl.replaceChildren('最高紀錄 ', h('strong', {}, best ? `${best.score}／${best.total}` : '—'));
    dots.replaceChildren(...order.map((_, i) => {
      const res = results[i];
      const cls = res ? (res.ok ? 'is-ok' : 'is-bad') : (i === idx ? 'is-cur' : '');
      return h('span', { class: `gf-dot ${cls}` });
    }));
  }

  function card(label, m) {
    const res = h('div', { class: 'gf-res', hidden: true });
    const c = h('div', { class: 'gf-card' },
      h('div', { class: 'gf-card__head' },
        h('span', { class: 'gf-side', 'aria-hidden': 'true' }, label),
        m.tag ? h('span', { class: 'gf-tag', html: inlineMd(m.tag) }) : null),
      h('pre', { class: 'gf-sql', 'aria-label': `查詢 ${label}` }, h('code', {}, m.sql)),
      res);
    return { c, res };
  }

  function fillResult(cardObj, m, max, cls) {
    const fill = h('span', {});
    const meter = h('div', { class: `gf-meter ${cls}`, 'aria-hidden': 'true' }, fill);
    cardObj.res.replaceChildren(
      h('div', { class: 'gf-time' }, `${m.medianText} ms`, h('small', {}, '中位數')),
      meter,
      h('div', {}, '計畫：', h('span', { class: 'gf-plan' }, m.plan)),
      h('div', {}, `輸出 ${fmtInt(m.rows)} 列`));
    cardObj.res.hidden = false;
    const pct = `${Math.max(0.5, (m.median / max) * 100)}%`;
    if (ctx.reducedMotion) { fill.style.width = pct; return; }
    const id = requestAnimationFrame(() => { rafs.delete(id); fill.style.width = pct; });
    rafs.add(id);
  }

  let view = null; // 目前這一題的元素

  function renderRound() {
    answered = false;
    const item = order[idx];
    const { a, b } = truthOf(item);
    const q = h('h3', { class: 'gf-q', tabindex: '-1' }, `第 ${idx + 1} 題：哪個比較快？`);
    const ctxLine = h('p', { class: 'gf-ctx', html: inlineMd(item.r.context || '') });
    const ca = card('A', a);
    const cb = card('B', b);
    const btns = CHOICES.map((c) => {
      const btn = h('button', { type: 'button', class: 'ac-btn', 'aria-keyshortcuts': c.key, 'data-choice': c.id },
        c.label, h('kbd', { 'aria-hidden': 'true' }, c.key));
      btn.addEventListener('click', () => answer(c.id), { signal: ctx.signal });
      return btn;
    });
    const choices = h('div', { class: 'gf-choices', role: 'group', 'aria-label': '你的答案' }, ...btns);
    const hint = h('p', { class: 'gf-hint' }, '用 Tab 移到按鈕按 Enter，或在這個區塊裡直接按 1／2／3。');
    stage.replaceChildren(h('div', { class: 'gf-round' }, q, ctxLine, h('div', { class: 'gf-cards' }, ca.c, cb.c), choices, hint));
    live.replaceChildren();
    view = { q, ca, cb, btns, hint };
    renderTop();
  }

  function answer(pick) {
    if (answered || !view) return;
    answered = true;
    const item = order[idx];
    const t = truthOf(item);
    const ok = pick === t.verdict;
    results.push({ item, pick, truth: t, ok });

    view.btns.forEach((btn) => {
      const id = btn.dataset.choice;
      btn.setAttribute('aria-disabled', 'true');
      if (id === t.verdict) btn.classList.add('is-right');
      else if (id === pick) btn.classList.add('is-wrong');
    });
    view.hint.remove();

    const max = Math.max(t.a.median, t.b.median);
    const clsA = t.verdict === 'same' ? '' : (t.verdict === 'a' ? 'is-fast' : 'is-slow');
    const clsB = t.verdict === 'same' ? '' : (t.verdict === 'b' ? 'is-fast' : 'is-slow');
    fillResult(view.ca, t.a, max, clsA);
    fillResult(view.cb, t.b, max, clsB);
    if (clsA === 'is-fast') view.ca.c.classList.add('is-fast');
    if (clsB === 'is-fast') view.cb.c.classList.add('is-fast');

    let truthText;
    if (t.verdict === 'same') {
      truthText = `正解是「差不多」：A ${t.a.medianText} ms、B ${t.b.medianText} ms，慢的一邊是快的 ${fmtRatio(t.ratio)} 倍，在兩倍以內。`;
    } else {
      const [fast, slow] = t.verdict === 'a' ? [t.a, t.b] : [t.b, t.a];
      truthText = `正解是 ${t.verdict.toUpperCase()} 比較快：${fast.medianText} ms 對 ${slow.medianText} ms，快 ${fmtRatio(t.ratio)} 倍。`;
    }
    const last = idx === order.length - 1;
    const next = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' }, last ? '看總結' : '下一題');
    next.addEventListener('click', () => {
      idx += 1;
      if (idx >= order.length) renderSummary(); else { renderRound(); focusStage(); }
    }, { signal: ctx.signal });
    const r = item.r;
    live.replaceChildren(h('div', { class: `gf-fb ${ok ? 'is-ok' : 'is-bad'}` },
      h('p', { class: 'gf-fb__verdict' }, `${ok ? '答對了。' : '沒猜中。'}${truthText}`),
      h('p', { html: inlineMd(r.why || '') }),
      r.see ? h('p', {}, '詳見本頁：', h('a', { href: `#${r.see}` }, r.seeLabel || '相關小節')) : null,
      h('div', { class: 'gf-actions' }, next)));
    renderTop();
    next.focus({ preventScroll: true });
    live.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  function focusStage() {
    const target = view?.q || stage.querySelector('[tabindex="-1"]');
    target?.focus({ preventScroll: true });
    root.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  function renderSummary() {
    view = null;
    const score = results.filter((x) => x.ok).length;
    const total = order.length;
    const isRecord = !best || score > best.score;
    if (isRecord) { best = { score, total }; ctx.state.set('best', best); }
    renderTop();
    const head = h('h3', { class: 'gf-q', tabindex: '-1' }, '總結');
    const list = h('ol', { class: 'gf-list' }, ...results.map((x) => {
      const t = x.truth;
      const ans = t.verdict === 'same' ? `差不多（比值 ${fmtRatio(t.ratio)}）` : `${t.verdict.toUpperCase()} 快 ${fmtRatio(t.ratio)} 倍`;
      return h('li', {},
        h('span', { class: `gf-mark ${x.ok ? 'is-ok' : 'is-bad'}`, 'aria-hidden': 'true' }, x.ok ? '✓' : '✗'),
        h('span', {}, h('span', { class: 'gf-sr' }, x.ok ? '答對：' : '答錯：'), h('span', { html: inlineMd(x.item.r.title || '') }), '　', h('small', {}, ans),
          x.item.r.see ? ['　', h('a', { href: `#${x.item.r.see}` }, '詳見')] : null));
    }));
    const again = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' }, '再玩一次（題目重新洗牌）');
    again.addEventListener('click', () => {
      order = shuffle(rounds).map((r) => ({ r, swap: Math.random() < 0.5 }));
      idx = 0; results = [];
      renderRound();
      focusStage();
    }, { signal: ctx.signal });
    const comment = score >= total - 1 ? '幾乎全對：你已經會看「條件能不能對上索引」了。'
      : score >= Math.ceil(total / 2) ? '答錯的題目點「詳見」回到那一節，看計畫裡是 Index Cond 還是 Filter。'
        : '別擔心，這些題目本來就反直覺。讀完下面各節再玩一次，分數會差很多。';
    stage.replaceChildren(h('div', { class: 'gf-sum' },
      head,
      h('p', { class: 'gf-sum__score' }, `答對 ${score}／${total} 題${isRecord && results.length ? '（新紀錄）' : ''}`),
      h('p', { class: 'gf-sum__best' }, comment),
      list,
      h('div', { class: 'gf-actions' }, again)));
    live.replaceChildren(h('p', { class: 'gf-hint' }, `全部答完，答對 ${score}／${total} 題。`));
    head.focus({ preventScroll: true });
    root.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  // 快速鍵：焦點在這個元件裡時，1／2／3 作答（按鈕仍是主要操作方式）
  el.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || answered || !view) return;
    if (e.target instanceof HTMLElement && e.target.matches('input, textarea, select')) return;
    const c = CHOICES.find((x) => x.key === e.key);
    if (!c) return;
    e.preventDefault();
    answer(c.id);
  }, { signal: ctx.signal });

  renderRound();
  return () => { rafs.forEach((id) => cancelAnimationFrame(id)); rafs.clear(); };
}
