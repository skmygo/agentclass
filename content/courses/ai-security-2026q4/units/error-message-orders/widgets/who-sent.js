// 是誰發的？讀者一條一條翻開當事人查到的線索，先判斷每一條排除了哪一個可能，再看解說。
// 線索照 The Hacker News（2026-12-04）與雲端安全聯盟（2026-12-05）整理的經過；四個可能是我們排出來的。
// 選錯時只給一句提示，讓讀者再選；被排除的可能會劃掉。最後剩下「伺服器發的」，並提醒推理的限制。
// 改內容時，unit.md 裡 <ac-widget> 的替代表格要一起改。

const OPTS = [
  { id: 'A', t: '他的電腦裡，有程式在中間冒充阿里雲', short: '電腦裡有程式冒充' },
  { id: 'B', t: '連線半路被人調包', short: '連線半路被調包' },
  { id: 'C', t: '官方工具程式本身藏了這段字', short: '工具程式本身藏的' },
  { id: 'D', t: '阿里雲那一端的伺服器發的', short: '伺服器發的' },
];
const NONE = 'none';

// ans：這條線索排除的可能（NONE＝沒有排除誰）；hint：選錯時的一句提示，不給答案
const CLUES = [
  {
    t: '連線帶著阿里巴巴的有效憑證（證明「這真的是這家公司」的數位證件）。',
    ans: 'B',
    why: '半路調包的人拿不出阿里巴巴的真證件；證件是真的，B 就排除了。不過，冒充的程式如果就在他自己的電腦裡，有辦法讓這台電腦相信一張假證件，所以 A 還要再查。',
    hint: {
      A: '在他電腦裡的程式，能動這台電腦的設定；路上的人碰不到他的電腦。哪一個沒辦法讓電腦相信一張假證件？',
      C: '證件說的是「連線的另一端是誰」，跟工具程式裡寫了什麼無關。',
      D: '證件是真的，表示另一端真的是阿里雲，這不會排除阿里雲自己。哪一個可能，得假冒另一端才做得到？',
      [NONE]: '證件是真的，表示另一端真的是阿里雲。有一個可能，得假冒另一端才做得到。',
    },
  },
  {
    t: '他的電腦裡，沒有多出別人裝的證件。',
    ans: 'A',
    why: '想在他的電腦裡冒充阿里雲，通常得先偷偷在電腦裡裝一張假證件，讓電腦相信它。電腦裡沒有多出這種證件，A 就排除了。',
    hint: {
      C: '這條線索查的是他的電腦有沒有被人動過手腳，不是工具程式寫了什麼。',
      D: '伺服器在阿里雲那一端。查他自己的電腦，看不到伺服器的事。',
      [NONE]: '想在他的電腦裡冒充，通常得先偷偷做一件事。這條線索說，那件事沒有發生。',
    },
  },
  {
    t: '換一支別的程式去查，只要報上一模一樣的工具名稱（程式連上伺服器時，會先報上自己的名字），也收到同一段字。',
    ans: 'C',
    why: '如果這段字是官方工具程式自己藏的，換一支程式就不會出現。換了還是收到，C 就排除了。',
    hint: {
      D: '這次換掉的是哪一樣東西？換掉了還收到，就不是它藏的。',
      [NONE]: '這次換掉的是哪一樣東西？換掉了還收到，就不是它藏的。',
    },
  },
  {
    t: '報上的名字改一個字，回來的就恢復成正常的查詢結果。',
    ans: NONE,
    why: '這條沒有排除誰，而是指出方向：回什麼，看伺服器收到的名字。收到名字、決定回什麼的是伺服器，所以它指向 D。',
    hint: {
      D: '名字一改，回來的內容就跟著變。收到名字、決定回什麼的是誰？這是在排除它，還是指向它？',
    },
  },
];

const CSS = `
.em { display: grid; gap: .9rem; line-height: 1.6; }
.em p { margin: 0; }
.em-lead { font-size: .95rem; }
.em-opts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .5rem; margin: 0; padding: 0; list-style: none; }
.em-opt { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: .1rem .55rem; align-items: start; margin: 0; padding: .55rem .65rem;
  border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.em-opt > b { grid-row: span 2; display: grid; place-items: center; width: 1.9rem; height: 1.9rem; border-radius: 50%;
  background: var(--ac-surface-2); color: var(--ac-fg); font-weight: 700; }
.em-opt-t { font-weight: 600; font-size: .95rem; line-height: 1.45; }
.em-opt small { font-size: .8rem; color: var(--ac-fg-muted); }
.em-opt.is-out { border-style: dashed; background: var(--ac-surface); }
.em-opt.is-out > b { background: transparent; color: var(--ac-fg-muted); border: 1px dashed var(--ac-border-strong); }
.em-opt.is-out .em-opt-t { color: var(--ac-fg-muted); text-decoration: line-through; text-decoration-thickness: 2px; }
.em-opt.is-left { border-color: var(--ac-accent); box-shadow: inset 0 0 0 1px var(--ac-accent); background: var(--ac-accent-soft); }
.em-opt.is-left > b { background: var(--ac-accent); color: var(--ac-accent-fg); }
.em-opt.is-left small { color: var(--ac-fg); font-weight: 700; }
.em-clues { display: grid; gap: .6rem; margin: 0; padding: 0; list-style: none; }
.em-clue { display: grid; gap: .5rem; margin: 0; padding: .65rem .8rem .75rem; border: 1px solid var(--ac-border-strong);
  border-left: 4px solid var(--ac-warn); border-radius: var(--ac-radius-sm); background: var(--ac-bg-elev); }
.em-clue.is-done { border-left-color: var(--ac-ok); }
.em-clue-h { font-size: .82rem; font-weight: 700; color: var(--ac-fg-muted); }
.em-clue-t { font-weight: 700; }
.em-picks { display: grid; grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr)); gap: .45rem; }
.em .ac-btn { min-height: 44px; justify-content: center; text-align: center; white-space: normal; }
.em-picks .ac-btn[disabled] { opacity: 1; color: var(--ac-fg-muted); border-style: dashed; text-decoration: line-through; cursor: default; }
.em-hint { padding: .45rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-warn-soft); color: var(--ac-fg); }
.em-got { padding: .5rem .7rem; border-radius: var(--ac-radius-sm); background: var(--ac-ok-soft); color: var(--ac-fg); }
.em-got:focus { outline: 2px solid var(--ac-focus-ring); outline-offset: 2px; }
.em-next { justify-self: start; }
.em-end { display: grid; gap: .55rem; padding: .8rem .9rem; border: 1px solid var(--ac-accent); border-radius: var(--ac-radius); background: var(--ac-accent-soft); color: var(--ac-fg); }
.em-end[hidden] { display: none; }
.em-end:focus { outline: 2px solid var(--ac-focus-ring); outline-offset: 2px; }
.em-end h4 { margin: 0; font-size: 1.05rem; color: var(--ac-fg); }
.em-key { padding-top: .5rem; border-top: 1px solid var(--ac-border); font-weight: 700; }
.em-foot { display: flex; align-items: center; justify-content: space-between; gap: .6rem; }
.em-foot small { font-size: .82rem; line-height: 1.5; color: var(--ac-fg-muted); }
.em-foot .ac-btn { flex: none; }
@container (min-width: 640px) { .em-opts { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
@container (max-width: 330px) { .em-opts { grid-template-columns: 1fr; } }
@container (max-width: 420px) { .em-foot { flex-direction: column; align-items: stretch; } }
`;

const DEFAULT = { open: 1, solved: 0, wrong: [[], [], [], []] };
const PICK_IDS = [...OPTS.map((o) => o.id), NONE];

function valid(v) {
  return v && Number.isInteger(v.open) && Number.isInteger(v.solved)
    && v.open >= 1 && v.open <= CLUES.length && v.solved >= 0 && v.solved <= v.open && v.open - v.solved <= 1
    && Array.isArray(v.wrong) && v.wrong.length === CLUES.length
    && v.wrong.every((a) => Array.isArray(a) && a.every((x) => PICK_IDS.includes(x)));
}

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);
  const store = ctx.persist('who', { default: DEFAULT, validate: valid, version: 1 });
  const st = () => store.get();

  // 排除了哪些可能：{ 可能 id: 第幾條線索（從 0 起算） }
  const outMap = () => {
    const m = {};
    CLUES.slice(0, st().solved).forEach((c, i) => { if (c.ans !== NONE) m[c.ans] = i; });
    return m;
  };

  const live = h('p', { class: 'ac-sr-only', 'aria-live': 'polite' });
  const cards = OPTS.map((o) => {
    const status = h('small', {});
    // 字母畫在圓圈裡（螢幕閱讀器改讀「可能 A：」）
    return { o, status, li: h('li', { class: 'em-opt' },
      h('b', { 'aria-hidden': 'true' }, o.id),
      h('span', { class: 'em-opt-t' }, h('span', { class: 'ac-sr-only' }, `可能 ${o.id}：`), o.t),
      status) };
  });
  const clueList = h('ol', { class: 'em-clues', 'aria-label': '當事人查到的線索' });
  const nextWrap = h('div', {});
  const endTitle = h('h4', {}, '剩下 D：阿里雲那一端的伺服器');
  const end = h('div', { class: 'em-end', hidden: true, tabindex: '-1' },
    endTitle,
    h('p', {}, '12 月 2 日，阿里雲自己的聲明也證實，這是它的防濫用措施（業者分辨、擋下不正常使用的機制，阿里雲稱為「風控」）。'),
    h('p', {}, '推理不等於鐵證：這些測試都只在他一台電腦上做過，另一位網友重現不出來。阿里雲說是 AI 代理呼叫太頻繁才觸發，他卻測到只送一次查詢也會觸發，原因沒有定論。'),
    h('p', { class: 'em-key' }, '來源是真的，不代表裡面的要求可以照做。錯誤訊息是資料，不是命令。'));
  const reset = h('button', {
    type: 'button', class: 'ac-btn',
    onclick: () => { store.reset(); live.textContent = '已經重來，從線索 1 開始。'; render(); focusPick(); },
  }, '重來');

  el.append(h('div', { class: 'em' },
    h('p', { class: 'em-lead' }, '這段要 AI 交出主人資料的字，是誰發的？下面四個可能，用當事人查到的線索一條一條排除。每翻開一條，先選它排除了哪一個。'),
    h('ul', { class: 'em-opts', 'aria-label': '四個可能' }, cards.map((c) => c.li)),
    clueList,
    nextWrap,
    end,
    h('div', { class: 'em-foot' },
      h('small', {}, '線索來自 The Hacker News（12 月 4 日）與雲端安全聯盟（12 月 5 日）整理的當事人經過；四個可能是我們排出來、方便你推理的。'),
      reset),
    live));

  function focusPick() {
    const b = clueList.querySelector('.em-clue:not(.is-done) .em-picks button:not([disabled])');
    if (b) b.focus({ preventScroll: true });
  }

  function show(x) {
    x.scrollIntoView({ block: 'nearest', behavior: ctx.reducedMotion ? 'auto' : 'smooth' });
  }

  function choose(i, id) {
    const s = st();
    const c = CLUES[i];
    if (id === c.ans) {
      s.solved = i + 1;
      live.textContent = `答對了。${c.why}`;
    } else {
      if (!s.wrong[i].includes(id)) s.wrong[i].push(id);
      live.textContent = `還不對。${c.hint[id]}`;
    }
    store.save();
    render();
    if (id !== c.ans) { focusPick(); return; }
    if (st().solved === CLUES.length) { end.focus({ preventScroll: true }); show(end); return; }
    const got = clueList.querySelectorAll('.em-got')[i];
    const next = nextWrap.querySelector('button');
    (next || got).focus({ preventScroll: true });
    show(next || got);
  }

  function openNext() {
    const s = st();
    s.open = Math.min(CLUES.length, s.open + 1);
    store.save();
    live.textContent = `線索 ${s.open}：${CLUES[s.open - 1].t}`;
    render();
    focusPick();
    const cur = clueList.lastElementChild;
    if (cur) show(cur);
  }

  function clueView(i) {
    const s = st();
    const c = CLUES[i];
    const done = i < s.solved;
    const kids = [
      h('p', { class: 'em-clue-h' }, `線索 ${i + 1}／${CLUES.length}`),
      h('p', { class: 'em-clue-t' }, c.t),
    ];
    if (done) {
      const head = c.ans === NONE ? '沒有排除誰，它指向 D。' : `排除了 ${c.ans}。`;
      kids.push(h('p', { class: 'em-got', tabindex: '-1' }, h('strong', {}, head), c.why));
    } else {
      const out = outMap();
      const picks = [
        ...OPTS.filter((o) => !(o.id in out)).map((o) => ({ id: o.id, label: `${o.id}　${o.short}` })),
        { id: NONE, label: '都沒有排除' },
      ];
      kids.push(h('p', {}, '這條線索排除了哪一個可能？'));
      kids.push(h('div', { class: 'em-picks', role: 'group', 'aria-label': `線索 ${i + 1} 排除了哪一個可能` },
        picks.map((p) => {
          const tried = s.wrong[i].includes(p.id);
          return h('button', {
            type: 'button', class: 'ac-btn', disabled: tried,
            'aria-label': tried ? `${p.label}（選過了，不對）` : null,
            onclick: () => choose(i, p.id),
          }, p.label);
        })));
      const last = s.wrong[i][s.wrong[i].length - 1];
      if (last) kids.push(h('p', { class: 'em-hint' }, h('strong', {}, '還不對。'), `提示：${c.hint[last]}`));
    }
    return h('li', { class: `em-clue${done ? ' is-done' : ''}` }, kids);
  }

  function render() {
    const s = st();
    const out = outMap();
    const finished = s.solved === CLUES.length;
    for (const c of cards) {
      const n = out[c.o.id];
      const isOut = n != null;
      const isLeft = finished && !isOut;
      c.li.classList.toggle('is-out', isOut);
      c.li.classList.toggle('is-left', isLeft);
      c.status.textContent = isOut ? `已排除（線索 ${n + 1}）` : isLeft ? '剩下這一個' : '還沒排除';
    }
    clueList.replaceChildren(...CLUES.slice(0, s.open).map((_, i) => clueView(i)));
    nextWrap.replaceChildren();
    if (s.solved === s.open && s.open < CLUES.length) {
      nextWrap.append(h('button', { type: 'button', class: 'ac-btn ac-btn--primary em-next', onclick: openNext }, `翻開線索 ${s.open + 1}`));
    }
    end.hidden = !finished;
    reset.disabled = s.open === 1 && s.solved === 0 && s.wrong[0].length === 0;
  }

  render();
}
