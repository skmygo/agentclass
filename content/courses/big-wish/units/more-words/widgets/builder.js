// 願望產生器：一張五格的願望卡（目標／尺度／驗收／界線／回報）。
// 點一格就打開來寫，可以點現成的句子，也可以自己打；缺什麼、危險在哪裡，當場用白話提醒。
//
// 保存（讀者瀏覽器的 localStorage，不上傳）：
//   ctx.persist('card')   最後改過的那一張卡，其他單元可以直接讀 localStorage（所以 <ac-widget> 的 id 不要改名）。
//     鍵：ac:el:<本單元的網址路徑>:ac-widget:wish-builder:w:p:card　例：路徑是 /c/big-wish/more-words/
//     值：{v: 1, d: {scene, goal, scale, check, limit, report, complete, text}}；沒寫過就沒有這個鍵。
//     五格都是字串（可能是空的、可能有換行）；complete 是五格都過關；text 是複製出去的整段文字。
//   ctx.persist('drafts') 各情境各自的草稿，只給這個 widget 用。
// 改了 card 的形狀要把 version 加 1。
import { WORDS, copyTextButton } from './words.js';

const CSS = `
.wb { display: grid; gap: .8rem; }
.wb p, .wb h4 { margin: 0; }
.wb-lab { font-size: .9rem; color: var(--ac-fg-muted); }
.wb-scene { display: grid; gap: .4rem; }
.wb-card { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); background: var(--ac-surface); overflow: hidden; }
.wb-top { display: flex; align-items: center; justify-content: space-between; gap: .6rem; padding: .6rem .85rem; border-bottom: 1px solid var(--ac-border-strong); }
.wb-top strong { font-family: var(--ac-font-serif); font-size: 1.1rem; letter-spacing: .06em; }
.wb-count { font-size: .85rem; color: var(--ac-fg-muted); }
.wb-count.is-full { color: var(--ac-ok); font-weight: 600; }
.wb-row { border-bottom: 1px solid var(--ac-border); }
.wb-row.is-open { background: var(--ac-bg-elev); box-shadow: inset 3px 0 0 var(--ac-accent); }
.wb-row h4 { font: inherit; color: inherit; }
.wb-head { -webkit-appearance: none; appearance: none; width: 100%; min-height: 48px; border: 0; background: transparent; color: var(--ac-fg); font: inherit; text-align: left; cursor: pointer;
  display: grid; grid-template-columns: 1.5rem 2.6rem minmax(0, 1fr) 1rem; gap: .5rem; align-items: start; padding: .65rem .85rem; line-height: 1.65; text-wrap: wrap; }
.wb-head { scroll-margin-top: 4.5rem; }
.wb-head:hover { background: color-mix(in srgb, var(--ac-accent) 7%, transparent); }
.wb-head:focus-visible { outline: none; box-shadow: inset 0 0 0 3px color-mix(in srgb, var(--ac-accent) 55%, transparent); }
.wb-dot { width: 1.35rem; height: 1.35rem; margin-top: .15rem; border-radius: 50%; border: 2px dashed var(--ac-fg-subtle); display: inline-grid; place-items: center; font-size: .8rem; font-weight: 700; line-height: 1; color: var(--ac-fg-subtle); }
.wb-dot.is-ok { border: 0; background: var(--ac-ok); color: var(--ac-bg-elev); }
.wb-dot.is-warn { border: 0; background: var(--ac-warn); color: var(--ac-bg-elev); }
.wb-name { font-weight: 700; }
.wb-val { min-width: 0; overflow-wrap: anywhere; white-space: pre-line; font-size: .97rem; }
.wb-val.is-ask { font-weight: 600; }
.wb-val.is-miss { color: var(--ac-fg-muted); font-size: .92rem; }
.wb-val.is-risk { color: var(--ac-danger); font-size: .92rem; }
.wb-arrow { color: var(--ac-fg-subtle); margin-top: .35rem; transition: transform .15s var(--ac-ease); }
.wb-row.is-open .wb-arrow { transform: rotate(90deg); }
.wb-edit { display: grid; gap: .6rem; padding: 0 .85rem .9rem; }
.wb-edit[hidden] { display: none; }
.wb-ex { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.wb-ex li { margin: 0; }
.wb-ex button { width: 100%; min-height: 44px; display: grid; grid-template-columns: 1.1rem minmax(0, 1fr); gap: .5rem; text-align: left; padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); color: var(--ac-fg); font: inherit; font-size: .95rem; line-height: 1.6; cursor: pointer; }
.wb-ex button:hover { border-color: var(--ac-accent); }
.wb-ex button:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.wb-ex button[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.wb-ex button > span:first-child { color: var(--ac-accent); font-weight: 700; }
.wb-w { font-weight: 700; color: var(--ac-accent); }
.wb-ta { width: 100%; box-sizing: border-box; min-height: 4.4rem; resize: vertical; padding: .55rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: 1rem; line-height: 1.65; }
.wb-ta:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.wb-ta::placeholder { color: var(--ac-fg-subtle); }
.wb-edit .ac-wnote { margin: 0; }
.wb-tip + .wb-tip { margin-top: .5rem; }
.wb-tip .ac-btn { display: flex; margin-top: .4rem; min-height: 36px; white-space: normal; text-align: left; }
.wb-edit > .ac-btn { justify-self: end; min-height: 42px; }
.wb-fixed { padding: .65rem .85rem; font-size: .88rem; line-height: 1.65; color: var(--ac-fg-muted); }
.wb-acts { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem .7rem; }
.wb-acts .ac-btn { min-height: 42px; }
.wb-saved { font-size: .85rem; color: var(--ac-fg-muted); flex: 1 1 14rem; }
@container (max-width: 420px) {
  .wb-head { grid-template-columns: 1.5rem 2.4rem minmax(0, 1fr); padding: .65rem .6rem; }
  .wb-arrow { display: none; }
  .wb-edit { padding: 0 .6rem .8rem; }
  .wb-top, .wb-fixed { padding-left: .6rem; padding-right: .6rem; }
}
`;

export const PARTS = [
  { id: 'goal', name: '目標', ask: '最後你想拿到什麼？給誰用？', ok: '有了。再問自己一次：這是我最後想拿到的結果嗎？', miss: '還沒寫。AI 只能猜你要什麼。', hold: '例如：一頁老闆看得懂的上個月總結' },
  { id: 'scale', name: '尺度', ask: '要做到多大、多完整？放一個數字進去。', ok: '有範圍，量得出來。', miss: '還沒寫。做一點點，也算做到。', hold: '例如：1,240 張訂單全部都要算到' },
  { id: 'check', name: '驗收', ask: '你要親眼看到什麼，才算做好？', ok: '看得到，你可以自己對。', miss: '還沒寫。它說「做好了」，你也無從確認。', hold: '例如：把兩邊的總額都寫出來，要一樣' },
  { id: 'limit', name: '界線', ask: '什麼不能動？哪些事要先問你？', ok: '它知道哪裡要停下來。', miss: '還沒寫。它可能動到你沒要它動的東西。', hold: '例如：寄出之前先問我' },
  { id: 'report', name: '回報', ask: '做完之後，你想怎麼看結果？', ok: '你知道會收到什麼。', miss: '還沒寫。你可能拿到一長篇，或只有一句「完成了」。', hold: '例如：先講三句重點，再附表格' },
];

// 每個情境：一句小願望當起點，每一格兩句可以直接點的例句（故意用到詞彙卡的詞）
export const SCENES = [
  {
    id: 'sales', name: '咖啡店銷售', start: '幫我看一下上個月的銷售。',
    ex: {
      goal: ['從上個月的訂單裡，找出下個月的菜單該留什麼、該停賣什麼，給老闆開會用。', '把上個月的銷售整理成一頁，讓沒看過報表的新同事也看得懂。'],
      scale: ['上個月 1,240 張訂單全部都要算到，一張都不能漏。', '不要只講最明顯的那一個，找出 10 個我沒注意到的地方。'],
      check: ['列出每個品項的杯數和金額。加起來要等於我給你的總額，兩個數字都寫出來。', '每個結論後面都寫是從哪幾天看出來的，我會抽 3 個自己查。'],
      limit: ['看不懂的訂單先列出來問我，不要自己猜。', '不要改我的原始檔，也不要把客人的名字和電話寫進去。'],
      report: ['用漸進式揭露：先給我三句結論，我問了你再展開。', '最後列出你最沒把握的 3 件事。'],
    },
  },
  {
    id: 'mail', name: '寄活動通知', start: '幫我寄活動通知給會員。',
    ex: {
      goal: ['寄一封週年慶通知給會員，讓他們知道哪一天、有什麼優惠、怎麼報名。', '把週年慶的通知信寫好，每位會員一封，稱呼都要對。'],
      scale: ['300 位會員一個都不能漏，也不能有人收到兩封。', '寫 3 種長度給我挑：一句話、五行、一整頁。'],
      check: ['告訴我名單總人數和重複人數。總數要是 300，重複要是 0。', '先想邊界情況：沒填信箱的、重複的、已經退會的，各列出有幾個人。'],
      limit: ['寄出之前先讓我看過，我說可以才寄。', '不要寫「最後機會」這種催人的話。'],
      report: ['給我一張表：誰寄得到、誰寄不到、為什麼。', '先用一句話告訴我能不能寄，細節放後面。'],
    },
  },
  {
    id: 'trip', name: '排一趟旅行', start: '幫我訂台南三天兩夜的行程。',
    ex: {
      goal: ['排一趟台南三天兩夜，帶爸媽一起去，不趕路、吃得好。', '把台南三天兩夜的住宿、車票、餐廳都訂好。'],
      scale: ['每天走路不超過 5,000 步，總花費 15,000 元以內。', '行程要能優雅降級：每一站都附一個下雨也能去的地方。'],
      check: ['把每一筆花費加起來，算式寫給我看，總數不能超過預算。', '每一站都附官網連結，營業時間我自己點開來對。'],
      limit: ['訂房、買票之前都先問我，不要自己付錢。', '查不到的就寫查不到，不要編。'],
      report: ['用漸進式揭露：先給我一天一行的總表，我說想看哪天再展開。', '最後列出出發前我要自己打電話確認的事。'],
    },
  },
  {
    id: 'own', name: '寫我自己的', start: '',
    ex: {
      goal: ['我想要〔最後拿到的東西〕，給〔誰〕用。'],
      scale: ['〔多少份／幾天／全部〕都要做到，一個都不能漏。', '做到現在的〔幾倍／一半〕。'],
      check: ['做完列出〔哪個數字〕，要等於〔多少〕。', '做好之後，給我看〔前後對照／清單〕，我會自己抽 3 個來對。'],
      limit: ['〔哪些東西〕不能動。', '刪除、付款、寄給別人之前，都先問我。'],
      report: ['先用三句話講重點，我問了你再展開。', '最後列出你最沒把握的 3 件事。'],
    },
  },
];

export const CLOSING = '有做不到的地方，直接告訴我卡在哪裡，不要只說「做好了」。';

// 先踩煞車的三種情況：不能復原、會花到錢或別人的時間、你自己沒辦法驗收
const RISKS = [
  { id: 'undo', re: /刪除|刪掉|刪光|刪|清掉|清空|丟掉|覆蓋|取消/, why: '做了很難復原，要它先問你。', add: '刪除或覆蓋任何東西之前，先列給我看，我說可以才動手。' },
  { id: 'send', re: /寄出|寄給|寄|發送|發給|傳給|群發|發布|貼到|上架/, why: '送出去就收不回來，要它先問你。', add: '送出去之前先讓我看過，我說可以才送。' },
  { id: 'money', re: /付款|付錢|刷卡|匯款|轉帳|下單|購買|買|預約|訂(?!單|位表|價|閱數)|請人/, why: '會花到錢，或用掉別人的時間，要它先問你。', add: '要付錢、下訂或麻煩別人之前，都先問我。' },
  { id: 'verify', re: /合約|法律|官司|吃藥|用藥|症狀|診斷|生病|看病|報稅|投資|股票|保險/, why: '對不對，你自己很難確認。要它把依據也交出來。', add: '不要直接下結論。列出依據和出處，我拿去問專業的人。' },
];
const ASKS_FIRST = /先問|問過我|問我|先讓我|讓我看過|讓我確認|經過我|我同意|我確認|我說可以|等我|不要自己|不要直接(付|寄|送|刪|買|訂)/;
const HAS_SOURCE = /依據|出處|來源|專業的人|專家|律師|醫師|醫生|藥師|會計師/;
const HAS_AMOUNT = /[0-9０-９]|[兩二三四五六七八九百千萬]|十(?!分)|一(?:張|個|份|筆|封|頁|句|天|週|月|人|次|件|條|半|倍|樣)|每(?:一|天|張|個|份|位)|全部|所有|整個|整本|幾倍/;
const VAGUE_GOAL = /優化|改善一下|弄好|弄一下|好一點|看一下|處理一下|整理一下|幫我看/;
const EVIDENCE = /[0-9０-９]|列出|列給|給我看|貼|附|寫出來|算式|數字|總數|總額|人數|數量|幾|多少|對得上|對照|比對|截圖|連結|清單|逐|每一/;
const JUST_TELL = /(做完|做好|弄好|好了|完成)(了|後|之後|以後)?(再|就|請)?(跟我說|告訴我|通知我|說一聲|講一聲)(一聲|一下|結果|就好|即可)?[。.！!\s]*$/;

/** 願望裡有沒有「先踩煞車」的事。「先不要寄」這種已經說不做的，不算。 */
export function findRisks(card) {
  const text = `${card.goal}\n${card.scale}`.replace(/(先不要|不要|先別|別|不用|不能)[^，。；、\n]{0,8}/g, '');
  return RISKS.flatMap((r) => {
    const m = text.match(r.re);
    if (!m) return [];
    const handled = r.id === 'verify' ? HAS_SOURCE.test(`${card.limit}\n${card.check}`) : ASKS_FIRST.test(card.limit);
    return [{ ...r, hit: m[0], handled }];
  });
}

/** 檢查一格：{status: 'empty'|'warn'|'ok', tips: [{text, add?}]} */
export function checkPart(id, card, scene) {
  const part = PARTS.find((p) => p.id === id);
  const v = (card[id] || '').trim();
  const risks = id === 'limit' ? findRisks(card).filter((r) => !r.handled) : [];
  const riskTips = risks.map((r) => ({ text: `願望裡有「${r.hit}」：${r.why}`, add: r.add }));
  if (!v) return { status: 'empty', tips: riskTips.length ? riskTips : [{ text: part.miss.replace('還沒寫。', '') }] };
  const warn = (text) => ({ status: 'warn', tips: [{ text }] });
  if (/〔[^〕]*〕/.test(v)) return warn('〔〕裡面還沒換成你自己的內容。');
  if (riskTips.length) return { status: 'warn', tips: riskTips };
  if (id === 'goal' && (v === scene?.start || (v.length < 18 && VAGUE_GOAL.test(v)))) return warn('這還是小願望：看不出你最後要拿到什麼。');
  if (id === 'scale' && !HAS_AMOUNT.test(v)) return warn('看不出要做到多大。放一個數字試試：幾份、幾天、幾倍，或「全部」。');
  if (id === 'check' && JUST_TELL.test(v) && !EVIDENCE.test(v)) return warn('「做完跟我說」不算驗收，它只要說一句就過關了。換成你看得到的東西。');
  if (id === 'check' && !EVIDENCE.test(v)) return warn('這還是要靠它的感覺。換成你看得到的東西：數字、清單、前後對照。');
  return { status: 'ok', tips: [{ text: part.ok }] };
}

/** 組成要貼給 AI 的整段文字（沒寫的格子略過；一格有好幾行時列成清單） */
export function composeText(card) {
  const lines = PARTS.flatMap((p) => {
    const rows = (card[p.id] || '').split('\n').map((s) => s.trim()).filter(Boolean);
    if (!rows.length) return [];
    return rows.length === 1 ? [`${p.name}：${rows[0]}`] : [`${p.name}：`, ...rows.map((r) => `- ${r}`)];
  });
  return [...lines, '', CLOSING].join('\n');
}

// 例句裡出現詞彙卡的詞時標出來
const VOCAB = new RegExp(WORDS.map((w) => w.word).join('|'), 'g');

export function mount(el, ctx) {
  const { h, icons, escapeHtml, choiceGroup, note } = ctx.lib;
  ctx.css(CSS);
  const sceneOf = (id) => SCENES.find((s) => s.id === id);
  const blank = (s) => ({ goal: s.start, scale: '', check: '', limit: '', report: '' });
  const isCard = (v) => Boolean(v) && PARTS.every((p) => typeof v[p.id] === 'string'); // persist 只把 false 當成不合格

  const cardStore = ctx.persist('card', { version: 1, default: null, validate: (v) => isCard(v) && !!sceneOf(v.scene) });
  const draftStore = ctx.persist('drafts', { version: 1, default: {}, validate: (v) => Boolean(v) && typeof v === 'object' && Object.values(v).every(isCard) });

  let scene = sceneOf(cardStore.get()?.scene) || SCENES[0];
  let card = loadCard();
  let open = firstTodo();
  let undo = null;

  function loadCard() {
    const last = cardStore.get();
    if (last && last.scene === scene.id) return Object.fromEntries(PARTS.map((p) => [p.id, last[p.id]]));
    return { ...(draftStore.get()[scene.id] || blank(scene)) };
  }
  const result = (id) => checkPart(id, card, scene);
  function firstTodo() { return PARTS.find((p) => checkPart(p.id, card, scene).status !== 'ok')?.id ?? null; }
  const isFull = () => PARTS.every((p) => result(p.id).status === 'ok');

  function save() {
    draftStore.set({ ...draftStore.get(), [scene.id]: { ...card } });
    cardStore.set({ scene: scene.id, ...card, complete: isFull(), text: composeText(card) });
  }

  // ---- 版面 ----
  const pick = choiceGroup(SCENES.map((s) => ({ id: s.id, label: s.name })), {
    label: '選一件想請 AI 做的事', value: scene.id, onChange: (id) => {
      scene = sceneOf(id);
      card = loadCard();
      open = firstTodo();
      undo = null;
      render();
    },
  });
  const count = h('span', { class: 'wb-count', 'aria-live': 'polite' });
  const rows = Object.fromEntries(PARTS.map((p) => [p.id, makeRow(p)]));
  const saved = h('span', { class: 'wb-saved', 'aria-live': 'polite' });
  const copyBtn = copyTextButton(ctx, () => composeText(card), '複製整張願望卡', { primary: true });
  const clearBtn = h('button', { type: 'button', class: 'ac-btn', onclick: onClear }, '清空這張');
  el.append(h('div', { class: 'wb' },
    h('div', { class: 'wb-scene' }, h('p', { class: 'wb-lab' }, '想請 AI 做什麼？選一個開始：'), pick.el),
    h('div', { class: 'wb-card' },
      h('div', { class: 'wb-top' }, h('strong', {}, '願望卡'), count),
      PARTS.map((p) => rows[p.id].el),
      h('p', { class: 'wb-fixed' }, `每張卡最後都會附上這句：${CLOSING}`)),
    h('div', { class: 'wb-acts' }, copyBtn, clearBtn, saved)));

  function makeRow(p) {
    const uid = ctx.lib.uid('wb');
    const dot = h('span', { class: 'wb-dot', 'aria-hidden': 'true' });
    const state = h('span', { class: 'ac-sr-only' });
    const val = h('span', { class: 'wb-val' });
    const head = h('button', { type: 'button', class: 'wb-head', 'aria-controls': uid, onclick: () => { open = open === p.id ? null : p.id; render(); } },
      dot, h('span', { class: 'wb-name' }, p.name, state), val, h('span', { class: 'wb-arrow', 'aria-hidden': 'true', html: icons.chevronRight }));
    const list = h('ul', { class: 'wb-ex' });
    const ta = h('textarea', { class: 'wb-ta', rows: '2', 'aria-label': `${p.name}：${p.ask}`, placeholder: p.hold, oninput: () => {
      card[p.id] = ta.value;
      changed();
    } });
    const say = note({ tone: 'info' });
    const next = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: () => {
      const to = nextTodo(p.id);
      open = to;
      render();
      (to ? rows[to].head : copyBtn).focus();
    } });
    const edit = h('div', { class: 'wb-edit', id: uid },
      h('p', { class: 'wb-lab' }, '點一句來用，或在下面自己寫：'), list, ta, say, next);
    const row = h('div', { class: 'wb-row' }, h('h4', {}, head), edit);
    return { el: row, head, dot, state, val, list, ta, say, next, edit, sayKey: '', listKey: '' };
  }

  /** 這一格之後第一個還沒過關的格子（繞一圈）；都過關回傳 null */
  function nextTodo(id) {
    const i = PARTS.findIndex((p) => p.id === id);
    return [...PARTS.slice(i + 1), ...PARTS.slice(0, i)].find((p) => result(p.id).status !== 'ok')?.id ?? null;
  }

  function changed() { undo = null; save(); render(); }

  /** 點例句：已經有就拿掉；空的或還是起點／別的例句就換掉；自己寫過的就接在下一行 */
  function toggleExample(id, text) {
    const lines = card[id].split('\n').map((s) => s.trim()).filter(Boolean);
    const ex = scene.ex[id];
    if (lines.includes(text)) card[id] = lines.filter((s) => s !== text).join('\n');
    else if (!lines.length || card[id].trim() === scene.start || (id === 'goal' && lines.every((s) => ex.includes(s)))) card[id] = text;
    else card[id] = [...lines, text].join('\n');
    changed();
  }

  function onClear() {
    if (undo) {
      card = undo.card;
      draftStore.set(undo.drafts);
      if (undo.last) cardStore.set(undo.last); else cardStore.reset();
      undo = null;
    } else {
      undo = { card, drafts: { ...draftStore.get() }, last: cardStore.get() };
      const rest = { ...draftStore.get() };
      delete rest[scene.id];
      draftStore.set(rest);
      if (cardStore.get()?.scene === scene.id) cardStore.reset();
      card = blank(scene);
    }
    open = firstTodo();
    render();
  }

  // ---- 畫面 ----
  function render() {
    const all = Object.fromEntries(PARTS.map((p) => [p.id, result(p.id)]));
    const full = PARTS.filter((p) => all[p.id].status === 'ok').length;
    setText(count, full === PARTS.length ? '五格都有了，可以拿去用' : `過關 ${full}／5 格`);
    count.classList.toggle('is-full', full === PARTS.length);
    for (const p of PARTS) paintRow(p, rows[p.id], all[p.id]);
    setText(clearBtn, undo ? '復原剛剛清空的' : '清空這張');
    clearBtn.disabled = !undo && PARTS.every((p) => card[p.id] === blank(scene)[p.id]);
    setText(saved, undo ? '已清空。按錯了可以復原。' : draftStore.get()[scene.id] ? '已存在這個瀏覽器裡，重新整理也還在。不會上傳。' : '寫了就會自動存在這個瀏覽器裡，不會上傳。');
  }

  function paintRow(p, r, res) {
    const isOpen = open === p.id;
    const v = card[p.id].trim();
    r.el.classList.toggle('is-open', isOpen);
    r.head.setAttribute('aria-expanded', String(isOpen));
    r.edit.hidden = !isOpen;
    r.dot.className = `wb-dot is-${res.status}`;
    r.dot.textContent = { ok: '✓', warn: '!', empty: '' }[res.status];
    setText(r.state, { ok: '（過關）', warn: '（要再改）', empty: '（還沒寫）' }[res.status]);
    const risky = res.tips.some((t) => t.add);
    r.val.className = `wb-val${isOpen ? ' is-ask' : risky ? ' is-risk' : v ? '' : ' is-miss'}`;
    setText(r.val, isOpen ? p.ask : risky ? `${v ? `${v}\n` : '還沒寫。'}${res.tips[0].text}` : v || p.miss);
    if (!isOpen) return;
    // 例句只在情境或選取狀態變了才重畫，鍵盤焦點留在原來的按鈕上
    const ex = scene.ex[p.id];
    const on = ex.map((t) => card[p.id].split('\n').some((s) => s.trim() === t));
    if (r.listKey !== scene.id) {
      r.listKey = scene.id;
      r.list.replaceChildren(...ex.map((t) => h('li', {}, h('button', { type: 'button', onclick: () => toggleExample(p.id, t) },
        h('span', { 'aria-hidden': 'true' }), h('span', { html: escapeHtml(t).replace(VOCAB, '<span class="wb-w">$&</span>') })))));
    }
    [...r.list.querySelectorAll('button')].forEach((b, i) => {
      b.setAttribute('aria-pressed', String(on[i]));
      setText(b.firstElementChild, on[i] ? '✓' : '＋');
    });
    if (r.ta.value !== card[p.id]) r.ta.value = card[p.id];
    fit(r.ta);
    const key = JSON.stringify([res.status, res.tips]);
    if (r.sayKey !== key) {
      r.sayKey = key;
      r.say.say(h('div', {}, res.tips.map((t) => h('div', { class: 'wb-tip' }, t.text,
        t.add ? h('button', { type: 'button', class: 'ac-btn', onclick: () => {
          card.limit = [...card.limit.split('\n').map((s) => s.trim()).filter(Boolean), t.add].join('\n');
          changed();
          r.ta.focus({ preventScroll: true });
        } }, `＋ 加上「${t.add}」`) : null))), { ok: 'ok', warn: 'warn', empty: res.tips.some((t) => t.add) ? 'warn' : 'info' }[res.status]);
    }
    const to = nextTodo(p.id);
    setText(r.next, to ? `${res.status === 'ok' ? '下一格' : '先跳過，去寫'}：${PARTS.find((x) => x.id === to).name} →` : res.status === 'ok' ? '五格都有了，看整張 →' : '先看整張 →');
  }

  function fit(ta) { ta.style.height = 'auto'; ta.style.height = `${ta.scrollHeight + 2}px`; }
  function setText(node, text) { if (node.textContent !== text) node.textContent = text; }

  render();
  // 寬度變了才重算輸入框高度
  let width = 0;
  ctx.onResize((size) => { if (size.width !== width) { width = size.width; if (open) fit(rows[open].ta); } });
}
