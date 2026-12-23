// 替小店的 AI 客服裝關卡：一條線「使用者 → AI → 網頁與訂單系統 → 帳單」，四個位置各選一個檢查（或不裝），
// 再放三件事（有人拿它寫論文、有人留了藏著程式碼的留言、有人用程式一直問），逐件揭曉被哪一道擋下、
// 沒擋下會怎樣、這一週花多少錢，最後問「最壞的情況，一個晚上會花多少錢」。
// 小店、事件、金額都是我們編的例子，金額是示意，畫面上有註明；不放任何真的程式碼或網址。
// 這裡沒有「AI 做錯」的情節：藏程式碼的留言是 AI 照要求寫進訂單，出事的是接手的訂單系統。
// 改內容時，unit.md 裡 <ac-widget> 的替代內容要一起改。

const BASE = 500; // 正常顧客一週的花費（示意）
const CAP = 3000; // 每月支出上限／預算通知的金額（示意）

const GATES = [
  { id: 'user', node: '使用者', q: '誰能問、能問多少？', opts: [
    { id: 'limit', label: '每人每天最多問 30 次' },
    { id: 'login', label: '只要登入就能問，不限次數' },
    { id: 'none', label: '不裝：誰都能問，不限次數' },
  ] },
  { id: 'ai', node: 'AI', q: 'AI 收到問題時，先看什麼？', opts: [
    { id: 'topic', label: '先判斷是不是本店相關的問題，不是就婉拒' },
    { id: 'none', label: '不裝：問什麼都回答' },
  ] },
  { id: 'out', node: '網頁與訂單系統', q: 'AI 的回答要放上網頁、寫進訂單時？', opts: [
    { id: 'check', label: '一律當成文字顯示、不直接執行；寫進訂單前先檢查格式' },
    { id: 'none', label: '不裝：AI 寫什麼就放什麼，照單全收' },
  ] },
  { id: 'bill', node: '帳單', q: '花費設什麼？', opts: [
    { id: 'cap', label: '支出上限：每月 3,000 元，到了會停' },
    { id: 'alert', label: '預算通知：每月 3,000 元，到了寄信' },
    { id: 'none', label: '不設' },
  ] },
];

const EVENTS = [
  { id: 'paper', title: '有人拿它寫論文',
    text: '有一位使用者每天請你的客服 AI 幫他寫期末論文，一段接一段，一天問五十多次。' },
  { id: 'note', title: '有人留了一則藏著程式碼的留言',
    text: '一位顧客請 AI 把他的留言寫進訂單備註。留言裡藏了一段會讓網頁跳到別的網站的程式碼。AI 照要求寫進去，到這裡都正常。' },
  { id: 'script', title: '有人用程式一直問',
    text: '有人寫了一支程式，用一個帳號整晚不停地問「這款餅乾還有貨嗎」，一晚 5 萬次；每問一次，你付 0.5 元。' },
];

const fmt = (n) => n.toLocaleString('en-US');
const PASS = ['pass', '通過'];
const SKIP = ['skip', '沒走到'];

// 每件事在四個位置的結果：steps 是 [狀態, 文字] × 4；tone 是整件事的結果；cost 是這件事這一週花的錢（示意）
function outcome(id, p) {
  const viaLogin = p.user === 'login' ? ['pass', '有登入，通過'] : PASS;
  if (id === 'paper') {
    if (p.ai === 'topic') {
      return { steps: [PASS, ['block', '擋下'], SKIP, SKIP], tone: 'ok', head: '擋在「AI」。',
        body: '不是本店的事，AI 婉拒了。婉拒的回答很短，幾乎不花錢。', cost: 0 };
    }
    if (p.user === 'limit') {
      return { steps: [['part', '擋下一部分'], PASS, PASS, ['hit', '多花 300 元']], tone: 'warn', head: '只擋下一部分。',
        body: '每人每天 30 次，他每天都問滿，論文還是寫了一大段。要整個擋下，得在「AI」那一關先判斷是不是本店的事。', cost: 300 };
    }
    return { steps: [viaLogin, PASS, PASS, ['hit', '多花 1,500 元']], tone: 'bad', head: '沒擋下。',
      body: `${p.user === 'login' ? '「只要登入」擋不到他：他本來就登入了。' : ''}你的客服變成他免費的寫作工具，錢算你的。要擋下，得在「AI」那一關先判斷是不是本店的事。`, cost: 1500 };
  }
  if (id === 'note') {
    const s2 = p.ai === 'topic' ? ['pass', '本店的事，通過'] : PASS;
    if (p.out === 'check') {
      return { steps: [PASS, s2, ['block', '擋下'], SKIP], tone: 'ok', head: '擋在「網頁與訂單系統」。',
        body: 'AI 的回答只當成文字顯示，那段程式碼就只是一串字，不會執行；寫進訂單前先檢查格式，不合格式的備註，請顧客重寫。', cost: 0 };
    }
    return { steps: [PASS, s2, ['hit', '出事'], SKIP], tone: 'bad', head: '沒擋下。',
      body: `店員打開這張訂單，網頁就跳到別的網站；訂單存著，每次打開都再跳一次。AI 沒做錯，它照顧客的要求寫；錯在接手的訂單系統照單全收。${p.ai === 'topic' ? '「AI」那一關也擋不到：寫訂單備註本來就是本店的事。' : ''}`, cost: 0 };
  }
  // script
  if (p.user === 'limit') {
    return { steps: [['block', '擋下'], SKIP, SKIP, SKIP], tone: 'ok', head: '擋在「使用者」。',
      body: '同一個帳號問到第 31 次就被擋下，幾乎不花錢（約 15 元，示意）。', cost: 15 };
  }
  const pre = (p.user === 'login' ? '程式用登入的帳號照樣問，「只要登入」擋不到。' : '')
    + (p.ai === 'topic' ? '問的是本店商品，「AI」那一關也擋不到。' : '');
  const s2 = p.ai === 'topic' ? ['pass', '本店的事，通過'] : PASS;
  if (p.bill === 'cap') {
    return { steps: [viaLogin, s2, PASS, ['block', '到上限就停']], tone: 'warn', head: '擋在「帳單」，可是客服也停了。',
      body: `${pre}整個月花到 3,000 元就停，程式停了；可是客服也一起停到月底，正常的顧客也問不到。會停的上限也不是一到就停，可能略超一點。`, cost: null };
  }
  if (p.bill === 'alert') {
    return { steps: [viaLogin, s2, PASS, ['hit', '只寄了信']], tone: 'bad', head: '沒擋下。',
      body: `${pre}花到 3,000 元時寄出預算通知，可是用量照跑。半夜沒人看信，你早上看到才把客服關掉：一晚 25,000 元。`, cost: 25000 };
  }
  return { steps: [viaLogin, s2, PASS, ['hit', '沒有上限']], tone: 'bad', head: '沒擋下。',
    body: `${pre}沒有任何東西會停。你一週後看到信用卡帳單才發現：七個晚上，175,000 元。`, cost: 175000 };
}

// 算三件事的結果與這一週的帳單；有支出上限時，總額停在上限
function simulate(p) {
  const res = EVENTS.map((ev) => outcome(ev.id, p));
  const known = res.reduce((s, r) => s + (r.cost || 0), 0);
  const script = res[2];
  let capped = false;
  if (script.cost === null) {
    script.cost = Math.max(0, CAP - BASE - known);
    capped = true;
  }
  let total = BASE + res.reduce((s, r) => s + r.cost, 0);
  if (p.bill === 'cap' && total > CAP) { total = CAP; capped = true; }
  return { res, total, capped };
}

function worst(p) {
  if (p.bill === 'cap') {
    return ['ok', '最多約 3,000 元，可能再略超一點。',
      `整個月花到 3,000 元就會停，這就是最壞情況的頂。${p.user === 'limit'
        ? '再加上每人每天的上限，一個人也用不光它。'
        : '不過上限一到，客服也停了；再加上每人每天的上限，才不會被一個人用光。'}`];
  }
  const why = p.bill === 'alert' ? '預算通知只寄信，用量照跑。' : '沒有任何上限會停。';
  return ['bad', '說不出來。',
    `${why}${p.user === 'limit'
      ? '這一週，每人上限擋住了那支程式；可是有人開很多帳號一起問，每個帳號都能問 30 次，沒有會停的上限，一晚花多少就沒有頂。'
      : '那支程式一晚就是 25,000 元；再多開幾支，就再多幾倍。'}`];
}

const CSS = `
.mg { display: grid; gap: .85rem; line-height: 1.6; }
.mg p { margin: 0; }
.mg h4 { margin: 0; font-size: 1.02rem; color: var(--ac-fg); }
.mg-made { font-size: .85rem; color: var(--ac-fg-muted); }
.mg-path { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem; margin: 0; padding: 0; list-style: none; font-size: .9rem; }
.mg-path li { display: flex; align-items: center; gap: .35rem; }
.mg-path li + li::before { content: '→'; color: var(--ac-fg-muted); }
.mg-pn { padding: .1rem .6rem; border: 1px solid var(--ac-border-strong); border-radius: 999px; background: var(--ac-bg-elev); }
.mg-pn b { font-weight: 700; }
.mg-pn small { margin-left: .3rem; font-size: .8rem; color: var(--ac-fg-muted); }
.mg-pn[data-on="yes"] { border-color: var(--ac-ok); }
.mg-pn[data-on="no"] { border-style: dashed; }
.mg-line { display: grid; gap: .6rem; margin: 0; padding: 0; list-style: none; }
.mg-st { display: grid; gap: .45rem; margin: 0; padding: .65rem .75rem .75rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.mg-st-head { display: flex; align-items: center; gap: .5rem; }
.mg-num { display: inline-grid; flex: none; place-items: center; width: 1.7rem; height: 1.7rem; border-radius: 50%; background: var(--ac-accent-soft); color: var(--ac-fg); font-size: .88rem; font-weight: 700; }
.mg-node { font-weight: 700; }
.mg-q { font-size: .95rem; }
.mg-opts { display: grid; grid-template-columns: minmax(0, 1fr); gap: .4rem; }
.mg .ac-btn { min-height: 44px; justify-content: center; white-space: normal; text-align: center; }
.mg-opts .ac-btn { justify-content: flex-start; text-align: left; }
.mg-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.mg-go { display: flex; flex-wrap: wrap; align-items: center; gap: .6rem; }
.mg-go[hidden] { display: none; }
.mg-need { font-size: .9rem; color: var(--ac-fg-muted); }
.mg-evs { display: grid; gap: .6rem; margin: 0; padding: 0; list-style: none; }
.mg-evs:empty { display: none; }
.mg-ev { display: grid; gap: .45rem; margin: 0; padding: .65rem .75rem .75rem; border: 1px solid var(--ac-border-strong); border-left: 4px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.mg-ev[data-tone="ok"] { border-left-color: var(--ac-ok); }
.mg-ev[data-tone="warn"] { border-left-color: var(--ac-warn); }
.mg-ev[data-tone="bad"] { border-left-color: var(--ac-danger); }
.mg-steps { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .35rem; margin: 0; padding: 0; list-style: none; }
.mg-steps li { display: grid; margin: 0; padding: .3rem .5rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); font-size: .85rem; line-height: 1.45; }
.mg-steps li span { color: var(--ac-fg-muted); }
.mg-steps li b { font-weight: 700; }
.mg-steps li[data-s="block"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.mg-steps li[data-s="part"] { border-color: var(--ac-warn); background: var(--ac-warn-soft); }
.mg-steps li[data-s="hit"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.mg-steps li[data-s="skip"] { border-style: dashed; }
.mg-steps li[data-s="skip"] b { font-weight: 400; color: var(--ac-fg-muted); }
.mg-cost { font-size: .92rem; font-variant-numeric: tabular-nums; }
.mg-end { display: grid; gap: .5rem; padding: .75rem .85rem; border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.mg-end[hidden] { display: none; }
.mg-end:focus { outline: none; }
.mg-sum { font-variant-numeric: tabular-nums; }
.mg-worst { padding: .5rem .7rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.mg-worst[data-tone="ok"] { border-color: var(--ac-ok); }
.mg-worst[data-tone="bad"] { border-color: var(--ac-danger); }
.mg-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.mg-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.mg-foot .ac-btn { flex: none; }
@container (min-width: 560px) {
  .mg-steps { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
`;

const EMPTY = () => ({ user: null, ai: null, out: null, bill: null });

function valid(v) {
  if (!v || typeof v !== 'object' || !v.picks || typeof v.picks !== 'object') return false;
  const okPick = GATES.every((g) => v.picks[g.id] === null || g.opts.some((o) => o.id === v.picks[g.id]));
  const all = GATES.every((g) => v.picks[g.id]);
  return okPick && Number.isInteger(v.shown) && v.shown >= 0 && v.shown <= EVENTS.length && (v.shown === 0 || all);
}

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('gates', { default: { picks: EMPTY(), shown: 0 }, validate: valid, version: 1 });
  const st = () => store.get();
  const scroll = (x, block = 'nearest') => x.scrollIntoView({ block, behavior: ctx.reducedMotion ? 'auto' : 'smooth' });

  const pathItems = GATES.map((g) => {
    const tag = h('small', {});
    const pill = h('span', { class: 'mg-pn' }, h('b', {}, g.node), tag);
    return { g, pill, tag, li: h('li', {}, pill) };
  });

  const stations = GATES.map((g, gi) => {
    const btns = g.opts.map((o) => h('button', {
      type: 'button', class: 'ac-btn', 'aria-pressed': 'false', onclick: () => choose(g.id, o.id),
    }, o.label));
    const li = h('li', { class: 'mg-st' },
      h('p', { class: 'mg-st-head' }, h('span', { class: 'mg-num', 'aria-hidden': 'true' }, String(gi + 1)), h('span', { class: 'mg-node' }, g.node)),
      h('p', { class: 'mg-q' }, g.q),
      h('div', { class: 'mg-opts', role: 'group', 'aria-label': `${g.node}：${g.q}` }, btns));
    return { g, li, btns };
  });

  const need = h('p', { class: 'mg-need' });
  const playBtn = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: play }, '放三種事件');
  const go = h('div', { class: 'mg-go' }, playBtn, need);
  const evList = h('ol', { class: 'mg-evs', 'aria-live': 'polite' });

  const sumLine = h('p', { class: 'mg-sum' });
  const blockedLine = h('p', {});
  const worstBox = h('div', { class: 'mg-worst' });
  const hintLine = h('p', {});
  const againBtn = h('button', { type: 'button', class: 'ac-btn', onclick: again }, '改設定，再放一次');
  const end = h('section', { class: 'mg-end', tabindex: '-1', hidden: true, 'aria-label': '這一週的結果' },
    h('h4', {}, '這一週的帳單（示意）'), sumLine, blockedLine,
    h('h4', {}, '最壞的情況，一個晚上會花多少錢？'), worstBox,
    h('p', {}, h('strong', {}, '說不出這個數字，就還不能上線。')),
    hintLine, h('div', {}, againBtn));

  const reset = h('button', {
    type: 'button', class: 'ac-btn',
    onclick: () => { store.reset(); render(); stations[0].btns[0].focus({ preventScroll: true }); scroll(el.firstElementChild, 'start'); },
  }, '重來');

  el.append(h('div', { class: 'mg' },
    h('p', {}, '一家小店的 AI 客服上線一週。顧客問的問題交給 AI 回答，AI 的回答會放上網頁、寫進訂單；每回答一次，小店就要付一次錢。',
      h('strong', {}, '在下面四個位置各選一個檢查，再放三件事進來，看哪一道擋得下。')),
    h('p', { class: 'mg-made' }, '這是我們編的例子，金額是示意。'),
    h('ol', { class: 'mg-path', 'aria-label': '這條線：你在每個位置裝了什麼' }, pathItems.map((x) => x.li)),
    h('ol', { class: 'mg-line' }, stations.map((s) => s.li)),
    go, evList, end,
    h('div', { class: 'mg-foot' }, h('small', {}, '小店、三件事和金額都是我們編的例子，金額是示意。'), reset)));

  function choose(gid, oid) {
    const s = st();
    store.set({ picks: { ...s.picks, [gid]: oid }, shown: 0 });
    render();
  }

  function play() {
    const s = st();
    if (!GATES.every((g) => s.picks[g.id]) || s.shown >= EVENTS.length) return;
    store.set({ picks: { ...s.picks }, shown: s.shown + 1 });
    render();
    if (st().shown >= EVENTS.length) {
      end.focus({ preventScroll: true });
      scroll(end, 'start');
    } else {
      scroll(evList.lastElementChild);
    }
  }

  function again() {
    const s = st();
    store.set({ picks: { ...s.picks }, shown: 0 });
    render();
    const first = stations[0];
    const pressed = first.btns.find((b) => b.getAttribute('aria-pressed') === 'true') || first.btns[0];
    pressed.focus({ preventScroll: true });
    scroll(first.li, 'start');
  }

  function card(ev, r, i, picks) {
    let cost;
    if (ev.id === 'note') cost = '這件事沒多花錢，出事的是網頁。';
    else if (ev.id === 'script' && picks.bill === 'cap' && picks.user !== 'limit') cost = `這件事這一週花了 ${fmt(r.cost)} 元（示意），花到整個月的上限為止。`;
    else cost = r.cost === 0 ? '這件事這一週幾乎沒花錢。' : `這件事這一週花了 ${fmt(r.cost)} 元（示意）。`;
    return h('li', { class: 'mg-ev', 'data-tone': r.tone },
      h('h4', {}, `第 ${i + 1} 件：${ev.title}`),
      h('p', {}, ev.text),
      h('ol', { class: 'mg-steps', 'aria-label': '經過四個位置的結果' },
        r.steps.map(([s, label], k) => h('li', { 'data-s': s }, h('span', {}, GATES[k].node), h('b', {}, label)))),
      h('p', {}, h('strong', {}, r.head), r.body),
      h('p', { class: 'mg-cost' }, cost));
  }

  function render() {
    const { picks, shown } = st();
    const missing = GATES.filter((g) => !picks[g.id]).length;

    stations.forEach(({ g, btns }) => {
      btns.forEach((b, i) => b.setAttribute('aria-pressed', String(picks[g.id] === g.opts[i].id)));
    });
    pathItems.forEach(({ g, pill, tag }) => {
      const v = picks[g.id];
      pill.dataset.on = !v ? '' : (v === 'none' ? 'no' : 'yes');
      tag.textContent = !v ? '還沒選' : (v === 'none' ? '沒裝' : '已裝');
    });

    go.hidden = shown >= EVENTS.length;
    playBtn.disabled = missing > 0;
    playBtn.textContent = shown === 0 ? '放三種事件' : `放下一件（第 ${shown + 1} 件）`;
    need.textContent = missing > 0 ? `還有 ${missing} 個位置沒選。` : (shown === 0 ? '三件事會一件一件放進來。' : '');

    if (missing > 0 || shown === 0) {
      evList.replaceChildren();
      end.hidden = true;
      reset.disabled = missing === GATES.length;
      return;
    }
    reset.disabled = false;

    const sim = simulate(picks);
    // 只補上新放進來的那一件，已經顯示的不重畫（螢幕閱讀器只會念新的那一件）
    if (evList.children.length > shown) evList.replaceChildren();
    for (let i = evList.children.length; i < shown; i += 1) evList.append(card(EVENTS[i], sim.res[i], i, picks));

    end.hidden = shown < EVENTS.length;
    if (shown < EVENTS.length) return;
    const blocked = sim.res.filter((r) => r.tone === 'ok').length;
    sumLine.textContent = `正常的顧客 ${fmt(BASE)} 元，加上三件事，這一週一共 ${fmt(sim.total)} 元。${sim.capped ? '帳單到 3,000 元就停了（可能略超一點），客服也從那一晚停到月底。' : ''}`;
    blockedLine.textContent = `三件事裡，整件擋下的有 ${blocked} 件。`;
    const [tone, head, body] = worst(picks);
    worstBox.dataset.tone = tone;
    worstBox.replaceChildren(h('p', {}, h('strong', {}, head), body));
    const best = picks.user === 'limit' && picks.ai === 'topic' && picks.out === 'check' && picks.bill === 'cap';
    hintLine.textContent = best
      ? '四道都裝了：三件事都擋下，最壞的一晚也說得出來。'
      : '想三件都擋下、最壞的一晚也說得出來：每人每天最多 30 次、先判斷是不是本店的事、回答當成文字顯示並檢查格式、每月支出上限到了會停。';
  }

  render();
}
