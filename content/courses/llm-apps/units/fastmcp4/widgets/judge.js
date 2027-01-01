// 05 節的情境判斷：九張情境卡，分三類（該選哪種做法／看到這個現象代表什麼／這份結果能不能收）。
// 沿用原本三道挑戰想練的事：加下單工具後說明書會自動更新、結帳工具（算總價、清空、回收據）怎麼驗收、
// 接給 Claude Code、開成多台副本後要看什麼證據才算做好。
// 程式骨架沿用 litellm-tools 的 judge.js（另外複製一份，這次不能動其他單元）。
// 只用本單元 01–04 節出現過的說法，而且全部用白話，不放指令、參數、欄位名這類識別字。
// 情境都是中性的選擇題，不寫成 AI 或系統已經做錯。

const KINDS = {
  pick: '該選哪種做法',
  sign: '這個現象代表什麼',
  accept: '這份結果能不能收',
};

const CARDS = [
  {
    id: 'new-tool',
    kind: 'pick',
    q: '你要在茶飲店伺服器加一個下單工具：要給品項（一段文字）和數量（整數，沒給就是 1）。說明書那部分該怎麼處理？',
    options: [
      { t: '另外手寫一份說明書，寫清楚兩個參數和數量的預設值',
        why: '01 節說過，說明書是 FastMCP 從函式生成的。再手寫一份，等於多一份要跟函式同步的東西，函式一改它就舊了。' },
      { t: '函式照常寫：型別提示寫清楚、數量給預設值 1、附一句說明文字，說明書交給 FastMCP 自動生成', ok: true,
        why: '01 節：你沒有寫任何說明書，FastMCP 從型別提示、預設值與說明文字生成。品項沒給預設值，就會被標成必填。' },
      { t: '伺服器不用改，直接在對 AI 說的話裡告訴它多了一個下單工具',
        why: 'AI 只能呼叫伺服器說明書裡有的工具。伺服器上沒有這個函式，說了也沒有東西可以呼叫。' },
    ],
  },
  {
    id: 'replicas',
    kind: 'pick',
    q: '你要同時開三台伺服器副本分擔請求，每個請求可能落到其中任何一台。該選哪種協定？',
    options: [
      { t: '舊協定：握手後有 session id，每發都帶著比較穩',
        why: '02 節的表格：舊協定的請求只能回到發 session 的那一台。請求落到別台，就接不上。' },
      { t: '哪一種都一樣，副本有幾台不影響',
        why: '差別正好就在這裡：舊協定綁死發 session 的那一台，新協定哪一台都行。' },
      { t: '新協定（4.0 預設）：每個請求自帶一切，落到哪一台都能處理', ok: true,
        why: '02 節表格最後一列：新協定可以落到任何一台。把開頭那張圖的副本數拉到 3，看得到同一件事。' },
    ],
  },

  {
    id: 'bad-arg',
    kind: 'sign',
    q: '你故意呼叫加法工具，把其中一個數字給成文字「two」。回來一個錯誤，說明是哪一個欄位錯了。這代表什麼？',
    options: [
      { t: '加法函式有錯，要去改函式',
        why: '01 節：這個錯誤在進你的函式之前就擋下了，函式根本還沒執行。' },
      { t: '參數自動把關正常運作：型別不對，在進函式之前就被擋下，還告訴你是哪一欄', ok: true,
        why: '01 節的「參數自動把關」就是這件事。把文字改回數字，就能正常呼叫。' },
      { t: '伺服器壞了，要重開',
        why: '伺服器有回應，而且講得出是哪一欄錯，代表它好好的。問題在你給的值。' },
    ],
  },
  {
    id: 'new-conn',
    kind: 'sign',
    q: '你用一把鑰匙在購物車加了兩樣東西，接著換一條全新連線、帶同一把鑰匙去查，兩樣東西都還在。這代表什麼？',
    options: [
      { t: '狀態綁在鑰匙上，不是綁在連線上：應用記不記得你，看的是鑰匙', ok: true,
        why: '03 節實測的就是這件事：傳輸無狀態，應用照樣記得你。' },
      { t: '伺服器偷偷把舊連線留著沒斷',
        why: '新協定本來就沒有 session id、每個請求自帶一切（02 節）。東西還在，是因為你帶了同一把鑰匙。' },
      { t: '所有人共用同一台購物車，誰來查都看得到',
        why: '03 節：亂猜一把鑰匙就拿不到。每把鑰匙有自己的儲存格。' },
    ],
  },
  {
    id: 'guess-key',
    kind: 'sign',
    q: '你隨便編了一把鑰匙去查購物車，拿到一個說這把鑰匙無效的錯誤。這代表什麼？',
    options: [
      { t: '新協定不支援購物車，要改回舊協定',
        why: '用伺服器發的那把真鑰匙，換連線都查得到（03 節）。錯誤是因為這把鑰匙是編的。' },
      { t: '伺服器上的購物車資料掉了',
        why: '用真鑰匙照樣查得到。這個錯誤只針對伺服器不認得的鑰匙。' },
      { t: '正常：鑰匙是伺服器發的、猜不到，沒拿到鑰匙的人就看不到別人的購物車', ok: true,
        why: '03 節：建立 session 時發一把猜不到的鑰匙，亂猜一把就是這個錯誤。顧客之間就是這樣隔開的。' },
    ],
  },

  {
    id: 'connect-proof',
    kind: 'accept',
    q: '你請 AI 把茶飲店伺服器接給 Claude Code，它回報接好了。要它交什麼證據，才算真的接上？',
    options: [
      { t: '它說接上的那段設定跑完沒有報錯',
        why: '沒報錯只代表設定寫進去了，不代表 Claude Code 真的找得到、用得了你的工具。' },
      { t: '在 Claude Code 裡列出工具看得到搜尋菜單，而且實際問一句「幫我找有茶的飲料」，看得到它呼叫了搜尋菜單的工具', ok: true,
        why: '04 節：接上之後對 AI 說「幫我找有茶的飲料」，它會自己呼叫搜尋菜單。工具列得出來、問了真的有呼叫，兩件事都看到才算接上。' },
      { t: '伺服器程式的結尾有寫啟動伺服器的那一段',
        why: '這只證明程式寫了，不代表伺服器正在跑，更不代表 Claude Code 連得上。' },
    ],
  },
  {
    id: 'replicas-proof',
    kind: 'accept',
    q: '延續第 2 題：你請 AI 把伺服器開成三台副本，它回報做好了。該要它示範什麼，才能確認請求落到哪一台都接得住？',
    options: [
      { t: '呼叫一次工具，拿到正確結果',
        why: '一次只會落到其中一台，另外兩台接不接得住還是不知道。' },
      { t: '給你看三台副本都是開著的',
        why: '開著不代表每一台都處理得了請求；要看的是請求真的落上去之後的結果。' },
      { t: '連續呼叫工具好幾次，每次記下是哪一台處理的：三台都出現過，而且每次都拿到正確結果', ok: true,
        why: '02 節：新協定的請求可以落到任何一台。三台都處理過、結果都對，才證明這件事在你的伺服器上成立。' },
    ],
  },
  {
    id: 'new-tool-proof',
    kind: 'accept',
    q: '延續第 1 題：你交代加下單工具。交回來的證據是重新列出工具的結果：下單工具在裡面，品項是必填，數量有預設值 1。能收嗎？',
    options: [
      { t: '不能收：還要確認程式裡有手寫一份說明書',
        why: '不需要手寫。要看的正是自動生成出來的那份，而它已經列在這裡了。' },
      { t: '可以收：列出工具看到的，就是 AI 接上來會拿到的說明書，兩個參數也都對得上你的要求', ok: true,
        why: '01 節：連上伺服器就能列出工具。新工具出現、必填和預設值都對，代表說明書已經跟著函式更新。' },
      { t: '不能收：要等 AI 回一句「加好了」才算',
        why: '一句「加好了」不是證據。列出工具的結果看得到工具本身，才是證據。' },
    ],
  },
  {
    id: 'checkout-proof',
    kind: 'accept',
    q: '你交代的結帳工具要做三件事：算總價、清空購物車、回傳收據。下面哪一種示範，能讓你確認三件事都做到了？',
    options: [
      { t: '結帳一次，看收據上有寫總價',
        why: '這只證明有收據。總價是不是照購物車算的、購物車有沒有清空，都看不出來。' },
      { t: '先用一把鑰匙加兩樣東西、結帳拿到收據（品項和總價對得上那兩樣），再用同一把鑰匙查購物車，是空的', ok: true,
        why: '三件事各有一個看得到的證據：收據、對得上的總價、結帳後查到的空購物車。用同一把鑰匙，才確定查的是同一台購物車。' },
      { t: '列出工具，看到結帳工具和它的參數都在',
        why: '這只證明工具存在，沒證明它實際做了哪些事。' },
    ],
  },
];

const CSS = `
.lj { display: grid; gap: .75rem; color: var(--ac-fg); }
.lj-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem; }
.lj-dots { display: flex; flex-wrap: wrap; gap: .3rem; margin: 0; padding: 0; list-style: none; }
.lj-dot { min-width: 36px; min-height: 36px; padding: 0 .3rem; border: 1px solid var(--ac-border); border-radius: 999px;
  background: var(--ac-surface); color: var(--ac-fg); font: inherit; font-size: .85rem; cursor: pointer; }
.lj-dot[aria-current="step"] { border-color: var(--ac-accent); box-shadow: inset 0 0 0 1px var(--ac-accent); font-weight: 700; }
.lj-dot.is-ok { background: var(--ac-ok-soft); border-color: var(--ac-ok); color: var(--ac-fg); }
.lj-dot:focus-visible, .lj-opt:focus-visible { outline: none; box-shadow: var(--ac-focus-ring); }
.lj-score { font-size: .9rem; color: var(--ac-fg-muted); font-variant-numeric: tabular-nums; }
.lj-card { display: grid; gap: .6rem; padding: .8rem; border: 1px solid var(--ac-border); border-radius: var(--ac-radius);
  background: var(--ac-bg-elev, var(--ac-surface)); }
.lj-kind { justify-self: start; padding: .1rem .55rem; border-radius: 999px; font-size: .8rem; font-weight: 700;
  background: var(--ac-accent-soft); color: var(--ac-fg); }
.lj-q { margin: 0; line-height: 1.7; }
.lj-opts { display: grid; gap: .45rem; margin: 0; padding: 0; list-style: none; }
.lj-opt { display: grid; grid-template-columns: 1.4rem 1fr; gap: .4rem; align-items: start; width: 100%; min-height: 44px;
  padding: .55rem .7rem; text-align: left; line-height: 1.6; font: inherit; color: var(--ac-fg);
  border: 1px solid var(--ac-border); border-radius: var(--ac-radius-sm); background: var(--ac-surface); cursor: pointer; }
.lj-opt:hover:not([aria-disabled="true"]) { border-color: var(--ac-accent); }
.lj-opt[aria-disabled="true"] { cursor: default; }
.lj-mark { font-weight: 700; color: var(--ac-fg-muted); }
.lj-opt.is-wrong { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.lj-opt.is-wrong .lj-mark { color: var(--ac-danger); }
.lj-opt.is-right { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.lj-opt.is-right .lj-mark { color: var(--ac-ok); }
.lj-why { grid-column: 2; display: block; margin-top: .2rem; font-size: .9rem; color: var(--ac-fg); }
.lj-fb { margin: 0; padding: .55rem .7rem; border-radius: var(--ac-radius-sm); line-height: 1.6; border: 1px solid var(--ac-border); }
.lj-fb[data-tone="ok"] { border-color: var(--ac-ok); background: var(--ac-ok-soft); }
.lj-fb[data-tone="bad"] { border-color: var(--ac-danger); background: var(--ac-danger-soft); }
.lj-fb[data-tone="info"] { color: var(--ac-fg-muted); }
.lj-nav { display: flex; flex-wrap: wrap; gap: .5rem; justify-content: space-between; }
.lj-nav .ac-btn { min-height: 40px; }
.lj-done { margin: 0; padding: .6rem .75rem; border-radius: var(--ac-radius-sm); border: 1px solid var(--ac-ok); background: var(--ac-ok-soft); line-height: 1.6; }
`;

export function mount(el, ctx) {
  const { h, inlineMd } = ctx.lib;
  const md = (s) => { const span = h('span'); span.innerHTML = inlineMd(s); return span; };
  const store = ctx.persist('picks', {
    default: { at: 0, picks: {} },
    validate: (v) => v && typeof v === 'object' && Number.isInteger(v.at) && v.picks && typeof v.picks === 'object',
    version: 1,
  });
  let st = store.get();
  if (st.at < 0 || st.at >= CARDS.length) st.at = 0;
  const save = () => store.set(st);

  el.append(h('style', {}, CSS));
  const dots = h('ol', { class: 'lj-dots', 'aria-label': '情境卡' });
  const score = h('span', { class: 'lj-score', 'aria-live': 'polite' });
  const card = h('div', { class: 'lj-card' });
  const prev = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => go(st.at - 1) }, '← 上一題');
  const next = h('button', { type: 'button', class: 'ac-btn ac-btn--sm ac-btn--primary', onclick: () => go(st.at + 1) }, '下一題 →');
  const reset = h('button', { type: 'button', class: 'ac-btn ac-btn--sm', onclick: () => { st = { at: 0, picks: {} }; store.reset(); render(); } }, '全部重來');
  const root = h('div', { class: 'lj' },
    h('div', { class: 'lj-top' }, dots, score),
    card,
    h('div', { class: 'lj-nav' }, prev, h('span', { style: { display: 'flex', gap: '.5rem', flexWrap: 'wrap' } }, reset, next)),
  );
  el.append(root);

  const picksOf = (c) => (Array.isArray(st.picks[c.id]) ? st.picks[c.id].filter((i) => Number.isInteger(i) && c.options[i]) : []);
  const solved = (c) => picksOf(c).some((i) => c.options[i].ok);

  function go(i) {
    if (i < 0 || i >= CARDS.length) return;
    const fromDot = document.activeElement?.classList?.contains('lj-dot');
    st.at = i;
    save();
    render();
    if (fromDot) dots.querySelectorAll('.lj-dot')[i]?.focus();
  }

  function choose(c, i) {
    if (solved(c)) return;
    const p = picksOf(c);
    if (!p.includes(i)) p.push(i);
    st.picks[c.id] = p;
    save();
    render(i);
  }

  function render(focusOpt) {
    // 題號
    dots.replaceChildren(...CARDS.map((c, i) => h('li', {},
      h('button', {
        type: 'button',
        class: `lj-dot${solved(c) ? ' is-ok' : ''}`,
        'aria-current': i === st.at ? 'step' : null,
        'aria-label': `第 ${i + 1} 題：${KINDS[c.kind]}${solved(c) ? '（已答對）' : ''}`,
        onclick: () => go(i),
      }, solved(c) ? `${i + 1}✓` : String(i + 1)))));
    const done = CARDS.filter(solved).length;
    const firstTry = CARDS.filter((c) => { const p = picksOf(c); return p.length === 1 && c.options[p[0]].ok; }).length;
    score.textContent = `答對 ${done}／${CARDS.length}${done ? `（一次就選對 ${firstTry} 題）` : ''}`;

    // 這一題
    const c = CARDS[st.at];
    const p = picksOf(c);
    const ok = solved(c);
    const opts = c.options.map((o, i) => {
      const picked = p.includes(i);
      const show = picked || ok;
      const cls = show ? (o.ok ? ' is-right' : (picked ? ' is-wrong' : '')) : '';
      const mark = show ? (o.ok ? '✓' : (picked ? '✗' : '・')) : String.fromCharCode(65 + i);
      const btn = h('button', {
        type: 'button',
        class: `lj-opt${cls}`,
        'aria-disabled': ok || picked ? 'true' : null,
        onclick: () => { if (!picked) choose(c, i); },
      },
      h('span', { class: 'lj-mark', 'aria-hidden': 'true' }, mark),
      h('span', {},
        show ? h('span', { class: 'ac-sr-only' }, o.ok ? '正確：' : (picked ? '你選過，不對：' : '不是這個：')) : null,
        md(o.t),
        show && (picked || ok) ? h('span', { class: 'lj-why' }, md(o.why)) : null));
      return h('li', {}, btn);
    });
    let fb;
    if (ok) {
      fb = h('p', { class: 'lj-fb', 'data-tone': 'ok' }, p.length === 1 ? '選對了。' : '這次對了。', '每個選項為什麼對、為什麼不對，都攤開在上面了。');
    } else if (p.length) {
      fb = h('p', { class: 'lj-fb', 'data-tone': 'bad' }, '還不是這個，原因寫在你選的那個選項下面。再從剩下的選一個。');
    } else {
      fb = h('p', { class: 'lj-fb', 'data-tone': 'info' }, '選一個你認為對的，選了馬上看到為什麼。');
    }
    card.replaceChildren(...[
      h('span', { class: 'lj-kind' }, `第 ${st.at + 1} 題・${KINDS[c.kind]}`),
      h('p', { class: 'lj-q' }, md(c.q)),
      h('ul', { class: 'lj-opts', 'aria-label': '選項' }, opts),
      fb,
      done === CARDS.length ? h('p', { class: 'lj-done' }, `九題都答對了。三類判斷：工具與協定怎麼選、看懂伺服器的反應代表什麼、收不收一份示範，前面四節都講過依據。`) : null,
    ].filter(Boolean));
    prev.disabled = st.at === 0;
    next.disabled = st.at === CARDS.length - 1;
    if (focusOpt != null) card.querySelectorAll('.lj-opt')[focusOpt]?.focus();
  }

  render();
}
