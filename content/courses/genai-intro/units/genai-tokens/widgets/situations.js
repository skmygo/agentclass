// 四個情境選做法：取代舊的「換你動手」。沿用舊題想練的三件事（沒看過的字怎麼切、同一題兩次答案不同、
// 拿鐵的最近鄰是拉麵），再加一題「token 數怎麼估」。每個選項點下去都有說明，答對答錯都說為什麼。
// 只用本單元前文出現過的名詞（token、tokenizer、embedding、語意搜尋、抽樣）；不出現參數名，也不要讀者算數字。

const CASES = [
  {
    id: 'unseen',
    tag: '看到什麼代表什麼',
    q: '你的新產品取了一個自創的名字「Qelmora」，這個字模型從來沒看過。你要把它寫進給 AI 的提示裡，會發生什麼事？',
    options: [
      {
        text: '模型會回報錯誤，要先把它換成常見的字',
        ok: false,
        why: 'tokenizer 不會因為沒看過就卡住。第 01 節說過：常見字串變成一整塊，罕見字串被切成碎塊。',
      },
      {
        text: '這個字會被直接略過，模型根本看不到',
        ok: false,
        why: '沒有東西被丟掉，只是切得比較碎。切成幾塊，模型就看到那幾塊。',
      },
      {
        text: '這個字會被切成幾塊比較小的 token，照樣送得進模型',
        ok: true,
        why: '沒看過的字就切得更碎，照樣切得出來，所以不會「不認識就炸掉」。代價是同一個字多用了幾個 token。',
      },
    ],
  },
  {
    id: 'count',
    tag: '三種做法選一個',
    q: '你要估一份中文客服文件送給 AI 要花多少錢。手上有三種估法，選一個：',
    options: [
      {
        text: '請 AI 用這個模型實際使用的 tokenizer 把文件切一次，回報 token 數',
        ok: true,
        why: '計費與上下文都照 token 數，最準的就是用同一個 tokenizer 真的切一次。收貨時看它有沒有說用的是哪個模型的 tokenizer：每家模型的刀工不一樣，用別家的切，數字就對不上。',
      },
      {
        text: '數字數，一個中文字算一個 token',
        ok: false,
        why: '計費照 token 算，而一個字切成幾塊由 tokenizer 決定。第 01 節的例子裡，15 個中文字切成 17 個 token，有的字還被剖成兩三塊。照字數估，帳會估得偏少。',
      },
      {
        text: '請 AI 看一眼文件，直接說一個大概的 token 數',
        ok: false,
        why: '沒有真的用 tokenizer 切過，給的只是一個估計，你也看不出準不準。要它真的切一次，並說明用的是哪個模型的 tokenizer。',
      },
    ],
  },
  {
    id: 'twice',
    tag: '看到什麼代表什麼',
    q: '你把同一個問題原封不動問了兩次。兩次回答的重點一樣，但用字不一樣。這代表什麼？',
    options: [
      {
        text: '模型出問題了，兩次裡面一定有一次是錯的',
        ok: false,
        why: '用字不同不等於有一次錯。第 04 節說過：同一題每次答案不完全一樣，是因為模型每一步都在抽樣。',
      },
      {
        text: '正常：模型一次吐一個 token，每一步都是抽樣，不是查表',
        ok: true,
        why: '每一步從「下一個 token 的機率分布」裡抽一個，抽到的不同，後面接的字就跟著不同。判斷能不能信，要看重點對不對、有沒有依據，而不是兩次的字句是否一模一樣。',
      },
      {
        text: '兩次送進去的內容其實不一樣，所以答案才不同',
        ok: false,
        why: '題目說了是原封不動問兩次，送進去的內容一樣。差別來自生成時的抽樣。',
      },
    ],
  },
  {
    id: 'latte',
    tag: '交回來的東西能不能收',
    q: '你用 embedding 做語意搜尋。搜「一杯熱拿鐵咖啡」，排第一的是「熱騰騰的拉麵」；同樣是食物的「草莓蛋糕」排在很後面。這份結果代表什麼？',
    options: [
      {
        text: '正常：embedding 比的是整句意思像不像，不是照你心中的分類歸類',
        ok: true,
        why: 'embedding 看的是整句意思的組合，「熱騰騰」這層意思也算在裡面，不是只看屬於哪一類。所以語意搜尋排第一的是「意思最像」的那一句，不保證是你以為的同一類；用它找資料時，結果要看過一眼再收。',
      },
      {
        text: '搜尋壞了：拿鐵應該先找到同屬食物的草莓蛋糕',
        ok: false,
        why: 'embedding 量的不是你心裡的分類目錄。第 02 節用的正是這組真向量：拿鐵的最近鄰就是拉麵。',
      },
      {
        text: '多搜幾次，排名就會換成草莓蛋糕第一',
        ok: false,
        why: '多搜幾次也不會變成照分類排：它量的本來就是意思的遠近，不是分類。',
      },
    ],
  },
];

const CSS = `
.gs { display: grid; gap: .9rem; }
.gs-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.gs-score { margin: 0; font-weight: 700; color: var(--ac-fg); }
.gs-list { display: grid; gap: .9rem; margin: 0; padding: 0; list-style: none; }
.gs-card { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.gs-tag { margin: 0; font-size: .8rem; font-weight: 700; color: var(--ac-accent); }
.gs-q { margin: 0; line-height: 1.65; color: var(--ac-fg); }
.gs-opts { display: grid; gap: .4rem; }
.gs-opt { display: flex; align-items: flex-start; gap: .5rem; min-height: 44px; padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .95rem; line-height: 1.5; text-align: left; cursor: pointer; }
.gs-opt:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.gs-opt:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.gs-opt b { flex: none; min-width: 1.2rem; color: var(--ac-fg-muted); }
.gs-opt[aria-pressed="true"].is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.gs-opt[aria-pressed="true"].is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gs-opt[aria-pressed="true"] b { color: var(--ac-fg); }
.gs-fb { margin: 0; padding: .55rem .75rem; border-left: 3px solid var(--ac-border-strong); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); line-height: 1.65; color: var(--ac-fg); }
.gs-fb[data-tone="ok"] { border-left-color: var(--ac-ok); }
.gs-fb[data-tone="bad"] { border-left-color: var(--ac-danger); }
.gs-fb strong { display: block; margin-bottom: .15rem; }
.gs-fb p { margin: .3rem 0 0; }
`;

const LETTERS = 'ABCD';

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);

  const picks = ctx.persist('picks', {
    default: {},
    version: 2,
    validate: (v) => v && typeof v === 'object' && !Array.isArray(v)
      && Object.entries(v).every(([k, i]) => CASES.some((c) => c.id === k && Number.isInteger(i) && i >= 0 && i < c.options.length)),
  });

  const score = h('p', { class: 'gs-score', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const cards = CASES.map((c, n) => card(c, n));

  el.append(h('div', { class: 'gs' },
    h('div', { class: 'gs-top' }, score, reset),
    h('ol', { class: 'gs-list' }, cards.map((x) => x.el))));

  reset.addEventListener('click', () => { picks.reset(); renderAll(); });

  function card(c, n) {
    const fb = h('div', { class: 'gs-fb', hidden: true, 'aria-live': 'polite' });
    const btns = c.options.map((o, i) => {
      const b = h('button', { type: 'button', class: 'gs-opt', 'aria-pressed': 'false' }, h('b', {}, LETTERS[i]), h('span', {}, o.text));
      b.addEventListener('click', () => { picks.set({ ...picks.get(), [c.id]: i }); renderAll(); });
      return b;
    });
    const qid = `gs-q-${c.id}-${Math.random().toString(36).slice(2, 7)}`;
    const elCard = h('li', { class: 'gs-card' },
      h('p', { class: 'gs-tag' }, `情境 ${n + 1}／${CASES.length}・${c.tag}`),
      h('p', { class: 'gs-q', id: qid }, c.q),
      h('div', { class: 'gs-opts', role: 'group', 'aria-labelledby': qid }, btns),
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
