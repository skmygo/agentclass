// 六個情境選做法：取代舊的「換你動手」。沿用舊題想練的三件事（知識和歷史怎麼瘦身、
// 量大到什麼程度 context engineering 非做不可、歷史摘要交回來怎麼確認沒摘壞），改成不用算數字的判斷；
// 再加三題：什麼情況用 vibe coding、AI 代理回報「已完成」怎麼收、需求改了怎麼依 spec-driven 的方式交代。
// 每個選項點下去都有說明，答對答錯都說為什麼。只用本單元前文出現過的名詞，不出現參數名。

const CASES = [
  {
    id: 'trim-context',
    tag: '三種做法選一個',
    q: '你的客服 AI 每一輪都把整份產品手冊和從頭到尾的對話紀錄一起送出去。你想讓每一輪用的 token 少一點，回答又不要變差。三種做法選一個：',
    options: [
      {
        text: '換一個上下文窗更大的模型，照樣全部塞進去',
        ok: false,
        why: '上下文窗變大只是塞得下，不會比較省。第 03 節說塞越多不等於答越好，而且每個 token 都要錢。',
      },
      {
        text: '手冊只放跟這個問題相關的段落；前面的對話做成摘要，最近幾輪保留原文',
        ok: true,
        why: '這就是第 03 節表格的前兩列：知識只給相關段，歷史用摘要加最近幾輪原文。兩邊都瘦下來，無關的內容變少，模型被雜訊帶偏的機會也跟著降。',
      },
      {
        text: '手冊整份拿掉，對話只留使用者最後一句話',
        ok: false,
        why: '省過頭了。模型不知道產品規定，也看不到使用者前面講過的事。第 03 節要的是「最小的正確資訊」，少到不正確就不算省。',
      },
    ],
  },
  {
    id: 'scale',
    tag: '什麼時候非做不可',
    q: '有兩個用到 AI 的地方。甲是你自己偶爾問幾句的小助手；乙是公司的客服，一天上萬輪，每一輪都要附上大份文件和很長的對話。哪一個最該先花力氣做 context engineering？',
    options: [
      {
        text: '乙：每一輪都要付一次，文件大、對話長、量又大，省下的每一點都會一直乘上去',
        ok: true,
        why: '第 03 節說每輪對話都付一次，乘上流量就是月底帳單的差距。大文件、長對話、大流量三樣都在乙身上，這時 context engineering 就從可有可無變成非做不可。',
      },
      {
        text: '甲：自己出錢的更要省',
        ok: false,
        why: '甲一天只問幾句，每一輪多花的 token 乘上去還是很少。做了不會錯，但不是最該先做的地方。',
      },
      {
        text: '兩個都不用做，挑上下文窗夠大的模型就好',
        ok: false,
        why: '塞得下不代表該塞。第 03 節說每個 token 都要錢，無關的內容還會把模型帶偏。乙每天上萬輪，這筆帳不會因為窗變大就消失。',
      },
    ],
  },
  {
    id: 'summary',
    tag: '交回來的東西能不能收',
    q: '客服對話已經很長，你請 AI 把前面的對話做成摘要，之後每一輪改送摘要，不再送全文。它交回一段三行的摘要。你怎麼決定能不能換上去？',
    options: [
      {
        text: '摘要越短越省，三行就直接換上去',
        ok: false,
        why: '短是為了省 token，但摘要本來就是挑重點、丟細節，丟掉的可能正好是之後會用到的東西。沒對照原文就換上去，要等出事了才會發現。',
      },
      {
        text: '請 AI 再摘一次，兩次的內容差不多就換上去',
        ok: false,
        why: '兩次差不多，只代表說法一致，不代表重要的細節都在。要確認的是摘要和原文對不對得上，所以要拿原文來對。',
      },
      {
        text: '拿原文對一下：訂單編號、金額、客人已經答應或拒絕的事，這些之後會用到的細節還在不在；最近幾輪照樣保留原文',
        ok: true,
        why: '摘要省 token 的代價，是細節可能在挑重點時被丟掉。換上去之前先確認之後會用到的東西都還在，最近幾輪照第 03 節的做法留原文，剛講過的事就不會被摘掉。',
      },
    ],
  },
  {
    id: 'pick-style',
    tag: '該用哪一種做法',
    q: '你想要一個只有自己用的小工具：貼上這個月的發票金額，算出總額。算錯了一眼看得出來，重做也只要幾分鐘。三種做法選一個：',
    options: [
      {
        text: '先寫完整的規格、拆好任務清單，再讓 AI 依規格實作',
        ok: false,
        why: '先寫規格是有成本的。第 04 節說多人維護、有合規要求的東西才值得付這個成本；自己用、改壞了重來就好的小工具，用不到這麼重的流程。',
      },
      {
        text: '用 vibe coding：講人話讓 AI 寫，每一輪自己跑跑看、對一下總額',
        ok: true,
        why: '第 01 節說，改壞的代價小、對錯一眼看得出來的東西，vibe coding 是最快的路。不過每一輪都要自己動手驗，這是它的安全邊界。',
      },
      {
        text: '用 vibe coding，AI 寫完不用跑，直接拿去用',
        ok: false,
        why: 'vibe coding 可以不讀程式碼，但不能不驗。第 01 節的迴圈裡，人每一輪都動手跑一次。不跑就不知道總額對不對。',
      },
    ],
  },
  {
    id: 'done',
    tag: '交回來的東西能不能收',
    q: '你請 AI 代理幫報帳工具加一個功能。專案的 CLAUDE.md 寫著「測試全部通過才算完成」。它回覆「已完成」。怎麼收？',
    options: [
      {
        text: '請它附上測試跑完的結果，確認全部通過，再照你要的行為自己試一兩次',
        ok: true,
        why: '第 02 節把「做完」定義成可以驗證的條件。收貨看的是條件有沒有達到：測試通過有結果可以看，你要的行為試了就知道。',
      },
      {
        text: '它說完成就收，CLAUDE.md 已經寫了要跑測試',
        ok: false,
        why: '它多半照規則跑過了，但收貨要看的是結果，不是一句「已完成」。第 02 節設驗收條件，就是為了讓「做完」有東西可以對。',
      },
      {
        text: '自己把程式碼從頭到尾逐行讀一遍才收',
        ok: false,
        why: '讀過不等於跑過，而且這樣會把 AI 省下的時間全部花回去。第 02 節的做法是對著驗收條件看結果，不是靠人逐行讀。',
      },
    ],
  },
  {
    id: 'change-rule',
    tag: '怎麼跟 AI 講',
    q: '你的報帳工具是用 spec-driven 的方式做的，規格裡寫著「超過部門上限的單據要標記為待主管覆核，並通知主管」。現在公司決定：這種單據也要通知財務。三種交代選一個：',
    options: [
      {
        text: '「程式裡通知主管那一段，順便加上通知財務。」',
        ok: false,
        why: '只改程式、沒改規格，規格就不再是唯一真相源。下次有人（或 AI）對著規格驗收，這個新行為在規格裡找不到依據。',
      },
      {
        text: '「先照舊改程式，之後有空再請你把規格補上。」',
        ok: false,
        why: '順序反了。第 04 節說需求變更先改 spec，再依 spec 改實作。事後補的規格只是照著程式抄一遍，說明不了「為什麼該這樣」。',
      },
      {
        text: '「先把規格裡超過上限那一條改成也要通知財務，給我看過；再依新規格改程式，最後對照規格驗收，說明每個情境對應哪一段改動。」',
        ok: true,
        why: '這就是第 04 節的順序：規格在前、實作在後、驗收對規格。你先看過改好的規格，確定寫的是你要的；最後對照規格驗收，交回來你知道要看哪裡。',
      },
    ],
  },
];

const CSS = `
.gd { display: grid; gap: .9rem; }
.gd-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.gd-score { margin: 0; font-weight: 700; color: var(--ac-fg); }
.gd-list { display: grid; gap: .9rem; margin: 0; padding: 0; list-style: none; }
.gd-card { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.gd-tag { margin: 0; font-size: .8rem; font-weight: 700; color: var(--ac-accent); }
.gd-q { margin: 0; line-height: 1.65; color: var(--ac-fg); }
.gd-opts { display: grid; gap: .4rem; }
.gd-opt { display: flex; align-items: flex-start; gap: .5rem; min-height: 44px; padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .95rem; line-height: 1.5; text-align: left; cursor: pointer; }
.gd-opt:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.gd-opt:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.gd-opt b { flex: none; min-width: 1.2rem; color: var(--ac-fg-muted); }
.gd-opt[aria-pressed="true"].is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.gd-opt[aria-pressed="true"].is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gd-opt[aria-pressed="true"] b { color: var(--ac-fg); }
.gd-fb { margin: 0; padding: .55rem .75rem; border-left: 3px solid var(--ac-border-strong); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); line-height: 1.65; color: var(--ac-fg); }
.gd-fb[data-tone="ok"] { border-left-color: var(--ac-ok); }
.gd-fb[data-tone="bad"] { border-left-color: var(--ac-danger); }
.gd-fb strong { display: block; margin-bottom: .15rem; }
.gd-fb p { margin: .3rem 0 0; }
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

  const score = h('p', { class: 'gd-score', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const cards = CASES.map((c, n) => card(c, n));

  el.append(h('div', { class: 'gd' },
    h('div', { class: 'gd-top' }, score, reset),
    h('ol', { class: 'gd-list' }, cards.map((x) => x.el))));

  reset.addEventListener('click', () => { picks.reset(); renderAll(); });

  function card(c, n) {
    const fb = h('div', { class: 'gd-fb', hidden: true, 'aria-live': 'polite' });
    const btns = c.options.map((o, i) => {
      const b = h('button', { type: 'button', class: 'gd-opt', 'aria-pressed': 'false' }, h('b', {}, LETTERS[i]), h('span', {}, o.text));
      b.addEventListener('click', () => { picks.set({ ...picks.get(), [c.id]: i }); renderAll(); });
      return b;
    });
    const qid = `gd-q-${c.id}-${Math.random().toString(36).slice(2, 7)}`;
    const elCard = h('li', { class: 'gd-card' },
      h('p', { class: 'gd-tag' }, `情境 ${n + 1}／${CASES.length}・${c.tag}`),
      h('p', { class: 'gd-q', id: qid }, c.q),
      h('div', { class: 'gd-opts', role: 'group', 'aria-labelledby': qid }, btns),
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
