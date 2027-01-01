// 六個情境選做法：取代舊的「換你動手」。沿用舊題想練的三件事（skill 裝太多時清單超出預算代表什麼、
// description 怎麼寫才對得上沒說「週報」的英文請求、把自己的 SOP 寫成 skill 並設計該觸發／差一點的測試句），
// 改成不用操作實驗場的判斷；再加三題：沒用到的 skill 每輪佔了什麼、AI 只測一句就說叫得到能不能收、分享給別家 agent 前怎麼做。
// 每個選項點下去都有說明，答對答錯都說為什麼。只用本單元前文出現過的名詞，不考數字。

const CASES = [
  {
    id: 'listing-over-budget',
    tag: '看到什麼代表什麼',
    q: '你一口氣替 Claude Code 裝了很多 skill。打開 debug log，看到一行警告：Skill listing over budget …… descriptions will be truncated。這代表什麼？',
    options: [
      {
        text: '所有 skill 的 SKILL.md 全文都已經塞進上下文，上下文快滿了',
        ok: false,
        why: '第 02 節說，沒用到的 skill 只有 name 和 description 常駐，全文要等模型判斷用得上才讀。這行警告說的是「所有 skill 的描述排成的那張清單」超過了字元預算，跟全文無關。',
      },
      {
        text: '所有 skill 的描述排成的那張清單超過了字元預算，有些 skill 的 description 會被截短、甚至只剩名字，模型可能因此叫不到它們。該把用不到的 skill 關掉',
        ok: true,
        why: '第 02 節：清單超過預算時，最少用的 skill 描述會被截短、甚至只剩名字。第 03 節說，description 是模型決定叫不叫一個 skill 的唯一依據，招牌被截掉，該用的時候就可能叫不到。所以 skill 不是裝越多越好，用不到的就關掉。',
      },
      {
        text: '只是提醒，不影響使用：description 被截短也沒關係，模型打開 SKILL.md 全文時還是看得到完整內容',
        ok: false,
        why: '順序反了：模型要先看 description、決定要叫這個 skill，才會去讀 SKILL.md 全文。描述被截掉，它可能根本不會叫，全文也就不會被讀到，SOP 整個沒發生。',
      },
    ],
  },
  {
    id: 'what-stays',
    tag: '推推看會怎樣',
    q: '專案裝了週報 skill：SKILL.md 之外，scripts/ 裡有加總工時的腳本，references/ 裡有給主管看的文風規則。這一場對話一直在討論別的事，完全沒提到週報。每一輪送給模型的上下文裡，這個 skill 佔了什麼？',
    options: [
      {
        text: '只有 name 和 description 那幾行：用不上的 skill 只露出招牌，SKILL.md 全文、參考檔、腳本都沒有進來',
        ok: true,
        why: '第 02 節的三層載入：啟動時只讀每個 skill 的 name 和 description（Level 1）；判斷用得上才讀 SKILL.md 全文（Level 2）；做到那一步才讀參考檔、跑腳本（Level 3）。這場對話用不上週報，就停在第一層，用到才付錢。',
      },
      {
        text: 'SKILL.md 全文：SOP 要隨時準備好，模型才能在需要時馬上照做',
        ok: false,
        why: '那是把 SOP 寫進 CLAUDE.md 的效果：第 05 節說 CLAUDE.md 每次對話開頭整份載入。skill 的全文要等模型判斷用得上才讀，平常只有描述常駐。',
      },
      {
        text: '整個資料夾都在：SKILL.md、文風規則，連腳本的程式碼都一起送進去',
        ok: false,
        why: '第 04 節說，腳本的程式碼不進上下文，就算真的執行了，也只有輸出進來。參考檔也要做到那一步才讀。沒用到的 skill，只有描述那幾行在上下文裡。',
      },
    ],
  },
  {
    id: 'english-request',
    tag: '該選哪一種做法',
    q: '同事常用英文交代事情，例如「write up this week\'s status update for the team lead」。週報 skill 的 description 有三種寫法可選。哪一種最有機會在這句話出現時叫到 skill？',
    options: [
      {
        text: '「協助處理報告。」短短一句就好，什麼報告都會想到它',
        ok: false,
        why: '第 03 節的實驗：這個模糊版碰到英文的 status update，3 次都沒叫到 skill。它沒說什麼時候用，也沒有任何一個字對得上 status update。',
      },
      {
        text: '把 SOP 的每一步都寫進 description，寫得越詳細，模型越知道這個 skill 在做什麼',
        ok: false,
        why: 'description 是招牌，不是 SOP。第 03 節的原則是寫「使用者想達成什麼、何時用」，不是內部怎麼做；重點要放最前面，因為清單超過預算時後面會被截掉。步驟放在 SKILL.md 本文就好。',
      },
      {
        text: '寫清楚做什麼、什麼時候用，列出 status report、本週工作摘要、進度彙整這些沒說「週報」的說法，再加一句不用於什麼',
        ok: true,
        why: '這就是第 01 節那段精準版。第 03 節的實驗裡，精準版碰到每一句該觸發的請求，都是第一步就叫 skill，英文那句也是：description 裡列了 status report，又寫了「即使他沒說出『週報』兩個字」。最後那句「不用於……」負責擋掉差一點的請求。',
      },
    ],
  },
  {
    id: 'brief-skill',
    tag: '怎麼跟 AI 講',
    q: '你想請 AI 把每月初做的月結 SOP 寫成一個 skill。SOP 裡有一步要加總金額。三種交代方式，哪一種最好？',
    options: [
      {
        text: '「把月結 SOP 寫成 skill。description 寫寬一點，只要跟報表、金額、會計沾上邊就用，確保一定叫得到。」',
        ok: false,
        why: '第 03 節的太寬版就是這樣寫的：不該用的時候也會亂叫，換成小模型時幾乎每一句都叫。好的 description 要畫邊界，加一句「不用於……」。這段交代也沒處理加總，沒要任何測試結果。',
      },
      {
        text: '「把月結 SOP 寫成 skill：description 寫清楚做什麼、什麼時候用（包括沒說『月結』的說法），加一句不用於什麼；金額加總寫成 scripts/ 裡的腳本，SOP 叫它去跑。交回前跑一次官方驗證器，再列出 3 句該觸發、3 句差一點不該觸發的請求，各試幾次、有沒有叫到 skill 給我看。」',
        ok: true,
        why: '這段交代把這一課的重點都講到了：description 寫「做什麼、何時用、不用於什麼」（第 03 節）；會算錯、要每次都一樣的加總交給腳本（第 04 節）；分享前跑官方驗證器（第 06 節）；再照第 03 節的實驗設計，用該觸發和差一點的句子各試幾次，你才看得到它叫不叫得到。',
      },
      {
        text: '「把月結 SOP 整份寫進 CLAUDE.md，請它每次都照做；加總的時候提醒它要仔細。」',
        ok: false,
        why: '第 05 節：CLAUDE.md 每次對話開頭整份載入，放的是每一件事都要守的規則；月結只在月初需要，寫成 skill 平常只佔描述那幾行。第 04 節也說，提醒模型「仔細」不等於每次都對，加總要交給腳本。',
      },
    ],
  },
  {
    id: 'trigger-report',
    tag: '交回來的東西能不能收',
    q: '你請 AI 寫好週報 skill，它交回測試結果：「幫我寫這週的週報」這句試了 3 次，3 次都叫到 skill。怎麼收？',
    options: [
      {
        text: '還不能收：這句直接說了「週報」，最容易對上。請它加上沒說週報的說法（例如「主管要本週工作摘要」、英文的 status update），以及差一點不該觸發的請求（改一筆工時、寫請假信），列出每一句叫到幾次',
        ok: true,
        why: '這份結果本身沒有錯，只是測得太少。第 03 節的實驗裡，模糊版在該觸發的句子上也叫到了大半，差別出在沒說「週報」的說法和英文那句。只測直說的那一句，看不出 description 寫得好不好；也沒測不該觸發的句子，看不出會不會亂叫。',
      },
      {
        text: '可以收：3 次都叫到，代表 description 寫得夠好了',
        ok: false,
        why: '直接說「週報」是最容易對上的一句。第 03 節的模糊版「協助處理報告。」在該觸發的句子上也叫到了大半，卻在英文的 status update 上 3 次都沒叫到。要測沒說關鍵字的說法，也要測差一點的句子。',
      },
      {
        text: '可以收：既然叫到了 skill，SOP 的每一步就一定都照做了，交出來的週報不用再看',
        ok: false,
        why: '叫到 skill 只代表 SKILL.md 被讀進來了。第 04 節說，交給腳本的部分穩，靠模型自律的部分要看模型本事；參考檔讀不讀，也是模型自己判斷的。所以交出來的週報還是要打開看：工時是不是腳本的輸出、完成事項是不是從 note 欄來的。',
      },
    ],
  },
  {
    id: 'share-other-agent',
    tag: '該選哪一種做法',
    q: '你的週報 skill 在 Claude Code 裡用得很順，現在要分享給用別家 agent 的同事。分享之前，怎麼做最好？',
    options: [
      {
        text: '直接把資料夾給他：Claude Code 跑得起來，就代表檔案沒問題，別家也一樣',
        ok: false,
        why: '第 06 節實測到兩個坑：Claude Code 專屬的擴充欄位，官方驗證器會擋下；description 裡寫了半形冒號，官方驗證器判格式壞掉，Claude Code 卻照樣讀得進去。寬容的 agent 會把錯藏起來，在這家能跑，不代表換一家也能。',
      },
      {
        text: '替每一家 agent 各改寫一份不同格式的 skill，才能確保每家都讀得懂',
        ok: false,
        why: '第 06 節說，Agent Skills 是開放標準，同一個資料夾，Claude Code、Codex、Cursor 等幾十個 agent 都讀得懂，差別只在各家放 skill 的位置。要處理的是各家不通用的擴充欄位，不是整份重寫。',
      },
      {
        text: '先跑一次官方驗證器，處理掉只有 Claude Code 認得的擴充欄位；也提醒同事，換了 agent、換了模型，觸發測試要重跑',
        ok: true,
        why: '第 06 節：分享 skill 之前跑一次官方驗證器，它照開放標準的規則檢查，擋得下寬容的 agent 藏起來的錯和各家專屬的欄位。第 03 節也說，觸發品質是 description 和模型能力一起決定的：同一份 description，換成小模型就幾乎每一句都叫。換了環境，要用該觸發和差一點的句子重測一次。',
      },
    ],
  },
];

const CSS = `
.gsk { display: grid; gap: .9rem; }
.gsk-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.gsk-score { margin: 0; font-weight: 700; color: var(--ac-fg); }
.gsk-list { display: grid; gap: .9rem; margin: 0; padding: 0; list-style: none; }
.gsk-card { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.gsk-tag { margin: 0; font-size: .8rem; font-weight: 700; color: var(--ac-accent); }
.gsk-q { margin: 0; line-height: 1.65; color: var(--ac-fg); }
.gsk-opts { display: grid; gap: .4rem; }
.gsk-opt { display: flex; align-items: flex-start; gap: .5rem; min-height: 44px; padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .95rem; line-height: 1.5; text-align: left; cursor: pointer; }
.gsk-opt:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.gsk-opt:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.gsk-opt b { flex: none; min-width: 1.2rem; color: var(--ac-fg-muted); }
.gsk-opt[aria-pressed="true"].is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.gsk-opt[aria-pressed="true"].is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gsk-opt[aria-pressed="true"] b { color: var(--ac-fg); }
.gsk-fb { margin: 0; padding: .55rem .75rem; border-left: 3px solid var(--ac-border-strong); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); line-height: 1.65; color: var(--ac-fg); }
.gsk-fb[data-tone="ok"] { border-left-color: var(--ac-ok); }
.gsk-fb[data-tone="bad"] { border-left-color: var(--ac-danger); }
.gsk-fb strong { display: block; margin-bottom: .15rem; }
.gsk-fb p { margin: .3rem 0 0; }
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

  const score = h('p', { class: 'gsk-score', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const cards = CASES.map((c, n) => card(c, n));

  el.append(h('div', { class: 'gsk' },
    h('div', { class: 'gsk-top' }, score, reset),
    h('ol', { class: 'gsk-list' }, cards.map((x) => x.el))));

  reset.addEventListener('click', () => { picks.reset(); renderAll(); });

  function card(c, n) {
    const fb = h('div', { class: 'gsk-fb', hidden: true, 'aria-live': 'polite' });
    const btns = c.options.map((o, i) => {
      const b = h('button', { type: 'button', class: 'gsk-opt', 'aria-pressed': 'false' }, h('b', {}, LETTERS[i]), h('span', {}, o.text));
      b.addEventListener('click', () => { picks.set({ ...picks.get(), [c.id]: i }); renderAll(); });
      return b;
    });
    const qid = `gsk-q-${c.id}-${Math.random().toString(36).slice(2, 7)}`;
    const elCard = h('li', { class: 'gsk-card' },
      h('p', { class: 'gsk-tag' }, `情境 ${n + 1}／${CASES.length}・${c.tag}`),
      h('p', { class: 'gsk-q', id: qid }, c.q),
      h('div', { class: 'gsk-opts', role: 'group', 'aria-labelledby': qid }, btns),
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
