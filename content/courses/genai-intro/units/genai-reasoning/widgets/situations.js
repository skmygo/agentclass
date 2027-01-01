// 六個情境選做法：取代舊的「換你動手」。沿用舊題想練的三件事（單次答對要過半投票才有用、
// 投票次數加倍效益遞減、錯的答案擠在同一個時投票靠不住，改用 CoT），改成不用算數字的判斷；
// 再加三題：第 03 節那次開票代表什麼、怎麼開口要 AI 寫出步驟、簡單又大量的工作要不要讓它想很深，
// 以及交回推導時怎麼收。每個選項點下去都有說明，答對答錯都說為什麼。
// 只用本單元前文出現過的名詞；不出現參數名，也不要讀者算數字。

const CASES = [
  {
    id: 'vote-fit',
    tag: '三種做法選一個',
    q: '你打算用「同一題抽很多次、投票取多數」來提高正確率。下面三種題目，哪一種最適合這樣做？',
    options: [
      {
        text: '很難的題目：單次答對的機會不到一半',
        ok: false,
        why: '第 05 節速查卡寫了：單次答對率要過半，投票才有用。答對不到一半時，錯的答案加起來比對的多，投再多次也救不回來，要先換做法，例如讓它一步一步寫出推理，或改用 reasoning model。',
      },
      {
        text: '單次答對的機會超過一半，而且錯的時候答案各不相同',
        ok: true,
        why: '這就是投票能發揮作用的條件。第 03 節說：對的答案只有一種，錯的各錯各的。對的票數集中、錯的票數分散，多數決就會把正解投出來。',
      },
      {
        text: '錯的時候幾乎都錯成同一個答案的題目，例如有個很誘人的直覺答案',
        ok: false,
        why: '投票靠的是「錯的各錯各的」。錯的都擠在同一個答案上，那個錯答案的票數也會集中，多數決可能把它投出來。這類題目要的是讓它先寫出步驟，不要順著直覺搶答，也就是第 01 節的 CoT。',
      },
    ],
  },
  {
    id: 'tally',
    tag: '看到什麼代表什麼',
    q: '第 03 節那次開票：同一題抽 9 次，1786 拿到 6 票，另外三個答案各拿 1 票。這個結果代表什麼？',
    options: [
      {
        text: '投票發揮了作用：對的答案只有一種，錯的各錯各的，所以正解的票數集中',
        ok: true,
        why: '單次答對不只一半，錯的答案又彼此不同，6 票對上各 1 票，多數一眼就看得出來。這正是投票想要的情況。',
      },
      {
        text: '模型每次答得都不一樣，代表它不可靠，這次的結果不能用',
        ok: false,
        why: '每次抽出來的答案本來就可能不同，投票正是利用這一點：把好幾次的答案放在一起，讓出現最多的那個勝出。答得不一樣不等於結果不能用。',
      },
      {
        text: '票數還不夠懸殊，要再多抽幾十次才能決定',
        ok: false,
        why: '6 票對上各 1 票，勝負已經很清楚。第 03 節說過，多花算力的效益會遞減；結果已經明確時，再多抽只是多付延遲和 token 費用。',
      },
    ],
  },
  {
    id: 'more-votes',
    tag: '三種做法選一個',
    q: '你的系統已經讓模型每題抽 9 次投票，正確率比只抽一次高了不少。有人提議改成每題抽 41 次：「算力多好幾倍，正確率也會跟著多好幾倍。」你怎麼判斷？',
    options: [
      {
        text: '照做：投越多票越準，多花的算力會等比例換成正確率',
        ok: false,
        why: '第 03 節的一句話重點：test-time compute 的效益會遞減。前幾次投票賺得多，越往後每多抽一次，能多換到的正確率越少。',
      },
      {
        text: '不用投了：9 次投票已經保證每題都對',
        ok: false,
        why: '投票只是提高正確率，不是保證。單次答對率不夠高、或錯的答案擠在一起時，9 次投票照樣可能投錯。',
      },
      {
        text: '先比一比：多抽的這幾倍延遲和費用，換到的那一點正確率值不值得',
        ok: true,
        why: 'test-time compute 效益遞減：從 9 次加到 41 次，費用和延遲是好幾倍，正確率通常只多一點點。值不值得，要看這一題錯了有多貴、使用者能不能等。',
      },
    ],
  },
  {
    id: 'ask',
    tag: '怎麼跟 AI 講',
    q: '你要請一般的聊天 AI 算一題要好幾步的應用題（像球棒和球那種）。三種問法選一個：',
    options: [
      {
        text: '「直接給我答案就好，不用解釋。」',
        ok: false,
        why: '這就是開場的問法 A。第 01 節說過：模型一次吐一個 token、吐出去就不能回頭改；不讓它寫步驟，等於要它憑直覺搶答。',
      },
      {
        text: '「請一步一步推理，把每一步寫出來，最後一行寫『答案：X』。」',
        ok: true,
        why: '這就是 CoT：寫下的每一步都成為後面步驟的依據。最後一行固定格式，答案好找；中間的步驟也攤在你面前，收貨時看得到它是怎麼算出來的。',
      },
      {
        text: '「答案一定要精確，不可以錯。」',
        ok: false,
        why: '要求再嚴，它還是只能一口氣吐出答案，沒有多出寫步驟的「紙」。要提高正確率，要的是讓它先寫推理過程，不是加重語氣。',
      },
    ],
  },
  {
    id: 'simple',
    tag: '三種做法選一個',
    q: '你要做一個小功能：把使用者輸入的日期統一寫成同一種格式。一天要跑上萬次，使用者等在畫面前面。要怎麼安排模型？',
    options: [
      {
        text: '用一般模型直接答，或把「想多深」調到最低',
        ok: true,
        why: '第 03 節的判斷：難題才值得深思，簡單題直答就好。這題簡單、量大、使用者在等，深度思考只會多付延遲和費用，正確率沒得漲。',
      },
      {
        text: '用 reasoning model，把思考開到最深，越想越準',
        ok: false,
        why: '這是第 03 節說的 overthinking：簡單題也長篇思考，每一次都多等、多付 token 費用，上萬次加起來很可觀，正確率卻沒有變高。',
      },
      {
        text: '每筆都抽 9 次投票，確保萬無一失',
        ok: false,
        why: '投票是拿算力換正確率，值得用在難題上。簡單題直接答就幾乎都對，抽 9 次等於費用和等待多好幾倍，換不到什麼。',
      },
    ],
  },
  {
    id: 'accept',
    tag: '交回來的東西能不能收',
    q: '你用 CoT 的問法請 AI 算一筆要好幾步的分帳。它交回幾步推導，最後一行是「答案：X 元」。收貨時怎麼判斷？',
    options: [
      {
        text: '只看最後一行的答案就好，推導過程不用看',
        ok: false,
        why: '推導寫出來，就是讓你看得到它怎麼算。只看最後一行，等於把能檢查的東西丟掉；答案對不對，你沒有依據。',
      },
      {
        text: '推導寫得越長越可信，長的就收',
        ok: false,
        why: '長不等於對。第 03 節說過，想得更多不保證更準，深度思考甚至可能把原本對的直覺推翻。要看的是每一步對不對，不是寫了多少。',
      },
      {
        text: '順著推導看一遍：每一步用的數字都來自你給的資料、前後接得起來，最後一行跟推導的結論一致，才收',
        ok: true,
        why: 'CoT 的好處之一，是步驟攤在你面前。用的數字是不是你給的、每一步有沒有接上、結論跟最後一行對不對得上，都看得出來；有一步對不上，就請它重算那一步。',
      },
    ],
  },
];

const CSS = `
.gr { display: grid; gap: .9rem; }
.gr-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.gr-score { margin: 0; font-weight: 700; color: var(--ac-fg); }
.gr-list { display: grid; gap: .9rem; margin: 0; padding: 0; list-style: none; }
.gr-card { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.gr-tag { margin: 0; font-size: .8rem; font-weight: 700; color: var(--ac-accent); }
.gr-q { margin: 0; line-height: 1.65; color: var(--ac-fg); }
.gr-opts { display: grid; gap: .4rem; }
.gr-opt { display: flex; align-items: flex-start; gap: .5rem; min-height: 44px; padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .95rem; line-height: 1.5; text-align: left; cursor: pointer; }
.gr-opt:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.gr-opt:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.gr-opt b { flex: none; min-width: 1.2rem; color: var(--ac-fg-muted); }
.gr-opt[aria-pressed="true"].is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.gr-opt[aria-pressed="true"].is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gr-opt[aria-pressed="true"] b { color: var(--ac-fg); }
.gr-fb { margin: 0; padding: .55rem .75rem; border-left: 3px solid var(--ac-border-strong); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); line-height: 1.65; color: var(--ac-fg); }
.gr-fb[data-tone="ok"] { border-left-color: var(--ac-ok); }
.gr-fb[data-tone="bad"] { border-left-color: var(--ac-danger); }
.gr-fb strong { display: block; margin-bottom: .15rem; }
.gr-fb p { margin: .3rem 0 0; }
`;

const LETTERS = 'ABCD';

export function mount(el, ctx) {
  const { h } = ctx.lib;
  ctx.css(CSS);

  const picks = ctx.persist('picks', {
    default: {},
    version: 1,
    validate: (v) => v && typeof v === 'object' && !Array.isArray(v)
      && Object.entries(v).every(([k, i]) => CASES.some((c) => c.id === k && Number.isInteger(i) && i >= 0 && i < c.options.length)),
  });

  const score = h('p', { class: 'gr-score', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const cards = CASES.map((c, n) => card(c, n));

  el.append(h('div', { class: 'gr' },
    h('div', { class: 'gr-top' }, score, reset),
    h('ol', { class: 'gr-list' }, cards.map((x) => x.el))));

  reset.addEventListener('click', () => { picks.reset(); renderAll(); });

  function card(c, n) {
    const fb = h('div', { class: 'gr-fb', hidden: true, 'aria-live': 'polite' });
    const btns = c.options.map((o, i) => {
      const b = h('button', { type: 'button', class: 'gr-opt', 'aria-pressed': 'false' }, h('b', {}, LETTERS[i]), h('span', {}, o.text));
      b.addEventListener('click', () => { picks.set({ ...picks.get(), [c.id]: i }); renderAll(); });
      return b;
    });
    const qid = `gr-q-${c.id}-${Math.random().toString(36).slice(2, 7)}`;
    const elCard = h('li', { class: 'gr-card' },
      h('p', { class: 'gr-tag' }, `情境 ${n + 1}／${CASES.length}・${c.tag}`),
      h('p', { class: 'gr-q', id: qid }, c.q),
      h('div', { class: 'gr-opts', role: 'group', 'aria-labelledby': qid }, btns),
      fb);
    function render(pick) {
      btns.forEach((b, i) => {
        const on = i === pick;
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.classList.toggle('is-ok', on && c.options[i].ok);
        b.classList.toggle('is-bad', on && !c.options[i].ok);
      });
      if (pick == null) { fb.hidden = true; fb.replaceChildren(); return; }
      const o = c.options[pick];
      const right = c.options.find((x) => x.ok);
      fb.hidden = false;
      fb.dataset.tone = o.ok ? 'ok' : 'bad';
      const body = [h('strong', {}, o.ok ? '✓ 選對了' : '✗ 這個不對'), h('span', {}, o.why)];
      if (!o.ok) body.push(h('p', {}, h('strong', {}, `比較好的答案是 ${LETTERS[c.options.indexOf(right)]}：${right.text}`), right.why));
      fb.replaceChildren(...body);
    }
    return { el: elCard, render };
  }

  function renderAll() {
    const p = picks.get();
    CASES.forEach((c, n) => cards[n].render(p[c.id]));
    const done = CASES.filter((c) => p[c.id] != null);
    const good = done.filter((c) => c.options[p[c.id]].ok).length;
    score.textContent = done.length ? `答對 ${good}／${CASES.length}（已作答 ${done.length} 題，可以改選）` : `共 ${CASES.length} 個情境，點一個選項就看得到說明`;
  }

  renderAll();
}
