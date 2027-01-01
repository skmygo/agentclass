// 六個情境選做法：取代舊的「換你動手」。沿用舊題想練的三件事（怎麼看出同一段對話裡在原地打轉、
// 寫一句診斷和開新對話重抽各適合什麼情況、測試寫到哪 AI 就看到哪，以及自己的 vibe coding 流程怎麼交代），
// 改成不用操作實驗場的判斷；再加兩題第 04、05 節的判斷：CLAUDE.md 還是 hook、測試驗不到的套件與金鑰。
// 每個選項點下去都有說明，答對答錯都說為什麼。只用本單元前文出現過的名詞，不考數字。
// 情境裡的「第一版沒過」都設定成需求只寫一句、細節只在測試裡（人沒講清楚），不寫成 AI 在清楚的要求下做錯。

const CASES = [
  {
    id: 'spinning',
    tag: '看到什麼代表什麼',
    q: '同一段對話裡，你已經請它修了兩次，測試還是沒過。你想知道它是不是在原地打轉，看哪一樣最準？',
    options: [
      {
        text: '看它的回覆寫得有多有把握：說「已經修好了」就代表有進展',
        ok: false,
        why: '回覆的語氣不是證據。第 02 節的實驗裡，小模型在同一段對話中很常把上一版原封不動再交一次；光看它怎麼說，看不出程式到底有沒有動。',
      },
      {
        text: '把新版跟上一版並排比一比（看 diff）：有沒有真的改、改的是不是失敗的那幾個案例',
        ok: true,
        why: '第 02 節就是這樣發現問題的：逐版對照，才看得出新版跟上一版一字不差。第 05 節的「小步提交、人看 diff」也是同一件事。如果真的一字不差，代表它沒拿錯誤訊息去改，下一步就別再說「不對」：加一句你的診斷，或開新對話重來。',
      },
      {
        text: '看新版有沒有比上一版長：改得越多行，代表越努力在修',
        ok: false,
        why: '長不等於對，也不等於改到了失敗的地方。要看的是改了什麼，而不是改了多少；而且越長越難看 diff。',
      },
    ],
  },
  {
    id: 'hint-or-redraw',
    tag: '該選哪一種做法',
    q: '兩個小函式，需求都只寫了一句，細節只寫在測試裡，第一版都沒過。甲：失敗的全是負數，你一看就知道缺的是一條你沒講的規則（負數要遠離 0 進位）。乙：失敗散在好幾個不同的案例，你看了測試也一時說不出共同的原因。兩個各選哪種下一步？',
    options: [
      {
        text: '甲：貼錯誤原文，再加一句你的診斷（只講哪裡錯、不給程式碼）。乙：開新對話重抽幾次，讓測試挑出過關的那一版',
        ok: true,
        why: '第 02 節：甲缺的是一條沒講的規則，這是系統性的誤解，重抽每次都缺同一條，救不回來；你的一句診斷正好補上它。乙你說不出一句診斷，重抽這條路不需要模型讀懂錯誤，只要測試當裁判。兩種都還不行時，開新對話，把學到的寫進更好的第一句需求。',
      },
      {
        text: '兩個都開新對話重抽：測試會當裁判，抽夠多次總會抽到對的',
        ok: false,
        why: '乙可以這樣做，甲不行。第 02 節的 round_half_up 重抽了很多次，抽到的全是同一行寫法。缺的規則沒人講，每次重抽都缺它；要先把那條規則說出來。',
      },
      {
        text: '兩個都回一句「不對，再修」，讓它自己找出錯在哪',
        ok: false,
        why: '「不對」沒有給它任何新資訊。第 02 節的實驗裡，只說「不對，再修」救回得很少，新版也最常跟上一版一字不差。甲你明明知道錯在哪，講出來就好。',
      },
    ],
  },
  {
    id: 'all-green',
    tag: '交回來的東西能不能收',
    q: '你請 AI 寫一個四捨五入的函式，它回報「測試全部通過」。收之前，先看什麼？',
    options: [
      {
        text: '不用看：測試全綠就代表程式是對的，可以收',
        ok: false,
        why: '第 03 節：AI 的「完成」就是它看得到的檢查全綠。測試只寫了快樂路徑，迴圈就會很有效率地停在一個錯的答案上，也就是「假綠燈」。',
      },
      {
        text: '請它再確認一次：「你確定都對嗎？再自己檢查一遍。」',
        ok: false,
        why: '這沒有多裝一雙眼睛，還是讓寫程式的同一個它批改自己。第 05 節說，寫程式的不該是批改的人；要多一層檢查，就交給獨立審查，或是多寫測試。',
      },
      {
        text: '打開測試，看裡面寫了哪些案例：你在意的情況（負數、剛好一半、錯誤輸入）有沒有在裡面',
        ok: true,
        why: '第 03 節：測試寫到哪，AI 就看到哪。你沒寫進測試的要求，對它來說不存在。所以「全綠」要先看綠的是哪些案例；缺了你在意的邊界測試，就請它補上、再跑一次。',
      },
    ],
  },
  {
    id: 'brief',
    tag: '怎麼跟 AI 講',
    q: '你要請 AI 寫 round_half_up(x)：把 x 四捨五入成整數。你心裡其實有幾條規則。三種交代方式，哪一種最好？',
    options: [
      {
        text: '「寫一個 round_half_up(x)，把 x 四捨五入成整數，寫完自己測一下。」',
        ok: false,
        why: '測什麼由它決定，你心裡的規則只存在你腦中，不一定在測試裡。第 03 節：沒寫進測試的要求，對 AI 來說不存在。',
      },
      {
        text: '「寫一個 round_half_up(x)，把 x 四捨五入成整數。先別寫程式：把這些情況寫成測試給我看——負數要遠離 0 進位（-2.5 → -3）、剛好一半的、錯誤輸入要報錯。我看過測試再開始寫，每改一次就跑一次，跑到全過為止；同一個錯修兩次還沒過就停下來跟我說。交回時附上測試結果。」',
        ok: true,
        why: '第 01 節：你的角色是設計檢查。把心裡的規則先寫成測試，AI 才看得到它們；每改一次就跑，是回饋迴圈；修兩次還沒過就停，是第 02 節「糾正兩次就重來」，讓你補一句診斷或開新對話；附上測試結果，你才有東西可以驗收。',
      },
      {
        text: '「寫一個 round_half_up(x)，把 x 四捨五入成整數。這很重要，請非常仔細，考慮所有可能的情況。」',
        ok: false,
        why: '語氣加重，資訊沒有變多。「所有可能的情況」是什麼，只有你知道：負數怎麼進位、錯誤輸入要不要報錯，都要講出來或寫成測試。',
      },
    ],
  },
  {
    id: 'rule-or-hook',
    tag: '該選哪一種做法',
    q: '你希望「每次改完程式都自動跑測試，測試沒過就不能收工」這件事一定會發生，不靠任何人記得。要怎麼做？',
    options: [
      {
        text: '設 hook：改完檔自動跑測試，收工前測試沒過就擋住；CLAUDE.md 留給要它參考的規則',
        ok: true,
        why: '第 05 節：規則檔是「建議」，hook 是保證。hook 在固定時機自動執行，把「記得提醒」變成「一定發生」。',
      },
      {
        text: '寫進 CLAUDE.md：每次對話都會讀到，它就會照做',
        ok: false,
        why: 'CLAUDE.md 適合放每次都要重講的規則，但它是建議，不是保證。你要的是「一定會發生」，那就要 hook。',
      },
      {
        text: '每次開新對話時，在第一句提醒它「改完記得跑測試」',
        ok: false,
        why: '第 05 節的一句話重點：一次性的提示技巧會忘，寫進流程的檢查不會。靠你每次記得提醒，你就又變回那個迴圈了。',
      },
    ],
  },
  {
    id: 'beyond-tests',
    tag: '交回來的東西能不能收',
    q: 'AI 交回一支會呼叫外部服務的程式，測試全部通過。它還建議你先裝一個你沒聽過名字的套件。收之前，還要看什麼？',
    options: [
      {
        text: '不用再看：測試全過，照它說的名字裝好套件就能用',
        ok: false,
        why: '第 04 節：測試只驗「答得對不對」，驗不到「裝了什麼」和「把什麼寫進程式碼」。AI 推薦的名字可能在 PyPI 上根本不存在，也可能被人搶先註冊成惡意套件（slopsquatting）。',
      },
      {
        text: '先照著名字裝裝看；裝不起來，就挑一個名字最像的套件來裝',
        ok: false,
        why: '第 04 節特別提醒：名字查不到，就回頭問它官方文件在哪，別去猜相近的名字。猜相近的名字，正好走進搶註的陷阱。',
      },
      {
        text: '看兩件測試驗不到的事：套件名字先到 PyPI 查（專案連結、發版歷史、下載量，也確認它真的是做這件事的）；金鑰是從環境變數讀，不是寫在程式碼裡',
        ok: true,
        why: '第 04 節的兩個地雷，測試都抓不到。套件：查得到名字還不夠，也要看它是不是做這件事的。金鑰：寫死的字串一旦 commit 就進了 git 歷史，下一版刪掉，舊版還在。',
      },
    ],
  },
];

const CSS = `
.gvc { display: grid; gap: .9rem; }
.gvc-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.gvc-score { margin: 0; font-weight: 700; color: var(--ac-fg); }
.gvc-list { display: grid; gap: .9rem; margin: 0; padding: 0; list-style: none; }
.gvc-card { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.gvc-tag { margin: 0; font-size: .8rem; font-weight: 700; color: var(--ac-accent); }
.gvc-q { margin: 0; line-height: 1.65; color: var(--ac-fg); }
.gvc-opts { display: grid; gap: .4rem; }
.gvc-opt { display: flex; align-items: flex-start; gap: .5rem; min-height: 44px; padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .95rem; line-height: 1.5; text-align: left; cursor: pointer; }
.gvc-opt:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.gvc-opt:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.gvc-opt b { flex: none; min-width: 1.2rem; color: var(--ac-fg-muted); }
.gvc-opt[aria-pressed="true"].is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.gvc-opt[aria-pressed="true"].is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gvc-opt[aria-pressed="true"] b { color: var(--ac-fg); }
.gvc-fb { margin: 0; padding: .55rem .75rem; border-left: 3px solid var(--ac-border-strong); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); line-height: 1.65; color: var(--ac-fg); }
.gvc-fb[data-tone="ok"] { border-left-color: var(--ac-ok); }
.gvc-fb[data-tone="bad"] { border-left-color: var(--ac-danger); }
.gvc-fb strong { display: block; margin-bottom: .15rem; }
.gvc-fb p { margin: .3rem 0 0; }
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

  const score = h('p', { class: 'gvc-score', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const cards = CASES.map((c, n) => card(c, n));

  el.append(h('div', { class: 'gvc' },
    h('div', { class: 'gvc-top' }, score, reset),
    h('ol', { class: 'gvc-list' }, cards.map((x) => x.el))));

  reset.addEventListener('click', () => { picks.reset(); renderAll(); });

  function card(c, n) {
    const fb = h('div', { class: 'gvc-fb', hidden: true, 'aria-live': 'polite' });
    const btns = c.options.map((o, i) => {
      const b = h('button', { type: 'button', class: 'gvc-opt', 'aria-pressed': 'false' }, h('b', {}, LETTERS[i]), h('span', {}, o.text));
      b.addEventListener('click', () => { picks.set({ ...picks.get(), [c.id]: i }); renderAll(); });
      return b;
    });
    const qid = `gvc-q-${c.id}-${Math.random().toString(36).slice(2, 7)}`;
    const elCard = h('li', { class: 'gvc-card' },
      h('p', { class: 'gvc-tag' }, `情境 ${n + 1}／${CASES.length}・${c.tag}`),
      h('p', { class: 'gvc-q', id: qid }, c.q),
      h('div', { class: 'gvc-opts', role: 'group', 'aria-labelledby': qid }, btns),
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
