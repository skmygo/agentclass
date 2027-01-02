// 挑一個偶數，找出兩個相加等於它的質數；試過 3 個之後，回答「可以說每一個都成立了嗎」。
const MAX = 1000000;
const NEED = 3;

const CSS = `
.te { display: grid; gap: .8rem; }
.te-form { display: flex; flex-wrap: wrap; gap: .5rem; align-items: end; }
.te-form label { display: grid; gap: .25rem; font-size: .9rem; color: var(--ac-fg-muted); }
.te-form input { width: 9rem; min-height: 44px; padding: .3rem .6rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: 1.1rem; }
.te-form input:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); border-color: var(--ac-accent); }
.te .ac-btn, .te .ac-choice__btn { min-height: 44px; }
.te-out { min-height: 3.6rem; padding: .6rem .8rem; border-radius: var(--ac-radius-sm); background: var(--ac-surface); display: grid; align-content: center; }
.te-eq { margin: 0; font-size: 1.35rem; font-weight: 700; line-height: 1.4; overflow-wrap: anywhere; }
.te-msg { margin: 0; color: var(--ac-fg-muted); }
.te-log { margin: 0; font-size: .92rem; color: var(--ac-fg-muted); min-height: 1.6em; }
.te-ask { border-top: 1px solid var(--ac-border); padding-top: .8rem; display: grid; gap: .55rem; }
.te-ask p { margin: 0; }
.te-q { font-weight: 700; }
`;

const isPrime = (n) => {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
};
const pairOf = (n) => {
  for (let p = 2; p <= n / 2; p++) if (isPrime(p) && isPrime(n - p)) return [p, n - p];
  return null;
};

export function mount(el, ctx) {
  const { h, choiceGroup, note } = ctx.lib;
  ctx.css(CSS);
  const tried = [];
  let first = null; // 第一次回答；答過之後說明就看得到，之後改答算看過說明的重答

  const input = h('input', { type: 'text', inputmode: 'numeric', value: '28', autocomplete: 'off' });
  input.addEventListener('input', () => out.replaceChildren(h('p', { class: 'te-msg' }, input.value.trim() ? '填好了，按「找找看」。' : '填一個大於 2 的偶數，再按「找找看」。')));
  const go = h('button', { type: 'submit', class: 'ac-btn ac-btn--primary' }, '找找看');
  const rnd = h('button', { type: 'button', class: 'ac-btn', onclick: () => { input.value = String((2 + Math.floor(Math.random() * 4999)) * 2); find(); } }, '隨便給我一個');
  const form = h('form', { class: 'te-form', onsubmit: (e) => { e.preventDefault(); find(); } }, h('label', {}, '大於 2 的偶數', input), go, rnd);
  const out = h('div', { class: 'te-out', 'aria-live': 'polite' }, h('p', { class: 'te-msg' }, '填一個偶數，按「找找看」。'));
  const log = h('p', { class: 'te-log' });
  const q = h('p', { class: 'te-q' });
  const fb = note({ tone: 'info' });
  const ANSWERS = [
    { id: 'yes', label: '可以，都成立' },
    { id: 'more', label: '再多試一點就可以' },
    { id: 'no', label: '還不行' },
  ];
  const ask = choiceGroup(ANSWERS.map((a) => ({ ...a, disabled: true })), { label: '可以說每一個都成立了嗎', onChange: answer });
  el.append(h('div', { class: 'te' }, form, out, log, h('div', { class: 'te-ask' }, q, ask.el, fb)));
  paint();

  function find() {
    const raw = input.value.normalize('NFKC').trim().replace(/[,，\s]/g, '');
    const n = Number(raw);
    const say = (t) => out.replaceChildren(h('p', { class: 'te-msg' }, t));
    if (!raw) return say('先填一個大於 2 的正偶數，例如 100。');
    if (!/^\d+$/.test(raw)) {
      if (/^[-−]\d*\.?\d+$/.test(raw)) return say(`「${raw}」是負數。這一題只問大於 2 的正偶數，例如 100。`);
      if (/^\d*\.\d*$/.test(raw) && /\d/.test(raw)) return say(`「${raw}」有小數點。請填大於 2 的正偶數，只寫數字、不要小數點，例如 100。`);
      return say(`「${raw}」不是數字。請填大於 2 的正偶數，例如 100。`);
    }
    if (n % 2) return say(`${n} 是奇數，這一題只問偶數。換一個試試。`);
    if (n <= 2) return say('題目說的是「大於 2」的偶數，從 4 開始。');
    if (n > MAX) return say('這裡最大試到一百萬，換小一點的。');
    const [a, b] = pairOf(n);
    out.replaceChildren(h('p', { class: 'te-eq' }, `${n} ＝ ${a} ＋ ${b}`), h('p', { class: 'te-msg' }, `${a} 和 ${b} 都是質數。`));
    if (!tried.some((t) => t.n === n)) tried.push({ n, a, b });
    paint();
  }

  function paint() {
    const left = NEED - tried.length;
    log.textContent = tried.length ? `試過 ${tried.length} 個，全部成立：${tried.slice(-6).map((t) => t.n).join('、')}` : '還沒試過任何一個。';
    q.textContent = left > 0 ? `先試 ${NEED} 個不同的偶數（還差 ${left} 個），再回答下面這一題。` : `你試了 ${tried.length} 個，全部成立。可以說「每一個偶數都成立」了嗎？`;
    if (left <= 0 && ask.el.querySelector('button[disabled]')) ask.setItems(ANSWERS);
  }

  function answer(id) {
    if (!id) return;
    const redo = first !== null && first !== 'no';
    if (first === null) first = id;
    if (id === 'no' && redo) fb.say('<strong>這是看過說明之後改的答案，不算第一次就答對。</strong>結論沒錯，還不行：你試過幾個，就只知道那幾個成立。偶數有無限多個，後面永遠有還沒試過的。', 'info');
    else if (id === 'no') fb.say('<strong>對，還不行。</strong>你試過幾個，就只知道那幾個成立。偶數有無限多個，後面永遠有還沒試過的。', 'ok');
    else if (id === 'more') fb.say('<strong>多試也不夠。</strong>電腦已經試到 4 後面接 18 個 0 那麼大，全部成立，還是不能說「每一個」都成立。偶數沒有盡頭。', 'warn');
    else fb.say('<strong>還不行。</strong>你只看過試過的那幾個，偶數有無限多個。只要後面藏著一個不成立的，「每一個」就不對了。', 'warn');
  }
}
