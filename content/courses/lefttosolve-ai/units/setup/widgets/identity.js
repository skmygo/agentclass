// noreply 信箱與 git 身分（單元 2 的主力 widget）
// ① 輸入 GitHub 帳號與（選填）數字 ID → 產生 noreply 信箱；
// ② 「commit 會公開什麼」預覽（格式同 runs/git-identity.json 第 4 步的 git log 輸出）；
// ③ 產生兩行 git config 指令，切換「只設在這個 repo／全域 --global」，用三個 repo 方塊標出誰受影響，
//    並附本課沙盒實跑（runs/git-identity.json、runs/git-global.json）的對應步驟；
// ④ 「這個信箱能用嗎？」：貼任一信箱，判斷是 GitHub noreply（可以）、私人／公司／學校信箱（不行）或格式錯誤。
// 輸入用 ctx.persist 記住。帳號另外同步到全課提示詞卡片的共用值（與 _shared/promptcard.js 的 STORE 同一個鍵），
// 同一頁下方的提示詞卡片會自動帶入；那邊改了帳號，這裡也跟著更新。
// props：data-run-anchor＝頁面上實跑小節的錨點（不含 #），預覽區的連結會指過去。

const DOMAIN = 'users.noreply.github.com';
const DEMO = { handle: 'your-handle', id: '12345678' };       // 和實跑紀錄用的示範值相同
const SHARED = 'ac:lefttosolve-ai:vars';                       // _shared/promptcard.js 的 STORE
const NOREPLY_RE = /^(?:(\d+)\+)?([A-Za-z0-9-]+)@users\.noreply\.github\.com$/i;
const PERSONAL = new Set(['gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.com.tw', 'ymail.com', 'hotmail.com', 'outlook.com',
  'live.com', 'msn.com', 'icloud.com', 'me.com', 'mac.com', 'proton.me', 'protonmail.com', 'pm.me', 'aol.com', 'gmx.com',
  'gmx.net', 'yandex.com', 'qq.com', '163.com', '126.com', 'hinet.net', 'msa.hinet.net', 'naver.com']);

const CSS = `
.gi { display: grid; gap: 1rem; }
.gi-sec { display: grid; gap: .55rem; min-width: 0; }
.gi-sec + .gi-sec { border-top: 1px solid var(--ac-border); padding-top: .95rem; }
.gi-h { margin: 0; font-size: 1rem; font-weight: 700; display: flex; gap: .5rem; align-items: center; }
.gi-n { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 1.55rem; height: 1.55rem; border-radius: 999px;
  background: var(--ac-accent); color: var(--ac-accent-fg); font-size: .8rem; font-weight: 700; }
.gi-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr)); gap: .65rem .9rem; }
.gi-field { display: grid; gap: .25rem; align-content: start; min-width: 0; }
.gi-field label { font-size: .9rem; font-weight: 600; }
.gi-opt { font-weight: 400; color: var(--ac-fg-muted); }
.gi-input { font: inherit; font-family: var(--ac-font-mono); font-size: .95rem; min-height: 40px; padding: .35rem .6rem; width: 100%; box-sizing: border-box;
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); }
.gi-input::placeholder { color: var(--ac-fg-subtle); }
.gi-input:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 1px; }
.gi-input[aria-invalid="true"] { border-color: var(--ac-danger); }
.gi-msg { font-size: .85rem; line-height: 1.55; color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.gi-msg.is-bad { color: var(--ac-danger); }
.gi-msg.is-warn { color: var(--ac-warn); }
.gi-msg.is-ok { color: var(--ac-ok); }
.gi-msg:empty { display: none; }
.gi-hint { margin: 0; font-size: .86rem; line-height: 1.6; color: var(--ac-fg-muted); }
.gi-mail { margin: 0; padding: .6rem .75rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev);
  font-family: var(--ac-font-mono); font-size: 1rem; line-height: 1.5; overflow-wrap: anywhere; }
.gi-mail .gi-id { color: var(--ac-cat-3); font-weight: 700; }
.gi-mail .gi-hd { color: var(--ac-cat-1); font-weight: 700; }
.gi-mail .gi-dm { color: var(--ac-fg-muted); }
.gi-legend { display: flex; flex-wrap: wrap; gap: .2rem .9rem; margin: 0; padding: 0; list-style: none; font-size: .82rem; color: var(--ac-fg-muted); }
.gi-legend li::before { content: ""; display: inline-block; width: .7em; height: .7em; border-radius: 2px; margin-right: .35em; background: currentColor; vertical-align: -.05em; }
.gi-legend .gi-l-id { color: var(--ac-cat-3); }
.gi-legend .gi-l-hd { color: var(--ac-cat-1); }
.gi-legend .gi-l-dm { color: var(--ac-fg-muted); }
.gi-legend span { color: var(--ac-fg-muted); }
.gi-tag { display: inline-block; font-family: var(--ac-font-sans); font-size: .78rem; font-weight: 600; padding: .05rem .5rem; border-radius: 999px;
  margin-left: .4rem; vertical-align: .1em; border: 1px solid currentColor; }
.gi-tag[data-tone="ok"] { color: var(--ac-ok); background: var(--ac-ok-soft); }
.gi-tag[data-tone="warn"] { color: var(--ac-warn); background: var(--ac-warn-soft); }
.gi-tag[data-tone="info"] { color: var(--ac-info); background: var(--ac-info-soft); }
.gi-tag[data-tone="bad"] { color: var(--ac-danger); background: var(--ac-danger-soft); }
.gi-row { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
.gi-row .ac-btn { min-height: 38px; }
.gi-status { font-size: .86rem; color: var(--ac-fg-muted); }
.gi-status.is-ok { color: var(--ac-ok); }
.gi-status.is-warn { color: var(--ac-warn); }
.gi-term { margin: 0; padding: .6rem .75rem; border-radius: var(--ac-radius-sm); background: var(--ac-term-bg); color: var(--ac-term-fg);
  font-family: var(--ac-font-mono); font-size: .85rem; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.gi-term:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.gi-term .gi-p { color: var(--ac-term-prompt); user-select: none; }
.gi-term .gi-flag { color: var(--ac-ansi-9); font-weight: 700; text-decoration: underline wavy; text-underline-offset: 3px; }
.gi-term .gi-v { color: var(--ac-ansi-10); }
.gi-term .gi-muted { color: var(--ac-term-muted); }
.gi-commit { display: grid; gap: .1rem; }
.gi-commit .gi-k { color: var(--ac-term-muted); }
.gi-map { display: grid; gap: .45rem; }
.gi-global { display: grid; gap: .2rem; padding: .55rem .7rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .9rem; min-width: 0; }
.gi-global[data-tone="warn"] { border-style: solid; border-color: var(--ac-warn); background: var(--ac-warn-soft); }
.gi-down { margin: 0; text-align: center; font-size: .84rem; color: var(--ac-fg-muted); }
.gi-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 11.5rem), 1fr)); gap: .5rem; margin: 0; padding: 0; list-style: none; }
.gi-card { display: grid; gap: .3rem; align-content: start; min-width: 0; padding: .55rem .7rem; border: 1px solid var(--ac-border);
  border-left: 4px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); font-size: .88rem; line-height: 1.55; }
.gi-card[data-tone="ok"] { border-left-color: var(--ac-ok); }
.gi-card[data-tone="warn"] { border-left-color: var(--ac-warn); background: var(--ac-warn-soft); }
.gi-card[data-tone="bad"] { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gi-name { font-weight: 700; font-size: .95rem; }
.gi-sub { color: var(--ac-fg-muted); font-size: .8rem; }
.gi-kv { margin: 0; overflow-wrap: anywhere; }
.gi-kv b { font-weight: 600; color: var(--ac-fg-muted); }
.gi-chip { justify-self: start; font-size: .8rem; font-weight: 700; padding: .1rem .55rem; border-radius: 999px; border: 1px solid currentColor; }
.gi-chip[data-tone="ok"] { color: var(--ac-ok); }
.gi-chip[data-tone="none"] { color: var(--ac-fg-muted); }
.gi-chip[data-tone="warn"] { color: var(--ac-warn); }
.gi-chip[data-tone="bad"] { color: var(--ac-danger); }
.gi-run { margin: 0; display: grid; gap: .3rem; min-width: 0; }
.gi-run figcaption { font-size: .82rem; line-height: 1.6; color: var(--ac-fg-muted); text-align: left; margin: 0; }
.gi-run .ac-wterm-wrap { margin: 0; }
.gi-ex { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
.gi-ex > span { font-size: .84rem; color: var(--ac-fg-muted); }
.gi-ex .ac-btn { min-height: 36px; }
.gi .ac-wnote { margin: 0; }
.gi-foot { display: flex; justify-content: flex-end; }
.gi-foot .ac-btn { min-height: 36px; }
`;

// 全形英數與符號 → 半形（中文輸入法常打出全形數字）
const half = (s) => String(s ?? '').replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/　/g, ' ');

export function checkHandle(raw) {
  const v = half(raw).trim();
  if (!v) return { state: 'empty' };
  if (v.startsWith('@')) return { state: 'bad', msg: '不用加 <code>@</code>，直接填後面的帳號名稱。' };
  if (/github\.com\//i.test(v)) return { state: 'bad', msg: '這是網址：只要填網址最後一段的帳號名稱。' };
  if (v.includes('@')) return { state: 'bad', msg: '這裡填帳號名稱，不是信箱。想檢查一個信箱能不能用，貼到最後一格「這個信箱能用嗎？」。' };
  const n = Array.from(v).length;
  if (n > 39) return { state: 'bad', msg: `帳號最多 39 個字，現在是 ${n} 個。` };
  const badChars = [...new Set(Array.from(v).filter((c) => !/[A-Za-z0-9-]/.test(c)))];
  if (badChars.length) {
    const list = badChars.slice(0, 5).map((c) => (/\s/.test(c) ? '空白' : `「${esc(c)}」`)).join('、');
    return { state: 'bad', msg: `帳號只能有英文字母、數字與連字號（<code>-</code>），不能有${list}。` };
  }
  if (v.startsWith('-') || v.endsWith('-')) return { state: 'bad', msg: '帳號不能以連字號開頭或結尾。' };
  return { state: 'ok', value: v, warn: v.includes('--') ? 'GitHub 註冊時不接受連續兩個連字號，確認有沒有打錯。' : '' };
}

export function checkId(raw) {
  const v = half(raw).trim();
  if (!v) return { state: 'empty' };
  if (!/^\d+$/.test(v)) return { state: 'bad', msg: '數字 ID 只能是數字，例如 <code>12345678</code>（noreply 信箱 <code>+</code> 號前面那一段）。' };
  if (v.startsWith('0')) return { state: 'bad', msg: 'ID 不會以 0 開頭，確認有沒有多打。' };
  if (v.length > 12) return { state: 'bad', msg: 'ID 不會這麼長，確認有沒有貼錯。' };
  return { state: 'ok', value: v };
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]); }
const code = (s) => `<code>${esc(s)}</code>`;

/**
 * 判斷一個信箱能不能當 commit 信箱。me＝讀者上面填的 {handle, id}（沒填是空字串）。
 * 回傳 null（沒輸入）或 {tone: 'ok'|'warn'|'bad', title, html}
 */
export function classifyEmail(raw, me = { handle: '', id: '' }) {
  let v = half(raw).trim();
  if (!v) return null;
  const angle = v.match(/<([^<>]*)>\s*$/);              // 「名字 <信箱>」的寫法
  if (angle) v = angle[1].trim();
  v = v.replace(/^mailto:/i, '');
  const bad = (title, html) => ({ tone: 'bad', title, html });
  if (!v) return bad('格式錯誤', '角括號裡是空的。');
  if (/\s/.test(v)) return bad('格式錯誤', '信箱裡不能有空白。');
  const parts = v.split('@');
  if (parts.length === 1) return bad('格式錯誤', '少了 <code>@</code>：信箱是「名稱<code>@</code>網域」。');
  if (parts.length > 2) return bad('格式錯誤', `有 ${parts.length - 1} 個 <code>@</code>，信箱只能有一個。`);
  const [local, domain] = parts;
  if (!local) return bad('格式錯誤', '<code>@</code> 前面是空的。');
  if (!domain) return bad('格式錯誤', '<code>@</code> 後面是空的，少了網域（例如 <code>gmail.com</code>）。');
  if (/\(none\)$/i.test(domain)) {
    return bad('不是真的信箱', `git 找不到身分設定時，會用「使用者名稱<code>@</code>電腦名稱」自己湊一個位址，像下方實跑第 5 步錯誤訊息裡的 ${code(v)}。這不是能用的信箱。`);
  }
  if (!/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(domain) || domain.split('.').some((p) => p.startsWith('-') || p.endsWith('-'))) {
    return bad('格式錯誤', `網域 ${code(domain)} 不對：應該像 <code>gmail.com</code>、<code>users.noreply.github.com</code> 這樣，用點分隔、至少兩段。`);
  }
  if (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local) || local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
    return bad('格式錯誤', `<code>@</code> 前面的 ${code(local)} 有信箱不允許的字元或點的位置不對。`);
  }
  const d = domain.toLowerCase();
  if (d === DOMAIN) {
    const m = local.match(/^(?:(\d+)\+)?([A-Za-z0-9-]+)$/);
    if (!m || checkHandle(m[2]).state !== 'ok') {
      return bad('看起來像 noreply，但格式不對', '<code>@</code> 前面應該是 <code>數字ID+帳號</code>（或只有 <code>帳號</code>），帳號只能有英數字與連字號，不能以連字號開頭或結尾。');
    }
    const [, id, handle] = m;
    const diff = [];
    if (me.handle && handle.toLowerCase() !== me.handle.toLowerCase()) diff.push(`帳號是 ${code(handle)}，你上面填的是 ${code(me.handle)}`);
    if (id && me.id && id !== me.id) diff.push(`ID 是 ${code(id)}，你上面填的是 ${code(me.id)}`);
    if (diff.length) {
      return { tone: 'warn', title: '是 noreply 信箱，但好像不是你的', html: `${diff.join('；')}。用了別人的 noreply 信箱，commit 不會算在你的帳號上。以 GitHub → Settings → Emails 顯示的為準。` };
    }
    return id
      ? { tone: 'ok', title: '可以用：GitHub noreply 信箱（建議的格式）', html: 'GitHub 用這個位址代表你：commit 會連到你的帳號，但不會露出你真正的信箱，這個位址也不收信。' }
      : { tone: 'ok', title: '可以用：GitHub noreply 信箱（只有帳號的舊格式）', html: 'GitHub 也認得這種格式，不會露出你真正的信箱。不過 Settings → Emails 現在顯示的多半是帶數字 ID 的格式，用那一個最保險。' };
  }
  if (d === 'github.com' && local.toLowerCase() === 'noreply') {
    return bad('不行：這是 GitHub 自己用的位址', `${code(v)} 是 GitHub 網頁介面替 commit 署名時用的位址，不是你的 noreply 信箱；用它 commit，不會算在你的帳號上。`);
  }
  if (d !== DOMAIN && /noreply/.test(d) && /github/.test(d)) {
    return bad('網域拼錯了', `GitHub 的 noreply 網域是 ${code(DOMAIN)}，你填的是 ${code(d)}。`);
  }
  if (/^example\.(com|org|net)$/.test(d) || d.endsWith('.example')) {
    return bad('不行：這是範例位址', `${code(d)} 是保留給文件當範例的網域（git 的錯誤訊息就用 <code>you@example.com</code> 當例子），不是誰的信箱。照抄會讓 commit 掛在一個不存在的信箱上。`);
  }
  const permanent = '寫進 commit 後，送出 PR 就公開在 commit 歷史裡，任何人都看得到，也可能被收集去寄垃圾信；已經推出去的 commit，事後改設定也改不掉。';
  if (PERSONAL.has(d)) return bad('不行：私人信箱', `${code(`@${d}`)} 是個人信箱。${permanent}`);
  if (/\.(edu|ac)(\.[a-z]{2})?$/.test(d)) return bad('不行：學校信箱', `${code(`@${d}`)} 看起來是學校的信箱。${permanent}`);
  return bad('不行：不是 GitHub 的 noreply 信箱', `${code(`@${d}`)} 可能是公司、學校或你自己網域的信箱。${permanent}公司信箱還可能牽涉公司的規定。`);
}

function readShared() {
  try { const v = JSON.parse(localStorage.getItem(SHARED) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}
function writeSharedHandle(handle) {
  try {
    const all = readShared();
    if (handle) { if (all.handle === handle) return; all.handle = handle; } else { if (!('handle' in all)) return; delete all.handle; }
    localStorage.setItem(SHARED, JSON.stringify(all));
  } catch { return; /* 無痕模式等：不同步也能用 */ }
  window.dispatchEvent(new CustomEvent('pc-vars'));      // 同頁的提示詞卡片重新讀值
}

// 三個 repo 在兩種設定下的狀態
function scopeModel(scope, who) {
  if (scope === 'local') {
    return {
      global: { tone: 'none', text: '維持你原本的設定，這次沒有動。' },
      repos: [
        { name: 'mathsolve', sub: 'Left to Solve 題庫（這次要用的）', cfg: `<code>.git/config</code> 有 <code>user.name</code>、<code>user.email</code>`, who, tone: 'ok', chip: '✓ 只有這裡用 noreply' },
        { name: '你的其他專案', sub: '例如個人作品', cfg: '<code>.git/config</code> 沒有身分設定', who: '沿用你原本的全域設定；全域也沒有時，git 會拒絕 commit（實跑第 5 步）', tone: 'none', chip: '— 不受影響' },
        { name: '公司專案', sub: '公司的 repo', cfg: '<code>.git/config</code> 沒有身分設定', who: '沿用你原本的全域設定（例如公司信箱）', tone: 'none', chip: '— 不受影響' },
      ],
      say: ['ok', '只有 mathsolve 的 <code>.git/config</code> 多了兩行。其他 repo 完全不知道這件事；不玩了，刪掉 mathsolve 資料夾，設定就跟著消失。驗收時 <code>git config --show-scope --get user.email</code> 的第一欄是 <code>local</code>。'],
    };
  }
  return {
    global: { tone: 'warn', text: `<code>~/.gitconfig</code> 被改成 ${who}，原本的值被直接蓋掉，git 不會提醒。` },
    repos: [
      { name: 'mathsolve', sub: 'Left to Solve 題庫（這次要用的）', cfg: '<code>.git/config</code> 沒有身分設定 → 沿用全域', who, tone: 'warn', chip: '! 能用，但跟著全域走' },
      { name: '你的其他專案', sub: '例如個人作品', cfg: '<code>.git/config</code> 沒有身分設定 → 沿用全域', who, tone: 'warn', chip: '! 被改到' },
      { name: '公司專案', sub: '公司的 repo', cfg: '<code>.git/config</code> 沒有身分設定 → 沿用全域', who, tone: 'bad', chip: '✗ 被改到：掛上你的 GitHub 帳號' },
    ],
    say: ['bad', '<code>--global</code> 寫進家目錄的 <code>~/.gitconfig</code>，整台電腦共用：原本的全域信箱被蓋掉；凡是沒有自己設定的 repo，之後的 commit 都掛上你的 GitHub 帳號與 noreply 信箱；以後誰再改全域，mathsolve 也跟著變。驗收時看到第一欄是 <code>global</code> 就要喊停。'],
  };
}

export function mount(el, ctx) {
  const { h, note, copyText, choiceGroup, stepBlocks, term, runStep } = ctx.lib;
  ctx.css(CSS);
  const anchor = (ctx.props.runAnchor || '').replace(/^#/, '');

  const store = ctx.persist('identity', {
    default: { handle: '', id: '', scope: 'local', check: '' },
    validate: (v) => v && typeof v.handle === 'string' && typeof v.id === 'string' && typeof v.check === 'string' && (v.scope === 'local' || v.scope === 'global'),
    version: 1,
  });
  const saved = store.get();
  const shared = readShared().handle;
  const startHandle = typeof shared === 'string' && checkHandle(shared).state === 'ok' ? shared : saved.handle;
  let scope = saved.scope;
  let runs = null;
  let pasteNote = '';

  const uidp = `gi-${Math.random().toString(36).slice(2, 8)}`;
  const field = (id, label, opt, input, msg) => h('div', { class: 'gi-field' },
    h('label', { for: id }, label, opt ? h('span', { class: 'gi-opt' }, `（${opt}）`) : null), input, msg);

  // ① 帳號與 ID
  const hMsg = h('div', { class: 'gi-msg', id: `${uidp}-hm`, 'aria-live': 'polite' });
  const iMsg = h('div', { class: 'gi-msg', id: `${uidp}-im`, 'aria-live': 'polite' });
  const hIn = h('input', { id: `${uidp}-h`, class: 'gi-input', type: 'text', value: startHandle, placeholder: DEMO.handle, maxlength: '80',
    spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', 'aria-describedby': hMsg.id });
  const iIn = h('input', { id: `${uidp}-i`, class: 'gi-input', type: 'text', value: saved.id, placeholder: DEMO.id, maxlength: '40',
    inputmode: 'numeric', spellcheck: 'false', autocomplete: 'off', 'aria-describedby': iMsg.id });
  const pasteMsg = h('div', { class: 'gi-msg is-ok', 'aria-live': 'polite' });
  const sec1 = h('section', { class: 'gi-sec', 'aria-labelledby': `${uidp}-s1` },
    h('h4', { class: 'gi-h', id: `${uidp}-s1` }, h('span', { class: 'gi-n', 'aria-hidden': 'true' }, '1'), '你的 GitHub 帳號'),
    h('div', { class: 'gi-fields' },
      field(hIn.id, 'GitHub 帳號', '', hIn, hMsg),
      field(iIn.id, '數字 ID', '選填，建議填', iIn, iMsg)),
    pasteMsg,
    h('p', { class: 'gi-hint', html: '數字 ID 在 GitHub → Settings → Emails 的 noreply 地址裡（<code>+</code> 號前面那串數字），也可以請 AI 執行 <code>gh api user --jq .id</code> 查。直接把整個 noreply 信箱貼進任一格也可以，會自動拆開。' }));

  // ② noreply 信箱與 commit 預覽
  const mailBox = h('p', { class: 'gi-mail', 'aria-label': '你的 noreply 信箱' });
  const mailNote = h('p', { class: 'gi-hint' });
  const mailCopyStatus = h('span', { class: 'gi-status', 'aria-live': 'polite' });
  const mailCopy = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '複製信箱');
  const commitBox = h('pre', { class: 'gi-term gi-commit', tabindex: '0', 'aria-label': 'commit 會公開的作者與信箱' });
  const commitNote = h('p', { class: 'gi-hint' });
  const sec2 = h('section', { class: 'gi-sec', 'aria-labelledby': `${uidp}-s2` },
    h('h4', { class: 'gi-h', id: `${uidp}-s2` }, h('span', { class: 'gi-n', 'aria-hidden': 'true' }, '2'), 'noreply 信箱與 commit 會公開什麼'),
    mailBox,
    h('ul', { class: 'gi-legend', 'aria-hidden': 'true' },
      h('li', { class: 'gi-l-id' }, h('span', {}, '數字 ID')), h('li', { class: 'gi-l-hd' }, h('span', {}, '帳號')),
      h('li', { class: 'gi-l-dm' }, h('span', {}, '固定的網域 @users.noreply.github.com'))),
    mailNote,
    h('div', { class: 'gi-row' }, mailCopy, mailCopyStatus),
    commitBox, commitNote);

  // ③ 設定指令與影響範圍
  const scopePick = choiceGroup([
    { id: 'local', label: '只設在這個 repo（建議）' },
    { id: 'global', label: '全域 --global' },
  ], { label: '設定範圍', value: scope, onChange: (id) => { if (id) { scope = id; save(); render(); } } });
  const cmdBox = h('pre', { class: 'gi-term', tabindex: '0', 'aria-label': '設定 git 身分的指令' });
  const cmdCopy = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' }, '複製這兩行');
  const cmdStatus = h('span', { class: 'gi-status', 'aria-live': 'polite' });
  const cmdHint = h('p', { class: 'gi-hint' });
  const globalBox = h('div', { class: 'gi-global' });
  const cards = h('ul', { class: 'gi-cards', 'aria-label': '三個 repo 會用哪個身分 commit' });
  const scopeSay = note({ tone: 'ok' });
  const runBox = h('figure', { class: 'gi-run', hidden: true });
  const sec3 = h('section', { class: 'gi-sec', 'aria-labelledby': `${uidp}-s3` },
    h('h4', { class: 'gi-h', id: `${uidp}-s3` }, h('span', { class: 'gi-n', 'aria-hidden': 'true' }, '3'), '設定指令與影響範圍'),
    scopePick.el,
    cmdBox,
    h('div', { class: 'gi-row' }, cmdCopy, cmdStatus),
    cmdHint,
    h('div', { class: 'gi-map' },
      globalBox,
      h('p', { class: 'gi-down', 'aria-hidden': 'true' }, '↓ 沒有自己設定的 repo，會沿用全域設定 ↓'),
      cards),
    scopeSay,
    runBox);

  // ④ 這個信箱能用嗎？
  const cIn = h('input', { id: `${uidp}-c`, class: 'gi-input', type: 'text', value: saved.check, inputmode: 'email', maxlength: '200',
    placeholder: '貼上任何信箱，例如 your.name@gmail.com', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off' });
  const verdict = note({ tone: 'info' });
  const exBox = h('div', { class: 'gi-ex' });
  const sec4 = h('section', { class: 'gi-sec', 'aria-labelledby': `${uidp}-s4` },
    h('h4', { class: 'gi-h', id: `${uidp}-s4` }, h('span', { class: 'gi-n', 'aria-hidden': 'true' }, '4'), '這個信箱能用嗎？'),
    field(cIn.id, '要檢查的信箱', 'AI 想用的、你平常用的都可以貼', cIn, null),
    exBox,
    verdict);

  const resetBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '清除我填的');
  el.append(h('div', { class: 'gi' }, sec1, sec2, sec3, sec4, h('div', { class: 'gi-foot' }, resetBtn)));

  function evaluate() {
    const hr = checkHandle(hIn.value);
    const ir = checkId(iIn.value);
    const demo = hr.state !== 'ok';
    const handle = demo ? DEMO.handle : hr.value;
    const id = demo ? DEMO.id : ir.state === 'ok' ? ir.value : '';
    const email = id ? `${id}+${handle}@${DOMAIN}` : `${handle}@${DOMAIN}`;
    return { hr, ir, demo, handle, id, email };
  }

  function setMsg(node, input, res, okText) {
    const bad = res.state === 'bad';
    input.setAttribute('aria-invalid', String(bad));
    node.className = `gi-msg ${bad ? 'is-bad' : res.warn ? 'is-warn' : ''}`;
    node.innerHTML = bad ? res.msg : res.warn || okText || '';
  }

  function render() {
    const s = evaluate();
    setMsg(hMsg, hIn, s.hr, s.hr.state === 'empty' ? '還沒填：下面先用實跑紀錄裡的示範帳號 <code>your-handle</code>。' : '');
    setMsg(iMsg, iIn, s.ir, s.ir.state === 'empty' && !s.demo ? '沒填 ID：會產生只有帳號的舊格式。'
      : s.ir.state === 'ok' && s.demo ? '已記下；填好帳號後一起代入。' : '');
    pasteMsg.textContent = pasteNote;

    // ② 信箱
    mailBox.innerHTML = `${s.id ? `<span class="gi-id">${esc(s.id)}</span>+` : ''}<span class="gi-hd">${esc(s.handle)}</span><span class="gi-dm">@${DOMAIN}</span>`
      + (s.demo ? '<span class="gi-tag" data-tone="info">示範值</span>'
        : s.id ? '<span class="gi-tag" data-tone="ok">建議的格式</span>' : '<span class="gi-tag" data-tone="warn">舊格式</span>');
    mailNote.innerHTML = s.demo
      ? (s.hr.state === 'bad' ? '帳號格式不對，先修正上面的帳號；這裡暫時顯示示範值。' : '填上你的帳號，這裡就會換成你的 noreply 信箱。')
      : s.id
        ? '這就是你的 commit 信箱。對照一下 GitHub → Settings → Emails 顯示的，兩者應該一字不差。'
        : '只有帳號的舊格式 GitHub 也認得，但現在建議用帶數字 ID 的格式（Settings → Emails 顯示的那一個）。補上 ID 就會換成新格式。';
    mailCopy.disabled = s.demo;
    commitBox.innerHTML = `<span class="gi-k">作者：</span>${esc(s.handle)}\n<span class="gi-k">信箱：</span>${esc(s.email)}`;
    commitNote.innerHTML = `送出 PR 後，任何人打開這個 commit 都看得到這兩行，而且會一直留在歷史裡。格式和實跑紀錄的 <code>git log -1 --format="作者：%an%n信箱：%ae"</code> 一樣${anchor ? `，<a href="#${esc(anchor)}">對照下面的實跑第 4 步</a>` : ''}。`
      + (scope === 'global' ? '<strong>選了全域時，公司專案的 commit 也會是這兩行。</strong>' : '');

    // ③ 指令
    const flag = scope === 'global' ? ' <span class="gi-flag">--global</span>' : '';
    cmdBox.innerHTML = [
      `<span class="gi-p">$</span> git config${flag} user.name <span class="gi-v">"${esc(s.handle)}"</span>`,
      `<span class="gi-p">$</span> git config${flag} user.email <span class="gi-v">"${esc(s.email)}"</span>`,
    ].join('\n') + (s.demo ? '\n<span class="gi-muted"># 示範值：填上你的帳號後換成你的</span>' : '');
    const local = scope === 'local';
    cmdCopy.disabled = !local || s.demo;
    cmdCopy.textContent = local ? '複製這兩行' : '不提供複製（不建議）';
    cmdStatus.className = `gi-status ${local ? '' : 'is-warn'}`;
    cmdStatus.textContent = !local ? '這組指令只是讓你看差別：多了 --global，影響整台電腦。' : s.demo ? '填上帳號後才能複製。' : '';
    cmdHint.innerHTML = local
      ? '這兩行要在題庫 repo 的資料夾裡執行，通常由 AI 照提示詞做；你知道它該長什麼樣，驗收時才對得上。設定後確認：<code>git config --show-scope --get user.email</code> 的第一欄要是 <code>local</code>。'
      : '和「只設在這個 repo」唯一的差別是 <code>--global</code>：設定改寫進家目錄的 <code>~/.gitconfig</code>，看下面哪些 repo 被改到。';

    const who = `<code>${esc(s.handle)} &lt;${esc(s.email)}&gt;</code>`;
    const m = scopeModel(scope, who);
    globalBox.dataset.tone = m.global.tone;
    globalBox.innerHTML = `<strong>全域設定 <code>~/.gitconfig</code></strong><span>${m.global.text}</span>`;
    cards.replaceChildren(...m.repos.map((r) => h('li', { class: 'gi-card', 'data-tone': r.tone },
      h('span', { class: 'gi-name' }, r.name),
      h('span', { class: 'gi-sub' }, r.sub),
      h('p', { class: 'gi-kv', html: `<b>設定：</b>${r.cfg}` }),
      h('p', { class: 'gi-kv', html: `<b>commit 身分：</b>${r.who}` }),
      h('span', { class: 'gi-chip', 'data-tone': r.tone }, r.chip))));
    scopeSay.say(m.say[1], m.say[0]);
    renderRun();

    // ④ 信箱檢查
    renderCheck(s);
    renderExamples(s);
  }

  function renderRun() {
    if (!runs) { runBox.hidden = true; return; }
    const pick = scope === 'local'
      ? { run: runs['git-identity'], steps: [2, 3], cap: '本課沙盒實跑（Ubuntu 24.04＋git 2.43.0，<code>runs/git-identity.json</code> 第 2、3 步）：設定在 <code>local</code>、<code>.git/config</code>，全域查不到（結束碼 1）。' }
      : { run: runs['git-global'], steps: [3, 4], cap: '本課沙盒實跑（Ubuntu 24.04＋git 2.43.0，<code>runs/git-global.json</code> 第 3、4 步）：用了 <code>--global</code> 之後，公司專案的 commit 換了身分，驗收指令顯示 <code>global</code>。' };
    const steps = pick.steps.map((n) => runStep(pick.run, n)).filter(Boolean);
    if (!steps.length) { runBox.hidden = true; return; }
    runBox.hidden = false;
    runBox.replaceChildren(h('figcaption', { html: pick.cap }), term(steps.flatMap((st) => stepBlocks(st, { showExit: true })), { label: '沙盒實跑的指令與輸出' }));
  }

  function renderCheck(s) {
    const me = { handle: s.demo ? '' : s.handle, id: s.demo ? '' : s.id };
    const r = classifyEmail(cIn.value, me);
    if (!r) {
      cIn.removeAttribute('aria-invalid');
      verdict.say('貼上一個信箱（例如 AI 想設定的那一個），這裡會告訴你能不能拿來 commit。也可以按上面的例子試試。', 'info');
      return;
    }
    cIn.setAttribute('aria-invalid', String(r.tone === 'bad' && r.title.startsWith('格式')));
    verdict.say(`<strong>${esc(r.title)}</strong><br>${r.html}`, r.tone === 'ok' ? 'ok' : r.tone === 'warn' ? 'warn' : 'bad');
  }

  function renderExamples(s) {
    const ex = [
      ['你的 noreply', s.email],
      ['私人信箱', 'your.name@gmail.com'],
      ['git 提示的範例', 'you@example.com'],
      ['少一段網域', `${s.handle}@noreply.github.com`],
    ];
    exBox.replaceChildren(h('span', {}, '試試：'), ...ex.map(([label, value]) => h('button', {
      type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `填入例子：${label}（${value}）`,
      onclick: () => { cIn.value = value; save(); renderCheck(evaluate()); },
    }, label)));
  }

  function save() {
    store.set({ handle: hIn.value.trim().slice(0, 80), id: iIn.value.trim().slice(0, 40), scope, check: cIn.value.slice(0, 200) });
  }

  // 整個 noreply 信箱貼進帳號或 ID 欄：拆成 ID 與帳號
  function trySplit(input) {
    const m = half(input.value).trim().match(NOREPLY_RE);
    if (!m) return false;
    hIn.value = m[2];
    iIn.value = m[1] || '';
    pasteNote = m[1] ? '偵測到完整的 noreply 信箱，已拆成數字 ID 與帳號。' : '偵測到只有帳號的 noreply 信箱，已填入帳號；數字 ID 請另外查。';
    return true;
  }

  function syncShared() {
    const r = checkHandle(hIn.value);
    if (r.state === 'ok') writeSharedHandle(r.value);
    else if (r.state === 'empty') writeSharedHandle('');
  }

  hIn.addEventListener('input', () => { pasteNote = ''; trySplit(hIn); syncShared(); save(); render(); });
  iIn.addEventListener('input', () => { pasteNote = ''; if (trySplit(iIn)) syncShared(); save(); render(); });
  cIn.addEventListener('input', () => { save(); renderCheck(evaluate()); });

  mailCopy.addEventListener('click', async () => {
    const ok = await copyText(evaluate().email);
    mailCopyStatus.className = `gi-status ${ok ? 'is-ok' : 'is-warn'}`;
    mailCopyStatus.textContent = ok ? '已複製信箱。' : '複製失敗：請手動選取上面的信箱。';
  });
  cmdCopy.addEventListener('click', async () => {
    const s = evaluate();
    const ok = await copyText(`git config user.name "${s.handle}"\ngit config user.email "${s.email}"`);
    cmdStatus.className = `gi-status ${ok ? 'is-ok' : 'is-warn'}`;
    cmdStatus.textContent = ok ? '已複製兩行指令（沒有 --global）。' : '複製失敗：請手動選取上面的指令。';
  });
  resetBtn.addEventListener('click', () => {
    store.reset();
    hIn.value = ''; iIn.value = ''; cIn.value = '';
    scope = 'local'; scopePick.set('local');
    pasteNote = '';
    writeSharedHandle('');
    cmdStatus.textContent = ''; mailCopyStatus.textContent = '';
    render();
    hIn.focus();
  });

  // 提示詞卡片（同頁或其他分頁）改了帳號 → 這裡跟著更新
  const onShared = () => {
    if (document.activeElement === hIn) return;
    const v = readShared().handle;
    if (typeof v === 'string' && v && v !== hIn.value.trim() && checkHandle(v).state === 'ok') { hIn.value = v; save(); render(); }
  };
  ctx.on(window, 'pc-vars', onShared);
  ctx.on(window, 'storage', (e) => { if (e.key === SHARED) onShared(); });

  // 第一次掛載：本來就有合法帳號但共用值是空的 → 補寫，下面的提示詞卡片才會帶入
  if (!shared) syncShared();
  if (startHandle !== saved.handle) save();
  render();

  ctx.loadRuns(['git-identity', 'git-global']).then((r) => {
    if (ctx.signal.aborted) return;
    runs = r;
    renderRun();
  }).catch(() => { /* 讀不到實跑紀錄：只是少了對照，不影響其他功能 */ });
}
