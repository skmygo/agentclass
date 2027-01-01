// 六個情境選做法：取代舊的「換你動手」。沿用舊題想練的三件事（工具查不到資料時怎麼處理、
// 忘了把工具結果塞回對話會怎樣、給模型看的工具說明書怎麼寫與該不該呼叫工具），改成不用寫程式的判斷；
// 再加三題：上下文帳一輪比一輪大代表什麼、模型沒呼叫工具直接回答能不能收、怎麼交代 AI 幫你加一個工具。
// 每個選項點下去都有說明，答對答錯都說為什麼。只用本單元前文出現過的名詞，不出現參數名。

const CASES = [
  {
    id: 'not-found',
    tag: '三種做法選一個',
    q: '你的 agent 有一個查天氣的工具。使用者問「花蓮明天要帶傘嗎？」，模型吐出查花蓮的 JSON，但你的天氣資料裡沒有花蓮，工具查不到。你的程式該怎麼做？',
    options: [
      {
        text: '什麼都不回，直接再呼叫一次模型',
        ok: false,
        why: '第 01 節的迴圈裡，模型只知道對話裡有什麼。程式什麼都不回，模型下一輪看不到「查不到」這件事，不知道該換個做法還是老實說沒資料。',
      },
      {
        text: '把「查不到花蓮的資料」當成工具結果塞回對話，再呼叫一次模型',
        ok: true,
        why: '查不到也是一種結果。第 01 節說 agent 會看回饋決定下一步：結果塞回對話，模型才看得到，才能修正（例如告訴使用者目前查不到花蓮），或收尾。',
      },
      {
        text: '程式直接停下來，回給使用者一片空白',
        ok: false,
        why: '使用者什麼都沒拿到，也不知道發生了什麼事。把「查不到」交回給模型，讓它決定怎麼跟使用者說，迴圈才算走完。',
      },
    ],
  },
  {
    id: 'forgot-result',
    tag: '推推看會怎樣',
    q: '一段 agent 迴圈把模型的「我要查台北天氣」塞回了對話，工具也成功查到「小雨、降雨機率 80%」，但這個結果沒有塞回對話，就直接進下一輪。下一輪模型知道台北在下小雨嗎？',
    options: [
      {
        text: '不知道：它只看得到對話裡有什麼，結果沒塞回去，對它來說等於沒發生',
        ok: true,
        why: '第 01 節的骨架最後一行就是「結果塞回對話，讓模型看到」。工具在你的程式裡跑得再成功，沒寫進對話，模型下一輪看到的還停在「我要查天氣」，手上沒有天氣資料可以用。',
      },
      {
        text: '知道：工具已經在程式裡成功執行了',
        ok: false,
        why: '模型從沒真的執行任何東西，執行的是你的程式。程式拿到的結果，要寫進對話，模型才看得到。',
      },
      {
        text: '知道：API 會自己記住上一輪發生了什麼',
        ok: false,
        why: '剛好說反了。第 02 節說 API 無狀態：它不會自己記住，每一輪都要把全部歷史重送一次，所以漏送的東西它就不知道。',
      },
    ],
  },
  {
    id: 'context-grows',
    tag: '看到什麼代表什麼',
    q: '你讓 agent 處理一件要查很多次工具的工作。它一輪一輪地呼叫工具，你發現每一輪送出去的內容都比上一輪長，費用也一輪比一輪高。這代表什麼？',
    options: [
      {
        text: '模型壞掉了，一直在重複同樣的話',
        ok: false,
        why: '送出去的內容變長，不代表模型在重複。它是每一輪都多了一次工具呼叫和一份結果，對話本來就會越來越長。',
      },
      {
        text: '程式重複送了不該送的東西，應該把前面的對話刪掉省錢',
        ok: false,
        why: '前面的對話裡有之前查到的工具結果。刪掉了，模型就看不到那些結果，跟上一題「沒把結果塞回去」是同一個問題。',
      },
      {
        text: '正常：API 無狀態，每一輪都要重送全部歷史，輪數越多，上下文帳越大',
        ok: true,
        why: '第 02 節說的就是這件事：agent 的上下文帳就是這樣滾大的。所以工具說明要寫清楚、任務要交代清楚，少繞幾輪就少付幾輪的錢。',
      },
    ],
  },
  {
    id: 'tool-desc',
    tag: '說明書怎麼寫',
    q: '你要給 agent 加一個計算機工具，幫它算準數字。模型只看得到工具的名字和說明。三種說明選一個：',
    options: [
      {
        text: '「計算工具」',
        ok: false,
        why: '模型決定用不用這個工具，靠的就是名字和說明。四個字看不出它吃什麼、回什麼、什麼時候該用，模型可能該用時不用，或拿它做不相干的事。',
      },
      {
        text: '「算一條數學算式（例如 12×(3+4)），回傳算出來的數字。需要精確計算金額、數量時使用；解釋概念、聊天不要用。」',
        ok: true,
        why: '第 03 節說工具的說明是給模型看的說明書，寫得好不好直接決定模型用不用得對。這段寫了做什麼、要給什麼、回什麼，也寫了什麼時候該用、什麼時候不該用。',
      },
      {
        text: '把程式內部怎麼寫的整段貼上：用了哪些現成的程式、第幾版、每一行在做什麼',
        ok: false,
        why: '模型不需要知道你的程式怎麼寫，它要知道的是「這個工具能幫我做什麼、什麼時候該叫它」。寫了一大段實作細節，該用的時機反而看不出來。',
      },
    ],
  },
  {
    id: 'no-tool',
    tag: '交回來的東西能不能收',
    q: '你的 agent 接了查天氣的工具。你拿「什麼是光合作用？」去試，看過程發現它沒有呼叫任何工具，直接回了一句正確的解釋。這樣能收嗎？',
    options: [
      {
        text: '能收：這題不需要查天氣，判斷「不用工具、直接回答」也是 agent 決策的一部分',
        ok: true,
        why: '開場播放器的第二個問題就是這個例子。第 01 節說 agent 多了「決策」：這個問題需不需要查工具？光合作用跟天氣無關，直接回答是對的。',
      },
      {
        text: '不能收：接了工具的 agent，每一題都應該呼叫工具',
        ok: false,
        why: '工具是需要時才用的。拿不相干的工具去查，只會多繞一輪、多付一輪的錢，答案也不會更好。',
      },
      {
        text: '不能收：代表天氣工具沒接好，要重新接一次',
        ok: false,
        why: '要確認工具有沒有接好，要拿「台北要帶傘嗎」這種真的需要查天氣的問題去試。光合作用這題沒呼叫工具，說明不了工具壞掉。',
      },
    ],
  },
  {
    id: 'ask-ai',
    tag: '怎麼跟 AI 講',
    q: '你要請 AI 幫你的 agent 程式加一個查天氣的工具。三種交代選一個：',
    options: [
      {
        text: '「幫我加個天氣功能。」',
        ok: false,
        why: '太少了：沒說要查什麼、回什麼，也沒說查不到時怎麼辦、做完怎麼驗收。AI 只能自己猜，交回來你也不知道該看哪裡。',
      },
      {
        text: '「讓模型自己上網查天氣就好，不用寫工具。」',
        ok: false,
        why: '這一課的重點：模型只會吐出一段 JSON 文字，動手的從頭到尾是你的程式。不寫工具，模型就沒有手可以去查。',
      },
      {
        text: '「加一個查天氣的工具：給城市名，回傳氣溫、天氣狀況、降雨機率；說明裡寫清楚什麼時候該用。查不到城市時，把『查不到』當結果塞回對話。做完用『台北要帶傘嗎』和『什麼是光合作用』各跑一次，把過程給我看。」',
        ok: true,
        why: '這段把本課的重點都交代了：工具做什麼、給模型看的說明、查不到時也要回填結果。最後要它用一題該查、一題不該查的問題各跑一次，交回來你就能對照開場的播放器，看它有沒有查對、有沒有亂查。',
      },
    ],
  },
];

const CSS = `
.ga { display: grid; gap: .9rem; }
.ga-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.ga-score { margin: 0; font-weight: 700; color: var(--ac-fg); }
.ga-list { display: grid; gap: .9rem; margin: 0; padding: 0; list-style: none; }
.ga-card { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.ga-tag { margin: 0; font-size: .8rem; font-weight: 700; color: var(--ac-accent); }
.ga-q { margin: 0; line-height: 1.65; color: var(--ac-fg); }
.ga-opts { display: grid; gap: .4rem; }
.ga-opt { display: flex; align-items: flex-start; gap: .5rem; min-height: 44px; padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .95rem; line-height: 1.5; text-align: left; cursor: pointer; }
.ga-opt:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.ga-opt:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.ga-opt b { flex: none; min-width: 1.2rem; color: var(--ac-fg-muted); }
.ga-opt[aria-pressed="true"].is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.ga-opt[aria-pressed="true"].is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.ga-opt[aria-pressed="true"] b { color: var(--ac-fg); }
.ga-fb { margin: 0; padding: .55rem .75rem; border-left: 3px solid var(--ac-border-strong); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); line-height: 1.65; color: var(--ac-fg); }
.ga-fb[data-tone="ok"] { border-left-color: var(--ac-ok); }
.ga-fb[data-tone="bad"] { border-left-color: var(--ac-danger); }
.ga-fb strong { display: block; margin-bottom: .15rem; }
.ga-fb p { margin: .3rem 0 0; }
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

  const score = h('p', { class: 'ga-score', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const cards = CASES.map((c, n) => card(c, n));

  el.append(h('div', { class: 'ga' },
    h('div', { class: 'ga-top' }, score, reset),
    h('ol', { class: 'ga-list' }, cards.map((x) => x.el))));

  reset.addEventListener('click', () => { picks.reset(); renderAll(); });

  function card(c, n) {
    const fb = h('div', { class: 'ga-fb', hidden: true, 'aria-live': 'polite' });
    const btns = c.options.map((o, i) => {
      const b = h('button', { type: 'button', class: 'ga-opt', 'aria-pressed': 'false' }, h('b', {}, LETTERS[i]), h('span', {}, o.text));
      b.addEventListener('click', () => { picks.set({ ...picks.get(), [c.id]: i }); renderAll(); });
      return b;
    });
    const qid = `ga-q-${c.id}-${Math.random().toString(36).slice(2, 7)}`;
    const elCard = h('li', { class: 'ga-card' },
      h('p', { class: 'ga-tag' }, `情境 ${n + 1}／${CASES.length}・${c.tag}`),
      h('p', { class: 'ga-q', id: qid }, c.q),
      h('div', { class: 'ga-opts', role: 'group', 'aria-labelledby': qid }, btns),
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
