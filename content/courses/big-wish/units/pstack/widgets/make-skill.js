// 做自己的按鈕：三格（願望、名字、什麼時候按）即時變成一個 SKILL.md。
// 讀得到上一個單元「願望產生器」存在瀏覽器裡的願望卡就帶進來；讀不到也能從範例或空白開始。
// 存放位置與欄位規則依 Claude Code 與 Cursor 的官方文件（2026-12-18 查閱）：
//   https://code.claude.com/docs/en/skills 、 https://docs.grok.com/build/agents-window/skills （Cursor 改名後的文件） 、 https://agentskills.io/specification
// 狀態存在讀者瀏覽器（ctx.persist），不上傳。
import { copyTextButton } from './cards.js';

// name 是放進工具用的英文名字，zh 是聊天視窗（備忘錄標題）用的中文名字
export const SAMPLES = [
  {
    id: 'notes', label: '整理上課筆記', name: 'class-notes', zh: '整理上課筆記', when: '下課後，把筆記變成複習重點。',
    body: '目標：把我這次貼給你的上課筆記，整理成考前十分鐘看得完的重點。\n尺度：這次貼的筆記從頭到尾都要整理到，不要只做前面幾頁。\n界線：我筆記裡沒寫的不要加進來。看不懂的地方先列出來問我。\n驗收：每一條重點後面，附上我筆記裡的原句，我要自己對。\n回報：最多十條，老師說會考的排最前面。',
  },
  {
    id: 'closing', label: '打烊日報', name: 'closing-report', zh: '打烊日報', when: '每天打烊後，把當天的訂單整理成日報。',
    body: '目標：把我這次給你的訂單，整理成店長三十秒看得完的日報。\n尺度：這次給你的訂單，每一筆都要算到，一筆都不能漏。\n界線：看不懂的訂單先列出來問我，不要自己猜。\n驗收：列出總杯數和總金額，寫出你是怎麼加的，我要拿來對收銀機。\n回報：最多五行。最後一行寫明天要注意什麼。',
  },
  {
    id: 'reply', label: '回客人的信', name: 'reply-guest', zh: '回客人的信', when: '客人寫信來問事情或抱怨，要擬回信的時候。',
    body: '目標：幫我回覆我貼上的這封信，讓客人知道我們看懂了，也知道接下來會怎麼做。\n尺度：客人信裡提到的每一件事都要回到，一件都不能漏。\n界線：不要答應退款或賠償，需要的話先問我。只寫草稿，不要寄出。\n驗收：把客人提到的每一件事列成清單，旁邊寫出回信的哪一句回答了它。\n回報：先給我回信，再給我那張清單。',
  },
  {
    id: 'plain', label: '說人話', name: 'plain-words', zh: '說人話', when: 'AI 說的話看不懂，要它重說一遍的時候。', noCheck: true,
    body: '把你上一則訊息重說一遍。不要用術語，話要講得清楚。說簡單一點、短一點，像一個人在跟另一個人講話。',
  },
  { id: 'own', label: '寫我自己的', name: '', when: '', body: '' },
];
// 願望產生器的情境 → 英文名字、時機、中文名字的建議。只有目標還是那個情境的現成句子時才用；沒列在這裡的情境就留空
const CARD_HINTS = {
  essay: ['essay-review', '交報告之前，要它幫我看一遍。', '改期末報告'],
  sales: ['sales-review', '要看一段時間賣得怎麼樣的時候。', '咖啡店銷售'],
  mail: ['member-mail', '要寄通知給會員的時候。', '寄活動通知'],
  trip: ['trip-plan', '要排一趟旅行的時候。', '排一趟旅行'],
};
/** 現成的名字要跟著放的地方換：聊天視窗用中文，放進工具用英文。讀者自己取的名字原樣回傳 */
export const placeName = (name, source, place) => (source.zh && [source.name, source.zh].includes(name) ? (place === 'chat' ? source.zh : source.name) : name);
/** 開頭那一句（目標）還在講同一件事嗎？算兩個字兩個字重疊多少，改幾個字算同一件，整句換掉就不算 */
export function sameTopic(text, original) {
  const first = (t) => t.split('\n').map((l) => l.replace(/^\s*目標[：:]/, '').replace(/[-\s，。、；：「」！？]/g, '')).find(Boolean) || '';
  const a = first(text); const b = first(original);
  if (b.length < 2) return a === b;
  let hit = 0;
  for (let i = 0; i < b.length - 1; i++) if (a.includes(b.slice(i, i + 2))) hit += 1;
  return hit / (b.length - 1) >= 0.7;
}
const ADD_CHECK = '驗收：做完附上證據，讓我自己對得起來。例如數字、清單或連結。';
const MY_DATA = '我這次給你的資料';

export const PLACES = {
  chat: { label: '聊天視窗' },
  claude: { label: 'Claude Code', dir: '~/.claude/skills', doc: 'https://code.claude.com/docs/en/skills' },
  cursor: { label: 'Cursor（Grok Build）', dir: '~/.cursor/skills', doc: 'https://docs.grok.com/build/agents-window/skills' },
};

// ---- 檢查。err 一定要改才能存；warn 建議改；ok 沒問題 ----
// 這些字在檔案開頭會被讀成「是／否／空的」或數字，不是名字
const YAML_WORDS = ['true', 'false', 'null', 'yes', 'no', 'on', 'off', 'y', 'n'];
const YAML_NUMBER = /^(0x[0-9a-f]+|0o[0-7]+|[0-9]+e[0-9]+)$/;
const RESERVED = ['synced', 'ship', 'ship-local', 'steward'];
const BUILT_IN = ['agents', 'batch', 'clear', 'code-review', 'color', 'compact', 'config', 'context', 'debug', 'doctor', 'effort', 'goal', 'help', 'init', 'loop', 'mcp', 'model', 'recap', 'rename', 'run', 'simplify', 'usage', 'verify'];
export const fixName = (v) => v.toLowerCase().replace(/[\s_.]+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').slice(0, 64).replace(/^-|-$/g, '');

/** 名字。聊天視窗只是拿它當備忘錄的標題，什麼字都行；放進工具才有限制。spare 是中文名字沒辦法直接轉時，拿來建議的英文名字 */
export function checkName(v, place = 'claude', spare = '') {
  if (place === 'chat') return v ? { level: 'ok', text: '可以用。它會是備忘錄的標題，中文、英文都行。' } : { level: 'warn', text: '還沒取名字。用中文就可以，例如「打烊日報」。' };
  const fix = fixName(v);
  const bad = (text) => ({ level: 'err', text, fix: fix && fix !== v ? fix : null });
  if (!v) return { level: 'err', text: '還沒取名字。用英文小寫，例如 closing-report。' };
  if (/[㐀-鿿぀-ヿ]/.test(v)) return { ...bad(`放進 ${PLACES[place].label}，名字用英文小寫、數字和 - 最保險。中文寫在下一格。`), fix: (/[a-z]{3}/.test(fix) ? fix : spare) || null };
  if (/[A-Z]/.test(v)) return bad('要全部小寫。');
  if (/[\s_]/.test(v)) return bad('不能有空白或底線，用 - 連起來。');
  if (/[^a-z0-9-]/.test(v)) return bad('只能用英文小寫、數字和 -。');
  if (/^-|-$|--/.test(v)) return bad('- 不能放在最前面、最後面，也不能連續兩個。');
  if (v.length > 64) return bad('太長了，最多 64 個字。');
  if (!/[a-z]/.test(v)) return { level: 'err', text: '只有數字，工具不會把它當成名字。至少要有一個英文字母。', fix: `my-${v}` };
  if (YAML_WORDS.includes(v) || YAML_NUMBER.test(v)) return { level: 'err', text: `「${v}」在檔案裡有別的意思，不會被當成名字。換一個。`, fix: `my-${v}` };
  if (RESERVED.includes(v)) return { level: 'err', text: `「${v}」是 Claude Code 保留的名字，換一個。` };
  if (BUILT_IN.includes(v)) return { level: 'warn', text: `Claude Code 本來就有 /${v}。用同一個名字，會蓋掉原本的。建議換一個，例如 my-${v}。`, fix: `my-${v}` };
  return { level: 'ok', text: `可以用。以後打 /${v} 就叫得出來。` };
}

export function checkWhen(v) {
  if (!v.trim()) return { level: 'err', text: '還沒寫。一個月後，你會靠這句話想起它是做什麼的。' };
  if (/〔[^〕]*〕/.test(v)) return { level: 'warn', text: '〔〕裡面還沒換成你自己的內容。' };
  return { level: 'ok', text: '這句話會跟名字放在一起，提醒你它是做什麼的。' };
}

const HAS_CHECK = /驗收|證據|列出|列成|清單|寫出|對照|核對|對得上|對得起來|附上|截圖|連結|出處|數字|總數|總金額|筆數|人數|反例/;
// 數量、金額、日期多半只有這一次才對；「上個月」「明天」每次按都還對得上，不提醒
// 「抽 3 筆」「最多 5 張」「1 頁以內」每次都一樣，也不提醒
const ONCE = /(抽出?\s*|最多\s*|前\s*)?([0-9０-９][0-9０-９,，]*\s*(?:張|位|封|份|頁|元|筆|人|月|號|日))(?!以內|之內|以下)/g;
const onceIn = (v) => [...new Set([...v.matchAll(ONCE)].filter((m) => !m[1]).map((m) => m[2]))].slice(0, 3);

/** 願望這一格：回傳一串提醒（可能同時有好幾件），沒有問題時是一句 ok */
export function checkBody(v, { noCheck = false, noOnce = false } = {}) {
  if (!v.trim()) return [{ id: 'empty', level: 'err', text: '還沒寫。把你常常貼給 AI 的那段話，貼進來。' }];
  const out = [];
  if (/〔[^〕]*〕/.test(v)) out.push({ id: 'blank', level: 'warn', text: `裡面還有〔〕。每次都不一樣的東西，寫成「${MY_DATA}」，按的時候再給它。` });
  if (!noCheck && !HAS_CHECK.test(v)) out.push({ id: 'check', level: 'warn', text: '沒看到驗收。它說「做好了」，你要怎麼確認？' });
  const once = onceIn(v);
  if (!noOnce && once.length) out.push({ id: 'once', level: 'warn', text: `「${once.join('」「')}」下次還一樣嗎？只有這一次才對的，換成「${MY_DATA}」這種說法。` });
  return out.length ? out : [{ id: 'ok', level: 'ok', text: noCheck ? '可以。這種好不好，你看一眼就知道，不用另外寫驗收。' : '可以。有寫驗收，也沒有只能用一次的東西。' }];
}

/** 檔案裡的願望那一段。Claude Code 會把 $1、$2… 換成按的時候接在後面的字，金額要寫成 \$1 才會照原樣 */
export const skillBody = (body, place = 'claude') => (place === 'claude' ? body.trim().replace(/(^|[^\\])\$(?=\d)/g, '$1\\$') : body.trim());
/** 檔案開頭的幾行設定 */
export const skillHead = ({ name, when }) => ['---', `name: ${name}`, `description: ${JSON.stringify(when.trim().replace(/\s+/g, ' '))}`, 'disable-model-invocation: true', '---'];
/** 產生 SKILL.md 的全文。預覽用同樣的兩個函式畫，內容才會一樣 */
export const buildSkill = (draft, place = 'claude') => [...skillHead(draft), '', skillBody(draft.body, place), ''].join('\n');

/** 請 AI 代理幫忙放檔案的整段話 */
export function askToSave(draft, place) {
  const skill = buildSkill(draft, place).trimEnd();
  let bar = '=====';
  while (skill.includes(bar)) bar += '=';
  return [
    `請幫我建立這個檔案：${PLACES[place].dir}/${draft.name}/SKILL.md`,
    '資料夾還沒有就先建立。已經有同名的檔案就停下來問我，不要蓋掉。',
    `檔案內容是下面兩條 ${bar} 中間的全部文字，一個字都不要改：`,
    bar, skill, bar,
    '做完把檔案打開，內容列給我看，我要對一遍。',
  ].join('\n');
}

/**
 * 讀上一個單元存的願望卡：{scene, goal, scale, check, limit, report, complete, text}。
 * 沒做過、清空了、版本不同或只寫了一格，都回傳 null（getJSON 讀不到時給 null，不會丟錯）。
 * compose 是願望產生器的 composeText：有的話照現在的五格順序（目標、尺度、界線、驗收、回報）重組，
 * 舊存檔的 text 是舊順序（驗收在界線前）也會排好；沒有就用存著的 text。
 * scenes 是願望產生器的現成題：目標還是現成的那件事，才給建議的名字；改成別的事就留空，讓讀者自己取。
 */
export function readWishCard(getJSON, scenes = [], compose = null) {
  const path = new URL('../more-words/', document.baseURI).pathname;
  const raw = getJSON(`el:${path}:ac-widget:wish-builder:w:p:card`);
  const d = raw?.v === 1 ? raw.d : null;
  const filled = d ? ['goal', 'scale', 'check', 'limit', 'report'].filter((k) => typeof d[k] === 'string' && d[k].trim()) : [];
  if (filled.length < 2 || !filled.includes('goal') || typeof d.text !== 'string' || !d.text.trim()) return null;
  const preset = scenes.find((s) => s.id === d.scene)?.ex.goal || [];
  const [name, when, zh = ''] = (preset.some((g) => sameTopic(d.goal, g)) && CARD_HINTS[d.scene]) || ['', ''];
  const body = (typeof compose === 'function' && compose(d)?.trim()) || d.text.trim();
  return { id: 'card', label: '我的願望卡', name, zh, when, body };
}

const CSS = `
.mk { display: grid; gap: 1rem; }
.mk p, .mk h4 { margin: 0; }
.mk-cols { display: grid; gap: 1rem; }
@container (min-width: 720px) { .mk-cols { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start; } }
.mk-form { display: grid; gap: 1.1rem; min-width: 0; }
.mk-f { display: grid; gap: .45rem; min-width: 0; }
.mk-f h4, .mk-out h4 { font-size: 1rem; line-height: 1.5; color: var(--ac-fg); }
.mk-n { display: inline-grid; place-items: center; width: 1.5rem; height: 1.5rem; margin-right: .4rem; border-radius: 50%; color: var(--ac-bg-elev); font: 700 .85rem/1 var(--ac-font-mono); background: var(--mk-c); }
.mk-1 { --mk-c: var(--ac-accent); } .mk-2 { --mk-c: var(--ac-info); } .mk-3 { --mk-c: var(--ac-warn); }
.mk-in { width: 100%; box-sizing: border-box; min-height: 44px; padding: .55rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: 1rem; line-height: 1.65; }
textarea.mk-in { min-height: 7rem; resize: vertical; }
.mk-in:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.mk-in::placeholder { color: var(--ac-fg-subtle); }
.mk-name { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: .4rem; }
.mk-name span { font: 700 1.2rem/1 var(--ac-font-mono); color: var(--ac-fg-muted); }
.mk-name .mk-in { font-family: var(--ac-font-mono); }
.mk .ac-wnote { margin: 0; padding: .5rem .7rem; font-size: .92rem; }
.mk-tip + .mk-tip { margin-top: .55rem; padding-top: .55rem; border-top: 1px solid var(--ac-border); }
.mk-fix { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .4rem; }
.mk-fix .ac-btn { min-height: 44px; white-space: normal; text-align: left; }
.mk-out { border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius); background: var(--ac-surface); padding: .85rem .9rem; display: grid; gap: .75rem; min-width: 0; }
.mk-cap { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem .8rem; }
.mk-key { font: 700 1.05rem/1.4 var(--ac-font-mono); padding: .4rem .8rem; border: 1px solid var(--ac-accent); border-bottom-width: 4px; border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); color: var(--ac-accent); overflow-wrap: anywhere; min-width: 0; }
.mk-key.is-off { border-color: var(--ac-border-strong); border-style: dashed; color: var(--ac-fg-muted); }
.mk-st { font-size: .9rem; color: var(--ac-fg-muted); }
.mk-st.is-ok { color: var(--ac-ok); font-weight: 600; }
.mk-st.is-err { color: var(--ac-danger); font-weight: 600; }
.mk-lab { font-size: .88rem; line-height: 1.6; color: var(--ac-fg-muted); }
.mk-lab code { overflow-wrap: anywhere; }
.mk-file { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-code-bg); overflow: hidden; }
.mk-path { padding: .4rem .7rem; border-bottom: 1px solid var(--ac-border); font: .82rem/1.5 var(--ac-font-mono); color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.mk-code { margin: 0; padding: .6rem .7rem; font: .85rem/1.65 var(--ac-font-mono); color: var(--ac-fg); white-space: pre-wrap; overflow-wrap: anywhere; background: none; border: 0; }
.mk-code .mk-p { display: block; border-left: 4px solid var(--mk-c, transparent); padding-left: .55rem; min-height: 1.65em; }
.mk-code .mk-p.is-none { color: var(--ac-fg-muted); }
.mk-how { margin: 0; padding-left: 1.3rem; font-size: .95rem; line-height: 1.7; }
.mk-how li { margin: .2rem 0; }
.mk-how code { overflow-wrap: anywhere; }
.mk .ac-choice--seg { justify-self: start; }
.mk-acts { display: flex; flex-wrap: wrap; gap: .5rem; }
.mk .ac-choice__btn { min-height: 44px; }
.mk-acts .ac-btn { min-height: 44px; white-space: normal; }
.mk-end { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .4rem .8rem; font-size: .82rem; color: var(--ac-fg-muted); }
.mk-end span { flex: 1 1 14rem; }
.mk-end .ac-btn { min-height: 44px; }
`;

export async function mount(el, ctx) {
  const { h, note, choiceGroup, getJSON } = ctx.lib;
  ctx.css(CSS);
  // 現成題的句子在上一個單元的檔案裡；讀不到就當成讀者自己寫的，名字留空
  const { SCENES = [], composeText } = await import('../../more-words/widgets/builder.js').catch(() => ({}));
  const card = readWishCard(getJSON, SCENES, composeText);
  const sources = card ? [card, ...SAMPLES] : SAMPLES;
  const sourceOf = (id) => sources.find((s) => s.id === id);
  const fresh = (s) => ({ name: placeName(s.name, s, st.place), when: s.when, body: s.body, noCheck: !!s.noCheck, noOnce: false, base: s.body });
  const isDraft = (d) => !!d && ['name', 'when', 'body'].every((k) => typeof d[k] === 'string');

  // from 從哪一句開始；place 要放在哪裡；drafts 每個起點各自改到哪裡
  const store = ctx.persist('button', {
    default: { from: null, place: 'chat', drafts: {} },
    validate: (v) => !!PLACES[v?.place] && !!v.drafts && typeof v.drafts === 'object' && Object.values(v.drafts).every(isDraft),
  });
  const st = store.get();
  let from = sourceOf(st.from) ? st.from : sources[0].id;
  let draft = load();
  let undo = null;

  function load() {
    const s = sourceOf(from);
    const d = st.drafts[from];
    // 願望卡在上一頁改過、這裡還沒動過：換成最新的
    if (!d || (from === 'card' && d.body === d.base && d.base !== s.body)) return fresh(s);
    // 現成範例的字換過（例如補了尺度）、讀者沒動過內容：內容換成新的，名字和說明照舊
    if (from !== 'card' && d.body === d.base && d.base !== s.body) { d.body = s.body; d.base = s.body; }
    // 以前存的現成名字都是英文，打開時也照現在放的地方換
    d.name = placeName(d.name, s, st.place);
    return d;
  }
  /** 內容換成別的事了：現成的名字和說明對不上，清掉（讀者自己改過的不動） */
  function dropName() {
    const s = sourceOf(from);
    if (!draft.body.trim() || sameTopic(draft.body, s.body)) return;
    if ([s.name, s.zh].includes(draft.name)) draft.name = name.value = '';
    if (draft.when === s.when) draft.when = when.value = '';
  }
  function changed() { undo = null; st.from = from; st.drafts[from] = draft; store.save(); render(); }

  // ---- 左邊：三格 ----
  const pick = choiceGroup(sources.map(({ id, label }) => ({ id, label })), {
    label: '從哪一句開始', value: from, onChange: (id) => { from = id; draft = load(); undo = null; st.from = from; store.save(); fill(); render(); },
  });
  const body = h('textarea', { class: 'mk-in', rows: '6', 'aria-label': '願望：把你常常貼給 AI 的那段話，貼進來', placeholder: '把你常常貼給 AI 的那段話，貼進來。', oninput: () => { draft.body = body.value; dropName(); fit(); changed(); } });
  const name = h('input', { class: 'mk-in', type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', oninput: () => { draft.name = name.value.trim(); changed(); } });
  const when = h('input', { class: 'mk-in', type: 'text', 'aria-label': '什麼時候會按它，一句話', placeholder: '每天打烊後，把當天的訂單整理成日報。', oninput: () => { draft.when = when.value; changed(); } });
  const notes = { body: note({ tone: 'ok' }), name: note({ tone: 'ok' }), when: note({ tone: 'ok' }) };
  const step = (n, title, ...rest) => h('div', { class: `mk-f mk-${n}` }, h('h4', {}, h('span', { class: 'mk-n', 'aria-hidden': 'true' }, n), title), rest);
  const form = h('div', { class: 'mk-form' },
    step(1, '它要幫你做什麼？', h('p', { class: 'mk-lab' }, card ? '你在〈學更多詞〉做的願望卡已經帶過來了。也可以換一句：' : ['先挑一句來改，或寫你自己的。在〈', h('a', { href: '../more-words/' }, '學更多詞'), '〉做過願望卡的話，這裡會多一個「我的願望卡」。']), pick.el, body, notes.body),
    step(2, '取個名字', h('div', { class: 'mk-name' }, h('span', { 'aria-hidden': 'true' }, '/'), name), notes.name),
    step(3, '什麼時候會按它？', when, notes.when));

  // ---- 右邊：做出來的按鈕 ----
  const key = h('span', { class: 'mk-key' });
  const status = h('span', { class: 'mk-st', 'aria-live': 'polite' });
  const place = choiceGroup(Object.entries(PLACES).map(([id, p]) => ({ id, label: p.label })), {
    label: '要放在哪裡', value: st.place, variant: 'seg', onChange: (id) => {
      st.place = id;
      draft.name = name.value = placeName(draft.name, sourceOf(from), id);
      store.save(); render();
    },
  });
  // 換地方之後名字不能用了：在切換鈕旁邊就說，讀者打的字不動
  const nameNote = note({ tone: 'bad' });
  const pathEl = h('div', { class: 'mk-path' });
  const code = h('pre', { class: 'mk-code', tabindex: '0', 'aria-label': '檔案內容' });
  const how = h('div', {});
  const copy = copyTextButton(ctx, () => (st.place === 'chat' ? draft.body.trim() : askToSave(draft, st.place)), '', { primary: true });
  const save = h('button', { type: 'button', class: 'ac-btn', onclick: () => {
    const url = URL.createObjectURL(new Blob([buildSkill(draft, st.place)], { type: 'text/markdown' }));
    const a = h('a', { href: url, download: 'SKILL.md' });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  } }, '下載 SKILL.md，自己放');
  const out = h('div', { class: 'mk-out' },
    h('h4', {}, '你的按鈕'), h('div', { class: 'mk-cap' }, key, status),
    h('p', { class: 'mk-lab' }, '要放在哪裡用？只用 ChatGPT 的話，不用改。'), place.el, nameNote,
    h('div', { class: 'mk-file' }, pathEl, code),
    h('div', { class: 'mk-acts' }, copy, save), how);

  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => {
    if (undo) { draft = undo; draft.name = placeName(draft.name, sourceOf(from), st.place); undo = null; } else { undo = draft; draft = fresh(sourceOf(from)); }
    if (undo) delete st.drafts[from]; else st.drafts[from] = draft;
    store.save(); fill(); render();
  } });
  const saved = h('span', {});
  el.append(h('div', { class: 'mk' }, h('div', { class: 'mk-cols' }, form, out), h('div', { class: 'mk-end' }, saved, reset)));

  function fill() { body.value = draft.body; name.value = draft.name; when.value = draft.when; fit(); }
  function fit() { body.style.height = 'auto'; body.style.height = `${body.scrollHeight + 2}px`; }
  const setText = (node, t) => { if (node.textContent !== t) node.textContent = t; };

  /** 一格下面的說明；內容沒變就不重畫，螢幕閱讀器才不會重複念 */
  function say(box, tips, buttons) {
    const sig = JSON.stringify(tips);
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    const worst = tips.some((t) => t.level === 'err') ? 'bad' : tips.some((t) => t.level === 'warn') ? 'warn' : 'ok';
    box.say(h('div', {}, tips.map((t) => h('div', { class: 'mk-tip' }, t.text, buttons?.(t)))), worst);
  }
  const fixBtn = (label, fn, focus) => h('button', { type: 'button', class: 'ac-btn', onclick: () => { fn(); fill(); changed(); focus.focus({ preventScroll: true }); } }, label);

  function render() {
    const chat = st.place === 'chat';
    const r = { body: checkBody(draft.body, draft), name: checkName(draft.name, st.place, sourceOf(from).name), when: checkWhen(draft.when) };
    name.placeholder = chat ? '打烊日報' : 'closing-report';
    name.setAttribute('aria-label', chat ? '名字：中文、英文都可以' : '名字：用英文小寫、數字和 -');
    say(notes.body, r.body, (t) => ({
      check: h('div', { class: 'mk-fix' },
        fixBtn('＋ 加一句驗收', () => { draft.body = `${draft.body.trimEnd()}\n${ADD_CHECK}`; }, body),
        fixBtn('不用，我看一眼就知道好不好', () => { draft.noCheck = true; }, body)),
      once: h('div', { class: 'mk-fix' }, fixBtn('下次也一樣，不用改', () => { draft.noOnce = true; }, body)),
    }[t.id]));
    say(notes.name, [r.name], (t) => (t.fix ? h('div', { class: 'mk-fix' }, fixBtn(`改成 ${t.fix}`, () => { draft.name = t.fix; }, name)) : null));
    say(notes.when, [r.when]);

    const all = [...r.body, r.name, r.when];
    const missing = [!draft.body.trim() && '願望', !draft.name && '名字', draft.name && r.name.level === 'err' && '換一個名字', !draft.when.trim() && '什麼時候按它'].filter(Boolean);
    const warns = all.filter((t) => t.level === 'warn').length;
    const named = !!draft.name && r.name.level !== 'err';
    setText(key, draft.name ? `/${draft.name}` : '還沒有名字');
    key.classList.toggle('is-off', !named);
    setText(status, missing.length ? `還差：${missing.join('、')}` : warns ? `可以用了，有 ${warns} 個建議` : '可以用了');
    status.className = `mk-st${missing.length ? ' is-err' : warns ? '' : ' is-ok'}`;

    const badName = !!draft.name && !named;
    nameNote.hidden = !badName;
    if (badName) say(nameNote, [{ level: 'err', text: `「${draft.name}」只能在聊天視窗用。放進 ${PLACES[st.place].label}，${/[^a-z0-9-]/.test(draft.name) ? '名字要用英文小寫、數字和 -。' : '要換一個名字。'}` }],
      () => h('div', { class: 'mk-fix' }, h('button', { type: 'button', class: 'ac-btn', onclick: () => { name.scrollIntoView({ block: 'center' }); name.focus({ preventScroll: true }); } }, '去改名字')));

    // 檔案預覽：左邊的色條對應三格的號碼顏色
    const line = (t, n) => h('span', { class: `mk-p${n ? ` mk-${n}` : ' is-none'}` }, t || ' ');
    if (chat) {
      setText(pathEl, '貼給 AI 的話');
      code.replaceChildren(line(draft.body.trim() || '（還沒寫）', 1));
    } else {
      const text = skillBody(draft.body, st.place);
      setText(pathEl, `${PLACES[st.place].dir}/${named ? draft.name : '（名字）'}/SKILL.md`);
      const color = { 1: 2, 2: 3 }; // 第 2 行是名字、第 3 行是說明
      code.replaceChildren(...skillHead({ ...draft, name: draft.name || '（名字）' }).map((t, i) => line(t, color[i])), line(text || '（還沒寫）', 1));
    }
    // 貼進聊天視窗只要有那段話就行；做成檔案才要三格都齊
    copy.disabled = chat ? !draft.body.trim() : missing.length > 0;
    save.disabled = missing.length > 0;
    save.hidden = chat;
    const label = chat ? '複製這段話' : `複製，請 ${PLACES[st.place].label} 幫我放好`;
    if (copy.dataset.label !== label) copy.setLabel(label);
    renderHow(named);
    setText(reset, undo ? '復原我剛剛寫的' : '重來');
    reset.disabled = !undo && ['name', 'when', 'body'].every((k) => draft[k] === fresh(sourceOf(from))[k]) && draft.noCheck === !!sourceOf(from).noCheck && !draft.noOnce;
    setText(saved, undo ? '已經清掉你改的內容。按錯了可以復原。' : '寫的東西只存在這個瀏覽器裡，重新整理也還在，不會上傳。');
  }

  function renderHow(named) {
    const p = PLACES[st.place];
    const nm = named ? draft.name : '（名字）';
    const sig = `${st.place} ${nm}`;
    if (how.dataset.sig === sig) return;
    how.dataset.sig = sig;
    if (st.place === 'chat') {
      how.replaceChildren(h('ol', { class: 'mk-how' },
        h('li', {}, '貼進 ChatGPT，後面接著貼這一次的資料，再送出。'),
        h('li', {}, '存進手機或電腦的備忘錄，標題寫 ', h('code', {}, `/${nm}`), '，第一行寫什麼時候用。下次搜尋名字就找得到。')));
      return;
    }
    how.replaceChildren(h('ol', { class: 'mk-how' },
      h('li', {}, `把複製的那段話貼給 ${p.label}，它會幫你建好檔案。`),
      h('li', {}, '它把檔案內容列給你看。跟上面的對一遍，一樣才算放好。'),
      h('li', {}, '以後在對話框打 ', h('code', {}, `/${nm}`), '，後面接著貼這一次的資料。')),
    h('p', { class: 'mk-lab' }, '「disable-model-invocation: true」這一行的意思是：你按了，它才會動。AI 不會自己跑去用它。'),
    h('p', { class: 'mk-lab' }, '路徑開頭的 ~ 是你電腦裡自己的資料夾。位置出自 ', h('a', { href: p.doc, target: '_blank', rel: 'noopener' }, `${p.label} 的官方文件`), '。'));
  }

  fill();
  render();
  let width = 0;
  ctx.onResize((size) => { if (size.width !== width) { width = size.width; fit(); } });
}
