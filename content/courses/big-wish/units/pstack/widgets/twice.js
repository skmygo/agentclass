// 第二次了，你要怎麼回？三個情境：兩個是同一個錯出現第二次（提醒它，或多加一條驗收），一個是同一段話貼了第二次（存成按鈕）。
// 想法出自 pstack 指南 09-make-it-yours：同一種錯出現第二次，就加一個 skill 或一個檢查；寫成規則排最後，因為跳過了也不會有東西失敗。
// 對話是寫好的示範，不是實跑紀錄。進度記在讀者瀏覽器（ctx.persist）。
import { CHAT_CSS } from './cards.js';

// options 第幾個是對的記在 answer；ai 是它接著怎麼回；then 是你這邊看得到什麼
export const CASES = [
  {
    me: '把這疊報名表打成名單。', ai: '打好了！', stuck: '你一數，又漏了兩筆。上次也是。你要回它哪一句？', answer: 1,
    options: [
      { say: '上次漏了兩筆，這次仔細一點。', ai: '好的，這次我會特別仔細！', then: '名單又來了。有沒有漏，你看不出來。它漏了，也不會有任何事發生。' },
      { say: '做完寫出一共幾筆。我這邊是 48 筆，不一樣就先告訴我差在哪。', ai: '一共 46 筆，少 2 筆。第 17 張和第 31 張的字太模糊，我跳過了。', then: '漏了，看一個數字就知道。把這句寫進驗收，以後每次都要附。' },
    ],
  },
  {
    me: '幫我的報告找 5 筆參考資料。', ai: '找好了，5 筆！', stuck: '有一本根本查不到。上個月也發生過。你要回它哪一句？', answer: 0,
    options: [
      { say: '每一筆都附上連結。找不到的就寫「找不到」，不要留在清單裡。', ai: '4 筆有連結。第 5 筆找不到，已經拿掉了。', then: '連結點開就知道真假。這也是一條每次都要過的驗收。' },
      { say: '不要再編參考資料了。', ai: '了解，以下都是真實的資料。', then: '真的假的，你還是得一本一本查。它沒做到，也不會有任何事發生。' },
    ],
  },
  {
    me: '把這週的筆記整理成考前重點，每一條都附上我筆記裡的原句。', ai: '整理好了，12 條，每一條都附了原句。', stuck: '它做得很好。只是這段話，你上週也貼過一次。接下來呢？', answer: 1,
    options: [
      { say: '下次再加一句「要仔細一點」。', then: '它沒有出錯，多這一句沒有用。你浪費的是重打那段話的時間。' },
      { say: '把這段話存成按鈕。', then: '下週打個名字就叫得出來，一個字都不用重打。' },
    ],
  },
];

const CSS = `
.tw { display: grid; gap: .75rem; }
.tw p { margin: 0; }
.tw-count { font-size: .85rem; color: var(--ac-fg-muted); }
.tw-ask { font-size: 1.05rem; font-weight: 700; line-height: 1.6; scroll-margin-top: 5rem; }
.tw-ask:focus, .tw-after:focus { outline: none; }
.tw-opts { display: grid; gap: .5rem; }
.tw-opt { min-height: 52px; padding: .55rem .8rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); color: var(--ac-fg); font: inherit; line-height: 1.6; text-align: left; cursor: pointer; }
.tw-opt:hover:not(:disabled) { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.tw-opt:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.tw-opt:disabled { cursor: default; border-style: dashed; background: transparent; color: var(--ac-fg-muted); }
.tw-after { display: grid; gap: .55rem; scroll-margin: 5rem 0 1rem; }
.tw .ac-wnote { margin: 0; }
.tw-end { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem .8rem; font-size: .82rem; color: var(--ac-fg-muted); }
.tw-end .ac-btn, .tw-next { min-height: 44px; }
.tw-next { justify-self: end; }
.tw-sum { font-size: 1rem; line-height: 1.7; }
`;

export function mount(el, ctx) {
  const { h, note } = ctx.lib;
  ctx.css(CHAT_CSS);
  ctx.css(CSS);
  const N = CASES.length;
  // at 現在第幾個；picks 每個情境最後選了哪一句（還沒選是 null）
  const blank = { at: 0, picks: CASES.map(() => null) };
  const store = ctx.persist('twice', { default: blank, validate: (v) => Number.isInteger(v?.at) && v.at >= 0 && v.at < N && Array.isArray(v.picks) && v.picks.length === N && v.picks.every((x, i) => x === null || !!CASES[i].options[x]) });
  const body = h('div', { class: 'tw' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--ghost', onclick: () => { store.reset(); render(); stopAt('.tw-ask'); } }, '重來');
  el.append(h('div', { class: 'tw' }, body, h('div', { class: 'tw-end' }, h('span', {}, '對話是寫好的示範，不是真的 AI 在回答。'), reset)));

  function stopAt(sel) {
    const node = body.querySelector(sel);
    node.focus({ preventScroll: true });
    node.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }
  const bubble = (who, text, cls = '') => h('div', { class: `pc-b${who === 'me' ? ' is-me' : ''} ${cls}` }, h('small', {}, who === 'me' ? '你' : 'AI'), text);

  function render() {
    const s = store.get();
    const c = CASES[s.at];
    const pick = s.picks[s.at];
    const right = pick === c.answer;
    const o = pick === null ? null : c.options[pick];
    const quoted = s.at < N - 1;
    const say = o ? note({ tone: right ? 'ok' : 'warn', text: o.then, live: false }) : null;
    body.replaceChildren(
      h('p', { class: 'tw-count' }, `第 ${s.at + 1}／${N} 個`),
      h('div', { class: 'pc-chat' }, bubble('me', c.me), bubble('ai', c.ai)),
      h('p', { class: 'tw-ask', tabindex: '-1' }, c.stuck),
      right ? '' : h('div', { class: 'tw-opts', role: 'group', 'aria-label': c.stuck }, c.options.map((x, i) => h('button', { type: 'button', class: 'tw-opt', disabled: pick === i, onclick: () => {
        s.picks[s.at] = i; store.save(); render(); stopAt('.tw-after');
      } }, quoted ? `「${x.say}」` : x.say))),
      o ? h('div', { class: 'tw-after', tabindex: '-1' },
        o.ai ? [bubble('me', o.say), bubble('ai', o.ai, right ? 'is-new' : '')] : h('p', {}, h('strong', {}, o.say)), say,
        !right ? null : s.at < N - 1 ? h('button', { type: 'button', class: 'ac-btn ac-btn--primary tw-next', onclick: () => { s.at += 1; store.save(); render(); stopAt('.tw-ask'); } }, '下一個 →')
          : h('p', { class: 'tw-sum' }, h('strong', {}, '同一段話第二次，存成按鈕。同一個錯第二次，變成每次都要過的驗收。'))) : '');
    reset.hidden = !s.at && s.picks.every((x) => x === null);
  }
  render();
}
