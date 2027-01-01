// 六個情境選做法：取代舊的「換你動手」。沿用舊題想練的三件事（版本 header 換成舊版，伺服器為什麼跟你要 session；
// 黏著分派救不救得了副本重啟；新協定的「確認」為什麼能跨副本），改成不用操作實驗場的判斷；
// 再加三題：全部客戶端都升級後怎麼分派、怎麼交代 AI 升級與測試、只用一台伺服器的測試能不能收。
// 每個選項點下去都有說明，答對答錯都說為什麼。只用本單元前文出現過的名詞，不考數字。

const CASES = [
  {
    id: 'old-version-header',
    tag: '看到什麼代表什麼',
    q: '你手寫一發 POST 呼叫 add 工具。用 2026-07-28 版時它回了 200；接著你只把版本 header 和 _meta 裡的版本一起改成 2025-11-25，其他都不動，再送一次，回應變成 Missing session ID。這代表什麼？',
    options: [
      {
        text: '伺服器不支援 2025-11-25 這個舊版本，要另外起一台舊版的伺服器才能用',
        ok: false,
        why: '第 01 節說，一台 FastMCP 4 伺服器同時服務新舊年代，舊版本它接得住。真的不支援某個版本時，第 04 節的表列出的是另一種回應：Unsupported protocol version，還會附上它支援哪些版本。',
      },
      {
        text: '伺服器照版本 header 把你當成舊客戶端：舊年代要先握手拿到 session，之後每一發都要帶著它，你沒握手就直接呼叫',
        ok: true,
        why: '第 04 節的表第 1 條：版本 header 決定走哪個年代，帶 2025-11-25 就當你是舊客戶端。第 01、02 節說，舊協定是先握手、再在同一條 session 上對話，身分全靠 Mcp-Session-Id。你跳過握手直接呼叫工具，手上沒有 session，伺服器只能跟你要。',
      },
      {
        text: '伺服器上原本的 session 過期被清掉了，隔一下重送同一發就會好',
        ok: false,
        why: '這一發從頭到尾沒握手，本來就沒有 session 可以過期。重送一模一樣的請求，伺服器還是會把你當舊客戶端，照樣跟你要 session。要嘛先握手，要嘛把版本換回 2026-07-28、走不需要 session 的新協定。',
      },
    ],
  },
  {
    id: 'sticky-restart',
    tag: '推推看會怎樣',
    q: '伺服器有 A、B、C 三個副本。還有一些舊客戶端，所以你在負載平衡器上對它們做了黏著分派，新協定的請求照常輪流分派。某天副本 A 重啟了。原本黏在 A 上的舊客戶端會怎樣？',
    options: [
      {
        text: '它們在 A 上的 session 跟著 A 一起沒了，得重新握手才能繼續；新協定的客戶端不受影響，落到哪一台都照樣過',
        ok: true,
        why: '第 03 節：session 活在發它的那台伺服器的記憶體裡；黏著分派救得了路由，救不了「那台不見了」。副本重啟、縮容，上面的 session 全滅。新協定沒有 session，每一發自帶一切，任何一台都接得住。',
      },
      {
        text: '沒事：黏著分派會把它們改送到 B 或 C，由那一台接手原本的 session，繼續對話',
        ok: false,
        why: 'session 只有發它的那一台認得（第 06 節速查卡：Mcp-Session-Id 只有發它的那台認得）。改送到 B 或 C，它們不認得這把 session，結果就是第 03 節實測到的 Session not found。黏著分派只是把請求送回原來那台，那台不在了就沒有辦法。',
      },
      {
        text: '新舊客戶端一起受影響：新協定的請求也是黏著分派在管，A 一重啟大家都要重來',
        ok: false,
        why: '題目說新協定的請求是輪流分派，不靠黏著。第 03 節兩副本實測，新協定的請求被分到 A、B 兩台，全部成功；它沒有 session，少了一台只是少一個能接的副本。',
      },
    ],
  },
  {
    id: 'confirm-other-replica',
    tag: '推推看會怎樣',
    q: '有個刪除工具跑到一半要使用者確認。你用的是新協定，三個副本、輪流分派。工具先停下來要確認，使用者按了「確定」之後，下一發被分到了另一台副本。會怎樣？',
    options: [
      {
        text: '失敗：確認的答案一定要回到問問題的那一台、同一條 session，換一台就接不上',
        ok: false,
        why: '這是舊協定的做法：工具停在半路反問，答案要回到同一台、同一條 session（第 03 節）。新協定已經不這樣做了，所以不必回到同一台。',
      },
      {
        text: '要先在負載平衡器加黏著分派，把同一個工具的兩發送到同一台，不然會失敗',
        ok: false,
        why: '新協定沒有 session，負載平衡器也沒有東西可以「黏」。第 03 節說，第二發落到哪台都行，用不到黏著分派。',
      },
      {
        text: '照樣成功：工具先回 input_required 結束這一回合，客戶端問完使用者，帶著答案重打同一個工具，兩發各自完整，哪一台接都行',
        ok: true,
        why: '第 03 節的多回合請求：伺服器不再插嘴反問，而是直接回 input_required 結束這一回合；客戶端問完使用者，帶著答案重打同一個工具。每一發都自帶一切，所以換一台接、甚至中間有副本重啟都不怕。舊協定的反問要等答案回到同一台、同一條 session，就做不到這一點。',
      },
    ],
  },
  {
    id: 'all-new-routing',
    tag: '該選哪一種做法',
    q: '所有客戶端都已經升級，只會用 2026-07-28 的新協定。伺服器要部署成三個副本，負載平衡器該怎麼分派？',
    options: [
      {
        text: '一定要黏著分派，同一個客戶端的請求都送同一台，不然會出現 Session not found',
        ok: false,
        why: 'Session not found 是舊協定的問題：session 只有發它的那一台認得。新協定把握手和 session 都拿掉了，沒有東西需要「黏」。黏著分派在這裡只會讓負載分得比較不平均。',
      },
      {
        text: '一般的輪流分派就好：新協定每一發自帶版本和能力，任何一台都接得住任何一發',
        ok: true,
        why: '第 03 節兩副本實測：輪流分派下新協定的請求落在 A、B 兩台，全部成功。第 02 節說，沒有握手之後每一發都要自我介紹，換到的就是這一點：哪一台接都能處理。',
      },
      {
        text: '副本縮回一台最保險，請求不會走錯台，就不會有問題',
        ok: false,
        why: '只有一台確實不會走錯台，但也沒了多副本的好處：那台重啟時所有人都要等。新協定本來就不怕請求走到別台，沒有理由縮回一台。',
      },
    ],
  },
  {
    id: 'brief-upgrade',
    tag: '怎麼跟 AI 講',
    q: '你要請 AI 把公司的 MCP 伺服器升級成 FastMCP 4。正式環境是三個副本、輪流分派，還有一部分客戶沒升級，用的是舊協定。三種交代方式，哪一種最好？',
    options: [
      {
        text: '「升級到 FastMCP 4。正式環境是三個副本、輪流分派，新舊客戶端都要能用。交回前請起兩台副本、輪流分派，新舊客戶端各做一次列工具、呼叫工具，列出每一發落在哪一台、回了什麼給我看。」',
        ok: true,
        why: '這段交代說清楚了正式環境長什麼樣（多副本、輪流分派）和要服務誰（新舊客戶端都有），也講好要交回什麼證據：照第 03 節的做法，兩台副本、輪流分派、新舊各跑一次，列出每一發的落點和結果。走錯台的問題，在這份清單裡一眼就看得到。',
      },
      {
        text: '「升級到 FastMCP 4 最新版。升完在你那邊跑一次，能列工具、能呼叫工具就算完成。」',
        ok: false,
        why: '沒說正式環境有多個副本，也沒說還有舊客戶端。只起一台伺服器跑一次，每一發都落在同一台，舊協定的 Session not found 根本不會出現，正式環境上線後才會冒出來。',
      },
      {
        text: '「升級到 FastMCP 4，全部改走新協定，舊協定的客戶端就不用管了。升完跟我說一聲。」',
        ok: false,
        why: '題目說還有客戶用舊協定，丟下不管就是讓他們壞掉。第 01 節說，一台 FastMCP 4 伺服器可以同時服務新舊年代，不必二選一。而且「升完跟我說一聲」沒有要任何證據。',
      },
    ],
  },
  {
    id: 'single-replica-test',
    tag: '交回來的東西能不能收',
    q: '你請 AI 升級伺服器並測試。它交回一份報告：起了一台伺服器，新協定、舊協定的客戶端各做一次列工具、呼叫 add，全部成功。報告裡也寫到，新協定這幾發請求的內容加起來，比舊協定還大。你的正式環境是三個副本、輪流分派。怎麼收？',
    options: [
      {
        text: '可以收：新舊客戶端都成功了，一台會過，三台只是多開幾份一樣的程式，也會過',
        ok: false,
        why: '一台伺服器上，舊協定的每一發都落在同一台，session 一定認得。第 03 節的實測就是副本一多、請求走錯台，舊協定第二發就 Session not found。一台過了，不代表三台也會過。',
      },
      {
        text: '先退回：新協定的請求內容比舊協定還大，代表升級後反而變差，要先查出哪裡出了問題',
        ok: false,
        why: '這是正常的。第 02 節說，無狀態不等於省流量：沒有握手之後，每一發都要自帶版本和能力，所以加起來比較大。它換到的是任何一台副本都接得住任何一發，這不是出錯的跡象。',
      },
      {
        text: '還不能收：一台伺服器測不出請求走錯台的問題。請它起兩台以上、輪流分派，新舊客戶端各跑一次，列出每一發落在哪一台、回了什麼',
        ok: true,
        why: '這份報告本身沒有錯，只是沒測到你的正式環境最可能出事的地方。照第 03 節的做法，至少兩台副本、輪流分派：新協定應該全部成功；舊協定如果沒有黏著分派，就會看到 Session not found，你就知道要不要在負載平衡器上處理舊客戶端。',
      },
    ],
  },
];

const CSS = `
.gmf { display: grid; gap: .9rem; }
.gmf-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.gmf-score { margin: 0; font-weight: 700; color: var(--ac-fg); }
.gmf-list { display: grid; gap: .9rem; margin: 0; padding: 0; list-style: none; }
.gmf-card { display: grid; gap: .55rem; padding: .75rem .85rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); }
.gmf-tag { margin: 0; font-size: .8rem; font-weight: 700; color: var(--ac-accent); }
.gmf-q { margin: 0; line-height: 1.65; color: var(--ac-fg); }
.gmf-opts { display: grid; gap: .4rem; }
.gmf-opt { display: flex; align-items: flex-start; gap: .5rem; min-height: 44px; padding: .5rem .7rem; border: 1px solid var(--ac-border-strong); border-radius: var(--ac-radius-sm);
  background: var(--ac-bg); color: var(--ac-fg); font: inherit; font-size: .95rem; line-height: 1.5; text-align: left; cursor: pointer; }
.gmf-opt:hover { border-color: var(--ac-accent); background: var(--ac-accent-soft); }
.gmf-opt:focus-visible { outline: none; border-color: var(--ac-accent); box-shadow: var(--ac-focus-ring); }
.gmf-opt b { flex: none; min-width: 1.2rem; color: var(--ac-fg-muted); }
.gmf-opt[aria-pressed="true"].is-ok { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.gmf-opt[aria-pressed="true"].is-bad { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.gmf-opt[aria-pressed="true"] b { color: var(--ac-fg); }
.gmf-fb { margin: 0; padding: .55rem .75rem; border-left: 3px solid var(--ac-border-strong); border-radius: 0 var(--ac-radius-sm) var(--ac-radius-sm) 0; background: var(--ac-bg); line-height: 1.65; color: var(--ac-fg); }
.gmf-fb[data-tone="ok"] { border-left-color: var(--ac-ok); }
.gmf-fb[data-tone="bad"] { border-left-color: var(--ac-danger); }
.gmf-fb strong { display: block; margin-bottom: .15rem; }
.gmf-fb p { margin: .3rem 0 0; }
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

  const score = h('p', { class: 'gmf-score', 'aria-live': 'polite' });
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm' }, '全部重來');
  const cards = CASES.map((c, n) => card(c, n));

  el.append(h('div', { class: 'gmf' },
    h('div', { class: 'gmf-top' }, score, reset),
    h('ol', { class: 'gmf-list' }, cards.map((x) => x.el))));

  reset.addEventListener('click', () => { picks.reset(); renderAll(); });

  function card(c, n) {
    const fb = h('div', { class: 'gmf-fb', hidden: true, 'aria-live': 'polite' });
    const btns = c.options.map((o, i) => {
      const b = h('button', { type: 'button', class: 'gmf-opt', 'aria-pressed': 'false' }, h('b', {}, LETTERS[i]), h('span', {}, o.text));
      b.addEventListener('click', () => { picks.set({ ...picks.get(), [c.id]: i }); renderAll(); });
      return b;
    });
    const qid = `gmf-q-${c.id}-${Math.random().toString(36).slice(2, 7)}`;
    const elCard = h('li', { class: 'gmf-card' },
      h('p', { class: 'gmf-tag' }, `情境 ${n + 1}／${CASES.length}・${c.tag}`),
      h('p', { class: 'gmf-q', id: qid }, c.q),
      h('div', { class: 'gmf-opts', role: 'group', 'aria-labelledby': qid }, btns),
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
