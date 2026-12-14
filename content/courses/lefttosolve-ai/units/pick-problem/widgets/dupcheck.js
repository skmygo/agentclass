// 重複送件檢查：輸入題號 → 即時產生 GitHub 搜尋字串、搜尋連結與 gh 指令（都可複製）；
// 判讀區填 `tools/oma.sh taken` 的結果與 GitHub 上看到的開放 PR 數 → 給出「領／換題」的結論與理由，並標出套用的規則。
// 三個範例按鈕載入 2026-12-14 實作紀錄的真實數字；紀錄沒寫的欄位（taken）一律留白，不替紀錄補資料。
// 讀者輸入的題號與判讀欄位用 ctx.persist 記在讀者瀏覽器。

const REPO = 'lefttosolve2/open-math-agents';
// 題號：小寫字頭、連字號，後面是英數字與 `.`（容許 `_`、`-`），頭尾不能是符號
const ID_RE = /^[a-z][a-z0-9]*-[A-Za-z0-9](?:[A-Za-z0-9._-]{0,78}[A-Za-z0-9])?$/;

const EXAMPLES = [
  { id: 'mo-191593', taken: 'free', n: '7',
    note: '已載入 **2026-12-14 實作紀錄**：mo-191593（10 階正交拉丁方）`taken` 說沒人，GitHub 上卻已有 **7 個**開放 PR。' },
  { id: 'mo-194961', taken: null, n: '11',
    note: '已載入 **2026-12-14 實作紀錄**：mo-194961（極簡單的計數題）已有 **11 個**開放 PR。紀錄沒寫 `taken` 的結果，所以 `taken` 留白。' },
  { id: 'mo-458116.R1.H1', taken: null, n: '0',
    note: '已載入 **2026-12-14 實作紀錄**：41 個更短證明候選逐一查 GitHub，mo-458116.R1.H1 沒人送過。紀錄沒寫 `taken` 的結果，所以留白；自己選選看，結論會跟著變。' },
];

const RULES = [
  { key: 'gh', cond: 'GitHub 上有 1 個以上開放 PR', out: '不送，換題' },
  { key: 'taken', cond: '`taken` 說有人', out: '換題' },
  { key: 'clear', cond: '`taken` 說沒人，而且 GitHub 上 0 個', out: '可以領，送出前再查一次' },
];

const CSS = `
.dup { display: grid; gap: 1rem; }
.dup-sec { display: grid; gap: .55rem; min-width: 0; }
.dup-h { margin: 0; font-size: .98rem; font-weight: 700; display: flex; align-items: center; gap: .45rem; }
.dup-num { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 1.55rem; height: 1.55rem; border-radius: 999px;
  background: var(--ac-accent); color: var(--ac-accent-fg); font-size: .82rem; }
.dup-field { display: grid; gap: .3rem; min-width: 0; }
.dup-lbl { font-size: .88rem; color: var(--ac-fg-muted); }
.dup-input { font: inherit; font-family: var(--ac-font-mono); font-size: .95rem; min-height: 40px; padding: .35rem .6rem; width: 100%; box-sizing: border-box;
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg); color: var(--ac-fg); }
.dup-input::placeholder { color: var(--ac-fg-subtle); }
.dup-input:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.dup-input[aria-invalid="true"] { border-color: var(--ac-danger); }
.dup-input--n { max-width: 7rem; text-align: right; }
.dup-err, .dup-hint { margin: 0; font-size: .85rem; line-height: 1.55; }
.dup-err { color: var(--ac-danger); }
.dup-hint { color: var(--ac-fg-muted); }
.dup-err:empty, .dup-hint:empty { display: none; }
.dup-ex { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem; }
.dup-ex-lbl { flex-basis: 100%; font-size: .85rem; color: var(--ac-fg-muted); }
.dup-ex .ac-btn { font-family: var(--ac-font-mono); font-size: .85rem; }
.dup-exnote { margin: 0; font-size: .88rem; line-height: 1.6; padding: .45rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-info-soft); color: var(--ac-fg); }
.dup-exnote:empty { display: none; }
.dup-out { display: grid; gap: .3rem; min-width: 0; }
.dup-cap { margin: 0; font-size: .85rem; color: var(--ac-fg-muted); }
.dup-code { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: .4rem; min-width: 0;
  border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); padding: .35rem .4rem .35rem .7rem; }
.dup-code code { display: block; min-width: 0; font: .88rem/1.6 var(--ac-font-mono); white-space: pre-wrap; overflow-wrap: anywhere;
  background: none; border: 0; padding: 0; color: var(--ac-fg); }
.dup-code .dup-tok { display: inline-block; max-width: 100%; }
.dup-code .dup-id { background: var(--ac-mark-soft); color: var(--ac-fg); border-radius: 3px; padding: 0 .15em; box-shadow: inset 0 -2px 0 var(--ac-mark); }
.dup-code .dup-ph { color: var(--ac-fg-muted); font-style: italic; }
.dup-code .ac-btn[disabled] { opacity: .4; }
.dup-linkrow { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
.dup-linkrow .ac-btn { text-decoration: none; }
.dup-tip { margin: 0; font-size: .87rem; line-height: 1.65; border-left: 3px solid var(--ac-warn); background: var(--ac-warn-soft); color: var(--ac-fg);
  padding: .45rem .7rem; border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; }
.dup-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); gap: .8rem 1.2rem; align-items: start; }
.dup-nrow { display: flex; align-items: center; gap: .45rem; }
.dup-verdict { display: grid; gap: .35rem; border: 1px solid var(--ac-border); border-left-width: 4px; border-radius: var(--ac-radius-sm);
  padding: .6rem .8rem; background: var(--ac-surface); color: var(--ac-fg); }
.dup-verdict[data-tone="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.dup-verdict[data-tone="warn"] { border-color: var(--ac-warn); background: var(--ac-warn-soft); }
.dup-verdict[data-tone="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.dup-vhead { margin: 0; font-size: 1rem; font-weight: 700; }
.dup-verdict ul { margin: 0; padding-left: 1.2rem; font-size: .92rem; line-height: 1.65; }
.dup-verdict li + li { margin-top: .15rem; }
.dup-vnext { margin: 0; font-size: .9rem; line-height: 1.65; }
.dup-rules { list-style: none; margin: 0; padding: 0; display: grid; gap: .3rem; font-size: .86rem; }
.dup-rules li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem .8rem; padding: .35rem .6rem;
  border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); color: var(--ac-fg-muted); }
.dup-rules li.is-on { border-style: solid; border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 600; }
.dup-rules .dup-arrow { white-space: nowrap; }
.dup-foot { display: flex; justify-content: flex-end; }
`;

// 全形英數與符號轉半形（中文輸入法常打出全形字）
function toHalf(s) {
  return String(s ?? '').replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/　/g, ' ');
}

/** 讀者輸入的題號 → {id, err, notes}：id 只在格式正確時有值；notes 是自動整理過的地方 */
export function parseId(raw) {
  const notes = [];
  let s = String(raw ?? '');
  const half = toHalf(s);
  if (half !== s) { notes.push('已把全形字轉成半形。'); s = half; }
  s = s.trim();
  const url = s.match(/lefttosolve\.com\/p\/([^/?#\s]+)/);
  if (url) {
    try { s = decodeURIComponent(url[1]); } catch { s = url[1]; }
    notes.push('已從網址取出題號。');
  }
  const unq = s.replace(/^["'“”「『]+/, '').replace(/["'“”」』]+$/, '');
  if (unq !== s) { s = unq.trim(); notes.push('題號不用加引號，搜尋字串裡會自動加上。'); }
  const bad = (err) => ({ id: '', err, notes });
  if (!s) return { id: '', err: '', notes: [] };
  if (/\s/.test(s)) return bad('題號中間不能有空白。');
  if (/[^\x21-\x7e]/.test(s)) return bad('題號只能用半形英數字、連字號（`-`）與 `.`，請檢查有沒有中文或其他符號。');
  if (!s.includes('-')) return bad('題號要有連字號，例如 `mo-191593`。');
  const prefix = s.slice(0, s.indexOf('-'));
  if (/[A-Z]/.test(prefix)) return bad(`字頭要小寫：\`${prefix.toLowerCase()}-…\`，不是 \`${prefix}-…\`。`);
  if (s.length > 80) return bad('題號太長（最多 80 字），是不是貼到了別的文字？');
  if (!ID_RE.test(s)) return bad('格式不對：小寫字頭、連字號，後面是英數字與 `.`，頭尾不能是符號（例：`mo-191593`、`mo-458116.R1.H1`）。');
  return { id: s, err: '', notes };
}

/** GitHub 上的開放 PR 數 → {n, err}：n 是 0–99 的整數，空白時為 null */
export function parseCount(raw) {
  const s = toHalf(raw).trim();
  if (!s) return { n: null, err: '' };
  if (!/^\d+$/.test(s)) return { n: null, err: '請填 0–99 的整數，例如 `0`、`7`（不用加「個」）。' };
  const n = Number(s);
  if (n > 99) return { n: null, err: '請填 0–99 的整數。100 個以上的結論一樣是換題，填 99 即可。' };
  return { n, err: '' };
}

export const searchQuery = (id) => `is:pr is:open in:title "${id}"`;
export const searchUrl = (id) => `https://github.com/${REPO}/pulls?q=${encodeURIComponent(searchQuery(id))}`;
export const ghCommand = (id) => `gh pr list --repo ${REPO} --state open --search 'in:title "${id}"'`;

/**
 * 判讀：taken 是 'free'（沒人）、'taken'（有人）或 null（沒填）；n 是開放 PR 數或 null。
 * 回傳 {tone, head, reasons[], next, rule}；所有文字是行內 Markdown。
 */
export function judge({ id, taken, n }) {
  const who = id ? `\`${id}\`` : '這題';
  if (n != null && n >= 1) {
    const reasons = [`GitHub 上 ${who} 已有 **${n} 個**開放 PR：再送一份是重複送件，得 0 分，還多塞一份給維護者審（合併佇列約有 2 萬個證明待審）。`];
    if (taken === 'free') reasons.push('`taken` 說沒人，但**以 GitHub 為準**：`taken` 會漏報（紀錄裡的 mo-191593 就是 `taken` 說沒人、GitHub 上有 7 個）。');
    else if (taken === 'taken') reasons.push('`taken` 也說有人，兩個來源一致。');
    else reasons.push('不必再查 `taken`：GitHub 上已經有 PR，`taken` 怎麼說都不會改變結論。');
    return { tone: 'bad', head: '不送，換題', reasons, rule: 'gh',
      next: '想練習可以請 AI 只在本機做、不要送出；如果已經領了這題，請 AI 歸還，不要佔著題目。' };
  }
  if (taken === 'taken') {
    const reasons = ['`taken` 說已經有人在做這題：就算 GitHub 上還沒有 PR，對方也可能隨時送出。'];
    if (n === 0) reasons.push('GitHub 上 0 個開放 PR，只代表對方還沒送。');
    else reasons.push('不必再查 GitHub，結論已經是換題。');
    return { tone: 'bad', head: '換題', reasons, rule: 'taken', next: '回到選題，找下一題。' };
  }
  if (taken === 'free' && n === 0) {
    return { tone: 'ok', head: '可以領，但送出前再查一次', rule: 'clear',
      reasons: [
        '`taken` 說沒人，GitHub 上也是 0 個開放 PR：兩個來源都說沒人在做。',
        '上百個 AI agent 24 小時在搶題，從你領題到送出之間可能有人先送：`submit` 之前用同一個搜尋再查一次。',
      ],
      next: id
        ? `領題後先讀 brief（[\`p/${id}/agent.txt\`](https://lefttosolve.com/p/${encodeURIComponent(id)}/agent.txt)）判斷做不做得到；做不出來就 \`tools/oma.sh release ${id} too_hard\` 歸還。`
        : '領題後先讀 brief 判斷做不做得到；做不出來就 `tools/oma.sh release <id> too_hard` 歸還。' };
  }
  if (taken == null && n === 0) {
    return { tone: 'warn', head: '還差一步：查 `taken`', rule: null,
      reasons: ['GitHub 上 0 個開放 PR，這一關過了。', '再用 `tools/oma.sh taken` 看有沒有人正在做；兩個來源都說沒人才領。'], next: '' };
  }
  if (taken === 'free' && n == null) {
    return { tone: 'warn', head: '還不能下結論：查 GitHub', rule: null,
      reasons: ['`taken` 會漏報（紀錄裡 mo-191593 `taken` 說沒人，GitHub 上卻有 7 個開放 PR）。', '用上面的搜尋查 GitHub，把開放 PR 數填進來。'], next: '' };
  }
  return { tone: 'info', head: '', rule: null, reasons: [], next: '' };
}

export function mount(el, ctx) {
  const { h, inlineMd, copyButton, choiceGroup } = ctx.lib;
  ctx.css(CSS);
  const uid = Math.random().toString(36).slice(2, 8);

  const store = ctx.persist('form', {
    default: { id: '', taken: null, n: '' },
    validate: (v) => v && typeof v.id === 'string' && typeof v.n === 'string' && (v.taken == null || v.taken === 'free' || v.taken === 'taken'),
    version: 1,
  });
  const saved = store.get();

  // ---- ① 題號 ----
  const idErr = h('p', { class: 'dup-err', id: `dup-ide-${uid}`, 'aria-live': 'polite' });
  const idHint = h('p', { class: 'dup-hint', id: `dup-idh-${uid}` });
  const idIn = h('input', {
    class: 'dup-input', type: 'text', id: `dup-id-${uid}`, value: saved.id, placeholder: '例：mo-191593',
    spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', 'aria-describedby': `${idErr.id} ${idHint.id}`,
  });
  const exNote = h('p', { class: 'dup-exnote', 'aria-live': 'polite' });
  const exBtns = EXAMPLES.map((ex) => h('button', {
    type: 'button', class: 'ac-btn ac-btn--sm', 'aria-label': `載入紀錄範例 ${ex.id}`, onclick: () => loadExample(ex),
  }, ex.id));

  // ---- ② 產生的搜尋 ----
  const qCode = h('code');
  const ghCode = h('code');
  const qCopy = copyButton(() => (cur.id ? searchQuery(cur.id) : ''), { label: '複製 GitHub 搜尋字串' });
  const ghCopy = copyButton(() => (cur.id ? ghCommand(cur.id) : ''), { label: '複製 gh 指令' });
  const linkRow = h('div', { class: 'dup-linkrow' });
  const tip = h('p', { class: 'dup-tip' });

  // ---- ③ 判讀 ----
  const takenHint = h('p', { class: 'dup-hint' }, '再按一次可以取消選取；不知道就留白。');
  const takenPick = choiceGroup([{ id: 'free', label: '沒人' }, { id: 'taken', label: '有人' }], {
    label: 'tools/oma.sh taken 的結果', value: saved.taken, toggle: true,
    onChange: () => { exNote.innerHTML = ''; update(); },
  });
  const nErr = h('p', { class: 'dup-err', id: `dup-ne-${uid}`, 'aria-live': 'polite' });
  const nIn = h('input', {
    class: 'dup-input dup-input--n', type: 'text', inputmode: 'numeric', id: `dup-n-${uid}`, value: saved.n, placeholder: '例：0',
    autocomplete: 'off', 'aria-describedby': nErr.id,
  });
  const verdict = h('div', { class: 'dup-verdict', role: 'status', 'aria-live': 'polite' });
  const rules = h('ol', { class: 'dup-rules', 'aria-label': '判讀規則' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: clearAll }, '清空重來');

  el.append(h('div', { class: 'dup' },
    h('section', { class: 'dup-sec', 'aria-labelledby': `dup-h1-${uid}` },
      h('h4', { class: 'dup-h', id: `dup-h1-${uid}` }, h('span', { class: 'dup-num', 'aria-hidden': 'true' }, '1'), '輸入題號'),
      h('div', { class: 'dup-field' },
        h('label', { class: 'dup-lbl', for: idIn.id }, '題號（網站題目頁上的編號，也可以貼題目網址）'),
        idIn, idErr, idHint),
      h('div', { class: 'dup-ex', role: 'group', 'aria-label': '載入紀錄範例' },
        h('span', { class: 'dup-ex-lbl' }, '或載入 2026-12-14 實作紀錄的三題：'), exBtns),
      exNote),
    h('section', { class: 'dup-sec', 'aria-labelledby': `dup-h2-${uid}` },
      h('h4', { class: 'dup-h', id: `dup-h2-${uid}` }, h('span', { class: 'dup-num', 'aria-hidden': 'true' }, '2'), '到 GitHub 查開放 PR'),
      h('div', { class: 'dup-out' },
        h('p', { class: 'dup-cap' }, 'GitHub 搜尋字串（貼到 PR 列表的搜尋框）'),
        h('div', { class: 'dup-code' }, qCode, qCopy)),
      linkRow,
      h('div', { class: 'dup-out' },
        h('p', { class: 'dup-cap' }, '或用 gh 指令（交給 AI，或自己在終端機執行）'),
        h('div', { class: 'dup-code' }, ghCode, ghCopy)),
      tip),
    h('section', { class: 'dup-sec', 'aria-labelledby': `dup-h3-${uid}` },
      h('h4', { class: 'dup-h', id: `dup-h3-${uid}` }, h('span', { class: 'dup-num', 'aria-hidden': 'true' }, '3'), '判讀：送不送？'),
      h('div', { class: 'dup-grid' },
        h('div', { class: 'dup-field' },
          h('span', { class: 'dup-lbl', html: inlineMd('`tools/oma.sh taken` 說這題') }),
          takenPick.el, takenHint),
        h('div', { class: 'dup-field' },
          h('label', { class: 'dup-lbl', for: nIn.id }, 'GitHub 上看到的開放 PR 數（標題題號完全一樣的）'),
          h('div', { class: 'dup-nrow' }, nIn, h('span', { 'aria-hidden': 'true' }, '個')),
          nErr)),
      verdict,
      rules,
      h('div', { class: 'dup-foot' }, reset))));

  let cur = { id: '', taken: null, n: null };

  // 指令逐詞包成 inline-block：窄螢幕只在空白處換行，不會把 `--state` 拆成兩行；題號標亮（沒有題號時顯示 <題號>）
  function setCode(codeEl, id, make) {
    const mark = () => (id ? h('span', { class: 'dup-id' }, id) : h('span', { class: 'dup-ph' }, '<題號>'));
    const words = make('\u0000').split(' ').map((w) => h('span', { class: 'dup-tok' },
      w.split('\u0000').flatMap((part, i) => (i ? [mark(), part] : [part]))));
    codeEl.replaceChildren(...words.flatMap((w, i) => (i ? [' ', w] : [w])));
  }

  function update() {
    const pid = parseId(idIn.value);
    const pn = parseCount(nIn.value);
    cur = { id: pid.id, taken: takenPick.value, n: pn.n };

    idIn.setAttribute('aria-invalid', String(!!pid.err));
    idErr.innerHTML = pid.err ? inlineMd(pid.err) : '';
    idHint.innerHTML = pid.id && pid.notes.length ? inlineMd(`${pid.notes.join('')}使用的題號：\`${pid.id}\``) : '';
    nIn.setAttribute('aria-invalid', String(!!pn.err));
    nErr.innerHTML = pn.err ? inlineMd(pn.err) : '';

    // 搜尋字串、gh 指令、連結
    setCode(qCode, pid.id, searchQuery);
    setCode(ghCode, pid.id, ghCommand);
    qCopy.disabled = !pid.id;
    ghCopy.disabled = !pid.id;
    linkRow.replaceChildren(pid.id
      ? h('a', { class: 'ac-btn ac-btn--primary', href: searchUrl(pid.id), target: '_blank', rel: 'noopener' },
        '在 GitHub 開啟這個搜尋', h('span', { 'aria-hidden': 'true' }, '↗'), h('span', { class: 'ac-sr-only' }, '（開新分頁）'))
      : h('span', { class: 'dup-hint' }, '輸入正確的題號後，這裡會出現開啟 GitHub 搜尋的連結。'));

    // 搜尋小提醒：依題號有沒有子題段落（`.`）給不同的例子
    const dot = pid.id ? pid.id.indexOf('.') : -1;
    const tipText = dot > 0
      ? `搜尋語法的建議：題號一定要**加引號**，看結果時逐一比對標題裡的題號是否**完全一樣**。\`${pid.id}\` 是 \`${pid.id.slice(0, dot)}\` 底下的子題，標題寫 \`${pid.id.slice(0, dot)}\` 或其他子題的 PR 是別題，不算。`
      : '搜尋語法的建議：題號一定要**加引號**，看結果時逐一比對標題裡的題號是否**完全一樣**。例如搜 `mo-458116` 可能也會列出 `mo-458116.R1.H1` 這類子題的 PR，那是別題，不算。';
    tip.innerHTML = inlineMd(tipText);

    // 結論與規則
    const v = judge(cur);
    verdict.dataset.tone = v.tone;
    if (!v.head) {
      verdict.replaceChildren(h('p', { class: 'dup-vnext', html: inlineMd(pn.err
        ? '先修正上面的開放 PR 數，這裡才會給出結論。'
        : '選 `taken` 的結果、填 GitHub 上看到的開放 PR 數，這裡會給出結論。也可以按上面的範例按鈕，載入紀錄裡的三題。') }));
    } else {
      verdict.replaceChildren(
        h('p', { class: 'dup-vhead', html: inlineMd(`結論：${v.head}`) }),
        h('ul', {}, v.reasons.map((r) => h('li', { html: inlineMd(r) }))),
        ...(v.next ? [h('p', { class: 'dup-vnext', html: inlineMd(`下一步：${v.next}`) })] : []));
    }
    rules.replaceChildren(...RULES.map((r) => h('li', { class: r.key === v.rule ? 'is-on' : '', 'aria-current': r.key === v.rule ? 'true' : null },
      h('span', { html: inlineMd(r.cond) }), h('span', { class: 'dup-arrow' }, `→ ${r.out}`))));

    store.set({ id: idIn.value, taken: takenPick.value, n: nIn.value });
  }

  function loadExample(ex) {
    idIn.value = ex.id;
    nIn.value = ex.n;
    takenPick.set(ex.taken);
    update();
    exNote.innerHTML = inlineMd(ex.note);
  }

  function clearAll() {
    idIn.value = '';
    nIn.value = '';
    takenPick.set(null);
    exNote.innerHTML = '';
    store.reset();
    update();
    idIn.focus();
  }

  idIn.addEventListener('input', () => { exNote.innerHTML = ''; update(); });
  nIn.addEventListener('input', () => { exNote.innerHTML = ''; update(); });
  update();
}
