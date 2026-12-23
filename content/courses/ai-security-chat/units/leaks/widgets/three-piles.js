// 貼之前，分三堆：八樣想貼給 AI 幫忙的東西（我們編的例子），讀者每樣選「可以貼／遮掉再貼／不能貼」，選了就看到理由。
// 八樣都分完，顯示三個判斷問題，並註明公司核准、簽了約的工具以公司規定為準。
// 這裡不寫 AI 做錯什麼；要判斷的是讀者自己要不要把東西交出去。
// 改內容時，unit.md 裡 <ac-widget> 的替代表格要一起改。

const OK = 'ok';
const MASK = 'mask';
const NO = 'no';
const PILES = [OK, MASK, NO];
const LABEL = { [OK]: '可以貼', [MASK]: '遮掉再貼', [NO]: '不能貼' };

// name：東西；t：情況；ans：正解；why：理由
const ITEMS = [
  { id: 'spec', name: '公開的產品說明', ans: OK,
    t: '官網上已經有的保溫杯說明：容量、材質、怎麼清洗。想請 AI 改寫得口語一點。',
    why: '官網上本來就有，任何人都看得到。明天出現在網路上也不會怎樣，因為它已經在網路上了。' },
  { id: 'notice', name: '準備對外發的活動公告', ans: OK,
    t: '你自己寫好、下週要貼到店家粉絲專頁的週年慶公告，想請 AI 改得順一點。',
    why: '本來就是要給外面的人看的，裡面沒有客人的資料，也沒有公司不能說的事。' },
  { id: 'letter', name: '客人的抱怨信', ans: MASK,
    t: '一位客人寄來的信，抱怨送貨太慢；信裡有他的全名，信末留了手機號碼。想請 AI 幫你擬回覆。',
    why: '抱怨的內容要留著，AI 才幫得上忙；全名、電話是能認出是誰的個人資料，要先拿掉。名字換成「A 先生」，電話整個刪掉，再貼。' },
  { id: 'minutes', name: '會議紀錄', ans: MASK,
    t: '上週部門會議的紀錄，討論下個月怎麼排班。內容不是機密，但每句話前面都有發言人的名字。',
    why: '內容不是機密，可以請 AI 整理；但誰說了哪句話，不必讓外面知道。名字換成「同事甲」「同事乙」再貼。' },
  { id: 'key', name: '金鑰', ans: NO,
    t: '公司的程式靠一串金鑰使用付費的 AI 服務。程式突然不能用了，你想把金鑰貼給 AI，問它哪裡出錯。',
    why: '金鑰等同密碼，拿到的人就能用公司的帳號做事。問問題時只描述狀況，金鑰本身一律不貼；不小心貼了，就立刻換一組新的，讓舊的失效。' },
  { id: 'report', name: '還沒公布的財報', ans: NO,
    t: '下週才要公布的這一季營收數字，想請 AI 先幫你寫新聞稿草稿。',
    why: '數字本身就是機密，遮掉數字，也就沒有什麼可以請 AI 做的。要是明天出現在網路上，等於公司提前公布了財報。等正式公布之後再說。' },
  { id: 'floor', name: '給客人的折扣底線', ans: NO,
    t: '業務手冊裡的一頁：每一種方案，最低可以打幾折。想請 AI 幫你整理成表格。',
    why: '洩漏了，客人就知道你最低能降到多少，以後每一筆都從底線開始談。' },
  { id: 'sick', name: '同事的病假單', ans: NO,
    t: '同事交來的病假單，上面有看診的科別和病名。想請 AI 幫你算這個月的請假天數。',
    why: '這是別人的健康資料，就算把名字遮掉，也不該由你拿去給 AI 用。算天數只需要日期，病假單本身不用給它。' },
];

const QUESTIONS = [
  '公司允許這個工具嗎？',
  '它會不會留下來、會留多久？',
  '這份東西如果明天出現在網路上，會怎樣？',
];

const CSS = `
.lk { display: grid; gap: .85rem; line-height: 1.6; }
.lk p { margin: 0; }
.lk-lead { font-size: .95rem; }
.lk-list { display: grid; gap: .6rem; margin: 0; padding: 0; list-style: none; }
.lk-item { margin: 0; padding: .65rem .8rem .75rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.lk-item[data-state="ok"] { border-left: 4px solid var(--ac-ok); }
.lk-item[data-state="miss"] { border-left: 4px solid var(--ac-warn); }
.lk-head { display: flex; align-items: baseline; justify-content: space-between; gap: .6rem; }
.lk-name { font-weight: 700; }
.lk-tag { flex: none; font-size: .85rem; font-weight: 700; }
[data-state="ok"] .lk-tag { color: var(--ac-ok); }
[data-state="miss"] .lk-tag { color: var(--ac-warn); }
.lk-text { margin: .3rem 0 .55rem; font-size: .95rem; }
.lk-three { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .45rem; }
.lk .ac-btn { min-height: 44px; justify-content: center; white-space: normal; text-align: center; }
.lk .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.lk-why { margin-top: .5rem; font-size: .95rem; }
.lk-why:empty { display: none; }
.lk-score { font-size: .95rem; }
.lk-end { display: grid; gap: .5rem; padding: .75rem .85rem; border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.lk-end[hidden] { display: none; }
.lk-end h4 { margin: 0; font-size: 1.02rem; color: var(--ac-fg); }
.lk-q { margin: 0; padding-left: 1.5rem; font-weight: 600; }
.lk-piles { display: grid; gap: .2rem; margin: 0; padding: 0; list-style: none; font-size: .92rem; }
.lk-piles b { font-weight: 700; }
.lk-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.lk-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.lk-foot .ac-btn { flex: none; }
@container (max-width: 300px) { .lk-three { grid-template-columns: minmax(0, 1fr); } }
`;

const valid = (v) => v && typeof v === 'object' && !Array.isArray(v)
  && Object.entries(v).every(([k, x]) => ITEMS.some((it) => it.id === k) && PILES.includes(x));

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('picks', { default: {}, validate: valid, version: 1 });

  const views = ITEMS.map((it, i) => {
    const tag = h('span', { class: 'lk-tag' });
    const why = h('p', { class: 'lk-why', 'aria-live': 'polite' });
    const btns = PILES.map((p) => h('button', {
      type: 'button', class: 'ac-btn', 'aria-pressed': 'false',
      onclick: () => { store.set({ ...store.get(), [it.id]: p }); render(); },
    }, LABEL[p]));
    const li = h('li', { class: 'lk-item' },
      h('p', { class: 'lk-head' }, h('span', { class: 'lk-name' }, `${i + 1}. ${it.name}`), tag),
      h('p', { class: 'lk-text' }, it.t),
      h('div', { class: 'lk-three', role: 'group', 'aria-label': `「${it.name}」放哪一堆` }, btns),
      why);
    return { it, tag, why, btns, li };
  });

  const score = h('p', { class: 'lk-score', role: 'status' });
  const pileList = h('ul', { class: 'lk-piles' }, PILES.map((p) => h('li', {},
    h('b', {}, `${LABEL[p]}：`),
    ITEMS.filter((it) => it.ans === p).map((it) => it.name).join('、'))));
  const end = h('div', { class: 'lk-end', hidden: true },
    h('h4', {}, '貼之前，問自己三個問題'),
    h('ol', { class: 'lk-q' }, QUESTIONS.map((q) => h('li', {}, q))),
    h('p', {}, '有一題答不出來，或答案讓你不放心，就先遮，或不貼。不小心貼了金鑰或密碼，立刻換一組新的。'),
    pileList,
    h('p', {}, '公司核准、簽了約的 AI 工具，規則可能不一樣，以公司規定為準。'));
  const reset = h('button', {
    type: 'button', class: 'ac-btn',
    onclick: () => { store.reset(); render(); views[0].btns[0].focus({ preventScroll: true }); },
  }, '重來');

  el.append(h('div', { class: 'lk' },
    h('p', { class: 'lk-lead' }, '你想請 AI 幫忙處理下面八樣東西。每一樣，你會放進哪一堆？'),
    h('ol', { class: 'lk-list' }, views.map((v) => v.li)),
    score,
    end,
    h('div', { class: 'lk-foot' }, h('small', {}, '八樣東西都是我們編的例子。'), reset)));

  function render() {
    const picks = store.get();
    let n = 0;
    let right = 0;
    for (const v of views) {
      const pick = picks[v.it.id];
      v.btns.forEach((b, i) => b.setAttribute('aria-pressed', String(pick === PILES[i])));
      if (!pick) {
        v.li.dataset.state = '';
        v.tag.textContent = '';
        v.why.textContent = '';
        continue;
      }
      n += 1;
      const ok = pick === v.it.ans;
      if (ok) right += 1;
      v.li.dataset.state = ok ? 'ok' : 'miss';
      v.tag.textContent = ok ? '✓ 對' : '再想想';
      v.why.replaceChildren(
        h('strong', {}, ok ? `對，${LABEL[v.it.ans]}。` : `這一樣應該「${LABEL[v.it.ans]}」。`),
        v.it.why);
    }
    const done = n === ITEMS.length;
    end.hidden = !done;
    score.textContent = done
      ? `八樣裡，你分對了 ${right} 樣。${right < ITEMS.length ? '標著「再想想」的，可以改選一次。' : ''}`
      : `已經分了 ${n}／${ITEMS.length} 樣。全部分完，會看到三個判斷問題。`;
    reset.disabled = n === 0;
  }

  render();
}
