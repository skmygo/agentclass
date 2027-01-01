// 六個情境選做法：取代舊的「換你動手」。沿用舊題想練的兩件事（權重塞得下之後還要留 KV cache 的空間、
// 投機解碼的草稿模型為什麼要夠小），改成不用算數字的判斷；再加四題：怎麼請 AI 估記憶體、
// 投機解碼在哪類工作划算、MoE 的記憶體與計算各照什麼付、量化後交回來的模型怎麼收貨。
// 每個選項點下去都有說明，答對答錯都說為什麼。只用本單元前文出現過的名詞；不出現參數名，也不要讀者算數字。

const CASES = [
  {
    id: 'fit',
    tag: '該選哪個版本',
    q: '你要在自己的顯卡上跑一個模型，拿來讀很長的文件。兩個版本都塞得進去：一個是原本的 fp16 版，權重幾乎佔滿整張卡；另一個是 int4 量化版，權重只佔不到一半。選哪個？',
    options: [
      {
        text: 'fp16 版：塞得進去，又沒有量化的捨入誤差，當然選它',
        ok: false,
        why: '權重塞得下只算完一半的帳。第 01 節說過：上下文越長，KV cache 越大，長文件的 KV cache 甚至會比權重還大。權重把卡佔滿了，長文件一貼就沒有空間放 KV cache。',
      },
      {
        text: 'int4 量化版：權重省下來的空間，留給長文件的 KV cache',
        ok: true,
        why: '跑起來要的記憶體是兩筆帳：權重加上 KV cache。開場那個小工具底下就寫了：「剛好塞下」通常等於「跑不動長上下文」。量化把權重砍小，才有空間給長文件。',
      },
      {
        text: '哪一版都一樣：只要權重塞得下，文件多長都跑得動',
        ok: false,
        why: 'KV cache 跟上下文長度一起長，不是固定的。短對話沒事，不代表長文件也沒事。',
      },
    ],
  },
  {
    id: 'ask',
    tag: '怎麼跟 AI 講',
    q: '你想讓幾個同事同時用一台自架的模型，每個人都會貼長文件。你請 AI 先幫你估要多少記憶體。三種問法選一個：',
    options: [
      {
        text: '「這個模型要多少記憶體？」',
        ok: false,
        why: '第 01 節說過：上下文越長、人越多，KV cache 越大。你沒說要貼多長、幾個人一起用，KV cache 這一塊它只能自己假設，估出來的數字跟你的實際用法對不上。',
      },
      {
        text: '「用了 Flash Attention 之後，記憶體還會不夠嗎？」',
        ok: false,
        why: '這是先猜好解法再問。Flash Attention 省的是計算時的搬運，不會讓權重或 KV cache 變小，問不出你真正要的那筆帳。',
      },
      {
        text: '「我要讓幾個人同時貼長文件，請分開估權重和 KV cache 各要多少，寫出你假設的文件長度和人數。」',
        ok: true,
        why: '把用途講清楚，它才會算 KV cache；要它分開列、寫出假設，你收貨時就看得出有沒有漏掉哪一筆，假設和你的實際情況對不對得上。',
      },
    ],
  },
  {
    id: 'draft',
    tag: '三種做法選一個',
    q: '你要替一個大模型開投機解碼，得挑一個草稿模型幫它先猜。三個候選選一個：',
    options: [
      {
        text: '小很多的模型：猜得沒那麼準，但猜得非常快',
        ok: true,
        why: '第 03 節的草稿模型要比大模型小 10 倍以上。草稿猜得快，大模型一次驗完就能收好幾個字；猜錯的位置大模型自己重來，結果不會變差。',
      },
      {
        text: '跟大模型差不多大的模型：猜得最準',
        ok: false,
        why: '猜得準，但草稿模型自己就跟大模型一樣慢。猜那幾個字花的時間，幾乎等於大模型自己寫出來，省下來的時間被吃掉，帳就垮了。',
      },
      {
        text: '不挑了，草稿模型只會拉低品質，直接用大模型最保險',
        ok: false,
        why: '第 03 節說過：猜對照收、猜錯的位置由大模型重來，最後的結果跟沒開時一樣。草稿模型影響的是快慢，不是品質。',
      },
    ],
  },
  {
    id: 'draft-task',
    tag: '看到什麼代表什麼',
    q: '開了投機解碼之後，請模型產生 JSON 格式的資料明顯變快；請它寫詩，速度卻幾乎沒變。這代表什麼？',
    options: [
      {
        text: '投機解碼在寫詩時沒有生效，設定有問題',
        ok: false,
        why: '有沒有生效，要看草稿模型猜對多少。寫詩本來就難猜，猜錯的位置大模型要重來，加速自然很少。',
      },
      {
        text: '正常：JSON 這類可預測的文字草稿猜得中，寫詩難猜，賺得少',
        ok: true,
        why: '第 03 節說過：程式碼、JSON 這類可預測的文字，草稿模型猜對的比例高、賺最多；創意寫作猜不中，就不划算。',
      },
      {
        text: '寫詩時大模型為了求快，交出來的詩品質變差了',
        ok: false,
        why: '投機解碼不會改變大模型最後交出的結果，猜錯的部分一律由大模型重來。它只影響快慢，不影響內容。',
      },
    ],
  },
  {
    id: 'moe',
    tag: '看到什麼代表什麼',
    q: '你請 AI 比較兩個模型。它說：這個 MoE 模型總參數很多，每次只啟用其中一小部分，所以算起來跟一個小模型差不多快；但記憶體要照總參數準備，跟大模型一樣多。這段說明合不合理？',
    options: [
      {
        text: '合理：算的時候只動到啟用的那一部分，但所有專家都要放在記憶體裡待命',
        ok: true,
        why: '這正是第 05 節那句重點：記憶體照總參數付，計算照啟用參數付。每個字只找其中幾個專家，但下一個字可能找別的專家，所以全部都得放著。',
      },
      {
        text: '不合理：只啟用一小部分，記憶體也應該只要準備那一部分',
        ok: false,
        why: '每個字用到的專家不一樣，沒輪到的專家也得隨時待命。記憶體要照總參數準備。',
      },
      {
        text: '不合理：參數那麼多，算起來一定跟大模型一樣慢',
        ok: false,
        why: '每次只啟用一小部分，真正要算的就只有那一部分，所以算起來接近小模型。這就是 MoE 要的效果。',
      },
    ],
  },
  {
    id: 'quant',
    tag: '交回來的東西能不能收',
    q: '你請 AI 把模型量化成 int4。它交回一個檔案，說大小只剩原本的四分之一左右。收貨時該怎麼判斷？',
    options: [
      {
        text: '檔案小了四分之三，就是成功了，直接收',
        ok: false,
        why: '檔案變小只說明壓了，沒說明壓得好不好。第 02 節說過，量化有捨入誤差，遇到離群值誤差會大很多；品質要另外看。',
      },
      {
        text: '不收：int4 壓得這麼狠，品質一定不能用',
        ok: false,
        why: '第 02 節說過，消費級顯卡跑得動 8B，靠的就是 int4 這一刀；你平常用的 GGUF 模型很多就是 4-bit。壓得狠不代表不能用，要看實際結果。',
      },
      {
        text: '問它用的是不是分組量化的現成格式（例如 GGUF），再拿幾題你的實際問題，比一比量化前後的回答',
        ok: true,
        why: '分組量化是主流格式躲開離群值的做法（第 02 節）；再用你自己的題目比前後的回答，品質有沒有掉，你親眼看得到。兩樣都對得上才收。',
      },
    ],
  },
];

const CSS = `
.gi { display: grid; gap: .9rem; }
.gi-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.gi-score { margin: 0; font-weight: 700; color: var(--ac-fg); }
.gi-list { display: grid; gap: .9rem; margin: 0; padding: 0; list-style: none; }
.gi-card { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.gi-tag { margin: 0; font-size: .8rem; font-weight: 700; color: var(--ac-accent); }
.gi-q { margin: 0; line-height: 1.65; color: var(--ac-fg); }
.gi-opts { display: grid; gap: .4rem; }
.gi-opt { display: flex; align-items: flex-start; gap: .5rem; min-height: 44px; padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .95rem; line-height: 1.5; text-align: left; cursor: pointer; }
.gi-opt:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.gi-opt:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.gi-opt b { flex: none; min-width: 1.2rem; color: var(--ac-fg-muted); }
.gi-opt[aria-pressed="true"].is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.gi-opt[aria-pressed="true"].is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gi-opt[aria-pressed="true"] b { color: var(--ac-fg); }
.gi-fb { margin: 0; padding: .55rem .75rem; border-left: 3px solid var(--ac-border-strong); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); line-height: 1.65; color: var(--ac-fg); }
.gi-fb[data-tone="ok"] { border-left-color: var(--ac-ok); }
.gi-fb[data-tone="bad"] { border-left-color: var(--ac-danger); }
.gi-fb strong { display: block; margin-bottom: .15rem; }
.gi-fb p { margin: .3rem 0 0; }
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

  const score = h('p', { class: 'gi-score', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const cards = CASES.map((c, n) => card(c, n));

  el.append(h('div', { class: 'gi' },
    h('div', { class: 'gi-top' }, score, reset),
    h('ol', { class: 'gi-list' }, cards.map((x) => x.el))));

  reset.addEventListener('click', () => { picks.reset(); renderAll(); });

  function card(c, n) {
    const fb = h('div', { class: 'gi-fb', hidden: true, 'aria-live': 'polite' });
    const btns = c.options.map((o, i) => {
      const b = h('button', { type: 'button', class: 'gi-opt', 'aria-pressed': 'false' }, h('b', {}, LETTERS[i]), h('span', {}, o.text));
      b.addEventListener('click', () => { picks.set({ ...picks.get(), [c.id]: i }); renderAll(); });
      return b;
    });
    const qid = `gi-q-${c.id}-${Math.random().toString(36).slice(2, 7)}`;
    const elCard = h('li', { class: 'gi-card' },
      h('p', { class: 'gi-tag' }, `情境 ${n + 1}／${CASES.length}・${c.tag}`),
      h('p', { class: 'gi-q', id: qid }, c.q),
      h('div', { class: 'gi-opts', role: 'group', 'aria-labelledby': qid }, btns),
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
