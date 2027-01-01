// 六個情境選做法：取代舊的「換你動手」。沿用舊題想練的三件事（LoRA 的小矩陣加大、蒸餾為什麼要給整份判斷、
// GRPO 該配什麼難度的題目），改成不用算數字的判斷；再加三題：事實該用 SFT 還是先查再答、base model 用問題回答問題、
// LoRA 交回幾十 MB 的檔案能不能收。每個選項點下去都有說明，答對答錯都說為什麼。
// 只用本單元前文出現過的名詞；不出現參數名，也不要讀者算數字。

const CASES = [
  {
    id: 'facts',
    tag: '三種做法選一個',
    q: '公司下個月換新的價目表，你希望客服模型回答價格時用的是最新的數字。三種做法選一個：',
    options: [
      {
        text: '把新價目表寫成幾千筆問答示範，用 SFT 微調進模型',
        ok: false,
        why: '第 02 節說過：SFT 教的是行為（格式、語氣、遇到什麼要先問什麼），不會讓模型長出新知識。而且價目表一改，又得重練一次。',
      },
      {
        text: '讓模型每次回答前，先去查你給它的最新價目表，照著回答',
        ok: true,
        why: '事實放在模型外面、回答前先查，價目表換了只要換那份資料。這就是第 02 節說的分工：SFT 教行為，塞事實用第 7 課的做法。收貨時問它：這個價格是從哪份資料查到的？',
      },
      {
        text: '把公司所有文件收齊，從頭預訓練一個自己的模型',
        ok: false,
        why: '預訓練是整條管線成本最高的一段（第 01 節：兆級 token、上百萬 GPU 時數）。為了一張會改的價目表這樣做不划算，價目表再改一次又要重來。',
      },
    ],
  },
  {
    id: 'base',
    tag: '看到什麼代表什麼',
    q: '你拿到一個剛預訓練完、還沒做過任何微調的 base model。問它「台北有哪些景點？」，它回你「台中有哪些景點？高雄呢？」。這代表什麼？',
    options: [
      {
        text: '正常：base model 只會接龍，要它好好回話得靠後面的微調',
        ok: true,
        why: '第 01 節說過：預訓練練的就是「猜下一個字」，網路上一個問題後面常接著更多問題，它照著接下去。要它一問一答地回話，是 SFT 那一段教的。',
      },
      {
        text: '模型壞了，預訓練沒有做完',
        ok: false,
        why: '它接得很順，正好說明預訓練學到了「接龍」。用問題回答問題不是壞掉，是還沒被教過怎麼回話。',
      },
      {
        text: '問題問得不夠清楚，只要換個問法，它就會像聊天機器人一樣回答',
        ok: false,
        why: '換問法頂多影響它接出什麼，它本來就沒被教過一問一答。要它穩定地好好回話，靠的是 SFT 這一段，不是問法。',
      },
    ],
  },
  {
    id: 'lora-size',
    tag: '看到什麼代表什麼',
    q: '你請 AI 用 LoRA 微調，後來把掛在每層旁邊的小矩陣加大。它回報：可訓練參數變成原本的好幾倍，但訓練時用掉的記憶體幾乎沒變。這代表什麼？',
    options: [
      {
        text: '數字一定有一個不對：參數變成好幾倍，記憶體也該跟著變成好幾倍',
        ok: false,
        why: '可訓練參數本來就只佔全部的一小部分（第 03 節：不到 1%）。變成好幾倍，加上去的仍是零頭，記憶體不會跟著翻好幾倍。',
      },
      {
        text: '加大沒有生效，其實還是用原本的大小在訓練',
        ok: false,
        why: '可訓練參數確實變多了，代表加大有生效。記憶體沒跟著變多，是因為大頭本來就不在這些小矩陣上。',
      },
      {
        text: '正常：記憶體大部分花在凍結的底模本身，小矩陣加大了也還是零頭',
        ok: true,
        why: 'LoRA 凍結底模、只練旁邊的小矩陣，記憶體的大頭是那個底模。所以小矩陣加大，記憶體幾乎不動；想再省記憶體，第 03 節說過要從底模下手（把底模再壓小）。',
      },
    ],
  },
  {
    id: 'lora-file',
    tag: '交回來的東西能不能收',
    q: '你請 AI 用 LoRA 幫你微調一個 8B 模型。它交回來一個只有幾十 MB 的檔案，可是底模本身有好幾 GB。這份成果能不能收？',
    options: [
      {
        text: '可以收，但要問清楚它掛在哪一個底模上練的，用的時候要配同一個底模',
        ok: true,
        why: 'LoRA 凍結底模、只練旁邊的小矩陣，存下來的就只有這些小矩陣，所以第 03 節說權重檔只有幾十 MB。它離不開當初那個底模：收貨時確認底模的名稱，再請它拿幾題你的實際問題，比一比掛上前後的回答。',
      },
      {
        text: '不能收：檔案小成這樣，一定是沒練完或漏存了',
        ok: false,
        why: '第 03 節說過，練完的 LoRA 權重檔本來就只有幾十 MB。檔案小不代表沒練完。',
      },
      {
        text: '可以收：這幾十 MB 就是一個完整的新模型，單獨就能用',
        ok: false,
        why: '這個檔案裡只有掛在旁邊的小矩陣，本身不是完整的模型。沒有當初那個底模，它什麼也做不了。',
      },
    ],
  },
  {
    id: 'distill',
    tag: '三種做法選一個',
    q: '你要讓大模型當老師，教一個小模型做看圖分類。老師看一張貓的圖，三種教法選一個：',
    options: [
      {
        text: '只告訴學生「這是貓」',
        ok: false,
        why: '只給答案，學生學不到「狗比汽車像貓」這種關係。第 04 節說過，這是只有答案的標籤裡完全沒有的東西。',
      },
      {
        text: '讓老師多看很多張貓的圖，但每張都只說「這是貓」',
        ok: false,
        why: '張數多了，每張帶給學生的還是只有一個答案，一樣學不到類別之間的關係。',
      },
      {
        text: '把老師的整份判斷給學生：貓 88%、狗 8%、老虎 4%、汽車 0.1%',
        ok: true,
        why: '這就是第 04 節的軟標籤。學生除了學到「是貓」，也學到「狗很像貓、汽車完全不像」，這份暗知識正是蒸餾能把大模型的能力濃縮進小模型的原因。',
      },
    ],
  },
  {
    id: 'rl-set',
    tag: '三種做法選一個',
    q: '你要用 GRPO 做強化學習訓練：同一題讓模型抽一組答案，依對錯給分，再在組內互相比較。三份題庫選一個：',
    options: [
      {
        text: '模型幾乎每次都答對的簡單題',
        ok: false,
        why: '一組答案全對，大家分數一樣，組內比不出誰比較好。第 05 節說過：全對的題什麼都教不了。',
      },
      {
        text: '模型有時答對、有時答錯的題',
        ok: true,
        why: '同一組裡有對有錯，才比得出哪些答案比同組其他的好，模型才知道該往哪邊調。所以要挑「差一點就會」的題目。',
      },
      {
        text: '模型怎麼答都答錯的超難題',
        ok: false,
        why: '一組答案全錯，分數一樣都是零，組內還是比不出差別，跟全對一樣教不了什麼。',
      },
    ],
  },
];

const CSS = `
.gt { display: grid; gap: .9rem; }
.gt-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.gt-score { margin: 0; font-weight: 700; color: var(--ac-fg); }
.gt-list { display: grid; gap: .9rem; margin: 0; padding: 0; list-style: none; }
.gt-card { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.gt-tag { margin: 0; font-size: .8rem; font-weight: 700; color: var(--ac-accent); }
.gt-q { margin: 0; line-height: 1.65; color: var(--ac-fg); }
.gt-opts { display: grid; gap: .4rem; }
.gt-opt { display: flex; align-items: flex-start; gap: .5rem; min-height: 44px; padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .95rem; line-height: 1.5; text-align: left; cursor: pointer; }
.gt-opt:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.gt-opt:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.gt-opt b { flex: none; min-width: 1.2rem; color: var(--ac-fg-muted); }
.gt-opt[aria-pressed="true"].is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.gt-opt[aria-pressed="true"].is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gt-opt[aria-pressed="true"] b { color: var(--ac-fg); }
.gt-fb { margin: 0; padding: .55rem .75rem; border-left: 3px solid var(--ac-border-strong); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); line-height: 1.65; color: var(--ac-fg); }
.gt-fb[data-tone="ok"] { border-left-color: var(--ac-ok); }
.gt-fb[data-tone="bad"] { border-left-color: var(--ac-danger); }
.gt-fb strong { display: block; margin-bottom: .15rem; }
.gt-fb p { margin: .3rem 0 0; }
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

  const score = h('p', { class: 'gt-score', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const cards = CASES.map((c, n) => card(c, n));

  el.append(h('div', { class: 'gt' },
    h('div', { class: 'gt-top' }, score, reset),
    h('ol', { class: 'gt-list' }, cards.map((x) => x.el))));

  reset.addEventListener('click', () => { picks.reset(); renderAll(); });

  function card(c, n) {
    const fb = h('div', { class: 'gt-fb', hidden: true, 'aria-live': 'polite' });
    const btns = c.options.map((o, i) => {
      const b = h('button', { type: 'button', class: 'gt-opt', 'aria-pressed': 'false' }, h('b', {}, LETTERS[i]), h('span', {}, o.text));
      b.addEventListener('click', () => { picks.set({ ...picks.get(), [c.id]: i }); renderAll(); });
      return b;
    });
    const qid = `gt-q-${c.id}-${Math.random().toString(36).slice(2, 7)}`;
    const elCard = h('li', { class: 'gt-card' },
      h('p', { class: 'gt-tag' }, `情境 ${n + 1}／${CASES.length}・${c.tag}`),
      h('p', { class: 'gt-q', id: qid }, c.q),
      h('div', { class: 'gt-opts', role: 'group', 'aria-labelledby': qid }, btns),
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
