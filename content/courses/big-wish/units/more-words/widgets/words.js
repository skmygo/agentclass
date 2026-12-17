// 換一個詞試試：看一句卡住的話，從三個詞裡挑一個放進去，看整句變成什麼、AI 又怎麼回。
// 三個必學（完成的樣子、邊界情況、反例）。五個選學收在「想多學五個詞」裡，按了才出現；全部玩完有一張加分卡（變異測試）。
// 對話是寫好的示範，不是實跑紀錄。進度記在讀者瀏覽器（ctx.persist）。

const CSS = `
.wd { display: grid; gap: .75rem; }
.wd h4, .wd h5, .wd p { margin: 0; }
.wd-count { font-size: .9rem; color: var(--ac-fg-muted); }
.wd-card { scroll-margin-top: 4.5rem; display: grid; gap: .7rem; }
.wd-chat { display: grid; gap: .5rem; }
.wd-b { max-width: 34rem; padding: .5rem .8rem; border: 1px solid var(--ac-border); border-radius: 4px var(--ac-radius) var(--ac-radius) var(--ac-radius); background: var(--ac-surface); justify-self: start; line-height: 1.7; min-width: 0; overflow-wrap: anywhere; }
.wd-b small { display: block; font-size: .8rem; font-weight: 600; color: var(--ac-fg-muted); }
.wd-b.is-me { justify-self: end; margin-left: 1.5rem; background: var(--ac-accent-soft); border-color: var(--ac-accent); border-radius: var(--ac-radius) 4px var(--ac-radius) var(--ac-radius); }
.wd-b.is-new { border-color: var(--ac-ok); box-shadow: inset 3px 0 0 var(--ac-ok); }
.wd-b strong { background: linear-gradient(transparent 62%, color-mix(in srgb, var(--ac-ok) 32%, transparent) 62%); }
.wd-ask { font-size: 1.05rem; font-weight: 700; line-height: 1.6; }
.wd-ask:focus, .wd-got:focus, .wd-end:focus { outline: none; }
.wd-opts { display: grid; gap: .5rem; }
@container (min-width: 600px) { .wd-opts { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.wd-opt { min-height: 56px; display: grid; gap: .1rem; align-content: center; padding: .5rem .8rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); color: var(--ac-fg); font: inherit; text-align: left; cursor: pointer; }
.wd-opt b { line-height: 1.45; }
.wd-opt span { font-size: .9rem; line-height: 1.5; color: var(--ac-fg-muted); }
.wd-opt:hover:not(:disabled) { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.wd-opt:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.wd-opt:disabled { cursor: default; border-style: dashed; background: transparent; color: var(--ac-fg-muted); }
.wd .ac-wnote { margin: 0; }
.wd-try { display: grid; gap: .5rem; }
.wd-got { border: 1px solid var(--ac-ok); border-radius: var(--ac-radius); background: var(--ac-ok-soft); padding: .7rem .8rem; display: grid; grid-template-columns: 88px minmax(0, 1fr); gap: .6rem .8rem; align-items: center; scroll-margin-top: 4.5rem; }
.wd-pic { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); padding: .3rem; }
.wd-pic svg { display: block; width: 100%; height: auto; }
.wd-got h5 { font-size: 1.1rem; line-height: 1.4; color: var(--ac-fg); }
.wd-got small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.wd-got p { line-height: 1.65; }
.wd-nav { display: flex; flex-wrap: wrap; gap: .5rem; justify-content: space-between; }
.wd-nav .ac-btn { min-height: 44px; white-space: normal; }
.wd-nav .ac-btn--primary { flex: 1 1 12rem; }
.wd-end { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .8rem .9rem; display: grid; gap: .6rem; scroll-margin-top: 4.5rem; line-height: 1.7; }
.wd-ok { margin: 0; padding: 0; list-style: none; display: grid; gap: .35rem; }
.wd-ok li { margin: 0; display: grid; grid-template-columns: 1.2rem minmax(0, 1fr); gap: .1rem .4rem; line-height: 1.55; }
.wd-ok li > span { grid-column: 2; font-size: .9rem; color: var(--ac-fg-muted); }
.wd-ok i { font-style: normal; font-weight: 700; color: var(--ac-ok); }
@container (min-width: 600px) { .wd-ok li { grid-template-columns: 1.2rem 6rem minmax(0, 1fr); align-items: baseline; } .wd-ok li > span { grid-column: 3; } }
.wd-opts[hidden] { display: none; }
.wd-bonus { border: 1px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); padding: .7rem .8rem; display: grid; gap: .4rem; line-height: 1.7; }
.wd-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .4rem .8rem; font-size: .82rem; color: var(--ac-fg-muted); }
.wd-foot .ac-btn { min-height: 44px; }
.wd-in { animation: wd-in .28s var(--ac-ease); }
@keyframes wd-in { from { opacity: 0; transform: translateY(6px); } }
@media (prefers-reduced-motion: reduce) { .wd-in { animation: none; } }
.wd-ln { stroke: var(--ac-fg-subtle); stroke-width: 2; fill: none; stroke-linecap: round; stroke-linejoin: round; }
.wd-bar { fill: var(--ac-border-strong); }
.wd-acc { fill: var(--ac-accent); }
.wd-acc-ln { stroke: var(--ac-accent); stroke-width: 2.4; fill: none; stroke-linecap: round; stroke-linejoin: round; }
.wd-okc { fill: var(--ac-ok); }
.wd-badc { fill: var(--ac-danger); }
.wd-sym { stroke: var(--ac-bg-elev); stroke-width: 2.4; fill: none; stroke-linecap: round; stroke-linejoin: round; }
.wd-off { fill: none; stroke: var(--ac-fg-subtle); stroke-width: 1.8; stroke-dasharray: 3 3; }
`;

const HERS = '出自 Lauren Tan 的詞表';
const OURS = '本課補充';

// me／ai 第一次的對話；stuck 你卡在哪裡；options 三個詞；say 放進這個詞的整句；got AI 這次的回覆
// miss 放進別的詞：say 整句變成什麼、ai 它怎麼回、why 為什麼還是不對
export const WORDS = [
  {
    id: 'done', core: true, word: '完成的樣子', en: 'definition of done',
    short: '看得到、數得出來的完成條件', plain: '寫驗收那一格的寫法：做完時看得到、數得出來的結果。',
    me: '幫我把小組的會議紀錄整理好。', ai: '整理好了！（三段很順的文章）',
    stuck: '誰要做什麼、哪天交，還是看不出來。', options: ['edge', 'done', 'counter'],
    say: '整理這份小組會議紀錄。**完成的樣子**：每一件待辦都有負責人和期限；紀錄裡沒寫的就標「未定」，不要自己猜。',
    got: '一共 6 件待辦，4 件有負責人和期限。「封面」和「列印」標了未定，要再問組員。',
    miss: {
      edge: { say: '整理這份會議紀錄，想想邊界情況。', ai: '我列了 5 種意外：有人缺席、錄音檔壞掉……', why: '它跑去想少見的意外，待辦還是沒有。' },
      counter: { say: '整理這份會議紀錄，給我一個反例。', ai: '你想推翻哪一句話？', why: '反例是拿來推翻一個說法的。這裡沒有人在下結論。' },
    },
  },
  {
    id: 'edge', core: true, word: '邊界情況', en: 'edge case',
    short: '少見、一遇到就出錯的情況', plain: '平常很少遇到、一遇到就容易出錯的情況。就是前面說的「刁鑽題」，這是它的正式名稱。',
    me: '幫我看這張團購表單有沒有問題。', ai: '看起來很完整！',
    stuck: '你擔心有人亂填，它連提都沒提。', options: ['counter', 'done', 'edge'],
    say: '看這張團購表單，專門想**邊界情況**：有人沒填、填 0 份、同一個人填兩次、截止後才填。每一種會發生什麼事？',
    got: '填兩次的人會算成兩份。加一句「以最後一次為準」，再多一欄電話就對得出來。',
    miss: {
      counter: { say: '看這張表單，給我一個反例。', ai: '有人填了兩次，份數就多算了。', why: '很接近。不過反例找到一個就停了，你要的是把少見的情況一次想完。' },
      done: { say: '看這張表單。完成的樣子：沒有問題。', ai: '已確認，沒有問題。', why: '「沒有問題」看不到也數不出來，它還是一句話就過關。' },
    },
  },
  {
    id: 'counter', core: true, word: '反例', en: 'counterexample',
    short: '推翻一個說法的實際例子', plain: '一個讓說法站不住腳的實際例子。找到一個就夠了。',
    me: '我們小組說好每個人分數都一樣，這樣公平嗎？', ai: '很公平！大家一起努力，也能培養團隊精神。',
    stuck: '它順著你說好話，你還是不放心。', options: ['counter', 'edge', 'done'],
    say: '我們小組說好每個人分數都一樣。不要說公不公平，直接給我**反例**：每個人都照這個規則做，結果卻很不公平的實際情況。',
    got: '一個人做了八成，一個人只交封面，兩個人都拿 85 分。規則都遵守了，還是不公平。',
    miss: {
      edge: { say: '每個人分數都一樣，想想邊界情況。', ai: '有人中途退選，分數要怎麼算？', why: '這也有用，不過它在想少見的意外。你想知道的是：這個規則本身站不站得住。' },
      done: { say: '幫我們訂評分規則。完成的樣子：公平。', ai: '完成！這是一份公平的規則。', why: '「公平」數不出來，它說有就有。' },
    },
  },
  {
    id: 'progressive', word: '漸進式揭露', en: 'progressive disclosure', from: HERS,
    short: '先給重點，細節想看再打開', plain: '先給最重要的，細節收起來，想看的人再打開。',
    me: '幫我介紹東京五天怎麼玩，講清楚一點。', ai: '第一天 8:00 從飯店出發，8:40 抵達……（下面還有 40 行）',
    stuck: '太長了，重點要自己找。', options: ['refactor', 'progressive', 'graceful'],
    say: '用**漸進式揭露**的方式介紹東京五天怎麼玩：先給我五行，一天一行。我說想看哪一天，你再展開那一天。',
    got: '五天五行排好了。想看哪一天？',
    miss: {
      refactor: { say: '把這份介紹重構一次。', ai: '順序排得更好了。（還是 40 行）', why: '重構只換排法，一個字都不會少。' },
      graceful: { say: '這份介紹要能優雅降級。', ai: '每一站都加了下雨備案。（變成 60 行）', why: '備案很好，可是更長了。' },
    },
  },
  {
    id: 'latency', word: '體感延遲', en: 'perceived latency', from: HERS,
    short: '感覺等了多久', plain: '感覺等了多久。它和實際等了多久，是兩回事。',
    me: '園遊會的攤位，大家一直抱怨等太久，怎麼辦？', ai: '多請兩個人，再多買一台機器。',
    stuck: '人手和機器都不能再加了。', options: ['latency', 'graceful', 'progressive'],
    say: '人手和機器都不能再加了。請改善**體感延遲**：實際等的時間不變，怎麼讓排隊的人覺得沒等那麼久？給我 5 個今天就能做的方法。',
    got: '第 1 個：先發號碼牌，寫上「前面還有幾組」。知道要等多久，就沒那麼難等。',
    miss: {
      graceful: { say: '攤位要能優雅降級。', ai: '機器壞掉的話，改賣冷飲。', why: '那是東西壞掉的時候用的。現在機器好好的，只是大家覺得久。' },
      progressive: { say: '菜單改成漸進式揭露。', ai: '先只列 3 樣，其他問了再說。', why: '菜單變短了，排隊的人還是覺得久。' },
    },
  },
  {
    id: 'graceful', word: '優雅降級', en: 'graceful degradation', from: HERS,
    short: '壞掉一部分，其他照樣能用', plain: '壞掉一部分的時候，其他部分照樣能用，不會整個停擺。',
    me: '幫我排週六戶外市集的流程。', ai: '排好了：14:00 開場，14:30 表演……',
    stuck: '流程很漂亮，可是一下雨就整張作廢。', options: ['done', 'regression', 'graceful'],
    say: '幫我排週六戶外市集的流程，而且要能**優雅降級**：下雨、有攤位沒來、麥克風壞掉，各自怎麼改，活動都還走得完。',
    got: '下雨：表演移到走廊，攤位減成 6 個，15:00 照常抽獎。另外兩種也排好了。',
    miss: {
      done: { say: '排市集流程。完成的樣子：從頭到尾都有事做。', ai: '14:00 到 17:00 都排滿了。', why: '晴天的流程是完整的。下雨還是整張作廢。' },
      regression: { say: '排市集流程，檢查有沒有回歸。', ai: '這是第一版，還沒有改好過的東西可以查。', why: '回歸要有舊的版本才查得到。' },
    },
  },
  {
    id: 'refactor', word: '重構', en: 'refactor', from: OURS,
    short: '只整理內部，結果不變', plain: '只整理內部，做出來的結果完全不變。原本講的是程式，借來講文件也通。',
    me: '幫我把這份報告改好一點。', ai: '改好了，句子更順了！',
    stuck: '句子順了，你的結論也被它順手改掉了。', options: ['progressive', 'refactor', 'counter'],
    say: '把這份報告**重構**一次：只調整順序、標題和分段，意思完全不變。數字、引文、結論都不能動；你覺得該改的，另外列給我看。',
    got: '五段變成三段，標題重寫了。結論沒動。另外有 2 個地方建議你改，列在最後。',
    miss: {
      progressive: { say: '把報告改成漸進式揭露。', ai: '先給你三句摘要，想看哪段再說。', why: '你拿到一份摘要，報告本身還是沒整理。' },
      counter: { say: '給我這份報告的反例。', ai: '你的第二個論點，有一個說不通的例子……', why: '它在幫你挑毛病。你這次只想整理排法。' },
    },
  },
  {
    id: 'regression', word: '回歸', en: 'regression', from: OURS,
    short: '改好的問題又跑回來', plain: '以前改好的問題，又跑回來了。',
    me: '怎麼又錯了？上次不是改過了嗎！', ai: '抱歉！已經修正。',
    stuck: '這個改好了，前面改好的又壞掉一個。', options: ['edge', 'refactor', 'regression'],
    say: '先列出我前面要求過的所有修改。改完這一版，逐條檢查有沒有**回歸**（改好的又變回去），一條一條告訴我結果。',
    got: '你要求過 7 處修改。6 處還在，第 3 處變回去了，已經補改。',
    miss: {
      edge: { say: '再檢查一次邊界情況。', ai: '我找到 5 種少見的寫法可能出錯。', why: '它去找新的問題了。你要的是：改好的不要再變回去。' },
      refactor: { say: '把整份重構一次。', ai: '段落重新排好了。', why: '排得更整齊，那個錯還在。' },
    },
  },
];

// 有文字的複製按鈕：按下後 1.6 秒內顯示「已複製」，並保留鍵盤焦點（builder.js 也用）
export function copyTextButton(ctx, getText, label, { primary = false } = {}) {
  const { h, copyText } = ctx.lib;
  const text = h('span', { 'aria-live': 'polite' }, label);
  const btn = h('button', { type: 'button', class: `ac-btn${primary ? ' ac-btn--primary' : ''}` }, text);
  let timer;
  ctx.on(btn, 'click', async () => {
    const ok = await copyText(getText());
    text.textContent = ok ? '已複製 ✓' : '複製失敗，請手動選取';
    btn.focus({ preventScroll: true });
    clearTimeout(timer);
    timer = setTimeout(() => { text.textContent = label; }, 1600);
  });
  ctx.signal.addEventListener('abort', () => clearTimeout(timer));
  return btn;
}

// 每個詞的小圖（裝飾用，意思都在文字裡）
function picture(svg, id) {
  const root = svg('svg', { viewBox: '0 0 120 72', 'aria-hidden': 'true', focusable: 'false' });
  const tick = (x, y) => svg('path', { d: `M${x - 4} ${y}l3 3.4 5.4-6.4`, class: 'wd-sym' });
  const cross = (x, y) => svg('path', { d: `M${x - 3.6} ${y - 3.6}l7.2 7.2m0-7.2l-7.2 7.2`, class: 'wd-sym' });
  const good = (x, y, r = 9) => [svg('circle', { cx: x, cy: y, r, class: 'wd-okc' }), tick(x, y)];
  const bad = (x, y, r = 9) => [svg('circle', { cx: x, cy: y, r, class: 'wd-badc' }), cross(x, y)];
  const bar = (x, y, w, hgt = 6, cls = 'wd-bar') => svg('rect', { x, y, width: w, height: hgt, rx: Math.min(hgt / 2, 3), class: cls });
  const draw = {
    progressive: () => [
      svg('path', { d: 'M14 7l6 4-6 4z', class: 'wd-bar' }), bar(27, 8, 74),
      svg('path', { d: 'M13 25h8l-4 6z', class: 'wd-acc' }), bar(27, 25, 74, 6, 'wd-acc'), bar(35, 37, 62, 4), bar(35, 45, 46, 4),
      svg('path', { d: 'M14 57l6 4-6 4z', class: 'wd-bar' }), bar(27, 58, 74),
    ],
    latency: () => [
      svg('rect', { x: 10, y: 12, width: 100, height: 14, rx: 4, class: 'wd-off' }),
      ...[0, 1, 2, 3].map((i) => bar(10 + i * 25.6, 45, 23, 14, i < 3 ? 'wd-acc' : 'wd-bar')),
      svg('path', { d: 'M10 35.5h100M10 32v7M110 32v7', class: 'wd-ln' }),
    ],
    graceful: () => [
      svg('path', { d: 'M8 12Q60 24 112 12', class: 'wd-ln' }),
      ...[20, 47, 74, 101].flatMap((x, i) => [
        svg('path', { d: `M${x} ${i === 0 || i === 3 ? 14 : 17.5}V28`, class: 'wd-ln' }),
        svg('circle', { cx: x, cy: 38, r: 10, class: i === 2 ? 'wd-off' : 'wd-acc' }),
      ]),
      bar(28, 60, 64, 4),
    ],
    done: () => [
      svg('rect', { x: 28, y: 5, width: 64, height: 62, rx: 5, class: 'wd-ln' }),
      ...[18, 36, 54].flatMap((y) => [...good(41, y, 6.5), bar(53, y - 2.5, 30, 5)]),
    ],
    edge: () => [
      svg('path', { d: 'M14 36h92', class: 'wd-ln' }),
      ...[38, 49, 60, 71, 82].map((x) => svg('circle', { cx: x, cy: 36, r: 5, class: 'wd-bar' })),
      ...[14, 106].flatMap((x) => [svg('circle', { cx: x, cy: 36, r: 6, class: 'wd-badc' }), svg('circle', { cx: x, cy: 36, r: 11, class: 'wd-off' })]),
    ],
    counter: () => [...good(16, 36), ...good(38, 36), ...good(60, 36), ...bad(82, 36, 11), ...good(104, 36)],
    refactor: () => [
      ...[[8, 14, -14], [22, 30, 18], [6, 44, 9], [28, 52, -20], [26, 10, 24]].map(([x, y, r]) => svg('rect', { x, y, width: 16, height: 8, rx: 2, class: 'wd-bar', transform: `rotate(${r} ${x + 8} ${y + 4})` })),
      svg('path', { d: 'M54 36h14m-5-5l5 5-5 5', class: 'wd-acc-ln' }),
      ...[8, 20, 32, 44, 56].map((y) => bar(84, y, 24, 8, 'wd-acc')),
    ],
    regression: () => [
      ...bad(16, 44), ...good(60, 44), ...bad(104, 44),
      svg('path', { d: 'M30 44h14m-4-4l4 4-4 4M74 44h14m-4-4l4 4-4 4', class: 'wd-ln' }),
      svg('path', { d: 'M104 28C92 6 28 6 17 27m-1-8l1 8 7-4', class: 'wd-acc-ln' }),
    ],
  }[id];
  root.append(...(draw ? draw() : []));
  return root;
}

export function mount(el, ctx) {
  const { h, svg, inlineMd, inlineText, note } = ctx.lib;
  ctx.css(CSS);
  const byId = Object.fromEntries(WORDS.map((w) => [w.id, w]));
  const core = WORDS.filter((w) => w.core);
  const extra = WORDS.filter((w) => !w.core);

  // cur 正在玩哪個詞（null 是必學玩完、還沒挑選學）；done 放對過的詞；miss 每個詞放錯過哪些
  const store = ctx.persist('words', {
    version: 2,
    default: { cur: core[0].id, done: [], miss: {} },
    validate: (v) => Boolean(v && (v.cur === null || byId[v.cur]) && Array.isArray(v.done) && v.done.every((id) => byId[id])
      && v.miss && typeof v.miss === 'object' && Object.entries(v.miss).every(([id, a]) => byId[id] && Array.isArray(a) && a.every((x) => byId[id].miss[x]))),
  });
  const st = () => store.get();
  const isDone = (w) => st().done.includes(w.id);
  const left = (list) => list.filter((w) => !isDone(w));
  let more = extra.some(isDone);   // 選學的詞有沒有攤開；玩過任何一個，回來就直接攤開

  const count = h('p', { class: 'wd-count', 'aria-live': 'polite' });
  const body = h('div', { class: 'wd' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--ghost', onclick: () => { store.reset(); more = false; render(); stopAt(body.querySelector('.wd-ask')); } }, '全部重來');
  el.append(h('div', { class: 'wd' }, count, body,
    h('div', { class: 'wd-foot' }, h('span', {}, '對話是寫好的示範，不是真的 AI 在回答。'), reset)));

  /** 焦點移到剛出現的那一塊；沒露出來才捲動 */
  function stopAt(node) {
    if (!node) return;
    node.focus({ preventScroll: true });
    const { top, bottom } = node.getBoundingClientRect();
    if (top < 64 || bottom > innerHeight) node.scrollIntoView({ block: top < 64 || bottom - top > innerHeight - 160 ? 'start' : 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }
  const fadeIn = (node) => { if (!ctx.reducedMotion) node.classList.add('wd-in'); return node; };
  const bubble = (who, html, cls = '') => h('div', { class: `wd-b ${cls}` }, h('small', {}, who === 'me' ? '你' : 'AI'), h('span', { html: inlineMd(html) }));

  function pick(w, id) {
    const s = st();
    const right = id === w.id;
    if (right) s.done = [...s.done, id]; else s.miss = { ...s.miss, [w.id]: [...(s.miss[w.id] || []), id] };
    store.save();
    render(right ? 'right' : 'miss');
    stopAt(body.querySelector(right ? '.wd-got' : '.wd-try'));
  }

  function go(id) {
    st().cur = id;
    store.save();
    render();
    stopAt(body.querySelector(id ? '.wd-ask' : '.wd-end'));
  }

  function wordCard(w, fresh) {
    const missed = st().miss[w.id] || [];
    const card = h('div', { class: 'wd-card' }, h('div', { class: 'wd-chat' }, bubble('me', w.me, 'is-me'), bubble('ai', w.ai)));
    if (isDone(w)) {
      const next = w.core ? left(core)[0] : left(extra)[0];
      const got = h('div', { class: 'wd-got', tabindex: '-1' }, h('div', { class: 'wd-pic' }, picture(svg, w.id)),
        h('div', {}, h('h5', {}, w.word), h('small', {}, h('span', { lang: 'en' }, w.en), w.from ? `．${w.from}` : ''), h('p', {}, w.plain)));
      const chat = h('div', { class: 'wd-chat' }, bubble('me', w.say, 'is-me'), bubble('ai', w.got, 'is-new'));
      if (fresh === 'right') [got, chat].forEach(fadeIn);
      card.append(got, chat, h('div', { class: 'wd-nav' },
        copyTextButton(ctx, () => inlineText(w.say), '複製這一句'),
        h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => go(next?.id ?? null) }, next ? '下一句 →' : w.core ? '三個必學的都會了 →' : '五個選學也玩完了 →')));
      return card;
    }
    card.append(
      h('p', { class: 'wd-ask', tabindex: '-1' }, `${w.stuck}把哪個詞放進去？`),
      h('div', { class: 'wd-opts', role: 'group', 'aria-label': '選一個詞放進去' }, w.options.map((id) => h('button', { type: 'button', class: 'wd-opt', disabled: missed.includes(id), onclick: () => pick(w, id) },
        h('b', {}, byId[id].word), h('span', {}, byId[id].short)))));
    const last = missed.at(-1);
    if (last) {
      const m = w.miss[last];
      const why = note({ tone: 'warn', live: false });
      why.say(h('span', {}, h('strong', {}, '卡住的地方還在。'), m.why, '換一個詞試試。'));
      const tried = h('div', { class: 'wd-try', tabindex: '-1' }, bubble('me', m.say, 'is-me'), bubble('ai', m.ai), why);
      card.append(fresh === 'miss' ? fadeIn(tried) : tried);
    }
    return card;
  }

  /** 必學玩完：先說可以往下讀。選學的詞按了才列出來，每個詞都帶一句白話 */
  function ending() {
    const all = !left(extra).length;
    const after = el.closest('ac-widget')?.nextElementSibling;
    const down = after ? h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => { after.scrollIntoView({ block: 'start', behavior: ctx.reducedMotion ? 'auto' : 'smooth' }); } }, '往下讀 ↓') : null;
    const list = h('div', { class: 'wd-opts wd-more', id: ctx.lib.uid('wd'), role: 'group', 'aria-label': '選學的詞', hidden: !more },
      extra.map((w) => h('button', { type: 'button', class: 'wd-opt', onclick: () => go(w.id) },
        h('b', {}, `${isDone(w) ? '✓ ' : ''}${w.word}`), h('span', {}, w.short))));
    const toggle = h('button', { type: 'button', class: 'ac-btn ac-btn--ghost wd-toggle', 'aria-expanded': String(more), 'aria-controls': list.id, onclick: () => { more = !more; render(); body.querySelector('.wd-toggle').focus({ preventScroll: true }); } }, '想多學五個詞');
    return h('div', { class: 'wd-end', tabindex: '-1' },
      h('p', { html: all ? '<strong>八個都玩過了。</strong>想回頭看哪一個？' : '<strong>必學的三個會了，可以往下讀。</strong>' }),
      all ? null : h('ul', { class: 'wd-ok' }, core.map((w) => h('li', {}, h('i', { 'aria-hidden': 'true' }, '✓'), h('b', {}, w.word), h('span', {}, w.short)))),
      all ? null : h('div', { class: 'wd-nav' }, down, toggle),
      list,
      all ? h('div', { class: 'wd-bonus' },
        h('p', { html: '<strong>加分卡：變異測試</strong>（mutation testing）' }),
        h('p', {}, '先在名單裡偷改 3 個地方，再跟 AI 說：「這份名單有幾個地方被改壞了，全部找出來。」3 個沒有全找到，就先別相信它的檢查。')) : null,
      all ? h('div', { class: 'wd-nav' }, down) : null);
  }

  function render(fresh = '') {
    const s = st();
    const w = byId[s.cur];
    const coreDone = !left(core).length;
    if (w && !w.core) more = true;
    count.textContent = `必學 ${core.length - left(core).length}／${core.length}${coreDone && more ? `．選學 ${extra.length - left(extra).length}／${extra.length}` : ''}`;
    body.replaceChildren(...[w ? wordCard(w, fresh) : ending(),
      w && !w.core ? h('div', { class: 'wd-nav' }, h('button', { type: 'button', class: 'ac-btn ac-btn--ghost', onclick: () => go(null) }, '← 回到選學的詞')) : null].filter(Boolean));
    reset.hidden = !s.done.length && !Object.keys(s.miss).length;
  }

  render();
}
