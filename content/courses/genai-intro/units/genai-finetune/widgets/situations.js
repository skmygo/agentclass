// 六個情境選做法：取代舊的「換你動手」。沿用舊題想練的三件事（三次實測時間會飄、峰值 VRAM 不變代表什麼；
// 哪一種資料換成 Unsloth 最划算；轉成 messages 格式的資料怎麼收），改成不用看數字的判斷；
// 再加三題：「訓練完成、loss 很低」怎麼收、什麼該微調什麼該交給 RAG、怎麼交代 AI 做一次微調。
// 每個選項點下去都有說明，答對答錯都說為什麼。只用本單元前文出現過的名詞，不出現參數名。

const CASES = [
  {
    id: 'three-runs',
    tag: '看到什麼代表什麼',
    q: '同一份長對話紀錄、同一組設定，你請 AI 用 Unsloth 連跑三次。三次的峰值 VRAM 幾乎一模一樣，60 步的總時間卻每次都不同。這代表什麼？',
    options: [
      {
        text: 'Unsloth 不穩定：時間每次不同，代表有幾次跑壞了，這三次的結果都不能拿來比較',
        ok: false,
        why: '第 02 節的每個情境都跑了三次，兩個工具的時間都會飄，loss 也都降到差不多的地方。時間不同不代表跑壞，也不是哪個工具的毛病。',
      },
      {
        text: '正常：這張卡同時跑著其他服務，時間會飄；模型、資料和設定沒變，記憶體就不會變。時間寫範圍、只看比例',
        ok: true,
        why: '每次能分到的算力不一樣，時間就會飄；峰值 VRAM 看的是模型、資料和設定，這些沒變它就不會變，所以記憶體看一次就可信。第 02 節寫得很清楚：峰值 VRAM 每次幾乎一樣，時間會飄，所以表格裡的時間寫範圍；這張 4090 同時還跑著別的服務，所以秒數只看比例與量級。要比兩個工具，就比記憶體和大致的快慢倍數，不要拿某一次的秒數下結論。',
      },
      {
        text: '還不能比：要一直重跑，等到三次的總時間完全一樣，才能拿來跟 TRL＋PEFT 比較',
        ok: false,
        why: '機器上還有別人在用，時間本來就不會完全一樣，等不到那一天。第 02 節的做法是每個情境跑三次、時間寫範圍，這樣就夠做判斷了。',
      },
    ],
  },
  {
    id: 'which-data',
    tag: '該選哪一種做法',
    q: '你手上有兩份要微調的資料：一份是每筆很短的客服訊息，一份是每筆都帶著很長歷史的長對話紀錄。卡的 VRAM 很吃緊，目前用的是 TRL＋PEFT。哪一份最值得換成 Unsloth 來跑？',
    options: [
      {
        text: '長對話紀錄：資料越長，Unsloth 省下的記憶體和時間越多',
        ok: true,
        why: '第 02 節的實測：短資料兩個工具差距小；資料一長，Unsloth 的峰值 VRAM 少了約四成，總時間也快了不少。第 05 節說明原因：活化值跟著資料長度變大，Unsloth 省的正是這一塊。要記得它的代價是版本鎖，TRL 的版本會被它釘住。',
      },
      {
        text: '短客服訊息：資料短、筆數多，換工具後省下的比例最明顯',
        ok: false,
        why: '剛好相反。第 02 節量到短資料的峰值 VRAM 只少了一點，總時間也差不多；活化值本來就小，沒什麼可省。',
      },
      {
        text: '兩份都不換：換工具會改變模型學到的東西，前面的結果就不能比了',
        ok: false,
        why: '第 02 節的重點就是工具不改變模型學到什麼：兩條 loss 曲線疊在一起，第 03 節兩個工具練出來的模型答對的題目也完全一樣。換工具改變的是代價，不是學到的內容。',
      },
    ],
  },
  {
    id: 'loss-low',
    tag: '交回來的東西能不能收',
    q: 'AI 幫你跑完微調，回報：「訓練完成，loss 從一開始一路降到很低，兩個工具的 loss 曲線也幾乎疊在一起。」你怎麼收？',
    options: [
      {
        text: 'loss 一路降到很低，代表模型已經把任務學會了，可以直接接進系統上線',
        ok: false,
        why: 'loss 看的是訓練資料。它很低，只代表模型把看過的題目學會了，遇到沒看過的訊息會怎樣，loss 說不出來。第 03 節特地用訓練時沒看過的句型、一半是新型號的訊息來考，就是這個原因。',
      },
      {
        text: '兩個工具的曲線疊在一起，代表兩邊互相驗證過，結果一定是對的，可以收',
        ok: false,
        why: '兩條曲線疊在一起，說明的是兩個工具學到同一件事（第 02 節）。模型在你的任務上做得好不好，要另外拿考題來考。',
      },
      {
        text: '請它拿訓練時沒看過的訊息來考，跟底模＋寫滿規則的 prompt 比，列出答錯的題目',
        ok: true,
        why: '各對幾題要比，答錯的題目也要看：新的做法比較好、答錯的題目你也看得懂、能接受，才收。這就是第 03 節的驗收方式：考題是訓練時沒看過的句型，一半的產品型號也是新的，再把三種做法的輸出並排比較。答錯的題目要一題一題看，才知道接下來該補什麼樣的資料。',
      },
    ],
  },
  {
    id: 'train-or-rag',
    tag: '該選哪一種做法',
    q: '你有兩個需求：（甲）每次都照固定欄位寫出工單 JSON，不要多欄位，也不要包進別的格式；（乙）知道公司這個月新上架的產品清單。各該用什麼方式處理？',
    options: [
      {
        text: '兩個都用微調：把產品清單也放進訓練資料，格式和清單一次學完',
        ok: false,
        why: '第 03 節最後提醒：微調教的是行為，要它記住你家的產品清單，還是交給 RAG。產品清單每個月都在變，放進訓練資料就得一直重新微調。',
      },
      {
        text: '甲用微調，乙交給 RAG：固定格式是行為，產品清單會變',
        ok: true,
        why: '固定格式是行為，微調最擅長；產品清單會變，放在查得到的地方，讓模型先查再答。第 03 節說 SFT 教的是格式與行為：微調後只給一句話，就照固定欄位寫出工單。產品清單這種會變的知識，交給主線課的 RAG，更新資料就好，不必重新訓練。',
      },
      {
        text: '兩個都不用微調：把格式規則和產品清單都寫進 prompt 就好',
        ok: false,
        why: '第 03 節的實測：把規則寫滿 prompt，格式只對一部分，有些題目還把 JSON 包進別的格式，程式讀不進去；每次呼叫也要多送很多 token。寫進 prompt 可以當起點，但甲這種要讓程式直接讀的固定格式，微調比較穩。',
      },
    ],
  },
  {
    id: 'brief',
    tag: '怎麼跟 AI 講',
    q: '你想請 AI 幫你微調一個把客服訊息轉成工單 JSON 的模型。三種交代方式，哪一種最好？',
    options: [
      {
        text: '「我有一張 24 GB 的卡，資料不能離開公司。要教模型把客服訊息轉成固定欄位的工單 JSON，資料是 messages 格式。跑完回報峰值 VRAM，並用沒看過的訊息比較微調前後、列出答錯的。」',
        ok: true,
        why: '第 01 節說，四個問題就能選出起點：手上有什麼 GPU、要不要寫程式、做哪種訓練、資料能不能離開公司。這段交代把 AI 需要的條件都給了，也先講好要交回什麼證據：峰值 VRAM 看裝不裝得下，沒看過的考題看學得好不好。',
      },
      {
        text: '「用目前最新、最強的工具，幫我微調一個客服模型，要能把客人的訊息整理好。資料我放在共用資料夾，格式你自己看著辦，訓練完把模型傳給我，我再找時間試試看。」',
        ok: false,
        why: '沒有說卡多大、資料能不能上雲、要教什麼，AI 只能自己猜。它選的工具可能裝不下你的卡，也可能把資料送到雲端；「我再找時間試試看」也沒有先講好要交回什麼證據。「最新」也不等於適合你的情況，第 01 節的表格裡，各個工具適合的情況都不一樣。',
      },
      {
        text: '「幫我微調一個把客服訊息轉成工單 JSON 的模型，越準越好。訓練資料在附件，一行一筆、已經整理好了。機器和工具你自己挑，參考網路上的範例做就可以，做完跟我說一聲就好。」',
        ok: false,
        why: '任務講清楚了，但「機器和工具你自己挑」沒交代卡多大、資料能不能離開公司；「越準越好」沒有說怎麼量，「做完說一聲」也沒有要任何證據。你收到的只會是一句「完成了」，不知道它考了什麼，也不知道錯在哪裡。',
      },
    ],
  },
  {
    id: 'convert',
    tag: '交回來的東西能不能收',
    q: '你手上的舊訓練資料不是 messages 格式，請 AI 幫你轉成一行一筆的 messages JSONL。它交回一個新檔案。你怎麼收？',
    options: [
      {
        text: '檔案打得開、每一行看起來都像 JSON，也都有 messages 這一欄，就收',
        ok: false,
        why: '打得開不代表內容對。第 04 節說工具靠這個格式決定哪一段是回答、只對回答算 loss；哪一筆的角色寫錯、回答被改掉，模型就會學錯東西，光看檔案打不打得開是看不出來的。',
      },
      {
        text: '請它再轉一次，兩次轉出來的檔案一模一樣，就代表轉對了，可以收',
        ok: false,
        why: '兩次一樣只代表它做法一致，不代表做法是對的。要對回原本的資料，看內容有沒有保住。',
      },
      {
        text: '對筆數，再抽幾行對回原資料：三個角色都在，assistant 的內容就是原本的標準答案',
        ok: true,
        why: '請它說明一共轉了幾筆、跟原本對不對得上；抽查時看一行是不是一筆、system、user、assistant 三個角色都在、assistant 的內容沒有被改寫或漏掉。第 04 節那一筆範例就是樣本：system 說明任務、user 是客人的話、assistant 就是標準答案。訓練時只有 assistant 那段要學著寫出來，所以標準答案一個字都不能走樣。筆數對得上、抽查的幾行也對得回原資料，才收。',
      },
    ],
  },
];

const CSS = `
.gft { display: grid; gap: .9rem; }
.gft-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.gft-score { margin: 0; font-weight: 700; color: var(--ac-fg); }
.gft-list { display: grid; gap: .9rem; margin: 0; padding: 0; list-style: none; }
.gft-card { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.gft-tag { margin: 0; font-size: .8rem; font-weight: 700; color: var(--ac-accent); }
.gft-q { margin: 0; line-height: 1.65; color: var(--ac-fg); }
.gft-opts { display: grid; gap: .4rem; }
.gft-opt { display: flex; align-items: flex-start; gap: .5rem; min-height: 44px; padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .95rem; line-height: 1.5; text-align: left; cursor: pointer; }
.gft-opt:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.gft-opt:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.gft-opt b { flex: none; min-width: 1.2rem; color: var(--ac-fg-muted); }
.gft-opt[aria-pressed="true"].is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.gft-opt[aria-pressed="true"].is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gft-opt[aria-pressed="true"] b { color: var(--ac-fg); }
.gft-fb { margin: 0; padding: .55rem .75rem; border-left: 3px solid var(--ac-border-strong); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); line-height: 1.65; color: var(--ac-fg); }
.gft-fb[data-tone="ok"] { border-left-color: var(--ac-ok); }
.gft-fb[data-tone="bad"] { border-left-color: var(--ac-danger); }
.gft-fb strong { display: block; margin-bottom: .15rem; }
.gft-fb p { margin: .3rem 0 0; }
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

  const score = h('p', { class: 'gft-score', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const cards = CASES.map((c, n) => card(c, n));

  el.append(h('div', { class: 'gft' },
    h('div', { class: 'gft-top' }, score, reset),
    h('ol', { class: 'gft-list' }, cards.map((x) => x.el))));

  reset.addEventListener('click', () => { picks.reset(); renderAll(); });

  function card(c, n) {
    const fb = h('div', { class: 'gft-fb', hidden: true, 'aria-live': 'polite' });
    const btns = c.options.map((o, i) => {
      const b = h('button', { type: 'button', class: 'gft-opt', 'aria-pressed': 'false' }, h('b', {}, LETTERS[i]), h('span', {}, o.text));
      b.addEventListener('click', () => { picks.set({ ...picks.get(), [c.id]: i }); renderAll(); });
      return b;
    });
    const qid = `gft-q-${c.id}-${Math.random().toString(36).slice(2, 7)}`;
    const elCard = h('li', { class: 'gft-card' },
      h('p', { class: 'gft-tag' }, `情境 ${n + 1}／${CASES.length}・${c.tag}`),
      h('p', { class: 'gft-q', id: qid }, c.q),
      h('div', { class: 'gft-opts', role: 'group', 'aria-labelledby': qid }, btns),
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
