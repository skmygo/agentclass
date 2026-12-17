// 遇到狀況，選按鈕：和 AI 聊天會卡住的六種狀況（前三種必做，後三種選做），讀者選一個 pstack 的按鈕按下去，
// 看到對話怎麼往下走，也看到按鈕裡面存的是哪幾句話。每一輪只給短的一段，完整版在「六個一次看」。
// 對話是寫好的示範，不是實跑紀錄。按鈕的原文出自 pstack 0.15.51 的 SKILL.md（MIT 授權）。
// 進度記在讀者瀏覽器（ctx.persist）。
const SRC = 'https://github.com/cursor/plugins/blob/main/pstack/skills/';

// orig 原文（全文或其中一句）；zh 那一句的白話；prompt 可以直接貼的中文版；brief 玩的時候先給的短版（沒有就用 prompt）；size 原文多長
export const BUTTONS = [
  {
    id: 'bro', label: '說人話', does: '請它把上一則訊息重說一遍，不用術語',
    when: '它說了一大段，你看不懂。',
    size: '全文只有三句話',
    orig: '“Restate your last message. Stop using jargon and speak coherently. State it more simply and concisely, like one human talking to another.”',
    prompt: '把你上一則訊息重說一遍。不要用術語，話要講得清楚。說簡單一點、短一點，像一個人在跟另一個人講話。',
    kind: '翻成中文，直接貼就能用',
    back: [['你在〈', null], ['說你要什麼', '../goal-vs-steps/'], ['〉用過這一招。', null]],
  },
  {
    id: 'in-your-own-words', label: '先說一遍給我聽', does: '請它用自己的話，說一遍你要什麼',
    when: '還沒開始做，你怕它聽錯。',
    size: '全文只有一句話',
    orig: "“Restate in your own words what you think the user's goals are and what problem they're trying to solve.”",
    prompt: '用你自己的話說一遍：你認為我的目標是什麼？我想解決的是什麼問題？',
    kind: '翻成中文，直接貼就能用',
    back: [['〈', null], ['說你要什麼', '../goal-vs-steps/'], ['〉的「先說一遍」，就是這一句。', null]],
  },
  {
    id: 'reframe', label: '教我內行的詞', does: '教你內行人怎麼說這件事，再幫你重寫一遍',
    when: '你知道自己要什麼，可是說不出來。',
    size: '全文約 200 個英文字，這是第一句',
    orig: '“Teach the operator the expert words for what they are building.”',
    zh: '他正在做的這件事，內行人會用哪些詞？教他。',
    prompt: '我想做的是：〔用你自己的話說，講得亂也沒關係〕\n\n教我內行人會用的詞：\n1. 給我 8 個詞，對結果影響最大的排前面。每個詞用一句白話解釋，再說：有了它，我可以怎麼開口要求。\n2. 找兩個別的行業，看他們遇到同樣的問題時怎麼稱呼。\n3. 說出我沒提到、但應該在意的事。\n4. 用這些詞，把我的描述重寫一遍。\n每個詞附一個你打開確認過的連結。沒辦法確認的就拿掉。',
    brief: '我想做的是〔用你自己的話說〕。教我 8 個內行人會用的詞，每個用一句白話解釋，再用這些詞把我的描述重寫一遍。',
    kind: '本課縮短過的中文版',
    back: [['〈', null], ['學更多詞', '../more-words/'], ['〉的「請 AI 教你詞」，是同一個想法。', null]],
  },
  {
    id: 'sharpen', label: '把願望問深', does: '把你的願望問深一點，再重寫一遍',
    when: '願望寫好了，可是你覺得太淺。',
    size: '全文約 120 個英文字，這是第一句',
    orig: '“I want a deeper version of this task, not a bigger one.”',
    zh: '我要的是做得更深，不是做得更多。',
    prompt: '這是我的願望：〔貼上你的願望〕\n\n我要的是做得更深，不是做得更多。先回答四件事：\n1. 這一行最厲害的人會做什麼，是我沒有要求的？\n2. 他會從哪一份最原始的材料開始，而不是別人整理過的？\n3. 他會用哪些方法和工具？\n4. 除了你和我，還能拿什麼來對，確認結果是對的？\n然後照這四點，把我的願望重寫一遍。先不要動手做。',
    brief: '這是我的願望〔貼上〕。我要的是做得更深，不是做得更多。這一行最厲害的人會怎麼要求？拿什麼來對，確認結果是對的？照這樣重寫一遍，先不要動手做。',
    kind: '本課翻譯的中文版',
    back: [['它問的是怎麼做得更深。最後一題問的，就是', null], ['驗收', '../hard-check/'], ['。', null]],
  },
  {
    id: 'show-me-your-work', label: '留下紀錄', does: '請它每做一個決定，就記下一行',
    when: '它要做很久，你不會在旁邊看。',
    size: '全文約 1,000 個英文字，這是其中一句',
    orig: '“Evidence is a pointer, not prose.”',
    zh: '證據要指得出在哪裡，不是寫一段話交代。',
    prompt: '做這件事的時候，請留一份紀錄。每做一個決定，就記一行：\n做了什麼決定｜為什麼｜證據在哪裡｜結果怎樣\n寫白話。證據要是我打得開、查得到的東西，不要寫一段話代替。\n記錯了就再補一行更正，舊的不要刪。\n做完把整份紀錄給我，再告訴我，哪幾行最需要我親自看。',
    brief: '每做一個決定就記一行：做了什麼決定、為什麼、證據在哪裡、結果怎樣。證據要是我查得到的東西。',
    kind: '本課縮短過的中文版',
    back: [['〈', null], ['驗收要硬', '../hard-check/'], ['〉說只收證據。這個按鈕讓它邊做邊留證據。', null]],
  },
  {
    id: 'poteto-help', label: '不知道按哪個', does: '告訴你該按哪個按鈕，還有可以怎麼說',
    when: '裝了 pstack，不知道該用哪一個。',
    size: '全文約 2,400 個英文字，這是其中一句',
    orig: "“Answer the user's question about pstack, hand them a prompt they can send, and link the file the answer came from.”",
    zh: '回答關於 pstack 的問題，給一段可以直接送出去的話，再附上答案出自哪個檔案。',
    prompt: '我卡在這裡：〔說說你的狀況〕\n先不要動手做。告訴我，我應該對你說哪一段話。寫好讓我複製，再說你為什麼這樣建議。',
    kind: '沒裝 pstack 的人，改用這一段',
    back: [['六個裡面，只有這個要裝了 pstack 才用得到。', null]],
  },
];

// 必做幾個，剩下的選做。狀況的順序不要換，讀者的進度是照順序存的
export const CORE = 3;

// 每個狀況：chat 是對話（me 你、ai 它、draft 還沒送出的草稿）；ask 你卡在哪裡；
// miss 按錯時接在「這個按鈕會做什麼」後面的提醒；no 是特別容易搞混的按鈕各自的說明
export const SCENES = [
  {
    answer: 'bro',
    chat: [['me', '老師說我的問卷「樣本有偏誤」，是什麼意思？'], ['ai', '你採用 convenience sampling，存在 selection bias，外部效度不足。建議改用 stratified random sampling，並報告信賴區間。']],
    ask: '它回了一大段，你看不懂。按哪一個？',
    miss: '你現在卡住的是：它說的話，你看不懂。',
    no: { 'in-your-own-words': '它會說一遍「你要什麼」。可是你看不懂的，是它剛剛說的那段話。', reframe: '它會教你更多詞。你現在的麻煩，正好是詞太多了。' },
    reply: '你只問了自己班上的同學，所以結果只能代表你們班，不能說是「全校學生」。兩個辦法：多問幾個別的班，或是把題目改成「我們班」。',
  },
  {
    answer: 'in-your-own-words',
    chat: [['me', '小組報告下週要交，幫我寫信提醒大家交自己的部分。上次有人說沒看到。'], ['ai', '沒問題！我現在就開始寫。']],
    ask: '它答應得好快。你怕它聽錯了。按哪一個？',
    miss: '你現在要的是：開始之前，先知道它有沒有聽懂。',
    no: { bro: '它會把「沒問題！我現在就開始寫」重說一遍。你還是不知道它有沒有聽懂。', sharpen: '它會把願望問深。願望可以等一下再改，先確認它聽懂了。' },
    reply: '我的理解是：你要每個組員都知道哪天要交什麼。你真正想解決的，是上次有人沒看到。所以不是寫完就好，還要請大家看到就回一聲。這樣對嗎？',
  },
  {
    answer: 'reframe',
    chat: [['me', '我想要那種……客人等咖啡的時候，不會覺得等很久。時間其實沒變，就是感覺變快了。你懂嗎？'], ['ai', '您是想要改善服務品質嗎？']],
    ask: '你知道自己要什麼，可是找不到對的說法。按哪一個？',
    miss: '你現在缺的是一個詞：內行人怎麼說這件事？',
    no: { sharpen: '它很接近，也會幫你重寫願望。不過你要先說得出自己在做什麼，它才有東西可以問深。', 'in-your-own-words': '它會照你剛剛說的再講一遍。你說得模糊，它講回來也是模糊的。' },
    reply: '你說的叫「體感延遲」：感覺等了多久，和實際等了多久，是兩回事。你的願望可以這樣說：「出餐時間不變，降低客人的體感延遲。」',
    foot: '示範只列一個詞。真的按下去，它會給 8 到 12 個。',
  },
  {
    answer: 'sharpen',
    chat: [['draft', '幫我看一下上個月的銷售。']],
    ask: '這句還沒送出去。你覺得太淺，又不知道還能要求什麼。按哪一個？',
    miss: '你現在要的是：把這個願望變得更深。',
    no: { reframe: '它會教你內行的詞，也很有用。不過「銷售」這個詞你已經會說了，缺的是還能往下問什麼。', 'in-your-own-words': '它會說：你想知道上個月的銷售。沒有錯，也沒有比較深。' },
    reply: '改寫後的願望：「從上個月的每一張訂單，找出最常一起賣的三組。總金額要和收銀機日結一樣，兩個數字都列給我看。」',
  },
  {
    answer: 'show-me-your-work',
    chat: [['me', '幫我把社團三年的收支整理乾淨。我先去上課，晚上回來看。'], ['ai', '好的，我會處理。']],
    ask: '它要自己做一整個下午。晚上你想知道，它中間決定了哪些事。按哪一個？',
    miss: '你現在要的是：人不在旁邊，事後也查得到它做了什麼。',
    no: { bro: '它會把「好的，我會處理」重說一遍。你晚上回來，還是不知道下午發生了什麼。', 'in-your-own-words': '開始之前先確認，這很好。不過你現在擔心的，是它開始之後。' },
    table: [['標出 12 筆重複的，沒有刪', '你沒說可以刪', '「重複」工作表', '等你決定']],
    reply: '這是我下午的紀錄，其中這一行需要你親自看。',
  },
  {
    answer: 'poteto-help',
    chat: [['me', '我裝好 pstack 了。剛剛改了社團網站上的活動日期，想確認沒有弄壞別的地方。']],
    ask: '裡面有 60 個按鈕，你不知道該按哪一個。那就先按……',
    miss: '你現在還不知道該用哪個按鈕。先找一個可以問路的。',
    no: {},
    reply: '用 /blast-radius，它專門找一個小改動會不會弄壞別的地方。你可以這樣說：「/blast-radius 我改了首頁的活動日期，還有哪裡會受影響？」',
  },
];

// 對話框的樣式（twice.js 也用）
export const CHAT_CSS = `
.pc-chat { display: grid; gap: .55rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .8rem .8rem .9rem; }
.pc-b { max-width: 34rem; line-height: 1.7; padding: .5rem .8rem; border: 1px solid var(--ac-border); background: var(--ac-bg-elev); border-radius: 4px var(--ac-radius) var(--ac-radius) var(--ac-radius); justify-self: start; min-width: 0; overflow-wrap: anywhere; }
.pc-b small { display: block; font-size: .8rem; font-weight: 600; color: var(--ac-fg-muted); }
.pc-b.is-me { justify-self: end; margin-left: 1.5rem; background: var(--ac-accent-soft); border-color: var(--ac-accent); border-radius: var(--ac-radius) 4px var(--ac-radius) var(--ac-radius); }
.pc-b.is-draft { border-style: dashed; background: transparent; }
.pc-b.is-key { font-family: var(--ac-font-mono); font-weight: 700; }
.pc-b.is-new { border-color: var(--ac-ok); box-shadow: inset 3px 0 0 var(--ac-ok); }
`;

const CSS = `
.pc { display: grid; gap: .8rem; }
.pc p, .pc h4 { margin: 0; }
.pc-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem .8rem; }
.pc-count { font-size: .85rem; color: var(--ac-fg-muted); }
.pc-b:focus, .pc-ask:focus { outline: none; }
.pc [data-stop] { scroll-margin: 5rem 0 1rem; }
.pc-foot { font-size: .85rem; color: var(--ac-fg-muted); }
.pc-log { margin: .4rem 0 .2rem; display: grid; gap: .45rem; padding: 0; list-style: none; }
.pc-log li { margin: 0; border-top: 1px solid var(--ac-border); padding-top: .4rem; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .1rem .8rem; font-size: .92rem; }
@container (max-width: 480px) { .pc-log li { grid-template-columns: minmax(0, 1fr); } }
.pc-log li > b { grid-column: 1 / -1; }
.pc-log li > span { min-width: 0; }
.pc-log li > span i { font-style: normal; color: var(--ac-fg-muted); }
.pc-ask { font-size: 1.05rem; font-weight: 700; line-height: 1.6; }
.pc-pad { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem; }
@container (min-width: 600px) { .pc-pad { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.pc-key { min-height: 62px; display: grid; gap: .1rem; align-content: center; text-align: left; padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-bottom-width: 3px; border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); color: var(--ac-fg); font: inherit; cursor: pointer; min-width: 0; }
.pc-key b { font-size: 1rem; line-height: 1.4; }
.pc-key code { font-family: var(--ac-font-mono); font-size: .8rem; line-height: 1.35; color: var(--ac-accent); background: none; border: 0; padding: 0; overflow-wrap: anywhere; }
.pc-key:hover:not(:disabled) { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.pc-key:active:not(:disabled) { transform: translateY(2px); border-bottom-width: 1px; margin-bottom: 2px; }
.pc-key:focus-visible, .pc-row > button:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.pc-key:disabled { cursor: default; border-style: dashed; border-bottom-width: 1px; background: transparent; color: var(--ac-fg-muted); }
.pc-key:disabled code { color: inherit; }
.pc .ac-wnote { margin: 0; }
.pc-paper { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); background: var(--ac-bg-elev); padding: .85rem .95rem; display: grid; gap: .6rem; transform-origin: top center; }
.pc-paper.is-in { animation: pc-in .34s var(--ac-ease); }
@keyframes pc-in { from { transform: perspective(900px) rotateX(-70deg); opacity: .2; } }
@media (prefers-reduced-motion: reduce) { .pc-paper.is-in { animation: none; } .pc-key:active:not(:disabled) { transform: none; } }
.pc-paper h5 { margin: 0; font-size: .85rem; line-height: 1.5; font-weight: 600; color: var(--ac-fg-muted); }
.pc-paper h5 code { font-size: .95rem; font-weight: 700; color: var(--ac-accent); background: none; border: 0; padding: 0; }
.pc-en { font-size: 1.05rem; line-height: 1.65; font-family: var(--ac-font-serif); border-left: 3px solid var(--ac-accent); padding-left: .75rem; }
.pc-zh { line-height: 1.7; }
.pc-say { border: 1px solid var(--ac-ok); border-radius: var(--ac-radius-sm); background: var(--ac-ok-soft); padding: .6rem .75rem; display: grid; gap: .5rem; }
.pc-say h5 { color: var(--ac-ok); }
.pc-say p { white-space: pre-wrap; line-height: 1.7; overflow-wrap: anywhere; }
.pc-say .ac-btn { justify-self: start; min-height: 44px; }
.pc-back { font-size: .9rem; line-height: 1.65; color: var(--ac-fg-muted); }
.pc-go { display: flex; flex-wrap: wrap; gap: .5rem; justify-content: space-between; }
.pc-go .ac-btn { min-height: 44px; white-space: normal; }
.pc-done { font-weight: 600; line-height: 1.6; }
.pc-paper.is-short { border-color: var(--ac-ok); background: var(--ac-ok-soft); gap: .35rem; padding: .65rem .85rem; }
.pc-paper.is-short p { line-height: 1.7; }
.pc-list { margin: 0; padding: 0; list-style: none; display: grid; gap: .5rem; }
.pc-list > li { margin: 0; display: grid; gap: .5rem; }
.pc-row > button { width: 100%; min-height: 56px; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .1rem .6rem; align-items: center; text-align: left; padding: .55rem .8rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); color: var(--ac-fg); font: inherit; cursor: pointer; }
.pc-row > button:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.pc-row b { font-size: 1rem; }
.pc-row code { font-family: var(--ac-font-mono); font-size: .82rem; color: var(--ac-accent); background: none; border: 0; padding: 0; margin-left: .45rem; overflow-wrap: anywhere; }
.pc-row small { grid-column: 1; font-size: .88rem; line-height: 1.5; color: var(--ac-fg-muted); }
.pc-row i { grid-row: 1 / span 2; grid-column: 2; color: var(--ac-fg-muted); transition: transform .15s var(--ac-ease); }
.pc-row > button[aria-expanded="true"] i { transform: rotate(90deg); }
.pc-end { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .4rem .8rem; font-size: .82rem; color: var(--ac-fg-muted); }
.pc-end .ac-btn { min-height: 44px; }
.pc .ac-choice__btn { min-height: 44px; }
`;

// 有文字的複製按鈕（make-skill.js 也用）：按下後 1.6 秒內顯示「已複製」。
export function copyTextButton(ctx, getText, label, { primary = false } = {}) {
  const { h, copyText } = ctx.lib;
  const text = h('span', { 'aria-live': 'polite' }, label);
  const btn = h('button', { type: 'button', class: `ac-btn${primary ? ' ac-btn--primary' : ''}` }, text);
  let timer;
  btn.addEventListener('click', async () => {
    const ok = await copyText(getText());
    text.textContent = ok ? '已複製 ✓' : '複製失敗，請手動選取';
    btn.focus({ preventScroll: true });
    clearTimeout(timer);
    timer = setTimeout(() => { text.textContent = btn.dataset.label || label; }, 1600);
  });
  ctx.signal.addEventListener('abort', () => clearTimeout(timer));
  /** 換按鈕文字（例如切換工具時） */
  btn.setLabel = (t) => { btn.dataset.label = t; clearTimeout(timer); text.textContent = t; };
  return btn;
}

export function mount(el, ctx) {
  const { h, note, choiceGroup, icons } = ctx.lib;
  ctx.css(CHAT_CSS);
  ctx.css(CSS);
  const byId = Object.fromEntries(BUTTONS.map((b) => [b.id, b]));
  const N = SCENES.length;
  // at 現在第幾個狀況；done 按對過的狀況
  const store = ctx.persist('cards', {
    default: { view: 'play', at: 0, done: [] },
    validate: (v) => ['play', 'all'].includes(v?.view) && Number.isInteger(v.at) && v.at >= 0 && v.at < N && Array.isArray(v.done) && v.done.every((i) => Number.isInteger(i) && i >= 0 && i < N),
  });
  const st = () => store.get();
  const tried = new Set(); // 這個狀況按錯過的按鈕
  const opened = new Set(); // 「一次看」裡展開的按鈕

  const view = choiceGroup([{ id: 'play', label: '遇到狀況，選按鈕' }, { id: 'all', label: '六個一次看' }], {
    label: '看的方式', value: st().view, variant: 'seg', onChange: (id) => { st().view = id; store.save(); render(); },
  });
  const count = h('span', { class: 'pc-count' });
  const body = h('div', { class: 'pc' });
  const restart = h('button', { type: 'button', class: 'ac-btn', onclick: () => {
    store.reset(); tried.clear(); opened.clear(); view.set('play'); render(); stopAt(body.querySelector('.pc-ask'));
  } }, '重來');
  el.append(h('div', { class: 'pc' },
    h('div', { class: 'pc-top' }, view.el, count),
    body,
    h('div', { class: 'pc-end' }, h('span', {}, '對話是寫好的示範，不是真的 AI 在回答。'), restart)));

  /** 把焦點和畫面帶到剛出現的那一塊 */
  function stopAt(node) {
    if (!node) return;
    node.focus({ preventScroll: true });
    node.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }
  const bubble = (who, content, cls = '') => h('div', { class: `pc-b ${cls}`, 'data-stop': '' },
    h('small', {}, { me: '你', ai: 'AI', draft: '你打好了，還沒送出' }[who]), content);

  /** 玩的時候：只給可以貼的那一段。英文原文和完整版在「六個一次看」 */
  const shortOf = (b) => b.brief || b.prompt;
  const strip = (b, animate) => h('div', { class: `pc-paper is-short${animate ? ' is-in' : ''}`, role: 'group', 'aria-label': `/${b.id} 裡面寫的話` },
    h('h5', {}, '翻開 ', h('code', {}, `/${b.id}`), `　${b.brief ? '中文短版，可以直接貼' : b.kind}`), h('p', {}, shortOf(b)));

  /** 一次看的時候：原文、白話、可以貼的中文版 */
  function paper(b, { animate = false } = {}) {
    return h('div', { class: `pc-paper${animate ? ' is-in' : ''}`, role: 'group', 'aria-label': `/${b.id} 裡面寫的話` },
      h('h5', {}, h('code', {}, `/${b.id}`), `　${b.size}`),
      h('p', { class: 'pc-en', lang: 'en' }, b.orig),
      b.zh ? h('p', { class: 'pc-zh' }, b.zh) : null,
      h('div', { class: 'pc-say' }, h('h5', {}, `${b.kind}：`), h('p', {}, b.prompt), copyTextButton(ctx, () => b.prompt, '複製這段話')),
      h('p', { class: 'pc-back' }, b.back.map(([t, href]) => (href ? h('a', { href }, t) : t)), ' ',
        h('a', { href: `${SRC}${b.id}/SKILL.md`, target: '_blank', rel: 'noopener' }, '看完整原文（英文）')));
  }

  function render(fresh = '') {
    const s = st();
    const core = s.done.filter((i) => i < CORE).length;
    count.textContent = s.view === 'all' ? '' : `必做 ${core}／${CORE}${core === CORE || s.at >= CORE ? `．選做 ${s.done.length - core}／${N - CORE}` : ''}`;
    restart.hidden = !s.done.length && !s.at;
    if (s.view === 'all') renderAll(); else renderPlay(fresh);
  }

  function renderPlay(fresh) {
    const s = st();
    const sc = SCENES[s.at];
    const b = byId[sc.answer];
    const done = s.done.includes(s.at);
    const chat = h('div', { class: 'pc-chat' }, sc.chat.map(([who, t]) => bubble(who, t, who === 'ai' ? '' : `is-me${who === 'draft' ? ' is-draft' : ''}`)));
    const ask = h('p', { class: 'pc-ask', tabindex: '-1', 'data-stop': '' }, `${s.at < CORE ? '狀況' : '選做'} ${s.at < CORE ? s.at + 1 : s.at - CORE + 1}／${s.at < CORE ? CORE : N - CORE}：${sc.ask}`);
    if (!done) {
      const fb = note({ tone: 'info' });
      const pad = h('div', { class: 'pc-pad', role: 'group', 'aria-label': '選一個按鈕按下去' }, BUTTONS.map((x) => {
        const key = h('button', { type: 'button', class: 'pc-key', disabled: tried.has(x.id), onclick: () => press(x, key, fb) }, h('b', {}, x.label), h('code', {}, `/${x.id}`));
        return key;
      }));
      body.replaceChildren(chat, ask, pad, fb);
      return;
    }
    // 按對了：對話往下走，按鈕也翻開給你看
    const answer = bubble('ai', sc.table ? h('div', {}, sc.reply, h('ul', { class: 'pc-log' }, sc.table.map(([what, why, where, res]) => h('li', {},
      h('b', {}, what), h('span', {}, h('i', {}, '為什麼　'), why), h('span', {}, h('i', {}, '結果　'), res), h('span', {}, h('i', {}, '證據　'), where))))) : sc.reply, 'is-new');
    answer.tabIndex = -1;
    chat.append(bubble('me', `/${b.id}`, 'is-me is-key'), answer);
    if (sc.foot) chat.append(h('p', { class: 'pc-foot' }, sc.foot));
    const left = (from, to) => SCENES.findIndex((_, i) => i >= from && i < to && !s.done.includes(i));
    const coreLeft = left(0, CORE);
    const moreLeft = left(CORE, N);
    const to = (i, label, primary = true) => h('button', { type: 'button', class: `ac-btn${primary ? ' ac-btn--primary' : ''} pc-next`, onclick: () => {
      if (i < 0) { s.view = 'all'; view.set('all'); } else s.at = i;
      tried.clear(); store.save(); render(); stopAt(body.querySelector('.pc-ask'));
    } }, label);
    const next = coreLeft >= 0 ? to(coreLeft, '下一個狀況 →') : moreLeft >= 0 ? to(moreLeft, s.at < CORE ? '再玩三個（選做）→' : '下一個（選做）→', s.at >= CORE) : to(-1, '六個按鈕一次看 →');
    body.replaceChildren(chat, strip(b, fresh === 'right'),
      coreLeft < 0 && s.at < CORE ? h('p', { class: 'pc-done' }, '必做的三個都按對了，可以往下讀。') : '', h('div', { class: 'pc-go' }, copyTextButton(ctx, () => shortOf(b), '複製這段話'), next));
    if (fresh === 'right') stopAt(answer);
  }

  function press(x, key, fb) {
    const s = st();
    const sc = SCENES[s.at];
    if (x.id === sc.answer) {
      s.done = [...s.done, s.at]; store.save(); tried.clear();
      render('right');
      return;
    }
    tried.add(x.id);
    const keys = [...body.querySelectorAll('.pc-key')];
    key.disabled = true;
    (keys.slice(keys.indexOf(key)).find((k) => !k.disabled) || keys.find((k) => !k.disabled))?.focus({ preventScroll: true });
    fb.say(h('span', {}, h('strong', {}, `不是「${x.label}」。`), sc.no[x.id] || `它會${x.does}。${sc.miss}`), 'warn');
    fb.dataset.stop = '';
    fb.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  function renderAll() {
    const s = st();
    const list = h('ul', { class: 'pc-list' }, BUTTONS.map((b) => {
      const btn = h('button', { type: 'button', 'aria-expanded': String(opened.has(b.id)), onclick: () => {
        if (opened.has(b.id)) { opened.delete(b.id); li.querySelector('.pc-paper').remove(); } else { opened.add(b.id); li.append(paper(b, { animate: true })); }
        btn.setAttribute('aria-expanded', String(opened.has(b.id)));
      } }, h('span', {}, h('b', {}, b.label), ' ', h('code', {}, `/${b.id}`)), h('small', {}, b.when), h('i', { 'aria-hidden': 'true', html: icons.chevronRight }));
      const li = h('li', {}, h('div', { class: 'pc-row' }, btn), opened.has(b.id) ? paper(b) : null);
      return li;
    }));
    const msg = s.done.length === N
      ? '六個都按對了。最短的只有一句，最長的有好幾頁，打開來都是寫給 AI 看的要求。'
      : '按一個按鈕，翻開看它寫了什麼。每個都附可以直接貼的中文版。';
    body.replaceChildren(h('p', { tabindex: '-1', 'data-stop': '', class: 'pc-ask' }, msg), list);
  }

  render();
}
