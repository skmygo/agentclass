// 在哪裡停下來看？社區管理委員會的四個 AI 小幫手串在一起：收件 → 公告 → 通知 → 排程（排程順手寫進社區知識庫）。
// 第一則住戶留言本身就把停水日期打錯了：門口的停水通知單寫 5 月 12 日，留言打成 5 月 21 日。是人打錯，不是 AI 錯。
// 讀者選一個地方放「停下來看源頭」的點（也可以不放），按播放，一步一步看錯誤傳到多遠：
// 公告欄、120 戶的訊息、廠商的日子、知識庫的筆記、明年。放在收件之後（往下傳之前回去看通知單）傳得最短。
// 小幫手們都照收到的東西做事，沒有做錯。社區、留言、戶數、日期全部是我們編的，畫面上有註明。
// 改內容時，unit.md 裡 <ac-widget> 的替代內容（表格）要一起改。

const HOMES = 120;
const WRONG = 21;
const RIGHT = 12;

const HELPERS = [
  { name: '收件小幫手', role: '把住戶留言整理成一件事項', what: '事項' },
  { name: '公告小幫手', role: '把事項寫成公告，貼上社區公告欄', what: '公告' },
  { name: '通知小幫手', role: `照公告傳訊息給全社區 ${HOMES} 戶`, what: '訊息' },
  { name: '排程小幫手', role: '照往例在停水那天約廠商洗水塔，順手記進社區知識庫', what: '廠商和知識庫' },
];

// at：在第幾個小幫手做完之後停下來（1–4）；不放＝99
// spread、fix：最後的對照表（和 unit.md 的替代內容一致）
const STOPS = [
  { id: 'inbox', at: 1, label: '收件之後', spread: '只到收件小幫手手上的一件事項，還沒傳出去', fix: '沒有，只是晚一點往下傳' },
  { id: 'post', at: 2, label: '公告之後', spread: '公告欄', fix: '撤下公告，重貼一張' },
  { id: 'notify', at: 3, label: '通知之後', spread: `公告欄、${HOMES} 戶`, fix: '重貼公告、再傳更正；只記得第一則的人可能沒準備' },
  { id: 'sched', at: 4, label: '排程之後', spread: `公告欄、${HOMES} 戶、廠商、知識庫`, fix: '重貼公告、再傳更正、改約廠商、刪掉錯的筆記' },
  { id: 'none', at: 99, label: '不放', spread: '全部，而且真的出事', fix: '來不及：12 日很多戶沒儲水，廠商 21 日白跑，錯的筆記明年再錯一次' },
];

const STEP_TITLES = ['住戶留言進來', '收件小幫手', '公告小幫手', '通知小幫手', '排程小幫手', '5 月 12 日', '5 月 21 日', '明年'];
const LAST = STEP_TITLES.length - 1;

// 每個小幫手照收到的日期 d 做事
const OUT = [
  null,
  (d) => `把留言整理成一件事項：「5 月 ${d} 日白天停水」，交給公告小幫手。`,
  (d) => `寫成公告，貼上社區公告欄：「5 月 ${d} 日白天停水，請提前儲水。」`,
  (d) => `照公告傳訊息給全社區 ${HOMES} 戶：「5 月 ${d} 日白天停水，記得先儲水。」`,
  (d) => `照往例，停水那天水塔會放空，約廠商來洗水塔，約在 5 月 ${d} 日；順手在社區知識庫記一筆：「年度管線保養停水：5 月 ${d} 日，當天洗水塔。」`,
];

const CHECK = '先不往下傳，請值班委員打開門口那張停水通知單的照片。單子上寫的是 5 月 12 日，和留言不一樣，改成 12 日。';
const FIX = [
  null,
  '還沒有傳出去，不用補救，改好就往下傳。',
  '公告欄那張已經貼出去了，要撤下重貼。改好的事項再往下傳。',
  `公告要重貼；${HOMES} 戶已經收到 21 日，要再傳一次更正。`,
  `公告要重貼、${HOMES} 戶要再傳更正、廠商要打電話改到 12 日、知識庫那條筆記要刪掉改正。`,
];

// 結果欄：node＝跟哪一個小幫手有關（決定對錯），from＝第幾步才出現
const ROWS = [
  { label: '公告欄', node: 2, from: 2, t: { idle: '還沒貼', ok: '貼的是 12 日', bad: '貼著 21 日', fixed: '貼錯了，撤下重貼' } },
  { label: '住戶', node: 3, from: 3, t: { idle: '還沒傳', ok: `${HOMES} 戶收到 12 日`, bad: `${HOMES} 戶收到 21 日`, fixed: `${HOMES} 戶收到 21 日，再傳更正` } },
  { label: '廠商', node: 4, from: 4, t: { idle: '還沒約', ok: '約在 12 日', bad: '約在 21 日', fixed: '約在 21 日，打電話改到 12 日' } },
  { label: '知識庫', node: 4, from: 4, t: { idle: '還沒寫', ok: '記的是 12 日', bad: '多了一條錯的筆記', fixed: '寫了 21 日，刪掉改正' } },
  { label: '明年', node: 4, from: LAST, t: { idle: '還沒到', ok: '不會再錯', bad: '還會再錯一次', fixed: '不會再錯' } },
];
const TAG = { ok: '對', bad: '錯', fixed: '補救', idle: '' };

/** 第 i 步時，跟第 node 個小幫手有關的東西是什麼狀態 */
function stateOf(node, from, i, at) {
  if (i < from) return 'idle';
  if (at < node) return 'ok';
  if (at <= 4 && i >= at) return 'fixed';
  return 'bad';
}

function aftermath(key, at) {
  if (key === 5) {
    if (at > 4) return `自來水公司照門口那張單子停水了。${HOMES} 戶收到的都是 21 日，很多戶沒有先儲水。廠商沒來，水塔也沒洗。`;
    if (at <= 2) return '自來水公司照原訂停水了。大家收到的就是 12 日，有先儲水；廠商也在這天洗好水塔。';
    return '自來水公司照原訂停水了。大多數人看到了更正，有先儲水；只記得第一則訊息的人，可能沒準備。廠商在這天洗好水塔。';
  }
  if (key === 6) {
    if (at > 4) return '廠商照約好的日子來了。可是這天沒停水，水塔沒放空，洗不成，白跑一趟。';
    return '沒事。這天不停水，也沒有人白跑一趟。';
  }
  if (at > 4) return '明年要排停水那天洗水塔時，排程小幫手先查社區知識庫，照「5 月 21 日」這條去約。同一個錯，再來一次。';
  if (at === 4) return '知識庫那條已經刪掉改正，明年查到的是對的。';
  return '知識庫記的一開始就是 12 日，明年查到的是對的。';
}

const CSS = `
.hm { display: grid; gap: .9rem; line-height: 1.6; }
.hm [hidden] { display: none !important; }
.hm p { margin: 0; }
.hm-small { font-size: .85rem; color: var(--ac-fg-muted); }
.hm-head { margin: 0 0 .3rem; font-size: .85rem; font-weight: 700; color: var(--ac-fg-muted); }
.hm-src { display: grid; gap: .5rem; }
.hm-card { padding: .55rem .75rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.hm-card b { display: block; font-size: .85rem; color: var(--ac-fg-muted); font-weight: 700; }
.hm-card--true { border-left: 4px solid var(--ac-ok); }
.hm-card--msg { border-left: 4px solid var(--ac-danger); }
.hm-human { padding: .45rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-info-soft); font-size: .92rem; }
.hm-chain { display: grid; gap: .35rem; margin: 0; padding: 0; list-style: none; }
.hm-chain > li { margin: 0; }
.hm-node { padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); transition: box-shadow .2s; }
.hm-node.is-now { box-shadow: 0 0 0 2px var(--ac-accent); }
.hm-node-name { font-weight: 700; }
.hm-node-role { font-size: .85rem; color: var(--ac-fg-muted); }
.hm-node-out { margin-top: .3rem; font-size: .9rem; }
.hm-node-out:empty { display: none; }
.hm-chip { display: inline-block; padding: 0 .4rem; border-radius: 999px; font-weight: 700; font-size: .85rem; border: 1px solid currentColor; }
.hm-chip--bad { color: var(--ac-danger); background: var(--ac-danger-soft); }
.hm-chip--ok { color: var(--ac-ok); background: var(--ac-ok-soft); }
.hm-chip--fixed { color: var(--ac-warn); background: var(--ac-warn-soft); }
.hm .ac-btn { min-height: 44px; white-space: normal; text-align: left; }
.hm-slot { width: 100%; justify-content: flex-start; border-style: dashed; color: var(--ac-fg-muted); }
.hm-slot[aria-pressed="true"], .hm-none[aria-pressed="true"] { border-style: solid; border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.hm-none { width: 100%; justify-content: flex-start; margin-top: .45rem; }
.hm-play { display: grid; gap: .6rem; align-content: start; }
.hm-play .ac-stepper { margin: 0; }
.hm-play .ac-stepper .ac-btn { min-height: 44px; text-align: center; }
.hm-wait { padding: .6rem .75rem; border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); color: var(--ac-fg-muted); }
.hm-say { display: grid; gap: .45rem; padding: .6rem .75rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.hm-say h4 { margin: 0; font-size: 1rem; color: var(--ac-fg); }
.hm-stop { padding: .5rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); border-left: 4px solid var(--ac-accent); }
.hm-tally { display: grid; gap: 1px; margin: 0; padding: 0; list-style: none; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-border); overflow: hidden; }
.hm-tally li { display: grid; grid-template-columns: 4.5em minmax(0, 1fr) auto; gap: .5rem; align-items: baseline; margin: 0; padding: .35rem .6rem; background: var(--ac-bg-elev); font-size: .92rem; }
.hm-tally li > b { color: var(--ac-fg-muted); font-weight: 700; }
.hm-tally li[data-s="idle"] > span { color: var(--ac-fg-subtle); }
.hm-tally li[data-s="bad"] { background: var(--ac-danger-soft); }
.hm-tally li[data-s="fixed"] { background: var(--ac-warn-soft); }
.hm-tally li[data-s="ok"] { background: var(--ac-ok-soft); }
.hm-tag { font-size: .8rem; font-weight: 700; }
[data-s="bad"] .hm-tag { color: var(--ac-danger); }
[data-s="fixed"] .hm-tag { color: var(--ac-warn); }
[data-s="ok"] .hm-tag { color: var(--ac-ok); }
.hm-end { display: grid; gap: .6rem; padding-top: .9rem; border-top: 1px solid var(--ac-border); }
.hm-end[hidden] { display: none; }
.hm-end h4 { margin: 0; font-size: 1.05rem; color: var(--ac-fg); }
.hm-end-body { display: grid; gap: .45rem; }
.hm-cmp { display: grid; gap: .4rem; margin: 0; padding: 0; list-style: none; }
.hm-cmp li { display: grid; gap: .1rem; margin: 0; padding: .45rem .7rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.hm-cmp li.is-mine { border-color: var(--ac-accent); box-shadow: inset 4px 0 0 var(--ac-accent); }
.hm-cmp li small { font-size: .85rem; color: var(--ac-fg-muted); }
.hm-best { font-size: .8rem; font-weight: 700; color: var(--ac-ok); }
.hm-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.hm-foot .ac-btn { flex: none; text-align: center; }
@container (min-width: 640px) {
  .hm-src { grid-template-columns: 1fr 1fr; }
  .hm-src .hm-human { grid-column: 1 / -1; }
  .hm-work { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 1.1rem; align-items: start; }
}
@container (max-width: 639.9px) { .hm-work { display: grid; gap: .9rem; } }
`;

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const ids = STOPS.map((s) => s.id);
  // pick：目前選的位置；played：播到最後過的位置
  const store = ctx.persist('stop', {
    default: { pick: null, played: [] },
    validate: (v) => (v.pick === null || ids.includes(v.pick)) && Array.isArray(v.played) && v.played.every((x) => ids.includes(x)),
  });
  const st = () => store.get();
  const stopOf = () => STOPS.find((s) => s.id === st().pick) || null;

  const chip = (s, d) => h('span', { class: `hm-chip hm-chip--${s}` }, d);

  // 左邊：源頭、留言、小幫手串
  const nodes = HELPERS.map((x) => {
    const out = h('p', { class: 'hm-node-out' });
    return { li: h('div', { class: 'hm-node' }, h('p', { class: 'hm-node-name' }, x.name), h('p', { class: 'hm-node-role' }, x.role), out), out };
  });
  const slotBtns = STOPS.filter((s) => s.at <= 4).map((s) => h('button', {
    type: 'button', class: 'ac-btn hm-slot', 'aria-pressed': 'false', onclick: () => choose(s.id),
  }, `停下來看：${s.label}`));
  const noneBtn = h('button', { type: 'button', class: 'ac-btn hm-none', 'aria-pressed': 'false', onclick: () => choose('none') }, '不放停下來的點');
  const chainItems = [];
  HELPERS.forEach((_, k) => { chainItems.push(h('li', {}, nodes[k].li), h('li', {}, slotBtns[k])); });

  // 右邊：播放、說明、結果
  const wait = h('p', { class: 'hm-wait' }, '先在流程裡選一個地方放「停下來看」的點，或選「不放」，再按播放。');
  const say = h('div', { class: 'hm-say', 'aria-live': 'polite' });
  const tallyRows = ROWS.map((r) => {
    const val = h('span');
    const tag = h('span', { class: 'hm-tag' });
    return { r, val, tag, li: h('li', {}, h('b', {}, r.label), val, tag) };
  });
  const tally = h('ul', { class: 'hm-tally', 'aria-label': '錯誤傳到哪裡' }, tallyRows.map((x) => x.li));
  const endTitle = h('h4');
  const endBody = h('div', { class: 'hm-end-body' });
  const cmp = h('ul', { class: 'hm-cmp' });
  const end = h('div', { class: 'hm-end', hidden: true, 'aria-live': 'polite' }, endTitle, endBody,
    h('p', { class: 'hm-head' }, '五個位置比一比'), cmp);

  const reset = h('button', {
    type: 'button', class: 'ac-btn', onclick: () => {
      store.reset();
      player.pause();
      player.go(0, 'reset');
      slotBtns[0].focus({ preventScroll: true });
    },
  }, '全部重來');

  // stepper 建立時就會先畫一次第 0 步，那時 player 還沒有值
  let player = null;
  player = ctx.stepper({
    count: STEP_TITLES.length,
    interval: 2200,
    labels: { reset: '從頭' },
    counter: (i, n) => `第 ${i + 1}／${n} 步`,
    render: (i) => draw(i),
  });
  const playBox = h('div', { class: 'hm-play' }, h('p', { class: 'hm-head' }, '2. 按播放，看錯誤傳到多遠'), wait, player.el, say, tally);

  el.append(h('div', { class: 'hm' },
    h('div', { class: 'hm-src' },
      h('div', { class: 'hm-card hm-card--true' }, h('b', {}, '源頭：自來水公司貼在社區門口的通知單'), h('p', {}, '年度管線保養，', chip('ok', '5 月 12 日'), ' 白天停水。')),
      h('div', { class: 'hm-card hm-card--msg' }, h('b', {}, '住戶陳先生在社區留言信箱寫'), h('p', {}, '「門口貼了停水通知：年度管線保養，', chip('bad', '5 月 21 日'), ' 白天停水。」')),
      h('p', { class: 'hm-human' }, '陳先生把 12 打成了 21。是人打錯，不是 AI 錯。小幫手們看不到門口那張單子，只收到這則留言。')),
    h('div', { class: 'hm-work' },
      h('div', { role: 'group', 'aria-label': '選擇停下來看的點' },
        h('p', { class: 'hm-head' }, '1. 選一個地方停下來看'),
        h('ol', { class: 'hm-chain' }, chainItems), noneBtn),
      playBox),
    end,
    h('div', { class: 'hm-foot' }, h('small', { class: 'hm-small' }, '社區、留言、戶數和日期都是我們編的。'), reset)));

  function choose(id) {
    const s = st();
    s.pick = s.pick === id ? null : id;
    store.save();
    player.pause();
    player.go(0, 'reset');
  }

  function draw(i) {
    const stop = stopOf();
    const at = stop ? stop.at : 99;
    slotBtns.forEach((b, k) => b.setAttribute('aria-pressed', String(stop?.id === STOPS[k].id)));
    noneBtn.setAttribute('aria-pressed', String(stop?.id === 'none'));
    reset.disabled = !stop && !st().played.length;
    wait.hidden = !!stop;
    if (player) player.el.hidden = !stop;
    say.hidden = !stop;
    tally.hidden = !stop;

    // 小幫手卡片
    nodes.forEach((n, k) => {
      const node = k + 1;
      n.li.classList.toggle('is-now', !!stop && i === node);
      if (!stop || i < node) { n.out.replaceChildren(); return; }
      const s = stateOf(node, node, i, at);
      const what = HELPERS[k].what;
      if (s === 'ok') n.out.replaceChildren(`${what}：`, chip('ok', `5 月 ${RIGHT} 日`));
      else if (s === 'bad') n.out.replaceChildren(`${what}：`, chip('bad', `5 月 ${WRONG} 日`));
      else n.out.replaceChildren(`${what}：`, chip('fixed', `5 月 ${WRONG} 日，已改成 ${RIGHT} 日`));
    });

    if (!stop) { end.hidden = true; return; }

    // 這一步的說明
    const parts = [h('h4', {}, STEP_TITLES[i])];
    if (i === 0) {
      parts.push(h('p', {}, `收件小幫手收到陳先生的留言：「5 月 ${WRONG} 日白天停水。」日期打錯了，可是小幫手們不知道。`));
    } else if (i <= 4) {
      const d = at < i ? RIGHT : WRONG;
      parts.push(h('p', {}, OUT[i](d)));
      if (at < i) parts.push(h('p', { class: 'hm-small' }, '前面已經停下來看過源頭，收到的是對的日子。'));
      if (at === i) parts.push(h('p', { class: 'hm-stop' }, h('strong', {}, '在這裡停下來看源頭。'), CHECK, FIX[i]));
      if (i === 4 && at > 4) parts.push(h('p', { class: 'hm-small' }, '沒有人停下來看。每個小幫手都照收到的做事，日子一路錯到底。'));
    } else {
      parts.push(h('p', {}, aftermath(i, at)));
    }
    say.replaceChildren(...parts);

    // 結果欄
    tallyRows.forEach(({ r, val, tag, li }) => {
      let s = stateOf(r.node, r.from, i, at);
      if (r.label === '明年' && s === 'fixed') s = 'ok';
      li.dataset.s = s;
      val.textContent = r.t[s];
      tag.textContent = TAG[s];
    });

    // 播到最後：揭曉
    if (i === LAST && !st().played.includes(stop.id)) { st().played.push(stop.id); store.save(); }
    const done = st().played.includes(stop.id) && i === LAST;
    end.hidden = !done;
    if (done) {
      const best = stop.id === 'inbox';
      endTitle.textContent = best ? '最短：錯誤一步都沒有傳出去'
        : stop.id === 'none' ? '沒有人停下來：錯誤一路傳到明年'
          : `錯誤傳到了：${stop.spread}`;
      endBody.replaceChildren(
        h('p', {}, '四個小幫手都照收到的東西做事，沒有做錯。錯在源頭，也錯在中間沒有人停下來看。'),
        h('p', {}, '停下來時，要回去看源頭，也就是門口那張通知單。只對照上一個小幫手交來的，每一站都對得起來，什麼也抓不到。'),
        best ? h('p', {}, '放在收件之後、往下傳之前，回去看原始通知，是傳得最短的位置：還沒有人看到錯的日子。')
          : h('p', {}, '還可以更短：放在收件之後、往下傳之前，回去看原始通知，錯誤一步都傳不出去。換一個位置再播一次看看。'));
      cmp.replaceChildren(...STOPS.map((s) => h('li', { class: s.id === stop.id ? 'is-mine' : '' },
        h('span', {}, h('strong', {}, s.label), s.id === stop.id ? '（你選的）' : '', s.id === 'inbox' ? h('span', { class: 'hm-best' }, '　最短') : ''),
        h('span', {}, `錯誤傳到：${s.spread}`),
        h('small', {}, `要補救：${s.fix}`))));
    }
  }

  // 上次播完過這個位置，就直接停在最後一步
  const s0 = stopOf();
  if (s0 && st().played.includes(s0.id)) player.go(LAST, 'init');
  else draw(player.index);
}
