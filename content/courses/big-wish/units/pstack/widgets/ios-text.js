// iPhone 的「替代文字」先在這裡走一次：設定 → 一般 → 鍵盤 → 替代文字 → ＋ → 填兩格 → 真的打 bro，看它換成整段話。
// 畫面是示意：只標出要點的那一列和欄位名稱，其他項目一律畫成灰條，不仿造 iOS 的圖示、字型與版面。
// 步驟與欄位名稱（「字詞」「輸入碼」）依 Apple 的 iPhone 使用手冊（iOS 27，2026-12-18 查閱）：
//   https://support.apple.com/zh-tw/guide/iphone/iph6d01d862/ios
// 手冊沒有寫「＋」的位置和存檔鈕的名字，所以這裡只寫「存起來」。
// 進度記在讀者瀏覽器（ctx.persist），不上傳。
import { BUTTONS, SCENES, CHAT_CSS, copyTextButton } from './cards.js';

export const BRO = BUTTONS.find((b) => b.id === 'bro').prompt;
// 前五步各點一個地方。rows 是那一頁畫幾列，at 是要點的那一列（從 0 開始），page 是那一頁的標題
export const TAPS = [
  { page: '手機的桌面', target: '設定', rows: 9, at: 4, grid: true },
  { page: '設定', target: '一般', rows: 5, at: 3 },
  { page: '一般', target: '鍵盤', rows: 5, at: 2 },
  { page: '鍵盤', target: '替代文字', rows: 5, at: 1 },
  { page: '替代文字', target: '＋', rows: 3, at: -1 },
];
export const FILL = TAPS.length;
export const TRY = FILL + 1;
const CODE_MAX = 12;
const BARS = [58, 42, 66, 50, 38, 61, 47, 55, 44];
const plain = (s) => s.normalize('NFKC').toLowerCase();

/** 兩格填得對不對。回傳要給讀者看的一句話，沒問題就回傳空字串 */
export function checkFields(word, code) {
  const w = word.trim(); const c = code.trim();
  if (!w) return '「字詞」還空著。按「貼上那段話」。';
  if (!c) return '「輸入碼」還空著。打 bro。';
  if (c.length > w.length) return '兩格放反了。「字詞」放整段話，「輸入碼」放短短的 bro。';
  if (/\s/.test(c)) return '「輸入碼」中間不要有空格。打 bro 就好。';
  if (c.length > CODE_MAX) return '「輸入碼」太長了，打起來不會比較快。用 bro 就好。';
  return '';
}

/** 打字的那一格：最後幾個字剛好是輸入碼，就回傳前面剩下的字；spaced 是後面有沒有空白鍵 */
export function matchCode(value, code) {
  const v = plain(value); const c = plain(code.trim());
  const spaced = /\s$/.test(v);
  const head = spaced ? v.slice(0, -1) : v;
  if (!c || !head.endsWith(c)) return null;
  const at = head.length - c.length;
  if (at > 0 && !/\s/.test(head[at - 1])) return null;
  return { before: value.slice(0, at), spaced };
}

const CSS = `
.it { display: grid; gap: .8rem; }
.it p { margin: 0; }
.it-main { display: grid; gap: .8rem; }
@container (min-width: 640px) { .it-main { grid-template-columns: minmax(0, 21rem) minmax(0, 1fr); gap: .8rem 1.4rem; align-items: start; grid-template-rows: auto auto 1fr; } .it-phone { grid-column: 1; grid-row: 1 / span 3; } .it-main > :not(.it-phone) { grid-column: 2; } }
.it-steps { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: .3rem; }
.it-steps li { margin: 0; padding: .1rem .5rem .1rem .3rem; border: 1px solid var(--ac-border); border-radius: 999px; font-size: .84rem; line-height: 1.7; color: var(--ac-fg-muted); }
.it-steps li b { display: inline-block; min-width: 1.15em; text-align: center; margin-right: .15rem; font-weight: 700; }
.it-steps li.is-now { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); box-shadow: inset 0 0 0 1px var(--ac-accent); }
.it-steps li.is-done { border-color: var(--ac-ok); color: var(--ac-ok); }
.it-say { font-size: 1.05rem; font-weight: 700; line-height: 1.6; }
.it-phone { box-sizing: border-box; width: 100%; max-width: 21rem; min-height: 21rem; justify-self: center; display: grid; grid-template-rows: auto 1fr; border: 2px solid var(--ac-border-strong); border-radius: 1.5rem; background: var(--ac-surface); padding: .9rem; scroll-margin: 5rem 0 1rem; }
.it-page { font-weight: 700; text-align: center; line-height: 1.6; padding-bottom: .6rem; }
.it-page:focus, .it-after:focus { outline: none; }
.it-body { display: grid; gap: .4rem; align-content: start; min-width: 0; }
.it-body.is-in { animation: it-in .2s var(--ac-ease); }
@keyframes it-in { from { transform: translateX(14px); opacity: .3; } }
@media (prefers-reduced-motion: reduce) { .it-body.is-in { animation: none; } }
.it-body.is-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .6rem; }
.it-bar, .it-row { box-sizing: border-box; min-height: 46px; border-radius: var(--ac-radius-sm); padding: .4rem .8rem; display: flex; align-items: center; }
.it-bar { border: 1px solid var(--ac-border); background: var(--ac-bg-elev); }
.it-bar i { display: block; height: .55rem; border-radius: 999px; background: var(--ac-border); }
.it-row { width: 100%; justify-content: space-between; gap: .6rem; border: 2px solid var(--ac-accent); background: var(--ac-bg-elev); color: var(--ac-fg); font: inherit; font-weight: 700; text-align: left; cursor: pointer; }
.it-row span:last-child:not(:first-child) { color: var(--ac-fg-muted); }
.it-row:hover { background: var(--ac-accent-soft); }
.it-row:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.is-grid .it-bar, .is-grid .it-row { min-height: 76px; justify-content: center; padding: .3rem; }
.it-plus { justify-self: end; width: auto; min-width: 60px; justify-content: center; font-size: 1.3rem; line-height: 1; }
.it-f { display: grid; gap: .3rem; }
.it-f label, .it-f > span { font-weight: 700; font-size: .95rem; }
.it-in { box-sizing: border-box; width: 100%; min-height: 46px; padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: 1rem; line-height: 1.6; resize: none; }
.it-in:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.it-in::placeholder { color: var(--ac-fg-subtle); }
.it .ac-btn { min-height: 44px; white-space: normal; }
.it-f .ac-btn { justify-self: start; }
.it-body > .ac-btn { justify-self: end; }
.it-pick { width: 100%; min-height: 46px; border: 1px dashed var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); color: var(--ac-fg); font: inherit; font-size: .95rem; padding: .4rem .7rem; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
.it-pick:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.it .pc-chat { padding: .6rem; }
.it .pc-b { font-size: .92rem; line-height: 1.6; }
.it .ac-wnote { margin: 0; }
.it-tip { font-size: .92rem; line-height: 1.6; color: var(--ac-fg-muted); }
.it-after { display: grid; gap: .6rem; justify-items: start; }
.it-end { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .4rem .8rem; font-size: .82rem; color: var(--ac-fg-muted); }
.it-end span { flex: 1 1 14rem; }
`;

export function mount(el, ctx) {
  const { h, note } = ctx.lib;
  ctx.css(CHAT_CSS);
  ctx.css(CSS);
  const jargon = SCENES.find((s) => s.answer === 'bro').chat.find(([who]) => who === 'ai')[1];
  // at 走到第幾步；word、code 是填進兩格的字；done 是已經看過它換成整段話
  const store = ctx.persist('ios', {
    default: { at: 0, word: '', code: '', done: false },
    validate: (v) => Number.isInteger(v?.at) && v.at >= 0 && v.at <= TRY && typeof v.word === 'string' && typeof v.code === 'string' && typeof v.done === 'boolean' && (v.at < TRY || !checkFields(v.word, v.code)),
  });

  const steps = h('ol', { class: 'it-steps', 'aria-label': '要走的步驟' });
  const say = h('p', { class: 'it-say', 'aria-live': 'polite' });
  const page = h('div', { class: 'it-page', tabindex: '-1' });
  const body = h('div', { class: 'it-body' });
  const phone = h('div', { class: 'it-phone', role: 'group', 'aria-label': '示意的手機畫面' }, page, body);
  const fb = note({ tone: 'info' });
  const after = h('div', { class: 'it-after', tabindex: '-1' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--ghost', onclick: () => { store.reset(); render(true); } }, '重來');
  el.append(h('div', { class: 'it' },
    h('div', { class: 'it-main' }, steps, say, phone, h('div', { class: 'it-after' }, fb, after)),
    h('div', { class: 'it-end' }, h('span', {}, '示意畫面，灰條是別的項目。你手機上的項目更多，位置也不一樣。'), reset)));

  const go = (at) => { const s = store.get(); s.at = at; store.save(); render(true); };
  const tell = (text, tone = 'warn') => { fb.hidden = !text; if (text) fb.say(text, tone); };

  function render(moved = false) {
    const s = store.get();
    const code = s.code.trim() || 'bro';
    steps.replaceChildren(...[...TAPS.map((t) => t.target), '填兩格', '打打看'].map((t, i) => {
      const done = i < s.at || s.done;
      return h('li', { class: done ? 'is-done' : i === s.at ? 'is-now' : '', 'aria-current': !done && i === s.at ? 'step' : null }, h('b', {}, done ? '✓' : i + 1), t);
    }));
    reset.hidden = !s.at;
    tell('');
    after.replaceChildren();
    body.className = `it-body${moved ? ' is-in' : ''}`;
    if (s.at < FILL) renderTap(TAPS[s.at], s.at); else if (s.at === FILL) renderFill(s); else renderTry(s, code);
    if (moved) {
      page.focus({ preventScroll: true });
      phone.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
    }
  }

  function renderTap(t, i) {
    page.textContent = t.page;
    say.textContent = t.at < 0 ? '點「＋」，加一個新的。' : `找到「${t.target}」，點下去。`;
    const key = h('button', { type: 'button', class: `it-row${t.at < 0 ? ' it-plus' : ''}`, 'aria-label': t.at < 0 ? '＋，加入' : null, onclick: () => go(i + 1) },
      h('span', {}, t.target), t.grid || t.at < 0 ? null : h('span', { 'aria-hidden': 'true' }, '›'));
    // 灰條不是按鈕（鍵盤和螢幕閱讀器直接跳過）；點到了就說要找哪一個
    const bar = (k) => h('div', { class: 'it-bar', 'aria-hidden': 'true', onclick: () => tell(`不是這裡。找寫著「${t.target}」的那${t.grid || t.at < 0 ? '一個' : '一列'}。`) }, h('i', { style: { width: `${BARS[(k + i * 2) % BARS.length]}%` } }));
    const rows = Array.from({ length: t.rows }, (_, k) => (k === t.at ? key : bar(k)));
    if (t.at < 0) rows.unshift(key);
    body.classList.toggle('is-grid', !!t.grid);
    body.replaceChildren(...rows);
  }

  function renderFill(s) {
    page.textContent = '填兩格';
    say.textContent = '上面放整段話，下面放你要打的三個字母。';
    const word = h('textarea', { class: 'it-in', rows: '4', 'aria-label': '字詞', placeholder: '整段話放這裡', oninput: () => { s.word = word.value; store.save(); tell(''); } });
    const code = h('input', { class: 'it-in', type: 'text', 'aria-label': '輸入碼', placeholder: 'bro', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', oninput: () => { s.code = code.value; store.save(); tell(''); } });
    word.value = s.word; code.value = s.code;
    const save = () => { const bad = checkFields(s.word, s.code); if (bad) tell(bad); else go(TRY); };
    code.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); save(); } });
    body.replaceChildren(
      h('div', { class: 'it-f' }, h('span', { 'aria-hidden': 'true' }, '字詞'), word, h('button', { type: 'button', class: 'ac-btn', onclick: () => { word.value = BRO; s.word = BRO; store.save(); tell(''); code.focus({ preventScroll: true }); } }, '貼上那段話')),
      h('div', { class: 'it-f' }, h('span', { 'aria-hidden': 'true' }, '輸入碼'), code),
      h('button', { type: 'button', class: 'ac-btn ac-btn--primary it-save', onclick: save }, '存起來'));
  }

  function renderTry(s, code) {
    page.textContent = '跟 AI 聊天的時候';
    say.textContent = s.done ? '換好了。以後每次都這樣叫它。' : `它又說了你看不懂的話。打 ${code}，再按空白鍵。`;
    const box = h('textarea', { class: 'it-in', rows: '2', 'aria-label': `在這裡打 ${code}，再按空白鍵`, placeholder: `在這裡打 ${code}`, autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false' });
    const pick = h('button', { type: 'button', class: 'it-pick', hidden: true, onclick: () => swap(matchCode(box.value, code)?.before ?? '') }, s.word.trim());
    const fit = () => { box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 2}px`; };
    function swap(before) {
      box.value = before + s.word.trim();
      pick.hidden = true;
      fit();
      box.focus({ preventScroll: true });
      if (!s.done) { s.done = true; store.save(); }
      finish(s, code);
      after.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
    }
    box.addEventListener('input', (e) => {
      const hit = matchCode(box.value, code);
      if (hit?.spaced && !e.isComposing) { swap(hit.before); return; }
      pick.hidden = !hit;
      if (!s.done) tell(/[\u3105-\u312f\u31a0-\u31bf]/.test(box.value) ? `現在是注音。先切到英文鍵盤，再打 ${code}。` : '');
      fit();
    });
    body.replaceChildren(h('div', { class: 'pc-chat' }, h('div', { class: 'pc-b' }, h('small', {}, 'AI'), jargon)), box, pick);
    if (s.done) { box.value = s.word.trim(); fit(); finish(s, code); }
  }

  /** 看過它換成整段話之後：說打了幾個字、省了幾個字，再請讀者拿起自己的手機 */
  function finish(s, code) {
    say.textContent = '換好了。以後每次都這樣叫它。';
    for (const li of steps.children) if (!li.classList.contains('is-done')) { li.className = 'is-done'; li.removeAttribute('aria-current'); li.firstChild.textContent = '✓'; }
    tell(`打 ${[...code].length} 個字，出來 ${[...s.word.trim()].length} 個字。`, 'ok');
    after.replaceChildren(h('p', {}, `換你的手機，照上面七步做一次。「字詞」貼這段話，「輸入碼」填 ${code}：`), copyTextButton(ctx, () => s.word.trim(), '複製這段話', { primary: true }),
      h('p', { class: 'it-tip' }, '沒有換過去的話，看看是不是英文鍵盤，或直接點跳出來的那段話。'));
  }

  render();
}
