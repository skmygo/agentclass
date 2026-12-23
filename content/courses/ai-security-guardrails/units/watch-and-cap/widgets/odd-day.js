// 哪一天不對？旅行社（我們編的）上週每天的兩個用量數字：AI 自己記的、帳單上的（示意數據）。
// 讀者分三步，每一步先選再看解說：
//   1. 哪一天開始不對？（週六：帳單暴增，AI 自己的紀錄沒有變多；週三兩邊一起變高，是寄了促銷信、客人變多）
//   2. 最可能的原因？（有人在別處用你的金鑰：重試、程式寫錯、客人變多，AI 自己的紀錄都會一起變多）
//   3. 第一個動作？（先停：停用那把金鑰或啟動支出上限，再換新金鑰、查紀錄、通知負責的人）
// 答對才出現下一步；答對之後仍可以點別的選項，看為什麼不是它。
// 情境和數字都是我們編的，畫面上有註明；這裡不寫 AI 做錯了什麼，答案的重點是「多出來的用量不是自己的 AI 做的」。
// 改內容時，unit.md 裡 <ac-widget> 的替代內容（表格與三步答案）要一起改。

const DAYS = [
  { id: 'mon', name: '週一', ai: 820, bill: 830 },
  { id: 'tue', name: '週二', ai: 790, bill: 800 },
  { id: 'wed', name: '週三', ai: 1650, bill: 1660 },
  { id: 'thu', name: '週四', ai: 900, bill: 910 },
  { id: 'fri', name: '週五', ai: 850, bill: 860 },
  { id: 'sat', name: '週六', ai: 760, bill: 9400 },
  { id: 'sun', name: '週日', ai: 700, bill: 9800 },
];
const MAX = Math.max(...DAYS.map((d) => Math.max(d.ai, d.bill)));
const fmt = (n) => n.toLocaleString('en-US');
// 週六、週日帳單比 AI 紀錄多出來的次數（解說裡用）
const EXTRA = DAYS.filter((d) => d.id === 'sat' || d.id === 'sun').reduce((s, d) => s + d.bill - d.ai, 0);

function dayText(d) {
  if (d.id === 'sat') return { ok: true, text: `就是週六。AI 自己記的是 ${fmt(d.ai)} 次，比平常還少；帳單上卻是 ${fmt(d.bill)} 次，多出來的多半在凌晨兩點到五點，那時門市沒開。兩個數字從這天開始對不起來。` };
  if (d.id === 'sun') return { ok: false, text: `週日也不對（AI 記的 ${fmt(d.ai)} 次，帳單 ${fmt(d.bill)} 次），但它不是開始的那天：前一天就已經對不起來了。` };
  if (d.id === 'wed') return { ok: false, text: `週三兩邊一起變高：AI 記的 ${fmt(d.ai)} 次，帳單 ${fmt(d.bill)} 次，對得起來。那天寄了促銷信，客人變多，AI 多做的事都記在它自己的紀錄裡。這是忙，不是出事。` };
  return { ok: false, text: `${d.name}：AI 記的 ${fmt(d.ai)} 次，帳單 ${fmt(d.bill)} 次，兩邊只差 10 次，每天都這樣。這是平常的樣子。` };
}

const STEPS = [
  null, // 第 1 步用上面的長條選
  {
    q: '2. AI 自己的紀錄沒有變多，帳單卻多了好幾千次。最可能的原因是？',
    answer: 'key',
    options: [
      { id: 'busy', label: '客人變多', text: '如果是客人變多，AI 自己的紀錄也會一起變多，就像週三。週六 AI 記的比平常還少。' },
      { id: 'retry', label: 'AI 一直重試同一件事', text: '重試是旅行社自己的 AI 在做，每一次都會記在它自己的紀錄裡，紀錄會一起變多。' },
      { id: 'key', label: '有人在別處用你的金鑰', text: '帳單照金鑰算，AI 自己的紀錄卻沒有變多：多出來的不是你的 AI 做的，是有人拿同一把金鑰在別的地方用。可能是金鑰外流，也可能是一個忘了關、還拿著這把金鑰的舊服務。' },
      { id: 'bug', label: '程式寫錯，讓 AI 重複做事', text: '程式寫錯讓 AI 重複做事，做事的還是你的 AI，它自己的紀錄也會一起變多。' },
    ],
  },
  {
    q: '3. 週一早上發現了。第一個動作是？',
    answer: 'stop',
    options: [
      { id: 'ask', label: '先寄信問廠商怎麼回事', text: '可以問，但廠商回信之前，錢還在一直扣。排在「先停」後面。' },
      { id: 'stop', label: '先停：停用那把金鑰（或啟動支出上限），再換新金鑰', text: '每多等一小時，就多扣一小時的錢。先停下來，再換新金鑰、查紀錄、通知負責的人。停用金鑰時旅行社自己的 AI 也會暫停，換上新金鑰就恢復；這比錢一直被扣划算。' },
      { id: 'wait', label: '等月底帳單出來再看', text: `光是週六、週日兩天，帳單就比 AI 記的多了 ${fmt(EXTRA)} 次。等到月底，多出來的會再多好幾倍。` },
      { id: 'who', label: '先查是誰做的', text: '要查，但查要時間，查的時候錢還在扣。先停，再查。' },
    ],
  },
];
const ANSWER = ['sat', STEPS[1].answer, STEPS[2].answer];
const VALID = [DAYS.map((d) => d.id), STEPS[1].options.map((o) => o.id), STEPS[2].options.map((o) => o.id)];

const CSS = `
.wc { display: grid; gap: .85rem; line-height: 1.6; }
.wc [hidden] { display: none !important; }
.wc p { margin: 0; }
.wc-legend { display: flex; flex-wrap: wrap; gap: .25rem 1rem; font-size: .85rem; color: var(--ac-fg-muted); }
.wc-legend span { display: inline-flex; align-items: center; gap: .35rem; }
.wc-key { display: inline-block; width: .9rem; height: .7rem; border-radius: 2px; }
.wc-key--ai, .wc-fill--ai { background: var(--ac-cat-1); }
.wc-key--bill, .wc-fill--bill { background: var(--ac-cat-2); }
.wc-q { font-weight: 700; }
.wc-days { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.wc-days > li { margin: 0; }
.wc-day { display: grid; grid-template-columns: 2.6em minmax(0, 1fr); gap: .5rem; align-items: center; width: 100%; min-height: 44px;
  padding: .35rem .55rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev);
  font: inherit; color: var(--ac-fg); text-align: left; cursor: pointer; }
.wc-day:hover { border-color: var(--ac-border-strong); }
.wc-day:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.wc-day[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.wc-day.is-right { border-color: var(--ac-ok); box-shadow: inset 4px 0 0 var(--ac-ok); }
.wc-day-name { font-weight: 700; }
.wc-bars { display: grid; gap: 2px; }
.wc-row { display: grid; grid-template-columns: 2.2em minmax(0, 1fr) 3.4em; gap: .4rem; align-items: center; font-size: .8rem; }
.wc-row > small { font-size: .78rem; color: var(--ac-fg-muted); }
.wc-track { height: .7rem; }
.wc-fill { display: block; height: 100%; min-width: 2px; border-radius: 0 4px 4px 0; }
.wc-num { text-align: right; font-variant-numeric: tabular-nums; }
.wc-step { display: grid; gap: .5rem; padding-top: .8rem; border-top: 1px solid var(--ac-border); }
.wc-opts { display: grid; gap: .4rem; }
.wc .ac-btn { min-height: 44px; white-space: normal; }
.wc-opt { width: 100%; justify-content: flex-start; text-align: left; }
.wc-opt[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.wc-opt.is-right { border-color: var(--ac-ok); box-shadow: inset 4px 0 0 var(--ac-ok); }
.wc-say { padding: .55rem .75rem; border: 1px solid var(--ac-border); border-left-width: 4px; border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.wc-say:empty { display: none; }
.wc-say[data-tone="ok"] { border-left-color: var(--ac-ok); }
.wc-say[data-tone="bad"] { border-left-color: var(--ac-danger); }
.wc-end { padding: .6rem .8rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.wc-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.wc-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.wc-foot .ac-btn { flex: none; }
@container (min-width: 560px) {
  .wc-opts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .wc-row { grid-template-columns: 2.4em minmax(0, 1fr) 3.6em; }
}
`;

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  // pick：每一步最後點的選項；solved：每一步答對過沒有
  const store = ctx.persist('odd', {
    default: { pick: [null, null, null], solved: [false, false, false] },
    validate: (v) => Array.isArray(v?.pick) && v.pick.length === 3 && v.pick.every((p, i) => p === null || VALID[i].includes(p))
      && Array.isArray(v.solved) && v.solved.length === 3 && v.solved.every((b) => typeof b === 'boolean'),
    version: 1,
  });
  const st = () => store.get();

  function choose(k, id) {
    const s = st();
    s.pick[k] = id;
    if (id === ANSWER[k]) s.solved[k] = true;
    store.save();
    render();
  }

  // 第 1 步：七天的長條，每天一個按鈕
  const dayBtns = DAYS.map((d) => {
    const row = (cls, label, n) => h('span', { class: 'wc-row' },
      h('small', {}, label),
      h('span', { class: 'wc-track' }, h('span', { class: `wc-fill wc-fill--${cls}`, style: `width:${(n / MAX) * 100}%` })),
      h('span', { class: 'wc-num' }, fmt(n)));
    const btn = h('button', {
      type: 'button', class: 'wc-day', 'aria-pressed': 'false',
      'aria-label': `${d.name}：AI 記的 ${fmt(d.ai)} 次，帳單 ${fmt(d.bill)} 次`,
    }, h('span', { class: 'wc-day-name', 'aria-hidden': 'true' }, d.name),
    h('span', { class: 'wc-bars', 'aria-hidden': 'true' }, row('ai', 'AI', d.ai), row('bill', '帳單', d.bill)));
    btn.addEventListener('click', () => choose(0, d.id));
    return btn;
  });
  const say1 = h('div', { class: 'wc-say', 'aria-live': 'polite' });

  // 第 2、3 步：選項按鈕
  const steps = [null, 1, 2].map((k) => {
    if (k === null) return null;
    const cfg = STEPS[k];
    const btns = cfg.options.map((o) => {
      const b = h('button', { type: 'button', class: 'ac-btn wc-opt', 'aria-pressed': 'false' }, o.label);
      b.addEventListener('click', () => choose(k, o.id));
      return b;
    });
    const say = h('div', { class: 'wc-say', 'aria-live': 'polite' });
    const box = h('div', { class: 'wc-step', hidden: true },
      h('p', { class: 'wc-q' }, cfg.q),
      h('div', { class: 'wc-opts', role: 'group', 'aria-label': cfg.q }, btns),
      say);
    return { k, cfg, btns, say, box };
  });

  const end = h('p', { class: 'wc-end', hidden: true, 'aria-live': 'polite' },
    h('b', {}, '三步做完了。'),
    '只看帳單，週三和週六都像「變多了」；把 AI 自己記的和帳單上的放在一起對，才分得出哪天是客人變多、哪天是有人在別處用你的金鑰。發現對不起來，先停，再查。');

  const reset = h('button', { type: 'button', class: 'ac-btn' }, '重來');
  reset.addEventListener('click', () => {
    store.reset();
    shown.clear();
    render();
    dayBtns[0].focus({ preventScroll: true });
  });

  el.append(h('div', { class: 'wc' },
    h('p', {}, '旅行社上週每天的用量（次）。每天兩條：AI 自己記的，和帳單上的。'),
    h('p', { class: 'wc-legend', 'aria-hidden': 'true' },
      h('span', {}, h('i', { class: 'wc-key wc-key--ai' }), 'AI：AI 自己記的用量'),
      h('span', {}, h('i', { class: 'wc-key wc-key--bill' }), '帳單：帳單上的用量')),
    h('p', { class: 'wc-q' }, '1. 哪一天開始不對？點那一天。'),
    h('ul', { class: 'wc-days', 'aria-label': '上週七天的用量' }, dayBtns.map((b) => h('li', {}, b))),
    say1,
    steps[1].box, steps[2].box,
    end,
    h('div', { class: 'wc-foot' },
      h('small', {}, '情境和數字都是我們編的示意數據。'),
      reset)));

  // 內容沒變就不重寫，免得螢幕閱讀器重念
  const shown = new Map();
  function sayInto(box, key, ok, text) {
    if (shown.get(box) === key) return;
    shown.set(box, key);
    if (!text) { box.replaceChildren(); delete box.dataset.tone; return; }
    box.dataset.tone = ok ? 'ok' : 'bad';
    box.replaceChildren(h('b', {}, ok ? '對。' : '不是這一個。'), text);
  }

  function render() {
    const { pick, solved } = st();
    dayBtns.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(pick[0] === DAYS[i].id));
      b.classList.toggle('is-right', solved[0] && DAYS[i].id === ANSWER[0]);
    });
    const d = DAYS.find((x) => x.id === pick[0]);
    if (d) { const r = dayText(d); sayInto(say1, d.id, r.ok, r.text); } else sayInto(say1, '', false, '');

    for (const s of steps.slice(1)) {
      const open = solved.slice(0, s.k).every(Boolean);
      s.box.hidden = !open;
      s.btns.forEach((b, i) => {
        const o = s.cfg.options[i];
        b.setAttribute('aria-pressed', String(pick[s.k] === o.id));
        b.classList.toggle('is-right', solved[s.k] && o.id === s.cfg.answer);
      });
      const o = s.cfg.options.find((x) => x.id === pick[s.k]);
      if (open && o) sayInto(s.say, o.id, o.id === s.cfg.answer, o.text);
      else sayInto(s.say, '', false, '');
    }
    end.hidden = !solved.every(Boolean);
    reset.disabled = pick.every((p) => p === null);
  }

  render();
}
