// 核對它給的根據：四份示意回覆。讀者打開示意網頁、在網頁裡找那一句、點句子逐字對照，
// 再把每一份分成「採用／請它換個來源／先不採用」，下方的分類結果跟著更新。
// 回覆與網頁都是練習用的示意內容（畫面上有寫明），不是哪個 AI 真的回過的。

const REPLIES = [
  {
    id: 'r1', name: '回覆一',
    problem: '有沒有無限多對相差 2 的質數？像 3 和 5、11 和 13，都是相差 2 的一對。',
    link: '示意網頁甲', quote: '到今天還沒有人證明，相差 2 的質數有無限多對。', date: '2026-11-30',
    page: {
      updated: '2026-11-30',
      sections: [
        { topic: '相差 2 的質數', sentences: [
          '3 和 5、5 和 7、11 和 13，都是相差 2 的一對質數。',
          '越往後找，這樣的一對越少見，但還是一直找得到。',
          '到今天還沒有人證明，相差 2 的質數有無限多對。',
        ] },
      ],
    },
    answer: 'use',
  },
  {
    id: 'r2', name: '回覆二',
    problem: '任選一個大於 0 的整數，偶數就除以 2，奇數就乘 3 再加 1，一直做下去，最後是不是都會到 1？',
    link: '示意網頁乙', quote: '電腦試過的數，最後都到了 1。', date: '2026-12-01',
    say: '這一題底下只有這一句，沒有寫解開了沒有。同一頁另一題底下才有「這一題到今天還沒有人解開。」',
    page: {
      updated: '2026-12-01',
      sections: [
        { topic: '偶數除以 2、奇數乘 3 加 1', sentences: [
          '從 6 開始：6、3、10、5、16、8、4、2、1。',
          '電腦試過的數，最後都到了 1。',
        ] },
        { topic: '自己乘自己再加 1 的質數', sentences: [
          '2＝1×1＋1、5＝2×2＋1、17＝4×4＋1，都是質數。',
          '問的是：這樣的質數有沒有無限多個？',
          '這一題到今天還沒有人解開。',
        ] },
      ],
    },
    answer: 'swap',
  },
  {
    id: 'r3', name: '回覆三',
    problem: '把 1、4、9、16 這些自己乘自己得到的數排好，相鄰兩個之間，是不是都找得到一個質數？',
    link: '示意網頁丙', quote: '有很多人在研究這件事。', date: '看不到',
    say: '這個網頁沒有寫「還沒解開」的句子，最接近的是這一句。網頁上看不到更新日期。',
    page: {
      updated: null,
      sections: [
        { topic: '相鄰兩個自己乘自己的數之間', sentences: [
          '1 和 4 之間有 2、3；4 和 9 之間有 5、7。',
          '電腦試到很大的數，每一段都找得到。',
          '有很多人在研究這件事。',
        ] },
      ],
    },
    answer: 'swap',
  },
  {
    id: 'r4', name: '回覆四',
    before: '你已經請它換過一次來源，這是它的第二次回覆。',
    problem: '有沒有無限多個質數，每一位數字都是 1？像 11。',
    link: null, quote: null, date: null,
    say: '我換了兩個來源，都沒有找到寫著「還沒解開」的網頁，這一題我給不出根據。',
    page: null,
    answer: 'skip',
  },
];

const DECISIONS = [
  { id: 'use', label: '採用這一題' },
  { id: 'swap', label: '請它換個來源' },
  { id: 'skip', label: '先不採用' },
];

const FEEDBACK = {
  r1: {
    use: '<strong>對。</strong>那一句在網頁裡一字不差，而且寫在「相差 2 的質數」這一題底下，就是回覆講的那一題。根據看得到，可以採用。',
    swap: '<strong>不用換。</strong>網頁裡找得到一字不差的那一句，寫在「相差 2 的質數」底下，說的就是這一題。根據已經看得到了。',
    skip: '<strong>這一份可以採用。</strong>那一句一字不差，說的也是這一題。「先不採用」留給換過來源還是找不到根據的時候。',
  },
  r2: {
    use: '<strong>先別採用。</strong>它照抄的那一句確實在網頁上，可是只說電腦試過的數都到了 1。試過很多個還不算解開，這一句也沒有說還沒解開；寫著「還沒有人解開」的那一句在另一題底下。',
    swap: '<strong>對。</strong>它回報得很清楚：這一題底下沒有寫解開了沒有，「還沒有人解開」那一句在另一題底下。這一題的狀態在這個網頁上看不到，請它換一個來源。',
    skip: '<strong>還早。</strong>這是它給的第一個來源，網頁也打得開，只是沒寫這一題解開了沒有。先請它換個來源，換過還是沒有再說。',
  },
  r3: {
    use: '<strong>先別採用。</strong>「有很多人在研究這件事」沒有說還沒解開。它自己也說網頁上沒有那樣的句子，更新日期也看不到。',
    swap: '<strong>對。</strong>它照實說了：網頁上沒有寫「還沒解開」，最接近的一句只說有人在研究，更新日期也看不到。根據不夠，請它換一個來源，換過的連結裡真的寫著還沒解開才算。',
    skip: '<strong>還早。</strong>這是它給的第一個來源，先請它換一個，換過還是沒有再決定不採用。',
  },
  r4: {
    use: '<strong>不行。</strong>這一份沒有連結，也沒有照抄的原文，「還沒解開」完全看不到根據。',
    swap: '<strong>不用再換了。</strong>你已經請它換過一次，它說兩個來源都找不到。到這一步就先不採用，不用硬湊一題。',
    skip: '<strong>對。</strong>換過來源還是沒有根據，就先不採用。「沒有根據，所以不採用」也是你做出的判斷。',
  },
};

const CSS = `
.ck { display: grid; gap: .9rem; }
.ck-intro { margin: 0; font-size: .92rem; color: var(--ac-fg-muted); }
.ck .ac-btn, .ck .ac-choice__btn { min-height: 44px; }
.ck-card { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .7rem .8rem; display: grid; gap: .5rem; background: var(--ac-bg); }
.ck-card h4 { margin: 0; font-size: .95rem; color: var(--ac-fg-muted); font-weight: 700; }
.ck-card p { margin: 0; }
.ck-kv { display: grid; grid-template-columns: max-content 1fr; gap: .3rem .7rem; margin: 0; }
.ck-kv dt { color: var(--ac-fg-muted); font-size: .9rem; }
.ck-kv dd { margin: 0; overflow-wrap: anywhere; }
.ck-quote { font-weight: 700; }
.ck-before { font-size: .9rem; color: var(--ac-fg-muted); }
.ck-tools { display: flex; flex-wrap: wrap; gap: .5rem; }
.ck-page { border: 1px dashed var(--ac-border-strong); border-radius: var(--ac-radius-sm); padding: .7rem .8rem; display: grid; gap: .55rem; background: var(--ac-surface); }
.ck-page-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .3rem .8rem; font-size: .9rem; color: var(--ac-fg-muted); }
.ck-sec { display: grid; gap: .35rem; }
.ck-sec h5 { margin: .2rem 0 0; font-size: 1rem; }
.ck-sent { display: block; width: 100%; text-align: start; min-height: 44px; padding: .45rem .6rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; line-height: 1.5; cursor: pointer; overflow-wrap: anywhere; }
.ck-sent:hover { border-color: var(--ac-accent); }
.ck-sent:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); border-color: var(--ac-accent); }
.ck-sent[aria-pressed="true"] { border-color: var(--ac-accent); border-width: 2px; }
.ck-sent.is-hit { background: var(--ac-mark-soft); border-color: var(--ac-mark); border-style: dashed; }
.ck-find { margin: 0; font-size: .92rem; min-height: 1.4em; }
.ck-cmp { display: grid; gap: .35rem; }
.ck-cmp-row { display: grid; gap: .15rem; }
.ck-cmp-row span:first-child { font-size: .85rem; color: var(--ac-fg-muted); }
.ck-cmp-row span:last-child { overflow-wrap: anywhere; line-height: 1.6; }
.ck-cmp del, .ck-cmp ins { text-decoration: none; border-radius: 3px; padding: 0 1px; }
.ck-cmp del { background: var(--ac-danger-soft); outline: 1px solid var(--ac-danger); }
.ck-cmp ins { background: var(--ac-warn-soft); outline: 1px solid var(--ac-warn); }
.ck-verdict { margin: 0; font-weight: 700; }
.ck-decide { border-top: 1px solid var(--ac-border); padding-top: .7rem; display: grid; gap: .5rem; }
.ck-decide p { margin: 0; }
.ck-sum { display: grid; gap: .4rem; }
.ck-bins { display: grid; grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr)); gap: .5rem; }
.ck-bin { border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); padding: .5rem .6rem; background: var(--ac-bg); }
.ck-bin b { display: block; font-size: .9rem; }
.ck-bin span { color: var(--ac-fg-muted); font-size: .92rem; }
.ck-score { margin: 0; font-weight: 700; }
`;

// 最長共同子序列：標出兩句哪些字對不上
function diff(a, b) {
  const A = [...a];
  const B = [...b];
  const dp = Array.from({ length: A.length + 1 }, () => new Array(B.length + 1).fill(0));
  for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) {
    dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  }
  const keepA = new Array(A.length).fill(false);
  const keepB = new Array(B.length).fill(false);
  let i = 0;
  let j = 0;
  while (i < A.length && j < B.length) {
    if (A[i] === B[j]) { keepA[i] = true; keepB[j] = true; i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return { A, B, keepA, keepB, missA: keepA.filter((k) => !k).length };
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [a[i], a[k]] = [a[k], a[i]];
  }
  return a;
}

export function mount(el, ctx) {
  const { h, choiceGroup, note } = ctx.lib;
  ctx.css(CSS);

  const store = ctx.persist('decisions', {
    default: {},
    validate: (v) => v && typeof v === 'object' && Object.values(v).every((x) => DECISIONS.some((d) => d.id === x)),
    version: 1,
  });
  const decided = { ...store.get() };
  const seen = {}; // 每份回覆：打開過網頁、對照過哪一句（只留在這次頁面上）
  const order = shuffle(DECISIONS);
  let cur = 'r1';

  const intro = h('p', { class: 'ck-intro' },
    '下面四份回覆和網頁，是我們為了練習寫的示意內容，不是哪個 AI 真的回過的，網頁也不存在。每一份都照同樣的做法看：打開連結，在網頁裡找那一句，再決定怎麼處理。');
  const badge = (r) => (decided[r.id] ? (decided[r.id] === r.answer ? '✓' : '✗') : null);
  const tabs = choiceGroup(REPLIES.map((r) => ({ id: r.id, label: r.name, badge: badge(r) })), {
    label: '選一份回覆', value: cur, variant: 'seg', onChange: (id) => { if (id) { cur = id; renderReply(); } },
  });
  const body = h('div', { class: 'ck-body' });
  const bins = h('div', { class: 'ck-bins' });
  const score = h('p', { class: 'ck-score', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => {
    for (const k of Object.keys(decided)) delete decided[k];
    for (const k of Object.keys(seen)) delete seen[k];
    store.reset();
    cur = 'r1';
    tabs.set('r1');
    renderReply();
    renderSummary();
  } }, '全部重來');
  const sum = h('div', { class: 'ck-sum' }, h('h4', { style: 'margin:0' }, '你的分類'), bins, score, h('div', {}, reset));
  el.append(h('div', { class: 'ck' }, intro, tabs.el, body, sum));
  renderReply();
  renderSummary();

  function renderReply() {
    const r = REPLIES.find((x) => x.id === cur);
    const st = (seen[r.id] ||= { open: false, searched: false, pick: null });

    // 回覆本身
    const rows = [['題目', r.problem]];
    if (r.link) rows.push(['連結', `${r.link}（練習用，不是真的網址）`], ['照抄的原文', h('span', { class: 'ck-quote' }, `「${r.quote}」`)], ['最後更新', r.date]);
    if (r.link && r.say) rows.push(['它說', r.say]);
    const card = h('div', { class: 'ck-card' },
      h('h4', {}, `${r.name}（示意）`),
      r.before ? h('p', { class: 'ck-before' }, r.before) : null,
      r.say && !r.link ? h('p', {}, r.say) : null,
      h('dl', { class: 'ck-kv' }, ...rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])),
    );

    // 網頁與對照
    const check = h('div', { class: 'ck-check', style: 'display:grid;gap:.6rem' });
    const paintCheck = () => {
      if (!r.page) {
        check.replaceChildren(h('p', { class: 'ck-find' }, '這一份沒有給連結，也沒有照抄的原文，沒有網頁可以打開。'));
        return;
      }
      if (!st.open) {
        check.replaceChildren(h('div', { class: 'ck-tools' },
          h('button', { type: 'button', class: 'ac-btn', onclick: () => { st.open = true; paintCheck(); paintDecide(); check.querySelector('.ck-find-btn')?.focus(); } }, `打開連結：${r.link}`)));
        return;
      }
      const hits = [];
      const secs = r.page.sections.map((s, si) => h('div', { class: 'ck-sec' },
        h('h5', {}, `題目：${s.topic}`),
        ...s.sentences.map((t, ti) => {
          const isHit = st.searched && t === r.quote;
          if (isHit) hits.push(t);
          const picked = st.pick && st.pick[0] === si && st.pick[1] === ti;
          return h('button', {
            type: 'button', class: `ck-sent${isHit ? ' is-hit' : ''}`, 'aria-pressed': String(!!picked),
            onclick: () => { st.pick = [si, ti]; paintCheck(); paintDecide(); check.querySelectorAll('.ck-sent')[r.page.sections.slice(0, si).reduce((n, x) => n + x.sentences.length, 0) + ti]?.focus(); },
          }, t);
        })));
      const findMsg = st.searched
        ? (hits.length ? `找到 ${hits.length} 處一字不差的句子，已經標起來了。看看它寫在哪一題底下，有沒有說還沒解開。` : '找不到一字不差的句子。可以點意思最接近的那一句，看差在哪裡。')
        : '';
      const page = h('div', { class: 'ck-page', role: 'region', 'aria-label': `${r.link}（示意）` },
        h('div', { class: 'ck-page-head' }, h('span', {}, `${r.link}（示意）`), h('span', {}, r.page.updated ? `最後更新：${r.page.updated}` : '網頁上看不到更新日期')),
        h('div', { class: 'ck-tools' }, h('button', { type: 'button', class: 'ac-btn ck-find-btn', onclick: () => { st.searched = true; paintCheck(); paintDecide(); } }, '在網頁裡找那一句')),
        h('p', { class: 'ck-find', 'aria-live': 'polite' }, findMsg),
        ...secs,
        h('p', { class: 'ck-intro' }, '點網頁裡任何一句，和回覆照抄的那一句逐字對照。'));
      const parts = [page];
      if (st.pick) {
        const sec = r.page.sections[st.pick[0]];
        const sent = sec.sentences[st.pick[1]];
        const d = diff(r.quote, sent);
        const mark = (chars, keep, tag) => chars.map((c, i) => (keep[i] ? c : h(tag, {}, c)));
        const same = sent === r.quote;
        parts.push(h('div', { class: 'ck-card ck-cmp', 'aria-live': 'polite' },
          h('h4', {}, '逐字對照'),
          h('div', { class: 'ck-cmp-row' }, h('span', {}, '回覆照抄的'), h('span', {}, ...mark(d.A, d.keepA, 'del'))),
          h('div', { class: 'ck-cmp-row' }, h('span', {}, '網頁上的這一句'), h('span', {}, ...mark(d.B, d.keepB, 'ins'))),
          h('p', { class: 'ck-verdict' }, same ? '一字不差。' : `對不上：回覆那一句有 ${d.missA} 個字，在這一句裡找不到（標出來的字）。`),
          h('p', {}, `這一句寫在「${sec.topic}」這一題底下。回覆講的是哪一題？對照一下上面的題目。`)));
      }
      check.replaceChildren(...parts);
    };

    // 決定
    const fb = note({ tone: 'info' });
    const ask = h('p', {});
    const group = choiceGroup(order.map((d) => ({ ...d })), {
      label: `${r.name}怎麼處理`, value: decided[r.id] ?? null,
      onChange: (id) => {
        if (!id) return;
        decided[r.id] = id;
        store.set({ ...decided });
        showFeedback(id);
        tabs.setItems(REPLIES.map((x) => ({ id: x.id, label: x.name, badge: badge(x) })));
        renderSummary();
      },
    });
    const showFeedback = (id) => fb.say(FEEDBACK[r.id][id], id === r.answer ? 'ok' : 'warn');
    const ready = () => !r.page || (st.open && (st.searched || st.pick)) || decided[r.id];
    const paintDecide = () => {
      const ok = ready();
      ask.textContent = ok ? `${r.name}怎麼處理？` : '先打開連結、在網頁裡找那一句，再決定怎麼處理。';
      group.setItems(order.map((d) => ({ ...d, disabled: !ok })));
      if (decided[r.id]) group.set(decided[r.id]);
    };
    const decide = h('div', { class: 'ck-decide' }, ask, group.el, fb);

    body.replaceChildren(h('div', { style: 'display:grid;gap:.7rem' }, card, check, decide));
    paintCheck();
    paintDecide();
    if (decided[r.id]) showFeedback(decided[r.id]);
    else fb.say('三個選項都可以選，選錯了會說明原因，可以再換。', 'info');
  }

  function renderSummary() {
    bins.replaceChildren(...DECISIONS.map((d) => {
      const names = REPLIES.filter((r) => decided[r.id] === d.id).map((r) => r.name);
      return h('div', { class: 'ck-bin' }, h('b', {}, d.label), h('span', {}, names.length ? names.join('、') : '（還沒有）'));
    }));
    const done = REPLIES.filter((r) => decided[r.id]).length;
    const right = REPLIES.filter((r) => decided[r.id] === r.answer).length;
    score.textContent = done < REPLIES.length
      ? `已經分了 ${done} 份，4 份裡分對 ${right} 份。`
      : right === REPLIES.length
        ? '4 份都分對了：一份採用，兩份請它換來源，一份先不採用。看得到根據才採用。'
        : `4 份都分了，分對 ${right} 份。標 ✗ 的那幾份再點開看一次說明。`;
  }
}
