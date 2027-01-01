// 沒過的三題，是誰錯？
// 1. 讀者替第一次跑沒過的 q3、q5、q6 各選「代理答錯」或「評分程式判錯」，看理由。
// 2. 切換兩種評分方式（一字不差／先去掉逗號和「元」再比），六題的通過與分組分數照 run_eval.py 的格式即時重算；
//    兩種狀態的輸出和操作紀錄第 3、4 步一字不差。
// 3. 讀者自己打一種寫法，看兩種評分各怎麼判：修好的評分程式只去掉半形逗號與「元」，不多做（照真的程式）。
// 資料與評分邏輯在 ../../_shared/lab.js。改內容時，unit.md 裡的替代說明要一起改。
import { CASES, answers, gradeExact, gradeClean, cleanOf, runEval, ORDER_CSS } from '../../_shared/lab.js';

const ANS = answers(); // 第一版代理的回答（第 3、4 步）
const FAILS = [
  { id: 'q3', who: 'grader', why: '「36,000 元」和「36000」是同一個數字，只差千分位逗號和「元」。代理答對了，是評分程式只認一字不差。' },
  { id: 'q5', who: 'agent', why: '「126,000 元」去掉逗號和「元」是 126000，標準答案是 103500，數字本身就不一樣。怎麼整理都不會變成對的。' },
  { id: 'q6', who: 'agent', why: '回答 6，標準答案 5。不是寫法不同，是筆數數錯了。' },
];
const WHO = { agent: '代理答錯', grader: '評分程式判錯' };
const MODES = [
  { id: 'exact', label: '一字不差（第一版）', grade: gradeExact, step: '第 3 步' },
  { id: 'clean', label: '先去掉逗號和「元」再比（修好的版本）', grade: gradeClean, step: '第 4 步' },
];
const PROBES = ['36000', '36,000 元', 'NT$36,000', '3.6 萬元', '36,000元整', '36000 元'];

const CSS = `
.fe-gr h4 { margin: .2rem 0 0; font-size: 1rem; color: var(--ac-fg); }
.fe-cards { display: grid; gap: .6rem; margin: 0; padding: 0; list-style: none; }
.fe-card { margin: 0; padding: .6rem .8rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.fe-card[data-state="ok"] { border-left: 4px solid var(--ac-ok); }
.fe-card[data-state="bad"] { border-left: 4px solid var(--ac-danger); }
.fe-card dl { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: .1rem .7rem; margin: .35rem 0 .5rem; }
.fe-card dt { color: var(--ac-fg-muted); font-size: .88rem; }
.fe-card dd { margin: 0; font-family: var(--ac-font-mono); overflow-wrap: anywhere; }
.fe-two { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; }
.fe-res { margin-top: .5rem; }
.fe-out { margin: 0; }
.fe-out pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.fe-out mark { background: color-mix(in srgb, var(--ac-warn) 45%, transparent); color: var(--ac-term-fg); border-radius: 3px; padding: 0 .15em; }
.fe-gr .ac-choice--seg { display: grid; grid-template-columns: 1fr 1fr; width: 100%; }
.fe-gr .ac-choice--seg .ac-choice__btn { min-height: 44px; padding: .4rem .6rem; white-space: normal; }
@container (max-width: 480px) { .fe-gr .ac-choice--seg { grid-template-columns: 1fr; } .fe-gr .ac-choice--seg .ac-choice__btn + .ac-choice__btn { border-left: 0; border-top: 1px solid var(--ac-border); } }
.fe-probe { display: grid; gap: .5rem; }
.fe-probe label { font-weight: 600; }
.fe-probe input { width: 100%; min-height: 44px; padding: .4rem .6rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-family: var(--ac-font-mono); }
.fe-probe input:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.fe-chips { display: flex; flex-wrap: wrap; gap: .4rem; }
.fe-chips .ac-btn { font-family: var(--ac-font-mono); }
.fe-judge { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.fe-judge li { margin: 0; padding: .45rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-surface); overflow-wrap: anywhere; }
.fe-gr hr { width: 100%; margin: .3rem 0; border: 0; border-top: 1px solid var(--ac-border); }
@container (max-width: 360px) { .fe-two { grid-template-columns: 1fr; } }
`;

const isPicks = (o) => o && typeof o === 'object' && Object.entries(o).every(([k, v]) => FAILS.some((f) => f.id === k) && v in WHO);

// data-part="judge"：一、二（三題是誰錯＋切換評分方式）；data-part="probe"：三（自己打一種寫法）。沒給就全部。
export function mount(el, ctx) {
  ctx.css(ORDER_CSS + CSS);
  const part = ctx.props.part || 'all';
  const root = ctx.lib.h('div', { class: 'fe fe-gr' });
  el.append(root);
  if (part !== 'probe') mountJudge(root, ctx);
  if (part === 'all') root.append(ctx.lib.h('hr'));
  if (part !== 'judge') mountProbe(root, ctx);
}

function mountJudge(root, ctx) {
  const { h, term, choiceGroup, escapeHtml } = ctx.lib;
  const store = ctx.persist('judge', {
    default: { picks: {}, mode: 'exact' },
    validate: (v) => isPicks(v?.picks) && MODES.some((m) => m.id === v.mode),
  });
  const st = () => store.get();

  // 一、三張卡片
  const cards = FAILS.map((f) => {
    const c = CASES.find((x) => x.id === f.id);
    const res = h('div', { class: 'fe-res', 'aria-live': 'polite' });
    const btns = Object.entries(WHO).map(([k, label]) => h('button', {
      type: 'button', class: 'ac-btn', 'aria-pressed': 'false',
      onclick: () => { st().picks[f.id] = k; store.save(); render(); },
    }, label));
    const li = h('li', { class: 'fe-card' },
      h('p', {}, h('strong', {}, `${f.id}　`), c.question),
      h('dl', {}, h('dt', {}, '回答'), h('dd', {}, ANS[f.id]), h('dt', {}, '標準答案'), h('dd', {}, c.expected)),
      h('div', { class: 'fe-two', role: 'group', 'aria-label': `${f.id} 是誰錯` }, btns),
      res);
    return { f, li, res, btns };
  });

  // 二、評分方式
  const out = term([], { label: 'run_eval.py 的輸出' });
  out.classList.add('fe-out');
  const outNote = h('p', { class: 'fe-muted', 'aria-live': 'polite' });
  const modePick = choiceGroup(MODES.map(({ id, label }) => ({ id, label })), {
    label: '評分方式', variant: 'seg', value: st().mode,
    onChange: (id) => { if (!id) return; st().mode = id; store.save(); render(); },
  });
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); modePick.set(st().mode); render(); cards[0].btns[0].focus(); } }, '重來');

  root.append(
    h('h4', {}, '一、第一次跑沒過的三題，各是誰錯？'),
    h('ul', { class: 'fe-cards' }, cards.map((c) => c.li)),
    h('hr'),
    h('h4', {}, '二、換一種評分方式，六題跟著變'),
    modePick.el,
    out,
    outNote,
    h('div', { class: 'fe-btns' }, reset));

  function render() {
    const { picks, mode } = st();
    for (const c of cards) {
      const p = picks[c.f.id];
      c.btns.forEach((b, i) => b.setAttribute('aria-pressed', String(Object.keys(WHO)[i] === p)));
      if (!p) { c.li.dataset.state = ''; c.res.replaceChildren(); continue; }
      const ok = p === c.f.who;
      c.li.dataset.state = ok ? 'ok' : 'bad';
      c.res.replaceChildren(h('p', {},
        h('strong', { class: ok ? 'fe-ok' : 'fe-bad' }, ok ? `對，是${WHO[c.f.who]}。` : `不是，這題是${WHO[c.f.who]}。`),
        c.f.why));
    }
    const m = MODES.find((x) => x.id === mode);
    const other = MODES.find((x) => x.id !== mode);
    const now = runEval(m.grade, ANS);
    const before = runEval(other.grade, ANS);
    out.querySelector('pre').innerHTML = [
      '<span class="ac-wterm__line"><span class="ac-wterm__p">$</span> <span class="ac-wterm__cmd">python3 run_eval.py</span></span>',
      ...now.lines.map((l, i) => (l.ok !== before.lines[i].ok ? `<mark>${escapeHtml(l.text)}</mark>` : escapeHtml(l.text))),
      ...now.scores.map((s, i) => (s.passed !== before.scores[i].passed ? `<mark>${escapeHtml(s.text)}</mark>` : escapeHtml(s.text))),
    ].join('\n');
    outNote.textContent = `這和操作紀錄${m.step}的輸出一字不差。標了底色的，是和另一種評分方式不一樣的地方：只有 q3 和「一般」那一行。q5、q6 兩種都沒過。`;
    reset.disabled = !Object.keys(picks).length && mode === 'exact';
  }

  render();
}

function mountProbe(root, ctx) {
  const { h, uid } = ctx.lib;
  const store = ctx.persist('probe', { default: { probe: 'NT$36,000' }, validate: (v) => typeof v?.probe === 'string' });
  const st = () => store.get();

  const input = h('input', { type: 'text', id: uid('fe-probe'), value: st().probe, autocomplete: 'off', spellcheck: 'false', maxlength: '40' });
  const judge = h('ul', { class: 'fe-judge', 'aria-live': 'polite' });
  const set = (v) => { st().probe = v; store.save(); render(); };
  input.addEventListener('input', () => set(input.value), { signal: ctx.signal });
  const chips = h('div', { class: 'fe-chips', role: 'group', 'aria-label': '換一種寫法' }, PROBES.map((p) => h('button', {
    type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { input.value = p; set(p); },
  }, p)));

  root.append(h('div', { class: 'fe-probe' },
    h('label', { for: input.id }, '假設代理回答 q3 時寫成：'),
    input,
    chips,
    h('p', { class: 'fe-muted' }, '標準答案是「36000」。下面兩行是兩種評分程式各自的判法，照真的程式的比法，不多做。'),
    judge));

  function render() {
    const got = input.value;
    const exact = gradeExact(got, '36000');
    const cleaned = cleanOf(got);
    const clean = cleaned === '36000';
    const mark = (ok) => h('strong', { class: ok ? 'fe-ok' : 'fe-bad' }, ok ? '通過' : '沒過');
    judge.replaceChildren(
      h('li', {}, '一字不差（第一版）：「', got, '」', exact ? '＝' : '≠', '「36000」 → ', mark(exact)),
      h('li', {}, '先去掉逗號和「元」（修好的版本）：變成「', cleaned, '」', clean ? '＝' : '≠', '「36000」 → ', mark(clean)));
  }

  render();
}
