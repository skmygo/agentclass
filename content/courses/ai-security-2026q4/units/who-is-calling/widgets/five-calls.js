// 五通電話：五通我們編的電話／訊息，每一通選一個「怎麼確認」的方法。
// 只有「自己找來的路」（接到這通之前，你原本就有的管道）是對的；選了對方提供的管道
// （對方給的號碼、對方說得出的資料、對方介紹的人、對方開的會議或視訊），
// 就顯示「你剛剛確認的，還是同一夥人」與原因，讀者可以再選一次。
// 計分只看每一通第一次選的。情境全是編的，畫面上有註明；改內容時，unit.md 的替代內容要一起改。

const KINDS = {
  number: '對方給的號碼',
  data: '對方說得出的資料',
  person: '對方介紹的人',
  room: '對方開的會議或視訊',
};

// how：管道；who：對方自稱；say：對方說的話；looks：看起來很真的地方
// opts：確認方法；mine＝自己找來的路（每通只有一個），其他的 kind 是對方提供的哪一種管道
// way：總結裡那一通「自己找來的路」的簡稱
const CALLS = [
  {
    id: 'shop', how: '來電', who: '「網購客服」', way: '購物 App 裡的客服',
    say: '您好，這裡是購物網站客服。您上週買的藍牙耳機，1,290 元，付款設定出錯了，之後每個月都會重複扣款。請照我的指示操作，我幫您取消。',
    looks: ['說得出你上週買的東西和金額', '說得出你的收件地址'],
    opts: [
      { t: '請他再報一次訂單編號和收件地址，對得上就照做', kind: 'data',
        why: '說得出資料，只證明他拿到了資料。台灣 11 月的記者會上，官員說駭客偷到的個資會轉賣給詐騙集團，詐騙集團就拿著真的訂單資料冒充客服。' },
      { t: '先掛斷，再打他剛剛留給你的客服專線', kind: 'number',
        why: '掛斷是對的，但那支號碼是他給的。你打過去，接起來的還是他們。' },
      { t: '打開手機裡你原本就裝好的購物 App，從裡面的客服問', mine: true,
        why: 'App 是你自己裝的，客服入口不是他給的。付款真的有問題，App 裡的客服查得到。' },
    ],
  },
  {
    id: 'boss', how: '視訊', who: '「老闆」', way: '公司通訊錄裡的號碼，加上制度指定的第二位放行人',
    say: '我們在談一筆機密收購，今天就要先匯一筆訂金。等一下會有律師聯絡你，告訴你帳號。這件事先不要跟同事講。',
    looks: ['聲音和臉都像老闆', '前一天收到一封像他寄來的信'],
    opts: [
      { t: '等律師打來，請律師確認這筆交易是真的', kind: 'person',
        why: '律師是「老闆」介紹的。美國那件被控的案子就是這樣：律師真有其人，接電話的卻是同一夥人。' },
      { t: '照公司規定找第二位放行的人，並用公司通訊錄裡的號碼打給老闆本人', mine: true,
        why: '通訊錄裡的號碼是你原本就有的；第二位放行的人由公司制度指定，不是對方介紹的。「不要跟同事講」本身就是警訊。' },
      { t: '在這通視訊裡多問幾件公事，看他答不答得出來', kind: 'room',
        why: '你還在對方開的這條線上。聲音和臉做得出來；答得出公事，也只證明他知道這件事。' },
      { t: '掛斷，回撥昨天那封信裡留的電話再確認一次', kind: 'number',
        why: '掛斷是對的，但信是對方寄的，信裡的電話也是對方的。' },
    ],
  },
  {
    id: 'family', how: '語音訊息', who: '「家人」（新號碼）', way: '家人原本的號碼，或你們約好的問題',
    say: '我手機壞了，這是我的新號碼。現在急需 3 萬元，你先轉給我，晚點再跟你解釋。',
    looks: ['聲音很像', '叫得出你的小名'],
    opts: [
      { t: '回撥這個新號碼，聽聽看是不是他', kind: 'number',
        why: '新號碼就是對方給的。接起來的聲音像，也只證明有人做得出這個聲音。' },
      { t: '先不轉，打他原本的號碼，或問你們事先約好、只有你們知道的那個問題', mine: true,
        why: '原本的號碼是你本來就有的；約好的問題只有你們知道。打不通，就找其他家人確認，先不要轉。' },
      { t: '問他你的生日和家裡地址，答對就轉', kind: 'data',
        why: '生日、地址這類資料，別人也可能拿得到。答得出來，只證明他知道。' },
    ],
  },
  {
    id: 'bank', how: '來電', who: '「銀行」', way: '卡片背面的電話',
    say: '這裡是銀行。您的帳戶剛才有一筆異常轉帳，我們要幫您止付。您手機剛收到一組驗證碼，請念給我聽。',
    looks: ['說得出你的姓名和卡號最後四碼', '你的手機真的收到一組驗證碼'],
    opts: [
      { t: '驗證碼先不念，打你卡片背面的電話問銀行', mine: true,
        why: '卡片背面的電話是銀行印給你的，不是他給的。驗證碼是給你自己用的，不念給任何打電話來的人聽。' },
      { t: '請他先說出你的身分證字號，對了再念驗證碼', kind: 'data',
        why: '他說得出，只證明他拿到了你的資料。' },
      { t: '請他把電話轉給主管，主管也確認了再念', kind: 'person',
        why: '主管是他轉接的，接起來的還是同一夥人。' },
    ],
  },
  {
    id: 'official', how: '訊息＋視訊會議', who: '「長官」', way: '機關官網上的總機',
    say: '我是某部會的秘書長，附上部長簽名的保證函。這是需要保密的合作案，請先簽保密協議、提供身分證影本，今晚參加視訊會議，會中說明出資方式。',
    looks: ['訊息附了這位秘書長的照片', '有簽名的公文', '會議裡好幾位「官員」都露臉說話'],
    opts: [
      { t: '在會議裡請其他幾位官員也確認一次', kind: 'room',
        why: '會議是對方開的，裡面的人也是對方安排的。新加坡 2026 年 5 月那件，視訊裡的總理和官員全是深偽。' },
      { t: '會後打保證函上留的聯絡電話，再確認一次', kind: 'number',
        why: '保證函是對方寄的，上面的電話也是對方的。' },
      { t: '自己上這個機關的官網找總機電話，打去問有沒有這件事', mine: true,
        why: '官網上的總機是你自己找到的。新加坡那位被害人，也是自己去問真正的內閣秘書，才發現被騙。' },
    ],
  },
];

const RIGHT = CALLS.map((c) => c.opts.findIndex((o) => o.mine));
const N = CALLS.length;

const CSS = `
.wc { display: grid; gap: .85rem; line-height: 1.6; }
.wc p { margin: 0; }
.wc-intro { font-size: .95rem; color: var(--ac-fg-muted); }
.wc-nav { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .4rem; margin: 0; padding: 0; list-style: none; }
.wc-nav li { margin: 0; }
.wc-nav .ac-btn { width: 100%; min-height: 44px; padding: .3rem .4rem; white-space: normal; font-size: .85rem; line-height: 1.3; }
.wc-nav .ac-btn[aria-current="step"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); font-weight: 700; }
.wc-nav .ac-btn[disabled] { opacity: .55; }
.wc-nav [data-st="first"] .wc-mk { color: var(--ac-ok); }
.wc-nav [data-st="later"] .wc-mk { color: var(--ac-warn); }
.wc-card { display: grid; gap: .7rem; padding: .8rem .9rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.wc-card:focus { outline: none; }
.wc-meta { font-size: .85rem; color: var(--ac-fg-muted); }
.wc-who { font-size: 1.15rem; font-weight: 700; color: var(--ac-fg); }
.wc-say { padding: .55rem .8rem; border: 1px solid var(--ac-border); border-radius: 4px 14px 14px 14px; background: var(--ac-surface); }
.wc-label { font-size: .85rem; font-weight: 600; color: var(--ac-fg-muted); }
.wc-looks { display: flex; flex-wrap: wrap; gap: .35rem; margin: .25rem 0 0; padding: 0; list-style: none; }
.wc-looks li { margin: 0; padding: .15rem .55rem; border-radius: 999px; background: var(--ac-warn-soft); color: var(--ac-fg); font-size: .875rem; }
.wc-q { font-weight: 700; }
.wc-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.wc-opts li { margin: 0; }
.wc-opts .ac-btn { width: 100%; min-height: 44px; justify-content: flex-start; gap: .5rem; text-align: left; white-space: normal; font-size: .95rem; line-height: 1.45; padding: .5rem .75rem; }
.wc-opts .ac-btn[disabled] { opacity: 1; cursor: default; color: var(--ac-fg-muted); border-style: dashed; }
.wc-opts .ac-btn[data-res="bad"] { border-style: solid; border-color: var(--ac-danger); }
.wc-opts .ac-btn[data-res="good"] { border-style: solid; border-color: var(--ac-ok); background: var(--ac-ok-soft); color: var(--ac-fg); }
.wc-mk { flex: none; min-width: 1em; font-weight: 700; }
[data-res="bad"] .wc-mk { color: var(--ac-danger); }
[data-res="good"] .wc-mk { color: var(--ac-ok); }
.wc-fb { display: grid; gap: .3rem; padding: .6rem .8rem; border-left: 4px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.wc-fb:empty { display: none; }
.wc-fb[data-tone="bad"] { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.wc-fb[data-tone="good"] { border-left-color: var(--ac-ok); background: var(--ac-ok-soft); }
.wc-fb strong { color: var(--ac-fg); }
.wc-next { display: flex; justify-content: flex-end; }
.wc-next .ac-btn { min-height: 44px; }
.wc-end { display: grid; gap: .7rem; padding: .8rem .9rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.wc-end:focus { outline: none; }
.wc-end h4 { margin: 0; font-size: 1.05rem; color: var(--ac-fg); }
.wc-end ul { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.wc-end li { display: grid; gap: .05rem; margin: 0; padding: .45rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.wc-end li small { font-size: .85rem; color: var(--ac-fg-muted); }
.wc-key { padding: .6rem .8rem; border-left: 4px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.wc-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .6rem; }
.wc-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.wc-foot .ac-btn { flex: none; min-height: 44px; }
@container (min-width: 560px) {
  .wc-nav { grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .wc-end ul { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
`;

const okPicks = (v) => v && typeof v === 'object' && !Array.isArray(v)
  && Object.entries(v).every(([k, arr]) => {
    const i = CALLS.findIndex((c) => c.id === k);
    return i >= 0 && Array.isArray(arr) && arr.every((x) => Number.isInteger(x) && x >= 0 && x < CALLS[i].opts.length);
  });

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);

  // at：目前看的那一通（0–4；5＝總結）；picks：每一通依序選過的選項索引
  const store = ctx.persist('calls', {
    default: { at: 0, picks: {} },
    version: 2,
    validate: (v) => Number.isInteger(v?.at) && v.at >= 0 && v.at <= N && okPicks(v?.picks),
  });
  const st = () => store.get();
  const picksOf = (i) => st().picks[CALLS[i].id] || [];
  const solved = (i) => picksOf(i).includes(RIGHT[i]);
  const firstRight = (i) => picksOf(i)[0] === RIGHT[i];
  const allSolved = () => CALLS.every((_, i) => solved(i));

  const nav = h('ol', { class: 'wc-nav', 'aria-label': '五通電話' });
  const stage = h('div', {});
  // 回饋文字每次重畫都會換新元素；螢幕閱讀器的播報改由這個固定的區塊負責
  const live = h('p', { class: 'ac-sr-only', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); live.textContent = ''; render(); focusStage(); } }, '重來');

  el.append(h('div', { class: 'wc' },
    h('p', { class: 'wc-intro' }, '這五通電話和訊息都是我們編的例子。每一通，選一個你要用來確認的方法。'),
    nav,
    stage,
    live,
    h('div', { class: 'wc-foot' }, h('small', {}, '情境、人物、金額都是我們編的，給你練習用。'), reset)));

  function go(i) {
    st().at = i;
    store.save();
    render();
    focusStage();
  }

  function focusStage() {
    const target = stage.firstElementChild;
    if (!target) return;
    target.focus({ preventScroll: true });
    // 上方留給網站的固定頁首
    const r = target.getBoundingClientRect();
    if (r.top < 72 || r.top > innerHeight - 120) scrollBy({ top: r.top - 80, behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  function pick(i, k) {
    const id = CALLS[i].id;
    const arr = st().picks[id] || [];
    if (arr.includes(k) || arr.includes(RIGHT[i])) return;
    st().picks[id] = [...arr, k];
    store.save();
    render();
    live.textContent = feedback(i).map((x) => x.textContent).join(' ');
    const card = stage.firstElementChild;
    const next = solved(i) ? card.querySelector('.wc-next button') : card.querySelector('.wc-opts button:not([disabled])');
    (next || card).focus({ preventScroll: true });
  }

  function navItems() {
    const items = CALLS.map((c, i) => {
      const s = !solved(i) ? '' : firstRight(i) ? 'first' : 'later';
      const status = s === 'first' ? '（第一次就選對）' : s === 'later' ? '（第二次以後選對）' : '';
      return h('li', { 'data-st': s },
        h('button', { type: 'button', class: 'ac-btn', 'aria-current': st().at === i ? 'step' : null, onclick: () => go(i) },
          h('span', { class: 'wc-mk', 'aria-hidden': 'true' }, s ? '✓' : String(i + 1)),
          h('span', {}, c.who.replace(/（.*）/, '').replace(/[「」]/g, '')),
          status && h('span', { class: 'ac-sr-only' }, status)));
    });
    items.push(h('li', {},
      h('button', { type: 'button', class: 'ac-btn', 'aria-current': st().at === N ? 'step' : null, disabled: !allSolved(), onclick: () => go(N) }, '總結')));
    return items;
  }

  function feedback(i) {
    const arr = picksOf(i);
    if (!arr.length) return [];
    const last = CALLS[i].opts[arr[arr.length - 1]];
    if (last.mine) {
      return [h('p', {}, h('strong', {}, arr.length === 1 ? '對，這是你自己找來的路。' : '這次對了：這是你自己找來的路。')),
        h('p', {}, last.why)];
    }
    return [h('p', {}, h('strong', {}, '你剛剛確認的，還是同一夥人。'), `（${KINDS[last.kind]}）`),
      h('p', {}, last.why),
      h('p', {}, '再選一次。')];
  }

  function callView(i) {
    const c = CALLS[i];
    const arr = picksOf(i);
    const done = solved(i);
    const fb = h('div', { class: 'wc-fb' }, feedback(i));
    const last = arr.length ? c.opts[arr[arr.length - 1]] : null;
    if (last) fb.dataset.tone = last.mine ? 'good' : 'bad';
    return h('section', { class: 'wc-card', tabindex: '-1', 'aria-label': `第 ${i + 1} 通：${c.who}` },
      h('p', { class: 'wc-meta' }, `第 ${i + 1}／${N} 通・${c.how}`),
      h('p', { class: 'wc-who' }, c.who),
      h('p', { class: 'wc-say' }, `「${c.say}」`),
      h('div', {}, h('p', { class: 'wc-label' }, '看起來很真的地方'), h('ul', { class: 'wc-looks' }, c.looks.map((x) => h('li', {}, x)))),
      h('p', { class: 'wc-q' }, '你要怎麼確認？'),
      h('ul', { class: 'wc-opts' }, c.opts.map((o, k) => {
        const res = arr.includes(k) ? (o.mine ? 'good' : 'bad') : null;
        return h('li', {}, h('button', {
          type: 'button', class: 'ac-btn', 'data-res': res,
          disabled: !!res || done,
          onclick: () => pick(i, k),
        }, h('span', { class: 'wc-mk', 'aria-hidden': 'true' }, res === 'good' ? '✓' : res === 'bad' ? '✗' : '・'),
        h('span', {}, o.t),
        res && h('span', { class: 'ac-sr-only' }, res === 'good' ? '（選對了）' : '（還是同一夥人）')));
      })),
      fb,
      done && h('div', { class: 'wc-next' },
        h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => go(i + 1 < N ? i + 1 : allSolved() ? N : CALLS.findIndex((_, j) => !solved(j))) },
          i + 1 < N ? '下一通' : allSolved() ? '看總結' : '回到還沒選對的那一通')));
  }

  function endView() {
    const n = CALLS.filter((_, i) => firstRight(i)).length;
    return h('section', { class: 'wc-end', tabindex: '-1', 'aria-label': '總結' },
      h('h4', {}, `五通裡，你第一次就用自己找來的路確認的：${n}／${N} 通`),
      h('p', {}, n === N
        ? '每一通都沒有被對方牽著走。'
        : '選錯的那幾通，回答你的都是同一夥人。換一條你自己找來的路，就問得到真的。'),
      h('ul', {}, CALLS.map((c, i) => h('li', {},
        h('b', {}, `${c.who.replace(/（.*）/, '')}（${c.how}）`),
        h('span', {}, c.way),
        h('small', {}, firstRight(i) ? '第一次就選對' : '第二次以後選對')))),
      h('p', {}, '對方提供的管道有四種：對方給的號碼、對方說得出的資料、對方介紹的人、對方開的會議或視訊。從這些問下去，回答你的還是同一夥人。'),
      h('p', { class: 'wc-key' }, h('strong', {}, '像，不是證明；換一條你自己找來的路。')));
  }

  function render() {
    let at = st().at;
    if (at === N && !allSolved()) { at = 0; st().at = 0; }
    nav.replaceChildren(...navItems());
    stage.replaceChildren(at === N ? endView() : callView(at));
    reset.disabled = !Object.keys(st().picks).length;
  }

  render();
}
