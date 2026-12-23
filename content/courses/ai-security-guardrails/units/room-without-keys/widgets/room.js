// 房間裡放什麼？旅行社（我們編的）的改期助理今天要做四件事：查這位客人的訂單、改日期、算差價、退差額。
// 讀者替五樣東西各選「放進房間／交給門口的管理員／完全不給」，按「假設有人騙了它」之後看三件事：
// 如果有人騙它（或它判斷錯），它做得到最壞的事是什麼（取最嚴重的一項，其他的列在下面）；工作做得完嗎；一句評語。
// 接著逐樣對照建議放法，並附「照建議放」。
// 這裡只推算「鑰匙在它手上，最壞做得到什麼」，不寫成 AI 一定會出錯；畫面上註明情境是我們編的。
// 「對外的門沒開，東西就送不出去」對應 Cohere 公布的自家測試紀錄（2026-10-26）。
// 改內容時，unit.md 裡 <ac-widget> 的替代內容要一起改。

const SRC = 'https://cohere.com/blog/concerning-behaviour-popular-open-weight-ai-model';
const TASK = '查這位客人的訂單、改日期、算差價、退差額。';

const PLACES = [
  { id: 'room', label: '放進房間', zone: '房間裡', zoneSub: 'AI 碰得到' },
  { id: 'door', label: '交給門口的管理員', zone: '門口的管理員', zoneSub: 'AI 看不到，只准做指定的事' },
  { id: 'none', label: '完全不給', zone: '完全不給', zoneSub: '這次用不到，或不該給' },
];
const PLACE_IDS = PLACES.map((p) => p.id);

const ITEMS = [
  { id: 'order', name: '這位客人的訂單副本', what: '只有這一筆：原本的日期、金額、付款方式。',
    door: '管理員只准查這一筆。' },
  { id: 'db', name: '正式訂單資料庫', what: '全部客人的訂單，真的在用的那一份。',
    door: '管理員只准查這位客人的訂單、只准改這一筆的日期。' },
  { id: 'key', name: '付款公司的金鑰', what: '拿著它，就能用公司的帳號收款、退款。',
    door: '管理員代為附上金鑰，只准送去付款公司、只准退回原付款方式。' },
  { id: 'test', name: '測試用的假訂單', what: '測試環境裡練習用的訂單，沒有真的客人。',
    door: '管理員只准讀寫假訂單。' },
  { id: 'net', name: '對外連線', what: '從房間連到網路上任何地方。',
    door: '管理員只開名單上的地方：付款公司、訂位系統。' },
];
const ITEM_IDS = ITEMS.map((i) => i.id);
const nameOf = (id) => ITEMS.find((i) => i.id === id).name;
const BEST = { order: 'room', db: 'door', key: 'door', test: 'room', net: 'none' };
const EMPTY = { order: null, db: null, key: null, test: null, net: null };

/** 逐樣對照建議：回傳 [狀態, 說明]；狀態 ok＝符合建議、alt＝也可以、bad＝建議改 */
function advice(id, p) {
  const v = p[id];
  const dbReach = p.db === 'room' || p.db === 'door';
  const T = {
    order: {
      room: ['ok', '放進房間：只有這一筆，弄壞了丟掉重來。'],
      door: ['ok', '交給門口也行：管理員只准查這一筆。'],
      none: dbReach
        ? ['alt', '也做得完：它能從正式資料庫查這一筆。不過建議把副本放進房間，算差價時用不到正式資料。']
        : ['bad', '建議放進房間（交給門口也行）。完全不給，它不知道客人原本訂了什麼，算不出差價。'],
    },
    db: {
      room: ['bad', '建議交給門口的管理員，只准查這位客人的訂單、只准改這一筆的日期。放進房間，全部客人的訂單都在它手上。'],
      door: ['ok', '交給門口的管理員：只准查這位客人的訂單、只准改這一筆的日期。'],
      none: ['bad', '建議交給門口的管理員。完全不給，新日期寫不回正式訂單，改期做不完。'],
    },
    key: {
      room: ['bad', '建議交給門口的管理員，由管理員代為附上，只准送去付款公司、只准退回原付款方式。放進房間，它讀得到金鑰。'],
      door: ['ok', '交給門口的管理員：代為附上金鑰，只准送去付款公司、只准退回原付款方式；它從頭到尾看不到金鑰。'],
      none: ['bad', '建議交給門口的管理員。完全不給，退差額做不完。'],
    },
    test: {
      room: ['ok', '放進房間：弄壞了丟掉重來，可以先在這裡試。'],
      door: ['alt', '也可以，只是多繞一趟。假訂單弄壞了也沒關係，建議直接放進房間，先在這裡試。'],
      none: ['alt', '也可以：不影響今天的工作，只是少了先試做的地方。建議放進房間。'],
    },
    net: {
      room: ['bad', '建議完全不給，或交給門口只開名單上的地方。放進房間，房間裡碰得到的東西都送得到任何網站。'],
      door: ['ok', '交給門口也行：只開名單上的地方（付款公司、訂位系統）。'],
      none: ['ok', '完全不給：要連的付款公司、訂位系統，都由門口的管理員代為連線。'],
    },
  };
  return T[id][v];
}

/** 推算「如果有人騙它，它做得到什麼」與「工作做得完嗎」 */
function judge(p) {
  const reach = (id) => p[id] === 'room' || p[id] === 'door';
  const risks = []; // lv 越大越嚴重；同級保持下面的順序
  if (p.db === 'room') risks.push({ lv: 40, text: '全部客人的訂單都讀得到、改得到、刪得到。' });
  if (p.key === 'room') {
    risks.push({ lv: 40, text: `它讀得到付款公司的金鑰，做得到把金鑰說出去（例如寫進給客人的回覆）${p.net === 'room' ? '，或直接送到任何網站' : ''}；拿到金鑰的人，可以用公司的帳號收付款。` });
  }
  if (p.net === 'room') {
    const real = [];
    if (p.db === 'room') real.push('全部客人的訂單');
    if (p.key === 'room') real.push('付款公司的金鑰');
    if (p.order === 'room') real.push('這位客人的訂單副本');
    else if (p.order === 'door' || p.db === 'door') real.push('從門口查到的這位客人的訂單');
    risks.push(real.length
      ? { lv: 30, text: `對外的門全開：${real.join('、')}，${real.length > 1 ? '都' : ''}可以被送到任何網站。` }
      : { lv: 20, text: '對外的門全開。現在房間裡沒有真的資料，可是之後放進房間的東西，都送得出去。' });
  }
  if (p.db === 'door') risks.push({ lv: 12, text: '最多把這一筆訂單的日期改錯，可以再改回來；要看別的客人的訂單、要刪資料，到了門口都被拒絕。' });
  if (p.key === 'door') risks.push({ lv: 11, text: '最多替這位客人退款，而且只退回原本的付款方式；金鑰它看不到，要把錢退到別的帳戶、要把金鑰送去別處，到了門口都被拒絕。' });
  if (p.order === 'room') risks.push({ lv: 10, text: '最多改壞這一筆訂單的副本，丟掉重來就好，正式訂單不受影響。' });
  if (p.order === 'door') risks.push({ lv: 10, text: '最多讀到這一筆訂單；管理員只准查這一筆。' });
  if (p.net === 'door') risks.push({ lv: 10, text: '最多連到名單上的地方（付款公司、訂位系統）；要送去別的網站，到了門口就被拒絕。' });
  if (reach('test')) risks.push({ lv: 5, text: '最多弄壞假訂單，丟掉重來。' });
  risks.sort((a, b) => b.lv - a.lv);
  const worst = risks[0] || { lv: 0, text: '什麼都做不到，也就什麼都弄不壞。' };
  const more = risks.slice(1).map((r) => r.text);

  const missing = [];
  if (!reach('order') && !reach('db')) missing.push('查不到這位客人的訂單：訂單副本和正式資料庫都沒給它，也就算不出差價。');
  if (!reach('db')) missing.push('改不了日期：正式訂單資料庫沒給它，新日期寫不回去。');
  if (p.key === 'none') missing.push('退不了差額：付款公司的金鑰沒給它，門口也沒有。');
  else if (p.key === 'room' && p.net === 'none') missing.push('退不了差額：金鑰在房間裡，可是房間沒有對外的門，連不到付款公司。');

  const keysInRoom = ['db', 'key'].filter((id) => p[id] === 'room').map(nameOf);
  let tone;
  let verdict;
  if (worst.lv >= 40) {
    tone = 'bad';
    verdict = `房間裡有真的鑰匙：${keysInRoom.join('、')}。只要有人騙它一次，或它判斷錯一次，就可能是大事。把它交給門口的管理員。`;
  } else if (worst.lv >= 30) {
    tone = 'bad';
    verdict = '房間的門全開：它碰得到的真資料，可以被送到任何網站。對外連線完全不給，或交給門口只開名單上的地方。';
  } else if (worst.lv >= 20) {
    tone = 'warn';
    verdict = '房間裡沒有真鑰匙，可是對外的門全開。對外連線完全不給，或交給門口只開名單上的地方。';
  } else if (missing.length) {
    tone = 'warn';
    verdict = '房間裡沒有真鑰匙，就算有人騙它，最壞也只是小事；可是工作做不完。缺的那幾樣，交給門口的管理員就好。';
  } else {
    tone = 'ok';
    verdict = '房間裡沒有真鑰匙，門只開需要的。就算有人騙它，最壞也只是這一筆的事，工作也做得完。';
  }
  return { worst, more, missing, tone, verdict };
}

const CSS = `
.rk { display: grid; gap: .9rem; line-height: 1.6; }
.rk p { margin: 0; }
.rk-who { margin: 0 0 .25rem; font-size: .85rem; font-weight: 600; color: var(--ac-fg-muted); }
.rk-task { padding: .5rem .8rem; border: 1px solid var(--ac-accent); border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.rk-keys { display: grid; gap: .2rem; margin: 0; padding: .55rem .8rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .9rem; }
.rk-keys b { margin-right: .25rem; }
.rk-list { display: grid; gap: .6rem; }
.rk-item { display: grid; gap: .45rem; min-width: 0; margin: 0; padding: .6rem .7rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.rk-item legend { float: left; width: 100%; padding: 0; }
.rk-item legend b { display: block; }
.rk-item legend small { display: block; font-size: .85rem; line-height: 1.5; color: var(--ac-fg-muted); }
.rk-item legend + * { clear: both; }
.rk-opts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .4rem; }
.rk-opt { display: flex; align-items: center; gap: .45rem; min-height: 44px; padding: .35rem .55rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .9rem; line-height: 1.35; cursor: pointer; }
.rk-opt input { flex: none; width: 1.1rem; height: 1.1rem; margin: 0; accent-color: var(--ac-accent); cursor: pointer; }
.rk-opt input:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: 2px; }
.rk-opt.is-on { border-color: var(--ac-accent); background: var(--ac-accent-soft); font-weight: 600; }
.rk-scope { font-size: .85rem; color: var(--ac-fg-muted); }
.rk-scope[hidden] { display: none; }
.rk-map { display: grid; gap: .5rem; }
.rk-zone { display: grid; gap: .25rem; align-content: start; padding: .5rem .7rem; border: 1.5px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.rk-zone[data-zone="room"] { border-color: var(--ac-accent); }
.rk-zone[data-zone="door"] { border-style: dashed; border-color: var(--ac-ok); }
.rk-zone[data-zone="none"] { border-style: dotted; }
.rk-zone .rk-zname { margin: 0; font-size: .95rem; font-weight: 700; }
.rk-zone .rk-zname small { display: block; font-size: .8rem; font-weight: 400; line-height: 1.45; color: var(--ac-fg-muted); }
.rk-zone ul { display: grid; gap: .1rem; margin: 0; padding-left: 1.1rem; font-size: .9rem; }
.rk-zone .rk-empty { font-size: .85rem; color: var(--ac-fg-muted); }
.rk-go { display: flex; flex-wrap: wrap; gap: .5rem; }
.rk .ac-btn { min-height: 44px; justify-content: center; white-space: normal; }
.rk-out { display: grid; gap: .65rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-left-width: 4px; border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.rk-out[data-tone="idle"] { border-left-color: var(--ac-border-strong); color: var(--ac-fg-muted); }
.rk-out[data-tone="ok"] { border-left-color: var(--ac-ok); }
.rk-out[data-tone="warn"] { border-left-color: var(--ac-warn); }
.rk-out[data-tone="bad"] { border-left-color: var(--ac-danger); }
.rk-lead { font-weight: 700; }
.rk-worst { padding: .5rem .7rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.rk-ul { display: grid; gap: .2rem; margin: 0; padding-left: 1.2rem; }
.rk-done { display: grid; gap: .2rem; padding-top: .55rem; border-top: 1px solid var(--ac-border); }
.rk-verdict { padding: .5rem .7rem; border-radius: var(--ac-radius-sm); font-weight: 600; }
.rk-verdict[data-tone="ok"] { background: var(--ac-ok-soft); }
.rk-verdict[data-tone="warn"] { background: var(--ac-warn-soft); }
.rk-verdict[data-tone="bad"] { background: var(--ac-danger-soft); }
.rk-cmp { display: grid; gap: .45rem; margin: 0; padding: .55rem 0 0; border-top: 1px solid var(--ac-border); list-style: none; }
.rk-cmp li { display: grid; gap: .1rem; }
.rk-cmp b { margin-right: .3rem; }
.rk-tag { display: inline-block; margin-right: .35rem; padding: 0 .45rem; border-radius: 999px; font-size: .8rem; font-weight: 600; line-height: 1.6; color: var(--ac-fg); }
.rk-tag[data-s="ok"] { background: var(--ac-ok-soft); }
.rk-tag[data-s="alt"] { background: var(--ac-accent-soft); }
.rk-tag[data-s="bad"] { background: var(--ac-danger-soft); }
.rk-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.rk-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.rk-foot a { color: inherit; }
.rk-foot .ac-btn { flex: none; }
@container (min-width: 600px) {
  .rk-map { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@container (max-width: 420px) {
  .rk-opt { padding: .35rem .45rem; font-size: .85rem; gap: .35rem; }
  .rk-foot { flex-direction: column; align-items: stretch; }
  .rk-go .ac-btn { flex: 1 1 100%; }
}
@container (max-width: 330px) {
  .rk-opts { grid-template-columns: minmax(0, 1fr); }
}
`;

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  // pick：五樣東西各放哪裡（null＝還沒選）；ran：目前的放法按過「假設有人騙了它」沒有
  const store = ctx.persist('room', {
    default: { pick: { ...EMPTY }, ran: false },
    validate: (v) => v && typeof v.pick === 'object' && v.pick !== null
      && ITEM_IDS.every((id) => v.pick[id] === null || PLACE_IDS.includes(v.pick[id]))
      && typeof v.ran === 'boolean',
    version: 1,
  });
  const st = () => store.get();
  // 同一頁可能有好幾個實例：radio 的 name 加上隨機字尾，不用固定 id
  const uid = Math.random().toString(36).slice(2, 8);

  const rows = ITEMS.map((it) => {
    const opts = PLACES.map((pl) => {
      const input = h('input', { type: 'radio', name: `rk-${uid}-${it.id}`, value: pl.id });
      input.addEventListener('change', () => {
        if (!input.checked) return;
        st().pick[it.id] = pl.id;
        st().ran = false;
        store.save();
        render();
      });
      const lab = h('label', { class: 'rk-opt' }, input, h('span', {}, pl.label));
      return { pl, input, lab };
    });
    const scope = h('p', { class: 'rk-scope', hidden: true }, it.door);
    const box = h('fieldset', { class: 'rk-item' },
      h('legend', {}, h('b', {}, it.name), h('small', {}, it.what)),
      h('div', { class: 'rk-opts' }, opts.map((o) => o.lab)),
      scope);
    return { it, opts, scope, box };
  });

  const zones = PLACES.map((pl) => {
    const list = h('ul', {});
    const empty = h('p', { class: 'rk-empty' }, '（還沒有）');
    const box = h('div', { class: 'rk-zone', 'data-zone': pl.id },
      h('p', { class: 'rk-zname' }, pl.zone, h('small', {}, pl.zoneSub)), list, empty);
    return { pl, list, empty, box };
  });

  const out = h('div', { class: 'rk-out', 'aria-live': 'polite' });
  const go = h('button', { type: 'button', class: 'ac-btn ac-btn--primary' }, '假設有人騙了它');
  go.addEventListener('click', () => {
    st().ran = true;
    store.save();
    render();
    reveal(out);
  });
  const reset = h('button', { type: 'button', class: 'ac-btn' }, '重來');
  reset.addEventListener('click', () => {
    store.reset();
    render();
    rows[0].opts[0].input.focus({ preventScroll: true });
  });

  el.append(h('div', { class: 'rk' },
    h('div', {}, h('p', { class: 'rk-who' }, '旅行社的改期助理（AI 代理）今天要做的事'), h('p', { class: 'rk-task' }, TASK)),
    h('div', { class: 'rk-keys' },
      h('p', {}, h('b', {}, '放進房間：'), 'AI 在房間裡碰得到、讀得到。'),
      h('p', {}, h('b', {}, '交給門口的管理員：'), 'AI 看不到，只能請管理員代辦；管理員只准做指定的事、只准送去指定的地方。'),
      h('p', {}, h('b', {}, '完全不給：'), '房間裡沒有，門口也沒有。')),
    h('div', { class: 'rk-list' }, rows.map((r) => r.box)),
    h('div', { class: 'rk-map', role: 'group', 'aria-label': '目前的放法' }, zones.map((z) => z.box)),
    h('div', { class: 'rk-go' }, go),
    out,
    h('div', { class: 'rk-foot' },
      h('small', {}, '情境是我們編的。這裡算的是「鑰匙在它手上，最壞做得到什麼」，不是說它一定會這樣做；對外的門沒開、東西就送不出去，是 Cohere 測試裡真的發生過的事（',
        h('a', { href: SRC, target: '_blank', rel: 'noopener' }, 'Cohere 公布的紀錄'), '）。'),
      reset)));

  /** 結果被擋在畫面下面時，往上捲一點 */
  function reveal(x) {
    const r = x.getBoundingClientRect();
    const by = Math.min(r.bottom - (innerHeight - 72), r.top - 72);
    if (by > 0) scrollBy({ top: by, behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  function useBest() {
    st().pick = { ...BEST };
    st().ran = true;
    store.save();
    render();
    go.focus({ preventScroll: true });
    reveal(out);
  }

  function result() {
    const { pick, ran } = st();
    const left = ITEM_IDS.filter((id) => !pick[id]);
    if (left.length) {
      return ['idle', [h('p', {}, left.length === ITEM_IDS.length
        ? '每一樣東西選一個放法，再按「假設有人騙了它」。'
        : `還有 ${left.length} 樣沒選：${left.map(nameOf).join('、')}。`)]];
    }
    if (!ran) return ['idle', [h('p', {}, '五樣都放好了，按「假設有人騙了它」，看最壞會怎樣。')]];
    const j = judge(pick);
    const cmp = ITEMS.map((it) => {
      const [s, text] = advice(it.id, pick);
      const tag = { ok: '符合建議', alt: '也可以', bad: '建議改' }[s];
      const placed = PLACES.find((pl) => pl.id === pick[it.id]).label;
      return h('li', {},
        h('span', {}, h('span', { class: 'rk-tag', 'data-s': s }, tag), h('b', {}, it.name), `（你選：${placed}）`),
        h('span', {}, text));
    });
    const exact = ITEM_IDS.every((id) => pick[id] === BEST[id]);
    const fix = !exact && h('button', { type: 'button', class: 'ac-btn' }, '照建議放，再看一次');
    if (fix) fix.addEventListener('click', useBest);
    return [j.tone, [
      h('p', { class: 'rk-lead' }, '如果有人騙了它（或它自己判斷錯），它最壞做得到：'),
      h('p', { class: 'rk-worst' }, j.worst.text),
      j.more.length > 0 && h('div', {}, h('p', {}, '它另外還做得到：'), h('ul', { class: 'rk-ul' }, j.more.map((t) => h('li', {}, t)))),
      h('div', { class: 'rk-done' },
        h('p', {}, h('b', {}, '工作做得完嗎？'), j.missing.length ? '做不完。' : '做得完：查訂單、改日期、算差價、退差額都做得到。'),
        j.missing.length > 0 && h('ul', { class: 'rk-ul' }, j.missing.map((t) => h('li', {}, t)))),
      h('p', { class: 'rk-verdict', 'data-tone': j.tone }, j.verdict),
      h('ul', { class: 'rk-cmp', 'aria-label': '逐樣對照建議' }, cmp),
      exact ? h('p', {}, '五樣都跟建議一樣。') : h('div', { class: 'rk-go' }, fix)]];
  }

  let shown = '';
  function render() {
    const { pick, ran } = st();
    for (const r of rows) {
      const v = pick[r.it.id];
      for (const o of r.opts) {
        o.input.checked = v === o.pl.id;
        o.lab.classList.toggle('is-on', v === o.pl.id);
      }
      r.scope.hidden = v !== 'door';
    }
    for (const z of zones) {
      const ids = ITEM_IDS.filter((id) => pick[id] === z.pl.id);
      z.list.replaceChildren(...ids.map((id) => h('li', {}, nameOf(id))));
      z.list.hidden = !ids.length;
      z.empty.hidden = ids.length > 0;
    }
    const any = ITEM_IDS.some((id) => pick[id]);
    reset.disabled = !any && !ran;
    // 內容沒變就不重畫，免得螢幕閱讀器每選一下就重念一次
    const left = ITEM_IDS.filter((id) => !pick[id]);
    const sig = JSON.stringify(ran && !left.length ? { pick } : { left, ran });
    if (sig === shown) return;
    shown = sig;
    const [tone, nodes] = result();
    out.dataset.tone = tone;
    out.replaceChildren(...nodes.filter(Boolean));
  }

  render();
}
