// 把每句話放進對的籃子：一段交代切成八句，讀者一句一句判斷是目標、流程、驗收，還是其實不需要。
// 放錯會說明為什麼，可以再試；全部放完後，把剩下的句子組成一段可以複製的願望。
// 情境資料在 unit.md 的內嵌 JSON：
// { "scenarios": [{ "id", "label", "intro", "lesson", "scale": "尺度（八句裡沒有，最後補進願望，選填）", "keep": "界線（同上）",
//     "cards": [{ "t": "句子", "a": "goal|flow|done|none", "why": "放對時的說明", "no": { "goal": "放錯到這一籃時的說明（選填）" } }] }] }
// 放錯時，卡片沒有寫 no 就用下面 NO 的通用說明。

const BASKETS = [
  { id: 'goal', name: '目標', sub: '最後要得到的結果' },
  { id: 'flow', name: '流程', sub: '要做的動作' },
  { id: 'done', name: '驗收', sub: '看到什麼才算好了' },
  { id: 'none', name: '其實不需要', sub: '拿掉也沒差' },
];
const NAME = Object.fromEntries(BASKETS.map((b) => [b.id, b.name]));

// NO[正確的籃子][讀者選的籃子]
const NO = {
  goal: {
    flow: '這句沒有叫它做哪個動作，說的是最後的結果。',
    done: '很接近。「驗收」是拿來檢查的小地方，這句說的是你為什麼要做整件事。',
    none: '這句拿掉，AI 就不知道你到底要什麼了。',
  },
  flow: {
    goal: '做完這一步，事情就成了嗎？還沒有。它只是路上的一步。',
    done: '這是一個動作。「驗收」是動作做完以後，你看得到的結果。',
    none: '這句不是廢話，它在說要怎麼做。',
  },
  done: {
    goal: '很接近。不過它是用來檢查「真的好了沒」的證據，不是你做這件事的原因。',
    flow: '這句沒有叫它做哪個動作，說的是做完之後會看到什麼。',
    none: '這句拿掉，就沒辦法檢查它做好了沒。',
  },
  none: {
    goal: '這句沒有說你要什麼結果。',
    flow: '這句沒有叫它做任何事。',
    done: '這句沒辦法拿來檢查成果。',
  },
};

const MODES = [
  { id: 'free', label: '讓它自己想辦法', when: '你只在乎結果，怎麼做都可以。' },
  { id: 'ref', label: '當參考', when: '你有習慣的做法，有更好的也可以換。' },
  { id: 'strict', label: '一定要照做', when: '有規定、做了就回不去，或就是要那個格式的時候用。' },
];

const CSS = `
.gs { display: grid; gap: .75rem; }
.gs .ac-choice__btn { min-height: 44px; }
.gs-intro { margin: 0; }
.gs-cols { display: grid; gap: .8rem; }
@container (min-width: 640px) { .gs-cols { grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); align-items: start; gap: 1.1rem; } }
.gs-kicker { margin: 0 0 .3rem; font-size: .85rem; color: var(--ac-fg-muted); }
.gs-list { margin: 0; padding: 0; list-style: none; border: 1px solid var(--ac-border); border-radius: var(--ac-radius); overflow: hidden; background: var(--ac-surface); }
.gs-list li { margin: 0; }
.gs-list li + li { border-top: 1px solid var(--ac-border); }
.gs-row { display: flex; align-items: center; gap: .5rem; width: 100%; min-height: 44px; padding: .4rem .65rem; border: 0; border-left: 4px solid transparent;
  background: transparent; color: var(--ac-fg); font: inherit; font-size: .95rem; line-height: 1.5; text-align: left; cursor: pointer; }
.gs-row:hover { background: var(--ac-surface-2); }
.gs-row:focus-visible { outline: 2px solid var(--ac-accent); outline-offset: -2px; }
.gs-row[aria-current="true"] { background: var(--ac-accent-soft); border-left-color: var(--ac-accent); font-weight: 600; }
.gs-row__t { flex: 1; min-width: 0; }
.gs-tag { flex: none; font-size: .78rem; font-weight: 600; line-height: 1.3; padding: .15rem .5rem; border-radius: 999px; border: 1px solid var(--gs-c); color: var(--gs-c); background: var(--ac-bg-elev); }
.gs-tag[data-b="goal"] { --gs-c: var(--ac-cat-2); }
.gs-tag[data-b="flow"] { --gs-c: var(--ac-cat-3); }
.gs-tag[data-b="done"] { --gs-c: var(--ac-cat-6); }
.gs-tag[data-b="none"] { --gs-c: var(--ac-fg-muted); }
.gs-tag.is-todo { --gs-c: var(--ac-border-strong); color: var(--ac-fg-muted); border-style: dashed; font-weight: 400; }
.gs-row.is-none .gs-row__t { color: var(--ac-fg-muted); text-decoration: line-through; }
.gs-q, .gs-fb, .gs-end h4 { scroll-margin: 5rem 0 1rem; }
.gs-q { margin: 0 0 .55rem; font-size: 1.05rem; font-weight: 700; line-height: 1.55; }
.gs-baskets { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem; }
.gs-b { display: grid; gap: .1rem; align-content: center; min-height: 60px; padding: .45rem .6rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; line-height: 1.35; text-align: left; cursor: pointer; }
.gs-b strong { font-size: 1rem; }
.gs-b span { font-size: .82rem; color: var(--ac-fg-muted); }
@media (hover: hover) { .gs-b:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); } }
.gs-b:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); border-color: var(--ac-accent); }
.gs-b[aria-disabled="true"] { opacity: .55; cursor: not-allowed; border-style: dashed; background: transparent; }
.gs-b[aria-disabled="true"] strong { text-decoration: line-through; }
.gs-fb { min-height: 4.6rem; margin: .55rem 0 .7rem; }
.gs-fb.is-end { min-height: 0; }
.gs-fb .ac-wnote { margin: 0; }
.gs-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.gs-count { font-size: .9rem; color: var(--ac-fg-muted); }
.gs .ac-btn { min-height: 44px; }
.gs-end h4 { margin: 0 0 .35rem; font-size: 1.05rem; color: var(--ac-fg); }
.gs-end p { margin: 0 0 .6rem; }
.gs-end__q { font-weight: 600; }
.gs-wish { margin: .6rem 0; padding: .65rem .8rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg);
  color: var(--ac-fg); font: inherit; font-size: .95rem; line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; }
.gs-end .gs-when { margin: .4rem 0 .6rem; font-size: .9rem; color: var(--ac-fg-muted); }
.gs-keep { display: block; margin: .15rem -.35rem; padding: .05rem .35rem; border-left: 3px solid var(--ac-accent); background: var(--ac-accent-soft); }
.gs-acts { display: flex; flex-wrap: wrap; gap: .5rem; }
.gs-end:focus, .gs-end h4:focus { outline: none; }
`;

const quoted = (t) => '「' + t.replace(/。$/, '') + '」';

export function mount(el, ctx) {
  const { h, choiceGroup, note, copyText, escapeHtml } = ctx.lib;
  ctx.css(CSS);
  const list = ctx.data?.scenarios || [];
  if (!list.length) throw new Error('分類互動沒有資料（內嵌 JSON 的 scenarios）');

  // 存檔：每個情境放好的句子（placed）、第一次就放錯的句子（miss）、流程要怎麼交代（mode）
  const sig = list.map((s) => `${s.id}:${s.cards.map((c) => c.a[0]).join('')}`).join('|');
  const fresh = () => ({ placed: [], miss: [], mode: 'free' });
  const store = ctx.persist('sort', {
    default: { sig, cur: list[0].id, s: {} },
    validate: (v) => v?.sig === sig && list.some((x) => x.id === v.cur) && typeof v.s === 'object',
  });
  const scen = () => list.find((x) => x.id === store.get().cur);
  const prog = (id = store.get().cur) => {
    const st = store.get();
    if (!st.s[id]) st.s[id] = fresh();
    return st.s[id];
  };
  const isDone = (s) => prog(s.id).placed.length === s.cards.length;

  let cur = 0;                 // 正在問的是第幾句
  let wrong = new Set();       // 這一句已經試錯的籃子

  const pick = choiceGroup(items(), { label: '選一個情境', value: store.get().cur, onChange: (id) => { store.get().cur = id; store.save(); open(); } });
  const intro = h('p', { class: 'gs-intro' });
  const rows = h('ol', { class: 'gs-list', 'aria-label': '這段交代的每一句' });
  const q = h('p', { class: 'gs-q', 'aria-live': 'polite' });
  const btns = BASKETS.map((b) => h('button', { type: 'button', class: 'gs-b', onclick: () => choose(b.id) }, h('strong', {}, b.name), h('span', {}, b.sub)));
  const fb = note({ tone: 'info' });
  const ask = h('div', { class: 'gs-ask' },
    h('p', { class: 'gs-kicker' }, '這句話是哪一種？按一個。'), q,
    h('div', { class: 'gs-baskets', role: 'group', 'aria-label': '四個籃子' }, btns));
  const fbBox = h('div', { class: 'gs-fb' }, fb);
  const end = h('div', { class: 'gs-end' });
  const count = h('span', { class: 'gs-count' });
  const reset = h('button', { type: 'button', class: 'ac-btn', onclick: () => { store.get().s[store.get().cur] = fresh(); store.save(); open(); btns[0].focus({ preventScroll: true }); } }, '這一段重來');
  el.append(h('div', { class: 'gs' }, pick.el, intro,
    h('div', { class: 'gs-cols' },
      h('div', {}, ask, fbBox, end),
      h('div', {}, h('p', { class: 'gs-kicker' }, '你對 AI 說的整段話'), rows)),
    h('div', { class: 'gs-foot' }, count, reset)));

  function items() {
    return list.map((s) => {
      const n = prog(s.id).placed.length;
      return { id: s.id, label: s.label, badge: n === s.cards.length ? '完成' : n ? `${n}／${s.cards.length}` : null };
    });
  }

  function open() {
    const s = scen();
    intro.textContent = s.intro;
    cur = Math.max(0, s.cards.findIndex((_, i) => !prog().placed.includes(i)));
    wrong = new Set();
    const n = prog().placed.length;
    fb.say(isDone(s) ? '都放好了。點任何一句，可以再看一次說明。' : n ? '接著剛才的進度，繼續放下一句。' : '放錯沒關係，會告訴你為什麼，可以再試。', 'info');
    render();
  }

  function render() {
    const s = scen();
    const p = prog();
    const done = isDone(s);
    rows.replaceChildren(...s.cards.map((c, i) => {
      const ok = p.placed.includes(i);
      const tag = ok ? h('span', { class: 'gs-tag', 'data-b': c.a }, NAME[c.a]) : h('span', { class: 'gs-tag is-todo' }, '還沒放');
      return h('li', {}, h('button', {
        type: 'button', class: `gs-row${ok && c.a === 'none' ? ' is-none' : ''}`, 'aria-current': !done && i === cur ? 'true' : null,
        onclick: () => look(i),
      }, h('span', { class: 'gs-row__t' }, c.t), tag));
    }));
    q.textContent = quoted(s.cards[cur].t);
    btns.forEach((b, i) => {
      if (wrong.has(BASKETS[i].id)) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
    });
    ask.hidden = done;
    end.hidden = !done;
    fbBox.classList.toggle('is-end', done);
    if (done) renderEnd();
    const left = s.cards.length - p.placed.length;
    count.textContent = done ? `${s.cards.length} 句都放好了${s.cards.length > p.miss.length ? `，其中 ${s.cards.length - p.miss.length} 句一次就放對` : ''}。` : `還有 ${left} 句`;
    reset.disabled = !p.placed.length && !p.miss.length;
  }

  // 點清單裡的句子：還沒放的就改問這一句；放好的就再看一次說明
  function look(i) {
    const s = scen();
    const c = s.cards[i];
    if (prog().placed.includes(i)) { fb.say(okText(c), 'ok'); fbBox.scrollIntoView({ block: 'nearest' }); return; }
    cur = i;
    wrong = new Set();
    fb.say('放錯沒關係，會告訴你為什麼，可以再試。', 'info');
    render();
    rows.querySelectorAll('button')[i].focus({ preventScroll: true });
    q.scrollIntoView({ block: 'nearest' });
  }

  const okText = (c) => `${escapeHtml(quoted(c.t))}${c.a === 'none' ? '' : '是'}<strong>${NAME[c.a]}</strong>。${escapeHtml(c.why)}`;

  function choose(b) {
    const s = scen();
    const p = prog();
    const c = s.cards[cur];
    if (wrong.has(b) || p.placed.includes(cur)) return;
    if (b !== c.a) {
      wrong.add(b);
      if (!p.miss.includes(cur)) p.miss.push(cur);
      store.save();
      fb.say(`<strong>不是「${NAME[b]}」。</strong>${escapeHtml(c.no?.[b] || NO[c.a][b])}再選一個。`, 'bad');
      render();
      return;
    }
    p.placed.push(cur);
    store.save();
    fb.say(`<strong>放對了。</strong>${okText(c)}`, 'ok');
    wrong = new Set();
    if (!isDone(s)) {
      const n = s.cards.length;
      do cur = (cur + 1) % n; while (p.placed.includes(cur));
    }
    render();
    pick.setItems(items());
    pick.set(s.id);
    if (isDone(s)) {
      end.querySelector('h4').focus({ preventScroll: true });
      fbBox.scrollIntoView({ block: 'nearest' });
    }
  }

  // 順序和課文的填空卡一樣：目標、尺度、界線（這兩格畫面上標出來）、驗收＋流程怎麼交代
  function wishParts(s, mode) {
    const of = (a) => s.cards.filter((c) => c.a === a).map((c) => c.t);
    const steps = of('flow').map((t) => t.replace(/。$/, ''));
    const tail = {
      free: '做法由你決定。',
      ref: `我平常是這樣做的，給你參考：${steps.join('；')}。\n如果有更好的方法，先告訴我。`,
      strict: `請完全照這些步驟做，不要自己換方法：\n${steps.map((t, i) => `${i + 1}. ${t}。`).join('\n')}\n每做完一步，就告訴我結果。`,
    }[mode];
    return [`目標：${of('goal').join('')}`, s.scale ? `尺度：${s.scale}` : '', `界線：${s.keep}`, `驗收：\n${of('done').map((t) => `・${t}`).join('\n')}\n${tail}`].filter(Boolean);
  }

  function renderEnd() {
    const s = scen();
    const p = prog();
    const nFlow = s.cards.filter((c) => c.a === 'flow').length;
    const nKey = s.cards.filter((c) => c.a === 'goal' || c.a === 'done').length;
    const box = h('div', { class: 'gs-wish', 'aria-live': 'polite' });
    const when = h('p', { class: 'gs-when' });
    const fill = () => {
      const parts = wishParts(s, p.mode);
      const rest = parts.pop();
      box.replaceChildren(parts.shift(), ...parts.map((t) => h('span', { class: 'gs-keep' }, t)), rest);
      when.textContent = MODES.find((m) => m.id === p.mode).when;
    };
    fill();
    const mode = choiceGroup(MODES, { label: '流程要怎麼交代', value: p.mode, onChange: (id) => { p.mode = id; store.save(); fill(); } });
    const copy = h('button', { type: 'button', class: 'ac-btn ac-btn--primary', onclick: async () => {
      const ok = await copyText(wishParts(s, p.mode).join('\n'));
      copy.textContent = ok ? '已複製' : '複製失敗，請手動選取';
      setTimeout(() => { copy.textContent = '複製這段話'; }, 1600);
    } }, '複製這段話');
    const nextS = list.find((x) => !isDone(x));
    end.replaceChildren(
      h('h4', { tabindex: '-1' }, `${s.cards.length} 句裡，只有 ${nKey} 句在說你要什麼`),
      h('p', {}, s.lesson),
      h('p', { class: 'gs-end__q' }, `那 ${nFlow} 句流程，你想怎麼交代？`),
      mode.el, when,
      h('p', {}, s.scale ? '八句裡沒有尺度，也沒有界線。要做到多全、動到什麼你會生氣，都要先講。這裡幫你補上：' : '八句裡沒有一句是界線。它動到什麼，你會生氣？先講。這裡幫你補上：'), box,
      h('div', { class: 'gs-acts' }, copy, nextS ? h('button', { type: 'button', class: 'ac-btn', onclick: () => {
        store.get().cur = nextS.id; store.save(); pick.set(nextS.id); open(); btns[0].focus({ preventScroll: true });
      } }, `再試一段：${nextS.label}`) : null));
  }

  open();
}
