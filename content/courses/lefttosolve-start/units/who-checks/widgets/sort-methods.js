// 拿證據，不拿保證：五個示意的核對方法。讀者切換「假如總數是對的／錯的」，看自己會看到什麼，
// 再分成「算是證據」或「再說一次」；下方照讀者的分類組出一句「請它換一個方法」。
// 最後在頁面上把兩份示意收據自己加一次，和附的總數比對。
// 收據、總數、方法都是我們寫的示意內容（畫面上有寫明）。第一份（它回的 2,430）是對的；
// 第二份附的總數是我們故意寫錯的不合格示意（畫面上寫明，不說是 AI 算錯），要自己加過才發現。
// 畫面上每一句狀態、提示與回饋都從目前的狀態（看過哪幾種情況、分類、答錯次數、加了哪幾張）算出來。

const TOTAL = 2430;
const RECEIPTS = [
  { id: 'r1', name: '早餐', amount: 85 },
  { id: 'r2', name: '文具', amount: 120 },
  { id: 'r3', name: '車票', amount: 360 },
  { id: 'r4', name: '外套', amount: 1250 },
  { id: 'r5', name: '飲料', amount: 45 },
  { id: 'r6', name: '晚餐', amount: 570 },
];
// 第二份：我們故意放的不合格示意。收據加起來是 1,859，附的總數故意寫成 1,895。
const RECEIPTS_B = [
  { id: 'b1', name: '午餐', amount: 135 },
  { id: 'b2', name: '計程車', amount: 280 },
  { id: 'b3', name: '咖啡', amount: 65 },
  { id: 'b4', name: '書', amount: 420 },
  { id: 'b5', name: '雨傘', amount: 199 },
  { id: 'b6', name: '晚餐', amount: 760 },
];
const LISTS = [
  { id: 'a', label: '第一份', receipts: RECEIPTS, claim: TOTAL, planted: false,
    title: '第一份：上面那 6 張收據，它回「總共 2,430 元」' },
  { id: 'b', label: '第二份', receipts: RECEIPTS_B, claim: 1895, planted: true,
    title: '第二份：另一份 6 張示意收據，最後寫著「總共 1,895 元」' },
];

const METHODS = [
  {
    id: 'calc', kind: 'ev',
    text: '把 6 張收據上的金額，用計算機自己加一次，跟 2,430 比。',
    short: '用計算機自己加一次',
    right: '你加出 2,430，跟它給的一樣。',
    wrong: '你加出來的數字，跟 2,430 不一樣。',
    why: '總數對，你加出 2,430；總數錯，你加出來的數字會不一樣。兩種情況看到的不同，所以算是證據。',
  },
  {
    id: 'lines', kind: 'ev',
    text: '我把每加一筆之後加到多少，依序列出來，你用計算機一行一行核對。',
    short: '一行一行核對加到多少',
    right: '每一行都對得上，最後一行是 2,430。',
    wrong: '有一行對不上，看得出是加到第幾筆開始不一樣。',
    why: '總數錯，一定有一行對不上，連第幾筆都看得出來，就像一步一步核對路線。兩種情況看到的不同，所以算是證據。',
  },
  {
    id: 'again', kind: 'again',
    text: '再問我一次，我會給你一樣的答案。',
    short: '再問它一次',
    right: '它又說一次：「總共 2,430 元。」',
    wrong: '它又說一次：「總共 2,430 元。」',
    why: '它說了會給一樣的答案：總數對或錯，你拿到的都是同一個數字，手上沒有多出可以對照的東西。這只是再說一次。',
  },
  {
    id: 'trust', kind: 'again',
    text: '我是專門算數的，這種加法不會錯。',
    short: '相信它很會算數',
    right: '它說：「這種加法不會錯。」',
    wrong: '它說：「這種加法不會錯。」',
    why: '總數對或錯，這句話都一樣，跟問「你確定嗎」拿到的「我確定」是同一種。這只是再說一次。',
  },
  {
    id: 'fast', kind: 'again',
    text: '看我回答得多快：一下子就算出來，代表很有把握。',
    short: '看它回答得快不快',
    right: '它一下子就回答了。',
    wrong: '它一下子就回答了。',
    why: '總數對或錯，你看到的都是「它很快就回答」。快不快分不出對錯，這只是再說一次。',
  },
];

const PICKS = [
  { id: 'ev', label: '算是證據' },
  { id: 'again', label: '再說一次' },
];
const CASES = [
  { id: 'right', label: '假如總數是對的' },
  { id: 'wrong', label: '假如總數是錯的' },
];

const fmt = (n) => n.toLocaleString('en-US');

const CSS = `
.ev { display: grid; gap: .9rem; }
.ev p { margin: 0; }
.ev-intro { font-size: .92rem; color: var(--ac-fg-muted); }
.ev .ac-btn, .ev .ac-choice__btn { min-height: 44px; }
.ev .ac-choice__btn { white-space: normal; text-align: center; }
.ev-sit { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .6rem .75rem; background: var(--ac-surface); display: grid; gap: .3rem; }
.ev-sit b { font-size: 1.05rem; }
.ev h4 { margin: 0; font-size: 1rem; }
.ev-part { display: grid; gap: .7rem; border-top: 2px solid var(--ac-border-strong); padding-top: .8rem; }
.ev-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .7rem .8rem; display: grid; gap: .65rem; background: var(--ac-bg); }
.ev-quote { border-left: 3px solid var(--ac-accent); padding-left: .6rem; font-size: 1rem; overflow-wrap: anywhere; }
.ev-ask { font-weight: 600; }
.ev-see { border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); padding: .5rem .65rem; min-height: 2.6em; background: var(--ac-surface); }
.ev-see span { color: var(--ac-fg-muted); font-size: .88rem; display: block; }
.ev-hint { font-size: .88rem; color: var(--ac-fg-muted); }
.ev .ac-wnote { margin: 0; }
.ev-bins { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: .5rem; }
.ev-bin { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .5rem .6rem; background: var(--ac-bg); }
.ev-bin b { display: block; font-size: .9rem; }
.ev-bin span { color: var(--ac-fg-muted); font-size: .92rem; }
.ev-score { font-weight: 700; }
.ev-msg { display: grid; gap: .4rem; }
.ev-msg pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font-family: inherit; font-size: .95rem;
  border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .55rem .7rem; background: var(--ac-surface); color: var(--ac-fg); }
.ev-msg .ac-btn { justify-self: start; }
.ev-rc { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .45rem; }
@container (min-width: 560px) { .ev-rc { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.ev-rc .ac-btn { width: 100%; justify-content: space-between; gap: .4rem; white-space: normal; text-align: left; font-variant-numeric: tabular-nums; }
.ev-rc .ac-btn[aria-pressed="true"] { background: var(--ac-ok-soft); border-color: var(--ac-ok); }
.ev-run { font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.ev-tools { display: flex; flex-wrap: wrap; gap: .5rem; }
.ev-now { font-size: .92rem; margin: 0; padding: .35rem .6rem; border-left: 3px solid var(--ac-border-strong); background: var(--ac-surface); }
.ev-list { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .6rem .7rem; display: grid; gap: .5rem; background: var(--ac-bg); }
.ev-list b { font-size: .98rem; }
`;

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [a[i], a[k]] = [a[k], a[i]];
  }
  return a;
}

export function mount(el, ctx) {
  const { h, choiceGroup, note, copyButton } = ctx.lib;
  ctx.css(CSS);

  const ids = new Set(METHODS.map((m) => m.id));
  const validAdded = (a) => a && typeof a === 'object' && LISTS.every((L) => Array.isArray(a[L.id])
    && a[L.id].every((x) => L.receipts.some((r) => r.id === x)));
  const valid = (v) => v && typeof v === 'object'
    && v.seen && typeof v.seen === 'object' && v.pick && typeof v.pick === 'object'
    && v.miss && typeof v.miss === 'object' && validAdded(v.added)
    && Object.entries(v.pick).every(([k, x]) => ids.has(k) && (x === 'ev' || x === 'again'));
  const blank = () => ({ seen: {}, pick: {}, miss: {}, added: { a: [], b: [] } });
  const store = ctx.persist('evidence', { default: blank(), validate: valid, version: 2 });
  const st = JSON.parse(JSON.stringify(store.get()));
  const save = () => store.set(JSON.parse(JSON.stringify(st)));

  const order = shuffle(METHODS);
  const names = Object.fromEntries(order.map((m, i) => [m.id, `方法 ${i + 1}`]));
  const picks = shuffle(PICKS);
  let cur = order[0].id;

  const seenBoth = (id) => Boolean(st.seen[id]?.right && st.seen[id]?.wrong);
  const badge = (m) => (st.pick[m.id] ? (st.pick[m.id] === m.kind ? '✓' : '✗') : null);
  const tabItems = () => order.map((m) => ({ id: m.id, label: names[m.id], badge: badge(m) }));
  const pickLabel = (id) => PICKS.find((p) => p.id === id)?.label;
  const caseLabel = (id) => CASES.find((c) => c.id === id)?.label;

  const intro = h('p', { class: 'ev-intro' },
    '下面的收據、總數和五個核對方法，都是我們為了練習寫的示意內容，不是哪個 AI 真的回過的；其中有幾個方法，還有第二部分的一份收據總數，是我們故意放的不合格示意。');
  const sit = h('div', { class: 'ev-sit' },
    h('p', {}, '你請 AI 把 6 張收據的金額加起來，它回：'),
    h('b', {}, '「總共 2,430 元。」'),
    h('p', {}, '你接著貼上上面那段話，想拿到不靠它也能核對的方法。'));

  // 第一部分：分類五個方法
  const tabs = choiceGroup(tabItems(), {
    label: '選一個方法', value: cur, onChange: (id) => { if (id) { cur = id; renderCard(); } },
  });
  const now = h('p', { class: 'ev-now', 'aria-live': 'polite' });
  const body = h('div', {});
  const bins = h('div', { class: 'ev-bins' });
  const score = h('p', { class: 'ev-score', 'aria-live': 'polite' });
  const msgBox = h('div', { class: 'ev-msg' });
  const part1 = h('div', { class: 'ev-part' },
    h('h4', {}, '一、每個方法問一次：如果總數是錯的，我看到的會不會不一樣？'),
    h('p', { class: 'ev-hint' }, '先切換兩種情況，看看你會看到什麼，再決定這個方法算是證據，還是只是再說一次。'),
    tabs.el, now, body,
    h('h4', {}, '你的分類'), bins, score, msgBox);

  // 第二部分：兩份收據，各自己加一次
  const listUis = LISTS.map((L) => {
    const runLine = h('p', { class: 'ev-run', 'aria-live': 'polite' });
    const result = note({ tone: 'info' });
    const btns = L.receipts.map((r) => {
      const b = h('button', { type: 'button', class: 'ac-btn', 'aria-pressed': 'false', onclick: () => {
        const arr = st.added[L.id];
        const i = arr.indexOf(r.id);
        if (i >= 0) arr.splice(i, 1); else arr.push(r.id);
        save();
        renderAdd();
      } }, h('span', {}, r.name), h('span', {}, `${fmt(r.amount)} 元`));
      b.dataset.rid = r.id;
      return b;
    });
    const box = h('div', { class: 'ev-list' },
      h('b', {}, L.title),
      h('div', { class: 'ev-rc', role: 'group', 'aria-label': `${L.label}的 6 張示意收據` }, ...btns),
      runLine, result);
    return { L, btns, runLine, result, box };
  });
  const addSummary = h('p', { class: 'ev-score', 'aria-live': 'polite' });
  const part2 = h('div', { class: 'ev-part' },
    h('h4', {}, '二、挑一個算是證據的方法，自己做一次'),
    h('p', { class: 'ev-hint' }, '用這裡當計算機：點一張收據，就把它的金額加進去；再點一次拿掉。畫面會列出每加一筆之後加到多少。兩份都自己加一次，跟附的總數比。'),
    ...listUis.map((u) => u.box), addSummary);

  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    Object.assign(st, blank());
    store.reset();
    cur = order[0].id;
    tabs.setItems(tabItems());
    tabs.set(cur);
    renderCard(); renderSummary(); renderAdd();
  } }, '全部重來');

  function paintNow() {
    const m = METHODS.find((x) => x.id === cur);
    const seen = st.seen[m.id] || {};
    const p = st.pick[m.id];
    const doneN = order.filter((x) => st.pick[x.id]).length;
    let what;
    if (p) what = `你分成「${pickLabel(p)}」，${p === m.kind ? '✓ 分對了' : '✗ 還不對'}。`;
    else if (seen.right && seen.wrong) what = '兩種情況都看過了，還沒分類。';
    else if (seen.right || seen.wrong) {
      const had = seen.right ? 'right' : 'wrong';
      what = `看過「${caseLabel(had)}」，還差「${caseLabel(had === 'right' ? 'wrong' : 'right')}」。`;
    } else what = '兩種情況都還沒切換看過。';
    now.textContent = `正在看${names[m.id]}：${what}五個方法分好 ${doneN} 個。`;
  }

  el.append(h('div', { class: 'ev' }, intro, sit, part1, part2, h('div', { class: 'ev-tools' }, reset)));
  renderCard();
  renderSummary();
  renderAdd();

  function renderCard() {
    const m = METHODS.find((x) => x.id === cur);
    const see = h('div', { class: 'ev-see', 'aria-live': 'polite' });
    const seen = (st.seen[m.id] ||= {});
    let shown = seen.wrong && !seen.right ? 'wrong' : (seen.right ? 'right' : null);

    const fb = h('div', {});
    const gateHint = h('p', { class: 'ev-hint' });
    let pickGroup;

    const paintSee = () => {
      if (!shown) {
        see.replaceChildren(h('span', {}, '你會看到什麼？先選一種情況。'));
        return;
      }
      const label = CASES.find((c) => c.id === shown).label;
      see.replaceChildren(h('span', {}, `${label}，你看到：`), h('p', {}, m[shown]));
    };
    const paintFb = () => {
      const p = st.pick[m.id];
      if (!p) { fb.replaceChildren(); return; }
      const ok = p === m.kind;
      const n = note({ tone: ok ? 'ok' : 'warn' });
      if (ok) n.say(`<strong>分對了。</strong>${m.why}`, 'ok');
      else if ((st.miss[m.id] || 0) < 2) {
        n.say(`<strong>你分成「${pickLabel(p)}」，還不對。</strong>提示：把上面「假如總數是對的」「假如總數是錯的」再各切一次，逐字比你看到的東西。兩種情況看到的一樣，就只是再說一次；不一樣，才算是證據。`, 'warn');
      } else n.say(`<strong>你分成「${pickLabel(p)}」，還是不對。</strong>${m.why}`, 'warn');
      fb.replaceChildren(n);
    };
    const paintGate = () => {
      const ready = seenBoth(m.id);
      if (ready) gateHint.textContent = '兩種情況都看過了。你看到的一樣，還是不一樣？';
      else if (seen.right || seen.wrong) {
        const other = seen.right ? 'wrong' : 'right';
        gateHint.textContent = `你看過「${caseLabel(seen.right ? 'right' : 'wrong')}」了，再切到「${caseLabel(other)}」看一次，才能分類。`;
      } else gateHint.textContent = '兩種情況都切換看過，才能分類。';
      pickGroup.setItems(picks.map((p) => ({ ...p, disabled: !ready })));
      pickGroup.set(st.pick[m.id] ?? null);
    };

    const caseGroup = choiceGroup(CASES, {
      label: '切換情況', value: shown, variant: 'seg',
      onChange: (id) => {
        if (!id) return;
        shown = id;
        seen[id] = true;
        save();
        paintSee();
        paintGate();
        paintNow();
      },
    });
    pickGroup = choiceGroup(picks, {
      label: `${names[m.id]}算是證據，還是再說一次`, value: st.pick[m.id] ?? null,
      onChange: (id) => {
        if (!id || !seenBoth(m.id)) return;
        if (id !== m.kind && st.pick[m.id] !== id) st.miss[m.id] = (st.miss[m.id] || 0) + 1;
        st.pick[m.id] = id;
        save();
        paintFb();
        tabs.setItems(tabItems());
        tabs.set(cur);
        renderSummary();
        paintNow();
      },
    });

    body.replaceChildren(h('div', { class: 'ev-card' },
      h('p', {}, `${names[m.id]}（示意）：`),
      h('p', { class: 'ev-quote' }, `「${m.text}」`),
      caseGroup.el, see,
      h('p', { class: 'ev-ask' }, '這個方法算是證據，還是再說一次？'),
      gateHint, pickGroup.el, fb));
    paintSee();
    paintGate();
    paintFb();
    paintNow();
  }

  function renderSummary() {
    const evList = order.filter((m) => st.pick[m.id] === 'ev');
    const agList = order.filter((m) => st.pick[m.id] === 'again');
    const list = (arr) => (arr.length ? arr.map((m) => names[m.id]).join('、') : '（還沒有）');
    bins.replaceChildren(
      h('div', { class: 'ev-bin' }, h('b', {}, '算是證據：留著用'), h('span', {}, list(evList))),
      h('div', { class: 'ev-bin' }, h('b', {}, '再說一次：請它換一個'), h('span', {}, list(agList))));

    const done = order.filter((m) => st.pick[m.id]);
    const right = done.filter((m) => st.pick[m.id] === m.kind).length;
    score.textContent = done.length === 0
      ? '還沒分任何一個。'
      : done.length < order.length
        ? `分好 ${done.length} 個，分對 ${right} 個。`
        : right === order.length
          ? '五個都分對了：兩個算是證據，三個只是再說一次。'
          : `五個都分好了，分對 ${right} 個。標 ✗ 的 ${order.length - right} 個再點開，切換兩種情況看一次。`;

    if (!agList.length) {
      msgBox.replaceChildren(h('p', { class: 'ev-hint' }, '放進「再說一次」的方法，這裡會組出一段請它換方法的話，可以複製。'));
      return;
    }
    const text = [
      '你給的方法裡，下面這幾個，就算你的回答錯了，我看到的也一樣：',
      ...agList.map((m) => `- ${m.short}`),
      '請換成別的方法，一樣寫清楚看到什麼代表對、看到什麼代表錯。',
    ].join('\n');
    const bad = agList.filter((m) => m.kind !== 'again').length;
    msgBox.replaceChildren(
      h('p', { class: 'ev-hint' }, bad
        ? `照你的分類組出來的話。裡面有 ${bad} 個是分錯的（標 ✗），先改過再複製：`
        : '照你的分類組出來的話：'),
      h('pre', {}, text),
      copyButton(() => text, { label: '複製這段話', text: true }));
  }

  function renderAdd() {
    const done = [];
    listUis.forEach(({ L, btns, runLine, result }) => {
      const picked = st.added[L.id];
      const inOrder = picked.map((id) => L.receipts.find((r) => r.id === id));
      btns.forEach((b) => b.setAttribute('aria-pressed', String(picked.includes(b.dataset.rid))));
      let sum = 0;
      const steps = inOrder.map((r) => fmt((sum += r.amount)));
      runLine.textContent = inOrder.length
        ? `每加一筆之後加到：${steps.join(' → ')}`
        : '還沒加任何一張。';
      const left = L.receipts.length - inOrder.length;
      const claim = fmt(L.claim);
      const who = L.planted ? '附的' : '它給的';
      if (left > 0) {
        result.say(inOrder.length
          ? `你加到 <strong>${fmt(sum)} 元</strong>，還有 ${left} 張沒加。6 張都加完，才能跟${who} ${claim} 比。`
          : `6 張都加完，才能跟${who} ${claim} 比。`, 'info');
        return;
      }
      done.push({ L, same: sum === L.claim, sum });
      if (sum === L.claim) {
        result.say(L.planted
          ? `<strong>你加出 ${fmt(sum)} 元，跟附的一樣。</strong>這是你自己看到的結果。`
          : `<strong>你加出 ${fmt(sum)} 元，跟它給的一樣。</strong>這是你自己看到的結果，不是它又說一句「我確定」。如果不一樣，先自己再加一次；還是不一樣，就把兩個數字貼回去問它。`, 'ok');
      } else {
        const diff = fmt(Math.abs(sum - L.claim));
        result.say(`<strong>你加出 ${fmt(sum)} 元，跟${who} ${claim} 不一樣，差 ${diff} 元。</strong>`
          + (L.planted ? '這份是我們故意放的不合格示意：總數是我們故意寫錯的，不是哪個 AI 算錯。只看附的總數看不出來，自己加過才知道。' : '')
          + '真的碰到不一樣時，先自己再加一次；還是不一樣，就把兩個數字貼回去，請給你總數的人或 AI 說明。', 'warn');
      }
    });
    if (!done.length) {
      addSummary.textContent = '兩份都還沒加完。';
    } else if (done.length < LISTS.length) {
      const d = done[0];
      const rest = LISTS.find((L) => L !== d.L);
      addSummary.textContent = `${d.L.label}加完了，${d.same ? '跟附的總數一樣' : `跟附的總數不一樣（差 ${fmt(Math.abs(d.sum - d.L.claim))} 元）`}；${rest.label}還沒加完。`;
    } else {
      addSummary.textContent = `兩份都加完了：${done.map((d) => `${d.L.label}${d.same ? '一樣' : `不一樣（差 ${fmt(Math.abs(d.sum - d.L.claim))} 元）`}`).join('，')}。`;
    }
  }
}
