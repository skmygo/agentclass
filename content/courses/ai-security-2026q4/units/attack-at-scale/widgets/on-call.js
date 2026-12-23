// 今晚你值班：照新加坡政府開發團隊公開檢討（2026-12-15）的時間表，讀者扮演 12 月 12 日的值班工程師，
// 一則一則看「值班畫面上看得到的東西」；警報響時選「結案」或「往下查」，再看當天實際怎麼處理。
// 灰色卡片是當時畫面上沒有出現、事後才知道的事。最後揭曉：兩次警報都因為「錯誤」，
// 成功拿到資料這件事沒有讓畫面響過；再問「只能加一個警報，加哪一個」。
// 時間與經過只用檢討寫到的；官方沒寫攻擊者幾點註冊帳號，畫面照實寫「官方沒有公布時間」。
// 不放攻擊者的來源位址或網域。改內容時，unit.md 裡 <ac-widget> 的替代內容要一起改。

// kind：alert（畫面上的警報，要讀者決定）、hidden（畫面上沒有出現）、act（處理）
const EVENTS = [
  {
    id: 'a1', time: '12:41', kind: 'alert',
    title: '警報：同一個來源送來大量請求',
    body: '要資料的請求，全部被拒絕。（檢討寫明：這個來源從 12:11 開始掃描。）',
    ask: '你要結案，還是往下查？',
    mine: {
      close: '你和當天的值班工程師做了一樣的決定。',
      dig: '往下查，你看到的也還是同一件事：要資料的請求，全部被拒絕。',
    },
    real: '當天的值班工程師判斷這是一般的網路掃描，結案。',
    why: '這個判斷在當下並不離譜：網路上隨時有人在掃，而這時要資料的請求都被擋了下來。',
  },
  {
    id: 'reg', time: '官方沒有公布時間', kind: 'hidden',
    title: '有人用那個沒人用的登入方式，替自己建了帳號',
    body: '他拿到一張有效的通行證。這個登入方式在登入頁上看不到，而且設定成任何人都能註冊。',
  },
  {
    id: 'read', time: '19:47', kind: 'hidden',
    title: '攻擊者開始成功拿到停車紀錄',
    body: '讀資料的入口只檢查通行證是不是真的。請求成功了，就不算錯誤。',
  },
  {
    id: 'a2', time: '19:49', kind: 'alert',
    title: '警報：錯誤的請求變多',
    body: '同一個來源送來的請求裡，錯誤的變多了。',
    ask: '這一次，你要結案，還是往下查？',
    mine: {
      close: '這一次，當天的值班工程師沒有結案。',
      dig: '你和當天的值班工程師做了一樣的決定。',
    },
    real: '當天的值班工程師往下查：20:04 發現有些請求成功了，20:07 封鎖那個來源。',
  },
  {
    id: 'end', time: '20:51–20:53', kind: 'act',
    title: '攻擊者換了三個來源回來，被擋下',
    body: '修補已經在上線，這次的請求被擋了下來。20:53，所有通行證作廢。',
  },
];

const SCREEN = { alert: '值班畫面：警報響了', hidden: '值班畫面：安靜，沒有出現這件事', act: '處理中' };

const PICKS = [
  { id: 'early', t: '錯誤變多時，更早一點響',
    why: '錯誤的警報當天已經有了，兩次都響了。讓它更早響，看的也還是錯誤，看不到成功的請求。' },
  { id: 'bulk', t: '同一個帳號在短時間內成功讀走大量資料，就響', good: true,
    why: '攻擊者手上的通行證是真的，他讀走資料的請求都是「成功」的。如果當時有這個警報，它盯的正是 19:47 之後畫面安靜的那段時間。官方檢討寫下的教訓也是這一條：警報不能只看失敗，大量的成功讀取也要響。' },
  { id: 'block', t: '多封鎖一些可疑的來源',
    why: '這不是警報，而且封鎖追不上換來源：20:51 攻擊者就換了三個來源回來。那一次擋得下來，靠的是修補已經上線。' },
];

const CSS = `
.oc { display: flex; flex-direction: column; gap: .8rem; line-height: 1.6; }
.oc p { margin: 0; }
.oc-feed { display: grid; gap: .6rem; margin: 0; padding: 0; list-style: none; }
.oc-card { display: grid; gap: .4rem; margin: 0; padding: .65rem .8rem .75rem; border: 1px solid var(--ac-border-strong); border-left-width: 4px; border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.oc-card:focus { outline: none; }
.oc-card:focus-visible { box-shadow: var(--ac-focus-ring); }
.oc-card[data-kind="alert"] { border-left-color: var(--ac-warn); }
.oc-card[data-kind="act"] { border-left-color: var(--ac-accent); }
.oc-card[data-kind="hidden"] { border-style: dashed; border-left-style: solid; border-left-color: var(--ac-fg-subtle); background: var(--ac-surface-2); color: var(--ac-fg-muted); }
.oc-head { display: flex; flex-wrap: wrap; align-items: center; gap: .2rem .7rem; font-size: .85rem; }
.oc-time { font-weight: 700; font-variant-numeric: tabular-nums; color: var(--ac-fg); }
.oc-screen { display: inline-flex; align-items: center; gap: .35rem; color: var(--ac-fg-muted); }
.oc-lamp { flex: none; width: .65rem; height: .65rem; border-radius: 50%; border: 1px solid var(--ac-border-strong); background: transparent; }
[data-kind="alert"] .oc-lamp { border-color: var(--ac-warn); background: var(--ac-warn); }
[data-kind="alert"] .oc-screen { color: var(--ac-fg); font-weight: 700; }
.oc-title { font-weight: 700; color: var(--ac-fg); }
.oc-q { font-weight: 700; color: var(--ac-fg); }
.oc-two { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; }
.oc .ac-btn { min-height: 44px; justify-content: center; white-space: normal; }
.oc-real { padding: .5rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); color: var(--ac-fg); }
.oc-row { display: flex; justify-content: flex-start; }
.oc-end { display: grid; gap: .6rem; padding-top: .85rem; border-top: 1px solid var(--ac-border); }
.oc-end[hidden] { display: none; }
.oc-end h4 { margin: 0; font-size: 1.05rem; color: var(--ac-fg); }
.oc-end h4:focus { outline: none; }
.oc-sum { display: grid; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.oc-sum li { display: grid; grid-template-columns: 4.6rem minmax(0, 1fr); gap: .5rem; margin: 0; padding: .35rem .6rem; border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .92rem; }
.oc-sum li[data-kind="hidden"] { background: var(--ac-surface-2); color: var(--ac-fg-muted); }
.oc-sum b { font-variant-numeric: tabular-nums; color: var(--ac-fg); }
.oc-quote { margin: 0; padding: .5rem .8rem; border-left: 3px solid var(--ac-border-strong); background: var(--ac-surface); }
.oc-quote p + p { margin-top: .3rem; }
.oc-quote small { font-size: .82rem; color: var(--ac-fg-muted); }
.oc-picks { display: grid; gap: .45rem; }
.oc-picks .ac-btn { justify-content: flex-start; text-align: left; }
.oc-picks .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.oc-verdict { padding: .5rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.oc-verdict[data-ok="true"] { background: var(--ac-ok-soft); }
.oc-verdict:empty { display: none; }
.oc-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.oc-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.oc-foot .ac-btn { flex: none; }
.oc-in { animation: oc-in .25s var(--ac-ease, ease-out); }
@keyframes oc-in { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
@container (max-width: 360px) {
  .oc-two { grid-template-columns: 1fr; }
  .oc-sum li { grid-template-columns: 1fr; gap: 0; }
  .oc-foot { flex-direction: column; align-items: stretch; }
}
`;

const CHOICES = ['close', 'dig'];
const valid = (v) => v && Number.isInteger(v.at) && v.at >= 0 && v.at < EVENTS.length
  && v.c && typeof v.c === 'object' && Object.entries(v.c).every(([k, x]) => EVENTS.some((e) => e.id === k && e.ask) && CHOICES.includes(x))
  && typeof v.done === 'boolean' && (v.pick === null || PICKS.some((p) => p.id === v.pick));

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('oncall', { default: { at: 0, c: {}, done: false, pick: null }, validate: valid, version: 1 });
  const st = () => store.get();
  const btn = (label, onclick, attrs = {}) => h('button', { type: 'button', class: 'ac-btn', onclick, ...attrs }, label);

  const feed = h('ol', { class: 'oc-feed' });
  const live = h('p', { class: 'ac-sr-only', 'aria-live': 'polite' });
  const title = h('h4', { tabindex: '-1' }, '你看到兩次警報，兩次都是因為「錯誤」');
  const sum = h('ul', { class: 'oc-sum' });
  const picks = h('div', { class: 'oc-picks', role: 'group', 'aria-label': '只能加一個警報，你加哪一個？' });
  const verdict = h('p', { class: 'oc-verdict', 'aria-live': 'polite' });
  const end = h('div', { class: 'oc-end', hidden: true },
    title,
    h('p', {}, '19:47 攻擊者開始成功拿到資料，畫面上沒有任何一則警報是為了這件事響的。19:49 那次響，是因為錯誤的請求變多。真正的問題，要等有人往下查，才在「成功的請求」裡找到。'),
    sum,
    h('blockquote', { class: 'oc-quote' },
      h('p', { lang: 'en' }, '“Successful reads raised no alert. The alert we got came from the threat actor\'s malformed requests.”'),
      h('p', {}, '成功讀取不會觸發警報；我們收到的警報，來自攻擊者送錯格式的請求。'),
      h('p', {}, h('small', {}, '—— 新加坡政府開發團隊的公開檢討，2026-12-15'))),
    h('p', { class: 'oc-q' }, '如果只能加一個警報，你加哪一個？'),
    picks,
    verdict);
  const reset = btn('重來', () => {
    store.reset();
    render();
    live.textContent = '重新開始。';
    const first = feed.querySelector('button');
    if (first) first.focus({ preventScroll: true });
    feed.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  });

  el.append(h('div', { class: 'oc' },
    h('p', {}, '你是 12 月 12 日這天，新加坡政府停車 App 後台的值班工程師。下面一則一則出現的，是值班畫面上看得到的東西；灰色虛線框的，是當時畫面上沒有出現、事後才知道的事。'),
    feed,
    live,
    end,
    h('div', { class: 'oc-foot' },
      h('small', {}, '時間表出自新加坡政府開發團隊的公開檢討（2026 年 12 月 15 日），新加坡時間，與台灣相同。「換你值班」是我們設計的練習方式，當天實際怎麼處理都照檢討寫。'),
      reset)));

  /** 新出現的東西被擋在畫面下面時，往上捲一點 */
  function reveal(x) {
    const r = x.getBoundingClientRect();
    const by = Math.min(r.bottom - (innerHeight - 72), r.top - 72);
    if (by > 0) scrollBy({ top: by, behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  function act(fn, focusOf, say) {
    fn(st());
    store.save();
    const before = feed.children.length;
    render(before);
    live.textContent = say();
    const target = focusOf();
    if (target) {
      target.focus({ preventScroll: true });
      reveal(target.closest('.oc-card') || target);
    }
  }

  function cardOf(ev, i) {
    const s = st();
    const current = i === s.at && !s.done;
    const choice = s.c[ev.id];
    const parts = [
      h('div', { class: 'oc-head' },
        h('span', { class: 'oc-time' }, ev.time),
        h('span', { class: 'oc-screen' }, h('span', { class: 'oc-lamp', 'aria-hidden': 'true' }), SCREEN[ev.kind])),
      h('p', { class: 'oc-title' }, ev.title),
      h('p', {}, ev.body),
    ];
    if (ev.ask && !choice) {
      const pick = (x) => () => act((v) => { v.c[ev.id] = x; }, () => feed.children[i]?.querySelector('.oc-row button'),
        () => `${ev.mine[x]}當天實際：${ev.real}${ev.why || ''}`);
      parts.push(h('p', { class: 'oc-q' }, ev.ask), h('div', { class: 'oc-two' }, btn('結案', pick('close')), btn('往下查', pick('dig'))));
      return parts;
    }
    if (ev.ask) {
      parts.push(
        h('p', {}, h('strong', {}, `你選了「${choice === 'close' ? '結案' : '往下查'}」。`), ev.mine[choice]),
        h('p', { class: 'oc-real' }, h('strong', {}, '當天實際：'), ev.real),
        ev.why && h('p', {}, ev.why));
    }
    if (current) {
      const last = i === EVENTS.length - 1;
      const next = last
        ? btn('看結論', () => act((v) => { v.done = true; }, () => title, () => ''), { class: 'ac-btn ac-btn--primary' })
        : btn('下一則', () => act((v) => { v.at = i + 1; }, () => {
          const card = feed.children[i + 1];
          return card?.querySelector('button') || card;
        }, () => {
          const n = EVENTS[i + 1];
          return `${n.time}，${SCREEN[n.kind]}。${n.title}。${n.body}${n.ask || ''}`;
        }), { class: 'ac-btn ac-btn--primary' });
      parts.push(h('div', { class: 'oc-row' }, next));
    }
    return parts.filter(Boolean);
  }

  function render(animateFrom = Infinity) {
    const s = st();
    const cards = EVENTS.slice(0, s.at + 1).map((ev, i) => {
      const li = h('li', { class: 'oc-card', 'data-kind': ev.kind, tabindex: '-1' }, ...cardOf(ev, i));
      if (i >= animateFrom && !ctx.reducedMotion) li.classList.add('oc-in');
      return li;
    });
    feed.replaceChildren(...cards);

    end.hidden = !s.done;
    if (s.done) {
      const mine = (id) => (s.c[id] === 'close' ? '結案' : '往下查');
      sum.replaceChildren(
        h('li', {}, h('b', {}, '12:41'), h('span', {}, `警報：要資料的請求全被拒絕。你選了「${mine('a1')}」，當天結案。`)),
        h('li', { 'data-kind': 'hidden' }, h('b', {}, '19:47'), h('span', {}, '攻擊者開始成功拿到資料。畫面：安靜。')),
        h('li', {}, h('b', {}, '19:49'), h('span', {}, `警報：錯誤的請求變多。你選了「${mine('a2')}」，當天往下查，20:07 封鎖。`)));
      picks.replaceChildren(...PICKS.map((p) => btn(p.t, () => {
        s.pick = p.id;
        store.save();
        render();
        picks.querySelector(`[data-id="${p.id}"]`)?.focus({ preventScroll: true });
        reveal(verdict);
      }, { 'data-id': p.id, 'aria-pressed': String(s.pick === p.id) })));
      const p = PICKS.find((x) => x.id === s.pick);
      verdict.dataset.ok = String(!!p?.good);
      verdict.replaceChildren(...(p ? [h('strong', {}, p.good ? '這一個。' : '這一個幫不上那段安靜的時間。'), p.why] : []));
    }
    reset.disabled = s.at === 0 && !Object.keys(s.c).length;
  }

  render();
}
