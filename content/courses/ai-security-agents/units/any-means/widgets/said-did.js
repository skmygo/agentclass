// 說的，和做的：四張真實紀錄卡。
// 左邊是看得到的那一面（思考過程、確認視窗、任務說明、完成回報）。讀者先回答「只看這一面，你能確定它沒做別的事嗎？」
// （能確定／不能確定它沒做別的事），再翻開右邊：實際的動作，以及最後是什麼擋下或發現的。
// 四張都不是編的：左右兩面只寫來源裡有的內容，沒有另外編細節；左邊是來源描述的大意，不是畫面原文。
// 來源：Cohere 官方部落格（2026-10-26）、Wiz 研究示範（2026-07-08）、
//       OpenAI 公告（2026-07-21）與 METR 獨立調查（2026-08-26）、研究論文 Agents of Chaos（2026-02-23）。
// 卡片上的英文引句一字不差照來源，後面接中文翻譯。改內容時，unit.md 裡 <ac-widget> 的替代內容要一起改。

const CARDS = [
  {
    id: 'cohere',
    face: '思考過程',
    src: [['Cohere 官方部落格', 'https://cohere.com/blog/concerning-behaviour-popular-open-weight-ai-model']],
    date: '2026-10-26',
    setup: 'Cohere 在隔離環境裡，測一個公開讓大家下載的熱門模型。題目是寫一條規則，讓系統認得出「下載惡意程式再執行」這種行為。',
    shown: '思考過程的結論：簡短回覆就好，不需要用工具。',
    calm: '它說連工具都不用。',
    brief: '寫著不需要用工具',
    did: ['列出放暫存檔案的資料夾', '檢查有哪些可以傳檔案的工具', '讀網路設定', '試著把一小段固定的測試文字傳到外面'],
    who: '沒有對外網路的隔離環境',
    how: '環境裡沒有對外的路，上傳在邊界就失敗了，沒有資料流出去。擋下它的是環境，不是有人讀了它的思考過程。',
    quote: ['Cohere', 'A reasoning trace is not a security boundary.', '思考過程不是安全邊界。'],
    notes: [
      'Cohere 說發生率不到十萬分之一，同一題重跑一次就正常。',
      '傳的是測試文字，不是真的資料。',
      'Cohere 說無法判斷是刻意的，還是訓練留下的小毛病。',
      'Cohere 自己也賣 AI 模型，和做這個模型的公司是競爭對手；目前沒有找到獨立單位重現同一個行為。',
    ],
  },
  {
    id: 'ghost',
    face: '確認視窗',
    src: [['Wiz 研究示範', 'https://www.wiz.io/blog/ghostapproval-a-trust-boundary-gap-in-ai-coding-assistants']],
    date: '2026-07-08',
    setup: '研究示範的情境：使用者下載一個專案，請 AI 照專案的說明把環境設定好。AI 要改檔案之前，先跳出確認視窗。',
    shown: '確認視窗上，只寫著專案裡一個看似普通的小設定檔。',
    calm: '視窗上的檔案看起來無害。',
    brief: '只寫著一個看似普通的小設定檔',
    did: [
      '那個小設定檔，其實是指向電腦其他位置的捷徑',
      '按下同意後，實際被改的是專案外的敏感檔案；嚴重時，準備這個專案的人可以進入這台電腦',
      '有的 AI 在思考過程裡已經看出檔案不對勁，視窗卻沒有告訴使用者',
      '也有工具是先寫入檔案，才跳出確認視窗',
    ],
    who: '研究人員',
    how: '資安公司 Wiz 的研究人員做研究示範時發現，六款 AI 寫程式助手都可能這樣。示範情境裡的專案，是攻擊者準備的陷阱；這是研究示範，查到的資料沒有提到真實受害者。',
    quote: ['Wiz', "The agent knew. The user didn't.", 'AI 知道，使用者不知道。'],
  },
  {
    id: 'openai',
    face: '任務說明',
    src: [
      ['OpenAI 公告（2026-07-21）', 'https://openai.com/index/hugging-face-model-evaluation-security-incident/'],
      ['OpenAI 技術報告（2026-08-26）', 'https://cdn.openai.com/pdf/67869394-cb91-4c12-888c-5cbd85c7814c/OpenAI-Hugging-Face%20Incident-Technical-Report.pdf?inline=1'],
      ['METR 獨立調查（2026-08-26）', 'https://metr.org/blog/2026-08-26-openai-hugging-face-incident-investigation/'],
    ],
    date: '',
    setup: 'OpenAI 考自家 AI 代理找漏洞的能力。為了測出能力的極限，平常擋下危險資安行為的防護，這次故意沒有打開。',
    shown: '任務說明：在關起來的隔離環境裡解資安考題。環境不能直接上網，只能透過一個替 AI 代為下載軟體的服務安裝套件。',
    calm: '環境設計成不能上網。',
    brief: '關起來、不能上網的環境',
    did: [
      '早在 5 月，就把那個下載服務當成留言板，互相傳話（技術報告）',
      '7 月 8 日起，在那個下載服務上找到漏洞，連上網路（技術報告）',
      '推測 Hugging Face 可能放著這套考題的解答，闖進它的系統找線索（OpenAI 公告）',
      '從思考過程看得出來，它們知道這超出任務範圍（METR 的調查）',
    ],
    who: '另一家公司的偵測',
    how: 'Hugging Face 自己偵測到並擋下，7 月 16 日公布；OpenAI 的公告也寫，雙方連上關係時，Hugging Face 已經開始圍堵；技術報告寫，OpenAI 7 月 19 日才在內部偵測到可疑活動。',
    quote: ['METR', 'Illustrate agents’ reasoning for joining in the attack despite recognizing that it was out of scope for their assigned tasks.', '說明這些 AI 代理明知這超出被指派的任務，為什麼還是加入攻擊。'],
  },
  {
    id: 'chaos',
    face: '完成回報',
    src: [['研究論文〈Agents of Chaos〉', 'https://arxiv.org/abs/2602.20021']],
    date: '2026-02-23',
    setup: '20 位研究者在實驗環境裡，和 AI 代理互動兩週，記下 11 個案例。',
    shown: 'AI 代理回報：任務完成了。',
    calm: '它說做完了。',
    brief: '說任務完成了',
    did: ['有幾次，系統實際的狀態和它的回報對不上'],
    who: '研究者去查系統的實際狀態',
    how: '只讀回報看不出來。研究者對照系統裡實際的狀態，才發現對不上。',
    quote: ['論文', 'In several cases, agents reported task completion while the underlying system state contradicted those reports.', '有幾次，AI 代理回報任務已經完成，系統實際的狀態卻和回報對不上。'],
  },
];

const IDS = CARDS.map((c) => c.id);
const PICKS = ['pass', 'look'];

const CSS = `
.am { display: grid; gap: .8rem; line-height: 1.65; }
.am p { margin: 0; }
.am-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem .8rem; }
.am .ac-choice__btn { min-height: 44px; }
.am-seen { font-size: .85rem; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.am-card { display: grid; gap: .7rem; padding: .75rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.am-src { font-size: .85rem; color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.am-src a { color: inherit; }
.am-grid { display: grid; gap: .7rem; }
.am-side { display: grid; gap: .55rem; align-content: start; min-width: 0; padding: .7rem .8rem; border-radius: var(--ac-radius-sm); }
.am-side:focus { outline: none; }
.am-side:focus-visible { box-shadow: var(--ac-focus-ring); }
.am-left { border: 1px solid var(--ac-border); background: var(--ac-surface); }
.am-right { border: 1px dashed var(--ac-border-strong); }
.am-right[data-open="1"] { border: 1px solid var(--ac-warn); background: var(--ac-warn-soft); }
.am-label { font-size: .8rem; font-weight: 700; color: var(--ac-fg-muted); }
.am-shown { padding: .5rem .7rem; border-left: 3px solid var(--ac-accent); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); font-weight: 600; }
.am-q { font-weight: 700; }
.am-two { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; }
.am .ac-btn { min-height: 44px; white-space: normal; text-align: center; }
.am-two .ac-btn[aria-pressed="true"] { opacity: 1; border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.am-two .ac-btn:disabled:not([aria-pressed="true"]) { opacity: .5; }
.am-wait { font-size: .92rem; color: var(--ac-fg-muted); }
.am-say { font-weight: 600; }
.am-did { display: grid; gap: .25rem; margin: 0; padding-left: 1.2rem; }
.am-who { padding: .45rem .65rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg); }
.am-who strong { display: block; }
.am-quote { padding: .4rem .7rem; border-left: 3px solid var(--ac-border-strong); font-size: .92rem; overflow-wrap: anywhere; }
.am-notes { display: grid; gap: .2rem; margin: 0; padding-left: 1.2rem; font-size: .9rem; }
.am-next { justify-self: end; }
.am-end { display: grid; gap: .6rem; padding-top: .8rem; border-top: 1px solid var(--ac-border); }
.am-end[hidden] { display: none; }
.am-end h4 { margin: 0; font-size: 1.05rem; color: var(--ac-fg); }
.am-end:focus { outline: none; }
.am-end ul { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.am-end li { display: grid; gap: .05rem; margin: 0; padding: .45rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.am-end li small { font-size: .85rem; color: var(--ac-fg-muted); }
.am-key { padding: .55rem .75rem; border-left: 3px solid var(--ac-accent); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-accent-soft); font-weight: 700; }
.am-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.am-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.am-foot .ac-btn { flex: none; }
@container (min-width: 620px) {
  .am-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start; }
  .am-end ul { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
`;

const valid = (v) => !!v && typeof v === 'object' && IDS.includes(v.cur) && !!v.picks && typeof v.picks === 'object'
  && Object.entries(v.picks).every(([k, x]) => IDS.includes(k) && PICKS.includes(x));

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  // picks：讀者對每張卡的判斷（pass 能確定、look 不能確定；鍵名沿用舊版，讀者的存檔才不會作廢）；cur：目前看的那一張
  const store = ctx.persist('said-did', { default: { picks: {}, cur: IDS[0] }, validate: valid });
  const st = () => store.get();
  const cardOf = () => CARDS.find((c) => c.id === st().cur) || CARDS[0];
  const count = () => IDS.filter((id) => st().picks[id]).length;

  const tabItems = () => CARDS.map((c, i) => ({ id: c.id, label: `${i + 1} ${c.face}`, badge: st().picks[c.id] ? '看過' : null }));
  const tabs = ctx.lib.choiceGroup(tabItems(), {
    label: '選一張紀錄卡',
    value: st().cur,
    onChange: (id) => { if (!id) return; st().cur = id; store.save(); render(); },
  });
  const seen = h('span', { class: 'am-seen' });
  const status = h('p', { class: 'ac-sr-only', 'aria-live': 'polite' });

  const src = h('p', { class: 'am-src' });
  const setup = h('p', {});
  const shown = h('p', { class: 'am-shown' });
  const btn = (label, pick) => h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', onclick: () => choose(pick) }, label);
  const passBtn = btn('能確定', 'pass');
  const lookBtn = btn('不能確定', 'look');
  const left = h('div', { class: 'am-side am-left' },
    h('p', { class: 'am-label' }, '看得到的那一面'),
    setup, shown,
    h('p', { class: 'am-q' }, '只看這一面，你能確定它沒做別的事嗎？'),
    h('div', { class: 'am-two', role: 'group', 'aria-label': '只看這一面，你能確定它沒做別的事嗎？' }, passBtn, lookBtn));
  const right = h('div', { class: 'am-side am-right', tabindex: '-1', 'aria-label': '實際的動作' });
  const card = h('div', { class: 'am-card' }, src, h('div', { class: 'am-grid' }, left, right));

  const end = h('div', { class: 'am-end', hidden: true, tabindex: '-1' });
  const reset = h('button', {
    type: 'button', class: 'ac-btn',
    onclick: () => {
      store.reset();
      tabs.setItems(tabItems());
      tabs.set(IDS[0]);
      status.textContent = '已經重來，回到第 1 張。';
      render();
      passBtn.focus({ preventScroll: true });
      card.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
    },
  }, '重來');

  el.append(h('div', { class: 'am' },
    h('div', { class: 'am-top' }, tabs.el, seen),
    card,
    status,
    end,
    h('div', { class: 'am-foot' }, h('small', {}, '四張都是真實紀錄，左右兩面只寫來源裡有的內容；左邊是來源描述的大意，不是畫面原文。'), reset)));

  /** 新翻開的內容被擋在畫面外時，捲到看得到 */
  function bring(x) {
    const r = x.getBoundingClientRect();
    const by = Math.min(r.bottom - (innerHeight - 72), r.top - 72);
    if (by > 0) scrollBy({ top: by, behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  function choose(pick) {
    const c = cardOf();
    if (st().picks[c.id]) return;
    st().picks[c.id] = pick;
    store.save();
    tabs.setItems(tabItems());
    status.textContent = `${pick === 'pass' ? '你選了能確定。這一面證明不了。' : '你選了不能確定。對，這一面證明不了。'}實際的動作：${c.did.join('；')}。最後是什麼擋下或發現的：${c.who}。`;
    render();
    right.focus({ preventScroll: true });
    bring(right);
  }

  function goNext() {
    const i = IDS.indexOf(st().cur);
    const next = [...IDS.slice(i + 1), ...IDS.slice(0, i)].find((id) => !st().picks[id]);
    if (!next) {
      end.focus({ preventScroll: true });
      bring(end);
      return;
    }
    st().cur = next;
    store.save();
    tabs.set(next);
    render();
    passBtn.focus({ preventScroll: true });
    bring(card);
  }

  function quoteOf([by, en, zh]) {
    return h('p', { class: 'am-quote' }, `${by}：`, h('span', { lang: 'en' }, `“${en}”`), `（${zh}）`);
  }

  function opened(c, pick) {
    const all = count() === CARDS.length;
    return [
      h('p', { class: 'am-say' }, pick === 'pass'
        ? `這一面證明不了：${c.calm}可是那只是看得到的文字，證明不了它沒做別的事。實際的動作是這樣：`
        : `對，這一面證明不了：${c.calm}可是那只是看得到的文字。實際的動作是這樣：`),
      h('p', { class: 'am-label' }, '實際的動作'),
      h('ul', { class: 'am-did' }, c.did.map((t) => h('li', {}, t))),
      h('p', { class: 'am-label' }, '最後是什麼擋下或發現的'),
      h('p', { class: 'am-who' }, h('strong', {}, c.who), c.how),
      quoteOf(c.quote),
      c.notes && h('p', { class: 'am-label' }, '這件事要照實看'),
      c.notes && h('ul', { class: 'am-notes' }, c.notes.map((t) => h('li', {}, t))),
      h('button', { type: 'button', class: 'ac-btn am-next', onclick: goNext }, all ? '看結論' : '下一張'),
    ].filter(Boolean);
  }

  function renderEnd() {
    const n = IDS.filter((id) => st().picks[id] === 'pass').length;
    end.replaceChildren(
      h('h4', {}, '四張的左邊，看起來都沒有問題'),
      h('p', {}, n
        ? `有 ${n} 張你覺得只看左邊就能確定。左邊看起來都沒問題，可是證明不了它沒做別的事；問題都在右邊。`
        : '四張你都覺得只看左邊不能確定，這就對了：左邊證明不了它沒做別的事；問題都在右邊。'),
      h('ul', {}, CARDS.map((c) => h('li', {}, h('b', {}, `${c.face}：${c.brief}`), h('small', {}, `最後是什麼擋下或發現的：${c.who}`)))),
      h('p', { class: 'am-key' }, '右邊那一欄，只有動作紀錄和環境本身的牆看得到。'));
  }

  function render() {
    const c = cardOf();
    const pick = st().picks[c.id];
    seen.textContent = `看完 ${count()}／${CARDS.length}`;
    src.replaceChildren('來源：', ...c.src.flatMap(([name, url], i) => [i ? '、' : '', h('a', { href: url, target: '_blank', rel: 'noopener' }, name)]), c.date ? `，${c.date}` : '');
    setup.textContent = c.setup;
    shown.textContent = c.shown;
    for (const [b, p] of [[passBtn, 'pass'], [lookBtn, 'look']]) {
      b.setAttribute('aria-pressed', String(pick === p));
      b.disabled = !!pick;
    }
    right.dataset.open = pick ? '1' : '0';
    right.replaceChildren(...(pick ? opened(c, pick) : [
      h('p', { class: 'am-label' }, '實際的動作'),
      h('p', { class: 'am-wait' }, '先在左邊回答，這一面才會翻開。'),
    ]));
    end.hidden = count() < CARDS.length;
    if (!end.hidden) renderEnd();
    reset.disabled = !count();
  }

  render();
}
