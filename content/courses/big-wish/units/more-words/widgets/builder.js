// 願望產生器：一張五格的願望卡（目標／尺度／界線／驗收／回報，全課固定這個順序）。
// 點一格就打開來寫，可以點現成的句子，也可以自己打；缺什麼、危險在哪裡，當場用白話提醒。
// 提醒是照字面比對的，不是評分：只有一看就知道不行的才警告，認不出來的改成問一句，不算錯（checkPart）。
//
// 保存（讀者瀏覽器的 localStorage，不上傳）：
//   ctx.persist('card')   最後改過的那一張卡，其他單元可以直接讀 localStorage（所以 <ac-widget> 的 id 不要改名）。
//     鍵：ac:el:<本單元的網址路徑>:ac-widget:wish-builder:w:p:card　例：路徑是 /c/big-wish/more-words/
//     值：{v: 1, d: {scene, goal, scale, check, limit, report, complete, text}}；沒寫過就沒有這個鍵。
//     五格都是字串（可能是空的、可能有換行）；complete 是五格都寫了、沒有警告（只被問一句的也算）；text 是複製出去的整段文字。
//   ctx.persist('drafts') 各情境各自的草稿，只給這個 widget 用。
//   ctx.persist('skips')  各情境按過「略過」的提醒，只給這個 widget 用：{情境: ['money:要跟哪家買', 'action:幫我寫一張社區', …]}。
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
.wb-dot.is-ask { border: 2px solid var(--ac-info); color: var(--ac-info); }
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
.wb-fix { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .4rem; }
.wb-fix .ac-btn { min-height: 44px; white-space: normal; text-align: left; }
.wb-edit > .ac-btn { justify-self: end; min-height: 44px; }
.wb-fixed { padding: .65rem .85rem; font-size: .88rem; line-height: 1.65; color: var(--ac-fg-muted); }
.wb-literal { border-bottom: 1px solid var(--ac-border); padding-top: .5rem; padding-bottom: .5rem; }
.wb-acts { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem .7rem; }
.wb-acts .ac-btn { min-height: 44px; }
.wb-scene .ac-choice__btn { min-height: 44px; }
.wb-paste { flex: 1 1 100%; line-height: 1.65; }
.wb-saved { font-size: .85rem; color: var(--ac-fg-muted); flex: 1 1 100%; }
@container (max-width: 420px) {
  .wb-head { grid-template-columns: 1.5rem 2.4rem minmax(0, 1fr); padding: .65rem .6rem; }
  .wb-arrow { display: none; }
  .wb-edit { padding: 0 .6rem .8rem; }
  .wb-top, .wb-fixed { padding-left: .6rem; padding-right: .6rem; }
}
`;

export const PARTS = [
  { id: 'goal', name: '目標', ask: '最後你想拿到什麼？給誰用？', ok: '再問自己一次：這是我最後想拿到的結果嗎？', doubt: '我看不出做完會是什麼樣子。你自己確認：最後你想拿到什麼？給誰用？', miss: '還沒寫。AI 只能猜你要什麼。', hold: '例如：一頁老闆看得懂的上個月總結' },
  { id: 'scale', name: '尺度', ask: '做到多好？涵蓋到哪裡？', ok: '看得出要做到哪裡。再問自己：做到這裡，真的夠了嗎？', doubt: '我看不出標準在哪。你自己確認：做到什麼程度、涵蓋到哪裡，才算好？', miss: '還沒寫。做一點點，也算做到。', hold: '例如：1,240 張訂單全部都要算到' },
  { id: 'limit', name: '界線', ask: '什麼不能動？哪些事要先問你？', ok: '有說哪裡要停下來。', doubt: '我看不出它該在哪裡停。你自己確認：有沒有什麼不能動，或要先問你？', miss: '還沒寫。它可能動到你沒要它動的東西。', hold: '例如：寄出之前先問我' },
  { id: 'check', name: '驗收', ask: '做完給你看什麼，你才知道對不對？', ok: '有看得到的東西。再問自己：拿到以後，我會真的去對嗎？', doubt: '我看不出你要它交什麼證據。你自己確認：做完以後，你眼睛看得到什麼？', miss: '還沒寫。它說「做好了」，你也無從確認。', hold: '例如：把兩邊的總額都寫出來，要一樣' },
  { id: 'report', name: '回報', ask: '你想怎麼看結果？多長、什麼先講？', ok: '有說你想怎麼看。', doubt: '我看不出你想怎麼看。你自己確認：要多長？什麼先講？', miss: '還沒寫。你可能拿到一長篇，或只有一句「完成了」。', hold: '例如：先講三句重點，再附表格' },
];

// 每個情境：一句小願望當起點，每一格兩句可以直接點的例句（故意用到詞彙卡的詞）
// id 會存進願望卡，pstack 單元的 make-skill.js 用它找按鈕的名字（CARD_HINTS），也會 import 這份 SCENES；加新的 id 兩邊都要處理
export const SCENES = [
  {
    id: 'essay', name: '改期末報告', start: '幫我改期末報告。',
    ex: {
      goal: ['把我的期末報告改到老師讀完，說得出我的主張和三個理由。', '找出我的期末報告裡說不通的地方，讓我交出去之前自己改好。'],
      scale: ['整份 12 頁從頭到尾都要看，一段都不能跳過。', '每個主張都找一個反例，找不到就寫找不到。'],
      check: ['把改過的地方用紅字標出來，每一處寫一句為什麼改。', '每筆引用都寫出來源和頁數，我會抽 3 筆自己翻書對。'],
      limit: ['我的主張、數字和引文都不能動，覺得有問題先問我。', '不要替我加新的內容，也不要編參考資料。'],
      report: ['先用三句話講最該改的地方，細節我問了你再展開。', '照頁數排成一張表：原句、改成什麼、為什麼。'],
    },
  },
  {
    id: 'mail', name: '寄活動通知', start: '幫我寄活動通知給會員。',
    ex: {
      goal: ['寄一封週年慶通知給會員，讓他們知道哪一天、有什麼優惠、怎麼報名。', '把週年慶的通知信寫好，每位會員一封，稱呼都要對。'],
      scale: ['300 位會員一個都不能漏，也不能有人收到兩封。', '每一封的稱呼都要對，寫錯名字的一封都不能有。'],
      check: ['列出名單總人數和重複人數。總數要是 300，重複要是 0。', '先想邊界情況：沒填信箱的、重複的、已經退會的，各列出有幾個人。'],
      limit: ['寄出之前先讓我看過，我說可以才寄。', '不要寫「最後機會」這種催人的話。'],
      report: ['先用一句話說能不能寄。後面附表格，寄不到的人排最前面。', '五行以內，細節我問了你再展開。'],
    },
  },
  {
    id: 'trip', name: '排一趟旅行', start: '幫我訂台南三天兩夜的行程。',
    ex: {
      goal: ['排一趟台南三天兩夜，帶爸媽一起去，不趕路、吃得好。', '把台南三天兩夜的住宿、車票、餐廳都訂好。'],
      scale: ['每天走路不超過 5,000 步，總花費 15,000 元以內。', '行程要能優雅降級：每一站都附一個下雨也能去的地方。'],
      check: ['把每一筆花費加起來，算式寫給我看，總數不能超過預算。', '每一站都附官網連結，營業時間我自己點開來對。'],
      limit: ['訂房、買票之前都先問我，不要自己付錢。', '查不到的就寫查不到，不要編。'],
      report: ['先給我一天一行的總表，我說想看哪天再展開。', '排成一頁，我要自己打電話確認的事放最前面。'],
    },
  },
  {
    id: 'sales', name: '咖啡店銷售', start: '幫我看一下上個月的銷售。',
    ex: {
      goal: ['從上個月的訂單裡，找出下個月的菜單該留什麼、該停賣什麼，給老闆開會用。', '把上個月的銷售整理成一頁，讓沒看過報表的新同事也看得懂。'],
      scale: ['上個月 1,240 張訂單全部都要算到，一張都不能漏。', '每一個結論都要說得出是哪幾張訂單算出來的。'],
      check: ['列出每個品項的杯數和金額。加起來要等於我給你的總額，兩個數字都寫出來。', '每個結論後面都寫是從哪幾天看出來的，我會抽 3 個自己查。'],
      limit: ['看不懂的訂單先列出來問我，不要自己猜。', '不要改我的原始檔，也不要把客人的名字和電話寫進去。'],
      report: ['先給我三句結論，我問了你再展開。', '一頁以內，你最沒把握的 3 件事放最前面。'],
    },
  },
  {
    id: 'own', name: '寫我自己的', start: '',
    ex: {
      goal: ['我想要〔最後拿到的東西〕，給〔誰〕用。'],
      scale: ['〔多少份／幾天／全部〕都要做到，一個都不能漏。', '沒看過的〔誰〕看〔多久〕，就說得出〔什麼〕。'],
      check: ['做完列出〔哪個數字〕，要等於〔多少〕。', '做好之後，給我看〔前後對照／清單〕，我會自己抽 3 個來對。', '寫完列出〔日期、時間、電話〕，各是根據我給的哪一句。'],
      limit: ['〔哪些東西〕不能動。', '刪除、付款、寄給別人之前，都先問我。'],
      report: ['先用三句話講重點，我問了你再展開。', '一頁以內，你最沒把握的 3 件事放最前面。'],
    },
  },
];

export const CLOSING = '有做不到的地方，直接告訴我卡在哪裡，不要只說「做好了」。';

// 先踩煞車的三種情況：不能復原、會花到錢或別人的時間、你自己沒辦法驗收。
// 只認得字面，所以每個提醒都附一顆「略過」。
const RISKS = [
  { id: 'undo', re: /刪除|刪掉|刪光|刪(?!節)|清掉|清空|丟掉|覆蓋|取消/, why: '做了很難復原，要它先問你。', add: '刪除或覆蓋任何東西之前，先列給我看，我說可以才動手。' },
  { id: 'send', re: /寄出|寄給|寄(?!不出)|發送|發給|傳給|群發|發布|貼到|上架/, why: '送出去就收不回來，要它先問你。', add: '送出去之前先讓我看過，我說可以才送。' },
  { id: 'money', re: /付款|付錢|刷卡|匯款|轉帳|下單|購買|買(?!菜)|預約|訂購|訂(?!單|位表|位紀錄|價|閱|正)|請人/, why: '會花到錢，或用掉別人的時間，要它先問你。', add: '要付錢、下訂或麻煩別人之前，都先問我。' },
  { id: 'verify', re: /合約|法律|官司|吃藥|用藥|症狀|診斷|生病|看病|報稅|投資|股票|保險/, why: '對不對，你自己很難確認。要它把依據也交出來。', add: '不要直接下結論。列出依據和出處，我拿去問專業的人。', skip: '這個我自己看得出來，略過' },
];
const SKIP = '這次不會，略過';
const ASKS_FIRST = /先問|問過我|問我|先讓我|讓我看過|讓我確認|經過我|我同意|我確認|我說可以|等我|不要自己|不要直接(付|寄|送|刪|買|訂)/;
const HAS_SOURCE = /依據|出處|來源|專業的人|專家|律師|醫師|醫生|藥師|會計師/;
// ---- 一看就知道不行的說法。整格每一句都是這種話才警告，只要有一句說到具體的東西就不算 ----
const ANY = '(?:請|麻煩|務必|一定|你|我|幫我|給我|要|得|都|全部|通通|所有|每一?[件個項份張頁段題封次]|盡量|儘量|盡力)*';
const DO = '(?:做|弄|改|寫|整理|處理|檢查|看|搞)?';
const TAIL = '(?:一點|一些|些|一聲|一下|一遍|結果|就好|就行|就可以|即可|喔|哦|啦|了)*';
const TELL = new RegExp(`^${ANY}(?:全部)?${DO}(?:完成|完|好)(?:了|後|之後|以後|的時候)*(?:再|就|請|要)*(?:跟我說|告訴我|通知我|回報我|說|講)${TAIL}$`);
const PRAISE = new RegExp(`^${ANY}${DO}[到得的]?(?:越多?越|最|很|更|超級?|非常|夠)*(?:好|完美|仔細|認真|用心|漂亮|專業|厲害|棒|多)${TAIL}$`);
const TRY_HARD = new RegExp(`^${ANY}(?:仔細|認真|好好|用心|小心)[地的]?${DO}${TAIL}$`);
const NO_CHECK = /^(?:幾乎|應該|大概|基本上|其實|我|都|就|也)*(?:不用|不必|不需要|免|沒必要)(?:再|特別|真的)*(?:檢查|驗收|確認|證明|對)(?:了|也可以|也沒關係|沒關係|就好|啦)*$/;
const WHATEVER = /隨便|怎樣都|看著辦|自己決定|你決定|自己看|沒有意見|沒意見|無所謂|不知道|都好|都可以|可以|一下+/g;
const sentences = (v) => v.split(/[，,。；;、！!？?\n]+/).map((s) => s.replace(/\s+/g, '')).filter(Boolean);
/** 整格都是空話時，是哪一種：tell 做完跟我說、praise 請做到最好、nocheck 不用檢查、whatever 隨便；不是空話回傳 null */
function emptyTalk(v) {
  const kinds = sentences(v).map((s) => (TELL.test(s) ? 'tell' : NO_CHECK.test(s) ? 'nocheck' : PRAISE.test(s) || TRY_HARD.test(s) ? 'praise'
    : /[^你我就了好啦哈的吧喔哦嗯呢啊讓給由它也]/.test(s.replace(WHATEVER, '')) ? null : 'whatever'));
  return kinds.length && kinds.every(Boolean) ? kinds[0] : null;
}
/** 讀不出意思：只有符號，或同一個字一直重複 */
const noMeaning = (v) => { const t = v.replace(/[^\p{L}\p{N}]/gu, ''); return !t || (t.length > 2 && new Set(t).size === 1 && !/[0-9]/.test(t)); };
const VAGUE_GOAL = /優化|改善一下|弄好|弄一下|好一點|看一下|處理一下|整理一下/;
// 只說了動作（「幫我整理廠商報價」），沒說做出來是什麼、給誰用
const ONLY_ACTION = /^(請|麻煩)?你?(幫我|幫忙|替我)?(整理|處理|看|改|弄|分析|檢查|研究|規劃)/;
// ---- 目標寫成動作：「幫我寫一張公告」。只擋整格都沒說到結果的，提到結果或對誰有用就放行；看得出一點的只問一句 ----
const PLEASE = /^(?:我|想|要|請|麻煩|拜託|可以|可不可以|能不能|你|您)*(?:幫我們?|幫忙|替我們?)(?!的)/;
const BARE_VERB = /^(?:寫|做|畫|寄|發|訂|排|改|翻譯|製作|設計|規劃|安排|準備|擬|草擬)(?![到得出])/;
// 做完以後，誰會怎樣、能做什麼、不會發生什麼
const RESULT = new RegExp([
  '讓(?!(?:它|他|她|內容|整體)?(?:更|變|比較|看起來)+(?:好|棒|漂亮|完美|專業))', '(?:^|[^人天剛口])才(?!藝|華)', '為了', '以免|免得|避免|省得|以便|方便|好讓',
  '[就能可]以?(?:看|聽|說|答|找|懂|知道|分得|馬上|直接|不用)', '得(?:出|懂|到|完|來|起|開|清|住|下|成|回|上|動)|願意|照著|[要拿收領退搶談借]到|[拿要]回|[看聽讀弄搞]懂|學會|知道|明白|了解|記得',
  '不用再|不必再|不會|不再|不要再|(?:沒有|不要有)(?:任何|半個|一個)?(?:人|住戶|客人|同學|同事|會員|家長)', '錄取|考上|及格|過關|通過',
  '(?:改|做|寫|整理|修|練|縮|調|弄|講|教)到(?!\\s*[0-9０-９第])', '(?:找|挑|選|算|查|抓|看|想)出', '給.{1,8}(?:看|用|參考|決定|挑|選|討論|開會|讀|聽)',
  '[^費使信套引作採利應實不沒麼]用的?(?=$|[，。；、,.！!])',
].join('|'));
// 看得出一點結果：要什麼形式、給誰、想知道的是什麼、要它挑出哪一個
const HALF = /(?:幫我們?|幫忙|替我們?)(?:選|挑|找|推薦|決定|比較|算|查)|[成出].{0,10}(?:表|清單|頁|圖|簡報|卡|重點|步驟)|列出|給|哪|多少|什麼|怎麼|如何|為什麼|有沒有|是不是|會不會|能不能|要不要|值不值|提高|提升|增加|減少|降低/;
const HAND_OVER = /[寄發傳送轉交拿].{0,12}給.{1,6}$/;
const FILLER = /謝謝|感謝|感恩|拜託|麻煩|盡快|儘快|越快|快一點|急|清楚|完整|詳細|簡單|用心|好看|漂亮/;
/**
 * 目標是不是只有動作：'warn' 一看就只有動作；'ask' 看得出一點，問給誰用；null 不是這種（交給後面看）。
 * 只擋開頭是「幫我」的；「寫一張公告」這種沒有「幫我」的，最多問一句。
 */
export function actionOnly(v) {
  const t = v.replace(/\s+/g, '');
  const please = PLEASE.test(t);
  if (!(please || BARE_VERB.test(t)) || RESULT.test(t)) return null;
  const [first, ...rest] = sentences(v);
  const more = rest.some((s) => s.length > 2 && !FILLER.test(s) && !emptyTalk(s));
  if (!please) return more ? null : 'ask';
  return more || (HALF.test(first) && !HAND_OVER.test(first)) ? 'ask' : 'warn';
}
const ACTION_KEY = (v) => `action:${v.slice(0, 8)}`;
const ACTION_SKIP = '就是這樣，略過';

// ---- 認得出來的說法。沒對到不代表不行，只是換成一句問句 ----
const OUTCOME = /[0-9０-９]|成|懂|給|讓|變|出|用|到|知道|決定|選|表格|清單|一(張|頁|份|封|篇)/;
const STANDARD = /說得出|答得出|看得懂|聽得懂|[看聽讀]懂|找得到|(?:看|讀|聽|念)(?:過|完)?一遍/;
// 「給我 10 個版本」是多做幾份，不是把標準講高（「3 個版本都要看過」不算）
const MORE_COPIES = /(?:[0-9０-９]|[兩二三四五六七八九十幾])\s*[個種份]?(?:不同的?)?(?:版本|長度|寫法|說法|語氣|風格)(?!.*(?:都|全部))/;
const HAS_AMOUNT = /[0-9０-９]|[兩二三四五六七八九百千萬]|十(?!分)|一(?:張|個|份|筆|封|頁|句|段|天|週|月|人|次|件|條|題|半|倍|樣)|每一?[個天張份位筆頁段句題封件條項]|全部|所有|通通|整[個本份篇張段頁批套場組班]|從頭到尾|任何一|一半|幾倍|至少|最多|不超過|以內|只(?:要|做|看|改)/;
const EVIDENCE = /[0-9０-９]|列出|列成|列給|給我看|貼|附|寫出|算式|數字|總數|總額|人數|數量|幾[個筆人張份頁段行封次天件條題句字元步列]|多少[個筆人張份頁錢元字]|第幾|對得上|對照|比對|並排|逐|一[段句筆頁條]一[段句筆頁條]|標出|標上|標示|標註|標明|紅字|螢光|顏色|截圖|照片|影片|連結|網址|出處|來源|依據|原文|原句|頁數|頁碼|清單|表格|打開|點開|念(給|一遍)|示範|試[跑用做]/;
// 回報：看得出多長、什麼形式、什麼順序
const SHAPE = /[0-9０-９一二兩三四五六七八九十幾半]\s*(句|行|頁|張|段|點|個|件|條|項|欄|字|秒|分鐘)|表|清單|條列|列出|圖|重點|結論|摘要|先|最後|最前|順序|排|簡短|簡單|短|展開|白話|中文|英文/;
// 界線：去掉「不要亂改」「小心一點」這種話之後，還剩下什麼
const VAGUE_LIMIT = /(請|先)?(不要|不可以|不能|不准|別|勿)?(給我)?亂[改動做寫刪弄猜編講來搞加調買寄花]*(東西)?|小心|注意|謹慎|應該|一點|一下|沒有|沒什麼|都可以|隨便|[好無喔啦吧就\s，。；、！!.]/g;
const tooVagueLimit = (v) => v.replace(VAGUE_LIMIT, '').length < 2 || (v.length < 4 && !/[不別先問]/.test(v));

/** 界線那一格有沒有直接說「這次不做」，例如「只做表，不下單」「先不要寄出」。「有人臉的不能刪」只講了一部分，不算 */
const saysNo = (r, limit) => new RegExp(`(^|[，。；、\\s])(這次|先|我|請|絕對)*(不|別|沒有)(會|要|用|能|可以|真的)*(${r.re.source})(任何)?(東西|出去)?(?=$|[，。；、！!\\s])`).test(limit);

/**
 * 願望裡有沒有「先踩煞車」的事。「先不要寄」「不下單」這種已經說不做的，不算。
 * keys 記得是哪一句裡的字（前面四個字＋那個字）：skips 裡有的就不再提醒，換了一句話會重新提醒。
 */
export function findRisks(card, skips = []) {
  const text = `${card.goal}\n${card.scale}`.replace(/(先不要|不要|先別|別|不用|不能|不會|不(?=下單|付|買|訂|寄|刪))[^，。；、\n]{0,8}/g, '');
  return RISKS.flatMap((r) => {
    const hits = [...text.matchAll(new RegExp(r.re, 'g'))]
      .map((m) => ({ hit: m[0], key: `${r.id}:${text.slice(Math.max(0, m.index - 4), m.index)}${m[0]}` }))
      .filter((x) => !skips.includes(x.key));
    if (!hits.length) return [];
    const handled = r.id === 'verify' ? HAS_SOURCE.test(`${card.limit}\n${card.check}`) : ASKS_FIRST.test(card.limit) || saysNo(r, card.limit);
    return [{ ...r, hit: hits[0].hit, keys: hits.map((x) => x.key), handled }];
  });
}

/**
 * 看一格：{status: 'empty'|'warn'|'ask'|'ok', tips: [{text, add?, skip?, keys?}]}
 * warn 只給一看就知道不行的（空話、〔〕沒換、讀不出意思、目標只有動作、風險沒寫先問我）；ask 是認不出來，問一句請讀者自己確認，不算錯。
 * add 是可以直接加進界線的話，skip 是略過鈕的字，keys 是略過時要記下的東西。
 */
export function checkPart(id, card, scene, skips = []) {
  const part = PARTS.find((p) => p.id === id);
  const v = (card[id] || '').trim();
  const risks = id === 'limit' ? findRisks(card, skips).filter((r) => !r.handled) : [];
  const riskTips = risks.map((r) => ({ text: `願望裡有「${r.hit}」：${r.why}`, add: r.add, skip: r.skip || SKIP, keys: r.keys }));
  if (!v) return { status: 'empty', tips: riskTips.length ? riskTips : [{ text: part.miss.replace('還沒寫。', '') }] };
  const warn = (text) => ({ status: 'warn', tips: [{ text }] });
  const ask = (text = part.doubt) => ({ status: 'ask', tips: [{ text }] });
  if (/〔[^〕]*〕/.test(v)) return warn('〔〕裡面還沒換成你自己的內容。');
  if (riskTips.length) return { status: 'warn', tips: riskTips };
  if (noMeaning(v)) return warn('這一格讀不出意思，AI 也會看不懂。');
  const empty = emptyTalk(v);
  if (id === 'limit') return ASKS_FIRST.test(v) || !tooVagueLimit(v) ? { status: 'ok', tips: [{ text: part.ok }] } : ask(/亂/.test(v) ? '怎樣算「亂」，它不知道。寫一樣不能動的東西，或一件要先問你的事。' : undefined);
  if (id === 'report') return SHAPE.test(v) ? { status: 'ok', tips: [{ text: part.ok }] } : ask();
  // 目標、尺度、驗收：整格都是空話才警告
  if (/^[0-9０-９\s.,]+$/.test(v)) return warn('只有一個數字，看不出是幾份、幾頁，還是幾天。');
  if (empty === 'tell') return warn(id === 'check' ? '「做完跟我說」不算驗收，它只要說一句就過關了。換成你看得到的東西。' : '這是叫它做完說一聲，不是你要的結果。');
  if (empty === 'nocheck') return warn('不檢查的話，它說什麼你都只能相信。寫一樣做完要給你看的東西。');
  if (empty === 'praise') return warn({ goal: '「好」是你的感覺，它不知道你要什麼。寫你最後想拿到的東西。', scale: '「好」沒有標準。寫「全部」「哪幾頁」，或誰看了要說得出什麼。', check: '「好」沒有標準，它說有就有。寫一樣你看得到的東西。' }[id]);
  if (empty === 'whatever') return warn('這樣等於讓它自己決定，它多半會挑最省事的做法。');
  if (id === 'goal') {
    const small = '這還是小願望：看不出你最後要拿到什麼、給誰用。';
    if (v === scene?.start || v.length < 3 || (v.length < 18 && VAGUE_GOAL.test(v) && !RESULT.test(v))) return warn(small);
    const action = actionOnly(v);
    if (action === 'warn') return skips.includes(ACTION_KEY(v)) ? { status: 'ok', tips: [{ text: part.ok }] }
      : { status: 'warn', tips: [{ text: '這是動作。做完了，事情就成了嗎？寫你最後想拿到的結果、給誰用。', skip: ACTION_SKIP, keys: [ACTION_KEY(v)] }] };
    if (action === 'ask') return ask('看得出要它做什麼。再問自己：給誰用？做完以後，怎樣才算成了？');
    if (v.length < 10 && ONLY_ACTION.test(v) && !OUTCOME.test(v)) return warn(small);
    return v.length < 18 && !OUTCOME.test(v) && !RESULT.test(v) ? ask() : { status: 'ok', tips: [{ text: part.ok }] };
  }
  if (id === 'scale' && sentences(v).length < 3 && MORE_COPIES.test(v) && !STANDARD.test(v)) return ask('這是多做幾份給你挑。原本那一份，要好到什麼程度？');
  return (id === 'scale' ? HAS_AMOUNT.test(v) || STANDARD.test(v) : EVIDENCE.test(v)) ? { status: 'ok', tips: [{ text: part.ok }] } : ask();
}

const passed = (res) => res.status === 'ok' || res.status === 'ask';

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
  const skipStore = ctx.persist('skips', { version: 1, default: {}, validate: (v) => Boolean(v) && typeof v === 'object' && Object.values(v).every((a) => Array.isArray(a) && a.every((x) => typeof x === 'string')) });
  const skips = () => skipStore.get()[scene.id] || [];

  let scene = sceneOf(cardStore.get()?.scene) || SCENES[0];
  let card = loadCard();
  let open = firstTodo();
  let undo = null;

  function loadCard() {
    const last = cardStore.get();
    if (last && last.scene === scene.id) return Object.fromEntries(PARTS.map((p) => [p.id, last[p.id]]));
    return { ...(draftStore.get()[scene.id] || blank(scene)) };
  }
  const result = (id) => checkPart(id, card, scene, skips());
  function firstTodo() { return PARTS.find((p) => !passed(checkPart(p.id, card, scene, skips())))?.id ?? null; }
  const isFull = () => PARTS.every((p) => passed(result(p.id)));

  function save() {
    draftStore.set({ ...draftStore.get(), [scene.id]: { ...card } });
    // 鍵的順序照舊（check 在 limit 前），存檔長得和以前一樣；畫面和 text 才用新的五格順序
    const { goal, scale, check, limit, report } = card;
    cardStore.set({ scene: scene.id, goal, scale, check, limit, report, complete: isFull(), text: composeText(card) });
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
      h('p', { class: 'wb-fixed wb-literal' }, '下面的提醒只認得字面，不是評分。寫得好不好，你自己決定。'),
      PARTS.map((p) => rows[p.id].el),
      h('p', { class: 'wb-fixed' }, `每張卡最後都會附上這句：${CLOSING}`)),
    h('div', { class: 'wb-acts' }, copyBtn, clearBtn, h('p', { class: 'wb-paste' }, '貼進 AI 之後，接著貼你的資料。不想外流的內容先拿掉。'), saved)));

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

  /** 這一格之後第一個空的或有警告的格子（繞一圈）；都沒有回傳 null */
  function nextTodo(id) {
    const i = PARTS.findIndex((p) => p.id === id);
    return [...PARTS.slice(i + 1), ...PARTS.slice(0, i)].find((p) => !passed(result(p.id)))?.id ?? null;
  }

  function changed() { undo = null; save(); render(); }

  /** 略過這個提醒。還沒寫過的情境只記略過，不存成願望卡 */
  function onSkip(keys) {
    skipStore.set({ ...skipStore.get(), [scene.id]: [...new Set([...skips(), ...keys])] });
    if (draftStore.get()[scene.id]) save();
    undo = null;
    render();
  }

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
      skipStore.set(undo.skips);
      if (undo.last) cardStore.set(undo.last); else cardStore.reset();
      undo = null;
    } else {
      undo = { card, drafts: { ...draftStore.get() }, skips: { ...skipStore.get() }, last: cardStore.get() };
      for (const s of [draftStore, skipStore]) {
        const rest = { ...s.get() };
        delete rest[scene.id];
        s.set(rest);
      }
      if (cardStore.get()?.scene === scene.id) cardStore.reset();
      card = blank(scene);
    }
    open = firstTodo();
    render();
  }

  // ---- 畫面 ----
  function render() {
    const all = Object.fromEntries(PARTS.map((p) => [p.id, result(p.id)]));
    const full = PARTS.filter((p) => passed(all[p.id])).length;
    const wrote = PARTS.filter((p) => card[p.id].trim()).length;
    setText(count, wrote < PARTS.length ? `寫了 ${wrote}／5 格` : full < PARTS.length ? `五格都寫了，${PARTS.length - full} 格有提醒` : '五格都寫了');
    count.classList.toggle('is-full', full === PARTS.length);
    for (const p of PARTS) paintRow(p, rows[p.id], all[p.id]);
    setText(clearBtn, undo ? '復原剛剛清空的' : '清空這張');
    clearBtn.disabled = !undo && !skips().length && PARTS.every((p) => card[p.id] === blank(scene)[p.id]);
    setText(saved, undo ? '已清空。按錯了可以復原。' : draftStore.get()[scene.id] ? '已存在這個瀏覽器裡，重新整理也還在。不會上傳。' : '寫了就會自動存在這個瀏覽器裡，不會上傳。');
  }

  function paintRow(p, r, res) {
    const isOpen = open === p.id;
    const v = card[p.id].trim();
    r.el.classList.toggle('is-open', isOpen);
    r.head.setAttribute('aria-expanded', String(isOpen));
    r.edit.hidden = !isOpen;
    r.dot.className = `wb-dot is-${res.status}`;
    r.dot.textContent = { ok: '✓', warn: '!', ask: '?', empty: '' }[res.status];
    setText(r.state, { ok: '（有寫）', warn: '（有提醒）', ask: '（有寫，問你一句）', empty: '（還沒寫）' }[res.status]);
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
        t.skip ? h('div', { class: 'wb-fix' },
          t.add ? h('button', { type: 'button', class: 'ac-btn', onclick: () => {
            card.limit = [...card.limit.split('\n').map((s) => s.trim()).filter(Boolean), t.add].join('\n');
            changed();
            r.ta.focus({ preventScroll: true });
          } }, `＋ 加上「${t.add}」`) : null,
          h('button', { type: 'button', class: 'ac-btn', onclick: () => { onSkip(t.keys); r.ta.focus({ preventScroll: true }); } }, t.skip)) : null))), { ok: 'ok', warn: 'warn', ask: 'info', empty: res.tips.some((t) => t.add) ? 'warn' : 'info' }[res.status]);
    }
    const to = nextTodo(p.id);
    setText(r.next, to ? `${passed(res) ? '下一格' : '先跳過，去寫'}：${PARTS.find((x) => x.id === to).name} →` : passed(res) ? '五格都寫了，看整張 →' : '先看整張 →');
  }

  function fit(ta) { ta.style.height = 'auto'; ta.style.height = `${ta.scrollHeight + 2}px`; }
  function setText(node, text) { if (node.textContent !== text) node.textContent = text; }

  render();
  // 寬度變了才重算輸入框高度
  let width = 0;
  ctx.onResize((size) => { if (size.width !== width) { width = size.width; if (open) fit(rows[open].ta); } });
}
