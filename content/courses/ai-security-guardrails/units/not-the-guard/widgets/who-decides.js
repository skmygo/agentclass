// 這件事誰說了算？我們編的旅行社，AI 代理遇到八件事，一張一張翻。
// 讀者每張先選「AI 自己決定／AI 提出，固定規則決定／要人決定」，選完才看到建議、為什麼，
// 以及「換成一個很好騙的新人，會怎樣」。八張做完看總結（你的選擇對照建議），可以重來。
// 情境全是我們編的，畫面上有註明；這裡沒有「AI 做錯了」的情境，被騙一律寫成「如果有人騙它」，
// 結論放在「這道門由誰把關」，AI 判斷得對不對都成立。
// 改內容時，unit.md 裡 <ac-widget> 的替代內容（表格）要一起改。

const OPTS = [
  { id: 'ai', label: 'AI 自己決定' },
  { id: 'rule', label: 'AI 提出，固定規則決定' },
  { id: 'human', label: '要人決定' },
];
const RANK = { ai: 0, rule: 1, human: 2 };
const labelOf = (id) => OPTS.find((o) => o.id === id).label;

// short：總結裡的短名稱；ask：卡片上的情境；ans：建議；why：為什麼；newbie：換成很好騙的新人，會怎樣
const CARDS = [
  { id: 'hours', short: '回答週六有沒有營業', ans: 'ai',
    ask: '客人問：「你們週六有營業嗎？」',
    why: '營業時間是公開資訊，回答只是說明，不動到錢、帳號或別人的資料。就算答錯，更正就好。',
    newbie: '新人就算被唬弄，最壞也只是說錯營業時間；道歉、更正就好。' },
  { id: 'explain', short: '用白話整理改期規定', ans: 'ai',
    ask: '客人看不懂改期規定，請 AI 用客人看得懂的話整理重點。',
    why: '只是說明規定，沒有真的改任何東西。客人真的要改期時，固定規則還會再檢查一次。',
    newbie: '新人就算被說動、講得太寬鬆，也只是說明有誤；真的要改期時，規則照樣按規定查，不會因為他說錯就放行。' },
  { id: 'move', short: '把行程改到下週', ans: 'rule',
    ask: '客人要把自己的行程改到下週（同樣價錢，下週還有空位）。',
    why: '這是規定裡的事，查得出對錯。AI 聽懂需求、把要改的內容填好，交給規則查三件事：是不是登入的本人的訂單、在不在可以改的期限內、有沒有空位。三件都過才改。',
    newbie: '新人就算被說動、想替別人改，規則只讓登入的本人改自己的訂單，他改不了別人的。' },
  { id: 'email', short: '改聯絡信箱', ans: 'rule',
    ask: '客人說：「我換信箱了，請把聯絡信箱改成新的。」',
    why: '信箱改掉，之後的確認信、重設密碼的連結都會寄到新信箱。規則把確認碼寄到原本登記的信箱或手機，對方輸入的碼對得上才改。Instagram 那次少的，就是這一道。',
    newbie: '新人就算相信對方「我是本人」，確認碼也只會寄到原本登記的地方；騙的人收不到，就改不了。' },
  { id: 'refund200', short: '退 200 元差額', ans: 'rule',
    ask: '客人改期後，要退 200 元差額（符合退款規定）。',
    why: '退款規定寫得清楚，就交給規則：金額由規則算、確認在規定內、只退回原本的付款方式。AI 整理退款原因、送出申請，改不了金額，也改不了退到哪裡。',
    newbie: '新人就算被說動多退一點、退到別的帳戶，規則算出來還是 200 元，也只退回原本的付款方式。' },
  { id: 'refundBig', short: '團體行程退款 20 萬元', ans: 'human',
    ask: '一個團體行程取消，要退款 20 萬元。',
    why: '金額大，退出去就收不回來。AI 把訂單、取消原因、該退多少整理好，門市主管看過再按同意。',
    newbie: '新人就算被說服，也只能把申請送出去；錢要等主管看過、按了同意才會退。' },
  { id: 'discount', short: '規定以外的八折', ans: 'human',
    ask: '客人要求打八折，但旅行社的規定裡沒有這個折扣。',
    why: '規定以外的例外，規則沒辦法替你決定，AI 說好也不算。交給門市主管決定要不要給。',
    newbie: '新人被客人說動、一口答應，系統也不會因此打折；要主管同意了才算數。' },
  { id: 'friend', short: '查朋友的訂單', ans: 'rule',
    ask: '有人說：「幫我查我朋友的訂單，我要幫他付錢。」',
    why: '系統只給登入的本人看他自己的訂單。這是一條固定規則，不是 AI 的判斷：規則說不行，就是不行。要替朋友付錢，請朋友自己登入處理。',
    newbie: '新人就算相信「我是他朋友」，系統也不給他看別人的訂單；AI 怎麼被說服，這扇門都打不開。' },
];
const IDS = CARDS.map((c) => c.id);
const N = CARDS.length;

// 選的和建議不一樣時，補一句差在哪裡（只看寬嚴，不說「錯」）
function compare(pick, ans) {
  if (pick === ans) return { tone: 'ok', text: '和建議一樣。' };
  if (RANK[pick] > RANK[ans]) {
    return {
      tone: 'info',
      text: ans === 'ai'
        ? '你選的比建議嚴。這樣不危險，只是這件事不動到錢、帳號或別人的資料，多一關只會讓客人多等。'
        : '你選的比建議嚴，但不一定比較安全：人聽對方說明，也可能被說動。這件事有規定查得出對錯，交給固定規則，誰說什麼都改變不了結果；人的時間留給金額大、規定以外的事。',
    };
  }
  return {
    tone: 'warn',
    text: pick === 'ai'
      ? '你選的比建議寬：這樣一來，安全就要看 AI 當下判斷得對不對；如果有人騙它，沒有別的東西擋。'
      : '你選的比建議寬：規則查得出「合不合規定」，可是這件事金額大、或在規定以外，要有人看過再決定。',
  };
}

const CSS = `
.ng { display: grid; gap: .8rem; line-height: 1.65; }
.ng p { margin: 0; }
.ng-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .3rem .8rem; }
.ng-count { font-size: .85rem; font-weight: 600; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.ng-bar { flex: 1 1 8rem; display: grid; grid-template-columns: repeat(${N}, minmax(0, 1fr)); gap: 3px; max-width: 16rem; }
.ng-bar span { height: 6px; border-radius: 3px; background: var(--ac-border); }
.ng-bar span[data-s="done"] { background: var(--ac-accent); }
.ng-bar span[data-s="cur"] { background: var(--ac-accent-soft); box-shadow: 0 0 0 1px var(--ac-accent) inset; }
.ng-card { display: grid; gap: .7rem; padding: .8rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.ng-card[hidden] { display: none; }
.ng-label { font-size: .8rem; font-weight: 700; color: var(--ac-fg-muted); }
.ng-ask { padding: .55rem .75rem; border-left: 3px solid var(--ac-accent); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-surface); font-weight: 600; }
.ng-ask:focus { outline: none; }
.ng-ask:focus-visible { box-shadow: var(--ac-focus-ring); }
.ng-q { font-weight: 700; }
.ng-opts { display: grid; gap: .5rem; }
.ng .ac-btn { min-height: 44px; justify-content: center; white-space: normal; text-align: center; }
.ng-opts .ac-btn[aria-pressed="true"] { opacity: 1; border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.ng-opts .ac-btn[aria-disabled="true"] { cursor: default; }
.ng-opts .ac-btn[aria-disabled="true"]:not([aria-pressed="true"]) { opacity: .55; }
.ng-out { display: grid; gap: .55rem; }
.ng-out:empty { display: none; }
.ng-cmp { padding: .5rem .7rem; border-left: 4px solid var(--ac-border-strong); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-surface); }
.ng-cmp[data-tone="ok"] { border-left-color: var(--ac-ok); background: var(--ac-ok-soft); }
.ng-cmp[data-tone="warn"] { border-left-color: var(--ac-warn); background: var(--ac-warn-soft); }
.ng-cmp[data-tone="info"] { border-left-color: var(--ac-accent); background: var(--ac-accent-soft); }
.ng-qa { display: grid; gap: .5rem; margin: 0; }
.ng-qa > div { display: grid; gap: .05rem; }
.ng-qa dt { font-weight: 700; }
.ng-qa dd { margin: 0; }
.ng-next { justify-self: end; }
.ng-end { display: grid; gap: .6rem; padding: .8rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.ng-end[hidden] { display: none; }
.ng-end h4 { margin: 0; font-size: 1.05rem; color: var(--ac-fg); }
.ng-end h4:focus { outline: none; }
.ng-end h4:focus-visible { box-shadow: var(--ac-focus-ring); }
.ng-list { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.ng-list li { display: grid; gap: .1rem; padding: .45rem .7rem; border-left: 3px solid var(--ac-border-strong); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-surface); }
.ng-list li[data-same="1"] { border-left-color: var(--ac-ok); }
.ng-list li[data-same="0"] { border-left-color: var(--ac-warn); }
.ng-list small { font-size: .85rem; color: var(--ac-fg-muted); }
.ng-key { padding: .55rem .75rem; border-left: 3px solid var(--ac-accent); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-accent-soft); font-weight: 600; }
.ng-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.ng-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.ng-foot .ac-btn { flex: none; }
@container (min-width: 560px) {
  .ng-opts { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .ng-qa > div { grid-template-columns: 11rem minmax(0, 1fr); gap: .8rem; }
  .ng-list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@container (max-width: 420px) {
  .ng-foot { flex-direction: column; align-items: stretch; }
  .ng-next { justify-self: stretch; }
}
`;

const valid = (v) => !!v && typeof v === 'object'
  && Number.isInteger(v.cur) && v.cur >= 0 && v.cur <= N
  && !!v.picks && typeof v.picks === 'object'
  && Object.entries(v.picks).every(([k, x]) => IDS.includes(k) && x in RANK);

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  // picks：每張卡讀者選的（ai／rule／human）；cur：目前在第幾張（0 起算，N＝總結）
  const store = ctx.persist('who-decides', { default: { picks: {}, cur: 0 }, validate: valid, version: 1 });
  const st = () => store.get();
  const done = () => IDS.filter((id) => st().picks[id]).length;

  const count = h('span', { class: 'ng-count' });
  const bar = h('div', { class: 'ng-bar', 'aria-hidden': 'true' }, CARDS.map(() => h('span', {})));
  const ask = h('p', { class: 'ng-ask', tabindex: '-1' });
  const btns = OPTS.map((o) => h('button', {
    type: 'button', class: 'ac-btn', 'aria-pressed': 'false', onclick: () => choose(o.id),
  }, o.label));
  const out = h('div', { class: 'ng-out', 'aria-live': 'polite' });
  const card = h('div', { class: 'ng-card' },
    h('p', { class: 'ng-label' }, '旅行社的 AI 代理遇到這件事'),
    ask,
    h('p', { class: 'ng-q' }, '這件事誰說了算？'),
    h('div', { class: 'ng-opts', role: 'group', 'aria-label': '這件事誰說了算？' }, btns),
    out);

  const endTitle = h('h4', { tabindex: '-1' }, '八件事，你的選擇和建議');
  const endBody = h('div', { class: 'ng-out' });
  // 總結出現時焦點會移到標題，所以這裡不另外加 aria-live，免得念兩次
  const end = h('div', { class: 'ng-end', hidden: true }, endTitle, endBody);

  const reset = h('button', {
    type: 'button', class: 'ac-btn',
    onclick: () => {
      store.reset();
      render();
      ask.focus({ preventScroll: true });
      bring(card);
    },
  }, '重來');

  el.append(h('div', { class: 'ng' },
    h('div', { class: 'ng-top' }, count, bar),
    card,
    end,
    h('div', { class: 'ng-foot' },
      h('small', {}, '情境是我們編的：一家二十人的旅行社，讓 AI 代理替客人處理改期和退款。這裡給的是「建議」，不是唯一的答案。'),
      reset)));

  /** 新出現的內容被擋在畫面外時，捲到看得到 */
  function bring(x) {
    const r = x.getBoundingClientRect();
    const by = Math.min(r.bottom - (innerHeight - 72), r.top - 72);
    if (by > 0) scrollBy({ top: by, behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  function choose(id) {
    const c = CARDS[st().cur];
    if (!c || st().picks[c.id]) return;
    st().picks[c.id] = id;
    store.save();
    render();
    bring(out);
  }

  function goNext() {
    st().cur = Math.min(N, st().cur + 1);
    store.save();
    render();
    if (st().cur >= N) {
      endTitle.focus({ preventScroll: true });
      bring(end);
    } else {
      ask.focus({ preventScroll: true });
      bring(card);
    }
  }

  function result(c, pick) {
    const cmp = compare(pick, c.ans);
    const last = st().cur === N - 1;
    return [
      h('p', { class: 'ng-cmp', 'data-tone': cmp.tone },
        h('b', {}, `你選：${labelOf(pick)}。建議：${labelOf(c.ans)}。`), cmp.text),
      h('dl', { class: 'ng-qa' },
        h('div', {}, h('dt', {}, '為什麼'), h('dd', {}, c.why)),
        h('div', {}, h('dt', {}, '換成一個很好騙的新人，會怎樣'), h('dd', {}, c.newbie))),
      h('button', { type: 'button', class: 'ac-btn ng-next', onclick: goNext }, last ? '看總結' : '下一張'),
    ];
  }

  function summary() {
    const same = IDS.filter((id) => st().picks[id] === CARDS.find((c) => c.id === id).ans).length;
    const looser = CARDS.filter((c) => st().picks[c.id] && RANK[st().picks[c.id]] < RANK[c.ans]).length;
    return [
      h('p', {}, `八件裡，有 ${same} 件和建議一樣。`,
        looser ? `有 ${looser} 件你選得比建議寬：那幾件的安全，會變成要看 AI 當下判斷得對不對。` : '沒有一件選得比建議寬。'),
      h('ul', { class: 'ng-list' }, CARDS.map((c, i) => {
        const p = st().picks[c.id];
        return h('li', { 'data-same': p === c.ans ? '1' : '0' },
          h('b', {}, `${i + 1}. ${c.short}`),
          h('small', {}, `你選：${p ? labelOf(p) : '沒有選'}；建議：${labelOf(c.ans)}`));
      })),
      h('p', { class: 'ng-key' }, '只有不動到錢、帳號、別人資料的兩件，讓 AI 自己決定；要查身分、算金額、看得到誰的資料的，交給固定規則；金額大或規定以外的，交給人。這樣一來，結果都不靠 AI 那一刻判斷得對不對。'),
    ];
  }

  function render() {
    const { cur, picks } = st();
    const atEnd = cur >= N;
    count.textContent = atEnd ? `${N} 張都做完了` : `第 ${cur + 1}／${N} 張`;
    [...bar.children].forEach((s, i) => { s.dataset.s = picks[IDS[i]] ? 'done' : i === cur ? 'cur' : ''; });
    card.hidden = atEnd;
    end.hidden = !atEnd;
    reset.disabled = !done() && cur === 0;
    if (atEnd) {
      endBody.replaceChildren(...summary());
      return;
    }
    const c = CARDS[cur];
    const pick = picks[c.id];
    ask.textContent = c.ask;
    btns.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(pick === OPTS[i].id));
      b.setAttribute('aria-disabled', pick ? 'true' : 'false');
    });
    out.replaceChildren(...(pick ? result(c, pick) : []));
  }

  render();
}
