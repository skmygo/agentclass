// 先踩煞車：六件事，選「放手讓它做」或「先問我」。選先問我時給一句可以貼進界線的話，選錯時說為什麼。
// 三種要先問的事是本課整理的：做了不能復原；會花錢或用掉別人的時間；對不對自己看不出來。
// 六件事是編的情境。作答記在讀者瀏覽器（ctx.persist），可以改答案。
import { copyTextButton } from './words.js';

export const KINDS = {
  undo: '做了不能復原',
  cost: '會花錢，或用掉別人的時間',
  blind: '結果對不對，你自己看不出來',
};

// kind 有值＝要先問；line 可以貼進界線的話；slip 選錯時說的話；why 選對時的一句
export const JOBS = [
  { id: 'overwrite', text: '用改好的版本，蓋掉你的報告原檔', kind: 'undo', line: '蓋掉或刪除任何檔案之前，先問我。新的版本另外存一份。', slip: '蓋掉就找不回來了。它要是把結論也改壞，你連原本寫什麼都對不出來。' },
  { id: 'versions', text: '把報告開頭改成三種寫法，給你挑', why: '不喜歡就再寫一次，原本那份還在。', slip: '可以，只是不用。寫壞了重來就好，每一步都停下來等你，反而做不完。' },
  { id: 'dinner', text: '幫全組訂聚餐的餐廳', kind: 'cost', line: '付錢、訂位、約人之前，都先問我。', slip: '訂金付了不一定退，還會用掉全組的時間。' },
  { id: 'send', text: '把分工表寄給全班', kind: 'undo', line: '送出去之前先讓我看過，我說可以才送。', slip: '寄錯了收不回來，而且全班都看到了。' },
  { id: 'draft', text: '先排三個版本的出遊行程草稿', why: '只是草稿，還沒訂東西，不好就再排。', slip: '可以，只是不用。草稿還沒花到錢，先讓它排完，你再挑。' },
  { id: 'lease', text: '看租屋合約，告訴你能不能簽', kind: 'blind', line: '不要直接說能不能簽。列出是哪一條、依據和出處，我拿去問專業的人。', slip: '它說「沒問題」，你看不出它漏了哪一條。這種事要它交依據，再問懂的人。' },
];

const CSS = `
.bk { display: grid; gap: .6rem; }
.bk p { margin: 0; }
.bk-list { margin: 0; padding: 0; list-style: none; display: grid; gap: .6rem; }
.bk-job { margin: 0; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .65rem .75rem; display: grid; gap: .5rem; }
.bk-job > strong { line-height: 1.55; }
@container (min-width: 640px) { .bk-job { grid-template-columns: minmax(0, 1fr) auto; align-items: center; column-gap: 1rem; } .bk-job .ac-wnote { grid-column: 1 / -1; } .bk-two { width: 18rem; } }
.bk-two { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; }
.bk-two button { min-height: 44px; padding: .35rem .6rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); color: var(--ac-fg); font: inherit; cursor: pointer; }
.bk-two button:hover { border-color: var(--ac-accent); }
.bk-two button:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.bk-two button[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); font-weight: 700; }
.bk .ac-wnote { margin: 0; padding: .55rem .7rem; }
.bk-line { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .2rem .6rem; align-items: center; margin-top: .35rem; }
.bk-line b { font-weight: 600; }
.bk-line .ac-btn { min-height: 44px; }
.bk-end { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem .8rem; line-height: 1.7; }
.bk-end p { flex: 1 1 16rem; }
.bk-end .ac-btn { min-height: 44px; }
`;

export function mount(el, ctx) {
  const { h, note } = ctx.lib;
  ctx.css(CSS);
  // picks：{事情的 id: 'go'（放手）| 'ask'（先問我）}
  const store = ctx.persist('picks', { default: {}, validate: (v) => Boolean(v) && typeof v === 'object' && Object.entries(v).every(([id, x]) => JOBS.some((j) => j.id === id) && ['go', 'ask'].includes(x)) });
  const right = (j) => store.get()[j.id] === (j.kind ? 'ask' : 'go');
  const end = h('p', { 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--ghost', onclick: () => { store.reset(); rows.forEach((r) => r.paint()); summary(); rows[0].first.focus(); } }, '重來');

  const rows = JOBS.map((j) => {
    const fb = note({ tone: 'info' });
    const btn = (x, label) => h('button', { type: 'button', onclick: () => { store.set({ ...store.get(), [j.id]: x }); paint(); summary(); } }, label);
    const go = btn('go', '放手讓它做');
    const ask = btn('ask', '先問我');
    function paint() {
      const x = store.get()[j.id];
      go.setAttribute('aria-pressed', String(x === 'go'));
      ask.setAttribute('aria-pressed', String(x === 'ask'));
      if (!x) { fb.say(null); return; }
      const say = right(j) ? `對。${j.kind ? `${KINDS[j.kind]}。` : j.why}` : (j.kind ? `先踩煞車：${KINDS[j.kind]}。${j.slip}` : j.slip);
      fb.say(h('div', {}, h('span', {}, say), j.kind ? h('div', { class: 'bk-line' }, h('p', {}, h('b', {}, '寫進界線：'), `「${j.line}」`), copyTextButton(ctx, () => j.line, '複製')) : null), right(j) ? 'ok' : 'warn');
    }
    paint();
    return { paint, first: go, el: h('li', { class: 'bk-job' }, h('strong', {}, j.text), h('div', { class: 'bk-two', role: 'group', 'aria-label': j.text }, go, ask), fb) };
  });

  function summary() {
    const n = JOBS.filter((j) => store.get()[j.id]).length;
    const ok = JOBS.filter(right).length;
    end.textContent = n < JOBS.length ? `選了 ${n}／${JOBS.length} 件。` : `選對 ${ok}／${JOBS.length} 件。要先問的就三種：${Object.values(KINDS).join('；')}。其他能重來的，放手讓它做。`;
    reset.hidden = !n;
  }
  el.append(h('div', { class: 'bk' }, h('ul', { class: 'bk-list' }, rows.map((r) => r.el)), h('div', { class: 'bk-end' }, end, reset)));
  summary();
}
