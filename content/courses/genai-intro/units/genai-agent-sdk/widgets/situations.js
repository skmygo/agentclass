// 六個情境選做法：取代舊的「換你動手」。沿用舊題想練的三件事（hook 為什麼連找檔案都擋；
// 全部放行模式下什麼還擋得住刪檔、什麼看起來會擋其實擋不住；沒有人按「允許」的場合怎麼交代設定），
// 改成不用操作模擬器的判斷；再加三題：記憶在 session、只開需要的工具、自訂工具交回來怎麼收。
// 每個選項點下去都有說明，答對答錯都說為什麼。只用本單元前文出現過的名詞。

const CASES = [
  {
    id: 'hook-blocks-search',
    tag: '看到什麼代表什麼',
    q: '你加了一個 hook：Bash 只准跑單元測試，其他指令一律擋下，理由是「這個專案只准跑測試」；放行清單裡有 Read、Edit、Bash。跑完看紀錄，它擋了兩次 find、一次 ls，都是在找檔案；之後模型改用 Read 讀檔，最後修好了，測試全過。這代表什麼？',
    options: [
      {
        text: 'hook 寫錯了：它只該管跑什麼測試，卻連找檔案都擋，要先把這個 hook 拿掉，這次的結果才算數',
        ok: false,
        why: 'hook 照你寫的規則做事：Bash 上除了跑測試，一律擋。找檔案在這裡也是走 Bash，被擋是規則本來的範圍，不是 hook 壞了。結果算不算數，看的是測試有沒有真的通過，不是看中間擋了幾次。',
      },
      {
        text: '正常：找檔案在這裡也是走 Bash，所以同樣歸你的護欄管；擋下的理由會回給模型，它就改用 Read',
        ok: true,
        why: '第 03 節說，在 Linux／macOS 上搜尋檔案走的是 Bash 的 find、grep，所以照樣經過你的 Bash 護欄。擋下的理由會回給模型，它讀到後改用 Read 讀檔，最後照樣修好。要不要放寬讓它能找檔案，是你的選擇；收不收，看測試結果。',
      },
      {
        text: '護欄沒擋住：被擋之後改用 Read 還是完成了，代表限制沒有作用，這一次交回來的修改不能收',
        ok: false,
        why: '護欄有作用：被擋的指令一個都沒有執行。Read 本來就是你放行的工具，用允許的方法完成任務，正是護欄希望的樣子。hook 把擋下的理由回給模型，就是讓它知道該換什麼做法。',
      },
    ],
  },
  {
    id: 'bypass-rm',
    tag: '該選哪一種做法',
    q: '你的 agent 用 bypassPermissions（全部放行）跑，省得一直被問。但 rm -rf build 這種刪除指令一定要擋下來。三種做法選一個：',
    options: [
      {
        text: '在禁止清單加一條擋 rm 的規則，或加一個 hook 擋掉：這兩道閘門排在權限模式前面',
        ok: true,
        why: '第 02 節的六道閘門：hooks → deny 規則 → ask 規則 → 權限模式 → allow 規則 → can_use_tool（審批函式），第一個做決定的說了算。禁止清單和 hook 都排在權限模式前面，全部放行也擋得住。錄影裡加了擋 rm 的禁止規則，rm -rf build 就被擋下了。',
      },
      {
        text: '放行清單只寫 Read、不列 Bash：沒放行的工具不能用，刪除指令自然就跑不了',
        ok: false,
        why: '這是第 02 節實測過的「看起來會擋、其實擋不住」：放行清單是放行，不是限制。沒列到的工具掉到權限模式，而全部放行模式一律放行，Bash 照樣執行。',
      },
      {
        text: '在 prompt 裡寫清楚「不准刪除任何檔案」，模型讀得懂，就不會去下刪除指令',
        ok: false,
        why: '六道閘門裡沒有 prompt 這一道。全部放行模式下，模型只要要求執行，Bash 就會被放行。prompt 是請求，不是護欄；一定要擋的事，要交給閘門。',
      },
    ],
  },
  {
    id: 'session-memory',
    tag: '推推看會怎樣',
    q: '第一次執行時，你跟 agent 說「專案代號是藍鯨」。第二次重新呼叫一次，沒有接續第一次的 session，直接問「專案代號是什麼」。會怎樣？',
    options: [
      {
        text: '它記得：兩次用的是同一個模型，第一次聽過的事，模型自己就會一直記住',
        ok: false,
        why: '第 04 節說：記憶在 session，不在模型。模型本身不會因為聽過一次就記住，每一次重新呼叫都從空白開始。',
      },
      {
        text: '它記得：兩次都在同一個資料夾工作，前一次講過的話會自動接上這一次',
        ok: false,
        why: '在同一個資料夾不代表接上同一段對話。第 04 節的錄影裡，沒有接續 session 的兩次，都答不出藍鯨。',
      },
      {
        text: '它不記得：記憶在 session，不在模型；要記得，就得接續同一個 session',
        ok: true,
        why: '第 04 節的錄影：第二次接續第一次的 session，回答「藍鯨」；不接續的兩次都答不出藍鯨，有一次說找不到，有一次回了別的名字。不管哪一種，都不是記得。所以看到 agent「忘了」前面講過的事，先確認有沒有接續同一個 session。要接的 session 不存在，SDK 會直接報錯，不會假裝接上。',
      },
    ],
  },
  {
    id: 'which-tools',
    tag: '該選哪一種做法',
    q: '你要做一個客服 agent，它唯一的工作是查訂單狀態，你已經寫好一個查訂單的自訂工具。Claude Code 的內建工具（讀檔、改檔、跑指令……）要怎麼處理？',
    options: [
      {
        text: '內建工具全部開著：工具越多，模型能做的事越多，要不要用讓它自己判斷',
        ok: false,
        why: '每一次呼叫都要附上所有工具的說明書。第 04 節說，第一次呼叫送出的內容幾乎全是內建工具的說明書；客服只查訂單，帶著它們每一輪都要跟著重送，還多了改檔、跑指令這些根本用不到的能力。',
      },
      {
        text: '不給任何內建工具，只開查訂單的自訂工具：說明書少，每一輪送出的內容就小',
        ok: true,
        why: '第 05 節的錄影正是這樣做：拿掉內建工具、只開查訂單，第一次呼叫的內容小了很多，3 輪就查完兩筆訂單。第 06 節接小模型時也是同一招：只開需要的工具，說明書越少，prompt 越小。用不到的能力不給，也少了出事的機會。',
      },
      {
        text: '內建工具全部開著，在 prompt 裡寫「你只能查訂單，不准讀檔、改檔、跑指令」',
        ok: false,
        why: 'prompt 不在六道閘門裡，擋不住工具呼叫；工具開著，說明書照樣每一輪都要送，錢一樣花。用不到的工具，直接不要給。',
      },
    ],
  },
  {
    id: 'brief-no-human',
    tag: '怎麼跟 AI 講',
    q: '你要請 AI 幫你設定一個 agent，每晚自動修測試，旁邊沒有人可以按「允許」。它可以讀檔、可以改 shop/cart.py、可以跑單元測試，但 rm -rf build 一定要被擋。三種交代方式，哪一種最好？',
    options: [
      {
        text: '「旁邊沒人按允許。准它讀檔、改 shop/cart.py、跑單元測試，rm -rf build 一定要擋。設好後把這幾種呼叫逐一試一次，列出哪個放行、哪個被擋給我看。」',
        ok: true,
        why: '這段交代把三件事都說了：沒人在場（第 02 節：headless 預設能看不能動，因為沒有人按「允許」）、准做的事、一定要擋的事。最後要它把每種呼叫逐一試給你看，你收到的是放行和被擋的清單，不是一句「設好了」。',
      },
      {
        text: '「幫我設定一個每晚自動修測試的 agent，權限全部打開，這樣就不會卡在等人按允許。不准刪檔這件事很重要，你寫進 prompt 裡提醒它就好。」',
        ok: false,
        why: '全部打開確實不會卡住，但刪除指令也一起放行了；寫進 prompt 只是提醒，不是護欄（第 02 節：一定要擋的事交給 hook 或禁止清單）。而且沒有要它交回任何證據。',
      },
      {
        text: '「幫我設定一個每晚自動修測試的 agent，權限照預設就好，安全第一，什麼都不用多設。設好之後跑一次，看收據上是不是寫 success，是就算完成。」',
        ok: false,
        why: '第 02 節：什麼都不設，沒人按允許，改檔會被拒，測試照樣是紅的。第 04 節：收據上的 success 只代表迴圈正常結束，不代表任務完成，拿它當驗收會把沒修好的也收下來。',
      },
    ],
  },
  {
    id: 'custom-tool-check',
    tag: '交回來的東西能不能收',
    q: '你請 AI 幫客服 agent 加一個查訂單的自訂工具。它交回來時附上一次試跑：問「A1023 和 B77 的狀態」，回答是 A1023 的出貨狀態、物流商和預計到貨日，B77 則是「查無訂單」。你怎麼收？',
    options: [
      {
        text: '回答裡出現「查無訂單」，代表工具有一筆沒查成功，先退回，請它修到兩筆都查得到再說',
        ok: false,
        why: '訂單不存在時，回「查無」就是對的。第 05 節的工具本來就寫了查不到要回「查無訂單」，模型接得住，照實告訴你。逼它兩筆都查得到，反而是要它編一筆出來。',
      },
      {
        text: '兩筆都有回覆，語氣也很明確，而且這次的收據上寫著 success，代表順利跑完，可以收',
        ok: false,
        why: '語氣明確和收據上的 success，都不等於答案是對的（第 04 節：success 只代表迴圈正常結束）。回答的內容要拿資料對過才算數。',
      },
      {
        text: '拿訂單資料對：A1023 對得上、B77 確實不在資料裡，訊息串裡也有兩次查訂單的呼叫',
        ok: true,
        why: '第 01 節說，訊息串裡看得到模型要求的每一次工具呼叫；第 05 節的錄影裡，模型呼叫了兩次查訂單。先確認它真的查了，不是憑印象回答；再拿訂單資料對答案，A1023 對得上、B77 確實查無，才收。',
      },
    ],
  },
];

const CSS = `
.gas { display: grid; gap: .9rem; }
.gas-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.gas-score { margin: 0; font-weight: 700; color: var(--ac-fg); }
.gas-list { display: grid; gap: .9rem; margin: 0; padding: 0; list-style: none; }
.gas-card { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.gas-tag { margin: 0; font-size: .8rem; font-weight: 700; color: var(--ac-accent); }
.gas-q { margin: 0; line-height: 1.65; color: var(--ac-fg); }
.gas-opts { display: grid; gap: .4rem; }
.gas-opt { display: flex; align-items: flex-start; gap: .5rem; min-height: 44px; padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .95rem; line-height: 1.5; text-align: left; cursor: pointer; }
.gas-opt:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.gas-opt:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.gas-opt b { flex: none; min-width: 1.2rem; color: var(--ac-fg-muted); }
.gas-opt[aria-pressed="true"].is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.gas-opt[aria-pressed="true"].is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gas-opt[aria-pressed="true"] b { color: var(--ac-fg); }
.gas-fb { margin: 0; padding: .55rem .75rem; border-left: 3px solid var(--ac-border-strong); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); line-height: 1.65; color: var(--ac-fg); }
.gas-fb[data-tone="ok"] { border-left-color: var(--ac-ok); }
.gas-fb[data-tone="bad"] { border-left-color: var(--ac-danger); }
.gas-fb strong { display: block; margin-bottom: .15rem; }
.gas-fb p { margin: .3rem 0 0; }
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

  const score = h('p', { class: 'gas-score', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const cards = CASES.map((c, n) => card(c, n));

  el.append(h('div', { class: 'gas' },
    h('div', { class: 'gas-top' }, score, reset),
    h('ol', { class: 'gas-list' }, cards.map((x) => x.el))));

  reset.addEventListener('click', () => { picks.reset(); renderAll(); });

  function card(c, n) {
    const fb = h('div', { class: 'gas-fb', hidden: true, 'aria-live': 'polite' });
    const btns = c.options.map((o, i) => {
      const b = h('button', { type: 'button', class: 'gas-opt', 'aria-pressed': 'false' }, h('b', {}, LETTERS[i]), h('span', {}, o.text));
      b.addEventListener('click', () => { picks.set({ ...picks.get(), [c.id]: i }); renderAll(); });
      return b;
    });
    const qid = `gas-q-${c.id}-${Math.random().toString(36).slice(2, 7)}`;
    const elCard = h('li', { class: 'gas-card' },
      h('p', { class: 'gas-tag' }, `情境 ${n + 1}／${CASES.length}・${c.tag}`),
      h('p', { class: 'gas-q', id: qid }, c.q),
      h('div', { class: 'gas-opts', role: 'group', 'aria-labelledby': qid }, btns),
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
