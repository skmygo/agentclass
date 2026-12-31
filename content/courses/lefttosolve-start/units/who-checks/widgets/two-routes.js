// 兩條散步路線，乙被故意弄斷一步。讀者先用看的猜，再對每條路線「問寫的人」和「一步一步核對」，
// 最後回答哪一個方法分得出好壞。
const chain = (nodes) => nodes.slice(1).map((to, i) => [nodes[i], to]);
const ROUTES = [
  { id: 'a', name: '路線甲', steps: chain([1, 14, 9, 33, 27, 52, 48, 61, 30, 75, 68, 12, 84, 57, 39, 80, 100]) },
  { id: 'b', name: '路線乙', steps: [
    ...chain([1, 23, 17, 42, 8, 56, 31, 64, 49, 25, 58]),
    ...chain([53, 95, 34, 70, 41, 88, 100]),
  ] },
];
const breakAt = (steps) => steps.findIndex((s, i) => i > 0 && steps[i - 1][1] !== s[0]);

const CSS = `
.tr { display: grid; gap: 1rem; }
.tr .ac-btn, .tr .ac-choice__btn { min-height: 44px; }
.tr p { margin: 0; }
.tr-q { font-weight: 700; margin: 0 0 .5rem !important; }
.tr-cols { display: grid; gap: .8rem; }
@container (min-width: 620px) { .tr-cols { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.tr-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); padding: .7rem; display: grid; gap: .6rem; align-content: start; background: var(--ac-bg); }
.tr-card h4 { margin: 0; font-size: 1.05rem; color: var(--ac-fg); }
.tr-steps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .3rem; }
@container (max-width: 330px) { .tr-steps { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.tr-steps li { margin: 0; padding: .25rem .1rem; text-align: center; font-size: .85rem; line-height: 1.4; font-variant-numeric: tabular-nums; border-radius: 4px;
  border: 1px solid transparent; background: var(--ac-surface); color: var(--ac-fg); white-space: nowrap; }
.tr-steps li.is-ok { background: var(--ac-ok-soft); border-color: var(--ac-ok); }
.tr-steps li.is-bad { background: var(--ac-danger-soft); border-color: var(--ac-danger); font-weight: 700; }
.tr-steps li.is-skip { opacity: .5; }
.tr-acts { display: grid; gap: .45rem; }
.tr-acts .ac-btn { width: 100%; justify-content: center; text-align: center; white-space: normal; }
.tr-res { display: grid; gap: .4rem; }
.tr-res .ac-wnote { margin: 0; }
.tr-end { border-top: 1px solid var(--ac-border); padding-top: .9rem; }
.tr-end .ac-wnote, .tr-guess .ac-wnote { margin: .6rem 0 0; }
`;

export function mount(el, ctx) {
  const { h, choiceGroup, note } = ctx.lib;
  ctx.css(CSS);
  const timers = new Set();
  const used = new Set();

  const guessFb = note({ tone: 'info' });
  const guess = choiceGroup([{ id: 'a', label: '路線甲' }, { id: 'b', label: '路線乙' }, { id: '?', label: '看不出來' }], {
    label: '先用看的，哪一條斷了', onChange: () => guessFb.say('先記住你的猜測。接著用下面兩個方法，兩條路線都試一次。', 'info'),
  });

  const endFb = note({ tone: 'info' });
  const endQ = h('p', { class: 'tr-q' }, '哪一個方法，讓你分得出好的和斷掉的？');
  const OPTS = [{ id: 'ask', label: '問寫的人' }, { id: 'check', label: '一步一步核對' }];
  const end = choiceGroup(OPTS.map((o) => ({ ...o, disabled: true })), {
    label: '哪一個方法分得出來',
    onChange: (id) => (id === 'check'
      ? endFb.say('<strong>對。</strong>兩條路線核對出來的結果不一樣。你不用認識這些站，也不用看懂路線，就知道哪一步有問題。', 'ok')
      : endFb.say('<strong>再看一次兩邊的回答。</strong>兩條都是「確定，我檢查過了」，一模一樣。寫的人沒有說謊，只是這句話分不出好壞。', 'warn')),
  });
  endFb.say('先把兩個方法在兩條路線上各試一次，再回答。', 'info');

  function mark(key) {
    used.add(key);
    if (used.size === 4 && end.el.querySelector('button[disabled]')) { end.setItems(OPTS); endFb.say('兩個方法都試過了，選一個。', 'info'); }
  }

  const card = (r) => {
    const items = r.steps.map(([a, b], i) => h('li', { 'aria-label': `第 ${i + 1} 步，從 ${a} 到 ${b}` }, `${a} → ${b}`));
    const said = note({ tone: 'info' });
    const checked = note({ tone: 'info' });
    said.say('', 'info');
    checked.say('', 'info');
    const bad = breakAt(r.steps);
    const askBtn = h('button', { type: 'button', class: 'ac-btn', onclick: () => { said.say('寫的人：「確定，我檢查過了。」', 'info'); mark(r.id + 'ask'); } }, '問寫的人：「你確定嗎？」');
    const chkBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: run }, '一步一步核對');
    function finish() {
      items.forEach((li, i) => { li.className = bad >= 0 && i === bad ? 'is-bad' : bad >= 0 && i > bad ? 'is-skip' : 'is-ok'; });
      if (bad < 0) checked.say(`<strong>${r.steps.length} 步全部接得上。</strong>放行。`, 'ok');
      else checked.say(`<strong>第 ${bad + 1} 步接不上。</strong>上一步停在 ${r.steps[bad - 1][1]} 號站，這一步卻從 ${r.steps[bad][0]} 號站出發。不放行。`, 'bad');
      chkBtn.disabled = false;
      mark(r.id + 'chk');
    }
    function run() {
      items.forEach((li) => { li.className = ''; });
      checked.say('', 'info');
      if (ctx.reducedMotion) return finish();
      chkBtn.disabled = true;
      const last = bad >= 0 ? bad : items.length - 1;
      let i = 0;
      const t = setInterval(() => {
        if (i >= last) { clearInterval(t); timers.delete(t); finish(); return; }
        items[i++].className = 'is-ok';
      }, 90);
      timers.add(t);
    }
    return h('section', { class: 'tr-card', 'aria-label': r.name },
      h('h4', {}, `${r.name}：1 號站到 100 號站`),
      h('ol', { class: 'tr-steps' }, items),
      h('div', { class: 'tr-acts' }, askBtn, chkBtn),
      h('div', { class: 'tr-res' }, said, checked));
  };

  el.append(h('div', { class: 'tr' },
    h('div', { class: 'tr-guess' }, h('p', { class: 'tr-q' }, '先用看的：哪一條中間斷了一步？'), guess.el, guessFb),
    h('div', { class: 'tr-cols' }, ROUTES.map(card)),
    h('div', { class: 'tr-end' }, endQ, end.el, endFb)));

  return () => { timers.forEach(clearInterval); timers.clear(); };
}
