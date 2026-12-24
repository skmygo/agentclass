// 它看得到什麼，就答得出什麼：讀者選要讓 Claude 看到哪些資料，五個問題即時變成「有依據」或「只能猜」。
// 讀者來信有兩種接法（只能看／能看也能寄、刪），二選一；選權限太大的那種、或接了沒有一題用得到的資料，都會提醒。
// 目標：五題都有依據，而且沒有多給。情境是課程編的；只說答案有沒有依據，不模擬 Claude 答錯。
// 改資料時，unit.md 裡 <ac-widget> 的替代表格要一起改。

const SRC = [
  { id: 'mail', name: '讀者來信：只能看', kind: '工具', alt: 'mailrw' },
  { id: 'mailrw', name: '讀者來信：能看、能寄、能刪', kind: '工具', alt: 'mail', as: 'mail' },
  { id: 'log', name: '網站的錯誤紀錄', kind: '工具' },
  { id: 'phone', name: '志工的聯絡電話', kind: '工具' },
  { id: 'product', name: '產品原則', kind: '文件' },
  { id: 'safe', name: '安全說明', kind: '文件' },
];
const ASK = [
  { q: '預約按鈕按下去，會做哪些事？', need: null, why: '程式裡就有，不用另外給。' },
  { q: '這星期有幾位讀者說借不到書？', need: 'mail', why: '答案在讀者來信裡，程式裡沒有。' },
  { q: '昨晚九點，網站為什麼打不開？', need: 'log', why: '當時發生什麼事，只有錯誤紀錄知道。' },
  { q: '逾期未還，畫面上該怎麼跟讀者說？', need: 'product', why: '要溫和提醒還是罰錢，是你們的原則，不是程式問題。' },
  { q: '借閱紀錄可以給所有志工看嗎？', need: 'safe', why: '什麼要保護、誰可以看，要有人先決定並寫下來。' },
];
const IDS = SRC.map((s) => s.id);
const NEED = ASK.map((a) => a.need).filter(Boolean);

const CSS = `
.se { display: grid; gap: .9rem; line-height: 1.6; }
.se p { margin: 0; }
.se-lab { font-size: .9rem; font-weight: 600; color: var(--ac-fg-muted); }
.se-src { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem; }
.se-s { display: grid; gap: .1rem; align-content: center; min-height: 56px; padding: .45rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg-elev); color: var(--ac-fg); font: inherit; line-height: 1.4; text-align: left; cursor: pointer; }
.se-s span { font-size: .82rem; color: var(--ac-fg-muted); }
.se-s[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.se-s:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.se-q { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.se-q li { display: grid; gap: .15rem; padding: .5rem .75rem; border: 1px solid var(--ac-border); border-left: 4px solid var(--ac-warn); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.se-q li[data-ok="1"] { border-left-color: var(--ac-ok); }
.se-q small { font-size: .88rem; color: var(--ac-fg-muted); }
.se-q em { font-style: normal; font-weight: 700; }
.se-out { padding: .6rem .8rem; border-radius: var(--ac-radius-sm); background: var(--ac-warn-soft); }
.se-out[data-tone="ok"] { background: var(--ac-ok-soft); }
.se .ac-btn { min-height: 44px; }
@container (min-width: 600px) { .se-src { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
`;

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('sees', {
    default: { on: [] },
    validate: (v) => Array.isArray(v?.on) && v.on.every((x) => IDS.includes(x)),
    version: 1,
  });
  const has = (id) => store.get().on.includes(id);
  const sees = (need) => SRC.some((s) => (s.as || s.id) === need && has(s.id));
  const btns = SRC.map((s) => h('button', { type: 'button', class: 'se-s', onclick: () => {
    const on = store.get().on;
    store.set({ on: has(s.id) ? on.filter((x) => x !== s.id) : [...on.filter((x) => x !== s.alt), s.id] });
    render();
  } }, h('strong', {}, s.name), h('span')));
  const rows = ASK.map((a) => {
    const small = h('small');
    return { a, small, li: h('li', {}, h('span', {}, a.q), small) };
  });
  const out = h('p', { class: 'se-out', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); render(); btns[0].focus({ preventScroll: true }); } }, '重來');
  el.append(h('div', { class: 'se' },
    h('p', { class: 'se-lab' }, '網站的程式它已經看得到。還要讓它看到哪些？'),
    h('div', { class: 'se-src', role: 'group', 'aria-label': '要讓 Claude 看到的資料' }, btns),
    h('p', { class: 'se-lab' }, '小安想問的五個問題'),
    h('ul', { class: 'se-q' }, rows.map((r) => r.li)),
    out, h('div', {}, reset)));

  function render() {
    const { on } = store.get();
    btns.forEach((b, i) => {
      const s = SRC[i];
      b.setAttribute('aria-pressed', String(has(s.id)));
      b.lastChild.textContent = has(s.id) ? '看得到' : s.kind === '文件' ? '還沒寫給它' : '還沒接上';
    });
    for (const { a, small, li } of rows) {
      const ok = !a.need || sees(a.need);
      li.dataset.ok = ok ? '1' : '0';
      small.replaceChildren(h('em', {}, ok ? '有依據。' : '只能猜。'), ok ? a.why : '它手上沒有這份資料。');
    }
    const miss = NEED.filter((x) => !sees(x)).length;
    const extra = has('phone') || has('mailrw');
    out.dataset.tone = !miss && !extra ? 'ok' : 'warn';
    out.textContent = [
      miss ? `還有 ${miss} 題只能猜。` : '五題都有依據了。',
      has('mailrw') && '這五題只要看信。能寄、能刪的權限用不到，卻多了寄錯、刪錯的機會，換成只能看的。',
      has('phone') && '「志工的聯絡電話」沒有一題用得到。最後一題問的是能不能看，不是要打給誰，先拿掉。',
      !miss && !extra && '而且沒有多給，剛剛好。',
    ].filter(Boolean).join('');
    reset.disabled = !on.length;
  }
  render();
}
