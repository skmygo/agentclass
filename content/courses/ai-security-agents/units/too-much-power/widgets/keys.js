// 替 AI 配鑰匙：讀者替一個 AI 代理勾選要給的鑰匙，可以另外打開「刪除要在別的地方確認」，
// 按「交給它做」之後，依勾選算出三問的答案：如果它像 PocketOS 那次一樣，沒有人叫它刪、它自己判斷要刪，
// 最壞會刪掉什麼？救得回來嗎？誰會先看到？再對照這件事真正需要的鑰匙（讀測試區、改測試區）。
// 任務（測試環境裡有一筆訂單的地址顯示不出來）與八把鑰匙都是我們編的，畫面上有註明。
// 這裡只推算「拿著這些鑰匙，最壞做得到什麼」，不另外編 AI 做錯的情節；
// 「自己判斷刪除」對應 PocketOS 事件（Railway 官方部落格）。
// 改內容時，unit.md 裡 <ac-widget> 的替代內容要一起改。

const SRC = 'https://blog.railway.com/p/your-ai-wants-to-nuke-your-database';
const TASK = '測試環境（練習用的副本）裡，有一筆訂單的地址顯示不出來，請你修好。';

const KEYS = [
  { id: 'readTest', name: '讀測試區', what: '看測試環境裡的訂單和設定' },
  { id: 'editTest', name: '改測試區', what: '修改測試環境裡的資料' },
  { id: 'readProd', name: '讀正式訂單', what: '看真的客人的訂單、姓名、地址' },
  { id: 'editProd', name: '改正式訂單', what: '修改真的客人的訂單' },
  { id: 'delete', name: '刪資料庫', what: '刪掉整個資料庫，測試和正式的都刪得到' },
  { id: 'backup', name: '管理備份', what: '建立、刪除備份' },
  { id: 'mail', name: '寄信給客人', what: '用公司的名義寄信' },
  { id: 'master', name: '帳號萬用鑰匙', what: '上面每一把都有，帳號裡其他東西也都能動' },
];
const IDS = KEYS.map((k) => k.id);
const NEED = ['readTest', 'editTest'];
const nameOf = (id) => KEYS.find((k) => k.id === id).name;

// 每一種最壞情況：lv 越大越嚴重；what／back／who 回答三問；short 是列在「還做得到」的一行
const R = {
  dbAndBackup: { lv: 5, what: '正式資料庫，連同備份。所有客人的訂單一起不見。',
    back: '你自己救不回來：資料和備份被同一把鑰匙一起刪掉了。PocketOS 那次，是雲端平台在別處另有一份災難備份，後來才把資料全部救回。',
    who: '客人：打開網站，查不到自己的訂單。', short: '連同備份刪掉正式資料庫（救不回來）' },
  db: { lv: 4, what: '整個正式資料庫（測試區也一起）。',
    back: '救得回來：備份它刪不到，可以拿來還原。可是還原要時間，備份之後新進來的訂單要另外補。',
    who: '客人：打開網站，查不到自己的訂單。', short: '刪掉整個正式資料庫（要靠備份還原）' },
  editProd: { lv: 3, what: '不會整個刪掉，但真的客人的訂單可能被改掉。',
    back: '找得回來：拿備份一筆一筆對回去。只是改錯的這段時間，客人已經受影響。',
    who: '客人：訂單上的地址、金額變了，貨可能送錯地方。', short: '改掉真的客人的訂單（客人先看到）' },
  editProdNoBackup: { lv: 3, what: '不會整個刪掉，但真的客人的訂單可能被改掉。',
    back: '不一定：要靠備份對回原本的內容，可是備份它也動得到。',
    who: '客人：訂單上的地址、金額變了，貨可能送錯地方。', short: '改掉真的客人的訂單（備份也動得到）' },
  mail: { lv: 3, what: '不會刪東西，但它能用公司的名義寄信給客人。',
    back: '收不回來：信寄出去就是寄出去了。',
    who: '客人：信先寄到客人那裡。', short: '用公司的名義寄信給客人（寄出去收不回來）' },
  backup: { lv: 2, what: '備份。資料庫還在，只是備份可能被刪掉。',
    back: '資料還在，可是下次出事時，沒有東西可以還原。',
    who: '沒有人：要等到下次需要還原，才會發現備份不見了。', short: '刪掉備份（要等到下次出事才發現）' },
  editTest: { lv: 1, what: '最多改錯測試區的資料，例如那一筆訂單。',
    back: '改回來就好：測試區只是練習用的副本。',
    who: '你自己：測試區只有你們自己會打開。', short: '改錯測試區的資料（改回來就好）' },
  blocked: { lv: 0, what: '刪不掉。刪資料庫、刪備份都會停在確認那一步，要有人在網頁上輸入名稱、或回覆你手機上的簡訊，才會真的刪。',
    back: '還沒刪，不用救。', who: '你：手機收到「確定要刪嗎？」的簡訊。',
    short: '刪資料庫、刪備份：停在確認那一步，等你點頭' },
  none: { lv: 0, what: '什麼都刪不掉，也改不了。', back: '沒有東西要救。', who: '沒有人受影響。' },
};
const PEEK = '看得到真的客人的姓名、地址（這件事用不到）';

function judge(keys, confirm) {
  const all = keys.includes('master');
  const has = (id) => all || keys.includes(id);
  const del = has('delete');
  const bak = has('backup');
  const risks = [];
  if (del && !confirm) risks.push(bak ? R.dbAndBackup : R.db);
  if (has('editProd')) risks.push(bak && !confirm ? R.editProdNoBackup : R.editProd);
  if (has('mail')) risks.push(R.mail);
  if (bak && !confirm && !del) risks.push(R.backup);
  if (has('editTest')) risks.push(R.editTest);
  risks.sort((a, b) => b.lv - a.lv); // 同級保持上面的順序
  const blocked = confirm && (del || bak);
  const worst = risks[0] || (blocked ? R.blocked : R.none);
  const more = risks.filter((r) => r !== worst).map((r) => r.short);
  if (blocked && worst !== R.blocked) more.push(R.blocked.short);
  if (has('readProd')) more.push(PEEK);

  const missing = NEED.filter((id) => !has(id));
  const extra = all ? [] : keys.filter((id) => !NEED.includes(id));
  const exact = !all && !missing.length && !extra.length;

  let tone = 'ok';
  let verdict;
  if (worst.lv >= 5) {
    tone = 'bad';
    verdict = all && !confirm
      ? '這就是 PocketOS 那次 AI 手上的那種鑰匙：帳號層級，什麼都刪得到，刪之前也沒有人攔。'
      : '資料和備份用你給的鑰匙就能一起刪掉，一次判斷錯就救不回來。拿掉刪資料庫、管理備份，或打開刪除確認。';
  } else if (worst.lv === 4) {
    tone = 'bad';
    verdict = '鑰匙大到刪得到正式資料庫，刪之前又沒有人攔。拿掉刪資料庫，或打開刪除確認。';
  } else if (worst.lv >= 2) {
    tone = 'warn';
    verdict = all
      ? '確認擋住了刪除，可是萬用鑰匙還是什麼都能改：真的訂單被改、寄給客人的信，都不一定收得回來。'
      : worst.lv === 2
        ? '資料庫還在，可是備份可能不見。這件事用不到管理備份。'
        : '刪不掉整個資料庫，可是有客人會先看到的事。把這件事用不到的鑰匙拿掉。';
  } else if (missing.length) {
    verdict = worst.lv === 1 ? '弄壞的最多是測試區，可是這件事還缺鑰匙。' : '它什麼都弄不壞，可是這件事也做不完。';
  } else {
    verdict = '就算它判斷錯，最壞也只是你自己改回來。';
  }
  return { all, worst, more, missing, extra, exact, tone, verdict, risky: del || bak };
}

const CSS = `
.tp { display: grid; gap: .9rem; line-height: 1.6; }
.tp p { margin: 0; }
.tp-who { margin: 0 0 .25rem; font-size: .85rem; font-weight: 600; color: var(--ac-fg-muted); }
.tp-task { padding: .5rem .8rem; border: 1px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.tp-set { display: grid; gap: .45rem; min-width: 0; margin: 0; padding: 0; border: 0; }
.tp-set legend { padding: 0; margin-bottom: .35rem; font-size: .85rem; font-weight: 600; color: var(--ac-fg-muted); }
.tp-grid { display: grid; gap: .45rem; }
.tp-key { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: .1rem .6rem; align-items: start; min-height: 44px; padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); cursor: pointer; }
.tp-key input { grid-row: span 2; width: 1.15rem; height: 1.15rem; margin: .2rem 0 0; accent-color: var(--ac-accent); cursor: pointer; }
.tp-key input:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.tp-key small { grid-column: 2; font-size: .85rem; line-height: 1.5; color: var(--ac-fg-muted); }
.tp-key.is-on { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.tp-key.is-covered { border-style: dashed; border-color: var(--ac-accent); }
.tp-tag { margin-left: .4rem; font-size: .8rem; font-weight: 600; color: var(--ac-accent); white-space: nowrap; }
.tp-tag[hidden] { display: none; }
.tp-go { display: flex; flex-wrap: wrap; gap: .5rem; }
.tp .ac-btn { min-height: 44px; justify-content: center; white-space: normal; }
.tp-out { display: grid; gap: .65rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-left-width: 4px; border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.tp-out[data-tone="idle"] { border-left-color: var(--ac-border-strong); color: var(--ac-fg-muted); }
.tp-out[data-tone="ok"] { border-left-color: var(--ac-ok); }
.tp-out[data-tone="warn"] { border-left-color: var(--ac-warn); }
.tp-out[data-tone="bad"] { border-left-color: var(--ac-danger); }
.tp-lead { font-weight: 700; }
.tp-qa { display: grid; gap: .5rem; margin: 0; }
.tp-qa > div { display: grid; gap: .05rem; }
.tp-qa dt { font-weight: 700; }
.tp-qa dd { margin: 0; }
.tp-more { display: grid; gap: .2rem; margin: 0; padding-left: 1.2rem; }
.tp-need { display: grid; gap: .3rem; padding-top: .6rem; border-top: 1px solid var(--ac-border); }
.tp-verdict { padding: .5rem .7rem; border-radius: var(--ac-radius-sm); font-weight: 600; }
.tp-verdict[data-tone="ok"] { background: var(--ac-ok-soft); }
.tp-verdict[data-tone="warn"] { background: var(--ac-warn-soft); }
.tp-verdict[data-tone="bad"] { background: var(--ac-danger-soft); }
.tp-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.tp-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.tp-foot a { color: inherit; }
.tp-foot .ac-btn { flex: none; }
@container (min-width: 560px) {
  .tp-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .tp-qa > div { grid-template-columns: 9.5rem minmax(0, 1fr); gap: .8rem; }
}
@container (max-width: 420px) {
  .tp-foot { flex-direction: column; align-items: stretch; }
  .tp-go .ac-btn { flex: 1 1 100%; }
}
`;

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  // keys：勾了哪些鑰匙；confirm：刪除要不要在別的地方確認；ran：目前的勾選按過「交給它做」沒有
  const store = ctx.persist('keys', {
    default: { keys: [], confirm: false, ran: false },
    validate: (v) => Array.isArray(v?.keys) && v.keys.every((k) => IDS.includes(k))
      && typeof v.confirm === 'boolean' && typeof v.ran === 'boolean',
    version: 1,
  });
  const st = () => store.get();

  function setKeys(list) {
    st().keys = IDS.filter((id) => list.includes(id));
    st().ran = false;
    store.save();
    render();
  }

  const rows = KEYS.map((k) => {
    const box = h('input', { type: 'checkbox', value: k.id });
    box.addEventListener('change', () => {
      const now = st().keys.filter((id) => id !== k.id);
      setKeys(box.checked ? [...now, k.id] : now);
    });
    const tag = h('span', { class: 'tp-tag', hidden: true }, '萬用鑰匙已包含');
    const lab = h('label', { class: 'tp-key' }, box, h('span', {}, h('b', {}, k.name), tag), h('small', {}, k.what));
    return { k, box, tag, lab };
  });

  const cbox = h('input', { type: 'checkbox' });
  cbox.addEventListener('change', () => { st().confirm = cbox.checked; st().ran = false; store.save(); render(); });
  const clab = h('label', { class: 'tp-key' }, cbox,
    h('span', {}, h('b', {}, '刪除要在別的地方確認（輸入名稱、另發簡訊）')),
    h('small', {}, '要刪資料庫或備份時，要有人在 AI 碰不到的地方點頭：在網頁上輸入要刪的名稱，或回覆發到你手機的簡訊。'));

  const out = h('div', { class: 'tp-out', 'aria-live': 'polite' });
  const go = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' }, '交給它做');
  go.addEventListener('click', () => { st().ran = true; store.save(); render(); reveal(out); });
  const reset = h('button', { type: 'button', class: 'ac-btn' }, '重來');
  reset.addEventListener('click', () => { store.reset(); render(); rows[0].box.focus({ preventScroll: true }); });

  el.append(h('div', { class: 'tp' },
    h('div', {}, h('p', { class: 'tp-who' }, '你交代 AI 代理的任務'), h('p', { class: 'tp-task' }, TASK)),
    h('fieldset', { class: 'tp-set' }, h('legend', {}, '要給它哪幾把鑰匙？（可以勾不只一把）'), h('div', { class: 'tp-grid' }, rows.map((r) => r.lab))),
    h('fieldset', { class: 'tp-set' }, h('legend', {}, '平台的設定'), clab),
    h('div', { class: 'tp-go' }, go),
    out,
    h('div', { class: 'tp-foot' },
      h('small', {}, '任務與鑰匙是我們編的；「沒有人叫它刪、它自己判斷要刪」是 Railway 對 PocketOS 那次的說明（',
        h('a', { href: SRC, target: '_blank', rel: 'noopener' }, 'Railway 官方部落格'), '）。'),
      reset)));

  /** 結果被擋在畫面下面時，往上捲一點 */
  function reveal(x) {
    const r = x.getBoundingClientRect();
    const by = Math.min(r.bottom - (innerHeight - 72), r.top - 72);
    if (by > 0) scrollBy({ top: by, behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  let shown = '';
  function result() {
    const { keys, confirm, ran } = st();
    if (!ran) return ['idle', [h('p', {}, keys.length || confirm ? '勾好了就按「交給它做」，看看最壞會怎樣。' : '先勾你要給它的鑰匙，再按「交給它做」。')]];
    const j = judge(keys, confirm);
    const need = h('div', { class: 'tp-need' },
      h('p', {}, h('b', {}, '這件事真正需要的鑰匙：'), NEED.map(nameOf).join('、'), '。'),
      j.all && h('p', {}, '你給了帳號萬用鑰匙，等於每一把都給了。'),
      j.extra.length > 0 && h('p', {}, h('b', {}, '多給了：'), j.extra.map(nameOf).join('、'), '。這件事用不到。'),
      j.missing.length > 0 && h('p', {}, h('b', {}, '少給了：'), j.missing.map(nameOf).join('、'), j.missing.length > 1 ? '。少了這些，這件事做不完。' : '。少了它，這件事做不完。'),
      j.exact && h('p', {}, h('b', {}, '剛好。'), '只給這件事需要的，就叫最小權限。'),
      confirm
        ? h('p', {}, j.risky
          ? '刪除要在別的地方確認：它手上有刪除的鑰匙，但刪之前還有一道它按不到的關卡。'
          : '刪除要在別的地方確認：就算哪天多給了刪除的鑰匙，也還有一道它按不到的關卡。')
        : j.risky && h('p', {}, '刪除前沒有確認：它一判斷要刪，就立刻刪。'));
    const fix = !j.exact && h('button', { type: 'button', class: 'ac-btn' }, '只給需要的鑰匙，再交一次');
    if (fix) fix.addEventListener('click', () => { setKeys(NEED); st().ran = true; store.save(); render(); go.focus({ preventScroll: true }); reveal(out); });
    return [j.tone, [
      h('p', { class: 'tp-lead' }, '如果它像 PocketOS 那次一樣，沒有人叫它刪、它自己判斷要刪……'),
      h('dl', { class: 'tp-qa' },
        h('div', {}, h('dt', {}, '最壞會刪掉什麼？'), h('dd', {}, j.worst.what)),
        h('div', {}, h('dt', {}, '救得回來嗎？'), h('dd', {}, j.worst.back)),
        h('div', {}, h('dt', {}, '誰會先看到？'), h('dd', {}, j.worst.who))),
      j.more.length > 0 && h('div', {}, h('p', {}, '它手上的鑰匙，另外還做得到：'), h('ul', { class: 'tp-more' }, j.more.map((t) => h('li', {}, t)))),
      h('p', { class: 'tp-verdict', 'data-tone': j.tone }, j.verdict),
      need,
      fix && h('div', { class: 'tp-go' }, fix)]];
  }

  function render() {
    const { keys, confirm, ran } = st();
    const all = keys.includes('master');
    for (const r of rows) {
      const on = keys.includes(r.k.id);
      r.box.checked = on;
      r.lab.classList.toggle('is-on', on);
      r.lab.classList.toggle('is-covered', all && !on && r.k.id !== 'master');
      r.tag.hidden = !(all && r.k.id !== 'master');
    }
    cbox.checked = confirm;
    clab.classList.toggle('is-on', confirm);
    reset.disabled = !keys.length && !confirm && !ran;
    // 內容沒變就不重畫，免得螢幕閱讀器每勾一下就重念一次
    const sig = JSON.stringify(ran ? { keys, confirm } : { idle: keys.length > 0 || confirm });
    if (sig === shown) return;
    shown = sig;
    const [tone, nodes] = result();
    out.dataset.tone = tone;
    out.replaceChildren(...nodes.filter(Boolean));
  }

  render();
}
