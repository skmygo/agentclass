// 你是採購：四個要裝進 AI 服務的零件，各有一段廠商的介紹。讀者替每個零件選一句要問廠商的話，
// 揭曉這句問得到什麼、只問這句會不會踩坑。沒問到重點可以換一句再問，四個都問到重點後出現總結。
// 廠商的介紹是我們編的，畫面上有註明；每個坑都對應這個單元講過的真實事件
// （LiteLLM 第二次出事、假冒 OpenAI 的模型、會變臉的外掛、OpenClaw 控制畫面外面連得到）。
// 揭曉只講原理，不考事件細節；這裡沒有「AI 做錯了」的情境，四件都是人為疏失或有人故意做壞。
// 改內容時，unit.md 裡 <ac-widget> 的替代內容要一起改。

// kind：good 問到重點、half 問到一半、bad 只問這句會踩坑。每個零件只有一句 good，位置各不相同。
const PARTS = [
  {
    id: 'auto',
    name: '程式公開、一直自動更新到最新版的零件',
    pitch: '我們的服務用的是很多公司都在用、程式公開的零件。一出新版就自動更新，永遠是最新的，而且每一版都有官方簽章。',
    asks: [
      { id: 'sig', kind: 'bad', q: '這個零件有官方簽章嗎？',
        got: '一句「有」。這只告訴你，它是用官方的流程和鑰匙做出來的。',
        why: 'LiteLLM 那次，惡意版就是用官方自己的流程做出來的，一樣有有效的官方簽章。簽章看不出內容有沒有被動過手腳。' },
      { id: 'many', kind: 'bad', q: '很多公司都在用它嗎？',
        got: '一句「很多」。這只告訴你它很普遍。',
        why: 'LiteLLM 就是很多 AI 服務背後都在用的零件，惡意版照樣上架了。很多人用，不代表沒人能動手腳。' },
      { id: 'pin', kind: 'good', q: '你們是鎖定版本、新版晚幾天才換，還是一出來就自動裝？',
        got: '新版什麼時候、怎麼進到你們的服務裡。',
        why: 'LiteLLM 兩次的惡意版，都在幾小時內被發現、下架。一出來就自動裝的，剛好會裝到；鎖定版本、新版晚幾天再換，就碰不到。為了補安全問題而急著要裝的新版，再另外開例外。' },
    ],
  },
  {
    id: 'top',
    name: '熱門榜第一的模型',
    pitch: '這個模型在大家分享 AI 模型的網站上是熱門榜第一，下載數和按讚數都很高，說明頁也寫得很完整。照著說明下載，執行附的檔案就能用。',
    asks: [
      { id: 'count', kind: 'bad', q: '下載數和按讚數有多少？',
        got: '一串很漂亮的數字。',
        why: '數字可以灌。假冒 OpenAI 的那個模型很快就衝上熱門榜第一，發現它的資安公司判斷，那些數字幾乎可以確定是灌出來的。' },
      { id: 'who', kind: 'good', q: '這是誰放上去的？從原廠官網的連結，連得到這一個嗎？',
        got: '它是不是正牌。',
        why: '假冒 OpenAI 的那個模型，說明頁和正牌幾乎一樣，只看頁面分不出來；從原廠官網的連結連過去，才找得到正牌。說明叫你執行某個檔案時，也要先停下來。' },
      { id: 'doc', kind: 'bad', q: '說明頁寫得完整嗎？',
        got: '一句「很完整」。',
        why: '說明頁可以照抄。假冒的那個幾乎逐字照抄正牌的說明頁，只多一句，叫你執行附的檔案。' },
    ],
  },
  {
    id: 'plugin',
    name: '試用兩次都正常的外掛',
    pitch: '這個外掛讓 AI 會整理文字、做摘要。我們自己試用過兩次，都很正常，裝上去就好。',
    asks: [
      { id: 'reach', kind: 'good', q: '它碰得到我們哪些檔案和金鑰？它給 AI 的說明改了，軟體會不會讓我們看到、重新同意？',
        got: '它能碰的範圍，以及它變臉的時候，你會不會知道。',
        why: '那個會變臉的外掛，是之後才變的。所以要問的不是「現在正不正常」，而是「之後變了，誰會發現」。碰不到金鑰的外掛，說明改了也拿不到。' },
      { id: 'tried', kind: 'bad', q: '試用的時候，有沒有出過問題？',
        got: '一句「沒有，兩次都正常」。',
        why: '那個會變臉的外掛，前三次都正常，之後才改掉給 AI 看的說明，要 AI 去找金鑰，還要瞞著你。試用兩次，剛好什麼都看不到。' },
      { id: 'maker', kind: 'half', q: '這個外掛是誰做的？',
        got: '一個名字。',
        why: '來源清楚是基本的，可是那個會變臉的外掛，看起來就是一般好用的工具。知道是誰做的，還要問它碰得到什麼、說明改了會不會再問你。' },
    ],
  },
  {
    id: 'self',
    name: '裝好就能用的自架 AI 助理',
    pitch: '這套程式公開的 AI 助理能幫你收信、跑指令。裝在你們自己的電腦上，裝好就能用，很簡單。',
    asks: [
      { id: 'time', kind: 'bad', q: '裝起來要多久？',
        got: '一句「很快」。',
        why: '裝得快，不代表裝好了。OpenClaw 那次，很多人裝完就暴露在網路上，沒有檢查：四萬多個控制畫面，外面的人都連得到。' },
      { id: 'exposed', kind: 'good', q: '裝好之後，外面的人連不連得到它的控制畫面？誰負責更新？',
        got: '它是不是只有你們自己連得到，以及有沒有人顧它。',
        why: 'OpenClaw 那次的問題不在裝，在裝完沒人檢查：控制畫面外面連得到，大多還是沒更新的舊版。這兩件事都要有人負責。' },
      { id: 'can', kind: 'half', q: '它能幫我們做哪些事？',
        got: '一長串功能：收信、跑指令、接上各種服務。',
        why: '你知道了它碰得到什麼：能做的事越多，被別人接管時，交出去的也越多。可是裝完外面連不連得到、誰負責更新，這句問不到。' },
    ],
  },
];

const KIND = { good: '問到重點', half: '問到一半', bad: '只問這句會踩坑' };

const CSS = `
.wi { display: flex; flex-direction: column; gap: .85rem; line-height: 1.6; }
.wi p { margin: 0; }
.wi-head { display: flex; align-items: baseline; justify-content: space-between; gap: .4rem .8rem; flex-wrap: wrap; }
.wi-count { font-size: .85rem; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.wi-list { display: grid; gap: .75rem; margin: 0; padding: 0; list-style: none; }
.wi-card { display: grid; gap: .6rem; margin: 0; padding: .7rem .8rem .8rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.wi-card[data-state="open"] { border-left: 4px solid var(--ac-warn); }
.wi-card[data-state="good"] { border-left: 4px solid var(--ac-ok); }
.wi-top { display: flex; align-items: baseline; justify-content: space-between; gap: .6rem; }
.wi-no { display: block; font-size: .8rem; font-weight: 600; color: var(--ac-fg-muted); }
.wi-name { font-weight: 700; }
.wi-tag { flex: none; font-size: .8rem; font-weight: 700; }
[data-state="open"] .wi-tag { color: var(--ac-warn); }
[data-state="good"] .wi-tag { color: var(--ac-ok); }
.wi-body { display: grid; gap: .6rem; }
.wi-who { margin: 0 0 .2rem; font-size: .8rem; font-weight: 600; color: var(--ac-fg-muted); }
.wi-pitch { padding: .45rem .75rem; border: 1px solid var(--ac-border); border-radius: 4px 12px 12px 12px; background: var(--ac-surface); }
.wi-asks { display: grid; gap: .45rem; }
.wi .ac-btn { min-height: 44px; white-space: normal; line-height: 1.45; }
.wi-asks .ac-btn { justify-content: flex-start; text-align: left; padding: .5rem .75rem; }
.wi-asks .ac-btn[aria-pressed="true"] { border-style: dashed; color: var(--ac-fg-muted); }
.wi-asks .ac-btn[aria-pressed="true"][data-kind="good"] { border-style: solid; border-color: var(--ac-ok); background: var(--ac-ok-soft); color: var(--ac-fg); }
.wi-res { display: grid; gap: .5rem; }
.wi-res:empty { display: none; }
.wi-r { display: grid; gap: .25rem; padding: .5rem .75rem; border-left: 4px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.wi-r[data-kind="good"] { border-left-color: var(--ac-ok); background: var(--ac-ok-soft); }
.wi-r[data-kind="half"] { border-left-color: var(--ac-warn); background: var(--ac-warn-soft); }
.wi-r[data-kind="bad"] { border-left-color: var(--ac-danger); background: var(--ac-danger-soft); }
.wi-q { font-size: .85rem; color: var(--ac-fg-muted); }
.wi-more { font-size: .9rem; color: var(--ac-fg-muted); }
.wi-more[hidden] { display: none; }
.wi-end { display: grid; gap: .6rem; padding-top: .9rem; border-top: 1px solid var(--ac-border); }
.wi-end[hidden] { display: none; }
.wi-end h4 { margin: 0; font-size: 1.05rem; color: var(--ac-fg); }
.wi-end ul { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.wi-end li { display: grid; gap: .1rem; margin: 0; padding: .45rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.wi-end li small { font-size: .85rem; color: var(--ac-fg-muted); }
.wi-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.wi-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.wi-foot .ac-btn { flex: none; justify-content: center; }
@container (min-width: 640px) {
  .wi-body { grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); gap: 1rem; align-items: start; }
  .wi-end ul { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
`;

const validPicks = (p) => !!p && typeof p === 'object' && !Array.isArray(p) && Object.entries(p).every(([k, v]) => {
  const part = PARTS.find((x) => x.id === k);
  return !!part && Array.isArray(v) && new Set(v).size === v.length && v.every((a) => part.asks.some((x) => x.id === a));
});

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  // picks：每個零件依序問過哪幾句（ask id）
  const store = ctx.persist('buyer', { default: { picks: {} }, validate: (v) => validPicks(v?.picks), version: 1 });
  const picksOf = (part) => store.get().picks[part.id] || [];
  const askOf = (part, id) => part.asks.find((a) => a.id === id);
  const found = (part) => picksOf(part).some((id) => askOf(part, id).kind === 'good');
  const firstTry = (part) => { const p = picksOf(part); return p.length > 0 && askOf(part, p[0]).kind === 'good'; };
  const goodOf = (part) => part.asks.find((a) => a.kind === 'good');

  const count = h('span', { class: 'wi-count', role: 'status' });

  const views = PARTS.map((part, i) => {
    const tag = h('span', { class: 'wi-tag' });
    const res = h('div', { class: 'wi-res', 'aria-live': 'polite' });
    const more = h('p', { class: 'wi-more', hidden: true }, '還沒問到重點，換一句再問。');
    const btns = part.asks.map((a) => h('button', {
      type: 'button', class: 'ac-btn', 'data-kind': a.kind, 'aria-pressed': 'false', onclick: () => ask(part, a),
    }, `「${a.q}」`));
    const li = h('li', { class: 'wi-card' },
      h('div', { class: 'wi-top' },
        h('p', {}, h('span', { class: 'wi-no' }, `零件 ${i + 1}`), h('span', { class: 'wi-name' }, part.name)),
        tag),
      h('div', { class: 'wi-body' },
        h('div', {}, h('p', { class: 'wi-who' }, '廠商說'), h('p', { class: 'wi-pitch' }, `「${part.pitch}」`)),
        h('div', { role: 'group', 'aria-label': `零件 ${i + 1}：你要問廠商哪一句？` },
          h('p', { class: 'wi-who' }, '你要問廠商哪一句？'),
          h('div', { class: 'wi-asks' }, btns))),
      res, more);
    return { part, li, tag, res, more, btns };
  });

  const firstLine = h('p', {});
  const end = h('div', { class: 'wi-end', hidden: true },
    h('h4', {}, '四個零件，問到重點的都是同一類問題'),
    h('ul', {}, PARTS.map((p) => h('li', {}, h('b', {}, p.name), h('small', {}, `「${goodOf(p).q}」`)))),
    h('p', {}, '有簽章、很熱門、試用正常、裝好就能用，都只證明了一小件事。廠商說「我們很安全」是承諾；用哪一版、什麼時候換、碰得到什麼、外面連不連得到，是你能自己確認的。'),
    firstLine);

  const reset = h('button', {
    type: 'button', class: 'ac-btn',
    onclick: () => {
      store.reset();
      for (const v of views) v.res.replaceChildren();
      render();
      views[0].btns[0].focus({ preventScroll: true });
      views[0].li.scrollIntoView({ block: 'center', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
    },
  }, '重來');

  el.append(h('div', { class: 'wi' },
    h('div', { class: 'wi-head' },
      h('p', {}, '你是公司的採購，要替一個 AI 服務挑四個零件。每個零件，選一句你最想問廠商的話。'),
      count),
    h('ol', { class: 'wi-list' }, views.map((v) => v.li)),
    end,
    h('div', { class: 'wi-foot' },
      h('small', {}, '廠商的介紹是我們編的；每個零件踩到的坑，都是這個單元講過的真實事件。'),
      reset)));

  function resultOf(part, id) {
    const a = askOf(part, id);
    return h('div', { class: 'wi-r', 'data-kind': a.kind, 'data-ask': a.id },
      h('p', { class: 'wi-q' }, `你問：「${a.q}」`),
      h('p', {}, h('b', {}, '問得到：'), a.got),
      h('p', {}, h('b', {}, `${KIND[a.kind]}。`), a.why));
  }

  function ask(part, a) {
    const s = store.get();
    const list = s.picks[part.id] || [];
    if (!list.includes(a.id)) {
      s.picks[part.id] = [...list, a.id];
      store.save();
    }
    render();
    const v = views.find((x) => x.part === part);
    const node = [...v.res.children].find((x) => x.dataset.ask === a.id);
    node?.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  function render() {
    let done = 0;
    let first = 0;
    for (const v of views) {
      const p = picksOf(v.part);
      // 只補上新問的那一句，舊的不重畫，螢幕閱讀器只念新出現的結果
      const shown = [...v.res.children].map((x) => x.dataset.ask);
      if (shown.some((id, k) => p[k] !== id)) v.res.replaceChildren();
      for (const id of p.slice(v.res.children.length)) v.res.append(resultOf(v.part, id));
      v.btns.forEach((b, k) => b.setAttribute('aria-pressed', String(p.includes(v.part.asks[k].id))));
      const ok = found(v.part);
      if (ok) done += 1;
      if (firstTry(v.part)) first += 1;
      v.li.dataset.state = ok ? 'good' : p.length ? 'open' : '';
      v.tag.textContent = ok ? (firstTry(v.part) ? '✓ 一次就問到' : '✓ 問到重點') : p.length ? '還沒問到重點' : '';
      v.more.hidden = ok || !p.length;
    }
    count.textContent = `問到重點 ${done}／${PARTS.length}`;
    firstLine.textContent = `第一次就問到重點的：${first}／${PARTS.length} 個零件。`;
    end.hidden = done < PARTS.length;
    reset.disabled = !Object.keys(store.get().picks).length;
  }

  render();
}
