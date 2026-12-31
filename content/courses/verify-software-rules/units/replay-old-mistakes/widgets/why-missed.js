// 這個錯為什麼漏掉：五個列舉加模擬真的漏掉的舊錯，讀者判斷是四種原因裡的哪一種，揭曉要補什麼。
// 錯誤內容與原因照歷史錯誤的歸類紀錄改寫成白話；五個都已經修好。
// 改內容時，unit.md 裡 <ac-widget> 的替代表格要一起改。

const REASONS = [
  { id: 'scenario', label: '清單裡沒有這種情況' },
  { id: 'outside', label: '假的世界沒有做這個部分' },
  { id: 'judge', label: '跑到了，但沒有規則會喊' },
  { id: 'not_hit', label: '只是沒抽到' },
];
const ITEMS = [
  { id: 'objection', ans: 'scenario', t: '程式問使用者：「要合併上線嗎？」使用者打字說了反對的話，沒有按選項。程式當成他選了第一個：合併上線。', clue: '模擬裡的使用者，沒有一個會在這一題打字反對。', fix: '把「打字反對」加進情境。' },
  { id: 'busy', ans: 'outside', t: 'AI 在等一個很久的測試跑完，看起來沒有動靜，被當成卡住而停掉。', clue: '忙不忙，要讀 AI 的對話紀錄才知道。模擬裡做事的 AI 只交回報，沒有對話紀錄。', fix: '把「看 AI 忙不忙」這一段也做進模擬。' },
  { id: 'redo', ans: 'judge', t: '做完的回報被丟掉，整件事重做一次。最後工單還是完成了。', clue: '模擬不用出意外就跑到了。但工單最後有完成，三條規則都沒有說「不能白做」。', fix: '加一條規則：做完的工作不能白做。' },
  { id: 'nowhere', ans: 'scenario', t: '拆出來的一件工作，指定給一台不存在的機器，於是永遠等下去。', clue: '模擬裡指定機器的時候，寫的都是真的有的機器。', fix: '把「機器名稱寫錯」加進情境。' },
  { id: 'retry', ans: 'not_hit', t: '使用者回答「再驗收一次」，剛好和之前自動重試的記號一樣。程式以為做過了，什麼都沒有開始。', clue: '這個順序在隨機的部分有可能出現，但 2,000 次裡剛好一次都沒有。', fix: '多跑幾次，或把這個順序直接排進情境。' },
];

const CSS = `
.wm { display: grid; gap: .85rem; line-height: 1.6; }
.wm p { margin: 0; }
.wm-list { display: grid; gap: .8rem; margin: 0; padding: 0; list-style: none; }
.wm-item { display: grid; gap: .5rem; margin: 0; padding: .7rem .8rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); background: var(--ac-bg-elev); }
.wm-item[hidden] { display: none; }
.wm-opts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .4rem; }
.wm .ac-btn { min-height: 44px; white-space: normal; text-align: center; justify-content: center; }
.wm-opts .ac-btn[aria-pressed="true"] { border-color: var(--ac-accent); background: var(--ac-accent-soft); color: var(--ac-fg); font-weight: 700; }
.wm-res { display: grid; gap: .25rem; padding: .55rem .75rem; border-left: 4px solid var(--ac-warn); border-radius: var(--ac-radius-sm); background: var(--ac-surface); font-size: .94rem; }
.wm-res[data-state="ok"] { border-left-color: var(--ac-ok); }
.wm-res:empty { display: none; }
.wm-end { padding: .7rem .85rem; border-radius: var(--ac-radius-sm); background: var(--ac-accent-soft); }
.wm-end[hidden] { display: none; }
.wm-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.wm-foot small { font-size: .84rem; color: var(--ac-fg-muted); }
.wm-foot .ac-btn { flex: none; }
@container (max-width: 300px) { .wm-opts { grid-template-columns: 1fr; } }
`;

const okState = (v) => v && typeof v === 'object' && !Array.isArray(v)
  && Object.entries(v).every(([k, x]) => ITEMS.some((it) => it.id === k) && REASONS.some((r) => r.id === x));

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('why', { default: {}, validate: okState, version: 1 });
  const label = (id) => REASONS.find((r) => r.id === id).label;

  const views = ITEMS.map((it, i) => {
    const btns = REASONS.map((r) => ({ r, b: h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.set({ ...store.get(), [it.id]: r.id }); render(); } }, r.label) }));
    const res = h('div', { class: 'wm-res', 'aria-live': 'polite' });
    const li = h('li', { class: 'wm-item' }, h('p', {}, h('strong', {}, `${i + 1}. `), it.t), h('div', { class: 'wm-opts', role: 'group', 'aria-label': `第 ${i + 1} 個錯為什麼漏掉` }, btns.map((x) => x.b)), res);
    return { it, btns, res, li };
  });
  const end = h('p', { class: 'wm-end', role: 'status', hidden: true });
  const count = h('small', {});
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.reset(); render(); } }, '重來');

  el.append(h('div', { class: 'wm' },
    h('p', {}, '這五個錯都真的發生過，也都修好了；列舉和模擬都沒有抓到。', h('strong', {}, '你覺得是哪一種原因？')),
    h('ol', { class: 'wm-list' }, views.map((v) => v.li)), end,
    h('div', { class: 'wm-foot' }, count, reset)));

  function render() {
    const picks = store.get();
    let answered = 0;
    let right = 0;
    views.forEach(({ it, btns, res, li }, i) => {
      li.hidden = i > 0 && ITEMS.slice(0, i).some((x) => !picks[x.id]);
      const pick = picks[it.id];
      btns.forEach(({ r, b }) => b.setAttribute('aria-pressed', String(r.id === pick)));
      if (!pick) { res.removeAttribute('data-state'); res.replaceChildren(); return; }
      answered += 1;
      const ok = pick === it.ans;
      if (ok) right += 1;
      res.dataset.state = ok ? 'ok' : 'miss';
      res.replaceChildren(
        h('p', {}, h('strong', {}, ok ? `✓ 對：${label(it.ans)}。` : `再想想：是「${label(it.ans)}」。`), ` ${it.clue}`),
        h('p', {}, h('strong', {}, '要補的是：'), it.fix));
    });
    count.textContent = `判斷了 ${answered} 個，共 ${ITEMS.length} 個`;
    end.hidden = answered < ITEMS.length;
    end.textContent = `五個裡你判斷對 ${right} 個。只有最後一個，多跑幾次可能有用；前四個不管跑幾次都不會喊，要先補情況、補規則，或把那個部分做進來。`;
    reset.disabled = answered === 0;
  }

  render();
}
