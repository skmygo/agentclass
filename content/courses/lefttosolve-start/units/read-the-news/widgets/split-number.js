// 先猜 78,719 筆裡確認解開的有多少，再一句一句問，每問一句就從長條上拿掉不能算的部分。
// 數字：https://lefttosolve.com/api/solved ，2026-12-23 讀取。
const TOTAL = 78719;
const DONE = 3921;
const STEPS = [
  { q: '每一筆都是一整題嗎？', cut: [['只是一題裡的一個步驟', 35800], ['練習用的題目', 82]] },
  { q: '是新的，還是以前就有人證明過？', cut: [['以前就有人證明過', 9346]] },
  { q: '題目核對過了嗎？', cut: [['還在核對，先不算', 24664], ['核對後發現題目寫錯', 4906]] },
];
const GUESS = [
  { id: 'all', label: '78,719 筆全部' },
  { id: 'half', label: '大約一半' },
  { id: 'third', label: '大約三分之一' },
  { id: 'twenty', label: '大約二十分之一' },
];
const fmt = (n) => n.toLocaleString('en-US');

const CSS = `
.sn { display: grid; gap: .85rem; }
.sn p { margin: 0; }
.sn .ac-choice__btn, .sn .ac-btn { min-height: 44px; }
.sn-q { font-weight: 700; }
.sn-num { font-size: 1.9rem; font-weight: 700; line-height: 1.2; }
.sn-num small { font-size: 1rem; font-weight: 400; color: var(--ac-fg-muted); }
.sn-bar { display: flex; gap: 2px; height: 34px; }
.sn-seg { min-width: 2px; border-radius: 3px; background: var(--ac-accent); transition: flex-grow .5s var(--ac-ease); }
.sn-seg.is-cut { background: var(--ac-border-strong); }
.sn.is-still .sn-seg { transition: none; }
.sn-list { list-style: none; margin: 0; padding: 0; display: grid; gap: .55rem; }
.sn-list > li { margin: 0; padding: .55rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.sn-list strong { display: block; }
.sn-row { display: flex; justify-content: space-between; gap: .8rem; font-size: .95rem; }
.sn-row span:last-child { font-variant-numeric: tabular-nums; white-space: nowrap; }
.sn-row--left { margin-top: .2rem; padding-top: .25rem; border-top: 1px solid var(--ac-border-strong); font-weight: 700; }
.sn-row::before { content: none; }
.sn-acts { display: flex; flex-wrap: wrap; gap: .5rem; }
.sn .ac-wnote { margin: 0; }
`;

export function mount(el, ctx) {
  const { h, choiceGroup, note } = ctx.lib;
  ctx.css(CSS);
  let step = 0;
  let guess = null;

  const pick = choiceGroup(GUESS, { label: '猜確認解開的有多少', onChange: (id) => { guess = id; paint(); } });
  const num = h('p', { class: 'sn-num', 'aria-live': 'polite' });
  const bar = h('div', { class: 'sn-bar', role: 'img' });
  const list = h('ol', { class: 'sn-list' });
  const next = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => { if (step < STEPS.length) { step += 1; paint(); } } });
  const again = h('button', { type: 'button', class: 'ac-btn', onclick: () => { step = 0; guess = null; pick.set(null); paint(); } }, '重來');
  const fb = note({ tone: 'info' });
  el.append(h('div', { class: `sn${ctx.reducedMotion ? ' is-still' : ''}` },
    h('p', { class: 'sn-q' }, '78,719 筆裡，確認解開的有多少？先猜一個。'), pick.el,
    num, bar, list, fb, h('div', { class: 'sn-acts' }, next, again)));

  // 長條：左邊是還算數的，右邊依序是被拿掉的（灰色）
  const segLeft = h('span', { class: 'sn-seg', title: '還沒拿掉的' });
  const segCut = STEPS.flatMap((s) => s.cut).map(([name, n]) => h('span', { class: 'sn-seg is-cut', title: `${name}：${fmt(n)} 筆` }));
  bar.append(segLeft, ...segCut.slice().reverse());

  function paint() {
    let left = TOTAL;
    let k = 0;
    const rows = STEPS.map((s, i) => {
      const on = i < step;
      s.cut.forEach(([, n]) => {
        segCut[k].style.flexGrow = on ? n : 0;
        segCut[k].style.display = on ? '' : 'none';
        k += 1;
        if (on) left -= n;
      });
      return on ? h('li', {}, h('strong', {}, `第 ${i + 1} 句：${s.q}`),
        s.cut.map(([name, n]) => h('div', { class: 'sn-row' }, h('span', {}, name), h('span', {}, `−${fmt(n)}`))),
        h('div', { class: 'sn-row sn-row--left' }, h('span', {}, '剩下'), h('span', {}, fmt(left)))) : null;
    });
    segLeft.style.flexGrow = left;
    bar.setAttribute('aria-label', `長條全長是 ${fmt(TOTAL)} 筆，還算數的剩 ${fmt(left)} 筆`);
    num.replaceChildren(fmt(left), h('small', {}, step === STEPS.length ? ' 筆確認解開' : step ? ' 筆還沒拿掉' : ' 筆，檢查器都放行了'));
    list.replaceChildren(...rows.filter(Boolean));
    next.hidden = step >= STEPS.length;
    next.disabled = !guess;
    next.textContent = step < STEPS.length ? `問第 ${step + 1} 句：${STEPS[step].q}` : '';
    again.hidden = step === 0;
    if (!guess) fb.say('選一個答案，再開始問。', 'info');
    else if (step < STEPS.length) fb.say(step ? '灰色是拿掉的部分。繼續問下一句。' : '記住你的猜測，現在一句一句問。', 'info');
    else {
      const hit = guess === 'twenty';
      fb.say(`<strong>${hit ? '你猜對了，' : ''}確認解開的是 ${fmt(DONE)} 筆，大約每 20 筆有 1 筆。</strong>「78,719 筆檢查器都放行」是真的，「AI 解開 78,719 題」就不是了。還有第 4 句要問：這 ${fmt(DONE)} 題是哪一種題目？往下看。`, hit ? 'ok' : 'info');
    }
  }
  paint();
}
