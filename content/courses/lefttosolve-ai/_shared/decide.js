// 情境判斷：一張張真實情境卡。讀者先選「下一步怎麼做」，再揭曉每個選項對不對、為什麼，
// 以及實作紀錄裡實際發生的事。上方的進度點可以跳到任一張，有計分與「全部重來」。作答記在讀者瀏覽器。
//
// 用法（單元的 widgets/xxx.js 只寫一行）：export { mount } from '../../_shared/decide.js';
// <ac-widget src="./widgets/xxx.js"> 內嵌 JSON：
// {
//   "question": "預設的問題（每張可覆寫）",
//   "scenarios": [{
//     "id": "warmup",                         // 必填，作答紀錄的鍵
//     "title": "暖身題",                       // 卡片標題（行內 Markdown）
//     "situation": "情境說明（行內 Markdown）",
//     "evidence": "AI 回報的原文或指令輸出（純文字，等寬顯示）",
//     "source": "evidence 的出處，例如「2026-12-14 實作紀錄」",
//     "question": "下一步怎麼做？",
//     "options": [{ "text": "選項（行內 Markdown）", "ok": true, "why": "為什麼對／錯（行內 Markdown）" }],
//     "lesson": "揭曉後顯示：紀錄裡實際發生的事、要記住的一句話（行內 Markdown）"
//   }]
// }

const CSS = `
.dc { display: grid; gap: .7rem; }
.dc-top { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem .8rem; justify-content: space-between; }
.dc-dots { display: flex; flex-wrap: wrap; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.dc-dot { min-width: 36px; min-height: 36px; border-radius: 999px; border: 2px solid var(--ac-border-strong); background: var(--ac-bg);
  color: var(--ac-fg-muted); font: 600 .85rem var(--ac-font-sans); cursor: pointer; display: inline-flex; align-items: center; justify-content: center; padding: 0 .35rem; }
.dc-dot:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.dc-dot[aria-current="step"] { border-color: var(--ac-accent); color: var(--ac-accent); box-shadow: 0 0 0 2px var(--ac-accent-soft); }
.dc-dot.is-ok { background: var(--ac-ok-soft); border-color: var(--ac-ok); color: var(--ac-ok); }
.dc-dot.is-bad { background: var(--ac-danger-soft); border-color: var(--ac-danger); color: var(--ac-danger); }
.dc-score { font-size: .9rem; color: var(--ac-fg-muted); }
.dc-score strong { color: var(--ac-fg); }
.dc-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .8rem .9rem; display: grid; gap: .6rem; }
.dc-kicker { font-size: .8rem; color: var(--ac-fg-muted); }
.dc-title { margin: 0; font-size: 1.05rem; font-weight: 700; }
.dc-sit { margin: 0; }
.dc-ev { margin: 0; }
.dc-ev pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font: .84rem/1.55 var(--ac-font-mono);
  background: var(--ac-term-bg); color: var(--ac-term-fg); border-radius: var(--ac-radius-sm); padding: .55rem .7rem; }
.dc-ev figcaption { font-size: .78rem; color: var(--ac-fg-muted); margin-top: .25rem; }
.dc-q { margin: .1rem 0 0; font-weight: 600; }
.dc-opts { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.dc-opt { width: 100%; text-align: left; min-height: 40px; padding: .5rem .7rem; border-radius: var(--ac-radius-sm);
  border: 1px solid var(--ac-border-strong); background: var(--ac-bg); color: var(--ac-fg); font: inherit; cursor: pointer; display: grid; gap: .3rem; }
.dc-opt:hover:not([disabled]) { border-color: var(--ac-accent); }
.dc-opt:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.dc-opt[disabled] { cursor: default; opacity: 1; }
.dc-opt .dc-mark { font-weight: 700; margin-right: .35rem; }
.dc-opt.is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.dc-opt.is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.dc-opt.is-dim { opacity: .78; }
.dc-opt.is-chosen { box-shadow: 0 0 0 2px var(--ac-fg-subtle); }
.dc-why { font-size: .9rem; color: var(--ac-fg); }
.dc-lesson { border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft); padding: .5rem .7rem; border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; font-size: .93rem; }
.dc-lesson strong:first-child { display: block; margin-bottom: .15rem; }
.dc-nav { display: flex; flex-wrap: wrap; gap: .5rem; justify-content: space-between; }
.dc-nav .ac-btn { min-height: 38px; }
.dc-done { font-size: .95rem; }
.dc-done .dc-prog { display: block; margin-top: .2rem; font-weight: 600; color: var(--ac-fg-muted); font-size: .9rem; }
.dc-seen { margin: 0; font-size: .88rem; color: var(--ac-fg-muted); }
.dc-dot.is-redo { border-style: dashed; }
.dc-big .dc-dot { min-width: 44px; min-height: 44px; }
.dc-big .dc-nav .ac-btn, .dc-big .dc-opt { min-height: 44px; }
`;

// opts（由單元的 widget 傳入，沒給時行為和原本一樣）：
//   big：按鈕至少 44px 高；redo：記住看過答案的情境，重來後重答標成不算數，並在揭曉句附上整體分數
export function mount(el, ctx, opts = {}) {
  const { h, inlineMd } = ctx.lib;
  ctx.css(CSS);
  const redoMode = !!opts.redo;
  if (opts.big) el.classList.add('dc-big');
  const data = ctx.data || {};
  const list = (data.scenarios || []).filter((s) => s && s.id && Array.isArray(s.options) && s.options.length);
  if (!list.length) throw new Error('情境判斷沒有資料（內嵌 JSON 的 scenarios）');

  // 作答紀錄：{情境 id: 選了第幾個}；情境的 id 或選項數改了就作廢
  const sig = list.map((s) => `${s.id}:${s.options.length}`).join('|');
  const store = ctx.persist('answers', {
    default: { sig, picks: {} },
    validate: (v) => v && v.sig === sig && typeof v.picks === 'object',
  });
  const saved = store.get();
  let picks = { ...saved.picks };
  const seen = redoMode && saved.seen && typeof saved.seen === 'object' ? { ...saved.seen } : {};
  let retry = redoMode && saved.retry && typeof saved.retry === 'object' ? { ...saved.retry } : {};
  const save = () => store.set(redoMode ? { sig, picks, seen, retry } : { sig, picks });
  let cur = Math.max(0, list.findIndex((s) => picks[s.id] == null));
  if (cur >= list.length) cur = 0;

  const dots = h('ol', { class: 'dc-dots', 'aria-label': '情境列表' });
  const score = h('div', { class: 'dc-score', 'aria-live': 'polite' });
  const card = h('div', { class: 'dc-card' });
  const prev = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '← 上一個');
  const next = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary' }, '下一個 →');
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  prev.addEventListener('click', () => go(cur - 1, true));
  next.addEventListener('click', () => go(cur + 1, true));
  reset.addEventListener('click', () => {
    picks = {};
    if (redoMode) { retry = {}; save(); } else store.reset();   // redo 模式：看過哪幾題要記著
    go(0, true);
  });
  el.append(h('div', { class: 'dc' },
    h('div', { class: 'dc-top' }, dots, score),
    card,
    h('div', { class: 'dc-nav' }, h('div', {}, prev), h('div', { style: { display: 'flex', gap: '.5rem' } }, reset, next))));

  const isOk = (s, i) => !!s.options[i]?.ok;
  const isRedo = (s) => redoMode && !!retry[s.id];

  function scoreText() {
    const answered = list.filter((s) => picks[s.id] != null);
    const right = answered.filter((s) => !isRedo(s) && isOk(s, picks[s.id])).length;
    const redo = answered.filter(isRedo).length;
    return { answered, right, redo };
  }

  function renderTop() {
    dots.replaceChildren(...list.map((s, i) => {
      const p = picks[s.id];
      const redo = p != null && isRedo(s);
      const state = p == null ? '' : redo ? 'is-redo' : isOk(s, p) ? 'is-ok' : 'is-bad';
      const label = `第 ${i + 1} 個情境${p == null ? '（還沒作答）' : redo ? '（看過答案之後的重答，不算數）' : isOk(s, p) ? '（答對）' : '（答錯）'}`;
      return h('li', {}, h('button', {
        type: 'button', class: `dc-dot ${state}`, 'aria-label': label, title: label,
        'aria-current': i === cur ? 'step' : null, onclick: () => go(i, true),
      }, p == null || redo ? String(i + 1) : isOk(s, p) ? '✓' : '✗'));
    }));
    const { answered, right, redo } = scoreText();
    const extra = [answered.length < list.length ? `還有 ${list.length - answered.length} 個沒答` : '', redo ? `${redo} 個是重答，不算分` : ''].filter(Boolean);
    score.innerHTML = `答對 <strong>${right}</strong>／${list.length}${extra.length ? `（${extra.join('；')}）` : ''}`;
    prev.disabled = cur === 0;
    next.disabled = cur === list.length - 1;
  }

  function renderCard(focusFirst) {
    const s = list[cur];
    const p = picks[s.id];
    const done = p != null;
    const redo = done && isRedo(s);
    const opts = s.options.map((o, i) => {
      const cls = ['dc-opt'];
      if (done) {
        if (o.ok) cls.push('is-ok'); else if (i === p) cls.push('is-bad'); else cls.push('is-dim');
        if (i === p) cls.push('is-chosen');
      }
      const mark = done && !redo ? (o.ok ? '✓' : i === p ? '✗' : '') : '';
      const btn = h('button', {
        type: 'button', class: cls.join(' '), disabled: done,
        'aria-pressed': done ? String(i === p) : null,
        onclick: () => choose(i),
      },
      h('span', {}, mark ? h('span', { class: 'dc-mark', 'aria-hidden': 'true' }, mark) : null,
        done ? h('span', { class: 'ac-sr-only' }, o.ok ? '正確做法：' : i === p ? '你選的（不對）：' : '') : null,
        h('span', { html: inlineMd(o.text) })),
      done && o.why && (o.ok || i === p) ? h('span', { class: 'dc-why', html: inlineMd(o.why) }) : null);
      return h('li', {}, btn);
    });
    let prog = '';
    if (done && redoMode) {
      const t = scoreText();
      prog = `<span class="dc-prog">目前答對 ${t.right}／${list.length}${t.answered.length < list.length ? `，還有 ${list.length - t.answered.length} 個沒答` : '，全部答完了'}${t.redo ? `（${t.redo} 個是重答，不算分）` : ''}。</span>`;
    }
    const verdict = done ? h('p', { class: 'dc-done', html: (redo
      ? '<strong>（看過答案之後的重答，不算數。）</strong>綠色的是建議的做法。'
      : isOk(s, p)
        ? '<strong>選對了。</strong>'
        : '<strong>不是最好的做法。</strong>綠色的是建議的下一步。') + prog }) : null;
    const seenNote = !done && redoMode && seen[s.id]
      ? h('p', { class: 'dc-seen' }, '你已經看過這一題的答案：這次再選，會標成看過答案之後的重答，不算數。') : null;
    card.replaceChildren(...[
      h('div', { class: 'dc-kicker' }, `情境 ${cur + 1}／${list.length}`),
      h('h4', { class: 'dc-title', html: inlineMd(s.title || '') }),
      s.situation ? h('p', { class: 'dc-sit', html: inlineMd(s.situation) }) : null,
      s.evidence ? h('figure', { class: 'dc-ev' }, h('pre', { tabindex: '0' }, s.evidence),
        s.source ? h('figcaption', { html: inlineMd(`出處：${s.source}`) }) : null) : null,
      h('p', { class: 'dc-q', html: inlineMd(s.question || data.question || '下一步怎麼做？') }),
      seenNote,
      h('ul', { class: 'dc-opts' }, opts),
      verdict,
      done && s.lesson ? h('div', { class: 'dc-lesson', html: inlineMd(s.lesson) }) : null,
    ].filter(Boolean));
    if (focusFirst) {
      const target = done ? card.querySelector('.dc-title') : card.querySelector('.dc-opt');
      if (target) { if (done) target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); }
    }
  }

  function choose(i) {
    const s = list[cur];
    if (picks[s.id] != null) return;
    if (redoMode && seen[s.id]) retry[s.id] = true;
    picks[s.id] = i;
    if (redoMode) seen[s.id] = true;
    save();
    renderTop();
    renderCard(false);
    // 焦點移到揭曉的說明，鍵盤與螢幕閱讀器讀者知道結果出來了
    const v = card.querySelector('.dc-done');
    if (v) { v.setAttribute('tabindex', '-1'); v.focus({ preventScroll: true }); }
  }

  function go(i, focus) {
    cur = Math.min(list.length - 1, Math.max(0, i));
    renderTop();
    renderCard(focus);
  }
  go(cur, false);
}
