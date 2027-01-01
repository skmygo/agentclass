// 六個情境選做法：取代舊的「換你動手」。沿用舊題想練的三件事（切大塊為什麼讓單點題不準、
// BM25 幫到哪一型題目又拖累哪一型、用考卷決定哪些招式留下），改成不用看數字的判斷；
// 再加三題：父子檢索可能讓哪一型題目變差、怎麼交代 AI 改進 RAG、接上 rerank 的改版怎麼收。
// 每個選項點下去都有說明，答對答錯都說為什麼。只用本單元前文出現過的名詞，不出現參數名。

const CASES = [
  {
    id: 'big-chunk',
    tag: '看到什麼代表什麼',
    q: '你的手冊問答原本一句一塊。為了讓步驟題湊齊，你把切塊改成每塊好幾百字，再用考卷重考一次：步驟題變好了，但單點題（例如「單份濃縮要放幾公克咖啡粉」）排在第一名的那一塊反而比較常不對，送進 prompt 的字也多了好幾倍。這代表什麼？',
    options: [
      {
        text: '考卷出錯了，單點題本來就不該算進分數',
        ok: false,
        why: '第 01 節的考卷把單點題當對照組：一句一塊時它答得好，切大之後變差，就是真的變差。考卷是用來發現這種退步的，不能因為分數難看就把它拿掉。',
      },
      {
        text: '這是切大塊的正常代價：一塊裡混了好幾個主題，只講一件事的那一句被其他內容稀釋了。想讓步驟題湊齊、單點題也準，可以改試父子檢索：用小塊找、用大塊給',
        ok: true,
        why: '第 02 節說切塊是兩難：切小，步驟只撈到零碎幾句；切大，一塊混著好幾個主題，找單點答案反而失準，prompt 還一路變胖。父子檢索用一句一塊去比對、找到後交出整節，兩邊的好處都留下。',
      },
      {
        text: '向量檢索壞掉了，換一個更大的模型就好',
        ok: false,
        why: '問題出在切法，不在模型。一塊裡混了好幾個主題，換什麼模型來比，它都不會只講一件事。先改切法，再用考卷重考。',
      },
    ],
  },
  {
    id: 'parent-side-effect',
    tag: '推推看會怎樣',
    q: '你改用父子檢索，步驟題救回來了：比對用一句一塊，交給模型的是那一句所在的整節。重考考卷之前先推推看：哪一型題目最可能反而變差？',
    options: [
      {
        text: '型號／故障碼這類只要一句就答得了的題目：整節展開後塞進好幾個長得很像的故障碼，多出來的內容對這種題目就是雜訊',
        ok: true,
        why: '第 02 節最後一段說，對單點題來說，展開的整節就是雜訊。所以換了父子檢索一定要重考，而且要分題型看，才知道這招對哪一型划算、對哪一型吃虧。',
      },
      {
        text: '步驟題：整節太長，模型讀不完',
        ok: false,
        why: '步驟題正是父子檢索要救的題型。答案散在同一節的好幾句，交出整節，步驟才湊得齊（第 02 節）。',
      },
      {
        text: '不會有哪一型變差，給模型的內容越完整一定越好',
        ok: false,
        why: '第 01 節的重點就是：進階 RAG 的每一招都有副作用。內容越多不等於越好，跟問題無關的部分會干擾只要一句答案的題目。',
      },
    ],
  },
  {
    id: 'bm25-tradeoff',
    tag: '看到什麼代表什麼',
    q: '你在原本只用向量檢索的問答上加了 BM25，做成混合搜尋，再用同一份考卷重考。型號／故障碼題變好了，換句話說題（使用者說「摔到地上」，手冊寫「摔落」）卻變差了。這代表什麼？',
    options: [
      {
        text: '混合搜尋做壞了，應該整個拿掉重做',
        ok: false,
        why: '型號題變好，代表 BM25 正在做它擅長的事。換句話說題變差是 BM25 本來的性質（第 03 節的考卷上也是這樣），不是做壞了。',
      },
      {
        text: '換句話說題的標準答案標錯了，改一下考卷就好',
        ok: false,
        why: '「摔到地上」和「摔落」字面上真的對不上，標準答案沒有錯。考卷是裁判，為了讓分數好看去改標準答案，就看不到真正的退步了。',
      },
      {
        text: '正常的取捨：BM25 認字不認意思，使用者的用字跟手冊不同就對不上，還可能把向量原本排對的答案往下拖。要不要留，看整份考卷；也可以在後面接 rerank 重新排序，再重考一次',
        ok: true,
        why: '第 03 節說向量懂意思、BM25 認字，混合搜尋真正的角色是「撈得全」，排序交給下一節的 rerank。一招有得有失時，看整份考卷、分題型比，再決定怎麼組。',
      },
    ],
  },
  {
    id: 'where-bm25',
    tag: '兩份資料選一份',
    q: '你有兩份資料要做問答，只有時間替其中一份加上混合搜尋。甲：本課這份 90 句的咖啡機手冊，只用向量檢索時，撈出來的候選裡已經幾乎都有標準答案句。乙：幾萬句的維修文件，型號、料號滿天飛，使用者常常只打一個故障碼。先加在哪一份？',
    options: [
      {
        text: '甲：手冊小，加起來最快',
        ok: false,
        why: '加得快不代表有用。甲的向量檢索已經撈得到幾乎所有標準答案句，BM25 沒東西可以救。第 05 節在這份手冊上量出來的最佳組合裡，就沒有 BM25。',
      },
      {
        text: '乙：型號、故障碼差一個字就是另一回事，正是 BM25 認字能撐住的地方；甲的向量檢索已經撈得到答案，加了也沒東西可以救。加完一樣用考卷確認',
        ok: true,
        why: '第 03 節說，型號、錯誤碼、料號這種查詢靠 BM25 撐住；第 05 節也說，換成幾萬句、型號滿天飛的文件，結論可能反過來。招式是固定的，最佳組合是量出來的。',
      },
      {
        text: '兩份都不用，向量檢索夠聰明，型號也分得開',
        ok: false,
        why: '第 03 節問「E07 怎麼辦」，向量檢索把 E17、E11 排在 E07 前面。在向量眼裡，差一個字的故障碼幾乎是同一個東西。',
      },
    ],
  },
  {
    id: 'ask-ai',
    tag: '怎麼跟 AI 講',
    q: '你的手冊問答是一句一塊、只用向量檢索的天真版 RAG，想請 AI 幫你改進。三種交代選一個：',
    options: [
      {
        text: '「先幫我準備一份有標準答案的考卷，步驟題、單點題、型號、換句話說都要有。之後每加一招，就用同一份考卷重考一次，把每一型題目的分數和送進 prompt 的字數列給我看；分數沒變好的那一招就拿掉。」',
        ok: true,
        why: '這段話把第 01 節和第 05 節的重點交代清楚了：先出考卷再談招式，每撥一個開關就重考，分數沒變好就別留。要它分題型列出結果，你才看得到哪一型變好、哪一型變差。',
      },
      {
        text: '「把父子檢索、混合搜尋、rerank 全部加上去，越進階越好，做好告訴我。」',
        ok: false,
        why: '第 01 節說每一招都有副作用，開場的開關板 8 種組合也沒有一種三題全對。全部加上去，你不知道哪一招幫了忙、哪一招扯後腿，它說「做好了」你也沒東西可以對。',
      },
      {
        text: '「挑幾個使用者常問的問題試一試，回答看起來對就好。」',
        ok: false,
        why: '第 01 節說只看三題會被個案帶著走。幾題試下來看起來對，可能正好漏掉會退步的那一型題目。',
      },
    ],
  },
  {
    id: 'accept-rerank',
    tag: '交回來的東西能不能收',
    q: 'AI 幫你在檢索後面接上了 rerank，回報：「考卷上第一名就對的題數變多了，建議上線。」怎麼決定能不能收？',
    options: [
      {
        text: '第一名就對的題數變多了，就收',
        ok: false,
        why: '一個總分會把退步藏起來。第 04 節的考卷上，rerank 救回了兩題型號題，同時也把一題原本排第一的答案排到第 5。它還會讓每次查詢多等一下，這些都不會寫在總分裡。',
      },
      {
        text: '請它用同一份考卷再跑一次，兩次分數一樣就收',
        ok: false,
        why: '兩次一樣只代表結果穩定，還是沒看到哪幾題變差、每次查詢慢了多少。要看的是改前改後、分題型的比較。',
      },
      {
        text: '請它附上同一份考卷改前改後、分題型的結果，列出哪幾題變好、哪幾題變差，以及每次查詢多等多久。你在意的題型沒有退步、等的時間也能接受，才收',
        ok: true,
        why: '第 04 節說 rerank 慢但準，所以只對少數候選做，而且它也會把原本排對的答案排下去。把變好的、變差的、多花的時間都攤開來，才知道這筆交換划不划算。',
      },
    ],
  },
];

const CSS = `
.gra { display: grid; gap: .9rem; }
.gra-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.gra-score { margin: 0; font-weight: 700; color: var(--ac-fg); }
.gra-list { display: grid; gap: .9rem; margin: 0; padding: 0; list-style: none; }
.gra-card { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.gra-tag { margin: 0; font-size: .8rem; font-weight: 700; color: var(--ac-accent); }
.gra-q { margin: 0; line-height: 1.65; color: var(--ac-fg); }
.gra-opts { display: grid; gap: .4rem; }
.gra-opt { display: flex; align-items: flex-start; gap: .5rem; min-height: 44px; padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .95rem; line-height: 1.5; text-align: left; cursor: pointer; }
.gra-opt:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.gra-opt:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.gra-opt b { flex: none; min-width: 1.2rem; color: var(--ac-fg-muted); }
.gra-opt[aria-pressed="true"].is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.gra-opt[aria-pressed="true"].is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gra-opt[aria-pressed="true"] b { color: var(--ac-fg); }
.gra-fb { margin: 0; padding: .55rem .75rem; border-left: 3px solid var(--ac-border-strong); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); line-height: 1.65; color: var(--ac-fg); }
.gra-fb[data-tone="ok"] { border-left-color: var(--ac-ok); }
.gra-fb[data-tone="bad"] { border-left-color: var(--ac-danger); }
.gra-fb strong { display: block; margin-bottom: .15rem; }
.gra-fb p { margin: .3rem 0 0; }
`;

const LETTERS = 'ABCD';

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);

  const picks = ctx.persist('picks', {
    default: {},
    version: 1,
    validate: (v) => v && typeof v === 'object' && !Array.isArray(v)
      && Object.entries(v).every(([k, i]) => CASES.some((c) => c.id === k && Number.isInteger(i) && i >= 0 && i < c.options.length)),
  });

  const score = h('p', { class: 'gra-score', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const cards = CASES.map((c, n) => card(c, n));

  el.append(h('div', { class: 'gra' },
    h('div', { class: 'gra-top' }, score, reset),
    h('ol', { class: 'gra-list' }, cards.map((x) => x.el))));

  reset.addEventListener('click', () => { picks.reset(); renderAll(); });

  function card(c, n) {
    const fb = h('div', { class: 'gra-fb', hidden: true, 'aria-live': 'polite' });
    const btns = c.options.map((o, i) => {
      const b = h('button', { type: 'button', class: 'gra-opt', 'aria-pressed': 'false' }, h('b', {}, LETTERS[i]), h('span', {}, o.text));
      b.addEventListener('click', () => { picks.set({ ...picks.get(), [c.id]: i }); renderAll(); });
      return b;
    });
    const qid = `gra-q-${c.id}-${Math.random().toString(36).slice(2, 7)}`;
    const elCard = h('li', { class: 'gra-card' },
      h('p', { class: 'gra-tag' }, `情境 ${n + 1}／${CASES.length}・${c.tag}`),
      h('p', { class: 'gra-q', id: qid }, c.q),
      h('div', { class: 'gra-opts', role: 'group', 'aria-labelledby': qid }, btns),
      fb);
    function render(pick) {
      btns.forEach((b, i) => {
        const on = i === pick;
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.classList.toggle('is-ok', on && c.options[i].ok);
        b.classList.toggle('is-bad', on && !c.options[i].ok);
      });
      if (pick == null) { fb.hidden = true; fb.replaceChildren(); return; }
      const o = c.options[pick];
      const right = c.options.find((x) => x.ok);
      fb.hidden = false;
      fb.dataset.tone = o.ok ? 'ok' : 'bad';
      const body = [h('strong', {}, o.ok ? '✓ 選對了' : '✗ 這個不對'), h('span', {}, o.why)];
      if (!o.ok) body.push(h('p', {}, h('strong', {}, `比較好的答案是 ${LETTERS[c.options.indexOf(right)]}：${right.text}`), right.why));
      fb.replaceChildren(...body);
    }
    return { el: elCard, render };
  }

  function renderAll() {
    const p = picks.get();
    CASES.forEach((c, n) => cards[n].render(p[c.id]));
    const done = CASES.filter((c) => p[c.id] != null);
    const good = done.filter((c) => c.options[p[c.id]].ok).length;
    score.textContent = done.length ? `答對 ${good}／${CASES.length}（已作答 ${done.length} 題，可以改選）` : `共 ${CASES.length} 個情境，點一個選項就看得到說明`;
  }

  renderAll();
}
