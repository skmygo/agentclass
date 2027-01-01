// 六個情境選做法：取代舊的「換你動手」。沿用舊題想練的三件事（取回的段落是不是越多越好、
// 只取一段什麼問題答不完整、手冊沒寫的事靠什麼擋住編造），改成不用看數字的判斷；
// 再加三題：怎麼交代 AI 做手冊問答、附了出處的回答怎麼收、什麼時候才需要 GraphRAG。
// 每個選項點下去都有說明，答對答錯都說為什麼。只用本單元前文出現過的名詞，不出現參數名。

const CASES = [
  {
    id: 'how-many',
    tag: '兩種做法選一個',
    q: '你用咖啡機手冊做了 RAG，檢索時取回跟問題最像的 3 段。同事建議改成一次取回很多段，「資訊越多，回答越完整」。你怎麼看？',
    options: [
      {
        text: '同意，取回越多段越好，反正全部貼進 prompt',
        ok: false,
        why: '第 03 節說檢索是依照跟問題像不像排好順序再取前幾段。越往後面的段落跟問題越不像，取得越多，貼進 prompt 的無關內容也越多，不會讓回答更完整。',
      },
      {
        text: '不一定。排在後面的段落跟問題越來越不像，取夠回答這個問題的幾段就好；想確認時，請 AI 把取回的每一段列出來，看後面幾段還跟問題有沒有關係',
        ok: true,
        why: '檢索是照「誰跟它最像」排序（第 02、03 節），後面的段落越來越偏題。要不要多取，看的是多取的那幾段還有沒有用，請 AI 把段落列出來就看得到。',
      },
      {
        text: '改成只取 1 段最省，也最準',
        ok: false,
        why: '省是省了，但有些問題的答案分在好幾段裡，只取一段就接不完整（下一個情境會遇到）。取幾段要看問題，不是越少越好。',
      },
    ],
  },
  {
    id: 'top-one',
    tag: '看到什麼代表什麼',
    q: '你把檢索設成只取回跟問題最像的 1 段，再問兩個問題。「保固期多久」答得出來；「從第一次使用到日常除垢，整個保養要做哪些事」只答出其中一部分，其他的說手冊中沒有提到。這代表什麼？',
    options: [
      {
        text: '第二題的答案分在手冊的好幾段裡，只給一段就只接得起一部分；這種問題要多取幾段',
        ok: true,
        why: '「保固期多久」只問一件事，答案在一段裡就夠。首次使用和除垢在手冊裡是分開寫的，只取一段，模型手上只有一部分資料，說其他的「手冊中沒有提到」是照規則老實回答，要補的是多給幾段。',
      },
      {
        text: '模型在第二題開始幻覺了，要換一個模型',
        ok: false,
        why: '幻覺是自信地編出不存在的事（第 01 節）。這裡它只回答了拿到的那一段，其他的明說查不到，正是第 03 節那條規則要的行為。問題出在給它的段落太少，不是模型。',
      },
      {
        text: '手冊本來就沒寫保養流程，第二題怎麼做都答不了',
        ok: false,
        why: '開場的實測紀錄裡，首次使用和除垢在手冊裡都有寫，有 RAG 的版本答得出來。答不完整是因為只取了一段，不是手冊沒寫。',
      },
    ],
  },
  {
    id: 'not-in-manual',
    tag: '推推看會怎樣',
    q: '有人問了一件手冊完全沒寫的事：「這台能不能做冰滴咖啡？」檢索照常執行。先推推看：檢索會交回什麼？靠什麼讓回答不變成編造？',
    options: [
      {
        text: '檢索會交回空的，模型沒拿到段落，自然就不會回答',
        ok: false,
        why: '檢索做的是「把所有段落依照跟問題像不像排序，取前幾段」（第 03 節）。再不相關，總有幾段排在最前面，所以它不會交回空的。',
      },
      {
        text: '把取回的段落加多，總會找到寫冰滴的那一段',
        ok: false,
        why: '手冊沒寫，取再多段也找不到，只會貼進更多無關的內容，讓模型更有材料可以拼湊。',
      },
      {
        text: '檢索照樣會交回幾段「最像」但其實無關的段落；擋住編造靠的是 prompt 裡那條規則：手冊裡沒有的資訊，要說「手冊中沒有提到」',
        ok: true,
        why: '第 03 節說，那句規則把模型從「編一個答案」扳成「承認查不到」。檢索只負責排序，一定會交回段落；段落跟問題無關時，要靠這條規則讓它明說查不到。',
      },
    ],
  },
  {
    id: 'ask-ai',
    tag: '怎麼跟 AI 講',
    q: '你要請 AI 幫你把公司的產品手冊做成問答機器人。三種交代選一個：',
    options: [
      {
        text: '「請把手冊內容記熟，回答時小心，不要亂講。」',
        ok: false,
        why: '第 01 節說模型的記憶是模糊的統計，也不知道自己在編。要求它小心，擋不住自信的編造；要做的是讓它每次回答前先查手冊。',
      },
      {
        text: '「請用 RAG 做：手冊切成一段講一件事的段落存進向量資料庫；回答只能根據檢索到的段落，要標出出處，段落裡沒有的就說『手冊中沒有提到』。做完用一題手冊有寫、一題手冊沒寫的問題各跑一次給我看。」',
        ok: true,
        why: '這段話把第 03 節的五步都交代到了：怎麼切塊、從哪裡檢索、照段落回答、查無則明說。最後要它用一題有寫、一題沒寫的問題各跑一次，你就看得到它會不會標出處、會不會老實說查不到。',
      },
      {
        text: '「請把手冊存進向量資料庫，做好告訴我。」',
        ok: false,
        why: '存進去只是第 03 節的前兩步。沒交代回答要根據段落、要標出處、查無要明說，也沒說怎麼驗收，它說「做好了」你也不知道該看哪裡。',
      },
    ],
  },
  {
    id: 'check-source',
    tag: '交回來的東西能不能收',
    q: '你問 RAG 問答機器人「除垢燈亮了怎麼辦」，它回了一段步驟，最後寫著「根據手冊【段落 3】」。怎麼決定能不能信？',
    options: [
      {
        text: '打開它標的那一段對一下：步驟是不是段落裡真的有寫，有沒有多出段落裡沒有的東西',
        ok: true,
        why: '第 01 節說有 RAG 的回答可信，是因為能指出處。出處的用處就是讓你對得回去：段落裡有寫的才收，多出來的那幾句要問它從哪裡來。',
      },
      {
        text: '語氣篤定、步驟列得整齊，還附了出處，就可以收',
        ok: false,
        why: '第 01 節開場的表格說過，編出來的答案一樣語氣自信、格式漂亮。出處要對過才算數，光有「段落 3」這幾個字不代表內容真的出自那一段。',
      },
      {
        text: '請它再回答一次，兩次的步驟一樣就收',
        ok: false,
        why: '兩次一樣只代表它回答得很穩定，不代表內容出自手冊。要確認的是回答和段落對不對得上，所以要拿段落來對。',
      },
    ],
  },
  {
    id: 'graphrag',
    tag: '該選哪一種做法',
    q: '你有兩個問答需求。甲：「咖啡機除垢燈亮了怎麼辦？」乙：「公司三年來的會議紀錄裡，策略是怎麼一步步轉變的？」哪一個才值得考慮 GraphRAG？',
    options: [
      {
        text: '兩個都用 GraphRAG，越進階越好',
        ok: false,
        why: '第 04 節說 GraphRAG 建圖譜要用模型抽實體和關係，語料大時不便宜。先把基本 RAG 做穩，真的撞到牆再升級。',
      },
      {
        text: '甲，因為操作步驟最怕講錯',
        ok: false,
        why: '甲的答案在手冊的一段裡，基本 RAG 查到那一段就答得了（開場的除垢問題就是這樣答對的）。怕講錯要做的是查無則明說、標出處，不是換 GraphRAG。',
      },
      {
        text: '乙：答案散在很多份紀錄裡，要先把前後關係接起來才看得出全貌；甲查到一段就答得了，基本 RAG 就夠',
        ok: true,
        why: '第 04 節說基本 RAG 的弱點是答案散在很多段、要先接起關係的問題，幾段各自為政接不出全貌，這正是 GraphRAG 要解的事。甲不是這種問題。',
      },
    ],
  },
];

const CSS = `
.grg { display: grid; gap: .9rem; }
.grg-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.grg-score { margin: 0; font-weight: 700; color: var(--ac-fg); }
.grg-list { display: grid; gap: .9rem; margin: 0; padding: 0; list-style: none; }
.grg-card { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.grg-tag { margin: 0; font-size: .8rem; font-weight: 700; color: var(--ac-accent); }
.grg-q { margin: 0; line-height: 1.65; color: var(--ac-fg); }
.grg-opts { display: grid; gap: .4rem; }
.grg-opt { display: flex; align-items: flex-start; gap: .5rem; min-height: 44px; padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .95rem; line-height: 1.5; text-align: left; cursor: pointer; }
.grg-opt:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.grg-opt:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.grg-opt b { flex: none; min-width: 1.2rem; color: var(--ac-fg-muted); }
.grg-opt[aria-pressed="true"].is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.grg-opt[aria-pressed="true"].is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.grg-opt[aria-pressed="true"] b { color: var(--ac-fg); }
.grg-fb { margin: 0; padding: .55rem .75rem; border-left: 3px solid var(--ac-border-strong); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); line-height: 1.65; color: var(--ac-fg); }
.grg-fb[data-tone="ok"] { border-left-color: var(--ac-ok); }
.grg-fb[data-tone="bad"] { border-left-color: var(--ac-danger); }
.grg-fb strong { display: block; margin-bottom: .15rem; }
.grg-fb p { margin: .3rem 0 0; }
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

  const score = h('p', { class: 'grg-score', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const cards = CASES.map((c, n) => card(c, n));

  el.append(h('div', { class: 'grg' },
    h('div', { class: 'grg-top' }, score, reset),
    h('ol', { class: 'grg-list' }, cards.map((x) => x.el))));

  reset.addEventListener('click', () => { picks.reset(); renderAll(); });

  function card(c, n) {
    const fb = h('div', { class: 'grg-fb', hidden: true, 'aria-live': 'polite' });
    const btns = c.options.map((o, i) => {
      const b = h('button', { type: 'button', class: 'grg-opt', 'aria-pressed': 'false' }, h('b', {}, LETTERS[i]), h('span', {}, o.text));
      b.addEventListener('click', () => { picks.set({ ...picks.get(), [c.id]: i }); renderAll(); });
      return b;
    });
    const qid = `grg-q-${c.id}-${Math.random().toString(36).slice(2, 7)}`;
    const elCard = h('li', { class: 'grg-card' },
      h('p', { class: 'grg-tag' }, `情境 ${n + 1}／${CASES.length}・${c.tag}`),
      h('p', { class: 'grg-q', id: qid }, c.q),
      h('div', { class: 'grg-opts', role: 'group', 'aria-labelledby': qid }, btns),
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
