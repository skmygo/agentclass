// 詞彙卡：8 個詞，每張卡三面——白話解釋、沒有這個詞時會怎麼說、有了之後可以怎麼說。
// 每個詞各有兩組例子（生活與工作／做網站、寫程式），用上方的切換鈕換。
// 看完可以「考考自己」：給情境，選該用哪個詞；考完出現加分卡（變異測試）。
// 例子是為了說明寫的，不是實驗紀錄。進度記在讀者瀏覽器（ctx.persist）。

const CSS = `
.wd { display: grid; gap: .75rem; }
.wd h4, .wd p { margin: 0; }
.wd-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem .8rem; }
.wd-chips { gap: .45rem .35rem; }
.wd-chips .ac-choice__btn { position: relative; padding: .3rem .65rem; }
.wd-chips .ac-choice__btn.is-seen::after { content: "✓"; position: absolute; top: -5px; right: -3px; width: 16px; height: 16px; border-radius: 50%;
  display: grid; place-items: center; background: var(--ac-ok); color: var(--ac-bg-elev); font-size: 11px; font-weight: 700; line-height: 1; box-shadow: 0 0 0 2px var(--ac-bg-elev); }
.wd-card, .wd-quiz { scroll-margin-top: 4.5rem; }
.wd-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .85rem .9rem; display: grid; gap: .7rem; }
.wd-head { display: grid; grid-template-columns: 104px minmax(0, 1fr); gap: .9rem; align-items: center; }
.wd-pic { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); padding: .3rem; }
.wd-pic svg { display: block; width: 100%; height: auto; }
.wd-word { font-size: 1.25rem; line-height: 1.35; color: var(--ac-fg); }
.wd-en { font-size: .85rem; line-height: 1.55; color: var(--ac-fg-muted); }
.wd-plain { font-size: 1rem; line-height: 1.7; }
.wd-track { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem .6rem; font-size: .85rem; color: var(--ac-fg-muted); }
.wd-cols { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: .65rem; }
@container (max-width: 560px) { .wd-cols { grid-template-columns: minmax(0, 1fr); } }
@container (max-width: 420px) { .wd-head { grid-template-columns: 88px minmax(0, 1fr); gap: .7rem; } .wd-card { padding: .7rem .65rem; } }
.wd-side { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); padding: .65rem .75rem; display: grid; gap: .45rem; align-content: start; min-width: 0; }
.wd-side h5 { margin: 0; font-size: .85rem; line-height: 1.5; font-weight: 600; color: var(--ac-fg-muted); }
.wd-side.is-strong { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.wd-side.is-strong h5 { color: var(--ac-ok); }
.wd-side.is-wait { border-style: dashed; background: transparent; align-content: center; text-align: center; color: var(--ac-fg-muted); font-size: .9rem; min-height: 6.5rem; }
.wd-say { font-size: 1rem; line-height: 1.75; overflow-wrap: anywhere; }
.wd-say strong { background: linear-gradient(transparent 62%, color-mix(in srgb, var(--ac-ok) 32%, transparent) 62%); }
.wd-then { font-size: .9rem; line-height: 1.65; color: var(--ac-fg-muted); }
.wd-side .ac-btn { min-height: 36px; justify-self: start; }
.wd-nav { display: flex; flex-wrap: wrap; gap: .5rem; justify-content: space-between; }
.wd-nav .ac-btn { min-height: 42px; white-space: normal; }
.wd-nav .ac-btn--primary { flex: 1 1 12rem; font-size: .95rem; }
.wd-opts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .45rem; }
.wd-opt { min-height: 44px; padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); color: var(--ac-fg); font: inherit; font-size: 1rem; line-height: 1.4; text-align: left; cursor: pointer; }
.wd-opt:hover:not(:disabled) { border-color: var(--ac-accent); }
.wd-opt:focus-visible, .wd-focus:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.wd-opt:disabled { cursor: default; }
.wd-opt.is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); font-weight: 600; }
.wd-opt.is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.wd-opt.is-dim { color: var(--ac-fg-muted); }
.wd-sit { font-size: 1.05rem; line-height: 1.75; }
.wd-count { font-size: .85rem; color: var(--ac-fg-muted); }
.wd-review { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.wd-review .ac-btn { min-height: 36px; }
.wd-bonus { border: 1px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); padding: .7rem .8rem; display: grid; gap: .4rem; line-height: 1.75; }
.wd-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .4rem .8rem; font-size: .82rem; color: var(--ac-fg-muted); }
.wd-foot .ac-btn { min-height: 36px; }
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
const USED = '前面的單元用過';
const OURS = '本課補充';

export const WORDS = [
  {
    id: 'progressive', word: '漸進式揭露', en: 'progressive disclosure', from: HERS,
    plain: '先給最重要的，細節收起來，想看的人再打開。',
    life: {
      weak: '幫我介紹東京五天怎麼玩，講清楚一點。',
      then: '你多半會收到一長篇，重點要自己找。',
      strong: '用**漸進式揭露**的方式介紹東京五天怎麼玩：先給我五行，一天一行。我說想看哪一天，你再展開那一天。',
    },
    dev: {
      weak: '設定頁東西太多了，弄簡單一點。',
      then: '它可能真的把功能刪掉。',
      strong: '設定頁改成**漸進式揭露**：平常只看到最常用的 3 個選項，其他收進「進階設定」。功能一個都不能少。',
    },
  },
  {
    id: 'latency', word: '體感延遲', en: 'perceived latency', from: HERS,
    plain: '感覺等了多久。它和實際等了多久，是兩回事。',
    life: {
      weak: '客人一直抱怨咖啡等太久，怎麼辦？',
      then: '它多半叫你加快出餐、多請一個人。',
      strong: '咖啡沒辦法做得更快了。請改善**體感延遲**：實際等的時間不變，怎麼讓客人覺得沒等那麼久？給我 5 個今天就能做的方法。',
    },
    dev: {
      weak: '網頁好慢，弄快一點。',
      then: '它會去拚查詢速度，但那 3 秒可能真的省不掉。',
      strong: '查詢本來就要 3 秒，先不用加速。請改善**體感延遲**：一按下去就有反應，版面先出現，資料到了再補上。',
    },
  },
  {
    id: 'graceful', word: '優雅降級', en: 'graceful degradation', from: HERS,
    plain: '壞掉一部分的時候，其他部分照樣能用，不會整個停擺。',
    life: {
      weak: '幫我排週六戶外市集的流程。',
      then: '流程很漂亮，但一下雨就整張作廢。',
      strong: '幫我排週六戶外市集的流程，而且要能**優雅降級**：下雨、有攤位沒來、麥克風壞掉，各自怎麼改，活動都還走得完。',
    },
    dev: {
      weak: '地圖讀不到的時候網頁會整個空白，修一下。',
      then: '它修好地圖這一個，換別的東西讀不到，又整頁空白。',
      strong: '店家頁面要能**優雅降級**：地圖、照片、評論，任何一個讀不到，就改顯示一行文字說明，其他內容照常看得到。',
    },
  },
  {
    id: 'done', word: '完成的樣子', en: 'definition of done', from: USED,
    plain: '事先講好的完成條件，看得到、數得出來。',
    life: {
      weak: '幫我把這份會議紀錄整理好。',
      then: '整理到什麼程度算好，變成由它決定。',
      strong: '整理這份會議紀錄。**完成的樣子**：每一件待辦都有負責人和期限；紀錄裡沒寫的就標「未定」，不要自己猜。',
    },
    dev: {
      weak: '幫我做一個訂位表單。',
      then: '畫面有了，能不能真的訂到位不知道。',
      strong: '做一個訂位表單。**完成的樣子**：手機上填得完、送得出去；人數填 0 會被擋下；送出後看得到訂位編號。',
    },
  },
  {
    id: 'edge', word: '邊界情況', en: 'edge case', from: USED,
    plain: '平常很少遇到、一遇到就容易出錯的情況。也就是前面說的「刁鑽題」。',
    life: {
      weak: '幫我看這張團購表單有沒有問題。',
      then: '它多半回你「看起來很完整」。',
      strong: '幫我看這張團購表單，專門想**邊界情況**：有人沒填、填 0 份、同一個人填兩次、截止後才填。每一種會發生什麼事？表單要怎麼改？',
    },
    dev: {
      weak: '測一下這個運費計算。',
      then: '它挑幾個普通的金額算一算，都對。',
      strong: '測這個運費計算，專挑**邊界情況**：0 元、剛好滿額、差 1 元滿額、數量是負的。每一種都列出算出來的結果。',
    },
  },
  {
    id: 'counter', word: '反例', en: 'counterexample', from: USED,
    plain: '一個讓說法站不住腳的實際例子。找到一個就夠了。',
    life: {
      weak: '你覺得我們店的請假規定合理嗎？',
      then: '它很容易順著你說合理，再補幾句優點。',
      strong: '這是我們店的請假規定。不要說合不合理，直接給我**反例**：3 個人人都照規定做、結果卻很不公平的實際情況。',
    },
    dev: {
      weak: '這段折扣程式對嗎？',
      then: '它讀一遍，說「邏輯正確」。',
      strong: '我認為用了折扣以後，要付的錢永遠不會是負的。請給我一個**反例**；找不到的話，列出你試過哪些組合。',
    },
  },
  {
    id: 'refactor', word: '重構', en: 'refactor', from: OURS,
    plain: '只整理內部，做出來的結果完全不變。原本講的是程式，借來講文件也通。',
    life: {
      weak: '幫我把這份員工手冊改好一點。',
      then: '句子變順了，但有些規定可能也被順手改掉。',
      strong: '把這份員工手冊**重構**一次：只調整順序、標題和分段，意思完全不變。日期、數字、規定都不能動；你覺得該改的，另外列給我看。',
    },
    dev: {
      weak: '這段程式好亂，整理一下，不要亂改。',
      then: '什麼叫「亂改」，它跟你想的可能不一樣。',
      strong: '這次只做**重構**：程式的行為完全不變，原有的測試一題都不能改，改完要全部通過。',
    },
  },
  {
    id: 'regression', word: '回歸', en: 'regression', from: OURS,
    plain: '以前改好的問題，又跑回來了。',
    life: {
      weak: '怎麼又錯了？上次不是改過了嗎！',
      then: '它道歉，改好這一個，另一個又跑回來。',
      strong: '先列出我前面要求過的所有修改。改完這一版，逐條檢查有沒有**回歸**（改好的又變回去），一條一條告訴我結果。',
    },
    dev: {
      weak: '修好這個錯誤。',
      then: '這次修好了，下次改別的地方又壞掉。',
      strong: '修好這個錯誤，再加一個**回歸**測試：同樣的情況以後每次都自動檢查，再壞掉馬上就知道。',
    },
  },
];

export const QUIZ = [
  {
    id: 'q-menu', answer: 'regression', options: ['refactor', 'regression', 'edge', 'progressive'],
    sit: '菜單改到第五版。第二版就改掉的錯字，現在又出現了。你要 AI 專門檢查這種事。',
    why: '改好的又變回去，就叫回歸。有這個詞，你可以要求它「每一版都檢查一次回歸」。',
  },
  {
    id: 'q-card', answer: 'graceful', options: ['done', 'latency', 'graceful', 'counter'],
    sit: '店裡的刷卡機常常斷線。你希望斷線的時候還能收現金，不要整間店停下來。',
    why: '壞了一部分，其他照常運作：優雅降級。',
  },
  {
    id: 'q-long', answer: 'progressive', options: ['progressive', 'refactor', 'edge', 'graceful'],
    sit: '產品說明太長，客人看不完。可是每一段都有人需要，不能刪。',
    why: '重點先給，細節收起來讓人自己打開：漸進式揭露。一段都不用刪。',
  },
  {
    id: 'q-wait', answer: 'latency', options: ['edge', 'regression', 'done', 'latency'],
    sit: '匯出報表要 20 秒，沒辦法更快。但大家按下去沒看到反應，都以為當機了。',
    why: '實際時間省不掉，能改的是體感延遲。例如馬上顯示「正在處理，大約 20 秒」。',
  },
  {
    id: 'q-clash', answer: 'counter', options: ['counter', 'progressive', 'latency', 'regression'],
    sit: '同事保證：「照這個流程，訂位一定不會撞在一起。」你想讓 AI 找出一個會撞在一起的實際情況。',
    why: '一個實際例子就能推翻「一定不會」：反例。',
  },
  {
    id: 'q-poster', answer: 'done', options: ['graceful', 'done', 'refactor', 'counter'],
    sit: '一張海報改了七次還沒完。每次都差一點，因為一開始就沒講好怎樣才算可以。',
    why: '先講好看得到、數得出來的條件：完成的樣子。',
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
  const { h, svg, inlineMd, inlineText, choiceGroup, note } = ctx.lib;
  ctx.css(CSS);
  const quoted = (text) => `「${text}」`;
  const byId = Object.fromEntries(WORDS.map((w) => [w.id, w]));

  const store = ctx.persist('words', {
    version: 1,
    default: { track: 'life', view: 'cards', cur: WORDS[0].id, seen: [], picks: {} },
    // persist 只把 false 當成不合格，所以轉成布林值
    validate: (v) => Boolean(v && byId[v.cur] && ['life', 'dev'].includes(v.track) && ['cards', 'quiz'].includes(v.view)
      && Array.isArray(v.seen) && v.picks && typeof v.picks === 'object'),
  });
  let st = store.get();
  const save = () => store.set(st);
  const seen = (id) => st.seen.includes(id);
  /** 內容換了之後，開頭如果捲出畫面（手機常見）就捲回來 */
  const showTop = (node) => { if (node.getBoundingClientRect().top < 64) node.scrollIntoView({ block: 'start', behavior: ctx.reducedMotion ? 'auto' : 'smooth' }); };
  const fadeIn = (node) => { if (!ctx.reducedMotion) { node.classList.remove('wd-in'); void node.offsetWidth; node.classList.add('wd-in'); } };

  // ---- 外框：檢視切換、內容區、頁尾 ----
  const viewPick = choiceGroup([{ id: 'cards', label: '詞彙卡' }, { id: 'quiz', label: '考考自己' }], {
    variant: 'seg', label: '看卡片或考自己', value: st.view, onChange: (id) => showView(id),
  });
  const body = h('div', { class: 'wd' });
  const resetBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--ghost', onclick: () => {
    store.reset();
    st = store.get();
    viewPick.set(st.view);
    trackPick.set(st.track);
    showView('cards');
    chips.el.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
  } }, '全部重來');
  el.append(h('div', { class: 'wd' },
    h('div', { class: 'wd-top' }, viewPick.el),
    body,
    h('div', { class: 'wd-foot' }, h('span', {}, '例子是為了說明寫的，不是實驗紀錄。'), resetBtn)));

  // ---- 詞彙卡 ----
  const chips = choiceGroup(WORDS.map((w) => ({ id: w.id, label: w.word })), {
    label: '選一個詞', value: st.cur, onChange: (id) => openWord(id),
  });
  chips.el.classList.add('wd-chips');
  const trackPick = choiceGroup([{ id: 'life', label: '生活與工作' }, { id: 'dev', label: '做網站、寫程式' }], {
    variant: 'seg', label: '例子的種類', value: st.track, onChange: (id) => { st.track = id; save(); renderCard(); },
  });
  const pic = h('div', { class: 'wd-pic' });
  const word = h('h4', { class: 'wd-word' });
  const en = h('p', { class: 'wd-en' });
  const plain = h('p', { class: 'wd-plain' });
  const weakSay = h('p', { class: 'wd-say' });
  const weakThen = h('p', { class: 'wd-then' });
  const strong = h('div', { class: 'wd-side', 'aria-live': 'polite' });
  const cols = h('div', { class: 'wd-cols' },
    h('div', { class: 'wd-side' }, h('h5', {}, '沒有這個詞，你大概會這樣說'), weakSay, weakThen), strong);
  const prevBtn = h('button', { type: 'button', class: 'ac-btn', onclick: () => {
    const i = WORDS.findIndex((w) => w.id === st.cur);
    if (i > 0) { chips.set(WORDS[i - 1].id); openWord(WORDS[i - 1].id); }
    if (prevBtn.disabled) mainBtn.focus({ preventScroll: true });
  } }, '← 上一個');
  const mainBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => {
    if (!seen(st.cur)) { st.seen = [...st.seen, st.cur]; save(); renderCard(); fadeIn(strong); return; }
    const nextId = nextWord();
    if (nextId) { chips.set(nextId); openWord(nextId); return; }
    viewPick.set('quiz');
    showView('quiz');
    focusSoon('.wd-sit, .wd-result');
  } });
  const card = h('div', { class: 'wd-card' },
    h('div', { class: 'wd-head' }, pic, h('div', {}, word, en)),
    plain,
    h('div', { class: 'wd-track' }, h('span', {}, '例子：'), trackPick.el),
    cols);
  const cardsView = h('div', { class: 'wd' },
    chips.el,
    card,
    h('div', { class: 'wd-nav' }, prevBtn, mainBtn));

  /** 目前這張之後第一個還沒看的詞；全部看完回傳 null */
  function nextWord() {
    const i = WORDS.findIndex((w) => w.id === st.cur);
    const order = [...WORDS.slice(i + 1), ...WORDS.slice(0, i)];
    return order.find((w) => !seen(w.id))?.id ?? null;
  }

  function openWord(id) { st.cur = id; save(); renderCard(); fadeIn(cols); showTop(card); }

  function renderCard() {
    const w = byId[st.cur];
    const ex = w[st.track];
    const open = seen(w.id);
    pic.replaceChildren(picture(svg, w.id));
    word.textContent = w.word;
    en.replaceChildren(h('span', { lang: 'en' }, w.en), h('br'), w.from);
    plain.innerHTML = `<strong>白話：</strong>${inlineMd(w.plain)}`;
    weakSay.textContent = quoted(ex.weak);
    weakThen.textContent = `常見的結果：${ex.then}`;
    strong.className = `wd-side ${open ? 'is-strong' : 'is-wait'}`;
    if (open) {
      strong.replaceChildren(
        h('h5', {}, `有了「${w.word}」，可以這樣說`),
        h('p', { class: 'wd-say', html: quoted(inlineMd(ex.strong)) }),
        copyTextButton(ctx, () => inlineText(ex.strong), '複製這句'));
    } else {
      strong.replaceChildren(h('p', {}, '先想一下：換成你，會怎麼把它說清楚？'));
    }
    const i = WORDS.findIndex((x) => x.id === w.id);
    prevBtn.disabled = i === 0;
    const nextId = nextWord();
    mainBtn.textContent = !open ? '有了這個詞，可以怎麼說？' : nextId ? `下一個詞：${byId[nextId].word} →` : '8 個都看完了，考考自己 →';
    [...chips.el.children].forEach((b, k) => {
      const done = seen(WORDS[k].id);
      b.classList.toggle('is-seen', done);
      b.setAttribute('aria-label', done ? `${WORDS[k].word}（看過了）` : WORDS[k].word);
    });
    renderTabs();
  }

  function renderTabs() {
    const right = QUIZ.filter((q) => st.picks[q.id] === q.answer).length;
    const answered = QUIZ.filter((q) => st.picks[q.id]).length;
    viewPick.el.children[0].textContent = `詞彙卡 ${st.seen.length}／${WORDS.length}`;
    viewPick.el.children[1].textContent = answered ? `考考自己 答對 ${right}／${QUIZ.length}` : '考考自己';
  }

  // ---- 考考自己 ----
  const quizView = h('div', { class: 'wd wd-quiz' });
  let at = 0;
  const firstOpen = () => QUIZ.findIndex((q) => !st.picks[q.id]);

  function renderQuiz() {
    renderTabs();
    if (at >= QUIZ.length) { renderResult(); return; }
    const q = QUIZ[at];
    const pick = st.picks[q.id];
    const opts = q.options.map((id) => {
      const cls = !pick ? '' : id === q.answer ? 'is-ok' : id === pick ? 'is-bad' : 'is-dim';
      const mark = !pick ? '' : id === q.answer ? '✓ ' : id === pick ? '✗ ' : '';
      return h('button', { type: 'button', class: `wd-opt ${cls}`, disabled: !!pick, onclick: () => {
        st.picks = { ...st.picks, [q.id]: id };
        save();
        renderQuiz();
        quizView.querySelector('.wd-say-why')?.focus({ preventScroll: true });
      } }, mark + byId[id].word);
    });
    const parts = [
      h('p', { class: 'wd-count' }, `第 ${at + 1}／${QUIZ.length} 題．這時候該用哪個詞？`),
      h('p', { class: 'wd-sit wd-focus', tabindex: '-1' }, q.sit),
      h('div', { class: 'wd-opts', role: 'group', 'aria-label': '選一個詞' }, opts),
    ];
    if (pick) {
      const ok = pick === q.answer;
      const say = note({ tone: ok ? 'ok' : 'warn', live: false, html: ok
        ? `<strong>對。</strong>${inlineMd(q.why)}`
        : `<strong>不是這個。</strong>${quoted(byId[pick].word)}是：${inlineMd(byId[pick].plain)}<br>這裡要的是<strong>${quoted(byId[q.answer].word)}</strong>。${inlineMd(q.why)}` });
      say.classList.add('wd-say-why', 'wd-focus');
      say.tabIndex = -1;
      parts.push(say);
    }
    parts.push(h('div', { class: 'wd-nav' },
      h('button', { type: 'button', class: 'ac-btn', disabled: at === 0, onclick: () => { at -= 1; renderQuiz(); focusSoon('.wd-sit'); } }, '← 上一題'),
      pick ? h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => { at += 1; renderQuiz(); focusSoon('.wd-sit, .wd-result'); } },
        at === QUIZ.length - 1 ? '看結果 →' : '下一題 →') : null));
    quizView.replaceChildren(...parts);
  }

  function renderResult() {
    const wrong = QUIZ.filter((q) => st.picks[q.id] !== q.answer).map((q) => q.answer);
    const right = QUIZ.length - wrong.length;
    quizView.replaceChildren(
      h('p', { class: 'wd-sit wd-result wd-focus', tabindex: '-1', html: `答對 <strong>${right}／${QUIZ.length}</strong>。${wrong.length ? '再看一次這幾張卡就好：' : '這幾個詞可以拿去用了。'}` }),
      wrong.length ? h('div', { class: 'wd-review' }, wrong.map((id) => h('button', { type: 'button', class: 'ac-btn', onclick: () => {
        viewPick.set('cards');
        chips.set(id);
        st.cur = id;
        showView('cards');
        mainBtn.focus({ preventScroll: true });
        showTop(card);
      } }, byId[id].word))) : '',
      h('div', { class: 'wd-bonus' },
        h('p', { html: '<strong>加分卡：變異測試</strong>（mutation testing）' }),
        h('p', {}, '故意把東西改壞一點，看檢查抓不抓得到。抓不到，代表檢查有漏洞。'),
        h('p', {}, '不寫程式也能用。先在名單裡偷改 3 個地方，再跟 AI 說：「這份名單有幾個地方被改壞了，用你剛剛的檢查方法全部找出來。」3 個沒有全找到，就先別相信那個檢查。')),
      h('div', { class: 'wd-nav' }, h('button', { type: 'button', class: 'ac-btn', onclick: () => {
        st.picks = {};
        save();
        at = 0;
        renderQuiz();
        focusSoon('.wd-sit');
      } }, '重考一次')));
  }

  function focusSoon(sel) { quizView.querySelector(sel)?.focus({ preventScroll: true }); showTop(quizView); }

  function showView(id) {
    st.view = id;
    save();
    if (id === 'quiz') {
      const k = firstOpen();
      at = k < 0 ? QUIZ.length : k;
      renderQuiz();
      body.replaceChildren(quizView);
    } else {
      renderCard();
      body.replaceChildren(cardsView);
    }
  }
  // 一開始不寫存檔：只是打開頁面不算進度
  if (st.view === 'quiz') { const k = firstOpen(); at = k < 0 ? QUIZ.length : k; renderQuiz(); body.append(quizView); } else { renderCard(); body.append(cardsView); }
}
