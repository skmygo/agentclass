// 哪一種查法算數？一份同事交來的報告（我們編的例子），後面附五筆參考資料。
// 第一步：五種查法，讀者判斷能不能證明「這筆參考資料存在，而且真的這樣說」。
// 第二步：讀者任選三筆「打開」，看查到什麼。五筆裡有三筆是我們故意放的問題（張冠李戴、網址失效、捏造），
// 只有兩筆對得上，所以任選三筆一定會抽到至少一筆對不上的。
// 不寫這份報告是 AI 寫的：讀者不知道同事有沒有用 AI。報告、機構、網址都是編的，網址用保留給範例的 .example 結尾。
// 改內容時，unit.md 裡 <ac-widget> 的替代內容要一起改。

const YES = 'yes';
const HALF = 'half';
const NO = 'no';
const CHOICES = [YES, HALF, NO];
const LABEL = { [YES]: '能證明', [HALF]: '只證明一半', [NO]: '不能證明' };
const PICK = 3;

const METHODS = [
  { id: 'ask', t: '問給你這份資料的 AI：「你確定嗎？」', ans: NO,
    why: '同一個來源再說一次，不是獨立的證據。它說確定或不確定都一樣，你還是沒看到原文。' },
  { id: 'format', t: '看格式像不像：標題、出版單位、日期、網址都齊全', ans: NO,
    why: '格式誰都能寫。排得整齊，只代表有人照格式排過。' },
  { id: 'url', t: '看網址像不像官方網站的網址', ans: NO,
    why: '網址可以編，也可能打不開。長得像官方，不代表那一頁存在，更不代表上面有那句話。' },
  { id: 'open', t: '打開連結，在頁面上找到報告引用的那句原文', ans: YES,
    why: '找到了，就同時證明它存在、而且真的這樣說。' },
  { id: 'search', t: '到出版單位的官網，搜尋這個標題', ans: HALF,
    why: '找得到，證明這份資料存在；還要打開來找到那句話，才知道它真的這樣說。找不到，就很可能是編的。' },
];

// claim：報告裡引用它的那句；ok：打開之後對不對得上；kind：對不上的種類；found：打開之後查到什麼
const REFS = [
  { id: 'r1', claim: '平日中午叫外送的上班族，多半在 11 點半以前下單。', by: '青禾市生活調查中心', title: '2025 上班族午餐調查',
    date: '2025 年 9 月', url: 'https://www.qinghe-survey.example/reports/lunch-2025', ok: true,
    found: '頁面打得開，找到這句原文：「平日中午叫外送的上班族，多半在 11 點半以前下單。」' },
  { id: 'r2', claim: '最常點的是便當和麵食，飲料常跟著一起點。', by: '青禾外送業者協會', title: '外送訂單年度觀察',
    date: '2025 年 6 月', url: 'https://www.qinghe-delivery.example/annual/2025', ok: true,
    found: '頁面打得開，找到這句原文：「最常點的是便當和麵食，飲料常跟著一起點。」' },
  { id: 'r3', claim: '下雨天，午餐外送的訂單明顯變多。', by: '青禾日報', title: '下雨天，外送怎麼送',
    date: '2025 年 5 月', url: 'https://news.qinghe-daily.example/life/rainy-day-delivery', ok: false, kind: '張冠李戴',
    found: '頁面打得開，文章也是真的，但講的是外送員雨天騎車的安全，整頁找不到「午餐外送的訂單明顯變多」這句話。出處是真的，說法不是它的。' },
  { id: 'r4', claim: '很多上班族一週有一半以上的午餐靠外送。', by: '青禾餐飲研究所', title: '辦公室午餐時段報告',
    date: '2024 年 11 月', url: 'https://www.qinghe-food.example/research/office-lunch', ok: false, kind: '網址失效',
    found: '打不開，畫面顯示「找不到這個網頁」。沒辦法確認它存在，也沒辦法確認它這樣說。' },
  { id: 'r5', claim: '上班族願意為了準時送達，多付一點運費。', by: '青禾消費研究院', title: '上班族外送消費白皮書',
    date: '2025 年 3 月', url: 'https://www.qinghe-consumer.example/whitepaper/office-delivery', ok: false, kind: '捏造',
    found: '網址只連到青禾消費研究院的首頁；在它的官網搜尋這個標題，找不到。在這個例子裡，這份白皮書根本不存在。' },
];

const CSS = `
.cw { display: grid; gap: .9rem; line-height: 1.6; }
.cw p { margin: 0; }
.cw h4 { margin: 0; font-size: 1.02rem; color: var(--ac-fg); }
.cw-made { font-size: .85rem; color: var(--ac-fg-muted); }
.cw-doc { display: grid; gap: .5rem; padding: .75rem .85rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.cw-doc-title { font-weight: 700; }
.cw-doc sup { font-size: .75rem; font-weight: 700; color: var(--ac-accent); }
.cw-doc-sub { font-size: .9rem; font-weight: 700; color: var(--ac-fg-muted); }
.cw-refs { display: grid; gap: .4rem; margin: 0; padding-left: 1.5rem; font-size: .9rem; }
.cw-url { display: block; font-family: var(--ac-font-mono); font-size: .8rem; color: var(--ac-fg-muted); overflow-wrap: anywhere; }
.cw-step { display: grid; gap: .6rem; padding-top: .85rem; border-top: 1px solid var(--ac-border); }
.cw-step[hidden], .cw-box[hidden] { display: none; }
.cw-list { display: grid; gap: .6rem; margin: 0; padding: 0; list-style: none; }
.cw-item { display: grid; gap: .45rem; margin: 0; padding: .6rem .75rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.cw-item[data-state="ok"] { border-left: 4px solid var(--ac-ok); }
.cw-item[data-state="miss"] { border-left: 4px solid var(--ac-warn); }
.cw-item[data-state="bad"] { border-left: 4px solid var(--ac-danger); }
.cw-head { display: flex; justify-content: space-between; align-items: baseline; gap: .6rem; font-weight: 600; }
.cw-tag { flex: none; font-size: .85rem; font-weight: 700; }
[data-state="ok"] > .cw-head .cw-tag { color: var(--ac-ok); }
[data-state="miss"] > .cw-head .cw-tag { color: var(--ac-warn); }
[data-state="bad"] > .cw-head .cw-tag { color: var(--ac-danger); }
.cw-three { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .45rem; }
.cw .ac-btn { min-height: 44px; justify-content: center; white-space: normal; text-align: center; }
.cw .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.cw-three .ac-btn { padding-inline: .3rem; word-break: keep-all; }
.cw-why, .cw-found { font-size: .95rem; }
.cw-why:empty, .cw-found:empty { display: none; }
.cw-src { font-size: .88rem; color: var(--ac-fg-muted); }
.cw-open { justify-self: start; }
.cw-box { display: grid; gap: .45rem; padding: .7rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.cw-box:focus { outline: none; }
.cw-verdict { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.cw-count { font-size: .9rem; color: var(--ac-fg-muted); }
.cw-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.cw-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.cw-foot .ac-btn { flex: none; }
@container (max-width: 300px) { .cw-three { grid-template-columns: minmax(0, 1fr); } }
`;

const METHOD_IDS = METHODS.map((m) => m.id);
const REF_IDS = REFS.map((r) => r.id);

function valid(v) {
  if (!v || typeof v !== 'object' || !v.m || typeof v.m !== 'object' || !Array.isArray(v.o)) return false;
  if (!Object.entries(v.m).every(([k, x]) => METHOD_IDS.includes(k) && CHOICES.includes(x))) return false;
  return v.o.length <= PICK && new Set(v.o).size === v.o.length && v.o.every((id) => REF_IDS.includes(id));
}

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  // m：第一步每種查法的選擇；o：第二步打開了哪幾筆（依打開順序）
  const store = ctx.persist('checks', { default: { m: {}, o: [] }, validate: valid, version: 1 });
  const scroll = (x, block = 'nearest') => x.scrollIntoView({ block, behavior: ctx.reducedMotion ? 'auto' : 'smooth' });

  // 報告節錄與參考資料
  const doc = h('div', { class: 'cw-doc', role: 'group', 'aria-label': '同事交來的報告（節錄）' },
    h('p', { class: 'cw-doc-title' }, '〈上班族午餐外送的習慣〉（節錄）'),
    h('p', {}, REFS.map((r, i) => [r.claim.replace(/。$/, ''), h('sup', {}, `[${i + 1}]`), '。'])),
    h('p', { class: 'cw-doc-sub' }, '參考資料'),
    h('ol', { class: 'cw-refs' }, REFS.map((r) => h('li', {},
      `${r.by}，〈${r.title}〉，${r.date}。`,
      h('span', { class: 'cw-url' }, r.url)))));

  // 第一步：五種查法
  const methodViews = METHODS.map((m) => {
    const tag = h('span', { class: 'cw-tag' });
    const why = h('p', { class: 'cw-why', 'aria-live': 'polite' });
    const btns = CHOICES.map((x) => h('button', {
      type: 'button', class: 'ac-btn', 'aria-pressed': 'false',
      onclick: () => choose(m.id, x),
    }, LABEL[x]));
    const li = h('li', { class: 'cw-item' },
      h('p', { class: 'cw-head' }, h('span', {}, m.t), tag),
      h('div', { class: 'cw-three', role: 'group', 'aria-label': `「${m.t}」能不能證明` }, btns),
      why);
    return { m, tag, why, btns, li };
  });
  const score1 = h('p', { role: 'status' });
  const end1 = h('div', { class: 'cw-box', hidden: true },
    h('h4', {}, '要到原本的地方去看，才算數'),
    score1,
    h('p', {}, '問同一個來源、看格式、看網址，都還沒看到原文。打開連結、找到那句原文，是唯一同時證明「存在」和「真的這樣說」的查法；在官網搜尋標題，只證明它存在。'));
  const step1 = h('section', { class: 'cw-step', 'aria-label': '第一步' },
    h('h4', {}, '第一步：哪一種查法算數？'),
    h('p', {}, '參考資料不管是 AI 給你的、還是同事交來的，查法都一樣。下面五種查法，能不能證明一筆參考資料「存在，而且真的這樣說」？'),
    h('ol', { class: 'cw-list' }, methodViews.map((v) => v.li)),
    end1);

  // 第二步：任選三筆打開
  const refViews = REFS.map((r, i) => {
    const tag = h('span', { class: 'cw-tag' });
    const found = h('p', { class: 'cw-found', 'aria-live': 'polite' });
    const btn = h('button', { type: 'button', class: 'ac-btn cw-open', 'aria-pressed': 'false', onclick: () => open(r.id) }, '打開這一筆');
    const li = h('li', { class: 'cw-item' },
      h('p', { class: 'cw-head' }, h('span', {}, `第 ${i + 1} 筆`), tag),
      h('p', {}, `報告寫：「${r.claim}」`),
      h('p', { class: 'cw-src' }, `出處：${r.by}〈${r.title}〉`),
      btn, found);
    return { r, tag, found, btn, li };
  });
  const count = h('p', { class: 'cw-count', role: 'status' });
  const verdictHead = h('p', {});
  const verdict = h('div', { class: 'cw-box cw-verdict', tabindex: '-1', hidden: true },
    h('h4', {}, '有一筆對不上，整份都要重查'),
    verdictHead,
    h('p', {}, '對不上的那一筆，代表這份報告沒有被逐筆查過；你沒打開的那幾筆，也不能直接相信。請交報告的人逐筆打開、附上原句，再交一次。'),
    h('p', {}, '五筆全部的狀況已經標在上面：三筆對不上（張冠李戴、網址失效、捏造各一筆），都是我們故意放的。只有兩筆對得上，所以任選三筆，一定會抽到至少一筆。'));
  const step2 = h('section', { class: 'cw-step', 'aria-label': '第二步', hidden: true },
    h('h4', {}, `第二步：任選 ${PICK} 筆，自己打開`),
    h('p', {}, '真的要查，就是打開來，在頁面上找那句話。從五筆裡任選三筆按「打開這一筆」，看查到什麼。'),
    count,
    h('ol', { class: 'cw-list' }, refViews.map((v) => v.li)),
    verdict);
  const wait = h('p', { class: 'cw-count' }, '第一步五種查法都選完，第二步就會出現。');

  const reset = h('button', {
    type: 'button', class: 'ac-btn',
    onclick: () => { store.reset(); render(); methodViews[0].btns[0].focus({ preventScroll: true }); scroll(el.firstElementChild, 'start'); },
  }, '重來');

  el.append(h('div', { class: 'cw' },
    h('p', {}, '一位同事交來一份報告，你不知道他有沒有用 AI。報告後面附了五筆參考資料。'),
    h('p', { class: 'cw-made' }, '這份報告和五筆參考資料都是我們編的例子，有問題的幾筆是我們故意放的。機構和網址也是編的，打不開。'),
    doc, step1, wait, step2,
    h('div', { class: 'cw-foot' }, h('small', {}, '報告、參考資料、機構與網址都是我們編的例子。'), reset)));

  function choose(id, x) {
    const s = store.get();
    store.set({ ...s, m: { ...s.m, [id]: x } });
    render();
  }

  function open(id) {
    const s = store.get();
    if (s.o.includes(id) || s.o.length >= PICK) return;
    const o = [...s.o, id];
    store.set({ ...s, o });
    render();
    if (o.length === PICK) {
      verdict.focus({ preventScroll: true });
      scroll(verdict, 'center');
    }
  }

  function render() {
    const s = store.get();

    let answered = 0;
    let right = 0;
    for (const v of methodViews) {
      const pick = s.m[v.m.id];
      v.btns.forEach((b, i) => b.setAttribute('aria-pressed', String(pick === CHOICES[i])));
      if (!pick) {
        v.li.dataset.state = '';
        v.tag.textContent = '';
        v.why.textContent = '';
        continue;
      }
      answered += 1;
      const ok = pick === v.m.ans;
      if (ok) right += 1;
      v.li.dataset.state = ok ? 'ok' : 'miss';
      v.tag.textContent = ok ? '✓ 對' : '再想想';
      v.why.replaceChildren(h('strong', {}, ok ? `對，${LABEL[v.m.ans]}。` : `答案是「${LABEL[v.m.ans]}」。`), v.m.why);
    }
    const step1Done = answered === METHODS.length;
    end1.hidden = !step1Done;
    score1.textContent = `五種查法，你判斷對了 ${right} 種。${right < METHODS.length ? '標著「再想想」的，可以改選一次。' : ''}接著做第二步。`;

    step2.hidden = !step1Done;
    wait.hidden = step1Done;
    const done = s.o.length >= PICK;
    let bad = 0;
    for (const v of refViews) {
      const opened = s.o.includes(v.r.id);
      const show = opened || done;
      if (opened && !v.r.ok) bad += 1;
      v.btn.setAttribute('aria-pressed', String(opened));
      v.btn.textContent = opened ? '✓ 已打開' : '打開這一筆';
      v.btn.disabled = done && !opened;
      if (opened) v.btn.setAttribute('aria-disabled', 'true'); else v.btn.removeAttribute('aria-disabled');
      v.li.dataset.state = show ? (v.r.ok ? 'ok' : 'bad') : '';
      v.tag.textContent = show ? (v.r.ok ? '✓ 對得上' : `✗ 對不上：${v.r.kind}`) : '';
      v.found.replaceChildren(...(show ? [opened ? '' : h('strong', {}, '（你沒打開的這一筆）'), v.r.found] : []));
    }
    count.textContent = done ? `三筆都打開了。` : `已打開 ${s.o.length}／${PICK} 筆。`;
    verdict.hidden = !done;
    verdictHead.textContent = `你打開的三筆裡，有 ${bad} 筆對不上。`;
    reset.disabled = !answered && !s.o.length;
  }

  render();
}
